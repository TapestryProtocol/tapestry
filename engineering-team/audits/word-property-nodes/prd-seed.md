# PRD Seed: *word* in order, so words can be reduced

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/word-property-nodes/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** high for what shipped, medium for the personas
**Date:** 2026-12-22

> A reverse-engineered baseline for the product team, not a ratified spec. This book was a repair. The feature it serves is the Node reduction tab, whose own seeds are the `node-reduction-*` books'.

## 1. Product vision
`[FROM FRAME]` A word whose own concept is in order isn't held back by a fault in *word*, the concept that judges every word.

`[INFERRED]` What a page says about a concept is true right after the concept changes, not after the next rebuild.

## 2. Personas
`[INFERRED]` An instance's owner, who shapes their own concept graph and wants the tab's verdict to be about the word in front of them. An agent working for the owner, which needs an operation to say plainly what it left undone.

## 3. Scope (as-built)
`[FROM FRAME]` *word* is in order on david.tapestry.ninja and staging. `[INFERRED]` Any concept's property changes show at once, and *word* can be changed like other concepts, apart from what it says about `graphContext`.

## 4. Domain model
- `[INFERRED]` ***word*** judges every word in the graph, and also a word's `graphContext`. No other concept does.
- `[INFERRED]` **A property node** stands for one field of a concept's JSON Schema. The concept's **Properties Set** holds them.
- `[INFERRED]` **The Tapestry LMDB** holds a copy of each node's JSON, which the pages read. Neo4j holds the original.

## 5. Design rules (as-built)
- `[FROM FRAME]` *word*'s JSON Schema keeps `graphContext`.
- `[INFERRED]` A write that can't bring a stored copy in line still stands, and names the copy.
- `[FROM FRAME]` A change to an instance has a backup first and the owner's yes for that instance.

## 6. Carry-forward & open questions
From the audit's § 6:
- The corrected *word* isn't in firmware, so new instances and production still have the old one.
- Creating Atoms is no longer waiting for *word*'s property nodes.
- Other graph writes still leave stored copies behind.
- *graph* and *dog* hold back their own words.

## 7. What product must validate
- [ ] `[UNKNOWN]` Should *word* list its allowed word types at all? Firmware's install writes a list, and it is out of date as soon as a concept is made. The owner dropped it on staging.
- [ ] `[UNKNOWN]` Should production and the other hosted Tapestries be fixed by hand, or wait for the next firmware?
- [ ] `[INFERRED]` Pages should show every graph write at once, not only property writes.
