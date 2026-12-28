# Story 13: A retired concept takes nothing new

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-23
**Type:** Feature

## User-facing description

As the owner of an instance, I want a concept that a newer version of its weft retired to say so and take nothing new, so that I don't keep filling something its maker gave up, and lose nothing I already put there.

## Acceptance criteria

- [x] Given an update that retires a concept, then the concept and everything in it stay.
- [x] Given such a concept, when I open it or see it in the table of concepts, then it says it is retired.
- [x] Given such a concept, then nothing offers it for a new thing, and a call that puts one in is refused with the reason.
- [x] Given a thing already in it, then I can still rename it, change it and move it between its sets.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0013-a-retired-concept-takes-nothing-new.md`
- Tests: `test/operations/firmware-v2.test.js` (FV59)
