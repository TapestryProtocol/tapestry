# Story 22: Event sync runs on the Bolt driver

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0007's option 1B (the move to the Bolt driver, named there as story 13's follow-up) and ADR 0008
Decision 9. The first of eight stories that move the remaining `cypher-shell` calls to the driver; the epic's breakdown
is in `docs/loom/`.

## Background

Story 13 put every JavaScript start of `cypher-shell` behind one helper, `src/lib/cypher-shell.js`. ADR 0007 kept the
program for that story and named the move to the Bolt driver as the follow-up. The helper still has 36 calls in 19
files. This story moves the two in `src/api/neo4j/eventSync.js`, and its ADR (0010) sets how the stories after it move
the rest.

Each call starts a JVM. `POST /api/neo4j/event-update` took about 10 seconds per event on a hosted instance, measured on
2026-11-06, and four calls at once all failed. `src/lib/neo4j-driver.js` holds one driver per process with a pool of
connections, and newer code already uses it.

### What `eventSync.js` does today

Two functions call the helper.

- **`runCypher(query)`**, local to the file. It folds the query onto one line, sends it on stdin with
  `--format plain` and a 15-second timeout, and reads the text with `parseCSV`: the first line is the header, every
  line is split at each comma, outer double quotes are stripped and `NULL` becomes null. Every value comes back a
  string.
- **`executeCypher(statements)`**, exported. It joins the statements on stdin, each ending in one semicolon, with a
  30-second timeout. `cypher-shell` commits each statement on its own and stops at the first that fails, so the ones
  before it stay written. It resolves with `cypher-shell`'s stdout and rejects with a `CypherShellError` whose message
  is `cypher-shell failed (event import): <reason>`.

The three routes:

| Route | Access | What reaches Neo4j | Failure answer |
|---|---|---|---|
| `GET /api/neo4j/event-check` | public | one read of the node, the request's `uuid` escaped into the query text | `answerFailure`, 500, `Could not read the event from Neo4j.` |
| `POST /api/neo4j/event-update` | owner | `holdsLetterOrNewer`'s read (already on the driver, through `graph.read`); a read of the node; when it exists, a delete of its tags (one `executeCypher` call); the import (a second call) | 500, `answerFor`: the sentence for a `CypherShellError`, `error.message` for anything else |
| `GET /api/neo4j/event-uuids` | public | one read of every event's uuid | as event-update's |

"Anything else" in event-update covers a driver error from `holdsLetterOrNewer`'s read, whose message holds the host,
the port or the query, and the error of a failed `strfry scan`, whose message is the command line. The two `answerFor`
sites are the two entries `test/fixtures/failure-answers/known.json` holds for `eventSync.js`. ADR 0008 Decision 9
gives them to this move.

`executeCypher` has four importers. None reads what it resolves with. Three put the rejection's message where a
person reads it:

| Importer | Calls | On rejection |
|---|---|---|
| `src/firmware/install.js` (a protected path) | 7 | logs `.message` and goes on to the next step |
| `src/api/io.js` | 4 | puts `.message` in the answer's `results` and in a log line |
| `src/api/normalize/index.js` | 1 | answers `error.message` |
| `src/api/concept/pullClassThread.js` | 1 | puts `.message` in the answer's `errors` |

Two faults come from the text. `parseCSV` cuts a value at its first comma, so a name or a uuid with a comma in it comes
back short. And event-update deletes the node's tags in one call and imports in another, so an import that fails
leaves the node without tags, or with the statements before the failing one.

## User-facing description

As the owner of an instance who imports events, through the event sync routes or a firmware install, I want each
import to run over an open connection in one transaction, so that an event takes one round trip and lands whole or not
at all, and a failure answers a fixed sentence.

## The change

ADR 0010 records each choice and the rules the later stories follow.

- **Reads go through the driver.** event-check's read, event-update's read of the node and event-uuids' read call the
  helper's `runCypher`, which opens a read session, with a 15-second transaction timeout. Each query is a constant.
  The `uuid` from the request is the parameter `$uuid`; no request value is put in a query's text.
- **Rows come typed.** `runCypher`'s rows hold numbers, strings and nulls as Neo4j stored them. `parseCSV` and the local
  `runCypher` go. event-check keeps `parseInt(created_at, 10)` in its answer, which gives the same number for a stored
  integer and null for a node without one, as today.
- **event-update writes in one transaction.** When the node exists, the delete of its tags (with `$uuid`) and the import
  run in one write transaction with a 30-second timeout. When it doesn't, the import runs alone in one. A failed import
  leaves the node as it was, old tags and all.
- **`executeCypher` keeps its name and its argument**, an array of statement strings, so its four importers are not
  edited. It runs all of one call's statements in one write transaction with the 30-second timeout. It resolves with
  no value once the transaction commits. It rejects with an error whose message is fixed, `event import failed:
  <reason>`, so what its importers print and answer holds nothing of the driver's message.
- **`buildImportCypher` and `buildPruneCypher` are unchanged.** They keep returning statement strings with their values
  escaped in the text, because `install.js` and the three other importers hand those arrays to `executeCypher`, and
  their suites assert that shape.
- **`src/lib/neo4j-driver.js` gains two things.** `writeCypher(cypher, params, txConfig)` takes a transaction config
  as `runCypher` does. `writeStatements(statements, txConfig)` runs a list of `{ cypher, params }` in one write
  transaction through `session.executeWrite`.
- **`src/lib/answer-failure.js` gains two things.** `fixedFailure(label, err)` builds the fixed-message error
  `executeCypher` rejects with, and `reasonOf` gives it its own reason. `reasonOf` also gives `timed out` to a driver
  error whose transaction passed its timeout, where today it gives `database error`.
- **Failures answer through `answerFailure`.** event-update and event-uuids answer with `answerFailure`, the same 500
  and `{ success: false, error }`, and their fixed sentences. `answerFor`, `CypherShellError` and the require of the
  `cypher-shell` helper leave the file. The two `known.json` entries go, and the scan's ceiling drops with them in the
  same commit.
- **No child process but `strfry scan`.** The routes still find the event in strfry with `strfry scan`, unchanged.
- **The helper is reached when called.** `eventSync.js` requires `src/lib/neo4j-driver.js` inside the functions that
  use it, never when the module loads, so the many suites that load the file only for its builders never load the
  driver, and a test's stand-in for the helper is reached whenever it was installed.

## Acceptance criteria

- [x] **AC-1 Reads go through the driver, with the uuid as a parameter.** event-check's read, event-update's read of
      the node and event-uuids' read each call the helper's `runCypher` with `{ timeout: 15000 }`. The query text is
      a constant and holds no request value. For event-check and event-update the parameters are `{ uuid }`, holding
      the request's uuid exactly as sent, for uuids with a single quote, a backslash, a line break and a comma in them.
- [x] **AC-2 event-update writes in one call.** When the read finds the node, event-update makes one `writeStatements`
      call with `{ timeout: 30000 }` whose first statement deletes the node's tags with `{ uuid }` and whose others
      are `buildImportCypher(event)`'s statements, in order. When the read finds none, the call holds the import
      alone. A letter `holdsLetterOrNewer` turns away writes nothing, as today.
- [x] **AC-3 A failed write leaves nothing.** With the stand-in running on the Cypher engine, an import statement that
      fails leaves the graph as it was before the call: the node keeps its old tags, and nothing the call's earlier
      statements wrote is kept. An update that succeeds leaves the node with the new letter's tags only.
- [x] **AC-4 The driver helper gains what this needs.** `writeCypher(cypher, params, txConfig)` passes `txConfig` to
      `session.run`, and a call with two arguments runs as before. `writeStatements(statements, txConfig)` opens one
      write session, runs each `{ cypher, params }` in order inside one `session.executeWrite` given `txConfig`,
      resolves with one list of rows per statement (each row converted by `toJS`), runs no statement after one that
      fails, and closes its session whether it resolves or rejects. An empty list resolves `[]` and opens no session.
- [x] **AC-5 `executeCypher` keeps its contract with its importers.** Same name, one argument, an array of statement
      strings. Each statement is trimmed and stripped of trailing semicolons, as today, and all of them go to one
      `writeStatements` call with `{ timeout: 30000 }`. It resolves with `undefined` once that call resolves. For
      each driver failure kind it rejects with an error whose message is `event import failed: <reason>`, the reason
      from the closed list, and nothing in the error's message, stack or own properties holds text from the driver's
      error.
- [x] **AC-6 Success answers keep their shape and values.** Given typed rows for the sample output story 13's suite
      recorded, each route answers the same body that suite recorded from the code before the change, with
      `created_at` a number. A node without `created_at` answers `created_at: null`, as today.
- [x] **AC-7 Failures answer fixed sentences.** For each driver failure kind (sign-in refused, Neo4j unreachable,
      database error, timed out) at each Neo4j call of each route, and for a failed `strfry scan`, the route answers
      500 with `{ success: false, error }`, the error being its sentence: `Could not read the event from Neo4j.`,
      `Could not update the event in Neo4j.` or `Could not read event uuids from Neo4j.`. It writes one log line,
      `[failure] <label>: <reason>`, with the labels `event check`, `event update` and `event uuids`. Neither the body
      nor any log line holds text from the driver's error or the command line. For event-update this covers
      `holdsLetterOrNewer`'s read too.
- [x] **AC-8 `reasonOf` knows the two new cases.** A driver error whose code starts with
      `Neo.ClientError.Transaction.TransactionTimedOut` gets `timed out`. An error made by `fixedFailure` gets its own
      reason when that reason is on the closed list, and `unexpected` when it isn't. `fixedFailure(label, err)`
      refuses a label that is not a fixed lower-case string, as `logFailure` does. Every other mapping is as it was.
- [x] **AC-9 No child process but strfry.** While each route runs, the only child process started is `strfry scan`.
      `eventSync.js` requires neither `src/lib/cypher-shell.js` nor `src/lib/neo4j-driver.js` when it loads, and
      holds no `CypherShellError`, `answerFor`, `parseCSV` or `runCypher` of its own.
- [x] **AC-10 The lists shrink.** `test/fixtures/failure-answers/known.json` has no entry for `eventSync.js`; the scan's
      ceiling is 279 sites in 135 files; the scan passes. Story 13's suite has no `eventSync.js` site, handler or route
      case, its fixture holds none of their texts or answers, and it passes, its scan still finding no start of
      `cypher-shell` outside the helper.
- [x] **AC-11 The failure walk still reaches event-check.** In story 14's walk, `GET /api/neo4j/event-check` still
      reaches the failing child process (now its `strfry scan`) and answers its sentence. Story 14's handler suite
      passes, with event-check's success answer recorded as the driver now gives it (the test plan says why it
      changes).
- [x] **AC-12 The importers' suites pass.** The firmware install's suites, the class-thread pull's and export nostr's
      own pass, with the stand-in changes the test plan lists and no change to what they assert of the install or the
      importers.
- [x] **AC-13 Live check.** On a throwaway instance built from this branch: event-update imports a new event and
      updates one already in the graph, each answering as before, and the updated node holds the new letter's tags
      only; event-check and event-uuids answer as before; with Neo4j stopped, each route answers its sentence and no
      answer or log line holds the URI, the user or the password; no `cypher-shell` process starts while the routes
      run; a firmware install runs to its end. A write given a 1 ms timeout over a slow statement fails with the code
      AC-8 maps, and the driver does not run it again. Met in part: the driver's side (the timeout's code, no second
      run, the tags' delete and re-import in one transaction, the wait with Neo4j unreachable) was checked on a
      throwaway Neo4j 5.26 container, as Test evidence says. No instance image is built on the development machine,
      so the routes, the firmware install and the process list are checked in the epic's measurement record
      (the last story of the epic's breakdown in `docs/loom/`), which runs these routes on an instance that carries this change.
- [x] **AC-14 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`.
- [x] **AC-15 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `test/event-sync-on-the-driver.test.js`: 31 passed, 0 failed (AC-1 to AC-7, AC-9 and two controls). Before the
  change, 2 passed and 26 failed; the three cases added after review were each shown failing against the mutation
  they target (the review's Fixes).
- `test/answer-failure.test.js`: 55 passed, 0 failed (AC-8). Before the change, 52 passed and 3 failed.
- `test/failure-answers-scan.test.js` 31 passed, `test/failure-answers-handlers.test.js` 35,
  `test/failure-answers-walk.test.js` 21, `test/one-helper-runs-cypher-shell.test.js` 92 (AC-10, AC-11); the importers'
  suites pass (AC-12). Every count is in the review.
- Live check (AC-13), on a throwaway Neo4j 5.26 container:
  - deleting a node's tags and `MERGE`ing tag nodes with the same uuids in one write transaction commits under the
    uniqueness constraint on `NostrEventTag.uuid`, with 3 tags before and 3 after (open question 2);
  - a write transaction past its timeout fails with the code
    `Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration`, retriable false; the work ran once, nothing
    it wrote remained, and `reasonOf` answers `timed out` (open question 1);
  - with Neo4j unreachable, `executeCypher` rejects with `event import failed: Neo4j unreachable` after about 33
    seconds.
  The routes themselves, the firmware install and the process list were not exercised on a running instance; the
  suites cover them on stand-ins.
- Gate (AC-14) and protected paths (AC-15): `engineering-team/reviews/security-auth-exposure/22-event-sync-on-the-driver.md`.
  607 of 607 suites ran; the only failures are `router-stream-limit-on-connect`'s three, which fail the same way on
  unchanged `staging` on macOS.

## Where answers change

- **Values with a comma or a double quote come whole.** event-check's `neo4j.name` and event-uuids' uuids (a d tag may
  hold a comma) were cut at the first comma, or kept `cypher-shell`'s escaping of a quote. A stored string `NULL` was
  answered as null; it is answered as `"NULL"`.
- **A uuid with a line break** was folded onto one line with the query, so it matched the node whose uuid had a space
  there. It now matches the uuid as sent.
- **Failure text.** event-update and event-uuids answered `error.message` for any failure that wasn't the helper's,
  which could hold the driver's message or strfry's command line. They answer their sentence.
- **An import is whole or absent.** A failed import leaves the node as it was. This holds for every importer of
  `executeCypher`, the firmware install included (ADR 0010 Consequences).
- **`executeCypher`'s results.** It resolves with no value where it resolved with stdout, and rejects with
  `event import failed: <reason>` where it rejected with `cypher-shell failed (event import): <reason>`. io.js,
  normalize and the class-thread pull pass that message on in their answers, as they did the old one. No page reads
  it; the pages that call these routes (`ui/src/pages/events/DListItemNeo4j.jsx` and the lists pages) show `error`
  as text.
- **With Neo4j unreachable,** event-update answers its sentence once the driver's retries end, about 33 seconds in
  the live check, where `cypher-shell` failed at once. The reads fail at once, as before.
- **From a checkout,** where there is no `cypher-shell`, the three routes now reach Neo4j; only `strfry scan` is
  missing.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **The other 34 calls to the helper**, and the helper itself. The stories after this one move them and then delete it.
- **`strfry scan` through `exec`.** The routes still build a shell command for strfry, with the request's uuid in its
  filter, quoted for the shell. It is listed under Follow-ups.
- **The builders' escaped values.** `buildImportCypher` and `buildPruneCypher` keep values in their text for the reason
  in "The change". `event.id` and `event.pubkey` go into that text unescaped, as today; strfry stores only events
  whose id and pubkey are hex.
- **`holdsLetterOrNewer`'s read.** It goes through `src/operations/graph.js`'s `read`, which sets no timeout. The seam
  belongs to the graph operations (ADR graph-operations-foundation/0004 Decision 9).
- **Measuring event-update again.** This story does not time anything; a later story of the move records the time per
  event and four calls at once.
- **The importers' other error text.** io.js, normalize and the class-thread pull keep answering their other errors'
  messages; those sites stay on `known.json` for the stories that own them.
- **Anything under the protected paths** in AC-15.

## Follow-ups

- **A uuid that isn't a string.** `?uuid=a&uuid=b` or a JSON body whose `uuid` is an object reaches `uuid.match` and
  answers 500 with reason `unexpected`, as today. A 400 before any read would be clearer.
- **`strfry scan` without a shell**, with the filter as one argument to `execFile`.
- **A timeout on the graph seam's reads**, for the operations' owner to decide.
- **The shared stand-in's `writeStatements` takes statements Neo4j refuses inside a transaction function:** a schema
  command, or `CALL { … } IN TRANSACTIONS`. It should refuse them with a `Neo4jError`, in the first story that moves
  such a statement.
- **event-update logs the request's uuid as sent**, in its two `console.log` lines, so a uuid holding a line break
  splits the line. `JSON.stringify(uuid)` is the likely change. The lines are older than this story.

## Open questions

Both answered by the live check (Test evidence, and ADR 0010's amendment of 2026-12-11).

1. **The code of a timed-out write.** Neo4j 5 gives a transaction that passes a client-set timeout the code
   `Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration`, a client error the driver does not retry.
   AC-13 confirms both on the pinned Neo4j 5.26 before review.
2. **Tag nodes deleted and made again in one transaction.** The delete of the old tags and the import's `MERGE` of tag
   nodes with the same uuids now share a transaction, under the `nostrEventTag_uuid` uniqueness constraint. AC-13's
   update of an event already in the graph confirms Neo4j commits it.

## Phase path

Refactor, Standard strictness: Planning → Architecture (ADR 0010) → Test Design → Implementation → Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
- Test plan: `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`,
  `engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md`,
  `engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md`
