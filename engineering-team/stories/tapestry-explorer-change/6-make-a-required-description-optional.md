# Story 6: Make a required description optional

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#6), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.5 (https://loom.brainstorm.world/t/A12.5), part 3 of 3.
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the form, its fields, sending a change, the refusal panel).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares", every part story 4 binds. **The guide does not yet design this offer**: see the first open question.
**Drawings:** none yet.
**Owner's ruling it builds on:** 2026-12-14, at the planning of block A12: a concept has its own description; each element need not have one.

## Background

Many concepts made before the owner's ruling have a JSON Schema that lists `description` as required, so every new element must carry one. Making a concept from now on requires only a name and a slug (Loom A12.4), but the concepts already in a graph keep the old rule. With story 4, a required description left blank is a field that needs a change, so the reader must write one before the element can be made.

This story offers, in the form of a new element, to make the concept's description optional, so the reader can make the element without one. It changes the concept, not the element: every later element of that concept may then leave its description out.

## User-facing description

As an instance's owner or one of its admins making a new element of a concept that requires a description, I want to make that description optional for the concept from the form, so that I can make elements without inventing a description for each.

## Acceptance criteria

The strings are not yet in the words file (open question 1). Each criterion names what the string says, not its words.

- [ ] **Where the offer stands.** Given the new-element form of a concept whose JSON Schema requires `description`, then beside the Description input stands a line that says the concept requires a description, with a text control that offers to make it optional for that concept. Given a concept that does not require one, then no offer shows.
- [ ] **Made optional.** Given the offer pressed, then the concept's description property is no longer required (`update-property`, `required: false`), and the concept's JSON Schema follows. The form reads the concept again: the Description input loses "· required", the offer goes, and what the reader already typed in the form stays. A toast says the concept was changed, with "See the change" opening the change entry the operation recorded.
- [ ] **When the problem panel shows it.** Given the reader made the element with the description blank and the operation refused it as a field that needs a change, then the problem line under the Description input carries the same offer.
- [ ] **Refused.** Given a held change to a protected concept (`protected-concept`), then the form's panel reads CH47, and the description stays required. Any other refusal reads by story 4's rules.
- [ ] **Looks and reach.** Given each state above, then it follows the guide's rules in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel.

## Concepts touched

- `39998:<SBA>:concept-header`: the concept whose description becomes optional.
- `39998:<SBA>:property`: its description property, whose required flag changes.
- `39998:<SBA>:json-schema`: the concept's JSON Schema, rebuilt from its properties.

Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

## Out of scope

- Making any other required field optional. Changing a concept's properties is Loom A12.9.
- Making the description required again.
- Changing the concepts of a graph in bulk.

## Open questions

- **Decided by the owner, 2026-12-15: the words and the placement get a short design addition before Architecture.** The A12.1 design round left this offer out. The addition goes into the guide's section "Changing the graph: the pieces every change shares" and the words file, section 4.9: the line, the control and the toast. This story's acceptance criteria take its strings when it is approved, and Architecture starts after.
- **For the design addition: does the offer ask first?** It changes a concept that every later element follows, from inside the form of one element. Recommended: no question. The change is small, the change entry records it, and the reader pressed a control that names the concept. The alternative is a short confirm in the form.
- For the Architect: a concept whose JSON Schema requires `description` but has no description property to change, if the graph holds one.

## Linked artifacts
- ADR: (filled in after Architecture phase)
- Test plan: (filled in after Test Design phase)
- Review: (filled in after Review phase)
