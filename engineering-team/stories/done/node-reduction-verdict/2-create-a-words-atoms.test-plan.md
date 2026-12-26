# Test Plan: Story 2 — create-a-words-atoms

**Story:** `engineering-team/stories/done/node-reduction-verdict/2-create-a-words-atoms.md`
**ADR:** `engineering-team/decisions/done/node-reduction-verdict/0002-create-a-words-atoms.md`
**Date:** 2026-12-22

## Coverage map

Server tests are in `test/operations/graph/`, Explorer tests in `test/` as `tapestry-explorer-*.test.js`. The four suites marked *new* share one graph, `test/helpers/atomsGraph.js`.

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1, a word gets its Atoms from its tab | CA1, CA2 (which Atoms, and what each points to), CA7 (the answer), CA8 (the change entry), CA9 (all or nothing), CA10, CA11 (who may), CA12 (the dry run), CA18 (the longest value), CA19 (the command, the catalog) | `create-atoms` (new) | the operation, over a fake graph and a real store |
| | RP20, RP23, RP24, RP25, RP28 | `node-reduction` | rendered page |
| AC2, one value, one node | CA3, CA4, CA20 (another word's Atoms are made at the same moment) | `create-atoms` | operation |
| AC3, the labels and the elements | CA5; AK1 to AK6 (no other operation can part them) | `create-atoms`, `atoms-kept-together` (new) | operation |
| AC4, the word is unchanged | CA6 (its node, tags, relationships and store entry, and everything else in the graph) | `create-atoms` | operation |
| AC5, the tab says how many, and whether they match and fit | RA1 to RA5, RA16, RA17 | `check-reduction-readiness-atoms` (new) | operation |
| | RP20, RP21, RP25 | `node-reduction` | page |
| AC6, the tab says when they differ | RA6 to RA12 (RA9b among them); CA14; AK8, AK11 (what an Atom points to can still be changed or deleted) | the new server suites | operation |
| | RP22 | `node-reduction` | page |
| AC7, again changes nothing | CA13, CA14, CA15 (two calls at once) | `create-atoms` | operation |
| | RP26 | `node-reduction` | page |
| AC8, refused, with the tab's reasons | CA16 (each refusal compared with the tab's own rows); RA13 to RA15; RV25 | `create-atoms`, `check-reduction-readiness-atoms`, `-verdict` | operation |
| | RX17; RP27 | `reduction-lib`, `node-reduction` | unit, page |
| AC9, a word with Atoms can't be deleted | AK7, AK9, AK10 (all four deletes and their dry runs) | `atoms-kept-together` | operation |
| | CL50; DN14, RD22b, ST12b, PP22b | `change-lib`; `delete-node`, `rename-delete-concept`, `sets-change`, `properties` | unit, page |
| AC10, an Atom or a value node is no word | AW1 to AW19; VN6, VN7 | `atoms-are-no-words` (new), `list-validation-nodes` | operation |
| | NL9, NWL3b, ONL2, WL22, WRL3; NP31, WRP4b, CG20b, MK22, WP18, TAP-UI-2b, ONP6b, PP1b, LP-U1b, LP-U5b, LP-U5c, RP29; MK23 (after staging) | the Explorer's suites | unit, page |
| AC11, an instance that isn't ready | CA17 (each thing missing alone, and all at once); CL49, RP27 | `create-atoms`; `change-lib`, `node-reduction` | operation, unit, page |
| ADR Decision 9, the words | RX1, RX2, CW13, NL1, NWL3b | the Explorer's unit suites | the words file against the guide |

**Existing tests that change what they expect**, each because the ADR changes the rule it pinned: the readiness answer and its totals (CR12, CR13, RV1 to RV3, RV14, RV23, RX12, RX13, RX16, RP17 to RP19), the reserved types and what writes them (R2, LT3, CB23), the number of writes (PC18), the reasons of `delete-node`'s dry run (DR10), the kinds of node (NL1, NL9, ONL2, WRL3), what the word page reads (WL22, VN6, VN7), the catalog's names (CC7), the addresses the Explorer may call (S4), and the page cursors (LR12, W18). Those two refused a key that isn't a UUID; they now refuse one that is empty or isn't text (ADR Decision 7). `test/helpers/graphFake.js` learns to read the three relationship types. Eight more Explorer suites only gain a member in a stand-in answer.

**Two older tests, found during Implementation** and changed at the owner's word on 2026-12-22 ("Change both tests"). Both need git history or the finished code, so the trial build couldn't show them.

- `firmware-from-list` WT1 guards `src/operations/rules/word-types-hold-concept-keys.js` (ADR graph-operations-first-slice/0110, ruling 4). It now also allows the two lines ADR 0002 Decision 6 changes, word for word, and still refuses any other.
- `firmware-edits` FE17 and FE18 class every change kind. `atom-created` and `value-node-created` count as a change to the node they name. `value-node-shared` counts for nothing: a firmware install compares neither the label nor the membership the node gains.

## Names this plan fixes

The ADR leaves these open; the tests settle them.

- **`create-atoms` answers** `{ outcome, atoms, values: { made, shared }, match, change }`. `outcome` is `created`, `would-create` or `already-atomized`; a value that several Atoms share counts once.
- **`not-reducible`** gives `problems: [{ path, message }]`, one for each row that doesn't pass: `word`, `data.<row>` or `schemas.<tapestryKey>.<row>`. **`not-ready`** gives `missing`, one text for each thing. Every refusal says "Nothing changed."
- **The reason a delete is blocked** is `{ code: 'has-atoms', kind: 'atoms', … }`, naming the one node that has the Atoms. `remove-property` names it as `node`.
- **`list-validation-nodes`** gains `isWord`, which the word page goes by.

## Where these tests go further than the ADR's words

- **A section with nothing in it** (`urn: {}`) counts as an empty object, so such a word can't be reduced yet. An Atom would otherwise have no way to say the section is there.
- **A value that opens nothing** has no link and no "Preview" anywhere it is listed, and neither does its relationship. That adds four places the ADR's notes don't name: a concept's Relationships tab, the sets workspace, the list at the side and the table on a set's page.
- **An Atom previewed from the Elements tab** of *atom* says it is an Atom. Those rows give no kind, so the preview goes by `isWord`.
- **A concept that holds only value nodes** sends no value node's key for marks, and "Checking…" never shows. Since the fix after staging it sends the concept's own key, once.
- **A delete blocked by Atoms** leaves out the line that says how to clear a block, since nothing does yet.
- **"Create its Atoms"** waits for the counts and can't be pressed twice. When the word turns out to have Atoms already, the card closes with no toast, and the tab reads again.

## Edge cases

- [x] Two fields with one value; a value another word's Atoms hold already; a value that is a word's key, and one that is a concept header's.
- [x] Objects two levels deep; a word of two concepts; two concepts with one key.
- [x] 1,978 bytes, a number, 0, true, false, null, an empty text, an empty object, the text `{}`, and the keys of the word, its tag and a change entry.
- [x] After the Atoms are made: a value edited, a field added, a field gone, a text turned into an object and back; a value node, an Atom or a property node gone, moved or renamed; Atoms joined in a circle; the word's Tapestry JSON gone.
- [x] Another call makes this word's Atoms, or another word's with a value they share, just before this one takes its locks.
- [x] A property node that stands under two objects, or in two concepts' trees.
- [x] The last statement fails: not one Atom stays.
- [x] A page of a list that ends at a value node, for every list that can.
- [ ] **Not covered: `atoms-would-differ`.** The operation rebuilds the JSON before it keeps anything. No word should reach that refusal, so no test asks for it. The first review found words that did: the check and the write placed an Atom by two different rules. CA21, RA18 and RA19 now cover those. The throwaway build below shows that the refusal works.
- [ ] **Not covered: two small points of the card.** A second press while a cancelled dry run is still out, and "Check again" while the Atoms are being made. The ADR says nothing of either.
- [x] **Not covered here: a real Neo4j.** The fake graph runs the operation's own statements, but it isn't Neo4j. Implementation tried the write on a scratch stack, as the ADR says (the story's "Tried on a real Neo4j").
- [x] **By eye, at implementation:** the section, the card and the toast in light and dark, and at 760 px.

## Review round 1

The first review (`engineering-team/reviews/done/node-reduction-verdict/2-create-a-words-atoms.md`) asked for sixteen changes, and Amendment 1 of the ADR settles what they mean. Each has a test that failed first:

| Finding | Tests |
|---|---|
| 1, the check said yes to a word the write refused | RA18, RA19, RA21, CA21; RX18 (the new sentence) |
| 2, a 500 after a property node moved | RA20 |
| 3, a delete that ignored an Atom in the concept or the set | AK12 |
| 4, sets into and out of the two concepts | AK13; WC2b, ST1b (what the Sets tab offers); LK3 |
| 5, filters and sorts that missed a value | AW15, AW15b, WP19 |
| 6, a take-out offered that is always refused | AW17, NC6; PC3, PL3b |
| A concept gone while the call waited | CA22 |
| "doesn't fit" said of a word with no Tapestry JSON | CA23 |
| "0 of its 0 JSON Schemas" | RX19 |
| Descriptions that left out the two kinds | AW19 |
| `add-relationship` with an Atom | AK14 |
| `find-relationship-record` took a value for a word | AW18 |
| A value that looks like a tapestryKey | AW16 |
| Focus after the Atoms are made | RP31 |
| "The Explorer only reads" on a tab that writes | RX1, RX2, RP30 |

The other text changes (the catalog's delete rows, a comment that cited the wrong decision) and the ADR's own consequences have no test.

**One test changed what it expects.** RA9b's word `twin` has a second property node for *size* with *length* under it. By the ADR's first rule, *length*'s Atom had no place there. By Amendment 1, point 1, it has one, so the word and its Atoms match.

**RA21 came while the fixes were made.** Two concepts a word isn't in could still swap two of its Atoms, which the review hadn't found. It failed first, then point 1 of the amendment gained its bullet.

**Two of these tests were wrong as first written,** and were put right with the fixes: CA21 counted four Atoms where the word has six (its `word.slug` and `word.name` have one each), and AW19 looked for `list-node-relationships`' kinds by one that operation doesn't have.

**One gap came from an older suite.** `loops-sweep` SW24 wants every reader of a class thread on its list. SW46 covers the new one, `list-set-links`.

**Three older suites follow the new answers.** They pin an answer's exact members or a fixture's shape:

- `list-node-concepts.test.js` (with `test/helpers/wordGraph.js`) expects `counts`.
- `list-elements.test.js` LE27 allows `kind` beside `sets`.
- `check-reduction-readiness-verdict.test.js` RV22 follows a property tree 6,000 levels down. Its fixture was one node under itself, which is now a shared property node, so it is 6,000 nodes.

## Review round 2

Each finding of the second review got its test before its fix (ADR Amendment 2):

| Finding | Tests |
|---|---|
| Blocking 1, a false "matches" | RA22, CA24 |
| Blocking 2, the two concepts under another set | CA25 |
| Blocking 3, "New set" while a read is out or failed | AW20 (the fact), ST1c (the tab) |
| 1, other trees over a property node | RA23, CA26 |
| 2, rules no test noticed | RA24 (own fields first, and re-matching), RA25 (another concept's places), RA26 (the limits), CA27 (causes that weren't checked), RP32 (focus once) |
| 3, a word with no data | RA27, CA27, RX19 |
| 4, several places for one Atom | RA24 |
| 5, values in two more lists | AW21 |
| 6, "New element" | AW20, NE1b |
| 7, "Check again" with the card open | RP32, RP33 |
| 8, `graph adopt` | none: a sentence in the ADR |
| 9, texts that lag | AW22, RX1, RX2 |
| 10, a set linked before the story | AK15 |

Then each new rule was broken once in a copy, to see that a test notices. Four weren't noticed, so RA24 and RA26 got more scenes: which of two Atoms is placed first, one that gives up its place, an object's Atom beside a text's, and a node with more ways up than a read may follow. One branch could never matter, and is gone. The check for a circle among a concept's own property nodes is the only one left that no test notices: without it the answer is the same, and takes longer. RP33 also got stricter: in a browser "Check again" lost the focus, since the button is disabled while the read runs, and the test's page doesn't take it away.

## Review round 3

Each finding of the third review got its test before its fix:

| Finding | Tests |
|---|---|
| Blocking 1, "Check again" scrolls the answer away | RP33 (the focus is given without scrolling) |
| Blocking 2, places used up by other trees, and answers that hang on a key | RA23 (nine pairs under a list, met first and last), CA26 (sixteen dry runs of one word) |
| 3, two fields named when one was edited | RA24 (each of the two edited, with four pairs of names) |
| 4, two objects read the wrong way round | RA24 (four pairs of values, and both edited, in either order of keys) |
| 5, a word with only its word types | RA27 (alone, and beside other data; an empty `word` stays a field) |
| 6, places worked out twice; 7, a catalog row; 10, a form's focus | none: no answer changes; a sentence; left as it is |
| 8, whose link to take out | AK15 (a nested set, freed by the advice) |
| 9, the line that forgets a press | RP33 (Atoms made after a press) |

The fix for finding 2 first brought a fault of its own, which a random checker found: where property nodes go round in a circle, a node met on two ways was followed on one of them alone. RA26 has that case now, in either order of keys.

The same two reviewers then went over the fixes, and asked for eight small things. Four brought new cases, red first where the code had to change: RA24 (two objects, half of each edited) and AK15 (above). RA27's two hold rules no test noticed.

Then each new rule was broken once in a copy. Three go unnoticed. Two only keep the walk short. The third is the order of the walk among over 1,000 places where the word has no field, which the random checkers cover.

The scenes' entries reach the store by a file now. As one argument of a command, the readiness suite's were 940 KB, and Linux takes 128 KB, so the suite would have failed in CI. They are also written all at once: waited for one by one, they took over a minute beside other suites, and the suite failed whole.

## After staging

One bug, found on david.tapestry.ninja on 2026-12-23: with value nodes alone, a concept's Elements tab called them words. The story's "After staging" says why.

| What | Test |
|---|---|
| One request, for the concept's own key; with no JSON Schema, X110 with the concept's name in bold, two headings, no choice row, no strip | MK23 (new) |
| While that request is out, neither "Checking…" nor "Checked 0 of 1" | MK23 |
| A concept of value nodes with a JSON Schema keeps CP3, and each row reads "No mark" | MK23 |
| The request fails: the rows stay, the strip reads X37, and "Try again" asks once more | MK23 |
| A mark choice in the address goes at once, so the rows show, and the marks sort goes once answered; a 401 or a 403 goes to the gate | MK23, added at the review |
| No value node's key is ever sent | MK22, which asked before that nothing is sent |

Red on 2026-12-23 over `918b0814b`: `tapestry-explorer-marks` 22 passed, 1 failed (MK23, at the request the page didn't send). Green with the fix: 23 passed.

## Test infrastructure

- Node's built-in runner; no new tooling. The four new suites are found by `test/helpers/discoverSuites.js`, so they need no line in `test/registry.js`. A read that never ends, such as a walk around a circle of Atoms, is stopped after a minute, so its suite fails instead of hanging.
- Stack-free: a fake graph that runs the operations' own Cypher (`test/helpers/cypherGraphFake.js`) and an LMDB in a temporary folder. No instance, no firmware install.
- The suites check the graph a write leaves, not how the write is written, so the Implementer is free to choose the statements.

## How to run

Never the full `npm test` on the owner's Mac: its local instance is the agent-memory instance. Run the suites one by one, with `curl` and `docker` stubbed and `BRAINSTORM_CONF_PATH` pointing at a dead address:

```
node test/operations/graph/create-atoms.test.js
node test/operations/graph/check-reduction-readiness-atoms.test.js
node test/operations/graph/atoms-kept-together.test.js
node test/operations/graph/atoms-are-no-words.test.js
```

and each suite named above.

## Verification

Red on 2026-12-22 over commit `aae573410`, each for an operation, a member, a kind or a word that doesn't exist yet. Every suite ran through the safe wrapper, with no stubbed call:

```
create-atoms (new): 0 passed, 20 failed
  red: CA1 to CA20
check-reduction-readiness-atoms (new): 0 passed, 18 failed
  red: RA1 to RA17, RA9b
atoms-kept-together (new): 1 passed, 10 failed
  red: AK1 to AK7, AK9 to AK11        (AK8 must stay green)
atoms-are-no-words (new): 0 passed, 14 failed
  red: AW1 to AW14

check-reduction-readiness-verdict: 19 passed, 6 failed    red: RV1 RV2 RV3 RV14 RV23 RV25
check-reduction-readiness: 16 passed, 2 failed            red: CR12 CR13
list-validation-nodes: 14 passed, 2 failed                red: VN6 VN7
delete-node-dry-run: 12 passed, 1 failed                  red: DR10
list-relationship-types: 7 passed, 1 failed               red: LT3
relationship-type-allowed: 13 passed, 1 failed            red: R2
check-brain: 65 passed, 1 failed                          red: CB23
protected-concepts: 34 passed, 1 failed                   red: PC18
catalog-counts: 14 passed, 1 failed                       red: CC7
list-relationships, walk: 26 and 32 passed, 0 failed

tapestry-explorer-node-reduction: 16 passed, 13 failed    red: RP17 to RP29
tapestry-explorer-reduction-lib: 11 passed, 6 failed      red: RX1 RX2 RX12 RX13 RX16 RX17
tapestry-explorer-change-lib: 60 passed, 3 failed         red: CW13 CL49 CL50
tapestry-explorer-panels: 7 passed, 3 failed              red: LP-U1b LP-U5b LP-U5c
tapestry-explorer-nodes-lib: 18 passed, 2 failed          red: NL1 NL9
one red test each: concept CG20b, delete-node DN14, marks MK22, nodes NP31, non-word-lib NWL3b, outside ONP6b,
  outside-lib ONL2, part PP1b, properties PP22b, rename-delete-concept RD22b, sets-change ST12b, sets-workspace WP18,
  tapestry TAP-UI-2b, wiring S4, word-lib WL22, word-relationships-lib WRL3, word-relationships WRP4b
tapestry-explorer-advanced: 11 passed, 0 failed
```

Red again on 2026-12-22 over commit `bfde682ad`, for review round 1:

```
create-atoms                       20 passed, 3 failed   red: CA21 CA22 CA23
check-reduction-readiness-atoms    18 passed, 3 failed   red: RA9b RA19 RA20
atoms-kept-together                11 passed, 3 failed   red: AK12 AK13 AK14
atoms-are-no-words                 14 passed, 6 failed   red: AW15 AW15b AW16 AW17 AW18 AW19
list-set-links                     13 passed, 1 failed   red: LK3
list-node-concepts                 9 passed, 1 failed    red: NC6
tapestry-explorer-reduction-lib    15 passed, 4 failed   red: RX1 RX2 RX18 RX19
tapestry-explorer-node-reduction   29 passed, 2 failed   red: RP30 RP31
one red test each: place-node-lib PC3, place-node PL3b, sets-workspace WP19, sets-workspace-changes WC2b,
  sets-change ST1b
```

RA18 passes already: the check said yes to that word, and CA21 shows the write refusing it.

Red again on 2026-12-22 over commit `8fe64968b`, for review round 2:

```
create-atoms                       23 passed, 4 failed   red: CA24 CA25 CA26 CA27
check-reduction-readiness-atoms    24 passed, 4 failed   red: RA22 RA23 RA24 RA27
atoms-are-no-words                 20 passed, 3 failed   red: AW20 AW21 AW22
atoms-kept-together                14 passed, 1 failed   red: AK15
tapestry-explorer-reduction-lib    17 passed, 3 failed   red: RX1 RX2 RX19
one red test each: sets-change ST1c, new-element NE1b, node-reduction RP33
```

RA25, RA26 and RP32 pass already: they hold rules that were there and that no test noticed.

Green on 2026-12-22 over commit `1fee1b2e1`, staging merged in: 403 suites, each alone through the safe wrapper, 6,234 tests passed. They are every suite the change affects, those that read a changed file among them. Two needed more than one run. `loops-sweep` failed on SW24, which found that `list-set-links` now walks up the class thread: it is registered there now, with a case of its own, SW46. `mcp-server` needed its client's packages, which this worktree hasn't installed. `relationship-primitives` skips its live probe, which the wrapper refuses.

Green on 2026-12-22 and 23, with round 2's fixes: 415 suites, 6,535 tests passed, among them the CLI's and the MCP server's. The 19 suites that touch what changed after that ran again, and passed. Two random checkers read the Atoms of about 490,000 changed words back, and found no false "matches", no Atom at a wrong place, and no answer that hung on a key.

Red again on 2026-12-23 over the code of commit `065c2fba5`, for review round 3:

```
check-reduction-readiness-atoms    25 passed, 3 failed   red: RA23 RA24 RA27
create-atoms                       26 passed, 1 failed   red: CA26
atoms-kept-together                14 passed, 1 failed   red: AK15
tapestry-explorer-node-reduction   32 passed, 1 failed   red: RP33
```

RA26's new case fails over the first form of the fix, not over that commit.

Green on 2026-12-23 with round 3's fixes: the 65 suites they touch, 1,554 tests, the MCP server's among them. Three random checkers found no word the check passes that `create-atoms` would refuse, no answer that hung on a key, no false "matches", no Atom at a wrong place, and no state that could match and was said to differ, in about 390,000 words, read again after changes to the graph. After the last fixes they ran again on new seeds, with the reviewer's two, and found the same. One counts how often the read names more fields than it must: about once in 2,900 changed words, before those fixes and after. In Chromium, "Check again" leaves the answer in view and keeps the focus. Before the fix its top was 169 px above the window, and 1,231 px for a long checklist.

A throwaway random check ran the check, the plan and the read-back over a million small graphs of two to four concepts, some with one key, and words of one to three of them. In about 620,000 the check found a property node for every field, and in each of those the Atoms said the word's own data. With either rule of Amendment 1, points 1 and 2, switched off, it found words that don't match.

**The tests can be met.** A throwaway build outside the repository, kept out of this branch, passes all 38 suites above and all of the Explorer's. The other suites of the operations, about 230, ran on it too, and pass but for three that read this repository's history, which the build lacks. Those three were run here, and pass. The build shows what the tests can't: with a fault put into the plan on purpose (a field dropped, a value wrong, the nesting flat), the write and its dry run both answered `atoms-would-differ`, named the field, and kept nothing.

**Breaking the build** one rule at a time showed where the first tests were weak. They were strengthened, and now:

- of 64 faults on the server's side, the tests notice 63. The other one takes out the self-check, which only the trial above can show;
- of 51 faults in the Explorer, they notice all but the two small points named under "Edge cases".

Not run: the Explorer's own build (`vite` isn't installed here), and a real browser.
