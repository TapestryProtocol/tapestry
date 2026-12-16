# Test Plan: Story 18 — A concept's properties: add, change and remove one

**Story:** `engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0018-a-concepts-properties.md`
**Date:** 2026-12-15

Four suites, 56 tests, all stack-free. Three are new; one existing suite gains one test.

| Suite | Tests | What it holds | Registered |
|---|---|---|---|
| `test/operations/graph/remove-property-dry-run.test.js` (new) | 16: RD1–RD12, RN1–RN4 | `remove-property`'s dry run (criterion 5) and the `node` a refusal carries (ADR Decision 3) | auto: `operations.test.js` expands `test/operations/**` |
| `test/tapestry-explorer-properties-lib.test.js` (new) | 12: PL1–PL12 | the pure rules in `src/lib/explorerChange.js` | `test/registry.js`, after story 7 |
| `test/tapestry-explorer-properties.test.js` (new) | 27: PP1–PP27 | dog's Properties tab rendered in Node: every control, form, card, toast, refusal, focus, narrow window, files and looks | `test/registry.js`, after story 7 |
| `test/tapestry-explorer-change-lib.test.js` (existing) | 1 new: CW10 | the words CH161 to CH195 in `explorerWords.js` equal the words file | already registered |

## Coverage map

Every acceptance criterion has tests; the count per criterion is in the heading row of each group.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| **AC1 Who sees the controls** (9) | | | |
| AC1 | PP1: the owner and an admin see "Add a property" in the head, a row's controls but on the primary property, another author's and a row the writes don't see, the marked field's change alone, CH165 and CH164 | `test/tapestry-explorer-properties.test.js` | page |
| AC1 | PP2: a concept the operations will not change shows one line under the caption, CH162 or CH163, and no control and no CH165 (firmware's, another author's, the owner's own key's with "The instance's owner", none recorded) | same | page |
| AC1 | PP3: any other reader sees the Phase 1 table: no control, not even a disabled one, no CH165, no line, no facts read, the inline widths | same | page |
| AC1 | PP4: while a facts read is out, or after it failed, no control and no line stand; a 401 from it goes to the gate | same | page |
| AC1 | PP5: a writer's table: a sixth column with no heading and no sort, then Preview last; each column's class and no inline width; both copies of a row's controls | same | page |
| AC1 | PL2: propertiesWriter answers none, not-own, firmware or controls, in update-property's order | `test/tapestry-explorer-properties-lib.test.js` | unit |
| AC1 | PL3: propertyRows: the primary property, another author's node and a row outside the writes' tree have no controls; a marked field has change alone | same | unit |
| AC1 | PL6: propertyRows with no facts gives no row a control | same | unit |
| AC1 | PL7: theirsLine: null with no other author's row; CH164's first form for one; its second for two or more, the names joined by "and" | same | unit |
| **AC2 Add a property** (5) | | | |
| AC2 | PP6: "Add a property" opens the form at the top of the card: CH166, focus in Name, CH16 and CH167, CH168 to CH171 in order and as they open, CH172, Cancel (and bird, with no group, is not asked CH171) | `test/tapestry-explorer-properties.test.js` | page |
| AC2 | PP7: Cancel closes the form at once, sends nothing, and focus returns to "Add a property" | same | page |
| AC2 | PP8: adding reads CH173 with every control disabled, and sends one JSON POST of what the form holds | same | page |
| AC2 | PP9: added closes the form, reads both again, lists the row, focuses "Add a property", and toasts CH174; already-exists toasts CH175 with Close alone | same | page |
| AC2 | PL8: addInputs sends concept, name, type and required always; description only when not blank; parent for a group; items for a list | `test/tapestry-explorer-properties-lib.test.js` | unit |
| **AC3 Change a property** (7) | | | |
| AC3 | PP10: "Change breed" opens a card in a row of its own under breed's, spanning every column: CH176, CH177, the values the graph holds, focus on the chosen radio (and a sort keeps the card under breed with what was typed) | `test/tapestry-explorer-properties.test.js` | page |
| AC3 | PP11: saving asks nothing and sends only what changed; updated closes the card, reads again, focuses the control and toasts CH180; unchanged toasts CH181 | same | page |
| AC3 | PP12: Save with nothing changed sends nothing: the card closes, focus goes back to the control, and the toast reads CH181 | same | page |
| AC3 | PP13: what it holds cannot change for a group with properties under it (CH178, many and one) or a marked field (CH179); Required and Description stay open | same | page |
| AC3 | PL4: propertyRows' locked: a group with n properties directly under it, a marked field, else null | `test/tapestry-explorer-properties-lib.test.js` | unit |
| AC3 | PL5: propertyRows' current: type, required and description from the facts, itemsType from the JSON Schema at the property's path; enumerates passed on | same | unit |
| AC3 | PL9: changeInputs sends the property and only what differs from current; nothing differs gives the property alone | same | unit |
| **AC4 What a change did to the elements** (3) | | | |
| AC4 | PP18: after added, updated and removed, CH187 follows the sentence in its paragraph, in its form for n, one and "at least", then CH188 to the Elements tab with Fails, before "See the change"; nothing with 0 | `test/tapestry-explorer-properties.test.js` | page |
| AC4 | PP19: X119 stands while the JSON Schema names fields with no node, and goes after the first change, those fields then rows | same | page |
| AC4 | PL11: failsAddress adds choice=fails to an Elements tab address and keeps every other part, graph included | `test/tapestry-explorer-properties-lib.test.js` | unit |
| **AC5 `remove-property` says first what a removal would take** (12) | | | |
| AC5 | RD1: a dry run of address answers would-remove: address first, then city and street; the elements that still hold it; nothing recorded | `test/operations/graph/remove-property-dry-run.test.js` | operation |
| AC5 | RD2: the removal after a dry run takes exactly what the dry run listed, and reports the same elements | same | operation |
| AC5 | RD3: a dry run takes no lock and writes nothing: its transaction holds reads alone; the removal after it writes | same | operation |
| AC5 | RD4: after the whole dry-run run the graph is as it began, and no change entry was recorded | same | operation |
| AC5 | RD5: each refusal is the same with dryRun as without: marked-field, not-own-node, tangled-tree, unknown-property | same | operation |
| AC5 | RD6: with dryRun, a property whose removal an entry records is already-gone, naming that entry | same | operation |
| AC5 | RD7: a dry run on a concept whose tree catches up: caughtUp as the removal gives it, and the node catching up would make has property null | same | operation |
| AC5 | RD8: without dryRun, and with dryRun false, it removes as before; dryRun "yes" is refused invalid-input | same | operation |
| AC5 | RD9: an admin's dry run on a concept the owner protects answers would-remove; the removal is then held, protected-concept (owner decision 1) | same | operation |
| AC5 | RD10: the declaration takes dryRun, names would-remove, a nullable property, and says what a dry run answers | same | operation |
| AC5 | RD11: the catalog's §2 row and the CLI skill's Remove section say what remove-property's dry run does | same | operation |
| AC5 | RD12: the command takes --dryRun true, and its answer is the route's | same | operation |
| **AC6 Remove a property** (5) | | | |
| AC6 | PP14: "Delete owner…" sends the dry run and opens the confirm card under owner's row: CH55 focused, bars while it is out, then CH56, CH182, CH183, CH58, CH59 and CH60 (and breed's, with nothing under it, has no CH56) | `test/tapestry-explorer-properties.test.js` | page |
| AC6 | PP15: the confirm card's CH183 in its forms for none, one and many; past 10 rows, CH57 | same | page |
| AC6 | PP16: Keep, Esc and the control again close the card, send nothing more, and focus returns to the control | same | page |
| AC6 | PP17: deleting disables the card and reads CH184; removed closes it, reads again, focuses the card's head and toasts CH185; already-gone toasts CH186 (from the dry run and from the delete) | same | page |
| AC6 | PL10: confirmRows lists every removed entry after the first as { name, parent }, ten at most, the rest in more; held is the count still holding | `test/tapestry-explorer-properties-lib.test.js` | unit |
| **AC7 Refused** (9) | | | |
| AC7 | PP20: bad-name and name-in-use stand under Name, bad-description under Description, each with the edge, aria-invalid, aria-describedby problem first, and focus; no panel; everything typed stays | `test/tapestry-explorer-properties.test.js` | page |
| AC7 | PP21: a refusal's panel at the top of the form or card, titled by place: has-properties CH191, marked-field CH192, not-own-node CH51 (or CH54), protected-concept CH47, CH52 with Try again, any other CH43 with CH54 and CH53 | same | page |
| AC7 | PP22: the confirm card's refusals stand in its place under CH50's title: marked-field from the dry run, an admin's held delete (owner decision 1), any other code; Esc keeps | same | page |
| AC7 | PP26: no page shows an operation's own words, a design number or a command name | same | page |
| AC7 | RN1: not-own-node from add-property, update-property and remove-property carries node: its tapestryKey, field name and author | `test/operations/graph/remove-property-dry-run.test.js` | operation |
| AC7 | RN2: marked-field from update-property and remove-property, with dryRun too, carries node: the field's tapestryKey and name, author null | same | operation |
| AC7 | RN3: Refusal keeps node only as { tapestryKey, name, author }, and drops a node with no string tapestryKey | same | unit |
| AC7 | RN4: /docs documents node on a refusal | same | operation |
| AC7 | PL12: answerOf passes node on a refused answer whose body has one, and on no other kind | `test/tapestry-explorer-properties-lib.test.js` | unit |
| **AC8 Looks and reach** (6) | | | |
| AC8 | PP23: one open thing at a time: the add form, a change card and a confirm card close each other, asking nothing (owner decision 6) | `test/tapestry-explorer-properties.test.js` | page |
| AC8 | PP24: focus returns to the copy of the control the window shows: the sixth column's when wide, the one under the field name when narrow | same | page |
| AC8 | PP25: inside a tapestry the controls show, and CH188 keeps the Elements tab's address with choice=fails | same | page |
| AC8 | PP27: the files and props the ADR names, and explorer.css drawn to Properties.dc.html's CSS and the guide's decision 25 | same | files and CSS |
| AC8 | PL1: explorerChange.js stays plain CommonJS with no require, and exports the story's functions | `test/tapestry-explorer-properties-lib.test.js` | unit |
| AC8 | CW10: WORDS holds CH161 to CH195 as the words file gives them: a list for each row with several forms, in its order, else the one string | `test/tapestry-explorer-change-lib.test.js` | unit |

### The owner's six decisions at the ADR gate

| Decision | Held by |
|---|---|
| 1. An admin on a protected concept sees the dry run's card; the real delete is held | RD9 (the operation), PP22 (the page: CH50's title with CH47) |
| 2. Save with nothing changed sends nothing and shows CH181 | PP12, PL9 ("nothing differs") |
| 3. The wider radio spacing and the prose-width box apply only to the property forms | PP27: the scoped rules under `.explorer-property-form` and `.explorer-row-card-box`; the shared `.explorer-radio` keeps `gap: var(--space-1)` and the shared `.explorer-change-form` takes no `max-width` |
| 4. The Preview column stays, last | PP5 (seven headings, Preview seventh) |
| 5. Story 16's ADR adds an `update-property` refusal | not tested here: story 16's |
| 6. One card open at a time | PP23 |

### The ADR's decisions

| ADR decision | Held by |
|---|---|
| 1 and 2, the dry run's input, answer and commit branch | RD1–RD12 |
| 3, a refusal's `node` | RN1–RN4, PL12, PP21 (CH51 from `node`, CH192 from `node.name`), PP22 |
| 4, the three reads (`useProperties`) | PP1 (one describe-concept with `pov: everyone`, one describe-properties), PP3, PP4, PP9, PP11, PP17 (both reads again after each answer, describe-properties once) |
| 5, `propertiesWriter`, `propertyRows`, `theirsLine` | PL2–PL7, PP1, PP2, PP13 |
| 6, the table: sixth column, column classes, `rowAfter`, both copies, focus, one open thing, the card tied to its key | PP5, PP10, PP23, PP24 |
| 7, the add form | PP6–PP9, PL8 |
| 8, the change card | PP10–PP13, PL9 |
| 9, the confirm card | PP14–PP17, PL10 |
| 10, `propertyFailure` | PP20–PP22, PP26 |
| 11, `propertyToast`, CH187, CH188, `failsAddress`, `Toast`'s `more` | PP9, PP11, PP12, PP17, PP18, PP25, PL11, PP27 |
| 12, looks | PP27 |
| 13, words | CW10 |
| 14, story 7 and story 15 pieces | marked [S15] below |

### Tests that depend on story 15 ([S15])

Story 15 ("Make a concept", ADR 0015) is on branch `A12.6-make-a-concept`, not on staging. These tests read one of its shared pieces; the failing message names the piece. Whichever story is built second keeps both sets of props (ADR Decision 14). Built first, this story adds them exactly as ADR 0015 specifies.

| Story 15 piece | Tests |
|---|---|
| `ChangeForm`'s `className` | PP6 (`.explorer-property-form`), PP10 (`.explorer-row-card-box`), PP27 |
| `Toast`'s `tick` (absent from every "Nothing changed" toast) | PP9, PP11, PP12, PP17 |
| `answerOf`'s `input` (which input a refusal names) | PP20 |
| `ChangeFailure`'s `sentence` | PP21 |
| the shared form's looks | not tested here: PP27 tests only this story's own scoped rules; the drawing comparison waits for story 15 (ADR Decision 14) |

From story 7 (#485, merged into this branch): `explorer-control-open`, `.explorer-confirm-list`, `.explorer-confirm-actions`, `answerOf`'s `held.concepts` and `Bars`. The tests use them as they stand.

## Names this plan fixes

The ADR names these functions; the tests pin their shapes, so the Implementer builds to them.

- **`propertiesWriter({ role, authorAs, firmware })`** returns the string `'none'`, `'not-own'`, `'firmware'` or `'controls'`. `authorAs` is describe-properties' `author.as` (`'assistant'`, `'owner'`, `'another'`, `'none'`); `null` or `undefined` means not known yet, so `'none'`.
- **`propertyRows(rows, facts)`** takes list-properties' rows and describe-concept's data, and returns one model per row, keyed by `tapestryKey` (a `Map`, an array of models with `tapestryKey`, or a plain object all pass). Each model has `primary`, `change`, `remove`, `locked` (`{ why: 'group', n }`, `{ why: 'marked' }` or `null`), `current` (`{ type, itemsType, required, description }`, `itemsType` read from the JSON Schema document at the property's path) and `enumerates`.
- **`theirsLine(rows, WORDS)`** returns `null` or CH164's sentence, as a string or as parts whose text joins to it.
- **`addInputs(values, conceptKey)`**, with `values = { name, type, itemsType, required, description, parent }`. The name is sent as typed.
- **`changeInputs(current, values)`**, both `{ type, itemsType, required, description }` (with `property` on `current`). The description is trimmed, `''` takes it out, and `schema: { items: null }` is sent when the property stops being a list.
- **`confirmRows(data, WORDS)`** returns `{ rows: [{ name, parent }], more, held }`.
- **`failsAddress(path)`** returns the address with `choice=fails`.
- **The page's DOM**, per ADR Decisions 6 to 9: `.explorer-change-head` (with `tabIndex={-1}`) holding CP5 then CH7; `.explorer-properties-note` for CH162, CH163 and CH164; the name cell's `.explorer-property-stack`, `.explorer-property-text`, `.explorer-property-cap` and `.explorer-property-under`; the sixth column's `.explorer-property-controls-col` and `.explorer-property-controls`; `tr.explorer-row-card > td[colSpan]`; `.explorer-row-card-box`, `.explorer-row-confirm`, `.explorer-property-form` and `.explorer-change-radios-wrap`.
- **The two radio groups** are fieldsets whose legends read CH168, CH169, CH170 and CH171[0]. Each radio has a label reading X117's, X118's or CH171's words.

## Edge cases

- [x] A group with one property under it reads CH178's form for one, derived whole from the words file's short form (PP13). CH183's form for one is derived the same way (PP15).
- [x] A group with no properties under it (collar) is not locked (PL4).
- [x] A list nested in a group (home's rooms) reads its items' type from the nested JSON Schema path (PL5).
- [x] A property that stops being a list sends `schema: { items: null }` (PL9, PP11).
- [x] The same description with spaces around it is no change (PL9).
- [x] A blank description is not sent on add (PL8, PP8).
- [x] A concept with no group property has no "Where the property goes" question (PP6, bird).
- [x] `name-in-use` at the top level and under a group, with CH194's two place words (PP20).
- [x] A refusal without `node` falls back to CH54 for not-own-node, and to the row's own name for marked-field (PP21).
- [x] `already-gone` from the dry run as well as from the delete (PP17).
- [x] Twelve properties under a group: ten rows, then CH57 "and 2 more" (PP15, PL10).
- [x] `beyond`: CH187's "At least" form (PP18).
- [x] A sort while a card is open keeps the card under its row with what was typed (PP10).
- [x] An unreached write and a 500 both read CH52, and "Try again" resends the same body (PP21).
- [x] The facts read held, failed (500 and no answer) and refused 401 (PP4).
- [x] Inside a tapestry (`?graph=`): the controls show, and CH188 keeps `graph` (PP25, PL11).
- [x] A dry run on a concept whose JSON Schema names a field with no property node (beagle's `size`): `caughtUp` lists it with `property: null`, since a dry run makes no node (RD7).
- [x] `dryRun: "yes"` is refused `invalid-input` (RD8).
- [ ] **Not constructible: `marked-field` on a group above a marked field.** `_fields.js`'s `marksOf` counts only top-level marked fields, so no fixture can put a marked field under a group. The ADR's sentence about it (Decision 9) is untested.
- [ ] **Not constructible: `marked-field` from `add-property`.** Adding a property never refuses with it, so RN2 covers update and remove only.
- [ ] Concept Graph API unavailable: not applicable; every suite is stack-free.
- [ ] Concurrent calls: the operations' locks are earlier stories' tests; RD3 holds that a dry run takes none.

## Not covered, and why

- **Light, Dark and 760 px comparison with the drawing.** ADR Decision 12 gives this to the Implementer, in a browser on states 1 to 13. PP27 pins the CSS values; it cannot see the rendered page. The 44 px targets, the 2 px focus outline and "nothing scrolls sideways at 760 px" come from shared rules this story doesn't change. `test/tapestry-explorer-appearance-a11y.test.js` holds the 760 px floor, the narrow rules and the focus outline's contrast for the Explorer as a whole. No suite measures 44 px targets, so the Implementer's browser check covers them.
- **Owner decision 5** (story 16's `update-property` refusal) belongs to story 16.
- **Live-stack suites.** None written; no test here needs a running stack. No Playwright spec was added, since the page suite reaches every state through the fake graph.

## Test infrastructure

- Test framework: Node built-in runner. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none needed. The operation suite builds its own graph with `test/helpers/propertyGraph.js` (in-memory engine; RD9 on the cypher engine, which the protected-concept guard needs).
- Fixtures:
  - **The operation suite:** tea house's `address` (a group with `city` and `street`), `opened`, `tags`; lamp's `wattage` (a marked field) and `lumens`; cabin and hut for another author's node and a tangled tree; beagle's JSON Schema gains `size` with no property node.
  - **The page suite:** a fake graph served by kind (list-concepts, list-properties, describe-concept, describe-properties, add-property, update-property, remove-property with and without `dryRun`). dog is this instance's own concept with these properties: its primary property, breed, microchip (another author's, `9a410c3d…`), name (a marked field), owner (a group with phone and email), toys (a list) and stray (outside the writes' tree). The other concepts: cat (another author's), relationship type (firmware's), kennel (the owner's own key), barn (no author recorded) and bird (no group property). The fake answers each write as the operation would, including catching up fields with no node.
  - The harness (stand-in router, design-system stubs, window, tree readers, recorded focus) is copied from `test/tapestry-explorer-delete-node.test.js`, with one change: a ref's node has `offsetParent: null` inside the copy of a row's controls the window hides, so PP24 can read which copy takes focus.
- No test writes to any graph, reads brain-tapestry, hardcodes the assistant's pubkey, or names a brain-CLI concept.

## How to run

```
npm test
```

One suite at a time:
```
node test/operations/graph/remove-property-dry-run.test.js
node test/tapestry-explorer-properties-lib.test.js
node test/tapestry-explorer-properties.test.js
node test/tapestry-explorer-change-lib.test.js
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-15 at commit 278847def (branch `A12.9-a-concepts-properties`, staging with delete-a-node #485 merged in):

```
$ node test/operations/graph/remove-property-dry-run.test.js
  FAIL  RD1: a dry run of address answers would-remove: address first, then city and street; the elements that still hold it; nothing recorded
        dry-address must answer 200; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-input","input":"dryRun"}
  FAIL  RD2: the removal after a dry run takes exactly what the dry run listed, and reports the same elements
        dry must answer 200; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-input","input":"dryRun"}
  FAIL  RD3: a dry run takes no lock and writes nothing: its transaction holds reads alone; the removal after it writes
        dry must answer 200; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-input","input":"dryRun"}
  FAIL  RD4: after the whole dry-run run the graph is as it began, and no change entry was recorded
        the path under test ran: dry-address answered would-remove; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-
  FAIL  RD5: each refusal is the same with dryRun as without: marked-field, not-own-node, tangled-tree, unknown-property
        marked with dryRun is refused as without, word for word (ADR tapestry-explorer-change/0018 Decision 1, "Its refusals"); dry 400 {"success":false,"error":"'dryRun' is not an input of graph remo
  FAIL  RD6: with dryRun, a property whose removal an entry records is already-gone, naming that entry
        again-dry must answer 200; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-input","input":"dryRun"}
  FAIL  RD7: a dry run on a concept whose tree catches up: caughtUp as the removal gives it, and the node catching up would make has property null
        dry-stray must answer 200; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-input","input":"dryRun"}
  FAIL  RD8: without dryRun, and with dryRun false, it removes as before; dryRun "yes" is refused invalid-input
        false: removed, its entry recorded; got 400 {"success":false,"error":"'dryRun' is not an input of graph remove-property. Its inputs: property, ruling.","code":"unknown-input","input":"dryRun"}
  FAIL  RD9: an admin's dry run on a concept the owner protects answers would-remove; the removal is then held, protected-concept
        an admin's dry run on lamp answers would-remove, as delete-node's does (owner decision 1; ADR tapestry-explorer-change/0018 Decision 1); got 400 {"success":false,"error":"'dryRun' is not an in
  FAIL  RD10: the declaration takes dryRun, names would-remove, a nullable property, and says what a dry run answers
        RD10 (ADR tapestry-explorer-change/0018 Decisions 1 and 2, Implementation notes): dryRun: an optional boolean; got undefined; outcome's enum is removed, already-gone, would-remove; got ["remov
  FAIL  RD11: the catalog's §2 row and the CLI skill's Remove section say what remove-property's dry run does
        RD11 (ADR tapestry-explorer-change/0018 Implementation notes, Server): remove-property's §2 row names `dryRun?`; remove-property's §2 row names `would-remove`; remove-property's §2 row name
  FAIL  RD12: the command takes --dryRun true, and its answer is the route's
        the command exits 0; got 1 {
  FAIL  RN1: not-own-node from add-property, update-property and remove-property carries node: its tapestryKey, field name and author
        RN1 (ADR tapestry-explorer-change/0018 Decision 3): add-not-own's refusal carries node {"tapestryKey":"a09f5831-573d-4bdc-a8ff-db18a499273f","name":"name","author":"eeeeeeeeeeeeeeeeeeeeeeeeeee
  FAIL  RN2: marked-field from update-property and remove-property, with dryRun too, carries node: the field's tapestryKey and name, author null
        RN2 (ADR tapestry-explorer-change/0018 Decision 3): upd-marked's refusal carries node {"tapestryKey":"39a461f4-b891-43e6-8ec0-31ea4bb99006","name":"wattage","author":null}; got undefined; real
  FAIL  RN3: Refusal keeps node only as { tapestryKey, name, author }, and drops a node with no string tapestryKey
        RN3 (ADR tapestry-explorer-change/0018 Decision 3): a node is kept as its three fields alone; got undefined; name and author missing are null; got undefined; a name or author that is not a str
  FAIL  RN4: /docs documents node on a refusal
        the refusal schema documents node: an object with tapestryKey, name and author (ADR tapestry-explorer-change/0018 Decision 3: REFUSAL_SCHEMA.node); got null 
operations: graph remove-property, dry run: 0 passed, 16 failed, 0 skipped

$ node test/tapestry-explorer-properties-lib.test.js
  FAIL  PL1: explorerChange.js stays plain CommonJS with no require, and exports the story's functions
        PL1: explorerChange.js exports no function propertiesWriter, propertyRows, theirsLine, addInputs, changeInputs, confirmRows, propertyFailure, propertyToast, failsAddress (ADR tapestry-explorer
  FAIL  PL2: propertiesWriter answers none, not-own, firmware or controls, in update-property's order
        PL2: explorerChange.js exports no function propertiesWriter (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL3: propertyRows: the primary property, another author's node and a row outside the writes' tree have no controls; a marked field has change alone
        PL3: explorerChange.js exports no function propertyRows (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL4: propertyRows' locked: a group with n properties directly under it, a marked field, else null
        PL4: explorerChange.js exports no function propertyRows (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL5: propertyRows' current: type, required and description from the facts, itemsType from the JSON Schema at the property's path; enumerates passed on
        PL5: explorerChange.js exports no function propertyRows (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL6: propertyRows with no facts gives no row a control
        PL6: explorerChange.js exports no function propertyRows (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL7: theirsLine: null with no other author's row; CH164's first form for one; its second for two or more, the names joined by "and"
        PL7: explorerChange.js exports no function theirsLine (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL8: addInputs sends concept, name, type and required always; description only when not blank; parent for a group; items for a list
        PL8: explorerChange.js exports no function addInputs (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL9: changeInputs sends the property and only what differs from current; nothing differs gives the property alone
        PL9: explorerChange.js exports no function changeInputs (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL10: confirmRows lists every removed entry after the first as { name, parent }, ten at most, the rest in more; held is the count still holding
        PL10: explorerChange.js exports no function confirmRows (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL11: failsAddress adds choice=fails to an Elements tab address and keeps every other part, graph included
        PL11: explorerChange.js exports no function failsAddress (ADR tapestry-explorer-change/0018, Implementation notes, "Shared rules")
  FAIL  PL12: answerOf passes node on a refused answer whose body has one, and on no other kind
        PL12 (ADR tapestry-explorer-change/0018 Decisions 3, 10 and 11): refused not-own-node keeps its node; got {"kind":"refused","code":"not-own-node"}; refused marked-field keeps its node; got {"k
  0 passed, 12 failed

$ node test/tapestry-explorer-change-lib.test.js   (CW8 is the new test; CL1 to CW6 pass)
  FAIL  CW8: WORDS holds CH160 to CH194 as the words file gives them: a list for each row with several forms, in its order, else the one string
        CW8 (ADR tapestry-explorer-change/0018 Decision 13): WORDS has no CH160; WORDS has no CH161; WORDS has no CH162; WORDS has no CH163; WORDS has no CH164; WORDS has no CH165; WORDS has no CH166;
  32 passed, 1 failed

$ node test/tapestry-explorer-properties.test.js
  FAIL  PP1: the owner and an admin see "Add a property" in the head, a row's controls but on the primary property, another author's and a row the writes don't see, the marked field's change alone, CH
        PP1 (owner; story AC1; ADR tapestry-explorer-change/0018 Decisions 4 to 6): "Add a property" (CH7) in the card; breed: "Change breed" named "Change breed, a property of dog" (CH160); breed: "D
  FAIL  PP2: a concept the operations will not change shows one line under the caption, CH162 or CH163, and no control and no CH165
        PP2 (relationship type; story AC1; ADR tapestry-explorer-change/0018 Decision 5): one line under the caption: "The concept relationship type comes with the firmware, so only reinstalling firmw
  PASS  PP3: any other reader sees the Phase 1 table: no control, not even a disabled one, no CH165, no line, no facts read, the inline widths
  FAIL  PP4: while a facts read is out, or after it failed, no control and no line stand; a 401 from it goes to the gate
        PP4 (held; ADR tapestry-explorer-change/0018 Decision 4): the page asks describe-concept; got 0 reads; once it answers, the controls show
  FAIL  PP5: a writer's table: a sixth column with no heading and no sort, then Preview last; each column's class and no inline width; both copies of a row's controls
        PP5: breed's row has "Change breed, a property of dog"
  FAIL  PP6: "Add a property" opens the form at the top of the card: CH166, focus in Name, CH16 and CH167, CH168 to CH171 in order and as they open, CH172, Cancel
        PP6: the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSortRequiredSo
  FAIL  PP7: Cancel closes the form at once, sends nothing, and focus returns to "Add a property"
        PP7: the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSortRequiredSo
  FAIL  PP8: adding reads CH173 with every control disabled, and sends one JSON POST of what the form holds
        PP8: the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSortRequiredSo
  FAIL  PP9: added closes the form, reads both again, lists the row, focuses "Add a property", and toasts CH174; already-exists toasts CH175 with Close alone
        PP9: the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSortRequiredSo
  FAIL  PP10: "Change breed" opens a card in a row of its own under breed's, spanning every column: CH176, CH177, the values the graph holds, focus on the chosen radio
        PP10: breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP11: saving asks nothing and sends only what changed; updated closes the card, reads again, focuses the control and toasts CH180; unchanged toasts CH181
        PP11: breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP12: Save with nothing changed sends nothing: the card closes, focus goes back to the control, and the toast reads CH181
        PP12: breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP13: what it holds cannot change for a group with properties under it (CH178) or a marked field (CH179); Required and Description stay open
        PP13 (owner): owner's row holds "Change owner", named "Change owner, a property of dog" (CH160)
  FAIL  PP14: "Delete owner…" sends the dry run and opens the confirm card under owner's row: CH55 focused, bars while it is out, then CH56, CH182, CH183, CH58, CH59 and CH60
        PP14: owner's row holds "Delete owner…", named "Delete owner, a property of dog…" (CH161)
  FAIL  PP15: the confirm card's CH183 in its forms for none, one and many; past 10 rows, CH57
        PP15 (0): breed's row holds "Delete breed…", named "Delete breed, a property of dog…" (CH161)
  FAIL  PP16: Keep, Esc and the control again close the card, send nothing more, and focus returns to the control
        PP16 (keep): owner's row holds "Delete owner…", named "Delete owner, a property of dog…" (CH161)
  FAIL  PP17: deleting disables the card and reads CH184; removed closes it, reads again, focuses the card's head and toasts CH185; already-gone toasts CH186
        PP17: owner's row holds "Delete owner…", named "Delete owner, a property of dog…" (CH161)
  FAIL  PP18: after added, updated and removed, CH187 follows the sentence in its paragraph, in its form for n, one and "at least", then CH188 to the Elements tab with Fails, before "See the change"; 
        PP18: breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP19: X119 stands while the JSON Schema names fields with no node, and goes after the first change, those fields then rows
        PP19: breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP20: bad-name and name-in-use stand under Name, bad-description under Description, each with the edge, aria-invalid, aria-describedby problem first, and focus; no panel; everything typed stay
        PP20 (bad-name): the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSo
  FAIL  PP21: a refusal's panel at the top of the form or card, titled by place: has-properties CH191, marked-field CH192, not-own-node CH51 (or CH54), protected-concept CH47, CH52 with Try again, any
        PP21 (has-properties): breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP22: the confirm card's refusals stand in its place under CH50's title: marked-field from the dry run, an admin's held delete (owner decision 1), any other code; Esc keeps
        PP22: owner's row holds "Delete owner…", named "Delete owner, a property of dog…" (CH161)
  FAIL  PP23: one open thing at a time: the add form, a change card and a confirm card close each other, asking nothing
        PP23: the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSortRequiredS
  FAIL  PP24: focus returns to the copy of the control the window shows: the sixth column's when wide, the one under the field name when narrow
        PP24: breed's row holds "Change breed", named "Change breed, a property of dog" (CH160)
  FAIL  PP25: inside a tapestry the controls show, and CH188 keeps the Elements tab's address with choice=fails
        PP25 (ADR tapestry-explorer-change/0018 "Inside a tapestry", Decision 11): the controls show inside a tapestry (story open question 6)
  FAIL  PP26: no page shows an operation's own words, a design number or a command name
        PP26: the Properties card's head holds "Add a property" (CH7); the card reads "The fields an element of the concept dog can have, each as a property node.Field nameA to ZJSON typeSortRequiredS
  FAIL  PP27: the files and props the ADR names, and explorer.css drawn to Properties.dc.html's CSS and the guide's decision 25
        PP27 (ADR tapestry-explorer-change/0018 Decisions 6 to 12, Implementation notes; owner decisions 3 and 4): ui/src/pages/explorer/useProperties.js exists; ui/src/pages/explorer/NewPropertyForm.
  1 passed, 26 failed
```

Every failure is a piece story 18 adds: the dry run is not an input yet, a refusal carries no node, explorerChange.js lacks the nine functions, WORDS lacks CH160 to CH194, and the Properties tab has no control, read, card or rule. None is an import error, a typo or a harness fault. PP3 passes today and stays as a guard: it fails only if the build shows a writer's piece to any other reader. The drawing's cited lines all hold (PP27 checks them).

Existing suites on the same commit, with the new tests in place: the other 61 suites in `test/tapestry-explorer-*.test.js` give 716 passed and 1 failed, the one failure being the new CW8, and graph add-property 22/22, update-property 14/14, remove-property 11/11, list-properties 18/18, describe-properties 7/7, the agent-through-CLI properties suite 1/1, help-matches-answers 24/24, catalog-counts 15/15 and declare-shared 14/14 pass. scripts/harness-lint.sh: clean (0 violations).

## Changed during implementation

The Implementer reported four test-side defects and did not edit any test. The Tester judged each one; all four were faults in the tests, not in the build. Fixed 2026-12-15 on top of 5e6a6454f.

| # | Where | What was wrong | Fix |
|---|---|---|---|
| 1 | `test/tapestry-explorer-properties.test.js`, the shared toast check (`toastCheck`) | "Close is the toast's last control" listed every button and then every link, then took the last. A toast with a link ("See the change", CH188) failed although Close is last on screen. This hit PP9, PP11 and PP17, and their later checks (the tick, "Saved." in bold) never ran. | List the toast's buttons and links together, in tree order, which is screen order. The later checks now run and pass; the tick is read from `.explorer-toast-tick`, the class `Toast.jsx` draws, so the "no tick" cases are real checks. |
| 2 | same file, PP14's top-to-bottom order | Each piece was searched for from the top of the card, so CH59 "Delete owner" was found inside the title CH55 "Delete owner?", before the list. | Search each piece onward from the one before it; a piece out of order is then not found at all, and the test fails. |
| 3 | same file, PP20's bad-name case | Expected CH193 raw, with its `**` bold marks. The page shows it bold, so the text has no marks; the neighbouring cases already used `plain()`. | `plain(W().CH193)`. |
| 4 | `test/tapestry-explorer-wiring.test.js`, S4's addresses | Test Design never added this story's two new writes to the Explorer's allowed addresses, so S4 failed on a correct build. `update-property` was already listed (story 6). | Added `/api/tapestry/graph/add-property` and `/api/tapestry/graph/remove-property`, with a comment citing ADR 0018 Decisions 4, 7 and 9. |

No assertion was weakened: each fix makes the test read what it always meant to read.

**After merging staging's sets story (story 9), review 1.** Story 9 took the words id CH160 (a set's "already-unlinked" toast) and named its words test CW8, both on its own branch. This story's "Change {property}" moved from CH160 to CH195, and its words test from CW8 to CW9; the strings did not change. **Review 2, after merging staging's move-an-element (story 10):** story 10 had named its own words test CW9, so this story's became CW10. The rows above now read CW10 and CH161 to CH195. The failing run recorded under "Verification" is left as it ran, with the old names.

**After merging staging's sets story (story 9), PP27 re-aimed.** Story 9 owns the shared table's `rowAfter(row, colSpan)` contract: `ExplorerTable` passes the column count and the caller returns the whole `<tr>`. So `PropertiesTable.jsx` draws `tr.explorer-row-card` itself, and `ExplorerTable.jsx` no longer names that class. PP27 still required the class in `ExplorerTable.jsx`, so the test was stale. It now checks that `ExplorerTable` takes `rowAfter` and that `PropertiesTable.jsx` uses `rowAfter` and draws `explorer-row-card`. That the card's one cell spans every column, Preview included, stays PP10's check on the rendered page (`colSpan` equals the header's cell count), which is stronger than reading the source. The Tester also checked the Implementer's renames in 55452256a (CH160 to CH195 in both test files, CW8 to CW9, since renamed CW10): the strings are unchanged, CW10 covers CH161 to CH195 with CH195's two forms counted, and CH160 is left to story 9's own words test; each test keeps its intent.
