# Story 11: Rename a concept, and delete one

**Status:** Done
**Created:** 2026-12-15
**Type:** Feature

**Epic:** `tapestry-explorer-change` (#11), `engineering-team/epics/tapestry-explorer-change.md`
**Book:** `engineering-team/audits/tapestry-explorer-change-the-graph/book.md` (PRD-backed)
**Loom:** A12.13 (https://loom.brainstorm.world/t/A12.13).
**Depends on:** this epic's story 4, "Make a new element, and the pieces every change shares" (the change control, the form in place, sending a change, the toast, the failure panel and the refusal in the reader's words), Done. Story 5, "The name is taken" (the box under Name), Done. Story 15, "Make a concept" (Loom A12.6, branch `A12.6-make-a-concept`, not yet merged): the concept form of the name box, the problem lines for a concept's name and plural, and a `key-in-use` refusal that names the concept holding the key. Story 7, "Delete a node, saying first what goes with it" (Loom A12.14, pull request #485, in review): the confirm card, its delete control, its blocked panel, and a toast that survives the move to another page. A design addition for renaming and deleting a concept, not yet written (see "What is not yet designed").
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md`, section "Changing the graph: the pieces every change shares": "Who sees a change control", "Where a change control sits" (its row "Renaming or deleting a concept": P5, right end of the title row, CH12 and CH13, `update-concept` and `delete-concept`), "The edit form", "Saving, and saved", "The toast", "The name is taken", "A refusal", "Confirm before a destructive change", "Keyboard, focus and names", "A narrow window", and inside "Relationships, sets and moving an element" the parts "Sets (A12.11)" (its blocked delete card) and "Deleting a node (A12.14)"; the page section P5 (a concept, B6 and B31). Its words file, section 4.9: CH12, CH13, CH16, CH27, CH32 to CH34, CH43, CH47, CH50, CH52 to CH60, CH64, CH122 to CH125, CH142, and X33.
**Drawings:** `ConfirmDelete.dc.html` and `DarkConfirm.dc.html` in `product-team/guides/tapestry-explorer-wireframes-phase2/` draw a word's confirm card. No screen draws a concept's title row with its two controls, the rename form, or a concept's confirm card.
**Design decisions it builds on** (the guide's "Decisions for review", built on their recommendations by the owner's choice): 1 (who sees a control), 3 (an admin sees the controls on a protected concept), 4 (Cancel asks nothing), 5 (no red on a confirm), 6 (the toast stays until closed), 7 (an unworded refusal shows only its code), 8 (no word of undo on the delete confirmation), 19 (a delete never takes a node's other relationships with it).

## Background

The Explorer can now make a concept (story 15, Loom A12.6) and make its elements (story 4). A concept made with a misspelt name, or a wrong plural, can only be renamed from the command line, and a concept made by mistake can only be deleted there. This story puts both changes on the concept's own page, at the right end of its title row: "Rename {concept}" (CH12) and "Delete {concept}…" (CH13).

**Renaming.** `update-concept` changes a concept's singular name and its plural. The names change wherever the graph shows them: the title, the kind line, and the names and titles of the concept's core nodes that were made from the old names (a core node's name edited by hand keeps it). What a concept is filed by does not change: its slug, its concept key, its address and its tapestryKeys stay as they were. The concept key names the section of each element's JSON, and it never changes (the rule story 15's words give the reader), so every element, the JSON Schema and every field mark go on working after a rename. One exception the operation holds: a concept whose stored JSON holds no concept key, such as one an import brought, takes its key from its singular name, so a rename moves its key (Open question 4). Only this instance's own concepts change, not firmware's and not another author's. A concept with a letter then differs from that letter until it is sent again, which the operation reports.

**Deleting.** `delete-concept` deletes one of this instance's own concepts whole: its header, its core nodes and its property nodes, each with its tags and relationships, and its places under other concepts. No other node is deleted. It deletes nothing while the concept still holds elements, sets or other concepts, while a field elsewhere takes its values from it or names one of its nodes, while a tapestry lists it, while another author's letter points at it, or while a plain relationship joins one of its nodes to another node. Its dry run answers what a delete would take, or everything in its way, and changes nothing.

Neo4j is the definitive self of the instance (CLAUDE.md, principle 4). A concept made in the Explorer may have no letter anywhere: once deleted, only the change entry the operation records keeps it, and no operation puts it back yet. So the confirm card lists every node and every relationship that goes, exactly as the dry run returns them, before anything is deleted.

## User-facing description

As an instance's owner or one of its admins, on the page of one of my instance's own concepts, I want to rename it, and to delete it after seeing everything that goes with it, so that I can fix a concept's names, or take away a concept made by mistake, without the command line, without breaking its elements, and without surprises.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. A string marked *(design addition)* is not yet worded: it comes from the design addition this story waits on, and binds at review once the owner approves it.

**Who sees the controls**

- [ ] Given the owner or an admin on the page of one of this instance's own concepts (made with the instance's assistant key), then the right end of the title row holds "Rename {concept}" (CH12), then "Delete {concept}…" (CH13), {concept} the concept's singular name. Given a concept made with the owner's own key, then only "Delete {concept}…" shows (Open question 3). Given a concept that comes with the firmware, a concept another author made, or a concept the server finds by its name, then neither control shows, and the title row reads as it does today. Given any reader the operations do not let write, then neither shows, not even disabled. Given an admin on a concept the owner protects, then both show (decision 3), and a change comes back as CH47.

**Renaming**

- [ ] **The form.** Given "Rename {concept}" pressed, then a form opens in place under the title row *(design addition: its place and title)*, the control reads as open, and focus moves to the Name input. It holds the Name input, marked "· required" (CH16), and the Plural input *(design addition: its label)*, each filled with the concept's own name. Under them a line says what the rename leaves as it was: the slug and the concept key, each in mono *(design addition)*. The filled button names the change with the new name *(design addition)*, then "Cancel" (CH27). Enter in an input presses the filled button. Cancel closes the form at once, asking nothing, and focus returns to "Rename {concept}".
- [ ] **Another concept has the name.** Given the reader types a name that another concept of the graph holds as its singular or its plural, case aside, when they leave the Name input or stop typing for a moment, then the concept form of the name box (story 15, Loom A12.6) stands under the Name input, named by it through `aria-describedby`, with one row for each such concept and "Open the concept {name}" on each *(design addition: its first line, for a rename)*. It blocks nothing: the reader may still rename (Open question 5). The concept being renamed is never one of its rows.
- [ ] **Renamed.** Given a new name or plural sent, then the button reads "Saving {name}…" (CH32) and every control of the form is disabled until the answer. On `updated`, the form closes, the reader stays on the same page at the same address, and every place the page names the concept shows the new names: the title, the kind line, the Overview's "Names" row, and the Core nodes tab, where each core node whose name came from the old names now has one from the new names, and a core node named by hand keeps its name. The Elements tab lists the same elements with the same marks as before. The toast says the concept was renamed, from the old name to the new *(design addition)*, with "See the change" (CH34), which opens the change entry the operation recorded, and "Close" (CH64). When the concept has a letter, which now differs from the graph, the toast says so in one more sentence *(design addition)*. Focus returns to "Rename {concept}", which now reads the new name.
- [ ] **Nothing changed.** Given names sent that the concept already holds (`unchanged`), then the form closes and the toast says that nothing changed *(design addition)*, with "Close" alone.
- [ ] **Refused.** Given a name or plural the operation cannot use (`bad-name`), then a problem line in the form of story 15's concept name lines stands under that input *(design addition: its rename form)*, which names it through `aria-describedby`, and focus moves to it. Given a new singular name the server keeps for one of its own concepts (`name-keyed`), the same under Name *(design addition)*. Given a name whose concept key another of this instance's concepts holds (`key-in-use`, only for a concept whose JSON holds no key), then the failure panel at the top of the form says the concept keeps its name, names the concept that holds the key, and asks for another name *(design addition)*. Given the concept deleted since the page read it (`unknown-concept`), the panel says so *(design addition)*. Given a held change (`protected-concept`), CH47. Given that the Explorer could not reach the graph, or the graph answered with an error of its own, CH52 with "Try again" (X33). Given any other refusal, CH43 and CH54, with "Show the technical details" (CH53) opening only the refusal's code. Everything typed stays.

**Deleting**

- [ ] **The confirm card.** Given "Delete {concept}…" pressed, then the confirm card of story 7 (Loom A12.14) opens in place under the title row from `delete-concept`'s dry run, the control reads as open, and the card's title "Delete {concept}?" (CH55) takes focus. Under "Deleting {concept} also deletes:" (CH56) the list holds exactly what the dry run returns: one row for each node that goes with the concept, by its role and name (its superset, its JSON Schema, its primary property, its set of properties, its three graphs, and each of its property nodes) *(design addition: the words of a node row)*; one row for each relationship that ends at a node that stays, written as story 7 writes one ("Rover `LIVES_ON` the farm"), its type in mono, such as the link from the superset of dog to the superset of word; and one row for the tags (CH142). Past 10 rows the list ends "and {n} more" (CH57). Then "Nothing else is deleted." (CH58), the filled button "Delete {concept}" (CH59) and "Keep {concept}" (CH60). "Keep {concept}" or Esc closes the card and focus returns to the control. No red.
- [ ] **Blocked.** Given the dry run answers `blocked`, then the card is a failure panel titled "{concept} is not deleted" with CH50's sentence, one row for each reason with its count and its way on, and no delete button: elements, sets or other concepts in it (`not-empty`), in the concept form of CH122 *(design addition)*, with links to the concept's Elements and Sets tabs as its way on; fields that take their values from it or name one of its nodes, or a tapestry that lists it (`in-use`), in the concept form of CH123 *(design addition)*; another author's letter that points at it (`claimed`), CH124; other relationships between its nodes and other nodes (`still-linked`), in the concept form of CH125 *(design addition)*. The Explorer never asks the operation to take those relationships with it (decision 19).
- [ ] **Deleted.** Given "Delete {concept}" pressed, then every control of the card is disabled until the answer. On `deleted`, the Explorer opens the Concepts page of the graph in view, where the concept no longer stands in the table, and the toast says the concept was deleted *(design addition)*, with "See the change" (CH34) and "Close" (CH64). When the concept's letters stay where they were sent, one more sentence says that importing them again would make the concept again, as CH139 does for a word *(design addition)*. Focus moves to the Concepts table card's head.
- [ ] **Already gone, and other refusals.** Given another reader deleted the concept first (`already-gone`, from the dry run or from the delete), then the Explorer opens the same Concepts page, and the toast says nothing changed and the concept was already deleted *(design addition)*, with "Close" alone. Given the dry run or the delete refused, then a failure panel stands in the card's place, titled "{concept} is not deleted" (CH50's title): CH47 for `protected-concept`; CH52 with "Try again" (X33) when the Explorer could not reach the graph; worded sentences for a concept with a part another concept shares (`shared-part`), with no superset (`no-superset`) and with too many relationships for one delete (`too-many-relationships`) *(design addition)*; CH54 with "Show the technical details" (CH53) for any other. No page shows an operation's own message, a design number or a command name.

**Looks and reach**

- [ ] Given each state above, then it matches the design addition's drawings in Light and in Dark: 44 px targets, the 2 px focus outline, no motion, nothing red but a failure panel. The toast has the role `status`, the failure panel the role `alert`. "Rename {concept}" comes before "Delete {concept}…" in the tab order, and each control's accessible name names the concept. Under 1024 px the two controls fall under the title at its left edge, and the form's rows stack; at 760 px nothing scrolls sideways.

## Concepts touched

The Explorer writes through `update-concept` and through `delete-concept`, first with `dryRun: true`. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule). The Architect resolves each on the instance.

- `39998:<SBA>:concept-header`: the concept renamed or deleted is an element of it; its header is the node each operation names.
- `39998:<SBA>:superset`: the renamed concept's superset takes a name from the new plural; a deleted concept's superset goes with it.
- `39998:<SBA>:json-schema`: renamed with the concept where its name came from the old one; deleted with it. A rename never changes what it requires.
- `39998:<SBA>:property`: the concept's primary property and its property nodes, which a delete takes.
- `39998:<SBA>:properties-set`, `39998:<SBA>:property-tree-graph`, `39998:<SBA>:concept-graph`, `39998:<SBA>:core-nodes-graph`: the rest of the concept's core nodes, renamed where their names came from the old names, and deleted with it.
- `39998:<SBA>:word`: a deleted concept's superset leaves the superset of word; the dry run lists that link.

## Out of scope

- Changing a concept's description (Open question 2) or its slug. `update-concept` takes both; this story sends neither.
- Renaming a set (no operation renames one) or a property (Loom A12.9).
- Clearing a block from the card: emptying the concept, changing the fields that take values from it, taking it out of a tapestry's list, or removing its other relationships. The blocked panel says the way on and links to the concept's own tabs; the work happens there or in later tasks.
- Deleting with `withLinks` (decision 19).
- Undo, from the change entry (decision 8).
- Signing or sending a new letter for a renamed concept. Sharing belongs to a later phase.
- Any change to a concept that comes with the firmware, another author's concept, or a concept the server finds by its name.
- A sentence on the title row of a concept with no controls saying why none shows (Open question 6).

## Open questions

**Decided by the owner, 2026-12-15:** questions 1 to 7 as recommended.

For the owner, each with a recommendation:

1. **One story or two.** Renaming and deleting share only the title row and who sees the controls; each has its own form, answers and refusals, and the story has twelve criteria. Recommended: keep one story, as Loom A12.13 is one task and both controls stand side by side, and let the Architect phase them in order (rename first) in one ADR. The alternative is a split into "rename a concept" and "delete a concept", which needs a second story number from the epic.
2. **The description.** Story 15 left "changing a concept's plural or description after it is made" for later. The plural is a name and is renamed here. Recommended: leave the description out of this story. By the guide's rule a control sits in the card it changes, and the description stands in the Overview's card, not in the title row; it is a small follow-up with its own control there.
3. **A concept made with the owner's own key.** `update-concept` changes only the concepts the instance's assistant made, while `delete-concept` deletes the owner's key's concepts too. So such a concept shows "Delete" and no "Rename". Recommended: build it as the operations answer, by the rule that a control the operation would refuse every time does not show, and put the asymmetry to the owner as design decision 12 did for `update-property`.
4. **A concept whose JSON holds no concept key.** For such a concept, mostly ones an import brought, a rename moves the concept key with the singular name, which the words of story 15 say never happens. Recommended: offer the rename, and in its place in the form say, before the reader saves, that the concept key will change from the old to the new, both in mono *(design addition)*. The Architect confirms what such a rename does to the sections already filed under the old key in each element's JSON, and if it orphans them, the owner decides whether the Explorer offers only the plural there.
5. **A name another concept holds.** `update-concept` lets two concepts with a concept key each take one name. Story 5 and story 15 guard a new name because a second node under a name in use is the commonest mistake. Recommended: show the concept name box while the reader types, as a warning with "Open the concept {name}", and block nothing, since the operation allows it and the Explorer adds no rule of its own.
6. **What the title row of a firmware concept says.** Recommended: nothing. The controls do not show, as on another author's word, and a line on every firmware concept's page would put a sentence in the way of reading for a change the reader did not ask for.
7. **Where the reader lands after a delete.** Recommended: the Concepts page of the graph in view, with focus on its table's head, where the reader sees the concept gone. It follows decision 21, which takes the reader to the nearest page that still lists what was deleted.

For the Architect:

- How the page knows, from what it already reads, whether the concept is the instance's own, made with the owner's key, firmware's or kept by the server for its name, and the smallest honest read for any case it cannot know.
- How the confirm card of story 7 (Loom A12.14) takes a concept's dry run, whose list holds nodes as well as relationships and tags.
- How the `key-in-use` panel names the concept that holds the key, when `update-concept`'s refusal carries it only in the operation's own message (ADR 0015 of story 15, Decision 4, left it for this task).

## What is not yet designed

The design round (Loom A12.1) gave this task its two controls, their place and the operations, and no drawing. Missing:

- **Drawings.** A concept's title row with "Rename {concept}" and "Delete {concept}…"; the rename form in place, with the name box over it; a rename refusal; the renamed page with its toast; a concept's confirm card with node rows; its blocked panel; the Concepts page after a delete, with its toast; the narrow width; Dark.
- **Words** (ids CH280 to CH309 are set aside for them in the words file, section 4.9). The rename form's title, its Plural label, the line that says the slug and concept key stay (and its form when the key moves), its filled button and its saving state; the name box's first line for a rename; the toasts for renamed, unchanged, and a letter now out of date; the problem lines for `bad-name` and `name-keyed` in a rename; the panels for `key-in-use` and `unknown-concept` in a rename; the confirm card's node row; the concept forms of CH122, CH123 and CH125; the toasts after a concept is deleted, with its letters' sentence, and when it was already deleted; the sentences for `shared-part`, `no-superset` and `too-many-relationships`.
- **Placement and focus.** Where the rename form opens and where focus goes after a rename; the landing after a delete (Open question 7).

## Deviations

Small judgment calls made in Implementation (ADR 0011), one line each:

- **`renameBox` takes `{ typed, self, concept }`.** Decision 5 names `{ typed, self }`; CH283 fills `{concept}`, the name of the concept being renamed, so the rule takes it too (the owner's choice, 2026-12-15).
- **`keyLine` returns null for a concept whose JSON holds no concept key.** Owner decision 1 offers that concept its Plural alone; the form shows CH303 over Plural (named by Plural's `aria-describedby`) and sends `{ concept, plural }` with no name. CH281 keeps its two forms, for the slug stored and for the slug that follows the name.
- **CH303 is in the words module,** generated with CH12, CH13, CH124 and CH280 to CH302 from the words file, verbatim.
- **`holderOf` is shared.** `_concepts.js` gains `holderOf(held)` (`{ tapestryKey, name, key }`), which `update-concept`'s `key-in-use` refusal carries as `holder` (Decision 7); `create-concept` now builds its own `holder` through it, with the same three fields as before.
- **`authorAs` moved to `reads.js`.** `describe-properties` already told the assistant's key, the owner's and another's apart; `list-concepts`' `identity` needs the same answer, so the rule moved to `reads.js` (`authorAs(pubkey, isPerson)`) and both call it. `describe-properties` answers as before.
- **The cursor scope adds `identity` only when it is asked,** so a cursor of a read without it stays byte for byte what it was.
- **`conceptDeleteOutcome` keeps each blocked reason's `code`, `kind`, `count` and `nodes`,** never its `message`, so no operation words reach the page.
- **useConfirmDelete takes `{ path, input, outcomeOf, shown, after, onReadStatus }`.** The state machine moved out of `useDeleteWord` unchanged; the word's check (its dry run as the page opens) stays in `useDeleteWord`, since a concept's control shows from the page read's facts and sends no check.
- **The blocked panel's list fills the panel, and the panel is no wider than prose** (`.explorer-blocked-panel`, the drawing's `.rdc-panel`). Story 7's word panels, and a concept's other refusal panels, keep story 7's `max-width: none`.
- **Renamed, the page reads again quietly:** the head stays drawn, only a concept's answer replaces the row, and a failed re-read changes nothing (Decision 6, step 3). Nothing changed (`unchanged`) reads nothing again.
- **"Open the concepts of this graph" (CH291) is a link** to the Concepts page of the graph in view, and takes focus when the panel stands.
- **ConfirmDelete's prop names are story 9's (sets).** Merging staging after review 1, the shared card takes `words` (DeleteControl, here CH13 filled), `listRows` (`conceptDeleteRows`) and `blockedLines`, which a concept gives as one element (ConceptBlocked's list) and a set as a list of lines. ADR 0011 Decision 8's `label`, `rows` and `blocked` are those. `refusedSentence` stays, with no counterpart in story 9.
- **A blocked reason with no words still has its row** (review 1): CH54 with "Show the technical details" and the reason's code, so the panel lists every reason that blocks the delete, and never the operation's message.

## Linked artifacts
- ADR: `engineering-team/decisions/tapestry-explorer-change/0011-rename-and-delete-a-concept.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/11-rename-and-delete-a-concept.md` (rounds 1 and 2)
