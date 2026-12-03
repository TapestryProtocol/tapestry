# Review: Story 2 — The router, the syncs and the legacy kind-10040 routes obey the switch

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-03
**Diff:** `git diff a0ad0577f..HEAD` (HEAD `52af75870`; five commits: ADR `e16ed40b9`, failing tests `d5fda35f7`,
implementation `bbfeaf894`, ledger rows `f811783fa`, fixture fix `52af75870`)
**Story:** `engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md`
**ADR:** `engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md`
**Test plan:** `engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [x] `npm test` was run on this worktree at `52af7587` (clean tree). `npm run gate:status`:
      `20261203T133054Z-90662-d729 started 2026-12-03T13:30:54.800Z on 52af7587 — FAIL, exit 1, 9262 passed, 69 failed, 585 skipped, 494/494 suites`.
      19 suites failed. I traced each one, and none comes from this diff:
  - **Known environmental (9):** `router-stream-limit-on-connect` (the strfry patch step on BSD tools, "the patch must
    succeed on strfry 1.1.0's connOpen; exit 1"), and the eight `operations/export/*` suites (`Cannot find package
    'micromark'`).
  - **Live stack on :7778, which serves the main checkout:** `tag-detail-curated-view-and-pin-polish` and `…-publish`,
    `relationship-primitives` (H8 aborted on timeout), `store-the-four-when-a-goal-is-captured-or-updated` (four
    `docker exec tapestry curl` commands failed), `site-trust-signals` (H6 SPA routes → `null`), and
    `unified-tags-directory`. Run alone, `unified-tags-directory` still fails: `curl` to
    `localhost:7778/api/tags/index?sort=most-pinned` takes more than 30 s and answers nothing. None of these suites names
    a file this diff touches.
  - **Load-dependent, green alone:** `event-tagging-read-viewer-stance` 12/0, `event-tagging-for-tag` 15/0,
    `event-tagging-notes-by-author` 4/0, `operations/lifecycle/migrate-job` 6/0.
  - In the same run, every suite near this change passed, and the gate's `process.env` check passed for each:
    `publish-switch-uploads` 24/0, `publish-switch-owner` 29/0, `sync-panel-tag-filters` 20/0,
    `strfry-router-saved-state` 32/0, `router-config-reload-in-place` 41/0, `negentropy-sync-presets` 95/0,
    `strfry-router-owner-gate` 10/0, `strfry-router-value-hardening` 14/0, `strfry-router-first-boot-config` 3/0,
    `negentropy-sync-access` 10/0, `negentropy-sync-input` 5/0, `tagging-pipeline-panel-source` 44/0,
    `openapi-coverage` 13/0, `global-publish-gate` 8/0, `honest-publish-reporting` 10/0, `brains-launcher-repo` 31/0,
    `brains-launcher-service` 159/0.
- [x] Suites I ran myself: `node test/publish-switch-uploads.test.js` **24 passed, 0 failed** (D1–D2, R1–R7, S1–S6,
      K1–K5, U1–U2, O1–O2). Also `publish-switch-owner` 29/0, `tagging-pipeline-panel-source` 44/0/0,
      `strfry-router-saved-state` 32/0/0, `router-config-reload-in-place` 41/0/0, `negentropy-sync-presets` 95/0/0,
      `global-publish-gate` 8/0, `honest-publish-reporting` 10/0/0 and `openapi-coverage` 13/0/0.
- [x] Playwright: I rebuilt the UI (`cd ui && npm run build`, `index-DQIOG_ZT.js`). The `vite preview` on :4179 serves
      this worktree's `dist` (I checked the process's cwd, and the served index names the new bundle). Then
      `BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4179 npx playwright test
      tests/brainstorm/publish-switch-uploads.spec.js tests/brainstorm/publish-switch.spec.js --project=chromium` gave
      **13 passed** (X0–X4 and story 1's W0–W7).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI build above succeeded.)

## Spec adherence

- [x] AC-1: R1, R3, R6 and R7 cover it. R7 drives the real PUT → `applyPublishPolicy` with redirected paths; the
      config uploads nothing within 4 s, and turning local-only off restores every saved direction.
- [x] AC-2: boot (R1, R2) and save, toggle and restart (R4) are covered. **Restore is not tested under local-only** (see
      non-blocking 6). Its code path is the same `applyConfig`, and `pausedReport` is wired into it.
- [x] AC-3 server side: S1–S5 (POST, SSE, `runStrfrySync`, the scheduled preset run with `failed: 0`).
- [x] AC-4: K1, K2 and K4 are behavioural. K5 is a source sentinel for the other two handlers and the `.mjs`.
- [x] AC-5: X1–X4 (browser) and U1–U2.
- [ ] **ADR § 5: "A run answered `code: 'local-only'` shows the `error` as it is" is not met on the page** (blocking 2).
- [x] No behaviour outside the story was added.

## ADR adherence

- [x] Option A as written:
  - `directionUnderPolicy` (`src/api/publish-policy/index.js:58`) matches § 1's table.
  - `buildConfigFromState` (`routerConfig.js:356–371`) is the one chokepoint. All six writers go through it: boot,
    save, toggle, restart, restore, and the rollback at `:530`. I checked with `git grep` that no other code writes
    `/etc/strfry-router-tapestry.config`. `docker/entrypoint.sh:279` writes an empty `streams {}` and nothing else.
  - `router-state.json` is not written by the build.
  - `applyPublishPolicy` runs under `withRouterLock`.
  - The PUT sends its unchanged answer before it starts the re-apply, without awaiting it (`publish-policy/index.js:124–126`).
- [x] Syncs: `buildCommand`/`buildPreviewCommand` are unchanged. A skipped `up` takes no slot. `runPreset` maps
      `skipped: 'local-only'` and `downloadOnly` as § 3 says.
- [x] kind-10040: both scripts narrow to `[BRAINSTORM_RELAY_URL]` or send nothing. The `.mjs` already builds NDK with
      `enableOutboxModel: false` (`:373–376`), so the narrowed list is the whole list.
- [x] No new dependencies. The two modules require each other only inside functions.
- [ ] § 3 and § 5 contradict each other on the page's only sync path (blocking 2).

## Concept-graph integrity

- [x] No concept definitions or handles changed. No firmware reinstall is needed (the ADR's Consequences say so too).
- [x] N/A: orientation via `/summaries`. No concept code.

## Things tests can't catch

- [x] No secrets. No SBA pubkey literal and no 64-hex literal in any added line. No `debugger`, TODO or FIXME.
- [x] No commented-out code. The `console.log`s are the ADR's own log lines and the scripts' existing style.
- [ ] **Side effects of a test suite on a live instance:** blocking 1.
- [x] Concurrency: the re-apply is serialized with saves and toggles through `withRouterLock`.
- [x] Input validation: unchanged. The sync paths still validate the relay before reading the policy.

## House rules check

- [x] Concept Graph API authority: N/A.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **`test/publish-switch-owner.test.js:114` (with `src/api/publish-policy/index.js:125`):** story 1's suite now
   drives the real router re-apply against the instance's real files and its supervisor.
   - The suite's child calls the real `handlePutPublishPolicy`. Since this diff, that call fires `reapplyRouter()` →
     `applyPublishPolicy()`, which:
     - reads `/var/lib/brainstorm/router-state.json`;
     - runs `supervisorctl status/restart strfry-router`;
     - writes `/etc/strfry-router-tapestry.config` under the child's **temporary** policy.
   - Nothing in that child redirects these paths or stubs `exec`. The new suite's router seam does both, but only for
     its own children.
   - On this Mac and on CI those paths are missing, so the re-apply fails quietly and the suite stays green. Where the
     paths exist, it goes through: inside the `tapestry` container, or on a bare-metal install. Suites are run there
     (OPEN.md row 271; story test plans call for `docker exec tapestry npm test`).
   - **Reproduced** with a preload that fakes an in-container filesystem (two enabled streams, `up` and `both`):
     `node test/publish-switch-owner.test.js` stayed 29/0, and the suite in fact:
     - wrote an uploading config (`upStream dir="up"`, `bothStream dir="both"`);
     - then wrote a download-only one;
     - and ran `supervisorctl restart strfry-router` three times, from two child processes.
   - So on a local-only instance, running the gate in its container restarts the live router and briefly makes it
     upload, the very egress this story closes. On an instance that allows publishing, the run leaves its router
     download-only until the next build. The ADR's Phase-3 note (ADR:212–213, "the router re-apply is observed separately") kept the E-class's exact-body checks but
     never said what its PUTs now do.
   - **Asked change (Tester's lane):** in the `CHILD` runner of `publish-switch-owner.test.js`, stub
     `src/api/strfry/routerConfig` before the first PUT, for example a `require.cache` entry whose `applyPublishPolicy`
     records the call and resolves. Optionally assert it was called once per successful PUT. The router's real
     behaviour stays pinned by R6/R7. Also check whether any other suite calls `handlePutPublishPolicy` in-process;
     `git grep` finds only these two.

2. **`ui/src/pages/settings/RelaySettings.jsx:1056` and `:1090–1096` vs ADR § 5 (ADR:157) and § 3 (ADR:127): an `up`
   sync started from the page while local-only does nothing visible.**
   - The page starts every sync through `EventSource`. § 3 has the stream answer `409` JSON before any SSE header
     (`negentropySync.js:185`).
   - I checked in Chromium with the stream route mocked to answer that `409` body: the `EventSource` fires `error` with
     `readyState === CLOSED` and `e.data === undefined`.
   - The page's handler then takes the CLOSED branch: close, `setRunning(false)`, return. It had already cleared the
     output (`:1046`), so the owner presses Start and sees nothing at all: no output line, no error.
   - ADR § 5 promises that "a run answered `code: 'local-only'` shows the `error` as it is". The section's
     `UPLOADS_PAUSED` note explains uploads in general, but it doesn't make up for a Start button that does nothing.
   - The ADR contradicts itself here. That is a stop-and-escalate case (workflow 4 step 8), and a disclosure doesn't
     settle it.
   - **Asked change:** the Architect settles § 3 against § 5 in an ADR amendment, then Tester and Implementer follow
     with an X-test that starts an `up` sync while local-only and sees the skip text. Some options:
     - the stream route answers 200 SSE with an `error`/`done` event that carries `LOCAL_ONLY_SYNC_SKIP`;
     - the page checks `localOnly && dir === 'up'` before it opens the `EventSource`, and shows the skip;
     - or § 5 is amended to accept the section note as the only explanation, with the limitation recorded under
       Consequences.

### Non-blocking

1. **`test/tagging-pipeline-panel-source.test.js:528–539` (PS7), edited inside the `feat:` commit `bbfeaf894`
   (process).**
   - The edit is right on merits:
     - it allows exactly `localOnly={localOnly}`;
     - on the router line, and on the sync line beside `settings={settings}`;
     - ETL and schedule are still checked with no exception.
   - ADR § 5 requires the prop, so Phase 3 should have made this re-aim, as story 1's test plan did for PS8.
     `templates/adr.md:37` and workflow 4 put test edits in the Tester's lane, in their own `test:` commit. Disclosed
     in the commit body. Same class as assistant-outbox-relays #1, non-blocking 3.
2. **`52af75870`, `test/publish-switch-uploads.test.js:497` (process, correct).**
   - `test/test.js:16` sets `BRAINSTORM_RELAY_URL=wss://test-relay.com` for every suite. `getConfigFromFile` falls back
     to the environment, so K2's precondition (no relay URL) was false under the full gate.
   - Deleting the variable in the child's env makes the precondition true and weakens no assertion.
   - It is a Phase-4 edit, but in its own `test:` commit.
3. **`ui/src/pages/settings/RelaySettings.jsx:6–7`:** two import lines from `./PublishOutsideSwitch`.
   - ADR § 5 says "No new import in `RelaySettings.jsx` (test PS8)". PS8 passes because it compares specifiers, and no
     new module is imported.
   - Optional: merge them into `import PublishOutsideSwitch, { LOCAL_ONLY_UPLOAD_COPY } from './PublishOutsideSwitch';`.
4. **`src/api/openapi.yaml:5990–5991`:** only `/api/create-and-publish-kind10040` documents `localOnly`/`note`.
   `/api/publish-signed-kind10040` and `/api/publish-kind10040-event` aren't in the document at all, which is a
   pre-existing gap under `GAP_CEILING`. The ADR's "on the routes that gain them" is therefore met for one of three.
   Optional: add the two paths.
5. **`src/api/export/nip85/commands/publish-signed-kind10040.js:143–156`:** while local-only with no
   `BRAINSTORM_RELAY_URL`, the script exits 0 without a `✅` line, so the handler answers `500 "success unclear"` with no
   `localOnly` field. The note is only inside `details`. This is rare, because Docker instances always set the URL.
   Optional: treat the note as success, or answer `localOnly`/`note` on that branch.
6. **Test coverage:**
   - Restore (AC-2 names it) has no local-only test.
   - The `.mjs` publisher's relay narrowing is pinned only by a source sentinel (K5).
   - The ADR's two limitations (a hand-edit while running; a failed re-apply) are left untested on purpose, as the test
     plan records.
   - Optional: add a restore case to R4.
7. **`src/api/export/nip85/commands/kind10040.js:226–231`:** the policy for the answer is read after the child is
   spawned, not "when the request arrives" (ADR § 4). The child reads its own policy at start, so the window is
   negligible.
8. **`src/api/strfry/routerConfig.js:821`:** `applyPublishPolicy` passes `cloneState(state)` as `prev`. If strfry
   rejected the re-applied config, the rollback's `saveState(prev)` would write `router-state.json` with identical
   content. ADR § 2 says this path never writes it. The content is the same, so this is harmless.
9. **Ledger row `2026-12-03-public-kg-bundle-ignores-publish-switch`:** "the server still serves" it is true of
   `bin/control-panel.js:136/149/153` (`express.static(public)`). But OPEN.md row 68 records that on staging/prod the
   `/kg/` React assets fall back to HTML. Optional: qualify it ("served where the legacy assets resolve, e.g. local
   dev").

### The Implementer's three disclosures

1. **PS7 `LATER_PROPS` and the `BRAINSTORM_RELAY_URL` fixture fix:** both accepted on merits (non-blocking 1 and 2).
   PS7 is a process note: it belongs in Phase 3 and its own `test:` commit.
2. **The EventSource gap:** confirmed, and **blocking** (blocking 2). It is an ADR contradiction, not something the
   Implementer can disclose away.
3. **The four ledger rows: accurate.** I checked each claim:
   - `syncDCoSL.sh:20` runs `--dir both`, and `src/pipeline/batch/negentropySync.sh:13` passes no `--dir`. Neither has
     a caller: `git grep` finds only docs and `CODEBASE_ANALYSIS.md`, and `/api/negentropy-sync` runs
     `src/api/pipeline/batch/commands/negentropySync.js:66`, which is hard-wired `--dir down`.
   - `setup/strfry-router-tapestry.config` is referenced only by a negative test (`brains-launcher-repo.test.js:29`).
     `setup/strfry-router-install.config` is the bare-metal source (`bin/install.js:78`). Both hold `both` streams.
   - `publish_nip85_30382.js` is reached only from `publishNip85_deprecating.sh:65`, and nothing calls that script.
   - `public/kg/assets/index-DeRPuVlD.js` sends `["EVENT"` and never mentions `publish-policy`. See non-blocking 9
     for one nuance.

### Harness friction

1. When an ADR adds a side effect to an existing handler (here the PUT's router re-apply), neither the ADR's
   Phase-3 notes nor the test plan checked the suites that already call that handler in-process. Candidate `meta` row:
   a test-plan line, "list every suite that calls a handler whose side effects this ADR changes, and how each is
   isolated".
2. An ADR mandated a server answer (`409` JSON before any SSE header) that the page's existing client (`EventSource`)
   cannot read, while promising the page shows it. The Architect's checklist could ask "which client consumes this
   answer, and can it read it?"

## Verdict

**CHANGES_REQUESTED**

Two blocking issues:
1. Story 1's suite now restarts the live router and rewrites its config when run where the router's files exist.
2. The page shows nothing for a skipped `up` sync, against ADR § 5.

The server-side work is otherwise sound and matches the ADR. The router, sync and kind-10040 paths obey the policy at
their chokepoints, and saved state is preserved.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. _(Not applicable: CHANGES_REQUESTED.)_
- [ ] Completion detection: not applicable until PASS.

---

# Round 2

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-03
**Diff:** `git diff f23050a30..HEAD` (HEAD `e85239ab1`; three commits: ADR Amendment 1 `f9f9f329c`, tests `ec63c369f`, fix
`e85239ab1`). I read the whole story diff `a0ad0577f..HEAD` only for context; round 1 audited it.
**Contract:** ADR `0002` Amendment 1 (`decisions/publish-switch/0002-uploads-run-download-only-while-local-only.md:224–283`),
and the test plan's "Round 2" section (`2-router-and-syncs-obey.test-plan.md:138–177`).

## Quality gates (run by reviewer, not trusted)

- [x] `npm test` was run on this worktree at `e85239ab` (clean tree). `npm run gate:status`:
      `20261203T141045Z-18586-c1a2 started 2026-12-03T14:10:45.644Z on e85239ab — FAIL, exit 1, 9207 passed, 60 failed, 650 skipped, 494/494 suites`.
      11 suites failed, and all of them are on the known list. None comes from this branch:
  - **Known environmental (9):** `router-stream-limit-on-connect`, and the eight `operations/export/*` suites (micromark).
  - **Live stack on :7778, which serves the main checkout (2):**
    - `firmware-concept-elements-sets` failed H1–H4 against `CONTAINER_BASE` `127.0.0.1:7778`, and ES8/EB3.
    - `site-trust-signals` failed H3, `GET /robots.txt` on `localhost:7778`.
    - The story's diff touches no firmware, concept or trust file.
  - In the same run every suite near this change passed:
    - `publish-switch-uploads` 24/0 and `publish-switch-owner` 30/0;
    - `sync-panel-tag-filters` 20/0, `negentropy-sync-presets` 95/0, `negentropy-sync-access` 10/0 and
      `negentropy-sync-input` 5/0;
    - `strfry-router-saved-state` 32/0, `router-config-reload-in-place` 41/0, `strfry-router-owner-gate` 10/0,
      `strfry-router-value-hardening` 14/0 and `strfry-router-first-boot-config` 3/0;
    - `tagging-pipeline-panel-source` 44/0, `openapi-coverage` 13/0, `global-publish-gate` 8/0,
      `honest-publish-reporting` 10/0 and `honest-publish-reporting-ci-guard` 5/0.
- [x] Suites I ran alone:
  - `node test/publish-switch-uploads.test.js`: **24 passed, 0 failed**.
  - `node test/publish-switch-owner.test.js`: **30 passed, 0 failed**.
  - `tagging-pipeline-panel-source` 44/0/0, `strfry-router-saved-state` 32/0/0, `router-config-reload-in-place` 41/0/0,
    `negentropy-sync-presets` 95/0/0, `global-publish-gate` 8/0, `honest-publish-reporting` 10/0/0,
    `openapi-coverage` 13/0/0, `strfry-router-owner-gate` 10/0/0, `negentropy-sync-access` 10/0/0,
    `negentropy-sync-input` 5/0/0.
  - `sync-panel-tag-filters` through `run()`: `{"pass":20,"fail":0}`.
- [x] **Round 1's container simulation, on the current suite.** I ran
      `SIM_LOG=… NODE_OPTIONS="--require …/sim-container.js" node test/publish-switch-owner.test.js`. The result was
      30/0, and the simulation log has **0 lines**: no config write and no `supervisorctl` call.
  - **Positive control.** I made a scratchpad copy of the suite with only `require.cache[routerId] = routerStub;` removed
    and ran it under the same preload. It gave **18 passed, 12 failed**, and the log has **15 lines**:
    - four `supervisorctl status` and four `supervisorctl restart` calls, from two child processes;
    - a write of an uploading config (`upStream dir = "up"`, `bothStream dir = "both"`);
    - a write of a download-only config.
  - So the simulation still detects the router being reached, and the real suite doesn't reach it. This also confirms
    the test plan's claim "With the stub line removed, the suite fails 12 tests".
- [x] Playwright:
  - I rebuilt the UI (`cd ui && npm run build`, about 10 m 43 s under the gate's load). The `vite preview` on :4179 has
    this worktree's `ui/` as its cwd. It serves `index-CxxfrJa8.js`, which contains the new `skipped` listener.
  - My first run failed in `tests/global-setup.js:27` (`page.goto … networkidle`, 30 s timeout) while the full gate was
    loading the machine. No test ran.
  - After the gate finished, the same command gave **14 passed**: X0–X5, and story 1's W0–W7.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI build above succeeded.)

## Round-1 blocking items

1. **Story 1's suite reached the real router re-apply. Resolved.**
   - `test/publish-switch-owner.test.js:100–109` puts a recorder into `require.cache` for the resolved
     `src/api/strfry/routerConfig.js` before the child requires anything from `src/`.
   - The recorder is a Proxy, and any key except `applyPublishPolicy` throws when called. So a later handler that
     reached another router function would fail loudly instead of going through to the real module.
   - `:134` and `:159` assert that the cache entry is still the stub at the end of every child, in every scenario.
   - E6 (`:311–317`) shows the stub is what the handler reached: two successful PUTs record 1 call each, and a 400 and a
     500 record 0 each. The 20 ms wait (`:126`) covers the handler's `Promise.resolve().then(...)`
     (`src/api/publish-policy/index.js:97–100`), which is a microtask.
   - `git grep` finds `handlePutPublishPolicy` and `applyPublishPolicy` in only two test files: this suite, and story
     2's own `publish-switch-uploads`. R7 in that suite keeps the real module, with redirected paths and a stubbed
     `exec`, as Amendment 1 item 2 says.
   - The simulation evidence above shows the fix, and the control shows the check would catch a regression.
2. **A skipped `up` sync showed nothing on the page. Resolved.**
   - **Server.** `src/api/strfry/negentropySync.js:185–191` matches Amendment 1 item 1:
     - it answers `200` with the same SSE headers as a real run;
     - it writes one `event: skipped` whose data is `localOnlyAnswers().skipBody`;
     - it ends the response.
   - The skip check still comes after the relay check (`400`) and the busy check (`409`), and before
     `buildCommand`/`spawn`/`activeSync =`. So nothing spawns and the slot stays free.
   - The POST (`:99`) and `runStrfrySync` (`:330`) are unchanged, as the amendment requires.
   - **Page.** `ui/src/pages/settings/RelaySettings.jsx:1070–1080` handles `skipped`:
     - it closes the `EventSource` first;
     - then it calls `setRunning(false)`;
     - then it shows `data.error` through `setError`, which renders at `:1249–1256`, and as an error line in the
       output.
   - The amendment names the event `skipped` rather than `error`. That keeps it out of the page's `error` listener
     (`:1102`), which also receives `EventSource`'s own connection errors.
   - **Tests.**
     - S3 (`test/publish-switch-uploads.test.js:413–428`) checks `200` and `text/event-stream`, exactly one `skipped`
       event with the exact body, `ended`, no spawn, and status `active` false afterwards.
     - X5 (`tests/brainstorm/publish-switch-uploads.spec.js:177–193`) loads `presetUp`, presses Start against a mocked
       `skipped` stream, and finds `LOCAL_ONLY_SYNC_SKIP` on the page with the Start button back. After 4 s, which is
       longer than Chromium's 3 s reconnect delay, the stream was requested only once.
     - X5's copy matches the server's constant. It is the same string S3 compares against `SYNC_SKIP`.
   - **Docs.**
     - `src/api/openapi.yaml:4032` documents the `skipped` event. `:4038–4039` drops `local-only` from the `409`, and
       `:4041` lists the events.
     - `docs/CONFIGURATION.md:31` adds "the streaming sync sends that as one `skipped` event, which the page shows".
     - O1 pins the openapi change.
   - `git grep` finds no other client of `/api/strfry/negentropy-sync/stream` outside `RelaySettings.jsx` and tests,
     apart from the stale `public/kg/` bundle that round 1 already ledgered. So nothing else depended on the old `409`.

## What round 2 adds

- **ADR.** Amendment 1 resolves round 1's § 3 / § 5 contradiction in the direction the owner chose ("Send it as an
  event"). It marks the superseded § 3 line in place (`ADR:127–128`) and points § 5 at the amendment (`ADR:159`). It
  keeps the busy-slot `409` out of scope, which is correct: that behaviour predates this story.
- **Scope.** Nine files, every one named by Amendment 1 or its test list. There are no new dependencies and no new
  tooling.
- **Lanes.** The test changes are in their own `test:` commit (`ec63c369f`), ahead of the `fix:` commit (`e85239ab1`).
  The `fix:` commit touches no test file. Story 1's suite was edited in the Tester's lane, as Amendment 1 item 2 says.
- **Things tests can't catch.**
  - No 64-hex literal and no SBA pubkey on any added line.
  - No `console.log`, `debugger`, TODO, FIXME or `.only(`.
  - No commented-out code.
  - The `skipped` handler closes the `EventSource` before the server's end could start a reconnect, which X5 pins.
  - The `catch {}` around `JSON.parse` follows the existing listeners' pattern.
- **Concept graph.** No concept definitions or handles changed, so no firmware reinstall is needed.

## Findings

### Blocking

None.

### Non-blocking

1. **`engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.test-plan.md:36`** still says "a stream `up`
   answers 409 with the same body and sends no SSE". The "Round 2" section (`:141–147`) supersedes it, but unlike the
   ADR's `:127` it has no inline "replaced by" marker. A reader of the S-class list alone gets the old contract.
   Optional: add the same marker.
2. **`test/publish-switch-uploads.test.js:427`:** the free-slot check `if (status.body && status.body.active)` passes
   vacuously if the status step returns no body. Today `handleNegentropySyncStatus` always answers JSON synchronously,
   so this doesn't weaken anything now. Optional: assert `status.body && status.body.active === false`.
3. **The page still says nothing when the slot is busy (`409`).** The amendment says so explicitly and records it as
   not this story's (`ADR:251–252`). This is noted only so the gap isn't mistaken for an oversight. Candidate intake row
   if the owner wants it fixed.

Round 1's non-blocking notes 1–9 stand as written; the owner left them out of this round. Round 2 does not make any of
them worse.

### Harness friction

1. With the full gate running on this 8 GiB machine, the Playwright global setup (`tests/global-setup.js:27`,
   `page.goto(baseURL, { waitUntil: 'networkidle' })` with a 30 s timeout) timed out before any test ran. The UI build
   alone took more than 10 minutes. Running the browser specs after the gate, not alongside it, avoided both. Candidate
   `meta` note for the review-phase brief: "run Playwright after `npm test` finishes, not concurrently".

## Verdict

**PASS**

Both round-1 blocking items are resolved as Amendment 1 specifies, and I verified each by running it myself: the
container simulation with a positive control for item 1; S3, X5 and the openapi check for item 2. The round-2 diff stays
inside the amendment and adds no new problem.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place (by the session, in this commit).
- [x] Completion detection: both stories in `engineering-team/audits/publish-switch/book.md` are Done, and together they
      cover each line of its acceptance frame, so the book looks complete. `/close-book` is offered to the owner, not run.
