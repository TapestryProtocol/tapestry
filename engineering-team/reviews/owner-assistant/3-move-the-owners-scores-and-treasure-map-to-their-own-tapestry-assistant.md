# Review: Story 3 — Move the owner's scores and Treasure Map to their own Tapestry Assistant

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-29
**Diff:** `git diff c751c1cfa..HEAD` (HEAD c72515cfb). The commits: story 7a95d3d04, ADR b8472ce58, failing tests and test plan 8148296ae, implementation c72515cfb. The implementation commit changes no file under `test/` (`git show --stat c72515cfb`).

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run as `GATE_LABEL=g59c-review npm test` on the clean committed tree, before anything was written:

  `20261129T184153Z-97675-ec2a [g59c-review] started 2026-11-29T18:41:53.387Z on c72515cf — FAIL, exit 1, 8899 passed, 55 failed, 659 skipped, 481/481 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **The nine failures are the known environmental ones, and nothing else failed.** The eight `operations/export/*` suites need `micromark`, and `router-stream-limit-on-connect` fails on every base commit. The diff touches none of their files.
  - **The run record is clean.** `git.dirty` is `false` on `c72515cfb`, and `strayErrors` is `[]`.
  - **The suites this story adds or re-aims all pass:**

    | Suite | Passed / failed / skipped |
    |---|---|
    | `owner-assistant-score-handover` | 57 / 0 / 0 |
    | `owner-assistant-score-surfaces` | 27 / 0 / 0 |
    | `owner-assistant-own-key-wiring` | 16 / 0 / 0 |
    | `assistant-self-map-check` | 95 / 0 / 0 |
    | `assistant-self-map-publish` | PASS |
    | `assistant-shared-categories` | PASS |
    | `openapi-coverage`, `operations` (49 / 0), `assistant-taggings-publish`, `scheduled-search-and-house-scores-refresh`, `open-ranking-search`, `setup-status`, `stack-free-npm-test`, `admin-action-sweep*` | all PASS |

- [x] **UI build:** from `ui/`, `npx vite build --outDir <scratchpad>/ui-dist` builds in 21 s. The only warning is the chunk-size one that was already there.
- [ ] `npm run test:playwright`: not run. The local stack serves the main checkout, not this worktree. The test plan's three out-of-reach items are still open: the activate page pressed with a NIP-07 signer, a real score run importing both sets, and strfry and Meilisearch holding them.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [ ] **Every acceptance criterion has a passing test: no.** Two AC sentences are unmet, and the tests that claim them pass on a narrower reading (blocking 1 and 2).
- [ ] **No criterion is silently dropped: no.** AC-3 bullet 3's "the page then shows the step as done" and AC-7 bullet 4's editor marker are narrowed without a story correction. AC-4 bullet 3's "at no point" has a reachable hole (blocking 3).
- [x] **No behaviour beyond the story.** The two unlisted refusal lines are recorded under § Deviations (non-blocking 6).

| AC | Where it's built | What tests it | Holds? |
|---|---|---|---|
| AC-1: nothing changes before the ask | `readOwnerScoresState` returns before any Map read (`src/api/owner-scores/index.js:73-74`). For customers and an owner who hasn't asked, the own lookup falls back to the work key: `status.js` `evaluateSteps`, `trustedContent.js:72`, `myAssistants.js`, `scores.js`, `info.js`. The builder calls `getAssistantKeys` for anyone else (`owner-scores/index.js:112`) | S1, P3, P4, H3, D1, G3, T3, Y3, S2, Q2 | Yes |
| AC-2: both keys publish | `decide()` (`owner-scores/index.js:166-177`); `ownerScoreSigners.js:55-78`; `buildEvents`, one import per key (`publish_kind30382.js:250-256`). Their own key's self-entries come through `syncScoreClaims` with the remembered choice. Its live check counts the owner's schedules (`selfMap.js:390-395`) | H4, G2, K2, K3, D1, C5, C6, self-map-check G1 | Yes |
| AC-3: the owner re-signs; activate waits | The builder (`create-unsigned-kind10040.js:58-59`, `ownerScoresProviderFor`); `moving` and `ownScoresLanded` (`status.js` `evaluateSteps` and handler); `ActivateMove.jsx`; `Placeholders.jsx:40-44`; the step line (`setup/Index.jsx:129-133`) | P1, P2, M1–M7, S2–S4, T1, T2, T4, B1, B2, U2–U5, X2 | **No: blocking 1.** After a successful press the activate page shows "Placeholder page." |
| AC-4: the SBA hands over, then stops | `decide()`: the SBA's step only once `handedOver`, and `sbaSigns: false` only when `ok && claimsScores === false` (`owner-scores/index.js:174-176`). `syncScoreClaims` (`selfMapPublish.js:335-358`) runs in the press lock. The legacy publisher goes through `ownerScoreSigners`; the deprecated one refuses (`publish_nip85_30382.js:363`) | H5–H10, C1–C4, C7, C8, G1, G4, G5, L1, L2, M4, M5 | **No: blocking 3.** The stop can follow a read that missed the SBA's newest self-Map |
| AC-5: nothing is deleted | No kind 5 and no empty 30382 is built. The self-Map re-sign is the press's merge, which keeps other tags. The loader skips the SBA's load after the hand-over and drops nothing | N1, D1, C3 | Yes |
| AC-6: search follows | The loader's `ownerDelegates` (`loadScoresIntoMeilisearch.js:45-58`); Open Ranking's suffix (`open-ranking/search.js:92-98`); the 60 s memo (`owner-scores/index.js:125-138`); the House Search Defaults notice (`SearchPreferences.jsx:617`) | O1–O3, S1, S2, D1, D2, U6, T1 | Yes, with non-blocking 3 and 4 |
| AC-7: score surfaces follow; Trusted Lists stay | Scores route and page, NIP-85 info, the hub's score row (`attention.js:389`), My Assistants' `localKeys`, the tags panel (`TreasureMapTagsPanel.jsx:127-128`), the editor's relay hints (`editTreasureMap.js:212-219`). `TlOptInCard.jsx` is untouched | R1, R2, Q1, Q2, Y1–Y3, E1–E4, U1, X1, V2, V5 | **No: blocking 2.** The editor's category cards don't mark their own key |
| AC-8: the words | `steps.js` `ACTIVATE_STEP.movingText` and `.move`; the ask panel's paragraph; the notice. All match § Words verbatim | U2, U6, U7 | Yes. Two extra refusal lines are recorded (non-blocking 6) |

**Mutants.** Each was applied to a scratch `git archive` export of HEAD, outside the worktree, then run against the named suites through `run()` and reverted. The worktree was never touched; `git status` stays clean.

| # | Mutant | Result |
|---|---|---|
| M1 | the SBA stops whatever its self-Map claims | killed: H7 |
| M2 | `syncScoreClaims` presses even when the score part is right | killed: C2, C6 |
| M3 | anyone may run the hand-over | killed: H1, H2 |
| M4 | `handedOver` ignores `ownScoresLanded` | killed: S3, O1, H10 |
| M5 | `scoresMoved` reads only the literal rows | killed: M4, M5 |
| M6 | the publisher drops the G6 rule | killed: G6 |
| M7 | the live check goes back to `isOwner` (decision 3 undone) | killed: self-map-check G1 |
| M8 | search memoizes a failed read | killed: O3 |
| M9 | the loader always loads the SBA | killed: D1 |
| M10 | a Map naming the SBA is never `moving` | killed: T1, T4, wiring X2 |
| M11 | Trusted Content compares scores with the work key | killed: Q1 |
| M12 | the activate press skips its `relayPubkey` refusal | **survived** (non-blocking 1) |
| M13 | a state that didn't finish stops the SBA | killed: H8 |
| M14 | the builder names the SBA whatever has landed | killed: P1 |
| M15 | the deprecated publisher no longer refuses | **survived** (non-blocking 1) |
| M16 | the House Search Defaults notice never shows | **survived** (non-blocking 1) |
| M17 | Open Ranking keeps the SBA's columns | killed: S1, S2 |
| M18 | their own key's self-Map step is skipped | killed: H4, H5 |

**The re-aimed sentinels (8148296ae).** I read all six: wiring X1, X2, V2 and V5, self-map-publish S3 and shared-categories S4. None drops what it guarded:
- **V5** still pins the roster, adoption, Trusted Content and `listInstanceAssistants` to the old lookups. It also checks that the builder no longer calls `getAssistantKeys(`.
- **S3** admits `src/api/owner-scores/index.js` only through `syncScoreClaims`, never the press, the handler or the route.
- **V2** keeps `TlOptInCard.jsx` and the DList pages on the not-own list.
- **AC-11** of `scheduled-search-and-house-scores-refresh` passes unchanged, and the owner's `.sh` still calls the loader with no arguments.

## ADR adherence

- [ ] Files changed match the implementation notes: yes, decision by decision. Decision 2's guarantee is not kept, though (blocking 3).
  - **1, one state derived on read:**
    - followed. `scoresMoved` is pure and uses `mapGroups`, `buildProbes` and `dutiesOf` (`src/lib/owner-scores.js:38-42`).
    - `readOwnerScoresState` reads the Map as `/setup` does and stores nothing.
    - A Map read that doesn't finish, or their own key's private key that can't be read, answers `finished: false`.
  - **2, the route decides and hands over:**
    - the route, its order and the fallback are followed.
    - The step order is followed: their own key first, then the SBA only when `handedOver`.
    - The admin refusal sits in the handler (`owner-scores/index.js:180`).
    - **The guarantee in step 4 is not kept.** Step 4 says "`sbaSigns` is false only when the SBA's newest version, found or just published and imported here, has no score self-entry". The implementation reads with the check's weaker lookup (blocking 3).
  - **3, the live check:** followed exactly (`selfMap.js:390-395`). `evaluateSelfMap` keeps `isOwner`, so X3 holds.
  - **4, builder, activate and page:** followed as written. The page's last line ("For everyone else it stays the placeholder") is what leaves AC-3's "shows the step as done" unmet (blocking 1).
  - **5, search and the loader:**
    - followed. The memo is 60 s, per process, and doesn't keep a failure.
    - The loader tries every delegate and exits 1 once (a recorded Deviation).
    - The `.sh` pre-sync stays the SBA's.
  - **6, the surfaces table:** followed row by row. The editor row is built as "relay hints for either" only, which is narrower than AC-7 (blocking 2).
- [x] **Layering is respected.** The score scripts never call `applySelfMap`. They reach the press only through the loopback route, inside the control panel's lock.
- [x] **No new dependencies.**
- [x] **Deviations:** the nine recorded ones match the diff. I found none unrecorded beyond the findings below.

## Concept-graph integrity

- [x] No concept, schema, firmware or wire-format change. Kinds 30382 and 10040 keep their shape. No handles, and no firmware reinstall.
- [x] Not applicable: no concept lookups.

## Things tests can't catch

- [x] **No secrets committed.** No 64-hex literal and no TA pubkey was added under `src/` or `ui/`. The SBA's key is read at runtime: `getOwnerAssistantPubkey` and `getOwnerAssistantKeys` on the server, `user.assistantPubkey` in the UI. `LEGACY_*` is untouched.
- [x] **No debug code.** The added `console.*` lines are operational logs in each script's existing style. No `TODO`, and no commented-out code.
- [x] **Error paths.**
  - The route answers 500 with a fixed message.
  - `ownerScoreSigners` falls back on any non-success.
  - `importToStrfry` always resolves, so a failed own-key import never skips the SBA's set.
  - The status route returns no private key.
- [x] **Who may run the hand-over.** In `src/middleware/auth.js:360-371`, the score run's loopback call has no proxy header, so it is `localTrusted`. A proxied request with a spoofed `X-Forwarded-For` is remote. `OWNER_ACTION` admits admins, and the handler then refuses them (H1).
- [ ] **Concurrency.** The hand-over and a Settings-tab press share `withAssistantLock` (C8). But the stop is decided on a weaker read than the press's (blocking 3). Concurrent Open Ranking requests at memo expiry each read the state (non-blocking 4).
- [x] **Nothing deleted.** No NIP-09 deletion and no empty 30382. The self-Map re-sign is a replacement that keeps every other tag.
- [x] **Signing as the SBA.** The SBA signs only on the fail-safe paths the ADR names (non-blocking 2), and never under their own key's name (G5).

## House rules check

- [x] Concept Graph API authority: not engaged; no concepts.
- [x] No new lint, typecheck or build tooling.
- [x] Per-deployment TA pubkey: no literal, and it is read at runtime on both sides (U8).
- [x] ADR 0015's `LEGACY_*` constants are untouched.

## Product-guide adherence

- [x] Not applicable. No product-team PRD backs this story. Its words are its own § Words, approved at the gate.

## Findings

### Blocking

1. **`ui/src/pages/setup/Placeholders.jsx:40-44`, with `ui/src/pages/setup/ActivateMove.jsx:64-65`: after a successful press, the activate page goes back to the placeholder.** AC-3 bullet 3 (story line 47) says: "The page then shows the step as done."
   - **What happens.** The press publishes the Map, sets the phase to `idle` and calls `refresh()`. `/setup` then answers `activate.done: true`, and `moving` is false, because `moving` requires `!done`. So `SetupActivate` renders `SetupStepPlaceholder`: "**Placeholder page.** This page will set up your Treasure Map…". That reads as if nothing happened.
   - **Before that,** while the refresh is in flight, the "Sign my Treasure Map" button shows again.
   - **The tests.** U4 (`test/owner-assistant-score-surfaces.test.js:353`) pins "stays the placeholder otherwise", and no test checks the page after a press.
   - **The source.** ADR decision 4's last line ("For everyone else it stays the placeholder") narrowed the AC without a § 7 correction.
   - **Asked change:** after a successful press, the activate page shows the step as done, for example with the existing `ACTIVATE_STEP.doneText`, not the placeholder, and the button doesn't come back while the refresh is in flight.
     - One way: `SetupActivate` renders a done view for an owner who has asked (`user.ownAssistantPubkey !== user.assistantPubkey`) whose step is `done`.
     - Record the scope choice as a Deviation, or have the Architect amend decision 4's last line.
     - The Tester adds a test for the done view.

2. **`ui/src/pages/treasure-map/Index.jsx:801` (and `:258`, `:295`, `:550-551`; `ui/src/pages/treasure-map/manageTreasureMap.js:181`): the editor's category cards still mark only the SBA as the owner's own.** AC-7 bullet 4 (story line 67), settled by the owner at the planning gate as open question 3, says: "In the Treasure Map editor and its tags panel, the owner's own Tapestry Assistant is marked as theirs, as the SBA is today."
   - **What happens.** The page builds `localPubkeys` (`:769-773`) but passes it only to `makeRelayFor`. `CategoryCards` still gets `localPubkey`, which is `user.assistantPubkey`, the SBA for the owner. So `categoryCards` and `CategoryDetails` give the `is-local` avatar mark to the SBA only.
   - **After the move,** the Scores card shows their own Tapestry Assistant's avatar unmarked, while the lists and concepts cards show the SBA's marked. Story open question 3 named this exact failure: "show the owner's own Tapestry Assistant as a stranger's key".
   - **What already works.** Edit mode's picker does mark both keys "Local", through My Assistants' `local: true` rows. The tags panel is right.
   - **The test.** E2 (`test/owner-assistant-score-surfaces.test.js:273`) checks only that the identifiers `localPubkeys` and `ownAssistantPubkey` appear in the source, so it passes without the marker.
   - **Asked change:** mark either key in the cards and the details panel. Let `categoryCards` take the set, as `makeRelayFor` does, and pass it from the page. The Tester adds a behaviour test of `categoryCards` with both keys; the module is pure.

3. **`src/api/assistant/selfMapPublish.js:342`, then `:346`, `:350`, then `src/api/owner-scores/index.js:175-176`: the SBA can stop after a read that missed its newest self-Map.** AC-4 bullet 3 (story line 52) says: "At no point does the SBA's newest self-Map claim scores it has stopped publishing." ADR decision 2 step 4 promises `sbaSigns: false` "only when the SBA's newest version, found or just published and imported here, has no score self-entry".
   - **The read.** `syncScoreClaims` gathers with `forWrite: false` and without the press's checked copy (`stored`). That is the check's lookup. When this instance's scan succeeds but holds no SBA self-Map, it returns `finished: true, latest: null` as soon as no outside relay answers, or the ones that answer don't hold it. It ignores the copy that Amendment 3 keeps for exactly this case. After an older restore, it returns the local older version without looking outside.
   - **What follows.** `foundScores` is empty, and the handed-over should-say is empty too. So it answers `{ ok: true, claimsScores: false }`, and the route stops the SBA while its newest self-Map, held outside or in the copy, still claims the scores.
   - **The press reads strictly.** For the same case, `applySelfMap` answers `not-read`, which keeps the claim standing.
   - **Probed** on the real `lookupSelfMap`, with an empty local scan and no relay answering:
     - non-strict (what `syncScoreClaims` uses): `{"finished":true,"latest":null}`, and `syncScoreClaims` then answers `{"published":false,"claimsScores":false,"ok":true}`;
     - strict (what the press uses): `{"finished":false,"reason":"no-relay-answered"}`.
   - **When it happens:** only after local strfry has lost or rolled back the SBA's self-Map, a wipe or restore that BIBLE §30 and Amendment 3 plan for. The stale claim lasts until a run's read happens to find it.
   - **Asked change:** decide the score part on a read at least as strict as the press's.
     - Gather with `forWrite: true` and `stored` from `checkedCopy` (`:163`, same module).
     - Treat a lookup that didn't finish as the claim standing.
     - This tightens the code to the ADR's own stated guarantee, so record it as a Deviation rather than amending the ADR.
     - The Tester adds two tests: a local-empty, outside-silent read keeps `claimsScores` true, and a copy newer than the local version counts.

### Non-blocking

1. **Three source-pattern tests survive behaviour mutants.** Each checks that names appear, not what the code does. The code is right today in each case: `ActivateMove.jsx:54`, `publish_nip85_30382.js:363` and `SearchPreferences.jsx:617`.
   - M12: U5 (`test/owner-assistant-score-surfaces.test.js:360`) passes with the `relayPubkey` refusal disabled.
   - M15: L2 (`test/owner-assistant-score-handover.test.js:644`) passes with the deprecated publisher's refusal disabled.
   - M16: U6 (`test/owner-assistant-score-surfaces.test.js:376`) passes with the notice never shown.
   - Optional: behaviour tests, such as rendering the notice condition, or `publishNip85()` over a stand-in `hasAskedForOwnAssistant`.
2. **The SBA can still sign the owner's scores after the hand-over, on fail-safe paths.** AC-4 bullet 4 says literally: "Once the hand-over is done, nothing on the instance signs the owner's scores with the SBA". The paths:
   - a state that doesn't finish (`owner-scores/index.js:169`; ADR decision 2 step 1);
   - the route down (`ownerScoreSigners.js:59-63`);
   - their own key unreadable in the publisher (`:74`; test plan G6, a recorded Deviation).

   Signing without a score self-entry claims nothing, so § 9.2 is kept. No change asked; the owner should know the sentence has these exceptions.
3. **Open Ranking can switch to their own key's columns before those columns are loaded.**
   - **Why.** `handedOver` (`owner-scores/index.js:96`) needs only one 30382 by their own key in strfry, not its columns in Meilisearch.
   - **When.** If the owner moves their Map by hand before their own key's first set (the editor allows it), the gap lasts from the import until the loader finishes. If their own key's Meilisearch load fails, it lasts until a load succeeds.
   - **The effect.** `open-ranking/search.js:92-98` sorts on `wot_rank_<own>`. nostr-search drops a sort on a field that isn't sortable (`nostr-search/src/search.js:69`), so results come back unranked, every rank 0 (`search.js:50`).
   - Optional: also require the column to exist (`src/api/_shared/povStatus.js:65` already reads `fieldDistribution`), or file a follow-up.
4. **Open Ranking's memo has no shared in-flight read and no negative memo** (`owner-scores/index.js:125-138`).
   - At expiry, concurrent public requests each run `readOwnerScoresState`: a strfry scan, their own key's decryption, and possibly outside relay reads.
   - While a read keeps failing, every request pays that, on a public path.
   - The ADR chose "a failed read is not memoized past one call". Optional: share the pending promise, and keep a failure for a few seconds.
5. **The SBA keeps claims that speak for none, between "moved" and "landed".** In that window, the SBA's step runs only once `handedOver` (`owner-scores/index.js:172-174`), so its score self-entries stay while the owner's Map no longer gives it scores. § 9.2 says to remove such an entry "as soon as it learns". The window is reachable only with a hand-edited Map, lasts one run, and follows ADR decision 1. No change asked.
6. **The words.**
   - **Two lines not in § Words.** The activate page's refusal reasons, "it would not name your own Tapestry Assistant for your scores yet." and "no relay accepted it." (`ActivateMove.jsx:55`, `:63`), are recorded under § Deviations for memo 140. AC-8 says the owner approves the words, so put them to the owner, or accept the deferral.
   - **The hub's scores row reads as shared.** Between the ask and the move, the hub's Trusted Content row for scores reads "shared entirely", because the SBA is not their own key (`trustedContent.js:72-74`). That is AC-7 as written, but /setup calls the same state "moving". This is for G5.9.e's words pass.
7. **Browser check, once on staging.** As the owner who has asked:
   - press the activate page with a NIP-07 signer, before and after their own key's first set;
   - see the editor's cards after the move;
   - see House Search Defaults after the hand-over.

   Then one real owner run should show both sets in strfry, and a later run only their own key's.

### Harness friction

1. **Two ADR narrowings went unlisted.** ADR § 7 listed two story corrections, but two more narrowed the story without a listing:
   - decision 4's "for everyone else it stays the placeholder", against AC-3's "the page then shows the step as done";
   - decision 6's editor row, "relay hints for either", against AC-7's "marked as theirs".

   The Tester's source-pattern tests (U4, E2) then pinned the narrower readings, so the gap passed Phase 3 and Phase 4 unseen. Suggested `meta` row: the ADR template's corrections section, or the Phase 3 coverage map, walks every AC sentence and names the decision, or the behaviour test, that carries it.

## Verdict

**CHANGES_REQUESTED**

The server half is well built:
- one derived state;
- a single writer per self-Map;
- fail-safe fallbacks, with the run depending on the control panel only to stop the SBA;
- 15 of 18 mutants killed.

The gate is clean apart from the nine known environmental suites. But three AC sentences are unmet:
- AC-3: the activate page after the press (blocking 1);
- AC-7: the editor's own-key marker (blocking 2);
- AC-4: "at no point" (blocking 3), whose stop follows a weaker read than the press it stands in for.

All three are small, local fixes. Each needs a Tester addition, since the existing tests pass on the narrower reading.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Not applicable: the verdict is CHANGES_REQUESTED. The story stays `Approved`, and the report is left uncommitted for the session.
- [ ] Completion detection: not performed, since the verdict is not PASS. The epic's story 5 (G5.9.e) is also still open.
