# On staging, all 46 core nodes graphs still lack the slug story 89 gives them, so each fails its concept's JSON Schema

**Id:** 2026-12-12-staging-core-nodes-graphs-lack-slug
**Type:** cleanup
**Opened:** 2026-12-12 (tapestry-explorer-read #5, its measurement on staging)
**Status:** OPEN
**Done:** —

Story 89 of graph-operations-first-slice (ADR 0089, #326) gives a core nodes graph the `coreNodesGraph.slug` that the JSON Schema of firmware's concept core nodes graph requires. On 2026-12-12 at 03:11 UTC, with staging at `02513332f`, one read-only SSH session read each of the 46 elements of core nodes graph through the container's loopback, GET only, with `pov=everyone`:

- `graph check-node` marks each one Fails against core nodes graph's JSON Schema, for `coreNodesGraph.slug`. Each stored Tapestry JSON was built on 2026-12-09.
- `graph describe-node` gives none of the 46 a `coreNodesGraph.slug` in the JSON the writes read, and judges each one not to fit core nodes graph, as `graph list-misfits` does.

So the graph itself lacks the slug, not only the stored JSONs: rebuilding the store alone would change nothing. ADR 0089's Decision 5 says why. An installed instance gets the slug on firmware's 41 core nodes graphs only when `lifecycle seed-firmware` next runs. Nothing rewrites the core nodes graph of a concept a person made with `graph create-concept` before the story (its open question 1).

The fix shape. Each step is a write on staging, so each is the owner's call:

1. Run `lifecycle seed-firmware` on staging. Where install records exist it answers 41 `changed` and writes them. On first contact with an instance the old install made, it answers 41 `kept` with `noRecord`, which `takeAll` writes.
2. Read the Explorer's marks again. If they still read the old JSON, rebuild the Tapestry JSON store.
3. A core nodes graph of a concept made before the story stays a misfit until ADR 0089's open question 1 is answered.

Production is likely the same. It was not checked.

**Pointer:** the main checkout's `tmp/explorer-5/staging/core-nodes.js` and `core-nodes.json` (the read); ADR `engineering-team/decisions/graph-operations-first-slice/0089-core-nodes-graph-slug.md`, Decision 5; story `engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md`, Evidence.
