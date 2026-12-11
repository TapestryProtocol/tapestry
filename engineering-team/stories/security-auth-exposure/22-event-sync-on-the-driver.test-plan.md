# Test Plan: Story 22: Event sync runs on the Bolt driver

**Story:** `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
**Book:** none yet
**Date:** 2026-12-11
**State:** written. `test/event-sync-on-the-driver.test.js`, registered after story 19's suite.

## Coverage map

The new suite is `test/event-sync-on-the-driver.test.js`, registered in `test/registry.js` after story 19's suite. It
is stack-free: no Neo4j, no strfry, no network. It stands in for three things.

- **The driver helper**, with the new shared `test/helpers/neo4jDriverStandIn.js` (ADR 0010 Decision 10), installed
  before `eventSync.js` is required and set with rules per case. It records each call's function, query, parameters
  and transaction config. Its engine form runs statements on `test/helpers/cypherEngine.js`.
- **`child_process`**, with story 14's `test/helpers/failingChildProcess.js`: its rules answer `strfry scan` with the
  events a case gives, or fail it, and it records every call. This suite does not use `cypherShellStandIn.js`, which
  leaves the tree with the `cypher-shell` helper.
- **The `neo4j-driver` package's `driver()`**, with a recording fake local to the suite, for the cases that test
  `writeCypher` and `writeStatements` themselves (ADR 0010 Decision 10, last point).

Handlers are called in-process with a mock request and response. stdout and stderr are captured at the stream, so every
console line and every direct write is searched. The driver failures carry a random marker, a host and port and the
query text in their messages.

`test/fixtures/event-sync-on-the-driver/answers-before.json` holds the three event answers story 13's suite recorded
(`eventCheck`, `eventUuids`, `eventUpdate` in `test/fixtures/one-helper-runs-cypher-shell/before.json`), copied before
they leave that file, and the rows those answers came from, written as the driver gives them: `created_at` a number,
strings without their quotes.

| Criterion | Test name | File | Level |
|---|---|---|---|
| AC-1 | `AC-1 event-check reads through runCypher with the uuid as a parameter and a 15 s timeout, for uuids holding a quote, a backslash, a line break and a comma` | new suite | handler |
| AC-1 | `AC-1 event-update reads the node through runCypher with the uuid as a parameter and a 15 s timeout` | new suite | handler |
| AC-1 | `AC-1 event-uuids reads through runCypher with no parameter and a 15 s timeout` | new suite | handler |
| AC-2 | `AC-2 event-update at a node that exists hands the delete of its tags and the import to one writeStatements call, delete first, with a 30 s timeout` | new suite | handler |
| AC-2 | `AC-2 event-update at a new address hands the import alone to one writeStatements call` | new suite | handler |
| AC-2 | EW2 (a letter the node holds is turned away and nothing is written), unchanged | `test/operations/export/nostr-own.test.js` | child, engine |
| AC-3 | `AC-3 on the Cypher engine, an import statement that fails leaves the node's old tags and nothing of the call` | new suite | handler, engine |
| AC-3 | `AC-3 on the Cypher engine, an update leaves the node with the new letter's tags only` | new suite | handler, engine |
| AC-4 | `AC-4 writeStatements runs every statement in order inside one executeWrite, in a write session, with the txConfig given` | new suite | unit, fake package driver |
| AC-4 | `AC-4 writeStatements runs nothing after a statement that fails, rejects with that error, and closes its session` | new suite | unit, fake package driver |
| AC-4 | `AC-4 writeStatements resolves one row list per statement, each row converted as toJS converts it` | new suite | unit, fake package driver |
| AC-4 | `AC-4 writeStatements is safe to retry: when the driver runs the transaction function again, it resolves with the last run's rows alone` (added after review) | new suite | unit, fake package driver |
| AC-4 | `AC-4 writeStatements rejects with the error of a commit that fails after its statements ran, and closes its session` (added after review) | new suite | unit, fake package driver |
| AC-4 | `AC-4 writeStatements with an empty list resolves [] and opens no session` | new suite | unit, fake package driver |
| AC-4 | `AC-4 writeCypher passes txConfig to session.run, and a call with two arguments passes none` | new suite | unit, fake package driver |
| AC-1 | `AC-1 the helper's runCypher opens a read session and passes txConfig to session.run, and a call with two arguments passes none` (added after review) | new suite | unit, fake package driver |
| AC-5 | `AC-5 executeCypher hands its statements, trimmed of trailing semicolons, to one writeStatements call with a 30 s timeout, and resolves with undefined` | new suite | unit |
| AC-5 | `AC-5 executeCypher rejects with "event import failed: <reason>" for each failure kind, and the error holds nothing of the driver's message` | new suite | unit |
| AC-6 | `AC-6 event-check answers as it did on cypher-shell for the same rows` | new suite | handler |
| AC-6 | `AC-6 event-uuids answers as it did on cypher-shell for the same rows` | new suite | handler |
| AC-6 | `AC-6 event-update answers as it did on cypher-shell for the same rows` | new suite | handler |
| AC-6 | `AC-6 event-check answers created_at null for a node without one, and a name with a comma whole` | new suite | handler |
| AC-7 | `AC-7 event-check: each driver failure kind answers the fixed sentence, and neither the answer nor the log holds the marker` | new suite | handler |
| AC-7 | `AC-7 event-uuids: each driver failure kind answers the fixed sentence, and neither the answer nor the log holds the marker` | new suite | handler |
| AC-7 | `AC-7 event-update: each driver failure kind, at the turned-away read, the node read and the write, answers the fixed sentence, and neither the answer nor the log holds the marker` | new suite | handler |
| AC-7 | `AC-7 event-check and event-update: a failed strfry scan answers the fixed sentence, without the command line` | new suite | handler |
| AC-8 | `AC-1 a Neo4j driver error whose transaction timed out gets timed out` (new case) | `test/answer-failure.test.js` | unit |
| AC-8 | `AC-1 a FixedFailure gets its own reason, and one whose reason is off the list gets unexpected` (new case) | `test/answer-failure.test.js` | unit |
| AC-8 | `fixedFailure builds its message from the label and the reason, with label, reason and a short code as its only own properties, and refuses a label that is not fixed` (new case) | `test/answer-failure.test.js` | unit |
| AC-8 | the `fixedFailure` case above also checks that an error named `CypherShellError` or `FixedFailure` with a free-text reason gets `unexpected` (added after review) | `test/answer-failure.test.js` | unit |
| AC-8 | the existing `AC-1 a Neo4j driver error gets sign-in refused, Neo4j unreachable or database error, by its code` and `R7`, unchanged | `test/answer-failure.test.js` | unit |
| AC-9 | `AC-9 while each route runs, the only child process started is strfry scan` | new suite | handler |
| AC-9 | `AC-9 eventSync.js requires neither helper when it loads, and has no CypherShellError, answerFor, parseCSV or runCypher of its own` | new suite | load and scan |
| (control) | `control: the stand-in records parameters as given, answers its rules, and each failure kind's error gets the reason reasonOf gives it` | new suite | control |
| (control) | `control: the stand-in's engine form saves a writeStatements call only when every statement succeeds` | new suite | control |
| AC-1, AC-2 | the event-check, node read and delete cases assert each query equals ADR 0010's text whole (added after review) | new suite | handler |
| (control) | the first control also checks that a read refuses a write in every form with `Neo.ClientError.Statement.AccessMode`, and that rule rows come back through `toJS`; the second, that a write sent as a read on the engine changes nothing (added after review) | new suite | control |
| AC-10 | `R10 known.json holds exactly the ceiling, in sites and in files, and the scan finds the same`, at the new ceiling | `test/failure-answers-scan.test.js` | scan |
| AC-10 | the whole suite, with the event sync cases removed (below) | `test/one-helper-runs-cypher-shell.test.js` | unit, scan |
| AC-11 | `AC-2 every route in the story's site list reached the failing child in the walk`, unchanged | `test/failure-answers-walk.test.js` | walk |
| AC-11 | `AC-8 with every child answering sample output, each answer equals the unchanged code's`, with the event-check exception (below) | `test/failure-answers-handlers.test.js` | walk |
| AC-12 | the suites in "Existing suites and helpers that change" and "Suites that need no change" | as listed | as listed |
| AC-13 | throwaway instance from this branch | none | live, evidence in the review |
| AC-14 | the whole registry, read with `npm run gate:status` | `test/registry.js` | gate, evidence in the review |
| AC-15 | `git diff --name-only` against the base names nothing under the protected paths | none | manual, evidence in the review |

## Existing suites and helpers that change

Each change goes in the Phase 3 commit, so Phase 4 edits nothing under `test/`.

| File | Change | Why |
|---|---|---|
| `test/one-helper-runs-cypher-shell.test.js` | Remove the `eventCheck`, `eventUuids`, `eventUpdate` and `executeCypher` handlers; the five `eventSync.js` rows of `ROUTES`; the sites `eventSync runCypher` and `eventSync executeCypher` from `SITES` and `SITE_LIMITS`; the tests `AC-2 statements for executeCypher arrive on stdin…` and `AC-2 the event read sends its query to stdin on one line…`; the `EVENT`, `UUID` and `EVENT_ROWS` constants and the `strfry scan` and uuid rules of `handlerRules` once nothing uses them; the `_own.js` and `graph.js` stubs in `setUp`, which only event-update needed. Update the counts in its comments (route sites 16 in 10 files, 11 handler cases). | The two sites no longer start `cypher-shell`, so the suite would fail on "no call recorded". The breakdown has each story take its sites out of this suite. |
| `test/fixtures/one-helper-runs-cypher-shell/before.json` | Remove `sites["eventSync runCypher"]`, `sites["eventSync executeCypher"]` and `responses` `eventCheck`, `eventUuids`, `eventUpdate`, `executeCypher`, after the three answers are copied to the new fixture. | As above. |
| `test/fixtures/failure-answers/known.json` | Remove `"src/api/neo4j/eventSync.js": 2`. | Its two `answerFor` sites are gone (ADR 0008 Decision 9). |
| `test/failure-answers-scan.test.js` | `CEILING` from `{ sites: 281, files: 136 }` to `{ sites: 279, files: 135 }`. | R10 holds the list to the ceiling exactly, so the two must move in one commit. |
| `test/failure-answers-handlers.test.js` and `test/fixtures/failure-answers/answers-before.json` | Name `GET /api/neo4j/event-check as public` and `as signed-in` as an exception to AC-8's comparison, beside `NO_LONGER_ANSWERS_STDOUT`, and assert their new body: `{"success":true,"uuid":…,"status":"not_found","needsUpdate":false,"neo4j":null,"strfry":null}`. The fixture's failure entries for event-check stay as they are. | In that run every child answers two lines of sample text, and the walk's driver answers no rows. Today the Neo4j read is a child, so the text parses into a row without an id and the answer is `missing_from_strfry` with `neo4j: {"created_at": null}`. On the driver the read finds nothing, so the answer is `not_found`. Same keys, same status. The failing runs still answer 500 with `error` and `success`, now from the `strfry scan` that follows the read. |
| `test/helpers/todaysImportersChild.js` (used by `test/operations/export/nostr-own.test.js` through `exportFixtures.runTodays`) | Give the helper module a `writeStatements` on the engine: run the statements in order on a copy of the graph, log `{ at: 'driver', call: 'writeStatements', query }` for each, and save the copy only when all succeed and no relationship is left without its node. Update its header comment: event-update and the I/O import no longer reach the `cypher-shell` stub on PATH. | The child refuses `getDriver`, so without this every event-update and I/O import in EW2 and EW3 would fail. `writesOver` already counts `driver` entries, so EW2 and EW3's assertions stay as they are. |
| `test/helpers/classThreadPullChild.js` and `test/operations/graph/class-thread-pull-anchor.test.js` | `NOT_INSTALLED` (`'cypher-shell failed (event import): not installed'`), in both files, becomes the message `executeCypher` now rejects with, `'event import failed: Neo4j unreachable'`. | The stand-in replaces `executeCypher` and copies its rejection; PA20 compares the message the route answers with it. The suite passes without the edit, while copying a message the code no longer gives. |
| `test/helpers/communityStepChild.js` (used by `test/firmware-install-leaves-tags-once.test.js`) | Its `executeCypher` runs a batch on a copy of the graph and keeps it only when every statement succeeds; its refusal messages lose the `cypher-shell:` prefix; its header comment says the batch is one transaction. `failImportAt` and `failPruneAt` stay as they are. | It stands in for `executeCypher` and still copies `cypher-shell`'s commit per statement. Its scenarios refuse a batch before any statement runs, so the firmware install's results do not change; the edit keeps the stand-in true to the function it replaces. |
| `test/operations/lifecycle/nostr-event-lookups-kept.json` | The event-uuids entry's `text` becomes `const EVENT_UUIDS = 'MATCH (n:NostrEvent) RETURN n.uuid AS uuid';` (ADR 0010 Implementation notes). | G11 in `tapestry-key-paths.test.js` and `test/concepts-list-shows-concepts-with-no-event.test.js` match each entry to a line as it stands, and the line changes. |
| `test/answer-failure.test.js` | The three AC-8 cases in the map. | `reasonOf` and `fixedFailure` change in `src/lib/answer-failure.js`. |
| `test/registry.js` | Register `event-sync-on-the-driver.test.js` after story 19's suite, with a comment naming the story and ADR 0010. | Every suite runs from the registry. |

## Suites that need no change

Checked against the code, and run before and after Phase 4.

- **The firmware install's suites.** `test/firmware-element-sync.test.js` and
  `test/firmware-nodes-hold-their-concepts-keys.test.js` (through `pass1bChild.js`, which replaces `eventSync.js` and
  the helper module whole); `test/firmware-install-leaves-tags-once.test.js` (through `communityStepChild.js`, edited
  above, which replaces `executeCypher`); `test/community-class-thread-pull.test.js`,
  `test/community-reference-superset-link.test.js` and `test/community-reference-nostr-relay-stub.test.js`, which read
  `install.js`'s source for `buildImportCypher` and `executeCypher`, unchanged.
- **The builders' suites.** `test/b-tag-primitive.test.js`, `test/b-coverage-audit-and-disposition.test.js`,
  `test/community-references-prune-builder.test.js`, `test/operations/lifecycle/tapestry-key-paths.test.js`, and the
  suites under `test/operations/` that run `buildImportCypher` through `test/helpers/importFixtures.js` or
  `communityStep.js`. They load `eventSync.js` for its builders. With the helper reached when called (ADR 0010
  Decision 9), loading the file loads neither helper.
- **`test/failure-answers-walk.test.js`** with `failureWalkChild.js`. Its fake of the package's `driver()` already has
  `executeWrite` and takes a transaction config. event-check's read answers no rows, so the request goes on to
  `strfry scan`, which fails, and the route still reaches the failing child.
- **`test/operations/graph/loops-sweep.test.js`**, which replaces both modules whole.
- **`test/store-the-four-when-a-goal-is-captured-or-updated.test.js`** S7, which reads `handleEventUpdate`'s body; the
  ADR keeps it a function declaration with that name.
- **`test/curated-dlist-update-publish.test.js`** and **`test/dlist-curation-header-endpoint.test.js`**, which check
  that other files don't name `eventSync` or `executeCypher`.
- **`test/fixtures/admin-action-sweep/public-reads.json`**, which lists the two public event routes by name.

## Edge cases

- [ ] **uuids that would break text.** A single quote, a backslash, a line break, a comma, `$`, and a uuid of 300
      characters. Each reaches the stand-in as `params.uuid`, unchanged, and the query text holds none of it.
- [ ] **A uuid that isn't a string**, for event-check: an array. The read gets it as a parameter and finds nothing; the
      route answers as today (500, reason `unexpected`, from `uuid.match`). Recorded, not changed (story Follow-ups).
- [ ] **Rows as the driver gives them.** `created_at` a number, `null`, and missing from the row; a `name` with a
      comma and with a double quote; an event-uuids row whose `uuid` is null, which the route filters out as today.
- [ ] **The write's order.** The delete comes first and the import's statements follow in `buildImportCypher`'s order;
      the engine case shows the order matters (the delete after the import would remove the new tags).
- [ ] **An import with no tags,** whose `buildImportCypher` gives one statement; and one with an `e`, an `a` and a `b`
      tag, which gives reference statements.
- [ ] **Failure at each place** in event-update: the turned-away read, the node read, the first statement of the write,
      and its last. The answer is the same sentence each time, and the stand-in shows no write after a failed read.
- [ ] **Marker text in every field** of a driver error: its message, its other own fields, and a stack frame whose
      path holds it. None reaches an answer, a log line or `executeCypher`'s rejection.
- [ ] **The stand-in installed after `eventSync.js` loaded.** One case requires the file first and installs the
      stand-in after, and its calls still reach the stand-in (Decision 9).
- [ ] **A pass that only looks right.** Each "nothing written" or "no child process" assertion is paired with one
      that the path ran: the handler answered, and the read or `strfry scan` was recorded.

## Known limits

- **The stand-in is not Neo4j.** Whether Neo4j accepts the parameters, enforces the timeout with the code the ADR
  names, refuses to retry it, and commits a delete and a re-made tag node under one uniqueness constraint in one
  transaction is shown only by the live check (AC-13, the story's open questions).
- **`executeWrite`'s retry** is the driver's. The suite checks that the helper runs its statements inside one
  `executeWrite` and nothing outside it, and its fake runs the transaction function twice to show a retry starts with
  no rows; it does not run a deadlock.
- **The engine is a subset of Cypher.** The engine cases use `buildImportCypher`'s statements, which
  `cypherEngine.js` already runs for the import suites.
- **io.js, normalize and the class-thread pull** are not driven to `executeCypher` here. AC-5 calls it as they do, and
  `nostr-own`'s EW3 runs the I/O import through it on the engine.

## Measurement

This story measures no time. `POST /api/neo4j/event-update` took about 10 seconds per event on a hosted instance,
measured on 2026-11-06, and four calls at once all failed. A later story of this move times it again on an instance
running this change, one event at a time and four at once, and commits the record. Nothing in this suite asserts a
duration.

## Test infrastructure

- Test framework: Node's built-in runner pattern the suites use (`node test/<file>.test.js`). A run's result is read
  per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. No live-API suite.
- Firmware state: none.
- Fixtures: `test/fixtures/event-sync-on-the-driver/answers-before.json` (new). The stand-ins:
  `test/helpers/neo4jDriverStandIn.js` (new), `test/helpers/failingChildProcess.js`, `test/helpers/cypherEngine.js`.
- Environment: the suite sets `BRAINSTORM_CONF_PATH` to a temp conf with a marker password inside `run()`, and puts
  every key back in a `finally` (test-suite-hermeticity #4).

## How to run

```
node test/event-sync-on-the-driver.test.js
node test/answer-failure.test.js
node test/one-helper-runs-cypher-shell.test.js
node test/failure-answers-scan.test.js
node test/failure-answers-handlers.test.js
node test/failure-answers-walk.test.js
npm test
```

## Verification

Run on the code before the change, at the commit that adds the tests. Each new test fails because the code is not
there yet; the controls and the suites edited only to stay true pass.

```
event-sync-on-the-driver: 2 passed, 26 failed
  the 2 passes are the two controls (the stand-in and its engine form)
  AC-1, AC-2, AC-5, AC-7 (driver), AC-9 (runtime)  no call reached the driver: the routes ran cypher-shell
  AC-3, AC-6                                       the answers and the graph are what cypher-shell gave
  AC-4                                             src/lib/neo4j-driver.js exports no writeStatements;
                                                   writeCypher gave session.run no txConfig
  AC-7 (strfry, event-update)                      the answer held strfry's command line and the marker
  AC-9 (load)                                      loading eventSync.js loads src/lib/cypher-shell.js
answer-failure: 52 passed, 3 failed
  timed out                                        reasonOf gave "database error"
  FixedFailure, fixedFailure                       answer-failure.js exports no fixedFailure
failure-answers-scan: 29 passed, 2 failed
  AC-9, R10                                        eventSync.js: 2 flagged sites; the scan finds 281, the ceiling is 279
failure-answers-handlers: 34 passed, 1 failed
  event-check exception                            the body is missing_from_strfry, expected not_found
tapestry-key-paths: 18 passed, 2 failed
  G11, G18                                         the kept event-uuids line is not in eventSync.js yet
one-helper-runs-cypher-shell: 92 passed, 0 failed
failure-answers-walk: 21 passed, 0 failed
firmware-install-leaves-tags-once: 23 passed, 0 failed
nostr-own: 6 passed, 0 failed
class-thread-pull-anchor: 23 passed, 0 failed
concepts-list-shows-concepts-with-no-event: 10 passed, 0 failed, 5 skipped
```
