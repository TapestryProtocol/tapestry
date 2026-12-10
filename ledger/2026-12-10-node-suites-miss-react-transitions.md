# The Explorer's node suites cannot see React's or the router's runtime behavior, and its browser runs fill inputs at once

**Id:** 2026-12-10-node-suites-miss-react-transitions
**Type:** meta
**Opened:** 2026-12-10 (tapestry-explorer-read #2, review round 1)
**Status:** OPEN
**Done:** —

Story 2's review found two bugs that every suite passed.
- The filter box takes its value from the address, and react-router applies each address write inside `React.startTransition`. In a browser, fast typing drops keys, and a letter typed mid-text sends the caret to the end.
- A sort pressed on page 3 while its column reads replaces the rows shown with page 1.

`test/helpers/jsxRender.js` is not React: it applies an address write at once and runs no transition. So a page suite cannot see either bug. The Implementation browser run could have, but it set the filter box's value in one step and pressed sorts from page 1 only. The ADR's list of hand checks did not ask for typing key by key or for a control pressed mid-read away from page 1.

Related: OPEN.md row `2026-11-29-stateless-stand-ins-miss-ui-races`, where stand-ins with no state hid a race.

Fix shape:
- an ADR's hand-check list for a page with a text input names typing at full speed and an insertion mid-text;
- a hand check of anything that waits on a read presses it from a page other than the first;
- `test/helpers/jsxRender.js`'s header names the runtime behavior it does not model (transitions, a controlled input's caret), so a test plan knows to send those checks to the browser run.

**Pointer:** engineering-team/reviews/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md, Blocking 1 and 2, § Harness friction
