# Test Plan: Story 13: One helper runs `cypher-shell`

**Story:** `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md`
**Book:** none yet
**Date:** 2026-12-10
**State:** written. The suite and its fixture are in the tree; the run against the code before the change is recorded
under Verification.

## Coverage map

All tests are in `test/one-helper-runs-cypher-shell.test.js`. The stand-in for `child_process` is
`test/helpers/cypherShellStandIn.js`. The texts and answers recorded from the code before the change are in
`test/fixtures/one-helper-runs-cypher-shell/before.json`, made by the suite's `collectBefore()`.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 the helper's argument list holds no password, user or address, and no -u, -p or -a` | unit |
| AC-1 | `AC-1 the password is in the child's environment and nowhere else in the call` | unit |
| AC-1 | `AC-1 an address given replaces the inherited NEO4J_URI and NEO4J_ADDRESS; with none given, the inherited ones are kept` | unit |
| AC-1 | `AC-1 the helper writes nothing into the parent's process.env, and the child inherits the parent's environment` | unit |
| AC-1 | `AC-1 each site gives cypher-shell the user and password in its environment; a script gives its address and drops the inherited NEO4J_URI; a handler keeps the inherited one` | unit |
| AC-1, AC-2, AC-3 | the five tests named `the helper against a real program`, each in both forms: success; an address given with `NEO4J_URI` inherited; no address given; failures and the parent's stderr; stdin and `outFile`) | real process |
| AC-2 | `AC-2 the helper never sets shell, in the promise form or the sync form` | unit |
| AC-2 | `each site keeps the timeout and buffer limit it had before the change` | unit |
| AC-2 | `AC-2 the event read sends its query to stdin on one line, with esc()'s backslashes as written` | handler |
| AC-2 | `AC-2 each call site's query reaches cypher-shell as the text it received before` (one case per site, 36) | unit |
| AC-2 | `AC-2 statements for executeCypher arrive on stdin, one per line, each ending in a semicolon` | unit |
| AC-3 | `AC-3 <failure kind> gives "<reason>", in both forms, and the error carries nothing of the command` (one case per failure kind, 8) | unit |
| AC-3 | `AC-3 a label that is not a fixed lower-case string is refused before anything runs` | unit |
| AC-4, AC-5 | `AC-4 <handler>: a failure answers the fixed message and holds none of the connection settings` (one case per handler, 16, each run for every failure kind; the body and every console line are searched) | handler |
| AC-5 | `AC-5 <script>: a failed cypher-shell call logs the fixed message and none of the connection settings` (one case per script file, 8) | unit |
| AC-6 | `AC-6 <handler> answers as before when cypher-shell succeeds` (one case per handler, 16) | handler |
| AC-7 | `AC-7 no file but the helper starts cypher-shell` | scan |
| AC-7 | `AC-7 no line puts -p, --password or a password variable on a cypher-shell command line` | scan |
| AC-7 | `AC-7 the scan's patterns catch the three spellings the old code used` | scan (control) |
| AC-7 | `AC-7 the scan reads code after a string, template or regex literal that holds /* or //` (a copy of `src/api/index.js` among the cases) | scan (control) |
| AC-7 | `AC-7 the scan still passes comments, whole-line, trailing and block` | scan (control) |
| AC-7 | `AC-7 the scan reads every line of code in src/api/index.js, to its end` | scan |
| AC-7 | `AC-7 the scan catches -p joined to its value, --password, a secret variable, and a cypher-shell start in the file allowed to name it` | scan (control) |
| AC-7 | `AC-7 the wider rule: no other program is given a password, secret or nsec on its command line` | scan |
| AC-8 | throwaway instance, then staging after deploy | manual, evidence in the review |
| AC-8, open question 1 | the container's `cypher-shell` reads `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_ADDRESS` | manual, done 2026-12-10 (below) |
| AC-9 | `git diff --stat` against the base shows nothing under the protected paths | manual, evidence in the review |

## Edge cases

- [ ] **A marker password.** Random per run (`crypto.randomBytes`), with shell characters in it (a space, `$`, a
      quote), set through a temp conf file that `BRAINSTORM_CONF_PATH` names. A second marker is the stand-in's
      stderr text. Neither may appear in an answer, a log line or an error.
- [ ] **A failure that writes nothing to stderr.** Every AC-4 case is run with one, as well as with one that does.
- [ ] **Error objects printed whole.** `console.error('…', error)` prints an error's own properties. The capture
      takes the formatted output, so a marker in any property fails the test.
- [ ] **`eventSync.js` reads its config when it loads.** The marker conf is in place before any handler module is
      required.
- [ ] **`executeCypher` through its importers.** `src/api/io.js`, `src/api/normalize/index.js` and
      `src/api/concept/pullClassThread.js` are driven far enough to call it. Where an importer needs more of the
      stack than a unit test can stand in for, the test calls `executeCypher` as that importer does; the plan names
      which took that shorter path.
- [ ] **The instance status** calls four of the handlers with a mock response; it is run as one case.
- [ ] **The scan's limits.** It skips `node_modules`, `.bak` and `.backup` files and shell scripts (the story's
      follow-up). Comments naming `cypher-shell` pass, and so do the two lines of `orphaned-processes.js` that look
      for the name in `ps` output (allowed by their text). Comments are blanked by a small tokenizer, so a `/*` or
      `//` in a string, template or regex literal is read as code. What the scan does not catch is listed in the
      story's "The scan's known limits": a name built from parts, a secret in a variable whose name does not say so,
      a command built over several lines, non-JavaScript files, and a regex literal right after `)`, `]` or `}`.
- [ ] **`cypher-shell` refuses `NEO4J_ADDRESS` beside `NEO4J_URI`.** The stand-in for `child_process` and the real
      program both exit 1 when the child's environment holds both, as `cypher-shell` 5 does, so a script whose call
      kept the conf's `NEO4J_URI` fails in the suite as it does on a server.
- [ ] **A case that never settles.** Each case has a time limit, the instance status has the same 1.5 s limit
      as the other handlers, and the process exits non-zero unless the summary shows no failures.
- [ ] **A handler's unrelated commands.** `systemctl is-active neo4j` and `supervisorctl status neo4j` must succeed
      for a handler to reach its query; the stand-ins answer them.
- [ ] **Sync and promise forms agree.** Every AC-1 and AC-3 case runs against both.

## Test infrastructure

- **Stack-free.** No Neo4j, no strfry, no network, no publishing.
- **A stand-in for `child_process`.** Before any module under test is required, the suite replaces `exec`,
  `execSync`, `execFile`, `execFileSync` and `spawn` on the `child_process` module with recorders. Each records the
  program, the argument list, the options (`env`, `shell`, `timeout`, `stdio`) and anything written to stdin, then
  answers from a script the test sets: success with given stdout, or one of the failure kinds. A failure is built
  the way Node builds it, with the fields Node sets, so the suite sees what the code would get from a real child
  process.
- **A second stand-in for the "same text" check (AC-2).** A fake `cypher-shell` on a temp `PATH` that writes its
  arguments and stdin to a file. Run once against the unchanged code through the real `child_process` (so the real
  shell does its quoting) to record what each site delivers, and the recorded texts are the fixture the new code
  is held to.
- **Capture.** `process.stdout.write` and `process.stderr.write` are replaced during each case, as in story 9's
  suite, so every console method and direct write is caught and the suite's own output is untouched.
- **Handlers** are called directly with mock `req` and `res` objects; no server is started.
- **The scan** reads files with `fs`; it runs no code from them.
- Registered in `test/registry.js` after story 11's suite.

## How the written suite differs from the plan

- **The marker password holds no quote when it comes from the conf.** `getConfigFromFile` stops a quoted value at its
  first quote, so the conf's marker is `Mk <random> $HOME;|&`. The scripts read theirs from the environment or from a
  stand-in for `source`, and that one holds both quotes as well. The suite searches for the random part.
- **Three importers took the shorter path.** `src/api/io.js`, `src/api/normalize/index.js` and
  `src/api/concept/pullClassThread.js` need strfry, the Bolt driver and signing to reach `executeCypher`. Their case
  calls `executeCypher` as they do and checks the error it throws.
- **`createReconciliationQueue.js` can't run.** It does not parse on `staging`: after `processBatch` it has the tail
  of a `catch` block whose function is missing. Its three calls are checked in its source (AC-2), and a test records
  that it still fails `node --check`, so the day it parses, that test fails and its calls get a run of their own.
- **AC-5 runs three failure kinds per script call** (program missing, exit with stderr, timeout), which between them
  cover stderr text, Node's `spawnargs` and the shell's own error. AC-3 runs all eight kinds through the helper, and
  AC-4 runs all eight through each handler.
- **AC-2 for `processReconciliationQueue.js`.** Before the change the shell removed the double quotes these queries put
  around pubkeys and event ids, and expanded `$relationships` to nothing, so cypher-shell received text that was not
  the query the code wrote. For these five sites the test applies the old quoting to today's text, through the real
  `/bin/sh`, and requires exactly what cypher-shell received before. See the story's "Where the code differs".

## How to run

Run this suite alone:

```
node test/one-helper-runs-cypher-shell.test.js
```

## Verification

**After the review's fixes (2026-12-10):** 105 passed, 0 failed. The tests added for finding 1 failed before the
helper dropped `NEO4J_URI` (12 cases, among them the scripts whose calls the stand-in refused), and the scan's new
control cases failed against the old comment stripping (5 cases). The scan now reads 98,380 lines of code in 626
files, against 97,465 before, and every line it read before.

**Against the code before the change (2026-12-10):** 49 passed, 41 failed. The AC-1, AC-3, AC-4, AC-5 and AC-7 cases
failed, as the cases of a suite written first do before the code exists. Every AC-6 case passed. AC-2 passed for
the 33 sites that run and failed for the three `createReconciliationQueue.js` sites, which are checked in the source.
The scan's control case passed.

**`cypher-shell` takes its credentials from the environment (by hand, 2026-12-10).** `cypher-shell` 5.26.32 in the
image signed in from its environment alone: with `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_ADDRESS` set and no
`-u`, `-p` or `-a`, it ran a query and exited 0. This answers the story's open question 1. With `NEO4J_ADDRESS` and
`NEO4J_URI` both set it refuses to start, so the helper drops `NEO4J_URI` when it sets an address. The rest of AC-8
is in the review.
