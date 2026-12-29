# ADR 0004: A skin on the page, and Linen for the Explorer and the sign-in page

**Status:** Proposed. The owners have not approved it. Decision 7 changes the design guide and needs their word.
**Date:** 2026-12-29
**Story:** `engineering-team/stories/tapestry-explorer-finish/6-the-explorer-and-the-sign-in-page-in-linen.md`

## Context

The Explorer and the sign-in page are to wear Linen, skin 2 of the Tapestry design system, while every other page of the app keeps its look. The Explorer's stylesheets read tokens declared on `.explorer`. A few places don't: literal values in the Explorer's stylesheets, inline styles in the design system's `Button` and `Card`, whose files are compared byte for byte with their source, and text drawn by the pictures.

Menus, dialogs and messages can be drawn outside the page's own root, so a class on `.explorer` would miss them.

## Decisions

### Decision 1: The look is an attribute on `<html>`
`data-skin="2"` on `<html>` is Linen. Light and Dark stay on `data-appearance`, which the appearance setting owns. With no `data-skin`, a page has the look it had before.

### Decision 2: One function chooses, and the two pages wear what it says
`ui/src/skins/skin.js` holds `skinFor(pathname)`, which answers `2` for `/explorer` and everything below it and for `/sign-in`, and nothing for any other address. An instance's kind or a person's choice would be a second argument there.

`ExplorerPage` and `SignIn` call `usePageSkin()`, which sets the attribute before the browser paints and removes it when the page goes. The module also sets it once as it loads, before React draws, so a first visit doesn't start in the earlier look. The ground that `ui/index.html` paints before any script runs is unchanged.

**Not taken:** a line in the script of `ui/index.html`, beside the one that sets `data-appearance`. It would cover that ground too, but the choice of page would then stand in two places.

### Decision 3: One stylesheet, and every rule in it needs the attribute
`ui/src/skins/linen.css` holds all of Linen. Every selector starts with `[data-skin="2"]`, so with the attribute absent no rule in it can match. The earlier stylesheets are unchanged, `explorer-tokens.css` and its generator included. Test LN1 holds the file to this.

Most of the look is the Explorer's own tokens with Linen's values. Some of those tokens are three bare numbers, which can't point at another token, so Linen's values are written a second time there, and LN7 checks that the two agree. `!important` stands only where a component writes a value inline.

### Decision 4: The fonts are files of the instance
Instrument Sans (one variable file, weights 400 to 700) and Red Hat Mono 500 are in `ui/public/fonts`, both under the SIL Open Font License. A private instance serves them before a sign-in, since the sign-in page uses them. They are declared under names no other stylesheet uses, so a browser fetches them on Linen's pages only.

### Decision 5: Linen's sizes, and what doesn't follow them
A page's name is 32 px at most, body text 15.5 px, the smallest text 13 px, a control 40 px. The main button of a page stays 44 px, and the sign-in page's is 48.

- **A control was 44 px in places** (story 4). At 40 px it still passes the 24 px minimum of WCAG 2.2 AA (2.5.8), and no longer reaches the 44 px of AAA (2.5.5).
- **Labels inside the drawn pictures stay at 11 and 12 px.** The script that draws them works out their boxes from those sizes.

### Decision 6: The pictures keep their colours for kinds
The drawn pictures give each kind of node and line its own colour (ADR concept-graphical-view/0001). Linen has one accent and no such set. Those colours stay. The sheet, the text, the selection and the focus ring round them are Linen's.

### Decision 7 (proposed): An exception in the design guide
Principles 12 and 13 of `product-team/guides/tapestry-explorer-design-guide.md`, and its section "Visual identity", hold the Explorer to the Brainstorm design system. **Proposed:** the Explorer in Linen takes its colours, corners, shadow, type and control sizes from the Tapestry design system, through the same tokens. Everything else in the guide stands: the parts, their order, their words, their states and their behaviour. The guide carries this as a proposal until the owners decide.

## Consequences

- A person goes from the launch page through sign-in to the Explorer in one look.
- Every instance's Explorer changes, a team instance's included. `skinFor` is where that would be narrowed.
- The top bar takes Linen's values and keeps its markup, its links and the Brainstorm wordmark.
- A new Explorer part that reads tokens gets Linen without more work. One that writes a colour of its own needs a rule in `linen.css`.
- A part's look is now decided in two stylesheets, so a change to an Explorer rule has to be looked at in Linen as well.
- **Firmware reinstall required?** No.
