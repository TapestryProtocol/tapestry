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

R2 judges the whole graph only. Its scan reads `CALL db.relationshipTypes() YIELD relationshipType AS key RETURN key`, and makes one item `{ kind: type, type }` per type, with the subject `{ kind: type, key: <type> }`. It orders and pages the items in memory by the subject's text, `type=<the type through encodeURIComponent>`, the text the walk makes of that subject, compared as the walk compares it. Like R0 and R8, R2 makes that text and its page itself: no file of `brain-rules/` requires the old rulebook's folder, so the folder stays apart from it (ADR 0057 Decision 1), and the walk refuses a scan whose subjects don't rise. A read of the types is as long as the number of types, never the number of links, and Cypher's order of names isn't the order of their encoded text (``BACK`TICK``, encoded `%60`, comes before `BACK_TICK`).

### Decision 3 — Verdict

For each type, in this order:

- declared by an instance of ρ: it holds;
- not declared, and the LMDB store couldn't give some element's json: unjudged, `json-unreadable`, since that element may declare it. The store couldn't give it when a read of it threw, or when the element's `lmdb:` reference found no entry there, or none that reads as json: a store that lost entries, or a graph restored without its store, says nothing of what the element declares. R8 reads ρ through the same helper, so π is left unjudged in the same cases;
- otherwise R2 counts the links of the type, `MATCH ()-[r:<type>]->() RETURN count(r)`. None: no finding, since no link uses it. Some: a finding, `not-declared`.

The type is written in backticks, each backtick in it written twice, so any name reads. The message gives the count, up to two links by the tapestryKeys of their ends (`MATCH (a)-[r:<type>]->(b) RETURN a.tapestryKey, b.tapestryKey LIMIT 2`), and, for the eleven of Context 4, what writes the type. When ρ's concept isn't in the graph, the message says the graph declares no type. `node` and `fix` are null; `choice` says to declare the type as an element of the relationship type concept, or to take its links out. When ρ's concept isn't in the graph there is no concept to declare a type in, so `choice` says to install the firmware again, as R8's does.

No type passes for its maker. The firmware written for the new rules declares all eleven, so on an instance that installs it these findings go away.

### Decision 4 — When it can't run

`canRun` answers as R8's: whole graph only, and an address for ρ. With none, `notRun` says `cannot-run` and why. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.

### Decision 5 — The count and examples live in the message

A finding as `rules check` and `rules check-brain` answer it (`_rules.js`, `answerOf`) has no field for a count or examples. R2 puts them in the message and adds no field, so the answer's shape, which both commands share, stays as it is.

## Consequences

- `rules check-brain` runs three rules: R0, R2 and R8. Twelve answer `not-built`.
- An instance whose graph holds links of a type firmware doesn't declare sees one finding per such type. On firmware v1.0.0, each of the eleven types of Context 4 that has links is one.
- R8's read of ρ now lives in `_rho.js`; a change to it reaches both rules.
- The cursor's version goes from `brain-rules-1` to `brain-rules-2`. A cursor made before R2 was built, and stopped at R8, would carry on past R2's place, so R2 would never run and `notRun` wouldn't name it; it is refused, `invalid-cursor`. The version is raised with each rule built.
- The fake Cypher engine of the tests runs `CALL db.relationshipTypes()` and a backtick written twice inside a quoted name.

## Measured

On a throwaway Neo4j 5.26, 2026-12-08, through `callOperation` with the real `graph.read` (a READ session), after a fresh install of firmware v1.0.0 by `lifecycle seed-firmware` (3,245 nodes, 3,714 links):

- The install's links have 13 types: `ENUMERATES`, `HAS_ELEMENT`, `HAS_TAG`, `IS_A_PROPERTY_OF`, `IS_A_SUPERSET_OF`, `IS_THE_CONCEPT_FOR`, the six `IS_THE_…_FOR` types of a concept's core nodes, and `REFERENCES`. The firmware declares all 13, and `AUTHORS` beside them. R2 judged 13 items and found nothing. (R0 found the missing uniqueness rule, since `lifecycle migrate` hadn't run.)
- Links of `TAGS` (three), `LIKES`, ``BACK`TICK``, `BACK_TICK`, `A B`, `Z:1+2` and `Ä` added: seven `not-declared` findings, in the order `%C3%84`, `A%20B`, `BACK%60TICK`, `BACK_TICK`, `LIKES`, `TAGS`, `Z%3A1%2B2`. Each count was right and each example named the links' ends. `TAGS`'s message named the tagging-edges pass. Pages of 1 gave the same seven, in the same order, in seven pages.
- The last `LIKES` link taken out: `db.relationshipTypes()` no longer listed `LIKES`, and R2 found the other six.
- The `HAS_ELEMENT` link from its set to the `HAS_TAG` element taken out, on a second fresh install: one finding, 2,777 links of `HAS_TAG`.
- ρ's header taken out: every type in use, 19 of them, `not-declared`, each message saying the graph declares no type; R8 `no-concept`.

No timing was taken. `count(r)` for one type reads Neo4j's count store, and the examples stop at two links.
