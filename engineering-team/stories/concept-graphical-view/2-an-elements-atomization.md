# Story 2: An element's atomization on a concept's Graphical View

**Status:** Done
**Approved:** David, 2026-12-28: "Approve the story"
**Created:** 2026-12-28
**Type:** Feature

**Epic:** `concept-graphical-view` (#2), `engineering-team/epics/concept-graphical-view.md`
**Loom:** none. Checked 2026-12-28: no task or open proposal covers it. A11.36 (done) is story 1.
**Builds on:** `concept-graphical-view` #1, the view this adds to. `node-reduction-verdict` #3 and #5, which draw a word's Atoms on the word's own Graphical View and create them from there.

A string marked *(new words)* binds: the owner approves it with the story.

## Background

A word's Graphical View shows its Atoms, or the ones it could have, and offers "Create its Atoms…". A concept's Graphical View draws the same elements and shows none of that, so the owner has to leave the concept to see how one of its elements is atomized. He asked on 2026-12-28:

> "when I am on a concept's Graphical View (like dog), and I click on an element (like Rover), I see a panel for Rover on the right with two tabs: `Overview` and `Tapestry JSON`. I would like to see a third tab called `Atomization`. This tab should have a toggle button that will show / hide the atomization of the selected element, similar to what I would see on the node's Graphical View. It should default to hidden. When shown, there should be a button to Create its Atoms, if it is appropriate to do so (i.e. if something is proposed)."

**The example, read on staging on 2026-12-28.** *dog* has one element, "Rover", and three properties beside its primary property. Rover can be reduced and has no Atoms. Three are proposed in *dog* and three in *word*, its other concept. *dog*'s superset also holds two other concepts' supersets, which Rover's own picture leaves out and *dog*'s keeps.

**What this reverses.** Story 1 kept changing the graph from this view out of scope, and the epic says "The tab uses reads that already exist and writes nothing." Creating an element's Atoms becomes the one change this view can make.

## User-facing description

As the owner or an admin looking at a concept drawn whole, I want to show and hide the Atoms of the element I select, and create them when they are only proposed, so that I can see how an element is atomized without leaving its concept.

## Acceptance criteria

- [x] **AC1. The tab.** Given a concept's Graphical View, when an element is selected, then its panel has a third tab, "Atomization" *(new words, the owner's)*, after "Tapestry JSON". It holds one button, "Show atomization" *(new words)*. Nothing is drawn until that is pressed. The panel of any other node, of a line, and of an element that is no word has no such tab. The other two tabs do not change.

- [x] **AC2. Shown.** When "Show atomization" is pressed, the element's Atoms are drawn in the concept's own picture: the same Atoms, values, empty places, notes and lines to the property tree as on the element's own Graphical View seen from this concept. Proposed ones are dashed. The rest of the concept stays drawn where it was, no two nodes overlap, and the Atoms come into view. The key under the picture names the new shapes. The button now reads "Hide atomization" *(new words)*.

- [x] **AC3. What it says.** While shown, the tab says what the lines over the element's own picture say, word for word, such as "It has no Atoms yet. The dashed ones are proposed." An element that can't be reduced gets its line and the link to "Node reduction". While it reads the tab says so, and a failed read says so there, with "Try again", and leaves the concept drawn.

- [x] **AC4. Hidden, and one at a time.** "Hide atomization" takes the Atoms out and leaves the concept as it was before. They stay while the reader selects other nodes, an Atom among them, or closes the panel. Showing another element's hides the first's. Another visit to the page starts with none shown.

- [x] **AC5. Selecting an Atom.** Pressing an Atom or a value lights its lines and opens the panel as on the element's own picture, with its field and its whole value. Selecting the element again brings back the tab, with "Hide atomization".

- [x] **AC6. Creating them.** While shown, and only then, the tab offers "Create its Atoms…" to the owner or an admin, for an element that can be reduced and has no Atoms. The confirmation, the toast and the refusals are those of the element's own Graphical View. For a word of several concepts that includes "This makes the Atoms for all of its concepts, not only **{concept}**." Once made, the dashed Atoms turn solid in place, the button is gone, and the lines are read again. An element that has Atoms, or can't be reduced, gets no button.

- [x] **AC7. Nothing else changes.** With nothing shown, the view looks and acts as before. Opening it, showing, hiding and cancelling change nothing in the graph. A word's own Graphical View, "Node reduction" and a graph's Graphical View stay as they are.

## Concepts touched

Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:atom`, `39998:<SBA>:tapestry-value`: the Atoms and value nodes drawn, and made by AC6. An instance without them shows proposed Atoms, and creating leads to the refusal that names what is missing, as today.
- `39998:<SBA>:property`, `39998:<SBA>:primary-property`: the property tree each Atom points to.

## Out of scope

- **The atomization of several elements at once.**
- **The Atoms an element has through its other concepts.** The lines say how many there are and where, and its own page draws them from each.
- **The Atomization tab on a graph's Graphical View,** or on previews opened from other pages.
- **The atomization of a set, a property or the concept's header,** as words of other concepts. Their own pages have it.
- **Remembering what is shown** in the address or between visits.
- **Any change to which Atoms are proposed or made.**

## Open questions

None. Each had a pick, and the owner's approval of 2026-12-28 took all three. The message he answered named them.

1. **Where are the Atoms drawn?** *Pick: in the concept's picture, not inside the panel.* They have to reach the property tree, and the owner asks for what the node's view shows.
2. **Does selecting another node hide them?** *Pick: no.* Otherwise pressing an Atom to read it would make it vanish.
3. **Can two elements show theirs at once?** *Pick: no, one at a time.* Each points to the same properties, so two would overlap.

For the Architect: a concept can draw up to 400 elements, so an element can stand far from the property tree. The ADR settles where its Atoms go then, and shows it on *dog* and on a large concept.

**Owed to the product team.** The design guide says the preview panel holds no tabs and no second filled control. The two tabs already have a row for that (`2026-12-26-graphical-view-panel-shows-json`). This story adds a third tab, and the confirmation's filled button beside "Open".

## Deviations

Implementation, 2026-12-28. Judgment calls the ADR leaves open.

- **On a window too narrow for any of the ADR's three rectangles,** the view shows the Atoms alone at half size, from their top right corner, where the element's line arrives (CEA-L15). The function, `revealView`, stands beside the other views in `src/lib/explorerConceptGraph.js`.
- **The way back is kept through a failed read.** If the read after making them fails, "Try again" draws the Atoms and leaves the view alone, and hiding them goes back to where it stood before they were first shown (CEA-U27).
- **A proposed Atom that was dragged keeps its place once it is made.** The ADR's drawing keys carry the element's key. They also number the Atom rather than name it, so they don't change when it gets a key of its own.
- **A line can cross a name in two rare shapes,** and neither was found on the five concepts the design was tried on. In objects with fields of their own, a line to a property can run over an Atom or a property's name: the word's own view has the same, from the same code. An object that also takes its values from another concept's set can have a line over that set's name, in 3 of 300 random concepts made to have both.

## Evidence

Implementation, 2026-12-28.

- **The story's tests:** the 40 approved ones pass, unchanged, and so do three added here (`concept-atomization-lib` 15, `concept-atomization` 28). Two more came after the review (`concept-atomization` 30).
- **What reads the changed files:** 98 suites, 1,797 tests, no failure. AC7's seven suites are among them, with no edit.
- **What scans whole folders:** 92 suites, 4 failures in three of them: `failure-answers-walk`, `mcp-server-http-commit-confirmation` and `one-default-assistant-profile`. The same four fail on `dfbc64828`, before this change, so they come from this machine.
- **Not run:** the whole gate, since this Mac's stack is a live instance (ledger row `2026-12-08-review-gate-on-live-instance`), and three server suites that read nothing changed here (`api-routes-firmware-locks-install-and-writes`, `external-cli`, `mcp-server`). CI runs them all on the pull request.
- **In a real browser** (Chromium, the production build, on made-up data with no instance behind it): showing, creating and hiding on *dog*, a concept of 90 elements, an element that can't be reduced, a slow and a failed read, the keyboard, a drag kept over hiding and making, the held buttons, Light and Dark, and windows of 1600, 1100, 700 and 390 px. No node of *dog* moved, the view came back to where it stood, and the page logged no error.
- **On the shapes of the five staging concepts** the design was tried on: all 741 drawn elements lay out with no fault.
- **Still to do:** the owner's look on staging, on *dog* and on a large concept.

## Linked artifacts
- ADR: `engineering-team/decisions/concept-graphical-view/0002-an-elements-atoms-stand-left-of-the-sets.md` (Accepted)
- Test plan: `engineering-team/stories/concept-graphical-view/2-an-elements-atomization.test-plan.md`
- Review: `engineering-team/reviews/concept-graphical-view/2-an-elements-atomization.md` (PASS)
