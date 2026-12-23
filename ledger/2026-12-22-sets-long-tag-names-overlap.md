# In the sets workspace, a set name too long for its tag wraps out of the tag's box, and in some rows over the tag above or below it

**Id:** 2026-12-22-sets-long-tag-names-overlap
**Type:** bug
**Opened:** 2026-12-22 (book close `concept-sets-workspace`, the look at word at full size)
**Status:** DONE
**Done:** 2026-12-22 (story concept-sets-workspace #6). The look at real names on the built page follows the merge.

**What was seen.** On david.tapestry.ninja, in Chrome with a window 1,444 px wide, signed in as the owner, reading only. That instance served `index-DqE1C7bq.js`, story 4's build. Rows were counted once for each distinct text, and a row counts when the name in at least one of its tags takes two lines or more:

| Concept | Rows drawn | Rows with a wrapped name |
|---|---|---|
| word | 2,959 | 769 (2,970 tags, up to 89 px taller than their box) |
| memory fact | 1,082 | 205 |
| physics glossary entry | 55 | 36 |

A wrapped name runs over its box's edges. Where two such tags stand close in one row, their names print over each other and can't be read: 711 rows of word, 168 of memory fact and 7 of physics glossary entry. On a concept the owner can change, such a name stands beside its ×, so the reader can't tell which set the × takes the element out of. The × still has its accessible name, "Take {name} out of {set}".

**Why.**
- `.explorer-set-tag` has a fixed `height: 28px`, and nothing stops the name inside it from wrapping (`ui/src/pages/explorer/explorer.css:3805-3825`).
- `.explorer-set-list-tags` is `flex: 1`, so its basis is 0. It stays on the name's line and takes whatever width is left, however little, instead of going under the name.
- A long element name, or the row's buttons, therefore squeeze the tags to a narrow column.

The rule came with story 3 (#563) and is on `main`. Story 5 didn't change it.

**What the design says.** The guide gives the set tag "a box 28 px high" and has no rule for a name longer than one line (`product-team/guides/tapestry-explorer-design-guide.md`, "The set tag"). So the code follows the guide, and the gap is in the design.

**Why no check caught it.** No review round records a set name longer than its tag, on stand-in reads or on the scratch stack, and the looks at staging didn't note one. The book's close opens a row of its own for the process side.

**The fix** is story concept-sets-workspace #6. David chose on 2026-12-22 to fix this before the book closes. A trial style in the browser, on physics glossary entry, left no name out of its box:
- A tag keeps the width of its name, up to the row's, so the tags go to the next line instead of being squeezed. Its box has 28 px as a least height.
- That alone sent "Preview" to a line of its own at the left, so the row's buttons and "Preview" wrap together, at the right.

The gap in the guide has its own row, `2026-12-22-sets-guide-long-names`.

**Pointer:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.md`; `ui/src/pages/explorer/SetTag.jsx`
