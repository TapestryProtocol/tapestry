# ADR 0001: One paged read judges every JSON Schema, by the concept tab's own judgment

**Status:** Accepted (by the owner, 2026-12-23: "Design approved. Proceed.", with its new wording); Amendment 1 accepted (by the owner, 2026-12-24, with the test plan: "Approved. Proceed."); Amendment 2 added at the review (2026-12-24)
**Date:** 2026-12-23
**Story:** `engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.md`
**Builds on:** ADR `concept-health-audit/0001` (the judgment, `_conceptHealth.js`), ADR `node-reduction-verdict/0001` (the tree rules, `_reduction.js`), ADR `tapestry-explorer-read/0002` (the Explorer's tables).

## Context

The story replaces the placeholder of one sub-tab with a table: one row for each JSON Schema of each node labelled `ConceptHeader`, and a summary over the whole graph.

### What exists

| Need | What there is | What it lacks |
|---|---|---|
| The judgment of one JSON Schema | `propertyTreeOf` in `_conceptHealth.js`, behind `graph check-concept` | It reads one concept at a time, with the reads and the judgment in one function. |
| The JSON Schema nodes, and the headers' facts, of many concepts | `schemaNodesOf(read, keys)` in `_word.js`; `headersByKey(read, keys)` in `_concepts.js` | Nothing. |
| The property trees of many concepts | `forestOf`, which takes the rows of every concept asked | `treeRows` sends one statement for each concept. |
| "{h} of {f} fields" | `differencesOf` in `_reduction.js` goes through those fields | It keeps no count. |
| A table with sorts, choices, a filter box and pages, in the address | `explorerTable.js` and `ExplorerTable.jsx` | A fixed 25 rows a page, no panel, and one choice for each row. |

BIBLE §10 rule 11 says that every concept must have exactly one active JSON Schema node, so AC4 marks a fault that the protocol already names.

### Measured, 2026-12-23

- On david.tapestry.ninja (94 concept headers), one statement for every property tree took 0.1 to 0.3 s over the network, for 346 KB of rows. One for every JSON Schema node took 0.06 to 0.13 s.
- Compiling its 92 JSON Schemas, which the row `usable` needs, took 0.57 s the first time in a cloud session, the slowest 68 ms, and 1 ms after that, because `_check.js` keeps 256.
- `graph check-concept` sends 10 to 14 statements and takes 40 to 60 ms for each concept (its ADR, Amendment 2).

## Options considered

### Option A: a new read, `graph check-json-schemas`, a page of concepts at a time
- **Pros:** about six statements a page, whatever the number of concepts in it. It shares `check-concept`'s judgment. An agent gets the same answer as the screen.
- **Cons:** an operation to declare, document and count.

### Option B: the browser calls `graph check-concept` for each concept
- **Pros:** nothing new on the server. The two tabs agree by construction.
- **Cons:** 94 requests and about 1,000 statements each time the tab opens, most of them for core nodes and orphans, which this table doesn't show.

### Option C: grow `graph list-concepts` with `schemas=true`
- **Pros:** its paging, names and order are there.
- **Cons:** it lists headers that are `ListHeader` only, which story choice 3 leaves out, and it already answers four optional questions.

## Decision

We chose **Option A**.

### Decision 1: what `graph check-json-schemas` answers

A read for the owner and admins. Inputs: `limit` (concepts a page, 1 to 200, 50 by default), `cursor` and `pov`, by the read conventions. The point of view decides nothing. Concepts come by tapestryKey, the conventions' order, which a rename can't change; the browser sorts.

```
pov, total,                      // how many keyed nodes labelled ConceptHeader there are
concepts: [{ tapestryKey, name, key, firmware, hasSuperset, schemas: [{
  tapestryKey, name,
  tapestryJson, usable, propertyTree, propertyTreeMatch,   // as check-concept gives them,
                                                           // but differences: { schema, tree, type }, counts
  fields: { named, held } | null }] }],
cursor
```

- A concept with no JSON Schema node has `schemas: []`. That is how the tab names them.
- `differences` is three counts: fields only in the JSON Schema, only in the tree, and of another type. The fields themselves are on the concept's own tab.
- `fields`: `named` counts the fields that `propertyTreeMatch` compares in the JSON Schema, and `held` those of them with a property node. It is null when there is no usable JSON Schema or no section.
- `json` tags are not read for a result, and the answer says nothing of them.

### Decision 2: one judgment for both reads

- `_conceptHealth.js`'s `propertyTreeOf` splits. The reads stay in it. The judgment becomes `judgeSchemas({ concept, nodes, forest, storedOf })`, which reads no graph, and which both operations call. So AC3 holds by construction, and a test runs both on one graph all the same.
- `_reduction.js` gains `treeRowsOf(read, keys)`, one statement for many concepts. `treeRows` becomes that with one key, so there is one walk. `propertiesWalk` takes many keys for it.
- The field counts come from the walk that `differencesOf` makes. `matchRow`'s answer does not change, so `check-reduction-readiness` doesn't either.

### Decision 3: more than one JSON Schema is a fault, on both tabs

- `check-concept`'s `propertyTree` fails with a new cause, `several-schemas`, when the concept has more than one JSON Schema node. It wins over `schemas`. Each JSON Schema keeps its own four rows, as today.
- The concept's tab says HA25 first in that check, then HA21, with the link "Open Core nodes".
- In the table, a row's Match stays its own result. The mark "More than one" stands beside the concept's name.

### Decision 4: the row's words

"Match" is `propertyTreeMatch`: passes is "Match", `differs` is "Differs", `no-section` is "No section", and `unchecked` is "Can't be compared". So a JSON Schema with no primary property reads "Can't be compared", since the concept's tab doesn't compare it either. "Primary property" shows the fault. The mockup's made-up row for this read "Differs", and is corrected.

A row is a problem when any of its four results doesn't pass, or its concept has more than one JSON Schema.

### Decision 5: the tab

- `src/lib/explorerJsonSchemas.js`, pure, turns the concepts into rows, the summary, the choices and the table's spec. `JsonSchemasAudit.jsx` draws them.
- The tab follows the cursor to the end with `useReadAll`, 50 concepts a page, and shows nothing until every page is in. So no count is ever of part of the graph. A failed page shows the failure panel with "Try again". "Check again" is not in the story, and reopening the tab checks again.
- With a tapestry in view, `HealthAuditPart` stays as it is.
- `ExplorerTable` and `explorerTable.js` gain three things, each off by default, so no other table changes:
  1. **sizes:** a view may hold `size`, one of 25, 50 and 100, in the address.
  2. **panel:** the filter box and what a caller adds stand in a region that a button opens and closes. The added controls are firmware, sort, order and rows.
  3. **keeps(row, choice):** a row may fit more than one choice, as "Match" and "More than one on a concept".
- The summary's buttons are the table's own choice buttons, drawn above the panel, as the Nodes table draws its own.
- The concept's name is the link to its Health Audit tab. A press elsewhere in the row opens it too. A concept with no superset has no such tab, so its link opens its Overview.
- The default order is problems first, then by name. Every other table opens by name, so the design guide gains this exception.

### Decision 6: words

*Story* marks words approved with the story or read on the mockup. *New* marks this ADR's, which bind once the owner approves them here.

| Id | Where | Text | |
|---|---|---|---|
| HA25 | a concept's tab, more than one | "This concept has {n} JSON Schema nodes. A concept should have one." | *new* |
| HA26 | the summary | "{n} of {m} JSON Schemas match their property trees." | story |
| HA27 | the choices | "All {n}" · "Match {n}" · "Differ {n}" · "No section {n}" · "Can't be compared {n}" · "More than one on a concept {n}" | story |
| HA28 | concepts with no row | "{n} concepts have no JSON Schema, so they have no row: {names}." · "1 concept has no JSON Schema, so it has no row: {names}." | story · *new* |
| HA29 | the headings | "Concept" · "JSON Schema" · "Primary property" · "Property tree" · "Match" | story |
| HA30 | the cells' marks | "Present" · "None" · "Can't be used" · "Missing" · "More than one" · "Match" · "Differs" · "No section" · "Can't be compared" | story, but "Can't be used" *new* |
| HA31 | beside a name | "{i} of {n}" | story |
| HA32 | Property tree | "{h} of {f} fields" · "{h} of 1 field" · "No fields, so none needed" · "No fields to look for" | story |
| HA33 | why, for Match | "{n} fields have no property node." · "{n} property nodes have no field in the JSON Schema." · "{n} fields have another type in the property tree." and each for one | story · *new* · *new* |
| HA34 | the panel | "Sort and filter" · "Hide sort and filter" · "{n} filters on" · "1 filter on" · "Which concepts" · "All concepts" · "Firmware concepts" · "Not firmware" · "Sort by" · "Any problem" · "Order" · "Rows" · "Problems first" · "Problems last" · "Clear the filters" | story |
| HA35 | nothing fits | "No JSON Schema fits these filters." | story |

The other reasons are the ones the concept's tab gives (X276, X277, X291 to X294). HA10, the placeholder's line, stays for a tapestry.

## Consequences

- **Enables:** Overview can read its fourth check from this one read.
- **Changes a shipped result:** a concept with two JSON Schemas that both match passes on its own tab today, and will fail. None had two on david.tapestry.ninja on 2026-12-23.
- **Not seen:** a concept header or a JSON Schema node with no tapestryKey, as on every Explorer page. The instance had no such header.
- **Holds up the server briefly:** the first visit after a restart compiles each JSON Schema, about 0.3 s for each page of 50 on the instance above. Over 256 JSON Schemas, some compile again on each visit.
- **Pages can straddle a change:** a concept made or deleted while the tab reads may be missed, as in every paged read.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `src/operations/catalog/graph/check-json-schemas.js`; `src/lib/explorerJsonSchemas.js`, with its alias in `ui/vite.config.js`; `ui/src/pages/explorer/JsonSchemasAudit.jsx`.
- **Changed, server:** `_conceptHealth.js`, `_reduction.js`, `_conceptParts.js` (`propertiesWalk`), `check-concept.js` (the cause).
- **Changed, screen:** `explorerTable.js`, `ExplorerTable.jsx`, `HealthAuditPage.jsx`, `explorerConceptHealth.js`, `explorerWords.js`, `explorer.css`.
- **Docs:** `docs/GRAPH_OPERATIONS_CATALOG.md` (a row, the name and the counts), `clients/cli/skill/SKILL.md`.
- **Product team's change, with the code:** HA25 to HA35 in the words file, and the sub-tab and its default order in the design guide.
- **Tests that must change:** `catalog-counts` (GUARDED), `tapestry-explorer-wiring` S4 (the reads sent), and any test that pins two JSON Schemas passing on the concept's tab.

## Out of scope

- The other sub-tabs, a tapestry's tab, repairs, and "Check again".
- Keeping results between visits.

## Amendment 1 (accepted by the owner, 2026-12-24, with the test plan: "Approved. Proceed.")

Small points the tests had to settle. Points 1 and 2 add words.

1. **HA36, four strings:** "{n} JSON Schemas" · "1 JSON Schema" · "JSON Schemas" · "the JSON Schemas of this graph". The shared total line needs the first three, as in "2 of 64 JSON Schemas". The last fills the shared sentences "Reading …" (X85) and "The Explorer could not read …" (X43).
2. **HA33 for one:** "1 field has no property node." · "1 property node has no field in the JSON Schema." · "1 field has another type in the property tree."
3. **The shared table gains a fourth thing, `which`,** a second filter beside the choice, for firmware or not. It stands in the address as the choice does, and the total line counts it as a filter. Like the other three it is off by default.
4. **Words the app already has are used where the mockup had others.** The filter box is "Filter these concepts by name" (X79; the mockup said "Filter by concept name"). The order of "Property tree" is "Low to high" and "High to low" (X78; the mockup said "Fewest first" and "Most first").
5. **On the concept's tab,** HA25, HA21 and "Open Core nodes" come first in the check, as one entry about no single JSON Schema. The entry for each JSON Schema follows, as today.
6. **"Clear the filters"** clears the choice, the name and firmware or not. It keeps the sort and the rows a page.
7. **A press elsewhere in a row opens nothing.** This changes Decision 5, which had the whole row open the concept. The design guide says of every table: "The name is the link, and the row is no control" (row 28 and B4), and `tapestry-explorer-appearance-a11y` AA6 forbids a press on a table row. The name still opens the concept, so AC6 holds.

## Amendment 2 (2026-12-24, from the review; the owner asked for the fix: "Yes, make those fixes and add the note.")

**`fields` tells "too large to count" from "nothing to look for".** This adds to Decision 1. With a property tree of over 1,000 property nodes, `fields` is `{ named, held: null }`, and "Property tree" is empty when there are fields. It is null only when there is no usable JSON Schema or no section. The first build answered null in both cases, so with two primary properties and such a tree the cell said "No fields to look for", which was untrue.
