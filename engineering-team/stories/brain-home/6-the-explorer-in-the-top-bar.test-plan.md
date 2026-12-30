# Test Plan: Story 6, The Explorer in the top bar

Story: `engineering-team/stories/brain-home/6-the-explorer-in-the-top-bar.md`
ADR: `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md`, the amendment for this story
Date: 2026-12-29
Status: Waiting for the owners' approval

## Coverage map

BB tests are in `test/brain-bar-and-linen.test.js`, and test h is in `test/brain-home.test.js`. BB1, BB2 and h were changed first and failed on the code this story started from. BB13 is new. It was written with the stylesheet's rules and failed when they were taken out. The last column names one fault put into the finished code and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1 | BB1, h: the links and their order, with Advanced off and on | no link: BB1, BB2, h. The link after Settings: BB1, BB2, h. Another address: BB1, BB2 |
| AC2 | BB2: in every state of the Explorer's gate its link alone is current, in its class and in `aria-current` | either one left out: BB2. `ExplorerFrame` naming another page: BB2 |
| AC3 | BB13: at each width from 320 to 699 px, with three links and four, the parts and gaps add up to no more than the window; type, height and the focus ring's distance from the word | the last step left out: BB13. The ring at its old place: BB13. Links 40 px high: BB13 |
| AC4 | BB13: an address that is shown has 58 px or more | the address kept with four links: BB13 |
| AC5 | BB4: the Explorer's earlier bar, element by element | unchanged, so not repeated here |

BB13 works from the width of each word as Chromium drew it. A change of font or type size needs those numbers measured again.

## Checked in a browser

Chromium against a stand-in for the server, with a 52-character address:

- Home, Connect, Settings, Advanced, the Explorer, a concept's page and Set up, at 320, 360, 390, 700, 820, 860, 1100 and 1440 px, in Light and Dark, with Advanced on and off, as owner and as admin (Set up as owner only): 416 pictures. In each the bar is 64 px high, no two parts overlap and none passes the window's edge, or the Explorer's own 760 px.
- Below the bar those pictures match the starting build's, apart from the soft shadow under the current link, which differs by at most 2 levels of 255.
- Off a brain, and for a guest, a customer and a signed-out visitor: 208 pictures. The largest difference is 2 levels, and the starting build drawn twice differs from itself by as much.
- Each link at rest, under the pointer and focused, on each of four pages, at 390 and 1440 px in both looks. Read from the pixels, the lowest word is 5.19:1 and the lowest focus ring 5.97:1.
- Tab goes from the logo to Home, Explorer, Settings, Advanced, the account button and then the page.
- From Home to the Explorer and back the document stays loaded, and the bar is in every painted frame at 64 px.
- axe-core at 390 and 1440 px finds what it found on the starting build, and nothing new.

## Not covered

- A running brain, a real phone, and any browser but Chromium.
- A screen reader.
- The admin's line in the Explorer's bar from 700 to 819 px. The browser check covers it, and no test in the suite does.

## How to run

```
node test/brain-bar-and-linen.test.js
node test/brain-home.test.js
```
