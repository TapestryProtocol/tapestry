# Review: Story 1 — The whole graph's Overview shows the JSON Schemas result

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-24
**Diff:** `git diff origin/staging...HEAD` (round 1: commit e6c75fe78; round 2: commit 9600a5f9e, `git diff 11b2729a2..9600a5f9e`)

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, on 9600a5f9e, not started by the reviewer: `20261224T195736Z-15853-977a … on 9600a5f9 — PASS, exit 0, 14631 passed, 0 failed, 665 skipped, 809/809 suites`
- [x] Round 1: `npm test`, on 86d3cfd5, not started by the reviewer: `20261224T185603Z-28723-ece6 … on 86d3cfd5 — PASS, exit 0, 14629 passed, 0 failed, 665 skipped, 809/809 suites`. The record says the tree was clean. Between it and e6c75fe78 only the test plan and one ledger file changed.
- [x] Run by the reviewer on e6c75fe78, all green: `graph-health-overview-lib` 8, `graph-health-overview` 9, `graph-health-audit-lib` 15, `graph-health-audit` 14, `tapestry-explorer-picture` 11, `-lib` 8, `-tapestry` 6, `-appearance-a11y` 7, `-wiring` 11, `check-concept` 16, `concept-health-audit-lib` 13.
- [x] Run again on a copy of 9600a5f9e, all green: `graph-health-overview` 10, `graph-health-overview-lib` 8, `check-json-schemas` 11, `graph-health-audit` 14, `tapestry-explorer-picture` 11, `-lib` 8, `-wiring` 11, `-appearance-a11y` 7.
- [x] `scripts/harness-lint.sh`: 0 violations, in both rounds.
- [ ] `npm run test:playwright`: not run. Instead, a copy of the tree was built with Vite outside the repository and driven in headless Chromium over a stand-in server, light, at 1360 px, in both rounds.
- [ ] _Lint, typecheck and build not configured, skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| Criterion | Evidence |
|---|---|
| AC1, AC2, AC7 | OL2, OU2, OU8, and seen in the browser |
| AC3 | OL3, OL4, OL7, OU4. The code does what the criterion says. The reason the ADR gave was wrong (finding 1, settled in round 2). CJ11. |
| AC4 | OL5, OU3. In the browser "Differ 1" opened that row alone, and Back returned to the Overview. |
| AC5 | Both tabs read through `useJsonSchemas` and count with `auditOf`. OL6, OU5. |
| AC6 | OU6, OU7, OU10. In the browser: a failed read, "Try again", a slow read, and leaving in the middle of one, with no page error. |
| AC8 | PP1c, OU9 |

## ADR adherence

- [x] Files changed match the implementation notes.
- [x] Layering respected.
- [x] No new dependencies.
- [x] Decision 2 is built as written. Round 1 found its reason untrue; Amendment 1 corrects it, with the owner's choice.

## Concept-graph integrity

- [x] No handle or assistant key is written in the code.
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The read is the sub-tab's own.

## Things tests can't catch

- [x] No secrets, debug logging or commented-out code.
- [x] A read that ends after the tab is left changes nothing (`readAll.js`, `live`).
- [x] The new CSS is scoped to `explorer-audit-overview` and `explorer-audit-row-stacked`, which no other page uses.
- [x] Headings run h1, h2, h3 with none skipped, and each check is named by one.
- [x] One status region stands in the row in every state (finding 4). Keyboard focus after "Try again" is filed (finding 5).

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] HA37 to HA39 match the words file.
- [x] The words file no longer calls the whole graph's Overview a placeholder (finding 2).

## Findings

Each is as round 1 found it, at e6c75fe78. Round 2 gives the outcomes.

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

### Round 2: the outcomes

| Finding | Outcome | How it was checked again |
|---|---|---|
| 1, the ADR's untrue reason | **Settled.** Both passages are corrected. The lead reports that the owner was given the true facts and kept the mark on 2026-12-24 (Amendment 1). | Read against `propertyTreeOf`: the concept's tab fails for no primary property and says "Could not be checked" for the other two. The ledger row says the same. |
| 2, HA2's row | **Fixed** | Read: first (5.26) and third (5.25). |
| 3, older lines | **Fixed**, all of them, and the ledger row has a new Progress entry | Read against the code. |
| 4, the status region | **Fixed** | OU10 passes, and fails on round 1's component ("one status region; got 0"). In the browser the same element stands through the failure, the retry and the result. While empty it leaves the flow, so the row's spacing doesn't change. |
| 5, keyboard focus | **Filed** as `2026-12-24-try-again-loses-keyboard-focus`, not fixed | In the browser focus still falls to the body, as the row says. |
| 6, the time | **Fixed** in the ADR, and noted in the story | 4.0 s and 2.1 s, as the ledger has them. |
| 7, no test beside a concept's own result | **Fixed** by CJ11 | It passes, and fails when `markOf` leaves out the "JSON Schema" cell. |

One new point, not blocking:

8. **ADR Amendment 1, last paragraph**: CJ11 compares "each concept of its seed". It runs over `CONCEPTS`, which leaves out four that the read also lists (`word`, `part`, `atom` and `topless`, in `LISTED`). Suggestion: say "each concept that `check-concept`'s suite asks about".

### Not verified

- Anything on a live instance: none was contacted. The figures from the owner's instances are taken as the story, test plan and ledger give them.
- A real screen reader. Findings 4 and 5 are from the code and from where the browser put focus.
- The owner's answer on finding 1, which is taken from the lead and the ADR.
- Round 1's nine outcomes used a retyped copy of the server's roll-up. CJ11 now runs the real one, but its seed has no Tapestry JSON that is stored and unreadable.
- Dark mode, and the look at 760 and 390 px, which the test plan says were checked by eye.
- The test plan's 17 broken builds and 108 suites.

### Harness friction

1. None.

## Verdict

**PASS.** The reviewer gave it on condition that the full gate passes on 9600a5f9e, and it did (above; filled in by the session that ran the gate). No blocking finding is open. Finding 8 was mended with this commit.

## On PASS (same commit)

- [x] Gate line filled in above, and the condition taken out of the verdict.
- [x] Story `**Status:**` flipped to `Done` in place, and its "Review:" link filled in.
- [x] Completion detection. The book has two more stories, Node Status and its summary, so it isn't complete.
