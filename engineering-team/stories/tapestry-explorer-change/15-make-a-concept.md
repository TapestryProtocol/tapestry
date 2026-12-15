# Story 15: Make a concept

**Status:** Done
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#15), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.6 (https://loom.brainstorm.world/t/A12.6).
**Depends on:** this epic's story 3, "A new concept requires only an element's name and slug" (Loom A12.4), Done. Story 4, "Make a new element, and the pieces every change shares" (the change control, the form, sending a change, the toast, the refusal panel), Done. Story 5, "The name is taken" (the box under Name and the read that looks a name up), Done. A short design addition for the new-concept form, not yet written (see "What is not yet designed").
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Who sees a change control", "Where a change control sits" (its row "A new concept": P1, head of the Concepts table card, CH2, `create-concept`), "The edit form", "Saving, and saved", "The toast", "The name is taken", "A refusal", "Keyboard, focus and names", "A narrow window"; and the page sections P1 (the Concepts table, B5) and P5 (a concept, B6 and B7). Its words file, section 4.9: CH1, CH2, CH15, CH16, CH17, CH26, CH27, CH32 to CH36, CH38 to CH43, CH47, CH52 to CH54, CH63, CH64; and section 5's L16.
**Drawings:** none yet. No screen in `product-team/guides/tapestry-explorer-wireframes-phase2/` or on the canvas draws the "New concept" control, the new-concept form, its name box or the page it lands on.
**Open design decisions it builds on** (the guide's "Decisions for review", approved by the owner 2026-12-15): 1 (who sees a control), 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code).

## Background

Every pass of the brain command line's agents made one to three concepts before it made any of their elements. Story 4 lets the owner or an admin make an element of a concept from the Explorer, but the concept itself must still be made with another tool. So making a concept comes early in this book; renaming and deleting a concept are rare and wait for Loom A12.13.

This story lets the owner or an admin make a concept from the Concepts page, with its names and its description, and takes them to the new concept's page, where "New element" makes its first element. Since story 3, a new concept's JSON Schema requires only each element's name and slug, so the first element can be made from its name alone.

It reuses what stories 4 and 5 built: the change control, the form in place, sending the change as the signed-in reader, the toast, the refusal panel, and the box that shows, while the reader types, what the graph already holds under that name. Story 5 left the box general so this story could put it on the new-concept form (ADR 0005 names that box as out of its own scope). The commonest mistake the agents made was a second node under a name already in use, and a second concept is the costliest such duplicate: its elements, sets and properties then split across two.

`create-concept` takes a singular name (required), a plural (left out, the name with an s) and a description (left out, "{Name} is a concept."). It makes the slug from the name, and no input sets one. It is safe to repeat: when one of this instance's own concepts was made with the name, it makes nothing and answers with that concept (`already-exists`), saying which of the plural and description given differ from what that concept holds. Firmware's concepts count among the instance's own, so a name such as "set" answers with firmware's concept. It refuses a name whose key another of this instance's concepts holds (`key-in-use`), a name or plural it cannot use (`bad-name`), and a description with a control character (`bad-description`).

## User-facing description

As an instance's owner or one of its admins, I want to make a concept from the Concepts page, with its name, its plural and a description, and land on its page ready to make its first element, so that I can start a new category of words without leaving the Explorer and without making a second concept under a name the graph already has.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. A string marked *(design addition)* is not yet worded: it comes from the design addition this story waits on, and binds at review once the owner approves it.

- [ ] **Who sees the control.** Given the owner or an admin on the whole graph's Concepts page, then the head of the Concepts table card has the text control "New concept" (CH2) at its right end. Given any other reader, then no control shows, not even a disabled one. Given the Concepts page inside a tapestry, then no control shows (Open question 4).
- [ ] **The form.** Given the control pressed, then a form opens at the top of the card, above the table, titled "New concept" (CH15), with focus in its first input. It has a Name input marked "· required" (CH16), the line "Its slug will be {slug}, made from the name." (CH17) and no slug input; a Plural input, not required, with a line under it that says what the plural will be when it is left empty *(design addition)*; and a Description text area, not required. The filled button reads "Make {concept}" (CH26) with the name as typed, then "Cancel" (CH27). Enter in a one-line input presses the filled button. Cancel closes the form at once, asking nothing, and focus returns to "New concept".
- [ ] **The name is taken.** Given the form open, when the reader leaves the Name input or stops typing for a moment, then the Explorer looks for the concepts of the graph whose singular or plural name is the typed name, case aside. With none, no box shows. With one or more, the box of story 5 stands under the Name input, named by it through `aria-describedby`, with a first line in the concept form of CH38 *(design addition)* and one row for each concept: its name in semibold, over one line with who made it and its tapestryKey cut to 8 characters, and "Open this {name}" (CH39), which opens that concept's page. Its last row is "A new {name}" with a concept's line in the form of CH41 *(design addition)* and the control "Make a new {name}" (CH41). Until the reader chooses it, the slug line, Plural, Description and the filled button stay hidden, and only "Cancel" shows under the box; choosing it shows them.
- [ ] **Already made here.** Given that one of this instance's own concepts was made with the typed name, then the box says so in the concept form of CH42 *(design addition)*, or, for a concept that comes with the firmware, says that instead *(design addition)*. That concept's row offers "Open this {name}" (CH39), and the box has no third choice.
- [ ] **Made.** Given a name that makes a new concept, when the reader presses "Make {concept}", then the button reads "Making {name}…" (CH32), {name} the typed name, and every control of the form is disabled until the answer. On `created`, the new concept's page opens on its Elements tab, whose table reads "The elements of the concept **{concept}** will show here. Press “New element” to make the first one." (CH63) with "New element" (CH1) at the head of its card, and focus on "New element". The toast reads "**Saved.** {name} was made." (CH35), {name} the concept's name, with "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64), and no "Open {name}". The page shows the names and the description the reader gave, or the operation's own when left out, and the Concepts table lists the new concept.
- [ ] **Already made, found only at the end.** Given that the operation answers `already-exists` (the box did not show it, for instance because the concept was made while the form was open), then nothing is made, that concept's page opens on its Elements tab, and the toast says that nothing changed *(design addition)*. When the plural or the description given differs from what that concept holds, the toast says that they were not saved *(design addition)*. For a concept that comes with the firmware, the toast says so *(design addition)*.
- [ ] **Refused.** Given a name or plural the operation cannot use (`bad-name`), then a problem line stands under that input *(design addition)*, which names it through `aria-describedby`, and focus moves to it. Given a description refused (`bad-description`), the same under the Description input. Given a name whose key another of this instance's concepts holds (`key-in-use`), then the failure panel at the top of the form says that the concept was not made, names the concept that holds the key, and asks for another name *(design addition)*. Given a held change (`protected-concept`), it reads CH47. Given that the Explorer could not reach the graph, or the graph answered with an error of its own, it reads CH52 with "Try again" (X33). Given any other refusal, it reads CH43 and CH54, with "Show the technical details" (CH53) opening only the refusal's code. Everything typed stays. No page shows an operation's own message, a design number or a command name.
- [ ] **An empty Concepts table, for a writer.** Given the owner or an admin on a graph with no concept, then the empty table's body no longer says that concepts are added on the Dashboard, outside the Explorer (L16), but points to "New concept" *(design addition)*, as CH63 does for an empty Elements table. Any other reader still reads L16.
- [ ] **Looks and reach.** Given each state above, then it matches the design addition's drawings in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel. The toast has the role `status` and the failure panel the role `alert`. Under 1024 px the form's rows stack, and at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `create-concept`, which makes a concept's header and its seven other core nodes and records a change entry. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The Architect resolves each on the instance.

- `39998:<SBA>:concept-header`: the concept made is an element of it; the box lists elements of it.
- `39998:<SBA>:superset`: the new concept's superset.
- `39998:<SBA>:json-schema`: the new concept's JSON Schema, which requires only each element's name and slug (story 3).
- `39998:<SBA>:property`: the new concept's primary property, and its Properties Set under property's superset.
- `39998:<SBA>:word`: the new concept's superset goes under word's superset, so each of its elements is an instance of word.

## Out of scope

- Renaming or deleting a concept (Loom A12.13), and changing a concept's plural or description after it is made.
- A concept's properties (Loom A12.9) and its sets (Loom A12.11). The new concept has only its primary property; its first elements need only a name.
- Making a concept inside a tapestry, or adding a concept to a tapestry's list: changing a tapestry's members is outside this book.
- Placing the new concept under another concept than **word**, and bringing a concept under the concept **word**.
- The operation's near matches: a concept with the same slug from another author, a plural and singular swapped beyond the box's own match, or a concept that shares a word with the name (`pet dog` beside `dog`). `create-concept` returns them after a make; showing them is a later task.
- Turning an existing word into a concept, or adding a word that is not a concept to the box's rows.
- Signing or publishing the new concept. `create-concept` signs and sends nothing.

## Open questions

**Decided by the owner, 2026-12-15:** questions 1 to 6 as recommended below. The design addition (6) comes before Architecture.

1. **Which names the form asks for, and which are required.** Recommended: Name (required, the singular), Plural (optional) and Description (optional), as `create-concept` takes them, and no slug input, as on the new-element form. The line under Plural shows the plural the operation will make when Plural is left empty, so a reader sees "persons" or "boxs" before it is made and can type the right one: the plural names the concept's superset and its sets. Description stays optional, as the operation has it; left empty, the operation stores "{Name} is a concept." The alternative, a required description, would add a rule the operation does not hold.
2. **Whether the name box guards a new concept's name.** Recommended: yes, story 5's box, listing only concepts, matched by their singular or their plural name, case aside, so "dogs" typed beside an existing **dog** shows it. A word that is an element of some concept but not itself a concept is not listed: making a concept of that name is not a duplicate concept. The operation's wider near matches (shared words, another author's same slug) stay out of this story. The alternative, every node with the name as on the new-element form, shows rows the reader can do nothing with here, since "Add this {name} to {concept}" has no meaning for a new concept.
3. **What happens after success.** Recommended: the new concept's page opens on its Elements tab (not its Overview), the empty table already says "Press “New element” to make the first one." (CH63), focus lands on "New element", and the toast CH35 shows without "Open {name}", since the reader is already there. Loom A12.6 asks for "its page, ready for New element". The alternative, the Overview tab, shows the names and description just typed but puts "New element" a tab away.
4. **The Concepts page inside a tapestry.** Recommended: no "New concept" there. A concept made from it would not be in the tapestry's list, so it would vanish from the page the reader made it on; changing a tapestry's members is outside this book.
5. **`already-exists` with a different plural or description.** Recommended: open the existing concept's page and say in the toast that nothing changed and that the plural or description given was not saved, because the concept keeps its own. The box should catch this case first, so it is rare.
6. **The design addition.** Recommended: a short addition to the guide's section, as story 6 had, drawing the control on P1, the form, its box, a refusal, the landing with its toast, narrow and Dark, and wording every string marked *(design addition)* above. The owner approves it before Architecture.

For the Architect:

- How the form shows the slug and the default plural that `create-concept` will make, exactly as it will make them.
- How the box finds concepts by their plural as well as their singular name, and which concept `create-concept` would answer `already-exists` with for a name (story 5's read takes a concept for an element's repeat; a concept's repeat is another rule).
- How the `key-in-use` panel names the concept that holds the key, when the refusal carries its name only in the operation's own message.

## What is not yet designed

The design round (Loom A12.1) gave this task its control, its place and three strings (CH2, CH15's "New concept", CH26's "Make {concept}"), and no drawing. Missing:

- **Drawings.** The "New concept" control in the Concepts table card's head (the Main screen draws only a word's page); the new-concept form; its name box; a refusal in it; the concept page it lands on, with its toast; the narrow width; Dark.
- **Words.** The labels of the Plural and Description inputs, and the line under Plural; the box's concept forms of CH38, CH41's line and CH42, and its firmware form; the toast for `already-exists`, with its "not saved" and firmware forms (CH37 speaks of field values); the problem lines for `bad-name` and `bad-description`; the panel for `key-in-use` (a new row in CH48's form); and L16's form for a reader who may write.
- **Placement and focus.** Which tab the reader lands on, and where focus goes there (Open question 3).

## Deviations

Small judgment calls made in Implementation (ADR 0015), one line each:

- **The toast's page.** Story 7's delete build (PR #485), merged into this branch from staging before the build, already gave `show(toast, { path })` and a path effect that keeps a toast on the page it names. Decision 8's `at` is taken as the same thing: `show` uses `t.at` when no `path` is given, and the form passes `at`. No second mechanism.
- **The two toast bases.** The form's toasts carry a `className` (`explorer-concept-toast-made`, 200 px; `explorer-concept-toast-same`, 320 px), which `Toast` adds to its own, so only these toasts take the drawing's bases. Every other toast keeps the shared 240 px.
- **No `.explorer-concept-form` block.** Once owner decision 1 fixed the shared rules, the drawing matches them everywhere. Under 1024 px the shared input rule (`max-width: none`) would also widen every form's text area, which carries `explorer-input`; the shared narrow block keeps `.explorer-change-form .explorer-textarea` at prose width, as each change form's drawing does (NewElement.dc.html:69, NameTaken.dc.html:100, NewConcept.dc.html:208). That left nothing for the concept form alone, so the class is passed to ChangeForm but no rule names it (review round 1, finding 1).
- **CH146 is filled whole from the preview.** "{Name} is a concept." in CH146 is replaced by `previewOf(name).description`, so the quoted sentence is the operation's own, with no title-casing on the page.
- **`not-installed` moves no focus.** Decision 9 names a focus move for `key-in-use` alone; the not-installed panel leaves focus where it was.
- **`bad-name` with no `input`** stands under Name with CH154's last form and "Show the technical details", per Decision 9's table ("null, or no input").
- **lookup-name's concept mode** reads every keyed header the point of view keeps (tapestryKey not `''` and not `'{}'`), then their names through `K.headersByKey`, and matches, counts and pages in JS, as Decision 2 says.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/15-make-a-concept.md`
