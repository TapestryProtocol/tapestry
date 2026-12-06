# Review: Story 54 — `rules repair` gives the instance's own nodes the concept keys their `wordTypes` lack

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-06
**Diff:** `git diff e22a6461 HEAD`, HEAD `e3386255`. `e22a6461` is the staging merge the branch already holds (merged in `dcda821e`), so the tree diff is this story's work only. Commits: story `ccf854fc`, `73be2dd9`; ADR `a4c09d7a`, `95446798`; failing tests `f0611960`; implementation `ba2fe886`; the Tester's corrections `9c2ee16e`; gate evidence `e3386255`.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run here as `GATE_LABEL=story54-review npm test`. `npm run gate:status -- --label story54-review`:
  `20261206T121355Z-7338-600a [story54-review] started 2026-12-06T12:13:55.290Z on e3386255 — PASS, exit 0, 9426 passed, 0 failed, 673 skipped, 505/505 suites`
  - The 673 skips are the live suites. No Docker here, so no Concept Graph API, Neo4j or strfry.
  - The story's suites in that run all passed: `operations/rules/word-types-repair` (13 passed), `word-types-check-and-repair`, `word-types-hold-concept-keys`, `word-types-agent-through-cli`, `list-rules`, `repair` (rule 11) and `graph-rules-builder`.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current."
- [ ] `npm run test:playwright`: not applicable. No UI change.
- [ ] _Lint not configured. Skipped._
- [ ] _Typecheck not configured. Skipped._
- [ ] _Build not configured. Skipped._
- [ ] **AC5's scratch-stack check:** not run, by the Implementer or here (no Docker). WR11 carries AC5 stack-free (non-blocking 3).

## The Tester's corrections in the Phase-4 window (`9c2ee16e`)

The Implementer kicked back three tests, and the Tester corrected them in a commit of their own, as workflow 4 ("If a test is wrong, kick back to Tester") asks. `ba2fe886` touches no test. I judged each correction against the fixture and the pre-existing contract, not against the code. I also ran the Phase-3 version of `word-types-repair.test.js` (`f0611960`) against HEAD. Only WR9 and WR10 fail, each for the reason the Tester gave.

- **WR9: a genuine test error.** The suite adds `otherLacks`, `person`, `placeholder` and `nameless` with `parent = 'houndSuperset'` by default (`test/operations/rules/word-types-repair.test.js:102`, `:137-140`). So hound's scope still holds four left findings after the repair. `outcome` is `left` whenever findings remain and none is fixed (`src/operations/catalog/rules/repair.js:257`, unchanged by this story). The Phase-3 test's comment, "whose findings were all its own nodes'", was a fact about the fixture that isn't true. The corrected test is no weaker. It pins `fixed: []`, `change: null` and the exact four left nodes. It also adds a scope that really is clean (show hound: `champ`, `halfChamp`) for `nothing-to-repair`. The run against HEAD fails with `"outcome":"left"`, naming `nameless`.
- **WR10: a genuine test error.** Pet's scope holds 101 pups, plus `walker` through the `walkers` set under pet's superset (`test/helpers/wordTypesGraph.js:253-255`, `:284`). Rule 12 gives a node every finding for every concept reaching it, whatever the scope (story 47; `expectedOf`, `src/operations/rules/word-types-hold-concept-keys.js:171-174`, unchanged). ADR Decision 4 also says a scope repair adds every key of every node in it. So `walker`'s hound and pet findings are both in scope: 103, not 102. The run against HEAD gives `{"fixed":100,"remaining":3}`.
- **GB3: a genuine test-plan miss.** ADR Decision 6 says entry 12's "**Source** adds this ADR". `test/graph-rules-builder.test.js` pinned the old Source, so it had to fail once the ADR was followed. Neither the ADR's "For the Tester" list nor the plan named that suite. The new string, "0047 and 0054", follows the "A and B" form other entries use (`docs/GRAPH_RULES.md:134`, `:167`).

None of the three was bent to fit the code.

## Spec adherence

- [ ] Every acceptance criterion has a passing test. All have tests, and they pass. AC3 fails on a reachable case no test exercises (blocking 1).
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| AC | Verdict | Evidence |
|---|---|---|
| AC1 | Met | WR1, WR2, WR3, WR7; WC2, WC7, WC8 and WT4 re-aimed. A JSON schema of a firmware concept's key (`houndSchema` lacking `validationTool`, `firmware: true`) is fixed with no override. Property-tree-graph and property nodes aren't exercised (non-blocking 5). |
| AC2 | Met | WR4 (no list, a string, no word block); WR13 (an empty list, a `word` that isn't an object). |
| AC3 | **Not met for one case** | WR5 and WR6 pass for firmware's own nodes that have no sections kept beside. Firmware's own nodes that do have them get the wrong way on (blocking 1). |
| AC4 | Met | WR8 (spy empty, one entry by the owner, `field-changed` per node with `was` and `now`, letter and cache left, flags and note); WR9; WR10; XW1 (an admin's entry). |
| AC5 | Met stack-free | WR11 uses the app's own `buildTapestryDraft` and the install's conditionals. `update-node` is refused with `invalid-fields` naming `wordTypes`. Then the repair runs, and the same call answers `updated`, with the graph concept fitting. Not run on a scratch stack (non-blocking 3). |
| AC6 | Met | WR12 (`fixes: true`, `list-rules`, repair's description, `FINDING.fix`, entry 12, the firmware item, the catalog row); LR3; GB3; XW1 through the external CLI. |

## ADR adherence

- [x] Files changed match the Implementation notes. `_wordTypes.js` is new. `repair.js`, `_rules.js`, `_concepts.js`, the rule file, `changes.js`, `docs/GRAPH_RULES.md`, the catalog and the regenerated element changed. `_intake.md` and the epic index were updated.
- [x] Layering respected. The rule still only reads (ADR 0045 Decision 2): it plans, and `repair.js` writes. The writer reuses `N.whoseNode`, `M.jsonOf` and `F.writeCopies`, as `add-to-concept` does.
- [x] No new dependencies.
- [ ] **Decision 1's order is not followed** (Deviation 4, blocking 1).
- Deviations 1, 2, 3, 5 and 6 hold:
  - Deviation 1 (`S.lockNode` per key, not `S.lockNodes`): same keys, same order. RP11 reads the first key of each lock statement (`test/operations/rules/repair.test.js:289`), so one statement for all keys would change rule 11's statements.
  - Deviation 2 (the note only when word types were given): fine.
  - Deviation 3 (a writer `why` is left with "The owner decides."): fine.
  - Deviation 5 (the Source form): fine.
  - Deviation 6 (the firmware item regenerated): fine. `--check` passes.
- Decision 3, step 9: the check after the writes now filters by fixed id, for rule 11 as well (non-blocking 6).

## Concept-graph integrity

- [x] Handles are in `kind:pubkey:slug` form. The story writes them as `39998:<assistant>:<slug>`. The code resolves the assistant at runtime (`K.assistant()` → `getOwnerAssistantPubkey`, `src/operations/catalog/graph/_concepts.js:84-87`). No literal SBA pubkey appears anywhere in the diff.
- [x] Firmware reinstall is called out. The graph-rule element changed, not a concept definition. ADR Consequences and Deviation 6 say an instance shows the old words until its next install. No ledger row tracks it (non-blocking 4).
- [x] Orientation: no stack ran, so no `/summaries` call was possible. That is recorded in the ADR's Context. The firmware install target is read through `buildTarget`, as ADR sub-decision (i) chose: the same set `seed-firmware` compares against.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging, `console.log`, TODOs or commented-out code.
- [ ] Error paths and edge cases handled where it matters. See blocking 1 and non-blocking 1 and 2.
- [x] Concurrency. The repair locks each node it writes, then judges again before writing. `graph add-to-concept` (`M.lockOrder`, which includes the node) and `graph update-node` (`update-node.js:216`) lock the same node, so their writes to its JSON serialize with the repair's. Two concurrent repairs of one node aren't tested (the plan says so). They use the same lock.
- [x] Security. Inputs are validated as before. Keys are only added to JSON, and `MAX_JSON` is respected. Nothing is signed or sent (WR8's spy).
- [x] BIBLE §30 (local-first). The repair writes only the instance's own nodes. It leaves firmware's own nodes, which a reinstall rewrites, so a key written there would read as a local edit. It writes inline over an LMDB reference, as `add-to-concept` does. The letter and the cache are left and flagged, not rebuilt or discarded.
- [x] POV and decentralized principles. Another author's node is left with its author's way on. Nothing gates publication.

## House rules check

- [x] Concept Graph API authority respected. See above.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

Not applicable. The story doesn't trace to a PRD.

## Findings

### Blocking

1. **`src/operations/rules/word-types-hold-concept-keys.js:130`, `:133`: firmware's own nodes with sections kept beside are told their JSON is another author's, not that a reinstall gives them their keys. This breaks AC3.**
   - `choiceFor` judges `!node.own || person || placeholder || beside` before `K.isFirmwareNode(node.address)`. That is Deviation 4 (`engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md:88`). It reverses ADR Decision 1's table, which puts firmware's own node first (`engineering-team/decisions/graph-operations-first-slice/0054-repair-gives-nodes-their-word-types.md:110-111`).
   - The deviation's reason is "A node that isn't the instance's own can't be firmware's". It holds for `!own`, but not for `beside`. The firmware nodes that carry `tapestryOwnSections` are exactly firmware concept headers and firmware's own elements: `M.keptIn` keeps them beside (`src/operations/catalog/graph/_memberships.js:228-231`). `graph add-to-concept` writes the owner's section there whenever the owner makes one an element of a concept (`src/operations/catalog/graph/add-to-concept.js:52`, "A firmware concept header is kept beside as well"). Their author is the instance's assistant.
   - **Reviewer's probe.** Story 47's seed, with core nodes graph's header (at its firmware target address) given `tapestryOwnSections` `{"pet":{…}}`. Then `rules check` and `rules repair --firmwareOverride true` were run over that header.
     - Without sections, the answer is right: "… is one of firmware's own nodes … / A firmware reinstall gives firmware's own nodes their keys."
     - With sections, both answers give: why "\"core nodes graph\" (…)'s JSON is its author's: their letter, or the import's, which no operation changes (design D4)"; way on "Its author gives it the key, in a new letter of their own."
     - That way on can't be taken: the author is the instance's own assistant, and the JSON is firmware's definition, not a letter. AC3 asks for "a firmware reinstall for firmware's own".
   - The node is left unchanged either way, so no data is at risk. But the answer AC3 specifies is wrong on a path the system's own writes produce. Story 54's Background has 8 such firmware headers on david.tapestry.ninja.
   - **Asked change:**
     - Judge firmware's own address before the sections-kept-beside case, as Decision 1's table orders it. Moving the `K.isFirmwareNode` check above the author's branch is enough. A person node can't sit at a firmware address, and a placeholder there is also filled by a reinstall.
     - Correct Deviation 4's wording.
     - Kick back to the Tester for a test: firmware's own node (a header or an element) carrying `tapestryOwnSections` and lacking a key is left with the reinstall way on, with `firmwareOverride: true` as without it.

### Non-blocking

1. **`src/operations/catalog/rules/repair.js:184`:** the `changed-since-check` refusal says "its concept is now ${f.fix.concept}", which reads "undefined" for an `add-word-types` fix. It is reachable when a node turns fixable between the two judgments. Optional: name the node for this kind.
2. **`src/operations/catalog/graph/_concepts.js:123-126`, with `word-types-hold-concept-keys.js:125`:** a failed `buildTarget` is cached for the process's life. The choice's way on, "Mend the firmware folder … Then repair again", then won't work until a restart. The precedent, `firmwareElements`, doesn't cache a failure. Low risk, since the firmware folder ships with the code. Optional: don't keep a failed result, or say a restart is needed.
3. **AC5's scratch-stack check was not run, and nothing records that.** The plan gave it to "the Implementer or the Reviewer", or to the owner's first use. Neither role had Docker. Precedent: `ledger/2026-12-06-dlist-1-live-check-not-run.md`. Ask: add a ledger row for the scratch-stack run, or for the owner's first `rules repair --rule word-types-hold-concept-keys --scope <the firmware tapestry>` on david.tapestry.ninja.
4. **The reworded graph-rule item, `firmware/versions/v1.0.0/concepts/graph-rule/elements/word-types-hold-concept-keys.json`, reaches each instance only at its next reinstall.** Workflow 4 step 6 asks for that to be recorded when no stack ran. Deviation 6 relies on `list-rules`' `installed: differs` instead. Story 47's row, `ledger/2026-11-20-word-types-keys-await-firmware-reinstall.md` (OPEN), tracks the twelfth item's arrival, not its rewording. Optional: add a line to that row, so a reinstall made before this ships doesn't close it early.
5. **Test gaps.**
   - AC1's "property tree graph, a property" aren't exercised. No code path branches on a node's kind, apart from the person and placeholder labels.
   - AC3's "another author's … with `firmwareOverride: true`" isn't exercised. WR6 (`test/operations/rules/word-types-repair.test.js:269-280`) covers only firmware's own nodes. The code can't reach those nodes (`fix: null`), so the risk is low.
6. **`src/operations/catalog/rules/repair.js:251-253`:** the check after the writes now counts only findings whose id was fixed, for rule 11 too. Rule 11's id hashes its parents (`_rules.js:388-393`). So a rule-11 node left breaking the rule with different parents would no longer roll back, where before any finding did. ADR Decision 3 sanctions this, and it can only bite through a planning bug. Optional: apply the id filter to `add-word-types` fixes only.

### Harness friction

1. **OPEN.md row 302, "A test plan can delegate a live check to nobody", happened again.** The plan's "Live check (not run here)" named the Implementer, the Reviewer or the owner. No role could run it, and no record was filed (non-blocking 3). Worth a "seen again" line on row 302.
2. **ADR 0054's "For the Tester" list got its re-aims wrong both ways.** It named `repair.test.js`, which needed no re-aim. It missed `test/graph-rules-builder.test.js`, whose `REAL` table pins each rulebook entry's Source. That cost a Phase-4 kick-back (GB3). Candidate rule: an ADR that changes a `docs/GRAPH_RULES.md` entry's fields names `graph-rules-builder.test.js` among the suites to re-aim.

## Verdict

**CHANGES_REQUESTED**

One blocking issue: AC3's way on for firmware's own nodes with sections kept beside (blocking 1). Everything else holds. The gate passes, the other five criteria and the ADR's other decisions are met, and the Tester's three corrections were genuine. After the fix and its test, a re-review should rerun the probe above.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Not applicable: CHANGES_REQUESTED.
- [ ] Completion detection. Not applicable: CHANGES_REQUESTED.

## Round 2 (2026-12-06)

**Diff:** `git diff 606b382a HEAD`, HEAD `c102a2e2`. Round 1 is committed as `606b382a`.
- `7551bcef`, the Tester: WR14 to WR16, and the plan's rows and its "Round 2" note.
- `c102a2e2`, the Implementer: the fixes, two new ledger rows, a paragraph in story 47's ledger row, OPEN.md row 302, and the story's Deviations 4 and 6.

Each fix was checked as a fresh claim (reviewer.md step 10), its wording and the records' wording included. Round-1 finding numbers below are this file's.

### Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run here as `GATE_LABEL=story54-review-r2 npm test`. `npm run gate:status -- --label story54-review-r2`:
  `20261206T125402Z-23581-75c4 [story54-review-r2] started 2026-12-06T12:54:02.849Z on c102a2e2 — PASS, exit 0, 9429 passed, 0 failed, 673 skipped, 505/505 suites`
  - The 673 skips are the live suites, as in round 1.
  - The story's suites in that run, passed/failed:
    - `operations/rules/word-types-repair`: 16/0 (WR1 to WR16)
    - `word-types-check-and-repair`: 10/0
    - `word-types-hold-concept-keys`: 10/0
    - `word-types-agent-through-cli`: 1/0
    - `list-rules`: 8/0
    - `repair` (rule 11): 16/0
    - `graph-rules-builder`: 26/0
    - `harness-lint`: 85/0
  - The Implementer's own run reports the same totals. It wasn't used here.
- [x] Each role kept to its own files. `7551bcef` touches only the suite and the plan. `c102a2e2` touches no test.

### The fixes, checked

| Round 1 | The fix | Checked |
|---|---|---|
| Blocking 1 | `src/operations/rules/word-types-hold-concept-keys.js:127-131`: `choiceFor` judges firmware's own before "its author's" | **Fixed.** My round-1 probe, rerun at HEAD: core nodes graph's header now gets "… is one of firmware's own nodes … / A firmware reinstall gives firmware's own nodes their keys." It does so with and without sections kept beside it, in `rules check`, and in `rules repair` with and without `firmwareOverride`. WR14 pins this: check's choice, repair, repair with the override, and the graph unchanged. Round 1's probe showed that round-1 code answers "its author's" for this exact graph, so WR14 fails there. Putting firmware first is safe for the other cases. An address under the assistant's key can't hold another author's node or a person node, and a placeholder at one is what a reinstall fills. WR5's author, person and placeholder answers still pass. The order is now Decision 1's. |
| Deviation 4 | Story `:88`, reworded | Accurate. |
| Non-blocking 1 | `src/operations/catalog/rules/repair.js:184-185` names the node for an `add-word-types` fix | **Fixed.** "its node, <key>, is now one it may change" says what that branch means: the node wasn't locked because the first judgment planned no fix on it. As in round 1, no test reaches this race. |
| Non-blocking 2 | `src/operations/catalog/graph/_concepts.js:126`: a target with problems isn't cached | **Fixed as asked.** "Mend the firmware folder … Then repair again" now works without a restart. It adds a cost (non-blocking 2 below). |
| Non-blocking 3 | `ledger/2026-12-06-word-types-repair-live-check.md` | **Recorded.** Its steps are the plan's live check. Its expectation for david.tapestry.ninja (39 nodes fixed, 47 keys; 48 of firmware's and 1 of another author's left) is the story's Background and the ADR's Consequences. Its citation is off (non-blocking 1 below). |
| Non-blocking 4 | The dated paragraph in `ledger/2026-11-20-word-types-keys-await-firmware-reinstall.md:40-44`; story Deviation 6 (`:90`) | **Recorded.** Its claims check out. The "follow-up repair" it names is in that row's "What closes it". The 2026-11-22 paragraph on production's four unlabelled JSON schemas is at `:33-36`. The rule still judges only `TapestryNode`-labelled nodes (`JUDGEABLE`), so the repair can't reach those schemas. Deviation 6's citation is off (non-blocking 1 below). |
| Non-blocking 5 | WR15, WR16 | **Closed.** In WR15, a `PropertyTreeGraph`-labelled node with `wordTypes: []` gets `["word", "propertyTreeGraph"]`, which also covers AC2's empty list end to end. A `Property`-labelled node gets `property`. In WR16, another author's node with `firmwareOverride: true` is left as its author's, and the graph is unchanged. Both also pass on round-1 code, as the plan says: they fill gaps; they don't pin a fix. |
| Non-blocking 6 | Not changed | Optional and ADR-sanctioned. It stands as written. |
| Harness friction 1 | OPEN.md row 302's recurrence note | **Recorded.** Its citation is off (non-blocking 1 below). |
| Harness friction 2 | `ledger/2026-12-06-adr-retest-list-misses-pins.md` | **Recorded.** Its facts check out. GB3 pins each real item's fields, source among them, and GB4 pins their text (`test/graph-rules-builder.test.js:16-17`). `9c2ee16e` is the kick-back's commit. |

### Findings

#### Blocking

None.

#### Non-blocking

1. **Four records cite round-1 findings one number too high.** My round-1 report to the session counted blocking 1 in the same list as the non-blocking items, so its numbers ran one ahead of this file's. The session's records use the report's numbers:
   - OPEN.md row 302 (`OPEN.md:334`) and `ledger/2026-12-06-word-types-repair-live-check.md:5` cite "non-blocking 4" for the live check. Here it is non-blocking 3.
   - Story Deviation 6 (`engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md:90`) cites "non-blocking 5" for the reinstall record. Here it is non-blocking 4.
   - The test plan (`54-repair-gives-nodes-their-word-types.test-plan.md:38-39`) and `test/operations/rules/word-types-repair.test.js:45-46`, `:517` and `:532` cite "item 6" for the coverage gaps. Here they are non-blocking 5.
   - The fault is the report's, not the records'. The table above maps each fix to this file's numbers. Optional: correct the numbers in the four records.
2. **While firmware's target has problems, rule 12 reads it again for every node it judges.**
   - `choiceFor` calls `K.firmwareNodeAddresses()` once per node (`src/operations/rules/word-types-hold-concept-keys.js:120`, called from `:200`). A target with problems is no longer cached (`src/operations/catalog/graph/_concepts.js:126`), so `buildTarget` runs each time.
   - Reviewer's probe: a copy of firmware with one element file that isn't JSON, used through `TAPESTRY_FIRMWARE_DIR`. On that copy `buildTarget` answers its problem in about 8 ms. The seed's check of 18 nodes took the same time as with the real firmware.
   - On a broken folder, about 2,700 judged nodes (david.tapestry.ninja's scale) would add some 20 seconds to each pass over the whole graph, and a repair over the graph judges twice.
   - It costs only while the folder is broken, which the answer already reports. Optional: read the target once per `violations()` call and pass it to `choiceFor`.

#### Harness friction

1. **The reviewer's report to the session numbered findings differently from the review file.** The session then carried those numbers into four records (non-blocking 1). Candidate: a review's report names findings by the file's labels ("blocking 1", "non-blocking 3"). This was the Reviewer's own slip. The session can decide whether it earns a meta row.

### Close-out (same commit as the verdict)

- Story `**Status:**` → `Done`, in place. The session applies it; this round was asked not to.
- Until that flip lands, `harness-lint` L1 will flag the story: this file's last verdict is PASS. The flip in the same commit clears it.
- Completion detection: performed, and the result reported to the session, as the template asks. It isn't recorded here.

### Verdict (round 2)

Blocking 1 is fixed, and WR14 pins it. Round 1's non-blocking 1 to 5 and both harness-friction notes are addressed; non-blocking 6 stays optional. The gate passes on `c102a2e2`. Round 2's two findings, the citation numbers and a cost while firmware is broken, don't block. The story is ready to merge.

**PASS**
