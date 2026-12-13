# Review: Story 127, each concept's Properties Set is a real set

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-12
**Diff:** `git diff 4a3b204eb..HEAD` on `A10.86-properties-set-real-set`: the story (`2b01d85d2`), the ADR (`ea759365d`), the failing tests (`dacd2db59`), the Tester's corrections after implementation (`354e17698`), the code (`e99464662`). `4a3b204eb` is staging.

## Quality gates (run by the reviewer, not trusted)

- [ ] `npm test`: not run. On this Mac the `tapestry` container is a live instance, so the full gate isn't run here; the pull request's CI runs it. No `npm run gate:status` line exists for this review.
- [x] A scoped gate, each suite alone through the safe wrapper (stubbed `curl` and `docker` first on PATH, a dead conf, dead endpoints, `TAPESTRY_CONTAINER` unset): 238 suites in one sequential run, `…/a1086/runall.sh …/a1086/review1/b1 <suites>` (summary in `review1/b1/summary.txt`), then `test/operations.test.js` alone, `runall.sh …/review1/b2 test/operations.test.js`, never beside the suites under `test/operations/`. **Batch 1: 238 suites, every exit 0; 234 print a count: 3,814 passed, 0 failed, 30 skipped.** The other four print no count line under `node <file>`: `tapestry-explorer-concept-lib` (24 passed, 0 failed) and `tapestry-explorer-concept` (28/0) print theirs in another form, and `brains-launcher-repo` (47/0) and `tapestry-key-put-await` (3/0) export `run()`, so they were run again through it with `safe-run.sh -e`. **`test/operations.test.js`, which also runs all 222 suites under `test/operations/`: 3,574 passed, 0 failed, 20 skipped, exit 0.** No log has a `safebin:` line, so no suite reached `curl` or `docker`. The known Mac-only failures didn't appear: `describe-node` passed 18/0; `safe-to-merge-check` and `router-stream-limit-on-connect` weren't in the list. The list is every suite the diff changes (18), every suite under `test/` whose source names a changed file, function or helper, or a helper that does (`_concepts`, `_properties`, `_sets`, `derivers/set`, `tapestry-derive`, `_migrations`, `lifecycle/migrate`, the changed graph operations, `graphFake`, `propertiesSetGraph`, `lifecycleFakes` and the 53 helpers that name any of them), and `openapi-coverage`, `external-cli`, `admin-action-sweep`, `schema-save-finds-the-right-header`, `gate-result-record` and `help-matches-answers`; `event-tagging-firmware-seed` left out (it reads a live URL). The suites the story changed: create-concept 48/0, add-property 20/0, remove-property 11/0, update-property 14/0, set-schema 12/0, create-set 36/0, link-set 33/0, unlink-set 22/0, loops 27/0, move-element 45/0, delete-concept 58/0, element-schemas 16/0, export nostr-letters 12/0, lifecycle properties-sets-are-sets 23/0, seed-firmware-target 36/0, migrate 34/0, status 10/0, word-over-concepts 20/0; and graph-fake 37/0, help-matches-answers 24/0, openapi-coverage 13/0, external-cli 55/0, admin-action-sweep 9/0, schema-save-finds-the-right-header 26/0, gate-result-record 34/0.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations, before this file was written.
- [x] One probe outside the suites, for finding 1 (`…/a1086/review1/probe/lmdb-probe.js`), run through the same wrapper with the store and the driver stubbed in memory.
- [ ] Nothing was run against Neo4j. The migration's Cypher was read, and run only on the test engine.
- _Lint, typecheck, build: not configured._

## Spec adherence

- [x] **AC1 (a new concept).** create-concept makes the Properties Set with `Set` in its CREATE (`create-concept.js:128-130`) and calls `alignPropertiesSet` after word's link (`:153`), which links it from property's superset and makes the primary property an element. CC2, CC46, CC47.
- [x] **AC2 (adding and removing properties).** Every property write runs `commit`; `commit` locks the Properties Set and aligns it with the tree as written (`_properties.js:905-908`), answers `propertiesSet` and records `properties-set-aligned` (`:984-986`). A removed property takes its link with it (`DETACH DELETE`). The no-op paths (`already-exists`, `unchanged`) also run `commit`, and `remove-property`'s repeat answers `propertiesSet: null`. AP16-AP20, RM9-RM11, UP12-UP14, SS11, SS12.
- [x] **AC3 (existing concepts).** The fifth migration covers firmware's concepts and the instance's own (assistant-authored headers and Properties Sets), leaves out and counts the three kinds, batches 200 to a statement, locks before it reads, and reads as applied on a second run. PM0-PM15, PM18-PM20. Its cache refresh can destroy LMDB content (finding 1).
- [x] **AC4 (a valid LMDB entry).** SC15, SC16, PM16 hold the entry against firmware 1.0.0's word schema. PM16 starts from an empty store, so it doesn't see finding 1.
- [x] **AC5 (the graph's rules hold).** PM17, PM17a, PM17b; the `properties-set` refusal on create-set, link-set, unlink-set and move-element (CS36, LS33, UL22, ME46); delete-concept takes the new links (DC57).
- [x] No behaviour added beyond the story.

## ADR adherence

- [x] Decisions 2 to 6, 8, 9 and 10 are built as written, with the three recorded deviations (below).
- [ ] **Decision 1** names one helper pair that "create-concept, commit and the migration all use". The migration uses its own statement instead (deviation 1). See finding 3.
- [ ] **Decision 7**'s text and the ADR's Consequences disagree; the code follows the Consequences (deviation 3). See finding 4.
- [x] **Decision 5:** nothing under `src/firmware/` or `firmware/` changed; `conceptNodes`' nodes and wiring are as before, and only its answer gains `propertiesSet`, which `target.js:298` doesn't read. ST35 pins the target's Properties Sets and digest, ST36 the answer.
- [x] No new dependency. No new lint, typecheck or build tooling (one `eslint-disable-line` comment, finding 6).
- [x] The four amendments (0016 Amendment 8, 0018 Amendment 6, 0028 Amendment 7, foundation/0003 Amendment 4) only append, each saying the text above stays as written.

### The three recorded deviations

1. **Two code paths for "in line".** Acceptable as a departure: the per-concept helper runs on statements the operation fakes already run, and the batch statement is what Decision 6's batching and lock-before-read need. But the two paths already judge differently in small ways (the batch's extras count includes `GraphChange` nodes and non-`TapestryNode` ends that the helper's `HELD_STATEMENT` leaves out; the loop test reads `$above` from the survey, outside the batch's transaction). The ADR should say so (finding 3).
2. **create-concept labels the Properties Set in its CREATE.** Acceptable; Decision 2 asks for the label, not for a separate statement. No amendment needed.
3. **The set deriver keeps its own list only when it holds a type beyond word, superset and set.** Acceptable, and the right reading: SF33 pins a firmware superset's order, and the Consequences already say only such sets change. Decision 7's text still says every list of strings is kept in its order (finding 4).

## The seven test corrections in `354e17698`

Each was checked against the diff, the code and ADR 0127. None weakens a judge.

1. **graphFake's label write.** Narrow: one node found by `tapestryKey`, labels added, a `RETURN count(n)` at most, and nothing else; any other `SET n:Label` statement still throws. Its log kind is `label`, so the DC and DS suites that ask whether every statement read still see a write. Legitimate.
2. **AP3.** Now requires exactly two `HAS_ELEMENT` edges into the new property, property's superset and its concept's Properties Set. That is ruling 1a; stricter than "contains", not weaker. Legitimate.
3. **PM7.** Leaves out `tapestryJsonUpdatedAt` only, and only on Properties Sets, the nodes the cache refresh derives; it now names any other changed property. Legitimate.
4. **PM17b.** The failure message only. Legitimate.
5. **LS31 and LP23.** The counts rise by the two `isPropertiesSet` reads. LP23 also checks that the two added statements are those reads; LS31 checks the count alone (finding 7). Legitimate.
6. **UL22.** Split into one harness run per graph fake, as the harness requires; the assertions are unchanged. Legitimate.
7. **EL6.** Allows exactly the Properties Set's `HAS_ELEMENT` to each node of pet's property tree (read from the exporting graph) to be missing after the round trip. ADR 0127's Consequences ("Export") and Out of scope say letters carry no `HAS_ELEMENT`. It asserts the tree has more than one node, and every other relationship is still required. Legitimate.

## Concept-graph integrity

- [x] No hardcoded SBA pubkey: the assistant is read through `K.assistant()`; firmware addresses through `K.firmwareUuid`. A grep of the diff finds no literal.
- [x] Protected paths unchanged: `git diff --stat 4a3b204eb..HEAD -- src/operations/rules src/operations/brain-rules src/firmware firmware docs/GRAPH_RULES.md src/operations/catalog/lifecycle/_seed.js` is empty. `_seed.js`'s `refreshCache` is called, not changed.
- [x] Firmware reinstall: none needed. No concept definition changes; the ADR's Consequences say so.
- [x] **BIBLE §30 in the graph:** the migration and the alignment only `SET` a label and `MERGE` relationships; extras are counted and kept (PM7, PM8). **In the LMDB, no:** finding 1.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code. The new operation text names no task id and no person (grep of the added lines under `src/`, `clients/` and `docs/`).
- [x] **The migration's plan on a large graph.** It reads every concept header once (`MATCH (h) WHERE h:ConceptHeader OR h:ListHeader`, the shape word-over-concepts' survey already sends from `lifecycle status`), walks the nodes above property's superset once, and judges the Properties Sets 1,000 to a statement by `tapestryKey`, each tree walked from its primary property. Nothing scans the whole graph's nodes. Finding 8 is a small cost note.
- [x] **Concurrency between `commit` and the migration.** Both lock the Properties Set before they read what it holds, so their `MERGE`s are serialised and no link is doubled or missed. A deadlock is possible (finding 5); Neo4j detects it, nothing is lost.
- [x] Refusals: each `properties-set` check sits beside `not-a-set` / `not-a-parent`, before `different-concepts` and `not-empty`, as the test plan assumes.

## House rules check
- [x] Concept Graph API authority respected; no new tooling.

## Findings

### Blocking

1. **`src/operations/catalog/lifecycle/_migrations.js:711` — the migration's cache refresh removes each changed Properties Set's LMDB entry before deriving it again, which can destroy the only copy of its JSON.** `refreshCache({ json: done, records: [] })` puts every changed set on seed-firmware's `json` list, which `_seed.js:728` handles with `store.remove(key)` before `deriveByKey`. seed-firmware uses that list for nodes whose json tag it has just rewritten; this migration rewrites no json tag. The set deriver's base is the existing entry (`derivers/set.js:31-33`), else the json tag; a json tag offloaded by the old `offload` routes is `lmdb:<the node's own key>`, which resolves through the same entry. So for an offloaded Properties Set the remove deletes the only copy of its JSON, and the derive rebuilds it from nothing. Probe (`…/a1086/review1/probe/lmdb-probe.js`, an entry holding a `set.description` that exists nowhere else, json tag `lmdb:<key>`): with `json: [key]` the description is gone and `wordTypes` is `["word","set"]`, losing `propertiesSet` too (Decision 7's point); with `records: [key]` both are kept. Even without an offload, it throws away whatever the entry held beyond the json tag. This breaks the migration's "deletes nothing" claim and BIBLE §30's rule for values the LMDB holds that exist nowhere else. Asked change: pass the changed sets as `records` (`{ json: [], records: done }`), and add a test that seeds the store with an entry for an owed Properties Set (one with an `lmdb:` json tag, one with an extra section) and holds that its content survives `apply`.

### Non-blocking

2. **`src/operations/catalog/graph/_properties.js:905-908` and `_concepts.js:967-999`** — `commit` aligns the concept's Properties Set whoever wrote it, while the migration leaves another author's Properties Set out as their claim (`_migrations.js` `surveyProps`). An own concept with another author's Properties Set is rare, but the two paths should agree. Optional: skip, or answer null, when the Properties Set isn't the assistant's.
3. **ADR 0127 Decision 1** — append an amendment recording deviation 1 (the migration runs `ALIGN_PROPERTIES_SETS` and `propertiesSetState`, not `alignPropertiesSet`; `alignPropertiesSet` takes `tree` from its caller), and either make the two extras counts agree or say they differ.
4. **ADR 0127 Decision 7** — append an amendment recording deviation 3, so the decision says what the Consequences and the code do.
5. **Concurrency, `_migrations.js:690-713`.** A property write locks the header, merges its new property under property's superset (locking that node), then locks the Properties Set; a migration batch locks up to 200 Properties Sets, then merges from property's superset. Run together they can deadlock. Neo4j aborts one: the property write's `executeWrite` retries, but the migration's auto-commit statement doesn't, so the run fails and has to be run again (each batch is idempotent, nothing is lost). Optional: say so in the migration's words or retry a transient error per batch.
6. **`src/operations/catalog/graph/_concepts.js:967`** — `header` is unused, held only by an `// eslint-disable-line no-unused-vars` in a project with no ESLint. Optional: drop the parameter or the comment.
7. **`test/operations/graph/link-set.test.js:680`** — LS31 checks that the count rose by two but not that the two are the `isPropertiesSet` reads, as LP23 now does. Optional: the same check there.
8. **`src/operations/catalog/lifecycle/_migrations.js:611`** — `PS_HEADERS` returns every author's headers so it can count `other-author`; on an instance holding many imported list headers that is the plan's largest read, and every one lands in `leftOut['other-author']`. Optional: count others in Cypher. Also `describeProps` (`:719`) counts only `labelled` in its first sentence, so a set that only lacked links isn't in "Made N".

### Harness friction
1. Suites that export `run()` instead of running themselves print nothing under `node <file>`, so the scoped driver's summary line is empty for them; they were run again through their `run()` export (see the gate line).

## Verdict
**CHANGES_REQUESTED**

One blocking finding: the migration's cache refresh can delete LMDB content that exists nowhere else (finding 1). Everything else matches the story, the ADR as its rulings read and the test plan; the graph writes keep everything, firmware's target is untouched, and the seven test corrections are legitimate. The fix is one argument and one test.

## Round 2

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-12
**Diff:** `git diff 0bbf65ac1..HEAD`: ADR 0127 Amendment 1 (`033724c5a`), failing tests for round 1's findings (`8f409a1da`), the fixes (`c8bee938f`). `git diff 4a3b204eb..HEAD` was skimmed again for regressions in the areas the fixes touched (`_migrations.js`, `_properties.js`, `_concepts.js`, `add-property.js`, `migrate.js`, the catalog doc).

### Round 1's findings

1. **Blocking, the cache refresh removing LMDB entries: resolved.** `_migrations.js:741` now calls `refreshCache({ json: [], records: done })`, and `_seed.js:728` removes an entry only for a key on `json`. The round-1 probe was run again: `json` mode still loses the description and `propertiesSet`, while `records` mode (what the migration now passes) keeps both. PM21 checks this end to end through `apply`, with cat's json tag `lmdb:<its own key>` and bird's entry holding a section only the store has. The test plan records PM21 failing against the old code, with the same symptom as the probe (`wordTypes: ["word","set"]`, description gone). It is a legitimate judge.
2. **`commit` aligning another author's Properties Set: resolved.** `_properties.js:907` aligns only when `st.propertiesSet.author === inst.ta`. `author` is read from the node's `pubkey` (`:690`). create-concept writes its Properties Set with `pubkey: ta` (`create-concept.js:130`), so new concepts are still aligned (CC2, CC46, CC47 and AP16 to AP20 pass). AP21 sets up another author's set in today's shape and checks that it gets no label, no link and no element, and that `propertiesSet` is null. The catalog row, add-property's description and the `PROPERTIES_SET` schema description all say so. Amendment 1 item 2 matches the code.
3. **The two paths counting extras differently: resolved.** Both batch statements now count only `(e:TapestryNode) WHERE NOT e:GraphChange` (`_concepts.js:924`, `:937`), as `HELD_STATEMENT` (`:957`) does. PM22 (migration) and AP22 (write path, a guard) use the same three kinds of element. Amendment 1 item 1 records the two forms. One small gap remains: nit N1.
4. **Decision 7's text: resolved.** Amendment 1 item 6 records the deriver's rule. Its wording has a nit: N3.
5. **Deadlock between a property write and a batch: resolved.** `writeBatch` (`_migrations.js:699-708`) retries only a `Neo.TransientError*` code, with a 500 ms × try backoff through `system.sleep` (the real system has it, `_system.js:114`), three tries in all (`:609`). Any other error, or the third try's, is thrown again. The real write is an auto-commit `session.run` (`neo4j-driver.js:112`), so a failed try is rolled back and the `MERGE`s are idempotent. PM23 (two batches, each deadlocked once, the run completes with the full counts) and PM24 (three tries then the run fails; a SyntaxError gets one try) are legitimate. migrate's description says "three tries in all". The ADR's wording is nit N2.
6. **The unused `header` parameter: resolved.** It is dropped from the destructure along with the `eslint-disable-line` comment (`_concepts.js:969`). The doc comment says callers may pass it and it isn't read.
7. **LS31: resolved.** LS31 now requires exactly two `IS_THE_PROPERTIES_SET_FOR` reads, one starting from set and one from parent. The test is stricter, not weaker.
8. **`PS_HEADERS` reading every author's headers, and describe's first sentence: resolved.** `PS_HEADERS` filters `h.pubkey = $ta`, and `PS_OTHER_HEADERS` counts the rest in Cypher (`_migrations.js:652`). An own header with only another author's Properties Set still counts as `other-author` in the loop. The two groups don't overlap, and headers with no `tapestryKey` are still skipped on both sides. describe's first sentence counts `report.changed`, every set labelled, linked or given elements. PM25 checks that no row the plan reads names another author's header. PM26 checks the 14-versus-12 count.

### The new tests

PM21 to PM26 and AP21 to AP22 assert what Amendment 1 rules, and none loosens an earlier assertion. The fake system's `fail` option throws before the engine runs, so a failed try writes nothing, as a rolled-back transaction would. `mayCrash` applies only to PM23 and PM24, and PM23 still asserts `!out.crashed`. The only change to an existing test is LS31, which is now stricter.

### Regressions, scope, house rules

- `git diff --stat 4a3b204eb..HEAD -- src/operations/rules src/operations/brain-rules src/firmware firmware docs/GRAPH_RULES.md src/operations/catalog/lifecycle/_seed.js` is empty.
- The diff adds no 64-hex literal, no `console.`, no `debugger`, no TODO and no task id under `src/`.
- BIBLE §30: the fixes delete nothing in the graph, and the LMDB entry is now kept (finding 1).
- The ACs and ADR decisions checked in round 1 still hold. The fixes change only the extras count, the author check, the plan's header read, the retry and the cache-refresh list. Each is covered above, and each suite the story changed passes.

### New findings (all non-blocking)

- **N1 (nit), `_concepts.js:924`, `:937`.** The batch statements count extras by relationship. `HELD_STATEMENT`'s caller counts distinct keys (a `Set`). Two `HAS_ELEMENT` edges from one Properties Set to the same extra, which an older import could leave, count 2 in the migration and 1 in a write. Amendment 1 item 1 says the two paths count alike. Optional: count `DISTINCT e` there.
- **N2 (nit, for the owner's ratification), ADR 0127 line 251.** "retried on a transient error … up to three times" can be read as three *retries* (four tries). The code, migrate's description and PM24 all mean three tries in all. Suggested wording: "tried up to three times in all".
- **N3 (nit), ADR 0127 line 256.** "keeps every entry in its order": `derivers/set.js:117` also puts `word` first and drops duplicates. A precise reading would say so.

### Quality gates (run by the reviewer)

- [ ] `npm test`: not run. The `tapestry` container on this Mac is a live instance, so there is no `npm run gate:status` line; the pull request's CI runs the full gate.
- [x] **Batch:** round 1's 238-suite list, each suite alone through the safe wrapper (`…/a1086/runall.sh …/a1086/review2/b1`). The fixes' diff adds no suite that should join the list: every test file naming `refreshCache`, `PS_HEADERS`, the changed `_concepts`/`_properties` symbols, the catalog doc or the migration is already on it, or is a helper. **All 238 exited 0. The 234 that print a count: 3,822 passed, 0 failed, 30 skipped** (round 1 had 3,814; the difference is the 8 new tests). tapestry-explorer-concept-lib 24/0 and tapestry-explorer-concept 28/0 print their counts in another form. brains-launcher-repo 47/0 and tapestry-key-put-await 3/0 were run through their `run()` export.
- [x] **Story-touched suites:** properties-sets-are-sets 29/0, add-property 22/0, link-set 33/0, unlink-set 22/0, loops 27/0, migrate 34/0, create-concept 48/0, describe-node 18/0.
- [x] **`test/operations.test.js` alone** (`…/review2/b2`): 3,582 passed, 0 failed, 20 skipped, exit 0.
- [x] No log has a `safebin:` line. None of the known Mac-only failures appeared.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations, before this section was written. After it, one expected violation: L1, because the review now ends PASS while the story still reads `Approved`. Setting the story to Done clears it.
- [x] The round-1 LMDB probe was run again in both modes (above).

### Round 2 verdict

**PASS**

Every round-1 finding is resolved, the blocking one included. The fix is the one argument asked for, and an end-to-end test that failed against the old code now judges it. The new tests are legitimate, and the only change to an existing test makes it stricter. The scoped gate is green with no stub hits. The three new findings are wording or edge-case nits, none of which blocks the merge. N2 is worth fixing in the amendment's text before the owner ratifies it.

### After round 2 (2026-12-12)

The owner had the three nits fixed before the review closed:
- **N2 and N3: fixed** in d3508a7b0, as wording in ADR 0127 Amendment 1. "Three tries in all" replaces "up to three times". The deriver line now says `word` goes first and duplicates are dropped.
- **N1: fixed**, test first.
  - PM27 (54fbd6be8) failed against the old statements: the plan counted 2.
  - f0784239e counts distinct nodes in both `ALIGN_PROPERTIES_SETS` and `PROPERTIES_SETS_STATE`, with `reduce` over the list, as a property write counts them.
  - Run alone through the safe wrapper, all pass with no `safebin:` line: properties-sets-are-sets 30/0, add-property 22/0, remove-property 11/0, update-property 14/0, create-concept 48/0, migrate 34/0, status 10/0, word-over-concepts 20/0, loops 27/0, link-set 33/0.

The verdict stays **PASS**.
