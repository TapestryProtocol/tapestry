# Story 8: Pick several

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance, I want to choose several elements for a field that holds a list, so that I can make a thing whose concept requires one without the command line.

## Acceptance criteria

- [x] Given a field that holds a list of a concept's elements, when I make a new element, then I can choose several, in my order, one of them twice if I need it.
- [x] Given such a list, when I edit the word, then I see what it holds by name and can add, move and remove.
- [x] Given a required list left empty, then the form says it is required, under the field.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0008-a-list-field-picks-several.md`
- Tests: `test/tapestry-explorer-values-lib.test.js` (VL10, VL11), `test/tapestry-explorer-new-element.test.js` (NE15)
