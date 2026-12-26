# Review: Story 1 — Can this word be reduced?

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff origin/staging...HEAD` (merge base `28f2e2f8c`; story `e59191ab2`, ADR `02b891203`, tests `6b0727cf2`, implementation `3a37b3344`)
**Story:** `engineering-team/stories/done/node-reduction-verdict/1-can-this-word-be-reduced.md`
**ADR:** `engineering-team/decisions/done/node-reduction-verdict/0001-can-this-word-be-reduced.md`, with Amendment 1 (ratified)
**Test plan:** `engineering-team/stories/done/node-reduction-verdict/1-can-this-word-be-reduced.test-plan.md`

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

## Round 2

**Reviewer:** Claude (acting as Reviewer; wrote neither the code nor round 1)
**Date:** 2026-12-21
**Scope:** `git diff 57e0cff19..3659b0043`: ADR Amendment 2 and a ledger row (`9e7c33924`), failing tests (`ebbdcb9e9`), a change to RV21 (`0a77ad3e1`), the code and documents (`3659b0043`)

### In short

Eight of the nine findings are fixed. The third is fixed for plain lists, but its fix breaks a field that may be **an object or a list**. For such a field the tab can again say "This node can be reduced." when the property tree and the JSON Schema differ. The code before the fix got this right.

Part of the cause is round 1's own wording, "don't compare below a field that either side calls a list". It didn't think of a type that names both.

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule, as in round 1. So there is no gate:status line to quote.
- [x] These 11 suites, each alone, through the safe wrapper: **181 passed, 0 failed.**

  | Suite | Result |
  |---|---|
  | `test/operations/graph/check-reduction-readiness-verdict.test.js` | 22 passed, 0 failed |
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

- **Wider scoped run** (main session, over `3659b0043`, through the same wrapper): 718 suites, 716 passed. The two that fail are round 1's two, which fail the same way on `origin/staging`'s code on this Mac. `test/operations.test.js` runs the others again, so it ran apart with only its own tests: 51 passed
- [x] **The red run is true.** On a scratch copy of `ebbdcb9e9` the first suite gave 17 passed and 5 failed (RV15, RV16, RV17, RV21, RV22), and the third gave 12 passed and 4 failed (RX1, RX12, RX13, RX15), as the test plan says.
- [ ] `npm run test:playwright` and the UI build: not run, by rule. This round changes no file under `ui/`.

### Round 1's nine findings

I checked each with words and trees of my own, on the real operation or on the rules alone.

| Finding | Result | Proof |
|---|---|---|
| Blocking 1, stray parts | **Fixed** | A set, a superset, a property and a JSON Schema that no concept holds each fail, with the approved sentence. So do a node with two of the labels, one in no concept, and a set under a concept with no key. When a concept does hold the node, its real place is named ("It is a set of cow.") |
| Blocking 2, a section with no property tree | **Fixed** | The section is named whole. It works beside a second concept that has a tree, and when only one of two concepts with the same key has one |
| Blocking 3, fields inside a list | **Fixed for lists, broken for "object or list"** | See Blocking 1 below |
| Non-blocking 1, memory | **Fixed** | Round 1's 22 levels and its nine nodes under each other now take 2 ms or less, in a process of under 70 MB. The walk looks at 1,000 places and stops |
| Non-blocking 2, very large data | **Fixed in the rules** | A word with 300,000 fields gets an answer from the whole operation. A JSON Schema with 200,000 still doesn't, for another reason: see Non-blocking 2 below |
| Non-blocking 3, an untrue sentence | **Fixed** | X294 now says the nodes "don't say which field they stand for", which is true of all three cases. The guide, the words file and the code agree |
| Non-blocking 4, test gaps | **Fixed** | Each of round 1's four ways to break the code now fails a test (RV18, RV19, RV20) |
| Non-blocking 5, the count of statements | **Fixed** | I counted them with a stand-in for the graph: four at most for a superset, a set or a property. Five only for a node that is also labelled a property beside a set or a superset |
| Non-blocking 6, the ledger row | **Fixed** | The row is there, its id matches its file name, and what it says of the derive step matches `src/lib/derivers/word.js:84-89` |

### What else I checked

- **The change from recursion to loops gives the same answers.** I compared the old and the new rules on 60,000 random trees, JSON Schemas and words with no lists: no difference. On 60,000 more with lists, the new rules matched a separate version I wrote from the ADR every time. Neither run held a type that names both an object and a list.
- **The shared empty constant is safe.** Its Map could be changed, but no code writes to it.
- **The 1,000 limit** counts places correctly at 1,000 and 1,001, stops the walk itself, and never uses a partial result, on both rows.
- **The tests are strong.** I broke a scratch copy in 32 ways, one new rule at a time, and the tests caught 31. The one they missed is Blocking 1's.
- No secrets, keys, debug code or new tooling. No concept definition changes.

### New findings

#### Blocking

1. **`src/operations/catalog/graph/_reduction.js:53` (used at `:113` and `:152`) — a field that may be an object or a list is treated as a list only.**
   - **The rule:** the story leaves out "the fields inside a list's items" (story line 69). A field's own `properties` aren't its items.
   - **Why it's wrong:** Amendment 2, point 3 (ADR line 193) says the nodes under such a field "stand for its items' fields". They don't. `graph set-schema` and `graph add-property` put a node under a field only when its type names `object` (`_properties.js:364`, `add-property.js:98`). The older `generate-property-tree` makes nodes for a list's items only when the type is exactly `array` (`src/api/normalize/index.js:3815`). So under `["object", "array"]` the nodes always stand for the object's fields.
   - **Proof 1, a wrong "can be reduced".** The JSON Schema gives `urn.extra` the type `["object", "array"]`, with `a` a string and `b` a string. The property tree has `a` as a number and no `b`. For a plain urn the tab says "This node can be reduced." Before the fixes it said "This node can't be reduced yet. 1 of 17 checks doesn't pass.", with both fields listed.
   - **Proof 2, a wrong "can't".** `jar.extra` has the same type, with `a` in both the JSON Schema and the tree. A word with `jar: { extra: { a: "x" } }` now reads "1 field has no property node.", naming `jar.extra.a`, which has one. Before the fixes every check passed. The check that `set-schema` runs first (`schemaProblem`) accepts this JSON Schema.
   - **How likely:** no field on the owner's instance allows several types today (ADR Amendment 1, point 5). I block because the fixes introduced it, and because it can give the wrong answer this story exists to prevent.
   - **Tests:** RV17 (`check-reduction-readiness-verdict.test.js:611`) has a list "or nothing", but no "object or list".
   - **Asked change:** treat a field as a list only when its type names `array` and not `object`. Correct point 3 and its reason. Say the same in the operation's description (`check-reduction-readiness.js:77`) and in the catalog's row. Add a test for each proof. I tried that one-line change in a scratch copy: all 22 tests still passed, and both proofs read right.

#### Non-blocking

1. **`_reduction.js:111` and ADR line 192 — "a field may have its node in any of their trees" isn't true one level down.** Two concepts share the key `ox`. Each has an object `horn`, one with `left` in it and the other with `right`. A word in both, with both fields, reads "1 field has no property node.", naming `ox.horn.left`, which has one. Only the first `horn` node is looked inside. The code did this before the fixes too, but the amendment now states it as a rule, and so does the story's Deviation (line 109). It isn't blocking because it errs on the safe side, and no word on the owner's instance belongs to two such concepts. Asked: look in every such concept's tree, or change both sentences to say what the code does, before the owner ratifies the amendment.
2. **ADR line 205 — "a JSON Schema with hundreds of thousands of fields gets an answer, not an error" isn't true of the whole read.** With 200,000 fields the operation answers 500, "Maximum call stack size exceeded". With 120,000 it answers. The error comes from the shared JSON Schema check of step 1 (`_check.js:136`), not from this story's rules, which do hold. Asked: limit the sentence to the rules, or to a word.
3. **`check-reduction-readiness.js:133` and ADR line 196 — what `too-large` means on "Every field has a property node".** The declared answer says "a field has none in a property tree with over 1,000 fields". But a word whose only field does have its node reads `too-large` too, since nothing found in such a tree is used. For the same reason the row isn't treated as one with an unreadable node, where that word passes. RV21's own word `brick` shows it. The outcome, could not be checked, is right. Asked: say that the word has a field in a property tree of over 1,000 fields, which isn't searched.

### Could not verify

- What the main session read from the owner's instance: the 45, 44 and 3 JSON Schemas, that no node there is affected, and that `definition` is the only property node with that gap.
- The test plan's "broken 48 ways". My own 32 are above.
- The page in a browser.

**Checked by the main session,** which wrote the fixes:

- With the fixed code, read-only, david.tapestry.ninja's 92 JSON Schemas still read 45 match, 44 differ and 3 have no section. Of its 470 property nodes, `definition` is the only one whose Tapestry JSON gives no type.
- The 48 breaks ran with an unbroken copy beside them, which passed.
- The built page was looked at with made-up answers for X286's fourth string and all three of X294's kinds. Each reads well and fits.

### Verdict (round 2)

**CHANGES_REQUESTED**

## Round 3

**Reviewer:** Claude (acting as Reviewer; wrote neither the code nor rounds 1 and 2)
**Date:** 2026-12-21
**Scope:** `git diff 3bb125fc0..HEAD`: ADR Amendment 2 corrected (`e2fcd2933`), failing tests (`338b5c9be`), the code and documents (`d8e6b58ad`). Only round 2's four findings, and what their fixes changed.

### In short

All four findings are fixed. Nothing blocks. The fixes brought one small fault: a count that can read one too high, in a graph that is very unlikely. Three other small points are about tests and wording.

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule, as in rounds 1 and 2. So there is no gate:status line to quote.
- [x] These 11 suites, each alone, through the safe wrapper: **182 passed, 0 failed.**

  | Suite | Result |
  |---|---|
  | `test/operations/graph/check-reduction-readiness-verdict.test.js` | 23 passed, 0 failed |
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

- **Wider scoped run** (main session, over `d8e6b58ad`, through the same wrapper): 718 suites, 716 passed. The two that fail are the ones from rounds 1 and 2, which fail the same way on `origin/staging`'s code on this Mac. `test/operations.test.js` ran apart with only its own tests: 51 passed
- [x] **The red run is true.** On a scratch copy of `338b5c9be` the first suite gave 19 passed and 4 failed (RV19, RV21, RV22, RV23). RV21 and RV22 failed only on the new shape of their direct calls, as the test plan says.
- [ ] `npm run test:playwright` and the UI build: not run, by rule. This round changes no file under `ui/`.

### Round 2's four findings

I ran the real operation over a made-up graph and a temporary store, with my own words, on round 2's code and on today's.

| Finding | Result | Proof |
|---|---|---|
| Blocking 1, "object or list" treated as a list | **Fixed** | A word whose JSON Schema and property tree differ inside such a field read "This node can be reduced." on round 2's code. It now reads "This node can't be reduced yet. 1 of 17 checks doesn't pass.", with both fields listed. A word with an object there, whose field has its node, went from "can't" to "This node can be reduced." |
| Non-blocking 1, two concepts with one key | **Fixed** | Two trees that share two levels of objects, each with a field of its own at the third, now give "This node can be reduced." Round 2's code named one of the two fields wrongly. Fields that neither tree has are still named, at each level |
| Non-blocking 2, "an answer, not an error" | **Fixed** | ADR line 205 now limits the claim to the rules, and says the whole read still fails. It does, in `_check.js:136`. The size it gives is loose: see Non-blocking 4 |
| Non-blocking 3, what `too-large` means | **Fixed**, though round 2's own wording is still a little off | The declared answer now says the tree isn't searched. See Non-blocking 3 |

**The reason in the ADR is right too.** I gave `schemaProblem`, the check `set-schema` runs first, a field with fields inside it under eight types. It accepted the four that name `object`, and refused `array`, `["array", "null"]`, `string` and no type. `add-property.js:98` and the older `generate-property-tree` agree with the ADR.

### Round 2's random comparison, corrected

Round 2 said it compared the old and new rules on 60,000 random trees, and on 60,000 more with lists. That overstates it. Its number generator repeats after about 14,000 numbers. I counted the 60,000 without lists: **only about 118 were different.** So that part of round 2 proved much less than it says.

The main session's rerun is sound. I read its script and ran it with four seeds (three of them new):

- Its generator doesn't fall into a short loop. In 25,000 cases about 22,400 differ, even by a count that leaves out part of each case.
- Where no field is a list, today's rules and the code from before round 1's fixes agree every time.
- Where some are, today's rules and the plain version agree every time.
- It would notice a fault. With round 2's blocking fault put back, 1,930 of 5,000 cases differ.
- Its third part, on two concepts with one key, is thinner. With only the first tree read, just 4 of 5,000 cases differ. It has no tree of over 1,000 fields and no node in two trees.

So I wrote a second comparison for that part. It has up to three concepts in one graph, with nodes they share and trees of over 1,000 fields. In 100,000 cases, about 96,000 of them different, the outcome, the cause and the fields matched every time. Only the count in Non-blocking 1 didn't, in 60.

### What else I checked

- **`isList`** gives the right answer for 20 shapes of type: a name, lists of names in any order, none, an empty list, and odd values such as a number or an object. None throws.
- **`dataRows` with several trees.** A field found in one tree passes when the other is too large or has an unreadable node. A field found in none could not be checked. A concept with no tree changes nothing beside one that has a tree, and alone its section is named whole. A field that is a list in one tree and an object in the other is searched in the object.
- **Nothing else uses the old shape.** Only `check-reduction-readiness.js:363` calls `dataRows`, and only `_reduction.js` calls `isList`. Other files have functions with the same names, which are their own.
- **The documents agree with the code** on lists and on shared trees: the operation's description, the catalog's row, ADR points 2 and 3, the test plan and the story's Deviation.
- **The test plan's "56 ways" holds.** For 24 of them the scratch copy had no `docs/`, so even its unbroken copy failed RV14. Each of the 24 also failed another test.
- No secrets, keys, debug code or new tooling. No concept definition changes.

### New findings

#### Blocking

None.

#### Non-blocking

1. **`check-reduction-readiness.js:363-366` and `_reduction.js:231` — an unreadable property node that two trees hold is counted twice.**
   - **Proof:** two concepts share a key, and one property node with no readable Tapestry JSON sits in both trees. A word in both, with a field that has no node, now reads "2 of its property nodes don't say which field they stand for." There is one. Round 2's code said 1. The same happens when one primary property serves both concepts.
   - **Why it doesn't block:** the outcome, could not be checked, is right, and only the number is wrong. No property node on the owner's instance had two parents when the ADR was written, and no word there belongs to two concepts with one key.
   - **Asked change:** count each node once for a section, with a test. Or leave it, and say in the ADR that the count is by tree.
2. **`check-reduction-readiness-verdict.test.js:663` and `:682` — no test has two trees of which only one is unreadable or too large.** I broke the changed code 21 ways in scratch copies, and the suite caught 13. Of the eight it missed, six read those two marks from only the first tree, only the last, or only when every tree has them. The other two forget an earlier section's mark, a gap from before this round. The code is right in all eight. Asked: add a word with a readable tree beside an unreadable one, and one beside a tree of over 1,000 fields, in both orders.
3. **`check-reduction-readiness.js:133` and ADR line 196 — `too-large` is said to mean "the word has a field in a property tree with over 1,000 fields".** Round 2 asked for those words, and they aren't quite true. Such a word passes when another concept's tree has the field. And when `too-large` does show, no one knows whether the field is in the large tree. Asked: "a field may have its node in a property tree with over 1,000 fields, which isn't searched", and the same in the ADR.
4. **ADR line 205 — the read fails well below "about 200,000 fields".** The shared check answered at 120,000 fields and failed at 125,000, on this Mac. Asked: "of over about 120,000 fields".

### Could not verify

- What the main session read from the owner's instance: that its 92 JSON Schemas still read as before, and that no word there belongs to two concepts with one key.
- The page in a browser.
- The size in Non-blocking 4 on a server. It depends on the memory a process gives its calls.

**Checked by the main session,** which wrote the fixes: it reproduced Non-blocking 1, 3 and 4 with a script of its own. On david.tapestry.ninja, read-only and with the final code, the 92 JSON Schemas still read 45 match, 44 differ and 3 have no section.

The amendment is still proposed. Its new words wait for the owner at the next gate, so I count that as no finding. The main session asked me to leave the story's status as it is, so **setting it to Done is left to them**, with this review's commit.

### Verdict (round 3)

**PASS**

## Round 4

**Reviewer:** Claude (acting as Reviewer; wrote neither the code nor rounds 1 to 3)
**Date:** 2026-12-21
**Scope:** `git diff 024cc323f..HEAD`: ADR Amendment 2 ratified and corrected, and the words guide's intro (`90169bfb5`), a failing test (`5b57e3c7c`), the code, test plan and story (`a0c2c2756`). Only round 3's four findings, and what their fixes changed.

### In short

All four findings are fixed. Nothing blocks, and there is no new finding. One thing about the owner's approval is for the main session to confirm, under "Could not verify".

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule, as in earlier rounds. So there is no gate:status line to quote.
- [x] These 11 suites, each alone, through the safe wrapper: **182 passed, 0 failed.**

  | Suite | Result |
  |---|---|
  | `test/operations/graph/check-reduction-readiness-verdict.test.js` | 24 passed, 0 failed |
  | `test/operations/graph/check-reduction-readiness.test.js` | 18 passed, 0 failed |
  | `test/operations/graph/check-node.test.js` | 22 passed, 0 failed |
  | `test/operations/graph/list-validation-nodes.test.js` | 16 passed, 0 failed |
  | `test/operations/catalog-counts.test.js` | 15 passed, 0 failed |
  | `test/operations/help-matches-answers.test.js` | 24 passed, 0 failed |
  | `test/tapestry-explorer-reduction-lib.test.js` | 16 passed, 0 failed |
  | `test/tapestry-explorer-node-reduction.test.js` | 19 passed, 0 failed |
  | `test/tapestry-explorer-advanced.test.js` | 11 passed, 0 failed |
  | `test/tapestry-explorer-advanced-lib.test.js` | 9 passed, 0 failed |
  | `test/tapestry-explorer-lib.test.js` | 8 passed, 0 failed |

- **Wider scoped run** (main session, over `a0c2c2756`, through the same wrapper): 718 suites, 716 passed. The two that fail are the ones from the earlier rounds, which fail the same way on `origin/staging`'s code on this Mac. `test/operations.test.js` ran apart with only its own tests: 51 passed
- [x] **The red run is true.** A scratch copy of `5b57e3c7c` gave 21 passed and 3 failed (RV21, RV22, RV24). RV24 failed because `chick` counted 2 where there is 1. RV21 and RV22 failed only on the new shape of their direct calls.
- [ ] Playwright and the UI build: not run, by rule. This round changes no file under `ui/`.

### Round 3's four findings

| Finding | Result | Proof |
|---|---|---|
| 1, a node counted twice | **Fixed** | I ran the real operation on made-up words. One unreadable node in two trees now reads 1. So does one under a primary property that serves two concepts. A word with two sections, with one such node in both trees and another in one, reads 2. Round 3's comparison had 60 wrong counts in 100,000 cases. With two new seeds it now has none in 40,000 |
| 2, no test with only one bad tree | **Fixed** | RV24 has both kinds, before and after a readable tree. The six breaks round 3 named now all fail it. The real operation answers the same in both orders |
| 3, what `too-large` means | **Fixed** | The declared answer and ADR point 4 now say a field *may* have its node in the large tree. A word whose field is in the other, small tree passes. One whose field is in neither reads `too-large` |
| 4, the size at which the read fails | **Fixed** | The shared check answered at 120,000 fields and failed at 125,000, on this Mac. The whole read answered at 110,000 and gave an error at 130,000 |

### What else I checked

- **The Set breaks no caller.** Only `check-reduction-readiness.js:329` and `:366` call `fieldsUnder`, and only `matchRow` and `dataRows` read its `unreadable`. Both answer with its size. In 30,783 mixes of up to three sections and two trees, the count was always a whole number, and every answer was what points 2 and 4 say.
- **RV24 holds its rules.** I broke the changed code 25 ways of my own, and the suite caught 23. No break of a rule RV24 names got past it. One of the other two changes no answer (next point). The other gives cause `unreadable` for a single tree that is too large and also has an unreadable node. The code is right there, and RV24 doesn't claim that case.
- **"69 of 70" is true.** I reran the main session's 70 breaks. The suite caught 69, and the unbroken copy passed each time. The one it missed forgets that an earlier section's tree was too large. It changed none of the 30,783 answers, and the test plan's reason is right.
- **"About 38,600 different cases" fits.** My 40,000 cases, from two seeds, held 38,658 different ones, counted by seed. The outcome, the cause, the fields and the count matched every time.
- **The words agree.** X294's three sentences are the same in the ADR, the words guide and `src/lib/explorerWords.js:439`.
- **Amendment 2's history is right:** round 3 changed points 2, 4 and 6, as it says.
- No secrets, debug code or new tooling. No concept definition changes.

### New findings

None, blocking or not.

### Could not verify

- **The owner's answers.** I haven't seen the messages, only the main session's account of them. Neither answer, as ADR line 187 quotes it, mentions point 3 as round 2 corrected it (a field that may be an object or a list is compared as an object). The main session should confirm that the owner had that in front of them, or tell them before the merge.
- That david.tapestry.ninja's 92 JSON Schemas still read as before, and that no node there is affected.
- The page in a browser.
- The size in finding 4 on a server. The ADR now says it was measured on one Mac.

**Checked by the main session:** the message the owner answered with "Fix all four" said that round 2 had caught a wrong "can be reduced" inside a field that may be an object or a list, and that it was fixed. It didn't spell out the rule, so the main session says it to them with this verdict. On david.tapestry.ninja, read-only and with the final code, the 92 JSON Schemas still read 45 match, 44 differ and 3 have no section.

The story already reads Done, and I left it so.

### Verdict (round 4)

**PASS**
