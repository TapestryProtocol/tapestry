# ADR 0001: The property operations take *word* with its `graphContext` beside it, and refresh the Tapestry LMDB after they write

**Status:** Accepted (owner, 2026-12-22), with Amendment 1
**Date:** 2026-12-22
**Story:** `engineering-team/stories/word-property-nodes/1-property-operations-accept-word.md`
**Amends:**
- ADR `graph-operations-first-slice/0018` Decision 3 (only a wrapped schema), for *word* alone, and its Decision 13, where `cacheOutOfDate` waited for A10.20.c.
- ADR `tapestry-explorer-change/0020` Decision 1, which lists the operations with work after the commit. Six more join.

Neither ADR is edited. This one records the amendments.

## Context

**What stops *word* today.** All in `src/operations/catalog/graph/`.
- `_properties.js:341` `schemaProblem` takes a JSON Schema with exactly one top-level property. *word*'s has two, `word` and `graphContext`, so every property operation refuses it `not-wrapped`. With `graphContext` set aside, the function finds no other problem in *word*'s JSON Schema on either instance.
- `_properties.js:310` `documentOf` rebuilds the JSON Schema with the concept's section alone. If *word* were only let past the check, the first write would drop `graphContext`.
- `_fields.js:175` `conceptOf` calls a concept `wrapped` when its key is the only top-level property. For any other it looks for the fields one level down, under a child property named for the key. *word*'s six nodes will hang on the primary property itself, so its fields would not be found.
- `describe-concept.js:353` reports `not-wrapped` by the same check.

**Why `graphContext` stays.** ADR `graph-operations-first-slice/0020a` (fact 5) holds that *word*'s JSON Schema governs `graphContext` on purpose. What judges it is spread over the document: `properties.graphContext`, `required`, `$defs` and one `allOf`.

***word* is the only concept like this.** On david.tapestry.ninja and on staging, no other concept's JSON Schema mentions `graphContext`. No other concept can take the key `word` for its elements' fields (ADR `graph-operations-first-slice/0020` Amendment 1). `_schemas.js:354` `isWordHeader(address)` already tells firmware's *word* from any other by its address, resolved at runtime.

**What leaves the Tapestry LMDB behind.** The six operations answer `cacheOutOfDate` and stop there. Three element operations already refresh their one node after the commit, through the write path's `afterCommit` hook and `refreshFromGraph` (`src/lib/tapestry-derive.js`). `import file` does it for a list of nodes (`import/file.js`, `refreshCopies`). `refreshFromGraph` holds the guard for principle 4 (BIBLE §29, §30): it leaves an entry that may hold what the graph doesn't, and says why.

**Which nodes a property write changes.** New and rewritten property nodes, the primary property, the JSON Schema node, the property tree graph and the Properties Set. The answers don't name them all, and neither does the change entry.

**Tried on 2026-12-22.** A throwaway copy of the code, with this design's reading and planning half, ran `set-schema`'s own load and commit as a dry run on *word*. It read each instance's public routes and wrote nothing.

| | david.tapestry.ninja | staging |
|---|---|---|
| Properties it would add | the six | the six |
| Filled in | `definitions` | `definitions` |
| `graphContext`, `$defs`, `allOf`, `required` | unchanged | unchanged |
| Words judged, and how many stop fitting | 2,935, none | 521, none |
| *word*'s two rows on the tab, over what it would leave | both pass | both pass |

- On david.tapestry.ninja, 92 words already don't fit *word*'s JSON Schema, and two have no stored JSON to judge. This write changes neither number.
- The staging run also left out the old `wordTypes` list, as story 2 may.
- The dry run doesn't cover the writes themselves, or the refresh after them.

**Concepts.** `39998:<SBA>:word`, `:property`, `:primary-property`, `:json-schema`, `:property-tree-graph` and `:properties-set`. They were read on the two instances. The local stack holds live agent memory, so its Concept Graph API was not used.

## Options considered

### Option A: let `graphContext` stand beside *word*'s own section, for firmware's *word* alone (chosen)
The shared readers learn one exception, by address. The rest of the write is what every concept gets.
- **For:** one write path, so *word* gets the same checks, report and change entry. Few lines. Every other concept is read as today.
- **Against:** a special case for one concept in shared code.

### Option B: accept a reserved section, `word` or `graphContext`, beside any concept's own
- **For:** it would also take *graph* and *dog*.
- **Against:** the readers look for a two-section concept's fields under a child property, so this changes where those concepts' fields live. The story keeps every concept but *word* refused in the same words.

### Option C: a one-off migration that gives *word* its six nodes and `definitions`
- **For:** the property operations don't change.
- **Against:** a second writer of property trees. *word* would still refuse every later change, which fails AC2.

## Decision

We chose **Option A**, because it makes *word* an ordinary concept to the property operations, with one exception stated in one place.

**1. One function says which top-level properties are a concept's own.**
- `_schemas.js` gains `ownKeys(top, word)`: the keys of `top`, less `graphContext` when `word` is true and `top` also holds `word`.
- `word` is true only when `isWordHeader` says so of the concept's address. If the instance's assistant key can't be read, it is false, and *word* is refused as today.
- `schemaProblem(doc, oKey, { word })` and `_fields.js`'s `conceptOf` both read a JSON Schema through it. So `load`, `commit`, `describe-concept`, the marks and the element operations agree on where *word*'s fields are.

**2. A write keeps what stands beside the section.** For *word*, `documentOf` puts the new section back among the frame's top-level properties, in their order. For any other concept it does what it does now.

**3. `set-schema` learns which concept it has before it refuses `graphContext`.**
- It checks the shape first, as now. When the only fault is `graphContext` beside `word`, it holds that refusal until the concept is read.
- If the concept isn't *word*, it gives the held refusal, word for word. A concept that is unknown, or locked by firmware safety, is refused for that first.

**4. `set-schema` refuses to change anything of *word*'s outside its own section.**
- When the JSON Schema *word* has now holds `graphContext`, everything in the given one except `properties.word` must equal it. The four fill-ins are applied to both first. The order of keys doesn't count.
- If anything differs, it refuses with a new code, `graph-context-kept` (409), which names each part, such as `properties.graphContext` or `allOf`. Nothing is written.
- This covers the whole outside, the title included, not a list of the parts that judge `graphContext`. A list would miss a keyword added later, such as `anyOf`.
- When the current JSON Schema can't be read, or has no `graphContext`, there is nothing to lose, and the given one is taken.

**5. All six operations refresh the Tapestry LMDB after they commit.** They are `add-property`, `update-property`, `remove-property`, `set-schema`, `enumerate` and `unenumerate`.
- **How.** Each declares `afterCommit`. `refreshCopies` moves from `import/file.js` to `_refresh.js`, and both use it. The guard stays `refreshFromGraph`'s.
- **Which nodes, in this order:**
  1. the primary property and the property nodes made or rewritten, parents first;
  2. the JSON Schema node and the property tree graph, when rewritten;
  3. the *property* concept's superset, when a property node was made or taken out;
  4. the concept's Properties Set, when what it holds or its labels changed.

  The sets come last because their stored JSON lists their elements by the names in those elements' own entries.
- **When the write changed none of these,** it refreshes the concept's primary property, property nodes, JSON Schema node, property tree graph and Properties Set. So giving the same JSON Schema again retries a refresh that failed, and changes nothing in the graph but the time stamp a refresh leaves. `update-node` does the same for its node.
- **What the answer says.** `cacheOutOfDate` is true when any of them is still behind. A new `cacheNotRebuilt` lists each one as `{ key, name, outcome, why }`, in `import file`'s shape.
- **How the hook gets the list.** `commit` hands each operation the list, and `apply` answers it in `cacheNotRebuilt` as not rebuilt yet. The hook then leaves only those that failed or were kept. If the hook never runs, the answer still names every node that may be behind.
- **A dry run and `already-gone`** answer an empty list, and refresh nothing.

**6. Nothing else about *word* changes.**
- Firmware safety still refuses it when on, before its JSON Schema or its properties are read.
- *word* and `graphContext` stay reserved keys: no element is made for *word*, or moved into it, by hand.
- *word*'s fields can now be marked, under the same rules as any concept's. Element operations already keep the copies of every concept a node belongs to.

## Consequences

- **What this enables.** One `set-schema` call puts *word* right, and the Node reduction tab shows it at once. Every property write, on any concept, leaves the Tapestry LMDB in line.
- **What this constrains.** No property operation can change what *word*'s JSON Schema says outside `word`, not even its title. That takes a protocol decision, and then a firmware change.
- **Time.** Each refreshed node costs several reads. Production's derive passes ran at 12 to 62 ms a node (721 nodes in 9 s and in 45 s). *word*'s first write refreshes 11 nodes, so about a second. A concept with 1,000 properties, the most allowed, could take a minute. The largest on these two instances has 22.
- **Reinstalls.** Once fixed on an instance, *word*'s JSON Schema node and primary property are edited firmware nodes. `lifecycle seed-firmware` keeps them unless told to take them. Taking them would bring back the JSON Schema without `definitions`, until `set-schema` runs again. This goes away once the corrected *word* is exported into firmware.
- **Known limits.**
  - A property node taken out keeps its stored entry, as any deleted node does (story, out of scope).
  - Sets above the *property* concept's superset aren't refreshed, as after `create-element`.
  - A repair that adds `wordTypes` keys to a word doesn't update the copies of a marked field. If `wordTypes` were marked, `map-fields` would catch it up.
- **Firmware reinstall required?** No. No concept definition or firmware file changes.

## Implementation notes

- `src/operations/catalog/graph/_schemas.js`: add and export `ownKeys(top, word)`, beside `isWordHeader`.
- `src/operations/catalog/graph/_properties.js`:
  - `schemaProblem(doc, oKey, { word = false } = {})` takes its `keys` from `ownKeys`. Its messages still list every top-level key.
  - `documentOf(frame, oKey, section, word)`: Decision 2.
  - `load`: `word: X.isWordHeader(h.uuid)` in what it returns, and given to `schemaProblem` (`:714`). `coreOf` also returns the node's name.
  - `commit`: pass `st.word` at `:778` and `:812`, and answer `cacheNotRebuilt`, the list of Decision 5, empty for a dry run.
  - New `outsideChanged(doc0, given)`: the names of the parts that differ (Decision 4), empty when `doc0` has no `graphContext`.
  - New refusal `GRAPH_CONTEXT_KEPT`. New answer piece `CACHE_NOT_REBUILT`. The `when` texts of both `NOT_WRAPPED` refusals name the exception. `CACHE`'s text drops "until cache rebuild (to come)".
- `src/operations/catalog/graph/set-schema.js:75–87`: Decisions 3 and 4. The section's key is `st.oKey` for *word*, else the one key as now. Declare `GRAPH_CONTEXT_KEPT` in `refusals`.
- `src/operations/catalog/graph/_fields.js:198`: `wrapped` through `ownKeys`. Load `_schemas.js` inside the function, since `_schemas.js` loads `_fields.js` the same way.
- `src/operations/catalog/graph/describe-concept.js:353`: pass `{ word }`, from the header's address.
- `src/operations/catalog/graph/_refresh.js`: take `refreshCopies` as it is, and add `refreshedList(data)`, the six operations' hook.
- `src/operations/catalog/import/file.js`: use `_refresh.js`'s `refreshCopies`. Its answer doesn't change.
- The six operations: `afterCommit`, and `cacheNotRebuilt` in `apply`'s data and in the result schema. `remove-property`'s `already-gone` answers an empty list.
- Docs: BIBLE §29's "What a write does after it commits", and the six rows and `describe-concept`'s in `docs/GRAPH_OPERATIONS_CATALOG.md`.
- The Explorer needs no change. It decides who may change a concept's properties by role, author and firmware safety, not by the JSON Schema's shape.

For the Tester:
- The suites that pin these operations' answers and refusal lists need re-aiming: `add-property`, `update-property`, `remove-property`, `remove-property-dry-run`, `set-schema`, `enumerate` and `unenumerate`.
- The harness replaces `refreshFromGraph` with a stand-in, so stack-free suites show which nodes are refreshed and in what order. The writes and the real refresh need one run against a real Neo4j on a scratch stack, before story 2 touches an instance.

## Out of scope

- Fixing *word* on any instance, and staging's old `wordTypes` list (story 2).
- *graph* and *dog*, whose second section is `word`.
- What *word*'s JSON Schema says about `graphContext`.
- Refreshing after the other writes that leave the Tapestry LMDB behind, such as `move-element` and `remove-from-concept`.

## Amendment 1 — what the review found

**Status:** Ratified by the owner on 2026-12-22: "Fix them", to fixing both faults, this amendment and the small wording points. Point 6 was lengthened the same day, after the second review: "Fix the four small points first".

The review found that Decision 5's list is too short in two cases. In both, the answer said nothing was behind when something was. *word*'s own fix has neither.

What an entry in the Tapestry LMDB says about links settles the list. A node's entry names the sets that hold it. A set's entry also names what it holds, the sets above it and the sets below it.

1. **When the write puts the Properties Set in order,** it also refreshes the *property* concept's superset and every property node of the concept, the primary property included.
   - "In order" means it labels the set `Set`, links it under the *property* concept's superset, or makes a property that was already there an element of it. A new property joining a set already in order isn't this.
   - A concept made before story `graph-operations-first-slice` #127 is in this state until its first property write. On david.tapestry.ninja 45 of the 92 concepts have property nodes and such a set. Staging has none (read-only, 2026-12-22).
   - The order stays as in Decision 5.
2. **When the write changed none of the list,** the *property* concept's superset is refreshed with the concept's own nodes. So a repeat also retries a refresh of it that failed. `remove-property` made again answers `already-gone` and refreshes nothing, so after it the retry is `set-schema` with the concept's JSON Schema.
3. **`cacheOutOfDate` speaks for the nodes the call refreshes,** and its description says so. A node an earlier call left behind is named again only by a call that refreshes it.
4. **The story's second deviation is part of the decision:** the Properties Set is refreshed when it is only labelled or linked, and when a property taken out was in a Properties Set another author wrote.
5. **`graph-context-kept` gives *word*'s `$schema` when that is what differs,** since `graph describe-concept`'s `schema.document` leaves `$schema` out.
6. **More known limits,** beside those under Consequences:
   - Some other set that held a property taken out, or a node in the Properties Set that isn't one of the concept's properties, keeps its entry as it was.
   - So does a set put between the *property* concept's superset and the Properties Set (its `elements.indirect`), and one put below the Properties Set (its `parentSets.indirect`). `graph link-set` refuses to make either, so only an older route or an import could have.
   - Two writes at the same moment can leave the older JSON in one entry, as `update-node`'s refresh already could. Writes on two concepts now share one node, the *property* concept's superset. The next write that refreshes it puts it right.
   - On a new concept's first property write, the entries of its property nodes and of the *property* concept's superset give the Properties Set with a null slug, since that set comes last and has no entry yet. `set-schema` with the concept's JSON Schema puts them right.
