# Test Plan: Story 3 — The Overview shows Node Status's results, and one line for all the checks

**Story:** `engineering-team/stories/graph-health-overview/3-node-status-on-the-overview.md`
**ADR:** `engineering-team/decisions/graph-health-overview/0003-the-overview-runs-node-status-own-reader.md`
**Date:** 2026-12-25

## Coverage map

The Overview's two suites from story #1 grow: the words and rows (OL, `test/graph-health-overview-lib.test.js`), and the drawn tab (OU, `test/graph-health-overview.test.js`). PP1a and PP1c, in `test/tapestry-explorer-picture.test.js`, open it by its address in the whole page.

| Criterion | Words and rows | The drawn tab |
|---|---|---|
| AC1, the four rows | OL2, OL10 | OU2, OU11, PP1a |
| AC2, the way to the problem | OL10 | OU11 |
| AC3, the overall line | OL9, OL12, OL13 | OU11, OU13 to OU15 |
| AC4, while it runs | OL11, OL12 | OU13, OU17 (added at the review) |
| AC5, when a read fails | OL11, OL12 | OU14, OU15, OU16, PP1c |
| AC6, the same numbers | OL10 (over `statusOf`'s own answer) | OU1, OU12 (both tabs drawn over one graph) |
| AC7, what stays | OL3 to OL8 | OU3 to OU10, PP1c (a tapestry's Overview) |

**Existing tests that change:**
- **OL2 and OU2** wanted four rows "Not built yet". They now want none.
- **OL3 to OL8** call `overviewOf` in its new shape, and a link now names its sub-tab. What they check of the JSON Schemas row is as it was.
- **OU1** wants Node Status's requests too. **OU7** looks for a count in the JSON Schemas row alone, since other rows have theirs.
- **PP1a** wants two reads from the Overview. **PP1c** allows the gate to hear of a 401 or a 403 from each of the two.

## Names this plan fixes

- `overviewOf({ schemas, nodes }, WORDS)` gives `{ line, rows }`; the lib suite's header says what each holds.
- `statusOf`'s check `validation` has `short: true` with too many words to list, and only then.
- The overall line is the page's one status region outside the rows.

## Edge cases

- [x] Every check passes; one, two, three and four fail; one can't be checked, alone and beside a failure.
- [x] Either read fails, and both; one failed while the other is still out.
- [x] No JSON Schema; no word; both; too many words to list; shared keys not looked for.
- [x] Orphans that have no row: counted in the sentence, with no link.
- [x] Whichever read ends first.
- [x] "Try again" from each of the four rows reads once, for all four.
- [ ] **By eye, at implementation:** light and dark; 1360, 760 and 390 px; while it reads, checks, fails and stops.
- [ ] **On a real graph, before the review:** the built page over david.tapestry.ninja's answers, read-only.

## Test infrastructure

Node's built-in runner and `test/helpers/jsxRender.js`. No new suite, so no new line in `test/registry.js`. No new graph reader, so the loops sweep doesn't change. Stack-free: no instance and no firmware install.

## How to run

```
node test/graph-health-overview-lib.test.js
node test/graph-health-overview.test.js
node test/tapestry-explorer-picture.test.js
```

## Verification

Red on 2026-12-25, because the Overview reads the JSON Schemas alone and says "Not built yet" of the rest:

```
graph-health-overview-lib: 1 passed, 12 failed    green: OL1
graph-health-overview: 8 passed, 8 failed         red: OU1 OU2 OU11 to OU16
tapestry-explorer-picture: 10 passed, 1 failed    red: PP1a
```

OL3 to OL8 are red for `overviewOf`'s new shape. OU3 to OU10 stay green, as the JSON Schemas row and the stats don't change.

**They can be met.** A throwaway build outside the repository passes all three.

**They notice faults.** The build was broken 21 ways, one at a time, and each was noticed.

**What else the build turned red:** 108 suites were run over it, every Explorer suite among them. One failed, `tapestry-explorer-lib` W2, until the words file has HA56: the Implementer's, with the code. The full `npm test` was not run.
