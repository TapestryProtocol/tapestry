# ADR 0012: The preview is one block

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/tapestry-explorer-finish/20-the-preview-is-one-block.md`

## Context
`PreviewPanel.jsx` draws every preview, in three places: docked beside the page, floating over it, and as a sheet under the pressed row. ADR brain-home/0008 keeps threads to the lists of concepts and to Home.

## Decisions

### Decision 1: One component, one order
`PreviewPanel.jsx` stays the one component for the three places. The order is the kind, the name with "Close", the bars, the sentence, the lines, the counts, "Open". A kind that lacks a part starts with the next one.

### Decision 2: The bars come from what the page holds
`previewBars` in `explorerPanels.js` gives the names. A concept's come from its placement, which the list and the preview's own read already have. A word's come from the concept whose table it was opened from, or from its row when the row names one concept. A word of several concepts has none, since no single line is right. Nothing new is read.

`PreviewBars.jsx` draws them as an ordered list with the thread layer of ADR brain-home/0008. The thread is the one `conceptThreads` gives the concept's row. A word's preview doesn't hold where its concept sits, so it has no thread. The last bar is the thing itself and has the page's ground colour in Kilim, and bold type in Linen.

This record adds the preview's bars to the places where a thread may stand. `brain-threads` TH15 keeps every other table and panel without one.

### Decision 3: Counts are figures, and the rest stays lines
The three counts of a concept and the two of a set are figures of 20 px, 18 px under 700 px. That is the size of a thing's name in a row, so the preview adds no size and the page's name stays the largest text. The preview's own name is a section's size, 22 px and 20 px.

A concept's counts have a line under each label, X304. A set's labels already say what they count.

### Decision 4: "Sits under" is a sentence under the bars
The label is not drawn, since the bars and the sentence say it. It is the accessible name of the list. While a concept's placement isn't in, the label stands as a plain line with what its cell in the list shows (Decision 6). The names in the sentence are bold and are not links. "Open" stays the one way on from a concept.

### Decision 5: The focus ring of the tabs stands inside them
The ring of the open tab stood outside its edge and read as a second frame. It now stands inside, as in a left column.

### Decision 6: A number is drawn only when the page holds it
The list of concepts shows its rows before their counts and places are read, so a preview can open on a row that has neither. A missing count was drawn as 0, and stayed 0. Its place now holds what the row's cell holds: the still bar while the read is out, then the figure, or "Not counted" (X40) when the read failed. Where the concept sits does the same, with "Not read". The list tells the open preview as its rows change (`tellPreview`). The preview's target stays the same object, so its reads, its scroll and its focus don't start again.

## Options not taken
- A panel as high as the window at its right edge, from 861 to 1300 px. It needs the page to give up that width at each of those sizes, or a panel over the content, and it changes where a preview docks.
- A chain of several concepts for a word. The page would have to read the placement of the word's concept.
- Counts of 38 px. The page's name is 32.

## Consequences
- A long chain makes a tall preview. It scrolls inside itself where it is docked (ADR 0011).
- **Firmware reinstall required?** No.

## Implementation notes
- `ui/src/pages/explorer/`: `PreviewBars.jsx` is new. `PreviewPanel.jsx` and `explorer.css` changed.
- `ui/src/skins/kilim.css` and `linen.css`: the rules of `.explorer-preview-panel`.
- `src/lib/explorerPanels.js`: `previewBars` is new. `src/lib/explorerWords.js`: X304 is new.
