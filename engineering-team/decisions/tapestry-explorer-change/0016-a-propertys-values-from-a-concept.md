# ADR 0016: A property's values from a concept

**Status:** Accepted (owner, 2026-12-15: decisions 1–6 approved as recommended, with the wording of CH219, CH310 and CH208's "at least" form as drafted)
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md`

## Context

Story 16 puts `enumerate` and `unenumerate` on a concept's Properties tab (B9), in the column "Takes its values from": "Choose a concept" (CH200) on a row whose property holds text or a list of text and takes its values from no concept, and "Stop taking values from {source}" (CH201) on a row that takes them from one. It builds on story 18 (ADR 0018, branch `A12.9-a-concepts-properties`, built, in review), whose tab, row model, cards, toasts and refusals it extends. This branch, `A12.9-values-from-a-concept`, starts at story 18's `673b13597`.

**What binds.** The story's six criteria. The design guide's subsection "A concept's properties, and where a property's values come from", its part "Where a property's values come from (story 16)" and decisions 30 to 32, approved by the owner on 2026-12-15 with decisions 25 to 29 (ADR 0018's Context). Words CH200 to CH218 in the words file, section 4.9, with CH30, CH34, CH43, CH47, CH51 to CH54, CH64, CH190, CH192, X33, X117 and X118 as they stand. The drawing `product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html`, states 14 to 17 (choosing a concept for coat; chosen, with the count; stopped; refused: chosen elsewhere), in Light, Dark and 760 px. The story's "What is not yet designed" list predates that addition: every string and drawing it names now exists, except the change card's line this ADR asks for (owner decision 3). Every look below points at the drawing's CSS rather than restating it (ledger `2026-12-15-restated-design-loses-details`).

**How Tapestry writes "this field's values are the elements of that concept."** Three shapes exist, and only one is the documented one (ledger `2026-11-19-enumerates-has-two-shapes`, OPEN):
- **BIBLE §6, the documented shape:** one `ENUMERATES` from the source concept's superset to the property node, carrying only its type. Each value is then `tapestry:<tapestryKey>` naming an element of the source (BIBLE §29), and the rule `enumerated-value-allowed` checks it when an element write stores it (ADR graph-operations-first-slice/0019). `graph enumerate` writes this shape; `graph unenumerate` takes every `ENUMERATES` into the property out. `describe-concept` reports it as a property's `enumerates: { superset, concept }`, and `list-properties` as a row's `valuesFrom`.
- **Firmware install's shape:** one `ENUMERATES` from the source's superset to the target concept's JSON Schema node, carrying `sourcePath` and `destinationPath` (manifest `enumerations`, five of them: `word.wordTypes`, `graph.graphType`, `property.type`, `relationship.relationshipType`, `dog.breed`). Its values are bare strings (a key, a slug, an alias), not references. Rule 10 reads it beside the first (story graph-operations-first-slice #123). No operation writes it, and only firmware's own concepts carry it.
- **Firmware's own relationship-type element** `property-enumeration.json` says "Connects a Concept Header to a Property": a third shape no writer uses.

On brain-fresh-t (read only, `docker exec brain-fresh-t cypher-shell`): 10 `ENUMERATES` of the first shape, 5 of the second.

**What the two operations do** (`src/operations/catalog/graph/enumerate.js`, `unenumerate.js`, on `_enumerations.js` and `_properties.js`).
- **Both:** `owner-and-admins`; lock the concept's header; `P.load` (refusing `not-own-concept`, `firmware-concept`, `tangled-tree` and the rest before the input matters); `P.commit` with the schema as it is, so a catch-up is written and can refuse `not-own-node` or `marked-field`; record a change entry; sign nothing. The write path holds an admin's write on a protected concept (`protected-concept`).
- **`enumerate`** then refuses, in order: `not-enumerable` (`E.holdsReference(piece)` is null), `refuses-references` (`E.acceptsReference(piece)` is false), the source's `unknown-concept`, `reserved-source` (the header's key is `word` or `graphContext`, `EL.RESERVED_KEYS`) and `no-superset` (not exactly one superset), all in `E.sourceOf`; then `enumerated-elsewhere`. It answers `enumerated` or `already-enumerated`, with `values`: the concept's elements judged by rule 10 over **every** enumerated field of the concept. `values.notAllowed.count` counts element-and-field entries, of which 50 are named, each with its `field`. So when the concept has another enumerated field, the count for this property alone cannot be read from the answer past 50 entries.
- **`unenumerate`** answers `unenumerated` or `not-enumerated`, with `source` (null when the links ran from more than one start, or from a set).
- **No refusal carries the facts its sentence needs.** `enumerated-elsewhere` names the other source, `refuses-references` its keywords and `not-enumerable` the type, in the message alone, which no page shows.

**What `update-property` does to a property with a source** (ADR 0018's Context, and the ledger row `2026-11-19-property-writes-drop-enumerations`, OPEN). It never reads `ENUMERATES`. It changes such a property to any type, or adds an `enum`, `const` or `pattern` through `schema`, and the link stays. Rule 4 and rule 10 then refuse every value but null between them. ADR 0018's owner decision 5: this ADR adds an `update-property` refusal for it.

**The story's two questions for the Architect.**
1. *Which concepts the chooser can know the operation would refuse as a source.* Both `reserved-source` and `no-superset` can be known before a send: each depends only on the header's key and its supersets. `list-concepts` answers neither today: it gives `hasSuperset` (one or more, not exactly one) and no key. Decision 4 adds the answer.
2. *What `update-property` does to a property with a source, and whether a row's choose control must follow its type.* Today it lets the type go and keeps the link. Decision 2 refuses that. The choose control follows the type through the re-read after every change (ADR 0018 Decision 4), so it needs nothing more.

**Story 20, "Edit a word"** (branch `A12.8-edit-a-word`, ADR 0010 to be renumbered 0020, Done). Its edit form and story 4's new-element form choose a field's input with `explorerChange.inputOf`: a property whose `describe-concept` entry has `enumerates.concept` gets the chooser over that concept's elements, which sends one `tapestry:<key>`. A field firmware's shape fills (`describe-section`'s `firmwareEnumerated`) stands read-only. A list field with a source gets the same one-value chooser, which sends a string where the schema wants a list (Decision 11).

**Measured on brain-fresh-t** (read only, inside the container): `list-concepts?pov=everyone&limit=200` answered 62 concepts in 0.19 s, then 0.06 s. Every concept there has exactly one superset, and none is keyed `graphContext`.

**Concepts touched.** Oriented on brain-fresh-t with `/api/concept-graph/summaries`, then `/node/<handle>/neighbors` for `property` and `superset`, then `/node/<handle>` for `property`. Each handle takes the instance's assistant key, resolved at runtime and never written in code.
- `39998:<SBA>:property`: the property whose values come from a concept; the link ends at its node.
- `39998:<SBA>:superset`: the source's superset, where the link starts.
- `39998:<SBA>:concept-header`: the concept whose Properties tab this is, and the source.

No concept's definition changes.

## Options considered

The question that shapes the design is where the page learns what a control, a chooser row, a toast's count and a refusal's sentence need: from the operations, or from re-reads and its own copies of their rules.

### Option A: the operations answer the facts

- **What it is.** Each fact comes from the function the operation itself uses, carried in an answer that exists:
  - `list-concepts` gives each concept `asSource`, from the test `E.sourceOf` makes;
  - `describe-concept` gives each property `holdsReference`, from `E.holdsReference`;
  - `enumerate`'s `values` gives the count for the property it linked;
  - `enumerate`'s refusals carry the source, keywords or type their sentences name;
  - `update-property` gains its refusal.
- **For it.**
  - The chooser lists exactly what `enumerate` takes, so CH203's caption is true, `graphContext` and the concepts with two supersets included.
  - Every sentence fills from the answer it stands for, with no wait for a re-read.
  - No rule of the operations is copied into the page: ADR 0018's choice, for the same reasons.
- **Against it.** Five server files change their answers, each by one key or one extra. Their suites and `help-matches-answers` follow.

### Option B: the page derives what it needs

- **What it is.** Only the `update-property` refusal changes on the server.
  - The chooser lists `list-concepts`' rows with `hasSuperset`, less the concept word, which `placement=true`'s `word` names.
  - `graphContext` and a concept with two supersets come back as refusals (CH217, CH218).
  - A row's choose control copies `holdsReference` into `explorerChange.js`.
  - The count is read from the named entries.
  - CH215's and CH216's slots are filled from the re-read the refusal starts.
- **For it.** A smaller server change.
- **Against it.**
  - CH203 says the chooser leaves out concepts with more than one superset, and it would list them.
  - `placement=true` walks every concept's placement to name one key.
  - The count is wrong for a concept with another enumerated field and more than 50 entries.
  - A refusal panel waits for a re-read, or names the wrong concept or type if the re-read races another change.
  - A rule copied into the page drifts from the operation's.

### Option C: a dry run of `enumerate` for each chooser row

- **What it is.** `enumerate` takes `dryRun`, as `remove-property` does (ADR 0018). The chooser tries each concept before listing it.
- **For it.** The list would be exactly what `enumerate` would take for this property, `refuses-references` and `enumerated-elsewhere` included.
- **Against it.**
  - One call for each of 62 concepts each time the chooser opens.
  - The two refusals it would add to the prediction are about the property, not the concept, so they would empty the whole list without saying why. CH214 and CH215 say why.

## Decision

We chose **Option A**. It keeps ADR 0018's rule that a control and a choice show only where the operation's own function says the write would be taken. Every sentence is filled from the answer it explains. What we trade away is one key or extra in each of five answers, documented in each operation's help.

### Decision 1: the shape the Explorer writes

The Explorer writes BIBLE §6's shape through `graph enumerate` and takes it out through `graph unenumerate`. It never writes firmware install's shape:
- no operation writes firmware install's shape;
- its values are bare strings, so story 4's and story 20's chooser, which sends `tapestry:<key>`, could not fill such a field;
- a field linked in both shapes would need a value both rules allow, which no value is.

Firmware's shape stays on firmware's concepts. The tab shows no control on those (CH162).

### Decision 2: `update-property` refuses `enumerated-field`

**The declaration** (in `_enumerations.js`, beside the other link refusals, exported as `E.ENUMERATED_FIELD`): `enumerated-field`, 409, "A change that would leave a property with a source unable to hold a reference: one an ENUMERATES runs into, whose new type, list item type or other keywords `graph enumerate` would refuse at link time (not-enumerable or refuses-references). graph unenumerate takes the link out first".

**The check.** In `update-property.js`'s step 7, after `has-properties` and before `P.commit`:
1. Only when the piece changed (`!P.same(was, def)`).
2. `links = await E.linksInto(read, key)`. None: no check.
3. `wasOk = !!E.holdsReference(was) && E.acceptsReference(was)` and `nowOk` likewise on `def`.
4. Refuse when `wasOk && !nowOk`. A property already unable to hold a reference stays free to change, so a change back to text is never refused (owner decision 2).

**The refusal.** `input` is `type` when `inputs.type` was given and `E.holdsReference(def)` is null, else `schema`. `node` names the source:
- `{ tapestryKey, name, author: null }`;
- from the first link by start: its concept's header and name when it has one, else the start's key and name.

The message names the property, its place and concept, the source, what would refuse (as `say.notEnumerable` or `say.refusesReferences` word it), and `graph unenumerate`, and ends "Nothing changed." Its function is `E.say.enumeratedField`.

**Its help.** `refusals` gains `E.ENUMERATED_FIELD`. The description's second paragraph gains one sentence after the marked field's: a property with a source keeps a type and keywords that can hold a reference (`enumerated-field`); `graph unenumerate` takes the link out first.

**The order.** `bad-type` and `has-properties` come first, then `enumerated-field`, then `commit`'s. `update-property.js` requires `_enumerations.js`, which requires `_properties.js` and not the other way, so no cycle forms. Nothing in `P.commit` changes, and `add-property`, `remove-property` and `set-schema` are unchanged (see Out of scope).

### Decision 3: `describe-concept` gives `holdsReference`

Each entry of `properties` gains `holdsReference`: `'one'`, `'list'` or null, `E.holdsReference(rec.piece)` (null for a record with no piece). The schema:
- `PROPERTY.required` gains it;
- its description: "Whether it can hold a reference, tapestry:<tapestryKey>: one, a list of them, or null, as graph enumerate's not-enumerable test reads its type".

`describe-concept.js` already requires `_enumerations.js` as `EN`.

### Decision 4: `list-concepts` gives `asSource`

**The test, shared.** `_enumerations.js` gains `sourceRefusal({ oKey, supersets })`. It answers:
- `'reserved-source'` when `EL.RESERVED_KEYS` holds `oKey`;
- else `'no-superset'` when `supersets !== 1`;
- else null.

`sourceOf` uses it for both of its refusals, with the same messages, so the two can't differ.

**The row.** `list-concepts`' page statement gains `COUNT { MATCH (h)-[:${T.INIT}]->(s:Superset) WHERE s.tapestryKey IS NOT NULL RETURN DISTINCT s.tapestryKey } AS supersets`, beside `hasSuperset`. `run` sets each concept's `asSource = E.sourceRefusal({ oKey: h.oKey, supersets })`, with `h` from the `headersByKey` it already reads. The schema:
- `CONCEPT.required` gains `asSource`;
- its type is a string, enum `['reserved-source', 'no-superset']`, nullable;
- its description: "null when graph enumerate takes this concept as a source; else the refusal it gives: reserved-source or no-superset";
- the description's `concepts` paragraph names it.

### Decision 5: what `enumerate` answers and refuses with

**The count for the property.** `valuesReport(read, concept, fields, pov, place)` gains `place`, the linked property's (`P.placeOf(st.oKey, path)`, which `enumerate` computes already). `values` gains `forProperty: { field: place, count }`. `count` is the findings whose `field` is `place`, counted over every element judged, not only the 50 named. `VALUES` gains it as required, described "The entries of notAllowed for the property this call linked: its place, and how many elements hold a value there the link doesn't allow".

**The refusals carry their facts.**
- `enumerated-elsewhere`: `node` for the other source, as Decision 2 builds it, from `elsewhere[0]` and the `headers` it reads.
- `refuses-references`: `keywords`, the own and items keywords `tryReference` names, each once, in that order. None when the piece doesn't compile alone or its `minItems` is too many.
- `not-enumerable`: `holds`, `P.viewType(rec.piece)` when it is a string.

**`Refusal`** (`src/operations/refusal.js`):
- `EXTRA_FIELDS` gains `holds`;
- the constructor copies `keywords` when it is an array, keeping its strings;
- the header comment names both, with this ADR.

`src/operations/openapi.js`'s `REFUSAL_SCHEMA` documents `holds` and `keywords`. **`answerOf`** (`explorerChange.js`) passes `keywords` (the strings) and `holds` (a string) on a `refused` answer, beside `node`.

### Decision 6: the row's control (criteria 1, 2 and 4), pure, in `explorerChange.js`

`propertyRows(rows, facts)` gives each model two more fields, by the row's `valuesFrom` (`list-properties`: every `ENUMERATES` into the node, which is what `unenumerate` takes out and `enumerated-elsewhere` reads):
- **`values`**:
  - `'stop'` when `change` and `valuesFrom` is not empty;
  - `'choose'` when `change`, `valuesFrom` is empty, and the property's `holdsReference` (Decision 3) is not null;
  - null otherwise.

  A row with no `change` (the primary property, another author's node, a row outside the writes' tree, any row of a firmware or another author's concept) gets null, as criterion 1 asks.
- **`locked`** gains `{ why: 'source' }` when `valuesFrom` is not empty, `holdsReference` is not null, and neither `marked` nor `group` applies (Decision 10).

**`{source}`** is the cell's own words, `explorerConcept.valuesFromParts(row.valuesFrom, WORDS).text`, so CH201 names what the column names.

**Where it stands.** In the "Takes its values from" cell, which takes `explorer-cell-control` and a `.explorer-property-stack` holding the value, then the control. That is the drawing's lines 261 to 265 (breed) and 319 to 324 (coat). The value keeps today's `ValuesFrom` link, or "No concept" (X118), in `.explorer-property-text`.

**The control.** One `explorer-text-control body-small` button:
- CH200 or CH201's shown text, and its accessible name from the form after "Its accessible name", filled with `{property}`, `{concept}` and `{source}`;
- "Choose a concept" has `aria-expanded`, and takes `explorer-control-open` while its card is open (drawing line 321's `coatChooseCls`);
- one copy only, since the column stays at every width.

The tab order is then the guide's at both widths, with no reordering. Wide: name, values control, Change, Delete. Under 1024 px: name, Change, Delete (under the name), then the values control.

### Decision 7: the chooser card (criterion 2)

`ConceptChooserCard.jsx` is the row's card for `{ kind: 'values', key }` in story 18's `open` state, so opening it closes the add form or any card, and opening another closes it (ADR 0018 Decision 6). It stands through `rowAfter`, as the change card does: a `section.explorer-change-form.explorer-row-card-box.explorer-row-chooser`, `aria-labelledby` its title, drawing lines 329 to 349.

- **Title** CH202, `h4.body` (drawing line 333).
- **The list.** `ChooserShell` (story 8's, `Chooser.jsx`) gains `inline` (default false). With it, the shell is `.explorer-chooser.explorer-chooser-inline`, which takes no position, width, border, padding or shadow. Inside it:
  - **The read.** `list-concepts?pov=everyone&limit=200`, every page (`useReadAll`, `'concepts'`), made when the card opens, never before.
  - **Which rows.** Those whose `asSource` is null.
  - **Each row.** Its `name` (X84 when it has none), then its tapestryKey cut to 8 in mono, as story 4's `Choices` draws a row.
  - **The filter.** It keeps a row whose name holds the text, case aside.
  - **While it reads**, `Skeleton`. **After it fails**, X43 filled as the Concepts table fills it (`FILLS.concepts`).
- **Caption** CH203 under the rows, through `boldWords`.
- **Focus** goes to the filter box when the card opens.
- **Esc** closes the card and returns focus to CH200 (the shell's `onClose`). Choosing closes it the same way, then sends.

The rows stay buttons in a `ul`, as every chooser of the Explorer has them since story 4. They are not the drawing's `role="listbox"` options, which would need arrow-key handling no chooser has.

### Decision 8: sending, and the answers (criteria 2 to 4)

**The calls.** `PropertiesTable` holds one `useChange` for `/api/tapestry/graph/enumerate` and one for `/unenumerate`, and a `going: { key, kind: 'choose' | 'stop', source }` state.
- Choosing sends `{ property, source: <the row's tapestryKey> }`. Stop sends `{ property }`.
- While `going` is set:
  - the row's values control reads CH204 or CH205, with `aria-disabled="true"` and `explorer-text-control` muted (`.explorer-text-control[aria-disabled="true"]`, drawing line 17), so focus stays on it;
  - its presses do nothing, and so do the row's Change and Delete, as ADR 0008 holds a row's other control while Remove goes;
  - `going` holds until the re-read after the answer has landed, so the control never flashes back to its old words.

**The toast,** through `explorerChange.propertyToast`, which gains four outcomes:

| Outcome | Sentence | Links | Tick |
|---|---|---|---|
| `enumerated` | CH206, then CH208 when `values.forProperty.count > 0` | CH209, then CH34 | yes |
| `already-enumerated` | CH207 | none | no |
| `unenumerated` | CH210 | CH34 | yes |
| `not-enumerated` | CH211 | none | no |

- `{source}`:
  - for `enumerated`, the chosen row's name;
  - for `already-enumerated`, `data.source.name`, else the chosen row's name;
  - for `unenumerated`, the control's `{source}`.
- CH208's form:
  - its form for one when the count is 1;
  - its "at least" form when `values.beyond` (owner decision 4);
  - else its form for `n`.
- CH209 goes through `Toast`'s `more` (ADR 0018 Decision 11), with `tab('elements', concept.key)`, the Elements tab with no choice pressed. "Fails" there judges the schema rule, not the link.
- These four outcomes never add CH187: the schema did not change.
- "Close" takes CH64's long form with `{name}` the property, as story 18's toasts do.

**After every answer.** `reread()`, then focus to the row's values control once the re-read's rows are drawn: "Stop taking values from {source}" after `enumerated` or `already-enumerated`, "Choose a concept" after `unenumerated` or `not-enumerated`. This goes through `setFocusTo({ kind: 'values', key })` and the `ctl` map's `'values'` entry.

### Decision 9: refused (criterion 5)

**Where.** A failure panel at the top of the Properties card, after the caption's lines (`.explorer-properties-note`) and before the add form or the table (drawing lines 167 to 171). It is `ChangeFailure` in a new `.explorer-properties-failure`, the drawing's `.pp-panel-top` (line 60). Its role is `alert`. Focus returns to the row's values control (the guide's "Where"). It stands until the next send of the tab, or until a form or card opens: one panel at a time.

**`propertyFailure(answer, place, ctx, WORDS)`** gains `place` `'choose'` and `'stop'`, and `ctx.source` (the chosen concept's name, or the control's `{source}`). The title is CH212 for `choose` and CH213 for `stop`, filled with `{property}` and `{source}`. Then:

| Answer | Sentence | Reread |
|---|---|---|
| `held` | CH47, `{concept}` the page's | no |
| `unreached` | CH52, with "Try again" (X33) resending the same call | no |
| `refuses-references` with `keywords` | CH214, `{keywords}` each in mono, joined by "and" | no |
| `enumerated-elsewhere` with `node` | CH215, `{other}` `node.name` | yes |
| `not-enumerable` with `holds` | CH216, `{type}` in X117's words | yes |
| `reserved-source` | CH217 | yes |
| `no-superset` | CH218 | yes |
| `marked-field`, `not-own-node` | CH192 and CH51 as story 18 fills them | yes |
| anything else, and any of the above without its fact | CH43 as title, CH54, CH53 opening the code alone | no |

`enumerated-elsewhere` re-reads although the guide's list leaves it out: drawing state 17 shows the row reading **hair color** with its stop control after it (owner decision 5). `{keywords}` and `{type}` go through `ChangeFailure`'s `sentence`. Their mono runs come from `explorerChange.fillRuns`, whose mono slot joins a list with "and".

### Decision 10: the change card on a row with a source

When `locked.why === 'source'`, CH168's radio buttons give way to the type as plain text, with the new line under it (owner decision 3). This is story 18's state 7 shape, with no new drawing. Required and Description stay open. The line is **CH219**, filled with `{property}`, `{source}` (Decision 6) and `{type}` in X117's words. So the Explorer never sends a change `enumerated-field` would refuse.

That refusal can still come, when another reader chose a source while this card was open. It stands in the change card's panel, titled CH190, with **CH310** (owner decision 3), `{source}` `node.name`, and a re-read. Without `node` it reads CH54.

### Decision 11: a list of text with a source, in the element forms

Story 16 lets a list of text take a source. `inputOf` gives such a field story 4's one-value chooser, in the new-element form and in story 20's edit form. Its one `tapestry:<key>` is then refused, since the schema wants a list. `inputOf` (`explorerChange.js`, on this branch) therefore returns null for a property with `enumerates.concept` whose `type` is `array`, before its chooser branch (owner decision 6):
- the new-element form draws no input for it, as for any list;
- story 20's `editRows` shows it read-only, as it shows any list value.

A text property with a source keeps its chooser in both. A chooser that picks several is a later design. *(Since designed: ADR fibercode-v2/0008 gives such a list a chooser of several in every element form, so the two points above no longer hold for a list of text.)*

### Decision 12: looks and reach (criterion 6)

**The drawing is the reference.** The Implementer builds to `Properties.dc.html`'s CSS (lines 13 to 77) and compares states 14 to 17 in Light, Dark and 760 px before handing over, with the strip's buttons. New mappings beyond ADR 0018 Decision 12's table, each class searched in this branch's `explorer.css` and none found:

| Drawing | The Explorer's class |
|---|---|
| the values cell, `.pp-cellc` `.pp-stack` `.pp-txt` | ADR 0018's `explorer-cell-control`, `.explorer-property-stack`, `.explorer-property-text` |
| `.tc[aria-disabled="true"]` (line 17) | `.explorer-text-control[aria-disabled="true"]`, which exists |
| the chooser's box, `.pp-box` with `gap: var(--space-2)` (line 332) | `.explorer-row-card-box` with new `.explorer-row-chooser` (the gap) |
| `.pp-choices`, `.pp-choice` (lines 65 and 66) | `.explorer-chooser-rows`, `.explorer-chooser-row`, scoped by `.explorer-chooser-inline` (below) |
| `.pp-panel.pp-panel-top` (lines 59 and 60) | `explorer-failure explorer-change-failure` in new `.explorer-properties-failure` (the margin) |

**Where the shared chooser differs from this drawing.** Found facts, quoted from both files:

| Piece | The shared rule (`explorer.css`) | `Properties.dc.html` |
|---|---|---|
| The rows' height | `.explorer-chooser-rows { max-height: 264px; margin: var(--space-2) 0 }` | `.pp-choices { max-height: 352px; margin: 0 }`: 8 rows in view |
| A row's gap | `.explorer-chooser-row { gap: var(--space-2) }` | `.pp-choice { gap: var(--space-3) }` |
| The key's color | `.explorer-chooser-key { color: var(--text-muted) }` | `hsl(var(--foreground))`, inline (lines 336 to 344) |
| The caption | `.explorer-chooser-caption { margin: 0 }` | `margin: var(--space-2) 0 0` (line 347) |

This ADR scopes all four to `.explorer-chooser-inline` and leaves the floating chooser as it is.

**Kept rules.** 44 px targets, the 2 px focus outline, no motion, nothing red but the failure panel, the toast's role `status` and the panel's `alert`. At 760 px nothing scrolls sideways: the chooser card takes the table's width less 16 px each side (`.explorer-row-card > td`).

### Decision 13: the words

`src/lib/explorerWords.js` gains, quoted from the words file:
- CH200 to CH218. CH200 and CH201 are arrays (shown text, accessible name), and CH208 an array of its forms in the file's order;
- CH219 and CH310, once the owner approves their words and they are in the file (owner decision 3);
- CH208's third form, likewise (owner decision 4).

`test/tapestry-explorer-change-lib.test.js` holds them to the words file (Phase 3).

## Consequences

- **What this enables.**
  - A writer links a property to the concept its values come from, and takes the link out, where they read it, and sees at once how many elements hold a value the link doesn't allow.
  - The element forms of stories 4 and 20 then give that field its chooser.
  - `list-concepts`' `asSource`, `describe-concept`'s `holdsReference` and the refusals' new facts serve every client, the command line included.
  - `update-property` can no longer strand a link: half of the ledger row `2026-11-19-property-writes-drop-enumerations`.
- **What it costs.**
  - One read of `list-concepts` each time a chooser opens: 0.06 to 0.19 s for 62 concepts on brain-fresh-t.
  - Two calls for a change of source (the owner's decision 4 on the story).
- **What it constrains.**
  - `sourceOf` and `list-concepts` share `sourceRefusal`: a new reserved key changes both.
  - Tests that compare a whole `list-concepts` row, a `describe-concept` property, an `enumerate` answer or a refusal body must allow the new keys.
  - `help-matches-answers` holds each description to its answer.
- **Debt.**
  - `remove-property`, `set-schema` and a catch-up still take a property out with its link, and say nothing. Story 18's CH58 ("Nothing else is deleted.") is then not exact for a property with a source. The ledger row stays OPEN for those; the Implementer appends what this story closed.
  - `set-schema` can still give a property with a source a piece that refuses references.
  - A list of text with a source has no input in the element forms (Decision 11).
  - The chooser can't say why `refuses-references` or `enumerated-elsewhere` would refuse a row: those depend on the property, and come back as panels.
  - The shape question stays OPEN in its ledger row: firmware still writes its own shape, and firmware's `property-enumeration.json` still describes a third.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Branch.** `A12.9-values-from-a-concept`, on story 18's `673b13597`. If story 18 changes in its review, merge it in before Test Design. Only `staging` serves the Explorer, so no other branch is prepared. Story 20 (`A12.8-edit-a-word`) also edits `explorerChange.js`: whichever merges second keeps both (ADR 0006 Decision 10's rule). Decision 11's one line in `inputOf` is the only overlap.

**Server**
- `src/operations/catalog/graph/_enumerations.js`:
  - `ENUMERATED_FIELD` and `say.enumeratedField` (Decision 2);
  - `sourceRefusal`, used by `sourceOf` (Decision 4);
  - `valuesReport`'s `place` and `forProperty`, and `VALUES` (Decision 5);
  - the header's list names each.
- `src/operations/catalog/graph/update-property.js`: the check and the refusal (Decision 2); its header names this story and ADR.
- `src/operations/catalog/graph/enumerate.js`: `node`, `keywords` and `holds` on its three refusals; `place` to `valuesReport` (Decision 5).
- `src/operations/catalog/graph/describe-concept.js`: `holdsReference` (Decision 3).
- `src/operations/catalog/graph/list-concepts.js`: `supersets` in the page statement, `asSource` on each row, the schema and description (Decision 4).
- `src/operations/refusal.js`, `src/operations/openapi.js`: `holds` and `keywords` (Decision 5).
- `docs/GRAPH_OPERATIONS_CATALOG.md`:
  - `update-property`'s refusals name `enumerated-field` and this ADR;
  - `enumerate`'s row names `values.forProperty`;
  - `list-concepts`' names `asSource`;
  - `describe-concept`'s names `holdsReference`.
- `BIBLE.md` §6, "Allowed values": one sentence that `graph update-property` refuses a change that would leave a linked property unable to hold a reference.
- `clients/cli/skill/SKILL.md`: the same, where it names `update-property`.
- `ledger/2026-11-19-property-writes-drop-enumerations.md`: a dated line that `update-property`'s half is closed by this ADR; the row stays OPEN.

**Shared rules** (`src/lib/explorerChange.js`, still zero requires):
- `propertyRows`'s `values` and `locked.why === 'source'` (Decision 6);
- `answerOf`'s `keywords` and `holds` (Decision 5);
- `propertyFailure`'s `choose` and `stop` places and codes, and `enumerated-field` on `change` (Decisions 9 and 10);
- `propertyToast`'s four outcomes and `forProperty` count (Decision 8);
- `inputOf`'s list rule (Decision 11);
- a pure `sourceChoices(rows)` giving the chooser's rows (`asSource === null`, by name as `list-concepts` orders them).

The header lists them under "Story tapestry-explorer-change #16".

**Words.** `src/lib/explorerWords.js`: Decision 13.

**Page** (`ui/src/pages/explorer/`):
- `PropertiesTable.jsx`:
  - the values cell's control;
  - `going`;
  - the two `useChange`s;
  - the top panel;
  - `open.kind === 'values'` in `rowAfter`;
  - focus to `'values'`.
- `ConceptChooserCard.jsx`, new (Decision 7).
- `Chooser.jsx`: `ChooserShell`'s `inline`.
- `ChangePropertyCard.jsx`: the `source` lock with CH219, and `enumerated-field`'s panel.
- `explorer.css`:
  - `.explorer-row-chooser`, `.explorer-properties-failure`, and the `.explorer-chooser-inline` rules (Decision 12);
  - the stack in the values cell.

**Tests** belong to Phase 3. The Tester will want:
- **`update-property`:**
  - `enumerated-field` for string to number, to object, to a list of numbers, and a list of strings to a list of numbers;
  - an `enum` through `schema`;
  - no refusal for string to a list of strings, for a description-only change, and for a property already unable to hold one;
  - nothing written on the refusal;
  - `node` names the source.
- **`enumerate`:**
  - `values.forProperty` equals the full count with another enumerated field and more than 50 entries;
  - `node`, `keywords` and `holds` on their refusals.
- **`list-concepts`:**
  - `asSource` for `word`, a `graphContext` header, none and two supersets;
  - parity with `sourceOf` over the same headers.
- **`describe-concept`:** `holdsReference`, with parity against `E.holdsReference`.
- **`Refusal`:** `holds` and `keywords`.
- **`help-matches-answers`** and the catalog guards.
- **Lib tests:**
  - `propertyRows`'s `values` for each row kind;
  - `propertyFailure`'s two places;
  - `propertyToast`'s four outcomes and CH208's three forms;
  - `inputOf`'s list rule;
  - `sourceChoices`;
  - the words check.
- **A page suite** on story 4's harness, the reads and operations mocked:
  - drawing states 14 to 17;
  - CH204 and CH205 with `aria-disabled`;
  - focus after each answer;
  - Esc in the chooser;
  - the top panel;
  - one open thing;
  - the change card's `source` lock.
- **Fixtures.** brain-fresh-t has no concept with two supersets, none keyed `graphContext`, and no element holding a value a new link would refuse.

## Out of scope

- `remove-property`, `set-schema` and the catch-up taking a property out with its link (Debt).
- Firmware's own shape and its migration (ledger `2026-11-19-enumerates-has-two-shapes`).
- Choosing a source on the add form, swapping sources in one write, and a set as a source (the story's Out of scope).
- A chooser that picks several elements for a list field.
- Changing the elements whose values the link does not allow.

## Decisions for the owner

*All six approved as recommended by the owner on 2026-12-15, including the drafted wording of CH219, CH310 and CH208's "at least" form.*

1. **Write BIBLE §6's shape, not firmware install's.** Recommended. It is the documented shape and the one `enumerate` writes. Story 20's chooser reads it, and rule 10 checks it. Firmware's bare-string shape has no writer, and a field in both shapes could hold no value (Decision 1).
2. **`enumerated-field` refuses any change `enumerate` itself would refuse at link time, not only a change of type.** Recommended: one invariant, with the test `enumerate` uses (`holdsReference` and `acceptsReference`). It catches an `enum` or `pattern` sent through `schema` from the command line, as the ledger row's fix asks. It refuses only a change that *breaks* a property that could hold references, so an already broken one can be fixed. The alternative is your decision 5's letter, the type and item type alone.
3. **The change card locks what a property with a source holds, with a new line.** Recommended over ADR 0018's sketch of two radio buttons (text and list), which needs a drawing no state has. The cost: text to a list of text with a source is then stop, change, choose. Proposed words:
   - **CH219**, under the type as plain text: "{property} takes its values from **{source}**, so it stays {type}. Stop taking values from **{source}** first to change what {property} holds."
   - **CH310**, the sentence of CH190's panel for `enumerated-field`: "{property} takes its values from **{source}**, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from **{source}** first, then change what {property} holds."
4. **CH208 gains an "at least" form** for a concept with more than 10,000 elements (`beyond`), as CH187 has. Recommended: "At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed."
5. **`enumerated-elsewhere` re-reads the table.** Recommended, to match drawing state 17, which shows the row with the other source after the refusal. The guide's re-read list leaves it out; the guide's list gains it.
6. **A list of text with a source takes no input in the element forms** (Decision 11), until a chooser that picks several is designed. Recommended over offering "Choose a concept" on text rows only. That alternative would depart from criterion 2 and the guide, and would leave a list linked from the command line just as broken in the forms.
