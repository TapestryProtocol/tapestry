# Story 17: The list of neighbours opens on "Show list"

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Feature

## Background
A page opened from a table can show the rows of that table beside it, in the list panel. Today a press on a name in seven tables also opens that panel. A reader who only wants the page gets a second column, and the page loses 272 px or lies under the panel.

"Show list" already stands on every page whose route holds a table. A concept opened from the concepts table keeps no route, so it has no list to show, and that does not change.

## User-facing description
As a reader, I want a name in a table to open its page and nothing else, so that the list comes when I ask for it.

## Acceptance criteria
- [ ] AC1: Given a table of concepts, elements, sets, properties, core nodes or relationships, when a name is pressed, then its page opens with no list panel. "Show list" stands on it when its route holds the table.
- [ ] AC2: Given that page, when "Show list" is pressed, then the panel lists the rows of the table that was left, with its filter, choice and order, on its page of 25, without reading them again.
- [ ] AC3: Given an open panel, when a row in it is pressed, then the panel stays open on the next page. "Close" and "Hide list" close it.
- [ ] AC4: Given a shared address, then the panel is closed and "Show list" reads its rows, as before.

## Concepts touched
None.

## Out of scope
- Where the panel stands.

## Open questions
None.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0010`](../../decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md)
- Test plan: [`17-the-list-opens-on-show-list.test-plan.md`](./17-the-list-opens-on-show-list.test-plan.md)
