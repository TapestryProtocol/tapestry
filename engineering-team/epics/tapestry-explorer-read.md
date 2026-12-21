# Epic: Tapestry Explorer, Read the graph, end to end

**Created:** 2026-12-09
**Status:** Done (stories 1 to 8 Done 2026-12-13; book closed `engineering-team/audits/tapestry-explorer-first-version/book.md`; story 9, a bug fix after the close, Done 2026-12-19; story 10, another, Done 2026-12-20; story 11, another, Done 2026-12-20)
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md`
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`. Binding at review.
**Queue:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1 (queue stories 1 to 6, seven stories here). The queue order is the pickup order.

## What this is

The first block carries a reader from the account menu to the reason a word fails. It delivers the frame with its role check and refusal, the Concepts table with counts that follow D7, one concept's overview and tables, one word's marks, reasons and tier, and the column of marks in a concept's Elements table. After it, engineering can demo design guide Journey 5 ("What is broken").

## Stories

`stories/tapestry-explorer-read/`, in the queue's order. Each is promoted from its queue brief with `/plan-feature` when it is picked up, and numbered within this epic from 1.

1. **Open the Explorer and see every concept** (queue story 1). Done.
2. **The Concepts table in full, and the rules every table shares** (queue story 2). Done.
3. **One concept: its overview, its elements and its sets** (queue story 3, first half). Done.
4. **One concept: its properties, its core nodes and its relationships** (queue story 3, second half). Done.
5. **One word: each validation node's mark and its reason** (queue story 4). Done. At planning the owner made the Tapestry LMDB the one place a mark reads a word's JSON (PRD D59).
6. **One word: its fields at its tier** (queue story 5). Done. At planning the owner made the fields card read the Tapestry JSON alone, as the marks do (PRD D61).
7. **The failing words of a concept** (queue story 6). Done. At planning the owner chose a button in the marks cell for a row's other reasons, and X105 for screen readers alone while hints wait (D58).
8. **Owner-only firmware reinstall control and Explorer line RL2** (follow-up from story 5, `ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`). Done. Adds the owner-only reinstall control with confirmation in Settings → Firmware and enables `RL2` in the Explorer when an older `word` JSON Schema causes `word.wordTypes` `RS6` failures.
9. **The Explorer's top bar matches the Treasure Map's** (a bug the owner reported on 2026-12-19, after the book closed). Done. The wordmark opens the landing page, and the bar takes the design shell's look (ADR 0009). Its departures from the design guide go to the product team through OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide`.
10. **A pressed choice's count bar shows while its count reads** (a bug found on 2026-12-20 in the Light and Dark check of PR #527, after the book closed). Done. A pressed choice's skeleton bar was drawn in its own ground's colour, so it could not be seen.
11. **The graph picker's count bar shows in the row a reader points at** (a bug story 10 found beside its own on 2026-12-20, OPEN.md row `2026-12-20-picker-pointed-row-bar-unseen`). Done. While the picker reads the list of graphs, the bar in the pointed-at row stood on the selection tint at 1.01:1 in Light, so it could not be seen. At planning the owner kept story 10's floor, the design guide's row 60, in both looks.

On 2026-12-10 the owner split queue story 3 in two at planning, so queue stories 4 to 6 are this epic's #5 to #7.

## ADRs

`decisions/tapestry-explorer-read/`, created per story at Architecture.

## Key facts / guardrails

- **The first version only reads (D3).** No story changes the graph, publishes anything or reads a relay. The Explorer reads the graph in Neo4j, and the Tapestry LMDB beside it for a word's Tapestry JSON.
- **Strings come verbatim from the words file, by id.** The PRD binds on scope and the design guide on looks and behavior.
- **Every author's nodes show, with no mark of the author (D2).** Whose point of view applies is PRD open question 6. The instance's assistant key is resolved at runtime and never hardcoded (house rule).
- **Only an instance's owner and its admins open the Explorer (D1).** Sign-in is the product's existing one.
- **The design calls** are named in each story's notes. The owner reviewed them with the canvas on 2026-12-11 and kept every one but call 20, whose line RL2 changed (PRD D57).
