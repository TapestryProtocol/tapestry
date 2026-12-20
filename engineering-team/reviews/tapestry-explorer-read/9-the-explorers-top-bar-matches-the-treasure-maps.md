# Review: Story 9 — The Explorer's top bar matches the Treasure Map's, and its wordmark goes home

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-19
**Diff:** `git diff 060262ca2...HEAD` (commit d1f0a31a0; base origin/staging 060262ca2; five commits: story, ADR, failing tests, implementation, Amendment 1 ratification)
**Story:** `engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md` (as amended by Amendment 1, which the owner ratified on 2026-12-19)
**Test plan:** `engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run, by this machine's rule.** The local Docker stack is a live personal instance, and the full gate writes to it. So there is no `npm run gate:status` line for this review. CI runs the full gate on the PR, and that run is the one remaining check. In its place I ran a scoped gate through the session's safe wrapper (curl and docker stubbed first on PATH, a dead `BRAINSTORM_CONF_PATH`, dead endpoints). No run printed a `safebin:` line.
  - The five suites the story touches, each on its own: `tapestry-explorer-top-bar` 8 passed, 0 failed. `tapestry-explorer-page` 37 passed, 0 failed. `tapestry-explorer-appearance-a11y` 7 passed, 0 failed. `tapestry-explorer-wiring` 11 passed, 0 failed. `tapestry-explorer-trail` 26 passed, 0 failed.
  - Every `test/tapestry-explorer-*.test.js` (77 suites) plus `test/stack-free-npm-test.test.js` (G5: every suite registered): `TOTAL 78 suites: 999 pass, 0 fail, 1 skipped, 0 crashed`. The one skip is G2, the offline live-stack check, as on the base.
  - I grepped `test/` for any other suite that reads `ExplorerFrame`, `explorer.css`, `explorer-own-tokens`, `BrainstormDesignShell`, `brainstorm-wordmark` or the registry. Of those, the ones that bear on this change are `gate-side-by-side` (it loads the real registry's list) and `manage-treasure-map-page` (it mounts the design shell). Both together: `TOTAL 2 suites: 51 pass, 0 fail, 2 skipped, 0 crashed`. The rest read the registry for unrelated strings. Only `test/registry.js` lists suites, so no CI shard or document needs a new line.
  - **Red first, re-derived.** I extracted the tree at 3232c8970 (the tests, before the implementation) into the scratchpad and ran the new suite on it: `tapestry-explorer-top-bar: 2 passed, 6 failed`, with TB1 to TB6 failing and TB7 and TB8 passing. That matches the test plan's Verification section.
- [x] UI build: `node node_modules/vite/bin/vite.js build` in `ui/` passed (built in 13.14 s, with only the chunk-size warning that was there before). The built CSS holds the four new rules as written (`.explorer .explorer-top-bar`, `-inner`, `.explorer-home`, `.explorer-home img`) and no `explorer-wordmark-*` rule. Its braces balance (4153 open, 4153 close). The build left the working tree clean.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [ ] `npm run test:playwright`: not applicable. Playwright isn't set up for the Explorer, and the reviewer has no browser.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI build above is the Vite bundle, not a project build gate.)

## Spec adherence
- [x] Every acceptance criterion has a passing test.
  - **AC1 (the wordmark goes home):** TB1 covers all seven gate states: one `a` to `/` named "Brainstorm home", not taken out of the Tab order, not hidden, holding one image and no text. TB2 checks that a press goes through the router `Link`. TB3 checks that the link equals the design shell's. A real `a` with an href follows Enter natively. That isn't exercised by a key event, and the test plan argues why. The implementer's browser check clicked it.
  - **AC2 (the same wordmark):** TB1 counts one wordmark image. TB3 checks that its src, alt and draggable equal the shell's. TB4 checks that `--wordmark-h` equals `.bsd-logo img`'s height and that no rule hides the wordmark. AA1 checks that the black and white swap is gone. `ui/public/brainstorm-wordmark.svg` is a `#7237FF` to `#13D2E5` gradient, so it is the purple-to-cyan image.
  - **AC3 (the same bar):** TB5 checks the bar: sticky, `--z-top-bar` equal to `.bsd-nav`'s 40, height 64 px, a `color-mix` of `--surface-page` at the alpha read from `--bsd-nav-glass`, both blur forms at the shell's blur, no line in any context, no padding of its own. TB6 checks the inner column: `--container-app` equal to the shell's 1280 px, `--space-6` equal to its 24 px, and the context row in the same column.
  - **AC4 (the Explorer's own items stay):** TB1 checks the reading order in every state. P4 checks it with the real account menu. TB7 checks the narrow-window rule and `showAlerts: false`.
  - **AC5 (nothing else changes):** TB8 checks that the design shell's link and its `.bsd-nav*` values still stand. `git diff --quiet 060262ca2...HEAD` over `BrainstormDesignShell.jsx`, `styles.css`, `ui/src/pages/explorer/ds/`, `ui/public/explorer-ds/` and `src/lib/explorerWords.js` exits 0, so none of those changed. The rest of the Explorer is held by the other 76 Explorer suites, all green.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] Files changed match the ADR's implementation notes. Phase 4 (d8592900b) changed only `ExplorerFrame.jsx`, `explorer-own-tokens.css` and `explorer.css`, plus its own story and ADR records. It changed no test.
  - **Decision 1:** `ui/src/pages/explorer/ExplorerFrame.jsx:59-61` is a router `Link to="/"` with class `explorer-home` and `aria-label={HOME_LINK_NAME}`, holding the product's wordmark. The constant is at `:33`, with a comment naming `BrainstormDesignShell.jsx`. "Explorer" stays a plain span outside the link. The `Wordmark` import and `BASE_PATH` are gone.
  - **Decision 2:** the three swap rules are deleted. `--wordmark-h: 26px` is at `explorer-own-tokens.css:11`.
  - **Decision 3:** `explorer.css:232-240` is the bar: sticky, `top: 0`, `--z-top-bar`, `--top-bar-h`, the `color-mix` ground, both blur forms, and no border or padding. `:241-249` is the inner column, exactly as the ADR specifies. `:251-259` are the home-link rules. `--top-bar-blur: 12px` is at `explorer-own-tokens.css:10`. `--top-bar-h`'s comment (`:9`) lost "with its 1 px line".
  - **Decision 4:** the Status lines of `tapestry-explorer-read/0001` and `tapestry-explorer-finish/0003` read word for word as the implementation notes give them.
- [x] Layering and module boundaries respected. Every new selector sits under `.explorer`. T8 (no colour literal, link `:hover` rule) passes in `tapestry-explorer-tokens`. The ADR's line references check out: `styles.css:10031-10046`, `:9864`, `:9986`, `:10439-10441`, `explorer-tokens.css:165` and `App.jsx:170`. So do its colour pairs: `hsl(80 8% 95%)` is `#f3f3f1` and `hsl(223 41% 7%)` is `#0b0f19`.
- [x] No new dependencies. `react-router-dom` was already the app's router, and `ExplorerPage` is mounted under `RouterProvider` (`ui/src/App.jsx:168`, `:360`, `:629`).
- **Deviations from the ADR, named explicitly:**
  1. **Amendment 1: `aria-hidden="true"` on the wordmark image** (`ExplorerFrame.jsx:60`). It is ratified, and recorded in the story's Deviations. I checked its premise: AA6 (`test/tapestry-explorer-appearance-a11y.test.js:738-740`) does require a non-empty alt or `aria-hidden` on every Explorer image. What a reader hears is unchanged, since the link's name comes from its `aria-label`. TB3 compares the attributes Decision 1 names, and draggable, and passes.
  2. **The rule order:** `.explorer .explorer-brand` moved below the new home-link rules (`explorer.css:260-264`), with its declarations unchanged. It shares no selector with its neighbours, so this is cosmetic.
  3. No other deviation.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form. Not applicable: the change touches no concept and no handle.
- [x] Firmware reinstall called out (or performed) if concept definitions changed. Not needed, as ADR 0009 Consequences says.
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable: this is a page-look change.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging or `console.log`. The only new `console.log` lines are the suite runner's output, as in every suite.
- [x] No commented-out code.
- [x] Error paths and edge cases handled where it matters. The link depends on no state. Leaving the page mid role check unmounts the page through the router, as the account menu's links already do.
- [x] Concurrency and race conditions: none introduced.
- [x] Security: no input, nothing injected. The link's target is a literal.
- **Two browser behaviours a parsed stylesheet can't show, checked by reading:**
  - `backdrop-filter` makes the bar the containing block for fixed-position descendants. The only things inside the bar that position themselves are the account menu's dropdown and its Appearance popover. Both are `position: absolute` (`styles.css:2806-2807`, `:2965-2966`), the dropdown from `.bs-usermenu` (`position: relative`, `:2773-2774`), and `BrainstormUserMenu` renders no fixed modal. The bar clips no overflow, and it already formed a stacking context (sticky plus z-index) before this change. So the menus still open over the page as before. The design shell runs the same menu under the same filter.
  - `color-mix()` appears for the first time in the codebase here, and the ADR authorized it. Browsers have supported it since 2023. An old browser would draw the bar fully transparent.
- **The implementer's browser check, judged as evidence** (story Deviations):
  - Every measured figure follows from the code. At 1024 px the column is the viewport, so the wordmark sits at x 24. At 1600 px, (1600 − 1280) / 2 = 160, and 160 + 24 = 184, for both the Explorer and `/treasure-map`. The bar is 64 px from `--top-bar-h`. The ground and blur figures are what the rule says.
  - The check ran signed out, so it didn't exercise the account menu opening under the new filter. My reading above covers that.
  - It doesn't say it watched the blur while the page scrolled. The "12 px blur" reads as a computed-style figure.
  - The 62 px signed-out `/treasure-map` bar against the Explorer's fixed 64 px is a real difference. The story records it, and against the signed-in shell, which is the one an owner or admin sees, the heights match.

## House rules check
- [x] Concept Graph API authority respected. Not applicable.
- [x] No new lint, typecheck or build tooling.
- [x] No SBA pubkey literal, and no `LEGACY_*` constant touched.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] Copy matches the words file. "Explorer" (X1), X2, X3, X5 and X6 are unchanged. "Brainstorm home" is not an Explorer word: it is the design shell's name, held as a module constant and pinned equal to the shell's by TB3 (ADR Decision 1).
- [ ] Design-guide patterns honored: **the story departs from the binding design guide on purpose,** at the owner's request, through the approved story and the accepted ADR. The departure itself is ratified. The record of it is not accurate, and it is routed to a book close that has already happened. See non-blocking findings 1 and 2.

## Findings

### Blocking
None.

### Non-blocking
1. **`engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md:50` and `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md:112`: the design-guide departures name the wrong file and list too few.** Both say the words file (`product-team/guides/tapestry-explorer-design-words.md`) "draws the bar with the black and the white wordmark".
   - The words file says nothing about wordmark forms. Its only mention of the wordmark is `:1556`, "the wordmark at the left".
   - The black and white wordmark is drawn by the design guide, `product-team/guides/tapestry-explorer-design-guide.md` (`:287`, `:1185`, `:1306`), and by the queue's acceptance in `product-team/stories-queue.md:757`.
   - The same design-guide section (`:1180-1195`, "Top bar") also specifies that the bar mounts the design system's Wordmark (`:1182`), a 24 px wordmark (`:1185`), and the `--surface-card` ground with a 1 px `--border-hairline` line (`:1184`). Each of those is now also a departure, and none is recorded as one.
   - Asked change: rewrite the Deviations entry and the Consequences bullet to name the design guide's lines. List the full set: the source (no design-system Wordmark), the form (gradient, not black and white), the height (26 px, not 24), the ground (translucent page colour, not card), the line (none), and the column (centred, not edge to edge). Keep the words-file gap for "Brainstorm home".
2. **The same two places route the departures "for the product team at the book's close", but that book closed on 2026-12-13.** The book is `engineering-team/audits/tapestry-explorer-first-version/book.md:4` (`**Status:** Closed`), and its PRD addendum is already written. As written, nothing will carry these departures to the product team. Asked change: give them a surface that will be read. That could be an `OPEN.md` row or a `ledger/` row naming the design-guide lines from finding 1, or the open Explorer book (`engineering-team/audits/tapestry-explorer-change-the-graph/book.md`) if the owner wants this story counted there. Then point the Deviations entry at it.
3. **`engineering-team/epics/tapestry-explorer-read.md:4` and `:18-25`: the epic file still reads "Done (all 8 stories Done 2026-12-13 …)", and its story list stops at 8.** Story 9 sits in this epic's folder with no line in the epic. Asked change: add story 9 to the list, and reword the Status line (for example "stories 1 to 8 Done 2026-12-13; story 9, a bug after the book closed, Done 2026-12-19"). Keep it `Done`: reopening it to Active would fire harness-lint L2 under the closed book (OPEN.md rows 129 and 322). This can go in the review commit or the PR.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*
1. **No intake path for a bug story in an epic whose book is closed.**
   - `engineering-team/workflows/0-intake.md` step 4 offers three paths: join an open book, start a new book, or no book for a doc, typo or one-liner. A post-close bug fix to a shipped epic fits none of them.
   - Reopening the epic would trip L2, the gap OPEN.md rows 129 and 322 already track. So story 9 was filed into a Done epic, unlisted. Its Deviations then pointed at a book close that had already happened (findings 2 and 3).
   - The row should ask intake to say where such a story goes, and where its product-team feedback lands. It could cite rows 129 and 322 rather than repeat them.

## Verdict
**PASS**

The code does what the story asks and what ADR 0009 says, as amended. The home link is the design shell's own. The bar takes the shell's look through tokens alone. The Explorer's items, the narrow-window rule and the design shell are unchanged. Every acceptance criterion has a check that compares against the shell's live values rather than copied numbers. I re-derived the red-first record. Every Explorer suite, the registry suite and the two registry and shell readers are green, the UI builds, and harness-lint is clean. The one change from the ADR, Amendment 1, is ratified.

The three findings are records only. They change no behaviour and don't stop a merge, but finding 2 means the design-guide departures would never reach the product team, so they are best fixed before the PR.

This PASS stands on a scoped gate: this machine's rule forbids the full `npm test`. The full gate in CI on the PR is the remaining check.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. Left to the main session, as instructed.
- [ ] Completion detection performed; the result goes in the chat, not in this file. `/close-book` offered if the book looks complete.

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-19
**Diff:** `git show f6b072c31` ("docs: fix review findings 1 to 4"). Five files: ADR 0009, the epic file, the story, and two new ledger rows. It changes no code and writes nothing under `product-team/` (`git show --name-only` checked).
**Scope:** only this commit. Round 1's verdict on the code stands, and nothing in this round reopens it.

### Quality gates (run by reviewer)
- `bash scripts/harness-lint.sh` at f6b072c31 with a clean tree: `harness-lint: clean (0 violations)`. L2 (closed book means every epic it lists is Done) and L15 (ledger ids) are both clean.
- Through the safe wrapper: `test/ledger-row-ids.test.js`, `test/harness-lint.test.js`, `test/live-link-checks.test.js`: `TOTAL 3 suites: 117 pass, 0 fail, 0 skipped, 0 crashed`. No `safebin:` line.
- `npm test`: not run, by this machine's rule (live personal instance). So there is no `npm run gate:status` line. CI's full gate on the PR is still the remaining check.

### Each round-1 finding
1. **The departures name the right file now, but the list of places is still short.** The words-file error is gone, and the six departures are named against the design guide. Every line the commit cites checks out (listed below). The list of *places* that still draw the earlier bar is incomplete, though. My round-1 list was short, and the fix copied it. See round-2 finding 2.
2. **The departures now have a surface that will be read, but the reason given is partly wrong.** The ledger row is a sound surface. The reason given for it is wrong. See round-2 finding 1.
3. **Answered.** The epic file's Status line (`engineering-team/epics/tapestry-explorer-read.md:4`) stays `Done` and names story 9. The list holds story 9 at `:26`. The story's Status is Done, and L2 is clean.
4. **Answered.** `ledger/2026-12-20-intake-misses-closed-book-epics.md` is a `meta` row for intake's missing path. Two small issues are in round-2 findings 3 and 4.

### Claims checked against the files they cite (all accurate)
- Design guide `product-team/guides/tapestry-explorer-design-guide.md`: `:1180-1195` is the Top bar section. `:1182` names the design system's Wordmark. `:1184` gives `--surface-card` and the 1 px `--border-hairline`. `:1185` gives 24 px, black in Light and white in Dark. `:287` gives the white wordmark in Dark, and `:1306` the wordmark "in its black form and its white form".
- `product-team/stories-queue.md:757` (queue story 28's appearance check) says "the top bar shows the white wordmark".
- The words file has no "Brainstorm home" and no home-link entry. Its only "home" hits are the sample host `home.tapestry.example`.
- As built: `ExplorerFrame.jsx:33` (`HOME_LINK_NAME = 'Brainstorm home'`), `:59-60` (`Link to="/"` around `/brainstorm-wordmark.svg`). `styles.css:10041` (`.bsd-logo img` 26 px), `:9864`/`:9986` (`--bsd-nav-glass` at 0.78). `explorer.css:237` (`color-mix` of `--surface-page` at 78%), with no border. `explorer-own-tokens.css:10` (12 px blur).
- `engineering-team/audits/tapestry-explorer-first-version/book.md:4` is Closed, and `:6` gives 2026-12-13. Its `prd-addendum.md` exists.
- `engineering-team/workflows/0-intake.md:35-39`: step 4 has four cases, as the meta row says. Round 1's "three paths" merged the two new-book cases. `scripts/harness-lint.sh:13`, `:138-157` is L2 as described. `workflows/5-review.md:42` is § "Completion detection".
- Ledger form: both ids match the pattern and repeat their filenames. They use the UTC day: the commit is 22:46 −05:00, which is 2026-12-20 03:46 UTC. The header fields follow `templates/open-row.md`, and the types are `docs` and `meta`. The ADR, the story and the epic cite the row by id.

### Correcting round 1 (reviewer rule 10)
- Round 1 asked for a further departure, "the column (centred, not edge to edge)". **That ask was wrong.** The canvas's own top bar already draws a centred column: `product-team/guides/tapestry-explorer-wireframes/R3-TopBar.dc.html:19` has `max-width: var(--container-app); margin: 0 auto; padding: 0 var(--space-6)`. The guide says nothing else about the bar's column; `:715` sets the main area's. So the built column follows the canvas. The implementer was right to leave it out.

### Findings

#### Blocking
1. **"The book these documents belong to closed" is false.** It appears in `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md:112` and in `ledger/2026-12-20-explorer-top-bar-departs-design-guide.md:20`. The row's title (`:1`, "its book closed") says the same.
   - The same PRD, design guide and words file anchor an open book. `engineering-team/audits/tapestry-explorer-change-the-graph/book.md:4` is `Open`, and `:10` is PRD-backed by `product-team/prd/tapestry-explorer.md` §9.
   - Its epic binds them at review today. `engineering-team/epics/tapestry-explorer-change.md:7`: "Binding at review. Every earlier rule of the guide still binds". It binds the phase-2 wireframes too.
   - So the documents that now disagree with the built bar have a live reader: every Phase 2 review. A Phase 2 reviewer who walks design-guide adherence will meet a bar that departs from the Top bar section. Nothing tells them ADR 0009 made that departure on purpose.
   - The story's own sentence (`9-the-explorers-top-bar-matches-the-treasure-maps.md:50`, "This epic's book closed") is accurate. The ADR's and the row's are not.
   - Asked change: say that story 9's *epic's* book closed. Name the open epic `tapestry-explorer-change` as a current reader of the stale Top bar section and wireframes. Keep the ledger row as the surface. Whether story 9 is counted in the open book is the owner's call, as round 1 said.
2. **The places that still draw the earlier bar are listed too few times.** This is round-1 finding 1's class again, and my own list started it. The count of six departures is right. These places are missing:
   - Design guide `:453`, V23: "The top bar holds the design system's Wordmark". This is the verification line a design review walks.
   - The PRD, the anchor of both books. `product-team/prd/tapestry-explorer.md:747` says "the top bar shows the white wordmark". `:774`, principle 12, says "The Explorer mounts the Brainstorm design system's Button, Card and Wordmark as they are".
   - The ten phase-2 wireframes in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Each draws a 24 px wordmark that swaps black for white, for example `Sets.dc.html:49` and `:224`. They are binding at review for the open epic (finding 1).
   - So the row's Fix shape (`ledger/2026-12-20-explorer-top-bar-departs-design-guide.md:22`), "its two other mentions", is an undercount. The row names no PRD line at all.
   - Asked change: add these places to the ADR bullet (`0009…md:112`), to the row's table (the cells of departures 1 and 3) and Fix shape, and to the story's Deviations line (`:50`). The guide's call 69 (`:2970`) records the same choice as history; whether to edit it is the product team's call.

#### Non-blocking
3. **`ledger/2026-12-20-intake-misses-closed-book-epics.md:16` breaks the citation rule.** Its Pointer cites the other row by path. OPEN.md:22 and `templates/open-row.md` both say to cite the id, never the path. It also points at "findings 2 to 4", but this review numbers non-blocking findings 1 to 3 and harness friction 1, so there is no finding 4. Asked change: write "OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide`" and "non-blocking findings 2 and 3, and harness friction 1".
4. **The meta row's Fix shape (`:14`) leaves out a case.** It offers "no book" or "a new small book". It leaves out joining an open book of the same PRD, which is the case story 9 was actually in (finding 1). Worth adding as a third option.

#### Harness friction
None new. Reviewer rule 10 already covers a fix that copies the reviewer's own list. This round is that rule working.

### Reasoning
This commit's only job is to make the record of the departures accurate and complete, so accuracy is the thing under review, as in a docs-mode story. In round 1 the deliverable was code, and it was right, so record errors there were non-blocking. Here the record is the deliverable. It states a false premise (finding 1) in the ADR and in the row's title. It also omits the PRD and the binding phase-2 wireframes from the places the product team is told to fix (finding 2). Both fixes are a few sentences. Round 3 needs to check only those sentences, and findings 3 and 4 if they're taken. The story's Status can stay Done, since the code isn't in question.

### Verdict
**CHANGES_REQUESTED**

Findings 1 and 2 above are the two blocking items. Each is a wording fix in the records, with the file and line given.
