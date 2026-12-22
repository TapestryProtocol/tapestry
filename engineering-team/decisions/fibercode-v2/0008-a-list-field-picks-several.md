# ADR 0008: A list field picks several elements

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/8-pick-several.md`
**Changes:** ADR tapestry-explorer-change/0016, Decision 11

## Context

A field that holds a list of a concept's elements had no input in the Explorer's forms (ADR tapestry-explorer-change/0016, Decision 11, which left the chooser to a later design). A weft can require such a field (ADR 0007), and then its concept's things could only be made from the command line.

## Decision

1. **A list of text with a source gets a chooser of several**, in the three forms that fill an element's fields: a new element, a word placed in another concept, and the edit of a word's fields. Any other list still has no input.
2. **The order chosen is the order kept.** A choice goes at the end, "Move up" changes the order, and "Remove" takes one out. An element may be chosen twice, since a list may need it; a schema that refuses that says so under the input.
3. **It sends a list of `tapestry:<tapestryKey>`**, the form the operations already take. An empty list is left out, so a required one is reported as missing, and emptying an optional one in an edit takes the field out.
4. **A value the edit form can't name stays**, shown as it is held, until it is removed.

## Consequences

- No operation changes.
- **Firmware reinstall required?** No.
