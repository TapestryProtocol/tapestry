# Story 5: The sets workspace's drag and drop

**Status:** Approved
**Created:** 2026-12-22
**Type:** Feature

**Epic:** `concept-sets-workspace` (#5), `engineering-team/epics/concept-sets-workspace.md`
**Book:** `engineering-team/audits/concept-sets-workspace/book.md` (acceptance frame)
**Loom:** A12.16.f (https://loom.brainstorm.world/t/A12.16.f), the sixth of epic A12.16's seven stories ([`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md)). It is the last one to build: story g's firmware lock was built in story 4.

**Starting point.** This story starts from staging at ed7195aa7, where story 4's changes by chooser are built (#580). The approved source of every screen and string is the design addition "A concept's sets workspace (A12.16)" (#541):
- the guide's part "Drag and drop (story f)", with decision 69, in `product-team/guides/tapestry-explorer-design-guide.md`;
- the words CH453, CH432 and CH401's third string in `product-team/guides/tapestry-explorer-design-words.md`;
- the drawing SetsWorkspace, state "drag".

{alt} is "⌥" on a Mac and "Alt" elsewhere.

## Background

Story 4 lets the owner and the admins rearrange a concept's elements in the sets workspace, by a chooser on the element's row. The sets are already in view beside the elements, yet each change still means opening a list and finding the set in it again.

This story lets the reader drag an element's row onto a set in the tree. A drop adds the element to that set. A drop with {alt} held moves it there, out of the selected set. So a drop never takes anything away by accident.

{alt} is a key nobody can see, so a line over the tree says what a drop will do, and changes as the key is pressed or let go. Every drag has its chooser from story 4, so dragging is never the only way.

## User-facing description

As the owner or an admin of an instance, I want to drag an element onto a set to add it there, and hold {alt} as I drop to move it there. Then I can organize a concept's elements quickly while I see all its sets. I want to see what a drop will do before I let go, and which sets won't take it.

## Acceptance criteria

The guide's words are cited by id. "The selected set" is one set selected alone. The superset's row and the no-set row count as the superset, as they do for story 4's move. Each criterion holds in Light and Dark.

- [ ] **AC1. A row can be dragged only where a drop could work.**
  - An element's row can be dragged, by any part that is not a control, while story 4 offers it "Add to a set…" or a move. The pointer shows that it can be grabbed. No other row can be dragged.
  - No row can be dragged by a reader who can't change the graph, on word or graphContext, or while another change goes, until its read-back is in.
  - The tree card's caption gains CH401's third string ("Drag an element onto a set…") for a reader who sees change controls, unless the concept refuses every add (CH452 shows).
  - The browser's own drag image is the only motion.
- [ ] **AC2. A drop adds.**
  - Dropping a row on a set's row, without {alt}, adds the element to that set. Its other sets stay.
  - It saves and reads back as "Add to a set…" does: CH422 while it goes, then the toast CH431, or CH433 when another change had already put it there.
  - A set that stands in several places in the tree takes the drop at each of them.
- [ ] **AC3. A drop with {alt} held moves.**
  - When the selected set holds the element directly and the move isn't locked, a drop with {alt} held on another set's row moves the element out of the selected set into that one. It saves and reads back as "Move out of {set}…" does, with the toast CH132, or CH133 when it had already moved.
  - The same drop on the superset's row moves the element up to the superset, out of the selected set. Without {alt}, a drop on the superset's row does nothing.
  - What counts is whether {alt} is held at the drop, not at the start of the drag.
- [ ] **AC4. With nothing to move it out of, a drop with {alt} held adds, and says so.**
  - This is when several sets are selected, or the element isn't directly in the selected set.
  - The element is added to the set it's dropped on, and leaves none. The toast reads CH432, which says it was added, not moved.
- [ ] **AC5. Sets that would not take the drop say so, and don't.**
  - These never take a drop: the no-set row, another concept's sets, and, without {alt} or in AC4's case, the superset's row and every set that already holds the element directly.
  - In a drag that would move (AC3), these don't take it either: the selected set itself, and each set the graph says would refuse the move.
  - When the selected set holds the element directly but the move out of it is locked, as firmware's memberships are, no row takes a drop with {alt} held.
  - A row that takes no drop shows its name and count in the muted color. The selected set keeps its tint and its text.
  - The row under the pointer shows the dashed edge only when it takes the drop.
  - A drop on a row that takes none, or outside the tree, sends nothing. Neither does Esc, or dropping anything that isn't an element's row, such as a link or a file.
- [ ] **AC6. The drag line says what a drop will do.**
  - It stands at the top of the tree card, over the filter box, from the start of the drag to its end. It's a polite live region, and changes only when what a drop would do changes.
  - It reads CH453, by the case:

    | Case | The line |
    |---|---|
    | without {alt} | the first form |
    | {alt} held, and the drop would move | the second form |
    | {alt} held, in AC4's case | the third form |
    | without {alt}, over the superset's row, where {alt} would move the element up | the fourth form |
    | {alt} held, while the read of where it can move goes | CH424's first form |
    | {alt} held, and that read failed | the fifth form |
    | {alt} held, and the move is locked | the reason the element's tag gives (CH450) |

  - When a row takes no drop, "Sets in muted text take no drop." follows the first and third forms. "{set} itself and the sets in muted text take no drop." follows the second form and the locked reason.
  - The graph is asked where the element can move once for each drag, as it starts. Until it answers, no set is muted for refusing the move, and a drop with {alt} held still sends the move. If the graph refuses it, its panel says why.
- [ ] **AC7. A drop saves the way a chooser's change does.**
  - The same toasts, "See the change", refusal panels, "Try again" and read-back as story 4's, with the row's change controls held meanwhile.
  - A move is one move, never a take-out and an add.
  - Afterwards focus is on the element's name, or on the list's title when the element has left the list.
- [ ] **AC8. Nothing depends on dragging, and it works at every width.**
  - Each drop has its control from story 4 ("Add to a set…", or "Move out of {set}…" and "Move into a set…"). No tab stop is added.
  - Under 1024 px a drag works while both cards show. With the tree folded ("Hide the sets"), no row can be dragged. At 760 px nothing scrolls sideways.
  - Every string is the approved words file's.

## Concepts touched

No concept's definition changes. This story writes what story 4 writes, which sets of a concept hold an element directly, through two operations that already exist:
- adding an element to a set (`add-to-concept` with a set);
- moving it from one set to another (`move-element`), after reading where it can move (`list-element-moves`).

Every write is the owner's or an admin's, and each is recorded in the graph's change entry.

## Out of scope

- **Taking an element out of a set by dragging.** The tag's × does that (story 4).
- **Dragging several elements at once,** and any bulk write.
- **Dragging a set** onto another, or changing where a set sits. The Table view does that.
- **Dragging by touch,** where the browser offers no drag. Story 4's controls work there.
- **Opening a closed set by holding a drag over it.** The guide doesn't draw it. The reader opens the sets first.
- **Changing the order of rows,** and any motion beyond the browser's drag image.
- **Any change to story 4's controls** or to the Table view.

## Open questions

Answered by David on 2026-12-22, each as drafted: the story through the session coordinating the epic, then questions 2 to 6 again at the ADR's gate, where they were listed one by one. The first was a real choice. The rest fill gaps in the approved design. AC1 to AC7 are written with these answers. ADR 0005 changes two points of the acceptance criteria, both ratified at its gate: the row can also be dragged by its name (AC1), and the graph is asked where the element can move only for a drag that could move it (AC6).

1. **Holding {alt} on an element whose membership is locked.** The design has the line say a drop will add when "{name}" isn't directly in one selected set. It has no words for an element that is directly there but locked. With firmware safety on, that's most elements of firmware's concepts: on staging, every element of json data type.
   - **Drafted:** the line gives the reason the tag's hint gives, for example "Firmware puts integer in numeric json data types, so integer leaves or moves out of numeric json data types only while firmware safety is off." No row takes the drop. These are approved words (CH450) in a new place, so the guide gains a line.
   - **The alternative:** the drop adds, as in AC4. That needs new words, since CH432 would then say something false, and it does something other than what the reader asked for.
2. **A set that already holds the element.** The design doesn't say what a plain drop there does. Drafted: it takes no drop and is muted, as "Add to a set…" leaves it out. The alternative takes the drop, and the toast says nothing changed (CH433).
3. **The superset's row without {alt}.** The design has the line always say "Hold {alt} as you drop to move {name} up to it." That's false when the superset is selected, or several sets are. Drafted: the line says it only when {alt} would move the element there. Otherwise the superset's row is muted like any row that takes no drop.
4. **"Checking where {name} can move…"** and the failed read's words. Drafted: they show only while {alt} is held, since a plain drop doesn't depend on that read.
5. **Where the changes are checked live.** Drafted as for story 4: on a scratch stack before review, with real drags. After the merge, staging gets a look only: a drag started and let go outside the tree, which changes nothing.
6. **One story, or two.** Eight criteria is past the harness's rough mark of five. Drafted: keep it whole. The Loom task is one, and a drop without the line and the muted sets would not say what it does.

Where the Loom task and the approved design differ, the design wins, as in story 4. The task says a move needs "exactly one set selected". In the design the superset's row and the no-set row count too, so an element of no set can be filed by a drag with {alt} held.

Left to the Architect, not product questions:
- How {alt} is read while a drag goes, and in which browsers that can be trusted.
- How a drag reaches rows outside the tree's scroll box.
- How a drag starts from a row whose name is itself a link.
- Where the rules for the drop and the line live, so that tests can reach them without a browser.

## Linked artifacts

- ADR: `engineering-team/decisions/concept-sets-workspace/0005-sets-workspace-drag-and-drop.md`
- Test plan: `engineering-team/stories/concept-sets-workspace/5-sets-workspace-drag-and-drop.test-plan.md`
- Review: `engineering-team/reviews/concept-sets-workspace/5-sets-workspace-drag-and-drop.md`
