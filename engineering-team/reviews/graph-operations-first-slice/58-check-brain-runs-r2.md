# Review: Story 58 — `rules check-brain` runs R2

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-08
**Diff:** `git diff origin/staging..d1511876b` (three commits on `rules-check-brain-r2`). The commits after it hold the findings' fixes.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/rules/check-brain.test.js`: 28 passed, 0 failed.
- [x] The old rulebook's suites: `firmware-element-sync` 23, `list-rules` 8, `check-not-run` 8, `rules-agent-through-cli` 2, `check` 11, `repair` 16. All passed.
- [x] `scripts/harness-lint.sh`: clean.
- [x] No suite changes `process.env` at load. Each of the seven suites above was required in a fresh process and `JSON.stringify(process.env)` compared before and after: the same for each.
- [x] The reviewer read the diff, the firmware engine's `check()`, the F1 table's R2 row, `firmware/active/concepts/relationship-type/`, the walk in `catalog/rules/_rules.js` and the old entry `relationship-type-allowed.js`.
- [x] 45 mutations, one at a time, each file restored after its run: 25 in `r2.js`, 16 in `_rho.js`, 3 in `r8.js`, 1 in `index.js`. 28 were killed. 17 survived: 8 are in findings 3 to 5, 9 change no answer today (Left 4).
- [x] R2 run alone with a stubbed read, for the cases findings 1, 2 and 5 name.
- [ ] Nothing was run against a real Neo4j by the reviewer. ADR 0058's Measured is the builder's.

Run by the builder, on the fixed code: `check-brain.test.js` 28 passed, 0 failed (the fixes add assertions to CB11, CB13, CB17 and CB21 to CB27, and no new case). Every file under `test/operations/`: 133 of 133, 1,802 passed, 0 failed, 20 skipped. The old rulebook's six suites: all passing, with the counts above. `scripts/harness-lint.sh`: clean. Required in a fresh process, `check-brain.test.js` leaves `process.env` as it found it. The builder made each surviving mutation findings 3 to 5 name again, from the review's description of it, on the fixed code: each now fails the suite, and each file was restored after its run. The code as it stood before findings 1, 2 and 6 were fixed, made again the same way, fails the new assertions too.

## Spec and ADR adherence

- [x] AC1 to AC9 are met by the code as tested.
- [x] AC8: `git diff --stat origin/staging..HEAD` shows no change under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js`.
- [x] The meaning matches the engine. Its R2 takes the type of every triple and reports each one outside `instances(ρ)`, the elements of the sets in the closure of ρ's superset. `r2.js` judges each type `db.relationshipTypes()` lists that some link has, against the aliases `_rho.js` reads from those elements. The F1 row says the old entry was narrower and let eleven types pass; `SOFTWARE_MADE` holds the same eleven as `relationship-type-allowed.js`'s `CODE_MADE` (`:22`), and R2 passes none.
- [x] "Types in use" is the middle nodes of today's graph. Every link in Neo4j is counted, among them links between nodes with no tapestryKey (`FOLLOWS` between users), which fits R0's reading that every Neo4j node is a node of the brain.
- [x] `HAS_TAG`, `AUTHORS` and `REFERENCES` are declared by firmware v1.0.0: its relationship type concept holds 14 aliases, these three among them. The types the graph operations write and firmware doesn't declare (`PROVIDED_THE_TEMPLATE_FOR`, `IMPORT`, `SUPERCEDES`) are three of the eleven. A search of `src/` for types written in Cypher found 25: the 14 declared and the eleven. None is missed.
- [x] R8 answers as before. `_rho.js` holds R8's two reads, `aliasOf` and the two `canRun` reasons word for word; the only change is a `Set` where a list was. CB6 to CB8 and CB17 to CB19 pass unchanged, and three mutations of `r8.js` after the move were killed.
- [x] Order and paging. Items come by the subject's text through the old rulebook's `pagedKeys`, which sorts as the walk's `byKey` does. CB25 checks names with a backtick, a space, `:`, `+` and a non-ASCII letter, in one call, in pages of 1 and two a read. CB11 takes a cursor through R0, R2 and R8 in pages of 2. The command hands the walk the list's order, so R2 runs between R0 and R8.
- [x] The two statements the builder made don't clash. `cannot-run` is for a concept that has no address: no assistant key, or no `relationship-type` in the active firmware's manifest (`_rho.js:71`). "ρ's header gone, 19 types `not-declared`" is the other case: the address is known and no header is at it in the graph (`_rho.js:49`, `r2.js:79`). The story says both (AC7, AC4), and CB24 and CB27 test them.
- [x] No Loom id, no person's name and nothing from private notes in the diff.

## Findings

### Blocking

None.

### Non-blocking (fixed after `d1511876b`)

1. A json held in the LMDB store and not found there reads as "declares nothing". `_rho.js:31-40`: only a read that throws is `UNREADABLE`. `readJson` answers null for an `lmdb:` reference the store has no entry for, and `aliasOf` turns that into null. With a stubbed read and `store.get` answering null, `declared()` gave `{ found: true, aliases: [], unreadable: false }`. On an instance whose store lost entries, or a graph restored without it, R2 then reports every type in use as `not-declared`, `HAS_TAG` with its thousands of links among them, and each finding's way on offers taking the links out. R8 has the same gap since story 57, with one finding. Fix: in `aliasOf`, when `raw` starts with the store's prefix and `readJson` gives null, return `UNREADABLE`; add to CB26 a store that answers null for the declaring element, expecting `json-unreadable`; say so in ADR 0058 Decision 3. Fixed: `aliasOf` now returns `UNREADABLE` when `raw` starts with `lmdb:` and `readJson` gives null: no entry, or none that reads as json. CB26 has a store that answers null for the declaring element: the type is `json-unreadable`, the four declared types judged. CB17 has the same for π's element: π is `json-unreadable`. ADR 0058 Decision 3, AC6, the declaration's description and R8's header say so.
2. With ρ's header missing, the way on is the wrong one. `r2.js:119-122` gives every finding the same `choice`: declare the type as an element of the relationship type concept, or take its links out. When `got.found` is false the concept isn't there to add to, and the message already says so (`r2.js:79`). Fix: when `!got.found`, a `wayOn` that says to install the firmware again, as R8's does (`r8.js:22`), and a `why` without the choice between declaring and taking out; CB24 asserts it. Fixed: With `got.found` false, `choice` is `NO_CONCEPT`: `why` is "rules check-brain only reports.", and `wayOn` says to install the firmware again (`lifecycle seed-firmware`), which puts back the concept and the types it declares. CB24 asserts it for each of its three cases. ADR 0058 Decision 3 says so.
3. An example's direction and a keyless end are untested, and a keyless end can't be found. `r2.js:70-72`. Swapping `from` and `to` (M9) passes the suite, as does an empty text for an end with no key (M10). For `FOLLOWS`, `MUTES` and `REPORTS` the ends may have no tapestryKey, and the message then reads "a node with no key to a node with no key". Fix: return `elementId(a)` and `elementId(b)` beside the keys and name a keyless end by it, as R0 names one; in CB21 assert the text `<a's key> to <b's key>`, and add a link between two keyless nodes. Fixed: The examples' read returns `elementId(a)` and `elementId(b)`, and an end whose tapestryKey is missing, `''` or `{}` (R0's reading of no key) is "the node with element id <id>". CB21 asserts `Links of it: <a's key> to <b's key>; <a's key> to <b's key>.`, and a `FOLLOWS` link from a node with no tapestryKey to one with `{}` names each by its element id, from then to. M9 and M10 are killed, and so is a mutation that drops the `{}` case.
4. `has(SOFTWARE_MADE, type)` is untested against an inherited name. `r2.js:80`. With `type in SOFTWARE_MADE` (M8) the suite passes, and a type named `constructor` or `toString` would get "The software writes it: function Object() …". The code is right. Fix: add `constructor` to CB23's types and assert its message names no maker. Fixed: CB23 adds `constructor` and `toString`, and asserts neither message names a maker. M8 is killed.
5. Smaller gaps, each a surviving mutation.
   - `r2.js:76`: no count of 1,000 or more is tested (M11, `String(count)`). One assertion on `1,000 links` in CB21.
   - `r2.js:82`: "A link" against "Links" is untested (M19).
   - `r2.js:106`: `violations` reading `rho.handle()` where it reads `self.handle()` (M23) passes: CB27 replaces `handle` only on the way through `canRun`. Call `violations` with `handle` replaced.
   - `_rho.js:48`: the header found without the label `TapestryNode` (R16, `(h {uuid: $handle})`) passes. R8's message says such a header isn't seen. CB14's patterns look for `tapestryKey`, and this lookup is by `uuid`. Add a header with `ConceptHeader` and no `TapestryNode` to CB24, expecting each type `not-declared`.
   - `_rho.js:54`: the tag's `{type: 'json'}` (R6) can go: the toy's type nodes have one tag each. A real element has several. Give the toy's type nodes a second tag whose value is an `lmdb:` reference the replaced store throws on.
   Fixed: CB21 asserts `1,000 links have the type LIKES` (M11), and `A link of it:` for one link and `Links of it:` for two (M19). CB27 calls `violations` with the rule's `handle` replaced and expects `no-address` (M23). The toy takes `headerNode: false`, a header with `ConceptHeader` and no `TapestryNode`, and CB24 expects each type `not-declared`, its message saying the graph declares no type (R16). CB26's declaring element has a second tag, `d`, whose `lmdb:` reference the replaced store throws on, beside a type nothing declares: that type is a finding and nothing is unjudged (R6). The second tag is in CB26 alone, where the store is replaced; in other cases the real store would be opened.
6. A cursor made before this story skips R2. `check-brain.js:18,100`: the fingerprint is `brain-rules-1`, the scope and the names asked for, and the same before and after R2 was built. A cursor that stopped at R8 on the old code is taken by the new code and carries on at R8, so R2 never runs and `notRun` doesn't name it. It needs a check that spans a deploy. Fix: put the names of the built rules in the fingerprint, or raise the version with each rule built. Fixed: `CURSOR_VERSION` is `brain-rules-2`, and its comment says it is raised with each rule built. CB11 pins the new fingerprint, and a cursor with the `brain-rules-1` fingerprint, stopped at R8, is `invalid-cursor`. ADR 0058's Consequences say so. Fixed, it needs no ledger row.
7. `r2.js:51` requires `../rules`, the old rulebook's folder, for `subjectOf`, `subjectText` and `pagedKeys`. It is the first file of `brain-rules/` to do so, and `index.js:15-17` says the folder stands apart from that one. Nothing joins the old rulebook by it, and the walk already takes the same helpers from there. When the old rulebook goes these three move with the walk; ADR 0058 Decision 2 should say so, or `_rules.js` should hand them on. Fixed, a third way: R0 and R8 already make their own subject text and page. R2 now does too: `textOf` writes `type=<encodeURIComponent(type)>`, and `pagedTypes` sorts as the walk's `byKey` does and cuts to the page. No file of `brain-rules/` requires `src/operations/rules/`, and CB13 checks it. The walk still refuses a scan whose subjects don't rise, so a drift from its order fails the call. ADR 0058 Decision 2 says so. Of the new code's mutations, dropping the sort, the page's limit, the encoding or the `after` test fails the suite; two survive and change no answer today, as M14 and M16 do: `>` for `>=` on an inclusive page, and dropping the filter of a type that isn't text. Fixed, it needs no ledger row.

### Left

1. Cost: one call of `violations` makes two reads for ρ, then two for each undeclared type in the read: a count, which Neo4j answers from its count store, and two examples. No read grows with the number of links. The walk hands `violations` up to 500 types a read whatever the page's limit, so paging N undeclared types one finding at a time makes about N² small reads. With the 19 types of the ADR's run that is under 400. The time limit is looked at between reads, not inside one.
2. A type with no link that nothing declares is `json-unreadable` when the store throws, since Decision 3 looks at the store before the count. Counting first would leave it out.
3. The fake engine's `CALL db.relationshipTypes()` and its doubled backtick are tested only through CB20 to CB28.
4. Nine surviving mutations change no answer today: M14 (the walk's `subjectOf` refuses an empty type that the filter drops), M16 (`inclusive` is never true for R2: a subject has one finding, so a page never fills inside one), M20 (one more read, of no rows), M21 (`graph.read` already gives numbers), R11 (`DISTINCT`), R12 and R13 (an alias that isn't text names no type), R15 (the first read already asked for `ConceptHeader`), I1 (the order of `BUILT`'s keys).
5. The ADR says no timing was taken, and its run had 3,714 links. No run on a graph with millions of `FOLLOWS` links is recorded.

### Harness friction

1. The suite can't be required for one helper, so the edge cases above were run through a stubbed read against `r2.js` and `_rho.js` alone.

## Mutations

Killed (28): M1 to M7, M12, M13, M15, M17, M18, M22, M24, M25 in `r2.js`; R1 to R5, R7 to R10, R14 in `_rho.js`; E1 to E3 in `r8.js`.

Survived (17): M8, M9, M10, M11, M19, M23, R6, R16 (findings 3 to 5); M14, M16, M20, M21, R11, R12, R13, R15, I1 (Left 4).

After the fixes, made again by the builder: M8, M9, M10, M11, M19, M23, R6 and R16 are killed. The nine of Left 4 are left, since they change no answer today. Finding 7 rewrote the lines M14 and M16 named; their counterparts in `pagedTypes` survive for the same reasons.

## Verdict

**PASS WITH FIXES**

Findings 1 and 2 before merge. 3 to 5 are tests. 6 and 7 each go in the ledger as a row.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, the fixes above being made. They haven't been read by a second reviewer, and the pull request's CI is still to come.
