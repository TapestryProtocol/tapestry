# Open Ranking can switch to the owner's own key's columns before they are loaded into Meilisearch

**Id:** 2026-11-29-open-ranking-switch-before-columns
**Type:** bug
**Opened:** 2026-11-29 (owner-assistant #3, Loom G5.9.c, review round 1, non-blocking 3)
**Status:** OPEN
**Done:** —

`handedOver` (src/api/owner-scores/index.js) needs only one 30382 by the owner's own key in local strfry, not its columns in Meilisearch.
- **How it happens.** The owner moves their Map by hand, in the Treasure Map editor, before their own key's first set has loaded. Or their own key's Meilisearch load fails.
- **The effect.** Open Ranking sorts on `wot_rank_<own>`, nostr-search drops a sort on a field that isn't sortable, and results come back unranked, every rank 0, until a load succeeds.
- **How likely.** The activate page offers the move only once the scores have landed, and the loader runs right after the publisher in the same pipeline, so the window is narrow.

Fix shape: also require the column to exist. `src/api/_shared/povStatus.js` already reads `fieldDistribution`.

**Pointer:** engineering-team/reviews/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md, round 1, non-blocking 3
