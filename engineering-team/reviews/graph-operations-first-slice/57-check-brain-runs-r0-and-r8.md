# Review: Story 57 — `rules check-brain` runs R0 and R8

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-08
**Diff:** `git diff 6f2d24507..2254f1ad1` (five commits on `rules-check-brain`). The commits after it hold the findings' fixes.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/rules/check-brain.test.js`: 15 passed, 0 failed.
- [x] The old rulebook's suites: `firmware-element-sync` 23, `list-rules` 8, `check-not-run` 8, `rules-agent-through-cli` 2, `check` 11, `repair` 16. All passed.
- [x] The reviewer read the diff, the firmware's engine (`check()`), the rule texts, `firmware/active` and `src/firmware/install.js`.
- [x] 40 mutations of the new code, one at a time, each file restored after its run. 16 were killed. 24 survived: 5 change nothing today, 19 are in findings 3 to 7 and Left 5.
- [ ] Nothing was run against a real Neo4j or a real firmware install by the reviewer.

Run by the builder, on the fixed code: `check-brain.test.js` 19 passed, 0 failed. Every file under `test/operations/`: 133 of 133, 1,793 passed, 0 failed, 20 skipped. Before the fixes, at `2254f1ad1`: 133 of 133, 1,789 passed, 0 failed, 20 skipped. The old rulebook's six suites: all passing, with the counts above. `scripts/harness-lint.sh`: clean. The builder made each surviving mutation the findings name again, from the review's description of it, on the fixed code: each now fails the suite, and each file was restored after its run.

## Spec and ADR adherence

- [x] AC1 to AC9 are met by the code as tested.
- [x] AC8: `git diff --stat origin/staging` shows no change under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js`. `loadRules()` reads its own folder (`src/operations/rules/index.js:72`), `graph-rules.js` reads `RULES_DIR` (`:24`, `:292`), `list-rules.test.js` `codeFiles` reads the same folder (`:37`), and `SEED_RULES` is a fixed list. None can see `brain-rules/`. CB13 pins it.
- [x] The meaning matches the engine. R0: the engine reports only a graph with no node, since a node is its identifier; the empty graph as a finding is the engine's own. R8: `!reltypes.has(P)`, an element of a set in the closure of ρ's superset, is what `r8.js` reads.
- [x] The mapping fits today's install. `class-thread-propagation` is an element of the sets `class-threads` and `nostr` in `firmware/active/concepts/relationship-type/manifest.json`, its json holds `relationshipType.alias: IS_A_SUPERSET_OF`, and the header's address is `39998:<assistant>:relationship-type` (`src/api/normalize/firmware.js:240`). R8's read has the shape of `src/firmware/element-sync.js:75`.
- [x] The `order` option can't change `rules check`. `check.js` passes none, so the default `inOrder` runs; `judgeNodes` calls `inOrder` itself. An explicit `undefined` also takes the default. The cursor's shape is the same. CB12 kills both mutations of the default.
- [x] No Loom id, no private note and no new name in the diff. The ADR's status line names two people, as 12 and 20 earlier ADRs do.

## Findings

### Blocking

None.

### Non-blocking (fixed after `2254f1ad1`)

1. R8 took what the LMDB store answered for a json tag as the data, so text held there gave `not-an-instance`. R8 now reads the tag through `_concepts.js`'s `readJson`, as the graph operations do, which parses text. Test CB17, with the store replaced, holding the json as an object and as text. M17d (every reference read as null) is killed.
2. A read of the LMDB store that threw failed the whole check. R8 now catches it: when no other element names π, the item is left unjudged, `json-unreadable`, and lands in `notJudged`; when a readable element names π, π holds. Test CB17. The description and ADR 0057 Decision 5 say so.
3. No test changed a cursor by hand. CB11 now decodes a real cursor and sets `at[0]` to `r1`, then to `nope`, `judged` to -1 and `notJudged` to text: each is `invalid-cursor`, and the cursor made again unchanged is taken. M25, M25b and M25c are killed.
4. No test needed R0's `ORDER BY`. CB4 now makes nodes whose ids' text doesn't rise in the order they were made (9, 10, 98, 99, 100), and asserts the findings come by the text, in one call and in pages of 2. M7 is killed: the walk refuses a scan whose subjects don't rise.
5. No test ended a scan on a full read. CB11 now runs the walk one item a read, and with reads the size of R0's nine items. M10 and M17 are killed.
6. The uniqueness rule's match was half tested. CB5 now has a `NODE_KEY` rule on `TapestryNode.tapestryKey`, which holds the keys, and a rule of the same names on relationships, which doesn't. M4 and M5 are killed.
7. Smaller gaps, each a surviving mutation, now each killed:
   - A cursor passed back with `rules` named `r8, r0` after `r0, r8` carries on (CB11). M28.
   - A node at ρ's address without `ConceptHeader` is `no-concept`, and a first hop to a node without `Superset` is `not-an-instance` (CB7). M14 and M17c.
   - The cursor's fingerprint is pinned: `scopeOf(['brain-rules-1', 'graph', <the 15 names>])` (CB11). M18 and M18b.
   - Each scan alone: R0 refuses an element id whose text encodes more than `:`, and both scans throw over a concept, a node or no scope (CB16). M11 and M11c.
   - CB2 records the `order` the command hands the walk and checks it keeps `r9` before `r10`. M26.
8. The description didn't say what R0 leaves out. It now says R0 doesn't yet list keys two nodes already share, and that a node with a key and no `TapestryNode` label is outside the uniqueness rule's reach. ADR 0057's Consequences point at ledger row `2026-12-08-r0-lists-no-shared-keys`, which holds the read for shared keys; that read was not run against a real database.
9. R8's `no-concept` message now says a concept header without the label `TapestryNode` isn't seen, and that R0's findings come first. CB7 checks it.
10. R8's walk had no upper bound. It now reads `IS_A_SUPERSET_OF*0..12`, as deep as the install's own class thread reads go, and ADR 0057 Decision 5 says so. CB19: π 12 sets below ρ's superset holds, 13 sets below is `not-an-instance`. The builder ran it after the review on a throwaway Neo4j 5.26 (ADR 0057, Measured): depth 12 holds, depth 13 is found, and a loop back up the set tree ends.
11. The comment on the walk's `order` wraps at 120 again, as does the module header's line for `walk`.

The team asked for one change beside the findings: R8 kept its own copy of the firmware lookup. It now finds ρ through `_concepts.js`'s `firmwareUuid('relationship-type')` and the relationship types through its `rel()`, so a change in how firmware's nodes are found reaches R8 too. R0 and `index.js` build no firmware address. CB18 replaces `firmwareUuid` and checks R8 looks where it says, and can't run when it gives no address. ADR 0057 Decision 5 says so.

### Left

1. R0's read of keyless nodes scans every node and sorts for each read of 500 (`r0.js`, `scan`). On a large graph with many keyless nodes one call makes up to 40 such reads before the item limit. The ADR says no timing was taken. The time limit stops the call between reads, and a single read can pass it.
2. The ADR's Measured section used graphs of a few nodes. No run of R8 against a graph that `lifecycle seed-firmware` made is recorded. Finding 1 is where that would show; the LMDB branch is covered only by the replaced store in CB17.
3. A cursor isn't signed, here as in `rules check`. A caller can set `judged`, `found` and `notJudged` to any counts of the right shape. The subject in a place only moves where the scan starts: R0's read takes it as a parameter, and no text from a cursor reaches a query.
4. `complete` can't be true while a rule is unbuilt, so its `notJudged` and last-page terms (M24, M27) can't be tested through the operation yet. R8's unjudged answer when ρ has no address (now `no-address`, M17b) is behind `canRun` and is also unreached.
5. Five surviving mutations change nothing today: M8 (`<=` where R0 checks room for the graph item: with a full read there is no room left), M9 (an R0 subject has one finding, so a page never fills inside one), M20 (no rule runs over a node, so no cursor is made there), M24 and M27.

### Harness friction

1. The fake Cypher engine doesn't run `SHOW CONSTRAINTS`, so the suite answers it by hand, and it answers nodes in the order they were made, which hid finding 4.

## Verdict

**PASS WITH FIXES**

## On PASS

- [x] Story `**Status:**` flipped to `Done`, the fixes above being made. They haven't been read by a second reviewer, and the pull request's CI is still to come.
