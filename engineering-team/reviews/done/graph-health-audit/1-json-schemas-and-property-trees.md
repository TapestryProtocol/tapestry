# Review: Story 1 — The whole graph's "JSON Schemas and Property Trees" sub-tab

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-24
**Diff:** `git diff 859f33c5...HEAD` (round 1: commit 2f3e9a50; round 2: commit e5fd8bf0, `git diff 2f3e9a50..e5fd8bf0`)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, on e5fd8bf0, started by the lead session and not by the reviewer: `20261224T065729Z-20925-2caf … on e5fd8bf0 — PASS, exit 0, 14586 passed, 0 failed, 665 skipped, 806/806 suites`
- [x] Suites run one at a time in round 1, all green: `check-json-schemas` 9, `check-concept` 16, `catalog-counts` 15, `help-matches-answers` 24, `graph-health-audit-lib` 14, `graph-health-audit` 14, `concept-health-audit-lib` 13, `concept-health-audit` 9, `tapestry-explorer-table` 20, `-lib` 8, `-wiring` 11, `-picture` 11, `-appearance-a11y` 7.
- [x] Run again on e5fd8bf0, all green: `check-json-schemas` 10, `graph-health-audit-lib` 15, `graph-health-audit` 14, `check-concept` 16, `tapestry-explorer-lib` 8, `catalog-counts` 15, `help-matches-answers` 24.
- [ ] `npm run test:playwright`: not run. Instead, in round 1, a copy of the tree was built with Vite outside the repository (it builds, the new alias included) and driven in headless Chromium at 1360 px, light, over a stand-in server.
- [ ] _Lint, typecheck and build not configured, skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story, the ADR or its Amendment 1.

| Criterion | Evidence |
|---|---|
| AC1, the rows | CJ1 to CJ3, JL2, JL3, JU2. The query takes `ConceptHeader` with a tapestryKey, and no author. |
| AC2, the columns | CJ5, CJ10, JL4 to JL6, JL12, JU3 |
| AC3, one result everywhere | Both reads call `judgeSchemas`. CJ4 compares them on one graph, and by hand. What differs is that the new read judges many concepts from one set of tree rows, so I compared that with one concept at a time on 3,000 random graphs whose concepts share property nodes: 36,000 results, none different. They held differing and blocked results, and no passing one. |
| AC4, more than one | HC9, HC10, HC16, HL11, HU6, JL7, JU4 |
| AC5, the summary | JL8, JU2, JU5. Seen in the browser: it doesn't move when a filter is on. |
| AC6, sorting, filtering, pages | JL9, JT1 to JT3, JU6 to JU10. In the browser: firmware, sort, order and rows set one after another all reach the address, and Back brings the view back. |
| AC7, reading and failing | CJ9, JU11 to JU13, PP1c. "Try again" starts from the first page (`readAll.js`). |

## ADR adherence

- [x] Files changed match the implementation notes. `Mark.jsx` and `explorerRoutes.jsx` are changed too, as the decisions need.
- [x] Layering respected: the judgment is on the server, the words and rows in a pure module, the drawing in the component.
- [x] No new dependencies.
- Decision 1: as written, with Amendment 2 for a property tree too large to count in. The code, the declared result, the help and the catalog all say what Amendment 2 says.
- Decision 2: one judgment, one tree walk. `matchRow`'s answer is unchanged.
- Decisions 3, 4 and 6, and Amendment 1: as written. The words match.
- Decision 5: the four additions to the shared table are off by default. JT4 and the shared table's suite hold that.

## Concept-graph integrity

- [x] Concepts are named by tapestryKey, and no assistant key is written in the code.
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The new read uses the shared concept helpers.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code.
- [x] Access: owner and admins. A visitor gets 401 and a stranger 403 (CJ8), and the page sends both to its gate (PP1c).
- [x] Input: `limit` is a checked whole number, the key goes in as a parameter, and a foreign cursor is refused.
- [x] A fault of the Tapestry LMDB itself fails the read. An entry that can't be decoded is reported as unreadable.
- [x] Pages follow tapestryKey, so a concept made or deleted between pages can be missed but can't show twice. The ADR accepts this.
- [x] Stale address parts: unknown values open at their defaults, a page past the end is corrected, and a choice no row has any more says "No JSON Schema fits these filters." with the way out.
- [x] Focus goes to the panel's button after "Clear the filters", from both places it stands.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] The new copy matches the words file (5.25, HA25).
- [x] Tokens and shared components are used, and the reading, empty and failed states are designed.
- The two older lines this change made untrue are mended (finding 2).

## Findings

### Blocking

None, in either round.

### Non-blocking

Each is as round 1 found it, with its outcome after it.

1. **src/lib/explorerJsonSchemas.js:56** (at 2f3e9a50): "Property tree" could say "No fields to look for" when there were fields. It happened when two primary properties are joined to a JSON Schema and their tree was over 1,000 nodes: `fields` was null, but Match's cause was `blocked`, not `too-large`. Reproduced with a two-field JSON Schema and 1,001 property nodes. The row's other cells were right. **Fixed** in the read's answer: `fields` is now `{ named, held: null }` for such a tree.
2. **Lines that round 1's code made untrue:** `product-team/guides/tapestry-explorer-design-words.md:1465` (HA2: the sub-tabs are "each a placeholder"); `product-team/guides/tapestry-explorer-design-guide.md:1755` (B4: "Every row ends with 'Preview'", which this table's rows don't); `src/lib/explorerAddress.js` (`HEALTH_AUDIT_PATH`, "a placeholder for now"). **Fixed**, all three.
3. **ui/src/pages/explorer/JsonSchemasAudit.jsx:93**: the tab reads and writes its address itself, where a concept's own tables (Elements, Sets, Properties, Relationships) and the Nodes table use `useTableView`, which also skips repeated writes and tidies unknown parts out of the address. No fault came of it in the browser. Suggested: use the hook. **Left as it is**, which the lead reports as the owner's choice.
4. **ui/vite.config.js:172**: the new constant stands between the comment about a concept's Health Audit and the constant it describes. **Fixed.**
5. **Older than this story:** the shared table's filter box can lose letters typed with almost no gap. With no delay between keys, "plain 12" lost letters in 2 of 8 tries here and in 1 of 8 in the Concepts table. At 60 and 100 ms a key, with the processor slowed 4 to 6 times, it lost none in either. **Filed** as `ledger/2026-12-24-explorer-filter-box-drops-letters.md`. Three things round 1 left out:
   - It said "older" from the unchanged code alone. Round 2 built the base, 859f33c5, and typed in its Concepts table: 5 of 25 tries lost letters with no delay. So it is older.
   - A shorter run before that count, also with no delay, lost letters in 2 of 2 tries on this tab and 0 of 2 in the Concepts table.
   - One early try on this tab, at 15 ms a key, lost letters too ("plain 1" became "pin 1"). Later tries at 15 ms lost none: 10 on this tab, 10 on the Concepts table, and 25 on the base's.

### Round 2: what was checked again

| Changed statement | How it was derived again |
|---|---|
| `fields.held` is null, and the cell empty, for a tree too large, with one primary property or two (Amendment 2, CJ10, JL12) | Round 1's script, run again: both cells are empty, and `named` is still 2. The limit is as CJ10 says: 1,000 are counted, 1,001 aren't. |
| "null only when there is no usable JSON Schema or no section" (Amendment 2, the declared result, the catalog) | Read in `judgeSchemas` and `fieldCounts`: no other way to null is left. |
| Such a row sorts last (JL12, the comment on `shareOf`) | Run in both orders: last in each. |
| Nothing else reads `fields` | Searched `src`, `ui`, `clients` and `docs`: only the tab's row module does. `check-concept` drops it, so its answer is unchanged. |
| The declared result takes `held: null` | Compiled and tried: it takes that, and still refuses a null `named`. |
| HA2, HA32, B4, the comment in `explorerAddress.js`, the order in `vite.config.js` | Read against the code. True, but for the small point below. |
| The test plan's ticked line, and its two new entries | CJ10 and JL12 exist, test that, and pass. |
| The ledger row | Its figures are round 1's. That the fault is older is now measured. |

Two new points, neither blocking:

6. **HA32 and Amendment 2** say the cell is empty when the property tree is too large to count in. When the JSON Schema names no fields it reads "No fields, so none needed" instead, as JL12 expects. The code is right, since there is nothing to count. The two sentences could say "when there are fields". **Mended** in this review's commit.
7. **The ledger row** could add the one loss at 15 ms a key, so that nobody takes "no delay" for the limit. **Added** in this review's commit.

### Not verified

- The results and times on the owner's graph (87, 2 and 3), and the read running inside an instance. No instance was contacted. Those figures were taken before round 2's change, which touches only `fields`.
- Round 2's screen in a browser. Its change was checked through the row module and the suites.
- Dark mode, and the 760 and 390 px widths, which the test plan says were checked by eye.

### Harness friction

1. None.

## Verdict

**PASS**. The gate passed on e5fd8bf0. The commit that carries this review changes documents only.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place, and its "Review:" link filled in.
- [x] Completion detection performed. Story 1 is the only story in this book, so `/close-book` can be offered.

PASS
