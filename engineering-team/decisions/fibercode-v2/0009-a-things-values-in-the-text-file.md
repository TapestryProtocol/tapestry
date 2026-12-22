# ADR 0009: A weft's text file can give a thing its fields' values

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/9-values-from-a-weft.md`

## Context

A node line of a weft holds labels, and its text file held a description and a schema. So a thing under a concept with required fields came without them, and was listed as not fitting. Fibercode's SPEC.md lets a text file carry any key.

## Decision

1. **The key `fields` on a node's entry** holds that thing's values, as an object from a field's name to its value: `{"fields":{"age":4,"breed":"tapestry:dogs#500009"}}`.
2. **A value that names a node is `tapestry:<weft>#<number>`**, or `tapestry:<number>` for the warp's: the form the app keeps one in, which patterns in schemas can match. A bare number stays a number, since a field may hold one. No link is drawn for it.
3. **Each value goes into the section of every concept of the thing whose schema has a field of that name.** With no such concept, the file is refused (`wrong-text`), as is a value on a concept or one of its core nodes.
4. **A node a value names** is the warp's, the weft's own or one of a weft beneath it. Any other refuses the file, whatever else is loaded.
5. **`name`, `slug` and `description` aren't fields here**: the weft's line and the entry's own key say them.
6. **Whether a value fits its schema** doesn't stop a load. `graph list-misfits` names the thing, as for everything a weft brings (ADR 0007, Decision 3).
7. **A newer version's values** are taken one by one, as its descriptions are (ADR 0006, Decision 5). One a person changed stays.

## Consequences

- A loader without this ignores the key.
- An export gives the text file back as it was loaded. The exports of `local` and of a tapestry still hold no values.
- **Firmware reinstall required?** No.
