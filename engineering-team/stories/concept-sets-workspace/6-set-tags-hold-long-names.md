# Story 6: A set tag holds a long set name

**Status:** Approved
**Created:** 2026-12-22
**Type:** Bug

**Epic:** `concept-sets-workspace` (#6), `engineering-team/epics/concept-sets-workspace.md`
**Book:** `engineering-team/audits/concept-sets-workspace/book.md`. This is the bug that keeps its seventh bullet, "loads in full and stays usable", from being met.
**Loom:** none. A12.16 and its tasks were done before the fault was found.
**Path:** tests, implementation and review. Architecture is skipped, as Standard strictness allows for a bug with an obvious cause. The cause is in ledger row `2026-12-22-sets-long-tag-names-overlap`.

## Background

In the sets workspace, each element's row carries a tag for every set that holds it. A tag's box has one fixed height. When a set's name doesn't fit beside the element's name, it wraps inside that box and runs out of it. Where two such tags stand close, the names print over each other.

It was found on david.tapestry.ninja on 2026-12-22, at the look for the book's close. A name leaves its box on 36 of the 55 rows of physics glossary entry, 205 of 1,082 of memory fact, and 769 of word's 2,959. On 7, 168 and 711 of those rows, names print over each other. Where the reader can change the concept, a × then stands beside a name that can't be read.

The approved design gives the tag "a box 28 px high" and no rule for a name longer than its space. So this story also settles that rule.

## User-facing description

As anyone who reads a concept's sets workspace, I want to read every set name on every row, however long, so that I know which sets hold an element, and which one a × takes it out of.

## Acceptance criteria

- [ ] **AC1. Every name stays in its own box.** Given a set name of any length, at any width of the window, then all of it shows inside its tag's box. No part of it stands over another tag, another row or a control, and none of it is cut.
- [ ] **AC2. A name keeps to one line while the row has room.** Given tags that don't fit beside the element's name, then they go on more lines, under it or, where the widest of them fits there, beside it. Each name stays on one line. A tag is never squeezed narrower than its name while the row is wide enough for it.
- [ ] **AC3. A name wider than the whole row wraps inside its tag, and the box grows with it.** This is the one case where a tag is taller than 28 px. The × then stands beside the name, with its line as tall as the box.
- [ ] **AC4. A row's buttons and "Preview" stay together at its right end.** Given a row with no room for them beside its tags, then "Add to a set…", "Move out of {set}…" and "Preview" go to the next line together, still at the right. When a long set name makes "Move out of {set}…" too wide for the three to share a line, they take as many lines as they need, each at the right. Under 1024 px the change controls stay at the left edge under the tags, as the design has them.
- [ ] **AC5. The bar of selected sets keeps the same rules,** since its tags are the same piece.
- [ ] **AC6. Nothing else changes.** A tag of one line is still 28 px high, with targets 44 px high. The locks' hints, the ×, the choosers, dragging, the order the Tab key follows, and the Table view work as they do now. No string changes.

## Checks

- Page and style tests for each criterion. The approved test WP11 asks for a tag with a fixed 28 px height, so the Tester changes that one check to "28 px high for one line".
- A browser check of the built page, in Chromium, with long names of the kind that failed: at 1440, 1024, 760 and 375 px, for a reader with change controls and one without, with one tag, several tags, and a name wider than the row. It measures that no name leaves its box or crosses another.
- After the merge, the same measure on real names, reading only.

## Concepts touched

None. No concept, operation or stored shape changes, and no firmware reinstall is needed.

## Out of scope

- Shortened set names, which the design leaves out.
- The tree's own rows, whose names already wrap.
- The Table view.
- How long word takes to load.
- The guide's text. Engineering doesn't write into `product-team/`, so ledger row `2026-12-22-sets-guide-long-names` carries the new rules to the design side.

## Open questions

Decided by David at this story's gate on 2026-12-22, as drafted:

1. **A name wider than the whole row: wrap it, or cut it?** Drafted: wrap it, and let the tag grow (AC3). Nothing is hidden, and a touch screen shows it all. The alternative cuts it with "…" and shows the whole name only on pointing or focus. At 1440 px no name on physics glossary entry is that wide, so this shows mostly on a narrow window or a phone.
2. **Rows get a little taller.** In a trial on physics glossary entry at 1444 px, a typical row went from 77 to 93 px, and the list of 55 rows grew by a fifth. The room is what the names need.

After review round 1, the same day, David asked for all its findings to be fixed. Two of them put words into the criteria:

3. **AC4, a set name so long that the row's three controls can't share a line.** They take as many lines as they need, each at the right.
4. **AC2, where the tags go.** On more lines, under the element's name or beside it.

## Linked artifacts

- ADR: none (skipped, see Path)
- Test plan: `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.test-plan.md`
- Review: `engineering-team/reviews/concept-sets-workspace/6-set-tags-hold-long-names.md`
