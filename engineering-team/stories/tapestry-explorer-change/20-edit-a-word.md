# Story 20: Edit a word: its name, description and fields, and a value from another concept

**Status:** Done
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#20), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.8 (https://loom.brainstorm.world/t/A12.8), "Edit a word: its name, description and fields, a new field, and a value from another concept", part 1 of 2. Part 2, the new field, is this epic's story 17, "Add a field from a word".
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the change control, the form, `FieldInput`, the chooser, sending a change, the toast, the failure panel, the problem lines, and the server change that makes `update-node` report each problem's JSON Schema keyword), Done. Story 6, "Make a required description optional" (a form redrawn after a change). Story 15, "Make a concept" (Loom A12.6, ADR 0015), whose Decision 12 changes the shared form's looks for every form. A short design addition for what is listed under "What is not yet designed".
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Who sees a change control", "Where a change control sits" (its row "A word's fields": P7, head of the Fields card, CH3, `update-node`), "The edit form" (with its bullet "Another author's word"), "The chooser", "Saving, and saved", "The toast", "Fields that need a change", "How the Explorer words a problem", "A refusal", "Keyboard, focus and names", "A narrow window"; and the page section P7 (B10, a word's page, and B12, field values and links by key). Its words file, section 4.9: CH3, CH15, CH16, CH17, CH21, CH22, CH26 to CH28, CH30 to CH34, CH37, CH43 to CH47, CH49, CH51 to CH54, CH64.
**Drawings:** the canvas "Tapestry Explorer: changing the graph, the shared pieces", copies in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Screens Main (the control "Edit Rover's fields" on the Fields card), EditFields (an edit in place with the chooser open; its new-field row belongs to story 17), FieldProblems (the instance's own Rover, two fields that need a change, "Save anyway"), Saved.
**Open design decisions it builds on** (the guide's "Decisions for review", approved by the owner 2026-12-15): 1 (who sees a control), 2 ("Save anyway" on an edit), 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 9 (the operations report each problem's keyword).

## Background

Once an element is made, the owner fixes it a step at a time: a better name, a description, a field filled in, a value chosen from another concept's elements. Today every such change leaves the Explorer for the command line.

This story lets the owner or an admin change a word's name, description and fields in place, on the word's own page, through `update-node`. A field whose values come from another concept's elements (a property that an ENUMERATES relationship feeds) offers those elements in the chooser story 4 built, stores a link by key to the one chosen, and reads back as that element's name. Adding a field the concept lacks, from the same form, is story 17.

What `update-node` does, as the reader meets it:

- It changes the section of one concept in the word's JSON: the concept the page is seen from. It merges the fields given into that section, takes out a field given as empty, and checks the section against that concept's JSON Schema. With `tolerate` it saves a section that does not fit, and the word then fails that concept's check until the problems are fixed (the owner's principle that a node may be saved with problems).
- It renames only the instance's own words. The tapestryKey, and so the word's address, never changes.
- For another author's word, or one of firmware's own elements, it changes only the section this instance keeps beside the node, and never the author's letter or firmware's file. A section that only the author's letter or firmware's file holds stays theirs, and the operation refuses to change it (`not-own-node`, `firmware-node`; ADR `dlist-watchlist/0002`).
- It refuses every node that another operation changes: a concept header, a core node, a JSON Schema node, a property and a set (`made-elsewhere`). Each opens as a word in the Explorer (P8), so by the rule that a control the operation would refuse every time does not show, none of their pages offers "Edit".

**The cached copy.** The Fields card and the marks read the word's Tapestry JSON from the Tapestry LMDB (PRD D61). `update-node` writes the graph and leaves that cached copy as it was: it answers `cacheOutOfDate`, and no graph operation but `lifecycle seed-firmware` rebuilds it. Without more, a saved edit would not show on the page. The graph is the definitive copy and the LMDB a cache subordinate to it (BIBLE §29 and §30), so the edit brings the word's cached copy in line with what it saved. The owner chose to build this here rather than wait for Loom A10.20.c.

## User-facing description

As an instance's owner or one of its admins, I want to change a word's name, description and fields on its own page, and choose a field's value from another concept's elements by name, so that I can fix my graph where I read it, without the command line.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. A string marked *(design addition)* is not yet worded: it comes from the design addition this story waits on, and binds at review once the owner approves it.

- [ ] **Who sees the control.** Given the owner or an admin on a word's page, then the head of the Fields card has the text control "Edit {name}'s fields" (CH3) at its right end. Given any other reader, then no control shows, not even a disabled one. Given a page whose node `update-node` would refuse every time, then no control shows: a concept header, a core node, a JSON Schema node, a property or a set, and a word that lacks the section of the concept it is seen from (the card keeps X129). Given another author's word or one of firmware's own elements, seen from a concept whose section only the author's letter or firmware's file holds, then no control shows, and a sentence in the card says why *(design addition)*.
- [ ] **The form.** Given the control pressed, then the Fields card's own rows turn into inputs in place, with no modal and no other page, under the title "Editing {name}'s fields" (CH15), and focus moves to the first input. Each row keeps its field name at the left in mono. A field the JSON Schema of the concept the page is seen from requires carries the caption "required" under its name (CH16). The slug has no input: the row shows the slug, then "· made from the name" (CH17); during a rename it shows the slug the save will leave. Name and Description come first, as the card reads them, Description a text area. Every other field the JSON Schema names in that concept's section gets the input the guide's table gives for what it holds: text, a number (decimals accepted), a date with "Written like 2021-04-02." (CH28) under it, "Yes" and "No" radio buttons. Each input holds the word's current value. A field the form cannot edit (an object, a list, a link by key in a field that takes no concept's elements, or an enumerated field whose source is a set or firmware's form of one) stays as the card reads it. The filled button reads "Save {name}" (CH26), then "Cancel" (CH27). Enter in a one-line input presses the filled button; Esc does not close the form; Cancel throws the changes away at once, asking nothing, and focus returns to "Edit {name}'s fields". Every change goes to the section of the concept the page is seen from.
- [ ] **A value from another concept.** Given a field whose values come from another concept's elements, then its input is a secondary button that reads the current element's name, labelled by the field name and the caption under it *(design addition: EditFields draws "one of the elements of {concept}", which has no id)*. Pressing it opens the chooser of story 4 over that concept's elements, with "Filter the choices" (CH30), the current choice in the muted ground and semibold, and the caption "The elements of the concept **{concept}**." (CH31). Choosing an element closes the chooser, the button reads its name, and saving stores a link by key to that element, the form the operations write. The reader never sees "tapestry:" or a raw key in an input. After the save, the Fields card shows the element's name as a link, as B12 reads a link by key. Given a field that holds plain text where its concept's elements are expected (X142), then the button reads that text until the reader chooses an element.
- [ ] **Saved, and shown at once.** Given changes, when the reader presses "Save {name}", then the button reads "Saving {name}…" (CH32) and every control of the form is disabled until the answer. On `updated`, the form closes, and the page shows what the graph now holds, with no cache rebuild and no reload: the Fields card shows the saved values, the chosen element's name, and a field emptied in the form as "Not set" (X83); the mark of the concept seen from judges the saved JSON; after a rename, the title, the trail, the kind line and the list panel show the new name, and the address stays the same. Reading the word again later, from any page or after a restart, gives the same values, because the word's cached Tapestry JSON now matches what was saved. The toast reads "**Saved.** Your change to {name} was saved." (CH33), with "See the change" (CH34), which opens the change entry `update-node` recorded, and "Close" (CH64). Focus returns to "Edit {name}'s fields". Given `unchanged`, then the form closes and the toast reads "Nothing changed. {name} already has these field values." (CH37) with "Close" alone.
- [ ] **An emptied field.** Given an input the reader empties, then the save takes that field out of the word's section, and the card reads "Not set" for it. Given a field the JSON Schema requires, then the check words the problem as below, and "Save anyway" stays open.
- [ ] **Fields that need a change, and "Save anyway".** Given changes the concept's JSON Schema refuses (`invalid-fields` or `value-not-allowed`), then the failure panel at the top of the form reads "Not saved" (CH43) and CH44 in its form for an edit, with the count, and the secondary button "Save anyway" (CH46). Under each input with a problem stands "**Needs a change:**" and what the JSON Schema requires (CH45), built by the guide's rule as story 4 builds it; the input carries `aria-invalid` and names its line through `aria-describedby`, and focus moves to the first such input. Pressing "Save anyway" sends the same change, saved with its problems (`tolerate`). The form closes, the toast reads CH33, and the word shows its Fails mark for that concept, with its reasons, until the problems are fixed.
- [ ] **Any other refusal.** Given a rename to a name another of the instance's own elements of one of the word's concepts already has (`name-in-use`), then the panel's title reads "{name} keeps its name" and its sentence CH49. Given a held change to a protected concept (`protected-concept`), then the panel reads CH47. Given a change to what another author holds (`not-own-node`), then it reads CH51. Given a name the operation cannot use (`bad-name`), then a problem line stands under the Name input *(design addition)*. Given that the Explorer could not reach the graph, or the graph answered with an error of its own, then it reads CH52 with "Try again" (X33). Given any other refusal, then it reads CH43 and CH54, with "Show the technical details" (CH53) opening only the refusal's code. Everything typed stays. No page shows an operation's own message, a design number or a command name. A refusal by a rule offers no "Try again".
- [ ] **Another author's word.** Given another author's word seen from a concept whose section this instance keeps beside it, then under the form's title stands "{name} was made by {public key}. Your changes extend the JSON that {public key} published, in this graph only. Their published JSON does not change." (CH21), the name is plain text with "Only {public key}, who made {name}, can rename {name}." (CH22) under it, and every other field takes an input as above. After a save, the author's published JSON, as Advanced shows it, is unchanged, and the Fields card shows the instance's values. Given one of firmware's own elements in the same case, then the form says the same of firmware in its own words *(design addition)*.
- [ ] **Looks and reach.** Given each state above, then it matches the screens EditFields (without its new-field row), FieldProblems and Saved, and the design addition's drawings, in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but the failure panel. The failure panel has the role `alert` and the toast the role `status`. Under 1024 px each row stacks, its field name above its input at the card's full width, and at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `update-node`, which changes one section of a word's JSON and records a change entry. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The Architect resolves each on the instance.

- `39998:<SBA>:word`: every word whose fields the form edits is an element of it.
- `39998:<SBA>:concept-header`: the concept the page is seen from, whose section the form edits.
- `39998:<SBA>:json-schema`: that concept's JSON Schema, which says which fields are required and what each holds.
- `39998:<SBA>:property`: the concept's properties, the form's fields, among them one fed by ENUMERATES from another concept's superset.
- `39998:<SBA>:superset`: the source of an ENUMERATES property, whose concept's elements the chooser offers.

## Out of scope

- "Add a field to {concept}" (CH4) and the new field's row: story 17. Until it ships, the edit form has no such control.
- Anything on a concept's Properties card: changing, removing or requiring a property, or making a field take its values from another concept (Loom A12.9, story 8).
- Editing a word's stored JSON in Advanced (waits on Loom A10.54), and any field the JSON Schema does not name.
- The chooser over the whole graph, for a field that holds a link by key to any node (Loom A12.10).
- Making a description required again, and story 6's offer in an edit.
- Renaming another author's word or one of firmware's own elements, and changing a section their letter or file holds; making a copy of one's own (`copy-node`, to come).
- Adding a word to a concept, or giving it a section it lacks (`add-to-concept`, Loom A12.7).
- Rebuilding the cached JSON of any word but the one just saved; a general cache rebuild stays Loom A10.20.c.
- Signing or publishing the change. `update-node` signs and sends nothing, and the page says nothing about the word's letter now differing from it.
- Seeing who else changed the word while the form was open.

## Open questions

**Decided by the owner, 2026-12-15:**

**Widened by the owner, 2026-12-15 (ADR 0020, owner decision 5):** a word made through the new-element form (create-element) or added to a concept (add-to-concept) also has its stored Tapestry JSON brought in line right after the write, so it opens without a "no JSON" Fails mark. Tested like the edit's refresh.

1. **Another author's word: follow the operation.** "Edit" shows on another author's word, or a firmware element, only when seen from a concept whose section the instance keeps beside it. Otherwise no control shows, and a sentence says why *(design addition)*. `update-node` stays as ADR `dlist-watchlist/0002` decided: a section the author's letter holds stays theirs.
2. **Split.** The new field, with its two writes and its design gaps, moves to story 17, "Add a field from a word" (Loom A12.8, part 2 of 2). This story keeps the edit.
3. **The cached copy is fixed here.** A saved edit shows at once. After the write, the edit brings that word's cached Tapestry JSON in line with what it saved, rather than waiting for Loom A10.20.c. This story sets the requirement (acceptance criterion 4); how it is met is the Architect's.
4. **An emptied input takes the field out** of the word's section, so the card reads "Not set". For a required field, the JSON Schema check words the problem, and "Save anyway" stays open.
5. **A number accepts decimals.** A field that holds a number takes "3.5".

For the Architect:

- How the edit brings the word's cached JSON in line after the write, including for a word kept beside its author's letter, and what the page does if that step fails after the graph has saved.
- **Story 15's shared-form looks against EditFields.** ADR 0015, Decision 12 moves the shared form's rules to the new-concept drawing: one-line inputs at most 480 px wide, a `--space-4` gap between rows, an `h3` title at weight 600, no margin on the panel. EditFields draws the edit as the card's own table, inputs the width of their cell, an `h4` title. The edit follows EditFields; whichever story lands second keeps both drawings true.
- The slug shown during a rename: what `update-node` will leave. It changes a section's slug only where it held what the old name gave.
- Switching "Seen from" with the form open. Recommended: it acts as "Cancel".

## What is not yet designed

The design round (Loom A12.1) gives this story its control, its form, its chooser, "Save anyway", the refusals and the toast, with the screens Main, EditFields, FieldProblems and Saved. The design addition's new strings take the ids CH250 to CH264. Missing:

- **Drawings.** The edit form in Dark and at 760 px (only the new-element form is drawn narrow, and only the confirm card in Dark). A Fields card with no control on another author's word, with its sentence.
- **Words.**
  - The sentence for another author's word, or a firmware element, whose section stays theirs.
  - Firmware's forms of CH21 and CH22.
  - A rename's `bad-name` problem line.
  - The caption of an enumerated field's button ("one of the elements of {concept}" in EditFields has no id).
- **Behavior.** Clearing an optional field that takes another concept's elements, since the chooser offers no "none". What an open form does when "Seen from" changes.

## Deviations

Small judgment calls made in Implementation (ADR 0020), one line each:

- **(a) Firmware's form of an enumerated field stands read-only.** Firmware's ENUMERATES link gives the property `enumerates: null`, so `inputOf` would draw a free text input. `describe-section` answers `firmwareEnumerated`, the names of the section's fields that firmware's links enumerate (from `schemaFieldsOf`, empty unless `fields` is yes), and `editRows` takes those fields as `readOnly`: the row shows the value as the card reads it, with no input.
- **(b) `describe-section` reads the store for a word whose json tag is an `lmdb:` pointer.** The ADR says the read never reads the store; but `update-node` resolves such a tag through the store (`F.readJson`) and answers `unreadable-json` when the entry is missing. To agree with it, the read for one of the instance's own words goes through `M.readNode` and `F.readJson` too, and answers `unreadable-json` for `fields` and `rename` where `update-node` would refuse.
- **`describe-section`'s order.** `not-installed` is refused (409), as every read of the catalog refuses it, rather than answered as a code. `unknown-concept` is checked right after the node, before the node's kind is judged.
- **One helper for the three writes.** `src/operations/catalog/graph/_refresh.js` holds the `afterCommit` work `update-node`, `create-element` and `add-to-concept` share. The outcome `none` (no node, or no deriver) leaves the answer as apply gave it, and the old "until cache rebuild (to come)" sentence is gone from both notes.
- **`sectionEdit`'s name** falls back to the section's `name` when the answer's node carries none.
- **`answerOf` keeps `concepts` on a refusal.** Decision 8 names CH49's `{concept}` from the refusal's `concepts`, and `answerOf` passed only `input` and `holder`; it now also passes `concepts` when the body holds a list. The concept seen from stands in when the list names no concept of the word.
- **The Fields card's head row stands only for a reader who may change.** For every other reader the card keeps its bare `h2` "Fields" with its status region right after it, as the fields suite reads it; the head row `.explorer-fields-head` is drawn for the owner and an admin.
- **The list of link names reads again when its keys change.** After a save that chose another element, the card's link names are read again (WordFields' links read follows the keys, not only whether there are any), so the new element shows as a link.
- **CH258 stays until a save builds the word.** The ADR's "until the page next reads" can't hold, since every save reads the page again; the line stays through that read and goes on a save whose answer says the stored copy was built, or when the reader leaves the page.
- **`useSourceNames` is exported from `NewElementForm.jsx`,** so the edit names a chooser's concept (CH255, CH257, CH31) as the new-element form does.
- **ChangeForm's sentence under the title** is the prop `under`; `footEnd` and `footNote` stand empty in this story.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/20-edit-a-word.test-plan.md`
- Review: engineering-team/reviews/tapestry-explorer-change/20-edit-a-word.md
