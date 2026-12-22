# ADR 0005: The sets workspace's drag and drop: the browser's own drag, its rules in one pure place, and each drop sent as story 4's change

**Status:** Accepted (by David, 2026-12-22, with its two departures)
**Date:** 2026-12-22
**Story:** `engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md`
**Amends:** `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md`
- Decision 4: `add` and `move` take a third, optional argument (Decision 5 here).
- Decision 6: the add's toast gains CH432.
- Decision 9: a change that no control started puts focus on the row's name.

## Context

The story lets the owner and the admins drag an element's row onto a set in the tree. A drop adds the element to that set (AC2). A drop with {alt} held moves it there out of the selected set (AC3), or adds it and says so when there is nothing to move it out of (AC4). Sets that won't take the drop are muted (AC5), and a line over the tree says what a drop will do (AC6). A drop saves as story 4's choosers do (AC7), and every drag has its chooser (AC8). {alt} is "⌥" on a Mac and "Alt" elsewhere.

What the code has today (staging ed7195aa7):

- **The change is built.** `useWorkspaceChange.js` holds the workspace's one change. `add(element, set)` and `move(element, from, to)` (`:155-169`) send it, read it back, show the toast or panel and move focus. Both name the control that started them, `add` or `move`, which focus returns to.
- **The rules are pure**, in `src/lib/explorerSetsWorkspace.js`:
  - `rowControls` says whether a row offers an add or a move, and from which set;
  - `addChoices` lists the sets an add can go to;
  - `moveChoices` reads where `list-element-moves` says a move can go;
  - `tagFacts` turns a lock's code into CH450's sentence.
- **The tree** is `SetOutline.jsx`, which draws `outlineRows`. Each row has a `place`, unique in the tree, and a `key`, the set's.
- **The list** is `SetsList.jsx`. Past 200 rows, only the rows near the view exist in the page (Virtuoso). An open chooser stands inside its row, with a filter box.
- **`MoveOutChooser.jsx`** reads `list-element-moves` when it opens.
- **The render helper of the tests** has no DOM. Rules reach it only as plain functions, and handlers only as props.

**What browsers do.** A small page tried in headless Chromium on 2026-12-22 showed:

| Case | What happened |
|---|---|
| {alt} pressed and let go during a drag | `altKey` on `dragover` followed it each time, and the `drop` had it |
| the page's layout changes inside `dragstart` | the drag ended at once; changed just after, it went on |
| the dragged row leaves the page | no `dragend` reached the document |
| a press on a button in a draggable row | it dragged the row |
| a press in a text box in a draggable row | it dragged the row, and the text could not be selected |
| the same, with the row's `draggable` turned off as the press began | nothing dragged, and the text was selected |
| a drop on a text box, with `text/plain` in the drag | the text was typed into the box; with a type of the page's own, nothing was |
| the drag held near the lower edge of a scroll box, or the wheel turned | the box scrolled |
| a press on a link in the row | it dragged the link's address; with `draggable="false"` on the link, it dragged the row |

That tool sends the page its drag events without macOS taking part. What a real drag does was read in the browsers' own source and bug trackers on the same day:

- **⌥ on a Mac narrows a drag to "copy".** In Chrome and Safari a drop that asks for `move` while ⌥ is held never arrives. One that asks for `copy` arrives with ⌥ and without it. With ⌘ held, `copy` is the one refused. ([Apple, draggingSourceOperationMask](https://developer.apple.com/documentation/appkit/nsdragginginfo/draggingsourceoperationmask); Blink's and WebKit's `DragController.cpp`.)
- **Safari's `altKey` is wrong during a drag.** It keeps the value from before the drag, and can carry a wrong one into the next. The bug is open and was seen again in Safari 26.4. `dataTransfer.effectAllowed` does follow the key there: a drag that allows `copyMove` reads `copy` while ⌥ is down. ([WebKit bug 202418](https://bugs.webkit.org/show_bug.cgi?id=202418).)
- **Chrome and Firefox** give the current `altKey`. One exception: Chrome on Linux under Wayland never reports it.
- **Scrolling near an edge** during a drag is built into Chrome and Firefox. Safari has it turned off (`AutoscrollForDragAndDropEnabled` in WebKit's `Settings.yaml`).
- **A row that has left the page** still gets its own `dragend`, by the browsers' source, but the document doesn't hear it.

**Concepts.** None changes. No operation, schema or firmware file changes.

## Options considered

### Option A — The browser's own drag, with the rules in the workspace's pure module

Rows are `draggable`. One hook holds which element is dragged and the one read. One component around the tree listens for the drag, draws the line and marks the rows. New pure functions say what a drop on a row would do, what the line reads and which rows are muted. The drop calls story 4's `add` or `move`.

- Pros: it is the design's own ("the browser's own drag image is the only motion"). Nothing is added to the page's dependencies. Every rule is tested without a browser.
- Cons: browsers differ in the details, Safari most (Context). A real drag on macOS can't be driven by the tools here, so one check is by hand.

### Option B — A drag made from pointer events

The page follows the pointer itself, draws its own drag image and finds the row under it.

- Pros: one behavior in every browser, Safari included. Keys arrive as ordinary key events. It could work by touch.
- Cons: the page must draw and move the image, which the design rules out. It must also build scrolling at the edges, Esc and text selection. The story leaves touch out.

### Option C — A drag library

- Pros: the differences between browsers are someone else's.
- Cons: a new dependency for one screen, and the rules, the line and the muting are still ours to write.

## Decision

We chose **Option A**. The design asks for the browser's drag, the change behind a drop is already built, and what remains is rules, which the tests can hold in full.

### Decision 1 — What can be dragged, and from where

- **A row is draggable** when `canDrag(element, selection, ctx)` holds and the workspace can take a drop. `canDrag` is `rowControls(...)` offering an add or a move. The workspace can take one while the tree stands (not folded), `writes` and `places` are in, and no change is going (`change.busy`). An open take-out card doesn't stop a drag, as it doesn't stop a chooser.
- **The draggable box** is `.explorer-set-list-row`, not what stands under it, so a panel's words can still be selected. Its cursor is `grab`; a control keeps its own.
- **A press on a control drags nothing.** As the press begins (`pointerdown`), the row's `draggable` is set from where it landed: off on a button, an input or anything in an open chooser, on elsewhere. So text in the chooser's filter box can still be selected with the mouse.
- **The row's name** is a link. It takes `draggable={false}`, so a drag that starts on it drags the row. A click still opens the element's page (Departure 1).
- **`dragstart`** goes on only when its target is the row itself.

### Decision 2 — What the browser is told

- The drag carries one item, of the type `application/x-tapestry-element`, with the element's key. It carries no text, so dropping it on the filter box types nothing. The element itself is held by the hook. The tree takes a drag only when an element is held and the drag's `types` name this type, so a link, a file or a row of another window is never taken.
- **`effectAllowed` is `copyMove`, and `dropEffect` is always `copy`,** for an add and for a move. `copy` is the only effect that Chrome and Safari take on a Mac both with ⌥ and without. So the pointer's badge can be a "+" during a move. The line says what the drop does.
- **Whether {alt} is held** is `altHeld(event, vendor)`, pure:
  - in WebKit (`navigator.vendor` begins with "Apple"), `effectAllowed === 'copy'`, and `altKey` is not read;
  - elsewhere, `altKey`.

  Where a browser can't report the key, the drag only ever adds, and the line says so. That error leaves every set as it was but the one dropped on.
- **With ⌘ held** on a Mac the browser refuses the drop. The row then shows no dashed edge: an event whose `effectAllowed` has no copy in it is taken by no row.
- Everything the drag changes on the page is put off with `setTimeout(…, 0)` from `dragstart`: the line and the muting. Changed at once, they can end the drag in Safari, and in Chrome before version 152.

### Decision 3 — One place says what a drop does

New pure functions in `src/lib/explorerSetsWorkspace.js`:

**`dragFacts(element, selection, ctx, read)`** works out, for one drag:
- `name`, the element's;
- `from`, `{ key, name }`: the one selected set, or the superset when its row or the no-set row is selected, if that set holds the element directly; else null;
- `mode`, what {alt} means for this drag:
  - `add` when `from` is null (AC4);
  - `locked` when that membership refuses a move: its `moveRefused`, a code in `gone`, the read's own refusal of the move, or a set that isn't the concept's own;
  - `move` otherwise;
- `reason`, for `locked`: CH450's sentence by the code, as the tag's hint words it (`tagFacts`' tables): the fifth form for another concept's set, the last for any other code;
- `adds`, the keys a plain drop goes to: `addChoices`, or none when `addRefused` isn't null;
- `moves`, the keys a move goes to: while the read is out or has failed, the superset and the concept's own sets less `from`; once in, those of them that `moveChoices` lists;
- `read`: `reading`, `in` or `failed`.

**`dropKind(facts, row, alt)`** gives `add`, `add-not-moved`, `move` or null, for a row of the tree:

| | without {alt} | {alt}, `add` | {alt}, `move` | {alt}, `locked` |
|---|---|---|---|---|
| the no-set row | null | null | null | null |
| the superset's row | null | null | `move` when in `moves` | null |
| a set's row | `add` when in `adds` | `add-not-moved` when in `adds` | `move` when in `moves` | null |

**`dragMuted(facts, row, alt, selected)`**: `dropKind` is null and the row isn't selected. A selected row keeps its text on its tint.

**`dragLine(facts, alt, overSuperset)`** gives the line as parts:

| Case | The line |
|---|---|
| without {alt}, over the superset's row, `mode` is `move` and the superset is in `moves` | CH453's fourth form |
| without {alt}, anywhere else | CH453's first form, then its sixth |
| {alt}, `add` | its third form, then its sixth |
| {alt}, `locked` | `reason`, then its seventh |
| {alt}, `move`, reading | CH424's first form |
| {alt}, `move`, failed | its fifth form |
| {alt}, `move`, in | its second form, then its seventh |

The sixth and seventh forms always follow, since the no-set row, at least, never takes a drop.

**`dragLines(facts)`** gives every line this drag could show, for Decision 4.

`rowControls` is written over the same `from` and lock that `dragFacts` uses, so the choosers and the drag can't disagree.

### Decision 4 — The tree while a drag goes

A new component, `SetDropTree.jsx`, wraps `SetOutline` and stands where it stood. It alone holds {alt} and the row under the pointer, so moving over the tree redraws the tree and not the list.

- **While a drag goes** it listens on the document:
  - `dragover` reads the key (Decision 2) and finds the row by `closest('[data-set-place]')`. It allows the drop (`preventDefault`) only where `dropKind` isn't null. It changes state only when {alt} or the row did.
  - `drop` reads the key and the row again from its own event, ends the drag, then sends what `dropKind` says (Decision 5). Off a row that takes it, nothing is sent.
  - `dragend` ends the drag. `useSetDrag` listens for it on the dragged row itself, since a row that has left the page is heard nowhere else (Context). Should a browser miss it, the next press anywhere ends the drag.

  A browser sends `dragover` over the whole page and goes on sending it while the pointer rests, so the line follows the key wherever the pointer is.
- **The line** stands between the tree card's head and the filter box: `body-small` in `--text-body` on `--surface-muted` (the guide allows no muted text there), with the drawing's `--space-2` and `--space-3` inside and `--radius-lg`. Its live region (`role="status"`, polite) is on the page before any drag, empty and with no height, so a screen reader hears the first words.
- **The rows don't move while the drag goes.** The lines differ in length, and pressing {alt} over a set would push the tree down and put another set under the pointer. So from its start the block is as high as the tallest line this drag can show: `dragLines` are laid in the same grid cell, hidden (`visibility: hidden`, `aria-hidden`), and only the live line shows.
- **A row** takes `explorer-set-row-muted` when muted: its name and count in `--text-muted`. The row under the pointer takes `explorer-set-row-target` when it takes the drop: `outline: var(--line-2) dashed var(--text-link)`, drawn inside the row's box by a negative offset, so nothing moves. Muting goes by the set, so each place of a set is muted. The edge goes by the place, so only the row pointed at has it.
- **Reaching a row out of view.** Chrome and Firefox scroll by themselves near an edge. For Safari only, `dragover` does it: within 20 px of the top or bottom of the tree's scroll box the box scrolls a step, and within 20 px of the window's top or bottom the window does. `edgeStep(y, top, bottom)`, pure, gives the step. Without it, under 1024 px in Safari, a row low in the list couldn't reach the tree above it.

### Decision 5 — The drop is story 4's change

- **`add(element, set, { control, asked })`** and **`move(element, from, to, { control })`** in `useWorkspaceChange.js`. Unset, `control` is `add` or `move`, as today. A drop passes `control: 'drop'`, and `asked: 'move'` for `add-not-moved`. "Try again" sends the same again, with the same options.
- **A move is one `move-element { node, from, to }`,** never a take-out and an add. ADR 0004's design guard names this drop.
- **CH432** is the add's toast when `asked` is `move` and the answer is `added`. `already-element` still reads CH433.
- **Focus** after a `drop`: the row's name, else the list's title. `SetsWorkspace`'s target answers so for this control without looking for a button.
- **A refusal** shows its panel under the row, as a chooser's does. "Add {name} to {to}" is an ordinary add. A refusal that hides the move puts it in `gone`, and the next drag of that element is then `locked`, with its reason.

### Decision 6 — The read of where the element can move

A new hook, `useSetDrag.js`, in `SetsWorkspace`, holds the element dragged and the read. It gives the list each row's props and the tree its facts.

- It reads `list-element-moves { node }` once, as the drag starts, with `readPageResult` as `MoveOutChooser` does, and only when the drag's `mode` is `move`. In the other two modes the answer would decide nothing.
- An answer for a drag that has ended is dropped. A refused sign-in goes to `onReadStatus`, as in the chooser.
- `not-in-from` (another change came first) counts as a failed read: nothing is muted for it, the line says a move may be refused, and the drop's panel (CH442) reads the lists again.
- Any other refusal makes the drag `locked`, by its code.
- The element's facts come from the latest elements read by its key. If it is gone from there, the drag ends.

### Departures from the story, ratified by David at this ADR's gate on 2026-12-22

1. **The name drags the row too.** The design and AC1 say a row is dragged "by any part that is not a control", and the name is a link. A drag that starts on a link drags the link's address: the line would not show, nothing would be muted and the drop would do nothing. The name is the likeliest thing to grab, so this ADR makes it drag the row. What is lost is dragging the link itself out of this list, to the tab bar for example. A click and a ⌘- or Ctrl-click still open it.
2. **The read goes only for a drag that could move.** AC6 says the graph is asked once for each drag. Decision 6 leaves the read out where its answer would decide nothing. Nothing on the page differs.

### Amendment 1 — What review round 1's fixes settled (2026-12-22; for David to ratify at the gate that ends the fixes)

Review round 1 found three cases this ADR had not decided (`engineering-team/reviews/concept-sets-workspace/5-sets-workspace-drag-and-drop.md`, Blocking 1 and Non-blocking 2, 3 and 6). Round 2 corrected the first two entries below.

- **A set, an element or another concept with no name reads "no name of its own" (X84)** in the drag line, a chooser's label and a tag's hint (Decision 3), as it does in the tree and the list, and for the set a toast is about. `explorerWords.fill` throws on a null, which brought the page down. The tag's hint is ADR 0004 Decision 8's, and it had the same fault. One place still differs: when a take-out leaves other sets too, its card and its toast (CH434) give the key of any that has no name. That is ADR 0004 Decision 6's, and unchanged.
- **The line's block may change height when what a move can do changes during the drag** (Decision 4). `dragLines` holds every line the drag can show from what is known then. Three things change that: a lock comes, from the read or a reread; a reread lifts a lock; or a reread shows that the element has left the selected set or joined it. The drag then has other lines, some longer and some shorter, and the rows move down or up with the block. Keeping room for the longest line, a lock's reason, in every drag would cost about 40 px each time. The case is rare: the graph, or firmware's safety switch, has to change after the list was read.
- **A lock that lifts during the drag** (Decision 6). A drag that starts locked asks nothing. When a reread then shows that the element can move, where it can move counts as a failed read: nothing is muted for it, the line says a move may be refused, and the drop moves. Decision 6's "once, as the drag starts" stands.

### States the story leaves open, decided here

- **A drag of an element that could only move** (the concept refuses every add): without {alt} every row is muted. The line keeps its first and sixth forms, and CH452 over the cards says why adds are refused.
- **The selected set that already holds the element** takes no plain drop and isn't muted, since it is selected. It shows no dashed edge, and the line's sixth form doesn't name it. The approved words have no form for that.
- **A row the filter box hides** takes no drop, as it isn't on the page. The filter stays as it is during a drag.
- **The reads come back during a drag** (the safety switch moved): the facts are worked out again from them, and the line and the muting follow.

## Consequences

- **It enables** AC1 to AC8 with no operation, no dependency and no new token.
- **A hand check is needed,** since no tool here makes a real macOS drag (Context). Before review, David makes a few drags on the scratch stack, in Chrome and in Safari, a couple of minutes in all: a plain drop, a drop with ⌥ pressed after the drag began, a drop with ⌥ let go before it, and, in Safari, a drag held at the tree's lower edge. The test plan words the steps. If one fails, Decision 2 or Decision 4's scrolling is what changes.
- **The Safari branch is a workaround.** When WebKit's bug is fixed, `altKey` would do everywhere. `altHeld`'s comment names the bug.
- **On a Mac, ⌥-drag means "copy" in the Finder, and here it means "move".** That is the approved design (decision 69 answers it with the line). The "+" by the pointer during an ⌥-drag agrees with the Finder and not with the move.
- **Firefox, Windows and Linux** are not checked: this Mac has none of them. In Firefox a drag that starts on the name with {alt} already held doesn't start. In Chrome under Wayland a drag only adds. Every move has its chooser.
- **Two suites pin the old state** and are the Tester's to re-aim: `test/tapestry-explorer-sets-workspace.test.js` (WP5, "nothing to drag" and no sentence about dragging) and `test/tapestry-explorer-sets-workspace-changes-lib.test.js` (CW1, CH432 and CH453 absent).
- **The guide gains lines, from the design side.** Engineering doesn't write into `product-team/`, so a ledger row carries them (`ledger/2026-12-22-sets-guide-drag-lines.md`): the locked line (CH450 in the drag line), the superset's row without {alt}, sets that already hold the element, when CH424 shows, and the name as a place to grab (Departure 1).
- **Firmware reinstall required?** No.

## Implementation notes

- `src/lib/explorerWords.js`: CH432 after CH431, and CH453 after CH452 as an array of its seven forms, each as the words file has it. The block's comment names this ADR.
- `src/lib/explorerSetsWorkspace.js`: `canDrag`, `dragFacts`, `dropKind`, `dragMuted`, `dragLine` and `dragLines` (Decision 3); `altHeld` (Decision 2) and `edgeStep` (Decision 4); and `altWord(platform)`, {alt}'s words, beside `modKey`. `changeToast` reads `ctx.asked`. The header comment names this ADR.
- `ui/src/pages/explorer/`:
  - `useSetDrag.js` (new): Decisions 1 and 6.
  - `SetDropTree.jsx` (new): Decision 4.
  - `SetsWorkspace.jsx`: holds `useSetDrag`; draws `SetDropTree` for `SetOutline`; adds CH401's third form to the caption when `writes`, `places` and `addRefused === null` hold; focus for `drop`.
  - `SetOutline.jsx`: `data-set-place` on each row, and one optional prop, `rowClass(row, selected)`. Unset, it draws as today. The count's hint is not touched.
  - `SetsList.jsx`: one optional prop, `dragProps(element)`, spread on `.explorer-set-list-row`; `draggable={false}` on the name.
  - `useWorkspaceChange.js`: Decision 5.
  - `explorer.css`: rules in story 4's block for the grab cursor, the line, the muted row and the target. Tokens only.
- `ui/vite.config.js` needs nothing: no new module under `src/lib`.
- Test-file changes belong to Phase 3.

No open PR changes these files but #570, a draft for test runs, which edits `src/lib/explorerWords.js` elsewhere.

## Out of scope

- Touch, dragging several elements, dragging a set, and dragging a tag out of a row.
- Opening a closed set by resting on it during a drag.
- The words for the selected set that already holds the element (above).
