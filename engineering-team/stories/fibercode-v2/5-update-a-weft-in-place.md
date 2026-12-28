# Story 5: Update a weft in place

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-22
**Type:** Feature

## User-facing description

As the owner of an instance with a weft loaded, I want to load its newer version over it, so that I keep what I made instead of installing from nothing.

## Acceptance criteria

- [x] Given a loaded weft, when I load a newer version that retires a node, then the node stays with its links, marked, and what I made, renamed or deleted is as I left it.
- [x] Given a link the version retires, then it is taken out, unless I made or changed it.
- [x] Given a graph without the weft, when I load that version, then its retired nodes aren't written.
- [x] Given the preview, then it says what the update adds, retires, takes out, keeps and leaves out, and writes nothing.
- [x] Given an updated weft I didn't change, when I export it, then I get the same file, byte for byte.
- [x] Given a retired field, then a form for a new thing doesn't offer it.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0005-a-newer-weft-retires-in-place.md`
- Tests: `test/operations/firmware-v2.test.js` (FV42 to FV46)
