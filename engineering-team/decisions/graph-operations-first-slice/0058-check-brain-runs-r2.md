# ADR 0058: `rules check-brain` runs R2, each relationship type in use declared by an instance of ρ

**Status:** Proposed
**Date:** 2026-12-08
**Story:** `engineering-team/stories/graph-operations-first-slice/58-check-brain-runs-r2.md`
**Builds on:** ADR graph-operations-first-slice/0057 (the folder, the command, R8's reading of ρ)

## Context

1. **R2.** "Every middle node is an instance of ρ." A triple is (a, t, b), and t is its middle node. The firmware's engine takes the type of every triple in the graph, and each one that isn't an instance of ρ breaks R2.
2. **The graph today.** A Neo4j link has one type, a name. The types in use are what `CALL db.relationshipTypes()` lists. On Neo4j 5 it lists the types some link has; a type whose last link was taken out can still be listed for a while, so a reader of it counts the links before it reports.
3. **ρ and its instances.** ADR 0057 Decision 5 reads them for R8: ρ is the concept header at `firmwareUuid('relationship-type')`, and an instance of ρ is an element (`HAS_ELEMENT`) of its superset or of a set under it by `IS_A_SUPERSET_OF`, at most 12 sets down. Firmware installs each relationship type as such an element, and names the type in its json tag as `relationshipType.alias`. Firmware v1.0.0 declares 14 types this way.
4. **The old entry.** The old rulebook's `relationship-type-allowed` judged only links an owner or admin adds, and let pass, as reserved, the types firmware declares and eleven the software writes: `INHERITS_FROM` (import nostr, from a `b` tag), `FOLLOWS`, `MUTES` and `REPORTS` (the trust pipeline), `TAGS` (the tagging-edges pass), `PROVIDED_THE_TEMPLATE_FOR` (graph copy-node), `IMPORT` and `SUPERCEDES` (graph merge-nodes), `SPECIFIC_INSTANCE` and `WOT_METRICS_CARDS` (each customer's cards) and `SERVES` (the second brain's goals). A scan of it, which listed the types in use and paged them by subject text, was written and never merged.

## Options considered

### Option A — Judge every type in use, and name the software's eleven in the message
*Pros:* It is the engine's R2. A reader sees why a type the software writes is there. *Cons:* An instance on firmware v1.0.0 reports each of the eleven it has links of.

### Option B — Let the eleven pass, as the old entry did
*Cons:* That is the old entry's narrower rule, not R2. The new firmware declares the eleven, so the pass would hide a real gap on an instance that runs v1.0.0.

### Option C — Leave the eleven unjudged, in `notJudged`
*Cons:* The rule can judge them: nothing declares them. `notJudged` is for what a rule can't read.

## Decision

We chose **Option A**.

### Decision 1 — Meaning

Each relationship type in use is a middle node. It holds when an instance of ρ declares it: an element of a set on ρ's class thread whose json tag's `relationshipType.alias` is the type. R2 and R8 read ρ's instances with one helper, `brain-rules/_rho.js`, which holds R8's read from ADR 0057 Decision 5 unchanged: the address from `_concepts.js`'s `firmwareUuid`, the types it walks from `rel()`, the bound of 12 sets, the json read through `readJson`. R8 now calls it, and answers as before.

### Decision 2 — Items and order

R2 judges the whole graph only. Its scan reads `CALL db.relationshipTypes() YIELD relationshipType AS key RETURN key`, and makes one item `{ kind: type, type }` per type, with the subject `{ kind: type, key: <type> }`. It orders and pages the items in memory by the subject's text, `type=<the type through encodeURIComponent>`, with the old rulebook's `subjectOf`, `subjectText` and `pagedKeys`, which the walk orders by. A read of the types is as long as the number of types, never the number of links, and Cypher's order of names isn't the order of their encoded text (``BACK`TICK``, encoded `%60`, comes before `BACK_TICK`).

### Decision 3 — Verdict

For each type, in this order:

- declared by an instance of ρ: it holds;
- not declared, and the LMDB store couldn't be read for some element's json: unjudged, `json-unreadable`, since that element may declare it;
- otherwise R2 counts the links of the type, `MATCH ()-[r:<type>]->() RETURN count(r)`. None: no finding, since no link uses it. Some: a finding, `not-declared`.

The type is written in backticks, each backtick in it written twice, so any name reads. The message gives the count, up to two links by the tapestryKeys of their ends (`MATCH (a)-[r:<type>]->(b) RETURN a.tapestryKey, b.tapestryKey LIMIT 2`), and, for the eleven of Context 4, what writes the type. When ρ's concept isn't in the graph, the message says the graph declares no type. `node` and `fix` are null; `choice` says to declare the type as an element of the relationship type concept, or to take its links out.

No type passes for its maker. The firmware written for the new rules declares all eleven, so on an instance that installs it these findings go away.

### Decision 4 — When it can't run

`canRun` answers as R8's: whole graph only, and an address for ρ. With none, `notRun` says `cannot-run` and why. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.

### Decision 5 — The count and examples live in the message

A finding as `rules check` and `rules check-brain` answer it (`_rules.js`, `answerOf`) has no field for a count or examples. R2 puts them in the message and adds no field, so the answer's shape, which both commands share, stays as it is.

## Consequences

- `rules check-brain` runs three rules: R0, R2 and R8. Twelve answer `not-built`.
- An instance whose graph holds links of a type firmware doesn't declare sees one finding per such type. On firmware v1.0.0, each of the eleven types of Context 4 that has links is one.
- R8's read of ρ now lives in `_rho.js`; a change to it reaches both rules.
- The fake Cypher engine of the tests runs `CALL db.relationshipTypes()` and a backtick written twice inside a quoted name.

## Measured

On a throwaway Neo4j 5.26, 2026-12-08, through `callOperation` with the real `graph.read`:

- [to be filled from the run]
