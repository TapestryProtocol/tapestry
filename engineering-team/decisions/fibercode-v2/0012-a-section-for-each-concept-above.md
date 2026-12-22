# ADR 0012: A new thing has a section for each concept above its own

**Status:** Accepted (the owner, 2026-12-22)
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/12-name-and-slug-for-each-concept.md`

## Context

`graph create-element` gave a new element the section of the concept it was made in, and only listed the other concepts above it in `wordTypes` (ADR graph-operations-first-slice/0020, Decision 8). Each of those concepts' schemas asks for its section, so in a graph of nested concepts almost every new thing was listed as not fitting, which hid the real gaps. A thing that comes in a weft has all its sections.

## Decision

1. **Each other concept that reaches the new element gets a section** with its name and slug. No other value is made up.
2. **Only the named concept is still checked before the write.** What the others lack is reported, as before.
3. **A rename doesn't wait for what such a section already lacked.** `graph update-node` leaves out of its check a section that holds a name and a slug alone, of a concept no `z` tag names, when it didn't fit before the rename. Any other section is judged as before.

## Consequences

- The rest of such a section is filled in with `graph update-node`, no longer with `graph add-to-concept`.
- A marked `name` or `slug` of a concept above is now carried on the node.
- Things made before this keep what they have. `graph add-to-concept` still adds one section.
- **Firmware reinstall required?** No.
