# Review: Story 11 — The graph picker's count bar shows in the row a reader points at

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 9f269e39e..HEAD` (commit 60657c21b; base origin/staging 9f269e39e; three commits: b88d1362a story, 8c4f545ae failing tests, 60657c21b fix)
**Story:** `engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.md`
**ADR:** none. Architecture was skipped. `engineering-team/workflows/0-intake.md:25` lets a Bug skip it under Standard "if obvious". The fix is one colour in one new rule, and the Deviations name every other candidate token with its contrast, so the skip holds. The binding constraint is ADR `tapestry-explorer-read/0001` Decision 7 (`:159`, hand-built pieces "in `explorer.css` from tokens alone, under `.explorer`").
**Test plan:** `engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run, by this machine's rule.** The local Docker stack is a live personal instance, and the full gate writes to it. So this review has no `npm run gate:status` line: a run record exists only for a full `npm test`. CI's `stack-free` check on the PR runs the full gate, and the merge should wait for it. In its place I ran the following through the safe wrapper (curl and docker stubbed first on PATH, a dead `BRAINSTORM_CONF_PATH`, dead endpoints). I checked the stubs first: `7 1`.
  - **Scoped gate, 38 suites, chosen from the tree.** The list:
    - every `test/**` file that reads `explorer.css` (33). The seven that read `explorer-tokens.css` or `explorer-own-tokens.css` are among them;
    - `tapestry-explorer-wiring`, which scans `ledger/` (S5) and the Explorer folder;
    - `tapestry-explorer-graph-picker-lib`, the picker's model;
    - `ledger-row-ids`, since the diff adds a ledger row;
    - `harness-lint.test.js`;
    - `stack-free-npm-test` (G5, the registry).

    The earlier phases' list in the scratchpad was 34 of these. It lacked the last four non-CSS suites above, all of which pass. Each suite ran through the gate engine's own unit runner (`test/helpers/gateUnit.js`, forked once per suite, four at a time) at HEAD 60657c21b: **38 suites, 540 passed, 0 failed, 1 skipped, no strays, every exit 0.** The skip is `stack-free-npm-test` G2, which needs the live stack, by design. `grep -c safebin:` summed over all 38 logs is 0.
  - **Run directly.** `safe-run.sh test/tapestry-explorer-picker-pointed-bar.test.js` gives `tapestry-explorer-picker-pointed-bar: 4 passed, 0 failed`, exit 0. `stack-free-npm-test`'s `run()` through `-e` gives `{"pass":6,"fail":0,"skipped":1}` (G2). No stub was reached.
  - **Red first, re-derived.** `git diff --quiet 8c4f545ae HEAD -- test/` exits 0, so the suite at the test commit is HEAD's. `explorer.css` at 8c4f545ae is byte-identical to the base's. Fed that stylesheet (read with `git show`, `fs.readFileSync` intercepted for that file alone, no repo file touched), the suite gives `3 passed, 1 failed`. PP1 fails with "stands 1.01:1 … it must stand at least 1.13:1" in Light and "1.22:1 … at least 1.35:1" in Dark, and PP2 to PP4 pass. That matches the test plan's Verification block word for word. The fix commit touched no test file.
  - **Mutations, mine.** I ran five suites (`-picker-pointed-bar`, `-pressed-choice-bar`, `-tokens`, `-appearance-a11y`, `-graph-picker`) against 26 stylesheets, each the base or HEAD with one change. No stub was reached.

    | Case | Fails |
    |---|---|
    | M0 the base, no fix | PP1 |
    | M1 HEAD | none |
    | M2 `--tone-blue-border` in place of `--button-outline` | none: AC-1 sets only a floor |
    | M3 `--border-hairline` | PP1 (Dark) |
    | M4 `--surface-card` | PP1 |
    | M5 `#000000` | PP2, T8 |
    | M6 `--elevate-2`, the 8% neutral | PP1 (Dark 1.31) |
    | M7 `--badge-outline`, the 5% neutral | PP1 |
    | M8 the rule under the Dark prefix only | PP1 (Light) |
    | M9 `.explorer .explorer-picker-count-bar`, every picker bar | PP3, PP4 |
    | M10 the fix plus `width` | PP3 |
    | M11 the fix under `@media` only | PP1, PP3 |
    | M12 the fix on `.explorer-picker-kind:hover` | PP1, PP3 |
    | M13 the tint changed to the card | PP1, PP3, PP4 |
    | M14 the right pane's bars recoloured | PP3, PB3 |
    | M15 child combinators down to `.explorer-picker-count-bar` | none, correctly |
    | M16 written on `.explorer-bar` | PB3 only (story 10's (8)) |
    | M17 the fix under `@supports` | PP1, PP3 |
    | M18 the fix with `!important` | PP1, PP2 (the suite stops, as its limits say) |
    | M19 the fix moved before `.explorer .explorer-bar` | none, correctly: (0,3,0) wins by specificity |
    | P1 + `#root …count-bar { background: var(--surface-muted) }` | T8 only |
    | P2 + the same under `@container` | **none**. Moot today, see non-blocking finding 2 |
    | P3 + `opacity: 0.1` on the pointed row's `.explorer-picker-kind-meta` | **none** |
    | P4 + `background-image` in the muted ground on every picker bar | **none** |
    | P5 + `opacity: 0` on every picker bar | **none** |
    | P6 + `:is(.explorer-picker-kind) .explorer-picker-count-bar` ground | PP3 (7) |

    M0 and M2 to M16 cover all fourteen of the test plan's checked edge cases, and each gives the outcome the plan states. M14 also fails story 10's PB3, beyond what the plan says. P3 to P5 are non-blocking finding 2.
  - **Independent figures.** I wrote my own token reader (a regex over `explorer-tokens.css`, not `parseCss`). For colour I used CSS Color 4's HSL algorithm, WCAG luminance with the sRGB threshold 0.04045 (the suite uses 0.03928), and alpha compositing two ways: unrounded, and painted (8-bit channels, each composite rounded, as the suite and an 8-bit surface do).
    - **Grounds, painted.** Light: card `#ffffff`, tint `#eef2ff`, muted `#f0f1ef`. Dark: card `rgb(21 28 41)`, tint over it `rgb(29 35 61)`, muted `rgb(42 52 65)`.
    - **Row 60** (muted bar on the card): painted 1.1331 and 1.3544, unrounded 1.1360 and 1.3601. The guide's 1.14 and 1.36 are the unrounded figures, as story 10's round 2 established.
    - **The bug:** muted on the tint is 1.0133 and 1.2249 painted.
    - **The fix:** `--button-outline` over the tint gives `rgb(214 218 230)` and `rgb(52 57 80)`. Painted it stands 1.2495 and 1.3581; unrounded, 1.2512 and 1.3571. See non-blocking finding 1 for Dark.
    - **Every figure the Deviations and both ledger rows give agrees to two places:** blue 1.27/1.41, fuchsia 1.22/1.38, orange 1.21/1.45, sky 1.19/1.52, emerald 1.15/1.55, accent 1.16/1.96, slate 1.27/2.32, hairline 1.27/1.22, card 1.12/1.11.
- [x] **UI build.** `ui/node_modules` was symlinked for the build only, to `vigilant-shirley-043c82/ui/node_modules`, whose `ui/package.json` and `ui/package-lock.json` are byte-identical to this worktree's. Then it was unlinked. `./node_modules/.bin/vite build --outDir …/scratchpad/review/uidist --emptyOutDir` exited 0, `built in 10.97s`, with only the chunk-size warning that was there before.
  - The built CSS holds `.explorer .explorer-picker-kind-active .explorer-picker-count-bar{background:var(--button-outline)}`, right after the pointed row's rule.
  - Its braces balance at 4155 open and 4155 close, one more than story 10's review counted (4154), for the one rule added.
  - Exactly three rules in the bundle give a bar a background: the base bar's, story 10's pressed-choice rule, and this one. A scan for any rule whose last compound could reach the bar's `span` and sets a ground, opacity, visibility, filter or display finds nothing else outside `.jsonjoy`-scoped rules, keyframes and other components' spans.
  - Afterwards `git status --short` printed nothing.
- [ ] `bash scripts/harness-lint.sh`, run with this file written and uncommitted: `harness-lint: 1 violation(s)`, exit 1. The one violation is `L1 … review … is PASS-final but story status is 'In Progress'`. It is expected: as instructed, I left the story's Status flip to the session that commits this review, and that flip clears it. Every other line is WAIVED or INFO.
- [ ] `npm run test:playwright`: not applicable. Playwright isn't set up for the Explorer. AC-4 is a manual check after the merge.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI build above is the Vite bundle, not a project build gate.)

## Spec adherence
- [x] Every acceptance criterion that can be checked before the merge has a passing test.
  - **AC-1 (the bar shows in the pointed-at row):** PP1 resolves the pointed row's bar and the tint in Light and in Dark through the suite's cascade model. It requires at least the unpointed bar's figure against the card, within 0.005, and that figure to be at least 1.1. PP4 guards the model: with the pointed-only rules taken out, the reading falls back to `.explorer .explorer-bar` on the tint from `.explorer .explorer-picker-kind-active`, at 1.01 and 1.22. The fix gives 1.25 and 1.36 (painted). M3, M4, M6, M7 and M8 show that PP1 rejects every token that is too faint or set in one look only. The Dark margin is thin: non-blocking finding 1.
  - **AC-2 (from a design-system token):** PP2 requires exactly one `var(--x)`, declared in `explorer-tokens.css` and not in `explorer-own-tokens.css`. `--button-outline` is at `explorer-tokens.css:125` (Light) and `:316` (Dark). The script copied it from the design system's own `ds/bundle.css:89` and `:125`. M5 fails PP2 and T8.
  - **AC-3 (nothing else changes):** PP3 pins the following:
    - the unpointed bar and the right pane's medium and short bars at `var(--surface-muted)`;
    - the pointed row's tint, edge and text colour, and the unpointed row's `transparent`;
    - the picker's card;
    - the bar's width, height, radius and display in both rows.
    - It confines any pointed-only rule to `background` or `background-color`, outside `@media` and with no state.
    - It refuses any rule with a state or under `@media` that grounds what it reads.
    - It pins the JSX nesting and `aria-hidden="true"` (`GraphPicker.jsx:143`).

    By reading, the diff adds one rule with one declaration to `explorer.css` (`:2244-2250`, comment and rule) and changes no JSX. Nothing moves: T8 and WRP10 refuse any transition. One guard gap: non-blocking finding 2.
  - **AC-4 (seen on staging):** manual, after the merge. It can't be checked at review. The Deviations (`:49`) give the plan, and non-blocking finding 4 covers how it is recorded.
- [x] No criterion is silently dropped.
- [x] No behaviour added that isn't in the story.
  - The selector reaches only a `.explorer-picker-count-bar` inside `.explorer-picker-kind-active`. That class is set only on the pointed row's button (`GraphPicker.jsx:120-122`), and the bar exists only for a counted kind while the list reads (`:141-143`).
  - "Whole graph" has no bar (`src/lib/explorerGraphPicker.js:11`, `counted: false`).
  - The right pane's bars carry no `explorer-picker-count-bar` class (`GraphPicker.jsx:164-168`).

## ADR adherence
- [x] Files changed match the story's Deviations (`:46`): one rule after `.explorer .explorer-picker-kind-active`, the colour alone, on the picker's own bar class. The fix commit 60657c21b touched no test file.
- [x] Layering: ADR 0001 Decision 7 holds.
  - The rule sits under `.explorer`, takes `var(--button-outline)`, and has no literal. T8 passes.
  - Its specificity (0,3,0) outranks `.explorer .explorer-bar` (0,2,0) and `.explorer .explorer-bar-choice` (0,2,0), wherever it stands in the file (M19).
  - No Dark-prefixed rule touches a bar, so it wins in both looks. The build confirms that nothing else in the bundle sets a bar's background.
  - `--button-outline` comes from the design system's own files, unedited. This is its first use in the Explorer (`git grep` finds it nowhere else under `ui/src/pages/explorer/` except the generated token file).
- [x] No new dependencies. The test side adds one suite and one registry line (`test/registry.js:784-786`, after `tapestry-explorer-pressed-choice-bar.test.js`, as the plan says). The suite imports helpers that `appearance-setting.test.js` and `tapestry-explorer-appearance-a11y.test.js` already export. Neither file changed.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form. Not applicable: no concept and no handle touched.
- [x] Firmware reinstall called out (or performed) if concept definitions changed. Not needed: a stylesheet-only change.
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable.

## Things tests can't catch
- [x] No secrets in committed files. I scanned the diff for `nsec1`, 64-hex strings, the local SBA prefix, key headers, "password" and "api key", and found none.
- [x] No leftover debug logging or `console.log`. The four new `console.log` lines are the suite runner's output, as in every suite.
- [x] No commented-out code. No TODOs.
- [x] Error paths and edge cases.
  - The picker has no hover or focus ground: PP3 (7) found none, and focus draws an outline. So the bar shows whether a reader points by pointer, by focus (`GraphPicker.jsx:129-130`) or by the picker's opening default (`:25`, `:73`, `DEFAULT_KIND` `'tapestry'`).
  - The bar after "Try again" is the same element.
  - Because `--button-outline` is translucent, the bar follows the tint if the tint ever changes, rather than freezing a colour.
- [x] Concurrency / race conditions: none. CSS only.
- [x] Security: no input, nothing injected.
- [x] **The cascade model, judged for this case.**
  - It builds the real nesting: `.explorer-context-row` is a direct child of `.explorer` (`ExplorerFrame.jsx:85`), and the rest follows `GraphPicker.jsx:93-168`. It matches classes, attributes, `:root`, descendant and child combinators, and ranks by specificity, then order.
  - The fix is plain classes with descendant combinators: no id, no state, no at-rule, one declaration. The model reads it exactly as a browser does. M15 and M19 show the model handles the other spellings and orders a correct fix could take.
  - Its Light and Dark tint and bar composites agree with my independent figures.
  - Where it could pass a wrong fix: non-blocking finding 2.
- **Claims checked against sources.**
  - **The guide lines the story and both ledger rows cite:**
    - `:169`, the selection tint, "the kind a reader points at in the graph picker … Always on a card";
    - `:395`, row 60, 1.14 and 1.36;
    - `:950`, "A bar is `--surface-muted`" and "Bars stand on a card only";
    - `:1262`, the pointed kind takes the tint;
    - `:1267`, a 24 by 12 px bar in place of each count.

    The guide nowhere names `--button-outline`, as the new row says.
  - **The bug's origin:** `26014539d` (2026-12-13, "feat(explorer): add graph picker and graph list-graphs read") added both the bar (`GraphPicker.jsx`, its `explorer-picker-count-bar` span) and `.explorer .explorer-picker-kind-active`. `git log -S` finds no earlier commit for the bar. The story's attribution to `tapestry-explorer-search-tapestries` #2 matches the picker's own header (`GraphPicker.jsx:13`).
  - **The four counted kinds** and their names: `src/lib/explorerGraphPicker.js:10-16`, with `X60` at `src/lib/explorerWords.js:364`.
  - **Both ledger rows** follow `templates/open-row.md`, and each Id repeats its filename. The new row is cited by id in the story (`:48`) and the fix commit's message. The story cites the bug row by id (`:12`, `:49`). Engineering wrote nothing under `product-team/`: the diff has no path there.
  - **The epic and the book:** `tapestry-explorer-read` belongs to `tapestry-explorer-first-version`, Closed (`audits/…/book.md`). Story 11 opens no book (Open question 2).

## House rules check
- [x] Concept Graph API authority respected. Not applicable.
- [x] No new lint/typecheck/build tooling. None added. The build ran with an existing install, and no `npm install` was run.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] Copy matches the style guide's canonical table verbatim. No copy changed.
- [x] Design-guide patterns honoured, with one recorded departure that no fix could avoid.
  - The guide's Skeleton piece draws every bar in `--surface-muted` and says "Bars stand on a card only" (`:950`). Its Graph picker piece puts a bar in every count's place, the pointed kind's included (`:1262`, `:1267`), and that kind stands on the tint (`:169`). So the guide drew a bar it could not show, and any fix departs from one of those lines.
  - The chosen departure is the smallest: one bar's colour, from a design-system token. Changing the tint would break `:169` and AC-3. Hiding the bar would break `:1267`.
  - It is carried to the product team by `ledger/2026-12-20-picker-pointed-bar-takes-button-outline.md`, which pairs it with story 10's row so that both can be answered at once.
- **On the token choice itself.** I enumerated every colour token in `explorer-tokens.css` over the tint in both looks.
  - Exactly eight clear row 60 in both: `--button-outline` and the seven border tokens the Deviations list. Every other token that clears both looks reaches at least 3.7:1 in its harder look (the lowest is `--tone-violet-dot`, 3.79 in Light and 3.65 in Dark), so each would draw a placeholder like text.
  - Of the eight, `--button-outline` is the only neutral one, and the closest to row 60 in Dark. The quieter neutral shades fail: `--elevate-2` in Dark (1.19 and 1.31, M6), `--badge-outline` in both looks (1.12 and 1.16, M7), and `--elevate-1` in both (1.07 and 1.12).
  - The result is the tint a step darker in Light and a step lighter in Dark, the same relation the muted bar has to the card in each look.
  - The token's name says "button outline", and the design system meant it for an edge. Its value is the system's neutral 10% shade, and the ledger row puts the naming question to the product team. It meets AC-2 and Decision 7, and it holds up.

## Findings

### Blocking
None.

### Non-blocking
1. **`ui/src/pages/explorer/explorer.css:2245-2247`, story `:47`, `ledger/2026-12-20-picker-pointed-bar-takes-button-outline.md:9`, and the fix commit's message. In Dark the bar sits on row 60 within rounding. It doesn't clear it.**
   - Painted, as the suite and an 8-bit surface measure both sides, the bar stands 1.3581 against row 60's 1.3544 (+0.0037).
   - Unrounded, the method that gives the guide's own 1.36, it is 1.3571 against 1.3601 (−0.0030).
   - With the alpha stored as 26/255 it is 1.3630. With truncation in place of rounding it is 1.3533, against 1.3544.
   - So "1.36:1 … against the floor of 1.35:1" (story) and "at least the guide's row 60" (ledger row, commit) are true as measured and at the guide's two places, but the margin is rounding noise.
   - AC-1 is met: it is relational, and the test plan states that both sides are measured the same way. The two bars are perceptually the same in Dark. PP1's 0.005 tolerance would pass it under either method.
   - Optional: say "equal to row 60 in Dark, within rounding" in the ledger row, so that the product team doesn't read a margin that isn't there. In AC-4's eye check in Dark, compare the pointed row's bar with an unpointed one side by side.
2. **`test/tapestry-explorer-picker-pointed-bar.test.js:143-164`, `:310-317`, and the test plan's "The model's limits" (`:21-26`). The suite reads only `background` and `background-color`, so it can pass a fix that a browser would undo.**
   - PP3 (6) checks other properties only on a rule that reaches the pointed bar alone. Three of my probes keep the fix, add one rule, pass all five suites, and in a browser undo the fix or hide the bar:
     - P3: `opacity: 0.1` on the pointed row's `.explorer-picker-kind-meta`;
     - P4: a muted `background-image` on every picker bar, painted over the background colour;
     - P5: `opacity: 0` on every picker bar.
   - `parseCss` also drops `@container` and `@layer` blocks unread (P2). That is moot today: no Explorer stylesheet sets a `container-type`, and a layered rule loses to an unlayered one.
   - The test plan's limits name siblings, states, widths, `!important` and inheritance, but not these.
   - The diff contains none of them. By reading, it is one rule with one declaration, and the bundle scan finds nothing else that reaches the bar.
   - Optional: have PP3 refuse `opacity`, `visibility`, `filter`, `background-image` and `mix-blend-mode` on any rule that reaches the bar, its meta span or its row. Or add "only `background` and `background-color` are read" to the limits.
3. **Story `:8` and `:47`. Three statements are looser than their sources.**
   - (a) "text and dot colours start at 2.3:1" holds in Dark, where the lowest is `--text-disabled` at 2.32. It does not hold in Light: `--tone-accent-dot` is 1.65, `--text-secondary` 1.74, `--tone-amber-dot` 1.92, `--tone-teal-dot` 2.23 and `--tone-emerald-dot` 2.27. Each of those reaches at least 6:1 in Dark, so the conclusion stands.
   - (b) "just as the muted bar is the card a step darker" is true in Light only. In Dark the muted ground (`rgb(42 52 65)`) is a step lighter than the card (`rgb(21 28 41)`), which is in fact the parallel the sentence wants.
   - (c) "The Explorer reads that list the first time the picker opens on a page, and again after 'Try again'" leaves out the read that starts at page load whenever a tapestry is in view (`GraphContext.jsx:138-141`). That matters to AC-4's method only on a tapestry page; the test plan's `/explorer` address avoids it.
   - Optional rewording.
4. **`ledger/2026-12-20-picker-pointed-row-bar-unseen.md:6`, `:15` and `:17`, with story `:49`. After this merge, the bug row still describes the unfixed state, and nothing in it points to story 11.**
   - The story deliberately keeps the row open as the record of AC-4, with no separate staging-check row. But the row's Fix shape still asks for the fix, and its Pointer names story 10.
   - Until the records PR, a reader of the ledger can't tell that the fix has merged. If that PR slips, story 11 reads Done with AC-4 unticked and nothing durable says so.
   - Separately, the new row (`:19`) leaves out what story 10's row said: the open book `tapestry-explorer-change-the-graph` binds the same guide at review. Its epic says "Every earlier rule of the guide still binds" (`engineering-team/epics/tapestry-explorer-change.md:7`). A later review there could count this bar against a story.
   - Optional, in this PR: add one line to the bug row ("Fixed by `tapestry-explorer-read` #11; open until its AC-4 check on staging") and point it at story 11. Add the open-book sentence to the new row.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*
1. None new. The missing `gate:status` line comes from this machine's own rule against the full gate, recorded the same way in stories 9 and 10. It is not a harness defect.

## Verdict
**PASS**

`bash scripts/harness-lint.sh`, run after this file was written: `harness-lint: 1 violation(s)`, the L1 PASS-versus-In-Progress check, which the story's Status flip in the review commit clears (Quality gates above).

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. This is left to the committing session, as instructed. While at it:
  - fill the story's `Review:` link (`:42`);
  - flip the epic's line for story 11 (`engineering-team/epics/tapestry-explorer-read.md:28`). It reads "Approved." although the story has been In Progress since Test Design;
  - add story 11 to the epic's header Status (`:4`), as stories 9 and 10 were.
- [ ] Completion detection performed. This epic's book, `tapestry-explorer-first-version`, closed on 2026-12-13, and story 11 opens no book of its own (story, Open question 2). There is no book to offer to close. The result goes in the chat, not this file.

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff ce1b3de6c..HEAD`, the two commits after the round-1 review commit:
- fd1cc06b7 (test, finding 2) changes the suite and the test plan.
- 4e278478e (docs, findings 1, 3 and 4) changes a comment in `explorer.css`, the story, the test plan and both ledger rows.

The `explorer.css` change is the comment at `:2244-2247` and nothing else; the rule below it is untouched. Nothing under `src/` or `product-team/` changed.
**Scope:** these two commits only. I checked each fix as a fresh claim (reviewer rule 10), including the ones worded from my own round-1 suggestions and one figure the coordinator wrote. Round 1's verdict on the CSS fix stands.

### Quality gates (run by reviewer)
- `npm test`: not run, by this machine's rule (a live personal instance). So there is no `gate:status` line. CI's `stack-free` check on the PR remains the full gate.
- Through the safe wrapper, with the stubs checked first (`7 1`):
  - **The scoped gate, rerun in full at HEAD 4e278478e.** The same 38 suites as round 1: the diff changes the suite, a comment in `explorer.css` and two ledger rows, and the same set reads them. Through the gate engine's unit runner, four at a time: **38 suites, 540 passed, 0 failed, 1 skipped, no strays, every exit 0.** The skip is `stack-free-npm-test` G2, by design. The counts equal round 1's because PP3 (9) is a new check inside PP3, not a new test. The new suite gives `4 passed, 0 failed`. `grep -c safebin:` over all 38 logs is 0.
  - **Probes against HEAD's suite.** I ran 24 stylesheets, each HEAD's `explorer.css` (or the base's) plus one rule, through `-picker-pointed-bar`, `-pressed-choice-bar` and `-tokens`, with `fs.readFileSync` intercepted for `explorer.css` alone. I also ran one more case through `-picker-pointed-bar` alone. No repo file was written and no stub was reached. The results are under "Each round-1 finding" and in the findings below.
- **UI build,** since `explorer.css` changed. I symlinked `ui/node_modules` to `vigilant-shirley-043c82/ui/node_modules` as in round 1, then unlinked it.
  - `vite build` exited 0, `built in 11.02s`, with only the old chunk-size warning.
  - The built CSS, `index-DzXwchX6.css`, is byte-identical to round 1's (`cmp` clean). The minifier drops the comment, so the bundle can't differ.
  - In the source, the comment markers balance (144 open, 144 close), and so do the braces once comments are stripped (682 and 682).
  - Afterwards `git status --short` printed nothing.
- `bash scripts/harness-lint.sh` at 4e278478e, clean tree: `harness-lint: clean (0 violations)`. The rerun after this section was appended is recorded under the round-2 verdict.

### Each round-1 finding
1. **Fixed.** The Dark figure now reads as equal to row 60 within rounding, in each of these places:
   - the CSS comment (`explorer.css:2244-2247`);
   - the story (`:47`: "1.358 against 1.354 with the tokens rounded to 8-bit channels … and 1.357 against 1.360 unrounded");
   - the new ledger row (`:9`: "equal to row 60 within rounding").

   I re-derived the figures with my own maths: painted 1.3581 against 1.3544, unrounded 1.3571 against 1.3601. Light's "well above the floor of 1.13:1" holds (1.2495). The test plan's manual check (`:76-77`) adds the side-by-side look in Dark, and the values `getComputedStyle(…).backgroundColor` should give. `rgba(0, 0, 0, 0.1)` and `rgba(255, 255, 255, 0.1)` are right: the computed value is the token's own colour, not the composite.

   The fix commit's message (60657c21b) still says "at least the design guide's row 60". That is history, and no file repeats it. The one remaining "at least as far as" (test plan `:85`) is PP1's name quoted inside the Verification block's output, which is correct.
2. **Fixed as asked.** PP3 (9) (`test/tapestry-explorer-picker-pointed-bar.test.js:368-384`) refuses a list of properties on any rule that reaches anything from `.explorer` down to either row's bar or a right-pane bar. The rule may be in any state or under `@media`: matching is loose, and `@media` rules are included. The list is `opacity`, `visibility`, `filter`, `backdrop-filter`, blend modes, masks, `clip-path`, `content-visibility`, `background-image`, a `url()` or gradient ground, and `display: none`. A new check (`:298-302`) gives no ground to the left pane, the list of kinds, a kind's `li` or the count holder.
   - My round-1 probes now fail: P3 (opacity on the count holder), P4 (a muted `background-image` on every picker bar) and P5 (`opacity: 0` on every picker bar) each fail PP3, and the message names the rule.
   - The test plan's new edge-case line (`:46`) names five more cases, and I ran each one. `visibility: hidden` on a hovered row's count holder, `display: none` under a narrow `@media`, a ground on the count holder, `filter` on the picker, and `opacity` on a right-pane bar all fail PP3, as stated.
   - Further cases also fail PP3: `opacity` on the context row, `opacity` on a `li` written with `:is()`, and a `url()` in the bar's `background` shorthand (which also fails PP1 and PP4).
   - The correct fix spelt with child combinators still passes. So does an opacity on the top bar, outside the picker, correctly.
   - The base stylesheet still fails PP1 alone, so the Verification block still describes this suite's red run.
   - The two new limits (`:27-28`) are added. The `@container` / `@layer` line is accurate: `parseCss` skips every at-rule but `@media` and `@supports`, and no Explorer stylesheet sets a `container-type`.
   - What (9)'s list doesn't reach, and where it reaches too far, are round-2 findings 1 and 2.
3. **Fixed.**
   - (a) The story's new sentence (`:47`) holds. Of the 88 colour tokens in `explorer-tokens.css` that clear row 60 in both looks, 80 are not among the eight named. They are 21 text or link colours, 14 icon, 14 dot, 4 status and 6 trust colours, and 21 fixed-value palette steps. One of those steps is `--border-default`: it has a border's name, but it sits in the raw brand palette block (`explorer-tokens.css:4-34`) with one value in both looks.
     - The lowest of their stronger figures is `--tone-violet-dot`: 3.787 painted, 3.7868 unrounded, in Light, against 3.647 in Dark. That is "3.79:1 … and 3.65:1" at two places, as written.
     - **The coordinator's question.** The coordinator wrote that figure and read my round-1 "at least 3.7:1 in its harder look" as wrong, because `--text-disabled` stands 2.32 in Dark. Both texts are right. "Its harder look" meant the look in which a token stands harder. For `--text-disabled` that is Light, at 5.95, which clears 3.7. Round 1's figure was a looser floor (3.7), and the story's is the exact lowest (3.79). The story's "in one look or the other" is the clearer wording.
   - (b) "a step darker in Light and a step lighter in Dark" holds: muted `rgb(42 52 65)` against card `rgb(21 28 41)` in Dark.
   - (c) The story's `:8` now names the read that starts when a tapestry is in view (`GraphContext.jsx:138-141`). The list has exactly three ways to read: the picker opening (`GraphPicker.jsx:48`), a tapestry in view, and the failure panel's "Try again" (`GraphPicker.jsx:173`, `retry`).
     - The test plan's manual check now starts from the Concepts page (`:74`). Its address `/explorer` redirects there (`explorerRoutes.jsx:60`, `CONCEPTS_PATH` is `/explorer/concepts`), with no tapestry in view.
4. **Fixed.**
   - The bug row now carries a "Fixed by `tapestry-explorer-read` #11" paragraph (`ledger/2026-12-20-picker-pointed-row-bar-unseen.md:17`). It says the row stays open until AC-4 is recorded, which matches the story's `:49`. Its Pointer (`:19`) names both stories, and its Status stays OPEN (`:6`).
   - The new row (`:19`) now names the open book. Its citation holds: `engineering-team/epics/tapestry-explorer-change.md:7` says "Every earlier rule of the guide still binds", and `audits/tapestry-explorer-change-the-graph/book.md` reads `**Status:** Open`.
   - Both headers still follow `templates/open-row.md`. `ledger-row-ids` passes 6 of 6, and L15 is clean.

### Claims checked against the files they cite
- **The round-1 On-PASS items, done in ce1b3de6c:**
  - story `:3` reads Done, and `:42` links this review;
  - the epic's line 11 (`:28`) reads Done;
  - its header Status (`:4`) adds "story 11, another, Done 2026-12-20".
- **The suite's new chain slices** (`:299-302`) name the right elements. In `kindRow`'s chain, indices 7 to 11 are the left pane, `ul`, `li`, the row button and the count holder, so `slice(0, 8)`, `(0, 9)`, `(0, 10)` and `(0, 12)` end at the pane, the list, the item and the count holder.
- **Commits.** fd1cc06b7 touches only the suite and the test plan. 4e278478e touches no test and no JSX.

### Findings

#### Blocking
None.

#### Non-blocking
1. **Test plan `:17` (9) and `:27`, with `test/tapestry-explorer-picker-pointed-bar.test.js:368-384`. The plan says more than the check does.**
   - The coverage map's (9) says no rule "hides or paints over anything" in the picker. The limits line says PP3 (9) "refuses every such property". But (9) is a closed list.
   - Each of these keeps the fix and adds one rule, passes all three suites, yet hides the bar or paints over it in a browser:
     - an inset `box-shadow` in the muted ground on every picker bar;
     - `transform: scale(0)`;
     - an `::after` overlay (the model never matches a pseudo-element);
     - `max-width: 0`;
     - `position: relative; z-index: -1`.
   - Under a narrow `@media`, `width: 0` and `display: contents` pass too, because PP3 (5) reads sizes outside `@media` only. That gap was there in round 1, and my round-1 probes missed it.
   - A ground on the count holder passes under `@media` or on `:hover`. The new no-ground check is read outside states and `@media` only, and PP3 (7)'s list of elements leaves out the pane, the list, the `li` and the count holder.
   - The diff contains none of these. By reading it is one rule with one declaration, and the bundle holds nothing else that reaches a bar.
   - A closed list always has a tail, so the ask is about the record. Word (9) and the limits line as the list they are, and name these as remaining limits. Or extend the list: `box-shadow`, `transform`, `z-index`; `::before` and `::after` rules that reach the chain; and the four in-between elements in PP3 (7).
2. **`test/tapestry-explorer-picker-pointed-bar.test.js:382`. PP3 (9) refuses rules that can't reach the picker's rows.**
   - Its loose matching reads every state as holding. So a generic `.explorer button:disabled { opacity: 0.5 }`, a style a later story might add for its own buttons, fails PP3 (9), although the picker's kind buttons never carry `disabled`.
   - Over-reach is the safe direction, and the message names the rule. So this is the cost to future work that story 10's round 2 accepted for its PB3 (8).
   - Optional: say in the test plan that (9) is deliberately broad. A failing story would then narrow the rule's selector, or widen (9) in the same story, rather than read the failure as a regression.

#### Harness friction
None.

### Verdict
**PASS**

The story stays Done. Both findings are optional refinements to how the guard and its plan are worded. Nothing in this round reopens the CSS fix, which is unchanged since 60657c21b.

`bash scripts/harness-lint.sh`, rerun with this section appended (uncommitted): `harness-lint: clean (0 violations)`.

## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git show c51fc0edc` ("docs: fix review round 2's findings 1 and 2"). One file, the test plan, four insertions and three deletions:
- PP3 (9)'s cell in the coverage map (`:17`);
- the "No widths" limit (`:24`);
- the "Colours only" limit (`:27`);
- a new "Deliberately broad" limit (`:28`).

Nothing under `ui/`, `src/` or `test/` has changed since round 2 (`git diff --quiet 55b6ac212 HEAD -- ui src test` exits 0).
**Scope:** this commit only. Rounds 1 and 2 stand. I checked each changed sentence as a fresh claim against the suite and `explorer.css`, including the one sentence the coordinator wrote.

### Quality gates (run by reviewer)
- `npm test`: not run, by this machine's rule. There is no `gate:status` line, and CI's `stack-free` check on the PR remains the full gate.
- No suite rerun and no build. The commit is prose in a test plan, which no suite reads; the suite, the stylesheets and the JSX are as round 2 ran them.
- Through the safe wrapper, with no stub reached, I checked the plan's sentences by running HEAD's suite against stylesheets with one rule added, with `fs.readFileSync` intercepted for `explorer.css` alone. I also ran three copies of the suite in the scratchpad, each with one property added to PP3 (9)'s list. No repo file was written.
- `bash scripts/harness-lint.sh` at c51fc0edc, clean tree: `harness-lint: clean (0 violations)`. The rerun after appending is below.

### Each round-2 finding
1. **Fixed, with the first option.** PP3 (9) and the limits now describe the closed list they are.
   - **The coverage map's (9) (`:17`)** now says that no rule reaching anything from the Explorer's root down to a kind's bar or a right-pane bar, in any state and at any width, "sets a property from a closed list". That matches the suite (`test/tapestry-explorer-picker-pointed-bar.test.js:372-384`):
     - its chains start at `.explorer` (`slice(0, 4)`) and run down to both rows' bars and the right pane's bars;
     - every state is read as holding;
     - rules under `@media` are not left out.

     The list's summary matches `HIDES`: "a blend mode" stands for `mix-blend-mode` and `background-blend-mode`, "a mask" for `mask` and `mask-image`, and "a gradient or image ground" for a `url()` or gradient in `background` or `background-color`. The cell's closing sentence points to the limits.
   - **"No widths" (`:24`).** Each part holds:
     - PP3 (6) refuses any pointed-only rule under `@media`;
     - PP3 (7) refuses a ground under `@media` on the picker's card, either row, either bar and the right pane's bars, which are exactly its `read` chains;
     - PP3 (9) refuses its list under `@media`;
     - sizes under `@media` are not read, because `winning` skips a rule with a context;
     - nor is a ground under `@media` on the elements between the picker and a row's bar.
   - **"Colours only" (`:27`)** names every case from my round-2 finding 1. I re-ran each against HEAD's suite, and each passes every PP test:
     - an inset `box-shadow` on the bar;
     - `transform: scale(0)`;
     - an `::after` overlay, and now a `::before` overlay too;
     - `max-width: 0`;
     - `position: relative` with `z-index: -1`;
     - `width: 0` and `display: contents` under `@media`;
     - a ground on the count holder under `@media` and on `:hover`, and now a ground on a hovered row's `li`, on the left pane under `@media`, and on the list of kinds under `@media`.

     One wording note: for the four in-between grounds, "hiding the bar" is what they *can* do, depending on the colour chosen. A dark ground on the `li` shows through the Dark tint, for instance. The other cases hide the bar outright. That is precise enough for a list of limits.
   - **The coordinator's sentence holds.** It reads: "`box-shadow`, for one, already stands on the picker's own card, so refusing it on every element the suite builds would fail the live stylesheet."
     - `.explorer .explorer-picker-panel` sets `box-shadow: var(--shadow-lg)` (`explorer.css:2176`).
     - With `box-shadow` added to the list in a scratchpad copy of the suite, PP3 fails the live stylesheet on exactly that rule.
     - "For one" is fair. `z-index` added the same way fails on the panel's `z-index: var(--z-float)` (`:2172`). `max-width` fails on `.explorer .explorer-context-row` and the right pane's bars.
     - Not every remaining case is held back that way: `transform` added to the list passes the live stylesheet today. The plan doesn't claim otherwise, so this is a note, not a finding.
2. **Fixed.** "Deliberately broad" (`:28`) is accurate.
   - It says PP3 (9) reads every rule as if every state held, and it names my round-2 example. `GraphPicker.jsx` never sets `disabled`, so `.explorer button:disabled { opacity: 0.5 }` can't reach a kind's row in fact, yet it fails PP3, as re-run.
   - Its advice to a later story, narrow the rule or widen (9) in the same story, is sound. But one spelling of "narrow" doesn't work: round-3 finding 1.

### Findings

#### Blocking
None.

#### Non-blocking
1. **Test plan `:28`. The natural way to narrow a rule still fails PP3 (9).**
   - The plan tells a later story to narrow "its own rule's selector so it no longer reaches the picker".
   - The plain spelling of that, `.explorer button:not(.explorer-picker-kind):disabled { opacity: 0.5 }`, still fails PP3. The model's loose matching reads every pseudo-class as matching, `:not()` included, whatever its argument.
   - Narrowing with a class that the picker's elements don't carry passes: `.explorer .explorer-text-control:disabled { opacity: 0.5 }`, as re-run.
   - Optional: add "with a class or attribute the picker's elements don't carry; `:not()` doesn't narrow, because the suite reads every pseudo-class as matching".

#### Harness friction
None.

### Verdict
**PASS**

The story stays Done. The one finding is an optional sentence in the test plan. Nothing in this round touches the suite or the CSS fix.

`bash scripts/harness-lint.sh`, rerun with this section appended (uncommitted): `harness-lint: clean (0 violations)`.

## Round 4

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git show a551b3142` ("docs: fix review round 3's finding"). One file, the test plan, one line: two sentences added to the "Deliberately broad" limit (`:28`). Nothing under `ui/`, `src/` or `test/` has changed since round 3 (`git diff --quiet fd0d18337 HEAD -- ui src test` exits 0).
**Scope:** this commit only. Rounds 1 to 3 stand. I checked both sentences as fresh claims, including the example that came from my own round-3 wording (reviewer rule 10).

### Quality gates (run by reviewer)
- `npm test`: not run, by this machine's rule. CI's `stack-free` check on the PR remains the full gate.
- No suite rerun and no build: the commit is prose in a test plan.
- Through the safe wrapper, with no stub reached, I ran HEAD's suite against three stylesheets, each the live `explorer.css` plus one rule, with `fs.readFileSync` intercepted for that file alone. No repo file was written.
- `bash scripts/harness-lint.sh` at a551b3142, clean tree: `harness-lint: clean (0 violations)`. The rerun after appending is below.

### The round-3 finding
1. **Fixed.** Both examples behave as the plan says:
   - `.explorer button:disabled { opacity: 0.5 }` fails PP3 (9), the case the limit opens with;
   - `.explorer .explorer-text-control:disabled { opacity: 0.5 }` passes, 4 of 4;
   - `.explorer button:disabled:not(.explorer-picker-kind) { opacity: 0.5 }` fails PP3 (9), with the message naming that rule. That holds in this order, as written, as well as with `:not()` first, as in round 3.

   The reason given is accurate: `compoundMatches` reads every pseudo-class but `:root` as holding when it matches loosely, so `:not()`'s argument is never read.

### Findings

#### Blocking
None.

#### Non-blocking
1. **Test plan `:28`. The plan says the picker's elements don't carry `explorer-text-control`, but its trigger button does.**
   - The picker's trigger button is `className="explorer-text-control explorer-picker-btn body-small"` (`GraphPicker.jsx:98`). So the plan's "a class the picker's elements don't carry, such as `.explorer .explorer-text-control:disabled`" is inexact.
   - The example passes because PP3 (9) reads only the elements from `.explorer` down through the panel to the bars. The trigger sits beside the panel, not above it, so the rule can't reach a bar.
   - The wording is mine: my round-3 finding called it "a class that the picker's elements don't carry", and the plan adopted it.
   - Optional: "a class that none of the elements PP3 reads carries (the Explorer's root down to the picker's bars)". Or pick an example class the picker doesn't use at all.

#### Harness friction
None.

### Verdict
**PASS**

The story stays Done. The one finding is an optional wording change in the test plan, and it traces to my own round-3 text.

`bash scripts/harness-lint.sh`, rerun with this section appended (uncommitted): `harness-lint: clean (0 violations)`.

## Round 5

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git show eb4d68ad2` ("docs: fix review round 4's finding"). One file, the test plan, one line: the narrowing example in the "Deliberately broad" limit (`:28`) is swapped. Nothing under `ui/`, `src/` or `test/` has changed since round 4 (`git diff --quiet 4176a1d85 HEAD -- ui src test` exits 0).
**Scope:** this commit only. Rounds 1 to 4 stand. I checked the new sentence as a fresh claim.

### Quality gates (run by reviewer)
- `npm test`: not run, by this machine's rule. CI's `stack-free` check on the PR remains the full gate.
- No suite rerun and no build: the commit is prose in a test plan.
- Through the safe wrapper, with no stub reached, I ran HEAD's suite against the live `explorer.css` plus `.explorer .explorer-choice:disabled { opacity: 0.5; }`, with `fs.readFileSync` intercepted for that file alone. No repo file was written.
- `bash scripts/harness-lint.sh` at eb4d68ad2, clean tree: `harness-lint: clean (0 violations)`. The rerun after appending is below.

### The round-4 finding
1. **Fixed.** The new sentence holds in each part:
   - **The example passes.** `.explorer .explorer-choice:disabled { opacity: 0.5; }` gives `tapestry-explorer-picker-pointed-bar: 4 passed, 0 failed`.
   - **It is the choice button's class.** `ExplorerTable.jsx:104` draws `className="explorer-choice body-small"`.
   - **The suite builds no element with that class.** The classes it does build: `body-small`, `explorer`, `explorer-bar`, `explorer-bar-choice`, `explorer-card-bars`, `explorer-context-row`, `explorer-picker-count-bar`, `explorer-picker-kind`, `explorer-picker-kind-active`, `explorer-picker-kind-meta`, `explorer-picker-kinds`, `explorer-picker-left`, `explorer-picker-pane`, `explorer-picker-panel`, `explorer-picker-reading`, `explorer-picker-right` and `explorer-picker-wrap`. The bar's `explorer-bar-choice` is a different class token, and the matcher compares whole tokens (`el.classes.has(k)`).
   - **Neither file draws a choice.** `git grep` finds `explorer-choice` in neither `GraphPicker.jsx` nor `ExplorerFrame.jsx`. Those two files draw every element from `.explorer` down to the picker's bars, so the rule can't reach them in a browser either.
   - **The `:not()` sentence is unchanged.** Round 4 checked it.

### Findings

#### Blocking
None.

#### Non-blocking
None.

#### Harness friction
None.

### Verdict
**PASS**

The story stays Done.

`bash scripts/harness-lint.sh`, rerun with this section appended (uncommitted): `harness-lint: clean (0 violations)`.
