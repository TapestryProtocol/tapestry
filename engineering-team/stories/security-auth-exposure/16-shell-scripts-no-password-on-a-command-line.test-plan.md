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
| AC-3 | `AC-3 each cypher-shell command is the command written before with -u and -p taken out, and nothing else changed` | scan (fixture) |
| AC-3 | `AC-3 the performance monitor's bash -c text holds no password, and the cypher-shell inside it gets both names` | real process |
| AC-3 | `AC-3 ensureRawDataCsv.sh, sourced by another script, gives its functions' cypher-shell both names` | real process |
| AC-4 | `AC-4 the setup script runs cypher-shell without sudo` | scan |
| AC-4 | `AC-4 the setup script's first attempts get the stored password and its fallbacks get neo4j, in the environment only` | real process |
| AC-4 | `AC-4 the setup script's CYPHER_COMMAND block is the base's text` | scan (fixture) |
| AC-5 | `AC-5 no reconcile script passes --neo4jPassword` | scan |
| AC-5 | `AC-5 <program> signs in with NEO4J_PASSWORD when no flag is given, and with the flag when one is` (one case per program, 4; each also searches what the program printed) | real process |
| AC-5 | `AC-5 <program> --help prints no password` (4) | real process |
| AC-6 rule 2 | `AC-6 no program is given a secret-named variable after a password-type flag` | scan |
| AC-6 rule 3 | `AC-6 no secret-named variable sits in a user:password pair` | scan |
| AC-6 rule 4 | `AC-6 no secret-named variable is expanded into inline program text` | scan |
| AC-6 rule 5 | `AC-6 set-initial-password is given no expansion` | scan |
| AC-6 rule 7 | `AC-6 no secret is handed to another program as a NAME=value argument` | scan |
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

A script can't be run whole without Neo4j, strfry, a customer directory, queue files or a second conf, and a failure
in any of those would hide the lines under test. So the suite runs part of each script's own text, and reads the
rest.

- **The program it runs.** `test/helpers/shellReader.js` splits each script the way bash does: quotes, `$(…)`,
  here-documents, comments, simple commands and top-level statements. For each of the 54 scripts the suite builds
  one bash program from the script's text:
  - the top-level statements, outside any function, before the first `cypher-shell` line that source
    `brainstorm.conf`, assign `NEO4J_USER`, `NEO4J_USERNAME`, `NEO4J_PASSWORD` or `NEO4J_URI`, export a `NEO4J_`
    name, or set and use a variable holding the conf's path (`CONFIG_FILE=…`);
  - then every `cypher-shell` command in file order, with its wrappers (`timeout`, `sudo`, an assignment in front,
    `bash -c`) and without its redirections, each marked with its site number.
  Because the credential section stops at the first `cypher-shell` line, an export placed after it, inside a
  function or inside an `if` is not run, and the case fails.
- **A temp conf.** `/etc/brainstorm.conf` and `/etc/brainstorm/brainstorm.conf` are replaced by a temp file in that
  program. A statement that names `brainstorm.conf` at another path fails the run. The conf sets a marker password,
  the user `csi-conf-user` (so the three scripts that set `NEO4J_USERNAME="neo4j"` and the three monitors can be
  told apart from the conf's user), the address `neo4j://csi-host:7687` and a log directory.
- **Three variants.** Every script runs with a conf that exports and with a conf of plain assignments; the eight
  scripts with a default also run with no conf.
- **Three stand-ins**, from `test/helpers/shellCredentialStandIns.js`, first on `PATH`: `cypher-shell`, `timeout`
  and `sudo`, all bash. Each writes one record per call: its program and site, its arguments, and the
  `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_URI` and `NEO4J_ADDRESS` of its environment, NUL-separated. `timeout`
  steps over its options and duration and runs the rest. `sudo` unsets every `NEO4J_` name first, as the real one
  does by default, and runs the rest. Nothing else in a script runs, so no other stand-in, stub logging or script
  argument is needed.
- **The comparison.** Each run is compared with `test/fixtures/no-password-on-a-shell-command-line/before.json`,
  made by `node test/no-password-on-a-shell-command-line.test.js --collect-before` on a checkout of the base. For each
  site the fixture holds the `-u` and `-p` values and the other arguments, with the run's values written as
  `<PASSWORD>`, `<CONF_USER>` and `<URI>`. The environment's user and password must equal those values, and the
  arguments must equal the rest.
- **What the runs can't see, and the source comparison.** Variables a script sets at run time (the queries, loop
  variables, function arguments) are empty in both runs, and redirections are left out. So the fixture also holds
  each command's source as written on the base, redirections included, and a separate test checks that each
  command's source now equals it with `-u`, `-p` and their values taken out (and, in the setup script, `sudo` gone
  and the fallback's assignment in front). Runs of spaces and `\` line joins are made one before the comparison.
- **`ensureRawDataCsv.sh`** runs whole: a copy with three paths replaced (the conf, `graperank.conf` and its tmp
  folder) is sourced by a parent shell whose conf does not export, and the parent calls `_ensure_csv_run_init`.

All 165 lines are reached; no script is moved to "read in the source".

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
      story 15 deletes pass under bash 3.2 and under the image's bash. Checked under bash 3.2, the only bash on the
      builder's host: 200 files after story 15, 0 failures (on the base, 213 files and one failure). The image's
      bash waits on the container check.
- [x] **A secret handed over as `NAME=value`.** `docker exec -e NEO4J_PASSWORD="$PW"`, `env NEO4J_PASSWORD="$X"`,
      `sudo NEO4J_PASSWORD="$X"` and `docker run -e NEO4J_AUTH="neo4j/$NEO4J_PASSWORD"` fail rule 7; the same names
      as assignments in front of a command, or after `export` or `local`, pass.
- [x] **`cypher-shell` started by a path or through a wrapper.** `/usr/bin/cypher-shell`, `"$NEO4J_HOME/bin/cypher-shell"`
      and `cypher-shell` behind `nohup`, `exec`, `env`, `command`, `sudo -u`, `nice -n` and `timeout -s` count as
      running it; `command -v cypher-shell` does not.

## Test infrastructure

- **Stack-free.** No Neo4j, no strfry, no Docker, no network. The real-process cases start `bash` and `node` on
  temp files under the system's temp folder, removed after the run.
- **The marker.** The password in the runs is random per run and holds a space, a `$`, both quotes, `;`, `|` and
  `&`. The arguments of every recorded program, and each run's stdout and stderr, are searched for it.
- **Time limits.** Each bash and node run has a limit of 20 seconds.
- **The scan** reads files with `fs` and takes its file list from `git ls-files`; it runs no code from them.
- Registered in `test/registry.js` after story 15's suite.

## How to run

```
node test/no-password-on-a-shell-command-line.test.js
```

## How the written suite differs

- **AC-3 runs part of each script, not the whole script** (AC-3's own wording, and open question 4). The plan as
  first written ran a copy of each whole script with stand-ins for `node`, `strfry`, `neo4j` and `sleep`, stub
  logging and script arguments. The suite runs each script's credential section and its `cypher-shell` commands
  instead, as "How AC-3 reaches each script's lines" says, and compares each command's source with the base's.
- **AC-6 rule 2** treats `$PWD` and `$OLDPWD` as not secret-named: they hold `PW` and are the working directory.
  Rule 2 matches a flag followed by a space or `=`, as the story says; `-p"$X"` joined is a limit of rule 2 (rule 1
  catches it on a `cypher-shell` line).
- **Allowances for rule 4** are matched against the expansion's text (`${NEO4J_PASSWORD}`,
  `$BRAINSTORM_RELAY_PRIVKEY`, `$BRAINSTORM_RELAY_NSEC`) in the named file.
- **AC-11** (the two JavaScript test helpers) was added with the story's part 5.
- **Added at review:** the source comparison, rule 7, the wider list of interpreters in rule 4, the wrappers and
  paths that count as starting `cypher-shell`, the bare-name `-e NEO4J_PASSWORD` in rule 6's `docker exec` form,
  and the search of the four programs' output in AC-5. The fixture was made again from the base for the source
  comparison; its run records are unchanged.

## Verification

- **Before the change** (2026-12-10, story 15 not yet in): 12 passed, 74 failed. Every AC-1, AC-2, AC-3, AC-4 and
  AC-5 sign-in case fails, each on the lines the story lists (the arguments hold `-u` and `-p`, the environment holds
  no `NEO4J_USERNAME`, the setup script runs `sudo`); AC-6 rules 2 and 4 fail on the old lines, AC-11's scan cases
  fail on the two helpers' `-u`/`-p`. AC-7 and the 54-scripts case fail on story 15's 13 copies, which are still in
  the tree. Passing: the CYPHER_COMMAND block, `--help` for the four programs (their default is `''`), rules 3 and
  5, the allowances, both control cases and `node --check` for the two helpers.
- **After the change** (2026-12-10, story 15 in): 86 passed, 0 failed.
- **The review's additions** (2026-12-10). On the base: 12 passed, 76 failed. With the tests added and before the
  drill script's fix: 87 passed, 1 failed, rule 7 on `scripts/brain-drill.sh:70`. After: 88 passed, 0 failed. Of
  the review's 81 mutations of this story's code, 73 are now caught and 8 pass: the limits the story lists, and a
  commented-out line.
- **The container check of AC-9** is run by the coordinator.
