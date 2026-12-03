# ADR 0002: Uploads run download-only while the instance is local-only

**Status:** Accepted; Amendment 1 approved (review round 2)
**Date:** 2026-12-03
**Story:** `engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md`

## Context

Story 1 (ADR publish-switch/0001) made `getPublishPolicy()` / `isPublishLocalOnly()` in `src/api/publish-policy/index.js`
the one reader of whether this instance may send outside. The reader goes to the files on every call, so it is cheap
and always current. Every app publisher asks it. Three senders still don't:

**1. The strfry router.** `src/api/strfry/routerConfig.js` keeps the owner's streams in `router-state.json`, with
`dir` set to `both`, `up` or `down` (`streamProblems`, `:186`). It writes them into `/etc/strfry-router-tapestry.config`
through one builder, `buildConfigFromState(state)` (`:356`), and every path that writes the config goes through it:
- boot (`initRouter`, `:781`, called from `src/api/index.js:752`);
- save (`handleUpdateRouterConfig` → `applyConfig`, `:563`/`:498`);
- toggle (`handleToggleStream`);
- restart (`handleRestartRouter`, `:714`);
- restore (`handleRestoreDefaults`, `:735`);
- the rollback inside `applyConfig` (`:518`).

`applyConfig` rewrites the file in place. The running router reloads it and keeps the sockets of unchanged streams; the
log confirms the reload within `RELOAD_TIMEOUT_MS` (3 s), and if no reload shows, it restarts the router.

**2. Negentropy syncs.** `src/api/strfry/negentropySync.js` builds every `strfry sync` command in `buildCommand(relay, dir,
filter)` (`:45`): `both` passes no `--dir`, so strfry syncs both ways. Three entry points call it:
- `handleNegentropySync` (`POST /api/strfry/negentropy-sync`, `:67`);
- `handleNegentropySyncStream` (`GET …/stream`, `:142`);
- `runStrfrySync` (`:282`), the path of the saved presets (`negentropyPresets.js` `runPreset`, `:250`). The scheduled
  task `syncNegentropyPresets` reaches it over loopback (`POST /api/strfry/negentropy-presets/run`).

A preset's run is recorded as `lastRun`, which already has a `skipped` reason for a run that didn't happen
(`MANUAL_SYNC_SKIP`), and failed counts leave skipped presets out (`runEnabledPresets`, `:303`). The other syncs in
the codebase are hard-wired `--dir down` and are not touched.

**3. The legacy kind-10040 routes.** Each spawns a script that builds its own relay list:
- `POST /api/create-and-publish-kind10040` and `POST /api/publish-signed-kind10040` run
  `bin/brainstorm-create-and-publish-kind10040.js`. It sends to `BRAINSTORM_RELAY_URL`, the NIP-85 relays and the
  popular general-purpose relays (`:23-33`).
- `POST /api/publish-kind10040-event` runs `src/algos/nip85/publish_nip85_10040.mjs`. It sends to `relay.primal.net`,
  `relay.hasenpfeffr.com`, `relay.damus.io` and `BRAINSTORM_RELAY_URL` (`:347-352`).

**Constraints:**
- David's decision (story 2, 2026-12-02): while local-only, uploading streams, syncs and presets go download-only, and
  nothing the owner saved is refused or lost.
- Principle 4 (BIBLE §30): `router-state.json` and the preset store are the owner's local state. Rewriting them to
  express a temporary policy would destroy what they chose.
- Story 1's suites pin the exact body of `PUT /api/publish-policy` (E2), so the router's outcome can't be added to that
  answer without re-aiming them.
- `deploy/launcher` is not changed (G6.7 brief).

## Options considered

### Option A — Apply the policy where each sender is built, and re-apply the router when the switch changes
- The router's one builder, the sync entry points and the two kind-10040 scripts each ask `isPublishLocalOnly()` when
  they build what they send. The saved state is untouched.
- `PUT /api/publish-policy`, after it saves, re-applies the router config from the saved state, so the running router
  follows within seconds.
- **Pros:** one check per mechanism, at the place every path already goes through; saved choices survive; turning
  local-only off needs nothing but the next build, which the PUT triggers.
- **Cons:** a change the PUT didn't make (`settings.json` hand-edited or corrupted while running) reaches the router
  only at its next build. The router's outcome isn't in the PUT's answer.

### Option B — Rewrite the saved directions when the switch changes
- Turning local-only on rewrites `both` → `down` and switches `up` streams and presets off in `router-state.json` and the
  preset store; turning it off writes them back from a stash.
- **Cons:** it destroys the owner's saved choices unless a second copy is kept in step, and the stash is one more piece
  of local state to lose (principle 4). A restore or a hand-edit while local-only would mix the two. Rejected.

### Option C — Refuse to save or run uploading streams and syncs while local-only (ngit issue `8c5a6972`)
- **Cons:** turns a policy into an obstacle: the owner must delete or edit their streams to keep the instance private.
  David chose download-only instead. Rejected.

### Option D — Block egress below the app (container firewall, strfry write policy)
- **Cons:** blocks downloads too; needs the launcher and the container image, which this book leaves alone; doesn't
  tell the owner anything. Out of scope.

## Decision

We chose **Option A**. It keeps every saved choice intact, puts one check at each sender's existing chokepoint, and
the switch takes effect on the running router without a restart.

### 1. One rule for a direction under the policy

A new pure helper in `src/api/publish-policy/index.js`:

`directionUnderPolicy(dir, localOnly)` → `{ dir, paused }`

| saved `dir` | local-only off | local-only on |
|---|---|---|
| `down` | `{ dir: 'down', paused: false }` | `{ dir: 'down', paused: false }` |
| `both` | `{ dir: 'both', paused: false }` | `{ dir: 'down', paused: true }` (download-only) |
| `up`   | `{ dir: 'up', paused: false }`   | `{ dir: null, paused: true }` (nothing runs) |

An `up` stream or sync must not become `down`: that would download what the owner never asked for. It doesn't run.

### 2. The router

- `buildConfigFromState(state)` reads `isPublishLocalOnly()` once. Each vetted stream's `dir` goes through
  `directionUnderPolicy`: a `null` direction leaves that stream out of the config, and `down` replaces `both`.
- It returns `{ configText, skipped, paused }`. `paused` lists `{ name, dir }` for each enabled stream changed this way,
  `dir` being the saved one.
- `router-state.json` is never written by this path.
- The answers of the save, toggle, restart and restore routes gain `pausedByLocalOnly: [names]` when `paused` is
  non-empty, beside their existing `skipped` report. `initRouter` logs the count.
- **New export `applyPublishPolicy()`.** Under `withRouterLock`, it loads the saved state and runs
  `applyConfig(state, state)`: the same in-place rewrite, confirmed reload and restart fallback as a save. It resolves
  to that result. It is the only thing it adds.
- **`handlePutPublishPolicy`** (story 1), after `updateOverrides` and after sending its unchanged answer, calls
  `require('../strfry/routerConfig').applyPublishPolicy()`. It doesn't await it.
  - Success logs `[publish-policy] router re-applied: <applied>`; failure logs `[publish-policy] router re-apply failed:
    <message>`. A failure never undoes the saved choice.
  - The router follows within `RELOAD_TIMEOUT_MS` (3 s), or within the restart's 10 s when no reload shows.

### 3. Syncs and presets

- `handleNegentropySync`, `handleNegentropySyncStream` and `runStrfrySync` each read `isPublishLocalOnly()` at the
  start of the run and pass the direction through `directionUnderPolicy`. `buildCommand` and `buildPreviewCommand`
  stay pure and unchanged; they get the effective direction.
- **`both` while local-only** runs as `--dir down`.
  - The answers gain `downloadOnly: true`.
  - The POST adds `note: LOCAL_ONLY_SYNC_NOTE`.
  - The stream's `start` event carries `downloadOnly: true` and the note.
- **`up` while local-only** doesn't spawn strfry and doesn't take the one sync slot.
  - `POST` answers `200 { success: false, code: 'local-only', error: LOCAL_ONLY_SYNC_SKIP }`.
  - The stream answers `409` with the same body, before any SSE header. *(Replaced by Amendment 1 item 1: a `skipped`
    event on a `200` stream.)*
  - `runStrfrySync` resolves `{ skipped: 'local-only' }` and doesn't reject.
- **Presets.** `runPreset` records `lastRun.skipped = LOCAL_ONLY_SYNC_SKIP` for a skipped `up` preset, so it counts as
  skipped and not failed. A `both` preset that ran download-only records `lastRun.downloadOnly = true`.
  - Its `lastSuccessAt` advances as for any successful run. Events made while local-only are therefore not uploaded
    later by that preset, which matches the switch's own promise: "What was made while it was off stays on this
    instance" (ADR 0001 § 3).
- The preset store and the saved directions are never rewritten.

### 4. The legacy kind-10040 routes

- **The scripts.** Both read the policy themselves: `require('../src/api/publish-policy')` in the bin script, and
  `createRequire(...)('../../api/publish-policy/index.js')` in the `.mjs`, as it already loads `utils/config.js`.
  - While local-only, their relay list is `[BRAINSTORM_RELAY_URL]` only, and they print `LOCAL_ONLY_10040_NOTE`.
  - With no `BRAINSTORM_RELAY_URL`, they send nothing and exit 0 after printing the note.
- **The handlers.** `handleCreateAndPublishKind10040`, `handlePublishSignedKind10040` and `handlePublishKind10040` read
  `isPublishLocalOnly()` when the request arrives. Their JSON answers gain `localOnly: <boolean>`, plus `note:
  LOCAL_ONLY_10040_NOTE` when true.
  - The child inherits the process environment, `TAPESTRY_SETTINGS_PATH` included, so it reads the same settings file.

### 5. The Relays page

- `PublishOutsideSwitch` gains an optional prop `onPolicy(policy)`. It is called with `{ allowExternalPublish, source }`
  after the first read and after every successful save. Nothing else about the switch changes.
- `RelaySettings` keeps `localOnly` (`policy.allowExternalPublish === false`, unknown until read) and passes it to
  `RouterStatus` and `NegentropySync` as a prop. No new import in `RelaySettings.jsx` (test PS8).
- While `localOnly` is true:
  - Both sections show `UPLOADS_PAUSED` in a `role="status"` note at their top.
  - Each enabled router stream and each saved preset shows a badge after its direction: `DOWNLOAD_ONLY_BADGE` for
    `both`, `PAUSED_BADGE` for `up`. Disabled ones show no badge.
- The section's sync form keeps its direction choice. A run answered `code: 'local-only'` shows the `error` as it is.
  *(How the stream carries that answer: Amendment 1 item 1.)*
- Copy, exported as `LOCAL_ONLY_UPLOAD_COPY` from `ui/src/pages/settings/PublishOutsideSwitch.jsx` so the strings live
  beside the switch's own:
  - `UPLOADS_PAUSED`: "Uploads are paused while this instance publishes to its own relay only. Streams and syncs that
    upload run download-only until you turn on Publish to outside relays above."
  - `DOWNLOAD_ONLY_BADGE`: "download-only for now"
  - `PAUSED_BADGE`: "paused for now"
- Server-side copy, exported from `src/api/publish-policy/index.js`:
  - `LOCAL_ONLY_SYNC_NOTE`: "Ran download-only: this instance publishes to its own relay only."
  - `LOCAL_ONLY_SYNC_SKIP`: "Not run: this instance publishes to its own relay only, so nothing is uploaded."
  - `LOCAL_ONLY_10040_NOTE`: "Sent to this instance's own relay only: it publishes to its own relay only."

## Consequences

- "Local-only" now covers the router, the syncs and the kind-10040 routes. Story 1's docs say these don't obey yet, so
  the "Not yet" lines in `docs/CONFIGURATION.md`, `docs/DEVELOPMENT.md` and `OPERATIONS.md` § 9.0 come out in this
  change.
- Turning local-only off restores every stream, sync and preset as saved, from the next build. The PUT triggers that
  build for the router. Syncs and presets read the policy at each run.
- **Limitation:** a policy change that doesn't go through the PUT (a hand-edited or corrupted `settings.json`, or the env
  starting point after a container recreate) reaches the running router at its next build: boot, save, toggle, restart,
  restore. Boot covers recreates. A hand-edit while running is not supported, and the docs say to use the switch.
- **Limitation:** the PUT's answer doesn't report the router's re-apply. A failure is in the log only. Reporting it on
  the page is a possible follow-up.
- `router-state.json` and the preset store keep the owner's directions. Nothing migrates.
- The kind-30382 scores route (`POST /api/publish-kind30382`) reaches outside relays only through the router's
  `trustedAssertions` preset, so it obeys through § 2.
- **Firmware reinstall required?** No. No concept definitions change.

## Implementation notes

- `src/api/publish-policy/index.js`: add `directionUnderPolicy`, the three copy constants, and export them. The reader is
  unchanged.
- `src/api/strfry/routerConfig.js`:
  - `buildConfigFromState` applies § 2. Its callers pass `paused` into their answers through a helper beside
    `skippedReport`.
  - Add `applyPublishPolicy` and export it.
  - Keep `generateConfig` pure; it receives the already-adjusted streams.
- `src/api/publish-policy/index.js` `handlePutPublishPolicy`: after `res.json(...)`, start the router re-apply without
  awaiting, with `.then/.catch` logging. Require it lazily (the two modules require each other only inside functions).
- `src/api/strfry/negentropySync.js`: the three entry points per § 3. `buildCommand`/`buildPreviewCommand` unchanged.
- `src/api/strfry/negentropyPresets.js` `runPreset`: map `{ skipped: 'local-only' }` to
  `outcome = { ok: false, skipped: LOCAL_ONLY_SYNC_SKIP }`, and record `downloadOnly`.
- `bin/brainstorm-create-and-publish-kind10040.js`, `src/algos/nip85/publish_nip85_10040.mjs`: the relay list per § 4.
- `src/api/export/nip85/commands/create-and-publish-kind10040.js`, `publish-signed-kind10040.js`, `kind10040.js`: the
  answer fields per § 4.
- `ui/src/pages/settings/PublishOutsideSwitch.jsx`: `onPolicy` prop and `LOCAL_ONLY_UPLOAD_COPY`.
- `ui/src/pages/settings/RelaySettings.jsx`: `localOnly` state, the props, the notes and badges per § 5.
- `src/api/openapi.yaml`: document `pausedByLocalOnly`, `downloadOnly`, `code: 'local-only'` and `localOnly`/`note` on
  the routes that gain them.
- Docs: drop the "Not yet" lines (Consequences). In `docs/CONFIGURATION.md`, add one line saying uploads run
  download-only while local-only.
- **For Phase 3 (test files):** suites that build router configs or sync commands through these modules must pin
  `TAPESTRY_SETTINGS_PATH` and unset `BRAINSTORM_PUBLISH_LOCAL_ONLY` inside `run()`, as story 1 did. Otherwise a
  machine's own policy would change what they observe. Candidates: `strfry-router-saved-state`,
  `router-config-reload-in-place`, `negentropy-sync-presets`, `sync-panel-tag-filters`. Story 1's
  `publish-switch-owner` E-class keeps its exact-body checks; the router re-apply is observed separately.

## Out of scope

- The items in the story's Out of scope: `public/kg/`, the orphaned sync scripts, the unreferenced router configs and
  `publish_nip85_30382.js`. Each gets an `OPEN.md` row.
- Showing the router's re-apply outcome on the page.
- Changing preset relays or default directions, the launcher, and any egress control below the app.

## Amendment 1: fixes from review round 1 (2026-12-03)

**Status of A1:** approved by the owner at the Architecture gate of round 2, 2026-12-03 ("Approve, go on"). The owner
chose item 1's shape at the review gate
("Send it as an event").

The review is `engineering-team/reviews/done/publish-switch/2-router-and-syncs-obey.md`. Item 1 is its Blocking 2, and item
2 is its Blocking 1.

### 1. A skipped `up` sync reaches the page as a stream event (Blocking 2)

**What was wrong.** § 3 had the stream answer a skipped `up` sync with `409` before any SSE header, and § 5 had the page
show that answer's `error`. The page starts a sync with `EventSource`, which can't read a non-`200` body: it closes with
no data, and the page's handler returns silently. The owner pressed Start and saw nothing.

**The rule now.** `handleNegentropySyncStream`, for an `up` sync while local-only:
- answers `200` with the SSE headers;
- sends one event, `skipped`, whose data is the POST's skip body:
  `{ success: false, code: 'local-only', error: LOCAL_ONLY_SYNC_SKIP }`;
- ends the response. It still doesn't spawn strfry and doesn't take the sync slot.

The event is named `skipped`, not `error`, because `error` is also the name `EventSource` gives its own connection
failures.

The other answers are unchanged:
- the POST's `200 { success: false, code: 'local-only', … }`;
- `runStrfrySync`'s `{ skipped: 'local-only' }`;
- the existing `400` for a bad relay and `409` for a busy slot. A busy slot stays silent on the page as before; that is
  not this story's.

**The page.** `NegentropySync`'s stream handler listens for `skipped`. On it, it closes the `EventSource` before the
server's end can trigger a reconnect, stops running, shows `data.error` with `setError`, and adds it to the output as an
error line. The paused note and badges (§ 5) are unchanged.

**openapi.yaml.** The stream's `409 local-only` entry is replaced by the `skipped` event under its `200`.

**Tests (Phase 3).**
- S3's `up` case expects `200`, `text/event-stream`, one `skipped` event with that body, the response ended, no spawn,
  and a free slot.
- A browser test starts an `up` sync from the sync form while local-only, with the stream mocked to send the `skipped`
  event, and sees `LOCAL_ONLY_SYNC_SKIP` on the page.
- O1 drops `local-only` under the stream's `409` and expects the `skipped` event to be documented.

### 2. Story 1's suite must not reach the real router (Blocking 1)

**What was wrong.** § 2 made `handlePutPublishPolicy` start the router re-apply after it answers. Story 1's
`test/publish-switch-owner.test.js` calls the real PUT handler in a child process and redirects only the settings file.
Wherever `/var/lib/brainstorm/router-state.json` exists (in the container, or on a bare-metal install), every PUT in
that suite rewrote `/etc/strfry-router-tapestry.config` under the test's temporary policy and ran `supervisorctl
restart strfry-router`. On a local-only instance, running the gate briefly opened uploads to outside relays.

**The rule now.** Any suite that calls `handlePutPublishPolicy` stubs `src/api/strfry/routerConfig` in that process, so
`applyPublishPolicy` is a recorded no-op. Today that is `publish-switch-owner`. Story 2's own R7 keeps the real module,
with its paths redirected to a temp dir.

The PUT's answer and its re-apply are unchanged. No code changes for this item.

**Test (Phase 3).** `publish-switch-owner` stubs the module in its child and asserts the stub was called once per
successful PUT. That shows the stub was the module the handler reached.

