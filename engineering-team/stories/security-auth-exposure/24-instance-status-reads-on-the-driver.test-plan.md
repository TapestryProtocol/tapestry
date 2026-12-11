# Test Plan: Story 24: The instance status reads run on the Bolt driver

**Story:** `engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its amendment
for this story
**Book:** none yet
**Date:** 2026-12-11
**State:** written. `test/instance-status-reads-on-the-driver.test.js`, registered after story 23's suite.

## Coverage map

The new suite is `test/instance-status-reads-on-the-driver.test.js`, registered in `test/registry.js` after story 23's
suite. It is stack-free: no Neo4j, no supervisord or systemd, no browser, no network. Three things stand in.

- **The driver helper**, with `test/helpers/neo4jDriverStandIn.js`, installed before any route file is required and set
  with rules per case. It records each call's function, query, parameters and transaction config. Its engine form runs
  the count queries on `test/helpers/cypherEngine.js`.
- **`child_process`**, with `test/helpers/failingChildProcess.js`, installed before any route file is required, since
  the files take `exec` when they load. A rule answers the service check with `RUNNING` (or with nothing, for the
  gate's cases). It records every call.
- **A page's DOM**, for AC-5: the inline script of each control panel runs in a `vm` context with a small stand-in
  `document`, `window` and `fetch`. Its elements keep their children, text and listeners, so the suite can press
  "Check Neo4j" and read what the page shows.

Handlers are called in this process with a mock request and response; `getNeo4jStatus` with a response that has only
`json`, as `src/api/index.js` calls it. stdout and stderr are captured at the stream. The driver failures hold a random
marker, a host and port and the query text in their messages. `Date.now` is fixed during the run, as story 13's suite
fixed it, so the recorded answers and the old recent-relationships text match.

`test/fixtures/instance-status-reads-on-the-driver/answers-before.json` holds what story 13's suite recorded for these
sites, copied before they leave `test/fixtures/one-helper-runs-cypher-shell/before.json`: the three answers
(`constraints`, `neo4jStatusQuery`, `neo4jStatusApi`), the old query texts (`sites`), the clock, and the text the story
13 stand-in printed for each query, with the rows that hold the same values. It also holds a sample of what
`SHOW INDEXES` and `SHOW CONSTRAINTS` print on Neo4j 5 in plain format, with the columns and values Neo4j 5.26 gives.

The engine graph for AC-3 holds users and a node that is not a user; `FOLLOWS`, `REPORTS` and `MUTES` relationships and
one of another type; timestamps an hour and a second before the hour's start, at it and after it; and relationships
with no timestamp.

| Criterion | Test name | File | Level |
|---|---|---|---|
| AC-1 | `AC-1 getNeo4jStatus makes its 8 reads through runCypher, each with a constant query and a 15 s timeout` | new suite | handler |
| AC-1 | `AC-1 GET /api/neo4j-status makes its 6 reads through runCypher, in order, each with a constant query and a 15 s timeout` | new suite | handler |
| AC-1 | `AC-1 GET /api/status/neo4j-constraints makes its 2 reads through runCypher, each with a constant query and a 15 s timeout` | new suite | handler |
| AC-2 | `AC-2 the hour's start reaches the driver as a Neo4j integer, and the query text holds no number from the clock` | new suite | handler |
| AC-3 | `AC-3 the old query texts this suite rebuilds are the ones story 13 recorded` | new suite | fixture |
| AC-3 | `AC-3 on the Cypher engine, the counts of getNeo4jStatus and GET /api/neo4j-status are what the old texts counted` | new suite | handler, engine |
| AC-4 | `AC-4 <handler> answers as it did on cypher-shell for the same output`, one per handler | new suite | handler |
| AC-4 | `AC-4 the constraints route answers set up, with the current time, when every expected name is held` | new suite | handler |
| AC-4 | `AC-4 a count that is not a whole number of 0 or more, or with no row, stays at 0 in both answers` | new suite | handler |
| AC-5 | `AC-5 GET /api/neo4j-status answers constraints and indexes as the names of the rows, in order` | new suite | handler |
| AC-5 | `AC-5 <page> lists each constraint and index name, a name with markup as text, and says when there are none`, one per page | new suite | page in vm |
| AC-6 | `AC-6 the old index check answers missing for what SHOW INDEXES prints on Neo4j 5` | new suite | fixture |
| AC-6 | `AC-6 the index check is ok when every expected index is online, and missing when one is absent or not online` | new suite | handler |
| AC-6 | `AC-6 the constraint check is ok for a uniqueness constraint on NostrUser's pubkey under either type name, and missing otherwise` | new suite | handler |
| AC-7 | `AC-7 getNeo4jStatus: each driver failure kind leaves the counts at 0 and the checks at error, with one [failure] line per read, and nothing of the driver's error` | new suite | handler |
| AC-7 | `AC-7 GET /api/neo4j-status: each failure kind at each read answers the sentence with what was read before, makes no later read, and writes one line` | new suite | handler |
| AC-7 | `AC-7 GET /api/status/neo4j-constraints: each failure kind answers the sentence with one line, and nothing of the driver's error` | new suite | handler |
| AC-8 | `AC-8 while each runs, the only child process started is the service check, by the two that started it before` | new suite | handler |
| AC-8 | `AC-8 the three files require neither helper when they load, none names runCypherShell or src/lib/cypher-shell.js, and the constraints route defines no runCypher` | new suite | load and scan |
| AC-8 | `AC-8 a stand-in installed after a route file loaded is the one it reaches` | new suite | handler |
| AC-9 | `AC-9 with the service check answering other than running, GET /api/neo4j-status answers as before and makes no driver call` | new suite | handler |
| AC-9 | `AC-9 with no password, each answers as before and makes no driver call` | new suite | handler |
| AC-10 | the whole suite, with the instance status sites and handler cases removed (below) | `test/one-helper-runs-cypher-shell.test.js` | unit, scan |
| AC-10 | `R10 known.json holds exactly the ceiling, in sites and in files, and the scan finds the same`, with the ceiling at 278 in 134 | `test/failure-answers-scan.test.js` | scan |
| AC-11 | `RDOC4: ... it says Redis has no password, and no longer lists the constraints route` | `test/operations/run-from-checkout.test.js` | doc |
| AC-12 | an instance with this change | none | live, in the epic's measurement record |
| AC-13 | the whole registry, read with `npm run gate:status` | `test/registry.js` | gate |
| AC-14 | `git diff --name-only` against the base names nothing under the protected paths | none | manual |

## Existing suites and fixtures that change

Each change goes in the tests commit, so the code commit edits nothing under `test/`.

| File | Change | Why |
|---|---|---|
| `test/one-helper-runs-cypher-shell.test.js` | Remove the 8 route sites from `SITES`, the `constraints`, `neo4jStatusQuery` and `neo4jStatusApi` handlers and `ROUTES` rows, the AC-4 and AC-6 loops over them, and what only they used (`callHandler`, `mkRes`, `shapeOf`, `failedNeo4j`, `ERR_KEYS`, `SERVICE_RULES`, `HANDLER_CYPHER`, `handlerRules`, the handler branch of `runScenario` and of the AC-1 environment test, and the answers in `collect`). Update its comments. | The sites no longer start `cypher-shell`, so the suite would fail on "no call recorded". No route handler is left on the helper. |
| `test/fixtures/one-helper-runs-cypher-shell/before.json` | Remove the 8 `sites` and the `responses`, after they are copied to the new fixture. | As above. |
| `test/fixtures/failure-answers/known.json` | Remove `src/api/status/queries/neo4j-constraints.js`. | Its one site answered `error.message`; it answers through `answerFailure` now. |
| `test/failure-answers-scan.test.js` | The ceiling: 278 sites in 134 files. | ADR 0008's rule: the list shrinks with the ceiling, in the same commit. |
| `test/operations/run-from-checkout.test.js` | RDOC4 holds the section to not naming `GET /api/status/neo4j-constraints`, and its name says so. | `docs/DEVELOPMENT.md` drops the line (AC-11). |
| `test/registry.js` | Register `instance-status-reads-on-the-driver.test.js` after story 23's suite, with a comment naming the story and ADR 0010. | Every suite runs from the registry. |

## Suites that need no change

Checked against the code, and run before and after the code commit.

- **`test/failure-answers-handlers.test.js`**, its R37 case. With no password `getNeo4jStatus` answers before any read,
  through the service check's failing child, as today; the driver is not reached.
- **`test/failure-answers-walk.test.js`** with `failureWalkChild.js`. Its fake of the package's `driver()` answers no
  rows, and `GET /api/neo4j-status` and `GET /api/instance-status` still reach the failing child through their service
  checks, which the walk requires of them.
- **`test/answer-failure.test.js`** and **`test/host-state-reads.test.js`**. Neither reaches these files.
- **`test/count-routes-on-the-driver.test.js`** and **`test/event-sync-on-the-driver.test.js`**. The stand-in does not
  change.
- **`test/fixtures/admin-action-sweep/public-reads.json`** and `test/fixtures/openapi-known-gaps.json`, which list the
  routes by name.

## Edge cases

- [x] **The recorded output.** Rows named `c` and `i`, as story 13's stand-in printed, answer `["c"]` and `["i"]`.
- [x] **Rows as the driver gives them.** A count as a number, `null`, `-1`, `2.5`, missing, and no row: the count stays
      at 0. A row whose `name` is not a string is left out of a list.
- [x] **A name with markup**, `<img src=x onerror=alert(1)>`, shows as text on both pages.
- [x] **Neo4j 5's two type names** for a uniqueness constraint, `UNIQUENESS` and `NODE_PROPERTY_UNIQUENESS`, and a
      `NODE_KEY` on the same property, which is not one.
- [x] **An expected index that is not online** (`POPULATING`) reads as missing.
- [x] **Failure at each of `handleNeo4jStatus`'s reads**, so the partial status and the reads not made are both shown.
- [x] **Both constraints route reads failing at once**: one answer and one line.
- [x] **A pass that only looks right.** Each "no driver call" or "no child process" assertion is paired with one that
      the handler answered.

## Known limits

- **The stand-in is not Neo4j.** Whether Neo4j 5.26 runs `SHOW` with a transaction timeout in a READ session, prints
  what the fixture's sample says, and compares a stored integer with an integer parameter as the old literal did, is
  shown on Neo4j itself (AC-12; `src/pipeline/tagging-edges/graph.js` already runs `SHOW` that way).
- **The pages run on a stand-in DOM.** It keeps what the page's code sets; a browser's layout is AC-12's.
- **The engine is a subset of Cypher.** It runs these count queries' `MATCH` with anonymous nodes and typed
  relationships, `WHERE` with `>=`, and `count`. It does not run `SHOW`, which the rules answer.

## Measurement

This story measures no time.

## Test infrastructure

- Test framework: the pattern the suites use (`node test/<file>.test.js`).
- Concept Graph API: not used.
- Firmware state: none.
- Fixtures: `test/fixtures/instance-status-reads-on-the-driver/answers-before.json` (new). The stand-ins:
  `test/helpers/neo4jDriverStandIn.js`, `test/helpers/failingChildProcess.js`, `test/helpers/cypherEngine.js`.
- Environment: the suite sets `BRAINSTORM_CONF_PATH` to a temp conf with a marker password and `BRAINSTORM_LOG_DIR` to
  a folder that does not exist, and puts every key back in a `finally`.

## How to run

```
node test/instance-status-reads-on-the-driver.test.js
node test/one-helper-runs-cypher-shell.test.js
node test/count-routes-on-the-driver.test.js
node test/event-sync-on-the-driver.test.js
node test/answer-failure.test.js
node test/failure-answers-scan.test.js
node test/failure-answers-handlers.test.js
node test/failure-answers-walk.test.js
node test/host-state-reads.test.js
node test/operations/run-from-checkout.test.js
```

## Verification

Run on the code before the change, at the commit that adds the tests. Recorded in the story's Test evidence.
