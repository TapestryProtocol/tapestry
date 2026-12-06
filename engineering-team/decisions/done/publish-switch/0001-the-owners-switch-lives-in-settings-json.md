# ADR 0001: The owner's switch lives in `settings.json`, written by its own owner-only route

**Status:** Accepted
**Date:** 2026-12-02
**Story:** `engineering-team/stories/done/publish-switch/1-owner-publish-switch.md`
**Supersedes in part:** ADR `event-tagging/0002` — its fail-open, once-per-page browser read and its "a user-facing
toggle is out of scope". Its flag, its "only the exact string `true`" rule and its `skippedByGate` result shape stand.

## Context

The story, restated:

- **AC-1:** a "Publish to outside relays" switch on `/tapestry/settings/relays`, with a confirmation that says what a
  change does; `GET /api/publish-policy` answers with the new value on the next request, with no restart.
- **AC-2:** the value is in `settings.json`, survives a restart and a launcher restore, and wins over
  `BRAINSTORM_PUBLISH_LOCAL_ONLY` either way. Never set, the instance behaves exactly as today.
- **AC-3:** only the owner (and a direct-local caller) can change it, by any route; an admin sees it, disabled.
- **AC-4:** every server-side publish follows a change at once.
- **AC-5:** browser publishes follow a change without a reload, and keep the event here when the policy can't be read.
- **AC-6:** the Assistant profile page's local-only line links the owner to the switch.

Precedence was settled with David before the story: the owner's switch wins; the operator's value is only the starting
point.

**What exists (read on `staging` at `e2cc19b51`):**

- **The reader.** `isPublishLocalOnly()` (`src/api/publish-policy/index.js:31-36`) reads `process.env`, then
  `getConfigFromFile('BRAINSTORM_PUBLISH_LOCAL_ONLY', 'false')` (`src/utils/config.js:17`); only `'true'` is
  local-only. `handleGetPublishPolicy` (`:38-44`) answers `{ success, allowExternalPublish }`, public
  (`routeAccess.js:362`).
- **Its server callers** all call it at publish time, so a changed answer reaches them with no restart:
  `src/api/assistant/index.js:187`, `profilePublish.js:42`, `dutyMenu.js:71`, `dutyMenuPublish.js:75`,
  `relayListPublish.js:90`, `selfMapPublish.js:102`, `identificationTaggings.js:86`, `profileChecklist.js:39`, and
  `src/operations/catalog/export/nostr.js:339`. **One copy:** `src/api/dlist-curation/index.js:210-217` reads the flag
  itself; `dlist-curation/update.js:300` uses that copy through `require('./index').isLocalOnly`.
- **Settings.** `src/config/settings.js` deep-merges `defaults.json` (shipped) and `settings.json` (the override file,
  `TAPESTRY_SETTINGS_PATH` or `$BRAINSTORM_BASE_DIR/settings.json`, default `/var/lib/brainstorm/settings.json`).
  `loadOverrides()` (`:52-60`) answers `{}` when the file is unreadable, and `updateOverrides()` (`:96-101`) saves
  over it. So a write while the file is corrupt replaces every override with the patch.
  - On a launcher brain `/var/lib/brainstorm` is the `data` volume (`deploy/templates/brain.compose.yml`), which a
    restore keeps; on the reference deployment it is the `tapestry-data` volume. A restart and a restore keep the file.
- **The general settings routes.** `PUT /api/settings` and `DELETE /api/settings/*` are `OWNER_ACTION`
  (`routeAccess.js:413-415`): the owner, admins and direct-local callers. `settingsApi.js:61-80` refuses an admin for
  the owner-only keys `adminPubkeys` and `signUp` (ADRs `security-auth-exposure/0005`, `setup-create-account/0002`).
- **The owner-only route tier.** `'owner-only'` in the route table admits the owner and direct-local callers and
  refuses an admin 403 in `authMiddleware` (`src/middleware/auth.js:393`); `OWNER_ONLY_ACTION` is already defined
  (`routeAccess.js:46`).
- **The browser.** `isExternalPublishAllowed()` (`ui/src/utils/nostrPublish.js:105-121`) fetches the policy once per
  page, caches the promise in the module, and answers `true` on any error. `publishToRelays` (`:166-173`) returns
  `{ successes: [], failures: [], skippedByGate: true }` and opens no socket when it answers `false`. Every browser
  publisher goes through `publishToRelays`. `describeTaggingPublish` (`ui/src/utils/taggingPublishReport.js:17,48`)
  turns `skippedByGate` into the outcome `kept-local`, each relay row "skipped — local-only publish mode".
- **The pages.** `/tapestry/settings/relays` is `RelaySettings` (`ui/src/pages/settings/RelaySettings.jsx:2290`),
  which draws its own tab bar (router, sync, config, ETL, tagging, schedule) and nothing above it. The Settings shell
  (`Index.jsx`) admits the owner and admins. The open sign-up switch (`AccountSettings.jsx`) is the house pattern for an
  owner-only switch an admin sees disabled. The Assistant page's line is
  `PROFILE_CHECKLIST_COPY.items.visible.lines['local-only-mode']` (`profileChecklistCopy.js:99`), drawn by `Panel`
  (`ProfileChecklist.jsx:60-80`), on `/assistant/profile` and on the SBA's Settings tab.
- **Constraints.** No new unscoped rule in `ui/src/styles.css` (appearance T1). JS without a build step, no new
  tooling. The launcher keeps writing its line and is not changed (ADR `brains-launcher/0002` § Consequences).

**Concepts.** None. The story touches no concept, so the concept-graph orientation step doesn't apply.

## Options considered

### Option A — Its own owner-only route, and a key the general routes never write

- **Store** `publishPolicy: { allowExternalPublish: <boolean> }` in `settings.json`. Not in `defaults.json`: the key's
  presence means "the owner has decided".
- **Write** it only through a new `PUT /api/publish-policy`, `'owner-only'` in the route table.
- **The general routes refuse** any patch or reset that touches `publishPolicy`, from anyone.
- **The reader** asks `settings.json` first, then the environment, then `brainstorm.conf`.

**Pros:**
- The owner-only rule is enforced by the route table, before the handler runs, as for the `/api/sba/` routes. An admin
  can't reach the handler, so no handler check can be forgotten.
- One write path. Story 2 needs one place to react to a change (rewrite the router's config), and this is it.
- The body can be checked exactly, and the answer can carry the state the page needs.
- The public read and the write share a path, so the API reads as one resource.

**Cons:**
- One more route: its route-table entry and its API docs.
- A second way of writing `settings.json` beside `PUT /api/settings`.

### Option B — An owner-only key of the general settings routes, as `signUp` is

Add `publishPolicy` to `OWNER_ONLY_REFUSALS` in `settingsApi.js`, validate it there, and let the Relays page save it
with `PUT /api/settings`.

**Pros:**
- No new route; the precedent the open sign-up switch set.

**Cons:**
- The owner-only rule lives in a handler check, behind an `OWNER_ACTION` route, so admins reach the handler.
- Story 2's reaction to a change would hang off the general handler, which would then restart the router when a patch
  happens to carry this key.
- The page would need a second read for the state's source (owner or configuration), which `GET /api/settings` doesn't
  carry.

### Option C — Write the owner's choice into `brainstorm.conf`

The switch rewrites the line in `brainstorm.conf`, and the reader stays as it is.

**Pros:**
- No new store, and the existing reader is unchanged.

**Cons:**
- The environment is read first, so on every launcher brain, which sets the variable in its environment, the switch
  would do nothing. Fails AC-2.
- `brainstorm.conf` is not on the data volume on every deployment, so the value may not survive a restore.
- Its other lines hold secrets the control panel would be rewriting.

## Decision

We chose **Option A**. It puts the owner-only rule in the route table, where an admin can't reach the handler at all.
It gives the switch one write path for story 2 to hang the router on. It keeps the value on the volume a restore keeps,
and the read order makes the owner's choice win while leaving every instance whose owner hasn't used the switch exactly
as it is.

### 1. The value and its reader

- **Key:** `publishPolicy.allowExternalPublish`, a boolean, in `settings.json` only. `defaults.json` never carries it.
- **`getPublishPolicy()`** (new, in `src/api/publish-policy/index.js`) answers `{ localOnly, source }`, in this order:

  | Order | When | `localOnly` | `source` |
  |---|---|---|---|
  | 1 | `settings.json` exists and can't be read or parsed | `true` | `'unreadable'` |
  | 2 | `settings.json` holds `publishPolicy.allowExternalPublish` as a boolean | `!value` | `'owner'` |
  | 3 | `process.env.BRAINSTORM_PUBLISH_LOCAL_ONLY` is defined | `=== 'true'` | `'configuration'` |
  | 4 | `brainstorm.conf` has the line | `=== 'true'` | `'configuration'` |
  | 5 | otherwise | `false` | `'default'` |

  - Row 1 fails closed: a corrupt file must not let an instance the owner kept local start publishing outside.
  - A `publishPolicy` that isn't an object, or whose `allowExternalPublish` isn't a boolean, is "not set" (rows 3–5).
    Only the route below writes it, and it writes only booleans.
- **`isPublishLocalOnly()`** stays, as `getPublishPolicy().localOnly`, so every caller in the Context list changes
  nothing.
- **It reads the file on every call**, as the reader reads `brainstorm.conf` today. That is how a change reaches every
  server publisher with no restart and no cache to clear (AC-4). It runs once per publish, not in a loop.
- **The dlist-curation copy goes.** `src/api/dlist-curation/index.js` defines `isLocalOnly` as
  `() => require('../publish-policy').isPublishLocalOnly()` and keeps exporting it under that name, so `update.js`
  is unchanged.

### 2. The routes

- **`GET /api/publish-policy`** stays public and adds `source`:
  `{ success: true, allowExternalPublish: !localOnly, source }`. The source isn't sensitive: whether the owner has
  used the switch says nothing about what they publish.
- **`PUT /api/publish-policy`**, `'owner-only'`, `kind: 'action'`:

  | Order | When | Answer |
  |---|---|---|
  | 1 | not the owner and not direct-local (the middleware answers first) | 401 signed out, 403 otherwise |
  | 2 | the body isn't exactly `{ "allowExternalPublish": <boolean> }` | 400 `bad-request`, "Send { \"allowExternalPublish\": true } or { \"allowExternalPublish\": false }." |
  | 3 | `settings.json` exists and can't be read or parsed | 500 `settings-unreadable`, "This instance's settings file can't be read, so nothing was changed." |
  | 4 | otherwise | write it, then 200 with the `GET` answer, read back through `getPublishPolicy()` |

  - Row 3 exists because `updateOverrides` would otherwise replace a corrupt file with the patch, losing every other
    override.
  - Writing the value the instance already has is a write all the same: it records the owner's decision (source
    becomes `owner`).
- **The general routes never write it.** In `settingsApi.js`, a `PUT /api/settings` patch with a `publishPolicy` key,
  or a `DELETE /api/settings/*` whose path starts with `publishPolicy`, is refused 403 for everyone, before any other
  check: "Change publishing to outside relays on Settings → Relays." So an admin can't reach it there either (AC-3),
  and no second write path bypasses § 1's checks or story 2's reaction.
- **No reset.** Returning to the operator's starting point isn't in the story. The owner sets it on or off.

### 3. The switch on the Relays page

A new component, `PublishOutsideSwitch` (`ui/src/pages/settings/PublishOutsideSwitch.jsx`), drawn by `RelaySettings`
above its tab bar, so it shows on every Relays tab and on every link to `/tapestry/settings/relays`.

- **It reads** `GET /api/publish-policy` on mount, and keeps showing the server's state. A refused or failed save leaves
  the switch where the server says it is.
- **The owner** (`user.classification === 'owner'`) gets a checkbox labelled "Publish to outside relays", as the open
  sign-up switch is drawn. Changing it doesn't save yet: it opens a confirmation below it, in a `role="alert"` region
  with a "Confirm" and a "Cancel" button. Confirm sends the `PUT`; while it's in flight both buttons are disabled; then
  the switch shows the answer, and a failure shows "Couldn't change it: {reason}", the reason taken from `error`, then
  `HTTP <status>`.
- **An admin** sees the checkbox disabled and "Only the owner can change this."
- **Copy** (the Tester pins it; the Implementer uses it word for word):
  - Description, always: "When this is on, events published from this instance, by its Assistants and by anyone
    signed in here, also go to outside relays. When it's off, they stay on this instance's own relay."
  - Under the description, by `source`:
    - `configuration` or `default`: "This is this server's starting setting. Change it here and your choice wins."
    - `unreadable`: "This instance's settings file can't be read, so it is keeping everything on its own relay."
    - `owner`: nothing more.
  - Confirmation, turning on: "Turn on publishing to outside relays? From now on, new events from this instance also
    go to outside relays. What was made while it was off stays on this instance."
  - Confirmation, turning off: "Turn off publishing to outside relays? From now on, new events stay on this
    instance's own relay. What has already been published to outside relays can't be recalled."
- Inline styles and the existing `settings-group`, `settings-hint` and `settings-action-btn` classes only; no new rule
  in `ui/src/styles.css`.

### 4. The browser's publishes

- **`isExternalPublishAllowed()`** drops its module cache and fetches `/api/publish-policy` with `cache: 'no-store'` on
  every call. It answers `true` only for a 200 whose body has `allowExternalPublish === true`, and `false` for anything
  else: an error, a non-200, a body it can't parse, or a missing field. It runs once per `publishToRelays` call, so one
  more same-origin request per publish.
- **`publishToRelays`** tells the two refusals apart:
  `{ successes: [], failures: [], skippedByGate: true, gate: 'local-only' | 'unreadable' }`. `local-only` is the
  server's explicit `false`; `unreadable` is everything else. Callers that only test `skippedByGate` keep working.
- **`describeTaggingPublish`** keeps the outcome `kept-local` for both. A relay row reads "skipped — local-only publish
  mode" for `local-only`, and "skipped — this instance's publish setting couldn't be read, so it was kept here" for
  `unreadable`.

### 5. The Assistant page's link

In `ProfileChecklist.jsx`, when the visible panel's line is `local-only-mode` and the viewer is the owner
(`user.classification === 'owner'`), the panel holds a link below the line: "Change this in Settings → Relays", to
`/tapestry/settings/relays`. Nobody else gets it. The line itself is unchanged. The page holds no switch.

## Consequences

- An owner turns outside publishing on or off from a page, and it holds through restarts, rolls and restores.
- The operator's value now only sets the starting point. An operator who must keep a shared deployment local-only can't
  hold its owner to that. Decided with David, and the reason the launcher needs no change.
- Once the owner has used the switch, editing the launcher's `.env` line or `brainstorm.conf` changes nothing. The
  Relays page says where the value comes from, so an operator can see why.
- A browser publish now costs one more same-origin request, and a policy that can't be read keeps the event here
  instead of sending it. A brief server hiccup during a publish now keeps the event local where it used to go out; the
  report says so, and republishing sends it.
- **Supersedes in part** ADR `event-tagging/0002`: the browser's read is no longer once per page or fail-open, and the
  toggle is no longer out of scope. Its source-contract test that pins fail-open (`test/global-publish-gate.test.js`,
  about `:145-147`) must be turned around in Phase 3.
- **Still not covered, until story 2:** the router, the negentropy syncs and the legacy kind-10040 routes. Until then
  the switch governs every event-by-event publish, and not the relay-level uploads.
- **Firmware reinstall required?** No.

## Implementation notes

- **`src/config/settings.js`** — add `getOverridesStrict()`: `{}` when the file doesn't exist, the parsed object when it
  does, and a throw when it exists and can't be read or parsed. `loadOverrides()` keeps its forgiving behavior for
  everyone else.
- **`src/api/publish-policy/index.js`** — add `getPublishPolicy()` per § 1 and `handlePutPublishPolicy(req, res)` per
  § 2; `isPublishLocalOnly()` becomes `getPublishPolicy().localOnly`; `handleGetPublishPolicy` adds `source`. Export
  all four. Update the header comment to the new order. Read `process.env` and `getConfigFromFile` at call time, as
  today, so the tests can drive them.
  - "Has the line" for `brainstorm.conf` is `getConfigFromFile('BRAINSTORM_PUBLISH_LOCAL_ONLY', null) !== null`.
- **`src/api/index.js`** — register `app.put('/api/publish-policy', publishPolicyApi.handlePutPublishPolicy)` beside the
  `GET` (`:663-664`). It needs the JSON body parser the other `PUT` routes get.
- **`src/middleware/routeAccess.js`** — `'PUT /api/publish-policy': OWNER_ONLY_ACTION`, beside the `GET` (`:362`).
- **`src/api/openapi.yaml`** — document the `PUT` and the `GET`'s new `source`.
- **`src/api/settings/settingsApi.js`** — the refusal in § 2, first in `handleUpdateSettings` and `handleResetSetting`.
- **`src/api/dlist-curation/index.js:210-217`** — replace the copy as in § 1; drop the `getConfigFromFile` import if
  nothing else uses it.
- **`src/operations/catalog/export/nostr.js:344`** — the reason stops naming the variable: "this instance is set to
  publish to its own relay only, so nothing goes to an outside relay".
- **`ui/src/utils/nostrPublish.js`** — § 4. Rewrite the doc comment, which still says fail-open and cached.
- **`ui/src/utils/taggingPublishReport.js`** — § 4's second relay reason.
- **`ui/src/pages/settings/PublishOutsideSwitch.jsx`** (new), and **`RelaySettings.jsx`**, which draws it above the
  tab bar. Export the copy as `PUBLISH_OUTSIDE_COPY` so the tests read it.
- **`ui/src/pages/assistant/ProfileChecklist.jsx`** — § 5; the link's words go in `profileChecklistCopy.js` beside the
  line.
- **Not changed:** `deploy/launcher/**`, `src/config/defaults.json`.
- **Branches:** `staging` only; `main` gets it by promotion. No sandbox serves these routes.
- **Phase 3 (the Tester's lane):**
  - turn around the fail-open source contract in `test/global-publish-gate.test.js`;
  - point every suite that drives the reader at a temporary settings file through `TAPESTRY_SETTINGS_PATH`, so a stray
    `settings.json` on the machine running the tests can't decide them. `test/assistant-publish-relays.test.js` G1 and
    `test/assistant-duty-menu-check.test.js` drive the environment today.

## Out of scope

- The router, the syncs and the legacy kind-10040 routes: story 2 and its own ADR.
- A way back to the operator's starting point once the owner has set the switch.
- Showing the state outside Settings, and asking during first-run setup.
- The launcher.
