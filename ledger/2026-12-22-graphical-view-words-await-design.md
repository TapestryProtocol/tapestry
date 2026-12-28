# The tab "Graphical View" ships words, colors and a layout that the Explorer's design guides do not hold yet

**Id:** 2026-12-22-graphical-view-words-await-design
**Type:** cleanup
**Opened:** 2026-12-22 (story `concept-graphical-view` #1)
**Status:** OPEN
**Done:** —

**What was seen.** The Explorer takes its words from `product-team/guides/tapestry-explorer-design-words.md`, and engineering
does not write there. The view's new strings therefore stand in `GRAPHICAL_WORDS` in `src/lib/explorerConceptGraph.js`, and its
node colors are custom properties in `ui/src/pages/explorer/explorer-graphical.css`. The owner's words of 2026-12-21 fix the
shapes, the two almost-white grounds and the layout. The guides' rules for pictures (cards, one line color) differ.

**What is owed.**
- The product team gives the strings ids in the words file, and they move to `explorerWords.js`.
- The guide gains the exception for this view, and names its colors.
- The owner says whether the tab reads "Graphical View", as he wrote it, or "Graphical view", as the Explorer's other names are
  spelled ("Core nodes").

**2026-12-28 (story `concept-graphical-view` #2).** Three more strings owe an id: "Atomization", "Show atomization" and "Hide
atomization" (`atomization`, `showAtoms` and `hideAtoms` in `GRAPHICAL_WORDS`). The owner approved them with the story. The words file's row for
CH360, "Create its Atoms…", names the places it stands in, and should add this tab (review round 1, finding 4).

**Pointer:** `engineering-team/decisions/concept-graphical-view/0001-a-concept-drawn-whole.md`;
`engineering-team/decisions/concept-graphical-view/0002-an-elements-atoms-stand-left-of-the-sets.md` (Decision 5).
