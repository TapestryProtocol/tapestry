# Test Plan: Story 4 — Changes by chooser and menu

**Story:** `engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md`
**ADR:** `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md` (with Amendment 1, chosen by David at this phase)
**Date:** 2026-12-21

Every suite here is stack-free:
- The pure rules are tested by requiring `src/lib/explorerSetsWorkspace.js`.
- The page is mounted in Node through `test/helpers/jsxRender.js` on story 3's harness, over a fake `fetch` whose graph the changes apply to.
- The two operation suites run the real catalog over `test/helpers/cypherGraphFake.js`, as the graph operations' suites do.

Every expected string is read at run time from `product-team/guides/tapestry-explorer-design-words.md`, never typed into a test.

## Coverage map

Four suites are new and one is amended:
- `test/tapestry-explorer-sets-workspace-changes-lib.test.js` (new): CL0 to CL14, CW1 and CM1. The pure rules, the words and the wiring.
- `test/tapestry-explorer-sets-workspace-changes.test.js` (new): WC1 to WC15, the page in Node.
- `test/operations/graph/remove-from-concept-sections.test.js` (new): RS1 to RS6, the take-out's `sections` (ADR Decision 2).
- `test/operations/graph/move-refusals-name-concept.test.js` (new): MN1 to MN5, the move's refusals naming their concept (Amendment 1).
- `test/tapestry-explorer-sets-workspace.test.js` (amended): WP5 and WP7 leave this story's controls aside (see "Story 3's suite").

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1 Controls only where a change can work | WC1, WC2; CL1, CL3, CL4, CL5, CL14 | page, lib | page / unit |
| AC2 "Add to a set…" adds at once, and reads back | WC3, WC4; CL2, CL3, CL11, CL14 | page, lib | page / unit |
| AC3 "Move out of {set}…" moves at once | WC1, WC4, WC5; CL4, CL7, CL11 | page, lib | page / unit |
| AC4 The × asks first only when more would go | WC6, WC7; CL5, CL8, CL9, CL10, CL11; RS1 to RS6 | page, lib, operation | page / unit / operation |
| AC5 "New set" where the reader is looking | WC8 | page | page |
| AC6 Each refusal in plain words | WC9, WC10; CL12; MN1 to MN5 | page, lib, operation | page / unit / operation |
| AC7 A locked membership shows no control, and says why | WC9 (the firmware rows), WC11, WC12; CL5, CL6, CL12, CL13 | page, lib | page / unit |
| AC8 Keyboard, narrow widths, approved words | WC13, WC14; CW1, CM1 | page, lib | page / unit / source |
| ADR Decision 2 (`sections`) | RS1 to RS6 | operation | operation |
| ADR Amendment 1 (`other` on the move's refusals) | MN1 to MN5; CL12; WC9 | operation, lib, page | operation / unit / page |

### `test/tapestry-explorer-sets-workspace-changes-lib.test.js`

Story 3's lib fixture: the concept pets, whose superset is Pets. Its own sets are Indoor, Outdoor, shared, Cats, Dogs and Kittens. Wild, the superset of wildlife, and Foxes, inside it, are wildlife's. Places come from `setPlaces` (`src/lib/explorerChange.js`), as the workspace works them out.

The ADR names these functions without their arguments. This suite pins them, in its header:
- `setOwner(index, places, key)` gives `{ mine: true }`, `{ other: { tapestryKey, name } }` or `{}`.
- `tagControls(element, set, ctx)` gives `{ takeOut, hint }`. The hint is the filled CH450 sentences, the bold marks as written, joined by one space, or null. `tagHintParts` gives the same sentences as `parts`.
- `rowControls(element, selection, ctx)` gives `{ add, move }`. The move is null or `{ from, label }`.
- The `ctx` above is `{ writes, places, index, gone, selection, addRefused, conceptName }`. `gone` is a Map from `{element}:{set}:take-out` or `:move` to the code that hid it (Decision 7).
- `addChoices(element, index, places)` and `moveChoices(data, conceptKey, from)`. The latter gives `{ refused, rows }`.
- `takeOutPlan(data, { set, concept })`, with `step` `send`, `confirm` or `already`; then `takeOutRows(plan, index, conceptName)` and `valuesLine(plan, name, conceptName)`.
- `changeToast(kind, outcome, ctx)` gives `{ template, name, values, see, closeLabel }`. The toast reads `fill(template, { name, ...values })`.
- `refusalPanel(kind, outcome, ctx)` gives `{ title, sentence, ways, hideControl, reread, lock }`. `lock` is null, or `{ cameOn }` with CH340 or null.
- `lockLine(result, ctx)` gives `{ firmware, anyLocked }`.
- `noAddLine(addRefused, conceptName)`, `changingLine(kind, { name, set, to })` and `focusAfter({ control, row })`. The last gives `control`, `name` or `title`.

The cases:
- **CL0** checks the fixture itself and the number of forms each word has.
- **CL1, `setOwner`.** The concept's own sets and its superset are its own. A set at or below another concept's superset is that concept's, Cubs inside Foxes included. A set in a loop no superset reaches, an unknown key, and no places yet each give `{}`.
- **CL2, `addChoices`.** It lists the own sets that don't hold the element directly, A to Z. It never lists the superset or another concept's set. Five elements are checked.
- **CL3, the add.** It shows only for a writer, with places in, `addRefused` null and a set to add to. Each of `made-elsewhere`, `no-superset`, `reserved-key`, and the first page not in yet (`undefined`), hides it.
- **CL4, the move.** It is offered from one selected own set that holds the element directly, labelled CH421's first form. From the superset's row and from the no-set row it reads "Move into a set…". None for:
  - an element only below the selected set;
  - two sets selected;
  - a move lock, firmware's or an author's;
  - a gone move;
  - another concept's set;
  - `reserved-key`, a reader who doesn't write, or no places.

  Only the take-out gone keeps the move.
- **CL5, the tag.** The × shows unless a take-out lock or a gone take-out hides it. The hint gives CH450 by reason: firmware's, an author's, last-concept, any other take-out reason, another concept's set, a properties-set move, and any other move reason. The move's sentence comes only while its set is selected alone and its reason differs. `reserved-key` gives no × and no hint.
- **CL6, `tagHintParts`.** {other} is bold. A name that holds `**` makes no bold. A tag with its × and its move gives `[]`.
- **CL7, `moveChoices`.** It gives this concept's row for `from`, less `from`, the superset first, then A to Z. A refused row and a refused node each give their code and no rows. No row for `from` gives `not-in-from`, an edge pinned here.
- **CL8, `takeOutPlan`.**
  - `send` for one link from the tag's set and no concept left.
  - `confirm` for a concept left, two links, or one link from another set.
  - `already` for `already-removed`.
- **CL9, `takeOutRows`.** The other sets A to Z, then CH427's concept row. Past 10 rows, the first 10 and CH57: 13 rows give 10 and "and 3 more".
- **CL10, `valuesLine`.** CH428's two forms, fields in backticks in the section's order. Nothing for name and slug alone, for another concept's section, or for none.
- **CL11, `changeToast`.**
  - CH431, CH433, CH132 and CH133.
  - CH434's first form, and its second with {sets} named A to Z. Past three: the first three and "2 more sets", joined by "and".
  - CH434's third form, followed by CH238's two forms. CH435.
  - `see` after a change. CH240 on "Close" when nothing changed.
- **CL12, `refusalPanel`.** The guide's table "Refused" row by row: 19 rows. The author is cut to 8 with "…", and falls back to the element's author. CH340 shows only when `lock.sentOff`. CH444, CH445 and CH447 take {other} and {concept} from the refusal's `other` (Amendment 1). CH447's {set} is the end the refusal's `input` names: an edge pinned here.
- **CL13, `lockLine`.**
  - It counts firmware's own-set tags over the whole result.
  - `anyLocked` is true for an author's lock, another concept's tag, and a gone ×.
  - It is 0 and false with no lock, and under `reserved-key`.
- **CL14.** CH452's three forms by reason, and none for null. CH422's three forms. The three focus targets.
- **CW1.** `WORDS` holds CH420 to CH452 but CH432, each equal to the words file's row. CH432 and CH453 are story f's.
- **CM1.** The module exports the 15 functions, names "ADR concept-sets-workspace/0004", and requires only modules beside it in `src/lib`. It touches no React, document or window.

### `test/tapestry-explorer-sets-workspace-changes.test.js` (the page in Node)

The harness is story 3's, copied whole by its 1,273 lines (the stand-in router, the window, `react-virtuoso`, the tree readers, pressing, typing, focus and the pointer). Five changes:
1. `fetch` serves the four changes as POSTs, with their bodies read as JSON, and `list-element-moves`. Every other address still fails the case.
2. The fake graph changes. An add, a move, a take-out (dry run or not) and a new set apply to it. The reads that follow read the changed graph. The take-out takes the set and every set below it, as `remove-from-concept` does. It refuses `last-concept` when the element would be left in no concept, and answers `sections` for each concept it leaves.
3. The elements read gives each membership its `removeRefused` and `moveRefused`, and the concept its `addRefused`, from the case's world.
4. The Explorer's stand-in wraps the outlet in `FirmwareSafetyContext`'s provider: `DEFAULT_SAFETY` with the case's role and safety. `p.setSafety` moves its version.
5. `withPage` also fails a case whose change sends `tolerate` or `ruling`.

The world is story 3's pets, fresh per case, less its one loop, plus four elements:
- Rex: Indoor, Dogs and Shared, so a take-out of Indoor takes Dogs too;
- Bo: Cats and lonely's superset, so a take-out of Cats leaves pets, with a value for breed;
- Nearly: every own set but Kittens;
- Every: every own set.

The cases:
- **WC1** checks, for every row and tag, the × on the own sets only and "Add to a set…" exactly where an own set lacks the element. It checks the moves:
  - by the superset's row;
  - by the no-set row: Goldie has the move, Nemo is in no set;
  - by Indoor: Rex's move lock hides it;
  - by two sets: no move.

  "New set" is the tree card's last control.
- **WC2:** CH452 once, under the view switch, in neither card, by `made-elsewhere` and `reserved-key`, with no add. `reserved-key` also takes away every ×, move, "New set" and the lock line. `made-elsewhere` keeps them. No line when `addRefused` is null.
- **WC3, the add.**
  - The chooser: its rows A to Z, CH423, CH425, a filter that keeps two, Esc and focus back on the button. Nothing is sent until a choice.
  - The call `{ node, concept, set }` exactly.
  - CH422 under the row, in a polite live region.
  - While it goes: `aria-disabled` on this row's controls, another row's and "New set", and a press on another row's × sends nothing.
  - The reads go again, and the rows stay with no X85 while the elements read is held.
  - Then: the new tag, Outdoor's count by the oracle, CH422 gone, CH431 with "See the change" and "Close" named CH64, and focus back on the button.
- **WC4:**
  - CH433, with "Close" alone named CH240.
  - Nearly's last own set: the add goes, so focus moves to its name.
  - Coco moved out of Indoor's list: focus moves to the list's title, which has `tabIndex` -1.
- **WC5, the move.**
  - CH424 while the check is out, and one `list-element-moves { node }` read.
  - The rows: the superset first, with X183, then A to Z, less `from`. CH424's caption.
  - The call `{ node, from, to }` exactly, and no other call: a move is never a take-out and an add (the ADR's design guard, from the session coordinating A12.15.d). Then CH422, and CH132 with "See the change".
  - A failed check: CH424's third form with "Try again", which reads again.
  - CH133 with "Close" alone. A move lock shows no move.
- **WC6, the × with no card.** The dry run `{ node, concept, set, dryRun: true }` while CH422 stands. Then the same inputs with no `dryRun`, and no card. CH434. Milo keeps Dogs.
- **WC7, the card.**
  - CH426, focused; CH427, its list (`ul`/`li`) holding Dogs; CH429; CH430's three forms.
  - "Keep" and Esc each send nothing and return focus to the ×.
  - "Take" sends with no `dryRun` and reads its second form while it goes. Then CH434's second form, and Rex keeps Shared alone.
  - Bo's card: "the concept **pets**" alone, CH428's one-field form with breed in mono. Its toast is CH434's first and third forms, then CH238.
  - CH435 with "Close" alone.
- **WC8, "New set".** The parent starts at:
  - Cats, when Cats is selected alone;
  - the superset, when the superset, two sets, or wildlife's Foxes is selected.

  With Cats: `create-set { parent, name }`, all three reads again, then one push that selects Tabby alone, the list titled Tabby, CH106, and the form gone.
- **WC9, the table.** The guide's table "Refused" through the page, in 19 cases (`value-not-allowed` is CL12's alone). For each:
  - the panel's role `alert`, its title (CH436 or CH134) focused, its place in the list under the row;
  - its sentence, its ways on, and what else it reads;
  - never the operation's own words, and the rest of the list unchanged.

  Rows that hide a control check it has gone. `not-in-from` checks the reads went again. The unreached add checks "Try again" sends the same body. The firmware rows read CH330 for the owner, CH331 for an admin, and CH340 only when sent while the page read safety off. The rows include the check's own refused entry.
- **WC10:**
  - CH446 sends `add-to-concept { node, concept, set: to }`, toasts CH431, and the panel goes.
  - The panel goes when another row's change starts.
  - It goes when its element leaves the result: Birds is selected.
- **WC11, the locks.**
  - No × on a firmware, an author's, or another concept's tag, while an unlocked tag keeps its ×.
  - CH450's three forms as the tag name's `aria-describedby`, as a `role="tooltip"` on pointing, and on focus. A tag with its × has no description.
  - The lock line: CH451's first sentence with {n} = 2, CH330, its second sentence, over the list under CH413.
  - No line when every tag keeps its ×. The second sentence alone for wildlife's tags.
- **WC12, safety off.** The read decides: Milo's × shows. A firmware refusal reads CH340 and hides the ×. The switch moving sends all three reads again, and the × comes back.
- **WC13:** Rex's row, with Indoor selected, tabs name, each tag then its ×, add, move, then Preview. Each control is a `<button type="button">`.
- **WC14, the styles.**
  - The add and the move have a class rule giving at least 44 px.
  - A rule under 1024 px (a max-width media query of 1023 px or less) is on them or what holds them in the row.
  - The chooser, the card and the panel, or what holds each in the row, have `max-width` 480 px.
  - With the chooser, the card and the panel each open, every visible string of the cards and toasts is a filled word or data.
- **WC15** checks the test itself: 16 elements, pets' own sets, the word ids it reads. It mounts.

### `test/operations/graph/remove-from-concept-sections.test.js`

Built on `membershipGraph` and `conceptGraph` (the suites of `remove-from-concept` and the membership guards). The oracle is the change entry's `section-removed` items, mapped to `{ concept, key: field, fields: Object.keys(was) }`. Each case is checked against its dry run (`dryRun: true`), whose `sections` must equal the take-out's.
- **RS1:** twoHome's take-out out of pet answers its section, with the fields of the JSON before the take-out.
- **RS2:** every case matches its change entry. A set's inner take-out answers `[]`. The marks case includes `gadget_size`.
- **RS3:** `already-removed` answers `[]`, real or dry.
- **RS4:** a section kept beside the node (`tapestryOwnSections`) is named too.
- **RS5:** the result's schema: `sections` is required, an array of `{ concept, key, fields }`, and the description names it.
- **RS6:** the catalog's row for `remove-from-concept`, and the SKILL.md line "A node out of one concept or set, the node kept", name `sections` and field names.

### `test/operations/graph/move-refusals-name-concept.test.js`

Amendment 1: each of these refusals gains `other: { tapestryKey, name }`. Its code, status and input are checked first, so a wrong refusal reads as one.
- **MN1:** `leaves-concept` names gadget, the concept sharedOwn would leave, also for the move that would join a concept too (`leaves-concept` is checked first).
- **MN2:** `joins-concept` names gadget.
- **MN3:** `properties-set` names beagle, whose properties the set holds, as `to` and as `from` (ME46's seed).
- **MN4:** the same refusal from `unlink-set` names feline (UL22's seed). The rule is shared: `refusePropertiesSet` in `_sets.js` is used by `move-element`, `link-set`, `unlink-set` and `create-set`.
- **MN5:** the refusals' `when` texts (`leaves-concept`, `joins-concept`, and `_sets.js`'s `PROPERTIES_SET`) say they name `other`.

### Story 3's suite (`test/tapestry-explorer-sets-workspace.test.js`), amended

Story 3's suite checked that the workspace offers nothing to change. This story reverses that, so three checks change. Each still passes before and after this story's code: 17 of 17 on 2026-12-21.
- **WP5** keeps "nothing to drag" (story f's) and no longer counts this story's controls.
- **WP7's tab order** reads this story's controls as `change` and leaves them out. WC13 places them.
- **The words a string may be** (`strays`) take in CH420 to CH452 and CH330. The words reader reads CH400 to CH452.

If this story's code breaks any other story 3 case, it goes back to the Tester, not into a change of that case by the Implementer.

### Amendment 2, in Phase 4 (2026-12-21, approved by David)

Implementation found five defects in the tests. Each is a test change, so they are made in a `test:` commit of their own, apart from the implementation:

- **RS2 looks for the section's JSON field.** It looked for `gadget_size` among the gadget section's fields. That is the node property the field is stored on. A section's fields are its JSON fields: name, slug, size and color. RS2 now looks for `size`.
- **WC5 reads the superset's mark in the guide's form.** It looked for X183's first form, "concept header". The guide ("Changes by chooser (story e)") and SetChooser mark the superset's row with the second form, "superset". WC5's two checks now read `X183[1]`.
- **`listRows` skips a refusal panel's links.** It counted every `/explorer/node/` link in the list card as a row. The panel's way on, "Open {name}" (CH36, Decision 7), is such a link. So under a take-out's `last-concept` and an add's `invalid-fields`, WC9's "the rest of the list stays" counted one row too many. `listRows` now skips a link inside a `role="alert"` element.
- **WC11 orders the lock line in the tree it reads.** It kept `p.env.tree` from before it pointed at tags and focused them. Each of those draws a new tree, so the order check looked in the old tree for the new tree's nodes and found none. It now reads `p.env.tree` at that check.
- **Story 3's WP7 knows the move control by its name.** The suite's list of change-control names held CH418, CH420 and CH421, but not CH127. The guide gives the move control CH127 as its accessible name, and the suite's words reader did not read CH127 either. So with the superset selected, WP7's tab order read the "Move into a set…" control as an unknown control. Both lists now take in CH127. This plan said story 3's amended checks pass after this story's code; that could not be run until the code existed.

### Review round 1's asks (2026-12-21, David chose "Fix findings first")

Review round 1 (`engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md`) found four blocking and thirteen non-blocking findings. They are fixed as follows:
- the four blocking ones and non-blocking 1 to 10;
- non-blocking 12, the test gaps, as cases that pin what the code does;
- non-blocking 11 stays a question for the Architect, and non-blocking 13 an observation.

Each fix gets a failing case first, in a `test:` commit of its own. Five changes to the page suite's harness and cases come with it:
- **Object refs.** The harness now sets an object ref as React does: as its element mounts, or when it is given another ref object, and it empties the ref as its element leaves. Before, it set every ref at every commit, which hid non-blocking 4.
- **Commit watchers.** `p.commitWatchers` hear each commit's tree.
- **Form titles.** `cards()` no longer takes a heading inside a form for a card's: the form of a new set has a title of its own.
- **WC9's move author-claim.** It now answers as move-element does, `{ input: 'node' }`, with no author (Blocking 2's ask to the Tester).
- **CL9 and CL10.** Both read the card's rows and its values line through `marked()`, runs written back with their marks, so their expected strings stand.

| Finding | Case | What it pins |
|---|---|---|
| Blocking 1: "Make the set" sends during another change | WC16 | while an add reads back, "Make the set" has `aria-disabled="true"` and a press sends nothing; once it is in, the press sends create-set once |
| Blocking 2: CH439 with no author after a move | WC9 | the move's author-claim answers `{ input: 'node' }`, and the panel names the element's own author from list-elements |
| Blocking 3: the form cut off by the tree card | WC18 | while the form is open the card takes a class of its own; a rule at every width gives it `height: auto` and `overflow: visible`, and the outline's scroll box a max-height of at least 200 px; then the browser check at 1440×800, 1440×1000 and 760 px |
| Blocking 4: the lock line before the bar | WC19 | with Cats and Dogs selected, "Open firmware safety" comes after the bar's "Clear" and before the first row |
| Non-blocking 1: focus to the body after not-in-from | WC17 | the read the refusal starts drops Coco's row and its panel, and focus moves to the list's title |
| Non-blocking 2: focus to the body after a new set | WC16 | once the set is made and the form closes, focus is on "New set" |
| Non-blocking 3: the fold during create-set | WC16 | under 1024 px, folding the tree while create-set goes, then a refusal, leaves Milo's "Add to a set…" taking presses |
| Non-blocking 4: a second panel on a row | WC17 | an add's panel on Coco's row, then a move the check refuses: focus moves to the new panel's title, CH134 |
| Non-blocking 5: CH422 mounts with its words | WC20 | the commit before CH422 shows holds its `role="status"` region, empty, at the same place |
| Non-blocking 6: `gone` empties before the reads | WC21 | after the switch moves, the × a firmware refusal hid stays hidden while the elements read is out, and shows once it is in |
| Non-blocking 7: names through `markRuns` | WC22, CL15 | the following hold "Ti\*\*ny \`cat\`" or "Kit\*\*ten" as written: the add chooser's caption (CH423), the panel (CH449), the card's list and the toast (CH434). `runsOf`; `takeOutRows` and `valuesLine` as runs; `changeToast` and `refusalPanel` give `runs` |
| Non-blocking 8: the ledger row for the hint's two copies | none | a `ledger/` row, as ADR Consequences says |
| Non-blocking 9: an open chooser outlives a change starting | WC20 | Coco's add chooser open, then Rex's ×: the chooser closes |
| Non-blocking 10: a row's two buttons stack under 1024 px | WC18 | a rule gives `.explorer-chooser-wrap` in `.explorer-set-list-controls` `width: auto` over the Explorer's 100% under 1024 px |
| Non-blocking 12: test gaps | WC20 | passes as the code stands: CH422 and every change control's `aria-disabled` last through the read-back; a confirm card goes, sending nothing, when another row's add starts |

Non-blocking 7's fix also reaches two places the finding didn't name:
- **The panel's sentence.** It reads a filled name through `boldWords`.
- **The add and move choosers' captions.** Both do the same.

The CH452 line (`noAddLine`) keeps its string. Only the concept's name goes in it, and story 3 draws that name the same way.

### Review round 2's asks (2026-12-21, David chose "Fix findings first")

Review round 2 found one blocking finding and six non-blocking. Blocking 1 is ADR 0004's Amendment 2, with David's pick on the form's layout: he kept the growing tree card. It needs no case of its own: WC18 already pins the card's class and rules. Non-blocking 2 is a CSS comment, 5 a ledger row and 6 an observation. The rest get a failing case first, in a `test:` commit of their own.

The page suite's harness changes once more. It now keeps `document.activeElement` as a browser does: it is the node `focus()` was last called on, and the page's body once that node's element leaves the tree. `closest('.explorer-set-list-under')` walks the element's ancestors, and every other selector answers null, as before (dropped in review round 3: nothing calls it since round 2's fix). Before, `activeElement` stayed null, so code that reads it took its "nothing focused" branch in every case.

| Finding | Case | What it pins |
|---|---|---|
| Non-blocking 1: the panel's title drops a name's `**` | WC22, CL16 | the panel's title reads "Ti\*\*ny \`cat\` is not added to …" as written; `refusalPanel` gives `titleRuns` (CH436's two forms and CH134 as runs), `title` staying their string |
| Non-blocking 3: `madeSet`'s path while another change is out | WC16 | under 1024 px, the form folded away while create-set goes and an add starts; once the set is made, the sets, elements and links are read again, and the address selects the new set |
| Non-blocking 4: `keepIn`'s focus move in a browser | WC17 | focus on the page's body, as after a click that takes no focus, when a new selection drops the panel's row: focus is not moved to the list's title |

### Review round 3's asks (2026-12-21, David chose "Fix all findings")

Review round 3 found one blocking finding and four non-blocking.
- **Blocking 1** is the wording of ADR 0004 Amendment 2's focus bullet, so it gets no case. WC17 already pins the code's rule.
- **Non-blocking 2** is the ADR's text, and has no case either.
- **Non-blocking 3** drops the page harness's `closest('.explorer-set-list-under')` answer, which nothing calls any more.

| Finding | Case | What it pins |
|---|---|---|
| Non-blocking 1: a set made while a take-out card waits replaces the card | WC16 | Under 1024 px, the form is folded away while create-set goes, and Bo's card out of Cats waits for "Take". When the set is made, the card stands while the sets are read again. Then the new set is selected, the card goes with Bo's row, and focus goes with it to the list's title. Fails today: the card goes at once, and focus falls to the page's body |
| Non-blocking 4: WC16 doesn't pin that the add keeps its change | WC16 | Once the set is made and the add read back, the add's toast reads CH431 and its CH422 line has gone. This pins what the code already does; it passes today |
| Blocking 1's WC17 point: its first page may pass through the wider rule | WC17 | The refusal's elements read is held, so the panel's title holds focus before the read drops Coco's row. Then focus moves to the list's title. This pins the case its message names; it passes today |

## Edge cases

- [x] A loop and a set outside every walk (CL1); a set below another concept's superset (CL1, CL2, WC1, WC8).
- [x] An element in every own set (WC1, WC4), in none (WC1: Nemo), directly in the superset (WC1, WC5).
- [x] Locks of each kind, a gone control, two reasons, and the selection deciding the move's sentence (CL4, CL5, CL13, WC11).
- [x] Refused rows from the move's check, a refused node, and a missing `from` row (CL7, WC9).
- [x] `already-*` answers for each change (CL11, WC4, WC5, WC7).
- [x] Past 10 card rows and past three toast sets (CL9, CL11).
- [x] One change at a time: other rows' controls and "New set" off while a change goes (WC3).
- [x] Safety off, the switch moving, and CH340 (CL12, WC9, WC12).
- [x] Concept Graph API unavailable: not applicable. The page reads the graph operations, faked here. Its unreached answer is WC9's last row.
- [ ] A reader who doesn't write: the Explorer renders only for the owner or an admin (`ExplorerPage.jsx:145`), so only the rules (CL3 to CL5) check `writes`.
- [ ] Left open on purpose: how firmware's count treats another concept's set's tags. CL13 counts the own sets' tags only, and the story says no more.
- [ ] Browser-only checks, recorded at Review: see "Browser checks".

## Test infrastructure

- **Runner.** Each suite's own, as the Explorer suites run: `run()` exported, `node test/<file>`.
  - The two UI suites are registered in `test/registry.js` after story 3's entries.
  - The two operation suites live under `test/operations/graph/`, which `test/operations.test.js` (T1) finds and runs, so they need no entry.
- **No live stack and no firmware precondition.** On this Mac every suite runs through the safe gate wrapper. Never the full `npm test`: it writes to the agent-memory instance.
- **Fixtures** are built in each suite:
  - the lib suite's is story 3's lib fixture;
  - the page suite's world is built by `changeWorld()`;
  - the operation suites reuse the seeds `membershipGraph`, `conceptGraph`, `moveElementGraph`, `classThreadSeed` and `propertiesSetGraph`.
- **Run time** of the page suite: about 7 s here, beside story 3's 20 s.

## How to run

```
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-changes-lib.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-changes.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/remove-from-concept-sections.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/operations/graph/move-refusals-name-concept.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace.test.js
```

The suites that pin the files this story changes run the same way at Implementation. These are the sets-change, panels and concept page suites, the operations' own suites for `remove-from-concept`, `move-element`, `link-set`, `unlink-set` and `create-set`, `graph-ops-catalog` and `catalog-counts`. CI runs everything through the registry.

## Browser checks (Review, on a scratch stack, then on staging after the merge)

The story's changes write, so they are checked live on a scratch stack, never on the local agent-memory instance (story open question 3). Read the scratch-slot note first: one slot, shared by sibling sessions. Check whose stack it mounts before using it.

Headless Chromium, with the same scripts as story 3's checks. WebKit needs David's yes to download.
- **B1, each change against a real graph,** on a concept made for it with nested sets, and a word in two sets of which one is below the other:
  - an add, a move, a take-out at once, and a take-out with the card;
  - "New set" under a selected set;
  - a `last-concept` refusal.

  After each, check the counts and the list against a fresh read.
- **B2, firmware's locks:** a firmware membership with safety on (no ×, the hint, the lock line with "Open firmware safety"). Then safety off: the × shows and the take-out works. Safety on again.
- **B3, word (`reserved-key`):** CH452's first form and no change control.
- **B4, the widths:** 1440, 1023 and 760 px. The row's controls under its tags under 1024 px, the chooser, card and panel at most 480 px wide, and no sideways scroll at 760 px.
- **B5, Light and Dark:** the card (no red), the panel, the hint, the lock line and the focus outline.
- **B6, the keyboard:** Tab through a row; Enter and Space on each control; Esc on a chooser and on the card; focus after each change.
- **B7, on staging after the merge,** read-only: the controls show on a concept's Tree view, and word shows CH452. No change is made on staging.

## Verification

The new tests fail with the current code, each for the reason it names. Confirmed on 2026-12-21, on the code of 52fb70cef (the story and ADR commits on `A12.16.e-chooser-and-menu`, cut from staging at 859ac20c7), with this plan's test changes. Every suite ran through the safe gate wrapper, never the full `npm test`. Each FAIL line is shortened to its first message, with keys cut to "…" (the operation suites' keys are new each run):

```
$ safe-run.sh test/operations/graph/remove-from-concept-sections.test.js
  FAIL  RS1: twoHome out of pet answers sections [{"concept":"01a8…","key":"pet","fields":["name","slug","description"]}] (… Decision 2: …); got "(no sections field)"
  FAIL  RS2: set-inner: the take-out answers no sections list; got "(no sections field)"; two-home: …; firmware-own: …
  FAIL  RS3: again: sections []; got "(no sections field)"; again-dry: …; never: …; never-dry: …
  FAIL  RS4: peerItem out of pet names the section kept beside, [{"concept":"01a8…","key":"pet","fields":[…]}]; got "(no sections field)"
  FAIL  RS5: result.schema.properties has no sections; result.schema.required includes sections; got ["outcome",…,"change"]; the result's description names "… (`sections`)" …
  FAIL  RS6: the catalog's row names `sections` among what it answers; SKILL.md's line says both answers name the sections that go, or would, with their field names; got "- A node out of one concept or set, …"
operations: graph remove-from-concept, the sections it takes: 0 passed, 6 failed, 0 skipped

$ safe-run.sh test/operations/graph/move-refusals-name-concept.test.js
  FAIL  MN1: leaves: other {"tapestryKey":"ca99…","name":"gadget"}; got "(no other field)"; leaves-first: …; got "(no other field)"
  FAIL  MN2: joins names other {"tapestryKey":"ca99…","name":"gadget"}; got "(no other field)"
  FAIL  MN3: ps-to: other {"tapestryKey":"eeca…","name":"beagle"}; got "(no other field)"; ps-from: …; got "(no other field)"
  FAIL  MN4: refusePropertiesSet names the concept for every operation that throws it; unlink-set's other {"tapestryKey":"ab5b…","name":"feline"}; got "(no other field)"
  FAIL  MN5: leaves-concept: its when names `other`; got "A move that would take the node out of a concept: …"; joins-concept: …
operations: the move's refusals name their concept: 0 passed, 5 failed, 0 skipped

$ safe-run.sh test/tapestry-explorer-sets-workspace-changes-lib.test.js
  PASS  CL0: the fixture holds what the plan says …
  FAIL  CL1: explorerSetsWorkspace.js exports no function setOwner (ADR concept-sets-workspace/0004 Decision 1)
  FAIL  CL2: explorerSetsWorkspace.js exports no function addChoices (ADR concept-sets-workspace/0004 Decision 1)
  FAIL  CL3: explorerSetsWorkspace.js exports no function rowControls (ADR concept-sets-workspace/0004 Decision 1)
  FAIL  CL4: explorerSetsWorkspace.js exports no function rowControls (ADR concept-sets-workspace/0004 Decision 1)
  FAIL  CL5: explorerSetsWorkspace.js exports no function tagControls (ADR concept-sets-workspace/0004 Decisions 1 and 8)
  FAIL  CL6: explorerSetsWorkspace.js exports no function tagHintParts (ADR concept-sets-workspace/0004 Decision 8)
  FAIL  CL7: explorerSetsWorkspace.js exports no function moveChoices (ADR concept-sets-workspace/0004 Decision 5)
  FAIL  CL8: explorerSetsWorkspace.js exports no function takeOutPlan (ADR concept-sets-workspace/0004 Decision 5)
  FAIL  CL9: explorerSetsWorkspace.js exports no function takeOutPlan (ADR concept-sets-workspace/0004 Decision 5)
  FAIL  CL10: explorerSetsWorkspace.js exports no function takeOutPlan (ADR concept-sets-workspace/0004 Decision 5)
  FAIL  CL11: explorerSetsWorkspace.js exports no function changeToast (ADR concept-sets-workspace/0004 Decision 6)
  FAIL  CL12: explorerSetsWorkspace.js exports no function refusalPanel (ADR concept-sets-workspace/0004 Decision 7)
  FAIL  CL13: explorerSetsWorkspace.js exports no function lockLine (ADR concept-sets-workspace/0004 Decision 8)
  FAIL  CL14: explorerSetsWorkspace.js exports no function noAddLine (ADR concept-sets-workspace/0004 Decision 1)
  FAIL  CW1: src/lib/explorerWords.js (ADR concept-sets-workspace/0004): CH420: missing, want ["Add to a set…","Add {name} to a set"]; …
  FAIL  CM1: exports setOwner; exports tagControls; exports rowControls; …; exports focusAfter; names ADR concept-sets-workspace/0004
  1 passed, 16 failed

$ safe-run.sh test/tapestry-explorer-sets-workspace-changes.test.js
  FAIL  WC1: Bella's tag Dogs has its × named "Take Bella out of Dogs"; Bella: "Add Bella to a set" shows; …
  FAIL  WC2: made-elsewhere: "Other changes of the graph make the elements of pets, so no element is added here." (CH452) stands once; got 0; …
  FAIL  WC3: Milo's row shows "Add to a set…" named "Add Milo to a set"
  FAIL  WC4: Milo's "Add to a set…": not on the page
  FAIL  WC5: Coco's row shows "Move out of Indoor…" named "Move Coco out of Indoor to another set"
  FAIL  WC6: Milo's tag Cats has its × named "Take Milo out of Cats"
  FAIL  WC7: Rex's × on Indoor: not on the page
  FAIL  WC8: WC8 (Cats selected): the tree card shows "New set"
  FAIL  WC9: WC9 (take-out last-concept): the × of Luna's Cats: not on the page
  FAIL  WC10: Coco's move: not on the page
  FAIL  WC11: Milo's tag Dogs, with no lock, keeps its ×; Milo's tag Cats is described by "Firmware puts Milo in Cats, …" (CH450); got "" …
  FAIL  WC12: with safety off and no lock in the read, Milo's tag Cats has its ×
  FAIL  WC13: Rex's row, Indoor selected, tabs ["name:Rex","tag:Dogs","x:Dogs",…,"add","move","preview"]; got ["name:Rex","tag:Dogs","tag:Indoor","tag:Shared","preview"]
  FAIL  WC14: Coco's "Add to a set…": not on the page
  PASS  WC15: the words file holds every id this suite reads, and the harness mounts the workspace …
  1 passed, 14 failed

$ safe-run.sh test/tapestry-explorer-sets-workspace.test.js     (story 3's, amended)
  17 passed, 0 failed
```

CL0 and WC15 pass by design: they check the test itself, so a fault in a fixture reads as one.

### After implementation (2026-12-21)

On the implementation, with Amendment 2, each suite ran through the safe gate wrapper with no `ui/node_modules` linked. The suites run were:
- every suite that reads a file this story changes: the 82 `test/tapestry-explorer-*` and `test/operations/graph/*` suites that read the words file, `explorer.css`, `explorerSetsWorkspace.js` or the workspace's components;
- this story's four suites, the firmware safety switch and its menu, `state-on-concept-page`;
- the operations this story changes or reads: remove-from-concept, its dry run, move-element, link-set, unlink-set, create-set, list-element-moves, list-elements' lock reasons;
- catalog counts, help matching answers, no task ids, change-entry fields, the external CLI, `llms.txt`, and the MCP server over stdio and HTTP (with `clients/mcp`'s own install).

All passed: the page suite 15 of 15, the lib suite 17 of 17, RS 6 of 6, MN 5 of 5, story 3's suite 17 of 17, the MCP server 55 and 61. The UI builds with vite, and its CSS has no new nesting.

Two runs found faults in the code, not the tests, and the code was fixed:
- FW3 (firmware safety): `explorerSetsWorkspace.js` named CH340, which the safety module owns. The panel now takes that sentence from `explorerSafety.js`'s `lockFollow`.
- WC9: focus stayed on a chooser's button after a refusal, since the chooser returns focus in an effect of its own. The panel's title now takes focus one render later.

### After review round 1's fixes (2026-12-21)

On the fixes, round 1's 107 suites ran through the safe gate wrapper with no `ui/node_modules` linked. All passed: 1,775 cases passed, none failed, and 22 were skipped. That includes the page suite 22 of 22, the lib suite 18 of 18, story 3's suite 17 of 17, and the registry check 6 with 1 skipped. The UI builds with vite; its CSS balances and holds 145 `:is(`, as before.

The browser check ran on a fresh scratch stack with the fixture concept, using the built UI:
- **Blocking 1.** "Make the set" was checked while an add to Dogs read back, with the elements read held 4 s in the browser. CH422 showed, and the button kept its label with `aria-disabled="true"`. A forced mouse press and Enter in the name box sent nothing, and only the add went. Once the add was in, one press sent create-set once. The new set was then selected alone, and focus was on "New set" (non-blocking 2).
- **Blocking 3.** At 1440×800, 1440×1000 and 760×1000 the tree card takes `.explorer-set-forming` while the form is open. Each input and button of the form, and each of the parent chooser's five rows, stands whole and takes a press at its place. The outline keeps a scroll box of 270 px (250 px at 760). Nothing scrolls sideways.
- **Non-blocking 10.** At 1023 and 760 px, each row's "Add to a set…" (134 px) and "Move out of Indoor…" (184 px) stand on one line. Nothing scrolls sideways.

Blocking 2, Blocking 4 and the other non-blocking fixes were not rechecked in the browser. Their cases pin them: WC9, WC17, WC19 to WC22, and CL15. The page's only console error is `/api/user-prefs` answering 401, since a loopback call has no session.

### After review round 2's fixes (2026-12-21)

Blocking 1 is ADR 0004's Amendment 2, with David's pick of the growing card. The guide's matching sentence waits in `ledger/2026-12-21-sets-guide-forming-card-exception.md` with a proposed wording. Non-blocking 5 is `ledger/2026-12-21-sets-add-offered-for-refused-elements.md`.

On the fixes, round 1's 107 suites ran through the safe gate wrapper with no `ui/node_modules` linked. All passed: 1,776 cases passed, none failed, and 22 were skipped. That includes the page suite 22 of 22, the lib suite 19 of 19, and the registry check 6 with 1 skipped. Each new check failed first for its finding's reason (commit a6ffebbd2). The UI builds with vite; its CSS balances and holds 145 `:is(`, as before.

The browser check ran on a fresh scratch stack with the fixture concept, using the built UI:
- **Non-blocking 1.** At 1440 and 760 px a refused take-out of Coco out of Outdoor showed its panel. The title read "Coco is still an element of Outdoor", drawn from runs, and focus was on it.
- **Round 1's Blocking 1, again, since `madeSet` changed.** While an add to Dogs read back, "Make the set" kept `aria-disabled="true"` and sent nothing. Once the add was in, one press sent create-set once, the new set was selected alone, and focus was on "New set".

Non-blocking 3's path (the set made while another change is out) and non-blocking 4's focus rule were not rechecked in the browser. Chromium focuses a button on a click, so Safari's case can't be shown there. WC16 and WC17 pin them. The console errors are `/api/user-prefs` answering 401, since a loopback call has no session, and the refused take-out's 409.

### After review round 3's fixes (2026-12-21)

Staging (47d5e4a44, the firmware-safety epic's story 4) was merged into the branch before round 3 (cfe773679). These results are on the merged tree.
- **Blocking 1:** Amendment 2's focus bullet now says the code's rule.
- **Non-blocking 1:** `madeSet` keeps a change, or a take-out's card waiting for "Take", that is not its own (`c && c.kind !== 'new-set'`). Amendment 2's fifth bullet says so.
- **Non-blocking 2:** the ADR's count, its intro and its file lists are corrected.
- **Non-blocking 3:** the harness's dead `closest` answer is gone.

Round 3's 120 suites ran through the safe gate wrapper with no `ui/node_modules` linked. All passed: 2,084 cases passed, none failed, and 21 were skipped. `test/operations.test.js`'s own cases passed 51 of 51, and the registry check passed 6, with 1 skipped. Each part:
- the page suite 22 of 22;
- the lib suite 19 of 19;
- A12.16.a's dry-run suite 12 of 12;
- the firmware-safety story's suites.

WC16's new card page failed first for its reason (commit 882fd9c81): the card went at once, and focus fell to the page's body. WC16's toast check and WC17's held read pin what the code already did, and passed before the fix.

The UI builds with vite. Its CSS balances (4,358 `{` and `}`) and holds 145 `:is(`, as the merged tree did before the fix.

The fix wasn't rechecked in the browser. Its path needs the form folded away while create-set is held, and WC16 pins it. Round 3 asks round 4 to rerun the browser check on the merged build.
