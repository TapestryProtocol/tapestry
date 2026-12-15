# Story 10: Move an element from one set of a concept to another

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#10), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.12 (https://loom.brainstorm.world/t/A12.12).
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (sending a change, the failure panel, the toast); story 8, "Add and remove a relationship, and move one of its ends" (the move card in place and the shared chooser frame); story 9, "Make a set, put it under another set, take it out, and delete an empty one" (Loom A12.11, pull request #489), which adds the set chooser and changes the shared pieces, and merges into staging before this story's tests. The design addition "Relationships, sets and moving an element" of 2026-12-15 (pull request #484, merged).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Where a change control sits", "The chooser", "Saving, and saved", "The toast", "A refusal", "Confirm before a destructive change" (a move deletes nothing, so it asks nothing first), "Keyboard, focus and names", "A narrow window", and inside "Relationships, sets and moving an element" its opening, "Moving an element (A12.12)" and "Keyboard, focus, narrow width, Light and Dark". Decisions 20 and 21 at the section's end. Its words file, section 4.9: CH11, CH27, CH30, CH34, CH43, CH47, CH52, CH53, CH54, CH64, CH127 to CH136 and CH143, and X33, X135, X148 and X183.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-phase2/MoveElement.dc.html`, its five states.
**Design decisions it builds on** (the guide's "Decisions for review", built on their recommendations by the owner's choice): 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 20 (one "Move {name} to another set" for each set the word is directly in).

## Background

A word's page has the card "Concepts {name} is an element of". Its line for each concept says "An element of the concept **{concept}**. Directly in: {sets}." (X135), each set a link. Until now the card only reads: a word is moved from one set of a concept to another from the command line, with `graph move-element`.

`move-element` takes the node, the set it leaves (`from`) and the set it goes into (`to`). It takes out the link from `from` and puts the node in `to` in one write, so no reader sees the node in both sets or in neither, and the node stays an element of the same concepts. Either end may be the concept's superset. It answers `moved`, or `already-moved` when the node is already directly in `to` and not in `from`. It refuses a membership firmware made (`firmware-membership`) and one another author's letter claims (`author-claim`), since a firmware reinstall or the next import would make it again, and a move that would take the node out of a concept or put it into another.

This story puts one control on the card for each set the word is directly in: "Move {name} to another set". It opens a card in place where the reader chooses the set it goes to.

**Where the control stands.** The Loom task reads "From a word's page or a set's page". The design guide places the control on a word's page only (P7), in the card "Concepts {name} is an element of" ("Where a change control sits", and "Moving an element (A12.12)"). The guide governs, so this story builds the word's page and no control on a set's page.

## User-facing description

As an instance's owner or one of its admins, on a word's page, I want to move the word from one set of a concept to another in one step, so that I can file it, or take it back up to the concept's superset, without the command line and without it leaving the concept.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page.

- [ ] **Who sees the control.** Given the owner or an admin on a word's page, then each line X135 of the card "Concepts {name} is an element of" ends, after its sentence, with one text control "Move {name} to another set" (CH11) for each set the line names that `move-element` would take the word out of, in the line's order. Each control's accessible name names the set it leaves: "Move {name} out of {set} to another set" (CH127). A word directly in the concept's superset alone has one control, for the superset. No control stands for a set the operation would refuse every time: a membership firmware made or another author's letter claims, a set with no other set of the concept to go to, or every set of a word the move operation does not move at all. A line with no set (L19) has no control. While the facts the controls need are read, or after that read failed, no control shows. A reader the operations do not let write sees the card as before, with no control, not even a disabled one.
- [ ] **The move card.** Given a control pressed, then a card opens in place under that concept's line, titled "Move {name} out of {set}" (CH128), and the control takes the body color and semibold and reads as expanded while it is open; pressing it again closes the card, and focus returns to it. One move card is open on the page at a time: pressing another set's control closes the open one. The card holds the secondary button "Choose the set it moves to" (CH129), which takes focus when the card opens and opens the set chooser: "Filter the choices" (CH30), one row for each set the word could go to, the concept's superset first with the caption "superset" (X183) under its name, then the concept's sets by name, each with its tapestryKey cut to 8 characters in mono, and the caption "The sets of the concept **{concept}**, and its superset." (CH143). The set the word leaves is not among them. Esc closes the chooser and returns focus to its button; with no chooser open, Esc does nothing. Once a set is chosen, the button reads its name, the line "{name} leaves {set} and goes directly in {to}. It stays an element of {concept}." (CH130) stands under it, and the filled button "Move {name} to {to}" (CH131) follows, then "Cancel" (CH27). Before a set is chosen only "Cancel" stands there. Cancel closes the card at once, asks nothing, and returns focus to the control.
- [ ] **Moved.** Given the filled button pressed, then the Explorer sends one `move-element` with the word, the set it leaves and the set chosen, and nothing else. While it goes, the card's controls ignore presses and carry `aria-disabled`, not the `disabled` attribute, so focus stays where it is; a second press sends nothing. On `moved`, the card closes, the card "Concepts {name} is an element of" reads the graph again, keeping its lines until the new ones are in, the toast reads "**Saved.** {name} moved from {set} to {to}." (CH132) with "See the change" (CH34), which opens the change entry, and "Close" (CH64), and focus moves to the card's head, since the control that opened the card stood beside the set the word left. On `already-moved`, the same, with the toast "Nothing changed. {name} is already directly in {to}." (CH133) and "Close" alone.
- [ ] **Refused.** Given a refused move, then the card becomes a failure panel in its place, titled "{name} stays in {set}" (CH134), with the role `alert`, and the panel takes focus. For `firmware-membership`: "Firmware puts {name} in {set}, and reinstalling firmware would put it back. Only a change to the firmware moves it." (CH135). For `author-claim`: "{author} put {name} in {set}, so the next read of their sets would put it back." (CH136), the author's public key cut to 8 characters and "…". After either of the two, that set's control no longer shows while the page is open, since the same press would be refused the same way. For a change the owner's protection holds (`protected-concept`), CH47 with the line's concept. When the Explorer could not reach the graph, CH52 with "Try again" (X33), which sends the same move again. For any other code, CH54 with "Show the technical details" (CH53). Unless the control is gone, it stays open while the panel shows, and pressing it closes the panel. A 401 or a 403 goes to the gate. No page shows an operation's own message, a design number or a command name.
- [ ] **A press while a call is out.** Given a move already sent and not yet answered, when the reader presses again (the filled button, "Try again", or another set's control), then no second answer is lost: the card shows the answer of the call that was out, or of the next call once that one has answered, and never reads a missing answer as CH52. The card is never left waiting on an answer that does not come.
- [ ] **Looks and reach.** Given each state above, then it follows the guide's rules in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel, no new color and no new token. The card is drawn as the drawing has it: a hairline edge, `--radius-lg`, `--space-4` padding, `--space-3` between its parts. A line's controls stand in the tab order after the line's links. Under 1024 px a line's sentence takes the card's full width and its controls fall under it, at its left edge, still 44 px high; at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `move-element` and reads `list-node-concepts`, as the card does today. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- The concepts the word is an element of, each with its superset and the sets its class thread reaches. No concept's definition changes.

## Out of scope

- A control on a set's page, or on a concept's Elements tab (the guide places the control on a word's page only).
- Moving a word to another concept: it is added to the new concept (task A12.7) and taken out of the old. `move-element` refuses a move between concepts.
- The controls "Add {name} to a concept" and "Remove {name} from {concept}" that the drawing shows in the same card (task A12.7).
- Moving a set between sets (story 9), and undo.

## Open questions

- None for the owner. For the Architect: how the page knows, before any press, which sets the word is in that `move-element` would take it out of, and which sets of the concept it would take it into, from what the operations give, and the smallest honest read for what they do not.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0010-move-an-element.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/10-move-an-element.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/10-move-an-element.md`

## Deviations

- `useReadOne` returns `refresh` too, which reads again and keeps the value shown until the new one is in. After a move the card's two reads run again with it, so the lines stay while they do.
- A word in a set through two of its concepts shows a control on each concept's line, one card each.
- The moves read gives `unknown-node` for a key no node has, as `list-node-concepts` does, once the instance has an assistant key. With none, it answers `not-installed` before it looks the node up, as `move-element` does.
- Two earlier suites changed at implementation, and the test plan records both. Story 7's fake graph now serves the new read with no set to leave, and the loops sweep lists the new file and runs it over the six loops (SW41).

### Fixed after review 1

- **Blocking 1.** A press is held from the move's send until its answer shows, including the `lookup-nodes` read a held refusal on another concept needs. While it is held, every move control, the card's buttons and the panel's "Try again" are `aria-disabled`, and a press does nothing. So no card opens or closes and no second move goes before the panel shows. MV10 holds the lookup, presses the filled button and another set's control, and finds one move, one card and focus unmoved, then the panel alone with focus. There is no run token: while the press is held nothing can open or close a card, and the one remaining way out, the card leaving the page, is the existing check that the card is still mounted.
- **Blocking 2.** `ChangeFailure` takes `off`, false by default, which puts `aria-disabled="true"` on "Try again" while the call it sent is out. The move card and story 9's `SetWhere` pass it. Every other user draws as before. MV7 now checks `aria-disabled` on "Try again", and ST10 checks it on the Sets tab.
- **Non-blocking 1.** The read's description, its schema and its catalog row say that a row's code is what `move-element` answers for every `to` it would otherwise take, since `move-element` checks `to` first. They also say the node's own checks run in `move-element`'s order. The read now checks the assistant key before it looks the node up, so an unknown node with no key answers `not-installed`, as `move-element` does. LM4 calls both.
- **Non-blocking 2.** `engineering-team/follow-ups.md` gains "Batch and page `graph list-element-moves`".
- **Non-blocking 5.** The page no longer passes the read's `author` to the card. A row the read refuses draws no control, and `author-claim` names the letter of the node's own author, so CH136 always names the page's author. The read still answers `author` for a refused row.
- **Non-blocking 7.** The effect that cleared the panel on each new reading of the card is gone. A move clears the panel itself, and the page reading the word again draws a new card. The effect could only wipe a refusal shown while the read after an earlier move was still out, with its focus. MV12 shows such a refusal and lets that read land. MV11 presses the filled button twice before the page draws again, which pins `go`'s own check of the press already out. With either guard changed back, its test fails.

### Recorded for design (review 1)

- **Non-blocking 3.** Two controls on one line read the same, "Move Rover to another set". Only their accessible names (CH127) and the card's title say which set each leaves. The drawing never shows two. A design follow-up: visible words that name the set, or the control beside each set's name.
- **Non-blocking 4.** At full width the sentence takes `flex: 1 1 320px`, so the controls sit at the line's right end. The drawing keeps that end for A12.7's "Remove Rover from dog". The Architect of A12.7 needs to place the two together.
- **Non-blocking 6.** `gone` is kept for each concept line. `firmware-membership` and `author-claim` are facts of the node and the set alone, so the same set on another concept's line would be refused the same way, yet that line keeps its control. A pressed control meets these codes only when the graph changed after the read.
- **Non-blocking 8.** Light and Dark, 1024 px, 760 px and the focus outline have been read from source, not seen in a browser.
