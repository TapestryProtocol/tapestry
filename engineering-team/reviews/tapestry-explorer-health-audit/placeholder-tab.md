# Review: the Explorer's Health Audit tab, a placeholder

**Reviewer:** Claude (acting as Reviewer, fresh context)
**Date:** 2026-12-22 (UTC)
**Diff:** `git diff origin/staging...HEAD`, HEAD `c0d451f9f` on `origin/staging` `3a0772b46`, branch `feat/explorer-health-audit-tab`; the worktree was clean.
**Path:** a small change outside the per-story cycle (`workflows/0-intake.md` step 3), chosen by the owner, who was present. No story, ADR or test plan. The record is OPEN.md row `2026-12-22-health-audit-tab-holds-placeholder`. The owner accepted the placeholder wording and the names' likeness to "Node reduction" on a word's Advanced.

## What I ran

- **The full `npm test` gate was not run.** On this Mac it writes to the owner's own instance, so it is left to CI's `stack-free` job on the pull request.
- 92 suites in a scratch copy of `c0d451f9f`, one at a time, in a sandbox that blocks the local instance (a request to its port 7778 returned 000): the 89 `test/tapestry-explorer-*` suites, and the three under `test/operations/graph/` that name the changed modules (`list-nodes`, `check-elements`, `check-nodes`). 1,311 passed, 0 failed, 0 skipped.
- `vite build` of that commit, opened in Chromium with every API answer mocked: 20 addresses, a walk by keyboard, 1440, 760 and 400 px, Light and Dark. No page error.
- 14 mutants, each against seven suites (`picture`, `tapestry`, `trail`, `trail-lib`, `panels`, `panels-lib`, `lib`):

| Mutant | Result |
|---|---|
| Health Audit not current on its sub-tabs; a read added; HA8 and HA9 swapped; HA5 under the wrong check | PP1a fails on each |
| `healthAuditPath` drops `?graph=`; `pageOf` takes an unknown part | PP1b fails on each |
| sub-tab links drop `?graph=`; no not-found branch; no graph-failure branch; no trail step; no trail label; not listed in `isTablePage`; no redirect of an unknown sub-path; that redirect drops the query | **all pass** |

- `bash scripts/harness-lint.sh`: clean, 0 violations.

## What holds

- **The request.** The tab's name and place, the four sub-tabs' names and order, and a line on each are as asked. HA1 to HA10 and X172 are the same in the words file and `explorerWords.js`.
- **The merge.** `98b401d9a` lost nothing of staging's: against `3a0772b46`, `explorerAddress.js` only gains the Health Audit lines, beside `picture=headers` and the sets addresses. Staging had not moved when I checked.
- **Addresses.** Unknown sub-paths and `/overview` open Overview with the query kept. A tapestry's key stays through every tab. A missing tapestry and an unreachable graph show the shared cards. The trail reads "Whole graph › Health Audit". Search, "Copy link" and the graph picker need no change.
- **Look and access.** The two tab rows have separate names, focus shows on each tab, and Enter opens one. The sub-tabs fit one row at 760 px. Colors come from tokens; tab links measure 5.67:1 in Light and 6.27:1 in Dark.
- **Reads.** The sub-tabs send none. The frame sends its usual `GET /api/firmware-safety` on each move, as on every Explorer page.
- **The record.** Its claims match the code, BIBLE §9, rows 219 and 230 (both open) and story node-reduction #1. I took who wrote which words from the brief.
- No secrets, debug code, server change, new tooling or concept-definition change.

## Findings

### Blocking
None.

### Non-blocking
1. **`test/tapestry-explorer-picture.test.js:678`** — PP1a runs on the whole graph alone, with no frame, so eight mutants pass. The behaviour is right today (browser run above); the `isTablePage` one changes nothing a reader sees, from reading the code. Ask: one test of the tab on a tapestry (sub-tab links keep `?graph=`, a missing tapestry, an unreachable graph, an unknown sub-path), and "Health Audit" added to TR1 in `test/tapestry-explorer-trail.test.js:795`.
2. **`ui/src/pages/explorer/explorer.css:805`** — the text runs 1,230 px wide at a 1440 px window. The design guide's V2 (`tapestry-explorer-design-guide.md:438`) gives reading text `--container-prose`, 768 px. Ask: `max-width: var(--container-prose)` on `.explorer-health-audit-plan`.
3. **`product-team/guides/tapestry-explorer-design-guide.md:1775,1892`** — both still list three tabs and cite X172, which now holds four; `:774` lists the tab strings without HA2. `product-team/prd/tapestry-explorer.md:363,436` also list three. Ask: update the guide, and add the PRD to what the ledger row says is owed.
4. **`product-team/guides/tapestry-explorer-design-words.md:25`** — the table of id families has no HA row. The new names and "neo4j" in HA7 (`:1440`) also break rule 2.7 (`:144`, sentence case, "Neo4j"), and the file notes such exceptions elsewhere (`:1579`). Ask: add the HA row, and one line that says these are the owner's words.
5. **`test/tapestry-explorer-picture.test.js:18–24`** — PP1a's header comment lists the sub-tabs twice, first as three with the old name "JSON Schemas". Ask: keep the second list.
6. **`ui/src/pages/explorer/HealthAuditPage.jsx:39`** — with a trailing slash (`/explorer/health-audit/`) no sub-tab is marked current. Concepts and Picture do the same today, so this is not new. No ask here.
7. **Open pull request #571** also edits `explorerAddress.js` and `explorerRoutes.jsx`. Ask: whichever merges second checks both files.

### Not checked
The full gate; a real instance or real data; a screen reader; Safari and Firefox; the design canvas, so "HA1 to HA10 stand on no screen of the design canvas" rests on the record.

### Harness friction
The Reviewer's role says to run `npm test`, which is unsafe on a machine whose local instance is in real use. Already open as row `2026-12-08-review-gate-on-live-instance`; no new row.

## Verdict
**PASS**

## After the review

Written by the session that made the change, not by the Reviewer. The Reviewer has not read these commits.

- **Findings 1 to 5 are done in `cd04c76ca`.** TAP-UI-5 in `test/tapestry-explorer-tapestry.test.js` walks the tab on a tapestry, and TR1 reads its trail. The text keeps to `--container-prose`. The design guide and the words file name the tab, its sub-tabs and the owner's capitals. PP1a's header comment has one list. The ledger row adds the PRD as owed.
- **The mutants again.** Seven of the eight that passed every suite now fail TAP-UI-5 or TR1. The eighth, the page kind's place in two fallback lists of the trail (`src/lib/explorerTrail.js`, `ui/src/pages/explorer/useTrail.js`), still passes; it matches what the other graph tabs do there.
- **Finding 6** has no ask. **Finding 7:** #571 merged first. `54b5c51b9` merges it: one conflict, in the doc comment of `src/lib/explorerAddress.js`, and both sides are kept.
- **Staging moved again,** and `419dba9a5` merges it at `47d5e4a44` with no conflict. On that commit, cut off from the local instance: 97 suites pass (every `tapestry-explorer-*` and `concept-graphical-view*` suite, and those that name the changed modules), `vite build` passes and `harness-lint` is clean. The linter's count over `ui/src/pages/explorer` was the same as staging's on `cd04c76ca`.
- **Seen on a real instance:** the tab on the whole graph and on a tapestry, in Chrome, signed in as the instance's admin.
