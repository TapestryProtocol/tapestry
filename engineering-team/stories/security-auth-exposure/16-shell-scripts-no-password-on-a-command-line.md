# Story 16: Shell scripts put no password on a command line

**Status:** Done
**Created:** 2026-12-10
**Type:** Security fix
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** story 13's "Out of scope" (the shell scripts that pass `-p`), and a read of every git-tracked `.sh` file
on 2026-12-10
**Depends on:** story 15, which deletes 13 unused copies. This story's counts are of the tree after that deletion.

## Background

Story 13 gave the JavaScript one helper that hands `cypher-shell` its credentials in the child's environment. The
shell scripts still write them as arguments: `cypher-shell -a "$NEO4J_URI" -u "$NEO4J_USER" -p "$NEO4J_PASSWORD" …`.
A secret on a command line is visible in the host's process list for as long as the command runs. `cypher-shell`
reads `NEO4J_USERNAME` and `NEO4J_PASSWORD` from its environment by itself (story 13's check, on the image's
`cypher-shell` 5.26.32), so a script that exports the two names can drop both flags.

### Inventory

From a read of all 213 git-tracked `.sh` files (2026-12-10, on `staging`), after story 15's 13 are taken out.

**1. `cypher-shell` with `-u` and `-p`: 165 lines in 54 scripts** (53 under `src/`, 1 under `setup/`). The full
list is at the end of this story. The shapes:

| Shape | Where |
|---|---|
| `-a "$NEO4J_URI" -u "$NEO4J_USER" -p "$NEO4J_PASSWORD"`, in either order, some with `-f <file>` | 49 scripts |
| `-u "$NEO4J_USERNAME" -p "$NEO4J_PASSWORD"`, no `-a` | `src/algos/follows-mutes-reports/calculateFollowerMuterReporterInputs.sh` (4 lines), `src/algos/personalizedBlacklist/calculatePersonalizedBlacklist.sh` (6) |
| `-u neo4j -p "$NEO4J_PASSWORD"`, no `-a` | `src/manage/healthMonitor/neo4jStabilityMonitor.sh` (3), `src/manage/healthMonitor/neo4jCrashPatternDetector.sh` (1), `src/manage/monitor/neo4jPerformanceMonitor.sh` (4) |
| `sudo cypher-shell … -p "$NEO4J_PASSWORD"`, and three fallback lines with the literal `-p neo4j` | `setup/neo4jConstraintsAndIndexes.sh` (6) |

147 lines pass `-a "$NEO4J_URI"` and 18 pass no address. `-u` and `-p` always sit on the line that names
`cypher-shell`, also where the command continues with `\` on the next line. Wrappers seen: `timeout`, `if`, `!`,
`$(…)`, and `sudo` in the setup script only.

One of the performance monitor's four lines is inside the text of a `bash -c "…"` command
(`cypher-shell -u neo4j -p \"$NEO4J_PASSWORD\" 'RETURN 1 as test;'`). The outer shell expands the password into that
text, so it is an argument of `timeout` and of `bash` as well as of `cypher-shell`.

**2. The password as a flag of a Node program: 7 lines in 5 scripts.** `reconcileAll.sh` (2 lines),
`reconcileAuthor.sh`, `reconcileNetwork.sh`, `reconcileRecent.sh` and `reconciliation.sh` (2 lines), all under
`src/pipeline/reconciliation/`, start four Node programs with `--neo4jPassword="${NEO4J_PASSWORD}"`:
`getCurrentFollowsFromNeo4j.js`, `getCurrentMutesFromNeo4j.js`, `getCurrentReportsFromNeo4j.js` and
`extractFollowsToTSV.js`. Story 13's scan read JavaScript only, so it did not see these lines. The five scripts are
among the 54.

**3. One test script.** `deploy/launcher/test/integration.sh` defines
`cypher() { docker exec "$C" cypher-shell -u neo4j -p "$PW" --format plain "$1"; }`. The password is an argument of
`docker` on the host that runs the test and of `cypher-shell` in the container.

**4. Two JavaScript test helpers.** `test/helpers/seedStagingShape.js` and
`test/operations/lifecycle/shared-keys.test.js` each run `docker exec -i <container> cypher-shell … -u neo4j -p <pw>`
through `execFileSync`. The password is an argument of `docker` on the host and of `cypher-shell` in the container,
as in `integration.sh`.

**5. One drill script.** `scripts/brain-drill.sh` starts a scratch instance with
`docker run … -e NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}" …`. The value is an argument of `docker` on
the host that runs the drill: the scratch password by default, or the shell's own `NEO4J_PASSWORD` when one is set.
The first read missed it, since it names no `cypher-shell`; the review found it.

**6. Other secrets on a command line, found by the same read and left to their own stories.** They are listed under
Out of scope with the reason for each: three lines of `docker/entrypoint.sh`, one block of
`setup/create_nostr_identity.sh`, and three lines of the launcher's test scripts.

**How the scripts get their credentials.** `config/brainstorm.conf.template` and
`config/brainstorm.conf.from-checkout.example` write `export NEO4J_URI=…`, `export NEO4J_USER=…` and
`export NEO4J_PASSWORD=…`, and the scripts source the conf. So on an instance set up the usual way `NEO4J_PASSWORD`
and `NEO4J_URI` are already in the environment of every `cypher-shell` these scripts start. `NEO4J_USERNAME` is not:
the conf's name for the user is `NEO4J_USER`, which `cypher-shell` does not read. Eight scripts also give the
password a default (`neo4j`) in a plain assignment when the conf is missing or leaves it empty, and a plain
assignment is exported only if the name was exported before.

**What this story is not about.** It changes how the scripts hand over credentials. It changes no query, no task,
no schedule and no output. It touches no concept, event kind, firmware or graph state.

## User-facing description

As the owner of a Brainstorm instance, I want the instance's shell scripts to hand the Neo4j credentials to the
programs they start without writing them on a command line, so that the password stays in the configuration and in
the environment of the processes that need it.

## The fix

ADR 0009 records the choices: an export in each script over a shared file or a wrapper function, no `sudo` over
`sudo --preserve-env`, and keeping `-a`.

**1. Each of the 54 scripts exports the two names once, then drops the flags.**

- After the last top-level line that settles its credentials (the `source` of the conf, or the block that gives
  defaults), and before its first `cypher-shell` line, the script has:

  ```bash
  export NEO4J_USERNAME="$NEO4J_USER"
  export NEO4J_PASSWORD
  ```

  The value given to `NEO4J_USERNAME` is the one the script's `-u` used: `"$NEO4J_USER"` in 49 scripts, the script's
  own `"$NEO4J_USERNAME"` in two (so the line is `export NEO4J_USERNAME NEO4J_PASSWORD`), and the literal `neo4j` in
  the three monitors. "Before its first `cypher-shell` line" is by position in the file, so a function defined near
  the top that runs `cypher-shell` comes after the export too.
- Every `cypher-shell` line loses `-u <value>` and `-p <value>`. Nothing else on the line changes: the query, the
  other flags, the redirects and the wrappers stay as they are.
- `-a "$NEO4J_URI"` stays where it is, and the 18 lines without it stay without it. An address is not a secret.
  The scripts never set `NEO4J_ADDRESS`, so `cypher-shell`'s refusal of `NEO4J_ADDRESS` beside `NEO4J_URI` (story
  13) is not met.
- Three scripts assign `NEO4J_USERNAME="neo4j"` near the top and then pass `-u "$NEO4J_USER"`
  (`calculateFollowerInputs.sh`, `calculateMuterInputs.sh` and `calculateReporterInputs.sh` under
  `src/algos/customers/follows-mutes-reports/`). Their export is `export NEO4J_USERNAME="$NEO4J_USER"`, placed
  after that assignment, so `cypher-shell` gets the user it got before.
- `src/algos/personalizedGrapeRank/ensureRawDataCsv.sh` is sourced by five other scripts. Its export runs in the
  shell that sources it, which is where its functions run `cypher-shell`.
- **The performance monitor's `bash -c` line** becomes `cypher-shell 'RETURN 1 as test;'` inside the same text.
  The exported names reach it through `timeout` and `bash`, and the text of the command holds no password.

**2. `setup/neo4jConstraintsAndIndexes.sh`.**

- `sudo cypher-shell` becomes `cypher-shell` on all six lines. `sudo` resets the environment by default, so the
  exported names would not reach `cypher-shell` through it. `cypher-shell` is a network client and needs no root.
  Commit `f07e144df` removed `sudo` from the other scripts for the same reason in April 2026. The script's other
  `sudo` lines (`chown`, `sed`) are not touched.
- The three fallback lines that try the default password become an assignment in front of the command:
  `NEO4J_PASSWORD=neo4j cypher-shell -a "$NEO4J_URI" "$SHOW_CONSTRAINTS" …`. The assignment is part of the shell's
  own syntax: it sets the name in that one child's environment and is no argument of any program.
- The `CYPHER_COMMAND="…"` block is not changed. Several suites read it (`scripts/run-from-checkout/schema.js`,
  `test/tagging-edges-wiring.test.js`, `test/helpers/seedStagingShape.js`).

**3. The reconcile scripts and their four Node programs.**

- The seven lines drop `--neo4jPassword="${NEO4J_PASSWORD}"`. `--neo4jUri` and `--neo4jUser` stay.
- Each of the four programs takes the password from `process.env.NEO4J_PASSWORD` when the flag is not given. The
  scripts already export that name (part 1).
- The programs still accept `--neo4jPassword` when someone types it by hand. The flag's yargs default stays `''`
  and the environment is read at the point of use, because `--help` prints an option's default.

**4. `deploy/launcher/test/integration.sh`.** The function becomes

```bash
cypher() { NEO4J_PASSWORD="$PW" docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD "$C" cypher-shell --format plain "$1"; }
```

`docker exec -e NAME` with no value copies `NAME` from the environment of the `docker` command, and the assignment in
front puts it there. The password is then in no argument list, on the host or in the container. It is fixed here
because it is one line, and leaving it would make the sweep's first rule carry an exception for the exact pattern
the rule exists to stop.

**5. The two JavaScript test helpers** take the same form as part 4. Their argument lists for `docker` become
`['exec', '-i', '-e', 'NEO4J_USERNAME=neo4j', '-e', 'NEO4J_PASSWORD', <container>, 'cypher-shell', …]` with no `-u`
or `-p`, and `execFileSync` gets `env: { ...process.env, NEO4J_PASSWORD: <pw> }`. The rest of each argument list
(`-a`, `--format plain`, the `--param` values, the statement) is unchanged. Both suites need a running Docker stack
and are not run by this story; the change is checked with `node --check` and by AC-11's scan.

**6. `scripts/brain-drill.sh`** takes the form of part 4 with `docker run`: the assignment
`NEO4J_PASSWORD="${NEO4J_PASSWORD:-drill-scratch-pass}"` goes in front of `docker run`, and the argument becomes
`-e NEO4J_PASSWORD` with no value. The container gets the same value as before. The drill needs Docker and is not run
by this story; a stand-in `docker` shows it gets the value in its environment and not in its arguments.

**7. A sweep keeps the pattern from coming back.** `test/no-password-on-a-shell-command-line.test.js` reads every
git-tracked `.sh` file. Its rules are under AC-6 and its limits under "The sweep's known limits".

## Acceptance criteria

- [x] **AC-1 No `cypher-shell` line holds a user or a password.** In every git-tracked `.sh` file, no line of code
      that names `cypher-shell` holds `-u`, `--username`, `-p` or `--password`, joined to a value or not, with the
      value quoted, escaped or bare.
- [x] **AC-2 Each script exports both names before it uses them.** Each of the 54 scripts has an `export` that
      names `NEO4J_USERNAME` and one that names `NEO4J_PASSWORD` (one statement may name both) before its first
      `cypher-shell` line by position, and no later line assigns either name except as an assignment in front of a
      command.
- [x] **AC-3 Each script gives `cypher-shell` the credentials it gave before.** With a stand-in `cypher-shell`
      first on `PATH` that records its arguments and the `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_URI` of its
      environment, the suite runs the credential section and the `cypher-shell` lines of each of the 54 scripts.
      For each recorded call: the environment's user equals the value `-u` carried before the change, the
      environment's password equals the value `-p` carried, the arguments hold neither value nor either flag, and
      the remaining arguments equal the arguments before the change with `-u`, `-p` and their values taken out.
      The password in these runs is a marker made for the run, so it can't be mistaken for the user `neo4j`.
      Each `cypher-shell` command's source, redirections included, equals the command written on the base with
      `-u`, `-p` and their values taken out; in the setup script `sudo` is also gone and each fallback has
      `NEO4J_PASSWORD=neo4j` in front.
- [x] **AC-4 The setup script.** No line of `setup/neo4jConstraintsAndIndexes.sh` runs `cypher-shell` through
      `sudo`. Its three fallback lines give the stand-in `NEO4J_PASSWORD=neo4j` in its environment and nothing of
      it in its arguments, while the three first-attempt lines give the stored password. The `CYPHER_COMMAND="…"`
      block is the same text as on the base.
- [x] **AC-5 The reconcile scripts.** No line of the five scripts holds `--neo4jPassword`. Each of the four Node
      programs, started with `NEO4J_PASSWORD` set and no `--neo4jPassword`, signs in with that value; started with
      the flag, it signs in with the flag's value; nothing either run prints before it signs in holds the password;
      and `--help` prints neither.
- [x] **AC-6 The pattern can't come back.** The sweep reads every git-tracked `.sh` file, joins lines that end in
      `\`, leaves out comments, and fails on each of these:
      1. a `cypher-shell` line with `-u`, `--username`, `-p` or `--password` (AC-1);
      2. for any program, a password-type flag (`-p`, or a flag whose name holds `pass`, `secret`, `sec`, `nsec` or
         `token`) followed, after a space or `=`, by an expansion of a variable whose name holds `PASS`, `PW`,
         `SECRET`, `NSEC`, `PRIVKEY` or `TOKEN`;
      3. for any program, such a variable expanded inside a `user:password` pair (`…:$VAR` in an argument or a URL);
      4. such a variable expanded, unescaped, inside the double-quoted program text given to `node -e` or `-p`,
         `bash`, `sh`, `zsh`, `dash` or `ksh` with `-c` (alone or joined to other options, as in `-lc`), `su -c`,
         `runuser -c`, `python`, `python2` or `python3 -c`, `perl -e`, `ruby -e`, or `eval`, over as many lines as
         the text runs;
      5. `set-initial-password` followed by an expansion;
      6. a script that runs `cypher-shell` with no `export` of `NEO4J_USERNAME` and of `NEO4J_PASSWORD` before its
         first such line (AC-2), unless the line starts the program through `docker exec` with `-e NEO4J_USERNAME`
         and `-e NEO4J_PASSWORD`, the second with no value. A command runs `cypher-shell` when its program, after
         any leading assignments and the wrappers `sudo`, `env`, `timeout`, `nice`, `nohup`, `exec` and
         `command`, is `cypher-shell` by name or by a path that ends in `/cypher-shell`;
      7. for any program, an argument of the form `NAME=value` whose value holds an unescaped expansion, where
         `NAME` or the expanded variable is secret-named (`env NEO4J_PASSWORD="$X" …`, `sudo NEO4J_PASSWORD=… …`,
         `docker run -e NEO4J_PASSWORD="$X"`, `docker run -e NEO4J_AUTH="neo4j/$NEO4J_PASSWORD"`). Assignments in
         front of a command and the arguments of `export`, `local`, `declare`, `typeset` and `readonly` are not
         arguments of a program and pass.
      The lines under Out of scope are allowed by their text, each with its reason beside it in the suite. Control
      cases show each rule catching the spelling the old code used and passing a comment.
- [x] **AC-7 Every script still parses.** `bash -n` exits 0 for every git-tracked `.sh` file. On the base one file
      fails, `src/manage/healthMonitor/neo4jCrashPatternDetector_broken.sh`, which story 15 deletes.
- [x] **AC-8 The suites that read these scripts still pass.** `test/operations/lifecycle/tapestry-key-paths.test.js`,
      `test/reconciliation-rearchitecture.test.js`, `test/reconciliation-incremental-mode.test.js`,
      `test/graperank-shared-csv-race.test.js`, `test/tagging-edges-wiring.test.js`,
      `test/operations/run-from-checkout.test.js`, `test/verified-muters-read-api.test.js` and
      `test/verified-reporters-membership-data.test.js` pass as on the base, and so does the whole registry, read
      with `npm run gate:status`.
- [x] **AC-9 Seen on a running instance.** In a throwaway container of an existing image built from `staging`,
      with this branch's `src/` mounted over
      `/usr/local/lib/node_modules/brainstorm/src` and the container's own Neo4j up with scratch credentials:
      1. one changed script that runs a query lasting more than a second is run to its end and exits as it does on
         the unchanged image (the builder names the script; `src/algos/calculateHops.sh` is a candidate);
      2. while it runs, a loop records every line of the process list that names `cypher-shell`. At least one line
         is recorded. No recorded line holds the scratch password, `-u` or `-p`;
      3. the script's result in Neo4j is what the unchanged script gives on the same data;
      4. from the host, `NEO4J_PASSWORD=<scratch> docker exec -e NEO4J_USERNAME=neo4j -e NEO4J_PASSWORD <container>
         cypher-shell --format plain "RETURN 1"` prints `1`, and the host's process list during it holds no
         password. This is the form `integration.sh` now uses.
      No image is built for this check. The evidence goes in the review.
- [x] **AC-10 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] **AC-11 The two JavaScript test helpers.** In `test/helpers/seedStagingShape.js` and
      `test/operations/lifecycle/shared-keys.test.js`, the `docker exec … cypher-shell` argument list holds neither
      `-u`, `-p` nor the password's variable, holds `-e NEO4J_USERNAME=neo4j` and `-e NEO4J_PASSWORD` before the
      container, and the `execFileSync` call passes the password in its `env` option. Both files pass `node --check`.
      Their suites need a Docker stack and are not run here.

## Test evidence

- `node test/no-password-on-a-shell-command-line.test.js`: 12 passed, 76 failed on the base (story 15 not yet in);
  88 passed, 0 failed after (2026-12-10). The plan's "How AC-3 reaches each script's lines" says how the suite
  reaches them: every one of the 165 is run. The suite as first written had 86 tests; the review added the source
  comparison and rule 7, and widened rules 4 and 6.
- AC-8: the eight named suites pass after the change: `tapestry-key-paths` 20, `reconciliation-rearchitecture` 15,
  `reconciliation-incremental-mode` 16, `graperank-shared-csv-race` 13, `tagging-edges-wiring` 87,
  `run-from-checkout` 67, `verified-muters-read-api` 18, `verified-reporters-membership-data` 12, all with 0
  failed; so do story 13's suite (105) and `task-queue-neo4j-resource-class` (15). The registry run, read with
  `npm run gate:status`, ran on the commit before the stories were set to Done (record `20261210T225252Z-58352-f4e9`): 549 of 549
  suites ran, 10442 passed, 5 failed. The failures are `harness-lint`, which read both stories as In Progress beside
  final reviews and is clean now, and three tests of `router-stream-limit-on-connect`, which fail the same way on the
  base on a host whose `sed` is the BSD one. Every suite that passed on the base passes.
- AC-9: run in containers on 2026-12-10; the evidence is in the review's "Live check" section.
- AC-10: `git diff --name-only` against the base names nothing under the protected paths.
- AC-11: the two helpers pass `node --check` and the suite's scan. Their suites need a running Docker stack and were
  not run.

## Where the code stands, and what does not change

- **The setup script's fallback is partly unreachable, before and after.** The script runs under `set -e`. Its
  first two attempts (the schema commands, then `SHOW CONSTRAINTS`) are plain commands, so a failure ends the script
  before the line that would try the default password. Only the `SHOW INDEXES` pair, joined with `||`, reaches its
  fallback. This story keeps each line doing what it does today and repairs nothing. Queued in
  `engineering-team/stories/_intake.md`.
- **The 18 lines with no `-a`** reach Neo4j through the conf's exported `NEO4J_URI`, or `cypher-shell`'s default
  address when the conf sets none. That is unchanged.
- **The performance monitor sources `/etc/brainstorm/brainstorm.conf`**, a path the installer does not write, then a
  file under `config/`. Where neither exists it runs with the defaults it gives itself. Unchanged.
- **`NEO4J_USERNAME` is now in the environment of everything a script starts.** `NEO4J_PASSWORD` already was, from
  the conf. The only code in the tree that reads `NEO4J_USERNAME` is `src/lib/cypher-shell.js`, which sets it for
  its own child.

## Where the code differs

- **A script run by hand on a terminal with no password set.** Before, `-p ""` handed `cypher-shell` an empty
  password on its command line. Now it finds no password in its environment, and on a terminal it prints `password:`
  and waits. With no terminal, as under the task runner, it fails to sign in and the script runs on. Both were seen
  in the live check (open question 1); the old behaviour on a terminal was not run.

## The sweep's known limits

The sweep reads each file as lines of text and as simple commands. It joins a line that ends in `\` to the next,
drops whole-line comments, and drops a trailing comment that starts with whitespace and `#` outside quotes. It reads
the text of a here-document as code. It runs no script. Rule 6 reads position in the file and does not follow
`source`. AC-3's source comparison covers the 54 scripts only.

What it does not catch:

- a secret passed as a plain argument with no password-type flag before it, such as `node sign.js header "$SECRET"`
  or `curl -H "Authorization: Bearer $API_TOKEN"` (the two launcher test lines under Out of scope are of this kind
  and are named there);
- a secret in a variable whose name does not say so, in a script outside the 54;
- the program's name or a flag built from parts at run time, or held in a variable (`$CYPHER …`);
- a command assembled in a variable over several lines and run later with `eval` or `$cmd`;
- inline program text given in single quotes that reads a secret some other way, text given to an interpreter
  rule 4 does not name, and a command sent to another host as `ssh host "…"`;
- `cypher-shell` started inside the text of `su -c` or `runuser -c` with no export before it: rule 4 sees a secret
  in that text, but rule 6 counts only `bash -c` and `sh -c` text as running `cypher-shell`;
- long flags cut short on a `cypher-shell` line (`--user`, `--pass`): rule 1 does not match them. In the 54
  scripts AC-3 still fails on them. Whether `cypher-shell` accepts the short forms was not checked;
- a password read into the name after the export, as `read -r NEO4J_PASSWORD < file`;
- a second conf sourced after the export that sets the names;
- a script with `cypher-shell` lines whose export sits in a file it sources (none today; such a script would fail
  rule 6 and need an allowance);
- files that are not `.sh`: the Dockerfile, unit files, `supervisord.conf`, executables with no `.sh` ending,
  Markdown that tells an operator what to type, and the JavaScript story 13's scan does not read (`test/`,
  `scripts/`, `deploy/`).

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

Each line below is allowed by its text in the sweep, or is of a kind the sweep does not read, and is queued in
`engineering-team/stories/_intake.md`.

- **`docker/entrypoint.sh`, three places.** `neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD"` takes the
  password as an argument, and two `node -e "…"` commands hold `${NEO4J_PASSWORD}`
  in their program text, one of them inside a Cypher statement. They run once at container start. Their fix changes
  how a new instance gets its first password, which is a decision of its own with its own boot test, and no image
  may be built for this story.
- **`setup/create_nostr_identity.sh`.** One `node -e "…"` command holds the assistant's private key and nsec in its
  program text. It is a different secret with a different owner (the key storage), and it runs once at first start.
- **The launcher's test scripts.** `deploy/launcher/test/integration.sh` and `deploy/launcher/test/security.sh`
  pass a test signing secret to `docker exec edge-launcher node sign.js header "$SECRET" …`, and `integration.sh`
  writes a brain's password into a `sed` expression. They run on a test host against brains made for the test. The
  sweep's rules do not match them (see the limits); they are named here so the queue holds them.
- **Widening story 13's scan to `test/`, `scripts/` and `deploy/`.** This story fixes the two JavaScript test
  helpers by hand (part 5); a scan that keeps such lines out of JavaScript there is a story of its own. The fixtures
  inside `test/one-helper-runs-cypher-shell.test.js` that spell the old command lines are test inputs and stay.
- **`bin/update.js`.** It passes `--neo4jPassword=<value>` to the installer on a command line and stays as it is.
  It clones another repository and runs that clone's installer, so a change to this repository's installer can't
  take effect there. The likely fix is retiring that legacy update path, which is a separate decision. Story 13's
  scan keeps its allowance for that line by its text, for the same reason.
- **Markdown that teaches the old command.** `BIBLE.md:1543`, `OPERATIONS.md:578` and `docs/DEVELOPMENT.md:246`
  tell an operator to type `cypher-shell -u neo4j -p <password>`. The sweep reads no Markdown.
- **Moving the scripts' queries to the Bolt driver.** As in story 13.
- **Repairing the setup script's fallback**, and the performance monitor's conf path.
- **The seven scripts nothing calls** (story 15 lists them). They are fixed here like the rest and stay.
- **Anything under the protected paths** in AC-10.

## Open questions

1. **An empty or missing password on a terminal.** Answered by the live check: on a terminal `cypher-shell` asks
   for a password. Recorded under "Where the code differs". The scripts' task-queue runs have no terminal and are
   not affected.
2. **`-a "$NEO4J_URI"` beside an exported `NEO4J_URI`.** The scripts run this way today, so it is expected to
   work. AC-9 confirms it on the image's `cypher-shell`.
3. **`docker exec -e NAME` on the launcher's test host.** The form is Docker's documented one. AC-9 part 4 checks
   it on the builder's Docker; the launcher's integration test itself needs its own host and is run by whoever
   next runs that test.
4. **The stand-in run of AC-3.** Some scripts can't run to their first `cypher-shell` line without a customer
   directory, a queue file or a second conf. The test plan says how the suite reaches each script's lines; the
   builder may move a script from "run" to "read in the source" and must name it in the plan when it does.

## Phase path

Security fix, Standard strictness: Planning → Architecture (ADR 0009) → Test Design → Implementation → Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0009-shell-credentials-through-the-environment.md`
- Test plan: `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/15-delete-unused-script-copies.md`

## The 54 scripts

```
setup/neo4jConstraintsAndIndexes.sh
src/algos/calculateHops.sh
src/algos/calculateHopsFrontier.sh
src/algos/calculateHopsGDS.sh
src/algos/calculatePersonalizedPageRank.sh
src/algos/customers/calculateHops.sh
src/algos/customers/follows-mutes-reports/calculateFollowerInputs.sh
src/algos/customers/follows-mutes-reports/calculateMuterInputs.sh
src/algos/customers/follows-mutes-reports/calculateReporterInputs.sh
src/algos/customers/follows-mutes-reports/calculateVerifiedFollowerCounts.sh
src/algos/customers/follows-mutes-reports/calculateVerifiedMuterCounts.sh
src/algos/customers/follows-mutes-reports/calculateVerifiedReporterCounts.sh
src/algos/customers/personalizedGrapeRank/debugApocStall.sh
src/algos/customers/personalizedGrapeRank/recoverApocStall.sh
src/algos/customers/personalizedPageRank.sh
src/algos/exportWhitelist.sh
src/algos/follows-mutes-reports/calculateFollowerCounts.sh
src/algos/follows-mutes-reports/calculateFollowerMuterReporterInputs.sh
src/algos/follows-mutes-reports/calculateFollowingCounts.sh
src/algos/follows-mutes-reports/calculateMuterCounts.sh
src/algos/follows-mutes-reports/calculateMutingCounts.sh
src/algos/follows-mutes-reports/calculateReporterCounts.sh
src/algos/follows-mutes-reports/calculateReportingCounts.sh
src/algos/follows-mutes-reports/calculateVerifiedFollowerCounts.sh
src/algos/follows-mutes-reports/calculateVerifiedMuterCounts.sh
src/algos/follows-mutes-reports/calculateVerifiedReporterCounts.sh
src/algos/importedGrapeRankEngine/calculatePersonalizedGrapeRank.sh
src/algos/personalizedBlacklist/calculatePersonalizedBlacklist.sh
src/algos/personalizedGrapeRank/ensureRawDataCsv.sh
src/algos/personalizedPageRankForApi.sh
src/algos/projectFollowsGraphIntoMemory.sh
src/algos/reports/calculateReportScores.sh
src/algos/reports/updateReportTypes.sh
src/cns/addMetricsCards.sh
src/cns/addSetsOfMetricsCards.sh
src/cns/prepareNeo4jForCustomerData.sh
src/manage/concept-graph/batchTransfer.sh
src/manage/concept-graph/setup.sh
src/manage/healthMonitor/neo4jCrashPatternDetector.sh
src/manage/healthMonitor/neo4jStabilityMonitor.sh
src/manage/monitor/neo4jPerformanceMonitor.sh
src/manage/nostrUsers/processNpubsOneBlock.sh
src/manage/nostrUsers/processNpubsUpToMaxNumBlocks.sh
src/manage/nostrUsers/queryMissingNpubs.sh
src/manage/nostrUsers/updateNpubsInNeo4j.sh
src/pipeline/batch/processNostrEvents.sh
src/pipeline/batch/transfer.sh
src/pipeline/reconciliation/reconcileAll.sh
src/pipeline/reconciliation/reconcileAuthor.sh
src/pipeline/reconciliation/reconcileNetwork.sh
src/pipeline/reconciliation/reconcileRecent.sh
src/pipeline/reconciliation/reconciliation.sh
src/pipeline/stream/content/updateNeo4jForOneContentEvent.sh
src/pipeline/stream/wot/updateNostrRelationships.sh
```
