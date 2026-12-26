# Build Audit: Node reduction, the readiness checklist

**Book:** `engineering-team/audits/node-reduction-checklist/book.md`
**Date:** 2026-12-20
**Branch / commit range:** `752452143..196b63ec3` on `feat/explorer-node-reduction-tab` (tests `4efb83fc6`, implementation `54718c9ef`, review `196b63ec3`), plus the docs commits before it, story `d24ea29cf` and ADR `0b0723398`, and this close. `752452143` merges `origin/staging` into the branch and is not this book's change. **Not merged:** at the close the branch is on this machine only, not pushed, with no pull request. The owner said no staging yet. A trial merge into `origin/staging` at `05252d941` (`git merge-tree`, 2026-12-20) conflicts in three files (row `2026-12-21-node-reduction-close-awaits-staging`).
**Provenance:** Acceptance-frame
**Confidence:** medium

> The as-built record for the owner's ask of 2026-12-20: "For now, let's build the above checklist and make it functional. Let's not do anything more than that yet." It has one epic, one story, one ADR with one amendment, and one review round.
>
> **Why medium and not high.** All five frame bullets are met in the code. 43 new tests hold them, and so does a 312-suite scoped gate with 0 failures. Three things are unverified:
> - **Nobody has seen the tab in a browser,** in Light or in Dark. The local instance runs its own built image, not this branch, and the Reviewer has no browser.
> - **It has never run against a real instance's graph.** Every check so far ran over fakes.
> - **The full gate has not run.** `npm test` is never run on this Mac. CI on the pull request will be its first full run.
>
> Row `2026-12-21-node-reduction-close-awaits-staging` tracks all three.

## 1. What shipped

Everything below is from story `node-reduction` #1 (`stories/done/node-reduction/1-readiness-checklist.md`).

- **A third tab on a word's Advanced, "Node reduction",** beside "Neo4j properties" and "Stored JSON". A node that isn't a word still has no tab row. The owner asked for the tab as a placeholder earlier that day, before the epic opened. It ships with the checklist in place of the placeholder's sentence, which never shipped. (Frame bullet 1.)
- **The checklist.** It runs when the tab opens and reads "Checking…" while it runs. "Check again" runs it again.
  - **The first row** says whether the word's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas.
  - **The list** comes under the heading "JSON Schemas with a validation thread to this node · {n}". It has the same JSON Schema nodes, in the same order, as the word page's card "Validation nodes". Each entry links to its node's page and names its concept.
  - **Six rows under each entry:** its Tapestry JSON is in the Tapestry LMDB; it is a usable JSON Schema; it fits its own JSON Schemas (one level); this node fits it; then the two property tree rows. (Frame bullet 2.)
- **Every row that uses a JSON Schema reads it from that JSON Schema node's Tapestry JSON,** never from its json tag (the owner's answers 3 and 8).
- **Marks.** Each row shows the word page's mark: the emerald "Passes" pill with a filled circle, the red "Fails" pill, or the grey "Could not be checked" ring. A row that doesn't pass says why in one line. A failing row's findings fold under "Show details", closed at first. (Frame bullet 3.)
- **The two property tree rows are placeholders.** They always read "Could not be checked" with "Not checked yet. This check is still to be worked out." (Frame bullet 4.)
- **Reading, failure, not found and refusal** behave as on the other two Advanced tabs: the failure panel with "Try again", the not-found card, and the sign-in gate.
- **Nothing more.** One new read, `graph check-reduction-readiness`, open to the owner and admins, answers the whole checklist in one call. It writes nothing, in the graph or the store. It is in the catalog and the CLI skill, so an agent can call it on its own. (Frame bullet 5.)

## 2. Epics & stories rolled up

### Epic: `node-reduction`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 readiness-checklist | The tab's checklist, the read `graph check-reduction-readiness`, the pure module `explorerReduction.js`, the words X270 to X282 | Done (2026-12-20) | `reviews/done/node-reduction/1-readiness-checklist.md`: one round, PASS, with 0 blocking and 6 non-blocking findings |

ADR: `decisions/done/node-reduction/0001-readiness-checklist.md`, Option A (one read works out every row).
- **Amendment 1** (Test Design): seven points the Tester's plan found unpinned. The owner ratified it at the Test Design gate.

The epic is Done and its folders are under `done/` (§ 5). The owner plans more steps. Each opens a new epic in a new book (§ 6).

## 3. As-built inventory

Derived from `git diff 752452143..196b63ec3`: 25 files, 3,157 lines added and 28 removed. Of those, 616 added and 20 removed are product code and docs (13 files), 2,136 and 5 are tests (8 files), and 405 and 3 are this book's records (4 files).

- **User-facing.** `/explorer/node/…?advanced=reduction`, on a word:
  - `ui/src/pages/explorer/NodeReductionTab.jsx` (new, 141 lines): the card, the six rows per entry, the folds, "Check again" and the reading, failure, not-found and refusal states.
  - `AdvancedPage.jsx`: the third tab link and the render for `reduction`.
  - `explorer.css`: 65 lines for the checklist, from tokens only.
  - `ValidationNodes.jsx`: `Reasons` is exported, so the folds draw a check's reasons as the word page does.
  - `ui/vite.config.js`: the `@tapestry/explorerReduction` alias and its `commonjsOptions.include` entry.
- **Operations** (`src/operations/catalog/graph/`):
  - `check-reduction-readiness.js` (new, 250 lines): a `read` with `owner-and-admins` access, inputs `node` and `pov`, refusals `UNKNOWN_NODE` and `R.UNKNOWN_POV`. It composes `wordOf`, `conceptOrder`, `storedJsonOf`, `readSchema`, `validatorFor` and `checkOf`.
  - `_check.js`: `validatorFor` is exported. Nothing else changes, so `check-node`, `check-elements` and `check-nodes` answer as before.
  - `docs/GRAPH_OPERATIONS_CATALOG.md`: "At a glance (109 operations)", "Graph reads (45)", and a §1 row after `check-node`'s.
  - `clients/cli/skill/SKILL.md`: the jobs table's Check row and a sentence in the Check section.
- **Pure logic** (`src/lib/`):
  - `explorerReduction.js` (new, 84 lines): `rowsOf(answer, WORDS)`, the answer as marks and words.
  - `explorerWords.js`: X198 gains "Node reduction"; X270 to X282.
  - `explorerAddress.js`: `ADVANCED_TABS` gains `reduction`.
- **Words.** `product-team/guides/tapestry-explorer-design-words.md` gains section 5.22 (X270 to X282) and its line in the section list. X198's row gains "Node reduction". The id count reads "X1 to X268, X270 to X282", and the groups sentence "twenty-two groups". RS9's note is corrected. The Implementer wrote these, as ADR Decision 7 and Amendment 1 point 7 ask, as earlier Explorer stories have (for example `59815d973`).
- **Domain.**
  - No concept, schema or firmware file changed, so no reinstall is needed (ADR Consequences).
  - It reads `json-schema`, `word`, `concept-header`, `superset`, `set` and `class-thread`, each under the instance's assistant key, through the firmware-resolved wiring types. No handle is built and nothing is hardcoded.
  - `property` is named in the story for the property tree rows, and nothing reads it yet.
- **Data & contracts.**
  - One new GET route: `/api/tapestry/graph/check-reduction-readiness`. Its answer is `{ node, pov, json, word, schemas }`, each entry with four rows (ADR Decision 1).
  - The two property tree rows are not in the answer; they are words only (Decision 5).
  - No event kind, no stored shape, no write route. No verdict is stored.
- **Tests.**
  - Three new suites: `test/operations/graph/check-reduction-readiness.test.js` (CR1 to CR18), `test/tapestry-explorer-reduction-lib.test.js` (RX1 to RX10) and `test/tapestry-explorer-node-reduction.test.js` (RP1 to RP15). That makes 43 tests.
  - Pins moved in four suites: `catalog-counts` (CC7's guard row for the new read), `tapestry-explorer-advanced-lib` (AL1, AL2), `tapestry-explorer-advanced` (AP11 and its fake fetch), and `tapestry-explorer-wiring` (S4's address list, added at implementation).
  - `test/registry.js` gained the two browser-side suites. The operations runner finds the operation's suite by its file.

## 4. Deviations from intent

Harvested from the story's answers, Out of scope and Deviations, the ADR's Decisions, Consequences and Amendment 1, and the review's findings. Then each was checked against the diff.

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Bullet 3: "a green checkmark when it passes" | The Explorer's emerald "Passes" pill with a filled circle, not a literal ✓ | interpretation | ADR Decision 8: story AC5 binds the word page's marks, and a ✓ would change the one mark every Explorer page shows, a design guide change. The owner was told it is not a literal ✓ | The pass mark reads "Passes", as everywhere else in the Explorer | § 6 item 6 |
| 2 | Bullet 2: "whether the word's Tapestry JSON … fits its JSON Schemas"; "whether the word fits it" | Every row reads each JSON Schema from that node's Tapestry JSON, never its json tag. The word page, a concept's Elements table and the Nodes tab still read the json tag | intentional-change | The owner's answers 3 and 8, "Go with (a)"; ADR Consequences | While a schema's json tag and its Tapestry JSON differ, this tab and the other marks can disagree on the same word | § 6 item 4 |
| 3 | Bullet 2: "whether it fits its own JSON Schemas" | One level deep. The JSON Schemas that judge a JSON Schema node get no rows of their own | interpretation | The owner's answer 4; story Out of scope | A fault two levels up doesn't show here | § 6 item 10 |
| 4 | Bullet 2: "whether it is a usable JSON Schema" | It needs a `jsonSchema` member that is an object, which compiles. Without one, the row fails "Its Tapestry JSON has no jsonSchema section." | interpretation | ADR Decision 3's guard, and Amendment 1 point 2: `readSchema` would otherwise compile a whole Tapestry JSON as a schema, and with ajv's `strict: false` pass almost anything | A JSON Schema node whose Tapestry JSON lacks that section fails here | — |
| 5 | Bullet 2: the word's own row | For a relationship record that holds no JSON document, the first row reads "Could not be checked" with the word page's RS9, not a fail | constraint-discovered | The Tester found that Decision 3's `noDocument` could never take effect, which broke the owner's answer 1; Amendment 1 point 1 | The tab and the word page agree on such a record | — |
| 6 | Bullet 2: "whether its Tapestry JSON exists" | It also fails when the Tapestry LMDB holds something that can't be read as JSON, with its own sentence (X276's second) | interpretation | ADR Decision 3, row 1 | A garbled entry is named as such, not as missing | — |
| 7 | The words file (binding at review) | 13 new string ids, X270 to X282. "Checking…" reuses X104[0]. X269, the placeholder's sentence, is retired before it ships | interpretation | ADR Decision 7. The story's words were approved with the story; the ADR's own reasons (X271's and X272's second forms, X276 to X278, X281, X282) at the ADR's gate. The Implementer wrote 5.22's "Where it stands" and "Fill slots" cells and its opening paragraph (story Deviations) | The words are already in the guide. The product team hasn't read the cells the Implementer wrote | § 6 item 5 |
| 8 | Bullet 5: "Nothing more" | A new catalog operation, which agents can call through the CLI apart from the tab | added-beyond-scope | ADR Option A: one read puts every row's rule where a node suite pins it. Its cost is one more read to document and count | An agent can ask whether a word is ready, as the tab does | — |
| 9 | Bullet 3: "each check shows its result" | A failing "This node fits it" draws RS7's first form only; the word page can show the fuller second form for the same finding | interpretation | Review non-blocking 2: `NodeReductionTab.jsx:62` and `:83` pass `answer={null}` to `Reasons`. Decision 6's `reasonsOf(check)` allows it | Both sentences are true; this one says less | § 6 item 7 |
| 10 | Bullet 3, for "It fits its own JSON Schemas" | For an own JSON Schema whose schema can't be read, the fold shows only RS11. The read's `problem`, which says why, reaches the API and the CLI but not the tab | interpretation | Review non-blocking 4. The word page never draws `problem` either | The reader learns that, not why | § 6 item 8 |
| 11 | Bullet 2's "this node fits it", read from the Tapestry JSON alone | `checkOf` also reads firmware's carried `word` JSON Schema to set `olderWordSchema`, which can put RL2 under a finding in row 4's fold | constraint-discovered | Review non-blocking 3. It decides no row's outcome, so answers 3 and 8 hold for every verdict | A second schema source the fold's words can draw on | § 6 item 9 |

**Undocumented work:** none without provenance. Two items have it from outside the story's own text:
- **The placeholder tab** has provenance in the epic's "What this is", in the story's Background and Branch line, and in the ADR's "What exists". The owner asked for it on 2026-12-20 before the epic opened. It stayed uncommitted through the story's phase commits, then landed split:
  - in the test commit `4efb83fc6`: AL1 expects X198's three strings, and AL2 and AP3 expect three tabs;
  - in the implementation commit `54718c9ef`: `ADVANCED_TABS`'s `reduction`, X198[2], `AdvancedTabs`' third link, and the guide's X198 row.

  Its placeholder sentence, X269, never shipped (ADR Decision 7). See § 7 F10.
- **`ValidationNodes.jsx`'s export, the CLI skill's lines and `explorerAddress.js`'s header comment** are outside the ADR's Implementation notes. Each is logged in the story's Deviations, and the review judged each acceptable.

**A doc the diff should have touched and didn't:** `docs/STACK.md:32` still reads "89 operations are built: graph 71, … plans 108". This branch builds 90 (graph 72), and its catalog plans 109. No suite reads that line. See § 5 and § 7 F9.

## 5. Quality state at close

- **Test gate at close: no `gate:status` line.** `npm test` is never run on this Mac: the local Docker stack is the owner's agent-memory instance, and a full run writes to it. `npm run gate:status` has no record in this worktree (the review quotes `no gate run records in …/tmp/gate-runs`; OPEN.md row 294). The record instead:
  - **The main session's scoped gate,** run 2026-12-20 on the implementation tree. It ran 312 suites, chosen from the final diff, through a wrapper with curl and docker stubbed and a dead conf. **4,755 passed, 0 failed, 0 stub hits.**
    - Eight suites needed a `node_modules` in the worktree. They ran with the main checkout's matching install linked, and the link was removed afterwards.
    - `mcp-server` also needed `clients/mcp/node_modules`. It was linked from the `explorer-nodes-validation` worktree, whose lockfile matched.
    - Six suites that export only `run()` were driven through it: 0 failures.
  - **The UI build passed** (main session). Its count of CSS braces balanced, 4,166 opening and 4,166 closing, with no new `:is(` nesting.
  - **The Reviewer's 15 suites,** each run alone through the safe wrapper: 213 passed, 0 failed (review, Quality gates).
  - **This close's re-runs,** after the edits and the moves, through `/private/tmp/claude-501/s/441052437912/scratchpad/safe-run.sh` (curl and docker stubbed, a dead conf, a dead port). Every run exited 0, and `grep -c safebin:` was 0 on every output. **222 passed, 0 failed.** Four of these suites export only `run()`, and were driven through it.

    | Suite | Why | Result |
    |---|---|---|
    | `test/tapestry-explorer-node-reduction.test.js` | the story's tab | 15 passed, 0 failed |
    | `test/tapestry-explorer-reduction-lib.test.js` | the story's words and pure module | 10 passed, 0 failed |
    | `test/operations/graph/check-reduction-readiness.test.js` | the story's read | 18 passed, 0 failed |
    | `test/tapestry-explorer-wiring.test.js` | reads `ledger/` (S5) | 11 passed, 0 failed |
    | `test/ledger-row-ids.test.js` | reads `OPEN.md` and `ledger/` | 6 passed, 0 failed (`run()`) |
    | `test/session-start.test.js` | reads `ledger/`'s open meta rows | 32 passed, 0 failed (`run()`) |
    | `test/harness-lint.test.js` | the lint, L2 included | 85 passed, 0 failed |
    | `test/harness-stats.test.js` | reads books and reviews | 12 passed, 0 failed (`run()`) |
    | `test/rollup-scanners.test.js` | reads `_intake.md` and workflow 6 | 33 passed, 0 failed (`run()`) |

  - **`bash scripts/harness-lint.sh`:** clean, 0 violations, L2 included, after the flip and the moves.
  - **CI on the pull request will be the first full gate.** Read it before the merge.
- **Epic close-out (step 9), done in full.**
  - `node-reduction` is flipped Done, as lint L2 requires of a Closed book.
  - Its folders moved with one `git mv` per area: `stories/`, `decisions/` and `reviews/` → `done/node-reduction/`.
  - **No suite holds these paths as constants.** `git grep -n "node-reduction/" -- test/` finds only header comments and the string `ADR node-reduction/0001`. Five test files' header comments now name pre-move paths, 11 in all:
    - `test/operations/catalog-counts.test.js:61`;
    - `test/operations/graph/check-reduction-readiness.test.js:6-8`;
    - `test/tapestry-explorer-advanced.test.js:23`;
    - `test/tapestry-explorer-node-reduction.test.js:10-12`;
    - `test/tapestry-explorer-reduction-lib.test.js:7-9`.

    A close writes no test code. Row `2026-11-22-test-headers-cite-moved-docs` holds the sweep, with a note added.
  - **Inside the moved folders, the story, test plan, ADR and review cite each other by repo-root paths,** not relative ones. So the close rewrote those 10 citations in 4 files to their `done/` form, as the `publish-switch` (`b66d0df48`) and `test-gate-speed` (`4dc63f431`) closes did.
  - The epic file's own folder paths now name `done/`.
- **Closed on the unmerged branch.** The book closes before the pull request exists, so the code and its close reach `staging` in one merge. That follows `test-gate-speed`, `publish-switch` and `tapestry-explorer-nodes-validation`. Row `2026-12-21-node-reduction-close-awaits-staging` tracks the merge and the checks around it. Disposition: § 7 F3.
- **Known open issues:**
  - **`docs/STACK.md`'s built count is stale on this branch** (§ 4). `origin/staging` has since moved that line to "90 … graph 72 … plans 109" for `graph concept-integration`. This branch never touched the line, so the merge will take staging's silently. After the merge it must read **91 operations, graph 73, plans 110**. The cleanup row carries it. Disposition: § 7 F9.
  - Nothing blocking otherwise. The review's notes that asked no change are carried in § 6.
- **Debt the ADR and the review logged:**
  - Some of `check-node`'s composition is repeated rather than shared (ADR Option A, cons). The no-document Cypher is copied from `check-node.js` (story Deviations).
  - Row 3's `wordOf` runs once per entry, one after another, so a JSON Schema node listed under two concepts is walked twice (review non-blocking 5). This is within Decision 3's stated cost.
  - Nothing tests that a late answer is dropped when the node changes mid-read (review non-blocking 6). The code is `StoredJsonTab.jsx`'s pattern.

## 6. Carry-forward register

- [x] *(Done 2026-12-21, `node-reduction-verdict` #1.)* **The two property tree checks** (rows 5 and 6). The owner set aside what it means for a JSON Schema to be associated with a property tree, and what counts as a match between them: "It's complicated enough we need to discuss it" (story answers 5 and 6; ADR Follow-ups). When designed, the read's answer grows a member and nothing has to be taken out (Decision 5).
- [ ] *(Still open. Book `node-reduction-verdict` settled what* reduced *means and says whether a word* can *be; its audit § 6 carries the rest.)* **Whether the node is already reduced:** the owner's next step. It opens **a new epic in a new book**, because `node-reduction` is retired with this book (L2) and a later book can't list it. That new epic should carry this epic's guardrails:
  - the tab only reads until the owner asks for the reducing write;
  - verdicts are worked out on each visit and kept nowhere (D57, principle 3);
  - a reduced graph must not lose the self (principle 4, BIBLE §30);
  - the assistant key is resolved at runtime.
- [ ] *(Half done 2026-12-23, `node-reduction-verdict` #2: a word gets its Atoms and nothing is stripped. Its audit § 6 carries the stripping.)* **Reducing a node,** the first write in this line of work, when the owner asks for it. By the LMDB design handoff's R1 (`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md`), a reduced node keeps only its tapestryKey, and the Tapestry LMDB holds no data for it. So that write empties the very entry this checklist requires, and its data must already sit in value nodes. It is checked against principle 4 before it is designed: moved, never dropped.
- [ ] **This tab and the other marks can disagree** while a JSON Schema node's json tag and its Tapestry JSON differ (§ 4 #2; answer 8). Moving every mark onto the Tapestry JSON would be a story of its own, if the owner wants it.
- [ ] **The 5.22 cells the Implementer wrote** ("Where it stands", "Fill slots", the opening paragraph) and the corrected RS9 note, for the product team to read (§ 4 #7). The product team owns the words file.
- [ ] **A literal ✓ in place of the "Passes" pill,** if the owner wants it: a design guide change for every mark in the Explorer (§ 4 #1; ADR Decision 8).
- [ ] **RS7's fuller form in this tab** (§ 4 #9; review non-blocking 2): pass `{ checks }` built from the entries' row-4 checks, and for row 3 from the own checks.
- [ ] **Why an own JSON Schema can't be read, on screen** (§ 4 #10; review non-blocking 4). A later reduction step may want it.
- [ ] **`olderWordSchema`, a second schema source in row 4's fold** (§ 4 #11; review non-blocking 3), for the owner's awareness.
- [ ] **One level deep** (§ 4 #3): a JSON Schema node's own JSON Schemas' JSON Schemas are not checked.
- [x] *(Looked at 2026-12-22 and 2026-12-25: row 3 gives real results on staging, production and david.tapestry.ninja.)* **Row 3 on other instances.** Row 3 judges each JSON Schema node against its own JSON Schema nodes. The Architect checked only on the local instance that `json-schema`'s header has one (ADR Constraints). Where it hasn't, row 3 has fewer checks, or none: "No JSON Schema has a validation thread to it." Look on staging or david.tapestry.ninja when the tab is first opened there.
- [ ] **Two small code notes from the review:** memoize row 3's `wordOf` by schema key (non-blocking 5), and a test for a late answer dropped on a node change (non-blocking 6).

## 7. Process findings (harness)

`scripts/harness-stats.sh` at the retro (2026-12-20, before this close's commit):
- **Across the harness:** 3,283 phase commits; 513 reviews decided, with a final kick-back rate of 1% and re-review churn of 4; direction gates 94 approve, 14 kick-back, 6 halt. There are 19 open books and 104 closed. The median cycle time is 0 days, matched for 396 of 554 stories.
- **This book:** 5 phase commits on epic `node-reduction` (story, ADR, tests, implementation, review). Story to review took 0 days, and the book was open 0 days.
- **Its review:** one round, PASS. Its "Harness friction" reads "None new", pointing at OPEN.md row 294.

The findings below come from the record and the session.

| Finding | Source | Terminal state |
|---|---|---|
| **F1. The test plan missed S4.** `test/tapestry-explorer-wiring.test.js` S4 lists every address an Explorer file may read, so a new Explorer read must join it. The plan's suite list, built by hand, left out this suite, which scans every Explorer file. The Implementer hit S4 red, and the main session added the address in the Tester's role. Ports to Direction mode: yes. | Test plan, "Added at implementation"; review, "The one test change after the Tester's commit" | OPEN.md row `2026-11-21-scoped-gate-lists-built-by-hand`, with a "Recurred 2026-12-20" note: a new file in an area brings in the suites that scan every file there |
| **F2. The ADR's file list missed a required doc.** A new catalog operation must be named in `clients/cli/skill/SKILL.md`, or `help-matches-answers` HM23 fails. The Implementer added it and logged a deviation. Ports: yes. | Story Deviations ("The CLI skill names the new read"); review, Deviations table | OPEN.md row `2026-12-03-adr-file-list-misses-docs`, with a "Recurred 2026-12-20" note naming SKILL.md and STACK.md |
| **F3. A fourth book closed on its unmerged feature branch,** as L2 forces when the work is complete but not merged. The others were `test-gate-speed`, `publish-switch` and `tapestry-explorer-nodes-validation`. Ports: yes. | § 5; workflow 6 step 9 | OPEN.md row `2026-12-03-book-close-before-merge-unwritten`, with a "Recurred 2026-12-20" note. Cleanup row `2026-12-21-node-reduction-close-awaits-staging` tracks the merge. |
| **F4. L2 retires an epic the owner plans to continue.** A Closed book may list only Done epics, and a later book can't list a retired one. So a feature built one step at a time needs a new epic for each book, and the guardrails in the old epic file have to be carried over by hand (§ 6 item 2). Ports: yes, since L2 binds both flows. | The owner's plan in the epic's Source; L2 (`scripts/harness-lint.sh:138-161`) | OPEN.md row `2026-12-20-intake-misses-closed-book-epics`, with a note: the same gap, seen from the close's side before the next story exists. That row's fix shapes (a new small book, or the story filed in an open book's epic) are the owner's to pick. |
| **F5. Suites need a `node_modules` inside the worktree.** Eight suites load a package by the worktree's own path (`require(path.join(ROOT, 'node_modules/…'))`, as `test/helpers/routeWalk.js:83` does), and `mcp-server` needs `clients/mcp/node_modules` (`test/mcp-server.test.js:106`). The gate ran them with links, removed afterwards. Ports: yes. | § 5, the main session's scoped gate | OPEN.md row `2026-11-16-route-walk-needs-node-modules`, with a "Seen again 2026-12-20" note |
| **F6. The full gate can't run on this Mac, and the worktree has no gate record,** so neither the review (step 1) nor this close (step 10) has a `gate:status` line to quote. Ports: yes. A Direction-mode gate reads the same record. | § 5; review, Quality gates; OPEN.md row 294 | OPEN.md row `2026-11-16-gate-status-unmet-without-local-gate`, with a "Recurred 2026-12-20" note that this time it reached the book close's step 10 too. Row 294 and row `2026-12-08-review-gate-on-live-instance` hold the same gap. |
| **F7. Nobody saw the feature in a browser before the close.** The local instance runs its own built image, not this branch, and the Reviewer has no browser. This is the second Explorer book to close that day with its look unseen: `tapestry-explorer-nodes-validation`'s § 7 F6 declined it as a harness change, saying the check belongs to the session that drives a browser. That session didn't make it this time either. Ports: partly. Direction-mode frames have put rendered-UI evidence in their bullets (`live-feed`, `note-tagging-inspector`); the human-gated flow has no such default. | § 5; the review's quality gates; `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md` § 7 F6 | New OPEN.md meta row `2026-12-21-ui-close-unseen-in-browser`. The check itself is carried by cleanup row `2026-12-21-node-reduction-close-awaits-staging`. |
| **F8. The Tester found a design hole:** the relationship record with no JSON document, where Decision 3's `noDocument` could never take effect. Amendment 1 point 1 fixed it at the Test Design gate. Ports: yes. | Test plan, "Notes for the Implementer", point 2; ADR Amendment 1 | Declined as a lesson: this is the harness working as designed. The Tester's independent oracle found the hole before any code, and the gate ratified the fix. |
| **F9. `docs/STACK.md`'s built count was left behind again.** The branch builds 90 operations (graph 72) and its catalog plans 109, while the line still reads 89, 71 and 108. Neither the ADR's notes, the Implementer, nor the review named it. Book `tapestry-explorer-nodes-validation`'s implementation updated it the same day (`efb868a79`). Found at this close. Ports: yes. | § 4; `docs/STACK.md:32`; `ls src/operations/catalog/graph/` | OPEN.md row `2026-12-13-stack-md-built-count-unchecked`, with a "Recurred 2026-12-20" note. The fix at the merge is in the cleanup row. |
| **F10. The owner's placeholder tab stayed uncommitted** through the story, ADR and test commits, though this project sets "Clean working tree before starting a feature: yes". It landed split across the test and implementation commits (§ 4, Undocumented work). Ports: the setting binds both flows; nothing to port, since it is declined. | Story, Branch line ("It already holds the placeholder tab, uncommitted"); `git show 4efb83fc6`, `git show 54718c9ef` | Declined: it happened once. The owner asked for the tab before the epic opened, its provenance is recorded in three places, and each phase commit named its own paths. A placeholder commit before the story's first phase commit would have kept each phase's diff to its phase. Revisit if it recurs. |
