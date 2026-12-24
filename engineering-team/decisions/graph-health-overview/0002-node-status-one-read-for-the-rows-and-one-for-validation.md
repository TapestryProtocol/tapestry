# ADR 0002: Node Status reads its rows in one answer, and validates a hundred words at a time

**Status:** Proposed
**Date:** 2026-12-24
**Story:** `engineering-team/stories/graph-health-overview/2-node-status.md`

## Context

- **`graph list-nodes` can't serve this page.** It answers 200 rows at most, and works out names and descriptions for every node. Reading the owner's 4,141 nodes that are no tag and no change entry took 21 requests of 0.6 to 2 s each.
- **`graph check-nodes` validates with the wrong copy.** It reads each JSON Schema from its json tag. The story wants the Tapestry LMDB's. It also sends every finding: 4.9 MB over the owner's 3,253 words.
- **`_readiness.js` already checks a word with the Tapestry LMDB's JSON Schema,** through `_check.js`'s `checkOf`.
- **The story's size limit would empty the page on two instances.** Open question 3 picked "too large to list" above 50,000 nodes. Staging holds 3,898,179 nodes and production 4,672,573, nearly all of them people. Neither would show anything.
- **No limit of that kind is needed.** Measured read-only on 2026-12-24, from outside, first run and second:

| Statement | david.tapestry.ninja (31,309) | staging (3,898,179) |
|---|---|---|
| Words, walked down from the concept headers | 1.0 / 0.4 s, with names and concepts | 0.2 / 0.1 s, counted only |
| Nodes of no counted kind (`TapestryNode&!(…)`) | 0.2 / 0.1 s: 3,286 | 0.5 / 0.4 s: 570 |
| Nodes with no tapestryKey | 0.1 / 0.1 s: 0 | 1.9 / 1.1 s: 0 |

- **Neo4j itself keeps tapestryKeys unique** among nodes labelled TapestryNode, by a constraint. Both instances have it. A shared key therefore needs a node without that label, or an instance without the constraint. Every node of both instances carries the label.
- **Staging holds 740,754 score cards** (`NostrUserWotMetricsCard`, `SetOfNostrUserWotMetricsCards`), which the trust calculation writes. No concept reaches them, so by the story's words each would be an orphan. The owner's instance has none. See Decision 2.

## Options considered

### Option A: two new reads, one for the rows and one for validation
- For: the table and three results come at once. Validation goes on behind them, with an exact count.
- Against: two operations to add and document.

### Option B: the page follows `list-nodes` and `check-nodes`
- For: no server change.
- Against: about 20 requests before the first count, the wrong copy of the JSON Schemas, 5 MB of answers, and no count of missing or shared keys.

### Option C: one read that validates everything
- For: one request.
- Against: about 10 seconds with nothing to show, which AC4 rules out, and one long hold on the server.

## Decision

We chose **Option A**.

### Decision 1: `graph list-node-status`, one answer for the whole graph

It gives `total`, the counts `words`, `orphans`, `reduced`, `keys` (`{ outcome, missing, shared }`), a list `concepts` (`{ tapestryKey, name }`), and `rows`. A row is `{ tapestryKey, name, kind, concepts, orphan, key, reduced }`, with `concepts` as places in the list, most specific first, and `key` one of `unique`, `missing` or `shared` with how many nodes hold it.

- **Words** are `list-words`' words, by the same walk (`threadDown`, `KIND`).
- **Reduced** is a word with at least one `IS_ATOMIZED_INTO`.
- **It answers up to 50,000 rows** (`BOUND`), counted by words and orphans, not by the graph's size. Above that it gives the counts with `listed` false, and the page says there are too many to list. This replaces the story's pick for open question 3.

### Decision 2: what is an orphan

A node that is no word and none of these: a tag node, a change entry, a person node, a placeholder, an Atom, a tapestry value, **or a score card**. All but the last are the Nodes tab's own kinds, so on the owner's instance the 12 are the ones that tab calls "outside every concept".

**This adds to the story.** Score cards are the trust calculation's own records, like tags and change entries. Without the exception, Node Status on staging would report 740,754 orphans. They count toward uniqueness and get no row. The Nodes tab does not change, so there they stay "outside every concept".

### Decision 3: uniqueness

- **Missing:** no tapestryKey, or one that is empty or the placeholder `{}`.
- **Shared:** with the constraint in place, only nodes without the label TapestryNode need a look, and Neo4j's stored counts say at once whether there are any. Without the constraint, all keys are compared on a graph of up to 50,000 nodes. On a larger one, Uniqueness says "Could not be checked".
- Both are counted in full. At most 200 nodes of each get a row, and a line says so when there are more.

### Decision 4: `graph check-validation`, up to 100 words

It takes tapestryKeys and gives each `{ node, outcome, causes, concepts }`: the concepts are those whose JSON Schemas it doesn't fit, or that can't be used. No findings: the word's own page has them.

- Each check is `checkOf`, with the JSON Schema's text from the Tapestry LMDB. The step that `_readiness.js` has for this moves to a shared module, `_storedSchema.js`, and both use it.
- A word fails when any check fails; else it can't be checked when any could not be; else it passes. With no JSON Schema node on any of its concepts, the outcome is null.
- A relationship record that holds no JSON document can't be checked, as on its own page.

### Decision 5: the page

- **`useNodeStatus`** reads the rows, then sends the words' keys to `check-validation`, 100 at a time and three requests at once, as "Check every word" on the Nodes tab does. A failed request stops new ones, keeps what arrived, and "Try again" goes on from there. A 401 or a 403 goes to the page's gate.
- **`src/lib/explorerNodeStatus.js`**, pure, turns both answers into the four checks, the buttons with their counts, the rows and the table's spec. The next story's Overview counts with it too, so the two can't disagree.
- **`NodeStatus.jsx`** draws the checks with the Overview's row classes and the table with `ExplorerTable` and its panel, as the JSON Schemas tab does. The concept filter is the table's `which`. The view stands in the address.
- **The order while it checks:** sorting by problem or by validation leaves validation out until the last word is in.
- **The count line:** a table with a panel takes its own words, "{a} to {b} of {m} that fit the filters, of {n}". The JSON Schemas table gets them; no other table changes.

## Consequences

- **It works on staging and production,** so the owner can look at it on staging first.
- **Validation there is short:** 555 words on staging, 6 requests.
- **On the largest graphs the first count can be slow.** Looking for missing keys read 3.9 million nodes in 1.9 s; the first use after a restart may take longer.
- **This page and a word's own page can disagree** when the two copies of a JSON Schema differ (story, open question 1).
- **An added check can't fail silently:** a new kind of machine record would show up as orphans until it is named in Decision 2's list.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `src/operations/catalog/graph/list-node-status.js`, `check-validation.js`, `_storedSchema.js`; `src/lib/explorerNodeStatus.js` with its alias in `ui/vite.config.js`; `ui/src/pages/explorer/NodeStatus.jsx`, `useNodeStatus.js`.
- **Changed:** `_readiness.js` (the shared step), `HealthAuditPage.jsx` and `explorerRoutes.jsx` (the sub-tab), `ExplorerTable.jsx` and `explorerTable.js` (the count line), `JsonSchemasAudit.jsx` (its words), `explorerWords.js` (from HA40), `explorer.css`.
- **Product team's change, with the code:** the new words in the words file, and Node Status in the design guide.
- **Tests that must change (Test Design):** whatever pins the list of graph operations, the JSON Schemas table's count line, and the picture suite's placeholder for this sub-tab.

## Out of scope

- The Overview's summary, one tapestry's Node Status, whether a word is ready to be reduced, the kinds of tapestryKeys, and mending anything.
