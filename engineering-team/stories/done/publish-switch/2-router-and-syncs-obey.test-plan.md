# Test Plan: Story 2 — The router, the syncs and the legacy kind-10040 routes obey the switch

**Story:** `engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md`
**ADR:** `engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md`
**Date:** 2026-12-03

## Coverage map

| AC | Tests | Kind |
|---|---|---|
| AC-1 The running router | R1, R6, R7, D1, R3 (regression) | child process: real `routerConfig.js`, temp paths, stubbed `exec` |
| AC-2 Boot and every change from the page | R1, R2, R4, R5 (regression) | same |
| AC-3 Syncs and presets | S1–S5, D1, S6 (regression) | child process: real `negentropySync.js`/`negentropyPresets.js`, fake strfry `spawn` |
| AC-4 The legacy kind-10040 routes | K1, K2, K4, K5, K3 (regression) | the bin script for real against a fake `ws`; the handler with `execFile` stubbed; source sentinels |
| AC-5 The page says why | X1–X4 (browser), U1, U2 | Playwright against the built UI, every `/api` mocked; source sentinels |
| ADR § 5 copy, Consequences, docs | D2, O1, O2 | pure / text |

**What each test checks**
- **D1:** `directionUnderPolicy`'s six rows.
- **D2:** the three server-side strings, word for word.
- **R1:** at boot while local-only, the config holds `bothStream: down` and `downStream: down`. `upStream` is left out, and the disabled `offStream` is absent as before.
- **R2:** the same at boot for `BRAINSTORM_PUBLISH_LOCAL_ONLY=true` with no settings file, and for an unreadable `settings.json`.
- **R4:**
  - save, toggle (turning `offStream` on) and restart each write the local-only config;
  - each answers `pausedByLocalOnly` with exactly the streams it changed;
  - `router-state.json` keeps `both`/`up`/`down`/`both`.
- **R6:** `applyPublishPolicy()` follows a changed `settings.json` both ways and never rewrites the state.
- **R7:**
  - `PUT /api/publish-policy` false rewrites the running config within 4 s, with no other call;
  - `PUT` true restores every saved direction;
  - the PUT's body stays exactly `{ success, allowExternalPublish, source }`.
- **S1:** a `both` POST spawns strfry once with `--dir down` and answers `downloadOnly: true` and the note.
- **S2:** an `up` POST spawns nothing and answers `200 { success: false, code: "local-only", error }`. The slot stays free.
- **S3:**
  - a stream `both` spawns `--dir down`, and its `start` event carries `downloadOnly` and the note;
  - a stream `up` answers 409 with the same body and sends no SSE.
- **S4:** `runStrfrySync` runs `both` as down, and resolves `{ skipped: "local-only" }` for `up` without spawning.
- **S5:** the scheduled run with `both`/`up`/`down` presets:
  - spawns only p1 and p3, both `--dir down`;
  - has `failed: 0`;
  - records p2's `lastRun.skipped` = the skip copy and p1's `lastRun.downloadOnly`;
  - leaves the store's directions unchanged.
- **K1:** the bin script opens only `wss://own.example`, prints the note and exits 0.
- **K2:** with no `BRAINSTORM_RELAY_URL`, it opens nothing, prints the note and exits 0.
- **K4:** the create-and-publish handler answers `localOnly: true` plus the note, or `localOnly: false` with no note.
- **K5:** `publish-signed-kind10040.js`, `kind10040.js` and `publish_nip85_10040.mjs` read `isPublishLocalOnly()` and carry `localOnly` / `LOCAL_ONLY_10040_NOTE`.
- **U1:** the switch takes an `onPolicy` prop, calls it at least twice, and exports `LOCAL_ONLY_UPLOAD_COPY` word for word.
- **U2:** RelaySettings passes `onPolicy` and `localOnly`, both sections take `localOnly`, the three copy keys are used, and two `role="status"` regions exist.
- **X1:** while local-only, the router section shows the note in a status region. `bothStream`'s row says "download-only for now" and `upStream`'s says "paused for now"; `downStream` and the disabled stream show neither.
- **X2:** the same in the sync section, for presets (`presetUpOff` is disabled).
- **X3:** with outside publishing allowed, no note and no badge on either section.
- **X4:** turning the switch off (Confirm) shows the note and the badge without a reload.
- **O1:** openapi.yaml names `pausedByLocalOnly`, `downloadOnly`, `local-only` and `localOnly`.
- **O2:** none of CONFIGURATION, DEVELOPMENT or OPERATIONS says "publish-switch story 2" any more, and CONFIGURATION says "download-only".

## Edge cases

- **`up` never becomes `down`.** R1, R4, S2–S5 all check that an upload-only stream or sync is left out rather than turned into a download.
- **A disabled stream or preset stays out of it.** R1 and X1/X2 check it gets no config entry and no badge. Turning it on while local-only (R4 toggle) brings it in as download-only.
- **Every route into the policy.** R2 covers the environment's starting point and the unreadable settings file. R6/R7 cover the switch.
- **Turning local-only off restores everything as saved:** R6, R7.
- **A skipped preset is not a failure:** S5 `failed: 0`.
- **No sync slot leak on a skip:** S2 status check.
- **A missing own-relay URL while local-only sends nothing:** K2.
- **Story 1's PUT contract is untouched:** R7 checks the body exactly. Story 1's E2 also stays green.
- **Not covered by test (ADR Limitations):**
  - a `settings.json` hand-edited while the router runs;
  - the router re-apply failing after a PUT (it only logs);
  - the real strfry router or a real relay. The stack-free classes stub `exec`/`spawn`/`ws` at the module edge.

## Changes to existing suites (the Tester's lane, per ADR Implementation notes)

- **The policy pin.** `strfry-router-saved-state`, `router-config-reload-in-place`, `negentropy-sync-presets` and `sync-panel-tag-filters` build router configs or sync commands through the modules this story changes.
  - Each now runs its tests inside `pinOpenPublishPolicy()` at the top of `run()`: `TAPESTRY_SETTINGS_PATH` points at a file that doesn't exist, and `BRAINSTORM_PUBLISH_LOCAL_ONLY` is removed. Both are restored in a `finally`.
  - So a machine set to local-only (for example a dev box following docs/DEVELOPMENT.md) can't change what they observe.
  - None of them loads `src/config/settings.js` at file load.
  - Verified: 32/0, 41/0, 95/0, 20/0, with `process.env` identical at load and after `run()`.
- **Registration.** `test/registry.js` registers `publish-switch-uploads.test.js`.

## Test infrastructure

- **Child processes per scenario** (as in story 1's suite): each gets a temp settings file, brainstorm.conf and preset store.
- **The install-prefix redirect.** `/usr/local/lib/node_modules/brainstorm/…` is resolved into the worktree.
- **Auth stub.** `src/middleware/auth.js` is stubbed: every request is `localTrusted` and `isOwnerOrAdmin` is true. Who may call these routes isn't this story's subject.
- **Router seam.**
  - The three fixed paths are redirected to the temp dir for `existsSync`, `readFileSync`, `writeFileSync`, `statSync`, `openSync`, `appendFileSync` and `unlinkSync`.
  - `exec` answers `supervisorctl status` with STOPPED, so every apply takes the write-and-restart path and nothing waits on a reload log.
- **Sync seam.** `spawn` returns a fake strfry: it records argv, writes a reconcile line and exits 0 after 20 ms. Handlers are taken from `registerNegentropySyncRoutes` with a fake `app` (last function of each route).
- **kind-10040 seam.** A preloaded module (`node -r`) replaces `ws` with a fake that records each URL and answers `OK`. The event is signed with a fresh random key from `nostr-tools` (a fixture, never a live key).
- **Browser.** The X-class mocks every `/api` route, including router-status, router-plugins, negentropy-sync/status, negentropy-presets and publish-policy, and closes WebSockets.

## How to run

```bash
node test/publish-switch-uploads.test.js
```

The browser half needs a built UI served somewhere (e.g. `cd ui && npm run build`, then `npx vite preview --outDir ../dist --port 4179` from `ui/`):

```bash
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4179 npx playwright test tests/brainstorm/publish-switch-uploads.spec.js --project=chromium
```

Full gate: `npm test`, read with `npm run gate:status`.

## Verification

Run against branch `G6.7-owner-publish-switch` after the ADR commit (`e16ed40b9`), before any implementation:

```
publish-switch-uploads: 4 passed, 20 failed
  PASS  R3, R5, S6, K3   (regressions: what outside-allowed does today)
  FAIL  D1      src/api/publish-policy/index.js must export directionUnderPolicy(dir, localOnly) (ADR § 1)
  FAIL  D2      LOCAL_ONLY_SYNC_NOTE / _SKIP / LOCAL_ONLY_10040_NOTE … got undefined
  FAIL  R1, R2  the booted config must hold {"bothStream":"down","downStream":"down"}; it holds {"bothStream":"both","upStream":"up","downStream":"down"}
  FAIL  R4      save/toggle/restart: the config still uploads; pausedByLocalOnly got undefined
  FAIL  R6      src/api/strfry/routerConfig.js must export applyPublishPolicy() (ADR § 2)
  FAIL  R7      after PUT false the running router's config must hold … within 4 s; it holds {"bothStream":"both","upStream":"up",…}
  FAIL  S1      strfry must run once with --dir down; it ran with [{"dir":null,…}]
  FAIL  S2      strfry must not run; it ran [{"dir":"up",…}]
  FAIL  S3      both ran with no --dir; up answered 200 with an SSE stream
  FAIL  S4      both ran with no --dir; up resolved {"exitCode":0,…} after spawning
  FAIL  S5      it ran p1 (no --dir), p2 (--dir up), p3; no skipped / downloadOnly recorded
  FAIL  K1      it must open only wss://own.example; it opened [own, nip85-a, nip85-b, general-a]
  FAIL  K2      it must open no socket; it opened [nip85-a, nip85-b, general-a, …]
  FAIL  K4      the answer must carry localOnly …; got {"success":true,"output":"done","error":null}
  FAIL  K5      the two handlers and the .mjs don't read the policy
  FAIL  U1, U2  no onPolicy prop, no LOCAL_ONLY_UPLOAD_COPY, no localOnly props, no status notes
  FAIL  O1      openapi.yaml must mention "pausedByLocalOnly", "downloadOnly"
  FAIL  O2      the three docs still say "publish-switch story 2"; CONFIGURATION doesn't say download-only

publish-switch-uploads.spec.js (story-1 build on :4179): 4 failed, 1 passed
  X0      the bundle lacks the paused note
  X1, X2, X4  no role="status" note with the paused copy (the rows and presets rendered)
  PASS X3 — the negative case (no note, no badge) holds today, as it must after
```

## Round 2 (ADR Amendment 1, after review round 1)

**Changed tests**
- **S3:** the `up` stream now expects:
  - `200 text/event-stream`;
  - exactly one `skipped` event whose data is `{ success: false, code: "local-only", error: LOCAL_ONLY_SYNC_SKIP }`;
  - the response ended;
  - no spawn;
  - a free sync slot.

  The `both` half is unchanged. The child's stream result now records `ended` and `contentType`.
- **O1:** it also expects the stream route in openapi.yaml to document the `skipped` event, and its `409` no longer to
  name `local-only`.
- **X5 (new, browser):**
  - Setup: while local-only, load `presetUp` into the sync form and press Start. The stream is mocked to send the
    `skipped` event.
  - The page shows `LOCAL_ONLY_SYNC_SKIP` and the form is idle again.
  - After 4 s, longer than EventSource's reconnect delay, the stream was still requested only once. This shows the page
    closed it rather than let the browser reconnect.
- **`publish-switch-owner` (story 1's suite, the Tester's lane per Amendment 1 item 2):**
  - its child replaces `src/api/strfry/routerConfig.js` with a recorder in `require.cache` before anything loads;
  - every scenario asserts that the real module was never loaded;
  - **E6 (new):** each successful PUT reaches the recorder once, and a refused PUT (400, 500) never does.

**Verification** (on `f9f9f329c`, before the round-2 implementation)
```
publish-switch-uploads: 22 passed, 2 failed
  FAIL  S3   up: expected a 200 text/event-stream answer; got 409 … body {"success":false,"code":"local-only",…}; no events
  FAIL  O1   the stream route must document the skipped event an up sync sends while local-only
publish-switch-uploads.spec.js: 5 passed, 1 failed
  FAIL  X5   the skip message reaches the page — not found (the preset loaded with ⬆️ Upload only, Start pressed, the form
             back to idle with no message: the round-1 defect)
publish-switch-owner: 30 passed, 0 failed
  E6 passes at once: the stub is itself the fix.
```

**Checking the fix**
- Re-running the reviewer's container simulation (a preload that fakes `/var/lib/brainstorm/router-state.json` and
  `supervisorctl`) logs no config write and no restart.
- With the stub line removed, the suite fails 12 tests.
