# Epic: Tapestry Explorer, Validation across the graph

**Created:** 2026-12-19
**Status:** Done (story 1 Done 2026-12-20; book closed `engineering-team/audits/tapestry-explorer-nodes-validation/book.md`; the story, ADR and review folders stay outside `done/`, because four suites read them by path: audit § 5; story 2, a bug found after the close, planned 2026-12-21)
**Book:** `engineering-team/audits/tapestry-explorer-nodes-validation/book.md` (acceptance frame)
**Source:** the owner's ask in conversation, 2026-12-19: a column on the whole graph's Nodes tab that says whether each node validates against its validation nodes, with a button that checks every word. Not in the Explorer's PRD (`product-team/prd/tapestry-explorer.md`), whose rules on marks (§5.9, §6, D26, D56, D57, D59) it follows.
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`. Binding at review for every string and piece they already hold. A string the words file lacks is marked *(new words)* in the story and binds once the owner approves it at Planning.
**Tasks:** none on Loom yet. The owner decides whether to file one.

## What this is

The Explorer checks a word against its validation nodes in two places: on the word's own page, against the JSON Schema of each of its concepts (`tapestry-explorer-read` #5), and in a concept's Elements table, against that one concept's JSON Schema (`tapestry-explorer-read` #7). Nothing yet shows, across the whole graph, which nodes fail. This epic adds that to the Nodes tab. Today a node's validation nodes are the JSON Schema nodes of the concepts that reach it, so only words have any.

## Stories

`stories/tapestry-explorer-validation/`, numbered within this epic from 1 in the order they are planned.

1. **The Nodes tab checks each word against its validation nodes**. Approved 2026-12-19, Done 2026-12-20.
2. **"Check every word" meets its 4 s bound on the owner's instance** (a bug story 1's last check found on 2026-12-22 UTC, after the book closed; ledger row `2026-12-22-check-every-word-slow-owner-instance`). Approved 2026-12-21, Done 2026-12-21; its last criterion was read on the owner's instance on 2026-12-22. The server worked each JSON Schema out again and again while it checked the words. With each worked out once, "Check every word" took 7.9 s on the first press after the nightly restart and 3.8 s on the second, from 9.5 s and 9.1 s. The owner left the first press after a restart out of the 4 s bound (ADR 0001 Amendment 4).

## ADRs

`decisions/tapestry-explorer-validation/`, created per story at Architecture.

## Key facts / guardrails

- **The Explorer only reads (D3).** It changes no node and builds no Tapestry JSON.
- **Marks are worked out on each visit and kept nowhere (D57),** from the Tapestry JSON the Tapestry LMDB holds for the word (D59). No verdict is stored, in Neo4j or anywhere else (CLAUDE.md, principle 3).
- **One rule for every place a mark shows.** A word's mark here comes from the same checks as its word page and the Elements table, so the three cannot differ.
- **Every Explorer read sends `pov=everyone` (D2, D57).** The instance's assistant key is resolved at runtime and never hardcoded (house rule).
