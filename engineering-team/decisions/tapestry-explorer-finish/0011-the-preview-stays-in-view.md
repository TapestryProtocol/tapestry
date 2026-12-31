# ADR 0011: The preview stays in view, and opening it moves nothing

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/tapestry-explorer-finish/19-the-preview-stays-in-view.md`

## Context
A docked preview is an item of the page body's flex row, at its top. It scrolled away with the page. ADR 0007 Decision 4 also counted a docked panel as window taken away, so opening a preview could put the left column over the content or the whole page in one column. ADR 0010 Decision 2 ended that for a concept's and a word's page.

This record amends ADR 0007 Decision 4 and ADR 0010 Decision 2 for every page with a left column.

## Decisions

### Decision 1: A docked preview is sticky, and its height is measured
`position: sticky` leaves the panel in the page's flex row, so its column and its width still come from the layout at every width and zoom. A fixed panel would need both worked out by hand, again on each change of the page beside it.

CSS can't know two things: how high the bar is, since its links wrap in a narrow window, and how much of the window is left under the panel's upper edge. `useDocked.js` measures both when the page scrolls, when the window changes and when the bar changes size. It sets `top`, 16 px under the bar, and `max-height`, so that the panel ends 24 px above the window's lower edge, as far as the page's own padding. The panel scrolls inside itself, and a scroll that reaches its end doesn't go on to the page.

A preview that floats over the page, in a window under 1024 px, does the same. It was placed at the page's top right corner, out of sight for a row far down. It is now sticky too. A negative margin as wide as the panel and its gap leaves the page its whole width. Its right edge is the page's own, as a docked one's is.

### Decision 2: The arrangement follows the window alone, and the row is put back
`pageArrangement` takes the window's width and nothing else. The content beside a preview gets narrower, so its rows get higher and those above the pressed row push it down. `useStill.js` notes where the row stands before a preview opens or closes, and scrolls the row's own box and then the window until it stands there again, before the browser paints.

A row that is out of view can't be held for a reader who sees something else, so the row in the middle of the window is held then. In a picture it is the whole picture. Where a page ends too soon to scroll that far, the content gets the missing room at its end until the preview closes.

### Decision 3: "Sits under" gives way in a narrow list of concepts
With the column kept beside the content, a list of concepts has 483 to 670 px beside a preview in a window of 1301 to 1440 px. "Sits under" then took five to seven lines a row and pushed "Preview" out of the box. In a box of 700 px or less beside a docked preview that column is not shown, by a container query. The preview says where its concept sits.

### Decision 4: Closing gives focus back, and Escape closes from inside
"Close" took focus with it, so the next Tab began at the top of the page. A preview beside or over the page now gives focus back to the control that opened it, as the sheet does (ADR 0009 Decision 4). A picture doesn't name the node that was pressed, so the last control pressed on the page is remembered. When the control is gone, focus goes to the page's heading. The window doesn't scroll for it, since closing moves nothing (Decision 2). Focus that is elsewhere on the page stays there.

Escape closes such a preview while focus is inside it. It closed a floating one from anywhere, with a form or a chooser on the page included, and a docked one never. The sheet is as it was. A list that floats beside an open preview closes when focus isn't in the preview.

## Options not taken
- `position: fixed`, for the reason in Decision 1.
- The browser's own scroll anchoring. It holds whatever is first in the window and not the pressed row, it doesn't work in every browser, and it can't scroll a page that is too short.

## Consequences
- The columns of a concept's tables were already scrolled sideways beside a preview (ADR 0010 Decision 7). The Nodes table and a list of concepts now have less room than before in a window of 1301 to 1636 px.
- A reader who sorted by "Sits under" doesn't see that column while a preview is open.
- **Firmware reinstall required?** No.

## Implementation notes
- Under `ui/src/pages/explorer/`: `useDocked.js` and `useStill.js` are new. `PanelsContext.jsx`, `PageColumns.jsx`, `PreviewPanel.jsx`, the Nodes tables, the lists of concepts and `explorer.css` changed.
- `src/lib/explorerPanels.js`: `dockedPreview` is new, and `pageArrangement` takes less.
