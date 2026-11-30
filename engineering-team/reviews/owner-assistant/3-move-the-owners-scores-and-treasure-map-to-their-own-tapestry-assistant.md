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

## Round 2

**Reviewer:** Claude (acting as Reviewer), a fresh reviewer agent
**Date:** 2026-11-29
**Diff:** `git diff f592b2a4e..HEAD` (HEAD 5930a2ca1) for round 1, and `git diff c751c1cfa..HEAD` for the whole change.
- **The commits:** b02d2a7ec has the round-1 failing tests and the test plan's Round 1 section. 722d61458, f5e6d26c9 and 1e3e04e58 are re-aims. 5930a2ca1 is the implementation.
- **No mixing:** the implementation commit changes no file under `test/`, and the four test commits change only `test/` and the test plan.

### Quality gates (run by reviewer, not trusted)

- [x] **`npm test`**, run as `GATE_LABEL=g59c-review2 npm test` on the clean committed tree:

  `20261129T192515Z-92654-2f24 [g59c-review2] started 2026-11-29T19:25:15.282Z on 5930a2ca — FAIL, exit 1, 8909 passed, 56 failed, 659 skipped, 481/481 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/graph/update-node-shared`

  - **Nine of the ten failures are the known environmental ones:** the eight `operations/export/*` suites need `micromark`, and `router-stream-limit-on-connect` fails on every base commit.
  - **The tenth, `operations/graph/update-node-shared`, is load flake, not this change.**
    - In the gate, test SN11 failed after 75 s with "the child printed no result". My UI build, browser probe and mutants were running at the same time.
    - Run alone on a scratch `git archive` export of HEAD, the suite passes 13 of 13 in 9 s.
    - No file in `git diff c751c1cfa..HEAD` is on its path, and the test plan's census recorded it as flaky on HEAD before this story.
  - **The run record is clean.** `git.dirty` is `false` on `5930a2ca1`, and `strayErrors` is `[]`.
  - **The suites this story adds, re-aims or brushes all pass:**

    | Suite | Passed / failed / skipped | Since round 1's review |
    |---|---|---|
    | `owner-assistant-score-handover` | 58 / 0 / 0 | +1 (L3) |
    | `owner-assistant-score-surfaces` | 34 / 0 / 0 | +7 (U9–U13, E5, E6) |
    | `assistant-self-map-publish` | 95 / 0 / 0 | +3 (OA1–OA3) |
    | `owner-assistant-own-key-wiring` | 16 / 0 / 0 | |
    | `assistant-self-map-check` | 95 / 0 / 0 | |
    | `assistant-shared-categories` | 21 / 0 / 0 | |
    | `appearance-setting-working` | 14 / 0 / 0 | |
    | `manage-treasure-map-cards`, `treasure-map-edit-mode`, `treasure-map-card-details` | 31 / 0, 48 / 0, 17 / 0 | |
    | `openapi-coverage`, `operations`, `setup-status`, `open-ranking-search`, `scheduled-search-and-house-scores-refresh`, `stack-free-npm-test` | all pass | |

- [x] **UI build:** from `ui/`, `npx vite build --outDir <scratchpad>/ui-dist` builds in 2 min 13 s, slow because the gate was running beside it. The only warning is the chunk-size one that was already there.
- [x] **A browser probe of the activate page.** This is a scratch script, not a Playwright suite, and it is not committed.
  - **The setup.** It serves the build above to Chromium. Every host but 127.0.0.1 is unresolvable, so nothing left the machine.
  - **The stand-ins.** Every `/api` call gets a stand-in answer:
    - an owner who has asked, so `assistantPubkey` is the SBA and `ownAssistantPubkey` their own key;
    - `/setup`'s activate step `moving` with `ownScoresLanded`;
    - the builder naming their own key, and `/api/strfry/publish` succeeding;
    - after the publish, `/setup` answering `done` 800 ms later, or answering 500.

    A stand-in `window.nostr` signs.
  - **What it records:** a MutationObserver logs every distinct text of `<main>`. The result is under round 2's blocking 1.
- [ ] `npm run test:playwright`: not run. The local stack serves the main checkout, not this worktree.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### Round 1's findings

**Blocking 1 (AC-3, the activate page after the press): not resolved.** It is round 2's blocking 1, below.
- **The button no longer comes back.** That half of the asked change is met.
- **The page ends on the done line once `/setup` answers.**
- **But between the press and that answer, the page shows the placeholder.** If the refresh fails, it stays on the placeholder.

**Blocking 2 (AC-7, the editor's cards mark either key): resolved.**
- **The code.**
  - `categoryCards` builds its marks from `localKeySet({ localPubkey, localPubkeys })` (`ui/src/pages/treasure-map/manageTreasureMap.js:174-176`, `:185-192`).
  - The details panel marks `locals.has(tag.pubkey)` (`ui/src/pages/treasure-map/Index.jsx:273`, `:296`).
  - The page hands the pair to the cards, to both card branches and to the details (`Index.jsx:551-552`, `:617-622`, `:802`).
- **Where the keys come from.** The pair is the session's `assistantPubkey` and `ownAssistantPubkey` (`Index.jsx:770-772`), never a literal. For a customer the two are the same key, and the set holds it once.
- **The tests.**
  - E5 runs `categoryCards` as behaviour. Mutant R2-10 is killed.
  - E6 checks the page's wiring by source. R2-11 is killed, and R2-12 survives (non-blocking 1 below).

**Blocking 3 (AC-4, the stop after a weak read): resolved.**
- **The read is the press's read.**
  - `syncScoreClaims` reads with the press's checked copy and `forWrite: true` (`src/api/assistant/selfMapPublish.js:344-345`).
  - It counts the self-Map as read only when both the answer and the lookup finished (`:347`).
- **An unread self-Map leaves the claim standing.** It answers `ok: false, claimsScores: true` (`:351`, `:353`). The route stops the SBA only on `ok === true && claimsScores === false` (`src/api/owner-scores/index.js:175-176`).
- **`foundScores` is the newest version's.** The `forWrite` lookup takes the newest across this instance's relay, the copy and the outside round (`src/api/assistant/selfMap.js:263-279`). `evaluateSelfMap` takes `published` from that lookup (`src/lib/self-map/index.js:519`).
- **The tests run the real modules.** OA1–OA3 run the real `gatherSelfMap`, `lookupSelfMap` and `applySelfMap` over an in-memory strfry, relays and copy (`test/assistant-self-map-publish.test.js:295-343`, tests at `:1877`, `:1885`, `:1891`).
  - OA2 is round 1's probe made a test: nothing here, no copy, no relay answering.
  - Mutants R2-1, R2-2 and R2-3 are all killed.
  - Under R2-2, OA1 rightly passes: without the copy the read can't finish, so the claim stands.
- **Signatures.** Outside reads verify (`src/api/_shared/relaySource.js:285`) and the copy is checked (`selfMapPublish.js:163-171`). One gap is left: this instance's relay can hold unverified events (non-blocking 2 below).

**Non-blocking 1 (three source-only tests): resolved.**
- M12, the press's `relayPubkey` refusal, is now R2-8, killed by U11 and U5.
- M15, the deprecated publisher's refusal, is now R2-16, killed by L3. L3 runs `publishNip85()` over stand-in key and config modules. The `require.main === module` guard keeps `publishNip85_deprecating.sh`'s `node <file>` call working.
- M16, the House Search Defaults notice, is now R2-13, killed by U13. R2-14 (ignoring `handedOver`) and R2-15 (the page never showing it) are killed by U13 too.

**Non-blocking 2–5 and 7:** unchanged. No change was asked.

**Non-blocking 6 (the words):** a third refusal line not in § Words has joined the other two: "it was not signed by you." (`ui/src/pages/setup/moveScores.js:56`). It is recorded under § Deviations. It is the same open question for the owner as the other two.

**Round 1's harness friction 1** is still for the session to file.

### The test re-aims

All four are honest; none weakens what it guarded.
- **722d61458 (U5, U6).**
  - **U5.** It now checks that `ActivateMove.jsx` hands `pressMove` the session's signer check, NIP-07 signing, `publishEverywhere` and the owner's own key. It still checks the not-yet line, the Scores link and the words.
    - The builder call and the `relayPubkey` check are checked in `moveScores.js`.
    - U11 and U12 now run the press as behaviour. Before, U5 only read its source.
  - **U6.** It moves the exact-words check to `houseSearchNotice.js` and requires the page to import from it. U13 runs the condition, and checks that the page calls it.
- **f5e6d26c9.** It changes the path only, `activateMove.js` to `moveScores.js`, and its reason holds. On a case-insensitive filesystem `./ActivateMove` would resolve to the `.js`.
- **1e3e04e58.** It changes the expected string only, `'placeholder'` to `'unbuilt'`. I checked its reason by mutation: with `'placeholder'` back in a scratch `moveScores.js`, `appearance-setting-working` fails T1 and T2.
- **U4, re-aimed in b02d2a7ec.** It is honest about what it checks, but it is still a source pattern: R2-6, where `SetupActivate` never renders the done view, survives all 34 surfaces tests. See round 2's blocking 1.

### Mutants (round 2)

Each was applied to a scratch `git archive` export of HEAD, outside the worktree, then run against the named suites and reverted. The worktree was never touched, and `git status` stays clean.

| # | Mutant | Result |
|---|---|---|
| R2-1 | `syncScoreClaims` reads as in round 0 (`forWrite: false`, no copy) | killed: OA1, OA2, OA3 |
| R2-2 | `forWrite: true` without the copy | killed: OA3 |
| R2-3 | an unread self-Map answers `claimsScores` from what was found | killed: OA2 |
| R2-4 | `activateView` never answers `'done'` | killed: U9 |
| R2-5 | `activateView` answers `'done'` for anyone whose step is done | killed: U9 |
| R2-6 | `SetupActivate` never renders the done view | **survived** (blocking 1) |
| R2-7 | `ActivateMove` goes back to `idle` after a press | killed: U10 (but see blocking 1: that branch never renders) |
| R2-8 | `pressMove` skips the `relayPubkey` refusal | killed: U5, U11 |
| R2-9 | `pressMove` is ok though no relay accepted the Map | killed: U12 |
| R2-10 | `categoryCards` ignores `localPubkeys` | killed: E5 |
| R2-11 | the page hands the cards only the SBA | killed: E6 |
| R2-12 | the category details mark only the first key | **survived** (non-blocking 1) |
| R2-13 | `showsHandedOverNotice` never shows | killed: U13 |
| R2-14 | `showsHandedOverNotice` ignores `handedOver` | killed: U13 |
| R2-15 | House Search Defaults never shows the notice | killed: U13 |
| R2-16 | the deprecated publisher no longer refuses | killed: L3 |

### Findings (round 2)

#### Blocking

1. **`ui/src/pages/setup/Placeholders.jsx:57-64`, with `ui/src/pages/setup/moveScores.js:19-24` and `ui/src/pages/setup/ActivateMove.jsx:23-34`, `:60-61`, `:68`: after a successful press, the activate page still shows the placeholder.** It shows it until `/setup` answers, and keeps it if that read fails. The done view round 1 built for this never renders.
   - **AC-3 bullet 3** (story line 47) says: "The page then shows the step as done."
   - **Round 1's asked change** was: "after a successful press, the activate page shows the step as done … not the placeholder".
   - **What the browser probe saw.** With `/setup` answering `done` 800 ms after the publish:

     | ms | The page's text |
     |---|---|
     | 0 | the move's line, "Sign my Treasure Map" |
     | 50 | "Signing…" |
     | 142 | "Placeholder page. This page will set up your Treasure Map — a kind 10040 nostr event — so that your rank and followers scores are managed by your Tapestry Assistant on this instance." |
     | 999 | "Your Treasure Map names your Tapestry Assistant for your rank and followers scores." |

     With `/setup` answering 500, the placeholder appears at 208 ms and stays. That is round 1's symptom exactly, after a Map that was signed and published. `ActivateMove`'s own done view did not appear in either run.
   - **Why it happens:**
     1. As soon as the local write succeeds, `publishEverywhere` announces the signed kind 10040 (`ui/src/utils/nostrPublish.js:229-230`). That happens before `pressMove` returns. With no local success, it announces once an outside relay accepts (`:232`). A press is ok only when one of the two happened, so every successful press announces.
     2. `SetupStatusContext` calls `refresh()` on any kind-10040 announcement by the viewer (`ui/src/context/SetupStatusContext.jsx:69-73`). `ActivateMove.jsx:61` calls it as well.
     3. A new attempt makes `phase` `'checking'` and `answer` null (`SetupStatusContext.jsx:61-62`). `summarizeSetup` then gives the activate step `notAnswered()`, `{ done: false, pending: false, finished: false }` (`ui/src/utils/setupStatus.js:12`).
     4. `activateView` answers `'unbuilt'` for that shape (`moveScores.js:21-24`). So `SetupActivate` renders `SetupStepPlaceholder` and unmounts `ActivateMove`, with its `'signed'` phase. `ActivateDone` (`ActivateMove.jsx:23-34`, `:68`) is therefore unreachable after a successful press.
   - **The tests pass anyway.**
     - U10 (`test/owner-assistant-score-surfaces.test.js:447`) reads `ActivateMove`'s source for a `'signed'` phase and `doneText`. Both exist, but neither ever renders.
     - U4 (`:364`) reads source too: R2-6 survives.
     - U9 gives `activateView` only steps that have answered, never the in-flight shape.
   - **The record is wrong.** The story's round-1 Deviation (story line 143) says "a press that succeeded shows it at once, never the button again". The first half is not what happens.
   - **Asked change:** from a successful press on, the page shows the step's done line. It keeps showing it while `/setup` is read again, and if that read fails. Never the placeholder.
     - One way: `SetupActivate` holds the "signed" fact, with `ActivateMove` reporting it, for example through an `onSigned` prop. `activateView` then takes it as `activateView({ activate, user, signed })` and answers `'done'` while signed and the step hasn't answered (`finished !== true`). That leaves one done view rather than two: `ActivateDone` at `ActivateMove.jsx:23` duplicates `SetupActivateDone` at `Placeholders.jsx:40`.
     - **Decide and record one case.** A Map that only an outside relay took is not on this instance's relay, so `/setup`'s local-first read (`src/api/setup/status.js:148-149`) still finds the old Map and answers `moving`, and the button comes back.
     - **The Tester adds U9 cases** for the in-flight shape: `summarizeSetup(null).steps.activate`, and a failed answer, each with signed and not signed. Also a test that kills R2-6, so the page's choice is checked as behaviour.
     - **Correct the Deviation** at story line 143.

#### Non-blocking

1. **E6 (`test/owner-assistant-score-surfaces.test.js:507`) checks the details panel against one old spelling.** The regex is `tag.pubkey === localPubkey`. A panel that marks only the first key, `localPubkeys[0] === tag.pubkey`, passes (R2-12). The code at `ui/src/pages/treasure-map/Index.jsx:296` is right. Optional: compute the panel's mark through a pure helper, and test it the way E5 tests the cards.
2. **`syncScoreClaims` doesn't check the found version's signature, as the press does** (`src/api/assistant/selfMapPublish.js:207-211`).
   - **What is already verified.** Outside reads verify, and the copy is checked.
   - **The gap.** This instance's relay can hold unverified events: `src/api/io.js:363` imports with `strfry import --no-verify`. `src/api/list-headers/meDisposition.js:78` and `myAssistantDisposition.js:152` re-verify for that reason.
   - **What it allows.** Say a crafted, newer kind 10040 under the SBA's key, with no score claims, came in through that import. `syncScoreClaims` would answer `{ ok: true, claimsScores: false }` without a press, and the route would stop the SBA. The press would answer `not-read`.
   - **Who can do it.** The import routes are `OWNER_ACTION` (`src/middleware/routeAccess.js:261-263`), so only the owner or an admin importing a forged file.
   - **The Deviation's wording.** "As strictly as the press" is true of the read, not of this check.
   - Optional: verify `gathered.lookup.latest` as the press does, and treat a failure as unread.

#### Harness friction

1. **A source-pattern test of one React component can't see its parent swap it out.** U10 pinned a state of `ActivateMove` that never renders: a context refresh, set off by the publish's own announcement, unmounts it first. Suggested `meta` row: for an AC about what a page shows after an action, Phase 3 asks for a behaviour check of the in-flight state. That could be a pure decision fed the in-flight shape, or a browser run against mocked `/api` answers, like this review's probe.
2. **`operations/graph/update-node-shared` SN11 fails under load and passes alone.** The message is "the child printed no result". No `OPEN.md` row tracks it, and it turned a gate run red here. Suggested row: flaky under load.

### Round 2 verdict

**CHANGES_REQUESTED**

Two of round 1's three blocking findings are resolved, each with tests that fail without the fix:
- **Blocking 3:** the hand-over's read is now the press's read, and an unread self-Map keeps the SBA signing. Killed: R2-1, R2-2, R2-3.
- **Blocking 2:** the editor's cards and details mark either of the owner's keys. Killed: R2-10, R2-11.

Non-blocking 1's three survivors are now killed, and the four test re-aims are honest. The gate is clean apart from the nine known environmental suites and one load flake that passes alone.

Blocking 1 is only half fixed:
- **Fixed:** the button no longer comes back after a press.
- **Not fixed:** in the real composition the page shows "Placeholder page." between the press and `/setup`'s answer, and keeps it if that answer fails. That is the symptom round 1 named.
- **Why the tests passed:** the done view built for that window is unreachable, and the test that claims it reads only the source of a state that never renders.

The fix is small and local: carry the "signed" fact to where the page decides, with an `activateView` case for the in-flight answer.

## Round 3

**Reviewer:** Claude (acting as Reviewer), a fresh reviewer agent
**Date:** 2026-11-29
**Diff:** `git diff 379d4c45e..HEAD` (HEAD 161035fa2), without what the merge brought from staging, and `git diff origin/staging...HEAD` for the whole change.
- **The commits:**
  - f4daf4a22 merges `origin/staging` at 5deaa81ab, which brings story 5 (G5.9.e).
  - 9f0494ef7 has the round-2 failing tests, AC-9 and the test plan's Round 2 section.
  - 1d7c1ef68 has two test fixes.
  - 161035fa2 is the implementation.
- **No mixing:** the implementation commit changes no file under `test/`, and the two test commits change only `test/`, the test plan and the story's AC-9 line.
- **Staging hasn't moved:** `git ls-remote origin staging` answers 5deaa81ab, the merge base.

### Quality gates (run by reviewer, not trusted)

- [x] **`npm test`**, run as `GATE_LABEL=g59c-review3 npm test` on the clean committed tree:

  `20261129T200605Z-15909-8e5a [g59c-review3] started 2026-11-29T20:06:05.581Z on 161035fa — FAIL, exit 1, 8979 passed, 55 failed, 659 skipped, 484/484 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **Only the nine known environmental suites failed.** No file in the diff is on their paths. `operations/graph/update-node-shared` passed this time.
  - **The run record is clean.** `git.dirty` is `false` on `161035fa2`, and `strayErrors` is `[]`.
  - **The suites this story adds, re-aims or shares with story 5 all pass:**

    | Suite | Passed / failed / skipped | Since round 2's review |
    |---|---|---|
    | `owner-assistant-score-handover` | 58 / 0 / 0 | |
    | `owner-assistant-score-surfaces` | 39 / 0 / 0 | +5 (U14, U15, U16, E7, N1) |
    | `assistant-self-map-publish` | 96 / 0 / 0 | +1 (OA4) |
    | `assistant-self-map-page` | 31 / 0 / 0 | D9 unchanged |
    | `owner-assistant-own-key-wiring`, `assistant-self-map-check`, `assistant-shared-categories` | 16 / 0, 95 / 0, 21 / 0 | |
    | Story 5's `owner-assistant-which-words`, `-which-server`, `-which-screens` | 14 / 0, 18 / 0, 31 / 0 | new with the merge |
    | `owner-assistant-own-key`, `owner-assistant-sba-settings`, `my-assistant-page`, `setup-create-account`, `appearance-setting-working` | 26 / 0, 17 / 0, 31 / 0, 19 / 0, 14 / 0 | |
    | `setup-status`, `manage-treasure-map-cards`, `treasure-map-edit-mode`, `treasure-map-card-details` | 38 / 0 / 2, 31 / 0, 48 / 0, 17 / 0 | |
    | `openapi-coverage`, `operations`, `open-ranking-search`, `scheduled-search-and-house-scores-refresh`, `stack-free-npm-test` | all pass | |

- [x] **The new tests fail without the fix.** HEAD's tests, run on a `git archive` export of 1d7c1ef68, the tree just before the implementation:
  - the surfaces suite fails U9, U10, U14 and N1;
  - `assistant-self-map-publish` fails OA4.

  U14's failure there shows "Placeholder page.", round 2's symptom. Every other test passes, as the guards U15, U16, E6 and E7 should.
- [x] **UI build:** run from a `git archive` export of HEAD with `npx vite build --outDir <scratchpad>/r3-dist`. It builds in 18.9 s. The only warning is the chunk-size one that was already there.
- [x] **A browser probe of the activate page,** round 2's scratch script run on this build. It is not committed.
  - **Nothing left the machine.** Chromium ran with every host but 127.0.0.1 unresolvable.
  - **Every `/api` call got a stand-in answer:** an owner who has asked, whose activate step is `moving` with `ownScoresLanded`. After the publish, `/setup` answered `done` or 500 after 800 ms.
  - **A second variant answered as real relays do.** A stand-in `WebSocket` inside the page answered OK 1.5 s after each EVENT, and opened no socket. The result is under blocking 1.
- [ ] `npm run test:playwright`: not run. The local stack serves the main checkout, not this worktree.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### Round 2's findings

**Blocking 1 (AC-3, the activate page after the press): not resolved.** It is round 3's blocking 1, below.
- **What is fixed:**
  - the page now holds `signed` (`ui/src/pages/setup/Placeholders.jsx:64-66`);
  - `activateView` answers `'done'` while `signed` (`ui/src/pages/setup/moveScores.js:22`);
  - ActivateMove reports a press through `onSigned` and has no done view of its own;
  - a `/setup` read that fails no longer leaves the placeholder up for good.
- **Not fixed:** the placeholder still shows between the publish's own announcement and the press's return. In the real bundle, with relays that take time to answer, that lasts until `/setup` answers or the outside relays do.

**Non-blocking 1 (E6 read one old spelling): resolved.**
- E6 now requires `localKeySet({ localPubkeys }).has(tag.pubkey)` inside `CategoryDetails`.
- E7 runs `localKeySet` as behaviour.
- Mutant R2-12, the details marking only `localPubkeys[0]`, is now killed by E6.
- E6 is still a source pattern, but the mark it pins is computed by the helper E7 runs.

**Non-blocking 2 (the hand-over didn't check the found version's signature): resolved.**
- **The code.** `syncScoreClaims` counts the self-Map as read only when the version it decides on is the Assistant's own validly signed kind 10040 (`src/api/assistant/selfMapPublish.js:350-354`). That is the press's own base check (`:210`), with the same deps (`d.verifyEvent`). A forged version therefore leaves the claim standing, and nothing is pressed on it.
- **The test.** OA4 puts a forged, newer version with no score claims here and checks that the claim stands with no import. R3-5 (no check) and R3-6 (kind and author only) are both killed.
- **1d7c1ef68's OA4 fix is honest.**
  - nostr-tools caches a verdict on the event under `Symbol(verified)`, and an object spread copies that symbol. Checked: a spread copy of a signed event with its `sig` zeroed still verifies, and a JSON copy doesn't.
  - Strfry hands back JSON, so the clone is what the real path sees.
  - R3-13 puts the spread back on the fixed code, and OA4 then fails.

**Non-blocking 3–5 and 7:** unchanged. No change was asked.

**Non-blocking 6 (the three refusal lines not in § Words):** still the owner's question.

**Rounds 1 and 2's harness friction:** still for the session to file.

### AC-9 (added by the owner at the round-2 gate)

**Met, and assistant-self-map's earlier decision holds.**
- **The code.** The note's condition is `anyButton && user.classification === 'owner' && (target.which === 'sba' || ownerAssistantState(user) !== 'after-ask')` (`ui/src/pages/assistant/AssistantTreasureMap.jsx:271`). That shows it on the SBA tab, and on My Assistant before the ask. It never shows on My Assistant after the ask, where the page acts on the owner's own Tapestry Assistant (`AssistantTargetContext.jsx`, `ownAssistantPubkey` first).
- **ADR assistant-self-map/0002 Amendment 1 item 5 still holds.**
  - The note reads the session, not `answer.instanceMap`, so a check that threw doesn't hide it.
  - The instance line still reads `instanceMap`, as story 1 has it. For the owner's own key `instanceMap` is false (ADR 0006 decision 3 keeps `evaluateSelfMap`'s `isOwner` the SBA's).
  - D9 passes unchanged. Under R3-8, a note that reads `instanceMap`, D9 fails as well as N1.
- **N1, re-aimed in 1d7c1ef68, is honest.**
  - 9f0494ef7's N1 asked for a note that follows `instanceMap`. Building that would have broken D9 (R3-8), so the re-aim to the session was needed, not convenient.
  - It renders four cases: before the ask, after it, the SBA tab under its real `AssistantTargetProvider`, and a check that threw.
  - The threw case isn't vacuous: `selfMapButtons` gives Update and Turn off for `selfMapOn: true`.
  - R3-7, R3-9, R3-10 and R3-12 are killed.
- **One state is untested** (R3-11 survives): `'unreadable'`. The code shows the note there, which is right. Story 5's line for that state says "your pages act on the Second Brain Assistant", and the session's `ownAssistantPubkey` is the SBA's.
- **Story 5's Playwright fixture keeps it.** `OWNER_USER` in `tests/brainstorm/assistant-self-map.spec.js:94` carries no `ownAssistantPubkey`, so it reads `'before-ask'` and still expects the note.
- **The record is stale** (non-blocking 1 below).

### The merge with story 5

**Sound.** f4daf4a22's only conflict was `test/registry.js`, and both suite blocks are kept. Story 5's three suites run in the gate and pass. The four shared files:
- **`AssistantProfileEditor.jsx:364-368`.**
  - The ask paragraph matches § Words verbatim once JSX folds its line breaks.
  - It sits inside story 5's panel: the `'owner-before'` heading and line come first, and the unreadable line takes the button's place.
  - Read together, the paragraph and the heading's line ("…It acts for you until you get a Tapestry Assistant of your own.") agree.
- **`setup/Index.jsx`.**
  - Story 5's `doneSentence(key, status, user)` is kept.
  - This story's activate pick (`:128-134`) reads `status.moving` before `otherProvider`, and doesn't touch `doneSentence`.
- **`steps.js`.** Story 5's `CREATE_ACCOUNT_STEP.sbaDoneText` and this story's `ACTIVATE_STEP.movingText` and `.move` sit in separate objects.
- **`AssistantTreasureMap.jsx`.**
  - This story's note goes through story 5's `say`. N1's SBA-tab case checks the result: "Listing or removing the Second Brain Assistant's duties…".
  - It also uses story 5's `ownerAssistantState`, rather than comparing the two keys again.

One word clash shows on the merged /setup page (non-blocking 4).

### Mutants (round 3)

Each was applied to a scratch `git archive` export of HEAD, outside the worktree, then run against the named suites in its own process and reverted. The worktree was never touched, and `git status` stays clean.

| # | Mutant | Result |
|---|---|---|
| R3-1 | `SetupActivate` doesn't pass `signed` (R2-6 again) | killed: U14 |
| R3-2 | `activateView` ignores `signed` | killed: U9, U14 |
| R3-3 | ActivateMove never calls `onSigned` | killed: U10, U14 |
| R3-4 | ActivateMove calls `onSigned` on a failed press too | killed: U15 |
| R3-5 | `syncScoreClaims` skips the signature check | killed: OA4 |
| R3-6 | the check reads kind and author, not the signature | killed: OA4 |
| R3-7 | the note back to `classification === 'owner'` alone (AC-9 undone) | killed: N1 |
| R3-8 | the note reads `instanceMap` (A1 item 5 undone) | killed: N1, D9 |
| R3-9 | the note drops the SBA-tab case | killed: N1 |
| R3-10 | the note only on My Assistant before the ask | killed: N1 |
| R3-11 | the note only for `'before-ask'`, not `'unreadable'` | **survived** (no test; the code is right) |
| R3-12 | the note on My Assistant after the ask too | killed: N1 |
| R3-13 | OA4's forged event built by spread again, on the fixed code | OA4 fails, which confirms 1d7c1ef68's reason |
| R3-14 | `'done'` while `signed` only with a user | no test fails: the signed-out case is unpinned (non-blocking 2) |
| R2-12 | the details mark only `localPubkeys[0]` | killed: E6 |

### Findings (round 3)

#### Blocking

1. **`ui/src/pages/setup/Placeholders.jsx:64-66` with `ui/src/pages/setup/ActivateMove.jsx:44-47` and `ui/src/pages/setup/moveScores.js:60`: the activate page still shows the placeholder after a successful press,** from the publish's announcement until the press returns.
   - **AC-3 bullet 3** (story line 47) says: "The page then shows the step as done."
   - **Round 2's asked change** was: "from a successful press on, the page shows the step's done line. It keeps showing it while `/setup` is read again, and if that read fails. Never the placeholder."
   - **What the browser probe saw.** These are `<main>`'s texts on the HEAD build, in ms from the probe's start:

     | Relays | `/setup` after the publish | The page's text |
     |---|---|---|
     | unreachable (fail at once) | `done` after 800 ms | 0 the move · 49 "Signing…" · **99 "Placeholder page. …"** · 109 the done line |
     | answer OK after 1.5 s | `done` after 800 ms | 0 the move · 42 "Signing…" · **77 "Placeholder page. …"** · 884 the done line |
     | answer OK after 1.5 s | 500 after 800 ms | 0 the move · 39 "Signing…" · **81 "Placeholder page. …"** · 1591 the done line |

     - The first row is the local probe. Its outside relays fail within milliseconds, so the placeholder lasts about 10 ms.
     - With relays that take as long as real ones, it lasts until `/setup` answers. If `/setup` fails, it lasts until the slowest outside relay answers or times out. nostr-tools' `publishTimeout` is 4400 ms, across the five `PUBLISH_RELAYS`.
   - **Why it happens.** This is the first cause round 2 named, and the fix doesn't reach it:
     1. After the local write succeeds, `publishEverywhere` announces the signed kind 10040 at once (`ui/src/utils/nostrPublish.js:228-230`).
     2. It then waits for the outside relays (`:231`) before it returns.
     3. The announcement makes `SetupStatusContext` read `/setup` again (`SetupStatusContext.jsx:69-73`), so the step reads as not answered.
     4. `signed` is set only once `pressMove` has returned (`ActivateMove.jsx:44-47`), which is after the outside relays (`moveScores.js:60`).
     5. So in between, `activateView` answers `'unbuilt'` and the page renders `SetupStepPlaceholder`, unmounting ActivateMove mid-press.
     6. The done line appears either when `/setup` answers `done`, through the `asked && done` branch rather than `signed`, or when the relays finish and `onSigned` runs.
   - **Why the tests pass anyway.** U14's stand-ins can't produce this order:
     - its `useSetupStatus` is a plain read of `holder.value`, with no state, so nothing renders again on a change (`test/owner-assistant-score-surfaces.test.js:568`);
     - its `publishEverywhere` neither announces nor waits (`:571`);
     - the only refresh it models is ActivateMove's own, which runs after `onSigned` (`:564`).
   - **A stack-free check that fails on HEAD** (scratchpad `r3-announce-check.js`, not committed):
     - It is U14's page under jsxRender, with two changes. `useSetupStatus` is stateful and shared by both of its readers. `publishEverywhere` sets it to not answered, as the announcement does, then waits for the test to let it go.
     - Read while the publish waits, the page says "Placeholder page." and "This page will set up your Treasure Map…".
     - After it is let go, the page shows the done line.
   - **The record is wrong again.** The story's round-2 Deviation (story line 153) says "the done line holds from the press on: while /setup is read again (the press's own announcement starts that read)". The announcement's read starts before `signed` is set.
   - **Asked change:** while a press is in flight the page keeps the move, showing "Signing…", whatever `/setup` says meanwhile. Once it succeeds, the done line; if it fails, the move with its failure line. Never the placeholder.
     - One way: `SetupActivate` also holds the press in flight, which ActivateMove reports when it starts. While it is in flight, `activateView` answers `'move'`, and ActivateMove gets the last answered activate step, so it doesn't fall to the not-yet line.
     - The Tester gives U14 (or a new test) stand-ins that carry the announcement: a stateful `useSetupStatus` shared by its readers, and a `publishEverywhere` that refreshes it before it resolves and resolves only when the test lets it. The page is read in between, as the scratch check does.
     - Correct the Deviation at story line 153.

#### Non-blocking

1. **The test plan's Round 2 section still describes 9f0494ef7's N1** (test plan `:126`, `:131`): "N1 renders My Assistant's Treasure Map panel with `instanceMap` true and false" and "The note on `AssistantTreasureMap.jsx` reads the self-Map answer's `instanceMap`".
   - The committed N1, the code and the story's Deviation (line 155) all read the session.
   - A reader who follows the plan would rebuild exactly the note D9 rejects.
   - Optional, best with blocking 1's test change: update the two lines.
2. **`signed` outlives the session that pressed** (`moveScores.js:22`, `Placeholders.jsx:64`).
   - Signing out from the TopBar menu calls `logout()`, which clears `user` and doesn't navigate (`AuthContext.jsx:197-204`). The same `SetupActivate` then keeps answering `'done'`, so a signed-out viewer, or the next person to sign in on that page, reads "Your Treasure Map names your Tapestry Assistant…". Before round 2 they got the placeholder. R3-14 shows no test pins it.
   - Optional: remember the pubkey that pressed, and answer `'done'` from `signed` only while it is the session's.
3. **The `'unreadable'` case of AC-9's note is untested** (R3-11). The code is right. Optional: a fifth N1 case.
4. **The words, after the merge.**
   - **The clash.** For an owner before the ask, /setup's step 1 now says "This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own." (story 5). Step 3 still says "…your Tapestry Assistant manages your rank and followers scores" and, when done, "Your Treasure Map names your Tapestry Assistant for your rank and followers scores." (`ui/src/pages/setup/steps.js:37-40`). Before the ask, that key is the SBA.
   - **Both stories scoped it out:** story 5 left the Activate words to G5.9.c, and this story's § Words says "Every other activate line, for every other person, stays as it is."
   - No change asked here. It is for memo 140's words pass, or for the owner to note.

#### Harness friction

1. **A render test's stand-ins dropped the cause the review named.** Round 2 named the publish's own announcement as the first cause. U14 renders the real page, but its `publishEverywhere` stand-in doesn't announce, and its setup-status stand-in can't render again. So the test passed while the real composition kept the bug.
   - Suggested `meta` row: when a review gives a causal chain, the test plan's row for the fix names each link and the stand-in that carries it.
   - It could also go in `test/helpers/jsxRender.js`: a shared-state context stand-in, so a stub context can render its readers again.

### Round 3 verdict

**CHANGES_REQUESTED**

Most of this round holds:
- **The hand-over's signature check** mirrors the press and is killed two ways (R3-5, R3-6). The OA4 fixture fix is verified.
- **E6 now kills R2-12.**
- **AC-9 is met without undoing assistant-self-map's A1 item 5:**
  - the note reads the session;
  - D9 holds;
  - N1's re-aim was necessary;
  - five of the six note mutants are killed.
- **The merge with story 5 is consistent** in all four shared files.
- **The gate is clean** apart from the nine known environmental suites.

One blocking finding remains, round 2's blocking 1 again in a narrower form:
- **Fixed:** a failed `/setup` read no longer leaves the placeholder up for good.
- **Not fixed:** the page still shows "Placeholder page." after every successful press, from the local write's announcement until `/setup` or the outside relays answer. With real relays that is hundreds of milliseconds to several seconds.
- **Why the tests passed:** U14's stand-ins don't announce and can't re-render, so it can't see the order round 2 described.

The fix is small and local: hold the move while the press is in flight. It also needs a test whose publish refreshes `/setup` before it resolves.

### Round 3 (same commit)

- [ ] Story `**Status:**` flipped to `Done`: not applicable, since the verdict is CHANGES_REQUESTED. The story stays `Approved`.
- [ ] Completion detection: not performed, since the verdict is not PASS.
- This section is left uncommitted for the session, as briefed.

## Round 4

**Reviewer:** Claude (acting as Reviewer), a fresh reviewer agent
**Date:** 2026-11-29
**Diff:** `git diff 34ceafa61..HEAD` (HEAD d4bb353a4) for round 3's fix, and `git diff origin/staging...HEAD` for the whole change.
- **The commits:**
  - 059f85b59 has the round-3 failing tests (U17, U18, and new cases in U9 and N1) and the test plan's Round 3 section.
  - d4bb353a4 is the implementation and the story's round-3 Deviations.
- **No mixing:** the implementation commit changes no file under `test/`. The test commit changes only `test/owner-assistant-score-surfaces.test.js` and the test plan (`git show --stat`).
- **Staging hasn't moved:** `git ls-remote origin staging` answers 5deaa81ab, the merge base.
- **`src/` is unchanged since round 3's review:** `git diff --stat 161035fa2..HEAD -- src/` is empty. This round's code is three UI files.

### Quality gates (run by reviewer, not trusted)

- [x] **`npm test`**, run as `GATE_LABEL=g59c-review4 npm test` on the clean committed tree:

  `20261129T203335Z-32969-3c84 [g59c-review4] started 2026-11-29T20:33:35.022Z on d4bb353a — FAIL, exit 1, 8981 passed, 55 failed, 659 skipped, 484/484 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **Only the nine known environmental suites failed.** No file in the diff is on their paths. `operations/graph/update-node-shared` passed, 13 of 13.
  - **The run record is clean.** `git.dirty` is `false` on `d4bb353a4`, and `strayErrors` is `[]`. 8 jobs on an Apple M1.
  - **The suites this story adds, re-aims or shares with story 5 all pass:**

    | Suite | Passed / failed / skipped | Since round 3's review |
    |---|---|---|
    | `owner-assistant-score-surfaces` | 41 / 0 / 0 | +2 (U17, U18); U9 and N1 gain cases |
    | `owner-assistant-score-handover` | 58 / 0 / 0 | |
    | `assistant-self-map-publish`, `assistant-self-map-page`, `assistant-self-map-check` | 96 / 0, 31 / 0, 95 / 0 | |
    | `owner-assistant-own-key-wiring`, `assistant-shared-categories` | 16 / 0, 21 / 0 | |
    | Story 5's `owner-assistant-which-words`, `-which-server`, `-which-screens` | 14 / 0, 18 / 0, 31 / 0 | |
    | `setup-status`, `appearance-setting-working` | 38 / 0 / 2, 14 / 0 | |
    | `manage-treasure-map-cards`, `treasure-map-edit-mode`, `treasure-map-card-details` | 31 / 0, 48 / 0, 17 / 0 | |
    | `openapi-coverage`, `operations`, `open-ranking-search`, `scheduled-search-and-house-scores-refresh`, `stack-free-npm-test` | 13 / 0, 49 / 0, 18 / 0, 12 / 0, 6 / 0 / 1 | |

- [x] **The new tests fail without the fix.** HEAD's surfaces suite, run on a `git archive` export of 059f85b59 (the tree just before the implementation, with the same test file):
  - it fails U9, U17 and U18, and passes the other 38;
  - U17's failure reads "unanswered, mid-press: never the placeholder; got [… "Placeholder page." …]", which is round 3's symptom;
  - N1's new unreadable-slot case passes there, as it should: the code was already right (round 3's R3-11).
- [x] **Round 3's stack-free check** (scratchpad `r3-announce-check.js`, not committed). Its publish sets `/setup` to unanswered and then waits.
  - On HEAD the page reads the move line and "Signing…" mid-press, and the done line after.
  - On 059f85b59 it reads "Placeholder page." mid-press.
- [x] **UI build:** run from a `git archive` export of HEAD with `npx vite build --outDir <scratchpad>/r4-dist`. It builds in 69 s while the gate ran. The only warning is the chunk-size one that was already there.
- [x] **A browser probe of the activate page in the real build:** round 3's `probe-relay.js`, unchanged. It is not committed.
  - **Nothing left the machine.** Chromium ran with every host but 127.0.0.1 unresolvable. A stand-in `WebSocket` inside the page answered each EVENT after a set delay and opened no socket.
  - **Every `/api` call got a stand-in answer:** an owner who has asked, whose activate step is `moving` with `ownScoresLanded`, and a local write that succeeds. So the publish announces, and `/setup` is read again mid-press. A stand-in `window.nostr` signs.
  - **The page's texts on HEAD,** in ms from the press:

    | Outside relays | `/setup` after the publish | The page's text |
    |---|---|---|
    | OK at once | `done` after 800 ms | 0 the move · 47 "Signing…" · 94 the done line |
    | OK after 1.5 s | `done` after 800 ms | 0 the move · 31 "Signing…" · 1585 the done line |
    | OK after 1.5 s | 500 after 800 ms | 0 the move · 31 "Signing…" · 1585 the done line |
    | OK after 3 s | `done` after 100 ms | 0 the move · 35 "Signing…" · 3090 the done line |
    | OK after 1.5 s | still `moving` after 800 ms | 0 the move · 24 "Signing…" · 1587 the done line |
    | all refuse, and the local write fails | not read again | 0 the move · 42 "Signing…" · 1595 the move, with "Your Treasure Map couldn't be signed: no relay accepted it." |

    No run showed "Placeholder page.".
  - **The negative control:** the same probe on round 3's build (`r3-dist`, built from 161035fa2, whose `ui/src` is identical to 059f85b59's):
    - relays OK after 1.5 s, `/setup` `done` after 800 ms: 0 the move · 37 "Signing…" · **78 "Placeholder page."** · 886 the done line;
    - relays OK after 1.5 s, `/setup` 500: 0 the move · 37 "Signing…" · **80 "Placeholder page."** · 1593 the done line.

    So the probe still sees round 3's bug where it exists.
- [ ] `npm run test:playwright`: not run. The local stack serves the main checkout, not this worktree.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### Round 3's findings

**Blocking 1 (AC-3, the placeholder mid-press): resolved.**
- **The code.**
  - ActivateMove reports a press starting, before its first `await` (`ui/src/pages/setup/ActivateMove.jsx:34`). It reports the press ending in both branches (`:50`, `:55`). On success, `onSigned()` comes first, in the same batch.
  - `SetupActivate` holds `pressing` and the last moving step (`ui/src/pages/setup/Placeholders.jsx:66-67`, `:71`).
  - While pressing, `activateView` answers `'move'` (`ui/src/pages/setup/moveScores.js:26`), and ActivateMove gets that last moving step (`Placeholders.jsx:76`). The element keeps its type and place, so React keeps ActivateMove mounted with its `'working'` phase: "Signing…" holds.
- **Why every successful press is covered.** `publishEverywhere` announces only after a local write succeeds, or once an outside relay accepts (`ui/src/utils/nostrPublish.js:230`, `:232`). In either case `pressMove` answers ok (`moveScores.js:65-68`). So no failed press is ever announced, and every announced press ends in `signed`.
- **Nothing else resets it mid-press.** `who` is the session's pubkey. `refreshUser` keeps the same pubkey (`ui/src/context/AuthContext.jsx:178`), and `user` goes null only on sign-out or a failed sign-in check (`:85`, `:89`, `:203`).
- **The tests.** U17 renders the page with stand-ins that hold state: a `useSetupStatus` shared by both readers, and a `publishEverywhere` that sets `/setup` before it resolves and then waits (`test/owner-assistant-score-surfaces.test.js:718-746`). It reads the page mid-press for three `/setup` answers: unanswered, failed and done. Those are the stand-ins round 3 asked for. It kills R4-1 to R4-4.
- **The record.** The round-2 Deviation is corrected (story line 153). The round-3 one (line 159) matches the code.

**Non-blocking 1 (the plan's stale lines on N1): resolved.** Test plan lines 126 and 131 now say the note reads the session, as the code and N1 do.

**Non-blocking 2 (`signed` outlives sign-out): resolved, with one ordering left** (non-blocking 1 below).
- **The guards.** `signed` and `pressing` count only with someone signed in (`moveScores.js:25-26`). Both reset when the session's pubkey changes (`Placeholders.jsx:68-69`).
- **The tests.** U18 checks sign-out. U9 checks both guards (R4-6, R4-7 killed).
- **What scratch checks show.** Sign-out then a new sign-in leaves no done line on HEAD, and neither does a press that ends while signed out. Each check fails under R4-8.

**Non-blocking 3 (the note's unreadable-slot case): resolved.** N1's fifth case sets `ownKeyUnreadable` with their key the SBA's. That is the shape `ownerAssistantState` reads as `'unreadable'` (`ui/src/config/avatarMenuLinks.js:102`). R3-11 is now killed by N1.

**Non-blocking 4 (the words after the merge), and rounds 1–2's non-blocking 2–7:** unchanged. No change was asked. They are the owner's to note.

**Rounds 1–3's harness friction:** still not in `OPEN.md`. A grep for its terms finds no row. It is for the session to file.

### Mutants (round 4)

Each was applied to a scratch `git archive` export of HEAD, outside the worktree. It was run against the named suites in its own process, then reverted. The worktree was never touched, and `git status` stays clean.

| # | Mutant | Result |
|---|---|---|
| R4-1 | `SetupActivate` doesn't pass `pressing` | killed: U17 |
| R4-2 | `activateView` ignores `pressing` | killed: U9, U17 |
| R4-3 | ActivateMove never reports a press starting | killed: U17 |
| R4-4 | mid-press, ActivateMove gets the live step, not the last moving one | killed: U17 |
| R4-5 | a failed press never reports its end, so `pressing` sticks | **survived** (non-blocking 2) |
| R4-6 | `signed` counts with nobody signed in | killed: U9 |
| R4-7 | `pressing` counts with nobody signed in | killed: U9 |
| R4-8 | no reset when the session's pubkey changes | **survived** (non-blocking 1) |
| R4-9 | the reset forgets `signed` only | **survived** (non-blocking 1) |
| R4-10 | on success, `onPressing(false)` before `onSigned()` | survived: equivalent, the same batch |
| R4-11 | a successful press never reports `onSigned` | killed: U10, U14, U17, U18 |
| R3-11 | the note only for `'before-ask'`, not `'unreadable'` | killed: N1 (it survived in round 3) |

**Scratch behaviour checks** (added to the scratch copy only, not committed):

| Check | On HEAD | Under R4-8 |
|---|---|---|
| U18b: after a press, sign out, then someone else signs in | passes | fails |
| U18c: sign out mid-press, the press then succeeds, then someone else signs in | passes | fails |
| U18d: sign out mid-press, someone else signs in, then the press succeeds | **fails: they see the done line** | |

### The whole change against staging

**Every acceptance criterion holds.**
- AC-3 was the one left open after round 3. The `src/` half of every AC is as round 3 left it, and I re-read its core: `readOwnerScoresState`, `decide()`, `ownerScoreSigners`, `scoresMoved` and `syncScoreClaims`.

| AC | Holds? | Evidence |
|---|---|---|
| AC-1: nothing changes before the ask | Yes | Not asked returns before any Map read (`src/api/owner-scores/index.js:73-74`). The surfaces fall back to the work key. S1, P3, H3, D1, G3, T3, Y3, S2 and Q2 pass |
| AC-2: both keys publish | Yes | `decide()` (`owner-scores/index.js:166-177`), `ownerScoreSigners.js:55-78`, one import per key. With the choice off, their own key gains no score self-entry (`selfMapPublish.js:361`, `:363`). H4, G2, K2, K3, C5, C6 and self-map-check G1 pass |
| AC-3: the owner re-signs; activate waits | **Yes, from this round** | The builder names their own key only once its scores have landed (`owner-scores/index.js:110`). `moving` and the not-yet line work as before. The page holds the move mid-press and the done line from success on, shown in the real build above. U9–U17 pass |
| AC-4: the SBA hands over, then stops | Yes | The SBA stops only on `ok === true && claimsScores === false` (`owner-scores/index.js:175`). The read is strict and genuine, and the press takes one lock (`selfMapPublish.js:316`, `:341`). H5–H10, C1–C8, OA1–OA4, G1, G4, G5 and L1–L3 pass |
| AC-5: nothing is deleted | Yes | No kind 5 and no empty 30382 anywhere in the diff. The SBA's columns stay. N1 (handover), D1 and C3 pass |
| AC-6: search follows | Yes, with round 1's non-blocking 3 | Open Ranking's suffix comes from `ownerScoresColumnsPubkey`. The loader takes each delegate. The House Search Defaults notice shows. O1–O3, S1, S2, D1, D2 and U13 pass |
| AC-7: score surfaces follow; Trusted Lists stay | Yes | Resolved in round 2: E5–E7, and the re-aimed V2, V5, X1 and X2. `TlOptInCard.jsx` is untouched |
| AC-8: the words | Yes, with round 1's non-blocking 6 | § Words verbatim (U2, U6, U7). The three refusal lines are recorded as Deviations for memo 140 |
| AC-9: the note only when true | Yes | `AssistantTreasureMap.jsx:271` reads the session, never `instanceMap`. N1's five cases pass, and D9 is unchanged |

**ADR 0006: followed,** decisions 1 to 6. Three things go past the letter of decision 4's last line ("For everyone else it stays the placeholder"), and each is recorded under § Deviations:
- the page's done view (round 1);
- the `signed` hold (round 2);
- the `pressing` hold (round 3).

All three serve AC-3's "the page then shows the step as done", for the owner who has asked. No new dependency was added. Assistant-self-map ADR 0002 Amendment 1 item 5 holds: the note reads the session.

**Things tests can't catch** in the whole diff's added `src/` and `ui/` lines:
- no 64-hex literal;
- no `TODO`, `FIXME` or `debugger`;
- no `LEGACY_*` line changed;
- the `console.log` lines are the scripts' and route's operational logs, with 8-character pubkey prefixes only.

**Concept graph:** not engaged. No concept, schema, firmware or wire-format change.

### Findings (round 4)

#### Blocking

None.

#### Non-blocking

1. **A press still in flight can mark the next person's page done** (`ui/src/pages/setup/Placeholders.jsx:69`, `:78`, with `ActivateMove.jsx:49`).
   - **The order.** The reset runs when the pubkey changes. A press that resolves after that sets `signed` again for whoever is signed in now.
   - **U18d shows it.** The owner signs out mid-press and someone else signs in on the same page before the outside relays answer. That person then reads "Your Treasure Map names your Tapestry Assistant for your rank and followers scores." until they leave the page.
   - **How likely.** It needs a sign-out and a sign-in by another key within the press's few seconds, and it shows one wrong line, with nothing written.
   - **The record.** It qualifies story line 160's "forgotten when the session's pubkey changes".
   - **The reset itself is right but unpinned.** R4-8 and R4-9 survive the committed suite, since U18 checks sign-out to nobody only.
   - Optional: remember which pubkey pressed, as round 3 suggested, for example `setSigned(user.pubkey)` and `signed === who`. Commit U18b and U18d as tests.
2. **A failed press's end of `pressing` is unpinned** (R4-5; `ActivateMove.jsx:55`).
   - The code is right.
   - If that line were lost, the page would keep the move with its failure line, whatever `/setup` later said.
   - Optional: a U15 case that refreshes `/setup` after a failed press.
3. **"Signing…" lasts until the slowest outside relay answers, even once `/setup` has answered `done`.**
   - In the probe, with `/setup` done at about 100 ms and relays at 3 s, "Signing…" showed until 3090 ms.
   - With real relays, that is up to nostr-tools' `publishTimeout` (4400 ms), plus connecting.
   - This is what round 3 asked for ("whatever /setup says meanwhile"), and the press is still running. No change asked.
4. **`lastMoving.current` is written during render** (`Placeholders.jsx:71`). It only ever holds an answered moving step, so a render React throws away does no harm. Style only.
5. **Still open from earlier rounds, for the owner to know before main:**
   - round 1's non-blocking 2: the fail-safe paths where the SBA still signs after the hand-over;
   - round 1's non-blocking 3: Open Ranking switching before their own key's columns load;
   - round 1's non-blocking 6 and round 3's non-blocking 4: the words;
   - round 1's non-blocking 7: the staging checks. A real owner run should show both sets in strfry, then only their own key's. Press with a real NIP-07 signer.

#### Harness friction

1. **A Deviation's claim was tested on only one of its cases.** The round-3 Deviation names two behaviours, signed-out and a changed pubkey, and U18 pins only the first (R4-8 survives). This is the same pattern as round 1's friction 1 and round 3's friction 1: the test row doesn't name every claim it carries. File it with them rather than as a new row.

### Round 4 verdict

**PASS**

- **Round 3's blocking finding is resolved, in the real build.**
  - The activate page keeps the move with "Signing…" for the whole press, whatever `/setup` answers meanwhile, then shows the done line. A press that fails shows its failure line. "Placeholder page." never shows.
  - Round 3's own probe still reproduces the bug on the pre-fix build, and HEAD's U9, U17 and U18 fail there.
- **Round 3's non-blocking items are taken up soundly.** The sign-out guard works, the unreadable-slot case is tested and kills R3-11, and the plan's stale lines are corrected.
- **The gate is clean apart from the nine known environmental suites.** The whole change meets AC-1 to AC-9 and ADR 0006, with every narrowing recorded as a Deviation.
- **What is left is non-blocking:** a narrow sign-out race that shows one wrong line (non-blocking 1), two unpinned lines in code that is right, and the owner-facing notes from earlier rounds.

### On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. This is for the session to do in the review commit, as briefed. The story still reads `Approved`.
- [x] Completion detection performed for book `owner-assistant`. The result goes to the chat, not this file, per the template.
