# ADR 0013: Bars and threads on the lists of the shared table

**Status:** Proposed. The meanings in Decision 2 are proposed and await the owners.
**Date:** 2026-12-31
**Story:** `engineering-team/stories/tapestry-explorer-finish/21-bars-and-threads-on-the-lists.md`

## Context
ADR brain-home/0005 gave the concepts lists two threads, and ADR 0009 folded their rows on a phone. `ExplorerTable` draws ten more lists. Three things differ there: some facts come in row by row, some lists have no fact that suits a thread, and some rows open a form under themselves.

This record amends ADR 0009 Decision 3 (which lists fold) and ADR 0010 Decision 7 (rows on a concept's and a word's page do not fold).

## Decisions

### Decision 1: Both threads always run, and only a thread over a row says something
In the concepts lists a thread behind a row says that the row does not belong, so those lists draw no thread until every row is known. Here a thread behind a row says nothing. A row with the fact has the thread over it. A row without it, or with a fact that is still being read, has it underneath. The rows read "Checking…" or "No mark" in that case.

In Linen a thread that passes over no row is left out of a list. These lists keep it, as a pale line, so that all of them have the same left side. `threads.js` calls this `always`.

### Decision 2: What each thread means
A thread passes over a row only where a word in the row says the fact. These are proposals.

| List | First thread | Second thread |
|---|---|---|
| A concept's Elements | reads "Passes" | reads "Fails" |
| A concept's Sets, as a table | a set is named under "Sits inside" | 1 or more under "Elements directly in it" |
| A concept's Properties | "Yes" under "Required" | a concept is named under "Takes its values from" |
| A concept's Relationships | "the class thread" under "Listed by" | none |
| The elements in a set, on the set's page | reads "Passes" | reads "Fails" |
| Every node of the graph | reads "Passes" | reads "Fails" |
| The nodes of a tapestry | reads "the tapestry's list" under "In by", also for an entry that is not in the graph | reads "a concept's graph" there |
| Health Audit, JSON Schemas and Property Trees | reads "Match" | reads "Differs" |
| Health Audit, Node Status | reads "Passes" under "Validation" | reads "Reduced" |
| Health Audit, Node Reduction | reads "Reduced" under "State", not "Reduced, out of date" | reads "Ready" |

### Decision 3: The rows decide, not the choices
`ExplorerTable` takes `rowThreads`. It is given the rows on screen and answers which threads pass over each. The rules are functions in `src/lib/threads.js`, one for each kind of list. The choices over such a list ("Passes 44") get no threads. In the concepts lists the choices are the key to the threads, and that key has not been designed for the other lists.

### Decision 4: Rows fold on a concept's and a word's page in one column
`PanelsContext` says `folded` for those pages at the width where it says it for the concepts page. In a bar the headings are not over their cells, so a cell that would not be understood alone starts with its heading's words, such as "Directly in these sets". No new words are used. A folded table does not keep the 640 px that a table of columns has in a narrow box.

Nodes and Health Audit do not fold. They have the least width of 760 px, and their own design for a phone has to come first.

### Decision 5: A row under a row is no row of the drawing
Where a list can open a form under a row, its own rows carry `data-row`, and the layer looks for those only. The form can change size without the list being drawn again or its box changing size, so the layer watches the size of the table too.

### Decision 6: Columns give way to the threads by the width of their box
The threads take room at the left of every row. Where the columns no longer fit beside them, they change by the width of the list's own box, since an open preview narrows the box and not the window.

- A property's controls stand under its name in a box of 800 px or less in Kilim and 920 px or less in Linen. Before, they did so in a window under 1024 px.
- The columns of both Nodes lists and of a concept's Relationships stand closer in a box of 1060 px or less in Kilim and 720 px or less in Linen. In Kilim the columns of Properties do so too, from 800 to 1060 px.
- In a Kilim box from 800 to 1060 px the name's cell in those four lists has a least width. It holds the threads and about as many words to a line as the cell held with no threads. Without it, names in Relationships took three lines where they had taken two, in a window of 1440 px.
- In a Kilim box from 800 to 900 px the last cell of a row in Health Audit's lists ends where the bar's slant begins, so "Not reduced" stays on one line.
- The heading "Elements directly in it" can take two lines.

Each skin has widths of its own. Kilim's threads take more room than Linen's and its bars slant, so its columns stand closer from a wider box. That closer spacing also lets a property's controls keep their column in a narrower box than in Linen.

## Options not taken
- The rule of the concepts lists, no threads until every row is known. A page of marks can take many reads, and a value node never has a mark, so some lists would never have threads.
- Threads on the choices of these lists. See Decision 3.

## Consequences
- In a Kilim box over 1060 px, and in every list for the longest names, a name has less room than it had with no threads and can take more lines.
- The same thread means a different thing on each list. The words in the row are the only place that says what it means.
- A list whose threads pass over nothing looks like a list whose facts are not in yet. The words of the rows tell them apart.
- **Firmware reinstall required?** No.

## Implementation notes
- `src/lib/threads.js`, `ui/src/skins/Loom.jsx`, and under `ui/src/pages/explorer/`: `ExplorerTable.jsx`, `PanelsContext.jsx`, `FoldedCell.jsx` and the lists.
- `src/lib/explorerWords.js` is not changed.
