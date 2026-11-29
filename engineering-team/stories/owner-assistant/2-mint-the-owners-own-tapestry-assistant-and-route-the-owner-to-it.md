# Story 2: Mint the owner's own Tapestry Assistant when they ask for one, and route the owner to it

**Status:** Approved
**Created:** 2026-11-28
**Type:** Feature

## Background

ADR [owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (Loom G5.9) gives a Tapestry instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA). Story 1 (G5.9.a, on staging) readied the instance:
- the owner's concepts and curation are signed by the SBA whoever the owner's assistant is;
- customer code can't touch the owner's key slot;
- the lifecycle backup carries the owner's key.

This story is Loom G5.9.b, narrowed by the owner on 2026-11-28 (memo 142 on G5.9.b) to the server and the session. Today an owner who presses "create my assistant" is refused, because the lookup finds the startup key and answers that the owner already has one. Every surface that asks for "the signed-in person's assistant" gets the SBA for the owner.

After this story the owner can ask for a key of their own, and the surfaces that mean the owner as a person follow it. The surfaces that mean the owner's work on the instance keep the SBA, and so do those that mean the owner's scores. The scores move only in G5.9.c, so until then the score surfaces keep naming the key that actually signs the scores.

The owner's three decisions shape it:
- the rest of G5.9.b's original scope moved to G5.9.d (the SBA's own events on an owner-only page) and G5.9.e (the words on screen and Account Setup's offer);
- this story and its siblings ship to staging but aren't promoted to main before G5.9.c;
- a key already in the owner's slot, from a time the owner was added as a customer by hand, is adopted when the owner asks.

Who is affected: an instance's owner, from the moment they ask. Nobody else, and no instance on upgrade.

## User-facing description

As an instance's owner, I want to ask for a Tapestry Assistant of my own, so that my profile, relay list, Duty Menu, identification taggings and self-Map belong to an assistant that is mine and not the instance's. My curated lists, my concepts and my Trusted Lists stay the instance's, as they are now. I don't want my public Treasure Map, my scores page or my setup checklist to break while the move is half done.

## Acceptance criteria

- [ ] **AC-1: nothing changes until the owner asks.**
  - On an instance whose owner hasn't asked, every surface gives the owner the same key it gives today: the session's assistant, the My Assistant pages, the assistant roster and the instance's list of assistants.
  - That holds even when the owner's slot already holds a key, such as one from a time the owner was added as a customer by hand.
- [ ] **AC-2: the owner can ask, once.**
  - The owner signed in can ask for their own Tapestry Assistant, from the place admins and customers ask for theirs.
  - The first time, a new key is made in the owner's own slot, never in the SBA's.
  - Asking again is refused, saying the owner already has one, and naming its pubkey.
  - Nobody else can ask on the owner's behalf. An admin or a customer asking for themselves is unchanged.
- [ ] **AC-3: a key already in the owner's slot is adopted.** When the owner asks and their slot already holds a key, that key becomes their Tapestry Assistant. Nothing new is made, and the answer names its pubkey.
- [ ] **AC-4: once the owner has asked, the surfaces that mean the owner as a person follow their own key.**
  - These all give the owner's own key: the session's own assistant, and the My Assistant pages and their publish actions (profile, relay list, Duty Menu, identification taggings, self-Map).
  - The SBA's key is unchanged everywhere it means the instance: `/api/assistant/pubkey`, its handles and its signing.
- [ ] **AC-5: once the owner has asked, the owner's work still names the SBA.**
  - These still find and name the SBA-authored lists for the owner: the DList curation pages (My Curated DLists, a curated list's page, the curation panel) and the "My Assistant" author filter.
  - The assistant roster and the instance's list of assistants still give the SBA for the owner, since they match authored content to its person. ADR owner-assistant/0003 moved them here from AC-4, with the owner's approval.
  - A new curation entry on the owner's Map names the SBA.
  - The Trusted Lists opt-in card offers the owner the SBA and doesn't prompt them to replace it.
- [ ] **AC-6: once the owner has asked, the owner's scores and public Map don't break before G5.9.c.**
  - The owner's Scores page and Account Setup's activate step still read and name the key that signs the owner's scores, which stays the SBA until G5.9.c.
  - So does the score rows' provider when the owner builds their Treasure Map.
  - So re-signing the Map in between never points other readers at a key with no scores.

## Concepts touched

None. No concept, schema or firmware changes, and no wire format changes.

## Out of scope

- **The SBA's own profile, relay list, Duty Menu and self-Map on an owner-only page:** G5.9.d. Until then, once the owner has asked, nothing publishes the SBA's own events. That is part of why main is held.
- **The words on Avatar, the profile editor and Settings, and Account Setup's offer on a new instance:** G5.9.e.
- **Moving the owner's scores and Map's score rows to their own key, and the SBA's hand-over:** G5.9.c.
- **Undoing the ask, or retiring the owner's key.**
- **The docs:** memo 141 on G5.9.

## Open questions

None open. The owner settled the split, the main-branch hold and the adoption on 2026-11-28 (memo 142 on G5.9.b). How "the owner has asked" is recorded is the Architect's.

## Deviations

- **The UI's personal readers fall back.** They read `user.ownAssistantPubkey || user.assistantPubkey`, not `ownAssistantPubkey` alone. `AuthContext` always sets the first, so in the app the fallback never fires. A caller holding the older user shape, as about a dozen existing suites' fixtures do, keeps today's behavior.
- **`getOwnAssistantPubkeyFor` takes an optional pubkey-only fallback** (`deps.getAssistantPubkeyFor`). The attention hub and setup status already hold the work key's pubkey, so they look it up once and read no private key. That keeps the existing sentinels that count those lookups, and the one that bars key reads from `attention.js`.
- **The classification never fails on the own lookup.** If reading the owner's slot throws, `user-classification` answers the work key in both fields.
- **The self-Map keeps the old reading when the instance names no SBA.** "The instance's own Map" falls back to "the viewer is the owner". A real instance always names its SBA.
- **Two older sentinels were re-aimed in Phase 4,** in the Tester's lane, as commit `d23726fd3`. `assistant-identification-tags-page` S2 now pins `targetPubkey` to `ownAssistantPubkey`. `assistant-shared-categories` S4 accepts the work key handed to the Trusted Content check. Each pinned the old field name for what now has to mean the owner's own key, or their work key.
- **The profile editor's ask panel** says only what is needed to ask. Its words are G5.9.e's.
- **The ask has a lock of its own** (`askLocks` in `src/utils/assistantKeys.js`). ADR 0003 Decision 3 put it "under `provisionAssistantKeyOnce`'s per-pubkey lock". The owner's branch of provision-key returns before `provisionAssistantKeyOnce` is reached, so the two locks never guard the same slot, and the behavior is the one the ADR meant: two asks at once mint one key (Q4). Recorded at the first review's request (non-blocking 1).

## Linked artifacts

- Decision: [ADR owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md), and [owner-assistant/0002](../../decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md) (the authoring lookup this builds on)
- Loom task: G5.9.b (memo 142)
- ADR: [owner-assistant/0003](../../decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md)
- Test plan: [2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.test-plan.md](2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.test-plan.md)
- Review: [reviews/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md](../../reviews/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md)
