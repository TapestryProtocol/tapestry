# Story 11: My values follow a field that is replaced

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want the values I gave a field to move when an update replaces that field, so that they stay on my things' pages.

## Acceptance criteria

- [x] Given a value under a field with one replacement, when I preview the update, then I see each value that would move, and nothing has changed.
- [x] Given I load it, then those values are under the new field.
- [x] Given a thing with a value in both fields, then both stay.
- [x] Given a value I give the old field afterwards, then a later update leaves it.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0011-a-retired-fields-replacement.md`
- Tests: `test/operations/firmware-v2.test.js` (FV53, FV54)
