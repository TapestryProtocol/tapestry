# Story 19: The container start stops giving the Neo4j password to `node` on a command line

**Status:** Done
**Created:** 2026-12-10
**Type:** Security fix
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** story 16's "Out of scope" and its sweep's allowance for `docker/entrypoint.sh`; queued in
`engineering-team/stories/_intake.md` on 2026-12-10

## Background

Story 16 took the Neo4j password off the shell scripts' command lines. Its sweep allows two kinds of line in
`docker/entrypoint.sh` by their text, and this story removes one of them.

Every time a Tapestry container starts, the entrypoint runs a loop in the background of up to 30 tries, two seconds
apart. Each try runs two short Node programs with `node -e "…"`:

1. sign in to Neo4j as `neo4j` with the configured password, and stop if that works;
2. otherwise sign in with the default password `neo4j` and change it to the configured one.

Bash expands `${NEO4J_PASSWORD}` into both programs' text before `node` starts. The text is `node`'s argument, so the
password is visible in the process list for as long as each program runs, on every try, on every start.

The second program also builds its Cypher by pasting the password between single quotes:
`ALTER CURRENT USER SET PASSWORD FROM 'neo4j' TO '<password>'`. The same text sits inside a JavaScript string in
single quotes. The conf renderer (`tools/render-conf-template.js`) refuses a password holding `"`, `$`, `` ` ``, `\`
or a line break, but allows `'`. A password with a `'` in it breaks the JavaScript first, so the change never runs
and the instance keeps the default password until someone notices.

`neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD"`, earlier in the entrypoint, also has the password as an
argument. It runs once per start, before Neo4j is up, for as long as the command takes. Without it a new instance
would answer to `neo4j`/`neo4j` until the loop above changed it. This story keeps it and records it as accepted;
the sweep keeps its allowance, with that reason.

## User-facing description

As the operator of a Tapestry instance, I want the container's start not to show my Neo4j password to other processes
on the machine, and to set any password the conf accepts, so that the instance never runs with the default password
because of a character in mine.

## The change

- **Both `node -e` programs read the password from their environment**, `process.env.NEO4J_PASSWORD`. The
  entrypoint already exports `NEO4J_PASSWORD` (line 47), so the background loop's `node` inherits it. Neither
  program's text holds the password.
- **The ALTER takes its passwords as query parameters:** `ALTER CURRENT USER SET PASSWORD FROM $old TO $new`, run
  with `{ old: 'neo4j', new: process.env.NEO4J_PASSWORD }`. In the bash double-quoted program text the `$` is
  escaped, so bash leaves it for Cypher.
- **Nothing else in the loop changes:** the same 30 tries, the same two-second pause, the same messages and exit
  codes, `bolt://localhost:7687`, the `system` database for the ALTER.
- **Story 16's sweep** loses its rule 4 allowance for `docker/entrypoint.sh`. Its rule 5 allowance for
  `set-initial-password` stays, its reason now pointing here.
- **The intake entry** for the entrypoint is marked picked up.

## Acceptance criteria

- [x] **AC-1 No `node -e` program in the entrypoint holds the password.** Each program's text, as bash hands it to
      `node` with a known `NEO4J_PASSWORD` set, does not contain that password, and the source has no
      `NEO4J_PASSWORD` expansion inside a `node -e` argument.
- [x] **AC-2 The sign-in check uses the password from its environment.** Run against a stand-in `neo4j-driver`, the
      first program signs in as `neo4j` with exactly `process.env.NEO4J_PASSWORD`, exits 0 when the server answers
      and 1 when it refuses, and closes the driver either way.
- [x] **AC-3 The change from the default passes the passwords as parameters.** Run against the stand-in, the second
      program signs in as `neo4j`/`neo4j`, opens a session on `system`, runs a statement whose text holds neither
      password and names `$old` and `$new`, with `{ old: 'neo4j', new: <the configured password> }`, prints
      `Neo4j password changed!` and exits 0, or exits 1 when the statement fails.
- [x] **AC-4 Any password the conf accepts works.** AC-2 and AC-3 hold for passwords with a single quote, spaces,
      `#`, `%`, `&`, `;`, `!` and non-ASCII letters, and for one with the characters the conf renderer refuses.
- [x] **AC-5 The loop is otherwise unchanged.** The entrypoint still runs the loop in the background with 30 tries,
      a two-second pause, the two messages, and `set-initial-password` before Neo4j starts.
- [x] **AC-6 The sweep is tighter.** Story 16's sweep has no rule 4 allowance for `docker/entrypoint.sh` and still
      passes; its rule 5 allowance for `set-initial-password` remains and still matches.
- [x] **AC-7 Live check.** In a container of the current image with this branch's `docker/entrypoint.sh` mounted:
      a fresh start with a password holding a `'` ends with Neo4j accepting that password and refusing `neo4j`; a
      start over a volume whose database still has the default password changes it; a start over a volume that
      already has the configured password prints `Neo4j ready with configured password`. While each start runs, no
      sampled line of the host's or the container's process list holds the password except the
      `neo4j-admin dbms set-initial-password` line.
- [x] **AC-8 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`.
- [x] **AC-9 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `test/entrypoint-password-off-node-command-line.test.js`: 11 passed, 0 failed (AC-1 to AC-6). Before the change,
  4 passed and 5 failed.
- `test/no-password-on-a-shell-command-line.test.js`: 88 passed, 0 failed, with the entrypoint's `node -e` allowance
  removed (AC-6).
- Live check, gate and AC-9: `engineering-team/reviews/security-auth-exposure/19-container-start-password-off-node-command-line.md`.
  With `set-initial-password` skipped, the base leaves an instance on the default password and the branch changes
  it; on every branch start, no process line held the password except `set-initial-password` (AC-7). Gate: 560 of
  560 suites, the only failure the base's macOS `sed` one (AC-8).

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **`neo4j-admin dbms set-initial-password "$NEO4J_PASSWORD"`.** Kept, as Background says. It runs before Neo4j and
  is not reachable over the network, and the alternative leaves the default sign-in open.
- **`setup/create_nostr_identity.sh`**, which puts the assistant's private key in `node -e` text. A different secret
  with its own owner, queued in the intake.
- **The image.** No change to the `Dockerfile`; the entrypoint is copied into the image as it is today.
- **Anything under the protected paths** in AC-9.

## Open questions

None.

## Phase path

Security fix, Standard strictness: Planning → Test Design → Implementation → Review. Architecture writes no ADR: the
programs keep what they do and change only where they read the password from.

## Linked artifacts

- Test plan: `engineering-team/stories/security-auth-exposure/19-container-start-password-off-node-command-line.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md`
