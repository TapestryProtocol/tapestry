# Story 8: Add and remove a relationship, and move one of its ends

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#8), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.10 (https://loom.brainstorm.world/t/A12.10).
**Depends on:** this epic's story 2, "`batch` takes `remove-relationship` steps" (Loom A12.3), for the move in one write; story 4, "Make a new element, and the pieces every change shares" (the change control, the form, the chooser, sending a change, the failure panel, the toast); story 7, "Delete a node" (Loom A12.14), which changes the same shared pieces and merges into staging first. The design addition "Relationships, sets and moving an element" of 2026-12-15 (pull request #484, merged).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Where a change control sits", "The edit form", "The chooser", "Saving, and saved", "The toast", "A refusal", "Confirm before a destructive change" (removing one relationship asks nothing first), "Keyboard, focus and names", "A narrow window", and inside "Relationships, sets and moving an element" its opening, "The chooser over the whole graph", "Relationships (A12.10)" and "Keyboard, focus, narrow width, Light and Dark". Decisions 13 to 16 at the section's end. Its words file, section 4.9: CH1, CH8, CH9 (and its accessible name), CH27, CH30, CH34, CH43, CH47, CH52, CH53, CH54, CH64, CH74 to CH102 and CH141, and X33.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-phase2/Relationships.dc.html`, its eight states.
**Design decisions it builds on** (the guide's "Decisions for review", built on their recommendations by the owner's choice): 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 13 (a chooser over the whole graph that looks up, not lists), 14 ("Move" moves the other end), 15 (Remove and Move ask nothing first), 16 (rows of a reserved type show no control, with one line saying why).

## Background

A word's Relationships tab lists the relationships that start or end at the word, in two tables, "From this word" and "To this word". Until now it only reads: a relationship is added or removed from the command line with `graph add-relationship` and `graph remove-relationship`, and moving one end of it takes both calls, or one `graph batch` of the two.

Both operations take only a type the graph declares, as an element of the concept **relationship type** whose `alias` field holds the type, and never a type reserved for another operation or for the nostr import: every type firmware declares, and the ones the instance's own code makes (the rule `relationship-type-allowed`). So most rows a word's tab lists today, its `HAS_ELEMENT` from a set, its `REFERENCES` from an import, cannot be changed by these two at all.

This story puts the controls on the tab: "Add a relationship" at the head, and "Move" and "Remove" at the end of each row whose type the operations take. Adding needs a node from anywhere in the graph, so it adds one piece the shared pieces lack: a chooser over the whole graph, which looks the reader's words up instead of listing. Moving one end is one `batch` of a removal and an addition, so no reader sees the relationship at both nodes or at neither.

## User-facing description

As an instance's owner or one of its admins, on a word's Relationships tab, I want to add a relationship of a type my graph declares, remove one, and move its other end to another node, so that I can keep a word's relationships right without the command line.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. `{type}` stands in mono wherever it shows.

- [ ] **Who sees the controls.** Given the owner or an admin on a word's Relationships tab, then the head of the relationships the tab lists holds the text control "Add a relationship" (CH8) at its right end, and each row whose type the operations take, declared by an element of the concept **relationship type** and not reserved, ends with the text controls "Move" (CH95), then "Remove" (CH9). Their accessible names are "Move the end {other} of {from} {type} {to}" and "Remove {from} {type} {to}". A row of a reserved type shows neither, and while the tab shows such a row the line "Firmware and the other operations make some of these relationships, so those rows have no Move or Remove." (CH74) stands under the caption. A reader the operations do not let write sees no control, not even a disabled one. A concept's Relationships tab and the page of a node that is not a word show none.
- [ ] **The form of a new relationship.** Given "Add a relationship" pressed, then a form opens in place above the tables, titled "New relationship of {name}" (CH78), with focus on its first control. It has, in this order: the radio buttons "It starts at {name}" (CH80) and "It ends at {name}" (CH81) under "Which way it runs" (CH79), with CH80 chosen; the button "Choose a relationship type" (CH82), which opens a chooser with "Filter the choices" (CH30) over the elements of the concept **relationship type** whose types the operations take, each row its element's name and its type in mono, captioned "The relationship types the graph declares, as elements of the concept **relationship type**. Firmware's own types are made by other changes, so they are not here." (CH83); and the button "Choose the other node" (CH85), which opens the chooser over the whole graph. Once a type and a node are chosen, each button reads the choice, the line "It adds {from} {type} {to}." (CH86) shows, and the filled button reads "Add {from} {type} {to}" (CH87); until then it reads "Add the relationship" (CH141), disabled, and the line is not there. "Cancel" (CH27) follows it, closes the form at once, and returns focus to "Add a relationship". When the graph declares no type the operations take, the line "The graph declares no relationship type you can add. A type is an element of the concept **relationship type**, with its type in the field `alias`." (CH84) stands in the type button's place with the text control "New element" (CH1), which opens the concept **relationship type** on its Elements tab with the form of a new element open.
- [ ] **The chooser over the whole graph.** Given the chooser over the whole graph open, then it lists nothing and its caption reads "Type a name to look for it among the concepts and words of this graph." (CH75) until the reader types. After a short pause in the typing it looks the words up with `search-explorer` and shows its first 10 results, each row the node's name, one line with its kind and the concept it is an element of, and its tapestryKey cut to 8 characters in mono. Past 10 results the last line reads "{n} more match. Type more of the name to find it." (CH76). When nothing matches, the caption reads "No concept or word of this graph has a name that matches {words}." (CH77). Choosing a row closes it and its button reads the node's name; Esc closes it; either way focus returns to its button.
- [ ] **Added, or not.** Given the filled button pressed, then every control of the form is disabled until the answer. On `added`, the form closes, the tables read the graph again, focus returns to "Add a relationship", and the toast reads "**Saved.** {from} {type} {to} was added." (CH88) with "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64). On `already-there`, the form closes and the toast reads "Nothing changed. {from} {type} {to} is already there." (CH89) with "Close" alone. A refusal shows a failure panel at the top of the form, titled "Not saved" (CH43): for a chosen node that has left the graph (`unknown-node`), "{name} is no longer in the graph. Choose another node." (CH90); for a held change to a protected concept, CH47; when the Explorer could not reach the graph, CH52 with "Try again" (X33); for any other code, `undeclared-type` and `reserved-type` among them, "The graph refused this change. Nothing changed. An admin of this graph can see why in its change log." (CH54) with "Show the technical details" (CH53), which opens only the code. A 401 or a 403 goes to the gate.
- [ ] **Remove.** Given "Remove" pressed on a row, then nothing is asked first. While it goes, the control reads "Removing…" (CH91) in the muted text color with `aria-disabled="true"`, keeping focus, and the row's "Move" ignores presses. On `removed`, the tables read the graph again, the toast reads "**Saved.** {from} {type} {to} was removed." (CH92) with "See the change" and "Close", and focus moves to the head of the relationships. On `already-gone`, the toast reads "Nothing changed. {from} {type} {to} was already gone." (CH93) with "Close" alone, and the tables read the graph again. A refusal shows a failure panel over the row's table, titled "{from} {type} {to} is still there" (CH94), with the sentence by code as in the form.
- [ ] **Move.** Given "Move" pressed on a row, then a card opens in place under the row, titled "Move the end {other} of {from} {type} {to}" (CH96), with focus on its first control; "Move" takes the body color and semibold and reads as expanded while the card is open. When the row's relationship holds properties, "The moved relationship starts with no properties. This one holds {properties}, and they go with it." (CH102) stands under the title, the property names in mono, joined by "and". The button "Choose the node it moves to" (CH97) opens the chooser over the whole graph. Once a node is chosen, the line "It becomes {from} {type} {to}." (CH98) says the relationship it becomes, the filled button reads "Move it to {new}" (CH99), then "Cancel" (CH27). The word whose page this is stays at its end. Pressing the filled button sends one `batch`: `remove-relationship` of the row, then `add-relationship` of the moved one, so both land or neither does. On success the card closes, the tables read the graph again, focus moves to the head of the relationships, and the toast reads "**Saved.** {from} {type} {old} is now {from} {type} {new}." (CH100) with "See the change" and "Close". A refusal turns the card into a failure panel titled "{from} {type} {to} stays where it is" (CH101), with the sentence by code as in the form, and the relationship stays where it was. Cancel closes the card and focus returns to "Move".
- [ ] **Looks and reach.** Given each state above, then it follows the guide's rules in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel, no new color and no new token. A row's controls stand in the tab order after the row's links, "Move" before "Remove". Under 1024 px a row's controls fall under the row's text at its left edge, still 44 px high, and at 760 px nothing scrolls sideways. No page shows an operation's own message, a design number or a command name.

## Concepts touched

The Explorer writes through `add-relationship`, `remove-relationship` and `batch`, and reads `search-explorer`. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:relationship-type`: the concept whose elements declare the types the operations take, each by its `alias` field.
- `39998:<SBA>:word`: the node whose Relationships tab this is, at one end of each relationship.

## Out of scope

- A concept's Relationships tab, which lists what firmware and the concept operations make, and shows no control.
- A relationship's reason or properties: `add-relationship` takes only its two ends and its type.
- Moving the word's own end of a relationship. That is done from the other node's page.
- The controls on the Relationships tab of a node that is not a word, and choosing a tag node, a person node, a placeholder or a node outside every concept as the other end (the chooser over the whole graph leaves them out, design decision 13).
- Declaring a new relationship type beyond the way on that CH84 offers: making an element of the concept **relationship type** is story 4's form.
- Undo. The change entry keeps what each change took.

## Open questions

- None for the owner. For the Architect: how the page knows which rows take a control (declared and not reserved) and which types the type chooser offers, from what the operations give, and the smallest honest read for what they do not.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0008-relationships.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/8-relationships.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/8-relationships.md`

## Deviations

- `ChangeFailure` takes one `sentence`, not `sentences`. Given, it replaces the panel's sentence and nothing follows it, as CH90 needs.
- `useRelationshipTypes(enabled, onReadStatus)` takes whether the tab may change, so the hook is called on every render and reads only for a writer.
- `relationshipFailure.js` is new. It holds the held-concept step of Decision 9 that the form, the removal and the move card share: a concept the page knows, else one `lookup-nodes` read, else CH54 with the code `protected-concept` under "Show the technical details".
- `Chooser.jsx` exports `ChooserFrame` beside `ChooserShell`: the button, its card, one floating card at a time, and focus back on the button. Focus now returns in an effect once the card has closed, so the focused button is the one that reads the choice. The default chooser of story 4 is built on both and acts as before.
- `ChangeForm` takes `ready`, which the ADR allowed: the filled button stands disabled, and the form's submit does nothing, until the change has what it needs.
- `explorerChange.js` also exports `endName`, the name rule `relationshipEnds` uses, so the page names the word as its rows do.
- While a removal or a move goes, every row's "Move" and "Remove" are `aria-disabled`, not only that row's. The tab has one call of each kind at a time, so a press on another row could not go.
- The filled buttons of the form and the move card keep their words while the change goes. The words file has no "Adding…" or "Moving…", and the ADR names none.
- One fix to this story's page suite, made before it had run against the built page: the copied harness lacked `order()`, which RC11 uses to say the panel stands above the table. It is added, with no change to what RC11 asks.
