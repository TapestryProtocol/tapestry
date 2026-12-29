# ADR 0001: One bar and Linen on a brain

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-29
**Story:** `engineering-team/stories/brain-home/2-one-bar-and-linen-on-a-brain.md`

## Context

`BrainTopBar` is the bar of Home, Connect, Advanced and Settings. The Explorer draws its own in `ExplorerFrame`, with the Brainstorm wordmark as its way home (ADR tapestry-explorer-read/0009). The Explorer and the sign-in page wear Linen by address (ADR tapestry-explorer-finish/0004), and Linen on the other four pages depends on more than the address: `/` is Brainstorm search on an install that is not a brain.

`BrainModeContext` already knows whether the install is a brain, and keeps the last answer in the browser for each address.

## Decisions

### Decision 1: `BrainTopBar` draws the bar, and the Explorer hands it two things

`BrainTopBar` takes `note`, a line before the account button, and `menu`, props laid over the account menu's own. On a brain `ExplorerFrame` mounts it with an admin's role line and the menu props it already had. Off a brain `ExplorerFrame` draws its earlier bar, with the same menu props, so the menu is described once.

On a brain this replaces the wordmark link of ADR tapestry-explorer-read/0009. Off a brain that decision stands.

The word "Explorer" and the owner's "Your instance" are not in the brain's bar. An admin's line is, since it says something the rest of the bar doesn't.

The bar stays at the top of the window while the Explorer scrolls, as the earlier one did. `explorer.css` says so, for the Explorer alone.

### Decision 2: The logo is the drawing the launch page shows

`ui/public/brand` holds four files: the Tapestry logo and its small mark, each with a version for dark grounds. The launch page has the same logo inline and the same small mark as its icon. Test BB7 compares the shapes and the colours, so the two pages can't drift apart.

The logo is 36 px high, and 32 px in a window of 860 px or less, as on the launch page. Under 700 px the bar has no room for the name, and a `<picture>` shows the mark at 32 px. The small mark is drawn heavier than the full one for sizes up to 32 px.

The repo's top-level `brand/` still holds the earlier logo. Bringing it up to date is a separate decision for the owners.

**Not taken:** the SVG inline, as the launch page has it. The bar would then hold the drawing in the app's script, where a file is fetched once and kept.

A private brain serves these files to a signed-in reader only. The bar is drawn for an owner or an admin, so `src/lib/readAccess.js` is unchanged.

### Decision 3: `skinFor` still chooses, and now asks whether the install is a brain

`skinFor(pathname, onBrain)` answers `2` for `/`, `/connect`, `/advanced` and `/settings` when `onBrain` is true. The four pages pass `usePageSkin` the same condition that makes them draw the brain's page, so the bar and Linen come and go together.

As it loads, `skin.js` reads the answer the browser kept, with the function `BrainModeContext` uses. A browser that holds "yes" wears Linen from the app's first drawing. One that holds nothing has the earlier look until the install answers.

A browser that holds "yes" for an install that is no longer a brain starts in Linen and leaves it when the answer comes. It showed the brain's loading line in that time before this change as well.

### Decision 4: A second stylesheet

`ui/src/skins/linen-brain.css` holds the rules for the brain's bar and its four pages. `linen.css` keeps the values, the fonts and the Explorer's rules. Every selector in the new file starts with `[data-skin="2"]` and names a part of the brain's pages, so it can reach neither the sign-in page nor the Explorer beyond its bar.

Settings has older cards that read `--bsp-*` tokens. The file gives those tokens Linen's values, and has rules for the sizes, corners and inline styles no token reaches.

`BrainTopBar` imports this file. It does not import `linen.css`: the app is one bundle, `BrainTopBar` loads early in it, and `linen.css` has to come after the Explorer's stylesheets to win over rules of equal weight.

### Decision 5: An edge stands on the sheet's colour

Linen's edge reads 3.3:1 on a white sheet and 2.8:1 on the pale top of the ground. A button or field with an edge on the ground is therefore filled with the sheet's colour, as the Explorer's choices are. BB12 holds the file to it.

## Consequences

- A person sees one bar and one look from sign-in on.
- A new page of a brain needs its address in `skin.js` and a call to `usePageSkin`.
- A change to the bar now shows in the Explorer too.
- The first two stops of the Tab key both go to Home: the logo, then the link.
- **Firmware reinstall required?** No.
