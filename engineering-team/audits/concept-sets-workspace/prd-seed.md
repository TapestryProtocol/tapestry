# PRD Seed: The sets workspace, a concept's elements seen and rearranged in their sets

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/concept-sets-workspace/audit.md`
**Anchor:** acceptance frame in `book.md` (the "Done when" of Loom epic A12.16's spec, `docs/loom/A12.16.md`), with the approved design `docs/superpowers/specs/2026-12-19-concept-sets-workspace-design.md`
**Confidence:** high for what shipped and why: the frame and the design are the owner's own, and every story passed the owner's gates. Medium for the personas. Low for how the page does in daily use: this book made no change with it on a deployed instance.
**Date:** 2026-12-22

> This is a **reverse-engineered baseline** in the product team's PRD shape, built from what shipped. It is a strawman for the product team, not a ratified spec. Each section is tagged `[FROM FRAME]` (the acceptance frame or the approved design), `[INFERRED]` (read off the built system) or `[UNKNOWN — product input needed]`. The Explorer's own PRD (`product-team/prd/tapestry-explorer.md`) holds the screens this builds into. The design guide's subsection "A concept's sets workspace (A12.16)" holds the words and looks.

## 1. Product vision

`[FROM FRAME]` An owner can see how a concept's elements are organized into its sets, "with good UX", and rearrange them in the same place. Before this, the Explorer showed a concept's elements and its sets on separate pages, and rearranging meant opening one word's page at a time. The owner's example was relationship type on david.tapestry.ninja, firmware concepts included.

`[INFERRED]` The page makes three promises: what it shows is what the graph holds; it offers only what the graph will accept, and says why when it won't; and a change that takes out more than it seems to says so first.

## 2. Personas

- **The instance's owner** `[FROM FRAME]`. Looks at how a concept is organized, then tidies it. With firmware safety off, firmware's concepts too.
- **An admin** `[FROM FRAME]`. Sees and changes the same things, but can't flip the safety switch.
- **An agent signed in as either** `[FROM FRAME]`. Doesn't use the page. Tries a take-out first with `dryRun`, and reads why each membership is locked from `list-elements`.
- `[UNKNOWN — product input needed]` Whether anyone needs the workspace on a touch screen or outside a Mac. Dragging was checked only in Chrome and Safari on a Mac, and doesn't work by touch. The choosers cover every change.

## 3. Scope (as-built)

`[FROM FRAME]` In scope, all shipped to `staging`:
- **Tree and Table.** The Sets tab opens on Tree. Table is the earlier page, unchanged.
- **Looking.** Select one set, or several for the elements they share. A row for the elements in no set. The view and the selection are in the address.
- **Changing by chooser.** Add to a set, move, take out, and make a new set.
- **Changing by dragging.** A drop adds, and a drop with ⌥ held moves.
- **Locks.** A membership that can't change has no × and says why. While firmware safety is on, a line over the list says so and links to the switch.

`[FROM FRAME]` Out of scope, by the design's non-goals:
- several elements at once, and any bulk change;
- Undo, and showing a change before it is saved;
- shortened set names, and descriptions on rows;
- grouping by facet, and checking for sets that should exclude each other;
- nesting a set by dragging it, which stays with Table's "Change where {name} sits".

`[INFERRED]` Also left out as it was built: taking an element out by dragging, opening a closed set by resting on it during a drag, and dragging by touch.

## 4. Domain model

`[INFERRED]` From the ADRs. No new entity is stored:
- **A membership:** a set holding an element directly. An element can have several.
- **The no-set row:** the elements whose only set is the concept's superset.
- **A lock reason:** why a membership can't be taken out, or moved. It is the first refusal the matching operation would give, worked out when read and stored nowhere.
- **A take-out's reach:** taking an element out of a set also takes it out of the sets below that one. The page asks the graph what would go before it goes.

## 5. Design rules (as-built)

`[FROM FRAME]` The design guide's subsection "A concept's sets workspace (A12.16)", decisions 59 to 71, words CH400 to CH453:
- **Every drag has a chooser,** so dragging is never the only way.
- **Grouping comes only from the graph's own sets,** never from set names.
- **Another concept's sets, and all of word, are read only.**

`[INFERRED]` Read off the built page:
- **One change at a time.** Every change control waits until the last change has been read back.
- **The tree card grows for the form of a new set,** then goes back to the window's height.
- **A set's name is always shown whole.** Its tag is as wide as the name and moves to the next line when it doesn't fit. A name wider than the row wraps inside its tag. The owner settled this at story 6's gate, and the guide doesn't have it yet.

`[UNKNOWN — product input needed]`
- **Names with no space in them, elsewhere on the page.** The list's title, the line under it and the chooser's rows don't break one, so a long one runs past its box.
- **A line while word loads.** At full size it takes about 12 seconds, with skeleton rows and a running count.

## 6. Carry-forward & open questions

Promoted from the audit's § 6.
- **Look at the names once more at full size,** on david.tapestry.ninja, once it has the fix for the names that printed over each other.
- **Use it for real.** This book made no real change with it, by chooser or by drag. Relationship type and the physics glossary are the natural first concepts.
- **Production.** Stories 4, 5 and 6 wait for a promotion. Production has the page for looking only, and long set names still print over each other there.
- **The guide owes itself lines** for the growing card, for five drag cases and for long set names, all settled with the owner.
- **Three points on dragging:**
  - the tree has little room during a drag;
  - an add in place of a move reads as a fault, as the owner's own hand check showed;
  - one sentence reads badly for a set with no name.
- **An add offered for an element that can't be added.** It is rare, and a refusal explains it.

## 7. What product must validate

- [ ] Is a set's whole name on every tag the right rule, now that long names make rows taller? Shortened names were a non-goal of the design. (row `2026-12-22-sets-guide-long-names`)
- [ ] Does "a drop adds, ⌥ moves" hold up in daily use, given that an add in place of a move was first read as a bug? (row `2026-12-22-sets-drag-design-points`)
- [ ] Is a × missing on most tags clear enough? On a concept whose elements are only in its sets, the way out of a set is a move.
- [ ] Is 12 seconds for word at full size acceptable? Story 3 set no target.
- [ ] Is one element at a time enough for rearranging a large concept, or do owners need several at once? (a non-goal of the design)
- [ ] Does anyone need this by touch, or in a browser other than Chrome and Safari?
