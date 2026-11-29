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

---

## Round 2 — 2026-11-28 (HEAD 1b29a175e)

**Diff checked:** `git diff 4b66fba05..1b29a175e`. That covers:
- ADR 0002 Amendment 1 (ea8330cf9);
- the round-1 tests and the test plan's round-1 section (4269698b3);
- Amendment 1's A2 in `_identity.js` and `_jobs.js`, and one new line under the story's Deviations (1b29a175e).

Every changed claim was checked against the code, a mutant or a probe. That includes the tests round 1 asked for.

### Gates (re-run by the reviewer at 1b29a175e, clean tree)

- `npm test` was started before anything was written. The record has `git.dirty: false` and commit 1b29a175:

  `20261128T233907Z-50719-768f [owner-assistant-1-review-r2] started 2026-11-28T23:39:07.222Z on 1b29a175 — FAIL, exit 1, 8715 passed, 55 failed, 668 skipped, 474/474 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

- **The failures are still round 1's nine suites, and nothing else.**
  - Each fails with round 1's counts: 23/3, 0/10, 0/1, 6/6, 3/5, 2/4, 3/21, 2/4 and 14/1.
  - The causes are the same: the log has 51 `Cannot find package 'micromark'` lines and 3 BSD-sed `invalid command code` lines.
  - None of the nine touches this diff.
- **Passed went from 8710 to 8715.** The difference is the five new tests: A8, W7, O10, O11 and O11b.
- **The story's suites pass:** `owner-assistant-authoring` 15/0, `operations/lifecycle/owner-assistant-backup` 12/0 and `owner-assistant-slot-guards` 7/0.
- **Every other lifecycle suite passes:** restore 23, backup 21, upload-backup 10, download-backup 7, backup-job 17, migrate 27, migrate-job 6, list-backups 6, and the rest.
- **The routes' suites pass:** dictionary-edit-concept 35, dictionary-resync-concept 21, dlist-curation-header-endpoint 29, curated-dlist-update-publish 69 and list-headers-my-assistant-disposition 49.
- **Where the mutants and probes ran:** on a `git archive` copy of 1b29a175e in the scratchpad, with the same `node_modules`. Each file was put back from git afterwards. The worktree was never changed while the gate ran, and `git status` is clean.

### Round-1 findings, re-checked

| Round 1 | Disposition | Check |
|---|---|---|
| **B1:** the default owner branch was untested | Fixed (A8) | Round 1's mutants:<br>- M1, which drops `getOwnerAssistantKeys` from the defaults: A8 fails.<br>- M2, which sends the owner through `d.getAssistantKeys`: A3, A4 and A8 fail.<br><br>Both pass at HEAD. A8 is what round 1 asked for: only `getAssistantKeys` is injected. The owner comes from a real conf through `BRAINSTORM_CONF_PATH`. The SBA's key comes from the real `getOwnerAssistantKeys`, over a SecureKeyStorage stand-in in `require.cache`. The cache and the environment are put back afterwards.<br><br>One extra mutant sends the owner through the module's own `getAssistantKeys(pubkey)`. It survives A8, since that also gives the SBA today, but A3, A4 and A5 fail. The test plan's verification claims match these runs. |
| **B2:** the pre-checks were untested | Fixed (O10) | - M3a turns off `_common.js:125`. O10 fails: the wrong-master restore answers 500 "…graph is in place…", the hole round 1 described.<br>- M3b turns off `upload-backup.js:106`. O10 fails: the upload answers 200 and keeps the backup.<br><br>Both pass at HEAD. O10's trace check is not vacuous: it matches the fakes' exact tokens (`stop neo4j`, `load` and `dump`; the archive check is recorded as `check-archive`). |
| **NB1:** the resync route | Amendment A1, with W7 and W6 | The cited lines are right (`resyncConcept.js:36-37`).<br>- M11 makes resync's defaults name `getAssistantKeys`: W7 and W6 fail.<br>- M12 puts `editConcept`'s default back to `getAssistantKeys`: W3, W7 and W6 fail. |
| **NB2:** the older ADRs | Amendment A3 | All five records exist under `decisions/done/`, and each says what A3 says it does. None was edited, as ADR assistant-terms/0001 decision 4 requires. One item round 1 listed with them, the message at `test/curated-dlist-update-publish.test.js:1603`, is not in A3. It is a test message, not a record (see R2-5). |
| **NB3:** a corrupt slot blocks every restore and migration | Amendment A2 | Audited in the next section. |
| **NB4** (`holds`) and **NB5** (mixed case) | Not taken up | Both were optional. Nothing to check. |

### Amendment 1's A2, audited

- **Requested backups and a migration's backup still fail on an unreadable slot.**
  - `takeBackup` still calls `readIdentity()` with no option (`_jobs.js:212`). The requested backup (`:267`) and the migration's backup (`:290`) both go through it.
  - M5 passes `forSafety: true` there, and O3 fails. M9 makes `readOwnerAssistant` never throw, and O3 fails.
  - No test runs a migration over an unreadable slot. It goes through the same call, though, so O3 covers it.
- **The safety backup is right.**
  - Only `_jobs.js:323` passes `forSafety: true`.
  - With an unreadable slot, the safety backup leaves out the owner's key and records `ownerAssistantPubkey: null`. Its manifest passes `writeManifest`'s schema check. O11 checks both.
  - M4 drops the option, and O11 and O11b fail with today's 500.
- **Rename, then write: the code writes first.**
  - The order is:
    1. the new key is stored in a scratch folder (`_identity.js:259`);
    2. the old file is renamed aside (`:261`);
    3. the new file is renamed into the slot (`:262`).
  - I probed with each step made to fail:
    - If the store into scratch fails, the slot is unchanged byte for byte and nothing is renamed.
    - If the final rename fails, the slot is gone, the old bytes are kept byte for byte as `<owner>.json.unreadable-S1`, and the scratch folder is removed. Nothing is lost, but see R2-1.
- **No unreadable bytes are deleted on any path the job takes.**
  - Mutants:
    - M6 overwrites the slot without renaming it aside: O11 fails.
    - M7 renames it aside even when nothing is restored: O11 and O11b fail.
    - M10 uses the wrong suffix, and M13 has the job pass no id: O11 fails on the file's name in both.
  - The kept file keeps its mode (640 in the probe). `listStoredAccounts` lists only the slot.
  - The two other readers of the folder, `customerManager.js:857` and `backup-customers.js:102`, keep only `.enc` names.
  - The one exception is on a path the job never takes (R2-3).
- **The warnings read correctly, and no key material leaks.**
  - The new warning names only the safety backup's id.
  - The other-owner warning is unchanged. It is now pushed onto a list.
  - M8 removes the warning: O11 and O11b fail.
  - O8 still passes, and no new string carries key material.
- **No existing caller breaks.**
  - `readIdentity` has two callers (`_jobs.js:212` and `:323`). Its new parameter defaults to `{}`.
  - `restoreOwnerAssistant` has one caller (`_jobs.js:390`). The only reader of its old `warning` field is now `warnings.push(...ownerAssistant.warnings)` (`:417`).
  - No test and no other module calls either function directly.
- **The story's new Deviations line is accurate.** The job always passes the safety backup's id, and M13 shows that O11 depends on it.

### A1 and A3

Both are done as written (see the table above). The amendment's list of tests matches what was built:
- A8;
- W7, and W6 extended to the sixth route;
- O10: both restores, and the upload with the wrong master key, as round 1 asked;
- O11 and O11b.

### Findings

#### Blocking

None.

#### Non-blocking

1. **R2-1. `_identity.js:261-262`: for a moment there is no owner's slot.**
   - Between the two renames, the slot file doesn't exist.
   - If the second rename fails, the restore fails at `_jobs.js:401` with "…putting the owner's own Tapestry Assistant's key in place failed…". The message names the safety backup, but not the kept file.
   - The slot then stays empty, so a later backup reports no owner's key.
   - Both renames are within the same filesystem, so this is unlikely.
   - Optional fix: hard-link the old file (`fs.linkSync`) to its kept name, then rename the new file over the slot. That leaves no gap.
2. **R2-2. `_identity.js:229`: the answer never says where the bytes went.**
   - The amendment doesn't ask for this.
   - Today an operator learns that the old bytes were kept, and under what name, only by listing secure-keys.
   - Optional: when the bytes are renamed, add "its bytes are kept as <name>" to the warning.
3. **R2-3. `_identity.js:261`: the fallback suffix can delete bytes.**
   - Called twice without a safety id, the second call renames over `<owner>.json.unreadable-restore`, and the first kept bytes are gone. The probe confirmed this.
   - That contradicts the doc comment at `:216-217`.
   - The job never takes this path: its only caller passes the id, and O11 fails without it. So this is not blocking.
   - Optional: refuse a call with no id, or use a unique suffix.
4. **R2-4. Two mutants survive, and one check is looser than round 1 asked.**
   - **M14** renames the old file aside whenever the slot exists, readable or not, and passes all 12 tests. It would leave a replaced but still readable owner's key in secure-keys, misnamed `.unreadable-`. O5 (`owner-assistant-backup.test.js:187`) doesn't check that a readable slot leaves no such file.
   - **M15** drops "so the safety backup doesn't hold it" from the warning, and also passes. `warnsUnreadable` (`:370`) checks only for "owner" and "decrypt".
   - **O10's upload check** is `status !== 200` (`:352`), not the 422 round 1 asked for. The code is still pinned to `not-a-backup`, and the 422 comes from the declaration (`upload-backup.js:36`).

   The code at HEAD is right in all three cases. These are for the Tester the next time the suite is touched.
5. **R2-5. `test/curated-dlist-update-publish.test.js:1603`: a stale message.**
   - S9's assertion message still says "the key is getAssistantKeys(session pubkey) only", but `update.js:288`'s default is now `getAuthoringKeys`.
   - The assertion itself still holds. Only its message is out of date.
   - Carry it to story 4 with A3's list.

### Verdict (round 2)

**PASS**

- Both round-1 blocking items are closed. The new tests fail on round 1's mutants and pass at HEAD.
- Amendment 1's A1, A2 and A3 are done as written.
- A2's code:
  - keeps requested backups and migrations' backups strict;
  - leaves an unreadable owner's key out of the safety backup only;
  - never deletes unreadable bytes on any path the job takes.
- The tests catch every mutant that matters among those I tried.
- The five non-blocking items are optional.

### On PASS (for the session to apply; this reviewer doesn't commit)

- [ ] Set the story's `**Status:**` to `Done` in place, in the same commit as this review.
- [x] Completion detection: the book `owner-assistant` is not complete. This story meets only the first bullet of its acceptance frame, "Nothing moves by accident". The other bullets belong to the stories still to come (Loom G5.9.b, G5.9.c and memo 141), so there is nothing to offer yet.
