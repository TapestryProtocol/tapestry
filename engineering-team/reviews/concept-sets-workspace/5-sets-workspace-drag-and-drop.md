# Review: Story 5 — The sets workspace's drag and drop

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff origin/staging...HEAD` (HEAD ba89035d9; staging at 512e7a4ad), 19 files, +2,499 −85:
- 540fde2cf: the failing tests and the test plan;
- 71f738ccf: the implementation, 9 files;
- d969019ef: staging merged in;
- ba89035d9: the browser and hand checks, recorded in the test plan.

The story and ADR reached staging before this, in #593.

**Story:** `engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.md` · **ADR:** `engineering-team/decisions/concept-sets-workspace/0005-sets-workspace-drag-and-drop.md` · **Test plan:** `engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.test-plan.md`

**Verdict:** CHANGES_REQUESTED (round 1, 2026-12-22): one blocking finding, six non-blocking, and two design questions for David.

## Quality gates (run by reviewer, not trusted)

On this Mac the whole-suite `npm test` writes to a live personal instance, so it was not run and there is no `gate:status` line. Instead I ran 143 suites one by one through the safe wrapper: every `test/tapestry-explorer-*.test.js`, every suite that renders through `test/helpers/jsxRender.js`, and the operation suites of the calls this page makes. All ran on ba89035d9.

- [x] **143 of 143 exit 0.** The ones this story writes or pins:

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/tapestry-explorer-sets-workspace-drag-lib.test.js` (DL, DW, DM) | 15 | 0 |
  | `test/tapestry-explorer-sets-workspace-drag.test.js` (WD0–WD18) | 19 | 0 |
  | `test/tapestry-explorer-sets-workspace.test.js` | 17 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 |
  | `test/tapestry-explorer-sets-workspace-changes.test.js` | 22 | 0 |
  | `test/tapestry-explorer-sets-workspace-changes-lib.test.js` | 19 | 0 |

- [x] The operations suite: 51 passed, 0 failed. The registry check: 6 passed, 0 failed.
- [x] **The UI builds** from the merged tree. The built CSS has 4,376 braces each way and 145 `:is(`, as before the story.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [ ] `npm run test:playwright`: not run. The browser checks stand in for it.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._

## Browser checks (this build on the scratch stack)

B1 to B6 and the hand check are in the test plan's "Results". Read again here, they hold, with the two gaps named there: Safari's edge scrolling has no result by hand, and B7 waits for the merge. I added these. Each altered an answer in the browser only, and none sent a change:

| Probe | Result |
|---|---|
| Safari's own branch in a real page: Chromium with `navigator.vendor` set to Apple's and `dragover` events made by hand | The outline scrolls 12 px an event near its edges, the window does near its own, and nothing scrolls in the middle. ⌥ and ⌘ are read as Decision 2 says. |
| The set links can't be read (500) | No row can be dragged, and the caption has no sentence about dragging. |
| The drag's own read answers 401 | The page says the reader is signed out, as elsewhere. |
| Another row's chooser is open | The drag works, and the chooser stays open until the drop. |
| The superset has no name | **The page goes down as the drag starts** (Blocking 1). |
| The read locks the drag after it began | The line grows from 56 to 96 px, and the tree's rows move down (Non-blocking 2). |
| An element named by an npub | The line runs past its box and is cut at the card's edge (Non-blocking 1). |
| Window heights 900, 800, 760 and 700 px | See "For David", 1. |

## Independent check

A Reviewer subagent that had not written the code read the same diff, with the paths and no conclusions of mine. It reported one blocking and six other findings. I checked each: Blocking 1, Non-blocking 1 and 4, and "For David" 1 by running them on the real page or on a copy of the code, and Non-blocking 3 by reading. Its Firefox point is one I had found too. Its unnamed-set fault is the one I had missed.

## Spec adherence

| Criterion | Tests | Verdict |
|---|---|---|
| AC1, what can be dragged | DL1, WD1, WD2, WD17 | Met |
| AC2, a drop adds | DL3, DL5, WD3 | Met. A drop while the tree is filtered has no test (Non-blocking 4) |
| AC3, {alt} moves | DL4, DL5, DL10, WD4, WD13 | Met, except where the set it would leave has no name (Blocking 1) |
| AC4, it adds and says so | DL5, DL12, WD5 | Met. See "For David", 2 |
| AC5, sets that take no drop | DL5, DL6, WD7, WD8 | Met. One part of WD8's ground isn't held (Non-blocking 4) |
| AC6, the drag line | DL7, DL8, WD6, WD9, WD10 | Met for ordinary names (Blocking 1, Non-blocking 1) |
| AC7, it saves as a chooser's change does | DL12, WD3, WD4, WD11 | Met |
| AC8, nothing depends on dragging | DW1, WD12 | Met |

- [x] No criterion is silently dropped.
- [x] No behavior is added that isn't in the story or the ADR.

## ADR adherence

- [x] The files changed are the ones the ADR names, with no new dependency, token or operation.
- [x] Decisions 1, 2, 3, 5 and 6 are built as written. `rowControls` and `dragFacts` share `moveSource`, as Decision 3 asks.
- [ ] Decision 4 has one departure: the line's block can grow during a drag (Non-blocking 2).
- [x] Both departures ratified at the ADR's gate are built as ratified.

## Concept-graph integrity

- [x] No concept, schema or firmware file changes, so no reinstall is needed.

## Things tests can't catch

- [x] No secrets, debug output or commented-out code.
- [x] A drop goes through story 4's change, which lets one change go at a time. A late answer to an ended drag is dropped.
- [ ] Error paths: a set with no name (Blocking 1).

## House rules and product guide

- [x] No new lint, typecheck or build tooling.
- [x] CH401, CH432 and CH453 are the words file's, held by DW1. The styles use tokens only.
- [x] The guide's five missing lines are in `ledger/2026-12-22-sets-guide-drag-lines.md`.

## Findings

### Blocking

1. **`src/lib/explorerSetsWorkspace.js:519`**: starting a drag brings the page down when the set the element would leave has no name.
   - **What happens:** `moveSource` gives `name: null`, `dragLines` fills `{set}` with it while the page renders, and `fill` throws. The reader gets React Router's "Unexpected Application Error!" in place of the Explorer.
   - **Seen** on the real page: with the superset's name null in the answers, the tree draws its 18 rows. A drag of Bo, which is directly in the superset, leaves none.
   - **How likely:** `list-sets` documents a null name for a set that has none, and the tree, the list and the toasts show the word X84 ("no name of its own") for it. None of the 165 sets of a fresh firmware install is unnamed, so it takes a set made elsewhere.
   - **What is new:** the superset's case. Staging draws that page and its choosers. A selected unnamed set of the concept's own is an older fault: `rowControls` throws for it on staging too (I ran staging's module), and the same line cures it.
   - **Asked change:** fall back to `WORDS.X84` there, and for `other.name` at `:805`. First add failing cases: a drag out of an unnamed superset, on the page and in the lib suite, and an unnamed own set, selected and dragged from. On a copy of the code, with the fallback in `moveSource` alone, the drag and change suites still pass.

### Non-blocking

1. **`ui/src/pages/explorer/explorer.css:3984`**: a long unbroken name, such as an npub, makes the drag line 498 px wide in a block of 326 px, and the card cuts it off. Suggestion: `overflow-wrap: anywhere`, as the names in both cards have.
2. **`src/lib/explorerSetsWorkspace.js:860`**: a read that locks the drag brings a line that was not among those reserved, so the block grows from 56 to 96 px and the rows move. Decision 4 and this function's comment both say they don't. It takes a lock that came after the list was read. Reserving that line in every drag would cost 40 px each time, so I suggest correcting the comment and naming the case in the ADR.
3. **`ui/src/pages/explorer/useSetDrag.js:52`**: the read goes only if the drag could move as it started. Should a lock lift during the drag, the line reads "Checking where {name} can move…" to its end, though nothing is being checked. The drop still sends the right move. Suggestion: treat a read that never went as one that failed.
4. **`test/tapestry-explorer-sets-workspace-drag.test.js`**: three breaks pass every suite:
   - `SetDropTree` ignoring the filter's text, so a set shown only by the filter takes no drop;
   - its state not cleared at a drag's end, so the next drag opens with the last one's {alt} and row;
   - no check that the drag is an element's row, while one is still held.
5. **`ui/src/pages/explorer/SetDropTree.jsx:56`**: `e.target.closest` throws when an event's target is a text node or the document. Firefox did that for `dragenter` until version 92 ([Mozilla bug 1709832](https://bugzilla.mozilla.org/show_bug.cgi?id=1709832)). I found nothing that says it does for `dragover` or `drop`. Suggestion: start from the parent element when the target isn't one.
6. **`src/lib/explorerSetsWorkspace.js:467`**, from story 4 and on staging: a tag's hint throws the same way when its set has no name. It has the same cause and cure as Blocking 1.

### For David

1. **During a drag the tree has little room left.** The line takes its height from the outline, as Decision 4 has it. On the scratch concept, with 18 sets and the filter box showing, at 1440 px wide:

   | Window height | Outline at rest | During a drag |
   |---|---|---|
   | 900 px | 217 px | 153 px |
   | 800, 760 and 700 px | 185 px | 121 px |

   With the outline at its top, the only whole rows in it during a drag are the superset's and the no-set row's. Neither takes a plain drop, so the reader scrolls to reach any set. This follows from the approved design, so it isn't a fault of the build.
2. **An add that read as a fault.** In the hand check, four ⌥ drags with no set selected only added. That is AC4, and the line and the toast both say so, yet it was taken for a bug. Clearer words, or more weight for them, are the design side's.

### Harness friction

1. None.

## Verdict

**CHANGES_REQUESTED** (round 1). Blocking 1 goes back to the Implementer, with its tests first. Non-blocking 1 to 6 are small and sit in the same files, so I suggest fixing them in the same pass.
