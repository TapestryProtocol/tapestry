# ADR 0019: Place a word in a concept, and take it out

**Status:** Accepted
**Date:** 2026-12-15
**Renumbered:** 2026-12-15, from ADR 0009 and story 9, which the sets story took first on staging (Loom A12 memo 216).
**Story:** `engineering-team/stories/tapestry-explorer-change/19-place-a-node.md`

**Decided by the owner, 2026-12-15:** as recommended — (1) merge staging (with delete-a-node, PR #485) before Test Design, so the last-concept sentence offers "Delete {name}…" wherever the title row does; (2) Main, MoveElement and Refused are redrawn in a separate design commit on this branch, before the code; (3) no tick on the two new "Nothing changed" toasts, as for make-a-concept.

## Context

Stories 4 to 6 built the change pieces and story 5's add from the name box (ADRs 0004 to 0006). This story puts two controls on a word's page, in the card "Concepts {name} is an element of" (X134): "Add {name} to a concept" (CH5) at the head, and "Remove {name} from {concept}" (CH6) on each concept's line. They send `add-to-concept` and `remove-from-concept`.

**What binds.**
- The story's ten criteria.
- The guide's subsection "Placing a word in a concept, and taking it out (A12.7)", with decisions 33 to 37 (approved 2026-12-15).
- Words CH220 to CH244, and CH5, CH6, CH14, CH27, CH30, CH34, CH43, CH45, CH47, CH48, CH52 to CH54, CH64, CH72, CH73, CH143, X33, X43, X85, X134, X135, X183, L19.
- The drawing `product-team/guides/tapestry-explorer-wireframes-phase2/PlaceInConcept.dc.html`: twelve states, Light and Dark, 1440, 900 and 760 px. Every look below points at that drawing's CSS rather than restating it (ledger `2026-12-15-restated-design-loses-details`).
- The owner's follow-up inside this story's build: redraw Main, MoveElement and Refused, so a word in one concept shows CH241 in place of "Remove Rover from dog" (Decision 14).

**What the operations do** (`src/operations/catalog/graph/add-to-concept.js`, `remove-from-concept.js`, `_memberships.js`, `_elements.js`):
- **Both refuse the node itself** through `M.theNode`: a tag (`tag-node`), and a node another operation looks after (`made-elsewhere`, from `X.changedElsewhere`: core nodes, JSON schemas, properties, sets and supersets, graph rules). A concept header is taken as the node.
- **Both refuse the concept** through `M.theConcept`: `reserved-key` (keys `word` and `graphContext`) and `no-superset`. The add also refuses `made-elsewhere` for a concept whose elements another operation makes (`X.madeElsewhere(uuid)`, matched by firmware address). For a word as the node, every such concept is also one that makes the node looked after, so a take-out never meets that case on a word.
- **`add-to-concept`** takes `node`, `concept`, an optional `set`, `fields` and `tolerate`. It answers `added` or `already-element`, with `change`. On a misfit it refuses `invalid-fields` or `value-not-allowed`, with `problems` (ADR 0004 Decision 7). For one of the instance's own words it refuses `name-in-use`, naming the other element in its message only.
- **`remove-from-concept`** takes `node`, `concept` and an optional `set`. It answers `removed` or `already-removed`. Its `change.changes` holds one `section-removed` per section it took, with the section whole in `was`. Before writing, it refuses:
  - `last-concept`, from its guard, the rule `node-has-a-concept`;
  - `firmware-membership`;
  - `author-claim`, naming the author in its message only;
  - `other-concept`, naming the other concept and the set in its message only.
- **Whose claim a membership is.** No read says it. Only the take-out's own checks (`M.firmwareMembership`, `M.authorClaim`) find it, inside the write.

**What the Explorer has.**
- **The card.** `WordConcepts.jsx` reads `list-node-concepts` (each concept's `tapestryKey`, `name`, `key`, `sets`). It shows a line only for concepts that are also in the page read's `data.concepts`, its order. It mounts only in `WordOverview.jsx`, and it has no `role`.
- **The page read.** `WordPage.jsx`'s `OneWord` reads `list-validation-nodes`. That gives `data.node` (`own`, `author`), `data.place` (`as: 'element'` for a word that is an element) and the kind line's concepts. Its only re-read, `readAgain`, blanks the whole page. `CheckedWord` and `UncheckedWord` are two components, so a word that gains or loses its first JSON Schema node remounts the Overview.
- **Story 4's pieces.** `canChange`, `useChange`, `answerOf`, `ChangeForm`, `ChangeFailure`, `FieldInput`, `formFields`, `fieldsOf`, `problemTargets`, `problemLine`, the toast.
  - `answerOf`'s `refused` keeps only `code`.
  - `useReadOne.retry()` blanks its card while it reads.
- **`Chooser.jsx`.** It is written for an enumerated field: it reads `list-elements` itself and takes `entry.enumerates`.
- **Staging is 11 commits ahead of this branch** (`nousclawds4/staging`, 88d68a728). They hold delete-a-node (story 7, ADR 0007, PR #485):
  - `useDeleteWord` and `ConfirmDelete`, with "Delete {name}…" (CH14) on a writer's own words;
  - `answerOf`'s `held` keeping `concepts`;
  - `useChange(path, { keepToast })`, whose send answers `null` while a call is out;
  - `ToastContext.show(t, { path })`.
- **Story 15, "Make a concept"** (ADR 0015, branch `A12.6-make-a-concept`, being built now, with staging merged in). This ADR assumes it brings:
  - `ChangeForm`'s `className`;
  - the shared form's looks fixed once (owner decision 1: inputs up to 480 px, 16 px between items, a 16 px semibold title, no margin on the failure panel in a form);
  - `Refusal` copying `holder` (`{ tapestryKey, name, key }`), and `answerOf`'s `refused` passing `input` and `holder`;
  - `Toast`'s `tick`;
  - `ToastContext`'s `at`.
  
  Decision 15 says what to do if it lands later.

**Concepts touched.** The three-call orientation was run on brain-fresh, whose assistant key differs from every other instance's; handles take the key resolved at runtime and never written in code.
- `39998:<SBA>:concept-header`, the concept added to or taken out of;
- `39998:<SBA>:superset`, where an add goes with no set chosen;
- `39998:<SBA>:set`, a set chosen on the add;
- `39998:<SBA>:json-schema`, which judges the add;
- `39998:<SBA>:word`, whose line never carries a control.

No concept's definition changes.

## Options considered

### Option A: the page knows what is fixed, and learns the claims from a first refusal; two read fields and three refusal fields on the server

- **Fixed facts, before any press.** The page knows these from two small additions to existing reads:
  - whether the operations take this node at all;
  - which lines are reserved (by `key`);
  - which line is the last;
  - which concepts the add accepts.
- **Claims, after a first refusal.** Firmware's and another author's memberships are learned from a first refusal, and that line's CH6 goes for the rest of the visit. This is how the guide and the story's criterion 8 design it, and how A12.12's move is designed.
- **The panels' names.** The refusals that the panels must name (the other element, the author, the other concept and its set) carry those as structured fields, so the page never reads an operation's message.
- **The card.** It is built from story 4's and story 5's pieces, with the chooser's list part pulled out so two new choosers can use it.

For it: it builds exactly the approved design. It needs no new operation. Every row of the chooser works. The panels are filled from facts, not from parsing.

Against it: a reader presses "Remove" once on a firmware or claimed line to learn it. A reload brings that control back.

### Option B: a pre-check read that answers, per line, every refusal the take-out would give

- **What it is.** A new read, or `remove-from-concept` with a dry run, called for each line when the card opens. It answers `firmware-membership`, `author-claim`, `other-concept` and `last-concept` before any press, and the page hides each refused line's CH6 from the start.
- **For it.** No wasted press.
- **Against it.**
  - It contradicts approved criterion 8 and the guide ("after a first refusal by a rule"). A firmware line would lose its CH6 with no words saying why, and the words file has none for that.
  - It runs `waysIn`, `conceptsOfNodes`, the firmware-list walk and the tag read for every line of every word page a writer opens.
  - A dry run through the write path takes the node's and the concept's write locks just to draw a page.

### Option C: the page alone, no server change

- **What it is.**
  - Reserved lines by `key`.
  - A looked-after node by `data.place.as`.
  - The chooser's exclusions by key names.
  - The name-in-use panel by a second `lookup-name` read.
- **For it.** Nothing changes on the server.
- **Against it.**
  - `place.as` is `element` for a graph rule's element, which both operations refuse every time.
  - A concept whose elements another operation makes is known by its firmware address, which the page has no way to know without hardcoding the assistant key (house rule). Another author's concept keyed `set` would be wrongly left out.
  - Concepts with no superset would be listed and then refused.
  - CH244's other concept and set cannot be found at all.

### Option D (for the add's send): lift story 5's add out of `NewElementForm` into a shared hook

- **What it is.** One `useAddToConcept` shared by the name box and the new card.
- **Against it.**
  - The two callers differ in where the fields come from (the form's own concept, against a concept chosen in the card), in the toast ("Open {name}" against none) and in what closes.
  - Lifting it means reworking a form that stories 4 to 6 test, for a shared part of about thirty lines.
  
  Rejected in favour of reusing the pure functions and components below.

## Decision

We chose **Option A**. It is the approved design, built on the read side's split (pure rules in `src/lib/explorerChange.js`, thin React around them). It adds to the server only what the page cannot know without guessing. We trade away a first press on a firmware or claimed line, which the guide accepts.

### Decision 1: who sees the controls, and what each line carries

- **`explorerChange.placeShown(role, data, takesMemberships)`** is true when all three hold:
  - `canChange('owner-and-admins', role)`;
  - `data.place` is an object with `as === 'element'` (staging's `deleteAsks` reads the same field);
  - `takesMemberships === true` (Decision 2).
  
  When it is false, no control shows anywhere in the card, not even a disabled one. That covers a concept header's page, a concept part's page and a graph rule's page.
- **`explorerChange.RESERVED_KEYS`** is `['word', 'graphContext']`, copied from `_elements.js` (the module has no requires). The Tester pins the copy to `X.RESERVED_KEYS`.
- **`explorerChange.lineStates(rows, refused)`** takes the card's lines in display order and a set of concept tapestryKeys. It gives one state per line:
  - `none` when the line's `key` is reserved;
  - `last` when exactly one line is not reserved. That line shows CH241 (Decision 11);
  - `none` when the line's tapestryKey is in `refused`;
  - otherwise `remove`, which shows CH6.
- **`refused` is learned.**
  - A take-out refused `firmware-membership` or `author-claim` adds that line's concept to it (Decision 10).
  - It lasts for the page's visit, as A12.12's move does. A reload brings CH6 back.
  - `other-concept`, `protected-concept`, an unreached graph and any other refusal leave CH6 in place.
- **Where the memory lives.** `refused` and the pending focus target (Decision 5) are held in `OneWord`, through a small hook `usePlacingMemory()`, and reach the card through the outlet context as `placing`. `OneWord` is keyed by the node, so the memory is per word. It also survives the Overview remount when a re-read moves the word between `CheckedWord` and `UncheckedWord`.
- **`role` reaches the card.** `CheckedWord` and `UncheckedWord` put `role` and `placing` in their outlet context (staging already passes `role` to them). `WordOverview` passes `role`, `data.place`, `data.node` and `placing` to `WordConcepts`.

### Decision 2: `list-node-concepts` says whether the operations take the node

- **A new field.** `list-node-concepts` answers `takesMemberships: boolean`. It is false when `add-to-concept` and `remove-from-concept` refuse the node as their node (`tag-node`, or `made-elsewhere` for a node another operation looks after), and true otherwise, a concept header included.
- **One definition.** `_memberships.js` gains `memberRefusal(facts, hit)`, which gives `'tag-node'`, `'made-elsewhere'` or null.
  - `theNode` calls it to choose its refusal, keeping its messages and its order. This is a refactor with no change in behaviour.
  - `list-node-concepts` reads `N.whoseNode`, then `M.lookedAfterElsewhere`, then `memberRefusal`, and answers `takesMemberships` as `=== null`.
- **The result schema** documents it. The field is always present, so the Explorer never treats a missing field as true.
- **Cost.** One node read, plus the concepts-and-headers read that `lookedAfterElsewhere` already makes. It is not measured; it follows `list-node-concepts`' own walk.

### Decision 3: `list-concepts` says which concepts take elements

- **A new input.** `list-concepts` gains `takes` (boolean, default false). With it, each row carries `takes: boolean`: whether `add-to-concept` and `create-element` take elements into it as the concept.
- **One definition.** A new pure function, `X.addRefusalOf({ oKey, uuid, hasSuperset })`, gives `'reserved-key'`, `'no-superset'`, `'made-elsewhere'` or null, in `theConcept`'s order.
  - `theConcept` calls it with `add` to choose its refusal, keeping its messages. A removal still refuses only the first two, and `made-elsewhere` only for a header as the node.
  - `list-concepts` computes it from the header row `headersByKey` already gives it (its `uuid`, and its key by `_memberships.js`'s `keyOf` rule) and the row's `hasSuperset`. `takes` is `=== null`.
- **Opt-in, as `counts` and `placement` are.** No other caller's rows change.

### Decision 4: the refusals the panels name carry their names

- **`add-to-concept`'s `name-in-use`** passes `holder: { tapestryKey: other.key, name: other.name, key: null }`. This is ADR 0015 Decision 4's `holder`, reused: "the node that holds what was asked for".
- **`remove-from-concept`'s `author-claim`** passes `author: claim.author`, the author's hex public key.
- **`remove-from-concept`'s `other-concept`** passes:
  - `other: { tapestryKey, name }`, the concept the refusal names (`F.conceptOf`'s `key` and `name`);
  - `via: { tapestryKey, name }`, the set the link runs from (`S.nodeOf`'s `key` and `name`).
- **`Refusal`** (`src/operations/refusal.js`):
  - it copies `author` when it is a string (added to `EXTRA_FIELDS`);
  - it copies `other` and `via` when each is a plain object with a string `tapestryKey`, keeping `tapestryKey`, and `name` when it is a string or null. One shape-checker serves both;
  - it copies `holder` as ADR 0015 has it.
  
  The header lists the new fields. `src/operations/openapi.js`'s `REFUSAL_SCHEMA` documents them.
- **No message, status or exit code changes.**
- **`answerOf`.** A `refused` answer passes on `input`, `holder` (ADR 0015), `author`, `other` and `via` when the body has them, each copied to the same shape. It never passes `error`. The `held` answer keeps `concepts` as staging has it.

### Decision 5: reading again after a change, without blanking the page

- **The page read.** `OneWord` gains `refresh()`, passed through the outlet context.
  - It re-reads `list-validation-nodes` with no `reading` state, keeping the page drawn until the answer lands, and then swaps `data`.
  - A failed quiet re-read keeps the old data. The card's own read still shows what the graph holds, and the kind line catches up on the next full read.
- **The card's read.** `useReadOne` gains `refresh()`: it re-runs the read without clearing `value` or setting `READING`. A failure sets `FAILED` as today. `retry()` is unchanged.
- **After every answer that may have changed the graph** (`added`, `already-element`, `removed`, `already-removed`, `last-concept`), the card calls both `refresh()`s. The kind line then follows (K5 or K6), and the new or removed line shows once both answers are in, since lines are the two reads' intersection.
- **Focus after a re-read.** `placing.focus` names the target:
  - `'title'`: the card's `h2`, which gains `tabIndex={-1}` and a ref;
  - `'opener'`: the control that opened the add card, by which one it was (`head`, or `last:<conceptKey>`);
  - `'panel'`.
  
  An effect in `WordConcepts` moves focus once the target is drawn, and falls back to the title when the opener is gone (design decision 37). This is staging `useDeleteWord`'s `focusNext` pattern.

### Decision 6: the add card

- **Where it stands.** A `ChangeForm` (with `className="explorer-place-form"`) under the card's head, above the lines (design decision 33).
- **The control that opens it.**
  - The head's CH5, and CH241's CH5 (Decision 11), each with `aria-expanded`. The one that opened it reads `true` and takes the body colour and semibold.
  - Pressing either while the card is open closes it, as Cancel does.
  - Cancel closes it at once and returns focus to the opener.
- **Top to bottom:**
  1. **Title:** CH220.
  2. **Another author's word:** CH221 when `data.node.own !== true`. `{public key}` is `data.node.author` cut to 8 and "…", by the cut `authorWords` uses.
  3. **The concept:** the label CH222 over a secondary button that reads CH223 until a concept is chosen, then its name. It opens the concept chooser (below), and focus goes to it when the card opens.
  4. **The set,** once a concept is chosen: the label CH227 over a secondary button reading the chosen set's name, the superset at first. It opens the set chooser (below).
  5. **The line CH228** once a concept is chosen: `explorerChange.addLine({ name, concept, set, current })`. `{current}` is the names of the card's lines other than the reserved ones, each bold, joined as the card joins sets (", ", then " and " before the last).
  6. **The filled button** CH229. Before a concept is chosen, it shows its second form, disabled. While sending, CH230. Then Cancel (CH27).
- **The concept chooser** (design decision 34). When the card opens, it reads `list-concepts` with `takes=true`, `pov=everyone`, through `useReadAll`, with the page size the Concepts table uses.
  - `explorerChange.addChoices(rows, lineKeys)` keeps rows with `takes === true` whose tapestryKey is not among `list-node-concepts`' concepts. The **word** line counts there, so it is left out too. List order is kept.
  - While the read is out, the chooser shows X85's first form over still bars. A failed read shows X43 with "Try again" (X33), which re-reads.
  - When the list is empty, CH225 stands in the button's place, the set, the line and the filled button are not drawn (`submitShown` false), and only Cancel shows.
  - Caption: CH224. A filter that matches nothing: CH226 in the caption's place.
  - Choosing a different concept resets the set to the superset and clears any fields, values and panel from an earlier refusal.
- **The set chooser.** On a concept's choice, the card reads `list-sets` for it (`pov=everyone`, every page).
  - `explorerChange.placeSetChoices(sets)` (named `setChoices` until the merge with the sets story, whose ADR 0009 holds that name) puts the row with `superset: true` first, with the caption X183's "superset", then the rest by name without case, then by tapestryKey. List-sets' own order is by key.
  - The superset is chosen at once. Until the read lands, the set button shows still bars, and the filled button is enabled: an add with no `set` goes under the superset.
  - Caption: CH143.
- **One chooser card for three callers.**
  - `Chooser.jsx`'s floating card becomes `ChooserCard` (in the same file, exported). Its props are `{ state, rows, current, rowKey, rowName, rowNote, caption, nothingCaption, failedTitle, onTryAgain, onChoose, onClose }`. The caller reads and passes rows and state.
  - The existing `Chooser` keeps its own `useReadAll(list-elements)` and passes them on, so story 4's field chooser is unchanged.
  - A new `PickButton` (label, secondary button and `ChooserCard`) serves the two new choosers. It uses `explorerFloating`'s single-open rule, Esc and choose-to-close with focus back to the button, as `Chooser` does.
  - Rows stay buttons, as built (story 4, keyboard by Tab). The drawing's `listbox` and `option` roles are not taken up.
- **Sending.** `useChange('/api/tapestry/graph/add-to-concept')` sends:
  - `node`, the word;
  - `concept`;
  - `set` only when the chosen set is not the superset;
  - `fields` only after a refusal for fields (Decision 7).
  
  No `tolerate`. A `null` answer (a send while one is out) is ignored. While it goes, the add card's controls are disabled (ChangeForm `busy`). The card's other controls, the head's CH5 included, take `aria-disabled="true"` and ignore presses, as the drawing's `headBusy` and `cardBusy` draw them.
- **`added`.**
  - The card closes, and both reads refresh.
  - The toast shows `explorerChange.addToast(data, { name, concept })`: CH72 with `values.concept`, "See the change" from `link({ node: change.id })`, and "Close" with CH64's accessible name. No "Open {name}".
  - `placing.focus` is `'opener'` (decision 37).
- **`already-element`.**
  - The card closes, and both reads refresh.
  - The toast reads CH235 with "Close" alone, its accessible name CH240, and `tick: false` (Decision 13).
  - `placing.focus` is `'opener'`.
- **A `gate` answer** goes to `onReadStatus`, as every change does.

### Decision 7: the add's fields after a refusal for fields

- **On a `fields` answer,** the card mounts `useReadOne(describe-concept, { concept, pov: 'everyone' })` for the chosen concept. `sectionKey` is `described.concept.key`, as `NewElementForm` takes it.
- **Its fields** come from `formFields(properties, schema.document, sectionKey)`, drawn by a new `ConceptFieldInputs.jsx`.
  - It renders `FieldInput` per entry, with each problem line under its input, `aria-invalid`, `aria-describedby` and the invalid edge, by `problemTargets` and `problemLine`, as story 4 draws them.
  - It sits under the caption CH231, after the set button.
  - A problem at `<sectionKey>.name` or `.slug` goes in the panel, as story 5's add does.
  - Focus goes to the first input with a problem.
- **The panel** at the top of the card is `ChangeFailure` with `fieldsWords` CH73 ([many, one]) and the count.
- **Pressing the filled button again** sends `fields: fieldsOf(entries, values)`. Nothing is made up for an empty input. There is no "Add anyway".
- **`NewElementForm` is not changed** (Option D).

### Decision 8: the add's other refusals

These stand in `ChangeFailure` at the top of the add card. The concept, the set and any field typed stay. Focus moves to the panel's title (`tabIndex={-1}`).

- **`name-in-use`:**
  - title CH232 (`{concept}` the chosen concept);
  - sentence CH233, with `{key}` the holder's tapestryKey cut to 8, in mono;
  - the control CH234, a link to `holder.tapestryKey` built with `useTrailLinks().link`.
  
  `ChangeFailure` gains `sentence` and `ways` (as ADR 0015 adds `sentence`) for panels with words and controls of their own. Without `holder`, the panel falls back to CH43, CH54 and CH53 with the code.
- **`held`:** CH43, then CH47 with `{concept}` the chosen concept.
- **`unreached`:** CH43, then CH52, with "Try again", which sends the same add.
- **Any other code** (`made-elsewhere`, `reserved-key`, `no-superset`, `tag-node`, which the chooser and Decision 1 make rare): CH43, CH54 and CH53 with the code alone.

### Decision 9: taking out

- **CH6** is a text control at the right end of its line, after CH11's place (A12.12 adds CH11 into the line's text block later). Its words name the word and the concept, so it needs no other accessible name. It asks nothing first.
- **While it goes.**
  - It reads CH236 with `aria-disabled="true"` and keeps focus.
  - Every other control of the card takes `aria-disabled="true"` and ignores presses, the head's CH5 included.
  - `useChange('/api/tapestry/graph/remove-from-concept')` sends `{ node, concept }`, with no `set` (open question 1).
- **`removed`.**
  - Both reads refresh, and `placing.focus` is `'title'`.
  - The toast shows `explorerChange.takeOutToast(data, { name, concept })`:
    - CH237;
    - then CH238 in its one-field or many-field form when `takeOutFields(data.change, conceptKey)` names any field;
    - "See the change";
    - "Close" with CH64's accessible name.
  - When one concept is left, its line shows CH241 on the re-read (Decision 1).
- **`explorerChange.takeOutFields(change, conceptKey)`** (design decision 36) lists the keys of `was` of the `section-removed` change whose `concept` is the pressed concept, minus `name` and `slug`, in the section's own key order. It is empty when there is none, or when `was` is not an object.
  - For another author's word, only the owner's own section went, so only its keys are named. That is true to what went.
  - CH238's `{fields}` are joined as CH228's `{current}`. Each name goes in mono (Decision 13's toast change).
- **`already-removed`.** Both reads refresh. The toast reads CH239 with "Close" alone (CH240), `tick: false`. `placing.focus` is `'title'`.

### Decision 10: the take-out's refusals

- **Where the panel stands.** One panel, `ChangeFailure` with role `alert`, under the lines and above the word types, where Refused and the drawing's state 12 draw it. Focus moves to its title.
- **When it goes.** It stays until the next change in the card starts (any CH6, the add card opening, or a way on pressed). One panel at a time.
- **`explorerChange.takeOutRefusal(answer, ctx)`** gives `{ title, sentence, ways, hide, reread }`:

| Code | Title | Sentence | Controls | Also |
|---|---|---|---|---|
| `firmware-membership` | CH48's title | CH242 | none | `hide`: the line joins `placing.refused` |
| `author-claim` | CH48's title | CH243, `{author}` from `author` cut to 8 and "…" | none | `hide`, as above |
| `other-concept` | CH48's title | CH244, `{other}` and `{set}` from `other` and `via` | CH6 for `other`, which presses that line's take-out | none |
| `last-concept` | CH48's title | CH48's sentence, `{kind}` "word" | CH5, which opens the add card; CH14 when shown (Decision 11) | `reread` |
| `held` | CH43 | CH47, `{concept}` the line's concept | none | none |
| `unreached` | CH43 | CH52 | "Try again", which sends the same take-out | none |
| any other code, or `other-concept` without `other` | CH43 | CH54 | CH53, which opens the code | none |

- Each refusal leaves the word in the concept. No page shows the operation's message, a design number or a command name.

### Decision 11: the last concept, said before any write

- **The `last` line state** draws, under the line's text, CH241 with `{concept}` bold and `{kind}` "word". The look is design decision 35: no ground, edge or red.
- **Under it, two controls:**
  - CH5, which opens the add card with this control as its opener;
  - CH14 only when staging's `useDeleteWord` shows the title row's "Delete {name}…" (`del.shown`). It calls `del.press(opener)`.
- **No write is sent from this line.**
- **Wiring the delete.** `CheckedWord` and `UncheckedWord` put `{ shown, press }` from their `del` in the outlet context as `deleteWord`, and `WordOverview` passes it to the card.
- **One change to staging's hook.** `useDeleteWord.press` takes an optional opener element. `keep` returns focus to it when it is still in the page, and to `controlRef` otherwise, so Keep returns to the CH14 that opened the confirmation (the guide's focus rule).
- **The fallback panel.** CH48's panel (Decision 10) offers the same two controls by the same rule.

### Decision 12: the words

`src/lib/explorerWords.js` gains these, quoted from the words file:
- CH5, CH6, CH143;
- CH48 as `[title, sentence]`;
- CH220 to CH244. CH229 and CH238 are arrays in the words file's order (CH229 `[ready, before]`, CH238 `[many, one]`).

CH14 arrives with staging. CH72, CH73, X183, X85, X43 and X33 are there already. `test/tapestry-explorer-lib.test.js`'s words check takes the new rows (Phase 3).

### Decision 13: looks

**The drawing is the reference.** The Implementer builds to `PlaceInConcept.dc.html`'s `<style>` block and its inline styles, compares each of its twelve states in Light, Dark and at 1440, 900 and 760 px, and copies values from there. The class names below were searched in `explorer.css`; none is in use.

| Drawing | Built as |
|---|---|
| `.pc-line`, `.pc-text` | `.explorer-place-line`, `.explorer-place-text` (new). The line's text block, which will also hold CH11, then CH6 or the sentence |
| `.pc-say`, `.pc-ways` | `.explorer-place-say`, `.explorer-place-ways` (new) |
| `.pc-add` | `.explorer-place-form` (new), on `ChangeForm`'s `className`. Its margin and the panel-inside rule (`.pc-add .pc-panel`) are the drawing's, not `.explorer-change-form`'s card margin |
| `.pc-pick`, `.pc-list`, `.pc-row`, `.pc-key` | `.explorer-place-pick` (new), with the drawing's list height and key colour scoped over the shared `.explorer-chooser-rows` and `.explorer-chooser-key`, which differ |
| `.pc-panel` | the shared failure panel inside the card (`.explorer-mounted-card .explorer-failure`), with the drawing's margin |
| `.tc`, `.tc[aria-disabled]`, the open opener | `.explorer-text-control` as built. The open opener's body colour and semibold go under `.explorer-place-*` on `[aria-expanded="true"]`, since no shared rule draws it |
| `.btn2`, `.chooser`, `.inp` | `.explorer-chooser-button`, `.explorer-chooser`, `.explorer-input` as built |
| the section `#pc-concepts` head | `.explorer-change-head` holding the card's `h2` and CH5, wrapping as the drawing's head does |
| `@media (max-width:1023px)` | the same block in `explorer.css` under the Explorer's narrow rule, `max-width: 1023px` |

- **The line's text** keeps the read side's X135 and L19 as built: the concept in bold, the sets as links. The drawing draws the concept as a link too. That is the read side's look, and this story leaves it alone.
- **The toast.**
  - `Toast.jsx` renders a span wrapped in backticks in mono, inside the bold-split text. `takeOutToast` wraps each field name so, and drops any backtick inside a name.
  - CH235 and CH239 pass `tick: false`, following ADR 0015's owner decision 3 that a "Nothing changed" toast has no tick.
  - No toast here moves the page, so plain `show(t)` serves under both staging's `{ path }` and story 15's `at`.
- **Kept rules.** 44 px targets, the 2 px focus outline, no motion, no new token or colour. Nothing is red but a failure panel. The toast has the role `status`, the panel `alert`.
- **Narrow width (design fix found 2026-12-15).** The `max-width: 1023px` block also sets `.explorer-place-text { flex: none; width: 100% }`: once the line becomes a column, the text block's `flex: 1 1 320px` would otherwise make it 320 px tall. PlaceInConcept's `<style>` carries the same rule.

### Decision 14: redrawing Main, MoveElement and Refused (owner's follow-up)

- **In each of `Main.dc.html`, `MoveElement.dc.html` and `Refused.dc.html`**, Rover's line for **dog** (Rover in dog alone) replaces `<button class="tc">Remove Rover from dog</button>` with PlaceInConcept's `dogLast` block: `.pc-say` holding CH241, then `.pc-ways` with CH5 and CH14. The `.pc-say` and `.pc-ways` rules and the narrow block are copied in from PlaceInConcept's `<style>`.
- **Refused keeps its panel** as the `last-concept` fallback (another reader took Rover out of its other concept meanwhile). Its caption, or the guide, says so.
- **The guide's sentence** "Main, MoveElement and Refused draw Rover in **dog** alone with CH6; this addition replaces that control with CH241" becomes a statement that they now draw CH241. The note that the canvas copies still show the old control stays, as decision 11 does for NewElement.
- **This is a design change under `product-team/`,** so it is its own `design:` commit on this branch, made before the Implementer's code (owner question 2 in the hand-off). The Implementer's page suite reads PlaceInConcept, not these three.

### Decision 15: what this builds on, and in what order

- **Staging first.** Merge `nousclawds4/staging` into this branch before Test Design. It brings delete-a-node, which Decisions 4, 6, 10 and 11 use (`answerOf`'s `held.concepts`, `useChange`'s `null`, `useDeleteWord`, CH14). With it, CH241 carries CH14 where the title row does, and the owner's "CH5 alone until the delete exists" is met by the delete existing. Without it, CH14 is not drawn, and Decision 11's wiring waits.
- **Story 15 landed first** (recommended): merge it before Phase 4. The add card then inherits the shared form's looks, `className`, `holder` and `tick`, and Decision 13's scoped rules carry only what PlaceInConcept adds.
- **Story 15 landing later.** This branch makes the same small edits ADR 0015 specifies:
  - `ChangeForm`'s `className`;
  - `Refusal`'s `holderOf`;
  - `answerOf`'s `input` and `holder`;
  - `Toast`'s `tick`;
  - `ChangeFailure`'s `sentence`.
  
  Each is written to ADR 0015's wording, so the later merge keeps one copy. `.explorer-place-form` then carries the drawing's form values itself (inputs up to 480 px, 16 px between items, the title's size and weight), from PlaceInConcept's CSS. After both land, a follow-up deletes any scoped rule the shared fix makes redundant.

## Consequences

- **What this enables.**
  - The owner's path 6, placing or moving an idea, without leaving the Explorer.
  - Agents and the command line get `takesMemberships` and `takes`, so they can tell before a write whether the node and the concept take a membership.
  - Agents and the command line also get the structured `holder`, `author`, `other` and `via` on refusals.
  - A12.12's move reuses `PickButton`, `ChooserCard`, `placeSetChoices`, the place line's layout, the learned-refusal memory and the take-out panel.
- **What stays unchanged.**
  - Every operation's messages, statuses and successful answers.
  - `list-concepts`' rows without `takes`.
  - `NewElementForm` and story 4's field chooser.
- **What it constrains.**
  - A test that deep-compares `list-node-concepts`' answer must allow `takesMemberships`.
  - A test that deep-compares a `name-in-use`, `author-claim` or `other-concept` refusal body must allow `holder`, `author`, or `other` and `via`.
  - A test that deep-compares a `refused` `answerOf` result must allow the passed fields.
  - `theNode` and `theConcept` now choose their refusal through `memberRefusal` and `addRefusalOf`. One definition serves the page and the write.
- **Local-first (BIBLE §30).** A take-out deletes the word's section for that concept (its fields), by the owner's own press. The change entry keeps the section whole, CH238 says so, and "See the change" opens it. Nothing else is touched. Points of view play no part: every read is `pov=everyone`, and both operations are point-of-view free.
- **Debt.**
  - A firmware or claimed line shows CH6 again after a reload, until its first press.
  - The set chooser lists what `list-sets` gives, which can include another concept's superset placed in this concept. An add there also makes the word an element of that concept, and CH228 does not say so. The re-read shows both lines.
  - A failed quiet page re-read leaves the kind line stale until the next full read.
  - The take-out sends no `set`, so a word directly in two sets of one concept leaves the whole concept (open question 1).
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Server**
- `src/operations/catalog/graph/_memberships.js`:
  - `memberRefusal(facts, hit)` (Decision 2); `theNode` uses it;
  - `name-in-use` passes `holder`, `author-claim` passes `author`, and `other-concept` passes `other` and `via` (Decision 4). The `throw` sites in `add-to-concept.js` and `remove-from-concept.js` add the extras.
- `src/operations/catalog/graph/_elements.js`: `addRefusalOf({ oKey, uuid, hasSuperset })` (Decision 3), exported; `_memberships.js`'s `theConcept` uses it.
- `src/operations/catalog/graph/list-node-concepts.js`: `takesMemberships` (Decision 2), in the result schema and the description.
- `src/operations/catalog/graph/list-concepts.js`: input `takes` and row `takes` (Decision 3), in the schema and the description.
- `src/operations/refusal.js` and `src/operations/openapi.js`: `author`, `other`, `via`, and `holder` if story 15 has not landed (Decision 4).
- `clients/cli/skill/SKILL.md` and `docs/GRAPH_OPERATIONS_CATALOG.md`: the two read fields, if they list read fields (check, as story 15 touched both).

**Shared rules** (`src/lib/explorerChange.js`, with a header block "Story tapestry-explorer-change #19"):
- `RESERVED_KEYS`, `placeShown`, `lineStates`;
- `addChoices`, `placeSetChoices`, `addLine`;
- `addToast`, `takeOutFields`, `takeOutToast`, `takeOutRefusal`, `addRefusal` (Decision 8's table);
- `answerOf`'s passed fields.

`src/lib/explorerWords.js` gains the rows of Decision 12.

**Page parts** (`ui/src/pages/explorer/`):
- `WordConcepts.jsx`, changed: the head row with CH5, the add card, the line layout with CH6 or CH241, the take-out panel, focus and `refresh`. It may split into `PlaceAddCard.jsx` (the add card) and keep the lines in place.
- `PickButton.jsx` (new); `ConceptFieldInputs.jsx` (new).
- `Chooser.jsx`, changed: exports `ChooserCard`; `Chooser` itself is unchanged in behaviour.
- `ChangeFailure.jsx`: `sentence` and `ways`. `ChangeForm.jsx`: `className`, if story 15 has not landed.
- `Toast.jsx`: mono spans, and `tick` if story 15 has not landed.
- `readAll.js`: `useReadOne`'s `refresh`.
- `WordPage.jsx`: `usePlacingMemory`, `refresh`, and `role`, `placing`, `refresh` and `deleteWord` in the outlet context.
- `WordOverview.jsx`: passes them on.
- `useDeleteWord.js` (from staging): `press(opener)`.
- `explorer.css`: the `.explorer-place-*` block and its `max-width: 1023px` part (Decision 13).

**Design** (Decision 14): `product-team/guides/tapestry-explorer-wireframes-phase2/{Main,MoveElement,Refused}.dc.html` and the guide's one sentence, in a `design:` commit.

**Tests** belong to Phase 3. The Tester will want:
- **Lib tests:** every new `explorerChange` function, `RESERVED_KEYS` against `X.RESERVED_KEYS`, and `answerOf`'s fields.
- **Operation tests:**
  - `takesMemberships` on a word, a graph rule's element, a set and a tag;
  - `takes` on a firmware made-elsewhere concept, **word**, a concept with no superset and an ordinary concept, each agreeing with what `add-to-concept` does;
  - the three refusal extras;
  - `theNode`'s and `theConcept`'s refusals unchanged.
- **A page suite** over PlaceInConcept's twelve states, in Light, Dark and at 760 px:
  - focus by decision 37;
  - the learned hiding;
  - CH241 with and without CH14;
  - no control for a reader who may not write.
- The story's criterion 9 (a move in two steps, each with its own entry) as an operation-level check.

**Branch.** Only `staging`, through this branch, after Decision 15's merges. No other long-lived branch serves the Explorer.

## Out of scope

- Moving a word between the sets of one concept (A12.12, CH11), and sets themselves (A12.11).
- A further set of a concept the word is already in, or taking it out of one set while it stays (open question 1).
- "Add anyway" (`tolerate`), undo, editing a word's fields (A12.8), and adding many words at once.
- Nodes that are not words, and a concept header as the node.
- A word whose only concept is **word**. CH228's `{current}` assumes another line. The operations' rule `node-has-a-concept` makes that state one the Explorer does not create.
- Signing or publishing anything.
