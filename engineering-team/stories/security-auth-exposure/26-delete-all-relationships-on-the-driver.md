# Story 26: Deleting all relationships runs on the Bolt driver

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0010, which story 22 wrote for the move from `cypher-shell` to the Bolt driver. The fifth of eight
stories in that move, and the second to move a script; the epic's breakdown is in `docs/loom/`.

## Background

Story 25 moved the customer GrapeRank scripts off `src/lib/cypher-shell.js`. This story moves one more script,
`src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js`: 2 call sites of `runCypherShellSync`, run
once or more per batch.

| Call | What it does |
|---|---|
| `getTotalCount` | counts every relationship, `MATCH ()-[r]->() RETURN count(r) as count`; no timeout |
| `deleteBatch` | deletes up to 400000 of them, `MATCH ()-[r]->() WITH r LIMIT 400000 DELETE r RETURN count(r) as deleted`; no timeout |

### Who runs it

`POST /api/delete-all-relationships` (`src/api/pipeline/batch/commands/deleteAllRelationships.js`) runs
`deleteAllRelationships.sh` with `exec`, from its installed path. The shell script sources `/etc/brainstorm.conf`, makes
the log folder, runs `node deleteAllRelationships.js` with no arguments, prints whether it exited 0, and ends. The route
answers `{ success: true, continueInBackground: true, message: 'Delete all relationships completed', output }` when the
shell script closes, `output` being everything it printed on stdout and stderr; after 2 minutes it answers
`message: 'Delete all relationships initiated'` and lets the script run on.

The route's one guard is the route table: `'POST /api/delete-all-relationships': OWNER_ACTION`
(`src/middleware/routeAccess.js`), which `authMiddleware` enforces. A visitor gets 401, a signed-in person who is
neither the owner nor an admin gets 403, and the owner, an admin or a direct-local caller reaches the handler. Neither
the server nor the page that calls it (`public/pages/home.html`) asks for a confirmation.

### What the script does today

- **It makes its folders**, `/var/lib/brainstorm/manage/deleteRels/` for `progress.json` and the log folder, and logs
  each line with a time to stdout and to `deleteAllRelationships.log`.
- **It resumes.** `progress.json` holds `{ deleted, totalCount, startTime }`. With no file, or one that doesn't parse
  (logged as `Error reading progress file: <message>`), it starts from nothing and counts the relationships first.
- **The loop.** Each batch logs `Processing batch #<n>...` and deletes up to 400000 relationships in one `cypher-shell`
  call, a transaction of its own. A batch that deleted some saves the progress and logs the count and the time
  estimates. A batch that deleted none, or failed, ends the loop with `No more relationships to delete or an error
  occurred`. The loop also ends, with `All relationships have been deleted`, once the deleted total reaches the count.
- **The check.** It counts again: 0 logs `SUCCESS: All relationships have been deleted` and removes `progress.json`;
  more logs `WARNING: <n> relationships still remain`; a failed count logs nothing more.
- **Text is parsed.** Each call prints `--format plain`, and the script reads the second line with `parseInt`.
- **The connection** comes from `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD` in its environment, which the shell
  script's `source` exported, with defaults that include a written-in password.
- **A failed call** is a `CypherShellError` whose message is `cypher-shell failed (<label>): <reason>`, logged as
  `Error counting relationships: <message>` or `Error deleting batch: <message>`. The labels are `count relationships`
  and `delete relationships batch`. Neither ends the script: a failed count leaves the count unknown, and a failed batch
  ends the loop. The script exits 0.
- **Anything else that throws** in `main` logs `Fatal error: <message>` and calls `process.exit(1)`.

## User-facing description

As the owner of an instance, I want deleting every relationship to reach Neo4j over the driver's connection, with the
batch size sent as an integer, so that no batch starts a JVM and the script holds one connection for its run.

## The change

ADR 0010 sets each choice, and its amendment for story 25 sets how a script closes the driver and how the stand-in
reaches a child process. This section says how each applies here.

- **The two calls go through the driver.** The file reaches the helper through a `driver()` function that requires it
  when called (Decision 9).
  - The count is one `runCypher` call, a read, with no transaction config, as it had no timeout (Decision 6). Its text
    is `COUNT_RELATIONSHIPS`, the text it has: `MATCH ()-[r]->() RETURN count(r) as count`.
  - Each batch is one `writeCypher` call, a write session and one auto-commit transaction, as each `cypher-shell` call
    was, with no transaction config (Decision 6). Its text is `DELETE_BATCH`,
    `MATCH ()-[r]->() WITH r LIMIT $batchSize DELETE r RETURN count(r) as deleted`, with `batchSize` a Neo4j integer
    through `wholeNumber` (Decision 5): `LIMIT` refuses the float a JavaScript number would go as.
- **Rows are used as they come.** The count is the first row's `count`, and a batch's deletions its `deleted`. A
  value that isn't a whole number, or no row, fails the call as an error would.
- **The batch size is the script's first argument**, a whole number from 1 of at most 15 digits, so that it stays a
  safe integer, and 400000 with none. The shell script passes none, so the route's runs delete 400000 at a time, as
  now. Any other argument prints
  `Usage: node deleteAllRelationships.js [batch size, a whole number from 1]` on stderr and exits 1 before anything is
  made or read. The argument lets a test graph be emptied in several batches.
- **Failures are fixed sentences** (Decision 7). Each call's failure becomes `fixedFailure(label, err)`, with the labels
  it has, and the lines that print it keep their words: `Error counting relationships: count relationships failed:
  <reason>` and `Error deleting batch: delete relationships batch failed: <reason>`. A failed count still leaves the
  count unknown, and a failed batch still ends the loop; the script still exits 0.
- **The script's work is `async function main()`** (Decision 8), run as
  `main().catch(fail).then(closeDriver).catch(logClose)`, as story 25's scripts run. `fail` writes
  `logFailure('delete all relationships', err)` and sets `process.exitCode = 1`; `logClose` writes
  `logFailure('close the driver', err)` and leaves the exit code. `main`'s own catch keeps its `Fatal error: <message>`
  line and sets `process.exitCode = 1` where it called `process.exit(1)`. The file calls `process.exit` nowhere.
- **The driver's credentials come from the conf** (Decision 8), through the helper's own reader. The script's
  `neo4jUri`, `neo4jUser` and `neo4jPassword` settings, the written-in password among them, and its `neo4j()` function
  go.
- **`cypher-shell` leaves the file.** It no longer requires `src/lib/cypher-shell.js`.
- **The route answers once.** When the delete runs past 2 minutes, the route answers from its timer, as now; when the
  shell script then closes, the handler logs `Delete all relationships process completed with code <code>` and, with
  `res.headersSent` true, sends nothing more. Before, its second `res.json` threw `ERR_HTTP_HEADERS_SENT` inside the
  child's `close` listener, which nothing catches, and that ended the server process. Each answer's body is as it was.
- **The shell script and the route table are not edited**, and the route only gains that one check.

## Where outputs change

- **A failure line names the call in the helper's words**: `<label> failed: <reason>` where it was
  `cypher-shell failed (<label>): <reason>`. The reasons are the driver's: `sign-in refused`, `Neo4j unreachable`,
  `database error`, `timed out`, or `unexpected` for a count or batch with no whole number in its row.
- **The helper's conf reader writes its lines** on the script's first call to Neo4j, on stdout: `Reading config for
  <key> from <path>` and `Found <key> (quoted)` for `NEO4J_USER`, `NEO4J_PASSWORD` and `NEO4J_URI`, key names only
  (security-auth-exposure #9). The route's `output` holds them.
- **A conf with no `NEO4J_PASSWORD`** signs in with an empty password, the helper's default, where the script used its
  written-in one.
- **An error `main` can't log** (its log file can't be written) ends with one `[failure] delete all relationships:`
  line, where Node printed the error and its stack for an unhandled rejection. The exit code is 1, as it was.
- **An argument changes the batch size.** The script ignored its arguments; one that isn't a whole number from 1 of at
  most 15 digits now ends it with the usage line and exit 1.
- **A run past 2 minutes no longer ends the server.** The route answers once, from its timer, and logs the completion
  when the shell script closes.

## Acceptance criteria

- [x] **AC-1 No Neo4j child process.** While the script runs, in every case of the suite, no child process runs
      `cypher-shell`. The file doesn't require `src/lib/cypher-shell.js` or name `runCypherShell`, and requires
      `src/lib/neo4j-driver.js` only inside a function.
- [x] **AC-2 Batches as before, with the size a parameter.** The count is one `runCypher` call and each batch one
      `writeCypher` call, each with no transaction config and its text as in "The change"; the script calls no other
      driver function but `closeDriver`. Each batch sends `batchSize` as a Neo4j integer, 400000 with no argument and
      the argument's value with one, up to 15 digits, and no query text holds it. Each text, with its value written in, is the text
      story 13 recorded. On the Cypher engine, a graph of 5 relationships with a batch size of 2 is emptied in 3
      batches, its nodes kept, and the script logs `SUCCESS: All relationships have been deleted` and removes
      `progress.json`. An argument of 15 digits reaches the driver as that integer. An argument that isn't a whole
      number from 1 of at most 15 digits (`0`, `-1`, `2x`, an empty string, 16 digits) prints the usage line, exits 1,
      and makes no folder and no driver call but `closeDriver`.
- [x] **AC-3 Stops on a failed batch.** For each driver failure kind, a failed first batch is the only batch sent; the
      script logs its line and `No more relationships to delete or an error occurred`, counts again, logs
      `WARNING: <n> relationships still remain`, keeps `progress.json`, leaves the graph as it was, and exits 0, as the
      code before this story does with a failed `cypher-shell` call.
- [x] **AC-4 Same outputs and answers.** For each case the suite recorded from the code before this story (an empty
      graph; several batches; resumed from `progress.json`; a failed count; a failed batch; a folder that can't be
      made), the script on the driver stand-in, given as rows what the `cypher-shell` stand-in printed, gives the same
      exit code, the same lines on stdout and stderr, and the same log file and `progress.json`, but for the failure
      sentences "Where outputs change" names and the times. The route runs the same shell script and answers its
      output in the same body, and it starts that same command, with the same answer, for a request whose body, query
      or params hold a batch size or other values; the handler's file names the request only as its parameter.
- [x] **AC-5 Guards kept.** The route table's entry is `OWNER_ACTION` and the route is registered once, as a `POST`,
      with the same handler and nothing in front of it, as before. Through the real `authMiddleware`, a visitor gets
      401 and a signed-in stranger 403, in any letter case and with a trailing slash, and the handler never runs; the
      owner, an admin and a direct-local caller reach it.
      *(Since ADR graph-operations-first-slice/0125 the entry is `OWNER_ONLY_ACTION`: an admin gets 403 too, and the owner and a direct-local caller reach it. The suite's AC-5 cases say so.)*
- [x] **AC-6 The driver is closed on every exit path.** In every case of the suite, failures, the usage error and the
      fatal path included, the script's last driver call is `closeDriver`, made once, and the script ends while the
      stand-in holds the event loop open until the driver is closed. The exit code is set before the close: the one
      `closeDriver` sees is the one the run ends with. A failed close writes one `[failure] close the driver:` line and
      leaves the exit code the work set. The file calls `process.exit` nowhere.
- [x] **AC-7 Failures are fixed sentences.** For each driver failure kind at the count and at a batch, the script logs
      `<label> failed: <reason>` in its line, and no line on stdout or stderr, no log file and no `progress.json` holds
      text from the driver's error.
- [x] **AC-8 The lists shrink.** Story 13's suite holds neither site nor the script's case, and its fixture neither
      text; it passes. `known.json` holds no entry for the script or the route, so its ceiling stays at 278 sites in
      134 files, and the failure-answers scan passes.
- [x] **AC-9 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`. Gate run `20261211T191809Z-94063-6790` on 7d5852b0, 11761 passed, 3 failed, 670 skipped,
      615 of 615 suites; the three failures are `router-stream-limit-on-connect`, which fails the same way on unchanged
      staging on macOS (BSD `sed`). The commits after it add tests, the double-answer check in the route and docs; the
      suites they touch were run on their own (Test evidence).
- [x] **AC-10 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [ ] **AC-11 Live check.** On a running instance with this change, `POST /api/delete-all-relationships` empties a
      throwaway graph's relationships, in batches when there are more than 400000, and answers as before. No instance
      image is built on the development machine, so this runs in the epic's measurement record (the last story of the
      breakdown in `docs/loom/`).
- [x] **AC-12 The route answers once on a long run.** When the shell script closes after the route's 2-minute timer
      has answered, the handler answers no more, throws nothing in the child's `close` listener, and logs
      `Delete all relationships process completed with code <code>`. The timer's answer is the body it was:
      `{ success: true, continueInBackground: true, message: 'Delete all relationships initiated', output }`.

## Test evidence

- `test/delete-all-relationships-on-the-driver.test.js`: 25 passed, 0 failed. At the tests commit, before the change, 6
  passed and 19 failed: no case reached the driver, the script still started `cypher-shell`, called `process.exit` and
  ignored its argument, and every count and batch read the `cypher-shell` stand-in's default text. The 6 that passed
  hold before and after: the 2 cases of AC-4 whose outputs don't depend on what a call answers (an empty graph, a
  folder that can't be made), the route's answer and the shell script's line (AC-4), and the 2 tests of AC-5.
- Six changes to the script, each made and run on its own, each failed at least one test: the batch size sent as a
  number, a failed close setting the exit code, the argument not checked, `main`'s rejection leaving the exit code at
  0, a batch's row read without the whole-number check, and the driver's message logged in place of the fixed sentence.
- `test/one-helper-runs-cypher-shell.test.js` 46 passed (AC-8; 49 before, the 3 gone being the 2 sites' AC-2 cases and
  the script's AC-5 case). `test/answer-failure.test.js` 55, `test/failure-answers-scan.test.js` 31 with the ceiling
  at 278 sites in 134 files, `test/failure-answers-handlers.test.js` 35, `test/failure-answers-walk.test.js` 21;
  `test/event-sync-on-the-driver.test.js` 31, `test/count-routes-on-the-driver.test.js` 28,
  `test/instance-status-reads-on-the-driver.test.js` 26 and `test/customer-graperank-on-the-driver.test.js` 36 (after
  the merge of story 25's final branch), each
  with none failed. `scripts/harness-lint.sh` reports one violation, which the base has too: story 25's status against
  its review.
- AC-9 holds on gate run `20261211T191809Z-94063-6790` (above). AC-11 is owed to the epic's measurement record.
- AC-10: `git diff --name-only` against the base names nothing under the protected paths.
- The review (`engineering-team/reviews/security-auth-exposure/26-delete-all-relationships-on-the-driver.md`): PASS
  WITH FIXES. 70 mutations on the script, the shell script, the route and the stand-in: 55 killed, 11 equivalent, 4
  findings (R1, R2, S21, S40), all of them gaps in the tests. Each finding now has a case, and each case fails with its
  mutation applied and passes on the code:
  - Should-fix 1 (R1, the route appending `req.body.batchSize`; R2, a query value): an AC-4 case calling the handler
    with a body, a query and params, each holding a batch size and other values (a space and `;` among them), which
    checks the command is the installed shell script's path and the answer an empty body's; and an AC-4 source case,
    the handler's file naming the request only as its parameter. Both fail under R1 and under R2.
  - Nit 1 (S21, the argument capped at 14 digits): an AC-2 case with a 15-digit argument, which reaches the driver as
    that integer; the story now says the size is at most 15 digits.
  - Nit 2 (S40, the exit code set after the close): AC-6 now reads `closeDriver`'s recorded `exitCode` in every case
    and requires the run's exit code (`null` for exit 0); under S40 the run whose log can't be written fails it.
  - Nit 4, raised into this story: the route's double answer (AC-12, "The change"). The AC-12 case stands in for
    `setTimeout` at 2 minutes and for an Express `res` that throws `ERR_HTTP_HEADERS_SENT` on a second answer. At the
    tests commit, before the check, it failed with the close listener throwing `ERR_HTTP_HEADERS_SENT`; it passes after.
    With the check moved above the completion line, it fails on the missing line.
  - Nit 3: the test plan's claim of a failure at the last count on its own now reads "at every count", which is what
    the suite runs. Nit 5: story 25's suite count above is 36.
- After the review's fixes, `test/delete-all-relationships-on-the-driver.test.js` 29 passed, 0 failed (25 before them);
  `test/one-helper-runs-cypher-shell.test.js` 46, `test/customer-graperank-on-the-driver.test.js` 36,
  `test/answer-failure.test.js` 55, `test/failure-answers-scan.test.js` 31, `test/failure-answers-handlers.test.js` 35,
  `test/failure-answers-walk.test.js` 21 and `test/openapi-coverage.test.js` 13, each with none failed.
  `scripts/harness-lint.sh` is clean.

## Decisions beyond ADR 0010

- **The batch size is the script's argument.** The breakdown asks for the batch size as an integer parameter; it goes
  to Neo4j as one, and the script takes it as an optional argument so a test can empty a small graph in several
  batches. The route passes none.
- **No timeout.** Neither call had one, so neither has one (Decision 6). The script holds its own driver, apart from
  the server's pool, so a slow batch holds no connection the routes need.
- **The route's double answer is fixed here.** The review found that the second answer ends the server process, and a
  run of more than a few batches reaches it, so the route gains the one check (AC-12) before AC-11's live run.
- **The stand-in's preload form runs the Cypher engine.** A scenario may give a `graph`; a statement no rule answers
  runs on `test/helpers/cypherEngine.js` over it, as the stand-in's `install` form already does, and the graph a run
  leaves is written to `graphRecord` when the process exits. Two lines, added after the preload's own.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **`deleteFollows.js`**, a copy of this script that nothing calls: the next story of the breakdown deletes it.
- **A confirmation step** for the route: there is none today, on the server or the page.
- **The other `cypher-shell` calls** and the helper itself: the stories after this one.
- **Anything under the protected paths** in AC-10.

## Follow-ups

- **A confirmation step, for the product owner.** One owner's or admin's POST deletes every relationship. A required
  parameter, such as `{ confirm: "delete all relationships" }` checked by the handler and sent by the page, would stop
  a stray click or a replayed request (the review's note 1 for the product owner; Open questions).
- **The shell script still exports the Neo4j settings** to the script, which no longer reads them.

## Open questions

- **A confirmation.** The route deletes every relationship with one owner's POST. The product owner may want a
  confirmation, on the page or as a parameter the route requires.

## Phase path

Refactor, Standard strictness: Planning → Architecture (ADR 0010 and its amendments) → Test Design → Implementation →
Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
- Test plan: `engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`
