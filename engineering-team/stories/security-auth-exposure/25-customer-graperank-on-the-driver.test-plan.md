# Test Plan: Story 25: The customer GrapeRank scripts run on the Bolt driver

**Story:** `engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its amendment
for this story
**Book:** none yet
**Date:** 2026-12-11
**State:** written. `test/customer-graperank-on-the-driver.test.js`, registered after story 24's suite. Cases added
for the review's findings, marked "(review)" below.

## Coverage map

The new suite is `test/customer-graperank-on-the-driver.test.js`, registered in `test/registry.js` after story 24's
suite. It is stack-free: no Neo4j, no APOC, no network, no root. The scripts run in a child Node process, as story 13's
suite runs them, with two preloads:

- **`test/helpers/cypherShellStandIn.js`**, as story 13 uses it: it replaces `child_process`, answering the scripts'
  `source … && echo $KEY` reads from the case's conf values and `mkdir`, `chown` and `chmod` with nothing, records every
  call, pins `Date.now`, and sends every path under `/var/lib/`, `/var/log/` and `/etc/` to a temp folder.
- **`test/helpers/neo4jDriverStandIn.js` in its new preload form** (the amendment): it puts the stand-in in
  `require.cache` at the helper's path, answers from the case's rules, and writes every call to a file when the process
  exits. Its first call opens a timer that holds the event loop until `closeDriver`, as the driver's open connections
  do, so a script that never closes the driver doesn't end.

`BRAINSTORM_LOG_DIR` points into the temp folder, so the task events land there. The child's stdout and stderr, its exit
code, the calls of both stand-ins and every file it leaves under the temp folder are read after it ends.

**What the old code did**, recorded once at the base commit and kept in
`test/fixtures/customer-graperank-on-the-driver/before.json`:

- `sites`: the 4 texts story 13 recorded for these sites, copied before they leave
  `test/fixtures/one-helper-runs-cypher-shell/before.json`.
- `runs`: for each case of AC-4, what the old code gave with the `cypher-shell` stand-in printing each read's rows in
  `--format plain`, as `cypher-shell` prints them: the exit code, the lines on stdout and stderr, and every file left
  (`scorecards_init.json`, the events, `updateNeo4jWithApoc.log`, `updateNeo4j.cypher`, the import folder). Times and
  stack frames are taken out of the lines.
- How it was recorded: the suite's `--record-before` mode, which refuses to run once the scripts no longer require
  `src/lib/cypher-shell.js`.

Each case is written once in the suite, with its arguments, conf values, files and rows; the recorder turns the rows
into `cypher-shell`'s plain text and the suite hands the same rows to the driver stand-in.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 in every case, no child process runs cypher-shell` | child |
| AC-1 | `AC-1 neither file requires the cypher-shell helper or names runCypherShell, and each requires the driver helper only inside a function` | source |
| AC-2 | `AC-2 the reachability check is one runCypher call with its constant query and a 30 s timeout` | child |
| AC-2 | `AC-2 each score read is one streamCypher call with its constant query and a 300 s timeout` | child |
| AC-3 | `AC-3 on the Cypher engine, each score query with its parameters finds what the old text found` | engine |
| AC-3 | `AC-3 the reachability query with its values written in is the text story 13 recorded` | fixture |
| AC-4 | `AC-4 <case> gives what the old code gave`, one per recorded case | child, fixture |
| AC-4 | `AC-4 the update sets up its log folder with the commands the old code ran, after the usage check and before the conf is read` (review) | child |
| AC-5 | `AC-5 the score reads reach the script only through streamCypher's callback` | child |
| AC-5 | `AC-5 streamCypher opens a read session, passes its txConfig to run, hands each record on before the result completes, and closes the session` | helper, fake `driver()` |
| AC-5 | `AC-5 streamCypher called with three arguments gives session.run no transaction config, as _system.js's cypherEach calls it` (review) | helper, fake `driver()` |
| AC-6 | `AC-6 the pubkeys, the customer id and the file name reach the driver as parameters, the id as a Neo4j integer, and no query text holds them` | child |
| AC-6 | `AC-6 a customer id that isn't 1 to 15 digits sends no read and no write` | child |
| edge | `edge: a score row with no pubkey is skipped, and hops read as an integer, a number, null or absent` | child |
| edge | `edge: a score row whose pubkey is an empty string is skipped, and a score given as a string is read as its number` (review) | child |
| edge | `edge: the customer is the owner and a conf value is empty, so the owner's scores are not read` (review) | child |
| AC-7 | `AC-7 the update is one writeCypher call with no transaction config, and its text with the values written in is the statement the old code wrote, without its semicolon` | child, fixture |
| AC-8 | `AC-8 in every case the last driver call is closeDriver, and the script ends` | child |
| AC-8 | `AC-8 neither file calls process.exit` | source |
| AC-8 | `AC-8 initializeScorecards: when main's catch runs (no customer folder), the script exits 1 with its line and closes the driver after setting the exit code` (review) | child |
| AC-8 | `AC-8 updateNeo4jWithApoc: when main rejects (its log folder cannot be made), the script exits 1 with one fixed line and closes the driver after it` (review) | child |
| AC-8 | `AC-8 a failed close is logged as one fixed line, leaves the exit code, and shows nothing of the close's error` (review) | child |
| AC-9 | `AC-9 initializeScorecards: each failure kind at each read falls back to a cold start with a fixed line, exit 0, and nothing of the driver's error` | child |
| AC-9 | `AC-9 updateNeo4jWithApoc: each failure kind exits 1 with fixed lines, and nothing of the driver's error in any output or file` | child |
| AC-10 | the three config and GrapeRank suites, unchanged | `test/config-parse-leak.test.js`, `test/config-source-stderr.test.js`, `test/graperank-shared-csv-race.test.js` |
| AC-11 | the whole suite, with the 4 sites and two scripts removed (below) | `test/one-helper-runs-cypher-shell.test.js` |
| AC-11 | `R10 known.json holds exactly the ceiling`, at 278 in 134 | `test/failure-answers-scan.test.js` |
| AC-12 | a running instance with this change | live, in the epic's measurement record |
| AC-13 | the whole registry, read with `npm run gate:status` | gate |
| AC-14 | `git diff --name-only` against the base names nothing under the protected paths | manual |

### The cases of AC-4

| Case | Script and arguments | What the rows or conf hold |
|---|---|---|
| warm start, own scores | `initializeScorecards.js <customer> 7 <name> warmStart` | the customer's scores: two ratees, one pubkey not among the ratees, a row with `average` null and one with `input` a whole number |
| warm start, owner within reach | same | no customer scores; the owner 2 hops away; the owner's scores |
| warm start, the customer is the owner | same, the conf's owner the customer | no customer scores; the owner's scores |
| warm start, owner out of reach | same | no customer scores; no reachability row |
| warm start, no owner in the conf | same | no customer scores; `BRAINSTORM_OWNER_PUBKEY` empty |
| warm start, a conf value empty | same | `NEO4J_PASSWORD` empty |
| cold start | `initializeScorecards.js <customer> 7 <name>` | none read |
| `ratees.csv` missing | warm start | the customer's scores |
| update | `updateNeo4jWithApoc.js <customer> 7 <name>` | `scorecards.json` with three pubkeys; the procedure's row |
| update, scorecards missing | same | no `scorecards.json` |
| update, a conf value empty | same | `NEO4J_URI` empty |
| update, usage | `updateNeo4jWithApoc.js <customer>` | none read |

`ratees.csv` holds a header, the customer, ratees with and without quotes, a repeated pubkey and a blank line.

## Existing suites and fixtures that change

Each change goes in the tests commit, so the code commit edits nothing under `test/`.

| File | Change | Why |
|---|---|---|
| `test/helpers/neo4jDriverStandIn.js` | `streamCypher` records the `txConfig` it is given; the preload form (above), with `{ "$int": "<digits>" }` read as a Neo4j integer in rows and written for one in recorded parameters. After the review: in the preload form, `closeDriver`'s record holds `exitCode`, and a scenario's `closeFails: true` makes `closeDriver` reject with the marker. | The amendment; Decision 10 left the preload form to the first story that moves a script. |
| `test/one-helper-runs-cypher-shell.test.js` | Remove the 4 sites from `SITES`, the `scorecards` and `apoc` entries of `SCRIPTS`, their rows of `SITE_LIMITS`, and what only they used (`CONF_RULES`, `SOURCE_CONF`, `OWNER_PK`, `CUSTOMER_PK`). Update its comments and counts (14 script sites in 6 files). | The sites no longer start `cypher-shell`, so the suite would fail on "no call recorded". |
| `test/fixtures/one-helper-runs-cypher-shell/before.json` | Remove the 4 `sites`, after they are copied to the new fixture. | As above. |
| `test/registry.js` | Register `customer-graperank-on-the-driver.test.js` after story 24's suite, with a comment naming the story and ADR 0010. | Every suite runs from the registry. |

## Suites that need no change

Checked against the code, and run before and after the code commit.

- **`test/config-parse-leak.test.js`** reads both files for `source` calls and holds them to bash's stderr ignored and
  `.status` logged. The calls stay as they are.
- **`test/config-source-stderr.test.js`** reads the owner's `initializeScorecards.js`, which this story doesn't touch.
- **`test/graperank-shared-csv-race.test.js`** reads `personalizedGrapeRank.sh` for the two script names, which stay.
- **`test/answer-failure.test.js`**, **`test/failure-answers-*.test.js`**: the scan reads `src/api/`,
  `src/middleware/`, `src/operations/` and the firmware install, not these scripts; `known.json` has no entry for them.
- **`test/operations/lifecycle/migrate-job.test.js`** K6, which runs the real `streamCypher` against a fake whose `run`
  takes no transaction config: an `undefined` third argument changes nothing there.
- **`test/event-sync-on-the-driver.test.js`**, **`test/count-routes-on-the-driver.test.js`** and
  **`test/instance-status-reads-on-the-driver.test.js`**: the stand-in's `install` form keeps its exports and records.

## Edge cases

- [x] **Rows as the driver gives them.** `hops` as a Neo4j integer, as a number, as `null` and absent; a score as a
      float, a whole number, `null` and a string; a pubkey that is `null` or an empty string.
- [x] **The customer is the owner**, so no reachability read is made.
- [x] **A conf value empty**, so no read is made and no driver call but `closeDriver`, the customer being the owner
      or not.
- [x] **`main`'s catch and its rejection.** `initializeScorecards.js` with no customer folder, and
      `updateNeo4jWithApoc.js` with its log folder failing to be made, each exit 1 and close the driver after setting
      the exit code.
- [x] **A failed close**, in each script and after a failed update: the exit code is the work's, and the close's
      error shows nowhere.
- [x] **A customer id of `7x`, `-1`, an empty string and 16 digits**, none of which reaches the driver.
- [x] **A failure at the customer's read, at the reachability read and at the owner's read**, each on its own, so each
      fallback line is seen.
- [x] **A script that never closes the driver.** The stand-in's held timer keeps it running until the suite's timeout,
      shown with a one-line script, so AC-8's check that the script ends can fail.
- [x] **A pass that only looks right.** Each "no call" assertion is paired with one that the script ran to its end.

## Known limits

- **The stand-in is not Neo4j, and the engine is not APOC.** Whether `apoc.periodic.iterate` hands `params` to its
  inner statement, whether a 300-second transaction timeout reaches a streamed read, and whether Neo4j 5.26 matches the
  stored `customer_id` with an integer parameter as it matched the literal, are shown on Neo4j itself (AC-12).
- **The engine runs no `shortestPath`.** AC-3 compares that query's text with the old one, with values written in.
- **The recorded runs are the old code under a stand-in.** What `cypher-shell` prints is the stand-in's plain text,
  built the way `cypher-shell` prints plain format: a header of the column names, then one line per row, strings in
  double quotes, `NULL` for null, values joined by `, `.

## Measurement

This story measures no time.

## Test infrastructure

- Test framework: the pattern the suites use (`node test/<file>.test.js`).
- Concept Graph API: not used.
- Firmware state: none.
- Fixtures: `test/fixtures/customer-graperank-on-the-driver/before.json` (new). The stand-ins:
  `test/helpers/neo4jDriverStandIn.js`, `test/helpers/cypherShellStandIn.js`, `test/helpers/cypherEngine.js`.
- Environment: each child gets `CSI_SCENARIO`, `SDRIVER_SCENARIO`, `BRAINSTORM_LOG_DIR` and `BRAINSTORM_CONF_PATH`
  under a temp folder that the suite removes at the end.

## How to run

```
node test/customer-graperank-on-the-driver.test.js
node test/one-helper-runs-cypher-shell.test.js
node test/config-parse-leak.test.js
node test/config-source-stderr.test.js
node test/graperank-shared-csv-race.test.js
node test/instance-status-reads-on-the-driver.test.js
node test/count-routes-on-the-driver.test.js
node test/event-sync-on-the-driver.test.js
node test/answer-failure.test.js
node test/failure-answers-scan.test.js
node test/failure-answers-handlers.test.js
node test/failure-answers-walk.test.js
node test/operations/lifecycle/migrate-job.test.js
```

## Verification

Run on the code before the change, at the commit that adds the tests. Recorded in the story's Test evidence.
