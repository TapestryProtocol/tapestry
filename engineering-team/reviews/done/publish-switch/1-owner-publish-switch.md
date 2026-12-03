# Review: Story 1 — The owner's switch for publishing to outside relays

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-02
**Diff:** `git diff e2cc19b51..HEAD` (commit `edfd982f7`; four commits: story `d553aecd5`, ADR `a1bd52ee3`, failing tests `d0563407b`, implementation `edfd982f7`)
**Story:** `engineering-team/stories/done/publish-switch/1-owner-publish-switch.md`
**ADR:** `engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md`
**Test plan:** `engineering-team/stories/done/publish-switch/1-owner-publish-switch.test-plan.md`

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

## Round 2

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-03
**Diff judged:** `git diff d10683115..db67f7f16`, the round-1 fixes: 7 files, +45/−24. The whole change, `git diff e2cc19b51..HEAD`
(37 files), was rechecked for scope.

### Quality gates (run by reviewer)

- `node test/publish-switch-owner.test.js`: 29 passed, 0 failed.
- `node test/global-publish-gate.test.js`: 8/0.
- `node test/honest-publish-reporting.test.js`: 10/0/0 skipped.
- `openapi-coverage` through `run()`: 13/0/0.
- Playwright `tests/brainstorm/publish-switch.spec.js` (chromium, against :4179): **8 passed** (W0–W7).
  - The :4179 `vite preview` (pid 57173) has its cwd in this worktree's `ui/` with `--outDir ../dist`.
  - `dist/index.html` (23:54:08) is newer than the three edited JSX files (23:53:19).
  - The built bundle `dist/assets/index-fye4rNVL.js` carries the new "publish setting couldn't be read" copy.
- Full `npm test`, rerun because about 36 suites read files the round-2 diff touches. `npm run gate:status`:
  `20261203T055827Z-77878-12a4 started 2026-12-03T05:58:27.181Z on db67f7f1 — FAIL, exit 1, 9335 passed, 125 failed, 421 skipped, 493/493 suites`.
  29 suites failed. One of them is real and comes from this branch:
  - **`harness-lint`: 82 passed, 3 failed (rerun alone).** `bash scripts/harness-lint.sh` names it:
    `VIOLATION L14 engineering-team/stories/done/publish-switch/1-owner-publish-switch.md — 1 line(s) record gate verdicts in a judge-read artifact`.
    It passed in round 1 at `edfd982f`. See blocking 1.
  - `operations/export/*` (8 suites): `micromark` is still missing. Same as round 1, non-blocking 7 still stands.
  - `router-stream-limit-on-connect`: BSD `sed`, as in round 1.
  - Live stack on :7778, which serves the main checkout:
    - The failures read `fetch failed`, `docker exec … curl` errors, timeouts, an empty graph ("expected many concepts; got 9"),
      a corpus with no live goals, and leftover fixtures ("already exists").
    - The suites: unified-tag-index, relationship-primitives-probe, event-less-create-set, tapestry-per-concept-detail-views,
      break-a-goal-into-pieces, attach-the-world, the-proposal-loop, teach-it-what-matters,
      return-the-four-on-every-read-surface, show-the-four-on-the-goal-screens-that-already-exist,
      publish-time-default-stamping, concept-count-canonical, list-headers-my-assistant-disposition.
    - `state-on-concept-page`, rerun alone: 18/1/1. Only H5 fails, on the live adoption-queue read timing out. Its
      ConceptDetail source checks pass.
    - `tl-certainty-method`, rerun alone: 4/3. L0 refuses because the live stack answers
      `{"success":true,"allowExternalPublish":true}`. That answer has no `source` field, which is direct proof the stack
      runs the main checkout's code.
    - `customize-pin-curation-publish`, `most-pinned-tag-index-publish`, `tag-detail-curated-view-and-pin-polish` and
      its `-publish` twin POST to the :7778 stack. They ran 145–936 s each under full-gate load and recorded no
      failure messages. Run alone, `most-pinned-tag-index-publish` gives 0/0/8 skipped. None of them reaches the
      round-2 diff, because the stack does not serve this worktree.

### Round-1 items

- **Blocking 1, docs contradicting the code: resolved.** Each rewritten claim was re-derived from the code, not
  recognised as round-1 wording:
  - **Read order.** `docs/CONFIGURATION.md:20-24` matches `src/api/publish-policy/index.js:30-44` row for row.
  - **Missing vs corrupt file.** A missing `settings.json` gives `{}` (`src/config/settings.js:66-68`). A file that
    can't be parsed throws, and the reader returns `unreadable`.
  - **Conf file.** `getConfigFromFile` reads `/etc/brainstorm.conf` (`src/utils/config.js:19`).
  - **The switch wins once used, and the variable is only a starting point.** Matches ADR § 1 and its Consequences.
  - **Owner or direct-local only.** `routeAccess.js:364` `OWNER_ONLY_ACTION` is the `'owner-only'` tier, as ADR
    § 2 describes.
  - **`/api/settings` refuses `publishPolicy`.** `settingsApi.js:73-76` holds the refusal. Both the update and the
    reset return 403 (`:135-138`, `:192-194`).
  - **No restart needed.** `getOverridesStrict` and `getConfigFromFile` both read the file on every call.
  - **The browser fails closed.** `ui/src/utils/nostrPublish.js:101-115,171-175`: only `allowExternalPublish === true`
    opens the gate.
  - **Response shape.** The `curl` examples match `policyAnswer()`'s key order.
  - **Placement.** "At the top of Settings → Relays" matches `RelaySettings.jsx:2300-2301`.
  - **What doesn't obey yet.** `CONFIGURATION.md:31`, `OPERATIONS.md:431` and `DEVELOPMENT.md:38` all say the
    router, syncs and legacy kind-10040 routes don't obey yet. That matches story 2's inventory and the ADR's
    "Still not covered" Consequence.
  - **Launcher runbook.** `deploy/RUNBOOK.md:25` now calls the launcher value the starting setting.
  - **Who obeys.** `git grep isPublishLocalOnly -- src` confirms DList curation, `export nostr` and the Assistant's
    publishers. One publisher is missing from the list, see non-blocking A.
  - **The dangerous DEVELOPMENT.md passage is fixed.** It now leads with the switch and says the env line stops
    deciding once the switch is used (`:23-25`).
- **Non-blocking 1, wording when the policy is unreadable: resolved.**
  - `ConceptDetail.jsx:129-134` and `TreasureMapRelayPresence.jsx:184-187` now branch on `gate === 'unreadable'`.
  - `publishToRelays` returns that field (`nostrPublish.js:175`).
- **Non-blocking 3, the "Only the owner" flash: resolved.**
  - `PublishOutsideSwitch.jsx:102` holds the line until `useAuth().loading` is false.
  - `AuthContext.jsx:29` starts `loading` true and exposes it at `:207`.
  - The checkbox is still disabled while auth loads, which is correct.
- Non-blocking 2 and 4–7 were not addressed and remain optional. Number 7 (export path unverified locally) still
  applies.

### Scope check of the whole change

`git diff --stat e2cc19b51..HEAD` lists the round-1 file set plus the seven round-2 files. Nothing else was added. No
`package.json` change, no new tooling, no SBA literal, no debug logging, no concepts touched.

### Findings

#### Blocking

1. **`engineering-team/stories/done/publish-switch/1-owner-publish-switch.md:97` turns `harness-lint` red, which also turns
   CI's required `npm test` red.**
   - The line reads ``- Review: `…/1-owner-publish-switch.md` (round 1: CHANGES_REQUESTED — the publish-policy docs contradict the code)``.
   - It matches L14's pattern for a round word on the same line as CHANGES_REQUESTED (`scripts/harness-lint.sh:375`).
     Under ADR harness-gate-integrity/0002, verdict history lives only in the run journal, not in a story.
   - The text came in with the round-1 review commit `d10683115`. At `edfd982f` the line was "(filled in after Review
     phase)" and `harness-lint` was green.
   - `.github/workflows/test.yml:51` runs `npm test`, and `test/registry.js:147` includes `harness-lint`, so the branch
     cannot merge with this line as it is.
   - **Asked change:** drop the parenthetical, leaving ``- Review: `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` ``.
     Then rerun `bash scripts/harness-lint.sh`, expecting 0 violations, and the harness-lint suite, expecting 85/0.
   - This can go in the same commit that applies the round-3 bookkeeping. No code or doc change is needed.

#### Non-blocking

A. **`docs/CONFIGURATION.md:29`** lists the server publishers that ask `isPublishLocalOnly()` but omits the Assistant's
   **self-Map**.
   - `src/api/assistant/selfMapPublish.js:102,218,278` obeys the policy. `/api/sba/self-map` obeys it too, through
     `createSelfMapHandler` (`src/api/sba/index.js:24`).
   - The ADR's own inventory names `selfMapPublish.js:102`.
   - The omission errs on the safe side, saying less obeys than does. It is still confusing next to `:31`'s "the
     legacy kind-10040 routes … still send outside", because the self-Map is itself a kind 10040.
   - *Optional:* add "self-Map", or word the list as "including".
B. **`docs/DEVELOPMENT.md:35`.** The verify example comes right after the env-variable path but shows
   `"source":"owner"`. Someone who followed the env path would see `"configuration"`.
   - *Optional:* show both answers, or explain `source` in one line as CONFIGURATION.md:52 does.
C. **`docs/DEVELOPMENT.md:38`** names the router and syncs as not yet obeying, but not the legacy kind-10040 routes,
   which `CONFIGURATION.md:31` and `OPERATIONS.md:431` both name.
   - Minor, since a dev box rarely uses the legacy pages.
D. **`ConceptDetail.jsx:130-131` and `TreasureMapRelayPresence.jsx:185`.** The new "this instance's publish setting
   couldn't be read" strings are copy that ADR § 3 doesn't pin, and no test covers them.
   - This is the same class as round-1 non-blocking 2. *Optional:* record them with it.

#### Harness friction

1. **Review bookkeeping put verdict text in a judge-read artifact.** The step that filled in the story's "Linked
   artifacts → Review" line wrote the verdict into it, and the gate caught it as L14 one round later. Neither the
   reviewer role nor workflow 5 warns that the story's Review link must carry no verdict or round text.
   - Suggested home: an OPEN.md `meta` row, or one sentence in `workflows/5-review.md` § "On PASS".
2. The live-stack set of environmental failures changed again: 29 suites this run against 19 in round 1, on the same
   machine and stack. That supports round-1 friction 3: a per-run list goes stale at once.

### Verdict
**CHANGES_REQUESTED**

The round-1 blocker and both chosen non-blocking items are resolved. Every rewritten doc claim checks out against the
code and the ADR. The Node suites (29/8/10/13) and the browser spec (8/8) are green. The one remaining blocker is a
single line of review bookkeeping at story line 97, which makes `harness-lint`, and so the required CI gate, fail.
Remove the parenthetical, confirm `harness-lint` is clean, and nothing else stands in the way of a PASS.

## Round 3

**Reviewed:** `git diff edbd030fa..a3ecd7c98`, which touches 3 files and 6 lines: `docs/CONFIGURATION.md`, `docs/DEVELOPMENT.md` and the
story's Review link. No code changed, so the full gate was not rerun. Rounds 1–2 ran it on the code, and nothing in this diff
can reach a code path. Each fixed statement was checked again against the code, including the wording this review suggested
in round 2.

### Gate (run by the Reviewer on a clean tree at `a3ecd7c98`)

- `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, exit 0. The only lines are pre-existing WAIVED rows
  (L2, L3, L5). None mentions publish-switch.
- `node -e 'require("./test/harness-lint.test.js").run()…'`: **85 passed, 0 failed**. This includes the shallow-clone check
  of HEAD. In round 2 it was 82/3.
- `node test/publish-switch-owner.test.js`: **29 passed, 0 failed**. Same as round 2.

### Round-2 items

- **Blocking 1 (L14, a verdict in the story's Review link): resolved.**
  - `engineering-team/stories/done/publish-switch/1-owner-publish-switch.md:97` now reads exactly
    ``- Review: `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` ``, as asked.
  - `harness-lint` is clean, and its suite is 85/0.
- **A (CONFIGURATION.md omits the self-Map): resolved.** `docs/CONFIGURATION.md:29` now lists
  "self-Map (also `/api/sba/self-map`)". Both routes were checked again:
  - `/api/assistant/self-map` (`src/api/index.js:633`) uses `handleSelfMap`.
  - `/api/sba/self-map` (`src/api/index.js:647`) uses `createSelfMapHandler(d)` (`src/api/sba/index.js:67`). Its `d`
    overrides only `getAssistantKeys` (`src/api/sba/index.js:34`).
  - Both therefore get `isLocalOnly` from `defaultDeps()`, which is
    `require('../publish-policy').isPublishLocalOnly()` (`src/api/assistant/selfMapPublish.js:102`, merged at `:377`).
  - That value is read at `:218`, and when it says local-only every outside relay is `skipped` (`:278-279`).
  - Listing the self-Map as obeying does not conflict with `:31`'s "legacy kind-10040 routes … still send outside". Those
    are different routes.
  - `OPERATIONS.md:431` says "the Assistant's publishes", which still covers the self-Map. Nothing contradicts it.
- **B (the `source` in DEVELOPMENT.md's verify example): resolved.** `docs/DEVELOPMENT.md:35-38` now shows both answers.
  - "switch used → `source":"owner"`" matches row 2 of `getPublishPolicy()` (`src/api/publish-policy/index.js:38`). When the
    switch is off, `allowExternalPublish` is `false`.
  - "variable set → `"source":"configuration"`" matches rows 3–4 (`:40`, `:43`). With
    `BRAINSTORM_PUBLISH_LOCAL_ONLY=true`, `localOnly` is true, so the answer is `allowExternalPublish:false`.
  - Both strings follow `policyAnswer()`'s key order (`:51-54`).
- **C (DEVELOPMENT.md omits the kind-10040 routes): resolved.** `docs/DEVELOPMENT.md:40` now names "the strfry router's upload
  streams, negentropy syncs and the legacy kind-10040 routes". That matches `docs/CONFIGURATION.md:31` and `OPERATIONS.md:431`
  word for word on the set.
- **D (the "unreadable" UI copy is unpinned): not addressed.** It remains optional, as do round-1 non-blocking 2 and 4–7.

### Scope check

- `git diff --stat edbd030fa..a3ecd7c98` lists only the 3 files above.
- Across the whole change, `git diff --stat e2cc19b51..HEAD` lists 37 files, the same set as round 2. Nothing new was added.
- No code, no `package.json` change, no tooling, no SBA literal and no concept definitions. No firmware reinstall is needed.

### New findings

None, blocking or non-blocking.

### Bookkeeping for the session (not applied here)

- The brief for this round says to change nothing but this file and not to commit. Applying the PASS is left to the session.
- In the same commit as this review, set `**Status:** Done` at
  `engineering-team/stories/done/publish-switch/1-owner-publish-switch.md:3`. It currently reads `Approved`.
- Leave the story's Review link at `:97` exactly as it is, with no verdict or round text (L14).
- Completion detection: the book `engineering-team/audits/publish-switch/book.md` is **not** complete. Story 2
  (`stories/publish-switch/2-router-and-syncs-obey.md`, the router, syncs and legacy kind-10040 routes) is still open, so
  there is no close-book offer.

### Verdict
**PASS**
