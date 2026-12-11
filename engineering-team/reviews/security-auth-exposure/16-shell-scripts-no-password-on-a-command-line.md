# Review of Story 16, shell scripts put no password on a command line

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-10
**Diff:** commit `e56b32477` (the change) and the story's share of `3e7c11893` (tests) and `e9540c3a0` (documents), over base `beeaf7dc8`, with story 15's deletion (`d52c2cb09`) in place.
**Story:** `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0009-shell-credentials-through-the-environment.md` (Proposed)
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The 54 scripts are right. I found no script that hands `cypher-shell` a different user, password or address than before, none that runs `cypher-shell` ahead of its export, and no line changed beyond its credentials. The fixes are around the edges. One tracked script the story's read missed still gives the Neo4j password to `docker` as an argument (finding 1), and the sweep accepts that same form, including in the one line of `integration.sh` this story rewrote (finding 2). Both are small. Findings 3 to 6 are gaps in the sweep and the suite that I would close in the same pass. The rest are documents. AC-8 and AC-9 are unticked and stay so for the coordinating session.

## Quality gates (run by the reviewer)

- [x] `node test/no-password-on-a-shell-command-line.test.js`: **86 passed, 0 failed**, on a `git archive` copy of HEAD made into a one-commit repository (the suite needs `git ls-files`).
- [x] The fixture. On a copy of the base, `--collect-before` writes a `before.json` that is byte-for-byte the committed one. The suite on that copy reports 12 passed, 74 failed, as the test plan says.
- [x] The diff, checked by a script of my own and not by the suite (section 1).
- [x] Ten scripts run whole, before and after, against a recording `cypher-shell` (section 1).
- [x] Mutations: 81 on the copy, one at a time, both suites run for each. 62 killed, 19 survived. The table is at the end.
- [x] The suites AC-8 names, except `test/operations/run-from-checkout.test.js`, each exit 0 on the copy: `tapestry-key-paths` (20 passed), `reconciliation-rearchitecture`, `reconciliation-incremental-mode`, `graperank-shared-csv-race`, `tagging-edges-wiring` (87), `verified-muters-read-api`, `verified-reporters-membership-data`. So do story 13's suite (105) and `task-queue-neo4j-resource-class`. `bash scripts/harness-lint.sh` is clean.
- [x] AC-10: `git diff --name-only beeaf7dc8..HEAD` names nothing under the protected paths.
- [ ] Full `npm test` and `npm run gate:status`: not run. AC-8 is the coordinating session's.
- [ ] A real `cypher-shell`, a real Neo4j, the container, Docker: not run, by brief. AC-9 is the coordinating session's.

## 1. The scripts

**Every changed line, compared by script.** For each changed `.sh` file I paired each removed line with the line that replaced it and checked that the new line is the old one with `-u <value>` and `-p <value>` taken out, where the user value is `"$NEO4J_USER"`, `"$NEO4J_USERNAME"` or `neo4j` and the password value is `"$NEO4J_PASSWORD"` (escaped or not). All 53 scripts under `src/` pass with no other difference on any line. The lines that differ in another way are the ones the story names: six in `setup/neo4jConstraintsAndIndexes.sh` (`sudo` gone, three with `NEO4J_PASSWORD=neo4j` in front), seven in the five reconcile scripts (`--neo4jPassword=…` gone), and the one in `deploy/launcher/test/integration.sh`. Each script gains one hunk of a comment and its export, 54 in all, and nothing else.

**The user.** For each script I read the `-u` values off the base and the export off HEAD.

| What `-u` carried on the base | Scripts | The export on HEAD |
|---|---|---|
| `"$NEO4J_USER"` | 49, the setup script among them | `export NEO4J_USERNAME="$NEO4J_USER"` |
| `"$NEO4J_USERNAME"`, set to `neo4j` by the script | `calculateFollowerMuterReporterInputs.sh`, `calculatePersonalizedBlacklist.sh` | `export NEO4J_USERNAME NEO4J_PASSWORD` |
| the literal `neo4j` | `neo4jStabilityMonitor.sh`, `neo4jCrashPatternDetector.sh`, `neo4jPerformanceMonitor.sh` | `export NEO4J_USERNAME=neo4j` |

The three scripts under `src/algos/customers/follows-mutes-reports/` that set `NEO4J_USERNAME="neo4j"` at line 62 and then passed `-u "$NEO4J_USER"` export `"$NEO4J_USER"` at line 72, after that assignment, so the conf's user still wins. With no conf those three passed `-u ""` before and export an empty user now, which is the same.

**The password.** In all eight scripts with a default, the export sits after the block that sets it (`fi`, or the `${NEO4J_PASSWORD:-neo4j}` line in the performance monitor). A bare `export NEO4J_PASSWORD` exports whatever the script settled on, so a conf with plain assignments now works where before only `-p` carried the value.

**The address.** `-a "$NEO4J_URI"` is on the 147 lines that had it and on none of the 18 that did not. No script sets `NEO4J_ADDRESS`.

**Order.** Every export is a top-level statement with no indentation, in no `if` and no function, and it comes before the script's first `cypher-shell` line by position. So no function that runs `cypher-shell` can be defined, let alone called, ahead of it.

**After the export.** No script assigns, unsets or re-declares `NEO4J_USERNAME` or `NEO4J_PASSWORD` after its export. Some source other files later: `structuredLogging.sh`, `launchChildTask.sh`, `reconciliationState.sh`, `/etc/graperank.conf`, `/etc/whitelist.conf`, a blacklist conf and customer preference files. The three that are in the repository assign no `NEO4J_` name, and the conf templates for the rest hold none.

**`ensureRawDataCsv.sh`.** Its export is at lines 42-43, after its own `source /etc/brainstorm.conf` and after the guard against being sourced twice. Five scripts source it (the story says four; `src/algos/updateAllScoresForOwner.sh:136` is the fifth) and none has an export of its own, so its functions depend on this one. The guard variable is not exported, so a child process sources the file afresh.

**The setup script.** `sudo` is gone from the six `cypher-shell` lines and stays on `chown` and `sed`. The fallbacks set `NEO4J_PASSWORD=neo4j` for one command, and the next first attempt gets the stored password again (the suite shows it, and M09 is killed). The `CYPHER_COMMAND` block is the base's text. The script is started by the task queue, by `src/api/neo4j/commands/setupConstraintsAndIndexes.js` and by the installer; none of them relies on `cypher-shell` running as root.

**The performance monitor.** The `bash -c` text at lines 116-121 holds `cypher-shell 'RETURN 1 as test;'` and no expansion of a secret. The exported names reach the inner `cypher-shell` through `timeout` and `bash`.

**Ten scripts run whole.** The suite runs each script's credential section and its `cypher-shell` commands, not the rest. As a separate check I ran ten short scripts from top to bottom, base and HEAD, with the conf path pointed at a temp file and a recording `cypher-shell` first on `PATH`: the nine `src/algos/follows-mutes-reports/calculate…Counts.sh` and `src/algos/reports/updateReportTypes.sh`. With an exporting conf and with a conf of plain assignments, every call got the same user, the same password and the same remaining arguments before and after.

**`NEO4J_USERNAME` in the children.** Nothing in the tree reads it but `src/lib/cypher-shell.js:85`, which sets it for its own child. A monitor that exports `neo4j` and then starts another of the 54 is overridden by that script's own export.

## 2. The reconcile programs, `integration.sh` and the two JavaScript helpers

- **The four Node programs** read `argv.neo4jPassword || process.env.NEO4J_PASSWORD || ''` where the value is used, and the yargs default stays `''`. Only the five reconcile scripts start them, and each exports the password. No program prints its `config` or `argv`.
- **`integration.sh:179`** sets `NEO4J_PASSWORD="$PW"` in front of `docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD "$C" cypher-shell …`. The assignment is in a function body in front of a program, so it lasts for that one `docker` process. The form is correct.
- **`test/helpers/seedStagingShape.js:32-35`** and **`test/operations/lifecycle/shared-keys.test.js:333-334`** pass `'-e', 'NEO4J_USERNAME=neo4j', '-e', 'NEO4J_PASSWORD'` before the container and the value in `env`. The rest of each argument list is unchanged. Both pass `node --check`. I ran neither, since both need Docker.

## 3. The fixture and the sweep

**The fixture matches the base.** Regenerated from the base it is identical to the committed file: 54 scripts, 165 commands, 147 with the conf's user and 18 with `neo4j`, 162 with the stored password and 3 with the setup script's literal `neo4j`. Regenerating it from the changed scripts makes the suite fail (N03), so it can't be refreshed by accident.

**What the stand-in runs can't see.** They run the credential section and the commands. Variables set anywhere else are empty before and after alike. So a line that runs another query variable, loses a redirect, or takes its flags from a variable with a plain name passes (M51, M52, N01). The diff check in section 1 covers this change; nothing covers the next one (finding 5).

**What the sweep misses** is in findings 1 to 4 and in the table.

## 4. The acceptance criteria and the documents

- **AC-1 to AC-7, AC-10 and AC-11** hold as ticked. For AC-1 I also searched every tracked file that is not Markdown or a test for a credential flag beside a `NEO4J_` expansion; the only hits are the three comment lines of finding 8.
- **AC-8 and AC-9** are unticked, and the story's "Test evidence" says who runs them. Leave them.
- The story's status is "In Progress" and the ADR is "Proposed". Both are right until the live check.
- **The three commented-out lines** at `src/algos/reports/updateReportTypes.sh:59-61` are acceptable. A comment runs nothing, and if one is uncommented the suite fails on rule 1 and on the count of 165. Finding 8 asks for a small tidy.

## Findings

### Fix before merge

1. **`scripts/brain-drill.sh:70` gives the Neo4j password to `docker run` as an argument, and the story does not list it (medium).**
   The line is `-e NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}"`. The value is a word of `docker`'s command line on the host. By default it is a scratch password. If the shell that runs the drill has `NEO4J_PASSWORD` set, it is that value. The story's inventory says it comes from a read of every tracked `.sh` file, and part 5 and "Out of scope" list the other secrets left on a command line. This one is in neither.
   **Fix:** use the form this story chose for `docker exec`: put `NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}"` in front of `docker run` and pass `-e NEO4J_PASSWORD` with no value. If the drill can't be run for this story, list the line under "Out of scope" with an allowance in the sweep and an intake entry. Either way finding 2's rule should see it.

2. **The sweep passes a password given to another program as `NAME=value` (medium).** `test/no-password-on-a-shell-command-line.test.js:228-232`.
   - `dockerExecWithEnv` accepts `-e NEO4J_PASSWORD=<anything>`, so `docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD="$PW" "$C" cypher-shell …` in `integration.sh` passes every test (M43). That is the unsafe spelling nearest to the one the story chose, and ADR 0009 Decision 6 exists to rule it out.
   - `env NEO4J_PASSWORD="$X" cypher-shell …` and `sudo NEO4J_PASSWORD="$NEO4J_PASSWORD" cypher-shell …` in a new script pass (P02, P04). The second is ADR 0009's option 2C, rejected because the value is then an argument of `sudo`.
   - `docker run -e NEO4J_AUTH="neo4j/$NEO4J_PASSWORD"` passes (P08).
   **Fix:** (a) at line 230, require the bare name for the password: `NEO4J_PASSWORD` followed by nothing. (b) Add a rule: in any simple command, a word after the program that has the form `NAME=…` and holds an unescaped expansion fails when `NAME` or the expanded variable is secret-named. Leading assignments and the arguments of `export`, `local`, `declare`, `typeset` and `readonly` are not such words. I ran this rule over the tree: it flags `scripts/brain-drill.sh:70` and nothing else. Add M43, P02, P04 and P08 as control cases.

### Should fix

3. **Rule 4 names four interpreters (low to medium).** `test/no-password-on-a-shell-command-line.test.js:164`. `python -c "…$NEO4J_PASSWORD…"` passes because only `python3` is listed (M55). `su neo4j -c "NEO4J_PASSWORD=$NEO4J_PASSWORD cypher-shell …"` passes (P05).
   **Fix:** add `python`, `perl -e`, `ruby -e`, `su -c`, `runuser -c` and `eval` to `INLINE`, and list `ssh host "…"` under the known limits.

4. **A script that starts `cypher-shell` by a path or through another wrapper is not counted as running it (low).** `test/helpers/shellReader.js:219-229,244`. `programOf` steps over assignments, `timeout` and `sudo`, and then wants the word `cypher-shell`. A new script with `/usr/bin/cypher-shell "$Q"` and no export passes rule 6 and the test that the 54 are the scripts that run it (P06). `nohup`, `exec`, `command`, `env` and `xargs` in front do the same. Rule 1 reads lines, so `-u` and `-p` are still caught there.
   **Fix:** compare the basename of the program word, and step over `nohup`, `exec`, `command`, `nice` and `env` (with its `NAME=value` words) as `timeout` is stepped over.

5. **Nothing pins "only the two flags went" for the next edit (low to medium).** The stand-in runs see empty query variables and no redirects, so M51, M52 and N01 survive.
   **Fix:** when the fixture is made, record each command's source text (`commandText`). Add one test: each command's text now equals the recorded text with `-u <value>` and `-p <value>` removed, and for the setup script also without `sudo` and with the fallback's assignment. The fixture has to be regenerated from the base for this, which `--collect-before` on a checkout of `beeaf7dc8` does.

6. **The sign-in test for the four programs does not search their output (low).** `test/no-password-on-a-shell-command-line.test.js:594-598`. A program that prints its config before it connects passes (M41). Only `--help` output is searched.
   **Fix:** assert that `fromEnv.output` and `fromFlag.output` hold no `CORE`.

### Low

7. **The story names a local image** (`…/16-shell-scripts-no-password-on-a-command-line.md:199`) by its local tag. A reader of this repository has no such image and can't tell what it holds.
   **Fix:** say "the image built from the base commit", and keep the tag in the live-check notes if it is wanted.

8. **The commented-out lines keep the old spelling** (`src/algos/reports/updateReportTypes.sh:59-61`). They are safe (section 4). They are also the only three hits left for a search of `-p "$NEO4J_PASSWORD"` in the scripts, and story 15 gave "the next search for `-p` finds it again" as a reason to delete files.
   **Fix:** drop `-u "$NEO4J_USER" -p "$NEO4J_PASSWORD"` from the three comments, or say in the story that they are left on purpose.

9. **One "known limit" is wrong, and the real ones are missing** (`…/16-shell-scripts-no-password-on-a-command-line.md:268`). The story says the sweep does not catch a script that unsets or reassigns the names inside a function. It does (M19, M20). What it does not catch is `read -r NEO4J_PASSWORD < file` and a second conf sourced after the export (N05, N06).
   **Fix:** replace that bullet with the two real cases. Add the other survivors to the list: a `NAME=value` word until finding 2 is fixed, interpreters outside rule 4's list, a program started by its path, and long flags cut short (`--user`, `--pass`), which rule 1 does not match. I could not run `cypher-shell` to see whether it accepts the short forms.

10. **The test plan describes a harness that was not built** (`…test-plan.md:46-76,108-116`). "How AC-3 reaches each script's lines" and "Test infrastructure" speak of a copy of each whole script, stand-ins for `node`, `strfry`, `neo4j` and `sleep`, JSON lines, stub logging, script arguments, and a search of log files. "How the written suite differs" then says none of that was needed. The temp conf's user is `csi-conf-user`, not `neo4j` as line 54 says. The story counts four scripts that source `ensureRawDataCsv.sh`; there are five. Line 106 says 213 files pass `bash -n` with no failure; 213 is the count on the base, where one file fails, and the count after story 15 is 200.
    **Fix:** rewrite the two sections to describe the written suite, and correct the two numbers.

11. **The intake entries are still to be written.** The story queues these "when this story reaches review": the setup script's unreachable fallback, the three places in `docker/entrypoint.sh`, the key line in `setup/create_nostr_identity.sh`, the launcher test scripts' signing secret and `sed` line, the performance monitor's conf path, `bin/update.js`, and a scan of the JavaScript under `test/`, `scripts/` and `deploy/` (N04 shows the gap). `engineering-team/stories/_intake.md` has none of them yet. Add `scripts/brain-drill.sh` if finding 1 is deferred.

### Not findings

- **N09.** A commented-out old line passes. That is what the sweep should do with a comment.
- **M58, M59, N04.** A `cypher-shell -p` line in `docker/supervisord.conf`, in an executable with no `.sh` ending, or in a new JavaScript test helper passes. The story lists all three kinds under its known limits and queues the last.
- **M61, P09.** A secret passed as a plain argument or inside a header passes. The story lists this limit and the two launcher lines of that kind.
- **The setup script without `sudo`.** `cypher-shell` now inherits the script's environment, the exported `NEO4J_URI` included. It is given `-a`, as before, so the address it uses is the same.
- **An empty user with no conf** in the three customer input scripts is the same before and after (section 1).
- **`BIBLE.md:1543`, `OPERATIONS.md:578` and `docs/DEVELOPMENT.md:246`** tell an operator to type `cypher-shell -u neo4j -p <password>`. Markdown is outside this story by its own limits list. It is worth an intake line.

## Public-repository check

- No person's name, board id, hosted name or home-directory path in the story, the ADR, the test plan, the tests, the helpers, the fixture, the scripts' new comments or the five commit messages. Finding 7 is the one local name.
- The exposure is described in one way throughout: a secret on a command line is visible in the host's process list while the command runs. No file names a route, a handler or any other way to read a process list.
- The prose is plain.

## For the live check

1. AC-9 as written. The questions only a real `cypher-shell` answers: that it signs in from `NEO4J_USERNAME` and `NEO4J_PASSWORD` when given `-a` with `NEO4J_URI` also exported (open question 2), and what it does with no password on a terminal (open question 1).
2. One of the three monitors, since they take the literal user and no `-a`.
3. The setup script as the user the task queue runs it as, now that `sudo` is gone: both the first attempt and the `SHOW INDEXES` fallback.
4. One reconcile script far enough to see a Node program sign in with no `--neo4jPassword`.
5. `bash -n` over the tracked scripts with the image's bash. I ran it with bash 3.2 only.
6. The `docker exec -e NEO4J_PASSWORD` form of AC-9 part 4, and `docker run -e NEO4J_PASSWORD` if finding 1 is fixed that way.

## What I could not check

- Anything that needs a real `cypher-shell`, Neo4j or Docker, as listed above. No `cypher-shell` is installed where I ran.
- `test/operations/run-from-checkout.test.js` and the whole registry.
- The two JavaScript helpers' suites and the launcher's integration test.
- The 44 scripts I did not run whole. For those I rely on the line-by-line diff, the read of each credential section and the suite.

## Mutations

81 mutations on a `git archive` copy of HEAD, one at a time, each judged by the exit status of this suite and of story 15's. 62 killed, 19 survived. M01 to M63 change the code this story touched or add what a later change might. N01 to N09 and P01 to P09 follow up on the first round's survivors and probe the sweep with new scripts. "Caught by" gives the criteria of the first failing cases.

Of the 19 survivors: one is no change in behaviour (N09); six are limits the story already lists (M58, M59, M61, N01, N04, P09); twelve are covered by findings 2 to 6 and 9 (M41, M43, M51, M52, M55, N05, N06, P02, P04, P05, P06, P08).

| Id | Mutation | Result | Caught by |
|---|---|---|---|
| M01 | calculateHops.sh:50 gets -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" back | killed | AC-1, AC-3, AC-6 |
| M02 | -p "$NEO4J_PASSWORD" alone back inside a $(…) (calculateHops.sh:77) | killed | AC-1, AC-3, AC-6 |
| M03 | -p"$NEO4J_PASSWORD" joined to its value (calculateFollowerCounts.sh:30) | killed | AC-1, AC-3 |
| M04 | --password="$NEO4J_PASSWORD" (calculateFollowerCounts.sh:36) | killed | AC-1, AC-3, AC-6 |
| M05 | --password "$NEO4J_PASSWORD" on the second line of a \-continued command (calculateHopsFrontier.sh:52) | killed | AC-1, AC-3, AC-6 |
| M06 | sudo back on the setup script's first cypher-shell line | killed | AC-3, AC-4 |
| M07 | setup fallback back to -p neo4j | killed | AC-1, AC-3, AC-4 |
| M08 | setup fallback loses its NEO4J_PASSWORD=neo4j prefix (tries the stored password twice) | killed | AC-3, AC-4 |
| M09 | setup fallback written as export NEO4J_PASSWORD=neo4j on its own line (the default stays for every later line) | killed | AC-2, AC-3, AC-4 |
| M10 | the export moved below the first cypher-shell line (calculateFollowerCounts.sh) | killed | AC-2, AC-3 |
| M11 | ensureRawDataCsv.sh loses both exports (its parents do not export) | killed | AC-2, AC-3 |
| M12 | export NEO4J_PASSWORD line removed (calculateHops.sh); the conf's own export still covers a normal instance | killed | AC-2, AC-3 |
| M13 | export NEO4J_USERNAME line removed (calculateHops.sh) | killed | AC-2, AC-3 |
| M14 | export NEO4J_USERNAME=neo4j in place of "$NEO4J_USER" (calculateHops.sh) | killed | AC-3 |
| M15 | a monitor exports "$NEO4J_USER" in place of the literal neo4j (neo4jStabilityMonitor.sh) | killed | AC-3 |
| M16 | calculateFollowerInputs.sh exports its own NEO4J_USERNAME ("neo4j") in place of "$NEO4J_USER" | killed | AC-3 |
| M17 | calculatePersonalizedBlacklist.sh exports "$NEO4J_USER" in place of its own NEO4J_USERNAME | killed | AC-3 |
| M18 | NEO4J_PASSWORD reassigned at top level after the export (calculateHops.sh) | killed | AC-2, AC-3 |
| M19 | NEO4J_PASSWORD reassigned inside a function after the export (neo4jStabilityMonitor.sh) | killed | AC-2 |
| M20 | unset NEO4J_USERNAME inside a function after the export (neo4jStabilityMonitor.sh) | killed | AC-2 |
| M21 | the performance monitor's bash -c text gets -u neo4j -p \"$NEO4J_PASSWORD\" back | killed | AC-1, AC-3 |
| M22 | the bash -c text sets NEO4J_PASSWORD='$NEO4J_PASSWORD' in front of cypher-shell (the outer shell writes the value into bash's argument) | killed | AC-3, AC-6 |
| M23 | the export moved into a function nothing calls (calculateFollowerCounts.sh) | killed | AC-3 |
| M24 | the export wrapped in an if that is false on a normal instance (calculateFollowerCounts.sh) | killed | AC-3 |
| M25 | a new script feeds bash a here-document that holds cypher-shell -u neo4j -p "$NEO4J_PASSWORD" | killed | AC-1, AC-6 |
| M26 | a new script, with the exports, runs cypher-shell --password="$NEO4J_PASSWORD" | killed | AC-1, AC-2, AC-6 |
| M27 | a new script runs cypher-shell with no flags and no export | killed | AC-2 |
| M28 | a new script holds the program in a variable: $CYPHER -u neo4j -p "$NEO4J_PASSWORD" | killed | AC-6 |
| M29 | a new script copies the password to P and runs cypher-shell -u neo4j -p "$P" | killed | AC-1, AC-2 |
| M30 | a new script builds args=(-u neo4j -p "$CRED") from CRED="$NEO4J_PASSWORD" and runs cypher-shell "${args[@]}" | killed | AC-2 |
| M31 | a script calls curl -u "neo4j:$NEO4J_PASSWORD" (calculateHops.sh) | killed | AC-6 |
| M32 | a script puts the password in the address: cypher-shell -a "bolt://neo4j:${NEO4J_PASSWORD}@localhost:7687" | killed | AC-3, AC-6 |
| M33 | echo "$Q" \| xargs cypher-shell -u neo4j -p "$NEO4J_PASSWORD" appended to a script | killed | AC-1, AC-6 |
| M34 | eval "cypher-shell -u neo4j -p $NEO4J_PASSWORD …" appended to a script | killed | AC-1, AC-6 |
| M35 | the whole command kept in a variable: CMD="cypher-shell -a $NEO4J_URI -u $NEO4J_USER -p $NEO4J_PASSWORD"; $CMD "$Q" | killed | AC-1, AC-6 |
| M36 | the flags kept in a variable: AUTH="-u $NEO4J_USER -p $NEO4J_PASSWORD"; cypher-shell $AUTH "$Q" | killed | AC-2, AC-3, AC-6 |
| M37 | a reconcile script passes --neo4jPassword="${NEO4J_PASSWORD}" again (reconcileAll.sh:94) | killed | AC-5, AC-6 |
| M38 | getCurrentFollowsFromNeo4j.js stops reading NEO4J_PASSWORD | killed | AC-5 |
| M39 | extractFollowsToTSV.js lets NEO4J_PASSWORD win over the flag | killed | AC-5 |
| M40 | getCurrentFollowsFromNeo4j.js makes NEO4J_PASSWORD the yargs default, which --help prints | killed | AC-5 |
| M41 | getCurrentFollowsFromNeo4j.js prints its config, password included, before it connects | survived |  |
| M42 | integration.sh back to docker exec … cypher-shell -u neo4j -p "$PW" | killed | AC-1, AC-2, AC-6 |
| M43 | integration.sh passes the value to docker: -e NEO4J_PASSWORD="$PW" | survived |  |
| M44 | seedStagingShape.js back to '-u', 'neo4j', '-p', password | killed | AC-11 |
| M45 | seedStagingShape.js passes the value to docker: '-e', `NEO4J_PASSWORD=${password}` | killed | AC-11 |
| M46 | shared-keys.test.js drops the env option (cypher-shell gets no password) | killed | AC-11 |
| M47 | a monitor line gets timeout 30 cypher-shell -u neo4j -p "$NEO4J_PASSWORD" back | killed | AC-1, AC-3, AC-6 |
| M48 | sudo put in front of a cypher-shell line outside the setup script (calculateHops.sh:50) | killed | AC-3 |
| M49 | -u "$NEO4J_USER" alone back on a line (calculateHops.sh:64) | killed | AC-1, AC-3 |
| M50 | -a "$NEO4J_URI" dropped from a line (calculateHops.sh:50) | killed | AC-3 |
| M51 | a line runs a different query variable ("$CYPHER1" for "$CYPHER2", calculateHops.sh:64) | survived |  |
| M52 | a line loses its redirect (> /dev/null dropped, reconcileAll.sh:120) | survived |  |
| M53 | a new script runs neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD" | killed | AC-6 |
| M54 | a script runs node -e "… '${NEO4J_PASSWORD}' …" | killed | AC-6 |
| M55 | a script runs python -c "… '$NEO4J_PASSWORD' …" (python, not python3) | survived |  |
| M56 | -p $(cat /etc/neo4j.pass) on a cypher-shell line | killed | AC-1, AC-3 |
| M57 | backticks: x=`cypher-shell -u neo4j -p "$NEO4J_PASSWORD" "$Q"` appended to a script | killed | AC-1, AC-2 |
| M58 | docker/supervisord.conf gains a program whose command is cypher-shell -u neo4j -p %(ENV_NEO4J_PASSWORD)s | survived |  |
| M59 | a new executable with no .sh extension (bin/neo4j-ping) runs cypher-shell -u neo4j -p "$NEO4J_PASSWORD" | survived |  |
| M60 | another program given --password="$NEO4J_PASSWORD" (some-tool --host localhost --password=… dump) | killed | AC-6 |
| M61 | a secret passed as a plain argument: node sign.js "$NEO4J_PASSWORD" | survived |  |
| M62 | the export left in place but emptied: export NEO4J_PASSWORD="" (calculateHops.sh) | killed | AC-3 |
| M63 | the setup script's CYPHER_COMMAND block loses one index line | killed | AC-4 |
| N01 | the flags kept in a variable whose name says nothing: P="$NEO4J_PASSWORD"; FLAGS="-u neo4j -p $P"; cypher-shell $FLAGS (calculateHops.sh) | survived |  |
| N02 | setup script: sudo --preserve-env=NEO4J_USERNAME,NEO4J_PASSWORD cypher-shell (the option ADR 0009 rejects) | killed | AC-2, AC-3, AC-4 |
| N03 | before.json regenerated from the changed scripts with --collect-before | killed | AC-3 |
| N04 | a new JavaScript test helper under test/ runs docker exec … cypher-shell -u neo4j -p PW | survived |  |
| N05 | read -r NEO4J_PASSWORD < file after the export (calculateHops.sh) | survived |  |
| N06 | a second conf sourced after the export that sets NEO4J_PASSWORD (calculateHops.sh) | survived |  |
| N07 | --user neo4j --pass "$P" (long flags cut short) on a cypher-shell line, P copied from the password | killed | AC-3 |
| N08 | an added cypher-shell line, clean, in a listed script (the count of 165 changes) | killed | AC-2, AC-3 |
| N09 | a commented-out old line restored as a comment only (no code change) | survived |  |
| P01 | a new script runs docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD="$PW" "$C" cypher-shell | killed | AC-2 |
| P02 | a new script runs env NEO4J_PASSWORD="$OTHER_PASSWORD" cypher-shell | survived |  |
| P03 | setup script: sudo NEO4J_USERNAME="$NEO4J_USER" NEO4J_PASSWORD="$NEO4J_PASSWORD" cypher-shell (ADR 0009 option 2C, rejected) | killed | AC-2, AC-3, AC-4 |
| P04 | a new script runs sudo NEO4J_PASSWORD="$NEO4J_PASSWORD" cypher-shell | survived |  |
| P05 | a new script runs su neo4j -c "NEO4J_PASSWORD=$NEO4J_PASSWORD cypher-shell …" | survived |  |
| P06 | a new script runs /usr/bin/cypher-shell with no flags and no export | survived |  |
| P07 | a new script whose export sits in a function nothing calls | killed | AC-2 |
| P08 | a new script runs docker run -e NEO4J_AUTH="neo4j/$NEO4J_PASSWORD" | survived |  |
| P09 | a new script runs curl -H "Authorization: Bearer $API_TOKEN" | survived |  |

## Fixes

Made on 2026-12-10, test first where a test applies. The suite now reports 88 passed, 0 failed. On the base it reports 12 passed, 76 failed; with the new tests in and before the code fix, 87 passed, 1 failed (rule 7 on `scripts/brain-drill.sh:70`).

The tests are in `5aa58c451`, the code in `020e76467`, and the documents in the commit that holds this file. The fixture was made again from the base with `--collect-before`; its run records are unchanged and it now holds each command's source.

Rerun on a copy of the fixed branch with the reviewer's mutation driver: of this story's 81 mutations, 73 are killed and 8 survive (M58, M59, M61, N04, N05, N06, N09, P09: limits the story lists, and a comment). Newly killed: M41, M43, M51, M52, M55, N01, P02, P04, P05, P06, P08.

| Finding | Change | Commit | Test |
|---|---|---|---|
| 1 | `scripts/brain-drill.sh` sets `NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}"` in front of `docker run` and passes `-e NEO4J_PASSWORD` with no value. A stand-in `docker` got the same value in its environment and none in its arguments, with the shell's `NEO4J_PASSWORD` unset and set. The story lists the script as inventory item 5 and fix part 6. The drill itself was not run (it needs Docker). | `5aa58c451` (test, failing), `020e76467` (fix) | `AC-6 no secret is handed to another program as a NAME=value argument` |
| 2 | (a) The `docker exec` form in rule 6 needs `-e NEO4J_PASSWORD` with nothing after the name. (b) Rule 7: an argument `NAME=value` after the program, whose value holds an unescaped expansion (a variable or `$( )`), fails when `NAME` or the variable is secret-named. Leading assignments and the arguments of `export`, `local`, `declare`, `typeset` and `readonly` pass. Over the tree it flagged `scripts/brain-drill.sh:70` only. | `5aa58c451` | the rule 7 test; control cases for M43 (rules 6 and 7), P02, P04, P08, the drill line and `make … DB_PASSWORD=$(…)`; pass cases for the fixed drill line, `export`/`local`/`declare -x`/`readonly`, a single-quoted value and `env` with plain names |
| 3 | Rule 4 also covers `python`, `python2`, `python3.N`, `perl -e`/`-E`, `ruby -e`, `su -c`, `runuser -c`, `zsh`/`dash`/`ksh -c`, `-c` joined to other options (`bash -lc`), `node -p`, and every word after `eval`. The flag may come after other words (`su neo4j -c`). `ssh host "…"` is listed under the known limits. | `5aa58c451` | control cases for M55, P05 and each new interpreter in `AC-6 each rule catches the spelling the old code used` |
| 4 | `shellReader.programOf` compares the program word's basename, quotes dropped, and steps over `sudo` (with its options and `NAME=value` words), `env` (likewise), `timeout` (options and duration), `nice`, `nohup`, `exec` and `command`. `command -v` and `command -V` run nothing. The 54 scripts and 165 commands are unchanged. | `5aa58c451` | control cases for P06, `"$NEO4J_HOME/bin/cypher-shell"`, `nohup`, `exec`, `env`, `command`, `sudo -u`, `nice -n`, `timeout -s`; pass cases for `command -v cypher-shell` |
| 5 | `collectBefore()` records each command's source, redirections included (`shellReader.commandSource`, from the command's first word to its last word or redirection target). A new test checks each command's source equals the base's with `-u`, `-p` and their values taken out, and in the setup script `sudo` gone and `NEO4J_PASSWORD=neo4j` in front of each fallback; `\` line joins and runs of spaces are made one first. | `5aa58c451` | `AC-3 each cypher-shell command is the command written before with -u and -p taken out, and nothing else changed` (kills M51, M52, N01) |
| 6 | The sign-in test searches both runs' output for the password. | `5aa58c451` | `AC-5 <program> signs in with NEO4J_PASSWORD when no flag is given, and with the flag when one is` (kills M41) |
| 7 | AC-9 names "an existing image built from `staging`" in place of the local tag. | this commit | none |
| 8 | The three commented-out lines in `src/algos/reports/updateReportTypes.sh` drop `-u` and `-p`, like the live ones. | `020e76467` | none: a comment runs nothing, and a search for `-p "$NEO4J_PASSWORD"` in the scripts now finds no line |
| 9 | The known limits drop the wrong bullet (a reassignment inside a function is caught) and add `read -r NEO4J_PASSWORD < file`, a second conf sourced after the export, `ssh host "…"`, `cypher-shell` inside `su -c` text with no export, long flags cut short, plain arguments such as `curl -H "…$API_TOKEN"`, and executables with no `.sh` ending. AC-3, AC-5 and AC-6 say what the suite now checks. | this commit | none |
| 10 | The test plan's "How AC-3 reaches each script's lines" and "Test infrastructure" describe the suite as written; the conf's user is `csi-conf-user`; five scripts source `ensureRawDataCsv.sh` (in the story too); `bash -n` covers 200 files after story 15 (213 on the base, one failing). | this commit | none |
| 11 | `engineering-team/stories/_intake.md` gains entries for the setup script's fallback, `docker/entrypoint.sh`, `setup/create_nostr_identity.sh`, the launcher test scripts, the performance monitor's conf path, `bin/update.js`, a scan of JavaScript under `test/`, `scripts/` and `deploy/` and of files that are not `.sh`, and the three Markdown files that teach `cypher-shell -u neo4j -p <password>`. The story's "Out of scope" names the Markdown files. | this commit | none |

Also in this commit: a "Where the code differs" section in the story. With no password set and a script run by hand on a terminal, `cypher-shell` now asks for a password where `-p ""` failed at once; with no terminal, as under the task runner, it fails to sign in as before. This was seen in the live check, and open question 1 says so.

## Live check

Run by the coordinating session on 2026-12-10, in throwaway containers of an existing image built from `staging`,
with `cypher-shell` 5.26.32 and the container's own Neo4j up with scratch credentials. No image was built. The same
checks ran twice: once with `staging`'s `src/` and `setup/` mounted, once with this branch's. `setup/` is mounted as a
writable copy, because the image's entry point changes the mode of its scripts at boot.

The two scripts run were `setup/neo4jConstraintsAndIndexes.sh` and
`src/algos/follows-mutes-reports/calculateFollowerCounts.sh`. While each ran, a loop read the process list every
tenth of a second and kept every line naming `cypher-shell`.

| | `staging` | this branch |
|---|---|---|
| setup script exit | 0 | 0 |
| setup script: process-list lines holding the scratch password | 166 | 0 |
| setup script: process-list lines holding `-u` or `-p` | 166 | 0 |
| follower script exit | 0 | 0 |
| follower script: process-list lines holding the scratch password | 64 | 0 |
| follower script: process-list lines holding `-u` or `-p` | 64 | 0 |
| either script's output holding the password | 0 | 0 |
| constraints after the setup script | 8 | 8 |

On the branch, each recorded `cypher-shell` line holds `-a bolt://localhost:7687` and the query. The setup script's
log is the same on both apart from times, and ends `SUCCESS`. The image has `sudo`, and the setup script no longer
uses it: `cypher-shell` signs in from the environment.

**Same data, same result (AC-9 part 3).** In a third container, 40 users and 312 follow edges were seeded. `staging`'s
follower script ran first, the counts were read and cleared, and the branch's script ran on the same data. The
40 follower counts are identical, and so are the two scripts' output lines (40 users with followers, 0 without).

**The `docker exec -e` form (AC-9 part 4).** From the host, `NEO4J_PASSWORD=<scratch> docker exec -e
NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD <container> cypher-shell --format plain "RETURN 1"` printed `1`. A loop read the
host's process list during the call; 8 lines named `docker exec`, and none held the password.

**No password set (open question 1).** A changed script with `NEO4J_PASSWORD` unset after the conf: with no terminal
it fails to sign in (`The client is unauthorized due to authentication failure`) and the script runs to its end, as
the task runner sees it. On a terminal, `cypher-shell` prints `password:` and waits; the run was ended by `timeout`.

**Not covered here.** `scripts/brain-drill.sh` changed after these runs, in the review fixes; it was checked with a
stand-in `docker` only. The two Docker-backed JavaScript test helpers and the launcher's integration test were not
run; their form is the one part 4 ran.
