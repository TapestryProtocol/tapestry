# Story 18: A concept's properties: add, change and remove one

**Status:** Done
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#18), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.9 (https://loom.brainstorm.world/t/A12.9), part 1 of 2. Story 16, "A property's values from a concept", is part 2. Loom's own page could not be read at planning (it asks for sign-in), so the story works from the design guide's row for the task.
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the change control, the form in place, sending a change, the toast, the refusal panel, the confirm card's look), Done. Story 6, "Make a required description optional" (a property's required flag changed from a form, the line under an input), Done. Story 15, "Make a concept" (Loom A12.6, ADR 0015): it changes the shared form's looks for every form (a one-line input up to 480 px wide, a 16 px gap between rows, a 16 px semibold title), and this story's forms take those looks. A design addition for the Properties card, not yet written (see "What is not yet designed").
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Who sees a change control", "Where a change control sits" (its row "A concept's properties": P5, Properties tab, head of the Properties card, CH7, `add-property`, `update-property`, `remove-property`), "The edit form", "Saving, and saved", "The toast", "A refusal", "Confirm before a destructive change", "Keyboard, focus and names", "A narrow window"; and the page section P5 with B9, the Properties table. Its words file: section 4.9, CH7, CH16, CH27, CH32 to CH34, CH43, CH45, CH47, CH52 to CH60, CH64, CH70, CH71; and the Properties table's CP5, X116, X117, X119 and X120.
**Drawings:** none yet. No screen in `product-team/guides/tapestry-explorer-wireframes-phase2/` or on the canvas draws the Properties card with its controls, a property's form or its confirm card.
**Design decisions it builds on** (the guide's "Decisions for review", approved by the owner 2026-12-15): 1 (who sees a control), 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code).

## Background

A concept's properties are the fields its elements can have, and its JSON Schema is rebuilt from them. Today the Explorer shows them on a concept's Properties tab (B9) and changes none of them. A reader who wants **dog** to have a `breed`, or wants `breed` to be required, leaves the Explorer for the command line.

The owner's rule is that an ontology grows with use: a concept gains its properties as its elements need them, not up front. Story 6 made one property's required flag changeable, from one place, in one direction (a required description made optional), and left the rest to this task: making a property required again, adding and removing one, and changing what it holds.

The operations already exist and decide everything here: `add-property`, `update-property` and `remove-property` change a property and rebuild the concept's JSON Schema in the same write. Each records a change entry and signs nothing. Each changes only this instance's own concepts, firmware's aside, and refuses an admin's write on a protected concept. Each reports, after the write, how the concept's elements fare against the new JSON Schema, and none of that report stops the write. One piece is missing: the guide asks a delete first, from the operation's own dry run, and `remove-property` has no dry run. This story adds it, as story 1 added one to `delete-node`.

Where a property's values come from (the ENUMERATES relationship from a concept's superset) is story 16, the second part of this Loom task.

## User-facing description

As an instance's owner or one of its admins, on a concept's Properties tab, I want to add a property, change what a property holds, whether it is required and its description, and remove a property after seeing what goes with it, so that I can grow and correct a concept's JSON Schema where I read it, and see at once what the change did to the concept's elements.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. A string marked *(design addition)* is not yet worded: it comes from the design addition this story waits on, and binds at review once the owner approves it.

- [ ] **1. Who sees the controls.** Given the owner or an admin on the Properties tab of one of this instance's own concepts, then the head of the Properties card has the text control "Add a property" (CH7) at its right end, and each row but the primary property's has its row controls *(design addition)*. Given a row whose property node another author made, then that row has none. Given a concept that comes with the firmware, or one this instance did not make, then no control shows on the card, and a line under its caption says why, in the form of CH71 or CH70 *(design addition)*. Given any other reader, then no control shows, not even a disabled one.
- [ ] **2. Add a property.** Given "Add a property" pressed, then a form opens at the top of the card, above the table, with focus in its first input, titled *(design addition)*. It asks for the property's name, marked "· required" (CH16); what it holds, one of JSON Schema's seven types in the words of X117, and for a list, what each item holds; whether it is required, "No" when the form opens; a description, not required; and where it goes, at the top level of the concept or under one of its group (object) properties, the top level when the form opens *(design addition, each label)*. It does not ask where the property's values come from. The filled button names the property and the concept *(design addition)*, then "Cancel" (CH27), which closes the form at once, asking nothing, with focus back on "Add a property". While the change goes, the button reads its saving form (in the form of CH32) and every control of the form is disabled. On `added`, the form closes, the table reads the graph again with the new row, and the toast says the property was added *(design addition)*, with "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64). On `already-exists`, the toast says nothing changed *(design addition)*.
- [ ] **3. Change a property.** Given a row's change control pressed *(design addition)*, then the row opens for editing in place, with what the property holds, whether it is required and its description, each as the graph now holds it. Saving asks nothing first and sends only what the reader changed. On `updated`, the table reads the graph again and the toast says the property was changed *(design addition)*, with "See the change" and "Close"; on `unchanged`, the toast says nothing changed. Given a group (object) property with properties under it, or a property whose values the graph copies onto its elements' nodes (a marked field), then what it holds cannot be changed there, and a line says why *(design addition)*. The property's name cannot be changed (no operation renames a property).
- [ ] **4. What a change did to the elements.** Given an add, a change or a removal that leaves some of the concept's elements no longer fitting its JSON Schema, then the toast says how many, with a way to the concept's Elements tab *(design addition)*. Given none, it says nothing about them. Given a concept whose JSON Schema named fields with no property node (the note X119), then after the first change the table lists those fields as rows and the note goes.
- [ ] **5. `remove-property` says first what a removal would take.** Given a call to `remove-property` with a dry run asked for, then nothing is written and no change entry is recorded, and the answer names the property and every property under it that the removal would take, and the concept's elements that still hold a value at a place it would take, with their count. Given a removal the operation would refuse, the dry run answers with the same refusal. A call that asks no dry run behaves as it does today, and command-line callers see no change in what they already read.
- [ ] **6. Remove a property.** Given a row's remove control pressed *(design addition, ending in "…")*, then the confirm card of "Confirm before a destructive change" opens under the row, built from the dry run: "Delete {name}?" in the form of CH55, the properties under it that go with it in the form of CH56, CH57 past 10, how many elements still hold a value at that place and keep it *(design addition)*, CH58, then a filled button in the form of CH59 and "Keep {name}" (CH60). Esc keeps. On `removed`, the card closes, the table reads the graph again, focus moves to the card's head, and the toast says the property was removed *(design addition)*, with "See the change" and "Close". On `already-gone`, the toast says nothing changed. A marked field shows no remove control (the operation refuses it every time).
- [ ] **7. Refused.** Given a refusal, then a failure panel stands at the top of the form or card that sent the change, with a title that says what did not happen *(design addition)*. A held change to a protected concept (`protected-concept`) reads CH47. Given that the Explorer could not reach the graph, or the graph answered with an error of its own, it reads CH52 with "Try again" (X33). A name the operation cannot use (`bad-name`), a name another property already has at that place holding something else (`name-in-use`) and a description with a control character (`bad-description`) each stand under their input as a field that needs a change, in the form of CH45 *(design addition)*, with `aria-invalid`, `aria-describedby` and focus. `has-properties`, `marked-field` and `not-own-node` each get a sentence that says why and what to do *(design addition)*. Any other refusal reads CH43 and CH54, with "Show the technical details" (CH53) opening only its code. Everything typed stays. No page shows an operation's own message, a design number or a command name.
- [ ] **8. Looks and reach.** Given each state above, then it matches the design addition's drawings in Light and in Dark, with the shared form's looks as story 15 sets them: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel. The toast has the role `status` and the failure panel the role `alert`. Each row control's accessible name names its property and concept in full. A form or card's first control takes focus when it opens, and focus returns to the control that opened it, or to the card's head when its row is gone. Under 1024 px the form's rows stack and a row's controls fall under its text, and at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `add-property`, `update-property` and `remove-property`. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The Architect resolves each on the instance.

- `39998:<SBA>:concept-header`: the concept whose properties change.
- `39998:<SBA>:property`: each property added, changed or removed is an element of it; the concept's Properties Set, under property's superset, follows each write.
- `39998:<SBA>:json-schema`: the concept's JSON Schema, rebuilt from its properties in the same write.

## Out of scope

- Where a property's values come from: choosing a concept, and stopping (`enumerate`, `unenumerate`). Story 16.
- Renaming a property. No operation renames one, and the elements' values sit under its name.
- The rest of what JSON Schema says about a property: allowed values written as a fixed list (`enum`), a `format` such as a date, limits such as `minLength`. The operations take them; no design shows them yet.
- Replacing a concept's whole JSON Schema at once (`set-schema`).
- Marking a field so its values are copied onto its elements' nodes, and taking the mark off (`mark-field`, `unmark-field`).
- Changing the elements that stop fitting. The toast counts them; each is changed on its own page.
- Adding a field from a word's edit form (CH4, Loom A12.8), and renaming or deleting a concept (Loom A12.13).
- The primary property: the operations change none.

## Open questions

**Decided by the owner, 2026-12-15:**

1. **Split the story.** Yes. This story keeps adding, changing and removing a property. Where its values come from is story 16, Loom A12.9 too, which builds on this one.
2. **The words for what a property holds.** JSON Schema's seven types in X117's words ("text (string)", "whole number (integer)", "group (object)" …), as the Properties table already shows them and the operation takes them, with what each item of a list holds. CH24's reader words ("a date", "a link by key") stay on a word's edit form (Loom A12.8).
3. **No question before a change that makes elements stop fitting.** Only a removal asks first, by the guide's rule. A change of type or required flag deletes nothing, the change entry records it, the same control undoes it, and the toast counts what it did (criterion 4).
4. **The remove confirm card comes from a dry run, built in this story.** `remove-property` gains a dry run that answers what a removal would take (criterion 5), as story 1 gave `delete-node` one, so the card lists exactly what goes. The Architect designs it. It is not a story of its own.
5. **The add form does not choose where the values come from.** The reader adds the property, then chooses its source on its row (story 16). Each step is one write the reader sees answered; no operation does both in one write.
6. **Inside a tapestry: for the Architect.** The controls show on a concept's Properties tab inside a tapestry only if a property added there shows there; otherwise only in the whole graph, as story 15 did for "New concept".
7. **The design addition: yes.** A short addition to the guide's section, as stories 6 and 15 had, approved by the owner before Architecture.

For the Architect:

- Open question 6, above.
- How the page knows a field is marked, so it shows no remove control and no change of what it holds.
- What `update-property` does to a property that takes its values from a concept when its type becomes one that cannot hold a reference (story 16 depends on the answer).
- The shape of `remove-property`'s dry run (criterion 5).

## What is not yet designed

The design round (Loom A12.1) gave this task its control, its place and one string (CH7, "Add a property"), and no drawing. The design addition's new strings take the ids CH160 to CH199 in the words file (CH160 later went to story 9, so "Change {property}" is CH195). Missing:

- **Drawings.** The Properties card with its controls, for a writer and for a concept the operations will not change; the add form; a row open for change; the remove confirm card; a refusal; each toast; narrow width; Dark.
- **Words.** The add form's title, labels and filled button, and their saving forms; each row control and its accessible name; the lines for firmware's concept, another author's concept and another author's property row; the lines that say why what a property holds cannot change; the confirm card's row of elements that keep their values; every toast (added, changed, removed, and each "nothing changed"), with the count of elements that stopped fitting; the panel titles; the sentences for `has-properties`, `marked-field` and `not-own-node`; the problem lines for `bad-name`, `name-in-use` and `bad-description` on a property.
- **Placement.** Where a row's controls stand among B9's five columns, and how a row opens for change in a table whose rows nest.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0018-a-concepts-properties.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md` (round 3, PASS)

## Deviations

Small judgment calls made in Implementation (ADR 0018), one line each:

- **Renumbered from story 8 and ADR 0008.** Staging's relationships work holds story 8, ADR 0008 and the words test CW7, so this story became 18, its ADR 0018, and its words test CW8. The words ids and the guide's decisions 25 to 29 kept their numbers then; see the next line for the words.
- **CH7, CH51 and CH109 added to the words module.** The ADR lists them "as they stand", but this branch's `explorerWords.js` had no string for any of the three. Each was copied from the words file word for word. Review 2: staging's sets story (story 9) has since given CH109 the same string, so this story's copy was deleted and the module now holds the sets story's CH109 alone. Likewise CH51, which staging's edit-a-word (story 20) also added with the same string: the module now holds story 20's CH51 alone.
- **CH194's `{place}` from FILLS.** "at the top level" and "under {group}" stand in FILLS as `propertyTopLevel` and `propertyUnder`, so the page retypes no words.
- **The property forms' radio rules stand early in `explorer.css`.** Their gap and input rules sit just before the shared `.explorer-radio` rule. Being more specific, they still win in the property forms. They cannot stand in the appended block: everything after `.explorer-delete-control` must use tokens alone (story 7's DN12), and the input's `accent-color` is `rgb(var(--brand-primary))`.
- **A radio label's words stand in one span.** Without it, the label's 8 px flex gap also fell inside "text (string)" around the mono word. Found in the browser check.
- **The table keeps its last read on screen while it reads again**, so a change's re-read does not blank the rows. A writer's describe-concept and describe-properties reads go through `readPageResult`, since only a writer needs them.
- **The focus target after a change is held in a ref, not in state**, so setting it does not re-render the page and focus never lands on an element from an older render.
- **"Change {property}" is CH195, and the words test is CW10** (review 1, after merging staging). The sets story (story 9) took CH160 for a set's "already-unlinked" toast and named its words test CW8, on its own branch. This story's row moved to CH195, the next id free in its range, with the same string, and its test to CW9. Review 2: staging's move-an-element (story 10) had named its words test CW9, so this story's became CW10. The owner approved the move on 2026-12-15.
- **One rowAfter contract, the sets story's** (review 1). `ExplorerTable`'s `rowAfter(row, colSpan)` returns the whole row, as story 9 built it. PropertiesTable draws its own `tr.explorer-row-card` with one cell spanning `colSpan`.
- **A change's late answer leaves a newer card alone** (review 1, non-blocking 2). If the reader opened another card while a change was out, the answer still toasts and reads again, but closes nothing and moves no focus.
- **The Properties board is 16 on the shared canvas** (after merging staging). This story's design set it as board 13. On their own branches, staging's EditWord board (story 20) took 13 and the same place, RenameDeleteConcept (story 11) took 14, and PlaceInConcept (story 19) took 15. So Properties became 15 after review 2, then 16, beside board 15 in the row that board starts (x 1520, y 4920), last in the canvas's order. The wireframes README says so.
