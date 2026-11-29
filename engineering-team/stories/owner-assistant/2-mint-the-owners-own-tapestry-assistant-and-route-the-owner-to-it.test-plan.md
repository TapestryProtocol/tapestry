# Test Plan: Story 2 — Mint the owner's own Tapestry Assistant when they ask for one, and route the owner to it

**Story:** `engineering-team/stories/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md`
**ADR:** `engineering-team/decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md`
**Date:** 2026-11-28

## Where the tests live

| File | What it holds |
|---|---|
| `test/owner-assistant-own-key.test.js` (new) | S1–S3: the key store's role. K1–K5: the own lookups. Q1–Q4: the ask. P1–P4: provision-key and the status route. U1: the session. M1: the menu's offer. |
| `test/owner-assistant-own-key-wiring.test.js` (new) | R1–R7: the personal routes. X1–X3: the mixed readers. V1–V5: the UI readers and the server-side sentinel. |
| `test/operations/lifecycle/owner-assistant-backup.test.js` (extended) | O12: the role survives a backup and a restore. |
| `test/registry.js` | Registers the two new suites. |

No existing suite is re-aimed.

## How the tests stand in for things

- **The lookups take `deps`,** as ADR 0003 says:
  - `getOwnAssistantKeys(pubkey, deps)`, `getOwnAssistantPubkeyFor(pubkey, deps)` and `askForOwnAssistant(owner, deps)` take `{ getOwnerPubkey, openStore, getAssistantKeys }`;
  - `openStore()` returns a `SecureKeyStorage`, as `countInstanceCustomers`'s `deps.openStore` does;
  - the tests pass a real `SecureKeyStorage` over a temporary folder and master key, so the role, the mint, the adopt and the scratch-and-rename are real.
- **K4 uses the default deps.** It loads `assistantKeys` fresh over a `SecureKeyStorage` subclass pinned to the temporary store, with the owner in a temporary conf, so the defaults are what run.
- **Routes (P, R, U)** are loaded fresh over a stand-in `assistantKeys` in `require.cache`, so it doesn't matter how a route imports its lookup. The own lookups find nothing, and the old ones throw. So a route still on the old lookup fails, naming it, and every probe also checks that the lookup was reached.
- **The mixed readers (X1, X2)** run through their handlers' own `deps`, with both lookups given: `getOwnAssistantPubkeyFor` (the own key) and `getAssistantPubkeyFor` (the SBA).
- **The UI (V)** is checked in its source, with comments blanked. The only UI behavior run in Node is `mayCreateAssistant` (M1), a pure ESM function.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| **AC-1** nothing changes until the owner asks | K1 an empty slot, and a key with no role in the slot: the own lookup gives the SBA. K5 with no owner configured, nobody gets an own key. | own-key | unit (real store) |
| **AC-2** the owner can ask, once | Q1 an empty slot: a new key in the owner's slot with the role, the SBA's slot byte for byte, no scratch left. Q3 asking again: `exists`, nothing written. Q4 two asks at once mint one key. | own-key | integration (real store) |
| | P1 provision-key: only the session's pubkey is asked about; 200 `created`, 200 `adopted`, 409 naming the pubkey; no private key in any answer. P2 an admin never reaches the owner's ask. P3 no session: 401, nothing asked. | own-key | integration (real handler) |
| | P4 the status route says `ownAssistantAsked`. M1 the menu offers the ask to an owner who hasn't asked, and not after. V4 the profile editor offers it through provision-key. | own-key, wiring | integration, unit, sentinel |
| **AC-3** a key already in the slot is adopted | Q2 same key, same private half, now with the role, `adopted: true`. P1 the route's 200 `adopted`. | own-key | integration |
| **AC-4** the owner as a person follows their own key | K2 the own lookup gives the owner's key once the role is set, in either case. S1–S3 the store keeps, returns and reads the role. | own-key | unit |
| | R1–R7: publish-profile, status, relay list, Duty Menu, identification taggings, the self-Map press and the avatar gate each ask the own lookup with the session's pubkey, and refuse as today when it finds none. | wiring | integration |
| | X1 the hub's identity checks get the own key. X2 the setup "account" step asks the own lookup. X3 the self-Map is the instance's Map only for the SBA's key. | wiring | integration |
| | U1 `user-classification` answers `ownAssistantPubkey`: the owner's own, the same as `assistantPubkey` for an admin, null when signed out. V1 the UI's personal readers read it. V3 AuthContext carries it, falling back to `assistantPubkey`. | own-key, wiring | integration, sentinel |
| **AC-5** the owner's work still names the SBA | K4 the real `getAssistantKeys` and `getAssistantPubkeyFor` still give the SBA for an owner with the role set. V2 the curation, author-filter, Trusted Lists and Map readers don't read `ownAssistantPubkey`. V5 the roster, adoption, My Assistants and Trusted Content server readers, and `listInstanceAssistants`, don't use the own lookups. | own-key, wiring | integration, sentinel |
| **AC-6** scores and the public Map don't break | X1 the hub's Trusted Content check still gets the SBA. X2 a Map naming the SBA for `30382:rank` and `30382:followers` still reads as activated. V5 `scores.js`, the 10040 builder and NIP-85 info keep the old lookups. V2 `Scores.jsx` doesn't read `ownAssistantPubkey`. | wiring | integration, sentinel |
| **ADR Decision 2** the ask survives a restore | O12 a backup of a slot with the role, restored under another master key, keeps the role | lifecycle | integration (harness) |

## Edge cases

- [x] **The owner's pubkey in capitals** (K2), and no owner configured (K5).
- [x] **Two asks at once** (Q4).
- [x] **The scratch folder doesn't outlive the ask** (Q1).
- [x] **Roles outside the allow-list are dropped** (S2).
- [x] **No private field is decrypted to read the role** (S3).
- [ ] **A write that fails between the scratch store and the rename.** Not tested here. ADR 0002's restore uses the same pattern, and the round-2 review probed it.
- [ ] **The UI in a browser.** Not run. V1–V4 check the source, and M1 runs the one pure helper. A Tier-4 visual check on staging, with the owner signed in, is the stand-in.

## Test infrastructure

- Node's built-in runner through `npm test`. Results are read with `npm run gate:status`, including each new suite's `error` field (OPEN.md row `2026-11-28-tester-runs-new-suites-outside-gate`).
- **Stack-free.** The stack was not reachable from this worktree, and no live suite was added.
- Every suite puts back what it changes: `require.cache`, `BRAINSTORM_CONF_PATH` and `TA_PUBKEY`.
- **Firmware state:** none needed.

## How to run

```
node test/owner-assistant-own-key.test.js
node test/owner-assistant-own-key-wiring.test.js
node test/operations/lifecycle/owner-assistant-backup.test.js
npm test
```

## Verification

The new tests fail with the current code (`409f07732` plus these files), each for its named reason:

- **`owner-assistant-own-key`: 3 passed, 15 failed.**
  - S1: "getRelayKeys gave undefined"; S3: "SecureKeyStorage must have getStoredRole".
  - K1–Q4: "must export getOwnAssistantKeys".
  - P1: "asked []"; P4: no `ownAssistantAsked`; U1: no `ownAssistantPubkey`.
  - M1: "an owner who hasn't asked: … must be true; got false".
  - S2, P2 and P3 pass: they pin what must not change.
- **`owner-assistant-own-key-wiring`: 2 passed, 13 failed.**
  - R1, R2 and R7 name the old lookup they asked; R3–R6 stop at the old lookup's "the route asked getAssistantKeys".
  - X1: "the outbox check … got <SBA>"; X2: "asked []"; X3: "got instanceMap true".
  - V1: the 16 personal readers; V3: "found []"; V4: no `ownAssistantAsked`.
  - V2 and V5 pass.
- **`owner-assistant-backup`: 12 passed, 1 failed.** O12: "the origin's slot holds the role before the backup …; got null".

**Full gate run `20261129T003133Z-13253-c2f3`** on `409f0773+dirty`: FAIL, 8720 passed, 84 failed, 476/476 suites. The failed suites are the nine environmental ones (eight `operations/export/*` that can't find `micromark` in this worktree's `node_modules`, and `router-stream-limit-on-connect`), plus the three above. Each new suite's `error` field is null: none leaves the environment changed.
