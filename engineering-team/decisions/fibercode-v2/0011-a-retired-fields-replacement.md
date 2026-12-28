# ADR 0011: A person's values move from a retired field to the one that replaces it

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/11-values-of-a-retired-field.md`

## Context

A newer version of a weft can retire a field and bring another in its place. The values a person gave the old field stayed on their things and dropped off their pages. Nothing in the weft said the two fields belong together.

## Decision

1. **The key `retired` on a retired node's entry** in the text file says why, and what replaces it: `{"retired":{"why":"…","replacedBy":[{"node":500014}]}}`. On a node with no `r` line, in another form, or with a replacement the weft can't know, it refuses the file (`wrong-text`).
2. **With exactly one replacement, a person's value moves to it**, as it is, on the update that first says so. A value given to the old field later stays. A weft's own value stays too, for its own next version to move. One in `local`'s exported file is the person's, and moves.
3. **Only between two fields of one place**: under the same concept, and inside the same outer field.
4. **A thing with a value in both keeps both.**
5. **A replacement that was retired since** is followed to its own one replacement.
6. **A weft's own values** are its next version's to change, and don't move.
7. **The preview lists every move**, and every value that stays by rule 4. The change entry records each as the two `field-changed` changes an edit would leave.
8. **For anything else retired** nothing moves.

Beside this, a weft that puts a node of another weft in one of its concepts now gives that node the concept's section. It was left out, so the node was listed as not fitting.

## Consequences

- A value the new field's schema doesn't take is listed by `graph list-misfits`, as after any load.
- Values move only in an update in place. Moving to a fresh install, update first and then export.
- A graph that already loaded such wefts keeps the missing section until a weft adds the node to another concept, or a person edits it.
- **Firmware reinstall required?** No.
