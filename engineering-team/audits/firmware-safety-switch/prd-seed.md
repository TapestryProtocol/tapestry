# PRD Seed: Firmware safety, an owner's control over their own firmware

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/firmware-safety-switch/audit.md`
**Anchor:** acceptance frame in `book.md` (the "Done when" of Loom epic A12.15's spec, `docs/loom/A12.15.md`), with the approved design `docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`
**Confidence:** high for what shipped and why: the frame and the design are the owner's own, and every story passed the owner's gates. Medium for the personas and design rules, which no product phase wrote down.
**Date:** 2026-12-22

> This is a **reverse-engineered baseline** in the product team's PRD shape, built from what shipped. It is a strawman for the product team, not a ratified spec. Each section is tagged `[FROM FRAME]` (the acceptance frame or the approved design), `[INFERRED]` (read off the built system) or `[UNKNOWN — product input needed]`. The Explorer's own PRD (`product-team/prd/tapestry-explorer.md`) holds the screens this builds into; the design guide's subsection "Firmware safety, and firmware's own items (A12.15)" holds the words and looks.

## 1. Product vision

`[FROM FRAME]` An instance's owner can change anything in their own graph, firmware included. The owner put it this way: "If Alice wants to edit Alice's firmware, then Alice needs the power to edit Alice's firmware." It follows the fourth invariant in `CLAUDE.md`: Neo4j is the definitive self, and an owner who can't change part of their own graph doesn't fully own it.

`[FROM FRAME]` A safety switch keeps firmware locked as before. It is on by default, and only the owner turns it off or on. The owner first met the lock while trying to rearrange the relationship type concept on david.tapestry.ninja.

`[INFERRED]` The product promise has three parts: the owner can change firmware; nothing undoes the change without saying so first; and the owner can take firmware's version back.

## 2. Personas

- **The instance's owner** `[FROM FRAME]`. The only one who flips the switch and the only one who restores. Reaches it through the Explorer's menu, or through an agent signed in as the owner.
- **An admin** `[FROM FRAME]`. Writes as the owner does while safety is off, and sees the switch's state, but can't flip it or restore.
- **An agent signed in as the owner or an admin** `[FROM FRAME]`. Uses the graph operations. Meets `load-bearing` refusals and passes `acceptBreaking` to go ahead. Reads `lifecycle firmware-edits` when signed in as the owner.
- **The instance itself** `[INFERRED]`. Its boot install keeps the owner's edits, and a call from the instance may flip the switch.
- `[UNKNOWN — product input needed]` Whether an admin should ever restore, and whether owners other than the first one (on hosted brains) want the switch on their own Explorer at all, or only through agents.

## 3. Scope (as-built)

`[FROM FRAME]` In scope, all shipped:
- **A reinstall says so first.** The older install route stops and lists the edits. Seed-firmware keeps them. The boot install runs seed-firmware alone and the instance starts.
- **The switch.** On by default, and on when `settings.json` can't be read. Only the owner flips it, and turning it on keeps every edit.
- **Firmware opens with safety off.** Its concepts, memberships, set links and nodes, through the graph operations and the Explorer.
- **The load-bearing few.** A change to what firmware's code looks up by name needs a confirm in the Explorer, or `acceptBreaking` from an agent.
- **Restore.** The owner restores firmware's version of a node they edited, one node at a time, on its own page. A moved membership gets "Move it back to {set}".

`[FROM FRAME]` Out of scope, by the owner's decisions:
- A banner or any "safety is off" notice (decision 7).
- Keeping a deleted firmware item deleted across installs (decision 6).
- A record of who flipped the switch, or when.
- Changing who may write.
- The older pages' own write routes (Concepts, Tapestries, Settings).
- Publishing the owner's firmware edits.

## 4. Domain model

`[INFERRED]` From the ADRs and the stored shapes:
- **Firmware safety:** a setting, `firmwareSafety: { on }` in `settings.json`, read fresh at every call. With no key it is on (`source: "default"`).
- **A firmware edit:** a change to one of firmware's nodes or relationships that a change entry records and that firmware's next install would change back. It is worked out when read, from the change entries crossed with seed-firmware's plan, and stored nowhere (principle 3).
- **The load-bearing few:** the concepts and relationship types firmware's own code looks up by name (`KERNEL`), and the two reference supersets. Each case says what stops working.
- **A restore:** a seed-firmware run that takes one node, and the memberships taken out of it, back to firmware's version.
- `[UNKNOWN — product input needed]` Whether "firmware" stays one thing. Loom's work on firmware 2.0 (A10.87, A10.53) may change what counts as firmware's own and what the code requires of it.

## 5. Design rules (as-built)

`[FROM FRAME]` The design guide's subsection "Firmware safety, and firmware's own items (A12.15)", decisions 50 to 58 and 72 to 76, words CH320 to CH358:
- **Safety on looks as before,** apart from the lock lines' words.
- **No page says safety is off,** apart from the switch itself.
- **Every control offers only what the write will take.**
- **A load-bearing change shows what stops working** before it goes.

`[INFERRED]` Read off the built Explorer:
- **The restore control stands in a word's title row** beside "Delete {name}…", in one group.
- **The restore card lists what comes back.**
- **A restore answered after the reader left** shows its toast where the reader is.

`[UNKNOWN — product input needed]` No rule says how an owner finds what they've edited. Each node's page shows its own restore, and nothing lists the edits across the graph, though the read `lifecycle firmware-edits` can.

## 6. Carry-forward & open questions

Promoted from the audit's § 6.
- **See it working.** Nobody has turned safety off on a deployed instance, or seen story 4's cards and restore live. The owner's first use, moving one of relationship type's elements between its sets and then restoring it, is the natural first check.
- **Agree with firmware 2.0.** The load-bearing list should match A10.87's list of what the code requires. A10.53 retires the older install, and its stop goes with it.
- **The gaps the switch made visible:**
  - a kernel concept's header that isn't on the installed-firmware list can be deleted;
  - the installed-firmware graph has no lock;
  - export can send an opened edit;
  - create-concept's note is outdated.
- **Restore's edges:**
  - a rename's sections kept beside stay renamed after a restore (the owner's call);
  - undoing a concept's rename takes a restore per node;
  - "Move it back"'s label doesn't hold the word's name.

## 7. What product must validate

- [ ] Is "one node at a time, on its own page" enough, or do owners want a list of every edit and a whole-concept restore? (story 4, open question 1)
- [ ] Should a restore also bring back the sections kept beside a renamed element? (row `2026-12-22-restore-leaves-rename-beside`)
- [ ] Should anyone see that safety is off, apart from the switch? Decision 7 says no. Does that hold once admins and agents write firmware?
- [ ] Should there be a record of who flipped the switch and when? (the design's approach 2, not picked)
- [ ] May an admin ever restore?
- [ ] "Move it back"'s accessible name (row `2026-12-22-move-back-label-not-in-name`)
