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
| Database entries each (nodes and relationships, the change entries' own included) | about 24 | about 89 |
| One `graph create-element` afterwards, from a shell | 684 ms | 811 ms |
| Growth of the container's memory | about 50 MB | about 75 MB |
| Growth of Neo4j's used heap, after a collection | about 6 MB | about 6 MB |

So a light concept is quicker to make and smaller in the graph. At this size it saves next to no memory: Neo4j reserves its heap at the start.

On firmware v1 and v2, a light concept was made alone and in a batch, placed, given an element, renamed, filled out by each of the three writes, and deleted. `graph check-concept` and `rules check` passed each time, and `rules check-wire` found no broken end on v2. A firmware reinstall on v1 left the light concepts as they were.

`lifecycle export-local` carries a light concept, and `lifecycle load-weft` loads it into another instance with no broken end. There it is a file's concept, not a light one: its JSON schema node is the top of its property tree, so `graph add-property` works and doesn't fill it out. `graph describe-concept` reports `missing-core-node` for it, as it does for every concept from a file, firmware's own included.
