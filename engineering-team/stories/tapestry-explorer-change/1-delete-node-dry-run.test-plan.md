# Test Plan: Story 1 — `delete-node` says first what a delete would take: `dryRun`

**Story:** `engineering-team/stories/tapestry-explorer-change/1-delete-node-dry-run.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0001-delete-node-dry-run.md`
**Date:** 2026-12-14

## Coverage map

Every handle is in `test/operations/graph/delete-node-dry-run.test.js` (DR) or `test/operations/graph/delete-node.test.js` (DN), stack-free over `test/helpers/graphFake.js` with the seeds of `test/helpers/deleteNodeGraph.js`. All are integration tests through the route and the command, but DR0, DR10 and DR11, which read the fake, the declaration and two docs.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | DR1 a dry run of rich answers would-delete, with what the delete would take, and records nothing | dry-run suite | integration |
| AC1 | DR3 a dry run takes no lock and writes nothing: its transaction holds reads alone | dry-run suite | integration |
| AC1 | DR8 after the whole dry-run run the graph is as it began, and no entry was recorded | dry-run suite | integration |
| AC2 | DR2 the delete after a dry run removes the relationships and tags the dry run answered | dry-run suite | integration |
| AC3 | DR4 holder and holder7 answer blocked, with one holds-elements reason naming how many, the first nodes and the way on | dry-run suite | integration |
| AC3 | DR0 the fake graph runs ADR 0001's D2, the nodes below with their authors | dry-run suite | unit (the fake) |
| AC4 | DR5 every other refusal is the same with dryRun as without | dry-run suite | integration |
| AC4 | DR6 with dryRun, already-gone and unknown-node | dry-run suite | integration |
| AC4 | DR7 too-many-relationships and not-installed refuse a dry run | dry-run suite | integration |
| AC5 | DR9 without dryRun, and with dryRun false, it deletes as before, reasons empty | dry-run suite | integration |
| AC5 | DN0 to DN39, with DN0's D2 and DN13 updated (below) | delete-node suite | integration |
| AC6 | DR10 the declaration takes dryRun, names its outcomes and reasons; dryRun must be a boolean | dry-run suite | unit |
| AC6 | DR11 the catalog's §2 row and the CLI skill's Remove section | dry-run suite | unit (docs) |
| AC6 | DR12 the command takes --dryRun true, and its answer is the route's | dry-run suite | integration |
| AC6 | DN13 its inputs are node and dryRun, its outcomes four, its result declares reasons, and /docs has its entry | delete-node suite | integration |

AC → handles: AC1 → DR1, DR3, DR8 · AC2 → DR2 · AC3 → DR4, DR0 · AC4 → DR5, DR6, DR7 · AC5 → DR9, DN0–DN39 · AC6 → DR10, DR11, DR12, DN13.

**Changes to the existing suite.** `delete-node.test.js` changes in two places only: `ST.D2`, the statement DN0 holds the fake to, takes the author column ADR 0001 Decision 3 adds; and DN13 expects the inputs `node` and `dryRun`, the four outcomes, and `reasons` in the result. Every other DN handle is unchanged, which is AC5's check that the call without `dryRun` is the call it was.

## Edge cases

- [x] `dryRun: "yes"` is refused `invalid-input`, naming `dryRun` (DR10). Not in an AC: the input check is the operations module's, and this holds that the input is declared a boolean.
- [x] A dry run after the delete answers `already-gone`, with no change entry (DR2). Not in an AC.
- [x] An admin's dry run answers as the owner's (DR1). Not in an AC: the operation's access is `owner-and-admins`, and a dry run must not narrow it.
- [x] At the cap: a node of 10,000 relationships, the cap itself, would go, listing all 10,000, while 10,001 is refused (DR7).
- [x] The message of a blocked reason names the first five of seven nodes and not the other two, as the refusal does, while its `nodes` lists all seven (DR4).
- [x] Regression sentinel: the delete right after a dry run is never `already-gone` (DR2), which would show the dry run had deleted, or recorded a deletion.
- [x] Added at review: the blocked dry run takes no lock either (DR3), and the dry run's `letterRemains` and `cacheRemains` are the delete's (DR2).
- Not covered: a dry run racing a delete of the same node in another transaction. A dry run takes no lock by design (ADR 0001 Decision 2), so it reads either the node or its absence, and either answer is right; DN17 covers the delete's own race.
- Not covered: more than 10,000 nodes below, where `count` is 10,001 and the message says "More than 10,000" (ADR 0001 Decision 3). A seed of 10,001 nodes below one node is costly for one branch of a message; the refusal's own wording for it is DN28's, and the code shares its count with the refusal.
- Not covered: the live Neo4j run of the new `D2`. The fake runs the statement (DR0); `R.nodeColumns` is the read conventions' own fragment, which every read operation already sends to Neo4j.

## Test infrastructure

- Node's built-in runner through the suite helpers (`test/helpers/graphOpsSuite.js`). A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- No live stack: both suites run over the fake graph. No firmware install; each seed has its installed-firmware list (`addSeedList`), as `delete-node.test.js` gives it.
- Fixtures: `D.seedDeleteNode` (rich, gizmo, holder, holder7, snowy, taUser, ePlaceholder, beagle, firmware's rover, loner, goneKey, lucky) and `D.seedCrowded` (crowded, full).

## How to run

```
node test/operations/graph/delete-node-dry-run.test.js
node test/operations/graph/delete-node.test.js
```

Both run in the gate as suites of their own (`test/registry.js`, `expand: 'operations'`), so no registry line is needed.

## Verification

Before the code (2026-12-14, on `A12.2-delete-node-dry-run` at the ADR commit):

- `delete-node-dry-run.test.js`: DR0 passes, as it holds the fake to the statement (the fake already runs it), and DR1 to DR12 fail for the reason the story gives: `'dryRun' is not an input of graph delete-node` (DR1, DR2, DR4 to DR7, DR12), the answer has no `reasons` (DR9), the declaration has no `dryRun` (DR10), and the docs don't name it (DR11). DR3 and DR8 fail on their path-under-test checks, since no dry run reached the graph.
- `delete-node.test.js`: 39 pass, and DN13 fails on its new expectation of two inputs.
