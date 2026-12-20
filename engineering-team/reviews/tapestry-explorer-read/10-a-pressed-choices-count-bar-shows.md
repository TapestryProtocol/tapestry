# Review: Story 10 — A pressed choice's count bar shows while its count reads

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 57dbb69c2..HEAD` (commit 3e25954c3; base origin/staging 57dbb69c2; three commits: bf0a46449 story, 9eaf9b704 failing tests, 3e25954c3 fix)
**Story:** `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md`
**ADR:** none. Architecture was skipped. `engineering-team/workflows/0-intake.md:25` lets a Bug skip it under Standard "if obvious". The fix is one colour in one rule, and the story's Deviations name every other candidate token with its contrast, so the skip holds. The binding constraint is ADR `tapestry-explorer-read/0001` Decision 7.
**Test plan:** `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run, by this machine's rule.** The local Docker stack is a live personal instance, and the full gate writes to it. So there is no `npm run gate:status` line for this review, because a run record exists only for a full `npm test`. CI's `stack-free` check on the PR runs the full gate, and the merge should wait for it. In its place I ran the following through the safe wrapper (curl and docker stubbed first on PATH, a dead `BRAINSTORM_CONF_PATH`, dead endpoints). I checked the stubs first: `7 1`.
  - **Scoped gate, 33 suites.** I rebuilt the list from the tree myself: every `test/*.test.js` that reads `explorer.css`, `explorer-tokens.css` or `explorer-own-tokens.css`, or imports the a11y suite, plus `test/stack-free-npm-test.test.js`. It is identical to the Implementer's list. Each suite ran through the driver, four at a time, at HEAD 3e25954c3: **33 suites, 430 passed, 0 failed, 1 skipped.** The skip is `stack-free-npm-test` G2, which needs the live stack, by design. `grep -c safebin:` summed over all 33 logs is 0. The new suite: `tapestry-explorer-pressed-choice-bar: 4 passed, 0 failed`.
  - **Through the gate engine's own unit runner.** I forked `test/helpers/gateUnit.js` and sent it one suite, as the engine does. `tapestry-explorer-pressed-choice-bar` gave `{"pass":4,"fail":0,"skipped":0}`, no strays, exit 0. `tapestry-explorer-appearance-a11y` (its exports changed) gave 7/0, no strays. `tapestry-explorer-tokens` gave 9/0. `process.env` is unchanged after the new suite loads and after its run, and no handles stay open.
  - **Red first, re-derived.** The suite file at 9eaf9b704 is byte-identical to HEAD's. Fed `explorer.css` as it stood at 9eaf9b704 (read with `git show`, no file touched), it gives `3 passed, 1 failed`. PB1 fails with "stands 1.00:1 … it must stand at least 1.13:1" in Light and "… 1.35:1" in Dark, and PB2 to PB4 pass. That is the test plan's Verification block, word for word.
  - **Mutations, mine.** I intercepted `fs.readFileSync` for `explorer.css` only, then ran the suite against wrong fixes:
    - no fix: PB1 fails;
    - a rule under the Dark prefix only: PB1 fails (Light);
    - `#ffffff`: PB2 fails;
    - `--border-hairline`: PB1 fails (Dark 1.00);
    - `--surface-page`: PB1 fails (Light 1.02);
    - `--elevate-2`, translucent: PB1 fails;
    - the fix plus `width`: PB3 fails;
    - the fix under `@media` only: PB1 and PB3 fail;
    - every choice's bar recoloured through `.explorer-choice .explorer-bar`: PB3 fails;
    - the pressed choice's own ground changed to the card: PB1, PB3 and PB4 fail;
    - a ground on the disabled choice: PB3 fails;
    - `> .explorer-bar-choice` in place of the descendant `.explorer-bar`: passes, correctly;
    - `--text-muted`: passes, since AC-1 sets only a floor;
    - the fix plus `.explorer .explorer-bar-choice { background: var(--surface-card) }`: **passes all four**. See non-blocking finding 2.
  - **Independent figures.** I wrote my own HSL→sRGB and WCAG luminance, apart from the suite's helpers. The guide's row 60 is symmetric with the fix: muted on card and card on muted are the same ratio, 1.1360 in Light and 1.3601 in Dark from unrounded HSL. With 8-bit channels, as the suite's `hslToRgb` rounds and as the browser paints, they are 1.1331 and 1.3544. So the fix gives exactly the reference contrast in both looks, however it is measured.
- [x] **UI build.** `ui/node_modules` was symlinked for the build only, to `vigilant-shirley-043c82/ui/node_modules`, then removed. `./node_modules/.bin/vite build --outDir …/scratchpad/uidist-review --emptyOutDir` exited 0, `built in 11.01s`, with only the chunk-size warning that was there before. The built CSS holds `.explorer .explorer-choice[aria-pressed=true] .explorer-bar{background:var(--surface-card)}` right after the pressed choice's rule. Its braces balance (4154 open, 4154 close). Only two rules in the whole bundle give a bar a background: the base bar's and this one. Afterwards `git status --short` printed nothing.
- [ ] `bash scripts/harness-lint.sh`, run with this file written and uncommitted: `harness-lint: 1 violation(s)`. The one violation is `L1 … review … is PASS-final but story status is 'In Progress'`. It is expected: as instructed, I left the story's Status flip to the session that commits this review, and that flip clears it. Every other line is WAIVED or INFO.
- [ ] `npm run test:playwright`: not applicable. Playwright isn't set up for the Explorer. AC-4 is a manual check after the merge.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI build above is the Vite bundle, not a project build gate.)

## Spec adherence
- [x] Every acceptance criterion that can be checked before the merge has a passing test.
  - **AC-1 (the bar shows in a pressed choice):** PB1 resolves the bar's colour inside a pressed choice and the pressed ground, in Light and in Dark, from `explorer-tokens.css`. It requires at least the unpressed bar's figure against the card, and that figure to be at least 1.1. PB4 guards the cascade model: with the pressed-bar rules taken out, the reading falls back to `.explorer .explorer-bar` at under 1.01:1. The mutations above show PB1 rejects every single-look or too-faint token.
  - **AC-2 (from a design-system token):** PB2 requires exactly one `var(--x)`, declared in `explorer-tokens.css` and not in `explorer-own-tokens.css`. `--surface-card` is at `explorer-tokens.css:109`. The literal mutation fails PB2.
  - **AC-3 (nothing else changes):** PB3 pins the base bar (background, height, radius), the choice bar's 24 px width and `--skeleton-h-sm` height, and the pressed choice's ground, edge, colour and weight. It confines any pressed-bar rule to `background` or `background-color` outside `@media`, refuses any other rule that reaches a bar through a choice, keeps the disabled choices groundless, and keeps `aria-hidden="true"` on both bars (`ExplorerTable.jsx:113`, `NodesTable.jsx:147`). By reading: the diff adds exactly one rule to `explorer.css` (`:604-609`, comment and rule) and changes no JSX. One guard gap: non-blocking finding 2.
  - **AC-4 (seen on staging):** manual, after the merge. It can't be checked at review. See non-blocking finding 4.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story. The selector reaches only a `.explorer-bar` inside a pressed `.explorer-choice`. Of the elements with the class `explorer-choice`, only `ChoiceButton` and `LabelButton` ever hold a bar. The `[aria-current="page"]` choice links (`explorer.css:1650`) share the muted ground but hold no bar. The graph picker's bar (`GraphPicker.jsx:143`) is not inside a choice, so the rule leaves it alone, as the story's Out of scope says.

## ADR adherence
- [x] Files changed match the story's Deviations: one rule after `.explorer .explorer-choice[aria-pressed="true"]`, the colour alone. The fix commit 3e25954c3 touched no test file.
- [x] Layering: ADR 0001 Decision 7 says hand-built pieces are built "in `explorer.css` from tokens alone, under `.explorer`". The rule sits under `.explorer`, takes `var(--surface-card)`, and has no literal. T8 in `tapestry-explorer-tokens` (no colour literal) passes. Its specificity (0,4,0) outranks `.explorer .explorer-bar` (0,2,0) and `.explorer .explorer-bar-choice` (0,2,0), and no Dark-prefixed rule touches a bar, so it wins in both looks. The build confirms that nothing later in the bundle sets a bar's background.
- [x] No new dependencies. The test-side change is an export: `tapestry-explorer-appearance-a11y.test.js` now exports `helpers: { evalColor, collectTokenMap }` beside `run`. Only the new suite imports it. `appearance-setting.test.js` already exports helpers to five suites the same way.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form. Not applicable: no concept and no handle touched.
- [x] Firmware reinstall called out (or performed) if concept definitions changed. Not needed: a stylesheet-only change.
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable.

## Things tests can't catch
- [x] No secrets in committed files. I scanned the diff for keys, `nsec1`, 64-hex strings and the local SBA prefix, and found none.
- [x] No leftover debug logging or `console.log`. The new `console.log` lines are the suite runner's output, as in every suite.
- [x] No commented-out code.
- [x] Error paths and edge cases. Hover sets no ground on a `button.explorer-choice`. Only `a.explorer-choice:hover` has a rule, and it sets colour and underline. Focus draws an outline, not a ground. A disabled or aria-disabled pressed choice keeps the muted ground (`explorer.css:610-615` set no background), so the bar still shows there. Both unpressed bars sit inside the table card (`NodesTable.jsx:551`, `ConceptsTable.jsx:306`), so the story's premise that an unpressed bar stands on the card holds.
- [x] Concurrency / race conditions: none. CSS only.
- [x] Security: no input, nothing injected.
- **Claims checked against sources.**
  - The line numbers the story cites: `explorer.css:483-488` and `:598-603`, at both 57dbb69c2 and HEAD; `ExplorerTable.jsx:113`; `NodesTable.jsx:147`; `GraphPicker.jsx:143`.
  - Where a count can wait: `ConceptsTable.jsx:256` (choices other than "All"), `NodesTable.jsx:371` and `:434`.
  - The bug's origin: `d04c79bd8` (2026-12-10, story 2) added both the pressed choice's muted ground and the choice bar.
  - The picker figures: its panel is `--surface-card` (`explorer.css:2173`), and the bar on the selection tint measures 1.013 in Light and 1.225 in Dark.
  - The Deviations' other figures (hairline 1.25 and 1.00, page 1.02 and 1.52, `--text-muted` 4.42 and 4.92) match the suite's 8-bit helpers.
  - The guide lines the ledger row cites: `:805`, `:807`, `:950`, `:162`, `:163`, `:395`, `:470`.
  - The book state: `tapestry-explorer-first-version` closed 2026-12-13; `tapestry-explorer-change-the-graph` is open, and its epic binds the same guide (`engineering-team/epics/tapestry-explorer-change.md:7`).

## House rules check
- [x] Concept Graph API authority respected. Not applicable.
- [x] No new lint/typecheck/build tooling. None added. The build ran with an existing install, and no `npm install` was run.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] Copy matches the style guide's canonical table verbatim. No copy changed.
- [x] Design-guide patterns honored, with one recorded departure that no fix could avoid. The guide's Skeleton piece says "A bar is `--surface-muted`" and "Bars stand on a card only" (`product-team/guides/tapestry-explorer-design-guide.md:950`). Its Choice button piece gives a pressed choice the muted ground (`:805`) and puts a bar in the count's place while it reads (`:807`). So the guide drew a bar on its own colour, and any fix departs from one of those lines.
  - The chosen departure is the smallest: the colour of one bar, from a token, at exactly row 60's contrast (`:395`).
  - Hiding the bar would break `:807`. Changing the pressed ground would break `:805` and AC-3.
  - It is carried to the product team by `ledger/2026-12-20-pressed-choice-bar-takes-card-ground.md`. That row follows `templates/open-row.md`, its Id repeats its filename, and it is cited by id in the story and the commit message. It names the open book that still binds the guide. Engineering wrote nothing under `product-team/`.
- **On the token choice itself.** Among the design system's grounds and edges, `--surface-card` is the only one that stands apart from the muted ground in both looks at row 60's figure or more. The page ground fails Light (1.02), and the hairline and `--elevate-2` fail Dark. `--text-muted` clears the floor at 4.42 and 4.92, but it would draw a placeholder as heavily as text, and the Deviations rightly reject it. The guide's card ground already serves one foreground use, "the text of a Fails pill" (`:162`). The result is the unpressed bar's two colours swapped, which reads as a deliberate inversion. It holds up.

## Findings

### Blocking
None.

### Non-blocking
1. **`engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.test-plan.md:75`, and `…/10-a-pressed-choices-count-bar-shows.md:44`.** The provenance of 1.13 and 1.35 is stated backwards.
   - The test plan says they are row 60 "computed from the tokens' HSL values rather than the guide's rounded hex values". In fact they are the contrasts of the 8-bit channels, which are exactly the guide's own hex values: `#f0f1ef` on `#ffffff` is 1.1331, and `#2a3441` on `#151c29` is 1.3544. The guide's 1.14 and 1.36 match the *unrounded* HSL (1.1360, 1.3601). So does its row 57: 4.40 where the suite gets 4.42.
   - The story's Deviations bullet says "(the guide's row 60, from the tokens' HSL values)" over the same 1.13 and 1.35.
   - PB1 is unaffected: both sides of its comparison are measured the same way, and contrast is symmetric.
   - Optional rewording: "computed from the tokens' HSL values rounded to 8-bit channels, as the browser paints them and as the guide's hex values give; the guide's 1.14 and 1.36 come from the unrounded HSL."
2. **`test/tapestry-explorer-pressed-choice-bar.test.js:147-152`, `:171`. A guard gap on AC-3's "an unpressed choice's bar … look[s] as before".**
   - PB3 pins the base bar's background but only the choice bar's width and height. Its through-a-choice check needs `.explorer-choice` in the selector, so a background set on `.explorer .explorer-bar-choice` itself slips past.
   - Added beside the fix, `.explorer .explorer-bar-choice { background: var(--surface-card) }` passes all four PB tests. It also passes `tapestry-explorer-appearance-a11y`, `-tokens`, `-table`, `-marks` and `-graph-picker`. Yet it draws every unpressed choice's bar card on card, at 1.00:1: the same bug, moved to the unpressed state.
   - The diff does not do this: by reading, it adds one rule.
   - Optional: have PB3 refuse a background on any rule whose last compound names `.explorer-bar-choice` without a pressed choice before it. Or resolve an unpressed choice's bar colour the way PB1 resolves the pressed one, and require it to equal the base bar's.
3. **`engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md:29`. The graph picker follow-up isn't recorded anywhere durable.**
   - The Out of scope bullet says the picker's pointed-at row bar "is offered as a follow-up". I measured it at 1.013:1 in Light and 1.225:1 in Dark on the selection tint over the panel's `--surface-card`.
   - `git grep` finds no ledger row, `_intake.md` entry or epic line for it. An offer made in chat is lost once the story closes.
   - Ask: before the session ends, file a ledger row (type `bug`) or an `_intake.md` entry, per CLAUDE.md's loose-ends rule.
4. **`engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md:23`. AC-4 is owed after the merge.** The only record of it is the unticked box in a story that will read Done at the review commit.
   - The open row `ledger/2026-12-20-nodes-validation-close-awaits-staging.md` already asks for "'All''s skeleton bar while its count reads" by eye in Light and Dark. One look on staging after this merges can answer both.
   - Ask: record AC-4's result in the story, or name AC-4 in that row, so it isn't dropped.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*
1. None new. The missing `gate:status` line comes from this machine's own rule against the full gate, recorded the same way in story 9's review. It is not a harness defect.

## Verdict
**PASS**

`bash scripts/harness-lint.sh`, run after this file was written: `harness-lint: 1 violation(s)`, the L1 PASS-versus-In-Progress check, which the story's Status flip in the review commit clears (Quality gates above).

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. Left to the committing session, as instructed. While at it, fill the story's `Review:` link (`:40`). Also flip the epic's entry for story 10 (`engineering-team/epics/tapestry-explorer-read.md:27`, "In progress") and its header Status (`:4`, "story 10, another, opened 2026-12-20"), as story 9's were.
- [ ] Completion detection performed. This epic's book, `tapestry-explorer-first-version`, closed on 2026-12-13, and story 10 opens no book of its own (story, Open question 2). There is no book to offer to close. The result goes in the chat, not this file.

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff aa24e2758..988c477ee`: the two commits after the round-1 review commit. a70b9d3ce (test, finding 2) changes the suite and the test plan. 988c477ee (docs, findings 1, 3 and 4) changes the story and the test plan and adds two ledger rows. Nothing under `ui/` or `src/` has changed since 3e25954c3 (`git diff --quiet 3e25954c3 HEAD -- ui src` exits 0), and nothing under `product-team/` changed.
**Scope:** these two commits only. I checked each fix as a fresh claim (reviewer rule 10), including fixes worded from my own round-1 suggestions. Round 1's verdict on the CSS fix stands.

### Quality gates (run by reviewer)
- `npm test`: not run, by this machine's rule (a live personal instance). So there is no `gate:status` line. CI's `stack-free` check on the PR remains the full gate.
- Through the safe wrapper, with the stubs checked first (`7 1`):
  - The new suite at HEAD: `tapestry-explorer-pressed-choice-bar: 4 passed, 0 failed`. Through `test/helpers/gateUnit.js`: `{"pass":4,"fail":0,"skipped":0}`, no strays, exit 0.
  - The ledger and registry suites: `ledger-row-ids` 6/0, `harness-lint` (the suite) 85/0, `live-link-checks` 26/0, `stack-free-npm-test` 6/0 with G2 skipped by design.
  - `grep -c safebin:` over every round-2 log: 0.
- I didn't rerun the other 32 suites of round 1's scoped gate. The suite under review is the only test file in this diff, and no file those suites read has changed (`explorer.css`, the token files, the JSX, the helper suites).
- `bash scripts/harness-lint.sh` at 988c477ee, clean tree: `harness-lint: clean (0 violations)`. Round 1's L1 is gone, since the story now reads Done. A rerun after this section was appended is recorded under the round-2 verdict.
- **Merge check.** `origin/staging` has moved to e6c7fc49e (#529) since the branch was cut. None of its three commits touch `ui/src/pages/explorer/`, `test/registry.js` or the two helper suites. `git merge-tree --write-tree origin/staging HEAD` exits 0 (clean).

### Each round-1 finding
1. **Fixed.** Story `:44` and test plan `:76` now say that 1.13 and 1.35 come from 8-bit channels, which are the guide's hex values, and that the guide's 1.14 and 1.36 come from the unrounded HSL. I re-derived this rather than recognising my own words:
   - Wherever the two methods differ, the guide's figure is the unrounded one. Row 60 is 1.14/1.36 (8-bit: 1.13/1.35). Row 61 Light is 1.41 (8-bit: 1.42). Row 62 Light is 1.27 (8-bit: 1.28). Row 57 Light is 4.40 (8-bit: 4.42). Row 63 agrees both ways.
   - The hex claim holds for every ground the Deviations name: `#f0f1ef`, `#ffffff`, `#2a3441` and `#151c29`, plus the page and hairline values `#f3f3f1`, `#d6d9db` and `#0b0f19`. Each is the 8-bit rounding of its token's HSL.
   - The hairline (1.25 and 1.00) and page (1.02 and 1.52) figures are 8-bit, so "These figures" is accurate. `--text-muted`'s 4.42, in the next sentence, is 8-bit too.
2. **Fixed, with one over-reach** (round-2 finding 1). PB3 (8) (`test/tapestry-explorer-pressed-choice-bar.test.js:174-185`) refuses a ground on any selector whose last compound names `.explorer-bar` or `.explorer-bar-choice`, in either look and under any `@media`. Its only exemptions are the base rule outside `@media` and a rule that reaches the bar in a pressed choice. I ran each mutation against the round-1 suite (3e25954c3's copy, its paths pointed at the worktree) and against HEAD's:

   | Added beside the fix | Round-1 suite | HEAD suite |
   |---|---|---|
   | A: `.explorer .explorer-bar-choice` ground | passes all | PB3 fails |
   | B: `:root[data-appearance="dark"] .explorer .explorer-bar` ground | PB1, PB4 fail | PB1, PB3, PB4 fail |
   | C: `.explorer-bar-choice` ground under `@media (max-width: 1023px)` | passes all | PB3 fails |
   | D: `.explorer .explorer-bar` ground under `@media` | passes all | PB3 fails |
   | E: `background-color` on `.explorer-bar-choice` | passes all | PB3 fails |
   | F: `.explorer-bar-choice:hover` ground | passes all | PB3 fails |
   | G: `.explorer-table-card .explorer-bar-choice` ground | passes all | PB3 fails |
   | H: `.explorer-filter-row .explorer-bar` ground | passes all | PB3 fails |
   | J: `.explorer-picker-kind-active .explorer-bar` ground (cannot reach a choice) | passes all | **PB3 fails** |
   | K: `.explorer-picker-kind-active .explorer-picker-count-bar` ground | passes all | passes all |
   | L: `.explorer-list-bar` ground | passes all | passes all |
   | M: `.explorer-preview .explorer-bar` ground (cannot reach a choice) | passes all | **PB3 fails** |

   Every way I found to move the bug to the unpressed choice (A to H) now fails. All twelve round-1 mutations give the same outcome on both suites. J and M are the over-reach.
3. **Fixed.** `ledger/2026-12-20-picker-pointed-row-bar-unseen.md`, type `bug`, is cited by id from the story's Out of scope (`:29`). Its claims check out (listed below).
4. **Fixed.** `ledger/2026-12-20-pressed-choice-bar-staging-check.md`, type `cleanup`, is cited by id from the new Deviations bullet (story `:46`). It points to the nodes-validation row without editing it. One wording nit: round-2 finding 2.

### Claims checked against the files they cite
- **The picker row:**
  - The bar's classes are at `GraphPicker.jsx:143`.
  - `.explorer .explorer-picker-kind-active` sets `--tone-brand-bg` and `--tone-brand-border` (`explorer.css:2240-2243`).
  - The tapestry kind is counted (`src/lib/explorerGraphPicker.js:12`), `DEFAULT_KIND` is `'tapestry'` (`:18`), and the picker opens on it (`GraphPicker.jsx:25`).
  - The bar on the tint measures 1.013 in Light and 1.225 in Dark, with the tint over the panel's `--surface-card`.
  - The Fix-shape figures check out: hairline 1.268 and 1.225, card 1.118 and 1.106, muted 1.013 and 1.225.
- **The staging-check row:**
  - Its rgb values are the tokens' 8-bit values.
  - The nodes-validation row's by-eye list does ask for "All"'s skeleton bar (`ledger/2026-12-20-nodes-validation-close-awaits-staging.md:14-16`).
  - The test plan's § Manual verification exists.
- **Ledger form:** both ids are well formed and repeat their filenames. Their headers follow `templates/open-row.md`. L15 is clean.
- **The round-1 On-PASS items were done in aa24e2758:** story `:3` reads Done, `:40` links this review, and the epic's `:4` and `:27` read Done.
- **The coordinator's round-2 message, corrected.** It said three rules "used to slip past". B didn't: the round-1 suite already failed it on PB1 and PB4, because in Dark the reference bar became card on card. The test plan's edge-case line (`:27`) says this correctly ("the Dark one fails PB1 and PB4 too … the first passed every PB test"). Only the message overstated it. C did pass every PB test before (8).

### Findings

#### Blocking
None.

#### Non-blocking
1. **`test/tapestry-explorer-pressed-choice-bar.test.js:178-185`, with `ledger/2026-12-20-picker-pointed-row-bar-unseen.md:15`. PB3 (8) refuses rules that can't reach a choice's bar, including the natural fix for the row this round opened.**
   - Mutation J (`.explorer .explorer-picker-kind-active .explorer-bar { background: … }`) colours only the picker's pointed-at row, yet it fails PB3. The failure message says it sets "a choice bar's ground". So does M, a bar in another panel.
   - J is the plain way to write the "one rule that colours the bar inside `.explorer-picker-kind-active`" that the picker row's Fix shape asks for. The row gives no warning.
   - Over-reach is the safe direction for a guard: it missed none of the eight bug-moving cases. The cost lands on future work, as a loud failure with a misleading message, not as silent harm. So it isn't blocking.
   - Ask, either or both: add a sentence to the picker row's Fix shape. It should say PB3 (8) refuses such a rule, and that the fix should either target `.explorer-picker-count-bar` (mutation K passes, at specificity (0,3,0) over the base bar's (0,2,0)) or widen (8)'s exemptions in the same story. And word the assertion as "a bar's ground", saying the check is deliberately broad.
2. **`ledger/2026-12-20-pressed-choice-bar-staging-check.md:13`: "One look on staging after both merges".** PR #527 is already on `origin/staging`: 57dbb69c2, this branch's base, is its merge, and `git merge-base --is-ancestor` confirms it. Only this story's merge remains. Ask: "after this story's merge".

#### Harness friction
None.

### Verdict
**PASS**

The story stays Done. Both findings are optional wording or guard refinements, and nothing in this round reopens the CSS fix.

`bash scripts/harness-lint.sh`, rerun with this section appended (uncommitted): `harness-lint: clean (0 violations)`.

## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git show db187531a` ("docs: fix review round 2's findings 1 and 2"). Three files, one line each: the picker row's Fix shape, one sentence of the staging-check row, and PB3 (8)'s failure message in the suite (`git diff --numstat 988c477ee db187531a -- test/` gives `1 1`). Nothing under `ui/` or `src/` has changed since 3e25954c3.
**Scope:** this commit only. Rounds 1 and 2 stand.

### Quality gates (run by reviewer)
- `npm test`: not run, by this machine's rule. There is no `gate:status` line, and CI's `stack-free` check on the PR remains the full gate.
- Through the safe wrapper, with the stubs checked first (`7 1`):
  - The suite at HEAD: `tapestry-explorer-pressed-choice-bar: 4 passed, 0 failed`. Through `test/helpers/gateUnit.js`: `{"pass":4,"fail":0,"skipped":0}`, no strays, exit 0.
  - Round 2's 27-case mutation run against HEAD's suite: its output is identical, line for line, to round 2's run (`diff` empty). So only the message changed, not what PB3 decides.
- `bash scripts/harness-lint.sh` at db187531a, clean tree: `harness-lint: clean (0 violations)`. The rerun after appending is below.

### Each round-2 finding
1. **Fixed.**
   - The picker row (`ledger/2026-12-20-picker-pointed-row-bar-unseen.md:15`) now says to write the rule on `.explorer .explorer-picker-kind-active .explorer-picker-count-bar`. It also says that a selector ending in `.explorer-bar` fails PB3 (8) unless that story widens it. Both statements match what the suite does.
   - No rule in `explorer.css` names `.explorer-picker-count-bar`, so the recommended selector at (0,3,0) would win over `.explorer .explorer-bar` at (0,2,0).
   - The new failure message (`test/tapestry-explorer-pressed-choice-bar.test.js:184`) names the two guarded classes and points to a bar's own class. I printed it for both rules the coordinator named: `.explorer .explorer-picker-kind-active .explorer-bar` and `.explorer .explorer-bar-choice` each fail PB3 with that text. `.explorer .explorer-picker-kind-active .explorer-picker-count-bar` passes 4 of 4.
2. **Fixed.** `ledger/2026-12-20-pressed-choice-bar-staging-check.md:13` now says PR #527 is already on staging. The branch was cut from its merge, `57dbb69c2` ("Merge pull request #527 …", an ancestor of `origin/staging`, as checked in round 2), so one look after this story's merge answers both rows.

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
