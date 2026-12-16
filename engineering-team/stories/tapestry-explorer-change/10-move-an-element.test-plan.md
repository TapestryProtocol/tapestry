# Test Plan: Story 10 — Move an element from one set of a concept to another

**Story:** `engineering-team/stories/tapestry-explorer-change/10-move-an-element.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0010-move-an-element.md`
**Date:** 2026-12-15

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 Who sees the control | MV1 (the owner and an admin: one read of `list-element-moves` with `{ node }` alone; each line `.explorer-concept-line`, its sentence `.explorer-concept-sentence` and then its controls `.explorer-concept-controls`; on dog's line CH11 for show dogs, then for working dogs, in the line's order, each named CH127 and reading as closed; none for firmware breeds, which the read refuses `firmware-membership`, or for kennel, which has nowhere to go; one on pet's line, for its superset; none on word's line, which draws no controls element at all; the sentence as before); MV2 (a signed-in reader and a reader with no role: no control and no moves read; while the read is out, after a 500 or a failed fetch, and when it refuses the node: the lines and no control, and no failure panel in the card); CL45 (`moveControls`); LM1 to LM7 (the read) | `test/tapestry-explorer-move-element.test.js`, `test/tapestry-explorer-change-lib.test.js`, `test/operations/graph/list-element-moves.test.js` | page, unit, operation |
| AC2 The move card | MV3 (the control opens `.explorer-move-element` in its line, titled CH128, an `h3`; the control `aria-expanded` true and `explorer-control-open`; focus on CH129's button; only Cancel (CH27) after it before a choice, and no CH130; the control again closes the card with focus back on it; another set's control closes the open card and opens its own; Cancel closes, sends nothing, focus back); MV4 (CH30's filter; dogs first with "superset" (X183), then herding dogs and working dogs by name, each key cut to 8 in mono; show dogs, firmware breeds and kennel left out; CH143 with dog in bold; Esc in the chooser closes it, not the card, with focus on its button; Esc with no chooser open leaves the card open; a choice: the button reads the set, CH130 under it, the filled CH131, then Cancel last; a choice sends nothing) | `test/tapestry-explorer-move-element.test.js` | page |
| AC3 Moved | MV5 (one JSON POST of `move-element` `{ node, from, to }`; while it goes the filled button, Cancel, the chooser's button and every move control carry `aria-disabled` and never `disabled`; a second press of the filled button and of Cancel sends nothing and leaves the card open; `moved`: the card closes, `list-node-concepts` and `list-element-moves` run once more each, the lines stay while the card reads again, focus on the card's `h2` head (tabIndex -1), the toast CH132 with "Saved." in bold, "See the change" (CH34) to `tk-change-1` and "Close" named by CH64; then the new line and its controls; `already-moved`: CH133, "Close" alone, the card closed and focus on the head); CL46 (`moveOutcome`) | `test/tapestry-explorer-move-element.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC4 Refused | MV6 (the panel, role `alert`, alone in the card's place, titled CH134, takes focus: `firmware-membership` CH135 and `author-claim` CH136 with Rover's author cut to 8 and "…", after which show dogs' control is gone and working dogs' stays; `protected-concept` CH47 with dog; `not-in-from` CH54 with CH53, which opens the code alone in mono; for those two the control stays open while the panel shows, and pressing it closes the panel; a 500 then a failed fetch: CH52 with "Try again" (X33), which sends the same body each time, and the third answer, moved, takes the panel away and toasts; a 401 goes to the gate; none of the operation's words); CL47 (`moveSentence`) | same | page, unit |
| AC5 A press while a call is out | MV7 (the move held: the filled button pressed twice more and working dogs' control pressed send nothing and leave show dogs' card open, and no CH52 shows; released, the held answer's toast CH132; then working dogs' control opens its card. A 500, then Try again held: Try again is `aria-disabled` while it goes, a second press sends nothing; released moved, the panel goes, no CH52, the toast shows, and nothing more is sent) | `test/tapestry-explorer-move-element.test.js` | page |
| AC6 Looks and reach | MV8 (in `explorer.css`: `.explorer-concept-line` a wrapping flex row, gap `0 var(--space-2)`; `.explorer-concept-sentence` `flex: 1 1 320px`, `min-width: 0`; `.explorer-concept-controls` a wrapping flex row with a token gap; `.explorer-move-element` border-box, across its line (`flex-basis: 100%`), `var(--line-1) solid var(--border-hairline)`, `--radius-lg`, `--space-4` padding, a column with `--space-3` between its parts, `max-width: var(--container-prose)`; inside `@media (max-width: 1023px)`, the sentence `flex-basis: 100%`, the controls `justify-content: flex-start`, each control `min-height: var(--control-h)`; no color literal, no motion and no length but the sentence's basis in the new rules; `MoveElement.jsx` and `useElementMoves.js` exist); MV9 (dog's line: its four links before its two controls in the tab order; the open card in the line, after its controls) | `test/tapestry-explorer-move-element.test.js` | source, page |
| The Explorer's addresses | S4: the address list gains `list-element-moves` and `move-element`. | `test/tapestry-explorer-wiring.test.js` | source |
| The words | CW9: CH11 and CH127 to CH136 equal the words file. CH27, CH30, CH34, CH43, CH47, CH52 to CH54, CH64, CH143, X33, X135 and X183 are in WORDS already. | `test/tapestry-explorer-change-lib.test.js` | unit |
| The new operation's help | help-matches-answers (HM1 to HM3) runs over every operation, `list-element-moves` among them; LM7 adds that its help names no story, task or ADR. | `test/operations/help-matches-answers.test.js`, `test/operations/graph/list-element-moves.test.js` | operation |

## Fixtures

**The operation suite** runs on `test/helpers/moveElementGraph.js`'s seed through `graphFake.js`, the seed `move-element`'s own suite moves on, with the installed-firmware list `MG.firmwareListOf` gives it there. It reads `list-element-moves` for 29 of the seed's nodes: each kind the seed's header names (made here, lettered, another author's, a person node, a placeholder, firmware's own elements, nodes in two concepts and in two sets). LM3 adds two copies: one with a card set (labelled Set, no address) under beagle's superset holding toCommon, one with beagle's Properties Set made a set (`propertiesSetGraph.js`'s `align`, as move-element's ME46 does).

**LM5** holds the read to `move-element` itself. For each node and each row: every set the row offers is moved there, on a copy of the graph, and must answer `moved`; one copy holds the i-th offered move of every node, since a move of one node changes nothing another node's moves read. Every refused row is moved to another set of its concept and must answer the row's code. Every other set of the concept that `graph list-sets` lists and the row does not offer is moved to on one shared copy and must be refused, and that copy must end as it began. unkeyedN is left out: its `n` tag has no tapestryKey, which move-element can't take out until `lifecycle migrate` runs (a 500, not a refusal), and the read can't see that.

**The page suite's fake graph** is Rover's page. Rover, one of the instance's own words, is an element of dog, pet and word:
- dog: superset dogs (`tk-dogs-superset`); sets working dogs, herding dogs, show dogs, firmware breeds and kennel. Rover is directly in firmware breeds, kennel, show dogs and working dogs.
- pet: superset pets (`tk-pets-superset`), and lap pets. Rover is directly in pets.
- word: superset words. Rover is directly in it; the read leaves word out.

`list-element-moves` answers from what the fake holds: firmware breeds refused `firmware-membership`; kennel with nowhere to go; any other set to every set of its concept but itself, firmware breeds and kennel. `move-element` moves Rover in the fake (`moved`), answers `already-moved` when Rover is in `to` and not in `from`, and `not-in-from` otherwise. Each change takes the next id. `delete-node`'s dry run is refused `firmware-node`, so story 7's control stays away.

## Words the plan pins

- **CH127's `{set}`** and **CH128's, CH130's, CH132's and CH134's** are the name of the set the word leaves, as its line names it.
- **CH130's `{concept}`** is the name of the concept whose line holds the control; **CH143's** the same.
- **CH136's `{author}`** is the word's author, cut to 8 characters and "…": the read's `author` for a row it refuses, else the page's node author, since a move is refused `author-claim` only for the node's own author's letter.
- **CH132's and CH133's `{to}`** are the chosen set's name as the chooser listed it.

## Where the plan places what the ADR leaves open

The owner may change any of these at this gate.

- **The line** is an `li` with `explorer-concept-line`, its sentence a `span` with `explorer-concept-sentence`, then `explorer-concept-controls`, only where the line has a control.
- **The card** is a `section` with `explorer-move-element`, the line's last child, so it falls under the line at its full width.
- **The panel's focus** is a wrapper with `tabIndex` -1 around the alert; the plan reads it by its words.
- **A control the operation refused** (`firmware-membership`, `author-claim`) is gone from that concept's line only; the same set on another concept's line keeps its own.

## The earlier suites this story changes

- **`test/tapestry-explorer-change-lib.test.js`** gains CL45 to CL47 and CW9 after story 9's CW8, with a header paragraph. Earlier tests are untouched.
- **`test/tapestry-explorer-wiring.test.js`, S4.** The address list gains two addresses. S4 fails until an Explorer file names them.
- **`test/registry.js`** registers `tapestry-explorer-move-element.test.js` after story 15's suites. The operation suite is found by `test/operations.test.js`.
- **The word page's read suites** are unchanged: they pass no writer's role, so the card draws no control and sends no moves read.
- **`test/tapestry-explorer-delete-node.test.js`** (story 7) opens Rover's page as the owner, so the page now sends `list-element-moves`. Its fake graph serves that read with no set to leave, so the card draws no move control. No assertion changes. Added at implementation, when the suite failed on the address it did not serve.
- **`test/operations/graph/loops-sweep.test.js`.** The new read walks class threads, so SW24 holds its file on the sweep's list (no path of its own; it calls `conceptsReaching`), and SW41 calls it for Robin and Tom over the six loops: each concept, each set left and each set offered once, inside its time. Added at implementation, when SW24 failed on the new file.
- **`test/operations/graph/move-element.test.js`** is unchanged: the read calls move-element's helpers and changes none of them.

## Edge cases

- [x] A set firmware's definition puts the word in: no control (MV1, LM3, CL45).
- [x] A set with nowhere to go: no control (MV1, LM2, CL45).
- [x] A word in one concept's superset alone: one control, for the superset (MV1, pet's line).
- [x] A reserved concept's line (word): no control and no controls element (MV1, CL45).
- [x] A word in two concepts through one set: a row under each concept (LM2, firmware's string).
- [x] The read out, failed or refusing the node: no control, no panel (MV2).
- [x] A refusal that would repeat: that set's control goes (MV6).
- [x] A second press while a call goes: nothing more is sent and no answer is lost (MV5, MV7).
- [ ] A word in a set with no tapestryKey: no control (CL45); the page suite's fake has none.
- [ ] Two writers on one page: each reads the card again after its own move, and nothing more (out of scope).

## Expected at Test Design

- LM1 to LM7 fail at the missing `src/operations/catalog/graph/list-element-moves.js`.
- MV1 and MV3 to MV7 and MV9 fail at the first missing control ("Move Rover out of show dogs to another set" is not on the page); MV2's reader cases pass as guards and its writer case fails once the read answers.
- MV8 fails at the missing files and CSS rules.
- CL45 to CL47 fail at the missing functions; CW9 at the first missing word.
- S4 fails and names `list-element-moves` and `move-element`.

## Corrections made at Implementation

1. Story 7's `test/tapestry-explorer-delete-node.test.js` and the loops sweep changed, as "The earlier suites this story changes" records.

## Corrections made after review 1

2. MV7's check of "Try again" while its retry is out had a message that named `aria-disabled` but tested only that `disabled` was not set. It now checks `aria-disabled="true"` as well (Blocking 2). ST10 gains the same check for story 9's card.
3. New checks, one for each fix the review asked for:
   - MV10: a held refusal naming a concept no line is. While its `lookup-nodes` read is out, nothing is live and a press does nothing. Then the panel shows alone, with focus, after one move (Blocking 1).
   - MV11: the filled button pressed twice before the page draws again sends one move.
   - MV12: a refusal shown while the read after a move is out still stands once that read lands (Non-blocking 7).
   - LM4: an unknown node with no assistant key answers `not-installed`, as `move-element` does (Non-blocking 1).
4. The page suite's fake graph serves `lookup-nodes` as the kind `lookup`.
