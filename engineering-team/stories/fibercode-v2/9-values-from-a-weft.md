# Story 9: Values from a weft

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want a weft's things to come with their fields filled in, so that they fit the concepts they are in.

## Acceptance criteria

- [x] Given a text file with a thing's values, when I load it, then the thing holds them, and both files still come back byte for byte.
- [x] Given a value for a field no concept of the thing has, or one that names a node the weft can't know, then the file is refused and nothing is written.
- [x] Given a newer version with other values, then I get them, but for those I changed.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0009-a-things-values-in-the-text-file.md`
- Tests: `test/operations/firmware-v2.test.js` (FV52)
