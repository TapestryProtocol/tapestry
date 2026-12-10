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
