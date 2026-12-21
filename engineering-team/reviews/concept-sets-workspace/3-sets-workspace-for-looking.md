# Review: Story 3 — The sets workspace for looking: the tree, the selection and the list

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 202bd6e3d..HEAD` (HEAD 6ee7b7f45), three commits on `A12.16.d-workspace-tree`, 24 files, +4,501 −31:
- 7c126398d: the failing tests and the test plan;
- 7d82cc421: the Phase 3 amendment David approved in Implementation (jsxRender's Virtuoso stand-in, and the rest of the concept suite's re-aim);
- 6ee7b7f45: the implementation, 14 files, +1,193 −11.

**Story:** `engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md` · **ADR:** `engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md` (with its two departures, ratified at its gate) · **Test plan:** `engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.test-plan.md` · **Approved design:** `product-team/guides/tapestry-explorer-design-guide.md`, "A concept's sets workspace (A12.16)", and CH400–CH419 of `tapestry-explorer-design-words.md`
**Verdict:** CHANGES_REQUESTED (round 1, 2026-12-20). Five blocking findings: two bugs the suites don't reach, the ADR's layout, the guide's look for the cards, rows and tags, and the count's hint. Twelve non-blocking findings.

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
