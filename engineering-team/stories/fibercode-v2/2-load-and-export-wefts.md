# Story 2: Load and export wefts

**Status:** In Progress (awaiting the owner's review)
**Created:** 2026-12-19
**Type:** Feature

## User-facing description

As the owner of an instance on firmware v2, I want to load a `.weft` file from the Tapestries page, see what it would do first, and export one again, so that tapestries move between instances as files.

## Acceptance criteria

- [x] Given a weft that fits, when I choose it, then I see what it adds and whether the graph stays tight, and nothing is saved until I load it.
- [x] Given a weft with a node in no concept, then the preview names R1 and the node, and Cancel leaves the graph as it was.
- [x] Given another warp, a missing stratum, a stratum too old or a file that isn't fibercode, then it is refused with the reason.
- [x] Given a weft loaded and not changed, when I export it, then the file is byte for byte the one loaded; so is the warp's.
- [x] Given a weft's node, then it can be edited and deleted; given a warp's, then it can't.
- [x] Given an admin who isn't the owner, then the list shows with no button to load or export.

## Linked artifacts

- ADR: `engineering-team/decisions/fibercode-v2/0002-strata-and-loading-wefts.md`
- Tests: `test/operations/firmware-v2.test.js`; on the stand-up, `test/fiber/wefts.e2e.js`
- How to use it: `docs/fibercode-v2/README.md`
