# Review: Story 3 — The sets workspace for looking: the tree, the selection and the list

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 202bd6e3d..HEAD` (HEAD 6ee7b7f45), three commits on `A12.16.d-workspace-tree`, 24 files, +4,501 −31:
- 7c126398d: the failing tests and the test plan;
- 7d82cc421: the Phase 3 amendment David approved in Implementation (jsxRender's Virtuoso stand-in, and the rest of the concept suite's re-aim);
- 6ee7b7f45: the implementation, 14 files, +1,193 −11.

**Story:** `engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md` · **ADR:** `engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md` (with its two departures, ratified at its gate) · **Test plan:** `engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.test-plan.md` · **Approved design:** `product-team/guides/tapestry-explorer-design-guide.md`, "A concept's sets workspace (A12.16)", and CH400–CH419 of `tapestry-explorer-design-words.md`
**Verdict:** PASS (round 9, 2026-12-21). Round 1 (2026-12-20) gave five blocking and twelve non-blocking findings, round 2 two new blocking and six non-blocking, round 3 one blocking and six non-blocking, round 4 passed with six non-blocking, round 5 gave one blocking and six non-blocking, round 6 one blocking and five non-blocking, round 7 passed with three non-blocking, and round 8 passed with one. Round 8's finding, a sentence in the test plan, is fixed, and no finding remains. See "Round 9 (2026-12-21)" near the end. The merge conditions were met and the story was checked on staging after #563 merged: see "After the merge: the merge conditions, and the story on staging (2026-12-21)" at the end.

## Quality gates (run by reviewer, not trusted)

On this Mac the whole-suite `npm test` writes to a live personal instance, so it was not run, nor was any other whole-suite command. Instead I ran 96 suites one by one through the safe wrapper (`safe-run.sh`): curl and docker stubbed first on PATH, a dead-port conf, and dead endpoints. They ran four at a time, at HEAD 6ee7b7f45, with a clean tree and no `ui/node_modules` linked, which matches CI's test job:
- every `test/tapestry-explorer-*.test.js`;
- every suite that renders through `test/helpers/jsxRender.js`;
- `list-set-links`, catalog counts, the OpenAPI document, the firmware safety switch, and the registry check.

- [x] **96 of 96 passed.** The suites this story writes or pins:

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP8) | 8 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` (WA, WL, WW, WM) | 21 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` (LK3, LK14 among them) | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` (re-aimed in RA1 and the amendment) | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` (RA2) | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` (RA3) | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4's address check) | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` (G5, the registry) | 6 | 0 | 1 |

  The registry check's one skip is G2, which needs the live stack. The page suite ran in 14 s, under the ~20 s a CI harness run allows locally.
- [x] **The UI builds.** `vite build` at 6ee7b7f45, into a scratch folder: built clean. `explorer.css` has 753 `{` and 753 `}` once comments are stripped. The built CSS holds 145 `:is(`, and the new block adds none.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [ ] `npm run test:playwright`: not run. The browser check below stands in for it.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._

## Browser check (the built UI, every read faked)

The UI was built at 6ee7b7f45 with `vite build` into a scratch folder. A plain Node static server served it, with no proxy, so no request could reach the live instance behind `vite preview`'s proxy. Playwright (Chromium) drove it. Every `/api` request was answered in the script from the page suite's own fake graphs: the suite's source was loaded with an export appended, so the browser saw the data the tests see. The role check answered owner. No write was sent (the script refused any non-GET, and recorded none). No page error was raised. My scripts are in the scratchpad and not committed.

Pets, at `?select=Indoor.Outdoor`, in Light and Dark at 1440, 1023 and 760 px:

| Check | Result |
|---|---|
| Layout | side by side at 1440; stacked at 1023 and 760 |
| Sideways scroll | none at any width (scrollWidth = innerWidth) |
| Targets | set button, triangle, "∩", tag name, tag ×, the switch's links, "Open wildlife", "Preview" and "Clear": each at least 44 px, in all six |
| Selection tint | Light `rgb(238, 242, 255)` with a `rgb(199, 210, 254)` edge; Dark `rgba(99, 102, 241, 0.1)` with a `rgba(99, 102, 241, 0.25)` edge: `--tone-brand-bg` and `--tone-brand-border` |
| Focus | 2 px solid outline on a set button, reached by Tab (18 or 19 stops from the page's top) |
| Under 1024 px | the outline's max-height is 352 px; "Hide the sets" folds the tree card to its head (`aria-expanded="false"`, then "Show the sets") |
| Captions | "Indoor · also inside Kittens" (the loop), "Shared · also inside Garden" (a parent outside the walk), "Wild · the superset of **wildlife**" with "Open wildlife" |

Word (2,929 elements in 269 sets), at 1440 and 760 px:

| Check | Result |
|---|---|
| Reads | `list-elements` 15 pages, `list-sets` 2, `list-set-links` 2 for each load, and no other graph read |
| Load | 315 ms from navigation to the full list line "2,929 elements", with the faked reads answering at once. This measures the page's own work only; the network time waits for staging (open question 3) |
| First drawn | 23 rows at 1440, 6 at 760 (Virtuoso) |
| Fully open outline | 290 rows, after 68 triangle presses |
| Tab past the first window | 200 Tabs from the first row's name reached row 63, with Virtuoso drawing further, and focus stayed in the list |
| Sideways scroll | none |

Screenshots: Light 1440 and Dark 760 were looked at; the findings below cite what they show.

## Independent check

Before this review was written, a read-only Reviewer subagent that had not written the code audited the same diff. It was given the paths and no conclusions. It reported 3 blocking and 12 non-blocking findings. I checked each one against the source, and B1 and B2 in the browser as well (below). One didn't hold: N11, the tree filter's cost on word, measured at one frame. The rest hold and are folded in below, some merged with my own findings from the browser check.

Two more browser runs checked those findings, with the same server and faked reads:
- **The list's filter (B1 below).** On pets, "zzz" in the list's filter box gives X80. Pressing Indoor then shows the line "6 elements", no row, X80 still, and no filter box. The address is `?select=Indoor`.
- **The fold (B2 below).** Folded at 900 px, then widened to 1440 px: the tree card holds no outline and no caption, and no fold button.
- **The tree filter on word (N11, not a finding).** Typing a key at a time took 7–26 ms. Pointing at a row re-renders in one frame (median 17 ms), whether the outline is filtered (130 rows) or not.

## Spec adherence

| Criterion | Verdict | Evidence |
|---|---|---|
| AC1 The Sets tab opens on Tree, and Table is unchanged | met, one gap (non-blocking 3) | WP1, WM2; the concept, panels and sets-change suites at `?view=table`; browser: the switch, Tree current |
| AC2 A link reopens the same view | met | WP2, WA1–WA3, WL9; settling rewrites once, with replace, and only once the sets are read |
| AC3 The tree agrees with the graph | met | WP3, WL1–WL8, LK14; browser: "also inside Kittens" (a loop), "also inside Garden" (a parent outside the walk), "the superset of **wildlife**" with "Open wildlife" |
| AC4 Selecting lists exactly the matching elements | **not met** (blocking 1) | WP4, WL10–WL12 pass. But a filter left in the list's box keeps applying after a selection hides the box, so the list holds fewer than the matching elements and nothing says why |
| AC5 The list shows each element with its sets, and nothing to change | met, but blocking 1 applies to its filter box | WP5, WL13; no change control, nothing to drag |
| AC6 Bulk reads only, and word loads in full | met | WP6, WP8, WL14; browser: 15 + 2 + 2 reads for word and no other, every row reached by Tab (row 63 after 200 Tabs, Virtuoso drawing on) |
| AC7 Keyboard, narrow widths, Light and Dark, the approved words | **not met** (blocking 2 and 5) | WP7; browser: every target at least 44 px, 352 px, no sideways scroll, a 2 px focus outline, the same states in Light and Dark. But a fold made under 1024 px stays when the window widens, and the count's hint can't be closed by Esc |

## ADR adherence

- **Decision 1** (one host, the switch): met. `SetsTab.jsx`; the route at `explorerRoutes.jsx` gives `sets` the element `<SetsTab />`.
- **Decision 2** (the address): met. `setsViewOf`, `setsSelectionOf`, `setsPath` and `SETS_VIEWS` in `src/lib/explorerAddress.js`. The settle effect can't loop: after its one replace, the settled tokens equal the address.
- **Decision 3** (three reads, kept rows): met. `useWorkspaceReads.js`; a retry keeps the rows. Its addresses are written in full, which the wiring suite's S4 checks.
- **Decision 4** (`supersetOf`): met. `list-set-links.js` adds one statement per page, from the page's `$keys`, so its cost follows the page and not the graph. It takes no point of view, has its schema and is required; the catalog row says so.
- **Decision 5** (the pure module): met, with recorded signature differences (non-blocking 10).
- **Decision 6** (the components): **not met** in one place. "Open {other}" stands beside the name, where the ADR (line 180) puts it "under the name" (blocking 4e).
- **Decision 7** (counts wait): met, with one gap. During a retry, the counts go back to skeleton bars, where the ADR keeps "Not counted" (X40) "until a retry brings every page" (non-blocking 6).
- **Decision 8** (selecting): met.
- **Decision 9** (Virtuoso past 200): met. `increaseViewportBy` is 480 either way; it scrolls with the window under 1024 px and in the card at 1024 px and over.
- **Decision 10** (words and styles): words met. The styles sit where the ADR puts them, use tokens only, and draw the tint with its lines. **The layout is not met** (blocking 3).
- No new dependency (`react-virtuoso` was already a UI dependency). The implementation commit doesn't touch `test/`.

## Concept-graph integrity

- [x] No concept definition, firmware file or handle changes. No firmware reinstall is needed.
- [x] `list-set-links` reads the graph as before and adds one read. No write path changes.
- [x] The page reads the graph operations, not BIBLE.md.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code, and no TODOs.
- [x] Race conditions: an answer for a read that was replaced is dropped, as readAll does elsewhere. A change of concept remounts the page (`ConceptPage.jsx` keys it), so no state carries over to another concept.
- [x] Security: the page only reads. The new read's input is the page's own `$keys`, passed as a parameter.
- [ ] Edge paths: blocking 1 and 2 and non-blocking 1, 2, 5 and 6 are edge paths the suites don't reach.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] Copy matches the words file. Every string is a word or data (WP7), and the block is CH400–CH419.
- [ ] **Design-guide patterns: not met** (blocking 3, 4 and 5). Tokens only, yes. But the cards, rows and tags don't take the guide's measures, and the count's hint doesn't behave as the guide's hint does.

## Findings

### Blocking

1. **ui/src/pages/explorer/SetsList.jsx:37, 45, 91, 104: the list's filter keeps filtering after its box is hidden, and X80 has no "Clear the filter".**
   - The filter text lives in SetsList, which stays mounted while the selection changes. The box shows only while the result holds more than 10 rows (line 91), but `shown` filters whenever there is text (line 45).
   - Confirmed in the browser: "zzz" on pets, then Indoor, shows "6 elements", no row and X80, with no box to clear it.
   - With text that matches a few rows, the line reads "8 elements" over 2 rows, and nothing says a filter is on. That breaks AC4's "exactly the matching elements".
   - Separately, X80's row in the words file is "a filter that matches nothing, with the button 'Clear the filter'", and ADR 0003 (line 254) has X80 read "as the tables' filters do, in both cards". `ExplorerTable.jsx:375-378` shows B34 under X80. Neither card here does (`SetsList.jsx:104`, `SetOutline.jsx:118`).
   - **Asked change:**
     - The filter applies only while its box shows, or it clears when the selection changes. Choose one and say which in the deviations.
     - X80 carries B34 "Clear the filter" in both cards, as the tables do.
     - Add a page case for each.
2. **ui/src/pages/explorer/SetsWorkspace.jsx:69, 147-152: a fold made under 1024 px hides the tree at 1024 px and over, with no way back.** `folded` isn't tied to the width. The button shows only while narrow, but the body stays folded when the window widens. Confirmed in the browser: folded at 900 px, then widened to 1440 px, the tree card holds only its title. **Asked change:** the tree card folds only while narrow (`narrow && folded`), and a page case pins it. The suite's `matchMedia` stub would need to fire `change`.
3. **ui/src/pages/explorer/explorer.css:3502-3504 and 3632-3633, and SetsWorkspace.jsx: the layout doesn't follow ADR Decision 10.**
   - The ADR says: "the tree card 360 px, the list card the rest, `--space-4` apart". The code has `grid-template-columns: minmax(0, 2fr) minmax(0, 3fr)`.
   - The ADR says: "Each card scrolls in its own box. Its height is the window's height under the tabs, at least 480 px. The workspace measures its own top on mount and on resize and sets one custom property the rule reads." The code has `.explorer-set-list-scroll { max-height: 80vh }`, no minimum, and no measuring. At 1024 px and over the tree card has no scroll box at all.
   - The guide puts only the outline and the rows in the scroll boxes. The head, the filter box and the bar stay. Here the list's title, line and bar scroll with its rows.
   - In the browser at 1440 px, each card ends at its content. On word, the fully open outline is 290 rows tall, so scrolling to a deep row carries the list out of view. The guide says the tree stays in view "while the list scrolls", and story f's drag needs both in view.
   - **Asked change:** build Decision 10's layout as written: 360 px and the rest; one measured custom property; each card's scroll box holds only the outline or the rows; at least 480 px. Under 1024 px, keep what passes now.
4. **The cards, rows and tags don't take the guide's measures** ("A concept's sets workspace (A12.16)"; ADR Decision 6 for e). Each is visible in the screenshots.
   - a. **Neither card has inner padding.** The titles, the captions and the rows sit against the card's edge. Other Explorer cards pad with `--space-6` (`.explorer-mounted-card`, `explorer.css:806-812`).
   - b. **An element's row** is "at least 48 px high, with the cell padding of a table (`--space-3` and `--space-4`, or `--space-0-5` and `--space-2` beside a control)", with "a 1 px `--border-hairline` line above it". The code (`explorer.css:3661-3667`) gives 44 px, no padding, and the line below.
   - c. **The set tag** is "a box 28 px high with a 1 px `--border-hairline` edge, the radius `--radius-sm` and no fill". The × comes "after a 1 px `--border-hairline` line", and "each control's target is 44 px high, 8 px above and 8 px below the box". The code (`explorer.css:3643-3656`) draws its edge round the 44 px buttons, so the box is 44 px, with `--radius-lg` and no line before the ×.
   - d. **The "∩" column** "stays empty" on the superset's row and the no-set row. `SetOutline.jsx:100-110` draws nothing there, so those two rows' counts sit a column to the right of every set's count. On pets at 1440, Pets' "12" stands about 47 px right of the sets' counts.
   - e. **"Open {other}"** stands "under the name" (ADR line 180). The code (`SetOutline.jsx:93`) puts it beside the name, where it squeezes the name.

   **Asked change:** each as the guide and ADR say. Check them at 1440, 1023 and 760 px in Light and Dark at the next round's browser check.
5. **ui/src/pages/explorer/SetOutline.jsx:84-87, 111: the count's hint closes as the pointer leaves the button, and Esc doesn't close it.**
   - The guide's hint "stays open while the pointer is over the tag or the hint, and Esc closes it", and "the count's hint (CH405) is the same piece".
   - Here the hint opens under the row and covers the next row's name. In the screenshot, "12 elements of pets" hides "No set but the superset".
   - A keyboard reader can't close it without moving focus, and a pointer can't move onto it.
   - **Asked change:** the hint stays open while the pointer is over the button or the hint, Esc closes it, and a page case pins Esc.

### Non-blocking

1. **src/lib/explorerSetsWorkspace.js:139-141, SetOutline.jsx:66: a triangle does nothing visible while the tree is filtered.**
   - Filtered rows are open by match, not by `open`, so a press changes `open` unseen, and `aria-expanded` doesn't move.
   - When the filter is cleared, the row is open or closed against the reader's last view.
   - Optional: hide the triangles while filtering, or let them work.
2. **src/lib/explorerSetsWorkspace.js:88: a loop row's count includes the sets below, but its hint and accessible name take CH405's form for a set with none.** `hasKids` is false on a loop row. Cats as a loop row shows 2 and reads only "1 directly in Cats". Optional: choose CH405's form from the set's children in the graph, not from the drawn row.
3. **ui/src/pages/explorer/explorer.css:3572: `.explorer .explorer-set-name { overflow-wrap: anywhere }` also matches the Sets table's name cell** (`SetsTable.jsx:219`; its own rule at line 878). A long name in Table now wraps anywhere, against AC1's "Table unchanged". The impact is small. Optional: scope the rule to the outline.
4. **SetOutline.jsx: a row's caption isn't announced.** The button's `aria-label` (the name and CH405, as ADR Decision 6 and the guide say) replaces its content, so "superset", CH403 and CH406 aren't read. Only CH404 comes through `aria-describedby`. Optional: add the caption to the description.
5. **src/lib/explorerSetsWorkspace.js:297: `?select=none` on a concept with no elements reads CH415's "no set" sentence,** where the guide gives X107 and X108 for a concept with no elements.
6. **SetsWorkspace.jsx:133: during a retry the counts return to skeleton bars.** ADR Decision 7 keeps X40 "until a retry brings every page". This is an ADR deviation, small.
7. **SetsList.jsx (`boldParts`) and SetOutline.jsx (`plain`) read `**` inside a set's or concept's name as a bold mark,** so its asterisks vanish.
8. **src/operations/catalog/graph/list-set-links.js:59-61: `supersetsOf` reads `h.name`,** where `nodeColumns` and `list-sets`' `inside` read `coalesce(h.tapestryValue, h.name)`. The codebase mixes both, so this is low.
9. **The list's line reads "4 elements The elements that every selected set holds…".** The words file gives CH413's count and sentence as separate forms and says nothing of how they join. This is a question for the design, not a code fault.
10. **Recorded, and accepted by the approved tests: signatures and rules beyond ADR Decision 5.**
    - `listLine(selection, names, conceptName, n)` returns `{ count, sentence }`, where the ADR lists `listLine(selection, n, conceptName)`.
    - `emptyLine(selection, names, conceptName)`, where the ADR lists `emptyLine(selection, conceptName)`.
    - `tally` also returns `isNone`.
    - `indexSets` skips a superset whose `supersetOf` names this concept.

    These belong on Loom's deviations for the task.
11. **The amendment 7d82cc421 is sound.**
    - jsxRender's stand-in answers only when a test gives none of its own: the `given` lookup comes first.
    - CG2, CG11's 401 case and CG16 keep their Table assertions at `?view=table`.
    - One check is lost. CG11's tab press no longer reads Table's own `list-sets` query, because the press lands on Tree. The sets-change suite still covers Table's reads.
12. **Browser checks still owed after the merge, on staging (the test plan's list):** word's load time over the network (open question 3), and the row counts on the real word.

### Harness friction

1. None. The two gaps Phase 3 left were found in Phase 4 and closed by an amendment David approved, as the harness intends.

## Verdict

**CHANGES_REQUESTED**

The diff reads the graph as the ADR designed: three bulk reads, `supersetOf` from one bounded statement, the selection in the address, and the tree's rules pure and tested. Its 96 affected suites pass. Five things block:
- the list's filter, which can hide matching elements with no box to clear it;
- the fold, which can hide the tree at wide widths;
- the ADR's layout, which isn't built;
- the guide's measures for the cards, rows and tags;
- the count's hint, which can't be closed.

Each has a file:line reference and an asked change above. The fixes stay inside the story's files.

## Round 2 (2026-12-21)

**Diff:** `git diff 6b76fcec0..16ebc520c`, two commits on `A12.16.d-workspace-tree`, 11 files, +781 −197:
- 4465ecacc: the tests for round 1's asks, and the test plan's section for them. It touches only `test/` and the test plan;
- 16ebc520c: the fixes, in seven files under `src/` and `ui/`, plus the test plan's after-fixes results. It touches no test.

David chose "Fix findings first" for blocking 1–5 and non-blocking 1–8. Non-blocking 9 stays a design question, 10 a record for Loom, 11 needed nothing, and 12 waits for staging.

### Gates (round 2)

- **96 of 96 suites passed**: the same list and wrapper as round 1, at HEAD 16ebc520c with a clean tree and no `ui/node_modules` linked, run by me after the implementer's own run.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP11) | 11 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` (WL15 added) | 22 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` (LK14 changed) | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

  The page suite ran in 16 s.
- **The UI builds** at 16ebc520c. `explorer.css` has 762 `{` and 762 `}` once comments are stripped; the built CSS balances and still holds 145 `:is(`. The build's content-hashed asset names equal those of the build the browser checks below used.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 2)

The same scratch server and faked reads as round 1, on the build at 16ebc520c. No page error, and no write sent.

| Check | Result |
|---|---|
| Layout at 1440 × 900 | tree card 360 px, list card 856 px, 16 px apart; each 524 px high (900 − the measured top 360 − 16) |
| Heads stay | scrolling the list's box to its end leaves its title in place; on word, scrolling the fully open outline (290 rows) to its end leaves the list's title in place |
| Preview panel open at 1440 | list card 520 px, as the guide gives |
| Under 1024 px | single column; the outline's box 352 px; the list grows with the page (word at 760: the document is 144,693 px and the list scrolls with the window) |
| Sideways scroll | none at 1440, 1023 or 760, Light or Dark |
| Element rows | 48 px and a hairline above; padding 2 px 16 px |
| Set tags | box 28 px, radius 3 px (`--radius-sm`), hairline edge; name and × targets 44 px; the × after a hairline line 26 px high |
| Counts | one right edge for every row's count at each width |
| "Open wildlife" | under the name at every width |
| The list's filter | "zzz" gives X80 with "Clear the filter"; pressing it shows all 12; "zzz" then Indoor: 6 rows, no box; back to the superset: an empty box and 12 rows. The tree's filter: X80 with "Clear the filter", which brings back all 7 rows |
| The fold | folded at 900 px, widened to 1440: the outline shows and no fold button; narrowed again: the outline shows, with "Hide the sets" |
| The count's hint | 320 px, 16 px padding, stacking order 60, 14 px text; stays open while the pointer moves down onto it; closes when the pointer leaves the row; Esc closes it. **Clipped at the scroll box's foot**: new finding 1 |
| Focus after "Clear the filter" | the page's body, in both cards: new finding 2 |
| Focus rings at a scroll box's edge | cut by 1–4 px: the superset's button at the outline's top (3 px), a list row's controls at the list's top (1 px), "Open wildlife" at the outline's foot (4 px). Non-blocking 3 |

### Independent check (round 2)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 1's asks, and none of my findings. It found the clipped hint independently, and found the focus loss, which I then confirmed in the browser. Its other points are non-blocking 2, 4, 5 and 6 below. I checked each against the source.

### Round 1's findings

| Finding | Round 2 | Evidence |
|---|---|---|
| B1 the list's filter | fixed | The filter applies only while its box shows, and a new selection clears it (`SetsList.jsx:39-45`, `:54-56`). X80 carries "Clear the filter" in both cards (`SetsList.jsx:105-110`, `SetOutline.jsx:145-150`). WP9; browser. The implementer did both of the two options. That choice goes on Loom's deviations with non-blocking 10's |
| B2 the fold | fixed | `foldedNow = narrow && folded`, and the fold resets when the window widens (`SetsWorkspace.jsx:94-95`, `:176-184`). WP10; browser |
| B3 Decision 10's layout | fixed | `explorer.css:3502-3531`, `SetsWorkspace.jsx:39-55`, `:108-109`; WP11; browser (above) |
| B4a card padding | fixed | The heads and the rows take `--space-4`, the Table card's head padding (guide, Table card, line 874). These are list cards, not mounted cards |
| B4b element rows | fixed, one nit | 48 px, a hairline above. The padding mixes the guide's two pairs: non-blocking 1 |
| B4c set tags | fixed | `explorer.css` from the tag rule on; `SetTag.jsx`; browser |
| B4d "∩"'s column | fixed | `SetOutline.jsx:138`; every count shares one right edge in the browser |
| B4e "Open {other}" | fixed | `SetOutline.jsx:102-124`; under the name at every width |
| B5 the count's hint | fixed as asked, but clipped | Esc closes it (`SetOutline.jsx:48-54`, `:113`), and the row keeps it open (`:89`). The new scroll box clips it: new finding 1 |
| N1 triangles while filtering | fixed | `SetOutline.jsx:91`; WP3 |
| N2 a loop row's words | fixed | `setsBelow` (`explorerSetsWorkspace.js:94`, `:284`); WL15 |
| N3 the table's name cell | fixed | the outline's name is `explorer-set-row-name`; WP11 checks `.explorer-set-name` gets no wrap rule |
| N4 captions announced | fixed | `aria-describedby` holds the caption's id (`SetOutline.jsx:83`, `:108`, `:116`); WP3 |
| N5 `?select=none`, no elements | fixed | `emptyWords` (`explorerSetsWorkspace.js`), fed `tally.all`; WL15 |
| N6 counts during a retry | fixed | `countState` (`SetsWorkspace.jsx:162`); WP6 |
| N7 `**` in names | fixed | `countHintParts`, `listLineParts` and `emptyLineParts` split the words before filling, as `explorerWords.parts` does; WL15, WP9 |
| N8 `supersetsOf`' name | fixed | `coalesce(h.tapestryValue, h.name)`, as `list-sets.js:49`; LK14 now tells the two apart |
| N9, N10, N12 | open, as David chose | N9 a design question; N10 and B1's choice for Loom's deviations; N12 waits for staging |

### Findings (round 2)

#### Blocking

1. **ui/src/pages/explorer/SetOutline.jsx:123 and explorer.css:3511-3531, 3660: the count's hint is clipped by the tree's scroll box.**
   - The hint is absolute, under its row, inside `.explorer-set-scroll` (`overflow-y: auto`) and inside the card (`overflow: hidden`). The guide's hint piece says "A hint must open clear of any box that clips" ("Term button and hint", line 823).
   - In the browser on pets at 1440, Wild's hint opens at 914–968 px while the box ends at 883 px. None of it shows, and opening it grows the box's scroll height from 382 to 419 px. On word, the row at the box's foot shows only the hint's top edge.
   - This is new at 1024 px and over: before this round the tree card had no scroll box at those widths.
   - **Asked change:** the hint opens clear of the scroll box and the card, for instance placed `position: fixed` from the button's box, or in a portal. A page case pins that the hint isn't clipped, and the next browser check points at the row at the box's foot.
2. **ui/src/pages/explorer/SetsList.jsx:108 and SetOutline.jsx:148: "Clear the filter" drops keyboard focus to the page.**
   - The button empties the text, unmounts while it has focus, and focus falls to the page's body. Confirmed in the browser, in both cards.
   - The tables' version moves focus back to the filter box (`ExplorerTable.jsx:292-295`), and ADR 0003 says X80 reads "as the tables' filters do" (line 254).
   - **Asked change:** in both cards, "Clear the filter" empties the box and moves focus to it, and WP9 pins where focus goes.

#### Non-blocking

1. **explorer.css:3724-3732: an element row's padding is `--space-0-5 --space-4`, where the guide gives `--space-3 --space-4`, or `--space-0-5 --space-2` beside a control.** The name's text starts 16 px in, as a table's does, but "Preview" (`0 --space-2` of its own) stands 24 px from the right edge, 8 px further in than in a table. Optional: `--space-0-5 --space-2`, with the name taking `--space-2` at its sides.
2. **SetOutline.jsx:89: the row keeps the hint open over the whole row.** That covers the triangle, the count and "∩", where the guide's hint stays open "over the tag or the hint". The hint, 320 px wide in a 360 px card, covers the next row nearly edge to edge. A pointer moving straight down lands on it and can't reach the next row until it goes round or Esc is pressed. The narrower rule has the same occlusion when the pointer moves down from the button, so the design should decide this. Optional: keep it open only over the button and the hint.
3. **explorer.css:3526-3531: focus rings are cut by 1–4 px at a scroll box's top and foot.** The ring stands 4 px off a control, and the box clips it. Optional: a few px of padding at the box's top, and `scroll-padding` so a control scrolled in brings its ring.
4. **SetsWorkspace.jsx:41: `--sets-top` is measured in `useEffect`, after the first paint.** The first frame draws each card at `100vh − 16px`, then they shorten. Optional: `useLayoutEffect`.
5. **The page scrolls 8 px at 1440 × 900.** The cards leave `--space-4` under them, but the page's foot pads `--space-6` (the document is 908 px high on word). Optional: subtract the page's foot padding.
6. **The new page cases read the CSS text, loosely.** WP11 accepts any `--space-1` to `--space-9` for the card padding and accepts the mixed row pair. WP9 doesn't test "filters only while the box shows" apart from the clearing, which masks it. The browser check covers the real measures, which no suite can.

#### Harness friction

1. None.

### Verdict (round 2)

**CHANGES_REQUESTED**

Every finding David chose to fix is fixed:
- the list's filter;
- the fold;
- Decision 10's layout;
- the guide's cards, rows, tags and columns;
- the hint's look and its Esc;
- non-blocking 1–8.

The browser shows each at 1440, 1023 and 760 px, in Light and Dark. All 96 affected suites pass. Two small defects came out of the fixes, and each has an asked change:
- the hint the scroll box now clips;
- the focus that "Clear the filter" drops.

## Round 3 (2026-12-21)

**Diff:** `git diff 55f9b85af..d96f48157`, two commits on `A12.16.d-workspace-tree`, 6 files, +314 −32:
- a2f38baa6: the tests for round 2's asks (WP9's retry, WP11's exact padding, the new WP12, a `sidePadding` helper) and the test plan's section for them. It touches only `test/` and the test plan;
- d96f48157: the fixes, in `SetOutline.jsx`, `SetsList.jsx`, `SetsWorkspace.jsx` and `explorer.css`, plus the test plan's after-fixes results. It touches no test.

David chose "Fix findings first" for round 2's blocking 1–2 and non-blocking 1–6.

### Gates (round 3)

- **96 of 96 suites passed**: the same list and wrapper as before, at HEAD d96f48157 with a clean tree and no `ui/node_modules` linked, run by me after the implementer's own run.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP12) | 12 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

  The page suite ran in 16 s.
- **The UI builds** at d96f48157. `explorer.css` has 762 `{` and 762 `}` once comments are stripped; the built CSS balances and still holds 145 `:is(`. My build's content-hashed asset names equal those of the implementer's build, which the browser checks below used.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 3)

The same scratch server and faked reads as before, on the build at d96f48157. No page error, and no write sent. My own check added the late counts, all four sides of every focus ring, and 760 and 375 px.

| Check | Result |
|---|---|
| Layout at 1440 × 900 | tree card 360 px, list card 856 px, 16 px apart; each 516 px high (900 − the measured top 360 − 24); the page is 900 px high on pets and on word, so it no longer scrolls |
| Sideways scroll | none at 1440, 1023 or 760, Light or Dark |
| The count's hint | on pets at 1440, Light and Dark, every visible row's hint shows whole in the window. At the box's foot (word, 1440 and 760) it opens over its row. On word it follows a small scroll of the box and closes once its row leaves; at 760 and 375 it follows the window's scroll; at 375 it is 320 px and stays in the window; Esc closes it |
| The hover rule | the hint closes when the pointer moves from the button to the count; it stays open across "Open wildlife" and over the hint, and closes when the pointer leaves |
| **Counts that arrive under the pointer** | the elements read held, the pointer rested on word's last set in the box, then the read let go: the hint opens **unplaced**, with no `top` or `left`, at 830–904 px over its own column (827–871 px), 4 px past the window's 900 px, not flipped. On a middle row it opens at the column's own top (646 px), over the set's name and "Open {other}". The next scroll places it (752 px, flipped). New finding 1 |
| Focus after "Clear the filter" | the filter box, in both cards |
| Focus rings at a scroll box's edges | no cut on any side: 25 stops in word's outline and 114 in its list going down (Dark), 30 going back up, and 34 on pets |
| Element rows | 49 px, a hairline above, padding 2 px 8 px; the name's words and "Preview"'s stand 16 px in |
| Round 1's checks | the list's and the tree's filters, X80 and "Clear the filter", and the fold hold at 1440, 1023 and 760 px |

### Independent check (round 3)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 2's asks, and none of my findings. It ran only the page suite (12 of 12). It found new finding 1 on its own, from the source, after my browser check had shown it. Its other points are non-blocking 1–6 below. I checked each against the source and the guide.

### Round 2's findings

| Finding | Round 3 | Evidence |
|---|---|---|
| Blocking 1: the hint clipped | fixed, but one path left | `position: fixed` (`explorer.css:3666`). No ancestor has a transform, filter, `contain` or container type, so no box clips it. It is placed from its column, under it or over it (`SetOutline.jsx:66-94`). WP12; browser. A hint that opens before the counts are in is never placed: new finding 1 |
| Blocking 2: "Clear the filter" drops focus | fixed | `SetsList.jsx:49-52`, `SetOutline.jsx:95-98`. The box can't vanish under X80: the list's X80 shows only while its box does, and the tree's box depends only on the sets read. WP12; browser |
| N1 the row's padding | fixed | `--space-0-5 --space-2`, the name `0 --space-2` (`explorer.css:3734`, `:3738`). WP11; browser |
| N2 the hint open over the whole row | fixed | `onMouseLeave` is on the name's column (`SetOutline.jsx:148`). WP12; browser |
| N3 focus rings cut | fixed | `padding-top` and `scroll-padding-block` of `--space-1` (`explorer.css:3533`, `:3535`): the ring's 2 px plus its 2 px offset fit exactly. WP12; browser |
| N4 `--sets-top` after the first paint | fixed | `useLayoutEffect` (`SetsWorkspace.jsx:42`). By reading: Node can't see paint order |
| N5 the page's 8 px scroll | fixed | `--space-6`, `.explorer-body`'s foot padding (`explorer.css:3516`). WP12; browser |
| N6 loose checks | fixed, with new loose spots | WP9's retry fails if the filter applies while its box is hidden; WP11 takes the exact pairs. WP12 has loose spots of its own: non-blocking 4 and 5 |

Removing `position: relative` from `.explorer-set-row` breaks nothing. No descendant of a row is absolutely positioned now, and the row has no pseudo-elements.

### Findings (round 3)

#### Blocking

1. **ui/src/pages/explorer/SetOutline.jsx:82-94, with :117, :157, :159 and :170-176: a hint that opens before the counts are in is never placed, and stands over its own set button.**
   - Pointing at a set button, or focusing it, sets `hint` at once (`:157`, `:159`). The hint itself renders only once the counts are in (`hintParts`, `:117`), as ADR 0003 asks (line 211).
   - So the effect's first `placeHint` finds no hint and returns (`:69`). When the elements read's last page comes, the hint mounts with no `top` or `left`. The effect doesn't run again, because `hint` didn't change (`:94`).
   - A fixed box with no `top` or `left` stands at its static place: the top of its column, a flex column. In the browser on word, the 320 px card covered the set's own name and "Open {other}". At the box's foot it ran 4 px past the window and didn't flip. Only the next scroll, resize or change of hint places it.
   - Anyone who points at, or tabs into, the outline while a large concept's elements read is the one who meets it. Word reads 15 pages, so over a network this is the slow case. The same path opens after a failed count's "Try again", and when a filter hides the hinted row and brings it back.
   - This round brought it in: before, the CSS (`top: 100%`) always put the hint under its row.
   - **Asked change:** place the hint whenever it renders while open. For instance, call `placeHint(false)` in a layout effect after every commit (`setHintAt` already keeps the same object when nothing moved, so it can't loop), or make the hint's element part of the effect's deps. Add a page case: hold the elements read, point at a set (and focus one), release the read, and expect the hint placed, flipped too where the window has no room under it.

#### Non-blocking

1. **The same cause leaves a placed hint behind when the layout moves with no scroll or resize.** Pressing the set under the pointer turns its name semibold (`explorer.css:3583-3585`), and a name near the wrap width gains or loses a line. "Open {other}" and the loop captions arrive with the links read, the strip CH410 appears over the box, and crossing 1024 px adds the fold button. Each moves the row under an open hint. Blocking 1's change covers these too.
2. **Every scroll event goes through React state (`SetOutline.jsx:80`, `:86`).** While a hint is open, each one re-renders the outline, and the hint may lag its row by a frame. Under 1024 px the check that closes the hint looks only at the outline's box, so a focused hint follows its row up past the window's top, over the top bar (stacking order 60 against the bar's 40). Optional: write `top` and `left` straight onto the hint's element, and close it when its row leaves the window as well.
3. **A resize skips the box check (`:87`).** A resize that leaves the row outside its box keeps its hint, away from its row. Optional: `placeHint(true)` there too.
4. **WP12 can't tell which element the hint is placed from.** Every ref node in the harness has the same box and no `offsetWidth` (`test/tapestry-explorer-sets-workspace.test.js:1128`), so `left` is always 0, the clamp's floor. An anchor ref on every row, a measure of the hint's own box, or a fixed `left: 0` would all pass. The test plan's row says the case pins "from the button's box". Scroll-following and closing can't be reached in Node either: the fake document keeps no scroll listener. Optional: give the anchor a box of its own, and add blocking 1's case.
5. **Two of WP12's CSS checks are loose.** The focus ring's room accepts any top padding and `scroll-padding` above 0, though the ring needs 4 px. The card height accepts any rule that mentions `var(--space-6)`, so a `+` in place of the `−` would pass.
6. **Three small departures from the guide's words, to ratify or record.** The guide's count hint "is the same piece" as the lock hint, which "opens under the tag" and "stays open while the pointer is over the tag or the hint" (workspace section, line 4163). Here:
   - On a row with "Open {other}", it opens under that link, since it is placed from the column that holds the button and the link.
   - It stays open over "Open {other}", which stands between the button and the hint.
   - It opens over the button when the window has no room under it. The guide doesn't describe this, but it follows from "A hint must open clear of any box that clips" (line 823).

   `SetOutline.jsx:21-26` says all three; the ADR doesn't. `explorer.css:3664` and the test plan's WP12 row say "from its set's button", where the code places it from the column. These go on Loom's deviations with round 1's.

#### Harness friction

1. The node-reduction-tab worktree, whose `ui/node_modules` the earlier builds borrowed, has been removed. This round's builds borrowed another worktree's with the same lockfile, and unlinked it after.

### Verdict (round 3)

**CHANGES_REQUESTED**

Round 2's eight asks are answered, and seven are fixed whole:
- the focus after "Clear the filter";
- the row's padding;
- the hint's hover rule;
- room for the focus rings;
- the measure before the first paint;
- the page that no longer scrolls;
- the tighter checks.

The hint no longer clips, and the browser shows it whole at every width tried. But a hint that opens while the counts read, under a resting pointer or on focus, is never placed and covers its own set button. It is the hint's fix incomplete on one path, and it needs a small change with a page case.

## Round 4 (2026-12-21)

**Diff:** `git diff b8deae24e..ec71f85e1`, two commits on `A12.16.d-workspace-tree`, 4 files, +253 −39:
- 8b2f6fa91: the tests for round 3's asks (WP13, WP12's tighter checks, four harness pieces) and the test plan's section for them. It touches only `test/` and the test plan;
- ec71f85e1: the fix, in `SetOutline.jsx` and a comment in `explorer.css`, plus the test plan's after-fixes results. It touches no test.

David chose "Fix findings first" for round 3's blocking 1 and non-blocking 1–6. Non-blocking 6's three departures from the guide's words go on Loom's deviations.

### Gates (round 4)

- **96 of 96 suites passed**: the same list and wrapper as before, at HEAD ec71f85e1 with a clean tree and no `ui/node_modules` linked, run by me after the implementer's own run.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP13) | 13 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

  The page suite ran in 17 s.
- **The test commit fails for the right reason.** With `SetOutline.jsx` and `explorer.css` as they stood at 8b2f6fa91, the page suite fails WP13 alone (12 passed, 1 failed). Both files were restored after, and the tree is clean.
- **The UI builds** at ec71f85e1. The built CSS balances and still holds 145 `:is(`. My build's content-hashed asset names equal those of the implementer's build, which the browser checks used.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 4)

The same scratch server and faked reads as before, on the build at ec71f85e1. No page error, and no write sent. The implementer's checks and mine:

| Check | Result |
|---|---|
| Counts that come in under the pointer | the elements read held, the pointer on word's last set in the box, then the read let go: the hint opens over its column, whole, in the window, at 753 px with an inline `top`. On a middle row it opens under its column. No hint opens while the counts are bars |
| Counts that come in on focus | the same, with focus on the last set: over its column |
| A scroll of the tree's box | 10, 25 and 40 px: one frame later the hint stands under its column with no gap. A far scroll closes it |
| A press that rewraps the name | the name between its two weights' widths goes from 20 px to 40 px high when pressed; the hint follows the column's foot (644 to 648 px) |
| The top bar | at 760 px, the window scrolled until a focused set's row's centre stands under the top bar (64 px high): the hint closes |
| The list's box scrolls under an open tree hint | the hint stays, under its column |
| A focus-opened hint, nothing moving | it stays open |
| The tree box's top edge | the row's centre 6 px inside the box: open; 6 px past its top: closed |
| A resize across 1024 px with a hint open | under its column at 1440, at 900, and back at 1440 |
| Esc | closes it |
| Round 2's and round 3's checks | they hold: the hint whole at every visible row and at the box's foot; the hover rule; focus after "Clear the filter"; the row's padding; no focus ring cut; the page 900 px high at 1440 × 900; the layout at 1440, 1023 and 760 px in Light and Dark |

### Independent check (round 4)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 3's asks, and none of my findings. It ran only the page suite (13 of 13). It found nothing blocking. Its points are non-blocking 1–6 below, which I checked against the source and the guide.

### Round 3's findings

| Finding | Round 4 | Evidence |
|---|---|---|
| Blocking 1: a hint opened before the counts are in is never placed | fixed | A layout effect with no deps places an open hint after every render, before the paint (`SetOutline.jsx:98`). The hint renders only inside the column that holds the anchor ref, so both attach in the same commit. WP13; browser |
| N1 a hint left behind when its row moves | fixed | the same effect; each of those moves renders the outline again. WP13 (a press); browser (a press that rewraps the name) |
| N2 scroll through React state; the hint over the top bar | fixed | the place is written straight onto the hint (`:94`); `rowShows` closes it once its row's centre is out of the window or its box, or under something else such as the top bar (`:42-54`). WP13 (the write before any render, the window); browser (the top bar, the box's edge) |
| N3 a resize skips the check | fixed | `placeHint(true)` on resize (`:102-104`). WP13; browser |
| N4 WP12 can't tell the anchor | fixed | `p.boxFor` gives each set's column a box of its own; WP13 tells Indoor's from Wild's, the button's and the hint's own |
| N5 two loose CSS checks | fixed | the ring's room comes to at least twice `--line-2` in px, and the card height must subtract both lengths. WP12 |
| N6 the wording | fixed where asked | the CSS comment (`explorer.css:3662-3665`) and the test plan's WP12 row. Two places it didn't name still read the old way: non-blocking 6 below |

React never fights the direct writes: the hint has no `style` prop now, so React leaves its `top` and `left` alone, and a hint that mounts again is a new element that the layout effect places.

### Findings (round 4)

#### Blocking

None.

#### Non-blocking

1. **SetOutline.jsx:42-54 with :102: the hint now closes once its row's centre is hidden, which goes past the guide's words.** The guide's hint "stays open while the pointer is over the tag or the hint" (workspace section, line 4163). Here a row less than half shown at its box's edge loses its hint on the next scroll from any scroller, the list card's included, even with the pointer on the part of the button that shows. Round 3 asked for a close at the window's edge, so this is defensible. It belongs on Loom's deviations with round 3's three.
2. **Node can't reach two of `rowShows`'s three checks, nor the timing before the paint.** The harness's `closest` gives nothing and its document has no `elementFromPoint`, so taking out the box check or the top-bar check would still pass WP13. `useLayoutEffect` is `useEffect` in the harness (`test/helpers/jsxRender.js`), so a passive effect, which would show the hint unplaced for a frame, would pass too. The browser covers the box's edge and the top bar; the timing is checked by reading. Optional: a fake `elementFromPoint`.
3. **SetOutline.jsx:98: placing after a render doesn't ask whether the row still shows.** At 1024 px and over, the strip CH410 arriving over the box (`:119`) shrinks the box, and can hide the hinted row at its foot with no scroll. Its hint then stands under a hidden row until the next scroll, resize or pointer move. This is the change round 3 suggested; the case is rare.
4. **`placedAt` would hide a style prop that came back beside the direct writes (`test/tapestry-explorer-sets-workspace.test.js:1164-1174`).** It takes the node's values first, and the harness never applies a style prop to the node. Optional: WP13 checks that the hint has no `top` or `left` in a style prop.
5. **No case pins that the scroll and resize listeners go when the hint closes.** A leak would show nothing here, since every listener calls the same `placeHint`. Optional: WP13 checks the fake's listeners are gone after a close.
6. **Wording.** WP12's title (`test:2590`) still says "under its set's button", and its message (`test:2621`) says "placed from the button's box", where it is the column's. The suite's header lists WP13 before WP12 (`test:76-82`). The harness comment (`test:1121`) says only an element that was gone for a commit gets a fresh node, but a column that loses its anchor ref for one commit gets one too.

#### Harness friction

1. None.

### Verdict (round 4)

**PASS**

Every finding David chose to fix across four rounds is fixed, and the browser shows each:
- the tree, the selection and the list, as the story's criteria and ADR 0003 give them;
- the guide's cards, rows, tags, columns and hint;
- the filters, the fold, the counts and the reads' failures;
- the hint's placement in every path tried: pointing, focus, the counts coming in late, a press, a scroll, a resize, the top bar.

All 96 affected suites pass, the build is clean, and the test commit failed for the right reason. The six non-blocking findings are small: a deviation to record, coverage that only the browser can give, and wording.

Before the PR, as ADR 0003's Consequences give it: A12.15.c's build branch has not landed on staging, so staging is merged in only once it has, with the re-aim, the build and the brace count redone then; the deviations go on Loom.

## Round 5 (2026-12-21)

**Diff:** `git diff 92b9ec92d..c13bcffa4`, two commits on `A12.16.d-workspace-tree`, 3 files, +182 −18:
- 928d49a22: the tests for round 4's asks (WP14, WP12's wording, four harness pieces) and the test plan's section for them, with the deviations to record on Loom. It touches only `test/` and the test plan;
- c13bcffa4: the fix in `SetOutline.jsx`, a ResizeObserver on the outline's scroll box while a hint is open, plus the test plan's after-fixes results. It touches no test.

David chose "Fix findings first" for round 4's six non-blocking findings.

### Gates (round 5)

- **96 of 96 suites passed**: the same list and wrapper as before, at HEAD c13bcffa4 with a clean tree and no `ui/node_modules` linked, run by me after the implementer's own run.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP14) | 14 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

  The page suite ran in 18 s.
- **The test commit fails for the right reason.** With `SetOutline.jsx` as it stood at 928d49a22, the page suite fails WP14 alone (13 passed, 1 failed), at its two box-watcher checks. The file was restored after, and the tree is clean.
- **The UI builds** at c13bcffa4. The built CSS still holds 145 `:is(`. My build's content-hashed asset names equal those of the implementer's build, which the browser checks used.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 5)

The same scratch server and faked reads as before, on the build at c13bcffa4, with round 4's build (ec71f85e1) beside it where the two differ. No page error, and no write sent.

| Check | c13bcffa4 | ec71f85e1 |
|---|---|---|
| The strip CH410 comes in over the box after the counts, a hint open on the box's foot row (pointer, and focus) | closes; the box went from 326 px to 208 px and the row is 92 px past its foot | pointer (the one tried): stays, over a hidden row |
| The same on a middle row that still shows | pointer: closes, as the row moves from under the still pointer (the hover rule, on both builds); focus: stays, placed under its column | the same |
| Watchers on the tree's box | never more than one, as the pointer moved across five rows and focus through 20 Tab stops; none once the hint closes | — |
| **The strip comes in before the counts**, a hint pending by focus on the box's foot row | **the hint shows once the counts are in, over a row that stands 70 px past the box's foot** (blocking 1) | the same |
| **A pointer on the shown top of a set whose middle is 6 px past the window's foot** (760 × 700) | **the hint is added, painted for one frame, and taken away 43 ms later** (blocking 1) | it opens and stays |
| Round 3's and round 4's checks | they hold: the counts coming in late, a scroll, a press that rewraps a name, the top bar, the box's top edge, a resize, the list's box scrolling, Esc, the hint at every row, focus after "Clear the filter", the rows' padding, the focus rings, the layout at 1440, 1023 and 760 px in Light and Dark | — |

### Independent check (round 5)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 4's findings, and none of mine. It ran only the page suite (14 of 14). It rated everything non-blocking. Two of its points I reproduced in the browser (the two bold rows above). One of them is a change this round's code makes, so I rate it blocking: blocking 1 below. Its other points are non-blocking 1–6, each checked against the source.

### Round 4's findings

| Finding | Round 5 | Evidence |
|---|---|---|
| N1 the centre-hidden close rule, a deviation | listed | the test plan's "Deviations to record on Loom", whose wording now needs the opening too: non-blocking 5 |
| N2 Node can't reach the box check or the top bar check | fixed, loosely | WP14's fake `elementFromPoint` and `closest` (`test:2894`, `:2892`); taking out either check fails WP14. Non-blocking 1 names two regressions it would still let through |
| N3 placing after a render doesn't ask whether the row still shows | **not fixed** | the observer covers the box shrinking after the hint is drawn. A render still places without asking (`SetOutline.jsx:98`), and nothing asks while the hint isn't drawn (`:87`). Blocking 1 |
| N4 a style prop could come back | fixed | WP14 checks the hint's props for `top` and `left` |
| N5 listener cleanup not pinned | fixed | WP14 counts the scroll and resize listeners against those before the hint opened, and the box's watchers, after a close |
| N6 wording | fixed where asked | WP12's title (`test:2615`) and message (`test:2646`), the header (`test:76-85`) and the harness comment (`test:1131-1133`). Two more lines of the same kind remain: non-blocking 4 |

### Findings (round 5)

#### Blocking

1. **SetOutline.jsx:87-109: the box's watcher closes a hint a frame after it paints, and a render still places a hint without asking whether its row shows.**
   - **A flash, new in this round.** A browser calls a ResizeObserver once as soon as it observes. So the watcher added at `:106-109` calls `placeHint(true)` a frame after the hint first paints, and the check at `:89` closes a hint whose row's middle is hidden. With the pointer on the visible top of a set whose middle is past the window's foot, past the box's edge, or under the top bar, the hint shows for one frame and goes, and it doesn't open again until the pointer leaves and comes back. Round 4's build opens it and keeps it. Seen at 760 × 700: added, painted once, removed 43 ms later.
   - **Round 4's non-blocking 3, in its likeliest order.** `placeHint` returns at `!h` (`:87`) before its check, and the hint is drawn only once the counts are in (`:138`, `:191`). So while the counts are read, a scroll, a resize or the box's watcher does nothing, and when the counts arrive the layout effect (`:98`) places the hint without asking. The links read is a single request and the elements read is the longer one on a large concept, so when the links fail, the strip can come in first. Seen: focus on the box's foot row while both reads are held; the links fail, and the box shrinks from 326 px to 208 px; the counts come in, and the hint shows over a row 70 px past the box's foot. A render that moves a row inside a box of the same size is not checked either, though the comment at `:96-97` names the links read as one: the faked world has no "Open {other}" lines to add, so this one is by reading.

   **Ask:** ask before the paint, on every render while a hint is set, whether its row shows, and do it before needing the hint's element. For example, the layout effect calls `placeHint(true)`, and `placeHint` runs `rowShows` once it has the anchor, before it looks for the hint's element. Then a hint whose row is hidden never paints, so the watcher's first call has nothing to close. The case is then the deviation's "doesn't open", and non-blocking 5 words it. Pin it in Node:
   - a hint set while the counts are bars, on a row that the fake `elementFromPoint` hides, doesn't show once the counts are in;
   - a hint opened on a row whose middle is hidden never renders, so no flash.

   A browser check for each, as in the table above.

#### Non-blocking

1. **WP14's fake `elementFromPoint` is too generous (`test:2894`, `:2929`).** It returns the anchor's own node and ignores `x`. The top-bar case puts the row's top and its middle under the bar together (top 20 px, middle 42 px, bar 64 px). So two regressions would still pass:
   - `at === anchor` in place of `anchor.contains(at)`, which in a browser closes nearly every hint, since the middle lands on the button;
   - a check of the row's top edge in place of its middle.

   Optional: return a child that only the anchor's `contains` claims, and add a row whose top is under the bar but whose middle is below it, whose hint stays.
2. **WP14's title claims more than it checks (`test:2862`).** It names checks against the window and on a resize. WP14 does neither; WP13 does (`test:2851-2854`). Either drop them from the title or say "with WP13".
3. **WP14's local `BOX` and `open` (`test:2877`, `:2900`) shadow the harness's `BOX` (`:1138`) and `open()` (`:1209`).** They work, but they read as the harness's. Optional rename.
4. **Wording of the same kind as round 4's N6.** WP12's flip comment (`test:2647`) and message (`test:2655`) still say "no room under the button", where it is the column.
5. **The test plan's deviations list (its "Deviations to record on Loom" section) is out of date in two places.**
   - Its lib entry is copied from round 1's non-blocking 10. `emptyLine` is now `(selection, names, conceptName, total)` and returns `{ title, sentence }` (`src/lib/explorerSetsWorkspace.js:322-325`). Round 1's fixes added `countHintParts`, `listLineParts` and `emptyLineParts` (`:288`, `:310`, `:326`, exported at `:331-334`), which the components use in place of the builders ADR Decision 5 names. Outline rows also carry `setsBelow` and `name`, which aren't in Decision 5's row fields.
   - The close rule's entry should say the hint doesn't open, or closes, once the middle of its set's column no longer shows. "Its row's middle" is looser than the code.
6. **The test plan reframes round 4's N3.** The plan's round 4 table calls it "the box shrinking with nothing scrolled", but the finding's own title is "placing after a render doesn't ask whether the row still shows". Blocking 1's fix answers the title; the plan's row should follow.

#### Harness friction

1. None.

### Verdict (round 5)

**CHANGES_REQUESTED**

Blocking 1 is a change this round makes: a hint that paints for one frame and goes, where round 4's build kept it open. The round also leaves round 4's non-blocking 3 open in its likeliest order. One change answers both: ask before the paint whether the row shows. Everything else holds:
- the four other asks are fixed;
- all 96 affected suites pass, the build is clean, and the test commit failed for the right reason;
- rounds 2 to 4's browser checks hold.

The story's Status goes back to Approved until a round passes.

## Round 6 (2026-12-21)

**Diff:** `git diff ebff8fb16..df3663509`, two commits on `A12.16.d-workspace-tree`, 3 files, +214 −48:
- f89411cf4: the tests for round 5's asks (WP15, a stricter WP14, the harness's `sightOf` and a `contains` that claims its stub, WP12's wording) and the test plan's section for them, with the deviations list brought up to date. It touches only `test/` and the test plan;
- df3663509: the fix in `SetOutline.jsx`, plus the test plan's after-fixes results. It touches no test.

David chose "Fix findings" for round 5's blocking 1 and non-blocking 1–6.

### Gates (round 6)

- **96 of 96 suites passed**: the same list and wrapper as before, at HEAD df3663509 with no `ui/node_modules` linked, run by me after the implementer's own run. A read-only subagent tried regressions on `SetOutline.jsx` during that run and restored it each time, so I ran the five suites that exercise the outline again on a clean tree: the page suite 15 of 15, concept 29 of 29, sets-change 16 of 16, panels 7 of 7, wiring 11 of 11.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP15) | 15 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

  The page suite ran in 19 s.
- **The test commit fails for the right reason.** With `SetOutline.jsx` as it stood at f89411cf4, the page suite fails WP15 alone, at its four checks (14 passed, 1 failed). The file was restored after. The subagent's regressions show what the cases catch:

  | Regression on `SetOutline.jsx` | Result |
  |---|---|
  | the layout effect calls `placeHint(false)` | WP15 fails at its four checks |
  | `at === anchor` | WP14 and WP15 fail |
  | the point at the column's top edge | WP14 and WP15 fail |
  | the box test back to an overlap test | WP15 fails (the 602 px case) |
  | the check after `if (!h) return` | all 15 pass: non-blocking 3 |
  | the window test back to an overlap test | all 15 pass: non-blocking 4 |
- **The UI builds** at df3663509. The built CSS balances and still holds 145 `:is(`. Its CSS asset's name equals round 5's: no CSS changed. The build used health-audit-tab's install, whose lockfile matches but for optional platform packages, since goofy-franklin's is gone.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 6)

The same scratch server and faked reads as before, on the build at df3663509, with earlier builds beside it where they differ. No page error, and no write sent.

| Check | df3663509 | Earlier build |
|---|---|---|
| The strip before the counts, focus on the box's foot set | no hint | round 5's: a hint over a set 70 px past the box's foot |
| The pointer on the shown top of a set whose middle is 6 px past the window's foot (760 × 700) | added and removed in the same task; no frame paints it | round 5's: painted for one frame, removed 43 ms later |
| The pointer on the shown part of a set whose middle (58 px) is under the top bar (64 px), at 760 × 700 | added and removed in the same task; no frame paints it | round 4's: opens and stays |
| The same with the middle at 70 px, below the bar | opens, placed | the same |
| Tab and Shift+Tab across all 19 sets, at 1440 × 900 and 760 × 700 (Chrome) | every focused set has its hint, on its own column, placed | — |
| **Focus with `preventScroll`, then `scrollIntoView` in a microtask queued after React's: WebKit's order** | **family F focused and in view, its middle inside the box: no hint** (blocking 1) | round 5's: the hint shows |
| The same in Chrome's order (scroll, then focus) | the hint shows | the same |
| The strip after the counts | focus on the foot set: closes; focus on a middle set: stays, placed; the pointer on the foot set: family B's hint opens, its button having moved under the still pointer | round 5's: no hint in the last case (non-blocking 2) |
| Rounds 2 to 4's checks | they hold | — |

**Where an unplaced hint stands.** The second reviewer read that, on the render that first draws it, the hint has no `top` or `left` yet, so it would stand at the column's top-left and cover the middle the check reads. Chrome doesn't put it there. A fixed box with no `top` or `left` stands at its place in the document as if the page were unscrolled: 744 px with the page scrolled, while its column was at 48 to 92 px. A set reaches the top bar only once the page has scrolled, so in Chrome the unplaced hint can't cover a column under the bar. The bar case above confirms it. This is non-blocking 1.

### Independent check (round 6)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 5's findings, and none of mine. It ran only the page suite (15 of 15), and tried six regressions on `SetOutline.jsx` alone, restoring it each time. It recommended CHANGES_REQUESTED, on the unplaced hint. I couldn't reproduce that in Chrome (above), so I rate it non-blocking 1. Its point on WebKit's focus order, which it rated non-blocking until checked, I reproduced in Chrome by simulating WebKit's order: blocking 1. Its other points are non-blocking 2–5, each checked against the source.

### Round 5's findings

| Finding | Round 6 | Evidence |
|---|---|---|
| Blocking 1: a flash on a hidden column; a render places a hint without asking | fixed in Chrome, with a new failure in WebKit's focus order | the layout effect calls `placeHint(true)` on every render while a hint is set (`SetOutline.jsx:103`); the check comes before the hint's element is needed (`:91` before `:92-93`); `rowShows` tests the middle against the window and the box (`:44-50`). WP15; browser. Blocking 1 below |
| N1 the fake `elementFromPoint` too generous | fixed | `sightOf` gives a child only the column's node claims (`test:1186-1199`); WP14's bar case keeps a hint whose top is under the bar and middle below it. `at === anchor` and a top-edge point now fail |
| N2 WP14's title | fixed | it names the box and the bar, and leaves the window and a resize to WP13 |
| N3 shadowed names | fixed | `SCROLL` and `openAt` |
| N4 WP12's "no room under the button" | fixed | WP12's comment and message say the column |
| N5 the deviations list | fixed, but for one word | it matches the lib and the components. Only set rows carry `setsBelow`: non-blocking 5 |
| N6 the plan's row for round 4's N3 | fixed | the row gives the finding's own title |

### Findings (round 6)

#### Blocking

1. **SetOutline.jsx:103 with :91: in WebKit's focus order, a set the keyboard focuses below or above the box's edge loses its hint.**
   - WebKit fires the focus event first and scrolls the focused element into view after it (`Element::focus` sets the focused element, which dispatches the events, then reveals it).
   - React flushes the `onFocus` update (`:183`) in a microtask, inside that dispatch. So the layout effect's check runs while the set is still outside the box, and closes the hint.
   - The scroll that follows finds no hint: the listeners went with it.
   - Chrome scrolls first, which is why the Tab check passed. Simulated in Chrome with WebKit's order (focus with `preventScroll`, then `scrollIntoView` in a microtask queued after React's): family F is focused and in view, its middle inside the box, with no hint. Round 5's build shows it.
   - This is new in this round. Round 5's build placed the hint on the render without asking, and asked on the scroll.
   - It reaches anyone in Safari who moves focus by keyboard onto a set outside the box. That takes Option+Tab, or "Press Tab to highlight each item".

   **Ask:** make the check on the render hold whatever order the browser takes: a hint whose column holds the focused element isn't closed on the render's check alone. For example, the render hides it (no paint) and the next frame decides, by which time any scroll that reveals the focused set has run. A hint whose column doesn't show then closes; one that shows is placed and shown.

   Both of round 5's cases must still hold: no flash, and no hint over a hidden set when the counts come in, focus included.

   Pin it in Node: focus moves to a set whose column is hidden when the render checks, then a scroll shows it, and the hint shows, placed. Add a control where the column stays hidden: no hint, and none painted. Check the browser in both orders, as above.

#### Non-blocking

1. **The render's check relies on where the browser puts a hint that isn't placed yet (`:91` runs before `:98` writes its place).** In Chrome a fixed box with no `top` or `left` stands where it would in the unscrolled document, so it can't cover a column under the bar (above). That is the browser's choice, not the code's. Writing the place first, then checking, would make it the code's. A placed hint never covers its own column, and nothing paints in between.
2. **The stale-anchor close, older than this round (the implementer's note, and the second reviewer's).**
   - The listeners' `placeHint(true)` reads `anchorRef` (`:87`), which still points at the old column until React commits the new one (`:172`). The close at `:91` is a plain `setHint(null)`, which wins over a queued `setHint(other)`.
   - React gives mouseover continuous priority, so it renders it in a later task. A scroll, a resize or the box watcher can call in between, check the old column, and close the hint for the new one. Focus updates flush in a microtask, so focus can't hit this.
   - It came in with the scroll listener (d96f48157), the resize listener (ec71f85e1) and the box watcher (c13bcffa4).
   - Likeliest trigger: a wheel scroll with the pointer within half a row of the box's edge. The harm is a hint that doesn't open until the pointer moves.
   - Optional fix: close only the hint that was checked, e.g. `setHint((cur) => (cur === checked ? null : cur))`.
3. **WP15 doesn't pin "before its element is needed".** With the check moved after `if (!h) return`, all 15 cases pass. A case could hide the column and fire a scroll while the counts are bars, show it again before they come in, and expect no hint. Or WP15's title could drop those words.
4. **The window half of the middle rule isn't pinned.** With the window test back to an overlap test, all 15 pass: WP13 moves rows only wholly out of the window. In a browser the point check returns nothing outside the window anyway. Optional: a WP13 step with the column's middle just past the window's foot.
5. **Wording.**
   - `SetOutline.jsx:85` and `:105` still say a "row no longer shows", where the rule is now the middle of the set's column.
   - The test plan's deviations list says outline rows carry `setsBelow`. Only set rows do (`src/lib/explorerSetsWorkspace.js:93-108`). The superset's row and the no-set row carry `name` but not `setsBelow` (`:111-116`).
   - Outside the diff, optional: the lib suite's header (`test/tapestry-explorer-sets-workspace-lib.test.js:24`) gives `emptyLine` without `total`.

#### Harness friction

1. Playwright here has only Chromium. WebKit's order was simulated in Chrome. A WebKit run needs Playwright's WebKit download, which waits on David's yes.

### Verdict (round 6)

**CHANGES_REQUESTED**

Round 5's blocking 1 is fixed in Chrome: no flash, and no hint over a hidden set. The six non-blocking asks are fixed. All 96 suites pass and the build is clean.

But the check on the render closes a focused hint before WebKit has scrolled the set into view, so in Safari a set reached by keyboard loses its hint, where round 5's build kept it. That's a change this round makes, in a browser David uses, so it is blocking 1. The story stays Approved until a round passes.

## Round 7 (2026-12-21)

**Diff:** `git diff db42f064f..43818ab20`, two commits on `A12.16.d-workspace-tree`:
- e793504c3: the tests for round 6's asks and the test plan's section for them, with the deviations list and the lib suite's header brought up to date. It touches only `test/` and the test plan. The pieces:
  - WP16;
  - the harness's held frames (`p.holdFrames`, `nextFrame`);
  - a `sightOf` that sees several columns and the count's hint, unplaced over its column and the top bar.
- 43818ab20: the fix in `SetOutline.jsx`, plus the test plan's after-fixes results. It touches no test.

David chose "Fix findings" for round 6's blocking 1 and non-blocking 1–5.

### Gates (round 7)

- **96 of 96 suites passed**: the same list and wrapper as before, at HEAD 43818ab20 with no `ui/node_modules` linked, run by me after the implementer's own run and after the second reviewer had finished and restored `SetOutline.jsx`.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace.test.js` (WP1–WP16) | 16 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 | 0 |
  | `test/operations/graph/list-set-links.test.js` | 14 | 0 | 0 |
  | `test/tapestry-explorer-concept.test.js` | 29 | 0 | 0 |
  | `test/tapestry-explorer-panels.test.js` | 7 | 0 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` | 16 | 0 | 0 |
  | `test/tapestry-explorer-wiring.test.js` | 11 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/openapi-document.test.js` | 10 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

  The page suite ran in 20 s.
- **The test commit fails for the right reason.** The test commit changes nothing under `ui/`. With `SetOutline.jsx` as it stood at db42f064f, the page suite fails WP15 and WP16 (14 passed, 2 failed), as the plan says: WP15 at its top-bar case, WP16 at blocking 1 and non-blocking 1 and 2. The file was restored after.
- **The second reviewer's regressions**, each tried on `SetOutline.jsx` alone and restored:

  | Regression | Result |
  |---|---|
  | the check before the place | WP15 and WP16 fail |
  | a plain `setHint(null)` | WP16 fails (non-blocking 2) |
  | no wait for a focused set; no hide; visibility never cleared; no frame asked for; `focusRef` never set | WP16 fails |
  | the frame checks again with `mayWait` true | WP16 fails (the control: a hint hidden for ever) |
  | the check after `if (!h) return` | WP16 fails (non-blocking 3) |
  | the window test back to an overlap test | WP16 fails (non-blocking 4) |
  | `shownRef` set in the passive effect | WP12, WP13, WP15 and WP16 fail |
  | wait for every set, not just a focused one | all 16 pass: non-blocking 2 |
  | the listeners call `placeHint(true)` | all 16 pass: non-blocking 2 |
  | `onBlur` leaves `focusRef` set | all 16 pass: non-blocking 2 |
  | the frame's callback without its guard | all 16 pass, harmlessly: `placeHint` reads `shownRef` itself |
- **The UI builds** at 43818ab20, with health-audit-tab's install as in round 6. My build is byte for byte the implementer's. The built CSS balances (4,235 braces each way) and still holds 145 `:is(`. Its CSS asset's name equals round 6's: no CSS changed.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 7)

The same scratch server and faked reads as before, on the build at 43818ab20, run by me. No page error, and no write sent.

| Check | 43818ab20 | Round 6's build |
|---|---|---|
| **Focus with `preventScroll`, then `scrollIntoView` in a microtask queued after React's: WebKit's order** | **family F focused and in view, with its hint**; every one of 90 frames tracked paints it visible | no hint (blocking 1) |
| The same in Chrome's order (scroll, then focus) | the hint shows | the same |
| Focus on family F, wholly under the box's foot, never scrolled into view | one frame holds the hint hidden, then it closes; no frame paints it | — |
| The strip before the counts, focus on the box's foot set | no hint, before or after the counts; no frame paints one | the same |
| The pointer on the shown top of a set whose middle is past the window's foot (760 × 700) | added and removed in the same task; no frame paints it | the same |
| The pointer on a set whose middle (58 px) is under the top bar (64 px), at 760 × 700 | added and removed in the same task; no frame paints it | the same |
| The same with the middle at 70 px, below the bar | opens, placed | the same |
| Tab and Shift+Tab across all 19 sets, at 1440 × 900 and 760 × 700 (Chrome) | every focused set has its hint, on its own column, placed | the same |
| Pointing at five sets in turn | each opens its hint, with one box watcher; none once it closes | family B's didn't open (non-blocking 2) |
| The strip after the counts | focus on the foot set: closes at once (the box's watcher doesn't wait); focus on a middle set: stays; the pointer on the foot set: family B's hint opens under the still pointer; the pointer on a middle set: closes | the same |

### Independent check (round 7)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 6's findings, and none of mine. It ran only the page suite (16 of 16), confirmed the test commit fails as the plan says, and tried fifteen regressions on `SetOutline.jsx` alone, restoring it each time (above). It recommended no blocking finding. It read, as I did:
- **No hidden hint is left for good.** Only `placeHint` sets `visibility`, and every hide asks for a frame that shows or closes the hint.
- **The frame's guard can't strand a hint.** When `shownRef` names another hint, this hint's span is gone, and a hint that opens again is a fresh element.
- **`shownRef` and `anchorRef` always come from the same commit when read.** The listeners, the box watcher and the frame all run outside commits.
- **A stale `focusRef`** (a focused button removed in a commit) costs at most one hidden frame before a pointer hint closes.

Its three points are the non-blocking findings below, each checked against the source.

### Round 6's findings

| Finding | Round 7 | Evidence |
|---|---|---|
| Blocking 1: in WebKit's focus order, a set focused by the keyboard loses its hint | fixed | the button's `onFocus` notes the focused set (`SetOutline.jsx:206`); on the render's check a focused set whose column doesn't show is hidden, not closed, and a frame decides (`:113-116`); the frame checks with `mayWait` false (`:115`), so it can't loop. WP16; browser, both orders |
| N1 the check relied on where the browser puts an unplaced hint | fixed | the place is written first (`:100-108`), then the check (`:109`). The harness's sight now puts an unplaced hint over its column and the bar, so checking first fails WP15 and WP16 |
| N2 the stale-anchor close | fixed | the close is `setHint((cur) => (cur === place ? null : cur))` (`:118`), `place` being the last committed hint (`:96`, `:124`). WP16; browser (family B) |
| N3 "before its element is needed" | pinned | WP16: a scroll while the counts are bars closes the hint, and the column's return doesn't bring it back. The check runs whether or not the hint is drawn (`:99`, `:109`) |
| N4 the window half of the middle rule | pinned | WP16: the column's middle at 902 px, past the window's foot, its top inside, closes the hint |
| N5 wording | fixed | the comments at `:90` and `:128` give the middle of the set's column; the deviations list says set rows carry `setsBelow` (`src/lib/explorerSetsWorkspace.js:93-116`); the lib suite's header gives `emptyLine` with `total` |

### Findings (round 7)

#### Blocking

None.

#### Non-blocking

1. **WP15's title and the suite's header line for it still say the check is made "before the hint is placed"** (`test/tapestry-explorer-sets-workspace.test.js:3010` and `:86`). The code now places the hint first (`SetOutline.jsx:100-109`), WP16's header line says "placed before it is checked" (`:90`), and WP15 itself now fails if the check comes first. Reword WP15's title and header line.
2. **Three edges of the focus rule aren't pinned** (optional). Each regression passes all 16 cases:
   - waiting a frame for every set, not just a focused one;
   - the listeners waiting a frame, where the plan says a scroll, a resize or the box's watcher still closes the hint at once;
   - `onBlur` not clearing `focusRef`. The harness's `focusOn` (`test:1073`) never fires `onBlur` on what loses focus.

   Each would cost one hidden frame before a close, with nothing painted. The browser shows the watcher's close is at once (the strip after the counts, focus on the foot set). If pinned: with frames held, a pointer hint on a hidden column, and a scroll that hides a focused set's column, each have no hint before `nextFrame`.
3. **The deviations list's lead-in** (test plan `:349`) says "and rounds 3 to 5". The list now carries round 6's focus rule, so it should say "rounds 3 to 6".

#### Harness friction

1. Playwright here has only Chromium, so WebKit's order was simulated in Chrome, as in round 6. A run in Safari on staging would confirm it.

### Verdict (round 7)

**PASS**

Round 6's blocking finding is fixed. In either focus order, a set focused by the keyboard keeps its hint, placed. Round 5's two guarantees still hold: no frame paints a hint over a hidden column, and none shows over a hidden set when the counts come in, focus included. Round 6's five non-blocking asks are fixed or pinned.

All 96 affected suites pass, the build is clean, and the test commit failed for the right reason. The second reviewer's regressions show WP16 catches every change that would matter. The three findings left are a test title, optional cases, and one word in the plan.

Still owed before this story merges, from ADR 0003's Consequences: A12.15.c lands first; then staging is merged in, with the vite entries kept, the UI rebuilt and its CSS counted, the Sets page URLs re-aimed in full, and the CH ids checked for duplicates.

## Round 8 (2026-12-21)

**Diff:** `git diff 9ea5ad0e6..d7a12f3d1`, one commit on `A12.16.d-workspace-tree`, 2 files, +147 −7. d7a12f3d1 holds the tests and plan text for round 7's asks:
- WP15's wording;
- WP17;
- a `focusOn` that blurs what loses focus;
- the test plan's section for them, its results, and the deviations list's lead-in.

It touches only `test/` and the test plan: nothing under `ui/` changed (`git diff 9ea5ad0e6 d7a12f3d1 -- ui` is empty).

David chose "Fix findings first" for round 7's three non-blocking findings.

### Gates (round 8)

- **96 of 96 suites passed**: the same list and wrapper as before, at HEAD d7a12f3d1 with no `ui/node_modules` linked, run by me. The page suite passed 17 of 17 (WP1–WP17), in 20 s. The others are as in round 7: the lib suite 22 of 22, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2).
- **WP17 guards code that already works, so it passes at its own commit.** I tried each of its three regressions on `SetOutline.jsx` alone, ran the page suite, and restored the file. Each fails WP17 alone (16 passed, 1 failed), at the parts it should:

  | Regression | WP17's messages |
  |---|---|
  | a frame waited for whatever set is hinted, focused or not | part 1 (the pointer, focus on no set) and part 3 (the pointer after focus has left) |
  | the scroll and resize listeners and the box's watcher call `placeHint(true)` | part 2, once each for a scroll, a resize and the box's watcher |
  | `onBlur` leaves `focusRef` set | part 3 |

  The implementer's run also showed WP16 still fails on its own two regressions (no wait for a focused set; a plain `setHint(null)`) with the blurring `focusOn`.
- **No build and no browser check this round.** No file under `ui/` changed, so round 7's build and browser results stand.
- `bash scripts/harness-lint.sh`: clean.

No second reviewer this round: the diff is one test commit, with no code under review.

### Round 7's findings

| Finding | Round 8 | Evidence |
|---|---|---|
| N1 WP15's title and header line said the check comes before the hint is placed | fixed | the header line (`test/tapestry-explorer-sets-workspace.test.js:86`) and the title (`:3038`) say the check is made once the hint is placed (WP16), and before its element is needed |
| N2 three edges of the focus rule not pinned | pinned | WP17 (`:3281`), with every frame held. Part 1: the pointer on a hidden column, focus on no set: no hint before any frame. Part 2: a scroll, a resize and the box's watcher each close a focused set's hint before any frame. Part 3: focus leaves for the filter box, then the pointer on the hidden column: no hint before any frame. Each part fails on its regression (above). `focusOn` (`:1088-1105`) now gives `onBlur` to what held focus, then `onFocus` to the new node |
| N3 the deviations list's lead-in | fixed | "rounds 3 to 6" (test plan `:349`) |

### Findings (round 8)

#### Blocking

None.

#### Non-blocking

1. **The test plan says "On this page only the set button has an `onBlur`"** (`:416`). Signed out, the top bar draws the appearance control beside "Sign in with nostr" (`ui/src/components/BrainstormUserMenu.jsx:151`), and that control's wrapper has an `onBlur` (`ui/src/components/AppearanceControl.jsx:100`). What the sentence needs is narrower, and true: `focusOn` gives `onBlur` only to the node that held focus and its ancestors, and of the nodes these cases focus, only the set button has one there. Reword it to say that.

#### Harness friction

1. `focusOn` finds the node that held focus by its child indexes (`placeOf` and `atPlace`, `test:1077-1086`). `jsxRender` drops empty children (`test/helpers/jsxRender.js:243`), so a sibling that came or went before that node between two focus moves would shift its place. That is the convention `attachRefs` already uses for refs. No case today changes a sibling before a focused set button between two moves; WP17's parts and WP16's regressions show the blur reaches the right button. Noted, not asked.

### Verdict (round 8)

**PASS**

Round 7's three findings are fixed. WP15 now says what the code does. WP17 pins the focus rule's three edges, and each of its parts fails on the regression it guards. The plan's lead-in is right.

All 96 affected suites pass, and no app code changed, so round 7's build and browser check stand. The one finding left is a sentence in the plan that claims more than it needs. The story stays Done.

Still owed before this story merges, from ADR 0003's Consequences: A12.15.c lands first; then staging is merged in, with the vite entries kept, the UI rebuilt and its CSS counted, the Sets page URLs re-aimed in full, and the CH ids checked for duplicates.

## Round 9 (2026-12-21)

**Diff:** `git diff 60f73e110..cf0fbb817`, one docs commit on `A12.16.d-workspace-tree`. It changes one line of the test plan: the sentence on which nodes have an `onBlur`. No code, test or other file changed.

David chose "Fix findings first" for round 8's one non-blocking finding. This round checks just that line.

### Check (round 9)

The sentence now says that `focusOn` gives `onBlur` only to the node that held focus and its ancestors. Of the nodes these cases focus, only the set button has one on that path; the page has others, such as the signed-out top bar's appearance control, but no case focuses inside them. Checked against the source:
- **What the cases focus.** Every `focusOn` in the page suite (`test/tapestry-explorer-sets-workspace.test.js:1573`, `:2580`, `:2886`, `:3168-3187`, `:3203`, `:3332-3351`) moves focus to a set button (`rowOf(…).button`), except WP17's last, which moves it to the tree's filter box (`:3351`).
- **Their ancestors.** In `ui/src/pages/explorer/`, `onBlur` appears only in the new-concept, new-element and rename forms, `WordFields`, `SetOutline`'s set button (`SetOutline.jsx:207`), and a comment in `useNameLookup`. None of those forms is drawn around the outline: `SetsTab`, `SetsWorkspace`, `ExplorerPage` and `ExplorerFrame` have none.
- **The others.** The appearance control's `onBlur` (`ui/src/components/AppearanceControl.jsx:100`) is drawn beside "Sign in with nostr" (`ui/src/components/BrainstormUserMenu.jsx:151`), in the top bar, which holds no focused node.

`bash scripts/harness-lint.sh`: clean. No suite was run: none reads the test plan, and nothing else changed since round 8's 96 of 96.

### Findings (round 9)

None.

### Verdict (round 9)

**PASS**

Round 8's finding is fixed: the sentence claims what the cases rely on and no more. No finding remains from any round. The story stays Done.

Still owed before this story merges, from ADR 0003's Consequences: A12.15.c lands first; then staging is merged in, with the vite entries kept, the UI rebuilt and its CSS counted, the Sets page URLs re-aimed in full, and the CH ids checked for duplicates.

## After the merge: the merge conditions, and the story on staging (2026-12-21)

### The merge conditions, met before the PR

The firmware safety switch's Explorer build (A12.15.c) merged into staging via #562 (d56c556f3). Its last branch head, a01681ff4, was the floor. Staging was then merged into `A12.16.d-workspace-tree` as 39a9f1e76:
- **The vite entries.** The one conflict was `ui/vite.config.js`'s CJS include list. Both sides are kept: `explorerSafety` after `explorerChange`, as staging has it, and `explorerSetsWorkspace` after `slug`, as this branch had it. The aliases merged on their own, in the same order.
- **The UI, rebuilt.** The built CSS has 4,262 opening and 4,262 closing braces. That is round 7's build (4,235) plus staging's (4,218), less the merge base 202bd6e3d's (4,191). `:is(` is 145 in all four builds, so no rule got nested. The source `explorer.css` has 814 of each.
- **The Sets page URLs.** Every page suite that mounts the Sets page asks for `?view=table`: the concept suite's `setsTable`, the panels suite's LP-U2, and the sets-change suite's `SETS`, which is also its `withPage` default.
  - A12.15.c's new suites (`firmware-safety-menu`, `node-reduction` and their libs) mount no Sets page. Nor do `place-node` and `trail`; `trail` presses the Sets tab and checks only that the address changes.
  - The bare uses left are on purpose: the tab link's and the count link's href (CG2, CG7), the redirects for a concept with no superset (CG4, ONP3), and CG14's pathname.
  - With the bare path put back, in a scratch copy, two absence cases fail. ST2 fails because the page asks for a `list-elements` read the fixture doesn't serve. A12.15.c's SS7 fails because the row has no "Delete firmware breeds…".
- **The CH ids.** None is defined twice, in the words file (375 rows) or in `explorerWords.js`'s keys. A12.15.c's CH320 to CH353 and this story's CH400 to CH453 sit apart. This branch adds no OPEN.md or ledger row.
- **The gate.** 105 suites, at 39a9f1e76, through the safe wrapper, all passing:
  - round 8's 96;
  - A12.15.c's four new Explorer suites;
  - five operation suites that read a module this branch changes: `check-elements`, `check-nodes`, `firmware-safety-locks`, `list-nodes` and `values-from-a-concept`.

  `sets-workspace` passed 17 of 17, `sets-workspace-lib` 22 of 22, and `sets-change` 34 of 34.
- **The browser checks.** The 13 runs (checks 2, 7, 11 to 14, 16, 17 A and B, 18, 21, 23 and 24) ran on round 7's build and on the merged build, in headless Chromium. They agree apart from frame numbers and load times, and the merged page's `GET /api/firmware-safety` as each page opens. Neither build sent a write. The checks' stand-in server now answers `/api/firmware-safety` as the page suites do.

PR #563's seven checks passed. Staging's deploy-safety check said safe. #563 merged at 39a9f1e76 as 881040b4e (21:42:29 UTC), and the `deploy-staging.yml` run 50906025655 succeeded in 2 min 8 s.

### On staging

Staging serves `index-DLuHprq8.js` and `index-CFmqNEMD.css`, the names the merged local build gave, so the browser checks above ran on the same files. The smoke test's tiers 1 and 2 passed. The checks below were made in Chrome, signed in, on the concept word (521 elements, 118 sets on staging):
- **AC1.** The bare Sets path opens Tree, with Tree current (`aria-current="page"`) and Table linking to `?view=table`. That address shows the Sets table, with Table current and no tree.
- **AC3, the counts against the reads.** The superset's row reads "521 elements of word", and `list-elements` with `sets` answers 521 elements over 3 pages. The no-set row reads 0: no element of word has word's superset as a direct set, so none has it as its only one. The tree drew 33 rows at first.
- **AC2, the address.**
  - A click selected concept headers' superset (`?select=fb77ac90…`), and a Ctrl-click added dogs' (`?select=fb77ac90….a5a7d168…`). The list's title read "superset for the concept of concept headers ∩ superset for the concept of dogs".
  - Opening that address afresh selected both, in that order, under the same title. The two share no element, so the list showed its empty state.
  - With concept headers' superset alone, the list showed its 46 elements, each with its tags.
- **AC6, bulk reads and word's load.**
  - From a fresh load, `list-sets`, `list-elements` and `list-set-links` started together at 0.3 s.
  - `list-elements`' three pages had answered by 1.7 s, and `list-set-links` by 2.0 s. No read went out for one set or one element.
  - The full counts were showing at 3.2 s, the first moment the check looked.
- **The console.** No error on a fresh load of Tree.

**Not checked on staging:**
- the widths, Light, and the tab walk, which the browser checks above cover on the built files;
- Safari;
- word on david.tapestry.ninja, at 2,929 elements in 269 sets. Staging has 521. The browser checks ran a list of that size on stand-in reads.
