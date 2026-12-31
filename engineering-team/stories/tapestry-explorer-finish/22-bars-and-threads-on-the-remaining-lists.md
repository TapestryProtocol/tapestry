# Story 22: Bars and threads on the remaining lists

**Status:** Proposed, waiting for the owners' approval. What each thread means on each list is proposed
**Created:** 2026-12-31
**Type:** Improvement

## Background
The two concepts lists and the ten lists built on the shared table now draw each row as a bar in Kilim and a line in Linen, with two threads running down the left side. Nine other lists in the Explorer are written by hand and still look unfinished beside them. Four of those live in a concept's or a word's tabs or on a node's Relationships tab and need to fold into single bars when the page is one column (860 px and under).

## User-facing description
As a reader, I want the remaining Explorer lists to share the bars, threads, and narrow-screen folding of the shared table, so that every list reads as one family and can be read in full on a phone.

## Acceptance criteria
- [ ] AC1: Given any of the nine lists, when it shows rows, then both threads run down its left side in both looks, and each row is a bar in Kilim and a line in Linen.
- [ ] AC2: Given a row over which a thread passes, then the row's own words say the fact that thread stands for on that list. Where a list has no honest fact in its columns, or a fact is not in yet or failed to read, the threads run under the row.
- [ ] AC3: Given Core nodes, Word Relationships (including a concept with no superset), Non-word Relationships, or a JSON Schema word's "Fields it names", when the page is one column (860 px and under), then rows fold into single bars with table roles preserved and column headings repeated where a cell needs them.
- [ ] AC4: Given Word Relationships with a move card open under a row, then the card's row is excluded from the drawing and the threads remain aligned with the data rows.
- [ ] AC5: Given Core nodes with an open preview, then the selected row takes the dark bar tone in Kilim.
- [ ] AC6: Given a concept's Health Audit tab or a word's Validation nodes at 320 px, then each row wraps inside its bar without horizontal overflow. Health Audit pages keep their 760 px floor and do not fold.
- [ ] AC7: Given any of the nine lists, then no word on any page is added or changed (only existing column headings repeated in folded rows). Columns, order, paging, filters, empty states, and links stay as they were.
- [ ] AC8: Given a word's Relationships from 861 to 1023 px, when a row has "Move" and "Remove", then they start beside the threads, where the row's name starts, in both looks.
- [ ] AC9: Given a word's Relationships at any width, with the preview open or closed, when a relationship type is too long for its column, then its name breaks after an underscore, the other columns keep their room, and what is read out or copied is the whole name.

## Concepts touched
None.

## Out of scope
- The sets tree and member list (`SetOutline.jsx`, `SetsList.jsx`), which assign a different meaning to threads.
- A node's Advanced page, Findings, Wefts, search results, and the page of one relationship.
- Lists of facts about one thing (`WordConcepts.jsx`, `WordFields.jsx`, `EditWordFields.jsx`, facts in `NonWordPage.jsx`).
- The list panel, preview panel, choosers, confirm cards, trail, and picture/chart keys.
- Mending the column mismatch in a non-word node's Relationships table, where the heading "Its kind" stands over stored `"in"`/`"out"` values.

## Open questions
- What each thread means on each of the nine lists. ADR 0014 proposes a meaning for each for the owners to judge.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0014`](../../decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md)
- Test plan: [`22-bars-and-threads-on-the-remaining-lists.test-plan.md`](./22-bars-and-threads-on-the-remaining-lists.test-plan.md)
