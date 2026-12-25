# A set's preview opened from the Sets table or from Pictures shows 0 elements and 0 sets, whatever the set holds

**Id:** 2026-12-22-set-preview-counts-read-zero
**Type:** bug
**Opened:** 2026-12-22 (found while building `concept-graphical-view` #1)
**Status:** OPEN
**Done:** —

**What was seen.** `ui/src/pages/explorer/PreviewPanel.jsx` reads `elementsDirect` and `setsInside` from the set's row. The read
`graph list-sets` answers `elements` and no count of the sets inside, so a preview given that row as it came shows 0 for both.
Seen in the branch's build with a stand-in answering the reads: a set of two elements reads 0 from both places. Not seen on a running instance. The tab "Graphical View" gives the panel both counts
itself, so its own previews are right.

**Fix shape, not decided:** the panel reads `elements`, and takes the count of sets inside from the rows the page already holds.

**Picked up** 2026-12-23 by story `tapestry-explorer-finish` #5, in that shape. The same finding stands in `engineering-team/stories/_intake.md` (2026-12-15), seen there on a test instance. This row closes with the look at staging.
