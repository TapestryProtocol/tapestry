# Review: Story 4 — Give the SBA's own events an owner-only page in Settings

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-29
**Diff:** `git diff 6a5f36d71..HEAD` (HEAD 9fd2c1935). The commits: story 707be0c09, ADR 895308a80, failing tests 5bb33ee55, implementation 9fd2c1935. The implementation commit changes no file under `test/` (`git show --stat 9fd2c1935`).

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run as `GATE_LABEL=owner-assistant-4-review npm test` on a clean tree, before anything was written:

  `20261129T064609Z-6633-ddb8 [owner-assistant-4-review] started 2026-11-29T06:46:09.216Z on 9fd2c193 — FAIL, exit 1, 8814 passed, 55 failed, 659 skipped, 479/479 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **The nine failures are the environmental ones, and nothing else failed.**
    - The eight `operations/export/*` suites fail on `Cannot find package 'micromark'`.
    - `router-stream-limit-on-connect` fails on BSD sed.
    - The diff touches none of their files: no `package.json`, no `src/lib/markdownLinks.js`, no router patch, nothing under `src/api/strfry/`.
  - **The run record is clean.** No suite has `error` or `envChanged`, and `strayErrors` is `[]`.
  - **The suites this story adds or re-aims all pass:**

    | Suite | Passed / failed / skipped |
    |---|---|
    | `owner-assistant-sba-routes` | 22 / 0 / 0 |
    | `owner-assistant-sba-access` | 8 / 0 / 0 |
    | `owner-assistant-sba-settings` | 17 / 0 / 0 |
    | `one-writer-assistant-profile` | 17 / 0 / 0 |
    | `assistant-attention` | 38 / 0 / 1 |
    | `my-assistant-page` | 31 / 0 / 0 |
    | `assistant-setup-state` | 26 / 0 / 2 |
    | `assistant-self-map-check` | 94 / 0 / 0 |
    | `owner-assistant-own-key-wiring` | 16 / 0 / 0 |
    | `assistant-profile-checklist-page` | 14 / 0 / 0 |
    | `assistant-self-map-page` | 31 / 0 / 0 |
    | `assistant-relay-list-publish` | 32 / 0 / 1 |
    | `assistant-duty-menu-publish` | 36 / 0 / 0 |
    | `assistant-self-map-publish` | 92 / 0 / 0 |

- [x] UI build: from `ui/`, `npx vite build --outDir <scratchpad>/ui-build-review-4 --emptyOutDir` exits 0. The only warning is the chunk-size one that was already there, and the bundle carries `/api/sba/attention`.
- [ ] `npm run test:playwright`: not run. `playwright.config.js` targets `localhost:7778`, and the local stack serves the main checkout, not this worktree, so a run there would test another branch. The test plan names the browser check as its open item.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped. AC-5 was corrected by ADR decision 6, and the owner approved it with the ADR (story AC-5's last bullet).
- [x] No behaviour beyond the story. The placeholder words are recorded under Deviations as G5.9.e's.

| AC | Where it's built | What tests it |
|---|---|---|
| AC-1: in Settings, beside Assistant Duties; names the SBA, shows its pubkey | `ui/src/pages/settings/Index.jsx:27` (the tab, right after `assistant-duties`); `ui/src/App.jsx:598` (the child, before `'*'` at `:600`, not `assistant`); `ui/src/pages/settings/SbaSettings.jsx:49-54` (the name; the pubkey from `useConfig()` at `:35`) | U14, U17, U6, U3 |
| AC-2: the profile, signed by the SBA | `SbaSettings.jsx:58-62` (the checklist panel, then the editor); `ui/src/components/AssistantProfileEditor.jsx:94,116,247` (the status and publish come from the target); `src/api/sba/index.js:35,64` (the one writer's factory, with the bound lookup) | K1, K5, K6, U4, U5, U8; re-aimed W5, W6, D3, R1, W3 |
| AC-3: the relay list | `ui/src/pages/assistant/OutboxRelays.jsx:117`; `src/api/index.js:645` | K2, U10, U13 |
| AC-4: the Duty Menu | `ui/src/pages/assistant/DutyMenu.jsx:107`; `src/api/index.js:646` | K3, U10, U13 |
| AC-5 (as corrected): should-say, says-now, the one switch | `ui/src/pages/assistant/AssistantTreasureMap.jsx:171` (the switch) and `:294` (the Duty Menu link goes to the page's own section); `src/api/index.js:647`. Server side, `src/api/assistant/selfMap.js:374` treats owner-as-viewer with SBA-as-assistant as the instance's Map, so the "should say" is what the owner's Map gives the SBA | K4, U10, U11; re-aimed S6, D6 |
| AC-6: only the owner; never another key | Three layers: `src/middleware/routeAccess.js:373-378` (all six `owner-only`), `src/api/index.js:642-647` (each behind `adminApi.requireOwnerOnly`), and `src/api/sba/index.js:35` (the lookup ignores its argument). In the UI: `Index.jsx:47-48,190` (tab listed for `classification === 'owner'` only) and `:229-231` (anyone else gets the line and no mount) | A1–A7, O1, K1–K6, R1–R6, U15, U16, U7. Probed over real HTTP as well (below) |
| AC-7: before and after the ask | By construction: before the ask, `getOwnAssistantKeys(owner)` and the bound lookup give the same key | K1–K4 and K6 in both worlds, K7 (the twin and the SBA route split after the ask) |
| AC-8: nothing else changes | `src/api/assistant/attention.js:332` (`identityActionsFor`), `:386` and `:396` (the hub calls it and spreads its four entries, in the same key order as before). The four pages render their panels under the default target. The generic signer's kind-0 refusal is unchanged (`src/api/strfry/commands/publishEvent.js:50-51`; nothing under `src/api/strfry/` is in the diff) | H1–H4, T3, A3, U2, U9, U12, U13; the hub suites; one-writer G1–G5 |

**Mutants.** Each was applied to the code, run against the named suites through `run()`, and reverted with `git checkout -- <file>`. Every revert was checked byte-for-byte.

| # | Mutant | Result |
|---|---|---|
| M1 | bind the routes to `getOwnAssistantKeys(pk)` | killed: K1–K4, K6–K8, R1–R5 |
| M2 | drop `requireOwnerOnly` from `/api/sba/self-map` | killed: A4, A5 |
| M3 | `POST /api/sba/self-map` at `OWNER_ACTION` | killed: A1, A2, A5, self-map-check S6 |
| M4 | status keeps the query's `customerPubkey` | killed: K6, R5 |
| M5 | show the tab to admins (`ownerSession = isOwner`) | killed: U15, U16 |
| M6 | offer the ask on the SBA target | killed: U7 |
| M7a/b/c | default target's `publishProfile` / `selfMap` / `status` aimed at `/api/sba/` | killed: U2, plus W5, W6, D3 (a), and R1, D3 (c) |
| M8 | caller's `deps` applied over the bound lookup | **survived** (non-blocking 2) |
| M9 | attention takes the SBA's pubkey from `req.query.assistantPubkey` | killed: T1 |
| M10 | the guard swapped for `requireOwnerOrAdmin` | killed: A4 |
| M11 | the Duty Menu panel calls the helper with no endpoint | killed: U10 |
| M12 | the SBA page's `selfMap` aimed at `/api/assistant/self-map` | killed: U4, U7, self-map-publish S3 |
| M13 | the provider ignores `endpoint` | killed: U12, attention D1 |
| M14 | Settings renders `<SbaSettings />` for `isOwner` | killed: U16 |
| M15 | `identityActionsFor` drops the profile fallback | killed: T3, profile-check A2 |
| M16 | attention takes the viewer from `req.query.viewer` | **survived** (non-blocking 3) |
| M17 | the SBA page passes `canCreateAssistant` | killed: U7 |
| M18 | `GET /api/sba/status` at `PUBLIC_READ` | killed: A1, A2, A5 |

**The re-aimed sentinels (5bb33ee55).** I read all eleven. None drops what it guarded:
- Each allow-list now admits exactly the new homes: `src/api/sba/index.js`, `AssistantTargetContext.jsx` and `SbaSettings.jsx`.
- Each re-aim adds a narrowing check of its own. For example, the SBA module may name a module only through its `create…Handler` factory and never the inner flow (relay-list S3, duty-menu-publish S2, self-map-publish S3). W5 pins one home for each endpoint string.
- V6's skip of a missing reader is covered by V1, which fails when one is missing.
- W5's poster check is a little looser than before (non-blocking 4).

## ADR adherence

- [x] Files changed match the implementation notes. Decision by decision:
  - **1, the routes** (`src/api/sba/index.js`, `src/api/index.js:642-647`, `routeAccess.js:373-378`, openapi): followed. The lookup is bound on top of `deps` (`sba/index.js:35`). Status rebuilds `req.query` with the session's pubkey (`:57`), and Express 4.21.2 keeps `req.query` assignable.
  - **2, the SBA's read**: followed. The attention handler reads the SBA's pubkey through `getOwnerAssistantPubkey` (`:44`) and no private key. It answers the four entries from `identityActionsFor`, and the hub calls the same function.
  - **3, panels and a target**: followed. Each panel is a named export of its page's file. The helpers default to today's strings. The provider without props behaves as before, and its effect's added `endpoint` dependency is constant there.
  - **4, the tab**: followed. It is `/tapestry/settings/sba` and listed for the owner only. An admin who opens it sees a line, and the SBA page is not mounted.
  - **5, the one writer amended**: followed. Both mounts run `createPublishProfileHandler` with the same whose and what checks (K5). The generic signer still refuses kind 0 for everyone.
  - **6, the AC-5 correction**: followed. There is one switch, and "should say" is computed.
- [x] Layering is respected. The SBA's attention handler lives in the SBA module, so `attention.js` gains no key read and its S2 sentinel still holds.
- [x] No new dependencies.
- [x] Deviations: the six recorded ones match the diff. I found none unrecorded.

## Concept-graph integrity

- [x] No concept, schema, firmware or wire-format change, so there are no handles to check and no firmware reinstall.
- [x] Not applicable: no concept lookups.

## Things tests can't catch

- [x] No secrets committed. No 64-hex literal or TA pubkey was added under `src/` or `ui/`. The SBA's pubkey is read at runtime: `useConfig().taPubkey` in the UI and `getOwnerAssistantPubkey()` on the server.
- [x] No debug logging added, no `TODO`, no commented-out code.
- [x] Error paths:
  - Attention answers 500 with a fixed message and logs only `err.message`.
  - Status, publish-profile, relay-list, Duty Menu and self-Map keep their twins' error paths.
  - The status answer carries `assistantPubkey` and `assistantNpub`, never `privkey` or `nsec`. The real-Express probe below checked this.
- [x] **Concurrency.** Two self-Map presses before the ask, one on each mount, share one lock:
  - `locks` is module-level (`selfMapPublish.js:130`).
  - Both mounts resolve the same module file, so there is one copy.
  - `setSelfMapFor` calls the module's own `withAssistantLock` (`:313`), keyed by the lowercased SBA pubkey.
- [x] **Security, probed over real HTTP.** The scratch probe:
  - **Setup.** It loads the real `register(app)` behind the real `authMiddleware`, using `sbaRouteChain.js`'s containment. Each `/api/sba/` route's last handler is replaced with a sentinel, so nothing signs.
  - **Requests.** 440 real loopback requests: each route, plain, in capitals, with a trailing slash, with a query, as `HEAD`, and as `//api/…` and `/api/sba//…`. Callers:
    - the owner, an admin, a customer and a visitor, all proxied;
    - a spoofed `X-Forwarded-For: 127.0.0.1`, and an `X-Real-IP` alone;
    - direct-local with no session, with an admin's session and with a customer's;
    - an unauthenticated session that names the owner.
  - **Result: only the owner's session reached a handler** (32 requests). Every other caller was refused 401 or 403, or got a 404 on the malformed paths. No refused request read a key.
  - **The real status handler under real Express** got `customerPubkey` as a customer's key, duplicated, as `customerPubkey[]`, and absent. It always answered about the SBA, read only `getOwnerAssistantKeys`, and kept `defaults=0`.
  - **An admin is refused 403**, as the generic signer refuses one (`publishEvent.js:61-62`). The SBA routes are stricter than the generic signer: they also refuse a direct-local caller with no owner session.
- [x] **Readers.** Inside the page, every link is either the target's path or the owner's own Treasure Map editor (`MANAGE_TREASURE_MAP_PATH`), which is the right place.
  - The checklist's editor link was `ACTION.editLink.to` and is now `target.paths.editProfile`. Both are `MY_ASSISTANT_PATH`.
  - The Treasure Map's Duty Menu path was `DUTY_MENU.path` and is now `${ASSISTANT_MANAGEMENT_PATH}/duty-menu`, the same string.
  - The four pages keep their sign-in and no-assistant lines.

## House rules check

- [x] Concept Graph API authority: not engaged; no concepts.
- [x] No new lint, typecheck or build tooling.
- [x] Per-deployment TA pubkey: no literal, and it is read at runtime on both sides (U3).
- [x] ADR 0015's `LEGACY_*` constants are untouched.

## Product-guide adherence

- [x] Not applicable. No product-team PRD backs this story, and its words are G5.9.e's (story § Out of scope).

## Findings

### Blocking

None.

### Non-blocking

1. **`src/middleware/routeAccess.js:13`: the comment now says the opposite of the code.** It used to read "(none today: admins equal the owner, ADR 0005 Decision 4)", meaning no route used `owner-only` because admins equal the owner on `owner` routes. The edit dropped "none today:" and kept the rest, so the line now reads as if an `owner-only` route treats admins as the owner. `auth.js:393-398` refuses them 403. Optional: say "the owner, and direct-local callers; never an admin". Also, `AssistantProfileEditor.jsx:88` still documents `customerPubkey` as "whose own assistant this edits", which is untrue on the SBA's page.
2. **Mutant M8 survives.** No test passes `getAssistantKeys` in `deps`, so nothing pins the ADR's "applied on top of deps" order (`src/api/sba/index.js:35`). The ready handlers pass no deps, so nothing is exposed today. Optional: a K-test that calls `createSbaHandlers({ getAssistantKeys: async () => OWN_KEY })` and asserts that the SBA still signs.
3. **Mutant M16 survives.** T1's hostile query (`test/owner-assistant-sba-routes.test.js:344`) names `assistantPubkey` and `customerPubkey` but not `viewer`. The handler reads nothing from the query today (`src/api/sba/index.js:39-47`, read). Optional: add `viewer: CUST` to T1's query and check that the Duty Menu and self-Map checks still got the owner.
4. **W5's poster check is looser** (`test/one-writer-assistant-profile.test.js:660`). It now finds a poster by `fetch(…publishProfile…)`. A file that copies `useAssistantTarget().api.publishProfile` into a variable with another name before fetching would pass it. Before the re-aim, posting needed the literal string. The one-home checks at `:662-667` still pin both endpoint strings, so this is a small gap that comes with moving the string into a context. Optional: also flag any file outside the two posters that reads `.publishProfile` from a target.
5. **The hub's answer goes stale in the browser after an SBA-page publish, before the ask.**
   - The SBA page's panels refresh only the inner provider (`SbaSettings.jsx:56`; for example `DutyMenu.jsx:122` and `OutboxRelays.jsx:132`).
   - Before the ask, the SBA is also the person's own assistant. Yet the app-level answer behind the Assistant Alert and the My Assistant pages keeps what it last heard until a reload or another refresh trigger. No page asks again on mount.
   - The server's state agrees, so AC-7 holds on reload.
   - Optional: when the target's pubkey equals the person's own, refresh the outer provider too. Or accept it until G5.9.c makes the two differ.
6. **Browser check.** Once this is on staging:
   - `tests/brainstorm/assistant-self-map.spec.js` and `assistant-attention.spec.js` regress the four pages under the default target.
   - A look at `/tapestry/settings/sba` as the owner and as an admin closes the test plan's open browser item.

### Harness friction

None new. Playwright targeting the local stack, which serves the main checkout, is already recorded.

## Verdict

**PASS**

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Per the brief, the session applies this bookkeeping and commits; the Reviewer leaves the story's Status alone.
- [x] Completion detection performed. The result is in the hand-off to the session, not in this file.
