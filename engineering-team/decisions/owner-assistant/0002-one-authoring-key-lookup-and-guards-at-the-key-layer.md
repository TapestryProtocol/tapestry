# ADR 0002: One lookup for the key that signs a person's work, guards where customer code touches a slot, and an optional owner's key in the backup

**Status:** Accepted (by the owner, 2026-11-28, with admins confirmed able to download the owner's key in a backup); Amendment 1 accepted by the owner, 2026-11-28 (review round 1)
**Date:** 2026-11-28
**Story:** `engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md`

## Context

Story 1 (Loom G5.9.a) builds ADR [owner-assistant/0001](0001-the-owner-gets-a-tapestry-assistant-of-their-own.md)'s decision 4, steps 1 and 2. Its acceptance criteria:

- **AC-1:** with the owner routed to a key of their own, the owner's Dictionary new and edit concept, DList curation (header and Update) and the three list-header dispositions are signed by the SBA.
- **AC-2:** nothing else changes, for anyone, with today's routing or after it.
- **AC-3:** Add New Customer refuses the owner's pubkey and leaves the owner's slot as it was.
- **AC-4:** Delete Customer never removes the owner's slot.
- **AC-5:** the lifecycle backup carries the owner's key, and a restore puts it back under the restoring instance's master key, with no private key material reported or logged.
- **AC-6:** with no owner's key, backup and restore behave as today.

Code read on `staging` at `6ccd91906`. The stack was not reachable from this worktree, and the story touches no concept, so there is no graph to orient on.

**The key lookups** (`src/utils/assistantKeys.js`):
- `getAssistantKeys(pubkey)` (:20-26) returns the startup key for the owner and `getCustomerRelayKeys(pubkey)` for anyone else. Story 2 changes its owner branch.
- `getOwnerAssistantKeys()` (:32-39) always returns the startup key, the SBA.
- `getAssistantPubkeyFor` (:97-108) guards against a null owner. Its comment explains why: without the guard, a null pubkey would compare equal to a null owner config.

**How the five routes get their key.** Each takes a `deps` object over its `defaultDeps()`, and tests inject their own `getAssistantKeys`. There are about 26 injection sites across five suites.
- `src/api/list-headers/myAssistantDisposition.js:97-100`: `defaultDeps().getAssistantKeys` calls `getAssistantKeys`, and :128 uses it.
- `src/api/adoption/newConcept.js:109-113` and `editConcept.js:45-49` take `getAssistantKeys` from `myAssistantDisposition`'s `defaultDeps()`, and use it at :169 and :75.
- `src/api/dlist-curation/index.js:219-222` (used at :246) and `src/api/dlist-curation/update.js:284-287`, whose `getKeys` is used at :361.

So three defaults cover all five routes.

**Customer code that writes or deletes a slot:**
- **Add New Customer:** `POST /api/add-new-customer` (`src/api/customers/commands/add-new-customer.js:40-56`) checks only the customer list. It then calls `customerManager.createCustomer` and `createSingleCustomerRelay` (`src/utils/customerRelayKeys.js:57-98`), which calls `storeRelayKeys` with no existence check.
- **Delete Customer:** `POST /api/delete-customer` reaches `CustomerManager.deleteCustomer` (`src/utils/customerManager.js:463-535`). With `removeSecureKeys` on, its default, that calls `removeCustomerSecureKeys` (:669-690), which calls `deleteRelayKeys(customer.pubkey)`.
- **Customer restore:** a restore's `secure-keys-manifest.json` loop (`src/utils/customerManager.js:1066-1090`) calls `storeRelayKeys(customerPubkey, …)` for each eligible customer entry.
- **The store itself:** `storeToEncryptedFile` (`src/utils/secureKeyStorage.js:296-302`) overwrites without checking.

The owner never becomes a customer through sign-up, which refuses the owner. They can be added by hand.

**The lifecycle backup** (ADR [graph-operations-foundation/0002](../graph-operations-foundation/0002-backup-and-restore-the-whole-instance.md)):
- **Its format is closed.** `MEMBERS` lists five files (`src/operations/catalog/lifecycle/_store.js:26-27`). The manifest schema's `files` requires exactly those and allows no others (`additionalProperties: false`, :112-115). `instance` requires `assistantPubkey` and `ownerPubkey` (:87-89). Upload refuses any member not in `MEMBERS` and any that is missing (`upload-backup.js:66,89`), and download sends `MEMBERS` (`download-backup.js:35`).
- **Backup:** `_identity.readIdentity` (`_identity.js:70-82`) checks that the key decrypts to the assistant the instance names, then `writeIdentityFiles` (`_jobs.js:171-176`) copies the bytes.
- **Restore:** `restoreIdentity` (`_identity.js:115-172`) re-encrypts the key under this instance's master key, stores it in a scratch folder and renames it into place, and silences the store's console while it decrypts and stores. A restore first takes a safety backup with the same writer (`_jobs.js:319-321`).
- **Who may use it.** The owner ruled on 2026-11-08 that admins may download the assistant's secret key and restore the key and the admin list (ADR 0002, Decision 12). That amends ADR security-auth-exposure/0005 for these operations only.

## Options considered

### Decision 1: how the five routes keep the owner's work with the SBA

**Option 1A: one new lookup, `getAuthoringKeys(pubkey)`, wired in as the three defaults.** It returns the SBA's key for the owner and the person's own Tapestry Assistant for anyone else. It lives beside the other lookups in `src/utils/assistantKeys.js`, and the defaults call it under the dependency names tests already inject.

- For: one place says what "the key that signs a person's work on this instance" is, and three lines change. No test that injects a fake breaks. The name matches Assistant Designation's "authoring provider" for a person's headers.
- Against: the dependency is still called `getAssistantKeys` (and `getKeys` in Update), but now holds the authoring lookup. A comment at each default says so, and a sentinel test pins the wiring.

**Option 1B: an owner check inside each route,** `if (sessionPubkey === owner) keys = await getOwnerAssistantKeys()`.

- For: no new export.
- Against: five copies of the owner check, each needing the null-owner guard, and nothing stopping a sixth route from missing it.

**Option 1C: keep `getAssistantKeys` as the work lookup, and add a personal lookup for story 2 to switch to.**

- For: these five routes don't change.
- Against: it contradicts ADR owner-assistant/0001 decision 4 step 4, which routes `getAssistantKeys(owner)` to the owner's key. It would also move story 2's work onto about fifteen callers: the assistant's own events, the session, the Map builder, the scores, setup and the roster.

### Decision 2: where the guards on the owner's slot go

**Option 2A: in the two route handlers,** Add New Customer and Delete Customer. That leaves the customer restore loop, and any later caller of `createSingleCustomerRelay`, unguarded.

**Option 2B: in the customer key functions every customer path calls, plus a clear refusal up front in Add New Customer.**
- `createSingleCustomerRelay` refuses the owner's pubkey.
- `removeCustomerSecureKeys` keeps the owner's slot.
- The customer restore loop skips the owner's entry.

Add New Customer also refuses before `createCustomer` writes an entry, with a reason a person can read.

**Option 2C: an overwrite guard in `SecureKeyStorage.storeRelayKeys` itself.** The SBA's own restore and future rotation legitimately replace a slot, so the store can't tell a good replacement from a bad one. It is too broad for this story.

### Decision 3: how the backup carries the owner's key

**Option 3A: one optional member, `identity/owner-assistant.json`,** copied byte for byte from the owner's slot. It sits beside the key it shares a master key with, and is named in the manifest only when it is there.

**Option 3B: copy the whole `secure-keys` folder,** as the legacy `bin/backup.js` does. That carries admins' and customers' keys too, which the story leaves out, and it changes more of a format other instances read.

**Option 3C: record nothing, and mint a fresh owner's key after a restore.** That loses the owner's assistant identity and orphans everything it signed, which is the loss AC-5 exists to prevent.

## Decision

We chose **1A, 2B and 3A.**

1. **`getAuthoringKeys(pubkey, deps = {})`** in `src/utils/assistantKeys.js`.
   - It returns `getOwnerAssistantKeys()` when `pubkey` is the instance owner's, and `getAssistantKeys(pubkey)` otherwise.
   - "The owner's" is `isInstanceOwner(pubkey, deps)`, exported beside it. It is true only when `BRAINSTORM_OWNER_PUBKEY` is a 64-hex pubkey and `pubkey` equals it, ignoring case. A missing or "unassigned" owner matches no one.
   - `deps` (`getOwnerPubkey`, `getOwnerAssistantKeys`, `getAssistantKeys`) lets tests stand in for story 2's routing, as `countInstanceCustomers` takes its own.
   - The three defaults (`myAssistantDisposition.js`, `dlist-curation/index.js`, `dlist-curation/update.js`) call it, keeping their dependency names.
   - For an admin or a customer, the result is exactly what `getAssistantKeys` returns, so their routes don't change (AC-2).
2. **The owner's slot is guarded at the customer key layer.** `isInstanceOwner` is the one owner check.
   - **Add New Customer** answers **409** `{ success: false, code: 'instance-owner', error: "This pubkey is the instance owner's. The owner can't be added as a customer." }` before anything is read or written.
   - **`createSingleCustomerRelay`** throws for the owner's pubkey, before generating or storing a key.
   - **`removeCustomerSecureKeys`** leaves the owner's slot and logs one line. `deleteCustomer`'s summary gets `secureKeysKept: 'instance-owner'`, so a person can see why `secureKeysRemoved` is false.
   - **The customer restore loop** skips a manifest entry whose pubkey is the owner's, with one warning line.
3. **The lifecycle backup carries the owner's key when there is one.**
   - **Backup.** `readIdentity` also reads `<owner hex>.json` when the owner's slot exists. It checks that the file decrypts with the master key and that the private key derives the stored pubkey, the check `decryptedPubkey` makes for the SBA. A slot that fails the check fails the backup with a reason, before anything stops: a backup that quietly drops the owner's key is the loss AC-5 forbids.
   - **The files.** `writeIdentityFiles` writes `identity/owner-assistant.json`. The manifest gains `instance.ownerAssistantPubkey` (the pubkey, or `null`) and `files['identity/owner-assistant.json']` when the member is there. The safety backup a restore takes uses the same writer, so it holds the instance's current owner's key too.
   - **Restore**, a new `restoreOwnerAssistant(folder, source)` beside `restoreIdentity`, after it, with the same scratch-and-rename write and the same silenced console:
     - when the backup carries the member and its `instance.ownerPubkey` is this instance's owner, it decrypts the key with the backup's master key, checks it derives `ownerAssistantPubkey`, and stores it in the owner's slot under this instance's master key;
     - when the owners differ, it leaves the slot as it is and warns;
     - when the backup has no member, it leaves the slot untouched (AC-6).

     The answer gains `ownerAssistant: { before, after, changed, restored }`, with pubkeys only.
   - **The format.**
     - `_store.js` gets `OPTIONAL_MEMBERS = ['identity/owner-assistant.json']`.
     - The manifest schema allows the optional `files` entry and `instance.ownerAssistantPubkey`.
     - Upload accepts the optional member, and requires it exactly when the manifest names it.
     - Download sends it when it is there, after `identity/master-key`.
     - `summaryOf` counts its size.

     The format stays version 1: a backup made before this story is still valid as it stands.

## Consequences

- **Story 2 can change the owner's routing safely.** The five routes no longer depend on it, and the sentinel test says so.
- **The UI needs a matching change in story 2.** `ui/src/pages/grapevine/DListCurationPanel.jsx:36` names `user.assistantPubkey` as the curation provider on a Map entry. Once story 2 points the owner's session at their own key, the panel would name it while the server signs curation as the SBA. Story 2 gives the session an authoring pubkey, or the panel the SBA's for the owner. This story changes nothing there, since today they are one key.
- **Admins get the owner's key with a backup.** Under graph-operations-foundation/0002's ruling, admins may download a backup and restore it. With this ADR, a backup carries the owner's key whenever there is one, with the master key that decrypts it. The owner confirmed this at this ADR's gate on 2026-11-28, extending the 2026-11-08 ruling from the SBA's key to the owner's. The alternative would let only the owner download or restore a backup that carries the owner's key, and that would end admins' backups on any instance whose owner has a key. Admins can already read any person's key one at a time through `GET /api/get-customer-relay-keys` (route class `owner`, `src/middleware/routeAccess.js:222`), and once story 2 mints it that includes the owner's. This ADR changes neither route.
- **An older instance refuses a newer backup that carries the owner's key.** Its upload still allows only the five members. Moving such a backup between instances means both run this code.
- **An owner who is already a customer entry,** added by hand, keeps both the entry and the slot. Story 2 decides what minting does with a slot that already holds a key.
- **Firmware reinstall required?** No. No concept, schema or wire format changes.

## Implementation notes

- **`src/utils/assistantKeys.js`:**
  - add `isInstanceOwner(pubkey, deps)` and `getAuthoringKeys(pubkey, deps)`, and export both;
  - the header comment gains two lines: `getAssistantKeys` is a person's own Tapestry Assistant, and `getAuthoringKeys` is the key that signs what they make on this instance (ADR owner-assistant/0002).
- **The three defaults** wire it, keeping their dependency names, each with a one-line comment naming this ADR:
  - `src/api/list-headers/myAssistantDisposition.js:100`: `getAssistantKeys: (pubkey) => require('../../utils/assistantKeys').getAuthoringKeys(pubkey)`;
  - `src/api/dlist-curation/index.js:222`, the same;
  - `src/api/dlist-curation/update.js:287`: `getKeys`, the same.

  `newConcept.js` and `editConcept.js` change nothing: they inherit the first.
- **The customer key layer:**
  - `src/api/customers/commands/add-new-customer.js`: the owner check right after the pubkey format check (:40), before `new CustomerManager()`.
  - `src/utils/customerRelayKeys.js`, `createSingleCustomerRelay`: throw `Error("the instance owner's slot is not a customer's")` first.
  - `src/utils/customerManager.js`:
    - `removeCustomerSecureKeys` (:669) returns early for the owner, and `deleteCustomer` sets `secureKeysKept`;
    - the restore loop (:1075) adds `|| isInstanceOwner(customerPubkey)` to its skip.
- **The backup:**
  - `src/operations/catalog/lifecycle/_identity.js`:
    - `OWNER_KEY_FILE = 'identity/owner-assistant.json'` in the backup, `<owner hex>.json` in `keysDir()`;
    - `readIdentity` returns `ownerAssistant: { pubkey, keyFile } | null`;
    - a new `restoreOwnerAssistant(folder, source)`, exported.
  - `_jobs.js`:
    - `writeIdentityFiles` and `payloadFiles` add the member when it is there;
    - both manifests set `instance.ownerAssistantPubkey`;
    - `runRestoreJob` calls `restoreOwnerAssistant` right after `restoreIdentity`, under its own `step` name, and adds its warning and the `ownerAssistant` answer.
  - `_store.js`: `OPTIONAL_MEMBERS` and the schema.
  - `upload-backup.js` and `download-backup.js`: the optional member.
- **Tests (Phase 3):**
  - unit tests of `isInstanceOwner` and `getAuthoringKeys` with stand-in routing: the owner routed to an own key still gets the SBA, and a null owner matches no one;
  - the five routes driven through their real defaults with the key store faked at `assistantKeys`;
  - a sentinel that the three defaults call `getAuthoringKeys` and that none of the five routes' default wiring names `getAssistantKeys(`;
  - the three customer guards;
  - a backup round-trip in a temp folder, with and without an owner's slot, a cross-owner restore, and an upload of a pre-story backup;
  - a check that no answer or log line carries an nsec or privkey.

  No change to the suites that inject fakes is needed. The Tester decides whether any re-aims.

## Out of scope

- **Minting the owner's key, story 2's routing, the authoring pubkey on the session,** and the curation panel's provider.
- **Who may read keys at all:** `GET /api/get-customer-relay-keys` and customer backups' plaintext nsec manifest (`src/api/customers/commands/backup-customers.js:98-128`). Both are unchanged here.
- **Admins' and customers' keys in the lifecycle backup.**
- **A guard in `SecureKeyStorage` itself** (Option 2C).

## Amendment 1: review round 1 (2026-11-28)

The review of story 1 (`engineering-team/reviews/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md`) found three things this ADR left unsaid. The owner asked for them to be settled in the same round as the review's two missing tests.

**A1. A sixth route.** `src/api/adoption/resyncConcept.js:36-37` builds its defaults from `editConcept.js`'s, so Dictionary re-sync is pinned to the SBA too. That is right under ADR owner-assistant/0001's decision 2, since a re-sync re-signs one of the owner's concepts. The routes are six, not five, and the sentinel test covers the sixth: it keeps inheriting its lookup.

**A2. A restore can repair an owner's key that doesn't decrypt.** Under Decision 3, a backup over an owner's slot that doesn't decrypt fails. That suits a backup someone asked for. But a restore takes a safety backup first, so the same check would block every restore on such an instance, and a restore is how such a slot gets repaired.
- **Requested backups are unchanged.** One that someone asked for, and the one a migration takes before it runs, still fail on an owner's slot that doesn't decrypt. A migration is not a repair, and it shouldn't run without a full backup.
- **The safety backup a restore takes leaves the owner's key out** when the slot doesn't decrypt, records `instance.ownerAssistantPubkey: null`, and goes on. The restore's answer warns that this instance's owner's key didn't decrypt, so the safety backup doesn't hold it.
- **Nothing unreadable is deleted.** When the restore then puts the backup's owner's key in the owner's slot, the old file is first renamed to `<owner hex>.json.unreadable-<safety backup id>` in the same folder. The bytes may be readable under another master key, so they are never deleted (BIBLE §30). The key store's listing ignores that name (`listStoredAccounts` reads only `<64 hex>.json`). When the backup carries no owner's key, or one from another owner, the unreadable slot is left as it is.
- **`ownerAssistant.before`** is `null` when the slot didn't decrypt, and the warning says why.

**A3. Older records that describe these routes.** These say the routes sign with the caller's own Assistant, or with `getAssistantKeys(session)`:
- list-headers-disposition/0003 and /0004;
- dlist-curation/0004;
- curated-dlist-update/0003 and /0006.

For an admin or a customer that stays true. For the owner, since this ADR, the key is the authoring key, which is the SBA's. Records keep their words (ADR assistant-terms/0001, decision 4), so they are not edited: this list is the pointer. Story 4 (memo 141 on G5.9) carries it into the living docs.

**Tests (Phase 3 of the same round):**
- the default owner branch of `getAuthoringKeys`, with only the routing stood in: the real `getOwnerAssistantKeys`, over a key store stood in through `require.cache`;
- the sixth route's lookup, and the sentinel extended to it;
- the restore and upload pre-checks on a bad owner's key: a wrong master key, a pubkey that doesn't match, refused before anything changes;
- A2's restore over an unreadable owner's slot, with and without a good owner's key in the backup.
