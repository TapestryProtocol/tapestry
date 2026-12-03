# Test Plan: Story 1 — The owner's switch for publishing to outside relays

**Story:** `engineering-team/stories/done/publish-switch/1-owner-publish-switch.md`
**ADR:** `engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md`
**Date:** 2026-12-02

## Coverage map

Node suite `test/publish-switch-owner.test.js` (registered in `test/registry.js`); browser spec
`tests/brainstorm/publish-switch.spec.js`.

| Criterion | Test | File | Level |
|---|---|---|---|
| AC-1 the switch | W1 the owner sees it, its state, description and source line | `tests/brainstorm/publish-switch.spec.js` | browser |
| AC-1 | W2 turning on: confirmation, nothing sent before Confirm, one PUT, new state | same | browser |
| AC-1 | W3 turning off: its own confirmation; Cancel sends nothing | same | browser |
| AC-1 | W5 a refused save leaves the server's state and says why | same | browser |
| AC-1 | W7 the switch stays above every Relays tab | same | browser |
| AC-1 | U1 the copy, word for word; U2 GET/PUT, owner check, alert region, Confirm/Cancel; U3 drawn above the tab bar | `test/publish-switch-owner.test.js` | source sentinel |
| AC-1, AC-2 | E1 GET answers `allowExternalPublish` and `source` for each source | same | handler, child process |
| AC-1, AC-2 | E2 PUT writes settings.json, keeps other overrides, GET answers at once, both ways | same | handler, child process |
| AC-2 never set | R1 environment, then brainstorm.conf, only exact `true`, sources `configuration`/`default` | same | unit, child process |
| AC-2 owner wins | R2 the owner's value wins over env and conf, either way | same | unit, child process |
| AC-2 | R3 a malformed `publishPolicy` counts as not set; R6 `defaults.json` never carries it | same | unit |
| AC-2 | E3 saving the configured value still records the owner's decision | same | handler |
| AC-2 restart / restore | R5 the reader reads the file at call time (the value lives only in settings.json, on the kept volume) | same | unit, child process |
| AC-3 only the owner | A1 route table: PUT owner-only action, GET public | same | unit |
| AC-3 | A2 real authMiddleware: owner and direct-local reach the PUT; admin, customer, guest 403; signed-out 401 | same | middleware, accessHarness |
| AC-3 | S1, S2 `PUT /api/settings` and `DELETE /api/settings/*` never write `publishPolicy`, for anyone | same | handlers, accessHarness |
| AC-3 admin view | W4 disabled, "Only the owner can change this.", a click sends nothing | `tests/brainstorm/publish-switch.spec.js` | browser |
| AC-4 server publishes | P1 dlist-curation follows the switch; P2 no src file but the reader names the variable; R5 no restart | `test/publish-switch-owner.test.js` | child process, sentinel |
| AC-5 browser publishes | B1 re-reads on every call with `cache: 'no-store'`; B2 fails closed; B3 skip carries `gate` and opens no socket; B4 report rows | same | ESM in Node, fetch stubbed |
| AC-6 Assistant page link | U4 the link's words, the route, owner-only, only on the local-only line, no switch on the page | same | ESM copy + source sentinel |
| ADR notes | U5 openapi documents the PUT and `source` | same | sentinel |

## Edge cases

- [x] A corrupt settings.json: the reader fails closed (R4), the GET says `unreadable` (E1), the PUT refuses with 500 and
      leaves the file untouched (E5), and the page says everything stays here (W6).
- [x] Bad PUT bodies: missing field, string, number, extra key, array, a settings-shaped body (E4).
- [x] Mixed general-settings patch from an admin (S1), reset of the key and of its leaf (S2).
- [x] The environment's explicit empty string still counts as "present" (R1), as ADR `event-tagging/0002` set.
- [x] Regressions: the GET stays public (A3); an admin still saves other settings (S3); every named server publisher
      still calls `isPublishLocalOnly()` (P3); the local-only report row is unchanged (B4); the Assistant page's line is
      unchanged (U4).
- [ ] Not covered by a test: "survives a launcher restore" is covered by where the value lives (settings.json on the
      `data` volume, ADR Context), not by a restore drill. The Reviewer may ask for a smoke on a launcher brain.

## Changes to existing suites (the Tester's lane, per ADR Implementation notes)

- `test/global-publish-gate.test.js`: the fail-open source contract is turned around to fail closed and not cached; the
  source check no longer pins `getConfigFromFile(…, 'false')`, since the owner's value now comes first.
- `test/global-publish-gate.test.js`, `test/assistant-publish-relays.test.js`, `test/assistant-duty-menu-check.test.js`,
  `test/assistant-setup-state.test.js`: each points `TAPESTRY_SETTINGS_PATH` at a file that doesn't exist (when the
  runner hasn't set one), so a settings.json on the machine running them can't decide what they drive through the
  environment. Verified green after the change: 39, 65 and 28 passing, 0 failing; global-publish-gate 7 of 8, the one
  failure being the turned-around contract.

**One wording note for the Implementer:** ADR § 4 writes the relay row as "skipped — …". The house format
(`relayLine` in `ui/src/utils/taggingPublishReport.js`) is `skipped (<reason>)`; B4 pins that format, with the reason
"this instance's publish setting couldn't be read, so it was kept here".

## Test infrastructure

- Node's runner through `npm test` (`test/test.js` → `test/registry.js`); read a full run per
  [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- No stack, no firmware, no relay. The R/E/P classes run each scenario in a child process with a temp settings file,
  temp brainstorm.conf and the variable set or removed; A and S use `test/helpers/accessHarness.js` the same way.
- The B class imports `ui/src/utils/nostrPublish.js` in Node (it loads; `nostr-tools` resolves through `ui/node_modules`)
  with `fetch` stubbed. Every publish it makes is one the gate must skip; against the old code B3 tries
  `wss://relay.invalid`, which never resolves.
- Browser: `tests/brainstorm/publish-switch.spec.js`, every `/api` route mocked and WebSockets closed. Build the UI and
  serve it (`cd ui && npm run build`, then `vite preview --outDir <worktree>/dist`).

## How to run

```
node test/publish-switch-owner.test.js
npm test
```

```
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4179 npx playwright test tests/brainstorm/publish-switch.spec.js --project=chromium
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-02 on branch `G6.7-owner-publish-switch` at `a1bd52ee3`
plus these test changes:

```
publish-switch-owner: 4 passed, 25 failed
  PASS  R6 (defaults.json has no publishPolicy — holds today), A3, S3, P3   (regressions)
  FAIL  R1–R5   src/api/publish-policy/index.js does not export getPublishPolicy() (ADR § 1)
  FAIL  E1      expected 200 {"success":true,"allowExternalPublish":true,"source":"default"}, got 200 {"success":true,"allowExternalPublish":true}
  FAIL  E2–E5   src/api/publish-policy/index.js does not export handlePutPublishPolicy (ADR § 2)
  FAIL  A1      ROUTE_ACCESS['PUT /api/publish-policy'] must be { access: 'owner-only', kind: 'action' }; it is undefined
  FAIL  A2      put-admin: expected 403, handler not reached; got 200, reached true
  FAIL  S1, S2  expected 403 with error "Change publishing to outside relays on Settings → Relays.", got 200
  FAIL  P1      dlist-curation isLocalOnly() must answer true, got false
  FAIL  P2      src/api/dlist-curation/index.js, src/operations/catalog/export/nostr.js name the variable
  FAIL  B1      three calls across two changes must answer [false, true, false]; got [false,false,false] with 1 fetch(es)
  FAIL  B2      a network error: expected false, got true (and the 500, 404, bad JSON, missing field, "true" cases)
  FAIL  B3      the policy cannot be read: expected the skipped result with gate "unreadable", got a publish attempt
  FAIL  B4      unreadable rows must read "skipped (this instance's publish setting couldn't be read, so it was kept here)"
  FAIL  U1–U3   ui/src/pages/settings/PublishOutsideSwitch.jsx must exist / RelaySettings.jsx must import it
  FAIL  U4      PROFILE_CHECKLIST_COPY must hold the link's words "Change this in Settings → Relays"
  FAIL  U5      openapi.yaml must document /api/publish-policy

global-publish-gate: 7 passed, 1 failed
  FAIL  guard: isExternalPublishAllowed … FAILS CLOSED — its error path must not return true

publish-switch.spec.js (worktree build served on :4179): 8 failed
  W0  the bundle served by http://localhost:4179 lacks the switch's copy
  W1–W7  the switch is on the Relays page — element(s) not found (the page rendered "⚙️ Settings" with its Relays tabs)
```

## Implementation notes (Phase 4)

**After implementation:** `publish-switch-owner` 29 passed, 0 failed; `global-publish-gate` 8 passed, 0 failed; `publish-switch.spec.js` 8 passed against the worktree build on :4179.

The full gate turned up four places where an older suite depended on what this story changes. Each was adjusted without loosening what it checks:

- **The `TAPESTRY_SETTINGS_PATH` pin** (global-publish-gate, assistant-publish-relays, assistant-duty-menu-check, assistant-setup-state) was set when the file loaded. The registry refuses that: a suite may change `process.env` only inside `run()`, and must restore it. The pin now runs at the top of `run()` and is restored in a `finally`. None of the four loads `src/config/settings.js` at file load, so the path is still fixed before the settings module reads it.
- **honest-publish-reporting B1–B5** drove the real `publishToRelays` with no answer for `/api/publish-policy`. They passed only because the old gate failed open, and Node's relative `fetch` threw. Their harness now answers the policy as open (`allowExternalPublish: true`) and hands every other fetch to the real one. G1 still answers false in its own process.
- **tagging-pipeline-panel-source PS8** was the tagging-pipeline story's scope guard: RelaySettings may gain only the panel's import. It now also allows `./PublishOutsideSwitch`, with a note citing ADR § 3.
- **openapi-known-gaps.json** listed `GET /api/publish-policy` as undocumented. It is documented now, so openapi-coverage C3 required the line to go.

**Full-gate failures that are not this story's:**
- The `operations/export/*` suites: `micromark` is missing from this worktree's node_modules.
- `router-stream-limit-on-connect` (environmental, per the known nine).
- The live-stack suites: deploy-safety-status H5, relationship-primitives, event-less-create-set, firmware-concept-elements-sets, the goal/proposal/signal suites, trusted-dictionary, tl-publication-from-pins-publish. These run against the container, which serves the main checkout, not this worktree.
- tag-detail-curated-view-and-pin-polish AC-7: a `styles.css` opacity pattern; this story does not touch `styles.css`.
- nip51-list-export-from-pins-publish failed once under full-gate load and passes alone (11/11).
