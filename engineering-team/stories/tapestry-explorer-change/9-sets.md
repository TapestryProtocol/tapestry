# Story 9: Make a set, put it under another set, take it out, and delete an empty one

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#9), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.11 (https://loom.brainstorm.world/t/A12.11).
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the change control, the form, the chooser, sending a change, the failure panel, the toast); story 7, "Delete a node" (the confirm card from a dry run); story 8, "Add and remove a relationship, and move one of its ends" (Loom A12.10), which changes the same shared pieces and merges into staging before this story's tests. The design addition "Relationships, sets and moving an element" of 2026-12-15 (pull request #484, merged).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Where a change control sits", "The edit form", "The chooser", "Saving, and saved", "The toast", "Fields that need a change", "A refusal", "Confirm before a destructive change", "Keyboard, focus and names", "A narrow window", and inside "Relationships, sets and moving an element" its opening, "Sets (A12.11)" and "Keyboard, focus, narrow width, Light and Dark". Decisions 17 to 19 at the section's end. Its words file, section 4.9: CH10, CH16, CH17, CH27, CH34, CH36, CH43, CH47, CH50, CH52 to CH60, CH64, CH103 to CH126, CH142 and CH143, and X148 and X183.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-phase2/Sets.dc.html`, its eight states.
**Design decisions it builds on** (the guide's "Decisions for review", built on their recommendations by the owner's choice): 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 5 (no red on a confirm), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 17 (putting a set in another set, or taking it out, goes at once), 18 (sets move only within their concept), 19 (deleting a set never takes its other relationships with it).

## Background

A concept's Sets tab lists every set the concept's class thread reaches, its superset first, with the sets each one sits inside and how many elements are directly in it. Until now it only reads. A set is made with `graph create-set`, put under another set with `graph link-set`, taken out from under one with `graph unlink-set`, and deleted with `graph delete-set`, all from the command line.

Each of the four already decides who may call it and what it refuses. `create-set` makes a set directly under a superset or a set, and answers `already-exists` when this instance's own set of that name is already there. `link-set` and `unlink-set` each change one class-thread link; `unlink-set` refuses to take a set out of its last parent while it holds anything (`not-empty`), and leaves alone a link firmware made (`firmware-link`) or one another author's letter claims (`peer-link`). `delete-set` deletes only this instance's own sets, never firmware's, and its dry run answers what would go (`would-delete`) or everything in its way (`blocked`).

This story puts the controls on the tab: "New set" at the head, and at the end of each row but the superset's, "Change where {name} sits" and, for this instance's own sets, "Delete {name}…".

## User-facing description

As an instance's owner or one of its admins, on a concept's Sets tab, I want to make a set, put a set in another set or take it out of one, and delete a set that holds nothing, so that I can shape a concept's sets without the command line.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page.

- [ ] **Who sees the controls.** Given the owner or an admin on a concept's Sets tab, then the card's head holds the text control "New set" (CH10) at its right end, after the caption. Each row of one of the concept's sets ends with the text controls "Change where {name} sits" (CH110), then, on a row of this instance's own set, "Delete {name}…" (CH111). The superset's row has neither, and neither does the row of a set the operations would refuse every time: no "Delete {name}…" on firmware's own set or another author's (`delete-set` refuses each), and no control on the row of another concept's superset, or of a set that is the concept's only through another concept's superset (decision 18: those belong to that concept). A reader the operations do not let write sees no control, not even a disabled one.
- [ ] **The form of a new set.** Given "New set" pressed, then a form opens at the top of the card, above the table, titled "New set of {concept}" (CH103), with focus on its first input, and "New set" is not drawn while it is open. It has, in this order: Name, with "· required" (CH16) after its label, and under it "Its slug will be {slug}, made from the name." (CH17), the slug in mono; Description, a text area, not required; and "Put it directly in" (CH104), a secondary button that reads the superset's name when the form opens and opens a chooser with "Filter the choices" (CH30) over the concept's superset and its sets, the superset's row carrying the caption "superset" (X183), captioned "The sets of the concept **{concept}**, and its superset." (CH143). Then the filled button "Make the set {name}" (CH105) and "Cancel" (CH27), which closes the form at once, asks nothing, and returns focus to "New set".
- [ ] **Made, or not.** Given the filled button pressed, then every control of the form is disabled until the answer, and the filled button reads "Making {name}…" (CH32). On `created`, the form closes, the table reads the graph again, focus returns to "New set", and the toast reads "**Saved.** The set {name} was made in {parent}." (CH106) with "Open {name}" (CH36), "See the change" (CH34), which opens the change entry, and "Close" (CH64). On `already-exists`, the form closes and the toast reads "Nothing changed. {parent} already holds a set of yours named {name}." (CH107) with "Open {name}", which opens that set, and "Close". A name that does not work (`bad-name`) stands under the Name input as "**Needs a change:** a set's name needs a letter or digit, at most 200 characters, and no control character or character that draws nothing." (CH108), with the input's `aria-invalid` and `aria-describedby`, and focus moves to it; a description with a control character (`bad-description`) does the same under Description with CH109. Any other refusal takes a failure panel at the top of the form, titled "Not saved" (CH43): CH47 for a held change to a protected concept; CH52 with "Try again" (X33) when the Explorer could not reach the graph; CH54 with "Show the technical details" (CH53) for any other code. A 401 or a 403 goes to the gate.
- [ ] **Where a set sits.** Given "Change where {name} sits" pressed, then a card opens in place under the row, titled "Where {name} sits" (CH112), and the control takes the body color and semibold and reads as expanded while it is open; pressing it again closes it and focus returns to it. The card lists each set the row's set sits directly in, one line each, with "Take {name} out of {parent}" (CH113) at its right end, or "No set" (X148) when it sits in none. Under the list, the secondary button "Put {name} in another set" (CH114) opens the chooser over the concept's superset and sets, leaving out the set itself and the sets it already sits in, with the caption CH143. Each change goes as soon as it is pressed or chosen and asks nothing first. Put in, the card reads the graph again and stays open, and the toast reads "**Saved.** {name} now sits in {parent} too." (CH115) with "See the change" and "Close". Taken out, the card reads the graph again and stays open, and the toast reads "**Saved.** {name} no longer sits in {parent}." (CH116) with "See the change" and "Close"; when the set now sits in no set and holds nothing, the toast reads CH117 instead, with "Delete {name}…" (CH111), which opens the delete confirmation on its row, then "See the change" and "Close", and the row stays in the table with "No set" in "Sits inside" while the page is open. A line whose link firmware made or another author's letter claims shows no CH113.
- [ ] **Where a set sits, refused.** Given a refused put-in or take-out, then the card becomes a failure panel titled "Where {name} sits is unchanged" (CH118). For `not-empty`: "{parent} is the only set {name} sits in, and {name} holds {count}. Put {name} in another set first, or empty it." (CH119), `{count}` in the words of W6 and X94, with the control "Put {name} in another set" (CH114) as the way on. For `firmware-link`, CH120; for `peer-link`, CH121, its author's public key cut to 8 characters and "…"; after either, that line shows no control from then on. For a held change, CH47; when the Explorer could not reach the graph, CH52 with "Try again"; for any other code, CH54 with CH53. A 401 or a 403 goes to the gate.
- [ ] **Delete a set.** Given "Delete {name}…" pressed on a row, then a confirm card opens in place under the row from `delete-set`'s dry run, with focus on its title, and the control reads as open. Would delete: "Delete {name}?" (CH55), "Deleting {name} also deletes:" (CH56) over the list of what goes, each relationship as its two ends with its type in mono between them and the tags as "1 tag" or "{n} tags" (CH142), past 10 rows "and {n} more" (CH57), then "Nothing else is deleted." (CH58), the filled button "Delete {name}" (CH59) and "Keep {name}" (CH60); Keep and Esc close it and return focus to the control. Blocked: the card becomes a failure panel titled "{name} is not deleted" with CH50's sentence, one row for each reason with its count and its way on (CH122 for `not-empty`, CH123 for `in-use`, CH124 for `claimed`, CH125 for `still-linked`), and no delete button. Deleted: the card closes, the table reads the graph again, the toast reads "**Saved.** The set {name} was deleted." (CH126) with "See the change" and "Close", and focus moves to the card's head. The Explorer never sends `withLinks` (decision 19). Any other refusal takes the failure panel in the card's place, titled with CH50's title, with the sentence by code as above.
- [ ] **Looks and reach.** Given each state above, then it follows the guide's rules in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel, no new color and no new token. A row's controls stand in the tab order after the row's links, "Change where {name} sits" before "Delete {name}…". Under 1024 px a row's controls fall under the row's text at its left edge, still 44 px high, and at 760 px nothing scrolls sideways. No page shows an operation's own message, a design number or a command name.

## Concepts touched

The Explorer writes through `create-set`, `link-set`, `unlink-set` and `delete-set`, and reads `list-sets`. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:set`: the concept every set is an element of; `create-set` makes each new set one of its elements.
- The concept whose Sets tab this is: any concept header, its superset and the sets its class thread reaches.

## Out of scope

- Renaming a set, and changing a set's description: no operation does either yet.
- Putting a set in another concept's set (decision 18), and moving a concept's superset, which goes with its concept (task A12.13).
- Deleting a set together with its other relationships (`withLinks`, decision 19): they are removed from the set's own Relationships tab.
- Moving an element between sets (task A12.12) and undo.
- Listing a set that sits in no set once the reader has left the page: no read lists a set that no class thread reaches.

## Open questions

- None for the owner. For the Architect: how the page knows which rows are this instance's own sets and which are firmware's or another concept's superset, which links firmware made or a peer's letter claims, and what each row's "Sits inside" sets are, from what the operations give, and the smallest honest read for what they do not. And how a set taken out of its last set stays in the table while the page is open, since the tab's read lists only the sets a class thread reaches.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0009-sets.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/9-sets.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/9-sets.md`

## Deviations

- `useReadAll` also returns `refresh`, which reads again and keeps the rows shown until the new ones are in. A change on the tab reads it again with `refresh`, so an open card stays open; `retry` is as before.
- `list-set-links` is read by `useSetLinks(conceptKey, writes, onReadStatus)`, which reads only for a writer and gives null while it reads or after it failed.
- The form of a new set opens once `list-sets` is in, since its chooser starts on the superset that read names. "New set" shows before that, as ST2 asks.
- An empty name stands as CH108 under Name. The words file has no line of its own for it, and CH108 says what a name needs.
- A stray leaves the page's list only when it is deleted, or when it is left in no set again. A read that lists it again draws it from that read (`strayRows`), so the read before the unlink's own re-read, which still lists it, does not drop it.
- The empty heading over the controls column takes `explorer-col-controls`, the class story 8's table gives the same heading.
- The toast's `action` stands after "Open {name}" and before "See the change". CH117 has no "Open {name}", so it comes first.
- The refusals the operation gives for a firmware link or a peer's link are kept for as long as the page is open, so the line shows no "Take {name} out of {parent}" after the card closes and opens again.
