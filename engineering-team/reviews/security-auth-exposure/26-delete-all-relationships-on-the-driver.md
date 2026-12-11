# Review of Story 26, deleting all relationships runs on the Bolt driver

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff G6.9.d-customer-graperank-on-driver..HEAD` at `7d5852b07`: commits `51cc83af4` (story and test
plan), `3f4b5c238` (tests) and `05071dd96` (the change), then a merge of story 25's final branch.
**Story:** `engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its four
amendments (the customer GrapeRank scripts' sets how a script closes the driver)
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The script does what the story and ADR 0010 say, and it deletes what it deleted before: the same
two texts, the batch size sent as a Neo4j integer, one auto-commit write per batch, the same stop on a failed or empty
batch, and the same lines, `progress.json` and exit codes in all six recorded cases. The route, the shell script and the
route table are untouched, and no value of a request reaches the new argument. The one should-fix is a test: nothing
fails if the route starts passing a request value to the script. None of the findings changes code, and none blocks the
merge.

- The count is one `runCypher(COUNT_RELATIONSHIPS)` and each batch one `writeCypher(DELETE_BATCH, { batchSize })`, both
  with no transaction config (Decision 6). `batchSize` goes through `wholeNumber` (Decision 5); no value reaches a
  query's text.
- A row with no whole number (no row, `null`, anything but a safe integer) fails the call as `unexpected`. A failed or
  empty batch answers 0, which ends the loop, so the loop can't spin on a bad answer.
- Each failure line is `fixedFailure(label, err).message` under story 13's labels. In AC-7's 8 failure runs and the 2
  failed-close runs, no output, log file or `progress.json` holds the marker, the stand-in's host or its query text.
- The file calls `process.exit` nowhere and ends `main().catch(fail).then(closeDriver).catch(logClose)`, as the
  amendment for story 25 sets. The usage check runs before anything is made or read.
- The credentials come from the conf through the helper's reader, as the server's own driver's do; on every install
  path the conf holds the three keys the script used to read from its environment (below).

70 mutations: 55 killed, 15 survived. 11 of the survivors are equivalent; 4 are findings (should-fix 1, nits 1 and 2).

## Quality gates

- [x] Gate, run by the coordinator on `7d5852b07` and read back with `node test/gate-status.js` in the worktree:

      ```
      20261211T191809Z-94063-6790 [g69e-story26] started 2026-12-11T19:18:09.305Z on 7d5852b0: FAIL, exit 1, 11761 passed, 3 failed, 670 skipped, 615/615 suites; failed: router-stream-limit-on-connect
      ```

      The three failures are all in `router-stream-limit-on-connect`, which uses GNU `sed` options and fails the same
      way on the base on macOS (stories 22 to 25 record the same three). In that run
      `delete-all-relationships-on-the-driver` passed 25, `one-helper-runs-cypher-shell` 46, `answer-failure` 55,
      `failure-answers-scan` 31, `failure-answers-handlers` 35, `failure-answers-walk` 21, `event-sync-on-the-driver` 31,
      `count-routes-on-the-driver` 28, `instance-status-reads-on-the-driver` 26 and `customer-graperank-on-the-driver`
      36. AC-9 holds.
- [x] The same suites on a copy of the worktree, unmutated: the same counts, none failed.
- [x] The story's "before" claim: the suite run on the copy holding the base's `deleteAllRelationships.js` gives 6
      passed and 19 failed, the six being the ones the story names.
- [x] The fixture: `--record-before` run on the copy holding the base's script writes `runs` and `answer` identical to
      the committed `test/fixtures/delete-all-relationships-on-the-driver/before.json` (times taken out, as the suite
      takes them out). Only `sites` differs, as it must: story 13's fixture no longer holds the two texts it copies.
- [x] Mutations: 70 on the script, the shell script, the route and the stand-in's engine and `graph` option, one at a
      time on a copy, each restored and checked by hash before the next.
- [x] `bash scripts/harness-lint.sh` on the copy: clean, 0 violations (the base's one violation, story 25's status, went
      with the merge).
- [x] AC-10: `git diff --name-only G6.9.d-customer-graperank-on-driver..HEAD` names nothing under
      `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or
      `src/operations/catalog/lifecycle/_seed.js`.
- [x] The design commit touches the story and plan only; the tests commit only `test/`; the code commit the script, the
      story and the plan. Nothing under `test/` changed after the tests commit but what the merge of story 25 brought.
- [ ] AC-11 live check: not run (no Neo4j here). Owed to the epic's measurement record.

## Acceptance criteria

| AC | Met by the code | A test fails when it breaks |
|---|---|---|
| AC-1 no `cypher-shell`; lazy require | yes; `deleteAllRelationships.js:11-18` | yes (S1, S3, S36, S42, S51) |
| AC-2 batches as before, the size a parameter | yes; `:33-34`, `:95`, `:109`, `:143-149` | yes (S4 to S9, S20, S22 to S27, S29 to S31, S53); the largest argument is not (nit 1) |
| AC-3 stops on a failed batch | yes; `:111-114`, `:173-181` | yes (S17, S18, G8; S16 is equivalent) |
| AC-4 same outputs and answers | yes; the six recorded runs match | yes (S14, S15, S19, S32, S41, S47 to S49); the route's answer for a request that carries values is not (should-fix 1) |
| AC-5 guards kept | yes; `src/middleware/routeAccess.js:186`, `src/api/index.js:287`, unchanged | yes (by source and through the real `authMiddleware`) |
| AC-6 the driver closed on every path | yes; `:211-214` | yes (S33 to S39); the exit code set before the close is not (nit 2) |
| AC-7 fixed sentences | yes; `:101`, `:112` | yes (S14, S18, S19) |
| AC-8 lists shrink | yes; 2 sites and the `deleteAll` script gone from story 13's suite and fixture; `known.json` names neither file | story 13's suite 46, the scan 31 at 278 in 134 |
| AC-9 gate | the coordinator's run above | holds |
| AC-10 protected paths | yes | checked by hand |
| AC-11 live check | not shown | owed |

## The guard, and who can reach the argument

- **The route table.** `'POST /api/delete-all-relationships': OWNER_ACTION` (`src/middleware/routeAccess.js:186`), and
  one registration, `app.post('/api/delete-all-relationships', pipeline.handleDeleteAllRelationships)`
  (`src/api/index.js:287`). Neither file is in the diff. AC-5's harness run through the real `authMiddleware` gives 401
  to a visitor and 403 to a signed-in stranger for the path, its upper-case form and a trailing slash, and lets the
  owner, an admin and a local caller through.
- **The argument.** The handler never reads `req`: it runs
  `exec('/usr/local/lib/node_modules/brainstorm/src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.sh')`
  (`src/api/pipeline/batch/commands/deleteAllRelationships.js:26`), a fixed string. The shell script runs
  `node "$(dirname "$0")/deleteAllRelationships.js"` with no `"$@"` (`deleteAllRelationships.sh:25`). Nothing else in
  `src`, `bin`, `scripts`, `setup` or `public` runs either file (`grep`); the page posts to the route with no parameters
  (`public/pages/home.html:1012-1016`). No request value can reach the batch size today. What a test pins: the shell
  script's line exactly (SH1 is killed), and the route's command for a request with an empty body only (should-fix 1).
- **What the argument could do if it were reached.** It sets how many relationships go per transaction, never which:
  every batch deletes from all of them. A large value makes one transaction as large as the graph; a value that isn't
  a whole number from 1 ends the script with the usage line before anything is read.

## Credentials

- **Before.** `deleteAllRelationships.sh` `source`s `/etc/brainstorm.conf`, which `export`s `NEO4J_URI`, `NEO4J_USER`
  and `NEO4J_PASSWORD` (`config/brainstorm.conf.template:70-72`; `bin/install.js:561` writes the same form), and the
  script read them from its environment, falling back to `bolt://localhost:7687`, `neo4j` and `neo4jneo4j`.
- **After.** The driver helper reads the same three keys with `getConfigFromFile` (`src/lib/neo4j-driver.js:43-45`)
  from `confPath()`, which is `/etc/brainstorm.conf` unless `BRAINSTORM_CONF_PATH` is set; no conf writer and no
  container setting sets it, so on an instance it is the file the shell script sources. The helper's quoted pattern
  reads `export NEO4J_URI="<value>"` lines as written. Nothing the shell script or the route does depends on the environment
  values any more; the shell script still exports them (the story's Follow-ups).
- **The written-in password.** It applied only when `NEO4J_PASSWORD` was unset or empty after the `source`. Every conf
  writer exports a non-empty value: the container's entrypoint defaults it to `neo4j` before rendering
  (`docker/entrypoint.sh:7`), and `bin/install.js` takes it from the environment or `neo4j`. The legacy
  `setup/install-neo4j.sh:189` sets Neo4j's first password to `neo4jneo4j` and then tells the owner to write it into
  the conf (`:202`). An instance whose conf held no password would have a control panel that can't sign in either,
  since the server's own driver reads the same key with the same empty default. Dropping it is safe, and it takes a
  written-in password out of the file.
- **One difference in the reader**, not this story's: `getConfigFromFile`'s quoted pattern stops at the first quote, so
  a password holding `"` or `'` reaches the driver cut short, where `source` gave it whole. The script now signs in as
  the server does; story 13's suite already notes the reader's limit.

## Batch semantics, against the code before

- **Counts.** `wholeOf(rows, 'count')` takes the first row's value; `count(r)` returns one row, an Integer that `toJS`
  makes a number. The old `parseInt` of the plain output's second line gave the same number.
- **A batch.** `MATCH ()-[r]->() WITH r LIMIT $batchSize DELETE r RETURN count(r) as deleted` returns one row, 0 when
  nothing is left. 0, no row, `null` or a failure all answer 0 to the loop, which logs
  `No more relationships to delete or an error occurred` and stops; the old code did the same for 0, a parse failure
  and a failed call. The loop's end on `deleted >= totalCount` and the final count are the old lines.
- **`progress.json`.** Saved after the first count and after each batch that deleted some; removed only when the final
  count is 0. A failed final count (`null`) logs nothing more and keeps it. Unchanged lines, and AC-4's recorded cases
  show the same file in each.
- **Exit codes.** 0 after a failed count or batch, as before; 1 from `main`'s catch (`:204`, where it called
  `process.exit(1)`), from `fail` (`:212`) and from the usage check (`:146`). The shell script reads it
  (`RESULT=$?`) and the route answers `success: true` whatever it is, as before.
- **Output.** The same lines, but for the failure sentences the story names, and the helper's conf-reader lines on
  stdout, which name keys and the conf's path, never a value. The stand-in replaces `getDriver`, so no test shows those
  lines; they are the helper's, unchanged since story 9.

## The stand-in's `graph` option and its merged header

- `test/helpers/neo4jDriverStandIn.js:256-257` add two lines after the preload's own: with `scenario.graph`, the
  engine runs on that object, and with `graphRecord` too, the object is written when the process exits. Both are
  guarded on `scenario.graph`, which no other suite's scenario sets (`grep` of the five suites that use the stand-in).
- With every preload run given an empty-graph engine (G4), all five suites still pass, so no current suite depends on
  the guard; with the guard as written, their scenarios run as before. G5, G6, G10 and G11 are equivalent for the same
  reason or because the stand-in already does the check (below).
- The header's lines on `closeFails` and `exitCode` came with the merge of story 25's final branch; story 26's suite
  uses its own close-failing preload and reads no `exitCode` (nit 2). `customer-graperank-on-the-driver` passes 36
  with the merged stand-in, the count story 25's final branch gives.

## Public-repository check

No person's name, no board or proposal id and no em dash in the added lines of the diff (added lines searched for
names, ids of the board's form and the em dash character). The story points to `docs/loom/` for the epic's breakdown, as stories 22 to 25
did. The code's comments name the story as `security-auth-exposure #26`. The commits' author is the repository's usual
noreply address.

## Findings

### Must fix

None.

### Should fix

1. **No test fails if the route passes a request value to the script (mutations R1, R2).**
   `test/delete-all-relationships-on-the-driver.test.js:233` calls the handler with `{ method: 'POST', body: {} }`
   only, and AC-4 (`:477-486`) compares the command for that request. Appending `req.body.batchSize`, or a query value,
   to the `exec` string in `src/api/pipeline/batch/commands/deleteAllRelationships.js:26` passes every suite. Before
   this story the script ignored its arguments, so such an edit did nothing; now it would set the batch size of an
   owner-only route that deletes data. Fix: in the AC-4 route test, also call the handler with a body, a query and
   params each holding `batchSize: '1'` (and a value with a space and `;`), and assert the command is
   `INSTALLED_SH` every time; or add to AC-5 a source check that the handler reads nothing of `req`.

### Nits

1. **The largest accepted argument is not shown (mutation S21).** `deleteAllRelationships.js:28`,
   `/^[1-9][0-9]{0,14}$/`. Capping at 14 digits passes: the suite refuses 16 digits but never runs 15. The story says
   "a whole number from 1" (the story, line 77) and names no cap. Fix: say in the story and the usage line that the size is at
   most 15 digits, and add a run with a 15-digit argument that reaches the driver with that integer.
2. **The exit code set before the close is not shown (mutation S40).** `deleteAllRelationships.js:211-213`. Setting
   `process.exitCode = 1` after `closeDriver` resolves passes; the stand-in records the code on the close
   (`test/helpers/neo4jDriverStandIn.js:248`, from the merge), but the suite never reads it. The amendment's order is
   `main().catch(fail).then(closeDriver)`, with `fail` setting the code first. Fix: in AC-6
   (`test/delete-all-relationships-on-the-driver.test.js:563`), assert the close's `exitCode` equals the run's exit code
   (`1` for the fatal, usage and log-blocked runs, `null` for the rest).
3. **The test plan claims a failure at the last count on its own** (the test plan, line 111). The suite's count failures
   fail every count (`test/delete-all-relationships-on-the-driver.test.js:270`, one rule for both). AC-4's failed count covers the final count's failure, so the
   behaviour is shown. Fix: reword the line to "at every count", or add a run whose rule fails only the second count.
4. **The double answer's follow-up understates it** (the story, line 203). The second `res.json` throws
   `ERR_HTTP_HEADERS_SENT` inside the child's `close` listener, and the server registers no `uncaughtException`
   handler, so it ends the server process (reproduced with a stand-in Express app doing what the handler does). Fix:
   say so in the follow-up; see "For the product owner" 2.
5. **The story's suite counts predate the merge** (the story, line 171): `customer-graperank-on-the-driver` passes 36 after
   the merge of story 25's final branch, where the story says 29. Fix: update the count.

### Harness friction

1. The coordinator's gate was reading the worktree, so the suites and mutations ran on a copy. The two mutants that
   make the script hang (the driver never closed, a batch of 0 that continues) cost about 30 seconds per child run.
2. The branch name holds the board's task id, which a public pull request shows as its head ref (stories 24 and 25's
   reviews noted the same).

## Mutation table

70 mutations, one at a time on a copy of the worktree. Each ran `delete-all-relationships-on-the-driver` first; a
survivor then ran `one-helper-runs-cypher-shell`. The stand-in's mutations ran
`delete-all-relationships-on-the-driver`, `customer-graperank-on-the-driver`, `event-sync-on-the-driver`,
`count-routes-on-the-driver` and `instance-status-reads-on-the-driver`. The failure-answers suites read `src/api/`,
`src/middleware/` and `src/operations/`, not the script, and ran only in the gate. **Killed: 55. Survived: 15, 11
equivalent and 4 findings.** The test named is the first that failed.

`src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js`

| # | Mutation | Result |
|---|---|---|
| S1 | driver helper required at load | killed, AC-1 (source) |
| S2 | wrong path to the helper | killed, AC-2 |
| S3 | count text `AS count` | killed, AC-1, AC-2, AC-4, AC-7 |
| S4 | batch size written into the text | killed, AC-2 |
| S5 | batch size sent as a JavaScript number | killed, AC-2 |
| S6 | count through `writeCypher` | killed, AC-2 |
| S7 | batch through `runCypher` | killed, AC-2 |
| S8 | count with a 30 s timeout | killed, AC-2 |
| S9 | batch with a 300 s timeout | killed, AC-2 |
| S10 | whole-number check only `typeof 'number'` | survived, equivalent: `count(r)` is an Integer, which `toJS` makes a whole number, and `null` fails both checks |
| S11 | no whole-number check | killed, edge |
| S12 | value from the last row | survived, equivalent: both queries aggregate to one row |
| S13 | no whole number answers 0 | killed, edge |
| S14 | count line logs the driver's message | killed, AC-4 failed count |
| S15 | failed count answers 0 | killed, AC-4 failed count (it would log SUCCESS and remove `progress.json`) |
| S16 | failed batch answers `null` | survived, equivalent: `null > 0` is false, as `0 > 0` is, and nothing else reads it |
| S17 | failed batch rethrown (fatal) | killed, AC-3 |
| S18 | batch label changed | killed, AC-3 |
| S19 | count line holds the error's name | killed, AC-4 failed count |
| S20 | argument up to 16 digits | killed, AC-2 usage |
| S21 | argument up to 14 digits | **survived, finding** (nit 1) |
| S22 | argument `0` accepted | killed, AC-2 usage |
| S23 | pattern unanchored at the end | killed, AC-2 usage |
| S24 | usage on stdout | killed, AC-2 usage |
| S25 | usage exits 0 | killed, AC-2 usage |
| S26 | usage check after the folders are made | killed, AC-2 usage |
| S27 | an empty argument read as none | killed, AC-2 usage |
| S28 | argument through `parseInt` | survived, equivalent: the pattern admits digits only |
| S29 | argument ignored | killed, AC-2 |
| S30 | second argument read | killed, AC-2 |
| S31 | default batch size 40000 | killed, AC-2 |
| S32 | `main`'s catch leaves the exit code | killed, AC-4 folder |
| S33 | `fail` leaves the exit code | killed, edge log |
| S34 | `fail`'s label changed | killed, edge log |
| S35 | `fail` prints the error | killed, edge log |
| S36 | driver never closed | killed, AC-1, AC-6 (the script does not end) |
| S37 | a failed close sets exit 1 | killed, AC-6 failed close |
| S38 | `logClose` dropped | killed, AC-6 failed close |
| S39 | `finally(closeDriver)` before `fail` | killed, AC-6 failed close |
| S40 | exit code set after the close | **survived, finding** (nit 2) |
| S41 | fatal line `String(error)` | killed, AC-4 folder |
| S42 | first count not awaited | killed, AC-1 |
| S43 | batch not awaited | killed, AC-2 |
| S44 | final count not awaited | killed, AC-2 engine |
| S45 | a batch of 0 continues | killed, AC-1, AC-6 (the loop spins when the count fails) |
| S46 | loop ends on `>` | killed, AC-2 engine |
| S47 | progress not saved per batch | killed, AC-4 several batches |
| S48 | failed final count read as 0 | killed, AC-4 failed count |
| S49 | failed final count warns | killed, AC-4 failed count |
| S50 | `progress.json` kept on success | killed, AC-2 engine |
| S51 | count column `total` | killed, AC-1 |
| S52 | batch column `count` | killed, AC-2 |
| S53 | usage text changed | killed, AC-2 usage |
| S54 | a negative value refused too | survived, equivalent: neither query returns a negative number |
| S55 | count given `{}` as parameters | survived, equivalent: `runCypher`'s default is `{}` |

The shell script and the route

| # | Mutation | Result |
|---|---|---|
| SH1 | `deleteAllRelationships.sh` passes `"$@"` | killed, AC-4 shell script |
| R1 | the route appends `req.body.batchSize` | **survived, finding** (should-fix 1) |
| R2 | the route appends a query value | **survived, finding** (should-fix 1) |

`test/helpers/neo4jDriverStandIn.js`, the engine and the `graph` option

| # | Mutation | Result |
|---|---|---|
| G1 | the graph never given to the engine | killed, AC-2 engine |
| G2 | the graph never recorded | killed, AC-2 engine |
| G3 | the engine on a copy, the record the start graph | killed, AC-2 engine |
| G4 | every preload run given an empty-graph engine | survived, equivalent: no other suite's preload scenario leaves a statement to the engine, so all five pass |
| G5 | engine only with a record | survived, equivalent: every scenario with a graph gives a record |
| G6 | a record without a graph | survived, equivalent: no scenario gives a record without a graph |
| G7 | no statement runs on the engine | killed, AC-2 engine |
| G8 | engine answers before the rules | killed, AC-3 |
| G9 | a write on the engine not saved | killed, AC-2 engine |
| G10 | writes run atomic | survived, equivalent: a write already runs on a copy saved only on success |
| G11 | reads run with `write: true` | survived, equivalent: the stand-in refuses a write in a read before the engine sees it |
| G12 | a graph run records no calls | killed, AC-2 |

## For the product owner

1. **A confirmation** (the story's open question). One owner's or admin's POST deletes every relationship, with no
   confirmation on the page or the server. The guard holds, and this story doesn't change who can reach it. A required
   parameter (`{ confirm: "delete all relationships" }`, checked by the handler and sent by the page) would stop a
   stray click or a replayed request. I recommend it as a follow-up story.
2. **A run past 2 minutes ends the server process.** The route answers from its 2-minute timer and again when the
   script ends; the second answer throws in a child's `close` listener, which nothing catches. This was true before the
   story. Deleting more than a few batches will run past 2 minutes on the driver too, and AC-11 asks for a run "in
   batches when there are more than 400000", which will likely reach it. The follow-up should come before AC-11's run,
   or AC-11 should record the restart.
3. **The written-in password is gone.** Safe on every install path (Credentials, above). An instance that relied on it
   would already fail to sign in from the control panel.
4. **AC-11 is owed** to the epic's measurement record, and with it what the stand-in can't show: a 400000-row delete
   in one auto-commit transaction through the driver, with no timeout, inside Neo4j's transaction memory.

## On PASS

- [ ] The story's `**Status:**` flip to `Done` is left to the coordinator: by brief, this commit holds the review file
      alone.
- [ ] Completion detection: the story belongs to no book yet, so there is none to offer.
