# Review: hotfix — the concept picker no longer hangs when a concept's name is not a string

**Reviewer:** Claude (acting as Reviewer, fresh context)
**Date:** 2026-12-05
**Diff:** `git show 84738aaad` (one commit on `origin/staging` `c7fc19fec`, branch `fix/concept-picker-hangs-when-merge-throws`), reviewed on a clean tree.
**Path:** hotfix outside the cycle (`workflows/0-intake.md` step 3: operator present, trivial change), chosen by the owner. No story, ADR or test plan; the defect is OPEN.md row `2026-12-04-concept-picker-hangs-when-merge-throws`. This file is the record, in the non-numbered form.

## What I ran

- `node test/graph-only-concepts-in-tapestries.test.js`: 25 passed, 0 failed, 1 skipped (H1, live). `create-tapestry` 22/0, `add-a-concept-to-a-tapestry` 23/0, `take-a-concept-back-out` 22/0. `bash scripts/harness-lint.sh`: clean, 0 violations.
- Browser spec `tests/brainstorm/tapestry-graph-only-concepts.spec.js`, Chromium, one worker, against the preview at `:4183`: 6 passed. The served bundle `index-DUgtJR9i.js` holds both halves of the fix, and a build of a `git archive 84738aaad` scratch copy produced the same bundle name.
- **The full `npm test` gate was not run; it is left to CI's `stack-free` job on the PR.** Lint, typecheck, build: not configured.
- Old against new `optionFromHeader` (`c7fc19fec` vs `84738aaad`) over 32,768 header shapes: the 12,288 with string or absent names give identical options. Of the 20,480 with a non-string name field, 14,208 differ, in `name` only; the new name is always a non-empty string.
- Mutants, in scratch copies only (Node suite; browser on a build of each, served on another port):

| Mutant | P12 | S8 | G6 |
|---|---|---|---|
| (a) name coercion reverted | fails | passes | fails at the search-box fill, after the loading assertion passes |
| (b) `finally` removed, the clear back at the end of the `try` body | passes | fails | **passes** |
| (c) `catch` removed | passes | fails | **passes** |
| both files as at `c7fc19fec` | fails | fails | fails on the loading assertion, as the commit message says |
| the clear in `finally` inverted to `if (cancelled)` | passes | **passes** | not built |
| the merge moved out of the `try`, `catch`/`finally` text kept | passes | **passes** | not built |

- Reviewer probe (scratch spec, not kept): a relay event with a `null` tag makes the merge throw. On this commit's build both the create page and the add-a-concept box show "Could not load concepts: Cannot read properties of null (reading '0')" and no "Loading concepts…". The probe fails on mutants (b) and (c) and on the pre-fix build.

## Does it fix the defect, and only that

Yes. `conceptOptions.mjs:52` makes the name a string, so the sort at `:88` cannot throw on it and the concept is still offered under `word.name` or its d-tag. `useConceptOptions.js:31–52` shows the error and clears loading on any throw (probe above). Skipping the state updates when `cancelled` is right: a cancelled run is either unmounted or superseded by a run that owns the loading state, and the pre-rewrite hook (`2dac868c1`) did the same. That last point is from reading; no test drives the cancelled path. `ConfigContext.jsx:30–33` sets `taPubkey` once, so in practice only unmount cancels. No secrets, debug code, TA literal, new tooling or concept-definition change. Scope is the four files named.

## Findings

### Blocking
None.

### Non-blocking
1. **`test/graph-only-concepts-in-tapestries.test.js:481–488` (S8)** — a pattern match on the hook's source. It proves a `catch` that mentions `setConceptsError(` and a `finally` that mentions `setConceptsLoading(false)` exist. It does not prove the `try` encloses the merge or that the clear runs (last two mutant rows). G6 cannot reach the hook's guard, because the name coercion removes the only throw its data causes. So no kept test executes the `catch`/`finally`. Ask: keep a browser test in the shape of the probe (a relay event whose `tags` holds a `null`; expect the error text and no "Loading concepts…"); add it to row `2026-12-04-tapestries-8-review-test-gaps` or a new row.
2. **`ledger/2026-12-04-concept-picker-hangs-when-merge-throws.md:6–7`** — the row is still `OPEN` and does not name the commit. Intake step 3 asks for a trace naming the commit. Ask: set `DONE` and name `84738aaad` (or the merge) before the PR merges.
3. **`ui/src/pages/tapestries/useConceptOptions.js:21,25`** — a different hang, not introduced here: loading starts `true` and the effect returns early without a TA pubkey, so when `/api/assistant/pubkey` fails the create page stays on "Loading concepts…" with no error (probe: loading shown 1, error shown 0). Ask: a ledger row.
4. **`ui/src/pages/tapestries/conceptOptions.mjs:48–49`** — unchanged by this commit: a non-string `oSlugs.singular` or `word.slug` passes through. No throw and no hang, but creating a tapestry with such a concept published a node `slug: {"x":1}` and an import `39999:<TA>:[object Object]-concept-graph` (probe, mocked publish). `:38–42`: a non-string naming field puts `[object object]` in the search text. Ask: a ledger row; coerce as the name now is.
5. **`ui/src/pages/tapestries/conceptOptions.mjs:59`** — the remaining throwers in the merge are a relay event whose `tags` is not an array, or holds a `null` entry (29 malformed shapes tried; these 3 threw). The hook now turns each into a shown error, not a hang; one such event still hides every concept. A relay should not hold such an event. No ask beyond finding 1.

### Harness friction
None.

## Verdict
**PASS**

## After the review (added by the committing session, 2026-12-05)

- Non-blocking 1: a kept browser test now runs the hook's `catch` and `finally`: G7 in `tests/brainstorm/tapestry-graph-only-concepts.spec.js` (a relay event with a null tag; expects the error text and no "Loading concepts…"). 7 of 7 pass against the fixed build. Its failure before the fix rests on the reviewer's probe of the same shape, not on a run of G7 itself.
- Non-blocking 2: OPEN.md row `2026-12-04-concept-picker-hangs-when-merge-throws` is DONE and names commit `84738aaad`.
- Non-blocking 3 and 4: filed as OPEN.md rows `2026-12-05-picker-loads-forever-without-ta-pubkey` and `2026-12-05-non-string-slugs-reach-published-tapestry`.
- Non-blocking 5: no change, as the review asked for none.

