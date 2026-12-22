# Story 12: A new thing has its name and slug for each concept above its own

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want a new thing to have its name and slug for every concept above the one I add it to, so that the list of what doesn't fit shows only what is really missing.

## Acceptance criteria

- [x] Given a concept under another, when I make a thing in it, then the thing has a name and a slug for both.
- [x] Given the concept above asks for more, then the thing is made, and is listed with only that missing.
- [x] Given such a thing, when I rename it, then every section takes the new name.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0012-a-section-for-each-concept-above.md`
- Tests: `test/operations/firmware-v2.test.js` (FV56), `test/operations/graph/create-element.test.js` (CE5, CE40)
