# Story 4: Make a new element, and the pieces every change shares

**Status:** Done
**Created:** 2026-12-14
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#4), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.5 (https://loom.brainstorm.world/t/A12.5), part 1 of 3. Parts 2 and 3 are this epic's stories 5 and 6.
**Depends on:** the design round A12.1, pull request #465, not yet merged. This branch is built on it. `tapestry-explorer-read` #3 (the concept page and its Elements table), Done.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Who sees a change control", "Where a change control sits", "The edit form", "The chooser", "Saving, and saved", "The toast", "Fields that need a change", "How the Explorer words a problem", "A refusal", "Keyboard, focus and names", "A narrow window". Its words file, section 4.9 (the CH strings), on every string.
**Drawings:** the canvas "Tapestry Explorer: changing the graph, the shared pieces", copies in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Screens Main, NewElement, NarrowNewElement, FieldProblems (its panel for a new element), Saved, Refused.
**Open design decisions it builds on** (the guide's "Decisions for review", built on their recommendations by the owner's choice of 2026-12-14): 1 (who sees a control), 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 9 (the operations report each field problem's keyword).

## Background

The first version of the Explorer only reads. The owner's agents and the owner make the graph's nodes with other tools, and the commonest thing made is a new element of a concept: a new dog, a new glossary entry.

This story lets the owner or an admin make one from the concept's own page. Making a concept, a property, a relationship or a set are separate Loom tasks (A12.6, A12.9, A12.10, A12.11), and they reuse what this story builds: so those pieces must not be tied to elements. It is also the first story that changes the graph from the Explorer, so it builds what every later change screen reuses: a change control only a writer sees, a form in place, sending the change as the signed-in reader, the page reading the graph again after it, the toast, the panel for fields that need a change, and a refusal in the reader's words.

One server change comes with it (design decision 9). When `create-element` or `update-node` refuses fields that do not fit the concept's JSON Schema, each problem today carries only a path and an English message, written for the command line. The Explorer words each problem by rule, from the JSON Schema keyword that failed and its values, so the operations must report those, as `check-node` already does.

## User-facing description

As an instance's owner or one of its admins, I want to make a new element of a concept from that concept's page, with its fields, and see at once whether it was made, why not, or which fields need a change, so that I can grow my graph without leaving the Explorer.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page.

- [ ] **Who sees the control.** Given the owner or an admin on a concept's page, then the head of the Elements table card has the text control "New element" (CH1) at its right end. Given any other reader, then no control shows, not even a disabled one.
- [ ] **The form.** Given the control pressed, then a form opens at the top of the card, above the table, titled "New element of {concept}" (CH15), with focus in its first input. It has a Name input marked "· required" (CH16), the line "Its slug will be {slug}, made from the name." (CH17) and no slug input, and one input for each field the concept's properties name, marked required where the concept's JSON Schema requires it. Each field's input follows what it holds, per the guide's table: text, a text area for a description, digits for a number, a date with "Written like 2021-04-02." (CH28), "Yes" and "No" radio buttons, and for a field whose values are a concept's elements a chooser with "Filter the choices" (CH30) and "The elements of the concept **{concept}**." (CH31). The filled button reads "Make {name}" (CH26), then "Cancel" (CH27). Enter in a one-line input presses the filled button. Cancel closes the form at once, asking nothing, and focus returns to "New element".
- [ ] **Made.** Given a name and fields that fit, when the reader presses "Make {name}", then the button reads "Making {name}…" (CH32) and every control of the form is disabled until the answer. On `created`, the form closes, the Elements table reads the graph again and shows the new element's row, and a toast at the foot of the window reads "**Saved.** {name} was made." (CH35) with "Open {name}" (CH36), "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64). The toast has the role `status`, does not time out, and goes on "Close", on the next change, or on leaving the page.
- [ ] **Already made.** Given a name for which this instance's own element of the concept already exists, when the reader makes it, then nothing new is made and the toast reads "Nothing changed. {name} already has these field values." (CH37) with "Open {name}" opening that element.
- [ ] **Fields that need a change.** Given fields the concept's JSON Schema refuses (`invalid-fields` or `value-not-allowed`), then a failure panel stands at the top of the form with "Not saved" (CH43) and CH44's form for a new element, with the count. Under each input with a problem stands "**Needs a change:**" and what the JSON Schema requires (CH45), built by the guide's rule from the keyword that failed, its values and the field's own `examples` or `description`. The input carries `aria-invalid` and names its line by `aria-describedby`, and focus moves to the first such input. A keyword with no rule reads the guide's fallback line with "Show the technical details" (CH53). There is no "Save anyway" on a new element.
- [ ] **The operations report each problem's keyword.** Given a call to `create-element` or `update-node` with fields that do not fit, then the refusal lists, for each problem, its field path, its JSON Schema keyword and the keyword's values, as `check-node` reports a finding, beside the message it carries today. Command-line callers see no change in what they already read.
- [ ] **Any other refusal.** Given a held change to a protected concept (`protected-concept`), then the panel reads CH47. Given that the Explorer could not reach the graph, or the graph answered with an error of its own, then it reads CH52 with "Try again" (X33). Given any other refusal, then it reads CH43 and CH54, with "Show the technical details" (CH53) opening only the refusal's code. No page shows an operation's own message, a design number or a command name. A refusal by a rule offers no "Try again".
- [ ] **Looks and reach.** Given each state above, then it matches its screen in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but the failure panel. At 760 px the form's rows stack and nothing scrolls sideways.

## Concepts touched

The Explorer writes through `create-element`, which makes an element of the named concept and records a change entry. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The Architect resolves each on the instance.

- `39998:<SBA>:concept-header`: the concept a new element is made in.
- `39998:<SBA>:superset`: a new element is made directly under the concept's superset.
- `39998:<SBA>:json-schema`: the concept's JSON Schema, which says which fields are required and what each holds.
- `39998:<SBA>:property`: the concept's properties, which name the form's fields.
- `39998:<SBA>:word`: every new element is a word.

## Out of scope

- The box when a name is taken, with its three choices (story 5). Until it ships, a name in use by another node makes a second node, as `create-element` does today.
- The offer to make a required description optional (story 6). Until it ships, a required description left blank is a field that needs a change.
- Making an element directly in a set (`create-element`'s `set` input). It is made under the concept's superset.
- Editing a word, "Save anyway" and every other change control: Loom A12.6 to A12.14.
- A link-by-key field's chooser over the whole graph. A field whose values are a concept's elements is in scope.
- Signing or publishing the new element. `create-element` signs and sends nothing.

## Open questions

- None for the owner. For the Architect: how a page sends a change as the signed-in reader through the operations' web route, and what a concept with no usable JSON Schema shows in the form (its properties alone, with nothing marked required, is the guide's reading).

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0004-make-a-new-element-and-the-shared-change-pieces.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/4-make-a-new-element.test-plan.md`
- Review: (filled in after Review phase)

**Numbering.** Planned and reviewed as story 1, ADR 0001, on its own branch. Numbered 4 and 0004 when the branch took staging's stories 1 to 3 of this epic (Loom A12.2 to A12.4), which had taken those numbers first. Its earlier commits' messages still say #1.
