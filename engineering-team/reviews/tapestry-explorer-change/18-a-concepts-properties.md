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
