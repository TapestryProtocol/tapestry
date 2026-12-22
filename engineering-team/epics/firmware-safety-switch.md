# Epic: firmware-safety-switch

**Created:** 2026-12-19
**Status:** Done (2026-12-22, at the book's close; its folders stay outside `done/`, audit § 5)
**Loom:** A12.15 (https://loom.brainstorm.world/t/A12.15), from proposal P-223. Spec and breakdown: [`docs/loom/A12.15.md`](../../docs/loom/A12.15.md), merged in TapestryProtocol/tapestry#513.

## Goal

An instance's owner can change anything in their own graph, firmware included. A safety switch keeps firmware locked as it is today. It is on by default, and only the owner turns it off or on. While it is off, everyone who can write (the owner, the admins, and agents signed in as either) can change firmware's concepts, memberships, set links and nodes, through the graph operations and the Explorer.

The approved design is [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md).

## Why it matters

David couldn't rearrange the relationship type concept on david.tapestry.ninja, because every graph operation refuses changes to firmware. In his words: "If Alice wants to edit Alice's firmware, then Alice needs the power to edit Alice's firmware." This follows invariant 4 in CLAUDE.md: Neo4j is the definitive self, and an owner who can't change part of their own graph doesn't fully own it.

## Stories

1. `stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md` (Loom A12.15.a): the older reinstall stops for firmware edits, and the boot install keeps them.
2. `stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md` (Loom A12.15.b): the owner's safety switch, and the graph operations' firmware guards follow it.
3. `stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md` (Loom A12.15.c): the switch and firmware's controls in the Explorer, after a design addition.
4. `stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md` (Loom A12.15.d): the load-bearing confirm and "Restore firmware's version" in the Explorer.

## Key facts / guardrails

- **Safety on behaves exactly as today**, except that a firmware refusal adds one line about the switch. Safety counts as on when `settings.json` can't be read.
- **No reinstall undoes a firmware edit without saying so first.** This is invariant 4 and BIBLE §30. Story 1 lands before the switch for that reason.
- **The switch follows the publish switch's pattern**: publish-switch ADR 0001, a key in `settings.json` behind its own owner-only route.
- **Still guarded with safety off:**
  - changes to what `KERNEL` names, which need a confirm or an acceptance input;
  - `firmware-prunes`, until A10.53;
  - graph-rule items;
  - other authors' memberships and links;
  - protected concepts;
  - `made-elsewhere`, `reserved-key`, `firmware-slug` and `firmware-unlisted`.
- **No banner, and no "safety is off" notice in answers** (David's decision 7).
- **Don't improve the older installer beyond the stop.** A10.53 retires it.
- **The SBA pubkey is always resolved at runtime.**
