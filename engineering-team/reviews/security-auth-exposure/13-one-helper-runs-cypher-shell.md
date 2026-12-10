# Review of Story 13, one helper runs `cypher-shell`

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` on the story's branch as it stood at review, before the fixes: 28 files.
**Story:** `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md` (Accepted 2026-12-10)
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The change does what the story says: I found no path by which a credential, the command line or stderr reaches an argument list, an error object, a response or a log line. Two findings must be fixed before merge. Finding 1 stops the eight scripts' `cypher-shell` calls from starting on an instance set up the usual way. Finding 2 leaves 605 lines of `src/` outside the scan that AC-7 relies on. Both fixes are small and local. Findings 3 to 5 are test gaps I would close in the same pass.

## Quality gates (run by the reviewer)

- [x] `node test/one-helper-runs-cypher-shell.test.js`: **90 passed, 0 failed**, on a `git archive` copy of HEAD.
- [x] The helper against a real child process. The suite replaces `child_process`, so I put a stand-in program named `cypher-shell` on `PATH` and called both forms of the real helper. Results are under "The helper against a real process".
- [x] Mutations: 103 on the copy. 70 killed, 33 survived. The list is at the end.
- [ ] Full `npm test`: not run. A full run on this machine is for the coordinating session.
- [ ] A real Neo4j or the container: not run, by brief. The coordinating session appends the live check.
- [x] AC-9: the three-dot diff touches nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## 1. Paths a secret could take

None is open. What I checked:

- **The error the helper builds.** `failure()` reads `code`, `status`, `signal` and `killed` from Node's error and reads stderr against two fixed patterns. It copies none of them. `CypherShellError` has four own properties (`label`, `reason`, `exitCode`, `signal`) and no `cause`. Against a real process that wrote the password and the query to stderr and to stdout before exiting 3, the error's message, stack, `util.inspect` output (hidden properties included) and JSON held none of it, in both forms.
- **The label.** It is checked against `^[a-z0-9][a-z0-9 -]{0,60}$` before anything runs, and all 36 call sites pass a string literal.
- **Every handler's catch.** The eight handlers that answer an error for a failed query answer a fixed sentence. `eventSync.js` and `neo4j-constraints.js` answer `error.message` only for an error that is not a `CypherShellError`, and those messages are the handlers' own ("Missing uuid parameter", "password not configured"). The log lines print the error object, whose text is the fixed message and a stack.
- **The importers of `executeCypher`.** `src/api/io.js`, `src/api/normalize/index.js`, `src/api/concept/pullClassThread.js` and `src/firmware/install.js` (read only, not changed) all pass on the message of the error `executeCypher` throws, which is `cypher-shell failed (event import): <reason>`.
- **The scripts.** Each logs `error.message`. Mutations that put a credential into a log line or a response were killed (S02, S03, S19, S31).
- **The child's environment.** The helper copies `process.env` and adds the three variables to the copy. `cypher-shell` does not print its environment. The parent's environment is unchanged after a call, which I checked by hand; the suite does not check it (finding 4).
- **stderr.** Both forms capture the child's stderr and drop it. Before the change the eight sync scripts let `cypher-shell`'s stderr through to their own stderr, so their logs lose that text. ADR 0007 accepts the loss. The suite would not notice if the sync form let stderr through again (finding 5).

## 2. Behaviour kept

- **Query text.** I read every query at the 36 sites for `$`, double quotes, backslashes and backticks. Apart from the five calls in `processReconciliationQueue.js`, which the story covers, none holds a character the shell would have changed inside double quotes. The single quotes in `neo4j-constraints.js` and `initializeScorecards.js` came through the shell unchanged before, and multi-line queries kept their newlines. The fixture comparison agrees.
- **The event read.** `runCypher` in `eventSync.js` used to pipe its query through the shell's `echo`. The image is Ubuntu, where `/bin/sh` is dash and its `echo` rewrites backslash escapes. So a value that `esc()` had escaped could reach Neo4j with its escaping changed. The query now arrives as written. This is a correction on a read handler, and it deserves one test with a uuid that holds a backslash (finding 7).
- **Format, stdin, files.** `--format plain` is kept where it was, and S10, S23, S30 and S35 were killed. `executeCypher` sends the same stdin text. The `2>/dev/null` and the `echo |` in `runCypher` were the only shell features in use besides the one redirect to a file, which `outFile` replaces.
- **Sync and async.** Each site keeps its form. Promise sites keep `exec`'s default buffer and no timeout. The sync sites keep theirs.
- **Timeouts and buffer limits.** I read all eight and they match the old values (15 s, 30 s, 30 s, 300 s twice; 1 MB, 500 MB twice, 10 MB). The suite does not pin any of them (finding 3).
- **The status handler in `src/api/status/queries/neo4j.js`.** The failure answer `{ success: false, status, error }` has the shape of the normal answer. `public/pages/overview.html` reads `data.status.running`, `data.status.userCount` and `data.status.relationships.*`, all present, so the page renders and no longer waits for ever. It shows zero counts and ignores `error`. That is acceptable, and a follow-up could show the message.

## 3. Which server is reached

- **Handlers (18 sites).** The old commands gave no `-a`, so `cypher-shell` used `NEO4J_ADDRESS` or `NEO4J_URI` from the server's own environment, or its default `neo4j://localhost:7687`. The helper sets no address for these sites and the child inherits the same environment, so the server reached is the same. `getNeo4jConnection()` returns a `uri` that these handlers ignored before and ignore now.
- **Scripts (18 sites).** The old commands passed `-a "<uri>"`. The helper sets `NEO4J_ADDRESS` to the same value. That is where finding 1 comes from.

## The helper against a real process

A stand-in program named `cypher-shell`, first on `PATH`, called through the real `child_process` in both forms:

| Case | Promise form | Sync form |
|---|---|---|
| success, query as argument | arguments `--format plain RETURN 1`; user, password and address in the environment | same |
| exit 3, password and query written to stderr and stdout | `exit 3`, nothing copied | same |
| stderr "unauthorized due to authentication failure" | `sign-in refused` | same |
| timeout 300 ms on a 5 s run | `timed out` | same |
| 300 kB of output, `maxBuffer` 1000 | `output too large` | same |
| killed by SIGKILL | `killed by SIGKILL` | same |
| program not on `PATH` | `not installed` | same |
| statements on stdin | arrived whole | arrived whole |
| `outFile` with `--file` | not offered | file written, `''` returned |
| a query holding `"`, `$b`, a backslash and a backtick | n/a | one argument, unchanged |
| parent has `NEO4J_URI`, call gives an address | child has **both** `NEO4J_ADDRESS` and `NEO4J_URI` | same |

## Findings

### Must fix before merge

1. **`src/lib/cypher-shell.js:81-84` (high): a script that gives an address hands `cypher-shell` both `NEO4J_ADDRESS` and `NEO4J_URI`, and `cypher-shell` 5.26 refuses to start with both.**
   The helper spreads `process.env` into the child's environment and then adds `NEO4J_ADDRESS`. All 18 script sites pass an address. Six of the eight scripts read it from `process.env.NEO4J_URI`, and the other two are started by wrappers that `source` the conf. The conf has `export NEO4J_URI=...` (`bin/install.js`, `config/brainstorm.conf.template`), and `neo4jMaintenance.sh`, `logNeo4jMetrics.sh`, `runFullReconciliation.sh` and `personalizedGrapeRank.sh` all source it before they start `node`. So in the shipped setup the child gets both variables.
   `cypher-shell`'s argument parser (`CliArgHelper.addressFromEnvironment`, read at the `release/5.26.0` tag of the public Neo4j source) throws "Specify one or none of environment variables NEO4J_ADDRESS and NEO4J_URI" when both are set. It only reads them when `-a` is absent, which is why the old `-a "<uri>"` commands worked in the same environment.
   The effect: every `cypher-shell` call in the eight scripts would report `exit 1`. That takes down the customer GrapeRank steps (`initializeScorecards.js`, `updateNeo4jWithApoc.js`), the metrics log, maintenance, the reconcile queue and the two delete scripts. No credential is involved. The handlers are not affected, because they set no address.
   The suite cannot see this. Its stand-in does not model `cypher-shell`'s parser, and the story's by-hand check ran with only the three variables set. I could not run a real `cypher-shell` here, so the live check should confirm it (see "For the live check").
   **Fix:** in `optionsOf`, when the call gives an address, remove the inherited one: `if (address) { delete env.NEO4J_URI; env.NEO4J_ADDRESS = String(address); }`. Leave the no-address path as it is, so the handlers keep today's behaviour. Add a helper test, in both forms, that sets `NEO4J_URI` in the parent and asserts the child's environment holds `NEO4J_ADDRESS` and no `NEO4J_URI`. The script runs already set `NEO4J_URI`, so assert the same on their recorded calls. Amend ADR 0007 Decision 2 ("on top of the parent's environment") and the helper's header comment to say so. Mutation H36 is this fix; it passes all 90 tests, which shows the suite pins neither behaviour today.

2. **`test/one-helper-runs-cypher-shell.test.js`, `codeLines()` (high for AC-7): the scan does not see 605 lines of real code in three files.**
   `codeLines` blanks everything between `/*` and the next `*/` with one regular expression. It treats a `/*` inside a string as the start of a comment. Today that hides 416 lines of `src/api/index.js` (from the route string `'/api/settings/*'`), 144 lines of `src/middleware/routeAccess.js` and 45 lines of `src/api/assistant/avatar.js`. I added an old-style line, a template string with `cypher-shell -u neo4j -p ${pw}`, at line 400 of `src/api/index.js`: the suite still reported 90 passed (mutation W15). The same hole lets two strings holding `/*` and `*/` hide any call on purpose (W07).
   **Fix:** stop stripping block comments by regular expression. Drop only lines whose trimmed text starts with `//`, `/*` or `*`, and scan every other line. A real comment line that names `cypher-shell` in the middle of code is rare enough to allow by hand. Add W15 and W07 as control cases beside the three spellings the scan already tests, and add an assertion that the scan saw a known late line of `src/api/index.js`.

### Should fix

3. **Timeouts and buffer limits are not pinned (medium).** Dropping `timeout` or `maxBuffer` in the helper (H45, H46) or at a call site (S11, S12, S13, S24, S25, S28) passes the suite. The 500 MB limit on the two score reads matters most: without it they fail at 1 MB on any real instance. The stand-in already records `options.timeout` and `options.maxBuffer` for each call. **Fix:** assert them per site against a small table in the test, and add them to what the fixture comparison covers.

4. **What each site puts in the child's environment is not pinned (medium).** AC-1 is tested on the helper with a connection the test supplies. No test checks what a call site passes. Dropping the address at a script site (S26, S29) or the password (S32) passes. So does writing the credentials into the parent's `process.env` (H32), which would leave the password in the server's own environment for every later child process, and so does starting the child with an empty environment (H33). **Fix:** for each site's recorded call, assert `NEO4J_USERNAME`, `NEO4J_PASSWORD` and, for the scripts, `NEO4J_ADDRESS`. After a helper call, assert that `process.env` has no `NEO4J_PASSWORD` or `NEO4J_USERNAME` it did not have before, and that the child's environment has `PATH`.

5. **The helper is never run against a real child process (medium).** Every helper test goes through the stand-in, so the suite checks the helper against the author's model of Node's errors. The model matched Node in every case I ran by hand, which is good. Three things only a real process can show still pass when broken: the sync form letting the child's stderr through to the parent (H24, H25), `outFile` being ignored (H47, H49), and the empty child environment (H33). The suite already builds a recording program named `cypher-shell` on a temp `PATH` for the fixture. **Fix:** add a short real-process block that uses it: one success, one non-zero exit that writes a marker to stderr (assert the marker reaches neither the error nor the parent's stderr), one missing program, one `outFile`.

### Low

6. **The scan's limits should be written down, and two are cheap to close.** It misses a program name built from parts (W06), a `-p<secret>` joined into one argument in the one file allowed to name the program (W11), another program given a password argument (W08) and a shell script given one (W13). AC-7 only promises the `cypher-shell` pattern, so these are limits of the scan. **Fix:** list them in the test plan's "The scan's limits". For W11, apply the "starts `cypher-shell`" check to `orphaned-processes.js` too and allow its two known lines by content. Consider a second, wider rule that flags any line that both calls `exec`, `execSync`, `execFile`, `execFileSync` or `spawn` and names a variable matching `password|secret|nsec`; it would also have caught `bin/update.js`, which then needs an allow entry until its follow-up.

7. **Smaller test gaps.**
   - S18: on the four status handlers whose answer has no error field, the failure test compares the body's shape and not its values, so `constraints.status` changing from `error` to `missing` passes. Pin the values that mark a failure.
   - S20, S21: when a handler never answers, the suite run alone prints one FAIL and then exits 0 with no summary, because `instanceStatus()` waits with no timer and the process drains. The gate runner reports a suite that ends without a result as a failure, so `npm test` is safe. Give `instanceStatus()` the same timeout `callHandler` has, or set `process.exitCode = 1` at the start and clear it after the summary.
   - S15: nothing pins that `runCypher` flattens its query to one line. Add a multi-line query case, and the backslash case from section 2.
   - S38: the source check for the page query in `createReconciliationQueue.js` does not look for `format: 'plain'`.
   - H28: the label test tries one bad label. Add an upper-case one and one over 61 characters.

8. **Timing of the write-up in a public repository (process, no code change).** The wording is plain and I found no person's name, hosted name, board id or local path in the files. How much detail the write-up carries before the change is deployed everywhere is the owner's call.

9. **Documents to bring in line.** ADR 0007 is still Proposed and the story's boxes are unticked; both wait on the owner and on the live check. After finding 1, the ADR's Decision 2 and the story's "The fix" need the sentence about `NEO4J_URI`. The story's AC-8 note should say the by-hand check ran with only the three variables set. The branch is one merge behind `staging`.

### Not findings

- H18, H50 and S04 survive because they are equivalent: a missing program falls through to the same reason, argument order does not matter to `cypher-shell`, and the default connection reads the same conf values.
- Labels repeat across files (`count blacklist`, `reconcile event id`). They are fixed strings, which is all the rule asks.
- The error for a program that exists but cannot be run (`EACCES`) is reported as `not installed`. It stays inside the closed list.

## For the live check

1. Finding 1, before and after its fix: in the container, with the conf sourced so `NEO4J_URI` is exported, run `neo4jMaintenance.sh` or `logNeo4jMetrics.sh` and read its log. Before the fix I expect each query to report `cypher-shell failed (...): exit 1`. Then run `NEO4J_ADDRESS=x NEO4J_URI=x cypher-shell "RETURN 1;"` by hand to see the refusal text.
2. AC-8 as the story has it: Neo4j up, each touched route answers as before; Neo4j stopped, the answers and the log are searched for the scratch credentials; a slow query's process shows no credential among its arguments.
3. The status handler in `src/api/status/queries/neo4j.js` with Neo4j stopped: an answer at once, in the normal shape.
4. The firmware installer reaches `executeCypher` on a throwaway instance and still installs.

## Mutations

103 mutations on a `git archive` copy of HEAD, one at a time, each judged by the suite's exit status. 70 killed, 33 survived. Three survivors are equivalent (H18, H50, S04) and one is the fix for finding 1 (H36).

**Helper (50): 38 killed, 12 survived.**

- Killed: H01 `-p <password>` in the arguments; H02 `-u`; H03 `-a`; H04 `shell: true`; H05 `--password=<value>`; H06 stderr kept on the error; H07, H08 `cause` set (promise, sync); H09 Node's message in the reason; H10 stderr text in the reason; H11, H12 Node's error passed on raw; H13 `cmd` copied; H14 `spawnargs` copied; H15 Node's message in the timeout reason; H16 timeout mapping removed; H17 buffer mapping removed; H19 sign-in pattern disabled; H20 unreachable pattern disabled; H21 a signal reported as an exit; H22 the helper logs Node's error; H23 the helper logs stderr; H26 label pattern accepts anything; H27 label check dropped; H29, H30, H31 password, user, address left out of the environment; H34 default connection read from `process.env`; H35 address put in `NEO4J_URI`; H37 `--format` dropped; H38 `--param` dropped; H39 `--param` value quoted; H40 `--file` dropped; H41 query trimmed; H42 stdin never ended; H43 input not written (promise); H44 input not passed (sync); H48 stdout trimmed.
- Survived: H18 `ENOENT` mapping removed (equivalent); H24, H25 sync stderr inherited by the parent; H28 label allows upper case; H32 credentials written into the parent's `process.env`; H33 child environment not inherited; H36 inherited `NEO4J_URI` removed when an address is given; H45 timeout not passed; H46 `maxBuffer` not passed; H47 `outFile` ignored; H49 stdout returned with `outFile`; H50 query placed before the flags (equivalent).

**Call sites (38): 23 killed, 15 survived.**

- Killed: S01 influence count answers the error's own message; S02 hops count logs a credential; S03 blacklist count answers a credential; S05 Neo4j status gives no answer on failure; S06 it answers `success: true`; S07 it answers without `status`; S08 constraints answers the error's own message; S09 `eventSync` answers the error's own message for every error; S10 `runCypher` drops `--format plain`; S14 `executeCypher` drops its last newline; S16 `runCypher` sends the query as an argument; S17 list status gives no answer on failure (the process ends on the unhandled rejection); S19 `neo4jStatus` logs a credential; S22 event check answers 200 on failure; S23, S30, S35 a script site drops `--format plain`; S27 the APOC file passed as a query; S31 metrics logs a credential; S33 `--param` dropped at the call; S34, S37 a call put back on `execSync` with `-p`; S36 `outFile` dropped.
- Survived: S04 whitelist preview drops its connection (equivalent); S11, S12, S13 `eventSync` timeouts dropped or changed; S15 `runCypher` query not flattened; S18 failed constraints query reports `missing`; S20, S21 a failed count never resolves (one FAIL printed, exit 0, see finding 7); S24 timeout dropped; S25, S28 `maxBuffer` dropped; S26, S29 address dropped from a script's connection; S32 password dropped from a script's connection; S38 page query drops `--format plain`.

**Scan (15): 9 killed, 6 survived.**

- Killed: W01 a new file with the old template; W02 `spawn` with an argument array; W03 a template split across two lines; W04 `--password` in `execFile`; W05 a new file that starts the program with no flags; W09 a `.mjs` file; W10 a full path to the program; W12 `-p` in the file allowed to name the program; W14 a call with a trailing comment.
- Survived: W06 program name built from two strings; W07 strings holding `/*` and `*/` around the call; W08 another program given a password; W11 `-p<secret>` as one argument in the allowed file; W13 a shell script given the password; W15 the old template at line 400 of `src/api/index.js`.

## Live check

Run by the coordinating session on 2026-12-10. The change was booted in the container image against Neo4j, on throwaway containers with scratch credentials.

- With Neo4j running, every touched route answered as before.
- With Neo4j stopped, every answer and the server's log were searched for the scratch credentials, and none held them.
- A script call site, the metrics script, which sources the conf, ran its queries after the fix for finding 1. Before that fix `cypher-shell` refused `NEO4J_ADDRESS` beside `NEO4J_URI`, as finding 1 says.
- The metrics script's final crash on `toLocaleString` is the same on the branch's base. It is not this story's, and is a follow-up.

## Fixes

Made on 2026-12-10, test first where a test applies. The suite now reports 105 passed, 0 failed.

After the fixes the branch was rebuilt as three commits: the tests in `fa38278a3`, the code in `cdc167943`, and the documents in the commit that holds this file.

| Finding | Change | Commit | Test |
|---|---|---|---|
| 1 | When a call gives an address, the helper removes `NEO4J_URI` from the child's environment and sets `NEO4J_ADDRESS`, which replaces any inherited one. With no address, the inherited `NEO4J_URI` or `NEO4J_ADDRESS` is left as it is. The stand-in for `child_process` now refuses a `cypher-shell` call whose environment holds both, as `cypher-shell` 5 does. | `fa38278a3` (tests, failing: 12 cases), `cdc167943` (fix) | `AC-1 an address given replaces the inherited NEO4J_URI and NEO4J_ADDRESS; with none given, the inherited ones are kept`; the per-site environment test; `the helper against a real program: an address given starts cypher-shell even with NEO4J_URI and a stale NEO4J_ADDRESS inherited`, whose program exits 1 with the refusal text when both are set |
| 2 | The scan blanks comments with a small tokenizer that reads strings, templates (with their `${}` code) and regex literals as such. It now reads 98,380 lines of code in 626 files, against 97,465 before, and every line it read before. The gain is in six files: `src/firmware/install.js` (520 lines), `src/api/index.js` (209), `src/middleware/routeAccess.js` (129), `src/api/assistant/avatar.js` (34), `src/api/concept-graph/index.js` (10), `src/api/export/users/queries/proximity.js` (9). | `fa38278a3` | `AC-7 the scan reads code after a string, template or regex literal that holds /* or //` (W07, W15 on a copy of `src/api/index.js`, a regex literal and class, a template holding `//`, nested templates); `AC-7 the scan still passes comments, whole-line, trailing and block`; `AC-7 the scan reads every line of code in src/api/index.js, to its end` |
| 3 | A table in the suite holds each site's `timeout` and `maxBuffer` to the values the code had before the change, checked on every recorded call. | `fa38278a3` | `each site keeps the timeout and buffer limit it had before the change` |
| 4 | Each site's recorded call is checked for `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `PATH` and, for the scripts, `NEO4J_ADDRESS` with no `NEO4J_URI`; the handlers keep the inherited `NEO4J_URI`. The helper is checked to leave `process.env` unchanged and to pass the parent's environment on. | `fa38278a3` | the per-site environment test (`AC-1 each site gives cypher-shell the user and password in its environment`, abridged); `AC-1 the helper writes nothing into the parent's process.env, and the child inherits the parent's environment` |
| 5 | A child Node process runs the real helper, in both forms, against a program named `cypher-shell` first on `PATH`: success, the inherited address, exit 3 with the marker and the password on stderr and stdout, program missing, timeout, output over `maxBuffer`, statements on stdin, and `outFile` (success and failure). The marker must not reach the error or the child Node process's stderr. | `fa38278a3` | the five tests named `the helper against a real program` |
| 6 | The scan catches `-p` joined to its value, `--password=`, a name holding `password`, `secret` or `nsec`, and a start of the program in `orphaned-processes.js` (its two `ps` lines are allowed by their text). A wider rule flags any program given a password-named flag with an interpolated value, a secret's flag as its own argument, or a secret interpolated into an `exec`, `execFile` or `spawn` call; `bin/update.js`'s installer line and a log line that says whether a key is present are allowed by their text. The rest is listed in the story's "The scan's known limits". | `fa38278a3` | `AC-7 the scan catches -p joined to its value, --password, a secret variable, and a cypher-shell start in the file allowed to name it`; `AC-7 the wider rule: no other program is given a password, secret or nsec on its command line` |
| 7 | The four status handlers with no error field are held to their failure values (each count at its starting value, each status query `error`). Each case has a time limit, `instanceStatus()` has the 1.5 s limit the other handlers have, and the suite exits non-zero unless its summary shows no failures. The event read is checked with a uuid holding a newline and a backslash. The reconcile queue's count, page and file calls are checked for `--format plain` and their connection. The label check adds upper case, 62 characters, empty and a newline, and accepts 61. | `fa38278a3`, `cdc167943` | the AC-4 cases for `listStatus.js`, `rankingStatus.js`, `networkStatus.js` and the instance status; `AC-2 the event read sends its query to stdin on one line, with esc()'s backslashes as written`; `AC-3 a label that is not a fixed lower-case string is refused before anything runs` |
| 8 | Left to the owner, as asked. | | |
| 9 | ADR 0007 stays Proposed; Decision 2 now says the helper removes `NEO4J_URI` when it sets an address. The story's "The fix" says the same, its AC-8 note says `cypher-shell` refuses the two variables together, its status is Done and its boxes are ticked. The helper's header comment says how the child's environment is built. | `cdc167943` and the documents commit | |

**Mutations, rerun.** The review's 103 mutations, adapted where the fix moved the lines they change (H31, H35, H36 now puts finding 1 back, H36b removes `NEO4J_URI` when no address is given), plus W15, W16 (the installer given `--password=${pw}`) and eight on the scan (T01 to T08), 113 in all, on a `git archive` copy of the branch. 108 killed, 5 survived:

- H18 and S04: equivalent, as before.
- S32 (`neo4jMaintenance.js` drops the password from its connection): equivalent where it runs. The script reads the password from its own `NEO4J_PASSWORD`, and the child inherits that variable, so `cypher-shell` gets the same password.
- W06 (the program's name built from two strings) and W13 (a shell script given the password through a variable named `pw`): known limits of the scan, listed in the story.

**Gates.** This suite: 105 passed. Stories 9 to 12 (`config-secret-logging`, `config-source-stderr`, `config-parse-leak`, `neo4j-query-public-reads`, `close-unauth-write-surface`) and the suites that load or read the changed files (`b-coverage-audit-and-disposition`, `b-tag-primitive`, `graperank-shared-csv-race`, `community-references-prune-builder`, `community-reference-nostr-relay-stub`, `curated-dlist-update-publish`, `store-the-four-when-a-goal-is-captured-or-updated`, `dlist-curation-header-endpoint`): all pass. `bash scripts/harness-lint.sh`: clean. `node test/operations.test.js`: 2244 passed, 1 failed, 20 skipped; the failure is RG1 in run-from-checkout, which fails on any branch that changes `src/` and is being retired separately. `~/.tapestry/lmdb` does not exist after the runs.
