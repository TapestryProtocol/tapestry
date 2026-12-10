# Test Plan: Story 5 — The suites take the number of graph operations from the catalog's rows

**Story:** `engineering-team/stories/test-suite-hermeticity/5-operation-counts-come-from-the-catalog.md`
**ADR:** `engineering-team/decisions/test-suite-hermeticity/0003-operation-counts-come-from-the-catalog.md`
**Date:** 2026-12-09

This story's deliverable is a test change, so the ADR template's carve-out applies (OPEN.md row 167).

This phase writes two files:
- `test/helpers/operationsCatalog.js`, the parser;
- `test/operations/catalog-counts.test.js`, the guard suite.

Phase 4 edits the six suites and the catalog, and may not touch either file.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 — no literal counts | CC4: no file under test/ that reads the catalog states its total or a group's count as a number | `test/operations/catalog-counts.test.js` | unit (source scan) |
| AC2 — the stated counts match the rows | CC1: the repo's catalog has sections 1 to 8, each with rows and a bullet that agrees with them | same | unit |
| AC2 | CC8: the parser reports a prose word, a count not in "(<n>)", a missing bullet, a missing section and an extra one | same | unit |
| AC3 — the merge is caught | CC5: two writes merged with the total and Graph writes raised by one are caught; raised by two, nothing is | same | unit |
| AC3 | CC6: the same for two reads in the one-line Graph reads | same | unit |
| AC3, AC5 — broken copies; each suite keeps its purpose | CC7: for each operation the six suites guard, its row removed or its name dropped is caught by `countedProblems` | same | unit |
| AC3, AC5 | Phase 4's broken copies of the real suites: each of the six, run alone on a catalog with its operation's row removed, then with its name dropped, fails | the six suites | manual, recorded in the review |
| AC3, AC5 (Amendment 4) | AA13, from staging's dlist-watchlist #5, converted at the merge: run alone on the real catalog, with `auto-adopt`'s row removed, with its name dropped, and on a merged miscount, it passes the first and fails the rest | `test/operations/lifecycle/auto-adopt.test.js` | manual, recorded in the review |
| AC4 — every registered operation has a row | CC2: every operation the loader registers has a row in a section of its own group | `test/operations/catalog-counts.test.js` | unit (the real loader) |
| AC4 | CC3: the registry check names an operation with no row, goes by group, and passes one that has its row | same | unit |
| AC1 (Amendment 1.1) | CC9: the scan catches a number compared with the parser's total, stated count or rows' length, a count in a `new RegExp` string, a case-insensitive regex and a capitalised label; it leaves "51 operations", a page size and another answer's `total` alone | same | unit |
| AC2 (Amendment 1.2) | CC10: a row counts however its first cell is spaced; an unquoted name is reported with its section and line | same | unit |
| AC2 (Amendment 1.3) | CC11: a line in "At a glance" that is neither a bullet nor a sub-bullet is reported | same | unit |
| AC5 (Amendment 1.4) | CC12: `countedProblems` says each fault once, and names the suite's own operation when its row is missing | same | unit |
| AC1 (Amendment 2.1–2.3) | CC13: the scan catches the heading's `(<n> operations)`, `assert.equal`/`strictEqual` with a count, a destructured `total`, `!==` and `==`, the bullets' and names' lengths, and patterns 2 and 3 in any case; in a file that uses the parser it leaves an operation's own answer, an emptiness check and the parser's problems alone | same | unit |
| AC2 (Amendment 2.4) | CC14: a row with no leading pipe, or indented up to three spaces, counts; an unquoted name, a prose line inside a table and a header whose first cell isn't `Operation` are reported | same | unit |
| AC2 (Amendment 3.1) | CC15: a row-shaped line after a table's blank line, and a table inside a code fence, are reported as outside a table and not counted | same | unit |
| AC4 — planned rows still count | CC1: `orient`, `class-thread-path`, `raw cypher` and `lifecycle wipe` are rows nothing registers, and the stated total equals all the rows | same | unit |

The six suites keep their own tests, DS14, EN29, MF15, LM23, CB15 and AD40, with their literals replaced in Phase 4 (ADR Decision 8). Each then calls `countedProblems`, which CC7 holds to failing on a broken copy.

## Edge cases

- [x] **A name in two groups.** `delete-node` is a row in §2 and §3, and `check` in §4 and §7. Rows are keyed by section (CC1). The registry check goes by group: `lifecycle check` is reported, `rules check` is not (CC3). The broken copies remove a row only inside its own section (CC7, `check`).
- [x] **A name inside another.** `mark-field` is inside `unmark-field`. Dropping it from "At a glance" removes only `, mark-field` (CC7).
- [x] **The first name in a list.** `list-rules` follows `:** `, not a comma (CC7).
- [x] **A group on one line.** Two reads added to Graph reads would conflict in git. If the conflict is resolved with the wrong count, it is still caught (CC6).
- [x] **Lifecycle's bullet runs on past its names.** The names stop at the first sentence end (CC1 parses it; CC8 puts a prose word before that end).
- [x] **Raw's "(6, owner only)".** Read as 6 (CC1).
- [x] **A reworded catalog.** Each fixture throws when its anchor is gone, so a test fails loudly rather than passing on an unbroken copy (CC5–CC8).
- [x] **A vacuous scan.** CC4 first checks that its patterns catch five sample pins, and that it read adopt.test.js and at least six files. CC2 first checks that the loader registers four known operations.
- [ ] **Comments that state past totals,** such as "66 since story dlist-watchlist #3". CC4's patterns don't catch "<n> since". Phase 4 removes these history comments with the literals, and the Reviewer checks.

## What CC4 scans, against the ADR

ADR Decision 7 named every `*.test.js` under `test/` and two patterns. Phase 3 changed both, and the gate should ratify the changes:
- **Files.** It scans every `.js` under `test/`, helpers included, but only those that name `GRAPH_OPERATIONS_CATALOG` or `operationsCatalog`. The guard and the parser are left out. A pin has to read the catalog, and the filter keeps the scan to files that can pin it, so a suite with an unrelated number beside one of the catalog's labels can't trip the guard.
- **A third pattern,** `\b\d+ (operations|graph (reads|writes)|rules operations)\b`. It catches messages such as "and 30 graph writes", which the two patterns missed.

On 2026-12-09 all three patterns matched only the six suites, across every `.js` under `test/`.

The parser also differs from the ADR's implementation notes in three ways, all recorded in ADR Amendment 1.5:
- `unlistedOperations(text, operations)` is Decision 6's registry check, made pure so CC3 can give it changed lists. CC2 passes it the real loader's operations.
- `catalogRows(text)` returns `{ rows, sections, problems }`, not a bare list of rows.
- It exports `CATALOG`, the catalog's path.

Review round 1 replaced the third pattern and made patterns 1 to 4 case-insensitive (ADR Amendment 1.1). Review round 2 added a sixth pattern, the heading's own `(<n> operations)`, and tied the parser pins to the parser's results; those pins are case-sensitive, as JavaScript names are (ADR Amendment 2.1–2.2). CC9 and CC13 judge each sample in a file's context: a parser-using file's first lines (`PREAMBLE`) come before it, and `pinsIn(text)` scans the whole text, as CC4 does each file.

### What CC4 can't see (ADR Amendment 3.2)

CC4 reads source text a line at a time. It guards how tests are written. CC1, which holds the real catalog's stated counts to its rows, is what catches a wrong merge. These are its known limits, and none of them occurs in `test/` on 2026-12-09.

- **It misses a pin that is:**
  - a count kept under another name (`const n = G.total`, `const { total: n } = …`);
  - a second declarator in one `const`;
  - a variable assigned rather than declared;
  - a loop variable bound on its own line;
  - a filtered length (`R.rows.filter(…).length === 30`);
  - a parser call split across lines, or holding a comma inside an assert call (`assert.strictEqual(OC.atAGlance(c, true).total, 71)`).
- **It could flag a line that is no pin**, in a file that uses the parser:
  - a name bound in one test is bound in every test of the file, so a graph fake's `rows.length === 0` elsewhere would be flagged;
  - a line that names a bound variable and compares an unrelated `.total`;
  - a one-letter bound name inside a string.

  Pattern 6 would also flag a bracketed count in a comment, `(500 operations)`.

A pattern changes when it misfires on a real line, or misses one, not to close these in advance.

## Test infrastructure

- **Framework:** the operations suites' own, `test/helpers/graphOpsSuite.js` `makeSuite`. The suite is under `test/operations/`, so `test/operations.test.js` finds it and the gate expands it (`test/helpers/discoverSuites.js`). It needs no line in `test/registry.js`.
- **Stack:** none. The suite reads files and calls `loadOperations()`, which opens nothing (ADR `graph-operations-foundation/0001` Decision 10).
- **Firmware state:** none.
- **Fixtures:** changed copies of the catalog's text, in memory. No file is written.

## How to run

Never `npm test` on this machine: the local container is a live instance. Run the suite alone, with curl and docker stubbed first on `PATH`, `BRAINSTORM_CONF_PATH` pointing at a conf whose Neo4j is a closed port, and `TAPESTRY_CONTAINER` unset:

```
node test/operations/catalog-counts.test.js
```

## Verification

The new tests fail with the current code: CC2 and CC4 fail, the other six pass. Confirmed on 2026-12-09 at the commit that adds this plan, based on `a7e292ad1`. The run went through the safe wrapper, and its log has no `safebin:` line.

```
=== operations: the catalog's counts ===
  PASS  CC1 [AC2, AC4]: the repo's catalog has sections 1 to 8, …, and its planned operations count
  FAIL  CC2 [AC4]: every operation the loader registers has a row in a section of its own group
        each registered operation has a catalog row; 3 have none:
        lifecycle download-backup is registered (src/operations/catalog/lifecycle/download-backup.js), and no section of the lifecycle group has a row for it
        lifecycle list-backups is registered (…/list-backups.js), …
        lifecycle upload-backup is registered (…/upload-backup.js), …
  PASS  CC3 [AC4]: the registry check names an operation with no row, goes by group, …
  FAIL  CC4 [AC1]: no file under test/ that reads the catalog states its total or a group's count as a number
        no test states a count; take it from test/helpers/operationsCatalog.js instead. 13 lines do:
        test/operations/graph/adopt.test.js:787, :794, :795
        test/operations/graph/declare-shared.test.js:36, :37, :285, :287
        test/operations/graph/enumerate.test.js:58, :606, :620
        test/operations/graph/list-misfits.test.js:817
        test/operations/graph/mark-field.test.js:391
        test/operations/rules/check-brain.test.js:742
  PASS  CC5 [AC3]: two branches that each add a write on its own line, … are caught; raised by two, they are not
  PASS  CC6 [AC3]: two reads added to the one-line Graph reads, … are caught; raised by two, they are not
  PASS  CC7 [AC3, AC5]: for each operation the six suites guard, its row removed or its name dropped … is caught
  PASS  CC8 [AC2]: the parser reports a prose word in a names list, … instead of skipping them

operations: the catalog's counts: 6 passed, 2 failed, 0 skipped
```

CC2 fails because the three backup-file operations have no row, which Phase 4 adds (ADR Decision 9). CC4 fails on the six suites' literals, which Phase 4 replaces (Decision 8). Neither fails from a typo or an import error.
