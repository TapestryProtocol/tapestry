# Test Plan: Story 3 — the-picture-of-a-words-atoms

**Story:** `engineering-team/stories/done/node-reduction-verdict/3-the-picture-of-a-words-atoms.md`
**ADR:** `engineering-team/decisions/done/node-reduction-verdict/0003-one-read-places-a-words-atoms.md`
**Date:** 2026-12-23
**Status:** Approved (by the owner, 2026-12-23: "Approve and build", with installing the project's listed packages)

## Coverage map

52 new tests, as approved, and ten added since ("Added while building and reviewing"). The server's are DA, the drawing's WA-L, the tab's WA-U.

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1, the tab | WA-L1 (its address) | `test/word-atoms-lib.test.js` (new) | unit |
| | WRP11 (third in the row, `?from=` and the route kept) | `test/tapestry-explorer-word-relationships.test.js` | rendered page |
| | NWP11 (a node that is no word doesn't get it) | `test/tapestry-explorer-non-word.test.js` | page |
| AC2, one concept at a time | DA1 to DA5 (which Atoms belong to which concept, the order of "Seen from") | `test/operations/graph/describe-atoms.test.js` (new) | the operation, over a fake graph and a store |
| | WA-L5, WA-L16 (the line over the picture) | `word-atoms-lib` | unit |
| | WA-U1, WA-U2, WRP11 (choosing another concept) | `test/word-atoms.test.js` (new) | page |
| AC3, the frame | DA15 (the sets on the way) | `describe-atoms` | operation |
| | WA-L3 (each node where the concept's own Graphical View puts it), WA-L4, WA-L11 | `word-atoms-lib` | unit |
| AC4, the Atoms | DA1; WA-L5 to WA-L7, WA-L11, WA-L12, WA-L14 (places, lines, a value shared) | `describe-atoms`, `word-atoms-lib` | operation, unit |
| AC5, proposed Atoms | DA6 to DA9 (DA7: what is proposed is what "Create its Atoms" then makes) | `describe-atoms` | operation |
| | WA-L8, WA-L16; WA-U4, WA-U5 | `word-atoms-lib`, `word-atoms` | unit, page |
| AC6, no Atom | DA2, DA10 to DA12, DA19 (each reason) | `describe-atoms` | operation |
| | WA-L9; WA-U6 | `word-atoms-lib`, `word-atoms` | unit, page |
| AC7, when they differ | DA13, DA14; WA-L10, WA-L16; WA-U5, WA-U7 | all three | operation, unit, page |
| AC8, using it | DA16, DA17 (no property tree, one too large, nothing changed, who may call it) | `describe-atoms` | operation |
| | WA-L13, WA-L15, WA-L17; WA-U3, WA-U8 to WA-U14 | `word-atoms-lib`, `word-atoms` | unit, page |
| ADR Decision 6, the words | WA-L2, all of AT1 to AT11 as approved | `word-atoms-lib` | unit |
| Docs and wiring | DA18, CC7; S2, S4 | `describe-atoms`, `catalog-counts`, `tapestry-explorer-wiring` | source |

**Four existing tests change what they expect**, each because the ADR changes what it pinned: WRL1 (a word's tabs), S2 (the modules the browser may import), S4 (the reads the Explorer sends) and CC7 (the catalog's rows).

## Added while building and reviewing

Each was seen failing before its fix.

- **WA-L18:** an Atom in an object whose own Atom is another concept's has no line from the word.
- **WA-L19:** every arrangement of up to six fields in objects, for lines through nodes and lines on top of each other.
- **WA-L20:** no line over the picture says more than the read does (AT12, AT13). **WA-L21 and DA22:** a dot in a field's name.
- **DA20:** the word's Tapestry JSON missing. **DA21 and WA-L22:** one property node under two nodes for one field. **DA23:** a list with over 1,000 properties in it.
- **SW47 of `loops-sweep`:** the new read over sets in a circle. That suite's SW24 asks for it, and the plan had left it out.
- **WA-L16, approved, changes one expectation:** an Atom in none of the word's concepts is said with AT13, not X300 (ADR Amendment 1, ratified by the owner on 2026-12-23). **WA-L2** gains AT12 and AT13.

## The word they draw

`test/helpers/wordAtomsFixtures.js` holds a stand-in shaped like Holland Lop on david.tapestry.ninja, by the fields its session listed on 2026-12-23: nine Atoms, six in *external source* and three in *word*. Values that weren't listed are made up. The server's suite gives `atomsGraph.js`'s own rabbit the same shape (DA2).

## Names this plan fixes

The ADR leaves these open; the tests settle them.

- **`explorerWordAtoms.js`** exports `buildWordAtoms({ word, concept, answer, coreNodes, properties })`, `layoutWordAtoms(graph)` and `atomLines(answer, conceptKey, WORDS)`. The last gives the lines over the picture as `{ text, values, reduction }`, `reduction` true for one with the link.
- **A node's kinds** are `atom`, `value` and `place`; `proposed` marks a dashed Atom or value, and its lines.
- **`unplaced`** counts every Atom that is in none of the word's concepts, also one whose property node moved into another concept's tree.

## Where these tests go further than the ADR's words

- **A field with a property node in the word's other concept of the same key** isn't said to have none (DA4).
- **Two property nodes for one field:** the one the write would use has the Atom, and the other says "no Atom". So does a property node that can't say its field (DA19).
- **Lines.** Each `IS_AN_ATOM_OF` line has a strip of its own at the left, and no line runs through a node it doesn't join (WA-L11, WA-L12). A second set's line to the word is marked as crossing, as in a concept's own picture.
- **On a phone** the word and its first column of Atoms are both on screen, 638 px of the drawing apart. That takes about half size at 340 px, so names open small there and "Zoom in" enlarges them (WA-L15, WA-U14). On a computer the least is 0.65, as in a concept's own picture.
- **A proposed line** isn't in the graph. The tests don't say what pressing one does. The rough build opened nothing.

## Edge cases

- [x] Objects three deep; an object with one field; a word with thirty fields, one and none.
- [x] Two concepts with one key; one property node in two trees, or in a tree the word isn't in.
- [x] A value of 1,978 bytes; a number, 0, an empty text, a list; the key of the word, of its tag and of a change entry.
- [x] A value that is the key of a node drawn already, or reads like a key the picture makes itself.
- [x] Sets in a circle; nine sets that hold the word; a concept header that is an element of itself.
- [x] After the Atoms are made: a value edited, a field added, a field gone, an object turned into a text, a property node cut or moved, the word's Tapestry JSON gone.
- [x] An instance with none of the concepts and types Atoms need.
- [x] **Not covered here: a real Neo4j,** and how long the read takes there. Tried on a scratch Neo4j 5.26.10; the ADR's Amendment 1 has the figures.
- [x] **By eye, at implementation,** in a browser on the built app: Light and Dark, 1,280 px, 760 px and 390 px, and that "Put back" is off again after another concept is chosen, which the page helper can't show.
- [ ] **On the owner's instance,** after a push: Holland Lop itself.

## Existing gaps this leaves

W2 of `test/tapestry-explorer-lib.test.js` holds every string of `explorerWords.js` to the product team's words file. It fails from the moment AT1 to AT11 are added until that file has them, which the ADR puts before the merge.

## How to run

One suite at a time, never the full gate against a running instance:

```
node test/operations/graph/describe-atoms.test.js
node test/word-atoms-lib.test.js
node test/word-atoms.test.js
```

## Verification

On 2026-12-23, on staging `aecfe0329` with this story's documents, with stand-ins for the project's packages (none are installed on this machine): **all 52 new tests fail**, and so do the four changed ones, each because the feature is missing.

```
operations: graph describe-atoms: 0 passed, 19 failed   (describe-atoms.js does not exist yet)
word-atoms-lib: 0 passed, 17 failed                     (WA-L1 the address, WA-L2 the words, the rest the missing module)
word-atoms: 0 passed, 14 failed                         (WordGraphical.jsx does not exist yet)
word-relationships: 11 passed, 1 failed  (WRP11)        word-relationships-lib: 5 passed, 1 failed  (WRL1)
non-word: 10 passed, 1 failed  (NWP11)                  wiring: 9 passed, 2 failed  (S2, S4)
catalog-counts: 14 passed, 1 failed  (CC7)
```

**A rough build, thrown away.** To be sure the tests can pass, I wrote the feature roughly in a copy of the repo. All 52 and the four changed ones passed there. Its code is not on this branch.

- **Faults put in on purpose.** Seventeen, one at a time. The tests caught sixteen. The one they missed, a value too long to be a key, has its case in DA10 now.
- **The older suites.** Of the 170 that touch the Explorer, the operations or their docs, 137 passed. 33 failed or didn't finish, nearly all for want of the project's packages. I ran those on the code as it is, and the results were the same but for two, both expected. The two:
  - W2, as under "Existing gaps this leaves".
  - HM23 of `help-matches-answers`: the CLI's skill file must also say what `graph describe-atoms` does in the section of its job.
- **Not run:** the rest of the gate. Many suites need the project's packages. Implementation runs them all once those are installed.
