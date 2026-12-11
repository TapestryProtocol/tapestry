# ADR 0053: `rules check` goes rule by rule with a limit, a finding has a subject, and the install keeps its own list of rules

**Status:** Proposed (Avi approved building it on 2026-12-03; David reviews the decision in the pull request)
**Date:** 2026-12-03
**Story:** `engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.md`
**Amends:** ADR graph-operations-first-slice/0045 Decision 2 (a scan's page), Decision 3 (the id's second form), Decision 5 and Amendment 1 (the order, the counts, a finding's fields); 0047 Decision 5 (the order and the cursor); 0050 Decision 3 (`complete` on each page); 0037 Decision 10 as Amendment 4 has it (which rules the install runs)

## Context

1. **Every page runs the whole check.** `findingsIn` (`_rules.js`) runs each rule's scan and its `violations` over the whole scope, sorts the findings by node, and `check.js` cuts a page out. A graph with 500,000 nodes pays for all of it on each page.
2. **A finding needs one node.** The sort, the id (`<rule>:<tapestryKey>:<12 hex>`) and the cursor's position (`[node, rule, id]`) are each built on a node's key. Rule 6's items are `{ set }`. The rules still to come judge a link type, a link, a concept or a field.
3. **The install runs every rule with a scan.** `_seed.js` calls `rulesNamed()` with no names. It counts what was judged by `item.node`, which rule 6's items lack.
4. **The answers on pull request #248** (2026-12-03, read and approved by David):
   - A check goes rule by rule with a limit. `complete` must not be true before the last page. A rule that compares items with each other judges its whole set in one go. `lifecycle seed-firmware` moves with the change.
   - The install keeps its own list of rules. Its answer names the checkable rules it left out. A test fails when a rule gains a scan and is on neither list.
   - A finding by link type has no node, so the id and the cursor's position each need a second form.
   - Rule 12 stays as built, and moves to the new paging.
5. **`src/operations/graph.js` takes no time limit for a read.**
6. **A tapestryKey is 36 characters of hex and hyphens.** JavaScript and Neo4j put such text in the same order. The database holds one node for each key of a `TapestryNode`, so it has an index in that order.

## Options considered

### Option A — Rule by rule, each scan a page at a time, the place and the counts in the cursor
*Pros:* A call does a bounded amount of work, and a later call carries on from it. *Cons:* A scan's read is longer, `judged` and `found` mean "so far", and the findings come grouped by rule.

### Option B — Keep the sort by node, and bound each rule's work some other way
*Cons:* An order by node across rules needs every rule's findings before the first page can be cut. That is the cost this story removes.

### Option C — Run the check once, keep its findings, and page the stored result
*Cons:* It needs a store, a way to clear it, and an answer to a graph that changed since. A check that keeps its results is another task's.

## Decision

We chose **Option A**.

### Decision 1 — A finding's subject

- A rule may declare `subjectOf(item)`, which answers `{ kind, key }`. `key` is text, or a list of texts for a subject with parts. Left out, the subject is `{ kind: 'node', key: item.node }`, as rules 11 and 12 have it.
- A subject's text is its key when its kind is `node`. Otherwise it is `<kind>=<part>+<part>`, each part passed through `encodeURIComponent`, so no part holds `:` or `+`. Examples: `type=IS_A_FOO`, `link=<from key>+<TYPE>+<to key>`.
- A finding as the check answers it gains `subject: { kind, key }`. `key` is the node's tapestryKey, or the parts as they stand in the id. `node` is null when the subject isn't one node. For a subject that is one node and a finding that carries no `node`, the check reads the nodes of a page in one read.

### Decision 2 — The id's two forms

- **First form, unchanged:** `<rule>:<tapestryKey>:<12 hex>`, for a subject that is one node. Its digest covers what it covered. Every id rules 11 and 12 give stays the same.
- **Second form:** `<rule>:<kind>=<part>+<part>:<12 hex>`, for any other subject. Its digest covers the code, the subject, the parents and, when the finding carries a `key`, that key and its concepts.
- `parseId` reads both and answers `{ rule, subject: { kind, key }, text, digest }`. A kind of `node` in the second form isn't an id.
- `rules repair` finds a violation by its subject and its id. For a subject that isn't one node it lists the rule's items over the graph and keeps that subject's. A rule marked `whole` is given every item, since it compares them. No rule gives a second-form id yet.

### Decision 3 — A scan's page

- `scan(read, scope, page)`. `page` is `{ after, limit, inclusive }`. The scan answers at most `limit` items, one for each subject, in the order of the subjects' text, past `after`. With `inclusive: true` it starts at `after` itself. With no `page` it answers every item, as before.
- Rules 6, 11 and 12 add `ORDER BY` and `LIMIT` to their read for the `graph` scope. Rule 12 matches what it matched. Rule 11's reads ask for the label `TapestryNode` too (Decision 8). From the start, a read asks for keys past the empty one, so a node with an empty key is no item, and a read is short only at the rule's end.
- A concept's or a node's items are listed whole. The walk lists them once for a rule in a call, sorts them by subject and cuts each 500 from that list in memory. It still fails for a subject listed twice.
- `src/operations/rules/index.js` holds the two helpers a rule uses: `pagedKeys`, which cuts a sorted list, and `pageClauses`, which gives a read its `WHERE` part, its `ORDER BY` and its `LIMIT`. The limit is checked and written into the statement's text, as the other reads do.
- A rule marked `whole: true` is given no page. Its scan and its `violations` run once for a call, and its findings are paged from memory, by subject, then id.

### Decision 4 — The walk

`walk(read, scope, rules, { limit, from, bounds, now })` in `_rules.js` replaces `findingsIn`.

- **Order.** The rules go by their number in the rulebook, then by name. Inside a rule, by the subject's text. Inside a subject, by id.
- **Reads.** 500 items a read. Each read's items are judged by one call of the rule's `violations`.
- **Stops.** The walk stops when the next finding doesn't fit the page (`page-full`), when 20,000 items have been handed to the rules in the call (`item-limit`), or when 20 seconds have passed (`time-limit`). The last two are checked before each read. The numbers are first values. The section Measured, below, says what one graph showed.
- **A full page doesn't end the call.** The walk goes on past items with no finding, so a check whose findings fit the page exactly ends with no cursor.
- **Position.** `[rule, subject, id]`. A null subject is the rule's start. A null id means the subject is finished. An id means the page filled inside that subject: the next call judges the subject again, drops its findings up to that id, and doesn't count it twice.
- **A walk checks the scan.** A scan whose subjects don't rise, or that answers more than it was asked for, is an error, since the walk would loop or skip. Two findings of one subject with one id are an error too, since a place in the walk is a subject and an id.

### Decision 5 — The answer

| Field | Before | Now |
|---|---|---|
| order of `violations` | node, rule, id | rule (rulebook number, then name), subject, id |
| `judged`, `found`, `notJudged` | across all pages | so far, up to the end of this page |
| `complete` | the same on every page | false while `cursor` isn't null. On the last page, as ADR 0050 has it |
| `notRun`, `rules`, `scope` | the same on every page | unchanged |
| a finding | `node` required | gains `subject`. `node` is null when the subject isn't one node |
| a page | full unless it is the last | may hold fewer than `limit` findings, or none, and still have a cursor |
| `stopped` | | null on the last page, else `page-full`, `item-limit` or `time-limit` |

- **The cursor** holds the position and the counts so far: `{ at, judged, found, notJudged }`. Its fingerprint gains a version, so a cursor from before this change is refused `invalid-cursor`. A position that names a rule the call doesn't run is refused the same way.
- The counts aren't signed. A caller who edits a cursor misleads only itself.

### Decision 6 — Rule 6, `set-has-a-parent`

- **Scan.** The graph: every node labelled `Set` and not `Superset` that has an address. A concept: such nodes among its class thread's sets and the nodes its class thread reaches. A node: the node, when it is such a set. A node with no address, such as a card set, is no item, as `_sets.js`'s `kindOf` has it.
- **`subjectOf`** answers `{ kind: 'node', key: item.set }`, so its ids have the first form.
- **Many sets, two reads.** For more than one item, `violations` reads the sets in one read and their parents in one more (`_sets.js`, `nodesOf` and `parentsOf`). For one item it reads as it did, so `graph unlink-set`'s guard is as it was.
- **A finding from a check** has `fix: null` and a `choice`: nothing picks a parent for a set, and `graph link-set` or `graph delete-set` is the way on.

### Decision 7 — What the install runs

- `_seed.js` keeps `SEED_RULES`, the rules the install runs, and `SEED_LEFT_OUT`, each other rule that has a scan, with why. `rulesCheck` runs `SEED_RULES` alone.
- The answer's `rulesCheck` gains `leftOut: [{ rule, number, why }]`: each rule with a scan that the install didn't run. One on neither list is named too, with a `why` that says so, and a test fails for it.
- Its loop moves into `_rules.js` as `judgeNodes(read, rules, keys)`, which the install calls. It counts what was judged by subject.
- Rule 6 is on `SEED_RULES`, with rules 11 and 12. A fresh install of firmware 1.0.0 on Neo4j 5.26 showed no finding under any of the three, so `SEED_LEFT_OUT` is empty.

### Decision 8 — A rule finds a node by its key through `TapestryNode`

- The key's index is on the label `TapestryNode`. Rule 11 matched `(p:Property {tapestryKey: key})` in three of its reads, which no index serves: each key looked at every property. On a graph with 30,000 properties, one such read of 500 keys took 5.6 seconds. Matched as `(p:TapestryNode {tapestryKey: key}) WHERE p:Property`, it took 5 milliseconds and answered the same rows.
- Rule 11's reads now match that way. They answer the same for every node that has the label `TapestryNode`, which `lifecycle migrate` gives each node with a key.
- A property that has a key and lacks the label `TapestryNode` is not checked by rule 11: no scan lists it, so it isn't counted in `judged` and gets no finding. Before, it could get one. Two writers can leave such a node. `src/api/tapestry-key/index.js` gives a node a key and no label. `src/api/normalize/index.js` gives the label `Property` to a node matched as `NostrEvent`, which may lack `TapestryNode`. `lifecycle migrate` gives every such node the label. Until it has run, such a node isn't checked. The other reads of rule 11, rules 6 and 12, and the check's own lookup of a node already went through `TapestryNode`.
- Test BR12 reads the rule files and fails for a lookup by key through any other label.

## Consequences

- A call is bounded by its items and, between reads, by its time. A check of a big graph takes several calls.
- **Each read of rule 12's graph scan grows with the graph.** It walks from every header to every element, then sorts and cuts. On the larger graph below, a read of 500 keys cost 249,000 to 310,000 database hits. A read led by the key index answered the same 500 keys for about 12,000. What rule 12 reads was left as it is, and ledger row `2026-12-03-rule-12-scan-walks-every-element` holds the cheaper read. The reads of rules 6 and 11 cost about 4,000 hits each.
- A caller reads `judged` and `found` as so far, goes on until `cursor` is null, and expects findings grouped by rule. A caller that stopped at the first page with no findings must now look at `cursor` too.
- An agent that kept a cursor across the change gets `invalid-cursor`, and starts again.
- **A check of a concept lists it once for each rule in each call.** On a large concept that listing is the larger part of a call. Section Measured has the numbers.
- **One read has no time limit.** A slow read overruns the 20 seconds, and a whole rule is one such read.
- **A graph that changes between calls** can add or drop a finding, as before. The counts then describe no one state of the graph.
- **The rulebook lags.** `rules list-rules` says rule 6 is checked, while entry 6 says the check will run it later, until the rules' wording changes in one pass.
- A rule's scan must keep the order and the one-item-for-each-subject rule. The walk fails loudly when it doesn't.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/rules/index.js`: the contract (`scan`'s page, `subjectOf`, `whole`), `subjectOf`, `subjectText`, `pagedKeys`, `pageClauses`.
- `src/operations/catalog/rules/_rules.js`: `walk`, `judgeNodes`, `withNodes`, both id forms, `FINDING`. `findingsIn` and `nodeKeyOf` go.
- `src/operations/catalog/rules/check.js`: the cursor, `stopped`, the description.
- `src/operations/catalog/rules/repair.js`: `parseId`'s new answer.
- `src/operations/rules/property-has-one-parent.js`, `word-types-hold-concept-keys.js`: paged scans. Rule 11's lookups by key (Decision 8).
- `src/operations/rules/set-has-a-parent.js`, `src/operations/catalog/graph/_sets.js`: the scan, `subjectOf`, the `choice`, `nodesOf`.
- `src/operations/catalog/lifecycle/_seed.js`, `seed-firmware.js`: the two lists and `leftOut`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the `check` and `repair` rows.

## Measured

On Neo4j 5.26.10 in a container on a laptop, heap 768 MB, the operations called in one process. The numbers are from the code as it stands after the review's fixes, except where a line says otherwise. It isn't a benchmark.

- **A fresh install** of firmware 1.0.0 added 460 nodes. Its rules check judged 438 items under rules 6, 11 and 12 and found nothing. A check of that graph took 0.3 seconds: 480 judged, none found, 44 counted `no-json`.
- **A larger graph:** the install plus 30,000 sets, 30,000 properties and 30,000 elements, 123,225 nodes in all, with 200 findings put in by hand. One walk with no limits judged 90,460 items in 8.8 seconds, with 851 reads, and found the 200: 30 under rule 6, 60 under rule 11, 110 under rule 12. No read took longer than 110 milliseconds.
- **Paged, with the limits above:** `limit` 200 took 5 calls, of which 4 stopped at the item limit. `limit` 50 took 6 calls: 3 at the item limit, 2 at a full page. `limit` 1 took 200 calls. The slowest call took 4.5 seconds. Each run gave the 200 ids of the one walk, in the same order, and the same totals.
- **The time limit**, set to 250 milliseconds for the run: 29 calls, 28 stopped by it, the same 200 ids. This one was run before the review's fixes and not again.
- **Before Decision 8**, the one walk hadn't finished after 4 minutes, when it was stopped.
- **A concept's scope, on the concept that holds most of that graph:** 6 calls of `limit` 200, 5 of them stopped at the item limit, 0.5 to 3.2 seconds a call and 11 seconds in all, for 119,930 items judged and 170 found. One walk with no limits took 10 seconds and gave the same 170 ids. Before the walk listed a concept once for a call, the same 6 calls took 5.8 to 18 seconds each and 66 seconds in all.
- **A property with a key, two parents and no label `TapestryNode`**, made by hand: no scan of rule 11 listed it.

## Out of scope

- A scan for any other rule, and any repair.
- A time limit on a read, and timings on a graph of a million nodes or on a server under load.
- The rulebook's wording.

## Amendment 1 (2026-12-10, story graph-operations-first-slice #101) — rule 6 leaves the check

Decision 6 no longer holds for `rules check` and `rules repair`: they don't run rule 6's scan, and a call that names `set-has-a-parent` is refused `not-checkable` (ADR graph-operations-first-slice/0101 Decision 13). The scan stays in the rule's file, and `rulesNamed` still answers it, so the install's check runs it as before (ADR 0101 Decision 17). The text above stays as it was written.
