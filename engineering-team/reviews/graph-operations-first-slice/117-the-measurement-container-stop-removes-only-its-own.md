# Review: Story 117, the list-misfits measurement container's stop removes only its own container

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` (two commits over `35e6e8b03`: the story, test plan and failing tests `811fbe968`, the change `9a4137454`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `node test/measure-container-stop.test.js`: 5 passed, 0 failed.
- [x] `node test/no-password-on-a-shell-command-line.test.js`: 88 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] `bash -n scripts/measure/list-misfits/container.sh`: parses. shellcheck isn't installed here.
- [x] Failing first: run. With staging's `container.sh` and README put in place, MC1, MC3, MC4 and MC5 fail and MC2 passes, as the test plan says. Both files were put back.
- [x] A live run against docker 29.8.2, on four throwaway containers the reviewer made with `docker create` and removed afterwards: one unlabelled, one with start's label, one with another value of the label, and a name with no container. Section Live run has the answers.
- [x] 31 mutation runs in the worktree, one at a time, each file put back with `git checkout` after its run. `git status --short` was empty after the last. Section Mutations lists them.
- [x] The reviewer read the whole diff, the story, its test plan, `container.sh`, the README, the suite and its line in `test/registry.js`, and searched the repo for other callers of the script. There are none: the README's steps 1 and 6 are the only use.

## Spec adherence

- [x] **AC1.** `start` passes `--label "${LABEL_KEY}=${LABEL_VALUE}"` before the image (`container.sh:20`), so docker reads it as a label of the container.
- [x] **AC2, a labelled container.** `stop` reads the label with `docker inspect -f` (`container.sh:41`), compares it with `list-misfits` (`:45`), then runs `docker rm -f` and prints "removed" (`:49`, `:50`). Live: the labelled container was removed, exit 0.
- [x] **AC2, no container.** `inspect` fails, the `if !` branch prints "no container named ...; nothing removed" and exits 0 (`:41` to `:44`). Live: exit 0, nothing removed. See finding 1 for what else takes this branch.
- [x] **AC2, another label or none.** The message goes to stderr, names the container and the label, exit 1 (`:45` to `:48`). Live: both containers kept, exit 1.
- [x] **The bash holds under `set -euo pipefail`.** An assignment inside `if !` doesn't trip `set -e`, and `found` is set on both paths before line 45 reads it, so `set -u` is safe. The template reaches docker as `{{ index .Config.Labels "tapestry.measure" }}`: the inner quotes are escaped inside a double-quoted word, and only `${LABEL_KEY}` is expanded. `index` on a container with no labels prints an empty line and exits 0 (live), so an unlabelled container reaches the comparison and fails it.
- [x] **AC3.** `README.md:31` says `stop` removes only a container `start` made, and names the label.
- [x] **AC4.** The suite runs with no docker, and `test/registry.js:317` to `:319` registers it.
- [x] **Nothing else changes.** Six files: the script, the README, the story and plan, the suite, the registry.

## Live run

| Container | Real `docker inspect -f` | `stop` |
|---|---|---|
| no labels | an empty line, exit 0 | kept, "has no tapestry.measure=list-misfits label", exit 1 |
| `tapestry.measure=other` | `other`, exit 0 | kept, same message, exit 1 |
| `tapestry.measure=list-misfits` | `list-misfits`, exit 0 | removed, exit 0 |
| no such container | an empty line on stdout, "error: no such object" on stderr, exit 1 | "no container named ...; nothing removed", exit 0 |
| unlabelled, with `DOCKER_HOST` set to a socket that doesn't exist | (docker can't be reached) | "no container named ...; nothing removed", exit 0, and the container is still there |

The stand-in docker answers `inspect` as real docker does where the script can tell: the same stdout for a label, for another label and for none, and a non-zero exit for a missing container. Real docker also prints an empty line on stdout for a missing container, and words its error in lower case; the script reads the exit status only, so neither matters. The stand-in's `run` and `logs` answer what `start` waits for. Its `rm` always succeeds (finding 5).

## Findings

### Blocking

None.

### Non-blocking

1. **A docker that can't be reached reads as "no container".** `container.sh:41` hides `inspect`'s stderr and treats every failure as a missing container. With the daemon down, or a wrong `DOCKER_HOST`, `stop` prints "no container named X; nothing removed" and exits 0 while the container still exists (last row of Live run). Staging's `stop` failed loudly there, since `docker rm -f` exited non-zero. Nothing is removed, so the story's aim holds, but step 6 of a measurement can now report a clean stop that didn't happen. The stand-in has no such case, so the suite can't see it.

   Fix: keep `inspect`'s stderr, take the "no container" branch only when it says there is no such container, and otherwise print docker's error and exit 1. Add a stand-in answer for a docker that can't be reached, and a case that holds exit 1 and no "no container" line.

2. **`docker inspect` with no type also matches an image, a network or a volume of that name.** `container.sh:41` uses the bare form, which docker documents as looking across object types. Read, not run: the reviewer's live run was kept to containers. An image has `.Config.Labels` too. With an image of that name and no container, `stop` either says the "container" has no label and exits 1, where "no container" and exit 0 is the true answer, or, if the image has start's label (one made by `docker commit` from a measurement container would), goes on to `docker rm -f`, which fails and ends the script under `set -e` with docker's error. Neither removes anything.

   Fix: `docker container inspect`. Its error for a missing name is "No such container", which also gives finding 1 one phrase to match.

3. **The suite doesn't hold what `inspect` is asked.** The stand-in answers `inspect` from `FAKE_LABEL` whatever its arguments are (`measure-container-stop.test.js:35` to `:40`), and no case reads the logged `inspect` call. Three changes pass all five cases: `inspect` given the default name while `rm` gets `$NAME` (M13), another label key in the template (M14), and `.Config.Image` read in place of the label (M15). M13 is the bug the story is about: the label of one container read, another removed.

   Fix: have the stand-in answer the label only when the last argument is the name the case expects and the format names `tapestry.measure`, or assert the logged `inspect` line in MC2 and MC4.

4. **MC1 finds `--label` anywhere on the `run` line.** `measure-container-stop.test.js:70` uses `includes`. With the label moved after `neo4j:5.26`, docker hands it to the container's command and labels nothing, and MC1 passes (M3).

   Fix: assert that `--label tapestry.measure=list-misfits` comes before the image in the logged call.

5. **The stand-in's `rm` can't fail.** With `|| true` after `docker rm -f`, `stop` prints "removed" for a container docker refused to remove, and the suite passes (M24). Small: add a stand-in answer for a failing `rm` and hold a non-zero exit with no "removed" line, or leave it to review.

6. **MC5 holds one clause of the README's sentence.** The label can be misnamed (M29), "never removes another container" turned into "may remove" (M30), and "keeps any container without that label" into "removes" (M31), and MC5 passes. The test plan's MC5 row asks for the one clause, so this is the plan's choice. Holding the label's name in MC5 would cost one line.

7. **Small things.**
   - A container an older `start` made has no label. `stop` now keeps it and says "start didn't make it" (`container.sh:46`), which isn't true of that one. One README sentence would cover it: a container from before the label is removed by hand with `docker rm -f <name>`.
   - `stop` reads the label by name and removes by name. A container replaced between the two calls would be removed unread. Printing `{{ .Id }}` beside the label and removing that id closes it. The script is a one-person measurement tool, so this can be left.
   - M22: with `2>/dev/null` dropped, docker's own error line shows above "no container named ...". No case holds that stderr is quiet there. Finding 1's fix changes this line anyway.
   - The story's `**Status:**` is `Draft` and its four criteria are unticked.

### Left

1. `start` on a name already in use fails in `docker run` with docker's error, as on staging. The story doesn't change it.

## Mutations

31 runs: 26 of `container.sh`, 5 of the README. Each ran `node test/measure-container-stop.test.js`.

| # | Mutation | Result |
|---|---|---|
| M1 | `start`: the `--label` line dropped | killed, MC1 |
| M2 | `start`: the label's value as `other` | killed, MC1 |
| M3 | `start`: `--label` moved after the image | survived |
| M4 | `stop`: the label comparison dropped | killed, MC4 |
| M5 | `stop`: `!=` as `=` | killed, MC2 and MC4 |
| M6 | `stop`: the missing-container branch exits 1 | killed, MC3 |
| M7 | `stop`: the missing-container branch dropped, `inspect \|\| true` | killed, MC3 |
| M8 | `stop`: the wrong-label branch exits 0 | killed, MC4 |
| M9 | `stop`: the wrong-label message on stdout | killed, MC4 |
| M10 | `stop`: the wrong-label message without the name | killed, MC4 |
| M11 | `stop`: `rm` without `-f` | killed, MC2 |
| M12 | `stop`: `rm` given the default name | killed, MC2 |
| M13 | `stop`: `inspect` given the default name | survived |
| M14 | `stop`: `inspect` reads another label key | survived |
| M15 | `stop`: `inspect` reads `.Config.Image` | survived |
| M16 | `stop`: the "removed" line dropped | killed, MC2 |
| M17 | `stop`: refuses an empty label only, so another value is removed | killed, MC4 |
| M18 | `LABEL_VALUE` as `other`, in `start` and `stop` | killed, MC1 and MC2 |
| M19 | `LABEL_KEY` as `tapestry.measured`, in `start` and `stop` | killed, MC1 |
| M20 | `stop`: the missing-container line dropped | killed, MC3 |
| M21 | `stop`: the wrong-label branch removes, then complains | killed, MC4 |
| M22 | `stop`: `2>/dev/null` dropped from `inspect` | survived |
| M23 | The default name as `measure` | killed, MC4 |
| M24 | `stop`: `docker rm -f ... \|\| true` | survived |
| M25 | `stop`: the missing-container line without the name | killed, MC3 |
| M26 | `stop`: `docker ps -a` asked in place of `inspect` | killed, MC2 and MC3 |
| M27 | README: the new paragraph deleted | killed, MC5 |
| M28 | README: "removes only" as "removes" | killed, MC5 |
| M29 | README: the label misnamed | survived |
| M30 | README: "never removes another container" as "may remove" | survived |
| M31 | README: "keeps any container without that label" as "removes" | survived |

Killed 22, survived 9. Survived: finding 3 (M13, M14, M15), finding 4 (M3), finding 5 (M24), finding 6 (M29, M30, M31), finding 7 (M22).

M26 is killed only because the stand-in answers nothing to `ps`. A fix for finding 1 that asks docker another way needs the stand-in to answer it.

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. The change does what the story asks: against real docker, `stop` kept an unlabelled container and one with another label, removed the one with start's label, and removed nothing for a name with no container. The suite kills every change to the outcomes: which branch removes, each exit code, each message and its stream. The fixes worth making before merge are finding 1, since `stop` now reports a clean stop when docker can't be reached, and finding 3, since the suite passes when `inspect` reads one container and `rm` removes another. Findings 2 and 4 are one word and one assertion.

## On PASS

- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.

## Fixes

Made after this review, tests first: the tightened suite failed against the script as reviewed (MC2 to MC7), then passed with the fix.

| Finding | Fix | Held by |
|---|---|---|
| 1. Docker unreachable read as no container | `stop` takes the no-container branch only on docker's "No such container"; any other failure gives docker's error on stderr and exits 1. Checked live with a bad `DOCKER_HOST`: exit 1, nothing removed. | MC6 |
| 2. Bare `inspect` matched other objects | `docker container inspect`. | MC2 to MC4 (the logged inspect) |
| 3. The suite didn't hold what `inspect` was asked | The stand-in answers only `container inspect`; each stop case asserts one inspect, of the named container, reading `tapestry.measure`. | MC2 to MC4 |
| 4. `--label` anywhere on the run line | MC1 asserts it comes before the image. | MC1 |
| 5. The stand-in's `rm` couldn't fail | The stand-in fails `rm -f` on request. | MC7 |
| 6. MC5 held one clause | MC5 holds the sentence, the label's name and "keeps any container without that label". | MC5 |
| 7. A container from before the label; stderr on the missing branch | The README says how to remove an older container by hand; MC3 holds that stderr is quiet. The gap between inspect and rm is left, as the review allows. | MC5, MC3 |

The survivors were run again against the fixed suite, with four new mutants on the fix itself: 13 of 13 killed (M3, M13, M14, M15, M22, M24, M29, M30, M31; any error read as missing; bare inspect; an unreachable docker exiting 0; the by-hand note dropped).
