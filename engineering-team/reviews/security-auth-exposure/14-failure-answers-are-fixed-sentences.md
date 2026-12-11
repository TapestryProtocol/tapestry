# Review of story 14, a failure answer is a fixed sentence

Verdict: changes needed. There are four must-fix findings: one converted public route now throws outside any handler when its child process fails, three signed-in routes still answer a child's stderr, and four signed-in routes log a malformed stored key.

Reviewed: the story's branch against `origin/staging` (5 commits, 78 files). All five suites pass on the branch as it stands (27, 20, 12, 15 and 9 tests). The findings below come from reading the code, from four small reproductions, and from a mutation pass of 77 mutations.

## Findings

### Must fix

#### 1. A converted public route throws an uncaught error when its child fails

`src/api/export/profiles/queries/kind0.js:54`

- `logFailure('kind0 local read, trying external relays', error)` passes a label with a comma. `checkLabel` refuses it and throws a `TypeError`.
- The throw happens inside the `execFile` callback, outside any `try` and outside Express. The request gets no answer, and the server has no `uncaughtException` handler, so the process exits.
- Reach: `GET /api/get-kind0?pubkey=<hex>` is public. Any visitor triggers it whenever the local `strfry scan` fails.
- Reproduced: with `execFile` made to fail, the handler raises the `TypeError` as an uncaught exception. The walk records the same line (`uncaught: TypeError: answer-failure: the label must be ...`) and still passes; see finding 5.
- Fix: change the label to `kind0 local read`. Add a test that reads every `logFailure(` and `label:` literal under `src/` and checks it against `LABEL`. A check of every label given to `logFailure`, `answerFailure` and `startChild` found this one invalid literal and four template labels (finding 16).

#### 2. Two signed-in routes still answer a child's stderr

`src/api/trustedList/refreshPinnedTags.js:248` and `:387`, answered at `src/api/trustedList/index.js:249` and `:302`

- `publishToStrfry` (`src/api/trustedList/index.js:100`) rejects with `new Error(`strfry import exited ${code}: ${stderr.trim()}`)`.
- `runOnePin` catches it and returns `errorReason: `publish failed: ${err.message}``. `runOneNotePin` returns `errorReason: err.message`.
- `POST /api/trusted-list/refresh-pinned-tag` answers that text as `error` with status 200. `POST /api/trusted-list/refresh-pinned-tags-for-viewer` answers it inside each entry of `pins`.
- Both routes are in the story's site list. The story converted their outer `catch` and left this path.
- Reproduced: with the scan answering a tag event and `strfry import` exiting 1 with marker text on stderr, `runOnePin` returns `publish failed: strfry import exited 1: <marker>`.
- Why the tests miss it: the scan reads one statement at a time, and every runtime run makes all children fail or all succeed. Here the read succeeds and the write fails.
- Fix: in both `catch` blocks, `errorReason: `publish failed (${logFailure('pinned tag publish', err)})``. Also stop `publishToStrfry` from putting stderr in its message: reject with a fixed message and the exit code, as `src/lib/cypher-shell.js` does.

#### 3. The list-update route answers a child's stderr for a failed local write

`src/api/dlist-curation/update.js:76`, used at `:166`, `:517` and `:530`

- The new line in `normalizeError` returns a reason only when `reasonOf` recognises the error. An error that wraps stderr in a plain `Error` gets the reason `unexpected` and has no `ERR_` code, so the next line returns `err.message`.
- Two wrappers build such errors: `publishToStrfry` (finding 2) and `scanStrfry` at `update.js:244` (`strfry scan exited ${code}: <first 200 characters of stderr>`).
- At `:517` a failed local publish puts that text in `places.local.error`, which `POST /api/dlist-curation/update` (signed-in, in the site list) answers with status 200.
- Mutation 68 removes the new line and no suite fails, so nothing tests it.
- Fix: for an `Error`, return `reasonOf(err)` always. Keep the string and `null` branches, which hold the handler's own text.

#### 4. Four signed-in routes log a malformed stored key

`src/api/assistant/identificationTaggings.js:98`, logged at `:233`, `relayListPublish.js:201`, `dutyMenuPublish.js:204` and `selfMapPublish.js:401`

- `privkeyBytesOf` still hands a stored `nsec` to the library's decoder bare. The decoder's message quotes the key whole (checked: a key that fails its checksum appears in the message).
- The four publish routes call it and their outer `catch` prints `err.message` with `console.error`. The answers are fixed; the log line holds the key.
- This is the condition Decision 4 and AC-5 exist for. The story names two decoders; the audit missed this one, in files the story edits.
- Fix: `if (s.startsWith('nsec')) return decodeStoredKey(s, 'the Assistant key');`. Add the four routes to the AC-5 test with the marker key. See finding 11 for the other decoders.

### Should fix

#### 5. The walk passes a request that never answers and an error thrown outside a handler

`test/failure-answers-walk.test.js:156` and `:219`, `test/helpers/failureWalkChild.js:398`

- W1 only fails a request with no status that did not time out. A request that times out passes every check.
- The child turns `uncaughtException` and `unhandledRejection` into text, and the suite only searches that text for the marker.
- One walk (`exit` kind) has 8 timed-out requests out of 444: `GET /api/get-kind0` (finding 1), `GET /api/search/profiles/stream`, and two reads that make no child call. It also records the uncaught `TypeError` twice.
- Mutation 70 (a handler that returns without answering) and mutation 73 (the label of finding 1 corrected) both leave the suite unchanged.
- Fix: fail the walk on any `uncaught:` or `unhandled rejection:` line. Fail on a timed-out request unless the route is on a short named list with a reason. Then look at why the stream route does not end when its children fail.

#### 6. No run mixes failing and succeeding children

`test/failure-answers-walk.test.js`, `test/failure-answers-handlers.test.js:133-137`

- Findings 2 and 3 sit behind a read that succeeds and a write that fails. The stand-in already takes rules, so a run can let `strfry scan` answer and fail `strfry import`.
- Fix: add a "writes fail" run for the routes that publish (the trusted-list refreshes, the list update, the curation header, the Assistant publishes), with the fixtures those routes need to get past their reads.

#### 7. `reasonOf` trusts any object named `CypherShellError`

`src/lib/answer-failure.js:84`

- The branch returns `e.reason` for any object whose `name` is `CypherShellError` and whose `reason` is a string. Today every such error comes from `src/lib/cypher-shell.js`, whose reasons are closed (lines 102 to 116), so nothing leaks now.
- The list is closed by convention here, not by the code. Mutation 12 drops the name check so that any error's `reason` is returned, and no test fails. Mutation 8 drops the signal pattern and no test fails.
- `exit ${status}` accepts any number (`exit 1.5`, `exit -2`). That holds no text; the handler suite's pattern is `exit \d+`.
- Fix: return `e.reason` only when it matches the closed list (one exported pattern, shared with the test), otherwise `unexpected`. Add tests: an error with a free-text `reason`, a `CypherShellError` with a free-text `reason`, a child error with a `signal` that is not a signal name.

#### 8. `framesOf` can log a frame-shaped line from a message, and its guards are untested

`src/lib/answer-failure.js:95-118`

- Sound in the common cases: a message with frame-like lines (a child's own stack trace on stderr), a name set in the constructor, a message with a prefix added later.
- It leaks when the stack text no longer matches the message: the stack was read and the message then replaced or emptied, or the stack was assigned. The fallback finds nothing, `rest` stays the whole stack, and a line of the old message shaped like `at <words> (<path under the checkout>:1:2)` is logged. Reproduced for both cases.
- What can leak is small (words in the function slot, a path without spaces under the checkout).
- Mutations 17 to 21 remove, one at a time, the message cut, the fallback, the checkout filter, the frame limit and the function-name check. All five survive.
- Fix: when the stack does not start with the head and the fallback finds no match, return no frames. Add tests: a message that holds a frame-like line under the checkout, the same with the name changed, the same with the message replaced after the stack was read, a stack of 20 frames, a frame from outside the checkout.

#### 9. `path` in the log line is unbounded and keeps control characters

`src/lib/answer-failure.js:134`

- The line refuses `\n` and `\r` only. An escape character or U+2028 in a path goes to the log as it is, at any length.
- A file call's path can hold request input (a file named by a route parameter). No stored secret was found in a path.
- Mutations 23, 24 and 25 (path logged for child failures, newline check removed, `safeWord` accepting any text) all survive.
- Fix: log the path only when it matches a printable pattern (for example `/^[\w@%+=:,./-]{1,200}$/`), otherwise `path (not shown)`. Add tests for a newline, an escape character and a long path, and for a child failure's line holding no `path`.

#### 10. The list is not shrink-only in the test

`test/failure-answers-scan.test.js:54-65`

- The scan compares each file's count with its entry. A commit that adds a site and raises the entry, or adds a new entry, passes: tried with `error: err.message` in the feed handler and a new entry of 1, and all 20 tests pass.
- Fix: add a ceiling to the suite (`at most 287 sites in 137 files`, lowered with each fix), or compare with the merge base's `known.json` where git is available.

#### 11. Three more decoders hand a stored key to the library bare

`src/api/owner-scores/index.js:34`, `src/algos/nip85/publish_nip85_30382.js:43`, `src/algos/nip85/brainstorm-publish-kind30382.js:130`

- The owner-scores handlers print `err.message` at lines 160, 188 and 198. `publish_nip85_30382.js:51` prints the whole error.
- Fix: use `decodeStoredKey` in each. If the two scripts are left for the queued work on script logs, the story should name them.

#### 12. The dashboard read still starts child processes when a snapshot exists

`src/api/taskDashboard/getTaskDashboardState.js:52-53`, `src/api/taskDashboard/structuredEventsAnalyzer.js:54`

- AC-6 says the two reads start nothing, and the test checks that only with the snapshot missing.
- With a snapshot, the read runs `uptime` twice, and the analyzer runs `ps -p ${pid} -o pid=` through a shell for pids read from the events file. `isNaN` keeps a non-numeric pid out, so no injection was found.
- The read no longer builds a missing snapshot. This review did not find the gatherer on a schedule in the Docker image, so check on the throwaway instance (AC-10) that the dashboard has a snapshot at all.
- Fix: either reword AC-6 to say what the read may start, or drop the two `uptime` calls and give the analyzer `execFileSync('ps', ['-p', String(pid), '-o', 'pid='])`. Add the shell check to the dashboard test with a snapshot present.

#### 13. The kind 10040 publish's success branch is untested, and it logs stdout

`src/api/export/nip85/commands/publish-signed-kind10040.js:138` and `:145`

- The sample output holds neither success phrase, so the success run takes the "success unclear" branch. Mutation 62 puts `details: stdout` back on the real success branch and no test fails.
- Line 138 still prints the script's stdout with `console.log`.
- Fix: give the success run output that holds `Event published successfully`, and drop or reduce line 138.

#### 14. Sites the scan can't see are not written down for the follow-up stories

- `known.json` is the worklist for stories 20 and 21, and it holds only what the scan flags. These answer error text through a variable, a returned object or a local send function, in files this story edits:
  - `src/api/neo4j/neo4jStatus.js:77` (`result.error = error.message`, next to a converted log line; the promises there never reject, so it is dead today)
  - `src/api/auth/signUpNewCustomer.js:112` (public sign-up, through `refuse(...)`)
  - `src/api/concept/sharedByMe.js:99`, answered as `relayError` at `:162`
  - `src/api/dlist-curation/index.js:302`
  - `src/api/search/profiles/whitelistPrecompute.js:138`
  - `src/api/taskExplorer/getTaskExplorerSingleTaskData.js:230-240`
  - `src/api/strfry/negentropySync.js:249` (the owner's-side stream)
- Fix: convert `neo4jStatus.js:77` now. List the rest in the story, or in a second fixture the scan suite checks for existence, so story 20 starts with them.

#### 15. AC-2's third line holds for 49 routes, not for every changed route

`test/failure-answers-walk.test.js:42-70`

- `SITE_ROUTES` is the Architecture's list. The fifteen routes found by the walk and the other converted handlers (`/api/get-kind0`, the strfry and Neo4j status reads, the recently-active read, PageRank generate) are not required to reach the failing child.
- Fix: add them, or reword the criterion.

### Notes

#### 16. Four labels are templates

`src/api/neo4j/neo4jStatus.js:178` and `:182`, `src/api/strfry/strfryStatus.js:63` and `:73`. Their values come from fixed arrays, so they are valid and hold no request input. Decision 3 asks for a fixed string at the call site; a lookup of fixed labels would meet it.

#### 17. Forms the scan does not flag

Tried against `scanSource`: `{ ...err }`, a property read such as `result.stderr` or `r.stdout`, a destructured `catch ({ message })`, `res.jsonp`, `res.render`, `res.writeHead`, and a response object named `reply` or `resp`. None of them occurs in the scanned files today. `{ ...err }` and `.stderr` are worth adding to the whole-error and name checks.

#### 18. Story and ADR text

- The story's status line says "In progress (Test Design)"; the test plan says implemented.
- Decision 7 in the ADR is a placeholder until the production deploy. AC-6 points at it, so a reader of the public repo can't check the two reads against it. This review checked them against AC-6's own wording.
- The ADR's note on streams says a handler that has sent headers ends the stream with its sentence as the last event. `answerFailure` ends the response with nothing (`answer-failure.js:149`), and `scanStream.js` relies on that. The profile search stream sends its own event. Align the note or the helper.
- The counts are right. Recounted with the scan against `origin/staging`: 363 sites in 170 files before, 287 in 137 now, 76 sites gone in 42 files, 33 files off the list. The route counts sum to 461.

#### 19. The dashboard scrub covers three keys

`getTaskDashboardState.js:92-106` replaces `command`, a string `error`, and `message` beside an error status. The snapshot's `priorityQueue` and `taskStatus`, and the events analysis added after the scrub, pass through. Whether that is allowed depends on Decision 7's text. Mutation 45 (only a status of exactly `error`) survives, so the `parse_error` case is untested.

#### 20. Behaviour changes a caller can see

A search of `public/` and `ui/` for the old sentences found no page that matches on them.

- `GET` recently-active pubkeys answered nothing when the scan failed; it now answers 200 with `success: false`.
- The sync's failure text changes from `Process exited with code N` to `The sync failed (exit N).`, and a failed sync answers `output: ''` to the owner's side too. The owner loses strfry's stderr for a failed sync until story 21.
- `error` changes type from an object to a string in the PageRank and profile-search failure answers.
- The kind 10040 publish answers `Publishing failed.` where it answered `Internal server error while publishing signed event`.
- AC-3's same-status comparison is sound: the status check pins each failure variant to the recorded status first, and all 1,032 recorded failure answers have a status.

#### 21. Older copies

`src/api/search/profiles/index_works_but_slow.js:97` and `keyword/handler-works-but-slow.js:344` still print a child's stderr. Nothing requires either file.

#### 22. Low-weight survivors

Mutations 3, 5, 9, 10, 11, 16, 28, 31, 32, 35, 36 and 55 change a branch no test reaches (the label length, `ENOBUFS`, child `EACCES`, two Neo4j codes, the `cause` branch, `headersSent`, the order in `answerOutput`, the label check in `answerFailure`, two `processLabel` details, the key length). Each needs one unit case. Mutations 41, 47, 48, 51, 66 and 76 put `error.message` back on a path no run reaches. Mutations 56 and 67 change nothing an answer or a log line shows, because `answerFailure` covers both.

## Mutation pass

77 mutations, one at a time, in a scratch copy of the tree (the checkout was not edited). Each was run against the suite or suites named and reverted. "handlers" is `failure-answers-handlers`, "walk" is `failure-answers-walk`, "scan" is `failure-answers-scan`.

| # | Mutation | File:line | Suite | Result |
|---|---|---|---|---|
| 1 | label pattern also allows upper-case letters | `src/lib/answer-failure.js:35` | answer-failure | killed |
| 2 | checkLabel no longer tests the pattern | `src/lib/answer-failure.js:42` | answer-failure | killed |
| 3 | label length limit 61 -> 601 | `src/lib/answer-failure.js:35` | answer-failure | SURVIVED |
| 4 | child ENOENT answers 'unexpected' instead of 'not installed' | `src/lib/answer-failure.js:60` | answer-failure | killed |
| 5 | ENOBUFS no longer "output too large" | `src/lib/answer-failure.js:61` | answer-failure | SURVIVED |
| 6 | killed-with-signal no longer "timed out" | `src/lib/answer-failure.js:62` | answer-failure | killed |
| 7 | non-zero exit answers "unexpected" | `src/lib/answer-failure.js:64` | answer-failure | killed |
| 8 | signal name not checked against the pattern (any string passes) | `src/lib/answer-failure.js:65` | answer-failure | SURVIVED |
| 9 | child EACCES/EPERM line removed | `src/lib/answer-failure.js:66` | answer-failure | SURVIVED |
| 10 | Neo4j CredentialsExpired no longer "sign-in refused" | `src/lib/answer-failure.js:72` | answer-failure | SURVIVED |
| 11 | Neo4j SessionExpired no longer "Neo4j unreachable" | `src/lib/answer-failure.js:73` | answer-failure | SURVIVED |
| 12 | any error with a string `reason` has it returned (name check dropped) | `src/lib/answer-failure.js:84` | answer-failure | SURVIVED |
| 13 | file ENOENT answers "unexpected" | `src/lib/answer-failure.js:87` | answer-failure | killed |
| 14 | EPERM no longer "not permitted" | `src/lib/answer-failure.js:88` | answer-failure | killed |
| 15 | ECONNRESET removed from the network codes | `src/lib/answer-failure.js:38` | answer-failure | killed |
| 16 | the `cause` branch removed | `src/lib/answer-failure.js:90` | answer-failure | SURVIVED |
| 17 | framesOf keeps the message part of the stack | `src/lib/answer-failure.js:103` | answer-failure | SURVIVED |
| 18 | framesOf fallback (message changed after capture) removed | `src/lib/answer-failure.js:106` | answer-failure | SURVIVED |
| 19 | framesOf keeps frames from outside the checkout | `src/lib/answer-failure.js:113` | answer-failure | SURVIVED |
| 20 | frame limit 8 -> 80 | `src/lib/answer-failure.js:37` | answer-failure | SURVIVED |
| 21 | frame function name not checked | `src/lib/answer-failure.js:114` | answer-failure | SURVIVED |
| 22 | logFailure appends the message | `src/lib/answer-failure.js:136` | answer-failure | killed |
| 23 | logFailure logs syscall/path for child failures too | `src/lib/answer-failure.js:132` | answer-failure | SURVIVED |
| 24 | path newline check removed | `src/lib/answer-failure.js:134` | answer-failure | SURVIVED |
| 25 | safeWord accepts any text up to 600 chars (name, code) | `src/lib/answer-failure.js:121` | answer-failure | SURVIVED |
| 26 | answerFailure default status 500 -> 200 | `src/lib/answer-failure.js:146` | answer-failure | killed |
| 27 | answerFailure adds the reason to the body | `src/lib/answer-failure.js:154` | answer-failure | killed |
| 28 | answerFailure ignores headersSent | `src/lib/answer-failure.js:149` | answer-failure | SURVIVED |
| 29 | isChildFailure no longer recognises `cmd` | `src/lib/answer-failure.js:51` | answer-failure | killed |
| 30 | log line goes to stdout | `src/lib/answer-failure.js:141` | answer-failure | killed |
| 31 | answerOutput answers the body after the output (body can overwrite `output`) | `src/lib/answer-failure.js:160` | answer-failure | SURVIVED |
| 32 | answerFailure no longer checks the label itself | `src/lib/answer-failure.js:146` | answer-failure | SURVIVED |
| 33 | processLabel answers the program name for anything else | `src/lib/process-label.js:30` | host-state-reads | killed |
| 34 | JVM running Neo4j no longer labelled neo4j | `src/lib/process-label.js:28` | host-state-reads | killed |
| 35 | brainstorm script no longer needs an absolute path | `src/lib/process-label.js:29` | host-state-reads | SURVIVED |
| 36 | python3 removed from the interpreters | `src/lib/process-label.js:17` | host-state-reads | SURVIVED |
| 37 | strfry no longer labelled | `src/lib/process-label.js:26` | host-state-reads | killed |
| 38 | orphaned read answers the arguments | `src/api/task-watchdog/queries/orphaned-processes.js:27` | host-state-reads | killed |
| 39 | orphaned read starts ps through a shell | `src/api/task-watchdog/queries/orphaned-processes.js:20` | host-state-reads | killed |
| 40 | orphaned read logs the raw error | `src/api/task-watchdog/queries/orphaned-processes.js:110` | host-state-reads | killed |
| 41 | orphaned read outer catch answers error.message | `src/api/task-watchdog/queries/orphaned-processes.js:209` | host-state-reads | SURVIVED |
| 42 | orphaned read: uptime failure logged raw | `src/api/task-watchdog/queries/orphaned-processes.js:175` | host-state-reads | killed |
| 43 | dashboard scrub keeps stored commands | `src/api/taskDashboard/getTaskDashboardState.js:98` | host-state-reads | killed |
| 44 | dashboard scrub keeps stored error text | `src/api/taskDashboard/getTaskDashboardState.js:99` | host-state-reads | killed |
| 45 | dashboard scrub of `message` only for status exactly "error" | `src/api/taskDashboard/getTaskDashboardState.js:100` | host-state-reads | SURVIVED |
| 46 | dashboard scrub does not descend into arrays | `src/api/taskDashboard/getTaskDashboardState.js:94` | host-state-reads | killed |
| 47 | dashboard logs the snapshot error message | `src/api/taskDashboard/getTaskDashboardState.js:59` | host-state-reads | SURVIVED |
| 48 | dashboard outer catch answers error.message | `src/api/taskDashboard/getTaskDashboardState.js:80` | host-state-reads | SURVIVED |
| 49 | gatherer stores the arguments | `src/manage/taskQueue/systemStateGatherer.js:363` | host-state-reads | killed |
| 50 | gatherer stores the ps error message | `src/manage/taskQueue/systemStateGatherer.js:369` | host-state-reads | killed |
| 51 | gatherer logs the customer-data error message | `src/manage/taskQueue/systemStateGatherer.js:137` | host-state-reads | SURVIVED |
| 52 | gatherer runs ps through a shell | `src/manage/taskQueue/systemStateGatherer.js:356` | host-state-reads | killed |
| 53 | gatherer stores the df error message | `src/manage/taskQueue/systemStateGatherer.js:325` | host-state-reads | killed |
| 54 | stored-key decoder rethrows the library error | `src/lib/stored-key.js:22` | handlers | killed |
| 55 | stored-key decoder no longer checks the length | `src/lib/stored-key.js:25` | handlers | SURVIVED |
| 56 | profile publish decodes the stored key with the library again | `src/api/assistant/index.js:243` | handlers | SURVIVED |
| 57 | scan count answers error.message | `src/api/strfry/queries/scanCount.js:23` | scan, handlers | killed |
| 58 | scan count failure status 200 -> 500 | `src/api/strfry/queries/scanCount.js:23` | handlers | killed |
| 59 | publish import failure body key error -> message | `src/api/strfry/commands/publishEvent.js:120` | handlers | killed |
| 60 | sync answers output to a signed-in person on success | `src/api/strfry/negentropySync.js:154` | handlers | killed |
| 61 | sync answers output to the owner side on failure too | `src/api/strfry/negentropySync.js:154` | handlers | killed |
| 62 | kind 10040 publish answers script stdout on success again | `src/api/export/nip85/commands/publish-signed-kind10040.js:145` | handlers | SURVIVED |
| 63 | sign-in check answers a stack again | `src/middleware/auth.js:150` | scan, handlers | killed |
| 64 | router status detail is err.message (through a variable) | `src/api/strfry/routerStatus.js:41` | scan, walk | killed |
| 65 | relay statistics sentence carries error.message | `src/api/status/queries/strfry.js:32` | scan, handlers | killed |
| 66 | profile search stream error event carries err.message | `src/api/search/profiles/index.js:758` | scan, walk | SURVIVED |
| 67 | start-child stand-in error carries the thrown message | `src/lib/start-child.js:27` | walk | SURVIVED |
| 68 | dlist update normalizeError: child-failure line removed | `src/api/dlist-curation/update.js:75` | walk, handlers | SURVIVED |
| 69 | current-map read error carries err.message again | `src/api/export/nip85/currentMap.js:45` | walk, handlers | killed |
| 70 | recently-active read never answers on failure (old behaviour) | `src/api/content/queries/recentlyActivePubkeys.js:24` | walk | SURVIVED |
| 71 | feed read answers err.message through a variable | `src/api/feed/feedReadPath.js:273` | scan, walk | killed |
| 72 | event-tags read also logs the raw error | `src/api/event-tags/index.js:201` | walk | killed |
| 73 | kind0 read label made valid (control for finding 1: is the throw seen?) | `src/api/export/profiles/queries/kind0.js:54` | walk | SURVIVED |
| 74 | trusted-list outer catch answers err.message again | `src/api/trustedList/index.js:251` | scan, handlers | killed |
| 75 | strfry status count failure logged raw | `src/api/strfry/strfryStatus.js:91` | walk | killed |
| 76 | customerManager kind 10040 status returns error.message | `src/utils/customerManager.js:2560` | walk, handlers | SURVIVED |
| 77 | service logs read answers error.message in `logs` | `src/api/service-management/queries/logs.js:47` | handlers | killed |

Totals: 77 mutations, 42 killed, 35 survived.

By suite: `answer-failure` 32 mutations, 14 killed. `host-state-reads` 21, 13 killed. The slower suites (handlers, walk, scan) 24, 15 killed.

The machine was under heavy load during the slower runs. Each kill there names a failing test that matches the mutation, so none is a timing artefact.

## Checked and found sound

- The helper's log line: `logFailure` writes the label, the reason, a checked name and code, `syscall` and `path` for a non-child system error, and frames. It never reads `cmd`, `spawnargs`, `stdout` or `stderr`, and reads `message` only to cut it from the stack. A child's own stack trace in stderr does not reach the line.
- The closed list in practice: Every reason `reasonOf` can return today is from the list: the `CypherShellError` reasons are fixed in `src/lib/cypher-shell.js`, `killed by` passes a signal pattern, and `exit` takes a number. The sync handler builds its own reason from Node's `code` and `signal`.
- Labels: every other label literal is fixed and matches the pattern. The exceptions are in findings 1 and 16.
- The converted handlers under all-fail and all-succeed: No answer and no log line holds child text in the six walks and the twelve handler runs. Status codes and body keys match the recording.
- The conf reader's fallback: It catches its own child failure and logs the exit status only, so the walk's rule for it hides nothing.
- `processLabel` and the orphaned-process read: Arguments are read only to pick one of five labels. The read and the gatherer start `ps` without a shell, and neither answers, stores nor logs an argument. An old snapshot's commands and error strings are replaced on read.
- `decodeStoredKey` and `startChild`: The decoder's error names the setting and nothing of the key. The stand-in child's error holds the label and a reason.
- `answerOutput`: No route calls it, and the walk's check for it works against its control.
- The sync: A signed-in point-of-view sync gets no output; the owner's side gets output only for a sync that succeeded; `command` is the caller's own input.
- Counts and fixtures: `known.json` matches the scan at 287 sites in 137 files. The fixtures hold no local path and no connection details.
- AC-11: The diff touches none of the five protected paths.
- The machine: `git status --short` is empty after the pass, and `~/.tapestry/lmdb` does not exist.

## Fixes, round 1

Failing tests first, then the fixes, in two commits on the same branch. Each line names the test that now covers the
finding.

The round also found a gap in the run after Implementation: suites that run only from `test/registry.js` did nothing
when started on their own. Run through their `run()`, six expected the old text of a failure answer. Each now expects
a reason from the closed list; the test plan's Verification names them.

1. The kind0 label is `kind0 local read`. R1 in the scan suite reads every label given to `logFailure`,
   `answerFailure` and `startChild` under `src/` and checks it against `LABEL`, a lookup's strings included.
2. `publishToStrfry` rejects with `strfry import exited <code>` and the code, or a fixed message for a signal, and no
   longer keeps stderr. Both refresh paths answer `publish failed (<reason>)` through `logFailure('pinned tag publish', …)`.
   R6 in the walk covers both routes.
3. `normalizeError` returns `reasonOf(err)` for every Error. The list update's scan rejects with a fixed message and the
   exit code. The relay path keeps a relay's own NIP-01 refusal, because ADR curated-dlist-update/0006 §4 reports it
   and its suite checks it; any other Error there answers a reason. `curated-dlist-update-publish` H22 expected the error's text and now
   expects a reason.
4. `privkeyBytesOf` uses `decodeStoredKey(s, 'the Assistant key')`. AC-5 runs the four routes, and the profile publish,
   with both bad keys, in the writes-fail scenario so each reaches the key.
5. The walk fails on an `uncaught:` or `unhandled rejection:` line, and on a request that runs out of time unless its
   route is in `MAY_TIME_OUT` with a reason. Two reads of outside relays are listed: they wait out their client's own
   timeout and start no child process. The profile search stream did end; it sets `Connection: keep-alive`, so the
   walk's client waited for the socket. The client now ends a chunked answer at its last chunk.
6. A writes-fail run: `strfry scan` answers from fixture events by the call's filter, the publish policy is local-only,
   and every write fails. R6 checks that eight publishing routes reach their write and answer no child-process text.
   The self-Map publish is not in it: its read waits on relays the walk refuses, and it answers 503 before any write.
   Its key is covered by AC-5.
7. `answer-failure.js` exports `REASON`. `reasonOf` returns a reason only when it matches, so a free-text `reason` on any
   error, a `CypherShellError` included, gives `unexpected`, and `exit <n>` needs a whole number above 0. The handler
   suite builds its patterns from `REASON`.
8. `framesOf` returns no frames when the stack starts with neither the error's head nor the message's last line. R8
   holds the review's five tests.
9. The path is logged only when it matches `/^[\w@%+=:,./-]{1,200}$/`, otherwise as `path (not shown)`. R9 holds the
   tests.
10. The scan suite holds a ceiling of 287 sites in 137 files, with a control showing a raised list fails it. Round 1's
    fixes were at sites the scan can't see, so the ceiling did not drop.
11. `decodeStoredKey` in all three. The owner-scores hand-over has a unit case with both bad keys; the two scripts have
    a source check.
12. The analyzer uses `execFileSync('ps', ['-p', String(pid), '-o', 'pid='])`. AC-6 now says the reads start no gatherer
    and no shell. R12 runs the dashboard read with a snapshot and a running task, and checks that nothing starts
    through a shell. The two `uptime` calls stay.
13. The success run for the kind 10040 publish answers `Event published successfully`, and R13 checks the answer and the
    log hold none of the output. The stdout log line is gone.
14. `neo4jStatus.js:77` answers `The Neo4j status could not be read (<reason>).` The other six sites are listed in the
    story's out-of-scope section for story 20.
15. `SITE_ROUTES` adds nineteen public and signed-in routes: those the walk found and the other converted handlers,
    the Neo4j status read included. PageRank generate is owner-only by the route table, so the walk does not send it.
16. The four template labels are lookups of fixed strings in `neo4jStatus.js` and `strfryStatus.js`.
17. The scan counts `{ ...err }` as a use of the whole error and flags a `.stderr` or `.stdout` property read. Neither
    adds a site in the tree; each has a control.
18. The story's status is "In progress (Review)". The ADR has Amendment 1 on streams.
19. R19 adds the `parse_error` case. `priorityQueue`, `taskStatus` and the events analysis are left as they are:
    Decision 7's text decides what they may hold, and the scrub matches today's snapshot.
20. The story has a "Changes a caller can see" list.
21. The two older copies are on the story 20 list, unedited.
22. Unit cases for mutations 3, 5, 9, 10, 11, 16, 28, 31, 35, 36 and 55. Mutations 41, 47, 48 and 51 now have a case
    each in the host-state suite (an events read that throws, a snapshot that can't be parsed, a configuration that
    can't be read, a customer read that throws). Mutation 66 has a case: a repeated query key makes the stream's own
    code throw. Mutation 76 has a case: the customer kind 10040 check with every failure kind; its returned `error`
    is not answered by the route, which is why no run saw it. Mutations 32, 56 and 67 stay: they change nothing an
    answer or a log line shows.

## Round 2

Verdict: approve with fixes. Round 1's four must-fix findings are fixed, and reverting each fix fails a test. One new must-fix: the relay refusal kept in the list update goes against ADR 0008 Decision 1 and no amendment records it. The other new findings are gaps in the tests and two small bounds in the helper.

Reviewed: commits `7e68a7ee7` (tests) and `7f998c82e` (fixes) against `origin/staging`, on Node 24. The five suites pass in a scratch copy of the tree: `answer-failure` 46, `failure-answers-scan` 27, `failure-answers-walk` 16, `failure-answers-handlers` 24, `host-state-reads` 15. The tests-only commit fails as the test plan records for the three fast suites (41 and 5, 25 and 1, 14 and 1). The findings come from reading the code, from five small probes and from 102 mutations.

### Round 1 findings

1. Fixed. The label is `kind0 local read`. Putting the comma back fails R1 in the scan and both R5 tests in the walk (A1).
2. Fixed. The whole revert fails R6 (A2). Three half reverts pass every suite (A3, A4, A5); see finding 28.
3. Fixed. The whole revert fails R6 and case H22 of `curated-dlist-update-publish` (A6). `normalizeError` alone fails H22 (A7). The scan's stderr put back in its message passes (A8). The relay refusal that was kept is finding 23; the timeouts that now read `unexpected` are finding 25.
4. Fixed. The revert fails four AC-5 tests, the self-Map's included, so that route does reach the key (A9).
5. Fixed. A handler that never answers fails R5 (A10), as does the walk client without its chunked ending (A11). What the walk still can't see is in findings 30 and 31.
6. Fixed. The writes-fail run reaches all eight writes, and a stand-in that ignores the filter fails R6 (C33). The run has one failure kind (`exit`) and no DList relays, so the relay sends of the list update are not walked.
7. Fixed. `reasonOf` without the `REASON` check fails R7 (A12). Loosening `exit` or `killed by` in `REASON` fails R7 (C11, C12, C14). Removing any of three inner checks fails no test, because the outer check covers them (A13, A14, A15).
8. Partly. Seven mutations of `framesOf` are killed (A16 to A22). The fallback's cut has no test that reaches it (finding 27), and a frame's path and function slot are not bounded (finding 26).
9. Fixed. A23, A25, C16 and C17 are killed. The limit of 200 and the character set are not pinned (C18, C19). A24 survives: a child failure's `syscall` always holds a space, so `safeWord` refuses it before the guard is asked.
10. Partly. A new site with a new entry fails R10 (A26). The ceiling does not have to equal the list (finding 32).
11. Fixed. Each of the three reverts fails its AC-5 test (A27, A28, A29).
12. Fixed. The shell form fails R12 (A30).
13. Fixed. The log line and `details: stdout` each fail R13 (A31, A32).
14. Fixed in the code, with no test. The catch at `neo4jStatus.js:74` can't run today, so the revert passes (A33). The story lists the other six sites.
15. Fixed. Nineteen routes were added and each reaches a failing child in the walk.
16. Fixed. Both template labels fail R1 (A34, A35). What the reader accepts in a lookup is finding 29.
17. Fixed. The `.stderr` control and the spread control each fail without their code (A37, C37). The extra line in `wholeUse` is redundant (A36).
18. Fixed. The status line reads "In progress (Review)" and the ADR has Amendment 1. Decision 7 is still a placeholder until the production deploy, as the ADR says.
19. Fixed. The `parse_error` case fails without the wider match (A38).
20. Fixed. The story has the list. It lacks the relay timeouts of finding 25.
21. Fixed. Both older copies are on the story 20 list, unedited.
22. Partly. Sixteen of the old survivors are now killed (B1 to B8, B10 to B12, B14, B16 to B18, B20). Mutation 47 still survives (finding 33). On the three called equivalent: 32 is, 56 and 67 are not (finding 35).

### New findings

#### 23. The relay refusal goes against Decision 1, and its limits are untested (must fix)

`src/api/dlist-curation/update.js:80-90`, used at `:546`

- ADR 0008 Decision 1 says nothing in an answer comes from an error, and names "a remote service's error body". `relayError` answers `err.message` when it reads as a refusal. The story records this under "Where the code differs"; the ADR has no amendment for it.
- What a relay can send through it: a prefix, then up to 200 characters of anything but a line break. Checked: `error: ` followed by a link and markup comes back whole, and so does an escape character.
- It is not limited to a relay's words. Any plain Error raised on that path whose message starts with a prefix is kept. Checked: `new Error('error: ENOENT: no such file, open <path>')` comes back whole. An Error with a known code gets its reason.
- Nothing tests the limits. The pattern replaced by one that takes any text passes `curated-dlist-update-publish` and the walk (C1). So do the pattern without its length limit (C2), with line breaks allowed (C3), the reason check dropped (C4), and the local write sent through `relayError` (C6). The only case is `blocked: not today` (C5 killed).
- Fix: bring the ADR and the code into agreement. Either the decider adds an amendment to ADR 0008 that names this exception and its bounds, or the answer keeps the prefix alone (`blocked`, `rate-limited` and the rest are a closed list). If the text stays, allow printable characters only. Add cases for 201 characters, a line break, an escape character, an Error with a code, a plain Error with no prefix, and the local write.

#### 24. A string the library rejects with is answered whole (should fix)

`src/api/dlist-curation/update.js:72`, reached from `:177` and `:546`; also `:544`

- `normalizeError` returns a bare string as it is. The comment calls it a relay's own refusal. The relay client rejects a failed connection with `ev.message || "websocket error"`, which is the socket error's text.
- Checked: on Node 22 and later the string is `websocket error`. With the `ws` package, which `ensureWebSocket` loads when Node has no WebSocket of its own, it is `connect ECONNREFUSED <address>:<port>`. The image installs Node 22; `package.json` allows 18 and up.
- Line 544 answers a fulfilled `connection failure: …` text whole. The installed library never produces it.
- Reach is small: the address belongs to a relay the answer already names. It is still an error's text on a route in the site list.
- Fix: keep the two strings the handler expects (`connection timed out`, `websocket error`) and answer `unreachable` for any other. At `:544` answer `connection failure` alone.

#### 25. On the relay path the handler's own timeouts now read `unexpected` (should fix)

`src/api/dlist-curation/update.js:92-98`, `:285`, `:290`

- `withTimeout` rejects with `new Error('connection timed out')` or `new Error('no answer within <n>ms')`. The library rejects with `new Error('publish timed out')`. Since round 1 every Error answers `reasonOf`, which gives `unexpected` for all three. Checked with each.
- ADR curated-dlist-update/0006 §4 reports a reason for each place. A relay that did not answer in time is the common case, and the caller can no longer tell it from a fault.
- Fix: have `withTimeout` reject with an error `reasonOf` reads as `timed out`, or with the handler's fixed string. Add a case. Add the change to the story's "Changes a caller can see".

#### 26. A frame's path and function slot are unbounded, and the path keeps control characters (should fix)

`src/lib/answer-failure.js:130-135`

- Finding 9 bounded `path`. The frames go to the same line with no bound. Checked: an assigned stack that agrees with the head logs an escape character and a bell character in a frame's path, and a path of 5,000 characters gives a line of 5,085.
- The function slot takes words with spaces at any length.
- A message line shaped like a frame still gets through in two cases, both checked: the message is cut to its first line after the stack was read, or it is replaced by the tail of one of its lines. What gets through is the slot's words and a path under the checkout.
- Fix: log a frame only when its relative path matches `PRINTABLE_PATH`. Hold the slot to an identifier, with `new` or `async` before it and `[as name]` after it, up to 80 characters. Say in the comment that a message cut after the stack was read can't be told apart.

#### 27. The fallback's cut in `framesOf` is not tested (should fix)

`test/answer-failure.test.js`, the R8 case `the same with the error renamed after it was made`; `src/lib/answer-failure.js:123-126`

- That case renames the error before anything reads its stack. On this Node the stack then starts with the new name, so the first branch runs and the fallback does not. Checked: the stack starts with the new name when renamed first, and with the old one when the stack was read first.
- Three mutations of the fallback survive: the first match where the last is meant (C20), the message's first line where its last is meant (C21), the match without its line end (C22). C21 would log the message's frame-shaped line.
- Fix: read `e.stack` before renaming. Add a message whose last line occurs twice.

#### 28. Nothing pins what the two wrappers reject with, or what the refreshes answer (should fix)

`src/api/trustedList/index.js:82-106`, `src/api/dlist-curation/update.js:245-262`, `src/api/trustedList/refreshPinnedTags.js:249` and `:388`

- The import's error no longer holds the marker, which is the fix. It also means R6 can't see `err.message` put back after it: `runOnePin` and `runOneNotePin` answering `err.message` again both pass (A4, A5).
- The wrappers can change with no test failing: stderr back in the import's message (A3) or the scan's (A8), stderr attached as a field (C10), `spawnargs` dropped so the reason reads `unexpected` (C7, C8), the timeout not marked (C9). A refresh that logs nothing passes too (C40).
- Fix: unit cases for `publishToStrfry` and the list update's scan with a child that writes a marker to stderr. Each checks the message, checks that no field of the error holds the marker, and checks that `reasonOf` gives `exit <n>`, `timed out` or `killed by <signal>`. Add a case for each refresh with a publish that throws an Error holding a marker.

#### 29. R1's reader accepts lookups it should refuse (should fix)

`test/failure-answers-scan.test.js:262-322`

- The table's body is refused only for a backtick or a `+`. A double-quoted string that `LABEL` refuses passes the scan (C24; the walk catches it, because the helper throws). A value read from the request passes both suites (C25).
- The key is not checked for request input. `KIND_LABELS[req.query.kind][0]` passes both suites (D2). An unknown key then throws inside the callback, outside any handler, which is finding 1's failure again.
- A call through a dot is skipped, so `helpers.logFailure(<template>, e)` is not read (C26). No file calls it that way today.
- Fix: accept a table only when its body holds keys, single-quoted strings, brackets and commas. Accept a key only when it is one identifier. Read dotted calls and renamed imports.

#### 30. The walk drops what a request logs after it has answered (should fix)

`test/helpers/failureWalkChild.js:333-337`

- A request's `output` is taken when its answer arrives. A later line goes to the request's store, which nothing reads again, and never to `unscoped`.
- A converted handler that logs `error.message` 300 ms after answering passes the walk and the handler suite (C28). So does a route on the may-time-out list that logs a child's message after the walk gave up on it (D1).
- This is AC-7's gap. It was there before round 1; R5's list now leans on it.
- Fix: take every request's output once, after the last request and a short wait. Or keep late lines in their own field and have AC-7 read it.

#### 31. The may-time-out list's reasons are not checked (should fix)

`test/failure-answers-walk.test.js:96-99`, `:187-194`

- Both entries are true today: each request ends at the walk's limit with no child process started.
- The test does not hold them to that. A listed route that starts a failing child passes (D3). A listed route that answers in time passes (D4). The writes-fail run is not checked for requests that ran out of time.
- A listed route's answer is never judged. Both files are on `known.json` with one site each, so story 20 owns them; the list's comment should say so.
- Fix: for a listed route, assert that it started no child process and that it did run out of time in some walk. Apply the check to the writes-fail run.

#### 32. The ceiling may sit above the list (should fix)

`test/failure-answers-scan.test.js:215-230`

- R10 asserts `listed <= CEILING.sites`. Its control adds a new file, so it passes on the file count alone. If a later story fixes sites and keeps every file listed, the site ceiling has slack and new sites fit under it.
- Raising the ceiling in the same commit passes (C38), which a reviewer has to catch. Moving a site from one listed file to another passes (C39); only a comparison with the merge base's list closes that.
- Fix: assert that the list equals the ceiling, in sites and in files, so each fix lowers both in its own commit.

#### 33. The case for round 1's mutation 47 does not kill it (should fix)

`test/host-state-reads.test.js`, "given a snapshot it cannot parse"

- The parser's message quotes ten characters of the snapshot, fewer than the marker has. The dashboard logging `error.message` again passes (B15). The fixes section says 47 has a case.
- Fix: make the read throw an Error that holds the marker, as the cases beside it do.

#### 34. Three loose ends in `REASON` (note)

- `killed by SIG[A-Z0-9]+` has no length limit. A signal of 300 capital letters gives a reason of 313 characters. Bound it, for example `{1,12}`.
- `REASON` without its `^` passes both suites (C13). So does `exit 0` (C15). One case for each would pin them.
- The inner checks in `childReason` and the `CypherShellError` name check change no output while the outer check stands (A13, A14, A15, C23). That is sound as a second guard.

#### 35. Mutations 32, 56 and 67 (note)

- 32 is equivalent. `logFailure` runs the same check before it logs or answers anything (B9).
- 56 is not. With the library's decoder back in the profile publish, the thrown error quotes the stored key. No test fails because the one catch on that path answers through the helper (B13). A source check like the scripts' would kill it.
- 67 is not. With the thrown message back in the stand-in child's error, the emitted error quotes the refused argument: checked with a null byte in an argument. No test fails because today's listeners drop the error or pass it to the helper (B19). A unit case on `startChild` would kill it.

#### 36. Text that lags the code (note)

- Test plan: the table says two R9 cases; there are three.
- Review, fixes item 22: mutation 47 has no case that kills it (finding 33).
- ADR 0008 Decision 3: the table still gives a `CypherShellError` its own reason without the `REASON` check, and the helper's line still adds `path` without the printable test. An amendment could record both.
- Story: "Changes a caller can see" lacks finding 25.
- The counts are right. `known.json` holds 287 sites in 137 files, the scan finds the same, and the ceiling matches. Nineteen routes were added to the site list and eight are in the writes-fail run.

#### 37. Paths with no test (note)

- `src/api/neo4j/neo4jStatus.js:74-78`: the catch can't run, so its sentence is untested with or without its reason (A33, C36). Remove the catch or give it a case.
- `structuredEventsAnalyzer.js:54`: the pid passed without `String()` passes R12 (C35). Node would refuse a number there and every task would read as stopped. R12 could check the analyzer's answer.
- The walk does not check that a stream reached its last event: a client that ends at the first data passes (C32).

#### 38. Two smaller things (note)

- `test/helpers/failureWalkChild.js:348-353`: the last-chunk test runs over the whole buffer on every data event, and an answer whose data ends with a line holding only `0` would end early. No route answers that way today.
- `src/api/normalize/helpers.js:54` and `src/api/normalize/index.js:119` each have their own `publishToStrfry`, which wraps the child's message in a plain Error. The signed-in route that uses one answers through the helper, so nothing leaks; its reason reads `unexpected`. This is the shape round 1 fixed in the trusted-list copy. It belongs to stories 20 and 21.

### Mutation pass, round 2

102 mutations, one at a time, in scratch copies of the tree made with `git archive`. The checkout was not edited. Each ran against the suites named and was reverted. A is a revert of a round 1 fix, whole or in part. B is a round 1 survivor run again, with its old number. C and D are new. The suite names are short: af is `answer-failure`, scan is `failure-answers-scan`, walk is `failure-answers-walk`, hand is `failure-answers-handlers`, host is `host-state-reads`, cdu is `curated-dlist-update-publish`, mp is `dlist-curation-merge-preserve`, hdr is `dlist-curation-header-endpoint`, ntl is `note-trusted-list`, duty is `assistant-duty-menu-publish`.

| # | Mutation | File:line | Suites | Result |
|---|---|---|---|---|
| A1 | finding 1 reverted: the kind0 label holds a comma again | `src/api/export/profiles/queries/kind0.js:54` | scan, walk | killed (scan, walk) |
| A2 | finding 2 reverted: the local import rejects with stderr in a plain Error, and both refreshes answer err.message | `src/api/trustedList/index.js:100`, `refreshPinnedTags.js:249,388` | walk | killed (walk) |
| A3 | finding 2, half: only the import keeps stderr in its message (a plain Error); the refreshes still answer a reason | `src/api/trustedList/index.js:104` | walk, hand, cdu | SURVIVED |
| A4 | finding 2, half: runOnePin answers err.message again (the import keeps its fixed message) | `src/api/trustedList/refreshPinnedTags.js:249` | walk | SURVIVED |
| A5 | finding 2, half: runOneNotePin answers err.message again | `src/api/trustedList/refreshPinnedTags.js:388` | walk | SURVIVED |
| A6 | finding 3 reverted: normalizeError answers the message of an Error it does not recognise, and the import keeps stderr | `src/api/dlist-curation/update.js:74` | walk, cdu | killed (walk, cdu) |
| A7 | finding 3, half: normalizeError alone reverted (wrappers keep their fixed messages) | `src/api/dlist-curation/update.js:74` | walk, cdu, mp | killed (cdu) |
| A8 | finding 3, half: the list update scan puts stderr back in its message | `src/api/dlist-curation/update.js:255` | walk, cdu, mp | SURVIVED |
| A9 | finding 4 reverted: privkeyBytesOf hands a stored nsec to the library bare | `src/api/assistant/identificationTaggings.js:100` | hand | killed (hand) |
| A10 | finding 5: the recently-active read never answers on failure (round 1 mutation 70) | `src/api/content/queries/recentlyActivePubkeys.js:24` | walk | killed (walk) |
| A11 | finding 5: the walk client no longer ends a chunked answer at its last chunk | `test/helpers/failureWalkChild.js:352` | walk | killed (walk) |
| A12 | finding 7 reverted: reasonOf no longer checks its answer against REASON | `src/lib/answer-failure.js:92` | af, hand | killed (af) |
| A13 | finding 7: childReason takes any non-zero status again (round 1 fix line) | `src/lib/answer-failure.js:72` | af | SURVIVED |
| A14 | finding 7: childReason takes any string as a signal (round 1 mutation 8) | `src/lib/answer-failure.js:74` | af | SURVIVED |
| A15 | finding 7: any error with a string reason has it read (round 1 mutation 12) | `src/lib/answer-failure.js:99` | af | SURVIVED |
| A16 | finding 8 reverted: a stack that holds neither the head nor the last line keeps all its lines | `src/lib/answer-failure.js:125` | af | killed (af) |
| A17 | finding 8: the head test is startsWith(head) again, without the line end | `src/lib/answer-failure.js:120` | af | killed (af) |
| A18 | finding 8: framesOf keeps the message part of the stack (round 1 mutation 17) | `src/lib/answer-failure.js:121` | af | killed (af) |
| A19 | finding 8: frames from outside the checkout are kept (round 1 mutation 19) | `src/lib/answer-failure.js:133` | af | killed (af) |
| A20 | finding 8: frames under node_modules are kept | `src/lib/answer-failure.js:133` | af | killed (af) |
| A21 | finding 8: frame limit 8 -> 80 (round 1 mutation 20) | `src/lib/answer-failure.js:41` | af | killed (af) |
| A22 | finding 8: the function slot is not checked (round 1 mutation 21) | `src/lib/answer-failure.js:134` | af | killed (af) |
| A23 | finding 9 reverted: the path is logged unless it holds a line break | `src/lib/answer-failure.js:47` | af | killed (af) |
| A24 | finding 9: syscall and path logged for child failures too (round 1 mutation 23) | `src/lib/answer-failure.js:152` | af | SURVIVED |
| A25 | finding 9: safeWord takes any text up to 600 characters (round 1 mutation 25) | `src/lib/answer-failure.js:141` | af | killed (af) |
| A26 | finding 10: a new site with a new list entry of 1 | `src/api/feed/feedReadPath.js:273`, `known.json` | scan | killed (scan) |
| A27 | finding 11 reverted: owner-scores decodes a stored nsec with the library | `src/api/owner-scores/index.js:35` | hand | killed (hand) |
| A28 | finding 11 reverted: publish_nip85_30382.js decodes with the library | `src/algos/nip85/publish_nip85_30382.js:43` | hand | killed (hand) |
| A29 | finding 11 reverted: brainstorm-publish-kind30382.js decodes with the library | `src/algos/nip85/brainstorm-publish-kind30382.js:132` | hand | killed (hand) |
| A30 | finding 12 reverted: the analyzer runs ps through a shell | `src/api/taskDashboard/structuredEventsAnalyzer.js:54` | host | killed (host) |
| A31 | finding 13 reverted: the kind 10040 publish logs its script output | `src/api/export/nip85/commands/publish-signed-kind10040.js:138` | hand | killed (hand) |
| A32 | finding 13: the success branch answers details: stdout (round 1 mutation 62) | `src/api/export/nip85/commands/publish-signed-kind10040.js:145` | hand | killed (hand) |
| A33 | finding 14 reverted: the Neo4j status answers error.message | `src/api/neo4j/neo4jStatus.js:76` | walk, hand, scan | SURVIVED |
| A34 | finding 16 reverted: a strfry status label is a template | `src/api/strfry/strfryStatus.js:75` | scan | killed (scan) |
| A35 | finding 16 reverted: a Neo4j status label is a template | `src/api/neo4j/neo4jStatus.js:187` | scan | killed (scan) |
| A36 | finding 17 reverted: a spread error is not a use | `test/helpers/failureAnswersScan.js:223` | scan | SURVIVED |
| A37 | finding 17 reverted: a .stderr or .stdout property read is not flagged | `test/helpers/failureAnswersScan.js:263` | scan | killed (scan) |
| A38 | finding 19: the scrub replaces message only beside a status of exactly "error" (round 1 mutation 45) | `src/api/taskDashboard/getTaskDashboardState.js:100` | host | killed (host) |
| B1 | label length limit 61 -> 601 (round 1 mutation 3) | `src/lib/answer-failure.js:39` | af | killed (af) |
| B2 | ENOBUFS no longer "output too large" (5) | `src/lib/answer-failure.js:69` | af | killed (af) |
| B3 | child EACCES/EPERM line removed (9) | `src/lib/answer-failure.js:75` | af | killed (af) |
| B4 | Neo4j CredentialsExpired no longer "sign-in refused" (10) | `src/lib/answer-failure.js:81` | af | killed (af) |
| B5 | Neo4j SessionExpired no longer "Neo4j unreachable" (11) | `src/lib/answer-failure.js:82` | af | killed (af) |
| B6 | the cause branch removed (16) | `src/lib/answer-failure.js:105` | af | killed (af) |
| B7 | answerFailure ignores headersSent (28) | `src/lib/answer-failure.js:169` | af | killed (af) |
| B8 | answerOutput lets the body overwrite output (31) | `src/lib/answer-failure.js:180` | af | killed (af) |
| B9 | answerFailure no longer checks the label itself (32; called equivalent) | `src/lib/answer-failure.js:167` | af, scan, host | SURVIVED |
| B10 | a Brainstorm script no longer needs an absolute path (35) | `src/lib/process-label.js:29` | host | killed (host) |
| B11 | python3 removed from the interpreters (36) | `src/lib/process-label.js:17` | host | killed (host) |
| B12 | the stored-key decoder no longer checks the length (55) | `src/lib/stored-key.js:25` | af, hand | killed (af) |
| B13 | the profile publish decodes the stored key with the library again (56; called equivalent) | `src/api/assistant/index.js:243` | hand, walk | SURVIVED |
| B14 | the orphaned read outer catch answers error.message (41) | `src/api/task-watchdog/queries/orphaned-processes.js:209` | host | killed (host) |
| B15 | the dashboard logs the snapshot error message (47) | `src/api/taskDashboard/getTaskDashboardState.js:59` | host | SURVIVED |
| B16 | the dashboard outer catch answers error.message (48) | `src/api/taskDashboard/getTaskDashboardState.js:80` | host | killed (host) |
| B17 | the gatherer logs the customer-data error message (51) | `src/manage/taskQueue/systemStateGatherer.js:137` | host | killed (host) |
| B18 | the profile search stream error event carries err.message (66) | `src/api/search/profiles/index.js:758` | hand, walk | killed (hand) |
| B19 | the start-child stand-in error carries the thrown message (67; called equivalent) | `src/lib/start-child.js:27` | walk, hand | SURVIVED |
| B20 | customerManager kind 10040 status returns error.message (76) | `src/utils/customerManager.js:2560` | hand | killed (hand) |
| C1 | the relay-refusal pattern takes any text | `src/api/dlist-curation/update.js:80` | cdu, walk | SURVIVED |
| C2 | the relay-refusal pattern has no length limit | `src/api/dlist-curation/update.js:80` | cdu | SURVIVED |
| C3 | the relay-refusal pattern allows line breaks | `src/api/dlist-curation/update.js:80` | cdu | SURVIVED |
| C4 | relayError keeps a refusal-shaped message of an Error that has a reason too | `src/api/dlist-curation/update.js:88` | cdu | SURVIVED |
| C5 | relayError never keeps a refusal | `src/api/dlist-curation/update.js:88` | cdu | killed (cdu) |
| C6 | the local write goes through relayError too (a refusal-shaped local message is kept) | `src/api/dlist-curation/update.js:533` | cdu, walk | SURVIVED |
| C7 | the list update scan failure is no longer read as a child failure (no spawnargs) | `src/api/dlist-curation/update.js:247` | cdu, mp, walk | SURVIVED |
| C8 | the local import failure is no longer read as a child failure (no spawnargs) | `src/api/trustedList/index.js:84` | walk, hand, hdr | SURVIVED |
| C9 | the local import timeout is not marked killed | `src/api/trustedList/index.js:93` | walk, hand, ntl | SURVIVED |
| C10 | the local import still collects stderr and attaches it to the error as a field | `src/api/trustedList/index.js:97` | walk, hand | SURVIVED |
| C11 | REASON takes any text after "exit " | `src/lib/answer-failure.js:45` | af | killed (af) |
| C12 | REASON takes any text after "killed by " | `src/lib/answer-failure.js:45` | af | killed (af) |
| C13 | REASON is not anchored at its start | `src/lib/answer-failure.js:45` | af, hand | SURVIVED |
| C14 | REASON is not anchored at its end | `src/lib/answer-failure.js:45` | af | killed (af) |
| C15 | REASON allows exit 0 and leading zeros | `src/lib/answer-failure.js:45` | af | SURVIVED |
| C16 | a path that is not printable is left out without "path (not shown)" | `src/lib/answer-failure.js:154` | af | killed (af) |
| C17 | the printable path may be 2000 characters | `src/lib/answer-failure.js:47` | af | killed (af) |
| C18 | the printable path may be 250 characters | `src/lib/answer-failure.js:47` | af | SURVIVED |
| C19 | the printable path may hold a space | `src/lib/answer-failure.js:47` | af | SURVIVED |
| C20 | framesOf fallback takes the first match of the last line, not the last | `src/lib/answer-failure.js:124` | af | SURVIVED |
| C21 | framesOf fallback cuts at the message's first line | `src/lib/answer-failure.js:123` | af | SURVIVED |
| C22 | framesOf fallback matches the last line without its line end | `src/lib/answer-failure.js:124` | af | SURVIVED |
| C23 | an integer status below zero gives "exit -n" from childReason | `src/lib/answer-failure.js:72` | af | SURVIVED |
| C24 | a lookup label table holds a double-quoted string LABEL refuses | `src/api/strfry/strfryStatus.js:58` | scan, walk | killed (walk) |
| C25 | a lookup label table holds a value read from the request | `src/api/strfry/strfryStatus.js:58` | scan, walk | SURVIVED |
| C26 | a label is a template, given through a dotted call | `src/api/export/profiles/queries/kind0.js:54` | scan, walk | SURVIVED |
| C27 | a lookup is keyed by request input (an unknown key gives no label, and the helper throws) | `src/api/strfry/strfryStatus.js:75` | scan, walk | killed (scan) |
| C28 | a converted handler logs the error's message a moment after it answers | `src/api/strfry/queries/scanCount.js:23` | walk, hand | SURVIVED |
| C29 | a route on the may-time-out list starts a child and logs its error after the walk gave up on it | `src/api/export/nip85/queries/get-30382-count-externally.js` | walk | killed (walk) |
| C30 | the curation header answers err.message for a failed local publish | `src/api/dlist-curation/index.js:294` | walk, hdr | killed (hdr) |
| C31 | the Duty Menu publish answers err.message for a failed local write | `src/api/assistant/dutyMenuPublish.js:132` | walk, duty | killed (walk, duty) |
| C32 | the walk client ends a chunked answer at the first data it gets | `test/helpers/failureWalkChild.js:352` | walk | SURVIVED |
| C33 | the stand-in answers every strfry scan with the whole pool (the filter is not read) | `test/helpers/failingChildProcess.js:79` | walk | killed (walk) |
| C34 | the kind 10040 publish answers the script output when success is unclear | `src/api/export/nip85/commands/publish-signed-kind10040.js:150` | hand, walk | killed (hand) |
| C35 | the analyzer passes the pid without String() | `src/api/taskDashboard/structuredEventsAnalyzer.js:54` | host | SURVIVED |
| C36 | the Neo4j status sentence drops its reason | `src/api/neo4j/neo4jStatus.js:76` | walk, hand | SURVIVED |
| C37 | the scan flags a spread only for the first error binding (uses() no longer sees `...name`) | `test/helpers/failureAnswersScan.js:202` | scan | killed (scan) |
| C38 | the ceiling is raised by one site (a new site with a new entry then passes) | `test/failure-answers-scan.test.js:215`, `feedReadPath.js`, `known.json` | scan | SURVIVED |
| C39 | a site is fixed in one listed file and a new one added in another listed file (both entries changed to match; the totals stay at the ceiling) | `known.json`, `admin/index.js:187`, `algos/config/commands/graperank.js` | scan | SURVIVED |
| C40 | runOnePin answers a fixed sentence without logging the failure | `src/api/trustedList/refreshPinnedTags.js:249` | walk, ntl | SURVIVED |
| D1 | a route on the may-time-out list starts a failing child and logs its message after the walk gave up on the request | `src/api/export/nip85/queries/get-30382-count-externally.js:36` | walk | SURVIVED |
| D2 | a lookup is keyed by a request value alone (LABELS[req.query.kind][0]) | `src/api/strfry/strfryStatus.js:75` | scan, walk | SURVIVED |
| D3 | a route on the may-time-out list starts a failing child and says nothing | `src/api/export/nip85/queries/get-30382-count-externally.js:36` | walk | SURVIVED |
| D4 | the may-time-out list gains a route that answers in time (a stale entry) | `test/failure-answers-walk.test.js:96` | walk | SURVIVED |

Totals: 102 mutations, 58 killed, 44 survived.

By group: A (reverts) 38, 28 killed. B (round 1's survivors) 20, 16 killed. C and D (new) 44, 14 killed.

C29 was killed by its own throw in the `invalid` walk; D1 is the same mutation without the throw, and it survives. No walk or handler run timed out for load: each kill names a test that matches its mutation.

### Checked and found sound

- Round 1's four must-fix findings: each fix is in the code, and its whole revert fails a test that names it.
- The writes-fail run: all eight routes read what they need and reach a failing write. Their answers hold a fixed sentence with `exit 1`. The stand-in's filter is read (C33).
- The stand-in's `events` rule: it matches ids, kinds, authors, tags and limit, and answers a count for `--count`. It is enough for these fixtures.
- The two wrappers: the import and the list update's scan reject with a fixed message, read stderr only to drain it, and have fields that `reasonOf` reads as `exit <n>`, `timed out` or `killed by <signal>`.
- `reasonOf`: every answer passes `REASON`. A free-text reason, a status that is not a whole number above 0, a reason with a line break and an exit code of 2^40 each give `unexpected`. `REASON` has no flags, so its `$` is the end of the text.
- The path pattern: a space, a line break, a line separator, a backslash and 201 characters are each refused; 200 characters pass.
- The labels: every label in `src/` is a quoted string or one of the two lookups, and every string in both tables matches `LABEL`. Both lookups are keyed by a fixed array.
- The may-time-out list: both entries are true in every walk checked.
- The chunked ending: without it the stream route runs out of time and R5 fails (A11).
- The key decoders: all five Assistant publishes reach the stored key in the AC-5 runs, the self-Map included.
- The other suites the test plan names pass in the scratch copy with the counts it gives: `one-helper-runs-cypher-shell` 105, `admin-action-sweep` 9, `task-process-reads-owner` 6, `assistant-publish-relays` 39, `assistant-self-map-publish` 96, `negentropy-sync-presets` 95, and the seven suites round 1 adjusted. `harness-lint` needs a git checkout and was not run here.
- AC-11: the diff touches none of the five protected paths.
- The machine: `git status --short` is empty after the pass, and `~/.tapestry/lmdb` does not exist.

## Fixes, round 2

Failing tests first, then the fixes, in two commits on the same branch, after a rebase onto `origin/staging`. Each line
names the test that covers the finding.

Round 1's partials:

- 8. Closed by findings 26 and 27.
- 10. Closed by finding 32.
- 14. `R37 the Neo4j status, with no credentials …` reaches the catch: with the password unset the read takes its early
  answer, and a service check that throws rejects into it. The catch stays; its answer goes through `logFailure`.
- 22. Mutation 47 is finding 33; mutations 56 and 67 are finding 35.

New findings:

23. The list update answers a relay's refusal as `relay refused (<word>)`, the NIP-01 prefix word from a closed list,
    and drops the relay's text. This applies Decision 1 to a relay's refusal and keeps ADR curated-dlist-update/0006's
    per-place reason as the prefix word. The story records it under "Where the code differs" and "Changes a caller can
    see"; ADR 0008 has no amendment for it. The R23 cases cover a long tail, an escape character, markup, a line break,
    an unknown prefix, no prefix, an Error with a code and the local write; H12 of `curated-dlist-update-publish`
    checks the handler's answer.
24. A bare string answers `timed out`, a refusal's word or `unreachable`; a fulfilled connection failure answers
    `connection failure`. Anything else that is not an Error answers a reason from `reasonOf`. R24.
25. `withTimeout` rejects with its own `TimedOut` error, which answers `timed out`; so do the library's two timeout
    texts. R25, and the story's "Changes a caller can see".
26. A frame is logged only when its relative path matches `PRINTABLE_PATH` and its function slot is an identifier
    (with `new` or `async` before it and `[as name]` after it, at most 80 characters). The comment says a message cut
    after its stack was read can't be told apart. R26.
27. The R8 rename case reads the stack before renaming, and two R27 cases add a last line that occurs twice and a last
    line that appears in a frame's path. C20, C21 and C22 each fail a test.
28. Both wrappers reject with a fixed message when the program can't start, as well as on an exit, a signal and their
    own timeout. `runOnePin` takes its lookup, its aggregation and its publish as optional deps, as `runOneNotePin`
    does. R28 covers both wrappers (six failures and a child that never ends) and both refreshes (the answer, and a
    `[failure]` line logged).
29. R1's reader reads double-quoted labels, dotted calls and renamed imports, takes a lookup keyed only by one
    identifier, and takes a table only when its body holds keys, single-quoted strings, brackets, braces and commas.
    R29.
30. The walk waits a second after its last request, then takes each request's whole output and child processes. A late
    control logs a failed child's message 300 ms after answering, and R30 checks the walk keeps it with its request.
31. R31 checks that each may-time-out route starts no child process and runs out of time in some walk, and that no
    request in the writes-fail run runs out of time. The list's comment says story 20 owns the two answers.
32. R10 asserts that the list equals the ceiling, in sites and in files, and its control lowers and raises a listed
    file's entry as well as adding a new file.
33. R33 makes the snapshot read throw an Error holding the marker. Logging `error.message` there fails it.
34. `killed by` takes a signal name of at most 12 characters after `SIG`. R34 pins the start anchor, `exit 0`, leading
    zeros and the bound.
35. R35 runs `startChild` with an argument Node refuses and checks the emitted error and the log. A source check holds
    the profile publish to `decodeStoredKey`. Mutation 32 stays equivalent.
36. The test plan gives three R9 cases and lists round 2's tests. The story's "Changes a caller can see" names the
    relay timeouts. The ADR 0008 Decision 3 table is unchanged: bringing it in line with the round 1 helper would change
    what the decision says (a `CypherShellError`'s reason only when it is on the list, a path only when printable), so
    it is left for the decider.
37. The Neo4j status catch has a case (round 1's 14 above). R12 checks that a task whose process is alive reads as
    running; the stand-in now refuses an argument that is not a string, as Node does, so the pid passed without
    `String()` fails it. R37 in the walk fails a chunked answer that ends before its last chunk and a stream with no
    event.
38. The walk reads a chunked answer chunk by chunk, so a line of `0` in the data does not end it. The two
    `src/api/normalize/` copies of `publishToStrfry` are in the story's hand-off list for stories 20 and 21.
