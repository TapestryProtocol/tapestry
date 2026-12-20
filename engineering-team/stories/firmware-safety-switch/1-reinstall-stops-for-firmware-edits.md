# Story 1: The older reinstall stops for firmware edits, and the boot install keeps them

**Status:** Approved
**Created:** 2026-12-19
**Type:** Feature

**Epic:** `firmware-safety-switch` (#1), `engineering-team/epics/firmware-safety-switch.md`
**Book:** `engineering-team/audits/firmware-safety-switch/book.md` (acceptance frame)
**Loom:** A12.15.a (https://loom.brainstorm.world/t/A12.15.a), the first of epic A12.15's four stories ([`docs/loom/A12.15.md`](../../../docs/loom/A12.15.md)).

## Background

Epic A12.15 lets an instance's owner change firmware on their own instance. The owner turns a safety switch off, and then everyone who can write may change firmware's concepts, memberships, set links and nodes. The switch itself is story 2. This story comes first, so that from the moment story 2 lets anyone change firmware, no reinstall can undo those changes without saying so first. That is the design's first anti-goal, and invariant 4 in CLAUDE.md: no firmware reinstall may destroy locally authored graph state.

Firmware reaches an instance two ways:

- **Seed-firmware already keeps an owner's changes** (`lifecycle seed-firmware`; ADR graph-operations-first-slice/0037, Decision 8 and Amendment 3). It leaves an edited firmware node as it is and reports it `kept`. It also leaves out a firmware relationship removed since the last install. Its `take` and `takeAll` bring kept nodes and relationships back in line with firmware when the owner asks.
- **The older "Reinstall firmware" route doesn't keep them** (`POST /api/firmware/install`). It runs the older two-pass install first, and seed-firmware only after it. The older install writes firmware's nodes and relationships from its files, so it would put back a membership the owner moved. Three things call this route:
  - the Settings → Firmware page's "Reinstall Firmware" button;
  - the Dashboard's first "Install firmware" step;
  - the boot install (`tools/firmware-on-boot.sh`), which runs at a start whenever its marker doesn't name the active firmware version, on every brain, david.tapestry.ninja included.

So today, once firmware can be edited, the next reinstall, or the next start after a firmware version change, would quietly undo the owner's work.

Some differences between the graph and firmware's files are nobody's edit. ADR 0089 records seed-firmware keeping 7 nodes, then 48, on an instance nobody had touched, and review 110 records 356 kept relationships on a fixture. Those differences came from the older installer itself. A stop that counted them would fire on almost every instance the older installer made. So this story stops only for changes someone made.

The approved design is [`docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`](../../../docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md), §7 "Reinstalling" and David's decision 6.

## User-facing description

As an instance's owner who has changed some of firmware on my instance, I want the older reinstall to stop and tell me what it would undo, instead of undoing it silently. I want my instance to keep my changes when it starts after a firmware update. I'd rather lose nothing by surprise. And if I really do want firmware's version back everywhere, I can still ask for it explicitly.

## What counts as a firmware edit

A firmware edit is a change made through the graph operations, by the owner, an admin, an agent signed in as either, or the instance itself. It is a change to a node or relationship the installed-firmware list names, and the node or relationship still differs from firmware's version. That covers:

- a change to a firmware node's name, its JSON, its tags, or its concept's properties or schema;
- a firmware membership or set link taken out, or moved somewhere else.

These are not firmware edits:

- **Deleting a firmware item** (a node, a set or a concept, with the relationships that go with it). The next install puts it back, and the delete says so before it runs (decision 6).
- **Seed-firmware's own writes, and the lifecycle migrations'.**
- **Differences the older installer left with nobody editing anything.**
- **An edit since brought back in line with firmware** (seed-firmware's `take` or `takeAll`).
- **The instance's own nodes and relationships placed under firmware's.** For example, a new element the owner put in a firmware set.

Until story 2 lands, no graph operation can change firmware. So this story's tests stand in the change records an edit would leave.

## Acceptance criteria

- [ ] **AC-1. The stop.** Given a graph that holds at least one firmware edit, when the owner or a local caller asks `POST /api/firmware/install` for a run that writes, then the route writes nothing at all: no node, relationship, installed-firmware list or change entry. Its answer says the reinstall stopped because the graph holds firmware edits someone made. It says how to go ahead: pass the undo input, or bring the edits back in line with firmware first through seed-firmware.
- [ ] **AC-2. The list.** The stop's answer lists each firmware edit. Each item names the node (its name and tapestryKey) or the relationship (its two ends and its type), and says what a reinstall would put back. It also says when the item was last changed and by whom: the owner, an admin, or the instance itself. When there are many, the answer gives how many, and the first of them in a fixed order.
- [ ] **AC-3. Undoing on purpose.** Given the same graph, when the call passes the explicit undo input, then the reinstall runs as it does today.
- [ ] **AC-4. No edits, no change.** Given a graph with no firmware edits, a reinstall runs and answers exactly as it does today. That holds for:
  - (a) a fresh instance;
  - (b) an instance where seed-firmware keeps nodes and relationships nobody changed;
  - (c) an instance whose only changes to firmware are the kinds listed under "These are not firmware edits".
- [ ] **AC-5. A dry run.** A dry run writes nothing, as today. On a graph with firmware edits, its answer also lists the edits a real run would undo.
- [ ] **AC-6. The Settings → Firmware page.** Given a graph with firmware edits, when the owner presses "Reinstall Firmware" and confirms, then the page shows the stop's words and its list where the success panel would be, and nothing is reinstalled. The page offers no undo control of its own.
- [ ] **AC-7. The boot install keeps the edits.** Given an instance starting with the boot install on, whose marker doesn't name the active firmware version, and whose graph holds firmware edits:
  - the boot install runs seed-firmware alone, which keeps the edits;
  - it writes its marker, so the instance answers ready;
  - it logs one line saying it skipped the older install to keep the owner's firmware edits;
  - it runs its migrations after, as today;
  - the start never waits on the owner.

  On a graph with no firmware edits, the boot install behaves exactly as today.
- [ ] **AC-8. Untouched.** Running the older install by hand (`node src/firmware/install.js`) behaves as today. So does the route while local trust is off: it still refuses before anything else.

## Concepts touched

Named in plain language. The Architect resolves handles at runtime, with the SBA pubkey never hardcoded.

- **The installed-firmware list**: the installed-firmware graph, an element of the graph concept at `39999:<SBA pubkey>:installed-firmware`, which names firmware's own nodes and relationships. It tells firmware's own apart from the instance's own.
- **Firmware's own concepts, their sets, memberships, set links and elements**: what an edit changes.
- **The change entries** (`GraphChange` nodes, `src/operations/changes.js`): the graph operations' record of every write, with who made it and when. They aren't concepts.

## Out of scope

- **The safety switch, and unlocking any graph operation for firmware.** That is story 2 (A12.15.b). Until then the stop has nothing real to find.
- **The Explorer**, including "Restore firmware's version" (stories 3 and 4).
- **An undo button on the Settings → Firmware page.** An owner who wants firmware's version back can bring edits in line through seed-firmware, or pass the undo input to the route.
- **Changing seed-firmware**, which already keeps edits.
- **Keeping a deleted firmware item deleted across installs** (decision 6).
- **Signing what seed-firmware writes.** With edits present, firmware parts new in a version come in unsigned through seed-firmware until A10.53 adds signing.
- **Retiring the older install path.** That is A10.53. When it lands, this stop goes with the older path.
- **The older pages' other write routes.**

## Open questions

Decided by David at this story's gate on 2026-12-19, as drafted:

1. AC-5: a dry run lists the edits a real run would undo, rather than ignoring them.
2. AC-6: the Settings → Firmware page shows the stop and offers no undo control.
3. AC-2: each listed edit says when it was last changed and by whom.

Left to the Architect, not product questions (the design leaves them to the builder):

- How firmware edits are read: crossing seed-firmware's plan with the change entries is one way. Whether the stop reads seed-firmware's plan directly or through a dry run.
- Whether update-node's writes to the instance's own section beside a firmware element count as an edit. They do only if the older install would undo them.
- How the boot install learns of the stop. The ADR must confirm that nothing an instance needs at start depends on the letters only the older install signs.
- The stop's status code, refusal code, undo input name, and the list's bound.

## Deviations

- **Story 73's local-trust suite needed the no-edits stand-in too.** The test plan gave it only to `test/helpers/firmwareInstallListChild.js`. `test/helpers/firmwareInstallRouteChild.js` stands in a driver with no graph, and `test/operations/firmware-install-refuses-without-local-trust.test.js` calls the route in its own process too. So once the route read edits it refused (500 `edits-unreadable`), or logged as the config reader looked up keys, and FR6 and FR7 there failed. Both now stand in `_edits.js` with one that answers no edits, so each case is again a graph with nothing edited. No assertion changed.
- **No UI rebuild.** The ADR said to rebuild `public/kg/assets`, but that folder is an old bundle. The Dockerfile builds `ui/` into `dist/` (gitignored) on every deploy. The page test's JSX transform parses the changed page.
- **The page says "and N more not shown",** not "and N more". In the page's text the line runs into the panel's dismiss button, and the fuller words read better.
- **The stop panel has a dismiss button,** as the error panel beside it has. It is not an undo control.
- **`keepFirmwareEdits` with seed-firmware refused** answers `list-not-written`, as the ADR says, but in its own words: firmware wasn't installed, since the older install didn't run. It carries `edits` where today's answer carries `install`.
- **`src/api/openapi.yaml` documents the two inputs and the new answers** (400, 409 `firmware-edited`, 500 `edits-unreadable`, 200 skipped). The ADR's docs list named only BIBLE. The OpenAPI suites pass.
- **`_edits.js` is a sixth file that may read the firmware's files** (ADR 0001 Amendment 1, David's ruling). It builds seed-firmware's plan from the firmware folder, as `seed-firmware.js` does. ADR graph-operations-first-slice/0120's list held five, so FL1 failed, naming it. `LISTED` in `test/operations/firmware-files-readers.test.js` now holds six. `docs/STACK.md` and BIBLE §7 say "Six files" and name it, and `test/operations/firmware-reading-docs.test.js`'s DR7 and DR8 follow.

## Linked artifacts

- ADR: `engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md`
- Test plan: `engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.test-plan.md`
- Review: `engineering-team/reviews/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md`
