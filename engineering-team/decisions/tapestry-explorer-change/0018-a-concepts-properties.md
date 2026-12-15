# ADR 0018: A concept's properties: add, change and remove one

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md`

**Decided by the owner, 2026-12-15:** as recommended — (1) an admin on a protected concept sees the delete preview, and the real delete is refused with the protection panel, as deleting a node does; (2) Save with nothing changed sends nothing and shows "Nothing changed" (CH181); (3) the drawing's wider spacing and prose-width box apply to the property forms only, so stories 4 to 6 stay as built; (4) the Preview column stays, as the last column; (5) for story 16: its ADR adds an `update-property` refusal for changing a property that takes its values from a concept to a type that cannot name an element; (6) one card open at a time on the Properties tab.

## Context

Story 18 puts the three property writes on a concept's Properties tab (B9): "Add a property" (CH7) at the card's head, and "Change {property}" (CH160) and "Delete {property}…" (CH161) on each row. A delete first shows what goes, from a dry run that `remove-property` does not have yet and gains here. Story 16 (Loom A12.9 part 2) adds "Choose a concept" and "Stop taking values from {source}" to the same table later.

**What binds.** The story's eight criteria. The design guide's subsection "A concept's properties, and where a property's values come from" (decisions 25 to 32, approved by the owner 2026-12-15). Words CH160 to CH194, with CH7, CH16, CH26, CH27, CH32, CH34, CH43, CH47, CH50, CH51, CH52 to CH60, CH64, CH109, X117, X118 and X127 as they stand. The drawing `product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html`: seventeen states, Light, Dark and 760 px, of which states 1 to 13 are this story's (states 14 to 17 are story 16's). Every look in this ADR points at that drawing's CSS rather than restating it (ledger `2026-12-15-restated-design-loses-details`).

**What the three writes do** (`src/operations/catalog/graph/add-property.js`, `update-property.js`, `remove-property.js`, all on `_properties.js`).
- **Access** `owner-and-admins`. Each locks the concept's header, brings the concept's property nodes in line with its JSON Schema when they aren't (catching up, `caughtUp`), makes its own change, rebuilds the JSON schema node in the same transaction, records a change entry and signs nothing.
- **Refused every time, before the input matters** (`P.load`, step 4): `not-own-concept` when the header's author is not the instance's assistant (the owner's own key counts as another author here), then `firmware-concept`.
- **Refused by what the write would touch** (`P.commit`, steps 7 to 9): `not-own-node` for a property node it would rewrite or take out whose author is not the assistant or the owner; `marked-field` for a write that would take out a marked field, a property one hangs under, or change a marked field's type or its list's item type; `bad-schema` or `schema-too-large` for the document it would leave. `update-property` also refuses `has-properties` for a type other than object on a property with properties under it. Each throws its message alone: the refusal carries no field that names the node.
- **The report** (`P.reportOf`): every answer but `already-gone` carries `elements`, each element judged before and after. `stoppedFitting.count` counts those that fitted before and not after; `beyond` says the concept has more than the 10,000 judged; `stillHold.count` counts those whose JSON still holds a value at a removed place.
- **`remove-property` has no dry run.** `commit` plans and checks everything before its first write ("Everything is planned and checked before anything is written, so a refusal changes nothing"), then writes (step 10), then checks what it wrote against its concepts (step 11), then reports (step 12).
- **The write path** (`src/operations/write.js`) records an entry only when `apply` answers changes, and judges a guarded caller's write against the protected concepts only then. So a dry run that answers `changes: []` is never held with `protected-concept`, as ADR 0001's and ADR 0007's dry runs of `delete-node` are not.

**What the page reads today.** `PropertiesTable.jsx` reads `list-properties` (`concept`, `pov=everyone`, every page). Each row is the read conventions' node (`tapestryKey`, `name`, `address`, `author`, `own`) with `primary`, `parents`, `type`, `required`, `description` and `valuesFrom`, plus `schemaFields.withNoNode` for X119. `own` is true for the assistant's key, the owner's key, or no author: the same test `not-own-node` applies (`_nodes.js` `whoseNode`, through `R.nodeOf`). It does not say whether a field is marked, nor anything about the concept's header.

`describe-concept` (`owner-and-admins`, already read by the new-element form) answers, for the concept:
- `firmware` (`K.isFirmware`, the operations' own test) and `author`;
- `properties[]`, the property tree **as the writes read it** (`P.treeOf`, the primary property left out, tangled nodes left out), each `{ property, name, path, type, required, description, marked, enumerates }`. `marked` comes from `_fields.js`'s `marksOf`, the function `commit` refuses `marked-field` by. It is null when the concept has no primary property, or more than one;
- `schema.document`, from which a list's item type can be read at a property's path.

`describe-properties` on the header answers `author.as` (`assistant`, `owner`, `another`, `none`), as ADR 0006 uses it for CH70 and CH71.

**Measured on brain-fresh** (read only, `docker exec brain-fresh curl`, this branch's server, 57 concepts):

| Read, on the concept **dog** | Time, two runs |
|---|---|
| `list-properties?pov=everyone&limit=200` | 0.03 s, 0.02 s |
| `describe-concept?pov=everyone` | 0.06 s, 0.04 s |
| `describe-properties` on the header | 0.009 s, 0.008 s |

Across all 57 concepts, `describe-concept` found no marked field, no property under a group, and one property with a source (**person**'s `partner`). Every concept not from the firmware had its tree in line with its JSON Schema. No tapestry is kept (`list-tapestries` answers none). So the marked, nested, another-author and inside-a-tapestry states need fixtures to be tested.

**Inside a tapestry** (the story's open question 6). The Explorer keeps `?graph=<tapestry>` on a concept's page, and `PropertiesTable` reads `list-properties` by the concept alone: the tab lists every property node of the concept whatever tapestry is in view. A property added there therefore shows there. `ElementsTable` shows "New element" inside a tapestry for the same reason. This is read from the code; it was not tried in a browser, since brain-fresh keeps no tapestry.

**What `update-property` does to a property with a source** (the question story 16 depends on). It does not look at the ENUMERATES link (`_properties.js` and `update-property.js` never read it), so it changes the type of a property with a source to any of the seven, and the link stays. After a change to a type that cannot hold a reference (not text, not a list of text), an element value is refused by one rule or the other: by `element-fits-schema` when it is a reference, and by `enumerated-value-allowed` when it is not one. Only a missing value or null passes. This is read from the code, not run. This ADR leaves the operation as it is (see "Out of scope") and recommends story 16's ADR decide it.

**The stories in flight.**
- **Story 7, "Delete a node"** (PR #485, ADR 0007) is merged into `nousclawds4/staging` but not into this branch, which is 11 commits behind it. It adds `explorer-control-open`, `.explorer-confirm-list`, `.explorer-confirm-actions`, `ConfirmDelete.jsx`, `answerOf`'s `held.concepts`, `useChange`'s `keepToast` and `show(toast, { path })`.
- **Story 15, "Make a concept"** (ADR 0015, branch `A12.6-make-a-concept`, being built) changes the shared form's looks once for every form (its owner decision 1, Decision 12's table). It also adds `ChangeForm`'s `className`, `ChangeFailure`'s `sentence`, `Toast`'s `tick`, `answerOf`'s `input` and `holder`, and `holder` on a refusal. That branch has already merged staging, so it holds #485 too.

**Concepts touched.** Oriented on brain-fresh with `/api/concept-graph/summaries`, then `/node/<handle>/neighbors` for `property` and `neo4j-property`, then `/node/<handle>` for `neo4j-property`. Each handle takes the instance's assistant key, resolved at runtime and never written in code.
- `39998:<SBA>:concept-header`: the concept whose properties change.
- `39998:<SBA>:property`: each property added, changed or removed is an element of it. The concept's Properties Set, under property's superset, follows each write.
- `39998:<SBA>:json-schema`: the concept's JSON Schema, rebuilt in the same write.
- `39998:<SBA>:neo4j-property`: its set "Neo4j properties that are also fields" holds the marked fields. It is read, never changed.

No concept's definition changes.

## Options considered

The two questions that shape the design are how the page knows, before a press, which controls a row takes, and how `remove-property` says what a removal would take.

### Option A: the facts from reads that exist, and a dry run inside `commit`

- **The facts.** For a writer, the tab reads `describe-concept` and `describe-properties` beside `list-properties`, and joins them to the rows by tapestryKey. They give the firmware flag, the header's author, which fields are marked, which properties sit under each group, the writes' own tree, and the current values a change card opens with.
- **The dry run.** `remove-property` takes `dryRun`. `commit` runs its plan and every check as today, skips the writes, runs the check of what it would write in memory, runs the report, and answers `would-remove` with `changes: []`.
- **The refusals name their node.** `not-own-node` and `marked-field` from `commit` carry `node`, so CH51 and CH192 name the node the operation found.
- **The page** builds new property pieces on story 4's shared ones.
- **For it.**
  - No read changes its answer.
  - Each fact comes from the function the operation itself uses: `isFirmware`, `marksOf`, `treeOf`, and the runtime assistant key.
  - The dry run runs the very plan and checks the removal runs, so its list and its refusals are the removal's (criterion 5).
  - It follows the catalog's dry-run shape: an input, a `would-` outcome, no lock, nothing recorded.
- **Against it.**
  - Two more reads on a writer's Properties tab, about 0.05 s together on brain-fresh, and no row controls until they answer.
  - `commit` gains a branch that a later change must keep alike in both modes.

### Option B: one richer read, `list-properties` carrying the facts

- **What it is.** `list-properties` gains `marked` and a child count per row, and `firmware` and the header's author `as` per answer. The page reads one thing.
- **For it.** One read, and the controls come with the rows.
- **Against it.**
  - It changes a read's contract for one screen: its catalog row, its suite and the skill text.
  - The read's walk is not the writes' tree. A row the walk reaches that the writes don't see, a tangled node for example, would still get controls the operation refuses every time.
  - It would give the catalog two words for authorship, `own` (which counts the owner's key) and the author's `as` (which doesn't). That is the confusion ADR 0006 rejected the same option for.

### Option C: the dry run as "write, then roll back"

- **What it is.** The write path runs a `dryRun` call in full, then throws a marker so the transaction rolls back, and answers what the write would have answered.
- **For it.** It is faithful in every detail, step 11 on new nodes and the protected-concept hold included.
- **Against it.**
  - `graph batch` runs its steps in one shared transaction, so a dry run there would roll back the whole batch, or would need a refusal of its own.
  - It takes the header's lock and writes, then undoes the writes. A dry run is meant to take no lock and write nothing (ADR 0001, `_removal.js`).
  - It adds a second dry-run mechanism to the write path for one operation.

## Decision

We chose **Option A**. It is the only option in which every control's presence, and the confirm card's list, comes from the operations' own functions, with no read's contract changed. What we trade away is two reads on a writer's tab, and a `commit` with two modes. Option B is the way on if the reads' wait is ever judged a problem.

### Decision 1: `remove-property` takes `dryRun` (criterion 5)

**The input.** `dryRun` (optional boolean): `{ schema: { type: 'boolean' }, description: 'true: change, lock and record nothing, and answer what the same call would take (would-remove); a removal the call would refuse is refused the same' }`. `repeatKey` stays `['property']`. Only `inputs.dryRun === true` is a dry run.

**The steps with `dryRun: true`.**
1. `requireInstalled` and `conceptOfProperty` as today. No property node is the repeat, `already-gone` or `unknown-property`, as today.
2. No `S.lockNode`.
3. `P.load`, `rec0` and `rec1`, and the target section, as today.
4. `P.commit(tx, read, st, { target, frame, dryRun: true })` (Decision 2).
5. The answer: `outcome: 'would-remove'`, with `removed`, `caughtUp`, `filledIn`, `elements`, `letterOutOfDate` and `cacheOutOfDate` as the removal would answer them, `removal: null` and `propertiesSet: null`. `changes: []`, so the write path answers `change: null`.

**Its refusals.** Every refusal the removal gives, the dry run gives at the same step, with the same code and message: `not-installed`, `unknown-property`, `not-own-concept`, `firmware-concept`, `no-primary-property`, `not-wrapped`, `unreadable-schema`, `tangled-tree`, `not-own-node`, `marked-field`, `bad-schema`, `schema-too-large`, `no-free-address`, and a rule's refusal from the check of what it would write. There is no `blocked` outcome: nothing in `remove-property`'s way is a reason rather than a refusal.

**What a dry run does not judge.**
- The write path's `protected-concept` hold, since the dry run answers no changes. An admin's dry run on a protected concept answers `would-remove`, and the removal is then held, as ADR 0007's table has it for `delete-node`.
- A property node that catching up would make, in the check of what it would write, since it has no key yet. A removal's own change makes no node; only catching up can.

**The answer's schema.**
- `outcome`'s enum becomes `['removed', 'already-gone', 'would-remove']`.
- `propertiesSet`'s description adds "null for a dry run, which aligns nothing".
- `P.PROPERTY.property` becomes `nullable`, described "null in a dry run for a node catching up would make, which has no key yet". Every other answer still always gives a string.
- `removal`'s description adds "null for would-remove".
- The description gains a paragraph after the first: call it with `dryRun: true` first, and it changes, locks and records nothing and answers `would-remove` with what would go (`removed`) and the elements that still hold a value there (`elements.stillHold`), or the refusal the removal would give.

**Without `dryRun`.** Every step, refusal and answer is as today. Command-line callers read what they read before.

### Decision 2: `commit` plans the same in both modes

`P.commit(tx, read, st, { target, frame, dryRun = false })`:
- Steps 7 to 9 run as today: the plan, `not-own-node`, the marks, the new document's problem, and the addresses for the nodes it makes, so `no-free-address` is found in both modes.
- **With `dryRun`:**
  - it skips "the writes (step 10)": no `wholeNodeOf`, no delete, no make, no tag write, no `alignPropertiesSet` (`ps` is null);
  - it runs step 11 over `rewritten` and `coreWrites` only, the nodes that have a key. `afterByKey` and `beforeByKey` are built from them, as today;
  - it runs step 12 (`reportOf`) as today, with `after = asRead(newDoc)` and the same `removedPaths`;
  - it returns `changes: []`, and the same `caughtUp`, `own`, `filledIn`, `elements`, `letterOutOfDate`, `cacheOutOfDate` and `now`. A node catching up would make has `property: null` in `now` (Decision 1).
- Its header comment names this story and ADR beside ADR graph-operations-first-slice/0018.

`add-property` and `update-property` don't pass `dryRun` and are unchanged.

### Decision 3: the refusals that name a node carry it

- In `commit`, the `not-own-node` refusal passes `{ node: { tapestryKey: theirs.key, name: theirs.field, author: theirs.facts.author } }`. `labelOfRec(theirs)` is what its message names today.
- The `marked-field` refusal passes `{ node: { tapestryKey: m.node, name: m.field, author: null } }`.
- `Refusal` (`src/operations/refusal.js`) copies `extra.node` when it is a plain object with a string `tapestryKey`. It keeps only `tapestryKey`, `name` (a string or null) and `author` (a string or null). The header comment lists `node`.
- `src/operations/openapi.js` `REFUSAL_SCHEMA` documents `node`.
- The messages, codes and statuses are unchanged. A refusal body gains one key, which the command line prints as one more line.
- **`answerOf`** (`explorerChange.js`) passes `node` on a `refused` answer when the body has one, beside story 15's `input` and `holder`. Its kinds are unchanged.

Why not find the node on the page: `not-own-node` can come from the property, from one under it, from its parent (whose required list a change rewrites), or from catching up. A page guess could name the wrong node; CH51 then says who may change what, wrongly.

### Decision 4: what a writer's tab reads, and when

**Who.** `canChange('owner-and-admins', role)`, with `role` from the outlet context (`ConceptPage` already passes it). Any other reader gets today's table, unchanged, and none of the reads below.

**The reads.** All three are made by the new hook `useProperties(concept, role, onReadStatus)`:
- `list-properties` as today (`useReadAll`): the rows.
- `describe-concept?concept=<key>&pov=everyone` (`useReadOne`): the facts. It is read again after every change answer of the tab, beside `list-properties`'s `retry()`, and after a refusal by a rule that would refuse the same press again (Decision 10).
- `describe-properties?node=<key>` (`readAnswer`), once: the header's `author.as`.

A 401 or a 403 from any of them goes to `onReadStatus`. Any other failure of the two facts reads leaves the facts unknown.

**While a facts read is out, or after it failed,** no control shows and no line about the concept stands. The table shows as today. This matches ADR 0007: a control shows only once the page knows the operation would take it.

### Decision 5: who sees what (criterion 1), pure, in `explorerChange.js`

**`propertiesWriter({ role, authorAs, firmware })`** answers one of these, in `update-property`'s own order:
1. `none` when `canChange` fails, or the author is not known yet;
2. `none` when `authorAs === 'none'`: the operation refuses it, and CH163 has no author to name (ADR 0006's call for CH70, approved by the owner);
3. `not-own` when `authorAs` is `owner` or `another`: CH163, `{author}` from `authorWords` (ADR 0006);
4. `firmware` when `firmware`: CH162;
5. otherwise `controls`.

The line stands under the caption, in the drawing's `.pp-note`.

**`propertyRows(rows, facts)`** gives each `list-properties` row its model, by tapestryKey:
- `primary`: no controls. Under its name, the caption CH165, on a `controls` table only. Other readers, and the firmware and not-own tables, show no caption (the drawing's states 2 and 3).
- **Another author's node** (`own === false`): no controls.
- **A row the writes don't see** (not among `facts.properties`): no controls. The operation answers `unknown-property` or `tangled-tree` for it every time.
- **Otherwise** `change: true`, and `remove: !marked`. A marked field has "Change {property}" alone (CH161's "whose field is not marked").
- **`locked`**, what the change card shows in place of the type's radio buttons:
  - `{ why: 'group', n }` when the property's type is `object` and `n > 0` properties sit directly under it, counted from `facts.properties` paths (one more key, same prefix). That is `update-property`'s own count, `P.childrenOf`;
  - `{ why: 'marked' }` when `marked`. `mark-field` marks only a plain type or a list of one (`_fields.js`, `PLAIN_TYPES`), so the two never meet;
  - otherwise null.
- **`current`**, what the change card opens with: `type`, `required` and `description` from `facts.properties`, and `itemsType`, read from `facts.schema.document` at `properties[<concept key>]` then the property's `path`, then `.items.type`. The concept key is `facts.concept.key`. Null when none is there.
- **`enumerates`** from `facts.properties`, kept for story 16. Story 18 draws nothing from it.

**`theirsLine(rows, WORDS)`** gives CH164, or null:
- one another-author row: the first form, `{author}` its key cut to 8 and "…", as CH70's key is cut;
- two or more: the second form, the field names joined by "and".

It stands under the caption on a `controls` table, after any line from `propertiesWriter`. The drawing places it as a `.pp-note` (state 1).

**What is not predicted.** `has-properties` for a tree that catching up would change, `not-own-node` for a node a change touches beyond the row's own, a marked field under a group about to be deleted (the guide's case for the dry run's panel), and the stored-shape refusals. Each comes back after the press as its panel. Predicting them would copy the operation's rules into the page (ADR 0006 Decision 2, the same call).

### Decision 6: the table

**The columns, for a `controls` table.**
- The five columns, then a sixth with no heading and no sort, its cells the two controls. Then the Preview column, as today.
- The widths are the guide's decision 25, set in CSS rather than inline, so that under 1024 px they can return to Phase 1's. Each column gets a class `explorer-prop-col-<key>` (searched: no rule or JSX names one). The sixth column's class is `explorer-property-controls-col`.
- Other tables keep their inline widths.

**`ExplorerTable.jsx` gains three things,** each off by default, so every other table is unchanged:
1. a column's `className`, added to its `th` and to each of its cells, the row-header cell included;
2. `NameCell` adds `explorer-cell-control` when `column.control && column.control(row)`, as a `td` does today;
3. `rowAfter(row)`, a node or null. When given, a `<tr className="explorer-row-card"><td colSpan={…}>` follows that row, spanning every column, Preview included. This is the guide's one exception to rule 1 of "Table card" (decision 26).

**The name cell** of a row with controls is the drawing's `.pp-cellc` `.pp-stack`: the link (`.pp-txt`), then CH165's caption (`.pp-cap`) or the controls under the name (`.pp-under`), which show only under 1024 px. The sixth column (`.pp-ctl-col`, `.pp-ctls`) goes under 1024 px. Both sets of controls are in the DOM; the hidden set is `display: none`, so the tab order matches what the reader sees at either width (the guide's "Order").

**The controls.** Two `explorer-text-control body-small` buttons, CH160 and CH161, each with `aria-expanded` and the long accessible names CH160 and CH161 give. While its card is open, the control takes `explorer-control-open` (#485's class, the drawing's `.pp-open`). Focus going back to "the control that opened it" goes to whichever of the two copies is shown: the hook holds both refs and focuses the one with an `offsetParent`.

**One open thing at a time.** The add form, a change card and a confirm card are mutually exclusive. Opening one closes the other as its Cancel or Keep would, asking nothing. The guide does not speak to this.

**A card's row** stays tied to its property's key. Its typed values live in the table's state, so a filter, sort or page that hides the row and shows it again keeps them.

### Decision 7: add a property (criterion 2)

**`NewPropertyForm.jsx`, on `ChangeForm`:**
- title CH166, `submitLabel` CH172[0] with the name as typed;
- CH172[1] and the button disabled until the trimmed name is non-empty. `ChangeForm` gains `submitOff` (default false), which disables the filled button alone and keeps "Cancel" open, unlike `locked`;
- `busyLabel` CH173.

**Its rows,** in the drawing's order (states 4 and 12):
1. Name (X127[0], CH16), one line; under it CH167 (`.explorer-field-note`).
2. CH168: the seven radio buttons in X117's words, the stored word in mono. "text (string)" is chosen.
3. CH169: the same seven, shown only while "list (array)" is chosen. "text (string)" is chosen.
4. CH170: "Yes" and "No" (X118), "No" chosen.
5. Description (X127[1]), three lines.
6. CH171, only when `facts.properties` holds a property whose type is `object`: "At the top level of **{concept}**", chosen, then "Under {group}" for each such property, in path order, its value the property's tapestryKey.

The radio groups are `fieldset`s with a `legend`.

**What is sent** (`explorerChange.addInputs(values, concept)`):
- `{ concept, name, type, required }`, with `name` as typed (the operation trims it) and `required` true or false;
- `description` only when non-empty once trimmed;
- `parent` only when a group is chosen;
- `schema: { items: { type } }` only for a list.

**Answers.**
- `added`: the form closes, both reads run again, focus goes to CH7, and the toast (Decision 11).
- `already-exists`: the same, with CH175.
- Refused: Decision 10. Everything typed stays.

**Cancel** closes at once, focus to CH7. CH7 is not drawn while the form is open.

### Decision 8: change a property (criterion 3)

**`ChangePropertyCard.jsx`** is the row's card (`rowAfter`). It is `ChangeForm` with:
- `className="explorer-row-card-box"`;
- a `titleTag` of `h4`. `ChangeForm` gains `titleTag` (default `h3`, story 15's); the drawing's row cards use `h4`;
- title CH176, then CH177 as its first line;
- `submitLabel` CH26[2] "Save {name}", `busyLabel` CH32[0].

**The rows,** each opened from `current`:
- **What it holds** (CH168) and, for a list, CH169.
- **When `locked`,** CH168's label over the type as plain text in X117's words, then CH178 (its form for one or for `n`) or CH179 under it, in `.explorer-field-note` (drawing state 7). The radio buttons are not drawn.
- **Required** (CH170).
- **Description** (X127[1]).

**Focus** goes to the chosen radio button of the first group drawn (drawing states 6 and 7).

**What is sent** (`explorerChange.changeInputs(current, values)`): `{ property }`, plus only what differs from `current`:
- `type`;
- `schema: { items: { type } }` when the list's item type differs, or when the type becomes a list;
- `schema: { items: null }` when the type stops being a list, so no item type stays behind;
- `required`;
- `description`: the trimmed text, where an empty one takes it out.

**Nothing differs.** Save sends nothing: the card closes, focus goes back to the control, and the toast reads CH181. A call with nothing to change is refused (`nothing-to-change`). A call that resends a value can still catch the tree up and record an entry the reader did not ask for.

**Answers.**
- `updated`: the card closes, both reads run again, focus goes back to CH160, and the toast (Decision 11) reads CH180.
- `unchanged`: CH181.

The name has no input (CH177; no operation renames a property).

### Decision 9: delete a property (criteria 5 and 6)

**`ConfirmPropertyDelete.jsx`** is the row's card for a delete.
- **Why not ADR 0007's `ConfirmDelete`.** That card lists relationship rows (`deleteRows`), stands as a `Card` under the page head with an `h2`, and handles `blocked`, which `remove-property` never answers. This card is a `section.explorer-change-form.explorer-row-card-box.explorer-row-confirm` (the drawing's `.pp-box` with its `gap: var(--space-3)`, state 9).
- **What it reuses:** `.explorer-confirm-list`, `.explorer-confirm-actions`, `explorer-control-open`, `Bars` and `ChangeFailure`.

**Pressing CH161** opens the card. It sends `remove-property` `{ property, dryRun: true }` through `useChange`, which clears the toast as every change does. The title CH55 is an `h4.h4` with `tabIndex={-1}` and takes focus. While the dry run is out, the title stands over `Bars`, as ADR 0007's card does.

**`would-remove`: `explorerChange.confirmRows(data, WORDS)`** gives `{ rows, more, held }`:
- **`rows`.** Every entry of `removed` after the first, each `{ name: field, parent: path[path.length - 2] }`, in the answer's order. The first 10 show; CH57 counts the rest.
- **`held`.** `elements.stillHold.count`.

**The card,** top to bottom:
1. CH55;
2. CH56 and the list of CH182 rows, only when `rows` is non-empty;
3. CH183, in its form for none, one or `held`;
4. CH58;
5. the design system's `Button` CH59, reading CH184 while the delete goes;
6. "Keep {name}" (CH60).

While the delete goes, both buttons are `disabled`. Esc in the card keeps.

**The delete** sends `{ property }` through its own `useChange`.
- `removed`: the card closes, both reads run again, focus goes to the Properties card's head, and the toast reads CH185. The head is the `.explorer-change-head` row, given `tabIndex={-1}` and a ref (drawing state 10).
- `already-gone`, from the dry run or the delete: the same, with CH186.

**Refused, from the dry run or the delete:** `ChangeFailure` in the card's place, titled CH50's title with `{name}`. The sentence is by code (Decision 10). Esc there keeps. Focus goes to the place, as ADR 0007's `placeRef` does.

**A marked field** has no CH161 (Decision 5). A group with a marked field under it keeps CH161, and its dry run's `marked-field` shows CH192, as the guide says.

### Decision 10: refused (criterion 7)

**`explorerChange.propertyFailure(answer, place, ctx, WORDS)`** gives `{ title, sentence, field, line, tryAgain, details, reread }`. `place` is `add`, `change` or `delete`.

**`field` and `line`:** the refusal stands under an input, with no panel.

| Code | Input | Line |
|---|---|---|
| `bad-name` | Name | CH193 |
| `name-in-use` | Name | CH194, `{place}` "at the top level" or "under {group}" from the form's chosen place |
| `bad-description` | Description | CH109 |

The input takes `explorer-input-invalid`, `aria-invalid` and `aria-describedby` (the problem line first, then its own line, as ADR 0015 Decision 9 orders them) and focus. The line is `.explorer-problems .explorer-problem`. A Name refusal can only come from the add form, which is the only one with a Name input.

**The panel's title.** The place's title (CH189 with the typed name, CH190, or CH50's title) stands for:
- `has-properties`, with CH191;
- `marked-field`, with CH192, `{property}` from `answer.node.name`, else the row's own name;
- `not-own-node`, with CH51, `{name}` from `answer.node.name` and `{public key}` from `answer.node.author`, cut to 8 with "…". Without `node`, it falls back to CH54;
- `held`, with CH47, `{concept}` the page's concept;
- `unreached`, with CH52 and "Try again" (X33), which resends the same call.

Any other code reads CH43 as its title, then CH54 and CH53 opening the code alone. On the confirm card the title stays CH50's.

The sentences go through `ChangeFailure`'s `sentence` (story 15) and `title` (story 6).

**`reread`** is true for `marked-field` and `not-own-node`. Both reads then run again, so the row's controls follow what the graph now holds (the guide's last refusal bullet).

**One panel at a time;** the next send clears it. Everything typed stays. No page shows an operation's message, a design number or a command name.

### Decision 11: the toasts, and what a change did to the elements (criterion 4)

**`explorerChange.propertyToast(outcome, data, { property, concept }, WORDS)`** gives the toast model:

| Outcome | Sentence | Links | Tick |
|---|---|---|---|
| `added` | CH174 | CH34 | yes |
| `already-exists` | CH175 | none | no |
| `updated` | CH180 | CH34 | yes |
| `unchanged`, or a Save with nothing changed | CH181 | none | no |
| `removed` | CH185 | CH34 | yes |
| `already-gone` | CH186 | none | no |

- "Close" is the last control everywhere, its accessible name CH64's long form with `{name}` the property (the drawing's `closeLabel`). `tick: false` is story 15's `Toast` prop; the drawing draws no tick on "Nothing changed" (its `toastSaved`).
- **The count.** After `added`, `updated` or `removed`, when `data.elements` is not null and `stoppedFitting.count > 0`:
  - CH187 follows the sentence in the same paragraph, as the drawing's state 8 runs them;
  - its form for one or for `n`, or its "At least" form when `elements.beyond`;
  - then the link CH188, before CH34.
  
  With a count of 0 the toast says nothing of the elements.
- **CH188's address.** `explorerChange.failsAddress(path)` adds `choice=fails` to `tab('elements', concept.key)` and keeps every other part of the address, `graph` included. The Elements table reads `choice` from its address (`readView`).
- **`Toast.jsx` gains `more`**: an optional `{ text, to, state }` link drawn before CH34, in the toast's link look. Story 16's CH209 takes the same prop.
- **X119** needs nothing new: the first write catches the tree up, and the re-read's `schemaFields.withNoNode` is then empty.

### Decision 12: looks and reach (criterion 8)

**The drawing is the reference.** The Implementer builds to `Properties.dc.html`'s CSS (lines 13 to 77) and compares each of states 1 to 13 in Light, Dark and at 760 px before handing over. The mapping, each class searched in this branch's `explorer.css`, staging's and story 15's working tree:

| Drawing | The Explorer's class |
|---|---|
| `.pp-head` | `.explorer-change-head` (as ADR 0015 found it equal to `.nc-head`) |
| `.pp-note` | new `.explorer-properties-note` (`.explorer-notes` is the foot's notes, with a hairline: not this) |
| `.pp-cellc`, `.pp-txt`, `.pp-stack`, `.pp-cap` | `td`/`th.explorer-cell-control` for the padding; new `.explorer-property-stack`, `.explorer-property-text`, `.explorer-property-cap` |
| `.pp-ctls`, `.pp-under`, `.pp-ctl-col` | new `.explorer-property-controls`, `.explorer-property-under`, `.explorer-property-controls-col` |
| `.pp-open` | `.explorer-control-open` (#485) |
| `.pp-cardrow td` | new `.explorer-row-card > td` |
| `.pp-box` | `.explorer-change-form` with new `.explorer-row-card-box` (no margin) in a row; with new `.explorer-property-form` for the add form |
| `.pp-group`, `legend` | `.explorer-change-row`, as `.explorer-change-yesno legend` spaces it |
| `.pp-line` | `.explorer-field-note` |
| `.pp-radios` | `.explorer-change-radios` with new `.explorer-change-radios-wrap` |
| `.pp-radio` | `.explorer-radio` (see the differences below) |
| `.pp-buttons` | `.explorer-change-buttons` |
| `.pp-invalid` | `.explorer-input-invalid` |
| `.pp-panel` | the failure panel (`explorer-failure explorer-change-failure`) |
| `.pp-list` | `.explorer-confirm-list` (#485) |
| the column widths | new `.explorer-prop-col-<key>`, the guide's decision 25 |
| `@media (max-width: 1023px)` | the same breakpoint |

**Where the shared pieces differ from this drawing.** These are found facts, quoted from both files:

| Piece | The shared rule | `Properties.dc.html` |
|---|---|---|
| The form box | `.explorer-change-form`, no max-width | `.pp-box { max-width: var(--container-prose) }`, the add form and every card |
| A radio button | `.explorer-radio { gap: var(--space-1) }`, the browser's own input | `.pp-radio { gap: var(--space-2) }`, and `.pp-radio input` 16 px with the brand's accent color |

This ADR scopes both to the property forms (`.explorer-property-form` and `.explorer-row-card-box`) and leaves the shared rules alone, so stories 4 to 6 do not change. Whether the shared rules should follow instead, as story 15 fixed the shared form once, is a question for the owner at this gate.

**Kept rules.** 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel, the toast's role `status` and the panel's role `alert`. Under 1024 px the forms' rows stack and their inputs take the card's width (story 15's shared rule). At 760 px nothing scrolls sideways.

### Decision 13: the words

`src/lib/explorerWords.js` gains CH160 to CH194, quoted from the words file:
- arrays for the rows with several forms, in the words file's order: CH160 and CH161 (shown text, accessible name), CH164, CH171, CH172, CH178, CH183 and CH187;
- CH165 and CH168 to CH170 as they stand.

CH16, CH26, CH27, CH32, CH34, CH43, CH47, CH50, CH51, CH52 to CH60, CH64, CH109, X117, X118 and X127 are there already. `test/tapestry-explorer-change-lib.test.js` holds the new rows to the words file (Phase 3).

### Decision 14: building on stories 7 and 15

**From story 7 (#485, merged into staging):** `explorer-control-open`, `.explorer-confirm-list`, `.explorer-confirm-actions`, `answerOf`'s `held.concepts`, and the `Bars` use. This branch merges `nousclawds4/staging` before Test Design, so the Tester writes against them.

**From story 15 (ADR 0015):**
- the shared form's looks (its Decision 12 table);
- `ChangeForm`'s `className`;
- `ChangeFailure`'s `sentence`;
- `Toast`'s `tick`;
- `answerOf`'s `input` and `holder`, which `node` sits beside.

**If story 15 lands after this story is built,** this story adds those four props exactly as ADR 0015 specifies them, and story 15 rebases and keeps them. The shared form's looks are story 15's to change: built first, this story still draws the add form through the shared rules, and the comparison with the drawing waits for story 15's fix. The two stories touch different props. This story's own additions (`submitOff`, `titleTag`, `more`, `node`) don't touch story 15's. This is ADR 0006 Decision 10's rule: whichever is built second keeps both sets.

## Consequences

- **What this enables.**
  - A writer grows and corrects a concept's JSON Schema where they read it, and sees at once what the change did to the elements.
  - `remove-property --dryRun true` gives agents and the command line the same preview.
  - Story 16 adds its two controls to the "Takes its values from" cell, its chooser through `rowAfter`, its toast link through `Toast`'s `more`, and its panel at the card's top. The row model already carries `enumerates`.
  - `node` on `not-own-node` and `marked-field` names the node for every client.
- **What it costs.** On a writer's Properties tab, two more reads (about 0.05 s together on brain-fresh), and no row controls until they answer. A delete sends a dry run, then the removal.
- **What it constrains.**
  - `commit` has a dry-run branch. A later change to its writes must keep the plan and checks shared.
  - A test that compares a whole `not-own-node` or `marked-field` refusal body must allow `node`.
  - `test/operations/help-matches-answers.test.js` holds descriptions to answers, so the new `outcome`, the nullable `property` and the new paragraph must agree with what the dry run answers.
- **Debt.**
  - A dry run does not judge a node catching up would make, nor the protected-concept hold.
  - The confirm card does not list what catching up would take out of a concept whose tree is behind its JSON Schema. CH58 ("Nothing else is deleted.") is then not exact. On brain-fresh every concept not from the firmware is in line.
  - CH183's count covers the judged elements only: it is a floor when `beyond`, and elements with no JSON yet (`notJudged`) are not counted. CH183 has no "at least" form.
  - Two group properties with the same field name read alike in CH171 ("Under {group}").
  - A property with a source can be changed to a type that cannot hold a reference (story 16's question, below).
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Branch.** `A12.9-a-concepts-properties`. Merge `nousclawds4/staging` in first (it brings #485). Story 15 is on `A12.6-make-a-concept`, not yet merged; see Decision 14. Only `staging` serves the Explorer.

**Server**
- `src/operations/catalog/graph/remove-property.js`:
  - the `dryRun` input;
  - `if (!dryRun) await S.lockNode(...)`;
  - `P.commit(..., { target, frame: st.doc0, dryRun })`;
  - the `would-remove` answer with `propertiesSet: null`;
  - the result-schema changes and the description paragraph of Decision 1;
  - the header comment names this story and ADR.
- `src/operations/catalog/graph/_properties.js`:
  - `commit`'s `dryRun` (Decision 2);
  - `node` on its `not-own-node` and `marked-field` throws (Decision 3);
  - `PROPERTY.property` nullable with its description;
  - the header's `commit` line says "or, with dryRun, plans and checks and writes nothing".
- `src/operations/refusal.js`: copy `node`; update the header.
- `src/operations/openapi.js`: `REFUSAL_SCHEMA.node`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: `remove-property`'s row names `dryRun?`, `would-remove` and this ADR, as `delete-node`'s row names ADR 0001.
- `clients/cli/skill/SKILL.md`: the Remove section's `remove-property` line says its dry run answers what would go.

**Shared rules** (`src/lib/explorerChange.js`, still zero requires). Add:
- `propertiesWriter`, `propertyRows`, `theirsLine`;
- `addInputs`, `changeInputs`;
- `confirmRows`;
- `propertyFailure`, `propertyToast`;
- `failsAddress`;
- `answerOf` passes `node` on `refused`.

The header lists them under "Story tapestry-explorer-change #18".

**Words.** `src/lib/explorerWords.js`: Decision 13.

**Page** (`ui/src/pages/explorer/`):
- `useProperties.js`, new: the three reads, `facts`, `authorAs`, and `again()` to re-read both list and facts.
- `PropertiesTable.jsx`, changed:
  - `role`;
  - the head row with CH7 and the head's ref;
  - the concept line and CH164;
  - the writer's columns and the sixth column;
  - `rowAfter`;
  - one-open state;
  - the add form above the table;
  - focus;
  - `again()` after every answer.
- `NewPropertyForm.jsx`, `ChangePropertyCard.jsx`, `ConfirmPropertyDelete.jsx`, new.
- `PropertyTypeChoice.jsx`, new: the seven radio buttons in X117's words, used for CH168 and CH169 in both forms.
- `ExplorerTable.jsx`: a column's `className`, `NameCell`'s control padding, `rowAfter` (Decision 6).
- `ChangeForm.jsx`: `submitOff`, `titleTag`.
- `Toast.jsx`: `more`.
- `explorer.css`: Decision 12's new classes, the narrow block, and the two scoped differences.

**Tests** belong to Phase 3. The Tester will want:
- **`remove-property`** (`test/operations/graph/remove-property.test.js`, RM handles):
  - a dry run writes, locks and records nothing;
  - its `removed` and `elements.stillHold` equal the removal's on the same graph;
  - each refusal is the same with and without `dryRun`: `marked-field` on the field and on a group above it, and `not-own-node`;
  - `already-gone` and `unknown-property`;
  - a dry run on a concept whose tree catches up;
  - without `dryRun`, answers unchanged but for the schema.
- **Refusals:** `node` on `not-own-node` and `marked-field` from all three writes; `Refusal` keeps only its three fields.
- **`help-matches-answers`** and the catalog guards.
- **Lib tests:** each new function in `explorerChange.js`, against fixtures for each case in Decision 5:
  - firmware, owner, another and no author;
  - marked;
  - a group with children;
  - another author's node;
  - the primary property;
  - a row outside the writes' tree.
- **The words check.**
- **A page suite** on story 4's harness, with the operations and reads mocked: drawing states 1 to 13, focus, narrow controls, one open thing, and the toast's count and CH188 address.
- **Fixtures.** brain-fresh has no marked field, no nested property, no another-author property node and no tapestry.

## Out of scope

- Where a property's values come from (`enumerate`, `unenumerate`), story 16.
- **What `update-property` does to a property with a source** when its type changes to one that cannot hold a reference. Today it allows the change and keeps the link (Context). This ADR's recommendation, for story 16's ADR to decide: `update-property` refuses that change (a code of its own, as `marked-field` guards a mark), and the change card offers only text and a list of text on such a row, with a line saying why.
- Renaming a property, `set-schema`, `mark-field`, `unmark-field`, and the rest of JSON Schema (`enum`, `format`, limits).
- Changing the elements that stop fitting.
- A dry run for `add-property` or `update-property`.
- Predicting the stored-shape refusals on the page.
