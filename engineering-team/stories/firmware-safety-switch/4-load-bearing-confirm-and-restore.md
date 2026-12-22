# Story 4: The load-bearing confirm and "Restore firmware's version" in the Explorer

**Status:** Done
**Created:** 2026-12-21
**Type:** Feature

**Epic:** `firmware-safety-switch` (#4), `engineering-team/epics/firmware-safety-switch.md`
**Book:** `engineering-team/audits/firmware-safety-switch/book.md` (acceptance frame). This is the book's last story.
**Loom:** A12.15.d (https://loom.brainstorm.world/t/A12.15.d), the last of epic A12.15's four stories ([`docs/loom/A12.15.md`](../../../docs/loom/A12.15.md)).
**Depends on:**
- story 1, "The older reinstall stops for firmware edits, and the boot install keeps them" (Loom A12.15.a), Done and on staging. Its read of the edits says which of firmware's nodes this graph changed.
- story 2, "The owner's safety switch, and the graph operations' firmware guards follow it" (Loom A12.15.b), Done and on staging. It refuses a load-bearing write unless the call accepts it.
- story 3, "The switch and firmware's controls in the Explorer" (Loom A12.15.c), Done and on staging (TapestryProtocol/tapestry#562). It opened firmware's items in the Explorer, and until this story it shows a load-bearing refusal as a refusal with no words of the Explorer's.

**Design:** the approved design, [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md), §4 and §6.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, "Firmware safety, and firmware's own items (A12.15)": its parts "Story 4: the load-bearing confirm" and "Story 4: "Restore firmware's version"", with "Changing the graph: the pieces every change shares" (the confirm card, the toast, the refusal). The words are CH341 to CH353 in `product-team/guides/tapestry-explorer-design-words.md`, section 4.9, approved by the owner on 2026-12-20. CH354 to CH359 are set aside for this story.
**Design decisions it builds on** (the guide's "Decisions for review"): 5 (no red on a confirm), 7 (a refusal with no words of the Explorer's shows only its code), 57 (the load-bearing confirm is the confirm card, with "anyway" on its button), 58 (the restore stands in the title row, for the owner only, and asks first). From the switch's design: decision 6 (a deleted firmware item comes back at the next install) and decision 7 (no notice that safety is off).

## Background

With safety off, the owner, the admins and their agents can change firmware's own items, in the graph operations (story 2) and in the Explorer (story 3). Two things are still missing in the Explorer.

**A warning before a change that breaks what firmware's code relies on.** A few of firmware's items are looked up by name in firmware's own code: 17 concepts, 14 relationship types, the fields set and the general-purpose relays set. Deleting one, or changing what the code reads of a relationship type, breaks something until the next install puts it back. Story 2 makes the operations refuse such a write with the code `load-bearing`, unless the call passes an acceptance. An agent can pass it. The Explorer can't yet: today it shows the refusal's code and nothing else, so the change can't be made from the Explorer at all.

**A way back.** Once the owner has changed one of firmware's nodes, the Explorer offers no way to put firmware's version back. Seed-firmware can (`take`), but only from the command line or an agent. A firmware membership the owner moved or took out has no single way back at all: `take` names nodes only.

This story adds both. A load-bearing change asks first, in plain words about what stops working, and goes through when the reader confirms. The owner gets "Restore firmware's version…" on each of firmware's nodes this graph changed. A moved or removed firmware membership gets a way back, chosen in the ADR.

## User-facing description

As the instance's owner, or one of its admins, with safety off, I want the Explorer to tell me what stops working before I make a change firmware's code relies on, and then let me make it anyway, so I can make the change from the Explorer, knowing its cost.

As the instance's owner, I want to put firmware's version of a node back after I have changed it, with safety on or off, so I can undo my own change. I want the same for a firmware membership I moved or took out.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Their `{…}` parts are filled as the words file says.

**The load-bearing confirm (safety off; the owner or an admin)**

- [ ] **AC-1. A load-bearing delete asks first.** Given safety off, when the owner or an admin opens the confirm card for deleting one of these:
  - one of the concepts firmware's code looks up by name;
  - one of the relationship types its code uses (one of relationship type's elements);
  - the fields set;
  - the general-purpose relays set,

  then the card shows, in its usual place and look under its title CH55, the block: CH342 ("Firmware's own code needs {name}." for a node or a set; "Firmware's own code needs the concept **{concept}**." for a concept), then CH343's sentence for that case. The list of what the delete takes follows, as for any delete, then CH341 and CH58. The filled button reads "Delete {name} anyway" (CH344), and "Keep {name}" (CH60) follows it. No red. Nothing is deleted before the reader presses CH344.
- [ ] **AC-2. Confirming deletes.** Given AC-1's card, when the reader presses "Delete {name} anyway", then the item is deleted, and the page shows what a firmware delete shows today (story 3, AC-7). "Keep {name}" and Esc close the card and delete nothing.
- [ ] **AC-3. A load-bearing edit asks first.** Given safety off and the edit form of one of the 14 relationship types firmware's code uses, when the reader saves a change to its slug, alias or category, then nothing is saved yet. A card stands at the top of the form, in the confirm card's look, in place of a failure panel:
  - its title, "Firmware's own code reads the {field} of {name}" (CH345), which takes focus;
  - CH345's sentence for that field, with the value the graph holds and the value typed, in mono;
  - "Change the {field} anyway" (CH346), filled, and "Keep editing" (CH347).

  (Open question 2 asks what the card says when one save changes two or three of these fields.)
- [ ] **AC-4. Confirming saves.** Given AC-3's card, when the reader presses "Change the {field} anyway", then the save goes through with everything the form holds, as a save of the instance's own element does. "Keep editing" closes the card and keeps what was typed, with focus back in the form.
- [ ] **AC-5. Only what the code relies on asks.** No other change gains a card. In particular:
  - moving one of relationship type's elements between relationship type's sets goes through as story 3 made it, with no card;
  - a change to any other field of a relationship type, or to any field of firmware's other elements, saves with no card;
  - deleting any other of firmware's items shows story 3's confirm card, with no block and "Delete {name}" on its button.
- [ ] **AC-6. Safety on, or a refusal after the confirm.**
  - Given safety on, nothing changes from story 3: the lock refuses first, and no load-bearing card shows.
  - Given the owner turned safety on elsewhere after the page read it as off, a confirmed load-bearing change meets the lock, as story 3's AC-12 says.
  - Any other refusal after the confirm shows the panel that change shows today.

**"Restore firmware's version" (the owner only)**

- [ ] **AC-7. Where it shows, and for whom.** Given the owner, with safety on or off, on the page of one of firmware's own nodes that this graph changed, then "Restore firmware's version…" (CH348) stands at the right end of the title row, before "Delete {name}…" where that shows. A node counts as changed exactly when story 1's reinstall stop would list it. So no control shows on:
  - one of firmware's nodes nobody changed, or one restored since;
  - a node whose only difference from firmware's version came from the older installer, with nobody editing it;
  - any node this instance made itself;
  - any page, for an admin, with safety on or off.

  (Open question 1 asks which pages carry it.)
- [ ] **AC-8. It asks first.** When the owner presses CH348, then the confirm card opens in place under the title row: its title CH349 ("Restore firmware's version of {name}?"), which takes focus; CH350; the filled button "Restore {name}" (CH351); and "Keep this version" (CH352). No red. "Keep this version" and Esc close the card and change nothing.
- [ ] **AC-9. Restored.** When the owner presses "Restore {name}", then:
  - it reads "Restoring {name}…" and the card is disabled until the answer;
  - the node is firmware's version again, as seed-firmware's `take` leaves it;
  - the card closes, the page reads the node again and shows firmware's version, and the toast reads CH353 with "Close" (CH64) alone;
  - the control is gone, so focus goes to the page's title;
  - story 1's reinstall stop no longer lists the node.
- [ ] **AC-10. Refused.** Given the restore doesn't go through, then a failure panel stands in the card's place, titled "Not saved" (CH43). It reads CH52 with "Try again" (X33) when the Explorer couldn't reach the graph, and CH54 with "Show the technical details" (CH53) for any other refusal. Nothing on the page changes.

**A membership's way back**

- [ ] **AC-11. A moved or removed firmware membership can be brought back.** Given the owner moved one of firmware's elements to another of its concept's sets, or took it out of its concept, then the owner can bring the membership back as firmware made it from the Explorer, the way this story's ADR chooses:
  - **either** one membership at a time (seed-firmware gains a `take` for one relationship);
  - **or** everything firmware keeps at once (`takeAll`), behind a confirm that lists everything it brings back.

  Its words come from a later design addition, from CH354 to CH359, which the owner approves before the code takes any words from it. After it, the element shows in firmware's set again, and story 1's reinstall stop no longer lists the membership. (Open question 3.)

**Everywhere**

- [ ] **AC-12. Words, keyboard and looks.** Every string is from the approved words file. Each card follows the confirm card's keyboard and focus rules. Light, Dark and the narrow layout draw the same states in the same words, with no new color and no new token. Nothing is red but a failure panel.

## Concepts touched

The firmware handles are per deployment, so the Architect resolves them on the instance (never a hardcoded SBA pubkey):

- the 17 concepts firmware's code looks up by name, and the 14 relationship types it uses: the list story 2 checked (the spec's `KERNEL`), as elements of the concept relationship type (AC-1, AC-3);
- the fields set and the general-purpose relays set, two of firmware's own sets (AC-1);
- every node the installed-firmware list names, for the restore (AC-7 to AC-10);
- every membership the installed-firmware list names, for the way back (AC-11).

## Out of scope

- **A change to a concept's slug.** Story 2 counts it as load-bearing for agents. The Explorer's rename changes a concept's names only, never its slug, so it never meets that refusal.
- **Bringing back a deleted firmware item.** The next firmware install puts it back (decision 6), and the delete says so first (story 3).
- **A restore for an admin, or for an agent through the Explorer.** Seed-firmware is owner-only. An agent signed in as the owner can already call it.
- **A mark that a node was changed,** other than the restore control.
- **Restoring on the older pages** (Concepts, Tapestries, Settings). The Settings → Firmware page's stop (story 1) still lists the edits there.
- **Changing what counts as load-bearing.** Story 2's list stands. When A10.87 lists what the code requires of firmware, the two should agree; that is not this story's work.
- **The rest of the sets workspace** (Loom A12.16), which builds on the switch apart from this epic.

## Open questions

**Decided by the owner, 2026-12-21:** all three as recommended ("Approve as drafted"). Restore stands on each node's own page, one node at a time. The later design addition words AC-3's card for several fields. The ADR picks the membership's way back, settled at the Architecture gate.

1. **Which pages carry "Restore firmware's version…"?** Every one of firmware's nodes has its own page in the Explorer, a concept's header included (reached by "Open the concept header as a word"). A firmware concept renamed with safety off changes several of firmware's nodes: its header and the core nodes named after it.
   - **Recommended:** each node's own page, one node at a time, as the spec says. Bringing back a rename then takes a restore on each node it changed.
   - **The alternative:** the concept's page also offers it, and brings back the header and every node the rename changed in one go. That needs a design addition, and more than one `take` at once.
2. **What does the edit's card say when one save changes two or three of the slug, alias and category?** CH345's title, and CH346's button, name one field.
   - **Recommended:** the later design addition (AC-11's) also words that card: a title and a button for several fields, with CH345's sentence for each field that changes, in the order slug, alias, category.
   - **The alternative:** with the approved words only, the card asks for one field at a time, and the save goes once the last is confirmed.
3. **The membership's way back: restore one, or restore everything firmware keeps?** The spec leaves the pick to this story's ADR.
   - **Recommended:** leave it to the ADR, as the spec says, and settle it at the Architecture gate. From the owner's side, restoring one membership is the closer match to restoring one node. `takeAll` would also undo every other change the owner made to firmware's nodes and memberships.
   - **The alternative:** decide it now.

## How this story runs

The story, then the ADR (which picks the membership's way back), then a small design addition that words it, and AC-3's card for several fields if question 2 goes as recommended. The owner approves that addition before the tests take its words. Then the failing tests, the code and the review, all on the branch `A12.15.d-load-bearing-and-restore`.

## Deviations

**Ratified at the test gate** (ADR 0004 Amendment 1, "Approve the tests"): a membership names its concept; a word's page asks for any word of its own; what the restore sends; a take-out leaves a firmware element's stored JSON as it is.

**Ratified at the review gate** (David, 2026-12-22: "Proceed", after review round 2's PASS; choices made in Implementation and in round 1's fixes where the ADR, the plan and the tests left room):

*The server*
- **`from.concept` comes from seed-firmware's plan**, not from a graph query: a set or superset maps to its own concept's header, never `set`, and any other node to `null`. This keeps the reinstall's read at the one query story 1 pins (FE19).
- **With `node`, the read lists every matching item.** `more` is 0 and `first` is ignored.
- **A `takeRelationships` ref naming a relationship firmware makes through a claim** (a `b` tag) is refused `not-firmware`, as any ref is whose ends aren't both firmware's: a claim's far end is another assistant's header. The claim comes back with its node's tags, through `take`. The edits read keeps claims apart from the relationships it lists, so the Explorer never sends one. (Corrected in review round 1: this line said such a ref was accepted; TR6 pins the refusal.)
- **Three files outside the ADR's list changed:** `refusal.js`, which passes `loadBearing` and `fields` through to the answer; `_removal.js`, which puts `loadBearing` on would-delete and deleted; and `openapi.js`, which documents both in /docs. The agents' docs name `lifecycle firmware-edits` and leave the load-bearing facts to /docs and the catalog doc.

*The load-bearing cards*
- **The delete accepts only for a `loadBearing` the card words** (changed in review round 1, finding 4): a case the words don't cover shows no block and CH59, and the delete meets the refusal (CH54 with its code).
- **Typing in the form closes the load-bearing card** (review round 1, finding 1), so the next Save sends what the form holds and asks again. "Save anyway"'s problem lines (story 20) are left as they were: they stay while the reader edits, and "Save anyway" resends the last body. That older behaviour has its own ledger row, `2026-12-22-save-anyway-sends-the-older-body`.
- **The edit card carries the confirm card's class but isn't the `Card` component**, whose inline radius and shadow CSS can't change; its own rules draw the wireframe's inset box (state 13).
- **The edit card's old values** are the section as the form opened; its new ones are the body last sent, and a slug's new value is the one the form derives from the sent name.
- **Esc in the edit card** acts as "Keep editing", as the design guide's keyboard section has it.

*The restore and the move back*
- **CH357 names only missing memberships.** One whose properties differ is still in place, so it is sent back but not named as "going back into" a set.
- **"Move it back" shows only when** the word sits in one set of that concept *and* `list-element-moves` offers firmware's set, as ADR § 5c has it. No test pins the second part.
- **WordConcepts takes a second prop, `refreshEdits`**, beside `firmwareEdits`: a move doesn't read the page again, so it reads the edits again itself. MoveElement takes one new prop, `initial`, the set chosen as the card opens; WordOverview passes the two props through.
- **The edits read follows every page read that answers**, so a save, a restore, an add, a take-out and a switch change each send it once.
- **CH355 stands before CH241** on the last concept's line; on any other line it stands after "Remove {name} from {concept}", which stays at the line's right end.
- **The restore card opened over the delete card** closes it through its own Keep, so focus passes "Delete {name}…" and lands on the restore card's title in the same render. While the delete is sending, its card can't close, so the press does nothing (review round 1, finding 2).
- **A word's title controls stand in one group** (`explorer-title-controls`, as a concept's do) whenever either shows (review round 1, finding 18), so under 1024 px they share a row under the title, and neither changes parent, which would drop focus held on it, when the other comes or goes. The row-child rules for a lone "Delete {name}…" (`explorer.css`, the two `.explorer-title-row > .explorer-delete-control` rules) now match nothing on a word's page; a CSS case pins the first, so both stay.
- **A delete opened while a restore is out** closes the restore card. A failure then shows no panel; a success still shows its toast and reads the page again.
- **A restore answered after the reader left the page** shows CH353's toast where the reader is, with no focus move and no read, as a delete's does (review round 1, finding 5).
- **A 401 or 403 on the edits read** goes to no gate, as decision 76 has it.

## Linked artifacts
- ADR: `engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md`
- Test plan: `engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md`
- Review: `engineering-team/reviews/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`
