# ADR 0009: Shell scripts take credentials from the environment

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md`
**Builds on:** ADR 0007, which chose the child's environment as the way a password reaches `cypher-shell` from
JavaScript. Nothing in ADRs 0001 to 0007 is superseded.

## Context

**What the story asks.** No shell script writes the Neo4j password on a command line. A
secret on a command line is visible in the host's process list for as long as the command runs.

**Orientation.** The story touches no concepts, event kinds or firmware, so orientation was from the code.

**The shell scripts today.** 54 scripts run `cypher-shell … -u <user> -p <password>`, 165 lines in all (story 16's
inventory). They source the conf, which already exports `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD`.
`cypher-shell` reads `NEO4J_USERNAME`, `NEO4J_PASSWORD` and an address from its environment (ADR 0007, confirmed on
the image's `cypher-shell` 5.26.32). The conf's `NEO4J_USER` is a name `cypher-shell` does not read. Eight scripts
give the password a default in a plain assignment. Three scripts pass the literal user `neo4j`, two read their own
`NEO4J_USERNAME`, and the rest read `NEO4J_USER`. One script is sourced by four others. One setup script runs
`cypher-shell` through `sudo` and has fallback lines that try the default password. Five reconcile scripts also pass
the password as a flag to four Node programs.

**Who can read what.** As in ADR 0007: the arguments of a running process are readable by every user on the host;
its environment by the same user and root, who can already read the conf.

## Options considered

### 1. Where a script's `NEO4J_USERNAME` and `NEO4J_PASSWORD` come from

**A. An export in each script (chosen).** Two lines after the script's credentials are settled.

- For: each script stays readable by itself, and a reviewer can check each edit against the old `-u` and `-p` on the
  same page. It covers the three user spellings and the eight default-password blocks, because the export names
  whatever the script settled on. It adds no new file that a script could fail to find. A test can check it by
  position.
- Against: 54 small edits that say the same thing, and a new script has to remember the two lines. The sweep's rule
  6 fails a script that forgets.

**B. One shared file that every script sources**, such as `src/utils/neo4jCredentials.sh`, which would export the
names.

- For: one place to change.
- Against: the scripts do not agree on how they find the module's directory. Some use `$BRAINSTORM_MODULE_BASE_DIR`,
  some the fixed path `/usr/local/lib/node_modules/brainstorm`, some compute it, and the setup script runs before
  the module is installed. A shared file adds a `source` line per script anyway, plus a way to fail (file not found)
  that is silent in scripts without `set -e`. It can't know which user a script used, so the three monitors and the
  two `NEO4J_USERNAME` scripts would need arguments or a change of behaviour.

**C. Put `export NEO4J_USERNAME` in the conf template.** One line, no script edits beyond dropping the flags.

- Against: instances that exist have a conf written before the change, so their scripts would start `cypher-shell`
  with no user until someone edits a file on every server. The eight scripts that default the password without
  exporting it would still need an edit. Changing the conf's contract is a larger decision than this fix.

**D. A wrapper function** (`neo4j_shell() { NEO4J_USERNAME=… NEO4J_PASSWORD=… cypher-shell "$@"; }`).

- For: nothing is exported into the script's other children.
- Against: it needs the shared file of option B to live in, with B's costs, or 54 copies of a function. Every one of
  the 165 lines changes its command name as well as its flags, which doubles what a reviewer reads. The wrappers in
  use (`timeout`, `if !`, `bash -c`) can't call a shell function: `timeout 30 neo4j_shell …` does not work, and
  ten lines are of that kind. `NEO4J_PASSWORD` is already exported by the conf, so keeping it out of the other
  children is no gain the scripts have today.

### 2. The setup script's `sudo cypher-shell`

**A. Drop `sudo` (chosen).** `cypher-shell` connects over Bolt and reads no file that needs root. The other scripts
lost their `sudo` in commit `f07e144df` for Docker, and have run without it since.

**B. `sudo --preserve-env=NEO4J_USERNAME,NEO4J_PASSWORD cypher-shell`.** Keeps the script closer to its old text.

- Against: it works only where the sudoers policy lets the caller keep those names, which differs by host. Where it
  does not, `sudo` drops them without an error and `cypher-shell` starts with no credentials. It keeps a root
  process that has no need to be root.

**C. `sudo env NEO4J_PASSWORD=… cypher-shell`.** Rejected: the value is then an argument of `sudo` and of `env`.

### 3. The address

**Keep `-a "$NEO4J_URI"` (chosen).** An address is not a secret. Removing it would make 147 lines depend on an
exported `NEO4J_URI`, which is true on a normal instance but is one more thing each line would newly rely on, in a
change whose reviewers should be able to say "only the two flags went". The scripts never set `NEO4J_ADDRESS`, so
`cypher-shell`'s refusal of `NEO4J_ADDRESS` beside `NEO4J_URI` does not arise.

### 4. The default-password fallback in the setup script

**An assignment in front of the command (chosen):** `NEO4J_PASSWORD=neo4j cypher-shell …`. The shell puts the name
in that one child's environment. The script's own `NEO4J_PASSWORD` is unchanged for the next line.

Rejected: re-exporting `NEO4J_PASSWORD=neo4j` and then restoring it (three lines, and a failure between them leaves
the wrong password in place); keeping `-p neo4j` because the default is public (the sweep would need an exception,
and a default password that works is still a credential).

### 5. How the reconcile scripts give four Node programs the password

**The programs read `process.env.NEO4J_PASSWORD` when the flag is absent (chosen).** The scripts already export
it. The flag stays for a person who types it. The yargs default stays `''` and the environment is read where the
value is used, because `--help` prints defaults.

Rejected: moving the programs to `src/lib/neo4j-driver.js`, which reads the conf itself. It is where they should end
up, and it changes their connection handling, so it belongs to the driver move that ADR 0007 already queued.

## Decision

1. **Option 1A.** Each script that runs `cypher-shell` exports `NEO4J_USERNAME` and `NEO4J_PASSWORD` once, after its
   credentials are settled and before its first `cypher-shell` line, and no `cypher-shell` line holds `-u` or `-p`.
   The value exported as `NEO4J_USERNAME` is the value the script's `-u` carried.
2. **Option 2A.** The setup script runs `cypher-shell` without `sudo`.
3. **`-a` stays** wherever it is today.
4. **The fallback** is an assignment in front of the command.
5. **The four reconcile programs** read `process.env.NEO4J_PASSWORD` when `--neo4jPassword` is absent, and the
   scripts stop passing the flag.
6. **Through `docker exec`**, the test code that runs `cypher-shell` in a container passes `-e NEO4J_USERNAME=neo4j
   -e NEO4J_PASSWORD`, with no value after the second name, and sets `NEO4J_PASSWORD` in the environment of the
   `docker` command. Docker copies a name given with no value from its own environment, so the password is in no
   argument list on the host or in the container.

## Consequences

- No shell script in the tree writes the Neo4j password as an argument of `cypher-shell` or of a Node program. A
  sweep over every tracked `.sh` file holds that (story 16, AC-6).
- **Every child of a script now inherits `NEO4J_USERNAME`.** `NEO4J_PASSWORD` was already inherited from the conf.
  Nothing in the tree reads `NEO4J_USERNAME` but the helper of ADR 0007, which sets its own.
- **A new script must add the two lines.** The sweep fails one that runs `cypher-shell` without them.
- **`sudo` is gone from one more script.** Where the setup script was run by a user who could reach Neo4j only as
  root, nothing changes, since Bolt has no notion of the calling user.
- **Stopgaps named.** The per-script export is what the driver move replaces: a script whose queries run through
  `src/lib/neo4j-driver.js` starts no `cypher-shell`. The entrypoint's three lines and the key-storage line in
  `setup/create_nostr_identity.sh` are not covered here; story 16 lists them and they are queued.
- **Firmware reinstall required?** No.

## Implementation notes

- **Where the export goes.** After the last top-level statement that assigns `NEO4J_USER`, `NEO4J_USERNAME` or
  `NEO4J_PASSWORD`, counting a `source` of the conf as one. In the scripts with an `if [ -f conf ] … else … fi`
  block it goes after `fi`.
- **The three forms.**
  `export NEO4J_USERNAME="$NEO4J_USER"` and `export NEO4J_PASSWORD` (49 scripts);
  `export NEO4J_USERNAME NEO4J_PASSWORD` (the two that already hold `NEO4J_USERNAME`);
  `export NEO4J_USERNAME=neo4j` and `export NEO4J_PASSWORD` (the three monitors).
- **`set -u`.** `src/manage/monitor/neo4jPerformanceMonitor.sh` runs under `set -u`; its export goes after the lines
  that give `NEO4J_PASSWORD` a default.
- **The `bash -c` line** in the performance monitor loses the escaped `-p \"$NEO4J_PASSWORD\"` and `-u neo4j`. The
  text between the quotes then holds no expansion of a secret.
- **The reconcile programs.** `argv.neo4jPassword || process.env.NEO4J_PASSWORD || ''` at the two places the value
  is used (`config.neo4j.password`, and `neo4j.auth.basic(…)` in `extractFollowsToTSV.js`).

## Out of scope

The entrypoint, the key-storage line, the move to the driver, and the legacy updater `bin/update.js`: see story 16.
