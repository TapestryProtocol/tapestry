# A tapestry the graph holds with no record in the relay has a row in View Tapestries and no page

**Id:** 2026-12-05-tapestry-page-reads-the-relay-only
**Type:** bug
**Opened:** 2026-12-05 (tapestries #9, book tapestries-under-another-authors-concept)
**Status:** OPEN
**Done:** —

Since tapestries #9 the directory lists the tapestries the graph holds under another author's tapestry concept. `import nostr` records an event in the graph and stores nothing in strfry (BIBLE §6), so the import puts no record of such a tapestry in the relay. The tapestry's page (`ui/src/pages/tapestries/useTapestryGraph.js`) reads the element from the relay by address and shows "not found" for it.

The directory names the row from the graph and says in the row that the relay has no record and the page can't open. On staging on 2026-12-05 the one held tapestry also has a relay record, so no row is in this state there.

Fix shape: the tapestry's page reads the element from the graph when the relay has none. The graph's `json` tag value may be an `lmdb:` pointer, so this needs a server read that resolves it. It belongs with OPEN.md #136 stage 2 (the Tapestries pages' read source).

**Pointer:** engineering-team/decisions/tapestries/0009-the-graph-names-the-other-tapestries-it-holds.md, Consequences
