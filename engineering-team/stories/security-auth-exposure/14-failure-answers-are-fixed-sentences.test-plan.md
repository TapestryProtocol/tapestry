# Test Plan: Story 14: A failure answer is a fixed sentence

**Story:** `engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md`
**Book:** none yet
**Date:** 2026-12-10
**State:** implemented, with review round 1's tests and fixes. The suites and their fixtures are in the tree; the
runs before and after each change are recorded under Verification.

## Coverage map

Five suites, all stack-free. Shared pieces:

- `test/helpers/failingChildProcess.js` replaces `child_process`. Every call fails as Node fails it (missing program,
  exit 1, timeout, signal, output over the limit, or arguments Node refuses), and carries a marker with shell
  characters in its message, `cmd`, `spawnargs`, stdout, stderr and stack. Rules let chosen calls succeed with sample
  output.
- `test/helpers/failureWalkChild.js` is the runtime walk's child. It registers the real routes as story 8's walker
  does, sends requests through a real HTTP server and records each answer, what was logged during it, and which
  child-process calls it made.
- `test/helpers/failureAnswers.js` holds the people (a signed-in person and the owner, each with an Assistant), the
  throwaway instance folder and what counts as a trace of a failure: the marker, `Command failed`, a stack frame.
- `test/helpers/failureAnswersScan.js` is the scan of Decision 8.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 src/lib/answer-failure.js exports reasonOf, logFailure, answerFailure and answerOutput` | unit |
| AC-1 | `AC-1 a real child process that fails (<kind>) gets the reason "<reason>"` (7 cases: not installed, exit with stderr, exit through a shell, timed out, output too large, killed by a signal, the sync form) | real process |
| AC-1 | `AC-1 a CypherShellError gets its own reason` | unit |
| AC-1 | `AC-1 a Neo4j driver error gets sign-in refused, Neo4j unreachable or database error, by its code` | unit |
| AC-1 | `AC-1 a missing file gets "file missing", and a refused one "not permitted"` | real file call |
| AC-1 | `AC-1 a network error gets "unreachable": a real refused connection, and ENOTFOUND, ETIMEDOUT, ECONNRESET` | real socket |
| AC-1 | `AC-1 anything else gets "unexpected"` | unit |
| AC-1 | `AC-1 logFailure writes one stderr line with the label and the reason, and returns the reason` | unit |
| AC-1, AC-7 | `AC-1/AC-7 the line logFailure writes holds none of message, cmd, spawnargs, stdout or stderr (<kind>)` (7 cases) | real process |
| AC-1 | `AC-1 the line holds the error name and code and at most 8 stack frames, without the message` | unit |
| AC-1 | `AC-1 a system error adds its syscall and path` | real file call |
| AC-1 | `AC-1 a label that is not a fixed lower-case string is refused, by logFailure and answerFailure` | unit |
| AC-1 | `AC-1 answerFailure answers status 500 by default with the body as given, adding nothing` | unit |
| AC-1 | `AC-1 answerFailure takes a status, including 200, and a body built from the reason` | unit |
| AC-1 | `AC-1 answerOutput answers stdout with the body and never stderr` | unit |
| AC-2 | `W1 the walks register every route and send a request to each public and signed-in one` | walk |
| AC-2 | `AC-2 the control route, which answers err.message of a failed exec, fails the walk` | walk |
| AC-2 | `AC-2 no public or signed-in answer holds child-process text when every child process fails (<kind>)` (6 cases) | walk |
| AC-2 | `AC-2 every route in the story's site list reached the failing child in the walk` | walk |
| Decision 5 | `Decision 5: no public or signed-in request is answered through answerOutput, and the control that is fails` | walk |
| AC-7 | `AC-7 nothing written to stdout or stderr during the walk holds the marker` | walk |
| AC-3 | `AC-3 each failure answer keeps the status code it has today` | handler |
| AC-3 | `AC-3 each failure answer keeps the body keys it has today (a stack key may go)` | handler |
| AC-3 | `AC-3 no failure answer holds the marker, "Command failed" or a stack frame, at any status` | handler |
| AC-3 | `AC-3 each answer's text is the same whatever failed: a fixed sentence, any reason from the closed list` | handler |
| AC-4 | `AC-4 the sign-in check answers a fixed sentence for a request body of any type` | handler |
| AC-4 | `AC-4 no scanned file puts .stack or an error object whole into a response` | static |
| AC-5 | `AC-5 the setup: each stored key fails to decode, quoting itself` | unit |
| AC-5 | `AC-5 the profile publish answers a fixed sentence, and neither the answer nor any log line quotes the key` | handler |
| AC-5 | `AC-5 the NIP-85 publish script's key decoder throws a fixed error that does not quote the key` | unit |
| AC-5 | `AC-5 the customer copy of the NIP-85 publish script no longer hands the stored key to the decoder bare` | static |
| AC-6 | `AC-6 processLabel gives each process a label from the closed list` | unit |
| AC-6 | `AC-6 processLabel answers only labels, whatever it is given, and logs nothing` | unit |
| AC-6 | `AC-6 the orphaned-process read answers labels, not arguments, and logs none` | handler |
| AC-6 | `AC-6 the orphaned-process read starts its child process without a shell` | handler |
| AC-6, AC-7 | `AC-6/AC-7 the orphaned-process read, when its child fails, answers and logs no marker` | handler |
| AC-6 | `AC-6 the dashboard read, given a snapshot the old code wrote, answers no marker and labels each process` | handler |
| AC-6 | `AC-6 the dashboard read, with the snapshot missing, answers "State file not available" and starts no child process` | handler |
| AC-6 | `AC-6 the gatherer writes labels, never arguments, and starts its child process without a shell` | unit |
| AC-6 | `AC-6 the gatherer writes \`unavailable\` where a read failed, and logs no marker` | unit |
| AC-7 | `AC-7 nothing logged during the failure runs holds the marker` | handler |
| AC-8 | `AC-8 with every child answering sample output, each answer equals the unchanged code's` | handler |
| AC-8 | `AC-8 exception: the signed-in kind 10040 publish no longer answers the script's stdout` | handler |
| AC-8 | `AC-8 exception: the point-of-view sync answers output to the owner's side only` | handler |
| AC-8 | `the success answers left as they are still answer the program's output, unchanged, and are site-list routes` | handler |
| AC-9 | `AC-9 known.json matches the scan, file by file, in both directions` | static |
| AC-9 | `AC-9 known.json holds only scanned files, each with a count above zero` | static |
| AC-9 | `AC-9 adding \`error: err.message\` to a clean handler fails the scan, naming the file` | static |
| AC-9 | `AC-9 fixing a listed site without lowering its entry fails the scan, naming the file` | static |
| AC-9 | the controls named `control: …` (14), listed under Edge cases | static |
| AC-10 | not automated: a check on a throwaway instance, then on staging and production after each deploy | manual |
| AC-11 | not a test in this suite: the Review gate reads the diff against the five protected paths | review |

Review round 1 added these, named by the finding they cover (R1 is finding 1, and so on):

| Finding | Test name | Level |
|---|---|---|
| 1 | `R1 every label given to logFailure, answerFailure or startChild is a quoted string that LABEL accepts, or a lookup of such strings` | static |
| 5 | `R5 no request runs out of time, but the ones listed with a reason` | walk |
| 5 | `R5 nothing is thrown or rejected outside a handler during the walk` | walk |
| 2, 3, 6 | `R6 in the writes-fail run, each publishing route reads what it needs and reaches its failing write` | walk |
| 2, 3, 6 | `R6 in the writes-fail run, no answer and no line written holds child-process text` | walk |
| 7 | three `R7 …` cases: the exported `REASON`, a free-text reason, a signal or status that is not a name or a whole number | unit |
| 8 | five `R8 …` cases: a frame-like message line, renamed, replaced or assigned, 20 frames, frames from outside | unit |
| 9 | three `R9 …` cases: a path that is not shown, a child failure's line with no path, and a name or code that is not a short word | unit |
| 10 | `R10 known.json holds at most the ceiling, and the scan finds no more`, and `R10 adding a site and raising its entry to match fails the ceiling` | static |
| 4 | `AC-5 <route> answers a fixed sentence, and neither the answer nor any log line quotes the key` (5 routes) | handler |
| 11 | `AC-5 the owner-scores hand-over logs no stored key it cannot decode` | unit |
| 11 | `AC-5 the two NIP-85 publish scripts that read a stored key no longer hand it to the decoder bare` | static |
| 12 | `R12 the dashboard read, with a snapshot present, starts no gatherer and nothing through a shell` | handler |
| 13 | `R13 the kind 10040 publish, when its script says it published, answers success without the script's output, and logs none of it` | walk |
| 17 | the controls for a spread error and a `.stderr` property read | static |
| 19 | `R19 the dashboard read answers no stored message beside any error status, parse_error included` | handler |
| 22 | `R22 …` unit cases in `answer-failure`, three handler cases and one gatherer case in `host-state-reads`, and two in-process cases in the handler suite (the profile search stream's error event, the customer kind 10040 check) | unit, handler |

Review round 2 added these:

| Finding | Test name | Level |
|---|---|---|
| 23 | `R23 a relay refusal answers its NIP-01 prefix word alone, whatever follows it` (a long tail, an escape character, markup, a line break, a bare string, an unknown prefix, no prefix, an Error with a code) | unit |
| 23 | `R23 the local write answers a reason, never a refusal it did not get from a relay` | unit |
| 23 | `curated-dlist-update-publish` H12 now expects `relay refused (blocked)` and `connection failure` | handler |
| 24 | `R24 a string the library rejects with is answered only as a refusal word or a reason` | unit |
| 25 | `R25 the handler's own time limits, and the library's, answer "timed out"` | unit |
| 26 | `R26 a frame whose path holds a control character, or is 5,000 characters long, is not logged`, and `R26 a function slot is logged only when it is an identifier, with new or async before it and [as name] after it` | unit |
| 27 | the R8 rename case, now renamed after its stack was read, and two `R27 …` cases (the frames after the message are logged; a last line that occurs twice) | unit |
| 28 | `R28 <wrapper> rejects with a fixed message, no field holds the child's output, and its reason is the failure's` (the local import and the list update's scan, each with six failures and a child that never ends) | unit |
| 28 | `R28 <refresh>, when its publish throws an Error that holds the child's text, answers "publish failed (<reason>)" and logs the failure` (both refreshes) | unit |
| 29 | four `R29 …` cases: double-quoted labels, a table holding a double-quoted string or a request value, a lookup keyed by request input, a call through a dot or a renamed import | static |
| 30 | `R30 a line a request writes after it has answered is judged with it: the late control fails AC-7` | walk |
| 31 | `R31 each route on the may-time-out list starts no child process, and does run out of time in some walk`, and `R31 in the writes-fail run, no request runs out of time` | walk |
| 32 | `R10 known.json holds exactly the ceiling, in sites and in files, and the scan finds the same`, and its control | static |
| 33 | `R33 the dashboard read, when reading its snapshot throws an error that holds the marker, answers the fallback and logs no marker` | handler |
| 34 | `R34 REASON is anchored at its start, refuses exit 0 and leading zeros, and bounds the signal name` | unit |
| 35 | `R35 startChild, when Node refuses an argument, emits a fixed error and logs no part of the command`, and `R35 the profile publish decodes a stored key only through decodeStoredKey` | unit, static |
| 37 | `R37 the Neo4j status, with no credentials and a service check that throws, answers its sentence with a reason` | unit |
| 37 | R12 also checks that a task whose process is alive reads as running | handler |
| 37 | `R37 every chunked answer reached its last chunk, and each stream answered an event` | walk |

A failed CI run added one more. Node 22 split a stream's two writes into two chunks where Node 24 had sent one, and
the walk recorded the size lines as part of the body:

| Case | Test name | Level |
|---|---|---|
| Chunk framing | `the walk records a chunked answer's body without its framing, however Node splits it into chunks`, with a control that writes one event in two chunks, a tick apart | walk |

Where each test lives: AC-1 in `test/answer-failure.test.js`; AC-2 and the walk's AC-7 in
`test/failure-answers-walk.test.js`; AC-3, AC-4's sign-in check, AC-5, the handlers' AC-7 and AC-8 in
`test/failure-answers-handlers.test.js`; AC-4's scan and AC-9 in `test/failure-answers-scan.test.js`; AC-6 in
`test/host-state-reads.test.js`.

## Edge cases

- [x] Each failure kind Node produces: missing program, non-zero exit, timeout, signal, output over the limit, and
  arguments refused before anything starts (Node quotes the whole command in that message).
- [x] stderr present and stderr empty, for every handler case.
- [x] Failures answered with status 200 are judged like any other.
- [x] The promise form of `exec` and `execFile`, the sync forms, `spawn` with its `error` and `close` events, and
  `spawnSync`.
- [x] A public route is walked twice, with no session and as a signed-in person, since some public routes read the
  session.
- [x] Routes with parameters get them filled by name, and the site-list routes get the inputs they need to reach
  their child process (a signed event, an Assistant's list, a point-of-view sync body).
- [x] The walk's own control route answers `err.message` and must fail the walk, so a walk that judges nothing can't
  pass.
- [x] The sign-in check with a request body field of each type: number, array, object, boolean.
- [x] A stored key that fails its checksum, and one of the wrong length: the library's decoder quotes both whole.
- [x] The two host-state reads called as the owner, with the child answering, failing, or (for the dashboard) the
  snapshot missing; a snapshot the old code wrote with markers in its stored processes and stored errors.
- [x] The scan's binding forms: a `catch` parameter, a `.catch` parameter (arrow and function), the error, stdout and
  stderr of an error-first callback; a callback whose first parameter is not an error name is not one.
- [x] The scan's `.stack` and whole-error detection: `err`, `` `${err}` ``, `String(err)`, `err.toString()`; and
  what is not whole: `err.message`, `err && err.code`, `!err`, `err ? … : …`, a helper given the error.
- [x] Comments and strings that spell `err.message`, `stderr` or `stdout` are not flagged; an object key spelled like
  a binding is not; a binding outside its block is not.
- [x] The body given to `answerFailure` is read; `answerOutput` is not a response call.
- [x] `res.status(…).set(…).send(…)` and `response.end(…)` are response calls.
- [x] `src/api/index.js` is read to its last line.
- [x] The scanned files are the ones Decision 8 names and no others.
- [x] The machine stays clean: the walk's folders are removed, and `~/.tapestry/lmdb` does not exist after a run.

## Test infrastructure

- **The walk's child.** Installs the failing stand-in before anything else loads, then refuses every network
  connection but its own server's, makes `fetch` reject and gives the code a WebSocket that fails. The Neo4j driver is
  a stand-in that answers no rows. HOME, the conf, the settings file and the LMDB paths are in a temp folder. Requests
  are attributed to their output and their child-process calls with AsyncLocalStorage. The Express error handler
  answers a bare 500, as production does.
- **The conf reader's fallback.** When the conf lacks a key, the conf reader sources it through bash. The walk answers
  that one call with nothing (`CONF_READ`), so reading a missing key does not count as reaching a child process.
- **Access at run time.** The walk asks `resolveRouteAccess` for each route's access as the run goes; no list of
  public routes is kept in a fixture.
- **The handler fixture.** `test/fixtures/failure-answers/answers-before.json` was recorded from the unchanged code
  with `node test/failure-answers-handlers.test.js --record`. It holds, for every site-list route and each failure
  variant, the status code and body keys; and for the success run, each answer with the run's own keys, times and
  sample output replaced by placeholders.
- **The shrink-only list.** `test/fixtures/failure-answers/known.json` holds each scanned file's count of flagged
  sites. Before the change the scan found 363 sites in 170 files. Test Design set the list to 298 sites in 142 files,
  the Architecture's site list taken out. Implementation also fixed the fifteen routes below, so the list now holds
  287 sites in 137 files: 76 sites went, in 42 files, and 33 files left the list. The sync handler keeps one site, its
  owner's-side answer of the sync's stderr, for story 21.
- **The writes-fail scenario.** The stand-in answers a `strfry scan` from a pool of fixture events, by the call's
  filter (ids, kinds, authors, tags, limit). The publish policy is local-only, the instance names no DList relays,
  and every other call fails. Each publishing route then reads what it needs and its write fails. AC-5's key runs use
  the same scenario, so each Assistant publish reaches the stored key.
- **A chunked answer ends at its last chunk.** The walk's client used to wait for the socket to close; a stream that
  sets its own `Connection: keep-alive` kept it open past the request's time. The client reads the chunks one by
  one and records whether the last one arrived. The body it records is the chunks' data without the size lines, so
  the same writes give the same body on every Node version.
- **What a request does after it answers.** The walk waits a second after its last request, then takes each
  request's output and child processes. Its controls include one that answers at once and logs a failed child's
  message 300 ms later.
- **The stand-in refuses what Node refuses.** An argument that is not a string throws `ERR_INVALID_ARG_TYPE`, as Node
  does, and a rule `{ hang: true }` gives a spawned child that never ends until it is killed. The wrapper cases cut
  the wrappers' own timers short.
- **Registration.** The five suites are in `test/registry.js` after story 13's.

## How the written suite differs from the plan

- **The walk judges every public and signed-in route, not only the site list's.** That is what AC-2 asks. Run on the
  unchanged code, it also flags fifteen routes outside the site list whose answers hold child-process text. Decision 8
  holds the walk at full compliance, so Implementation fixed those too; the story's count says so.
- **Two reads are left out of the walk's judgement** (`BY_DESIGN` in the walk suite). They are reads that answer host
  state by design, queued for the owner's decision.
- **Two success answers and one success-time message are left as they are.** The router status's `process.detail`
  and the service logs' `logs` answer host state by design and are queued with those reads; the relay statistics'
  parse message is Class B, for story 20. Their failure answers are judged like the rest. The handler suite lists them
  (`HOST_STATE_SUCCESS`, `CLASS_B_SUCCESS`) and fails when one stops answering the program's output, so the list
  can't go stale.
- **Decision 5 has its own check.** The walk records each answer that goes through `answerOutput`, asks
  `resolveRouteAccess` for the route's access, and fails on a public or signed-in one. A control route that answers
  through `answerOutput` must fail it.
- **AC-3's text check compares answers of one status.** A route may already answer a missing program and a non-zero
  exit with different statuses: a profile search whose grep found nothing answers 200 with no matches, and a missing
  program answers 400. The first AC-3 check holds each variant to the status it had, so the text check compares
  within a status.
- **The sign-in check is a handler case, not a walk case.** The walk sends a hex key in every body, so it never
  reaches the failure; the handler suite sends a body field of each type.
- **Status codes and body keys stay, with one allowance.** A key that held a stack today (the sign-in check) may go.
- **The customer copy of the NIP-85 publish script is read, not run.** Requiring it calls `main()`, which reads the
  customer's stored keys and goes on to Neo4j and the relays; the file exports nothing a test could call. A run would
  need the stack this suite does without. So the test reads the source and checks that the stored key is no longer
  handed to the library's decoder bare. The other copy exports `createEvent`, which decodes the key, and is run.
- **Story 13's allowance.** Story 13's scan allowed two lines of the orphaned-process read by their text. Those lines
  now live in `src/lib/process-label.js`, and the allowance moved with them; story 13's suite still passes, 105 of
  105.

## How to run

```
node test/answer-failure.test.js
node test/failure-answers-scan.test.js
node test/failure-answers-walk.test.js        # about 40 s: six walks, one per failure kind, in parallel
node test/failure-answers-handlers.test.js    # about 30 s: twelve failure runs and one success run
node test/host-state-reads.test.js
```

Re-record the handler fixture only from unchanged code: `node test/failure-answers-handlers.test.js --record`.

## Verification

Run on 2026-12-10 against the code before the change. Every suite fails, each for the reason this story fixes:

- `answer-failure`: 0 passed, 27 failed. `src/lib/answer-failure.js` does not exist yet.
- `failure-answers-scan`: 18 passed, 2 failed. The scan finds 65 more sites than `known.json` allows, in 36 files;
  16 of them put `.stack` or a whole error into an answer.
- `failure-answers-walk`: 4 passed, 7 failed. Every failure kind leaves 59 to 87 answers holding the marker or
  `Command failed`, and 243 log lines hold the marker. Every site-list route reached the failing child.
- `failure-answers-handlers`: 5 passed, 9 failed. Status codes, body keys and the success answers match the fixture;
  the failure answers and logs hold the marker, the sign-in check answers a stack, the two named success answers
  hold the script's output, and the stored-key case fails (detail recorded privately).
- `host-state-reads`: 0 passed, 9 failed. `src/lib/process-label.js` does not exist yet; the reads answer and log
  the marker, start their child through a shell, and the dashboard read starts the gatherer when the snapshot is
  missing.

Unchanged and passing: `node test/one-helper-runs-cypher-shell.test.js` (105 passed),
`node test/admin-action-sweep.test.js` (9 passed), `bash scripts/harness-lint.sh` (clean). `~/.tapestry/lmdb` does
not exist after the runs.

Run on 2026-12-10 after Implementation. Every suite passes:

- `answer-failure`: 27 passed.
- `failure-answers-scan`: 20 passed. `known.json` holds 287 sites in 137 files.
- `failure-answers-walk`: 12 passed.
- `failure-answers-handlers`: 15 passed.
- `host-state-reads`: 9 passed.

Also passing: `node test/one-helper-runs-cypher-shell.test.js` (105 passed), `node test/admin-action-sweep.test.js`
(9 passed), `node test/task-process-reads-owner.test.js` (6 passed), the suites that name a changed file (151 of
them), and `bash scripts/harness-lint.sh` (clean). Two of those suites expected the old text in a failure answer and
now expect a reason from the closed list: `assistant-publish-relays` (E1) and `assistant-self-map-publish` (C2).
`~/.tapestry/lmdb` does not exist after the runs.

Run on 2026-12-10 with review round 1's tests, before its fixes. Each new test that guards a finding fails for that
finding's reason; the cases for branches the earlier tests did not reach already pass.

- `answer-failure`: 41 passed, 5 failed. `REASON` is not exported, a free-text reason and an odd status pass through,
  a replaced message or an assigned stack lets a message line be logged, and an unprintable path is logged.
- `failure-answers-scan`: 25 passed, 1 failed. One label holds a comma and four are templates.
- `failure-answers-walk`: 13 passed, 3 failed. The kind0 read throws outside its handler and never answers, and the
  writes-fail run finds a write's stderr in the two trusted-list refreshes and the list update.
- `failure-answers-handlers`: 17 passed, 7 failed. The stored-key cases of findings 4 and 11 fail (detail recorded
  privately), and the kind 10040 publish logs its script's output.
- `host-state-reads`: 14 passed, 1 failed. The dashboard read, with a snapshot present, starts a child through a
  shell.

Run on 2026-12-10 after review round 1's fixes. Every suite passes:

- `answer-failure`: 46 passed.
- `failure-answers-scan`: 27 passed. `known.json` holds 287 sites in 137 files, the ceiling.
- `failure-answers-walk`: 16 passed.
- `failure-answers-handlers`: 24 passed.
- `host-state-reads`: 15 passed.

Also passing: `one-helper-runs-cypher-shell` (105), `admin-action-sweep` (9), `task-process-reads-owner` (6),
`assistant-publish-relays` (39), `assistant-self-map-publish` (96), `negentropy-sync-presets` (95), `harness-lint`
(85), and the 158 suites that name a file the story changed, each through its exported `run()`. A correction to the
run after Implementation: suites that run only from `test/registry.js` export `run()` and do nothing when started on
their own, and that run started them on their own. Run properly, six expected the old text of a failure answer:
`assistant-duty-menu-publish` (W1), `assistant-relay-list-publish` (P9), `assistant-taggings-publish` (E7),
`dlist-curation-header-endpoint` (H10), `dlist-curation-merge-preserve` (U9, the local read) and `dictionary-gum2`
(S1, a source check of the log line). One more expected it after round 1's fixes: `curated-dlist-update-publish`
(H22). Each now expects a reason from the closed list. `~/.tapestry/lmdb` does not exist after the runs.

Run on 2026-12-10 with review round 2's tests, before its fixes, after a rebase onto `origin/staging`. The tests for
findings 23 to 28 and 34 fail for their finding's reason. The other new tests close gaps in the tests themselves
(the reader, the walk, the ceiling, the mutation cases) and pass at once.

- `answer-failure`: 49 passed, 3 failed. A frame's path and function slot are unbounded, and `REASON` takes a signal
  name of any length.
- `failure-answers-scan`: 31 passed.
- `failure-answers-walk`: 20 passed.
- `failure-answers-handlers`: 27 passed, 7 failed. The list update exports no place-reason functions to test, the
  local import rejects with Node's message when the program is missing, and the pinned-tag refresh takes no deps.
- `host-state-reads`: 16 passed.
- `curated-dlist-update-publish`: 68 passed, 1 failed. H12 gets the relay's whole message.

Run on 2026-12-10 after review round 2's fixes. Every suite passes:

- `answer-failure`: 52 passed.
- `failure-answers-scan`: 31 passed. `known.json` holds 287 sites in 137 files, equal to the ceiling.
- `failure-answers-walk`: 20 passed.
- `failure-answers-handlers`: 34 passed.
- `host-state-reads`: 16 passed.

Also passing: `one-helper-runs-cypher-shell` (105), `admin-action-sweep` (9), `task-process-reads-owner` (6),
`assistant-publish-relays` (39), `assistant-self-map-publish` (96), `negentropy-sync-presets` (95),
`curated-dlist-update-publish` (69), `note-trusted-list` (15), and the 169 suites that name a file the branch
changes, each through its exported `run()`: 3,817 tests, none failed. `harness-lint` (85) ran on its own, since it
takes longer than the batch runner allows, and `bash scripts/harness-lint.sh` is clean. `~/.tapestry/lmdb` does not
exist after the runs.

Run on 2026-12-10 after a failed CI run. On Node 22, AC-8 failed for the profile search stream, public and signed-in:
the stream writes each event's two lines in two writes, Node 22 sent them as two chunks where Node 24 had sent one,
and the walk recorded the chunk size lines as part of the body. Once the size lines are gone, the two bodies are the
same. The new chunk framing test failed before the fix (21 tests: 20 passed, 1 failed), since the body held its size
lines. After the fix, the walk records a chunked body without them. The fixture was recorded again from the unchanged
code with the fixed walk. Only the chunked answers changed: the two streams' success bodies, the scan stream's body
keys (`error,success` where the framing read as text, and empty where it read as a number).

- `failure-answers-walk`: 21 passed, five times out of five.
- `failure-answers-handlers`: 34 passed, five times out of five.
- `answer-failure` (52), `failure-answers-scan` (31) and `host-state-reads` (16) passed once each.
- On Node 26, `failure-answers-walk` (21) and `failure-answers-handlers` (34) also pass. This Mac has no Node 22.
- `harness-lint` (85) passed, and `bash scripts/harness-lint.sh` is clean.

`~/.tapestry/lmdb` does not exist after the runs.
