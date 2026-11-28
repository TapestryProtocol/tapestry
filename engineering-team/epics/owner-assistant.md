# Epic: owner-assistant

**Created:** 2026-11-28
**Status:** Active

## Goal

Give a Tapestry instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA), as ADR [owner-assistant/0001](../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) decides. The startup key stays the SBA. The owner's key is minted when the owner asks, and kept in the slot named by the owner's pubkey. What serves the owner as a person moves to it: their scores, their Map's score rows, and the assistant's own events. What the owner does on the instance stays the SBA's. The ADR answers Loom decision task G5.9, drafted from proposal P-167.

This epic realizes every bullet of book [engineering-team/audits/owner-assistant/book.md](../audits/owner-assistant/book.md).

## Why it matters

On every instance today, one key is both the owner's personal assistant and the instance's own voice. Its kind 10040 mixes two observers' views (Treasure Maps § 9.2). The owner is the one person on an instance without an assistant of their own. David's glossary of 2026-11-28 has every instance hold many personal Tapestry Assistants and one SBA.

## Stories

Each story is numbered by its Loom letter: G5.9.a is story 1, G5.9.b story 2 and G5.9.c story 3. The docs story, story 4, waits as memo 141 on G5.9 for a Loom subtask of its own.

1. Pin the owner's work on their instance to the SBA, and guard the owner's key slot (G5.9.a).
2. Mint the owner's own Tapestry Assistant when they ask for one, and route the owner to it (G5.9.b).
3. Move the owner's scores and Treasure Map to their own Tapestry Assistant (G5.9.c).
4. Bring tapestry's docs in line (memo 141; after G5.8.b and story 3).
