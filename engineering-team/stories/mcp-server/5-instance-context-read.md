# Story 5: General context-for-a-question read operation (`graph context`)

**Status:** Draft
**Created:** 2026-12-19
**Type:** Proposal

## Background

Today, an assistant answering a question over a Tapestry graph chains three separate read operations: `graph search` to
find seed nodes, `graph walk` to follow relationships outward from the best matches, and `graph describe-node` to read
key fields and passages. As noted in `docs/GRAPH_OPERATIONS_CATALOG.md` §1 (`search` packages no walk yet, ADR
`graph-operations-first-slice/0008` Decision 8; `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md` §5 Question 7), any later
combined search-and-walk read should reuse `src/operations/walk.js` (ADR `graph-operations-first-slice/0014`) so its
traversal semantics match `graph walk`.

This story proposes a single bounded read operation — `graph context` (`GET /api/tapestry/graph/context`) — that takes
a question or query string, finds top matching seeds, performs a bounded walk from those seeds under a strict response
byte budget, and returns matched seeds, reached nodes, connecting paths and short passages in one call.

**Conditional trigger (gate before implementation):** This operation is **not** requested unconditionally. It should be
implemented **only if** controlled empirical answering trials over a representative Tapestry graph demonstrate that
agents chaining `graph search`, `graph walk` and `graph describe-node` measurably lose answers compared to a single
bounded context read (see Acceptance Criteria AC5 and ADR 0005 for the measurement protocol). **Draft proposal only: no
code or tests are included in this branch.**

## User-facing description

As an agent or MCP client answering a natural-language question over a Tapestry knowledge graph, I want a single read
operation (`graph context`) that combines keyword search with a bounded neighborhood walk under an explicit byte budget,
so I receive the relevant seed nodes, connected neighbors, shortest connecting paths and short field passages in one
round trip without blowing the context window or dropping second-hop connections.

As the instance owner, I want this operation built only if empirical evaluation proves multi-turn chaining loses
answers, and I want it to remain strictly generic (zero domain-specific concepts, zero LLM calls inside the instance,
strict POV enforcement and hard Neo4j/size bounds).

## Proposed acceptance criteria (for owner review)

- [ ] **AC1 — Generic read declaration (`graph context`, `GET /api/tapestry/graph/context`).**
  - Declared in `src/operations/catalog/graph/context.js` as `group: 'graph'`, `name: 'context'`, `kind: 'read'`,
    `access: 'owner-and-admins'` (and open to `reader` if Story 4 lands).
  - Opens no write transaction, writes nothing, and runs no LLM or embedding service inside the instance.
  - Reuses the existing `graph_search_text` full-text index (`graph search`) and `src/operations/walk.js` so search
    ranking, tag-node skipping and POV rules match `graph search` and `graph walk` exactly.
- [ ] **AC2 — Inputs and hard caps.**
  - `q` (required string, 1–300 characters after trimming): question or search terms.
  - `concept?` (tapestryKey): optionally scopes search seeds to elements of one concept's class thread.
  - `depth?` (integer, 1–3, default `1`): maximum walk hops out from seeds.
  - `direction?` (`out` | `in` | `both`, default `both`): walk direction.
  - `types?` (array of 1–50 relationship type names; omitted walks all non-tag relationships as `graph walk` does).
  - `maxSeeds?` (integer, 1–20, default `5`): maximum top search matches used as walk start nodes.
  - `budgetBytes?` (integer, `4096`–`262144`, default `65536`): hard byte budget for the serialized `data` payload.
  - `pov?` (`owner` default, or `everyone`): point of view applied to both search and walk.
- [ ] **AC3 — Bounded answer shape.**
  - Returns `{ q, words, pov, seeds, nodes, paths, kept, leftOut, tagsLeftOut, complete, stoppedReason, offloaded, budget }`:
    - `seeds`: up to `maxSeeds` matched nodes (Conventions five facts plus `kind`, `concepts`, `field`, `passage` ≤ 200
      chars, `score`).
    - `nodes`: unique nodes reached by walking from `seeds` that fit inside `budgetBytes`, nearest first (`depth`, then
      `tapestryKey`), each carrying the Conventions five facts plus `depth`, `start`, `concepts`, and a short `passage`
      (≤ 200 chars from description or matching/summary fields, or `null`).
    - `paths`: shortest connecting paths from `seeds` to included `nodes`, each step a Conventions six-fact
      relationship, deduplicated and capped to fit `budgetBytes`.
    - `complete` (`boolean`) and `stoppedReason` (`null` | `'budget'` | `'walk-bound'` | `'search-bound'`): explicitly
      report when results were truncated by `budgetBytes`, `walk.js`'s 10,000-relationship bound, or `search`'s 5,000-hit
      bound, naming `graph search`, `graph walk` and `graph describe-node` for deeper inspection.
    - `budget`: `{ limitBytes, usedBytes }` with `usedBytes <= limitBytes`.
- [ ] **AC4 — Explicit refusals.**
  - Refuses empty or over-300-character `q`, out-of-range `depth`/`maxSeeds`/`budgetBytes`, or invalid `types` with
    `400 invalid-input`; unknown or non-concept `concept` with `404 unknown-node` / `400 not-a-concept`; invalid `pov`
    with `400 unknown-pov`; unavailable full-text index with `503 search-unavailable`.
- [ ] **AC5 — Empirical gate before implementation.**
  - Before any code is written, an answering evaluation compares agents using existing reads (`graph search` +
    `graph walk` + `graph describe-node`) against a single-call context bundle on a fixed multi-hop question set.
    Implementation proceeds only if the evaluation documents a material rate of lost answers that `SKILL.md` guidance
    alone does not resolve (measurement method detailed in ADR 0005).

## Concepts touched

None.

## Out of scope

- Vector embeddings, semantic/LLM reranking, or calling external models inside the Tapestry instance.
- Domain-specific context assembly (goals, tasks, notes, or any single application ontology).
- Cursor pagination (callers needing exhaustive pages already have `graph search` and `graph walk`).
- Implementation code or test edits in this proposal branch.

## Open questions

1. Does empirical answering evaluation actually show lost answers with `graph search` + `graph walk` + `graph describe-node`,
   or is updating `SKILL.md` answering guidance sufficient?
2. If built, should `budgetBytes` default to 64 KiB (`65536`) or a tighter MCP-friendly default such as 32 KiB (`32768`)?

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0005-instance-context-read-operation.md`
- Catalog entry: none yet. ADR 0005 holds the row to add to `docs/GRAPH_OPERATIONS_CATALOG.md` §1 if it is accepted.
- Prior decisions: ADR `graph-operations-first-slice/0008` (Decision 8), ADR `graph-operations-first-slice/0014`,
  `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md` §5 Question 7
