# Epic: owner-assistant

**Created:** 2026-11-28
**Status:** Active

## Goal

Give a Tapestry instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA), as ADR [owner-assistant/0001](../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) decides. The startup key stays the SBA. The owner's key is minted when the owner asks, and kept in the slot named by the owner's pubkey. What serves the owner as a person moves to it: their scores, their Map's score rows, and the assistant's own events. What the owner does on the instance stays the SBA's. The ADR answers Loom decision task G5.9, drafted from proposal P-167.

This epic realizes every bullet of book [engineering-team/audits/owner-assistant/book.md](../audits/owner-assistant/book.md).

## Why it matters

On every instance today, one key is both the owner's personal assistant and the instance's own voice. Its kind 10040 mixes two observers' views (Treasure Maps § 9.2). The owner is the one person on an instance without an assistant of their own. David's glossary of 2026-11-28 has every instance hold many personal Tapestry Assistants and one SBA.

## Stories

Each story is numbered by its Loom letter: G5.9.a is story 1, G5.9.b story 2, and so on. On 2026-11-28 the owner narrowed G5.9.b to the server and session, and split the rest into G5.9.d and G5.9.e (memo 142 on G5.9.b). The same day the owner held main until G5.9.c lands. The docs story, which ADR 0001 calls its story 4, waits as memo 141 on G5.9 and takes the number of its Loom letter when it gets one. It became G5.9.g and took 6, its place in this list, so G5.9.f is story 7.

1. Pin the owner's work on their instance to the SBA, and guard the owner's key slot (G5.9.a). Done, on staging.
2. Mint the owner's own Tapestry Assistant when they ask for one, and route the owner to it (G5.9.b). Done, on staging.
3. Move the owner's scores and Treasure Map to their own Tapestry Assistant (G5.9.c) ([story](../stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md)). Done; reaches staging with its PR.
4. Give the SBA's own events an owner-only page (G5.9.d), in Settings ([story](../stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md)). Done, on staging.
5. Say which assistant each screen means, and offer the owner their own in Account Setup (G5.9.e) ([story](../stories/owner-assistant/5-say-which-assistant-each-screen-means.md)). Done, on staging.
6. Bring tapestry's docs in line (memo 141; after G5.8.b and story 3).
7. Close the SBA page's review notes: two surviving mutants, W5's posters, and the Alert after an SBA-tab publish (G5.9.f) ([story](../stories/owner-assistant/7-close-the-sba-pages-review-notes.md)). Done, on staging (TapestryProtocol/tapestry#230).
8. Let an owner reach Account Setup's offer of their own Tapestry Assistant from /setup, before the ask (G5.9.h) ([story](../stories/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.md)). Done; reaches staging with its PR.

**Main is held:** none of stories 2, 4 and 5 is promoted to main before story 3 has landed.
