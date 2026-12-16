# Story 16: A property's values from a concept

**Status:** Done
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#16), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.9 (https://loom.brainstorm.world/t/A12.9), part 2 of 2. Story 18, "A concept's properties: add, change and remove one", is part 1. Loom's own page could not be read at planning (it asks for sign-in), so the story works from the design guide's row for the task and the PRD.
**Depends on:** this epic's story 18 (the Properties card's controls, its rows, its toasts and refusals), which this story extends. Story 4 (the chooser, the toast, the refusal panel), Done. Story 15, "Make a concept" (ADR 0015), for the shared form's looks. A design addition, not yet written (see "What is not yet designed").
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Who sees a change control", "Where a change control sits", "The chooser", "Saving, and saved", "The toast", "A refusal", "Keyboard, focus and names", "A narrow window"; and the page section P5 with B9, the Properties table, its column "Takes its values from". Its words file: section 4.9, CH30, CH34, CH43, CH47, CH52 to CH54, CH64; and X116, whose "Takes its values from" reads "No concept" when empty.
**Drawings:** none yet.
**Design decisions it builds on** (the guide's "Decisions for review", approved by the owner 2026-12-15): 1, 3, 6 and 7, as story 18.

## Background

Where a property's values come from is the ENUMERATES relationship from a concept's superset to the property. With it, each value of the property names one element of that concept, and the graph refuses a value that names anything else: `breed` of **dog** takes its values from the elements of **dog breed**. The PRD put connecting and deleting one in Phase 2 (§8.3); the first version's Properties table and property page only say whether one exists.

The operations exist. `enumerate` links a property that holds text, or a list of text, to a concept's superset; it changes no element, and it counts the concept's elements whose values the link does not allow, refusing nothing. `unenumerate` takes the link out. Each records a change entry and signs nothing, each changes only this instance's own concepts, firmware's aside, and each refuses an admin's write on a protected concept. A property takes its values from one concept at a time, and no operation swaps one concept for another in one write.

## User-facing description

As an instance's owner or one of its admins, on a concept's Properties tab, I want to choose the concept a property's values come from, and stop taking them from one, so that each value of that property names an element of the concept I chose, and I see at once how many of the concept's elements hold a value it does not allow.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. A string marked *(design addition)* is not yet worded: it comes from the design addition this story waits on, and binds at review once the owner approves it.

- [ ] **1. Who sees the controls.** The same readers and rows as story 18: the owner or an admin, on the Properties tab of one of this instance's own concepts, on any row but the primary property's and a row whose property node another author made. Given any other reader, concept or row, then none shows, not even a disabled one.
- [ ] **2. Choose where its values come from.** Given a row whose property holds text or a list of text and takes its values from no concept, then it has a control to choose a concept *(design addition)*, which opens a chooser over the graph's concepts with "Filter the choices" (CH30) and a caption *(design addition)*. It lists only concepts the operation takes: not **word**, not the concept keyed `graphContext`, and not a concept with no superset or more than one. Choosing one sends the change at once, asking nothing. On `enumerated`, "Takes its values from" names the chosen concept as a link, and the toast says so *(design addition)*, with "See the change" (CH34) and "Close" (CH64). On `already-enumerated`, the toast says nothing changed *(design addition)*. A row whose property holds anything else has no such control.
- [ ] **3. Values the link does not allow.** Given a new source under which some of the concept's elements hold a value that names no element of that concept, then the toast says how many, with a way to the concept's Elements tab *(design addition)*. Given none, it says nothing about them. No element changes.
- [ ] **4. Stop taking its values from a concept.** Given a row whose property takes its values from a concept, then it has a control naming that concept *(design addition)*. Pressing it sends the change at once, asking nothing. On `unenumerated`, "Takes its values from" reads "No concept", and the toast says so *(design addition)*, with "See the change" and "Close"; on `not-enumerated`, the toast says nothing changed. Choosing another concept is these two changes, one after the other.
- [ ] **5. Refused.** Given a refusal, then a failure panel stands at the top of the card, with a title that says what did not happen *(design addition)*. `protected-concept` reads CH47. Given that the Explorer could not reach the graph, or the graph answered with an error of its own, it reads CH52 with "Try again" (X33). `refuses-references` (the property's own JSON Schema would refuse every value naming an element), `enumerated-elsewhere` (another reader linked it to another concept first), `not-enumerable`, `reserved-source` and `no-superset` each get a sentence that says why and what to do *(design addition)*. Any other refusal reads CH43 and CH54, with "Show the technical details" (CH53) opening only its code. No page shows an operation's own message, a design number or a command name.
- [ ] **6. Looks and reach.** Given each state above, then it matches the design addition's drawings in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel. The toast has the role `status` and the failure panel the role `alert`. Each control's accessible name names its property and concept in full. Esc closes the chooser and returns focus to its control; choosing closes it too. Under 1024 px a row's controls fall under its text, and at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `enumerate` and `unenumerate`. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The Architect resolves each on the instance.

- `39998:<SBA>:property`: the property whose values come from a concept.
- `39998:<SBA>:superset`: the superset of the concept the values come from, where the ENUMERATES starts.
- `39998:<SBA>:concept-header`: the concept whose properties these are, and the concept chosen as the source.

## Out of scope

- Adding, changing and removing a property. Story 18.
- Choosing a source on the add form: the reader adds the property first, then chooses its source on its row (story 18, owner's decision 5).
- Swapping one source for another in one write. No operation does it, and `batch` takes no such steps.
- Taking a property's values from an ordinary set (PRD open question 42): `enumerate` takes a concept's superset only.
- The second shape of ENUMERATES that firmware writes, to a concept's JSON Schema node: the operations do not read it.
- Changing the elements whose values the link does not allow. The toast counts them; each is changed on its own page.

## Open questions

**Decided by the owner, 2026-12-15:**

1. **A story of its own.** Loom A12.9 splits in two; this is its second part, after story 18.
2. **No question before choosing or stopping.** Neither deletes anything, each is recorded in a change entry, and the other control undoes it. The toast counts the elements whose values the new source does not allow.
3. **Not on the add form.** The source is chosen on the property's row, after the property is made.
4. **Changing the source is stop, then choose.** Two presses, each a write the reader sees answered; no new operation.
5. **The design addition: yes.** A short addition to the guide's section, approved by the owner before Architecture.

For the Architect:

- Which concepts the chooser can know the operation would refuse as a source before it is sent (`reserved-source`, `no-superset`).
- What `update-property` (story 18) does to a property with a source when its type becomes one that cannot hold a reference, and so whether a row's choose control must follow its type after a change.

## What is not yet designed

No string and no drawing exist for this story. The design addition's new strings take the ids CH200 to CH219 in the words file. Missing:

- **Drawings.** A row's choose and stop controls; the concept chooser, with its caption; a refusal; each toast; narrow width; Dark.
- **Words.** Each control and its accessible name; the chooser's caption; every toast (values from a concept, values from no concept, each "nothing changed"), with the count of elements whose values the source does not allow; the panel titles; the sentences for `refuses-references`, `enumerated-elsewhere`, `not-enumerable`, `reserved-source` and `no-superset`.
- **Placement.** Where the two controls stand on a row beside story 18's, in or after the column "Takes its values from".

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0016-a-propertys-values-from-a-concept.md` (Proposed)
- Test plan: `engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md` (PASS, 2026-12-16)

## Deviations

Small judgment calls made in Implementation (ADR 0016), one line each:

- **list-concepts counts supersets in a second read of the page, not inside the page's statement.** Decision 4's `COUNT { MATCH … RETURN DISTINCT s.tapestryKey }` cannot run on the stack-free graph fake (`test/helpers/pathCypherFake.js` stops at `RETURN` inside `COUNT {}`), so list-concepts reads `count(DISTINCT s.tapestryKey)` for the page's keys once per page and hands it to the same `sourceRefusal` graph enumerate uses. Same answer, same parity with enumerate's `sourceOf`; the Tester's fake was not changed.
- **`asSource`'s enum lists `null`.** Under ajv 8 a nullable enum must name null, as adopt, list-set-links and check-elements do; without it LC17 and LO13 reject every row whose `asSource` is null. This makes VC14 fail at `test/operations/graph/values-from-a-concept.test.js` line 384, which wants the enum to be exactly `['reserved-source', 'no-superset']`. Reported to the Tester; the test line was not changed.
- **`holdsReference` on describe-concept has no enum.** The ADR names its three readings but no enum; the schema says them in its description.
- **`typeWords` is copied into explorerChange.js.** The module requires nothing (its own rule), so the X117 lookup for CH216's `{type}` is a local copy of the concept page's.
- **The chooser card's rows are buttons in a list, not a listbox.** As the floating chooser's rows are (story 4); the drawing's `role="listbox"` markup is its sketch of the same rows.
- **The chooser card's names carry `body-small` on their own span**, as the drawing's markup does (line 336), since the shared row rule's `font: inherit` overrides the button's class. Found in the browser check.
- **A values control that wraps keeps its lines to the left** (`.explorer-property-stack .explorer-text-control { text-align: left }`, the drawing's `.tc`, line 16). The shared Explorer control rule centers a wrapped button's lines. Found in the browser check.
- **The chooser card's filter box fills the card** (`.pp-box .inp { max-width: none }`, line 72); the shared change-form rule caps it otherwise. Found in the browser check.
- **`ChooserShell` puts focus in its filter box only when `inline`.** The floating chooser keeps the focus rules it had.
- **Four test lines left failing for the Tester, unedited.** VC14 (above). VP6 at `test/tapestry-explorer-values.test.js` line 1362 flags any toast holding CH187's first 12 characters filled for n, but CH208's many and "at least" forms begin with the same 12 ("2 elements of dog …"), so the right words fail it. LP7 in `test/operations/graph/list-concepts-placement.test.js` lists a row's keys exactly and has no `asSource`. S4 in `test/tapestry-explorer-wiring.test.js` has no enumerate or unenumerate among the Explorer's addresses. VL11 waits for story 20's `editRows`, which is on staging only.
