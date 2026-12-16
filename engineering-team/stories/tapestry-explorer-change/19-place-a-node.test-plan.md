# Test Plan: Story 19 — Place a word in a concept, and take it out

**Story:** `engineering-team/stories/tapestry-explorer-change/19-place-a-node.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0019-place-a-node.md`
**Date:** 2026-12-15

Three new suites, all stack-free, and three existing suites relaxed so they allow the new read fields:

| Suite | Tests | What it holds |
|---|---|---|
| `test/operations/graph/place-a-node.test.js` | PN1 to PN7 | the server: `takesMemberships`, `takes`, the refusal fields, `Refusal`, the OpenAPI schema, a move in two steps |
| `test/tapestry-explorer-place-node-lib.test.js` | PC1 to PC12, PW1 | `explorerChange.js`'s new pure rules, `answerOf`'s passed fields, the words |
| `test/tapestry-explorer-place-node.test.js` | PL1 to PL21 | the page, rendered in Node: who sees what, the add card, the take-out, the toasts, the panels, focus, the looks pinned to `PlaceInConcept.dc.html`, one busy state with story 10's move (PL21, review 2) |

Operations suites under `test/operations/**` are found by the registry's `operations` expansion. The two Explorer suites are registered in `test/registry.js`, after the delete-node suite.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 Who sees the controls | PN1: list-node-concepts answers `takesMemberships`, true for a word or a concept header, false for a tag, a graph rule's element, a set, a superset, a JSON Schema node and a property, in agreement with add-to-concept | `test/operations/graph/place-a-node.test.js` | integration (stack-free) |
| AC1 | PN2: the declared result lists `takesMemberships` as a required boolean; `memberRefusal(facts, hit)` is the one definition `theNode` and list-node-concepts both use | same | integration |
| AC1 | PC2: `placeShown` is true only for a writer on a page whose place is an element, when the operations take the node | `test/tapestry-explorer-place-node-lib.test.js` | unit |
| AC1, AC7 | PC3: `lineStates` gives none for a reserved key, last for the one line left, none for a line refused, else remove | same | unit |
| AC1 | PL1: the owner and an admin see CH5 at the right end of the card's head and CH6 on each line, named in full; nothing is sent | `test/tapestry-explorer-place-node.test.js` | component |
| AC1 | PL2: no control for a reader who may not write, a reader with no role, a node the operations refuse, or a superset; nothing read for it and nothing sent | same | component |
| AC1, AC7 | PL3: the last concept's line holds CH241, not CH6, with CH5 then CH14; another author's word has CH5 alone; a word line beside it has no control | same | component |
| AC2 Add: the card | PN3: list-concepts takes `takes`; each row then says whether add-to-concept takes elements into it, in agreement with add-to-concept over every row; without it the rows are unchanged | `place-a-node.test.js` | integration |
| AC2 | PN4: `addRefusalOf({ oKey, uuid, hasSuperset })` gives reserved-key, then no-superset, then made-elsewhere, else null; `theConcept` and list-concepts both use it | same | integration |
| AC2 | PC4: `addChoices` keeps the concepts that take elements and are not one of the card's lines | lib | unit |
| AC2 | PC5: `placeSetChoices` (first named `setChoices`) puts the superset first, then the sets by name without case, then by key | lib | unit |
| AC2 | PC6: `addLine` is CH228 with the concepts in bold, joined as the card joins sets | lib | unit |
| AC2 | PL4: the add card opens under the head and above the lines: CH220, CH222 over CH223 with focus, the filled button disabled in CH229's second form, Cancel; one list-concepts read with `takes=true`, `pov=everyone`; CH221 for another author's word | page | component |
| AC2 | PL5: the concept chooser lists the concepts Rover may join, keys in mono, filter CH30, captions CH224 and CH226, X85 while reading, X43 with Try again, CH225 when none is left | page | component |
| AC2 | PL6: choosing a concept shows its superset (CH227), list-sets, CH228 and CH229; the set chooser lists the superset first under CH143; a set or another concept changes the line | page | component |
| AC2 | PL7: Cancel and the opener again close the card at once, send nothing, and return focus to the opener | page | component |
| AC3 Added | PC7: `addToast` is CH72 with the concept and the change entry's id, no "Open {name}", the tick | lib | unit |
| AC3 | PL8: adding sends one POST of `{ node, concept }` (and `set` when not the superset); CH230; the card disabled while it goes | page | component |
| AC3 | PL9: added: the card closes, both reads run again with the page drawn, the new line, K6, the toast CH72 with See the change and Close (CH64), focus to the opener | page | component |
| AC3, AC7 | PL10: added from CH241's CH5: that control opened the card; once dog is no longer the last, focus goes to the card's title | page | component |
| AC3 | PL11: already-element: the card closes and reads again; CH235 with Close alone, named CH240, no tick | page | component |
| AC4 Fields | PL12: `invalid-fields`: describe-concept for the concept; CH43 and CH73 in the card; CH231 over the fields, each problem under its input with `aria-invalid` and `aria-describedby`; focus on the first; the next add sends the fields typed; another concept clears them | page | component |
| AC5 Add: other refusals | PN5: name-in-use carries `holder`; author-claim carries `author`; other-concept carries `other` and `via`; no other refusal carries them | `place-a-node.test.js` | integration |
| AC5, AC8 | PN6: `Refusal` copies `author`, `other`, `via` and `holder` by shape; openapi's `REFUSAL_SCHEMA` and refusal.js's header name them | same | integration |
| AC5 | PC11: `addRefusal` gives name-in-use its own panel with the holder, and the shared panels otherwise | lib | unit |
| AC5, AC8 | PC12: `answerOf` passes on `input`, `holder`, `author`, `other` and `via` on refused, each to its shape | lib | unit |
| AC5 | PL13: name-in-use with holder (CH232, CH233, CH234), without (CH54, CH53); protected-concept (CH47); a 500 and a failed fetch (CH52, Try again sends the same add); any other code (CH54, CH53); a 401 to the gate; the choices stay; no page shows the operation's words | page | component |
| AC6 Take out | PC8: `takeOutFields` lists the section's keys but name and slug | lib | unit |
| AC6 | PC9: `takeOutToast` is CH237, then CH238 naming the fields in backticks | lib | unit |
| AC6 | PL14: taking out asks nothing, sends one POST of `{ node, concept }`; CH236, aria-disabled and focusable; the card's other controls ignore presses | page | component |
| AC6, AC7 | PL15: removed: the line goes, dog shows CH241, K5, the toast CH237 with CH238 (one field, many, none), focus on the card's title | page | component |
| AC6 | PL16: already-removed: reads again; CH239 with Close alone, named CH240; no tick; focus on the card's title | page | component |
| AC3, AC6 | PL21 (review 2): one busy state with story 10's move. While a move goes, the add card's concept button, set button, filled button and Cancel are off and its filled button sends no add; the add refusal's Try again is aria-disabled and sends nothing; the take-out panel's Try again is aria-disabled and sends nothing. While a take-out or an add goes, the move panel's Try again is aria-disabled and sends no move | page | component |
| AC8 Take out: refused | PC10: `takeOutRefusal` gives each refusal's title, sentence, ways, and whether the line hides its control or the card reads again | lib | unit |
| AC8 | PL17: firmware-membership (CH242) and author-claim (CH243): the panel under the lines and above the word types, CH48's title, no way on; that line's CH6 gone for the visit, through a re-read; back on a new visit | page | component |
| AC7, AC8 | PL18: other-concept (CH244, its CH6 sends the other take-out), last-concept (CH48 with CH5 and CH14, the card reads again), protected-concept, unreached, reserved-key and other-concept without `other` (CH54, CH53); each keeps the line's CH6; the panel goes when the next change starts | page | component |
| AC9 Moving | PN7: Whiskers, in pet alone, added to beagle then taken out of pet, is in beagle alone, in beagle's elements and not pet's; each step recorded a change entry | `place-a-node.test.js` | integration |
| AC9 | PL19: a move in two steps on the page: dog alone, cat added from CH241's CH5, dog taken out: cat alone with CH241 and K5 | page | component |
| AC10 Looks and reach | PW1: WORDS holds CH5, CH6, CH143, CH48, CH220 to CH244 as the words file gives them | lib | unit |
| AC10 | PL1: each CH6's accessible name names Rover and its concept in full | page | component |
| AC10 | PL20: explorer.css carries `PlaceInConcept.dc.html`'s rules (lines 17, 28, 29, 31, 33, 35, 36, 37 and 49 cited, each guarded) as `.explorer-place-*`; the narrow block under `max-width: 1023px` with `.explorer-place-text { flex: none; width: 100% }`; tokens alone, no motion; `ChooserCard`, `PickButton.jsx`, `ConceptFieldInputs.jsx`, ChangeFailure's `sentence` and `ways`, Toast's `tick` and ChangeForm's `className` | page | file check |

Count per criterion (a test that covers two criteria counts in each):

| Criterion | Tests |
|---|---|
| AC1 Who sees the controls | 7 (PN1, PN2, PC2, PC3, PL1, PL2, PL3) |
| AC2 Add: the card | 9 (PN3, PN4, PC4, PC5, PC6, PL4 to PL7) |
| AC3 Added | 6 (PC7, PL8 to PL11, PL21) |
| AC4 Fields that need a change | 1 (PL12) |
| AC5 Add: any other refusal | 5 (PN5, PN6, PC11, PC12, PL13) |
| AC6 Take out | 6 (PC8, PC9, PL14, PL15, PL16, PL21) |
| AC7 The last concept | 5 (PC3, PL3, PL10, PL15, PL18) |
| AC8 Take out: refused | 6 (PN5, PN6, PC10, PC12, PL17, PL18) |
| AC9 Moving in two steps | 2 (PN7, PL19) |
| AC10 Looks and reach | 3 (PW1, PL1, PL20), and the roles `status` and `alert` checked in PL9, PL13, PL17 |

41 tests in all: 7 PN, 13 PC and PW, 21 PL (PL21 added during implementation, below).

### Depends on story 15

Story 15, "Make a concept" (ADR tapestry-explorer-change/0015), is built on `A12.6-make-a-concept` and merges to staging first. ADR 0019 assumes these of its pieces; the tests that read them are marked `[story 15]` in their messages:

| Test | Story 15 piece |
|---|---|
| PC1, PC12 | `answerOf` passes `input` and `holder` on refused |
| PL11, PL16 | Toast's `tick` prop: no tick on a "Nothing changed" toast |
| PL13 (name-in-use with holder) | `Refusal` copies `holder`; `answerOf` passes it |
| PL20 (last two checks) | Toast takes `tick`; ChangeForm takes `className` |
| PN5, PN6 (holder part) | name-in-use's `holder` on the server, and `Refusal`'s copy of it |

If story 15 has not landed when this story is built, ADR 0019 Decision 15 has this branch make the same edits, and the same tests hold.

## Edge cases

- [x] The concept **word** on a line, from the page read and the card's read: no control, and it does not stop the other line being the last (PL3, PC3).
- [x] Every concept already taken: CH225 and Cancel alone (PL5).
- [x] A filter that matches nothing: CH226 (PL5).
- [x] list-concepts and list-sets still reading, or failed (PL5, PL6).
- [x] Another author's word: CH221 in the add card; CH241 with CH5 alone, no CH14 (PL3, PL4).
- [x] A race: another reader added first (`already-element`, PL11), took out first (`already-removed`, PL16), or took the other concept out first (`last-concept`, PL18).
- [x] A take-out section with only name and slug: CH237 alone; with two fields: CH238's many form (PL15).
- [x] A refusal that names nothing it should (`name-in-use` without `holder`, `other-concept` without `other`): falls back to CH54 with the code (PL13, PL18).
- [x] A hidden CH6 survives the card reading again, and returns on a new visit (PL17).
- [x] Presses while a change is out are ignored (PL8, PL14).
- [x] list-concepts without `takes`: rows unchanged for every other caller (PN3; existing suites LC1 and list-concepts-one still pass).
- [x] Agreement sweeps: `takes` and `takesMemberships` agree with what add-to-concept actually refuses, over every list-concepts row and eight kinds of node (PN1, PN3).
- [ ] Light and Dark, 44 px targets, the 2 px focus outline, and 760 px with nothing scrolling sideways: not checkable in Node. The Implementer compares against `PlaceInConcept.dc.html` and the redrawn Main, MoveElement and Refused in a browser; the Reviewer checks. PL20 pins the CSS rules those looks come from.
- [ ] "Delete Rover…" opening A12.14's confirmation from CH241: PL3 checks that CH14 stands; what it opens belongs to the delete-node suite.

## Test infrastructure

- Test framework: Node built-in runner (`node test/test.js`). A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
  - The operations suite runs the real operations against a membership seed in a child process (`test/helpers/graphOpsSuite.js`, `test/helpers/membershipGraph.js`). It never writes to any live graph.
  - The page suites render React in Node (`test/helpers/jsxRender.js`) with the delete-node suite's harness: a stand-in router, the design system's Button and Card, recorded focus, the ExplorerPage stand-in with its toast, and a fake fetch that answers by kind.
- Firmware state: none. The seed carries the firmware concepts it needs.
- Fixtures: dog, cat (sets house cats and barn cats; JSON Schema with coat and indoor), breed, farm, pet, word, set; Rover (own), Rex (another author's), Fido (a graph rule's element), dog's superset. The SBA pubkey is never written; the author keys are made-up hex.
- Existing suites changed: `test/operations/graph/list-concepts.test.js` (LC1's inputs and `/docs` allow `takes`), `list-concepts-one.test.js` (`/docs` names allow `takes`), `list-node-concepts.test.js` (NC6 allows `takesMemberships`). Each change cites ADR 0019 and the PN test that pins the new field.

## How to run

```
node test/operations/graph/place-a-node.test.js
node test/tapestry-explorer-place-node-lib.test.js
node test/tapestry-explorer-place-node.test.js
npm test
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-15 at commit `300e56ea5` (branch `A12.7-place-a-node`, staging with delete-a-node merged, story 15 not yet on it):

```
  FAIL  PN1 [AC1; Decision 2]: list-node-concepts answers takesMemberships, ...
        PN1 (ADR tapestry-explorer-change/0019 Decision 2): a word in two concepts (Two Home, beagle and pet): the answer carries
        takesMemberships, always (...); got the keys ["node","pov","concepts","wor...
  FAIL  PN2 [Decision 2]: the declared result lists takesMemberships as a required boolean ...
        PN2 (...): the declared result's properties hold takesMemberships, a boolean; got undefined; the declared result requires
        takesMemberships; got ["node","pov","concepts","wordTypes"]; ...; _memberships.js exports memberRefusal(facts, ...
  FAIL  PN3 [AC2; Decision 3]: list-concepts takes `takes`: ...
        PN3 (...): list-concepts lists an input takes; got ["concept","counts","placement","pov","limit","cursor"]; takes is a
        boolean, false by default, as counts and placement are (...); got null; /docs lists takes among list-concepts' ...
  FAIL  PN4 [Decision 3]: _elements.js's addRefusalOf({ oKey, uuid, hasSuperset }) ...
        PN4 (...): _elements.js exports addRefusalOf (...); got undefined; theConcept chooses its refusal through addRefusalOf
        (...); list-concepts computes takes through addRefusalOf
  FAIL  PN5 [AC5, AC8; Decision 4]: name-in-use carries holder; author-claim carries author; other-concept carries other and via; ...
        PN5 (...): niu-name: holder is the other element, {"tapestryKey":"8f68d117-…","name":"Lucky","key":null} (...); got undefined; ...
  FAIL  PN6 [Decision 4]: Refusal copies author, other, via and holder by shape ...
        PN6 (...): author is copied as "abab…"; got undefined; other is copied as {"tapestryKey":"tk-o","name":"golden retriever"};
        got undefined; via is copied as {"tapestryKey":"tk-v","name":null}; got undefined; holder is copie...
  PASS  PN7 [AC9]: a move in two steps: Whiskers, in pet alone, added to beagle and then taken out of pet, is in beagle alone, ...
operations: tapestry-explorer-change #19, place a node: 1 passed, 6 failed, 0 skipped

  FAIL  PC1: explorerChange.js exports the ADR's functions, and RESERVED_KEYS equals _elements.js's X.RESERVED_KEYS
        PC1: explorerChange.js exports ["placeShown","lineStates","addChoices","setChoices","addLine","addToast","takeOutFields","takeOutToast","takeOutRefusal","addRefusal"] ...
  FAIL  PC2: ... PC2: explorerChange.js exports no function placeShown (ADR tapestry-explorer-change/0019, Implementation notes, "Shared rules")
  (PC3 to PC11 likewise: no function lineStates, addChoices, setChoices, addLine, addToast, takeOutFields, takeOutToast, takeOutRefusal, addRefusal)
  FAIL  PC12: ... input: "concept" [story 15, ADR 0015 Decision 4]; got undefined; author: "9a9a…"; got undefined; ...
  FAIL  PW1: ... WORDS has no CH5; WORDS has no CH6; WORDS has no CH143; WORDS has no CH48; WORDS has no CH220; ...
  0 passed, 13 failed

  FAIL  PL1: ... the card's head is an explorer-change-head row holding its title and CH5; the head holds "Add Rover to a concept" (CH5); ...
        dog has a line (explorer-place-line) in the card; cat has a line (explorer-place-line) in the card
  PASS  PL2: no control for a reader who may not write, a reader with no role, a node the operations refuse, or a superset; ...
  FAIL  PL3: dog has a line (explorer-place-line); the card reads "Concepts Rover is an element ofAn element of the concept dog. ..."
  FAIL  PL4 to PL9, PL11 to PL13: the card's head holds "Add Rover to a concept" (CH5); the card reads "Concepts Rover is an element of..."
  FAIL  PL10: dog's line holds CH241's CH5
  FAIL  PL14 to PL18: cat's line holds "Remove Rover from cat" (CH6); the lines read []
  FAIL  PL19: CH241's CH5: not on the page
  FAIL  PL20: explorer.css has a rule for .explorer-place-line (the drawing's .pc-line, line 28); ... ; Chooser.jsx exports ChooserCard;
        PickButton.jsx exists; ConceptFieldInputs.jsx exists; ChangeFailure takes sentence and ways; Toast takes tick [story 15];
        ChangeForm takes className [story 15]
  1 passed, 19 failed
```

Why the passes pass:

- **PN7** is a move in two steps through the operations that exist today. It guards that the two writes compose; it needs no new code.
- **PL2** asks that no control shows to a reader who should not see one. None shows today, so it passes. Each case first checks that the card and its lines are drawn, so the pass is about the controls and not an empty page. It stands to catch a control shown to the wrong reader.

Every PL20 guard on the drawing's own lines passes, so the CSS pins read the drawing as it stands.

Existing suites after the changes (all pass):

| Suite | Result |
|---|---|
| `test/operations/graph/add-to-concept.test.js` | 60 passed, 0 failed |
| `test/operations/graph/remove-from-concept.test.js` | 36 passed, 0 failed |
| `test/operations/graph/list-node-concepts.test.js` | 10 passed, 0 failed |
| `test/operations/graph/list-concepts.test.js` | 20 passed, 0 failed |
| `test/operations/graph/list-concepts-one.test.js` | 15 passed, 0 failed |
| `test/tapestry-explorer-*.test.js`, the 61 suites besides the two new ones | every suite 0 failed |
| `bash scripts/harness-lint.sh` | clean (0 violations) |

## Changed during implementation

The Implementer reported three faults on the test side at `62dccbafd` and did not edit tests. Each was judged against ADR 0019 and fixed in the test, because the test, not the build, was wrong:

| Test | The fault | The fix |
|---|---|---|
| PL3, PL4 (Rex's page) | The helpers that find the card's title (X134) and "Add {name} to a concept" (CH5) always filled in Rover, so on Rex's page they found nothing and the Rex checks could not pass. | The helpers take the page's own name from its h1: Rover on Rover's page, Rex on Rex's. |
| PL13 (a 500 and a failed fetch) | "The concept and the set stay chosen" was checked after pressing Try again. The fake answers the retry with its default `added`, and Decision 6 closes the card on success, so the check read a closed card. | The check runs while the refusal stands, before Try again. Try again is still checked to send the same add. |
| wiring S4 (`test/tapestry-explorer-wiring.test.js`) | The Explorer's address list lacked `/api/tapestry/graph/remove-from-concept`, which the card sends (Decision 9). The story's other addresses were already listed: add-to-concept, list-concepts, list-sets, describe-concept and list-node-concepts. | `remove-from-concept` is added to the list, with a comment naming story 19. |

After review 2 and the merge of staging `54f216d1f` (edit a word, story 20, PR #493), at `e70534f6b`, two more test-side changes. Neither changes an assertion that was there before:

| Test | What changed | Why |
|---|---|---|
| PL1 to PL19 (the fixture) | The fake now answers `GET describe-section` (kind `section`), and serves `POST move-element` (kind `move`) for PL21. The `section` answer follows `describe-section.js`'s order for the fake's graph: `made-elsewhere` for a node the operations refuse (Fido, the superset); for another author's word (Rex) the node is kept beside, so a new name is `not-own-node`; `reserved-key` for the word concept; `not-its-concept` for a concept the word is not in; then `yes` with the section the fake holds for that concept (add and take-out keep it as `json-tag`), else `no-section`. So on Rover's page an owner sees "Edit Rover's fields" for dog, as a real instance would. `list-node-fields` reads the store, which the fake leaves `missing`. `describe-section` reads the graph's json tag, so the two answers can differ here as they can on an instance. | Since story 20, an owner's word page reads `describe-section` for the concept it is seen from (ADR tapestry-explorer-change/0020 Decisions 3 and 4). The suite throws on an address it does not serve, and `withPage` checks that none was asked, so 19 of 20 failed with "the page asked for an address the test does not serve: GET /api/tapestry/graph/describe-section?node=tk-rover&concept=tk-dog". Story 20's Tester served the same read in story 10's move suite (`4fe4586ad`). |
| PL21 (new) | One busy state across add, take-out and move. A page over `twoGraph` whose moves read lets Rover leave house cats (`movesOf`). (1) The add card is open with farm chosen and a move is held: the concept button, set button, filled button and Cancel are off (disabled or aria-disabled, as PL8 reads them, since ChangeForm and PickButton use `disabled`). "Add Rover to farm" pressed sends no add, and once the move is in the filled button is live again. (2) The add's 500 refusal is up and a move is held: its Try again is aria-disabled and sends no add. (3) The take-out's 500 panel is up and a move is held: its Try again is aria-disabled and sends no take-out. (4) The move's 500 panel is up and a take-out is held, then again with an add held: its Try again is aria-disabled and sends no move. | Review 2, Blocking 1: `locked={remove.sending}` left the add card live while a move went, and its filled button sent `add-to-concept` before the move's answer. Review 2, R2.1: neither panel's Try again was aria-disabled while another kind of change went. The Implementer fixed both in `0e760cfeb`, which may not add checks, so the Reviewer asked the Tester for a check. |

PL21 passes at `e70534f6b`. To show it bites, it was run in a throwaway worktree of `e70534f6b`, with this suite copied in and one line of the build reverted at a time (none of this committed):

| Reverted in the throwaway copy | PL21 |
|---|---|
| `WordConcepts.jsx`: `locked={remove.sending \|\| moveOff}` back to `locked={remove.sending}` (the line before `0e760cfeb`) | FAIL: the four add-card controls not off; "Add Rover to farm" sent 1 add; the add refusal's Try again not aria-disabled and sent 1 more |
| `WordConcepts.jsx`: the move panel's `off={busy}` back to `off={moveOff}` | FAIL: the move panel's Try again not aria-disabled while a take-out goes, nor while an add goes |
| `WordConcepts.jsx`: `aria-disabled={off}` taken off the take-out panel's Try again | FAIL: the take-out panel's Try again not aria-disabled while a move goes |
| `PlaceAddCard.jsx`: `if (off) return;` taken out of `go` | FAIL: the add refusal's Try again, pressed while a move goes, sent 1 more add |

The first reverted line, as run:

```
=== M1: locked={remove.sending} (the line before 0e760cfeb)
  FAIL  PL21: one busy state: while a move goes the add card is off and sends no add, its refusal's Try again too; the take-out and move panels' Try again wait while any change goes
        PL21 (review 2 Blocking 1 and R2.1; story Deviation 15; ADR tapestry-explorer-change/0019 Decision 6; ADR tapestry-explorer-change/0010 Decision 6): add card: the concept button is disabled or aria-disabled while a move goes; add card: the set button is disabled or aria-disabled while a move goes; add card: the filled button is disabled or aria-disabled while a move goes; add card: Cancel is disabled or aria-disabled while a move goes; add card: "Add Rover to farm" pressed while a move goes sends no add-to-concept; got 1; add refusal: its Try again is aria-disabled while a move goes; add refusal: its Try again pressed while a move goes sends no add-to-concept; got 1 more
  20 passed, 1 failed
```
