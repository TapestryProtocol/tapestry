# Build Audit: The owner decides whether the instance publishes outside

**Book:** `engineering-team/audits/publish-switch/book.md`
**Date:** 2026-12-03
**Branch / commit range:** `e2cc19b51..7cbab722a` on `G6.7-owner-publish-switch` (20 commits), plus this close. `e2cc19b51`
is the merge-base with `origin/staging`. The branch is not merged and has no pull request yet; it is meant to reach
`staging` as one pull request for Loom G6.7 (epic file), and the close rides it (§5, epic close-out).
**Provenance:** Acceptance-frame (Loom G6.7 from proposal P-175; ngit issue `8c5a6972`).
**Confidence:** medium. Every frame bullet maps to stories that passed review, and each review ran the gate and the
browser specs itself. But all of that evidence is stack-free or against a mocked UI: the local stack serves the main
checkout, not this branch, so nothing ran against a live instance; the branch has had no CI run; the eight
`operations/export/*` suites couldn't run locally; and "survives a launcher restore" is covered by where the value is
stored, not by a drill.

> The Build Audit is the **as-built record**: what the product *is* now, factual and source-linked. It is
> audience-neutral. It does **not** propose changes; that's the seed's job.

## 1. What shipped

- **The owner's switch.** "Publish to outside relays", at the top of Settings → Relays (`/tapestry/settings/relays`),
  above the tab bar so it shows on every Relays tab. A change asks for confirmation first, with copy that says it isn't
  retroactive (turning on) and can't recall what was sent (turning off). An admin sees the state, disabled, with "Only
  the owner can change this." — `stories/done/publish-switch/1-owner-publish-switch.md`
- **Stored where restarts and restores keep it, and it wins.** The value is `publishPolicy.allowExternalPublish` in the
  instance's `settings.json`. Once set, it beats `BRAINSTORM_PUBLISH_LOCAL_ONLY` in the environment or `brainstorm.conf`,
  either way; the operator's value is now only the starting point. A `settings.json` that exists but can't be parsed
  keeps the instance local. — story 1
- **Only the owner changes it.** `PUT /api/publish-policy` is owner-only in the route table (the owner and direct-local
  callers). The general `PUT /api/settings` and `DELETE /api/settings/*` refuse `publishPolicy` for everyone. — story 1
- **Every app publish follows it at once.** The server's publishers (the Assistant's profile, duty menu, relay list,
  self-Map and identification taggings; DList curation; `export nostr`) read it on every publish. The browser asks before
  every publish, with no cache, and **fails closed**: if it can't read the policy, the event stays on this instance and
  the publish report says why. — story 1
- **The router and the syncs obey it, download-only.** While local-only, a router stream or negentropy sync saved as
  `both` runs as `down`, and one saved as `up` doesn't run. Nothing saved is rewritten, so turning publishing back on
  restores every stream and preset as it was. The running router follows a change of the switch within seconds. A
  skipped `up` sync says why on the page, and a skipped scheduled preset counts as skipped, not failed. —
  `stories/done/publish-switch/2-router-and-syncs-obey.md`
- **The legacy kind-10040 routes obey it.** While local-only they send to this instance's own relay only (or nowhere,
  with no relay URL configured) and say so in their answers. — story 2
- **The Relays page says what local-only means for uploads**: a note at the top of the router and sync sections, and a
  "download-only for now" or "paused for now" badge on each enabled uploading stream and preset. — story 2
- **The Assistant page points to the switch.** When the instance is local-only, the owner sees "Change this in
  Settings → Relays" under the Assistant profile page's local-only line. Nobody else gets the link, and the page hosts
  no switch. — story 1

## 2. Epics & stories rolled up

### Epic: `publish-switch`

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 owner-publish-switch | the switch, its storage and precedence, owner-only writes, server and browser publishes, the Assistant page's link | Done | `reviews/done/publish-switch/1-owner-publish-switch.md`: three rounds. Round 1 blocked on docs that contradicted the code; round 2 on a verdict written into the story's Review link (lint L14); round 3 passed. |
| #2 router-and-syncs-obey | router, negentropy syncs, presets and the legacy kind-10040 routes run download-only while local-only; the Relays page says so | Done | `reviews/done/publish-switch/2-router-and-syncs-obey.md`: two rounds. Round 1 blocked on story 1's suite reaching the real router, and on a skipped `up` sync showing nothing on the page; ADR 0002 Amendment 1 fixed both; round 2 passed. |

The epic is retired at this close (§5, epic close-out). Its folders moved under `done/`.

## 3. As-built inventory

Derived from `git diff e2cc19b51..7cbab722a` (58 files, +4552 / −129).

- **User-facing:**
  - `ui/src/pages/settings/PublishOutsideSwitch.jsx` (new): the switch, `PUBLISH_OUTSIDE_COPY`,
    `LOCAL_ONLY_UPLOAD_COPY`, and an `onPolicy` prop. `RelaySettings.jsx` draws it above the tab bar and passes
    `localOnly` to `RouterStatus` and `NegentropySync`, which show the paused note (`role="status"`) and badges; the sync
    form listens for a `skipped` stream event.
  - `ui/src/pages/assistant/ProfileChecklist.jsx` + `profileChecklistCopy.js`: the owner-only link.
  - `ui/src/utils/nostrPublish.js`: `isExternalPublishAllowed()` reads on every call with `cache: 'no-store'` and fails
    closed; `publishToRelays` returns `gate: 'local-only' | 'unreadable'` beside `skippedByGate`.
    `taggingPublishReport.js` gives `unreadable` its own row reason. `ConceptDetail.jsx` and
    `TreasureMapRelayPresence.jsx` word their kept-local messages by `gate`.
- **Server:**
  - `src/api/publish-policy/index.js`: `getPublishPolicy()` (five-row read order), `isPublishLocalOnly()`,
    `handlePutPublishPolicy`, `directionUnderPolicy()`, and the three server-side copy constants. After a successful PUT
    it re-applies the router without awaiting it.
  - `src/config/settings.js`: `getOverridesStrict()`. `src/api/settings/settingsApi.js`: `OWN_ROUTE_REFUSALS`.
  - `src/api/strfry/routerConfig.js`: `buildConfigFromState` applies the policy; `pausedReport`; new
    `applyPublishPolicy()` under `withRouterLock`.
  - `src/api/strfry/negentropySync.js`: `syncUnderPolicy()` in the POST, the stream and `runStrfrySync`.
    `negentropyPresets.js`: `lastRun.skipped` / `lastRun.downloadOnly`.
  - kind 10040: `bin/brainstorm-create-and-publish-kind10040.js`, `src/algos/nip85/publish_nip85_10040.mjs` and the three
    handlers under `src/api/export/nip85/commands/`.
  - `src/api/dlist-curation/index.js`: its own copy of the reader is gone. `src/operations/catalog/export/nostr.js`: the
    not-sent reason no longer names the variable.
- **Domain:** none. No concept, handle or firmware definition changed; no firmware reinstall.
- **Data & contracts:**
  - Stored: `settings.json` key `publishPolicy.allowExternalPublish` (boolean; never in `defaults.json`).
    `router-state.json` and the preset store are unchanged in shape and never rewritten by the policy.
  - Routes: `GET /api/publish-policy` adds `source` (`owner` · `configuration` · `default` · `unreadable`). New
    `PUT /api/publish-policy`, owner-only, body exactly `{ "allowExternalPublish": <boolean> }`, answers 400
    `bad-request` or 500 `settings-unreadable`. Router save / toggle / restart / restore answers gain
    `pausedByLocalOnly`. Syncs gain `downloadOnly` + `note`, or `code: "local-only"`; the stream sends it as one
    `skipped` event on a 200. The kind-10040 answers gain `localOnly` (+ `note`).
  - `src/middleware/routeAccess.js`: `'PUT /api/publish-policy': OWNER_ONLY_ACTION`. `src/api/openapi.yaml` documents
    the new fields; `test/fixtures/openapi-known-gaps.json` drops `GET /api/publish-policy`.
- **Docs:** `docs/CONFIGURATION.md` § Publish policy, `docs/DEVELOPMENT.md`, `OPERATIONS.md` § 9.0 and
  `deploy/RUNBOOK.md` describe the switch, the read order, fail-closed and the download-only rule. BIBLE is unchanged
  (row `2026-12-03-publish-policy-missing-from-bible`).
- **Tests:** new `test/publish-switch-owner.test.js` (30) and `test/publish-switch-uploads.test.js` (24), registered;
  browser specs `tests/brainstorm/publish-switch.spec.js` (W0–W7) and `publish-switch-uploads.spec.js` (X0–X5).
  Re-aimed: `global-publish-gate` (fail-open contract turned around), `honest-publish-reporting`,
  `tagging-pipeline-panel-source` PS7/PS8, and a policy pin in eight older suites (`assistant-*`,
  `strfry-router-saved-state`, `router-config-reload-in-place`, `negentropy-sync-presets`, `sync-panel-tag-filters`).

## 4. Deviations from intent

Harvested from both stories' Background, Out of scope and Open questions, both ADRs (Consequences, Out of scope,
Amendment 1), both test plans and the five review rounds, then reconciled against the diff.

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Frame 4 / ngit `8c5a6972`: the operator's setting and the owner's switch, precedence open | The owner's switch wins over the environment and `brainstorm.conf`, either way; the operator's value only sets the starting point | intentional-change | Settled with David before story 1 was drafted; ngit `8c5a6972` proposed an operator lock, not chosen (story 1 Background; ADR 0001 Consequences) | An operator can't hold a shared deployment's owner to local-only. Once the switch is used, editing `.env` or `brainstorm.conf` changes nothing there | §6 (operator lock is a product question) |
| 2 | Frame 2: "survives a restart and a launcher restore" | Survives by location: `settings.json` on the volume a restart and a restore keep. No restore drill ran | constraint-discovered | Test plan 1 Edge cases; review #1 non-blocking 6 | None expected; unverified on a launcher brain | row `2026-12-03-publish-switch-close-awaits-staging` |
| 3 | Frame 3: "anyone else can't change it" | The owner **and a direct-local caller** (a request from the instance itself) can; admins, customers, guests and visitors can't, by any route | interpretation | Story 1 AC-3, as for the admin list | A shell on the instance can still change it, which matches every other owner-only setting | — |
| 4 | Frame 4: "everything that sends this instance's events outside obeys it" | Server publishers, browser publishes, router, syncs, presets and the three kind-10040 routes obey. Five leftovers don't: the stale `public/kg/` bundle, two orphaned sync scripts, two router configs no Docker instance uses, and `publish_nip85_30382.js` | deferred | Found in story 1's review and story 2's inventory; story 2 Out of scope; ADR 0002 Out of scope | None reachable today except `public/kg/` where its assets resolve (mostly local dev) | four ledger rows (§6) |
| 5 | Frame 4: the router and syncs "obey it" | Uploads run **download-only**: `both` runs as `down`, `up` doesn't run. Nothing is refused and nothing saved is rewritten | intentional-change | David's decision, 2026-12-02; ngit `8c5a6972` proposed refusing to save or run them, not chosen (story 2 Background; ADR 0002 Options B–C) | The owner keeps every saved stream and preset; turning publishing on restores them | — |
| 6 | Frame 4: obeys "at once" | The running router follows the PUT within 3–10 s. A change that skips the PUT (a hand-edited `settings.json` while running) reaches the router at its next build. A failed re-apply is only logged | constraint-discovered | ADR 0002 Consequences, two stated limitations | An owner isn't told if the re-apply failed | §6 |
| 7 | Frame 4: "the browser's publishes" | The browser asks before every publish and fails closed; a page opened before a change follows it with no reload | added-beyond-scope | ADR 0001 § 4; supersedes in part ADR `event-tagging/0002`'s cached, fail-open read | A brief server hiccup during a publish now keeps the event local; the report says so, and republishing sends it | — |
| 8 | Frame 4: "this instance's events" | Covers every publish made through this instance's app, by its Assistants **and by anyone signed in here**, including a customer's own signed kind 10040 through `POST /api/publish-signed-kind10040` | interpretation | The switch's approved description (ADR 0001 § 3); the route's audience is `signed-in` | On a shared instance, the owner's choice also governs what signed-in users publish through it | §6 (product question) |
| 9 | Frame 4: the kind-30382 scores | `POST /api/publish-kind30382` writes to this instance's relay only and reaches outside only through the router's `trustedAssertions` preset, so it obeys through the router | interpretation | Story 2 Background; ADR 0002 Consequences | — | — |
| 10 | Frame 4: syncs obey; story 2 AC-3 "answers that it was skipped" | A streaming `up` sync sends one `skipped` event on a 200, which the page shows. The first design (a 409 before the stream) could not be read by `EventSource` | constraint-discovered | Review #2 round 1 Blocking 2; ADR 0002 Amendment 1 item 1 | Pressing Start on an `up` sync while local-only now says why | — |
| 11 | Frame 1 | The switch sits above the Relays tab bar, so it shows on every Relays tab, and says whether its value is the owner's, the server's starting setting, or unreadable | interpretation | ADR 0001 § 3 | — | — |
| 12 | Frame 5 | The link shows only to the owner and only on the local-only line; no switch on the Assistant page | interpretation | Story 1 AC-6; ADR 0001 § 5 | When the instance publishes outside, the Assistant page has no pointer to the switch | — |
| 13 | ADR 0001 Out of scope | No way back to the operator's starting point once the owner has used the switch | deferred | ADR 0001 Out of scope | The owner sets on or off; "follow the server" is gone for good on that instance | §6 |
| 14 | Story 1 Out of scope | The state isn't shown outside Settings, and first-run setup doesn't ask | deferred | ngit `8c5a6972` item 3, `d6398202` | The owner finds it only on Settings → Relays (or via the Assistant page's link) | §6 |
| 15 | Story 1 Out of scope | Turning publishing on doesn't republish what was made while local-only, and a `both` preset's `lastSuccessAt` advances during a download-only run | deferred | Story 1 Out of scope; ADR 0002 § 3 | What was made while local stays local, as the confirmation says | §6 |

**Undocumented work.** Nothing in the diff lacks provenance. Every file traces to a story, ADR 0001 or 0002 (with
Amendment 1), a test plan, or a review finding. Four items have a review finding behind them rather than ADR text:
- the four doc rewrites (`docs/CONFIGURATION.md`, `docs/DEVELOPMENT.md`, `OPERATIONS.md`, `deploy/RUNBOOK.md`) and the
  `gate`-worded messages in `ConceptDetail.jsx` and `TreasureMapRelayPresence.jsx`: review #1 round 1, blocking 1 and
  non-blocking 1 (ADR 0002 later named the docs for story 2);
- copy no ADR pinned: `PUBLISH_OUTSIDE_COPY.loadFailedPrefix` and `readReason`'s `body.message` fallback
  (`PublishOutsideSwitch.jsx`); the "publish setting couldn't be read" strings in the two pages above; and "No
  BRAINSTORM_RELAY_URL is configured, so the event was sent nowhere." in the two kind-10040 scripts. Recorded in row
  `2026-12-03-publish-switch-review-small-edges`;
- `isExternalPublishAllowed({ why })`, a small internal API serving ADR 0001 § 4's `gate`, recorded in test plan 1 and
  review #1;
- `tagging-pipeline-panel-source` PS7, re-aimed inside the `feat:` commit `bbfeaf894` rather than in Phase 3. It was
  disclosed in the commit body, and review #2 accepted it on its merits (non-blocking 1).

## 5. Quality state at close

**The test gate, as the reviews ran it** (each on a clean worktree):
- Story 1, round 2 at `db67f7f1`: `20261203T055827Z-77878-12a4 … FAIL, exit 1, 9335 passed, 125 failed, 421 skipped,
  493/493 suites`. The only failure from this branch was `harness-lint` (L14), fixed in round 3: `harness-lint` clean,
  its suite 85/0, `publish-switch-owner` 29/0.
- Story 2, round 2 at `e85239ab`: `20261203T141045Z-18586-c1a2 started 2026-12-03T14:10:45.644Z on e85239ab — FAIL, exit
  1, 9207 passed, 60 failed, 650 skipped, 494/494 suites`. All 11 failing suites are environmental: the known nine
  (`router-stream-limit-on-connect` and eight `operations/export/*`, for want of `micromark`) and two live-stack suites
  against the main checkout's stack. Every suite near the change passed, including `publish-switch-uploads` 24/0 and
  `publish-switch-owner` 30/0.
- Browser: `publish-switch.spec.js` and `publish-switch-uploads.spec.js`, 14 passed (W0–W7, X0–X5), against this
  worktree's build.
- Round 1's container simulation, rerun in round 2: story 1's suite now makes no router write and no `supervisorctl`
  call; with the stub removed it fails 12 tests and the router is reached again.

**The close's gate run** (step 10, over the final tree):

`20261203T144421Z-10045-6931 started 2026-12-03T14:44:21.292Z on 7cbab722+dirty — FAIL, exit 1, 9267 passed, 71 failed, 579 skipped, 494/494 suites` (the tree as this close commits it: the book flipped, the epic retired, the close artifacts and rows written). None of the 16 failed suites comes from this book:
  - **Known on this machine:** `router-stream-limit-on-connect` and the eight `operations/export/*` suites (`micromark`; row `2026-12-03-publish-switch-close-awaits-staging`).
  - **Live checks against `:7778`, which serves the main checkout, not this branch:**
    - failing alone for the stack's reasons:
      - `unified-tag-index`: `/api/tags/index` gave no answer;
      - `tapestry-per-concept-detail-views` H1: `dog` not found;
      - `return-the-four-on-every-read-surface` H1–H4: no live goal carries the four;
      - `state-on-concept-page` H5: timeout;
    - live-only, not rerun: `tag-detail-curated-view-and-pin-polish` and `concept-count-canonical`, whose live checks use `localhost:7778`.
  - **Load-dependent:** `site-trust-signals`, 28/0 alone.

**Not verified locally:** the eight `operations/export/*` suites, which exercise `src/operations/catalog/export/nostr.js`
(changed: one reason string) and the policy reader. CI's `stack-free` must pass before the merge (row
`2026-12-03-publish-switch-close-awaits-staging`).

**Known open issues** (none blocks the merge):
- row `2026-12-03-settings-json-null-reads-not-set` (bug): a `settings.json` that parses to `null` or an array counts
  as "not set" and can fail open;
- row `2026-12-03-publish-switch-review-small-edges`: the reviews' remaining non-blocking notes;
- row `2026-10-10-presets-review-polish` item 2 (existing): a sync started while the slot is busy still shows nothing,
  because the stream's `409` can't be read by `EventSource`. ADR 0002 Amendment 1 kept it out of scope.

**Debt the ADRs logged** (Consequences):
- ADR 0001: an operator can't lock a shared deployment local-only; one more same-origin request per browser publish; a
  policy-read hiccup keeps an event local.
- ADR 0002: a hand-edit to `settings.json` while running reaches the router only at its next build; a failed router
  re-apply is in the log only.

**Epic close-out** (step 9). Epic `publish-switch` is Done, and its story, ADR and review folders moved under
`done/publish-switch/`, with references rewritten. The branch has not merged to the shared line, which step 9 asks for.
The close follows the `test-gate-speed` precedent: the code and its close reach `staging` in one merge, since the epic
says both stories land in one pull request for G6.7. Row `2026-12-03-publish-switch-close-awaits-staging` tracks the
merge, and row `2026-12-03-book-close-before-merge-unwritten` asks for step 9 to say this is allowed.

## 6. Carry-forward register

Deferred scope and product questions
- [ ] **An operator lock**, so a shared deployment's operator can keep its owner local-only. Decided against for now (§4 #1; story 1 Out of scope).
- [ ] **A way back to "follow the server's starting setting"** once the owner has used the switch (§4 #13; ADR 0001 Out of scope).
- [ ] **Show the state outside Settings, and ask the question during first-run setup** (§4 #14; ngit `8c5a6972` item 3, `d6398202`).
- [ ] **Republishing what was made while local-only**, on the owner's request, after they turn publishing on (§4 #15; story 1 Out of scope).
- [ ] **Which outside relays are used** when publishing is on, and the presets' relays and default directions (story 1 and story 2 Out of scope).
- [ ] **Report the router re-apply's outcome on the page**, not only in the log (§4 #6; ADR 0002 Consequences and Out of scope).
- [ ] **A policy change that skips the PUT** (a hand-edited `settings.json` while running) reaches the router only at its next build (§4 #6; ADR 0002 Consequences).
- [ ] **Egress control below the app** (container firewall or strfry write policy), if the switch must become a network guarantee rather than the app's policy (ADR 0002 Option D, out of scope).
- [ ] **Whose publishes the owner's switch governs on a shared instance**: today, everyone signed in there (§4 #8).

Leftovers that still send outside (each a ledger row this book filed)
- [ ] The stale `public/kg/` bundle: row `2026-12-03-public-kg-bundle-ignores-publish-switch` (with OPEN.md row 68). Its title is qualified to "where its assets still resolve" (review #2 non-blocking 9: on staging and production `/kg/` assets fall back to HTML).
- [ ] The orphaned sync scripts `syncDCoSL.sh` and `src/pipeline/batch/negentropySync.sh`: row `2026-12-03-orphaned-sync-scripts-ignore-publish-switch`.
- [ ] The unused and bare-metal router configs under `setup/`: row `2026-12-03-unused-router-configs-ignore-publish-switch`.
- [ ] `src/algos/nip85/publish_nip85_30382.js`: row `2026-12-03-nip85-30382-script-ignores-publish-switch`.

Follow-ups filed at this close
- [ ] The merge, CI on the export suites and a launcher restore smoke: row `2026-12-03-publish-switch-close-awaits-staging`.
- [ ] A `settings.json` parsing to `null` or `[]` fails open; no in-UI recovery from a corrupt file: row `2026-12-03-settings-json-null-reads-not-set`.
- [ ] The reviews' small edges (an answer with no `localOnly`, two undocumented kind-10040 routes, restore untested under local-only, vacuous free-slot checks, unpinned copy): row `2026-12-03-publish-switch-review-small-edges`.
- [ ] BIBLE's API tables, ADR `event-tagging/0002`'s missing back-pointer, OPEN.md row 252's changed premise: row `2026-12-03-publish-policy-missing-from-bible`.
- [ ] A busy sync slot still shows nothing on the page (existing row `2026-10-10-presets-review-polish`, item 2).
- [ ] The `trusted-lists` suites' L0 guard (OPEN.md row 191) is unchanged. The switch now gives an owner a page to turn local-only on before running them, but FAIL vs SKIP is still open.
- [ ] The six harness `meta` rows from §7.

**Earlier books' §6 registers.** Searched every `audit.md` § 6 for the publish policy, local-only, the router, syncs
and kind 10040. None of their open items is resolved by this book, so none was ticked. The nearest is
`assistant-profile` § 6 item 16, whose "ADR `event-tagging/0002`'s stale sentence" is still unedited (row
`2026-12-03-publish-policy-missing-from-bible`).

## 7. Process findings (harness)

The retro ran on 2026-12-03. `scripts/harness-stats.sh` at retro time:
- the book open 1 day (`publish-switch: open, 1d`), both stories 0d first→last by the tool's same-day rule;
- 14 phase commits attributed to `publish-switch` by subject (20 on the branch: story 2, adr 3, test 4, feat 2, fix 3,
  review 5, ledger 1);
- two review files, with five rounds between them: story 1 two CHANGES_REQUESTED rounds then PASS, story 2 one then
  PASS. Neither counts toward the tool's kick-back rate, which reads only final verdicts (repo-wide: 375 reviews
  decided, 0% CR-final, 128 with kick-back history);
- every blocking finding in the book was process-shaped, not a coding error: docs the ADR didn't list, a verdict in a
  link, a side effect on an old suite, an answer the client couldn't read.

| Finding | Source | Ports to Direction mode? | Terminal state |
|---|---|---|---|
| An ADR added a side effect (a router re-apply) to an existing handler, and no phase checked the suites already calling it; story 1's suite would restart a live router wherever its files exist | Review #2 round 1, Blocking 1 and Harness friction 1 | Yes | OPEN.md row `2026-12-03-new-side-effects-reach-old-suites` (meta) |
| An ADR specified a `409` the page's `EventSource` can't read while promising the page shows it; an older ledger row already knew | Review #2 round 1, Blocking 2 and Harness friction 2 | Yes | OPEN.md row `2026-12-03-adr-answer-client-cannot-read` (meta) |
| Playwright's global setup timed out while the full gate loaded this 8 GiB machine; run browser specs after `npm test` | Review #2 round 2, Harness friction 1 | Yes | OPEN.md row `2026-12-03-playwright-setup-times-out-under-gate` (meta) |
| The step that filled in the story's Review link wrote the verdict into it, tripping lint L14 and costing a round | Review #1 round 2, Blocking 1 and Harness friction 1 | Yes (blinding) | OPEN.md row `2026-12-03-story-review-link-takes-verdict` (meta) |
| ADR 0001's file list left out the operator and dev docs, so seven passages shipped contradicting a privacy control | Review #1 round 1, Blocking 1 | Yes | OPEN.md row `2026-12-03-adr-file-list-misses-docs` (meta) |
| Book Close step 9 retires only merged epics, but L2 forces a close on an unmerged branch to retire them; two books now follow an unwritten precedent | This close (step 9) | Yes | OPEN.md row `2026-12-03-book-close-before-merge-unwritten` (meta) |
| PS7 was re-aimed in the `feat:` commit, not in Phase 3: an existing sentinel pinned a shape the ADR changed, and the census missed it | Review #2 round 1, non-blocking 1 | Yes | OPEN.md row `2026-11-29-tester-census-misses-old-sentinels` (existing; same class) |
| K2's precondition held when run alone and failed under the gate, which sets `BRAINSTORM_RELAY_URL` for every suite; fixed in Phase 4 | Review #2 round 1, non-blocking 2; commit `52af75870` | Yes | OPEN.md row `2026-11-28-tester-runs-new-suites-outside-gate` (existing; same class) |
| The set of failing suites changed run to run on the same machine (19 in story 1 round 1, 29 in its round 2, 11 in story 2 round 2), mostly live-stack suites, so a test plan's per-run list went stale at once | Review #1 rounds 1–2, Harness friction 3 and 2 | Yes | OPEN.md row `2026-09-20-live-tier-fails-on-stale-stack` (existing; the root cause: live suites fail rather than skip in a worktree) |
| `micromark` is missing from the borrowed `node_modules`, so eight export suites, one covering a changed file, can't run locally | Review #1 round 1, Harness friction 2 and non-blocking 7 | Yes | declined: a machine-local practice, as `deploy-safety-sees-installs` audit § 7 decided (run `npm ci --ignore-scripts` in the worktree). This book's coverage gap is carried by row `2026-12-03-publish-switch-close-awaits-staging` (CI before merge) |
| The review brief said a `vite preview` served :4179; nothing was listening | Review #1 round 1, Harness friction 1 | Yes | declined: the Reviewer's rule to verify rather than trust caught it at the cost of one command; row `2026-11-05-playwright-skips-without-globalsetup` fix (b) already asks briefs to quote the test plan's own commands |
| The test plan reported a suite at "28 passing" that was 27 passed and 1 skipped | Review #1 round 1, Harness friction 4 | Yes | declined: a count slip with no effect on any verdict; the gate's own record is the source of truth |
| The Implementer disclosed the ADR's § 3 / § 5 contradiction instead of stopping to escalate | Review #2 round 1, "The Implementer's three disclosures" item 2 | Yes | declined: `workflows/4-implementation.md` step 8 already says stop and escalate, and the review applied it; one occurrence. The root cause is filed as row `2026-12-03-adr-answer-client-cannot-read` |
| The amendment path worked: review → Architect amendment (owner chose "Send it as an event") → Tester → Implementer, with a positive control proving the fix | Review #2 round 2 | — | declined: worked as designed; no change |
