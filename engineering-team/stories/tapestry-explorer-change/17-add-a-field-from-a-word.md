# Story 17: Add a field from a word

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#17), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.8 (https://loom.brainstorm.world/t/A12.8), "Edit a word: its name, description and fields, a new field, and a value from another concept", part 2 of 2. Part 1, the edit, is this epic's story 20.
**Depends on:** this epic's story 20, "Edit a word: its name, description and fields, and a value from another concept" (the edit form this story adds a row to, its save, and the refreshed cached JSON). Story 4 (the shared pieces) and story 6 (a change to the concept from inside a form, then the form redrawn from the new JSON Schema), Done. A short design addition for what is listed under "What is not yet designed".
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Where a change control sits" (its row "A new field": P7, the foot of the edit form, CH4, `add-property`), "The edit form" (its bullet "A new field"), "Saving, and saved", "The toast", "A refusal", "Keyboard, focus and names", "A narrow window", and every part story 20 binds. Its words file, section 4.9: CH4, CH23, CH24 (less "a link by key"), CH25, CH47, CH52 to CH54.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-phase2/EditFields.dc.html`, its new-field row and the control "Add a field to dog" at the form's foot. The rest waits on the design addition.

## Background

In the brain command line's use of the graph operations, `add-property` was the second most frequent write: an agent met a field its concept did not have yet and added it on the spot. The owner's rule is that an ontology grows with use, not up front. Story 20 lets the owner or an admin edit a word's fields in place. This story lets them add a field the concept does not have, from that same form, and give this word its value.

`add-property` adds one field to the concept, which every element of the concept may then hold, and rebuilds the concept's JSON Schema from its properties in the same write. It changes only this instance's own concepts, firmware's aside (`not-own-concept`, `firmware-concept`). An optional field turns no element that fitted into one that does not. `batch` takes neither `add-property` nor `update-node`, so adding the field and saving the word's value are two writes, each recorded in its own change entry.

## User-facing description

As an instance's owner or one of its admins editing a word, I want to add a field its concept does not have yet and give this word its value in the same save, so that my concept grows as I use it, without leaving the word's page.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. A string marked *(design addition)* is not yet worded: it comes from the design addition this story waits on, and binds at review once the owner approves it.

- [ ] **Who sees the control.** Given story 20's edit form open, on a word seen from a concept this instance made, then "Add a field to {concept}" (CH4) stands at the right end of the form's foot. Given a concept this instance did not make, or one that comes with the firmware, then the control does not show, and a sentence stands in its place, as CH70 and CH71 do for a description *(design addition)*.
- [ ] **The row.** Given the control pressed, then a row joins the form, and focus moves to its first input. The row holds a "New field" input (CH23) in mono; the choice "Holds" (CH24) with "text", "a number", "a date" and "yes or no", and no "a link by key"; under them, "A new field becomes a property of the concept **{concept}**, so every element of **{concept}** can hold {field}." (CH25), filled with the name as typed; and an input for this word's value, the one what it holds gives (a number accepts decimals) *(design addition)*. The new field is not required.
- [ ] **Saved.** Given a new field and the word's other changes, when the reader presses "Save {name}", then the field becomes a property of the concept (`add-property`), the concept's JSON Schema follows, and then the word's fields, the new value among them, are saved as story 20 saves them. On both writes done, the form closes, the Fields card shows the new field with its value, and the toast says both *(design addition)*, with "See the change" (CH34) and "Close" (CH64). Given a property of that name that already holds what was asked (`already-exists`), then it is used as it is, and the save goes on.
- [ ] **One write refused.** Given the field added and the word's save then refused, then the field stays a property of the concept, and the failure panel says that the field was added and the word's fields were not saved *(design addition)*, with story 20's problem lines and "Save anyway" where they apply. Everything typed stays. Given the field refused, then nothing is saved: a field name the form already shows, a name the operation cannot use (`bad-name`), or one a property already has that holds something else (`name-in-use`) puts a problem line under the "New field" input *(design addition)*, which names it through `aria-describedby`, and focus moves to it. A held change to a protected concept (`protected-concept`) reads CH47. When the Explorer could not reach the graph, CH52 with "Try again" (X33). Any other refusal, CH43 and CH54 with "Show the technical details" (CH53).
- [ ] **Looks and reach.** Given each state above, then it matches EditFields' new-field row and the design addition's drawings in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but the failure panel. Under 1024 px the row's inputs stack, and at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `add-property`, which adds a property to a concept, rebuilds its JSON Schema and records a change entry, then through `update-node`, as story 20 does. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:concept-header`: the concept the field is added to, the one the page is seen from.
- `39998:<SBA>:property`: the new property.
- `39998:<SBA>:json-schema`: the concept's JSON Schema, which `add-property` rebuilds.
- `39998:<SBA>:word`: the word whose value is saved.

## Where this story stops and Loom A12.9 begins

Loom A12.9, "A concept's properties" (this epic's story 8), also calls `add-property`. This story adds one new, optional, top-level field from a word's edit form, of the four kinds "Holds" offers, and never changes a property that exists. A12.9 owns everything on the concept's Properties card: changing or removing a property, its required flag, its description, nested fields, lists and objects, and making a field take its values from another concept or stop (`enumerate`, `unenumerate`), including a new field that should take its values from another concept from the start. The two stories use one rule for what each "Holds" choice means in the JSON Schema; whichever is built second reuses the first's.

## Out of scope

- "a link by key" among the "Holds" choices. Nothing in a JSON Schema would tell the Explorer later that the field holds links by key, and the chooser over the whole graph it needs comes with Loom A12.10.
- A new field that takes its values from another concept's elements, a required one, a nested one, a list or an object: Loom A12.9.
- One write for both changes. `batch` takes neither operation.
- Adding a field from the new-element form.

## Open questions

**Decided by the owner, 2026-12-15:**

1. **Split from story 20.** The new field is its own story, Loom A12.8 part 2 of 2, so the edit ships while the new field's design addition is drawn.
2. **Two writes.** The new row also takes this word's value. On "Save {name}" the field is added to the concept first, then the word's fields are saved. When the second write is refused, the field stays added, which is harmless because it is optional and every element still fits, and the panel says so.
3. **No "a link by key"** among the "Holds" choices in this story. It returns with Loom A12.10's chooser over the whole graph.
4. **A number accepts decimals.**

For the Architect:

- Which JSON Schema type and format each "Holds" choice writes ("a date" is text in the date format), shared with story 8.
- The order of the checks before the first write, so that a field name the form already shows is caught with no write at all.

## What is not yet designed

The design round (Loom A12.1) gives this story its control, its row and three strings (CH4, CH23 to CH25), drawn in EditFields with no value input. The design addition's new strings take the ids CH265 to CH279. Missing:

- **Drawings.** The row with its value input; the saved state and its toast; a refused new field; the panel when the field was added and the word's save refused; the sentence in the control's place; narrow and Dark.
- **Words.**
  - The toast after a save that added a field.
  - The panel when the field was added and the word's fields were not saved.
  - The problem lines under "New field": a name the form already shows, `bad-name`, `name-in-use`.
  - The sentences in place of "Add a field to {concept}" for a concept the instance did not make and for a firmware concept.
  - The label of the value input.
- **Words that change.** CH24 loses "a link by key" for this story.

## Linked artifacts
- ADR: (filled in after Architecture phase)
- Test plan: (filled in after Test Design phase)
- Review: (filled in after Review phase)
