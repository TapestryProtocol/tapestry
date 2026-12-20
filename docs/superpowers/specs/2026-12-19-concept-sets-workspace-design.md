# A concept's sets workspace in the Explorer: design

**Date:** 2026-12-19
**Status:** Approved by David on 2026-12-19
**Base:** Grok's plan "Split-Pane Set Tree for Tapestry concepts" (its Pattern 1), kept beside this file as [`2026-12-19-concept-sets-workspace-grok-plan.md`](2026-12-19-concept-sets-workspace-grok-plan.md). David picked it and adopted it with the changes below. **Where this document and Grok's plan differ, this document wins.** Read Grok's plan for its detail on the API, the components and the tests; read this one for what changed and why.
**Related:** the firmware safety switch, designed the same day ([`2026-12-19-firmware-safety-switch-design.md`](https://github.com/TapestryProtocol/tapestry/blob/design/firmware-safety-switch/docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md), on branch `design/firmware-safety-switch`; Loom P-223).

## Intent

David wanted a graphical way, on an Explorer concept page, "to see the elements and how they are organized into sets", because none of the existing tabs gives him that "with good UX". His example was the relationship type concept on david.tapestry.ninja (`/explorer/concept/d5684409-1b50-4dea-bbac-d17d5a2327b4`). Today:

- **Elements** is a flat table with a "Directly in these sets" column.
- **Sets** is a table of sets, with no elements in it.
- **Pictures → Set tree** draws only the sets.

So nothing shows the elements inside their sets. He then said he wants to **rearrange** as well as look ("Rearranging too"), and to do it on firmware concepts too ("Firmware too"). Firmware's part waits on the safety switch.

## What David decided

1. **The workspace is for looking and rearranging.**
2. **Firmware concepts too.** The safety switch (P-223) settles how. This workspace honours it.
3. **Grok's split-pane layout**, over the three layouts drawn first (a board, nested boxes, a grid; see "Approaches"). On the left is the tree of sets; on the right are the elements of the selected set, or of several selected sets at once, each with tags for every set it is in.
4. **Grok's plan with eight changes**, adopted as proposed:
   1. it goes in the Explorer, not the older Concepts pages;
   2. no guessed facet groups; grouping comes from the graph's own sets of sets;
   3. no "conflicts" check for now;
   4. it ties into the safety switch;
   5. it saves the way the Explorer saves, with no optimistic updates and no Undo;
   6. it reads with the Explorer's point of view, and through the graph operations;
   7. a smaller first version;
   8. it is built and tested with the scoped test setup, not the full `npm test`.
5. **Dropping adds; holding ⌥ moves** (Grok's choice, which reverses an earlier proposal of Claude's). A drop never takes anything away by accident.

## Goals

- On one screen, see every set of a concept as a tree, with counts, and the elements in any set, or in several sets at once.
- See every set an element is in, on its own row, without the element being drawn twice.
- See at once which elements are in no set narrower than the superset.
- Add an element to a set, take it out of one, or move it between sets: by drag, by a chooser, or by a row's menu.
- Make a new set where you are.
- Hold up for large concepts: memory fact has 1,082 elements, each in 2 or more sets and up to 7; physics document has 38 sets; word has 2,929 elements across 269 sets.

## Non-goals (this version)

- Guessed groupings (Status, Project, Topics) and a "Grouped by facet" view.
- The "conflicts" check: elements in two sets of a group that should be exclusive.
- Selecting many elements and dragging them together, and any bulk write.
- Undo.
- Shortened set names.
- Descriptions on every row, and searching by description.
- Nesting a set by dragging it onto another, and deleting a set. Both stay with today's Sets table (see "Placement").
- Anything outside the Explorer.

## Anti-goals: it fails if

- An element in several sets is shown in only some of them, or the screen hides the fact that it is in several.
- A drop takes an element out of a set without the person asking for a move.
- Taking an element out of a set quietly takes it out of the sets below that set too, or out of the concept.
- The workspace writes through anything but the graph operations, or publishes anything.
- It invents grouping or rules in screen code that the graph doesn't hold.

## Constraints

- **The Explorer's design guide and words file** (`product-team/guides/tapestry-explorer-design-guide.md`, `…-design-words.md`) bind the screens. Its rules that bear on Grok's plan:
  - **"Only a mark is a pill, and only a fail is red"** (principle 5). Membership tags are square tags, not pills. The no-set bucket and anything else get no warning or danger colour.
  - **"No motion"** (principle 20). No hand-built transitions. The browser's own drag image is fine.
  - **No one-key shortcut.** ⌘/Ctrl-click and ⌥-drag are fine.
  - **Desktop first.** Pages are built for 1440 px; the narrow layout starts under 1024 px, and under 760 px the page scrolls sideways (principle 21).
  - **44 px targets and a 2 px focus outline** on every control, in Light and Dark.
- **Reads go through the graph operations, with everyone's point of view** (PRD D57). Every Explorer list passes `pov: 'everyone'` (for example `ui/src/pages/explorer/ConceptOverview.jsx:130`). Grok's plan assumed the `owner` default. That's changed here.
- **Writes go through the graph operations only:** `add-to-concept`, `remove-from-concept`, `move-element` and `create-set`. Nothing is signed or published. Every write's refusal comes back with a `code`.
- **Owner and admins only.** The whole Explorer is already gated to them.
- **The Explorer's change pattern** (the change stories under `engineering-team/stories/tapestry-explorer-change/`): send, wait for the answer, read the graph again (keeping what's on screen until the new read is in), then show the toast "**Saved.** …" with "See the change", or a failure panel in plain words. There is no optimistic update and no Undo.
- **Firmware memberships** refuse a move or a removal (`firmware-membership`) while safety is on. They will accept one with safety off, once P-223 is built.
- **House rules.** The SBA pubkey is resolved at runtime, no new lint tooling, and invariant 4: nothing here deletes graph state the person didn't ask to change.

## Approaches considered

Drawn as mockups with relationship type's real data, on 2026-12-19:

1. **A board**, one column for each set. Dragging is obvious, but an element in several sets is a card in several columns, and many sets mean scrolling sideways.
2. **Nested boxes**, with sets drawn as containers. It's the most literal picture, but it duplicates elements in several sets, and it gets cramped past about 100 elements.
3. **A grid**, one row for each element and one column for each set. Each element appears once, but it reads like a spreadsheet, and many sets mean scrolling sideways.
4. **Grok's split pane (chosen):** a tree of sets on the left, and the elements of the chosen sets on the right, each with tags for all its sets. Each element appears once. The list holds up at any size. The tree shows nesting, sets with several parents, and loops. Picking several sets to see what they share is a real exploring tool.

## The design

### Placement

- The workspace becomes the **Sets** tab of an Explorer concept page (`/explorer/concept/<tapestryKey>/sets`).
- The tab gets a view switch: **Tree**, the workspace and the default, and **Table**, today's Sets table (`ui/src/pages/explorer/SetsTable.jsx`) unchanged, with its "New set", "Change where {name} sits" and "Delete {name}…". Nothing built in change story 9 is lost.
- The view and the selection live in the address, so a link reopens the same view. For example: `…/sets?view=tree&sets=<key>,<key>` or `…&filter=no-set`. The exact form follows the design guide's address rules (story 7's "Addresses").
- *Our call:* a view switch inside Sets rather than an eighth tab, since this replaces how sets are read. David can move it to a tab of its own.

### Left pane: the tree

- **The superset row:** the concept's superset, with the number of distinct elements in the concept. Selecting it means no set filter.
- **The no-set row:** a row for the elements in no set narrower than the superset, with its count. It's a filter, not a node. Elements count here when every set that holds them directly is the superset. `list-elements` lists the superset among an element's sets, so `sets.length === 0` is the wrong test (Grok's plan, §2).
- **The sets, as the graph holds them,** from each set's `inside` in `list-sets`, starting with the sets directly under the superset. There's one view only: no facet groups.
  - A set with several parents shows under each parent, with "also in {other parent}".
  - A set already on the current path isn't opened again; it shows as a loop.
  - A holder from another concept's thread isn't drawn as a parent.
  - Another concept's superset that this concept's thread reaches, as word's thread reaches every concept's, is a set row named as that superset, which opens to its own sets.
  - **Those rows, and the sets under them, are read-only here.** They are not drop targets, they're not offered in "Add to a set…", and an element's tag for one has no ×. Instead, each carries "Open {concept}", which goes to that concept's own workspace to change them. This follows the guide: set choosers offer only this concept's sets (Sets, A12.11), and moving into another concept is an add there and a take-out here (A12.12). Telling those rows apart takes each row's owning concept, which `list-sets` doesn't give. Today's Sets tab gets it from one more bulk read, `list-set-links` (`setPlaces` in `src/lib/explorerChange.js`), and the workspace does the same. *(Builder check, question 2; our call.)*
  - **Word's workspace is read-only.** `add-to-concept` and `remove-from-concept` refuse the concept keys `word` and `graphContext` (`reserved-key`), so on those two concepts the workspace shows no write controls at all.
- **Each set row:** an expander when it has sets below it; the set's name as the graph holds it (no shortening); the "∩" control to add it to or take it out of the selection; and the number of distinct elements in the set and the sets below it, with the direct count on hover ("12 here, 30 with the sets below").
- **Set filter:** a box over the tree that filters set rows by name and keeps each match's parents in view.
- **"New set"** at the foot: the existing form (`NewSetForm.jsx`, `create-set`), with its parent defaulting to the selected set, or to the superset. The new set is selected once it's made.
- **Grouping comes from the graph.** To group the physics glossary's five status sets, the owner makes a set such as "physics glossary entries by status" and puts the five inside it, using "Change where … sits" or `link-set`. The tree then shows the group, and agents see the same structure. *(Change 2.)*

### Selection and combining sets

As in Grok's plan, §3.3:

- Clicking a set selects it alone. ⌘/Ctrl-click, or its "∩" control, adds it to the selection or takes it out.
- An element matches when, for every selected set, it is directly in that set or in a set below it.
- The right pane's title names the selection:
  - the superset: the whole concept;
  - one set: that set's name;
  - several sets: "A ∩ B ∩ …";
  - the no-set row: its own title.

  The title always shows the result count.
- With two or more sets selected, a bar shows each one as a removable tag, plus "Clear".

### Right pane: the elements

- **A name filter** for the current result.
- **One row for each element:**
  - its name, which opens the word's page seen from this concept (A11.9);
  - "Preview", which opens the Explorer's preview panel (A11.25) with the element's description;
  - a **tag for every set that holds it directly**, other than the superset. Each tag shows the set's name; clicking the name selects that set, and the tag's × takes the element out of it;
  - an **"Add to a set…"** control, which opens the Explorer's chooser (`SetChooser.jsx`) over the concept's sets that don't already hold it;
  - a **menu**, the keyboard's way to do everything a drag does: "Add to a set…", "Move out of {selected set} to…" (with one set selected and the element directly in it), and "Take out of {set}".
- *Our call:* no description on each row in this version. Descriptions aren't in `list-elements`, and reading them for every row means one call per element. The preview panel gives a description on request, as the Elements table does.
- With more than about 200 rows, the list virtualizes (`react-virtuoso` is already in `ui/package.json`).
- The empty state uses the Explorer's own words for an empty result.

### Drag and drop

- An element row can be dragged onto a set row in the tree.
- **Dropping adds** the element to that set (`add-to-concept` with `set`). Its other sets stay.
- **Holding ⌥ while dropping moves** it (`move-element` from the selected set to the target). This needs exactly one set selected, with the element directly in it. Otherwise the drop adds, and the confirmation says it added.
- Dropping on the superset row while holding ⌥ moves the element up to the superset, out of the selected set. Without ⌥, it does nothing.
- During a ⌥-drag, set rows the move would be refused for are dimmed. `list-element-moves`, read for that element when the drag starts, gives them.
- Every drag has a menu or chooser equivalent, so drag is never the only way.

### Saving

- **The Explorer's change pattern** (see "Constraints"): while the call is out, the row's controls ignore presses; then the workspace reads `list-sets` and `list-elements` again. The toast reads, for example, "**Saved.** {name} added to {set}." with "See the change" and "Close". A refusal opens the Explorer's failure panel in the row's place, in plain words from the refusal's `code`. Following the guide and the built `ChangeFailure.jsx`, no panel shows the operation's own message. *(Builder check, question 4.)*
- **Taking an element out of a set also takes it out of the sets below that set** (`remove-from-concept` with `set`; checked in `src/operations/catalog/graph/remove-from-concept.js`). When the element is in sets below the one being left, or when this would take it out of the concept, a confirm card says so first and lists what it leaves. It uses the house style for confirming a destructive change.
- **The confirm card's list comes from a dry run.** `remove-from-concept` gains a `dryRun` input, as `delete-node` (A12.2) and `delete-set` already have. With it, the operation answers what a take-out would remove (each set link, and whether the node leaves the concept or another one) and writes nothing. Every take-out first dry-runs: if the answer holds no more than the one set link, the take-out goes ahead with no card; otherwise the card shows the list. Working the cascade out on the page would repeat the operation's own walk in screen code, which the anti-goals forbid. *(Builder check, question 3; our call.)*
- **Refusals the screen must word plainly:**
  - from a removal: `last-concept`, `other-concept`, `author-claim`, `firmware-membership` and `protected-concept`;
  - from a move: `not-in-from`, `same-set`, `leaves-concept`, `joins-concept`, `author-claim`, `firmware-membership` and `properties-set`;
  - from an add: the schema refusals (`invalid-fields`, `value-not-allowed`, `no-schema`), with their `problems`.

  Never send `tolerate` or a `ruling`.

### Locked memberships, firmware and the safety switch

- **Which memberships are locked comes from the bulk read.** The guide's rule is that a control whose change the operation would refuse every time doesn't show. Without a per-element read, the page can't know which. So `list-elements?sets=true` gains, on each set it lists for an element, the reason a take-out or a move out of that set would be refused every time, or nothing. The reasons are `firmware-membership`, `author-claim` and `properties-set`. They're worked out by the same checks `list-element-moves` makes, and they follow the safety switch once P-223 is built. The workspace hides the × and the ⌥-drag out for a locked membership, and shows why on hover. It's an operations change with its own ADR. On the eleven firmware concepts whose elements another operation makes, such as set and property, `add-to-concept` refuses every add (`made-elsewhere`, `src/operations/catalog/graph/_elements.js`). There the workspace shows no add controls, and the same read tells it so once for the concept. *(Builder check, question 1; our call. The alternatives were one read per visible row, or showing every × and hiding each one after its first refusal, as the word page does. The second breaks the guide's rule, and on relationship type, whose memberships are mostly firmware's, it would show a × that fails on almost every row.)*
- **While safety is on, or until P-223 is built:** a firmware membership's tag has no ×, and the element can't be ⌥-dragged out of that set. It carries the Explorer's line that firmware's own memberships change only with safety off; for the owner, that line links to the switch. Adding a firmware element to another set needs no switch: `add-to-concept` takes firmware concepts today.
- **With safety off:** firmware memberships behave like any other. The bulk read's lock reasons follow the switch, so the workspace follows it without knowing about it.

### Size and loading

- **Load in bulk, as Grok's plan says (§6):** `list-sets?concept=<key>&limit=200` and `list-elements?concept=<key>&sets=true&limit=200`, each following its cursor to the end, both with `pov: 'everyone'`. Never one read for each set or each element.
- Counts that include the sets below are worked out on the page from the memberships.
- Word, at 2,929 elements and 269 sets, is 15 and 2 pages of reads. The Explorer's skeleton rows show while they come in.

### Keyboard, narrow width, Light and Dark

- Tree rows and tags are in the tab order. Enter selects a set; the "∩" control toggles it into or out of the selection.
- Under 1024 px, the tree stands above the list and can be folded away. At 760 px, nothing scrolls sideways but the page itself, as the guide says.
- Light and Dark, with the Explorer's tokens only: no new colours.

## Left to the builder

- The address's exact form for the view and the selection.
- How the tree's expanded state is kept: per path, as Grok suggests.
- Where the "∩" control and the row menu sit within a 44 px row.
- The component split. Grok's §5 is a good start, adjusted to the Explorer's existing pieces: `ExplorerTable`, `Chooser`/`SetChooser`, `ChangeFailure`/`FailurePanel`, `ConfirmDelete`, the toast, and the read hooks `useReadAll`/`useReadOne`.
- The words, through the design addition.

## How it goes through the project

1. **A Loom proposal**, placed in A11 or A12, for David to accept.
2. **A design addition to the Explorer's guides** (product team): the Tree/Table switch, the tree, the no-set row, selection and its bar, an element's row with its tags and menu, drag and its dimmed targets, the confirm for taking an element out, and the firmware lock line. It needs a drawing on the canvas, and its strings in the words file, as the change stories had.
3. **Engineering, as an epic.** Likely stories:
   0. two changes to the graph operations, which need no design and can start at once, as A12.2 to A12.4 did: the lock reasons on `list-elements?sets=true`, and `dryRun` on `remove-from-concept`;
   1. the read-only workspace: placement and switch, tree, no-set row, selection and combining, rows with tags, the address;
   2. changes by chooser and menu: add, take out (with the confirm) and move, plus toasts and failures;
   3. drag and drop, with ⌥ and dimmed targets;
   4. the firmware lock line, wired to P-223 once it lands.
4. **Testing.** Don't run the full `npm test` on David's Mac: it writes to the live local instance. Use the scoped, stubbed test setup, and Playwright against a scratch stack seeded with a concept that has nested sets, a set with two parents, and elements in several sets.

## Later, if David wants them

- **Groupings the graph declares.** If grouping by set-of-sets proves clumsy, a set could be marked as a facet. Either way, it's the graph's statement, not screen code's.
- **Exclusive groups ("conflicts").** A parent set marked "pick one", and the workspace flags elements in two of its sets. That's a decision of its own first.
- Bulk selection and drag, Undo, descriptions on rows, shortened names, and nesting a set by dragging.
