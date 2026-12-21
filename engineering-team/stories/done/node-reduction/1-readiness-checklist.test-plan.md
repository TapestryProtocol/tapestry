# Test Plan: Story node-reduction #1 — A word's readiness checklist on Node reduction

**Story:** `engineering-team/stories/done/node-reduction/1-readiness-checklist.md`
**ADR:** `engineering-team/decisions/done/node-reduction/0001-readiness-checklist.md`, with its Amendment 1 (proposed at this gate)
**Date:** 2026-12-20

Four suites carry the story. All four are stack-free.

| Suite | Ids | Covers | How it is run |
|---|---|---|---|
| `test/operations/graph/check-reduction-readiness.test.js` (new) | CR1 to CR18 | the read `graph check-reduction-readiness` and `_check.js`'s `validatorFor` (ADR Decisions 1 to 4, Amendment 1 points 1, 3 and 4) | found by `test/operations.test.js` (`discoverSuites`), so it needs no registry line |
| `test/tapestry-explorer-reduction-lib.test.js` (new) | RX1 to RX10 | the words X270 to X282, X269 retired, `src/lib/explorerReduction.js`'s `rowsOf`, its Vite alias (Decisions 6 and 7) | `test/registry.js`, after the Advanced suites |
| `test/tapestry-explorer-node-reduction.test.js` (new) | RP1 to RP15 | the tab: `NodeReductionTab.jsx` through `explorerRoutes.jsx`, rendered with `test/helpers/jsxRender.js` (Decisions 5, 6 and 8, Amendment 1 points 1 and 5) | `test/registry.js`, after the lib suite |
| `test/operations/catalog-counts.test.js` (changed) | CC7, guard row `CR15` | the catalog's §1 row and "At a glance" listing for the new read | found by `test/operations.test.js` |

Three placeholder assertions were replaced, as the brief directs (ADR Decision 7 retires X269 before it ships):

- `test/tapestry-explorer-advanced-lib.test.js` AL1 no longer expects X269. It still expects X198's three strings. AL2 is unchanged and still expects three tabs.
- `test/tapestry-explorer-advanced.test.js`: `W()` no longer reads X269. AP3 is unchanged and still checks the third tab link. AP11 keeps its tab-row assertions. Its X269 assertion becomes four checks: the placeholder sentence is gone; the tab sends `check-reduction-readiness` once; it sends neither `describe-properties` nor `describe-stored-json`; and a node that isn't a word still opens "Neo4j properties" with no checklist read. `makeFetch` gained a `check-reduction-readiness` handler that answers with a word that has no JSON Schema.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 checklist in the placeholder's place, one read on open | RP1: the checklist stands in the placeholder's place; one read, `check-reduction-readiness` with `node` and `pov=everyone`, and nothing beyond the page's own reads; every request a GET | `test/tapestry-explorer-node-reduction.test.js` | UI render |
| AC1 placeholder gone, tab row kept | AP11 (rewritten), AP3, AL2 (unchanged) | `test/tapestry-explorer-advanced.test.js`, `test/tapestry-explorer-advanced-lib.test.js` | UI render, unit |
| AC1 "Checking…" while the checks run | RP2 | node-reduction | UI render |
| AC1 "Check again" runs every check again | RP3: sends the read again with the same query and shows the new answer; disabled while the read runs; "Checking…" meanwhile | node-reduction | UI render |
| AC1 a node that isn't a word: no tab row | RP12 (paired with proof the page ran: `describe-properties` was called and "Neo4j properties" shows); AP11's second half | node-reduction, advanced | UI render |
| AC1 changes nothing | RP1 and RP3 (every request a GET); CR14 (every statement a read, graph and store unchanged, nothing signed or published) | node-reduction, check-reduction-readiness | UI render, operation |
| AC2 the first row's words and marks | RX3 (every cause mapped to its words and mark, no-document to the word page's RS9 included); RP4 (fails with X272, could not be checked with X274, passes with no reason) | reduction-lib, node-reduction | unit, UI render |
| AC2 the first row's roll-up | CR10 (no-json, unreadable-json, no-schemas, schemas fails, schemas unchecked, passes; failing and unchecked count row 4's outcomes, total counts the entries); CR3, CR4 | check-reduction-readiness | operation |
| AC2 + Amendment 1 point 1: a relationship record with no JSON document | CR17: record, a relationship record with no Tapestry JSON and no json tag (check-node reads it as could not be checked, `no-document`, guarded): the first row could not be checked, cause `no-document`, json `missing`, row 4 blocked by `word` in both entries; given a json tag, the first row fails, cause `no-json`. RX3's no-document case: mark unchecked, line RS9. RP14: the first row shows RS9, and row 4 reads X278 naming the first row | check-reduction-readiness, reduction-lib, node-reduction | operation, unit, UI render |
| AC3 the list: the same nodes, in the same order, as "Validation nodes" | CR2: the entries match `list-validation-nodes`' rows from the same run; a concept with two JSON Schema nodes gives two entries; none for loner | check-reduction-readiness | operation |
| AC3 heading, links, concept, none | RP5: X273 as an `h2` with its count; entries in the answer's order; name as a link to `/explorer/node/<key>`; X84 when unnamed; concept name as plain text, not a link; with none, the count 0 and X274 in place of the entries. RX9: entries keep order, tapestryKey, name and concept | node-reduction, reduction-lib | UI render, unit |
| AC4 every schema read from its Tapestry JSON, never its json tag | CR3 (irish setter's Tapestry JSON passes Spot where check-node, reading the json tag, fails it); CR4 (dog's stricter Tapestry JSON fails Rover where check-node passes it); CR6 (tagless: no json tag, but a usable Tapestry JSON is used); CR8 (row 3's own schemas read from their own Tapestry JSON; the json tag would fail every node) | check-reduction-readiness | operation |
| AC4 row 1 | CR5 (missing; a string; bytes the store can't decode, as a second run); RX4 | check-reduction-readiness, reduction-lib | operation, unit |
| AC4 row 2 | CR6 (no-compile with the problem in words); CR7 (no `jsonSchema` member, or one that isn't an object: no-section, never a pass, though the whole object would compile and pass); RX5 | check-reduction-readiness, reduction-lib | operation, unit |
| AC4 row 3, one level deep | CR8 (passes; fails before unchecked; unchecked; no-schemas; blocked; schemaOrder; an own schema with no usable text is unchecked, cause schema, with a problem naming it); RX6 | check-reduction-readiness, reduction-lib | operation, unit |
| AC4 row 4 | CR9 (`blockedBy` is the first that holds of tapestryJson, usable and word; no check when blocked; a row that runs carries the check); RX7 | check-reduction-readiness, reduction-lib | operation, unit |
| AC4 rows 5 and 6 are placeholders | RX8 (always unchecked with X279, six rows in order, each with its own id); RP7 (unchecked with X279 even when every other row passes); CR12 (the read's answer holds no property tree row, Decision 5) | reduction-lib, node-reduction, check-reduction-readiness | unit, UI render, operation |
| AC4 + AC5 rows rendered | RP6: six rows in an `ol` per entry, labelled X275, the word page's mark on each, the one-line reason unless it passes (X276, X277 with the problem in mono, X272, X278, X282, X279) | node-reduction | UI render |
| AC5 marks are the word page's | RP4, RP6, RP7 (`explorer-mark-<mark>` and W3's words, Mark.jsx unchanged, Decision 8) | node-reduction | UI render |
| AC5 findings fold, closed at first | RP8 (row 4: "Show details" with `aria-expanded` false, then true with `reasonsOf`'s sentence; no fold on rows that pass or could not be checked); RP9 (row 3: each own check that doesn't pass, as a link, its concept and its sentence; a passing own check isn't listed) | node-reduction | UI render |
| AC5 + Amendment 1 point 5: row 3's fold when it could not be checked | RP15: a row 3 that could not be checked for cause `checks`, with nothing failing, reads X272's second string and has "Show details", closed at first; open, the own check that could not be checked shows as a link with its concept and RS11's sentence, and the passing one isn't listed. RP8 also checks that a blocked row 3, which has no checks, has no fold | node-reduction | UI render |
| AC6 failure | RP10: X43 for "this node" with "Try again", which reads again and shows the checklist | node-reduction | UI render |
| AC6 not found and refusal | RP11: 404 `unknown-node` shows the not-found card (X49); 401 and 403 go to `onReadStatus` | node-reduction | UI render |
| ADR D1 the read's declaration | CR1 (listed GET read for the owner and admins, inputs `node` and `pov` alone, refusals, /docs); CR11 (json, node, pov); CR12 (exact keys at every level); CR13 (refusals; every answer validates against the declared result) | check-reduction-readiness | operation |
| ADR D1 catalog row | CR15 (the CLI prints the route's body; no 64-character hex in the declaration; the §1 row after check-node's names `node` and `pov?`, the ADR, and "Built: `GET /api/tapestry/graph/check-reduction-readiness`"; "At a glance" counts it among the graph reads through `countedProblems`); CC7 guard row | check-reduction-readiness, catalog-counts | operation |
| Amendment 1 points 3 and 4: the null fields | CR18, over every answer in the suite: a row that passes has cause null (the first row included); row 2's `problem` is a string with cause `no-compile` and null otherwise; a row 4 that runs has `cause` and `blockedBy` null; a row 4 could not be checked only when blocked; a blocked row 3 counts 0, 0 and 0 with no checks. A guard checks the answers hold every kind of row these rules judge | check-reduction-readiness | operation |
| ADR D4 `validatorFor` exported | CR16 (exported beside checkOf; the same validator for the same text, a new one for other text; a failing compile gives a problem) | check-reduction-readiness | operation |
| ADR D6 the tab's file and wiring | RP13 (`NodeReductionTab.jsx` exists; AdvancedPage renders it and no longer holds the placeholder card or X269) | node-reduction | static |
| ADR D6 the pure module and its alias | RX3 to RX9 (`rowsOf`); RX10 (`@tapestry/explorerReduction` alias and `build.commonjsOptions.include`) | reduction-lib | unit, static |
| ADR D7 the words | RX1 (WORDS and the guide hold X270 to X282 exactly as the ADR's table: curly quotes in X278, ASCII apostrophes, " · " separators); RX2 (X269 gone from WORDS and the guide; "### 5.22 Node reduction" and its section-list line "X270 to X282"; 5.19's line no longer names X269; X198 keeps three tabs; X104[0] is still "Checking…") | reduction-lib | unit |

## Edge cases

- [x] A word with no JSON Schema node: CR10 (loner, no-schemas), RX9, RP4, RP5.
- [x] A concept with two JSON Schema nodes: two entries (CR2, twin).
- [x] A JSON Schema node that is an element of no concept, so it has no JSON Schema of its own: row 3 no-schemas (CR8, box).
- [x] Tapestry JSON missing, a string, bytes the store can't decode, an entry with no data (CR5, CR11).
- [x] A `jsonSchema` member that is missing, or isn't an object. The guard stops `readSchema` from falling back to compiling the whole Tapestry JSON (CR7, with a guard showing the fallback would pass twin).
- [x] A relationship record with no JSON document, and the same record with a json tag (CR17, RX3, RP14).
- [x] A row 3 that could not be checked with nothing failing still folds; a blocked row 3 doesn't (RP15, RP8).
- [x] A schema that doesn't compile: the same compile problem in row 2 and no check in row 4 (CR6, CR16).
- [x] A JSON Schema node with no json tag but a usable Tapestry JSON (CR6, tagless).
- [x] An own JSON Schema node with no Tapestry JSON: that check is unchecked, cause schema, and its problem names the node (CR8, strict json schema).
- [x] Every "does not happen" assertion comes with proof that the path ran. RP12 and AP11 show "Neo4j properties" reading `describe-properties`. RP2 and RP3 show the read went out. RP8 and RP9 show the fold opened. CR3, CR4, CR6 and CR7 carry guards that pass today.
- [x] The answer isn't mutated by `rowsOf` (RX9).
- [x] Concept Graph API unavailable: not applicable. Every suite is stack-free, and the tab's own failure states are RP10 and RP11.
- [x] Concept handle not found: not applicable. The read takes a tapestryKey, and an unknown key is the refusal `unknown-node` (CR13, RP11).
- [ ] Browser contrast or colour checks: none. Mark.jsx and its CSS are unchanged (Decision 8), and nothing new is styled beyond the existing classes.

## Test infrastructure

- Test framework: Node built-in runner, the `run()` export each suite has, gated by `test/test.js` through `test/registry.js` and `test/operations.test.js`. Read a run's result per engineering-team/README.md, "Running and reading the test gate".
- **Live-API suites skipped, and why.** The local Docker stack on this Mac is the owner's live agent-memory instance. These suites never touch it: no request to `localhost:7778` or any live API, and no curl or docker. `npm test` was not run, because it writes to that instance. The operation suite runs the real operation code in a child process over `test/helpers/graphFake.js`, with its own Tapestry LMDB in a temp dir (`graphOpsSuite.js`'s `childEnv`). The UI suites render in Node with a fake fetch. No live-API contract suite was run.
- Firmware state: none required. The suites seed their own graph. The live read needs the instance's existing `json-schema`, `word` and class-thread concepts, which firmware already installs. This story adds no concept, so no `POST /api/firmware/install` is needed.
- Fixtures:
  - `seedReadiness()` in the operation suite extends `test/helpers/wordGraph.js`'s `seedWord()` there and nowhere else, so no other suite's seed changes. It adds the concepts `json schema` and `strict json schema`, the element `loner`, and the Tapestry JSONs listed in the suite's header. Hand answers were judged with ajv 8 apart from the suite. A throwaway oracle that put Decisions 2 and 3 together over the existing helpers gave the same answers for all eleven words and the spoiled run. Extended with Amendment 1's no-document rule, it also gave CR17's two record answers. It stayed in the scratchpad, not the repo.
  - CR17's runs build record as check-node.test.js's CK22 does: wordGraph.js's relationship record, its json tags dropped and its store entry left out, and once more with a json tag added.
  - The UI suite's harness (router, window, fetch, `withPage`) is copied from `test/tapestry-explorer-advanced.test.js`. Its answers A_MAIN, A_NONE, A_PASS, A_NODOC (Amendment 1 point 1) and A_OWN_UNCHECKED (point 5) are built by hand against Decision 1's shape. Reason sentences come from `explorerWord.js`'s `reasonsOf` and `sentenceOf`, so they read as the word page's do.
  - The new words come from ADR Decision 7's table, which the owner approved with the ADR. RX1 holds the guide and `explorerWords.js` to that table, so the other tests fail on the code under test, not on a missing guide row.
- Achievability check: a throwaway `explorerReduction.js` and `NodeReductionTab.jsx`, written in a scratch mirror of the tree outside the repo, passed RX3 to RX9 and RP1 to RP15, once updated to Amendment 1. AP1 to AP11 and AL1 to AL9 passed on the same mirror. With the old fold rule (row 3 folds only when it fails), RP15 failed and nothing else did, so RP15 tells the two rules apart. So the tests don't over-constrain the ADR's design. The mirror is not part of the change.

## How to run

On a machine whose Docker stack is the owner's live instance, never `npm test`. Run each suite alone through a safe wrapper. The wrapper puts stub `curl` and `docker` first on PATH, points `BRAINSTORM_CONF_PATH` at a dead conf, sets `BRAINSTORM_BASE_URL` and `TAPESTRY_PORT` to a dead port, unsets `TAPESTRY_CONTAINER`, then runs `node "$@"` in the worktree. This session's wrapper lived in its scratchpad, outside the repo.

```
W=<the safe wrapper>
$W test/operations/graph/check-reduction-readiness.test.js
$W test/tapestry-explorer-reduction-lib.test.js
$W test/tapestry-explorer-node-reduction.test.js
$W test/tapestry-explorer-advanced-lib.test.js
$W test/tapestry-explorer-advanced.test.js
$W test/operations/catalog-counts.test.js
$W test/operations/graph/check-node.test.js
$W test/operations/graph/list-validation-nodes.test.js
$W test/operations/graph/check-elements.test.js
```

Afterwards `grep -c safebin:` on each output must be 0. In CI, `npm test` runs all of them through the registry and `test/operations.test.js`.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-20 at commit `752452143`, with the owner's uncommitted placeholder (three tabs, X269, the `NodeReduction` card) in the tree. Every run went through the safe wrapper; `grep -c safebin:` was 0 for each.

Before any test edit (baseline): advanced-lib 9 passed 0 failed; advanced 11 passed 0 failed; check-node 22 passed 0 failed; catalog-counts 15 passed 0 failed.

After, re-run once Amendment 1's tests were in:

| Suite | Result | Why |
|---|---|---|
| check-reduction-readiness | 0 passed, 18 failed | CR1 to CR15, CR17 and CR18: the operation file doesn't exist (each test's guards pass first; CR17's guards show check-node reads the bare record as no-document and the tagged one as no-json). CR16: `_check.js` exports no `validatorFor` |
| reduction-lib | 0 passed, 10 failed | no X270 to X282, X269 still there, no section 5.22, no `explorerReduction.js` (RX3's no-document case among them), no alias |
| node-reduction | 1 passed, 14 failed | the tab still shows the placeholder and reads nothing, so RP14 and RP15 find no checklist; no `NodeReductionTab.jsx`. RP12 passes today, as it should: the non-word path is unchanged and the story keeps it so |
| advanced | 10 passed, 1 failed | AP11 (rewritten): the placeholder sentence still shows |
| advanced-lib | 9 passed, 0 failed | AL1 now passes with or without X269; RX2 holds X269 gone |
| catalog-counts | 14 passed, 1 failed | CC7: the new guard row finds no §1 row and no "At a glance" listing for check-reduction-readiness |
| check-node | 22 passed, 0 failed | unchanged |
| list-validation-nodes | 16 passed, 0 failed | unchanged |
| check-elements | 15 passed, 0 failed | unchanged |

```
operations: graph check-reduction-readiness: 0 passed, 18 failed, 0 skipped
  FAIL  CR1 ... CR15, CR17, CR18
        src/operations/catalog/graph/check-reduction-readiness.js does not exist yet (ADR node-reduction/0001 Decision 1)
  FAIL  CR16: _check.js exports validatorFor beside checkOf: ...
        _check.js exports validatorFor next to checkOf (ADR node-reduction/0001 Decision 4); exports ["CHECK","FINDING","builtAtOf","checkOf","findingOf"]

node-reduction #1: Node reduction lib tests
        RX1: the guide has no row X270 yet; the guide has no row X271 yet; ... 
        RX2: WORDS still holds X269 ("Node reduction is not built yet. This tab is a placeholder."); the guide still has a row X269; the guide has no heading "### 5.22 Node reduction"; the guide's section list has no line for 5.22 Node reduction; 5.19's line still names X269: ...
        RX3 ... RX9: src/lib/explorerReduction.js does not exist yet (ADR node-reduction/0001 Decision 6)
        RX10: no alias '@tapestry/explorerReduction' in ui/vite.config.js (ADR node-reduction/0001 Decision 6)
  0 passed, 10 failed

node-reduction #1: Node reduction UI tests
        RP1: the placeholder sentence is gone (ADR node-reduction/0001 Decision 7)
        RP2: the read has gone out; sent ["list-validation-nodes"]
        RP3: the checklist shows first, its first row failing (story AC1, AC2); got null
        RP4 (fails): the mark is the word page's "Fails" (explorer-mark-fails; ADR node-reduction/0001 Decision 8, story AC5); got null
        RP5: the heading "JSON Schemas with a validation thread to this node · 3" as an h2 (ADR node-reduction/0001 Decision 6); h2s []
        RP6: three entries; got 0
        RP7 (every other row passes): the entries show
        RP8: the entries show
        RP9: the third entry shows
        RP10: a failed read shows "The Explorer could not read this node." (X43) and no checklist (story AC6; ADR node-reduction/0001 Decision 6); body "Whole graph›Concepts›dog›Elements›Rover..."
        RP11: the read went out
  PASS  RP12
        RP13: ui/src/pages/explorer/NodeReductionTab.jsx does not exist yet (ADR node-reduction/0001 Decision 6)
        RP14 (first row): the mark is the word page's "Could not be checked" (explorer-mark-unchecked; ADR node-reduction/0001 Decision 8, story AC5); got null
        RP15: the entry shows
  1 passed, 14 failed

Advanced (tapestry-explorer-advanced.test.js)
  FAIL  AP11: ...
        AP11: the placeholder sentence "Node reduction is not built yet. This tab is a placeholder." is gone (ADR node-reduction/0001 Decision 7: X269 is retired, and the checklist takes its place)
  10 passed, 1 failed

operations: the catalog's counts: 14 passed, 1 failed, 0 skipped
  FAIL  CC7 ...
        CR15's check passes on the catalog as it is; got ["§1 Graph reads has no row for check-reduction-readiness","\"At a glance\"'s Graph reads doesn't list check-reduction-readiness"]
```

## Notes for the Implementer: what was open, and what Amendment 1 settled

At Test Design the tests left twelve points unpinned. ADR Amendment 1, proposed at this gate, settles eight of them. Four stay open, and the tests still don't guess at them.

| # | Point | Now |
|---|---|---|
| 1 | A `jsonSchema` member that isn't an object | **Settled by Amendment 1, point 2:** row 2 fails, cause `no-section`. CR7 pins it (tapestry's Tapestry JSON holds a string there). |
| 2 | `noDocument` could never take effect: a relationship record with no document read fails `no-json` here and could not be checked, `no-document`, on the word page | **Settled by Amendment 1, point 1:** when the word's Tapestry JSON is missing and check-node's `noDocument` holds, the first row could not be checked, cause `no-document`, its line RS9; row 4 stays blocked by `word`; the `{ noDocument }` option on row 4's `checkOf` goes. CR17, RX3 and RP14 pin it. |
| 3 | `cause`, `problem` and `blockedBy` on rows that pass or run | **Settled by Amendment 1, point 3.** CR18 pins it, reading "a row that passes or runs" as: every row that passes has cause null; row 2's `problem` is a string only with `no-compile`; a row 4 that runs has `cause` and `blockedBy` null. A failing row 2 or a row 3 that could not be checked for cause `checks` runs and still carries its cause, as Decision 3 gives it. |
| 4 | The counts and `checks` on a blocked row 3 | **Settled by Amendment 1, point 3:** 0, 0, 0 and no checks. CR18 pins it. |
| 5 | Row ids in `rowsOf` | **Settled by Amendment 1, point 6:** the Implementer names them; six distinct ids, the same in every entry. RX8 already asks exactly that. |
| 6 | A `line` as a string or as parts | Open. The tests accept a string or an array of `{ text }` parts (`lineText`). RP6 asks for X277's problem in an element with class `mono`. |
| 7 | A row 4 that runs but could not be checked has no words | **Settled by Amendment 1, point 4:** it can't happen, since each of `checkOf`'s could-not-be-checked causes is blocked first, so X278 is the only line such a row needs. CR18 pins that a row 4 could not be checked only when blocked. |
| 8 | Whether a row 3 that could not be checked for cause `checks` folds | **Settled by Amendment 1, point 5:** it folds whenever any own check doesn't pass. RP15 pins it, and RP8 checks a blocked row 3, with no checks, has no fold. |
| 9 | The concept's name as semibold | Open. RP5 asserts plain text that isn't a link, not the weight. |
| 10 | A passing row shows its mark and its label and nothing else | Open, as a reading of Decision 6's "its one-line reason when it doesn't pass". RP4, RP6 and RP7 compare its whole text with W3's word plus the label, so visually hidden extra text on a passing row would fail them. |
| 11 | The catalog counts | Not a question for the ADR. The brief puts the totals at 109 operations and 45 graph reads; CC4 forbids any test that reads the catalog from stating a count as a number, so CR15 checks the totals through `operationsCatalog.countedProblems('Graph reads')`, and CC7 carries a guard row for the read. |
| 12 | The guide's "X1 to X268" line and its "twenty-one groups" sentence | **Settled by Amendment 1, point 7:** the Implementer updates both to cover section 5.22. Not tested: Amendment 1's new tests were scoped to points 1 and 5, with point 3 optional. |

One more thing for the Implementer, not tested: the guide's RS9 row says "Since PRD D59 no word page shows it". The word page has shown it for a relationship record with no document since tapestry-explorer-connections #7 (CK22), and with Amendment 1 this tab shows it too, so that note will read wrong.

## Added at implementation (2026-12-20)

- **S4 in `test/tapestry-explorer-wiring.test.js`** lists every address an Explorer file may read. This plan missed it: the tab's new read, `/api/tapestry/graph/check-reduction-readiness`, had to join `ADDRESSES`. The main session added it in the Tester's role when the Implementer reported S4 red. S4 also fails when no Explorer file reads a listed address, so it now pins that `NodeReductionTab.jsx` sends this read (AC1, ADR Decision 6). Before the implementation it would have failed; after, it passes (11 of 11).
