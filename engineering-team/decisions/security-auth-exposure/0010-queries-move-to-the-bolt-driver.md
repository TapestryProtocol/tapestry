# ADR 0010: The queries left on `cypher-shell` move to the Bolt driver, each the same way

**Status:** Accepted
**Date:** 2026-12-11
**Story:** `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md`
**Builds on:** ADR 0007, whose option 1B this is; ADR 0008, whose Decision 9 gives this move the failure answers of the
calls it rewrites. Decision 7 below adds two rows to ADR 0008 Decision 3's table of reasons and one function to its
helper; nothing in ADRs 0001 to 0009 is superseded.

## Context

**What the story asks.** `src/api/neo4j/eventSync.js` stops calling `src/lib/cypher-shell.js`: its reads and writes go
through `src/lib/neo4j-driver.js`, `executeCypher` runs its statements in one write transaction, the request's `uuid`
becomes a parameter, and the routes answer failures through `answerFailure`. This ADR also sets how the seven stories
after it move the other 34 calls: the count routes, the instance status reads, two customer GrapeRank scripts, the
delete-all-relationships script, the scripts nothing runs (deleted, unless the owner keeps one), the helper's removal,
and a measurement.

**Orientation.** The story touches no concepts, event kinds or firmware, so orientation was from the code.

**What the driver helper has.** `src/lib/neo4j-driver.js` holds one driver per process (pool of 20, a 30-second wait
for a connection), and:

- `runCypher(cypher, params, txConfig)`: a read session, one auto-commit transaction, rows as plain objects through
  `toJS`;
- `streamCypher(cypher, params, onRecord)`: a read session that hands each row on as it comes;
- `explainCypher`, `closeDriver`, `toJS`, `getDriver`;
- `writeCypher(cypher, params)`: a write session, one auto-commit transaction, and no transaction config.

`src/operations/graph.js` has `writeTransaction(work)`, which runs `work(tx)` inside `session.executeWrite`, with no
timeout. It is the seam the graph operations and rules reach Neo4j through (ADR graph-operations-foundation/0004
Decision 9), and its suites replace it with `test/helpers/graphFake.js` or `cypherGraphFake.js`.

**What `cypher-shell` did that the driver does differently.**

- It printed text, and each caller parsed it. The driver gives typed values: a stored integer arrives as a Neo4j
  `Integer`, which `toJS` turns into a number (exact up to 2^53).
- A JavaScript number goes over Bolt as a float. `LIMIT $n` refuses a float, and `SET n.p = $v` stores one, so a whole
  number meant as an integer must be sent as `neo4j.int(n)`.
- Statements piped to it each ran in a transaction of their own; it stopped at the first that failed and kept the
  ones before. The driver runs what a call gives it in the transaction the call opens.
- Its timeout killed the process. The driver's `txConfig.timeout` is sent to Neo4j, which ends the transaction and
  rolls it back.

**What the driver does on its own.** `session.executeWrite(work, txConfig)` rolls back and runs `work` again, with a
growing pause, for a retriable error: a code holding `TransientError` (a deadlock among them), `ServiceUnavailable`,
`SessionExpired` or `Neo.ClientError.Security.AuthorizationExpired`, for up to 30 seconds, the driver's default. An
auto-commit `session.run` is never retried. A read session refuses a statement that writes. A schema command can't
share a transaction with statements that write data, and `CALL { … } IN TRANSACTIONS` runs only as an auto-commit
transaction.

**What the statements `executeCypher` is given hold.** `buildImportCypher`, `buildPruneCypher`, io.js's three
statements and event-update's delete use `MATCH`, `OPTIONAL MATCH`, `MERGE` with `ON CREATE SET`, `SET` of properties
and labels, `FOREACH` over `MERGE` and `SET` (`keyNode`), `DELETE` and `DETACH DELETE`, `COUNT { … }` and `WITH`. None
is a schema command, `CALL … IN TRANSACTIONS` or a periodic commit. Run twice, each leaves the graph as one run does:
`MERGE` finds what the first run made, `SET` writes the same values, `keyNode` sets a key only where there is none, and
a `DELETE` finds nothing left to delete. Run twice after the delete of a node's old tags, the import makes the same tag
nodes again under the same uuids.

**Who imports `executeCypher`, and what they do with it.** `src/firmware/install.js` (a protected path, 7 calls),
`src/api/io.js` (4), `src/api/normalize/index.js` (1) and `src/api/concept/pullClassThread.js` (1). None reads what it
resolves with. On rejection the install logs `.message` and goes on; io.js, normalize and the class-thread pull put
`.message` in an answer. A driver error's message holds the host and port, the configured URI or the query text.

**How tests stand in for Neo4j today.** Four ways, found by a search of `test/`:

1. A module put in `require.cache` at `src/lib/neo4j-driver.js`'s path, with `runCypher` and `writeCypher` answering
   from a script or from `test/helpers/cypherEngine.js`: `communityStepChild.js`, `classThreadPullChild.js`,
   `pass1bChild.js`, `seedFirmwareFixtures.js`, `loops-sweep.test.js`, `tapestry-key-paths.test.js` and others (39
   files under `test/` name the helper's path). This is the house pattern.
2. The `neo4j-driver` package's `driver()` replaced by a fake whose sessions answer no rows: `failureWalkChild.js`.
   It runs the real helper, so it sees access modes and transaction functions.
3. The real helper's exports assigned over (`driver.runCypher = …`): `todaysImportersChild.js`. A caller that took the
   function when it loaded keeps the real one.
4. The graph seam's own fakes, `graphFake.js` and `cypherGraphFake.js`, for the operations.

`cypherEngine.js` runs a Cypher subset over a JSON graph as Neo4j would, and `cypherGraphFake.js` already gives a
`writeTransaction` that saves its copy of the graph only when every statement succeeds.

## Options considered

### 1. How `executeCypher` runs one call's statements

**A. One write transaction through `session.executeWrite` (chosen).** All or nothing, and a deadlock between imports
running at once is retried by the driver.

- For: an event is imported whole or not at all. Four imports at once, the case that failed on `cypher-shell`, can
  deadlock on a node they share (a referenced event, a placeholder); the driver rolls back and runs the loser again.
- Against: the statements must be safe to run again, since a commit whose answer was lost to a dropped connection is
  retried. The survey above shows they are. With Neo4j unreachable, the call fails only when the retries end, up to
  about 30 seconds.

**B. One explicit transaction, `beginTransaction`, `commit` and `rollback`, with no retry.** All or nothing, and it
fails at once when Neo4j is down. A deadlock fails the import, and the caller sees `database error`. The four-at-once
case would fail where A retries it.

**C. Each statement in a transaction of its own, as `cypher-shell` ran them.** Keeps today's half-written imports. The
story exists in part to end them.

### 2. event-update's delete of old tags and its import

**A. One transaction (chosen).** A failed import leaves the node with its old tags.

**B. Two transactions, as today.** A failed import leaves the node with no tags until the next import.

The read that finds whether the node exists stays outside, a read of its own: it decides only whether the delete runs
and which `action` the answer names.

### 3. Values from outside the code

**A. Every value a call site takes from a request, a file, the conf or another program is a query parameter (chosen).**
The query text is a constant. A label or relationship type, which Cypher can't take as a parameter, is checked against
`^[A-Z_][A-Z0-9_]*$` (or a list of known names) before the call, as io.js checks its relationship types today.

**B. Escape values into the text, as the code does now.** An escape function has to be right for every value and every
string syntax Cypher has. A parameter can't be read as Cypher at all.

**The builders keep their text.** `buildImportCypher` and `buildPruneCypher` return arrays of strings with escaped
values in them, and `executeCypher` takes such an array. Moving their values to parameters changes what they return and
what `executeCypher` takes, which `install.js` (protected, not edited by this epic) and its suites rely on. Their values
come from events strfry already stored, not from the request; event-update's own request value, the `uuid`, is a
parameter.

### 4. Whole numbers

**A. The call site converts, with one helper function (chosen).** `wholeNumber(n)` returns `neo4j.int(n)` for a safe
integer and throws a `TypeError` for anything else (a fraction, `NaN`, a string). A route checks its input and answers
400 before it gets there.

**B. The driver helper turns every whole JavaScript number into an integer.** A score that happens to be `1` would be
stored as an integer and the next one, `0.9`, as a float: the property's type would depend on its value.

**C. `toInteger($n)` in the query.** Works where Cypher allows an expression, and does nothing for a value stored with
`SET`.

### 5. Timeouts

**A. The transaction's timeout, `txConfig.timeout`, which Neo4j enforces (chosen).** `runCypher` takes it already;
`writeCypher` gains it; the new function for several statements takes it.

**B. A timer in Node that gives up waiting.** The transaction goes on running in Neo4j, holding its locks and a pooled
connection.

**C. No timeout.** A stuck query holds a connection for good. The pool has 20.

### 6. Failures

**A. Routes answer through `answerFailure`; a function whose callers print or answer its error rejects with a fixed
message; scripts log through `logFailure` (chosen).**

**B. Let the driver's error travel.** Its message reaches answers and logs through `executeCypher`'s importers, which is
what ADR 0008 Decision 1 forbids.

**C. Have `executeCypher` log the driver's error and reject with a bare `Error('event import failed')`.** The importers
would lose the reason, and `reasonOf` would give `unexpected` for it.

### 7. How tests stand in for the driver

**A. A shared stand-in for the helper module, put in `require.cache` at `src/lib/neo4j-driver.js`'s path (chosen for
call sites).** It is the house pattern, it gives rows as the helper gives them, and it records each call's function,
query, parameters and transaction config, so a test can assert that a value went as a parameter and that a write went
through a write function.

**B. A fake of the `neo4j-driver` package's `driver()`, as the failure walk has (chosen for the helper's own tests
only).** It runs the real helper, so it is how the helper's sessions, `executeWrite` and `txConfig` are tested. For a
call site it would make every test build driver records and `Integer`s.

**C. Assign over the real module's exports.** Misses a caller that took the function when it loaded, and leaves the
real `getDriver` one mistake away.

**D. A Neo4j in a container.** Not stack-free; the gate runs without one.

### 8. Scripts

**A. The script's work is an async function; the driver is closed in a `finally`; the exit code is set, not forced
(chosen).** An open driver keeps Node's event loop alive, so a script that never closes it never exits; one that calls
`process.exit` before the close resolves can cut off what is in flight.

**B. Keep the synchronous scripts on `cypher-shell`.** The epic ends with the helper gone.

## Decision

1. **Option 1A.** `writeStatements(statements, txConfig)` in `src/lib/neo4j-driver.js` opens one write session and runs
   every `{ cypher, params }` in order, inside one `session.executeWrite(work, txConfig)`. `work` does nothing but run
   the statements on its transaction. It resolves with one list of rows per statement, each row through `toJS`, and
   closes the session in a `finally`. An empty list resolves `[]` without a session. `executeCypher(statements)` keeps
   its name and argument: it trims each statement and strips its trailing semicolons, as now, hands the list to
   `writeStatements` with `{ timeout: 30000 }`, and resolves with `undefined`.
2. **Option 2A.** event-update reads the node with `runCypher`. Then one `writeStatements` call carries, when the node
   exists, the delete of its tags with `{ uuid }`, and then the import's statements. The answer's `action` is
   `updated` when the read found the node and `imported` when it didn't, as now.
3. **Sessions, for every story of the move.** A query that only reads goes through `runCypher`, or `streamCypher` when
   its rows are too many to hold. One statement that writes goes through `writeCypher`; several that must land
   together go through `writeStatements`. A schema command or `CALL … IN TRANSACTIONS` goes through `writeCypher` on
   its own. A write never goes through a read function. Code under `src/operations/` keeps the graph seam. A story
   that needs a later statement to depend on an earlier one's rows inside one transaction adds that to the helper,
   with its own case in this ADR's tests.
4. **Values: option 3A.** Query texts are constants in the call site's file, named for what they read or write.
   `buildImportCypher` and `buildPruneCypher` are the exception, for the reason in option 3.
5. **Whole numbers: option 4A.** `wholeNumber(n)` is added to `src/lib/neo4j-driver.js` by the first story that sends a
   whole number (the count routes'). Rows are used as they come: a call site does not parse a typed value again,
   except where the answer did before and keeping the call keeps the answer (event-check's `parseInt(created_at, 10)`
   gives the same number for an integer and `null` for a missing value).
6. **Timeouts: option 5A.** A call site's current timeout becomes its `txConfig.timeout`: the event reads keep 15
   seconds and the import 30. A call site with none keeps none, as story 13 kept them. `writeCypher(cypher, params,
   txConfig)` passes `txConfig` to `session.run`.
7. **Failures: option 6A.**
   - A route handler answers with `answerFailure(res, err, { label, status, body })`, with the status code and body
     shape it has, and its fixed sentence. eventSync.js's labels: `event check`, `event update`, `event uuids`.
   - A function that other code calls, and whose callers print or answer its error, rejects with
     `fixedFailure(label, err)`: an error named `FixedFailure` whose message is `<label> failed: <reason>`, whose own
     properties are `label`, `reason` and, when the error had one that is a short word of letters, digits, dots and
     hyphens, `code`. It holds no message, stack or cause of the error it replaces. `executeCypher` uses it with the
     label `event import`.
   - A script logs a failure with `logFailure(label, err)` and sets `process.exitCode = 1`.
   - `src/lib/answer-failure.js` gains `fixedFailure`, and `reasonOf` gains two rules: an error named `FixedFailure`
     has its own reason, checked against the closed list as a `CypherShellError`'s is; a driver error whose code starts
     with `Neo.ClientError.Transaction.TransactionTimedOut` gets `timed out`. These are the rows added to ADR 0008
     Decision 3's table. The closed list itself does not change.
8. **Scripts: option 8A.** A script's work is `async function main()`, run as
   `main().catch((err) => { logFailure(label, err); process.exitCode = 1; }).finally(closeDriver)`. It never calls
   `process.exit` before `closeDriver` has resolved. A script a shell script starts keeps the exit codes the shell
   script reads. A script uses the helper's driver and its credentials from the conf; one that needs other credentials
   says so in its story.
9. **The helper is reached when called.** A call site requires `src/lib/neo4j-driver.js` inside the function that
   calls it (or through a small `driver()` function that does), as `src/operations/graph.js` does, never at the top of
   the file. Loading a module then never loads the driver, and a stand-in installed after the module loaded is the one
   it reaches.
10. **Tests: option 7A, in a shared helper, `test/helpers/neo4jDriverStandIn.js`.**
    - `install({ rules, engine })` puts a stand-in module in `require.cache` at the resolved path of
      `src/lib/neo4j-driver.js`, keeping what was there, and returns `{ setRules, takeCalls, uninstall }`.
    - Its exports: `runCypher`, `streamCypher` and `explainCypher` (reads), `writeCypher` and `writeStatements`
      (writes), `closeDriver` (recorded), `toJS` (the real one), and `getDriver`, which throws: a call site that reaches
      for the driver itself is outside this ADR.
    - Each call is recorded as `{ fn, access, cypher, params, txConfig }`, `access` being `read` or `write`;
      `writeStatements` is one record with `statements: [{ cypher, params }]`, and `rolledBack: true` when it failed.
      Parameters are copied as given, so a test can assert the value and that the query text does not hold it.
    - Rules, the first that matches answering: `{ fn, match, rows }` or `{ fn, match, fail }`, `fn` optional and
      `match` a pattern tested against the query text. No match answers no rows. In `writeStatements` each statement is
      matched in turn; a failing one rejects the call, and the statements after it are not run.
    - Failure kinds, each a `Neo4jError` built from the package, whose message holds a marker, a host and port and the
      query text, as the driver's messages do: `sign-in refused` (`Neo.ClientError.Security.Unauthorized`),
      `unreachable` (`ServiceUnavailable`), `database error` (`Neo.ClientError.Statement.SyntaxError`) and
      `timed out` (`Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration`).
    - With `engine: { state }`, each statement runs on `test/helpers/cypherEngine.js` over the graph in `state`. A read
      runs on the graph; a `writeStatements` call runs on a copy and saves it only when every statement succeeds and no
      relationship is left without its node (`cypherEngine.danglingRels`), as Neo4j's commit does.
    - The first story that moves a script adds a preload form, for a script run in a child process, with the same rules
      and records written to a file its environment names.
    - The helper's own functions are tested against a fake of the package's `driver()`, which records each session's
      access mode, each `run(cypher, params, txConfig)`, each `executeWrite(work, txConfig)` and each `close`, and fails
      as told.

## Consequences

- **An import is whole or absent, for every importer of `executeCypher`.** The firmware install, io.js, normalize and the
  class-thread pull get this without an edit. Where a statement used to fail after earlier ones were written, the
  install now leaves no node, and its later steps for that concept find none. The install already treats a failed
  import as a step to log and pass ("graceful"), and its suites already cover an import refused whole
  (`communityStepChild.js`'s `failImportAt`).
- **One round trip on an open connection per import**, in place of a JVM start. The time is measured by a later story.
- **A failure with Neo4j unreachable takes longer to answer** through `executeWrite`: up to about 30 seconds of retries,
  plus up to 30 seconds waiting for a connection when the pool is full. The reads, which don't retry, fail at once. A
  call's timeout bounds the time Neo4j spends on it; the caller can wait longer.
- **The log keeps less of a timed-out write than it could.** `logFailure` writes an error's code only when it is at
  most 60 characters, and `Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration` is longer. The reason
  `timed out` says what happened.
- **`executeCypher`'s message changes** from `cypher-shell failed (event import): <reason>` to `event import failed:
  <reason>`. The stand-ins that copy the old text (`classThreadPullChild.js` and its suite) change with it.
- **The answers that read text change where the text was wrong.** A value with a comma comes whole, and a uuid with a
  line break matches as sent (the story's "Where answers change").
- **Two `known.json` sites go**, and the failure-answers scan's ceiling drops from 281 sites in 136 files to 279 in
  135, in the same commit.
- **Every later story follows Decisions 3 to 10**, and its own ADR, if it needs one, says where it departs.
- **A new shared test helper** that every later story uses, so the stand-ins converge on one where there are four
  today. The suites that use the others keep them until they are next changed.
- **Firmware reinstall required?** No.

## Implementation notes

- **`src/lib/neo4j-driver.js`**
  - `writeCypher(cypher, params = {}, txConfig)`: passes `txConfig` to `session.run`, as `runCypher` does.
  - `writeStatements(statements, txConfig)`: as Decision 1. The rows are converted with the same loop `runCypher` uses;
    one small local function can serve both.
  - The header comment names both, and `module.exports` adds `writeStatements`.
- **`src/lib/answer-failure.js`**
  - `fixedFailure(label, err)`: checks the label as `logFailure` does, takes `reasonOf(err)`, and returns the error of
    Decision 7. It writes nothing to the log.
  - `reasonFor`: an error named `FixedFailure` is read as a `CypherShellError` is; `neo4jReason` maps the timeout
    codes before its `database error` default.
  - The header comment's list of reasons names both.
- **`src/api/neo4j/eventSync.js`**
  - Goes: the require of `src/lib/cypher-shell.js`, `CypherShellError`, `answerFor`, `parseCSV`, the local
    `runCypher`. `esc` stays for the builders and `placeholderUnlessHeld`.
  - Query constants, each on its own line:
    - `MATCH (e:NostrEvent|TapestryNode {uuid: $uuid}) RETURN e.id AS id, e.created_at AS created_at, e.uuid AS uuid, e.name AS name LIMIT 1`
      (event-check);
    - `MATCH (e:NostrEvent|TapestryNode {uuid: $uuid}) RETURN e.id AS id, e.created_at AS created_at LIMIT 1`
      (event-update's read);
    - `MATCH (e:NostrEvent|TapestryNode {uuid: $uuid})-[r:HAS_TAG]->(t:NostrEventTag) DETACH DELETE t` (event-update's
      delete);
    - `const EVENT_UUIDS = 'MATCH (n:NostrEvent) RETURN n.uuid AS uuid';` (event-uuids). This line names `NostrEvent`
      alone, so `test/operations/lifecycle/nostr-event-lookups-kept.json` lists it; its entry's `text` becomes this
      line, in the test commit.
  - `READ_TIMEOUT = { timeout: 15000 }` and `IMPORT_TIMEOUT = { timeout: 30000 }`.
  - `const driver = () => require('../../lib/neo4j-driver');` and calls through it (Decision 9).
  - `handleEventUpdate` and `handleEventUuids` catch with `answerFailure(res, error, { label, body: { success: false,
    error: <sentence> } })`, and drop their `console.error(…, error)` lines (ADR 0008 Consequences).
  - `handleEventUpdate` stays a function declaration with that name: `test/store-the-four-when-a-goal-is-captured-or-updated.test.js`
    reads its body.
  - The header comment of `executeCypher` says what it resolves and rejects with.
- **Not edited:** `src/firmware/install.js`, `src/api/io.js`, `src/api/normalize/index.js`,
  `src/api/concept/pullClassThread.js`, `src/operations/graph.js`, `src/lib/cypher-shell.js` (its other callers keep it
  until the stories after this one).
- **Tests are Phase 3's.** The new suite, the shared stand-in, and the edits to existing suites, fixtures and stand-ins
  are listed in the test plan. Phase 4 edits no file under `test/`.
- **Branches.** This ships to `staging` by the epic's usual path. It is not a security fix that must reach another live
  branch in the same round, so no port is prepared.

## Out of scope

- The other 34 calls and the helper's removal: the stories after this one.
- `strfry scan` through a shell, a 400 for a uuid that isn't a string, and a timeout on the graph seam's reads: the
  story's Follow-ups.
- What the count routes count, and the checks in front of them.
- The shell scripts that run `cypher-shell` themselves (story 16 took their passwords off the command line).

## Amendment 2026-12-11: the live check, and the wait with Neo4j unreachable

The story's live check (AC-13) ran on a throwaway Neo4j 5.26 container and answered its two open questions.

- **(a) A node's tags deleted and made again in one transaction commit.** Deleting a node's tags and `MERGE`ing tag
  nodes with the same uuids, in one write transaction, commits under the uniqueness constraint on
  `NostrEventTag.uuid`: the node held 3 tags before and 3 after. Decision 2's single transaction stands.
- **(b) A write past its timeout is not run again.** It fails with the code
  `Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration`, which the driver marks not retriable. The
  transaction function ran once, nothing it wrote remained, and `reasonOf` answers `timed out` (Decision 7).
- **(c) With Neo4j unreachable, `executeCypher` waits about 33 seconds.** It then rejects with `event import failed:
  Neo4j unreachable`, where Consequences said up to about 30 seconds.

The Consequences gain one point. **The firmware install's imports wait too.** With Neo4j unreachable, each
`executeCypher` call `src/firmware/install.js` makes waits about 33 seconds before it fails, as the writes of
`src/operations/graph.js` (`writeTransaction`, on the same shared driver) already do. An install makes up to seven such
calls per community reference, each caught and logged, so an install against a stopped Neo4j takes minutes to end. A
shorter `maxTransactionRetryTime` for the shared driver in `src/lib/neo4j-driver.js` would shorten every such wait at
once; it is a possible later change, for the story that owns the driver's settings.

## Amendment 2026-12-11: the count routes' reads take 15 seconds

Story 23 (`engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.md`) moves the 8 count reads,
none of which gave `cypher-shell` a timeout. Decision 6 would keep them without one. They take `{ timeout: 15000 }`,
the value the event reads keep.

- **Why.** The reads sit behind public GET routes. The network status runs 13 of them at once, and the instance status
  runs the network, ranking and list status together. With no timeout, a query Neo4j can't finish holds a pooled
  connection until it ends, and a few requests would hold the pool's 20 (Option 5C).
- **What else changes.** A count read that passes 15 seconds fails with reason `timed out`: a count route answers its
  failure sentence, and a status route answers with that count at 0.
- **For later stories.** Decision 6 stands. A story that moves a read behind a public route with no timeout says in its
  ADR, or an amendment here, whether it keeps none.

## Amendment 2026-12-11: the instance status reads take 15 seconds

Story 24 (`engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.md`) moves the 8
calls behind the Neo4j parts of the instance status, `GET /api/neo4j-status` and `GET /api/status/neo4j-constraints`:
16 reads, none of which gave `cypher-shell` a timeout. As story 23's amendment asks, this says whether they keep none.

- **They take `{ timeout: 15000 }`**, for the reason that amendment gives. The three routes are public GET routes, and
  the instance status runs 8 of these reads at once next to the 15 count reads. With no timeout, a few requests to a
  slow Neo4j would hold the pool's 20 connections (Option 5C).
- **`SHOW CONSTRAINTS` and `SHOW INDEXES` go through `runCypher`.** They only read. Decision 3's "schema command",
  which goes through `writeCypher` on its own, is one that creates or drops a constraint or index.
  `src/pipeline/tagging-edges/graph.js` already runs both in a READ session.
- **What else changes.** A read past 15 seconds fails with reason `timed out`: the instance status answers that count
  at 0 or that check `error`, and the two routes answer their failure sentences.

## Amendment 2026-12-11: the customer GrapeRank scripts

Story 25 (`engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.md`) moves the first
scripts: `initializeScorecards.js` and `updateNeo4jWithApoc.js` under `src/algos/customers/personalizedGrapeRank/`, 4
calls. Five points the decisions above leave open are settled here.

- **`streamCypher` takes a transaction config.** `streamCypher(cypher, params, onRecord, txConfig)` passes `txConfig`
  to `session.run`, as `runCypher` does. The two score reads stream up to millions of rows and gave `cypher-shell` 300
  seconds; Decision 6 keeps that as their timeout, and `streamCypher` took no transaction config. A caller that gives
  none, `_system.js`'s `cypherEach` today, keeps none. The stand-in records it.
- **`apoc.periodic.iterate` goes through `writeCypher` on its own**, as Decision 3 sends `CALL … IN TRANSACTIONS`. The
  procedure commits its own batches, so the call is one auto-commit statement, which the driver never runs again. Its
  two statements are strings, which the outer query's parameters don't reach, so its values go in the procedure's
  `params` config, which APOC hands to both. It had no timeout and keeps none (Decision 6).
- **A script keeps its conf reads as its gate.** The two scripts read `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD`
  through `source`, as `test/config-parse-leak.test.js` allows, and fall back or stop when one is empty, as they did.
  The driver takes its credentials from the helper's own reader of the same conf (Decision 8); the scripts hand the
  values to nothing.
- **The close.** A script ends `main().catch(fail).then(closeDriver).catch(logClose)`. It does what Decision 8's
  `finally` does, and a failed close is written through `logFailure`, where a `finally` would leave an unhandled
  rejection whose text is the driver's. A failed close leaves the exit code as the work set it.
- **The stand-in's preload form** (Decision 10): `node -r test/helpers/neo4jDriverStandIn.js <script>`, with
  `SDRIVER_SCENARIO` naming a JSON file `{ rules, record, marker }`. The rules are those `install` takes, `match` a
  pattern's source, and `{ "$int": "<digits>" }` in a row is read as a Neo4j integer. The calls are written to `record`
  when the process exits, with a Neo4j integer parameter written as `{ "$int": "<digits>" }`. The first call opens a
  timer that holds the event loop until `closeDriver`, as the driver's open connections hold it, so a script that never
  closes the driver never ends under the stand-in either.
