# Story 138: the primary property holds its fields' full definitions

**Status:** Approved
**Created:** 2026-12-29
**Type:** Feature
**Asked for by:** the owner, in the session, 2026-12-29: "Let's write the story for fleshing out the primary property."
**Builds on:** `graph-operations-first-slice` #18 (property nodes hold the definitions, and a write rebuilds the concept's JSON Schema from them) and #45 (the rule `property-has-one-parent`).

## Background

The owner's picture of a property tree: "the information flows through the property tree, up through its edges, into the primary property node, and from there into the JSON Schema."

Today the full definitions skip the middle step. Each property node holds its own. The primary property holds only an outline of its fields, their names and types, and the JSON Schema gets the full definitions straight from the property nodes. On staging, *rabbit*'s primary property says `"breed": { "type": "string" }`. The breed property node and the JSON Schema also hold its title, description and the format of its values. So someone who opens the primary property sees fields that look unfinished, and no node shows the section whole before it reaches the JSON Schema.

A nested object works the same way: the parent property holds an outline of the properties under it.

### The relationships, and what each asks for

The owner's principle: "each relationship type ought to represent a specific operation from its origin node to its destination node." If a script that checks and carries out the relationship would be materially different for two pairs of nodes, the two pairs merit different relationship types. The team's accepted proposal P-226 points the same way: in firmware 2.0.0 each relationship type says which kinds of node each end allows.

The primary property has two outgoing relationships today:

| From | Relationship | To | What a script would do |
|---|---|---|---|
| a property | `IS_A_PROPERTY_OF` | its parent property, or the primary property | put the property's full definition in the parent's list of properties, under the property's key |
| the primary property | `IS_A_PROPERTY_OF` | the JSON Schema | put the whole section in the schema under the concept's key, and leave the rest of the schema as it is |
| the primary property | `IS_THE_PRIMARY_PROPERTY_FOR` | the concept header | carry nothing; check that the concept has exactly one, and that its key is the concept's |

By the principle the second row isn't the first row's operation, though the two share a name. The rule `property-has-one-parent` already treats it as a special case.

The owner asks us to consider pointing `IS_THE_PRIMARY_PROPERTY_FOR` at the JSON Schema instead of the header, and dropping the primary property's `IS_A_PROPERTY_OF`. The chain would read: property, `IS_A_PROPERTY_OF`, primary property, `IS_THE_PRIMARY_PROPERTY_FOR`, JSON Schema, `IS_THE_JSON_SCHEMA_FOR`, concept header.

**For it**
- Each type then stands for one operation.
- One link says what two say now, so the two can't disagree.

**Against it, or to be settled**
- The other core nodes that point at the header still would. The primary property would be reached through the JSON Schema, so a concept that has lost its schema would lose sight of its primary property too.
- Every concept on every instance has the present two links. So do concepts already published to nostr, and firmware. Readers would need to accept both shapes, or the graphs would need changing first.
- A concept loaded from a firmware file may have no primary property. Its fields hang from the JSON Schema by `IS_A_PROPERTY_OF` (story `fibercode-v2` #7). Those links would break the principle unless they are settled as well.

**The Product Owner's recommendation:** adopt the new shape, and build it as a story of its own, after this one. The fuller primary property changes what a node holds, and is useful without the new shape. The new shape changes links in every graph and needs a move that can be undone. This story settles the question and writes the answer down, so that the follow-up starts from a decision.

## User-facing description

As the owner or an admin looking at a concept, I want its primary property to hold the full definition of every field, brought up from the property nodes, so that I can follow a concept's JSON Schema step by step up its property tree.

## Acceptance criteria

**What the nodes hold**

- [ ] **AC1.** Given a concept whose property nodes have definitions, when any property operation changes it, then its primary property holds each top-level field's full definition, the same as the JSON Schema holds for that field.
- [ ] **AC2.** Given an object property with properties under it, when a property operation changes the concept, then that object property holds the full definitions of those under it, at every depth.
- [ ] **AC3.** Given a new concept, when it is made, or an element is promoted to one, then its primary property holds the full definitions from the start.
- [ ] **AC4.** Given a change to one property node made by an operation, when it is done, then the property, every property above it, the primary property and the JSON Schema all show the change together. If any part can't be written, none is.
- [ ] **AC5.** Given a field that is renamed, removed or added, or whose source or format is changed, then no node above it still holds the old definition.
- [ ] **AC6.** A concept's JSON Schema, and which of its elements fit it, are the same before and after this story.

**Concepts that already exist**

- [ ] **AC7.** Given a concept made before this story, when an admin asks, then they are told whether its primary property and its object properties hold what the properties under them say, with each field that differs named. Asking changes nothing.
- [ ] **AC8.** Given such a concept, when an admin brings it into line, then its nodes hold the full definitions, its JSON Schema is unchanged, the change is recorded, and nothing is signed or published. Doing it again changes nothing.
- [ ] **AC9.** Firmware's concepts, and concepts by other authors, are refused or reported as the property operations do today.

**The relationship**

- [ ] **AC10.** The design record for this story decides whether `IS_THE_PRIMARY_PROPERTY_FOR` should point to the JSON Schema and the primary property's `IS_A_PROPERTY_OF` go. It answers each point under "Against it, or to be settled", and says how existing graphs, firmware and published concepts would move. No relationship changes in this story.
- [ ] **AC11.** The protocol reference (BIBLE §9) says what the primary property and an object property now hold.

## Concepts touched

Handles are per instance; the Architect resolves them.

- *primary property* and *property*: what their nodes hold
- *JSON schema*: must come out unchanged
- *relationship type*: the elements for `IS_THE_PRIMARY_PROPERTY_FOR` and `IS_A_PROPERTY_OF`, for the decision only

## Out of scope

- Changing any relationship, in a graph, in firmware or in anything published: a follow-up story, if AC10 decides for it.
- A hand edit of a property node made outside the property operations. When the tree and the JSON Schema disagree, the next property write brings the tree into line with the schema, as today.
- Writing the lists of allowed values into the nodes (stage 2 of the allowlist design). It will travel this same path, so it is easier after this story.
- Running AC8 on staging or david.tapestry.ninja. Each needs the owner's yes and a backup first.

## Open questions

None. The owner approved the story on 2026-12-29 ("Approve story 138") with both recommendations: the new relationship shape is a follow-up story, and object properties hold full definitions too.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0138-a-parent-property-holds-its-properties-definitions.md` (accepted)
- Test plan: `engineering-team/stories/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md` (rounds 1 and 2: changes asked for)
