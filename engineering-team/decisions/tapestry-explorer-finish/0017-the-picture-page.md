# ADR 0017: The Picture page's arrangement and its phone form

**Status:** Proposed
**Date:** 2027-01-01
**Stories:** `engineering-team/stories/tapestry-explorer-finish/27-the-picture-page.md`

## Context
A graph's Picture tab grew by one picture at a time. ADR `tapestry-explorer-concept-headers-only/0001` put the choice of picture as links in the card of each picture, and ADR `graph-graphical-view/0001` put its zoom and kinds of line over the drawing. Each picture so draws its own title, choice and filter, and the three do not agree on where the legend and the zoom are. Every other tab of a graph has its words and its filter in the left column (ADR 0007), and the concepts page fits a phone (ADR 0009).

## Decisions (proposed, waiting for the owners' approval)

### Decision 1: The page holds the title, the choice and the filter, and a picture holds the picture
`PicturePage.jsx` draws one `PageColumns` for its three pictures. The top of the content is a row: the title "Picture" and the picture's line at the left, the choice of picture at the right. The row is not part of a picture, so it stays when another one opens, and focus stays on the button that was pressed.

The choice is a group of `<button aria-pressed>`, named by the title. It takes the shape of `explorer-several`, which is the one shape the design has for both kinds of choice. A press pushes the address the link had, so Back and a copied address work as before. A button can't be opened in a new tab, as a link can.

The filter's text belongs to the page too. It is `FilterBox`, which the concepts page has in the same place. A picture tells the page when it is drawn (`onReady`), since the filter shows only then, as before. The text is kept with the address it was typed for, so another picture or graph starts empty.

### Decision 2: One order under every picture
Legend, zoom, relationship types, trust controls, the sentence on how to use the picture, and the link to the table. `PictureZoom.jsx` draws the zoom for every picture. On the Picture tab the four are the small outlined buttons of the design, always there, and in the first two pictures the one in effect of "Fit all" and "Reading size" is marked with `aria-current`. Pressing it sets that view afresh. On the pages of a concept and a word they stay the text buttons they were.

"Graphical View" of a graph has no list of samples: its buttons for the kinds of line carry the samples, so they are its legend. It gains "Reading size", which draws it at full size about the middle of the view, because the other two pictures have it. The views of one concept and one word do not.

### Decision 3: A graph's picture stands on the page's ground
"Graphical View" had a card round it in the two looks, because its card was not directly in the column. All three pictures now stand on the ground, and the picture alone has a frame. The kinds of line then need no ground of their own in Kilim, which ADR 0014 gave them for the pale card.

The rules for this hang on `explorer-graph-picture`, a class only the Picture tab uses. The Health Audit borrows `explorer-picture-card` and `explorer-picture-head`, and the pages of a concept and a word use the same parts, so no rule of those classes changes.

### Decision 4: The phone form is the one the concepts page has
In one column the order is words, choice, filter, picture, then what stands under it. Every state of the page has the mark of ADR 0009, which takes away the least width of 760 px. Nothing in the picture changes: it scrolls in its own box, as it does in a narrow column today.

The preview is a sheet in one column, as on the concepts page. It stands under the node or line that was pressed, as it stands under a row there, so what was chosen stays in view over it. It never starts outside the picture's box. Focus goes back to what was pressed. `PanelsContext.jsx` already keeps the last control pressed, and takes it as the sheet's opener on this page alone, so the three pictures are not touched and the pictures of a concept and a word keep the preview they had.

### Decision 5: The pictures of one concept and one word change only their order
Their legend comes first and their zoom second, under the picture. They keep their look, their words and their least width.

## Consequences
- `PictureCard` no longer draws a choice, a line or a filter. It has a title only on the pages of a concept and a word.
- A reader can no longer open another picture in a new tab from the choice.
- No request to the server is added or changed, and no word is added.
- **Firmware reinstall required?** No.

## Implementation notes
- `ui/src/pages/explorer/{PicturePage,PictureCard,PictureFoot,PictureZoom,GraphPicture,HeadersPicture,GraphGraphical,WholePicture,ConceptGraphical,WordGraphical,ConceptGraphCanvas,PanelsContext}.jsx`, `ui/src/pages/explorer/{useTellReady,useSheet}.js`.
- `ui/src/pages/explorer/{explorer.css,explorer-graphical.css}`, `ui/src/skins/{kilim.css,linen.css}`.
- `test/tapestry-explorer-picture-page.test.js`, `test/registry.js`.
