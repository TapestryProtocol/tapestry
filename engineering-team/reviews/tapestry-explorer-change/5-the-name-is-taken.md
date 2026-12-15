# Review: Story 5 — The name is taken

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff 8fe7189c3 0a0e0e755` on branch `A12.5-new-element-on-staging`: tests a9572b76c, the guide's one-line wording fix 5456a218f, implementation 0a0e0e755. The range also holds story 6's story and ADR commits (303609318, e955f9723), which are not reviewed here.
**Story:** `engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0005-the-name-is-taken.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.test-plan.md`
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md` "The name is taken"; words file CH38 to CH42, CH72, CH73; drawing `product-team/guides/tapestry-explorer-wireframes-phase2/NameTaken.dc.html`.
**Verdict:** CHANGES_REQUESTED (round 1); PASS (round 2, below)

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree at 0a0e0e755 that has no `.env` (its `+dirty` is the untracked `node_modules` symlink).

- [x] **The story's suites, one by one** (`node <file>`), at 0a0e0e755. Every one passes:

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/lookup-name.test.js` (LK1–LK9) | 9 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` (CL11–CL15, CW4 among them) | 19 | 0 |
  | `test/tapestry-explorer-name-taken.test.js` (NT1–NT10) | 10 | 0 |
  | `test/tapestry-explorer-new-element.test.js` (story 4) | 14 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4) | 11 | 0 |
  | `test/tapestry-explorer-lib.test.js` (W2) | 8 | 0 |
  | `test/operations/graph/loops-sweep.test.js` (SW24, SW40) | 40 | 0 |
  | `test/operations/catalog-counts.test.js` (CC7) | 15 | 0 |
  | `test/operations/graph/create-element.test.js` (the step-5 refactor) | 44 | 0 |

- [x] **`npm test`, the full gate, at 0a0e0e755.** `npm run gate:status -- --label reviewer-s5`:
  `20261215T140838Z-2876721-2b57 [reviewer-s5] … on 0a0e0e75+dirty — FAIL, exit 1, 12626 passed, 459 failed, 244 skipped, 705/705 suites`. 99 suites fail.
- [x] **`npm test` on the base 8fe7189c3, for comparison** (a second detached worktree, same machine, same `node_modules`). `npm run gate:status -- --label reviewer-base5`:
  `20261215T142507Z-3271448-3f7b [reviewer-base5] … on 8fe7189c+dirty — FAIL, exit 1, 12599 passed, 460 failed, 244 skipped, 703/703 suites`. 99 suites fail.
- [x] **The comparison, suite by suite (verdict and failure count, from the two run records): no failure comes from this diff.**
  - The two new suites, `operations/graph/lookup-name` and `tapestry-explorer-name-taken`, exist only at the head and pass.
  - `structures-the-brain-can-trust` fails on both, 4 at the head and 5 at the base: a live-stack suite that moves by one between runs (story 4's review saw the same).
  - Every other suite has the same verdict and the same failure count on both commits. The 99 failing suites are the tag, pin, TL, relay, export and brain suites that need the live stack or a publish policy.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] UI build: `vite build` into a scratch directory (not `dist/`) succeeds, so `NameTaken.jsx`, `useNameLookup.js` and the `@tapestry/explorerChange` additions compile for the browser.
- [x] **Browser smoke test (the main session's, checked by eye here).** Headless Chromium on the brain-fresh stack, reads only. Light and Dark at 1280 px, Light at 760 px, screenshots in `/tmp/claude-1000/s/600391402919/scratchpad/smoke5/`. I read `light-1280-Dante.png`, `light-1280-make-new.png`, `dark-1280-seneca.png` and `light-760-make-new.png`. They show CH42 with Open and no third choice ("seneca"), CH38 with Add and "Make a new" ("Dante"), the fields and "Make Dante" once chosen, the control reading "Making a new Dante" in the body color, and no sideways scroll. They also show Blocking 1, 2 and 3.
- [ ] Pressing "Add this {name} to {concept}" in a browser: not exercised (it writes). It is covered by NT5 and NT6 in the stack-free page suite.
- [ ] `npm run test:playwright`: not run. The page behavior is covered by the stack-free page suite.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped (the vite check above is a spot check, not a gate)._

## Spec adherence

| Criterion | Where it is built | Test | Holds? |
|---|---|---|---|
| AC1 When the Explorer looks | `useNameLookup.js` (300 ms pause, `lookNow` on blur, stale answers dropped by key and echoed name); `nameKey` | NT1, NT8, NT9, CL11, CL12, LK2, LK3, LK5 | yes |
| AC2 The box | `NameTaken.jsx`; `nameBox`, `matchLine`; Name's joined `aria-describedby` | NT2, NT3, CL13, CL14, LK4 | yes in behavior; the looks are Blocking 1 and 2 |
| AC3 A new one is the third choice | `NewElementForm.jsx` (`chosenFor`, the hidden fields region, `submitShown`); `ChangeForm.jsx` | NT4, CL14 | yes |
| AC4 Add one from another concept | `NewElementForm.jsx` `sendAdd`/`addRow`; `ChangeFailure.jsx` `fieldsWords` (CH73); `Toast.jsx` `values` (CH72) | NT5, NT6, S4 | yes, with Non-blocking 3 (no re-read on `already-element`) |
| AC5 Already made, by you | `lookup-name`'s `repeat` through `X.findRepeat` and `X.plainAddress`; `nameBox` `taken` | NT7, CL15, LK1, LK5, LK6 | yes |
| AC6 Looks and reach | `explorer.css` `.explorer-name-taken*` | NT10 (source checks only) | **no**: Blocking 1, 2 and 3 |

- No criterion is silently dropped.
- Nothing is built that the story leaves out (no box on the new-concept form, no add into a set, no "Save anyway" on an add, no merge).

## ADR adherence

- [x] Files match the ADR's implementation notes: `resolve.js` exports `VISIBLE`, `KEYED`, `NAMED` unchanged; `_elements.js` gains `plainAddress`; `create-element.js` step 5 calls it (a pure refactor; create-element's 44 tests pass); `lookup-name.js` is new and follows Decision 1 (exact match case aside through `NAMED`, person/tag/change/keyless nodes left out, `R.trust` judges the matches, `repeat` outside the point of view, refusals `bad-name`/`unknown-concept`/`unknown-pov`/`invalid-cursor`, cursor in tapestryKey order); the catalog row and counts; the CLI skill lines.
- [x] Shared rules stay pure CommonJS with no requires (`explorerChange.js` cuts keys itself).
- [x] Page parts as the ADR names them, plus one unnamed change the story's Deviations log: `ChangeFailure.jsx` gained `fieldsWords` so an add shows CH73. Harmless, and the right place.
- [x] No new dependencies. No route work: the loader registers the read.
- [x] Security: `lookup-name` is `owner-and-admins`; every value is a parameter except `LIMIT`, which is a checked whole number; the cursor is decoded against its scope and a key pattern.
- **Where the ADR drifted from the story:** Decision 4's layout restates part of the drawing but leaves out the box's frame (Blocking 2), and says "Under 760 px each row stacks" where the story says "At 760 px the rows stack" (Blocking 3). The Implementer followed the ADR; the AC and the binding drawing still decide.

## Concept-graph integrity

- [x] No concept handle is written in the diff. The read finds the concept by tapestryKey (`F.conceptOf`) and the concept word by `K.firmwareUuid('word')`.
- [x] No hardcoded assistant (SBA) pubkey: no 64-hex literal in `src/`, `ui/`, `clients/` or `docs/` of the diff. The repeat's author is `K.assistant()`, read at runtime.
- [x] No concept definition changes, so no firmware reinstall.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging, `debugger`, TODO or commented-out code.
- [x] Error paths: a failed lookup shows no box and the submit guard then sends create-element, as the ADR says (`readAnswer` never throws, so the pending promise always settles). A 401 or 403 goes to the gate.
- [ ] Concurrency: one small gap, Non-blocking 4 (the submit guard sends the name it read before its await).
- [x] Architecture invariants: a name in use never blocks a new node (invariant 2); the only case with no third choice is the one the operation itself decides, through the operation's own function. The Explorer reads `pov=everyone`, as the owner decided. Nothing is stored per point of view, and nothing destroys local graph state.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.
- [x] Strict wording in the new strings ("an element of", "is now an element of").
- [x] No assignees in the harness docs touched.

## Product-guide adherence

- [x] CH38 to CH42, CH72 and CH73 equal the words file's rows (CW4, W2). `CH39line` is quoted from the drawing, as the test plan pinned it.
- [x] Tokens only in the new CSS; controls are `explorer-text-control` (44 px, the 2 px focus outline); no motion; nothing red.
- [ ] **The box does not match the NameTaken screen** — Blocking 1, 2 and 3.

## Findings

### Blocking

1. **`ui/src/pages/explorer/NameTaken.jsx:25` with `ui/src/pages/explorer/explorer.css:458-460`.** The box's first line carries the class `explorer-status` so that its empty status region leaves the flow. But the form sits inside the Elements card, and the older rule `.explorer .explorer-table-card .explorer-status { padding: 0 var(--space-4) }` (specificity 0,3,0) beats `.explorer .explorer-name-taken-first` (`explorer.css:2804`, 0,2,0). So the first line is indented 16 px past the rows under it. The screenshots show it in Light and Dark at both widths (text at x=74 against the rows at x=58 in `light-1280-Dante.png`). In the drawing the first line is flush with the rows.
   **Asked change:** give the first line no side padding inside the table card (for example, a rule for `.explorer-name-taken-first` at least as specific as the card's rule), or drop `explorer-status` and give `.explorer-name-taken-first:empty` its own `position: absolute`. Check it again in a browser.

2. **`ui/src/pages/explorer/explorer.css:2794-2808`: the box is not the drawing's box.** AC6 says the states "match the NameTaken screen in Light and in Dark", and the guide calls it "a box under the Name input". In `NameTaken.dc.html` the box is framed: a 1 px `--border` edge, `--radius-lg`, padding `--space-3` `--space-4`, and `max-width: 640px`. Its first line is semibold. The built box has no edge, no padding and no width limit, and its first line is regular weight. So at 1280 px the box runs the full width of the form, about 1,164 px, and "Add this Dante to philosopher" starts about 970 px to the right of the name it acts on (`light-1280-Dante.png`). The drawing keeps the control within 640 px of the name.
   **Asked change:** frame the box as the drawing does (edge, radius, padding, the 640 px limit), and set the first line in semibold. ADR Decision 4's layout left the frame out, so record the correction as a note in the story's Deviations.

3. **`ui/src/pages/explorer/explorer.css:2856`: at 760 px the rows do not stack.** AC6 says "At 760 px the rows stack and nothing scrolls sideways." The rule is `@media (max-width: 759px)`, so at a 760 px window each row keeps two columns. `light-760-make-new.png`, taken at 760 px, shows the controls at the right of their rows. The guide's narrow layout starts under 1024 px and its narrow screens stand at 760 px (design decision 21; story 4's ADR: "Under 1024 px the rows stack").
   **Asked change:** `@media (max-width: 760px)`, which NT10 already accepts. Or use the house's narrow rule, `max-width: 1023px`, with the Tester widening NT10's check. Either way, check it at 760 px.

### Non-blocking

1. **`src/lib/explorerChange.js:378`: CH42 (and CH38) show the name as typed.** The box reads "You already made seneca in the concept **philosopher**" over a row that says "Seneca" (`dark-1280-seneca.png`). CH38 is fine with the typed spelling, since the match ignores case. CH42's sentence is about the element already made, though, and the repeat can sit at the name's address under another name ("Odie!" for "Odie"). Optional: fill CH42's `{name}` with the repeat's own name. Without that change, the owner should confirm that the typed spelling is what they want. The story's Deviations already record this choice.
2. **`src/lib/explorerChange.js:321-326`, `ui/src/pages/explorer/explorer.css:2815, 2823, 2840`: smaller differences from the drawing.** In the drawing the author and key in a row's line are `mono`, the row's name is `body-small`, a rule also stands above the first row, and "Making a new {name}" is semibold as well as in the body color. In the build, the line is plain text, the name is `body`, rules stand only between rows, and the chosen control is regular weight. Optional: match these while making Blocking 2's changes.
3. **`ui/src/pages/explorer/NewElementForm.jsx:172`: no re-read on `already-element`.** AC4 says "On `already-element`, the same", which includes the Elements table reading the graph again. The build re-reads only on `added`, as the story's Deviations record. The box offers "Add" only for a node the lookup found outside this concept, so `already-element` here means the table is likely stale, and a re-read costs one list read. Optional: `onClose({ made: true })` for both outcomes.
4. **`ui/src/pages/explorer/NewElementForm.jsx:186-195`: the submit guard sends a stale name.** `submit` reads `typed` before `await lookup.lookNow()` and sends it afterward. Name stays editable during that lookup (about 0.1 to 0.4 s), so a reader who edits Name in that window makes an element under the earlier name. Rare. Optional: after the await, send only if the name key is still the one that was looked up.
5. **A repeat counted twice past 50 matches** (story Deviations). `nameBox` adds one for a repeat that is not on the page, even when `total` already counts it. This can only happen with more than 50 matches. Acceptable as logged.
6. **`add-to-concept`'s `name-in-use` gap** (ADR Decision 6) stands as designed: the box can offer an add that the operation then refuses with CH54. It is logged as debt in the ADR.

### Harness friction

1. **The ADR and the test plan restated the story's looks and lost two parts of them, and the tests then pinned the lost version.** ADR 0005 Decision 4 left out the drawing's frame and changed "At 760 px the rows stack" to "Under 760 px". NT10 then accepts `max-width: 759px`, so a build that fails AC6's literal sentence passes its test. Because Node renders no layout, AC6 can only be caught by eye. A `meta` row is worth filing: when an ADR or test plan restates a story's layout, its breakpoint should be checked against the AC's exact width ("at 760 px" means a rule that fires at 760), and the frame of each drawn box should be carried over.

## Verdict

**CHANGES_REQUESTED**

The behavior is right and well tested. The read is exact, CH42 is decided by create-element's own function, and the page's states, focus and announcements are correct. The gate shows no failure from this diff. The three blocking items are all in the box's looks, against AC6 and the binding drawing: the first line's 16 px indent from a leaked rule, the missing frame and its 640 px width, and rows that do not stack at 760 px. Each is a CSS change and a look in the browser.

# Round 2

**Reviewer:** Claude (acting as Reviewer). Every claim below was re-derived from commands, screenshots or the source; none is taken from the fix's own account.
**Date:** 2026-12-15
**Diff:** `git diff 37891464f 93fcc40b6`, attributed commit by commit:
- `03048a89a`: a `meta` ledger row (`ledger/2026-12-15-restated-design-loses-details.md`, round 1's harness friction) and one sentence in story 6's Deviations. Docs only; story 6's line is not reviewed here.
- `93fcc40b6`: the fix. `src/lib/explorerChange.js`, `ui/src/pages/explorer/NameTaken.jsx`, `NewElementForm.jsx`, `explorer.css`; the Tester's changes to `test/tapestry-explorer-change-lib.test.js` and `test/tapestry-explorer-name-taken.test.js`; the story's "Changes made after Review 1" and the test plan's "Corrections made after Review 1".

Story 6's implementation (`aecbff02b`) sits under both commits and is reviewed separately; here it is judged only for whether the fix broke its tests.

**Owner decisions since round 1:** CH42 names the existing element by its own stored name; all three blocking items and non-blocking 1 to 4 are to be fixed.

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree at `93fcc40b6` with no `.env` (its only untracked entry is the `node_modules` symlink).

- [x] **The story's suites and every `test/tapestry-explorer-*.test.js`, one by one** (`node <file>`), at `93fcc40b6`. All 64 pass, 802 tests, 0 failed:

  | Suites | Count | Passed | Failed |
  |---|---|---|---|
  | `test/tapestry-explorer-*.test.js` (every one, the story's `change-lib` 25, `name-taken` 10, `new-element` 14, `wiring` 11, `lib` 8, `appearance-a11y` 7 and story 6's `description-optional` 16 among them) | 60 | 694 | 0 |
  | `test/operations/graph/lookup-name.test.js`, `loops-sweep.test.js`, `test/operations/catalog-counts.test.js`, `test/operations/graph/create-element.test.js` | 4 | 108 (9, 40, 15, 44) | 0 |

  Round 1's counts for the same story suites were 19 (`change-lib`) and 10 (`name-taken`); `change-lib` now holds 25 because story 6's tests (`aecbff02b`) sit under the fix.
- [x] **The six test changes are red on the code before the fix.** I extracted `37891464f` (`git archive`) into a scratch directory, put the two test files from `93fcc40b6` over it, and ran them: `tapestry-explorer-change-lib` 23 passed, 2 failed (CL13, CL15); `tapestry-explorer-name-taken` 6 passed, 4 failed (NT2, NT5, NT9, NT10). These are exactly the six the test plan's "Corrections made after Review 1" names. At `93fcc40b6` all of them pass.
- [x] **Story 6 is not broken by the fix:** `tapestry-explorer-description-optional` passes (16 passed, 0 failed) in the run above, and so does `tapestry-explorer-new-element` (story 4).
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] UI build: `vite build` of `ui/` at `93fcc40b6` into a scratch directory (not `dist/`) succeeds (`✓ built in 48.65s`).
- [ ] **`npm test`, the full gate: not run this round.** Round 1 compared the full gate at head and base and found no failure from this story. The fix touches one shared-rules file (`explorerChange.js`, two functions), three Explorer page files and two of this story's suites; every suite that imports any of them is among the Explorer and story suites above, and all pass. No `gate:status` line is quoted for this round for that reason.
- [x] **Browser smoke test (the main session's, reads only, checked by eye here).** Headless Chromium on the brain-fresh stack, screenshots in `/tmp/claude-1000/s/600391402919/scratchpad/smoke5b/`. I read `light-1280-Dante.png`, `light-1280-make-new.png`, `dark-1280-seneca.png`, `light-760-make-new.png` and `light-760-Thomas_Nagel.png`, and compared them with `NameTaken.dc.html`'s values.
- [ ] Pressing "Add this {name} to {concept}" in a browser: still not exercised (it writes). NT5 and NT6 cover it in the stack-free page suite.
- [ ] `npm run test:playwright`: not run; the page behavior is covered by the stack-free page suite.
- [ ] _Lint, typecheck, build: not configured — skipped._

## Round 1's findings, each re-derived as a fresh claim

| Finding | Re-derived by | Result |
|---|---|---|
| **Blocking 1**, the first line indented 16 px | `NameTaken.jsx:25` no longer carries `explorer-status`; grepping `explorer.css` for any padding rule naming `body-small` or `explorer-name-taken-first` finds none (NT10 now checks this). In `light-1280-Dante.png` the first line ("This graph already has a word named Dante…") and the rows' names both start at x≈75; in `light-760-Thomas_Nagel.png` likewise. The empty case still leaves the flow: with no model the wrapper is `.explorer-name-taken-none` (`position: absolute`), so the empty status region needs no `explorer-status`. | **Fixed.** |
| **Blocking 2**, the box is not the drawing's box | `explorer.css:2817-2828` against `NameTaken.dc.html` line 65: `max-width: 640px`, `margin-top: var(--space-1)`, `padding: var(--space-3) var(--space-4)`, a 1 px `--border` edge (`--line-1`), `--radius-lg`. The first line is semibold (`:2833-2837`). In `light-1280-Dante.png` the box runs x≈58 to x≈698, 640 px, and "Add this Dante to philosopher" sits at its right edge, beside the name it acts on. Dark (`dark-1280-seneca.png`) draws the same frame in the dark border colour. The story's Deviations record the frame as a correction to ADR 0005 Decision 4, as asked. | **Fixed.** |
| **Blocking 3**, the rows do not stack at 760 px | `explorer.css:2886`, `@media (max-width: 1023px)`. My first suggestion (`max-width: 760px`) would have broken the appearance suite: AA2 (`test/tapestry-explorer-appearance-a11y.test.js:514-542`) holds the Explorer to a 760 px floor and refuses any narrow rule split onto `@media (max-width: 760px)`. The Implementer took the second option, which fires at 760 px. In `light-760-make-new.png` and `light-760-Thomas_Nagel.png` each control stands under its row's text, and the box does not scroll sideways. NT10 now asks for a rule of 760 px or more that gives the row one column. | **Fixed.** |
| **Non-blocking 1**, CH42 shows the typed spelling | `explorerChange.js:395` fills CH42's `{name}` with `repeat.name`, falling back to the typed name only if the repeat has none (lookup-name's `repeat` carries the match schema, so it has one). `dark-1280-seneca.png` reads "You already made Seneca in the concept **philosopher**. Making Seneca again changes nothing." over the "Seneca" row, for the typed "seneca". CL15 pins the case where the two differ ("Rover!" for "Rover"). Both of CH42's `{name}` slots take the stored name; the story's Deviations say so, and that is the owner's decision as worded. CH38 and CH41 keep the typed name. | **Fixed**, as the owner decided. |
| **Non-blocking 2**, smaller differences from the drawing | `explorerChange.js:333-337` marks the author cut to 8 and the key `mono` ("you" is not); `NameTaken.jsx:18` renders them with the class `mono`; the row name is `body-small` (`:33`, `:48`); every row, the first too, has `border-top` (`explorer.css:2844`); the chosen control is semibold (`:2869-2872`); the text gap is `--space-0-5` (the drawing's 2 px, a token that exists in `explorer-tokens.css`). All visible in the screenshots (`52a98778…` in mono, the rule above "Dante"). One drawing value is left: the row's line stays `--text-muted` where the drawing leaves it in the body colour; the story's Deviations record it, and round 1 did not list it. | **Fixed**, one logged difference left. |
| **Non-blocking 3**, no re-read on `already-element` | `NewElementForm.jsx:211`, `onClose({ made: true })` for both outcomes of an add. NT5 checks the extra Elements read. The make path (`:182`) is unchanged, which is right: story 4's `already-exists` is a different case. | **Fixed.** |
| **Non-blocking 4**, the submit guard sends a stale name | `NewElementForm.jsx:100-101` keeps the latest name and values in a ref; after the guard's await, `:236` sends nothing when the name's key is no longer the one looked up, and `:239` sends the name and the field values as they stand. A change of case or spacing (same key) sends the new spelling, which the lookup's answer still covers. An empty name has an empty key, so it too sends nothing. NT9's new case holds the lookup, types "Rexa" during it, and checks that nothing goes, that "Rexa" is looked up in its turn, and that the next "Make Rexa" sends "Rexa". | **Fixed.** |
| Non-blocking 5 and 6 | Not asked to change. | Stand as logged. |
| **Harness friction 1** | `ledger/2026-12-15-restated-design-loses-details.md`, a `meta` row, OPEN. | **Filed.** |

**ADR and story adherence of the fix:**
- The fix touches only the files ADR 0005 already names for the box and the form, and the two suites. No new dependency, no route, no operation change.
- `matchLine`'s parts gained a third field, `mono`. The test plan's function shape is updated to `{ text, bold, mono }`, and the change is recorded in the story's Deviations.
- Each new value in `explorer.css` is a token except `640px`, which is the drawing's literal; story 4's chooser width (400 px) set the precedent, and the Deviations say so.
- The 1023 px rule is the Explorer's single narrow breakpoint (story 4's change form uses it, `explorer.css:2801`), so this is the house rule and not a new one.

## Concept-graph integrity
- [x] No handle, no concept definition, no firmware change. No 64-hex literal in the fix (`git diff 37891464f 93fcc40b6 -- src ui`).

## Things tests can't catch
- [x] No secrets, no `console.`, `debugger`, TODO or commented-out code in the fix.
- [x] The guard's new early return leaves the form quiet (no box, nothing sent) until the new name's own lookup answers after the pause; the reader then presses Make again. The story's Deviations record this. It cannot send a name that was not looked up.

## Findings

### Blocking

None.

### Non-blocking

1. **`ui/src/pages/explorer/explorer.css:2886-2894`: stacked controls sit 8 px in from their row's text.** Under 1024 px each control moves under its text with `justify-self: start`, but keeps `.explorer-text-control`'s side padding (`explorer.css:610`, `--space-2`), so "Add this Dante to philosopher" and "Open this Thomas Nagel" start at x≈83 against the row text at x≈75 (`light-760-make-new.png`, `light-760-Thomas_Nagel.png`). The drawing has no narrow screen, so this is not a drawing deviation, and the 44 px target and focus outline are intact. The Explorer aligns such controls elsewhere (`.explorer-mark-cell .explorer-text-control`'s negative margin at `:931`; story 6's `explorer-field-offer`). Optional: the same negative start margin inside the narrow rule.
2. **The row's line stays `--text-muted`** where the drawing leaves it in the body colour (story Deviations). Acceptable as the Explorer's usual secondary text; the owner may ask for the drawing's colour.
3. **Outside this story:** at 760 px the Elements table under the form is clipped at its right edge ("Previe…" in every 760 px screenshot, round 1's as well), and story 6's description line is indented 16 px by `.explorer .explorer-field-note`'s padding (the story's Deviations hand it to story 6's review). Neither comes from this fix.
4. Round 1's non-blocking 5 (a repeat counted twice past 50 matches) and 6 (`add-to-concept`'s `name-in-use` gap) stand as logged.

### Harness friction

1. **Round 1's first asked change for Blocking 3 (`max-width: 760px`) would have failed the appearance suite's AA2.** I suggested it without checking the Explorer's breakpoint rules; the Implementer caught it and took the second option. The lesson is the same as the ledger row `2026-12-15-restated-design-loses-details`, from the other side: a reviewer's asked change is a claim too, and a CSS suggestion should be checked against the suites that govern that stylesheet. No new row; it belongs with that one.

## Verdict

**PASS**

All three blocking items and the four non-blocking items the owner took are fixed and visible in the screenshots, each test change was red before the fix and is green after it, story 4's and story 6's suites still pass, and harness-lint is clean. The full `npm test` was not re-run this round; pressing "Add" in a browser is still unexercised.

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [ ] Completion detection: reported in the chat, not here.
