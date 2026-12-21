# Story 3: The switch and firmware's controls in the Explorer

**Status:** Done
**Created:** 2026-12-20
**Type:** Feature

**Epic:** `firmware-safety-switch` (#3), `engineering-team/epics/firmware-safety-switch.md`
**Book:** `engineering-team/audits/firmware-safety-switch/book.md` (acceptance frame)
**Loom:** A12.15.c (https://loom.brainstorm.world/t/A12.15.c), the third of epic A12.15's four stories ([`docs/loom/A12.15.md`](../../../docs/loom/A12.15.md)).
**Depends on:** story 2, "The owner's safety switch, and the graph operations' firmware guards follow it" (Loom A12.15.b), Done and on staging. It gives the switch's routes, the four locks that follow it, and the reads that report what a write will take. The controls this story opens come from the change epic's stories (`tapestry-explorer-change`), each Done and on staging.
**Design:** the approved design, [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md), §5 and §6.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`: the account menu ("Component patterns" → "Panels" → "Account menu", and "The frame"), and "Changing the graph: the pieces every change shares", with its subsections. Also the design addition this story waits on (below), once the owner approves it.
**Design decisions it builds on** (the guide's "Decisions for review"): 1 (change controls only for the readers the operations let write), 5 (no red on a confirm), 7 (a refusal with no words of the Explorer's shows only its code), 12 (a concept the Explorer can't change says why in the control's place), 16 (rows the operations always refuse show no control, with one line saying why). From the switch's design: decision 7, no banner and no notice that safety is off.

## Background

Story 2 put the safety switch on the server. With safety off, the graph operations let the owner, the admins and their agents change firmware's own concepts, sets, memberships, set links and nodes. The Explorer doesn't follow yet: on firmware's own items it still hides its controls, or says that only reinstalling or changing the firmware changes them. There is also no way to flip the switch in the Explorer. The owner has to call the route.

This story brings the Explorer into line. The switch goes in the account menu. The owner flips it there, and an admin sees its state. With safety off, firmware's rows get the controls the instance's own rows get, and the writes go through. With safety on, each place the Explorer locks a firmware item says so in one line. For the owner, that line leads to the switch.

The owner's first use is relationship type: the owner wants to rearrange its elements between its sets. After this story, the owner turns safety off in the Explorer and does that there, by moving the elements.

**The design addition comes first.** The Loom spec puts it in the Explorer's design guide and its words file, covering this story and the next:
- the switch in the account menu, and an admin's disabled view of it;
- the confirm when the owner turns safety off;
- the one line on a firmware item while safety is on;
- the line in a firmware delete's confirm saying the item comes back at the next install;
- the load-bearing confirm card;
- "Restore firmware's version" and its confirm.

This story builds the first four. The last two are story 4's. The owner approves the addition before this story's code takes any words from it.

## User-facing description

As the instance's owner, I want to turn firmware safety off and on from the Explorer's account menu. With safety off, I want to change firmware's own items there as I change my own, so I can rearrange a firmware concept such as relationship type without an agent or the command line. With safety on, I want each locked firmware item to tell me how to open it.

As one of the instance's admins, I want to see whether safety is on, and to change firmware's items while the owner has it off.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. A string marked *(design addition)* isn't worded yet. It comes from the design addition this story waits on, and binds at review once the owner approves it.

**The switch**

- [ ] **AC-1. Where it stands, and who sees what.** Given the owner on any Explorer page, when they open the account menu, then it holds the firmware safety switch, reading on or off as the server holds it, with one line saying what it does *(design addition: its place, label and line)*. Given an admin, the same switch shows its state, disabled, with a line saying only the owner can change it *(design addition)*. (Open question 2 asks whether it shows on the product's other pages too.)
- [ ] **AC-2. Turning safety off asks once.** Given safety on, when the owner turns the switch off, then a confirm says what turning safety off opens up and to whom *(design addition)*. It opens firmware's own concepts, sets, memberships, links and nodes, to everyone who can write here: the owner, every admin, and their agents. Nothing is sent before the owner confirms.
  - "Cancel" leaves safety on and sends nothing.
  - Confirming sends the change, and the switch reads off once the server answers.
- [ ] **AC-3. Turning safety on asks nothing.** Given safety off, when the owner turns the switch on, then the change is sent at once, and the switch reads on once the server answers.
- [ ] **AC-4. The switch shows the server's state.**
  - While a change is being sent, the switch is disabled.
  - Given the server refuses the change or can't be reached, the switch stays as the server holds it, and a line says the change wasn't made *(design addition)*.
  - Given the Explorer can't read the switch, the menu says so, with a way to try again *(design addition)*. The Explorer then treats safety as on, so no firmware item gains a control.
- [ ] **AC-5. The page follows at once.** Given the owner flips the switch, then the page in view follows without a reload: firmware's items gain or lose their controls, as below. Every page opened afterwards follows the new state.

**With safety off**

- [ ] **AC-6. Firmware's items get the instance's own controls.** Given safety off, the owner or an admin sees on firmware's own items the controls the same item would show if this instance had made it. Each write goes through, unless another refusal applies, as it would for the instance's own item:
  - a firmware concept's title row: "Rename {concept}" (CH12) and "Delete {concept}…" (CH13);
  - its Properties card's controls, and the offer to make a required description optional;
  - "Add a field to {concept}" (CH4), at the foot of the edit form of a word seen from a firmware concept;
  - one of firmware's own elements: its edit form, name included, and "Delete {name}…" (CH14);
  - a membership firmware made: taking the element out of its concept, and moving it to another set;
  - a set link firmware made: taking the set out; one of firmware's own sets: "Delete {name}…" (CH111).

  In particular, moving one of relationship type's elements from one of relationship type's sets to another goes through, and the page shows the result.
- [ ] **AC-7. A firmware delete's confirm says it comes back.** Given safety off, when the owner or an admin opens the confirm card for deleting one of firmware's own items (an element, a set or a concept), then the card says in one line, before anything is deleted, that the next firmware install puts the item back *(design addition)*. No other line, toast or answer changes.
- [ ] **AC-8. A load-bearing write, until story 4.** Given safety off, when a write is refused because it is load-bearing (`load-bearing`: for example deleting the concept relationship type), then the failure panel shows it as a refusal with no words of the Explorer's: CH54, with the code under "Show the technical details" (CH53), by decision 7. Nothing changes. Story 4 replaces this with a confirm.

**With safety on**

- [ ] **AC-9. The lock line.** Given safety on, each place the Explorer locks one of firmware's items says in one line that firmware's own items change only with safety off *(design addition)*. It stands in place of today's sentences that only reinstalling firmware, or a change to the firmware, changes the item: CH71, CH120, CH135, CH162, CH242, CH251 and CH253. For the owner, the line links to the switch *(design addition: where the link lands)*. For an admin, it is plain text. (Open question 3 asks whether places that say nothing today stay silent.)
- [ ] **AC-10. Nothing else changes.** Given safety on, every page shows the controls and the sentences it shows on staging today, apart from AC-9's lines and the switch itself. No page says that safety is off anywhere but the switch (the switch design's decision 7).
- [ ] **AC-11. An edited item reads as locked.** Given one of firmware's items changed while safety was off, and safety turned on again, then its page shows the item as changed, with the lock line and no controls.
- [ ] **AC-12. A switch flipped elsewhere.** Given the page read safety off, and the owner has since turned it on from another tab or device, when a firmware write is refused by its lock, then the failure panel says so in the lock line's words *(design addition)*. From then on, the page shows safety on.

**Words and looks**

- [ ] **AC-13.**
  - Every string comes from the approved words file.
  - Each state matches the design addition's drawings in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, and nothing red but a failure panel.
  - The switch is a real switch control. Its accessible name says what it switches, and it reports on or off. The confirm takes focus when it opens, and focus goes back to the switch when it closes.
  - The switch works in the account menu's narrow layout.

## Concepts touched

The Architect resolves each handle on the instance, with the SBA pubkey resolved at runtime, never hardcoded.

- `39998:<SBA>:relationship-type`: the owner's first use. Its elements move between its sets.
- **Firmware's own concepts, and their sets, memberships, set links and nodes**: what the Explorer's controls open with safety off.
- **The 17 concepts and 14 relationship types firmware's code looks up by name**: the load-bearing few. Their refusal shows as AC-8 says until story 4.
- **The installed-firmware list**, at `39999:<SBA>:installed-firmware`: how the operations tell firmware's own items from the instance's own. The Explorer learns it through what the operations answer.
- **The switch** is a setting, not a concept.

## Out of scope

- **The load-bearing confirm card, and "Restore firmware's version".** They are story 4 (Loom A12.15.d). The design addition words them now, but nothing here builds them.
- **Any notice that safety is off:** no banner, and no line on any page but the switch (the switch design's decision 7).
- **The product's other pages and their own write routes** (the Settings pages, the older Concepts and Tapestries pages). The switch governs the graph operations, and so the Explorer and agents (the switch design, "Not in scope").
- **A record of who flipped the switch, or when.** That was approach 2 of the switch's design, which the owner didn't pick.
- **Changing who may write.** The switch widens what writers may change, not who the writers are.
- **The concept sets workspace** (Loom epic A12.16). It reads the same operations, so it follows the switch with no work here.
- **Agents.** Story 2 covered their answers.

## Open questions

**Decided by the owner, 2026-12-20 ("Approve as drafted"):** questions 1 to 3 as recommended.

For the owner, each with a recommendation:

1. **One story or two.** This story has 13 criteria: the switch (AC-1 to AC-5), and firmware's items following it (AC-6 to AC-12). Recommended: keep one story. Loom A12.15.c is one task, the switch alone opens nothing in the Explorer, and the items can't be checked without the switch. The Architect can build it in that order in one ADR. The alternative is to split it into "the switch in the account menu" and "firmware's items follow the switch", which needs a fifth story on Loom.
2. **The switch on the Explorer only, or on every page with the account menu.** The account menu is the product's own, shared with its other pages. Recommended: on the Explorer's menu only, as caption X6 is. The switch governs the graph operations, which the Explorer and agents use. The other pages write through their own routes, which the switch doesn't govern, so a switch there would suggest it does.
3. **Where the lock line stands with safety on.** Today the Explorer says why at some of firmware's locks: the seven sentences in AC-9. At others it says nothing: a firmware concept's title row (the owner chose that for Loom A12.13, its open question 6), and the rows of firmware's sets and elements, where a delete control doesn't show. Recommended: the seven sentences become the lock line, and the places that say nothing today stay silent, as the owner chose for A12.13. A line on every firmware row would stand in the way of reading, and the line on the card that holds the item already leads the owner to the switch. The alternative is a line wherever a firmware item lacks a control the instance's own would show.

For the Architect:

- How the page learns the switch's state, and follows a flip without a reload (AC-5), from what the server already offers.
- Which of the Explorer's firmware branches follow story 2's reads already, and which go on a firmware fact and need the switch. The Loom spec lists the branches to check.
- How AC-12 recognises a refusal that came from a firmware lock, and reads the switch again.
- Whether the temporary file controls, which the Loom spec lists among the firmware branches, hold any firmware lock the reader sees.

## What is not yet designed

The design addition this story waits on. Missing:

- **The switch:** its place in the account menu, its label and line, an admin's disabled view and line, the confirm on turning safety off, the line when a change isn't made, and the line when the switch can't be read.
- **The lock line:** its words, and where the owner's link lands.
- **The delete confirm's line:** that the next firmware install puts the item back.
- **One of firmware's elements in the edit form with safety off.** CH252 says the reader's changes extend firmware's JSON "in this graph only", and CH253 says only a change to the firmware renames the element. With safety off, the reader can rename the element, and change the sections that only firmware's JSON holds. The form needs its safety-off words.
- **Drawings:** the menu with the switch, for the owner and for an admin, in Light and Dark and narrow; the confirm; a firmware concept's page with safety off and with safety on; relationship type's sets with an element moving.
- **Story 4's two pieces**, the load-bearing confirm card and "Restore firmware's version", worded in the same addition.

## Deviations

**Ratified at the Architecture gate** (ADR 0003, deviations (a) and (b)):
- **CH4 waits on story `tapestry-explorer-change` #17.**
- **AC-4's narrow limit.** If the switch read fails while safety is off on the server, switch-following rows show what the server takes.

**For the owner to ratify at the next gate:**
- **The menu's `openSignal` is passed in every gate state**, not only for the owner and an admin, as ADR § 2 has it. Swapping it on a change of role would itself count as a change and open the menu. It rises only from an open gate's pages.
- **"Try again" after a failed turn-off** shows the confirm again, briefly, in its sending form ("Turning safety off…") until the answer comes. CH325's second form is the only place the design gives those words.
- **On the concept page, decision 54 keeps open** the rename form, the Properties add form, an open row card and the values chooser: what the reader types or chooses into. A delete card still closes with its control, on every page and on the Sets and Properties tabs, unless its delete is out, it shows a lock refusal, or it shows the panel a delete's answer brought once the control had gone; a card is kept for one send (ADR 0003 Amendment 2, items 1, 2 and 5). When a kept form is cancelled while its control is locked away, focus goes to a place still drawn: the concept's title for the rename form, and the card's head for the Properties add form and row cards.
- **An already-gone delete answer's `firmware`** is worked out when the answer is given, from the installed-firmware list as it is then, since no change entry records it.

## Linked artifacts

- ADR: [`engineering-team/decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md`](../../decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md)
- Test plan: [`3-explorer-switch-and-firmware-controls.test-plan.md`](./3-explorer-switch-and-firmware-controls.test-plan.md)
- Review: [`engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`](../../reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md)
