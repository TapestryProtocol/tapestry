# ADR 0141: a concept may start with three core nodes

**Status:** Proposed
**Date:** 2026-12-31
**Story:** `engineering-team/stories/graph-operations-first-slice/141-a-light-concept.md`
**Builds on:** ADR graph-operations-first-slice/0016 and 0132 (create-concept), 0018 (the property writes), 0135 (`_makeConcept.js`), 0140 (a batch makes concepts), concept-health-audit/0001, fibercode-v2/0001 Amendment 1 and 0007 (a file's concept)
**Read at:** staging 4057e887, on ADR 0140's branch

## Context

1. The firmware's rules R1 to R11 ask of a concept one superset (R5) and one intension (R7). The other five core nodes are the app's own.
2. On firmware v2, a file's concept has the same three nodes, and the audits already take those as whole.
3. The property writes need a primary property to hang fields under, and refuse a concept without one (`no-primary-property`).

## Decisions

### Decision 1. An input of `create-concept`, off by default
`light: true`. A repeat changes neither kind into the other, and the answer's `concept.light` says which the concept is. Making it the default is left until it has been used in a real build.

### Decision 2. The nodes say it is light, and no mark does
A concept is light when it has its header, superset and JSON schema node, none of the other five, and no file brought it. One with some of the five is broken, as before. A mark could disagree with the nodes; this can't. Its cost: a full concept that lost all five at once reads as light, and its next property write makes them again.

The older audit routes can't tell a file's concept apart, so there the three nodes alone are whole for it too, as they are in the Health Audit.

### Decision 3. The first property or schema write fills it out

- **A. At the first element.** An element needs none of the five.
- **B. Never: hang the fields from the JSON schema node, as a file's concept does (ADR fibercode-v2/0007).** Lighter still, but that shape is firmware v2's, and every reader of a primary property would need it on v1.
- **C. At the first property or schema write (chosen).** `add-property`, `set-schema` and `align-properties` make the rest first, in the same transaction, under the lock they take on the header. `makeConcept` makes the nodes, so they are the ones `create-concept` makes, named as the concept is named by then. After that the write goes on as for any concept.

The other property writes take a property node, which a light concept doesn't have. `align-properties` is the way to fill a concept out and change nothing else. An address another node holds refuses the fill (`no-free-address`).

The entry has a change `concept-filled-out`, with the five nodes, then `property-added` for each property.

## Consequences

- `name`, `slug` and `description` have no property node on a light concept, so its values can't be limited (`enumerate`) or marked until it is filled out. `graph list-properties` names them as fields with no node, as it does for a file's concept.
- `normalize/skeleton` can still make one of the five alone, which leaves a broken concept. The older health page no longer offers that for a light one.
- **Firmware reinstall required?** No.

## Measured

On two throwaway instances of firmware v2, 4 GB each, on one computer, 20 concepts to a `graph batch`:

| | 300 light | 300 full |
|---|---|---|
| Time to make them | 26 s | 45 s |
| Nodes in the database for each, with its tags and its change entry | 24 | 89 |
| Relationships for each, counted the same way | 27 | 107 |
| One `graph create-element` afterwards, from a shell | 684 ms | 811 ms |
| Growth of the container's memory | about 50 MB | about 75 MB |
| Growth of Neo4j's used heap, after a collection | about 6 MB | about 6 MB |

So a light concept is quicker to make and smaller in the graph. At this size it saves next to no memory: Neo4j reserves its heap at the start.

On firmware v1 and v2, a light concept was made alone and in a batch, placed, given an element, renamed, filled out by each of the three writes, and deleted. `graph check-concept` and `rules check` passed each time, and `rules check-wire` found no broken end on v2. A firmware reinstall on v1 left the light concepts as they were.

`lifecycle export-local` carries a light concept, and `lifecycle load-weft` loads it into another instance with no broken end. There it is a file's concept, not a light one: its JSON schema node is the top of its property tree, so `graph add-property` works and doesn't fill it out. `graph describe-concept` reported `missing-core-node` for it, as for every concept from a file, until Amendment 1.

## Amendment 1 (2027-01-01, proposed)

After a review by the people who would use it.

1. **A file's concept is described as whole.** `graph describe-concept` no longer reports `missing-core-node` for a concept a firmware v2 file brought with the same three nodes, whose JSON schema node is its property tree's top. `light` stays false for it: a write to its properties doesn't fill it out. One made here that lost any of its nodes is reported as before.
2. **`no-free-address` says what to do.** It names the node that holds the address, in its words and as `node`. If nobody needs that node, delete it and try again. If it is needed, leave both and ask, or make a concept under another name and move the elements to it.
3. **A backup carries light concepts.** On both firmware versions, a backup holding two light concepts was taken, the graph was changed, and the backup was restored. The counts and the set of keys matched what the backup recorded, and both concepts were light, whole and usable, and could still be filled out. On v2 such a backup was also uploaded to a second instance and restored there.
4. **Going back to a build without this change.** Fill the light concepts out first. A graph that holds light ones is read by such a build with `missing-core-node` and `no-primary-property`, and `add-property` and `align-properties` refuse them there (`no-primary-property`). Nothing is lost: their elements can still be made and read, and the rules and the check wire pass. The way back is, **on this build**, `graph align-properties` for each concept whose `graph describe-concept` says `light` true, and then the older build. That was tried: the older build then found no problem, and added a property to one. An instance already on the older build has to come forward to this one for it. So a backup that holds light concepts should be restored on this build or a later one.
5. **The row "Database entries each" counted nodes alone.** It is now two rows, counted again on 2027-01-01 on both firmware versions, with the same answer.
