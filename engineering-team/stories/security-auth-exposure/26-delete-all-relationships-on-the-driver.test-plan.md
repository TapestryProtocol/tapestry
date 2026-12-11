# Test Plan: Story 26: Deleting all relationships runs on the Bolt driver

**Story:** `engineering-team/stories/security-auth-exposure/26-delete-all-relationships-on-the-driver.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its
amendment for story 25
**Book:** none yet
**Date:** 2026-12-11
**State:** written, and extended for the review's findings. `test/delete-all-relationships-on-the-driver.test.js`,
registered after story 25's suite.

## Coverage map

The new suite is `test/delete-all-relationships-on-the-driver.test.js`, registered in `test/registry.js` after story
25's suite. It is stack-free: no Neo4j, no network, no root. The script runs in a child Node process, as story 25's
suite runs its scripts, with two preloads:

- **`test/helpers/cypherShellStandIn.js`**: it replaces `child_process`, records every call, and sends every path under
  `/var/lib/`, `/var/log/` and `/etc/` to a temp folder. For the code before the change it answers each `cypher-shell`
  call from the case's rules, in `--format plain`.
- **`test/helpers/neo4jDriverStandIn.js` in its preload form**: it puts the stand-in at the helper's path, answers from
  the case's rules, writes every call to a file when the process exits, and holds the event loop from its first call
  until `closeDriver`. This story adds a `graph` to its scenario: a statement no rule answers runs on
  `test/helpers/cypherEngine.js` over that graph, and the graph the run leaves is written to `graphRecord`.

`BRAINSTORM_LOG_DIR` points into the temp folder. `LC_ALL` and `LANG` are `en_US.UTF-8`, so the numbers the script
writes with `toLocaleString` read the same on every machine. The child's stdout and stderr, its exit code, the calls of
both stand-ins, the graph it left and every file it left under the temp folder are read after it ends.

**What the old code did**, recorded once at the base commit and kept in
`test/fixtures/delete-all-relationships-on-the-driver/before.json`:

- `sites`: the 2 texts story 13 recorded for these sites, copied before they leave
  `test/fixtures/one-helper-runs-cypher-shell/before.json`.
- `runs`: for each case of AC-4, what the old code gave with the `cypher-shell` stand-in printing each answer in plain
  format: the exit code, the lines on stdout and stderr, the log file and `progress.json`. Times and the time estimates'
  numbers are taken out of the lines.
- `answer`: what the route answered, with `exec` replaced by a stand-in that printed the recorded output of the empty
  graph's case.
- How it was recorded: the suite's `--record-before` mode, which refuses to run once the script no longer requires
  `src/lib/cypher-shell.js`.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 in every case, no child process runs cypher-shell` | child |
| AC-1 | `AC-1 the file does not require the cypher-shell helper or name runCypherShell, and requires the driver helper only inside a function` | source |
| AC-2 | `AC-2 the count is one runCypher call and each batch one writeCypher call, with their texts, no transaction config and nothing else` | child |
| AC-2 | `AC-2 each batch sends batchSize as a Neo4j integer, 400000 with no argument and the argument with one, and no text holds it` | child |
| AC-2 | `AC-2 the largest argument, 15 digits, reaches the driver as that integer` | child |
| AC-2 | `AC-2 each text with its value written in is the text story 13 recorded` | fixture |
| AC-2 | `AC-2 on the Cypher engine, 5 relationships with a batch size of 2 go in 3 batches, the nodes stay, and progress.json goes` | child, engine |
| AC-2 | `AC-2 an argument that isn't a whole number from 1 prints the usage line, exits 1, and makes nothing` | child |
| AC-3 | `AC-3 each failure kind at the first batch: one batch, its lines, a second count, the graph as it was, exit 0` | child, engine |
| AC-3 | `AC-3 the code before the change stops on a failed batch the same way` | fixture |
| AC-4 | `AC-4 <case> gives what the old code gave`, one per recorded case | child, fixture |
| AC-4 | `AC-4 the route runs the same shell script and answers its output as before` | handler, fixture |
| AC-4 | `AC-4 the route starts the same command and gives the same answer whatever the request holds in its body, query and params` | handler |
| AC-4 | `AC-4 the route's handler reads nothing of the request` | source |
| AC-4 | `AC-4 the shell script runs the script with no argument and reads its exit code` | source |
| AC-5 | `AC-5 the route table and the registration are as they were` | source |
| AC-5 | `AC-5 through the real authMiddleware, a visitor gets 401 and a stranger 403, in any case and with a trailing slash; the owner, an admin and a local caller reach the handler` | child, `test/helpers/accessHarness.js` |
| AC-6 | `AC-6 in every case the last driver call is closeDriver, made once, and the script ends`, with the exit code `closeDriver` recorded equal to the run's | child |
| AC-6 | `AC-6 a failed close writes one failure line and leaves the exit code the work set` | child |
| AC-6 | `AC-6 the file calls process.exit nowhere` | source |
| AC-7 | `AC-7 each failure kind at the count and at a batch logs a fixed sentence, and nothing of the driver's error is left anywhere` | child |
| edge | `edge: a count or batch with no whole number in its row fails as unexpected, and integers read as numbers` | child |
| edge | `edge: a log file that can't be written ends with one failure line and exit 1` | child |
| AC-8 | the whole suite, with the 2 sites and the script's case removed (below) | `test/one-helper-runs-cypher-shell.test.js` |
| AC-8 | `R10 known.json holds exactly the ceiling`, at 278 in 134 | `test/failure-answers-scan.test.js` |
| AC-9 | the whole registry, read with `npm run gate:status` | gate |
| AC-10 | `git diff --name-only` against the base names nothing under the protected paths | manual |
| AC-11 | a running instance with this change | live, in the epic's measurement record |
| AC-12 | `AC-12 a run past 2 minutes answers once, from the timer; the close logs the completion and throws nothing` | handler, a stand-in `setTimeout` and Express `res` |

### The cases of AC-4

Each runs with no argument, so the batch size is 400000.

| Case | What the answers hold |
|---|---|
| an empty graph | the count 0; a batch deletes 0 |
| several batches | the count 1000000; each batch deletes 400000, so the third reaches the count |
| resumed from progress.json | `progress.json` with 400000 of 1000000 deleted; each batch deletes 400000 |
| a failed count | each count fails; a batch deletes 0 |
| a failed batch | the count 5; the batch fails |
| a folder that can't be made | a file where the progress folder goes |

The two failure cases compare with each failure sentence read as `<label> failed: <reason>`, the reason taken out: the
old code's reason is the `cypher-shell` stand-in's (`exit 1`) and the new one the driver's.

## Existing suites and fixtures that change

Each change goes in the tests commit, so the code commit edits nothing under `test/`.

| File | Change | Why |
|---|---|---|
| `test/helpers/neo4jDriverStandIn.js` | The preload form reads `graph` and `graphRecord` from its scenario (above): two lines after the preload's own, and a line in its header. | AC-2 and AC-3 empty a graph in batches, which a rule's fixed rows can't. |
| `test/one-helper-runs-cypher-shell.test.js` | Remove the 2 sites from `SITES` and the `deleteAll` entry of `SCRIPTS`. Update its comments and counts (12 script sites in 5 files). | The sites no longer start `cypher-shell`, so the suite would fail on "no call recorded". |
| `test/fixtures/one-helper-runs-cypher-shell/before.json` | Remove the 2 `sites`, after they are copied to the new fixture. | As above. |
| `test/registry.js` | Register `delete-all-relationships-on-the-driver.test.js` after story 25's suite, with a comment naming the story and ADR 0010. | Every suite runs from the registry. |

## Suites that need no change

Checked against the code, and run before and after the code commit.

- **`test/answer-failure.test.js`**, **`test/failure-answers-*.test.js`**: the scan reads `src/api/`,
  `src/middleware/`, `src/operations/` and the firmware install. The route file is under `src/api/`; its one edit, the
  check of `res.headersSent` (AC-12), answers no failure, and `known.json` has no entry for it or the script.
- **`test/admin-action-sweep*.test.js`**: they derive the owner's routes from the table, whose entry stays.
- **The suites of stories 22, 23, 24 and 25**: the stand-in's `install` form and its preload form without a `graph` are
  as they were.

## Edge cases

- [x] **Rows as the driver gives them.** A count and a deletion as a Neo4j integer and as a number; no row; a value
      that is `null`.
- [x] **A failure at every count (the first and the last together) and at a batch**, each on its own. The stand-in's
      rules answer every call of a text alike, so the last count does not fail on its own (Known limits).
- [x] **A batch size argument of `0`, `-1`, `2x`, an empty string and 16 digits**, none of which reaches the driver,
      and one of 15 digits, which does.
- [x] **A request with values in it.** A body, a query and params holding a batch size, a value with a space and
      `;`, and a list: the route starts the same command and answers the same.
- [x] **A run past 2 minutes.** The timer answers, then the shell script closes: one answer, nothing thrown, the
      completion logged.
- [x] **A log file that can't be written**, so `main`'s own catch throws.
- [x] **A failed close**, through a preload the suite writes that makes the stand-in's `closeDriver` reject after it has
      recorded the close.
- [x] **A pass that only looks right.** Each "no call" assertion is paired with one that the script ran to its end, and
      the engine case checks the graph had relationships before.

## Known limits

- **The stand-in is not Neo4j.** Whether a 400000-row batch fits Neo4j's memory, and how long a batch takes, are shown
  on Neo4j itself (AC-11).
- **A failure at the last count alone, or after earlier batches succeeded,** is not run: the stand-in's rules answer the same for every call of a
  text, so a failing batch fails from the first. Each batch is its own `writeCypher` call, which AC-2 checks, and the
  driver commits each auto-commit call on its own.
- **The recorded runs are the old code under a stand-in.** What `cypher-shell` prints is the stand-in's plain text, a
  header of the column name and one line with the value, as `cypher-shell` prints plain format.

## Measurement

This story measures no time.

## Test infrastructure

- Test framework: the pattern the suites use (`node test/<file>.test.js`).
- Concept Graph API: not used.
- Firmware state: none.
- Fixtures: `test/fixtures/delete-all-relationships-on-the-driver/before.json` (new). The stand-ins:
  `test/helpers/neo4jDriverStandIn.js`, `test/helpers/cypherShellStandIn.js`, `test/helpers/cypherEngine.js`,
  `test/helpers/accessHarness.js`.
- Environment: each child gets `CSI_SCENARIO`, `SDRIVER_SCENARIO`, `BRAINSTORM_LOG_DIR` and `BRAINSTORM_CONF_PATH`
  under a temp folder that the suite removes at the end.

## How to run

```
node test/delete-all-relationships-on-the-driver.test.js
node test/one-helper-runs-cypher-shell.test.js
node test/customer-graperank-on-the-driver.test.js
node test/instance-status-reads-on-the-driver.test.js
node test/count-routes-on-the-driver.test.js
node test/event-sync-on-the-driver.test.js
node test/answer-failure.test.js
node test/failure-answers-scan.test.js
node test/failure-answers-handlers.test.js
node test/failure-answers-walk.test.js
```

## Verification

Run on the code before the change, at the commit that adds the tests. Recorded in the story's Test evidence. The cases
added for the review's findings were run against each finding's mutation, applied and then restored, and at their
tests commit, before the route's check, where the AC-12 case failed; the story's Test evidence records both.
