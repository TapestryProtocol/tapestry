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

**Verdict:** PASS (round 2, 2026-12-22), with three non-blocking findings, all in wording. Round 1 gave one blocking and six non-blocking findings, and two design questions for David. See "Round 2 (2026-12-22)" near the end. The story was merged in #597 and looked at on staging: see "After the review: the merge, and the story on staging (2026-12-22)" at the end.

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

## Round 2 (2026-12-22)

**Diff:** `git diff ecddcfebf..b0468152d`, one commit on `A12.16.f-drag-and-drop`, 10 files, +254 −38. Staging has gained nothing since the branch took it in.

### Gates (round 2)

All on b0468152d, by the same means as round 1. The full `npm test` was not run, for the reason given there.

- [x] **143 of 143 suites exit 0.** The drag lib suite gives 16 passed and the drag suite 21.
- [x] The operations suite: 51 passed, 0 failed. The registry check: 6 passed, 0 failed.
- [x] The UI builds, with 4,376 braces each way and 145 `:is(`.
- [x] `bash scripts/harness-lint.sh`: clean (0 violations).
- [x] **Round 1's 35 deliberate breaks, on the fixed code:** 34 caught, the one round 1 missed among them. The last edits a line the fixes rewrote, so it could not be applied. The same break on the new line is one of the Implementer's fourteen, all caught.

### Browser check (round 2)

On the scratch stack with the new build, in headless Chromium. Every name was taken out of the graph's answers in the browser: each set, element and concept, the open concept too. No change reached the graph.

| Probe | Result |
|---|---|
| Both choosers opened, a move picked, a take-out with its dry run, "New set" | The page stands, and no text reads "null" or "undefined". |
| A drag with Indoor selected, with the superset's row, with two sets selected, and with firmware's locks | Each line reads in full. The first sends a move and the next two an add. The locked one sends nothing. |

The Implementer's before-and-after checks of round 1's faults are in the test plan. I looked at the npub's line in the new build: it wraps inside its box.

### Independent check (round 2)

A Reviewer subagent that had not written the fixes read them without my notes. It gave PASS and the three findings below. Its own runs agree with mine: 102 suites, 17 breaks, all caught, and a page rendered with nothing named under five lock states. I checked each of its findings in the code, and ran 2 and 3.

### Round 1's findings

| Finding | State |
|---|---|
| Blocking 1, a set with no name | Fixed at its cause, `inWords` (`src/lib/explorerSetsWorkspace.js:402`), and held by DL13 and WD19 |
| Non-blocking 1, a long name | Fixed, WD17 |
| Non-blocking 2, the block grows | Recorded in Amendment 1, with the faults in findings 1 and 2 below |
| Non-blocking 3, a lock that lifts | Fixed, WD16 |
| Non-blocking 4, three breaks not caught | Fixed: WD3, WD8 and WD16 |
| Non-blocking 5, an event's target | Fixed, WD20 |
| Non-blocking 6, a tag's hint | Fixed, DL13 and WD19 |
| For David, 1 and 2 | In `ledger/2026-12-22-sets-drag-design-points.md`, with a third point |

### Findings (round 2)

**Blocking:** none.

**Non-blocking:**
1. **`ui/src/pages/explorer/SetDropTree.jsx:24-25`**: the header still says "the rows never move under the pointer". Amendment 1 and `dragLines`' comment now say they can.
2. **ADR 0005, Amendment 1, second bullet**, which David is to ratify, is wrong in two places:
   - It says the block may only grow. When a lock lifts, its reason leaves the hidden lines and the block shrinks. For firmware's lock the longest line goes from 151 to 92 characters.
   - It says a late lock needs the graph to change. Firmware's lock follows the safety switch, so turning safety on elsewhere is enough.
3. **ADR 0005, Amendment 1, first bullet**: it says the toasts read X84 for a set with no name. One doesn't. When a take-out leaves a second set that has no name, CH434 and the card print that set's key (`src/lib/explorerSetsWorkspace.js:551`). That is story 4's, already on staging, and rare. Suggestion: narrow the sentence and leave the code.

**Harness friction:** none.

### Still open

- Safari's edge scrolling has no result by hand. It worked in round 1's simulation.
- B7, the look on staging, is for after the merge.
- Amendment 1 waits for David's word.

### Verdict (round 2)

**PASS**

Every acceptance criterion is met, and AC3's and AC6's exceptions from round 1 are closed. The three findings are in a comment and in the ADR's text. I suggest correcting them before the build PR, since David is asked to ratify that text.

**After the verdict (2026-12-22).** David asked for the three findings to be fixed before the build PR. They are, in comments and in Amendment 1's text alone, so there is no round 3. Finding 2 was itself too narrow: the block also changes height when a reread shows that the element has left the selected set or joined it (the longest line goes from 92 to 121 characters). The text now says so. The 60 suites that render the page pass. David then ratified Amendment 1.

**Completion detection:** the book `concept-sets-workspace` is not complete. This story has still to merge, and Loom A12.16.g is not settled.

## After the review: the merge, and the story on staging (2026-12-22)

### The merge

- **#597 merged at bd22f4128 as e5c400ff3** (21:57:59 UTC), at David's word. CI run 51178068808 passed every check on its first run, and staging's deploy-safety check said safe on its first try.
- **Staging had gained only #595,** which adds records and touches none of this story's files, so it was not merged in first.
- **The `deploy-staging.yml` run 51180443414** succeeded in 2 min 19 s. Staging answered one request with a 502 just after it, then six in a row with a 200.
- **It serves `index-ThaYFg3V.js` and `index-Do47Hhax.css`,** the names the local build of b0468152d gave. Only comments and documents changed between that build and the merge.

### On staging (test plan B7)

B7 is a look only, since staging's graph is shared. It was made in Chrome, signed in with an account that may change the graph. **Firmware safety was off there, at David's choice,** so firmware's own memberships could have been changed. Nothing was dropped, and no change control was pressed. During the drags the tab was set to refuse any request but a read. Every request it sent was a GET, and each answered 200.

The two drags were made by script: a dragstart, a dragover on each row with and without {alt}, then a dragend. All were on json data type (8 elements).

| Drag | What showed |
|---|---|
| "array", with the superset selected | Six rows can be dragged: the elements outside "numeric json data types". That set takes an add, and a move with {alt} held, and shows the dashed edge. "No set but the superset" is muted. The superset takes neither. |
| "integer", with "numeric json data types" selected | Without {alt} every row is muted, and over the superset the line says "A drop on the superset changes nothing. Hold ⌥ as you drop to move integer up to it." With {alt} held the superset takes the move. |

- **Each drag sent one request,** the `list-element-moves` read. When it ended, the line emptied. For "array" the rows were read back too: none muted, no edge, and each in its first place.
- **The hint under "Sets"** gives CH401's words on dragging.
- **"Move out of numeric json data types…" shows** on integer and number. It didn't on story 4's look, when safety was on. Their tags still have no ×: a take-out would leave them in no concept.
- **The rows went down 104 px as the "array" drag began,** since this superset's long name makes the line long. That is the first point in `ledger/2026-12-22-sets-drag-design-points.md`, and more than the 64 px measured on the scratch stack.

**Not checked on staging:**
- any drop, which the scratch stack covers;
- a drag by hand;
- any other concept, a lock's reason in the line, the widths, Light, and Safari.

Safari's edge scrolling still has no result by hand anywhere.

**Completion detection:** the book `concept-sets-workspace` is still not complete. All five of its story files are Done and merged into staging. What is left is Loom A12.16.g, which was folded into story 4 and is David's to retire.
