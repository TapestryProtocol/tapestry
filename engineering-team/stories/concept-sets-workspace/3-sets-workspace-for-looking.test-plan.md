# Test Plan: Story 3 — The sets workspace for looking: the tree, the selection and the list

**Story:** `engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md`
**ADR:** `engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md`
**Date:** 2026-12-20

Every suite here is stack-free. The pure rules are tested by requiring `src/lib/explorerSetsWorkspace.js` and `src/lib/explorerAddress.js`. The page is mounted in Node through `test/helpers/jsxRender.js`, as the Explorer's page suites mount it: `explorerRoutes.jsx` at an address, over a fake `fetch`, with `react-virtuoso` stubbed. `graph list-set-links` runs the real catalog over `test/helpers/cypherGraphFake.js`, as its suite does today. Every expected string is read at run time from `product-team/guides/tapestry-explorer-design-words.md`, never typed into a test.

## Coverage map

Three suites are new or extended, and three page suites are re-aimed:
- `test/tapestry-explorer-sets-workspace-lib.test.js` (new): WA, WL, WW and WM. It covers the pure rules, the address, the words and the wiring.
- `test/tapestry-explorer-sets-workspace.test.js` (new): WP, the page in Node.
- `test/operations/graph/list-set-links.test.js` (extended): LK3 updated, LK14 new.
- Re-aimed (RA): `tapestry-explorer-concept`, `-panels` and `-sets-change`.

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1 Tree opens, Table unchanged | WP1; WA1, WA3; WM2; RA1–RA3 (today's Table cases run on the Table address and still pass) | page, lib, re-aimed suites | page / unit |
| AC2 A link reopens the same view | WP2; WA2, WA3; WL9 | page, lib | page / unit |
| AC3 The tree agrees with the graph | WP3; WL1–WL8; LK14 | page, lib, list-set-links | page / unit / operation |
| AC4 Selecting lists exactly the matching | WP4; WL10, WL11 | page, lib | page / unit |
| AC5 Each element with its sets, nothing to change | WP5; WL13 | page, lib | page / unit |
| AC6 Bulk reads only; word loads in full | WP6, WP8; WL14 | page, lib | page / unit |
| AC7 Keyboard, narrow, Light and Dark, approved words | WP7; WW1; WM3 | page, lib | page / unit / source |
| ADR Decision 4 (`supersetOf`) | LK3, LK14 | list-set-links | operation |

### `test/tapestry-explorer-sets-workspace-lib.test.js`

**The address** (`src/lib/explorerAddress.js`, ADR Decision 2):
- **WA1** `SETS_VIEWS` is `['tree', 'table']`. `setsViewOf` reads `view=table` as table, and no `view`, an empty one or any other value as tree.
- **WA2** `setsSelectionOf` gives the `select` tokens split on ".", in order: `{k1}.{k2}` gives `[k1, k2]`, `none` gives `['none']`, and no `select` or an empty one gives `[]`.
- **WA3** `setsPath(key, { view, select }, search)`:
  - Tree with the superset gives exactly `/explorer/concept/{key}/sets`.
  - `select` joins its keys with "." in the order given, and `['none']` writes `select=none`.
  - `view: 'table'` writes `view=table`, and Tree writes no `view`.
  - It keeps every other parameter of `search` (`graph`, `route`, `filter`, `sort`, `dir`, `page`) and their order. It replaces only `view` and `select`, and removes `select` for the superset's selection.

**The tree's rules** (`src/lib/explorerSetsWorkspace.js`, ADR Decision 5). The fixture is a hand-built concept "pets":
- Pets is the superset, holding Indoor, Outdoor, "shared" (written lowercase, so the order's case rule shows) and Wild.
- Indoor holds Cats and Dogs; Cats holds Kittens; Outdoor holds Dogs too, so Dogs has two parents.
- "shared" also sits inside Garden, a set of another concept, not in the walk.
- Kittens holds Cats, a loop back to its parent.
- Wild is the superset of the concept "wildlife", and holds Foxes.

Its eleven elements cover direct-in-superset, no set, one set, two sets and nested membership. Fully open, the outline has 12 rows; the expected counts and matches were checked by a brute-force count before they went into the suite.

- **WL1** `indexSets`:
  - `superset` is the row with `superset: true`.
  - `kids` gives each set's children A to Z by name, as `explorerConcept.byName` orders them (case-insensitive, then as written, then by key; a null name last).
  - `others` holds Wild only, mapped to `{ tapestryKey, name }` of wildlife's header from its `supersetOf[0]`, because its links row has `kind: 'superset'`.
  - With `linkRows` null, `others` is empty.
- **WL2** `outlineRows` with only the superset's place open draws, in order:
  1. the superset's row (`kind: 'superset'`, level 0);
  2. the no-set row (`kind: 'none'`, level 0);
  3. Indoor, Outdoor, "shared" and Wild at level 1, A to Z, each `isOpen` false, with `hasKids` true where it has children and false where it has none.

  Each `place` is the keys from the superset joined by "/".
- **WL3** With every place on the way open:
  - Dogs stands under Indoor and under Outdoor. Under Indoor its `alsoInside` names Outdoor, and under Outdoor it names Indoor.
  - "shared"'s `alsoInside` names Garden, a holder outside the walk; Cats under Indoor names Kittens.
  - Cats under Kittens is a `loop` row: `hasKids` false, and no row under it. No other row is a loop.
- **WL4** Wild carries `other` = wildlife's `{ tapestryKey, name }`. Opened, it holds Foxes at the next level.
- **WL5** Filter text "dog", any case, draws the superset's row, the no-set row, and every path to Dogs: Indoor then Dogs, and Outdoor then Dogs, those ancestors shown open. It draws no other set row. `open` is the same object, unchanged, before and after. Text matching nothing draws only the first two rows.
- **WL6** `outlineSize(index, cap)` counts every row with every set open, repeats and loop rows included: 12 on the fixture. It returns `cap` when the count reaches it. A superset with 8 sets (10 rows) and one with 9 (11 rows) lie on either side of the filter box's rule.
- **WL7** `tally`:
  - `all` counts each element once.
  - `none` counts the elements with no direct set but the superset, one with an empty `sets` included.
  - `direct(Dogs)` counts the elements whose `sets` hold Dogs.
  - `total(Indoor)` counts each element in Indoor, Cats, Kittens or Dogs once, even an element directly in both Cats and Dogs.
  - The loop doesn't make it run forever, and doesn't count anything twice: Cats and Kittens each total the same three elements.
  - Garden, outside the index, takes no count.
- **WL8** On the fixture, every set's `direct` equals the fixture's `list-sets` `elements` for that set. The fixture is built so they must agree.
- **WL9** `settleSelection`:
  - `[]` gives the superset.
  - `[Dogs, Cats]` gives sets `[Dogs, Cats]`.
  - An unknown key drops, and so does the superset's own key.
  - `[Dogs, Dogs, Cats]` gives `[Dogs, Cats]`.
  - `['none']` gives the no-set row.
  - `['none', Dogs]` gives `[Dogs]`.
  - Only unknown keys give the superset.
- **WL10** `selectAlone(k)` gives `[k]`.
  - `toggleSet` adds at the end and takes out in place.
  - Taking the last set out gives the superset.
  - Toggling while the superset or the no-set row is selected gives the set alone.
- **WL11** `matching`:
  - One set lists the elements in it or in a set below it.
  - Two sets list the elements every selected set holds, directly or through a set below.
  - The superset lists every element, and the no-set row lists `none`'s elements.
  - Each result is in `byName`'s order and holds no element twice.
- **WL12** `modKey` gives "⌘" for a platform naming a Mac, iPhone or iPad, and "Ctrl" for Windows, Linux, an empty string or undefined.
- **WL13** The word builders equal the words file's forms, filled:
  - `alsoInsideLine`: one, two and more parents, for CH403;
  - `countHint`: sets below, no sets below, the superset and the no-set row, for CH405;
  - `listTitle`: the superset, one set, several sets joined by " ∩ " in selection order, and the no-set row, for CH412;
  - `listLine`: the count line by selection, for CH413;
  - `emptyLine`: one set, several sets and the no-set row, for CH415.
- **WL14** At word's size (a generated concept of 269 sets nested four deep, with some two-parent sets, and 2,929 elements), `tally` and `matching` give the right totals, against a count by brute force in the test, for the superset, two deep sets and a two-set selection. No time bound: the browser check times the real load.

**Words and wiring:**
- **WW1** `WORDS` holds CH400–CH419, each equal to the words file's row: the quoted strings in order, as an array where the row has several.
- **WM1** `src/lib/explorerSetsWorkspace.js` is pure CJS that touches no DOM: no `window`, `document` or `navigator`. It exports every function of ADR Decision 5, and its header names ADR concept-sets-workspace/0003.
- **WM2** `explorerRoutes.jsx` gives `sets` the element `SetsTab`. `SetsTab.jsx` imports `SetsTable` and renders it for Table with no prop.
- **WM3** `ui/vite.config.js` aliases `@tapestry/explorerSetsWorkspace` to the module and lists it in `commonjsOptions.include`.

### `test/tapestry-explorer-sets-workspace.test.js` (the page in Node)

The fake `fetch` answers `list-concepts` (the concept page), `list-sets`, `list-elements` and `list-set-links`, with pages and cursors it controls. It records every call, and any other address fails the case.

Its fake graph is its own, and so is its oracle: no expectation comes from `src/lib/explorerSetsWorkspace.js`. pets is the WL shape with two changes:
- Birds is a set with nothing in it.
- Kittens holds Indoor, so the loop goes back to a grandparent, where the lib suite's loop goes back to a parent. Between them, the two suites cover both loop shapes.

It has twelve elements. Beside pets stand wildlife, lonely (no set below its superset), bare (no element), ten and eleven (10 and 11 rows fully open, and 10 and 11 elements), crowd (230 elements) and word (the WL14 size). `react-virtuoso`'s `Virtuoso` is stubbed to record its props (`data`, `totalCount`, `customScrollParent`, `useWindowScroll`, `increaseViewportBy`) and to render each item through `itemContent`. `window.matchMedia` is stubbed for wide or narrow.

- **WP1 (AC1)** On the bare Sets path:
  - The switch shows "Show the sets as" and the links "Tree" and "Table" (CH400), in a group named by CH400's fourth form, filled with the concept's name. "Tree" carries `aria-current="page"` and "Table" none.
  - The workspace shows: the tree card's title "Sets" and the list's title CH412.
  - "Table" is a link to `setsPath(key, { view: 'table', select }, search)`. Pressing it pushes, not replaces, and shows today's Sets table: its caption CP4, its column headings, and "New set" (CH10) for the owner. "Table" is then current.
  - Pressing "Tree" pushes and shows the workspace again.
  - A selection made before the switch is still in the address after Table and back.
- **WP2 (AC2)**
  - `?select={Dogs}` opens with Dogs pressed on both its rows and CH412 naming Dogs.
  - `?select={Cats}.{Dogs}` names "Cats ∩ Dogs" in that order, and the bar's tags are in that order.
  - `?select=none` opens the no-set row's list.
  - `?select={unknown}.{Dogs}` shows Dogs alone, and once the sets read is in, the address is rewritten once with replace to `select={Dogs}`.
  - `?select={unknown}` shows the superset, with the address rewritten without `select`.
  - Pressing Cats, then ⌘-clicking Dogs, makes two pushes. Back shows Cats alone, Forward shows both, and neither sends a read.
- **WP3 (AC3)**
  - **The tree as it opens:** the superset's row first, caption X183[1] ("superset"), with `all`. Then the no-set row (CH402) with `none`. Then the level-1 sets A to Z, deeper rows closed, each triangle named CH408's first form.
  - **Opening a row:** pressing Indoor's triangle renames it to CH408's second form and shows Cats and Dogs.
  - **The special rows:**
    - Dogs, under Indoor and under Outdoor, shows CH403's one-parent form naming the other.
    - The loop row shows CH404's caption, has no triangle, and carries CH404's sentence through `aria-describedby`.
    - Wild shows CH406's caption, and "Open wildlife" links to `setsPath(wildlife)` with a route step. Opened, it shows Foxes.
  - **Counts:**
    - Each set's count is `total`.
    - The set button's accessible name ends with CH405's form, `direct` filled.
    - The hint opens on focus with the same sentence.
    - Each count agrees with the fake `list-sets`' `elements` and with the fake list-elements' rows.
  - **Open rows survive:** opened rows stay open after selecting a set and after typing in the filter, then clearing it.
  - **The filter box** (X79[3]) is absent with 10 rows when fully open, and present with 11. It keeps parents in view, and reads X80 for no match.
  - **No sets:** a concept with no set below its superset shows CH409 under the two first rows.
- **WP4 (AC4)**
  - A plain press on a set selects it alone. A press with `metaKey` toggles it into the selection, and so does one with `ctrlKey`.
  - "∩" (CH407, its name filled) is `aria-pressed` while its set is selected, and toggles it.
  - The superset's row and the no-set row have no "∩", and a press with a modifier on them selects them alone.
  - Taking the last set out by "∩" selects the superset.
  - Dogs selected is pressed and tinted (its selected class) on both its rows.
  - The list holds exactly the expected elements, by key:
    - Indoor alone: Indoor's, Cats', Kittens' and Dogs' elements;
    - Cats with Dogs: only the elements both hold;
    - the superset: every element;
    - the no-set row: `none`'s elements.
  - With two sets or more: the bar reads "Selected", then one tag per set in selection order, each × named CH414's second form, then "Clear" named CH414's fourth form. Each × takes its set out, and "Clear" selects the superset.
- **WP5 (AC5)**
  - **Head:** the title CH412 and the line CH413, its count the result's size.
  - **Filter:** the box X79[2] is absent with 10 rows and present with 11, and filters by name. X80 reads for no match.
  - **Rows**, A to Z. Each row holds:
    - the name, a link to `nodePath(element, concept)` with the route's `sets` step;
    - its direct sets but the superset as tags, A to Z. Each tag name is a button named CH419's form, and pressing it selects that set alone;
    - "Preview" (X69), which opens the preview panel for the element, and is pressed for the previewed element.
  - **Empty states:** an empty selection shows CH415's title and the form for one set, for several (with "Clear"), or for the no-set row. A concept with no elements shows X107 and X108.
  - **No change control:**
    - no button named CH418's form, CH420 or CH421;
    - no "New set" (CH10);
    - no `draggable` element;
    - CH401's drag sentence absent: the tree caption is exactly CH401's second form, {key} filled with `modKey`'s "⌘" or "Ctrl".
- **WP6 (AC6)**
  - **The three reads:** `list-sets` (`pov=everyone`), `list-elements` (`sets=true`, `pov=everyone`) and `list-set-links` (no `pov`), each `limit=200`, each followed to its last cursor, each started once.
  - **No other read:** no request carries a set's or an element's key as `concept`, `set` or `node`. Opening rows, selecting, filtering, pressing a tag and scrolling the stub send none.
  - **While reading:** X85 for the sets, over five skeleton rows, while the sets read is out. The list's X85 for the elements while its first page is out, then CH416 with {m} after the first page. Each count is a skeleton bar until the last elements page is in.
  - **A later elements page fails:**
    - Every count reads X40[0], and the list keeps its rows read so far under CH417 with {m} and X33.
    - X33 reads the elements again from the first page.
    - The rows stay until the new last page.
  - **The first elements page fails:** the list shows X43 for the elements with X33.
  - **The sets read fails:** the tree card shows X43 for the sets with X33, and no list card. X33 reads the sets alone.
  - **`list-set-links` fails:**
    - CH410 with X33 stands over the tree, and Wild draws as a plain set row with no CH406 or "Open" link.
    - X33 reads the links alone, after which Wild carries CH406.
  - A 403 on any read goes to the gate.
- **WP7 (AC7)**
  - **Tab order:** the DOM order of focusable elements in each card matches the guide's:
    1. the switch's links;
    2. the tree's filter box;
    3. per row: the triangle, the set button, "Open {other}" where it shows, then "∩";
    4. the list's bar tags and "Clear";
    5. the list's filter box;
    6. per row: the name, the tag buttons, then "Preview".

    No row element is focusable itself (no `tabIndex` on a row).
  - **No shortcuts:** no `onKeyDown` handler in the new files acts on a single printable key.
  - **Narrow:** with `matchMedia('(max-width: 1023px)')` true:
    - The tree card's head holds "Hide the sets" (CH411[0]). Pressing it leaves the tree card's head alone, and "Show the sets" (CH411[1]) brings the card back.
    - The virtualized list uses `useWindowScroll`.
  - **Wide:** CH411 is absent, and the list's Virtuoso has `customScrollParent`.
  - **Words:** every text node the workspace draws is a WORDS string, filled, or data from the fake (a name or a count).
  - **CSS:** the stylesheet's workspace rules give 44 px minimum heights to the row, the triangle, the set button, "∩" and the tag targets. They give a `max-height` of 352 px to the outline under `@media (max-width: 1023px)`. They use no literal colour, only `var(--…)` tokens, so Light and Dark take the same rules.
- **Choices the ADR left open, as the suite pins them.** The Implementer may change only what is marked free:
  - A set button's accessible name starts with the set's name and ends with CH405's form, `**` taken out. The separator is free.
  - A count of one reads W6 ("1 element"), and thousands take a comma, as the Explorer's counts read. WL13 pins the same rule for `listLine`.
  - "Preview" is named AN1 with the element's name.
  - Each bar tag is a name button (CH419) and then a × (CH414). The guide's tab order lists "its tags (name, then ×)", and a bar tag "takes the same box".
  - CH413's count and sentence stand in one element, count first. The joiner is free.
  - Virtuoso may take `data` or `totalCount`. `increaseViewportBy` may be `480` or `{ top: 480, bottom: 480 }`.
  - CH404's sentence may be referenced from the loop row's button or from the row.
  - A ⌘-press on the superset's or the no-set row selects it alone. "∩" while the superset is selected selects that set alone.
  - Titles are real headings.
- **WP8 (AC6, word's size)** On the WL14-sized fixture, with pages of 200:
  - The fake answers 15 element pages, 2 sets pages and 2 links pages, and the page sends exactly those 19 reads.
  - Selecting the superset hands Virtuoso all 2,929 rows (`data.length`), with `increaseViewportBy` 480 at top and bottom.
  - A selection of 200 rows or fewer renders plainly, with no Virtuoso.
  - Pressing deep sets and filtering sends no read.

### `test/operations/graph/list-set-links.test.js`

- **LK3 (updated)** A row is `{ tapestryKey, kind, core, deleteRefused, links, supersetOf }`. Each `supersetOf` entry is `{ tapestryKey, name }`.
- **LK14 (new)**
  - Wolves, the wolf concept's superset, which the mammal concept's thread reaches, reads `supersetOf` = `[{ tapestryKey, name }]` of the wolf header.
  - Mammals, mammal's own superset, names the mammal header.
  - Indoor pets, a set, reads `[]`, and so does Card set A, a card set.
  - In a copy of the seed where a second header also points to Wolves through the class thread's initiation, `supersetOf` lists both, A to Z by name.
  - The field changes no row, order, total or cursor: the rows' keys, without it, are LK2's.
  - The declared result describes the field, so LK11's validation holds it.

### Re-aims (RA)

The bare Sets path now opens Tree. These page cases mounted it to test the table, so they mount Table's address, `setsPath(key, { view: 'table' })`, and change nothing else:

- **RA1** `tapestry-explorer-concept`: the CG13 and CG14 cases at the Sets address (`custom-nip`, `dog`, `nested`, `physics`, the held and R500 answers, and CG14's `sets` const). CG14's page-2 write keeps checking the pathname and `page`, with `view=table` beside them.
- **RA2** `tapestry-explorer-panels`: LP-U2's `openApp` address.
- **RA3** `tapestry-explorer-sets-change`: the `SETS` const.

These stay as they are, because the path they test doesn't change:
- CG2's tab presses and CG7, which check the Sets tab link's `href` and the route;
- CG4's no-superset redirect and `tapestry-explorer-outside`'s, where no Sets tab mounts;
- `-place-node`, `-marks`, `-trail` and `-new-concept`, which name `sets` only as a read or a fixture.

After this story merges staging in, once A12.15.c lands, the re-aim is done again in full, per ADR 0003's Consequences:
- grep every Sets page address in `-sets-change`, `-place-node`, `-trail` and any new A12.15.c suite;
- re-aim every bare Sets path;
- put the bare path back in one absence case and show that it fails.

### Amendment in Phase 4 (2026-12-20, approved by David)

Implementation found two gaps in this plan. Both are test changes, so they were made as a Phase 3 amendment, in a `test:` commit of their own:

- **jsxRender's Virtuoso stand-in.** ADR 0003's Implementation notes list "a Virtuoso stub for `jsxRender`" as Phase 3 work. This plan put the stub in the page suite alone. The Explorer's routes reach `react-virtuoso` through the list card, so every suite that mounts them loads it. In this worktree the 40 such suites failed to load (`Cannot find module 'react-virtuoso'`), and CI's test job doesn't install `ui/` either. With the module present they still failed (`document.createElement is not a function`), because the real module reads `document` as it loads. `test/helpers/jsxRender.js` now answers `react-virtuoso` with a stand-in that draws every item through `itemContent`, keyed by `computeItemKey`. A test that names its own stub, as the page suite does, still gets its own.
- **RA1, finished.** Three more concept cases mounted the bare Sets path to test the table:
  - CG2's loop over each tab's address;
  - CG11's 401 from the sets read;
  - CG16's control-padding check.

  They now mount Table's address. CG2's and CG11's tab presses still land on Tree, through the Sets tab's bare link. So the suite's fake server answers `list-set-links`, and CG11 counts `list-elements` twice, since Tree reads it again with the Elements table's query. CG11 also pins `list-set-links`' query, `{ concept, limit: '200' }`. With the bare path, CG2 failed on the unserved `list-set-links`, CG11 on the second `list-elements`, and CG16 found 0 rows. Those failures are the absence check for this re-aim.

After the amendment, the implementation passes all 96 suites that read the files this story touches. The list is in "Verification" below.

### Review round 1's asks (2026-12-21, David chose "Fix findings first")

Review round 1 (`engineering-team/reviews/concept-sets-workspace/3-sets-workspace-for-looking.md`) found five blocking and twelve non-blocking findings. David asked for the blocking five and non-blocking 1 to 8 to be fixed. Each fix gets a failing case first, in a `test:` commit of its own:

| Finding | Case | What it pins |
|---|---|---|
| B1: the list's filter outlives its box; X80 has no "Clear the filter" | WP9 | the filter clears when the selection changes and filters only while its box shows; X80 with B34 in the list card and the tree card |
| B2: the fold outlasts a wider window | WP10 | folded under 1024 px, then widened: the outline shows and CH411 is gone; narrowed again, unfolded |
| B3: Decision 10's layout | WP11 | the tree card 360 px and the list card the rest, `--space-4` apart; the workspace sets its measured top as one custom property, read by a rule with 480 px; each card's scroll box holds only the outline or the rows |
| B4: the guide's cards, rows and tags | WP11 | card padding; an element's row at least 48 px, a table cell's padding, a hairline above; a 28 px tag with a hairline edge, `--radius-sm` and a hairline before the ×; "∩"'s column kept as a 44 px empty space on the superset's and the no-set rows; "Open {other}" in a column with the set button, under it |
| B5: the count's hint | WP10 | the guide's hint (320 px, `--space-4`, stacking 60, `body-small`); it stays open while the pointer moves onto it, and Esc closes it, focused or not |
| Non-blocking 1: triangles while filtering | WP3 | no triangle while the tree's filter holds text |
| Non-blocking 2: a loop row's words | WP3, WL15 | a loop row's CH405 is the form for a set with sets below |
| Non-blocking 3: Table's name cell | WP11 | no rule gives `.explorer-set-name` a wrap; the outline's name has a class of its own that wraps |
| Non-blocking 4: captions not announced | WP3 | each caption (X183, CH403, CH404, CH406) is in the set button's `aria-describedby` |
| Non-blocking 5: `?select=none` with no elements | WL15 | `emptyLine(none, …, 0)` reads X107 and X108 |
| Non-blocking 6: counts during a retry | WP6 | every count reads X40 while "Try again" reads again |
| Non-blocking 7: "**" in a name | WL15, WP9 | `countHintParts`, `listLineParts` and `emptyLineParts` keep a name's "**"; on the page, a set named "In**door" and a concept named "st**ar" |
| Non-blocking 8: the superset's name | LK14 | a header with a tapestryValue is named by it, as `list-sets` names a holder |

The page suite's harness gains three pieces: `p.setNarrow` moves the window across 1024 px and fires the `change` listeners; a ref node records the custom properties set on it; and `pointerMove` and `keyDown` fire mouseenter, mouseleave and keydown as a browser does. B34 joins the words the suite reads, and its form "Clear the filter" joins the strings WP7 accepts.

At the `test:` commit, the lib suite fails WL15 alone (at the missing `countHintParts`), the page suite fails WP3, WP6, WP9, WP10 and WP11, each at the finding it pins, and `list-set-links` fails LK14 alone, at the tapestryValue. Every other case passes.

### Review round 2's asks (2026-12-21, David chose "Fix findings first")

Review round 2 (the same file, section "Round 2 (2026-12-21)") found two new blocking and six non-blocking findings. David asked for all eight to be fixed. Each gets a case first, in a `test:` commit of its own:

| Finding | Case | What it pins |
|---|---|---|
| Blocking 1: the count's hint is clipped by the tree's scroll box | WP12 | the hint's rule gives `position: fixed`; it is placed in the window's frame from the box of the column that holds its set's button and "Open {other}", under it, or over it where the window has no room under it |
| Blocking 2: "Clear the filter" drops focus | WP12 | in each card, "Clear the filter" moves focus to that card's filter box |
| Non-blocking 1: the row's padding mixes the guide's pairs | WP11 | the row's padding is exactly one pair; beside a control, the name takes `--space-2` at its sides |
| Non-blocking 2: the row keeps the hint open | WP12 | the hint closes when the pointer leaves the button for the count or the triangle; it stays open across "Open {other}" and over the hint |
| Non-blocking 3: focus rings cut at a scroll box's edge | WP12 | each scroll box pads its top and has `scroll-padding` |
| Non-blocking 4: `--sets-top` measured after the first paint | none | Node can't see paint order: the harness's `useLayoutEffect` is its `useEffect`. Checked by reading the diff |
| Non-blocking 5: the page scrolls 8 px | WP12 | the card's height subtracts the page body's foot padding, read from `.explorer .explorer-body`'s rule |
| Non-blocking 6: loose checks | WP9, WP11, WP12 | WP9: under one selection, a retry that brings back 8 rows takes the box and its filter away (no X80 alone); WP11: the heads padded exactly `--space-4` at each side; WP12: the list's filter box stands in its head, not its scroll box |

The suite gains one helper, `sidePadding`, which reads an element's left and right padding from the rules for its classes.

At the `test:` commit, the page suite fails WP11 (the row's padding) and WP12, each at the finding it pins. WP9's new retry case passes already: it pins a guard that round 1's fixes put in, which no case could reach apart from the clearing. The lib suite and `list-set-links` are unchanged.

### Review round 3's asks (2026-12-21, David chose "Fix findings first")

Review round 3 (the same file, section "Round 3 (2026-12-21)") found one blocking and six non-blocking findings. David asked for all of them to be fixed; non-blocking 6's three departures from the guide's words go on Loom's deviations. Each fix gets a case first, in a `test:` commit of its own:

| Finding | Case | What it pins |
|---|---|---|
| Blocking 1: a hint that opens before the counts are in is never placed | WP13 | the elements read held, the pointer on Indoor's button: no hint; the read let go: the hint placed under Indoor's column. The same with focus on Wild's button near the window's foot: the hint placed over the column |
| Non-blocking 1: a placed hint left behind when its row moves without a scroll | WP13 | Indoor's row 20 px lower, then a press of Indoor: the hint follows |
| Non-blocking 2: scroll through React state; the hint over the top bar | WP13 | a scroll places the hint on the scroll itself, before any render; a scroll that takes the row above the window's top closes it |
| Non-blocking 3: a resize skips the check | WP13 | a resize places the hint, and closes it when the row has gone under the window's foot |
| Non-blocking 4: WP12 can't tell which element the hint is placed from | WP13 | each set's column has a box of its own, apart from its button's and the hint's: Indoor's hint stands under Indoor's column, Wild's under Wild's, and a window 400 px wide moves a 320 px hint to 80 px |
| Non-blocking 5: two loose CSS checks | WP12 | the scroll box's top padding and `scroll-padding` each come to at least the ring, twice `--line-2`, in px from the token files; the card's height subtracts the measured top and the page body's foot padding |
| Non-blocking 6: the wording "from its set's button" | none | the CSS comment and this plan's WP12 row say "from the column that holds its set's button and "Open {other}"". Checked by reading |

The page suite's harness gains four pieces:
- `p.boxFor(element)` gives a ref node its own box, and its `offsetHeight` and `offsetWidth`.
- An element that was gone for a commit and mounts again gets a fresh node, as a browser gives it.
- The fake document and window keep their scroll and resize listeners, which `removeEventListener` takes away, and `fire(p, where, type)` calls them.
- `placedAt(p, element)` reads where an element stands, from its style prop or from what was written straight onto its node.

At the `test:` commit, the page suite fails WP13 alone, at blocking 1 and non-blocking 1 to 3. Its placement checks for non-blocking 4 pass already: the code places the hint from its row's column, and WP13 now shows that it does. WP12's tighter checks pass already too. The lib suite and `list-set-links` are unchanged.

### Review round 4's asks (2026-12-21, David chose "Fix findings first")

Review round 4 (the same file, section "Round 4 (2026-12-21)") passed, with six non-blocking findings. David asked for all six to be fixed. Each code fix gets a case first, in a `test:` commit of its own:

| Finding | Case | What it pins |
|---|---|---|
| Non-blocking 1: the hint closes once its row's middle is hidden, past the guide's words | none | a deviation: listed below, for Loom |
| Non-blocking 2: Node couldn't reach the box check or the top-bar check | WP14 | the harness's `elementFromPoint` and `closest`: a scroll that takes the row past the box's foot, still in the window, closes its hint; so does one that puts the row's middle under a top bar, inside the window and the box |
| Non-blocking 3: placing after a render doesn't ask whether the row still shows | WP14, then WP15 (round 5) | WP14: while the hint is open, its row's scroll box is watched for a change of size; a change that leaves the row inside keeps the hint, and one that ends the box over the row closes it. That answers only the box shrinking after the hint is drawn: review round 5 found the rest of the finding open, and WP15 pins it |
| Non-blocking 4: a style prop could come back beside the direct writes | WP14 | the hint carries no `top` or `left` in a style prop |
| Non-blocking 5: listener cleanup not pinned | WP14 | once the hint closes, the page has the scroll and resize listeners it had before the hint opened, and no watcher on the box |
| Non-blocking 6: wording | none | WP12's title and message say "the column that holds its set's button and "Open {other}""; the suite's header lists WP12, WP13, WP14 in order; the harness comment says a place that lost its ref for a commit gets a fresh node too. Checked by reading |

The timing before the paint stays checked by reading: the harness runs a layout effect as an effect.

The page suite's harness gains four pieces:
- a ResizeObserver that keeps its callback and targets, and `boxResized(p, target)`, which calls the live ones watching it. None is called on `observe`, so no other component's watcher moves;
- a ref node contains itself;
- `closest(selector)` gives what `p.closestFor(element, selector)` gives;
- `liveNodeOf(p, pick)` finds a live element's node, for a case's own `document.elementFromPoint`.

At the `test:` commit, the page suite fails WP14 alone, at non-blocking 3. Its other checks pass already: they pin what round 3's fix does. The lib suite and `list-set-links` are unchanged.

#### Deviations to record on Loom (A12.16.d)

From round 1 (non-blocking 10, and blocking 1's choice) and rounds 3 to 6:
- **The lib, beyond ADR Decision 5:**
  - `listLine(selection, names, conceptName, n)` returns `{ count, sentence }`, where Decision 5 has `listLine(selection, n, conceptName)`;
  - `emptyLine(selection, names, conceptName, total)` returns `{ title, sentence }`, where Decision 5 has `emptyLine(selection, conceptName)`;
  - `countHintParts`, `listLineParts` and `emptyLineParts` give the same words as parts, `[{ text, bold }]`. The components draw these in place of the string builders Decision 5 names, which stay for the tests;
  - `tally` also returns `isNone`;
  - `indexSets` skips a superset whose `supersetOf` names this concept;
  - every outline row also carries `name`, and set rows carry `setsBelow`.
- **The list's filter**, both ways round 1 offered: it clears when the selection changes, and it filters only while its box shows.
- **The count's hint, against the guide's words** (workspace section: the hint "opens under the tag" and "stays open while the pointer is over the tag or the hint"):
  - on a row with "Open {other}", it opens under that link, placed from the column that holds the button and the link;
  - it stays open over "Open {other}", which stands between the button and the hint;
  - it opens over the column when the window has no room under it, which follows from "A hint must open clear of any box that clips";
  - it doesn't open, or it closes, once the middle of its set's column no longer shows: out of the window or the outline's box, or under something that stands over it, such as the top bar. This is asked on every render while a hint is set, and on a scroll, a resize, or the box changing size;
  - while its set holds focus, a render's check hides it rather than closing it, and the next frame decides, since a browser may scroll a focused set into view after its focus event.

### Review round 5's asks (2026-12-21, David chose "Fix findings")

Review round 5 (the same file, section "Round 5 (2026-12-21)") requested changes: one blocking finding and six non-blocking. Each code fix gets a case first, in a `test:` commit of its own:

| Finding | Case | What it pins |
|---|---|---|
| Blocking 1: a hint flashes for a frame on a hidden column, and a render places a hint without asking whether its column shows | WP15 | On every render while a hint is set, with no scroll, resize or box watcher:<br>• pointing at a set whose column's middle is under the top bar, or past the box's foot, opens no hint;<br>• a hint set while the counts are bars, on a column the box no longer shows when they come in, doesn't show;<br>• pressing a set while its column has moved past the box's foot closes its hint.<br>Controls: a column whose top is under the bar but whose middle is below it opens its hint; so does one that runs past the box's foot with its middle inside; and a hint set while the counts are bars, on a column that shows, opens under it once they come in |
| Non-blocking 1: WP14's fake `elementFromPoint` is too generous | WP14, WP15 | the harness's `sightOf`: inside the column's box it gives a child that only the column's node contains, never the node; anywhere else the page's ground. It knows nothing of scroll boxes, so the box check and the point check stand apart. WP14 adds a column whose top is under the bar and whose middle is below it: its hint stays, placed |
| Non-blocking 2: WP14's title | none | it names the box and the top bar, on a scroll or the box changing size, and leaves the window's edges and a resize to WP13. Checked by reading |
| Non-blocking 3: WP14's local `BOX` and `open` | none | renamed `SCROLL` and `openAt`. Checked by reading |
| Non-blocking 4: WP12's "no room under the button" | none | WP12's comment and message say the column. Checked by reading |
| Non-blocking 5: the deviations list | none | the list above: the lib's signatures, the `*Parts` builders and the row fields as they stand, and "doesn't open, or closes" for the middle of its set's column |
| Non-blocking 6: the plan's row for round 4's N3 | none | that row now gives the finding's own title |

The page suite's harness changes in two ways:
- a ref node contains any stub whose `within(element)` is true of its element;
- `sightOf(isCol, boxOf, bar)` puts that `elementFromPoint` on the document and gives back a function that takes it away. It replaces round 4's `liveNodeOf`.

The fake ResizeObserver still isn't called when it starts to watch, unlike a browser's. So WP15 asks the render itself to check, not the watcher. The timing before the paint is checked by reading and in the browser: the harness runs a layout effect as an effect.

At the `test:` commit, the page suite fails WP15 alone, at its four checks; its controls pass. With `rowShows` comparing the point's element to the column's node itself, or with its point at the column's top edge, WP14 and WP15 both fail. The lib suite and `list-set-links` are unchanged.

### Review round 6's asks (2026-12-21, David chose "Fix findings")

Review round 6 (the same file, section "Round 6 (2026-12-21)") requested changes: one blocking finding and five non-blocking. Each code fix gets a case first, in a `test:` commit of its own:

| Finding | Case | What it pins |
|---|---|---|
| Blocking 1: in WebKit's order (focus first, the scroll that reveals the set after), a set reached by keyboard loses its hint | WP16 | with frames held, focus moves to Indoor while its column is past the box's foot: the render doesn't show the hint and doesn't close it. Then either a scroll event and the next frame, or the next frame alone, find the column in view, and the hint shows, placed. Controls: the column staying hidden, the frame closes the hint, never shown; focus on Indoor while the counts are bars, the box then ending over it: once the counts come in, the hint isn't shown, and the frame closes it |
| Non-blocking 1: the check relied on where the browser puts a hint not yet placed | WP15, WP16 | the harness's sight now puts a hint with no place written at its column's top-left, over the column and over the top bar. So a check before placing sees the hint at the column's middle and finds it showing. Pointing at Indoor while its middle is under the bar must open no hint |
| Non-blocking 2: a scroll between another set's mouseenter and React's commit closes the new hint | WP16 | the pointer leaves Indoor for Wild, Indoor's column has gone past the box's foot, and a scroll fires before React commits: Wild's hint opens |
| Non-blocking 3: "before its element is needed" not pinned | WP16 | while the counts are bars, a scroll finds Indoor's column past the box's foot; the column comes back before the counts do: no hint |
| Non-blocking 4: the window's half of the middle rule not pinned | WP16 | with the box reaching 2,000 px, a scroll puts the column's middle at 902 px, past the window's foot (900 px), its top still inside: the hint closes |
| Non-blocking 5: wording | none | `SetOutline.jsx`'s two comments say the middle of the set's column. The deviations list says every outline row carries `name` and set rows carry `setsBelow`, and gives the focus rule. The lib suite's header gives `emptyLine` with `total`. Checked by reading |

The page suite's harness changes in two ways:
- `requestAnimationFrame` runs on the next timer, unless a case sets `p.holdFrames`. Then the frame waits for `nextFrame(p)`, so a case can scroll between a focus event and the next frame, as a browser does;
- `sightOf(p, cols, bar)` sees several columns, and the count's hint. The hint stands where its place was written; with none written, at its column's top-left, over the column and the top bar.

At the `test:` commit, the page suite fails WP15 (its top-bar case, at non-blocking 1) and WP16 (blocking 1, non-blocking 1 and 2). WP16's pins for non-blocking 3 and 4 pass already: they guard what round 5's fix does.

### Review round 7's asks (2026-12-21, David chose "Fix findings first")

Review round 7 (the same file, section "Round 7 (2026-12-21)") passed, with three non-blocking findings. None asks for a code change:

| Finding | Case | What it pins |
|---|---|---|
| Non-blocking 1: WP15's title and its header line say the check comes before the hint is placed | WP15 | its title and header line now say the check is made once the hint is placed (WP16), and before its element is needed |
| Non-blocking 2: three edges of the focus rule aren't pinned | WP17 | every frame held throughout: (1) the pointer on Indoor, focus on no set, its column past the box's foot: no hint, before any frame; (2) focus on Indoor while it shows, then its column goes past the box's foot by a scroll, a resize, or the box's watcher: each closes the hint before any frame; (3) focus moves from Indoor to the filter box, which closes Indoor's hint; then the pointer on Indoor, its column past the box's foot: no hint, before any frame |
| Non-blocking 3: the deviations list's lead-in | none | it says "rounds 3 to 6". Checked by reading |

The page suite's `focusOn` now blurs what loses focus. It finds the node that held focus at its place in the current tree, as React keeps a DOM node, and gives it and its ancestors `onBlur`, then gives the new node and its ancestors `onFocus`. `focusOn(p, null)` moves focus to the page's body. So `onBlur` goes only to the node that held focus and its ancestors. Of the nodes these cases focus, only the set button has an `onBlur` on that path. The page has others, such as the signed-out top bar's appearance control, but no case focuses inside them.

WP17 guards what the code already does, so it passes at its `test:` commit. Each of its three parts fails on the regression it is there for (below).

## Edge cases

- [x] Empty: a concept with no sets below its superset (WP3), no elements (WP5), an empty selection (WP5).
- [x] Unknown and repeated keys in the address (WL9, WP2).
- [x] Loops and two-parent sets (WL3, WL7, WP3), and a holder outside the walk (WL3, WL7).
- [x] A failed read at each place: sets, first and later element pages, links (WP6).
- [x] A superset with two headers (LK14).
- [x] Concept Graph API unavailable: not applicable. The page reads the graph operations, faked here.
- [ ] Browser-only checks, recorded at Review: see "Browser checks".

## Test infrastructure

- Test framework: each suite's own runner, as the Explorer suites run (`run()` exported, `node test/<file>`). Registered in `test/registry.js` after `tapestry-explorer-sets-change.test.js`, away from A12.15.c's entries, which follow `tapestry-explorer-top-bar.test.js`.
- No live stack and no firmware precondition. On this Mac each suite runs through the safe gate wrapper. Never the full `npm test`.
- Fixtures: built in each suite. The WL fixture, and the word-sized generator shared in shape by WL14 and WP8, live in the suites themselves.

## How to run

```
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-lib.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/list-set-links.test.js
```

The re-aimed suites run the same way. CI runs everything through the registry.

## Browser checks (Review, on the built UI and on staging after the merge)

- Word's workspace on a word-sized concept: the load time (open question 3); its fully open outline's row count; tabbing past the first drawn window of a 2,929-row list reaches later rows.
- 1440, 1023 and 760 px: the layout, the fold, and no sideways scroll at 760 px.
- Light and Dark: the same states and words, the selection tint, the 2 px focus outline.

## Verification

The new tests fail with the current code, each for the reason it names. Confirmed on 2026-12-20, on the code of 17990eed8 (the story and ADR commit, merged into staging by #544 as 0c9aee398) with this plan's test changes. Every suite ran through the safe gate wrapper, never the full `npm test`. Each FAIL line below is shortened to its first message, with keys cut to "…":

```
$ safe-run.sh test/tapestry-explorer-sets-workspace-lib.test.js
  FAIL  WA1: WA1: explorerAddress.js exports SETS_VIEWS ["tree","table"] (ADR concept-sets-workspace/0003 Decision 2); got undefined
  FAIL  WA2: WA2: explorerAddress.js exports no function setsSelectionOf (ADR concept-sets-workspace/0003 Decision 2)
  FAIL  WA3: WA3: explorerAddress.js exports no function setsPath (ADR concept-sets-workspace/0003 Decision 2)
  FAIL  WL1: WL1: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL2: WL2: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL3: WL3: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL4: WL4: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL5: WL5: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL6: WL6: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL7: WL7: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL8: WL8: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL9: WL9: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL10: WL10: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL11: WL11: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL12: WL12: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL13: WL13: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WL14: WL14: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WW1: WW1: src/lib/explorerWords.js (ADR concept-sets-workspace/0003 Decision 10): CH400: missing, want ["Show the sets as","Tree","Table","Views of the sets of {concept}"]; CH401: missing, want ["Sets","The sets of the concept **{co…
  FAIL  WM1: WM1: src/lib/explorerSetsWorkspace.js does not exist yet (ADR concept-sets-workspace/0003 Decision 5)
  FAIL  WM2: WM2 (ADR concept-sets-workspace/0003 Decision 1): explorerRoutes.jsx imports no SetsTab from ./SetsTab; explorerRoutes.jsx gives sets the element <SetsTable />, want <SetsTab />; ui/src/pages/explorer/SetsTab.jsx does not exist
  FAIL  WM3: WM3 (ADR concept-sets-workspace/0003 Implementation notes): no alias @tapestry/explorerSetsWorkspace; commonjsOptions.include lists no /src\/lib\/explorerSetsWorkspace\.js/
  0 passed, 21 failed
exit 1 in 0 s

$ safe-run.sh test/tapestry-explorer-sets-workspace.test.js
  FAIL  WP1 (AC1): WP1: the switch "Show the sets as" with the links "Tree" and "Table" (CH400) is not drawn on the bare Sets path /explorer/concept/…/sets; the tab shows today's Sets table, captioned "Named groups of the elements of the concept …
  FAIL  WP2 (AC2): WP2: ?select={Dogs}: no sets workspace at /explorer/concept/…/sets?select=…: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the eleme…
  FAIL  WP3 (AC3): WP3: no sets workspace at /explorer/concept/…/sets: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the elements of the concept pets. …
  FAIL  WP4 (AC4): WP4: no sets workspace at /explorer/concept/…/sets: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the elements of the concept pets. …
  FAIL  WP5 (AC5): WP5: no sets workspace at /explorer/concept/…/sets?select=…: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the elements of the conce…
  FAIL  WP6 (AC6): WP6: no sets workspace at /explorer/concept/…/sets: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the elements of the concept pets. …
  FAIL  WP7 (AC7): WP7: no sets workspace at /explorer/concept/…/sets: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the elements of the concept pets. …
  FAIL  WP8 (AC6): WP8: no sets workspace at /explorer/concept/…/sets: no tree card titled "Sets" (CH401, ADR concept-sets-workspace/0003 Decision 6); the tab shows today's Sets table, captioned "Named groups of the elements of the concept word. …
  0 passed, 8 failed
exit 1 in 2 s

$ safe-run.sh test/operations/graph/list-set-links.test.js
  FAIL  LK3: pet: a row holds core, deleteRefused, kind, links, supersetOf, tapestryKey; got ["tapestryKey","kind","core","deleteRefused","links"]
  FAIL  LK14: LK14 (ADR concept-sets-workspace/0003 Decision 4): Wolves, the wolf concept's superset, which mammal's thread reaches: supersetOf undefined, want [{"tapestryKey":"…","name":"wolf"}]; Mammals, mammal's own superset: supersetOf u…
operations: graph list-set-links: 12 passed, 2 failed, 0 skipped
exit 1 in 8 s

$ safe-run.sh test/tapestry-explorer-concept.test.js
  29 passed, 0 failed
exit 0 in 33 s

$ safe-run.sh test/tapestry-explorer-panels.test.js
tapestry-explorer-panels: 7 passed, 0 failed
exit 0 in 4 s

$ safe-run.sh test/tapestry-explorer-sets-change.test.js
  16 passed, 0 failed
exit 0 in 12 s
```

Summary:
- **Lib suite:** 21 of 21 fail, each at the code it tests.
- **Page suite:** 8 of 8 fail at the missing workspace. The Tester checked the rest of each case against a throwaway prototype of the ADR, kept outside the repo. There 7 of 8 passed, and WP7 failed only on its CSS checks, since the prototype had no styles. Each of 15 deliberate breakages was caught by the case it targets, and that run took 14 s.
- **`list-set-links`:** fails LK3 and LK14 alone, at the missing `supersetOf`.
- **Re-aimed suites:** pass on today's code (concept 29 of 29, panels 7 of 7, sets-change 16 of 16), so the re-aim changes only the address.
- **Registry completeness** (`test/stack-free-npm-test.test.js` G5) passes with both new suites registered.

### After implementation (2026-12-20)

On the implementation, with the Phase 4 amendment above, each suite ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. The suites run were:
- every `test/tapestry-explorer-*.test.js`;
- every suite that renders through `jsxRender`;
- `list-set-links`, catalog counts, the OpenAPI document, the firmware safety switch, and the registry check.

96 of 96 passed. The slowest were rename-delete-concept (52 s), concept (40 s) and new-concept (39 s); the new page suite took 14 s.

### After review round 1's fixes (2026-12-21)

On the fixes, the same 96 suites ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. 96 of 96 passed: the page suite 11 of 11, the lib suite 22 of 22, `list-set-links` 14 of 14, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2, as before).

The browser check on the built UI then showed two looks the cases don't reach: the tree's filter box stood centered, from the shared `.explorer-filter` rule, and on a row with "Open {other}" the triangle and count sat at the row's middle. Two CSS changes fixed them. The 35 of the 96 suites that read `explorer.css` ran again: 35 of 35 passed.

### After review round 2's fixes (2026-12-21)

On the fixes, the same 96 suites ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. 96 of 96 passed: the page suite 12 of 12, the lib suite 22 of 22, `list-set-links` 14 of 14, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2).

The browser check on the built UI, with every read faked as before, showed the following:
- **The count's hint.** At 1440 px in Light and Dark, every visible row's hint shows whole, inside the window. A row at the box's foot opens its hint over the row. On word, the hint follows a small scroll of the box and closes once its row leaves. Thirty Tabs down word's outline cut no focus ring, and each hint shows whole.
- **The hover rule.** The hint closes when the pointer moves from the button to the count. It stays open across "Open wildlife" and over the hint, and closes when the pointer leaves.
- **"Clear the filter"** moves focus to its card's box, in both cards.
- **An element's row** has padding of 2 px and 8 px; the name's and "Preview"'s words stand 16 px in.
- **The page's height.** At 1440 × 900 the page is 900 px high (each card 516 px), so the page no longer scrolls.
- **Round 1's checks** hold at 1440, 1023 and 760 px.

### After review round 3's fixes (2026-12-21)

On the fixes, the same 96 suites ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. 96 of 96 passed: the page suite 13 of 13, the lib suite 22 of 22, `list-set-links` 14 of 14, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2). The UI builds; its CSS balances and holds 145 `:is(`.

The browser check on the built UI, with every read faked as before, showed the following:
- **Counts that come in under the pointer or on focus.** The elements read was held, then let go. With the pointer on word's last set in the box, the hint opens over its column, whole and in the window. On a middle row it opens under its column. With focus on the last set, it opens over its column. No hint opens while the counts are bars.
- **A scroll.** After a scroll of the tree's box of 10, 25 or 40 px, the hint stands under its column by the next frame. A far scroll closes it.
- **A press.** Pressing a set whose name sits between its two weights' widths rewraps the name (20 px to 40 px), and the hint follows the column's foot.
- **The top bar.** At 760 px, scrolling the window until a focused set's row stands under the top bar closes its hint.
- **Round 2's checks hold.** These cover the hint at every row and at the box's foot, the hover rule, focus after "Clear the filter", the row's padding, the focus rings, the page's 900 px height, and the layout at 1440, 1023 and 760 px in Light and Dark.

### After review round 4's fixes (2026-12-21)

On the fixes, the same 96 suites ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. 96 of 96 passed: the page suite 14 of 14, the lib suite 22 of 22, `list-set-links` 14 of 14, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2). The UI builds; its CSS balances and holds 145 `:is(`.

The browser check on the built UI, with every read faked as before, showed the following:
- **The strip CH410 coming in over the box.** The links read was held, then failed, with a hint open by focus. The tree's box shrank from 326 px to 208 px. A hint on the row at the box's foot, now 92 px past it, closed. A hint on a middle row, still inside, stayed under its column, whole. On the build before this fix, the foot row's hint stayed open. A hint opened by pointing also closes when the strip comes in: the row moves away from under the still pointer, and the browser fires `mouseleave`. That is the hover rule, and it closed on the build before this fix too.
- **The watcher's first call.** A hint opened by pointing, and one opened by Tab, stay open.
- **Round 3's checks hold:** the counts coming in late (pointer and focus, at the box's foot and in the middle), a scroll (placed by the next frame), a press that rewraps a name, the top bar at 760 px, the box's top edge, a resize across 1024 px, the list's box scrolling, and Esc.
- **Round 2's checks hold:** the hint at every row, the hover rule, focus after "Clear the filter", the row's padding, the focus rings, the page's 900 px height, and the layout at 1440, 1023 and 760 px in Light and Dark.

### After review round 5's fixes (2026-12-21)

The fix has two parts:
- `placeHint` asks whether the hinted set's column shows before it looks for the hint's element, and the layout effect calls it with that check on every render while a hint is set. So a hint on a hidden column never paints, and the box's watcher has nothing to close when it first calls.
- `rowShows` tests the middle of the column against the window and the box, where it tested any overlap. That is the rule the deviation states. In a browser the point check already held it to the middle, since a point a box clips hits something else.

On the fixes, the same 96 suites ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. 96 of 96 passed: the page suite 15 of 15, the lib suite 22 of 22, `list-set-links` 14 of 14, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2).

The UI builds; its CSS balances and holds 145 `:is(`. The CSS asset's name equals round 5's, since no CSS changed. The two builds before this one used goofy-franklin's install, which is gone. This build used health-audit-tab's, whose lockfile matches this one but for optional platform packages.

The browser check on the built UI, with every read faked as before, showed the following:
- **The strip before the counts.** Focus on the box's foot set, with both reads held. The links failed, and the box shrank from 326 px to 208 px. Then the counts came in: no hint shows, where round 5's build showed one over a set 70 px past the box's foot.
- **No flash.** At 760 × 700 the pointer went on the shown top of a set whose middle is 6 px past the window's foot. The hint was added and removed in the same task, and no frame painted it. Round 5's build painted it for one frame and took it away 43 ms later.
- **Tab and Shift+Tab across all 19 sets**, at 1440 × 900 and at 760 × 700, the browser scrolling each into view. Every focused set has its hint open, on its own column, placed. A set scrolled into view by focus is not closed by the check on the render.
- **The strip coming in after the counts.**
  - Focus on the foot set: its hint closes.
  - Focus on a middle set: its hint stays, placed.
  - The pointer on the foot set: Chrome sends mouseout to it and mouseover to family B, whose button moved under the still pointer, and family B's hint opens with its middle inside the box.
  - Round 5's build showed none there. Its box watcher's late call still read the foot set's column and closed what was by then family B's hint. That stale-anchor close predates this round, and it can still happen if a scroll, a resize or the watcher calls between another set's mouseenter and React's commit. It is noted for review, not fixed here: no ask names it.
- **The box's watchers:** never more than one, across five sets pointed at and 20 Tab stops; none once the hint closes.
- **Round 2's to 4's checks hold:**
  - the counts coming in late, a scroll placed by the next frame, a press that rewraps a name, the top bar at 760 px, the box's top edge (6 px inside: open; 6 px past: closed), a resize across 1024 px, the list's box scrolling, and Esc;
  - the hint at every row, the hover rule, focus after "Clear the filter", the rows' padding, the focus rings, the page 900 px high, and the layout at 1440, 1023 and 760 px in Light and Dark.

### After review round 6's fixes (2026-12-21)

The fix, all in `SetOutline.jsx`'s `placeHint`, has three parts:
- **Placed first, then checked.** The hint's place is written before the check, so a hint never stands over its own column while the check reads that column's middle.
- **Only the checked hint is closed.** A check closes the hint it was made for, the last committed one, and only that one: `setHint((cur) => (cur === place ? null : cur))`. So a scroll between another set's mouseenter and React's commit no longer closes the new hint.
- **A focused set waits a frame.** On a render's check, a set that holds focus (tracked by its button's `onFocus` and `onBlur`) and whose column doesn't show has its hint hidden (`visibility: hidden`), not closed. The next frame decides, by then after any scroll that reveals the set. A scroll, a resize or the box's watcher still closes it at once.

On the fixes, the same 96 suites ran through the safe gate wrapper, four at a time, with no `ui/node_modules` linked. 96 of 96 passed: the page suite 16 of 16, the lib suite 22 of 22, `list-set-links` 14 of 14, concept 29 of 29, sets-change 16 of 16, and the registry check 6 with 1 skipped (G2).

The UI builds, with health-audit-tab's install as in round 6. Its CSS asset's name is unchanged, and it holds 145 `:is(`.

The browser check on the built UI (Chrome), with every read faked as before, showed the following:

- **WebKit's order, simulated.** Focus with `preventScroll` moved to family F, wholly under the box's foot, then `scrollIntoView` ran in a microtask queued after React's. Family F's hint shows, and every frame tracked paints it visible. In Chrome's order (scroll, then focus) it shows too. Round 6's build lost it in WebKit's order.
- **Focus on a hidden set that stays hidden.** One frame holds the hint hidden, then it closes. No frame paints it visible.
- **The strip before the counts, with focus on the foot set.** No hint, and no frame paints one.
- **Tab and Shift+Tab across all 19 sets**, at 1440 × 900 and 760 × 700. Every focused set has its hint, on its own column, placed.
- **The top bar at 760 × 700.** With the column's middle at 58 px, under the 64 px bar, the hint is added and removed in the same task, and no frame paints it. With the middle at 70 px, it opens.
- **The flash case.** The pointer on the shown top of a set whose middle is past the window's foot: added and removed in the same task, no frame painted.
- **Pointing at five sets in turn.** Each opens its hint. Family B's now opens too: on round 5's and 6's builds, the previous set's late check closed it (round 6's non-blocking 2). There is never more than one box watcher, and none once the hint closes.
- **Rounds 2 to 5's checks hold:**
  - the strip after the counts, with focus on the foot set (closes) or a middle set (stays);
  - the counts coming in late, a scroll placed by the next frame, a press that rewraps a name, the box's top edge, a resize across 1024 px, the list's box scrolling, Esc;
  - the hint at every row, the hover rule, focus after "Clear the filter", the rows' padding, the focus rings, the page 900 px high, the layout at 1440, 1023 and 760 px in Light and Dark.

### After review round 7's fixes (2026-12-21)

No code changed: the commit touches only the page suite and this plan. The page suite passes 17 of 17 through the safe gate wrapper. No other suite imports it.

Each regression below was tried on `SetOutline.jsx` alone, the page suite run, and the file restored:

| Regression | Result |
|---|---|
| a frame waited for whatever set is hinted, focused or not | WP17 fails; the other 16 pass |
| the scroll and resize listeners and the box's watcher call `placeHint(true)` | WP17 fails; the other 16 pass |
| `onBlur` leaves `focusRef` set | WP17 fails; the other 16 pass |
| no wait for a focused set (WP16's, again with the blurring `focusOn`) | WP16 fails; the other 16 pass |
| a plain `setHint(null)` (WP16's, again) | WP16 fails; the other 16 pass |
