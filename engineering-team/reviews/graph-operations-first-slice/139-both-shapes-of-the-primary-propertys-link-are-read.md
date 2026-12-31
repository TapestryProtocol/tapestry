# Review: Story 139 — both shapes of the primary property's link are read

**Reviewer:** Claude (acting as Reviewer), with two independent reviewer agents: one for the operations, export, import and rules, one for the older routes, the shared libraries and the UI. The Reviewer read each finding's lines again.
**Date:** 2026-12-31
**Diff:** `git diff origin/staging...HEAD` (commit 8f8cc2b84, staging at 94a7f76d6 merged in)
**Story, test plan, ADR:** `engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md` and its `.test-plan.md`; `engineering-team/decisions/graph-operations-first-slice/0139-both-shapes-of-the-primary-propertys-link-are-read.md`

# Round 1

## Quality gates

- [ ] `npm test` on 8f8cc2b84: started as `s139r` (run `20261231T013547Z-3531-da1d`), still running when this round was written. The findings below ask for changes whatever it says; the next round runs it again on the changed code.
- [ ] `npm run test:playwright`: not run. No page was opened in a browser.
- The reviewers ran nine suites on the real tree, all passing: the three new ones (14, 6 and 12 tests), `concept-writes-take-header-lock`, `core-nodes-graph-slug`, `firmware-from-list`, `list-properties`, `rules/property-has-one-parent` and `import/file-takeovers`. A production build of the UI succeeds.

## Spec adherence

- [x] **AC1, AC2, AC5 to AC13**, but for the corners in findings 4 and 5.
- [ ] **AC3.** Findings 2 and 3: two pictures name the new link by the old one's name.
- [ ] **AC4.** Finding 1: two older routes write JSON that says a link the graph doesn't have.

## ADR adherence

- [x] The files match the implementation notes; no dependency added. The two places that write the pattern out themselves (`src/api/brain/index.js`, `ConceptList.jsx`) are recorded in the test plan with why.
- [ ] **Decision 2** (finding 1) and **Decision 3** (finding 2).

## Existing tests that changed

HL5, CS7 and CS11, PR3 and WT1, each approved by the owner. None asserts less than it did: PR3 still fixes the exact fields of each kind of row, and WT1 takes only the exact listed lines.

## Findings

### Blocking

1. **`src/api/normalize/index.js:1001-1006` and `:1368-1373`.** `POST /api/normalize/skeleton`, when it makes a missing property tree graph, and `POST /api/normalize/json` write `IS_A_PROPERTY_OF` from the primary property to the JSON Schema whatever the graph has. In the new shape one ordinary call of `json` turns a true record into a false one. Reproduced by script for both. OP5 calls `json` for the core nodes graph alone, and OP4's `skeleton` finds nothing missing.
   Asked change: write the link the graph has, in `relationships` and `relationshipTypes`, with today's output as it is, byte for byte. Test both routes over the property tree graph.
2. **`src/lib/explorerPicture.js:1331`.** The Property tree picture gives every line, and the label on its trunk, the type `IS_A_PROPERTY_OF`, so the new link is drawn under the old one's name, and the preview it opens has that name. The Graphical View says it right. Reproduced by script. OP8 compares the cards and the number of lines, and no type.
   Asked change: each line and label says its own link; where the graph has both, say which is drawn. OP8 asserts the types.

### Non-blocking, to fix in the same round

3. **`ui/src/pages/concepts/PropertyTreeView.jsx:174`.** The older Property Tree page labels every line `PROPERTY_OF`, the new link included.
4. **`src/operations/catalog/graph/_concepts.js`, `cutOffPrimaries`.** It takes a node by any author. A concept of one's own with no primary property, in today's shape too, can then be kept from `delete-concept` (409) by another author's unlinked property that names its header, where staging deletes it; and `describe-concept` calls that node the concept's primary property. Reproduced by script; nothing wrong is deleted. Ask that the node's author is the header's, and test it.
5. **`src/operations/protected.js:115-143`.** A protected concept that lost its JSON Schema protects its primary property in today's shape and not in the new one: an admin's `add-relationship` from it answers 200. Reproduced by script. Use the same search.
6. **Tests.** With each of these broken, the new tests still pass: `isCore` always true; the structural line added at `import/_ownership.js:543`; `export/_scope.js:247` cut back to the header alone. Add a test for each, or say why the line is needed.
7. **`src/api/openapi.yaml`.** `skeleton`'s answer has a new field, `found`, that the document doesn't name.
8. **`test/helpers/olderPagesChild.js`** names another file in its messages.
9. **The test plan's list of differences.** `skeleton` used to write again, and join, a primary property that had lost both its links; it now names it and makes nothing, in today's shape too. The two shapes can't be told apart once the links are gone, and Decision 5 asks for this, but the change isn't listed.

### Non-blocking, recorded for later

10. **OP10's blind spots.** It passes a query in `normalize/index.js` that both writes and reads, a comparison of `type(r)`, and a name taken from a map, as at `src/firmware/install.js:423`, which the next story must change.
11. **Firmware's text.** The rule's element `graph-rule/elements/property-has-one-parent.json` changed, so an instance shows the new words only after its firmware is installed again. Nothing depends on it.
12. Importing one's own concept again from a file in the other shape changes its links to the file's. That is how a file import works already; the next story should know it.

### Harness friction

1. A new suite beside `test/` that isn't in `test/registry.js` fails only in `stack-free-npm-test`, so the Tester phase ended without the older pages' suite in the gate. Found and mended while building.

## What was not checked

- A real Neo4j: its query plans, its times, and how it treats null in `EXISTS { … }`. Every query was read, or run on the in-memory graph. The test plan's check on staging before the next story still stands.
- Any page in a browser, and `POST /api/normalize/apply-enumerations` in the new shape, which was read and not run.
- Publishing a concept in the new shape to nostr and importing it from there.

## Verdict (round 1)

**CHANGES_REQUESTED**

# Round 2

**Diff:** `git diff origin/staging...HEAD` (code at 6f6093596; 9084bb348 after it changes a comment and adds the ledger row). The same two agents checked the fixes, each in its own part, and both recommend passing.

## Quality gates

- [x] `npm test`: `20261231T022746Z-31037-eda3 [s139r2]` on 6f609359: 16,204 passed, 1 failed, 683 skipped, 895 of 895 suites. The failure is `brains-launcher-service`, "with a registry it can't write": it needs a user that file modes bind, and this container runs as root.
- After the comment changed, `operations/graph/protected-concepts`: 35 passed.
- [ ] `npm run test:playwright`: not run. No page was opened in a browser; a production build of the UI succeeds.
- Round 1's run (`s139r`) was stopped unfinished once the code had changed.

## Findings

- **Round 1, 1 to 9:** fixed. The two older routes write the link the graph has, and for today's shape give the same bytes as staging over nine calls. Three thousand made-up set trees and as many property trees in today's shape are drawn as staging draws them. Each new test was seen to fail on the old code or on a copy broken on purpose. Finding 3's page has no test of its own.
- **Round 1, 10 to 12:** recorded there for the next story.
- **All thirteen acceptance criteria** have passing tests.

### Blocking

None.

### Non-blocking, recorded for later in ledger row `2026-12-31-cut-off-primary-property-small-gaps`

13. **`src/operations/protected.js`, `nodesOf`.** Four more reads for each protected or control concept with no primary property, for a held caller. A file's concept normally has none.
14. **The same file's comment** said five reads. Corrected in 9084bb348.
15. **The same loop** passes over a protected concept that has lost every core node, so its cut-off primary property isn't held.
16. **`src/lib/explorerPicture.js`.** A trunk that joins two kinds of link has the first as its `type`; its label names both. No test covers that trunk.

## What was not checked

As in round 1: a real Neo4j, any page in a browser, `apply-enumerations` in the new shape, and publishing a concept in the new shape to nostr. The reads are to be checked on staging before the next story.

## Verdict (round 2)

**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed.
