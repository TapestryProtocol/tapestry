# ADR 0004: The sets workspace's changes: one change at a time, read back quietly, the take-out asked first, and `remove-from-concept` naming the sections it takes

**Status:** Accepted (by David, 2026-12-21, with its three departures)
**Date:** 2026-12-21
**Story:** `engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md`
**Amends:**
- `engineering-team/decisions/graph-operations-first-slice/0022-add-to-concept-and-remove-from-concept.md` (the answer of `graph remove-from-concept`) and `engineering-team/decisions/concept-sets-workspace/0001-remove-from-concept-dry-run.md` Decision 4 (its dry run's answer): both answers gain `sections` (Decision 2). No other field, refusal or step changes.
- `engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md` Decision 3: the reads hook gains a quiet refresh and keeps `addRefused` (Decision 3). Decision 6: the list's rows, the set tag and the tree card gain the change controls (Decisions 4 to 9). Decision 10: while the form of a new set is open, the tree card grows to hold it (Amendment 2).

## Context

The story gives the owner and admins four changes in a concept's sets workspace:
- an add, by "Add to a set…" (AC2);
- a move, by "Move out of {set}…" (AC3);
- a take-out, by a tag's ×, asked first with story 1's dry run (AC4);
- a new set, at the tree's foot (AC5).

Each change saves, reads back and shows its toast. A refusal shows its plain-words panel (AC6). A locked membership shows no control and says why (AC7). Story g's firmware lock folds in: CH440, CH441, CH450's first form and CH451's first sentence. Everything works by keyboard and narrow, in the approved words (AC8). Controls stand only where a change can work, and word and graphContext show none (AC1). The approved design is the guide's subsection "A concept's sets workspace (A12.16)": its parts "Changes by chooser", "Taking an element out of a set", "Refused" and "Locked memberships"; decisions 59, 60, 64, 65 and 68; and words CH420 to CH452.

What the code has today (staging 859ac20c7):

- **The workspace** (story 3, ADR 0003).
  - `SetsWorkspace.jsx` holds the three reads, the selection (in the address) and the open rows.
  - `SetOutline.jsx` draws the tree. Its count's hint is the guide's hint, fixed in the window's frame, with careful rules for when it opens and closes (`SetOutline.jsx:21-27`, `:64-143`).
  - `SetsList.jsx` draws the list.
  - `SetTag.jsx` already has a × slot, which only the bar of selected sets fills.
  - The pure rules are in `src/lib/explorerSetsWorkspace.js`.
- **Reads.**
  - `useWorkspaceReads.js` keeps rows read so far. Its `retry` re-reads a read from its first page and keeps the rows on screen, but sets `state` to `reading` meanwhile.
  - The tree is drawn only while the sets read is `in` (`SetsWorkspace.jsx:102`). The counts read "Not counted" while the elements read retries (`:163`).
  - So a retry after a change would swap the tree for skeletons and the counts for "Not counted". That is the opposite of the design's "keeps what is on screen until the new read is in".
  - `readAll` hands each page's whole `data` to `onRows` as its second argument (`readAll.js:58-72`), but the hook keeps only the rows. `list-elements`' `addRefused` (`list-elements.js:130`) is dropped.
- **Who may write.** `SetsTable` shows its controls when `canChange('owner-and-admins', role)` holds (`SetsTable.jsx:63-68`).
  - It knows the concept's own sets from `explorerChange.setPlaces(rows, links, superset)` (`explorerChange.js:884-917`). A set is the concept's own when its kind is set, it is not core, and a walk down from the superset reaches it through the concept's own sets.
  - `setChoices` (`:919-934`) lists the superset, then the concept's own sets, A to Z.
- **The four operations.**
  - `add-to-concept { node, concept, set }` answers `added` or `already-element`. Its schema problems come as `invalid-fields` or `value-not-allowed` with `problems` (answerOf's `fields`).
  - `move-element { node, from, to }` answers `moved` or `already-moved`, and refuses `same-set`, `not-in-from`, `properties-set`, `firmware-membership`, `author-claim`, `leaves-concept` and `joins-concept`, among others (`move-element.js:185`).
  - `list-element-moves { node }` gives, for each concept, each set that holds the node directly, with what refuses a move out of it (`refused`) and where it can go (`to`, rows `{ tapestryKey, name, superset }`) (`list-element-moves.js:50-68`).
  - `remove-from-concept { node, concept, set, dryRun }` answers `links` (`{ type, from, to }` each), `left` (`{ concept, key }` each) and `concepts` (`remove-from-concept.js:244-263`). It refuses `other-concept` for any take-out that would also take the node out of a concept the call didn't name, so `left` can only hold this concept.
- **The gap for CH428.**
  - The confirm card says which of the element's values go with a concept it leaves (CH428). That needs the section's field names before the take-out.
  - The take-out knows them: it builds `sections`, each `{ concept, field, was }` (`remove-from-concept.js:165-190`). But it says them only in its change entry's `section-removed` items.
  - A dry run records no entry. The write path answers its data with `change: null` (`src/operations/write.js:135-137`). So no answer the workspace can read before the take-out names the fields.
- **Pieces to reuse.**
  - `useChange(path)` sends one call at a time, takes the toast away as a change starts, and marks a firmware lock's refusal with `lock: { code, sentOff }` (`useChange.js`).
  - `ChooserFrame` and `ChooserCard` (`Chooser.jsx:59`, `:115`) give the chooser with its filter (CH30), a reading caption, a failed read with "Try again", and a nothing-matches caption. `SetChooser` fixes its caption to CH143, so it doesn't fit.
  - `NewSetForm` starts its parent at the superset (`NewSetForm.jsx:35`) and calls `onDone()` with nothing (`:72`).
  - `ChangeFailure` draws the failure panel, `LockLine` a lock sentence with CH340, CH330 or CH331, and `useToast().show` the toast.
  - `useSafetyFollow(fn)` runs `fn` when the safety switch moves (`FirmwareSafetyContext.jsx:174-182`). Each page that shows locks follows the switch this way.
  - `explorerChange` exports `answerOf`, `moveOutcome`, `setPlaces`, `setChoices` and `canChange`, which the workspace reads without changing that file.

**Constraints.**
- The safety switch's last story (Loom A12.15.d, PR #564, branch `A12.15.d-load-bearing-and-restore`) has an accepted ADR, `firmware-safety-switch/0004`. Its plan changes:
  - `src/lib/explorerWords.js` (a block of CH354–CH359);
  - `src/lib/explorerChange.js`, `ui/vite.config.js`, `SetsTable.jsx`, `SetWhere.jsx`, `useConfirmDelete.js`, `EditWordFields.jsx`, `useDeleteWord.js` and `ConfirmDelete.jsx`;
  - `docs/GRAPH_OPERATIONS_CATALOG.md` and three operations: `_firmwareSafety.js`, `seed-firmware.js` and a new `firmware-edits.js`.

  Open PR #565 (an import fix) also edits `docs/GRAPH_OPERATIONS_CATALOG.md`.
- One change goes at a time through each `useChange`. A press while a call is out sends nothing.
- On this Mac the full `npm test` writes to the live agent-memory instance: never run it. The story's live checks run on a scratch stack (the story's open question 3).

**Concepts.** None changes. `remove-from-concept`'s answer gains a field (Decision 2). No concept, schema or firmware file changes.

## Options considered

### Option A — One change controller for the workspace, the rules in the workspace's pure module, a quiet refresh, and `remove-from-concept` naming its sections

A new hook owns the workspace's one change at a time, from the press to the read-back, with its line, card, panel and focus. New pure functions in `explorerSetsWorkspace.js` decide which control shows, what each chooser lists, whether a take-out asks, and every word of the toasts, panels and hints. The reads hook gains a refresh that keeps what is on screen. `remove-from-concept` adds `sections` to its answer, for both the take-out and its dry run.

- Pros: every rule is testable in Node. No file A12.15.d plans to change is edited apart from the words file and the catalog, each in a different hunk. One change at a time means one read-back at a time, so a toast and its focus always match the screen they follow. The card names exactly the fields the take-out takes.
- Cons: one additive field on an operation's answer, which the story didn't foresee. A new hook and several new components.

### Option B — Reuse the word page's change pieces in each row

Each row hosts the word page's machinery: `useConfirmDelete` for the take-out, the move card of "Moving an element", and `takeOutRefusal` and `addRefusal` from `explorerChange`.

- Pros: less new code.
- Cons:
  - `useConfirmDelete` opens its card before the dry run answers. The design's take-out sends the dry run first and opens a card only when more than one link would go.
  - The move card has a filled button after the choice, which decision 64 drops.
  - The word page's panels word other codes, with other words (CH48, CH243, CH244), than the design's table here.
  - Three of the files, `useConfirmDelete.js`, `explorerChange.js` and the move card's, are files A12.15.d plans to change.

### Option C — CH428 from a second read, with no operation change

After a dry run that would take the element out of the concept, read the element's sections (`list-node-fields`), and name the concept's section's fields.

- Pros: no operation changes.
- Cons:
  - Two reads in a row before the card opens.
  - The fields named can differ from the fields taken. A node of another author's keeps its sections beside its JSON (`kept: beside`), and only those go.
  - The dry run is meant to answer exactly what the take-out would take (ADR 0001). Leaving the sections out of it is the gap, so it is closed there.

## Decision

We chose **Option A**. It keeps the rules testable without a browser, follows the design's order (dry run first, card only when more goes), touches no file A12.15.d plans to change beyond two shared documents, and closes the CH428 gap in the read built to answer it.

### Decision 1 — Who sees which control

The workspace works out `writes`:
- `canChange('owner-and-admins', role)`, with `role` from the outlet context as `SetsTable` reads it;
- and `places`, from `setPlaces(sets.rows, links.rows, supersetKey)` once `list-set-links` is in. Until then, and while it has failed, no change control shows (as on the Sets table).

`addRefused` is the elements read's (Decision 3).
- **`reserved-key`** (word, graphContext): CH452's first form under the view switch, and no change control at all: no ×, no "Add to a set…", no "Move out of {set}…", no "New set".
- **`made-elsewhere` or `no-superset`:** CH452's form for it, and no "Add to a set…". Take-outs, moves and "New set" follow their own rules.
- **`null`:** no line.

The line stands in `SetsWorkspace`, above both cards.

The new pure functions in `src/lib/explorerSetsWorkspace.js`:

- **`setOwner(index, places, key)`** → `{ mine: true }` for one of the concept's own sets or its superset. For a set below another concept's superset, it gives `{ other: { tapestryKey, name } }`: the nearest superset in `index.others` found up `inside`, by name, cycle-safe. Else `{}` (a core set, or still reading).
- **`tagControls(element, set, ctx)`** → `{ takeOut, hint }`, with `ctx = { writes, places, index, gone, selection, addRefused, conceptName }`.
  - `takeOut` is true when the reader writes, the set is the concept's own, `set.removeRefused` is null, and the membership isn't in `gone` (Decision 7).
  - `hint` gives CH450's sentences when the tag has no ×, or has no move while its set is the one selected (Decision 8). Else it is null.
  - Under `reserved-key` both are off, and no hint shows: the line CH452 says why.
- **`rowControls(element, selection, ctx)`** → `{ add, move }`.
  - `add` is true when the reader writes, `addRefused` is null, and `addChoices` is not empty.
  - `move` is `{ from, label }` when one set of the concept's own is selected and holds the element directly, or the superset's or the no-set row is selected and the superset holds it directly. That membership's `moveRefused` must be null, and it must not be in `gone`. `label` is CH421's first form, or its second, "Move into a set…", from the superset. `from` is the set's key, or the superset's.
- **`addChoices(element, index, places)`** → this concept's own sets that don't hold the element directly, A to Z (`byName`). The superset is left out, and so is every other concept's set.

### Decision 2 — `remove-from-concept` names the sections it takes, and so does its dry run

Both answers, `removed` and `would-remove`, gain **`sections`**: one item per section of the node's JSON the take-out takes, or would take. Each item is `{ concept, key, fields }`:
- `concept`: the concept header's tapestryKey;
- `key`: the section's key in the JSON;
- `fields`: the section's field names, in the section's order.

`already-removed` answers `[]`. The values stay in the change entry, as today.

- In `apply`, the answer is built from the `sections` list the take-out already makes (`remove-from-concept.js:165-190`): `sections.map((s) => ({ concept: s.concept, key: s.field, fields: isObject(s.was) ? Object.keys(s.was) : [] }))`. So it is in `data` before the dry run's branch, and the dry run carries it unchanged. That keeps ADR 0001's rule that a dry run answers what the take-out would do, in every field but its outcome, note and change.
- The result schema gains the property and lists it in `required`. The result description gains "the sections taken out, or that would be, by concept, with their field names (`sections`)".
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the §2 row of `remove-from-concept` adds `sections`.
- `clients/cli/skill/SKILL.md`: the bullet "A node out of one concept or set, the node kept" (`:267`) adds that both answers name the sections that go, or would, with their field names.

### Decision 3 — The reads: a quiet refresh, and `addRefused`

`useWorkspaceReads` gives each read a **`refresh()`**, beside `retry`. It returns a promise that settles when that read's new run has ended.

- While a refresh runs, the read keeps `state: 'in'`, its rows and its counts. The screen doesn't change.
- When its last page is in, the new rows replace the old in one render.
- If a page fails, the read takes story 3's failed state as a retry does: the rows stay, the elements' strip CH417 stands, and the counts read "Not counted". A failed sets read shows the tree's panel.
- A refresh started while another runs replaces it, as a new run does today.

`refreshAll(which)` refreshes the reads named (`['sets', 'elements']`, or all three), and settles when all of them have.

The elements read keeps `addRefused` from its first page's `data`, through every refresh. It is `undefined` until the first page is in, and no add control shows until then.

`retry` is unchanged.

### Decision 4 — One change at a time, from press to read-back

A new hook, `ui/src/pages/explorer/useWorkspaceChange.js`, holds the workspace's one change: `{ kind, element, set, to, phase }`. `kind` is `add`, `move` or `take-out`. `phase` is one of:
- `dry`: the take-out's dry run is out;
- `confirm`: its card is open;
- `sending`;
- `reading`: the read-back is out;
- `failed`: the panel shows.

It sends through `useChange`: one for `add-to-concept`, one for `move-element`, one for the take-out, and one for its dry run, with `{ keepToast: true }`. The press itself takes the toast away.

- **From the press until the read-back is in,** every change control in the workspace ignores presses and takes `aria-disabled="true"`, so focus stays where it is: every ×, "Add to a set…", "Move out of {set}…", "New set", and a card's or panel's buttons. Under the row that changes, CH422's form for the change stands in `body-small`, a polite live region. No spinner, no motion.
- **When the answer comes,** `done` and `same` answers start `refreshAll`: sets and elements for an add, a move or a take-out. Once it settles, the line goes, the toast shows (Decision 6), and focus moves (Decision 9).
- **Selecting, filtering, opening rows, Preview and the links** stay live throughout. The change and its line follow the element's row while it is in the result. If it leaves the result, the toast and focus still come.
- **No call sends `tolerate` or `ruling`.**

### Decision 5 — The three changes in a row

- **"Add to a set…"** (CH420; accessible name CH420's second form) is a `ChooserFrame` whose card is a `ChooserCard`, with:
  - state `in`, rows `addChoices(...)`;
  - caption CH423, and CH425 when the filter keeps none.

  Choosing sends `add-to-concept { node, concept, set }`. Esc closes the card and returns focus to the button, as every chooser does.
- **"Move out of {set}…"** (CH421, accessible name CH127) is a `ChooserFrame` too. Opening it reads `list-element-moves { node }` once (`readPageResult`). The card's states:
  - while the read is out: `readingCaption` CH424's first form;
  - when it fails: CH424's third form with "Try again" (X33);
  - once in: the `to` rows of this concept's entry for `from`, less `from` itself, the superset's row first with X183, then A to Z, with the caption CH424's second form and CH425 when the filter keeps none.

  If that entry's `refused` isn't null, the card closes and the row shows the move's panel for that code, as a refused move would (Decision 7). Choosing sends `move-element { node, from, to }`.
- **The ×** (CH418, accessible name CH418's second form) sends the take-out's dry run, `remove-from-concept { node, concept, set, dryRun: true }`. Then `takeOutPlan(answer, { set, concept })` decides (pure):
  - **No card** when `links` holds one link, its `from` the tag's set, and `left` is empty. The take-out is sent at once, with the same inputs and no `dryRun`.
  - **The card** (Decision 6) otherwise.
  - **`already-removed`** sends nothing more: the read-back runs and the toast reads CH435.
  - **A refusal** shows its panel (Decision 7), as the take-out's would.

### Decision 6 — The confirm card, and the toasts

**The card** (`ui/src/pages/explorer/TakeOutCard.jsx`) stands under the row, at the list's width less `--space-4` at each side, up to 480 px under 1024 px. It has the house style of "Confirm before a destructive change", and no red. Its rows come from `takeOutRows(plan, index, conceptName)` (pure):
- the title CH426, which takes focus as it opens;
- CH427's sentence over a list:
  - each other set the element leaves, the `from` of each link but the tag's set, named from `index.byKey`, A to Z;
  - then the concept, for each item of `left`. `left` names this concept only, since a take-out that leaves another is refused;
  - past 10 rows, the first 10 and CH57;
- CH428, from `valuesLine(plan, name, conceptName)`: for the item of `sections` whose `concept` is this concept, its `fields` less `name` and `slug`, each in mono, joined by "and". Its one-field form for one field, and nothing for none;
- CH429;
- the filled button "Take {name} out of {set}" (CH430's first form), which reads its second form while the take-out goes, then the text control "Keep {name} in {set}" (CH430's third form).

"Keep" or Esc closes the card, sends nothing, ends the change, and returns focus to the ×. The filled button sends the take-out without `dryRun`. The answer then goes as Decision 4 says.

**The toasts,** from `changeToast(kind, outcome, ctx)` (pure), shown through `useToast().show` with "See the change" (CH34) linked to the change entry and "Close" (CH64):
- added: CH431;
- moved: CH132, with `{set}` the set it left and `{to}` the set chosen;
- taken out: CH434's first form, or its second naming the other sets the answer's `links` left, past three the first three and "{n} more sets". When `left` is not empty, CH434's third form follows, then CH238 from the answer's `sections` (its one-field form for one field);
- `already-element`, `already-moved` and `already-removed`: CH433, CH133 and CH435, with "Close" alone, its accessible name CH240.

### Decision 7 — Refusals

`refusalPanel(kind, outcome, ctx)` (pure) gives `{ title, sentence, ways, hideControl, reread }` by the guide's table "Refused". The panel is `ChangeFailure`, with the role `alert`, at the card's width under the row. Its title takes focus: CH436's first form for a take-out, its second for an add, and CH134 for a move. Ways:

| Change | Code | Sentence | Way on | Also |
|---|---|---|---|---|
| take out | `last-concept` | CH437 | "Open {name}" (CH36): a trail link to the word page | |
| take out | `other-concept` | CH438, with `{other}` and `{start}` from the refusal's `other` and `via` | "Open {other}" (CH406's second form): the other concept's Sets tab | |
| take out, move | `author-claim` | CH439, the author cut to 8 | none | hides that control |
| take out | `firmware-membership` | CH440 in a `LockLine` | CH340 when `lock.sentOff`, then CH330 or CH331 | hides that control |
| move | `firmware-membership` | CH441 in a `LockLine` | as above | hides that control |
| move | `not-in-from` | CH442 | none | sets and elements read again |
| move | `same-set` | CH443 | none | |
| move | `leaves-concept`, `joins-concept` | CH444, CH445, with `{other}` from the refusal's `other` (Amendment 1) | "Add {name} to {to}" (CH446): a new add change, as Decision 5's | |
| move | `properties-set` | CH447, with `{concept}` from the refusal's `other` (Amendment 1) | none | |
| add | `invalid-fields`, `value-not-allowed` | CH448, by the count of problems | "Open {name}" (CH36) | |
| add | `no-schema` | CH449 | none | |
| any | `protected-concept` | CH47 | none | |
| any | the graph not reached | CH52 | "Try again" (X33): the same call again | |
| any | another code | CH54 with CH53 | none | |

- **"Hides that control"** puts the membership in the workspace's `gone` set (`{element}:{set}:take-out` or `:move`), so its × or move no longer shows. `gone` empties when the safety switch moves (Decision 8) and when the workspace unmounts.
- **The panel stays** until the next change starts anywhere in the workspace, or until its element leaves the result. The dry run's refusals are the take-out's (ADR 0001), so they take the take-out's rows.
- **No panel** shows the operation's message, a design number or a command name.

### Decision 8 — Locks, hints and the lock line

- **The hint.** `tagHintParts(element, set, ctx)` (pure) gives CH450's sentences, as parts.
  - For another concept's set (`setOwner` gives `other`), its fifth form.
  - Otherwise one sentence for the take-out, by `removeRefused`: `firmware-membership`, `author-claim`, `last-concept`, else "The graph refuses every take-out…".
  - Then one for the move, by `moveRefused` (`properties-set` among them), only while the set is selected and the move's reason differs from the take-out's.
  - A tag that hides a control through `gone` uses the code that hid it.
  - `SetTag` gains `hint` and `describedBy`. Its name button carries the hint's sentence as `aria-describedby` (a visually hidden span), so a screen reader reads it without the hint opening.
- **The hint's look and placement.** It is the guide's hint, as the count's hint is. It opens under the tag's name on pointing or on focus, stays while the pointer is over the tag or the hint, and Esc closes it.
  - It is drawn fixed in the window's frame, placed from the tag's box, and over it when the window has no room under it.
  - It closes when the tag's middle no longer shows in the list's scroll box, or in the window under 1024 px.
  - A new hook, `ui/src/pages/explorer/useTagHint.js`, does this, following `SetOutline`'s rules. `SetOutline.jsx`'s count hint is not changed (Consequences).
- **The lock line** over the list, under CH413, from `lockLine(result, ctx)` (pure), counted over the whole result whatever the name filter shows.
  - `firmware` counts the tags whose `removeRefused` is `firmware-membership`. When it is not zero, CH451's first sentence stands in a `LockLine`, followed by CH330 for the owner or CH331 for an admin.
  - `anyLocked` is true while any tag of the result shows no ×. Then CH451's second sentence follows. With neither, there is no line.
- **Safety moves.** `useSafetyFollow(() => { gone.clear(); refreshAll(['sets', 'elements', 'links']); })`. The workspace follows the read. It never reads the switch's state.

### Decision 9 — Focus, and "New set"

- **Focus after a change** (pure target, applied after the read-back's render):
  1. the control that started it, when it still shows on that row;
  2. else the row's name link;
  3. else the list's title (`tabIndex={-1}`).

  After a refusal, focus is on the panel's title. After "Keep", it is on the ×.
- **"New set"** (CH10) is a secondary button at the tree card's foot, under the outline, for a writing reader when `addRefused` isn't `reserved-key` and `places` is in.
  - Pressed, `NewSetForm` takes its place, with `choices = setChoices(sets.rows, places, [])`.
  - `NewSetForm` gains two optional props: `start`, the parent it opens on, and `onDone(set)`, called with `{ tapestryKey, name }` after `created` or `already-exists`. Unset, `start` is the superset and `onDone` gets nothing new, so the Table's form doesn't change.
  - `start` is the selected set when one of the concept's own sets is selected alone, else the superset.
  - `onDone` closes the form, refreshes all three reads, then selects the new set alone (a push through `setsPath`), so it stands selected in the tree and its list shows. The form's own toast (CH106 or CH107) shows as it does on the Table. "Cancel" closes the form and returns focus to "New set".
  - "New set" counts as a change control for Decision 4: off while another change goes, and the form's own call is that change.

### Departures from the story, ratified by David at this ADR's gate on 2026-12-21

1. **`remove-from-concept`'s answer gains `sections`** (Decision 2). The story writes through "four operations that already exist". This keeps the four and adds one field to one answer. Without it, CH428 can't be said before the take-out (Option C weighs the other way).
2. **One change at a time across the workspace** (Decision 4). The design says the changing row's controls ignore presses. This also holds every other row's change controls, and "New set", until the read-back is in, so two read-backs never cross and each toast and focus follows its own change.
3. **CH422 and `aria-disabled` stand until the read-back is in,** not only until the answer (the words file's CH422 says "until the answer"). Between the answer and the new read, the screen still shows the old state, so a press there would act on what is no longer true.

### Amendment 1 — The move's refusals name their concept (chosen by David at Test Design, 2026-12-21)

Test Design found that CH444, CH445 and CH447 need a concept's name that no refusal sends. `move-element` names the concept a move would leave or join, and `properties-set` the concept whose Properties Set it is, only in the refusal's message, which the Explorer never shows (`answerOf`). In the workspace these refusals come only when the graph changed after it was read, since `list-element-moves` leaves such sets out of `to`, and `list-elements` already gives a Properties Set's memberships `moveRefused: 'properties-set'`. David chose to name the concept in the refusal, over falling back to CH54.

- **`move-element`'s `leaves-concept` and `joins-concept`** gain `other: { tapestryKey, name }`: the concept header the move would take the node out of, or put it into, as `remove-from-concept`'s `other-concept` names its `other`. When several, the first by name, then by tapestryKey. The message is unchanged.
- **The shared `properties-set` refusal** (`refusePropertiesSet`, `src/operations/catalog/graph/_sets.js`) gains `other: { tapestryKey, name }`: the concept header its `IS_THE_PROPERTIES_SET_FOR` link ends at, read in the same statement as the check. Every operation that throws it names the concept so (`move-element`, `link-set`, `unlink-set`, `create-set`). The message is unchanged.
- Each refusal's `when` text in its declaration says it names the concept as `other`.
- `explorerChange.answerOf` already keeps `other` for any code, so the Explorer side reads it with no change to `explorerChange.js`. `refusalPanel` fills CH444's and CH445's `{other}`, and CH447's `{concept}`, from `outcome.other.name`.
- A third departure from the story's "four operations that already exist": two operation files gain one refusal field each. Neither is in A12.15.d's plan.

### Amendment 2 — What the review rounds' fixes changed (the layout chosen by David at review round 2; its first five changes ratified by David, 2026-12-21, as relayed by the session coordinating the epic; the waiting card in the fifth from review round 3's fixes, which David chose; the sixth, on focus, ratified by David at review round 4's gate, 2026-12-22, with "for example")

Review round 1's fixes changed six things this ADR had not decided. Review round 2 asked that they be recorded here (`engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md`, round 2, Blocking 1). Round 2's and round 3's fixes then settled the last two: `madeSet`'s reads and its waiting card, and the focus rule. For the layout, David chose to keep the growing card over the form scrolling in the tree's box.

- **The form of a new set grows the tree card (Decision 9; ADR 0003 Decision 10).**
  - While the form is open, the tree card takes `.explorer-set-forming`, with `height: auto` and `overflow: visible` at every width. The form and its "Put it directly in" chooser then show whole, and the page scrolls to them.
  - The outline keeps a scroll box of its own, 352 px at most, as it has under 1024 px.
  - When the form closes, the card is back at the window's height. Only while the form is open does this depart from ADR 0003 Decision 10 and the guide's "A concept's sets workspace (A12.16)", which keep each card at the window's height in its own scroll box.
  - The guide's sentence on the cards (line 4035) needs the same exception from the design side. Engineering does not write into `product-team/`, so a ledger row holds it (`ledger/2026-12-21-sets-guide-forming-card-exception.md`).
- **`gone` empties once the reads are in (Decisions 7 and 8).** Decision 8's call becomes `refreshAll(['sets', 'elements', 'links']).finally(() => gone.clear())`, so a control a refusal hid stays hidden until the reads say whether its lock still holds. Decision 7's "when the safety switch moves" reads "once the reads that follow the switch are in".
- **A change starting closes any open chooser (Decision 4).** As a change or the form's call starts, the controller announces itself on `src/lib/explorerFloating.js`, so a chooser open on another row closes. That module already keeps one floating thing open at a time.
- **"Make the set" is held while another change goes (Decision 4, Departure 2).**
  - `ChangeForm.jsx`, which ten forms share, gains `held` (default false). The filled button takes `aria-disabled="true"` and keeps its label and its focus, and neither it nor the form's submit does anything. Cancel and the inputs stay open.
  - Only the workspace's NewSetForm passes it, while a change other than its own call goes.
  - `ChangeForm.jsx` joins the files this story changes. It is not in A12.15.d's plan.
- **A set made while another change is out (Decision 9).** This happens when the form was folded away while its call went and another change started, or a take-out's card came to wait for "Take". The new set does not take over that change or that card. The workspace reads sets, elements and links again, then selects the new set alone. A card whose row the new selection drops then goes with it, as the next bullet says.
- **Focus when a panel or card goes with its row (Decisions 7 and 9).** Focus is read as each render is drawn. A panel or card may go as its element leaves the result. If focus was on an element when that render was drawn, and on none once it is committed, focus moves to the list's title (`tabIndex -1`). That element may be anywhere, for example in the panel or the card, or one of the row's own controls, its name or a tag's ×. Focus on the page's body, as after a click that takes no focus (Safari's), stays there, and so does focus on an element that stays.

### States the story leaves open, decided here

- **A move whose row `list-element-moves` refuses** (the switch came on since the elements read) opens no choices. The card closes and the move's panel shows for that code, with CH340 where the elements read showed the move open.
- **A refresh that fails after a change** still shows the change's toast. The change was made. The failed read shows its own strip or panel as story 3 words them.
- **A new set made under another selection** is selected alone once the tree shows it. Open rows don't change, so its parent row opens if it was closed: its place joins the open places, so the selected row shows.

## Consequences

- **It enables** story f on the same pieces. A drop sends Decision 5's add or move through Decision 4's controller, and the drag line reads Decision 1's facts.
- **Two copies of the hint's placement rule,** the count's in `SetOutline.jsx` and the tag's in `useTagHint.js`. Moving the count's onto the new hook would reopen story 3's settled hint behavior inside this story. A ledger row records merging them later.
- **`remove-from-concept`'s answer is larger** by the sections' field names. Agents and the CLI see the new field. The catalog, the skill file and `/docs` say what it holds.
- **No read per element on loading.** `list-element-moves` is read only when a move's chooser opens, and the dry run only on a × press.
- **Story g.** Its firmware lock is built here (the story's open question 1). David retires A12.16.g on Loom after this story lands.
- **Live checks.** Phase 3 plans the browser checks of the changes against a scratch stack, per the story's open question 3. Staging gets a look only after the merge.
- **Firmware reinstall required?** No. No concept definition changes.
- **Files, and the safety switch's story 4 (A12.15.d).**
  - New: `useWorkspaceChange.js`, `useTagHint.js`, `TakeOutCard.jsx`, and two choosers, `AddToSetChooser.jsx` and `MoveOutChooser.jsx`.
  - Changed, untouched by A12.15.d's plan: `SetsWorkspace.jsx`, `SetsList.jsx`, `SetTag.jsx`, `useWorkspaceReads.js`, `NewSetForm.jsx`, `src/lib/explorerSetsWorkspace.js`, `explorer.css` (in story 3's block), `src/operations/catalog/graph/remove-from-concept.js`, and, by Amendment 2, `ChangeForm.jsx`, and, by Amendment 1, `src/operations/catalog/graph/move-element.js` and `src/operations/catalog/graph/_sets.js`.
  - Changed, also in A12.15.d's plan, to be coordinated before Implementation touches them:
    - `src/lib/explorerWords.js`: a block of CH420–CH452 after CH419. A12.15.d adds CH354–CH359 after CH353, about 55 lines above, so no conflict is expected.
    - `docs/GRAPH_OPERATIONS_CATALOG.md`: `remove-from-concept`'s row only. A12.15.d and #565 change other rows.
    - `clients/cli/skill/SKILL.md`: this story's line on `remove-from-concept` (about line 267). A12.15.d adds its new read to the agents' docs, which may be this file, near line 210.
  - Not touched: `SetsTable.jsx`, `SetWhere.jsx`, `useConfirmDelete.js`, `explorerChange.js`, `ui/vite.config.js`, `SetOutline.jsx`, `SetChooser.jsx`, `Chooser.jsx`.
- **Conditions from the session coordinating A12.15.d** (asked and answered on 2026-12-21, after it read both ADR drafts in their worktrees). Neither story uses the other's code, so no merge order is needed.
  - **Order.** Whichever lands second merges staging in before its PR. This story doesn't wait for A12.15.d, and will probably land first.
  - **Checks for whichever lands second:**
    1. `src/lib/explorerWords.js` holds both blocks, CH354–CH359 and CH420–CH452. No CH id is defined twice there or in the words file.
    2. `docs/GRAPH_OPERATIONS_CATALOG.md` keeps both stories' rows. A12.15.d adds an operation (`lifecycle firmware-edits`), so run `catalog-counts` after the merge: two stories' count edits can merge silently into a wrong total.
    3. `clients/cli/skill/SKILL.md`: both stories' edits survive the merge.
    4. `remove-from-concept`'s result schema has `sections` in `required`. After the merge, run A12.16.a's dry-run suite, the operations docs and schema suites, and A12.15.d's suites beside this story's.
  - **A design guard.** A move in the workspace is one `move-element { node, from, to }` call, never a take-out and an add. That includes story f's ⌥-drop. A12.15.d's firmware-edits read recognizes a moved firmware membership only through `move-element`. That is how its "Move it back to {set}" appears for a move made here; a take-out and an add would show as a taken-out membership instead. Decision 5 already sends `move-element`; WC5 pins it.

## Implementation notes

- `src/operations/catalog/graph/move-element.js` and `src/operations/catalog/graph/_sets.js`: `other` on `leaves-concept`, `joins-concept` and `properties-set`, and their `when` texts (Amendment 1).
- `src/operations/catalog/graph/remove-from-concept.js`:
  - `sections` in `data` (Decision 2), with its property in the result schema and `required`;
  - the result description's added clause;
  - `[]` in the `already-removed` answer (`nothing`, `:121`).
  - Cite this ADR in the header comment.
- `docs/GRAPH_OPERATIONS_CATALOG.md` and `clients/cli/skill/SKILL.md`, as Decision 2 says.
- `src/lib/explorerSetsWorkspace.js` gains these exports, each with a comment naming its decision: `setOwner`, `tagControls`, `rowControls`, `addChoices`, `moveChoices` (the move card's rows from `list-element-moves`' answer), `takeOutPlan`, `takeOutRows`, `valuesLine`, `changeToast`, `refusalPanel`, `tagHintParts`, `lockLine`, `noAddLine` (CH452), `changingLine` (CH422) and `focusAfter`. It requires `./explorerWords` as now, and nothing from the UI.
- `src/lib/explorerWords.js`: CH420–CH452 but CH432, each in the shape the words file gives it, after CH419, in one block citing this ADR. CH432 and CH453 are story f's.
- `ui/src/pages/explorer/`:
  - `useWorkspaceReads.js`: `refresh`, `refreshAll` and `addRefused` (Decision 3).
  - `useWorkspaceChange.js`: Decision 4's controller, with the `gone` set and the focus target. It returns the change, the panel, the card, and the press handlers `add`, `move`, `takeOut`, `confirm`, `keep` and `tryAgain`.
  - `SetsWorkspace.jsx`:
    - reads `role` from the outlet context;
    - works out `writes`, `places` and CH452's line;
    - holds the controller, and `useSafetyFollow`;
    - draws "New set" and the form at the tree card's foot;
    - passes the controls down to `SetsList`.
  - `SetsList.jsx`:
    - the lock line under CH413;
    - each row's tags with their ×, hint and `aria-describedby`;
    - "Add to a set…" and "Move out of {set}…" before "Preview";
    - under the row, CH422's line, the card or the panel.

    Rows past 200 still go through Virtuoso, whose rows may change height.
  - `SetTag.jsx`: `hint`, `describedBy` and `off` (`aria-disabled` on the × while a change goes).
  - `TakeOutCard.jsx`, `AddToSetChooser.jsx` and `MoveOutChooser.jsx`, on `ChooserFrame` and `ChooserCard`, as Decisions 5 and 6 say.
  - `useTagHint.js`, as Decision 8 says.
  - `NewSetForm.jsx`: `start` and `onDone(set)` (Decision 9), with defaults that keep the Table's form as it is. `onSending(on)` tells the workspace while the form's call goes (Decision 4). By Amendment 2, it takes `held`, which it passes to ChangeForm, and it calls `onSending(false)` as it unmounts.
  - `ChangeForm.jsx` (Amendment 2): `held`, default false.
  - `explorer.css`: rules for the row's controls, the line, the card and the panel under a row, the lock line, CH452's line and the tree's foot, in story 3's block (after its last rule, before the next section's comment). Tokens only, no new color.
- Build the UI with `vite build` and check it with `vite preview`.
- Test-file changes belong to Phase 3: the new suites, their entries in `test/registry.js` after story 3's (`:630-631`), the scratch-stack browser checks, and the operation's cases for `sections`. Phase 4 doesn't touch `test/`.

## Out of scope

- Drag and drop, CH432 and CH453 (story f).
- Taking an element out of its concept from the workspace. The superset has no tag.
- Changing where a set sits, renaming or deleting a set, and the Table view.
- Merging the two hints' placement code (a ledger row, Consequences).
- Points of view other than `everyone`.
