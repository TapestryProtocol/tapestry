# Test Plan: Story 1 — Pin the owner's work on their instance to the SBA, and guard the owner's key slot

**Story:** `engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md`
**ADR:** `engineering-team/decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md`
**Date:** 2026-11-28

## Where the tests live

| File | What it holds |
|---|---|
| `test/owner-assistant-authoring.test.js` (new) | A1–A7: `isInstanceOwner` and `getAuthoringKeys` through their deps. W1–W5: each route's default lookup. W6: the sentinel on the three defaults. |
| `test/owner-assistant-slot-guards.test.js` (new) | C1–C7: Add New Customer, `createSingleCustomerRelay`, `removeCustomerSecureKeys`, `deleteCustomer` and the customer restore, over an in-memory key store. |
| `test/operations/lifecycle/owner-assistant-backup.test.js` (new) | O1–O9: the owner's key in a lifecycle backup, its restore, download and upload. It runs through `operations.test.js`'s expansion, like the other lifecycle suites. |
| `test/registry.js` | Registers the two top-level suites at the end. |

No existing suite is re-aimed. The suites that inject their own key lookup (about 26 sites) keep passing, because ADR 0002 keeps the dependency names. The lifecycle suites that pin "exactly five members" keep passing, because a backup with no owner's key is unchanged.

## How "the owner routed to a key of their own" is set up

Story 2 builds that routing. Until then the tests stand in for it in two ways:

- **Through the lookup's deps (A).** `getAuthoringKeys(pubkey, deps)` takes `getOwnerPubkey`, `getOwnerAssistantKeys` and `getAssistantKeys`, as ADR 0002 Decision 1 fixes. The stand-in `getAssistantKeys` sends the owner to their own key (`OWN`), as story 2 will.
- **By replacing the lookups the routes reach (W).** Each route's default resolves `require('../../utils/assistantKeys').<lookup>` when it is called. The test replaces that module's `getAuthoringKeys` with one that finds no key, and `getAssistantKeys` with one that throws. So a route wired to the authoring lookup stops at its usual refusal, and a route still wired to the person's own lookup stops with a 500 that names it. Each W test also checks that the route reached the lookup, so a route that returned earlier can't pass.

Together: W proves each route asks `getAuthoringKeys` with the session's pubkey, and A proves that lookup gives the owner the SBA's key whatever the routing.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| **AC-1** the owner's work stays the SBA's | A3 the owner routed to their own key gets the SBA's whole key; A4 in capitals too | authoring | unit (deps) |
| | W1 the three dispositions (Submit as a Shared Concept, Keep private, Wire); W2 new concept; W3 edit concept; W4 curation header; W5 curation Update: each asks `getAuthoringKeys(session)` once, never `getAssistantKeys` | authoring | integration (real handlers, the lookups replaced) |
| | W6 the three defaults name `getAuthoringKeys` and not `getAssistantKeys`; newConcept and editConcept still inherit theirs | authoring | sentinel |
| **AC-2** nothing else changes | A5 with today's routing, owner, admin, customer and guest get exactly what `getAssistantKeys` gives | authoring | unit |
| | A6 with the owner routed to their own key, admin and customer still get their own (asked by their pubkey), a guest gets none, and only the owner reaches the SBA | authoring | unit |
| | W1–W5 with no key found, each route's refusal is today's: dispositions 403 "…no Tapestry Assistant…", new and edit concept 403 `no-assistant`, curation header 400 "no Tapestry Assistant is provisioned…", Update 400 | authoring | integration |
| **AC-3** Add New Customer refuses the owner | C1 409 `instance-owner`, with a reason naming the owner, for the owner's pubkey in lowercase and in capitals. No entry is created, the store is untouched, and the slot is as it was, whether it held a key or was empty. | slot-guards | integration (real handler, stand-in manager and store) |
| | C2 anyone else is still added: their entry, then their key in their own slot | slot-guards | integration |
| | C3 `createSingleCustomerRelay(owner)` throws before making or storing a key, and still stores a customer's | slot-guards | unit |
| **AC-4** Delete Customer never removes the owner's slot | C4 `removeCustomerSecureKeys` leaves the owner's slot, and removes a customer's | slot-guards | unit (real CustomerManager) |
| | C5 `deleteCustomer(owner)`: the entry is gone, the slot is unchanged, and the summary has `secureKeysRemoved: false, secureKeysKept: 'instance-owner'`. Deleting a customer removes their slot, with no `secureKeysKept`. | slot-guards | integration (real CustomerManager, temp folder) |
| | C6 a customer restore stores a restored customer's key but never the owner's (ADR Decision 2) | slot-guards | integration |
| **AC-5** the backup carries the owner's key | O1 `identity/owner-assistant.json` byte for byte, named in `manifest.files` (size, sha256) and in `instance.ownerAssistantPubkey`, version 1. An admin's backup carries it too. | lifecycle | integration (harness, fake system) |
| | O3 an owner's key that doesn't decrypt fails the backup 500 `failed`, naming it, before the server stops, and nothing is kept | lifecycle | integration |
| | O4 a restore onto the same owner's instance with another master key: the slot decrypts with THIS master key to the backup's key, the SBA's key is restored beside it, and `ownerAssistant` is `{ before: null, after, changed: true, restored: true }` | lifecycle | integration |
| | O5 over a key that was there: replaced, the answer names before and after, and the safety backup holds the old one, decryptable with its own master key | lifecycle | integration |
| | O6 a backup from another owner: this owner's slot is byte for byte as it was, no slot is written for the other owner, `restored: false`, and a warning says why | lifecycle | integration |
| | O8 no answer, warning or log line carries any owner's private key or nsec, or either master key (backup and both restores) | lifecycle | integration |
| | O9 download sends `identity/owner-assistant.json` after `identity/master-key`, byte for byte. Upload keeps a backup that carries it, and refuses `not-a-backup` when the manifest and the members disagree (named but missing, present but unnamed). | lifecycle | integration |
| **AC-6** no owner's key, as before | O2 exactly today's five members, and no owner's key named | lifecycle | integration |
| | O7 restoring a pre-story backup leaves the owner's slot untouched: an empty slot stays empty, a key stays byte for byte | lifecycle | integration |
| | the existing lifecycle suites (B2 "exactly five members", D2 download order, U-series upload) keep passing unchanged | lifecycle | regression |

## Edge cases

- [x] **No owner configured** (`null`, `''`, `unassigned`, malformed): nobody is the owner (A2). Nobody reaches the SBA through `getAuthoringKeys`, not even a missing pubkey (A7). The customer guards let every pubkey through as today (C7).
- [x] **Case:** the owner's pubkey in capitals is the owner, both as asked and as configured (A2, A4, C1).
- [x] **A malformed owner's key** fails the backup rather than dropping the key quietly (O3).
- [x] **Restores across owners** (O6), and backups from before this story (O7).
- [x] **The pitfall about "nothing happened" tests:** every refusal test also checks that its path ran. W tests check the lookup was reached. C1's control is C2. C4, C5 and C6 each also show the customer case doing what it does today. O6 and O7 check the restore itself succeeded.
- [ ] **Concurrent writes to the owner's slot.** Not covered: no story-1 path writes it, and minting is story 2's.

## Test infrastructure

- Node's built-in runner through `npm test` (`test/registry.js`). Results are read with `npm run gate:status`.
- **Stack-free.** All three suites run with no control panel, Neo4j or strfry, and skip nothing. The stack was not reachable from this worktree, and no live suite was added.
- **Stand-ins:**
  - SecureKeyStorage is replaced in `require.cache` by an in-memory store (slot guards).
  - The owner comes from a temporary conf, through `BRAINSTORM_CONF_PATH`.
  - Customers live in a temporary folder (`new CustomerManager({ customersDir })`), with the legacy conf cleanup stubbed so `/etc/brainstorm.conf` is never read.
  - The lifecycle suite uses `test/helpers/lifecycleFakes.js`: real encrypted keys in temporary instances, the owner's key added with `addAccountKey(keysDir, <owner hex>)`, and the fake system.
- **Firmware state:** none needed. No concept is touched.

## How to run

```
node test/owner-assistant-authoring.test.js
node test/owner-assistant-slot-guards.test.js
node test/operations/lifecycle/owner-assistant-backup.test.js
npm test
```

## Verification

The new tests fail with the current code (`1a6a4434e` plus this phase's test files), each for the reason the plan names: a missing export, a route still asking `getAssistantKeys`, a guard that isn't there yet, or a backup format that doesn't know the owner's key. The tests that pin what must not change pass.

```
owner-assistant #1 — the owner's work stays the SBA's (authoring key lookup)
  ✗ A1 … A7   src/utils/assistantKeys.js must export isInstanceOwner(pubkey, deps)
  ✗ W1  disposition self-declare: the default lookup must be getAuthoringKeys, not getAssistantKeys …; asked [["getAssistantKeys","1a1a…"]], answered 500
  ✗ W2 … W5   (the same, for new concept, edit concept, curation header, curation Update)
  ✗ W6  src/api/list-headers/myAssistantDisposition.js: defaultDeps() must call assistantKeys' getAuthoringKeys
  0 passed, 13 failed

owner-assistant #1 — customer code never writes or removes the owner's key slot
  ✗ C1  adding the owner must be refused 409 { code: 'instance-owner' }; got 200 {"success":true,…}
  ✓ C2  Add New Customer still adds anyone else
  ✗ C3  createSingleCustomerRelay(owner) must throw: the owner's slot is not a customer's
  ✗ C4  the owner's slot is never deleted by customer code; deletes ["1a1a…"]
  ✗ C5  the owner's slot is left exactly as it was; deletes ["1a1a…"]
  ✗ C6  the restore never writes the owner's slot, whatever the customer backup says; writes ["1a1a…","6f6f…"]
  ✓ C7  with no owner configured, every guard lets every pubkey through, as today
  2 passed, 5 failed

operations: lifecycle: the owner's own Tapestry Assistant in a backup
  ✗ O1  the backup holds identity/owner-assistant.json; it holds ["admins.json","identity/master-key",…]
  ✓ O2  (exactly five members today)
  ✗ O3  … answers 500 failed, saying it is the owner's key; got 200
  ✗ O4, O5, O6  'w' must answer 200; got 422 … its manifest field /files must NOT have additional properties (damaged-backup)
  ✓ O7  (a pre-story restore leaves the slot alone)
  ✓ O8  (no secret in any answer or log)
  ✗ O9  the download's members … got [… "identity/master-key","neo4j.dump"]
  3 passed, 6 failed
```

A check before commit: with the three defaults temporarily rewired to `getAuthoringKeys`, W1–W6 passed and the A tests still failed. The rewiring was reverted, and `git status` showed `src/` unchanged. So the W tests fail only because the wiring is missing.

## Review round 1 (2026-11-28)

The review asked for two missing tests, and ADR 0002 Amendment 1 added a sixth route and A2. The new tests:

| Finding | Tests | File | Level |
|---|---|---|---|
| Review finding 1: the default owner branch of `getAuthoringKeys` untested | A8 a fresh `assistantKeys` over a key store stood in through `require.cache`, with the owner in a temporary conf and only the routing stood in: the owner gets the `tapestry-assistant` slot (the SBA), routing is never asked for the owner, and a customer still goes through routing | authoring | integration |
| Amendment 1, A1: the sixth route | W7 Dictionary re-sync asks `getAuthoringKeys(session)` and refuses 403 `no-assistant` as today. W6 also checks that `resyncConcept`'s defaults spread `editConcept`'s and name no lookup of their own. | authoring | integration, sentinel |
| Review finding 2: the restore and upload pre-checks untested | O10 a backup whose owner's key was encrypted under another master key, and one whose manifest names another pubkey: both restores are refused 422 `damaged-backup`, naming the owner's key, with nothing stopped, dumped or loaded and both keys as they were. The upload is refused `not-a-backup`. | lifecycle | integration |
| Amendment 1, A2: a restore over an unreadable owner's slot | O11 a backup with a good owner's key: the restore goes ahead, the slot takes the backup's key, and the old bytes are kept as `<owner>.json.unreadable-<safety id>`. The safety backup leaves the key out (`ownerAssistantPubkey: null`), `ownerAssistant.before` is null, and a warning names it. O11b: a pre-story backup, or another owner's, leaves the slot byte for byte, renames nothing, and warns. | lifecycle | integration |

Verification at `ea8330cf9` plus these tests:

- **Authoring suite:** 15/15 pass. Mutant 1, removing `getOwnerAssistantKeys` from `getAuthoringKeys`'s defaults, fails A8. Mutant 2, sending the owner through `getAssistantKeys`, fails A3, A4 and A8. Both were reverted.
- **Backup suite:** 10/12. O11 and O11b fail with the right reason: today's restore stops on the unreadable slot ("…doesn't decrypt with the instance's master key", 500 `failed`). O10 passes. With both pre-checks disabled, O10 fails: the restore answered 500 "…graph is in place…" instead of 422. Reverted.
