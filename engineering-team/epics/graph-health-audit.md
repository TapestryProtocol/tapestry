# Epic: graph-health-audit

**Created:** 2026-12-23
**Status:** Done *(story 1 Done and the book closed on 2026-12-24, before the merge; the folders moved under `done/` on 2026-12-25. The other sub-tabs are ledger row `2026-12-22-health-audit-tab-holds-placeholder`)*
**Book:** `engineering-team/audits/graph-health-audit/book.md` (acceptance frame)
**Source:** the owner's conversation of 2026-12-23 and the mockup settled there (story 1's Background); ledger row `2026-12-22-health-audit-tab-holds-placeholder`.
**Guides:** the Explorer's design guide, words file and style guide.

## Goal

Replace the placeholder text of the whole graph's Health Audit tab with the audit itself, one sub-tab at a time.

## Why it matters

A concept's own tab says whether that concept is sound. With about a hundred concepts, the owner needs one place that says which of them are not.

## Stories

1. `stories/graph-health-audit/1-json-schemas-and-property-trees.md`: the sub-tab "JSON Schemas and Property Trees". *(Done)*

**Later, not planned:** Overview, Node Status and Node Reduction; the same audit for one tapestry; the database stats.

## Key facts / guardrails

- **The tab only reads.** Results are worked out on each visit and kept nowhere.
- **The Tapestry LMDB's JSON Schema decides** (owner, 2026-12-22 and 2026-12-23).
- **It never disagrees with a concept's own Health Audit tab.** Both take their results from one judgment.
- **A concept is a node labelled `ConceptHeader`, whoever its author is,** and is named by its tapestryKey, never by its name.
