# Test Plan: Story 1 — The whole graph's "JSON Schemas and Property Trees" sub-tab

**Story:** `engineering-team/stories/graph-health-audit/1-json-schemas-and-property-trees.md`
**ADR:** `engineering-team/decisions/graph-health-audit/0001-one-paged-read-judges-every-json-schema.md` (Amendment 1 holds the small points these tests settle)
**Date:** 2026-12-24
**Approved:** by the owner, 2026-12-24: "Approved. Proceed."

## Coverage map

Three new suites: the read (CJ, `test/operations/graph/check-json-schemas.test.js`), the words, rows and table rules (JL and JT, `test/graph-health-audit-lib.test.js`), and the drawn tab (JU, `test/graph-health-audit.test.js`).

| Criterion | The read | Words, rows and table rules | The drawn tab |
|---|---|---|---|
| AC1, the rows | CJ1, CJ2, CJ3 | JL1, JL2, JL3 | JU1, JU2 |
| AC2, the columns | CJ5, CJ10 | JL4, JL5, JL6, JL12 | JU3 |
| AC3, one result everywhere | CJ4 (against `check-concept`, and by hand) | JL4 | JU3 |
| AC4, more than one is a fault | HC9, HC10, HC16 (`check-concept`) | JL7, HL2, HL11 | JU4, HU6 |
| AC5, the summary | | JL1, JL8 | JU2, JU5 |
| AC6, sorting, filtering, pages | CJ3 (firmware, superset) | JL9, JT1, JT2, JT3 | JU6 to JU10 |
| AC7, reading and failing | CJ9 (reads only) | | JU11, JU12, JU13, PP1c |
| ADR Decisions 1 and 2, pages and statements | CJ6, CJ7, CJ8 | | JU1 |
| Out of scope: a tapestry in view | | | PP1c |
| Other tables stay as they are | | JT4 (passes today, a guard) | `tapestry-explorer-table` |

**Existing tests that change**

- `check-concept` HC9 and HC10 expect the cause `several-schemas`. HC16 is new, and the seed gains five nodes.
- `concept-health-audit-lib` HL2 holds HA25, and HL11 has HA25's entry first.
- `concept-health-audit` HU6 has a concept with two JSON Schemas of its own. The faulty concept of the other tests keeps one, so HU4 no longer expects "They have the same fields, with the same types." The row finder ignores the link "Open Core nodes", which holds another row's name.
- `tapestry-explorer-picture` PP1a no longer expects the placeholder on this sub-tab, and expects its one read. PP1c is new. Its fetch now answers `check-json-schemas`, `describe-tapestry` and `list-graphs`.
- `tapestry-explorer-wiring` S4 and `catalog-counts` CC7 know the new read.

## Names this plan fixes

- The read's answer is ADR Decision 1's.
- `src/lib/explorerJsonSchemas.js` exports `auditOf(concepts, WORDS)` and `TABLE`. The lib suite's header says what each holds.
- `src/lib/explorerTable.js` takes `sizes`, `which` and `keeps` in a table's spec. The view and the address gain `size` and `which`.
- `ui/src/pages/explorer/JsonSchemasAudit.jsx`, the tab, takes `onReadStatus`.

## Edge cases

- [x] Two JSON Schemas that both match, and two of which one is faulty.
- [x] A concept with no name, no superset, or no JSON Schema; two concepts of one name; another author's concept; a list header, and a concept header with no tapestryKey or keyed `{}`, which get no row.
- [x] A JSON Schema with nothing in the Tapestry LMDB, something unreadable, no `jsonSchema`, one that doesn't compile, no fields, no section.
- [x] No primary property, or two; a property node that names no field; a property tree too large to check.
- [x] The second page fails; the first page is in and the second is not.
- [x] No row fits the filters; a graph with no JSON Schema; a graph with one.
- [x] A row holds one link, the name, and takes no press itself (ADR Amendment 1, point 7).
- [x] **By eye, at implementation:** light and dark, 390 and 760 px, and where the keyboard focus is. No test holds these. *Done 2026-12-24 in Chromium on the built app, with a stand-in server. Light at 1360, 760 and 390 px, dark at 1360 px. After "Clear the filters" the focus is on the panel's button. At 390 px the page is 760 px wide and scrolls sideways, as every Explorer page does (design guide, row 87).*
- [x] **On a real graph, before the review:** read-only, with the time it takes and the results against the 87, 2 and 3 of 2026-12-23. *Done 2026-12-24 on the owner's graph: this branch's operation ran outside the instance, with its queries sent there and the 761 Tapestry JSON documents it needs copied first. 94 concepts, 92 JSON Schemas: 87 match, 2 differ, 3 have no section, the same as before. 2 pages of 50 took 2.9 s over the network, 2.1 s of it in 10 queries; pages of 7 and 200 gave the same rows. Not yet run inside an instance, so opening the Tapestry LMDB there is not in that time.*
- [x] What `fields` holds when the property tree is too large to check (over 1,000 property nodes): CJ10 and JL12, added at the review (ADR Amendment 2).

## Test infrastructure

- Node's built-in runner; no new tooling. The read's suite is found by `test/helpers/discoverSuites.js`; the other two have lines in `test/registry.js`.
- Stack-free: `test/helpers/graphFake.js`, an LMDB in a temporary folder, and `test/helpers/jsxRender.js`. No instance and no firmware install.

## How to run

```
node test/operations/graph/check-json-schemas.test.js
node test/graph-health-audit-lib.test.js
node test/graph-health-audit.test.js
```

## Verification

Red on 2026-12-24, over `f4028272` and this plan's changes, with the project's own packages, each for the read, the cause, the words, the module or the tab that doesn't exist yet:

```
check-json-schemas: 0 passed, 9 failed
check-concept: 13 passed, 3 failed               red: HC9 HC10 HC16
graph-health-audit-lib: 1 passed, 13 failed      green: JT4, a guard
graph-health-audit: 0 passed, 14 failed
concept-health-audit-lib: 11 passed, 2 failed    red: HL2 HL11
concept-health-audit: 8 passed, 1 failed         red: HU6
tapestry-explorer-picture: 9 passed, 2 failed    red: PP1a PP1c
tapestry-explorer-wiring: 10 passed, 1 failed    red: S4
catalog-counts: 14 passed, 1 failed              red: CC7
```

**The hand answers can be met.** A throwaway build outside the repository, kept out of this branch, passes all nine suites. It showed mistakes in three tests, now mended: CJ2 and CJ4 counted one JSON Schema too many (the concept *deep* has none), HU6's row finder took the link "Open Core nodes" for a row, and PP1c had no tapestry in view.

**The tests notice faults.** The build was then broken 14 ways, one at a time, and a test that is about the broken rule failed each time. An unbroken copy passed.

**What else the build turned red.** 122 suites were run over it: every Explorer suite, and the graph and operations suites nearest to the change. Three failed:

- `tapestry-explorer-appearance-a11y` AA6, because ADR Decision 5 had the whole table row take a press. The design guide forbids that, so JU10 and the ADR changed (Amendment 1, point 7). The build passes AA6 since.
- `tapestry-explorer-lib` W2, until the words file has HA25 to HA36.
- `help-matches-answers` HM1 and HM23, until the read has its real help and its place in the command-line skill.

The last two are the Implementer's, with the code. The full `npm test` was not run.
