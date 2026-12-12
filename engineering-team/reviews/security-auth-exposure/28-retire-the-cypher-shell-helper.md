# Review of Story 28, retiring the cypher-shell helper

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff 2682b8714..1f4b09070`: commits `42dc0a8a1` (story and test plan), `458a13794` (tests) and
`1f4b09070` (the change). `2682b8714` is staging after story 27 merged.
**Story:** `engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with amendments to
ADR 0007 and ADR 0008
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The helper is gone, and nothing at runtime needs it. My own search (below) found no require of
`src/lib/cypher-shell.js` or `test/helpers/cypherShellStandIn.js`, and no read of `CSI_SCENARIO`, in `src/`, `bin/`,
`lib/`, `setup/`, `scripts/`, `deploy/`, `docker/`, `systemd/`, `package.json` or `test/`, outside the strings the
scans hold as controls. Every relative require under `src/`, `bin/` and `lib/` resolves, and `src/firmware/install.js`
loads. `reasonFor` reads a carried reason from a `FixedFailure` only. Story 13's scan stays whole, with an empty
allow-list, and it is what catches a `require('./cypher-shell')` from `src/lib/` (the gap review 27's nit 3 named).
The stand-in keeps everything the suites of stories 25 and 26 use, and those suites still test what they tested,
apart from the record mode. The label decision is right, and the two amendments say true things.

The one should-fix is in the new suite's AC-6 search: it leaves out all of `test/` (792 tracked files, 8 of which name a
retired term), and its exclusion list is not pinned, which is the gap story 27's review asked to close and story 27's
suite did close with `PINNED_EXCLUSIONS`. None of the findings changes code under `src/`, and none blocks the merge.

63 mutations: 49 killed, 14 survived. 8 of the survivors are equivalent or a limit the plan names; 6 are findings
(should-fix 1, nits 1 to 3).

## Quality gates

- [x] Gate on `1f4b09070`, run by the author and read back with `npm run -s gate:status -- --label story28`: run
  `20261211T214331Z-57592-8790`, 11869 passed, 3 failed, 670 skipped, 625 of 625 suites. The three failures are
  `router-stream-limit-on-connect`, which fails the same way on unchanged staging on macOS (BSD `sed`).
- [x] The suites the story names, run alone on a detached worktree of `1f4b09070` with `node_modules` linked, unmutated:
      `cypher-shell-helper-retired` 12, `one-helper-runs-cypher-shell` 9, `answer-failure` 55,
      `customer-graperank-on-the-driver` 36, `delete-all-relationships-on-the-driver` 29, `count-routes-on-the-driver`
      28, `event-sync-on-the-driver` 31, `instance-status-reads-on-the-driver` 26, `scripts-nothing-runs-are-gone` 8,
      `failure-answers-scan` 31, `failure-answers-handlers` 35, `failure-answers-walk` 21,
      `no-password-on-a-shell-command-line` 88 passed, none failed. On the base, `one-helper-runs-cypher-shell` passes
      28 and `answer-failure` 55; the story removes the helper's 19 tests from story 13's suite.
- [x] The "before" claim: on `458a13794` (tests, no change) the new suite gives 1 passed and 11 failed. AC-4 passes there,
      as it should: the label and the registry's scripts are unchanged by the story.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] AC-8: `git diff --name-only 2682b8714..1f4b09070` names nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [ ] The design commit touches the story and plan only, and the tests commit `test/registry.js` and the new suite only.
      The change commit edits the new suite (49 lines) and the story's AC-6 (nit 3).
- [x] Mutations: 63, one at a time on the worktree, each reverted with `git checkout`, `git reset` and `git clean`
      before the next. The worktree was removed after; the author's worktree was not touched.

## Acceptance criteria

| AC | Met by the change | A test fails when it breaks |
|---|---|---|
| AC-1 the helper and old stand-in gone | yes; neither is on disk or in `git ls-files` | yes (H1 to H3, C9, C10); a require built from parts passes (H9, a named limit) |
| AC-2 the scan stays, with no exception | yes; `ALLOWED_TO_NAME` is an empty `Set` | yes (S1 to S5, H4, H6, H7, H10) |
| AC-3 the reason comes from the error's kind | yes | yes (A1 to A6) |
| AC-4 the label stays while a script runs the program | yes; 24 of 58 registry tasks, 55 tracked `.sh` files | yes (L1, L2, L4) |
| AC-5 the later suites stand | yes; counts above | yes for the cypher behaviours (C1 to C5) and the record mode (T1, T2, T4, T5); an `old` flag not first in the destructuring passes (nit 1) |
| AC-6 the records say so | yes | yes for the amendments and a living doc outside `test/` (R1 to R4, R6, R8); a doc under `test/` passes (should-fix 1) |
| AC-7 gate as it was | to be read from the author's gate run | |
| AC-8 protected paths | yes | checked by hand (R9) |

## The search for a caller

- **Requires.** `git grep` over the whole tree for `lib/cypher-shell`, `cypherShellStandIn`, `CSI_SCENARIO`, `CSI_FILE`,
  `csiCalls`, `runCypherShell` and `CypherShellError`. Outside the history records the hits are the epic's line 42 (it
  says retired), and in `test/` the eight suites that name the helper to check it is gone or hold it in a control
  string. `package.json`, `setup/`, `scripts/`, `deploy/`, `docker/` and `systemd/` name neither file;
  `deploy/RUNBOOK.md`, `deploy/launcher/test/integration.sh` and `setup/neo4jConstraintsAndIndexes.sh` name the
  `cypher-shell` program, which the story keeps.
- **Resolution.** A script that tried `require.resolve` on every relative `require('…')` literal under `src/`, `bin/`
  and `lib/` found 0 that fail. Under `test/` the only unresolved ones are strings inside test controls.
- **Loading.** `node -e` requiring `src/firmware/install.js`, `src/api/neo4j/eventSync.js`,
  `src/lib/answer-failure.js` and `src/lib/process-label.js` loads all four. `install.js` takes `executeCypher` from
  `eventSync.js`, which story 22 moved to the driver.
- **What raises `CypherShellError`.** No file under `src/` names it, so the only error of that name now is one built by
  hand, and `reasonFor` gives it `unexpected` unless its code maps to a reason.

## The changed suites

- **Story 13's suite** keeps the sweep, the comment stripper, the password checks, the wider argv rule and the controls,
  and the "no site left" test. It now exports `{ run, sweep, sourceFiles, codeLines, ALLOWED_TO_NAME }` and fails if
  the scan ever reads `src/lib/cypher-shell.js`. `HELPER_REQUIRE` still strips `require('…lib/cypher-shell')` from a
  line before matching; with the helper gone that only means such a require is caught by the "no site left" test and
  the new AC-1 (H5) instead of by AC-7. A require of `./cypher-shell` from `src/lib/` is caught by AC-7 (H7).
- **Stories 25 and 26** run the same cases on the same stand-ins and compare with the same fixtures, which stay. Their
  AC-1 used to filter on the stand-in's `cypher` flag or the call's text; now on the text alone. The old flag was set
  from the same text (`basename(file) === 'cypher-shell'` or `\bcypher-shell\b` in the command), so the check is the
  same. A start the scans cannot see (a name built from parts) is still caught by the child's recorded calls (T9).
  Dropping the stand-in preload (T6, T7) or reading the old env var (C8) fails the suites' own tests.
- **The three driver suites** build `SHELL_HELPER` with `path.join`. Their `loaded.shell` checks are vacuous now that the
  file cannot exist (T11); the new AC-1 is what fails if it comes back.
- **`answer-failure`** builds `CypherShellError`-named errors by hand and checks both directions: a listed reason gives
  `unexpected` on that name and stays on a `FixedFailure`. R7 and R34 keep the free-text and suffix cases, now on
  `FixedFailure`.

## The stand-in trim (AC-5)

Gone: `isCypher`, the `cypher` flag on calls and rules, the `count\n0\n` default, the `NEO4J_ADDRESS` and `NEO4J_URI`
refusal, and the fixed `cypher-shell: not found` text. The env var is `CHILD_PROCESS_SCENARIO`. What stays is used by
the two suites: the rules, the `exit` failure kind, the call record, `rerootFs` and the pinned clock.

Two things stay that nothing uses (nit 2): the failure kinds `missing`, `silent`, `timeout`, `signal` and `maxbuffer`,
which only story 13's helper tests set, and the copy of each call's `env` in the record, which only those tests read.
They are general `child_process` behaviour, so keeping them is defensible, but the story's own edit to `missing` (the
not-found text now names the command's first word) has no test (C6).

## The label

`processLabel` labels processes for the watchdog's orphan report and the task queue's snapshot. 24 of the 58 tasks in
`src/manage/taskQueue/taskRegistry.json` name a `script_relative_path` ending in `.sh` whose code lines start
`cypher-shell` (`reconcileRecent`, `calculateOwnerHops`, `calculateOwnerPageRank`, `neo4jStabilityMonitor` and 20
more), and 55 tracked shell scripts start it in all. The program still runs under the task queue, so the label stays.
AC-4 ties the label to that fact: it fails when no registry script starts the program (L4).

## The amendments

- **ADR 0007.** Decision 1 is the rule that no other JavaScript starts `cypher-shell`; Decisions 2 to 5 describe the
  helper's environment, the no-shell rule, `CypherShellError` and the responses to it. The amendment's claims hold:
  the helper is deleted, nothing required it, story 13's scan allows no file, and 24 registry tasks run scripts that
  start the program.
- **ADR 0008.** The first row of Decision 3's reason table is "the reason a `CypherShellError` already has". The
  amendment says it no longer applies, and that only a `FixedFailure`'s reason is read. That is what `reasonFor` does.
  The `FixedFailure` rule itself came from ADR 0010 Decision 7, which said it added rows to this table without editing
  it; the amendment could cite ADR 0010 there (nit 3).
- **The epic.** Story 13's entry now says the helper was retired in story 28. Its sentence mixes tenses ("ran it:
  credentials go to it"), which nit 3 covers.

## Public-repository check

No person's name, no board or proposal id and no em dash in the 580 added lines (searched for the team's names, ids of
the board's form and the em dash character). The code and test comments name the story as `story 28` or
`security-auth-exposure #28`. The three commits' author is the repository's usual noreply address, and their messages
hold no name or board id.

## Findings

### Must fix

None.

### Should fix

1. **The AC-6 search leaves out all of `test/`, and its exclusions are not pinned (mutations R7, N1, N2).**
   `test/cypher-shell-helper-retired.test.js:304-307` excludes `test/` with the reason "the tests that name the retired
   files to check they are gone". Eight tracked files under `test/` do that; the prefix covers 792. A note added at
   `test/helpers/README-cypher.md` telling the reader to use `cypherShellStandIn.js` and `runCypherShell` passes (R7).
   Nothing pins the list either: widening `docs/loom/` to `docs/` (N1) or adding `src/` (N2) passes. Story 27's review
   asked for the same fix, and its suite now checks `EXCLUDED` against `PINNED_EXCLUSIONS`
   (`test/scripts-nothing-runs-are-gone.test.js:58-80`, `:195-199`). Fix: replace `test/` with the eight files by name
   (`test/count-routes-on-the-driver.test.js`, `test/customer-graperank-on-the-driver.test.js`,
   `test/delete-all-relationships-on-the-driver.test.js`, `test/event-sync-on-the-driver.test.js`,
   `test/instance-status-reads-on-the-driver.test.js`, `test/one-helper-runs-cypher-shell.test.js`,
   `test/scripts-nothing-runs-are-gone.test.js` and `test/answer-failure.test.js`; a PCRE `git grep` finds no other
   file under `test/` but the suite itself), give each entry a reason, and assert that the list equals a pinned copy and that every entry exists, as story 27's suite does.
   On this tree the suite still passes with that list.

### Nits

1. **AC-5's old-mode pattern needs `old` first in the destructuring (mutation T3).**
   `test/cypher-shell-helper-retired.test.js:281` looks for `old: true` or `{ old = false`. Putting
   `old = false` back into `runCase`'s options after `extraRules` in `test/delete-all-relationships-on-the-driver.test.js`,
   with the old `if (!old) { … preload.push('-r', SD_FILE); }` branch, passes. Fix: match `\bold\s*=\s*false\b`
   anywhere in a parameter list, or `\bif\s*\(\s*!?\s*old\b`.
2. **The stand-in keeps branches no suite runs (mutations C6, C11).** `test/helpers/childProcessStandIn.js:72-93` has
   five failure kinds besides `exit`, and `:104` copies each call's `env` into the record; only story 13's removed
   helper tests used them. Changing the new not-found text to a fixed string (C6) or dropping the `env` copy (C11)
   passes every suite. Fix: drop them, or add a small unit test of the kinds to the new suite's AC-5, so the story's
   edit to `missing` is tested.
3. **Records and process.** (a) The change commit rewrote the new suite's require search (it flagged the control
   strings of stories 13 and 27 through story 13's `codeLines`, which was not exported at `458a13794`) and dropped the
   check that the epic lists story 28, with the story's AC-6 and table changed to match. The epic's numbered list holds
   stories up to 18 and none of 22 to 27, so the new wording is right; the story's "Test evidence" should say that the
   suite and AC-6 changed after the tests commit, and why. (b) ADR 0008's amendment could name ADR 0010 Decision 7 as
   the source of the `FixedFailure` row. (c) The epic's line 42 reads "ran it: credentials go to it"; "went" matches
   the past tense of the rest.

### Harness friction

1. The author's gate was running in their worktree, so the review ran on a detached worktree of `1f4b09070`. Unlike
   story 27's copy, a worktree has its own index, so a file a mutation adds can be staged and is then in
   `git ls-files` (H3, H4, C10, R7 used that).
2. The branch name holds the board's task id, which a public pull request shows as its head ref (stories 24 to 27's
   reviews noted the same).

## Mutation table

63 mutations, one at a time. The suites run for each group are named in its heading. **Killed: 49. Survived: 14, 8
equivalent or a named limit and 6 findings.** Where a mutation is killed, the first failing test is named.

The helper and its requires (new suite, story 13's, story 27's; `event-sync-on-the-driver` for H5, H9, H10)

| # | Mutation | Result |
|---|---|---|
| H1 | `src/lib/cypher-shell.js` restored from the base and tracked | killed, AC-1; story 13's AC-7 |
| H2 | the helper restored on disk only | killed, AC-1; story 13's AC-7 |
| H3 | the helper in git's index, not on disk | killed, AC-1 |
| H4 | the helper's text restored as `src/lib/shell-runner.js` | killed, AC-2; story 13's AC-7 |
| H5 | `eventSync.js` gains `function legacy() { return require('../../lib/cypher-shell'); }` | killed, AC-1; story 13's site check; story 27's AC-4 |
| H6 | `process-label.js` gains `require.resolve(path.join(__dirname, 'cypher-shell.js'))` | killed, AC-2; story 13's AC-7 |
| H7 | `answer-failure.js` gains `require('./cypher-shell')` in a function | killed, AC-2; story 13's AC-7 |
| H8 | `bin/install.js` gains `const HELPER = '../src/lib/cypher-shell'` and `require(HELPER)` | killed, AC-1; story 13's AC-7 |
| H9 | a require of a path joined from `'cypher' + '-shell'` | survived, a limit story 13's plan names |
| H10 | `eventSync.js` gains `execFileSync('cypher-shell', [c])` | killed, AC-2; story 13's AC-7 |

`answer-failure.js` (new suite, `answer-failure`, the three failure-answers suites)

| # | Mutation | Result |
|---|---|---|
| A1 | `reasonFor` reads `CypherShellError` again | killed, AC-3 scan; `answer-failure` AC-1 |
| A2 | the same, the name written `'Cypher' + 'ShellError'` | killed, AC-3 unit; `answer-failure` AC-1 |
| A3 | `reasonFor` reads any name ending `ShellError` | killed, AC-3 unit; `answer-failure` AC-1 |
| A4 | the header comment names `CypherShellError` again | killed, AC-3 scan |
| A5 | the `FixedFailure` line removed | killed, AC-3 unit; `answer-failure` AC-1 |
| A6 | any error with a string `reason` keeps it | killed, AC-3 unit; `answer-failure` AC-1 |

Story 13's scan (new suite, story 13's)

| # | Mutation | Result |
|---|---|---|
| S1 | `ALLOWED_TO_NAME` holds `src/lib/cypher-shell.js` | killed, AC-2; story 13's AC-7 |
| S2 | `ALLOWED_LINES` allows every line at the helper's path | killed, AC-2 control; story 13's AC-7 control |
| S3 | `process-label.js`'s second allowed line becomes `/.*/` | killed, AC-2 control; story 13's planted start |
| S4 | the export is a fresh empty `Set` while the real one allows the helper | killed, AC-2 control; story 13's AC-7 control |
| S5 | `STARTS` skips any line holding `require` | killed, AC-2 control; story 13's spellings control |
| S6 | story 13's fixture lists a site | killed, story 13's site check |

The label (new suite, story 13's, `kill-timeout-orphans-by-default`)

| # | Mutation | Result |
|---|---|---|
| L1 | `processLabel` loses the `cypher-shell` line | killed, AC-4 |
| L2 | `LABELS` loses `cypher-shell` | killed, AC-4 |
| L3 | AC-4's registry assertion made always true | survived, equivalent: a test that weakens itself; nothing else holds the fact |
| L4 | every `script_relative_path` key renamed in the registry | killed, AC-4 |

The stand-in (new suite, stories 25 and 26)

| # | Mutation | Result |
|---|---|---|
| C1 | `call.cypher` set again | killed, AC-5 |
| C2 | the `count\n0\n` default back for `cypher-shell` calls | killed, AC-5 |
| C3 | the address refusal back | killed, AC-5 |
| C4 | the fixed `cypher-shell: not found` text back | killed, AC-5 |
| C5 | `execFileSync` of a file named `['cypher', 'shell'].join('-')` answers `count\n0\n` | killed, AC-5 (the `count\n0` pattern) |
| C6 | the not-found text becomes a fixed `sh: not found` | **survived, finding** (nit 2) |
| C7 | calls are not recorded | killed, AC-5 unit; story 25's AC-4 |
| C8 | the preload reads `CSI_SCENARIO` | killed by stories 25 and 26 (AC-2 in each) |
| C9 | the stand-in moved back to `cypherShellStandIn.js`, both suites pointed at it | killed, AC-1 |
| C10 | a tracked copy at the old name | killed, AC-1 |
| C11 | the record keeps no `env` | **survived, finding** (nit 2) |

The later suites (new suite, stories 25, 26 and 13; T11 `event-sync-on-the-driver`)

| # | Mutation | Result |
|---|---|---|
| T1 | `--record-before` back in story 25's suite | killed, AC-5 |
| T2 | `--record-before` back in story 26's suite | killed, AC-5 |
| T3 | `old = false` back in story 26's `runCase`, after `extraRules`, with its preload branch | **survived, finding** (nit 1) |
| T4 | `STORY13_FIXTURE` back in story 25's suite | killed, AC-5 |
| T5 | `CSI_SCENARIO` set beside the new var in story 26's suite | killed, AC-5 |
| T6 | story 25's suite drops the stand-in preload | killed, story 25's AC-2 |
| T7 | story 26's suite drops the stand-in preload | killed, story 26's AC-2 |
| T8 | story 25's AC-1 filter looks for `cypher-shellX` | survived, a limit: a weakened test is caught by no other test; T10 shows the scans cover a literal start |
| T9 | `deleteAllRelationships.js` runs `['cypher', 'shell'].join('-')` through `execSync` | killed, story 26's AC-1 |
| T10 | `initializeScorecards.js` runs `cypher-shell` through `execSync` | killed, AC-2; story 25's AC-1; story 13's AC-7 |
| T11 | `event-sync-on-the-driver`'s `SHELL_HELPER` names a missing file | survived, equivalent: the check is vacuous with the file deleted, and AC-1 holds the fact |

Records and docs (new suite, story 27's)

| # | Mutation | Result |
|---|---|---|
| R1 | ADR 0007's amendment removed | killed, AC-6 |
| R2 | ADR 0008's amendment removed | killed, AC-6 |
| R3 | ADR 0008's amendment no longer names the story's file | killed, AC-6 |
| R4 | `docs/DEVELOPMENT.md` says queries run through `src/lib/cypher-shell.js` | killed, AC-6 |
| R5 | the same line, holding the word "removed" about something else | survived, a limit the plan names (a line with `gone`, `deleted`, `retired` or `removed` passes) |
| R6 | `engineering-team/workflows/4-implementation.md` says to use `runCypherShell` | killed, AC-6 |
| R7 | a tracked `test/helpers/README-cypher.md` says to use `cypherShellStandIn.js` | **survived, finding** (should-fix 1) |
| R8 | the epic says the helper "now runs" the program | killed, AC-6 |
| R9 | `src/firmware/install.js` gains a comment | survived, by design: AC-8 is checked by hand |

The new suite

| # | Mutation | Result |
|---|---|---|
| N1 | `docs/loom/` widened to `docs/` in `NOT_LIVING` | **survived, finding** (should-fix 1) |
| N2 | `src/` added to `NOT_LIVING` | **survived, finding** (should-fix 1) |
| N3 | the constant-holder check turned off | killed, AC-1 control |
| N4 | the helper pattern loses its `(?![\w-])` | killed, AC-1 control |
| N5 | AC-4's start pattern reads comment lines too | survived, equivalent while 24 tasks have code lines that start the program |
| N6 | the address-refusal behaviour dropped from AC-5's list | killed, AC-5 control |
| N7 | the require search reads comments and strings | killed, AC-1 (the controls in stories 13 and 27) |
| N8 | the AC-1 require search skips `test/` | survived, a limit: no floor pins the scope, and no test file requires a retired file today; H5 and C9 show it finds one in `src/` and a moved stand-in |

## For the product owner

1. **The JavaScript side is done.** No JavaScript under `src/`, `lib/` or `bin/` can start `cypher-shell` without failing
   story 13's scan. 55 shell scripts still start it, 24 of them through the task registry; they are the follow-up story
   13 named, outside this epic, so the label in `process-label.js` stays until they move.
2. **An instance updated in place keeps a stale copy.** A server updated by copying the tree over the old one would keep
   `src/lib/cypher-shell.js`, which nothing requires. Container images are built from the tree and drop it.
3. **`CypherShellError` in old logs.** A log line written before this change may name the error. Nothing reads those
   names back, so this needs no action.

## On PASS

- [ ] The story's `**Status:**` flip to `Done` is left to the coordinator: by brief, this commit holds the review file
      alone.
- [ ] Completion detection: the story belongs to no book yet, so there is none to offer.
