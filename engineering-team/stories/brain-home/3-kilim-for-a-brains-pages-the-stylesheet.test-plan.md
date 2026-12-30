# Test Plan: Story 3, Kilim for a brain's pages, the stylesheet

Story: `engineering-team/stories/brain-home/3-kilim-for-a-brains-pages-the-stylesheet.md`
ADR: `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md`, Amendment 1
Date: 2026-12-29
Status: Waiting for the owners' approval

## Coverage map

The tests are in `test/brain-pages-kilim.test.js`. KB1 to KB8 failed before the stylesheet was written, and KB4, KB7 and KB10 failed before the rules for the list of admins were. The last column is a second check: one fault put into the finished code, and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC7 | KB1: every rule needs `data-skin="1"` and names a part of the brain's pages | a selector without the attribute: KB1 |
| AC6 | KB2: no colour, font, shadow, rounded corner or slant of its own, and no `--tp` value declared | a colour written out: KB2 |
| AC6 | KB3: each value it reads is one Kilim has. Once `kilim.css` is in the repo the list is compared with that file | a value Kilim lacks: KB3 |
| AC1, AC2 | KB4: each part `linen-brain.css` dresses, this file dresses | the inline error left out: KB4 |
| AC5 | KB5: text at 4.5:1 at rest, under the pointer, with the keyboard and with both, in Light and in Dark | the address in the ground's soft ink: KB5 |
| AC5 | KB6: the focus ring and the edge of a control at 3:1 in the same states | the current link's ring left in the bar's colour: KB6 |
| AC4 | KB7: what is on keeps its look under the pointer and differs from what is off, and a disabled control doesn't change | the chosen look given only at rest: KB7, KB5 |
| AC3, AC4 | KB10: the list of admins (story 5). A refused key shows on the field's edge in every state, the field is as tall as "Add the key", the short key is in the mono face, a waiting "Keep" has no line under it, each control on Settings looks as it does on Connect, and rows on a card have a line between them. None of this depends on whether `brain.css` or this file loads first | the refused edge left out, a taller field, the mono face left out, the line between rows left out, and "Add the key" left out on Settings: KB10 each time |
| AC7 | KB8: `BrainTopBar.jsx` alone imports the stylesheet, on the line after `linen-brain.css`, and a build that is present has its rules | the import left out: KB8 |
| AC1 | KB9: four links, the mark and the account button fit a bar 320 px wide | the closing rules for four links left out: KB9 |
| AC2 | KB11: figures stand in columns on Home, Connect, Advanced and Settings, though `kilim.css` sets the page's font again and loads later | the heavier rule left out: KB11 |

KB5, KB6 and KB7 also check the list of admins, on Connect and on Settings: the field, "Add the key", "Look again", "Remove", the question, "Keep", and the four buttons that can wait for an answer. With the guard for a waiting button left out, KB7 fails; with its words in the line's colour, KB5; with the ring in that colour, KB6.

## Changed tests

- LN6 (`test/tapestry-explorer-linen.test.js`) lists the files that may name a skin. It now has `kilim-brain.css`.

## Checked in a browser

Chromium against a stand-in for the server, with this file and `kilim.css` loaded into a built copy of the app: 612 pictures of 51 pages and states at 320, 390, 700, 820, 1100 and 1440 px, in Light and in Dark. They include a long address and name, a brain with nothing in it, an admin, and Advanced off and on.

- The bar is 64 px high in all 612. No page of the brain's own is wider than its window. The Explorer's page stays 760 px wide in a narrower one, as in Linen.
- axe-core finds no contrast fault. What it does find (headings, labels and landmarks in the older cards of Settings, and an empty table heading in the Explorer) is in the markup.
- Each control was drawn at rest, with the keyboard, under the pointer, with both, and pressed, at 1440 and 390 px, and the contrast was read from the pixels.
- Words, elements and their order are the ones Linen has, at 1440 px in Light and at 390 px in Dark.
- The bar and the menu have the same computed styles on Home and in the Explorer, whichever of the two Kilim files is loaded first.
- With the file loaded and Linen on, 590 of 612 pictures are the same file as without it. The rest differ as the same build drawn twice does.
- The list of admins was drawn later, in 912 more pictures: 76 states on Connect and Settings at the same six widths, in Light and in Dark. No page is wider than its window. axe-core finds no contrast fault at 390 or 1440 px. Read from the pixels, words are at 4.92:1 or more, and rings and edges at 5.2:1 or more. With both Kilim files loaded and Linen on, 452 of 456 pictures are the same file as without them, and the other four differ by at most 8 pixels, 2 steps of 255.

## Not covered

- Safari and Firefox, and a screen reader.
- A person choosing Kilim, and the logo's version, which story 4's test plan covers.

## How to run

```
node test/brain-pages-kilim.test.js
```
