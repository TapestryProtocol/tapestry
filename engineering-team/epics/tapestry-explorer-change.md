# Epic: Tapestry Explorer, Change the graph

**Created:** 2026-12-14
**Status:** Open
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md` §9, Phase 2
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md`, its section "Changing the graph: the pieces every change shares" once Loom task A12.1 merges, with its words file `tapestry-explorer-design-words.md` (section 4.9, the CH strings) and the wireframes in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Binding at review. Every earlier rule of the guide still binds.
**Tasks:** Loom capability A12, "Tapestry Explorer: change the graph" (https://loom.brainstorm.world/c/A12), proposed from P-214. Each Loom task is one story here, numbered in the order it is planned; the owner split A12.5 into three.

## What this is

Phase 2 of the Explorer. The owner and admins of an instance make, edit, place, move and delete elements, sets, relationships, properties and concepts from the Explorer's own pages, through the graph operations under `/api/tapestry/`. Each operation already checks who may call it and holds an admin's write on a concept the owner marked protected, so the Explorer adds no rules of its own, and shows their answer in the reader's words.

Three of the Loom tasks change graph operations and draw no screen: A12.2 (`delete-node` gains `dryRun`), A12.3 (`batch` takes remove-relationship steps) and A12.4 (a new concept's schema requires only name and slug). The screen stories, A12.5 to A12.14, wait on the design round A12.1 and on the operation change each needs. Their Loom order is the pickup order.

## Stories

`stories/tapestry-explorer-change/`, numbered within this epic from 1 in the order they are planned.

1. **`delete-node` says first what a delete would take: `dryRun`** (Loom A12.2).
2. **`batch` takes `remove-relationship` steps** (Loom A12.3).
3. **A new concept requires only an element's name and slug** (Loom A12.4).
4. **Make a new element, and the pieces every change shares** (Loom A12.5, part 1 of 3). Planned as story 1 on its branch, numbered 4 when the branch took staging's stories 1 to 3.
5. **The name is taken** (Loom A12.5, part 2 of 3).
6. **Make a required description optional** (Loom A12.5, part 3 of 3). Waits on a short design addition for its words and placement.
7. **Delete a node, saying first what goes with it** (Loom A12.14). Builds on story 1's dry run and story 4's shared pieces.
8. **Add and remove a relationship, and move one of its ends** (Loom A12.10).
9. **Make a set, put it under another set, take it out, and delete an empty one** (Loom A12.11). Builds on stories 4, 7 and 8's shared pieces.
10. **Move an element from one set of a concept to another** (Loom A12.12). Builds on stories 4, 8 and 9's shared pieces.
15. **Make a concept** (Loom A12.6). Design addition approved 2026-12-15 (guide subsection "Making a concept", wireframe NewConcept); built, in review.
17. **Add a field from a word** (Loom A12.8, part 2 of 2). Builds on story 20's edit form.
20. **Edit a word: its name, description and fields, and a value from another concept** (Loom A12.8, part 1 of 2). Planned as story 10 on its branch, numbered 20 when staging's story 10 took that number.

The owner split A12.5 into three stories at planning on 2026-12-14. Later Loom tasks each get their stories when they are picked up.

**What the other kinds of node reuse.** Making a concept (A12.6, after the operation change A12.4), a concept's properties (A12.9), relationships (A12.10) and sets (A12.11) are separate Loom tasks. Each waits on A12.5, because story 4 builds the pieces they reuse: the change control, the form and its chooser, sending a change, the toast and the refusal panel. Story 4 keeps those pieces general for that reason.

## ADRs

`decisions/tapestry-explorer-change/`, one per story at Architecture.

## Key facts / guardrails

- **The operations decide who may change what.** Each is open to the instance's owner and its admins, and refuses an admin's write on a protected concept. The Explorer shows the refusal and adds no check of its own (Loom A12, from PRD open questions 38 and 39).
- **Only a reader the operations let write sees a change control:** the instance's owner and its admins (`owner-and-admins`). Nobody else sees one, not even disabled.
- **Strings come verbatim from the words file, by id.** No page shows an operation's own message, a design number or a command name.
- **The open design decisions.** The guide's "Decisions for review" lists nine, open for David's review on pull request #465. The owner chose on 2026-12-14 to build on their recommendations; each story names the ones it depends on.
- **The top bar follows ADR `tapestry-explorer-read/0009`, not the design guide's Top bar section.** Since 2026-12-19 it is the design shell's bar (`/treasure-map`'s): the product's wordmark in a home link to `/`, one form in both looks, a translucent ground with a blur, and no line. The guide, the PRD and the Phase 2 wireframes still draw the earlier bar until the product team updates them (OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide`), so a review does not count that difference against a story.
- **The instance's assistant key is resolved at runtime and never hardcoded** (house rule).
- **Editing a word's stored JSON in Advanced is not in this epic.** It waits on where a word's JSON lives (Loom A10.54).
- **Out of this epic, for later:** making a tapestry and changing its members, a link by key, a reason carried on a relationship, and bringing a concept under the concept word.
