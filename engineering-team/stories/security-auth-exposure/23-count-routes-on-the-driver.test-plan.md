# Test Plan: Story 23: The count routes run on the Bolt driver

**Story:** `engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its amendment
for this story
**Book:** none yet
**Date:** 2026-12-11
**State:** written. `test/count-routes-on-the-driver.test.js`, registered after story 22's suite.

## Coverage map

The new suite is `test/count-routes-on-the-driver.test.js`, registered in `test/registry.js` after story 22's suite. It
is stack-free: no Neo4j, no systemd, no network. Two things stand in.

- **The driver helper**, with story 22's `test/helpers/neo4jDriverStandIn.js`, installed before any route file is
  required and set with rules per case. It records each call's function, query, parameters and transaction config. Its
  engine form runs the queries on `test/helpers/cypherEngine.js`.
- **`child_process`**, with story 14's `test/helpers/failingChildProcess.js`, installed before any route file is
  required, since the files take `exec` when they load. A rule answers `systemctl is-active neo4j` with `active`, or
  with something else for the gate's cases. It records every call.

Handlers are called in this process with a mock request and response. The instance status is built as
`src/api/index.js` builds it, from the list, ranking and network handlers, each given a response that has only `json`.
stdout and stderr are captured at the stream. The driver failures hold a random marker, a host and port and the query
text in their messages. `Date.now` is fixed during the run, as story 13's suite fixed it, so the recorded timestamps
match.

`test/fixtures/count-routes-on-the-driver/answers-before.json` holds what story 13's suite recorded for these sites,
copied before they leave `test/fixtures/one-helper-runs-cypher-shell/before.json`: the eight answers (`influence`,
`hops`, `blacklist`, `whitelist`, `listStatus`, `rankingStatus`, `networkStatus`, `instanceStatus`), the requests that
gave them, the old query texts (`sites`), and the counts `cypher-shell` printed for them, written as rows.

The engine graph for AC-3 holds users with influence and hops below, at and above the thresholds tried, a user with no
hops, users with `blacklisted` 1, 0 and missing, and one node that is not a `NostrUser`.

| Criterion | Test name | File | Level |
|---|---|---|---|
| AC-1 | `AC-1 the four count routes each read once through runCypher, with a constant query, their parameters and a 15 s timeout` | new suite | handler |
| AC-1 | `AC-1 the list, ranking and network status read through runCypher with constant queries and a 15 s timeout, the network status's hops as a parameter` | new suite | handler |
| AC-1 | `AC-1 no query text holds a value from the request` | new suite | handler |
| AC-2 | `AC-2 wholeNumber gives a Neo4j integer for a safe integer and refuses anything else with a TypeError` | new suite | unit, real helper |
| AC-2 | `AC-2 hops reach the driver as Neo4j integers and influence thresholds as JavaScript numbers` | new suite | handler |
| AC-3 | `AC-3 the old query texts this suite rebuilds are the ones story 13 recorded` | new suite | fixture |
| AC-3 | `AC-3 on the Cypher engine, hops-count, influence-count and blacklist-count count what their old texts counted, for thresholds below, at and above stored values` | new suite | handler, engine |
| AC-3 | `AC-3 on the Cypher engine, the whitelist preview's four forms count what the old texts counted, the OR form with the blacklist clause included` | new suite | handler, engine |
| AC-3 | `AC-3 on the Cypher engine, the list, ranking and network status count what their old texts counted` | new suite | handler, engine |
| AC-4 | `AC-4 <handler> answers as it did on cypher-shell for the same counts`, one per handler, and one for the instance status's five parts | new suite | handler |
| AC-5 | `AC-5 no row, or a count that is not a whole number of 0 or more, answers as no match did` | new suite | handler |
| AC-6 | `AC-6 a bad threshold answers 400 with the route's fixed sentence, before any child process or driver call` | new suite | handler |
| AC-6 | `AC-6 the thresholds that answered before still reach the query` | new suite | handler |
| AC-7 | `AC-7 the four count routes: each driver failure kind answers the fixed sentence with one [failure] line, and nothing of the driver's error` | new suite | handler |
| AC-7 | `AC-7 the list, ranking and network status: each driver failure kind leaves the count at 0, with one [failure] line per failed read, and nothing of the driver's error` | new suite | handler |
| AC-8 | `AC-8 while each route runs, the only child process started is systemctl is-active neo4j, by the routes that started it before` | new suite | handler |
| AC-8 | `AC-8 the seven files require neither helper when they load, and none names runCypherShell or src/lib/cypher-shell.js` | new suite | load and scan |
| AC-8 | `AC-8 a stand-in installed after a route file loaded is the one it reaches` | new suite | handler |
| AC-9 | `AC-9 with systemctl answering other than active, each gated route answers as before and makes no driver call` | new suite | handler |
| AC-9 | `AC-9 with no password, each route answers as before and makes no driver call` | new suite | handler |
| AC-11 | `control: the stand-in exports the real wholeNumber, and a rule's rows can come from a function of the call's parameters` | new suite | control |
| AC-10 | the whole suite, with the count sites removed (below) | `test/one-helper-runs-cypher-shell.test.js` | unit, scan |
| AC-10 | `R10 known.json holds exactly the ceiling, in sites and in files, and the scan finds the same`, unchanged | `test/failure-answers-scan.test.js` | scan |
| AC-11 | the whole suite, unchanged | `test/event-sync-on-the-driver.test.js` | as listed |
| AC-12 | an instance with this change | none | live, in the epic's measurement record |
| AC-13 | the whole registry, read with `npm run gate:status` | `test/registry.js` | gate |
| AC-14 | `git diff --name-only` against the base names nothing under the protected paths | none | manual |

## Existing suites and helpers that change

Each change goes in the tests commit, so the code commit edits nothing under `test/`.

| File | Change | Why |
|---|---|---|
| `test/one-helper-runs-cypher-shell.test.js` | Remove the `influence`, `hops`, `blacklist`, `whitelist`, `listStatus`, `rankingStatus`, `networkStatus` and `instanceStatus` handlers and their `ROUTES` rows; the eight sites from `SITES`; the `instanceStatus()` builder; `failedList`, `failedRanking`, `failedNetwork` and `failedNeo4j`; and the `n\.hops = 2 ` and `influence >= 0\.05` rules of `HANDLER_CYPHER`, which only these used. Update the counts in its comments (route sites 8 in 3 files, 3 handler cases). | The sites no longer start `cypher-shell`, so the suite would fail on "no call recorded". The instance status now reaches the driver through three of its handlers, and this suite does not stand in for the driver; `neo4jStatusApi` still covers the part of it that stays on `cypher-shell`. |
| `test/fixtures/one-helper-runs-cypher-shell/before.json` | Remove the eight `sites` and the eight `responses` named above, after they are copied to the new fixture. | As above. |
| `test/helpers/neo4jDriverStandIn.js` | Export the real `wholeNumber`, taken from a copy of the helper loaded apart, as `toJS` is. A rule's `rows` is a list, or a function of the call's parameters that returns one. Header comment updated. | A call site that reaches `driver().wholeNumber` gets the stand-in's exports. The network status's 11 reads share one query text, so only their parameters tell them apart. |
| `test/registry.js` | Register `count-routes-on-the-driver.test.js` after story 22's suite, with a comment naming the story and ADR 0010. | Every suite runs from the registry. |

## Suites that need no change

Checked against the code, and run before and after the code commit.

- **`test/event-sync-on-the-driver.test.js`.** Its rules give `rows` as lists, which the stand-in answers as before.
- **`test/failure-answers-walk.test.js`** with `failureWalkChild.js`. Its fake of the package's `driver()` answers no
  rows and runs the real helper, so `wholeNumber` is the real one. The count routes' gate asks `systemctl` through the
  failing child and answers before any query, as today. `GET /api/instance-status` still reaches the failing child
  through the strfry status, the Neo4j status and the list status's `systemctl`.
- **`test/failure-answers-scan.test.js`** and `known.json`. None of the 7 files has an entry, and the change adds no
  flagged site: failures answer through `answerFailure` or are logged through `logFailure`.
- **`test/failure-answers-handlers.test.js`**, `test/answer-failure.test.js` and `test/host-state-reads.test.js`. None
  reaches these routes.
- **`test/fixtures/admin-action-sweep/public-reads.json`** and `test/fixtures/openapi-known-gaps.json`, which list the
  routes by name.

## Edge cases

- [x] **Thresholds that would change the text.** hops `7`, influence `0.7341`, whitelist influence `0.4321` and hops
      `3`: each reaches the stand-in as a parameter, and the query text holds none of them.
- [x] **Thresholds as the old parsing reads them.** hops `2.7` reads as 2, influence `0.5abc` as 0.5, a missing value as
      the default. Each reaches the query, as before.
- [x] **Bad thresholds.** `abc`, `NaN`, `Infinity`, `1e400` (which `parseFloat` reads as `Infinity`) and
      `99999999999999999999` (past 2^53) answer 400; `-1` and `0` are numbers and reach the query.
- [x] **Rows as the driver gives them.** A count as a number, `null`, `-1`, `2.5`, missing from the row, and no row.
- [x] **The network status's reads** each answer their own count, so a swap of two hops values shows.
- [x] **The whitelist preview's `logic`** other than `AND`, `and` included, reads as `OR`, as before.
- [x] **Failure at one read of many.** One of the network status's reads fails: its count is 0, the others keep theirs,
      and one `[failure]` line is written.
- [x] **A pass that only looks right.** Each "no driver call" or "no child process" assertion is paired with one that
      the route answered.

## Known limits

- **The stand-in is not Neo4j.** Whether Neo4j compares a stored float with an integer parameter as the old literal
  did, and enforces the 15-second timeout with the code `reasonOf` maps, is shown on Neo4j itself (AC-12, and story
  22's live check for the timeout's code).
- **The engine is a subset of Cypher.** It runs these queries' `MATCH`, `WHERE` with `AND`, `OR` and `IS NULL`, and
  `count`.

## Measurement

This story measures no time.

## Test infrastructure

- Test framework: the pattern the suites use (`node test/<file>.test.js`).
- Concept Graph API: not used.
- Firmware state: none.
- Fixtures: `test/fixtures/count-routes-on-the-driver/answers-before.json` (new). The stand-ins:
  `test/helpers/neo4jDriverStandIn.js`, `test/helpers/failingChildProcess.js`, `test/helpers/cypherEngine.js`.
- Environment: the suite sets `BRAINSTORM_CONF_PATH` to a temp conf with a marker password and `BRAINSTORM_LOG_DIR` to
  a folder that does not exist, and puts every key back in a `finally`.

## How to run

```
node test/count-routes-on-the-driver.test.js
node test/one-helper-runs-cypher-shell.test.js
node test/event-sync-on-the-driver.test.js
node test/answer-failure.test.js
node test/failure-answers-scan.test.js
node test/failure-answers-handlers.test.js
node test/failure-answers-walk.test.js
node test/host-state-reads.test.js
```

## Verification

Run on the code before the change, at the commit that adds the tests. Recorded in the story's Test evidence.
