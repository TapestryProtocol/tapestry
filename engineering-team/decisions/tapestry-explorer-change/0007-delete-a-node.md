# ADR 0007: Delete a node, saying first what goes with it

**Status:** Accepted
**Date:** 2026-12-15
**Story:** `engineering-team/stories/tapestry-explorer-change/7-delete-a-node.md`

## Context

Story 7 puts "Delete {name}…" (CH14) on a word's page. Pressed, it opens a confirm card that lists what `delete-node`'s dry run returns. The filled button deletes the word, and the Explorer then opens the Elements tab of the word's first concept with a toast.

**What the story asks, in short.**
1. The control, for the owner and the admins, and only where `delete-node` would take the word.
2. The confirm card (CH55 to CH60), from the dry run.
3. The blocked panel (CH50, CH137).
4. Deleted and already gone (CH138 to CH140, CH34, CH64), on the concept's page.
5. Any other refusal (CH47, CH52, CH54, CH53), titled with CH50's title.
6. The guide's looks, in Light and Dark and at 760 px.

**What is there today** (staging at 3bb3e36eb, with the design commit a0b1fd27a on top):

- **The operation** (`src/operations/catalog/graph/delete-node.js`), `owner-and-admins`.
  - Its inputs are `node` and `dryRun`.
  - A dry run takes no lock and records nothing. It answers `would-delete` with `node`, `concepts` (`{ concept, name, address }`, by tapestryKey), `relationships`, `tags` (a count), `letterRemains` and `cacheRemains`. Or it answers `blocked`, with one reason `{ code: 'holds-elements', kind: 'elements-through', count, nodes, message, clearedByWithLinks: false }`, where `nodes` are the first 20 in the read conventions' form.
  - Each relationship is `{ type, direction, from, to, node, properties, tag }`. `node` is the other end. `tag` is null for one of the word's own relationships. For a relationship one of its tags had, it is `{ key, type }`, and then `direction`, `from` and `to` are the tag's. The word's `HAS_TAG`s to its own tags are left out.
  - Every other refusal is the same with `dryRun` as without: `not-installed`, `unknown-node`, `person-node`, `placeholder-node`, `not-own-node`, `made-elsewhere`, `firmware-node`, `not-an-element` and `too-many-relationships`.
  - A node whose deletion a change entry records answers `already-gone`, with or without `dryRun`. Its `concepts` come from the entry.
  - The real delete answers `deleted` with the same fields and `change`, the entry.
- **The protected concepts.** The write path judges a guarded caller's write only when its changes are not empty (`src/operations/write.js`). So an admin's dry run on a word of a protected concept answers `would-delete`, and the real delete is held with `protected-concept`. That refusal carries `concepts`, the protected headers' tapestryKeys (`src/operations/protected.js`).
- **What the word page reads.** `WordPage.jsx` reads `list-validation-nodes`. Its answer has the facts below.
  - `node`: the read conventions' `{ tapestryKey, name, address, author, own }`. `own` is true for the assistant's key, the owner's key, or no author, the same keys `delete-node` takes as the instance's own.
  - `concepts`, with names.
  - `place`, `{ as, concept }`. `as` is `conceptHeader`, one of the core-node wiring types (`jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `coreNodesGraph`, `conceptGraph`), `superset`, `set`, `property` or `element`.

  A node no concept reaches reads `describe-non-word` and draws `NonWordShell`: a tag node, a change entry, a person node, a placeholder or a node outside every concept. A word with `?advanced` draws `AdvancedShell`.
- **What the word page cannot know.** No Explorer read says whether a word is one of firmware's own elements. That is the installed-firmware list (`X.firmwareElementOf`), and nothing exposes it for an element. It also cannot tell a graph rule, which `made-elsewhere` refuses by its concept's firmware address. Nor can it tell a person node or a placeholder that a concept reaches, because `own` in the read leaves out the labels `factsOf` checks. Nor a word whose delete would pass 10,000 relationships.
- **The shared pieces** (ADR 0004).
  - `useChange(path)` posts a change and clears the toast as it starts.
  - `answerOf` sorts an answer into `done`, `gate`, `fields`, `held`, `unreached` or `refused`.
  - `ChangeFailure` draws `held`, `unreached` and `refused` under a `title`.
  - `ToastProvider` keeps one toast, which goes when the path changes.
  - `ElementsTable.jsx` draws the Elements card's head (`.explorer-change-head`).
  - Every page link is built with `useTrailLinks().link`.

**Concepts touched** (handles take the instance's assistant key, resolved at runtime):
- `39998:<SBA>:word`, the node deleted;
- `39998:<SBA>:concept-header`, the concept whose page opens after the delete.

No concept's definition changes. The local stack was not probed for this ADR. Every fact above was read from the code.

## Options considered

### Option A: the facts the page has, then the operation's own dry run once, to decide the control; a fresh dry run on press

- **The control.**
  - With no call, the page rules out the cases it can know: a reader who may not write, a page that is not a word's, Advanced, another author's word, and any node whose `place.as` is not `element`.
  - For an own element, the page sends `delete-node` with `dryRun: true` once, when the title row draws. The control shows only when that answers `would-delete` or `blocked`.
  - So the cases the page cannot know are decided by the operation itself: firmware's own elements, a graph rule, a person node or placeholder a concept reaches, and too many relationships.
- **The card.** Pressing sends a second dry run, and the card lists that answer, so it lists what a delete would take now.
- **For it.** No server change. No rule of the operation's is copied into the page. The control never leads to a refusal the operation would give every time.
- **Against it.**
  - One more call on each page of an own word that a writer opens: a read-only transaction that reads the word whole.
  - Two dry runs for each delete.

### Option B: a new fact on the word page's read

- **What it is.** `list-validation-nodes` gains a field such as `firmware` (from `X.firmwareElementOf`), or a `deletable` flag that runs `delete-node`'s checks.
- **For it.** No extra call.
- **Against it.**
  - It changes an operation's answer for one screen, and the guide does not call for it.
  - `deletable` would copy `delete-node`'s order of refusals into a read, where it could drift.
  - `firmware` alone still leaves person nodes, placeholders, graph rules and the relationship cap unknown.

### Option C: the facts alone, and let the operation refuse the rest after the press

- **For it.** No extra call before the press.
- **Against it.** The guide says a control the operation would refuse every time does not show ("Where a change control sits"), and "Deleting a node" names firmware's own elements among them. Under this option a firmware element shows the control and answers `firmware-node` after the press.

### Option D: Option A's first dry run also fills the card

- **For it.** One dry run per delete, and the card opens with its list at once.
- **Against it.** The answer is as old as the page. A relationship added since then would go with the word, and CH58 ("Nothing else is deleted.") would be wrong. For the one change the Explorer asks about first, the list must be the operation's answer at the time of the press.

## Decision

We chose **Option A**. It is the only option that shows the control exactly where `delete-node` would take the word without changing an operation, and it lists what the delete takes at the time of the press.

### Decision 1: who sees "Delete {name}…"

**`explorerChange.deleteAsks(role, data)`** is true only when all of these hold:
- `canChange('owner-and-admins', role)`;
- `data.node.own === true`;
- `data.place` is an object with `as === 'element'`.

Only the word's head asks it: `CheckedWord` and `UncheckedWord` in `WordPage.jsx`. `NonWordShell` and `AdvancedShell` never draw the control.

When `deleteAsks` is true, `useDeleteWord` sends the dry run once for the word, through `useChange` with `keepToast` (Decision 8).

**`explorerChange.deleteShown(answer)`** is true only for `{ kind: 'done' }` whose `data.outcome` is `would-delete` or `blocked`. Every other answer shows no control: a refusal, `already-gone`, or no answer. A `gate` answer goes to `onReadStatus`, as a read's 401 or 403 does.

How the page knows each case the guide names:

| The guide's case | `delete-node`'s answer | How the page knows it |
|---|---|---|
| a reader who may not write | (the route refuses) | `canChange`, no call |
| another author's word | `not-own-node` | `node.own` is false, no call |
| a concept header | `made-elsewhere` | `place.as` is `conceptHeader`, no call |
| a core node or a JSON Schema | `made-elsewhere` | `place.as` is a wiring type, no call |
| a set or a superset | `made-elsewhere` | `place.as` is `set` or `superset`, no call |
| a property | `made-elsewhere` | `place.as` is `property`, no call |
| a person node, a placeholder, a node outside every concept | `person-node`, `placeholder-node`, `not-an-element` | a non-word page, no control. One a concept reaches: the dry run |
| one of firmware's own elements | `firmware-node` | the dry run |
| a graph rule | `made-elsewhere` | the dry run |
| a word with more than 10,000 relationships | `too-many-relationships` | the dry run |
| an admin on a protected concept | `would-delete`, then `protected-concept` on the delete | shows (design decision 3), and CH47 explains |

While the dry run is out, no control shows. The check runs again when the page reads the word again.

### Decision 2: the control and the card

- **The control.** It is a text control, `explorer-text-control body-small`, with `aria-expanded`. It is the last child of `.explorer-title-row` and takes the row's right end (`margin-inline-start: auto`). While the card is open, it carries `explorer-control-open`: the body color and semibold. Pressing it again closes the card.
- **Pressing it.**
  - It sends a fresh dry run.
  - The card opens at once, under `.explorer-head`, as a `Card` with the class `explorer-confirm-card`.
  - Its title CH55 is an `h2` with `tabIndex={-1}`, and it takes focus.
  - While the dry run is out, the title stands over the Explorer's skeleton bars (`Bars`), as story 4's form shows its title and a skeleton while `describe-concept` reads. No words of waiting are added.
- **`would-delete`.** CH56, the list (Decision 3), CH58, then the design system's primary `Button` CH59 and a text control CH60.
- **Keep.** "Keep {name}" and Esc anywhere in the card close it, and focus returns to the control. Esc in a failure panel in the card's place closes it too.
- **No red.** The card is a card, with no failure tokens (design decision 5).

### Decision 3: the list

**`explorerChange.deleteRows(data)`** gives `{ rows, more }`. A row is one of these:
- `{ kind: 'relationship', from, type, to }`, each end being `{ self: true }` (the word), `{ name, key }` (a node), or `{ tag }` (one of the word's tags, by its type);
- `{ kind: 'tags', n }`.

The rules:
1. **The order.** One row for each relationship, in the answer's order, then the tags row when `tags > 0`. That is the drawing's order.
2. **One of the word's own** (`tag === null`). `out` runs from the word to `node`, and `in` from `node` to the word.
3. **One of a tag's.** `out` runs from the tag to `node`, and `in` from `node` to the tag. The tag end is drawn as the tag's type in a square tag (`SquareTag`), as the drawing draws a tag. The dry run gives a tag's type, not its value.
4. **The words of a node end.** Its name. A node with no name shows its key cut to 8 and "…", in mono, as the Explorer shows a key (words file, section 1.3).
5. **Past 10 rows.** The first 10 show, and CH57 follows with `n` the rows left. A row of the list is an `li`, 44 px high, with a hairline between rows, as in the drawing. The relationship's type stands in mono between its two ends.

The tags row is CH142: "1 tag" or "{n} tags", followed by the tags' names when the dry run gives them. The dry run gives the count but no names, so `WORDS.CH142` is `['1 tag', '{n} tags']` and the row is one of those two alone. (At first the words file had no row for it, and this ADR quoted the drawing's "1 tag: pet" as a gap, `CH56tags`. The words file added CH142 before review, and the gap went.)

### Decision 4: blocked

- **The panel.** The card's body becomes the failure panel's look, `explorer-failure explorer-change-failure` with the role `alert`, in the card's place. Its title is CH50's title and its sentence CH50's sentence, each filled with `{name}`. Then one row, CH137, and no delete button and no Keep.
- **`explorerChange.blockedFills(reason)`** gives `{ one, count, first }`:
  - `one` is true when the reason's count is 1. The row is then CH137's form for one node, filled with `first` and `{name}`.
  - `count` is null for one node. For more it is "{n} nodes", with `n` as `toLocaleString('en-US')`, and the row is CH137's form for more. It reads 10,001 where the operation stands 10,001 for more than 10,000.
  - `first` is the one node's name, or for more the names of the reason's first two nodes, joined by " and ". A node with no name gives its key cut to 8 and "…".
- **Why two names.** The guide says "with the first of them by name", and the words file says "the first names the dry run gives, joined by 'and'". Two is the fewest that "joined by 'and'" allows, and it keeps the row one sentence.
- **CH137 has two forms,** both used verbatim: one for a single node ("{first} is an element of a concept through {name}. …") and one for more. `WORDS.CH137` is `[one, more]`. (This ADR first used the one sentence with "1 node", which read "1 node are elements"; the words file added the form for one node before review.)

### Decision 5: the delete, and its answer

- **Sending it.** "Delete {name}" sends `delete-node` `{ node }` through its own `useChange`. While it goes, CH59 and CH60 are `disabled` and CH59 keeps its words: the words file has no "Deleting {name}…", and none is added.
- **What the answer means.** **`explorerChange.deleteOutcome(answer)`** sorts the answer of the press's dry run and of the delete:

| Answer | Kind | What the page does |
|---|---|---|
| `done`, `would-delete` | `confirm` | the card's list |
| `done`, `blocked` | `blocked` | Decision 4 |
| `done`, `deleted` | `deleted`, with `concept` (the answer's first `concepts` entry, or null), `letterRemains` and `change` | Decision 6 |
| `done`, `already-gone` | `gone`, with `concept` | Decision 6 |
| `gate` | `gate` | `onReadStatus(status)` |
| `held`, `unreached`, `refused` | as `answerOf` | `ChangeFailure` in the card's place, titled `fill(CH50[0], { name })` |

- **A held refusal's concept.** `answerOf` keeps a `protected-concept` refusal's `concepts`, when the body has a list, as `held.concepts`. The answer is unchanged for a body with none. The page names CH47's concept by the first of those that is among the word's concepts, and else by the word's first concept.
- **Try again.** "Try again" on `unreached` sends the same call again: the dry run, or the delete.
- **No operation's words.** No page shows the operation's message, design number or command name. `answerOf` never passes them on.

### Decision 6: after the delete

**The target.** `link({ concept: concept.concept, tab: 'elements' }, { name: concept.name })` from `useTrailLinks`. Design decision 21 makes it the concept's Elements tab. The page navigates there with `state: { ...linkState, focus: 'elements-head' }`, and without `replace`: Back reaches the word's address, which then shows the not-found card. A deleted answer with no concepts goes to the Concepts table (`CONCEPTS_PATH`), with no focus target.

**The toast.**
- `deleted`: CH138, then CH139 after a space when `letterRemains`, as one template. "See the change" links the change entry (`link({ node: change.id })`), and "Close" has CH64's accessible name.
- `gone`: CH140, with no link, and "Close" with CH64's accessible name, as CH37 has it.

**The toast across the navigation.** `ToastProvider` clears the toast when the path changes. `show(toast, { path })` now records `path` as the path the toast belongs to, so the move to the concept's page keeps it. Without `path`, `show` is unchanged.

**Focus.** `ElementsTable.jsx` gives its head row `tabIndex={-1}` and a ref. When the location's state has `focus: 'elements-head'`, it focuses the head once, when it mounts. The guide: "Focus moves to the Elements card's head."

### Decision 7: the words

These go into `src/lib/explorerWords.js`, quoted exactly from the words file:
- CH14, CH55 to CH60, CH138, CH139 and CH140, as strings;
- CH50, as `[title, sentence]`;
- CH137, as `[one node, more]`;
- CH142, as `['1 tag', '{n} tags']`, without the row's form that names the tags.

CH34, CH43, CH47, CH52, CH53, CH54, CH64 and X33 are there already.

There is no gap. `test/tapestry-explorer-change-lib.test.js` holds the new rows to the words file, as CW1 and CW5 do.

### Decision 8: a check is not a change

`useChange(path, { keepToast: true })` sends as `useChange` does, but does not clear the toast. The control's dry run uses it, so opening or re-reading a word's page never takes away a toast a change left. The press's dry run and the delete clear it, as every change does.

### Decision 9: looks and reach

The new CSS goes in `explorer.css`, tokens only:
- `.explorer-title-row > .explorer-delete-control`: `margin-inline-start: auto`. Under 1024 px the row already stacks, so the control falls under the title at its left edge;
- `.explorer-text-control.explorer-control-open`: `hsl(var(--foreground))` and semibold, as `.explorer-name-taken-chosen`;
- `.explorer-confirm-card`: `max-width: var(--container-prose)`, `padding: var(--space-6)`, a column with `gap: var(--space-3)`;
- `.explorer-confirm-list`: no bullets, each `li` `min-height: var(--control-h)` with a hairline above it and one under the last, wrapping;
- `.explorer-confirm-actions`: flex, wrapping, `gap: var(--space-2)`.

No motion. Nothing red but the failure panel, whose look is the existing `explorer-failure`. At 760 px every row wraps, and nothing scrolls sideways.

## Consequences

- **What this enables.** Deleting a set (A12.11) and a concept (A12.13) reuse:
  - `ConfirmDelete.jsx` (the card, the list, the blocked panel, the failure in its place);
  - `deleteRows`, `blockedFills` and `deleteOutcome`;
  - `show(toast, { path })`.
  
  Their dry runs answer the same `reasons` shape (ADR 0001).
- **What it costs.**
  - A writer's view of an own element's page sends one dry run, which reads the word whole.
  - A delete sends a second dry run before the delete.
  - Neither writes, locks or records anything.
- **What it constrains.** The control's presence depends on a call. While the dry run is out, or when it is not answered, there is no control.
- **Debt this leaves.**
  - The tags row names no tag value, because the dry run gives none.
  - No "Deleting {name}…" while the delete goes.
- **Firmware reinstall required?** No. No concept definition changes, and no operation changes.

## Implementation notes

**Shared rules** (`src/lib/explorerChange.js`, pure CommonJS, no requires):
- `deleteAsks`, `deleteShown`, `deleteRows`, `blockedFills`, `deleteOutcome`, and `DELETE_ROWS_SHOWN = 10`;
- `answerOf` keeps `concepts` on `held` (Decision 5).

**Words.** `src/lib/explorerWords.js` gains the rows of Decision 7.

**Page parts** under `ui/src/pages/explorer/`:
- `useChange.js`: the `keepToast` option;
- `ToastContext.jsx`: `show(toast, { path })`;
- `useDeleteWord.js`, new: the check, the press's dry run, the delete, navigation, the toast and focus. It returns `{ shown, open, press, keep, state, outcome, failure, retry, confirm, titleRef, controlRef }`;
- `ConfirmDelete.jsx`, new: the control (`DeleteControl`) and the card (`ConfirmDelete`), which know nothing about words beyond `name` and the answer;
- `WordPage.jsx`, changed: `Head` takes the delete hook's parts, the control in the title row, and the card after `.explorer-head`. `OneWord` reads `role` from the outlet context and passes it down;
- `ElementsTable.jsx`, changed: the head's `tabIndex={-1}`, its ref, and the focus on `state.focus`;
- `explorer.css`, changed: Decision 9.

**Tests** belong to Phase 3. The Tester will want:
- lib tests for the new functions and the words, in `test/tapestry-explorer-change-lib.test.js`;
- a page suite for the word page and the concept page after the delete, on story 4's harness;
- S4 in `test/tapestry-explorer-wiring.test.js` gains `/api/tapestry/graph/delete-node`, sent through `useChange.js`;
- W2 needs no new gap: every new string has a row in the words file.

**Branch.** `A12.14-delete-a-node`, on the design branch `design/relationships-sets-move`. Only `staging` serves the Explorer.

## Out of scope

- Deleting a set or a concept, undo, and clearing a block from the card.
- Any change to `delete-node` or to `list-validation-nodes`.
- CH48's "Delete {name}…" in a refusal of `remove-from-concept` (A12.7).
