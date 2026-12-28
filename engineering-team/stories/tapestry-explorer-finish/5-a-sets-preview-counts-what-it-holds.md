# Story 5: A set's preview counts what the set holds

**Status:** Done. Merged into staging in PR 640 on 2026-12-24. Story and tests approved by the owner 2026-12-24 ("Yes, both", to a message that asked for this and for opening the pull request, not merging it). The code was written ahead of that approval.
**Created:** 2026-12-23
**Updated:** 2026-12-24, on staging `979547a81`, where the bug still stands
**Type:** Bug

## Background
The preview panel shows three facts of a set: "Sits inside", "Elements directly in it" and "Sets inside it" (X147). Opened from a concept's Sets table or from its Set tree picture, the last two read 0 whatever the set holds. Beside the table, the panel says 0 while the set's own row says 3.

`PreviewPanel.jsx` reads the counts as `elementsDirect` and `setsInside`. `graph list-sets` answers neither: it gives each set `elements`, and `inside`, the sets that hold it, with no count of the sets inside it. The two names came with the panel (story 1 of this epic, `e07d17184`, 2026-12-13). Story 1's suite passed because its stand-in answered the same two names.

The owner's trial of `tapestry-explorer-change` #4 met it on a test instance on 2026-12-15 (`_intake.md`), and `concept-graphical-view` #1 found it again (OPEN.md row `2026-12-22-set-preview-counts-read-zero`). The Graphical View tab works both counts out for itself, so its previews are right.

## User-facing description
As an instance's owner or admin, I want a set's preview to say how many elements and sets it holds, so that I don't take a full set for an empty one.

## Acceptance criteria
- [x] **From the Sets table.** Given a set with elements and sets directly in it, when its preview opens from the table, then "Elements directly in it" is the number in the set's row, and "Sets inside it" is how many of the concept's sets sit directly inside it.
- [x] **From the Set tree picture.** The same two numbers, for a concept with any number of sets.
- [x] **An empty set reads 0 and 0.**
- [x] **Nothing else changes.** The panel's words, their order, and every other kind of preview stay as they are, the Graphical View's set previews included.
- [x] **Seen on staging.** After the merge, on a concept with nested sets, the preview agrees with the table's row and with the set's own page. The owner looked at the Sets tab of the nostr relay concept there on 2026-12-24: "it appears to be working as intended".

## Concepts touched
None. The story reads `graph list-sets` as it is and writes nothing.

## Out of scope
- Any change to `graph list-sets`.
- The Tree view of the Sets tab, which previews elements and no set.
- A preview left open while a change goes: it keeps what it showed when it opened, as every preview does today.

## Open questions
None. The path: under Standard strictness a bug skips Architecture when the fix is obvious (`engineering-team/workflows/0-intake.md` step 3), and this one reads a field by its right name and counts rows the page already has. Planning, Test Design, Implementation and Review remain.

## Linked artifacts
- ADR: none (Architecture skipped, see Open questions)
- Test plan: `engineering-team/stories/tapestry-explorer-finish/5-a-sets-preview-counts-what-it-holds.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-finish/5-a-sets-preview-counts-what-it-holds.md`

## Deviations
- **One more fault, fixed here.** For the Set tree picture the panel read one page of the sets, 50, and looked for the set in it. On a concept with more, a later set's preview showed the failure panel, and any count would have been short. It now follows the read's cursor to the end.
