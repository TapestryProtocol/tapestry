# Test Plan: Story 8 — Graph-only concepts in tapestries

**Story:** `engineering-team/stories/tapestries/8-graph-only-concepts-in-tapestries.md`
**ADR:** `engineering-team/decisions/tapestries/0008-graph-first-concept-reads.md`
**Date:** 2026-12-03

Two suites. The Node suite is the binding gate: it runs stack-free in `npm test`. The browser spec proves the criteria from the outside with every network call mocked; it runs when a server serves this branch's build.

- Node: `test/graph-only-concepts-in-tapestries.test.js` (registered in `test/registry.js`)
- Browser: `tests/brainstorm/tapestry-graph-only-concepts.spec.js`

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 — picked at create | P1 a graph-only header becomes a complete option; P4 it is offered when the relay lacks it; P9 it goes through the create builder with the right import | Node | unit |
| AC1 | G1 Create New Tapestry offers it and publishes it as a member | Browser | e2e, mocked |
| AC1 | S3 the hook loads the graph headers | Node | source |
| AC2 — added to an existing tapestry | P11 add through the existing builder | Node | unit |
| AC2 | G2 "add a concept" offers it and publishes it | Browser | e2e, mocked |
| AC3 — shows with its own graph | P10 a member's core nodes give its import's graph | Node | unit |
| AC3 | G3 the page draws header, superset and the edge between them | Browser | e2e, mocked |
| AC3 | S4 the page reads its members' core nodes | Node | source |
| AC4 — taken out | P11 remove through the existing builder; the import leaves with it | Node | unit |
| AC4 | G4 the control names it; the published tapestry lacks it and its import | Browser | e2e, mocked |
| AC5 — nothing lost, nothing twice | P2 same option from either source; P3 search text covers every naming form and the description; P5 one option, graph's copy used; P6 a relay-only header survives; P7 a handle returned twice is one option | Node | unit |
| AC5 | G5 the relay's concepts are still offered when the graph reads fail | Browser | e2e, mocked |
| AC6 — existing tapestries unchanged | G5 an event-backed tapestry renders from the relay when the graph reads fail | Browser | e2e, mocked |
| AC6 | S4 the relay read of an import remains | Node | source |
| AC6 | the four existing browser specs (`tapestry-create`, `-add-concept`, `-remove-concept`, `-exploration`), unchanged in what they assert | Browser | e2e, mocked |
| AC7 — stores agree, letter valid | P9 the letter still carries `word` + `tapestry` + `graph`; P11 members after add and after remove | Node | unit |
| AC7 | `test/brain-first-tapestry-authoring.test.js`, unchanged: the publish path this story does not touch | Node | existing |
| ADR Decision 1-A, the server read | U1–U5: one entry per header, JSON inline or from LMDB, unreadable JSON kept as null, one label-keyed query | Node | unit, injected |
| ADR wiring | S1 route registered; S2 client fetch; S5 BIBLE row; S6 route-table entry; S7 OpenAPI entry, not a gap line | Node | source |
| The read on a live stack | H1 `{ success, count, headers }`, one entry per header | Node | live, skips |

AC7's schema half ("the letter still validates against the tapestry concept's JSON Schema") has no new test: the letter's shape is built by `tapestryDraft.mjs`, which this story does not change, and P9 pins that a graph-only member produces the same node and import shape as any other.

## Edge cases

- [x] A header with no JSON, or JSON that does not parse: kept, with fallbacks from the d-tag (U3, P8).
- [x] A handle with no d-tag: no option (P8).
- [x] One source returns nothing or fails: the merge takes `undefined` (P8); the hook settles each load on its own (S3); the browser guard (G5).
- [x] A graph concept under another key's handle: not offered (P7).
- [x] Core-nodes results that are null, not found, or without a graph block: skipped (P10).
- [x] Graph and relay copies differ: the graph's is used (P5).
- [ ] Not covered: a tapestry authored by a peer whose concepts this graph does hold. The page would show the graph's copy; no fixture exercises it.

## Changes to existing tests

- `test/add-a-concept-to-a-tapestry.test.js` S6 — re-aimed. It required the string `searchText` in `useConceptOptions.js`; the option builder moves to `conceptOptions.mjs` (ADR), so S6 now accepts it in either file. It still requires the kind-39998 relay scan in the hook.
- The four existing browser specs — each `mock` gains one route: `**/api/concept-graph/**` answers empty. After this story the pages call the graph reads, and without the mock those calls would reach whatever server is under test and pull its real concepts into a mocked page. No assertion in those specs changed.

## Test infrastructure

- Test framework: Node built-in runner (`node test/test.js`) and Playwright.
- Concept Graph API: H1 reads `TAPESTRY_BASE` or `http://127.0.0.1:$TAPESTRY_PORT`. The local stack serves the main checkout, not this worktree, so H1 skips locally (the route table answers 401 for a route it does not know) and binds on staging after deploy.
- Firmware state: none.
- Fixtures: inline. The pubkeys are stand-ins (`a…a`, `ab…ab`); no deployment's TA is written down.
- Browser run: build this branch's UI (`cd ui && npx vite build`), serve `dist/` with `vite preview`, and point Playwright at it.

## How to run

```
node test/graph-only-concepts-in-tapestries.test.js
```

```
npm test
```

For the browser spec, against a preview of this branch's build on port 4173:

```
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4173 npx playwright test tests/brainstorm/tapestry-graph-only-concepts.spec.js --project=chromium
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-03 at commit `b89ab89e6`.

Node suite: 0 passed, 23 failed, 1 skipped. Every failure names the missing piece; none is an import error or a typo. One message per class:

```
FAIL  U1: shapeConceptHeaders returns one { handle, name, json } per row, parsing an inline JSON string
      src/lib/conceptHeaders.js does not exist yet — the graph read of every concept header (ADR tapestries/0008, Implementation notes: CONCEPT_HEADERS_CYPHER, shapeConceptHeaders, listConceptHeaders) is not implemented.
FAIL  P1 (AC1): a graph-only concept header becomes a complete picker option
      ui/src/pages/tapestries/conceptOptions.mjs does not exist yet — the pure option builders (ADR tapestries/0008: optionFromHeader, optionFromEvent, mergeConceptOptions, importGraphsFromCoreNodes) are not implemented.
FAIL  S3 (AC1, AC5): the picker hook loads the graph headers AND the relay scan, and builds its options through the shared merge
      useConceptOptions.js does not load the graph's concept headers — a graph-only concept can still not be picked.
FAIL  S6: the new route is in the route table as a public read, like the other concept-graph reads
      src/middleware/routeAccess.js has no entry opening GET /api/concept-graph/concept-headers — a route with no entry is the owner's side's (fail closed) …
SKIP  H1 (live): the new read answers { success, count, headers } with one entry per concept header
graph-only-concepts-in-tapestries: 0 passed, 23 failed, 1 skipped
```

Browser spec, Chromium, against a `vite preview` of this commit's build: 3 failed, 2 passed.

```
G1 (AC1)  FAIL  a concept the graph holds with no event must be offered by the picker — "Add tapestry protocol rule" never appears
G2 (AC2)  FAIL  waiting for getByRole('button', { name: 'Add tapestry protocol rule' })
G3 (AC3)  FAIL  the member's concept graph has no relay event; it must be read from the graph — /2 nodes · 1 edges/ not found
G4 (AC4)  PASS  (guard)
G5 (AC5, AC6)  PASS  (guard)
```

G4 passes before the fix because taking a member out never depended on the picker knowing it: the control reads the authored node's name, and the import is matched by its d-tag. It stays as a guard. G5 passing before the fix also proves the "2 nodes · 1 edges" assertion G3 relies on is the text the page renders when an import resolves.

Suites re-run after the edits to existing tests: `create-tapestry` 22 passed, `add-a-concept-to-a-tapestry` 23 passed, `take-a-concept-back-out` 22 passed, `openapi-coverage` 13 passed, `admin-action-sweep` 9 passed.
