# Story 134: a rename reaches the concept's elements

**Status:** In Progress. Story, design and tests approved by the owner 2026-12-24, "Build as drafted". What the build and its reviews changed (ADR 0134 Amendment 1) approved by the owner 2026-12-25, "Open the pull request".
**Created:** 2026-12-24
**Type:** Bug
**Loom:** no item found, and no earlier decision.
**Builds on:** `graph-operations-first-slice` #133 (a rename keeps the property tree), #20 (`create-element`, which writes the name) and #21 (`update-node`, which follows an element's own rename).

## Background

When an element is made, its concept's name is written into its JSON once: *spoon*, made in *gadget*, holds `word.name` "gadget: spoon" and `word.title` "Gadget: spoon". Nothing updates them when the concept is renamed. On a test graph, after *gadget* became *gizmo*, *spoon* still said "gadget: spoon" while *knife*, made afterwards, said "gizmo: knife".

A person sees it on the element's page seen from *word* (its Name and Title fields, and its Graphical View), in its stored JSON, and in anything exported or published from it. The CLI's `graph search` reads the whole JSON. The name at the top of the page, the Elements table and the Explorer's own search use the element's plain name. So it misleads; nothing was found that it breaks.

The stored slug, `gadget--spoon`, keeps the old word on purpose: a rename never moves slugs, keys or addresses.

## User-facing description

As the owner of an instance, I want a renamed concept's elements to carry its new name wherever the old one was filled in for me, so that old and new elements of one concept read the same way.

## Acceptance criteria

- [x] **AC1. The elements follow.** When a concept's singular name changes, each element holding "<old name>: <element's name>" holds the new name there, in its stored name and its title. This covers elements in the concept's sets too.
- [x] **AC2. Everything else stays.** These keep what they say: a name written any other way, an element another author wrote, an element made in another concept, and a concept header or other core node that is an element. No element's own name, slug, address, tapestryKey, fields or memberships change.
- [x] **AC3. The stored JSON in the Tapestry LMDB follows,** for each element changed. If one can't be updated, the rename stands and the answer names that element.
- [x] **AC4. All or nothing in the graph.** The concept and its elements change together, or none of them do.
- [x] **AC5. Safe to repeat.** The same names again retry only the elements whose stored JSON is still behind.
- [x] **AC6. Earlier renames are repaired.** The next rename, or giving a concept the names it already has, also mends elements that hold a name the change history says the concept used to have.
- [x] **AC7. The change can be traced.** The change entry lists the elements changed, and the answer says how many.

## Out of scope

- **A rename through the older signed route** behind the Dictionary's edit page. It leaves no change entry, so AC6 can't mend those either.
- **An element taken out of the concept before the rename.** It keeps the name of the concept it was made in, as before.
- **A concept whose key follows its name,** because its header holds no key. Renaming one leaves its elements filed under the old key: a separate, older gap. The Explorer offers only the plural for these.
- **A sweep of a whole instance.** AC6 repairs one concept at a time.
- **Not storing the concept's name in an element at all:** the owner chose to keep it (2026-12-24).

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0134-a-rename-reaches-the-elements.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/134-a-rename-reaches-the-elements.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/134-a-rename-reaches-the-elements.md`
