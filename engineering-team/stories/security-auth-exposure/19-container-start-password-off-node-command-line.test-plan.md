# Test Plan: Story 19: The container start stops giving the Neo4j password to `node` on a command line

**Story:** `engineering-team/stories/security-auth-exposure/19-container-start-password-off-node-command-line.md`
**ADR:** none
**Book:** none yet
**Date:** 2026-12-10
**State:** written. `test/entrypoint-password-off-node-command-line.test.js`, registered after story 17's suite.

## Coverage map

The suite is stack-free. It takes each `node -e "…"` program out of `docker/entrypoint.sh` (up to the first
unescaped double quote), has bash expand it inside double quotes with a known `NEO4J_PASSWORD`, which gives the exact
text `node` receives, and runs that text with `node -e` in a folder whose `node_modules/neo4j-driver` is a stand-in.
The stand-in records each call (driver, credentials, session, statement, parameters, close) and answers or refuses
as the test asks.

| Criterion | Test name | Level |
|---|---|---|
| (finder) | `the programs are found: the first signs in, the second changes the password` | scan |
| AC-1 | `AC-1 no node -e program, as bash hands it to node, holds the password` | expansion |
| AC-2, AC-4 | `AC-2 the sign-in check signs in with the password from its environment, exits 0 on an answer, and closes` | program run |
| AC-2 | `AC-2 the sign-in check exits 1 when the server refuses, and closes` | program run |
| AC-3, AC-4 | `AC-3 the change signs in with the default, and passes both passwords as parameters to an ALTER on system` | program run |
| AC-3 | `AC-3 the change exits 1 when the statement fails, and closes` | program run |
| AC-5 | `AC-5 the loop is otherwise as it was` | scan |
| AC-1, AC-5 | `AC-1 AC-5 the loop around the programs is exactly as pinned: no extra node argument, breaks, cd and 2>/dev/null kept` (added after review) | scan |
| AC-5 | `AC-5 nothing between the export and the loop unsets, un-exports or reassigns NEO4J_PASSWORD` (added after review) | scan |
| AC-6 | `AC-6 story 16's sweep has no node -e allowance for the entrypoint, and keeps the set-initial-password one`, and story 16's own suite, which fails on an allowance that matches nothing | scan |
| (control) | `the program finder and the expansion catch the forms they are for` | scan (control) |
| AC-7 | container starts with this branch's entrypoint mounted, process lists sampled | live, evidence in the review |
| AC-8 | the whole registry, read with `npm run gate:status` | gate, evidence in the review |
| AC-9 | `git diff --name-only` against the base names nothing under the protected paths | manual, evidence in the review |

## Edge cases

- [x] **The passwords.** Plain; a single quote, which today breaks the JavaScript of the sign-in check; a space;
      shell and glob characters; non-ASCII letters; and `"`, `$`, `` ` `` and `\`, which the conf refuses but the
      programs must still pass through untouched.
- [x] **The other `node -e`.** The entrypoint converts the owner's pubkey with a third `node -e`. The two programs
      are picked by `require('neo4j-driver')`; AC-1 reads all three.
- [x] **Escaped quotes in the program.** The finder stops at the first unescaped `"`, so `\"` inside a program stays
      in it, as bash reads it. The control checks this and the line number.
- [x] **A refused sign-in or statement** exits 1 and closes what it opened, so the loop goes on to its next try.
- [x] **The export.** `node` sees the password only if the entrypoint exports it before the loop; AC-5 checks that.

## Known limits

- **The stand-in is not Neo4j.** Whether Neo4j accepts `FROM $old TO $new` as parameters, and whether a password
  with a `'` signs in, is shown only by the live check (AC-7).
- **The loop's timing and order** are read from the source text, not run.
- **A program that reads the password from a file or another variable** would pass AC-1 and fail AC-2 or AC-3 only
  if the value differs; the stand-in sees the value, not where it came from.
