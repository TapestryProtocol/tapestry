# ADR 0005: General context-for-a-question read operation (`graph context`)

**Status:** Proposed. A proposal for the maintainers to rule on; nothing here is built.
**Date:** 2026-12-19
**Story:** `engineering-team/stories/mcp-server/5-instance-context-read.md`

## Context

An assistant connected to a Tapestry instance (via `clients/cli` or `clients/mcp`) answers questions by locating relevant
nodes and reading their connected neighborhood. Today that requires at least two to four tool calls in sequence:

1. `graph search` (or `graph resolve` / `graph lookup-name`) to find seed nodes matching terms from the question;
2. `graph walk` from those seed keys to find connected nodes and relationships;
3. `graph describe-node` on one or more nodes to inspect their fields and passages.

Earlier design work deliberately deferred packaging a walk inside `graph search` (ADR `graph-operations-first-slice/0008`
Decision 8; `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md` §5 Question 7) and established `src/operations/walk.js` (ADR
`graph-operations-first-slice/0014`) as the single walk engine any combined read should call. With `clients/mcp` now
built, the question becomes concrete: should the instance add a general bounded `graph context` read operation, or
should agents continue chaining `graph search` and `graph walk`?

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### Option A — Dedicated general read operation `graph context` (search + bounded walk under a byte budget), gated on empirical evaluation

Add `GET /api/tapestry/graph/context` (`src/operations/catalog/graph/context.js`) that:
1. runs the existing `graph search` query (`graph_search_text`) to collect up to `maxSeeds` (1–20, default 5) top seed
   matches under `pov`;
2. passes those seed keys to `src/operations/walk.js` (`depth` 1–3, default 1; `direction`, `types`, `pov`, respecting
   `walk.js`'s 10,000-relationship bound);
3. packs seeds, reached nodes (nearest first, each with a ≤ 200-char passage), and deduplicated shortest paths into one
   JSON response capped at `budgetBytes` (default 65,536; max 262,144), setting `complete: false` and `stoppedReason`
   whenever any bound trims output.

- *Pros:* One round trip for the common "gather grounded context for a question" job; deterministic byte budget prevents
  oversized payloads from flooding an assistant's context window; stays 100% generic (works across any user's ontology);
  reuses `graph search` and `src/operations/walk.js` directly without duplicating query or POV semantics.
- *Cons:* Adds one more operation to maintain and document across the catalog, `SKILL.md` and tests; slightly overlaps
  `graph search` + `graph walk`; unnecessary if assistants already chain existing reads reliably.

### Option B — Do not add a new operation; teach agents to chain `graph search`, `graph walk` and `graph describe-node`

Keep the read catalog as-is and rely on `clients/cli/skill/SKILL.md` (and `clients/mcp`'s generated instructions) to
guide agents through `graph search` -> `graph walk` -> `graph describe-node`.

- *Pros:* Zero new instance code, zero new surface area, composable primitives stay crisp and orthogonal, full cursor
  pagination remains available at every step.
- *Cons:* Every multi-hop question consumes multiple LLM tool-call turns; under short turn budgets or eager models,
  assistants can stop after `graph search` (missing 1- or 2-hop facts stored on linked nodes) or pull an oversized
  `graph describe-node` response and drop sibling branches.

### Option C — Add an optional `walkDepth` parameter directly to `graph search`

Extend `graph search` so callers can pass `walkDepth=1` and receive walked neighbors inline with each search page.

- *Pros:* No new operation name.
- *Cons:* Breaks `graph search`'s clean paging contract (a paged list of search hits ordered by score cannot easily
  combine cursor pagination with a global cross-seed byte budget and deduplicated multi-seed shortest paths), and bloats
  `graph search`'s result schema for every caller that only wants ranked matches.

## Decision

We recommend **Option A gated strictly by an empirical answering evaluation (defaulting to Option B until the gate is
met)**.

Specifically:

1. **Conditional trigger:** Do **not** implement `graph context` speculatively. First evaluate real answering quality
   using the existing read tools (`Option B`). Implement `graph context` (`Option A`) **only if** that evaluation shows
   lost answers that prompt/skill guidance in `SKILL.md` does not eliminate.
2. **How lost answers are measured (evaluation protocol):**
   - **Test corpus:** Fix a snapshot Tapestry graph containing multi-concept elements, cross-concept relationships,
     enumerated fields and at least one ambiguous name, paired with a curated set of 20–30 realistic questions (single-hop
     fact lookup, 2-hop relational queries, cross-concept synthesis, and negative "not in the graph" questions) with
     pre-recorded ground-truth facts (`tapestryKey`s and expected claims).
   - **Controlled comparison:** Run the same assistant model over MCP twice per question under identical turn and context
     budgets:
     - *Baseline (Option B):* Existing read tools (`graph_search`, `graph_walk`, `graph_describe_node`,
       `graph_list_concepts`, `graph_resolve`) guided by `SKILL.md`.
     - *Candidate (Option A):* Same read tools plus a prototype `graph context` call (or an equivalent single-call
       search + bounded-walk fixture) capped at 64 KiB.
   - **Metrics recorded per question:**
     1. *Lost-answer rate:* Fraction of ground-truth facts missing or wrongly answered because the agent stopped after
        search without walking, missed a second-hop node, or exhausted its tool-call budget.
     2. *Precision / hallucination rate:* Claims unsupported by returned graph nodes.
     3. *Efficiency:* Tool-call count, wall-clock latency, and total response bytes pulled into context.
   - **Decision threshold:** Proceed to implement `graph context` only if Option B shows a repeatable lost-answer gap
     (for example, ≥ 10% lost ground-truth answers on multi-hop questions after one round of `SKILL.md` instruction
     tuning) that Option A recovers without increasing unsupported claims.
3. **Catalog specification (if built):**
   - **Route & command:** `GET /api/tapestry/graph/context` · `tapestry graph context` · MCP tool `graph_context`.
   - **Kind & access:** `kind: 'read'`, `access: 'owner-and-admins'` (also open to `reader` if Story 4 is adopted).
   - **Inputs:**
     - `q` (string, required, trimmed 1–300 chars): question or keywords for `graph_search_text`.
     - `concept?` (string, `tapestryKey`): restrict seed search to elements of one concept's class thread.
     - `depth?` (integer, 1–3, default `1`): walk depth from seeds.
     - `direction?` (`'out'` | `'in'` | `'both'`, default `'both'`): walk direction.
     - `types?` (array of 1–50 strings): relationship types to walk; omitted skips tag nodes (`HAS_TAG`), matching
       `graph walk`.
     - `maxSeeds?` (integer, 1–20, default `5`): maximum top search matches passed as `from` to `walk.js`.
     - `budgetBytes?` (integer, `4096`–`262144`, default `65536`): hard serialized UTF-8 byte cap on `data`.
     - `pov?` (`'owner'` default, or `'everyone'`): point of view.
   - **Result:**
     - `q`, `words`, `pov`;
     - `seeds`: array of matched seed nodes (Conventions five facts + `kind`, `concepts`, `field`, `passage` ≤ 200 chars,
       `score`);
     - `nodes`: array of reached nodes (Conventions five facts + `depth`, `start`, `concepts`, `passage` ≤ 200 chars or
       `null`), ordered nearest first (`depth`, then `tapestryKey`);
     - `paths`: array of shortest connecting paths (each step a Conventions six-fact relationship) for the included
       `nodes`, trimmed together with `nodes` so serialized `data` never exceeds `budgetBytes`;
     - `kept`, `leftOut`, `tagsLeftOut`, `offloaded`;
     - `complete` (`boolean`), `stoppedReason` (`null` | `'budget'` | `'walk-bound'` | `'search-bound'`);
     - `budget`: `{ limitBytes, usedBytes }`.
   - **Caps:** `q` ≤ 300 chars; search scan bound 5,000 hits (from `graph search`); walk bound 10,000 relationships
     (from `src/operations/walk.js`); `depth` ≤ 3; `maxSeeds` ≤ 20; each `passage` ≤ 200 chars; total serialized `data`
     ≤ `budgetBytes` (max 256 KiB).
   - **Refusals:** `invalid-input` (400), `unknown-node` (404, for `concept`), `not-a-concept` (400, for `concept`),
     `unknown-pov` (400), `search-unavailable` (503).

## The catalog row, if accepted

If the maintainers accept this record, this row goes into `docs/GRAPH_OPERATIONS_CATALOG.md` §1 (Graph reads), after
`walk`, and "At a glance" goes from 106 operations and 42 graph reads to 107 and 43:

| `context` | Bounded context for a question in one read: search top seed matches, then walk out from them through `src/operations/walk.js` under a byte budget, answering seeds, reached nodes, shortest connecting paths and short passages, from a point of view | `q` (1 to 300 characters), `concept?` (a concept header's tapestryKey), `depth?` (1 to 3, 1 by default), `direction?` (`out`, `in` or `both`, the default), `types?` (1 to 50), `maxSeeds?` (1 to 20, 5 by default), `budgetBytes?` (4,096 to 262,144, 65,536 by default), `pov?` → `q`, `words`, `pov`, `seeds` (matched nodes with `kind`, `concepts`, `field`, `passage` up to 200 characters and `score`), `nodes` (reached nodes nearest first with `depth`, `start`, `concepts` and `passage`), deduplicated shortest `paths`, `kept`, `leftOut`, `tagsLeftOut`, `offloaded`, `complete`, `stoppedReason` (`budget`, `walk-bound`, `search-bound` or null) and `budget` (`limitBytes`, `usedBytes`). No paging. Changes nothing | New. Today an agent chains `graph search`, `graph walk` and `graph describe-node`. |

## Decisions for the owner

1. **Whether to add `graph context` at all.** The recommendation is conditional: only if answering trials over a
   snapshot graph show answers lost with `graph search`, `graph walk` and `graph describe-node` that tuning the skill
   does not recover.
2. **Its bounds,** if added: up to 20 seeds, a walk of depth 1 to 3, and a byte budget of 4,096 to 262,144 (65,536 by
   default), with no paging.
3. **A new operation rather than a `walkDepth` input on `graph search`** (Option C), so search keeps its paging.

## Alignment with `CLAUDE.md` architecture invariants

1. **POV-first:** Every seed query and every walk hop runs under the caller's explicit `pov` (`owner` by default, or
   `everyone`), delegating directly to `src/operations/reads.js` and `src/operations/walk.js`. No global "canonical
   context" exists; switching `pov` dynamically changes which authors' nodes and connecting paths count.
2. **Decentralized-first:** Publishing remains permissionless and `graph context` reads across all authors' imported
   nodes, applying WoT trust filtering strictly at read time via `pov`. No author allowlist is enforced at write time.
3. **Filter at view time, not write time:** Context bundles are assembled on the fly from Neo4j and the existing
   `graph_search_text` index at query time. Zero materialized per-POV context tables, cached summaries or denormalized
   neighborhood blobs are written or stored.
4. **Local-first:** Pure read directly over Neo4j (the definitive self), returning locally-authored event-less elements
   and relationships alongside imported events, without touching strfry, relays or write transactions.

## Consequences

- **What this enables:** Gives the owner a concrete, catalog-aligned design and a falsifiable empirical gate before
  investing engineering time in a new composite read operation. Nothing is added to `docs/GRAPH_OPERATIONS_CATALOG.md`
  until the maintainers accept this record; the row to add then is under "The catalog row, if accepted".
- **What this constrains:** Keeps `graph search` clean and focused on ranked paged matching (rejecting Option C), and
  requires any future implementation to reuse `src/operations/walk.js` and enforce a hard byte budget.
- **New debt and stopgaps:** None (planned operation only; no code added until the empirical gate is met).
- **Firmware reinstall required?** No: no concept definitions change.
