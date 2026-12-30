# ADR 0005: Threads beside two lists

Status: Proposed. The owners have chosen what the threads mean on Home (Decision 2). They have not approved the rest.
Date: 2026-12-30
Story: `engineering-team/stories/brain-home/8-threads-in-the-concepts-list-and-on-home.md`

## Context

The launch page draws two threads beside its list of brains, over some rows and behind others. That page is served alone and has its own script. A brain's own pages have the same two looks, Kilim and Linen, and their lists had no threads.

A thread that passes over a row says that the row belongs to it. A drawing that says something false is worse than none, so each list needs a meaning its page can read for certain.

## Decisions

### Decision 1: In the concepts list the threads follow "Sits under"

The first thread passes over the concept word and every concept under it. The second passes over every concept outside it. A concept with no superset has both threads behind it. These are the three choices above the list, and each choice has the threads of the rows it holds.

The page reads where concepts sit after it has the list, and that read can fail. Until every shown row has an answer the list has no threads, because a thread behind a row would say that the row does not belong.

### Decision 2: On Home one thread is yours and the other is not

In "Added lately" the first thread passes over what the reader added, and the second over what another key added. Every row has exactly one, and the row's own words say the same: "by you" or "by another key".

The other way considered was a thread for each other key, with none on the reader's own rows. There are two threads and there can be more keys than that, so a third key would have had no thread, and the same thread could stand for a different key a day later. With the way chosen, a thread always means the same thing.

### Decision 3: One drawing for both lists and both looks

`src/lib/threads.js` holds the rules above and turns the boxes of the rows into the markup of an SVG. It needs no page, so the tests call it directly. `ui/src/skins/Loom.jsx` measures the rows and puts the drawing behind them. The list on Home, the concepts table and its choices all mount that one component. Another table gets threads by passing a rule, and without one it draws nothing.

The drawing is made whole after each render, when a row or the box changes size, and when the look changes. No part of an older drawing can remain. It takes no room and no pointer.

The sheets give the colours and the width of the lane, `--tp-lane`. The drawing reads the lane and scales the threads to it. Light and Dark need no new drawing.

### Decision 4: The lane follows the size of the names

In a narrow window the launch page has an 18 px name beside a lane of 50 px in Kilim and 40 px in Linen. The concepts list in Kilim has 18 px names and the same 50 px. Home's names are 16 px in Kilim, so its lane is 44 px. In Linen both lists have 15.5 px names and a lane of 34 px.

### Decision 5: The layer reads the look and never sets it

`ui/src/skins/skin.js` is the one file that sets the look on the page. The layer needs to know which look is on and when it changes. `ui/src/skins/worn.js` answers those two questions by reading the attribute, and has no way to change it. The tests of the look allow this file by name and fail if it writes.

### Decision 6: What is left out for some readers

A screen reader is not told of the drawing, since each row says in words what its thread says.

With forced colours the drawing is hidden. The browser replaces the page's colours there but not the colours of an SVG, and the bars would stand behind words they were not made for.

Nothing changes for a reader who asks for less motion, because the drawing has no animation or transition.

## Consequences

- The launch page has its own copy of the drawing's measures. A change to one does not reach the other. TH18 compares the lanes, and nothing compares the curves.
- If the size of a name changes in either list, its lane has to change with it. TH18 holds the present sizes as numbers.
- With threads in the lane, long names on Home have less room and can take a line more than before.
- In Kilim the table's card has no ground while it has threads, so anything added inside that card has to bring its own.
