# Review of Story 19, the container start stops giving the Neo4j password to `node` on a command line

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-10
**Diff:** commits `64210b5cd` (story, test plan), `b6d063298` (tests) and `feb108076` (the change), over base `13e1a99ae`.
**Story:** `engineering-team/stories/security-auth-exposure/19-container-start-password-off-node-command-line.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/19-container-start-password-off-node-command-line.test-plan.md`
**ADR:** none
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The change is right, and the fixes are in the tests. Both `node -e` programs read
`process.env.NEO4J_PASSWORD`; the ALTER passes `old` and `new` as parameters; `\$old` and `\$new` reach Cypher as
`$old` and `$new`. `NEO4J_PASSWORD` is set at the top of the entrypoint, exported before the loop and never
reassigned, unset or sourced again before it, so the background subshell's `node` sees it on every path. The
installed driver is neo4j-driver 5.28.1, whose `session.run(query, parameters)` takes the parameters as given; the
image runs Neo4j 5.26, where `ALTER CURRENT USER SET PASSWORD FROM $old TO $new` with parameters is the documented
form. Tries, pause, messages, exit codes, address and database are unchanged.

The suite left eight mutations alive (the table below). The one that matters most is the story's own hazard: AC-1 read
only the text between the program's quotes, so `node -e "…" "$NEO4J_PASSWORD"` passed both this suite and story 16's
sweep.

## Quality gates (run by the reviewer)

- [x] `node test/entrypoint-password-off-node-command-line.test.js`: 9 passed, 0 failed, on a copy of HEAD.
- [x] `node test/no-password-on-a-shell-command-line.test.js`: 88 passed, 0 failed, on the same copy.
- [x] Mutations: 38 on the entrypoint and 7 on the suite's helpers, one at a time, both suites run for each. 37 killed,
      8 survived.
- [ ] Full gate, Docker and a real Neo4j: not run, by brief. AC-7 and AC-8 are the builder's.

## Findings

1. **An extra argument to `node` passes (mutation 34).** AC-1 reads the program's text only. Fix: pin the loop's shell
   text around the programs.
2. **The export can be undone unseen (16, 17).** AC-5 checks that an `export` line names the variable, not that
   nothing after it unsets or un-exports it.
3. **The loop's other parts are unchecked (27, 28, 31, 32).** Neither `break`, nor the `cd` that lets `node` find
   `neo4j-driver`, nor `2>/dev/null`. Without the `cd` the default password stays.
4. **`same()` is untested (T6).** If it always said yes, the parameter and credential checks would pass anything.

## Public-repository check

No person's name, no task id, no host. The exposure is described as visible in the process list.

## Live check (builder)

Throwaway containers of the current image, with this branch's `docker/entrypoint.sh` mounted over the image's own for
the branch side; the image's copy is byte for byte the base's. Password `s19'…` (holding a single quote) unless
noted. The host's and the container's process lists were sampled every 50 ms during each start. Containers, volumes
and network named `s19-*`, all removed after.

| Start | Side | Loop message | Configured password | `neo4j`/`neo4j` | Process lines holding the password, other than `set-initial-password` |
|---|---|---|---|---|---|
| A fresh | base | none | signs in | refused | 29 |
| A fresh | branch | ready | refused: "too many times in a row" | locked out the same | 0 |
| B default-password volume | base | none | signs in | refused | 33 |
| B default-password volume | branch | ready | signs in | refused | 0 |
| C restart, password set | base | none | signs in | refused | 25 |
| C restart, password set | branch | ready | signs in | refused | 0 |
| D default password, `set-initial-password` skipped | base | none | **refused** | still the default (locked out) | 32 |
| D default password, `set-initial-password` skipped | branch | **password changed** | signs in | refused | 0 |
| A2 fresh, again | branch | none | signs in | refused | 0 |

- **B does not run the change.** Neo4j applies `set-initial-password` to a database whose `neo4j` user still has the
  default password, so both sides pass B through that, not through the loop. D hides `set-initial-password` behind a
  stand-in `neo4j-admin` first on `PATH`, so the loop's change from the default runs against Neo4j itself: the base
  leaves the instance on the default password (the quote breaks its program), the branch changes it.
- **Every leaking line on the base is one of the two `node -e` programs**, the password in the sign-in check's text.
  On the branch, the only process lines holding the password are `neo4j-admin dbms set-initial-password`, kept by the
  story.
- **A's refusal on the branch did not come back.** A2 and a further fresh start signed in, and Neo4j's security log on
  three fresh starts (two base, one branch, password without a quote) held no failed sign-in. The refusal in A came
  a few seconds after the loop had printed its ready line and stopped; its cause is not known.
- **The loop often prints no message on a fresh start**, on the base as well: with a password without a quote, the
  base printed none on either of two fresh starts. On those starts the password is set by `set-initial-password`
  either way. This is older than the story and is left as it is (AC-5 keeps the loop's timing).

## Gate (builder)

`npm test` then `npm run gate:status` on `feb108076`: 560 of 560 suites ran, 10626 passed, 3 failed, 670 skipped. The
failures are all in `router-stream-limit-on-connect`, which uses GNU `sed` options and fails the same way on the base
on macOS. AC-8 holds.

## AC-9

`git diff --name-only 13e1a99ae..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`,
`docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Mutation table

| Mutation | Result before the fixes |
|---|---|
| password back in the check's text; pasted into the ALTER | killed (AC-1, AC-2, AC-3; story 16) |
| `old`/`new` values swapped; `$old`/`$new` swapped; `$` unescaped | killed (AC-3) |
| database `neo4j`; no database | killed (AC-3) |
| a `close` dropped (check, change); wrong exit codes | killed (AC-2, AC-3) |
| `NEO4J_PASSWORD` dropped from the export | killed (AC-5) |
| `unset NEO4J_PASSWORD` before the loop | **survived** |
| `export -n NEO4J_PASSWORD` in the subshell | **survived** |
| 3 tries; `sleep 20`; ready message changed; not in the background | killed (AC-5) |
| wrong user; wrong port; wrong variable name; wrong default; `ALTER USER` | killed (AC-2, AC-3) |
| `break` after the ready line removed; after the change removed | **survived** |
| `cd …/brainstorm &&` dropped | **survived** |
| `2>/dev/null` dropped | **survived** |
| password echoed in the ready message | killed (AC-5) |
| `"$NEO4J_PASSWORD"` added as an argument after the program | **survived (both suites)** |
| `set-initial-password` removed | killed (AC-5; story 16) |
| `env NEO4J_PASSWORD="$…" node -e` | killed (story 16) |
| finder ignores `\"`; expansion without the password; line off by one | killed (control) |
| single-quote expansion; finder finds one; stand-in never fails | killed (AC tests) |
| `same()` always true | **survived** |

## Fixes

- **Findings 1 and 3:** a new test pins the loop's shell text whole, each program's body cut out
  (`LOOP_SKELETON`), so an argument after a program, a dropped `break`, `cd` or `2>/dev/null` fails it.
- **Finding 2:** a new test reads the lines between the export and the end of the loop and fails on any `unset`,
  `export -n`, assignment or declaration of `NEO4J_PASSWORD`.
- **Finding 4:** the control test checks that `same()` tells `{a:1}` from `{a:2}`, and that the skeleton keeps an
  argument after a program.
- **Re-run:** the same 45 mutations against the fixed suite: none survived. Suite 11 passed, 0 failed; story 16's
  sweep 88 passed.
