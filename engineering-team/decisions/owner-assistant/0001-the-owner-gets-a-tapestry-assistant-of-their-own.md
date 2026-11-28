# ADR 0001: The startup key stays the SBA, and the owner gets a Tapestry Assistant of their own when they ask for one

**Status:** Proposed
**Date:** 2026-11-28
**Story:** none. This ADR answers Loom decision task G5.9, drafted from proposal P-167. Its plan is [docs/loom/G5.9.md](../../../docs/loom/G5.9.md). Its decider accepts it by merging it.

Code was read on tapestry's `staging` at `07dd5ed49` (2026-11-28). This ADR uses the words of ADR [assistant-terms/0001](../assistant-terms/0001-the-instances-own-assistant-is-its-second-brain-assistant.md): the **SBA** is the instance's own assistant, and a **Tapestry Assistant** is always someone's. "The startup key" is the key `setup/create_nostr_identity.sh` makes at first startup, kept in SecureKeyStorage as `tapestry-assistant`. Today it is both the SBA and the owner's Tapestry Assistant.

## Context

G5.8 named the two roles apart and kept them one key. David's glossary entries of 2026-11-28 make them two assistants: "Each Brainstorm or Tapestry instance will typically create and hold the nsec for multiple personal Brainstorm Assistants or Tapestry Assistants; however, there is only one SBA per instance." This ADR decides how the owner gets their own.

What bears on the choice:

- **How the owner reaches the startup key.** `getAssistantKeys` sends the owner's pubkey to the startup key and everyone else to a key kept under their own hex pubkey (`src/utils/assistantKeys.js:20-26`). `getAssistantPubkeyFor`, `listInstanceAssistants` and the owner's session `assistantPubkey` (`src/api/auth/getUserClassification.js:26`) go the same way. Code that means the instance calls `getOwnerAssistantKeys` or `getOwnerAssistantPubkey` instead, which always return the startup key.
- **What the startup key signs as the instance, directly.** These calls never route, so they stay with the SBA whatever routing does:
  - normalize writes and firmware install (`src/api/normalize/index.js:94-118`, `src/firmware/install.js:307`);
  - concept dispositions (`src/api/concept/selfDeclare.js:98-102`, `bDisposition.js:139-145`);
  - Trusted Lists, kinds 30392 to 30395, for whoever asks for them (`src/api/trustedList/index.js:45-53`, signed at :156);
  - export nostr's letters (`src/operations/catalog/export/nostr.js:234-242`);
  - the generic signer, `signAs: "assistant"`, owner-only (`src/api/strfry/commands/publishEvent.js:56-80`).

  Many readers find the instance's own events by this key: author filters such as `src/firmware/install.js:1154` and `src/api/trustedList/index.js:414`, and handles composed as `39998:<SBA>:<slug>` such as `src/firmware/target.js:281-368` and `src/lib/event-tagging/handles.js:11-17`.
- **What the startup key signs for the owner, through routing.** These follow `getAssistantKeys(session)`, so for the owner they reach the startup key:
  - the assistant's own events: profile (`src/api/assistant/index.js:223`), relay list (`relayListPublish.js:114`), Duty Menu (`dutyMenuPublish.js:102`), self-Map (`selfMapPublish.js:308`), and its identification tagging of its person (`identificationTaggings.js:138`);
  - concepts and curation: Dictionary new and edit concept (`src/api/adoption/newConcept.js:169`, `editConcept.js:75`), DList curation headers, copies and deletions (`src/api/dlist-curation/index.js:246`, `update.js:361`), and list-header dispositions (`src/api/list-headers/myAssistantDisposition.js:128`);
  - the provider in the owner's Treasure Map. The owner signs the kind 10040, but its `30382:*` rows name `getAssistantKeys(owner)` (`src/api/export/nip85/commands/create-unsigned-kind10040.js:56`).

  For an admin or a customer, the same routes sign with that person's own key.
- **The owner's scores are signed directly.** The owner's kind-30382 Trusted Assertions are signed with `getOwnerAssistantKeys` (`src/algos/nip85/brainstorm-publish-kind30382.js:195`, `publish_kind30382.js:188`, `publish_nip85_30382.js:37`). Their `d` is the scored user's pubkey, so each one's address is `30382:<startup key>:<user>`, and a new key's would be new addresses. Meilisearch keeps the owner's scores in `wot_*_<first 8 of the startup key>` columns (`src/algos/nip85/loadScoresIntoMeilisearch.js:38,49`), and Open Ranking's search sorts on them (`src/api/open-ranking/search.js:35`). In Neo4j the owner's scores are plain `NostrUser` properties, with no assistant pubkey in them (BIBLE §27). So changing routing alone would split the owner's Map from their scores: the Map would name the new key while the startup key went on signing.
- **The instance counts the owner's concepts as its own.** Its views count a header as "mine" when the startup key wrote it (`src/api/adoption/index.js:53`, `ui/src/utils/conceptStateFilter.js:65`), as BIBLE §31's first-person rule says. The owner's curated lists are headers the startup key wrote, with curation copies it filed, and the owner's Map entries for them name it (Assistant Designation, § Per-DList curation entries).
- **Trusted Lists are signed by the startup key whoever asks for them, while the opt-in card puts the signed-in person's own assistant on their Map** (`ui/src/pages/grapevine/TlOptInCard.jsx:27-34`, OPEN.md row 188). For the owner the two are one key today.
- **The startup key's kind 10040 mixes two observers today.** Treasure Maps § 9.2 says so: "The TA's kind 10040 is both its self-Map and the instance's own Map", and read as a point of view it "mixes two observers' views".
- **How keys are kept.**
  - **Slots:** each slot is a file in `/var/lib/brainstorm/secure-keys`, named by its slot (`src/utils/secureKeyStorage.js:296-302`). A key kept under the owner's hex pubkey needs no change to the store.
  - **Overwrites:** the store has no overwrite guard of its own. `POST /api/add-new-customer` checks only the customer list (`src/api/customers/commands/add-new-customer.js:42-56`) before `createSingleCustomerRelay` writes the slot (`src/utils/customerRelayKeys.js:57-98`). Deleting a customer removes their slot by default (`src/utils/customerManager.js:472,676`). The owner could be added as a customer by hand.
  - **Backups:** the lifecycle backup carries only `tapestry-assistant.json`, the master key and the admin list (`src/operations/catalog/lifecycle/_identity.js:19-21`), so a key in any other slot is not backed up.
- **How a person gets a key on request.** `POST /api/assistant/provision-key` admits the owner, an admin or an active customer. It mints into the caller's own slot and answers 409 when a key exists (`src/api/assistant/index.js:504-512,530-566`). For the owner it always answers 409, because routing finds the startup key. The UI shows the button only to admins and customers (`ui/src/config/avatarMenuLinks.js:83`).
- **Setup already checks the owner's Map against their assistant.** Account Setup's "activate" step is done when the owner's kind 10040 names their assistant for `30382:rank` and `30382:followers` (`src/api/setup/status.js:191-195`).
- **ADR 0015's literal pubkey isn't the startup key.** P-167 and G5.9 say the startup key's handles include "the handles ADR 0015 keeps on a literal pubkey". In fact the `LEGACY_*` literal (`82b75e47…`) is one development machine's key from before that ADR. Every instance composes the `tag`, `nostr-user-tag` and `tag-pinning` handles on it (`src/api/profile-tags/index.js:49,59-61`, `ui/src/utils/publishTagPin.js:47-48`). On any other instance it never named the startup key, and neither option below touches it.

## Options considered

### Decision 1: which key stays the SBA

**Option 1A: the startup key stays the SBA, and the owner's Tapestry Assistant is a new key.**

- For: everything the instance has signed keeps its author: its headers and every handle built on them, its firmware, its brain writes, its Trusted Lists and its letters. `BRAINSTORM_RELAY_PUBKEY` and `/api/assistant/pubkey` keep meaning the SBA. BIBLE §31's first-person rule, `authors:[SBA]`, keeps answering. Admins and customers already have keys of their own, so this makes the owner one more case of the same thing.
- Against: the owner's scores and their Map's provider rows change author.

**Option 1B: the startup key becomes the owner's Tapestry Assistant, and a new SBA is minted.**

- For: the owner's scores and Map keep their author.
- Against: the instance's own key changes. Every header would be re-signed under new handles, and the `z` tags of items already filed under the old handles would point at headers the instance no longer writes. Every author filter and handle builder would be re-pointed, and firmware reinstalled. §31's "me" would move to a new key.

### Decision 2: what moves to the owner's Tapestry Assistant, and what stays with the SBA

**Option 2A: everything that routes moves, as routing already says.** It would move the owner's concepts and curation too. The instance would stop counting the owner's new headers as its own, and the owner's curated lists would split: old headers and copies by the SBA, new updates signed by another key.

**Option 2B: what serves the owner as a person moves, and what the owner does on the instance stays the SBA's.** Every route is sorted into one of the two by what it publishes, not by whether it routes today.

### Decision 3: the owner's scores the startup key has already published

**Option 3A: retract them** with NIP-09 deletion requests. That is one deletion target per scored user. Scores have no retraction convention (Treasure Maps § 9.2, "What follows a stop"), relays may ignore the requests, and the values can be recomputed (BIBLE §30), so nothing is gained.

**Option 3B: leave them.** The SBA stops updating them once the owner's Tapestry Assistant has taken over, after removing its own self-entries that claim them. They stay on relays as older copies. A reader that reads the startup key's 30382s without the owner's Map sees values that no longer change.

**Option 3C: keep them as the instance's own.** The SBA would keep publishing the same scores beside the owner's Tapestry Assistant. That is two keys publishing one view, twice the score job's output, against NIP-85's one key per observer, and nothing reads them as the instance's own: the house point of view reads whichever key the search settings name.

### Decision 4: how running instances migrate

**Option 4A: mint the owner's key on every instance at upgrade, and switch at once.** The owner signs their Map themselves, so it can't be switched on the server. Routing would move first, and the owner's Map would go on naming a key that the scores were moving away from. Every instance's owner would churn whether or not they wanted the split.

**Option 4B: mint on the owner's request, and move in steps, deleting nothing.** Until the owner asks, an instance runs as today: the owner's Tapestry Assistant is the startup key, as G5.8 records.

### Decision 5: BIBLE §31's Scope paragraph

Its stated direction, "the owner's is the TA; a customer's is their relay key", gets amended now (**5A**), or once the build has shipped (**5B**). §31 says what is built separately from what is direction, and ADR self-ontology/0002 holds that line: the BIBLE must not present unbuilt behavior as present.

## Decision

We chose **1A, 2B, 3B, 4B and 5B.**

1. **The startup key stays the SBA.** The owner's Tapestry Assistant is a new key, kept like an admin's or a customer's: in the SecureKeyStorage slot named by the owner's hex pubkey. `getOwnerAssistantKeys`, `getOwnerAssistantPubkey`, `BRAINSTORM_RELAY_PUBKEY` and `/api/assistant/pubkey` go on returning the SBA, and never the owner's Tapestry Assistant.

2. **What moves, and what stays.**
   - **Moves to the owner's Tapestry Assistant:**
     - the owner's kind-30382 Trusted Assertions, and the `30382:*` rows of the owner's Map that name their provider;
     - the owner's Meilisearch score columns, and Open Ranking's search over them;
     - the assistant's own events: its profile, relay list, Duty Menu, self-Map, and its identification tagging of the owner ("My Tapestry Owner");
     - the owner's session `assistantPubkey`, `getAssistantPubkeyFor(owner)`, the owner's row of `listInstanceAssistants`, and the My Assistant pages.

     The owner's own "My Tapestry Assistant" tagging points at `user.assistantPubkey`, so the owner tags the new key when they choose. G5.2 decides what tags a person uses to mark their Assistants.
   - **Stays with the SBA:**
     - everything it signs as the instance directly, listed in Context;
     - the concepts and curation the owner makes on their own instance: Dictionary new and edit concept, DList curation headers, copies and deletions, and list-header dispositions. These routes sign with the SBA when the person signed in is the owner, and with the person's own key for anyone else, as today. The owner's work on their own instance is the instance's, as §31 has it: the owner is its principal correspondent, and the instance's brain is the SBA's.
   - **What the owner's Map leaves with the SBA:**
     - the owner's per-DList curation entries, which name the SBA's headers;
     - the Trusted Lists entry, since the SBA signs the lists;
     - when the 10040 generators emit it, Assistant Designation's blanket `39998:dlist-header` entry. For the owner it names the SBA, so the instance's headers are the fallback for the owner's own.

     The Map's other entries are the owner's to change, as any person's are. Nothing here stops the owner naming another key.

3. **The startup key's old scores for the owner are left as they are.**
   - The SBA keeps publishing the owner's scores until the owner's newest Map names the owner's Tapestry Assistant for `30382:*`.
   - It then removes its `30382` self-entries, and only after that stops (Treasure Maps § 9.2, "When it changes").
   - Nothing is deleted. The old events stay on relays as older copies, and the SBA's old Meilisearch columns stay until someone chooses to drop them: they hold recomputable values (BIBLE §30).

4. **Running instances migrate on the owner's request, in steps, and nothing is deleted.** No instance changes when it is upgraded. In order:
   1. **The instance's work is pinned to the SBA,** before routing changes: every route that decision 2 keeps with the SBA uses the SBA's key by name when the person signed in is the owner.
   2. **The owner's slot is guarded.** Adding a customer refuses the owner's pubkey, and deleting a customer never removes the owner's slot. The lifecycle backup carries the owner's slot beside `tapestry-assistant.json`, and a restore re-encrypts it as it does the SBA's key. A hot nsec is state no rebuild can reproduce, so §30's non-destructive rule covers it.
   3. **The owner asks.** `provision-key` mints for the owner into the owner's own slot, and refuses when that slot holds a key. The owner's menu shows the button, and on a new instance Account Setup offers it before "activate".
   4. **Routing moves.** `getAssistantKeys(owner)` returns the owner's slot when it holds a key, and the startup key otherwise.
   5. **Both keys publish.** The score job publishes the owner's scores under the owner's Tapestry Assistant as well as under the SBA. The owner's Tapestry Assistant adds its self-entry once its first full set has landed.
   6. **The owner re-signs their Map.** Account Setup's "activate" step shows as pending until the owner's Map names their new assistant for `30382:rank` and `30382:followers`. The 10040 builder keeps every tag it doesn't own, so the entries the Map leaves with the SBA survive the re-signing.
   7. **The SBA hands over** once the owner's newest Map names the owner's Tapestry Assistant for `30382:*`. It removes its `30382` self-entries, then stops publishing the owner's scores, and search reads the new columns. If the house search settings name the SBA, the owner is shown them.

   Files keyed by an assistant's pubkey, such as the self-Map choice (`src/api/assistant/selfMapChoice.js:33`) and the NIP-05 names (`src/api/assistant/index.js:112-121`), keep the SBA's entries. The owner's Tapestry Assistant gets its own when the owner publishes. Whatever profile the startup key has published as the owner's assistant stays published until the owner republishes it to describe the instance, from an owner-only page for the SBA's own events. Assistant-terms/0001's fourth story decides what that page offers.

5. **§31's Scope paragraph is amended in the docs story, once the owner's key is built.** It becomes: "On a multi-tenant instance, each person's instance-side delegate is their own Tapestry Assistant: an admin's or a customer's is the key kept under their pubkey, and so is the owner's once they have asked for one (ADR owner-assistant/0001). Until then the owner's is the SBA's key. A person's Tapestry Assistant, the owner's included, is never the instance's 'me': the first-person rule stays `authors:[SBA]`." The doctrine table gains no row before that.

## Consequences

- **Every person on an instance has one Tapestry Assistant of their own, and the instance has one SBA,** as David's glossary has it. The owner is one person among the others.
- **Each key's Map says one thing.** The SBA's kind 10040 stops carrying the owner's score duties. Its self-entries report what the SBA publishes: the instance's Trusted Lists and concepts. The owner's Tapestry Assistant keeps a self-Map for what it publishes for the owner.
- **The churn the case against names happens once per instance, and only when its owner asks.** Readers that follow the owner's Map move to the new key when the owner re-signs it. The scores come from the same computation, so their values match. Brainstorm's side, such as G5.1's Assistant edges in GrapeRank, was not checked.
- **The owner has two hot keys on the server,** as their admins' instances would. Whoever holds the server holds both (§31, "Identity attaches to the instance, not the key custodian").
- **P-165 has one reading.** Its "owner's Tapestry Assistant" is the SBA, as assistant-terms/0001 says. Once the owner has a key of their own, that is the only reading left.
- **No wire format changes.** No tag or kind changes. Treasure Maps § 9.2's "Keys the observer runs" and "As a point of view" change wording in the docs story.
- **Firmware reinstall required?** No.

## Implementation notes

Four stories follow, each one pull request into `staging`. P-167 listed "migrate running instances" as a fifth. Here it is the owner's request in stories 2 and 3, since no instance changes on upgrade.

1. **Pin the instance's work to the SBA, and guard the owner's slot** (build). Nothing changes for anyone today.
   - When the person signed in is the owner, the routes decision 2 keeps with the SBA (`adoption/newConcept.js`, `editConcept.js`, `dlist-curation/index.js` and `update.js`, `list-headers/myAssistantDisposition.js`) take the SBA's key by name, not through `getAssistantKeys`.
   - `add-new-customer` refuses the owner's pubkey, and customer deletion never removes the owner's slot.
   - The lifecycle backup and restore carry the owner's slot (`src/operations/catalog/lifecycle/_identity.js`).
   - Tests show the owner's concepts and curation still signed by the SBA after routing is changed in a fixture.
2. **Mint the owner's Tapestry Assistant on request and route to it** (build).
   - `provision-key` for the owner checks the owner's own slot.
   - `getAssistantKeys(owner)` prefers that slot.
   - The menu and Account Setup offer it.
   - The SBA's own events (profile, relay list, Duty Menu, self-Map) get an owner-only page of their own, since the My Assistant pages now act on the owner's new key.
   - `Avatar.jsx` (`isOwnerTA`), `AssistantProfileEditor.jsx` and `BrainstormSettings.jsx` say which assistant they mean.
3. **Move the owner's scores and Map** (build).
   - The score job publishes under both keys until the owner's Map names the new one. The owner's Tapestry Assistant adds its self-entry when its first full set has landed.
   - The SBA hands over as decision 4 step 7 says.
   - `loadScoresIntoMeilisearch.js` and `open-ranking/search.js` read the owner's Tapestry Assistant's columns.
   - The Trusted Lists opt-in card offers the owner the key that signs the lists, so it doesn't prompt the owner to replace the SBA.
4. **The docs** (TapestryProtocol/tapestry, into `staging`). It goes after G5.8.b, which rewrites §31's wording, and after story 3.
   - BIBLE §31's Scope paragraph, as decision 5 gives it.
   - BIBLE §14's Assistant Keys: "Owner's assistant" names both the SBA and the owner's own key, and the backup note.
   - BIBLE §21.
   - Treasure Maps § 9.2's "Keys the observer runs" and "As a point of view".
   - Assistant Designation's § Relationship to instance identity, for the owner's case.

## Out of scope

- **Who may publish through the SBA.** That is ADR security-auth-exposure/0005's decision 3, which P-165 proposes changing.
- **Customers' Trusted Lists.** A customer's Map names their own assistant for Trusted Lists (OPEN.md row 188), while the lists are signed by the startup key. This ADR found that and decides nothing about it.
- **Brainstorm's side.** Whether brainstorm_server splits its house key from its owner's assistant the same way is for that repo.
- **Renaming identifiers.** Assistant-terms/0001's decision 3 keeps them.
- **Retiring a key,** the SBA's or the owner's.
- **A bug found in passing.** `getOwnerAssistantPubkey`'s last fallback reads `pubkey` off the encrypted file (`src/utils/assistantKeys.js:64-77`), whose top level holds only `encrypted`, `iv` and `authTag` (`src/utils/secureKeyStorage.js:87-100,296-300`). So that fallback never finds the key. It is a separate fix.
