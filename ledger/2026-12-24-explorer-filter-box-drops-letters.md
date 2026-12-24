# The Explorer's filter box can lose letters when keys come with almost no gap between them

**Id:** 2026-12-24-explorer-filter-box-drops-letters
**Type:** bug
**Opened:** 2026-12-24 (the review of graph-health-audit #1)
**Status:** OPEN
**Done:** —

Typing "plain 12" with no delay between keys in headless Chromium lost letters in 1 of 8 tries on the Concepts table and in 2 of 8 on the whole graph's "JSON Schemas and Property Trees". At 60 and 100 ms a key, with the processor slowed 4 to 6 times, neither table lost any. So a person typing is unlikely to meet it, but a script, a password manager or a dictation tool might. It is in the shared table and is older than that story.

The cause was not looked for. A likely place is how the box follows the address: `typeInBox` and `boxFollows` in `src/lib/explorerTable.js`, called from `ui/src/pages/explorer/ExplorerTable.jsx`. A fix needs a test that types with no delay.

**Pointer:** `engineering-team/reviews/graph-health-audit/1-json-schemas-and-property-trees.md`, finding 5
