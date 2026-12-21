# PRD Seed: Node reduction in the Explorer (the readiness checklist)

**Mode:** reconstructed from as-built *(no prior PRD for this feature)*
**Build audit:** `engineering-team/audits/node-reduction-checklist/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** medium. The frame was confirmed with the owner, and every bullet is met in the code. Nobody has seen the tab in a browser yet, and it has not run against a real instance's graph (audit header).
**Date:** 2026-12-20

> This is a **reverse-engineered baseline** in the product-team PRD shape, built from what shipped. It is a strawman for the product team, not a ratified spec. Every section is tagged:
> - `[FROM FRAME]`: grounded in the owner's ask of 2026-12-20 and his answers that day;
> - `[INFERRED]`: read off the built system;
> - `[UNKNOWN — product input needed]`.
>
> The feature lives inside the Explorer, which has its own PRD, `product-team/prd/tapestry-explorer.md`. The tab follows that PRD's rules on marks and reading (D2, D3, D57, D59) and its design guides. **This seed is for the product team's next `/discover` on node reduction.** Whether node reduction gets a PRD of its own or a section in the Explorer's is the product team's choice. The recommendations below are input, not decisions.

## 1. Product vision

- `[FROM FRAME]` A tab on a word's Advanced that, when finished, checks whether the node is already reduced and, if it isn't, reduces it. The owner wants it built "slowly, one step at a time", each step only once he asks for it.
- `[FROM FRAME]` This first step is a checklist of what must hold before a word can be reduced, with a green mark on each check that passes.
- `[INFERRED]` *Reduced* is one of a node's states in the owner's glossary and in the LMDB design handoff (`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md`, R1 to R4). A reduced node keeps only its tapestryKey, and its data lives in value nodes. The handoff gives the purpose as research for now, toward the question of how far a graph can be reduced.
- `[UNKNOWN — product input needed]` Who, besides the owner doing research, wants a node reduced, and what a reduced node lets them do that a packed one doesn't.

## 2. Personas

- `[INFERRED]` The instance's owner, or one of its admins, exploring the reduced state of their own graph. The story's "As a…" line names them, and the read is open to the owner and admins only.
- `[INFERRED]` An agent working for the owner. The read `graph check-reduction-readiness` is in the catalog and the CLI skill, so an agent can ask whether a word is ready without the screen.
- `[UNKNOWN — product input needed]` Whether anyone else should see the checklist, or reduce a node, on a shared instance.

## 3. Scope (as-built)

**What exists:**
- `[FROM FRAME]` A third tab, "Node reduction", on a word's Advanced, beside "Neo4j properties" and "Stored JSON". A node that isn't a word has no tab row.
- `[FROM FRAME]` A checklist that runs when the tab opens and again on "Check again". It has these rows:
  - **The word's own row:** "This node's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas".
  - **The list:** every JSON Schema node with a validation thread to the word, the same ones, in the same order, as the word page's card "Validation nodes". Each entry names its node, as a link, and its concept.
  - **Under each JSON Schema node:** "Its Tapestry JSON is in the Tapestry LMDB"; "It is a usable JSON Schema"; "It fits its own JSON Schemas" (one level deep); "This node fits it".
  - **Two property tree rows,** "It has a property tree" and "Its property tree and it match". Both always read "Could not be checked" with "Not checked yet. This check is still to be worked out."
- `[FROM FRAME]` Each row shows the Explorer's mark for its result. A row that doesn't pass says why in one line. A failing row's findings fold under "Show details".
- `[FROM FRAME]` Every row that uses a JSON Schema reads it from that JSON Schema node's Tapestry JSON, and from nowhere else (answers 3 and 8).
- `[INFERRED]` One new read, `graph check-reduction-readiness`, answers the whole checklist in one call. It changes nothing.

**What doesn't exist yet:**
- `[FROM FRAME]` The property tree checks themselves: whether a JSON Schema has a property tree, and whether the two match.
- `[FROM FRAME]` The check of whether a node is already reduced.
- `[FROM FRAME]` Reducing a node, or any write at all.
- `[INFERRED]` Checking deeper than one level: the JSON Schemas that judge a JSON Schema node get no rows of their own.
- `[INFERRED]` Building or rebuilding a missing Tapestry JSON. The checklist reports it and makes nothing.
- `[INFERRED]` Any stored verdict. Each is worked out on each visit and kept nowhere.

## 4. Domain model

- `[INFERRED]` **Word:** a node that is an element of some concept. Only a word has the tab.
- `[INFERRED]` **Tapestry JSON:** a word's data as the Tapestry LMDB holds it under the word's tapestryKey. Only the derive step writes it. The checklist reads it and never writes it.
- `[INFERRED]` **JSON Schema node:** a word that holds a JSON Schema, joined to a concept's header by `IS_THE_JSON_SCHEMA_FOR`. Its schema is the `jsonSchema` section of its own Tapestry JSON. The checklist needs that section to be an object.
- `[INFERRED]` **Validation thread:** from a JSON Schema node, through `IS_THE_JSON_SCHEMA_FOR` to a concept's header, then down that concept's class thread to the word. A concept with two JSON Schema nodes gives two entries.
- `[INFERRED]` **Check:** one word's Tapestry JSON against one JSON Schema, by the word page's own rules (D59). It passes, fails with findings, or could not be checked.
- `[INFERRED]` **Readiness:** every row passes. The checklist reports readiness and doesn't conclude it: nothing yet says "ready".
- `[INFERRED]` **Reduced state:** in the LMDB handoff's R1, every node has its tapestryKey, no other Neo4j property, and no data in the Tapestry LMDB. A datum's only home is its value node. So reducing a word empties the very entry this checklist requires, and moves its data into value nodes first.
- `[UNKNOWN — product input needed]` **Property tree association.** What it means for a JSON Schema to be associated with a property tree. The owner set it aside: "It's complicated enough we need to discuss it" (story answer 5).
- `[UNKNOWN — product input needed]` **Tree–schema match.** What counts as a match between a property tree and its JSON Schema (story answer 6, "discuss it too").

## 5. Design rules (as-built)

- `[INFERRED]` The marks are the word page's (W3): "Passes", an emerald pill with a filled circle; "Fails", a red pill with a filled diamond; "Could not be checked", a hollow grey ring. **The owner's "green checkmark" is the "Passes" pill, not a literal ✓.** He was told this. A ✓ would change the one mark every Explorer page shows (ADR Decision 8).
- `[INFERRED]` A row is its mark, then its label, then its one-line reason when it doesn't pass. A row that an earlier row blocks reads "Could not be checked until “{row}” passes." A failing row's findings fold under "Show details", closed at first.
- `[INFERRED]` "Check again" stands under the card and is disabled while a check runs. While reading, the tab shows "Checking…" with skeleton bars. Failure, not found and refusal look as on the other Advanced tabs.
- `[INFERRED]` The strings are X270 to X282, in section 5.22 of `product-team/guides/tapestry-explorer-design-words.md`. The owner approved their text at Planning and at the ADR's gate. The Implementer wrote 5.22's "Where it stands" and "Fill slots" cells and its opening paragraph, and corrected RS9's note. **The product team hasn't read those cells.**
- `[UNKNOWN — product input needed]` No rule was ever recorded for how the checklist should look once rows can pass or fail for reasons beyond JSON Schemas (the property tree rows), or once a "ready" verdict or a "Reduce" action joins it.

## 6. Carry-forward & open questions

From the build audit § 6:
- **The property tree checks:** what a property tree association is, and what a match between a tree and a schema means (story answers 5 and 6). These need a discussion between the owner and Claude before any design.
- **Whether a node is already reduced:** the owner's stated next step. *Recommendation:* scope it as its own small book, with a new epic. The `node-reduction` epic was retired with this book, because the harness lets a closed book list only finished epics. The new epic should carry this one's guardrails: the tab only reads until the owner decides otherwise, verdicts are kept nowhere, and a reduction must not lose any data.
- **Reducing a node:** the first write. Product should say:
  - what the reader sees before and after;
  - whether it can be undone;
  - what happens to the Tapestry JSON this checklist requires, since the reduced state holds none.
- **The tab and the other marks can disagree.** The word page, a concept's Elements table and the Nodes tab's column read each JSON Schema from its node's json tag; this tab reads its Tapestry JSON (answer 8). While the two copies differ, the same word can pass in one place and fail in another. Moving every mark onto the Tapestry JSON would be a story of its own.
- **One level deep:** a fault in the schemas that judge a JSON Schema node doesn't show here.
- **Smaller wording points:**
  - a failing "This node fits it" can say less than the word page does for the same finding (RS7);
  - the reason an own JSON Schema can't be read reaches agents but not the screen.

## 7. What product must validate

- [ ] Decide where node reduction lives: its own PRD, or a section of the Explorer's.
- [ ] Define a property tree association, and what a match between a property tree and a JSON Schema means (answers 5 and 6).
- [ ] Say what "ready" means: every row passing, or a subset, and whether the tab should say "ready" in words.
- [ ] Scope "already reduced": how the tab tells, and what it shows for a node that is.
- [ ] Scope reducing a node: who may, what changes on screen, whether it can be undone, and what becomes of the Tapestry JSON.
- [ ] Decide whether the other marks should move onto the Tapestry JSON, so the tab and the word page can't disagree (answer 8).
- [ ] Confirm the "Passes" pill as the "green checkmark", or ask for a literal ✓ across the Explorer.
- [ ] Read and adopt the 5.22 cells the Implementer wrote, and the corrected RS9 note.
- [ ] Say whether "fits its own JSON Schemas" should ever go deeper than one level.
