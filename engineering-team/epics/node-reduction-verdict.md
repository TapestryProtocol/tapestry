# Epic: Node reduction, can this word be reduced?

**Created:** 2026-12-21
**Status:** Done *(stories 1, 2, 3 and 5 Done and on staging; story 4 was never planned and is carried forward in the book's audit § 6. The book closed on 2026-12-26. The folders stay outside `done/`: the audit's § 5 says why)*
**Book:** `engineering-team/audits/node-reduction-verdict/book.md` (acceptance frame)
**Follows:** epic `node-reduction` (Done, retired with its book). That epic built the tab's readiness checklist, step 1.
**Source:** the owner's conversation of 2026-12-21, starting from step 1's `prd-seed.md` and his Keynote deck "Tapestry LMDB Protocol".
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md`, its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`, as for every Explorer story.
**Tasks:** none on Loom. The owner decides whether to file one.

## What this is

The "Node reduction" tab on a word's Advanced will, when finished, say whether a word is reduced and reduce it if not. The owner builds it one step at a time. This epic is step 2: it works out the two property tree checks step 1 left as placeholders, and says whether the word can be reduced and, if not, why.

## What "reduced" means

Settled by the owner, 2026-12-21. `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md` §4 (R1 to R5) holds the design.

A word is reduced when all three hold:

- The word and its Atoms are bare in Neo4j: a tapestryKey, the shared label `TapestryNode`, and no `json` tag.
- Every Atom reaches its property node, and a value node directly or through its own Atoms.
- The JSON rebuilt from the Atoms fits each of the word's JSON Schemas.

**The Tapestry LMDB is no part of it.** In his words: "Whether the Tapestry LMDB entry exists (and validates) or not is not relevant to the definition of reduced."

**Nothing is stripped yet** (owner, 2026-12-21): "let's focus on creating the requisite nodes and edges; let's not strip away the unnecessary neo4j properties. We might want to do that later, but let's not do that yet." So the first writing step creates a word's Atoms, its value nodes and the edges between them, and leaves the word as it was. In the deck's terms that word is *Pre-reduced*, not *Reduced*.

## Stories

`stories/node-reduction-verdict/`, numbered within this epic from 1.

1. **Can this word be reduced?** Approved 2026-12-21, as the check only.
2. **Create a word's Atoms, value nodes and edges.** Planned with the owner on 2026-12-22. It strips nothing, and takes no Atoms out again. What it needed first is there: property nodes for *word* (on david.tapestry.ninja and staging, book `word-property-nodes`), concepts for Atoms and for Tapestry Values (on david.tapestry.ninja, and on staging since 2026-12-25), and a rule for a value node's key (the value itself).
3. **The picture of a word's Atoms,** on the word's page and seen from one concept (owner, 2026-12-23), not on the tab "Node reduction". Planned, built and reviewed on 2026-12-23.
4. **Names for Atoms in the Explorer's lists, and a page for a value node.** Proposed with story 3 and never planned. The owner agreed on 2026-12-26 to close the book with it as future work, so a later epic takes it up.
5. **Create a word's Atoms from its picture** (owner, 2026-12-25): "Create its Atoms…" on the word's Graphical View too, with a confirmation that says it covers all of the word's concepts. It reverses story 3, which kept that tab read only. Built, reviewed and on staging the same day.

## ADRs

`decisions/node-reduction-verdict/`, created per story at Architecture.

## Key facts / guardrails

- **The tab reads, and since story 2 it can create a word's Atoms.** With story 5 the word's Graphical View can too. Each write on an instance needs the owner's yes. Holland Lop on david.tapestry.ninja was the first, on 2026-12-23. On staging it was "nostr.wine", on 2026-12-25.
- **Verdicts are worked out on each visit and kept nowhere** (the Explorer's D57; CLAUDE.md, principle 3).
- **A reduction must not lose the self** (CLAUDE.md, principle 4; BIBLE §30). A word's nostr facts, such as its author and date, are ignored for now at the owner's word (2026-12-21), and the tab says so. A word with no signed letter has them nowhere but its own properties, so where they go is settled before anything is stripped.
- **The relationship types are the owner's:** `IS_ATOMIZED_INTO`, `IS_AN_ATOM_OF` and `HAS_TAPESTRY_VALUE`. They were declared on david.tapestry.ninja on 2026-12-21, and on staging on 2026-12-25. Holland Lop's Atoms use them since 2026-12-23.
- **When a word's JSON and its Atom disagree, the Atom wins** (owner, 2026-12-21), as the short answer. The general question of which copy wins is open, and his for another time (the handoff's Q9).
- **The concepts *atom* and *tapestry value*** are on david.tapestry.ninja since 2026-12-22, and on staging since 2026-12-25. On both, neither is under *word* or has a JSON Schema. On david.tapestry.ninja each has a placeholder validation node instead, and on staging neither has one. The owner imported them from files on both, since no operation an admin may call makes a concept without a JSON Schema. Any other instance needs the same import first.
- **The instance's assistant key is resolved at runtime and never hardcoded** (house rule).
