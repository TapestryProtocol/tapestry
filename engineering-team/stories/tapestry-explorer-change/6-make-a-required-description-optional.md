# Story 6: Make a required description optional

**Status:** Approved
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#6), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.5 (https://loom.brainstorm.world/t/A12.5), part 3 of 3.
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the form, its fields, sending a change, the refusal panel).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": the subsection "A required description, made optional", and every part story 4 binds. Its words file, section 4.9: CH18, CH19 and CH65 to CH71.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes-phase2/DescriptionOptional.dc.html`, its six states in Light and Dark.
**Owner's ruling it builds on:** 2026-12-14, at the planning of block A12: a concept has its own description; each element need not have one. **Design decisions it builds on** (the guide's "Decisions for review", approved by the owner 2026-12-15): 10 (the offer asks nothing first), 11 (CH18 states the requirement as the JSON Schema's), 12 (a concept made with the owner's own key reads CH70).

## Background

Many concepts made before the owner's ruling have a JSON Schema that lists `description` as required, so every new element must carry one. Making a concept from now on requires only a name and a slug (Loom A12.4), but the concepts already in a graph keep the old rule. With story 4, a required description left blank is a field that needs a change, so the reader must write one before the element can be made.

This story offers, in the form of a new element, to make the concept's description optional, so the reader can make the element without one. It changes the concept, not the element: every later element of that concept may then leave its description out.

## User-facing description

As an instance's owner or one of its admins making a new element of a concept that requires a description, I want to make that description optional for the concept from the form, so that I can make elements without inventing a description for each.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page.

- [ ] **Where the offer stands.** Given the new-element form of a concept whose JSON Schema requires `description`, then the line under the Description input, which the input names by `aria-describedby`, reads "The JSON Schema of the concept **{concept}** requires that each element have a description." (CH18), then the text control "Make the description optional for {concept}" (CH19). Given a concept that does not require one, then neither shows.
- [ ] **No offer that would always be refused.** Given a concept this instance did not make, then CH70 stands in the control's place, naming its author. Given a concept that comes with the firmware, then CH71 stands there. Neither has a control.
- [ ] **Made optional.** Given the offer pressed, then it asks nothing first (design decision 10). The control reads "Making the description optional for {concept}…" (CH65), stays focusable and is marked unavailable, and "Make {name}" and "Cancel" are disabled while the change goes. The concept's description property is no longer required (`update-property`, `required: false`), and the concept's JSON Schema follows. Then "· required" goes from the Description label, the line under it goes, what the reader typed stays, the problem panel recounts and goes when no problem is left, and focus moves to the Description input. The toast reads CH66 with "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64), named CH67. Given the description was already optional (`unchanged`), then the toast reads CH68 with "Close" alone.
- [ ] **After a blank description is refused.** Given the reader made the element with the description blank and the operation refused it as a field that needs a change, then the problem line (CH45) takes CH18's place under the Description input, and CH19 follows it.
- [ ] **Refused.** Given the offer refused, then a failure panel at the top of the form has the title CH69, with CH47 for a held change to a protected concept, CH52 with "Try again" when the Explorer could not reach the graph, and CH54 with "Show the technical details" otherwise. After a refusal by a rule, the control goes. The problem lines under the inputs stay, and the form shows one panel at a time.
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

- **Decided by the owner, 2026-12-15: the words and the placement.** The design addition "A required description, made optional" in the guide, with CH18, CH19 and CH65 to CH71, approved 2026-12-15. The design round A12.1 had already sketched the offer (CH18 to CH20); this story first said it had not. CH20, a question before the change, is retired.
- **Decided by the owner, 2026-12-15: the offer asks nothing first** (design decision 10). The change deletes nothing, every element that fitted still fits, the control names the concept, and the change entry records it.
- For the Architect: a concept whose JSON Schema requires `description` but has no description property to change, if the graph holds one.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0006-make-a-required-description-optional.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.test-plan.md`
- Review: (filled in after Review phase)

## Deviations

- `useDescriptionOffer` takes no `entries`. It builds the fields from the answer it holds (the re-read, or the form's) and returns that answer as `data`, which the form draws from. The form's entries depend on the hook's re-read, so passing them in would be circular. It also returns `author`, for CH70's words.
- An `update-property` refusal of kind `fields` has no field of the element to stand under, so it shows as any other refusal: CH69 over CH54, with its code. ADR 0006 Decision 6 names only held, unreached and refused.
- While the offer goes, the name box's `busy` is on, so "Make a new {name}" is disabled as well as "Add this {name} to {concept}". Pressing it then would hide the fields, and with them the offer control that holds focus. Accepted by the owner, 2026-12-15.
- `notRequired` also turns the top-level description property's own `required` flag false, besides the JSON Schema's list. The plan leaves this open.
- The offer control carries a class of its own, `explorer-field-offer`. It has no side padding, so a wrapped control starts at the sentence's left edge, and the under-1024 px rule names it alone, not every text control in a problem line ("Show the technical details").
- A 401 or 403 on the re-read after the change goes to the gate, and the form still draws the description as not required.
- Pressing "Make {name}" with no name also clears the offer's panel, as any press of Make does.
- `ChangeFailure` draws every title through `boldWords`, so "Not saved" now sits in a `span` inside the title line. The words are unchanged.

### Changes made after Review 1

- **The Word page's note padding is scoped to its Fields card.** The older rule `.explorer .explorer-field-note` became `.explorer .explorer-fields .explorer-field-note`, the review's first option, so the form's line under Description has no padding and sits flush under the textarea, with the column's `--space-1` gap above it, as the drawing's `.ln`. The Word page's notes sit inside `<Card className="explorer-fields">` and keep their 16 px. No other page puts an `.explorer-field-note` inside a card of that class.
- **CH70's key is mono.** The form splits CH70 at `{author}` and puts the author in a span of its own, with the class `mono` when it is a key cut to 8; "The instance's owner" stays in the sans face. `authorWords` is unchanged.
