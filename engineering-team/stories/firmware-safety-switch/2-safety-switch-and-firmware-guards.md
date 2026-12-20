# Story 2: The owner's safety switch, and the graph operations' firmware guards follow it

**Status:** Done
**Created:** 2026-12-20
**Type:** Feature

**Epic:** `firmware-safety-switch` (#2), `engineering-team/epics/firmware-safety-switch.md`
**Book:** `engineering-team/audits/firmware-safety-switch/book.md` (acceptance frame)
**Loom:** A12.15.b (https://loom.brainstorm.world/t/A12.15.b), the second of epic A12.15's four stories ([`docs/loom/A12.15.md`](../../../docs/loom/A12.15.md)).

## Background

Today every graph operation refuses to change firmware's own concepts, the memberships and set links the firmware install made, and firmware's own nodes. So an instance's owner can't rearrange a firmware concept such as relationship type on their own instance. David hit this on david.tapestry.ninja. In his words: "If Alice wants to edit Alice's firmware, then Alice needs the power to edit Alice's firmware."

Four refusals do the locking:

- `firmware-concept`, for a firmware concept's properties, schema, names, sharing and existence;
- `firmware-membership`, for a membership firmware made;
- `firmware-link`, for a set link firmware made;
- `firmware-node`, for firmware's own nodes.

Three reads predict them, so that the Explorer offers only what a write will take: list-element-moves, list-set-links and describe-section.

This story adds the safety switch David chose in the design (decisions 1 to 4). It is on by default, and while it is on, firmware stays locked as it is today. Only the owner turns it off, and it stays off until the owner turns it back on. While it is off, everyone who can write may change firmware: the owner, the admins, and agents signed in as either. It follows the publish switch's pattern: the owner's choice is kept in the instance's settings file, behind a route of its own (publish-switch ADR 0001).

Even with safety off, a few changes would break what firmware's own code looks up by name. Those still need a second look (design §4).

Story 1 landed first, so a firmware edit made through this story's opened locks can't be undone by a reinstall without saying so. The older reinstall stops and lists the edits, and the boot install keeps them.

The approved design is [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md), §1 to §5 and §9.

## User-facing description

As an instance's owner, I want a safety switch that keeps firmware locked until I turn it off. Then I, my admins and our agents can rearrange firmware concepts such as relationship type on my own instance, and I turn it back on when we're done. I want a plain refusal, rather than a silent break, when a change would stop what the code relies on, unless the caller says they accept that. And I want nobody but me to be able to open firmware.

## Acceptance criteria

- [ ] **AC-1. Safety is on by default, and when in doubt.** Given an instance whose settings hold no safety choice, or whose settings file exists but can't be read, can't be parsed or doesn't hold an object, then every graph operation answers exactly as it does on staging today, with one exception. Each of the four firmware refusals adds one line: only the owner can open firmware's own items, by turning safety off. The three reads answer as today.
- [ ] **AC-2. Reading the switch.** `GET /api/firmware-safety` answers whether safety is on, for the owner, an admin and a call from the instance itself. Anyone else is refused.
- [ ] **AC-3. Flipping the switch.** `PUT /api/firmware-safety` turns safety off or on:
  - it works for the owner, and for a call from the instance itself;
  - an admin's call is refused, and changes nothing;
  - the change reaches the very next graph operation, with no restart;
  - safety stays off across restarts until the owner turns it back on, and nothing turns it on by itself.
- [ ] **AC-4. Nothing else writes the choice.** `PUT /api/settings` and `DELETE /api/settings/*` refuse any change that touches the safety choice, from anyone, the owner included, and change nothing.
- [ ] **AC-5. Safety off opens the four locks.** Given safety off, the owner, an admin and a call from the instance itself can each make a write that today stops at one of the four refusals only because firmware made the item:
  - a firmware concept's property writes, update-concept, delete-concept and the three sharing writes;
  - moving a firmware membership, or taking it out (move-element, remove-from-concept);
  - unlinking a firmware set link (unlink-set);
  - updating or deleting a firmware node, a firmware set included (update-node, delete-node, delete-set).

  Each write keeps its change entry, as any write does. So story 1's stop counts it as a firmware edit. Any other refusal whose only reason is that firmware made the item opens too. The Architect lists those.
- [ ] **AC-6. The reads match.** Given safety off, list-element-moves, list-set-links and describe-section report a firmware item as the write will treat it. So a move, unlink or delete they offer goes through, and one they don't offer is refused. Given safety on, they answer as today.
- [ ] **AC-7. Still guarded with safety off.** These answer exactly as today, with safety on or off:
  - graph-rule items, which share the `firmware-node` and `firmware-membership` codes;
  - other authors' memberships and links (`author-claim`, `peer-link`);
  - the owner's protected concepts (`protected-concept`);
  - `firmware-prunes`;
  - `made-elsewhere`, `reserved-key`, `firmware-slug` and `firmware-unlisted`.
- [ ] **AC-8. The load-bearing few.** Given safety off, these writes are refused with their own code, and write nothing:
  - deleting one of the 17 concepts firmware's code looks up by name, or changing its slug;
  - deleting one of its 14 relationship types, or changing one's slug, alias or category.

  The refusal names what would stop working. The same write goes through when the call passes an explicit acceptance input. Moving a relationship type between relationship type's sets needs no acceptance. With safety on, these writes are refused as today.
- [ ] **AC-9. What answers say.** Given safety off, a firmware delete (delete-node, delete-set or delete-concept) answers that the next firmware install puts the item back. No other answer changes, with safety on or off. No answer anywhere says that safety is off (decision 7).
- [ ] **AC-10. Turning safety back on keeps every edit.** When the owner turns safety on, the four locks return at the next write, for every caller. Everything changed while safety was off stays exactly as it is. A firmware item edited then is refused as locked, in its edited state.
- [ ] **AC-11. The docs say what the switch changes.** The operations catalog, the API reference and the agents' docs say what the switch is, who flips it, what it opens, and what stays guarded.

## Concepts touched

Named in plain language. The Architect resolves handles at runtime, with the SBA pubkey never hardcoded.

- **Firmware's own concepts, their sets, memberships, set links and nodes**: what safety off opens. Relationship type is the first the owner wants to rearrange.
- **The 17 concepts and 14 relationship types firmware's code looks up by name**: the load-bearing few. Today they are what the kernel list names in the installed-firmware code.
- **The installed-firmware list**, at `39999:<SBA pubkey>:installed-firmware`: how the operations tell firmware's own items from the instance's own.
- **Graph-rule items**: still guarded.
- **The instance's settings file**: where the owner's choice is kept. It isn't a concept.

## Out of scope

- **The Explorer's switch and its firmware controls**, including the lock line on firmware rows and the words for them. That is story 3 (A12.15.c), after a design addition. Until then the owner flips the switch through its route.
- **The Explorer's load-bearing confirm, and "Restore firmware's version"** (story 4, A12.15.d).
- **Who may write.** The switch widens what the owner, the admins and their agents may change, not who they are.
- **A record of who flipped the switch, or when** (the design's approach 2, not picked).
- **A banner, or any "safety is off" notice** (decision 7).
- **Keeping a deleted firmware item deleted across installs** (decision 6).
- **Retiring `firmware-prunes`**, which waits for A10.53 to retire the older installer.
- **The older pages' own write routes** (Concepts, Tapestries, the Settings pages), which keep their own guards.
- **Publishing the owner's firmware edits, or sending them to other instances.**

## Open questions

Decided by David at this story's gate on 2026-12-20, as drafted, taking the recommended answer in each case.

1. **Who can flip the switch.** The design's anti-goals say it fails if "an admin or an agent can turn safety off". The spec, following the publish switch, lets the owner flip it when signed in as the owner, or through a call from the instance itself. Nothing can tell an agent signed in with the owner's own key, or running on the instance, from the owner. And either one could change the settings file directly anyway.
   - *Recommended:* as the spec says, the owner's sign-in or the instance itself. The anti-goal is read as "an admin, or an agent signed in as an admin". On david.tapestry.ninja, an agent signed in as Zeus is refused.
2. **Who can read the switch.** Design §2 gives the read to the owner and admins, but §5 says it "answers for anyone who asks". The publish switch's own read is public.
   - *Recommended:* the owner, admins and the instance itself (AC-2). Everyone who acts on the switch can read it. A refused firmware write already tells its caller how firmware opens.

Left to the Architect, not product questions (the design leaves them to the builder):

- The settings key's name, the module's name, the load-bearing refusal's code and its acceptance input's name.
- Whether the kernel list is the whole load-bearing list. That means checking it against everything the code requires of firmware by name, including the two reference supersets the list also names, and against A10.87's step 6 if it has landed.
- The full list of refusals AC-5 opens, confirmed against the code.
- Whether any Explorer control already follows the three reads, and so opens with safety off before story 3. If one does, it must offer only what the write takes.
- The refusals' exact words, and where the added line sits.

## Deviations

- **A firmware delete's note is on a real delete only.** delete-node, delete-set and delete-concept add "the next firmware install puts it back" when they delete; a dry run deletes nothing, so its answer is as before.
- **An opened rename renames the sections kept beside too.** With safety off, renaming firmware's element changes the name and slug in its json tag's JSON and in the instance's sections kept beside it, each where it is. Neither moves.
- **An opened write that changes the node itself is reported as one.** With safety off, a rename of firmware's element or a change to a section only its json tag holds sets `letterOutOfDate` when the node has a letter, and drops the "kept beside" note, as for one of the instance's own nodes. A change beside it alone answers as before.
- **describe-section, opened, with JSON it can't read** answers `rename` `unreadable-json`, as for one of the instance's own nodes, where a node kept beside answered its kind's code.
- **create-concept's note on a firmware concept is unchanged.** It still says writes to its properties and schema are refused, with safety off too: an answer may not mention safety (L9d), and the ADR doesn't name it.

## Linked artifacts

- ADR: `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md`
- Test plan: `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.test-plan.md`
- Review: `engineering-team/reviews/firmware-safety-switch/2-safety-switch-and-firmware-guards.md`
