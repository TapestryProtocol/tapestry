# Story 5: The name is taken

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#5), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.5 (https://loom.brainstorm.world/t/A12.5), part 2 of 3.
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the form, sending a change, the toast, the refusal panel). The design round A12.1, pull request #465.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "The name is taken", and every part story 4 already binds. Its words file, section 4.9, the strings CH38 to CH42.
**Drawings:** the canvas "Tapestry Explorer: changing the graph, the shared pieces", copies in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Screen NameTaken, and its next step ("Make a new Rover" pressed).
**Open design decisions it builds on:** the same as story 4 (1, 3, 4, 6, 7, 9), built on their recommendations by the owner's choice of 2026-12-14.

## Background

The commonest mistake an agent made with the brain tool was making a node that already existed under the same name. Story 4 lets the owner or an admin make a new element from a concept's page, and a name already in use makes a second node.

This story looks the name up while the reader types, and offers three choices with the same weight: open a node already in this concept, add a node from another concept to this one, or make a new one. A name in use never blocks a new node: anyone may publish anything (invariant 2), and two authors' Rovers are two nodes. The one case the operation itself decides is the instance's own element of this concept with the same name: `create-element` makes nothing then, so the box says so and offers no new one.

## User-facing description

As an instance's owner or one of its admins making a new element, I want to see, while I type its name, the nodes of the graph that already have that name, so that I use or add the one that exists instead of making a duplicate, and make a new one only when I mean to.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page.

- [ ] **When the Explorer looks.** Given the new-element form open, when the reader leaves the Name input or stops typing for a moment, then the Explorer looks for nodes of the graph in view whose name is the typed name, case aside. A name with no match shows no box, and the form stays as story 1 has it.
- [ ] **The box.** Given one or more matches, then a box stands under the Name input, named by it through `aria-describedby`. Its first line is CH38, in its form for one match or for several ("words" when every match is a word, "nodes" otherwise). Each match is a row: the name in semibold, over one line with its kind, who made it and its tapestryKey cut to 8 characters; at the right, one text control, every row's control at the same edge. A node already in this concept offers "Open this {name}" (CH39), which opens it. A node in another concept offers "Add this {name} to {concept}" (CH40).
- [ ] **A new one is the third choice.** Given the box, then its last row is "A new {name}" with "Word · a new element of **{concept}** · made by you" and the control "Make a new {name}" (CH41). Until the reader chooses it, the slug line, the other fields and the filled button stay hidden, and only "Cancel" shows under the box. Choosing it shows them, and the control reads "Making a new {name}" in the body color; pressing it again hides them. From there, making the element is story 4's.
- [ ] **Add one from another concept.** Given a row's "Add this {name} to {concept}" pressed, then that node is made an element of this concept (`add-to-concept`). On `added`, the form closes, the Elements table reads the graph again and shows the node's row, and the toast reads "**Saved.** {name} is now an element of **{concept}**." (CH72) with "Open {name}" (CH36), "See the change" (CH34) and "Close" (CH64). On `already-element`, the same, with the toast CH37. A refusal shows in the form's panel by story 4's rules: fields that need a change under their inputs, with CH73 in the panel, any other refusal in its own words.
- [ ] **Already made, by you.** Given that one of the instance's own elements of this concept has the name, then the box reads CH42, that element's row offers "Open this {name}" (CH39), and the box has no third choice.
- [ ] **Looks and reach.** Given each state above, then it matches the NameTaken screen in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red. A screen reader hears the box's first line when it appears. At 760 px the rows stack and nothing scrolls sideways.

## Concepts touched

- `39998:<SBA>:concept-header`: the concept the element is made in or added to.
- `39998:<SBA>:superset`: a node added from another concept goes directly under this concept's superset.
- `39998:<SBA>:word`: the rows' kind.

Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

## Out of scope

- The same box on the form of a new concept (Loom A12.6). This story keeps the box general so that task can reuse it.
- Adding a node from another concept directly into a set. It goes under the concept's superset.
- "Save anyway" on an add. `add-to-concept` takes `tolerate`, but the guide offers "Save anyway" on an edit only.
- Merging two nodes with the same name.

## Open questions

- **Decided by the owner, 2026-12-15: whose nodes count as a match.** Everyone's (`pov=everyone`), the point of view every Explorer page reads (design decision 27), so the box and the Elements table agree. It was first written as the owner's point of view, on the wrong premise that the page reads from it; corrected at the ADR gate. The owner added: the Explorer works on one local Neo4j graph for now, with sharing by manual import and export, so point of view is not a concern here.
- **For the Architect: the guide names the read `lookup-nodes`, which looks nodes up by tapestryKey, not by name.** The Architect picks the read that finds nodes by name. `list-nodes` filters by part of a name and works through at most 50,000 nodes, and `search` finds by whole words. If none fits, the Architect may propose a small change to an operation, which this story would then carry, as story 4 carried decision 9.
- For the Architect: what "stops typing for a moment" is, and how a look-up still running is dropped when the name changes again.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0005-the-name-is-taken.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.test-plan.md`
- Review: (filled in after Review phase)

## Deviations

- The fields region is a `div` with `display: contents` and a `[hidden] { display: none }` rule, so the `hidden` attribute still hides it; `aria-controls` names it. The slug line sits apart, under Name, hidden on its own.
- An add refused for its fields shows the fields but not the slug line or "Make {name}", which belong to making a new element. Name and slug problems go to the panel and count in CH73.
- Row controls ("Open this {name}", "Add this {name} to {concept}") and the add toast use the node's own name; CH38, CH41 and CH42 use the typed name. *Superseded at review 1 for CH42, below.*
- The Elements table reads the graph again after `added`, not after `already-element`, as create-element treats created and already-exists. The form closes and the toast shows in both. *Superseded at review 1, below.*
- `ChangeFailure` gained a `fieldsWords` prop so an add shows CH73 instead of CH44; ADR 0005's file list did not name it.
- A repeat not among the page's matches adds one to the count; with more than 50 matches it could be counted twice. Left as is.
- The CLI skill names `graph lookup-name` in its Read section (the help suite's HM23 requires it), and its paragraph on looking a name up before `create-element` now points at `lookup-name` instead of `resolve`.

### Changes made after Review 1

- **ADR 0005 Decision 4 left out the drawing's frame.** The box now takes it from `NameTaken.dc.html`: a 1 px `--border` edge, `--radius-lg`, padding `--space-3` `--space-4`, `margin-top: --space-1` and `max-width: 640px`. The 640 px is a literal, as story 4's chooser width (400 px) is; the own-tokens file names no width for it.
- **The rows stack at 760 px**, as AC6 says, not only under it as Decision 4 restated it. The rule is the Explorer's narrow rule, `max-width: 1023px`, not the `max-width: 760px` first asked for: the appearance suite's AA2 (B23) refuses any `@media (max-width: 760px)` rule in the Explorer, because every narrow rule sits at under 1024 px. So the rows stack from 1023 px down, as story 4's form rows do. The review named this as its second option.
- **The first line no longer carries `explorer-status`.** That class drew `.explorer-table-card .explorer-status`'s 16 px side padding. The empty-status behavior does not need it: with nothing to show, the whole box is `.explorer-name-taken-none`, which is already out of the flow.
- **The rest of the drawing's values**, also absent from Decision 4: the first line semibold; a rule above every row, the first too; the row name in `body-small`; the gap between a row's text and its control `--space-4`, and between its name and line `--space-0-5` (the drawing's 2 px); "Making a new {name}" semibold. A row's author and key are mono: `matchLine` now marks those parts `mono: true`, a third field beside `text` and `bold` that the plan's function shape did not name.
- **CH42 names the element by its own stored name** (owner's decision at review 1), in both its slots: "You already made Seneca… Making Seneca again changes nothing." CH38 and CH41 keep the typed name.
- **The Elements table reads the graph again after `already-element` too** (AC4, "the same").
- **The submit guard reads the name and the field values after its lookup's wait, not before.** If the name changed to another key during the wait, it sends nothing: that name has not been looked up, its own lookup follows after the pause, and the reader presses Make again. If the key is the same (a change of case or spacing), it sends the name as it now stands. The field values are read the same way, since they were stale in the same way.
- Not changed: a row's line keeps `--text-muted`, where the drawing leaves it in the body color. The review did not list it, and the muted line is the Explorer's usual secondary text.
- Story 6's offer line (`.explorer-field-note`, CH18) is indented by another rule: `.explorer .explorer-field-note { padding: 0 var(--space-4) var(--space-4) }` (`explorer.css`, the fields card's note rule, not scoped to that card). This fix does not touch it; story 6's review takes it.
