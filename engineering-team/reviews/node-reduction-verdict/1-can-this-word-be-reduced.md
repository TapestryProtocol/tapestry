# Review: Story 1 — Can this word be reduced?

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff origin/staging...HEAD` (merge base `28f2e2f8c`; story `e59191ab2`, ADR `02b891203`, tests `6b0727cf2`, implementation `3a37b3344`)
**Story:** `engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.md`
**ADR:** `engineering-team/decisions/node-reduction-verdict/0001-can-this-word-be-reduced.md`, with Amendment 1 (ratified)
**Test plan:** `engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.test-plan.md`

## In short

Most of this is right, and step 1's rows are unchanged. But three rules give a wrong answer in cases the tests don't cover. Two of them can make the tab say "This node can be reduced." when the story says it can't. The third makes a good property tree fail.

No one would see the wrong "can be reduced" today, because *word* has no property nodes and so every word reads "can't be reduced yet". The first rule's row would already be wrong today for the nodes named below. The step that creates Atoms starts from these same rules, so they should be right before it.

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run**, by rule. The Docker stack on this Mac is the owner's live instance, and a full run writes to it. `gate-status --list` answers "no gate run records", so there is no gate:status line to quote. I ran these 11 suites, each alone, through the safe wrapper (curl and docker stubbed). **173 passed, 0 failed:**

  | Suite | Result |
  |---|---|
  | `test/operations/graph/check-reduction-readiness-verdict.test.js` | 14 passed, 0 failed |
  | `test/operations/graph/check-reduction-readiness.test.js` | 18 passed, 0 failed |
  | `test/tapestry-explorer-reduction-lib.test.js` | 16 passed, 0 failed |
  | `test/tapestry-explorer-node-reduction.test.js` | 19 passed, 0 failed |
  | `test/tapestry-explorer-advanced.test.js` | 11 passed, 0 failed |
  | `test/tapestry-explorer-wiring.test.js` | 11 passed, 0 failed |
  | `test/tapestry-explorer-appearance-a11y.test.js` | 7 passed, 0 failed |
  | `test/operations/catalog-counts.test.js` | 15 passed, 0 failed |
  | `test/operations/help-matches-answers.test.js` | 24 passed, 0 failed |
  | `test/operations/graph/check-node.test.js` | 22 passed, 0 failed |
  | `test/operations/graph/list-validation-nodes.test.js` | 16 passed, 0 failed |

- **Wider scoped run** (main session, over `3a37b3344`, through the same wrapper): 719 suites. 716 passed. The other three:
  - `test/failure-answers-walk.test.js` (1 failure) and `test/router-stream-limit-on-connect.test.js` (3) fail the same way on `origin/staging`'s code on this Mac, so this change didn't cause them.
  - `test/operations.test.js` ran out of time, because it runs every suite under `test/operations/` again. Each of those is among the 716. Its own 51 tests pass when run alone.
- [x] **The red run is true.** I ran the five suites on a scratch copy of `6b0727cf2`. The counts and the red test ids are the ones the test plan lists.
- [x] **The Implementer didn't touch the tests.** `git diff 6b0727cf2..3a37b3344 -- test/` is empty.
- [ ] `npm run test:playwright`: not run, by rule. The tab has a rendered-page suite.
- [ ] UI build: not run here. `explorer.css` braces balance (817 and 817).
- [x] _Lint and typecheck not configured — skipped._

## Spec adherence
- [ ] Every acceptance criterion has a passing test. **AC2 rows 1 and 2, and AC4, have cases with no test, and the code gets them wrong** (Blocking 1 to 3).
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| AC | Result |
|---|---|
| AC1, the answer first | Met. The sentences, marks and counts are right, one check in its own words. An unchecked row is never a pass, and the placeholder is in neither count. The answer can still be wrong when a row under it is (Blocking 1, 2) |
| AC2, the word's own data | Rows 3, 4 and 5 met. **Row 1 not met** (Blocking 1). **Row 2 not met for one shape** (Blocking 2) |
| AC3, "It has a property tree" | Met |
| AC4, "Its property tree and it match" | Met but for the last bullet, on lists (**Blocking 3**) |
| AC5, rows as in step 1 | Met. The code of step 1's four rows and first row is unchanged |
| AC6, nothing changes, agents get the same | Met. Every statement is a read, the store is only read, and every request is a GET |

## ADR adherence
- [x] Files changed match the ADR's implementation notes.
- [x] Layering respected: one read, the rules in `_reduction.js`, the words in `explorerReduction.js`, and the tab only draws.
- [x] No new dependency. No package or Vite change.
- Decisions 1, 2, 5, 6 and 7 are as written. Decision 3's `structure` rule is followed, but the rule itself falls short of the story (Blocking 1). Decision 3's `propertyNodes` rule and Decision 4's rule on lists are each broken in one case (Blocking 2, 3).
- **Words:** X283 to X294 are the same in the code and the guide, and match the ADR's table and the story. X279 is gone from both. No other branch known to this clone uses X283 to X294.

## Concept-graph integrity
- [x] No handle is built or changed, and no assistant key is hardcoded.
- [x] No concept definition changes, so no firmware reinstall is needed.
- [x] Relationship types come from the firmware lookup (`rel()`), as in step 1.

## Things tests can't catch
- [x] No secrets, emails or 64-character keys in the diff.
- [x] No debug logging, no TODO, no commented-out code.
- [ ] Error paths and edge cases: see Blocking 1 to 3 and Non-blocking 1 to 3.
- [x] Races: a late answer is dropped, and "Check again" is disabled while a read runs, as in step 1.
- [x] Security: owner and admins only, and the queries take parameters.
- [x] Odd field names (`__proto__`, `constructor`, names with dots), empty and null values, and odd types all get an answer. A name with a dot reads the same as a nested field in the list, which is only how it is shown.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] Architecture invariants: the answer is worked out on each read and kept nowhere, and nothing in the graph or the store is written.

## Product-guide adherence
- [x] Copy matches the guide's § 5.22 word for word.
- [x] Tokens only in the CSS. The answer is 32 px and the headings 20 px.

## Deviations, each judged

| Deviation | Judgment |
|---|---|
| The answer in `h2`, its mark above it | Fine. The sizes are as stated |
| Two concepts with one key share their trees | Fine as a rule, but no test holds it (Non-blocking 4) |
| An answer without `reducible` or `data` is a failed read | Fine |
| One fold function in the tab | Fine |

## Findings

I ran the real operation over the tests' fake graph and a temporary store, with words made up for this review.

### Blocking

1. **`src/operations/catalog/graph/check-reduction-readiness.js:354-359` — a set, superset, property or JSON Schema that no concept places passes row 1.**
   - **The rule:** the story says row 1 fails for any "concept header, superset, set, property, JSON Schema" (story line 54), and the owner's point 5 says these can't be reduced for now (line 27). The ADR's rule (line 95) asks only `placeOf`, which answers `element` or nothing when no concept places the node.
   - **Proof:** I made one of each, in no concept but an element of *word*. All four read `structure: passes, as element`, and the tab's sentence was "This node can be reduced." A property node hung on a JSON Schema node, with no property above it, read the same.
   - **It is real:** `docs/GRAPH_RULES.md:171` says `generate-property-tree` unhooks old property nodes on purpose, and line 175 covers "a property hung only on a schema node".
   - **Tests:** RV4 (`test/operations/graph/check-reduction-readiness-verdict.test.js:411`) only asks about parts a concept does place.
   - **Asked change:** row 1 also fails when the node is labelled `Set`, `Superset`, `Property` or `JSONSchema`, whatever `placeOf` says. `concept` is then null, so the row needs a sentence that names no concept. `partLine` (`src/lib/explorerReduction.js:61-66`) can't draw one today. That sentence is new wording, so it needs an ADR amendment and the owner's approval. Add a test for each label.

2. **`src/operations/catalog/graph/check-reduction-readiness.js:360-363` — a section whose concept has no property tree can pass "Every field has a property node".**
   - **The rule:** each field with no property node is named (story line 55, ADR line 96).
   - **Proof:** I made a concept *dog* with no property nodes and no JSON Schema, and gave its words `dog: "Rex"`, `dog: null`, `dog: 7` and `dog: {}`. Every one passed the row and read "This node can be reduced." The same values under a key that is no concept's are named, so the two cases disagree.
   - **Cause:** `treeOf` answers an empty tree for such a concept, and `unplaced` (`_reduction.js:174`) finds no fields in a value that isn't an object.
   - **Asked change:** when no concept with that key has a primary property, answer null, so the section is named whole. Then `dog: {}` fails too, and `dog: { name }` names `dog` rather than `dog.name`. Say so in the ADR amendment, and add a test.

3. **`src/operations/catalog/graph/_reduction.js:132-136` — the fields inside a list are compared when the property tree has nodes for them.**
   - **The rule:** "The fields inside a list's items are not compared" (story line 69, ADR line 111).
   - **Proof:** I gave a concept a list of objects, with a property node for the item's field under the list's node. The row failed: "1 field differs.", `hen.eggs.size`, only in the property tree. It should pass.
   - **It is real:** `POST /api/normalize/generate-property-tree` builds exactly these nodes (`src/api/normalize/index.js:3814`), and the route is live.
   - **Tests:** RV11 (line 474) only covers a tree with no nodes under the list.
   - **Asked change:** don't compare below a field that either side calls a list. Add a test with such a tree.

**The three changes fit together.** I tried them in a scratch copy. All 32 tests of the two operation suites still passed, so no ratified test expects today's behavior, and each case above then read as the story says. That was a trial and not a finished fix: it had no words for Blocking 1.

### Non-blocking

1. **`src/operations/catalog/graph/_reduction.js:89-103` — a badly wired property tree can bring the server down.** The walk follows every path, so nodes with two parents double the work at each level. 41 property nodes in 20 such levels took 1 second and 832 MB. 45 nodes in 22 levels ended a process with 1 GB of memory (exit 134). Nine nodes that each sit under all the others took 0.7 seconds and 499 MB. This follows the ADR's rule (line 106), and such a tree is very unlikely. The ADR found no property node with two parents on the owner's instance. Suggested: stop after a fixed number of nodes, such as `_properties.js`'s 1,000, and answer "could not be checked".
2. **`_reduction.js:130`, `:135` and `:186` — very large data makes the read throw.** A section with 130,000 fields, or a JSON Schema section with 200,000, gives "Maximum call stack size exceeded". 100,000 is fine. A value nested 5,000 levels deep throws too (`:167-177`), and 2,000 is fine. No real word is near this. Adding items in a loop instead of `push(...list)` fixes the first kind. `check-reduction-readiness.js:283` has the same form; I didn't test it.
3. **`_reduction.js:65` and `:96` — one sentence can be untrue.** A property node whose Tapestry JSON reads well but names no field is counted as unreadable. The tab then says "1 of its property nodes has no readable Tapestry JSON.", and it has one. The outcome, could not be checked, is right. Suggested: settle in the amendment whether X294 covers this case, and in what words.
4. **Test gaps.** I broke a scratch copy in ten ways that a test should catch. The new suite caught six. It stayed green for four, over three rules:
   - the 32-level limit (`_reduction.js:92`), both removed and cut to 3;
   - a tapestryKey of `{}` counted as a key (`:44`);
   - two concepts with one key, only the first one read (`check-reduction-readiness.js:361`), which is the story's second Deviation.

   The test plan's line 70, "the new suite caught each", is about its own 22 ways, which I couldn't repeat.
5. **ADR line 120 is one short.** It says `placeOf` costs at most three more statements. A superset that is an element of nothing takes four, because the placement hasn't been read yet. Correct the number in the amendment.
6. **ADR line 155 — the follow-up on `definition` has no ledger row.** It waits for the owner's word, and nothing outside the ADR tracks it. Add a row to the ledger.

### Could not verify

These need the owner's instance, a browser or the network, which this review may not use:

- the counts from david.tapestry.ninja in the story, the ADR and the test plan (92 JSON Schemas, 45 matches, 1,718 plain elements, and so on), and the timings there;
- "six keys are each held by two concept headers, and no word belongs to both" (story line 109);
- the look of the page in light, dark and at 760 px;
- the 202 suites the Implementer ran.

### Checked afterwards by the main session

The main session wrote the code, so it did not judge it. It checked the findings and what the reviewer couldn't reach.

- **All three blocking findings hold.** The reviewer's proofs were read and run again, with the same wrong answers.
- **None affects a node on david.tapestry.ninja today** (read-only, 2026-12-21):
  - Blocking 1: a concept places each of its 183 sets and its 658 property nodes, JSON Schemas and supersets, by `placeOf`'s own answer.
  - Blocking 2: six concept headers there have no primary property, and none of the six has an element.
  - Blocking 3: 378 property nodes sit under another property node, and none of those is a list.
- **The Deviations' "six keys" claim holds:** six keys are each held by two headers. Only one of those twelve headers has any elements (16), so no word belongs to both.

### Harness friction
1. None new. The template asks for a `gate:status` line, which this Mac's rule against the full `npm test` makes impossible. Step 1's review says the same.

## Verdict
**CHANGES_REQUESTED**

Blocking 1, 2 and 3. Each needs a code change and a test. An ADR amendment should cover all three, and the owner approves its new words. The story stays Approved.
