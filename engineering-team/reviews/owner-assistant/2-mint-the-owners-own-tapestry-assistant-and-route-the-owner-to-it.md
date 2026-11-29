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

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-28
**Diff:** `git diff aae4269dd..HEAD` (HEAD 928742986), checked against round 1's findings and ADR 0003 Amendment 1. The whole story, `git diff a3ad7af8d..HEAD`, was re-checked for anything round 1 broke. The commits: ADR amendment d25564d07; failing tests cb47b50f0, with the test plan's "Round 1" section and a ledger row; implementation 928742986.

### Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run on a clean tree before anything was written. The record has `git.commit` 928742986 and `git.dirty: false`.

  `20261129T043306Z-89137-934c started 2026-11-29T04:33:06.434Z on 92874298 — FAIL, exit 1, 8767 passed, 55 failed, 659 skipped, 476/476 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **The nine failures are exactly round 1's.** Compared suite by suite with round 1's run `20261129T012506Z-39271-ead7`: the same nine suites, the same counts (23/3, 0/10, 0/1, 6/6, 3/5, 2/4, 3/21, 2/4 and 14/1, adding up to 55), and the same failing test names.
  - **Why they fail:**
    - In the eight `operations/export/*` suites, every recorded failure but one names `Cannot find package 'micromark'`. (`nostr-send` records 20 for its 21 failed, as in round 1.) The exception, `nostr-send` ES8 ("the twenty letters went out in one order; got 0"), follows from the export failing on that import.
    - `router-stream-limit-on-connect`'s three are BSD sed's `invalid command code`.
  - **The diff touches none of them:** no `package.json`, no `markdownLinks.js`, no router patch, and no `operations/export` file.
  - **No suite has `error` or `envChanged` set** (0 of 476).
  - **Only two suites' counts changed**, out of 476, and both are this story's:
    - `owner-assistant-own-key` went from 18/0 to 26/0;
    - `owner-assistant-own-key-wiring` went from 15/0 to 16/0.

    Those are round 1's eight new tests and one new test.
  - **The suites this story touches pass:**

    | Suite | Passed / failed |
    |---|---|
    | `owner-assistant-own-key` | 26/0 |
    | `owner-assistant-own-key-wiring` | 16/0 |
    | `operations/lifecycle/owner-assistant-backup` | 13/0 |
    | `owner-assistant-authoring` | 15/0 |
    | `owner-assistant-slot-guards` | 7/0 |
    | `assistant-identification-tags-page` | 16/0 |
    | `assistant-shared-categories` | 21/0 |
    | `setup-create-account` | 19/0 |

  - **The record's `label` is null** (round 2's Harness friction 1). The run id and the record's commit identify the run.
  - The PR's `stack-free` CI job is the binding gate.
- [x] UI build: `npx vite build --outDir <scratch> --emptyOutDir` exits 0, with only the existing chunk-size warning. Round 1's four UI hunks are all inside comment blocks.
- [ ] `npm run test:playwright`: not run, as in round 1. The test plan's Tier-4 staging check stands in.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### Round 1's findings

| Round 1 | Disposition |
|---|---|
| Blocking 1: asking destroys an owner's key that doesn't decrypt | **Resolved**, and reproduced against the new code (below) |
| Non-blocking 1: record the separate lock | Resolved |
| Non-blocking 2: the classification's pubkey-only fallback | Resolved |
| Non-blocking 3: three test gaps | Resolved |
| Non-blocking 4: stale words | Resolved |
| Non-blocking 5: adopting resets `createdAt` | Resolved |
| Harness friction 1: the census missed two sentinels | Filed |

**Blocking 1: resolved.**
- **The code.**
  - `askForOwnAssistant` reads the slot and treats a throw as "no key" (`src/utils/assistantKeys.js:168-173`).
  - It answers `{ unreadable: true }` when no hex pubkey and private key were read and `hasStoredFile` finds a file (`:174-175`). That check comes before the role check (`:176`) and before the scratch folder is made (`:180`).
  - `hasStoredFile` only tests that `<account>.json` exists (`src/utils/secureKeyStorage.js:303-313`).
  - The route answers 409 `{ success: false, code: 'owner-key-unreadable', error }`, naming no key (`src/api/assistant/index.js:567-573`).
- **Reproduced.** A probe drove `handleProvisionAssistantKey` through its real default deps: the key store pinned to a temporary folder, as K4 does, and a conf naming the owner. It snapshotted the store's parent folder, every file's hash included, before and after the press:

  | The owner's slot | The answer | The folder after | Scratch folder left | Asked, before and after / own lookup |
  |---|---|---|---|---|
  | stored under another master key, with the role | 409 `owner-key-unreadable`, no pubkey | byte for byte as before, nothing added | none | no, no / the SBA |
  | not JSON | the same | the same | none | no, no / the SBA |
  | an empty file | the same | the same | none | no, no / the SBA |
  | decrypts, but holds no private key | the same | the same | none | no, no / the SBA |
  | decrypts, private fields empty strings | the same | the same | none | no, no / the SBA |
  | decrypts, a private key but no pubkey | the same | the same | none | no, no / the SBA |
  | *control:* a readable key with no role | 200 `adopted`, the same pubkey | only the slot rewritten: role set, `createdAt` kept | none | no, yes |
  | *control:* no file | 200 `created`, not the SBA's key | the slot added, with the role | none | no, yes |

  - No answer or log line carried a private key or an nsec. The logs name the owner's pubkey only, in the store's existing "Error reading encrypted keys for …" line.
  - So for this slot, these hold again:
    - AC-3's "nothing new is made";
    - ADR 0002 A2's "nothing unreadable is deleted";
    - invariant 4.
- **What the owner sees.** The editor shows the refusal's error under the ask button (`ui/src/components/AssistantProfileEditor.jsx:225,231,361`), as Amendment 1's Consequences say.
  - Create Account treats any 409 as "another tab won" and moves on (`ui/src/pages/setup/CreateAccount.jsx:131`).
  - But it never sees this answer: an owner never reaches its may-create state (`createAccountState.js:27-28`).

**Non-blocking 1: resolved.**
- The story's Deviations record the separate lock (story line 77).
- Re-checked as a claim:
  - the owner's branch returns on every path (`index.js:565-580`) before `provisionAssistantKeyOnce` is called (`:585`);
  - Q4 passes.

**Non-blocking 2: resolved.**
- `getUserClassification.js:34` hands the own lookup `{ getAssistantPubkeyFor: async () => assistantPubkey || null }`, the pubkey `:27` already read.
- The answers are unchanged for everyone:
  - for anyone but the owner, `hasAskedForOwnAssistant` says no without opening the store;
  - for an owner who hasn't asked, the fallback gives the same SBA pubkey `getAssistantKeys` gave.
- U2 pins it, and mutant C below is killed.

**Non-blocking 3: resolved.**
- X1 now records the identification-taggings check's scans (`test/owner-assistant-own-key-wiring.test.js:149`).
- V6 checks each read of `user.assistantPubkey`, not each file (`:265`).
- Q7 asks as a customer and with no owner configured (`test/owner-assistant-own-key.test.js:383`).
- Round 1's three surviving mutants were applied again here, and each is now killed (K, L and M below).

**Non-blocking 4: resolved.**
- `index.js:529-535` no longer says the owner "cannot be provisioned here".
- The log line's unreachable `'owner'` branch is gone (`:596`).
- The four UI comments read as prose: `AssistantAttentionContext.jsx:13-14`, `SetupStatusContext.jsx:15-17`, `actions.js:318-321` and `CreateAccount.jsx:26`.
- No other comment line in `ui/src` still holds the replaced expression.
- The test plan's line 16 names the two re-aims.

**Non-blocking 5: resolved.**
- `storeRelayKeys` keeps a full ISO `createdAt` and stamps now otherwise (`secureKeyStorage.js:17-20,194-195`).
- The ask passes the adopted record's (`assistantKeys.js:185`).
- No other caller of `storeRelayKeys` passes a `createdAt`, so nothing else changes. The callers are `customerRelayKeys.js:71`, `customerManager.js:1098`, `_identity.js:182,260`, `index.js:502` and `scripts/migrate-to-secure-storage.js:78`.
- S4 and Q6 cover it, and mutants B, D and J are killed.

**Harness friction 1: filed.** It is `ledger/2026-11-29-tester-census-misses-old-sentinels.md`, type `meta`, OPEN.
- Its fields match its siblings'.
- OPEN.md line 19 makes a ledger file the row.

### Spec adherence
- [x] **Every acceptance criterion has a passing test.**
  - AC-1, AC-2 and AC-4 to AC-6 are as round 1 found them.
  - AC-3 now holds for an unreadable slot as well: Q5, P5 and K6, and the probe above.
- [x] **No criterion is silently dropped.**
- [x] **No behaviour added that isn't in the story.** Each round-1 change answers a round-1 finding or Amendment 1.

### ADR adherence
- [x] **Amendment 1, item by item:**
  - The fourth case is checked first (`assistantKeys.js:175`, before `:176`).
  - It writes nothing: no scratch folder, no rename, no role (Q5 and the probe).
  - The 409's shape matches the Amendment, and it names no pubkey (P5).
  - `hasStoredFile` decrypts nothing (S5 counts the decrypt calls).
  - `getRelayKeys` is unchanged, and so are the lookups (K6).
  - Adopting keeps `createdAt` (Q6).
  - The lock wording is recorded as a story Deviation.
- [x] **Layering:** no authoring, scores or mixed reader changed in round 1.
- [x] **No new dependencies.**
- [x] **Each commit stays in its lane:**
  - the implementation commit changes no `test/` file;
  - the test commit changes no `src/` or `ui/` file;
  - the ADR commit changes only the ADR.
- [ ] **One stricter reading isn't recorded** (round 2's non-blocking 2).

### Mutants

Each was applied to a clean tree, run against its suite, and reverted with `git checkout -- <file>`. The tree was clean after each one.

| | Mutant | File | Result |
|---|---|---|---|
| A | drop the unreadable check | `assistantKeys.js:175` | killed: Q5 |
| B | drop the `createdAt` carry-through | `assistantKeys.js:185` | killed: Q6 |
| C | drop the classification's fallback dep | `getUserClassification.js:34` | killed: U2 |
| D | `storeRelayKeys` always stamps now | `secureKeyStorage.js:195` | killed: S4, Q6 |
| E | `hasStoredFile` always false | `secureKeyStorage.js:312` | killed: S5, Q5 |
| F | the route drops its unreadable branch | `index.js:567-573` | killed: P5 |
| G | `isKey` drops its hex pubkey and private-key checks | `assistantKeys.js:174` | **survived** (round 2's non-blocking 1) |
| H | drop the try/catch around `getRelayKeys` | `assistantKeys.js:169-173` | killed: Q5 |
| I | "unreadable" whenever no key, file or not | `assistantKeys.js:175` | killed: Q1, Q4 |
| J | accept any truthy `createdAt` | `secureKeyStorage.js:195` | killed: S4 |
| K | round 1's survivor: the hub's taggings check given the work key | `attention.js:346` | killed: X1 |
| L | round 1's survivor: `useAssistantSetupState`'s deps back to `user?.assistantPubkey` | `useAssistantSetupState.js:59` | killed: V6 |
| M | round 1's survivor: delete the ask's own owner check | `assistantKeys.js:164` | killed: Q7 |
| N | make the scratch folder before the unreadable check | `assistantKeys.js:167` | killed: Q1, Q5 |

### Concept-graph integrity
- [x] No handles changed.
- [x] No concept or schema change, so no firmware reinstall.
- [x] N/A: nothing orients via `/summaries`.

### Things tests can't catch
- [x] **No secrets**, in the answers or the logs (the probe above).
- [x] **No debug logging and no commented-out code.**
- [x] **Error paths.**
  - Every unreadable variant above writes nothing.
  - One hand-made record, the role readable but no private key, reads as "asked". Its personal pages then name the owner's key. `getOwnAssistantKeys` throws on it (checked), so a publish from them fails rather than signing under another key. The test plan's line 57 records the case.
- [x] **Concurrency.** The unreadable check runs inside the ask's lock. The ask is still not serialized against a lifecycle restore of the same slot. That is an operator action, as round 1 noted.
- [x] **Readers missed: none.** Round 1 adds one store method, changes one handler's argument, and adds a branch to one route.

### House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

### Findings

#### Blocking
None.

#### Non-blocking
1. **`src/utils/assistantKeys.js:174`: no test reaches `isKey`'s hex checks** (mutant G survives).
   - Q5's variants never get that far. Its "no private key" record omits the field, so `getRelayKeys` throws first (`secureKeyStorage.js:237`).
   - Under G, two hand-made records go wrong:
     - one with a private key but no pubkey is adopted and rewritten, 200, where Amendment 1 says to write nothing;
     - one whose private fields are empty strings answers 500. Nothing is written.
   - The code is right. Optional: add a "no pubkey" variant to Q5's `UNREADABLE` (`test/owner-assistant-own-key.test.js:196`).
2. **`assistantKeys.js:168-175`: the ask's test for "a key" is stricter than Amendment 1's words, and no Deviation records it.**
   - It also refuses two records that do hold a pubkey and a private key:
     - one whose `nsec` field is missing, because `getRelayKeys` decrypts it and throws (`secureKeyStorage.js:238`);
     - one whose private key isn't stored as hex.
   - Neither comes from the writers in use:
     - since bf8fe90a6, `storeRelayKeys` always writes an encrypted nsec, and a hex private key whenever it is given a valid one;
     - records from before that commit hold whatever their writer passed, and the customer path that fills the slot (`generateRelayKeys`) gives hex.

     So only a hand-made or unusual record is refused.
   - It errs on the fail-safe side, writing nothing. Optional: one Deviations line.
3. **`src/api/assistant/index.js:571`: "Restoring a backup of this instance repairs it" claims more than the restore does.**
   - `restoreOwnerAssistant` replaces an unreadable slot only from a backup that carries the owner's key under the same owner (`_identity.js:232-237`). Otherwise it leaves the slot as it is.
   - A backup someone asks for can't be taken while the slot is unreadable (ADR 0002 A2). So the repair needs a backup from before the slot stopped reading.
   - Until the repair, the owner's personal pages act on the SBA, by Amendment 1's unchanged lookups.
   - The sentence is Amendment 1's own, and the words are G5.9.e's: hand both points to G5.9.e.
4. **Comment wording, `index.js:522-535`.**
   - The route's header still says it "Generates and stores a new … keypair … if one doesn't already exist". For the owner it may also adopt or refuse.
   - The new paragraph breaks its sentence mid-line ("What the Edit / Assistant Profile page").

#### Harness friction
1. **`npm test -- --label <text>` is silently ignored.**
   - The runner reads only `GATE_LABEL` (`test/test.js:22`), as `engineering-team/README.md:61` says.
   - This round's brief used the flag, so the record's `label` is null and `gate:status -- --label` can't find the run.
   - A runner that warns about an argument it doesn't read, or a brief template that names `GATE_LABEL=<label> npm test`, would have caught it. This is for an OPEN.md `meta` row.

### Verdict
**PASS**
