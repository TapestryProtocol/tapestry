# PRD Seed: The Explorer's Health Audit, now with an Overview and Node Status

**Mode:** reconstructed from as-built *(no PRD of its own; the Explorer's PRD, `product-team/prd/tapestry-explorer.md`, does not hold it)*
**Build audit:** `engineering-team/audits/graph-health-overview/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** medium
**Date:** 2026-12-25

> A strawman for the product team, not a ratified spec. It takes the place of `engineering-team/audits/graph-health-audit/prd-seed.md`, whose sub-tab it includes.

## 1. Product vision

`[FROM FRAME]` The Overview says what is wrong with the whole graph, and each sub-tab shows where.

`[INFERRED]` One look answers "is my graph healthy?", and one press leads to what isn't. It finds faults and mends none.

## 2. Personas

`[FROM FRAME]` The owner or an admin of an instance, who looks after its graph. `[INFERRED]` They come to find what to mend, so problems come first. `[UNKNOWN — product input needed]` Whether anyone else should ever see it.

## 3. Scope (as-built)

For the whole graph, reading only:
- `[FROM FRAME]` **Overview:** one line for all the checks, then a row for each of five.
- `[FROM FRAME]` **Node Status:** four checks, and a table of every word and every orphan that is no tag, change entry, person or score card.
- `[INFERRED]` **JSON Schemas and Property Trees,** from the book before this one.
- `[INFERRED]` The same facts are open to scripts and agents through three commands.

"Node Reduction", the database stats and everything for one tapestry are placeholders.

## 4. Domain model

`[INFERRED]`
- An **orphan** is any node that no concept reaches, whatever its kind.
- A **word** is a node that a concept reaches, and it should validate against the JSON Schemas of its concepts. The Tapestry LMDB's copy of the JSON Schema decides.
- Every node should have a **tapestryKey** that no other node has.
- A **reduced** word is a fact and not a fault, nor is one that isn't reduced.

## 5. Design rules (as-built)

- `[FROM FRAME]` The Overview and its sub-tabs never disagree. Each result is counted in one place.
- `[FROM FRAME]` Every check runs when the page opens, and nothing old is ever shown.
- `[INFERRED]` A result shows as soon as it is in. A check has no mark until it is done.
- `[INFERRED]` "Couldn't be checked" is said apart from "doesn't pass".
- `[INFERRED]` The overall line has no mark of its own.

The words are in sections 5.25 to 5.27 of the Explorer's words file.

## 6. Carry-forward & open questions

- What "Node Reduction" should show, and whether it should offer to reduce a word.
- Which kinds of node should get a concept, score cards first. Until then "Orphans" fails on every instance, and the overall line can never say that all checks pass.
- Whether the page should help mend what it finds. David.tapestry.ninja has 562 words that don't validate.
- Whether the Health Audit tab should carry a mark before it is opened.
- What one tapestry's audit should check.

## 7. What product must validate

- [ ] That tags, change entries, people and score cards should count as orphans for good, or only until they have concepts.
- [ ] That a word which isn't reduced is no fault.
- [ ] That checking every word on each visit is right as graphs grow. It took 5 to 12 s on 2026-12-25.
- [ ] Whether the databases' stats belong on this tab, and what they mean with one tapestry in view.
