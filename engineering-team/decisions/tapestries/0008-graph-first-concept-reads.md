# ADR 0008: Graph-first concept reads in the Tapestries pages

**Status:** Accepted
**Date:** 2026-12-03
**Story:** `engineering-team/stories/tapestries/8-graph-only-concepts-in-tapestries.md`
**Supersedes in part:** ADR `tapestries/0003` Decision 1 (the picker reads relay headers only) and ADR `tapestries/0002` finding F2 with its decision to resolve `graph.imports` from the relay only. Everything else in both stands, including "render as-authored" from the element's own `graph` block.

## Context

Two reads in the Tapestries pages go to the relay (strfry) alone, so a concept the graph holds without an event is invisible to them:

1. **The concept picker.** `ui/src/pages/tapestries/useConceptOptions.js:58` runs `queryRelay({ kinds: [39998], authors: [taPubkey] })`. It feeds create (`useCreateTapestry.js:34`), add (`AddConceptToTapestry.jsx:25`) and remove (`RemoveConceptFromTapestry.jsx:33`).
2. **A tapestry's imports.** `useTapestryGraph.js` resolves each `graph.imports` entry with `readByUuid` → `queryRelay({ kinds, authors, '#d' })`. A missing event is skipped, so the member shows as a bare node.

Both choices were deliberate in July 2026. ADR 0002 F2 found the graph's copy of `dog-concept-graph` differing from its event and concluded "never depend on Neo4j for tapestry data"; ADR 0003 Decision 1 rejected a graph-sourced picker for that reason and because `/summaries` lacks `word.slug`. BIBLE §30, ratified two days later, reverses the premise: the graph is the definitive "me", an event is a letter, and graph state may have no event behind it. ADR 0004 (per-concept views from Neo4j + LMDB) and ADR 0007 (brain-first writes) already follow §30. These two reads are what is left.

Orientation was against a live graph, david.tapestry.ninja, by its public reads (the local stack's graph is empty). Measured there on 2026-12-03:

| Fact | Count |
|---|---|
| Distinct concept headers in the graph, all under the instance's TA | 84 (`/summaries` returns 90 rows: six handles come back twice) |
| Of those, with a relay header (the picker today) | 48 |
| Graph-only (labels `ListHeader, ConceptHeader, TapestryNode`, no `NostrEvent`) | 36 |
| Relay headers with no graph node | 0 |
| Event-backed concepts whose header JSON is identical in graph and relay | 48 of 48 |
| Event-backed concepts whose concept-graph `graph` block is identical | 46 of 47 |
| The one that differs (`deployment`) | only in its nested `imports`, which the page never resolves |
| Event-backed header with no concept-graph event (`vulnerability`) | 1; it renders as a bare node today |
| Graph-only concepts whose header JSON carries `word.slug` and `oSlugs.singular` | 36 of 36 |
| Graph-only concepts whose concept-graph uuid equals `39999:<TA>:<oSlugs.singular>-concept-graph` | 36 of 36 |
| Graph-only concepts whose concept-graph lists the header under `word.slug` | 36 of 36 |

So the draft builders in `tapestryDraft.mjs` need no change: every input they take from a picker option exists in the graph in the same form, and the import uuid they derive is the uuid the graph's concept-graph node has.

Read cost matters because the staging and prod graphs hold about 32M FOLLOWS relationships. Timed on staging.brainstorm.world: `GET /api/concept-graph/node/:handle` (an unlabelled `MATCH (n {uuid})`) took 2.9 s; `GET /api/concept-graph/node/:handle/core-nodes` (label-keyed) 0.18 s; `/summaries` 0.67 s.

Constraints: no new packages, JS without a build step, the TA pubkey resolved at runtime (`useConfig().taPubkey`), and the story's AC5 (nothing pickable is lost; a relay header with no graph node is still offered).

## Options considered

### Decision 1 — where the picker's options come from

**Option A (chosen) — one new graph read of concept headers, merged with the relay scan.** A new public read, `GET /api/concept-graph/concept-headers`, returns every ConceptHeader as `{ handle, name, json }`, the JSON resolved through `resolveValue` (LMDB pointer or inline) the way `getConceptCoreNodes` does. The hook loads it and the existing relay scan together, keeps the graph headers under `39998:<taPubkey>:`, and merges by handle with the graph's copy winning.
- Pros: one request; every field the option needs (`word.slug`, `oSlugs.singular`, all naming forms, description) comes from the same header JSON the relay path parses today, so one pure function builds the option from either source and search behaves identically. Relay-only headers survive (AC5).
- Cons: one new endpoint, against the epic's "no new backend" guardrail. That guardrail allows a measured decision; this is it. It exposes nothing new: the same JSON is already public through `/core-nodes`.

**Option B (rejected) — `/summaries` for the list, `/core-nodes` when a concept is picked.** No new backend.
- Rejected: `/summaries` carries only name and a 200-character description, so search by plural, key, title or label forms would stop matching (AC5), and each of the three flows would gain an asynchronous step between picking and drafting.

**Option C (rejected) — publish a header event for every graph-only concept.** The picker would then need no change.
- Rejected: it makes a letter the precondition for using one's own graph, which is what §30 rules out, and the story puts publishing out of scope.

### Decision 2 — where a tapestry's imports are resolved

**Option A (chosen) — the graph first, through the members' core nodes; the relay for whatever is left.** For each authored member (a node with a `39998:` uuid in the element's own `graph.nodes`), call the existing `fetchConceptCoreNodes(handle)`. Where a result's `conceptGraph.uuid` equals an import's uuid, that import resolves to `conceptGraph.json.graph`. Imports still unresolved go to the relay exactly as today.
- Pros: no new backend; the read is label-keyed (0.18 s on a prod-scale graph); the integration half of the page and the per-concept half (ADR 0004) now read the same store. Imports that belong to no member, and members this graph does not hold (a peer's), fall through to the relay unchanged.
- Cons: for a member with both an event and a graph node, the page now shows the graph's concept graph. On the measured instance the two agree for every block the page reads. Where they ever differ, the graph is the owner's current truth and the event is the stale copy.

**Option B (rejected) — relay first, graph only when the relay has nothing.** Smallest visible change.
- Rejected: it keeps the letter as the authority and the graph as the spare, the inverse of §30, and leaves the page's two halves on different stores.

**Option C (rejected) — resolve each import directly with `GET /api/concept-graph/node/:handle`.**
- Rejected: that read is unlabelled and took 2.9 s per call on staging, and it returns the raw `json` tag, which may be an `lmdb:` pointer the client cannot follow.

## Decision

**Decision 1-A and Decision 2-A.** The picker's options are the instance's own concept headers read from the graph, with relay-only headers appended. A tapestry's imports resolve from the graph through its members' core nodes, then from the relay.

The set of concepts offered stays the instance's own (handle under its TA): the relay scan was always `authors: [taPubkey]`, and the graph filter is the same prefix, applied in the client at read time. Nothing is stored per point of view, and no write is gated.

## Consequences

- A graph-only concept can be picked, added, shown with its own graph, and removed. The story's AC1–AC4.
- `vulnerability`-style members (a header event but no concept-graph event) stop rendering as bare nodes. Not asked for, but the same defect.
- If either source fails, the picker shows what the other returned; it reports an error only when both fail. A failed graph read therefore degrades to today's behaviour without a message. Telling the owner is out of the story's scope.
- An instance whose graph is empty or stale (a fresh local stack) keeps today's relay-only behaviour through the merge and the fallback.
- A published tapestry may now name a concept and an import that no event stands behind. Another instance reading that letter shows the member as a bare node until the concept is published. Stated in the story; unchanged here.
- The tapestry page makes one `/core-nodes` call per member where it made one relay scan per import, and relay scans only for the leftovers.
- New debt: the page fetches a member's core nodes at load and again on drill-down (`TapestryDetail.jsx:108`). Sharing the result is a later tidy-up, not needed for correctness.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

Server:

- File: `src/lib/conceptHeaders.js` (new, CommonJS) — `CONCEPT_HEADERS_CYPHER`, `shapeConceptHeaders(rows, resolve)` and `listConceptHeaders(deps)`, on the pattern of `src/lib/conceptCoreNodes.js`: `runCypher` and `resolveValue` lazy-required or injected through `deps`, and `coerceJson` reused from `conceptCoreNodes.js`. The Cypher matches `(h:ConceptHeader)`, optionally its `json` tag, and returns `h.uuid AS handle, h.name AS name, head(collect(DISTINCT j.value)) AS json`, ordered by name. A header whose JSON is missing or unparseable is returned with `json: null`, not dropped. The query groups by header, so a header with two `json` tags is one row; `mergeConceptOptions` keeps one option per handle regardless (six handles on the measured instance come back twice from `/summaries`).
- File: `src/api/concept-graph/index.js` — add `handleConceptHeaders` and register `GET /api/concept-graph/concept-headers` beside the other four routes; answer `{ success, count, headers }`. Add it to the file's header comment.
- File: `BIBLE.md` — one row for the new route in the concept-graph table (near line 577).
- File: `src/middleware/routeAccess.js` — `'GET /api/concept-graph/concept-headers': PUBLIC_READ`, beside the other concept-graph reads. Without an entry the route table fails closed and a visitor gets 401. *(Added at Test Design, 2026-12-03: the first draft of these notes missed the route table.)*
- File: `src/api/openapi.yaml` — a path entry for the new route. `test/fixtures/openapi-known-gaps.json` only shrinks, so the route is documented, not listed as a gap. *(Added at Test Design, 2026-12-03.)*

Client:

- File: `ui/src/api/conceptHeaders.js` (new) — `fetchConceptHeaders()`, on the pattern of `ui/src/api/conceptCoreNodes.js`.
- File: `ui/src/pages/tapestries/conceptOptions.mjs` (new, React-free, importable by the Node runner like `tapestryDraft.mjs`):
  - `optionFromHeader({ handle, json })` → `{ handle, shortSlug, conceptGraphSlug, descriptiveSlug, name, searchText }` or `null`. The d-tag is the part of `handle` after the second colon. Field rules are today's `toConcept`, moved verbatim, including its fallbacks when `json` is null.
  - `optionFromEvent(ev)` → builds the handle from `ev.pubkey` and the `d` tag, parses the `json` tag, and calls `optionFromHeader`.
  - `mergeConceptOptions({ graphHeaders, relayEvents, taPubkey })` → graph headers whose handle starts with `39998:${taPubkey}:`, then relay events whose handle is not already present; one option per handle; sorted by `name.localeCompare`.
  - `importGraphsFromCoreNodes(coreNodeResults)` → a `Map` from `conceptGraph.uuid` to `conceptGraph.json.graph`, skipping results that are null, not found, or without a `graph` block.
- File: `ui/src/pages/tapestries/useConceptOptions.js` — load `fetchConceptHeaders()` and the existing `queryRelay` scan with `Promise.allSettled`; set `concepts` from `mergeConceptOptions`; set `conceptsError` only when both are rejected. The hook's return shape does not change, so its three callers do not change.
- File: `ui/src/pages/tapestries/useTapestryGraph.js` — before resolving imports, take the element graph's `39998:` member nodes, fetch each one's core nodes (a failure counts as not found), and build the map with `importGraphsFromCoreNodes`. Resolve each import from the map; send only the misses through `readByUuid`. The resolved entries keep the shape `{ slug, uuid, graph }`, which `composeGraph` and `buildRemoveConceptDraft`'s matcher (a) already take.
- Not touched: `tapestryDraft.mjs`, `tapestryGraphModel.js`, the three flow components, the publish path and its brain write (ADR 0007).

Targets `staging`. This is not a security fix, so no port to another live branch is planned.

## Out of scope

- What View Tapestries reads (OPEN.md #136 stage 2).
- Concepts under another key's handle, and any per-point-of-view filtering of the picker.
- Publishing a concept, or warning that a picked concept is unpublished.
- Surfacing a failed graph read or a failed brain write in the pages (OPEN.md #138).
- Sharing one core-nodes fetch between page load and drill-down.
- Making `GET /api/concept-graph/node/:handle` label-keyed.
