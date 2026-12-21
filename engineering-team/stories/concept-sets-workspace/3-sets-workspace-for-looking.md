# Story 3: The sets workspace for looking: the tree, the selection and the list

**Status:** Approved
**Created:** 2026-12-20
**Type:** Feature

**Epic:** `concept-sets-workspace` (#3), `engineering-team/epics/concept-sets-workspace.md`
**Book:** `engineering-team/audits/concept-sets-workspace/book.md` (acceptance frame)
**Loom:** A12.16.d (https://loom.brainstorm.world/t/A12.16.d), the fourth of epic A12.16's seven stories ([`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md)).

**Starting point.** This story starts from staging at 4f7892928, after the design addition "A concept's sets workspace (A12.16)" merged (Loom A12.16.c, #541). That addition is the approved source of every screen and string here: the guide subsection of that name in `product-team/guides/tapestry-explorer-design-guide.md`, the words CH400 to CH453 in `product-team/guides/tapestry-explorer-design-words.md`, and the drawing `SetsWorkspace.dc.html`. Story d builds the parts the guide's table "What each story builds" gives it: the view switch, the tree, the selection, the list and its rows, with no change control.

The firmware safety switch's third story (Loom A12.15.c) has an open build branch that edits several of the Explorer's files, the Sets tab's among them. Before this story changes a file that branch edits, its builder checks the branch and coordinates through the session that started this one.

## Background

A concept's page in the Explorer shows its elements on one tab and its sets on another, but never the two together. So the owner can't see how a concept's elements sit in its sets. Today, a concept's Sets tab is a table of its sets, and its Elements tab a table of its elements.

The epic gives the Sets tab a sets workspace: the concept's sets as a tree on the left, and on the right the elements of the sets the reader selects, each with a tag for every set that holds it directly. Stories e and f (Loom A12.16.e and A12.16.f) then let the owner and admins rearrange elements there. This story is the part for looking. After it, the owner sees every element of a concept in its sets, and what several sets have in common.

The Explorer opens only for the owner and the admins, and every read it makes is theirs alone. So every reader of this workspace is the owner or an admin.

## User-facing description

As the owner or an admin of an instance, I want a concept's Sets tab to show its sets as a tree beside a list of their elements. I want to select one set or several and see exactly the elements they all hold, each with the sets that hold it. Then I can understand how a concept is organized, see what several sets share, and send someone a link that opens the same view.

## Acceptance criteria

- [ ] **AC1. The Sets tab opens on Tree, and Table is unchanged.** Given any concept's page, when the reader opens its Sets tab, the tab shows the switch "Show the sets as" with "Tree" and "Table" (CH400), and Tree is the current one. Each choice is a link, and the current one is marked current for assistive technology. Choosing Table shows today's Sets table, with every row, control and read it has today. Choosing Tree shows the workspace again.
- [ ] **AC2. A link reopens the same view.** The view and the selection are in the page's address. Opening an address with a view and a selection shows that view, with those sets selected in the order the address gives. That works for one set, for several, and for the no-set row. A set in the address that the tree doesn't hold is left out. When none is left, the superset is selected. The browser's Back and Forward move between selections the reader made.
- [ ] **AC3. The tree agrees with the graph.** On test graphs holding nested sets, a set with two parents, a loop, another concept's superset that the concept's thread reaches, and elements in several sets:
  - the superset's row comes first, with the caption "superset" (X183) and the number of the concept's elements, each counted once;
  - the no-set row (CH402) comes second, and counts the elements whose only direct set is the superset;
  - the concept's sets nest under the superset as the graph nests them, A to Z in each place;
  - a set with two parents stands under each, with CH403 naming its other parent;
  - a set already on its own path stands once more, with CH404, and doesn't open;
  - another concept's superset stands with CH406's caption and the link "Open {other}". The link opens that concept's sets workspace, and the row opens to that concept's own sets;
  - each set's count is the number of elements in it and in the sets below it, each counted once. Its count of elements directly in the set is in its hint and at the end of its accessible name (CH405);
  - every number agrees with what `list-sets`, `list-elements` with `sets` and `list-set-links` answer.

  The tree opens with the superset's own sets showing and every deeper row closed. A row the reader opens stays open while they select sets and filter. With more than 10 rows when every set is open, a filter box (X79) shows over the tree, and keeps each match's parents in view. A concept with no set below its superset shows CH409.
- [ ] **AC4. Selecting lists exactly the matching elements.**
  - Clicking a set's button selects that set alone.
  - ⌘-click on a Mac, or Ctrl-click elsewhere, or the set's "∩" (CH407), adds it to the selection or takes it out.
  - The superset's row and the no-set row always select alone, and have no "∩".
  - Taking the last set out selects the superset again.
  - A set stands selected on every row it has in the tree.

  The list holds exactly the elements every selected set holds, directly or through a set below it. Selecting the superset lists every element, and the no-set row lists the elements of no set below the superset. With two sets or more selected, a bar under the list's title shows "Selected", then each selected set as a tag in the order selected, whose × takes it out of the selection, then "Clear", which selects the superset again (CH414).
- [ ] **AC5. The list shows each element with its sets, and nothing to change.**
  - The list's title names the selection (CH412), and the line under it gives the count and what it lists (CH413).
  - With more than 10 rows, a filter box (X79) filters the rows by name.
  - Each row, A to Z, has: the element's name, a link to its word page seen from this concept; a tag for each set that holds it directly, the superset aside, A to Z; and "Preview" (X69), which opens the preview panel.
  - Clicking a tag's name selects that set alone (CH419).
  - A selection that holds no element shows CH415. A concept with no elements shows X107 and X108.
  - The workspace shows no change control at all: no × on an element's tag, no "Add to a set…", no "Move out of {set}…", no "New set", nothing to drag, and the tree's caption has no sentence about dragging.
- [ ] **AC6. Bulk reads only, and word's workspace loads in full.**
  - The workspace reads `list-sets`, `list-elements` with `sets`, and `list-set-links`, each with `pov: 'everyone'` and each to its last page. It never reads once for each set or each element.
  - While a read is out, the Explorer's skeleton rows show with their caption (X85), and the list says how many elements it has read so far (CH416).
  - Each set's count is a skeleton bar until every page of elements is in. If a page can't be read, the counts read "Not counted" (X40), and the list shows CH417 with "Try again".
  - If the sets can't be read, the tree shows its failure panel (X43) with "Try again" (X33). If `list-set-links` can't be read, the strip CH410 with "Try again" stands over the tree.
  - On a concept the size of word on david.tapestry.ninja (2,929 elements in 269 sets), the workspace loads every element and every set in those reads alone. After it loads, selecting, filtering and scrolling make no further read, and every row of the list can be reached by scrolling.
- [ ] **AC7. It works by keyboard, at narrow widths, in Light and Dark, in the approved words.**
  - Everything a pointer does has a keyboard way, in the tab order the guide gives (its section "Keyboard, focus, narrow width, Light and Dark"). Enter or Space presses a button. There is no one-key shortcut, and every target is at least 44 px.
  - Under 1024 px the tree card stands above the list card, its outline at most 352 px high, and "Hide the sets" / "Show the sets" (CH411) folds it. At 760 px nothing scrolls sideways.
  - Light and Dark show the same states with the same words.
  - Every string on the workspace is the approved words file's.

## Concepts touched

None: this story only reads. It shows what three graph reads already answer: a concept's sets and where each sits (`list-sets`), its elements with the sets that hold each directly (`list-elements` with `sets`), and which concept each set belongs to (`list-set-links`). It writes nothing to the graph.

## Out of scope

- **Every change control** (story e, Loom A12.16.e): the ×'s that take an element out of a set, "Add to a set…", "Move out of {set}…", "New set", the confirm card, toasts and refusals. Also the lock line (CH451), each lock's hint, and the line for a concept that takes no adds (CH452).
- **Drag and drop** (story f, Loom A12.16.f).
- **The firmware lock line and its link** (story g, Loom A12.16.g).
- **Which tree rows are open, and the filter boxes' text, in the address.** A link reopens the view and the selection only. The tree opens as it always does.
- **Any change to the Table view.**
- **Points of view other than everyone's.**

## Open questions

Decided by David at this story's gate on 2026-12-20, as drafted:

1. **Switching views keeps the selection.** The guide puts the view and the selection in the address, but doesn't say what happens to the selection on a trip to Table and back. Drafted: the selection stays in the address while Table shows, and Tree comes back with it (AC2). The alternative is that choosing Tree always opens on the superset.
2. **A link naming a set the tree doesn't hold.** It may have been deleted, or the link may belong to another concept. Drafted: it's left out silently, and the superset is selected when nothing is left (AC2). The alternative is a line saying a set in the link was not found, but that would be a new string the words file doesn't have.
3. **No time target for word's load.** The acceptance frame says word's workspace "loads in full and stays usable". Drafted: AC6 makes that observable without a number: only bulk reads, then no read for selecting, filtering or scrolling, and every row reachable. The browser check records how long word's workspace takes to load, for the record, as story 2 timed word's listing.

Where the Loom task and the approved design differ, the design wins, since it came later and David approved it:
- The task's "also in {other parent}" is CH403's "also inside {other}".
- The task's filter box over the tree shows only past 10 rows.
- The task's "Each set row counts…, with the direct count on hover" is decision 63: the count with the sets below on the row, the direct count in the hint and the accessible name.

Left to the Architect, not product questions:
- The address's exact form (the guide's "Addresses" section).
- How the open rows are kept for each place in the tree, and the split into components.
- How the counts and the matching are worked out on the page from the three reads.
- How the list draws only the rows in view past 200 rows, and the measure that keeps word's list usable.
- How the Sets tab hosts the two views without changing the Table view, and which of the files A12.15.c's open branch edits this story must touch.

## Linked artifacts

- ADR: [`engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md`](../../decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md)
- Test plan: [`engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.test-plan.md`](./3-sets-workspace-for-looking.test-plan.md)
- Review: [`engineering-team/reviews/concept-sets-workspace/3-sets-workspace-for-looking.md`](../../reviews/concept-sets-workspace/3-sets-workspace-for-looking.md) (round 1: CHANGES_REQUESTED, 2026-12-20)
