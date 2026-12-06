# Review: Story 8 — Graph-only concepts in tapestries

**Reviewer:** Claude (acting as Reviewer, fresh context)
**Date:** 2026-12-04
**Diff:** `git diff 2dac868c1..4cebe12aa` (phase commits `51b4e3d23` story → `b89ab89e6` ADR → `de08195e0` failing tests → `4cebe12aa` implementation), reviewed on a clean tree at `4cebe12aa`.
**Story / ADR / test plan:** `stories/tapestries/8-graph-only-concepts-in-tapestries.md` · `decisions/tapestries/0008-graph-first-concept-reads.md` · `stories/tapestries/8-graph-only-concepts-in-tapestries.test-plan.md`

## Quality gates (run by reviewer, not trusted)

- [x] `npm test` — the run FAILED on this machine; no failing suite is caused by this diff (attribution below). The `gate:status` line:

  ```
  20261204T130623Z-88839-3868 [review-tapestries-8] started 2026-12-04T13:06:23.555Z on 4cebe12a — FAIL, exit 1, 9159 passed, 167 failed, 660 skipped, 500/500 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/graph/delete-concept-agent-through-cli, operations/graph/delete-concept, operations/graph/delete-set, operations/import/nostr-relay, operations/lifecycle/migrate-job, operations/lifecycle/seed-firmware-record, operations/lifecycle/seed-firmware
  ```

  In that run: `graph-only-concepts-in-tapestries` PASS (23 passed, 0 failed, 1 skipped), `create-tapestry` 22/0, `add-a-concept-to-a-tapestry` 23/0, `take-a-concept-back-out` 22/0, `tapestry-per-concept-detail-views` 17/0 (3 skipped), `brain-first-tapestry-authoring` 11/0 (8 skipped), `openapi-coverage` 13/0, `openapi-document` 10/0, `admin-action-sweep` 9/0, `admin-action-sweep-access` 13/0.

- [x] Re-run of the six suites that timed out, through the gate engine on the same clean tree, two at a time:

  ```
  20261204T140342Z-47508-4cd7 [review-tapestries-8-rerun] started 2026-12-04T14:03:42.127Z on 4cebe12a — PASS, exit 0, 148 passed, 0 failed, 0 skipped, 6/6 suites
  ```

- [x] Story suite alone, `node test/graph-only-concepts-in-tapestries.test.js` — 23 passed, 0 failed, 1 skipped (H1; the local stack answers 401 for a route it does not serve).
- [x] Browser specs (Chromium, all network mocked) against a `vite preview` of this worktree's `dist/` — the five specs named in the brief, one worker: **45 passed** (7.5 min). No UI input is newer than `dist/index.html` and the tree is clean, so the build is of the committed sources; the served bundle was `assets/index-DiKryaUH.js`, the one that contains the `concept-headers` call.
- [x] _Lint, typecheck, build: not configured — skipped._

### Attribution of the 16 failing suites

Every recorded failure message in the run was classified from the record (`tmp/gate-runs/20261204T130623Z-88839-3868.json`).

| Suites | Cause | How established |
|---|---|---|
| `router-stream-limit-on-connect` (3 tests) | macOS `sed`: `invalid command code f` | All 3 messages carry the `sed` error. Same 23 passed / 3 failed in the earlier run `20261204T053208Z-11522-d696`. One of the nine known environmental suites. |
| Eight `operations/export/*` (52 tests) | `Cannot find package 'micromark'` | 50 of the 51 recorded messages name it; the other (`nostr-send` ES8, "got 0") follows from it. `package.json:79` declares `micromark`; `node_modules` here is a link to the main checkout's, which has no `micromark` folder. Same counts per suite in the earlier run. The other eight known environmental suites. |
| `operations/graph/delete-concept`, `delete-set`, `delete-concept-agent-through-cli`, `operations/import/nostr-relay`, `operations/lifecycle/seed-firmware`, `seed-firmware-record` | Machine load: another session's gate ran on this machine at the same time | Every recorded message is "the harness timed out after 100000 ms" or "the harness wrote no result". `ps` during the run showed `operationsHarness.js` processes from another worktree (`g5-9-c-move-owner-scores-6063b3`); load average was 20 on 8 CPUs. All six passed in the earlier run. Its record shows nine dirty files on `de08195e0`, and the implementation commit's nine files all have modification times before that run started, so it ran the same content. Each of the six took 4 to 8 times longer here. All six PASS in the re-run quoted above. |
| `operations/lifecycle/migrate-job` (K3, K4) | Load-sensitive, and not this diff | "the harness run (exit 1) wrote no result". Run alone under the other session's load it failed the same two tests on this tree **and on a scratch copy of the base commit `2dac868c1`**. Run alone once the load dropped (load average 7) it passed 6 of 6 on this tree. |

So: nine environmental, seven from load, none from the change. The implementation commit's message names three suites beyond the nine for its own run (`migrate-job`, `brain-first-tapestry-authoring`, `tag-detail-curated-view-and-pin-polish-publish`); in my run the last two did not fail (11/0 with 8 skipped, and skipped). That message says `brain-first-tapestry-authoring` had "the same two failures"; the record of that run has eight failing tests there (I1 and R2, and six that failed on I1's precondition).

The local stack was close to unusable for the whole review: from the host, `GET :7778/api/assistant/pubkey` got no answer in 15 s and `/api/concept-graph/summaries` none in 60 s; in the container the same read took 5.7 s. The live tests of `brain-first-tapestry-authoring` (I1–I7, R2) therefore skipped. That stack serves the main checkout, so no live test would have exercised this branch either way. CI's `stack-free` job is what binds on the PR.

## Spec adherence

- [x] Every acceptance criterion has a passing test — with one clause of AC3 covered by a reviewer probe, not by a kept test (non-blocking 2).
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story. `vulnerability`-style members (a header event, no concept-graph event) now show their graph too; the ADR's Consequences name it.

| AC | Tests | Reviewer's check |
|---|---|---|
| AC1 picked at create | P1, P4, P9, S3; G1 | Pass. G1 fails on a mutant build that never passes the graph headers to the merge. |
| AC2 added to an existing tapestry | P11; G2 | Pass. G2 fails on the same mutant. |
| AC3 shows with its own graph; detail views open | P10, S4; G3 | Pass for "own graph, not a bare node": G3 fails on a mutant build with graph-first resolution disabled. "Its per-concept detail views open" has no assertion in this story's tests. A scratch probe (same mocks as G3, then a click on the member) shows the Overview with the header's description and the Superset tab with its JSON, and no "Not in the graph" notice. `TapestryDetail.jsx` is not in the diff; that path has read `/core-nodes` by handle since ADR 0004. |
| AC4 taken out | P11; G4 | Pass. G4 passes with or without the change, as the test plan says: a guard. |
| AC5 nothing lost, nothing twice | P2, P3, P5, P6, P7; G5 | Pass. Mutants: relay copy wins → P5 fails; relay-only headers dropped → P6 fails; no own-key filter → P7 fails; an error when either source fails → G5 fails. Two fixture gaps, non-blocking 3. |
| AC6 existing tapestries unchanged | G5, S4; the four existing specs | Pass: 40 of 40 in `tapestry-create`, `-add-concept`, `-remove-concept`, `-exploration`. Their only change is one added mock (`**/api/concept-graph/**` answers empty); no assertion changed (`git diff 2dac868c1..4cebe12aa -- tests/brainstorm/tapestry-{create,add-concept,remove-concept,exploration}.spec.js`, 6 added lines each). |
| AC7 stores agree, letter valid | P9, P11; `brain-first-tapestry-authoring` | The unit half passes. The publish path and `tapestryDraft.mjs` are not in the diff, and `src/api/strfry/tapestryBrainWrite.js` imports the tapestry's own event and reads nothing about its members, so a graph-only member changes nothing there. The live half (I1–I7) skipped in my run: not re-proven here, and not touched by the change. |

The test plan's Verification claim for the Node suite holds: on a scratch copy of `de08195e0` the story suite gives 0 passed, 23 failed, 1 skipped, each failure naming the missing piece. Its browser claim (3 failed, 2 passed before the fix) was not re-run on a pre-fix build; the mutant build below is the nearest check. The suites it says were re-run after the edits to existing tests have the same counts in my gate record (22, 23, 22, 13, 9).

## ADR adherence

- [x] Files changed match the ADR's implementation notes: the nine implementation files are exactly the ones listed, and `tapestryDraft.mjs`, `tapestryGraphModel.js`, the three flow components and the publish path are untouched.
- [x] Layering respected. `src/lib/conceptHeaders.js` follows `conceptCoreNodes.js` (lazy or injected `runCypher` and `resolveValue`, `coerceJson` reused). The pure builders are in `conceptOptions.mjs`; the hooks only load and call them.
- [x] No new dependencies (`package.json`, `ui/package.json` and both lockfiles are not in the diff).

**Decision 1-A.** `GET /api/concept-graph/concept-headers` is registered (`src/api/concept-graph/index.js:240`), answers `{ success, count, headers }` from `listConceptHeaders` (`:166`), and is a public read in the route table (`src/middleware/routeAccess.js:162`; `resolveRouteAccess('GET', '/api/concept-graph/concept-headers')` returns `public`). `mergeConceptOptions` (`ui/src/pages/tapestries/conceptOptions.mjs:76`) takes the graph headers under `39998:<taPubkey>:` first, then relay events whose handle is not yet present, one option per handle, sorted by name. `useConceptOptions.js:32` loads both with `Promise.allSettled` and reports an error only when both are rejected.

**Decision 2-A.** `useTapestryGraph.js:74–82` takes the element's own `39998:` nodes, fetches each one's core nodes (a failure counts as not found), builds the map with `importGraphsFromCoreNodes`, resolves an import from the map when its uuid matches, and sends the rest through `readByUuid` as before.

Checks beyond the tests:

- The handler was run with the driver and the store stubbed: 200 with `{ success: true, count: 3, headers: [...] }` (an `lmdb:` pointer resolved, an inline string parsed, a missing JSON as `null`), and 500 with `{ success: false, error }` when the query throws.
- `CONCEPT_HEADERS_CYPHER` is asserted by pattern only (U5), and H1 skips locally, so no test executes it. I ran the query text read-only against the local Neo4j through the container's driver: 9 rows, 9 distinct handles, columns `handle`, `name`, `json`, all `39998:` handles; 13 to 358 ms once the connection was warm.
- The ADR's measured table was re-derived from public reads of david.tapestry.ninja: `/summaries` 90 rows, 84 distinct handles, six handles twice; 48 relay headers; 36 graph-only; 0 relay-only. For `tapestry-protocol-rule`: no relay header, `/core-nodes` found it, the header JSON carries `word.slug` and `oSlugs.singular`, the concept graph's uuid is `39999:<TA>:tapestry-protocol-rule-concept-graph`, and its `graph` block lists the header under `word.slug` beside its superset. One of the six doubled headers (`nostr-event-tag`) has two `json` tags with identical values, so `head(collect(DISTINCT …))` gives one row and one value. The new route answers 401 there, as expected of an instance that does not run this branch.
- Staging's graph has 46 concept headers (`/summaries`, 15.8 kB), so the unpaged answer is small on a prod-scale graph.

## Concept-graph integrity

- [x] Handles are in `kind:pubkey:slug` form. `dTagOfHandle` (`conceptOptions.mjs:13`) splits on the first two colons only.
- [x] No concept definition changed; no firmware reinstall.
- [x] The work was oriented by the graph's own reads (`/summaries`, `/core-nodes`) on a live graph, as the ADR's Context records.

## Architecture invariants and the TA pubkey rule

- **TA pubkey.** No 64-hex literal is added anywhere in the diff (`git diff … | grep '^+.*[0-9a-f]{64}'` is empty). The client takes it from `useConfig()` (`useConceptOptions.js:19`); the server route uses no pubkey. Test fixtures use stand-ins (`a…a`, `ab…ab`). No `LEGACY_*` constant is touched.
- **Point of view, and filtering at read time.** The server returns every concept header; the "instance's own" filter is applied in the client at read time (`conceptOptions.mjs:81–83`). Nothing is stored per point of view. Which concepts the picker offers is the owner's settled scope.
- **Permissionless publishing.** No write is gated or changed.
- **Local-first (BIBLE §30).** The change moves two reads toward the graph and writes nothing; no path can discard graph state.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging (the only added `console.error` is the handler's error log, the file's pattern).
- [x] No commented-out code.
- [ ] Error paths: one regression in the picker hook, non-blocking 1.
- [x] Races: both hooks keep their `cancelled` guard after every `await`.
- [x] Security: the new route takes no input. The member handle goes through `encodeURIComponent` in the existing client. The route exposes nothing `/core-nodes` and `/summaries` do not already serve.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

Not applicable: the story traces to an acceptance frame, not a PRD, and changes no copy.

## Test the tests

All mutants were made in scratch copies under the session scratchpad (`git archive 4cebe12aa`), never in the worktree.

**Node, 20 mutants** against `graph-only-concepts-in-tapestries`, `create-tapestry`, `add-a-concept-to-a-tapestry` and `take-a-concept-back-out`:

| Mutant | Result |
|---|---|
| merge: no own-key filter | killed by P7 |
| merge: the relay's copy wins | killed by P5 |
| merge: relay-only headers dropped | killed by P6 |
| merge: graph headers ignored | killed by P4, P5, P7, P8, P11 |
| import map keyed by the header's uuid | killed by P10 |
| import map keeps a result with no graph block | killed by P10 |
| search text without the description | killed by P3 |
| name prefers `word.name` | killed by P1, P4, P5, P6, P9, P11 |
| descriptive slug from the d-tag only | killed by P1, P9 |
| options not sorted | killed by P8 |
| server: `lmdb:` pointer not resolved | killed by U2, U4 |
| server: headers with no JSON dropped | killed by U2, U3, U4 |
| server: the json tag a required `MATCH` | killed by U5 |
| server: unlabelled match | killed by U5 |
| import map uses not-found results | survived; equivalent (a not-found result has no nodes) |
| search text without `oKeys` | **survived** (non-blocking 3) |
| `conceptGraphSlug` from the d-tag only | **survived** (non-blocking 3) |
| hook: graph headers never passed to the merge | survived the Node suites (non-blocking 4) |
| hook: graph-first import resolution disabled | survived the Node suites (non-blocking 4) |
| hook: an error when either source fails | survived the Node suites (non-blocking 4) |

**Browser.** The last three mutants were built together (`vite build` of the scratch copy to a scratch `outDir`, served on port 4174) and the story's spec run against it: **G1, G2, G3 and G5 failed, each on its own assertion message; G4 passed** (the guard). The same spec on the real build: 5 passed.

## Findings

### Blocking

None.

### Non-blocking

1. **`ui/src/pages/tapestries/useConceptOptions.js:28–47`** — the rewrite dropped the old hook's `try / catch / finally`. `mergeConceptOptions` can throw: its sort calls `a.name.localeCompare` (`conceptOptions.mjs:86`), and a header whose `conceptHeader.oNames.singular` is a truthy non-string gives a non-string name (shown: headers `b`, then `a` with `oNames.singular: 42` → `a.name.localeCompare is not a function`). The old hook then showed "Could not load concepts: …" and cleared the loading state; the new one leaves an unhandled rejection and "Loading concepts…" forever on create and add. Only the owner's own data can trigger it. Asked change: wrap the body in `try { … } catch (err) { if (!cancelled) setConceptsError(err.message); } finally { if (!cancelled) setConceptsLoading(false); }`, or make the sort tolerant (`String(a.name)`).
2. **`tests/brainstorm/tapestry-graph-only-concepts.spec.js:202–212`** — AC3's last clause, "its per-concept detail views open", has no assertion; the test plan's coverage map does not claim it. The behaviour holds (reviewer probe, above). Asked change: after the `2 nodes · 1 edges` assertion in G3, click the member and assert the detail pane shows the concept and not "Not in the graph".
3. **`test/graph-only-concepts-in-tapestries.test.js:85, 96, 252, 266–281`** — two assertions cannot tell right from wrong on these fixtures. P3's "key form" needle `tapestryprotocolrule` is also the lower-cased label form, so dropping `oKeys` from the search text passes. P1 and P9 say `conceptGraphSlug` must be `oSlugs.singular`, and every fixture has `oSlugs.singular` equal to the d-tag, so deriving it from the d-tag passes; the live `nostr-event-tag` header (d-tag `nostr-event-tag`, concept graph named after `nostr-event-tagging`) is the case that would break. The code is right in both places (`conceptOptions.mjs:39–41, 48`, moved verbatim). Asked change: give the fixture a key that differs from its label, and add one header whose `oSlugs.singular` differs from its d-tag.
4. **`test/graph-only-concepts-in-tapestries.test.js:438–458` (S3, S4)** — the hooks' logic is guarded in `npm test` by source patterns only; three logic mutants that keep the patterns pass the Node suite and are caught only by the browser spec, which CI does not run (`.github/workflows/test.yml` runs `npm test`). This is the approved test plan's design and the project's standing practice with no jsdom. No change asked; the browser spec is the evidence for AC1–AC3 at the hook level and needs a hand run when these hooks change.
5. **`src/lib/conceptHeaders.js:20–23`** — no kept test executes the query (U5 matches its text; H1 skips until a stack serves the route). I ran it once by hand (above). Asked: after the staging deploy, run `TAPESTRY_BASE=https://staging.brainstorm.world node test/graph-only-concepts-in-tapestries.test.js` and confirm H1 passes instead of skipping.
6. **`ui/src/pages/tapestries/useTapestryGraph.js:74–79`** — the members' graph reads are awaited before any relay read of an import and have no time limit, so a slow graph (not a failing one) now delays every tapestry page, including tapestries whose members all have events; a handle listed twice is fetched twice. The ADR accepts one `/core-nodes` call per member. No change asked.
7. **`src/api/openapi.yaml:6579–6582`** — the new path sits directly under the `# Calculation History` banner comment, so the banner now labels a concept-graph route. Optional: move the entry above the banner.
8. **`engineering-team/stories/tapestries/8-graph-only-concepts-in-tapestries.md:39`** — "7 on david.tapestry.ninja … such as `39998:<other key>:nostr-relay`" could not be reproduced: on 2026-12-04 that instance's `/summaries` lists 84 distinct concept headers under one key, `nostr-relay` among them under the TA, which is what the ADR's table says ("all under the instance's TA"). Nothing in the code depends on the number; P7 covers the filter. Optional: correct or drop the count.

### Harness friction

1. **A Review gate cannot tell another session's load from a failure.** Two other sessions ran gates on this machine during the review; seven suites failed on fixed harness time limits and passed when re-run. Establishing that cost a second gate run and a base-commit comparison. Candidate `meta` row.
2. **`operations/lifecycle/migrate-job` K3 and K4 fail under load on the base commit too**, so on a busy machine the "nine known environmental suites" are ten. Candidate row beside the existing note on the nine.
3. **The test plan's browser command runs with Playwright's default workers.** On this 8 GiB machine that gave 24 page-load timeouts of 45 tests, and 8 with two workers; one worker gave 45 of 45. The documented command should carry `--workers=1` (`8-graph-only-concepts-in-tapestries.test-plan.md`, "How to run").
4. **The local control panel did not answer from the host** for the length of the review (above), so the gate's live tier gave no signal.

## Verdict

**PASS**

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place — by the session that commits this review (the Reviewer was told to leave only this file behind).
- [x] Completion detection performed by the committing session: the book stays Open. Its last frame bullet (the owner adds `tapestry-protocol-rule` on david.tapestry.ninja) needs the staging deploy; `/close-book` is not offered yet.
- [x] Non-blocking findings filed: 1 as OPEN.md row `2026-12-04-concept-picker-hangs-when-merge-throws`; 2, 3, 7 and harness friction 3 as row `2026-12-04-tapestries-8-review-test-gaps`; harness friction 1 and 2 as row `2026-12-04-co-tenant-gate-load-fails-suites`. Finding 5 (H1 on staging) is the ship step's check.
