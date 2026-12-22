# Review: Story 1 — The tab "Graphical View" on a concept's page

**Reviewer:** Claude (acting as Reviewer), in two rounds by reviewers that did not write the change
**Date:** 2026-12-22
**Diff:** `git diff 28f2e2f8c...HEAD`: round 1 at 246962544, round 2 at 99e449b9e
**Verdict:** PASS (round 2). Round 1 gave two blocking and five non-blocking findings.

## Quality gates

- [x] `npm test`, by the implementer on 671eaea81: `20261222T011856Z-27928-bebe`, 777 suites, 13,828 passed, 96 failed. One
      failure was this change's (`dictionary-edit-concept` L10, a wording key the scan reads as a name lookup), fixed in
      246962544. The other 95 were `mcp-server` and `mcp-server-http` without the packages of `clients/mcp`. All three suites
      pass since, with those packages installed.
- [x] CI's `stack-free`: passed on 246962544. The merge waits for it on the commit that is merged.
- [x] The reviewers ran the story's two suites and the four related concept and Pictures suites: all pass.
- [x] By eye, by the round 2 reviewer: the branch's build in Chromium at 1440, 1100 and 800 px and in a phone's viewport, with
      stand-in answers. No running instance was seen.

## Spec and ADR adherence

- [x] AC-1 to AC-10 each have a passing test (the test plan's table). AC-2 and AC-3 failed for rare concepts in round 1.
- [x] The six reads, their parameters, paging and answers match the operations. No new package, server change or write.
- [x] The other seven tabs' code does not change apart from the list of tabs.
- [x] Three placements the ADR did not name are in its section "Added after the approval".

## Findings

### Blocking, round 1 (both fixed, each with a test that failed first)
1. `src/lib/explorerConceptGraph.js`: the layout threw for some concepts with two JSON Schema nodes. Fixed: CGV-L19.
2. `src/lib/explorerConceptGraph.js`: a set that also supplies values for the concept's own field lost its sets and elements.
   Fixed: CGV-L20.

### Non-blocking, round 1
1. A second superset could overlap the other concepts on the right. Fixed: CGV-L21.
2. The first press of a node could rescale the drawing as the preview panel opened. Fixed, seen in the browser.
3. "{n} more" counted only the first page of supplied fields. Fixed: CGV-L22.
4. A cancelled drag swallowed the next press. Fixed: CGV-U11.
5. The walk of the property tree recurses, and overflows at about 6,000 levels. Left: no concept is near that.

The implementer's own fuzz then found that many properties right under the JSON Schema node could overlap the sets. Fixed: CGV-L23.

### Non-blocking, round 2
1. The line of a primary property that hangs under another property could run through a first-level property. Fixed: CGV-L24.
2. Under the docking width, a node that Tab reaches at the box's right edge can stay partly cut off when selected. Left.
3. A comment line was too long. Fixed.

Round 2 drew 120,000 random graphs (0 to 3 schemas, 0 to 2 supersets, loops, missing parents): no throw, no lost node, no
overlap. The same script on round 1's code finds 8,736 throws.

### Harness friction
1. None.

## Verdict
**PASS**

Still owed: the owner's look at the tab on an instance with its own data.
