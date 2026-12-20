# Tapestry Explorer: the screens of "Concept headers only"

**What it is:** the screens of the second picture of a graph's tab "Picture", "Concept headers only", from its design round (Loom A11.34)
**Made:** 2026-12-19, from a saved read of the owner's instance made that day
**Where it is decided:** PRD D63 to D77; the design guide's entries "Count on a card" and "Concept headers only", and B22; the words file's section 5.21

This folder holds one page, `ConceptHeadersOnly.html`. It stands apart from the folder [tapestry-explorer-wireframes](../tapestry-explorer-wireframes/README.md), which holds round 3 of the canvas at the version engineering keeps (PRD D57) and does not change. The owner chose a page beside the design guide over a round 4 on the canvas (PRD D68), so this picture has no screen on the canvas.

- **How to open it.** The page opens on its own in a browser, with no canvas and no other file. It loads two fonts, Figtree and IBM Plex Mono, from Google Fonts, and falls back to the system's fonts when it is offline.
- **The strip.** A strip at the top picks one of fifteen states, Light or Dark, and 1440 or 760 px. The strip is the page's own control and no part of the Explorer. The design guide's section "Screen inventory" lists the fifteen states with their purpose.
- **Pressing in it.** In states 1 to 12 a reader can select a card, a line, a count or a card's own-line button, filter by name, hide a kind of line in the foot, zoom, and switch between "Fit all" and "Reading size". The preview panel opens on what is selected.
- **The values.** Concept names, lines, counts and routes are real, from the saved read of 2026-12-19. The tapestry "reading list" of state 12 is a declared sample. The concepts of the tapestry bot team come from round 3's R3-BotTeamPicture, because a tapestry's own list sits in the Tapestry LMDB, which no public read reaches. The page shows no web address, no key and no person's name.
- **What binds.** The design guide binds on how the picture looks and behaves, and the words file binds on every word. Where the page differs from them, they bind. The page sketches the frame around the picture card only roughly, and round 3 draws it. In a concept's preview the page draws only what this picture adds, and a note stands where the rest of a concept's preview goes (B14).
- **The layout is worked out.** The page carries its layout as data, worked out by the rules of the design guide's entry "Concept headers only" from the saved read. The build works the layout out in the Explorer by the same rules. On the whole graph the page's layout is 5,304 by 3,856 px, with 84 lines.

## Fingerprint

The SHA-256 of the page as this design round left it. `shasum -a 256` of a copy gives the same value.

| File | SHA-256 |
|---|---|
| `ConceptHeadersOnly.html` | `b397300b7be55b8d7237037ae01109e78ee893c502640f5cc9e533b3cbb6d202` |
