# Firmware safety switch: design

**Date:** 2026-12-19
**Status:** Approved by David on 2026-12-19
**From:** a design conversation with David on 2026-12-19, which started from a page for exploring a concept's elements and sets (see "The second project" at the end)

## Intent

An instance's owner can change anything in their own graph, firmware included.

Today the graph operations refuse every change to firmware's own concepts, memberships, set links and nodes on an ordinary instance. David hit this when he wanted to rearrange the relationship type concept on david.tapestry.ninja. His words: "If Alice wants to edit Alice's firmware, then Alice needs the power to edit Alice's firmware... who should decide whether Alice's instance is 'a firmware instance'? Answer: Alice should decide."

So the instance gets a safety switch. It is on by default, and while it is on, firmware is locked as it is today. The owner turns it off to change firmware, and turns it back on when they're done. In David's words, it is a "safety switch that prevents me from breaking things if I don't know what I'm doing."

This follows invariant 4 in CLAUDE.md, "neo4j is the definitive me": an owner who can't change part of their own graph doesn't fully own it. It reopens no earlier decision. ADR graph-operations-first-slice/0072 told agents how to work around firmware's own concepts in safe mode, and that advice still holds while the switch is on. ADR 0043 gives firmware one home for publishing releases, and that stays too. This switch is about what an owner may do to their own copy.

## What David decided

1. **A switch, on by default, that only the owner flips.** The owner turns it off and on. An admin can see its state but can't change it.
2. **While it is off, everyone who can write to the instance can change firmware.** That means the owner, the admins (such as Zeus on david.tapestry.ninja), and agents signed in as either of them.
3. **It stays off until the owner turns it back on.** It never turns itself back on.
4. **Its state lives in the instance's settings file, flipped by an owner-only control.** This is approach 1 below, the publish switch's pattern.
5. **Firmware too.** The point of the switch is that firmware concepts such as relationship type can be rearranged on the owner's own instance, not only on a firmware instance.
6. **A deleted firmware item comes back at the next firmware install, and the delete says so first.** David's reason: "it means less work and less hassle for this session. Long term we are going to deprecate the installer anyway, so let's not waste time optimizing the thing we're going to deprecate." Seed-firmware stays as it is: it puts back a firmware node it finds missing (`plan()` in `src/operations/catalog/lifecycle/_seed.js` answers `added`).
7. **No banner, and no notice in every agent answer, while safety is off.** David: "when the switch is off, I don't want to see a banner warning me 'the safety switch is off'. And I don't want the agent to tell me 'the safety switch is off' with every answer. So let's not waste time making the banner."

## Goals

- With safety off, every firmware guard in the graph operations lets the write through, for every caller who can write.
- With safety on, everything behaves exactly as it does today.
- Edits made with safety off survive the newer firmware installer (seed-firmware), and the older "Reinstall firmware" route can't silently undo them. Deletions are the exception: a deleted firmware item comes back at the next install, and the delete says so before it runs (decision 6).
- Breaking changes still get a second look, even with safety off: changes to the few firmware things the code looks up by name.
- There is a way back: firmware's version of an edited node can be restored.

## Non-goals

- Changing who may write to the instance. The switch widens what writers may change, not who the writers are.
- A record of who flipped the switch, or when. That was approach 2, which David didn't pick.
- Publishing an owner's firmware edits, or sending them to other instances. They stay local, like any local edit.
- The older pages outside the Explorer (Concepts, Tapestries, the Settings pages) and their own write routes. The switch governs the graph operations, and so the Explorer and agents.
- Rearranging other authors' memberships (see "Untouched").

## Anti-goals: it fails if

- Turning safety back on undoes edits, or a reinstall undoes them without saying so first. Invariant 4 forbids a reinstall destroying locally authored state. (A deletion coming back is said up front, at the delete.)
- An admin or an agent can turn safety off.
- Safety on behaves differently from today in any way.

## Constraints

- **CLAUDE.md invariant 4 and BIBLE §30.** No firmware reinstall may destroy locally authored graph state.
- **The publish switch is the pattern.** ADR `engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md` keeps the owner's choice in `settings.json`, behind its own owner-only route. `src/api/publish-policy/index.js` reads it fresh on every request and fails closed when the file can't be read.
- **Seed-firmware already keeps local edits.** ADR graph-operations-first-slice/0037, Decision 8 and Amendment 3: an edited firmware node is `kept`. A firmware relationship removed since the last install stays out, and is listed in `installedFirmware.keptRelationships`; a later install never takes it out. `take` and `takeAll` bring kept nodes and relationships back in line with firmware.
- **The older installer doesn't keep them.** `POST /api/firmware/install` (`src/api/firmware/installRoute.js`) runs the old two-pass install in `src/firmware/install.js` first, and only then seed-firmware. The old install MERGEs firmware's relationships from the manifest (`install.js:535`, `:628`), so it would put back a membership the owner moved. A10.53 ("Make lifecycle seed-firmware the install") retires that path but is still open.
- **Graph-rule items always follow the rulebook.** Seed-firmware puts back any edit to them (ADR 0041). The switch leaves this alone.
- **House rules.** The SBA pubkey is resolved at runtime, never hardcoded. No new lint or typecheck tooling.

## Approaches considered

1. **The settings file, flipped from an owner-only control (chosen).** It copies publish-switch ADR 0001: a key in `settings.json`, its own owner-only route, read fresh on every write, treated as on when the file can't be read. It's the least work and reuses a proven pattern. Its cost: nothing records who flipped it or when, and agents learn its state from answers and status, not from a history.
2. **The same storage, flipped through a new owner-only graph operation that writes a change entry for each flip.** It gives the same behaviour plus a record of every flip. It's a little more work. Not picked.
3. **A node in the graph.** It would travel with graph backups, so restoring a backup, even onto another instance, would quietly carry "safety off" along. It's also a new kind of node, which the graph rules would have to place in some concept. Rejected.

## The design

### 1. The switch's state

- One key in `settings.json`, written only by the switch's own route. The publish switch's ADR 0001 rejected letting the general settings routes write such a key, and this follows suit: `PUT /api/settings` and `DELETE /api/settings/*` refuse any patch that touches it, from anyone. Naming the key (for example `firmwareSafety: { off: true }`) is the builder's call.
- **Read in one place**, a small module beside `src/api/publish-policy/index.js`, by every guard on every write. A write never caches it, so a flip reaches the next write with no restart.
- **Fails safe.** If `settings.json` exists but can't be read, can't be parsed, or doesn't hold an object, safety counts as on. If the key is absent, safety is on.
- There is no operator override in the environment or `brainstorm.conf`. The owner decides, nobody else.

### 2. Flipping it

- A new route pair, following the publish switch: `GET /api/firmware-safety` for anyone signed in as owner or admin, and `PUT /api/firmware-safety` at `OWNER_ONLY_ACTION` in `src/middleware/routeAccess.js`. As with the publish switch, a direct-local caller passes the owner-only tier.
- **In the Explorer**, the switch sits in the account menu. The owner sees a switch. An admin sees its state, disabled, with a line that only the owner can change it, the house pattern from the open sign-up switch in `AccountSettings.jsx`.
- Turning safety off asks once for confirmation, saying what it opens up and to whom (everyone who can write). Turning it on needs no confirmation.

### 3. What safety off lets through

Every refusal that exists only to protect firmware's own nodes and relationships lets the write through when safety is off, for owner and admin callers alike. From the code on staging at `cac7dbb7f`:

| Refusal | Where | What it protects |
|---|---|---|
| `firmware-concept` | `_properties.js` (the shared first step of every property write), `_concepts.js`, update-concept, delete-concept, the three sharing writes | a firmware concept's schema, properties, names and existence |
| `firmware-membership` | `_memberships.js` (move-element, remove-from-concept), list-element-moves | an element's membership that firmware made |
| `firmware-link` | unlink-set | a set link that firmware made |
| `firmware-node` | delete-node, update-node, `_setTarget.js`, describe-section, list-set-links | firmware's own nodes, its set-link nodes included (A10.80) |

`firmware-prunes` (link-set) is not on the list. It isn't a "firmware made this" lock. It stops a link that would make the old installer's prune pass (`src/firmware/install.js`, step 1e) take out every element directly in a firmware superset on the next reinstall, the owner's own elements included, which invariant 4 forbids. It stays on, with safety on or off, until A10.53 retires the old installer (see "Untouched"). *(Builder check, question 4; our call.)*

The read operations that report what a write would allow (`list-element-moves`, `list-set-links`, describe-section) answer to match the switch, so the Explorer offers exactly the moves the write will take.

The builder confirms this list against the code at build time. Any other refusal whose only reason is "firmware made this" goes in it too; one that guards something else stays.

### 4. The load-bearing few

Even with safety off, a change to something the code looks up by name gets a second look. `KERNEL` in `src/lib/installedFirmware.js` names these things today:

- the 17 concept slugs: `word`, `relationship`, `graph`, `set`, `concept-header`, `property`, `superset`, `primary-property`, `core-nodes-graph`, `concept-graph`, `validation-tool`, `relationship-type`, `property-tree-graph`, `json-schema`, `properties-set`, `graph-rule` and `tapestry`;
- the 14 relationship types, by their `slug`, `alias` and `category`.

A change is load-bearing when it would delete one of those concepts, change its slug, or delete one of those relationship-type elements or change its `slug`, `alias` or `category`.

- **In the Explorer:** a confirm card, in the house style of "Confirm before a destructive change", saying in plain words what would stop working, before the write is sent.
- **For an agent:** the operation refuses with its own code (for example `load-bearing`), naming what would break. It goes ahead only when the call passes an explicit acceptance input (for example `acceptBreaking: true`).

Moving relationship type's elements between its sets is not load-bearing. The code reads a relationship type's `slug`, `alias` and `category` from the element itself, never its sets, so a move like that needs no confirmation.

### 5. Where its state shows

No banner, and no notice in agents' answers (decision 7). The state shows in two places only:

- **The switch itself,** in the Explorer's account menu, which reads on or off.
- **A firmware refusal while safety is on.** Its words add that only the owner can open firmware, by turning safety off. So an agent that tries a firmware write learns why it was refused and what would allow it, and no answer carries anything extra while safety is off. The `GET` route answers for anyone who asks.

### 6. The Explorer's firmware controls

Today the Explorer hides or replaces controls on firmware's own rows and gives a reason instead: `src/lib/explorerChange.js` (CH71, CH148, CH162, CH242, CH251 and CH252, and the `firmware === true` branches), plus the firmware branches in `ui/src/pages/explorer/` (`SetWhere.jsx`, `PropertiesTable.jsx`, `WordConcepts.jsx`, `EditWordFields.jsx`, `NewElementForm.jsx`, `WordPage.jsx`, `useDescriptionOffer.js`, `TemporaryFileControls.jsx`).

- **With safety off,** firmware's rows get the same controls as the instance's own, and the write goes through.
- **With safety on,** each firmware lock says, in one line, that firmware's own items change only with safety off. For the owner, that line links to the switch.

### 7. Reinstalling

- **Seed-firmware** needs no change. It already keeps edited firmware nodes and removed relationships.
- **Deleting a firmware item** (delete-node, delete-set, delete-concept with safety off) goes through, and the next firmware install puts the item back (decision 6). The Explorer's delete confirm says so in one line before the delete runs. An agent's answer to a firmware delete says it in its words too. Deletions don't count as edits for the stop below, since everyone was told up front that they come back.
- **What counts as a firmware edit.** An edit counts when someone made it, through the graph operations or the Explorer, to a firmware node or relationship. Seed-firmware's `kept` isn't enough on its own. It also covers differences the old installer made with nobody editing anything: ADR 0089 records 7 kept nodes, then 48, on an untouched instance, and review 110 records 356 kept relationships on a fixture. If `kept` alone counted, the stop below would fire on almost every instance the old installer made, safety on or off, and "Restore firmware's version" would show on nodes nobody touched. The change history, which records every change made through the graph operations, is the natural source. The mechanism is the builder's call. *(Builder check, question 2; our call.)*
- **The older "Reinstall firmware" route** (`POST /api/firmware/install`, the Settings → Firmware page's button) stops before writing anything when the graph holds firmware edits as counted above. It answers with the list of what a reinstall would undo, and doesn't run unless the owner passes an explicit "undo my firmware edits" input. Whether safety is on or off doesn't matter. When A10.53 makes seed-firmware the install, this stop goes with the old path.
- **The boot install** (`tools/firmware-on-boot.sh`, which calls the same route whenever its marker doesn't name the active firmware version, and which the launcher turns on for every brain, david.tapestry.ninja included) never blocks a start. When the graph holds firmware edits, it runs seed-firmware alone, which keeps them, writes its marker so that `GET /api/ready` answers, and logs that the old installer was skipped to keep the owner's edits. The cost: firmware parts that are new in that version come in through seed-firmware, unsigned, until A10.53 adds signing to it. The builder confirms in the ADR that nothing an instance needs at start depends on those letters. Running `node src/firmware/install.js` by hand stays the operator's own act, untouched. *(Builder check, question 3; our call.)*
- Edits made with safety off are recorded the way seed-firmware already records local edits.

### 8. The way back

- A firmware node edited on this instance shows "Restore firmware's version" in the Explorer, using seed-firmware's `take` for that one node. Seed-firmware is owner-only, so restore is owner-only, and it's available whether safety is on or off: restoring only brings a node back in line with firmware.
- A deleted firmware item comes back the next time seed-firmware runs (decision 6). So the owner's way back from a deletion is to run it.
- A moved or removed firmware membership has no single restore today. `take` names nodes only, and `takeAll` brings back every kept node and relationship at once. The builder decides whether the first version adds a per-relationship `take`, or offers only `takeAll` behind a confirm that lists everything it brings back (see "Left to the builder").

### 9. Turning safety back on

The locks return at once, for every caller. Every edit made while safety was off stays exactly as it is. A firmware item edited while off reads as locked in its edited state, with "Restore firmware's version" available to the owner.

## Untouched

These stay exactly as they are, with safety on or off:

- **Other authors' memberships and links** (`author-claim`, `peer-link`). They're the other author's statements, and the next import of their lists would put them back.
- **The owner's protected concepts** (A10.75): an agent still needs to cite the owner's ruling to write into one.
- **Graph-rule items** (ADR 0041). Seed-firmware always brings them back in line with the rulebook. They share the `firmware-node` and `firmware-membership` codes with other firmware nodes, so the guards keep refusing for graph-rule items while letting other firmware through.
- **`firmware-prunes`**, until A10.53 retires the old installer whose prune pass it protects the owner's elements from (section 3).
- **Refusals that aren't firmware locks:** `made-elsewhere` (nodes another operation makes), `reserved-key`, `firmware-slug` (a ref naming a firmware slug must name it alone), and `firmware-unlisted` (firmware can't be told from the instance's own until the list exists).

## Left to the builder

- The settings key's name, the module's name, and the names of the load-bearing refusal and its acceptance input.
- Whether the old reinstall route's stop reads seed-firmware's plan directly (`readState` and `plan` in `src/operations/catalog/lifecycle/_seed.js`) or through a new dry-run input on seed-firmware.
- A membership's way back: a per-relationship `take`, or `takeAll` behind a confirm.
- Whether `KERNEL` is the whole load-bearing list, or the code requires more of firmware by name than it holds. A10.87's step 6 lists what the code requires of firmware; when it lands, the two should agree.
- The exact words. They belong in the Explorer's words file, through a design addition (below).

## How it goes through the project

1. **A Loom proposal** for the switch, from this conversation, for David to accept. It's roadmap-sized, and no task or open proposal covers it.
2. **A design addition to the Explorer's guides** (product team): the account-menu switch, the confirm on turning it off, the locked-row line, the load-bearing confirm, and "Restore firmware's version". Its strings go in `product-team/guides/tapestry-explorer-design-words.md`, as the change stories' strings do.
3. **Engineering:** a story, an ADR (its options are the three approaches above, with David's pick), failing tests, the code, and a review. It's likely an epic of two or three stories: the switch and the operations' guards; the Explorer's controls and restore; the older reinstall route's stop.

## The second project: a page for a concept's elements and sets

This switch came out of a design conversation about a page for one concept that shows its elements inside their sets, as a picture, and lets the owner rearrange them by dragging. David wants it for rearranging as well as looking, firmware concepts included. That page is its own design, done after this one. It builds on the switch: with safety on, firmware's elements show as locked; with safety off, they can be dragged like any other.
