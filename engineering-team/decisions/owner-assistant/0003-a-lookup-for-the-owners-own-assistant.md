# ADR 0003: The owner's own Tapestry Assistant gets a lookup of its own, and the old lookup keeps naming the SBA for the owner

**Status:** Accepted (by the owner, 2026-11-28, with the story correction to AC-4 and AC-5). Amendment 1 accepted by the owner, 2026-11-28.
**Date:** 2026-11-28
**Story:** `engineering-team/stories/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md`

## Context

Story 2 (Loom G5.9.b, narrowed by the owner in memo 142) lets the owner ask for a Tapestry Assistant of their own. Code was read on `staging` at `a3ad7af8d`. The stack was not reachable from this worktree, and the story touches no concept.

**ADR 0001's plan for the routing.** ADR [owner-assistant/0001](0001-the-owner-gets-a-tapestry-assistant-of-their-own.md)'s decision 4, step 4 says: "`getAssistantKeys(owner)` returns the owner's slot when it holds a key, and the startup key otherwise." Every reader of the session's assistant would then follow the owner to the new key, except those that are pinned.

**Who reads the session's assistant.** Each reader was traced and sorted by what it means.
- **Personal** (the owner as a person):
  - server: publish-profile, status and provision-key (`src/api/assistant/index.js:223,401,506`), the relay list (`relayListPublish.js:114`), the Duty Menu (`dutyMenuPublish.js:102`), identification taggings (`identificationTaggings.js:138`), the avatar (`avatar.js:190`), the self-Map (`selfMap.js:186,201` and `selfMapPublish.js:308`), and Account Setup's "account" step (`src/api/setup/status.js:168`);
  - UI: the My Assistant pages and their gates (`ui/src/pages/assistant/OutboxRelays.jsx:58`, `DutyMenu.jsx:78`, `ProfileChecklist.jsx:87`, `AssistantTreasureMap.jsx:134`, `IdentificationTags.jsx:150,197`), the hub's gate (`actions.js:327`), the personal menu links (`avatarMenuLinks.js:96,117`, `Header.jsx:95`, `BrainstormUserMenu.jsx:110`, `BrainstormSearch.jsx:520`), the attention and setup contexts (`AssistantAttentionContext.jsx:36,42,79`, `SetupStatusContext.jsx:35`, `useAssistantSetupState.js:33,59`), Create Account's "done" state (`createAccountState.js:27`, `CreateAccount.jsx:217`), and the profile page's "This is your assistant" banner (`UserDetail.jsx:59`).
- **Authoring** (the owner's work on the instance):
  - the "My Assistant" author filter (`ui/src/utils/viewerAuthorScope.js:28,47,59`);
  - the DList curation panels and the Map entries they write (`DListCurationPanel.jsx:36`, `CuratedDListDetail.jsx:45`, `MyCuratedDLists.jsx:27`, `CurateHereOffer.jsx:48`);
  - the Trusted Lists card (`TlOptInCard.jsx:34`);
  - the roster and the instance's list of assistants (`src/api/assistant/roster.js:47`, `assistantKeys.js` `listInstanceAssistants`). These feed the Concepts dictionary's authors (`conceptsDictionary.js:107-119`), Shared Concepts' "Mine" (`ActiveBTags.jsx:138,326`) and adoption's owner mapping (`src/api/adoption/index.js:415`).
- **Scores:** the Scores page and its route (`Scores.jsx:31,111`, `src/api/assistant/scores.js:98`), the activate step (`setup/status.js:190-192,262`), the Map builder's `30382:*` rows (`create-unsigned-kind10040.js:56,80`) and the NIP-85 info (`info.js:99`).
- **Mixed:**
  - the attention hub runs personal checks and the Trusted Content check from one key (`attention.js:329`, `trustedContent.js:50-71`);
  - the My Assistants list's `local` row feeds the Treasure Map editor's and the Dictionary's pickers (`myAssistants.js:175`);
  - the Map tags panel's local badges (`TreasureMapTagsPanel.jsx:33,124`);
  - the Map editor's relay hints and local markers (`treasure-map/Index.jsx:768`, `editTreasureMap.js:209-215,258`).

**What the key store keeps.** `SecureKeyStorage.storeRelayKeys` writes only `pubkey`, `npub`, `privkey`, `nsec` and `createdAt`, and `getRelayKeys` returns only those (`src/utils/secureKeyStorage.js:178-185,221-227`). `getStoredPubkey` reads the outer envelope without decrypting the private fields (`:273-286`).

**The story's own constraints.**
- Nothing changes until the owner asks, even with a key already in the owner's slot (AC-1).
- Such a key is adopted when the owner asks (AC-3).
- After the ask, the owner's work and scores keep naming the SBA until G5.9.c (AC-5, AC-6).

**One correction to the story.** As first written, AC-4 listed "the roster and the instance's list of assistants" with the personal surfaces. The trace shows both map authored content to its person: Dictionary authors, "Mine", adoption. The owner's authored content is the SBA's, so they belong with AC-5. Moving them is a story change for the owner to approve at this gate (Implementation notes, the story).

## Options considered

### Decision 1: where the owner's two assistants are told apart

**Option 1A: as ADR 0001 says.** `getAssistantKeys(owner)` follows the owner to their own key once they have asked. Every authoring, scores and mixed reader above, about fifteen, is then pinned to the SBA by hand.
- For: the old name means "the person's own Tapestry Assistant" everywhere, as ADR 0002's header comment says.
- Against: the default moves under every reader at once. A reader missed in the census silently starts naming the owner's own key for the owner's work or scores, and on the Map that is published to every reader. The mixed readers each need two keys anyway.

**Option 1B: a lookup of its own.** `getOwnAssistantKeys(pubkey)` gives the owner's own Tapestry Assistant once the owner has asked, and otherwise exactly what `getAssistantKeys` gives. `getAssistantKeys` keeps naming the SBA for the owner. The personal readers, about fifteen, switch to the new lookup.
- For: it fails safe. A reader missed in the census keeps today's behavior, the SBA, and an authoring or scores reader needs no change. G5.9.c later moves the scores readers, by name.
- Against: `getAssistantKeys` stops meaning "the person's own Tapestry Assistant" for the owner. It means "the key that does a person's work on this instance". The header comment and ADR 0002's wording change to say so. And it supersedes the mechanism of ADR 0001's decision 4, step 4. The outcome is unchanged: what moves and what stays is decision 2's.

### Decision 2: how the instance records that the owner has asked

**Option 2A: a role in the key's own record.** The owner's slot record carries `role: 'owner-assistant'`. `storeRelayKeys` keeps that one optional field, from an allow-list, and the read paths return it. It travels with the key through every backup and restore, because the lifecycle backup copies the file's bytes (ADR 0002 Decision 3). A key in the slot without the role, such as a customer key from earlier, is not routed until the owner asks.

**Option 2B: a marker in settings** (`settings.json`). The lifecycle backup doesn't carry settings, so a restore would bring back the owner's key without the marker. The owner would quietly fall back to the SBA until they asked again.

**Option 2C: a marker file beside the key.** The backup would need another optional member and another manifest field for something the key's own record can hold.

### Decision 3: what asking answers when the slot already holds a key without the role

**Option 3A: 200 `{ created: false, adopted: true, pubkey, npub }`.** The key becomes the owner's, and the answer says so.

**Option 3B: 409**, as for a key that already exists. But this ask changes state, and a 409 reads as a refusal.

## Decision

We chose **1B, 2A and 3A.**

1. **`getOwnAssistantKeys(pubkey, deps)` and `getOwnAssistantPubkeyFor(pubkey)`** join the lookups in `src/utils/assistantKeys.js`.
   - **For the owner:** when the owner's slot (their hex pubkey) holds a record with `role: 'owner-assistant'`, they give that key. Otherwise they give what `getAssistantKeys` gives, which is the SBA for the owner.
   - **For anyone else:** exactly what `getAssistantKeys` gives.
   - **`getAssistantKeys`, `getAssistantPubkeyFor`, `listInstanceAssistants`, `getAuthoringKeys` and the SBA lookups don't change.**
   - **This supersedes ADR 0001's decision 4, step 4**, the routing sentence. What moves and what stays is still decision 2's, and G5.9.c moves the scores readers to `getOwnAssistantKeys` by name.
   - **The header comment** of `assistantKeys.js` (ADR 0002) is reworded. `getAssistantKeys` is the key that does a person's work and duties on this instance, the SBA's for the owner. `getOwnAssistantKeys` is their own Tapestry Assistant. `getAuthoringKeys` is the key that signs what they make.
2. **The ask is recorded in the key's record.**
   - `storeRelayKeys` keeps `role` when it is one of the allowed roles, so far only `'owner-assistant'`, and drops anything else.
   - `getRelayKeys` returns it.
   - A new `getStoredRole(account)` reads it from the outer envelope, as `getStoredPubkey` does, without decrypting the private fields.
   - The lifecycle restore copies the role: `restoreOwnerAssistant` passes on what the backup's record holds.
3. **Asking**, at `POST /api/assistant/provision-key` with the owner's session, through a new `askForOwnAssistant(owner)` under `provisionAssistantKeyOnce`'s per-pubkey lock:
   - **an empty slot:** mint a key, store it with the role, and answer 200 `{ created: true, pubkey, npub }`;
   - **a key without the role:** re-store that same key with the role, and answer 200 `{ created: false, adopted: true, pubkey, npub }`;
   - **a key with the role:** refuse 409, as today, naming its pubkey.

   Both writes go through a scratch folder and a rename, as `restoreOwnerAssistant` does, so the slot is never half written. Admins and customers keep today's path. Nobody can ask on the owner's behalf: the route takes the session's pubkey only.
4. **The personal readers switch, and the others stay.**
   - **Server:** publish-profile and status (`index.js`), relay list, Duty Menu, identification taggings, the avatar, the self-Map's gather and publish, and the setup "account" step use `getOwnAssistantKeys` / `getOwnAssistantPubkeyFor`.
   - **The self-Map:** it reads "is this the instance's own Map", and the owner branch of its upkeep (`scheduleIntervals` and `readUpkeep`, `selfMap.js:138-185`), (`instanceMap: Boolean(isOwner)`, `src/lib/self-map/index.js:535` and `src/api/assistant/selfMap.js:340`) as "is this key the SBA", not "is this the owner".
   - **The attention hub:** its identity checks (profile, relay list, Duty Menu, taggings, self-Map) use the own key. Its Trusted Content check keeps `getAssistantPubkeyFor`, since what it compares (the Map's scores, lists and concepts) is the owner's work and scores.
   - **The session:** `user-classification` adds `ownAssistantPubkey`, the own key's pubkey. It equals `assistantPubkey` for everyone but an owner who has asked. `AuthContext` passes it on, and the UI's personal readers above read it.
   - **Left alone:** every authoring, scores and mixed reader keeps `assistantPubkey`, and so the SBA. That includes the My Assistants list's `local` row and the Map editor and tags panel, which ask "which keys are this instance's". The SBA is still the one that does the owner's duties until G5.9.c.

## Consequences

- **AC-5 and AC-6 hold by construction.** No authoring or scores reader changes. The owner's public Map keeps naming the SBA for scores and curation, whatever the owner does on the new key's pages.
- **A reader missed in the census fails safe.** It keeps naming the SBA. The worst case is a personal page that still shows the SBA's state, never a work or Map write under the wrong key.
- **There are two names to learn.** `getAssistantKeys` no longer reads as "your own assistant" for the owner. The header comment, BIBLE §14 (story 6, the docs) and G5.9.c say which is which.
- **Once the owner has asked, nothing publishes the SBA's own events.** The My Assistant pages act on the new key. That is G5.9.d, and part of why main is held.
- **G5.9.c's work is explicit.** It switches the scores readers (Scores, activate, the `30382:*` rows, NIP-85 info, the hub's Trusted Content for scores) to `getOwnAssistantKeys` and hands over as ADR 0001's decision 4 says.
- **Firmware reinstall required?** No. No concept, schema or wire-format change. The key record gains one optional field that older code ignores.

## Implementation notes

- **`src/utils/secureKeyStorage.js`:**
  - `ROLES = ['owner-assistant']`;
  - `storeRelayKeys` puts `role` in `keyData` only when `keys.role` is in `ROLES`;
  - `getRelayKeys` returns `role` when the record has one;
  - `getStoredRole(account)` mirrors `getStoredPubkey`.
- **`src/utils/assistantKeys.js`:**
  - `OWNER_ASSISTANT_ROLE`, `getOwnAssistantKeys(pubkey, deps)` and `getOwnAssistantPubkeyFor(pubkey, deps)`;
  - `askForOwnAssistant(owner, deps)`: mint or adopt, scratch and rename, returns `{ created, adopted, keys }` or `{ exists, keys }`;
  - the header comment.
  - `deps` lets tests stand in for the store and the owner, as `getAuthoringKeys`'s do.
- **`src/api/assistant/index.js`:**
  - provision-key: for the owner, `askForOwnAssistant` under the per-pubkey lock, with answers per Decision 3;
  - publish-profile's and status's `getAssistantKeys` become `getOwnAssistantKeys`.
- **Server readers:** `relayListPublish.js`, `dutyMenuPublish.js`, `identificationTaggings.js`, `avatar.js`, `selfMapPublish.js` and `selfMap.js` (gather, plus `instanceMap` from "is the SBA") use the own lookup in their default deps. So do `attention.js` (identity checks only) and `src/api/setup/status.js` (the "account" step only).
- **`src/api/auth/getUserClassification.js`:** `ownAssistantPubkey` in each signed-in answer.
- **UI:** `ui/src/context/AuthContext.jsx` carries `ownAssistantPubkey`, defaulting to `assistantPubkey` when absent. The personal readers in Context switch to `user.ownAssistantPubkey`. `Scores.jsx` and every authoring and mixed reader stay.
- **`src/operations/catalog/lifecycle/_identity.js`:** `restoreOwnerAssistant` passes the backup record's `role` to `storeRelayKeys`.
- **The story:** AC-4 drops "the assistant roster and the instance's list of assistants", and AC-5 gains them, as they map authored content to the person. The owner approves that with this ADR.
- **Tests (Phase 3):**
  - the store keeps and drops roles;
  - before the ask, nothing changes, even with a role-less key in the slot;
  - mint, adopt and refuse, with a lock test;
  - each personal route's default uses the own lookup;
  - the session carries `ownAssistantPubkey`;
  - the UI's personal readers read it;
  - a sentinel that the authoring and scores readers still read `assistantPubkey` / `getAssistantPubkeyFor`;
  - a backup round trip keeps the role.

## Out of scope

- **The SBA's own events on an owner-only page:** G5.9.d.
- **The words on Avatar, the profile editor and Settings, and Account Setup's offer:** G5.9.e.
- **Moving the scores readers:** G5.9.c.
- **The My Assistants list naming both of the owner's keys as this instance's, and the Map editor offering the right one per category.** Not needed while the SBA does all of the owner's duties. G5.9.c is the first time it matters.
- **Undoing the ask.**

## Amendment 1: asking never writes over a key file the instance can't read

**Status:** Accepted (by the owner, 2026-11-28). The owner chose to refuse, at the review's gate.
**Why:** Story 2's [first review](../../reviews/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md), blocking 1. `getRelayKeys` answers null both for an empty slot and for a file it can't decrypt (`secureKeyStorage.js` `getFromEncryptedFile`'s catch). So Decision 3 as built treated an unreadable file as empty, minted a key and renamed it over the old bytes. That breaks AC-3, ADR 0002 Amendment 1's "Nothing unreadable is deleted" for this same slot, and invariant 4. It is reachable. An owner who asked, and whose master key later changed, reads as "not asked", is offered the ask again, and pressing it destroys their key.

### Options

- **Refuse (chosen).** The ask writes nothing and says why. The repair is a lifecycle restore, which already handles an unreadable owner's slot: it sets the old file aside and puts the backup's key in place (ADR 0002 A2). The owner's assistant identity never changes behind their back.
- **Set aside and mint.** Rename the old file to `<owner hex>.json.unreadable-<id>`, as the restore does, then mint. The owner gets an assistant at once, but it is a different key from the one they had, and nothing they signed before follows it.

### Decision

Decision 3 gains a fourth case, checked first:

- **A slot file that exists but doesn't read as a key:** it doesn't parse, doesn't decrypt under this instance's master key, or holds no pubkey and private key. The ask writes nothing: no scratch folder, no rename, no role. The route answers **409** `{ success: false, code: 'owner-key-unreadable', error }`. The error says the slot holds a key this instance can't read, and that restoring a backup repairs it. It names no pubkey, since none was read.

So the four cases are:

| The owner's slot | The ask | The answer |
|---|---|---|
| no file | mints, stores with the role | 200 `{ created: true, pubkey, npub }` |
| a file that doesn't read as a key | writes nothing | 409 `{ code: 'owner-key-unreadable' }` |
| a key without the role | re-stores that key with the role | 200 `{ created: false, adopted: true, pubkey, npub }` |
| a key with the role | writes nothing | 409, naming its pubkey, as today |

- **How the ask tells "no file" from "unreadable".** `SecureKeyStorage` gains `hasStoredFile(account)`. It answers whether `<account>.json` exists in the store's folder, and reads nothing. The ask's check is "a file exists, and `getRelayKeys` gave no key with a pubkey and a private key". Changing `getRelayKeys` to throw would move every other caller, so it isn't changed.
- **The lookups don't change.** An unreadable slot has no readable role, so `hasAskedForOwnAssistant` says no. `getOwnAssistantKeys` then gives the SBA, as before the ask. That is ADR 0003's fail-safe direction. The owner's personal pages show the SBA's state until a restore repairs the slot. Nothing is written under the wrong key.
- **Adopting keeps the key's `createdAt`** (review non-blocking 5). `storeRelayKeys` takes an optional `createdAt`, an ISO string. The ask passes the adopted record's. A new key, or a call without it, is stamped now, as today.

### Consequences

- **AC-3 holds as written:** "nothing new is made" whenever the slot holds a key, readable or not.
- **The owner learns of an unreadable slot only by pressing the ask.** The editor offers the ask because the status says "not asked", then shows the refusal's error. Saying so before the press is part of the editor's words, which are G5.9.e's.
- **No new state, and no firmware.** The record and the lifecycle backup are unchanged.

### Implementation notes

- `src/utils/secureKeyStorage.js`: `hasStoredFile(account)`, and `storeRelayKeys` keeps a valid `keys.createdAt`.
- `src/utils/assistantKeys.js` `askForOwnAssistant`: the unreadable case first, returning `{ unreadable: true }` with nothing written. The adopt path passes `createdAt`.
- `src/api/assistant/index.js` provision-key's owner branch answers the 409 above. The ADR's per-pubkey lock wording stays as built: the ask has its own lock (`askLocks`), recorded as a story Deviation.
- **Tests (Phase 3):**
  - a slot file stored under another master key survives the ask byte for byte, with no scratch folder left, and the route answers 409 `owner-key-unreadable`;
  - a file that isn't JSON is treated the same way;
  - the owner's lookups still give the SBA for that slot;
  - adopting keeps `createdAt`.
