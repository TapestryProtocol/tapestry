# Review: Story 1 — A concept's Health Audit tab, with its first three checks

**Reviewer:** Claude (acting as Reviewer), with an independent read by a second reviewer that was given the code and not the Implementer's view
**Date:** 2026-12-23
**Diff:** `git diff origin/staging...HEAD` (merge base `b5cc96706`; tests `31006089d`, implementation `46d4d001b`, fixes after round 1)
**Story:** `engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md`
**ADR:** `engineering-team/decisions/concept-health-audit/0001-one-read-checks-a-concept.md`, with Amendment 1 (ratified) and Amendment 2 (proposed)
**Test plan:** `engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.test-plan.md`

## In short

The read's logic is sound: no realistic graph was found where a concept wrongly passes. Round 1 found one false sentence on screen, and that no measurement was recorded. Both are done in round 2. The fix adds a member to the answer, so it changes one approved test, and **it waits for the owner's word on Amendment 2**.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, in a cloud session: `20261223T142042Z-3150-14b4 … on 35546dfb — PASS, exit 0, 14451 passed, 0 failed, 665 skipped, 798/798 suites`. The skipped ones need a live instance. Only documents under `engineering-team/` changed after it.
- [x] The Implementer didn't touch the approved tests in `46d4d001b`. Amendment 2's commit changes HC14's list of members and adds HC15 and HL13.
- [x] UI build: `npm run build` in `ui/` succeeds.
- [ ] `npm run test:playwright`: not run. This machine has no browser and downloads none.
- [x] `scripts/harness-lint.sh`: 0 violations. _Lint and typecheck not configured — skipped._

## Spec adherence

| AC | Result |
|---|---|
| AC1, the tab, by tapestryKey | Met |
| AC2, the answer first | Met |
| AC3, core nodes | Met |
| AC4, orphans | Met |
| AC5, JSON Schema and property tree | Met |
| AC6, where to go | Round 1: not met where the Explorer refuses the repair (Blocking 1). Round 2: met |
| AC7, only reads, nothing kept | Met. Opened as built, over a real Neo4j: every request is a GET |

## ADR adherence

- [x] One read, the rules in `_conceptHealth.js`, the words in `explorerConceptHealth.js`, and the tab only draws.
- [x] No new dependency. No on-screen words beyond HA11 to HA24 and ids already in the words file.
- [x] The `explorerReduction.js` refactor changes nothing: old and new gave the same answer on 50,000 random entries.

## Seen and measured

- **Speed**, on Neo4j 5.26.10 (the Dockerfile's version) with firmware 1.0.0 and 47,000 made-up nodes: ADR Amendment 2 has the figures. Most concepts take 40 to 60 ms, the largest 1.0 s.
- **The built app**, run in jsdom over that database with the real reads: "Checking…" with no old answer, "Check again" disabled meanwhile, the focus back on it after. The look in light and dark, at 1,280, 760 and 390 px, was drawn from that page and its built styles by a page renderer, not a browser. Below 760 px the page scrolls sideways, as every Explorer page does.

## Findings, round 1

### Blocking

1. **`src/lib/explorerConceptHealth.js:85`: HA22 promises a repair that the Explorer refuses.** For firmware's own *dog*, a concept with two JSON Schema nodes, or a field with no type, the property operations refuse every change. **Fixed** by Amendment 2: over firmware's 41 concepts the tab now agrees with the operations' own test on each of the 37 whose fields differ.
2. **The measurement and the look the test plan asks for before the review weren't recorded.** **Done**, above.

### Non-blocking

1. **`_conceptHealth.js`: two orphans, one with a name that isn't text, made the read fail.** **Fixed.**
2. **On a fresh install, 40 of firmware's 41 concepts read "Fails".** All pass Core nodes and Orphans. The third check fails because firmware makes no property nodes below the primary one. This follows AC5 and the Node reduction tab, and the owner should know it.
3. **"Open Stored JSON" lands on "Neo4j properties"** for a JSON Schema node that is an element of no concept, since `AdvancedPage.jsx:40` shows "Stored JSON" for a word only. By reading only. Left.
4. **A node wired as the JSON Schema without the label JSONSchema** counts in Core nodes and not in the tree check, which then reads "This concept has no JSON Schema node." Both come from the Explorer's own readers. Never "passes" for the lone one. Left.
5. **A property tree over 32 levels deep** can pass, from `_reduction.js`'s limit. Left.
6. **A node held only by a concept header keyed `{}`** passes as no orphan, as `conceptsOf` counts it. Left.
7. **The focus given back after "Check again"** has no test. Seen by hand.

### Harness friction
1. none

## Verdict
**CHANGES_REQUESTED**

One thing is left, and it is the owner's: ratify Amendment 2, which changes a test he approved. No code is asked for. With his yes this becomes PASS and the story Done. Without it, the branch goes back to the commit before `35546dfba`, and Blocking 1 is his to accept as a known limit.
