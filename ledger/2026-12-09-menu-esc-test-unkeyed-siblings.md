# The account menu's Esc test can fail a correct build that draws a button before the account button

**Id:** 2026-12-09-menu-esc-test-unkeyed-siblings
**Type:** cleanup
**Opened:** 2026-12-09 (tapestry-explorer-read #1, Test Design)
**Status:** OPEN
**Done:** —

`test/tapestry-explorer-menu.test.js` U3 presses Esc and checks that focus returns to the account button. The render harness (`test/helpers/jsxRender.js`) builds a tree with no element identity, so the suite's fake document gives each element a place: its type, its key and its rank among siblings of that type and key. An element that carries an object ref keeps its node when its place moves.

One correct build still fails U3: while the menu is open it draws another button before the account button, puts no ref on the account button, and returns focus through `document.querySelector`. The fake document then reads the account button as a new element, so focus looks lost. A checker built it on purpose (`closeokdoc`); no build so far draws such a button, and the ADR's menu does not.

Fix shape: the harness keeps React's slot for each child, a `{cond && <x/>}` hole included, so siblings of one type keep their identity when another appears before them. The fake document can then key on the slot.

**Pointer:** `test/tapestry-explorer-menu.test.js` (the fake document, U3); `test/helpers/jsxRender.js` (`expand`, which drops empty slots).
