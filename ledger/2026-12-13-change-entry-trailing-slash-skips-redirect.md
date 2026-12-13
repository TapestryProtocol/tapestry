# A change entry's Relationships address with a trailing slash shows an empty page instead of moving to its Overview

**Id:** 2026-12-13-change-entry-trailing-slash-skips-redirect
**Type:** bug
**Opened:** 2026-12-13 (tapestry-explorer-connections #2, review round 6, TapestryProtocol/tapestry#439)
**Status:** OPEN
**Done:** —

**What was seen.** Story tapestry-explorer-nodes #2 (A11.15) gives a change entry no Relationships tab: at `/explorer/node/{key}/relationships`, `NonWordShell` in `ui/src/pages/explorer/WordPage.jsx` moves to the entry's Overview. It compares the pathname exactly, so `/explorer/node/{key}/relationships/`, with a trailing slash, misses the move. The router still matches the `relationships` child, so the page shows the entry's head and "Advanced" over an empty body.

**Where it comes from.** Staging's own code does this, before and after story tapestry-explorer-connections #2. That story's guard (`nodeAddressOf` in `src/lib/explorerAddress.js`) drops empty segments and answers `open` for `{key}/relationships/`, as it does for `{key}/relationships`, so it doesn't move the address either. Round 6 of that story's review found this by reading the code; it wasn't run on staging.

**Fix shape, not decided.** Either compare the pathname without a trailing slash in `NonWordShell`, or test the matched route rather than the pathname. A third option is for the guard to drop a trailing slash after a tab. Whichever is chosen, a rendered case in `test/tapestry-explorer-non-word.test.js` should pin it.

**Pointer:** `ui/src/pages/explorer/WordPage.jsx` (`NonWordShell`); `engineering-team/reviews/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md` (round 6, finding 2); story `engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md`.
