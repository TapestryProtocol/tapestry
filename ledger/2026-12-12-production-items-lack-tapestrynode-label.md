# On production, 148 of 466 list items lack the TapestryNode label, so the Explorer lists them as elements but cannot open their word pages

**Id:** 2026-12-12-production-items-lack-tapestrynode-label
**Type:** bug
**Opened:** 2026-12-12 (tapestry-explorer-read #6, its smoke test on production after TapestryProtocol/tapestry#421)
**Status:** OPEN
**Done:** —

**What was seen.** On 2026-12-12 at about 20:45 UTC, a Chrome session signed in on production opened the concept dog's Elements tab in the Explorer. The tab lists "Rover", linking to `/explorer/node/40f952d9-224a-4794-ba0a-48fc4ae23ab6?from=<dog>`. That word page reads "No node in this graph has this tapestryKey." (X49).

**Why.** The node holds that key and the name Rover, but its labels are only NostrEvent and ListItem. The word page's reads find a node by `MATCH (n:TapestryNode {tapestryKey: $key})` (`src/operations/catalog/graph/_word.js`, the node statement, as story 5 built it), so they answer `unknown-node`. The Elements read's list of elements does not need the label. Only its per-element lookup of sets does (`setsOf` in `list-elements.js`), so the tab lists the node and links to a page that cannot open it.

**How wide.** Read only, through production's public `POST /api/neo4j/query`, these list items lack the label:

| Instance | List items | Lacking the label |
|---|---|---|
| Production | 466 | 148 |
| Staging | 492 | 0 |

The ones sampled on production are firmware and older words, such as "JSON Schema", "Properties", "class thread initiation" and "relationship types for nostr". Staging has none, so a relabelling, or a newer import, ran there and not on production. Which one was not traced.

**Fix shape, the owner's call.** One option is a graph write on production that labels these items TapestryNode, as staging's are. That is a write on production, so it needs the owner's yes and a backup first. The other is a code change that lets the Explorer's word page open a node with a key but no TapestryNode label. That would be a product question for the Explorer's epic, since TapestryNode is what every Explorer read matches. Until either lands, an element without the label opens to X49 from the Elements tab. This is not a regression from story 6, whose read is never sent once the page read answers 404.

**Pointer:** the main checkout's `tmp/explorer-6/production/untagged-items.txt` (the two counts and a sample); story `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`, Evidence, "On production".
