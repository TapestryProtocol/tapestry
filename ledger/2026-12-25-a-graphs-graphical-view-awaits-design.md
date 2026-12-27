# A graph's "Graphical View" ships words, colors and a layout that the Explorer's design guides do not hold yet

**Id:** 2026-12-25-a-graphs-graphical-view-awaits-design
**Type:** cleanup
**Opened:** 2026-12-25 (story `graph-graphical-view` #1)
**Status:** OPEN
**Done:** —

**What was seen.** The Explorer takes its words from `product-team/guides/tapestry-explorer-design-words.md`, and engineering
does not write there. The third choice on a graph's Picture tab therefore keeps its new strings in `INTEGRATION_WORDS` in
`src/lib/explorerIntegrationGraph.js`, and its line and card colors are custom properties in
`ui/src/pages/explorer/explorer-graphical.css`. The owner approved the arrangement from a mockup on his saved graph. The PRD
makes every line of "Concept headers only" gray (D70); this view gives each kind of line its own color and dash.

**What is owed.**
- The product team gives the strings ids in the words file, and they move to `explorerWords.js`.
- The guide gains this view: its three kinds of line, its cards, and its rule that vertical integrations run down and
  horizontal ones run left to right.
- The owner says whether "Concept headers only" stays beside it. He keeps it for now and may retire it later.

The name "Graphical View" is shared with the one-concept view, whose row
`2026-12-22-graphical-view-words-await-design` asks how it is spelled.

**Pointer:** `engineering-team/decisions/graph-graphical-view/0001-the-arrangement-and-the-shared-drawing.md`.
