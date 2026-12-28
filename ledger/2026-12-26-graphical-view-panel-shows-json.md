# The Graphical View's side panel is wider and shows a node's Tapestry JSON, which the Explorer's design guide does not allow yet

**Id:** 2026-12-26-graphical-view-panel-shows-json
**Type:** cleanup (also a small change's trace, `engineering-team/workflows/0-intake.md` step 3)
**Opened:** 2026-12-26 (the owner's request, made directly in a session)
**Status:** OPEN
**Done:** —

**What was asked.** The owner, on a concept's tab "Graphical View": "I would suggest two tabs under the title: one tab called
Overview that shows what I see now (Names, Description, etc), and another tab called Tapestry JSON that shows the raw JSON,
assuming it exists", and the panel "a little bit wider than what I see now (I am looking at it using a wide screen)".

**What was built**, with no story or ADR, as a small change with the owner present:
- A preview opened from the Graphical View asks for `wide`, and a node's also asks for `json`
  (`ui/src/pages/explorer/ConceptGraphical.jsx`). A line's has no JSON, so it has no tabs. Previews opened from other pages ask
  for neither, and are as they were.
- `PreviewPanel.jsx` draws the two tabs, and `PreviewJson.jsx` reads `graph describe-stored-json` with
  `place=tapestry-json`, only once its tab is pressed. The tab stays from one node to the next while the panel stands open.
- The panel is 480 px wide (it was 320) in a window of 1280 px or more. What it adds comes first from the empty margin at the
  right, so from 1600 px the picture keeps the width it had. In a smaller window nothing changes.
- Tests: CGV-U12 to CGV-U16 in `test/concept-graphical-view.test.js`.
- A graph's "Graphical View" (`GraphGraphical.jsx`, story `graph-graphical-view` #1) asks for the same two, on the owner's yes
  the same day. Tests: GGV-U8 and GGV-U9 in `test/graph-graphical-view.test.js`.

**What is owed.** The product team writes the exception into `product-team/guides/tapestry-explorer-design-guide.md`, which says
the preview panel is 320 px wide and "holds no table, no picture, no JSON viewer, no second filled control and no tabs". It
also says whether the tabs should come to the previews of the other pages, and gives the string `noJson` in `GRAPHICAL_WORDS`
an id, with the others of row `2026-12-22-graphical-view-words-await-design`.

**2026-12-28 (story `concept-graphical-view` #2): a third tab, and a second filled control.** On a concept's "Graphical View" the
panel of an element that is a word also has the tab "Atomization". It holds the button that shows or hides the element's Atoms,
and "Create its Atoms…", whose card has a filled button of its own beside the panel's "Open". The guide's exception has to cover
both, and say whether a graph's "Graphical View" should have the tab too. Where the panel is 320 px wide, in a window narrower
than 1280 px, the third tab goes to a second row.

**Pointer:** `ui/src/pages/explorer/PreviewPanel.jsx`; `ui/src/pages/explorer/ConceptAtomization.jsx`; `product-team/guides/tapestry-explorer-design-guide.md` (Preview panel, B14).
