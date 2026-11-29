# Test Plan: Story 3 — Move the owner's scores and Treasure Map to their own Tapestry Assistant

**Story:** `engineering-team/stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md`
**ADR:** `engineering-team/decisions/owner-assistant/0006-the-score-run-asks-the-control-panel-which-keys-sign-and-the-sba-hands-over-through-its-own-switch.md`
**Date:** 2026-11-29

Two new suites, one new test in an existing suite, and four sentinels re-aimed in place. Everything is stack-free: there are no live-tier tests, so none were skipped for want of the stack.

- `test/owner-assistant-score-handover.test.js` (57 tests): the server's half.
- `test/owner-assistant-score-surfaces.test.js` (27 tests): the surfaces that follow, and the words.
- `test/assistant-self-map-check.test.js` G1: the live check's fix (ADR decision 3).
- `test/owner-assistant-own-key-wiring.test.js` X1, X2, V2 and V5, re-aimed.

## Seams

The suites call these, so the Implementer builds them with these names. Each one is in the ADR, except where a row says it fills in a detail the ADR left open.

| Seam | Where | Shape |
|---|---|---|
| `scoresMoved({ mapEvent, ownPubkey, sbaPubkey })` | `src/lib/owner-scores.js` | pure, boolean |
| `scoreSelfEntries(entries)` | `src/lib/self-map/index.js` | the entries whose key matches a kind-30382 probe of the published metrics |
| `readOwnerScoresState(deps)` | `src/api/owner-scores/index.js` | `{ finished, reason, owner, sbaPubkey, ownPubkey, asked, moved, ownScoresLanded, handedOver }` |
| `ownerScoresProviderFor(pubkey, deps)` | same | a pubkey string |
| `ownerScoresColumnsPubkey(deps)`, `resetMemo()` | same | a pubkey string; the memo reads `deps.now()` |
| `createOwnerScoresHandlers(deps)` | same | `{ handleHandOver, handleStatus }`, each `(req, res)` |
| `syncScoreClaims({ viewer, assistantPubkey, privkeyBytes }, deps)` | `src/api/assistant/selfMapPublish.js` | `{ ok, published, claimsScores, reason? }`. `deps.applySelfMap`, when given, stands in for the press (a detail the ADR left open). |
| `ownerScoreSigners(deps)` | `src/algos/nip85/ownerScoreSigners.js` | `[{ role: 'own' \| 'sba', privkey, pubkey }]` |
| `createEvent(user, signer)`, `buildEvents(users, signers)` | `src/algos/nip85/publish_kind30382.js` | one signed event; one per user per key |
| `ownerDelegates(deps)` | `src/algos/nip85/loadScoresIntoMeilisearch.js` | the delegated pubkeys, in load order |
| `evaluateSteps({ …, ownScoresLanded })` → `activate.moving`, `activate.ownScoresLanded` | `src/api/setup/status.js` | as the ADR's decision 4 |
| `evaluateTrustedContent({ …, scoresPubkey })` | `src/api/assistant/trustedContent.js` | `scoresPubkey` defaults to `assistantPubkey` |
| `myAssistantRows({ …, localKeys })`, the answer's `localKeys` | `src/api/assistant/myAssistants.js` | `local` stays the work key |
| `makeRelayFor({ localPubkey?, localPubkeys?, aRelays })` | `ui/src/pages/treasure-map/editTreasureMap.js` | takes either, so today's suite holds |
| `ACTIVATE_STEP.movingText`, `ACTIVATE_STEP.move.{ line, notYetLine, scoresLink, button, busy, failure }` | `ui/src/pages/setup/steps.js` | the story's § Words |

The deps the server seams take are `setup/status.js`'s (`scanLocal`, `readRelay`, `getConfigFromFile`, `mapDefaultRelays`), plus the key lookups by their `assistantKeys.js` names, `now`, `privkeyBytesOf` and `syncScoreClaims`. `ownerScoreSigners` takes `fetch`, `getOwnerPubkey`, `hasAskedForOwnAssistant`, `getOwnAssistantKeys` and `getOwnerAssistantKeys`.

**One rule the tests add to the ADR** (G6): if their own key can't be read in the publisher, the SBA signs, whatever `sbaSigns` said. The owner's scores never stop for want of a key, and an SBA that signs without a score self-entry claims nothing. The Implementer records it as a Deviation.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC-1 nothing changes before the ask | S1, P3, H3, D1 (before), G3 (not asked); T3; Y3; S2 (search before) | handover; surfaces | unit |
| AC-2 both keys publish | H4, G2, K2, K3, D1 (between); C5, C6 (their own key's self-entries, never while off); self-map-check G1 (live on the owner's schedule) | handover; self-map-check | unit |
| AC-3 the owner re-signs, activate waits | P1, P2 (story correction 1), M1–M7, S2–S4; T1, T2, T4; B1, B2; U2–U5; X2 (re-aimed) | handover; surfaces; wiring | unit, source |
| AC-4 the SBA hands over, then stops | H5–H10; C1–C4, C7, C8; G1, G4, G5; L1, L2; M4, M5 (scope keys and Alternates keep it publishing) | handover | unit, source |
| AC-5 nothing is deleted | N1; D1 (after: the SBA's columns are left, not dropped); C3 (a press, never a retraction) | handover | source, unit |
| AC-6 search follows | O1–O3; S1, S2; D1, D2; U6; T1 (status route) | handover; surfaces | unit, source |
| AC-7 score surfaces follow, Trusted Lists stay | R1, R2; Q1, Q2; Y1–Y3; E1–E4; U1; X1, V2, V5 (re-aimed) | surfaces; wiring | unit, source |
| AC-8 the words | U2, U7; U6 (the notice) | surfaces | source |
| Access | H1, H2 (who may run the hand-over); W1, W2 (the route table and the registration); U8 (no hardcoded key) | handover; surfaces | unit, source |

## Edge cases

- [x] **Scope keys.** A `*`, `3038x` or `30382` row naming the SBA keeps it publishing, whatever rank and followers say (M4). `scoreSelfEntries` counts those keys as score claims (E1).
- [x] **The SBA as Alternate.** It still has the duty (M5).
- [x] **A third party for the other metrics.** Rank and followers name their own key and the rest name a third party: moved, since the SBA has no duty (M6).
- [x] **Reads that don't finish.** The Map (S5, H8, O3), their own key's private key (S6), a self-Map gather (C7), the route itself (G3, G4). Each one keeps the SBA signing.
- [x] **The remembered choice.** It can be unreadable (C1, H6) or off (C4, C6).
- [x] **Not the score part.** A difference in other self-entries never presses (C2).
- [x] **A press that fails.** It is refused, or its local import fails: the claim stands (C7, H7).
- [x] **Concurrency.** A press already running for the same assistant goes first (C8).
- [x] **A step that throws** never answers `sbaSigns: false` (H9).
- [x] **The memo.** 60 seconds, read again after, a failure never kept (O2, O3).
- [x] **The SBA's key under their own key's name.** Never (G5). Nothing to sign with: the SBA signs (G6).
- [x] **Who may call.** An admin (H1) and an unsigned, non-loopback caller (H2) are refused before anything is read.
- [x] **Not asked, not moved, not landed.** Each costs no extra read and changes nothing (S1, H3, H10, T4's done case).

Out of reach stack-free, left to the Reviewer's browser check on staging:
- the activate page rendered and pressed with a NIP-07 signer;
- a real score run importing both sets;
- strfry and Meilisearch holding them.

## Test infrastructure

- Node's runner through `test/registry.js`. Both new suites are registered after owner-assistant #4's.
- No stack, no firmware, no fixtures on disk. Keys are generated per run (`nostr-tools`). Modules that bind their lookups at load are run over stand-ins in `require.cache`: `create-unsigned-kind10040.js` over `assistantKeys`, `config` and `owner-scores`, and `open-ranking/search.js` over `owner-scores` and a stand-in `fetch`.
- JSX is read in source with comments blanked, as owner-assistant #4's suites do. `steps.js` and `editTreasureMap.js` are imported as ESM.

## How to run

```
npm test
```

Then read the record with `npm run gate:status`. One suite at a time: `node test/owner-assistant-score-handover.test.js`, or `node -e "require('./test/<suite>.test.js').run()"` for a suite with no `require.main` block.

## Round 1 (review round 1)

The first review found three acceptance-criteria sentences that the tests above read narrowly (blocking 1–3). It also found three source-only tests that a broken build passes (non-blocking 1: mutants M12, M15 and M16). Round 1's tests:

| Finding | Tests | File |
|---|---|---|
| Blocking 1, AC-3: the activate page shows the step as done after the press | U9 `activateView`, U10 (ActivateMove's `signed` phase shows the done line, not the button), U4 re-aimed | surfaces |
| Blocking 2, AC-7: the editor's category cards mark either key | E5 `categoryCards({ localPubkeys })`, E6 (the page passes both keys to the cards and the details) | surfaces |
| Blocking 3, AC-4: the hand-over decides on a read as strict as the press's | OA1 (after a wipe: the copy claims, outside silent), OA2 (nothing anywhere, silent: the claim stands), OA3 (an older restore: the newer copy counts), each on the press's real world | `assistant-self-map-publish` |
| M12: the activate press's refusal | U11, U12 `pressMove` over stand-ins | surfaces |
| M15: the deprecated publisher's refusal | L3 runs `publishNip85()` over a stand-in `hasAskedForOwnAssistant` | handover |
| M16: the House Search Defaults notice | U13 `showsHandedOverNotice` | surfaces |

**Round 1's seams:**

| Seam | Where | Shape |
|---|---|---|
| `activateView({ activate, user })` | `ui/src/pages/setup/moveScores.js` (plain ESM, no imports) | `'move'` while moving; `'done'` for an owner who has asked (`ownAssistantPubkey !== assistantPubkey`) whose step is done; `'unbuilt'` otherwise, which shows the placeholder page. Not `'placeholder'`: `appearance-setting-working` T2 would read that string as the `.placeholder` class |
| `pressMove(deps)` | same | resolves `{ ok: true, signed }` or `{ ok: false, reason }`. Its deps: `viewer`, `ownAssistantPubkey`, `fetch`, `getActiveSignerOrThrow`, `signEvent`, `assertSignerMatches`, `publishEverywhere`. |
| `categoryCards({ assistants, profiles, localPubkey?, localPubkeys? })` | `ui/src/pages/treasure-map/manageTreasureMap.js` | marks either |
| `HANDED_OVER_NOTICE`, `showsHandedOverNotice({ ownerScores, savedDelegate })` | `ui/src/pages/grapevine/houseSearchNotice.js` (plain ESM) | boolean |
| `publishNip85` exported, run only as a script | `src/algos/nip85/publish_nip85_30382.js` | as before |
| `syncScoreClaims` reads with `forWrite: true` and the press's checked copy | `src/api/assistant/selfMapPublish.js` | a lookup that doesn't finish answers `{ ok: false, claimsScores: true }` |

The pure module is `moveScores.js`, not `activateMove.js`: on macOS's case-insensitive filesystem `./ActivateMove` resolves to a `.js` of that name before the `.jsx`, which broke the UI build.

The two refusal lines on the activate page (§ Deviations) stay as they are; the review left them for the owner.

## Round 2 (review round 2)

The second review found that blocking 1 was only half fixed. A press announces the signed Map, the setup status refreshes, and the step reads as not answered. So the page swapped in the placeholder and unmounted the press, losing its "signed" state. Round 2's tests, rendering the page in Node through `test/helpers/jsxRender.js` (brought by G5.9.e):

| Finding | Tests | File |
|---|---|---|
| Blocking 1, AC-3: done from the press on | U9 (signed cases), U14 (pressed, with /setup refreshing to unanswered and to failed; kills R2-6), U15 (a failed press keeps the button), U16 (on load: done, not yet, not asked); U10 re-aimed (ActivateMove reports `onSigned`, and the page has the one done view) | surfaces |
| Non-blocking 1: the details panel | E6 re-aimed (`localKeySet({ localPubkeys }).has(tag.pubkey)`; kills R2-12), E7 `localKeySet` | surfaces |
| Non-blocking 2: the hand-over checks what it decides on | OA4 (a forged newer version here is not read; the claim stands) | `assistant-self-map-publish` |
| The owner's addition, AC-9: the instance's-own-Map note | N1 renders My Assistant's Treasure Map panel where its assistant is the SBA (before the ask, the SBA tab) and where it is the owner's own; and with a check that threw, which never hides it (assistant-self-map ADR 0002 A1 item 5, its D9) | surfaces |

**Round 2's seams:**
- `activateView({ activate, user, signed })`: `'done'` whenever `signed`.
- `SetupActivate` holds `signed` and passes `onSigned` to ActivateMove.
- The note on `AssistantTreasureMap.jsx` reads the session, not the check: an owner on the SBA tab, or with `ownerAssistantState(user)` short of `'after-ask'`.

## Round 3 (review round 3)

The third review found where the placeholder still came from. `publishEverywhere` announces the signed Map right after the local write and only then waits for the outside relays. That announcement refreshes /setup while the press is still in flight, before the page knows it succeeded. Round 2's stand-ins held no state and announced nothing, so they couldn't show it. Round 3's stand-ins hold state as the real contexts do: /setup's answer and the session are each a state the page renders again on, and the publish sets /setup before it resolves.

| Finding | Tests | File |
|---|---|---|
| Blocking 1: the move view holds while a press is in flight | U9 (in-flight and signed-out cases), U17 (mid-press, /setup refreshed to unanswered, failed and done: "Signing…", never the placeholder; then the done line) | surfaces |
| Non-blocking 2: `signed` outlives sign-out | U18 | surfaces |
| Non-blocking 3: the note's unreadable-slot case | N1 (gains it) | surfaces |
| Non-blocking 1: this plan's stale lines on N1 and the note | corrected above | plan |

**Round 3's seams:**
- `activateView({ activate, user, signed, pressing })`: with someone signed in, `'done'` while `signed`, else `'move'` while `pressing`.
- `SetupActivate` holds `pressing` and the last moving step, and ActivateMove reports `onPressing`.

## Census of `test/` for the shapes the ADR moves or adds

The ADR adds these shapes or moves them out of their current homes:
- the scores readers (the Scores route and page, the NIP-85 info, the Map builder, My Assistants, the editor and the tags panel) reading the owner's own key;
- the activate step's `moving`;
- the Trusted Content check's `scoresPubkey`;
- a second module that names the self-Map press: `src/api/owner-scores/index.js`, through `syncScoreClaims`;
- two new routes;
- `publish_kind30382.js` becoming a module that runs only as a script.

**How the census was checked.** The census was checked mechanically. Two scratch copies of HEAD were exported with `git archive`, outside the worktree, with `node_modules` linked:
- HEAD itself;
- HEAD plus a throwaway build of the ADR, every decision, the UI included.

The full gate ran on each.
- HEAD: record `20261129T174111Z-60660-6610`, 17 suites failing.
- The probe: record `20261129T175321Z-32816-60a5`, 22 failing.

The six that fail only on the probe:

| Suite: test | Why | Disposition |
|---|---|---|
| `owner-assistant-own-key-wiring`: X2, V2, V5 (and X1, extended) | They pinned the owner's scores to the SBA "until G5.9.c" | **Re-aimed** (header note in the suite). X1 also checks `scoresPubkey` is the owner's own key. X2: a Map naming the SBA is `moving`. V2: `Scores.jsx`, `treasure-map/Index.jsx` and `TreasureMapTagsPanel.jsx` leave the not-own list, and the Trusted Lists card stays on it. V5: the scores readers must have moved; the roster, adoption and Trusted Content keep the old lookups. X1, X2 and V5 fail now; V2 passes now and after. |
| `assistant-self-map-publish`: S3 | Only `src/api/index.js`, the route table and the SBA mount may name the press | **Re-aimed.** `src/api/owner-scores/index.js` may name it too, only through `syncScoreClaims`, never `applySelfMap`, `setSelfMapFor`, the handler or the route. It passes now and after. |
| `assistant-shared-categories`: S4 | The hub hands the check `{ viewer, assistantPubkey }` exactly | **Re-aimed** to allow `, scoresPubkey`, also from the session. It passes now and after. |
| `assistant-taggings-publish`: S2 | Only the route registration and the identity publishes may name `identificationTaggings` | **Not re-aimed: a constraint on the build.** The probe's `owner-scores` borrowed `privkeyBytesOf` from it. The build turns the hex key into bytes itself, as `identificationTaggings.privkeyBytesOf` does, without naming that module. |
| `openapi-coverage`: C2, D2 | Every registered `/api/` route needs an entry in `src/api/openapi.yaml` or a gap-list line | **Not re-aimed: an obligation on the build** that the ADR's notes left out. Add `POST /api/owner-scores/hand-over` and `GET /api/owner-scores/status` to `src/api/openapi.yaml`. |
| `operations`: X1 | Its copy runs the coverage gate, which fails for the same reason | Passes once the two OpenAPI entries exist. |

The rest:
- `operations/graph/update-node-shared` failed only on HEAD. It is flaky, and nothing in this story touches it.
- The other 16 fail on both copies for reasons a scratch copy can't avoid: no git for `harness-lint` and `gate-result-record`; `micromark` missing for the `operations/export/*` suites; the appearance suites; `router-stream-limit-on-connect`; `brains-launcher-repo`.

**The second probe run.** The probe was then given the two obligations above: the inline key conversion, and the two OpenAPI entries. These ran on it under the gate engine, each in its own process under the gate's rules:
- the new suites and the re-aimed ones;
- every suite the census names: `stack-free-npm-test`, `admin-action-sweep`, `openapi-coverage`, `operations`, `assistant-taggings-publish`, `scheduled-search-and-house-scores-refresh` (AC-11 unchanged), `open-ranking-search`, `setup-status`, the My Assistants, Trusted Content, Scores, editor and Map-builder suites.

Its result is under Verification.

**Hits that need nothing.**
- `assistant-self-map-check` L2 reads the metric tags in `publish_kind30382.js`'s source. They are unchanged.
- `treasure-map-edit-mode` Y1–Y3 call `makeRelayFor({ localPubkey })`, which still works.
- `scheduled-search-and-house-scores-refresh` AC-11: the owner's `.sh` still calls the loader with no arguments.
- `dlist-curation-merge-preserve` reads the builder's merge, which is unchanged.

## Verification

**The new tests fail with today's code.** Confirmed on 2026-11-29 on `b8472ce58` plus these tests: the full gate, record `20261129T181805Z-32065-d7c5` (`npm run gate:status`).

```
owner-assistant-score-handover: FAIL (0 passed, 57 failed, 0 skipped)
owner-assistant-score-surfaces: FAIL (4 passed, 23 failed, 0 skipped)
owner-assistant-own-key-wiring: FAIL (13 passed, 3 failed, 0 skipped)     X1, X2, V5
assistant-self-map-check: FAIL (94 passed, 1 failed, 0 skipped)           G1
assistant-self-map-publish: PASS (92 passed, 0 failed, 0 skipped)         S3 re-aimed, passes now and after
assistant-shared-categories: PASS (21 passed, 0 failed, 0 skipped)        S4 re-aimed, passes now and after
Overall: FAIL — 8806 passed, 139 failed, 668 skipped across 481 suites
```

- **The four that pass now are guards** that pin what must not change: surfaces T3, B2, Q2 and E4.
- **Each failure names the seam, file or behavior missing.** For example: "`src/api/owner-scores/index.js` does not exist yet", "got {"done":true,…}" for T1, and "not-scheduled" for G1. None is an import or typo error.
- **The other nine failing suites are environmental** and fail the same way on every base commit: `router-stream-limit-on-connect`, and the eight `operations/export/*` suites, which need `micromark`.

**The new tests pass on a build of the ADR.** On the throwaway probe, with the two obligations from the census, record `20261129T180342Z-10972-2c4c`:
- the hand-over suite passes 57 of 57, and the surfaces suite 27 of 27;
- the wiring suite passes 16 of 16, and the self-Map check suite 95 of 95;
- every suite the census names passes.

`operations` fails there only on its environmental `micromark` cases; its X1 passes.
