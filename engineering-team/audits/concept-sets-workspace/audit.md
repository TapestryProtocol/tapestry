# Build Audit: A concept's sets workspace in the Explorer: see its elements in their sets, and rearrange them

**Book:** `engineering-team/audits/concept-sets-workspace/book.md`
**Date:** 2026-12-22
**Branch / commit range:** The book is 18 PRs into `staging`, each a plain merge commit. Each PR's diff is `git diff <merge>^1 <merge>`:

| PR | Merge | Merged (UTC) | What |
|---|---|---|---|
| TapestryProtocol/tapestry#521 | `30dd7bea9` | 2026-12-20 07:40 | The Loom spec and the breakdown into seven stories |
| #522 | `4ca7e2490` | 2026-12-20 19:25 | Story 1's story and ADR 0001 |
| #526 | `feea41d8f` | 2026-12-20 20:16 | Story 1's code |
| #529 | `e6c7fc49e` | 2026-12-20 21:34 | Story 2's story and ADR 0002 |
| #534 | `7faea2297` | 2026-12-21 00:03 | Story 2's code |
| #537 | `d8e00a18d` | 2026-12-21 00:23 | Records: word timed on `staging` |
| #541 | `05252d941` | 2026-12-21 01:58 | The design addition (Loom A12.16.c) |
| #543 | `4f7892928` | 2026-12-21 02:13 | A ledger row on the phase 2 drawings |
| #544 | `0c9aee398` | 2026-12-21 03:32 | Story 3's story and ADR 0003 |
| #563 | `881040b4e` | 2026-12-21 21:42 | Story 3's code |
| #566 | `859ac20c7` | 2026-12-21 22:43 | Records |
| #568 | `3a0772b46` | 2026-12-22 02:47 | Story 4's story and ADR 0004 |
| #580 | `3a3e6c303` | 2026-12-22 06:56 | Story 4's code |
| #586 | `33eb147b3` | 2026-12-22 15:10 | Records |
| #593 | `447573322` | 2026-12-22 19:22 | Story 5's story and ADR 0005 |
| #597 | `e5c400ff3` | 2026-12-22 21:57 | Story 5's code |
| #598 | `8e43ad3f5` | 2026-12-22 22:34 | Records |
| #603 | `96eeb1181` | 2026-12-23 02:33 | Story 6: a bug found at this close, story to review |

Together: 103 files, 24,279 lines added, 354 removed. **On `main`:** story 1 since #530, story 2 and the design addition since #542, story 3 since #569, and story 4's ADR since #578. **On `staging` only:** stories 4, 5 and 6 (#580, #586, #593, #597, #598, #603).
**Provenance:** Acceptance-frame. The frame is the "Done when" of Loom epic A12.16's spec (`docs/loom/A12.16.md`), which David confirmed by merging #521. The approved design is `docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md`.
**Confidence:** high in the record. The frame is the owner's own, stories 1 to 5 went through all five phases with the owner at each gate, story 6 through the shorter path of a bug, and every build PR's checks were green at its merge. All eight frame bullets are met. The seventh was met last: this close found set names printing over each other, the owner chose to fix that first, and story 6 did (§ 4 row 7). This book made no change from the workspace on a deployed instance (§ 4 row 11).

> The as-built record: what the sets workspace *is* now. It proposes nothing; `prd-seed.md` does that.

## 1. What shipped

- **A take-out can be tried first.** `remove-from-concept` takes `dryRun`. It answers every link the take-out would remove and every concept the node would leave or stay in, refuses exactly as the real call does, and writes nothing. *Story 1.*
- **Each membership says why it is locked.** `list-elements` with `sets` gives each membership `removeRefused` and `moveRefused`, and once for the concept `addRefused`. Each is the first refusal the matching operation would give, or null. The reasons follow the firmware safety switch. *Story 2.*
- **A concept's Sets tab opens on Tree.** The concept's sets stand on the left as the graph nests them, and the elements of the selected sets on the right, each with a tag for every set that holds it directly. Selecting several sets lists the elements they share. The view and the selection are in the address. The earlier table is one click away as Table. *Story 3.*
- **The owner and the admins rearrange elements by chooser:** "Add to a set…", "Move into a set…" or "Move out of {set}…", a × on a tag, and "New set". A take-out that would take out more than its one link shows a card first, listing what it leaves. A locked membership has no × and says why. *Story 4.*
- **And by dragging.** A drop on a set adds the element there. A drop with ⌥ held (Alt off a Mac) moves it out of the one selected set. A line at the top of the tree says what a drop would do, and sets that can't take it are muted. *Story 5.*
- **Long set names stay readable.** A tag is as wide as its set's name and goes to the next line when it doesn't fit. A name wider than the row wraps inside its tag. The row's buttons and "Preview" stay together at its right end. *Story 6.*

## 2. Epics & stories rolled up

### Epic: `concept-sets-workspace`

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 remove-from-concept-dry-run (A12.16.a) | `dryRun`, and a write path that can roll back any write's answer | Done | `reviews/concept-sets-workspace/1-remove-from-concept-dry-run.md`: rounds 1 and 2 PASS |
| #2 list-elements-lock-reasons (A12.16.b) | `removeRefused`, `moveRefused`, `addRefused` | Done | `reviews/concept-sets-workspace/2-list-elements-lock-reasons.md`: rounds 1 and 2 PASS |
| — (A12.16.c, product team) | The design guide's subsection, decisions 59 to 71, words CH400 to CH453, one drawing | Approved by the owner, merged in #541 | none: a design addition |
| #3 sets-workspace-for-looking (A12.16.d) | The tree, the selection and the list | Done | `reviews/concept-sets-workspace/3-sets-workspace-for-looking.md`: nine rounds. 1, 2, 3, 5 and 6 CHANGES_REQUESTED; 4, 7, 8 and 9 PASS |
| #4 sets-workspace-changes (A12.16.e, with A12.16.g) | The changes by chooser, the locks, the firmware lock line | Done | `reviews/concept-sets-workspace/4-sets-workspace-changes.md`: rounds 1 to 3 CHANGES_REQUESTED, round 4 PASS |
| #5 sets-workspace-drag-and-drop (A12.16.f) | Drag and drop | Done | `reviews/concept-sets-workspace/5-sets-workspace-drag-and-drop.md`: round 1 CHANGES_REQUESTED, round 2 PASS |
| #6 set-tags-hold-long-names (no Loom task) | Set tags and the row's buttons hold a set name of any length | Done | `reviews/concept-sets-workspace/6-set-tags-hold-long-names.md`: rounds 1 and 2 CHANGES_REQUESTED, round 3 PASS |

On Loom, A12.16 and its tasks a to f are done, each "verified, weakly": no teammate other than the owner approved the PRs. The owner retired A12.16.g, whose work is in story 4. Story 6 has no Loom record.

## 3. As-built inventory

Derived from the 18 PRs' diffs.

- **User-facing:**
  - **Page:** the Sets tab of `/explorer/concept/<key>/sets` opens on Tree. `?view=table` opens Table, and `?select=<key>.<key>` holds the selection (`src/lib/explorerAddress.js`).
  - **Explorer files, new:** `SetsTab.jsx`, `SetsWorkspace.jsx`, `SetOutline.jsx`, `SetsList.jsx`, `SetTag.jsx`, `useWorkspaceReads.js` (story 3); `AddToSetChooser.jsx`, `MoveOutChooser.jsx`, `TakeOutCard.jsx`, `useTagHint.js`, `useWorkspaceChange.js` (story 4); `SetDropTree.jsx`, `useSetDrag.js` (story 5). Story 6 added none.
  - **Explorer files, changed:** `explorerRoutes.jsx`, `explorer.css`, `NewSetForm.jsx`, and `ChangeForm.jsx`, which ten forms share and which gained `held`.
  - **The rules** are pure functions in `src/lib/explorerSetsWorkspace.js` (new), with their words in `src/lib/explorerWords.js` and an entry in `ui/vite.config.js`.
  - **Operations, inputs and answers:** `remove-from-concept` gains `dryRun` and answers `sections`. `list-elements` gains the three reasons. `list-set-links` gains `supersetOf`. `move-element`'s `leaves-concept` and `joins-concept`, and every `properties-set` refusal, name the concept as `other`. No operation was added, and no route.
  - **Agents' docs:** `clients/cli/skill/SKILL.md` and `docs/GRAPH_OPERATIONS_CATALOG.md`.
- **Domain:** no concept definition changed, and no firmware reinstall is needed (each ADR's Consequences). The lock reasons are worked out when read, by `src/operations/catalog/graph/_locks.js` (new), and stored nowhere.
- **Data & contracts:** no event kind, stored shape or setting changed. The write path (`src/operations/write.js`) gains `RolledBack`: a write that runs, answers, and is rolled back with no change entry.
- **Design:** the Explorer guide's subsection "A concept's sets workspace (A12.16)", decisions 59 to 71, words CH400 to CH453, and the drawing `SetsWorkspace.dc.html`.
- **Tests:** 12 new files with 164 cases and one new helper, `test/helpers/explorerDrag.js`. Nine existing files under `test/` changed.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Frame 2: the reads agree "both read with `pov: 'everyone'`" | A third read, `list-set-links`, is read without a point of view, since it reports structure and takes none. It gained `supersetOf` | interpretation | ADR 0003's two departures, ratified at its gate | None | — |
| 2 | Frame 3: "add, take out and move an element, and make a set, by chooser and menu and by drag" | Choosers and a ×, with no row menu. A drag adds or moves. It doesn't take out, make a set, carry several elements, move a set or work by touch | interpretation | Design decision 59 (the owner's pick); story 5's Out of scope | Every change has a chooser or a control. On a touch screen that is the only way | — |
| 3 | Frame 3: changes go through four existing operations "only" | They do. Two of the four answer more than before (`dryRun` and `sections`, and `other` in refusals), and so do every operation's `properties-set` refusals | added-beyond-scope | ADR 0004's departure 1 and Amendment 1; without them the page couldn't name what a take-out leaves, or the concept in a refusal | Agents see the new fields too | — |
| 4 | Frame 3: each change "saves the way every Explorer change saves" | That, and more: one change at a time across the whole workspace. Every change control and "New set" is held until the read-back is in | intentional-change | ADR 0004's departures 2 and 3 | A reader waits for each change to be read back before the next. On a large concept that is as long as its reads take | — |
| 5 | Frame 5: "A membership the operations always refuse shows no control" | More reasons than the three planned, `last-concept` among them: the × is missing wherever taking the element out would leave it in no concept. On `staging`, with safety on, none of the 1,668 memberships had a × | constraint-discovered | ADR 0002's departures and Amendment 1; story 4's review, "On staging" | On a concept whose elements are only in its sets, the way out of a set is a move, not a × | — |
| 6 | Frame 5, for adds | "Add to a set…" shows for an element that `add-to-concept` refuses by itself (`tag-node`, `made-elsewhere`) | constraint-discovered | Story 4's review, round 1, non-blocking 11 | Rare. The reader gets the refusal's panel | Row `2026-12-21-sets-add-offered-for-refused-elements` |
| 7 | Frame 7: word's workspace "loads in full and stays usable" | It loads in full and stays quick (§ 5). At this close it wasn't usable throughout: a set name too long for its tag wrapped out of the tag's 28 px box. That hit 769 of word's 2,959 rows, 205 of memory fact's 1,082 and 36 of physics glossary entry's 55. On 711, 168 and 7 of them, names printed over each other. **Fixed by story 6** before the close, with a rule the guide lacked | constraint-discovered | Found at this close, on david.tapestry.ninja. The guide fixes the box at 28 px and has no rule for a long name. The owner chose to fix it first, and settled the rule at story 6's gate | Rows with long set names are a little taller. The fault is still on `main` until the next promotion | Row `2026-12-22-sets-guide-long-names`, for the guide |
| 8 | Frame 8: "All seven stories … Done" | Six done. The seventh, A12.16.g, was folded into story 4 at that story's gate, and retired on Loom | intentional-change | The owner, 2026-12-21 | None: the lock line shipped | — |
| 9 | Design: each card keeps the window's height | While the form of a new set is open, the tree card grows to hold it and the page scrolls | intentional-change | ADR 0004 Amendment 2, the owner's pick at review round 2 | The form shows whole | Row `2026-12-21-sets-guide-forming-card-exception` |
| 10 | Design: a row drags "by any part that is not a control" | The name drags the row too, though it is a link. The guide also left five drag cases open, which the owner settled at story 5's gates | intentional-change | ADR 0005's departure 1 and Amendment 1 | The likeliest thing to grab works | Rows `2026-12-22-sets-guide-drag-lines`, `2026-12-22-sets-drag-design-points` |
| 11 | Frames 3 to 5, as seen working | Every change was made on a scratch stack, by script and by the owner's hand in Chrome and Safari. On deployed instances this book only looked at the page. It used no drop, × or chooser there | deferred | Stories 4 and 5's reviews, "On staging"; the owner's limit on `staging`'s shared graph | The first real change is still to come | § 6 |
| 12 | Story 5: drag and drop works in the reader's browser | Checked by hand in Chrome and Safari on a Mac. Not checked: Safari's scrolling at the tree's edge by hand (simulated only), Firefox, Windows, Linux. In Chrome under Wayland a drag only adds | deferred | ADR 0005 Consequences; story 5's review, "Still open" | Each move has its chooser | § 6 |
| 13 | Design: a missing name reads "no name of its own" | It does, except where a take-out leaves other sets too: its card and toast then give the key of any with no name | interpretation | ADR 0005 Amendment 1 | Rare: firmware has no such set | — |

**Undocumented work:** none. Every file in the 18 diffs traces to a story, an ADR decision or amendment, the design addition or a review round. The bookkeeping that follows from them: `test/registry.js`, the catalog's rows, the test plans and the ledger rows.

## 5. Quality state at close

- **Test gate at close:** `npm test` was not run. On this Mac it writes to the live agent-memory instance (ledger row `2026-11-14-harness-points-tests-at-agent-memory`). In its place:
  - **The full gate is CI's.** All seven checks passed on each build PR's merged head: #526, #534, #563, #580, #597 and #603 (run 51226863060).
  - **The close's own tree:** `20261223T024146Z-74648-b8c9 [concept-sets-workspace-book-close] started 2026-12-23T02:41:46.330Z on 6590d103+dirty — PASS, exit 0, 332 passed, 0 failed, 0 skipped, 17/17 suites`. It was a scoped gate, not the full one: the five suites that read the ledger, the audits and the epics (harness-lint, harness-stats, ledger-row-ids, rollup-scanners, session-start), and the book's 12 new suites. It ran after the book's flip and the epic's Done, through the safe wrapper, with curl and docker stubbed, every endpoint dead and HOME an empty folder. This line came after it, so harness-lint and the same five suites ran once more on the final text and passed.
- **Deploys:** each build PR's "Deploy to Staging" run succeeded. The last, story 6's, was run 51229155720, 2 min 26 s. `staging` served the build that was reviewed.
- **Word at full size, looked at for this close** on david.tapestry.ninja, which serves story 4's build. Chrome, signed in as the owner, reading only:
  - It loads in full: 2,959 elements in 15 pages, and 274 sets. The frame's figures were 2,929 and 269.
  - The full count showed 11.8 s and 12.5 s after the page opened, in two loads. The pages come one after another, about 0.75 s each, the first by 1.3 s. Until the last is in, the page shows skeleton rows and "{m} elements read so far". Story 3 set no target for this (its open question 3).
  - Once loaded, a filter answered in 17 ms and a selection in 24 ms, with no new read. The long list scrolled to its end with no new read.
  - Set names printed over each other there (§ 4 row 7). With the first version of story 6's rules set as a style for the visit, no name left its tag on any of the 2,959 rows.
- **Story 6 on `staging`,** reading only, in Chrome, on word (528 elements there) and json data type, at 1440, 1024 and 800 px: no name out of its tag, no two names crossing, and "Preview" at the right end of every row. The rows' buttons stood in place on json data type, the only one of the two that has them. No set name there was long enough to wrap inside its tag, so that part of the fix has been seen only on made-up names and in the trial above.
- **Production:** stories 1 to 3. Stories 4, 5 and 6 wait for the owner's promotion. Until then the overlapping names show there.
- **Epic close-out (step 9), done in part.** `concept-sets-workspace` is flipped Done, as lint L2 requires of a Closed book. **Its folders stay outside `done/`:** 22 test files, 14 ledger files and two files under `docs/` point into them. Disposition: § 7 F6.
- **Known open issues,** both on `main` and `staging`, and both found while story 6 was checked: the list's title doesn't break a set name with no space in it (row `2026-12-22-sets-title-unbroken-name`), and a list of more than 200 elements draws every row once the window narrows below 1024 px (row `2026-12-22-sets-narrowed-list-draws-all`). Every story's last review round passed.
- **Debt the ADRs logged:**
  - The take-out's order of checks lives in two places, `remove-from-concept.js` and `_locks.js`. Tests compare them on every code (ADR 0002).
  - Two styles of dry run: read only, and rolled back (ADR 0001).
  - Two copies of the hint's placement rule: row `2026-12-21-sets-hint-placement-two-copies` (ADR 0004).
  - The Safari branch in `altHeld` works around a WebKit bug, which its comment names (ADR 0005).
  - A graph whose sets nest in stacked diamonds repeats each shared subtree, so a fully open outline can grow fast. It stops at a cap (ADR 0003).

## 6. Carry-forward register

- [x] Fix the overlapping set names: row `2026-12-22-sets-long-tag-names-overlap` (§ 4 #7). *Done in story 6, TapestryProtocol/tapestry#603.*
- [ ] Look at story 6 once more on david.tapestry.ninja when it has the build: word, memory fact and physics glossary entry at full size, reading only; and once in Safari.
- [ ] Promote stories 4, 5 and 6 (#580, #586, #593, #597, #598, #603) to `main`, at the owner's word.
- [ ] Make a first real change from the workspace on a deployed instance: an add, a take-out, a move and a drag (§ 4 #11).
- [ ] Safari's scrolling at the tree's edge, held by hand; and a drag in Firefox, on Windows and on Linux, if any reader uses them (§ 4 #12).
- [ ] Decide whether 12 s for word at full size needs work (§ 5; story 3's open question 3).
- [ ] The design guide's lines, for the product team: rows `2026-12-21-sets-guide-forming-card-exception`, `2026-12-22-sets-guide-drag-lines`, `2026-12-22-sets-guide-long-names` (§ 4 #7, #9, #10).
- [ ] The list's title with a set name that has no space: row `2026-12-22-sets-title-unbroken-name`.
- [ ] The long list that draws every row after the window narrows: row `2026-12-22-sets-narrowed-list-draws-all`. Word is the concept most likely to feel it.
- [ ] The drag's three design points, for the product team: row `2026-12-22-sets-drag-design-points` (§ 4 #10).
- [ ] "Add to a set…" for an element that can't be added: row `2026-12-21-sets-add-offered-for-refused-elements` (§ 4 #6).
- [ ] The phase 2 drawings that aren't on the design canvas: row `2026-12-21-phase2-drawings-off-published-canvas`.
- [ ] Merge the two copies of the hint's placement: row `2026-12-21-sets-hint-placement-two-copies`.
- [ ] Pin what WC16 misses: row `2026-12-21-sets-wc16-add-keeps-change-unpinned`.
- [ ] ADR 0004 Amendment 2's wording: row `2026-12-21-sets-adr-0004-amendment-2-wording`.
- [ ] Not picked, for the product team: the design's non-goals, among them several elements at once, Undo, shortened set names and grouping by facet (`docs/loom/A12.16.md`, "Not in this epic").

## 7. Process findings (harness)

`scripts/harness-stats.sh` at retro time:
- This book had 71 phase commits.
- Its six review files had 22 rounds in all: 2, 2, 9, 4, 2 and 3. Eleven were CHANGES_REQUESTED, and every story's last round passed.
- Across the harness: 532 reviews decided, a 1% final kick-back rate, a re-review churn of 4 stories; 108 books closed before this one.

| # | Finding | Source | Terminal state |
|---|---|---|---|
| F1 | The page had 15 review rounds with browser checks, and none records a set name longer than its tag. The first look at real names, at this close, found tags printing over each other. No harness document asks what a page does with a long name. Story 6 then showed that one long name isn't enough: its first two rounds each found a fault that the kinds of name tried before had missed | This close, § 4 row 7; story 6's review, rounds 1 and 2 | New OPEN.md row `2026-12-22-long-names-left-out-of-checks` (meta). Ports to Direction mode: yes |
| F2 | Story 3 first passed at round 4, then ran five more rounds. Rounds 5 and 6 asked for changes, each for a regression the fix round before it made | Story 3's review, rounds 4 to 9 | Recurrence note on OPEN.md row `2026-12-22-pass-rounds-have-no-stop` (meta), added at this close |
| F3 | Nothing in the harness says a new class-thread walk joins the loops sweep, so story 2 met it at the Implementer's gate | Story 2's review, friction 1 | OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness` (meta), opened by this book's story 2 |
| F4 | The page suites' renderer runs a parent's effects before its child's, the reverse of React, and finds the focused node by its place among its siblings | Story 4's review, rounds 1, 3 and 4; story 3's, round 8 | OPEN.md row `2026-12-22-jsxrender-runs-parent-effects-first` (meta), opened by story 4, with a note on focus added at this close |
| F5 | `scratch-stack.sh down` left the scratch Redis's volume again | Story 5's scratch stack | Recurrence note on OPEN.md row `2026-11-13-scratch-stack-indexes-and-volume` (meta), added at this close |
| F6 | The epic's folders can't move to `done/` without leaving open rows, the Loom spec and suite headers pointing at nothing, so step 9 is done in part again | This close, § 5 | Recurrence note on OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths` (meta), added at this close |
| F7 | No tool here makes a real macOS drag, and Playwright here has only Chromium, so Safari's behaviour was simulated. ADR 0005 planned a hand check by the owner instead, before review | Story 3's review, rounds 6 and 7; ADR 0005 Consequences | Declined as a harness change: the plan worked. The owner's drags in Chrome and Safari passed, and showed that an add in place of a move reads as a fault (row `2026-12-22-sets-drag-design-points`) |
| F8 | This Mac's limits: `npm test` can't run, a worktree lacks `clients/mcp/node_modules`, and builds borrow another worktree's `ui/node_modules` | Stories 1 to 3's reviews, friction | Declined: local limits, already under the open row `2026-11-14-harness-points-tests-at-agent-memory` and in this Mac's notes |
| F9 | Two build PRs failed CI first: #534 on its own suite's harness timeout, and #580 on a flake of another suite's, CF18 | The PRs' runs; row `2026-12-20-lock-reasons-ci-harness-timeout` (DONE) | Declined: OPERATIONS § 15's no-rerun rule held, and each cause was fixed before the merge |
