# Review of Story 22, event sync runs on the Bolt driver

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff origin/staging..HEAD`, commits `e83677b49` (story, ADR 0010, test plan), `9dc1fa357` (tests) and
`3335dc0be` (the change), over base `d2a8ef911`.
**Story:** `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The code does what the ADR says, and every fix below is in the tests or the shared stand-in.

- event-check, event-update's node read and event-uuids call the helper's `runCypher` with a constant query, `{ uuid }`
  as the only parameter, and `{ timeout: 15000 }`. No request value is put in a query's text.
- event-update builds one statement list, the delete of the node's tags first (with `$uuid`) when the read found the
  node, and hands it to one `writeStatements` call with `{ timeout: 30000 }`.
- `executeCypher` keeps its name and argument, trims each statement and strips its trailing semicolons, runs them all
  in one `writeStatements` call, resolves with `undefined`, and rejects with `fixedFailure('event import', err)`.
- `writeStatements` opens one write session, runs every statement inside one `session.executeWrite(work, txConfig)`,
  builds its row list inside `work` (so a retry starts clean), and closes the session in a `finally`, which covers a
  statement that fails, a commit that fails and success. An empty list returns `[]` before a session is opened.
- The three routes answer failures through `answerFailure` with their old status (500), body shape and sentence.
  `answerFor`, `CypherShellError`, `parseCSV`, the local `runCypher` and the require of `src/lib/cypher-shell.js` are
  gone. The driver helper is required inside `driver()`, never when the file loads.
- `FixedFailure` keeps its name on the prototype, so its own properties are `label`, `reason` and a code of at most 60
  letters, digits, dots and hyphens. Its message and stack are built from the label and the reason only; it has no
  cause.

The suite left four real survivors in 78 mutations (the table below): the retry safety of `writeStatements`, the real
`runCypher` passing its transaction config, the reason check inside `fixedFailure`, and the exact query texts. The code
is right on all four today; the ADR or a later story relies on each, and the suite would not notice any of them
breaking.

AC-13 (the live check) and AC-14 (the gate) are the builder's evidence and are not in this review. The merge waits on
both; see "For the product owner".

## Quality gates (run by the reviewer)

- [x] Mutations: 78 on the three changed source files, run one at a time on a copy of the worktree (the gate was
      reading the worktree itself), each restored before the next. 69 killed, 9 survived: 5 equivalent, 4 findings.
- [x] Suites on that copy, unmutated: event-sync-on-the-driver 28 passed; answer-failure 55; failure-answers-scan 31;
      failure-answers-handlers 35; failure-answers-walk 21; one-helper-runs-cypher-shell 92; nostr-own 6;
      firmware-install-leaves-tags-once 23; class-thread-pull-anchor 23; tapestry-key-paths 20; firmware-element-sync
      23; concepts-list-shows-concepts-with-no-event 10 passed, 5 skipped. None failed.
- [ ] `npm test` and `npm run gate:status`: not run by the reviewer, by brief. The coordinator is running the gate on
      `3335dc0be`; its status line belongs here once it ends.
- [ ] AC-13 live check: not run (no Neo4j here). Owed by the builder.
- [x] AC-15: `git diff --name-only origin/staging..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] The change commit touches only the three source files; nothing under `test/` changed after the tests commit.

## Acceptance criteria

| AC | Met by the code | A test fails when it breaks |
|---|---|---|
| AC-1 reads, `$uuid`, 15 s | yes, `eventSync.js:83`, `:401`, `:434` | yes (mutations 1 to 6, 15); the real `runCypher`'s use of the timeout is not tested (finding 2) |
| AC-2 one write call | yes, `eventSync.js:406-411` | yes (7 to 13, 33, 34) |
| AC-3 nothing kept on failure | yes, one transaction | yes, on the engine (17, 40) |
| AC-4 helper additions | yes, `neo4j-driver.js:100-133` | mostly (50 to 64); retry safety is not (finding 1) |
| AC-5 `executeCypher` contract | yes, `eventSync.js:358-374` | yes (21 to 28) |
| AC-6 success answers | yes; the copied answers equal story 13's recorded ones byte for byte | yes (20, 31) |
| AC-7 failure sentences | yes, `eventSync.js:133`, `:423`, `:438` | yes (16 to 19, 30) |
| AC-8 `reasonOf`, `fixedFailure` | yes, `answer-failure.js:93`, `:109-111`, `:195-209` | yes (70, 71, 73, 74, 76 to 86); the reason check inside `fixedFailure` is not (finding 3) |
| AC-9 no child but strfry; lazy require | yes | yes (29) |
| AC-10 lists shrink | yes: no `eventSync.js` entry, ceiling 279 in 135, story 13's suite and fixture hold no event-sync case | the scan suite passes at the new ceiling |
| AC-11 walk reaches event-check | yes | the walk and handler suites pass |
| AC-12 importers' suites | yes | nostr-own, firmware-install-leaves-tags-once, class-thread-pull-anchor pass |
| AC-13 live check | not shown | owed |
| AC-14 gate | not shown here | the coordinator's run |
| AC-15 protected paths | yes | checked by hand |

## The importers of `executeCypher`

`grep -rn executeCypher src/` finds four importers of the exported function. `logNeo4jMetrics.js`,
`neo4jMaintenance.js` and `status/queries/neo4j.js` have their own local functions of that name and are not affected.

- `src/firmware/install.js` (protected, unedited): seven calls, each awaited and its value dropped; a rejection reaches
  a `catch` that logs `.message`, now `event import failed: <reason>`. The install's statements come from
  `buildImportCypher` and `buildPruneCypher`, unchanged; none of them is a schema command or holds a second statement.
- `src/api/io.js`: four calls, values dropped; rejections put `.message` in `results` and a log line. Its two
  hand-built statements are single statements. EW3 in `nostr-own` runs the I/O import through the new path on the
  engine and passes.
- `src/api/normalize/index.js:4770`: awaited, value dropped; answers `error.message`, now fixed text.
- `src/api/concept/pullClassThread.js:411`: awaited, value dropped; puts `.message` in `errors`. Its stand-in copies the
  new message and the suite passes.

## Secrets and leaks

- `fixedFailure` builds a new error from the label and `reasonOf(err)`. It holds no message, stack or cause of the
  driver's error; its stack's first line is the fixed message. The only value it copies is `err.code`, limited to 60
  characters of `[A-Za-z0-9.-]`.
- The routes answer only their fixed sentences; `answerFailure` logs the label, the reason, a short code and frames
  from the checkout's own files. AC-5 and AC-7 search the error, the answers and every log line for a marker held in
  the driver error's message, its other fields and a stack frame, and for the host, and find none.
- A failed `strfry scan` (exit, missing, timeout) answers the sentence without the command line (AC-7).

## The shared stand-in, `test/helpers/neo4jDriverStandIn.js`

Faithful enough for this story and for the call-site stories after it, with the fixes in findings 4 and 6.

- All or nothing: yes. `writeStatements` runs on a copy of the engine's graph and saves it only when every
  statement succeeds and no relationship is left without its node; a failing rule rejects the call and stops the
  statements after it. The second control shows both.
- Transaction config recorded: yes, for `runCypher`, `writeCypher` and `writeStatements`.
- A read refusing writes: only in the engine form, and with a plain `Error` (finding 4). With rules alone, a write
  sent through `runCypher` answers no rows.
- Retries: not modelled, which is right for a call-site stand-in. The helper's own fake in the suite should model
  one (finding 1).

## Findings

### Must fix

None.

### Should fix

1. **The retry safety of `writeStatements` is untested (mutation 56).** `test/event-sync-on-the-driver.test.js:350`:
   the fake's `executeWrite` calls `work` once. Moving `const out = []` out of the transaction function
   (`src/lib/neo4j-driver.js:124`) passes every suite, though on a driver retry it would resolve with the first
   attempt's rows and the second's together. ADR 0010 Option 1A names retry safety as the cost of `executeWrite`.
   Fix: give the fake a mode whose `executeWrite` runs `work` twice (as the driver does after a retriable error) and
   resolves with the second result; assert the rows equal one run's. Add a case where `executeWrite` rejects after
   `work` resolves (a failed commit) and assert the session closed.
2. **The real `runCypher` passing its transaction config is untested (mutation 65).** `src/lib/neo4j-driver.js:65`:
   dropping `txConfig` from `session.run` passes every suite. AC-1's 15-second timeout is checked only on the stand-in,
   which records the argument whether or not the helper would send it. Fix: add a case beside the `writeCypher` one
   at `test/event-sync-on-the-driver.test.js:165`: `runCypher(q, p, { timeout: 15000 })` opens a READ session and
   gives `session.run` that config.
3. **The closed-list check inside `fixedFailure` is untested (mutation 82).** `src/lib/answer-failure.js:203`: taking
   `reasonFor(err)` in place of `reasonOf(err)` passes. An error named `CypherShellError` or `FixedFailure` with a
   free-text `reason` would then put that text in the message. Fix: in `test/answer-failure.test.js`, after line 186,
   assert that `fixedFailure('fa import', Object.assign(new Error('x'), { name: 'CypherShellError', reason: MARK }))`
   has the message `fa import failed: unexpected` and holds no marker.
4. **The stand-in's reads accept a write unless an engine is set.** `test/helpers/neo4jDriverStandIn.js:85-92`: with
   rules only, a `MERGE` through `runCypher` answers `[]`; with an engine, `cypherEngine.run` refuses it with a plain
   `Error`, which `reasonOf` reads as `unexpected` where Neo4j's refusal reads as `database error`. The later stories
   use the rules form most. Fix: in `read()`, before answering, refuse a statement that writes (`E.parse(q).writes`,
   falling back to a keyword test when the engine cannot parse it) with
   `new neo4j.Neo4jError(..., 'Neo.ClientError.Statement.AccessMode')`, and add the case to the first control.

### Nits

5. **The read and delete queries are matched by their tails (mutations 35, 37 to 39).**
   `test/event-sync-on-the-driver.test.js:54-58`. Dropping `LIMIT 1` survives; dropping `|TapestryNode` from a query
   is caught only by `tapestry-key-paths` (G11) and `nostr-own` (EW2), not by this story's suite. Fix: assert each
   query equals the ADR's constant, as the event-uuids test already does at line 237.
6. **Rule rows skip `toJS`.** `test/helpers/neo4jDriverStandIn.js:89`. A rule that gives `neo4j.int(5)`, as the driver
   would, comes back an `Integer`; the real helper gives `5`. Fix: map rule rows through the real `toJS` the stand-in
   already holds.
7. **The stand-in's `writeStatements` takes statements Neo4j refuses inside a transaction function:** a schema command,
   or `CALL { … } IN TRANSACTIONS` (ADR 0010 Context and Decision 3). Fix: refuse them with a `Neo4jError`, in the
   first story that moves such a statement.
8. **event-update writes the request's uuid to the log as sent.** `src/api/neo4j/eventSync.js:408` and `:414`. A uuid
   holding a line break (one of AC-1's cases) splits the line. The route is the owner's and the lines are older than
   this story. Fix: add it to the story's Follow-ups, with `JSON.stringify(uuid)` as the likely change.

### Harness friction

1. The worktree's `.git` is a pointer to the shared repository, so a copy made for mutations still runs git against
   the real worktree's index. The mutation copy had its `.git` removed and was restored from saved files.

## Public-repository check

No person's name, no task or proposal id and no host in the added text. No em dash in the added lines. The story points
to the breakdown's directory, `docs/loom/`, which already exists on `staging`.

## Mutation table

78 mutations, one at a time. Each ran the story's suite (and `answer-failure` for that file's mutations); a survivor
then ran `answer-failure`, `failure-answers-scan`, `one-helper-runs-cypher-shell`, `nostr-own`,
`firmware-install-leaves-tags-once`, `class-thread-pull-anchor`, `tapestry-key-paths`, `failure-answers-handlers` and
`failure-answers-walk`. **Killed: 69. Survived: 9, of which 5 are equivalent and 4 are findings.**

`src/api/neo4j/eventSync.js`

| # | Mutation | Result |
|---|---|---|
| 1 | event-check: uuid escaped into the text, no parameter | killed, AC-1 |
| 2 | event-check: no timeout | killed, AC-1 |
| 3 | event-check: `String(uuid)` | killed, AC-1 (a uuid that is not a string) |
| 4 | event-update read: line breaks folded | killed, AC-1 |
| 5 | event-update read: no timeout | killed, AC-1 |
| 6 | event-update read through `writeCypher` | killed, AC-1 |
| 7 | delete's parameter the event id | killed, AC-2 |
| 8 | delete after the import | killed, AC-2 |
| 9 | delete in its own `writeStatements` call | killed, AC-2 |
| 10 | delete through `executeCypher`, uuid in the text | killed, AC-2 |
| 11 | delete at a new address too | killed, AC-2 |
| 12 | delete never | killed, AC-2 |
| 13 | write with the read timeout | killed, AC-2 |
| 14 | import timeout 3000 | killed, AC-2 |
| 15 | read timeout 1500 | killed, AC-1 |
| 16 | event-update label `event import` | killed, AC-7 |
| 17 | event-update answers `error.message` | killed, AC-3 |
| 18 | event-update logs the error object | killed, AC-7 |
| 19 | event-uuids status 503 | killed, AC-7 |
| 20 | event-uuids keeps null uuids | killed, AC-6 |
| 21 | `executeCypher` rethrows the driver error | killed, AC-5 |
| 22 | `executeCypher` resolves with rows | killed, AC-5 |
| 23 | `executeCypher` label `event write` | killed, AC-5 |
| 24 | trailing semicolons kept | killed, AC-5 |
| 25 | no trim | killed, AC-5 |
| 26 | one semicolon stripped | killed, AC-5 |
| 27 | one transaction per statement | killed, AC-5 |
| 28 | `executeCypher` no timeout | killed, AC-5 |
| 29 | driver helper required at load | killed, AC-9 |
| 30 | event-check answers `error.message` | killed, AC-1 |
| 31 | `created_at` without `parseInt` | killed, AC-6 |
| 32 | event-uuids also matches `TapestryNode` | killed, AC-1 |
| 33 | import as raw strings | killed, AC-2 |
| 34 | delete with the uuid in its text, same transaction | killed, AC-2 |
| 35 | event-check without `LIMIT 1` | **survived** (finding 5) |
| 36 | event-check name from `e.names` | killed, AC-1 |
| 37 | node read on `NostrEvent` only | killed, nostr-own EW2 only |
| 38 | delete on `NostrEvent` only | killed, tapestry-key-paths G11 only |
| 39 | event-check on `NostrEvent` only | killed, tapestry-key-paths G11 only |
| 40 | node read by `id` | killed, AC-3 |
| 41 | delete `DELETE r` | killed, AC-2 |
| 42 | turned-away check removed | killed, AC-7 |
| 43 | node read takes the last row | survived, equivalent: the query has `LIMIT 1` |

`src/lib/neo4j-driver.js`

| # | Mutation | Result |
|---|---|---|
| 50 | `writeStatements` READ session | killed, AC-4 |
| 51 | `executeRead` | killed, AC-4 |
| 52 | no `txConfig` to `executeWrite` | killed, AC-4 |
| 53 | `params` passed without `\|\| {}` | survived, equivalent: neo4j-driver 5.28.1 reads undefined parameters as `{}` |
| 54 | session closed on success only | killed, AC-4 |
| 55 | session opened for an empty list | killed, AC-4 |
| 56 | row list outside the transaction function | **survived** (finding 1) |
| 57 | rows without `toJS` | killed, AC-4 |
| 58 | statements at once (`Promise.all`) | killed, AC-4 |
| 59 | `writeCypher` no `txConfig` | killed, AC-4 |
| 60 | `writeCypher` READ session | killed, AC-4 |
| 61 | statements reversed | killed, AC-4 |
| 62 | last statement's rows only | killed, AC-4 |
| 63 | `writeStatements` not exported | killed, AC-4 |
| 64 | a failing statement caught and skipped | killed, AC-4 |
| 65 | `runCypher` no `txConfig` | **survived** (finding 2) |

`src/lib/answer-failure.js`

| # | Mutation | Result |
|---|---|---|
| 70 | timeout rule removed | killed, answer-failure |
| 71 | timeout rule exact | killed, answer-failure |
| 72 | timeout rule unanchored | survived, equivalent in effect: it can only also give `timed out` to another code naming `TransactionTimedOut`, which is the right reason |
| 73 | every Transaction code `timed out` | killed, answer-failure |
| 74 | `FixedFailure` branch removed | killed, answer-failure |
| 75 | branch returns `e.reason` unchecked | survived, equivalent: `reasonOf` checks the result against the closed list |
| 76 | no label check | killed, answer-failure |
| 77 | message holds `err.message` | killed, answer-failure |
| 78 | `cause` kept | killed, answer-failure |
| 79 | code up to 80 characters | killed, answer-failure |
| 80 | code may hold a space | killed, answer-failure |
| 81 | `name` an own property | killed, answer-failure |
| 82 | `reasonFor` in place of `reasonOf` | **survived** (finding 3) |
| 83 | `fixedFailure` logs | killed, answer-failure |
| 84 | code never kept | killed, answer-failure |
| 85 | prototype name removed | killed, answer-failure |
| 86 | `fixedFailure` not exported | killed, answer-failure |
| 87 | `FixedFailure` branch after the driver-error branch | survived, equivalent: a `FixedFailure` holds the code its reason was read from, so both branches give the same reason |
| 88 | timeout rule after the default | killed, answer-failure |

## For the product owner

1. **AC-13 is owed before merge.** The story's two open questions are answered only on a real Neo4j 5.26: the code a
   client-timed-out write gets (and that the driver does not retry it), and that the delete of a node's tags and the
   `MERGE` of tag nodes with the same uuids commit together under the `nostrEventTag_uuid` constraint.
2. **A firmware install with Neo4j unreachable now waits on each import.** `executeWrite` retries a
   `ServiceUnavailable` for up to about 30 seconds, and `install.js` makes up to seven `executeCypher` calls per
   community reference, each caught and logged. ADR 0010's Consequences name this delay for the routes only. Accept
   it, or rule a shorter `maxTransactionRetryTime` for a later story.

## Gate (builder)

```
20261211T154928Z-5948-50d0 [g69a-story22] on 3335dc0b: FAIL, exit 1, 11585 passed, 3 failed, 670 skipped, 607/607 suites; failed: router-stream-limit-on-connect
```

The three failures are all in `router-stream-limit-on-connect`, which uses GNU `sed` options and fails the same way on
unchanged `staging` on macOS (BSD `sed`). Every other suite passed. AC-14 holds.

## Live check (builder)

AC-13 ran on a throwaway Neo4j 5.26 container, and answered the story's two open questions:

- **(a) Tags deleted and made again in one transaction commit.** Deleting a node's tags and `MERGE`ing the same tag
  uuids in one write transaction commits under the unique constraint on `NostrEventTag.uuid`, with 3 tags before and 3
  after.
- **(b) A write past its timeout isn't run again.** It fails with the code
  `Neo.ClientError.Transaction.TransactionTimedOutClientConfiguration`, retriable false. The work ran once, nothing it
  wrote remained, and `reasonOf` answers `timed out`.
- **(c) With Neo4j unreachable, `executeCypher` waits.** It rejects with `event import failed: Neo4j unreachable` after
  about 33 seconds.

The routes, the firmware install and the process list were not run on an instance built from the branch. ADR 0010's
amendment of 2026-12-11 records (a) to (c) and the firmware install's wait (For the product owner, point 2).

## Fixes

In `935007076` ("Story 22: review's findings"), test files only. Each new case was run against the mutation it
targets, with that mutation applied to the code, and failed; with the code restored it passes.

- **Finding 1 (mutation 56):** the suite's fake of the package driver gained a mode whose `executeWrite` runs the work
  twice and answers the second run's result. A new case asserts `writeStatements` resolves with the second run's rows
  alone. Another case has `executeWrite` reject after the work resolves (a failed commit) and asserts the rejection
  and the closed session; it fails against a `writeStatements` that closes its session only on success.
- **Finding 2 (mutation 65):** a new case asserts that the real `runCypher` opens a READ session, gives `session.run`
  `{ timeout: 15000 }`, and gives none when called with two arguments.
- **Finding 3 (mutation 82):** `test/answer-failure.test.js`'s `fixedFailure` case asserts that an error named
  `CypherShellError`, or `FixedFailure`, with a free-text reason gives `fa import failed: unexpected` and holds none of
  that text.
- **Finding 4:** the stand-in's `runCypher` and `streamCypher` refuse a statement that writes, in every form (rules,
  engine, neither), with a `Neo4jError` of code `Neo.ClientError.Statement.AccessMode`, which `reasonOf` reads as
  `database error`. A write is found by the engine's parse, or by a write keyword outside strings when the engine
  can't parse it. `explainCypher` only plans, so it is left to take one. The first control covers four writes
  through both functions, one of them unparseable; the second covers the engine form and checks the graph is
  unchanged. Both controls failed against the stand-in before the change.
- **Finding 5 (mutations 35, 37 to 39):** the event-check, node-read and delete cases assert each query equals ADR
  0010's text whole. Each of the four mutations now fails this story's suite.
- **Finding 6:** the stand-in passes each rule row's values through the real `toJS`. The first control asserts that a
  rule row holding `neo4j.int(5)` comes back `5` from `runCypher` and from `writeStatements`; it failed before.
- **Findings 7 and 8:** left as they are and added to the story's Follow-ups.

Re-run after the fixes, each suite alone:

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| `test/event-sync-on-the-driver.test.js` | 31 | 0 | 0 |
| `test/answer-failure.test.js` | 55 | 0 | 0 |
| `test/failure-answers-handlers.test.js` | 35 | 0 | 0 |
| `test/failure-answers-scan.test.js` | 31 | 0 | 0 |
| `test/failure-answers-walk.test.js` | 21 | 0 | 0 |
| `test/one-helper-runs-cypher-shell.test.js` | 92 | 0 | 0 |
| `test/operations/import/nostr-own.test.js` | 7 | 0 | 0 |
| `test/operations/export/nostr-own.test.js` | 6 | 0 | 0 |
| `test/operations/lifecycle/tapestry-key-paths.test.js` | 20 | 0 | 0 |
| `test/firmware-install-leaves-tags-once.test.js` | 23 | 0 | 0 |

`bash scripts/harness-lint.sh`: clean, 0 violations.

