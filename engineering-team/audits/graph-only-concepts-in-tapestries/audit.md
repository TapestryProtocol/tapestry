# Build Audit: Graph-Only Concepts in Tapestries

**Book:** `engineering-team/audits/graph-only-concepts-in-tapestries/book.md`
**Date:** 2026-12-05
**Branch / commit range:** `2dac868c1..0b87cc21e` (feature branch `feat/graph-only-concepts-in-tapestries`, merged to `staging` as TapestryProtocol/tapestry#255, merge commit `0b87cc21e`; phase ladder `51b4e3d23` story → `b89ab89e6` ADR → `de08195e0` failing tests → `4cebe12aa` implementation → `b0bbf9abc` review)
**Provenance:** Acceptance-frame (anchored at intake, 2026-12-03, before any phase ran)
**Confidence:** high

> The Build Audit is the **as-built record**: what the product is now, with sources. It does not propose changes; the seed does.

## 1. What shipped

- **A concept that exists only in the graph can be a member of a tapestry.** The concept picker on Create New Tapestry and on "add a concept" now offers every concept header the instance's graph holds under its Tapestry Assistant, whether or not an event stands behind it. — `stories/done/tapestries/8-graph-only-concepts-in-tapestries.md` (AC1, AC2)
- **Such a member shows with its own graph.** A tapestry's page reads each member's concept graph from the graph first and from the relay otherwise, so a graph-only member is drawn with its header, superset and the edge between them, and can be taken out again. — same story (AC3, AC4)
- **Nothing that could be picked before is lost.** A header only the relay holds is still offered, each concept is offered once, and when one of the two reads fails the picker shows what the other returned. — same story (AC5, AC6)
- **A new public read of the graph's concept headers.** `GET /api/concept-graph/concept-headers` answers every concept header with its JSON, resolved from Neo4j and the Tapestry LMDB. — ADR `decisions/done/tapestries/0008-graph-first-concept-reads.md`, Decision 1-A

## 2. Epics & stories rolled up

### Epic: `tapestries` (reactivated 2026-12-03 for this book; re-retired Done at this close)

| Story | Delivered | Status | Review |
|---|---|---|---|
| #8 graph-only-concepts-in-tapestries | Picker and import lookup read the graph first, the relay second | Done | `reviews/done/tapestries/8-graph-only-concepts-in-tapestries.md` (PASS, one round, no blocking findings) |

## 3. As-built inventory

Derived from the diff (`git diff 2dac868c1 0b87cc21e`, 28 files, 1,615 insertions, 54 deletions).

- **Server:**
  - `src/lib/conceptHeaders.js` (new): `listConceptHeaders`, one label-keyed query over `ConceptHeader` nodes, each header's `json` tag resolved through `tapestry-resolve`. A header whose JSON is missing or unreadable is returned with `json: null`, not dropped.
  - `src/api/concept-graph/index.js`: the handler and the route `GET /api/concept-graph/concept-headers`, answering `{ success, count, headers: [{ handle, name, json }] }`, 500 on error.
  - `src/middleware/routeAccess.js`: the route is a public read, like the other concept-graph reads.
  - `src/api/openapi.yaml` and `BIBLE.md`: one entry each for the route.
- **Client:**
  - `ui/src/pages/tapestries/conceptOptions.mjs` (new, React-free): `optionFromHeader`, `optionFromEvent`, `mergeConceptOptions`, `importGraphsFromCoreNodes`. The option's field rules are the old loader's, moved without change.
  - `ui/src/pages/tapestries/useConceptOptions.js`: loads the graph's headers and the relay scan together and merges them. The graph's copy wins; only handles under the instance's Tapestry Assistant are taken from the graph.
  - `ui/src/pages/tapestries/useTapestryGraph.js`: fetches each member's core nodes and resolves an import from them when the graph holds the concept; reads the relay for the rest.
  - `ui/src/api/conceptHeaders.js` (new): the fetch.
- **Not changed:** the publish path, `tapestryDraft.mjs`, the three authoring components, `tapestryBrainWrite.js`. The tapestry letter's shape is what it was.
- **Domain:** no concept definition changed; no firmware reinstall. The Tapestry Assistant's key is read at run time everywhere; no key is written into code or tests.
- **Tests:** `test/graph-only-concepts-in-tapestries.test.js` (24 tests, registered in `test/registry.js`); `tests/brainstorm/tapestry-graph-only-concepts.spec.js` (5 browser tests, all network mocked). One existing Node test was re-aimed (`add-a-concept-to-a-tapestry` S6) and four existing browser specs gained one mock each, with no assertion changed.
- **Deploy state at close:**
  - **Staging:** live since 2026-12-04 15:21 UTC (deploy run `47363928793`, success in 1m49s). The new read answers without sign-in (46 headers); the story suite's live test passes against staging (24 passed, 0 failed, 0 skipped).
  - **Hosted Tapestries:** rolled by run `47363928915` the same day. On david.tapestry.ninja the read returns 84 headers, 36 of them with no event; `tapestry-protocol-rule` is among them and its concept graph resolves (2 nodes, 1 edge).
  - **Owner validation, 2026-12-04:** the owner added "tapestry protocol rule" to a tapestry on david.tapestry.ninja and reported "It worked". This is the frame's last bullet.
  - **Production (`main`):** not promoted. It rides the owner's next promotion.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Frame bullet 3: a graph-only concept shows with its own graph | Also fixes members that have a header event but no concept-graph event (`vulnerability` on david.tapestry.ninja): they no longer render as a bare node | added-beyond-scope | The same defect, fixed by the same lookup (ADR 0008, Consequences) | A few existing members gain their graph | — |
| 2 | ADR 0008 as approved | Two more files than its first implementation notes named: the route-table entry and the OpenAPI entry | constraint-discovered | The route table fails closed and the OpenAPI coverage test requires every route; found at Test Design when the live test failed with 401 instead of skipping (ADR 0008, notes marked "Added at Test Design") | None; without them the route would have answered 401 to everyone but the owner | §7, row `2026-10-11-adr-template-misses-route-table` |
| 3 | Frame bullet 4: nothing that was rendered before is lost | When building the options throws (a concept whose name is a non-string), the picker stays on "Loading concepts…" with no error; the old loader showed an error | accepted bug | The rewrite dropped the loader's `try / finally` (review, non-blocking 1). Only the instance's own malformed data triggers it; none exists on david.tapestry.ninja at close | An owner with such data would see a stuck picker | OPEN.md row `2026-12-04-concept-picker-hangs-when-merge-throws` |
| 4 | Story AC3: "its per-concept detail views open" | Holds, but no kept test asserts it; the reviewer checked it by hand | interpretation | The test plan's coverage map never claimed the clause (review, non-blocking 2) | None today; a regression there would not be caught | OPEN.md row `2026-12-04-tapestries-8-review-test-gaps` |
| 5 | Frame, out of frame: View Tapestries' read source, concepts under another key, publishing a concept because a tapestry names it, any redesign | None built, as stated | deferred | Story, Out of scope | The directory still reads the relay; a published tapestry can name a concept other instances cannot fetch | §6 |
| 6 | Story, Out of scope: "7 [concepts] on david.tapestry.ninja" under another key | The count was wrong: the shipped read shows none | interpretation | Review non-blocking 8; confirmed against the live read at ship | None; no code depended on it | Corrected in the story at this close |

**Undocumented work:** none. Every source and test hunk traces to the story, the ADR or the test plan. The ledger rows, the waiver and its two changelog rows trace to the review and to this close.

## 5. Quality state at close

- **Test gate at close** (run over the final tree, after the flip, the epic close-out and the waiver removal): `20261205T164409Z-11035-3aad [close-graph-only-concepts] started 2026-12-05T16:44:09.899Z on 34cb704c+dirty — FAIL, exit 1, 9342 passed, 83 failed, 588 skipped, 501/501 suites`. Nineteen suites failed; none reads a file this close changes (the close edits only `.md` records and removes one line of `scripts/harness-lint-waivers.txt`).
  - Nine are the environmental set on this machine: `router-stream-limit-on-connect` and the eight `operations/export/*` (OPEN.md row `2026-12-03-main-checkout-lacks-micromark`).
  - Ten are live-tier suites that depend on the local stack, which serves the main checkout and answered slowly or not at all during the run: `event-tagging-notes-by-author`, `unified-tags-directory`, `information-for-agents` ("got null"); `firmware-concept-elements-sets` ("no response from the stack"); `dictionary-concepts`, `list-headers-my-assistant-disposition` (timeouts); `attach-the-world`, `store-the-four-when-a-goal-is-captured-or-updated`, `return-the-four-on-every-read-surface`, `show-the-four-on-the-goal-screens-that-already-exist` (their fixtures did not land, or the local corpus lacks the cases they look for). Attributed from the run record's failure messages; not re-run alone. The local stack is tracked as OPEN.md #69.
  - In the same run: `harness-lint` PASS (85 passed), `graph-only-concepts-in-tapestries` PASS (23 passed, 1 skipped), `create-tapestry`, `add-a-concept-to-a-tapestry`, `take-a-concept-back-out`, `brain-first-tapestry-authoring`, `openapi-coverage` and `admin-action-sweep` PASS. `bash scripts/harness-lint.sh` on the final tree: clean, 0 violations, without the waiver.
- **CI on the PR:** `TapestryProtocol/tapestry#255`, 3 checks passing, 0 failing.
- **Review gate** (clean tree at `4cebe12a`): `20261204T130623Z-88839-3868` — FAIL, 16 suites, none from this diff: nine environmental, seven from another session's gate loading the machine (six re-ran PASS as `20261204T140342Z-47508-4cd7`; `migrate-job` fails the same way on the base commit under load).
- **Known open issues, accepted and tracked:** the picker hang (§4 #3); the test gaps (§4 #4); a failed graph read degrades to the relay's concepts with no message (ADR 0008, Consequences); `brainWrite` failures are UI-silent (OPEN.md #138).
- **Debt logged by ADR 0008:** the tapestry page fetches a member's core nodes at load and again on drill-down. The review adds that those reads are awaited before any relay read and have no time limit, so a slow graph delays every tapestry page (non-blocking 6, accepted by the ADR).
- **What CI does not guard:** the two hooks' logic is pinned in `npm test` by source patterns only. Three logic mutants pass the Node suite and are caught only by the browser spec, which CI does not run (review, non-blocking 4; the approved test plan's design).

## 6. Carry-forward register

- [ ] Picker stays on "Loading concepts…" when building its options throws (OPEN.md row `2026-12-04-concept-picker-hangs-when-merge-throws`).
- [ ] Test gaps from the review: AC3's detail-view clause, two fixtures, the browser command's worker count, an OpenAPI banner (OPEN.md row `2026-12-04-tapestries-8-review-test-gaps`).
- [ ] View Tapestries still reads the relay. Moving it to the graph is OPEN.md #136 stage 2, which stays open.
- [ ] A published tapestry may name a concept that has no event. Other instances show that member as a bare node until its owner publishes the concept, and the owner is not told (story, Out of scope).
- [ ] A failed graph read is silent in the picker; so is a failed graph write in the authoring flows (ADR 0008 Consequences; OPEN.md #138).
- [ ] The tapestry page reads each member's core nodes twice and waits for them without a time limit (ADR 0008 debt; review non-blocking 6).
- [ ] The hooks' logic has no test that CI runs (review non-blocking 4).
- [ ] Concepts in the graph under another key's handle are not offered (story, Out of scope).
- [ ] Production promotion rides the owner's next `staging` to `main` batch.
- [ ] The owner's wider question, raised with the ask and set aside for this fix: rebuild Tapestries graph-first, with better UX and more functionality. Product work; see the seed.

No item in an earlier audit's §6 is resolved by this book. The `brain-first-tapestry-authoring` audit's stage-2 item (the directory's read source, OPEN.md #136) is still open: this book moved the picker and the import lookup to the graph, not the directory.

## 7. Process findings (harness)

Retro inputs: the review's "Harness friction" section (four items), the book's ledger rows, this session's own friction, and `scripts/harness-stats.sh` at retro time (2,639 phase commits; 381 reviews decided, kick-back rate 0%, churn 3; books open 13 → 12 with this close, closed 101 → 102; cycle-time median 0d). This book ran human-gated; each finding below ports to Direction mode unchanged, since none depends on who answers a gate.

| Finding | Source | Terminal state |
|---|---|---|
| The ADR added a route and named neither the fail-closed route-table entry nor the OpenAPI entry; Test Design caught it only because the live test failed with 401 | ADR 0008 implementation notes ("Added at Test Design") | OPEN.md row `2026-10-11-adr-template-misses-route-table` (already open; this occurrence appended to it) |
| A Review gate cannot tell another session's load from a failure: seven `operations/*` suites failed on fixed time limits and passed when re-run | review, harness friction 1 and 2 | OPEN.md row `2026-12-04-co-tenant-gate-load-fails-suites` |
| The test plan's browser command runs with default workers, which times out on this 8 GiB machine | review, harness friction 3 | OPEN.md row `2026-12-04-tapestries-8-review-test-gaps` |
| The local control panel did not answer from the host during the review, so the gate's live tier gave no signal | review, harness friction 4 | declined: already tracked as OPEN.md #69 (the stale local image); no new lesson |
| Workflow 4 says the gate must be clean before the implementation commit; on this machine it never is (nine environmental suites), so the commit rested on a per-suite attribution | implementation phase, this session | declined: the cause is tracked as OPEN.md row `2026-12-03-main-checkout-lacks-micromark` (eight of the nine), and the fresh reviewer re-derived the attribution on a clean tree |
| The implementation commit's message attributed one suite before its re-run had finished (amended before the review) and described another by its re-run count, not its gate count (the reviewer noted it) | commit `4cebe12aa`; review, attribution section | declined: a single-session discipline error, caught by the session and by the review; the standing rule to quote the `gate:status` line already covers it |
| The story stated a count ("7 under another key") that nothing had measured | review, non-blocking 8 | declined as a harness change: corrected in the story at this close; the reviewer's re-derivation of measured claims is the control, and it worked |
