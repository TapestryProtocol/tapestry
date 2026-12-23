# ADR 0001: One read checks a concept, and the tab draws its answer

**Status:** Accepted (by the owner, 2026-12-23: "Approve as written", with its new wording); Amendment 1 ratified (by the owner, 2026-12-23, with the test plan: "Approve and build"); Amendment 2 ratified (by the owner, 2026-12-23: "Yes, keep the fix and open the PR.")
**Date:** 2026-12-23
**Story:** `engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md`
**Builds on:** ADR `node-reduction-verdict/0001` (the property tree rules, `_reduction.js`), ADR `tapestry-explorer-read/0004` (core nodes, sets and properties).

## Context

The story adds a ninth tab to a concept's page: an answer, three checks (Core nodes, Orphans, JSON Schema and property tree), and three rows for checks not built.

### What exists

| Need | What there is | What it lacks |
|---|---|---|
| The eight roles | `coreRoles` in `_conceptParts.js`, behind `graph list-core-nodes` | Nothing. It sees only nodes with a tapestryKey, as AC3 says. |
| The concept's Sets and properties | `setsWalk` and `propertiesWalk` in `_conceptParts.js` | Nothing. |
| Whether a concept reaches a node | `graph check-nodes`, up to 100 keys a call | It also checks each node against every JSON Schema of its concepts, which this tab doesn't show. A placeholder reads as no word, so it would look like an orphan. |
| Tree against JSON Schema, by the Tapestry LMDB | `treeRows`, `forestOf`, `treeRow` and `matchRow` in `_reduction.js` | Only `graph check-reduction-readiness` calls them, for a word. A concept with no elements has no word to ask about. |

`graph describe-concept` compares the tree too, but reads `json` tags. The owner chose the Tapestry LMDB.

### Work beside this

The branch `feat/node-reduction-create-atoms` (read at `a7e22d29d`, its review done, not on staging) touches what this design uses:

- `check-reduction-readiness.js`'s body moves into a new `_readiness.js`. The four tree functions of `_reduction.js` keep their names and their answers' meaning.
- `conceptsOf` puts the new concepts **atom** and **tapestry value** last in each list and says which they are. A node that only one of them holds is still an element of a concept, so it is no orphan here.
- It takes the word ids X295 to X303. This design takes HA ids.
- `explorerReduction.js`, `explorerWords.js`, the catalog doc, the CLI's skill file and `catalog-counts` change on both sides.

This design works on either base. Whichever merges second settles those shared files and runs both sides' suites again.

## Options considered

### Option A: one new read, `graph check-concept`
It answers the three checks and the overall answer.
- **Pros:** one request; one place for the rules, which a stack-free suite can pin; the screen and an agent get the same answer; the whole graph's page can call it for each concept later.
- **Cons:** an operation to declare, document and count.

### Option B: the reads there are, and a small one for the tree
The browser asks `list-core-nodes`, `list-sets`, `list-properties`, then `check-nodes` a hundred keys at a time, then a new read for the tree. This is what the owner was told on 2026-12-22.
- **Pros:** the new read is smaller.
- **Cons:** it is a new read all the same. **word** has 274 sets, so its tab would send at least seven requests and check hundreds of nodes against JSON Schemas for nothing. The overall answer would be added up in the browser.

### Option C: grow `graph describe-concept`
- **Pros:** no new operation.
- **Cons:** it reads `json` tags throughout, samples elements, and answers another question. Two sources in one answer would confuse its readers.

## Decision

We chose **Option A**. Both A and B need one new read, and A's gives one answer for one request.

### Decision 1: what `graph check-concept` answers

A read for the owner and admins, with `concept` (a header's tapestryKey, never a name) and `pov`, which decides nothing. It refuses an unknown key and a node that is no concept header, as `list-core-nodes` does.

```
concept: { tapestryKey, name, key, byAssistant },
answer:  { outcome, notPassing, total },              // over the three checks
coreNodes:    { outcome, cause: 'missing' | null, missing: [role] },
orphans:      { outcome, cause: 'no-concept' | null, judged, count, nodes: [NODE + as], wordAlone },
propertyTree: { outcome, cause: 'no-schema-node' | 'schemas' | null, schemas: [{
  tapestryKey, name, tapestryJson, usable, propertyTree, propertyTreeMatch,   // as check-reduction-readiness gives them
  jsonTag: 'same' | 'differs' | 'none' | 'unreadable' | null }] }
```

`outcome` is `passes`, `fails` or `unchecked`. `answer` fails when any check fails, else is `unchecked` when any is, else passes, by `_reduction.js`'s `rollUp`.

### Decision 2: Orphans

- **Which nodes:** each core node, each node of `setsWalk`, and each property node of `propertiesWalk`, once by tapestryKey. A superset and a primary property stand in two of those lists and count once.
- **The test:** the class thread as the Explorer reads it everywhere (`conceptsOf` in `_walk.js`): from a header, to its superset, down any number of sets, to the node. So a node named here reads "outside every concept" on its own page and on Nodes. Rule R1 stops 12 sets down and doesn't ask for the label Superset, so the two can differ on a graph that breaks other rules.
- **`wordAlone`** counts the nodes that only **word** reaches. It is null when the instance has no address for **word**.
- `count` is every orphan; `nodes` holds the first 200 by name.

### Decision 3: JSON Schema and property tree

- Each JSON Schema node of the concept gets the four rows by the functions `check-reduction-readiness` uses. The `usable` row's few lines are written again here, because they stand inside a longer function that the other branch moves to another file. A test runs both operations on the same graph and requires the same four rows.
- The check fails when any `propertyTree` or `propertyTreeMatch` fails. Otherwise it is `unchecked` when any row could not be checked or doesn't pass, or when there is no JSON Schema node. A certain fault wins over an unknown one.
- `jsonTag` compares the two JSON Schemas with their keys in any order and `$schema` left out. It is null when the Tapestry LMDB's can't be used. It never changes `outcome`.

### Decision 4: the tab

- `TABS` gains `health-audit`, last: `/explorer/concept/{key}/health-audit`.
- `src/lib/explorerConceptHealth.js`, pure, turns the answer into rows of marks, words and links. `ConceptHealthAudit.jsx` draws them in one card, in the order of the story's AC2, with the Node reduction tab's look and its CSS classes.
- One read, so one state: while it reads, no answer and no mark shows. A failed read shows the Explorer's failure panel with "Try again". "Check again" reads again, and is disabled meanwhile.

### Decision 5: where each fault leads

| Fault | Link | "The Explorer can't fix this yet." |
|---|---|---|
| A core node is missing | Core nodes | yes |
| An orphan | its own page, on its name | yes |
| Fields differ, in a concept this instance's assistant made | Properties, with HA22's sentence | no |
| Fields differ, in another author's concept | Properties | yes |
| No primary property, or several | Core nodes | yes |
| No section for its own concept, or no usable JSON Schema in the Tapestry LMDB | the JSON Schema node's "Stored JSON" | yes |
| Property nodes that name no field, or too many fields | Properties | yes |
| No JSON Schema node | Core nodes | yes |

The third row rests on the property operations: the first change to a property makes a node for each field that lacks one (ADR `graph-operations-first-slice/0018` Decision 6). A firmware concept changes only while firmware safety is off, and Properties says so.

### Decision 6: words

Ids run from HA11. *Story* marks words approved with the story. *New* marks this ADR's, which bind once the owner approves them here.

| Id | Where | Text | |
|---|---|---|---|
| HA11 | the tab | "Health Audit" | story |
| HA12 | the answer | "All {m} checks pass." · "{n} of {m} checks don't pass." · "1 of {m} checks doesn't pass." | story · story · *new* |
| HA13 | under it | "{k} more checks aren't built yet." | story |
| HA14 | the six rows | "Core nodes" · "Orphans" · "JSON Schema and property tree" · "Validation" · "Uniqueness" · "Reduction" | story |
| HA15 | the last three | "Not built yet" | story |
| HA16 | Core nodes | "All 8 core nodes are here." · "{n} of its 8 core nodes are here." · "{role}: no node with a tapestryKey holds this role" | *new* |
| HA17 | Orphans | "Each of its {m} core nodes, sets and properties is an element of some concept." · "{n} of its {m} core nodes, sets and properties are elements of no concept." · "1 of its {m} core nodes, sets and properties is an element of no concept." | *new* |
| HA18 | Orphans, **word** alone | "{n} are elements of the concept **word** alone. The graph rules report them." · "1 is an element of the concept **word** alone. The graph rules report it." | *new* |
| HA19 | the tree | "They have the same fields, with the same types." · "This concept has no JSON Schema node." | *new* |
| HA20 | the tree, `jsonTag` differs | "The json tag node holds a different JSON Schema. This check goes by the Tapestry LMDB." | *new* |
| HA21 | no repair | "The Explorer can't fix this yet." | story |
| HA22 | fields differ | "The next change to a property there brings the two in line." | *new* |
| HA23 | the links | "Open Core nodes" · "Open Properties" · "Open Stored JSON" | *new* |

The tree's other reasons are X276, X277 and X291 to X294, as on the Node reduction tab. "Check again" is X280.

## Consequences

- **Enables:** one call says whether a concept is sound. The whole graph's page can add these up.
- **Constrains:** Validation will page through elements, so it will be a read of its own, and the tab will then add up two answers.
- **Known limit:** HA22 is wrong where a property node's Tapestry JSON lags its `json` tag, since the property write compares `json` tags. One such node was known on 2026-12-21 (`definition` of *tapestry glossary entry*).
- **Follow-up:** this tab and Node reduction draw the same kind of row in two files until the other branch has merged.
- **Cost:** about nine statements for most concepts, one more for each further 500 nodes judged, and a store read for each property node and JSON Schema node. Not measured. Implementation measures it on a scratch stack, on **word** above all.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `src/operations/catalog/graph/check-concept.js`; `src/operations/catalog/graph/_conceptHealth.js` (the orphan statement, 500 keys a time from `UNWIND`, and Decision 3's rules); `src/lib/explorerConceptHealth.js`; `ui/src/pages/explorer/ConceptHealthAudit.jsx`.
- **Changed:** `src/lib/explorerAddress.js` (`TABS`), `Tabs.jsx`, `explorerRoutes.jsx`, `explorerWords.js` (HA11 to HA23), `ui/vite.config.js` (the alias), and `src/lib/explorerReduction.js`, which exports what words the two tree rows.
- **Docs:** `docs/GRAPH_OPERATIONS_CATALOG.md` (a row, the name and counts in "At a glance"), `clients/cli/skill/SKILL.md`.
- **Product team's change, before the merge** (the story's question 2): HA11 to HA23 in the words file, with the id table's HA row, and the tab in the design guide.
- **Tests that must change:** the suites that pin eight tabs (`tapestry-explorer-concept-lib` CA1, `tapestry-explorer-concept` CG1, `tapestry-explorer-concept-pictures-lib` CP-L1, `concept-graphical-view-lib` CGV-L1), and `catalog-counts` GUARDED.

## Out of scope

- Validation, Uniqueness and Reduction; the whole graph's page; the mockup's sub-tabs and picture.
- Any repair, and moving other reads off `json` tags.

## Amendment 1 (ratified by the owner, 2026-12-23, with the test plan)

Small points the tests had to settle. Only point 4 adds words.

1. **The answer also holds `pov`,** as every graph read's answer does.
2. **`jsonTag`** is `none` when there is no json tag node, or when its JSON has no `jsonSchema`. A value that points into the Tapestry LMDB is read there first.
3. **Two JSON Schema nodes:** each has its own result, under its name, which links to its page. A lone one is not named.
4. **More than 200 orphans:** the row counts every one and lists 200, so under the count it says how many the list shows. **HA24** *(new)*: "The list shows the first {m}."
5. **What folds:** the orphans and the fields that differ, under "Show details". The roles with no node stand open, since there are seven at most.
6. **The words file** needs its rows for HA11 to HA24 as soon as `explorerWords.js` holds them, since `tapestry-explorer-lib` W2 compares the two. So they go in with the code, as the product team's own commit, in the words approved here.
7. **Two more suites change:** `concept-graphical-view` CGV-U1 pins the last tab, and `tapestry-explorer-wiring` S4 lists each read the Explorer sends.

**The Atoms work reached staging on 2026-12-23** (`632cd9f1e`), and this branch holds it. "Work beside this" is settled: `_readiness.js` keeps its lines for the `usable` row inside one long function, so Decision 3's second copy of them stands, held by HC11.

## Amendment 2 (ratified by the owner, 2026-12-23, from the review)

**HA22 promised a repair that the Explorer refuses.** Decision 5's third row gives "The next change to a property there brings the two in line." for every concept of this instance's assistant whose fields differ. The property operations refuse every change to some of those: with two JSON Schema nodes, a second primary property, a JSON Schema with a second top-level property (firmware's own **dog**), one with a field that has no type, or a property under two others. AC6 asks for "The Explorer can't fix this yet." there.

1. **`propertyTree` gains `changeRefused`:** why no change to a property would be taken, in the operations' own codes, or null. It is their own test (`_properties.js`), less whose concept it is and firmware's lock, which Properties says. It is worked out only when fields differ in a concept of this instance's assistant, for four statements more.
2. **HA22 shows only when it is null.** Else the row reads HA21. No new words.
3. **Tests:** HC14's list of members gains `changeRefused`, which changes a test the owner approved. HC15 and HL13 are new, and the seed gains three concepts.

**Measured** on 2026-12-23, on Neo4j 5.26.10, the version the Dockerfile installs, in a cloud session: firmware 1.0.0's 41 concepts, with 47,000 made-up nodes added. 10 statements for a concept, 14 when its fields differ, 40 to 60 ms each time after the first. **word**, with 20,000 elements more and 5,054 nodes judged: 24 statements, 0.8 s. A concept with 5,000 sets, 900 properties and 20,000 elements: 25 statements, 1.0 s. For the 37 whose fields differ, `changeRefused` is what `_properties.js`'s `load` answers with firmware's lock off. The Cost line's "about nine" was low.
