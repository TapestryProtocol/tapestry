# The property node `definition` of *tapestry glossary entry* has no type in its Tapestry JSON, so that concept's JSON Schema fails "Its property tree and it match"

**Id:** 2026-12-22-definition-property-node-lacks-word
**Type:** cleanup
**Opened:** 2026-12-22 (node-reduction-verdict #1, review round 1)
**Status:** OPEN
**Done:** —

On david.tapestry.ninja, the JSON in that property node's `json` tag has no `word` block. The derive step drops JSON without one, so the Tapestry JSON the Tapestry LMDB holds for the node says nothing of its type. The Explorer's "Node reduction" tab then shows one field that differs, for every entry of the glossary. It is the only one of the 470 property nodes there with this gap (read-only, 2026-12-21).

**Fix shape:** give the node's JSON a `word` block, then derive its Tapestry JSON again. That changes the owner's graph, so it waits for their word.

**Pointer:** ADR `engineering-team/decisions/done/node-reduction-verdict/0001-can-this-word-be-reduced.md`, "The design tried on real data" and "Consequences"
