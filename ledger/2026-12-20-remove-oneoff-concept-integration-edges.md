# The 237 one-off SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR edges on david.tapestry.ninja are now to be removed, but only with the owner's yes

**Id:** 2026-12-20-remove-oneoff-concept-integration-edges
**Type:** cleanup
**Opened:** 2026-12-20 (design brief `tapestry-explorer-concept-headers-only`, PR #511)
**Status:** OPEN
**Done:** —

On 2026-12-19 one `graph batch` (8c0abf21-a2c4-43a5-a48e-7897ea6c9916), run as Zeus, wrote 237 edges between concept headers on david.tapestry.ninja: 88 SUBSUMES, 100 HAS_INSTANCE and 49 PROVIDES_VALUES_FOR. They were raw data for designing the Explorer's "Concept headers only" picture. The same day the owner decided that the picture works those lines out when it opens and stores nothing (the brief's decision 1). So the stored edges are now stale copies that nothing keeps current.

Fix shape: one `graph batch` that deletes exactly the edges the 2026-12-19 batch added. Their lists are in the main checkout's `tmp/concept-integration-edges/` (`out-batch.json`, `steps-zeus.json`). Run it only on the owner's yes, as Zeus. Keep the three relationship type elements (`subsumes`, `has instance`, `provides values for`) and their Set "relationship types for concept integration" (f4b22c42-0f6f-4849-bd41-958dfaf39462): the brief keeps them as the graph's declaration of the three kinds of line. Check afterwards with `MATCH ()-[r:SUBSUMES|HAS_INSTANCE|PROVIDES_VALUES_FOR]->() RETURN count(r)` on the public read endpoint; it should answer 0.

Until then the picture's design says it reads none of these edges.

**Pointer:** `product-team/discoveries/tapestry-explorer-concept-headers-only.md`, decision 1 and "What this changes elsewhere".
