# Epic: concept-health-audit

**Created:** 2026-12-23
**Status:** Active *(the owner approved story 1 on 2026-12-23)*
**Book:** `engineering-team/audits/concept-health-audit/book.md` (acceptance frame)
**Source:** the owner's conversation of 2026-12-22 and the mockup he settled there (story 1's Background).
**Guides:** the Explorer's design guide, words file and style guide.

## Goal

A tab on a concept's page that says whether the concept is put together properly, what is wrong, and where to go.

## Why it matters

A fault in one concept holds back every word it judges, and today a reader finds it by opening several tabs. One concept at a time is also the smaller half of the whole graph's Health Audit, which can later add these results up.

## Stories

1. `stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md`: the tab, with Core nodes, Orphans, and JSON Schema and property tree. *(Approved)*

**Later, not planned:** Validation of the concept's elements; Uniqueness; Reduction, once words have Atoms; the picture with faults marked.

## Key facts / guardrails

- **The tab only reads.** Results are worked out on each visit and kept nowhere (the Explorer's D57).
- **A concept is named by its tapestryKey, never by its name** (`OPEN.md` row 230).
- **The Tapestry LMDB's JSON Schema decides** (owner, 2026-12-22).
- **No fix buttons for now** (owner, 2026-12-22: "We might be more feature-rich in the future, but not yet.").
- **This is not the whole graph's audit.** Ledger row `2026-12-22-health-audit-tab-holds-placeholder` stays open for that one.
