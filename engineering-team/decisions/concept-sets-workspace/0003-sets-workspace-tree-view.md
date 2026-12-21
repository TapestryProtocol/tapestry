# ADR 0003: The Sets tab's Tree view: one host for two views, the selection in the address, the tree worked out on the page from three bulk reads

**Status:** Accepted
**Date:** 2026-12-20
**Story:** `engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md`
**Amends:**
- `engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md` Decision 5: the Sets tab's address gains two parameters, `view` and `select` (Decision 2). Every other address stands.
- `engineering-team/decisions/tapestry-explorer-change/0009-sets.md` Decision 1: each row of `graph list-set-links` gains `supersetOf` (Decision 4). Its rows, order, count and cursor don't change.

## Context

The story gives a concept's Sets tab a second view, Tree, which opens by default. Table stays today's Sets table, unchanged (AC1). The view and the selection go in the address (AC2). The tree nests the concept's sets as the graph does, with counts and the special rows of the design guide (AC3). Selecting one or more sets lists exactly the elements every selected set holds (AC4). The list shows each element with its direct sets and offers no change control (AC5). Everything comes from three reads followed to their last page, with no read per set or per element, and word's 2,929 elements in 269 sets load in those reads alone (AC6). It works by keyboard, under 1024 px, in Light and Dark, in the approved words (AC7). The approved design is the guide's subsection "A concept's sets workspace (A12.16)" (`product-team/guides/tapestry-explorer-design-guide.md`, about lines 4000–4204), its decisions 59–71, and words CH400–CH419 of the words file.

What the code has today:

- **The route.** `sets` under `concept/:key` renders `SetsTable` (`ui/src/pages/explorer/explorerRoutes.jsx:68`). Its head row, reads and change controls live in that one file (`ui/src/pages/explorer/SetsTable.jsx`).
- **Addresses.** Every Explorer address comes from `src/lib/explorerAddress.js`. A choice of view inside a tab already has a precedent: the Pictures tab's `?picture=headers`, read by `pictureChoiceOf` and written by `picturePath` (`src/lib/explorerAddress.js:126-135`). A table's view parameters (`filter`, `choice`, `sort`, `dir`, `page`) are written with replace by `useTableView`, which keeps every other parameter (`ui/src/pages/explorer/useTableView.js`, `src/lib/explorerTable.js:88-97`).
- **Reads.** `readAll(path, query, field, live, onRows, onFailure)` follows a cursor and hands over each page (`ui/src/pages/explorer/readAll.js:58-72`). `useReadAll` on top of it shows rows only once the last page is in and drops them on a failure (`readAll.js:75-115`), so it can't give CH416's "{m} elements read so far" or keep CH417's "the first {m}". `useSetLinks` reads `list-set-links` for a reader who may write (`ui/src/pages/explorer/useSetLinks.js`). The Explorer is open to the owner and admins only, so that is every reader of this tab.
- **The three reads' answers.**
  - `graph list-sets`: rows `{ tapestryKey, name, address, author, own, superset, inside, elements }`. `superset` is true only for this concept's superset. `inside` lists every node that holds the set directly, from this concept's thread or another's. `elements` counts the elements directly in the set (`src/operations/catalog/graph/list-sets.js:84-102`).
  - `graph list-elements` with `sets`: each element carries the sets of the walk that hold it directly (the superset first, then by name), with story 2's lock reasons. The page limit is at most 200 (`src/operations/reads.js:70`), so word takes 15 pages.
  - `graph list-set-links`: rows `{ tapestryKey, kind, core, deleteRefused, links }`, in list-sets' row order, with no point of view: "these are facts of structure" (`src/operations/catalog/graph/list-set-links.js:1-16`).
- **Tests of UI.** `test/helpers/jsxRender.js` renders a `ui/src` component in Node from the outside, maps `@tapestry/*` to `src/lib`, and lets a test stub an import. `react-virtuoso` ^4.18.10 is already a UI dependency, used window-scrolled in `ui/src/pages/BrainstormFeed.jsx` and `BrainstormUserNotes.jsx`.

**A gap in the three reads.** The design draws another concept's superset that this concept's thread reaches with the caption CH406 ("the superset of **{other}**") and the link "Open {other}", which opens that concept's sets workspace. Both need that concept's name and tapestryKey. None of the three reads gives them. `list-set-links` says a row is a superset (`kind`) wired to some header (`core`), but not which header. The story and the guide name `list-set-links` as the read that says "which concept each set belongs to"; today it only lets `setPlaces` (`src/lib/explorerChange.js:865-897`) tell this concept's sets from others'. Two other reads hold the fact, both badly placed for it. `graph picture` pairs every header with its superset, but reads the whole graph's concept-level joins. `graph list-concepts` with `placement` gives a concept's own superset only through its chain's steps, and only for a concept with a chain.

**Constraints.**
- AC6: bulk reads only, each to its last page, and no read after loading.
- The project is JS without a build step for the server. New browser-imported CJS modules under `src/lib` take a Vite alias and a `commonjsOptions.include` entry (`ui/vite.config.js`).
- A12.15.c's open build branch (`origin/A12.15.c-explorer-switch`, head 227973b5b) edits `SetsTable.jsx`, `ExplorerPage.jsx`, `explorer.css` (94 lines appended at its end), `src/lib/explorerWords.js` (a block after CH303), `ui/vite.config.js` (the same `include` line), `test/registry.js` (after the top-bar suite), and these suites: `tapestry-explorer-sets-change`, `tapestry-explorer-place-node` and `tapestry-explorer-trail`. The brief says to coordinate before touching a file that branch edits.
- On this Mac the full `npm test` writes to the live agent-memory instance: never run it.

**Concepts.** None changes. The story only reads, and the read this ADR extends reports structure the graph already holds.

## Options considered

### Option A — A host for the tab, the Tree as new components, its rules in a new pure module, and the missing fact added to `list-set-links`

A new route element `SetsTab` draws the switch and renders either today's `SetsTable`, untouched, or the new `SetsWorkspace`. The workspace reads the three reads through a hook that keeps rows read so far. A pure module works out the outline, the counts, the matching and the selection, so tests reach every rule without a browser. `list-set-links` gains one field per row: the concept headers that point to the row's node through the class thread's initiation.

- Pros: Table is unchanged by construction: its file isn't edited. The tree's rules are testable in Node. AC6's three reads stay three. The fact lands in the read the design meant for it.
- Cons: one additive change to a read's answer, which the story didn't foresee. A new `src/lib` module needs the one `vite.config.js` line A12.15.c also changes, so whichever branch lands second resolves a one-line conflict.

### Option B — The Tree inside `SetsTable`, switching in place

`SetsTable` grows a view state and renders the tree beside its table code, sharing its `list-sets` and `list-set-links` reads.

- Pros: one read of the sets for both views. No new route element.
- Cons: AC1's "Table unchanged" can only be argued, not seen. Two views' state and focus rules tangle in one 389-line file. A12.15.c edits that file heavily now.

### Option C — The missing fact from a fourth read

Keep `list-set-links` as it is. When the tree holds another concept's superset, read `graph picture` once, or `graph list-concepts` with `placement`, and map each superset to its concept.

- Pros: no operation changes.
- Cons: it breaks AC6's "those reads alone". `picture` reads every concept-level join to get one pairing. `placement`'s steps name a concept's superset only when the concept has a chain, which leaves the mapping resting on another read's shape.

For the address, path segments (`/sets/tree/{k1}/{k2}`) were weighed against query parameters. Segments would change `tabOf`, `pageOf`, the route table's splat handling and the trail's parsing. Query parameters change none of them, and follow the Pictures tab's choice.

## Decision

We chose **Option A**. It keeps Table untouched, gives every tree rule a pure test, and closes the gap in the read the design names, without a fourth read.

### Decision 1 — One host renders the switch and either view

`ui/src/pages/explorer/SetsTab.jsx` becomes the `sets` route's element. It reads the view from the address (Decision 2) and draws the switch at the left of the tab's head: the label "Show the sets as" and the links "Tree" and "Table" (CH400), in the choice button's look, inside a group named by CH400's last form. The current link is pressed and carries `aria-current="page"`, as the Pictures tab's choice does. Under the switch it renders `<SetsTable />` for Table, the same import with no prop, or `<SetsWorkspace />` for Tree. `SetsTable.jsx` is not edited. Following a switch link adds a history entry and no trail step (B24).

### Decision 2 — The address: `view` and `select`

Two parameters on the Sets tab's path, `/explorer/concept/{key}/sets`:

- `view=table` names Table. Tree, the default, writes no `view`, and any other value reads as Tree.
- `select` names the selection as tokens joined by "." (as `route` joins its steps), in the order the reader selected them. A token is a set's tapestryKey, or `none` for the no-set row. The superset's selection writes no `select`.

| Address | Opens |
|---|---|
| `…/sets` | Tree, the superset selected |
| `…/sets?select={k1}` | Tree, one set |
| `…/sets?select={k1}.{k2}` | Tree, {k1} then {k2} |
| `…/sets?select=none` | Tree, the no-set row |
| `…/sets?view=table&select={k1}` | Table; `select` waits there for the way back |

`src/lib/explorerAddress.js` gains:
- `SETS_VIEWS` (`['tree', 'table']`);
- `setsViewOf(search)`;
- `setsSelectionOf(search)`, the raw tokens, or an empty list;
- `setsPath(key, { view, select }, search)`. It writes `view` and `select` in place and keeps every other parameter of `search` (`graph`, `route`, and Table's own).

Each switch link changes only `view`, so switching views keeps the selection (the story's open question 1) and Table's view parameters.

A change of selection pushes a history entry, so Back and Forward move between selections (AC2). Once the sets read is in, the selection the address names settles against it (Decision 5's `settleSelection`):
- a token naming no set of the tree drops, silently (open question 2);
- so does the superset's own key;
- a repeated token keeps its first place;
- `none` counts only alone.

When settling changed the selection, the address is rewritten once with replace. An empty result is the superset's selection. Before the sets read is in, nothing settles and nothing is rewritten.

### Decision 3 — Three reads, in parallel, each to its last page, through one hook that keeps what it has read

`ui/src/pages/explorer/useWorkspaceReads.js` runs three reads at once when the workspace mounts. Each is built on `readAll`, which hands over each page as it arrives:

- `list-sets` `{ concept, pov: 'everyone', limit: '200' }`, field `sets`;
- `list-elements` `{ concept, sets: 'true', pov: 'everyone', limit: '200' }`, field `elements`;
- `list-set-links` `{ concept, limit: '200' }`, field `sets`. It has no point-of-view input, being structure, so it is read without one.

For each read the hook returns `{ state: 'reading' | 'in' | 'failed', rows, failure, retry }`. `rows` holds the rows read so far and stays after a failure. A 401 or 403 goes to `onReadStatus`, as every Explorer read does.
- `retry` starts that read again from its first page. The elements read keeps its rows on screen until the new read's last page is in.
- Nothing else reads. Selecting, filtering, opening rows and scrolling work on what the three reads hold (AC6).

### Decision 4 — `list-set-links` names the concept a superset belongs to

Each row of `graph list-set-links` gains `supersetOf`: the concept headers that point to the row's node through the class thread's initiation, the relationship `list-sets` tests for `superset` (`T.INIT`, `src/operations/catalog/graph/list-sets.js:40`). Each is `{ tapestryKey, name }`, sorted by name from A to Z without case, then as written, then by tapestryKey. A node no header points to answers an empty list.

The operation reads it with one more statement per page, keyed by the page's keys, as `holdersOf` reads the holders (`list-set-links.js`, `holdersOf`): a `MATCH` from `ConceptHeader|ListHeader` through `T.INIT` to the page's nodes, returning each node's key with the header's tapestryKey and name. The answer's schema, summary and description add the field. It takes no point of view, like the rest of the read. Rows, order, count and cursor don't change, and neither does any other field.

### Decision 5 — The tree's rules live in one pure module

`src/lib/explorerSetsWorkspace.js` is a CJS module that touches no DOM. It requires `./explorerConcept` for `byName`'s order and `./explorerWords` for `fill`. It is imported by the browser through a new alias `@tapestry/explorerSetsWorkspace` in `ui/vite.config.js`, plus an entry in its `commonjsOptions.include`. It exports:

- **`indexSets(setRows, linkRows, conceptKey)`** → `{ superset, byKey, kids, others }`.
  - `superset` is the row with `superset: true`.
  - `kids` maps a key to its child keys, sorted by name with `byName`. A child is a row whose `inside` names that key.
  - `others` maps a key to `{ tapestryKey, name }` for each row that `linkRows` gives `kind: 'superset'`, that isn't this concept's superset, and whose `supersetOf` is non-empty. The value is `supersetOf[0]`.
  - With `linkRows` null (still reading, or failed), `others` is empty.
- **`outlineRows(index, open, filterText)`** → the rows the tree card draws, top to bottom.
  - Each row carries:
    - `place`: the tapestryKeys from the superset down to the row, joined by "/";
    - `key` and `level`;
    - `kind`: `superset`, `none` or `set`;
    - `hasKids` and `isOpen`;
    - `alsoInside`: the names of the set's other holders, A to Z, for CH403;
    - `loop`: true for CH404;
    - `other`: `{ tapestryKey, name }` for CH406 and "Open {other}".
  - The superset's row comes first, then the no-set row, then the sets below by depth-first walk, each place's children A to Z.
  - A child already on its own path is a `loop` row: no children and no triangle.
  - A set with several holders stands under each holder the walk reaches. Its `alsoInside` names every holder in its `inside` but the one it stands under, including holders outside this concept's thread, since CH403 names "its other parents".
  - Another concept's superset nests its own sets under it, like any set.
  - Without filter text, a row's children show when its `place` is in `open`.
  - With filter text, the rows are those whose name holds the text, ignoring case as the tables' filters do, and every row on their paths, shown open. `open` doesn't change. The superset's row and the no-set row always stand.
- **`outlineSize(index, cap)`** → the number of rows the outline would draw with every set open, counting the superset's row, the no-set row, loop rows and each repeated row. It stops at `cap`. The tree card shows its filter box when `outlineSize(index, 11) > 10`.
- **`tally(index, elementRows)`** → `{ total, direct, all, none, closureOf }`.
  - An element's closure is its direct sets (from `sets`) together with every set above them, found up `inside` through the keys `index` holds, cycle-safe.
  - `total(key)` counts the elements whose closure holds the key.
  - `direct(key)` counts the elements whose `sets` hold it.
  - `all` is the number of elements, each once.
  - `none` counts the elements with no direct set but the superset.
  - Closures are kept per distinct combination of direct sets, so word's 2,929 elements cost a few hundred walks.
- **`settleSelection(tokens, index)`** → `{ kind: 'superset' | 'none' | 'sets', keys }`, by Decision 2's rules.
- **`selectAlone(key)`**, **`toggleSet(selection, key)`** and **`matching(elementRows, selection, tally)`**.
  - Toggling the last set out gives the superset.
  - Toggling a set while the superset or the no-set row is selected gives that set alone.
  - `matching` keeps the elements whose closure holds every selected key; every element for the superset; and the `none` elements for the no-set row. It sorts them with `byName`.
- **`modKey(platform)`** → "⌘" when the platform names a Mac, iPhone or iPad, else "Ctrl", for CH401's {key}.
- **Word builders** for the forms the components show, so tests can hold them to the words file:
  - `alsoInsideLine(names)` gives CH403's three forms;
  - `countHint(row, tally, conceptName)` gives CH405's four forms;
  - `listTitle(selection, names, conceptName)` gives CH412's four forms;
  - `listLine(selection, n, conceptName)` gives CH413;
  - `emptyLine(selection, conceptName)` gives CH415.

### Decision 6 — The components, and where open rows live

All new, under `ui/src/pages/explorer/`:

- **`SetsWorkspace.jsx`** holds the reads (Decision 3) and turns the address into a selection (Decision 2). It lays out the two cards, holds the set of open places, and holds the narrow fold for CH411.
  - Open places start as the superset's place alone, so its own sets show and every deeper row is closed.
  - The component stays mounted while only `select` changes (the route element is the same), so open rows and filter text survive selecting and filtering (AC3).
  - They don't survive a switch of view or leaving the tab, and they aren't in the address. The story puts that out of scope.
- **`SetOutline.jsx`** is the tree card:
  - the head ("Sets" and CH401's first two sentences, never the drag sentence; under 1024 px, CH411 at its right end);
  - the filter box, X79's sets form, past 10 rows;
  - the outline, from `outlineRows`;
  - the states: X85 over five 44 px skeleton rows while the sets read is out; the failure panel X43 with X33 when it failed; the strip CH410 with X33 over the outline when `list-set-links` failed; and CH409 when no set stands below the superset.

  A row is, from the left:
  - the indent;
  - the triangle button, with CH408's names, or a 44 px empty space;
  - the set's toggle button, holding its name and caption, with `aria-pressed`. Its accessible name is the name, then CH405 once counted;
  - "Open {other}" under the name, for another concept's superset. It is a trail link to that concept's Sets tab, `link({ concept: other.tapestryKey, tab: 'sets' }, { table: 'sets', name: other.name })`;
  - the count, a 24 × 12 skeleton bar until the elements read is in, then X40[0] if it failed;
  - "∩" (CH407), `aria-pressed` while the set is in the selection, on every row but the superset's and the no-set row.

  CH404's description goes on a loop row through `aria-describedby`. The count's hint is the floating card of "Term button and hint", opened on pointing and on focus, and its words are also in the button's name.
- **`SetsList.jsx`** is the list card:
  - the title (CH412) and the line under it (CH413, counting the result);
  - the bar of selected sets (CH414) with two or more selected: `SetTag`s with the selection's ×, then "Clear";
  - the filter box, X79's elements form, when the result holds more than 10 rows. X80 when nothing matches;
  - the rows.

  Each row holds:
  - the name, a trail link to the word page seen from this concept, `link({ node, from: concept.key }, { table: 'sets', name })`;
  - a `SetTag` for each of the element's direct sets but the superset, A to Z, whose name selects that set alone (CH419);
  - "Preview" (X69), which calls `openPreview` as `ElementsTable` does and is pressed for `selectedPreviewKey`.

  The list's states:
  - X85 for the elements, over skeleton rows, while the first page is out, then CH416 from the second page on;
  - the failure panel X43 for the elements with X33 when the first page failed;
  - the strip CH417 with X33 over the rows read so far when a later page failed;
  - CH415 for an empty selection, with "Clear" after its several-sets form;
  - X107 and X108 for a concept with no elements.
- **`SetTag.jsx`** is the 28 px box with 44 px targets. Its name is a button. It has an optional × slot, which story d fills only in the bar, with CH414's accessible name. Story e fills it on the rows.

No component draws a change control, a drag handle or the drag sentence (AC5).

### Decision 7 — Counts wait for every element, and are worked out on the page

Every number comes from `tally` over the elements read, so a count always equals the rows its selection lists (decision 67).
- The superset's row shows `all`, the no-set row `none`, a set row `total(key)`.
- The hint and the accessible name carry `direct(key)` (decision 63).
- Until the elements read's last page is in, every count is a skeleton bar and no hint opens.
- If a page failed, every count reads "Not counted" (X40) until a retry brings every page.

The browser check holds each set's direct count against `list-sets`' own `elements` on the test graphs (AC3's last item).

### Decision 8 — Selecting

- A press on a set's button selects it alone.
- A press with the platform key held (`metaKey` or `ctrlKey`) toggles it, as "∩" does.
- The superset's and the no-set rows always select alone.
- A set selected shows pressed and tinted on every row it has in the tree.
- A set tag's name selects its set alone.
- The bar's × toggles its set out, and "Clear" selects the superset.

Every one of these is a push to the address through `setsPath`. The selection is never kept in component state apart from the address, so Back, Forward and a shared link reproduce it.

### Decision 9 — A long list draws only the rows in view

The list draws its rows plainly up to 200 rows of the result, after its filter. Past 200 it renders them through `react-virtuoso`'s `Virtuoso`:
- at 1024 px and over, with `customScrollParent` set to the list card's scroll box;
- under 1024 px, where the list card grows with the page, with `useWindowScroll`.

`increaseViewportBy={{ top: 480, bottom: 480 }}` keeps about ten rows drawn beyond each edge. So when Tab moves focus to the next row, that row already exists, the browser scrolls it into view, and Virtuoso draws further. Every row can then be reached by scrolling and by Tab (AC6, AC7). One `matchMedia('(max-width: 1023px)')` hook in the workspace drives both this switch and the narrow layout.

### Decision 10 — Words and styles

- **Words.** CH400–CH419 enter `WORDS` in `src/lib/explorerWords.js` as one block after `L30`, at the end of `WORDS`, each in the shape the words file gives it: an array where it has several forms. The block cites this ADR. A12.15.c's block sits after CH303, about 35 lines above, so the two don't touch. The workspace reuses X33, X40, X43, X69, X79, X80, X84, X85, X107, X108 and X183. It adds no other word.
- **Styles.** One block of rules goes in `ui/src/pages/explorer/explorer.css`, next to the Sets table's rules (after `.explorer .explorer-set-controls`, about line 3483), not at the file's end, where A12.15.c appends. It uses design tokens only.
  - The cards stand side by side: the tree card 360 px, the list card the rest, `--space-4` apart.
  - Each card scrolls in its own box. Its height is the window's height under the tabs, at least 480 px. The workspace measures its own top on mount and on resize and sets one custom property the rule reads.
  - Under 1024 px the cards stack: the outline at most 352 px and scrolling, the list growing with the page, and CH411 shown.
  - At 760 px nothing scrolls sideways: names and tag rows wrap, and a row's controls fall under its tags.
  - The selection tint is `var(--tone-brand-bg)` with `var(--line-1) solid var(--tone-brand-border)` above and below, and the tab order is the DOM order the guide gives.

### Departures from the story, ratified by David at this ADR's gate on 2026-12-20

1. **`list-set-links` gains a field.** The story says the workspace "only reads" and names `list-set-links` as the read that says which concept each set belongs to. It still only reads. But the read says that only once `supersetOf` exists, so this story adds it (Decision 4).
2. **`list-set-links` is read without `pov: 'everyone'`.** AC6 asks for each read with `pov: 'everyone'`. `list-set-links` has no point-of-view input, since it reports structure, so it is read without one.

### States the story leaves open, decided here

- **A failed first page of the elements** shows the list's failure panel (X43 for the elements, X33). CH417 is for a later page, as the guide words it.
- **A failed sets read** leaves the list card out until a retry works. The selection can't be settled without the sets, and the tree card's failure panel says what failed.
- **A filter that matches nothing** reads X80, as the tables' filters do, in both cards.
- **"Open {other}" and CH406** appear once `list-set-links` is in. Until then, or while it has failed, such a row draws as a plain set row. CH410 says why for a failure.

## Consequences

- **It enables** stories e to g on the same pieces. Story e fills `SetTag`'s × and adds the row controls, reading `setPlaces` over the same three reads plus a refresh. Story f makes outline rows drop targets. Story g adds the lock line over the list.
- **Table's links.** A link to the bare Sets path now opens Tree: the Overview's sets count, the tab link, and the trail's `sets` step. Back still returns to exactly the address before, Table included.
- **Open rows** reset when the reader switches views or leaves the tab.
- **A graph whose sets nest in stacked diamonds** repeats each shared subtree under every holder, so its fully open outline can grow fast. `outlineSize` stops at its cap, and nothing opens without a press. The browser check records word's fully open row count and its load time (open question 3).
- **Phase 3 re-aims, as Tester work.** Every page suite that mounts the bare Sets path and expects the table must open Table's address (`setsPath(key, { view: 'table' })`). Those suites are `tapestry-explorer-sets-change`, `-concept`, `-panels`, `-place-node`, `-marks`, `-new-concept`, `-outside` and `-trail`. The lib suites that build the Sets path (`-trail-lib`, `-graph-picker-lib`, `-new-concept-lib`) test `conceptPath` and the trail, which don't change.

  A12.15.c edits three of the page suites (sets-change, place-node, trail), so line conflicts there get resolved when staging is merged in after A12.15.c lands, as agreed.
- **Files and A12.15.c.**
  - New: `SetsTab.jsx`, `SetsWorkspace.jsx`, `SetOutline.jsx`, `SetsList.jsx`, `SetTag.jsx`, `useWorkspaceReads.js` and `src/lib/explorerSetsWorkspace.js`.
  - Changed, untouched by A12.15.c: `explorerRoutes.jsx`, `src/lib/explorerAddress.js` and `src/operations/catalog/graph/list-set-links.js`.
  - Changed, also edited on A12.15.c's branch, to be coordinated before Implementation touches them:
    - `src/lib/explorerWords.js`: a separate hunk, no conflict expected;
    - `explorer.css`: a separate hunk, no conflict expected;
    - `ui/vite.config.js`: the same `include` line, so a certain one-line conflict for whichever lands second;
    - `test/registry.js`: Phase 3 places its entries away from A12.15.c's, so no conflict expected.
  - Not touched: `SetsTable.jsx`, `ExplorerPage.jsx`, `explorerChange.js`.
- **Conditions from the session coordinating A12.15.c** (2026-12-20). It checked against that branch's pushed head, round 1's. Its later rounds aren't pushed yet, so these are a floor:
  - **Order.** A12.15.c lands first. If this story is ready to merge before it lands, the coordinating session hears so first.
  - **After merging staging in:** in `ui/vite.config.js` keep both entries, in the `include` list and in the alias block, where A12.15.c adds `@tapestry/explorerSafety` after `@tapestry/explorerChange`. Rebuild the UI with `vite build`. Count the braces in `explorer.css`, and compare its `:is(` count with both parents' counts. Neither CI nor the gate builds the UI.
  - **Re-aims after the merge:** don't stop at resolving conflicts. A case A12.15.c adds without a textual conflict would land on Tree, and a case that asserts an absence ("no × shows", "no delete control") passes vacuously on the wrong view. So grep every Sets-page address in `tapestry-explorer-sets-change`, `-place-node` and `-trail`, and in any new A12.15.c suite, and re-aim every bare Sets path. Then put the bare path back in one absence case and show that it fails.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- `ui/src/pages/explorer/explorerRoutes.jsx`: `{ path: 'sets', element: <SetsTab /> }`, plus the import. Update the route comment.
- `src/lib/explorerAddress.js`: `SETS_VIEWS`, `setsViewOf`, `setsSelectionOf` and `setsPath`, documented in the module's header list with this ADR's Decision 2.
- `src/lib/explorerSetsWorkspace.js`: Decision 5's exports, with a header in the house style naming this ADR.
- `ui/vite.config.js`: the const `explorerSetsWorkspaceCore`, its alias, and `/src\/lib\/explorerSetsWorkspace\.js/` in `commonjsOptions.include`.
- `src/operations/catalog/graph/list-set-links.js`:
  - the statement `supersetsOf(T)`, run once per page with `$keys`;
  - the field `supersetOf` on each row, with the order of Decision 4;
  - the row schema's property and `required`, and one sentence in `description` saying what it holds and that it takes no point of view.
- `src/lib/explorerWords.js`: the CH400–CH419 block (Decision 10).
- `ui/src/pages/explorer/`:
  - `SetsTab.jsx`, `SetsWorkspace.jsx`, `SetOutline.jsx`, `SetsList.jsx`, `SetTag.jsx` and `useWorkspaceReads.js`, as Decisions 1, 3, 6, 8 and 9 describe;
  - the shared pieces they reuse: `Card`, `FailurePanel`, `Skeleton`/`Bars`, `useTrailLinks`, `usePanels`, `byName` and `fill`.
- `ui/src/pages/explorer/explorer.css`: Decision 10's block.
- Build the UI with `vite build` and check the result with `vite preview`. `vite dev` can't serve `src/lib`.
- Test-file changes belong to Phase 3: the new suites, their registration in `test/registry.js`, a Virtuoso stub for `jsxRender`, and the re-aims listed under Consequences. Phase 4 doesn't touch `test/`.

## Out of scope

- Every change control, the dry-run confirm, toasts and refusals, CH451, CH452 and the lock hints (story e). Drag and drop (story f). The firmware lock line (story g).
- Open rows and filter text in the address. Arrow-key roving in the outline (decision 62 keeps a tab-order list).
- The List panel's stepping through the workspace's rows, which tables open with `openListFromTable`. The guide doesn't give it to the workspace.
- Points of view other than `everyone`.
- Any change to `SetsTable`, `setPlaces` or the Table view.
