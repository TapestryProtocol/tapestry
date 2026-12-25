# Epic: graph-health-overview

**Created:** 2026-12-24
**Status:** Done *(stories 1 to 3 Done, merged and checked on both instances; the book closed on 2026-12-25 and the folders moved under `done/`)*
**Book:** `engineering-team/audits/graph-health-overview/book.md` (acceptance frame)
**Source:** the owner's conversation of 2026-12-24; ledger row `2026-12-22-health-audit-tab-holds-placeholder`. It follows the epic `graph-health-audit`, whose book is closed.
**Guides:** the Explorer's design guide, words file and style guide.

## Goal

The whole graph's Health Audit says on its Overview what is wrong, one check at a time, and Node Status is built.

## Why it matters

A problem that shows only on a sub-tab is seen only by someone who opens that sub-tab.

## Stories

In the owner's order.

1. `stories/graph-health-overview/1-json-schemas-on-the-overview.md`: the JSON Schemas result on the Overview. *(Done)*
2. `stories/graph-health-overview/2-node-status.md`: Node Status, from the owner's mockup. Every check runs when the page opens, apart from whether a word is ready to be reduced. *(Done)*
3. `stories/graph-health-overview/3-node-status-on-the-overview.md`: Node Status's results on the Overview, with the overall line. *(Done)*

## Key facts / guardrails

- **The Overview and its sub-tabs never disagree.** Each result is counted in one place.
- **It only reads,** and keeps no result.
- **The five concepts with problems on david.tapestry.ninja stay** (owner, 2026-12-24). They show that the Overview alerts.
