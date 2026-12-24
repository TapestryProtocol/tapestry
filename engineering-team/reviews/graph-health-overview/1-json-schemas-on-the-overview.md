# Review: Story 1 — The whole graph's Overview shows the JSON Schemas result

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-24
**Diff:** `git diff origin/staging...HEAD` (round 1: commit e6c75fe78)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, on 86d3cfd5, not started by the reviewer: `20261224T185603Z-28723-ece6 … on 86d3cfd5 — PASS, exit 0, 14629 passed, 0 failed, 665 skipped, 809/809 suites`. The record says the tree was clean. Since then only the test plan and one ledger file changed (`git diff --stat 86d3cfd5..HEAD`).
- [x] Run by the reviewer on e6c75fe78, all green: `graph-health-overview-lib` 8, `graph-health-overview` 9, `graph-health-audit-lib` 15, `graph-health-audit` 14, `tapestry-explorer-picture` 11, `-lib` 8, `-tapestry` 6, `-appearance-a11y` 7, `-wiring` 11, `check-concept` 16, `concept-health-audit-lib` 13.
- [x] `scripts/harness-lint.sh`: 0 violations.
- [ ] `npm run test:playwright`: not run. Instead, a copy of the tree was built with Vite outside the repository and driven in headless Chromium over a stand-in server, light, at 1360 px.
- [ ] _Lint, typecheck and build not configured, skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| Criterion | Evidence |
|---|---|
| AC1, AC2, AC7 | OL2, OU2, OU8, and seen in the browser |
| AC3 | OL3, OL4, OL7, OU4. The code does what the criterion says. The reason the ADR gives for its first two marks is wrong (finding 1). |
| AC4 | OL5, OU3. In the browser "Differ 1" opened that row alone, and Back returned to the Overview. |
| AC5 | Both tabs read through `useJsonSchemas` and count with `auditOf`. OL6, OU5. |
| AC6 | OU6, OU7. In the browser: a failed read, "Try again", a slow read, and leaving in the middle of one, with no page error. |
| AC8 | PP1c, OU9 |

## ADR adherence

- [x] Files changed match the implementation notes.
- [x] Layering respected.
- [x] No new dependencies.
- [ ] Decision 2 is built as written, but it rests on a statement that isn't true (finding 1).

## Concept-graph integrity

- [x] No handle or assistant key is written in the code.
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The read is the sub-tab's own.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code.
- [x] A read that ends after the tab is left changes nothing (`readAll.js`, `live`).
- [x] The new CSS is scoped to `explorer-audit-overview` and `explorer-audit-row-stacked`, which no other page uses.
- [x] Headings run h1, h2, h3 with none skipped, and each check is named by one.
- Keyboard focus and the status region: findings 4 and 5.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] HA37 to HA39 match the words file.
- [ ] One row of the words file still calls the Overview a placeholder (finding 2).

## Findings

### Blocking

1. **`engineering-team/decisions/graph-health-overview/0001-the-overview-counts-with-the-sub-tabs-own-module.md:12` and `:47`** — The ADR's reason for the stricter mark is untrue for two of its three cases, and the owner approved Decision 2 and the corrected AC3 on it. It says a concept's own tab says "Fails" for a JSON Schema with nothing in the Tapestry LMDB, one that can't be used, and one with no primary property. Only the last is so. For the other two the tab says "Could not be checked":
   - `_conceptHealth.js:172` rolls up `propertyTree` and `propertyTreeMatch` alone, and a match that an earlier row stops is `unchecked`.
   - HC10 in `test/operations/graph/check-concept.test.js` pins it for **torn**, **lone** and **wrong**, and ADR `concept-health-audit/0001` Decision 3 decides it.

   So for these the Overview says "Fails" and the concept's own Health Audit says "Could not be checked", the kind of disagreement Decision 2 was written to remove. I ran every outcome a single JSON Schema can have through `auditOf` and that roll-up: missing, unreadable and unusable Tapestry JSON differ, and the other six agree. The table's own cells do say "Fails" for them, so the Overview and its sub-tab agree. The five concepts on david.tapestry.ninja are of other kinds and aren't affected.

   Asked change: correct both passages, and put the choice to the owner again with the true facts. Either the mark stays, which the sub-tab's cells support, and the difference from a concept's own tab is written in Consequences with a ledger row for that tab; or the mark follows the concept's tab, with AC3, `markOf`, OL3 and the design guide's third bullet. The first needs no code.

### Non-blocking

2. **`product-team/guides/tapestry-explorer-design-words.md:1466`** — HA2's row still says each sub-tab is a placeholder "but the whole graph's third (5.25)". The first is built too (5.26). Mend it in the next round.
3. **Older lines this change made untrue** — `explorerRoutes.jsx:34` ("a placeholder card, for now"), `useTrail.js:156` ("a placeholder page"), `explorerWords.js:186` and `:190`, and `explorer.css:798`. In the ledger, `2026-12-22-health-audit-tab-holds-placeholder.md` still lists the Overview among the three sub-tabs owed.
4. **`ui/src/pages/explorer/HealthAuditOverview.jsx:44`** — `Status` is drawn only while reading, so it goes when a read fails and a new one is made on "Try again". `Reading.jsx` says it stands in every state of the card, so that a caption after "Try again" lands in a region that already stood. The sub-tab does that. Suggestion: keep one `Status` in the row in every state, with a null caption when not reading.
5. **`ui/src/pages/explorer/HealthAuditOverview.jsx:41`** — After "Try again" from the keyboard, focus falls to the page's body and stays there once the result is in. The sub-tab does the same, so this is the Explorer's pattern and not new here. Suggestion: a ledger row for `FailurePanel`, not a change in this story.
6. **The ADR `:79` and the story `:76`** — "About 2 seconds" is the reload. The ledger entry in this same diff measured 4.0 s for the first visit to david.tapestry.ninja, then 2.1 s. Suggestion: give both in the ADR.
7. **No test compares the Overview's mark with a concept's own.** OL3 pins the ADR's table, so it passes while finding 1 stands. Once the owner has chosen, one test should state where the two agree and where they don't.

### Not verified

- Anything on a live instance: none was contacted. The figures from the owner's instances are taken as the story, test plan and ledger give them.
- A real screen reader. Findings 4 and 5 are from the code and from where the browser put focus.
- Dark mode, and the look at 760 and 390 px, which the test plan says were checked by eye.
- The test plan's 17 broken builds and 108 suites.

### Harness friction

1. None.

## Verdict

**CHANGES_REQUESTED**, for finding 1. The code matches the story as corrected and has no blocking fault.
