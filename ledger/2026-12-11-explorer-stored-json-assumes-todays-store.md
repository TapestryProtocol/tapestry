# The Explorer's "Stored JSON" tab assumes today's store: two of its lines change when the Tapestry LMDB gets the pointer and two tables

**Id:** 2026-12-11-explorer-stored-json-assumes-todays-store
**Type:** docs
**Opened:** 2026-12-11 (Loom A11.31, the owner's answer to the Tapestry Explorer PRD's open question 12)
**Status:** OPEN
**Done:** —

**What was seen.** The owner kept three places for a word's JSON in the Explorer's "Advanced", on the tab "Stored JSON": the json tag node, tapestryValue and the Tapestry JSON (PRD D55). Two lines of those cards describe the store as it is today:

- RA8, on the tapestryValue card: "In Neo4j: this node's tapestryValue property, as stringified JSON." Under ADR tapestry-lmdb-protocol/0001 (Decisions 2 and 7), a large tapestryValue lives in the Tapestry LMDB's value table, and the node points to it (`lmdb:<tapestryKey>`, Loom A10.54.c). The card would then show the pointer as "text that is not JSON".
- RA9, on the Tapestry JSON card: "In the Tapestry LMDB, under this node's tapestryKey." Under the same ADR the Tapestry JSON is the tapestryCache, in the cache table, and the value table sits under the same tapestryKey.

A third change follows the move of a word's JSON from its json tag node into tapestryValue (the handoff doc's question 6). The json tag node's card then shows what the tag still holds, a signed record's JSON as received or nothing. Which place the word's mark reads then is the PRD's open question 32.

None of this is built, and neither is the Explorer's story 18 (Loom A11.18), so nothing is wrong today.

**Fix shape.** Whichever lands second, the Explorer's story 18 or the build of the pointer, the two tables or the move into tapestryValue, brings the words file's RA8 and RA9, and the tapestryValue card's reading of a pointer, in line with the other. Then close this row.

**Pointer:** `product-team/prd/tapestry-explorer.md`, open question 12 and D55; `product-team/stories-queue.md`, story 18's notes; `engineering-team/epics/tapestry-lmdb-protocol.md`, "To come".
