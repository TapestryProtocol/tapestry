# Story 7: Delete a node, saying first what goes with it

**Status:** Done
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#7), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.14 (https://loom.brainstorm.world/t/A12.14).
**Depends on:** this epic's story 1, "`delete-node` says first what a delete would take: `dryRun`" (Loom A12.2), and story 4, "Make a new element, and the pieces every change shares" (sending a change, the failure panel, the toast). The design addition "Relationships, sets and moving an element" of 2026-12-15 (commit `a0b1fd27a`, not yet merged), which this branch is built on.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Where a change control sits", "A refusal", "Confirm before a destructive change", "Saving, and saved", "The toast", "Keyboard, focus and names", "A narrow window", and inside "Relationships, sets and moving an element" the parts "Deleting a node (A12.14)" and its "Keyboard, focus, narrow width, Light and Dark". Decision 21 at the section's end. Its words file, section 4.9: CH14, CH34, CH43, CH47, CH50, CH52 to CH60, CH64, CH137 to CH140, and X33.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-phase2/ConfirmDelete.dc.html` and `DarkConfirm.dc.html`.
**Design decisions it builds on** (the guide's "Decisions for review", built on their recommendations by the owner's choice): 3 (an admin sees the controls on a protected concept), 5 (no red on a confirm), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 8 (no word of undo on the delete confirmation), 21 (after a delete, the concept's page).

## Background

The Explorer can now make an element. It cannot take one away: a word made by mistake, or one the graph no longer needs, is deleted from the command line with `graph delete-node`. That operation takes the word with every relationship it has and its tags, and records the whole node in its change entry.

A delete is the one change the Explorer asks about first. Story 1 gave `delete-node` a dry run, which answers what a delete would take (`would-delete`) or what is in its way (`blocked`) and changes nothing. This story puts "Delete {name}…" on a word's page, opens a card that lists exactly what the dry run returns, and deletes on the reader's word. After the delete the word's page is gone, so the Explorer opens the page of the concept the word was an element of.

## User-facing description

As an instance's owner or one of its admins, on the page of one of my instance's own words, I want to delete it after seeing everything that goes with it, so that I can take a word out of my graph without the command line and without surprises.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page.

- [ ] **Who sees the control.** Given the owner or an admin on a word's page, when `delete-node` would take the word (its dry run answers `would-delete` or `blocked`), then the right end of the title row holds the text control "Delete {name}…" (CH14). Given a word another author made, a concept header, one of a concept's core nodes or its JSON Schema, a set, a property, a person node, a placeholder, one of firmware's own elements, or any other node whose dry run is refused, then no control shows. A reader the operations do not let write sees none either, not even a disabled one. A node's Advanced shows none.
- [ ] **The confirm card.** Given the control pressed, then a card opens in place under the title row, and the control takes the body color and semibold and reads as expanded. The card's title "Delete {name}?" (CH55) takes focus. Under it, "Deleting {name} also deletes:" (CH56) leads a list of exactly what the dry run returns: one row for each relationship, as "Rover `LIVES_ON` the farm" with its type in mono, and one row for the tags. Past 10 rows the list ends "and {n} more" (CH57). Then "Nothing else is deleted." (CH58), the filled button "Delete {name}" (CH59) and the text control "Keep {name}" (CH60). "Keep {name}" or Esc closes the card and focus returns to the control. The card uses no red.
- [ ] **Blocked.** Given a word other nodes are elements of a concept through (the dry run answers `blocked` with `holds-elements`), then the card is a failure panel titled "{name} is not deleted" with "Each item below blocks deleting {name}, and says how to clear that block." (CH50), one row "{count} are elements of a concept through {name}, among them {first}. Move them out of {name} first, or delete them." (CH137), and no delete button.
- [ ] **Deleted.** Given "Delete {name}" pressed, then every control of the card is disabled until the answer. On `deleted`, the Explorer opens the Elements tab of the first concept the answer names, and the toast reads "**Saved.** {name} was deleted." (CH138) with "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64). When the word's letter stays where it was sent (`letterRemains`), CH139 follows in the toast's sentence. Focus moves to the Elements card's head.
- [ ] **Already gone.** Given another reader deleted the word first (`already-gone`, from the dry run or from the delete), then the Explorer opens the same concept page and the toast reads "Nothing changed. {name} was already deleted." (CH140) with "Close" alone.
- [ ] **Any other refusal.** Given the dry run or the delete refused, then a failure panel stands in the card's place, titled "{name} is not deleted" (CH50's title). Its sentence is CH47 for a held change to a protected concept, CH52 with "Try again" (X33) when the Explorer could not reach the graph, and CH54 with "Show the technical details" (CH53), which opens only the refusal's code, for any other. A 401 or a 403 goes to the gate. No page shows an operation's own message, a design number or a command name.
- [ ] **Looks and reach.** Given each state above, then it follows the guide's rules in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel. Under 1024 px the control falls under the title at its left edge, and at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `delete-node`, first with `dryRun: true`. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:word`: the node deleted is a word, an element of a concept.
- `39998:<SBA>:concept-header`: the concept whose Elements tab opens after the delete.

## Out of scope

- Deleting a set (Loom A12.11) or a concept (A12.13), which reuse the confirm card.
- Undo. The change entry keeps the whole node, and a later task may offer to put it back (design decision 8).
- Clearing a block from the card: moving the nodes that are elements through the word, or deleting them.
- The control on a node that is not a word (a tag node, a change entry, a person node, a placeholder, a node outside every concept). `delete-node` refuses each.
- CH48's "Delete {name}…" inside a refusal of `remove-from-concept` (Loom A12.7).

## Open questions

- None for the owner. For the Architect: how the page knows each case of "Who sees the control" from what the word page already reads, and the smallest honest read for any case it cannot know.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0007-delete-a-node.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/7-delete-a-node.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/7-delete-a-node.md`

## Deviations

- `useDeleteWord` returns `{ shown, open, press, keep, phase, outcome, retry, confirm, titleRef, controlRef, placeRef, heldConcept }`, not the names ADR 0007's Implementation notes list. `phase` is reading, confirm, sending or failed; `heldConcept` is CH47's concept, chosen as Decision 5 rules.
- When the blocked panel or a refusal takes the card's place, focus moves to that panel's wrapper (`.explorer-confirm-place`, `tabIndex` -1), because the card's title it was on is gone. Esc there closes it, as Decision 2 says. The guide names focus only for the card's title and the control.
- The blocked panel and every refusal stand outside the `Card`, in its place, with `ChangeFailure`'s look; their title is ChangeFailure's `.explorer-failure-title` line, not a heading.
- The check keeps its last answer while the page reads the word again, so a re-read leaves the control as it was until the new dry run answers. With no answer yet, there is no control (DN1).
- Three fixes to this story's own page suite, made before any of its tests had run against the built page, each a defect of the copied harness and not a change to what it asks:
  1. `failure()` looked "Try again" up by X33's whole row, a list, so it never found it; it now uses the row's first string, as story 4's tests do inline.
  2. DN3 and DN4 compared the focused element by identity, but each commit gives the tree new nodes; they now compare its type and words, as story 4's suite does.
  3. `panelOf` read a panel's title from a heading; it now reads `.explorer-failure-title` first, the line `ChangeFailure` draws.
- Before review the words file gave the tags row an id, CH142, and CH137 a form for one node. The tags row now reads CH142 ("1 tag" or "{n} tags"; the dry run gives no tag names, so none follow), in place of the gap `CH56tags` quoted from the drawing. A card blocked by one node reads CH137's form for one node ("Max is an element of a concept through Rover. …") in place of "1 node are elements …". DN13 is new and covers that form; CL24, CW6, DN3, DN6 and DN7 changed to match.
- Fixes from review 1 (`engineering-team/reviews/tapestry-explorer-change/7-delete-a-node.md`):
  1. Blocking 1. `useChange`'s `send` answers `null` to a send made while its call is out, and the card read that as "could not reach the graph". `null` is now never an answer. A press made while the last press's dry run is out waits for that dry run and lists its answer, and a second "Delete {name}" while the delete is out does nothing. DN14 is new and covers it. *Later (2026-12-21, story firmware-safety-switch #3, review rounds 11 and 12):* the waiting press now drops that dry run's answer and sends its own once it has answered, so the card never lists an answer sent before it opened (ADR 0007 Decision 2: "It sends a fresh dry run"). The press takes the toast away as it is pressed, and sends nothing once the page has gone. DN14 now counts three dry runs.
  2. Non-blocking 1. An answer that comes after the reader has left the page moves no one. A delete's toast (CH138, or CH140) still shows on the page the reader went to, without the move to the concept's page and without the focus move, because the delete happened and the reader should learn of it. Every other late answer is dropped. DN15 is new and covers it.
  3. Non-blocking 2. When the word is read again, or the reader's role changes, an open card closes with nothing pending: answers still out are dropped and no focus move waits. The hook's `open` is true only while the control shows. A delete that is out is the exception; its answer still decides. No page test covers this, because a re-read shows bars first, so the word's head and its card unmount anyway.
  4. Non-blocking 6. The comment that opens the new block in `explorerWords.js` stands on its own line.
  5. Harness friction 1. `useChange.js`'s doc comment now says what a `null` answer means.
