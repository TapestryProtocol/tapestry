# Story 6: Bring tapestry's docs in line with the owner's own Tapestry Assistant

**Status:** Approved
**Created:** 2026-11-29
**Type:** Doc

## Background

The owner-assistant book built what ADR [owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) decided: an instance's owner can ask for a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA). Stories 1 to 5 (Loom G5.9.a–e) are on staging.
- **Story 1:** the owner's work stays the SBA's.
- **Story 2:** the owner can ask for their own key.
- **Story 3:** the owner's scores move to it, and the SBA hands over.
- **Story 4:** the SBA's own events get an owner-only Settings tab.
- **Story 5:** each screen says which assistant it means.

The docs still describe one key. BIBLE §14 says "Owner's assistant = the Tapestry Assistant (TA)", §21 says the same, and §31's Scope paragraph says "the owner's is the TA" as a direction not yet built. §28 still says Open Ranking ranks by the startup key's columns. The two protocol drafts describe the TA's kind 10040 as both its self-Map and the instance's own Map, with no word for the owner's own key.

This story is Loom **G5.9.g**, from memo 141 on G5.9 and memo 144. It is ADR 0001's docs story, and the book's last acceptance-frame bullet: "BIBLE §§14, 21 and 31, Treasure Maps § 9.2 and Assistant Designation's note on instance identity describe the owner's own Tapestry Assistant as built."

The owner chose three things on 2026-11-29:
- **It is written now and built after G5.8.b.** G5.8.b renames TA to SBA across the BIBLE, so the docs use one set of words throughout. It waits on G5.8.b, as memo 141 planned. G5.9.c, the other thing memo 141 waited for, has shipped (TapestryProtocol/tapestry#223).
- **Its scope is every BIBLE and protocol passage the book made untrue,** not only memo 141's five targets and memo 144's four facts.
- **It has a Loom task,** G5.9.g, made the same day.

Who is affected: anyone who reads tapestry's docs to learn how an instance's keys work, people and Claudes alike. Nothing changes for anyone using an instance.

## User-facing description

As someone reading tapestry's docs, I want them to say how an instance's owner gets a Tapestry Assistant of their own, and what then stays with the instance's Second Brain Assistant, so that what I read matches what the code does.

## Acceptance criteria

Each is checked by reading the doc it names. The words are G5.8.b's: "the SBA" for the instance's own assistant, and "the owner's Tapestry Assistant" for the owner's own.

- [ ] **AC-1: BIBLE §31 says it as built.**
  - The Scope paragraph is ADR 0001 decision 5's text. On a multi-tenant instance, each person's instance-side delegate is their own Tapestry Assistant: an admin's or a customer's is the key kept under their pubkey, and so is the owner's once they have asked for one. Until then the owner's is the SBA's key.
  - The doctrine table gains a row for the owner's Tapestry Assistant: the owner's own delegate as a person, hot, kept in the slot named by the owner's pubkey, made when they ask. A person's Tapestry Assistant, the owner's included, is never the instance's "me": the first-person rule stays `authors:[SBA]`.
- [ ] **AC-2: BIBLE §14's Assistant Keys names both of the owner's keys.**
  - **The SBA:** the startup key, in `tapestry-assistant`.
  - **The owner's own Tapestry Assistant:** in the slot named by the owner's hex pubkey, recorded as theirs. It is minted, or a key already there is adopted, when the owner asks through `provision-key`. Asking never writes over a key file the instance can't read.
  - **The lookups, and what each gives the owner:**
    - `getAssistantKeys`, the key that does the owner's work and duties: the SBA;
    - `getOwnAssistantKeys`, their own Tapestry Assistant once they have asked;
    - `getAuthoringKeys`, the key that signs what they make on the instance: the SBA;
    - `getOwnerAssistantKeys`, always the SBA.
  - **The guards and the backup:** adding a customer refuses the owner's pubkey, and deleting one never removes the owner's slot. The lifecycle backup and restore carry both keys, the owner's with its record.
  - **The public pubkeys:** `/api/assistant/pubkey` is the SBA's, and `/api/owner/pubkey` also answers `ownAssistantPubkey` (memo 144).
- [ ] **AC-3: BIBLE §21's assistant entries** say that the owner has a Tapestry Assistant of their own once they ask, apart from the SBA, alongside the entries G5.8.b leaves.
- [ ] **AC-4: The docs say how the owner's scores move** (story 3):
  - from the ask to the hand-over, the owner's score run signs with both keys;
  - each run first asks `POST /api/owner-scores/hand-over` which keys sign, and the SBA signs too whenever that can't be answered;
  - the hand-over: once the owner's newest Map names their own Tapestry Assistant for rank and followers, gives the SBA no score, and their own key has landed scores, the SBA's self-Map is re-signed without its score self-entries, through its own switch, and only then does the SBA stop;
  - nothing is deleted: the SBA's old 30382s and its search columns stay;
  - Open Ranking and the Meilisearch loader follow the owner's own key from the hand-over on (§28's line on `ownerSuffix`);
  - House Search Defaults says so when its delegated signer is the SBA after the hand-over;
  - the owner's Treasure Map builder names their own key for scores only once its scores have landed.
- [ ] **AC-5: The docs say what /setup's activate step checks** for an owner who has asked: their own Tapestry Assistant, with a Map that still names the SBA read as moving. They also describe the activate page's move: one press and one signature, for that owner only, with everyone else still seeing the placeholder.
- [ ] **AC-6: BIBLE §11's API tables list the routes the book added or changed:**
  - `/api/owner-scores/hand-over` and `/status`;
  - the six `/api/sba/` routes, owner-only (story 4);
  - `provision-key`'s owner cases: mint, adopt, refuse, and an unreadable slot (story 2);
  - user-classification's `ownAssistantPubkey` and `ownKeyUnreadable`;
  - `/api/owner/pubkey`'s `ownAssistantPubkey`.

  `src/api/openapi.yaml` gains `/api/owner/pubkey`'s `ownAssistantPubkey`, which memo 144 found missing.
- [ ] **AC-7: Treasure Maps § 9.2, "Keys the observer runs" and "As a point of view".**
  - The SBA's kind 10040 is the instance's own Map, and its self-entries report what the SBA publishes.
  - The owner's Tapestry Assistant keeps a self-Map of its own, for the owner's duties.
  - No tag or kind changes.
- [ ] **AC-8: Assistant Designation § Relationship to instance identity** covers the owner's case. The owner's Map may leave the blanket `39998:dlist-header` entry and the per-DList curation entries with the SBA, which authors the owner's headers and curation. The owner's own Tapestry Assistant is their delegate as a person.
- [ ] **AC-9: The words people see are described where the BIBLE lists them** (memo 144, story 5):
  - the SBA's avatar label, "Second Brain Assistant";
  - the owner's own after the ask, "Tapestry Assistant of <owner>";
  - the SBA's own picture first, with the owner's as fallback, reversing ta-avatar/0001's order (ADR owner-assistant/0005 decision 1).
- [ ] **AC-10: Nothing says the old thing.**
  - **What must go:** no passage in the BIBLE or the two drafts says the SBA is the owner's only assistant, or that it signs the owner's scores after the hand-over.
  - **What stays:** records keep their words: ADRs, stories, reviews, audits, the ledger and closed handoffs.
  - **What it is not:** this story changes no wire format and no code.

## Concepts touched

None. No concept, schema, firmware or wire-format change. The protocol drafts change prose about who runs which key, never a tag or a kind.

## Out of scope

- **G5.8.b's own work:** renaming TA across the BIBLE, CLAUDE.md, AGENTS.md, OPERATIONS.md and `docs/`. This story builds on it.
- **Memo 140's words pass,** and the words left to it:
  - the activate page's three refusal lines;
  - /setup's step 1 and step 3 wording before the ask;
  - the hub's "shared entirely" scores row between the ask and the move.
- **The two findings ADR 0001 left out:** customers' Trusted Lists entries (OPEN.md row 188), and `getOwnerAssistantPubkey`'s last fallback.
- **The follow-ups story 3 filed:** OPEN.md rows `2026-11-29-activate-press-crosses-sign-in` and `2026-11-29-open-ranking-switch-before-columns`.
- **Brainstorm's side.**

## Open questions

**Settled by the owner on 2026-11-29, before drafting:**
1. **It waits on G5.8.b** (written now, built after), so the docs use one set of words.
2. **Its scope is everything the book made untrue** in the BIBLE and the two drafts, beyond memos 141 and 144's lists.
3. **It has a Loom task:** G5.9.g, unowned, waiting on G5.8.b and G5.9.c.

**Settled by the owner on 2026-11-29, at the planning gate:**
- **It is one story,** as Loom's one pull request has it. Splitting it into the BIBLE and OpenAPI first, then the two drafts, was the alternative.
- **It waits on its branch,** `G5.9.g-owner-assistant-docs`, pushed with no pull request until G5.8.b lands. A pull request that named G5.9.g and merged with only the story could close the task on Loom.

**For the Implementer (docs mode, no ADR):**
- Rebase onto G5.8.b's wording before writing. Where G5.8.b has made a §21 entry a pointer to CONCEPTS.md, add the owner's facts beside it rather than redefining the term.
- §16 "What's Been Built" may gain the book's line. §28 and §27 carry the search line.

## Linked artifacts

- Decision: [ADR owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (decision 5, Implementation notes story 4), and ADRs [0002](../../decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md) to [0006](../../decisions/owner-assistant/0006-the-score-run-asks-the-control-panel-which-keys-sign-and-the-sba-hands-over-through-its-own-switch.md) for what was built
- Loom task: G5.9.g (memos 141 and 144 on G5.9); waits on G5.8.b
- ADR: none (docs mode)
- Test plan: none (docs mode)
- Review: (filled in after Review phase)
