# Review: Story 1 — Make a new element, and the pieces every change shares

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff 7ddb6c045..HEAD` on branch `A12.5-new-element` (story 13b6a2d7f, ADR 9deb232b0, tests eef6a2706, implementation 0f7d0455f). 7ddb6c045 is the design commit the branch sits on; it is reviewed only where 0f7d0455f repairs its words (X108, X134).
**Story:** `engineering-team/stories/tapestry-explorer-change/1-make-a-new-element.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0001-make-a-new-element-and-the-shared-change-pieces.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-change/1-make-a-new-element.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [x] **The suites this story touches, one by one** (`node <file>`), on HEAD 0f7d0455f: every one passes.
  - `test/tapestry-explorer-change-lib.test.js` 13 passed, 0 failed.
  - `test/tapestry-explorer-new-element.test.js` 14 passed, 0 failed.
  - `test/operations/graph/create-element.test.js` 44 passed, 0 failed (CE62 to CE64 among them).
  - `test/operations/graph/update-node.test.js` 47 passed, 0 failed (UN54 among them).
  - Every `test/tapestry-explorer-*.test.js` (58 files): each 0 failed, including the suites the design commit broke (word, fields, wiring, lib, concept, marks, page).
- [x] **`npm test`, the full gate, on HEAD** (the main checkout). `npm run gate:status -- --label reviewer-explorer-change-1`:
  `20261215T054029Z-458531-3693 [reviewer-explorer-change-1] … on 0f7d0455+dirty — FAIL, exit 1, 12399 passed, 563 failed, 243 skipped, 698/698 suites`. (`+dirty` is two untracked files outside the diff, `.envrc` and `sample-tl-list-items.json`.) 177 suites fail. None of them is a suite this story adds or changes.
- [x] **`npm test` on the base, 7ddb6c045, for comparison** (a detached worktree of the base, same machine, same node_modules). `npm run gate:status -- --label reviewer-base-7ddb6c045`:
  `20261215T055514Z-764080-aa65 [reviewer-base-7ddb6c045] … on 7ddb6c04+dirty — FAIL, exit 1, 12497 passed, 479 failed, 243 skipped, 696/696 suites`. 97 suites fail.
- [x] **The comparison, suite by suite: no failure on HEAD comes from this diff.**
  - **104 suites fail on HEAD only by one extra failure, "left process.env changed (6 keys)"** or "changed process.env when it loaded". The cause is the gitignored `.env` in the main checkout, which the base worktree doesn't have (its values were not read). With that one failure set aside, each of those suites has the same number of failures on both commits. `suite-env-changes` (3 failures on HEAD) passes at HEAD in a worktree without `.env`: 18 passed, 0 failed.
  - **Fixed by this diff:** 7 Explorer suites fail on the base (19 tests: `tapestry-explorer-fields` 12, `-word` 2, `-concept`, `-concept-lib`, `-lib`, `-marks`, `-word-lib` 1 each), all from the design commit's X108 and X134 words. All pass on HEAD.
  - **Noise:** four brain suites move by one in both directions (`structures-the-brain-can-trust` 4 on HEAD vs 3; `operational-direction` 1 vs 2; `teach-it-what-matters` 2 vs 3; `the-brain-survives` 4 vs 5). Run alone, `structures-the-brain-can-trust` gives the same three live-stack failures (H1, H3, H6) on both commits.
  - **`my-assistants-page`** fails on both (on HEAD it was not run because `.env` changed process.env when it loaded; on the base, 2 failures).
  - Everything else (the tag, pin, TL and relay suites that need the live stack or a publish policy) has the same number of failures on both commits (compared by count per suite, not by test name).
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] UI build: `vite build` into a scratch directory (not `dist/`) succeeds, so the new JSX and the `@tapestry/explorerChange` alias compile for the browser.
- [ ] `npm run test:playwright`: not run. The story's page behavior is covered by the stack-free page suite (`test/tapestry-explorer-new-element.test.js`); the human made an element through the form on a test instance ("Thomas Nagel" under the concept philosopher).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped (the vite check above is a spot check, not a gate)._

## Spec adherence

| Criterion | Where it is built | Test | Holds? |
|---|---|---|---|
| AC1 Who sees the control | `explorerChange.canChange`; `ElementsTable.jsx` head row; `role` from `ExplorerPage.jsx` through `ConceptPage.jsx` | CL2, NE1 | yes |
| AC2 The form | `ChangeForm.jsx`, `FieldInput.jsx`, `Chooser.jsx`, `NewElementForm.jsx`; `formFields`, `slugOf` | CL3–CL5, NE2–NE4, NE9 | yes, but see Blocking 1 (Enter in the chooser's filter box) |
| AC3 Made | `useChange.js`, `ToastContext.jsx`, `Toast.jsx`; `read.retry()` in `ElementsTable.jsx` | CL6, CL7, NE5–NE7 | yes |
| AC4 Already made | `NewElementForm.jsx` (CH37 toast, no re-read) | CL7, NE8 | yes |
| AC5 Fields that need a change | `ChangeFailure.jsx`, `problemLine`, `problemTargets` | CL8–CL10, NE10, NE11 | no: the count in CH44 counts problems, not fields (Blocking 2) |
| AC6 The operations report each keyword | `_schemas.js` `problemDetail`/`detailsOf`/`throwFindings`; `refusal.js`; `openapi.js` | CE62–CE64, UN54 | yes; the `error` text and exit code are unchanged, the refusal gains one key |
| AC7 Any other refusal | `answerOf`; `ChangeFailure.jsx` held / unreached / refused | CL7, NE12 | yes |
| AC8 Looks and reach | `explorer.css` change block | NE14 (source checks) | source rules hold; Light/Dark and 760 px not checked by eye in this review |
| CH63 / X108 (approved at the design gate) | `ElementsTable.jsx` empty state by `canWrite` | NE13 | yes |

- No criterion is silently dropped.
- Nothing is built that the story leaves out (no name-taken box, no "Save anyway", no set input, no signing).

## The design commit's words, repaired

- `WORDS.X108` now equals the words file's X108 row (`tapestry-explorer-design-words.md:890`), and `WORDS.X134` equals "Concepts {name} is an element of" (row 939). Checked by reading both.
- `WordConcepts.jsx` fills X134 with the word's name (`named(name)`, falling back to X84), and `WordOverview.jsx` passes `data.node.name`. The strict verb "is an element of" is used.
- The words-file edit (row 939) only turns a quoted note into italics, so the words reader sees one string. The text of the string is unchanged.
- The suites the design commit broke (W2, CW2, WL20, CG12, WP10, WP15, WF1 to WF12, MK13) all pass on HEAD.

## The test corrections made during Implementation (test plan, last section)

| # | Change | Verdict |
|---|---|---|
| 1 | `cardRegion` in `test/tapestry-explorer-word.test.js` matches a title holding `{name}` with any non-empty name | **Legitimate.** `wordCard` has already found the card by the page's own name; this helper only checks the status region sits after that title. |
| 2 | NE11 presses the CH53 control inside weight's own lines, not the first in the form | **Legitimate, and tighter.** The old query hit the panel's control, so it was testing the wrong thing. |
| 3 | NE14 accepts `height: var(--control-h)` as 44 px | **Legitimate.** `--control-h: 44px` in `explorer-own-tokens.css:7`. |
| 4 | NE14 reads the toast link colors as `--link` (Light) and `--aurora-purple` (Dark) | **Legitimate.** Inside `.explorer`, `--link` is `#a78bfa` and Dark does not redefine it (`explorer-tokens.css:10`, 288–292); `--aurora-purple` is `#7237ff`. So Light gets #a78bfa and Dark gets #7237ff, as the guide asks. T8 forbids color literals in `explorer.css`. |
| 5 | Wiring S4 lets `useChange.js` alone send POST, and adds describe-concept and create-element to the address list | **Legitimate.** It is scoped to one file and one method. A POST from any other file still fails. |
| 6 | The toast's live region exists only while a toast does (a code change, not a test edit) | **A deviation from ADR Decision 9**, recorded only in the test plan. See Non-blocking 1. |

None of the five test edits weakens what its test checks.

## ADR adherence

- [x] Files match the ADR's implementation notes: `explorerChange.js` (pure CJS, no requires), the alias in `ui/vite.config.js` (plus its `commonjsOptions.include` entry), the eight page parts, the three changed pages, `_schemas.js`, `refusal.js`, `openapi.js`.
- [x] Layering: the rules live in Node-testable `src/lib/explorerChange.js`. `ChangeForm`, `FieldInput`, `Chooser`, `ChangeFailure`, `useChange` and the toast know nothing about elements. Only `NewElementForm` does.
- [x] No new dependencies.
- Small deviations, each harmless, listed under Non-blocking: the toast's live region (1), the hint falling back to the property's description (2), `params.source` on a value-not-allowed problem (3).

## Concept-graph integrity

- [x] No concept handle is written in the diff. Every read goes through an operation (`describe-concept`, `list-elements`, `list-concepts`, `create-element`) by tapestryKey.
- [x] No hardcoded assistant (SBA) pubkey: no 64-hex literal anywhere in `src/` or `ui/` of the diff.
- [x] No concept definition changes, so no firmware reinstall (the ADR says the same).
- [x] **Operations the diff depends on all exist at the base 7ddb6c045:** `create-element` (added 2026-11-16), `list-elements` (2026-11-15), `describe-concept` and `list-concepts` (both 2026-12-09). An instance running a server image older than 2026-12-09 lacks the last two. There the form's fields area shows the X43 failure panel and the chooser's concept names fall back to X84, while making an element by its name alone still works (the operation still refuses missing required fields). This matches the human's test-instance report and is an environment gap, not a defect of this diff.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging or `console.log`.
- [x] No commented-out code.
- [ ] Error paths and edge cases: two misses, Blocking 1 and Blocking 2.
- [x] Concurrency: `useChange` runs one call at a time (`busy` ref), and its `live` ref drops a late state update after unmount. Every control is disabled while sending. The toast clears when a change starts, so a late second make cannot leave the first toast up.
- [x] Security: the write goes through the operations' web route, which checks the caller's role again (`http.js`) and takes only `application/json` (415 otherwise), so a plain cross-site form cannot post it. No operation message, design number or command name reaches a page (`answerOf` drops `error`).
- [x] Architecture invariants: the control shows only to roles the operation itself allows (`owner-and-admins`), and the operation stays the only judge of the change (no Explorer-side rule). No per-POV state is stored. Nothing destroys local graph state.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.
- [x] Strict wording: X134 and CH31 use "is an element of" / "the elements of".
- [x] UI strings name the thing: every new string is quoted from the words file by id. CH47's "it" is the words file's own text.
- [ ] No assignees in harness docs: see Non-blocking 6.

## Product-guide adherence

- [x] Every CH string in `WORDS` equals the words file's row (CW1, and the W2 check in `tapestry-explorer-lib.test.js`). CH44one is the owner-approved singular.
- [x] The problem lines follow the guide's table "How the Explorer words a problem": required, type (CH24's words), enum/const, format with the fixed example table, the limits in the test plan's words, the enumerated-field sentence, the example/description hint, and the fallback with CH53.
- [x] Tokens only in `explorer.css` (T8 passes); 44 px controls; no motion in the toast; the invalid edge is the 2 px body color; the failure panel is the only red.

## Findings

### Blocking

1. **`ui/src/pages/explorer/Chooser.jsx:30-36`, with `ui/src/pages/explorer/ChangeForm.jsx:29`.** The chooser's filter box ("Filter the choices", CH30) is a one-line input inside the change form, and the chooser handles only Esc. So Enter in the filter box triggers the browser's implicit form submission: the submit button's click handler runs and **sends `create-element`**. A reader who types "gold" and presses Enter to pick Golden Retriever makes the element instead, with the field still empty. That is an unasked-for write, and the Explorer cannot delete yet (A12.14). The story's "Enter in a one-line input presses the filled button" is about the form's own inputs, not a filter inside a floating chooser card. Found by reading the code; no test covers Enter in the filter.
   **Asked change:** Enter in the chooser's filter box must not submit the form (for example, `preventDefault` on Enter in the chooser's `onKeyDown`; choosing the single remaining row on Enter is optional and not asked). Add a page test: Enter in the filter sends no POST.

2. **`ui/src/pages/explorer/NewElementForm.jsx:169`** (`count={answer.kind === 'fields' ? answer.problems.length : 0}`), read by `ChangeFailure.jsx:59`. CH44 says "{n} fields do not fit … Change the {n} fields", but `n` is the number of *problems*. ajv runs with `allErrors: true` (`_schemas.js:184`), so one field often has several problems. Reproduced with `problemsOf` + `problemDetail`:
   - `{ type: 'string', enum: [...] }` given a number gives `[dog.size type, dog.size enum]`, so the panel reads "2 fields do not fit" with one field marked;
   - `{ maxLength: 3, pattern: '^[a-z]+$' }` given "ABCDEFG" gives `[dog.nick maxLength, dog.nick pattern]`, the same.
   
   The type-plus-enum case is ordinary for any enumerated text field, so this is not a rare edge. The page then states a false count and picks CH44 over CH44one wrongly.
   **Asked change:** count distinct places: each input with a problem counts once, plus each problem that stands in the panel. Name counts once. Add a page or lib test with two problems on one field that reads CH44one.

### Non-blocking

1. **`ui/src/pages/explorer/ToastContext.jsx:34-35`.** The live region (`role="status"`) is mounted together with its content, not kept in the page empty as ADR Decision 9 says. A live region added with its text already inside is not reliably announced by every screen reader, and the guide's "so assistive technology reads it once" depends on it. The cause is real (the page suite's P16 rule against empty elements outside aria-hidden), but it was recorded only in the test plan, not as an ADR amendment, and no screen reader was tried. The `.explorer-toast-region:empty` rule at `explorer.css:2722` is now dead. Optional: amend ADR 0001 Decision 9 to say what was built, and check the toast once with a screen reader (or keep an `aria-hidden`-safe empty region that P16 allows).
2. **`src/lib/explorerChange.js:90`.** A field's hint falls back to the property node's `description` when its JSON Schema entry has none. ADR Decision 3 and the guide take the hint "from the JSON Schema" only. It's harmless and arguably helpful; record it, or drop the fallback.
3. **`src/operations/catalog/graph/_schemas.js:267`.** A value-not-allowed problem's `params` carries `source` (`{ concept, name, superset }`) beyond the ADR's `{ values, reasons }`. It is useful for the enumerated sentence, but `openapi.js`'s `problems` description doesn't mention it. Optional: name it there.
4. **`src/lib/explorerChange.js:106`.** The diacritic range is written as two literal combining characters (`[̀-ͯ]`), which most editors render as nothing. I checked it is U+0300–U+036F, the same as `dtag.js`, and CL3 holds the two equal. Optional: write `̀-ͯ` as `dtag.js` does.
5. **`product-team/guides/tapestry-explorer-design-words.md:939`.** An engineering commit edits a product-team guide. The edit is one typographic change approved at the test-design gate, and it changes no string. Noted only because engineering normally does not write into `product-team/`.
6. **`engineering-team/stories/tapestry-explorer-change/1-make-a-new-element.test-plan.md:24`.** "since Avi's A12.2 work will cover it" says who builds a Loom task. Harness docs keep ownership on Loom. Optional: "since the A12.2 work will cover it". (The epic's "open for David's review on pull request #465", `epics/tapestry-explorer-change.md:34`, names a design reviewer, not a builder, so it is not an assignment.)

### Harness friction

1. **Running the full gate in the main checkout counts a local `.env` against 104 suites.** The gitignored `.env` makes each of them "leave process.env changed" (the same six keys), which the gate counts as that suite's failure, so a reviewer sees 177 failing suites where the code accounts for 97. Getting a verdict took a second full run on a worktree of the base and a suite-by-suite diff (about 30 minutes in all). Worth an OPEN.md `meta` row: either the gate ignores keys a local `.env` adds, or the README's gate guidance tells reviewers to run from a clean worktree.

## Verdict

**CHANGES_REQUESTED**

Two blocking issues, both small and both in the page layer: Enter in the chooser's filter box makes the element (Blocking 1), and the fields panel's count counts problems instead of fields (Blocking 2). The server change, the shared rules, the words, the design-commit repair and the five test corrections all hold.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. (Not applicable: CHANGES_REQUESTED. The story stays Approved.)
- [ ] Completion detection: not applicable until a PASS. The book `tapestry-explorer-change` has eight acceptance bullets and this story covers only part of the first, so it will not look complete after this story in any case.
