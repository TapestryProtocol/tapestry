# Review: Story 2 — Mint the owner's own Tapestry Assistant when they ask for one, and route the owner to it

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-28
**Diff:** `git diff a3ad7af8d..HEAD` (HEAD 638603a13). The commits: story c413e64d6, ADR 409f07732, failing tests 8eddd9178, sentinel re-aim d23726fd3, implementation 638603a13.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run on a clean tree before anything was written. The record has `git.dirty: false` at commit 638603a1.

  `20261129T012506Z-39271-ead7 [owner-assistant-2-review] started 2026-11-29T01:25:06.565Z on 638603a1 — FAIL, exit 1, 8758 passed, 55 failed, 659 skipped, 476/476 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  All nine failures are environmental, and that is the whole list:
  - **The eight `operations/export/*` suites** fail with `Cannot find package 'micromark' imported from …/src/lib/markdownLinks.js`. This was confirmed by running `operations/export/nostr` on its own.
  - **`router-stream-limit-on-connect`** P1–P3 fail with `sed: 1: "…": invalid command code f`. That is BSD sed running a GNU `sed -i`.
  - **The counts** per suite are 23/3, 0/10, 0/1, 6/6, 3/5, 2/4, 3/21, 2/4 and 14/1. These match story 1's review exactly and add up to 55.
  - **The diff touches none of them:** not `package.json`, not `markdownLinks.js`, and not the router patch.

  No suite has an `error` set, and no suite has `envChanged`. The suites this story touches pass:

  | Suite | Passed / failed |
  |---|---|
  | `owner-assistant-own-key` | 18/0 |
  | `owner-assistant-own-key-wiring` | 15/0 |
  | `operations/lifecycle/owner-assistant-backup` | 13/0 |
  | `owner-assistant-authoring` | 15/0 |
  | `owner-assistant-slot-guards` | 7/0 |
  | `assistant-identification-tags-page` | 16/0 |
  | `assistant-shared-categories` | 21/0 |

  The PR's `stack-free` CI job is the binding gate.
- [x] UI build: `npx vite build --outDir <scratch> --emptyOutDir` exits 0, with only the existing chunk-size warning.
- [ ] `npm run test:playwright`: not run. The test plan stands a Tier-4 staging check in for the browser.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [ ] Every acceptance criterion has a passing test. Each mutant below was applied, run and reverted.
  - **AC-1:** K1 and K5. When `hasAskedForOwnAssistant` is mutated to "the slot holds any key", K1 fails.
  - **AC-2:**
    - The tests: Q1, Q3, Q4, P1–P4, M1 and V4.
    - Dropping the role check in the ask fails Q3 and Q4.
    - Removing the ask lock fails Q4.
    - `mayCreateAssistant(owner)` returning false fails M1.
    - Survived: deleting `askForOwnAssistant`'s own owner check (`assistantKeys.js:161`). The route's `isOwner` (`index.js:545,563`) is the barrier that's actually tested.
  - **AC-3:** Q2 and P1. Adopting without the role fails Q2. The case that isn't covered is **B1**: a key that is in the slot but doesn't decrypt gets destroyed.
  - **AC-4:**
    - The tests: K2, S1–S3, R1–R7, X1–X3, U1, V1 and V3.
    - Killed:
      - classification naming the work key twice fails U1;
      - the self-Map's isOwner by viewer only fails X3;
      - AuthContext's refresh dropping the field fails V3;
      - `UserDetail` left unswitched fails V1;
      - `IdentificationTags` `targetPubkey` left unswitched fails the re-aimed S2.
    - Survived:
      - the hub's identification-taggings check given the work key (`attention.js:346`). X1 records outbox, profile, Duty Menu and self-Map only.
      - `useAssistantSetupState.js:59`'s deps left unswitched. V1 checks only that a file names `ownAssistantPubkey` somewhere, so a second reader in the same file goes unchecked.
  - **AC-5:** K4, V2 and V5.
  - **AC-6:**
    - The tests: X1, X2, V2 and V5.
    - The hub handing Trusted Content the own key fails X1. The `assistant-shared-categories` S4 re-aim also accepts that mutant, so X1 is the only test that catches it.
    - "activate" comparing the Map with the own key fails X2.
  - **The restore:** O12. Dropping `role: keys.role` at `_identity.js:260` fails it.
- [x] No criterion is silently dropped. The roster and `listInstanceAssistants` moved from AC-4 to AC-5, with the owner's approval at the ADR gate.
- [x] No behaviour added that isn't in the story:
  - the profile editor's ask panel and `ownAssistantAsked` are AC-2's "from the place admins and customers ask";
  - `hasAskedForOwnAssistant` is the helper behind them.

## ADR adherence

- [x] **Files** match ADR 0003's Implementation notes:
  - the store's `ROLES`, role, and `getStoredRole`;
  - the three lookups and the ask;
  - the header comment;
  - provision-key's owner branch;
  - the eight server readers, with `instanceMap` from "is the SBA";
  - `ownAssistantPubkey` in every signed-in answer;
  - AuthContext;
  - the restore's role.
- [x] **Layering:** the authoring, scores and mixed readers are unchanged. `scores.js`, the 10040 builder, `info.js`, `roster.js`, `adoption`, `myAssistants.js`, `trustedContent.js`, `listInstanceAssistants`, and the UI curation, author-filter, TL, Scores and Map readers keep `assistantPubkey` / the old lookups.
- [x] **No new dependencies.**
- [ ] **One deviation isn't recorded** (non-blocking 1). Decision 3 says the ask runs "under `provisionAssistantKeyOnce`'s per-pubkey lock" (ADR line 79). The build uses a lock map of its own, `askLocks` (`assistantKeys.js:139,163`). The two are equivalent today, because the owner branch returns before `provisionAssistantKeyOnce` (`index.js:563`).

**The story's Deviations, judged:**
1. **The UI readers' `ownAssistantPubkey || assistantPubkey` fallback: accepted.** Both places that build the user set the field (`AuthContext.jsx:72,177`), and sign-in goes through the first of them. So the fallback never fires in the app. When it does fire, it falls toward the SBA, which is ADR 0003's fail-safe direction.
2. **The pubkey-only fallback dep: accepted.** For anyone but an owner who has asked, `attention.js` and `setup/status.js` read no private key. For that owner, they read only `getStoredPubkey`. `user-classification` doesn't use it (non-blocking 2).
3. **The classification never failing: accepted.** It is redundant with `getOwnAssistantPubkeyFor`'s own catch.
4. **The self-Map's "no SBA named" fallback: accepted.** `getOwnerAssistantPubkey` resolves on every real instance, through the env, the conf or the file.
5. **The re-aim in d23726fd3: accepted.**
   - Each sentinel still guards what it guarded.
   - S2 fails when `targetPubkey` goes back to `user.assistantPubkey`.
   - S4 still rejects anything but `assistantPubkey` or `assistantPubkey: workPubkey`, so a request field can't pass.
   - The implementation commit's `test/` diff is empty.
   - The re-aim belonged in Phase 3 (Harness friction 1).
6. **The editor's panel: accepted.**
   - It shows only when `status.isOwner && status.ownAssistantAsked === false && canCreateAssistant` (`AssistantProfileEditor.jsx:349`).
   - After the ask, the editor re-reads its status, so the panel goes.
   - `onAssistantCreated` is `refreshUser` (`EditProfile.jsx:57`). That re-reads `ownAssistantPubkey`, so the setup, attention and setup-state hooks ask again.

## Concept-graph integrity
- [x] No handles changed.
- [x] No concept or schema change, so no firmware reinstall is needed.
- [x] N/A: nothing orients via `/summaries`.

## Things tests can't catch
- [x] **No secrets.**
  - The answers carry `pubkey` and `npub` only, and P1 asserts no privkey or nsec in them.
  - The logs carry an 8-character pubkey prefix and the store's existing "stored for customer: <owner pubkey>" line.
- [x] **No debug logging and no commented-out code.**
- [ ] **Error paths: B1.** The rest are clean:
  - A probe that made the rename throw found the slot byte for byte as it was, no scratch folder left, and no role written.
  - `/var/lib/brainstorm` is one volume, so the rename doesn't cross devices.
- [x] **Concurrency.**
  - The in-memory lock covers two asks at once (Q4). It is keyed by the one owner slot and deleted when it settles, so the map can't grow.
  - It doesn't serialize the ask against a lifecycle restore of the same slot. That is an operator action, so the risk is low.
- [x] **Readers the census missed: none on the authoring or scores side.**
  - Every other server importer of `assistantKeys` takes only `getOwnerAssistantPubkey`, `countInstanceCustomers` or the authoring lookup.
  - The UI readers not switched are exactly V2's list, plus the derived ones: `ActiveBTags`, `Avatar` and `Concepts`, which read the roster.
- [x] **AC-1 holds on main.** For an owner who hasn't asked:
  - every lookup returns what it returned before;
  - the one visible change is the editor's new offer (AC-2);
  - nothing writes until the owner presses it.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking
1. **`src/utils/assistantKeys.js:165-174`: asking destroys an owner's key that doesn't decrypt.**
   - **What happens.** `getRelayKeys` returns `null` for a slot file that exists but doesn't decrypt, through `getFromEncryptedFile`'s catch. So `existing` is null, a fresh key is minted, and the rename replaces the old file. The route then answers `200 { created: true }`.
   - **Reproduced** with a probe: a key stored under master A, then the ask under master B. The answer was `created: true`, the old bytes were gone, and nothing was kept beside them.
   - **What it breaks:**
     - AC-3: "a key already in the owner's slot … Nothing new is made";
     - ADR 0002 Amendment 1, A2, for this same slot: "Nothing unreadable is deleted … never deleted (BIBLE §30)";
     - architecture invariant 4.
   - **How likely.** It's reachable: an owner who asked, and whose master key later changed, reads as "not asked" (`getStoredRole` returns null), is offered the ask again, and pressing it overwrites their own key.
   - **Asked change:**
     - The Architect amends ADR 0003 Decision 3 with a fourth case: a slot file that exists but doesn't read. Either refuse, writing nothing and saying why, or move the file aside to `<owner>.json.unreadable-<id>` first, as `restoreOwnerAssistant` does (`_identity.js:225-262`).
     - The Tester adds a test that the old bytes survive.
     - The Implementer builds it.

### Non-blocking
1. **`assistantKeys.js:139,163`: record the separate lock as a story Deviation.** It departs from ADR 0003 Decision 3's wording.
2. **`src/api/auth/getUserClassification.js:33`: give the own lookup the pubkey-only fallback.**
   - **Why:** without it, every classification for anyone but an owner who has asked decrypts a private key twice, once in each lookup.
   - **Change:** pass `{ getAssistantPubkeyFor: async () => assistantPubkey }`, as `attention.js:100-102` and `setup/status.js:47-49` do.
3. **Test gaps:**
   - X1 doesn't record the hub's identification-taggings check (`attention.js:346`);
   - V1 is file-granular (`useAssistantSetupState.js:59`);
   - the unit test of `askForOwnAssistant` never asks as a non-owner (`assistantKeys.js:161`).
4. **Stale words left behind:**
   - `src/api/assistant/index.js:533-534` still says the owner "cannot be provisioned here";
   - the `'owner'` branch at `:587` is now unreachable;
   - the search-and-replace left odd prose in comments at `AssistantAttentionContext.jsx:13`, `SetupStatusContext.jsx:16`, `actions.js:318` and `CreateAccount.jsx:26`;
   - the test plan's line 16 says "No existing suite is re-aimed".
5. **Adopting resets the key's `createdAt`.** `storeRelayKeys` stamps a new one (`secureKeyStorage.js:189`). Consider carrying the original through.

### Harness friction
1. **The Tester's Phase-3 census missed two existing sentinels** that pinned the old field and argument shapes. As a result:
   - two suite re-aims landed in Phase 4, which `templates/adr.md:37` puts in Phase 3;
   - the test plan says none would.

   A census step that greps `test/` for the literal shapes a story changes would have found both. This is for an OPEN.md `meta` row.

## Verdict
**CHANGES_REQUESTED**
