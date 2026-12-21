# Epic: Node reduction

**Created:** 2026-12-20
**Status:** Done (story 1 Done 2026-12-20; book closed 2026-12-20 on the unmerged branch `feat/explorer-node-reduction-tab`: `engineering-team/audits/node-reduction-checklist/book.md`). The owner plans more steps, but this epic is retired with its book, because lint L2 lets a Closed book list only Done epics and a later book can't list a retired epic. The next step (whether the node is already reduced, then reducing it) opens a new epic in a new book, and carries this epic's guardrails below (audit § 6).
**Book:** `engineering-team/audits/node-reduction-checklist/book.md` (acceptance frame)
**Source:** the owner's ask in conversation, 2026-12-20: a "Node reduction" tab on a word's Advanced that, when finished, checks whether the node is already reduced and, if it isn't, reduces it. He wants it built one step at a time, each step only once he asks for it.
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`, binding at review as for every Explorer story. A string the words file lacks is marked *(new words)* in its story and binds once the owner approves it at Planning.
**Tasks:** none on Loom yet. The owner decides whether to file one.

## What this is

*Reduced* is one of a node's states in the owner's glossary: its data leaves its own properties for value nodes, and the node keeps its tapestryKey (`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md`, R1 to R4). Nothing in the product puts a node in that state yet. This epic builds toward a tab that does, from a word's Advanced in the Explorer. Its first step is a checklist of what must hold first; later steps (whether the node is already reduced, then reducing it) wait for the owner.

The tab itself was built on 2026-12-20 as a placeholder, at the owner's request, before this epic opened: a third tab, "Node reduction", beside "Neo4j properties" and "Stored JSON", on a word's Advanced only.

## Stories

`stories/done/node-reduction/` (moved under `done/` at the book's close), numbered within this epic from 1 in the order they are planned.

1. **A word's readiness checklist on Node reduction.** Approved 2026-12-20, Done 2026-12-20.

## ADRs

`decisions/done/node-reduction/` (moved under `done/` at the book's close), created per story at Architecture. The review is in `reviews/done/node-reduction/`.

## Key facts / guardrails

- **The checklist only reads.** It changes no node and builds no Tapestry JSON (the Explorer's D3). Reducing a node will be the first write in this epic, and the owner decides when.
- **Verdicts are worked out on each visit and kept nowhere** (the Explorer's D57; CLAUDE.md, principle 3).
- **A reduced graph must not lose the self** (CLAUDE.md, principle 4; BIBLE §30). Any later story that reduces a node is checked against it: data moved into value nodes is moved, never dropped.
- **The instance's assistant key is resolved at runtime and never hardcoded** (house rule).
