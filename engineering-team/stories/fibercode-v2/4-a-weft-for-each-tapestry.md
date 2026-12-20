# Story 4: A weft for each tapestry

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-20
**Type:** Feature

## User-facing description

As the owner of an instance on firmware v2, I want to export each tapestry I made in the app as its own `.weft` file, so that I can share one without everything else I made.

## Acceptance criteria

- [x] Given a tapestry made here, when I look at the Explorer's Wefts tab or the Tapestries page, then it has Export .weft.
- [x] Given its file and a fresh graph, when I load it, then the graph is tight, its keys are the tapestry's name and the same numbers, and exporting it there gives the same bytes.
- [x] Given its file, when I offer it to the graph that made it, then it is already present and nothing is copied.
- [x] Given nothing changed, when I export again, then I get the same file and version; given something was taken out, then it is refused and says what.
- [x] Given nodes it links to and doesn't hold, then the export names them.
- [x] Given an empty tapestry, then its file has no node, and loads.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0004-a-tapestry-is-a-slice-of-local.md`
- Tests: `test/operations/firmware-v2.test.js` (FV28 to FV30); on the stand-up, `test/fiber/explorer-wefts.ui.e2e.js`
- How to use it: `docs/fibercode-v2/README.md`
