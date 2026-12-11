# Review: Story 2 — Import a tapestry file

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-10
**Diff:** failing tests `git diff d5da165b3 cbebafb35`; implementation `git diff cbebafb35 b8a6a484d` (HEAD `b8a6a484d`)
**Story:** `engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md`
**ADR:** `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md` (Decisions 1–11, Amendment 1), with ADR 0001 Amendment 2 (`dParent`)
**Test plan:** `engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md`

> Not committed, by the caller's instruction for this round. The story's Status and its linked-artifacts line are unchanged.

## Quality gates (run by reviewer, not trusted)

- [x] **The story's suites, run directly with `node <file>` at HEAD `b8a6a484d`** (this includes the final far-end-with-no-key guard, which the Implementer's gate run predates):

  | Suite | Result |
  |---|---|
  | `test/operations/import/file.test.js` | 13 passed, 0 failed |
  | `test/operations/import/file-round-trip.test.js` | 16 passed, 0 failed |
  | `test/operations/import/file-overlap.test.js` | 9 passed, 0 failed |
  | `test/operations/export/file-contents.test.js` | 17 passed, 0 failed |
  | `test/operations/export/file.test.js` | 13 passed, 0 failed |
  | `test/operations/graph/declare-shared.test.js` | 14 passed, 0 failed |
  | `test/operations/graph/enumerate.test.js` | 31 passed, 0 failed |
  | `test/operations/graph/mark-field.test.js` | 17 passed, 0 failed |
  | `test/operations/graph/list-misfits.test.js` | 25 passed, 0 failed |

- [x] **`npm test`, the whole gate, in clean detached worktrees** (no `.env`; `BRAINSTORM_BASE_URL=http://localhost:1 TAPESTRY_CONTAINER=no-such-container TAPESTRY_PORT=1`; `node_modules` symlinked in, which is why the records say `+dirty`). Both verdicts are FAIL. Every suite that fails at HEAD also fails at base. The eight suites that fail at base and pass at HEAD are exactly this story's (`export/file-contents`, the four count pins, the three import suites). No suite fails only with the change. The counts match the Implementer's report (25 and 33).
  - HEAD: `20261210T181527Z-3722334-be0d [review-head] started 2026-12-10T18:15:27.114Z on b8a6a484+dirty — FAIL, exit 1, 9402 passed, 226 failed, 664 skipped, 514/514 suites` (25 suites failing)
  - Base: `20261210T181912Z-3852779-da39 [review-base] started 2026-12-10T18:19:12.652Z on cbebafb3+dirty — FAIL, exit 1, 9359 passed, 269 failed, 664 skipped, 514/514 suites` (33 suites failing)
- [x] **`npm run test:playwright`**: `tests/brainstorm/tapestry-import-file.spec.js --project=chromium`, against `vite build` plus `vite preview` on :5199, as the test plan describes. **8 passed** (IM1–IM8).
- [x] **A live check on a throwaway scratch instance** (`scripts/scratch-stack.sh up`, then `down`; real Neo4j, its own assistant key, firmware installed). I imported the test fixtures' world-A export (the 32-node dummy tapestry) over loopback HTTP:
  - The dry run reported 32 nodes, 32 relationships, 34 links restored and 9 not restored, 1 other-author, and 2 unresolved-key links, as the test plan predicts.
  - The real import landed 32 nodes and 32 relationships, with `cacheOutOfDate` 0. Its change entry was nodes-added 32, relationships-added 32 and links-restored 34.
  - The imported nodes have no `NostrEvent` label and no `id`. Sprocket is at `sprocket-709a129a`, which equals `childDTag('Sprocket', 39998:<scratch key>:widget)`.
  - Re-exporting the imported tapestry gave 32 of 32 node records and 32 of 32 relationships identical to A's file, once addresses were mapped. For that mapping I used my own oracle: parents found by hashing A's real addresses, never from `dParent`.
    - The reports differ only as expected: the 9 links that weren't restored, the 1 property export leaves out, and the unresolved-key link's own `key`.
  - Importing the same file again was refused 409 `already-here`, naming 31 own nodes.
  - Nothing ran against the operator's `tapestry` container.
- [x] _Lint, typecheck and build are not configured, so they were skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test (coverage map: AC1–AC10 all mapped, all green).
- [ ] No criterion is silently dropped. **AC5 and AC7 fail in a case the tests don't exercise:** another author's node whose d-tag hash was taken over one of the exporting instance's own nodes (Blocking 1).
- [x] No behavior added that isn't in the story. The `fileNode` field on link reports is a logged deviation and is documented.

## ADR adherence
- [x] The files changed match the Implementation notes: `import/file.js`, `import/_file.js`, `export/file.js` (`dParent`), `ImportFromFile.jsx`, `importFile.mjs`, `Index.jsx`, and the three docs.
- [x] Layering is respected. The operation uses `run` with its own transaction and change entry. Nothing is required at load beyond the declaration. Labels and types are validated before they reach Cypher text.
- [x] No new dependencies.
- [ ] **Decision 4's stated outcome doesn't hold.** "For another author's node, the parent's pubkey isn't the placeholder, so the hash comes out the same" assumes another author's parent is never one of the exporter's own nodes. The code recomputes every node that has a `dParent`, whatever its author (Blocking 1).
- Deviations reviewed and accepted:
  - The lock is taken as seed-firmware takes it.
  - Steps 6 and 7 are swapped.
  - `too-big` is checked before validation.
  - A byte-order mark is tolerated.
  - `dParent` is added only in `export/file.js`.
  - A node by another author that arrives mid-import is refused, not reused.
  - What `landed` counts.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form. The assistant pubkey is resolved at each call through `getOwnerAssistantPubkey()` (`import/file.js:129-134`), and there are no 64-hex literals in the implementation diff.
- [x] No concept definitions changed, so no firmware reinstall is needed (ADR: "No").
- [x] N/A: no new concept lookups.

## Things tests can't catch
- [x] No secrets. Test keys come from `keyFrom(...)` seeds and the fixtures' `KEYS`, and the dummy is generic ("Widgets and Gadgets").
- [x] No debug logging or leftover TODOs. The word "kernel" appears nowhere in either diff.
- [x] No commented-out code.
- [ ] Error paths: see Non-blocking 1–3.
- [x] Concurrency: the in-transaction re-read catches a node that lands meanwhile (FO7). See Non-blocking 3 for an instance without firmware.
- [x] Injection: labels are checked against `_eventless.LABELS` and types against `^[A-Z][A-Z0-9_]*$` before they are put into the Cypher text. Every value travels as a parameter.

## House rules check
- [x] Concept Graph API authority is respected.
- [x] No new lint, typecheck or build tooling.
- [x] BIBLE §30 is honoured: the import makes nodes with no letter, and signs and sends nothing (FR12, plus the live check). A node that was here before gains only relationships: the restored links (MERGE) and links to a reused node (FR11). The concept-lock statement sets and removes `tapestryLock` within one statement, so the header node's net state is unchanged.

## Findings

### Blocking
1. **`src/operations/catalog/import/_file.js:173-192`** (`recomputeAddresses`, the test at line 181), together with `src/operations/catalog/export/file.js:321-324` (`parentsOf` gives every hashed node a `dParent`, whoever its author).
   - **What happens.** Another author's node whose d-tag hash was taken over one of the exporting instance's own nodes gets its address recomputed under the importing instance's key. `rewriteAddresses` (`_file.js:207-212`) then rewrites its `d` tag to match. An example is alice's element of our concept, made by `add-to-concept` as `childDTag(name, 39998:<A>:widget)`.
     - That node is a signed node at a fixed address. The import fabricates a node under alice's pubkey, at an address she never signed.
     - It also defeats reuse (AC5): the overlap read looks at the fabricated address, so alice's real copy, already here, is missed and a second one is made.
   - **Verified twice.**
     - With the pure functions: `39999:<alice>:thing-4d934932` (dParent `39998:{{ASSISTANT_PUBKEY}}:widget`) became `thing-c44a2eca`, with its `d` tag rewritten.
     - Live on the scratch instance: alice's node was already present at `…:thing-b59b56fa`. The dry run answered `reused: 0` and `other-author` for a new node at `…:thing-79c60db5`.
   - **What it breaks:**
     - story AC7 ("imported with its author, as it is in the file");
     - story AC5's reuse exception;
     - the operator decisions of 2026-12-09 ("Other authors' nodes are imported as they are"; "Another author's node already present is reused");
     - ADR 0002 Decision 4's own stated outcome (ADR line 154).
   - **Not covered by any test:** the dummy's only other-author node, alice's cat header, has no hashed d-tag.
   - **Asked change:**
     - (a) Recompute only own nodes: a node whose address's author, after substitution, is this instance's key. Another author's node keeps its file address and its `d` tag. Optionally, the export should also stop writing `dParent` for another author's node.
     - (b) The Tester adds a regression test through the normal phase order. It should use another author's element whose hash was taken over an own header in the file: it is imported at its file address, and it is reused when already present.
     - (c) The Architect adds a one-line amendment to ADR 0002 Decision 4 saying that only own nodes are recomputed.

### Non-blocking
1. **`src/operations/catalog/import/_file.js:245-250` with `import/file.js:163-167`.**
   - A reused node with no `tapestryKey` (the code at `_file.js:267` already admits such nodes exist: "lifecycle migrate gives it one") enters `keyOf` as `null`.
   - The dry run then answers success, with any `{{KEY:…}}` to that node written as the text `null`.
   - The real import throws a plain Error at the relationship count check. The rollback is correct, but the error is a 500, not a refusal in words.
   - *Optional improvement:* give it the same guard as the far end: refuse in words, or treat a node with no key as not reusable.
2. **`src/operations/catalog/import/_file.js:255-275` with `import/file.js:208-214`.** `validate` doesn't check `reports`.
   - A `left-out-link` whose `node` isn't an address in the file previews as `link-restored`.
   - The real import then fails at `restoreGroups` (an undefined key, a count shortfall, a 500).
   - All or nothing still holds.
   - *Optional improvement:* refuse it as `bad-record`, or report it `link-not-restored`.
3. **`src/operations/catalog/import/file.js:96`.**
   - On an instance with no firmware (the book's first-install case) the lock statement matches nothing, so two imports at once aren't serialized by it.
   - The `nostrEventTag_uuid` uniqueness constraint (`setup/neo4jConstraintsAndIndexes.sh:48`) should make the second fail, because the tag uuids come from the addresses. That is incidental, not designed.
   - The test plan already lists concurrent imports as uncovered.
4. **`docs/TAPESTRY_GRAPH_FILE.md:147`.**
   - The `link-not-restored` row gives two reasons. The code (`_file.js:264-273`) has four. The two missing are a far end with no `tapestryKey`, and a type a relationship may not have.
   - *Optional improvement:* list all four.
5. **Observation, for the Architect, not an ask.**
   - Decision 2 step 3 puts the importer's key into every string, another author's nodes included.
   - So a string in alice's node that named the exporting instance (neutralized on export) now names the importing one.
   - That is inherent to format version 1 and outside this diff. But "imported as it is" is only true up to that substitution.

### Harness friction
1. **`scripts/scratch-stack.sh` boots the local image `tapestry-tapestry`, built 2026-09-25, and mounts only `src/`.**
   - So `/usr/local/bin/tapestry` (`Dockerfile:123`, which points at `bin/tapestry.js`) doesn't exist in the scratch instance. The ADR's "From a shell inside the instance: `tapestry import file …`" can't be checked live there.
   - The operator's `tapestry` container has no `tapestry` on its PATH either. I used loopback HTTP instead.
   - This is a candidate `meta` row.

## Verdict
**CHANGES_REQUESTED**

The diff is well built and well tested:
- every story suite is green;
- the gate shows no new failure against base;
- the browser spec passes;
- a live round trip on real Neo4j reproduces A's file record for record.

One blocking defect remains. An import can fabricate another author's signed node at an address that author never signed, and it misses that author's real copy already here. This contradicts two operator decisions and AC5 and AC7 (Blocking 1, `src/operations/catalog/import/_file.js:181`). It is a small fix, but it needs a regression test and an ADR line, so it goes back through Tests, then Implementation, then Review.
