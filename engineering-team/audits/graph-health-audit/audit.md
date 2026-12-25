# Build Audit: The whole graph's JSON Schemas and property trees, in one table

**Book:** `engineering-team/audits/graph-health-audit/book.md`
**Date:** 2026-12-24
**Branch / commit range:** `claude/youthful-cori-vtauec`, 859f33c5..0a3b87de, not yet merged
**Provenance:** Acceptance-frame
**Confidence:** high in the record; medium in how it runs on an instance, where it has not run yet

> The as-built record. It proposes nothing.

## 1. What shipped

All five bullets of the acceptance frame are met by `stories/graph-health-audit/1-json-schemas-and-property-trees.md`.

| Frame bullet | How it is met |
|---|---|
| One table shows every JSON Schema, whether it exists in the Tapestry LMDB, whether it has a property tree, and whether the two match | One row for each JSON Schema of each keyed node labelled `ConceptHeader`, with the columns Concept, JSON Schema, Primary property, Property tree and Match (AC1, AC2) |
| A summary at the top | "{n} of {m} JSON Schemas match their property trees.", a button with a count for each result, and a line that names the concepts with no JSON Schema (AC5) |
| A panel sorts and filters, 25 rows by default | "Sort and filter", closed at first; 25, 50 or 100 rows (AC6) |
| It never disagrees with a concept's own tab | Both reads call one function, `judgeSchemas` (AC3) |
| It changes nothing | A read, with no button that changes the graph (AC7) |

A concept with more than one JSON Schema now fails on its own Health Audit tab too (AC4).

## 2. Epics & stories rolled up

### Epic: `graph-health-audit`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 json-schemas-and-property-trees | The sub-tab and its read | Done | `reviews/graph-health-audit/1-json-schemas-and-property-trees.md` (PASS, two rounds) |

## 3. As-built inventory

- **User-facing:** `/explorer/health-audit/json-schemas` for the whole graph. With a tapestry in view it keeps its placeholder. The command `tapestry graph check-json-schemas`.
- **Contracts:** new, `GET /api/tapestry/graph/check-json-schemas` (owner and admins; `limit`, `cursor`, `pov`). Changed, `graph check-concept`: the cause `several-schemas`.
- **Screen code:** new, `src/lib/explorerJsonSchemas.js` and `ui/src/pages/explorer/JsonSchemasAudit.jsx`. The shared table gained a panel, a second filter, page sizes, and choices that may overlap, all off by default.
- **Words and design:** HA25 to HA36, section 5.25 of the words file, and the sub-tab in the design guide.
- **Domain:** no concept definition changed. No firmware reinstall is needed.
- **Dependencies:** none added.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Story AC6: "A row opens that concept's own Health Audit tab." | Only the concept's name does | intentional-change | The design guide and a test forbid a press on a table row (ADR Amendment 1, point 7; the owner approved it) | A press elsewhere in the row does nothing | none |
| 2 | ADR Decision 1: `fields` is null with nothing to look for | It also says "too large to count in", as `held: null` | constraint-discovered | The first build showed a wrong cell (review finding 1; ADR Amendment 2) | A blank cell for a property tree of over 1,000 nodes | none |
| 3 | The mockup's words for the filter box and for one column's order | The Explorer's own words for them | intentional-change | ADR Amendment 1, point 4 | none | none |
| 4 | Frame bullet 1, "every JSON Schema of the graph's concepts" | Not a concept header with no `ConceptHeader` label, nor a node with no tapestryKey | interpretation | The owner chose the label (story, Background 3); every Explorer page needs the key (ADR Consequences) | Neither was missing a row on the owner's instance on 2026-12-23 | none |

**Undocumented work:** none. Every file in the diff has provenance in the story, the ADR or the review.

## 5. Quality state at close

- **Test gate over the closed tree:** `20261224T074305Z-16698-3871` on 4cf1f975, PASS, 14586 passed, 0 failed, 665 skipped, 806/806 suites. Only this line has changed since.
- **At the review:** `20261224T065729Z-20925-2caf` on e5fd8bf0, PASS, 14586 passed, 0 failed, 665 skipped, 806/806 suites.
- **On real data:** the operation ran outside the instance over the owner's graph, read-only, on 2026-12-24: 94 concepts, 92 JSON Schemas, 87 match, 2 differ, 3 have no section. Two pages took about 2 s over the network.
- **Not verified:** the read inside an instance, where the ADR expects about 0.3 s more for each page of 50 on the first visit after a restart; `npm run test:playwright`, which was not run.
- **Known faults:** the shared filter box can lose letters typed with almost no gap (row `2026-12-24-explorer-filter-box-drops-letters`; older than this book).
- **Debt from the ADR:** over 256 JSON Schemas, some compile again on each visit.
- **Epic close-out:** the epic is marked Done in this close, which lint L2 requires, before its branch has merged. Its folders stay outside `done/` until then. Row `2026-12-24-json-schemas-audit-close-awaits-staging` tracks both. *(Merged 2026-12-24; the folders moved on 2026-12-25.)*

## 6. Carry-forward register

- [x] Overview and Node Status for the whole graph (done by the book `graph-health-overview`, closed 2026-12-25. Node Reduction and one tapestry's sub-tabs are carried on in that book's audit § 6)
- [ ] Decide what the JSON Schemas of *dog*, *graph*, *nostr event tagging*, *tagging with specific tag* and *validation tool* should say, and mend them (story, Out of scope)
- [ ] Repairs from the tab, such as a button that fills in a property tree (story, Out of scope)
- [ ] New concepts that start with a property tree (story, Out of scope)
- [ ] The tab handles its address itself, where the Explorer's other tables use `useTableView` (review finding 3; no fault seen, left by choice)

## 7. Process findings (harness)

| Finding | Source | Terminal state |
|---|---|---|
| The first full gate failed seven suites, five for want of git history in a shallow clone and two for want of `clients/mcp/node_modules`. The same seven failed on the base | Implementation, run `20261224T034228Z-21856-c672` | OPEN.md rows `2026-10-07-shallow-clone-trips-lint-l10` and `2026-11-16-route-walk-needs-node-modules`, each with this occurrence added |
| Another book closed on its unmerged branch, with the epic marked Done to satisfy L2 | This close | OPEN.md row `2026-12-03-book-close-before-merge-unwritten`, occurrence added |
| The test plan listed the too-large property tree as "Not covered", and that is where the review found its one real fault | Review finding 1 | declined: the plan said so openly and the review caught it, which is the harness working |

`scripts/harness-stats.sh` at this close: 537 reviews decided, a 2 % kick-back rate, 109 books closed and 20 open before this one.
