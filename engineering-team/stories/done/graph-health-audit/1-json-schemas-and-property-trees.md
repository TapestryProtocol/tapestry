# Story 1: The whole graph's "JSON Schemas and Property Trees" sub-tab

**Status:** Done
**Approved:** David, 2026-12-23: "Approved. Proceed as you suggest."
**Created:** 2026-12-23
**Type:** Feature

**Epic:** `graph-health-audit` (#1), `engineering-team/epics/graph-health-audit.md`
**Book:** `engineering-team/audits/graph-health-audit/book.md` (acceptance frame)
**Loom:** none. E8.1, "Check the graph against its rules", overlaps in part.
**Mockup:** [JSON Schemas audit mockup](https://claude.ai/artifact/RA58UpdXZSHdzxzVDfnyRa) (private to the owner)

A string marked *(new words)* binds: the owner approved it with the story.

## Background

The whole graph's Health Audit tab holds its place in words (ledger row `2026-12-22-health-audit-tab-holds-placeholder`). A concept's own Health Audit tab already checks that concept's JSON Schemas against their property trees (story `concept-health-audit` #1), but nothing shows every concept at once. On 2026-12-23 the owner designed this sub-tab in conversation and on the mockup:

| # | What the owner settled |
|---|---|
| 1 | A table for the whole graph: whether the JSON Schema exists, whether the property tree exists, and whether they match. |
| 2 | Only the Tapestry LMDB's JSON Schema counts, and not the copy in the graph's json tag. |
| 3 | The concepts are the nodes labelled `ConceptHeader`, whoever their author is: "a Neo4j node is a Neo4j node". |
| 4 | A concept with no JSON Schema has no row. |
| 5 | A concept with two JSON Schemas takes two rows. Asked whether both should be marked as a problem, even when one of them matches: "Yes". |
| 6 | The Primary property column stays: "Yes". |
| 7 | A panel that opens and closes holds the sorting and filtering. 25 rows show by default. A summary stands at the top. |

**What an instance will show.** On david.tapestry.ninja on the evening of 2026-12-23 there were 94 concept headers and 92 JSON Schemas. 87 matched, 2 differed (*dog*, *graph*) and 3 had no section for their concept (*nostr event tagging*, *tagging with specific tag*, *validation tool*). *atom* and *tapestry value* had no JSON Schema.

## User-facing description

As the owner or an admin of an instance, I want one table of every JSON Schema in the graph that says whether it matches its property tree, so that I can find each concept that needs mending without opening them one by one.

## Acceptance criteria

- [ ] **AC1. The rows.** On the whole graph, the sub-tab "JSON Schemas and Property Trees" shows a table in place of its placeholder text.
  - It has one row for each JSON Schema node of each concept header labelled `ConceptHeader`, whoever the author is, and also when the Tapestry LMDB holds nothing for that node.
  - A concept with several JSON Schemas has a row for each, marked "{i} of {n}" *(new words)* beside its name.
  - A concept with none has no row. A line above the table says how many there are and names them, and counts them as no fault *(new words)*.

- [ ] **AC2. The columns.** They are "Concept", "JSON Schema", "Primary property", "Property tree" and "Match" *(new words)*.
  - "JSON Schema": whether the Tapestry LMDB holds one that can be used.
  - "Primary property": whether exactly one is joined to that JSON Schema.
  - "Property tree": how many of the JSON Schema's fields have a property node, as "{h} of {f} fields" *(new words)*. Where there are no fields to count, words say so.
  - "Match": "Match", "Differs", "No section" or "Can't be compared" *(new words)*. Each but the first says why in a line.

- [ ] **AC3. One result everywhere.** For the same JSON Schema, each row gives the result that the concept's own Health Audit tab gives: "Match" where that passes, "Differs" and "No section" where it fails, "Can't be compared" where it could not be checked. A difference between the graph's json tag and the Tapestry LMDB changes no row's result.

- [ ] **AC4. More than one JSON Schema is a fault.** Every row of such a concept is marked "More than one" *(new words)* and sorts with the problems, also when its own JSON Schema matches. The concept's own Health Audit tab fails "JSON Schema and property tree" for the same reason, and says so *(new words)*.

- [ ] **AC5. The summary.** The top reads "{n} of {m} JSON Schemas match their property trees." *(new words)*. Under it, a choice for all rows, one for "Match", and one for each kind of problem the graph has, each with its count. Pressing one shows those rows alone. The counts are of the whole graph, whatever is filtered or on the page.

- [ ] **AC6. Sorting, filtering and pages.** The table opens with problems first, then by name, 25 rows a page, with a choice of 25, 50 or 100.
  - "Sort and filter" *(new words)* opens and closes a panel. It starts closed, and says how many filters are on. The panel filters by concept name and by firmware or not, and sorts by any column in either order. A column's heading sorts too.
  - Sorting and filtering act on every row, not only on those on the page. When no row fits, the table says so and offers to clear the filters.
  - A row opens that concept's own Health Audit tab.

- [ ] **AC7. Reading and failing.** While the rows are read, or when the read fails, the tab shows no summary count and no row as matching. A failed read offers "Try again". The tab changes nothing, keeps no result, and has no button that changes the graph.

## Concepts touched

Read only. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:concept-header`: the concepts that get rows.
- `39998:<SBA>:json-schema`: one row each.
- `39998:<SBA>:primary-property`, `39998:<SBA>:property`: the property tree.

## Out of scope

- **One tapestry's Health Audit tab.** With a tapestry in view, this sub-tab keeps its placeholder text.
- **The other three sub-tabs,** the database stats among them.
- **Repairs:** any button that fills in a property tree, and what the JSON Schemas of the five concepts above should say.
- **Making new concepts start with a property tree.**
- **Concept headers with no `ConceptHeader` label,** such as other people's list headers that were never built as concepts here.
- **An author column or filter.**

## Open questions

None. Each had a pick, and the owner's approval of 2026-12-23 took all three.

1. **What should a JSON Schema with no section for its concept be called?** The mockup first had it under "Can't be compared". The concept's own tab calls it a fail. *Pick: "No section", a fail, so that the two tabs agree. The mockup now shows it so.*
2. **Should the concept's own tab also fail a concept with two JSON Schemas?** Today it can pass one. *Pick: yes (AC4), or the table would call a concept faulty that its own tab passes.*
3. **Do this conversation and the mockup count as the design step?** The ledger row says the audit starts with the product team's flow. *Pick: yes, for this sub-tab alone, as for the concept's tab.* The new words and the look go into the Explorer's words file and design guide before it merges. The ledger row stays open for the rest.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-health-audit/0001-one-paged-read-judges-every-json-schema.md`
- Test plan: `engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.test-plan.md`
- Review: `engineering-team/reviews/graph-health-audit/1-json-schemas-and-property-trees.md` (PASS, 2026-12-24)
