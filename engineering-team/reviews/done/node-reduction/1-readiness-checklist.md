# Review: Story 1 — A word's readiness checklist on Node reduction

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 752452143..54718c9ef` (tests `4efb83fc6`, implementation `54718c9ef`, on `feat/explorer-node-reduction-tab`). Also `git diff 4efb83fc6..54718c9ef -- test/`, to check the Implementer left the Tester's tests alone.
**Story:** `engineering-team/stories/done/node-reduction/1-readiness-checklist.md`
**ADR:** `engineering-team/decisions/done/node-reduction/0001-readiness-checklist.md`, with Amendment 1 (ratified at the Test Design gate)
**Test plan:** `engineering-team/stories/done/node-reduction/1-readiness-checklist.test-plan.md`, with its "Added at implementation" note
**Book:** `engineering-team/audits/node-reduction-checklist/book.md`

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run**, by rule. The Docker stack on this Mac is the owner's live agent-memory instance, and a full run writes to it (OPEN.md row 294 records that the Reviewer's mandatory full run clashes with this). `npm run gate:status -- --list`, run through the safe wrapper, answers `no gate run records in …/.claude/worktrees/node-reduction-tab/tmp/gate-runs`, so there is no gate:status line to quote. In its place:
  - The main session reports a 312-suite scoped gate and a UI build, all green. I did not repeat them.
  - I ran 15 suites myself, each alone through the safe wrapper (`/private/tmp/claude-501/s/441052437912/scratchpad/safe-run.sh`: curl and docker stubbed, a dead conf, a dead port). `grep -c safebin:` was 0 on every output. Every run exited 0. **213 passed, 0 failed:**

    | Suite | Result |
    |---|---|
    | `test/operations/graph/check-reduction-readiness.test.js` | 18 passed, 0 failed (CR1 to CR18) |
    | `test/tapestry-explorer-reduction-lib.test.js` | 10 passed, 0 failed (RX1 to RX10) |
    | `test/tapestry-explorer-node-reduction.test.js` | 15 passed, 0 failed (RP1 to RP15) |
    | `test/tapestry-explorer-advanced.test.js` | 11 passed, 0 failed |
    | `test/operations/catalog-counts.test.js` | 15 passed, 0 failed |
    | `test/tapestry-explorer-wiring.test.js` | 11 passed, 0 failed |
    | `test/tapestry-explorer-advanced-lib.test.js` | 9 passed, 0 failed |
    | `test/tapestry-explorer-lib.test.js` | 8 passed, 0 failed |
    | `test/tapestry-explorer-marks.test.js` | 21 passed, 0 failed |
    | `test/tapestry-explorer-appearance-a11y.test.js` | 7 passed, 0 failed |
    | `test/operations/help-matches-answers.test.js` | 24 passed, 0 failed |
    | `test/operations/graph/check-node.test.js` | 22 passed, 0 failed |
    | `test/operations/graph/check-elements.test.js` | 15 passed, 0 failed |
    | `test/operations/graph/check-nodes.test.js` | 11 passed, 0 failed |
    | `test/operations/graph/list-validation-nodes.test.js` | 16 passed, 0 failed |

  - The worktree has no `node_modules`. No suite needed one linked, and none was linked. `git status` was clean after the runs.
- [ ] `npm run test:playwright`: not applicable, and not run (it would reach the live stack). The tab is covered by the Node render suite.
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [ ] _Build:_ the UI build was not re-run here; the main session reports it green. `explorer.css` braces balance (709 `{`, 709 `}`), and RX10 pins the Vite alias and its `commonjsOptions.include` entry.

## Spec adherence
- [x] Every acceptance criterion has a passing test (map below).
- [x] No criterion is silently dropped.
- [x] No behaviour beyond the story. The extras are the CLI skill line (HM23 needs it) and two header comments, all named under Deviations.

| AC | Code | Tests |
|---|---|---|
| AC1 the checklist in the placeholder's place, "Checking…", "Check again", no tab row on a non-word, changes nothing | `NodeReductionTab.jsx:34-53, 122-141`; `AdvancedPage.jsx` `activeTab` (word only) | RP1, RP2, RP3, RP12, AP11; CR14 (every statement a read, graph and store unchanged) |
| AC2 the first row and its roll-up | `check-reduction-readiness.js:230-240`; `explorerReduction.js:34-41` | CR10, CR17, RX3, RP4, RP14 |
| AC3 the list: the same nodes in the same order as "Validation nodes", links, concept, none | `check-reduction-readiness.js:152-155, 186`, the same sort as `list-validation-nodes.js:105-107` | CR2 (compares with list-validation-nodes' rows from the same run), RP5, RX9 |
| AC4 the six rows, every schema from its Tapestry JSON | `check-reduction-readiness.js:37, 172-228`; `explorerReduction.js:46-74` | CR3 to CR9, CR12, CR18, RX4 to RX8, RP6, RP7 |
| AC5 the word page's marks, one-line reasons, folds closed at first | `Mark.jsx` unchanged; `NodeReductionTab.jsx:67-88` | RP4, RP6 to RP9, RP15 |
| AC6 failure, not found, refusal | `NodeReductionTab.jsx:43-46, 124-125` | RP10, RP11, CR13 |

## ADR adherence
- [x] Files match the Implementation notes. Two more are named under Deviations: `ValidationNodes.jsx` (exports `Reasons`) and `clients/cli/skill/SKILL.md`.
- [x] Layering holds. One read works out every row (Option A). The pure module maps the answer to words. The tab only draws.
- [x] No new dependency; no package file changes.

Decision by decision, as amended:
- **D1.** A `read` with `owner-and-admins` access, inputs `node` and `pov` only, and refusals `UNKNOWN_NODE` and `R.UNKNOWN_POV`. The answer is exactly Decision 1's shape (CR12), and every answer validates against the declared result (CR13).
- **D2.** `wordOf(…, { keys: true, schemas: true })`, `conceptOrder` over `placementGraph` once, and list-validation-nodes' sort. A concept with two JSON Schema nodes gives two entries (CR2, twin).
- **D3.**
  - The guard holds. `schemaTextOf` (`check-reduction-readiness.js:37`) gives `{ jsonSchema }` only when that member is an object, arrays excluded. So `readSchema`'s fallback to the whole object can't run, and CR7 shows it would have passed twin.
  - The schema copy is never the json tag. `wordOf` runs without `json: true`, so no schema node carries one. The only json-tag read is the `noDocument` probe on the word itself, which Amendment 1 point 1 asks for.
  - Each row follows the table. `blockedBy` takes the first that holds, in the order tapestryJson, usable, word.
  - The first row follows Amendment 1 point 1: `no-document` before `no-json`.
  - Row 4's `{ noDocument }` option is gone, as Amendment 1 says.
  - Each Tapestry JSON is read once per call (the `held` map).
- **D4.** `validatorFor` is exported; the rest of `_check.js` is unchanged (diff: one header line and the export). check-node, check-elements and check-nodes pass unchanged.
- **D5.** The property tree rows exist only in `rowsOf`, always `unchecked` with X279. The read has no member for them (CR12).
- **D6.** The tab follows `StoredJsonTab.jsx`'s reading pattern:
  - one read with `pov=everyone`;
  - a `live` flag, so a late answer is dropped;
  - X104[0] with `Bars` while it reads;
  - `FailurePanel` with X43;
  - `NoNode` on 404 `unknown-node`, and `onReadStatus` on 401 or 403;
  - "Check again" disabled while a read runs.

  React keys are unique: rows by six distinct ids, entries and own checks by concept and schema key, and `schemaNodesOf` dedups that pair.
- **D7.** X270 to X282 match the ADR's table in both the words file and the guide (RX1). X269 is gone from `src/`, `ui/` and the guide; only test comments still name it, as history.
  - The guide's id range now reads "X1 to X268, X270 to X282", and its groups sentence reads "twenty-two groups".
  - The RS9 note is corrected (Amendment 1 point 7).
  - The catalog's counts are right for this tree: §1 has 45 rows, and 45 + 31 + 6 + 4 + 5 + 4 + 3 + 11 = 109.
- **D8.** `Mark.jsx` is drawn unchanged.

## Concept-graph integrity
- [x] No concept handle is built or changed. The read finds concepts through the firmware-resolved wiring types (`rel()`, `types()`), as check-node does.
- [x] No concept definition changes, so no firmware reinstall is needed (ADR Consequences).
- [x] The Architect checked json-schema's own JSON Schema node on the instance (`/api/concept-graph/node/…/neighbors`, ADR Constraints). The new code re-derives nothing from BIBLE.

## Things tests can't catch
- [x] No secrets. No 64-character hex in the three new source files (CR15 also checks the declaration). No hardcoded SBA pubkey.
- [x] No debug logging. The only `console.log`s added are the test runners' own output.
- [x] No commented-out code.
- [x] Error paths hold:
  - a store fault fails the read, and the tab shows the failure panel;
  - a malformed answer is FAILED;
  - BIBLE §6 says every node carries `TapestryNode`, so row 3's `wordOf` on a JSON Schema node can't refuse `unknown-node` on a migrated instance.
- [x] Races: the `live` flag drops a superseded answer; "Check again" is disabled while a read runs.
- [x] Security: access is `owner-and-admins`; `node` is held to `KEY_PATTERN`; the Cypher is parameterized.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling (the Vite change is one alias and one include entry, as `explorerAdvanced` has).
- [x] CLAUDE.md invariants:
  - POV: the read takes `pov`, which decides nothing here, since the checks are structure, and says so.
  - No write-time gating.
  - Verdicts are worked out on each read and kept nowhere (D57, principle 3).
  - Local-first (BIBLE §30): no write transaction and no store write (CR14). The compile cache keys on schema text and holds nothing about any node.
  - The Explorer only reads (D3): every request is a GET (RP1, RP3), and S4 holds the address list.

## Product-guide adherence
- [x] Copy matches the guide's 5.22 table verbatim (RX1), including the curly quotes in X278.
- [x] Design tokens only: `--space-*`, `--line-1` and `--border-hairline` all exist. No `.dark .explorer` selector. Loading, failure, not-found and empty states are all designed.

## Deviations (story `## Deviations`): each judged

| Deviation | Judgment |
|---|---|
| `Reasons` exported from `ValidationNodes.jsx` | Acceptable. One word, and the folds draw a check's reasons exactly as the word page does, with no copy. |
| A row's `line` as parts `{ text, mono }` | Acceptable. The ADR allows either form, and the test plan's open point 6 accepts both. It puts X277's {problem} in mono, as Decision 7 says. |
| Row ids `tapestryJson` … `propertyTreeMatch` | Acceptable. Six distinct ids, the same in every entry (Amendment 1 point 6; RX8). |
| Row 2's `problem` is `validatorFor`'s words without the node's label | Acceptable. Decision 7 says {problem} is "the compile's own words", and the row already stands under its node. |
| Row 3's unusable own schema: a `problem` naming the node and why | Acceptable. It matches Decision 3, "a problem in words that name that node"; CR8 pins it. See non-blocking finding 4 for where it shows. |
| The no-document Cypher copied from `check-node.js` | Acceptable. Option A accepts the repeated composition; it is one parameterized read. |
| "Check again" only beside the checklist or its "Checking…" card | Acceptable. The failure panel has its own "Try again", and a gone node has nothing to check again. |
| A row as a CSS grid of mark, label, reason and fold | Acceptable. Layout only, from tokens. |
| `_check.js` header gains a line for `validatorFor` | Acceptable. It is a comment; the code changes only by the export (D4). |
| The design words guide cells, count line and RS9 note | Acceptable. Amendment 1 point 7 asks for the count line and the RS9 note. The cells are accurate, and "Show details" is cited as X33, as the guide's own table at line 1576 does. |
| `clients/cli/skill/SKILL.md` names the new read | Acceptable. HM23 fails without it (help-matches-answers 24 of 24 here). The sentence is accurate. |
| `explorerAddress.js` header no longer says "a placeholder for now" | Acceptable. It is a comment; `ADVANCED_TABS` is unchanged from the owner's placeholder. |

**The one test change after the Tester's commit** (`git diff 4efb83fc6..54718c9ef -- test/`) is S4's entry in `test/tapestry-explorer-wiring.test.js`: the new address joins `ADDRESSES`, with a header note. It is sanctioned, and correct. ADR Decision 6 requires the tab to send that GET read, and S4's other half (no listed address may go unread) now pins that `NodeReductionTab.jsx` sends it. No other test file changed after `4efb83fc6`.

**Test quality.** The tests pin the spec, not the code:
- The operation suite compares every word against hand answers judged with ajv apart from the suite.
- CR2 compares the entries with `list-validation-nodes`' own rows.
- CR3, CR4, CR6 and CR7 each carry a guard showing the json-tag path would answer differently.
- The UI suite reads its words from the guide, and its reasons from `reasonsOf`.

## Findings

### Blocking
None.

### Non-blocking
1. **Before merging into staging, recount the catalog: `docs/GRAPH_OPERATIONS_CATALOG.md:43` and `:45`.** Since `752452143`, `origin/staging` has added `graph concept-integration` (A11.35) and made the same bump: "At a glance (108 → 109 operations)" and "Graph reads (44 → 45)".
   - The heading line is the same on both sides, so git merges it silently as 109.
   - The Graph reads line will conflict.
   - After the merge the catalog must read **110 operations** and **Graph reads (46)**, with both names in the list. `catalog-counts` CC1 and CC5 catch a total raised only once.
   - Staging also rewrites `ui/vite.config.js:134` (`commonjsOptions.include`, adding `explorerHeadersPicture`), so that line will conflict too. Keep both entries.
   - Staging adds 188 lines to `explorer.css`. If that file conflicts, count its braces and rebuild the UI afterwards.
   - No id collides: staging's words stop at X268, and its guide has no 5.22.
   - The ADR's Implementation notes already ask for this recount. Run the story suites and `catalog-counts` again on the merged tree.
2. **`ui/src/pages/explorer/NodeReductionTab.jsx:62` and `:83` pass `answer={null}` to `Reasons`.** So `reasonsOf`'s second RS7 form, which reads `answer.checks` (`src/lib/explorerWord.js:149-150`), never shows in this tab. For the same `contains` finding on `word.wordTypes`, the word page can show the fuller sentence, and this tab shows the first form. Both sentences are true, and Decision 6's "reasonsOf(check)" allows `null`. Optional: pass `{ checks }` built from the entries' row-4 checks (and, for row 3, the own checks).
3. **`src/operations/catalog/graph/check-reduction-readiness.js:218` goes through `checkOf`, which calls `isOlderWordSchema` (`_check.js:108-120, 139`).** That reads firmware's carried `word` JSON Schema to set `olderWordSchema`, which can put RL2 under a finding in row 4's fold.
   - It decides no row's outcome, so answers 3 and 8 hold for every verdict.
   - Still, it is a second schema source the tab's words can draw on.
   - For the owner's awareness, not a change request.
4. **Row 3's own checks with cause `schema` show only RS11 ("The Explorer cannot use this JSON Schema.") in the fold** (`NodeReductionTab.jsx:62` via `Reasons`). The read builds a `problem` saying why (`check-reduction-readiness.js:177-181`): no Tapestry JSON, an unreadable one, or no jsonSchema section.
   - That `problem` reaches the API and the CLI, but not the tab.
   - The word page never draws `problem` either, so this matches it.
   - A later reduction step may want that reason on screen.
5. **`check-reduction-readiness.js:205`: row 3's `wordOf` runs once per entry, one after another.**
   - A JSON Schema node listed under two concepts is walked twice.
   - N entries cost about 4N statements in sequence.
   - This is within Decision 3's stated cost and fine for an on-demand tab. Memoizing by schema key would remove the repeat.
6. **Test gap: nothing tests that a late answer is dropped when the node changes mid-read** (`NodeReductionTab.jsx:37-50`, the `live` flag).
   - "Check again" is disabled while a read runs (RP3), so only a node change can race.
   - The code is the same pattern as `StoredJsonTab.jsx:45-64`, which has run on production since story 5.

### Harness friction
1. None new. The template asks for a `gate:status` line, and this Mac forbids the full `npm test`. OPEN.md row 294 already records that.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place, and its Linked artifacts name this review.
- [ ] Completion detection: reported in the chat, not in this file.
