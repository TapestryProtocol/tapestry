# Story 3: Kilim for a brain's pages, the stylesheet

Status: Built, waiting for the owners' approval. The story, the tests and the ADR amendment were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-29

## Background

A brain's bar and its own four pages wear Linen, skin 2 of the Tapestry design system (story 2). Kilim is skin 1: a yellow ground with black and white, square corners and heavy rules. The Explorer and the sign-in page get their Kilim stylesheet in `tapestry-explorer-finish` 7. That stylesheet has nothing for the brain's bar, or for Home, Connect, Advanced and Settings.

This story gives nobody a way to choose a skin. Story 4 adds that control and brings the file in.

## User-facing description

As the owner or an admin of a brain, I want each of its pages ready in Kilim, so that when I can choose that look no page of my brain is left in the other one.

This story adds the stylesheet and nobody sees a change from it alone. Story 4 loads it and lets a person choose it.

## Acceptance criteria

- AC1 (The bar): In Kilim the brain's bar is black in Light and yellow in Dark, 64 px high, and the same on Home, Connect, Advanced, Settings and the Explorer. The link of the page in view has the colour of the page's ground.
- AC2 (The pages): Home in each of its states, Connect, Advanced, Settings with Advanced off and on, and the account menu have Kilim's colours, type and shapes, in Light and in Dark. Their words, parts and order are the ones Linen shows.
- AC3 (The same control, the same look): A button, a choice, a field, a switched-off control or the account menu looks as it does in the Explorer in Kilim.
- AC4 (Every state): What is current, chosen or open keeps its colours under the pointer. What can't be used doesn't answer the pointer.
- AC5 (Readable, and visible focus): Text reaches 4.5:1 on its ground in every state. The edge of a control reaches 3:1, and so does the ring that shows where the keyboard is.
- AC6 (Kilim's values only): The file declares no value of Kilim's and has no colour, font, shadow or rounded corner of its own.
- AC7 (Linen stays as it is): A page in Linen draws the same with the file loaded. `BrainTopBar.jsx` imports it (story 4).

## Concepts touched

None. The story adds a stylesheet; it reads and writes nothing in the graph.

## Out of scope

- The choice of a skin: where it is kept, its control in Settings, and what `skinFor` answers.
- The logo's version for Kilim, which story 4 changes in `BrainTopBar.jsx`. ADR 0001 Amendment 1 says why.
- Slanted bars and woven threads. A script draws them.
- `kilim.css`, its values and its fonts (`tapestry-explorer-finish` 7). This file draws nothing right until that one is loaded too.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md`, Amendment 1
- Test plan: `engineering-team/stories/brain-home/3-kilim-for-a-brains-pages-the-stylesheet.test-plan.md`

## Deviations

- The design system parts the account menu's sections with 3 px lines and marks the current entry with a strip of thread. The Explorer's Kilim has 1 px lines and no strip, and this file follows it. The current entry is set in a heavier weight.
- At 320 px with Advanced turned on, the brain's address has no room in the bar, as in Linen.
