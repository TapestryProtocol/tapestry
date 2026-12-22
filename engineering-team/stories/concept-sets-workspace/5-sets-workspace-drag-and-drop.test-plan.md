# Test Plan: Story 5 — Drag and drop in the sets workspace

**Story:** `engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md`
**ADR:** `engineering-team/decisions/concept-sets-workspace/0005-sets-workspace-drag-and-drop.md`
**Date:** 2026-12-22

Every suite here is stack-free:
- The pure rules are tested by requiring `src/lib/explorerSetsWorkspace.js`.
- The page is mounted in Node on story 4's harness, over its fake graph, where a change applies and the next reads show it.
- The drag itself is `test/helpers/explorerDrag.js`, a stand-in for a browser's drag. No test here starts a real one: "Browser checks" and "David's hand check" cover what that leaves out.

Every expected string is read at run time from `product-team/guides/tapestry-explorer-design-words.md`, never typed into a test.

{alt} is "⌥" on a Mac and "Alt" elsewhere.

## Coverage map

Two suites are new, and three are amended:
- `test/tapestry-explorer-sets-workspace-drag-lib.test.js` (new): DL0 to DL13, DW1 and DM1. The pure rules, the words and the exports.
- `test/tapestry-explorer-sets-workspace-drag.test.js` (new): WD0 to WD20, the page in Node.
- `test/tapestry-explorer-sets-workspace.test.js` (story 3, amended): WP5.
- `test/tapestry-explorer-sets-workspace-changes-lib.test.js` and `test/tapestry-explorer-sets-workspace-changes.test.js` (story 4, amended): CW1, and what they share with the new suites.

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1 A row can be dragged only where a drop could work | WD1, WD2, WD17; DL1, DL9, DL11 | page, lib | page / unit |
| AC2 A drop adds | WD3; DL3, DL5 | page, lib | page / unit |
| AC3 A drop with {alt} held moves | WD4, WD13, WD19; DL2, DL3, DL5, DL10, DL13 | page, lib | page / unit |
| AC4 With nothing to move it out of, it adds and says so | WD5; DL2, DL5, DL12 | page, lib | page / unit |
| AC5 Sets that would not take the drop say so, and don't | WD7, WD8, WD17; DL3 to DL6 | page, lib | page / unit |
| AC6 The drag line says what a drop will do | WD6, WD9, WD10, WD17, WD19; DL4, DL7, DL8, DL13 | page, lib | page / unit |
| AC7 A drop saves the way a chooser's change does | WD3, WD4, WD11 | page | page |
| AC8 Nothing depends on dragging, every width, approved words | WD12; DL9, DW1; story 4's page suite, unchanged | page, lib | page / unit |
| ADR Decision 2 (what the browser is told, the deferral) | WD13, WD15; DL10 | page, lib | page / unit |
| ADR Decision 4 (one listener set, no needless render, Safari's edge scrolling) | WD14, WD16, WD18, WD20; DL11 | page, lib | page / unit |
| ADR Decision 6 (one read a drag, late answers, a row that leaves) | WD6, WD16; DL4 | page, lib | page / unit |

### `test/tapestry-explorer-sets-workspace-drag-lib.test.js`

The fixture is story 4's lib suite's: the concept pets, its sets and its twelve elements.

The ADR names these functions and lists their arguments in part. This suite pins the rest, in its header:
- `canDrag(element, selection, ctx)` gives true or false. `ctx` is story 4's with two more fields: `conceptKey`, which `moveChoices` needs, and `alt`, {alt}'s word.
- `dragFacts(element, selection, ctx, read)` gives `{ name, from, mode, reason, adds, moves, read }`. `read` is null, or `{ state, data }` with `state` one of `reading`, `in` and `failed`.
- `dropKind(facts, row, alt)` gives `add`, `add-not-moved`, `move` or null.
- `dragMuted(facts, row, alt, selected)` gives true or false.
- `dragLine(facts, alt, overSuperset)` gives `[{ text, bold }]`, and `dragLines(facts)` a list of those.
- `altHeld(event, vendor)`, `altWord(platform)` and `edgeStep(y, top, bottom)`.
- `changeToast` reads `ctx.asked`.

What the cases hold beyond their criterion:
- **DL5** runs the ADR's table over every row of the outline for each mode, so a kind of row the table forgets shows.
- **DL8** holds that no line leaves `dragLines` when the read comes in. If one did, the block could shrink and the rows would move under the pointer.
- **DL9** goes over every element, selection and lock, and holds that the drag and story 4's choosers agree. A drop never does what no control offers.

### `test/tapestry-explorer-sets-workspace-drag.test.js`

The header lists what each case holds. Three choices in it go past the ADR's text, for the Implementer:
- **WD14** pins `window.scrollBy` for Safari's scrolling of the window.
- **WD9** pins that the drag line's region is one element for the whole visit, there and empty before any drag. A region that arrives with its words may not be read out.
- **WD17** reads the styles against the rendered page: which rule reaches which row. It doesn't measure colors.

`test/helpers/explorerDrag.js` names the browser rules it follows in its header. WD0 tests the stand-in itself, on a scene of its own, so a wrong stand-in shows as WD0 and not as a page case.

### The amended suites

- **WP5 (story 3)** held that nothing in the workspace drags, and pinned CH401 without its third form. It now holds that nothing drags but an element's row, and takes CH401's second form alone or followed by its third.
- **CW1 (story 4)** held that CH432 and CH453 were not in `WORDS`. That line is gone, since this story adds them.
- Both of story 4's suites now export `helpers` for the new ones. Its page suite can also be told which browser the page is in (`vendor`). No case of theirs changed otherwise.

### `test/helpers/jsxRender.js`, made faster

The helper transpiled every file of the page again at each mount. It now keeps each file's output while the file's text stays the same.
- Story 4's page suite went from 27 s to 3 s here, and the new page suite from 39 s to under 7 s. That matters in CI, whose runners vary widely in speed.
- It touches no case. All 58 other suites that use the helper or test this workspace pass with it (see "Verification").

## Edge cases

- [x] A set in several places, and another concept's set in the outline (DL5, WD3, WD7).
- [x] A press on a control, a filter box, a chooser's own text and a refusal panel (WD1).
- [x] A drag of selected text, of a link, of a file, and of a row from another window (WD1, WD8).
- [x] {alt} pressed after the drag began, let go before the drop, and held with ⌘ (WD4, WD13).
- [x] A move's read that fails, comes late, is refused, or comes back for a drag that has ended (WD6, WD9, WD11).
- [x] A move the graph refuses for good, and then the next drag of the same row (WD11).
- [x] A reread during a drag: the row leaves the list, the element is gone, and the element comes back afterwards (WD16).
- [x] A drag that ends before its first timer, and one whose `dragend` never comes (WD15, WD16).
- [x] An element whose name holds "**", and one with no name (DL7).
- [x] Concept Graph API unavailable: not applicable. The page reads the graph operations, faked here.
- [ ] A reader who doesn't write: the Explorer renders only for the owner or an admin, as in story 4, so WD1 and WD2 reach it only through the harness's guest role, and DL1 through `ctx.writes`.
- [ ] What no test in Node can hold: see "Browser checks" and "David's hand check".

## Test infrastructure

- **Runner.** Each suite's own, as the Explorer suites run: `run()` exported, `node test/<file>`. Both new suites are registered in `test/registry.js` after story 4's.
- **No live stack and no firmware precondition.** On this Mac every suite runs through the safe gate wrapper. Never the full `npm test`: it writes to the agent-memory instance.
- **Fixtures** are story 4's: its lib suite's concept, and `changeWorld()` for the page.
- **Run time** here: under 1 s for the lib suite, about 7 s for the page suite against a build that passes.

## How to run

```
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-drag-lib.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-drag.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-changes-lib.test.js
zsh /private/tmp/claude-501/s/869736684438/scratchpad/safe/safe-run.sh test/tapestry-explorer-sets-workspace-changes.test.js
```

CI runs everything through the registry.

## Browser checks (before Review, on a scratch stack)

The changes write, so they are checked on a scratch stack, never on the local agent-memory instance. Read the scratch-slot note first: one slot, shared by sibling sessions.

Headless Chromium, with Playwright's drags. Those don't go through macOS, so they can't show how ⌥ behaves. WebKit needs David's yes to download.
- **B1, each kind of drop against a real graph:** an add, a move, a move up to the superset, CH432's add, and a refused move. After each, check the counts and the list against a fresh read, and the change entry: one change for a move.
- **B2, nothing moves under the pointer:** a tree row's place stays the same while the line goes through every form it can show. Before any drag the empty region has no height.
- **B3, the cursor:** a grab hand over a row and its name, and the ordinary one over its controls, an open chooser's card and a panel.
- **B4, firmware's locks:** with safety on, a drag of a firmware element with {alt} held mutes every set and gives CH450's reason.
- **B5, Light and Dark:** the line, the muted rows, a selected row and the edge.
- **B6, the widths:** 1440, 1023 and 760 px. No sideways scroll at 760 px, during a drag too.
- **B7, on staging after the merge,** a look only: a drag started and let go outside the tree, which changes nothing.

## David's hand check (before Review, on the scratch stack)

Only a person's hand makes a real macOS drag, and the two browsers report ⌥ differently. A few minutes in all, in Chrome and then in Safari:
1. A plain drop on a set adds.
2. A drop with ⌥ pressed after the drag began moves.
3. A drop with ⌥ held, then let go before the drop, adds.
4. In Safari only: a drag held at the tree's lower edge scrolls it.

Not covered by anyone: Firefox, which isn't on this Mac, and Windows and Linux. There {alt} rests on what those browsers document, and WD13's stand-in for Windows.

Nor does a test hold that moving over the tree redraws the tree alone, and not the list beside it. WD18 holds the nearer half: nothing renders while the row and the key stay the same.

## Results (Implementation, 2026-12-22)

On a scratch stack, against a real graph. The scripted checks ran on the build of 71f738ccf, before staging was merged in. The hand check ran on the merged build of d969019ef, except Duke's plain drop, which was on the first.

| Check | Result |
|---|---|
| B1, each kind of drop | Pass. An add, a move, a move up to the superset, CH432's add, and a move refused because the membership had gone (409). The lists read back right, and a move left one change entry, with both halves. |
| B2, nothing moves under the pointer | Pass. The rows kept one place, net of scrolling, and the block one height (56 px) through three of the line's forms. With no drag the region is 0 px high. |
| B3, the cursor | Pass over a row, its name, its controls and an open chooser, where text can still be selected. A panel's cursor was not looked at. |
| B4, firmware's locks | Pass, with "nostr relay". With {alt} held every set but the selected one is muted, and the line gives CH450's reason. |
| B5, Light and Dark | Pass for the line, the muted rows and the edge. |
| B6, the widths | Pass at 1440, 1023 and 760 px: no sideways scroll, before or during a drag. |
| B7, on staging | Pass, after #597 merged. Two drags started and cancelled by script, on json data type, with no change made. The record is at the end of the story's review. |

David's hand check, each drop read back from the requests it sent:

| Drag | Chrome 159 | Safari 27.0.1 |
|---|---|---|
| 1. A plain drop adds | Pass (Duke) | Pass (Finn) |
| 2. ⌥ pressed after the drag began moves | Pass (Ada) | Pass (Cleo) |
| 3. ⌥ let go before the drop adds | Pass (Ben) | Pass (Ella) |
| 4. A drag at the tree's lower edge scrolls it | Not needed | Not reported |

**For Review:**
- **A move that turned into an add looked like a bug.** David's first four ⌥ drags in Chrome only added, because no single set holding Ada was selected. That is AC4, and by the design both the drag line and the toast say so. It still read as a fault.
- **One deliberate break isn't caught.** The build was broken in 35 ways and the suites caught 34. The other removes `SetDropTree.jsx`'s check that a drag is an element's row, while one is still held.

### After review round 1's fixes (2026-12-22)

The tests came first. DL13, WD19 and WD20 are new, and WD3, WD8, WD16 and WD17 hold more:

| Finding | Test | Before the fixes |
|---|---|---|
| Blocking 1, a set with no name | DL13, WD19 | `explorerWords.fill: no value for {set}` |
| Non-blocking 1, a long name | WD17 | no `overflow-wrap` on the line |
| Non-blocking 2, the block grows | none: the ADR's Amendment 1 and the comments in the code now say so | |
| Non-blocking 3, a lock that lifts | WD16 | the line stays on "Checking where Luna can move…" |
| Non-blocking 4, three breaks no test caught | WD3 (the tree filtered), WD8 (a file whose app allows a copy), WD16 (the next drag) | passes, and catches its break |
| Non-blocking 5, an event's target | WD20 | `e.target.closest is not a function` |
| Non-blocking 6, a tag's hint | DL13, WD19 | as Blocking 1 |

WD8's file had passed for the wrong reason. The stand-in's file allowed "all", which the page's own check for a copy turns away, so the check of the drag's type was never reached.

- **The suites:** drag-lib 16 passed, drag 21 passed. All 143 suites that render the page or touch what changed exit 0, one of them run alone. The operations suite gives 51 passed, and the registry's 6.
- **Fourteen deliberate breaks,** each fix undone and the three gaps above among them: all caught.
- **In a browser,** on the scratch stack, with headless Chromium on the new build. Answers were altered in the browser, and no change reached the graph:

| Probe | Before | After |
|---|---|---|
| The superset has no name, Bo dragged | 18 rows, then none | 18 rows throughout, and an {alt} drop sends the move |
| Indoor has no name and is selected | the page is down | 18 rows, and an {alt} drop sends the move |
| An element named by an npub | the line 498 px wide in a box of 326 px | 302 px, on four lines |
| `dragover` with a text node as its target | throws | taken, as on the element |
| `dragover` with the document as its target | throws | not taken |

B2 was run again and passes. David's hand check was on the build before these fixes. They don't touch how the key is read or what a drop on a named set sends.

## Verification

### The new tests fail with the current code, each for the reason it names

Confirmed on 2026-12-22, on the code of 74e95d3ba (the story and ADR commits on `A12.16.f-drag-and-drop`, cut from staging at ed7195aa7), with this plan's test changes. Every suite ran through the safe gate wrapper. Each FAIL line is shortened to its first message.

```
$ safe-run.sh test/tapestry-explorer-sets-workspace-drag-lib.test.js
  PASS  DL0: the fixture
  FAIL  DL1: explorerSetsWorkspace.js exports no function canDrag (… Decision 1)
  FAIL  DL2, DL3, DL4, DL9: … exports no function dragFacts (… Decision 3)
  FAIL  DL5: … exports no function dropKind (… Decision 3)
  FAIL  DL6: … exports no function dragMuted (… Decision 3)
  FAIL  DL7: … exports no function dragLine (… Decision 3)
  FAIL  DL8: … exports no function dragLines (… Decision 3)
  FAIL  DL10: … exports no function altHeld (… Decision 2)
  FAIL  DL11: … exports no function edgeStep (… Decision 4)
  FAIL  DL12: added, asked as a move: "**Saved.** Echo is now an element of Indoor. It was added, not moved: …" (CH432) …
  FAIL  DW1: CH432: missing, want "**Saved.** {name} is now an element of {set}. It was added, not moved: …"; CH453: …
  FAIL  DM1: exports canDrag; exports dragFacts; exports dropKind; … names ADR concept-sets-workspace/0005 …
  1 passed, 14 failed

$ safe-run.sh test/tapestry-explorer-sets-workspace-drag.test.js
  PASS  WD0: the drag's stand-in
  FAIL  WD2: mac: the caption reads "The sets of the concept pets, … Drag an element …"
  FAIL  WD1, WD3 to WD18: Milo's (or Luna's) row can be dragged (… Decision 1); nothing there drags
  1 passed, 18 failed
```

Seventeen page cases stop at the same first step, since no row can be dragged yet. So this run alone doesn't show that their later checks are right. The next part does.

### The tests were tried on a throwaway build

To find mistakes in the tests before Implementation, I wrote a rough build of the ADR in a copy of the code outside the repo, and ran the suites on it. None of it is in this branch, and the Implementer starts from the failing tests.
- **All five suites pass on it:** the two new ones (15 and 19), story 3's page suite (17) and story 4's two (19 and 22).
- **34 deliberate breaks of that build are each caught by at least one new test.** Among them: reading `altKey` in Safari, changing the page inside `dragstart`, asking for `move` instead of `copy`, following a late answer, and showing the edge at every place of a set.
- **It found mistakes in the tests, now fixed:** an expected focus in WD4 that was wrong, and in WD16 no check that an ended drag stays ended when its element comes back.

### Nothing else changed

With the current code, the 58 other suites that use `test/helpers/jsxRender.js` or test this workspace pass, 60 run and only the two new ones failing. That includes the three amended ones. The registry's own check passes too (6 passed, 0 failed).
