# Story 2: The whole graph's Node Status

**Status:** Done
**Approved:** by the owner, 2026-12-24: "Approved.", with the three picks under Open questions.
**Created:** 2026-12-24
**Type:** Feature

**Epic:** `graph-health-overview` (#2), `engineering-team/epics/graph-health-overview.md`
**Book:** `engineering-team/audits/graph-health-overview/book.md` (acceptance frame)
**Mockup:** [Node Status mockup](https://claude.ai/artifact/PtkHZKQPCEr9uvqApPVUZJ) (private to the owner)
**Loom:** none

The mockup's words bind, where this story does not say otherwise. Numbers in it are the owner's graph on 2026-12-24.

## Background

The Health Audit's sub-tab "Node Status" is a placeholder. Its text is the owner's outline: "This panel will show the status of each node in the tapestry being displayed: whether it is orphaned, whether it validates, whether it has a tapestryKey and whether that key is unique, and whether it is in its reduced state."

Measured on david.tapestry.ninja on 2026-12-24, from outside the instance and without changing it:

| Check | Result | Time |
|---|---|---|
| tapestryKeys, over all 31,309 nodes | none missing, none shared | under 0.5 s |
| Orphans | 12 | a few seconds at most |
| Validation, over 3,253 words | 562 fail, 105 of them for want of Tapestry JSON | 10.5 s |
| Reduced | 1 word | under 0.5 s |
| Ready to be reduced (not in this story) | 3 of 155 sampled | about 8 minutes for all |

The owner saw these picks on 2026-12-24 and asked for the mockup, then for this story:

1. Words and orphans get a row. Tags, change entries and people are only counted.
2. An orphan is a node that no concept reaches. *(Widened with the ADR, 2026-12-24: any Neo4j node counts, tags, change entries, people and score cards too. On the owner's graph that is 28,038 in place of the mockup's 12, of which 15 get a row.)*
3. "Not reduced" is a plain fact, not a problem.

## User-facing description

As the owner or an admin of an instance, I want one page that shows which nodes are orphaned, don't validate, or have a missing or shared tapestryKey, so that I can find and open the nodes that need attention.

## Acceptance criteria

- [x] **AC1. Four checks at the top.** With the whole graph in view, Node Status shows "Orphans", "Validation", "Uniqueness" and "Reduction", in that order, each with a sentence and its counts. The first three carry "Passes" or "Fails". Reduction carries no mark.
  - **Orphans** fails when any node is an orphan: any Neo4j node that no concept reaches, whatever its kind. It says how many there are, and how many of them are tags, change entries, people, score cards and others.
  - **Validation** fails when any word fails. When none fails and some can't be checked, it says "Could not be checked".
  - **Uniqueness** counts every node of the graph, whatever its kind. It fails when any has no tapestryKey, or any tapestryKey is on more than one node.
  - **Reduction** says how many words are in their reduced state: those that have Atoms.

- [x] **AC2. The rows.** The table has one row for each word, and one for each orphan that is no tag, change entry, person or score card, with the columns "Node", "Orphan", "Validation", "tapestryKey" and "Reduced". Under a node's name stand its concepts, or "Outside every concept". A node of those four kinds has a row only when its tapestryKey is missing or shared, up to 200 of each. A line above the table says what it leaves out.

- [x] **AC3. Validation.** Each word is checked against every JSON Schema of every concept it belongs to. The word's JSON and the JSON Schema both come from the Tapestry LMDB.
  - A word that fails names the concepts whose JSON Schemas it doesn't fit, or says it has no Tapestry JSON.
  - A word whose JSON Schema is missing from the Tapestry LMDB, or can't be used, "Can't be checked".
  - A node with nothing to check against says "No JSON Schema to check against", and counts as neither.

- [x] **AC4. While validation runs.** Validation starts when the page opens. The other three results and the table can be used before it ends. The page shows how many words are checked and how many have failed so far, and carries no mark for Validation until all are done. A row not yet reached says "Not checked yet". Rows sorted by problem or by validation take their final order once, when it ends.

- [x] **AC5. Finding rows.** The table shows 25 rows at a time, with 50 and 100 on offer.
  - **Buttons** show one kind alone, each with its count: "All", "Orphans", "Don't validate", "Can't be checked", "tapestryKey problems", "Reduced". Apart from "All", one with no rows is left out.
  - **"Sort and filter"** opens a panel to filter by node name and by concept, and to sort by any column or by any problem. A column heading sorts too.
  - **At first** the order is problems first: orphans, tapestryKey problems, words that fail, words that can't be checked, then the rest, each by name.
  - **With a filter on**, the count reads "1 to 25 of 562 that fit the filters, of 3,265". The JSON Schemas and Property Trees table changes to these words too.

- [x] **AC6. Opening a node.** A row opens that node's own page. A node with no tapestryKey has no page, so its row opens nothing.

- [x] **AC7. Reading and failing.** While the nodes are read, the page says so and shows no count. When that read fails, it says so and offers "Try again". When validation stops partway, the other results stay, Validation carries no mark, and "Try again" is offered for it.

- [x] **AC8. What stays.** With one tapestry in view, Node Status shows its placeholder as today. The Overview's rows don't change. The page only reads: it changes nothing and keeps no result.

## Concepts touched

Read only. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:concept-header`, `39998:<SBA>:json-schema`, `39998:<SBA>:word`, `39998:<SBA>:atom`

## Out of scope

- **This page's summary on the Overview,** with the overall line: this book's next story.
- **Whether a word is ready to be reduced.** It belongs on "Node Reduction", run when asked.
- **How many tapestryKeys are arbitrary-valued and how many social-valued.** The owner's outline asks for it, and says these kinds are not yet described formally.
- **Node Status for one tapestry.**
- **A concept for score cards.** The owner will do that later.
- **Mending anything it finds,** the orphans and the 562 words included.
- **"Check again".** Opening the page again checks again.

## Open questions

Each has a pick, which stands unless the owner says otherwise.

1. **Which copy of a JSON Schema does validation use?** The owner's outline says the one in the Tapestry LMDB. The check marks on a word's own page use the other copy, the one in the node's json tag. *Pick: the Tapestry LMDB, as the owner wrote. The two copies are the same for all 92 JSON Schemas on david.tapestry.ninja today. Where they differ, this page and the word's page can disagree.*
2. **Does a tag, change entry or person with a missing or shared tapestryKey get a row?** The mockup lists only words and orphans, so the count would name a problem nobody could find. *Pick: yes, as AC2 says. There are none today.*
3. **What about a very large graph?** The reads this page can build on stop at 50,000 nodes; the owner's graph has 31,309. *Pick: above the limit, the page says that the graph is too large to list, and shows no count that could be wrong. The design settles which results can still be given.* **Replaced by the ADR, approved 2026-12-24:** the limit is 50,000 rows, whatever the graph's size, because staging and production hold about 4 million nodes. Above it, the counts still stand.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-health-overview/0002-node-status-one-read-for-the-rows-and-one-for-validation.md`
- Test plan: `engineering-team/stories/graph-health-overview/2-node-status.test-plan.md`
- Review: `engineering-team/reviews/graph-health-overview/2-node-status.md`
