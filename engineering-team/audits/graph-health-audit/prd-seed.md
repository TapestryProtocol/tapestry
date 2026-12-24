# PRD Seed: The Explorer's Health Audit for the whole graph

**Mode:** reconstructed from as-built *(no PRD of its own; the Explorer's PRD, `product-team/prd/tapestry-explorer.md`, does not hold it)*
**Build audit:** `engineering-team/audits/graph-health-audit/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** medium
**Date:** 2026-12-24

> A strawman for the product team, not a ratified spec.

## 1. Product vision

`[FROM FRAME]` One place that shows which concepts' JSON Schemas do not match their property trees, without opening each concept.

`[INFERRED]` It is the first quarter of a wider audit: one tab that says whether the whole graph is sound.

## 2. Personas

`[FROM FRAME]` The owner or an admin of an instance, who looks after its concepts. `[INFERRED]` They come to find what to mend, so problems come first. `[UNKNOWN — product input needed]` Whether anyone else should ever see it.

## 3. Scope (as-built)

`[FROM FRAME]` The sub-tab "JSON Schemas and Property Trees" for the whole graph: a summary, one table, and a panel to sort and filter. It only reads. `[INFERRED]` The same facts are open to scripts and agents through one command.

## 4. Domain model

`[INFERRED]`
- A **concept** is a node labelled `ConceptHeader`, whoever its author is.
- A concept should have one **JSON Schema**. More than one is a fault; none is not.
- A JSON Schema should have one **primary property**, the top of its **property tree**.
- They **match** when they have the same fields with the same types. The Tapestry LMDB's copy of the JSON Schema decides.

## 5. Design rules (as-built)

- `[FROM FRAME]` The summary counts the whole graph, whatever is filtered.
- `[INFERRED]` Problems first, then by name. Every other table opens by name.
- `[INFERRED]` A fault gives its reason in the row. The fields themselves are named on the concept's own tab.
- `[INFERRED]` No count shows until everything is read.

The words are in section 5.25 of the Explorer's words file.

## 6. Carry-forward & open questions

- The other three sub-tabs, and all four for one tapestry.
- Whether the tab should offer repairs, and which.
- What the JSON Schemas of the five concepts with faults should say.
- Whether a new concept should start with a property tree, so that it doesn't start out as a fault.

## 7. What product must validate

- [ ] That a concept with no JSON Schema is no fault. The owner chose that it has no row; the tab only names it.
- [ ] That "Overview" should be built from the other sub-tabs' results, this one's included.
- [ ] Whether the databases' stats belong on this tab or on one beside it (row `2026-12-22-health-audit-tab-holds-placeholder`).
