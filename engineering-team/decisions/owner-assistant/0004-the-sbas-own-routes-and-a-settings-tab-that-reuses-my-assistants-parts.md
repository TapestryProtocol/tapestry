# ADR 0004: The SBA gets owner-only routes of its own, built from My Assistant's handlers, and a Settings tab that reuses My Assistant's parts

**Status:** Accepted (by the owner, 2026-11-29, with the correction to the story's AC-5)
**Date:** 2026-11-29
**Story:** `engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md`

## Context

Story 4 (Loom G5.9.d) gives the owner a page in Settings where the SBA's own events are edited and published, as the My Assistant pages do for a person's own assistant. Code was read on `staging` at `6a5f36d71`. The story touches no concept, so the concept graph wasn't needed.

**How My Assistant's routes pick their key.** Each publish route is built by a factory that takes its key lookup as a dependency, `getAssistantKeys`. Since ADR 0003, that dependency defaults to `getOwnAssistantKeys` and is called with the session's pubkey:
- `createPublishRelayListHandler` (`src/api/assistant/relayListPublish.js:175`) and `publishAssistantRelayListFor` (`:112`);
- `createPublishDutyMenuHandler` (`dutyMenuPublish.js:184`) and `publishDutyMenuFor` (`:100`);
- `createSelfMapHandler` (`selfMapPublish.js:320`) and `setSelfMapFor` (`:307`);
- `createPublishProfileHandler` (`src/api/assistant/index.js:190`) and `createAssistantStatusHandler` (`:367`).

Each route then works out the assistant's pubkey from the private key it got (for example `relayListPublish.js:115-117`). So a factory given a lookup that always answers the SBA's key signs as the SBA, whatever the request says.

**What the session's pubkey is used for besides the key.** The pubkey reaches more than the lookup:
- **The Duty Menu.** It feeds the offer (`dutyMenu.js:91-105`), which is the instance's Assistant Duties list, the same for every viewer.
- **The self-Map.** Its "should say" comes from what the viewer's own Treasure Map gives the assistant, and what is live (`selfMap.js` header, `selfMapPublish.js:185-197`). With the owner as viewer and the SBA as assistant, the SBA's self-Map should claim what the owner's Map gives the SBA.
- **The self-Map's remembered choice is per assistant:** `writeSelfMapChoice(A, …)` (`selfMapPublish.js:217`).
- **The NIP-05 name** ends with the assistant pubkey's last six characters (`index.js:91-102`), so the owner's two assistants never share one.

**How My Assistant's pages read.**
- Outbox Relays, Duty Menu, Treasure Map and the profile checklist read one answer: `GET /api/assistant/attention`, through `AssistantAttentionProvider` and `useAssistantAttention()` (`ui/src/context/AssistantAttentionContext.jsx:33-96`).
- The hub builds its actions from four identity checks and two others (`attention.js:327-387`): `checkProfile`, `checkOutboxRelays`, `checkDutyMenu` and `checkSelfMap`, plus identification tags and Trusted Content.
- The profile editor reads `GET /api/assistant/status?customerPubkey=` (`AssistantProfileEditor.jsx:111`). It publishes through `POST /api/assistant/publish-profile` (`:242`).
- The pages' publish calls are fixed strings in `ui/src/utils/` (`publishAssistantRelayList.js:14`, `publishAssistantDutyMenu.js:13`, `setAssistantSelfMap.js:15`).
- **The picture routes don't depend on which assistant.** `GET /api/assistant/my-picture` and `POST /api/assistant/avatar` stamp the signed-in person's own picture and store a file named by its content (`avatar.js:1-30`). The SBA's profile can use them as they are.

**Who may call.**
- The route table (`src/middleware/routeAccess.js`) is total. Its `owner-only` access level exists but no route uses it, and the auth middleware enforces it: the owner's session only, an admin refused 403 (`src/middleware/auth.js:393-398`).
- `adminApi.requireOwnerOnly` (`src/api/admin/index.js:97-106`) is a route guard with the same rule, and it also refuses direct-local callers. The admin-removal route uses it.

**Settings.**
- `ui/src/pages/settings/Index.jsx` admits the owner and admins (`:41`). It renders one panel per tab from a `TABS` list (`:14-24`, `:195-227`).
- A child path named `assistant` would collide with the old `settings/assistant` redirect (`ui/src/App.jsx:570-575`).

**ADR assistant-profile/0005's one writer.** Its sub-decision 1 makes `POST /api/assistant/publish-profile` the one place an assistant's kind 0 is signed. That route serves "a signed-in session, for that session's own assistant". The generic signer refuses kind 0 for everyone. `test/one-writer-assistant-profile.test.js` W5 pins which UI files post to that route.

## Options considered

### Decision 1: how a route acts on the SBA

**1A: a switch on My Assistant's routes,** such as `which: 'sba'` in the body.
- Against: one route then signs with two keys, chosen by the request. Those routes are open to every signed-in person (the table's `signed-in`). So the switch's own owner check is the only thing between a customer's request and the SBA's key, in five places.

**1B: owner-only routes of their own under `/api/sba/`,** each built from My Assistant's own factory with the key lookup bound to the SBA.
- For: it is the same code and the same contracts, with only the key changed. The table marks the routes `owner-only`, and a route guard refuses admins and loopback as well. The bound lookup ignores the request, so nothing sent can choose another key.
- Against: there are six more routes to list and document.

**1C: the generic signer** (`POST /api/strfry/publish`, `signAs: 'assistant'`), which already signs as the SBA for the owner alone.
- Against: it refuses kind 0 (ADR assistant-profile/0005). The browser would have to build the relay list, Duty Menu and self-Map itself, which duplicates the server's builders and author checks and the self-Map's read-then-write lock. It also writes to strfry only, with no relay fan-out or per-relay report.

### Decision 2: how the page reads the SBA's state

**2A: an SBA answer of its own,** `GET /api/sba/attention`. It carries the four identity actions, computed by the hub's own checks for the owner as viewer and the SBA as assistant. The hub's code is factored so both answers call one function. The profile editor's read is `GET /api/sba/status`, which is the status handler with the SBA's key.

**2B: the SBA's actions inside the hub's answer** for the owner.
- Against: the hub is asked on every page load. It would add the SBA's relay reads to every owner's page load, and mix two assistants in one answer that the Assistant Alert counts.

### Decision 3: how the page reuses My Assistant's parts

**3A: panels and a target.**
- The four pages' bodies, and the profile editor, read their endpoints and whether there is an assistant from an assistant target, in a small context.
- The default target is the person's own, with today's endpoints.
- The Settings tab supplies the SBA's target and a second `AssistantAttentionProvider` pointed at `/api/sba/attention`. So `useAssistantAttention()` answers about the SBA inside the tab, and about the person's own assistant everywhere else.

**3B: copies of the four pages in Settings.** Against: two copies of each page to keep in step.

**3C: the existing pages, routed under Settings with a target parameter.** Against: each page brings its own top bar and links back to `/assistant`, which don't fit inside Settings' tabs.

## Decision

We chose **1B, 2A and 3A.**

1. **Owner-only routes under `/api/sba/`, built from My Assistant's factories.** A new module, `src/api/sba/index.js`, binds `getAssistantKeys` to `async () => getOwnerAssistantKeys()`:

   | Route | Built from | Kind |
   |---|---|---|
   | `GET /api/sba/attention` | the hub's identity checks (decision 2) | read |
   | `GET /api/sba/status` | `createAssistantStatusHandler`, with `customerPubkey` set to the session's pubkey | read |
   | `POST /api/sba/publish-profile` | `createPublishProfileHandler` | action |
   | `POST /api/sba/outbox-relays/publish` | `createPublishRelayListHandler` | action |
   | `POST /api/sba/duty-menu/publish` | `createPublishDutyMenuHandler` | action |
   | `POST /api/sba/self-map` | `createSelfMapHandler` | action |

   - **Who may call.** Each route is `owner-only` in the route table and registered behind `adminApi.requireOwnerOnly`. So an admin, a customer, a visitor and a direct-local caller are all refused before any handler runs.
   - **The viewer is the owner's session pubkey,** as in My Assistant. So the self-Map's "should say" is what the owner's Map gives the SBA, and the Duty Menu's offer is the instance's.
   - **The request can't choose the key.** The bound lookup ignores its argument. Every route signs as the SBA or refuses, as its My Assistant twin does when it has no key.
   - **Names.** The paths say `sba`, the assistant-terms word (ADR assistant-terms/0001). No existing identifier is renamed.
2. **The SBA's read.** `attention.js` gains `identityActionsFor({ viewer, assistantPubkey }, d)`.
   - It runs the four identity checks side by side and answers the four action entries, each falling back on failure exactly as the hub does today (`attention.js:376-379`).
   - The hub calls it, so its answer is unchanged.
   - `GET /api/sba/attention` answers `{ success: true, signedIn: true, hasAssistant: true, assistantPubkey: <SBA>, actions: { profile, 'outbox-relays', 'duty-menu', 'treasure-map' } }`, keyed by the hub's own constants. It has no identification-tags or Trusted Content entry: those are about a person's own assistant and the owner's work.
   - The SBA's pubkey comes from `getOwnerAssistantPubkey()`, which reads no private key.
3. **Panels and a target in the UI.**
   - **`ui/src/context/AssistantTargetContext.jsx`** holds `{ which: 'own' | 'sba', api: { status, publishProfile, outboxRelays, dutyMenu, selfMap }, assistantPubkey, hasAssistant, paths }`. Its default is the person's own: today's `/api/assistant/...` strings, `user.ownAssistantPubkey || user.assistantPubkey`, and today's page paths.
   - **Each page's body becomes a panel.** `OutboxRelays.jsx`, `DutyMenu.jsx`, `AssistantTreasureMap.jsx` and `ProfileChecklist.jsx` each keep their route and top bar, and render a panel that reads the target. `AssistantProfileEditor.jsx` reads the target for its status, its publish and whether to offer the ask; the ask is the person's own and never shown for the SBA.
   - **The `ui/src/utils/` publish helpers** take the endpoint from the target. Their default is today's string.
   - **`AssistantAttentionProvider` takes an optional `endpoint` and `assistantPubkey`.** Without them it behaves exactly as today. The tab mounts one with `/api/sba/attention` and the SBA's pubkey.
   - **Links that lead to another My Assistant page** come from the target's `paths`. In the tab they lead to the tab's own sections.
4. **The Settings tab.**
   - **Its place.** `TABS` gains `{ key: 'sba', path: 'sba', label: … }` beside Assistant Duties, at `/tapestry/settings/sba`; `App.jsx`'s Settings children gain the path. G5.9.e owns the label's words. Until then it names the Second Brain Assistant.
   - **Owner only.** It is listed only when `user.classification === 'owner'`. An admin who opens the address sees a line saying it is the owner's, and nothing is fetched.
   - **What it shows.** The SBA's name and pubkey, then four sections in My Assistant's order: the profile (the checklist panel, then the editor), the relay list, the Duty Menu and the self-Map.
5. **ADR assistant-profile/0005 is amended, not broken.** Its sub-decision 1's contract has two mounts of one handler:
   - `/api/assistant/publish-profile`, for the session's own assistant;
   - `/api/sba/publish-profile`, owner-only, for the SBA.

   Both run `createPublishProfileHandler`, with its whose check (`customerPubkey` is the session's), its what check, its finishing step and its fan-out. The generic signer still refuses kind 0 for everyone. Before the owner asks, both mounts sign the SBA's profile, as two tabs of the editor can today; the newer one wins.
6. **A correction to the story's AC-5,** for the owner to approve with this ADR.
   - **What AC-5 assumed.** It says the owner switches "each category on or off". The Treasure Map page has one switch, on or off. What the self-Map claims is computed: what the owner's Map gives the assistant, less what isn't live.
   - **The corrected AC-5.** The section shows what the SBA's self-Map should say and what it says now, and has the page's on/off switch.
   - **G5.9.c's hand-over still works through it.** Once the owner's Map names their own Tapestry Assistant for scores, the SBA's "should say" no longer includes them, and pressing the switch (or its upkeep) re-signs the self-Map without them.

## Consequences

- **AC-6 holds at three layers:** the route table, the route guard and the bound key lookup. A request can't make any route sign as another key.
- **AC-7 holds by construction.** Before the ask, `getOwnAssistantKeys(owner)` and the bound lookup give the same key, so both pages show and write the same events. After it, they split.
- **AC-8 rests on the factoring staying exact.** The hub's answer and the four pages must be unchanged. Their existing suites (`assistant-attention`, the page suites, `one-writer-assistant-profile`) are the guard.
- **Sentinels that pin today's endpoint strings will need re-aiming.** One-writer W5 pins which UI files post to `/api/assistant/publish-profile`, and some page suites pin the fixed strings in the publish helpers. Those strings now live in the target's default, so their re-aims are Phase 3's, after a census of `test/` for each string this ADR moves.
- **Six routes join the route table** (the route-walk suite requires an entry for each) and `src/api/openapi.yaml`, or its known-gaps fixture.
- **G5.9.c's work is smaller.** It presses `/api/sba/self-map` (or lets the upkeep run) once the owner's Map has moved.
- **Firmware reinstall required?** No. No concept, schema or wire-format change.

## Implementation notes

- **`src/api/sba/index.js` (new):** the six handlers in decision 1's table.
  - The deps are `{ getAssistantKeys: async () => require('../../utils/assistantKeys').getOwnerAssistantKeys() }`, merged into each factory's.
  - The status route copies the session's pubkey into `req.query.customerPubkey` before calling the status handler. The request's own value is ignored.
- **`src/api/assistant/attention.js`:** `identityActionsFor`, exported. `handleAssistantAttention` calls it for the four identity entries and keeps identification tags and Trusted Content as they are.
- **`src/api/index.js`:** register the six routes, each behind `adminApi.requireOwnerOnly`.
- **`src/middleware/routeAccess.js`:** six entries, `owner-only`, read or action as in decision 1's table.
- **`src/api/openapi.yaml`:** the six routes, or entries in `test/fixtures/openapi-known-gaps.json`, whichever that suite asks for.
- **UI:**
  - `ui/src/context/AssistantTargetContext.jsx` (new);
  - the four pages split into page and panel;
  - `AssistantProfileEditor.jsx` reads the target;
  - the three publish helpers in `ui/src/utils/` take an endpoint;
  - `AssistantAttentionContext.jsx` gets optional `endpoint` and `assistantPubkey` props;
  - `ui/src/pages/settings/Index.jsx` gets the tab and its owner-only listing;
  - `ui/src/pages/settings/SbaSettings.jsx` (new) holds the tab's body;
  - `ui/src/App.jsx` gets the Settings child path.
- **Tests (Phase 3), after a census of `test/` for every endpoint string, export and prop shape this ADR moves:**
  - each `/api/sba/` route signs as the SBA, both before and after the owner has asked, and never as the owner's own key;
  - an admin, a customer, a visitor and a direct-local caller are refused by every route, before any key is read;
  - nothing in a request changes the key;
  - `/api/sba/attention`'s shape;
  - the hub's answer is unchanged;
  - the route table's six entries;
  - the target's default keeps today's endpoints, and the tab gives the SBA's;
  - the tab is listed only for the owner;
  - the editor never offers the ask for the SBA;
  - the re-aimed sentinels.

## Out of scope

- **The words:** the tab's label and the SBA's default profile (memo 140 on G5.8; G5.9.e).
- **The SBA's identification taggings.**
- **Moving the owner's scores, and the hand-over itself:** G5.9.c.
- **An alert when the SBA's events are stale.**
