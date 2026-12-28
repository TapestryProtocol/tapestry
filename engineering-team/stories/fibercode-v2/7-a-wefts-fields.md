# Story 7: A weft's fields

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want a weft's concepts to have the fields their file gives them, so that what I add is asked for the right things.

## Acceptance criteria

- [x] Given a weft whose text file has schemas, when I load it, then each concept lists its fields, with their types, which are required and where their values come from, and both files still come back byte for byte.
- [x] Given such a concept, when I make a thing without a required field, or with a value of the wrong kind or from outside the concept a link names, then it is refused.
- [x] Given such a concept, then I can add a field, change one and take mine out again.
- [x] Given things made before a newer version brought its fields, when I load it, then they stay as they are and are listed where they don't fit.
- [x] Given a field with no schema, or a retired one, then it is listed and never offered, enforced or taken out.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0007-a-files-schemas-are-its-concepts-fields.md`
- Tests: `test/operations/firmware-v2.test.js` (FV49, FV50, FV51)
