# Test Plan: Story 25, Page insides for Nodes, Health Audit, Findings, and search results

**Story:** `engineering-team/stories/tapestry-explorer-finish/25-nodes-health-audit-findings-and-search-results.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0015-nodes-health-audit-findings-and-search-results.md`
**Date:** 2027-01-01
**Status:** Proposed, waiting for the owners' approval

## Coverage map

| Criterion | Test | What it checks |
|---|---|---|
| AC1 | `PI1`, `PI2`, `CP1`, `CP6`, `PV5`, `AA8` | `data-explorer-phone` in every Nodes state (whole graph and tapestry), card ground stripped, `folded` + `FoldedNamed` + `onMoved={dropSheet}`, `openPreview` passes pressed opener so sheet opens under row at <= 860 px, "In by" button reachable at 44 px |
| AC2 | `PI3`, `PI4`, `PI5`, `CP1`, `AA8`, `LC6`, `LC8`, `LC9` | Health Audit has its own panel and head, drops `explorer-picture-head` and keeps the shared card class `explorer-picture-card`, tabs move into left column with `explorer-tab-words`, early returns carry phone mark, Node Status/JSON Schemas/Node Reduction fold at <= 860 px, "What is in the way" stays unfolded inside named `ScrollBox`, `.explorer-row-of` wraps, split bar key as fact lines, select panel styled, standalone sub-tab mounts still work |
| AC3 | `PI6`, `PI7`, `FN1`–`FN6`, `AA8` | Findings carries phone mark, rules as Audit bars without threads or left lane, wefts table inside named `ScrollBox` without threads or left lane, "Break it" uses `variant="secondary"`, `BrokenEnds` styles scoped strictly under `.explorer-findings`, broken verdict keeps no `role="alert"` |
| AC4 | `PI8`, `CP1`, `AA8` | Search results carries phone mark, head sizes obey scale (32/28 px) and break long queries, row styles scoped strictly under `.explorer-search-card`, BarTable rows without threads in name/kind/passage order, `.explorer-search-hit` readable on `--tp-bar` |
| AC5 | All + `S4`, `S7` | Zero words changed (`src/lib/explorerWords.js` empty diff), zero new API calls, all existing page tests stay green unchanged |
| AC6, AC7 | `PI9`, `KM2`, `KM10`, `KM15`, `KM16`, `T8`, `PF10` | Every new/changed CSS rule in `explorer.css`, `kilim.css`, and `linen.css` verified; no `white-space: nowrap` on data; forced-colours rules preserve readable contrast and unclipped borders |

## Browser verification
- Headless Chromium across 18 widths (320 to 1440 px), Kilim and Linen, Light and Dark: overflow, text/control hit-test against threads, row clipping, worst data (120-char unbroken names, 7-figure counts), forced colours light & dark, axe-core before vs after at 390 and 1440 px, paired screenshots, and unchanged-pages pixel comparison (`concepts`, concept Elements & Health Audit, word Overview & Relationships, refused change, search dropdown, preview).
- Checks only human eyes can confirm: overall visual harmony with the rest of the Explorer, spacing, whether fact lines and built-from-rules parts read naturally, and Safari/Firefox/real-phone/screen-reader rendering.
