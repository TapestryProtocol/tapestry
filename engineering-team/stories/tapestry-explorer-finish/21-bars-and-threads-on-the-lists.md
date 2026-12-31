# Story 21: Bars and threads on the Explorer's lists

**Status:** Built, waiting for the owners' approval. What each thread means on each list is proposed
**Created:** 2026-12-31
**Type:** Improvement

## Background
The two concepts lists draw each row as a bar with two threads at its left, and on a phone each row folds into one bar. Ten other lists use the same shared table and still have plain rows. On a phone the ones on a concept's page scroll sideways, and most of a row is out of view.

## User-facing description
As a reader, I want every list in the Explorer to look and fold as the concepts list does, so that I can read a whole row on a phone and find the rows that share a fact by looking down the left side.

## Acceptance criteria
- [x] AC1: Given a list built on the shared table, when it shows rows, then each row is a bar in Kilim and a line in Linen as in the concepts list, and two threads run down its left side.
- [x] AC2: Given a row over which a thread passes, then the row's own words say the fact that thread has on that list. No list has more than one fact a thread, and a list can have none.
- [x] AC3: Given a fact that none of the rows has, then its thread runs under all of them.
- [x] AC4: Given a fact that comes in after the rows, or could not be read, then its thread is under a row until the row says the fact.
- [x] AC5: Given a concept's or a word's page in one column, then each row of these lists is one bar that shows every column of the row, and the list does not scroll sideways. A cell that needs its heading to be understood says the heading's words.
- [x] AC6: Given an open preview, then its row looks as it does in the concepts list. In one column the preview closes when the rows under it change.
- [x] AC7: Given a row that opened a form or a card under itself, then the threads still belong to the right rows, also as the form grows.
- [x] AC8: Given any of these lists, then its columns, controls, order, filter, pages and empty states are those it had.
- [x] AC9: Given a window of 1301 or 1440 px in Kilim with no preview open, then a property's controls are in their own column, and the names in Properties and Relationships take no more lines than they did without the threads.

## Concepts touched
None.

## Out of scope
- Lists and tables that do not use the shared table.
- A fold for Nodes and Health Audit. Those pages keep their least width of 760 px.

## Open questions
- What each thread means on each list. The record has a proposal for each.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0013`](../../decisions/tapestry-explorer-finish/0013-bars-and-threads-on-the-lists.md)
- Test plan: [`21-bars-and-threads-on-the-lists.test-plan.md`](./21-bars-and-threads-on-the-lists.test-plan.md)
