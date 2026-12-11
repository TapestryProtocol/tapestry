# Review: Story 3 — Import a newer version of a tapestry

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-10
**Diff:** `git diff 701b62a2e 118ee9886` (impl commit 118ee9886 on `feat/firmware-from-file`)
**Contract:** the story file alone — AC1–AC8, its "Approach (in place of an ADR)" and the Implementer's `## Deviations` (lighter process, operator 2026-12-10; no ADR, no separate test plan). Story 2's ADR (firmware-from-file/0002) and the accepted known limits (`ledger/2026-12-10-import-file-known-limits.md`) were read for the baseline.

**The bar (from the operator, via the caller):** three people share firmware concepts as files and want good firmware in Neo4j, simply. Block only on a real defect in that use — wrong data after an update, lost data, broken links, or a partial write. Edge cases outside that use are non-blocking.

## Quality gates (run by reviewer, not trusted)

- [x] **The six import/export suites, run directly with `node`** at 118ee9886, all pass:

  | Suite | Result |
  |---|---|
  | `test/operations/import/file.test.js` | 13 passed, 0 failed |
  | `test/operations/import/file-round-trip.test.js` | 16 passed, 0 failed |
  | `test/operations/import/file-overlap.test.js` | 9 passed, 0 failed |
  | `test/operations/import/file-update.test.js` (new) | 12 passed, 0 failed |
  | `test/operations/export/file.test.js` | 13 passed, 0 failed |
  | `test/operations/export/file-contents.test.js` | 17 passed, 0 failed |

- [x] **Whole gate, base vs change, both re-run by me** in clean detached worktrees (node_modules symlinked, which is the only "dirty" entry; env `BRAINSTORM_BASE_URL=http://localhost:1 TAPESTRY_CONTAINER=no-such-container TAPESTRY_PORT=1`, per `ledger/2026-12-08-local-env-file-fails-test-gate.md`). A plain `npm test` on this checkout was not read as a verdict.
  - change: `20261210T191147Z-302196-51c2 [rv3-change] … on 118ee988+dirty — FAIL, exit 1, 9423 passed, 226 failed, 655 skipped, 515/515 suites`
  - base: `20261210T191546Z-430005-5210 [rv3-base] … on 701b62a2+dirty — FAIL, exit 1, 9402 passed, 226 failed, 664 skipped, 514/514 suites`
  - The 25 failing suites are **the same set** in my base run, my change run, and the Implementer's two records (`20261210T185148Z-4170017-fb70` base, `20261210T185355Z-98019-b941` change; diffed by suite name). No suite fails only with the change. The change adds one suite (`file-update`). The failures are the known environment ones (tagging-edges, open-ranking, export nostr, task-queue, …), none in import/export file.
  - My change-run totals equal the Implementer's change record exactly. My base run passed 9 fewer / skipped 9 more than the Implementer's base at the same commit; the failing set is identical, so it's skip variance in the environment, not a regression signal. I didn't trace which suite skipped (its record went with the worktree).
- [x] **Playwright** `tests/brainstorm/tapestry-import-file.spec.js --project=chromium` against `vite build` + `vite preview` on :5199 (`BRAINSTORM_SERVER_ACCESSIBLE=true`): **10 passed** (IM1–IM10, including the new IM9 and IM10).
- [x] **Live check on real Neo4j** (`scripts/scratch-stack.sh up`/`down`; never the operator's `tapestry` container). My own script, generic dummy data: a made-up concept with two elements in a made-up Tapestry, then export v1 → import v1 back → author edits → export v2 → import v1 over it → local edits → import v2 → import v2 again → a node added locally then v2 again. Results:
  - the file back into the instance that made it: 0 to create, 0 to change, 11 unchanged, nothing removed (preview and real);
  - the older file over the newer state: 1 relationship removed (`CITES`, gone in Neo4j), 1 node changed back to the file's value;
  - the newer file over local edits: preview counts equal the import's; a local label (`Set`) removed; the local name overwritten; a local tag removed **and its tag node deleted, not orphaned**; a non-kept property (`foo`) kept; `created_at` and both keys kept; a local extra relationship between two file nodes removed; a relationship whose properties differed set to the file's exactly (`{weight: 7}` stored as INTEGER, the local `note` property gone); an outside node's `CITES` to the updated node still there;
  - the same file again: 0 everything; the change entry says 0 nodes added and changed, 0 relationships added and removed;
  - a node added to the tapestry locally and absent from the file: reported `no-longer-in-file` with its key (preview and real), kept, still in its set;
  - `cacheOutOfDate` 0 on every real import; strfry held the same 470 events before and after all imports (nothing sent).
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._ (The UI was built with `vite build` for the Playwright run; it built clean.)

## Spec adherence

| AC | What proves it | Verdict |
|---|---|---|
| AC1 update | FU1 compares **every** own held node's portable labels, all six kept properties and full tag set against the v2 file (not a sample); FU2 (new node made); FU3 (local edit overwritten, local tag gone); FO3/FO4 re-aimed. Live: labels, properties, tags. | Met |
| AC2 keys | FU4 checks every held node's key unchanged, an outside node's relationship and a `tapestry:<key>` link to Sprocket, and that `{{KEY:…}}` resolves to the kept key. Live: keys kept, outside `CITES` intact. | Met |
| AC3 relationships | FU5 checks the set among all file nodes equals the file's exactly and that no outside-ending relationship was lost; integer weight checked. Live: removal, and the property-set path (`relationshipsChanged`). | Met |
| AC4 nothing deleted | FU6: Shelf kept with its labels, properties, tags and relationships; reported in preview and import; no node but replaced tag nodes gone. Live: Gasket kept and reported. | Met |
| AC5 preview | FU7 checks counts against an oracle worked out independently from the v1/v2 diff (`expected()`), the changed list exactly, import == preview; FU7b preview writes nothing; FU8 same file twice writes **nothing but the change entry** (checked from the transaction log). | Met |
| AC6 other authors | FU9: alice's cat header untouched though the file's copy differs; reported reused; not in `changed`. | Met |
| AC7 all or nothing | FU10 fails at a changed node's tag write after relationship removal and node rewrites already ran in the transaction (asserted non-vacuous), and the graph equals the pre-import state, tag nodes included. FO7/FO8 unchanged. | Met |
| AC8 page | IM9 (counts, changed list before reports, Import and Cancel, nothing sent for real), IM10 ("Nothing would change"). | Met |

**Could the tests pass against a wrong implementation?** Mostly no. FU1 and FU7 use oracles derived from the files, not from the code under test; FU8 checks the actual write log; FU10 asserts the failure came after real writes. The gaps are listed below as non-blocking (the relationship-property `SET` path and the two-other-authors rule have no stack-free test; I checked the first live).

**FO1–FO4 re-aims (story-2 tests), checked one by one:**
- FO1: was "refused, names all 31, dry run refused too, graph unchanged". Now: both dry and real answer 0 to make, 0 to change, 31 unchanged; graph as the first import left it; two change entries. Faithful. The "names each node" part has no analogue once nothing is refused.
- FO2: was "refused, A's graph unchanged". Now: 0 to make or change, A's graph unchanged. Faithful. It drops the old "no change entry" assertion, because an import now always records an entry.
- FO3: was "refused, naming widget alone, not gadget; unchanged". Now: `changed` is exactly `[widget, its key]` (so it still names nothing else), the key is kept, the node is there once, its labels are the file's, and it has the file's tag count. This is weaker than FU1 because it counts tags and doesn't compare properties, but FU1 covers that exhaustively. Acceptable.
- FO4: was "a placeholder counts: refused". Now: the placeholder is named as changed with its key, keeps its key, and takes the file's labels and tag count. Faithful.
- FO5–FO9 are untouched apart from FO7's comment.

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] Behaviour beyond the story is logged in `## Deviations` and is consistent with the Approach: `relationships-changed`, `counts.relationshipsChanged`, the scope rule for `no-longer-in-file`, and the two-other-authors rule. None of it is scope creep. `propertyTreesOf` moved into `export/_scope.js`, and the export suites still pass.

## ADR adherence (the story's Approach stands in)
- [x] Files match the Approach: `import/file.js` and `_file.js`, `ImportFromFile.jsx` and `importFile.mjs`, `docs/TAPESTRY_GRAPH_FILE.md`, the catalog row, and BIBLE §6/§11. Plus the shared `export/_scope.js` move, which is logged.
- [x] Single transaction kept. The plan is re-read inside it after the concept lock. A node that arrives mid-import refuses `already-here`. A node that disappears mid-import fails the `made !== rows.length` check and rolls back.
- [x] No new dependencies.

## Concept-graph integrity
- [x] Handles/addresses stay `kind:pubkey:slug`. The SBA pubkey is resolved at runtime (`assistantPubkey()` → `getOwnerAssistantPubkey`, unchanged from story 2). No 64-hex literal was added. The Playwright stand-ins are sha256-derived.
- [x] No concept definitions changed, so no firmware reinstall is needed.
- [x] N/A (`/summaries` orientation): this is operation code, and nothing in it re-derives from BIBLE.

## Things tests can't catch
- [x] No secrets; no `console.log`/debug; no commented-out code; the word "kernel" appears in none of the changed files.
- [x] Cypher injection: labels come from the validated `LABELS`, property names from `KEEP_PROPERTIES`, and relationship types are checked `^[A-Z][A-Z0-9_]*$`, including `removeRels`' types read from the graph (`import/file.js:346`).
- [x] Nothing is signed or sent. No nostr publish path was added, and live, strfry held the same events before and after.
- [x] Deletes are confined to `HAS_TAG` tag nodes of changed own nodes (`import/file.js:335`) and to relationships between two held file nodes with at least one own end (`_file.js:317`). No node delete was added.
- [x] Concurrency: as story 2, plus the in-transaction re-plan. Story 2's known limit 4 (the lock matches nothing on an instance with no firmware) still applies. Two concurrent updates on such an instance would more likely fail and roll back than interleave, so it is not made materially worse.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.

## Product-guide adherence
N/A: the story doesn't trace to a PRD.

## Findings

### Blocking
None.

### Non-blocking
1. **`src/operations/catalog/import/file.js:313-340` — an own node that carries a letter keeps it after being changed.** `updateNodes` rewrites the kept properties, labels and tags but leaves `id`, the `NostrEvent` label and `created_at` as they were. After an update, the local relay's letter for that node describes the old version until the next `export nostr` signs a new one, and relay-reading surfaces show the old one. Neo4j holds the right data: the event-update guard turns away a letter the node holds, so the old letter doesn't overwrite it. This matters most in the sharing use, because a receiving instance's firmware nodes installed by today's install are signed. BIBLE §6 line 383 says "Its nodes have no letter", which is true of made nodes but not of changed ones. Optional: a sentence in `docs/TAPESTRY_GRAPH_FILE.md` and §6, or a ledger row.
2. **No stack-free test of the relationship-property update path** (`import/file.js:386`, `SET r = x.props`; `counts.relationshipsChanged`). It is AC3's "properties are set to the file's". I verified it live on real Neo4j: the properties became exactly the file's and the integer was kept. Optional: an FU case.
3. **No test of the two-other-authors relationship rule** (`_file.js:299,317`; Deviations "Relationships between another author's nodes"). The fixture has only one other-author node, so FU5's "another author's two aside" is never exercised.
4. **No direct test that `graphContext` alone doesn't count as a change** (`_file.js:250`, Deviations). The live "back into the instance that made it" run came out 11 unchanged, which is consistent with it.
5. **`ui/src/pages/tapestries/ImportFromFile.jsx:45,141` — the summary line is in the future tense after the import too** ("to create, to change…"), and its "Nothing would change" line can sit beside a `no-longer-in-file` group. Cosmetic.
6. **`BIBLE.md:383` still says "each `{{KEY:…}}` the new node's key".** §11 (line 633) was updated to "the node's key here". Doc nit.
7. **`test/operations/import/file-overlap.test.js:47` — the suite's name is still "nothing already here".** Its header and tests were re-aimed. Nit.
8. **Comparison is by exact stored form.** A tag stored by another write path with an empty-string `value1`…`value4` (the import's `tagRows` writes `null`) would read as "changed" on every import. That is extra work, not wrong data. I saw no case in the live run, where nodes made by `create-element` and by the import compared equal.
9. **Story 2's known limit 2 (a reused node with no `tapestryKey`) changes shape but isn't worse.** `keysOf` (`import/file.js` `keysOf`) now gives such a node a minted key instead of `null`, so the dry run no longer shows "null" links. The real import still fails and rolls back, at `writeRels`' count check, with an unworded error.

### Harness friction
1. Gate run records live under each worktree's `tmp/gate-runs/`, so removing a clean comparison worktree removes the record its `gate:status` line points at. The Implementer copied theirs into the scratchpad; I kept only the failing-suite lists. A note in the README's "Running and reading the test gate" section about copying the records out before removing the worktree would help.

## Verdict
**PASS**

Every must-hold the operator set holds, by test and by my live run on real Neo4j:
- an update leaves each own node with exactly the file's labels, kept properties and tags;
- keys are kept, and links from inside and outside the file still resolve;
- relationships among the file's nodes match the file, and outside ones are untouched;
- nothing is deleted except replaced tag nodes and relationships the file no longer has;
- other authors' nodes are never changed;
- a mid-update failure rolls back completely;
- nothing is signed or sent;
- there is no hardcoded assistant pubkey and no "kernel".

The whole gate shows no suite failing only with the change. The FO1–FO4 re-aims are faithful. The findings above are edge cases or test and doc gaps outside the three-person sharing use, so none blocks.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. **Not done by me:** the caller's instruction for this review was not to edit the story's Status or links, and not to commit. Left to the caller.
- [ ] Completion detection: left to the caller, along with the commit.
