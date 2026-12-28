# ADR 0007: The schemas of a weft's text file are its concepts' fields

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/7-a-wefts-fields.md`

## Context

A concept made in the app keeps its fields under its primary property, one of its eight core nodes, and its JSON schema node holds the schema they make together. A weft on `meaning` alone has no primary property, since that is the app's own (`app`). It draws each field to the concept's JSON schema node with `IS_A_PROPERTY_OF`. So its Properties tab was empty, the app refused to add a field, and the schemas in its text file were kept and read by nothing (ADR 0006, Decision 4).

Moving the fields under a primary property made here would change links the file owns, and putting one in the file would make the weft sit on `app`.

## Decision

1. **A file's concept with no primary property has its JSON schema node for the top of its field tree.** Every read and write of a tree starts there (`graph/_tops.js`). Nothing is added to the graph, so the file exports as it was. A concept made here that lacks a primary property is broken, as before, and is reported so.
2. **The text file gives a field node its own piece, and the concept's JSON schema node what the object says**, `{"required":[…],"type":"object"}`. With no `required`, nothing is required. The loader puts them together into the one schema on that node, and each piece on its field's node, in the forms `add-property` writes. A schema the app couldn't use refuses the load (`wrong-text`), with nothing written.
3. **A new thing must fit**, required fields included, as in a concept made here. **What was there stays**: the load never fails for it, and `graph list-misfits` names it.
4. **An `ENUMERATES` from a concept's superset to a field limits the field's values to that concept's elements**, as one that `graph enumerate` made does. The text file says nothing more of it.
5. **A field with no schema, or one its weft retired, isn't in the concept's schema.** It is listed, a form doesn't offer it, a link into it limits nothing, no write takes it out, and a call to change it is refused (`not-in-schema`).
6. **`name`, `slug` and `description` stay in the concept's schema with no node**, since every element has them.
7. **A newer version's schemas** are taken value by value, as its descriptions are (ADR 0006, Decision 5), so a field added here, or one changed here, stays. Where a newer version brings a field of the same name as one made here, the one made here stays as it is, and the load counts its concept among those that keep a person's change (`changesKept`). Both nodes are listed, and the file's isn't in the schema.

## Consequences

- A field added here to a file's concept is a node of `local`, linked to the file's JSON schema node. An exported text file doesn't hold it, or a change made here to a file's field: it is the one the weft was loaded with.
- A weft can add a field to a concept of a weft beneath it.
- A required field that takes a list of a concept's elements needed a chooser of several in the Explorer's form, which ADR 0008 adds.
- **Firmware reinstall required?** No.
