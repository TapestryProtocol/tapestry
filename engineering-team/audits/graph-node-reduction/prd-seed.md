# PRD Seed: The Explorer's Health Audit, now with Node Reduction

**Mode:** reconstructed from as-built *(no PRD of its own; the Explorer's PRD, `product-team/prd/tapestry-explorer.md`, does not hold it)*
**Build audit:** `engineering-team/audits/graph-node-reduction/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** medium
**Date:** 2026-12-27

> A strawman for the product team, not a ratified spec. It adds to `engineering-team/audits/graph-health-overview/prd-seed.md`, which holds the rest of the Health Audit.

## 1. Product vision

`[FROM FRAME]` One page says which words can be reduced now, and what stops the others.

`[INFERRED]` It shows which one fix would make the most words ready. It mends nothing itself.

## 2. Personas

`[FROM FRAME]` The owner or an admin of an instance. `[INFERRED]` They come either to reduce a word that is ready, or to choose what to mend next. `[UNKNOWN — product input needed]` Whether anyone else should ever see it.

## 3. Scope (as-built)

For the whole graph, reading only:
- `[FROM FRAME]` **Four states:** reduced, ready, not ready yet, and part of a concept's structure.
- `[FROM FRAME]` **What is in the way:** each reason, how many words it stops, and how many of those have no other reason.
- `[FROM FRAME]` **Every word,** with its reasons, and a link from a ready word to where its Atoms are created.
- `[INFERRED]` The same facts are open to scripts and agents through `graph check-reduction-states`.

## 4. Domain model

`[INFERRED]`
- A word is **reduced** when it has Atoms, even if it would not be ready today.
- A reduced word can be **out of date**: its Atoms no longer match its data or its JSON Schemas.
- The words that make up a concept's own structure are never reduced, and aren't counted as stopped.

## 5. Design rules (as-built)

- `[FROM FRAME]` This page and a word's own tab "Node reduction" never disagree. One set of rules decides.
- `[FROM FRAME]` A word that isn't reduced is no fault, so nothing here says "Passes" or "Fails".
- `[INFERRED]` Nothing old is shown: every word is checked each time the page opens.
- `[INFERRED]` Every word that isn't ready has at least one reason.

The words are in section 5.28 of the Explorer's words file.

## 6. Carry-forward & open questions

- Whether to mend the JSON Schemas that don't validate first. On david.tapestry.ninja that is the only thing in the way of 255 words, against 50 that are ready.
- How a list should be reduced. It stops 1,184 words there.
- Whether to offer creating Atoms for all ready words at once.
- Whether the Overview should say how many words are ready.

## 7. What product must validate

- [ ] That the words of a concept's structure should never be reduced.
- [ ] That the reasons read clearly to an owner who doesn't know the rules.
- [ ] That checking every word on each visit is right as graphs grow. It took 19 s for 3,272 words on 2026-12-27.
