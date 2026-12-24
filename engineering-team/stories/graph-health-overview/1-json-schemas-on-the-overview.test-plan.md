# Test Plan: Story 1 — The whole graph's Overview shows the JSON Schemas result

**Story:** `engineering-team/stories/graph-health-overview/1-json-schemas-on-the-overview.md`
**ADR:** `engineering-team/decisions/graph-health-overview/0001-the-overview-counts-with-the-sub-tabs-own-module.md`
**Date:** 2026-12-24

## Coverage map

Two new suites: the words, the mark and the rows (OL, `test/graph-health-overview-lib.test.js`), and the drawn tab (OU, `test/graph-health-overview.test.js`). PP1a and PP1c, in `test/tapestry-explorer-picture.test.js`, open it by its address in the whole page.

| Criterion | Words, mark and rows | The drawn tab |
|---|---|---|
| AC1, five rows | OL2 | OU2, PP1a |
| AC2, the rows not built | OL2 | OU2 |
| AC3, the result, with ADR Decision 2's mark | OL1, OL3, OL4, OL7, and CJ11 beside `check-concept` | OU3, OU4 |
| AC4, the problems and their links | OL1, OL5 | OU3, OU4 |
| AC5, the same numbers | OL6 (every pair of eight kinds) | OU1, OU5 (both tabs drawn over one graph) |
| AC6, reading and failing | OL7 | OU6, OU7, OU10, PP1c |
| AC7, the stats | OL1 | OU8, PP1a |
| AC8, what stays | OL8 | OU9, PP1c (a tapestry's Overview) |

**Existing tests that change:** `tapestry-explorer-picture` alone. PP1a no longer expects the plan on the whole graph's Overview, and expects one read from each of the two built sub-tabs. PP1c now holds the plan, on a tapestry's Overview, and checks the gate for both sub-tabs.

## Names this plan fixes

- `auditOf` gains `mark`: `fails`, `unchecked`, `passes`, or null with no row.
- `src/lib/explorerGraphHealth.js` exports `overviewOf(audit, WORDS)`; the lib suite's header says what it gives.
- `ui/src/pages/explorer/HealthAuditOverview.jsx` takes `onReadStatus`. The five checks are the items of its one ordered list, each named in a heading.

## Edge cases

- [x] Each kind of fault alone; a JSON Schema that can't be compared because an earlier result failed ("Fails"), or because its property tree is too large or can't be read ("Could not be checked").
- [x] Two JSON Schemas on one concept that both match.
- [x] No concepts; concepts with no JSON Schema.
- [x] A problem that stands only on the second page; the second page fails, or is still out.
- [x] **By eye, at implementation:** light and dark; 1360, 760 and 390 px. *Done 2026-12-24 in Chromium on the built app, with a stand-in server; dark at 1360 px alone. It led to one change: with no mark yet, the row has its name over what it says.*
- [x] **On a real graph, before the review:** the owner's five concepts show as "Differ 2" and "No section 3", read-only. *Done 2026-12-24: this branch's operation ran outside the instance over the owner's graph, and the built page over its answer. "87 of 92", and each link opened those rows alone.*

## Test infrastructure

Node's built-in runner, `test/helpers/jsxRender.js`, two lines in `test/registry.js`. Stack-free: no instance and no firmware install.

## How to run

```
node test/graph-health-overview-lib.test.js
node test/graph-health-overview.test.js
node test/tapestry-explorer-picture.test.js
```

## Verification

Red on 2026-12-24, for the module, the words or the tab that doesn't exist yet:

```
graph-health-overview-lib: 0 passed, 8 failed
graph-health-overview: 0 passed, 9 failed
tapestry-explorer-picture: 9 passed, 2 failed    red: PP1a PP1c
```

**They can be met.** A throwaway build outside the repository passes all three.

**They notice faults.** The build was broken 17 ways, one at a time, and 16 were noticed. The other, counting the pages while they are still read, changes nothing on the page, because the row draws the reading state all the same; taking that state away is one of the 16.

**What else the build turned red:** 108 suites were run over it, every Explorer suite among them. One failed, `tapestry-explorer-lib` W2, until the words file has HA37 to HA39: the Implementer's, with the code. The full `npm test` was not run.

**Green, 2026-12-24,** on `86d3cfd5`, the build: `npm test` PASS, 14629 passed, 0 failed, 665 skipped, 809 of 809 suites (gate record `20261224T185603Z-28723-ece6`).

**Added at the review, 2026-12-24:** OU10, the row's status region stands in every state (red before the fix), and CJ11, in `test/operations/graph/check-json-schemas.test.js`, the Overview's mark beside a concept's own result (ADR Amendment 1; it passed at once, as it states what the code already does).
