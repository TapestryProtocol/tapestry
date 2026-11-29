# Test Plan: Story 4 — Give the SBA's own events an owner-only page in Settings

**Story:** `engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md`
**ADR:** `engineering-team/decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md`
**Date:** 2026-11-29
**Branch / base:** `G5.9.d-sba-own-events-page` at `895308a80`

Three new suites, one new child helper, and eleven sentinels re-aimed in place. Everything is stack-free: there are no live-tier tests, so none were skipped for want of the stack.

| Suite | What it covers | Level |
|---|---|---|
| `test/owner-assistant-sba-routes.test.js` | The six `/api/sba/` handlers through `createSbaHandlers(deps)`, before and after the ask. The ready handlers' real key binding. `identityActionsFor` and the hub. | unit, dependency-injected |
| `test/owner-assistant-sba-access.test.js` | The route table entries. The registered chain for five callers, run in a child (`test/helpers/sbaRouteChain.js`). The API document. | unit + child-process integration |
| `test/owner-assistant-sba-settings.test.js` | The assistant target, the SBA's Settings page, the editor, the four pages' panels, the provider, the three helpers, Settings and the router. | source (TypeScript AST) + ESM unit |

## Coverage map

| Criterion | Test name (abridged) | Test file | Level |
|---|---|---|---|
| AC-1 found in Settings, beside Assistant Duties | U14 `TABS gains { key: 'sba', path: 'sba', ownerOnly: true } right after Assistant Duties…` | sba-settings | source |
| AC-1 | U17 `the router gives Settings an 'sba' child before its "*" child, and no 'assistant' child` | sba-settings | source |
| AC-1 names the SBA, shows its pubkey | U6 `the page names the Second Brain Assistant and shows its pubkey` | sba-settings | source |
| AC-1 (no TA pubkey literal) | U3 `no TA pubkey is typed into the new files… useConfig().taPubkey` | sba-settings | source |
| AC-2 profile, signed by the SBA | K1 `POST /api/sba/publish-profile signs the SBA's kind 0, before and after the ask…; its NIP-05 is the SBA's` | sba-routes | unit |
| AC-2 | K5 `keeps the one writer's whose check — a body naming anyone but the signed-in owner is refused 403` | sba-routes | unit |
| AC-2 the page shows the SBA's profile | K6 `GET /api/sba/status answers about the SBA for the session's pubkey — a customerPubkey in the query, or none, changes nothing` | sba-routes | unit |
| AC-2 | U4, U5 (the SBA's target and the five sections, checklist then editor); U8 (the editor reads the target) | sba-settings | source |
| AC-2 | re-aimed: one-writer W5, W6; checklist-page D3; setup-state R1; my-assistant-page W3 | (existing) | source |
| AC-3 relay list | K2 `POST /api/sba/outbox-relays/publish signs the SBA's relay list (kind 10002)` | sba-routes | unit |
| AC-3 | U10 (the panel passes `api.outboxRelays`); U13 (the helper posts to the endpoint given) | sba-settings | source / ESM |
| AC-4 Duty Menu | K3 `POST /api/sba/duty-menu/publish signs the SBA's Duty Menu (kind 39999) from the instance's offer, asked for the owner's session` | sba-routes | unit |
| AC-4 | U10; U13 | sba-settings | source / ESM |
| AC-5 self-Map, the owner's Map gives the SBA | K4 `POST /api/sba/self-map signs the SBA's self-Map (kind 10040): what the owner's Map gives the SBA, and the SBA's own remembered choice` | sba-routes | unit |
| AC-5 | U10; U11 (the Duty Menu link through `paths.dutyMenu`); U13 | sba-settings | source / ESM |
| AC-5 | re-aimed: self-map-check S6; self-map-page D6 | (existing) | source |
| AC-6 only the owner, before any key is read | A5 `an admin, a customer and a visitor are refused by the route table, and with the guard so is a direct-local caller — on every /api/sba/ route, whatever the request names; none reaches a handler and no key is read` | sba-access | child |
| AC-6 | A6 `the owner passes the route table and the guard on every /api/sba/ route and reaches its handler` (the positive the refusals are measured against) | sba-access | child |
| AC-6 | A1 `exactly six /api/sba/ entries, each owner-only…`; A2 `resolveRouteAccess answers owner-only… HEAD as GET, and in capitals`; A4 `registered once, behind adminApi.requireOwnerOnly, with the SBA module's ready handler last` | sba-access | unit / child |
| AC-6 | A7 guard: the harness's callers are what they say | sba-access | child |
| AC-6 nobody can sign as any key but the SBA | K1–K4, K6 (the body or query names the owner's own key and nothing changes); R1–R6 (the ready handlers reach `getOwnerAssistantKeys` only) | sba-routes | unit |
| AC-6 admins don't see it, and are told it is the owner's | U15 `the tab bar lists an ownerOnly tab only for classification 'owner'`; U16 `renders <SbaSettings /> only for the 'sba' tab and only for the owner; anyone else… sees a line saying it is the owner's` | sba-settings | source |
| AC-6 never the ask | U7 `the SBA's page never offers the ask… the editor offers "Get a Tapestry Assistant of my own" only for the person's own target` | sba-settings | source |
| AC-6 (the document) | O1 `openapi.yaml documents each /api/sba/ route under its method, answering 401 and 403, and none of them is on the known-gaps list` | sba-access | unit |
| AC-7 before and after the ask | K1–K4, K6 run in both worlds; K7 `before the ask an SBA route and its My Assistant twin sign with the same key; after it… they split` | sba-routes | unit |
| AC-8 the hub unchanged | H3 guard `the hub's answer keeps all six checks' entries…`; H4 `the hub's four identity entries are identityActionsFor's…`; H1, H2; T3 (the fallbacks equal the hub's) | sba-routes | unit |
| AC-8 the My Assistant pages unchanged | U9 `each of the four My Assistant pages still renders its panel, under the default target`; U2 (the default is today's); U12 (the provider without props asks today's endpoint); U13 (without an endpoint, today's string) | sba-settings | source / ESM |
| AC-8 their routes unchanged | A3 guard `the six My Assistant routes… keep today's entries` | sba-access | unit |
| AC-8 | re-aimed: attention D1; own-key-wiring V1, V6; relay-list S3; duty-menu-publish S2; self-map-publish S3 | (existing) | source |
| AC-8 the generic signer still refuses kind 0 | existing `test/one-writer-assistant-profile.test.js` G1–G5, unchanged | (existing) | unit |

**What fails now, by test:**

- **sba-routes.**
  - K1–K8, T1–T4 and R1–R6 fail on `src/api/sba/index.js does not exist yet`.
  - H1 and H4 fail on `attention.js must export identityActionsFor`.
  - H2 fails on `handleAssistantAttention must call identityActionsFor(…)`.
  - H3 is a guard and passes.
- **sba-access.**
  - A1 fails on "got []".
  - A2 fails because every route resolves to `owner`.
  - A4 and A6 fail because the routes are "registered 0 times".
  - A5 fails because "the route table… let the request through" for the admin (today's fail-closed `owner` admits admins), and the routes are not registered.
  - O1 fails on "no get under /api/sba/attention".
  - A3 and A7 are guards and pass.
- **sba-settings.**
  - Each of U1–U17 fails on its own missing piece: a file that doesn't exist yet, a missing export, a missing prop, the tab bar mapping over `TABS` itself, or a helper posting to today's endpoint when given another.
  - U13's half without an endpoint passes as a guard.

## Census of `test/` for the shapes the ADR moves or adds

The ADR adds these shapes or moves them out of their current homes:
- the `/api/sba/` routes;
- a second home for each `/api/assistant/` endpoint string: the target's default;
- a second host of the editor;
- the provider's props;
- an `owner-only` route-table entry for `POST /api/sba/self-map`;
- the four page bodies becoming panels.

Each hit below is either re-aimed now, to the ADR's shape, or unaffected, with the reason.

The census was checked mechanically. Two scratch copies of HEAD were exported (`git archive`): HEAD itself, and HEAD plus a probe carrying the ADR's literal shapes.
- **The probe's contents:**
  - `src/api/sba/index.js`, requiring the four modules;
  - the six `app.<method>('/api/sba/…', adminApi.requireOwnerOnly, …)` lines;
  - six table entries and six openapi entries;
  - `AssistantTargetContext.jsx` holding the five strings;
  - `SbaSettings.jsx` importing the editor and the panels;
  - the TABS entry and the router child;
  - the editor and the checklist reading the target;
  - the helpers taking an endpoint;
  - the provider taking `endpoint`;
  - the pages reading `target.hasAssistant`, and split into page and panel.
- **The result:**
  - The full gate on each copy differs in **exactly eleven suites**, `20261129T054339Z-26846-b84b` (HEAD) against `20261129T054935Z-2626-9928` (probe). Those eleven are re-aimed below.
  - Every suite that reads a page file was also run on the split probe.
  - All three new suites pass on a throwaway build of the probe. The scratch copies were never in the worktree.

| Shape | Hit (file: test) | Disposition |
|---|---|---|
| `/api/assistant/publish-profile` | `one-writer-assistant-profile`: **W5** (which UI files post it) | **Re-aimed.** The editor and the checklist post to their target's `publishProfile`. `/api/assistant/publish-profile` is named only by `ui/src/context/AssistantTargetContext.jsx` and `/api/sba/publish-profile` only by `ui/src/pages/settings/SbaSettings.jsx`. Nothing else under `ui/src` or `public/` names either. |
| | `one-writer-assistant-profile`: **W6** (the editor's publish) | **Re-aimed.** `publish()` posts to `….publishProfile` with `{ customerPubkey, content: form }`, and the target's default `publishProfile` is `'/api/assistant/publish-profile'`. It is no longer a pure guard; it fails until the editor reads the target. |
| | `one-writer-assistant-profile`: W1, W2, header (l.16) | Unaffected: they assert the Dashboard and the legacy pages post nothing. The ADR doesn't touch those files. |
| | `assistant-profile-checklist-page`: **D3** | **Re-aimed.** The fix reads `${…status}?customerPubkey=` and posts `fetch(….publishProfile, …)`, and the target's default holds today's two strings. |
| | `one-default-assistant-profile`: R1 (l.984–985) | Unaffected: the legacy pages, not touched. |
| `/api/assistant/status` | `assistant-setup-state`: **R1** (l.490) | **Re-aimed.** The editor reads its target's status with `?customerPubkey=`, and the target's default status is `/api/assistant/status`, the dashboard's. So for the person's own assistant they still share one answer. |
| | `assistant-setup-state`: S5 (l.419), D3 (l.443–447), H1 (l.503–519, live) | Unaffected: the server's status handler and the dashboard's hook don't change. H1 skips without a stack. |
| | `assistant-profile-checklist-page`: D3 (l.313–317) | Re-aimed (above). |
| | `assistant-publish-relays` L7 (l.323); `my-assistant-page` Q4 (l.473); `one-default-assistant-profile` W1 (l.906); `one-writer-assistant-profile` W3 (l.573); `recognizable-published-ta-profile` H1–H4 (live); `helpers/profileChecklistFixtures.js` l.263 (comment); `fixtures/admin-action-sweep/public-reads.json` l.14 | Unaffected. These are the server handler, the dashboard hook, the legacy pages and the live tier. The twin stays a public read. |
| `/api/assistant/outbox-relays/publish` | `assistant-relay-list-publish`: S1 (registered, documented, BIBLE) | Unaffected: the My Assistant route stays. |
| | `assistant-relay-list-publish`: S4 (the util POSTs `{ relays }` to the route) | Unaffected: the helper keeps today's string as its endpoint's default ("Their default is today's string", ADR decision 3). U13 adds the endpoint half. |
| | `assistant-relay-list-publish`: H1 (live); `helpers/outboxRelaysFixtures.js` l.42 `PUBLISH_ROUTE` | Unaffected: live tier only. |
| | `assistant-duty-menu-publish` S6 l.791 (compares entry shapes) | Unaffected: the twin's entry stays. |
| `relayListPublish` (module name) | `assistant-relay-list-publish`: **S3** ("only src/api/index.js may name relayListPublish") | **Re-aimed.** `src/api/sba/index.js` may name it too, only through `createPublishRelayListHandler` and never `publishAssistantRelayListFor`. The rest is unchanged: nothing at Assistant creation, and the generic signer is untouched. It passes now and after. |
| `/api/assistant/duty-menu/publish`, `dutyMenuPublish` | `assistant-duty-menu-publish`: **S2** (src and UI walks) | **Re-aimed.** The src walk allows `src/api/sba/index.js`, through `createPublishDutyMenuHandler` only. The UI walk allows the helper, `AssistantTargetContext.jsx` and `SbaSettings.jsx`. It passes now and after. |
| | `assistant-duty-menu-publish`: S1, S3, S4, S6 | Unaffected: twin registration, openapi, BIBLE and table entry, all kept (A3 also pins the entry). |
| | `assistant-duty-menu-page`: P8 (`publishAssistantDutyMenu()` posts to the route); `helpers/dutyMenuFixtures.js` l.111 | Unaffected: the default argument. |
| `/api/assistant/self-map`, `selfMapPublish` | `assistant-self-map-publish`: **S3** (src and UI walks) | **Re-aimed.** The src walk allows `src/api/sba/index.js`, through `createSelfMapHandler` only, never `applySelfMap` or `setSelfMapFor`. The UI walk allows `AssistantTargetContext.jsx`. It passes now and after. |
| | `assistant-self-map-check`: **S6** ("the only self-Map route in routeAccess.js is POST /api/assistant/self-map") | **Re-aimed.** The self-Map routes are the twin, `allow('signed-in', …)`, and `POST /api/sba/self-map`, an owner-only action. It fails now. |
| | `assistant-self-map-publish`: S1, S2, S4, S5, and l.1519/1529/1704 | Unaffected: the twin's registration and entry, the choice file's one writer (the SBA route runs the same module), and the docs. |
| | `assistant-self-map-page`: H1, H2 (`setAssistantSelfMap(on)` to the route); `helpers/selfMapFixtures.js` l.160–162 | Unaffected: the default argument. |
| `/api/assistant/attention` | `assistant-attention`: **D1** (`fetch('/api/assistant/attention')` literal) | **Re-aimed.** The provider calls `fetch(endpoint)` alone, with `'/api/assistant/attention'` asked when no endpoint is given. It fails now. |
| | `assistant-attention`: S1 (registered, documented), S2 (attention.js reads no key and no `req.query`), S3, D2 (App.jsx mounts the provider prop-less around the router), H1 (live) | Unaffected. `identityActionsFor` reads no key, and the SBA's attention handler lives in `src/api/sba/index.js` (Seams). The app-level mount stays prop-less. |
| | The hub suites: `assistant-outbox-check`, `assistant-profile-check`, `assistant-duty-menu-check` (S3 needs `Promise.allSettled`, `checkDutyMenu`, `DUTY_MENU = 'duty-menu'`), `assistant-self-map-check` (S5), `assistant-shared-categories`, `assistant-trusted-content`, `assistant-coming-soon` D5, `assistant-duty-cards` l.269 | Unaffected. They are AC-8's guard and must keep passing. The factoring keeps the constants, the dependencies and `allSettled`. |
| `AssistantAttentionProvider` / `useAssistantAttention` | `assistant-trusted-content` D1 (the listener re-asks on the viewer's 10040); `treasure-map-needs-attention` S4 (the provider's one 10040) | Unaffected: the listener's rule stays about the viewer. |
| | The page suites' `useAssistantAttention(` checks (`outbox-relays-page` D1, `duty-menu-page` D2/D4, `self-map-page` D2/D4, `checklist-page` D2, `identification-tags-page`) | Unaffected: the panels stay in their page files (Seams) and still call it. |
| The four page files | `assistant-outbox-relays-page` D1–D5; `assistant-duty-menu-page` D1–D7; `assistant-self-map-page` D1–D5, D7–D14; `assistant-profile-checklist-page` D1, D2, D4 | Unaffected, run on the split probe. Each panel is a named export of its page's own file, so the file-level checks still see the body. `checklist-page` D2's editor-link check still matches `ACTION.editLink`, whose text the link keeps. |
| | `assistant-self-map-page`: **D6** (the Duty Menu link through `'duty-menu'` or `${ASSISTANT_MANAGEMENT_PATH}/duty-menu`) | **Re-aimed.** It also accepts the target's `paths.dutyMenu`, provided the target's default takes it from the action entry or that constant. It still bans a typed-out path. It passes now and after. |
| | `owner-assistant-own-key-wiring`: **V1** (each personal reader reads `ownAssistantPubkey`) | **Re-aimed.** `context/AssistantTargetContext.jsx` joins the personal readers, and the four pages may read the target (`useAssistantTarget(`) instead. It fails now, because the target doesn't exist. |
| | `owner-assistant-own-key-wiring`: **V6** (every `user.assistantPubkey` read is the fallback) | **Re-aimed.** It now also covers the target, and skips a reader that doesn't exist yet (V1 names it). It passes now. |
| | `appearance-setting-working` (WORKING_FILES), `appearance-setting-light` T3 | Unaffected: same files. Each suite names any new class, inline style or `--bsp-` token the split adds. T1 fails in both scratch copies for want of the git base commit. In the worktree it is unchanged. |
| | `assistant-stamped-avatar-for-everyone` (the editor's and the checklist's avatar flow) | Unaffected. |
| `AssistantProfileEditor.jsx` | `my-assistant-page`: **W3** ("only the My Assistant page imports AssistantProfileEditor; neither Settings area does") | **Re-aimed.** The editor is one component with exactly two hosts, the My Assistant page and `ui/src/pages/settings/SbaSettings.jsx`. No other Settings area imports it. It fails now. |
| | `my-assistant-page` W8–W11, W13, W14; `one-default-assistant-profile` R2; `owner-assistant-own-key-wiring` V4 (`ownAssistantAsked`, `/api/assistant/provision-key`); `assistant-management-page` l.394 | Unaffected: same component and guards, and the ask still posts provision-key. U7 adds the own-target guard. |
| Publish helpers in `ui/src/utils/` | `assistant-relay-list-publish` S4; `assistant-duty-menu-page` P8, D4, D6; `assistant-self-map-page` H1, H2, D4 | Unaffected: each keeps today's string as its endpoint's default, and the pages still call each helper. |
| `ui/src/pages/settings/Index.jsx`, `TABS` | `assistant-duties-settings` T4 (Assistant Duties right after the `assistant` entry) | Unaffected: the `sba` entry goes right after Assistant Duties (U14), not between. |
| | `my-assistant-page` W5 (the `assistant` tab keeps `to: MY_ASSISTANT_PATH`, no path; `switchTab` follows `.to`); `setup-open-sign-up` l.803 (Accounts tab); `capture-a-goal-and-see-it` l.384 (message) | Unaffected. |
| `ui/src/App.jsx` | `my-assistant-page` l.545 (no Settings `assistant` child); `assistant-duties-settings` T5 | Unaffected. U17 adds the `sba` child and repeats the "no assistant child" rule. |
| Route table (`src/middleware/routeAccess.js`) | `admin-action-sweep` AC6a, T2, T3, T4 | Unaffected. Once the routes and the entries land together, every route has an entry and every entry a route. `owner-only` needs no `why`. |
| | `admin-action-sweep-access` (derives the owner and owner-only routes from the table) | Unaffected. It will also probe the six for a stranger (403) and a visitor (401). |
| | `assistant-duty-menu-publish` S6; `assistant-self-map-publish` S2 | Unaffected: the twins' entries. A3 pins all six twins. |
| openapi | `openapi-coverage` C2, C4, C6 | Unaffected. `GAP_CEILING` is 196 and the list holds 196, so the six must be documented, not listed as gaps. O1 pins that now. |
| | `test/fixtures/openapi-known-gaps.json` | Unaffected: no line added (O1 checks). |
| | `openapi-document` (the normalize routes only) | Unaffected. |

## Seams the Implementer builds to

The ADR leaves these names open. The tests are written against them.

**Server**

1. **`src/api/sba/index.js`.**
   - **The factory.** It exports `createSbaHandlers(deps = {})`, which answers `{ attention, status, publishProfile, outboxRelays, dutyMenu, selfMap }`, each a `(req, res)` handler.
     - `deps` is merged into each factory's deps.
     - The key lookup is the ADR's binding, `getAssistantKeys: async () => require('../../utils/assistantKeys').getOwnerAssistantKeys()`. It ignores its argument and is applied on top of `deps`.
     - Tests never pass `getAssistantKeys`. They stand in for `src/utils/assistantKeys.js` through `require.cache` and pass only side effects as deps.
   - **The ready handlers.** It also exports the six ready handlers, `createSbaHandlers()`'s: `handleSbaAttention`, `handleSbaStatus`, `handleSbaPublishProfile`, `handleSbaPublishRelayList`, `handleSbaPublishDutyMenu`, `handleSbaSelfMap`.
   - **attention.**
     - It reads the SBA's pubkey from `getOwnerAssistantPubkey()`, never a private key.
     - It answers `{ success: true, signedIn: true, hasAssistant: true, assistantPubkey, actions }`, where `actions = await identityActionsFor({ viewer: <session pubkey>, assistantPubkey: <SBA> }, d)`.
     - With no SBA pubkey it answers `{ success: true, signedIn: true, hasAssistant: false, actions: {} }` and runs no check, as the hub answers a viewer with no assistant.
     - It reads nothing from the query.
   - **status.** It sets `req.query.customerPubkey` to the session's pubkey, whatever the request said, then runs `createAssistantStatusHandler`'s handler.
2. **`src/api/assistant/attention.js`.**
   - It exports `identityActionsFor({ viewer, assistantPubkey }, d)`.
   - It resolves to `{ [PROFILE], [OUTBOX_RELAYS], [DUTY_MENU], [TREASURE_MAP] }`. Each entry is the check's answer, or the hub's own check-failed entry when that check throws.
   - It calls `d.checkProfile({ assistantPubkey }, d)`, `d.checkOutboxRelays({ assistantPubkey }, d)`, `d.checkDutyMenu({ viewer, assistantPubkey }, d)` and `d.checkSelfMap({ viewer, assistantPubkey }, d)`, side by side.
   - `handleAssistantAttention` calls it for those four entries.
   - `attention.js` gains no key read. Its S2 sentinel bans one, which is why the SBA's handler lives in the SBA module.
3. **`src/api/index.js`.** Each route is registered as `app.<method>('/api/sba/…', adminApi.requireOwnerOnly, sbaApi.<ready handler>)`. A4 checks the guard first and the ready handler last, both by identity.
4. **`src/middleware/routeAccess.js`.**
   - The six entries are `{ access: 'owner-only', kind: 'read' }` for `GET /api/sba/attention` and `GET /api/sba/status`.
   - They are `{ access: 'owner-only', kind: 'action' }` for the four POSTs.
   - There are no other `/api/sba/` entries.
5. **`src/api/openapi.yaml`.** The six operations are documented, each answering `401` and `403`.

**UI**

6. **`ui/src/context/AssistantTargetContext.jsx`.**
   - **Exports.** It exports `AssistantTargetProvider({ value, children })` and `useAssistantTarget()`.
   - **The default,** with no provider, is an object literal:
     - `which: 'own'`;
     - `api` holds `{ status, publishProfile, outboxRelays, dutyMenu, selfMap }` as today's five string literals, directly or through a const;
     - `assistantPubkey` is `user.ownAssistantPubkey || user.assistantPubkey`;
     - `hasAssistant`;
     - `paths` holds `{ dutyMenu, editProfile }`, taken from the path constants (the Duty Menu's `ASSISTANT_ACTIONS` entry or `${ASSISTANT_MANAGEMENT_PATH}/duty-menu`, and `MY_ASSISTANT_PATH`), never typed out.
   - **The one home of `/api/assistant/publish-profile` in `ui/src`.** This file is it.
7. **The panels.** Each is a named export of its page's own file:
   - `OutboxRelaysPanel` in `OutboxRelays.jsx`;
   - `DutyMenuPanel` in `DutyMenu.jsx`;
   - `TreasureMapPanel` in `AssistantTreasureMap.jsx`;
   - `ProfileChecklistPanel` in `ProfileChecklist.jsx`.

   Each calls `useAssistantTarget()`. The page's default export keeps its route and top bar and renders its panel once. No page mounts an `AssistantTargetProvider`.
8. **The panels' calls.**
   - `publishAssistantRelayList(draft, api.outboxRelays)`;
   - `publishAssistantDutyMenu(api.dutyMenu)`;
   - `setAssistantSelfMap(on, api.selfMap)`;
   - the checklist's fixes: ``fetch(`${api.status}?customerPubkey=${…}`)`` and `fetch(api.publishProfile, …)`;
   - the Treasure Map panel's Duty Menu link is `paths.dutyMenu`, and the checklist's editor link is `paths.editProfile`.
9. **The helpers.**
   - `publishAssistantRelayList(relays, endpoint = '/api/assistant/outbox-relays/publish')`;
   - `publishAssistantDutyMenu(endpoint = '/api/assistant/duty-menu/publish')`;
   - `setAssistantSelfMap(on, endpoint = '/api/assistant/self-map')`.

   They stay plain ESM, importing no `.jsx`, so Node can load them.
10. **The editor.**
    - It calls `useAssistantTarget()`.
    - Its status read is ``fetch(`${api.status}?customerPubkey=${customerPubkey}`)``.
    - Its publish is `fetch(api.publishProfile, …)` with `{ customerPubkey, content: form }`.
    - Neither of today's two endpoint strings stays in it.
    - "Get a Tapestry Assistant of my own" is rendered only under `target.which === 'own'`, or a const assigned from that.
11. **The provider.**
    - The signature is `AssistantAttentionProvider({ children, endpoint = '/api/assistant/attention', assistantPubkey })`, or `fetch(endpoint || '/api/assistant/attention')`.
    - It calls `fetch` with the endpoint alone.
    - The assistant it asks about is the prop, else `user.ownAssistantPubkey || user.assistantPubkey`.
12. **`ui/src/pages/settings/SbaSettings.jsx`.** Its default export:
    - reads `const { taPubkey } = useConfig()`;
    - mounts one `<AssistantAttentionProvider endpoint="/api/sba/attention" assistantPubkey={taPubkey}>`;
    - mounts one `<AssistantTargetProvider value={…}>`. The value is `{ which: 'sba', api: <the five /api/sba/ strings>, assistantPubkey: taPubkey, hasAssistant, paths: { dutyMenu, editProfile } }`, with the paths pointing at its own sections, not `/assistant…`;
    - renders, in order and inside both providers (directly or through one helper component): `<ProfileChecklistPanel />`, `<AssistantProfileEditor customerPubkey={user.pubkey} />` with no `canCreateAssistant`, `<OutboxRelaysPanel />`, `<DutyMenuPanel />` and `<TreasureMapPanel />`, each panel imported from its page;
    - names "Second Brain Assistant" and renders `taPubkey`, or something computed from it;
    - names no `/api/assistant/` route;
    - is the one home of `/api/sba/publish-profile` in `ui/src`.
13. **`ui/src/pages/settings/Index.jsx`.**
    - `TABS` gains `{ key: 'sba', path: 'sba', label: '… Second Brain Assistant', ownerOnly: true }`, right after `assistant-duties`.
    - The tab bar maps over a list that leaves out `ownerOnly` tabs unless `user.classification === 'owner'`, not `isOwner`, which admits admins.
    - It has `import SbaSettings from './SbaSettings'`.
    - `<SbaSettings />` is rendered only when `activeTab === 'sba'` and `user.classification === 'owner'`.
    - For the `sba` tab, anyone else sees a line naming the owner.
    - `Index.jsx` names no `/api/sba/` route.
14. **`ui/src/App.jsx`.** A Settings child `{ path: 'sba', handle: { crumb: … } }` goes before `'*'`.

## Edge cases

- [x] **A request that names another key.** The body or query names the owner's own key, someone else's pubkey or `which: 'own'`, and the key doesn't change. Covered by K1–K4, K6 and T1, and by A5 for access.
- [x] **The status query's `customerPubkey`** names a customer, the owner's own key, nothing at all, or arrives as an array. In each case the answer is about the SBA (K6).
- [x] **The profile body names someone else.** It is refused 403 `not-your-assistant` before any key is read (K5).
- [x] **No SBA key on the instance.**
  - Each route refuses as its twin does with no key (K8).
  - The ready handlers stop at the bound lookup (R1–R5).
  - Attention answers `hasAssistant: false` and runs no check (T4, R6).
- [x] **A check throws.** The fallback equals the hub's own for the same throw (T3, H4).
- [x] **Every caller.**
  - The owner, an admin, a customer, a visitor and a direct-local caller are each tested.
  - The proxied callers carry `X-Forwarded-For` over loopback, as nginx traffic does.
  - HEAD as GET and capitalised paths are covered (A2, A5–A7).
- [x] **Before and after the ask,** including the twin splitting from the SBA route (K7).
- [x] **The admin opening `/tapestry/settings/sba` by address.** They see a line, `SbaSettings` is not mounted, so nothing is fetched, and the Settings page names no `/api/sba/` route (U16).
- [x] **Mutants caught on the throwaway build:**
  - binding to `getOwnAssistantKeys(pk)` (K1–K4, K6–K8, R1–R5);
  - the status route keeping the query's `customerPubkey` (K6, K8, R5);
  - registering behind `requireOwnerOrAdmin` (A4);
  - table entries at `owner` (A1, A2, A5);
  - the Settings body gated on `isOwner` (U16).
- [ ] **Not tested: two presses at once on the SBA route and its twin before the ask.** They share `selfMapPublish.js`'s per-assistant lock by construction, the same module keyed by the same pubkey. A Reviewer may check that the SBA module loads no second copy of `selfMapPublish.js`.
- [ ] **Not tested: the words.** That covers the label's final wording, the owner's-only line and the SBA's default profile, all G5.9.e's. The tests ask only that the label and the page name the Second Brain Assistant, and that the line names the owner.
- [ ] **Not tested here: a browser rendering the tab.** CI runs no browser. A Playwright check could follow once the UI exists.

## Test infrastructure

- **Framework.** The Node runner: `test/registry.js` gains the three suites, and the gate runs each in its own process.
- **The child helper.** `test/helpers/sbaRouteChain.js` is new. It runs as a child process, as `routeWalk.js` and `accessHarness.js` do, with the same containment:
  - the container prefix is mapped to the checkout;
  - writes to the strfry router files are swallowed;
  - `initRouter` is stubbed;
  - the customer store is stubbed;
  - every `assistantKeys` lookup is counted.

  It runs the real `authMiddleware`, then each registered route's stack up to its last handler. It never calls the last handler, so no route's side effects run.
- **Concept Graph API.** Not used: the story touches no concept. No suite needed the stack, so none was skipped.
- **Firmware state.** None required.
- **Fixtures.** Real nostr keypairs, generated per run. A temp conf and settings file are given to the child through its own `env`. In-process suites set `BRAINSTORM_CONF_PATH` only inside a test, and put back `require.cache`, `process.env` and `globalThis.fetch`.

## How to run

```
node test/owner-assistant-sba-routes.test.js
node test/owner-assistant-sba-access.test.js
node test/owner-assistant-sba-settings.test.js
GATE_LABEL=owner-assistant-4-tests npm test   # then: npm run gate:status
```

The re-aimed suites have no standalone entry. Run them through the gate, or with `node -e "require('./test/<file>').run()"`.

## Verification

Run on 2026-11-29 at `895308a80`, with the working tree holding only these test changes.

**New suites, each run on its own:**

```
owner-assistant-sba-routes:   1 passed, 21 failed   (H3 guard passes)
owner-assistant-sba-access:   2 passed,  6 failed   (A3, A7 guards pass)
owner-assistant-sba-settings: 0 passed, 17 failed
```

Sample failure lines:

```
✗ K1: POST /api/sba/publish-profile signs the SBA's kind 0, before and after the ask, …
    src/api/sba/index.js does not exist yet (ADR owner-assistant/0004 decision 1: owner-only routes under /api/sba/, built from My Assistant's factories)
✗ H1: attention.js exports identityActionsFor({ viewer, assistantPubkey }, d), …
    src/api/assistant/attention.js must export identityActionsFor({ viewer, assistantPubkey }, d) (ADR owner-assistant/0004 decision 2)
✗ A5: an admin, a customer and a visitor are refused by the route table, …
    30 problem(s): admin GET /api/sba/attention: the route table must refuse 403; it let the request through; GET /api/sba/attention is not registered, so the guard can't refuse the admin; …
✗ U13: the three publish helpers post to the endpoint they are given, …
    publishAssistantRelayList(…, '/api/sba/outbox-relays/publish'): one POST to /api/sba/outbox-relays/publish, got ["/api/assistant/outbox-relays/publish"]; …
✗ U15: the tab bar lists an ownerOnly tab only for classification 'owner' — …
    the tab bar maps over TABS itself, so every tab is listed for everyone
```

**Re-aimed suites, through `run()`:**

| Suite | Counts | Result |
|---|---|---|
| `one-writer-assistant-profile` | 15 passed, 2 failed | W5, W6 fail: "expected only [editor, checklist] to post a profile, to their target's publishProfile — got []" |
| `assistant-profile-checklist-page` | 13 passed, 1 failed | D3 fails |
| `assistant-self-map-page` | 31 passed, 0 failed | D6 passes now and after |
| `assistant-attention` | 37 passed, 1 failed, 1 skipped | D1 fails: "no fetch(endpoint) with no parameters" |
| `owner-assistant-own-key-wiring` | 15 passed, 1 failed | V1 fails: "these personal readers don't exist yet: [context/AssistantTargetContext.jsx]" |
| `assistant-relay-list-publish` | 32 passed, 0 failed, 1 skipped | S3 passes now and after |
| `assistant-duty-menu-publish` | 36 passed, 0 failed | S2 passes now and after |
| `assistant-self-map-publish` | 92 passed, 0 failed | S3 passes now and after |
| `assistant-self-map-check` | 93 passed, 1 failed | S6 fails: "the self-Map routes are [twin, POST /api/sba/self-map], got [twin]" |
| `my-assistant-page` | 30 passed, 1 failed | W3 fails |
| `assistant-setup-state` | 25 passed, 1 failed, 2 skipped | R1 fails |

On the scratch build, every one of these suites passes in full, as do the three new suites (22/0, 8/0, 17/0).

**Full gate:**

The run was `GATE_LABEL=owner-assistant-4-tests npm test`, and its verdict was read with `npm run gate:status -- --label owner-assistant-4-tests`:

```
20261129T060519Z-81595-9b86 [owner-assistant-4-tests] started 2026-11-29T06:05:19.927Z on 895308a8+dirty — FAIL, exit 1, 8762 passed, 107 failed, 659 skipped, 479/479 suites; failed: router-stream-limit-on-connect, assistant-setup-state, my-assistant-page, one-writer-assistant-profile, assistant-attention, assistant-profile-checklist-page, assistant-self-map-check, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, owner-assistant-own-key-wiring, owner-assistant-sba-routes, owner-assistant-sba-access, owner-assistant-sba-settings
```

Nineteen suites failed, every one of them expected:

- **Nine are environmental on this machine and not this story's.** They are `router-stream-limit-on-connect` and the eight `operations/export/*` suites, which lack micromark. The same nine failed in this worktree's earlier run `20261129T043306Z-89137-934c` on `928742986`, a clean tree.
- **Three are the new suites:** `owner-assistant-sba-routes` 1/21, `owner-assistant-sba-access` 2/6 and `owner-assistant-sba-settings` 0/17.
- **Seven are re-aimed sentinels that fail until the ADR is built:**
  - `one-writer-assistant-profile` (W5, W6);
  - `assistant-profile-checklist-page` (D3);
  - `assistant-attention` (D1);
  - `owner-assistant-own-key-wiring` (V1);
  - `assistant-self-map-check` (S6);
  - `my-assistant-page` (W3);
  - `assistant-setup-state` (R1).

The four allow-list re-aims pass: `assistant-self-map-page`, `assistant-relay-list-publish`, `assistant-duty-menu-publish` and `assistant-self-map-publish`.

In the run record, no suite has an `error`, no suite has `envChanged`, and `strayErrors` is empty.
