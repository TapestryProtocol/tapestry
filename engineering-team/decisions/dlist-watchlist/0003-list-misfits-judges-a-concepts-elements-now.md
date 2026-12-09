# ADR 0003: `graph list-misfits` judges one concept's elements now, from the graph's JSON, as the element writes judge it

**Status:** Accepted
**Date:** 2026-12-05
**Story:** `engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.md`

## Context

Story 3 lists one concept's elements that don't fit it now, with their problems, so the owner or an LLM can fix them with `graph update-node` (story 2). The owner chose its scope on 2026-12-05:
- one concept at a time, with the whole graph left to `rules check` (Loom A10.31);
- the owner's point of view by default, with `everyone` available;
- the two rules `tolerate` lets through, rule 7 `element-fits-schema` and rule 10 `enumerated-value-allowed`, with JSON not yet built named apart.

**Orientation.** `/api/concept-graph/summaries` answered on :7778 on 2026-12-05, but that stack's graph is the local dev graph (empty of firmware's graph-rule elements), and it serves the main checkout, not this worktree. So, as ADRs 0001 and 0002 did, I followed AGENTS.md §2's fallback ladder. The one concept the change touches is `39998:<TA>:graph-rule`, whose elements 7 and 10 `node src/firmware/graph-rules.js` makes from `docs/GRAPH_RULES.md` (`firmware/versions/v1.0.0/concepts/graph-rule/elements/element-fits-schema.json` and `enumerated-value-allowed.json`). Re-verify its handle against a live graph.

**Three ways the graph already judges an element, and which JSON each reads:**

| Reader | JSON it judges | What it sets aside | Where |
|---|---|---|---|
| The element writes (create-element, update-node, add-to-concept), and `tolerate`'s findings | The graph's JSON: the node's json tag, or, for a node kept beside, its letter's with `tapestryOwnSections` laid over it (`M.jsonOf`'s `view`) | Problems only about `graphContext`, which the derive step builds later (answered `waiting`); the install record's sections a node carries | `Sch.findingsOf` over `{ concept, json, record }`, rule 7's write form; rule 10's `{ concept, json }` |
| Rule 7's check form, for `rules check` (A10.31, not run yet) and the property operations' reports | The derived cache: the node's tapestryJson in the tapestry-store | Only the install record's sections | `element-fits-schema.js`'s `{ node, concept }` form; `_properties.js:1046` `reportOf` |
| The derive step | The tapestryJson it builds, kept as a dated verdict in `graphContext.parentJsonSchemas` | — | `src/lib/derivers/schema-verdicts.js` |

**The cache lags the graph.** `graph update-node` "leaves the derived cache as it is" (`update-node.js:13`) and answers `cacheOutOfDate` (`update-node.js:425`) until cache rebuild (A10.36). A node the derive step hasn't reached has no tapestryJson at all. So a list that read the cache would still name Dutch after `graph update-node` gave it its description, which is exactly what story 3's AC2 forbids. By CLAUDE.md principle 4, the graph is the definitive "me" and the cache is subordinate.

**How `graph list-elements` reads a concept** (`src/operations/catalog/graph/list-elements.js`):
- its walk runs from the header through the class thread, sets included, each element once (`walkOf`, line 34);
- it applies the point of view with `R.trust` and counts `kept` and `leftOut` across the whole list in one read;
- it pages in tapestryKey order with `R.pageOf` and `R.encodeCursor`.

It is a pure Cypher read: every element on a page is one the query returned.

**How `rules check` walks** (`src/operations/catalog/rules/_rules.js:104`, `WALK = { read: 500, items: 20000, ms: 20000 }`):
- it judges a read of 500 items at a time;
- it stops when the page is full, at 20,000 items judged, or after 20 seconds, and says which in `stopped`;
- its cursor carries on. A page may hold fewer findings than `limit`, or none, and still have a cursor.

**The findings `tolerate` records.** `Sch.toleratedOf(f)` gives `{ rule, code, concept, message, problems }`, with the refusal's words minus "Nothing changed.", and `Sch.TOLERATED_ITEM` publishes that shape (ADR 0001 Decision 7; ADR 0002 Decision 8). Rule 10 judges each value from the owner's point of view, always (`enumerated-value-allowed.js:40`).

## Options considered

### Option A — a new read, `graph list-misfits`, judging the graph's JSON in the write form (chosen)

One concept's elements, from list-elements' walk and point of view. Each is judged with the same two rule calls the element writes and `tolerate` make, over the same JSON they read. It pages through elements in tapestryKey order with rules check's bounds, and names only the misfits and the elements it couldn't judge.

- **Pros:**
  - It gives the verdict `graph update-node` would give the node now. So a fix drops the node off the list at once, and a partial fix leaves only what is still wrong (AC2).
  - Its findings have the words and shape of `tolerated`, so an LLM goes straight from a finding to `graph update-node`.
  - It adds no stored state and nothing per point of view (principles 1 and 3).
  - list-elements stays a pure Cypher read.
- **Cons:**
  - It is a third reader, beside the cache's and the derive step's verdicts. Until cache rebuild (A10.36), a node changed since its cache was built can read differently here than in `rules check`'s later scan of the cache. The JSON-schema verdict on the node's JSON page can differ too.
  - Each element costs a read of its tags.

### Option B — `rules check` gains scans for rules 7 and 10, run with a concept as its scope

- **Pros:** one place for every rule; A10.31 is this check's home.
- **Cons:**
  - A concept scope there means the concept's structure (its property tree, its sets), not its elements.
  - It judges every author's nodes, with no point of view (story AC3).
  - Its node form reads the cache, so AC2 fails.
  - The owner ruled on 2026-11-17 that rule 7 over the graph waits for firmware's failing verdicts, two of whose ledger rows are still open.
  - A10.31 is Avi's.

### Option C — `graph list-elements` gains a `misfits: true` filter

- **Pros:** no new operation, and the walk, point of view and cursor are already there.
- **Cons:**
  - Paging changes meaning: a page could hold fewer than `limit` and still have a cursor, which list-elements never does today.
  - It gains time and item bounds, and `stopped`.
  - Its answer gains findings that its other callers never want.
  - Its counts (`kept`, `leftOut`) and the misfit counts (`judged`, `misfits`) would share one answer.

  A separate read keeps each contract simple.

Also weighed and set aside:
- **Reading the `misfit-tolerated` change entries:** that is history, what was wrong then (story Out of scope).
- **Reading the derive step's `parentJsonSchemas`:** a dated copy, stale by design.

## Decision

We chose **Option A**. Only Option A gives the answer AC2 asks for, judged now from the definitive graph, and gives it in the words `tolerate` and update-node already use, with no new stored state. Options B and C each bend an existing contract, and B lands in territory the owner has held back and that someone else owns.

### Decisions

1. **A new read, `graph list-misfits`.**
   - It is in the graph group, kind `read`, access `owner-and-admins`.
   - It opens no write transaction, writes nothing, records no change entry and signs nothing.
   - Inputs:
     - `concept`, required, a concept header's tapestryKey (`KEY_PATTERN`);
     - `pov` (`R.POV_INPUT`);
     - `limit` (`R.LIMIT_INPUT`, 1 to 200, 50 by default);
     - `cursor` (`R.CURSOR_INPUT`).
   - It has no `set` or `direct`: story 3 is a concept's misfits.

2. **Which elements.**
   - list-elements' concept walk (`walkOf` with `fromConcept: true, direct: false`): every node the class thread reaches, sets included, each once, `e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'`, in tapestryKey order.
   - Filtered by `R.trust('e')` with `R.trustParams(pov)`.
   - `kept` and `leftOut` are counted across the whole list in one read on every page, as list-elements counts them.
   - The two share the walk, not a copy of it: move `walkOf` and `types` out of `list-elements.js` into a shared place both require (for example `_fields.js` or a new `_walk.js`), and leave list-elements' answers unchanged.

3. **Which JSON, judged how.** For each element, the graph's JSON as `M.jsonOf` reads it: `view`, the node's json tag for one kept in its JSON, or its letter's json tag with `tapestryOwnSections` laid over it for one kept beside (`M.keptIn(facts)`). Never its tapestryJson.
   - **Rule 7, write form:** `Sch.findingsOf(read, 'element-fits-schema', items)` over `{ concept, json: view, record: facts.record }`. Problems only about `graphContext` are set aside, and so are the install record's sections the node carries.
   - **Rule 10:** `Sch.findingsOf(read, 'enumerated-value-allowed', items)` over `{ concept, json: view }`. It reads the owner's point of view, whatever `pov` is (story AC3).
   - Only the named concept is judged; an element's other concepts aren't.
   - Each finding becomes `Sch.toleratedOf(f)`, so its message is the refusal's words without "Nothing changed.", and its shape is `Sch.TOLERATED_ITEM`. Both rules run even when rule 7 finds a misfit, as `tolerate` runs them.
   - An element with neither finding isn't named.

4. **Named apart: what can't be judged.**
   - **`no-json`:** the node has no json tag, and nothing kept beside it.
   - **`unreadable-json`:** `M.jsonOf` refuses `unreadable-json`: json tags that differ, JSON that doesn't parse, a missing LMDB entry, JSON that isn't an object, or `tapestryOwnSections` that isn't JSON of an object. The why is that refusal's own words.

   Each is named in the same page, with its `outcome` and `problem` and no findings, and counted in `notJudged`, never as a misfit (story AC4).

5. **Refused up front, nothing changed.** Each is checked in this order before any element is judged:
   - **`unknown-node` (404):** the key names no node, or names a change entry. Same words as list-elements, with `input: 'concept'`.
   - **`not-a-concept` (409):** the node isn't a concept header (`ConceptHeader` or `ListHeader`). For a set or superset, the refusal says it lists a concept's misfits and names the set's concept when the walk up finds one.
   - **`no-schema` (409):** `Sch.schemaOf(read, concept)` answers a problem. The refusal says why, in rule 7's `no-schema` words.
   - **`unknown-pov` (400)** and **`invalid-cursor` (400):** as `reads.js` declares them.

   A `no-schema` finding that comes up mid-walk, because the schema changed between reads, refuses the call the same way.

6. **Paging and bounds: rules check's walk.**
   - It reads up to 500 elements at a time from the cursor's position (`e.tapestryKey > $after`) and judges them.
   - It stops for one of three reasons, and `stopped` says which:
     - `page-full`, when the next named element doesn't fit the page of `limit`;
     - `item-limit`, when it has judged 20,000 elements;
     - `time-limit`, when 20 seconds have passed, looked at between reads.
   - The bounds are `WALK` from `rules/_rules.js`, required, not copied.
   - **The cursor** is `R.encodeCursor('graph list-misfits', scope, position)`:
     - `scope` is `R.scopeOf([concept, pov.name])`;
     - `position` is `{ after, judged, misfits, noJson, unreadable }`: the last element judged, and the counts so far.

     `R.decodeCursor` checks the position's shape. `stopped` and `cursor` are null on the last page.
   - A page may hold fewer than `limit`, or none, and still have a cursor.

7. **The answer.**
   - `{ concept, pov, kept, leftOut, judged, misfits, notJudged, elements, stopped, cursor }`:
     - `concept` is `{ tapestryKey, name }`;
     - `pov` is `R.POV`;
     - `judged` and `misfits` are counted so far, up to the end of this page, and are the totals on the last page;
     - `notJudged` is `{ noJson, unreadable }`, counted the same way.
   - Each of `elements` is `R.NODE`'s five fields plus:
     - `keptIn`: `json-tag` or `beside`, `M.keptIn`'s answer, for the story's "in its own JSON or kept beside it";
     - `outcome`: `misfit`, `no-json` or `unreadable-json`;
     - `findings`: items of `Sch.TOLERATED_ITEM`, empty unless a misfit;
     - `problem`: the why for the two not judged, else null.

8. **Reading in chunks, the one way.** Split `M.jsonOf` into a read and a pure part:
   - `jsonFrom(facts, row, tags, kept, { letter })` gives `{ view, base, own, tags, jsonTags, cached }`, or throws the same `unreadable-json` refusal. It is what `jsonOf` does after `readNode` today.
   - A batch reader takes a chunk's keys and reads each node whole (for `N.factsOf`), with `tapestryOwnSections`, `tapestryJsonUpdatedAt` and its tags, in one read: U1's columns with `n` and `UNWIND`.

   `jsonOf` keeps its signature and answers, built on `jsonFrom`. One chunk of elements costs:
   - the walk's read;
   - one read of their nodes and tags;
   - each rule's own reads, over the chunk's items at once. Rule 7's `X.judge` compiles the schema once a call. Rule 10 reads the concept's enumerated fields once and judges every reference in one `UNWIND`.

   A finding is matched to its element by its `item` object: both rules give the item back. Never by a `node` key, since rule 7 reads an item with `node` as its check form.

9. **The words reach agents.**
   - **The declaration:**
     - The summary: "A concept's elements that don't fit it now, by its schema or by the values its enumerated fields allow, each with its problems, from a point of view".
     - The description says:
       - what it judges and which JSON;
       - that a fix with `graph update-node` shows on the next call;
       - the point of view, and that rule 10's values are judged from the owner's whatever `pov` is;
       - what `no-json` and `unreadable-json` mean;
       - the paging and bounds;
       - that the whole graph is `rules check`'s (A10.31), still to come.

     `/docs` and the agents' listing are made from it.
   - **`docs/GRAPH_OPERATIONS_CATALOG.md`:** a `list-misfits` row.
   - **`docs/GRAPH_RULES.md` rules 7 and 10:** the Check field says `graph list-misfits` judges one concept's elements now, in the write form over the graph's JSON, and that the whole graph waits for `rules check`. Then regenerate the two graph-rule element files with `node src/firmware/graph-rules.js`.
   - **`M.say.toleratedNote`** gains a sentence: "graph list-misfits with concept <key> lists what is left to fix." add-to-concept and update-node both say it (AC5).
   - **The tolerate paragraphs** of add-to-concept's and update-node's descriptions name it.
   - **BIBLE §10's Tolerated misfits bullet** names it.

## Consequences

- **What it enables.**
  - The owner, or an LLM, finds what is left to fix in a concept, judged as a write would judge it now.
  - The adopt tooling (later stories) and a cleanup agent can loop: list, fix with `graph update-node --tolerate`, list again.
- **What it constrains.**
  - Three readers can disagree about the same node, for named reasons:
    - this list reads the graph;
    - the cache's verdicts lag it until cache rebuild (A10.36);
    - `graph update-node`'s `concepts` answer reads what this list reads.

    When A10.31 builds rule 7's and rule 10's scans, it decides whether the whole graph is judged from the cache (ADR graph-operations-first-slice/0042) or from the graph, as here. A memo on A10.31, offered at ship time, says so.
  - list-elements' walk moves to a shared module. Its answers must not change.
- **Cost.**
  - A concept of N elements costs about N/500 rounds of three to five reads, plus ajv per element, bounded per call by `WALK`.
  - A concept with more than 20,000 elements takes several calls, which the cursor carries.
- **Debt and follow-ups.**
  - The live check on a running instance joins ledger row `2026-12-06-dlist-1-live-check-not-run`, as stories 1 and 2 did, unless a scratch stack boots.
  - A memo on Loom A10.31 at ship time, if the owner says yes.
- **Firmware reinstall required?** No. No concept definition changes. Graph-rule elements 7 and 10 change their text in the repository, as with ADRs 0001 and 0002. The owner doesn't reinstall from the repository.

## Implementation notes

- **New `src/operations/catalog/graph/list-misfits.js`.** The declaration is as Decisions 1, 5, 7 and 9 give it. Its refusals are `UNKNOWN_NODE` and `NOT_A_CONCEPT` (list-elements' codes and statuses; its `not-a-concept` words say it lists a concept's misfits), `no-schema` (from `element-fits-schema.js`'s refusals), `R.UNKNOWN_POV` and `R.INVALID_CURSOR`. Its `run`:
  1. checks the concept (`unknown-node`, `not-a-concept`), then its schema with `Sch.schemaOf` (`no-schema`);
  2. resolves `pov` with `R.resolvePov`;
  3. decodes the cursor;
  4. counts `kept` and `leftOut`;
  5. walks in chunks of `WALK.read`, judging each chunk (Decision 8) and adding to the page, until a stop of Decision 6;
  6. answers Decision 7's shape.
- **The walk, shared.** Move `types()` and `walkOf()` from `src/operations/catalog/graph/list-elements.js:28-43` to a shared `_`-module (it opens nothing when it loads, as the others don't). list-elements requires them from there.
- **`src/operations/catalog/graph/_memberships.js`:**
  - split `jsonOf` (`:387`) into `jsonFrom` (pure) and the read;
  - add the batch reader (for example `nodesWithJson(read, keys)`: one read whose rows give `n`, `own`, `cached` and the tags, grouped by key, with `N.factsOf` for each);
  - export both, and add them to the header's table;
  - `say.toleratedNote` gains Decision 9's sentence, with the concept's key.
- **`src/operations/catalog/graph/_schemas.js`:** nothing new. `findingsOf`, `toleratedOf`, `TOLERATED_ITEM` and `schemaOf` are used as they are.
- **`src/operations/catalog/rules/_rules.js`:** `WALK` is required from there. If requiring a rules module from the graph group isn't wanted, move `WALK` to `src/operations/reads.js`, and have `_rules.js` require it from there, unchanged.
- **Descriptions:**
  - `add-to-concept.js` and `update-node.js`: their tolerate paragraphs name `graph list-misfits`.
  - `src/operations/changes.js`: nothing (it records nothing).
- **Docs:**
  - `docs/GRAPH_OPERATIONS_CATALOG.md`: a row in the graph table, beside `list-elements`.
  - `docs/GRAPH_RULES.md` §7 and §10: Check fields, plus this ADR in Source.
  - `BIBLE.md`: the Tolerated misfits bullet.
  - Then `node src/firmware/graph-rules.js` regenerates `firmware/versions/v1.0.0/concepts/graph-rule/elements/element-fits-schema.json` and `enumerated-value-allowed.json`.
- **The internal CLI and `/docs`** are made from the declaration: nothing by hand. The external CLI reads the catalog, unchanged.
- **Tests are the Tester's** (Phase 3). What this design implies they cover:
  - a fix dropping the node, and a partial fix;
  - a beside node judged with its owner's section;
  - rule 10's value whose source element is taken out;
  - `pov` both ways;
  - `no-json` and `unreadable-json` apart;
  - the refusals;
  - paging across chunks, with each element once;
  - `stopped` at `item-limit` and `time-limit` with small bounds;
  - list-elements' answers unchanged after the walk moves;
  - `jsonOf`'s answers unchanged after the split;
  - the tolerated note's new sentence;
  - nothing written (no change entry, no node property changed);
  - an admin agent through the external CLI.

## Out of scope

- The whole graph, and `rules check`'s scans for rules 7 and 10: Loom A10.31.
- Making the three readers agree. Cache rebuild is A10.36, and the choice of the cache or the graph for the whole-graph check is A10.31's.
- A set or superset as the scope, and `direct`.
- Any other rule.
- Fixing: `graph update-node`, `graph remove-from-concept`.
- A UI page.
- Points of view other than the owner's and everyone's.

## Amendment 1 (Test Design, 2026-12-05): the walk is a function that takes its bounds

The test plan tests the `item-limit` and `time-limit` stops with small bounds, as `rules check`'s suite tests its own walk (`test/operations/rules/check-by-rule.test.js`, BR1 to BR3). A route can't be given small bounds, so the walk of Decisions 6 to 8 is a function of its own, in `src/operations/catalog/graph/_misfits.js`:

- `walk(read, { concept, pov, limit, from }, { bounds = WALK, now = Date.now } = {})` → `{ page, judged, misfits, notJudged: { noJson, unreadable }, stopped, next }`.
  - `concept` is the header's tapestryKey, already checked. `pov` is `R.resolvePov`'s answer. `limit` is the page's size.
  - `bounds` is `{ read, items, ms }`, as `WALK` is. `now` gives the time in milliseconds, looked at between reads.
  - `from` and `next` are Decision 6's position, `{ after, judged, misfits, noJson, unreadable }`. Each is null at the start and at the end.
  - `page` is Decision 7's elements, and `stopped` is Decision 6's.
- `list-misfits.js` checks its inputs and counts `kept` and `leftOut`. It calls `walk` with `WALK`, and encodes `next` as the cursor.

Nothing else in the ADR changes.

