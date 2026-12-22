# Story 4: The sets workspace's changes: add, move, take out and a new set, by chooser

**Status:** Approved
**Created:** 2026-12-21
**Type:** Feature

**Epic:** `concept-sets-workspace` (#4), `engineering-team/epics/concept-sets-workspace.md`
**Book:** `engineering-team/audits/concept-sets-workspace/book.md` (acceptance frame)
**Loom:** A12.16.e (https://loom.brainstorm.world/t/A12.16.e), the fifth of epic A12.16's seven stories ([`docs/loom/A12.16.md`](../../../docs/loom/A12.16.md)).

**Starting point.** This story starts from staging at 859ac20c7, where story 3's Tree view is built (#563). The approved source of every screen and string is the design addition "A concept's sets workspace (A12.16)" (Loom A12.16.c, #541): the guide subsection of that name in `product-team/guides/tapestry-explorer-design-guide.md`, with its parts "Changes by chooser", "Taking an element out of a set", "Refused" and "Locked memberships", and the words CH400 to CH453 in `product-team/guides/tapestry-explorer-design-words.md`.

The firmware safety switch's last story (Loom A12.15.d) has an open branch. Today it edits the design guide and the words file, and its ADR plans changes to several of the Explorer's shared files. Before this story changes a file that branch edits, its builder checks the branch and coordinates through the session that started this one.

## Background

Story 3 gave a concept's Sets tab a workspace for looking: its sets as a tree, and the elements of the selected sets as a list, each with a tag for every set that holds it directly. Nothing there changes the graph. To file an element in a set, take it out of one or move it, the owner still goes to the element's own page, one element at a time, and loses the view of the whole concept.

This story lets the owner and the admins rearrange a concept's elements without leaving the workspace: add an element to a set, take it out of one, move it from the selected set to another, and make a new set where they are looking. Each change is one visible press on the element's row or tag, and it reads back at once. Story f adds dragging on the same changes.

A take-out can reach further than it looks. Taking an element out of a set also takes it out of every set below that holds it, and out of any concept it then no longer reaches. So the workspace asks the graph first (story 1's dry run). It asks the reader only when more than the one link would go.

Some memberships can't change: firmware puts them there, another author's letter does, or the graph keeps them itself. Story 2's read says which, and why. The workspace offers no control the graph would refuse every time, and says why where the control would be.

## User-facing description

As the owner or an admin of an instance, I want to add an element to a set, take it out of one, move it from one set to another, and make a new set, from a concept's sets workspace. Then I can organize a concept's elements while I see all of them in their sets. Before a take-out reaches further than the one set, I want to see everything it would take the element out of.

## Acceptance criteria

The guide's words are cited by id. Each criterion holds in Light and Dark and at every width the guide draws.

- [ ] **AC1. Change controls stand only where a change can work.**
  - On this concept's own sets, an element's row and tags show the controls of AC2 to AC5, and the tree's foot shows "New set" (CH10).
  - Another concept's sets are offered in no chooser, and their tags have no ×.
  - When every add to the concept is refused (story 2's `addRefused`), one line stands under the view switch, across both cards (CH452, by its reason), and no row shows "Add to a set…".
  - On word and graphContext (`reserved-key`), that line is CH452's first form, and the workspace shows no change control at all: no ×, no "Add to a set…", no "Move out of {set}…" and no "New set".
- [ ] **AC2. "Add to a set…" adds at once, and reads back.**
  - "Add to a set…" (CH420) shows on a row while one of this concept's sets, the superset aside, doesn't hold the element directly.
  - It opens the chooser under it. The chooser lists exactly those sets, and no set of another concept, with the caption CH423. "Filter the choices" (CH30) filters it, and it reads CH425 when nothing matches. Esc closes it and returns focus to "Add to a set…".
  - Choosing a set adds the element to that set at once. While the add goes, CH422's first form stands under the row, and the row's controls take `aria-disabled` and ignore presses.
  - Then the workspace reads the sets and elements again, keeping what is on screen until the new read is in. The element now has that set's tag, and the counts agree with the new read. The toast reads CH431 with "See the change" (CH34) and "Close" (CH64).
  - If the set already held it, the toast reads CH433 with "Close" alone (accessible name CH240).
  - Focus returns to the control that started the change. When that control is gone, it moves to the row's name, and when the row has left the result, to the list's title.
- [ ] **AC3. "Move out of {set}…" moves at once, only where the move can work.**
  - With one set selected that holds the element directly, its row shows "Move out of {set}…" (CH421), unless story 2's read gives that membership a move lock. Its accessible name is CH127.
  - The superset's row and the no-set row count as the superset. With either selected, an element the superset holds directly shows "Move into a set…" (CH421's second form).
  - The chooser first says it is checking (CH424's first form), then lists the superset and the sets the graph says the move can go to, leaving out the set it leaves (caption CH424). The superset's row carries "superset" (X183). If the check fails, CH424's third form stands with "Try again" (X33).
  - Choosing a set moves the element at once, with CH422's second form while it goes. It then reads back as AC2 does, with the toast CH132. The element leaves the selected set's list if no set below it holds the element.
  - If the move had already happened, the toast reads CH133 with "Close" alone.
- [ ] **AC4. A tag's × takes the element out, and asks first only when more would go.**
  - A tag shows its × (CH418) on this concept's sets only, when story 2's read gives the membership no take-out lock.
  - The × first asks the graph what the take-out would do (story 1's dry run). CH422's third form stands under the row meanwhile.
  - When only that one link would go, and the element would leave no concept, the take-out goes at once, with no card.
  - Otherwise the confirm card opens under the row:
    - its title CH426, which takes focus;
    - CH427 over a list of each other set the element would leave, then each concept it would leave, with "and {n} more" (CH57) past 10 rows;
    - CH428 when values go with a concept it leaves, and "Nothing else changes." (CH429);
    - the filled button "Take {name} out of {set}", which reads its second form while the take-out goes, then "Keep {name} in {set}" (CH430).

    Esc or "Keep" closes the card, changes nothing, and returns focus to the ×. No red.
  - After a take-out, the element is out of exactly the sets and concepts the card listed, and still in every other set. The toast reads CH434 by what it left, then CH238 when values went with a concept. If the set already didn't hold it, the toast reads CH435 with "Close" alone.
- [ ] **AC5. "New set" makes a set where the reader is looking.**
  - "New set" (CH10), at the tree card's foot, opens the form of a new set (CH103 to CH109) in its place, unchanged from the Sets table's.
  - "Put it directly in" (CH104) starts at the selected set when one of this concept's sets is selected alone, and at the superset otherwise.
  - Once the set is made, the tree reads the graph again, the new set stands in its place and is selected, and the toast reads CH106.
- [ ] **AC6. Each refusal says what didn't happen, in plain words.**
  - A refused change opens the failure panel under the row, at the confirm card's width, with the role `alert`. Focus moves to its title: CH436 for a take-out or an add, CH134 for a move. The rest of the list stays.
  - Its sentence and way on are the guide's table in "Refused", by change and code: `last-concept`, `other-concept`, `author-claim`, `firmware-membership`, `not-in-from`, `same-set`, `leaves-concept`, `joins-concept`, `properties-set`, `invalid-fields`, `value-not-allowed`, `no-schema` and `protected-concept`, plus CH52 with "Try again" when the graph can't be reached, and CH54 with CH53 for any other code.
  - "Add {name} to {to}" (CH446), after `leaves-concept` or `joins-concept`, sends that add, and it saves as AC2's does.
  - After `not-in-from`, the list reads the graph again.
  - After a `firmware-membership` or `author-claim` refusal, that tag shows no ×, or the row shows no move for that set, since the same press would be refused the same way.
  - No panel shows the operation's own message, and no change sends `tolerate` or a `ruling`.
- [ ] **AC7. A locked membership shows no control, and says why.**
  - A membership with a take-out lock has no × on its tag. One with a move lock has no "Move out of {set}…" while its set is selected.
  - Pointing at such a tag's name, or moving focus to it, opens the hint (CH450, by its reasons), as the count's hint opens. The same sentence is the tag's accessible description. A tag of another concept's set opens its hint too.
  - While the result holds a tag with no ×, the lock line (CH451's second sentence) stands over the list, under CH413. With no such tag, the line is absent.
  - With firmware safety off, story 2's read gives firmware's memberships no firmware lock, so they show their controls like any other. The workspace follows the read and never reads the switch.
  - A take-out or a move refused `firmware-membership` on a membership the read showed open adds CH340 to its panel.
- [ ] **AC8. Every change works by keyboard, at narrow widths, in the approved words.**
  - The new controls take their places in the guide's tab order: the tags' × after their names, then "Add to a set…" and "Move out of {set}…" before "Preview", and "New set" at the tree's end. Enter or Space presses them. Every target is at least 44 px.
  - Under 1024 px a row's controls fall under its tags, at its left edge. The confirm card, the panel and the choosers take the list's width, up to 480 px. At 760 px nothing scrolls sideways.
  - Every string the workspace shows is the approved words file's.

## Concepts touched

No concept's definition changes. This story writes one kind of thing: which sets of a concept hold an element directly. It does so through four operations that already exist, each on the concept the reader is on:
- adding an element to a set (`add-to-concept` with a set);
- taking it out of one, after its dry run (`remove-from-concept` with a set, story 1);
- moving it from one set to another (`move-element`), after reading where it can move (`list-element-moves`);
- making a set (the Sets table's new-set form).

Every write is the owner's or an admin's, and each is recorded in the graph's change entry.

## Out of scope

- **Drag and drop** (story f, Loom A12.16.f): the drag line, the drop target, and the {alt}-drop's toast CH432.
- **Taking an element out of its concept.** The superset has no tag here. "Remove {name} from {concept}" (CH6) on the word's page does that.
- **Changing where a set sits, renaming or deleting a set.** The Table view does those, unchanged.
- **The form of a new set itself.** It stays as "Sets (A12.11)" draws it.
- **Any change control on word or graphContext.**
- **Putting firmware's memberships back, and the load-bearing confirm.** The firmware safety switch's story 4 (Loom A12.15.d) does those, on a word's page.
- **Points of view other than everyone's**, and any change to the Table view.

## Open questions

Decided by David at this story's gate on 2026-12-21, as drafted:

1. **Does the firmware lock fold into this story?** The spec says that if the safety switch's Explorer build (Loom A12.15.c) lands before this story is built, story g's firmware lock "may fold into story e", and a person then drops story g. It has landed: #562 is on staging, with "Open firmware safety" (CH330), CH331 and CH340 built. Story g's part is:
   - the lock line's first sentence (CH451), which counts the tags firmware's lock leaves with no ×, with CH330 for the owner and CH331 for an admin;
   - the hint's firmware sentence (CH450's first form);
   - the refusal panels for `firmware-membership` (CH440 and CH441), with CH340 when safety came on after the read.

   Drafted: fold it in. AC6 and AC7 as written include all three. You would then retire A12.16.g on Loom, and story f would be the last story before the book closes. The alternative keeps story g: those three come out of AC6 and AC7, and until story g lands, a `firmware-membership` refusal reads CH54 and a firmware-locked tag's hint has no firmware sentence.
2. **One story, or two.** This story has eight criteria, past the harness's rough mark of five. Drafted: keep it whole, as the Loom task is one. Add, move, take-out and new set share the saving, the read-back, the refusal panel and the locks, and a split would build those twice or leave the first half without them. The alternative splits it in two: add, move and new set first, then take-out and the locks, which would need a second Loom task.
3. **Where the changes are checked live.** The task's acceptance says "on a scratch stack". Story 3 only read, so it was checked on staging after the merge. This story writes. Drafted: the browser checks of the changes run on a scratch stack before review, as the task says. After the merge, staging gets a look only, with no change made, since its graph is shared.

Where the Loom task and the approved design differ, the design wins, since it came later and you approved it:
- **No menu on a row** (decision 59). The task's row menu becomes plain controls: "Add to a set…" and "Move out of {set}…" on the row, and the take-out as the tag's ×.
- **The move's control** reads "Move out of {set}…", or "Move into a set…" from the superset or the no-set row (CH421), not "Move out of {selected set} to…".
- **A lock says why in a hint, on pointing or focus,** as the tag's accessible description, with one line over the list (decision 60). The task said "on hover".

Left to the Architect, not product questions:
- How the workspace keeps what is on screen while it reads again, and how a change's read-back fits story 3's reads.
- How the take-out's dry run and its confirm share the rules the Explorer's other deletes follow, such as a press made while an earlier dry run is out.
- Where the new controls live among story 3's pieces.
- Which files the safety switch's open story 4 branch also edits, and the order the two land in.

## Linked artifacts

- ADR: [`engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md`](../../decisions/concept-sets-workspace/0004-sets-workspace-changes.md)
- Test plan: [`engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md`](./4-sets-workspace-changes.test-plan.md)
- Review: [`engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md`](../../reviews/concept-sets-workspace/4-sets-workspace-changes.md)
