# Test Plan: Story 12, The page fills the window

**Story:** `engineering-team/stories/tapestry-explorer-finish/12-the-page-fills-the-window.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md`
**Date:** 2026-12-30
**Status:** Waiting for the owners' approval

## Coverage map

The PF tests are in `test/tapestry-explorer-page-frame.test.js`. PF1 to PF13 were written before the code and failed.

| Criterion | Test | Before the change |
|---|---|---|
| AC1 | PF1: the tabs, the picker and the search in that order, and no second set of tabs | the row holds the picker, the trail and the search |
| AC2 | PF2: five states with no second row | see below |
| AC3 | PF15: the picker and the search in one part that goes under the tabs whole, the least width of the field, and no rule that waits for a width of window | no such part, and rules for 999 px |
| AC4 | PF9: no greatest width under `explorer-wide` alone, and Set up without that class | the rule is absent |
| AC5 | PF10: no least width and no cell kept on one line | one rule of each |
| AC6 | PF3: six titles and the line above them. PF4: a name that is being read, and none | no left column |
| AC7 | PF5: the order of the column, for concepts, nodes, the search and a graph that can't be read | no left column |
| AC8 | PF6: the filter and the choices from the column. PF7: "New concept". PF12: one woven list | no left column |
| AC9 | PF7: focus after the form closes. PF11: focus after a concept is deleted | no left column |
| AC10 | PF8: the line first on a concept's page and a node's | no such line |
| AC11, AC12 | PF13: the widths of the column, how it changes, and the sheet in Linen | the measures are absent |
| AC11 | LP-L7 in `tapestry-explorer-panels-lib`: the arrangement for each width, with each panel docked and floating. LP-U10 in `tapestry-explorer-panels`: a preview opened and closed at six widths. TH19 in `brain-threads`: the threads of one column | the arrangement follows the window alone |

PF14 came later. A browser showed that the picker's words took the page's ink under the pointer in Kilim, which is the bar's ground, so they vanished. The test failed, and then the rule was written.

PF15 came later too. At 1,024 px the search's label broke onto two lines and its field was 132 px wide in Kilim. The test failed, and then the row was made to flow by the room it has.

LP-L7, LP-U10, TH19 and the new half of PF13 came with the change that counts a docked panel. Before it, a preview docked at 1,440 px left the table 670 px in Kilim and 622 px in Linen, and a name in it broke onto two lines.

PF2 failed at first because the test gave the Set up page no answer to its own read. With an answer it passes before and after the change. It guards the states that must stay as they are.

## Suites whose expectations change

- `tapestry-explorer-page`, `-lib`, `-nodes`, `-picture`, `-three-states` and `-tapestry` expect the graph's name as the title.
- `tapestry-explorer-trail`, `-top-bar`, `-panels` and `-appearance-a11y` read the context row and its measures.
- `tapestry-explorer-concept`, `-table`, `-new-concept`, `-rename-delete-concept` and `-validation` look for the trail, the filter, "New concept", the sentence that takes focus and the tabs in their new places.
- `tapestry-explorer-picker-pointed-bar` reads the root's class, which can now have a second word.
- `brain-threads` TH15 allows the threads for one table. It now allows two.
- `tapestry-explorer-kilim` and `-linen` list each rule that one sheet has and the other lacks.

## Checked in a browser

A stylesheet read as text can't say whether a table fits. These are checked in Chromium, in both looks, Light and Dark, at 760, 820, 859, 861, 1024, 1339, 1341, 1440 and 1920 px:

- the second row's lines, and that nothing in it is cut. Every 4 px from 760 to 1,500 px, with six tabs, with four, as an admin and in a tapestry, the search's label is on one line, its field is 240 px wide or more, and the picker is beside it. A name of 120 characters may wrap;
- the concepts page with the preview docked at 1,024, 1,280, 1,340, 1,440, 1,620 and 1,920 px, and the pages with the list panel, which have no left column;
- that a page with no panel is the same, pixel by pixel, as before a docked panel counted;
- that no table and no page scrolls sideways, with the longest names and counts of seven figures;
- Home, Connect, Settings, Advanced, the sign-in page and Set up, pixel by pixel against the build before the change;
- axe-core on each page against the same build;
- the order of the Tab key.
