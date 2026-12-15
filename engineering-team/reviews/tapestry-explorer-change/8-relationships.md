# Review: Story 8, Add and remove a relationship, and move one of its ends

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on branch `A12.10-relationship-add-remove-move` at `a28c7e953` (story `6bbcb5132`, ADR `f3775cbf9`, staging merged in `7b56a1976`, failing tests `e215c4b5e`, implementation `92b08a268`, the skill's Read section `a28c7e953`).
**Story:** `engineering-team/stories/tapestry-explorer-change/8-relationships.md` (its Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0008-relationships.md` (Accepted)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/8-relationships.test-plan.md`
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, "Changing the graph: the pieces every change shares" ("Where a change control sits", "The edit form", "The chooser", "Saving, and saved", "The toast", "A refusal", "Confirm before a destructive change", "Keyboard, focus and names", "A narrow window") and "Relationships, sets and moving an element" (its opening, "The chooser over the whole graph", "Relationships (A12.10)", "Keyboard, focus, narrow width, Light and Dark"), decisions 13 to 16; words file section 4.9 (CH1, CH8, CH9, CH27, CH30, CH34, CH43, CH47, CH52 to CH54, CH64, CH74 to CH102, CH141, X33); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/Relationships.dc.html`, read as markup.
**Verdict:** PASS after round 2 (see "Round 2" at the bottom; round 1 was CHANGES_REQUESTED)

## Quality gates (run by reviewer, not trusted)

All runs were made in the worktree `/Users/avinashburra/Developer/tapestry-relationship-change` at `a28c7e953`, clean before and after.

- [x] **The story's suites, one by one** (`node <file>`):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/list-relationship-types.test.js` (LT1 to LT7) | 7 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` (CL27 to CL37, CW7 among them) | 44 | 0 |
  | `test/tapestry-explorer-relationships-change.test.js` (RC1 to RC16) | 16 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4) | 11 | 0 |
  | `test/tapestry-explorer-lib.test.js` (W2) | 8 | 0 |

- [x] **Every `test/tapestry-explorer*.test.js`**, one by one: 62 suites, 744 passed, 0 failed. Stories 4 to 7's suites pass with the shared changes (`ChooserFrame`, the deferred focus, `answerOf`'s `input` and `step`, `ChangeForm`'s `ready`, `ChangeFailure`'s `sentence`).
- [x] **The relationship operations:** every `test/operations/graph/*relationship*` suite passes (add-relationship 15, batch's remove steps 10, describe-relationship 9, find-relationship-record 8, list-concept-relationships 21, list-node-relationships 7, list-relationship-types 7, the external CLI 2, list-relationships 26, remove-relationship 7), and `test/operations/help-matches-answers.test.js` 24.
- [x] **`npm test`, the full gate** (`GATE_LABEL=reviewer-a12.10`). `npm run gate:status -- --label reviewer-a12.10`:
  `20261215T193950Z-26676-4283 [reviewer-a12.10] started 2026-12-15T19:39:50.628Z on a28c7e95 — FAIL, exit 1, 12800 passed, 3 failed, 662 skipped, 709/709 suites; failed: router-stream-limit-on-connect`.
  The three failures are that suite's P1, P2 and P3 (the strfry `connOpen` patch), the known macOS-only failure. No failure comes from this diff.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **The UI build:** `cd ui && npm ci && npx vite build --outDir <scratch dir outside the repo>`: built in 9.06 s, with only the existing chunk-size warning.
- [ ] **No browser check.** This run's brief forbids starting servers, so Light and Dark, 1024 px, 760 px and the focus outline were read from `explorer.css`, not seen (Blocking 2, Non-blocking 9).
- [x] **A reproduction of Blocking 1**, outside the repo: `/private/tmp/claude-501/s/050996282270/scratchpad/repro8/types-truth.test.js`, test T1, on the operation suite's own seed and harness. It changes no file of the branch.

## Spec adherence

- [x] AC1 by RC1, RC2, CL27, LT1 to LT7; AC2 by RC3 to RC5, CL29, CL36; AC3 by RC6, CL35; AC4 by RC7 to RC9, CL31 to CL33, CL37; AC5 by RC10, RC11; AC6 by RC12 to RC15, CL28, CL30, CL31, CL34; the words by CW7 and W2.
- [x] Strings are verbatim. I read each new `WORDS` entry against section 4.9: CH8, CH9 and its accessible name, CH74 to CH94, CH95 and its accessible name, CH96 to CH102 and CH141. CW7 holds them to the file.
- [x] No page shows an operation's message or a command name: `answerOf` passes on only kinds, codes, `input` and `step`, and each RC test checks `secretShown`.
- [ ] **AC7, "Under 1024 px a row's controls fall under the row's text at its left edge"**, is not built and no test asks for it (Blocking 2).
- [ ] **AC6, "A refusal turns the card into a failure panel titled CH101"**: the card keeps its form under the panel, and the Deviations do not say so (Blocking 3).
- [x] The recorded Deviations are honest and each is reasonable: `sentence` in place of `sentences`, the hook's `enabled`, `relationshipFailure.js`, `ChooserFrame`, `ready`, `endName`, every row `aria-disabled` while a change goes, the filled buttons keeping their words, and the harness's `order()`.

## ADR adherence

- [x] Option A as decided. The read is built on the rule module's new exports (`reservedTypes`, `declarations`, `conceptHandle`, and `reservedBy` besides), and `declaredTypes` now calls `declarations`.
- [x] **The rule's behaviour is unchanged.** `declarations` runs the same two statements and reads each alias through the same `aliasOf`; `declaredTypes` builds the same `Set` from it; `violations` keeps its order, codes and messages. The rules loader reads only the rule's keys (`src/operations/rules/index.js`), so the extra exports are inert there. Every existing suite of the rule and its two operations passes.
- [x] **The read's declaration follows the catalog's conventions.** `kind: 'read'`, `access: 'owner-and-admins'` like every other graph read, no inputs, a result schema with `nullable` where the convention uses it, `refusals: []`, no `pov` (as `history` has none, and as the rule judges every element whoever wrote it), not paged, with the reason stated. Its description, summary and schema name no story or Loom task. `index.js` loads the installed-firmware reader before a graph operation runs, so `reservedTypes()` reads the installed firmware's types.
- [x] The catalog row, the "At a glance" count (102 to 103, graph reads 38 to 39) and the skill's Read row and Relationships and Make lines agree; LT1 holds the catalog and the skill to it.
- [ ] **The read's answer is not the operations' judgment for every declared type** (Blocking 1).
- [ ] **Decision 4's accessible names** (CH82 "and, once chosen, the type in mono after it (`aria-labelledby`, as the drawing does)") are not built (Non-blocking 1).
- [x] Files match the implementation notes otherwise; no new dependency.

## Concept-graph integrity

- [x] No handle is composed in product code: the concept's address comes from `installedFirmware.conceptAddress`, every other key from a read or an answer. No pubkey literal.
- [x] No concept definition changes, so no firmware reinstall (ADR Consequences).
- [x] The page reads only what the operations serve.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] **Who sees the controls.** `WordRelationships` passes `change` only for a word's route (`!ctx.nonWord`), and only for `canChange('owner-and-admins', role)`; a concept's tab calls `WordRelationshipsView` with no `change` (RC16 holds that line). The types read goes only for a writer (`useRelationshipTypes(change, …)`), and while it is out or failed no row has a control.
- [x] **Story 7's round-1 lesson.** No screen here reads `useChange`'s `null` as an answer: the form (`NewRelationshipForm.jsx:99`), the removal (`WordRelationships.jsx:303`) and the move (`MoveRelationship.jsx:39`) return on it. One ordering slip is Non-blocking 2.
- [x] **Stale search answers** are dropped by the `asked` counter (`GraphChooser.jsx:25-34`); a 401 or a 403 goes to the gate; a `bad-query` reads as nothing found; any other failure reads X43.
- [x] **The move is one write:** `moveSteps` sends the row's removal, then the addition with the word's end kept by `row.from === wordKey`, so a row from the word to itself moves its `to` end (CL30).
- [x] **The shared pieces.** `ChooserFrame` keeps story 4's chooser as it was: the same button, card, coordinator and Esc; focus now returns in an effect after the card closes, so it lands on the button that reads the choice. `answerOf` adds `input` and `step` only to `refused`, and no earlier screen reads either. `ChangeForm`'s `ready` defaults to true and `ChangeFailure`'s `sentence` to null, so stories 4 to 7 draw as before; their suites pass.
- [ ] **What a removal's panel and focus do after later changes** (Non-blocking 3 to 6).

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] The head row: CP8 at the left, CH8 at its right end (`margin-inline-start: auto`), `tabIndex` -1 for focus after a removal or a move. CH74 under the caption only while a reserved row shows.
- [x] The form: CH78, the fieldset with CH79 over CH80 (chosen, focused) and CH81, the type chooser with CH30, CH83 and the type in mono, CH84 with "New element" (CH1) opening the relationship type concept's Elements tab with its form open, CH85, CH86 and CH87 once both are chosen, CH141 disabled before, Cancel closing at once with focus back on CH8.
- [x] The chooser over the whole graph: CH75 with no read while empty, a read after the pause, 10 rows of name, kind line and key cut to 8, CH76, CH77.
- [x] The answers: CH88 with "See the change" and "Close", CH89 with "Close" alone, the form's refusals (CH90 without CH53, CH47 naming its concept, CH52 with "Try again", CH54 with CH53), the gate.
- [x] Remove: nothing asked first; CH91, muted, `aria-disabled` and focusable; CH92 and CH93; CH94 over the row's table.
- [x] Move: the card in a row of its own under its row, an `h3` CH96, "Move" open with `aria-expanded` and story 7's `explorer-control-open`, CH102 with the names in mono, CH97 focused, CH98, CH99, CH100 with the word's end first, one `batch`.
- [x] Looks in source: tokens only, no motion in the new block, 44 px text controls, nothing red but the failure panel.
- [ ] Under 1024 px (Blocking 2) and the move's refusal (Blocking 3).

## Findings

### Blocking

1. **`src/operations/catalog/graph/list-relationship-types.js:84`: the read lists, as a type the operations take, a declared alias that `add-relationship` and `remove-relationship` refuse before the rule runs.** Both operations take `type` through `N.typeInput`, whose pattern is `TYPE_PATTERN`, `^[A-Za-z][A-Za-z0-9_]{0,63}$` (`src/operations/catalog/graph/_nodes.js:52`), and refuse anything else `invalid-input` (400). The read keeps every non-empty alias that is not reserved. Nothing stops such an alias: the relationship type concept's JSON Schema has no `alias` field at all (`firmware/active/concepts/relationship-type/json-schema.json`), and `create-element` does not check it.
   **Failure scenario:** a writer finds CH84, follows "New element" (this story's own way on) and declares a type with the alias `has breed` or `PART-OF`. The type chooser now offers it, every add of it reads CH54 "The graph refused this change", and a row of that type (made by other code) shows "Move" and "Remove" that are refused every time, which the guide forbids. The description's claims, "The relationship types graph add-relationship and remove-relationship take" and "A type in neither list is one the graph does not declare, which the two operations refuse as undeclared-type" (`:34`), are false for it. Reproduced: T1 in `/private/tmp/claude-501/s/050996282270/scratchpad/repro8/types-truth.test.js` seeds two such elements and prints `types: ["CITES","DEPENDS_ON","has breed","PART-OF"]` and `add "has breed": 400 "invalid-input"`. LT4 does not catch it because it asks the rule alone, never the operation's inputs.
   **Asked change:** keep in `types` only the aliases that match `TYPE_PATTERN` (from `_nodes.js`, so there is one pattern), say in the description and the catalog row what becomes of the others, and add an LT case with such an alias that fails today.

2. **`ui/src/pages/explorer/explorer.css:2965-2968`: AC7's narrow layout is not built.** AC7 and ADR Decision 11 say that under 1024 px a row's controls "fall under the row's text at its left edge, still 44 px high", and the guide's "Keyboard, focus, narrow width, Light and Dark" says the same. The diff adds no `@media (max-width: 1023px)` rule for `.explorer-rel-controls`; the cell stays `white-space: nowrap` and right-aligned at the row's end in every width. The test plan maps AC7 to RC16, which checks only `nowrap`, and the Deviations do not mention it.
   **Failure scenario:** at 760 px each row of the two tables gets a fifth column holding "Move Remove" on one line beside the 30, 45 and 25 percent columns, where the design puts the controls under the row's text; the AC's 760 px clause ("nothing scrolls sideways") rests on that layout.
   **Asked change:** add the rule Decision 11 names (the cell under the row's text, at its left edge, 44 px controls), and a check in RC16 that fails without it.

3. **`ui/src/pages/explorer/MoveRelationship.jsx:60-89`: a refused move keeps the whole move card under the panel.** AC6 says "A refusal turns the card into a failure panel titled CH101", ADR Decision 8 says "The card's body becomes `ChangeFailure`", and the drawing's "8 Move refused" state (`Relationships.dc.html:152-170`) draws the row as the panel alone. The code puts the panel in `ChangeForm`'s `failure` slot, so the title CH96, CH102, the chooser, CH98, CH99 and Cancel all stay under it. RC15 asks only that the card holds a panel, so it passes either way. The Deviations do not record this.
   **Failure scenario:** a refused move shows CH96 over the CH101 panel over the chooser and the filled button, the add form's look and not the design's, and nothing in the story says it was a choice.
   **Asked change:** either build AC6 as written (the row's card becomes the panel; "Move" again closes it, as now), or, if keeping the form is meant (CH90 asks the reader to "Choose another node", which the kept chooser serves), record it in the story's Deviations for the owner, with the reason. Either way, make RC15 pin the shape chosen.

### Non-blocking

1. **`ui/src/pages/explorer/NewRelationshipForm.jsx:72` and `:152`, `MoveRelationship.jsx:87`: once a choice is made, a chooser's button is named by the choice alone.** ADR Decision 4 asks for CH82's (and CH85's) accessible name followed by the choice, through `aria-labelledby`, as the drawing has it (`rl-type-n rl-type-v`, `rl-other-n rl-other-v`, `rl-mv-n rl-mv-v`). Today a screen reader hears "LIVES_ON, button" or "the barn, button". Worth doing with the round-2 changes.
2. **`ui/src/pages/explorer/WordRelationships.jsx:300-303`: `setRemoving(null)` runs before the `null` check.** A `send` that answers `null` (a removal already out) would clear the "Removing…" state of the call that is out. `onRemove` and the panel's "Try again" both check `rowBusy` first, and React renders between two clicks, so I found no way to reach it; move the line after the check so the code says what it means.
3. **`WordRelationships.jsx:293-298` and `:330-335`: a refused removal's CH94 panel stays after a later add or move succeeds.** ADR Decision 7 says it "stays until the next change on the tab". `added` and `moved` never clear `removal`. The relationship is still there, so the panel is not false, only stale.
4. **`WordRelationships.jsx:467-468`: with every type filter off, CH74 can show over tables that show no row.** `shownRows` reads the last answer's rows while `tableState` draws X115 (`src/lib/explorerWordRelationships.js:179-181`).
5. **`WordRelationships.jsx:449-465` against `:492`: focus is lost after adding the first relationship or removing the last.** The head row stands at a different place in the empty view and in the tables' view, so React replaces it when the re-read moves between them, and the button or head that had focus goes.
6. **`MoveRelationship.jsx:59`: an open move card's filled button ignores a removal that is out.** So a removal on one row and a move on any row, its own included, can go together. Each answer re-reads and toasts, and the server keeps both writes whole, so nothing breaks; Deviation 7's sentence ("a press on another row could not go") is true only of the row controls.
7. **`ui/src/pages/explorer/ElementsTable.jsx:69`: the form of a new element opens from `location.state` on every mount.** Back to that history entry, or a reload, opens the form again after the element was made.
8. **Looks against the drawing:** CH74 is drawn muted (`explorer.css`, the `.explorer-word-rel-reserved` rule) where the drawing has the body color, and CH8 stays in the head while the form is open, where the drawing hides it. Both small.
9. **No browser check in this round.** Light and Dark, 1024 px, 760 px and the 2 px outline on the head row and the move card's first control were not seen. Look at them on the local stack once Blocking 2 is fixed, as the test plan's "Not covered here" asks.

### Harness friction

1. **A coverage-map row can name a test that does not ask what the criterion says.** The test plan maps AC7 to RC16, but RC16 checks no rule under 1024 px, and the Verification section cannot show that gap, since RC16 failed at Test Design for other reasons. A line in the test-plan template asking that each clause of an AC map to an assertion, not only to a test, would have caught Blocking 2 before Implementation.

## Verdict

**CHANGES_REQUESTED**

The screen is close to the design and well tested: who sees the controls, the form and both choosers, the toasts, the refusals by code, the one-batch move, focus after each outcome, and the words all follow the guide and ADR 0008, and the shared pieces leave stories 4 to 7 as they were. Three items block. The new read offers types its two operations refuse whenever an alias falls outside their input pattern, which this story's own "New element" way on makes easy to reach. The narrow layout AC7 asks for is missing. A refused move keeps its form where AC6 and the drawing make it a panel, with no Deviation saying so.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done`. (Not applicable in round 1: CHANGES_REQUESTED. See round 2.)
- [ ] Completion detection. (Not applicable in round 1. See round 2.)

## Round 2 (2026-12-15): PASS

**Diff:** `git diff 125292b44..07136e945`, one commit, "impl: fix review 1 of relationships". It touches `list-relationship-types.js` and its catalog row, `WordRelationships.jsx`, `MoveRelationship.jsx`, `ChangeFailure.jsx` (a `children` slot), `Chooser.jsx` (`name` and `aria-labelledby`), `GraphChooser.jsx`, `NewRelationshipForm.jsx`, `ElementsTable.jsx`, `explorer.css`, the operation suite (LT8), the page suite (RC5, RC15, RC16, RC17), the story's Deviations ("Fixed after review 1") and the test plan. The implementer's full gate run `20261215T200833Z-11988-1203` (12802 passed, 3 failed, all `router-stream-limit-on-connect`) stands for the rest; I did not run it again, since nothing outside these files changed and the suites below cover them.

### Gates (run by reviewer on `07136e945`)

- The story's suites: `list-relationship-types` 8, `tapestry-explorer-change-lib` 44, `tapestry-explorer-relationships-change` 17, `tapestry-explorer-wiring` 11, `tapestry-explorer-lib` 8, each with 0 failed.
- Every `test/tapestry-explorer*.test.js`, one by one: 62 suites, 745 passed, 0 failed (story connections #5's `tapestry-explorer-word-relationships` among them).
- Every `test/operations/graph/*relationship*` suite as in round 1 (list-relationship-types now 8), and `help-matches-answers` 24, each with 0 failed.
- `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- The UI build (`npm ci`, then `npx vite build` to a scratch dir outside the repo): built in 10.51 s.
- My round 1 repro, `/private/tmp/claude-501/s/050996282270/scratchpad/repro8/types-truth.test.js`, now passes: the read answers `types: ["CITES","DEPENDS_ON"]`, and `has breed` and `PART-OF` are in neither list.
- **The new tests pin the fixes.** In a scratch worktree with round 1's nine code files put back under round 2's tests (removed afterwards), LT2 and LT8 fail, and RC5, RC15, RC16 and RC17 fail; RC17 names NB1 (all three choosers), NB3 (after an add and after a move), NB5 (the head row in one place), NB6 and NB8, and Blocking 2's table class.

### Blocking 1: the read and the operations' input pattern: fixed

- `list-relationship-types.js:88` keeps an alias only when it matches `TYPE_PATTERN`, imported from `_nodes.js`, so the read and the two operations share one pattern. The description and the catalog row now say that such an alias is in neither list and is refused `invalid-input`, and that any other type in neither list is `undeclared-type`. Both sentences are true of the code.
- A row of such a type gets no control and no CH74 (`takes` and `reserved` are both false), which fits: CH74's words are about firmware and the other operations.
- LT8 holds the read and `add-relationship` to each other for both aliases, and checks every listed type against the pattern.

### Blocking 2: the narrow layout: fixed in source

- `explorer.css:2975-3005`: under 1024 px a writer's table (`explorer-rel-change-table`) and its sections are blocks, each row a four-column grid, and the controls cell takes a line of its own (`grid-column: 1 / -1`, `justify-self: start`, left-aligned). The heading row hides the empty controls heading, so it keeps the same four columns. The move row's one cell spans the grid. No rule touches the controls' height, so they stay 44 px. A reader's table has no class and is unchanged.
- RC16 checks the rules and RC17 the class.

### Blocking 3: a refused move: fixed, with one deviation, accepted

- `MoveRelationship.jsx:89`: on a refusal the section holds the CH101 panel alone, with no title, form, filled button or Cancel, as the drawing's "Move refused" has it. The section takes `tabIndex` -1 and focus (`:36-39`), since the button pressed is gone. "Move" again closes it.
- **The deviation:** for `unknown-node` in the add step, the panel keeps a CH97 chooser at its end (`:78-81`, through `ChangeFailure`'s new `children`), and choosing a node turns the panel back into the card with that node chosen and CH97 focused (`chooseAgain`, `:68`). The drawing has no state for this code. I accept it: CH90's own words are "Choose another node", the guide's "A refusal" says the panel carries the way on as a control when there is one, and the add form's CH90 likewise leaves the reader a chooser. The Deviations record it. RC15 pins both shapes and the focus.
- `ChangeFailure`'s `children` default to null, so stories 4 to 7's panels draw as before.

### The non-blocking items

- **NB1:** `ChooserFrame` takes `name`; once chosen, the button is named by its words and then the choice through `aria-labelledby` and a hidden span. CH82, CH85 and CH97 pass it; story 4's chooser passes none, so it is unchanged.
- **NB2:** `setRemoving(null)` now follows the `null` check.
- **NB3:** `added` and `moved` clear `removal`.
- **NB4:** CH74 reads only the rows a card draws (`drawn`, `:471`, by `tableState`'s `rows` mode).
- **NB5, looked at hard.** The empty view and the tables' view are now one tree: the status line, the filter row or a null, the head row, CH74, the form, the strip, then the empty card or the two direction cards, each slot a value or a null. React matches children by place, so the head row stands at the same place in both views and keeps its DOM node, and the focus in it, across a re-read that moves between them. The `reading` and `failed` early returns are unchanged and are reached only with no answer, which a re-read after a change never meets (`hasAnswer` keeps `status` at `in`). Focus is set by `focusTo` in an effect after the render that draws its target, which also fixes CH8 not being drawn while the form is open. The filter row's guard keeps the empty view as it was, X141 and the foot note included; story connections #5's suite (`tapestry-explorer-word-relationships`) passes unchanged. The stand-in renderer cannot show a host element being replaced, which the test plan now says, so RC17 reads the source for the one `{headRow}`.
- **The row key, looked at hard.** Rows are keyed by type, ends and a count among equal ones (`:133`), in place of their index. Keys stay unique inside each table, since the count separates any repeat; the move card's `moving` state is keyed by the same relationship (`keyOf`), so an open card stays with its row when a row above it goes, which is the point. The preview selection keys by relationship as before. I found no screen that relied on the index.
- **NB6:** the move card takes `removing`; its filled button stays disabled and its submit and "Try again" do nothing while a removal goes.
- **NB7:** `ElementsTable` replaces its history entry once, with the same address and the state less `open`, so `focus` and any other key survive. The table's filter box follows a new `location.key` only when the address's filter changes, so the replace leaves it as it was.
- **NB8:** CH74 takes `--text-body`; CH8 is not drawn while the form is open, and Cancel draws it again with focus.

### Round 2 non-blocking

1. **`explorer.css:2975-3005`: setting a table, its sections and its rows to `display: block` and `grid`** can drop the table's roles for some browser and screen-reader pairs (WebKit has done so). If the browser check shows it, `role="table"`, `row`, `columnheader`, `rowheader` and `cell` on the elements bring them back.
2. **A row with no control keeps an empty controls cell**, which under 1024 px takes a line of its own with its padding, so reserved and undeclared rows get a thin empty band. `td.explorer-rel-controls:empty { display: none; }` inside the media rule would remove it.
3. **Still no browser check.** Light and Dark, 1024 px, 760 px, the 2 px outline on the head row and on the refused move's section, and the focus across the empty and tables' views were read from source and the page suite, not seen. Look at them on the local stack before merging.

### Verdict

**PASS.** The three blocking findings are fixed, each with a test that fails on round 1's code, and the eight non-blocking ones are answered. The unknown-node chooser in a refused move's panel is a recorded deviation that follows CH90 and the guide's "way on" rule. The NB5 restructure and the row-key change hold up: the head row keeps its place, earlier suites pass, and I found no regression.

### On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done`; its Linked artifacts already name this review.
- [x] Completion detection: reported in the chat, not here.
