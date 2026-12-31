# Test Plan: Story 21, Bars and threads on the Explorer's lists

**Story:** `engineering-team/stories/tapestry-explorer-finish/21-bars-and-threads-on-the-lists.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0013-bars-and-threads-on-the-lists.md`
**Date:** 2026-12-31
**Status:** Waiting for the owners' approval

## Coverage map

The LT tests are in `test/tapestry-explorer-list-threads.test.js`. Each was written before the code it tests and failed then. The tests of a list read the words of its rows as they are drawn and work out from them which threads should pass over each row.

| Criterion | Test | Before the change |
|---|---|---|
| AC1, AC3 | LT1: both threads in both looks when they pass over nothing | Linen drew nothing |
| AC3, AC4 | LT2: an unknown fact passes over nothing | no such rule |
| AC2, AC4 | LT3: a concept's Elements, with its marks in, waiting, failed, and with no JSON Schema | the list had no layer |
| AC5 | LT4: Elements at 320, 390, 860, 861 and 1440 px | no fold |
| AC6 | LT5: the row of an open preview, docked and as a sheet | the list had no layer |
| AC5 | LT6: which tables keep 640 px in a narrow box | every table did |
| AC2, AC5 | LT7: a concept's Sets, and their fold | the list had no layer and no fold |
| AC7 | LT8: Sets with "Where show dogs sits" open, in columns and folded | no row was marked |
| AC2, AC5 | LT9: a concept's Properties, and their fold | the list had no layer and no fold |
| AC2, AC3, AC5 | LT10: a concept's Relationships, and their fold | the list had no layer and no fold |
| AC2, AC4, AC5 | LT11: the elements in a set, on its page, with the marks in and waiting, and their fold | the list had no layer and no fold |
| AC2, AC4 | LT12: Nodes of the whole graph, with the marks in and waiting, and its columns on a phone | the list had no layer |
| AC2 | LT13: Nodes of a tapestry, with an entry the graph lacks | the list had no layer |
| AC2 | LT14: the JSON Schemas of the graph | the list had no layer |
| AC2, AC4 | LT15: Node Status, with the checks in and waiting, and a row under both threads | the list had no layer |
| AC2, AC4 | LT16: Node Reduction, with the checks in and waiting, and a word that is out of date | the list had no layer |
| AC9 | LT17: Kilim's rules that keep a property's controls in their column and give the names their room | the controls went under the name in a box up to 1060 px |
| AC9 | LT18: Kilim's rule for the last cell of a row in Health Audit | no such rule |

LT17 and LT18 read the stylesheet. How many lines a name takes and how tall a row is can only be seen in a browser. They were measured there with the same data in both states, at 1024, 1301, 1366 and 1440 px.

## Changed tests

- `brain-threads` TH15 named the two concepts lists as the only ones with threads. It now names every list that has them, by which of the two rules it uses.
- `tapestry-explorer-kilim` KM1 and `tapestry-explorer-linen` LN1 allowed no `@container` in a skin's stylesheet, and their reader passed over one. The reader now reads the rules inside it, so a rule there that does not need the skin fails the test like any other. `parseCss` in `appearance-setting` has an option for this, which only these two suites use.
- `tapestry-explorer-kilim` KM2 lists the rules that differ between the skins. It has the narrow-box rules, which start at a different width in each skin, Kilim's rules for columns that stand closer and for the last cell of a row, and its gap between the bars of Sets.

## How to run

```
node test/tapestry-explorer-list-threads.test.js
```
