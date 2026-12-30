# Story 8: Threads in the concepts list and on Home

Status: Built, waiting for the owners' approval. The owners have chosen what the threads mean on Home. The story, the test plan and the ADR have passed no gate.
Epic: `brain-home`
Date: 2026-12-30

## Background

The mark is two threads over and behind a set of bars. The launch page draws its list of brains that way. A brain's own pages have the same two looks, and until now their lists had no threads. Kilim's sheet said why: the drawing needs a script and a place in the markup.

## User-facing description

As the owner of a brain, I want the threads beside my lists to show which rows belong together, so that I can see at a glance what the words in each row say.

## Acceptance criteria

- AC1: One thread passes over the concept word and each concept under it. The other passes over each concept outside it. A concept with no superset has neither over it. "Sits under" says the same in words.
- AC2: Each choice above the list has the threads of the rows it holds.
- AC3: While the page has not read where every shown concept sits, or that read has failed, the list has no threads.
- AC4: In "Added lately" one thread passes over what you added, and the other over what another key added. The row says "by you" or "by another key".
- AC5: In Kilim the rows of these two lists and the choices are leaning bars. A thread goes over a bar or behind it. The concepts card has no ground of its own, so the bars stand on the page's.
- AC6: In Linen the rows stay plain. A thread is violet beside a row that belongs and pale beside one that does not. A thread with no row on the page is left out.
- AC7: From 320 px up, with the longest names, no thread touches a word, and a page is no wider than it was. Words on a bar have a contrast of 4.5:1 or more.
- AC8: In a narrow window the room beside the rows is as wide for a name of its size as it is on the launch page, and the threads narrow with it.
- AC9: The drawing follows a change of size, look, Light or Dark, choice, filter, page or rows, and nothing of the last one is left. The drawing has no animation.
- AC10: A screen reader is not told of the drawing. A window with forced colours has none.
- AC11: Without a look each page is as it was. No words are added. The Explorer's other tables keep their rows.

## Concepts touched

None. The story draws what the pages have already read.

## Out of scope

- The Explorer's other tables, among them the concepts of one tapestry.
- The list of admins on Connect and Settings.
- The launch page, which has its own copy of the drawing because it is served alone.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0005-threads-beside-two-lists.md`
- Test plan: `engineering-team/stories/brain-home/8-threads-in-the-concepts-list-and-on-home.test-plan.md`

## Deviations

The concepts list differs from the design as drawn in these ways.

- The choices stand in a row above the list, where they were before this story. The design has them in a column beside it, one under the other, with a larger count.
- The threads start 5 px above the first row, as they do on the launch page. In the design they start at the top bar and run down past the headings.
- The bars lean by 11 px and the threads have a lane of 62 px, or 50 px in a narrow window. These are the launch page's measures. The design leans the bars further and swings the threads wider.
- Every table of the Explorer stands in a card. In Kilim the card of this list has given up its ground, edge and shadow, so the bars stand on the page's own ground as the design has them. The other tables keep their card.
- Every name is underlined, because each is a link. The design underlines a few.
- "Sits under" keeps the words it had. For a concept outside the concept word they are longer than the design's, and the threads now say the same.
- Previous and Next keep the form they have under every table. In the design they are leaning bars.

On Home, the drawing reads the same change history as the words. A change recorded without a key reads "by another key" and has the second thread.
