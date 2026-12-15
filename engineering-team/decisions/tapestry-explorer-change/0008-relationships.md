# ADR 0008: Add and remove a relationship, and move one of its ends

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/8-relationships.md`

## Context

Story 8 puts three changes on a word's Relationships tab: "Add a relationship" (CH8) at the head, and "Move" (CH95) and "Remove" (CH9) at the end of each row whose type the operations take. Adding and moving need a node from anywhere in the graph, so the story adds a chooser over the whole graph.

**What the story asks, in short.**
1. The controls, for the owner and the admins, on the rows whose type is declared and not reserved, with CH74 when the tab shows a reserved row.
2. The form of a new relationship (CH78 to CH87, CH141), with a chooser of types (CH82 to CH84) and the chooser over the whole graph (CH75 to CH77).
3. Added, already there, refused (CH88 to CH90, CH43, CH47, CH52 to CH54).
4. Remove, with no question (CH91 to CH94).
5. Move, one `batch` of a removal and an addition (CH96 to CH102).
6. The guide's looks, keyboard and narrow width.

**What is there today** (staging at d6c83ba9c; story 7, on `A12.14-delete-a-node`, merges into staging before this story's tests, and its changes to the shared pieces are read from that branch).

- **The operations.**
  - `add-relationship` takes `{ from, to, type }`, each end a tapestryKey. It answers `{ relationship, outcome: 'added' | 'already-there', change }`. `change` is null on `already-there`.
  - `remove-relationship` takes the same and answers `outcome: 'removed' | 'already-gone'`.
  - Both refuse `unknown-node` (404) with `input` naming the end, `from` or `to`, that names no node. Both are guarded by the rule `relationship-type-allowed`: `reserved-type` for a type firmware declares or one the instance's code makes (`CODE_MADE`), else `undeclared-type` for a type no element of the concept **relationship type** declares by its `alias`. Both are `owner-and-admins`, and the write path holds an admin's write on a protected concept (`protected-concept`, with `concepts`, the protected headers' tapestryKeys).
  - `batch` takes `steps`, each `{ op, inputs }`, and runs a `remove-relationship` step and an `add-relationship` step all or nothing (story 2). It answers `{ steps: [{ index, op, as, data }], labels, counts, change: null }`, each `data` the step's own answer. A refused step refuses the batch with the step's own code, `input` and `rule`, plus `step: { index, op, as }`.
  - `search-explorer` takes `q`, `limit` and `pov`, and answers `{ total, results }`, each result a node of the read conventions with `kind` (`concept` or `word`), `hasSuperset` and `concepts`. It refuses `bad-query` for text with no word and `search-not-ready` before its index is online.
  - `describe-relationship` takes `{ type, from, to, pov }` and answers the relationship's own `properties`.
- **The rule's own pieces** (`src/operations/rules/relationship-type-allowed.js`). `reservedBy(type)` reads `CODE_MADE` and `firmwareTypes()`, which reads the installed firmware's relationship types through `src/lib/installedFirmware.js`. `declaredTypes(read, handle)` walks the class thread of `39998:<SBA>:relationship-type` and reads each element's `alias` from its json tag (an LMDB reference resolved). The module exports only the rule object: `name`, `summary`, `refuses`, `refusals`, `violations`. The rules loader (`src/operations/rules/index.js`) checks those keys and leaves any other key alone.
- **What the page cannot know from any read.** `list-node-relationships` gives each row `{ type, direction, from, to, node }`. No read says which types are declared and not reserved: `list-elements` of the relationship type concept gives no `alias`, `rules check` has no scan for this rule, and the firmware's types and `CODE_MADE` reach no Explorer read.
- **The tab** (`WordRelationships.jsx`, story connections #5). The type filter row, the caption CP8, then two cards, "From this word" and "To this word", each a table with the columns X138 and a preview cell, a pager, and the tag line. It re-reads with `setRun`. Its outlet context from `WordPage.jsx` is `{ nodeKey, data, seen, check, onReadStatus }`, with no `role`. A node outside every concept draws the same view through `NonWordShell`.
- **The shared pieces** (ADR 0004, with story 7's changes).
  - `useChange(path)` posts a change. A send while its call is out resolves to `null`, which is not an answer.
  - `answerOf` sorts an answer into `done`, `gate`, `fields`, `held` (with `concepts` when the refusal lists them), `unreached` or `refused` (`code` alone).
  - `Chooser.jsx` is one component for a field's enumerated values: its button, its floating card through `explorerFloating`'s single-open coordinator, Esc, focus back, the filter box CH30, rows from `list-elements`, and the caption CH31.
  - `ChangeFailure.jsx` draws `held`, `unreached` and `refused` under a string `title`.
  - `Toast.jsx` fills a `template`, with its bold marks as strong.
  - `ToastProvider.show(toast, { path })`.
  - `ElementsTable.jsx` holds its new-element form open in local state, and focuses its head on `state.focus`.

**Concepts touched** (handles take the instance's assistant key, resolved at runtime):
- `39998:<SBA>:relationship-type`, whose elements declare the types;
- `39998:<SBA>:word`, the node whose tab this is.

No concept's definition changes. The local stack was not probed for this ADR. Every fact above was read from the code.

## Options considered

How the page learns which rows take a control, and which types the type chooser offers.

### Option A: a new read, `graph list-relationship-types`, built from the rule's own pieces

- **What it is.** A read that answers the types the operations take, each with the element that declares it, and the types reserved, from the same functions the rule runs.
- **For it.**
  - The page asks the rule's own question, with no copy of its order or its lists.
  - One read serves the rows, CH74 and the type chooser.
  - It changes no operation's answer.
- **Against it.** One more operation, with its catalog row and its line in the command-line skill.

### Option B: a `takes` flag on each row of `list-node-relationships`

- **For it.** No extra call for the rows.
- **Against it.**
  - It changes an existing read's answer for one screen, and the type chooser still needs a list of declared types, so a second read is needed anyway.
  - CH74 needs to know a row is reserved, not only that it takes no control.

### Option C: the page works the types out from reads it has

- **What it is.** `list-elements` and `list-node-fields` of the relationship type concept for the aliases, and a list of reserved types written into the page.
- **Against it.** The reserved list would copy `CODE_MADE` and the firmware's types into the page, where it would drift from the rule. A firmware that adds a type would leave the page offering a control the operation refuses every time.

### Option D: show every row's controls and let the operation refuse

- **Against it.** The guide says a control the operation would refuse every time does not show, and decision 16 rules that rows of a reserved type show none, with CH74.

## Decision

We chose **Option A**. It is the only option that shows a control exactly where the rule would take the type without copying the rule or changing an existing answer, and it answers the type chooser with the same read.

### Decision 1: the read `graph list-relationship-types`

- **The operation.** `src/operations/catalog/graph/list-relationship-types.js`: a read, `owner-and-admins`, with no inputs.
- **Its answer.**

```
{
  concept: { tapestryKey, address, found },   // the relationship type concept; tapestryKey null when its header has none
  types: [{ type, element: { tapestryKey, name } }],   // declared and not reserved: what the operations take
  reserved: [type, …],                         // every type the rule reserves, A to Z
}
```

  - `types` has one entry for each element of the concept that declares a type by `alias` that is not reserved, in the order of the element's name without case, then the type, then the key. Two elements that declare one type are two entries.
  - `reserved` is every key of `CODE_MADE` and every type the installed firmware declares, with no repeat.
  - With no relationship type concept in the graph, `concept.found` is false and `types` is empty.
- **How it reads.** Through the rule module, which gains three exports beside its rule object's keys, each used by `violations` as before:
  - `reservedTypes()`, the sorted list `reservedBy` judges by;
  - `declarations(read, handle)`, `{ found, key, elements: [{ key, alias }] }`, the walk `declaredTypes` already makes, which `declaredTypes` now calls;
  - `conceptHandle()`.
  
  The read then takes each element's name in one more statement over the keys, through the read conventions' `nodeColumns`. `violations` keeps its order, messages and codes: every existing test of the rule stays green.
- **The rule's question, the same answer.** For each entry of `types`, the rule finds no violation. For each type of `reserved`, it finds `reserved-type`. The Tester holds the two to each other.
- **Where it is written down.** `docs/GRAPH_OPERATIONS_CATALOG.md` gains its row in the graph reads, whose count goes up by one, and `clients/cli/skill/SKILL.md` names it among the reads and in one line under "Relationships". Its description names no story or task.

### Decision 2: who sees the controls, and on which rows

- **The reader.** `explorerChange.canChange('owner-and-admins', role)`. `WordPage.jsx` adds `role` to the outlet context of `CheckedWord` and `UncheckedWord`. `NonWordShell` does not, so a node outside every concept shows no control.
- **The read.** `useRelationshipTypes(onReadStatus)` reads `list-relationship-types` once when the tab draws for a writer, and not for any other reader.
- **`explorerChange.relationshipControls(answer)`** gives `{ takes(type), reserved(type), types, conceptKey }` from the answer, or null with no answer.
- **A row's controls.** A row shows "Move" and "Remove" when `takes(row.type)`. While the read is out, or when it failed, no row shows a control.
- **CH74** stands under the caption while the rows the tab shows hold a row with `reserved(row.type)`. A row of a type no element declares and no rule reserves shows no control and no CH74: CH74's words are about what firmware and the other operations make, and would not be true of it (the guide names CH74 for a reserved row only).
- **The head control.** "Add a relationship" shows for a writer at once, whatever the read's state. The form waits for the read (Decision 4).

### Decision 3: where everything stands on the tab

The built tab has two cards where the drawing has one card with two headed tables. This story keeps the two cards (story connections #5's tests hold them) and takes the drawing's head to be the line both cards share.

- **The head.** For a writer, the caption line CP8 becomes a head row, `.explorer-change-head explorer-word-rel-change-head`, `tabIndex={-1}` with a ref: CP8 at the left, CH8 at its right end. Any other reader sees the line as today. With no relationships at all, the head shows over the card that reads X141, so the first relationship can be added.
- **Under the head**, in order: CH74 when Decision 2 calls for it, then the form when it is open.
- **The row's controls** stand in one more cell at the end of the row, after the preview cell, `.explorer-cell-control explorer-rel-controls`: "Move", then "Remove", each `explorer-text-control body-small`. The column's head cell is empty. Only a writer's table has the cell. So the tab order is the row's links, "Preview", "Move", "Remove".
- **The move card** stands in a row of its own under the row it moves, one cell across every column.
- **A refused removal** stands at the top of the row's card, above its table.
- **Focus to the head.** After a removal or a move, the row is gone, so focus moves to the head row.

### Decision 4: the form of a new relationship

`NewRelationshipForm.jsx`, in a box like story 4's form (`.explorer-change-form`), titled CH78 with the word's name.

1. **Which way it runs.** A `fieldset` with the legend CH79 and two radio buttons, CH80 (chosen when the form opens, and given focus) and CH81.
2. **Its type.**
   - While the types read is out: the Explorer's skeleton bars in the button's place.
   - When it failed: the strip failure, X43 with "this graph" (`FILLS.graph`) and "Try again", which reads again.
   - With `types` empty: CH84 with its bold, and, when the concept has a tapestryKey, the text control "New element" (CH1). It links to the concept's Elements tab, built with `useTrailLinks().link`, with `state: { open: 'new-element' }`. `ElementsTable.jsx` opens its form when it draws with that state for a writer.
   - Otherwise the secondary button CH82, its accessible name CH82 and, once chosen, the type in mono after it (`aria-labelledby`, as the drawing does). It opens the chooser of types (Decision 5).
3. **The other node.** The secondary button CH85, its accessible name CH85 and, once chosen, the node's name after it. It opens the chooser over the whole graph (Decision 5).

- **The line and the button.** **`explorerChange.newRelationship(direction, word, type, other)`** gives `{ inputs: { from, to, type }, from, to }`, the ends' keys in `inputs` and their names beside them: CH80 runs from the word to the other node, CH81 from the other node to the word. Once a type and a node are chosen, CH86 shows and the filled button reads CH87. Until then the button reads CH141 and is disabled. "Cancel" (CH27) follows.
- **Cancel** closes the form at once and focus returns to CH8. Esc closes an open chooser only.

### Decision 5: the two choosers

`Chooser.jsx` is split so its card serves three sources.

- **`ChooserShell`**, a named export: the secondary button with `aria-expanded`, the floating card under it through the single-open coordinator, the filter box CH30 with its visible label, Esc closing it and returning focus to the button, choosing closing it the same way, and Enter in the filter doing nothing but filter. It takes the rows and the caption as children, given the filter's text.
- **The default `Chooser`**, story 4's, becomes `ChooserShell` with its `list-elements` rows and CH31. What it draws and sends does not change.
- **The chooser of types**, in `NewRelationshipForm.jsx`: `ChooserShell` over `types`, filtered by the element's name or the type, without case. Each row is the element's name, and the type in mono at the right (`.explorer-chooser-key`). The current choice takes `explorer-chooser-row-current`. The caption is CH83, its bold as strong.
- **`GraphChooser.jsx`, the chooser over the whole graph.**
  - With the filter empty, no rows, and the caption CH75.
  - Once the trimmed filter holds text, after `LOOKUP_PAUSE` (story 5's pause) with no more typing, it reads `search-explorer` with `{ q, limit: 10, offset: 0, pov: 'everyone' }`. An answer for words other than the filter's present ones is dropped.
  - Each row: the node's name (X84 when it has none), the kind line from `explorerSearch.resultKindParts` (K3 to K6) as parts, and its tapestryKey cut to 8 in mono at the right.
  - **`explorerChange.graphChoices(answer, words)`** gives `{ rows, more, none }`: `more` is `total` less the rows shown, and CH76 is the last line when it is more than 0; `none` is true when `total` is 0, and the caption then reads CH77 with `{words}` the trimmed filter. A `bad-query` refusal reads as nothing matches.
  - A 401 or a 403 goes to the gate. Any other failure, `search-not-ready` among them, shows X43 with "the whole graph" (`FILLS.theWholeGraph`) in the card.
  - Choosing a row gives `{ tapestryKey, name, concepts }` to the form, and the button reads the name.

### Decision 6: adding, and its answer

- **Sending.** `useChange('/api/tapestry/graph/add-relationship')`, with exactly `{ from, to, type }`. While it goes, every control of the form is `disabled`.
- **`explorerChange.relationshipOutcome(answer)`** sorts the answers of all three changes:

| Answer | Kind |
|---|---|
| `done`, `added` | `added` |
| `done`, `already-there` | `there` |
| `done`, `removed` | `removed` |
| `done`, `already-gone` | `gone` |
| `done`, a batch's `steps` | `moved` |
| `gate` | `gate` |
| `held`, `unreached`, `refused`, any other `done` | the failure, as `answerOf` gives it |

- **Added.** The form closes, the tables read again, focus returns to CH8, and the toast reads CH88, with "See the change" (CH34) to `change.id` and "Close" (CH64).
- **There.** The form closes and the toast reads CH89 with "Close" alone. The tables read again.
- **A refusal** stands as `ChangeFailure` at the top of the form, titled CH43:
  - **`explorerChange.lostEnd(answer, otherInput)`** is true for a `refused` answer with `code` `unknown-node` whose `input` is the other node's end (`to` for CH80, `from` for CH81). The panel's sentence is then CH90 with the chosen node's name. `answerOf` keeps the refusal's `input` and `step` on `refused` when the body has them, so this rule can read them; every other answer is as before. An `unknown-node` for the word's own end reads CH54.
  - `held`: CH47, its concept named as Decision 9 says.
  - `unreached`: CH52 with "Try again", which sends the same inputs again.
  - any other: CH54 with CH53, the code alone.
  - `gate`: `onReadStatus(status)`.
  
  The form stays open with its choices, so the reader can choose again.

### Decision 7: remove

- **Sending.** One `useChange('/api/tapestry/graph/remove-relationship')` for the tab, with exactly the row's `{ from, to, type }`. A press while a removal is out resolves to `null` and does nothing.
- **While it goes.** The row's "Remove" reads CH91, takes `explorer-text-control-going` (the muted text color) and `aria-disabled="true"`, and stays focusable. Its press does nothing. The row's "Move" takes `aria-disabled="true"` too and ignores presses.
- **Removed.** The tables read again, the toast reads CH92 with "See the change" and "Close", and focus moves to the head row.
- **Gone.** The toast reads CH93 with "Close" alone, and the tables read again.
- **A refusal** stands as `ChangeFailure` at the top of the row's card, titled CH94, with the sentence by code as in Decision 6 (`unknown-node` reads CH54 here, since no node was chosen). It stays until the next change on the tab or a press of its own "Try again".

### Decision 8: move

- **The card.** `MoveRelationship.jsx`, a `section` in the row under the row it moves, titled CH96 (an `h3`). While it is open, the row's "Move" has `aria-expanded` true and `explorer-control-open`, story 7's class, and pressing it again closes the card. Its first control, CH97, takes focus when it opens. Cancel (CH27) closes it and focus returns to "Move".
- **The properties.** When the card opens it reads `describe-relationship` for the row, with `pov=everyone`.
  - With properties, CH102 stands under the title, the names A to Z in mono, joined by " and " (**`explorerChange.propertyNames(properties)`**).
  - While the read is out, or when it failed, the filled button stays disabled. A failure shows the strip failure X43 with "this relationship" (`FILLS.thisRelationship`) and "Try again".
  - So no reader moves a relationship that holds properties without seeing CH102 first.
- **The line and the button.** CH97 opens the chooser over the whole graph. Once a node is chosen, the button reads its name, CH98 says the relationship it becomes, and the filled button CH99 shows. Before a node is chosen there is no filled button: CH99 needs the node's name, and the words file has no form without it.
- **`explorerChange.moveSteps(row, word, newKey)`** gives the batch's steps:

```
[
  { op: 'remove-relationship', inputs: { from: row.from, to: row.to, type: row.type } },
  { op: 'add-relationship',    inputs: out ? { from: word, to: newKey, type } : { from: newKey, to: word, type } },
]
```

  `out` is the row's direction, so the word keeps its end. A row from the word to itself is an `out` row, and its `to` end moves.
- **Sending.** `useChange('/api/tapestry/graph/batch')` with `{ steps }`. While it goes, every control of the card is disabled.
- **Moved.** The card closes, the tables read again, focus moves to the head row, and the toast reads CH100, with `{from}` the word's end first as the words file says. **`explorerChange.moveChange(data)`** gives "See the change"'s entry: the add step's `change`, else the remove step's, else none.
- **A refusal.** The card's body becomes `ChangeFailure`, titled CH101, with the sentence by code as in Decision 6. `lostEnd` reads the batch's refusal only when its `step.index` is 1, the addition. Pressing "Move" again closes it.

### Decision 9: the words of a relationship, and the shared pieces

- **The ends' names.** **`explorerChange.relationshipEnds(row, wordName)`** gives `{ from, to, other }`: the word's name at its end, and the other node's name, else its worked-out name, else its tapestryKey cut to 8 and "…" (words file, section 1.3), at the other.
- **Mono in a sentence.** **`explorerChange.fillRuns(template, values, mono)`** fills a template and gives `[{ text, bold, mono }]`, a run per piece, the values of the slots named in `mono` as mono runs. Every string with `{type}` (CH86 to CH89, CH92 to CH94, CH96, CH98, CH100, CH101) and CH102's `{properties}` is drawn through it. An accessible name (CH9's, CH95's, CH64's) is the plain text.
- **`Toast.jsx`** takes `runs` in place of `template`. Its links and "Close" are unchanged.
- **`ChangeFailure.jsx`** takes `title` as runs as well as a string, and a `sentences` override: `{ refused }` puts CH90 in CH54's place.
- **CH47's concept.** **`explorerChange.heldConcept(held, known)`** gives the name of the first of `held.concepts` that `known` names. `known` is the word's concepts, with the chosen node's concepts for an add or a move. When none is known, the page reads `lookup-nodes` for the first of `held.concepts` and names it by its answer. When that fails or `held` names none, the panel reads CH54 rather than naming a concept the refusal did not.
- **The toast's "Close".** CH64's long form with `{name}` the relationship's words, plain: "Close the notice that Rover LIVES_ON farmhouse was saved", as the drawing has it. For CH100 the relationship is the moved one.

### Decision 10: the words

These go into `src/lib/explorerWords.js`, quoted exactly from the words file:
- CH8, CH74 to CH94, CH96 to CH102 and CH141, as strings;
- CH9 and CH95, as `[text, accessible name]`.

CH1, CH27, CH30, CH34, CH43, CH47, CH52, CH53, CH54, CH64 and X33 are there already, and X43 with `FILLS.graph`, `FILLS.theWholeGraph` and `FILLS.thisRelationship`. There is no gap. `test/tapestry-explorer-change-lib.test.js` holds the new rows to the words file.

### Decision 11: looks and reach

The new CSS goes in `explorer.css`, tokens only:
- `.explorer-word-rel-change-head`, the head row: CP8 at the left, CH8 at the right end (`margin-inline-start: auto`), wrapping;
- `.explorer-rel-controls`: the cell's controls in one line, right-aligned, `white-space: nowrap` at 1024 px and up; under 1024 px the cell falls under the row's text at its left edge, still 44 px high;
- `.explorer-text-control-going`: `hsl(var(--muted-foreground))`;
- `.explorer-rel-move`: the move card, `max-width: var(--container-prose)`, a hairline, `--radius-lg`, a column with `gap: var(--space-3)`;
- the form reuses story 4's `.explorer-change-form` and the radio look of `FieldInput`'s yes and no.

No motion and no new color. Nothing red but the failure panel. At 760 px every row and form wraps, and nothing scrolls sideways.

## Consequences

- **What this enables.**
  - `ChooserShell` and `GraphChooser` serve later screens: a link-by-key field, and the sets and move-element choosers of A12.11 and A12.12.
  - `fillRuns` and the toast's runs serve any string with a value in mono.
  - Any client can ask which relationship types the operations take, without trying a write.
- **What it costs.** A writer's view of a word's tab sends one more read. A move sends one `describe-relationship` before it.
- **What it constrains.** The rule module now exports helpers beside its rule object. A change to how the rule judges a type changes the read with it, which is the point.
- **Debt this leaves.**
  - A row of a type no element declares and no rule reserves shows no control and no line.
  - A move that changes nothing (the batch's steps answer `already-gone` and `already-there`) still reads CH100. The words file has no "nothing changed" line for a move.
  - The two cards stay where the drawing has one.
- **Firmware reinstall required?** No. No concept definition changes, and no existing operation's answer changes.

## Implementation notes

**Server**
- `src/operations/rules/relationship-type-allowed.js`: `declarations`, `reservedTypes` and `conceptHandle` exported beside the rule's keys; `declaredTypes` built on `declarations`.
- `src/operations/catalog/graph/list-relationship-types.js`, new (Decision 1).
- `docs/GRAPH_OPERATIONS_CATALOG.md` and `clients/cli/skill/SKILL.md`: its row and lines.

**Shared rules** (`src/lib/explorerChange.js`, pure CommonJS, no requires): `relationshipControls`, `relationshipEnds`, `newRelationship`, `moveSteps`, `moveChange`, `relationshipOutcome`, `lostEnd`, `heldConcept`, `propertyNames`, `graphChoices`, `fillRuns`; `answerOf` keeps `input` and `step` on `refused`.

**Words.** `src/lib/explorerWords.js` gains the rows of Decision 10.

**Page parts** under `ui/src/pages/explorer/`:
- `Chooser.jsx`, changed: `ChooserShell`, named export; the default export built on it;
- `GraphChooser.jsx`, new;
- `useRelationshipTypes.js`, new;
- `NewRelationshipForm.jsx`, new;
- `MoveRelationship.jsx`, new;
- `WordRelationships.jsx`, changed: the head row, CH74, the form, the controls cell, removing, the move row, the refused panel, and focus to the head;
- `WordPage.jsx`, changed: `role` in the word's outlet context;
- `Toast.jsx`, changed: `runs`;
- `ChangeFailure.jsx`, changed: `title` as runs, `sentences`;
- `ElementsTable.jsx`, changed: the form opens on `state.open === 'new-element'`;
- `explorer.css`, changed: Decision 11.

**Tests** belong to Phase 3. The Tester will want:
- an operation suite for `list-relationship-types`, on `test/helpers/createElementGraph.js`'s seed, held to the rule's own judgments;
- lib tests for the new functions and the words, in `test/tapestry-explorer-change-lib.test.js`;
- a page suite for the tab, on story 7's harness;
- S4 in `test/tapestry-explorer-wiring.test.js` gains `add-relationship`, `remove-relationship`, `batch` and `list-relationship-types`;
- W2 needs no new gap.

**Branch.** `A12.10-relationship-add-remove-move`, on staging. Only `staging` serves the Explorer.

## Out of scope

- A concept's Relationships tab, and the tab of a node that is not a word.
- A relationship's reason or properties, moving the word's own end, and undo.
- Choosing a tag node, a person node, a placeholder or a node outside every concept.
- Any change to what `add-relationship`, `remove-relationship`, `batch`, `search-explorer` or `list-node-relationships` answer.
