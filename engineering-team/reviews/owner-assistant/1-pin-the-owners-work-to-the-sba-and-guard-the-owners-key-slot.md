# Review: Story 1 — Pin the owner's work on their instance to the SBA, and guard the owner's key slot

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-28
**Diff:** `git diff 6ccd91906..HEAD` (commit 40e7f8c8d; story e94dc45b4, ADR 1a6a4434e, tests 511b8be1c, test fix 6077951d9, implementation 40e7f8c8d)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run on a clean tree before anything was written (the record has `git.dirty: false`, commit 40e7f8c8):

  `20261128T230238Z-15790-2279 [owner-assistant-1-review] started 2026-11-28T23:02:38.103Z on 40e7f8c8 — FAIL, exit 1, 8710 passed, 55 failed, 668 skipped, 474/474 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  All nine failures are environmental, and none touches this diff:
  - The eight `operations/export/*` suites fail with `Cannot find package 'micromark' imported from …/src/lib/markdownLinks.js`. `micromark` is declared at `package.json:79` but is missing from this worktree's `node_modules`. The diff touches neither `package.json` nor `markdownLinks.js`.
  - `router-stream-limit-on-connect` P1–P3 fail with `sed: 1: "…": invalid command code f`. That is BSD sed on macOS running the patch script's GNU `sed -i`. The same failures are recorded in review `security-auth-exposure/bible-14-generic-signer-owner-only.md`.
  - **Evidence:** each suite was run on a `git archive` export of `6ccd91906`, using the same `node_modules`. Each failed the same way with the same counts: 23/3, 0/10, 0/1, 6/6, 3/5, 2/4, 3/21, 2/4 and 14/1. The 55 failures add up to the gate's total.

  The story's three suites pass: `owner-assistant-authoring` 13/0, `owner-assistant-slot-guards` 7/0 and `operations/lifecycle/owner-assistant-backup` 9/0. Every existing lifecycle suite passes: backup 21, restore 23, upload-backup 10, download-backup 7, list-backups 6, backup-job 17, migrate 27, migrate-job 6, and the rest. In CI, the binding `stack-free` job installs `micromark` and runs GNU sed.
- [ ] `npm run test:playwright`: not applicable. There is no UI change.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [ ] Every acceptance criterion has a passing test.
  - **AC-1** and **AC-2:** covered only in part. The routes are proven to ask `getAuthoringKeys` (W1–W6). The lookup's owner branch is proven only with its own owner-key dependency injected (A3–A7). The default owner branch never runs in any test (**B1**).
  - **AC-3:** C1 and C2. The mutant that drops the Add New Customer guard fails C1.
  - **AC-4:** C4 and C5. The mutant that drops the `removeCustomerSecureKeys` guard fails both.
  - **AC-5:** O1, O4, O5 and O8. A mutant that makes `readOwnerAssistant` find no slot fails O1, O3 and O5. A mutant that drops the restore's owner comparison fails O6.
  - **AC-6:** O2 and O7, and the existing lifecycle suites pass unchanged.
  - **ADR guards:** the `createSingleCustomerRelay` guard and the customer-restore guard each fail C3 and C6 respectively when removed.
- [x] No criterion is silently dropped.
- [ ] No behaviour added that isn't in the story. Two additions:
  - Deviation 1's pre-checks, which are logged and accepted below but untested (**B2**);
  - Dictionary resync, which inherits the new lookup through `editConcept`'s defaults (non-blocking 1).

## ADR adherence

- [x] Files changed match ADR 0002's Implementation notes:
  - `isInstanceOwner` and `getAuthoringKeys` are added and exported, and the header comment gains its two lines;
  - the three defaults are rewired under their old dependency names, each with a one-line comment naming the ADR (`myAssistantDisposition.js:101`, `dlist-curation/index.js:223`, `update.js:288`). `newConcept.js` and `editConcept.js` are untouched;
  - the four customer guards (`add-new-customer.js:40-47`, `customerRelayKeys.js:60`, `customerManager.js:676` and `:1085`), with `secureKeysKept: 'instance-owner'`;
  - the backup work: `OWNER_KEY_MEMBER`, `readIdentity().ownerAssistant`, `restoreOwnerAssistant` with scratch-and-rename and a silenced console, `OPTIONAL_MEMBERS` and the schema, upload and download order, `summaryOf`, the manifests' `ownerAssistantPubkey`, its own restore `step`, and the warning and answer.

  The ADR's `OWNER_KEY_FILE` is named `OWNER_KEY_MEMBER`, which is cosmetic.
- [x] Layering is respected. The new requires of `assistantKeys` from `customerRelayKeys` and `customerManager` happen at call time. Loading the three modules in each of three orders gave no circular-dependency warning, and every export resolved.
- [x] No new dependencies.
- **The story's Deviations, judged:**
  1. **The pre-checks in `verifyForRestore` and upload:** accepted, and needed. A scratch probe ran the real harness on a backup whose owner's key was under another master key, and on one whose manifest names another pubkey.
     - With the pre-check, both restores answer 422 `damaged-backup` with no graph load, and the SBA's key file and the owner's slot are unchanged. The upload answers 422 `not-a-backup`.
     - Without the pre-check, which is the ADR's design alone, both restores answer 500 *after* the graph is loaded and the SBA's key is replaced, with the admins not restored.

     The deviation fixes a hole in the ADR, but no test holds it in place (**B2**).
  2. **`removeCustomerSecureKeys` returns `'instance-owner'`:** accepted. It matches Decision 2.
  3. **The owner compared ignoring case, and the slot written in lowercase:** accepted. It is consistent with `isInstanceOwner` and `readOwnerAssistant`.
  4. **The download's description:** accepted.
- **Test plan versus ADR:** the ADR's test notes ask for "the five routes driven through their real defaults with the key store faked at `assistantKeys`". The plan instead replaces `getAuthoringKeys` itself in the W tests. That substitution is where B1 lives.

## Concept-graph integrity

- [x] No concept, schema, firmware or wire-format change. Handles stay `39998:<SBA>:<slug>`.
- [x] No firmware reinstall is needed, as the ADR says.
- [x] N/A. No concept orientation was needed.

## Things tests can't catch

- [x] **No secrets in committed files.** The only nsec-shaped string is the placeholder `nsec1qqqq…` in the slot-guards suite.
- [x] **No stray debug logging.** The added log lines are the ones the ADR asks for, and they carry names and pubkeys only.
- [x] No commented-out code.
- [ ] **Error paths:**
  - **Damaged owner's key:** see Deviation 1 and B2.
  - **Other throws after the load** (a rename, or the instance's master key going missing between steps) are left as the existing `restoreIdentity` failures are. The answer names the safety backup and the admins aren't restored.
  - **A corrupt owner's slot:** it now fails every backup (Decision 3), and so every restore, through its safety backup (`_jobs.js:323`), and every migration's backup beforehand. Non-blocking 3.
- [x] **Concurrency:** no path in this story writes the owner's slot outside a lifecycle job. Minting is story 2's.
- [x] **Key material:** O8 covers the answers and logs of the backup and of both restores. Reading every new string confirms it:
  - only pubkeys, plus an eight-character slot prefix in `readOwnerAssistant`'s error;
  - the restore warning names the other owner's pubkey;
  - the customer guards log a name or a pubkey.
- [x] **Backup format compatibility:**
  - A pre-story backup stays valid (O7, and the U-series).
  - `6ccd91906`'s own schema accepts a new manifest with `ownerAssistantPubkey: null`. It refuses one naming `identity/owner-assistant.json`, since `files` has `additionalProperties: false`, as ADR 0002's Consequences say.
  - The download order is manifest, admins, tapestry-assistant, master-key, owner-assistant, then neo4j.dump (O9).
  - Upload's `alreadyHeld` comparison now compares how many members each backup holds.
- [x] **Callers the tests don't exercise:**
  - `customerManagerCli.js:142` (`deleteCustomer`) goes through the guard.
  - `deleteCustomer.js` passes `secureKeysKept` through in its answer.
  - `provision-key` and sign-up are unchanged, which is story 2's.
  - `createAllCustomerRelays.js:129` calls a `createSingleCustomerRelay` it never defines. That was already broken and is not this diff.
  - `resyncConcept.js:36-37` inherits `getAuthoringKeys`.
- [x] **Security:** `isInstanceOwner` is strict. Admins never reach the SBA through `getAuthoringKeys` (A6), so curated-dlist-update/0006's "never `isOwner`: it admits admins (row 269)" still holds.

## House rules check

- [x] Concept Graph API authority respected (not applicable).
- [x] No new lint, typecheck or build tooling.
- [x] No `LEGACY_*` constant touched, and no hard-coded TA pubkey.

## Product-guide adherence *(when the story traces to a PRD)*

Not applicable. The book is acceptance-frame only, and nothing here is visible to a user.

## Findings

### Blocking

1. **`src/utils/assistantKeys.js:57`: nothing tests the default owner branch of `getAuthoringKeys`.**
   - **Why the tests miss it:** every A test injects `getOwnerAssistantKeys` (`test/owner-assistant-authoring.test.js:68-79`). The W tests replace `getAuthoringKeys` wholesale (`:187-203`).
   - **The mutant:** I changed that line to `const d = { getAssistantKeys, ...deps };`. Then `getAuthoringKeys(owner)` throws `d.getOwnerAssistantKeys is not a function`, so the owner's Dictionary, curation and disposition routes would answer 500 *today*. Yet these suites still pass:
     - `owner-assistant-authoring` 13/0;
     - `dictionary-edit-concept` 35/0, `dictionary-resync-concept` 21/0, `dictionary-wired-create` 28/0 and `dictionary-entry` 26/0;
     - `dlist-curation-header-endpoint` 29/0 and `dlist-curation-merge-preserve` 16/0;
     - `curated-dlist-update-publish` 69/0 and `-update-preview` 34/0;
     - `list-headers-my-assistant-disposition` 49/0.
   - **A second mutant survives too:** binding the owner branch to `getAssistantKeys(owner)`, the exact regression story 2 risks.
   - **Why it matters:** ADR 0002's Consequences rest on "the sentinel test says so", but the sentinel pins the routes' wiring, not this line.
   - **Asked change (Phase 3, Tester):** add a test that calls `getAuthoringKeys(owner, deps)` with only story 2's routing stood in: `getOwnerPubkey`, and `getAssistantKeys` returning the owner's own key. The SBA's key must come from the *real* `getOwnerAssistantKeys` over a SecureKeyStorage stand-in in `require.cache`, as the slot-guards suite does at `:47-55`. Assert that the SBA's key comes back. Better still, drive one W route through the real `getAuthoringKeys` the same way, which is what the ADR's test notes asked for.

2. **`src/operations/catalog/lifecycle/_common.js:125` and `upload-backup.js:106`: Deviation 1's pre-checks have no test.**
   - **The mutant:** with both conditions set to `false`, `owner-assistant-backup` stays 9/0, `restore` 23/0 and `upload-backup` 10/0.
   - **Why it matters:** the story records the behaviour ("a bad key is refused as `damaged-backup` or `not-a-backup` before the graph is touched"). Per the probe above, it is the only thing between a damaged backup and an instance left with the backup's graph and SBA key but not its admins.
   - **Asked change (Phase 3, Tester):** add an O10 that restores two kinds of backup:
     - one whose `identity/owner-assistant.json` is encrypted under another master key;
     - one whose `ownerAssistantPubkey` names another key.

     Each must answer 422 `damaged-backup`, with no graph load, and with the SBA's key file and the owner's slot unchanged. Uploading the first must answer 422 `not-a-backup`.

Neither item asks for a change to `src/`.

### Non-blocking

1. **`src/api/adoption/resyncConcept.js:36-37`:** Dictionary resync inherits `getAuthoringKeys` through `editConcept`'s defaults, so it is a sixth route pinned to the SBA. That is right under ADR 0001 Decision 2, but neither the story nor ADR 0002 names it, and W6 doesn't cover it. Name it in ADR 0002, and add it to the sentinel.
2. **Older ADRs describe these routes' key as `getAssistantKeys(session)`, or "the caller's own Assistant":**
   - list-headers-disposition/0003 (its title, and step 2 at `:203`);
   - list-headers-disposition/0004 (rows 2 and 4);
   - dlist-curation/0004 (`:154-156`, "`getAssistantKeys` already encodes that");
   - curated-dlist-update/0003 (`:98`);
   - curated-dlist-update/0006 (`:53` and `:69`, "choose the key only with `getAssistantKeys`").

   The test message at `test/curated-dlist-update-publish.test.js:1603` says the same. All of this is true today, but wrong for the owner after story 2. These ADRs sit under `done/`, so one line in ADR 0002 naming them as refined, or story 4, should carry it.
3. **A corrupt owner's slot blocks every restore and every migration**, not just backups. Their safety backup or backup beforehand calls `readIdentity`, and `readOwnerAssistant` throws (`_identity.js:110`). ADR 0002 decides this for backup only. Worth one line in its Consequences before story 2 mints into that slot.
4. **`src/operations/catalog/lifecycle/_store.js:188`:** `holds` doesn't show `ownerAssistantPubkey`, so the backup list can't say which backups carry the owner's key. That key is now material that admins download. This is optional.
5. **The mixed-case owner exception to AC-2.** AC-2's "same key as before" holds for lowercase hex. When `BRAINSTORM_OWNER_PUBKEY` is configured in mixed case, the owner now reaches the SBA, where the exact comparison in `getAssistantKeys` (`assistantKeys.js:27`) didn't. That is arguably a fix, but it is a change.

### Harness friction *(each becomes an OPEN.md row, type `meta`)*

1. **Phase 3 verified the new suites only by running each file directly, not through the gate.** So the gate's process.env hermeticity check didn't fire until Phase 4, and its fix landed as a Phase-4 commit to the Tester's suite (6077951d9). That commit changes no assertion and is disclosed, so it is harmless here. Phase 3's Verification should include a gate run (`npm test` with `GATE_PART`, or the unit runner) of the new suites.

## Verdict

**CHANGES_REQUESTED**

Back to Phase 3 (Tester) for the two tests in B1 and B2. No change to `src/` is requested. The implementation is correct as far as I could verify it, by reading, by mutants and by a scratch probe.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place (not applicable: CHANGES_REQUESTED).
- [ ] Completion detection (not applicable).
