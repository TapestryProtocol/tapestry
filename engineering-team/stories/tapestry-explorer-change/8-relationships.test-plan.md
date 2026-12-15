# Test Plan: Story 8 — Add and remove a relationship, and move one of its ends

**Story:** `engineering-team/stories/tapestry-explorer-change/8-relationships.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0008-relationships.md`
**Date:** 2026-12-15

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 Who sees the controls | RC1 (the owner and an admin: the caption line is the head row, `.explorer-word-rel-change-head` with `tabIndex` -1, CP8 at its left and "Add a relationship" (CH8), a text control, as its last child; one read of `list-relationship-types`; "Move" then "Remove" in the row's last cell, `.explorer-rel-controls`, after "Preview", named by CH95 and CH9, on the rows of LIVES_ON, CHILD_OF and KNOWS; none on HAS_ELEMENT, which is reserved, nor on FRIEND_OF, which nobody declares; CH74 under the caption); RC2 (a signed-in reader and a reader with no role: no CH8, no row control, no CH74, no types read; while the types read is out, and after a 500 or a failed fetch, CH8 shows and no row control or CH74 does; once it answers, the rows take their controls); CL27 (`relationshipControls`); LT1 to LT7 (the read); LT8 (a declared alias the operations' `type` input refuses is in neither list, and `add-relationship` refuses it `invalid-input`); RC17 (CH74 stands only while a card draws a row of a reserved type: not with every type filter off) | `test/tapestry-explorer-relationships-change.test.js`, `test/tapestry-explorer-change-lib.test.js`, `test/operations/graph/list-relationship-types.test.js` | page, unit, operation |
| AC2 The form of a new relationship | RC3 (CH8 open, `aria-expanded` true; the form's title CH78; a fieldset with the legend CH79 over the radio buttons CH80, chosen and focused, and CH81; the choosers CH82 and CH85; one filled button, CH141, disabled; no CH86 yet; Cancel closes it at once, sends nothing, and focus returns to CH8); RC4 (the chooser of types: CH30's filter, a row per type with the element's name and the type in mono, CH83 with "relationship type" in bold; the filter by name or type without case; Esc closes the card alone and focus returns to CH82; a choice closes it and the button reads the type in mono); RC5 (no type to add: CH84, its bold and `alias` in mono, in CH82's place, then "New element" (CH1) to the relationship type concept's Elements tab with the state `{ open: 'new-element' }`, where the form of a new element opens, once: the entry is then replaced in place without `open`; a failed types read: X43 with "this graph" and Try again, which reads again); CL29 (`newRelationship`); CL36 (`fillRuns`) | `test/tapestry-explorer-relationships-change.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC3 The chooser over the whole graph | RC6 (CH75 while the box is empty, with no rows and no read; nothing read before the pause; then one read of `search-explorer` with `{ q, limit: 10, offset: 0, pov: everyone }`; a row is three parts: the name, the kind line (K5 with the concept in bold), the key cut to 8 in mono; 12 matches show 10 rows and CH76 with 2; none: CH77 with the words; `bad-query` reads as none; a 500 shows X43 with "the whole graph" in the card; an answer for words no longer in the box is dropped; a 401 goes to the gate); CL35 (`graphChoices`) | same | page, unit |
| AC4 Added, or not | RC7 (once a type and a node are chosen: CH86 with the type in mono, the node's name on CH85's button, the filled button CH87; CH81 turns CH86 round; one JSON POST of exactly `{ from, to, type }`; every control of the form disabled while it goes; then the form closes, the tables read again, the new row shows, the toast CH88 with "Saved." in bold and the type in mono, "See the change" (CH34) to the change entry, "Close" named by CH64; focus on CH8); RC8 (already there: the form closes, the tables read again, CH89 with "Close" alone); RC9 (a refused add, at the form's top under its title, titled CH43: CH90 for `unknown-node` on the other node's end, without CH53; CH54 for the word's end; CH47 naming dog (the word's concept) or place (the chosen node's), with no lookup, or yard, through one `lookup-nodes` read; CH54 when that read fails; CH52 with Try again, which sends the same body and then adds it, for a 500 and a failed fetch; CH54 with CH53 for `undeclared-type`; a 401 to the gate; the form keeps its choices; none of the operation's words); CL31 (`relationshipOutcome`); CL32 (`lostEnd`); CL33 (`heldConcept`); CL37 (`answerOf` keeps `input` and `step`) | same | page, unit |
| AC5 Remove | RC10 (no question first; one JSON POST of the row's `{ from, to, type }`; while it goes, "Remove" reads CH91 with `explorer-text-control-going`, `aria-disabled` and not `disabled`, "Move" `aria-disabled`, and a press on either does nothing; then the tables read again, the row is gone, the toast CH92 with "See the change" and "Close"; focus on the head row); RC11 (already gone: CH93 with "Close" alone; `undeclared-type`: a panel at the top of "From this word", above its table, titled CH94, reading CH54; a 500: CH52 with Try again, which sends the same body and then removes it) | `test/tapestry-explorer-relationships-change.test.js` | page |
| AC6 Move | RC12 (the move card, `.explorer-rel-move`, in the row under its row, one cell across every column; its title an `h3`, CH96; "Move" open, `aria-expanded` true and `explorer-control-open`; one `describe-relationship` read of the row with `pov=everyone`; CH97 focused; no filled button before a choice; no CH102 for a relationship with no properties; Cancel closes it and focus returns to "Move"; "Move" again closes it); RC13 (CH102 with `since` in mono; the filled button disabled while the read is out and after it failed; a failed read shows X43 with "this relationship" and Try again, which reads again); RC14 (an out row and an in row: CH98 with the type in mono, the node's name on CH97's button, CH99; one JSON POST of `{ steps }`, the removal then the addition, the word keeping its end; every control of the card disabled while it goes; then the card closes, the tables read again, the row has moved, the toast CH100 with the word's end first, "See the change" to the add step's change, "Close" named for the moved relationship; focus on the head row); RC15 (the card's body is the CH101 panel alone, with no title, filled button or Cancel under it, and the card takes focus; CH90 for `unknown-node` in the add step, with the chooser CH97 kept in the panel, and choosing again brings back the card with that node chosen and CH97 focused; CH54 in the remove step, CH47 naming dog, CH52 with Try again, which sends the same steps and then moves it, none of these with a chooser; "Move" again closes the card); RC17 (while a removal goes, the move card's filled button is disabled and a press sends nothing; once it is done, the card keeps the node chosen and the button is enabled); CL28 (`relationshipEnds`); CL30 (`moveSteps`); CL31 (`moveChange`); CL34 (`propertyNames`) | `test/tapestry-explorer-relationships-change.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC7 Looks and reach | RC16 (in `explorer.css`: the head row as a flex row with CH8 at `margin-inline-start: auto`; `.explorer-rel-controls` with `white-space: nowrap`; `.explorer-text-control-going` with `var(--text-muted)`; `.explorer-rel-move` with `max-width: var(--container-prose)`; CH74's rule with `var(--text-body)`; inside `@media (max-width: 1023px)`, the table's rows as a grid, `td.explorer-rel-controls` across the row (`grid-column: 1 / -1`) at its start (`justify-self: start`, `text-align: left`) with no height of its own, and the move row's cell across it, while the text controls stand `var(--control-h)` high; no color literal and no motion from the head row's rule to the file's end; `Chooser.jsx` exports `ChooserShell`; `GraphChooser.jsx`, `NewRelationshipForm.jsx` and `MoveRelationship.jsx` exist; the concept's Relationships tab draws the view as before); RC17 (the table that holds the controls takes `explorer-rel-change-table`; once chosen, each chooser's button is named through `aria-labelledby` by its words, then the choice: CH82 then the type, CH85 then the node, CH97 then the node; CH8 is not drawn while the form is open, and Cancel draws it again with focus; after the first add on a word with none, focus is on CH8, and after removing the last, on the head row; `{headRow}` stands once in `WordRelationships.jsx`; a refused removal's CH94 goes after an add or a move succeeds) | same | page, source |
| The Explorer's addresses | S4: the address list gains `list-relationship-types`, `add-relationship`, `remove-relationship` and `batch`. `search-explorer`, `describe-relationship` and `lookup-nodes` are listed already. | `test/tapestry-explorer-wiring.test.js` | source |
| The words | CW7: CH8, CH9 (the control and its accessible name), CH74 to CH94, CH95 (the same), CH96 to CH102 and CH141 equal the words file. W2: CH95's accessible name stands in its "Where it stands" column, so W2 reads it there (an `ELSEWHERE` entry). No new gap. | `test/tapestry-explorer-change-lib.test.js`, `test/tapestry-explorer-lib.test.js` | unit |

## Fixtures

**The operation suite** runs on `test/helpers/graphOpsSuite.js`'s seed, which holds the relationship type concept with:
- HAS_ELEMENT, REFERENCES and AUTHORS, which firmware declares;
- CITES and DEPENDS_ON, which an admin declared;
- BROKEN, whose json does not parse, and NO_ALIAS, whose json names no alias.

It adds three elements: "also cites" (a second CITES), "follows" (FOLLOWS, which the instance's code makes), and "Lives on" (a capital, to test the order without case). A second seed has no relationship type concept.

**The page suite's fake graph** holds Rover, an element of dog, with five relationships:
- Rover LIVES_ON the farm, and Rover CHILD_OF Bella, from the word;
- Spot KNOWS Rover, which holds the property `since`;
- Max FRIEND_OF Rover, a type nobody declares and nothing reserves;
- HAS_ELEMENT from dog's superset, which is reserved.

The barn, an element of place, is the node chosen in most tests.

`list-relationship-types` answers child of, knows and lives on, and reserves FOLLOWS, HAS_ELEMENT and REFERENCES. The fake's writes answer as the operations do:
- `add-relationship` adds, or answers `already-there`;
- `remove-relationship` removes, or answers `already-gone`;
- either refuses `unknown-node` with `input` for a key it lacks;
- `batch` runs the two steps and rolls both back when one refuses, naming the step.

Each recorded change takes the next id, `tk-change-1`, `tk-change-2`. The word page's own `delete-node` dry run is refused `firmware-node`, so story 7's control stays away.

## Words the plan pins

- **CH9 and CH95** are each `[control, accessible name]`. CH95's accessible name is the last string quoted in its "Where it stands" column.
- **CH84's `alias`**, in backticks in the words file, shows in mono without them. `fillRuns` reads backticks as mono marks (CL36).
- **CH100** is filled with `{from}` the word's name, whichever way the row runs, as the words file says: "Rover KNOWS Spot is now Rover KNOWS the barn".
- **CH102's `{properties}`** is the names in mono, joined by " and ".
- **X43's fills** are FILLS.graph ("this graph") for the types read, FILLS.theWholeGraph ("the whole graph") for the chooser, and FILLS.thisRelationship ("this relationship") for the move card's read.

## Where the plan places what the ADR leaves open

The owner may change any of these at this gate.

- **The rows' controls.** The page reads each control by its accessible name, CH95's or CH9's.
- **Which row a reserved type shows.** HAS_ELEMENT in the fixture stands in "To this word".
- **The form's place.** It is a `form` with `explorer-change-form`, story 4's `ChangeForm`. A refusal stands as its second child, under the title.
- **The choosers.** Each is a button with `explorer-chooser-button` whose card is `.explorer-chooser`, with rows `explorer-chooser-row` and the caption `explorer-chooser-caption`, as story 4's chooser has them.
- **Esc** is pressed in a chooser's filter box and bubbles.
- **The pause** before a search is waited out for 360 ms.
- **A row of the chooser over the whole graph** is three parts, each its own element: name, kind line, key.
- **The CH1 link** is followed to the Elements tab of the relationship type concept, whose page the fake serves. That tab's form of a new element shows the concept's name; its `describe-concept` read fails in the fake, which is enough to show that it opened.

## The earlier suites this story changes

- **`test/tapestry-explorer-change-lib.test.js`** gains CL27 to CL37 and CW7 after story 7's CW6, with a header paragraph. Earlier tests are untouched.
- **`test/tapestry-explorer-lib.test.js`, W2.** `ELSEWHERE` gains CH95's accessible name.
- **`test/tapestry-explorer-wiring.test.js`, S4.** The address list gains four addresses. S4 fails until an Explorer file names them.
- **`test/registry.js`** registers `tapestry-explorer-relationships-change.test.js` after `tapestry-explorer-delete-node.test.js`. The operation suite is found by `test/operations.test.js`.
- **The word relationships suite** (`test/tapestry-explorer-word-relationships.test.js`) is unchanged. It passes no role, so its tab shows no control and sends no types read.

## Edge cases

- [x] A type two elements declare: two entries (LT2).
- [x] A type the instance's code makes, declared all the same: reserved, not in `types` (LT2, LT3).
- [x] No relationship type concept: no types (LT5).
- [x] The types read still out, or failed: no row control (RC2).
- [x] No type to add (RC5).
- [x] A row from the word to itself: its `to` end moves (CL30).
- [x] A move whose steps both change nothing: `moved` with no change (CL31). The page shows CH100 for it (ADR 0008, Consequences).
- [x] A late search answer (RC6).
- [x] An unnamed other end: its worked-out name, else its key cut to 8 (CL28, CL29).
- [ ] A node outside every concept, and the concept's Relationships tab. Neither passes a role to the view, so neither can show a control. RC16 checks the concept's tab in source; no test renders either page here.
- [ ] Rows past the first page, where a reserved row would show CH74 only on its page. No test pages the tables.

## Not covered here

- **Light and Dark, a real 1024 px and 760 px window, and the 2 px focus outline as drawn.** Node has no layout. RC16 checks the rules in source. A browser smoke test on the local stack belongs before review; review 1 found none was run, and none has been run since.
- **A remount.** The stand-in renderer keys hook state by place but does not model React replacing a host element, so RC17 reads the source for the head row's one place in the tree beside its focus checks.
- **The floating card's single-open coordinator** across the two choosers. Story 4's suite covers `explorerFloating`; no test here opens both at once.

## Test infrastructure

- **Framework:** Node's built-in runner through `test/registry.js`, and `test/operations.test.js` for the operation suite.
- **Page rendering:** `test/helpers/jsxRender.js`, with story 7's harness copied and its fake graph replaced.
- **Operation suite:** `test/helpers/operationsHarness.js` over `test/helpers/graphFake.js`, as `add-relationship`'s suite runs. LT4 reads the rule module's exports in a child, as the rule's own suite does.
- **Firmware state:** none. Every suite is stack-free.

## How to run

```
node test/operations/graph/list-relationship-types.test.js
node test/tapestry-explorer-change-lib.test.js
node test/tapestry-explorer-relationships-change.test.js
node test/tapestry-explorer-wiring.test.js
node test/tapestry-explorer-lib.test.js
npm test
```

## Verification

The new tests fail with the current code, each because story 8 is missing. Confirmed on 2026-12-15, on `7b56a1976` plus this phase's test changes:

```
operations: graph list-relationship-types: 0 passed, 7 failed
  LT1 to LT7  src/operations/catalog/graph/list-relationship-types.js does not exist yet
tapestry-explorer-change #4: the rules every change shares: 32 passed, 12 failed
  CL27 to CL36  explorerChange.js exports no function relationshipControls (relationshipEnds, newRelationship, moveSteps,
                relationshipOutcome, lostEnd, heldConcept, propertyNames, graphChoices, fillRuns)
  CL37  with input: kept; got {"kind":"refused","code":"unknown-node"}
  CW7   WORDS has no CH8; WORDS has no CH9; …
tapestry-explorer-change #8: add and remove a relationship, and move one of its ends: 0 passed, 16 failed
  RC1   the caption line is the head row; one read of list-relationship-types; got 0; the row … ends with "Move" and "Remove"
  RC2   while the types read is out, CH8 shows; …
  RC3 to RC9  the head row holds "Add a relationship" (CH8)
  RC10 to RC15  the row … ends with "Remove" (or "Move")
  RC16  explorer.css has no rule for .explorer .explorer-word-rel-change-head; …
tapestry-explorer-wiring: 10 passed, 1 failed
  S4    no Explorer file names /api/tapestry/graph/list-relationship-types, …/add-relationship, …/remove-relationship, …/batch
tapestry-explorer-lib: 8 passed, 0 failed
```

RC2's reader cases pass now and are guards. Its other cases fail until the tab shows CH8.

## Corrections made at Implementation

1. **`order()`**. RC11 compares where the refused removal's panel and the table stand, but the harness copied from story 7 has no `order()`. It is added beside the tree readers: a node's place in a depth-first walk. RC11 asks what it asked before.
2. **`test/operations/graph/list-relationship-types.test.js`**. Two defects of the suite's own setup, fixed before the read existed: one harness run installs one graph fake, so the graph with no relationship type concept runs alone; and the rule's child was cached across calls with different types, so LT4 read the first call's empty judgments. Neither changes what a test asks.
3. **Review 1.** The review found that a coverage-map row could name a test that did not check the criterion's words: AC7's narrow layout mapped to RC16, which checked no rule under 1024 px. These changes were made, each written before the fix and failing on the round-1 code (`node test/tapestry-explorer-relationships-change.test.js`: 13 passed, 4 failed; the read's suite: 6 passed, 2 failed):
   - LT8 is new, and the read's fixtures gain the aliases "has breed" and "PART-OF". LT2's expected list is unchanged, since neither alias is a type the operations take.
   - RC5 checks that the form opens once: the entry is then replaced without `open`.
   - RC15 checks the refused card's shape and focus, and the chooser kept for `unknown-node`.
   - RC16 checks the narrow rule and CH74's color.
   - RC17 is new, for the review's other findings.
   - The suite's words gain X141.
