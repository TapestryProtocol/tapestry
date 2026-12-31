# Story 139: Tapestry reads both shapes of the primary property's link

**Status:** Done
**Created:** 2026-12-30
**Type:** Feature
**Asked for by:** the owner, in the session, 2026-12-29, in the request for story 138; and 2026-12-30: "Write the story".
**Builds on:** `graph-operations-first-slice` #138, whose ADR 0138 decided the new shape and the order of the move ("The relationship"), and #45 (the rule `property-has-one-parent`).

## Background

The owner's principle: "each relationship type ought to represent a specific operation from its origin node to its destination node."

The primary property breaks it today. It has two links out:

| Today | After the move |
|---|---|
| primary property, `IS_THE_PRIMARY_PROPERTY_FOR`, concept header | primary property, `IS_THE_PRIMARY_PROPERTY_FOR`, JSON Schema |
| primary property, `IS_A_PROPERTY_OF`, JSON Schema | gone |

After the move, `IS_THE_PRIMARY_PROPERTY_FOR` stands for one operation: put the concept's whole section into its JSON Schema. `IS_A_PROPERTY_OF` stands for another: put a property's definition into the list of the node above it. A concept then reads as one chain: property, primary property, JSON Schema, concept header.

ADR 0138 accepted that shape. This story doesn't ask again whether to have it.

### Three stories, in this order

Every concept on every instance has today's shape, and some belong to other authors, so they can't be changed. If new concepts got the new shape first, much of Tapestry wouldn't find their primary property. So the ADR has the readers ship first, alone.

1. **This story: read both.** Everything that looks for a primary property finds it in either shape. No link changes in any graph.
2. **The next: make the new shape.** New concepts, promotions, imports of an instance's own concepts and firmware's install make it. Firmware's text for the two relationship types, the BIBLE and the rulebook change with it.
3. **The last: move what exists.** An operation with a dry run moves an instance's own concepts, one recorded change each, that can be put back. It runs on a site after a backup, and with the owner's yes for that site.

**Between the second and the third**, an instance holds both shapes. That is safe because of this story. Other authors' concepts keep today's shape for as long as their authors do, so reading both stays for good.

## User-facing description

As the owner or an admin, I want Tapestry to work the same on a concept whichever way its primary property is linked, so that concepts can move to the new shape without anything breaking or going missing.

## Acceptance criteria

"Today's shape" and "the new shape" are the two columns above.

**Reading**

- [ ] **AC1.** Given the same concept in each shape, when its details, properties, JSON Schema or core nodes are read, then the answers are the same, but for the links themselves where an answer lists links.
- [ ] **AC2.** Given a concept in the new shape, when the checks run (the graph's rules, the hygiene check and the audit), then none reports a problem because of the shape, and a real fault is reported as it is today.
- [ ] **AC3.** Given a concept in the new shape, when it is opened in the Explorer or in the older concept pages, then its primary property and every field are shown. A picture of the concept draws the links the graph has, not the ones of the other shape.

**Writing**

- [ ] **AC4.** Given a concept in either shape, when any operation that changes its properties, schema, name, sets or elements runs, then it does the same and refuses the same in both, and the concept keeps the shape it had.
- [ ] **AC5.** Given a concept in the new shape, when it is deleted, then its primary property goes with it as in today's shape, and nothing is left behind.
- [ ] **AC6.** Given a protected or a firmware concept in the new shape, when someone tries to change its primary property, then the same protection applies as today.

**Moving between instances**

- [ ] **AC7.** Given a concept in the new shape, when it is exported and imported on another instance that has this story, then it arrives whole and in the new shape.

**Mixed and broken**

- [ ] **AC8.** Given a primary property with both `IS_THE_PRIMARY_PROPERTY_FOR` links, one to the header and one to the JSON Schema, when the concept is read, then it has one primary property, not two.
- [ ] **AC9.** Given a primary property whose `IS_THE_PRIMARY_PROPERTY_FOR` points to another concept's JSON Schema, or to more than one, when the rule `property-has-one-parent` is checked, then it is reported as `primary-property-misplaced`.
- [ ] **AC10.** Given a concept in the new shape that has lost its JSON Schema, when `graph describe-concept` reads it, then the answer says so and names the primary property that is cut off. In the new shape, the header alone can no longer lead to it.

**What stays as it is**

- [ ] **AC11.** Given any instance, when this story ships, then no link in its graph changes. New concepts, promotions, imports and firmware's install go on making today's shape.
- [ ] **AC12.** Given a concept from a text file, which has no primary property, when it is read or changed, then nothing differs from today.
- [ ] **AC13.** Given the BIBLE and the rulebook, when someone looks up the two relationships, then they say that both shapes are read, that today's is still the one made, and that the new one is coming.

## Concepts touched

By name, since no stack runs here. The Architect resolves the handles.

- *property*, *primary property*, *JSON Schema*, *concept header*: read, not changed.
- *relationship type*, the element `IS_THE_PRIMARY_PROPERTY_FOR`: its text changes in the next story.

## Out of scope

- Making the new shape, and moving any concept to it: the next two stories.
- Firmware's text for the relationship types, and which kinds of node each end allows (accepted proposal P-226, for firmware 2.0.0). The next story settles how the two fit together.
- Any change on staging, david.tapestry.ninja or production beyond the ordinary deploy.
- `graph.graphType`, and the `graph` JSON Schema.
- The three small gaps from story 138's review (ledger row `2026-12-29-small-gaps-in-definition-copies`).

## Open questions

None that stop this story. Two for the next one, written down so they aren't lost:

- **Older instances.** An instance that doesn't have this story yet can't read the new shape. Before the next story ships, we need to know which instances take in our concepts, and whether they have this one. david.tapestry.ninja and production are the two to check first.
- **Published concepts.** One that is already published keeps today's shape until it is exported again. When, and whether, to do that is the owner's call.

## Linked artifacts
- ADR: engineering-team/decisions/graph-operations-first-slice/0139-both-shapes-of-the-primary-propertys-link-are-read.md
- Test plan: engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.test-plan.md
- Review: engineering-team/reviews/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md (passed in round 2, 2026-12-31)
