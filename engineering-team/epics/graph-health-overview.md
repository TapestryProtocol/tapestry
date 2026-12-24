# Epic: graph-health-overview

**Created:** 2026-12-24
**Status:** Active
**Book:** `engineering-team/audits/graph-health-overview/book.md` (acceptance frame)
**Source:** the owner's conversation of 2026-12-24; ledger row `2026-12-22-health-audit-tab-holds-placeholder`. It follows the epic `graph-health-audit`, whose book is closed.
**Guides:** the Explorer's design guide, words file and style guide.

## Goal

The whole graph's Health Audit says on its Overview what is wrong, one check at a time, and Node Status is built.

## Why it matters

A problem that shows only on a sub-tab is seen only by someone who opens that sub-tab.

## Stories

In the owner's order. Stories 2 and 3 are not written yet.

1. `stories/graph-health-overview/1-json-schemas-on-the-overview.md`: the JSON Schemas result on the Overview. *(In Progress)*
2. Node Status. It needs its own design first: a graph can hold nearly 30,000 nodes, so what is checked for all of them, and what on request, is to be settled with the owner.
3. Node Status's summary on the Overview, with the overall line.

## Key facts / guardrails

- **The Overview and its sub-tabs never disagree.** Each result is counted in one place.
- **It only reads,** and keeps no result.
- **The five concepts with problems on david.tapestry.ninja stay** (owner, 2026-12-24). They show that the Overview alerts.
