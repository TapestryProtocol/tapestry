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
