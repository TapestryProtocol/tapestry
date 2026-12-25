# Story 3: Numbers for what the app makes

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-19
**Type:** Feature

## User-facing description

As the owner of an instance on firmware v2, I want everything I make in the app to have a fibercode number as its tapestryKey, so that I can take it out as a `.weft` file like any other.

## Acceptance criteria

- [x] Given a seeded graph, when I make a concept, an element, a set, a property, a relationship type or a batch, then each new node's key is `local#` and the next number.
- [x] Given any node in the graph, then its key is a warp number or a name and a number.
- [x] Given a deleted node, then its number isn't given again.
- [x] Given things made here, when I export `local`, then the file weaves on the loaded wefts and the check wire finds it tight.
- [x] Given that file and a fresh graph with the same wefts, when I load it and export again, then it is byte for byte the same, and the next thing I make gets the next number.
- [x] Given links the file can't hold, then the export says how many it left out.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0003-a-number-for-every-key.md`
- Tests: `test/operations/firmware-v2.test.js`; on the stand-up, `test/fiber/local.e2e.js`
- How to use it: `docs/fibercode-v2/README.md`
