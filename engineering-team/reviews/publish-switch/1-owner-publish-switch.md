# Review: Story 1 — The owner's switch for publishing to outside relays

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-02
**Diff:** `git diff e2cc19b51..HEAD` (commit `edfd982f7`; four commits: story `d553aecd5`, ADR `a1bd52ee3`, failing tests `d0563407b`, implementation `edfd982f7`)
**Story:** `engineering-team/stories/publish-switch/1-owner-publish-switch.md`
**ADR:** `engineering-team/decisions/publish-switch/0001-the-owners-switch-lives-in-settings-json.md`
**Test plan:** `engineering-team/stories/publish-switch/1-owner-publish-switch.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [x] `npm test` was run on this worktree at `edfd982f`. `npm run gate:status`:
      `20261203T050858Z-55829-466b started 2026-12-03T05:08:58.692Z on edfd982f — FAIL, exit 1, 9227 passed, 88 failed, 569 skipped, 493/493 suites`.
      19 suites failed. I traced each one, and none of the failures comes from this diff:
  - **`micromark` is not installed** (package.json:79 pins 4.0.2, but it is absent from this worktree's and the main
    checkout's `node_modules`). This accounts for `operations/export/{markdown-links, nostr-agent-through-cli,
    nostr-letters, nostr-links, nostr-own, nostr-send, nostr-shared-concepts, nostr}`. Every failure message names
    `Cannot find package 'micromark'`, except nostr-send ES8 ("got 0" letters). ES8 fails as a consequence: the export
    itself failed. **Caveat:** these suites do exercise the changed `src/operations/catalog/export/nostr.js` and the
    reader (ES15 drives `BRAINSTORM_PUBLISH_LOCAL_ONLY=true`). So that path is unverified locally; CI (`stack-free`,
    `npm ci`) must be green on them. The change there is one reason string (`nostr.js:344`), and ES15 asserts only that
    the reason is a non-empty string.
  - **The live stack on :7778 runs the main checkout.** `docker inspect` shows no worktree bind-mount, and the container
    has no `PublishOutsideSwitch.jsx`. Affected: deploy-safety-status H5, relationship-primitives H8,
    event-less-create-set, break-a-goal-into-pieces, adoption-candidates-queue, trusted-dictionary, unified-tag-index.
    unified-tag-index failed again alone: `/api/tags/index` took 27 s on the stack and the test read `null`. None of
    these suites names a changed file. break-a-goal's only matches are negative source sentinels on goal files this
    diff does not touch.
  - **`router-stream-limit-on-connect`:** BSD `sed` ("invalid command code f"), one of the known environmental nine.
  - **Load-dependent, green alone:** `operations/lifecycle/migrate-job` 6/0, `site-trust-signals` 28/0,
    `event-tagging-read-viewer-stance` 12/0.
- [x] Suites run by me:
  - `node test/publish-switch-owner.test.js`: 29 passed, 0 failed.
  - `node test/global-publish-gate.test.js`: 8/0.
  - `node test/honest-publish-reporting.test.js`: 10/0/0 skipped.
  - `node test/assistant-publish-relays.test.js`: 39/0/0.
  - Through `run()`: `assistant-setup-state` 27/0, 1 skipped (H1 is live-only); `assistant-duty-menu-check` 65/0;
    `tagging-pipeline-panel-source` 44/0; `openapi-coverage` 13/0.
  - **`process.env` is byte-identical after `require` and after `run()`** for all of the above, including
    publish-switch-owner, global-publish-gate and assistant-publish-relays.
- [x] Playwright: `BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4179 npx playwright test tests/brainstorm/publish-switch.spec.js --project=chromium --reporter=line`
      gave **8 passed** (W0–W7).
  - The brief said :4179 was serving, but nothing was listening. I started
    `vite preview --outDir ../dist --port 4179` from this worktree's `ui/`.
  - `dist/index.html` (21:43:37) is newer than every changed UI source (latest 21:42:59), so the build is current.
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

## Spec adherence

| AC | Verified by | Result |
|---|---|---|
| AC-1 the switch, confirmation copy, GET answers at once | W1–W3, W5, W7; U1–U3; E1, E2, R5 | pass |
| AC-2 settings.json wins either way; never-set = today | R1–R3, R5, R6, E3; restore covered by location only (test plan says so) | pass |
| AC-3 only the owner, every route | A1, A2 (real `authMiddleware`), S1, S2, W4; also checked every `updateOverrides`/`resetOverride` caller in `src/` (admin, assistant nip05, duties, grapevine prefs, `_identity.js`): none can write `publishPolicy` | pass |
| AC-4 server publishes obey at once | P1 (dlist), P2 (no other src file names the variable), P3, R5 | pass |
| AC-5 browser re-reads, fails closed, report says kept here | B1–B4; `git grep` over `ui/src`: the only socket outside `publishToRelays` is a read-only REQ in `SearchPreferences.jsx:48` | pass |
| AC-6 Assistant page link, owner only, no switch | U4; `ProfileChecklist.jsx:251` keyed on `row.reason === 'local-only-mode'`, the same row `panelLine` draws the line from | pass |

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [~] Nothing was added beyond the story, except one unapproved string (non-blocking 2).

## ADR adherence
- [x] The changed files match the Implementation notes exactly. `deploy/launcher/**`, `defaults.json` and `styles.css`
      are untouched. No package.json change.
- [x] Reader order (§ 1 rows 1–5): `src/api/publish-policy/index.js:21-43`. The PUT order (§ 2 rows 2–4) is at `:61-92`.
      The general-route refusal comes first in both handlers: `settingsApi.js:135-138`, `:192-194`.
- [x] Route table: `routeAccess.js:364` has `OWNER_ONLY_ACTION`. The JSON body comes from the global parser
      (`bin/control-panel.js:124`).
- [x] Documented deviations:
  - The relay row is `skipped (<reason>)` rather than the ADR's "skipped — …". The test plan aligned it with the house
    `relayLine` format.
  - `isExternalPublishAllowed({ why })` is a small internal API addition that serves § 4's `gate` field.
- [x] No new dependencies.

## Concept-graph integrity
- [x] No concepts touched; handles N/A.
- [x] Firmware reinstall: not needed (ADR Consequences).
- [x] N/A — no concept orientation involved.

## Things tests can't catch
- [x] No secrets. Fixture keys are only `'bb'.repeat(32)` and the like. No SBA pubkey literal.
- [x] No new debug logging. The `console.info` in `nostrPublish.js` replaces an existing one.
- [x] No commented-out code.
- [x] Error paths:
  - A corrupt file fails closed (R4, E1, E5, W6).
  - A PUT never clobbers a corrupt file.
  - See non-blocking 4 for the edges.
- [x] Concurrency: `settings.json` read-modify-write without a lock is the existing pattern for all its writers. It is
      not made worse here.
- [x] Security:
  - Owner-only is enforced in the route table before the handler.
  - The body shape is checked exactly.
  - A cross-site form cannot send a JSON `PUT`, and a urlencoded body fails the boolean check (400).
- [ ] **Documentation accuracy:** four operator/dev docs now state the opposite of what this diff does. See blocking 1.

## House rules check
- [x] Concept Graph API authority respected (N/A).
- [x] No new lint/typecheck/build tooling.

## Changes to existing suites — does each keep its intent?

- **`test/global-publish-gate.test.js`** keeps its intent.
  - The fail-open contract is turned around, as ADR § 4 / Consequences ordered, and now also pins "no module cache".
  - The relaxed `getConfigFromFile(…, 'false')` regex loses nothing: the default is now asserted by behavior (R1 `env
    unset → default, false`), which is stronger than a source regex.
- **`test/honest-publish-reporting.test.js`** keeps its intent and is now more honest.
  - B1–B5 drive the real `publishToRelays` and only passed before because the gate failed open on Node's unresolvable
    relative fetch. They now answer the policy as explicitly open, and every other fetch goes to the real one.
  - G1 still proves gate-on with no socket, in its own process.
  - Minor: `global.fetch = realFetch` (`:366`) is restored after the loop rather than in a `finally`. That is harmless,
    since each test's throw is caught.
- **`test/tagging-pipeline-panel-source.test.js` PS8** keeps its intent. It allows exactly one named extra import,
  `./PublishOutsideSwitch`, citing ADR § 3, and any other new import still fails.
- **`test/fixtures/openapi-known-gaps.json`**: removing `GET /api/publish-policy` is required. The route is now
  documented, and openapi-coverage C3 enforces that the list shrinks.
- **The `TAPESTRY_SETTINGS_PATH` pin** (global-publish-gate, assistant-publish-relays, assistant-duty-menu-check,
  assistant-setup-state) keeps its intent.
  - It is set inside `run()` and restored in `finally`. I verified `process.env` is unchanged after load and after run.
  - The pin takes effect because the gate runs each suite in a fresh process (`test/test.js` header). `settings.js`
    therefore first loads inside `run()`, after the pin.

## Findings

### Blocking

1. **The operator and developer docs now contradict the shipped behavior on a privacy control.** None of these is in the diff:
   - **`docs/CONFIGURATION.md:32`** says "The value is read from `process.env` first, then `/etc/brainstorm.conf`". It
     is now `settings.json` first (ADR § 1), and the owner's value wins.
   - **`docs/CONFIGURATION.md:42`** says "The client fails **open**: if it can't read the policy, it publishes
     externally". It now fails closed (ADR § 4).
   - **`docs/CONFIGURATION.md:14,18-23`** describe the variable as the whole control. They don't mention the switch or
     that it overrides the variable.
   - **`docs/DEVELOPMENT.md:23-36`** tells developers to set `BRAINSTORM_PUBLISH_LOCAL_ONLY=true` so their dev key never
     reaches public relays, "(the client fails open…)". On a box where the owner switch was ever used (`source:
     owner`), that variable now does nothing, and a developer following this page would publish with their dev key to
     the live network. Irreversible. The doc's own `curl` check would show `allowExternalPublish: true, source: "owner"`
     only if they read the new field.
   - **`OPERATIONS.md:429`** says "`BRAINSTORM_PUBLISH_LOCAL_ONLY=true` … every publish path stays on that deployment's
     local strfry — nothing reaches public relays". That is no longer true once the owner turns the switch on, and
     still not true of the router and syncs until story 2.
   - **`OPERATIONS.md:431`** says "client-side and fail-open (an unreadable policy publishes externally)". Both halves
     are now wrong: the guard is server-side too, and it fails closed.
   - **`deploy/RUNBOOK.md:25`** says "A brain keeps its value…". The launcher line is now only the starting point
     (ADR `brains-launcher/0002`, this ADR's Consequences). The runbook should say the owner's switch wins once used.

   **Asked change:** update these passages, in this story, to match ADR publish-switch/0001:
   - the read order (unreadable settings.json, then the owner's switch, then env, then conf, then default);
   - the Settings → Relays switch, which wins once used;
   - the variable as the starting point only;
   - the browser failing closed;
   - `source` in the `GET` answer, so the verify step can show *why*;
   - for DEVELOPMENT.md: if the switch has been used, the env line no longer decides. Check `source` and use the
     switch.

   Keep the "router and syncs not yet covered (story 2)" caveat where the docs claim "every publish path". The docs
   were not in the ADR's file list, so the Implementer followed the ADR. They are still the change's to fix: nothing in
   story 2 would correct "fails open".

### Non-blocking

1. **`ui/src/pages/concepts/ConceptDetail.jsx:129-130`, `ui/src/pages/grapevine/TreasureMapRelayPresence.jsx:183`.** These
   callers of `publishToRelays` still say "external publishing is off" for both gates. That includes `gate:
   'unreadable'`, when the policy simply couldn't be read. AC-5 is met through the tagging report, and these still say
   "kept local". *Optional:* use `r.gate` the way `describeTaggingPublish` does.
2. **`ui/src/pages/settings/PublishOutsideSwitch.jsx:23,102`.** `loadFailedPrefix` ("Couldn't read this instance's
   publish setting: ") is copy that ADR § 3 did not approve. It is a sensible designed error state for a failed GET,
   which the ADR doesn't cover. `readReason` (`:30`) also falls back to `body.message`, which § 3 doesn't name.
   *Optional:* record both in the ADR or test plan so the copy is pinned. No test currently covers the GET-failure
   state.
3. **`PublishOutsideSwitch.jsx:37,101`.** While `useAuth()` is still loading, `user` is null, so the owner briefly sees
   "Only the owner can change this." and a disabled box. *Optional:* hold the owner/admin line until auth has loaded.
4. **Edges of the reader** (`src/api/publish-policy/index.js:23-24`):
   - A `settings.json` that parses to a non-object (`null`, `[]`) counts as "not set" rather than "unreadable". It falls
     through to env/conf and so may publish outside. Remote edge; ADR § 1 is silent on it.
   - Once `settings.json` is corrupt, the owner has no in-UI recovery: the PUT refuses with 500, as designed. A shell is
     needed. *Optional:* an OPEN.md row for a recovery path or a runbook note.
5. **Epic inventory gap, not this story's to fix.** `src/algos/nip85/publish_nip85_30382.js:382-409` fans out to
   damus/nostr.band/primal/nos.lol without asking the policy.
   - It is reachable only through `src/algos/nip85/publishNip85_deprecating.sh`, which nothing references, and it
     refuses to run for an owner with their own Assistant (`:361-364`).
   - Story 2's out-of-scope list names other orphaned scripts but not this one. *Optional:* add it to story 2's
     inventory or give it an OPEN.md row, so "local-only means nothing leaves" is complete.
6. **AC-2 "survives a launcher restore"** is covered by where the value is stored, not by a drill (the test plan says
   so). A smoke on a launcher brain before the G6.7 PR merges would close it.
7. **The export path is unverified locally.** `operations/export/*` can't run without `micromark`. Confirm the CI
   `stack-free` job is green on them before merge.

### Harness friction
1. The brief said a `vite preview` was serving on :4179. Nothing was listening; the Reviewer started one.
2. `micromark` (package.json:79) is missing from this worktree's and the main checkout's `node_modules`. Nine export
   suites can't run locally, including ones covering a file this story changed. Either an OPEN row is needed, or a note
   in the "known environmental" list that it hides real coverage.
3. The test plan's Phase-4 list of environmental failures doesn't match this run's. This run adds unified-tag-index,
   break-a-goal-into-pieces, adoption-candidates-queue, migrate-job, site-trust-signals and
   event-tagging-read-viewer-stance, and drops tag-detail AC-7 and tl-publication. The live-stack set varies with load
   and with what the main checkout holds, so a per-run list in a test plan goes stale at once.
4. The test plan reports assistant-setup-state at "28 passing". It is 27 passed plus 1 skipped (H1, live-only). Not a
   regression.

## Verdict
**CHANGES_REQUESTED**

The code, the tests and the ADR line up. All six ACs have passing tests that I ran myself (Node 29/0, browser 8/0, and
the changed older suites all green with `process.env` unchanged). Every full-gate failure traces to the environment.
The single blocking issue is documentation: `docs/CONFIGURATION.md`, `docs/DEVELOPMENT.md`, `OPERATIONS.md` §9.0 and
`deploy/RUNBOOK.md:25` now state the old precedence and a fail-open browser for a privacy control. DEVELOPMENT.md in
particular would lead a developer who has used the switch to publish with their dev key to the live network while
believing the env line protects them. Fix those passages (blocking 1). The code needs no change for a PASS.
