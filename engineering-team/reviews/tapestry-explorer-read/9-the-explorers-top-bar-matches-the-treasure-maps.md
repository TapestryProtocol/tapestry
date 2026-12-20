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

## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-19
**Diff:** `git show 77aa88d9d` ("docs: fix review round 2's findings"). Five files: ADR 0009 (`:112`), the open epic `tapestry-explorer-change` (one new guardrail, `:48`), the story's Deviations (`:50`) and the two ledger rows. It changes no code and writes nothing under `product-team/` (`git show --stat` checked).
**Scope:** only this commit. Round 1's verdict on the code stands.

### Quality gates (run by reviewer)
- `bash scripts/harness-lint.sh` at 77aa88d9d with a clean tree: `harness-lint: clean (0 violations)`. L15 (ledger ids and header fields) and L2 are clean.
- Through the safe wrapper: `test/ledger-row-ids.test.js`, `test/harness-lint.test.js`, `test/live-link-checks.test.js`: `TOTAL 3 suites: 117 pass, 0 fail, 0 skipped, 0 crashed`. No `safebin:` line. The runner prints a line for any suite whose output holds one, and it printed none.
- `npm test`: not run, by this machine's rule (live personal instance). So there is no `npm run gate:status` line. CI's full gate on the PR is still the remaining check.
- The optional independent check (`workflows/5-review.md:36`) was not applied.

### Each round-2 finding
1. **Answered.** ADR `:112` and the row (`:1`, `:22`) now say that story 9's *epic's* book closed. They name the open book `tapestry-explorer-change-the-graph` as a current reader of the documents. They keep the ledger row as the surface, and they leave to the owner whether story 9 counts in the open book. The row's new title is accurate. One citation in the new text is loose: see non-blocking finding 2.
2. **Partly answered.** Every place round 2 named is now listed, in the cells round 2 asked for:
   - V23 (guide `:453`) and principle 12 (PRD `:774`) under departure 1.
   - PRD `:747` under departure 3.
   - The Phase 2 wireframes.
   - Call 69 (guide `:2970`), as history.

   But round 2's count of the Phase 2 wireframes was wrong, and the fix now states that count as a closed list. See blocking finding 1.
3. **Answered.** The meta row's Pointer (`ledger/2026-12-20-intake-misses-closed-book-epics.md:16`) cites "OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide`" by id. It names "non-blocking findings 2 and 3, and harness friction 1", this review's own numbering.
4. **Answered.** The meta row's Fix shape (`:14`) adds a third option, joining an open book of the same PRD, and says the owner picks among the three. Its premise is slightly loose: see non-blocking finding 2.

### Claims checked against the files they cite
Accurate:
- **Design guide** (`product-team/guides/tapestry-explorer-design-guide.md`):
  - `:287`: the white wordmark in place of the black one.
  - `:453`: V23, "The top bar holds the design system's Wordmark".
  - `:1182`, `:1184` and `:1185`: inside the Top bar section, `:1180-1195`.
  - `:1306`: the Wordmark "in its black form and its white form".
  - `:2970`: call 69, "The screens mount the button, the card and the wordmark as they are".
  - The guide's other wordmark lines (`:117`, `:1194`, `:1345` (B1), `:2528`, `:2881`) say only "the wordmark". The built bar still holds a wordmark, so none of them is a departure.
- **PRD** (`product-team/prd/tapestry-explorer.md`):
  - `:747` (§5.20): "the top bar shows the white wordmark".
  - `:774` (§5.21, principle 12): "mounts the Brainstorm design system's Button, Card and Wordmark as they are".
  - `:271` and `:749` say only "the wordmark".
- **Queue:** `product-team/stories-queue.md:757` says "the top bar shows the white wordmark".
- **The first-version canvas:** `R3-TopBar.dc.html:20-21` mounts the design system's Wordmark, `variant="black"` in Light and `"white"` in Dark, at `wordmarkHeight: 24` (`:104`). It is the only first-version board that draws the wordmark, and 103 of that folder's boards import an R3 top-bar board. So naming the R3-TopBar artboards covers that canvas.
- **`Sets.dc.html`:** `:49` is a 24 px image with alt "Brainstorm", and `:224` switches the image on `dark`. The two images are canvas blobs that are not in the repository. So I could check that the image switches, but not its colours. "Black for white" rests on the guide's rule at `:1185`.
- **"Five other places"** (ADR `:112`) reads correctly as the guide's other lines, the PRD, the queue and the two canvases.
- **The books and the intake workflow:**
  - `engineering-team/audits/tapestry-explorer-first-version/book.md:4` is Closed, `:6` gives 2026-12-13, and its `prd-addendum.md` exists.
  - `engineering-team/epics/tapestry-explorer-read.md:5` names that book.
  - `engineering-team/audits/tapestry-explorer-change-the-graph/book.md:4` is Open, and `:10` anchors it on the same PRD.
  - `engineering-team/workflows/0-intake.md:35-39` gives step 4's four cases.
  - `workflows/5-review.md:42` is § "Completion detection".
- **Ledger form:** both ids are unchanged and repeat their filenames. The header fields follow `templates/open-row.md`, with Status OPEN and Done —. Every citation of the departures row in the changed text (the ADR, the story, the epic and the meta row) is by id. The departures row's title changed. The row is not on staging yet, and OPEN.md:21 fixes only a row's id and its place.

Not accurate: the count of Phase 2 wireframes (blocking finding 1), and the `:7` citation for the PRD (non-blocking finding 2).

### The new guardrail (`engineering-team/epics/tapestry-explorer-change.md:48`)
Round 2 did not ask for this bullet, so I judged it on its own.
- **Accurate.** It describes the built bar as ADR 0009 and the code give it:
  - a router `Link to="/"` around `/brainstorm-wordmark.svg`, one image in both looks (`ui/src/pages/explorer/ExplorerFrame.jsx:59-60`);
  - a `color-mix` ground with a backdrop blur, and no border (`ui/src/pages/explorer/explorer.css:232-240`).

  Its sentence "The guide, the PRD and the Phase 2 wireframes still draw the earlier bar" is true and gives no count, so finding 1 does not touch it. "Since 2026-12-19" is the ADR's date. The bar reaches staging only when this PR merges, but the guardrail merges with it, so a reader sees both at once.
- **Within the records, and it does not overstep.**
  - It does not count story 9 in the open book. The ADR (`:112`) and the row (`:22`) still leave that to the owner.
  - It does not decide how the product team updates its documents.
  - Its one rule is that a review does not count the old-bar difference against a story. That restates what follows from a story the owner asked for and an accepted ADR. Round 1 treated the departure the same way: "The departure itself is ratified".
  - It answers the hazard named in round 2's finding 1: "Nothing tells them ADR 0009 made that departure on purpose".
  - No story or ADR in `stories/tapestry-explorer-change/` or `decisions/tapestry-explorer-change/` mentions the top bar or the wordmark, so the bullet contradicts none of them.
- Not blocking. No change asked.

### Correcting round 2 (reviewer rule 10)
Round 2's finding 2 said "The ten phase-2 wireframes ... Each draws a 24 px wordmark that swaps black for white". **That count was wrong.** It counted the screens whose markup contains the word "wordmark". Seven more screens draw the same bar with a literal image address and never use the word. The fix adopted the number and made it a closed list. This is rule 10's case: my own phrase, checked only now.

### Findings

#### Blocking
1. **Every Phase 2 wireframe draws the earlier bar, not ten of them.** The folder `product-team/guides/tapestry-explorer-wireframes-phase2/` holds nineteen screens, and each one draws the bar:
   - **Seventeen draw it in their own markup,** all the same way: a header with `min-height: 64px` on `hsl(var(--card))`, a 1 px `hsl(var(--border))` line at the bottom, and a 24 px image with alt "Brainstorm".
     - Ten of them switch between two images on `dark`, for example `Sets.dc.html:49` and `:224`. These are the ten the records name.
     - Seven are Light-only and draw just the image the ten use in Light: Main, NewElement, NameTaken, EditFields, FieldProblems, Saved and Refused (for example `Main.dc.html:31` and `:33`). They carry departures 1, 2, 4 and 5, and the Light half of departure 3.
   - **Two draw it through a `dc-import`:** DarkConfirm imports ConfirmDelete (`DarkConfirm.dc.html:18`), and NarrowNewElement imports NewElement (`NarrowNewElement.dc.html:18`).
   - **Why it matters.** The first canvas has one shared top-bar part, R3-TopBar. The Phase 2 canvas has none. A product-team PR that follows the row's list would leave seven screens drawing the old bar. Main is one of them: the folder's README describes it as "Rover's page with every change control in its place". That leaves round 2's finding 2 half open.
   - **The wrong text:**
     - `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md:112`: "the ten Phase 2 wireframes ... that draw the bar, each with a 24 px wordmark that swaps black for white".
     - `ledger/2026-12-20-explorer-top-bar-departs-design-guide.md:20` says the same and lists the ten names, which reads as a closed list. The row's Fix shape (`:24`) says "the ten Phase 2 wireframes".
     - `engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md:50` says "including ten Phase 2 wireframes" and "ADR 0009 Consequences lists all six departures and every place".
   - **Asked change:** in those three files, say that every Phase 2 wireframe draws the earlier bar. Give the split: seventeen in their own markup (ten switch images in Dark, seven are Light-only) and two through an import. Either name the seven or drop the closed list. In the Fix shape, ask for all of them. Prefer "swaps the Light image for the Dark one", which can be checked from the files, over "black for white", which cannot, since the images are not in the repository. Round 4 will check the new wording as a fresh claim, including any wording suggested here.

#### Non-blocking
2. **The open book's tie to the PRD is cited loosely.** ADR `:112` and row `:22` say the open book "binds the same PRD, guide, words file and Phase 2 wireframes at review (`engineering-team/epics/tapestry-explorer-change.md:7`)".
   - `:7` binds the guide, its words file and the Phase 2 wireframes. It does not mention the PRD.
   - The PRD is the book's anchor, and only at §9 (the epic's `:6`; the book's `:10`, "as Loom capability A12 bounds it"). The two stale PRD lines are in §5.20 (`:747`) and §5.21 (`:774`).
   - The conclusion still stands: the guide and the wireframes alone give the stale documents a live reader.
   - The meta row has the same gap. It says an open book of the same PRD "could have taken it" (`ledger/2026-12-20-intake-misses-closed-book-epics.md:9`, and the third option at `:14`). Intake's join case adds the request's *epic* to that book (`0-intake.md:36`), and story 9's epic sits in the closed book. So joining means filing the story in `tapestry-explorer-change` or widening that book's anchor. Either way, that is the owner's call.
   - **Asked change:** cite `:6-7` with the book's `:10`, or write "the same guide, words file and Phase 2 wireframes, and the PRD's §9". In the meta row, say what joining would take.
3. **PRD open question 35 (`product-team/prd/tapestry-explorer.md:1483`) records the same choice as call 69.** It says "The screens mount the button, the card and the wordmark as they are". The row's Fix shape (`:24`) names call 69 as history but leaves out the PRD's record of the same choice. **Asked change:** name `:1483` beside call 69, as the same product-team call.

#### Harness friction
None new. Reviewer rule 10 caught round 2's own count, which is the rule working.

### Reasoning
As in round 2, the record is the deliverable here, so a false claim in it blocks. Round 2's findings 1, 3 and 4 are answered as asked, and finding 2 is answered for every place it named. The new guardrail is accurate and stays within bounds. Harness-lint and the three suites are clean.

One claim is still false, and it is the claim round 2 blocked on: where the earlier bar is still drawn. Nine of the nineteen Phase 2 screens are missing from the list. Seven of them draw the bar in their own markup, so the product team's fix would miss them. The error began in round 2's own count, but the record is still wrong.

The fix is a few words in three files. Round 4 needs to check only those words, plus findings 2 and 3 if they are taken. The story's Status can stay Done, since the code is not in question.

### Verdict
**CHANGES_REQUESTED**

Finding 1 above is the one blocking item, with its files and lines given.

## Round 4

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-19
**Diff:** `git show 2c876f6b1` ("docs: fix review round 3's findings"). Four files: ADR 0009 (`:112`), the story's Deviations (`:50`), the departures row (`:20`, `:22`, `:24`) and the meta row (`:9`, `:14`). It changes no code and writes nothing under `product-team/` (`git show --stat` checked). The story's Status stays Done.
**Scope:** only this commit. Round 1's verdict on the code stands.

### Quality gates (run by reviewer)
- `bash scripts/harness-lint.sh` at 2c876f6b1 with a clean tree: `harness-lint: clean (0 violations)`.
- Through the safe wrapper: `test/ledger-row-ids.test.js`, `test/harness-lint.test.js`, `test/live-link-checks.test.js`: `TOTAL 3 suites: 117 pass, 0 fail, 0 skipped, 0 crashed`. No `safebin:` line. The first run printed only its TOTAL line, and a second run, piped to `grep -c 'safebin:'`, counted 0.
- `npm test`: not run, by this machine's rule (live personal instance). So there is no `npm run gate:status` line. CI's full gate on the PR is still the remaining check.
- The optional independent check (`workflows/5-review.md:36`) was not applied.

### Each round-3 finding
1. **Answered.** None of the three files keeps the closed list of ten. Each says every Phase 2 wireframe draws the earlier bar.
   - ADR `:112` and row `:20` name the folder and give the split: seventeen draw the bar in their own markup, and DarkConfirm and NarrowNewElement import it. They replace "black for white" with "those with a Dark form switch to a Dark image", which the files show.
   - The row's Fix shape (`:24`) asks for "every Phase 2 wireframe".
   - Story `:50` says "including every Phase 2 wireframe" and leaves the split to the ADR. Round 3 asked for the split in all three files. The story's line is a summary that points to the ADR, and what it says is true, so the missing split is not an error.
2. **Answered.**
   - ADR `:112` and row `:22` now cite the epic's `:7` for the guide, the words file and the Phase 2 wireframes, and the book's `:10` for the PRD's §9 alone.
   - Story `:50` replaces "documents" with "guide, words file and wireframes".
   - The meta row says what joining would have taken: filing the story in that book's epic (`:9`, `:14`). Round 3 named two ways, filing it there or widening the book's anchor. The row takes the first and still leaves the choice to the owner, so it stays within the ask.
3. **Answered.** Row `:24` names open question 35 (`product-team/prd/tapestry-explorer.md:1483`) beside call 69 (`:2970`) as history. Whether to edit them is left to the product team.

### Claims checked against the files they cite
Reviewer rule 10 applies: the new wording is checked as a fresh claim, round 3's suggested wording included. All accurate.
- **The Phase 2 folder** (`product-team/guides/tapestry-explorer-wireframes-phase2/`) holds nineteen `.dc.html` screens, a README and `canvas.json`. The README's table lists all nineteen. I opened every screen.
  - **Seventeen draw the bar in their own markup:** ConfirmDelete, DescriptionOptional, EditFields, EditWord, FieldProblems, Main, MoveElement, NameTaken, NewConcept, NewElement, PlaceInConcept, Properties, Refused, Relationships, RenameDeleteConcept, Saved and Sets. Each has one `<header>` with `min-height: 64px`, `background: hsl(var(--card))` and `border-bottom: 1px solid hsl(var(--border))`, and two lines below it a 24 px image with alt "Brainstorm".
  - **Two import it.** DarkConfirm and NarrowNewElement have no header. Each holds one `dc-import`: of ConfirmDelete with `appearance="dark"` (`DarkConfirm.dc.html:18`), and of NewElement (`NarrowNewElement.dc.html:18`).
  - **The Dark switch.** Ten screens set the image from `{{ wordmark }}`, which picks a second image when `dark` (for example `ConfirmDelete.dc.html:105-106` and `Sets.dc.html:224`). DarkConfirm's `appearance="dark"` reaches that switch through ConfirmDelete's `:105`. The other seven use only the Light image and have no Dark form: neither `dark` nor `appearance` appears in them. So "those with a Dark form switch to a Dark image" holds for every screen that has a Dark form. It claims nothing about colours, which the files cannot show.
  - **"Wordmark"** for the image is the files' own name. The ten bind it as `wordmark`, and the seven use the same image address as the ten's Light choice.
- **`Main.dc.html:31-33`:** `:31` is the header (64 px, `--card`, a 1 px line), `:32` is its inner column, and `:33` is the 24 px image.
- **`Sets.dc.html:224`** is the `wordmark` switch on `dark`.
- **ADR `:112`, "Each draws or imports …".** This sentence follows one that names R3-TopBar as well as the folder, and it holds either way. `R3-TopBar.dc.html:18` is a 64 px header on `--card` with a 1 px line. `:20-21` mount the Wordmark at `wordmarkHeight` (24, `:104`) and switch variant in Dark. Seventeen, plus DarkConfirm and NarrowNewElement, makes the folder's nineteen, so the count reads as the folder's.
- **`engineering-team/epics/tapestry-explorer-change.md:7`** names the design guide, its words file and the Phase 2 wireframes, "Binding at review". It does not name the PRD, and the new text no longer says it does.
- **`engineering-team/audits/tapestry-explorer-change-the-graph/book.md:10`:** "PRD-backed: `product-team/prd/tapestry-explorer.md` §9, Phase 2". "Realizes the same PRD's §9" is accurate. It ties the open book to the PRD only at §9, not at the stale lines in §5.20 and §5.21.
- **`product-team/prd/tapestry-explorer.md:1483`** is open question 35, "Pieces built by hand, and the Explorer's own tokens (design calls 69, 70 and 78)". It says "The screens mount the button, the card and the wordmark as they are". It was answered (a) on 2026-12-11 (`:1485`). So it does record "the earlier choice as history".
- **Guide `:2970`** is still call 69. The guide's other `| 69 |` row, at `:407`, is a contrast table.
- **Story `:50`, "ADR 0009 Consequences lists all six departures and where each is drawn".** The ADR names departures 1 to 5 in its Top bar sentence and the sixth in its words-file sentence. It names every place that draws the earlier bar, and for the two PRD lines it says which part each one draws. That supports the sentence. The per-departure mapping is in the row's table.
- **Story `:50`, "So do … the canvas, including every Phase 2 wireframe".** "So do" sums up the places that draw the earlier bar. It does not claim that each place draws every part. The seven Light-only screens have no Dark form, just as PRD `:774` names only the Wordmark. Rounds 2 and 3 accepted the same sentence shape for the PRD and queue lines, and the ADR it points to gives each place's detail accurately. No change asked.
- **Meta row `:9`, `:14`.** Intake's join case (`engineering-team/workflows/0-intake.md:36`) adds the request's *epic* to an open book. Story 9's epic is in the closed book, so filing the story in `tapestry-explorer-change` is what joining would have taken. That epic exists, with Status Open. The row offers it as one of three options, and the owner picks.
- **Commit message.** Its three sentences describe the diff accurately.
- **Nothing left over.** None of ADR 0009, the story, the two rows or the two epic files still says "ten", says "black for white", or lists the ten names.

### Aside (outside this commit)
`product-team/guides/tapestry-explorer-wireframes-phase2/canvas.json` lists sixteen boards. Its board map leaves out MoveElement, Relationships and Sets, though the README lists all nineteen screens. It is a product-team file, and engineering does not write into it. It does show why naming the folder works better than a list: a product-team PR working from the canvas map would miss three screens, Sets among them. The row's "every wireframe in" the folder covers them.

### Findings

#### Blocking
None.

#### Non-blocking
None.

#### Harness friction
None new.

### Reasoning
As in rounds 2 and 3, the record is the deliverable. Round 3's one blocking finding is answered. The three files no longer give a closed list of ten. They say every Phase 2 wireframe draws the earlier bar, and the new sentence about the folder holds for all nineteen screens as I opened them. Round 3's two non-blocking findings are answered as asked. Every line the commit cites says what the text claims. Harness-lint and the three suites are clean, with no `safebin:` line. The story's Status was already Done, and the code was not in question.

This verdict stands on a scoped gate, because this machine's rule forbids the full `npm test`. The full gate in CI on the PR is the remaining check.

### Verdict
**PASS**

Every round-3 finding is answered, and the records now match the files they cite.
