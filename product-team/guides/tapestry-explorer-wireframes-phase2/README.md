# Tapestry Explorer, Phase 2: the screens of the shared change pieces

Each `.dc.html` file here is a copy of one screen on the design canvas "Tapestry Explorer: changing the graph, the shared pieces" (https://claude.ai/artifact/2c5gTn1ztBLa5HatePdBBd), and `canvas.json` is the canvas's layout. The design guide's section "Changing the graph: the pieces every change shares" says what each screen shows. Loom task A12.1 made them.

The screens load one stylesheet from the canvas: the Explorer's `explorer-tokens.css` and `explorer-own-tokens.css` joined, with `.explorer.dark` added beside the Dark selector so one screen can draw Dark. A copy opened outside the canvas lacks that stylesheet.

| File | What it shows |
|---|---|
| `Main.dc.html` | Rover's page with every change control in its place |
| `NewElement.dc.html` | the form of a new element, in dog's Elements card (press "Make Rover" for the saving state) |
| `NameTaken.dc.html` | the same form when the name is taken |
| `EditFields.dc.html` | editing another author's word in place, with the chooser open and a new field |
| `FieldProblems.dc.html` | "Not saved": two fields need a change, with "Save anyway" |
| `Saved.dc.html` | the notice line after a save |
| `Refused.dc.html` | a refusal in the reader's words, with the two things the reader can do instead |
| `ConfirmDelete.dc.html` | the confirm card before a delete |
| `DarkConfirm.dc.html` | the same in Dark |
| `NarrowNewElement.dc.html` | the form of a new element at 760 px |
| `DescriptionOptional.dc.html` | the offer to make a required description optional, in dog's new-element form: six states (the offer, making optional, made optional with its toast, after a blank description, refused because the owner protects dog, another author's concept) and a Light and Dark switch, from the strip at its top. Added 2026-12-15 for story 6 of the change epic (Loom A12.5); not yet on the canvas |
| `Relationships.dc.html` | Rover's Relationships tab with Move and Remove on the rows of declared types and none on the reserved row: eight states (the table, a new relationship with the chooser over the whole graph open, all three chosen, added with its toast, removing, a row's move card, moved with its toast, the move refused) and a Light and Dark switch, from the strip at its top. Added 2026-12-15 for the design addition "Relationships, sets and moving an element" (Loom A12.10 to A12.12); not yet on the canvas |
| `Sets.dc.html` | dog's Sets tab with a row's two controls on every set but the superset: eight states (the table, a new set, made with its toast, where puppies sits, taken out and now in no set with its toast, the take-out refused, the delete confirmation for working dogs, the delete blocked) and a Light and Dark switch, from the strip at its top. Added 2026-12-15 for the design addition "Relationships, sets and moving an element" (Loom A12.10 to A12.12); not yet on the canvas |
| `MoveElement.dc.html` | Rover's Overview, moving Rover to another set of dog from the card "Concepts Rover is an element of": five states (the control, choosing a set, chosen, moved with its toast, refused because firmware made the membership) and a Light and Dark switch, from the strip at its top. Added 2026-12-15 for the design addition "Relationships, sets and moving an element" (Loom A12.10 to A12.12); not yet on the canvas |
| `RenameDeleteConcept.dc.html` | renaming the concept cat and deleting it, from the right end of its title row: eleven states (the title row with "Rename cat" and "Delete cat…"; the firmware's concept set, with neither; the rename form, where "Rename cat to barn cat" shows the saving state; the name box when pet is a concept already; refused for an empty plural; refused because kennel has the concept key; renamed, with its toast; the confirm card with the node rows; the delete blocked; the Concepts page after the delete, with its toast; the rename form of a concept whose JSON holds no concept key, with the Plural alone under the line CH303, added after the owner's decisions on ADR tapestry-explorer-change/0011) and a Light, Dark and 760 px switch, from the strip at its top. Added 2026-12-15 for the design addition "Renaming and deleting a concept (A12.13)"; in `canvas.json`, not yet on the published canvas |
