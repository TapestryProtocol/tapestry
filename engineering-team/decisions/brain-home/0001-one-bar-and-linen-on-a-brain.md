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

## Amendment for story 6 (2026-12-29): the Explorer is a link in the bar

**Status:** Proposed. The owners have not approved it.
**Story:** `engineering-team/stories/brain-home/6-the-explorer-in-the-top-bar.md`

The bar's links are now Home, Explorer, Settings, and Advanced where it is turned on. In the Explorer its own link is the current one, on every address under `/explorer`. This replaces the sentence in story 2's AC1 that no link is marked there. `ExplorerFrame` already passed `current="explorer"`, so only `BrainTopBar` changed. The other tools stay under Advanced.

### Room for a fourth link

At 14 px the four words are 216 px wide. With the mark and the account button that is 288 px, which leaves 32 px for every gap in a 320 px window. `linen-brain.css` makes room in this order:

1. The address is not shown where fewer than about 60 px are left for it. Before, it shrank to a few letters and then to nothing.
2. Under 400 px, four links have less padding: 6 px, then 4 px under 380 and 2 px under 344.
3. Under 360 px with four links, the bar's gaps and side margins shrink too.

The rules read the number of links with `:has()`, since Advanced is a choice and three links need none of steps 2 and 3. They name the four pages and leave the Explorer out: it is never narrower than 760 px, so on a phone it has the room. Under 400 px the focus ring moves from inside the padding to the link's edge, clear of the letters.

**Not taken:** leaving out the mark at the narrowest widths. Its link goes to the same place as Home, and without it the words could stand 8 px apart at 320 px. It would take the logo off the bar there, which is for the owners to decide.

A second look for this bar has to make the same room, with its own type. Test BB13 adds up Linen's, and KB9 Kilim's.

## Amendment 1 (2026-12-29): Kilim for the same bar and pages

**Status:** Proposed. The owners have not approved it.
**Story:** `engineering-team/stories/brain-home/3-kilim-for-a-brains-pages-the-stylesheet.md`

### A stylesheet beside `kilim.css`, as Decision 4 has one beside `linen.css`

`ui/src/skins/kilim-brain.css` holds Kilim's rules for the brain's bar and its four pages. Every selector starts with `[data-skin="1"]` and names a part of those pages. `kilim.css` declares the values it reads.

`kilim.css` styles the Explorer's earlier bar by its class, `explorer-top-bar`, and everything else in the Explorer by `.explorer`. On a brain the bar inside the Explorer is `brain-top-bar`, so only the second group reaches it: a thread under each link, and a focus ring made for the page's ground. The new file therefore writes the bar's rules on `header.brain-top-bar`, which outweighs those, and covers the account menu in all five places. The bar is the same whichever of the two files comes first.

### The page in view is cut out of the bar

Its link has the ground's colour, as the open tab has on the design system's top bar. The links stand side by side, so the focus ring is drawn inside each one. Its colour depends on what the link is filled with, since no one of Kilim's violets reaches 3:1 on the black bar, the yellow link and the pointer's fill.

### What the wiring needs

- `BrainTopBar` imports `kilim-brain.css`, and `kilim.css` comes after the Explorer's stylesheets, as Decision 4 says for Linen. `kilim.css` then loads last and sets the page's font again, so one heavier rule in `kilim-brain.css` asks for figures of one width.
- `BrainTopBar` picked the logo by Light or Dark. It now goes by the bar's ground: the version for dark grounds in Light, where the bar is black, and the plain one in Dark, where it is yellow. The small mark goes the same way. By Light or Dark alone the name and rows would have 1:1 on the black bar and 1.41:1 on the yellow one.
- KB8 held that nothing used the file. Story 4 wires it, and KB8 now holds where it is brought in.

- **Firmware reinstall required?** No.
