# PRD Seed: Can this word be reduced, and its Atoms

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/node-reduction-verdict/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** high for what shipped, medium for the personas
**Date:** 2026-12-26

> A reverse-engineered baseline for the product team, not a ratified spec. It is step 2 of the owner's "Node reduction" tab. Step 1's seed is `engineering-team/audits/node-reduction-checklist/prd-seed.md`.

## 1. Product vision
`[FROM FRAME]` A word's page says whether the word can be reduced, and why not. A word that can be is given its Atoms, with nothing stripped from it.

`[FROM FRAME]` The word's data can be seen as a picture, each Atom beside the property it fills.

`[INFERRED]` The aim behind it is research, in the owner's deck: what a concept graph looks like once every piece of information in it is stored once. It is no feature for a casual reader yet.

## 2. Personas
`[INFERRED]` An instance's owner, who studies their own graph and decides which words get Atoms. An admin or an agent, who may run the same check and the same write. Anyone else doesn't get the button.

## 3. Scope (as-built)
- `[FROM FRAME]` The verdict, with each reason and the fields behind it.
- `[FROM FRAME]` Creating one word's Atoms, value nodes and relationships, from "Node reduction" or from the picture.
- `[FROM FRAME]` The picture, for one concept at a time, with proposed Atoms dashed.
- `[INFERRED]` Whether a word's Atoms still hold its data.
- `[INFERRED]` Not in scope today: stripping a word, taking Atoms out, updating them, lists and long values, and many words at once.

## 4. Domain model
- `[INFERRED]` **An Atom** stands for one field of one word, as one of its concepts sees it. It points to the field's property node and to the node of its value. A word of two concepts has Atoms for both.
- `[INFERRED]` **A value node** (*tapestry value*) is one value, and its key is that value. Every Atom with the same value points to the same node.
- `[INFERRED]` **Pre-reduced:** the word has its Atoms and keeps its own data too. **Reduced:** the Atoms are the only place the data is.
- `[INFERRED]` Neither an Atom nor a value node is a word for being one.

## 5. Design rules (as-built)
- `[FROM FRAME]` A check changes nothing, and a card says what a write will make before it is made.
- `[FROM FRAME]` A picture that shows one concept says so when its button covers them all.
- `[INFERRED]` A verdict is worked out on each visit and never kept.
- `[INFERRED]` Until Atoms can be taken out, no operation deletes a word that has them.
- `[INFERRED]` When a word and its Atom disagree, the Atom counts (the owner's short answer, 2026-12-21). Nothing acts on it yet.

## 6. Carry-forward & open questions
From the audit's § 6, nearest first:
- Names for Atoms in lists, and a page for a value node.
- Taking Atoms out again, and having them follow an edit.
- Few words can be reduced: about 38 of 3,041 on david.tapestry.ninja. Most of the others have a list, or are part of a concept's structure. Some are held back by their concept, which has no property nodes, or has a JSON Schema that fails one of its own. Those can be repaired in the graph.
- A tapestry file leaves Atoms out, so a word moved by file arrives without them. A backup keeps them.
- The two concepts and three relationship types on other instances, or in firmware.
- Production, which has the verdict and nothing after it.
- Lists, long values, other kinds of value, and many words at once.
- Saying a word is reduced, and stripping it.

## 7. What product must validate
- [ ] `[UNKNOWN]` What comes next: making Atoms easier to live with (names, undo, updates), or going on to *Reduced*?
- [ ] `[UNKNOWN]` Where do a word's author, date and other nostr facts go before anything is stripped?
- [ ] `[UNKNOWN]` Which copy wins in general, when a word and its Atoms disagree?
- [ ] `[UNKNOWN]` Should every instance have the two concepts and the three types, or only one whose owner asks?
- [ ] `[UNKNOWN]` What should *atom* and *tapestry value* be checked by?
- [ ] `[UNKNOWN]` What comes first for reducing more words: Atoms for lists, or repairing the concepts that hold words back?
- [ ] `[INFERRED]` The words file's sections 5.22 and 5.24, which engineering wrote and the product team hasn't read.
- [ ] `[INFERRED]` Creating Atoms stays with the owner and admins.
