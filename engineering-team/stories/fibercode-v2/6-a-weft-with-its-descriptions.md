# Story 6: A weft with its descriptions

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want a weft's descriptions to come in with it, so that what I installed says what each thing means.

## Acceptance criteria

- [x] Given a weft that names a text file, when I load the two, then each description is on its node, and both files come back byte for byte.
- [x] Given the weft alone, or with another text file, then it is refused and nothing is written.
- [x] Given a setup whose weft names a text file, then the setup step fetches it and checks it before it loads anything.
- [x] Given a newer version that renames or describes a node, then the node takes that, unless I changed it, and the preview counts both.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0006-a-weft-comes-with-its-text.md`
- Tests: `test/operations/firmware-v2.test.js` (FV17, FV47, FV48), `test/operations/lifecycle/setup-files.test.js` (SF6)
