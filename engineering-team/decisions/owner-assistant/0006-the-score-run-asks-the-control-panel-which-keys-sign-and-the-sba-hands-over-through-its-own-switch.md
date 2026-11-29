# ADR 0006: The score run asks the control panel which keys sign, and the SBA hands over through its own self-Map switch

**Status:** Accepted (by the owner, 2026-11-29, with the two story corrections in § 7)
**Date:** 2026-11-29
**Story:** `engineering-team/stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md`

## Context

Story 3 (Loom G5.9.c) moves the owner's kind-30382 scores to the owner's own Tapestry Assistant, on an instance whose owner has asked for one. It builds ADR [owner-assistant/0001](0001-the-owner-gets-a-tapestry-assistant-of-their-own.md)'s decisions 2 to 4, steps 5 to 7. Code was read on `staging` at `c751c1cfa`, with story 4 (G5.9.d) merged. The story touches no concept, so the Concept Graph had nothing to give. The local stack serves the main checkout, not this worktree.

Words used here:
- **the owner**: `BRAINSTORM_OWNER_PUBKEY`;
- **the SBA**: the startup key, `getOwnerAssistantKeys` / `getOwnerAssistantPubkey`;
- **their own key**: the owner's own Tapestry Assistant, `getOwnAssistantKeys(owner)` once `hasAskedForOwnAssistant(owner)` (ADR [0003](0003-a-lookup-for-the-owners-own-assistant.md));
- **the work key**: `getAssistantKeys(owner)`, which stays the SBA.

**The owner's score run** (`src/algos/updateAllScoresForOwner.sh`):
- `exportOwnerKind30382` runs `src/algos/nip85/publishNip85.sh`, which runs `publish_kind30382.js` once (`publishNip85.sh`, "node … publish_kind30382.js $LIMIT_ARG").
- That script signs every event with `getOwnerAssistantKeys()` (`publish_kind30382.js:16,188-197`). It imports them into local strfry in one `strfry import` (`:169-181`). It runs `main()` when loaded (`:276`), so no test can require it.
- Outside distribution is the `trustedAssertions` router preset, `{"kinds":[30382]}` with no author filter (`setup/router-presets.json:67-77`), so it carries any key's 30382s.
- Then `loadOwnerScoresIntoMeilisearch` runs `loadScoresIntoMeilisearch.sh`. It syncs the SBA's 30382s down from the first `BRAINSTORM_NIP85_RELAYS` relay (`:20-36`), then runs the `.js` with no arguments (`:52`). With no arguments the `.js` loads one delegate, `getOwnerAssistantPubkey()`, into `wot_*_<first 8>` columns (`loadScoresIntoMeilisearch.js:36-37,93`).
- It POSTs to `http://127.0.0.1:7778/api/search/profiles/meili/load-scores` (`:79`). So the owner's pipeline already calls the control panel on loopback.
- The run is triggered by `processAllTasks` (systemd timer or BullMQ), by the Scores page's Recalculate (`src/api/assistant/scores.js:28`), and by two legacy controls:
  - `/api/publish-kind30382` runs `brainstorm-publish-kind30382.js`, which also signs with `getOwnerAssistantKeys` (`:16`), from `public/pages/control-panel.html:852` and `nip85-control-panel.html:299`;
  - `publish_nip85_30382.js` (`:17,37`) is called only by `publishNip85_deprecating.sh:65`, which nothing calls.
- Customers' runs are separate and sign with their own keys (`src/algos/customers/nip85/publish_kind30382.js:16`). This story doesn't touch them.

**The self-Map** (ADRs assistant-self-map/0001 and 0002, and owner-assistant/0004 decision 6):
- **Nothing re-signs a self-Map on its own.** `selfMapPublish.js:35` says "Nothing calls this at Assistant creation or on a timer". Assistant-self-map/0001 deferred "automatic upkeep and the stop points" to a story that never came.
- **A press** is `applySelfMap({ viewer, assistantPubkey, privkeyBytes, on })` (`selfMapPublish.js:178`), run inside `withAssistantLock` (`:139`). The lock is a promise chain in the control panel's own memory, so no two versions share a `created_at`.
  - **The read.** It reads strictly, with the copy of the newest version it knows (`checkedCopy`, `:163`).
  - **The choice.** It writes the remembered choice first (`writeSelfMapChoice`, `:224`).
  - **What it signs.** For `on`, it signs what the self-Map should say. For `off`, it signs no self-entries. Only the self-entries change: `buildSelfMapEvent` keeps every other tag and the content, with a `created_at` later than the found version's (`src/lib/self-map/index.js:413-436`).
  - **Where it sends.** It imports locally first, then sends to Finding a self-Map's relays (`:262-300`).
- **"Should say"** is `evaluateSelfMap` over the viewer's Map (`lib/self-map/index.js:512`). It covers the duties the Map gives the assistant (`dutiesOf`, `:230`), live per `evaluateLive` (`:249`), narrowed by `buildShouldSay` (`:293`).
  - Scores are live when the assistant's newest 30382 in local strfry is younger than twice the shortest schedule that re-signs the viewer's scores (`selfMap.js:181-197`).
  - Which schedules count turns on `isOwner`, which is true only when the assistant is the SBA (`selfMap.js:373-374`). So the owner's own key is judged by the customers' schedules (`:147-156`), and its scores never read as live on an owner's instance.
- **The SBA's own press** is `POST /api/sba/self-map`: the same handler, with the key bound to the SBA and the viewer the owner (`src/api/sba/index.js:35,66`). Its "should say" is what the owner's Map gives the SBA (ADR 0004 decision 6).
- **The remembered choice** is per assistant. It is `false` when the file or the entry is missing, and `null` when the file can't be read (`selfMapChoice.js:61`).

**The owner's Map and the activate step:**
- **The Map builder.** `POST /api/create-unsigned-kind10040` names `getAssistantKeys(pubkey)` in all eleven `30382:*` rows, at `BRAINSTORM_NIP85_HOME_RELAY` (`create-unsigned-kind10040.js:44-56,80`). It reads the current Map and keeps every tag it doesn't own (`fetchCurrentMap`, and `buildTreasureMapTemplate` in `src/lib/treasureMapMerge.js:15-33,75`). Only legacy HTML pages call it today.
- **The React signing path.** It is the Treasure Map editor's: `getActiveSignerOrThrow` / `assertSignerMatches` (`ui/src/utils/signerGuard`), `window.nostr.signEvent`, then `publishEverywhere` (`ui/src/utils/nostrPublish`), as `ui/src/pages/treasure-map/useMapSave.js` does.
- **The activate step.** `evaluateSteps` reads the first `30382:rank` and `30382:followers` providers literally. It compares them with `assistantPubkey`, the work key (`src/api/setup/status.js:200-206,270`). Its page, `/setup/activate`, is a placeholder (`ui/src/pages/setup/Placeholders.jsx:34`).

**Search:**
- **Open Ranking** sorts on `wot_rank_<SBA's first 8>` on every request (`src/api/open-ranking/search.js:90`). It is the only Open Ranking reader of those columns.
- **House Search Defaults** are saved at `settings.grapevine.searchPreferences.delegatedPubkey`, read from the chosen point of view's Map when saved (`ui/src/pages/grapevine/SearchPreferences.jsx:68-79,398-404`; `src/api/settings/grapevinePrefApi.js`). The Meili proxy resolves a user's `rankAuthor`, else that delegate (`src/api/_shared/pov.js:41-77`). Neither reads the SBA directly.

**The other score surfaces** still read the work key for the owner, as ADR 0003 left them:
- the Scores page (`ui/src/pages/assistant/Scores.jsx:31`) and its route (`src/api/assistant/scores.js:97-102`);
- the NIP-85 info (`src/api/export/nip85/queries/info.js:99`);
- the hub's Trusted Content check, one key for all three categories (`src/api/assistant/trustedContent.js:63-80`, `attention.js:378`);
- the My Assistants `local` row (`src/api/assistant/myAssistants.js:175`), the editor's `localPubkey` (`ui/src/pages/treasure-map/Index.jsx:768`, `editTreasureMap.js:209`) and the tags panel's "Your assistant" badge (`ui/src/pages/grapevine/TreasureMapTagsPanel.jsx:33,124`).
- The Trusted Lists card reads `user.assistantPubkey` (`TlOptInCard.jsx:29-34`) and stays.
- Sentinels pin all of this "until G5.9.c": `test/owner-assistant-own-key-wiring.test.js` V2, V5, X1 and X2, and `test/scheduled-search-and-house-scores-refresh.test.js` AC-11.

**Constraints:**
- the CLAUDE.md invariants: filter at read time and store no derived state without a measured need; nothing authored or unreadable is deleted;
- never hardcode the SBA's pubkey;
- ADR 0015's `LEGACY_*` constants stay;
- Treasure Maps § 9.2, "When it changes": no self-entry before the first full set has landed; remove or narrow one before stopping; remove one that speaks for none; each version's `created_at` later than the last.

## Options considered

### Decision 1: where the run learns which keys sign, and where the hand-over runs

**Option 1A: in the score script's own process.** `publish_kind30382.js` reads the owner's Map, decides, and calls `applySelfMap` itself for the SBA.
- For: one process, no new route.
- Against: the self-Map lock lives in the control panel's memory, and the copy file's lock too (`selfMapChoice.js`). A press on the SBA's Settings tab while a score run re-signs would be two writers on one self-Map, each building on the same base. They could sign two versions in the same second, so § 9.2's later `created_at` would fail. The copy file's newest-wins write would race too. The script would also pull the whole API module graph into a shell-run job.

**Option 1B: one loopback route in the control panel, which the publishers call first.** `POST /api/owner-scores/hand-over` decides and re-signs inside the lock the presses use, and answers which keys sign this run. The scripts fall back to the safe answer when it doesn't answer.
- For: one writer per self-Map, the same lock and copy as a press. The decision is testable through deps. The scripts stay thin. The loader already calls the control panel this way.
- Against: one new route. It signs as the SBA on a loopback or owner request, with nothing in the request to choose.

**Option 1C: the activate page's press re-signs the SBA's self-Map too,** and the score run only reads whether the SBA's self-Map still claims scores.
- For: no automation in the run.
- Against: a Map moved anywhere else (the editor, the legacy page, another client) never triggers it, so the SBA would publish the owner's scores forever. The owner chose a hand-over that runs by itself.

### Decision 2: how "the owner's Map has moved" is read

**Option 2A: activate's literal reading.** The first `30382:rank` and `30382:followers` rows name their own key, and no `30382:*` row names the SBA.
- Against: a Map with `*`, `3038x` or `30382` naming the SBA still gives the SBA score duties under § 6, which the literal check misses. The SBA would stop while the owner's Map still gives it the scores.

**Option 2B: the self-Map engine's duties for both keys.**
- Against: the activate step reads the literal rows, so the owner would see "done" and "moved" disagree.

**Option 2C: both, each where it belongs.**
- **Named:** activate's literal reading, `30382:rank` and `30382:followers` naming their own key. That is what the owner sees as done.
- **The SBA's duty:** the engine's, with no `30382` probe a duty of the SBA (`mapGroups`, `buildProbes`, `dutiesOf`). That is what the stop has to honor.

### Decision 3: what the hand-over re-signs

**Option 3A: a narrow edit that removes only the SBA's score self-entries.**
- Against: a self-entry with a scope key (`*`, `3038x`) wins scores and other insights at once. Removing it drops claims that are still true, and narrowing it is `buildShouldSay`'s job. A second narrowing written by hand would drift from it.

**Option 3B: the switch's own press, with the remembered choice, run only when the score part is out of date.** The run compares the score self-entries the self-Map should say with those it says. Only when they differ does it press as the switch would, `on` or `off` as remembered.
- For: one writer, one narrowing rule, one merge.
- Against: when it does press, the other self-entries come out as a press would make them now, so a Trusted Lists or Concept self-entry whose liveness changed changes too. The story said they "stay as they are". This is the correction put to the owner below.

### Decision 4: when the owner's Map may name their own key

**Option 4A: from the ask on.** The builder names their own key as soon as the owner has asked.
- Against: an owner who asks and signs at once points every reader of their Map at a key with no scores until the next run, hours later. Story 2's AC-6 guarded against exactly that.

**Option 4B: once their own key's scores have landed.** The builder names their own key once a 30382 it signed is in local strfry, and names the SBA until then. The activate page offers its press only then.

### Decision 5: how search tells that the hand-over has happened

**Option 5A: a marker the run writes.** It is stored, derived state, and stale the moment the owner signs another Map.

**Option 5B: derive it on read, memoized briefly.** Read the owner's newest Map and whether their own key has landed scores, and memoize the answer for 60 seconds in the control panel. Open Ranking is public and per request, and reading the Map spawns a local strfry scan. A minute's memo bounds that to one scan a minute and stores nothing.

## Decision

We chose **1B, 2C, 3B, 4B and 5B.**

### 1. One state, derived on every read

`src/lib/owner-scores.js` (pure) and `src/api/owner-scores/index.js` (with deps):

- **`scoresMoved({ mapEvent, ownPubkey, sbaPubkey })`**, pure, is true when:
  - the first `30382:rank` and `30382:followers` providers are `ownPubkey` (activate's literal reading);
  - and, under the self-Map engine, no probe of kind 30382 is a duty of `sbaPubkey`.
- **`readOwnerScoresState(deps)`** answers `{ finished, reason, owner, sbaPubkey, ownPubkey, asked, moved, ownScoresLanded, handedOver }`:
  - **Not asked:** `asked: false`, `handedOver: false`, `ownPubkey` the SBA's. Nothing else is read, so an instance whose owner hasn't asked does exactly what it does today (AC-1).
  - **Asked:** reads the owner's newest Map, as `/setup` does (`status.lookupNewest`, local first, then `treasureMapRelays`). It also asks whether their own key has a 30382 in local strfry (`scanLocal`, `limit: 1`).
  - `handedOver = asked && moved && ownScoresLanded`.
  - **Can't tell:** a Map read that doesn't finish, or their own key's private key that can't be read, answers `finished: false`. Every caller then fails safe: the SBA signs, search keeps the SBA's columns.
- **`ownerScoresProviderFor(pubkey, deps)`** answers the pubkey a Map's `30382:*` rows should name. For the owner who has asked and whose own key has landed scores, it is their own key. For anyone else, it is what `getAssistantKeys` gives, as today (decision 4).

`handedOver` is the one answer for the SBA's stop, the loader and search. "From the hand-over on" (AC-6) means from the first run that finds it true.

### 2. The run asks; the control panel decides and hands over

**The route:** `POST /api/owner-scores/hand-over`.
- It takes no body. In the route table it is `OWNER_ACTION`. In the handler it admits only the owner or a direct-local caller (`req.localTrusted`, the `publishEvent.js:37` pattern) and refuses an admin with 403, since nobody else signs as the SBA.
- It answers `{ success, asked, handedOver, ownSigns, sbaSigns, own, sba }`, where `own` and `sba` report each self-Map step.

**What it does, in order:**
1. **The state.** Not asked: `{ ownSigns: false, sbaSigns: true }`. State not finished: `{ ownSigns: asked, sbaSigns: true }`.
2. **Their own key's self-Map**, once asked: `syncScoreClaims` (below). It adds their own key's score self-entries once the owner's Map gives it the scores and they are live (§ 9.2: never before the first full set has landed). It removes them if the Map stops giving it the scores (§ 9.2: a self-entry that speaks for none). It never presses while the remembered choice is off.
3. **Not handed over:** `{ ownSigns: true, sbaSigns: true }`.
4. **Handed over:** `syncScoreClaims` for the SBA, with the owner as viewer and the SBA's key. `sbaSigns` is false only when the SBA's newest version, found or just published and imported here, has no score self-entry. Any other outcome keeps the SBA signing this run: a read that didn't finish, a remembered choice that can't be read, a local import that failed. The next run tries again.

**`syncScoreClaims({ viewer, assistantPubkey, privkeyBytes })`**, beside `applySelfMap` in `selfMapPublish.js`, runs inside `withAssistantLock(assistantPubkey)`:
1. It reads the remembered choice. When it is `null`, it does nothing and reports `{ ok: false, reason: 'choice-unknown', claimsScores }`.
2. It gathers the self-Map, as the check does, and takes the **score part** of what it says and of what it should say. The score part is the self-entries that win a kind-30382 probe, `scoreSelfEntries(entries)` in `lib/self-map`. With the choice `off`, the score part it should say is empty.
3. When the two score parts are the same, it publishes nothing.
4. Otherwise it calls `applySelfMap` with `on` set to the remembered choice. It reports `{ ok, published, claimsScores }`, read from the entries `applySelfMap` signed. `applySelfMap`'s result gains `entries`, the self-entries it signed or found current.

**The publishers' side:** `src/algos/nip85/ownerScoreSigners.js`, `ownerScoreSigners(deps)`.
- It POSTs to the route on loopback, with a 60-second budget.
- If the route doesn't answer, or answers without `success`, it falls back to `{ ownSigns: hasAskedForOwnAssistant(owner), sbaSigns: true }`.
- It answers the keys to sign with: their own key when `ownSigns` and its private key reads (never the SBA's under that name), and the SBA's when `sbaSigns`. Each key appears once.
- `publish_kind30382.js` and `brainstorm-publish-kind30382.js` sign each user's event once per key and import each set.
- `publish_nip85_30382.js` has no caller. Once the owner has asked, it exits non-zero, saying to use `publishNip85.sh`, rather than sign as the SBA.

This is why the SBA's stop follows its self-Map's removal (AC-4). The run that stops the SBA is the one whose route call has just seen, or just imported here, an SBA self-Map with no score claim. A removal that some outside relay missed is § 9.2's "removal a reader never sees", the same as for any press.

### 3. The self-Map's live check counts the owner's score runs for both of the owner's keys

In `gatherSelfMap` (`selfMap.js:373`), `readUpkeep` receives `isOwner: ownerViewer`, where `ownerViewer = !!owner && owner === who`. The schedules that re-sign the owner's scores are the owner's tasks, whichever of the owner's keys signs them. `evaluateSelfMap` keeps today's `isOwner`, the key being the SBA. So "the instance's own Map" (ADR 0003 decision 4, sentinel X3) is unchanged.

### 4. The Map builder, the activate step and its page

- **The builder.** `create-unsigned-kind10040.js` names `ownerScoresProviderFor(pubkey)` in the `30382:*` rows, with `BRAINSTORM_NIP85_HOME_RELAY`. Every other tag is kept, as today. Its answer's `relayPubkey` is that key.
- **The activate step.** In `src/api/setup/status.js`, `evaluateSteps` compares the Map with `ownAssistantPubkey`, which is the work key for everyone but an owner who has asked. It adds `moving`: the owner has asked (own ≠ work) and the rank or followers row names the work key. `moving` is pending and never `otherProvider`. When `moving`, the handler also reads `ownScoresLanded`, a local scan for one 30382 by their own key, and returns it on the step.
- **The page.** `SetupActivate` renders `ActivateMove` (a new `ui/src/pages/setup/ActivateMove.jsx`) for a signed-in viewer whose activate step is `moving`. For everyone else it stays the placeholder.
  - While `ownScoresLanded` is false, it shows the not-yet line and a link to the Scores page, where Recalculate is.
  - Otherwise it shows the move line and the button. A press runs these steps:
    1. POST `/api/create-unsigned-kind10040` with an empty body, so the session's pubkey.
    2. Refuse, saying why, unless the answer's `relayPubkey` is `user.ownAssistantPubkey`.
    3. `getActiveSignerOrThrow` and `assertSignerMatches` against the session.
    4. `window.nostr.signEvent`, then check that the signed pubkey is the viewer's.
    5. `publishEverywhere`.
    6. Refresh `SetupStatusContext`.
  - Each failure shows the failure line with its reason. The words are in `steps.js` beside `ACTIVATE_STEP`.
- **The step line.** `ui/src/pages/setup/Index.jsx` picks `ACTIVATE_STEP.movingText` when `status.moving`, before its `otherProviderText` check.

### 5. Search and the loader

- **Open Ranking.** `handleSearchPubkeys` takes its suffix from `ownerScoresColumnsPubkey()`. That is their own key's pubkey when a memoized `readOwnerScoresState()` says `finished && handedOver`, and the SBA's otherwise. The memo lasts 60 seconds, per control-panel process. A failed read is not memoized past one call, and falls back to the SBA's. `buildSearch` stays pure.
- **The loader.** With no arguments, `loadScoresIntoMeilisearch.js` loads each owner delegate in turn: their own key once asked, then the SBA's unless `handedOver`. One delegate's empty set is skipped, not an exit, and the exit code is non-zero only if a load failed. The `.sh` and its call stay as they are, so AC-11's sentinel holds. Its pre-sync stays the SBA's: their own key's 30382s are written locally.
- **House Search Defaults.** `GET /api/owner-scores/status` (`OWNER_READ`) answers `{ success, asked, handedOver, sbaPubkey }`. `SearchPreferences.jsx` reads it and shows the notice from the story's § Words when `handedOver` and the saved `delegatedPubkey` is `sbaPubkey`. It saves nothing.
- **Nothing is dropped.** The SBA's old columns and its old 30382s stay (AC-5).

### 6. The other score surfaces, and the editor

| Surface | Change |
|---|---|
| Scores route (`assistant/scores.js` `resolveViewer`) | `getOwnAssistantPubkeyFor(viewer)` for the count and dates; the pipeline stays `owner` |
| Scores page (`Scores.jsx:31`) | `user.ownAssistantPubkey \|\| user.assistantPubkey` |
| NIP-85 info (`queries/info.js:99`) | `getOwnAssistantPubkeyFor(pubkey)`, pubkey only |
| Trusted Content (`trustedContent.js`, `attention.js:378`) | `evaluateTrustedContent` takes `scoresPubkey` (default `assistantPubkey`): scores compare with their own key, lists and concepts with the work key |
| My Assistants (`myAssistants.js`) | `local` stays the work key; adds `localKeys` (the work key, and their own key when different); rows for both are `local: true`, each added untagged if never tagged |
| Treasure Map editor (`treasure-map/Index.jsx`, `editTreasureMap.js` `makeRelayFor`) | `localPubkeys`, a set of `user.assistantPubkey` and `user.ownAssistantPubkey`; relay hints for either |
| Tags panel (`TreasureMapTagsPanel.jsx`) | "Your assistant" for either key |
| Trusted Lists card (`TlOptInCard.jsx`) | unchanged: `user.assistantPubkey`, the SBA |
| Profile editor's ask panel (`AssistantProfileEditor.jsx:358-360`) | that one paragraph's text, from § Words |

### 7. Story corrections, for the owner to approve with this ADR

1. **AC-3, first bullet.** Replace it with: "Once the owner has asked, the owner's Map builder names their own Tapestry Assistant, with its relay, in every `30382:*` row, once its scores have landed at its relay. Until then it names the SBA, which still signs them." Add to its third bullet: "Until their own Tapestry Assistant's scores have landed, the page says so instead of offering the press." Add to § Words, the activate page while their scores haven't landed:
   - "Your Tapestry Assistant hasn't published your scores yet. Once it has, you can sign your Treasure Map here to give them to it.";
   - link: "See your scores".
2. **AC-4, second bullet.** Replace "Its other entries stay as they are" with: "Only its score claims are the hand-over's. Its other self-entries come out as a press of its switch would make them now, and every entry that names another key stays as it is."

## Consequences

- **The owner's scores have one signer after the hand-over,** their own key, and the SBA's self-Map stops claiming them. Its 30382s stay on relays as older copies, and its Meilisearch columns stay. Nothing is deleted.
- **From the ask to the hand-over, every run signs twice.** The owner's run imports twice the 30382s. That is about 250,000 more events per run at the default limit, and twice that through the `trustedAssertions` preset when it is on. After the hand-over, strfry keeps the SBA's last set beside their own key's for good, as decision 3 of ADR 0001 accepted.
- **The run depends on the control panel to stop the SBA, never to keep it going.** If the control panel is down, the SBA signs too, and the move waits a run.
- **A new automation.** The score run can now press a self-Map switch, the SBA's and their own key's, but only on its score part, and only as the remembered choice says. Assistant-self-map/0001's deferred upkeep is otherwise still deferred. An SBA given the scores again after a hand-over publishes them again, but regains its score self-entries only by a press.
- **One new owner-side route, one new owner read.** The route table grows by two entries, and the route-walk suite names them.
- **Open Ranking reads the owner's Map at most once a minute** per control-panel process, on the request path.
- **Firmware reinstall required?** No. No concept, schema or wire format changes. Kinds 30382 and 10040 keep their shape.

## Implementation notes

**New:**
- `src/lib/owner-scores.js`: `scoresMoved`, pure, using `mapGroups`, `buildProbes` and `dutiesOf` from `lib/self-map`.
- `lib/self-map/index.js`: `scoreSelfEntries(entries)`, the entries whose parsed key matches a kind-30382 probe of `PUBLISHED_SCORE_METRICS`.
- `src/api/owner-scores/index.js`:
  - `readOwnerScoresState(deps)`, `ownerScoresProviderFor(pubkey, deps)` and `ownerScoresColumnsPubkey(deps)` (the 60-second memo, with `resetMemo` for tests);
  - `handleHandOver` and `handleStatus`, built by `createOwnerScoresHandlers(deps)`.
  - The deps follow `setup/status.js`'s: `scanLocal`, `readRelay`, `getConfigFromFile`, `mapDefaultRelays`, the key lookups, `readSelfMapChoice`, `syncScoreClaims` and `now`.
- `src/api/index.js` registers both. In `src/middleware/routeAccess.js`, `'POST /api/owner-scores/hand-over': OWNER_ACTION` and `'GET /api/owner-scores/status': OWNER_READ`. The handler refuses an admin.
- `src/algos/nip85/ownerScoreSigners.js`: `ownerScoreSigners(deps)`. Its deps: `fetch`, `hasAskedForOwnAssistant`, `getOwnAssistantKeys`, `getOwnerAssistantKeys` and the owner.
- `ui/src/pages/setup/ActivateMove.jsx`, with its words in `steps.js` (`ACTIVATE_STEP.movingText`, and `ACTIVATE_STEP.move`: `line`, `notYetLine`, `scoresLink`, `button`, `busy`, `failure`).

**Changed:**
- **`publish_kind30382.js`:**
  - `createEvent` takes the signer's private key and pubkey, and the module globals go;
  - `main` signs per key from `ownerScoreSigners`;
  - `main()` runs only under `require.main === module`, and `createEvent` and `main` are exported, as `loadScoresIntoMeilisearch.js` does.
- **The legacy publishers:** `brainstorm-publish-kind30382.js` the same. `publish_nip85_30382.js` refuses once the owner has asked.
- **`loadScoresIntoMeilisearch.js`:** an owner-delegates loop for the no-argument case. A `--povPubkey`/`--delegatedPubkey` call is unchanged.
- **`selfMapPublish.js`:** `syncScoreClaims`, exported. `applySelfMap`'s result gains `entries`.
- **`selfMap.js`:** `readUpkeep` gets `isOwner: ownerViewer` (decision 3).
- **`setup/status.js`:** `evaluateSteps` and the handler (decision 4).
- **The rest:** `create-unsigned-kind10040.js`, `open-ranking/search.js`, and decision 6's table. On the UI side, `Placeholders.jsx` and `setup/Index.jsx`, `SearchPreferences.jsx`, and the profile editor's paragraph.

**Unchanged on purpose:**
- `getAssistantKeys`, `listInstanceAssistants`, `roster.js`, `adoption/index.js` and `TlOptInCard.jsx`;
- the customers' pipelines;
- `refreshSearchIndex.sh`, which follows the House Search Defaults;
- the generic signer;
- the `LEGACY_*` constants.

**Tests (Phase 3, the Tester's).** Run the full gate on a copy carrying the new shapes, so the re-aimed sentinels surface in Phase 3, as G5.9.b taught.
- **`scoresMoved`:** literal rows; `*`, `3038x` and `30382` naming the SBA; a third-party provider for the other rows; SBA rows left.
- **`readOwnerScoresState`:** not asked reads no Map; a Map read that doesn't finish; their own key unreadable; `handedOver` needs `ownScoresLanded`.
- **The hand-over route:** the admin refusal; not asked; not moved; handed over with the choice on, off and unknown; a local import that fails keeps `sbaSigns`; their own key's claims added only when live and the choice is on; one lock with a concurrent `/api/sba/self-map` press.
- **`ownerScoreSigners`:** the fallback when the route is down; never the SBA under their own key's name; each key once.
- **`publish_kind30382.js`:** one event per user per key, identical tags apart from the author.
- **The loader:** its delegates.
- **Open Ranking:** the suffix before and after the hand-over, and the memo.
- **Activate:** `moving`, `ownScoresLanded`, and the page's refusal when `relayPubkey` isn't their own key.
- **The rest:** the builder's provider before and after landing; Trusted Content per category; My Assistants' `localKeys`; the editor's and the tags panel's markers; the House Search Defaults notice.
- **Nothing is deleted:** no kind 5 and no empty 30382 is built anywhere in the new code.
- **Sentinels to re-aim:**
  - `owner-assistant-own-key-wiring` V2: `Scores.jsx`, `treasure-map/Index.jsx` and `TreasureMapTagsPanel.jsx` move out of the not-own list, and `TlOptInCard.jsx` and the DList pages stay in it;
  - V5: `scores.js`, `create-unsigned-kind10040.js`, `info.js`, `trustedContent.js` and `myAssistants.js` move out, and `roster.js`, `adoption` and `listInstanceAssistants` stay;
  - X1: Trusted Content compares scores with their own key;
  - X2: a Map naming the SBA reads `moving` for an owner who has asked.
  - AC-11 should hold unchanged.

**The words** are the story's § Words, with correction 1's lines.

**Shared files with G5.9.e** (branch `G5.9.e-say-which-assistant` at `4c6381aa3`, ADR 0005, approved):
- `AssistantProfileEditor.jsx`: this story changes only the ask panel's paragraph (lines 357-361). G5.9.e changes lines 362-367 right after it, so expect an adjacent-line conflict there.
- `ui/src/pages/setup/Index.jsx`: this story changes only the activate sentence's pick (about line 127). G5.9.e changes the imports, `doneSentence`'s first lines and its call at line 123, and `doneSentence` gains a `user` argument. This story leaves `doneSentence`'s signature alone.
- `ui/src/pages/setup/steps.js`: G5.9.e adds `CREATE_ACCOUNT_STEP.sbaDoneText` and leaves `ACTIVATE_STEP` alone. This story adds only to `ACTIVATE_STEP`.
- G5.9.e also edits `AssistantTreasureMap.jsx`'s panel words, `AuthContext.jsx` and `getUserClassification.js`. This story touches none of them.
- G5.9.e leaves alone `src/api/setup/status.js`, the score readers, the publishers and `src/api/sba/index.js`.

The two land as separate PRs. The second to merge resolves the adjacent-line conflicts above.

## Out of scope

- **Offering the right key per category in the Treasure Map editor.** This ADR only marks both of the owner's keys as theirs.
- **Automatic self-Map upkeep beyond the score part,** and the SBA regaining score self-entries without a press.
- **The activate page for anyone but an owner moving their scores,** including an owner who has asked and whose Map names no one for scores. It stays the placeholder.
- **Dropping the SBA's old Meilisearch columns or 30382s.**
- **Changing the House Search Defaults for the owner.**
- **G5.9.e's words, the docs (memo 141), and the bug in `getOwnerAssistantPubkey`'s last fallback** (ADR 0001, Out of scope).
