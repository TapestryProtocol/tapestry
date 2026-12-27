# Story 1: "Graphical View" on a graph's Picture tab

**Status:** Done
**Approved:** The owner, 2026-12-25: "Approved. Proceed."
**Created:** 2026-12-24
**Type:** Feature

**Epic:** `graph-graphical-view` (#1), `engineering-team/epics/graph-graphical-view.md`
**Book:** `engineering-team/audits/graph-graphical-view/book.md` (acceptance frame)
**Approved arrangement:** `engineering-team/audits/graph-graphical-view/approved-mockup.html`, a throwaway page that draws
the saved graph of 2026-12-19. The owner, 2026-12-24: "Yes, I like this arrangement. Proceed."

## Background

The picture "Concept headers only" shows the right data, but every line is gray, nothing can be dragged, and the layout
doesn't show how the three kinds of line differ in meaning. The owner's words, 2026-12-24:

- **The problem:** "The data is correct to the best of my knowledge, but the visualization leaves a lot to be desired."
- **The feel:** "I would like to be able to drag the nodes around, zoom in and out, and have relationship types that are
  visually distinct", with "the UX more akin to what we have been using in the Graphical View tabs".
- **The directions:** "subsumes" and "has as an instance" are "vertical integrations", and "provides values for" is a
  "horizontal integration", which "would place the origin node on the left and the destination node to its right".
- **The triangle:** where A (Dog Breeds) provides values for B (Dogs), A has as an instance C (Irish Setters), and B
  subsumes C, "I would like triangular arrangements such as these to have A on the upper left, B on the upper right, and C
  below them both." The vertical lines run more down than sideways, and many C nodes spread out horizontally.
- **The place:** "to be found alongside the 'Concepts with their supersets' and 'Concept headers only' tabs. Eventually we
  may deprecate the 'Concept headers only' tab, but for now we will just keep it."

## User-facing description

As an instance's owner or one of its admins, I want a view of a graph's concept headers that I can move around in and
rearrange, with vertical integrations running down and horizontal ones running left to right, so that I can see at a glance
how my concepts are integrated and spot the triangles of a well-integrated graph.

## Acceptance criteria

The check figures are the approved mockup's, for the saved graph of 2026-12-19
(`test/fixtures/concept-headers-only/owner-2026-12-19.json`). They leave out folded lines and lines from a concept to itself.
Directions are measured between the middles of two concepts.

- [ ] **AC-1, the choice.** A graph's Picture tab, for the whole graph or a tapestry, offers a third choice, "Graphical
      View", after "Concept headers only". It has its own address, which opens it directly, and Back returns to the picture
      before it. The tab still opens on "Concepts with their supersets". The other two pictures change only in showing the
      third choice.
- [ ] **AC-2, the same data.** It shows the same concepts and the same lines as "Concept headers only" does for the same
      graph, each concept once, and writes nothing. A concept with a line to itself shows it as a small loop.
- [ ] **AC-3, directions.** "Subsumes" runs down and to the left, "has as an instance" down and to the right, and "provides
      values for" left to right. A line breaks its direction only where the lines conflict: a loop, a pair joined by two
      kinds of line (the vertical one decides), or "provides values for" running both ways. Check figures: all 27 "subsumes"
      lines, 8 of 9 "has as an instance" (the exception is node type to word) and at least 42 of 48 "provides values for"
      follow their direction, and at least 21 of the 36 vertical lines run more down than sideways.
- [ ] **AC-4, triangles.** Wherever A, B and C form the triangle in the Background, A stands to the upper left, B to the
      upper right, and every C below both. Several Cs stand side by side in a row. Check figures: dog breed and dog with
      irish setter; graph type and graph with their four; concept header and word with their 60, framing the whole picture.
- [ ] **AC-5, easy to follow.** No two concepts overlap. Concepts with no other line stand together in a strip at the
      bottom, under words that say so. Check figures: 28 concepts in the strip, at most 33 pairs of lines crossing, and at
      most 8 lines passing behind a concept they don't belong to.
- [ ] **AC-6, distinct lines.** Each kind of line has its own color and its own dash pattern, with a head that points at the
      destination, and a key names all three. They can be told apart in light and dark, and without seeing color. Each kind
      can be hidden and shown, and no concept moves when it is.
- [ ] **AC-7, busy concepts.** Lines fold into a count on a concept by the same rule as in "Concept headers only". Selecting
      that concept draws its folded lines, and one control draws or folds them all. No concept moves. Check figures: word
      "subsumes 61 concepts" and concept header "has 91 concepts as instances".
- [ ] **AC-8, moving around.** As in the Graphical View of one concept: drag a concept and its lines follow; drag the ground
      to pan; zoom by wheel, pinch, "Zoom in" and "Zoom out"; "Fit all" shows everything; "Put back" returns every concept to
      its place. It opens showing the whole graph. Dragged places aren't kept after leaving.
- [ ] **AC-9, reading about it.** Selecting a concept or a line lights it with its lines and opens the same preview as in
      "Concept headers only". Concepts can be reached and selected by keyboard, and each is named for a screen reader.
- [ ] **AC-10, opening.** The arrangement is the same each time the same graph is opened, and takes at most 1 second to work
      out for the saved graph once its data has arrived. While reading, on a failed read (with "Try again"), and for a graph
      with no concepts or no lines, the view says so as "Concept headers only" does.

## Concepts touched

Read only, and the same as `tapestry-explorer-concept-headers-only` #1. Each handle takes the instance's assistant key,
resolved at runtime and never hardcoded.

- `39998:<SBA>:concept-header`: the concepts drawn.
- `39998:<SBA>:superset`, `39998:<SBA>:set`, `39998:<SBA>:property`, `39998:<SBA>:json-schema`: what the lines are worked
  out from.
- `39998:<SBA>:tapestry`: a tapestry as the graph in view.

## Out of scope

- Removing or changing "Concept headers only", and changing which picture the tab opens on.
- Saving where a reader drags a concept.
- The filter box and the trust lens that other pictures have. Either can come in a later story.
- The mockup's shortcut buttons to each triangle.
- Changing the graph. That includes validation tool type and validation tool, which share two concepts but have no "provides
  values for" line between them.

## Open questions

None block the story. Two notes for later phases:

- **Speed is the main risk.** The mockup's arrangement was worked out ahead of time by a trial-and-error search. Repeat runs
  took 7 seconds at the shortest setting tried and over a minute and a half at the longest. The directions held at every
  setting, with 30 to 38 pairs of lines crossing and 8 to 13 lines passing behind a concept. Architecture must find a method
  that meets AC-10 and stays within the figures in AC-3 to AC-5. If it can't, the trade-off comes back to the owner.
- **The design guides.** The PRD makes every line of "Concept headers only" gray (D70). The colors here are for the new view
  alone. Its new words and colors wait for the product team, as the one-concept view's do (ledger row
  `2026-12-22-graphical-view-words-await-design`).

One story, not split: the owner approved the arrangement whole, and the arrangement and the moving around are of little use
apart.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-graphical-view/0001-the-arrangement-and-the-shared-drawing.md`
- Test plan: `engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.test-plan.md`
- Review: `engineering-team/reviews/graph-graphical-view/1-graphical-view-of-a-graph.md`: `PASS` (2026-12-26, round 2)

## Deviations

Implementation, 2026-12-25. Judgment calls the ADR leaves open; none changes a decision of it.

- **The read moved to a hook of its own, `useIntegrationRead.js`.** "Concept headers only" and this view make the same one read and handle its failures the same way, so both use it.
- **Straight lines between the same two concepts stand 20 px apart, at any angle.** Without that, a counted line hides the one under it, as between *word* and *concept header*, or *word* and *node type*. A counted line also keeps clear of a "provides values for" line between the same two.
- **A concept's line to itself has a card corner for each kind,** so that two kinds of it never cover each other.
- **A group with a line to a framing concept stands under the side of the frame it touches,** left or right. The ADR says "right under it".
- **When the best attempt is chosen, a vertical line counts as against its direction too,** and not only a "provides values for" line that runs leftward. The ADR names the count and not which lines are in it.
- **The control that draws the busy concepts' lines reads "Draw the lines the counts stand for".** The ADR gives no wording. It waits for the product team in the ledger row `2026-12-25-a-graphs-graphical-view-awaits-design`.
- **AC-9's preview stands in a wider panel, and a concept's has a second tab, "Tapestry JSON"** (2026-12-26, after the review, on the owner's yes). What the preview says is still what "Concept headers only" says. A concept's own "Graphical View" got the same panel that day, and the two should match.
