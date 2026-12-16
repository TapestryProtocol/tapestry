# Review: Story 18 — A concept's properties: add, change and remove one

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff nousclawds4/staging...A12.9-a-concepts-properties` at `457d2c269` (story, design, ADR and failing tests up to `d01fc25f4`, staging merged in `6112240dc`, renumber `a54c11255`, implementation `5e6a6454f`, test-side fixes `457d2c269`). The merge base is `f56f01af4`. `nousclawds4/staging` is now `230634e8b`: it has moved on by the sets story (PR #489) and `create-element`'s `tolerate` (PR #490), which this branch does not hold.
**Story:** `engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md` (its Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0018-a-concepts-properties.md` (Accepted; owner decisions 1 to 6)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.test-plan.md` (with "Changed during implementation")
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, subsection "A concept's properties, and where a property's values come from" (decisions 25 to 29); words file section 4.9 (CH160 to CH194, with CH7, CH51, CH109 and the shared strings); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html`, read as CSS and markup.
**Verdict:** CHANGES_REQUESTED — one blocking finding, which is about merging into today's staging, not about the story's own build. Everything the story itself asks for checks out.

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree of `457d2c269` (`/tmp/claude-1000/s/600391402919/scratchpad/review18`), with `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty" in the run records). Stack-free settings throughout: `BRAINSTORM_BASE_URL=http://127.0.0.1:9 CONCEPT_GRAPH_URL=http://127.0.0.1:9`.

- [x] **Every `test/tapestry-explorer-*.test.js`, one by one, by exit code:** 66 suites, 66 exited 0; 813 passed, 0 failed. Among them `tapestry-explorer-properties` 27/0, `tapestry-explorer-properties-lib` 12/0, `tapestry-explorer-change-lib` 45/0 (CW8 included), `tapestry-explorer-wiring` 11/0, `tapestry-explorer-delete-node` 15/0 (DN12 included).
- [x] **The operation suites, one by one** (all exit 0):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/remove-property-dry-run.test.js` (RD1 to RD12, RN1 to RN4) | 16 | 0 |
  | `test/operations/graph/add-property.test.js` | 22 | 0 |
  | `test/operations/graph/update-property.test.js` | 14 | 0 |
  | `test/operations/graph/remove-property.test.js` | 11 | 0 |
  | `test/operations/graph/list-properties.test.js` | 18 | 0 |
  | `test/operations/graph/describe-properties.test.js` | 7 | 0 |
  | `test/operations/graph/properties-agent-through-cli.test.js` | 1 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 |
  | `test/operations/graph/declare-shared.test.js` | 14 | 0 |

- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **`npm test`, the full gate, stack-free**, `GATE_LABEL=review18-branch`. `npm run gate:status -- --label review18-branch`:
  `20261215T234616Z-637694-ceda [review18-branch] started 2026-12-15T23:46:16.375Z on 457d2c26+dirty — FAIL, exit 1, 12736 passed, 293 failed, 542 skipped, 717/717 suites; failed: …` (45 suites).
  From the run record: all 66 `tapestry-explorer-*` suites PASS (813 passed, 0 failed), and so do the new `operations/graph/remove-property-dry-run` (16/0) and every suite the diff touches. The 45 failing suites are the same machine-bound list story 15's review recorded (the export and `nostr-*` suites, the goal and brain live suites, `open-ranking-*`, `tagging-edges-*`, `task-queue-*`, `firmware-from-list`, `list-node-links`, `check-brain*`, `container-apt-refresh`, and so on). None names a file this diff changes.
  **Staging, same settings**, `GATE_LABEL=review18-staging`, worktree of `nousclawds4/staging` at `230634e8b`: `20261215T235552Z-1003286-4f24 [review18-staging] started 2026-12-15T23:55:52.352Z on 230634e8+dirty — FAIL, exit 1, 12731 passed, 293 failed, 542 skipped, 717/717 suites; failed: …`. **The same 45 suites, name for name**: none fails on the branch alone or on staging alone. So every failure of the branch run is the machine's, not the branch's.
- [ ] `npm run test:playwright`: not run. The test plan adds no Playwright spec; the page suite reaches every state through its fake graph. The browser check below stands in for the looks.
- [x] **UI build:** `cd ui && npx vite build --outDir <scratch dir>`: built, only the existing chunk-size warning.
- [x] **Read-only browser check on brain-fresh** (`http://127.0.0.1:32869`), deploy and check wrapped in `flock …/brain-fresh.lock`. The branch's `src/` (`git archive`) and the scratch `dist/` were copied into the container and `brainstorm` restarted; that is code only, no graph write. Script: `/tmp/claude-1000/s/600391402919/scratchpad/review18-browser/check.cjs`, written for this review, modelled on the Implementer's `smoke18/run.cjs`. Every GET went to the container's loopback by `docker exec curl -X GET`. **cat's** list and facts were served from a canned tree: breed; microchip, another author's node; name, a marked field; owner, a group with phone and email; toys, a list of integers. dog was read for real; it is firmware's on brain-fresh. **Every non-GET (21 POSTs) was answered by the script and none was forwarded.** brain-tapestry was not touched. Findings are under "Browser" below.

## Spec adherence
- [x] Every acceptance criterion has a passing test: the test plan's coverage map (AC1 9 tests, AC2 5, AC3 7, AC4 3, AC5 12, AC6 5, AC7 9, AC8 6), all passing.
- [x] No criterion is silently dropped. AC8's "at 760 px nothing scrolls sideways" holds for the page (0 px). The table inside its card scrolls 147 px, as the Phase 1 table already did before this story (pending owner, point 2 below).
- [x] No behaviour beyond the story. The two new reads (`describe-concept`, `describe-properties`) are ADR Decision 4. `node` on two refusals is Decision 3. Neither changes an existing answer's fields.
- [x] **The four test-side fixes** (`457d2c269`) are each a correction, not a weakening. The toast's controls are now read in tree order. PP14's pieces are searched onward from the one before. CH193 is compared through `plain()`. S4 now lists `add-property` and `remove-property`. The implementation commit `5e6a6454f` touches no test.

## ADR adherence
- [x] Files match the ADR's implementation notes one for one: the server files, `explorerChange.js` (the nine functions plus `oneForm`, and `answerOf`'s `node`), `explorerWords.js`, the six page files and the three shared ones (`ExplorerTable`, `ChangeForm`, `Toast`).
- [x] **The dry run (Decisions 1 and 2):**
  - No `S.lockNode` (`remove-property.js:107`).
  - `commit` skips every write: `wholeNodeOf`, `NODE_DELETE`, `makeNode`/`edge`, `writeCopies`, `addTags`, `TAG_DELETE` and `alignPropertiesSet` are each behind `!dryRun` (`_properties.js:853–925`). `writeCore` only queues rows.
  - Step 11 judges only `rewritten` and the core nodes in memory (`_properties.js:938`). Step 12 runs as always.
  - It returns `changes: []` and `propertiesSet: null` before the entry is built (`_properties.js:995`).
  - With no dryRun, the code path is the old one, with the tail moved into `answerOf()`, which gives the same fields.
  - RD3 and RD4 hold this from the transaction log.
- [x] **The refusals carry `node`** (Decision 3): `_properties.js:791–792` and `:804–805`. `Refusal` keeps only `{ tapestryKey, name, author }` (`refusal.js:44–48`), and `REFUSAL_SCHEMA.node` is in `openapi.js:33–37`. Messages, codes and statuses are unchanged.
- [x] No new dependency. `explorerChange.js` still has no `require` (PL1).
- [x] Owner decisions:
  - (1) an admin's dry run, then the held delete under CH50's title with CH47: PP22, RD9, and seen in the browser;
  - (2) Save with nothing changed sends nothing and toasts CH181: PP12, and in the browser no POST went;
  - (3) the spacing is scoped to the property forms: PP27, and the shared `.explorer-radio` and `.explorer-change-form` are unchanged;
  - (4) Preview is the last column: PP5;
  - (6) one card at a time: PP23, and in the browser only one `.explorer-row-card` stood at a time.
- [x] **The radio rule the Implementer moved** (`explorer.css:2619–2634`, ahead of the shared `.explorer .explorer-radio` at `:2635`).
  - It still wins. `.explorer .explorer-property-form .explorer-radio` and `.explorer .explorer-row-card-box .explorer-radio` are specificity (0,3,0), and their `input` rules (0,3,1), against the shared (0,2,0). Order does not decide it.
  - Nothing else moved: the `explorer.css` diff is additions only.
  - The reason given holds. DN12's regex (`delete-node.test.js:1211`) counts `rgb(` after `.explorer-delete-control` as a raw colour, though `rgb(var(--brand-primary))` is a token.

## Concept-graph integrity
- [x] Handles: no handle is written in code. The assistant key is read at runtime: describe-properties' `author.as` comes from the server's runtime key.
- [x] No hardcoded SBA pubkey. A search of the diff's added lines for `82b75e47` and any 64-hex literal found none outside tests.
- [x] Firmware reinstall: not needed. No concept definition changes (ADR Consequences).
- [x] Orientation: the ADR records `/summaries`, then `/neighbors` and `/node` on brain-fresh.

## Things tests can't catch
- [x] No secrets, no `console.log`, no `debugger`, no TODO in the added source.
- [x] No commented-out code.
- [~] **Races:** see non-blocking 2. A change's answer that lands after its card was replaced closes the newer card.
- [x] **Security:** `dryRun` is schema-checked as a boolean (RD8: `"yes"` is refused `invalid-input`). The page sends only the inputs the ADR names: the 21 recorded POSTs held exactly the keys of Decisions 7 to 9.
- [x] **Readers without rights:**
  - `useProperties` reads the facts only when `canChange('owner-and-admins', role)`, and `propertiesWriter` answers `none` otherwise (PP3).
  - The Explorer's gate opens only for the owner and an admin (`ExplorerPage.jsx`, `OPEN`).
  - In the browser, `customer` and `guest` got no Properties table at all: 0 describe reads, 0 writes.
- [x] **The renumber** (`a54c11255`) touched only this story's files and references. Relationships' story 8, ADR 0008, CW7, `ADR8`, and the `#8` comments in `explorerChange.js:44`, `:623`, `explorerWords.js:479`, `registry.js:592`, `wiring.test.js:83`, `:169` and `ChangeForm.jsx:25` are untouched. No `8-a-concepts-properties` or `0008-a-concepts-properties` path is left anywhere. Story 16 (not yet built) names this story as "story 18" at each of its eight references.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence
- [x] **Words verbatim.** CH160 to CH194, CH7, CH51 and CH109 in `explorerWords.js` equal the words file's rows, compared by hand and by CW8. CH194's `{place}` words come from FILLS, not retyped. In the browser, every string seen matched its row, bold included.
- [x] **Looks against the drawing's own CSS** (lines 13 to 77):
  - `.explorer-properties-note` is `.pp-note`;
  - `.explorer-property-text`, `-stack`, `-cap`, `-controls` and `-under` are `.pp-txt`, `.pp-stack`, `.pp-cap`, `.pp-ctls` and `.pp-under`;
  - `.explorer-row-card > td` is `.pp-cardrow td`;
  - the box's max width and the confirm card's 12 px gap match `.pp-box` and the state-9 inline `gap: var(--space-3)`;
  - `.explorer-change-radios-wrap` and the scoped radio rules are `.pp-radios`, `.pp-radio` and `.pp-radio input`;
  - the column widths (20/16/10/16/18/20, and Phase 1's under 1024 px) are the guide's decision 25 and the drawing's line 252.

  One case the drawing does not draw is off by 8 px (non-blocking 1).

## Browser (brain-fresh, read-only; Light 1280, Dark 1280, Light 760)

- **dog** (firmware's, real reads): one line, CH162, and no control. The only buttons are the sorts and Preview.
- **cat, a writer's table:**
  - "Add a property" is at the head's right end. CH164 reads "9a410c3d… made the property node microchip, so the row of microchip has no controls."
  - The headings are the five, a blank sixth, then Preview last.
  - breed, email, owner, phone and toys have Change and Delete. name (marked) has Change alone. cat (primary) shows "primary property". microchip has nothing.
  - Page side scroll: 0 at every width.
- **Add form:**
  - Focus lands in Name. The button reads "Add a property to cat", disabled.
  - The legends are CH168, CH170 and CH171 (cat has a group).
  - `name-in-use` under owner reads CH194 with "under owner", under Name, with `aria-invalid="true"`, focus on Name, "coat" kept, and no alert panel.
  - Cancel returns focus to "Add a property".
- **Change card:**
  - Focus is on the chosen radio. toys opens with list, then whole number for its items, and No.
  - Save with nothing changed sent nothing and toasted CH181, with focus back on "Change breed".
  - A real change toasted CH180, then CH187 ("2 elements…"), then CH188 linking to `…/elements?choice=fails`, then "See the change", then Close. The toast's role is `status`.
  - owner's card shows "group (object)" as text with CH178 and no type radios. name's card shows CH179.
- **Confirm card:**
  - Its order is CH55 (focused), CH56, two CH182 rows, CH183's one form, CH58, "Delete owner", "Keep owner".
  - The held delete reads "owner is not deleted" with CH47. Esc closes it and focus returns to "Delete owner…" with a 2 px outline.
  - A dry run refused `marked-field` with `node.name` "name" reads CH192 naming **name**, under owner's title.
- **not-own-node** reads "The property breed is unchanged", then CH51 naming microchip and `9a410c3d…`. The operation's own message never appears on the page.

## Findings

### Blocking

1. **Merging today's staging collides on words id CH160, with no conflict marker, and on CW8 and `ExplorerTable`'s `rowAfter`.**
   - **The words id.** The sets story (PR #489, now in `nousclawds4/staging` at `230634e8b`) took CH159 and CH160 for its toasts, in `0f2bb13a2`. That was two hours after this story's design (`40d919905`) set CH160 to CH199 aside, on this branch only.
     - Staging: `src/lib/explorerWords.js:544` `CH160: "Nothing changed. {name} no longer sat in {parent}."`, and the words file at line 758.
     - This branch: `src/lib/explorerWords.js:544` `CH160: ["Change {property}","Change {property}, a property of {concept}"]`, and the words file at line 687.
   - **What the merge does with it.** `git merge-tree --write-tree HEAD nousclawds4/staging` auto-merges `explorerWords.js` and the words file with **no conflict**. The result has two `CH160:` keys (merged lines 544 and 575) and two `| CH160 |` rows (687 and 822).
     - JavaScript keeps the later key, so the sets story's "already-unlinked" toast would get the properties array.
     - Each story's words test would then hold the other's string.
   - **The test name.** Both branches name a test CW8 (`tapestry-explorer-change-lib.test.js`, a textual conflict).
   - **The table's prop.** Sets added its own `rowAfter` to `ExplorerTable.jsx` with a different contract. Its `rowAfter(row, colSpan)` returns the whole `<tr>`, beside a new `rowEnd`. This story's `rowAfter(row)` returns a cell's content, which the table wraps.
   - **The other conflicts.** `Toast.jsx` (sets' `action` beside this story's `more`), `explorer.css` and `tapestry-explorer-wiring.test.js` conflict too.
   - **What breaks.** The branch cannot merge as-is. The id collision would land silently in a hand-resolved merge unless the words tests are run after it.
   - **Asked change:**
     - Merge `nousclawds4/staging` into the branch.
     - Give "Change {property}" an id that is free on staging, in the words file, `explorerWords.js`, the guide, the ADR, the test plan, CW8 and the code. CH195, unused inside this story's own CH160 to CH199 range, is the smallest move. The ids are the owner-approved words file's, so the owner should OK the move (it changes an id, not a string).
     - Rename this story's CW8 to the next free CW number.
     - Reconcile the two `rowAfter` contracts into one that both PropertiesTable and the sets table use.
     - Re-run the explorer suites, the operation suites above, the full gate and a browser pass of states 1 to 13.

### Non-blocking

1. **`ui/src/pages/explorer/explorer.css:3107`**: in a table where any row has a description, the field names of rows with controls stand 8 px right of the heading and of rows without controls.
   - **Why.** `.explorer-property-text`'s `padding: 10px var(--space-2) 0` adds the drawing's 8 px on top of `.explorer-table-described tbody th`'s own 8 px control padding. The drawing's plain `.t th` has 16 px, which is why it aligns there.
   - **Measured at 1280 px.** "Field name" and microchip's name start at x = 77; breed, cat, email, name, owner, phone and toys at x = 85.
   - **Why it is not blocking.** The drawing draws no described table, so this case is undrawn. The Table card's rule 7 ("Name" stands over the names) is off by 8 px.
   - **Optional fix.** Drop the text's side padding when the table is `.explorer-table-described`.
2. **`ui/src/pages/explorer/PropertiesTable.jsx:130`, with `ChangePropertyCard.jsx:48`, `NewPropertyForm.jsx:56` and `ConfirmPropertyDelete.jsx:62`**: the table's row controls stay live while a change is out.
   - If the reader opens another card, the first one unmounts. Its answer still calls `onDone`, so `finish` shows the (correct) toast, closes the newly opened card and moves focus to the first one's control.
   - Nothing is written wrongly, but what the reader just opened closes under them.
   - **Optional fix.** Have the cards ignore an answer after unmount for the close and focus, but still toast. Or keep the other controls disabled while a change is out.
3. **`ui/src/pages/explorer/PropertiesTable.jsx:135`**: an open change card keeps the `model` it opened with.
   - After the reread that `marked-field` or `not-own-node` triggers, the row's controls follow the graph, but the open card's lock and radios do not.
   - The panel already says why, so this is acceptable as is.
4. **`src/lib/explorerWords.js:542`**: `A12.8-edit-a-word` adds the same `CH51` string. Whichever branch merges second will hold a duplicate key with the same value. It is harmless, but it is worth removing at that merge.

### Pending owner (recorded, not blocking; each confirmed as described)

1. **At 1280 px, Change and Delete stack in each row.** The sixth column's 20 % is shared with the Preview column, so the two controls stand 44 px apart vertically in every row (measured). The drawing has no Preview column.
2. **At 760 px, a card opened in a row runs past the table's visible edge.**
   - The change card's box ends at x = 809 and the table's visible right edge is at x = 735, so 74 px is past it.
   - The table scrolls 147 px sideways inside its card.
   - The same 147 px holds for dog's Phase 1 table (firmware's, no controls, inline widths) on the same build, so the sideways scroll predates the story.
   - The page itself does not scroll (0 px).
3. **CH51 shows two full stops** after a shortened key: "microchip was made by 9a410c3d…. Only 9a410c3d… can change microchip."

### Harness friction
1. **Words ids are reserved per branch, with nothing shared.** This story set CH160 to CH199 aside in its own design commit. The sets story, on another branch, took CH159 and CH160 two hours later. Neither could see the other, and the merge combines them without a conflict. Proposed `meta` row: the words file's id ranges (or a reservation line on staging) are claimed on staging before a branch spends them.
2. **DN12 treats `rgb(var(--token))` as a raw colour** (`test/tapestry-explorer-delete-node.test.js:1211`). That pushed a token-only rule out of its block, to an earlier place in the file. Proposed `meta` row: let the check accept `rgb(var(` and `hsl(var(`, as it already accepts `hsl(var(`.

## Not checked
- Real writes. By rule, no write reached any graph. The answers in the browser were the script's, shaped as the operations' are; the operations' own answers are held by the operation suites.
- Inside a tapestry: brain-fresh keeps none. PP25 holds it in the page suite.
- The focus outline after a mouse-opened card: programmatic focus after a click shows no outline, as `:focus-visible` intends. I did not drive the keyboard path. After Esc the outline showed (2 px).
- A 44 px measurement of every target: my script did not measure it. The Implementer's `smoke18/run.cjs` does.
- A screen reader.

## Verdict
**CHANGES_REQUESTED.** One blocking finding (1): reconcile the CH160 words id, the CW8 test name and `rowAfter` with today's staging before merging. The story's own build matches the story, the ADR, the test plan, the words and the drawing. Three layout and wording points wait on the owner, and four non-blocking notes are optional.

## Round 2

**Date:** 2026-12-15 (evening)
**Diff:** `A12.9-a-concepts-properties` at `673b13597`. Since round 1: `806b3265f` merges `nousclawds4/staging` at `230634e8b` (the sets story and `create-element`'s `tolerate`). `55452256a` is the implementation fix: "Change {property}" goes from CH160 to CH195, the words test from CW8 to CW9, the sets story's `rowAfter(row, colSpan)` is adopted, and a late answer no longer closes a newer card. In `673b13597` the Tester re-aimed PP27.
**Staging now:** `nousclawds4/staging` is at `66d2aee45` (fetched for this round). It has gained move-an-element (story 10, PR #491) and the A10.39 rulings (PR #492) since the merge above.
**Verdict:** CHANGES_REQUESTED. Every round-1 item is fixed and checks out, in the tests and in the browser. Two blocking findings remain, both about ids shared with staging. (1) The merge left CH109 in `explorerWords.js` twice. (2) Staging has moved again, and today's staging reuses this story's new test name CW9.

### Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree of `673b13597` (`/tmp/claude-1000/s/600391402919/scratchpad/review18b`), with `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty"). Every run was stack-free: `BRAINSTORM_BASE_URL=http://127.0.0.1:9 CONCEPT_GRAPH_URL=http://127.0.0.1:9`.

- [x] **Every `test/tapestry-explorer-*.test.js`, one by one, by exit code:** 67 suites, all exited 0; 837 passed, 0 failed. Round 1 had 66 suites and 813 tests; the difference is staging's sets work (`tapestry-explorer-sets-change` 16/0 and the sets tests in `-change-lib`). Among them: `-properties` 27/0, `-properties-lib` 12/0, `-change-lib` 53/0 (both CW8 and CW9), `-sets-change` 16/0, `-wiring` 11/0, `-table` 20/0, `-delete-node` 15/0.
- [x] **The operation suites, one by one** (all exit 0):

  | Suite | Passed | Failed |
  |---|---|---|
  | `graph/remove-property-dry-run` | 16 | 0 |
  | `graph/add-property` | 22 | 0 |
  | `graph/update-property` | 14 | 0 |
  | `graph/remove-property` | 11 | 0 |
  | `graph/list-properties` | 18 | 0 |
  | `graph/describe-properties` | 7 | 0 |
  | `graph/properties-agent-through-cli` | 1 | 0 |
  | `graph/create-set` | 36 | 0 |
  | `graph/delete-set` | 31 | 0 |
  | `graph/link-set` | 33 | 0 |
  | `graph/list-set-links` | 13 | 0 |
  | `graph/unlink-set` | 22 | 0 |
  | `graph/create-element` | 44 | 0 |
  | `graph/create-element-tolerate` | 14 | 0 |
  | `help-matches-answers` | 24 | 0 |
  | `catalog-counts` | 15 | 0 |

- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **`npm test`, stack-free**, `GATE_LABEL=review18b-branch`. `npm run gate:status -- --label review18b-branch`:
  `20261216T011938Z-3008936-f94b [review18b-branch] started 2026-12-16T01:19:38.328Z on 673b1359+dirty — FAIL, exit 1, 12789 passed, 291 failed, 542 skipped, 720/720 suites; failed: …` (45 suites).
  - **Compared with round 1's staging run** (`20261215T235552Z-1003286-4f24`, staging at `230634e8b`), the 45 failing suites are the same, name for name. None fails only on the branch, so none needed a rerun alone.
  - Inside this gate run, all 67 explorer suites (837/0) and the 17 suites named above passed.
- [ ] `npm run test:playwright`: not run, for the same reason as round 1. The browser check below stands in for it.
- [x] **UI build:** `npx vite build` into a scratch folder: built, with only the existing chunk-size warning.

### Round-1 items

1. **CH160: fixed, complete and consistent.** "Change {property}" is now CH195 everywhere this story names it:
   - in the words file (row at line 721, and the id-range row at line 38) and `explorerWords.js:610`;
   - in the guide (lines 3047 and 3273), the ADR (lines 11, 13, 207, 269, 394 and 395) and the story's Deviations;
   - in the test plan, CW9, the page suite and `PropertiesTable.jsx:180`.

   The string is unchanged. `git grep CH160` now finds only:
   - the sets story's own uses: its toast at `explorerWords.js:544`, the words file at line 822, its CW8, ST9 and `SetWhere.jsx`;
   - this story's historical notes: the test plan's recorded failing run, which says it was left as it ran, and two Deviations lines that explain the move.

   Story 16's file and the drawing name neither id. The move still waits on the owner's OK, as the story's Deviations say.
2. **CW8: fixed.** This story's words test is CW9, over CH161 to CH195, and CH195's two forms are counted. The sets story keeps CW8.
3. **One `rowAfter` contract: fixed.** `ExplorerTable` has the sets story's `rowAfter(row, colSpan)`, inside a keyed `Fragment`, exactly as staging has it. `PropertiesTable.jsx` (lines 252 to 259) draws its own `tr.explorer-row-card` with `colSpan`.
   - The table's only differences from staging are the two opt-in props this story added: a column's `className`, and the name cell's control padding when `columns[0].control(row)` holds.
   - No other table gives its first column a `control`. `ElementsTable`, `NodesTable`, `SetsTable`, `TapestryNodesTable` and `WordPartBlock` each put it on a later column. So those tables' name cells are unchanged.
4. **`Toast.jsx`, `explorer.css` and the wiring test: fixed by keeping both sides.** Toast takes `more` and `action`, and draws `more` before `action`. The CSS keeps both blocks whole: the branch's `explorer.css` diff against `230634e8b` adds lines and removes none. The one new rule outside a property class, `th.explorer-cell-control`, reaches only a name cell with controls, and only the Properties table draws one.
5. **The merge changed nothing beyond the conflicts.** `git show --remerge-diff 806b3265f` compares the merge with git's own automatic merge. It touches only:
   - the five conflicted files;
   - `PropertiesTable.jsx`, adapted to the new `rowAfter` contract, which the contract change requires.

   Every other file is git's automatic merge. That automatic merge is also how CH109 ended up there twice (blocking 1 below).
6. **Non-blocking 2, the late answer: fixed as asked, though no test covers it.**
   - **How it works.** `finish` now takes the card that sent the change. It closes and moves focus only when `openNow.current` (a ref set on each render) is still that card by kind and key. The toast and the reread still happen.
   - **Checked in the browser** at 1280 and 760 px, by holding the write's answer until the other card was open. In all three cases the toast showed, the newer card or form stayed open, and focus did not move:
     - a change answered after another row's change card was opened: the toys card stayed open, with focus on its radio;
     - a delete answered after "Add a property" was opened: the form stayed open, with "coat" kept in Name and focus in it;
     - an add answered after a row's change card was opened.
   - **The normal path still works.** A change closes its card, focus returns to "Change breed", and the toast is CH180. A delete closes its card and focus goes to the card's head.
   - **The same card closed and opened again** while its answer was out: Cancel is disabled while the change is out (`ChangeForm.jsx:11`, and my press timed out). I did not try closing the card with the row's own control and opening it again. If that is possible, the late answer would close the reopened card, because the check compares kind and key. That is a narrow case and does not block.
   - **No test.** No page test holds the answer back, so nothing in the suite would catch a regression (non-blocking 1 below).
7. **PP27's re-aim keeps its intent.** It no longer looks for `explorer-row-card` in `ExplorerTable.jsx`. Instead it requires `rowAfter` in `ExplorerTable.jsx`, and `rowAfter` plus `explorer-row-card` in `PropertiesTable.jsx`. The Tester says PP10 still checks that the card spans every column; I confirmed it. `test/tapestry-explorer-properties.test.js:1383` requires the card row's single `td` to have `colSpan` equal to the head row's `th` count. That is the stronger check, on the rendered page.

### Words ids, scripted across both whole files

Script: `/tmp/claude-1000/s/600391402919/scratchpad/r18b-scripts/dupes.js`. It counts every `| ID |` row in the words file and every `ID:` key in `explorerWords.js`, for every prefix, then loads the module to confirm what it actually holds.

| Where | Ids | Distinct | CH ids | CH distinct | Duplicates |
|---|---|---|---|---|---|
| words file, this branch | 663 | 663 | 214 | 214 | none |
| `explorerWords.js`, this branch | 520 | 519 | 166 | 165 | **CH109 ×2** |
| words file, trial merge with `66d2aee45` | 663 | 663 | 214 | 214 | none |
| `explorerWords.js`, trial merge with `66d2aee45` | 531 | 530 | 177 | 176 | **CH109 ×2** |

Every CH key in `explorerWords.js` has a row in the words file. At run time `WORDS.CH160` is the sets toast and `WORDS.CH195` is this story's array.

### Trial merge with today's staging (`66d2aee45`)

`git merge-tree --write-tree HEAD nousclawds4/staging` reports 3 textual conflicts. In each, both sides added something at the same spot:

- `src/lib/explorerChange.js`, two hunks: this story's functions against move-an-element's `moveControls`, `moveOutcome` and `moveSentence`. No function name is shared, and the `module.exports` lines auto-merge. **One trap:** in the first hunk both sides end with the same closing lines (`  }`, `  return out;`, `}`), and git keeps a single copy below the markers. A blind "keep both" would leave `propertyRows` unclosed.
- `test/registry.js`: the two suites' entries.
- `test/tapestry-explorer-wiring.test.js`: the two stories' S4 addresses.

It also makes one silent collision, with no conflict marker. Story 10 named its words test **CW9** ("WORDS holds CH11 and CH127 to CH136", in `c7030758f` at 17:59; on staging since 19:29), 7 minutes before this branch's fix (`55452256a`, 19:36) picked CW9 too. The merged `tapestry-explorer-change-lib.test.js` holds two tests named CW9 (merged lines 1285 and 1637). The runner runs both, so nothing fails, but the name no longer says which test ran or failed.

Story 10's words (CH11, CH127 to CH136) do not overlap this story's.

### Browser (brain-fresh, read-only)

The deploy and both checks ran under `flock …/brain-fresh.lock`. The branch's `src/` (`git archive`) and the scratch `dist/` were copied into the container and `brainstorm` restarted. That is code only; no graph write. The served code held CH195, and `/docs` showed the `would-remove` answer.

Scripts:
- `/tmp/claude-1000/s/600391402919/scratchpad/review18b-browser/check.cjs`;
- `check-sets.cjs` in the same folder: the same script with a canned answer for `list-set-links`, an owner-only read that my unauthenticated GET proxy gets a 401 for.

cat's Properties tab was served the round-1 canned tree (reduced). Its Sets tab read brain-fresh for real, except `list-set-links`. **Every non-GET (18 + 2 POSTs) was answered by the script; none was forwarded.** brain-tapestry was not touched.

- **The Properties tab's change card spans the table.** At 1280 px: `colSpan` 7 equals the 7 headings, and the cell runs from x = 25 to x = 1255, the table's own edges. The confirm card is the same. At 760 px both span 25 to 882, the table's edges; the table scrolls inside its card as in round 1 (pending owner 2).
- **The late answer and the normal close:** as item 6 above.
- **The Sets tab's card still works**, at 1280 and 760 px.
  - The row shows "Change where superset for the concept of maine coons sits" and "Delete superset for the concept of maine coons…".
  - The where card is `tr.explorer-set-where-row`, with `colSpan` 5 equal to the 5 headings, spanning the table edge to edge.
  - The control's `aria-expanded` goes true. Focus lands on the card's title "Where … sits". A second press closes it (0 rows, `aria-expanded` false).
  - The delete confirm row spans all 5 columns too. It showed the "could not reach the graph" panel because my script answered the dry run 503 rather than forwarding it.
- **An observation, not from this branch:** at 1280 px the Sets table runs to x = 1285, about 5 px past its box, so it scrolls a little inside its card. Nothing this branch adds reaches that table (item 4 above). I did not compare it against a staging build.

### Findings

#### Blocking

1. **`src/lib/explorerWords.js:574` repeats CH109, which staging already has at `:524`.**
   - **Where each came from.** The sets story added CH109 on staging (`5dd48229e`). This story added its own copy, with the same string, before staging had it. The merge `806b3265f` combined the two with no conflict.
   - **The comment is now wrong.** Lines 569 to 571 say story 18 is the first to give CH109 a string, which is no longer true.
   - **Why it matters.** The page reads right today, because the strings match. But the later key wins, so a future edit to the sets block's CH109 would silently do nothing. This is the same silent duplicate-key failure as round 1's blocking finding.
   - **Asked change:** delete line 574 and remove CH109 from the comment at lines 569 to 571.
2. **The branch cannot merge into today's staging as-is, and one collision there is silent.**
   - **Asked change:**
     - Merge `nousclawds4/staging` (`66d2aee45` or later) into the branch, and resolve the three conflicts above by keeping both sides. In `explorerChange.js`, keep the closing lines for each function.
     - Rename this story's words test from CW9 to the next free number (CW10 is free on `66d2aee45`). The rename touches `test/tapestry-explorer-change-lib.test.js` (lines 116, 119, 1273 and 1288), `test/registry.js:620`, the test plan (lines 14, 85, 113 and the two "After merging" notes) and the story's Deviations line 104.
     - Then re-run the words-id script above, the explorer suites, the property and sets operation suites, and `--remerge-diff` on the new merge.
   - **Keeping the next round short.** If the merge is made right before the hand-back, the check can be narrow: that merge's remerge-diff, the id script and the suites.

#### Non-blocking

1. **The late-answer fix has no test.** The page suite's fake graph can hold an answer back, as the browser check did. A PP test could:
   - open card A and send its change;
   - open card B;
   - release A's answer, then require B still open, focus unmoved, and A's toast shown.

   This is a Test Design task: it is not in the test plan.
2. Round 1's non-blocking 1, 3 and 4 and the three pending-owner points stand as recorded; this round changes none of them.

#### Harness friction

1. **Words ids and test names are still claimed per branch.** Round 1's harness friction 1 has now happened a second time on the same evening: CW9 was taken on staging 7 minutes before this branch's fix chose it. A Test Designer or Implementer choosing a CW, CH or other id should fetch staging first and pick past its highest id. Better still, the words file's id ranges and the test-name sequence should be claimed on staging before a branch spends them. Proposed again as a `meta` row in OPEN.md.

### Not checked
- Real writes: by rule, none reached any graph. The operation suites hold the operations' answers.
- A resolved merge with `66d2aee45`. I only listed its conflicts and ran the id script on the merged files; I did not resolve or run it.
- The Sets tab's link, unlink and create flows in the browser. They need writes; `tapestry-explorer-sets-change` (16/0) holds them.
- A screen reader; the 44 px target sizes (round 1's note stands).

### Verdict
**CHANGES_REQUESTED.** Both blocking findings are about ids shared with staging, and each fix is small:
1. Delete the second CH109 at `src/lib/explorerWords.js:574` and correct its comment.
2. Merge `66d2aee45` (keep both sides; mind the shared closing lines in `explorerChange.js`), and rename this story's CW9 to CW10.

Every round-1 item is fixed and checks out in tests and in the browser. All suites pass, and the gate fails only on the 45 machine-bound suites that staging also fails.

## Round 3

**Date:** 2026-12-15 (late; the gate records carry 2026-12-16 UTC)
**Diff:** `A12.9-a-concepts-properties` at `79e4bc798`. Since round 2 (`fa24bb0f1`):
- three merges of staging: `4d1b87d34` (move an element, `66d2aee45`), `e504c8edf` (edit a word, `54f216d1f`) and `6746856ae` (rename and delete a concept, `42ef8372f`);
- `2e437c5ef` (CH109's copy deleted; the owner's OK of CH160 to CH195 recorded), `2d2f5d832` (CW9 to CW10), `59bbb8556` (this story's CH51 copy deleted), `5452786de` (NewPropertyForm reads `CH16[0]`) and `79e4bc798` (the Properties board is 15).

Checked in a detached worktree at `79e4bc798`, with `node_modules` and `ui/node_modules` linked in. That link is the only untracked path, and it is why the gate records say `+dirty`.

**Scope, as asked:** the merges' conflict resolutions, the follow-up commits, the rename, duplicate ids and names, the canvas, and ChangeForm's prop aliases. The story's own build was reviewed in rounds 1 and 2 and is not re-reviewed here.

### Trial merge with today's staging

`git fetch nousclawds4`: `nousclawds4/staging` is `42ef8372f`, which the branch already holds (`6746856ae` merged it). `git merge-tree --write-tree HEAD nousclawds4/staging` gives tree `1442e83e2`, the branch's own tree. So the branch merges into staging with no conflict and no change.

### The three merges: `git show --remerge-diff`

Each merge's remerge-diff touches only the files git reported in conflict. Every conflict was resolved by keeping both sides, and nothing else changed.

| Merge | Conflicted files | Resolution |
|---|---|---|
| `4d1b87d34` | `explorerChange.js` (2 hunks), `test/registry.js`, wiring test | both sides kept. `propertyRows` gets back its `}`, `return out;`, `}` before story 10's block, and `failsAddress` its `}` before `moveOutcome` |
| `e504c8edf` | guide, words file, `canvas.json`, `explorerChange.js` (5 hunks), wiring test, `ChangeForm.jsx` | both sides kept. The words-file CH row lists both ranges. `answerOf`'s doc lists `node?` and `concepts?`, and the code keeps both blocks. `propertyRows` and `editFieldsOf` each close. `editInputs` is kept whole. ChangeForm takes `submitOff`/`titleTag` and `layout`/`under`/`footEnd`/`footNote`, and both layouts share one `buttons` element that honours `submitOff` |
| `6746856ae` | words file, wireframes `README.md`, `canvas.json`, `explorerChange.js` (2 hunks), `explorerWords.js`, `test/registry.js`, `ChangeForm.jsx` | both sides kept. `propertyRows` closes before story 11's block, and `conceptBlockedRows` keeps its own closing. Both stories' WORDS blocks are kept whole. ChangeForm takes both names of each prop (below) |

**The closing-lines trap** (round 2) did not recur. All three merges re-add `propertyRows`' closing lines, and `4d1b87d34` also closes `failsAddress`.

Mechanical checks on `src/lib/explorerChange.js`:
- `node --check` passes.
- `require` gives 79 exports, none undefined.
- The exports are a superset of staging `42ef8372f`'s, of `5452786de`'s (the branch before the last merge) and of `fa24bb0f1`'s. Nothing from either side was lost.
- Six top-level functions are not exported: `sectionOf`, `inputOf`, `ruled`, `boldParts`, `firstConcept` and `schemaAt`. Each was private on its own side too (`schemaAt` is this story's).

### Follow-up commits

1. **`2e437c5ef`, CH109: fixed as asked.** This story's copy and its comment line are gone. The module holds the sets story's CH109 alone, at `explorerWords.js:544`, with the words file's string. The Deviations line says so.
   - **The owner's OK of CH160 to CH195** is recorded in the Deviations. I can't see the owner's message, so that line is the Implementer's record and I take it as such.
2. **`59bbb8556`, CH51: right.** Staging's edit-a-word story added CH51 with the same string. This story's copy is deleted, and `explorerWords.js:450` holds story 20's, equal to the words file's row. Without this commit the merge would have left the same silent duplicate key that round 2 blocked on for CH109.
3. **`5452786de`, `CH16[0]`: a real fix, and a test guards it.** Staging's story 20 made CH16 a list, `["· required", "required"]`. A bare `{WORDS.CH16}` would render "· requiredrequired". `NewPropertyForm.jsx:113` now reads `CH16[0]`, as the five other forms do. PP6 (`test/tapestry-explorer-properties.test.js:1250`) requires the label to read exactly "Name · required", so a regression would fail it.
4. **`79e4bc798`, the canvas:** see "The canvas" below.

### The rename, CW9 to CW10 (`2d2f5d832`)

A pure rename. The test's title and assertion message change, and so do the comments in `test/tapestry-explorer-change-lib.test.js` (lines 116 and 119), the registry comment, the test plan's rows and its "After merging" note, and the Deviations line. The test's body is unchanged.

### Duplicates, scripted

Script: `/tmp/claude-1000/s/600391402919/scratchpad/r18c-scripts/dupes.js`.

| What | Count | Distinct | Duplicates |
|---|---|---|---|
| top-level names in `explorerChange.js` | 119 | 119 | none |
| `module.exports` keys | 79 | 79 | none |
| id keys in `explorerWords.js` (CH: 217) | 571 | 571 | none |
| all of `WORDS`' own keys | 575 | 575 | none |
| id rows in the words file (CH: 260) | 709 | 709 | none |
| test ids in `tapestry-explorer-change-lib.test.js` | 57 | 57 | none (CW1 to CW10, each once) |

Every CH key in `explorerWords.js` has a row in the words file.

### The canvas

`canvas.json` has 15 boards, numbered 1 to 15 with no number repeated, no position repeated and no two boxes overlapping. Properties is board 15, at (7600, 3280), to the right of 13 (EditWord, 4560) and 14 (RenameDeleteConcept, 6080) on the same row. `order` lists all 15 boards once each, with Properties last.

`order` puts 14 before 13, but staging `42ef8372f` has that same order; this branch didn't cause it.

### ChangeForm's two pairs of names

I agree with accepting both names now and filing the unification as a ledger follow-up. This is not blocking.

**There is no behavioural defect:**
- `noSubmit = submitOff || submitDisabled` disables the filled button and refuses the form's submit (Enter), in both layouts.
- `Title = titleAs || titleTag` keeps h3 as the default. `titleAs` defaults to `null`, so it never masks `titleTag`.
- Each name has exactly one caller. `submitOff` comes from `NewPropertyForm.jsx:105` and `titleTag` from `ChangePropertyCard.jsx:85`; `titleAs` and `submitDisabled` come from `RenameConceptForm.jsx:174` and `:178`. A caller that passed both names of one pair would get `titleAs`, or "off if either is set". No caller does that.
- Checked in the browser below. The add form's title is h3 and its button is off until a name is typed. The change card's title is h4.

**Which name to keep.** For the title, `titleTag` is already the name `ConfirmDelete` takes (`ConfirmDelete.jsx:77`, from the sets story `5dd48229e`; `SetsTable.jsx:316` passes it), so it is the better survivor. Neither button name has an earlier use.

The follow-up must move both stories' pinned tests together: story 18's PP27 (`test/tapestry-explorer-properties.test.js:1948`) and story 11's tests.

### Quality gates

- **Every `test/tapestry-explorer-*.test.js`, one by one:** 72 suites, 817 passed and 0 failed, all exit 0.
- **The operation suites, one by one:** all exit 0, 528 passed and 0 failed in total. They are:
  - `add-property` 22, `update-property` 14, `remove-property` 11, `remove-property-dry-run` 16, `list-properties` 18, `describe-properties` 7, `properties-agent-through-cli` 1;
  - `create-set` 36, `create-set-agent-through-cli` 1, `delete-set` 31, `link-set` 33, `list-set-links` 13, `unlink-set` 22, `sets-agent-through-cli` 1, `sets-reached` 25;
  - `create-element` 44, `create-element-tolerate` 14, `list-element-moves` 7, `describe-section` 9;
  - `update-node` 47, `update-node-beside` 27, `update-node-shared` 13, `update-node-agent-through-cli` 1;
  - `update-concept` 13, `update-concept-holder` 3, `delete-concept` 58, `delete-concept-agent-through-cli` 2;
  - `help-matches-answers` 24, `catalog-counts` 15.
- **`bash scripts/harness-lint.sh`:** `harness-lint: clean (0 violations)`.
- **UI build:** `npx vite build` into a scratch folder built in 51.9 s, with only the existing chunk-size warning.
- **`npm test`, stack-free** (`BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at `127.0.0.1:9`). The machine's load average was 70 to 165 on 32 cores during the runs. `npm run gate:status`:
  - branch: `20261216T031259Z-37386-fd5f [review18c-branch] started 2026-12-16T03:12:59.940Z on 79e4bc79+dirty — FAIL, exit 1, 12922 passed, 301 failed, 542 skipped, 732/732 suites` (48 failing suites).
  - staging `42ef8372f`, same settings, run straight after: `20261216T032714Z-522855-0a62 [review18c-staging] started 2026-12-16T03:27:14.391Z on 42ef8372+dirty — FAIL, exit 1, 12753 passed, 414 failed, 542 skipped, 729/729 suites` (59 failing suites).
  - **Compared name for name:** 45 suites fail on both. 14 fail only on staging. Three fail only on the branch: `operations/all-pages-agent-through-cli`, `operations/graph/list-element-moves` and `operations/graph/list-nodes`.
  - **Each of those three, rerun alone on the branch, passes:** 1/0, 7/0 and 28/0, all exit 0. `list-element-moves` also passed in the one-by-one run above. I read them as load flakes, the same way the 14 staging-only failures are.
- `npm run test:playwright`: not run, as in rounds 1 and 2. The browser check below stands in for it.

### Browser (brain-fresh, read-only)

The deploy and the check ran under `flock /tmp/claude-1000/s/600391402919/scratchpad/brain-fresh.lock`. The deploy copied this branch's `src/` (`git archive`) and the scratch `dist/` into the container, then restarted `brainstorm`. That is code only. The served `explorerWords.js` held CH16 as a list, one CH109 key and CH303 (story 11's).

Scripts are in `/tmp/claude-1000/s/600391402919/scratchpad/review18c-browser/` (`deploy-and-check.sh`, `check.cjs`, `out.txt`, and screenshots).

- **What was real and what was canned.** cat's Properties tab was served round 2's canned tree. Tom's word page (an element of cat) read brain-fresh for real.
- **No write reached a graph.** All 8 non-GETs were answered by the script, and none was forwarded: 2 × `update-property`, 2 × `remove-property` dry run, 2 × `remove-property`, and 2 × `delete-node` dry run (sent by the word page, answered 503). brain-tapestry was not touched.

Results, at 1280 px and at 760 px:
- **The add form:**
  - The Name label reads "Name · required", with one `.explorer-field-required` holding "· required". "required" never appears twice.
  - The title is h3.
  - The filled button is disabled while Name is empty, and enabled once "coat" is typed.
- **The change card:**
  - It spans the table: `colSpan` 7 equals the 7 headings. At 1280 px the cell runs from x = 25 to 1255, the table's own edges; at 760 px from 25 to 882.
  - The title "Changing the property breed" is h4.
  - Choosing Yes and saving closes the card, with the toast "Saved. The property breed of cat was changed."
- **The delete card:**
  - It spans the same way.
  - It reads "Delete owner? Deleting owner also deletes: the property phone, under owner. No element of cat holds a value at owner. Nothing else is deleted."
  - "Delete owner" closes it, with the toast "Saved. The property owner was deleted from cat."
- **Tom's word page:**
  - "Edit Tom's fields" shows, and opens "Editing Tom's fields".
  - The marker shows once for each required row: one "required" caption under `name` and one under `description`, both required by the schema. No "· required" span appears, and no doubled text.
  - Screenshot: `w1280-edit-word.png`.

### Findings

#### Blocking

None.

#### Non-blocking

1. **The wireframes README is stale on one point.** `product-team/guides/tapestry-explorer-wireframes-phase2/README.md:25` still ends the Properties row with "not yet on the canvas". Since `79e4bc798`, `canvas.json` holds it as board 15. Story 11's row words the same state as "in `canvas.json`, not yet on the published canvas". Fix it in passing with the next docs touch.
2. **One name for each ChangeForm prop:** the ledger follow-up above (keep `titleTag`, pick one name for the button, and move PP27 and story 11's tests together).
3. Round 2's non-blocking 1 (no page test for the late answer) and round 1's points still stand as recorded.

#### Harness friction

1. **Ids picked on one branch kept clashing with staging.** Round 2's friction (words ids and test names chosen per branch) showed up three more times in this round, as CW9, CH51 and the board number. All three were caught only by merging. Round 2's proposed `meta` row in OPEN.md stands.

### Not checked

- Real writes. By rule none reached any graph; the operation suites hold the operations' answers.
- The story's acceptance criteria end to end, beyond the Properties tab's add, change and delete paths above. Rounds 1 and 2 covered them, and this round's code changes outside the merges are one line (`5452786de`).
- The Dark scheme in the browser this round.

### Verdict

**PASS.**
- Both round-2 blocking findings are fixed:
  - CH109 is held once.
  - The branch holds today's staging (`42ef8372f`) and merges into it as a no-op. Its words test is CW10, and no test id is repeated.
- The three merges keep both sides, with every function closed and every export kept.
- Every suite asked for passes.
- The full gate fails only on suites that also fail on staging, or that pass when rerun alone.

The story's Status is set to Done, and its Review link points here.
