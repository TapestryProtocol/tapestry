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
