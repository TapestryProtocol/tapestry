# Review: Story 5 — The suites take the number of graph operations from the catalog's rows, so two branches that each add one can't merge into a wrong count

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-09
**Diff:** `git diff 3992ff5b2...HEAD` (HEAD `1e56c6b91`). The base is staging after PR #291. Four commits: story `e6385a7da`, ADR `a7e292ad1`, failing tests `cd52e38e5`, implementation `1e56c6b91`.

## Quality gates (run by reviewer, not trusted)

This machine never runs the full `npm test`, because its local container is a live instance. Every run went through a wrapper that does four things:
- puts stub `curl` and `docker` first on `PATH`;
- points `BRAINSTORM_CONF_PATH` at a conf whose Neo4j is a closed port;
- uses dead endpoints;
- unsets `TAPESTRY_CONTAINER`.

Not one run's output has a `safebin:` line, so nothing reached for curl or docker.

- [x] **The scoped gate, through the repo's engine (`runGate`), list derived from the final diff:**
  - CI's operations entries: `operations.test.js` (expanded), `external-cli`, `openapi-coverage`, `admin-action-sweep`, `schema-save-finds-the-right-header`;
  - `gate-result-record`, since test files change;
  - `harness-lint`, since a story, an ADR, an epic and ledger rows change;
  - `session-start`, which reads the real `ledger/`;
  - `harness-stats`, which reads the real stories and epics.

  `npm run gate:status -- --label rv-ste5` (record path omitted):
  `20261210T014425Z-21702-09ca [rv-ste5] started 2026-12-10T01:44:25.415Z on 1e56c6b9 — FAIL, exit 1, 2356 passed, 2 failed, 22 skipped, 154/154 suites; failed: operations/graph/describe-node`

  **The two failures are this machine's, not the branch's.** They are DN18 and DN13, both on `assert(!fs.existsSync(<home>/.tapestry/lmdb))` (`test/operations/graph/describe-node.test.js:443`, `:529`). That folder has existed on this machine since 2026-03-23. Run alone with `HOME` set to an empty folder, `describe-node` passed 18 of 18 and created nothing there. The real store's `data.mdb` kept its March modification time after the gate. The diff touches nothing that suite runs. Phase 4 filed this as ledger row `2026-12-09-describe-node-home-lmdb-absence-check`.

  Every other suite passed. That includes:
  - the guard, `operations/catalog-counts`, 8 of 8;
  - the six suites under repair: `check-brain` 66, `adopt` 68, `list-misfits` 25, `enumerate` 31, `mark-field` 17, `declare-shared` 14, all with 0 failed;
  - `operations` 49, `external-cli` 53, `openapi-coverage` 13, `admin-action-sweep` 9;
  - `schema-save-finds-the-right-header` 26, with 2 skipped;
  - `gate-result-record` 34, `harness-lint` 85, `session-start` 32, `harness-stats` 12.
- [x] **The two ledger-reading suites the Implementer's gate also ran:** `20261210T015013Z-37492-fa9d [rv-ste5-ledger] started 2026-12-10T01:50:13.072Z on 1e56c6b9 — PASS, exit 0, 48 passed, 0 failed, 0 skipped, 2/2 suites` (`ledger-row-ids`, `deploy-safety-sees-installs`).
- [x] **`bash scripts/harness-lint.sh`** at `1e56c6b91`: `harness-lint: clean (0 violations)`.
- [x] **The guard alone:** `node test/operations/catalog-counts.test.js`, 8 passed, 0 failed.
- [ ] **The whole registry** is not run here. CI's stack-free job runs it on the pull request.
- [x] _Playwright: not applicable._
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._

### AC3's broken copies of the real suites, rerun by the reviewer

I used the Implementer's `mutate.js` and `run-one.js`, kept in the main checkout's gitignored `tmp/ste5-records/`. Each run breaks the working tree's catalog, runs one test of the real suite, and writes the original bytes back. I chose cases the Implementer's log did not have, plus two that it did:

| Case | Result |
|---|---|
| DS14, merge (two writes, total and Graph writes each raised by one) | FAIL: `"At a glance" says 72 operations, and sections 1 to 8 have 73 rows; "At a glance" says Graph writes (31), and §2 has 32 rows` |
| LM23, the same merge, in a group it doesn't guard | FAIL with the same two sentences: each suite catches a miscount anywhere in the catalog |
| CB15, `check` dropped from the Rules bullet | FAIL: `"At a glance"'s Rules doesn't list check, which §4 has rows for` |
| EN29, `unenumerate` dropped from "At a glance" | FAIL: `"At a glance"'s Graph writes doesn't list unenumerate, which §2 has rows for` |
| MF15, `map-fields`'s row removed | FAIL: `"At a glance" says 71 operations, and sections 1 to 8 have 70 rows; … §2 Graph writes has no row for map-fields` |

After the five runs, the catalog's sha256 matched the one taken before them, and `git status --short` was empty.

The Implementer's record (`mutations-impl.log`) has all six suites, each with its row removed and with its name dropped, and AD40 merged. I compared it against my reruns, and they agree.

## Spec adherence
- [x] **AC1, no literal counts.** I ran CC4's three patterns over every `.js` under `test/` with no file filter. At `1e56c6b91` the only hit is the guard's own sample line (`catalog-counts.test.js:171`). At `cd52e38e5` they hit 13 lines in the six suites, exactly the 13 the test plan's Verification lists.
  - A wider grep for `<n> operations` and `At a glance (` under `test/` finds nothing else either.
  - The titles no longer state numbers, and the header comments have lost their history totals. I grepped the six for `62|65|66|67|68` beside `→`, `since` and `until`, and found none. That settles the test plan's one unchecked edge case.
- [x] **AC2, the stated counts match the rows.** CC1 checks the repo's catalog and CC8 checks what the parser can't read. Each mismatch sentence gives both numbers, or names the missing or extra operation. I recomputed the counts from the parser and checked them by hand against the headings:
  - at the base, 68 rows, split 11, 30, 6, 4, 4, 4, 3 and 6;
  - at HEAD, 71 rows, with §8 at 9;
  - `countProblems` empty at both.
- [x] **AC3, the merge is caught.** CC5 and CC6 test it in memory, and the real suites fail too (table above). CC7 shows that, for every guarded operation, `countedProblems` catches both the row removed and the name dropped.
- [x] **AC4, every registered operation has a row.** CC2 uses the real loader, and CC3 shows the check goes by group. The loader registers 51 operations.
  - Before Phase 4, 48 had a row and the three backup-file operations had none.
  - At HEAD, all 51 have rows.
  - Twenty rows are planned, and they still count: `orient`, `class-thread-path`, `copy-node`, `merge-nodes`, the six of Raw, three imports, three exports, the three of Cache and `wipe`. This matches the story's list.
  - Nothing compares how many are registered with the stated total.
- [x] **AC5, each suite keeps its purpose.**
  - Each of the six calls `countedProblems` with its own label and operations.
  - DS14 keeps its "concepts" sub-line check, and EN29 and MF15 their "properties and schema" ones.
  - CB15 passes all four rules names, so it still requires check-brain in the Rules bullet.
- [x] No criterion is silently dropped.
- [x] **No behaviour added that isn't in the story.** Phase 4 added the three §8 rows (the story's Open question 1, option (a)) and two ledger rows. The backup and restore row records the debt named in ADR Consequences. The describe-node row follows the write discipline for a harness defect found in the gate.

> **Test-deliverable story, the carve-out (`templates/adr.md`).**
> - Phase 4's `test/` diff covers only the six suites under repair.
> - `git log 3992ff5b2..HEAD -- test/helpers/operationsCatalog.js test/operations/catalog-counts.test.js` lists only `cd52e38e5`, the Phase 3 commit. Phase 4 touched neither file.

## ADR adherence
- [x] **The files match the Implementation notes:**
  - Phase 3 wrote the parser and the guard.
  - Phase 4 wrote the six suites, each requiring `../../helpers/operationsCatalog`, and the catalog's three rows and two counts.
  - The guard is under `test/operations/`, so it needs no `test/registry.js` line, and the gate expanded it as `operations/catalog-counts`.
- [x] **The catalog's rows (Decision 9)** follow each declaration, checked against `src/operations/catalog/lifecycle/{list-backups,download-backup,upload-backup}.js`:
  - `list-backups`: `limit` 1 to 500, 100 by default, and `before` → `{ backups, next }`;
  - `download-backup`: `backup` → a tar;
  - `upload-backup`: a tar body;
  - the routes: GET for the two reads and POST for the write, per `src/operations/http.js`;
  - the owner and admins as callers.

  Their wording says more than Decision 9's table, and every added detail is in the declarations. "At a glance" reads `(71 operations)` and `**Lifecycle (9):** backup, restore, list-backups, download-backup, upload-backup, seed-firmware, migrate, wipe, status.`, its trailing sentence unchanged.
- [x] **Decision 7's three Phase-3 changes** are recorded in the test plan and were approved at the Test Design gate. I judged each:
  - **The file filter.** CC4 scans only the files that name the catalog or the helper: 34 files at HEAD. That is sound, since a pin has to read the catalog. The plan's example of the false positive it avoids doesn't exist (Non-blocking 6).
  - **The third pattern.** It only widens the scan, but it can also flag innocent prose (Non-blocking 2).
  - **`unlistedOperations`.** Decision 6 made pure, and CC2 still passes it the real loader's operations.
- [x] **The ADR's Context claims hold at `3992ff5b2`:**
  - "At a glance" is at `:41`, and the sections run from `:57` to `:206`;
  - `delete-node` is a row in §2 and §3, and `nostr`, `file`, `check` and `status` are each rows in two groups;
  - 51 operations are loaded.

  So does Consequences' claim about the Explorer branch, checked on the local `feat/tapestry-explorer-first-version`:
  - LC20 pins `At a glance \(68 operations\)` in a file that names the catalog, so CC4 will flag it;
  - that catalog has 68 rows (12 reads, 29 writes; it predates `adopt`), so after this story the merged right total is 72.
- [x] No new dependencies.

## Concept-graph integrity
- [x] No concept handles are touched.
- [x] **Firmware reinstall:** not needed. No concept definition changes (ADR Consequences).
- [x] **Orienting via `/summaries`:** not applicable. The change is tests and a docs table.

## Things tests can't catch
- [x] **No secrets.** I checked the ledger rows, the test plan and the review evidence for host or key material.
- [x] **No debug logging, and no commented-out code.**
- [x] **Edge cases where they matter.** I probed the parser with changed copies in memory:
  - a table with backticked first cells inside a section is caught (the counts no longer match);
  - a row in a code fence is caught;
  - a wrapped bullet whose line ends with a comma is caught (an empty name is reported).

  Two blind spots remain (Non-blocking 3 and 4).
- [x] **Concurrency.** The parser is pure and the guard only reads files. The catalog mutations write the working tree, so they must never run beside a gate. Mine ran after the gate finished.
- [x] **Security.** No input boundary. The test change is read-only.

## House rules check
- [x] **Concept Graph API authority:** not applicable.
- [x] **No new tooling.** No lint, typecheck or build tooling is added, and the helper is plain CommonJS.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] Not applicable. No PRD and no UI.

## Findings

### Blocking
None.

### Non-blocking
1. **`test/operations/catalog-counts.test.js:164-168`: CC4 misses some ways of stating a count.** My probe of the three patterns found these unflagged:
   - a number compared with the helper's own output: `OC.atAGlance(c).total === 71`, `.stated === 30`, `catalogRows(c).rows.length === 71`;
   - a string built for `new RegExp`, such as `'Graph writes \\(30\\)'`;
   - a case-insensitive regex;
   - `30 Graph writes` with a capital G.

   These can't bring the merge lie back, because CC1 still fails a merged miscount on the real catalog. They do let AC1's "no literal" regress unseen, and the first of them is the pin this story's helper makes most natural.

   Optional: add a pattern for a literal compared with `total`, `stated` or `rows.length`, and let pattern 1 accept up to two backslashes before the bracket. That is a Phase 3 file, so the edit is a later story's.
2. **`test/operations/catalog-counts.test.js:167`: pattern 3 can flag innocent prose.** It matches any `<n> operations` in the 34 files that read the catalog, such as "the loader registers 51 operations" or "50 operations per page". Nothing matches it today.

   Optional: tie it to the catalog's own phrasing.
3. **`test/helpers/operationsCatalog.js:83-84`: some rows are neither counted nor reported.** A row whose first cell isn't exactly `` | `name` | `` is skipped silently. Examples are two spaces after the pipe (which renders the same in Markdown), no space before the second pipe, or an unquoted name. Only a planned operation's row can slip this way, since CC2 catches a registered one with no row.

   Optional: report any `|` line in §1 to §8 that isn't a header, a separator or a recognised row.
4. **`test/helpers/operationsCatalog.js:119-139`: some lines in "At a glance" are skipped silently.** A non-blank line that is neither a bullet nor a sub-bullet is ignored, such as a wrapped bullet's continuation line without a trailing comma. Decision 3's promise covers only list items.

   Optional: report any such line.
5. **ADR 0003:177 against the helper: two undocumented differences.**
   - The ADR gives `catalogRows(text) → [{ section, group, label, name }]`, but the helper returns `{ rows, sections, problems }`.
   - The helper also exports `CATALOG`.

   The test plan (`:52`) records `unlistedOperations` as the one addition, but not these two.

   Optional: one line in the plan.
6. **Test plan `:47` cites an example that doesn't exist.** It justifies the file filter by "a UI test's 'Cache (3)'". `git grep` finds no such text under `test/` or `ui/`. The filter stands on its own reason, so only the example needs rewording.
7. **Some recorded row-removed runs stop at an earlier assertion** (`tmp/ste5-records/mutations-impl.log`). For EN29, LM23, CB15 (check-brain) and AD40, the run fails on an older row assertion before it reaches the new `countedProblems` assertion. AC3 still holds, because:
   - the name-dropped runs reach the new assertion;
   - CC7 holds `countedProblems` to a row-removed copy for every guarded operation;
   - my DS14 and LM23 merge runs reach it too.

   Recorded only.
8. **`test/helpers/operationsCatalog.js:165`, `:185`: a repeated sentence.** When an operation is dropped from "At a glance", `countedProblems` repeats what `countProblems` already said. CB15's message reads `"At a glance"'s Rules doesn't list check, which §4 has rows for; "At a glance"'s Rules doesn't list check`. Cosmetic.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*
1. Nothing new. The one defect the gate hit is DN13 and DN18's absence check of the home folder's LMDB, which fails on any machine that already has the folder. Phase 4 already filed it as `ledger/2026-12-09-describe-node-home-lmdb-absence-check.md`. I checked every claim in that row:
   - the lines, `:443` (DN18) and `:529` (DN13);
   - that no other suite asserts it;
   - that reviews 67 and 69 record the folder as absent;
   - the gate's numbers, 2,392 passed and 2 failed, in the Implementer's run record;
   - the empty-`HOME` pass, 18 of 18.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place, in the review commit.
- [x] Completion detection performed. The result is reported in the chat, not in this file.

## Round 2 — 2026-12-09 (HEAD `58a6ef3d3`)

**Diff:** `git diff dffbeb76b...HEAD`, three commits on top of the round-1 review:
- `931c910e3`, ADR 0003 Amendment 1;
- `24f8e5dee`, the failing tests CC9 to CC12 and the test plan's changes;
- `58a6ef3d3`, the fixes.

They change four files: the ADR, the test plan, `test/helpers/operationsCatalog.js` and `test/operations/catalog-counts.test.js`. `git diff --stat dffbeb76b HEAD` shows that no suite of the six changed, and neither did the catalog. Under the carve-out the parser and the guard are Phase 3's files, so the Tester wrote both the tests and the fixes.

### Gates (run by the reviewer, through the same wrapper; no `safebin:` line in any output)

- [x] **The scoped gate, from the final diff:** the round-1 list, plus `ledger-row-ids` and `deploy-safety-sees-installs`. `npm run gate:status -- --label rv2-ste5` (record path omitted):
  `20261210T021108Z-91006-72a3 [rv2-ste5] started 2026-12-10T02:11:08.690Z on 58a6ef3d — FAIL, exit 1, 2408 passed, 2 failed, 22 skipped, 156/156 suites; failed: operations/graph/describe-node`

  The two failures are round 1's again, DN18 and DN13 on the home folder's LMDB (ledger row `2026-12-09-describe-node-home-lmdb-absence-check`). Run alone with `HOME` set to an empty folder, `describe-node` passed 18 of 18 and created nothing there. The real store's `data.mdb` kept its March modification time.

  Every other suite passed, including:
  - the guard, `operations/catalog-counts`, 12 of 12;
  - the six suites under repair: `check-brain` 66, `adopt` 68, `list-misfits` 25, `enumerate` 31, `mark-field` 17, `declare-shared` 14;
  - `operations` 49, `external-cli` 53, `openapi-coverage` 13, `admin-action-sweep` 9;
  - `schema-save-finds-the-right-header` 26, with 2 skipped;
  - `gate-result-record` 34, `harness-lint` 85, `session-start` 32, `harness-stats` 12, `ledger-row-ids` 6, `deploy-safety-sees-installs` 42.
- [x] **The guard alone at HEAD:** 12 passed, 0 failed.
- [x] **Fail-first, reproduced.** I extracted `24f8e5dee`'s tree into the scratchpad with `git archive`, linked the worktree's `node_modules`, and ran that tree's guard. CC1 to CC8 passed and CC9 to CC12 failed, 8 and 4.
  - CC9's two samples for a lowercase label and for `"At a glance"` before a double-backslashed bracket came in with the fix commit, not the failing-tests commit. The commit message says why: two scratch edits went uncaught without them.
  - Those two samples now hold their features. Taking either feature out fails CC9 (the scratch edits below).
- [x] **The eight scratch edits, rerun.** I ran all eight, not only two, with the coordinator's `round2-guards.js` (in the main checkout's gitignored `tmp/ste5-records/`). Each takes one fix back out of the parser or the guard, runs the guard, and restores the file.
  - All eight fail the expected test: CC10 twice, CC11 once, CC12 once, CC9 four times.
  - Afterwards the sha256 of the parser, the guard and the catalog each matched the value taken before the run.
- [x] **Broken copies of the real suites:**
  - AD40 with `adopt` dropped from "At a glance": FAIL, with one sentence, `"At a glance"'s Graph writes doesn't list adopt, which §2 has rows for`. Round 1 gave that fault twice.
  - MF15 with `unmark-field`'s row removed: FAIL, the counts with both numbers, then `"At a glance"'s Graph writes lists unmark-field, which §2 has no row for; §2 Graph writes has no row for unmark-field`.
  - EN29 merged, two writes with the total and Graph writes each raised by one: FAIL, `"At a glance" says 72 operations, and sections 1 to 8 have 73 rows; "At a glance" says Graph writes (31), and §2 has 32 rows`.

  The catalog was intact after each run.
- [x] **The coordinator's records:**
  - Its gate record exists and reads as reported: `20261210T020326Z-4681-9a1a [ste5-round2] started 2026-12-10T02:03:26.732Z on 58a6ef3d — FAIL, exit 1, 2396 passed, 2 failed, 22 skipped, 155/155 suites; failed: operations/graph/describe-node`.
  - Its round-2 broken-copy record has the same 21 runs as round 1: 6 unbroken and 15 broken, with the same exit codes.
- [x] **`bash scripts/harness-lint.sh`:** clean (0 violations) at `58a6ef3d3`, before this section was added, and again with it added.

### Round-1 findings, re-checked

| # | Fix | Evidence | Holds? |
|---|---|---|---|
| 1 | Amendment 1.1: five pattern kinds, case-insensitive, allowing a `new RegExp` string's double backslash, plus a parser-only pattern | CC9, and my probes of the guard's own pattern source. Every probe from round 1 is now caught: the total, a stated count, `rows.length`, a `new RegExp` string, `/…/i` and a capitalised label | Yes, with a new gap (R2-1) |
| 2 | Bare `<n> operations` dropped | "registers 51 operations" and "50 operations per page" are left alone | Yes, but pattern 5 brings its own false positives (R2-2) |
| 3 | A row counts however its first cell is spaced, and any other `|` line in §1 to §8 is reported | CC10. My probes: a tab after the pipe counts, and a second table's header is reported | Yes; one narrower edge remains (R2-4) |
| 4 | Every non-blank line in "At a glance" is a bullet or is reported | CC11. My probes: a note line and an HTML comment are reported | Yes |
| 5 | The plan and Amendment 1.5 record `{ rows, sections, problems }` and the `CATALOG` export | Read | Yes in the plan and the ADR. The helper's own header still gives the old shape (R2-5) |
| 6 | The invented "Cache (3)" example is gone | Read. The new sentence is accurate | Yes |
| 7 | Recorded, no change | Amendment 1.7 | Yes |
| 8 | `countedProblems` adds "doesn't list" only when there is no row | CC12, and AD40's real message | Yes |

### Amendment 1 against the code

- **1.1, the patterns.** The amendment counts five pattern kinds, and the code has six regexes, since pattern 5 is two, one for each way round (`catalog-counts.test.js:171-181`). Every kind matches what the amendment describes, with one exception: pattern 5's two regexes have no `i` flag (R2-6). The amendment's claim that the five match nothing in the 32 files the scan reads holds: I ran the guard's own `statesACount` over all 623 `.js` files under `test/` and got 0 hits in the 32.
- **1.2 and 1.3.** Implemented as written (`operationsCatalog.js:87-95`, `:150`). In the real catalog every `|` line in §1 to §8 is one of 12 headers, 12 separators or 71 rows, and "At a glance" holds only bullets and sub-bullets. So nothing in it is wrongly reported, and CC1 passes.
- **1.4.** Implemented as written (`operationsCatalog.js:197-199`). When a bullet is missing, `countProblems` already reports "has N rows and no bullet".
- **1.5, 1.6, 1.7.** As written.
- **Ratification.** Amendment 1 is for the owner to ratify at the next gate, and this review doesn't stand in for that.

### Correction to round 1

Round 1 said "34 files" twice: in ADR adherence, the file filter, and in Non-blocking 2. 34 is the number of `.js` files under `test/` that name the catalog or the helper. CC4 leaves out the guard and the parser, so it reads 32, which is the figure the amendment gives.

### Findings

#### Blocking
None.

As in round 1, a gap in CC4 can't bring back the wrong merge: CC1 still fails a merged miscount on the real catalog, and so does every suite that calls `countedProblems`. These findings are about keeping AC1 and the guard's noise in check.

#### Non-blocking
1. **R2-1, `test/operations/catalog-counts.test.js:171-176`: the heading's own form, with no label in front, is no longer caught.** Examples are `catalog.includes('(71 operations)')`, `/\(71 operations\)/` and `new RegExp("\\(71 operations\\)")`.
   - Round 1's third pattern caught these, and dropping the bare `<n> operations` lost them.
   - A bracket-anchored pattern, `/\\{0,2}\(\s*\d+\s+operations\b/i`, catches all three. It leaves CC9's prose alone, and it has 0 hits across `test/` (I checked).
   - Pattern 5 also misses Node's `assert.strictEqual(x.total, 71)` and `assert.equal(G.total, 71)`, and a comparison whose call holds `, ` before `.rows.length`.
2. **R2-2, `test/operations/catalog-counts.test.js:177-181`: pattern 5 flags common code in any file that requires the parser.** That now includes all six suites. It matches `.total`, `rows.length` or `names.length` compared with any digit, so `assert(rows.length === 0, …)` would turn CC4 red with "no test states a count".
   - The idiom is on 84 lines under `test/`, 7 of them in `test/operations/`. One is `test/operations/graph/unmark-field.test.js:242`, the sibling of `mark-field.test.js`.
   - The six suites use none of these names today, so nothing is red now.
   - CC9's prose list tests `answer.total === 3` only with `parser: false`, and the plan's coverage row (`:28`) says that case is left alone without the qualifier.
   - Optional: keep pattern 5 to the parser's own names (`.stated`, `bullets.length`), or require a parser call (`atAGlance`, `catalogRows`, `countProblems`) on the same line. Add a `parser: true` prose sample.
3. **R2-3, `test/operations/catalog-counts.test.js:267-289`: CC9 doesn't hold four features the amendment promises.** I took each one out of a copy of the guard's pattern source, and CC9's samples all still passed:
   - pattern 2's case-insensitivity;
   - pattern 3's case-insensitivity;
   - pattern 5's `!==` and `==`;
   - pattern 5's `names.length` and `bullets.length`.

   Pattern 1's double backslash, pattern 4's case-insensitivity and `.stated` are held.

   Optional: one sample for each of the four.
4. **R2-4, `test/helpers/operationsCatalog.js:88`: two kinds of row are still skipped silently.** A row without its leading pipe, or indented by a space, is skipped (`if (!line.startsWith('|')) continue;`). GFM accepts a table row without its outer pipes, so such a row renders and isn't counted.
   - It's narrower than finding 3, and Amendment 1.2 scopes "table line" to lines that start with `|`.
   - Optional: report any line in §1 to §8 that holds a `|` and a backticked name but doesn't start with `|`.
5. **R2-5, `test/helpers/operationsCatalog.js:14`, `:17`: the helper's header is out of date.** It still gives `catalogRows(text) → { rows: […], problems }`, without `sections`. Its `countedProblems` line says "each of ops with no row or not listed", from before Amendment 1.4. The function comment at `:187` is current. Docs only.
6. **R2-6, ADR 0003:210 and test plan :61: the docs overstate the case rule.** They say every pattern is case-insensitive, but pattern 5's two regexes (`catalog-counts.test.js:179-180`) have no `i` flag. The code is right, since the parser's field names are lowercase JavaScript; the sentence should say patterns 1 to 4.

#### Harness friction
1. None new.

### Verdict
**PASS**

Every round-1 finding is fixed or recorded as its amendment item says, the fail-first is reproduced, and each fix is held by a test that fails when the fix is taken out. The new findings are non-blocking.

### On PASS
- [x] The story is already `Done` (`dffbeb76b`), so this round doesn't change it.
- [x] Completion detection performed. The result is reported in the chat.

## Round 3 — 2026-12-09 (HEAD `55c6717ac`)

**Diff:** `git diff e1d5f5d8e...HEAD`, three commits on top of the round-2 review:
- `780e0bcda`, ADR 0003 Amendment 2, and the line recording that the owner ratified Amendment 1;
- `f2deb6909`, the failing tests CC13 and CC14. In the same commit, CC4's scan moved into `pinsIn(text)` with unchanged behaviour, CC9 began judging each sample inside a parser-using file (`PREAMBLE`), and the test plan gained its rows;
- `55c6717ac`, the fixes, two more CC14 samples, and a correction to one sentence of Amendment 2.2.

They change four files: the ADR, the test plan, the parser and the guard. `git diff --stat e1d5f5d8e HEAD` shows that no suite of the six changed, and neither did the catalog. Amendment 2 waits for the owner's ratification at the next gate.

### Gates (run by the reviewer, through the same wrapper; no `safebin:` line in any output)

- [x] **The scoped gate, from the final diff:** the same eleven entries as round 2. `npm run gate:status -- --label rv3-ste5` (record path omitted):
  `20261210T023143Z-89792-ca48 [rv3-ste5] started 2026-12-10T02:31:43.655Z on 55c6717a — FAIL, exit 1, 2410 passed, 2 failed, 22 skipped, 156/156 suites; failed: operations/graph/describe-node`

  The two failures are DN18 and DN13 on the home folder's LMDB, as in rounds 1 and 2. Run alone with `HOME` set to an empty folder, `describe-node` passed 18 of 18 and created nothing there, and the real store's `data.mdb` kept its March modification time.

  Every other suite passed, including:
  - the guard, `operations/catalog-counts`, 14 of 14;
  - the six suites under repair: `check-brain` 66, `adopt` 68, `list-misfits` 25, `enumerate` 31, `mark-field` 17, `declare-shared` 14;
  - `operations` 49, `external-cli` 53, `openapi-coverage` 13, `admin-action-sweep` 9;
  - `schema-save-finds-the-right-header` 26, with 2 skipped;
  - `gate-result-record` 34, `harness-lint` 85, `session-start` 32, `harness-stats` 12, `ledger-row-ids` 6, `deploy-safety-sees-installs` 42.
- [x] **The guard alone at HEAD:** 14 passed, 0 failed.
- [x] **Fail-first, reproduced.** I ran the guard of `f2deb6909`'s tree, extracted into the scratchpad. CC1 to CC12 passed, and CC13 and CC14 failed.
- [x] **The 21 scratch edits, rerun.** I ran all 21 with the coordinator's `round3-guards.js` and `round3-cases.json`, kept in the main checkout's gitignored `tmp/ste5-records/`.
  - Each edit failed its expected test: CC13 twelve times, CC14 six, CC9 twice, CC10 once.
  - Afterwards the sha256 of the parser, the guard and the catalog each matched the value taken before the run.
  - Two of round 2's cases no longer find their anchors (`round2-guards-at-round3.log`). Two of the 21 replace them: "row spacing strict" and "no parser pins".
- [x] **Broken copies of the real suites:**
  - DS14 with `wire-to-shared`'s row removed: FAIL, with the counts and `§2 Graph writes has no row for wire-to-shared`.
  - LM23 with `list-misfits` dropped from "At a glance": FAIL, with one sentence, `"At a glance"'s Graph reads doesn't list list-misfits, which §1 has rows for`.

  The catalog was intact after each run. The coordinator's round-3 record has the same 21 runs and exit codes as round 2's.
- [x] **The coordinator's gate record** exists and reads as reported: `20261210T022506Z-12174-d3e0 [ste5-round3] started 2026-12-10T02:25:06.546Z on 55c6717a — FAIL, exit 1, 2398 passed, 2 failed, 22 skipped, 155/155 suites; failed: operations/graph/describe-node`.
- [x] **`bash scripts/harness-lint.sh`:** clean (0 violations) before this section was added, and again with it added.

### Round-2 findings, re-checked

| # | Fix (Amendment 2) | Evidence | Holds? |
|---|---|---|---|
| R2-1 | 2.1 adds a sixth pattern for `(<n> operations)`. 2.2 adds the assert-call forms and a destructured `total` | CC13's samples, and the scratch edits "no heading pattern", "without backslashes", "no assert-call pins", "no number-first assert call" and "no bare total" | Yes |
| R2-2 | 2.2: a parser pin counts only on a line tied to the parser's results | CC13's prose cases pass in a parser-using file: `answer.total === 3`, `assert.strictEqual(res.body.total, 3)`, `rows.length === 0`, `R.problems.length`, `counted.length`. The "pins not tied to the parser" scratch edit fails CC13 | Yes, with residual misses and false positives of its own (R3-2, R3-3) |
| R2-3 | 2.3: each promised feature gets a sample only it catches | The scratch edits for pattern 2's and pattern 3's case, `!==`, `==`, `names.length`, `bullets.length`, both assert forms and the bare `total` each fail CC13 | Yes |
| R2-4 | 2.4: tables are read as GFM reads them | CC14. My probes: a row indented four spaces inside a table is reported, and a pipe line with no name outside a table is reported | Yes; a mismatch with 2.4's own text remains (R3-1) |
| R2-5 | 2.5: the parser's header comment is current | `operationsCatalog.js:14-22` gives `{ rows, sections, problems }` and Amendment 1.4's rule | Yes |
| R2-6 | 2.6: the case sentence is corrected | Test plan `:63` and Amendment 2.2's "Case" bullet. The code matches: patterns 1 to 4 and 6 are case-insensitive, and the parser pins are case-sensitive | Yes |

### Amendment 2 against the code

- **2.1.** `catalog-counts.test.js:178` implements it. The pattern needs the closing bracket, so "(50 operations per page)" is left alone (a CC13 prose sample).
- **2.2.** `:183-219`.
  - What a pin compares, and the operators and assert calls, are as written.
  - The tie follows declarations from `atAGlance(` or `catalogRows(`, destructuring included, and from names already bound, until nothing new binds.
  - "Sentences are no count" holds: nothing binds from `countProblems(` or `countedProblems(`, and `problems.length` isn't a count.
- **2.3.** As written.
- **2.4.** `operationsCatalog.js:80-121`. These hold:
  - the delimiter needs a pipe, so `---` under a paragraph isn't one (a CC14 sample);
  - a row may be indented up to three spaces and needs no leading pipe inside a table;
  - the header's first cell must be `Operation`;
  - a block start or a blank line ends a table;
  - a four-space-indented pipe line outside a table is left alone.

  Two things in 2.4's text don't hold (R3-1).
- **2.5 and 2.6.** As written.
- **The real catalog** reads cleanly under the new rules. Its pipe lines in §1 to §8 are 12 headers, 12 delimiters and 71 rows, no line inside a table lacks a pipe, and `countProblems` is empty.
- **The 32 scanned files.** I loaded the guard's own `parserBound`, `statesACount` and `pinsIn` and ran them over all 32. They give 0 hits, and no file binds a name to the parser's results. No line holds a count comparison that would be a pin if it were tied, so there are no near-misses. Pattern 6 matches nothing in any of the 623 `.js` files under `test/`.

### Findings

#### Blocking
None.

As in rounds 1 and 2, nothing here can bring back the wrong merge. CC1 holds the real catalog's counts to its rows, and so does every suite that calls `countedProblems`.

#### Non-blocking
1. **R3-1, `test/helpers/operationsCatalog.js:105-106` against ADR 0003:252-256: two kinds of line outside a table are counted, not reported.** A pipe line with a backticked name is counted as a row in two places:
   - after the blank line that ends a table, where GFM renders it as a paragraph;
   - inside a fenced code block, where GFM renders it as code. A fence line ends a table, but nothing tracks the fence's contents.

   Amendment 2.4 says any line outside a table that starts with `|` is reported. The effect is an overcount, which the count check catches unless the counts were raised to match.

   2.4 also says a table runs "to the next blank line". The code ends one at the start of another block too (`:87`, `:102`), as its own comment at `:80-82` says.

   Ask (optional): report every pipe line outside a table and treat a fence's contents as outside any table, or say in 2.4 that such a line counts.
2. **R3-2, `test/operations/catalog-counts.test.js:183-219`: the tie rule still misses some pins.** Each of these, in a parser-using file, goes uncaught:
   - a per-section count by filter, `R.rows.filter((r) => r.section === 2).length === 30`;
   - a count kept under another name, `const n = G.total` or `const { total: n } = …`;
   - the second declarator in one `const`, as in `const G = …, R = OC.catalogRows(c)`;
   - a variable assigned rather than declared;
   - a loop variable on its own line, `for (const b of G.bullets) {` with `assert(b.stated === 11)` below it;
   - a parser call split across lines, or holding a comma inside an assert call.
3. **R3-3, the same lines: the tie rule can flag code that isn't a pin.** Binding is by name across the whole file, and the tie is per line. So:
   - a name bound in one test (`rows`, `total`, `g`) makes the same name a pin in any other test, such as a graph fake's `rows.length === 0`;
   - a line that names a bound variable and compares an unrelated `.total` is a pin;
   - a bound one-letter name inside a string ties its line.

   Pattern 6 also flags a bracketed count in prose, such as `// in batches (500 operations)`.

   None of this happens today: 0 hits, no bound names and no count comparisons in the 32 files, and no pattern-6 match anywhere in `test/`.

   **My recommendation on R3-2 and R3-3:** these are the limits of scanning source text line by line. Each round's fix has moved them rather than removed them. Round 1's third pattern flagged prose, round 2's pattern 5 flagged common code, and round 3's tie rule trades both for scope-blind names. CC4 guards hygiene, and CC1 does the real protecting. I'd stop changing CC4 here and change a pattern only when it misfires on a real line. Nothing is asked for either finding.

#### Harness friction
1. None new.

### Verdict
**PASS**

Every round-2 finding is fixed as Amendment 2 says, the fail-first is reproduced, and each fix and promised feature is held by a test that fails when it is taken out. The new findings are non-blocking.

### On PASS
- [x] The story is already `Done` (`dffbeb76b`), so this round doesn't change it.
- [x] Completion detection performed. The result is reported in the chat.

## Round 4 — 2026-12-09 (HEAD `10ef4e727`), a narrow check

**Diff:** `git diff 11cc63cd7...HEAD`, three commits:
- `211006984`, ADR 0003 Amendment 3, and the line recording that the owner ratified Amendment 2;
- `4bbe64e05`, CC15 failing, with the test plan's CC15 row and its "What CC4 can't see" section;
- `10ef4e727`, the parser's fix.

They change four files: the ADR, the test plan, the parser and the guard. No suite of the six changed, and neither did the catalog. CC4's scan code is unchanged. Amendment 3 waits for the owner's ratification at the next gate.

### What I ran (through the same wrapper; no `safebin:` line in any output)
- **Fail-first:** I extracted `4bbe64e05`'s tree into the scratchpad and ran its guard. CC15 failed and CC1 to CC14 passed.
- **The scratch edits:** I reran all 24 in the coordinator's `round4-guards.js` and `round4-cases.json`, and each was caught. That includes the three round-4 cases ("no fence tracking", "a row outside a table counts", "fenced pipe lines not reported"), each of which fails CC15. Afterwards the sha256 of the parser, the guard and the catalog each matched the value taken before the run.
- **The guard and the six suites, each alone at HEAD:**
  - the guard, 15 of 15;
  - `declare-shared` 14, `enumerate` 31, `mark-field` 17, `list-misfits` 25, `check-brain` 66, `adopt` 68, all with 0 failed.
- **One broken copy:** CB15 with `check`'s row removed. FAIL, with the counts and `§4 Rules has no row for check`. The catalog was intact afterwards.
- **The scoped gate:** the same eleven entries as rounds 2 and 3. `npm run gate:status -- --label rv4-ste5` (record path omitted):
  `20261210T024602Z-16331-b5aa [rv4-ste5] started 2026-12-10T02:46:02.370Z on 10ef4e72 — FAIL, exit 1, 2411 passed, 2 failed, 22 skipped, 156/156 suites; failed: operations/graph/describe-node`

  The only failures are DN18 and DN13, the home folder issue as before. Run alone with an empty `HOME`, `describe-node` passed 18 of 18 and created nothing. Every other suite passed, the guard 15 of 15 among them.
- **`bash scripts/harness-lint.sh`:** clean (0 violations) with this section added.

### Amendment 3 against the code
- **3.1.** `test/helpers/operationsCatalog.js:87-90`, `:107-118` implement it as written:
  - outside a table, a line that starts with `|` is reported with the amendment's sentence and never counted;
  - a fence line (```` ``` ```` or `~~~`, up to three spaces in) toggles the fence and ends a table;
  - a pipe line inside a fence is reported the same way;
  - a heading, a quote or a list item ends a table.

  Round 3's two probes are now reported and not counted: a row after the table's blank line, and a row in a fence. A list item right after a table, followed by a pipe line, and a fence indented four spaces (not a fence), are handled the same way.

  One observation, no ask: GFM closes a fence only with the same character, at least as long. The parser closes one at the next fence line of either kind, which is the rule the amendment states. So in a ```` ``` ```` fence holding a `~~~` line and then a table, the parser counts that table's rows where GFM shows code. The count check would still catch the extra row, and the catalog has no fence lines at all.
- **3.2 and the plan's limits section** (`…test-plan.md:66-84`) match R3-2 and R3-3, with one item missing (Non-blocking 1). The claim that none of them occurs in `test/` today still holds: I reran my round-3 check with the current scan code. It gives 0 hits, no bound names and no count comparisons in the 32 files, and no pattern-6 match in the 623.
- **The real catalog** still reads 71 rows, with nothing reported: `catalogRows` problems 0, `countProblems` empty, stated total 71.

### Findings

#### Blocking
None.

#### Non-blocking
1. **Test plan `:70-76` and ADR 0003:273: one of R3-2's misses isn't recorded.** The lists of what the scan can't see leave out a parser call holding a comma inside an assert call, such as `assert.strictEqual(OC.atAGlance(c, true).total, 71)`. Optional: add "or holding a comma inside an assert call" beside "a parser call split across lines".

#### Harness friction
1. None new.

### Verdict
**PASS**

Round 3's finding 1 is fixed as Amendment 3.1 says. Its fail-first and its three scratch edits reproduce, and the real catalog is unchanged in what it reads.

### Round 4 fix check — 2026-12-09 (HEAD `beaf5da27`)

`git show beaf5da27` changes two lines and no code. `git diff --stat fafea0deb HEAD` shows nothing else changed.
- **ADR 0003:273** now ends its list of what the scan can't follow with "a call split across lines or holding a comma inside an assert call".
- **Test plan `:76`** reads "a parser call split across lines, or holding a comma inside an assert call", with the example `assert.strictEqual(OC.atAGlance(c, true).total, 71)`.

Both match round 3's R3-2 wording. The example is the line my round-3 probe showed the scan missing. `bash scripts/harness-lint.sh`, run with the stubs first on `PATH`, is clean (0 violations) with this check added.

Round 4's Non-blocking 1 is fixed. **PASS**

## Merge with staging — 2026-12-09 (HEAD `f2e99e3c0`)

**Diff:** `git diff 280486d36..HEAD`, three commits:
- `5bc45e2b3`, the merge of staging `fabe9a7f7`, which is 36 commits past the base `3992ff5b2`;
- `e2a6c3f12`, ADR 0003 Amendment 4;
- `f2e99e3c0`, AA13 converted, plus the test plan's row for it (`…test-plan.md:26`).

The pull request's net diff against staging (`git diff --stat fabe9a7f7 HEAD`) is 17 files. All of them are this story's: the catalog, the ADR, the epic, the review, the story, the test plan, the two ledger rows, the parser, the guard, the six suites and `auto-adopt.test.js`.

### What I ran (through the same wrapper; no `safebin:` line in any output)
- **The merge resolution.**
  - `git show --cc 5bc45e2b3` has two hunks, both in the catalog: the heading (`docs/GRAPH_OPERATIONS_CATALOG.md:41`) and the Lifecycle bullet (`:55`).
  - I replayed the merge with `git merge-tree --write-tree 280486d36 fabe9a7f7`. It conflicts in exactly seven files, the catalog and the six suites. The committed merge differs from git's own result only in those seven.
  - Staging's changes to the six (`git diff 3992ff5b2 fabe9a7f7 -- <the six>`) are count lines only: each 68-to-70 assert, its history comment, and AD40's and EN29's titles. Staging added no test to them and changed nothing else in them. At HEAD the six are byte-identical to `280486d36`, so taking this branch's side lost nothing.
  - The catalog is the union of both sides. Against staging, HEAD differs only by this branch's three backup rows, the heading and the bullet. Against `280486d36`, it differs only by staging's two auto-adopt rows, its edit to the `status` row, the heading and the bullet.
  - §8 (`:206`) holds eleven rows (`:212-222`). The parser reads 73 rows and reports no problems, `countProblems` is empty, and the stated Lifecycle (11) and total (73) match the rows.
- **Anything else staging brought.**
  - I extracted the merge commit's tree into the scratchpad and ran the guard there. CC4 failed on exactly four lines, all in `test/operations/lifecycle/auto-adopt.test.js` (`:31`, `:271`, `:280`, `:283` at that commit). The other 14 tests passed, CC2 among them: both new registered operations have rows.
  - In that tree, AA13 failed on the merged catalog with `got "At a glance (73 operations)"`.
  - Staging's test changes hold no other count literal. The only other suite staging touched that reads the catalog is `seed-firmware.test.js`. Its SF31 checks the seed-firmware row's text and states no count, and staging changed only an unrelated message line in that file.
  - At HEAD the scan reads 33 files: the 32 from before, plus `auto-adopt.test.js`. I reran my round-3 check with the current scan code. It finds 0 hits, no bound names and no count comparisons in the 33, and no pattern-6 match in all 630 files under `test/`. So Amendment 3.2's "None of this happens in `test/` today" still holds.
- **AA13 keeps its other checks.**
  - the §8 rows naming ADR dlist-watchlist/0005 (`auto-adopt.test.js:275-278`);
  - the lifecycle group's line (`:282-284`);
  - OPERATIONS.md's section for the program (`:285-288`).

  The `Lifecycle (8)` check it drops also required both names in the bullet. `countedProblems` (`:280-281`) still covers that, since `countProblems` reports a row that the bullet doesn't list. The title and the header comment (`:31-32`) state no number.
- **Broken copies of AA13.** I ran `mutate.js` on a copy of HEAD's tree, so the worktree was never touched. The results:
  - `none` passes.
  - `row auto-adopt` fails, at the row check (`:277`).
  - `name auto-adopt` fails: "Lifecycle doesn't list auto-adopt".
  - `merge` fails: 74 stated against 75 rows, and Graph writes 31 against 32.
  - `row` and `name` for `auto-adopt-results` fail the same ways.

  AA13 was the only failure each time, and the copy's catalog was intact afterwards. `run-one.js` filters only `graphOpsSuite` suites, so `mutate.js` runs all of `auto-adopt.test.js`. AA1 to AA12 passed in every run.

  Three more broken catalogs, checked in memory, are each reported by `countedProblems`: `Lifecycle (10)`, a total of 72, and staging's own bullet taken whole ("take theirs"). The coordinator's `mutations-merge.log` has 25 runs, with no `safebin:` line.
- **The guard at HEAD:** 15 of 15.
- **The scoped gate.** It ran round 4's eleven entries plus staging's three registered auto-adopt suites (`auto-adopt-store`, `auto-adopt-engine`, `auto-adopt-wrapper`). `npm run gate:status -- --label ste5-merge-review` (record path omitted):
  `20261210T030425Z-29715-030b [ste5-merge-review] started 2026-12-10T03:04:25.326Z on f2e99e3c — FAIL, exit 1, 2543 passed, 2 failed, 22 skipped, 163/163 suites; failed: operations/graph/describe-node`

  The only failures are DN18 and DN13, the home folder issue as before. Run alone with an empty `HOME`, `describe-node` passed 18 of 18. Every other suite passed, the three auto-adopt suites included (20, 45 and 13).
- **`bash scripts/harness-lint.sh`:** clean (0 violations) with this section added.

### Amendment 4 against the code
Each claim holds:
- 4.1, both sides in the catalog, and the six on this branch's side;
- CC4 catching AA13;
- 4.2, AA13's own checks kept and one `countedProblems` call;
- 4.3, its broken copies.

One observation, no ask: the merge commit and the ADR commit fail CC4 and AA13 on their own, and `f2e99e3c0` fixes both. This follows the harness's per-phase commits.

### Findings

#### Blocking
None.

#### Non-blocking
1. **ADR 0003 doesn't record whether Amendment 3 was ratified.** The ADR has a line for Amendment 1's ratification (`:234`) and for Amendment 2's (`:263`), but none for Amendment 3 between `:279` and `:281`. Amendment 4 (`:281`) is marked for ratification at the next gate. If the owner ratified Amendment 3 at round 4's gate, its line is missing. If not, Amendments 3 and 4 both still wait. Either way, the ADR should say which before the pull request.

#### Harness friction
1. None new.

### Verdict
**PASS**

The merge kept both sides: the catalog holds all 73 rows and counts them correctly, and the six suites lost nothing. CC4 caught the one new literal pin. AA13 now takes its counts from the catalog, keeps its other checks, and fails on every broken copy.
