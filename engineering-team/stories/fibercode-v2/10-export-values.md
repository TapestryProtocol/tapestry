# Story 10: The exports hold my values

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want the files of what I made to hold my things' fields, so that I can move them to another install.

## Acceptance criteria

- [x] Given things with values, when I export `local` or a tapestry and load both files in a fresh graph, then the things hold the same values.
- [x] Given nothing changed since, then I get the same two files.
- [x] Given a value the file can't say, then the export names it and why.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0010-the-values-of-what-is-made-here.md`
- Tests: `test/operations/firmware-v2.test.js` (FV55)
