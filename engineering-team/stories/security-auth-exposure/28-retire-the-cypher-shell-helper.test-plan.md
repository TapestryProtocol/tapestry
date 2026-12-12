# Test Plan: Story 28: Retire the cypher-shell helper

**Story:** `engineering-team/stories/security-auth-exposure/28-retire-the-cypher-shell-helper.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with amendments
to ADR 0007 and ADR 0008
**Book:** none yet
**Date:** 2026-12-11
**State:** done. `test/cypher-shell-helper-retired.test.js`, registered after story 27's suite; 13 tests after the
review's fixes.

## Coverage map

The new suite reads the tree with `git ls-files` and `fs`, loads `answer-failure.js` and `process-label.js`, and runs
no script.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | `AC-1 the helper and its stand-in are not in the tree or in git's list of files` | scan |
| AC-1 | `AC-1 no JavaScript under src/, lib/, bin/ or test/ requires the helper or its stand-in` | scan |
| AC-1 | `AC-1 the require patterns catch each spelling of a require of the two files` | scan (control) |
| AC-2 | `AC-7 no file starts cypher-shell` and the other AC-7 tests in `test/one-helper-runs-cypher-shell.test.js` | scan |
| AC-2 | `AC-2 story 13's scan allows no file to start cypher-shell` | scan |
| AC-2 | `AC-2 the scan flags a start planted at the helper's old path and in process-label.js` | scan (control) |
| AC-3 | `AC-3 answer-failure.js does not name CypherShellError` | scan |
| AC-3 | `AC-3 an error named CypherShellError with a listed reason gets unexpected, and a FixedFailure keeps its reason` | unit |
| AC-3 | the `answer-failure` and failure-answers suites | suite runs, evidence in the review |
| AC-4 | `AC-4 the cypher-shell label stays, and a registry task runs a shell script that starts the program` | unit + scan |
| AC-5 | `AC-5 the child_process stand-in has no cypher-shell behaviour` | scan + unit |
| AC-5 | `AC-5 the suites of stories 25 and 26 have no record-before mode and no run of the old code` | scan |
| AC-5 | the suites of stories 13 and 22 to 27 and `answer-failure`, each run alone | suite runs, evidence in the review |
| AC-6 | `AC-6 ADR 0007 and ADR 0008 each have an amendment for this story` | scan |
| AC-6 | `AC-6 no living doc or source names the helper's file or exports as present` | scan |
| AC-6 | `AC-6 each path left out of the search is there, the list is the pinned one, and test/ and src/ are searched` | scan |
| AC-7 | the registry, read with `npm run gate:status` | gate, evidence in the review |
| AC-8 | `git diff --name-only` against the base names nothing under the protected paths | manual, evidence in the review |

## The requires

A require of the helper is `require(…)` or `require.resolve(…)` whose argument holds a path ending in
`lib/cypher-shell` or `lib/cypher-shell.js`, given directly, through `path.join`, or through a constant that holds it;
the stand-in's is the same for `helpers/cypherShellStandIn`. The calls and constants are found in the source with its
comments and literal text blanked (`codeOnly` from `test/helpers/failureAnswersScan.js`, which keeps every offset), so a
require written inside a string, as a control in story 13's and story 27's suites, is not one. Each argument is then
read from the source at the same offsets.

## The living docs

The search for AC-6 reads every git-tracked text file for `lib/cypher-shell`, `runCypherShell`, `CypherShellError` and
`cypherShellStandIn`, leaving out the history records the story lists (`engineering-team/stories/`, `reviews/`,
`decisions/`, `audits/`, `ledger/`, `docs/loom/`), `node_modules`, this suite, and eight test files by name: the ones
that name a retired term to check it is gone or to recall how a fixture was recorded. The list is pinned, each entry
must exist, and the rest of `test/` is searched. A line that says the helper is gone (it holds `gone`, `deleted`,
`retired` or `removed`) passes.

## Controls

Each scan has a control that plants the thing it looks for and expects it found:

- AC-1: each spelling of a require of the two files, in a planted source.
- AC-2: a start of `cypher-shell` written at `src/lib/cypher-shell.js` and in `src/lib/process-label.js`, swept with
  story 13's `sweep`.
- AC-3: the old `reasonFor` line put back in a copy of `answer-failure.js`, loaded from a temp folder, gives the listed
  reason, so the unit test can tell the two apart.
- AC-5: a stand-in source with each removed behaviour put back is flagged.
- AC-6: a planted line naming `src/lib/cypher-shell.js` in a living doc is flagged, and the same line with `gone` is not.

## Mutations the review should try

Put the helper back; require it from a route; put the stand-in back under its old name; give the scan's allow-list its
old entry; keep `CypherShellError` in `reasonFor`; drop the label; drop the label check's registry read; put the
`cypher` flag, the default answer or the address refusal back in the stand-in; put `--record-before` back in either
suite; drop either amendment; name the helper as present in `docs/DEVELOPMENT.md`; touch a protected path.
