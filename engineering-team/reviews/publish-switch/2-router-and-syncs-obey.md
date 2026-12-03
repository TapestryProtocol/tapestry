# Review: Story 2 — The router, the syncs and the legacy kind-10040 routes obey the switch

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-03
**Diff:** `git diff a0ad0577f..HEAD` (HEAD `52af75870`; five commits: ADR `e16ed40b9`, failing tests `d5fda35f7`,
implementation `bbfeaf894`, ledger rows `f811783fa`, fixture fix `52af75870`)
**Story:** `engineering-team/stories/publish-switch/2-router-and-syncs-obey.md`
**ADR:** `engineering-team/decisions/publish-switch/0002-uploads-run-download-only-while-local-only.md`
**Test plan:** `engineering-team/stories/publish-switch/2-router-and-syncs-obey.test-plan.md`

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
