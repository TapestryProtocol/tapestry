# Review: Story 5 — Create a word's Atoms from its picture

**Reviewer:** Claude (acting as Reviewer), with an independent read by a second reviewer that was given the code and not the Implementer's view
**Date:** 2026-12-25
**Diff:** `git diff origin/staging...HEAD` at `9672fa23b` (merge base `6c5d68ada`; story `885c380`, ADR `f3924cd`, tests `6855fd37e`, implementation `c632ebae7`, staging merged in as `9672fa23b`)
**Story:** `engineering-team/stories/node-reduction-verdict/5-create-atoms-from-the-picture.md`
**ADR:** `engineering-team/decisions/node-reduction-verdict/0004-one-create-atoms-control-on-two-tabs.md`
**Test plan:** `engineering-team/stories/node-reduction-verdict/5-create-atoms-from-the-picture.test-plan.md`

## In short

The button, the card and the refusals work as designed, and "Node reduction" is as it was. One thing needs fixing first: a card left open while the word is read again keeps its old counts, and "Create its Atoms" still works on it. This write can't be undone, so what is confirmed has to be what the word would get now.

No path was found that writes for another word: the page is mounted afresh for each word (`WordPage.jsx:247`), and the change carries that word's key.

**How it was reviewed.** The session that wrote the code also wrote this review, so a second reviewer with no part in the work read the whole diff. It found the blocking issue. This review then checked the code it rests on and ran its reproduction again.

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **no complete run by the Reviewer this round.** `20261225T041205Z-11176-9605 [review-create-atoms] on 9672fa23 — INTERRUPTED by SIGINT, 7/814 suites`. The Reviewer stopped it once the blocking issue was confirmed, since the code will change. The next round runs it whole.
  - The Implementer's run of the same commit: `20261225T032245Z-15608-bb4b [impl-merged] on 9672fa23 — PASS, exit 0, 14725 passed, 0 failed, 665 skipped, 814/814 suites`.
- [x] The approved tests are as approved. The implementation added WA-U32 and changed two comments that name it.
- [x] `test/tapestry-explorer-node-reduction.test.js` and `test/tapestry-explorer-change-lib.test.js` have no edit, as the ADR asks.
- [x] UI build: `vite build` in `ui/` succeeds.
- [ ] `npm run test:playwright`: not run, since it needs a full stack. The built app was opened in Chromium instead, below.
- [x] _Lint and typecheck not configured — skipped._

## Spec adherence

| AC | Result |
|---|---|
| AC1, the button | Met. WA-U15 to WA-U17 |
| AC2, the confirmation | Met when the word isn't read again meanwhile (WA-U18 to WA-U21). **Not met** when it is: the counts are no longer the word's (Blocking 1) |
| AC3, once they are made | Met. WA-U22 to WA-U28, WA-U32, WRP12 |
| AC4, when it is refused | Met. WA-U29 to WA-U31 |
| AC5, nothing else changes | Met. The two suites above, WRP13, WA-U3 |

## ADR adherence

- [x] Files match the implementation notes. The control is one file, and both tabs use it.
- [x] The code moved out of `NodeReductionTab.jsx` differs only by `settling` and the two optional props of Decision 1.
- [x] The five points under "Settled here" hold.
- [x] No new dependency, no server change, no on-screen words beyond AT14 and AT15.

## Concept-graph integrity

- [x] No concept, schema or handle changes. No firmware reinstall needed.

## Things tests can't catch

- [x] No secrets, debug output or commented-out code in the diff.
- [ ] Concurrency: Blocking 1.

## Seen

The app built from `9672fa23b`, over a stand-in server, in Chromium: the button, the card, two refusals and the finished picture, in Light and Dark, at 1,280 and 390 px. The focus, Esc and the closing preview behave as the story says, with no page errors. At 390 px the page scrolls sideways, as every Explorer page does.

**Not seen:** a live instance. Making Atoms there is the owner's to do.

## Findings

### Blocking

1. **`ui/src/pages/explorer/CreateAtoms.jsx:90`, `ui/src/pages/explorer/WordGraphical.jsx:61`: a card stays open, with its old counts, when the word is read again.**
   - **Steps.** On a word whose firmware version was edited, press "Create its Atoms…", then "Restore firmware's version…" in the head, and confirm it. That reads the word again (`useRestoreFirmware.js:110`), and so does a change of firmware safety (`WordPage.jsx:385`).
   - **What happens.** The picture is drawn from the word as it is now. The card keeps the counts of the word as it was, and "Create its Atoms" sends the change with no new dry run. The operation takes the word alone, so it can't tell.
   - **Also from this.** The card stands over a word that has Atoms by now, or that can't be reduced any more. After an answer that was lost, "The Atoms of {name} are not created" stands over Atoms that were made.
   - **New with this story.** "Node reduction" has no "Restore firmware's version…" over it, and its "Check again" drops the card (`NodeReductionTab.jsx:190`). The delete card of this same page closes when the word is read again (`useDeleteWord.js`).
   - **Seen** on the rendered tab: after the re-read, one dry run and then the change, with 9 still on the card. The whole page does the same through "Restore firmware's version…".

   Asked change: when the word is read again, the card or the panel goes, and the focus stays where the reader is. One whose change is out stays until that answer comes. A dry run sent before the word was read again must not fill a card opened after it: `CreateAtoms.jsx:84` reuses one that is still out, where `useConfirmDelete.js:153` waits and sends its own. Each needs a test. The ADR should say it, since its Decision 2 speaks only of a change of concept.

### Non-blocking

1. **`ui/src/pages/explorer/CreateAtoms.jsx:59`: the focus goes to the picture's title even if the reader has moved on** while the word is read again, to the search box for one. It follows the ADR's "Settled here", point 3. Optional improvement: move it only when nothing else has taken it, as "Check again" does.
2. **No test holds where the focus goes after that read fails and "Try again" succeeds.** Optional.

### Harness friction
1. none

## Verdict
**CHANGES_REQUESTED**

Blocking 1.
