# Review: Story 5 — Say which assistant each screen means, and offer the owner their own in Account Setup

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-29
**Diff:** `git diff c751c1cfa..d10c48727`. The base `c751c1cfa` is `origin/staging`. There are four commits:
- story `8fa6536d2`;
- ADR 0005 `4c6381aa3`;
- test plan and failing tests `b214ec0ff`;
- implementation `d10c48727`.

The implementation commit changes no file under `test/` or `tests/` (`git show --stat d10c48727`). Its only doc edit adds the story's § Deviations.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run as `GATE_LABEL=owner-assistant-5-review npm test` on the clean tree, before anything was written:

  `20261129T185341Z-56640-c1d0 [owner-assistant-5-review] started 2026-11-29T18:53:41.453Z on d10c4872 — FAIL, exit 1, 8877 passed, 55 failed, 659 skipped, 482/482 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **The nine failures are the environmental ones, and nothing else failed.**
    - The eight `operations/export/*` suites fail on `Cannot find package 'micromark'`.
    - `router-stream-limit-on-connect` fails on the strfry patch (BSD sed): "the patch must succeed on strfry 1.1.0's connOpen".
    - The diff touches none of their files.
  - **The run record is clean.**
    - `git` is `{ commit: d10c48727…, dirty: false }`.
    - No suite has `error` or `envChanged`, and `strayErrors` is `[]`.
  - **It matches the Implementer's run `20261129T183801Z-26175-5c82` exactly:** the same nine suites, and the same totals (8877 / 55 / 659; 444 suites passed, 9 failed, 29 skipped).
  - **The suites this story adds or re-aims all pass:**

    | Suite | Passed / failed / skipped |
    |---|---|
    | `owner-assistant-which-words` (new) | 14 / 0 / 0 |
    | `owner-assistant-which-server` (new) | 18 / 0 / 0 |
    | `owner-assistant-which-screens` (new) | 31 / 0 / 0 |
    | `owner-assistant-own-key` (P5, U1, U2 re-aimed) | 26 / 0 / 0 |
    | `setup-create-account` (C2, C3 re-aimed) | 19 / 0 / 0 |
    | `my-assistant-page` (W10 re-aimed) | 31 / 0 / 0 |
    | `assistant-outbox-relays-page` (D3 re-aimed) | 21 / 0 / 0 |
    | `assistant-self-map-page` (D10, D11 re-aimed) | 31 / 0 / 0 |
    | `owner-assistant-own-key-wiring` (V6 re-aimed) | 16 / 0 / 0 |

  - **The ADR's "probably green" census is green as well.** Each was checked in the run record:
    - `owner-assistant-sba-settings` 17/0;
    - `setup-open-sign-up` 41/0;
    - `assistant-management-page` 23/0/1;
    - `in-app-badged-ta-avatar` 13/0;
    - `author-scoped-inspection-views` 23/0;
    - `author-scoped-inspection-roster` 10/0/5;
    - `admin-tools-dashboard-panel` 9/0;
    - `setup-status` 38/0/2;
    - `admin-action-sweep-access` 13/0;
    - `owner-assistant-sba-routes` 22/0;
    - `one-writer-assistant-profile` 17/0;
    - `appearance-setting-working` 14/0.
- [x] **UI build.** From `ui/`, `npx vite build --outDir <scratchpad>/ui-build --emptyOutDir` builds. The only warning is the chunk-size one that was already there. The bundle carries the SBA's done sentence, the unreadable line, the ask button, `ownerOwnAssistantPubkey` and `ownKeyUnreadable`.
- [x] **`npm run test:playwright`, run against that build.**
  - **How.** The build was served by `vite preview --outDir <scratchpad>/ui-build --port 4187`. The specs are hermetic: every `/api` route is mocked. The run was `BRAINSTORM_BASE_URL=http://localhost:4187 npx playwright test tests/brainstorm/{ta-badged-avatar,setup-create-account,setup-status,my-assistant-page}.spec.js --project=chromium --output=<scratchpad>`.
  - **Result: 68 passed, 0 failed.** That includes the re-aimed and new B2, B7 and B8 (avatar), B4 and B15–B17 (Create your account), setup-status B3, and the unaffected my-assistant-page B13.
  - Only chromium was run. The Tester ran the rest of the browser matrix (test plan § Verification).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behaviour beyond the story. The epic file's two-line edit is bookkeeping: story 4 is marked "Done, on staging", and story 5's link is added.
- [x] **§ Words is verbatim.** A scratch script took every quoted string in the story's § Words and looked for each, word for word, in the shipped source:
  - `whichAssistant.js`, `createAccountCopy.js` and `steps.js`;
  - the evaluated `OWNER_KEY_UNREADABLE`;
  - `BrainstormSettings.jsx` and the editor.

  All present. There are two expected misses:
  - "your Assistant's" is the rule's own example;
  - the self-Map's explainer isn't stored anywhere. The rule makes it: `sbaWords(SELF_MAP_COPY.dutiesExplainer)` returned § Words' line exactly.

  I also confirmed the ADR's reason for writing the instance line out whole: the rule on the owner's line keeps "also".

| AC | Where it's built | What tests it |
|---|---|---|
| AC-1: avatars say which assistant | `ui/src/components/Avatar.jsx:40` (the owner's own: not the SBA, equal to `ownerOwnAssistantPubkey`), `:50` (the SBA's own picture first, then the owner's), `:59` (`avatarLabel`); `ui/src/utils/whichAssistant.js:56`; `src/api/owner/index.js:16-27` (the public answer); `ui/src/context/ConfigContext.jsx:40,58-60`; `ui/src/context/AuthContext.jsx:194` | A1–A5, C1, C2, C4, O1–O3, W2, W3; Playwright B2, B7, B8 |
| AC-2: the editor names the assistant it edits | `ui/src/utils/whichAssistant.js:69` (`profileEditorCase`); `ui/src/components/AssistantProfileEditor.jsx:290` (the case), `:297` (key missing), `:350` (heading and line) | W2, W4, E1–E5; my-assistant-page W10; Playwright my-assistant-page B13 |
| AC-3: unreadable told before the press | `src/utils/assistantKeys.js:110-121`; `src/api/auth/getUserClassification.js:46-60`; `ui/src/config/avatarMenuLinks.js:98`; editor `:370`; `BrainstormSettings.jsx:486`; `CreateAccount.jsx:156,161`; the refusal `src/api/assistant/index.js:58,579` | K1–K6, U1–U4, W5, W6, C3, E6, S2, P4, P6, P1/P2 (server), own-key P5; Playwright B17 |
| AC-4: Brainstorm Settings' card | `ui/src/pages/BrainstormSettings.jsx:32,486-488` | S1–S3; assistant-management-page W6 |
| AC-5: Account Setup offers the owner their own | `ui/src/pages/setup/createAccountState.js:31`; `CreateAccount.jsx:156-187` (`OwnerBeforeAsk`), `:257`; `createAccountCopy.js` (five strings); `steps.js:23`; `Index.jsx:30-31,124`. `src/api/setup/status.js` is unchanged | W12–W14, P1–P7, I1, G1; setup-create-account C2, C3; Playwright B4, B15, B16, B17, setup-status B3 |
| AC-6: the SBA tab's sections speak of the SBA | `const say = wordsFor(target.which)` at `OutboxRelays.jsx:63`, `DutyMenu.jsx:83`, `AssistantTreasureMap.jsx:138`, `ProfileChecklist.jsx:94`; every drawn line wrapped; `AssistantTreasureMap.jsx:191` (the instance line chosen whole) | W7–W11, M1–M4 (rendered on both tabs, server lines included), M5 (sentinel) |
| AC-7: nothing else changes | No route, parameter or export renamed or removed. A grep of the diff for removed `export`/`module.exports` lines finds none. No publish module, `src/api/sba/`, `status.js`, roster or copy module is in the diff | O4, W6, C1, P1 (409 and code kept), E5, S3, P7, A5; the full gate |

**Mutants.** I applied each in a scratch export of `d10c48727` (`git archive`), never in this worktree, and ran the named suites. The harness wrote each file back from a pristine copy and checked it byte for byte (`restored=true` for all 26). **All 26 were killed:**

| # | Mutant | Killed by |
|---|---|---|
| R1 | the unreadable check reads the caller's slot, not only the owner's | K5, K6 |
| R2 | the check rethrows | K6 |
| R3 | classification's check unwrapped | U3 |
| R4 | `/api/owner/pubkey` without the null fallback (would name the SBA before the ask) | O1, O2 |
| R5 | `avatarLabel` puts the owner's own before the SBA | W3 |
| R6 | the owner's own borrows the owner's picture | A3 |
| R7 | `ownerAssistantState`: unreadable before missing | W5 |
| R8 | `refreshUser()` drops `ownKeyUnreadable` | C3 |
| R9 | `refreshUser()` no longer refreshes the owner's assistant | C4 |
| R10 | the editor ignores the unreadable state | E6 |
| R11 | the Settings card's two bodies swapped | S1, S2 |
| R12 | `createAccountState`: `'done'` before `'owner-before-ask'` | W12, P1–P6, setup-create-account C2 |
| R13 | the page's done row keeps the usual sentence | P1, P6 |
| R14 | `/setup`'s sentence drops the unreadable state | I1 |
| R15 | `sbaWords` rewrites "your Assistants" too | W7, W8, W9, M3 |
| R16 | `sbaWords` loses the capital | W7–W9, M1–M4 |
| R17 | the Duty Menu's public line not said | M2, M5 |
| R18 | the Outbox Relays refusal (`notice`) not said | M1, M5 |
| R19 | the self-Map's instance line from the rule, not whole | M3, M5 |
| R20 | the server's line drifts by one word | P1, P2, own-key P5 |
| R21 | `refreshOwnerAssistant()` sets nothing | C2 |
| R22 | ConfigContext never sets the owner's own on load | C1 |
| R23 | the checklist's editor link not said | M4, M5 |
| R24 | `profileEditorCase` gives a non-owner a case | W4, E5 |
| R25 | a line wrapped in `String(…)` instead of `say(…)` | M3 only, not M5 (non-blocking 1) |
| R26 | the page's unreadable line restated in place of the shared constant | P6 |

**The re-aimed tests (`b214ec0ff`).** I read all of them. Each loosens only what the new shape needs:
- D3 and D11 accept an optional `say(` wrapper.
- D10 lets `<Entries>` carry other props.
- W10 accepts the key-missing words when they come from `WHICH_ASSISTANT_COPY.editor['sba-missing']` through `profileEditorCase`. While the words sit in the editor, it still requires them behind `status.isOwner`.
- V6 allows a bare `user.assistantPubkey` only inside `function OwnerBeforeAsk` or on the `<OwnerBeforeAsk …>` tag.
- C2 and C3 follow AC-5. C3's assertion is narrowed, not dropped: it also excludes `'owner-before-ask'`.
- P5 and U1/U2 pin the new line and field. P5 keeps its old check.

## ADR adherence

- [x] **Files changed match the implementation notes,** decision by decision:
  - **1, the owner's own for every viewer: followed.**
    - The route calls `getOwnAssistantPubkeyFor(owner, { getAssistantPubkeyFor: async () => null })`, and a throw gives null (`owner/index.js:21-26`). It stays `PUBLIC_READ` (`routeAccess.js:338`, O4).
    - ConfigContext and AuthContext are as specified. Avatar follows the specified order, with the SBA's letter still the owner's.
    - The roster and `listInstanceAssistants` are untouched (S6 and V5 green).
  - **2, the unreadable slot: followed.**
    - `isOwnKeySlotUnreadable` is the owner check, then `hasStoredFile`, then a non-hex `getStoredPubkey`, all in one try that answers false.
    - Classification checks only while the two pubkeys are equal, and wraps the check.
    - The order in `ownerAssistantState` is the ADR's. `mayCreateAssistant` is unchanged (W6).
    - The refusal keeps 409 and `owner-key-unreadable`, and takes its `error` from one constant.
  - **3, the word rule: followed.**
    - `whichAssistant.js` has no imports and no hex literal (W1).
    - Every panel sets `say`. Every line its small parts draw passes through it: I checked every `<Report|Rows|Entries|DutyLines|LineStatus|Panel|Result>` call site passes `say={say}`.
    - The raw JSON is left as it came.
    - `ActionText` and `ACTION.description` render only in the four page components, never in a panel, as the ADR says.
    - No copy module, `actions.js`, publish module or `src/api/sba/` file is in the diff.
  - **4, the editor's cases: followed.** The ask panel keeps its condition and its `target.which === 'own'` guard. The unreadable branch sits inside it (U7 green).
  - **5, the Settings card: followed.** Today's sentence stays inline (W6 green).
  - **6, Account Setup: followed.** The state is checked right after `'signed-out'`. `lostRace` is as specified. `DoneRow` takes the sentence, with `doneText` as the default.
  - **7, the comments: followed.**
    - `routeAccess.js:13` now matches `auth.js:393-399`, which admits only the owner, after direct-local trust.
    - The editor's JSDoc and its no-key comment are corrected.
    - Avatar's header comment says which assistant borrows the owner's picture, and when.
    - The `routeAccess.js` comment and the editor's JSDoc together close story 4's non-blocking 1.
- [x] Layering is respected. The server's refusal and the UI's line live in two homes, CommonJS and ESM, kept equal by P2. R20 confirms that P2 catches a drift.
- [x] **No new dependencies, and no new tooling.**
  - `test/helpers/jsxRender.js` is plain CommonJS over the root `typescript` (`package.json:85`), which nine suites under `test/` already loaded at the base.
  - No `package.json` or lockfile is in the diff.
  - It is a test helper, not lint, typecheck or build tooling.
- [x] **The eight recorded deviations match the diff, and each is acceptable:**
  1. **`ownerAssistantState` and `mayCreateAssistant` can disagree only for a session AuthContext never builds.** Both builders fall back from `ownAssistantPubkey` to `assistantPubkey` (`AuthContext.jsx:75,183`), and the comment says so.
  2. **The constant `OWNER_KEY_UNREADABLE`, with two homes.** P2 guards it, and R20 shows the guard works.
  3. **`say` is applied where a line is drawn, not to the publish subject.** I checked `describeServerPublish`: its subject fallback lands in `report.message`, which `Report` says.
  4. **`refreshUser()` refreshes for everyone.** It costs one public GET after a create.
  5. **The editor's no-key branch keys on the case.** That is equivalent on every route that serves the editor.
  6. **The done row before the ask always says the SBA sentence.** That state is reached only before the ask or with an unreadable slot.
  7. **`doneSentence` takes `user` as a third argument.** This keeps G5.9.c's merge surface to the lines the ADR names; the trial merge below confirms it.
  8. **OpenAPI gains only `ownKeyUnreadable`.** I checked that `/api/owner/pubkey` has no entry in `openapi.yaml` (grep finds none). This is a follow-up for memo 140.

  I found no unrecorded deviation.

## Concept-graph integrity

- [x] No concept, schema, firmware or wire-format change, so there are no handles to check and no firmware reinstall.
- [x] Not applicable: no concept lookups.

## Things tests can't catch

- [x] **No secrets committed.**
  - No 64-hex literal was added under `src/` or `ui/` (a grep of the added lines).
  - The SBA's pubkey is read at runtime: `useConfig().taPubkey`, and on Account Setup `user.assistantPubkey` from the sign-in answer.
  - The owner's own pubkey is read at runtime too, from `/api/owner/pubkey`.
- [x] No debug logging, `debugger`, `TODO` or commented-out code was added.
- [x] **Error paths.**
  - The unreadable check, the classification flag and the public answer each fail to false or null, never to a failed answer (K6, U3, O2; mutants R2, R3, R4).
  - ConfigContext's refresh swallows its own failure.
  - `refreshUser()` wraps the refresh.
- [x] **Concurrency.**
  - `refreshOwnerAssistant` is a stable `useCallback([])`, so `refreshUser`'s dependency list doesn't change it between renders.
  - The press on Account Setup is the existing `usePressToEditor`: disabled while working, and a lost race counts as success.
  - The server still runs the ask under `underAskLock`, which is unchanged.
- [x] **Security, probed in a scratch copy.** This covers the brief's points on the public route and the slot check.
  - **The public route.** I ran the real `/api/owner/pubkey` handler over a real `SecureKeyStorage` whose `decrypt` and `getRelayKeys` were recorded. The slot was empty, a key with no role, a key with the role, and junk bytes.
    - It answered `{ success, pubkey, ownAssistantPubkey }` and nothing else.
    - `ownAssistantPubkey` was null, except for the key with the role, where it was that key, never the SBA.
    - It decrypted 0, 1, 2 and 0 envelopes respectively.
    - It never called `getRelayKeys`, and never decrypted a private field.
    - So the public read now opens up to two envelopes, as the ADR's Consequences say.
  - **Nothing new is disclosed.** The owner's own key, and whether they have asked, were already public: `GET /api/assistant/status?customerPubkey=<owner>` is `PUBLIC_READ` (`routeAccess.js:117`) and answers both (`src/api/assistant/index.js:362` uses the own lookup; `:449` adds `ownAssistantAsked`).
  - **The unreadable flag reaches only the owner.** It is computed only in the owner's branch of `user-classification`, whose pubkey comes from `req.session.pubkey` (`getUserClassification.js:26`), never the query (U4).
  - **The slot check reads only envelopes.** It calls `hasStoredFile` and `getStoredPubkey`, never `getRelayKeys`, decrypts at most two envelopes and no private field (K4), and any throw answers false (K6, R2).
- [x] **Architecture invariants.**
  - **POV.** The badge reports this instance's custody of a key, as `taPubkey` already did. It filters nothing, and no published claim earns it.
  - **Nothing is gated at write time.** `ownKeyUnreadable` changes only what the page offers. provision-key's own rule is unchanged.
  - **Local-first (BIBLE §30).** The change writes nothing, and an unreadable slot is still never written over (K2).
  - **The TA pubkey is never hardcoded.** The `LEGACY_*` constants under ADR 0015 are untouched: none of `src/api/profile-tags/index.js`, `publishTagPin.js`, `useProfileTags.js` or `publishProfileTag.js` is in the diff.
- [x] **G5.9.c coordination.** G5.9.c's branch is local only, at `c72515cfb`.
  - **What this diff leaves alone.** `src/api/setup/status.js`, the Activate step (`ACTIVATE_STEP` lines), the score readers and the publish modules are not in it. The ask panel's line "…while your concepts, curated lists and scores stay with the instance's" is byte-identical (`AssistantProfileEditor.jsx:365-367`).
  - **The hunks stay in the ADR's named areas.**
    - In the editor, the base lines changed are `4`, `85`, `88-90`, `95`, `281-296`, `343`, `346-347` and `362-367`. G5.9.c's lines `357-361` are untouched, and `</p>` (`:361`) stays between them.
    - In `steps.js`, one field after `:21`.
    - In `Index.jsx`, the import, `:29-30` and `:123`.
  - **The trial merge.** `git merge-tree --write-tree d10c48727 c72515cfb` moves no ref.
    - The editor, `Index.jsx`, `steps.js`, `openapi.yaml`, `routeAccess.js` and `owner-assistant-own-key-wiring.test.js` auto-merge.
    - **The only conflict is `test/registry.js`.** Both branches append their suites at the end of the list, and the fix is to keep both blocks.
    - With that resolved, the merged tree passes this story's three suites and G5.9.c's `owner-assistant-score-handover` (57/0) and `owner-assistant-score-surfaces` (27/0). It also passes `owner-assistant-own-key-wiring`, `owner-assistant-own-key`, `my-assistant-page`, `setup-status`, `setup-create-account`, `owner-assistant-sba-settings`, `assistant-self-map-page`, `assistant-self-map-publish` and `assistant-outbox-relays-page`, all with no failures.
    - This covers G5.9.c's committed state only, not any uncommitted work in its worktree.
  - No test here pins G5.9.c's ask-panel line, so its new words won't break this story's suites.

## House rules check

- [x] Concept Graph API authority: not engaged; no concepts.
- [x] No new lint, typecheck or build tooling. The new render helper is a test helper over an existing dependency.
- [x] Per-deployment TA pubkey: no literal. It is read at runtime on both sides.
- [x] ADR 0015's `LEGACY_*` constants are untouched.

## Product-guide adherence

- [x] Not applicable. No product-team PRD backs this story. Its copy is the story's § Words, approved with it and checked verbatim above.

## Findings

### Blocking

None.

### Non-blocking

1. **`test/owner-assistant-which-screens.test.js:941`: the M5 sentinel only looks at the function being called, never its arguments.**
   - For any call that isn't `say`, `dirty()` returns `dirty(callee)` and never looks at the arguments. So a global wrapper such as `String(SELF_MAP_COPY.publicLine)` hides a line from M5. Mutant R25 shows this.
   - Method calls on a line (`line.trim()`) and functions imported from a copy module are still caught.
   - M3's render caught R25, so nothing is exposed today.
   - Optional: treat a call as dirty when any argument is dirty, unless the callee is `say` (or `rawTreasureMapText`).
2. **`test/helpers/jsxRender.js` is a React stand-in, not React.**
   - The suites that use it are solid: every mutant above was caught. But the editor, the Settings card and the four SBA-tab panels have no browser run in this story. Playwright covers only the avatar and the setup pages.
   - The changes there are string wrapping, so the risk is low.
   - Optional, once this is on staging: look at `/tapestry/settings/sba` and Brainstorm Settings' card as the owner, before the ask. This also closes story 4's open browser item.
3. **Owner question 4 is built as written.** The unreadable line before the press still says "and nothing was changed". It is true, and the owner approved the ADR's questions as drafted. Listed only so the owner can revisit it.

### Harness friction

None. The gate commands in the brief worked as written: `GATE_LABEL=… npm test`, then `npm run gate:status -- --label …`.

### Follow-ups for other stories

- **G5.9.c (owner-assistant #3):**
  - **Merge.** On merge, resolve `test/registry.js` by keeping both suite blocks. If G5.9.c later changes `doneSentence`'s signature, both arguments are needed (ADR 0005).
  - **Its new ask-panel line now sits under this story's owner-before heading and line** (`AssistantProfileEditor.jsx:350-357`). Its words should read well beside "…It acts for you until you get a Tapestry Assistant of your own."
  - **The owner note on My Assistant's Treasure Map** (`AssistantTreasureMap.jsx:268`, ADR 0005 "found in passing"). It keys on `user.classification === 'owner'`, so the owner sees it after the ask too. G5.9.c is the story that moves the owner's Treasure Map, so it is the natural home. Otherwise it needs an OPEN.md row.
- **Memo 140's wider pass:**
  - the owner's profile-publish subject "The Tapestry Assistant's profile" (`src/api/assistant/profilePublish.js:205`);
  - the `/api/sba/` refusals "You don't have a Tapestry Assistant on this instance yet." (for example `src/api/assistant/selfMapPublish.js:65`);
  - Account Setup's key-missing line "This instance's Tapestry Assistant key is missing…" (`ui/src/pages/setup/createAccountCopy.js:25`, owner question 3);
  - AuthorCell's row text;
  - an OpenAPI entry for `GET /api/owner/pubkey`, with `ownAssistantPubkey` (deviation 8).
- **The docs story (memo 141):**
  - document `/api/owner/pubkey`'s `ownAssistantPubkey` and the owner's `ownKeyUnreadable`;
  - record that ADR 0005 decision 1 reverses the picture order in ADR ta-avatar/0001 (the SBA's own picture first);
  - document the avatar labels "Second Brain Assistant" and "Tapestry Assistant of <owner>".

## Verdict

**PASS**

The diff meets every acceptance criterion and follows every decision of ADR 0005. § Words appears verbatim, and the architecture invariants hold. The gate shows only the nine known environmental failures, and the run record is clean. The new tests catch every mutant tried. The one gap is in the M5 sentinel, and the render tests cover it.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Per the brief, the session applies this bookkeeping and commits; the Reviewer leaves the story's Status alone.
- [x] Completion detection performed. The result is in the hand-off to the session, not in this file.
