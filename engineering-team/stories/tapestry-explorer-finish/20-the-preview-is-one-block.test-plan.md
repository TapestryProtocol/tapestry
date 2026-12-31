# Test Plan: Story 20, The preview is one block

**Story:** `engineering-team/stories/tapestry-explorer-finish/20-the-preview-is-one-block.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0012-the-preview-is-one-block.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

PV7 to PV14 are in `test/tapestry-explorer-preview.test.js` and were written before the code. Seven of the eight failed then.

| Criterion | Test | Before the change |
|---|---|---|
| AC1 | PV7: the order of the parts, the sentence and a concept with no superset. PV13: the same parts at 1440, 900 and 390 px | PV7 failed. PV13 passed, since all three places already shared one component |
| AC2 | PV8: six placements, their bars and the thread asked for. PV9: a word of one concept, of two, and the requests sent | no bars |
| AC3 | PV10: three figures, their labels and lines. PV11: a set's two | no figures |
| AC4 | PV11: a set, a relationship, a tag, a change entry, a placeholder, an Atom and a dashed line, with their lines and "Open" | a set's counts were plain lines, so the test failed on its first case |
| AC5 | PV12: the wide form with three tabs, and a read that fails | no bars in the wide form |
| AC6 | PV14: both sheets have rules for the name, the bars, the figures and the ring | no such rules |
| AC7 | PV15: a preview opened before the counts and the place are in, for a read that answers and one that fails; a set with a count missing and a real 0 | written before the code: three zeros |
| AC1 to AC6 | in a browser: 35 previews at 390 and 1440 px in both looks, light and dark | |

## Changed tests

- `brain-threads` TH15 allowed threads in the two lists of concepts only. It now allows the preview's bars too, and names the two files that may draw them.
- `tapestry-explorer-panels` LP-U8 and LP-U9 read a set's two counts as plain lines. They now read them as figures.
- `tapestry-explorer-kilim` KM2 has the new rules that Kilim has alone. KM10 measures the ring of the preview's open tab against the tab's own fill, since the ring now stands inside it.

## How to run

```
node test/tapestry-explorer-preview.test.js
```

The suites above run the same way, one at a time.
