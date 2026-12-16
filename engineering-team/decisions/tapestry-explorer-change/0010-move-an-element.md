# ADR 0010: Move an element from one set of a concept to another

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/10-move-an-element.md`

## Context

Story 10 puts "Move {name} to another set" (CH11) on a word's page, in the card "Concepts {name} is an element of", one control for each set the word is directly in, and a card in place that sends one `move-element`.

**What the story asks.**
1. The controls, for the owner and the admins, only beside the sets `move-element` would take the word out of (AC1).
2. The move card: CH128, the set chooser (CH129, CH30, X183, CH143), CH130, CH131 and Cancel (AC2).
3. One `move-element`, and its answers: CH132 or CH133 in the toast, the card read again, focus on the card's head (AC3).
4. The refused panel, titled CH134: CH135, CH136, CH47, CH52, CH54, and the control hidden after a refusal by a rule (AC4).
5. A press while a call is out never loses an answer and never reads a missing one as CH52 (AC5).
6. The guide's looks, keyboard and narrow width (AC6).

**What is there today** (staging at bb1859077; story 9, on `A12.11-sets`, pull request #489, merges into staging before this story's tests, and its shared pieces are read from that branch).

- **The operation.** `move-element` (`src/operations/catalog/graph/move-element.js`) takes `{ node, from, to }`, each a tapestryKey by `N.keyInput` (the pattern `KEY_PATTERN`; any other value is `invalid-input`). It is `owner-and-admins`, has no guard, and its write path holds an admin's write on a protected concept (`protected-concept`). It answers `moved` or `already-moved`, with `node`, `from`, `to`, `concept`, `kept`, `concepts`, `letters`, `letterOutOfDate`, `cacheOutOfDate`, `note` and `change` (null when nothing changed). Its checks, in order:
  1. `same-set` (to is from); `not-installed` (no assistant key);
  2. the node: `unknown-node`, `tag-node`, `made-elsewhere` (`M.lookedAfterElsewhere`);
  3. from, then to: `unknown-node`, `not-a-set` (`S.kindOf` is `other`), `properties-set` (`isPropertiesSet`);
  4. `different-concepts`: no concept, `word` and `graphContext` aside (`X.RESERVED_KEYS`), has both sets in its class thread (`X.conceptsReaching`);
  5. `not-in-from`: from's own direct links to the node (`M.waysIn`, kept to those that start at from) are none;
  6. `firmware-membership` (`M.firmwareMembership(read, { facts, ways, left })`), then `author-claim` (`M.authorClaim({ facts, tags, ways, left })`);
  7. `leaves-concept` and `joins-concept`: `left` is the node's concepts (`before`, from `lookedAfterElsewhere`) that `after` lacks, and `joined` the ones `after` adds, where `after` is the concepts still reaching the node without from's links (`F.conceptsOfNodes` with `without`) and to's concepts; reserved concepts never count.
- **What the two rule checks depend on.** With `left` empty, which every move that passes step 7 has, `firmwareMembership` looks only at from's links to the node, and `authorClaim` only at the node's n tags naming from. Neither reads `to`. With `left` not empty each still fires whenever it fires with `left` empty. So each is a fact of the node and from alone: when it holds, `move-element` refuses moving the node out of that set to every set of the concept.
- **The card** (`ui/src/pages/explorer/WordConcepts.jsx`, story read #5). It reads `list-node-concepts` once with `useReadOne` and draws one line for each concept in the page read's order: X135 with each set of `sets` a link, joined with ", " and " and ", or L19 when `sets` is empty. Each concept is `{ tapestryKey, name, key, sets }`, each set `{ tapestryKey, name }`, the superset first, then by name. It holds every concept whose class thread reaches the node, the reserved `word` among them. `WordOverview.jsx` mounts it, and the tab's outlet context holds `role`. The card's `h2` takes no focus today.
- **What no read says.** No read says which sets holding a node `move-element` would refuse as `from` (the installed-firmware list lives on the server), nor which sets of a concept it would take as `to` for that node.
- **The shared pieces** (ADRs 0004, 0007, 0008 and 0009).
  - `useChange(path)`: a send while its call is out resolves to `null`, which is not an answer. `answerOf` sorts an answer into `done`, `gate`, `fields`, `held`, `unreached` or `refused`.
  - `ChangeFailure` (`title`, `sentence`, `concept`, `onTryAgain`), `Toast` and `ToastProvider.show`, `canChange`.
  - Story 9's `SetChooser` (`label`, `name`, `choices` as `{ tapestryKey, name, superset }`, `conceptName`, `current`, `onChoose`, `off`, `buttonProps`) on story 8's `ChooserFrame` and `ChooserShell`: CH30, a row for each choice with X183's "superset" under the superset's name, the key cut to 8 in mono, and CH143.
  - Story 9's reads `list-sets` and `list-set-links`, and `explorerChange.setPlaces` and `setChoices`, which pick a Sets tab's own sets.
  - `ChangeForm` disables its buttons while a change goes, which drops focus from a pressed button.

**Concepts touched** (handles take the instance's assistant key, resolved at runtime): the concepts the word is an element of. No concept's definition changes. The local stack was not probed for this ADR; every fact above was read from the code.

## Options considered

How the page learns, before any press, which sets the word could leave and which it could go to.

### Option A: a new read, `graph list-element-moves`, built from `move-element`'s own checks

- **What it is.** A read for one node: for each concept it is in, each set that holds it directly with what `move-element` refuses moving it out of that set with, and the sets of that concept it would move it into.
- **For it.**
  - It asks `move-element`'s own questions with its own functions, so a control shows only where the operation takes the move, for both ends.
  - It is one read for the page, sent once for a writer.
  - It changes no operation's answer, so no other story's tests move.
- **Against it.** One more operation, with its catalog row, its line in the command-line skill, and a test held to `move-element`. The read runs a few statements for each set of each of the node's concepts.

### Option B: story 9's reads for the sets to go to, and a smaller new read for the sets to leave

- **What it is.** For each concept the word is in, `list-sets` and `list-set-links`, with `setPlaces` and `setChoices`, give the chooser's sets; a new read gives only the refusals of each set the word is in.
- **For it.** It reuses story 9's reads and rule for the chooser.
- **Against it.**
  - It still needs a new read: neither of story 9's reads says anything of a set's links to its elements.
  - To hide a control with nowhere to go, the page must read both for every concept of the word on every word page a writer opens: two paged reads a concept, and `list-set-links` runs several statements for each set.
  - `setPlaces` is the Sets tab's rule for which rows take a set control, not `move-element`'s check of `to`. It keeps a set of the concept that another concept's class thread also reaches, which `joins-concept` refuses, and it weighs nothing of `leaves-concept`.

### Option C: show a control beside every set, and hide it after a refusal

- **For it.** No new read. The guide's subsection names the hiding after a refusal.
- **Against it.** "Where a change control sits" says a control the operation would refuse every time does not show. Every set of another author's word that their letter's n tag names refuses `author-claim`, and every set of one of firmware's own elements refuses `firmware-membership`. A word directly in the superset of a concept with no sets would show a control whose chooser lists nothing.

### Option D: more facts on each concept of `list-node-concepts`

- **Against it.** It is a read for every reader, held field by field by story read #5's suites, so its answer would change for every caller and another story's tests would move.

### Option E: a dry run on `move-element`

- **Against it.** It changes an operation's behaviour, which the design does not call for, and it answers one move at a time, not where a control stands.

## Decision

We chose **Option A**. It is the only option that hides every control the operation would refuse every time, and no other, at both ends, with one read and no copy of the operation's tests. Story 9's `SetChooser` draws the chooser; its reads do not fit (Option B).

### Decision 1: the read `graph list-element-moves`

- **The operation.** `src/operations/catalog/graph/list-element-moves.js`: a read, `owner-and-admins`, with one input, `node` (required, `KEY_PATTERN`). No point of view: sets and memberships are structure. No paging, as `list-node-concepts` has none.
- **Its answer.**

```
{
  node,                                  // the tapestryKey asked
  refused,                               // 'not-installed', 'tag-node' or 'made-elsewhere': what move-element
                                         // refuses the node with whatever from and to; null otherwise
  concepts: [{
    concept,                             // a concept header's tapestryKey, as list-node-concepts names it
    superset,                            // its superset's tapestryKey, or null
    moves: [{
      from,                              // the tapestryKey of a set of the concept that holds the node directly
      refused,                           // 'not-a-set', 'properties-set', 'firmware-membership' or 'author-claim':
                                         // what move-element refuses moving the node out of from with, to every
                                         // set of the concept; null otherwise
      author,                            // for author-claim, the public key of the letter's author; else null
      to: [{ tapestryKey, name, superset }],
                                         // the sets of the concept move-element moves the node into from from:
                                         // the superset first, then by name; empty when refused is set
    }],
  }],
}
```

- **Which concepts and sets.** The concepts and sets are `list-node-concepts`', through the same walk (`_word.js`'s `wordOf`), in the same order, so the page matches them by tapestryKey. A concept `move-element` never counts (`word`, `graphContext`) is not listed. A set with no tapestryKey, or one `KEY_PATTERN` refuses, is not listed, since `move-element` cannot be given it.
- **The node's checks**, in the operation's order: no assistant key is `not-installed`; `N.whoseNode` finding nothing refuses `unknown-node` (the read's own refusal, as `list-node-concepts` refuses it); a tag is `tag-node`; `M.lookedAfterElsewhere` hitting is `made-elsewhere`. With any of the three, `concepts` is empty.
- **Each from**, in the operation's order:
  - `S.nodeOf` and `S.kindOf` other is `not-a-set`; `isPropertiesSet` is `properties-set`;
  - its direct links, `M.waysIn` kept to those that start at from;
  - `M.firmwareMembership(read, { facts, ways, left: [] })` is `firmware-membership`, then `M.authorClaim({ facts, tags, ways, left: [] })` is `author-claim`, with the claim's `author`.
- **Each to.** The candidates are the concept's class thread, `_conceptParts.js`'s `setsWalk`, each keyed node once, less from. A candidate goes into `to` when the operation takes it:
  - `S.kindOf` is set or superset, and `isPropertiesSet` is false;
  - with from's and its concepts by `X.conceptsReaching`, reserved ones aside, they share a concept (`different-concepts`);
  - with `others` the concepts still reaching the node without from's links (`F.conceptsOfNodes` with `without`), `after` is `others` and its concepts, and neither `left` nor `joined` of step 7 has a concept (`leaves-concept`, `joins-concept`).
  The superset is the concept's own (`S.supersetOf`), and its row carries `superset: true`. Names are `S.nodeOf`'s; a set with none is null and sorts last.
- **The operation's question, the same answer.** For each `moves` row with `refused` null, `move-element` with that node, from and any `to` of the row answers `moved` (or `already-moved`); for each row with a `refused` code, it refuses that code for every candidate; for a node `refused`, it refuses that code. For each candidate left out of `to`, it refuses. The Tester holds the read to the operation, row by row and candidate by candidate.
- **Where it is written down.** `docs/GRAPH_OPERATIONS_CATALOG.md` gains its row among the graph reads, and the counts go up by one; `clients/cli/skill/SKILL.md` names it among the reads. Its description and summary name no story, task or ADR.

### Decision 2: who sees the controls

- **The reader.** `explorerChange.canChange('owner-and-admins', role)`, from the tab's outlet context, which `WordOverview` passes to `WordConcepts` as `role`. Any other reader sees the card as today, and the read is not sent.
- **The read.** `useElementMoves(nodeKey, writes, onReadStatus)` reads `list-element-moves` once for a writer, and again with `refresh`. It gives `null` while it reads, after it failed, and for a reader who may not write. A 401 or a 403 goes to the gate.
- **`explorerChange.moveControls(concepts, answer, gone)`** is the pure rule: `concepts` are `list-node-concepts`' concepts, `answer` the read's answer, `gone` the set of `"<concept>:<from>"` pairs a rule refused while the page is open. → `{ [concept]: [{ from: { tapestryKey, name }, to }] }` in each line's set order, or null with no answer or a node `refused`. A set takes a control when the answer lists it under that concept with `refused` null and a `to` that is not empty, and it is not in `gone`. Its name comes from `list-node-concepts`.

### Decision 3: where the controls and the card stand

- **The line.** For a writer, each X135 line becomes `.explorer-concept-line`: the sentence as today, then the line's controls, one `explorer-text-control body-small` button for each, reading CH11, `aria-label` CH127, `aria-expanded`, and `explorer-control-open` while its card is open. So the tab order is the line's links, then its controls.
- **The card's head.** The `h2` takes `tabIndex={-1}` and a ref, for a writer only.
- **One card at a time.** `WordConcepts` holds `open`, `{ concept, from }` or null. Pressing a control opens its card and closes any other; pressing the open one closes it. The card stands in the line's `li`, under the line.
- **Focus.** Opening a card moves focus to its chooser button. Cancel, and pressing the open control, return focus to the control. After `moved` or `already-moved`, focus moves to the card's head. A refused card's panel takes focus.

### Decision 4: the move card

- **`MoveElement.jsx`**, a `section.explorer-move-element` with `aria-labelledby` its title: an `h3` reading CH128, then `SetChooser` with the row's `to` as `choices`, the concept's name, `current` the chosen key, and `buttonProps` with the ref focus goes to. Before a choice it reads CH129; after one, the set's name, with `name` CH129, so its accessible name is CH129 followed by the set.
- **Once chosen,** CH130 in a `p`, then the buttons: the filled button CH131 (`Button variant="primary"`), then "Cancel" (CH27) as a text control. Before a choice only Cancel shows.
- **It is not a form.** The card holds no input of its own (the chooser's filter keeps Enter to itself), so it is a section with buttons, and `ChangeForm` is not used: it disables its buttons while a call goes.
- **Esc.** The chooser's Esc closes the chooser and stops there. With no chooser open, Esc does nothing.

### Decision 5: sending, and a press while a call is out

- **One `useChange(MOVE)` for the card**, in `WordConcepts`, since one card is open at a time.
- **The body** is `{ node, from, to }` and nothing else.
- **While it goes** (`out`, a ref holding the call's promise): the filled button, Cancel, every move control of the card and the chooser (`SetChooser`'s `off`) carry `aria-disabled="true"` and ignore presses; none takes the `disabled` attribute. `send` returns at once when `out` is held, so a second press sends nothing.
- **The answer** is settled once, by the press that sent it. A `null` from `useChange.send` is never read as an answer: the settle returns on it. There is no run counter: closing the card is not possible while the call is out, so no later press can make the answer stale. Once the page has gone, a `moved` answer still shows its toast, and nothing else happens.
- **`explorerChange.moveOutcome(answer)`** reads `answerOf`'s answer: `moved` (with `change`), `same` (`already-moved`), `gate`, `held` (with `concepts`), `unreached`, or `refused` with `code`. It never carries the operation's words.

### Decision 6: the answers

- **`moved`.** `open` goes null, the card's two reads read again (`list-node-concepts` with `useReadOne`'s new `refresh`, which keeps the lines shown until the new ones are in, and the moves read with its `refresh`), focus moves to the card's head, and the toast is `{ template: CH132, name, values: { set, to }, change }`, `change` the trail link to the change entry, as `useDeleteWord` builds it.
- **`same`.** The same, with `{ template: CH133, name, values: { to } }` and no change link.
- **`gate`.** `onReadStatus(status)`.
- **Refused.** The card's place holds a `div` with `tabIndex={-1}` around `ChangeFailure`, titled CH134 with `{ name, set }`, which takes focus:
  - `firmware-membership`: the sentence CH135;
  - `author-claim`: CH136, `{author}` the read's `author` for that row, else the word's author from the page read, cut to 8 and "…";
  - after either, `"<concept>:<from>"` joins `gone`, so that set's control is not drawn again while the page is open;
  - `held`: CH47 with the line's concept;
  - `unreached`: CH52 with "Try again", which sends the same body;
  - any other code: CH54 with CH53.
  The panel stays until its control is pressed again, another control is pressed, or the page reads again. While the panel shows, the control stays open unless it is gone.
- **`explorerChange.moveSentence(outcome, fills, WORDS)`** gives CH135 or CH136 filled for the two codes, and null otherwise, so `ChangeFailure` words the rest.

### Decision 7: the words

`src/lib/explorerWords.js` gains CH11 and CH127 to CH136, quoted exactly from the words file. CH27, CH30, CH34, CH43, CH47, CH52, CH53, CH54, CH64, CH143, X33, X84, X135 and X183 are there once story 9 has merged. No string the story needs is missing from the words file.

### Decision 8: looks and reach

The new CSS goes in `explorer.css`, tokens only:
- `.explorer-concept-line`: a wrapping flex row, `gap: 0 var(--space-2)`; the sentence `flex: 1 1 320px`; the controls after it, each 44 px high.
- `.explorer-move-element`: `box-sizing: border-box`, a `--line-1` border in `--border-hairline`, `--radius-lg`, `padding: var(--space-4)`, a column with `gap: var(--space-3)`, `max-width: var(--container-prose)`; its buttons in a wrapping row with `gap: var(--space-2)`.
- Under 1024 px: the sentence takes `flex-basis: 100%`, and the controls fall under it at its left edge (`justify-content: flex-start`), still 44 px high. A line with no control draws nothing after its sentence.

No motion and no new color. Nothing red but the failure panel. At 760 px the line, the card and the chooser wrap, and nothing scrolls sideways.

## Consequences

- **What this enables.**
  - Any client can ask where a node may be moved without trying a write.
  - `useReadOne`'s `refresh` serves any card that reads again after a change.
- **What it costs.** A writer's word page sends one more read. For each concept of the word, the read runs about three statements for each set of the concept's class thread, as `list-set-links` does for a Sets tab.
- **What it constrains.** The read follows `move-element`'s checks; a change to them changes both, and the Tester's suite holds them together.
- **Debt this leaves.**
  - The read has no paging: a concept with thousands of sets answers them all in each `to`.
  - The chooser offers a set the word is also directly in, as the guide's words leave out only the set it leaves; the move then takes it out of the one set and adds nothing.
  - The toast's names are the page's names at the time of the move.
- **Firmware reinstall required?** No. No concept definition changes, and no existing operation's answer changes.

## Implementation notes

**Server**
- `src/operations/catalog/graph/list-element-moves.js`, new (Decision 1). It takes `wordOf` and `UNKNOWN_NODE` from `_word.js`; `whoseNode` and `KEY_PATTERN` from `_nodes.js`; `lookedAfterElsewhere`, `waysIn`, `tagsOf`, `firmwareMembership`, `authorClaim` and `keysOf` from `_memberships.js`; `nodeOf`, `kindOf` and `supersetOf` from `_sets.js`; `conceptsReaching` and `RESERVED_KEYS` from `_elements.js`; `conceptsOfNodes` from `_fields.js`; `assistant`, `headersByKey` and `isPropertiesSet` from `_concepts.js`; `setsWalk` from `_conceptParts.js` and `types` from `_walk.js`. Each is exported already; none changes.
- `docs/GRAPH_OPERATIONS_CATALOG.md` and `clients/cli/skill/SKILL.md`: its row and line.

**Shared rules** (`src/lib/explorerChange.js`, pure CommonJS, no requires): `moveControls`, `moveOutcome`, `moveSentence`.

**Words.** `src/lib/explorerWords.js` gains the rows of Decision 7.

**Page parts** under `ui/src/pages/explorer/`:
- `WordConcepts.jsx`, changed: `role`, the read, the lines' controls, the card, the answers, focus;
- `WordOverview.jsx`, changed: passes `role`;
- `MoveElement.jsx` and `useElementMoves.js`, new;
- `readAll.js`, changed: `useReadOne` returns `refresh` too, absent from every other caller's use;
- `explorer.css`, changed: Decision 8.

**Tests** belong to Phase 3. The Tester will want:
- an operation suite for `list-element-moves` over `test/helpers/moveElementGraph.js`'s seed, holding each row and each candidate to `move-element`'s own answer;
- lib tests for the new functions and the words, in `test/tapestry-explorer-change-lib.test.js`;
- a page suite for the card, on stories 8 and 9's harness, with a test that holds the first move and presses again;
- S4 in `test/tapestry-explorer-wiring.test.js` gains `move-element` and `list-element-moves`;
- `test/operations/help-matches-answers.test.js` covers the new read.

**Branch.** `A12.12-move-element`, on staging after story 9. Only `staging` serves the Explorer.

## Out of scope

- A control on a set's page or a concept's Elements tab, and moving a word across concepts (task A12.7).
- Any change to what `move-element` or `list-node-concepts` answers.
- Undo.
