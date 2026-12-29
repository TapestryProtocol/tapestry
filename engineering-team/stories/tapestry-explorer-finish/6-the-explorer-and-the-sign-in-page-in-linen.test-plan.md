# Test Plan: Story 6 — The Explorer and the sign-in page in Linen

**Story:** `engineering-team/stories/tapestry-explorer-finish/6-the-explorer-and-the-sign-in-page-in-linen.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0004-a-skin-on-the-page-and-linen.md`
**Date:** 2026-12-29
**Status:** Waiting for the owners' approval

## Coverage map

All eight tests are in `test/tapestry-explorer-linen.test.js`. On staging `9e1bbda30` with the test file alone, all eight fail: there is no stylesheet, no `skin.js`, and no page that wears a skin. The last column is a second check: one fault put into the finished code, and what the test said.

| Criterion | Test | With one fault put in |
|---|---|---|
| Without the attribute, nothing changes | **LN1**: every selector of `linen.css` starts with `[data-skin="2"]`, inside media queries too, and the file holds no `@import` or `@layer` | a rule on `.explorer .x`: named |
| | **LN2**: Linen's font names appear in no other file | a rule for `.bsp-page` in `styles.css`: named |
| The fonts come from the instance | **LN3**: every `url()` is one of the two files in `ui/public/fonts`, both are whole woff2 files, and the read gate serves them before a sign-in | an address on another host, then the earlier gate list: both named |
| Linen on every Explorer page and on sign-in; no other page changes | **LN4**: `skinFor` answers `2` for `/explorer` and below and for `/sign-in`, and nothing for every other route `App.jsx` declares | `skinFor` answers `2` always: every route named |
| From the first paint; before or after a visit | **LN5**: loading the module sets the attribute; a page sets it when it opens and removes it when it goes | no call at load, then no removal: both named |
| No other page changes | **LN6**: only `ExplorerPage` and `SignIn` call `usePageSkin`, only `ExplorerFrame` and `SignIn` import `linen.css`, and only `skin.js` sets the attribute | the call taken out of `ExplorerPage`: named |
| Readable text and visible focus | **LN7**: each token kept as three bare numbers equals the Linen value it stands for, in both looks | one number changed: named |
| | **LN8**: 4.5:1 for text and 3:1 for a control's edge, in both looks | a lighter soft text: four pairs named |

## Harness changes
- `test/helpers/jsxRender.js` answers `useInsertionEffect`, as it answers `useLayoutEffect`.
- Seven Explorer suites and `sign-in-return` give their stand-in for `<html>` a `setAttribute` and a `removeAttribute`.

## Changed tests
- **P30** (`test/tapestry-explorer-page.test.js`) said that nothing sets a class or an attribute on the document element. It now says that `data-skin="2"` is set there and nothing else is.
- **`read-access-gate`** and its fixture `always-open.json` list the two new fonts among the files a private instance always serves.

## Checked in a browser
Chromium against a stand-in for the server, with the graph's operations run on an in-memory graph: 107 pages and states with everyday data and with extreme data (a very long name, an unbroken key, a one-letter name, no rows, one row, seven-figure counts).

- **Attribute absent.** The computed style of every element, over 856 page loads at 760 and 1440 in light and dark, matches the build this story started from on 855. The other, a drawn picture, matched on each of four repeats. Of 1,498 pictures, 1,296 are the same file. Of the 202 others, 200 differ by a few levels of colour at most; the last two caught a drawing before it settled and a table at another scroll position, and matched on each of four repeats. The starting build compared with itself differs in the same way, in 138 of 856.
- **Attribute present.** 1,498 pictures at 760, 820, 1100 and 1440, in light and dark, and at 200% zoom. axe-core finds no contrast fault on the Explorer or the sign-in page. It does find faults in the markup (an empty table heading, heading order, content outside a landmark, a label that differs from the visible text), on as many pages as before this story. Tab reaches 8,131 stops in dark and each shows its focus; on a drawn picture the ring is on the node's shape. Moving inside the app between `/`, `/explorer`, `/sign-in` and `/settings`, and back, puts the attribute on and takes it off. Under 760 the Explorer keeps its width of 760 and scrolls sideways, as before; the sign-in page fits 390.

## Not covered
- A running instance, and any browser but Chromium.
- A screen reader.
- How a page looks. No test in this repo opens a browser, so a change that only looks wrong passes.

## How to run

```
node test/tapestry-explorer-linen.test.js
```
