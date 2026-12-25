# ADR 0002: Node Status reads its rows in one answer, and validates a hundred words at a time

**Status:** Accepted (by the owner, 2026-12-24: "Approved with this change", which Decision 2 holds)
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
- **Staging holds 740,754 score cards** (`NostrUserWotMetricsCard`, `SetOfNostrUserWotMetricsCards`), which the trust calculation writes. No concept reaches them, so each is an orphan. The owner's instance has none. See Decision 2.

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

It gives `total`, the counts `words` and `reduced`, `orphans` (`{ total, tags, changes, people, cards, others }`), `keys` (`{ outcome, missing, shared, sharers }`: the nodes with no key, the keys on more than one node, and the nodes that have those), a list `concepts` (`{ tapestryKey, name }`), and `rows`. A row is `{ tapestryKey, name, kind, concepts, orphan, key, holders, reduced }`: `name` is its own, else the worked-out name the Nodes tab shows; `concepts` holds places in the list, most specific first; `key` is `unique`, `missing`, `shared` or `unchecked`, and `holders` says how many nodes have a shared key. As with the other checks, `pov` is taken and answered, and decides nothing.

- **Words** are `list-words`' words, by the same walk (`threadDown`, `KIND`), and also a node that would be one but has no tapestryKey. Such a node can't be checked.
- **Reduced** is a word with at least one `IS_ATOMIZED_INTO`.
- **It answers up to 50,000 rows** (`BOUND`), counted by words and listed orphans (Decision 2), not by the graph's size. Above that it gives the counts with `listed` false, and the page says there are too many to list. This replaces the story's pick for open question 3.

### Decision 2: an orphan is any node that no concept reaches

The owner, 2026-12-24: "any neo4j node, including scorecards, should be checked and can count as orphans. Eventually, we will address this fact by making a concept for scorecards. It may or may not be a word. But we don't need to fix scorecards just yet."

- **Every node counts,** whatever its kind: tags, change entries, people, score cards and placeholders too. This is wider than the Nodes tab's "outside every concept", which leaves out tags, change entries, people and placeholders.
- **Reached** means by the class thread of any concept, the concepts atom and tapestry value included. So an Atom and a tapestry value are no words, and no orphans either.
- **The count is given by kind,** because four kinds are nearly all of it. Tags, change entries, people and score cards are counted and get no row: the owner had settled that for the first three, and staging has 740,754 score cards. Every other orphan gets a row.
- **It is cheap at any size.** The orphans are the graph's nodes, less the ones the walk down from the concept headers reaches. Neo4j counts a kind from its label.

Measured on 2026-12-24:

| | Orphans | Tags | Change entries | People | Score cards | Others, listed |
|---|---|---|---|---|---|---|
| david.tapestry.ninja | 28,038 | 20,631 | 6,537 | 855 | 0 | 15 |
| staging | 3,897,627 | 3,477 | 36 | 3,153,345 | 740,754 | 15 |

On the owner's instance the 15 are the 12 of the mockup and 3 placeholders.

### Decision 3: uniqueness

- **Missing:** no tapestryKey, or one that is empty or the placeholder `{}`.
- **Shared:** with the constraint in place, only nodes without the label TapestryNode need a look, and Neo4j's stored counts say at once whether there are any. Without the constraint, all keys are compared on a graph of up to 50,000 nodes. On a larger one, Uniqueness says "Could not be checked".
- Both are counted in full. Words and listed orphans have their rows anyway; of the other kinds, at most 200 nodes of each problem get one, and a line says so when there are more.

### Decision 4: `graph check-validation`, up to 100 words

It takes tapestryKeys (any text, so that one word with an odd key can't fail its whole request) and gives each `{ node, outcome, causes, concepts }`: the concepts are those whose JSON Schemas it doesn't fit, or that can't be used. No findings: the word's own page has them.

- Each check is `checkOf`, with the JSON Schema's text from the Tapestry LMDB. The step that `_readiness.js` has for this moves to a shared module, `_storedSchema.js`, and both use it.
- A word fails when any check fails; else it can't be checked when any could not be; else it passes. With no JSON Schema node on any of its concepts, the outcome is null.
- `causes` is of the outcome given: `no-json` or `does-not-fit` for a failure, else `schema`, `unreadable-json` or `no-document`. With `no-json`, `concepts` is empty.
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
- **Orphans says "Fails" on every instance** until tags, change entries, people and score cards belong to concepts. The owner means to give score cards a concept later.
- **A new kind of machine record** gets a row for each node until it is named among the kinds that are only counted.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `src/operations/catalog/graph/list-node-status.js`, `check-validation.js`, `_storedSchema.js`; `src/lib/explorerNodeStatus.js` with its alias in `ui/vite.config.js`; `ui/src/pages/explorer/NodeStatus.jsx`, `useNodeStatus.js`.
- **Changed:** `_readiness.js` (the shared step), `HealthAuditPage.jsx` and `explorerRoutes.jsx` (the sub-tab), `ExplorerTable.jsx` and `explorerTable.js` (the count line), `JsonSchemasAudit.jsx` (its words), `explorerWords.js` (from HA40), `explorer.css`.
- **Product team's change, with the code:** the new words in the words file, and Node Status in the design guide.
- **Tests that must change (Test Design):** whatever pins the list of graph operations, the JSON Schemas table's count line, and the picture suite's placeholder for this sub-tab.

## Out of scope

- The Overview's summary, one tapestry's Node Status, whether a word is ready to be reduced, the kinds of tapestryKeys, and mending anything.

## Amendment 1 (2026-12-25, at the review)

The owner approved fixing all of the review's findings: "Yes, fix the findings and then finish the review."

- **Decision 5, the choices.** While the words are checked, "Don't validate" and "Can't be checked" show no count and can't be pressed. A view that asks for one shows every row meanwhile, and keeps its page. The marks' choices over a concept's elements work the same way. After a stop, both choices work over what is known.
- **Decision 5, a screen reader** hears Validation's sentence when it is done.
- **Decision 4, a long tapestryKey.** `check-validation` refuses a request with a key over 1,000 characters, and a very long address can fail on its way. So the page doesn't send a key over 100 characters, and says that the word can't be checked.
- **Decision 4, a key that is no word's** keeps its null outcome, with the cause `no-word`. `check-validation` looks for words by the label TapestryNode, so a word without that label ends here. The page says it can't be checked.
- **Decision 1, words.** They also hold a node that would be one but lacks the label TapestryNode.
- **A concept with an empty tapestryKey** is no choice in the panel, since an address with no concept would name it.
- **"Outside every concept"** stands only under a node that no concept reaches.
- **Implementation notes.** `explorerTable.js` and `JsonSchemasAudit.jsx` didn't need to change: `ExplorerTable.jsx` picks the count line for every table with a panel.
