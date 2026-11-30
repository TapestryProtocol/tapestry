# Story 3: Move the owner's scores and Treasure Map to their own Tapestry Assistant

**Status:** Done
**Created:** 2026-11-29
**Type:** Feature

## Background

ADR [owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (Loom G5.9) gives an instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA). Its decision 2 moves the owner's scores to it. Decisions 3 and 4 (steps 5 to 7) say how: both keys publish, the owner re-signs their Treasure Map, and then the SBA hands over, deleting nothing.

What is on staging now:
- **Story 1 (G5.9.a)** pins the owner's concepts and curation to the SBA and guards the owner's key slot.
- **Story 2 (G5.9.b)** lets the owner ask for their own key. It moves the surfaces that mean the owner as a person. On purpose, it leaves every surface about the owner's scores on the SBA, so that a half-done move never points readers at a key with no scores ([ADR 0003](../../decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md), Consequences).
- **Story 4 (G5.9.d)** gives the SBA's own events an owner-only Settings tab, its self-Map included. There, the SBA's self-Map says what the owner's Map gives the SBA, less what isn't live ([ADR 0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md) decision 6).

So today, even after the owner has asked, the SBA signs the owner's kind-30382 scores. The owner's Map names the SBA for them. Search sorts on the SBA's score columns, and Account Setup's "activate" step checks for the SBA. This story is Loom G5.9.c, the ADR's story 3. It moves all of that to the owner's own Tapestry Assistant, on an instance whose owner has asked.

Four facts about today shape it:
- **Nothing re-signs a self-Map by itself.** A self-Map changes only when someone presses its switch: on My Assistant's Treasure Map page for the owner's own key, and on the SBA's Settings tab for the SBA's.
- **No page in the app lets the owner re-sign their Map with the score rows rebuilt.** The activate step's page is a placeholder. Only the legacy NIP-85 control panel builds that Map today. The Treasure Map editor can edit any row by hand.
- **The House Search Defaults page** saves a delegated signer, read from the chosen point of view's Map when it is saved. If the owner saved it while their Map named the SBA, it names the SBA.
- **Open Ranking's search** always sorts on the SBA's columns. It doesn't read the House Search Defaults.

The main branch is held until this story lands (memo 142 on G5.9.b).

Who is affected: an instance's owner, from the moment they ask, and anyone who reads that owner's scores, Map or search. On an instance whose owner hasn't asked, nothing changes, and nothing changes for customers or admins anywhere.

## User-facing description

As an instance's owner who has asked for a Tapestry Assistant of my own, I want my scores signed by my own assistant and my Treasure Map to name it for them, so that my scores come from the assistant that is mine and not the instance's. I want to sign my Map once to make the move, and have the instance's own assistant hand over cleanly without deleting anything. My Trusted Lists, curated lists and concepts stay with the instance's assistant, as they are now.

## Acceptance criteria

"The owner has asked" means story 2's state: the owner's slot holds their own Tapestry Assistant, recorded as theirs. "Their own" below is that key. "The owner's scores" are the kind-30382 Trusted Assertions computed from the owner's point of view.

- [ ] **AC-1: nothing changes until the owner asks.**
  - On an instance whose owner hasn't asked, these behave as today: which key signs the owner's scores, what the owner's Map builder names, the activate step, the Scores page, search, and the SBA's self-Map.
  - That holds even when the owner's slot holds a key the owner hasn't asked for.
  - Customers' and admins' scores, Maps and search are unchanged on every instance.
- [ ] **AC-2: both keys publish.**
  - Once the owner has asked, each run of the owner's score job publishes the owner's scores signed by their own Tapestry Assistant, at its relay. Each run publishes the same set signed by the SBA as well, until the hand-over (AC-4).
  - The two sets carry the same scores for the same users. Only the author differs.
  - Their own Tapestry Assistant's self-Map gains score self-entries only once the owner's Map gives it the scores and its first full set has landed at its relay. Never before (Treasure Maps § 9.2, "When it changes"), and never while the owner has its self-Map switched off.
- [ ] **AC-3: the owner re-signs their Map, and the activate step waits for it.**
  - Once the owner has asked, the owner's Map builder names their own Tapestry Assistant, with its relay, in every `30382:*` row, once its scores have landed at its relay. Until then it names the SBA, which still signs them.
  - Every other entry of the owner's newest Map survives the re-signing unchanged. That includes the Trusted Lists entry, the per-DList curation entries, the blanket `39998:dlist-header` entry, and any entry the owner wrote by hand.
  - The owner can make the move from Account Setup's activate page with one press and one signature. The page then shows the step as done. Until their own Tapestry Assistant's scores have landed, the page says so instead of offering the press.
  - Account Setup's activate step shows as pending for an owner who has asked, until their newest Map names their own Tapestry Assistant for `30382:rank` and `30382:followers`. A Map that still names the SBA reads as "not moved yet", not as "another provider".
- [ ] **AC-4: the SBA hands over, and only then stops.**
  - The hand-over starts once the owner's newest Map names their own Tapestry Assistant for `30382:rank` and `30382:followers` and gives the SBA none of the owner's scores (a `*`, `3038x` or `30382` row naming the SBA still does), and their own Tapestry Assistant's scores have landed.
  - First, the SBA's self-Map is re-signed without its score self-entries. Only its score claims are the hand-over's. Its other self-entries come out as a press of its switch would make them now, and every entry that names another key stays as it is. This happens without the owner pressing anything.
  - Only after that version is published does the SBA stop publishing the owner's scores. At no point does the SBA's newest self-Map claim scores it has stopped publishing.
  - Once the hand-over is done, nothing on the instance signs the owner's scores with the SBA, the legacy control-panel buttons included.
  - The rule is read from the owner's newest Map on each run. If the owner later gives the SBA score rows again, the SBA publishes them again. It adds score self-entries again only once a full set has landed.
- [ ] **AC-5: nothing is deleted.**
  - No deletion request (NIP-09) and no empty replacement is published for any score the SBA signed. Its old 30382s stay on the relays as older copies.
  - The SBA's score columns in Meilisearch stay where they are. This story drops nothing.
  - Nothing else the SBA has published changes: its profile, relay list, Duty Menu, Trusted Lists and concepts.
- [ ] **AC-6: search follows.**
  - Once the owner has asked, their own Tapestry Assistant's scores are loaded into Meilisearch under its own columns, on each run.
  - From the hand-over on, Open Ranking's search sorts and filters on their own Tapestry Assistant's columns. Before it, Open Ranking keeps the SBA's.
  - After the hand-over, if the House Search Defaults name the SBA as delegated signer, the House Search Defaults page says so. It says that the SBA no longer updates the owner's scores, and that saving the defaults again picks up the owner's own Tapestry Assistant. The defaults change only when someone saves them.
- [ ] **AC-7: the score surfaces follow the owner's own key, and the Trusted Lists stay with the SBA.**
  - Once the owner has asked, these name their own Tapestry Assistant: the Scores page and its route, the NIP-85 info, and the attention hub's check of the Map's score rows.
  - The hub's check of the Map's Trusted Lists and concept rows still compares them with the SBA.
  - The Trusted Lists opt-in card still offers the owner the SBA, the key that signs the lists. It shows an entry naming the SBA as already in place, and never prompts the owner to replace it with their own Tapestry Assistant.
  - In the Treasure Map editor and its tags panel, the owner's own Tapestry Assistant is marked as theirs, as the SBA is today.
- [ ] **AC-8: the words say what is now true.** The lines in § Words replace today's, as G5.9.e's story left them to this one. Every other line stays.
- [ ] **AC-9: My Assistant's Treasure Map says its instance's-own-Map note only when that is true.** Added by the owner at the second review gate, on 2026-11-29. The note reads "Listing or removing your Assistant's duties changes only those entries in this instance's own Treasure Map…". It shows when the self-Map is the instance's own Map, the SBA's. It never shows for the owner's own Tapestry Assistant, whose self-Map isn't the instance's Map. It went untrue at the ask (G5.9.b), and G5.9.e's review flagged it.

## Words

Proposed. The owner approves them at this gate.

**Account Setup's activate step**, for an owner who has asked, while their Map still names the SBA for scores
- step line on /setup: "Your Treasure Map still names this instance's Second Brain Assistant for your scores. Sign it again to give them to your own Tapestry Assistant."
- its page: "Your scores now come from your own Tapestry Assistant. Sign your Treasure Map again so it names your Tapestry Assistant for them. Your other entries stay as they are."
- button: "Sign my Treasure Map", "Signing…" while it works;
- on failure: "Your Treasure Map couldn't be signed: " followed by the reason.

**The activate page**, for an owner who has asked, while their own Tapestry Assistant's scores haven't landed yet
- "Your Tapestry Assistant hasn't published your scores yet. Once it has, you can sign your Treasure Map here to give them to it."
- link: "See your scores".

Every other activate line, for every other person, stays as it is.

**The profile editor's ask panel** (the owner, before the ask), replacing "…while your concepts, curated lists and scores stay with the instance's":
- "This assistant is the instance's own. You can have a Tapestry Assistant of your own as well: your profile, relay list, Duty Menu, self-Map and scores then belong to it, while your concepts, curated lists and Trusted Lists stay with the instance's. Your scores move once you sign your Treasure Map again."

**House Search Defaults**, after the hand-over, when the delegated signer is the SBA:
- "These defaults name this instance's Second Brain Assistant as the delegated signer. It no longer updates the owner's scores: the owner's own Tapestry Assistant does. Save the defaults again to use it."

## Concepts touched

None. No concept, schema or firmware change, and no wire-format change. Kinds 30382 and 10040 keep their shape. Only their author, and the key a Map row names, change.

## Out of scope

- **The words G5.9.e owns** (story 5): Avatar, the profile editor's headings and other lines, Brainstorm Settings' assistant card, Account Setup's create-account step, and the SBA tab's section words.
- **Offering the right key per category in the Treasure Map editor.** The editor marks the owner's own key as theirs (AC-7), but which assistant it suggests for which row is a follow-up, if wanted.
- **Changing the House Search Defaults for the owner.** AC-6 says so and offers a re-save. It never saves for them.
- **Dropping the SBA's old Meilisearch columns.** They hold recomputable values (BIBLE §30), and nobody has asked for them gone.
- **Customers' Trusted Lists** (OPEN.md row 188), and who may publish through the SBA (P-165).
- **Brainstorm's side.**
- **Undoing the ask, and retiring a key.**
- **The docs** (memo 141 on G5.9, after this story).

## Open questions

**Corrected by the owner on 2026-11-29, at the architecture gate** (ADR [owner-assistant/0006](../../decisions/owner-assistant/0006-the-score-run-asks-the-control-panel-which-keys-sign-and-the-sba-hands-over-through-its-own-switch.md) § 7):
- AC-3: the Map builder names their own Tapestry Assistant only once its scores have landed, and the activate page says so until then, with its words in § Words.
- AC-4: the SBA's other self-entries come out as a press of its switch would make them, rather than staying as they are. Its first bullet now reads the SBA's score duties as the ADR's decision 2 does, and waits for their own Tapestry Assistant's scores to land, as its decision 1 does.

**Settled by the owner on 2026-11-29, at the planning gate:**
1. **The hand-over runs by itself** (AC-4). Once the owner's newest Map has moved, the next score run re-signs the SBA's self-Map without its score entries, then stops the SBA's score publishing. The owner presses nothing. The other way was to wait for the owner to press the SBA tab's self-Map switch, and the SBA might then have published the owner's scores forever.
2. **The owner signs their re-built Map on the activate step's page** (AC-3). It offers one press, only to an owner who has asked and whose Map still names the SBA. The page stays a placeholder for everyone else. The other choices were the Scores page, or no new action.
3. **The Treasure Map editor and its tags panel mark the owner's own key as theirs** (AC-7, the last bullet). Without it, after the move they would show the owner's own Tapestry Assistant as a stranger's key. Offering the right key per category stays out of scope.

**For the Architect:**
- How each run tells "has asked" and "handed over" from the owner's newest Map, with no new stored state if it can be helped (CLAUDE.md invariant 3).
- The order AC-4 needs: the SBA's new self-Map version is published before the SBA's last score run stops.
- The self-Map's "is it live" check judges the owner's own key by the customer branch today (`src/api/assistant/selfMap.js`). The owner's own key's scores come from the owner's score tasks.
- Which relay their own Tapestry Assistant publishes at, and whether the `trustedAssertions` router preset carries its 30382s as it does the SBA's.
- The legacy publishers: `brainstorm-publish-kind30382.js` (the control panel's button) and `publish_nip85_30382.js` (no caller found).
- Sentinels that pin today's keys "until G5.9.c": `test/owner-assistant-own-key-wiring.test.js` (V2, V5, X1, X2, X3) and `test/scheduled-search-and-house-scores-refresh.test.js` (AC-11). Re-aim them in Phase 3, on a copy carrying the new shapes, as G5.9.b's lesson says.
- G5.9.e (story 5, branch `G5.9.e-say-which-assistant`) edits `ui/src/components/AssistantProfileEditor.jsx` (other lines than the ask panel's) and maybe the SBA tab's self-Map panel. It stays out of `src/api/setup/status.js`. Its ADR is 0005, so this story's is 0006 or later.

## Deviations

Small judgement calls made in Implementation. None changes the ADR's design.

- **Their own key unreadable in the publisher: the SBA signs** (test plan G6), whatever the route's `sbaSigns` said. The owner's scores never stop for want of a key, and an SBA that signs with no score self-entry claims nothing.
- **OpenAPI entries for the two new routes.** `POST /api/owner-scores/hand-over` and `GET /api/owner-scores/status` are in `src/api/openapi.yaml`, as `openapi-coverage` requires (test plan census). The ADR's notes left them out.
- **`src/api/owner-scores/index.js` converts a private key to bytes itself**, as `identificationTaggings.privkeyBytesOf` does. It never names that module, which `assistant-taggings-publish` S2 forbids (test plan census).
- **The score publisher imports each key's set in its own `strfry import`.** Each import stays the size it was with one key, inside the import's 60-second timeout. The legacy control-panel publisher builds every key's events and imports them in one go, as it did for one key.
- **`syncScoreClaims` takes `deps.applySelfMap`** as a stand-in for the press (the test plan's seam). The press's own deps gain `readSelfMapChoice`.
- **The activate page's two refusal reasons** are words not in § Words: "it would not name your own Tapestry Assistant for your scores yet." and "no relay accepted it.". Each follows the failure line's "Your Treasure Map couldn't be signed: ". They are for memo 140's words pass to replace.
- **The loader tries every owner delegate before it exits.** A delegate whose load fails throws inside `loadOne`, and `main` exits 1 once, after the others have loaded, rather than at the first failure. A `--delegatedPubkey` call exits as before.
- **The hand-over route answers 200 with the fallback plan** when the state can't be read (`ownSigns` as asked, `sbaSigns: true`). It answers 500 only when deciding itself throws, and the publishers fall back the same way then.
- **The status route checks nothing in its handler.** The route table's `OWNER_READ` admits the owner's side, and it reads no private key.

Round 1 (after the first review):

- **The activate page's done view is for an owner who has asked** (`activateView` in `ui/src/pages/setup/moveScores.js`). Once their Map names their own Tapestry Assistant, the page shows the step's done line, `ACTIVATE_STEP.doneText`. Round 1 meant a successful press to show it at once; round 2 made that true, as below. For everyone else, done or not, the page stays the placeholder, as ADR 0006 decision 4 scoped it.
- **The hand-over reads the self-Map as strictly as the press** (review blocking 3). It reads with `forWrite: true` and the press's checked copy. A read that doesn't finish leaves the claim standing (`claimsScores: true`). This tightens the code to ADR 0006 decision 2 step 4's own guarantee. It doesn't change the design.
- **The press's steps live in `pressMove`** (`moveScores.js`), and ActivateMove.jsx hands it the real effects. A third refusal reason, "it was not signed by you.", joins the two above, for the same words pass.
- **The editor's category cards and details take a set of keys** (`localKeySet` in `manageTreasureMap.js`). `categoryCards` still takes `localPubkey` alone, as its suites call it.
- **The notice's words and condition live in `ui/src/pages/grapevine/houseSearchNotice.js`**, and `SearchPreferences.jsx` imports them.
- **`publish_nip85_30382.js` runs `publishNip85()` only as a script, and exports it.** `publishNip85_deprecating.sh` runs it with `node <file>`, as before.

Round 2 (after the second review):

- **The page itself remembers a press that succeeded.** `SetupActivate` holds `signed`, ActivateMove reports a press through `onSigned`, and `activateView` answers `'done'` while `signed`. So the done line holds from the press's success on: through any later read of /setup, a read that fails, and a Map that only an outside relay took. The page has one done view. Round 2 thought this also covered the read the press's own announcement starts. It didn't: that read begins while the press is still in flight. Round 3 fixed that, as below.
- **The hand-over checks the version it decides on**, as the press checks its base: it must be the Assistant's own validly signed kind 10040. One that isn't, such as a forged event that an import with `--no-verify` left in local strfry, counts as no read, and the claim stands.
- **AC-9's note follows the session, not the check.** It shows when the owner's page acts on the SBA (the SBA tab, or `ownerAssistantState(user)` short of `'after-ask'`, read without the work key, as `owner-assistant-own-key-wiring` V6 asks of a personal reader): My Assistant before the ask, and the SBA tab. It never shows for the owner's own Tapestry Assistant. So a check that threw still doesn't hide it, as assistant-self-map ADR 0002 Amendment 1 item 5 decided, and its D9 sentinel holds unchanged.

Round 3 (after the third review):

- **The page also holds a press in flight.** `publishEverywhere` announces the Map right after the local write, then waits for the outside relays. So /setup reads again while the press is still running. `SetupActivate` now holds `pressing`, which ActivateMove reports through `onPressing`, and the last moving step it had. While pressing, `activateView` answers `'move'` and ActivateMove keeps that step, so "Signing…" shows until the press ends, then the done line.
- **`signed` and `pressing` count only for someone signed in, and are forgotten when the session's pubkey changes.** A signed-out viewer sees the placeholder, as anyone else does. One narrow gap is left: a press still in flight when someone else signs in on the same page can still mark their page done when it resolves. It writes nothing. OPEN.md row `2026-11-29-activate-press-crosses-sign-in` holds the fix.

## Linked artifacts

- Decision: [ADR owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (decisions 2 to 4, Implementation notes story 3), [0003](../../decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md) and [0004](../../decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md)
- Loom task: G5.9.c
- ADR: [owner-assistant/0006](../../decisions/owner-assistant/0006-the-score-run-asks-the-control-panel-which-keys-sign-and-the-sba-hands-over-through-its-own-switch.md)
- Test plan: [3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.test-plan.md](./3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.test-plan.md)
- Review: [reviews/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md](../../reviews/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md)
