# Live-stack suites treat any server answering on host :7778 as a Tapestry stack, then fail or hang

**Id:** 2026-12-15-live-suites-trust-any-7778
**Type:** meta
**Opened:** 2026-12-15 (tapestry-explorer-change, review 1 of "make a concept", harness friction)
**Status:** OPEN
**Done:** —

On a machine where another service answers on :7778, `npm test` stalls or reports live-suite failures that have nothing to do with the change. One reviewer run stopped at 710 of 712 suites. To get a readable stack-free gate, the reviewer had to point `BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at a closed port.

The fix shape, for the owner to choose: the live-stack probe checks for an answer only Tapestry gives (for example `/api/concept-graph/summaries`, or the assistant pubkey route) before it treats the port as a stack; or "Running and reading the test gate" tells a reader to set both variables when no stack runs.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/15-make-a-concept.md`, "Harness friction"; `engineering-team/README.md`, "Running and reading the test gate".
