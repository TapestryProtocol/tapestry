# Story 1: The property operations accept *word*, and the Tapestry LMDB keeps up

**Status:** Done
**Created:** 2026-12-22
**Type:** Feature

**Epic:** `word-property-nodes` (#1), `engineering-team/epics/word-property-nodes.md`
**Book:** `engineering-team/audits/word-property-nodes/book.md` (acceptance frame)
**Loom:** none. The nearest is A10.20.c, a proposal nobody owns, which would have every element write keep a node's Tapestry JSON up to date.
**Builds on:** `graph-operations-first-slice` #18, the property operations (its ADR 0018 lets them write only a JSON Schema with one top-level section), and `tapestry-explorer-change` #20, after which three element operations bring the Tapestry LMDB up to date.

## Background

Every word is judged by the JSON Schema of the concept *word*, so what is wrong with *word* holds back every word on the Explorer's Node reduction tab. Two things are wrong with it on david.tapestry.ninja and on staging:

- Six fields of its JSON Schema have no property node: `slug`, `name`, `title`, `description`, `wordTypes` and `coreMemberOf`.
- Its JSON Schema fails one of its own three JSON Schemas, because it has no `definitions`.

The operation `graph set-schema` makes both right for other concepts: it makes a property node for each field, and fills in `definitions`. For *word* it can't, for two reasons:

1. **It refuses *word*.** *word*'s JSON Schema has two top-level sections, `word` and `graphContext`. The property operations take only a JSON Schema with one, the concept's own.
2. **The Tapestry LMDB is left behind.** After a property operation writes, the Tapestry LMDB still holds the old JSON of the nodes it changed, and nothing for the ones it made. The Node reduction tab reads only the Tapestry LMDB, so it would go on showing the old result.

`graphContext` is in *word*'s JSON Schema on purpose (ADR `graph-operations-first-slice/0020a`), so it stays.

### What the fix would do, simulated on 2026-12-22

The tab's own checks were run on the owner's Mac, reading from each instance, with the six property nodes and `definitions` added to what was read. Nothing was written.

| Instance | Result |
|---|---|
| Both | *word*'s two failing rows pass |
| staging.brainstorm.world | "wot.grapevine.network" goes from 3 of 17 checks not passing to none |
| david.tapestry.ninja | One word from each of 33 concepts: the 32 under *word* each have three fewer failing checks, and four of them have none left |

## User-facing description

As the owner of an instance, I want the property operations to work on *word* as they do on my other concepts, and the Node reduction tab to show the result at once, so that I can give *word* its property nodes and it stops holding back every other word.

## Acceptance criteria

- [ ] **AC1. One write puts *word* right.** Given an instance whose *word* is as firmware installs it, with firmware safety off, when `graph set-schema` is given *word*'s own JSON Schema, then:
  - each of the six fields has a property node directly under *word*'s primary property;
  - the JSON Schema has `definitions`;
  - on the Node reduction tab, for *word*'s JSON Schema, "It fits its own JSON Schemas" and "Its property tree and it match" both pass, with no other step;
  - the answer names no word that stopped fitting.

  Giving it the same JSON Schema again changes nothing.

- [ ] **AC2. *word* then works like any other concept.** `graph describe-concept` no longer reports that its JSON Schema can't be read into fields. `graph list-properties` shows each of the six fields with its property node. A field can be added to *word*, changed and removed, under the same rules as in any other concept.

- [ ] **AC3. `graphContext` can't be lost.** After any property operation on *word*, `graphContext`, and the parts of the JSON Schema outside it that judge it, are exactly as they were. `graph set-schema` refuses a JSON Schema for *word* that leaves any of that out or changes it. The refusal says which part, and nothing is written.

- [ ] **AC4. The Tapestry LMDB keeps up.** Given any concept, when an operation changes its fields or their allowed values, then the Tapestry LMDB holds, for every node that write made or changed, the JSON the graph now has. That covers `graph add-property`, `update-property`, `remove-property`, `set-schema`, `enumerate` and `unenumerate`.
  - An entry that may hold something the graph doesn't is left as it was, and the answer says so, as `graph update-node` does today.
  - If the Tapestry LMDB can't be brought up to date, the write stands, and the answer says which nodes are behind.

- [ ] **AC5. Everything else is refused as before.** With firmware safety on, a property operation on *word* is refused, as for every firmware concept. Any concept but *word* whose JSON Schema has a second top-level section is still refused, in the same words. A refused call changes neither the graph nor the Tapestry LMDB.

## Concepts touched

Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:word`: its JSON Schema and property tree. The code learns to write them. This story changes them on no instance.
- `39998:<SBA>:property` and `39998:<SBA>:primary-property`: the property nodes the operations make and change.
- `39998:<SBA>:json-schema`: the JSON Schema node's own JSON Schema, which requires `definitions`.

## Out of scope

- **Fixing *word* on an instance.** That is story 2, with the owner's yes for each instance.
- **Staging's old `wordTypes` list.** It needs no code: the write in story 2 can leave it out.
- ***graph* and *dog*.** On both instances their JSON Schemas also have a second section, `word`, and are refused for it. They hold back only their own words.
- **Changing what *word*'s JSON Schema says about `graphContext`.** AC3 keeps it fixed. Changing it is a protocol decision.
- **The Tapestry LMDB's entry for a property node that was removed.** It stays, as it does for any deleted node.
- **The verdicts kept in each word's own Tapestry LMDB entry.** They are worked out when that word is next derived.
- **The other writes that leave the Tapestry LMDB behind,** such as `graph move-element` and `remove-from-concept`.
- **The `firmware/` folder.** It is not edited.
- **Creating Atoms** (`node-reduction-verdict`, story 2). The owner starts it himself.

## Open questions

None for the code. Story 2 has one for the owner, in the epic.

## Linked artifacts
- ADR: `engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md`, with Amendment 1
- Test plan: `engineering-team/stories/word-property-nodes/1-property-operations-accept-word.test-plan.md`
- Review: `engineering-team/reviews/word-property-nodes/1-property-operations-accept-word.md`, three rounds

## Deviations

Implementation, 2026-12-22. Judgment calls the ADR leaves open.

- **`set-schema` waits for the concept whenever the given JSON Schema has both `word` and `graphContext`,** and not only when that is its one fault, as ADR Decision 3 has it. For *word*, the refusal then names the real fault, such as a field with no type. Otherwise it would say `graphContext` doesn't belong, which is wrong for *word*. Any other concept still gets today's refusal, word for word.
- **The Properties Set is refreshed in two more cases than ADR Decision 5 names.** One is when a write only puts it under the *property* concept's superset, because its entry lists the sets above it. The other is when a property taken out was in a Properties Set another author wrote: the node of the set isn't touched, but it holds one element fewer.
- **A dry run answers `cacheOutOfDate: false`.** It used to say whether a node it would change had an entry. It writes nothing, so nothing is behind.

After the review, 2026-12-22. Both blocking findings and the wording points are fixed as ADR 0001's Amendment 1 says. The amendment also takes in the second deviation above. Nothing else deviates.
