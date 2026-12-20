# A design round's saved read counted concept headers by another rule than the Explorer's reads

**Id:** 2026-12-20-design-reads-use-operations-header-rule
**Type:** meta
**Opened:** 2026-12-20 (review round 1 of tapestry-explorer-concept-headers-only #1, Loom A11.35)
**Status:** OPEN
**Done:** —

The design round for the picture "Concept headers only" laid out its clickable page from a saved read of the owner's instance (2026-12-19) whose `reads.mjs` matched `ConceptHeader` alone. Every Explorer read (`graph picture`, `list-concepts`, `graph concept-integration`) matches `ConceptHeader|ListHeader`, as the codebase defines a concept header. The story inherited the read's 92 concepts, and the six ListHeader-only copies on that instance reached the owner only at the measure before Review. By then they also changed two count cards (they hide two lines of names), which nobody had told him.

Fix shape: a design round's reads of an instance reuse the operations' own statements, or run the operation itself as the measure did (`tmp/a11-35-measure/check.js`), so the figures a story inherits are the ones the build will show. Product team's discovery and design workflows would name it; engineering can only record it.

**Pointer:** `engineering-team/reviews/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`, blocking finding 3 and harness friction 1; ADR `tapestry-explorer-concept-headers-only/0001`, "Measured".
