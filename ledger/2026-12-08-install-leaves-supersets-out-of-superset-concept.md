# A fresh firmware install leaves nine of firmware's own supersets out of the superset concept

**Id:** 2026-12-08-install-leaves-supersets-out-of-superset-concept
**Type:** protocol
**Opened:** 2026-12-08 (graph-operations-first-slice #61)
**Status:** OPEN
**Done:** —

R5 says each node an `IS_THE_CONCEPT_FOR` link ends at is an instance of σ, the superset concept. On a fresh install of firmware v1.0.0 by `lifecycle seed-firmware`, nine of firmware's own supersets are elements of set's superset alone: those of superset, word, validation-tool, validation-tool-type, tapestry, web-of-trust, tag, tag-pinning and tagging-with-specific-tag. Set's superset is above superset's, so no class thread of σ reaches them, and `rules check-brain` gives each a `superset-not-in-superset-concept` finding. The install's other 32 supersets are elements of superset's superset. The install's prune step is the likely cause. Installing again changes nothing, and `graph add-to-concept` refuses the superset concept (`made-elsewhere`), so no graph operation puts them there (ADR graph-operations-first-slice/0061, Context 3 and Measured).

The findings are reported as found, with no exception for them. Whether the install changes to keep each superset in superset's superset, or the rule reads σ's instances another way, is open with the team. Until one of them changes, every brain installed from firmware v1.0.0 has these nine findings.

**Pointer:** `src/operations/brain-rules/r5.js` (the firmware way on for `superset-not-in-superset-concept`); ADR graph-operations-first-slice/0061, Context 3, Consequences and Measured.
