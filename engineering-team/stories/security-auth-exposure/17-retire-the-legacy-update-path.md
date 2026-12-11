# Story 17: Retire the legacy update path, and the docs stop showing a password on a command line

**Status:** Done
**Created:** 2026-12-10
**Type:** Security fix
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** story 16's "Out of scope" (`bin/update.js`) and the review of story 16 (the docs); both queued in
`engineering-team/stories/_intake.md` on 2026-12-10

## Background

Story 16 took the Neo4j password off the shell scripts' command lines. Two places it could not reach are left.

**`bin/update.js`.** It is the one-command update of the original bare-metal prototype, run as `sudo npm run update`.
It clones `github.com/Pretty-Good-Freedom-Tech/brainstorm`, the prototype's repository, and runs that clone's
installer with `--neo4jPassword=<value>` on its command line, so the password is visible in the process list while
the installer runs. A change on our side can't take effect in another repository's installer. The script also no
longer updates this code: it replaces it with the prototype's. Its only documentation is
`docs/legacy/UPDATE_INSTRUCTIONS.md`, under a folder whose README calls its contents largely deprecated. Current
installs run in Docker and update by pulling a new image. Nothing in the repository runs `bin/update.js` except the
`update` script in `package.json`. The owner decided on 2026-12-10 to retire it.

**Four docs.** `BIBLE.md`, `OPERATIONS.md`, `docs/DEVELOPMENT.md` and `deploy/RUNBOOK.md` each show a command of
the form `cypher-shell -u neo4j -p <password>`. An operator who copies one puts the password in the process list
and in their shell history. Story 16's sweep reads `.sh` files and story 13's scan reads JavaScript, so neither
sees Markdown. The review of story 16 found three of them; the search for this story found the fourth, in the
runbook for hosted brains.

## User-facing description

As the operator of a Tapestry instance, I want no command in the repository or its docs to need my Neo4j password
on a command line, so that copying a documented command never shows the password to other processes on the
machine or leaves it in my shell history.

## The change

- **Delete `bin/update.js`** and the `update` entry in `package.json`'s scripts.
- **`docs/legacy/UPDATE_INSTRUCTIONS.md`.** The "Easiest option" section, which shows `sudo npm run update` with
  and without `--neo4jPassword`, is replaced by a paragraph that says the script is retired and why, and points to
  `docs/QUICKSTART.md`. The manual paths below it stay as the prototype's record; they clone the prototype's
  repository and run its installer, so they describe that code, not this one.
- **`bin/uninstall.sh`** loses a comment that says `update.js` copies the file.
- **`OPEN.md` row 329** lists `bin/update.js` among a sweep's findings; it now says the file was deleted.
- **Story 13's scan** (`test/one-helper-runs-cypher-shell.test.js`) loses its allowance for the installer line of
  `bin/update.js`. With the file gone, no `--neo4jPassword` line is allowed anywhere the scan reads.
- **The docs.** Each `-p` example becomes a form that keeps the password off the command line:

  | File | Before | After |
  |---|---|---|
  | `BIBLE.md`, `docs/DEVELOPMENT.md` | `docker compose exec tapestry bash -c "echo '…' \| cypher-shell -u neo4j -p <password>"` | `docker compose exec tapestry bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME="$NEO4J_USER"; echo "…" \| cypher-shell'`, the form story 16's scripts use |
  | `deploy/RUNBOOK.md` | `docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j -p <password>` | `docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j`, which signs in with the container's own `NEO4J_PASSWORD` (set by `deploy/templates/brain.compose.yml`) or asks for it |
  | `OPERATIONS.md` (rotating the password) | `docker exec tapestry cypher-shell -u neo4j -p '<OLD>' "ALTER … FROM '<OLD>' TO '<NEW>';"` | `docker exec -it -e NEO4J_USERNAME=neo4j tapestry cypher-shell`, with the `ALTER` typed at its prompt, so neither password is an argument |

- **History stays as written.** Stories, reviews, audits and decisions under `engineering-team/` name `bin/update.js`
  and record what was true when they were written.
- **The intake.** The entries for `bin/update.js` and for the three docs are marked picked up by this story.

## Acceptance criteria

- [x] **AC-1 `bin/update.js` is gone.** The file is not in the tree and `git ls-files` does not list it.
- [x] **AC-2 Nothing runs it.** `package.json` has no `update` script and no script that names `bin/update.js`.
- [x] **AC-3 Nothing outside the history names it.** No tracked text file outside `engineering-team/`, `ledger/`,
      `OPEN.md`, `public/` and `docs/legacy/UPDATE_INSTRUCTIONS.md` names `bin/update` or tells an operator to
      `npm run update` or `npm run-script update`, and no file under `bin/` names `update.js` or requires
      `./update`. Each search is checked against forms it must catch and forms it must pass.
- [x] **AC-4 The legacy doc says it is retired.** `docs/legacy/UPDATE_INSTRUCTIONS.md` says `bin/update.js` is
      retired on the one line that names it, no longer shows the script run, and links to `docs/QUICKSTART.md`,
      which exists.
- [x] **AC-5 Story 13's scan allows nothing in `bin/update.js`.** Its allowance table has no entry for the file.
- [x] **AC-6 No doc shows `cypher-shell` given a password.** No `.md`, `.markdown` or `.txt` file outside the
      history has a line that gives `cypher-shell` a password on a command line: `-p` (in any spelling) or
      `--password`, `NEO4J_PASSWORD=<value>` set on the same line, or a `SET PASSWORD` statement as its argument. The
      scan is checked against the four old lines, against each form, and against forms that give no password.
- [x] **AC-7 The new doc commands work.** Each is run against a container of the current image, and the host's and
      the container's process lists are sampled while they run. Each command answers, the rotation changes the
      password, and no sampled line holds either password. Typed on a terminal, the rotation leaves no password in a
      cypher-shell history file, or `OPERATIONS.md` says how to clear it.
- [x] **AC-8 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`.
- [x] **AC-9 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `node test/legacy-update-path-retired.test.js`: 1 passed, 7 failed before the change (only the scan's control
  passed); 10 passed, 0 failed after the review's fixes (2026-12-10).
- `node test/one-helper-runs-cypher-shell.test.js`: 105 passed after its allowance for `bin/update.js` went.
- AC-7: the live check in the review. Each doc command answered, the rotation changed the password, and none of
  2,908 sampled process lines held a password. Typed on a terminal, the rotation left both passwords in
  cypher-shell's history file; `OPERATIONS.md` now deletes it, and run again with that step the file holds none.
- AC-8: `npm test` on the fixed branch (record `20261211T000837Z-96834-0d55`, read with `npm run gate:status`):
  every suite that passes on `staging` passes. `router-stream-limit-on-connect` fails on both on macOS (GNU `sed`).
  `harness-lint`'s two failures in that run were this story's status, set to Done here.
- AC-9: `git diff --name-only origin/staging` names nothing under the protected paths.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **`bin/install.js` still accepts `--neo4jPassword=<value>`.** It reads the flag from its own arguments, so a
  person who passes it puts the password on the command line. The legacy manual paths show the flag, against the
  prototype's installer. Current installs don't run it: the image's entrypoint renders the conf from
  `NEO4J_PASSWORD`. Reading the password from the environment only is a change to the installer and is queued in
  `engineering-team/stories/_intake.md`.
- **`docker/entrypoint.sh`** gives Neo4j its first password on a command line. That is the next story, with its own
  intake entry.
- **The other intake entries** from story 16: `setup/create_nostr_identity.sh`, the launcher's test scripts, the
  performance monitor's conf path, and the scan gap for JavaScript outside `src/`, `lib/` and `bin/`.
- **Anything under the protected paths** in AC-9.

## Open questions

None. The owner decided to retire the path on 2026-12-10.

## Phase path

Security fix, Lightweight strictness: Planning → Test Design → Implementation → Review. Architecture writes no ADR:
the story deletes a script the owner decided to retire and rewrites four doc examples.

## Linked artifacts

- Test plan: `engineering-team/stories/security-auth-exposure/17-retire-the-legacy-update-path.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/16-shell-scripts-no-password-on-a-command-line.md`
