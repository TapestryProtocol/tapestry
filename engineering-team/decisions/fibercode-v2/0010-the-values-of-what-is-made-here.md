# ADR 0010: The exports of what is made here write its values in a text file

**Status:** Proposed
**Date:** 2026-12-22
**Story:** `engineering-team/stories/fibercode-v2/10-export-values.md`

## Context

`local.weft` and a tapestry's file held labels and links. Someone who moved to a fresh install with them lost every field value, which an update in place keeps. ADR 0009 gave a text file a place for values.

## Decision

1. **Both exports write a text file** with each thing's `fields` and `description`, in ADR 0009's form, and name it in the .weft by its hash. With nothing to say there is none, and the .weft is as before.
2. **A value `tapestry:<key>` is written `{"node": <number>}`**, where a graph with the file is sure to have that node: the warp's, the file's own, or one of a weft it sits on that isn't retired. The file sits on a weft that only a value points into, too.
3. **What can't be said is named**, in `valuesLeft`: a number that isn't whole, a link to any other node, an address only this instance has, and a field two of the thing's concepts give different values, since `fields` doesn't say which concept a value is for.
4. **The text file is kept with the version**, so the same state gives the same two files, and a changed value is a new version.
5. **Not in it yet:** the descriptions and schemas of concepts and fields, and what a person says of another weft's things.

## Consequences

- On the way in, a value goes to every concept of the thing whose schema has the field, else to those it is directly in. A thing in two concepts can so get a value in both.
- **Firmware reinstall required?** No.
