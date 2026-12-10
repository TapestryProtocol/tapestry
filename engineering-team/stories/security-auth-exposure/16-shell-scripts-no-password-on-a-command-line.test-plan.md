# Test Plan: Story 16: Shell scripts put no password on a command line

**Story:** `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0009-shell-credentials-through-the-environment.md`
**Book:** none yet
**Date:** 2026-12-10
**State:** written. `test/no-password-on-a-shell-command-line.test.js`, registered after story 15's suite. The shell
reader is `test/helpers/shellReader.js`.

## Coverage map

All tests are in `test/no-password-on-a-shell-command-line.test.js`. The stand-in programs are in
`test/helpers/shellCredentialStandIns.js`. What each script handed `cypher-shell` before the change is recorded in
`test/fixtures/no-password-on-a-shell-command-line/before.json`, made by the suite's `collectBefore()` against the
unchanged scripts.

| Criterion | Test name | Level |
|---|---|---|
| AC-1, AC-6 rule 1 | `AC-1 no cypher-shell line in a tracked .sh file holds -u, --username, -p or --password` | scan |
| AC-2, AC-6 rule 6 | `AC-2 every script that runs cypher-shell exports NEO4J_USERNAME and NEO4J_PASSWORD before its first such line` | scan |
| AC-2 | `AC-2 no line after the export assigns either name, except in front of a command` | scan |
| AC-2 | `AC-2 the 54 scripts are the scripts that run cypher-shell, and integration.sh is the one that runs it through docker exec` | scan |
| AC-3 | `AC-3 <script>: cypher-shell gets the user and password in its environment and the same arguments without -u and -p` (one case per script, 54) | real process |
| AC-3 | `AC-3 the performance monitor's bash -c text holds no password, and the cypher-shell inside it gets both names` | real process |
| AC-3 | `AC-3 ensureRawDataCsv.sh, sourced by another script, gives its functions' cypher-shell both names` | real process |
| AC-4 | `AC-4 the setup script runs cypher-shell without sudo` | scan |
| AC-4 | `AC-4 the setup script's first attempts get the stored password and its fallbacks get neo4j, in the environment only` | real process |
| AC-4 | `AC-4 the setup script's CYPHER_COMMAND block is the base's text` | scan (fixture) |
| AC-5 | `AC-5 no reconcile script passes --neo4jPassword` | scan |
| AC-5 | `AC-5 <program> signs in with NEO4J_PASSWORD when no flag is given, and with the flag when one is` (one case per program, 4) | real process |
| AC-5 | `AC-5 <program> --help prints no password` (4) | real process |
| AC-6 rule 2 | `AC-6 no program is given a secret-named variable after a password-type flag` | scan |
| AC-6 rule 3 | `AC-6 no secret-named variable sits in a user:password pair` | scan |
| AC-6 rule 4 | `AC-6 no secret-named variable is expanded into inline program text` | scan |
| AC-6 rule 5 | `AC-6 set-initial-password is given no expansion` | scan |
| AC-6 | `AC-6 each allowed line is still in its file, and each allowance is used` | scan |
| AC-6 | `AC-6 each rule catches the spelling the old code used` (one control per rule, with the old lines as cases) | scan (control) |
| AC-6 | `AC-6 the sweep passes comments, joins continuation lines and reads to the end of each file` | scan (control) |
| AC-7 | `AC-7 bash -n passes for every tracked .sh file` | real process |
| AC-8 | the eight suites the story names, and the whole registry, read with `npm run gate:status` | gate, evidence in the review |
| AC-9 | the container check, four parts | manual, evidence in the review |
| AC-10 | `git diff --stat` against the base shows nothing under the protected paths | manual, evidence in the review |
| AC-11 | `AC-11 <file>: docker exec hands cypher-shell the password through -e and the env option, never as an argument` (2) | scan |
| AC-11 | `AC-11 <file> passes node --check` (2) | real process |

## How AC-3 reaches each script's lines

A script can't be run whole without Neo4j, strfry, a customer directory or a queue. The suite runs each script in
bash with these stand-ins, so the script's own text decides what `cypher-shell` receives:

- **A temp conf.** `source /etc/brainstorm.conf` and the other fixed paths can't be redirected by a variable in
  these scripts, so the suite runs each script from a copy in a temp directory in which those `source` paths are
  rewritten to temp files. The rewrite is a fixed list of path replacements, applied to the copy only, and the test
  fails if a replacement matches nothing. The temp conf exports a marker password, the user `neo4j` and a made-up
  `NEO4J_URI`.
- **A `PATH` of stand-ins.** `cypher-shell`, `sudo`, `timeout`, `node`, `strfry`, `neo4j` and the other programs a
  script starts are small scripts first on `PATH`. The `cypher-shell` stand-in appends one JSON
  line per call to a file: its arguments, and the `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_URI` and
  `NEO4J_ADDRESS` of its environment. It prints an answer the script can parse (a header line and `0`). `sudo` and
  `timeout` record that they were used and run the rest of their arguments. `sudo` first clears every `NEO4J_` name
  from the environment, as the real one does by default.
- **Stub logging.** `structuredLogging.sh` and `launchChildTask.sh` are sourced from a temp copy whose functions do
  nothing.
- **Arguments.** Each script gets the arguments it needs to pass its own checks (a pubkey of 64 hex characters, a
  customer id, a customer name) and temp files where it reads one.

A script counts as covered when every `cypher-shell` line the scan finds in its source has at least one recorded
call. Where a line can't be reached this way (a branch that needs real data), the case compares that line in the
source with the base's line with `-u`, `-p` and their values removed, and the plan's "How the written suite differs"
names the script and the line.

The "before" fixture is made the same way from the unchanged scripts: the arguments each line handed over, and the
values of its `-u` and `-p`.

## Edge cases

- [x] **A marker password with shell characters** (a space, `$`, a quote, `;`), random per run. It must reach the
      stand-in whole in `NEO4J_PASSWORD` and appear in no argument of any recorded program, `timeout` and `bash`
      among them.
- [x] **A conf that does not export.** One run of a script that gives itself defaults uses a temp conf with plain
      `NEO4J_PASSWORD=…` (no `export`). The stand-in must still get the password. This is the case the story's
      `export NEO4J_PASSWORD` line exists for.
- [x] **No conf.** The eight scripts that default the password to `neo4j` are run with the conf missing; the
      stand-in gets `neo4j` as the password.
- [x] **The three scripts that assign `NEO4J_USERNAME="neo4j"` and used `-u "$NEO4J_USER"`.** The temp conf sets
      `NEO4J_USER` to a value other than `neo4j`; the stand-in must get that value.
- [x] **The three monitors' literal user.** With `NEO4J_USER` set to another value in the conf, the stand-in still
      gets `neo4j`, as `-u neo4j` gave it.
- [x] **`sudo` in the setup script.** The stand-in `sudo` drops the `NEO4J_` names. If a `cypher-shell` line still
      went through it, the stand-in would record no password and the AC-4 case would fail.
- [x] **The fallback's assignment lasts one command.** After a fallback line, the next first-attempt line gets
      the stored password again.
- [x] **The four Node programs.** Each is started with `node -r <preload>`, where the preload replaces
      `neo4j-driver` with a recorder that writes the URI, user and password it was given to a file and ends the
      process. No Neo4j is contacted.
- [x] **The sweep's tokenizer.** A `#` inside quotes, inside `${VAR#prefix}` and inside `$#` is not a comment. A
      line ending in `\` inside a comment joins nothing.
- [x] **A `-p` that is no password.** `mkdir -p`, `cp -p` and `grep -p` lines pass rule 2, because the word after
      the flag is no secret-named expansion.
- [x] **Allowances rot.** An allowed line that is no longer in its file fails the suite, so an allowance goes when
      its line goes.
- [x] **The file list.** The sweep takes its files from `git ls-files '*.sh'` and fails if the list is empty or
      holds fewer than 150 names.
- [ ] **`bash -n` and bash versions.** The check runs with the `bash` on `PATH`. All tracked scripts but the one
      story 15 deletes pass under bash 3.2 and under the image's bash. Checked under bash 3.2 (the only bash on the builder's host,
      213 files, 0 failures); the image's bash waits on the container check.

## Test infrastructure

- **Stack-free.** No Neo4j, no strfry, no Docker, no network. The real-process cases start `bash` and `node` on
  temp files.
- **Capture.** Each real-process case collects the stand-ins' record file, the script's stdout and stderr, and any
  log file under the temp log directory, and searches all of them for the marker.
- **Time limits.** Each script run has a limit of a few seconds. `sleep` on the stand-in `PATH` returns at once.
- **The scan** reads files with `fs`; it runs no code from them.
- Registered in `test/registry.js` after story 15's suite.

## How to run

```
node test/no-password-on-a-shell-command-line.test.js
```

## How the written suite differs

- **AC-3 runs each script's credential section and its `cypher-shell` commands, not the whole script** (AC-3's own
  wording, and open question 4). Running 54 scripts whole needs a stand-in for every program they start, a customer
  directory, queue files and a second conf for many of them, and a failure in any of those hides the lines under
  test. Instead `test/helpers/shellReader.js` reads each script the way bash splits it, and the suite builds one bash
  program per script from the script's own text:
  - the top-level statements before the first `cypher-shell` line that source `brainstorm.conf`, assign
    `NEO4J_USER`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` or `NEO4J_URI`, export a `NEO4J_` name, or set and source a
    variable holding the conf's path (`CONFIG_FILE=…`), with `/etc/brainstorm.conf` and `/etc/brainstorm/brainstorm.conf`
    replaced by the temp conf (a statement that names `brainstorm.conf` at another path fails the run);
  - then every `cypher-shell` command in file order, with its wrappers (`timeout`, `sudo`, an assignment in front,
    `bash -c`) and without its redirections, each marked with its site number.
  Variables a script sets at run time (the queries, loop variables, function arguments) are empty in the runs before
  and after alike, so the arguments are compared on the same footing. All 165 lines are reached; no script is moved
  to "read in the source". Because the credential section is cut at the first `cypher-shell` line, an export placed
  after it is not run and the case fails.
- **`ensureRawDataCsv.sh` sourced** runs whole: a copy with three paths replaced (the conf, `graperank.conf` and its
  tmp folder) is sourced by a parent shell whose conf does not export, and the parent calls `_ensure_csv_run_init`.
- **Stand-ins.** Only `cypher-shell`, `timeout` and `sudo` are needed, since nothing else of a script runs. The
  stand-ins are bash. Stub logging and script arguments are not needed for the same reason.
- **Variants.** Every script runs with an exporting conf and with a conf of plain assignments; the eight with a
  default also run with no conf. The fixture holds the before runs with an exporting conf and with no conf.
- **AC-6 rule 2** treats `$PWD` and `$OLDPWD` as not secret-named: they hold `PW` and are the working directory.
  Rule 2 matches a flag followed by a space or `=`, as the story says; `-p"$X"` joined is a limit of rule 2 (rule 1
  catches it on a `cypher-shell` line).
- **Allowances for rule 4** are matched against the expansion's text (`${NEO4J_PASSWORD}`,
  `$BRAINSTORM_RELAY_PRIVKEY`, `$BRAINSTORM_RELAY_NSEC`) in the named file.
- **AC-11** (the two JavaScript test helpers) was added with the story's part 5.

## Verification

- **Before the change** (2026-12-10, story 15 not yet in): 12 passed, 74 failed. Every AC-1, AC-2, AC-3, AC-4 and
  AC-5 sign-in case fails, each on the lines the story lists (the arguments hold `-u` and `-p`, the environment holds
  no `NEO4J_USERNAME`, the setup script runs `sudo`); AC-6 rules 2 and 4 fail on the old lines, AC-11's scan cases
  fail on the two helpers' `-u`/`-p`. AC-7 and the 54-scripts case fail on story 15's 13 copies, which are still in
  the tree. Passing: the CYPHER_COMMAND block, `--help` for the four programs (their default is `''`), rules 3 and
  5, the allowances, both control cases and `node --check` for the two helpers.
- **After the change** (2026-12-10, story 15 in): 86 passed, 0 failed.
- **The container check of AC-9** is run by the coordinator.
