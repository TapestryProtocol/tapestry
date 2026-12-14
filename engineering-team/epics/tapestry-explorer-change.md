# Epic: Tapestry Explorer, changing the graph

**Created:** 2026-12-14
**Status:** Open
**Book:** `engineering-team/audits/tapestry-explorer-change/book.md` (acceptance frame)
**Source:** Loom roadmap block A12, "Tapestry Explorer: change the graph", from proposal P-214. Tasks A12.5 to A12.14 are the screen stories, and A12.2 to A12.4 are operation changes that some of them wait on.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares" (Loom A12.1, pull request #465), with its words file section 4.9 (the CH strings) and the wireframes in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Every earlier rule of the guide still binds.

## What this is

Phase 2 of the Explorer: the owner and the admins change the graph from the pages the first version built. Every change goes through the graph's operations (`src/operations/catalog/graph/`), which check it, and the Explorer shows their answer in the reader's words.

## Stories

`stories/tapestry-explorer-change/`, numbered within this epic from 1.

1. **Make a new element, and the pieces every change shares** (Loom A12.5, part 1 of 3).
2. **The name is taken** (Loom A12.5, part 2 of 3). Not yet planned.
3. **Make a required description optional** (Loom A12.5, part 3 of 3). Not yet planned.

The owner split A12.5 into three stories at planning on 2026-12-14. Later Loom tasks each get their stories when they are picked up.

**What the other kinds of node reuse.** Making a concept (A12.6, after the operation change A12.4), a concept's properties (A12.9), relationships (A12.10) and sets (A12.11) are separate Loom tasks. Each waits on A12.5, because story 1 builds the pieces they reuse: the change control, the form and its chooser, sending a change, the toast and the refusal panel. Story 1 keeps those pieces general for that reason.

## ADRs

`decisions/tapestry-explorer-change/`, created per story at Architecture.

## Key facts / guardrails

- **Only a reader the operations let write sees a change control:** the instance's owner and its admins (`owner-and-admins`). Nobody else sees one, not even disabled.
- **The Explorer adds no rule of its own.** The operation checks the change, and the page shows its answer.
- **Strings come verbatim from the words file, by id.** No page shows an operation's own message, a design number or a command name.
- **The open design decisions.** The guide's "Decisions for review" lists nine, open for David's review on pull request #465. The owner chose on 2026-12-14 to build on their recommendations; each story names the ones it depends on.
- **The instance's assistant key is resolved at runtime and never hardcoded** (house rule).
