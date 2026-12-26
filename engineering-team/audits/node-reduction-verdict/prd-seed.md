# PRD Seed: Node reduction in the Explorer (Atoms)

**Mode:** reconstructed from as-built *(no prior PRD for this feature)*
**Build audit:** `engineering-team/audits/node-reduction-verdict/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** high for what is built, and low for who it is for beyond the owner
**Date:** 2026-12-25

> A reverse-engineered baseline for the product team, not a ratified spec. It follows step 1's seed, `engineering-team/audits/node-reduction-checklist/prd-seed.md`, and replaces it where they differ. The feature lives inside the Explorer, whose PRD is `product-team/prd/tapestry-explorer.md`. Whether node reduction gets a PRD of its own is the product team's choice.

## 1. Product vision

- `[FROM FRAME]` For any word, the Explorer says whether its data can be moved out of the word and into the graph itself, and if not, why. When it can, one press makes the nodes that hold it.
- `[FROM FRAME]` It is built one step at a time, each at the owner's word. Nothing is taken out of a word yet.
- `[INFERRED]` The purpose is research: how much of a concept graph can live in its nodes and relationships alone (`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md`, R1).
- `[UNKNOWN — product input needed]` What a person gains from a reduced word, apart from that research.

## 2. Personas

- `[INFERRED]` The owner or an admin of an instance, exploring their own graph. Both can check a word and create its Atoms. Nobody else is offered it.
- `[INFERRED]` An agent working for the owner, through `graph check-reduction-readiness`, `graph describe-atoms` and `graph create-atoms`.
- `[UNKNOWN — product input needed]` Whether a visitor should ever see a word's Atoms.

## 3. Scope (as-built)

- `[FROM FRAME]` **The answer.** Advanced, "Node reduction", says at the top whether the word can be reduced. When it can't, each check that doesn't pass says why and names the fields.
- `[FROM FRAME]` **Creating the Atoms.** "Create its Atoms…" asks first, with the number of Atoms and value nodes. It makes all of them or none, and the word stays as it is.
- `[FROM FRAME]` **The picture.** A word's tab "Graphical View" draws its Atoms beside the property tree of the concept it is seen from. Proposed Atoms are dashed. The same button stands there, and its confirmation says it covers all of the word's concepts.
- `[INFERRED]` **Keeping them together.** A word with Atoms can't be deleted. The Explorer and the graph operations don't add to the concepts *atom* and *tapestry value* or take from them. Imports and a few raw routes still can (audit § 6). Being an Atom or a value node never makes a node a word. A word that is also a value stays a word.
- `[INFERRED]` **When they differ.** A word edited after its Atoms were made keeps the old ones, and both tabs say so.

**Not there yet:** taking Atoms out again; stripping a word; saying that a word *is* reduced; lists, long values and values that aren't texts; many words at once; names for Atoms in lists; a page for a value node.

## 4. Domain model

- `[FROM FRAME]` **Atom:** one field of one word. It is an element of the concept *atom*, and it is not a word. It hangs from its word, or from the Atom of the object its field is in (`IS_ATOMIZED_INTO`), and points to the field's property node (`IS_AN_ATOM_OF`).
- `[FROM FRAME]` **Value node:** a node that is the target of `HAS_TAPESTRY_VALUE`, and only that. Its tapestryKey is the value itself, always a string, so the same value anywhere is the same node.
- `[FROM FRAME]` **A word's Atoms are made once, for all of its concepts.** Each one belongs to the concept whose property tree holds its property node.
- `[FROM FRAME]` **What gets no Atom:** the primary property; what the graph can rebuild (`word.wordTypes`, `word.coreMemberOf` and `graphContext`); the firmware install record (`cameFrom` and `installed`); and a field the word leaves out.
- `[FROM FRAME]` **The states:** *Atomized* is a word whose data sits in Atoms, and *Pre-reduced* one whose Atoms also have their value nodes, which is where creating Atoms leaves it. *Reduced* needs the word's own data stripped from it. The Tapestry LMDB is no part of the definition.
- `[UNKNOWN — product input needed]` What an Atom for a list is, and which copy of a value wins in general when two disagree.

## 5. Design rules (as-built)

- `[FROM FRAME]` The picture shows one concept at a time, so it is never crowded and never unclear about which concept's fields it draws.
- `[FROM FRAME]` The Atoms stand to the left of the word, in the same order as the properties above them. A solid shape is in the graph, and a dashed one isn't yet.
- `[INFERRED]` A write that can't be undone says so before it happens. If the word is read again while the confirmation is open, the confirmation closes, since its counts may be old.
- `[INFERRED]` The words are X283 to X303, CH360 to CH369 and AT1 to AT15 in `product-team/guides/tapestry-explorer-design-words.md`. The owner approved the on-screen text. The product team hasn't read the sections around it, 5.22 and 5.24, which engineering wrote.

## 6. Carry-forward & open questions

The whole list is the build audit's § 6. The ones that need a product decision:

- **Names for Atoms, and a page for a value node.** *atom*'s own list shows rows with no name. *Recommendation:* the next small book, since every new word with Atoms makes that list longer.
- **Undoing.** Until Atoms can be taken out, a mistake needs a restored backup, and the word can't be deleted.
- **Edited words.** Whether the Atoms should follow an edit, or the person should be asked.
- **Few words can be reduced.** Many concepts lack property nodes, or have a JSON Schema that doesn't fit its own. Whether to repair them comes before reducing at any scale.
- **Stripping.** What happens to a word's author, date and address, to a value that is also another node's key, and to elements the software itself reads.
- **Production and other instances.** Each needs the two concepts and three relationship types first, and today that means a file its owner imports.

## 7. What product must validate

- [ ] Who this is for, apart from the owner's research, and whether visitors see it
- [ ] Whether node reduction gets its own PRD or a section in the Explorer's
- [ ] The order of what comes next: names and a page, undoing, following edits, lists, or stripping
- [ ] What a list's Atom looks like, and what a long value does
- [ ] Whether the concepts *atom* and *tapestry value* should come with firmware
- [ ] What the two placeholder validation nodes should check
- [ ] The words file's sections 5.22 and 5.24
