# Story 89: A core nodes graph holds the slug its concept's schema requires

**Status:** Draft
**Created:** 2026-12-10
**Type:** Bug

## Background

Every concept has a core nodes graph, one of its eight core nodes. It is an element of firmware's concept `core nodes graph`, whose schema in firmware v1.0.0 requires a `coreNodesGraph` section with a `slug` in it (`firmware/versions/v1.0.0/concepts/core-nodes-graph/json-schema.json:25`, `:36`).

`conceptNodes` builds the node with `coreNodesGraph: { description, constituents }` and no `slug` (`src/operations/catalog/graph/_concepts.js:392`). So each concept `graph create-concept` makes has a core nodes graph that fails its concept's schema, and `graph list-misfits` with no concept names it. Story 78 found this while measuring (ADR 0078, Measured, and its open question 7).

The same builder makes firmware's own concepts. `lifecycle seed-firmware`'s target calls `conceptNodes` for each of firmware's 41 concepts (`src/firmware/target.js:298`), so each firmware core nodes graph lacks the slug too. ADR 0078 counted 51 of firmware's own nodes failing a concept on a fresh install, 41 of them under `core nodes graph`. ADR 0089 ran the read again with the slug added: the 41 are those 41 nodes, each with the one finding "`coreNodesGraph.slug` is required", and with the slug none of them is a misfit.

The old routes in `src/api/normalize/index.js` write the same section without a slug (`:642`, `:1023`, `:1655`). The suites compare what the operations write with what those routes sign, running the routes from their source.

## User-facing description

As an agent or the owner, I want a concept I make to have a core nodes graph that fits firmware's schema for one, so that a read of the whole graph's misfits names only what I need to mend. Today it also names one node for every concept I ever made and 41 of firmware's own.

## Acceptance criteria

- [ ] **AC1: A new concept's core nodes graph fits.** After `graph create-concept`, the concept's core nodes graph fits the schema of firmware's `core nodes graph`. On an instance with firmware installed, `graph list-misfits` with `core nodes graph` as `concept` doesn't name it, and `graph list-misfits` with no concept doesn't name it.
- [ ] **AC2: The value.** The section's `slug` is the node's own `word.slug`: `core-nodes-graph-for-the-concept-of-<plural slug>`. It is the slug by which the node's `graph.nodes` list names the node itself. `description` and `constituents` are as today. The section gains no other key.
- [ ] **AC3: A rename keeps it.** After `graph update-concept` renames a concept made by this story's `create-concept`, its core nodes graph holds the same `slug` and still fits.
- [ ] **AC4: Firmware's own core nodes graphs fit.** After `lifecycle seed-firmware` on an empty graph, no firmware node is a misfit of `core nodes graph`, and each of firmware's 41 core nodes graphs holds its own `word.slug` in the section. No file under `firmware/` or `src/firmware/` changes.
- [ ] **AC5: The old routes write the same.** `handleCreateConcept` signs a core nodes graph with the same `slug`, in both versions it signs, so the oracle tests pass as they are written: CC2, ST2, ST4, SP3, SP5, SF3, SF22 and SF23. `handleNormalizeSkeleton` and `handleNormalizeJson` write the key too.
- [ ] **AC6: An instance that already installed v1.0.0.** With no change to `_seed.js`, a `lifecycle seed-firmware` run on an instance installed before this story answers each unedited core nodes graph `changed` and writes it: 41 `changed`, the rest `unchanged`, one change entry. A second run answers every node `unchanged`. A core nodes graph someone edited is `kept`, naming its JSON, until it is taken.
- [ ] **AC7: First contact with an old install.** On an instance the old install made before this story, never yet seeded, each of the 41 core nodes graphs is `kept` with `noRecord`, naming its JSON, beside the nodes first contact keeps today. `takeAll` writes them, and each then fits.
- [ ] **AC8: The story records what it found.** ADR 0089's sections Measured and Decision 5 say that the missing slug explains firmware's 41 misfits under `core nodes graph`, which of firmware's misfits remain, and what the change does to a fresh install, to an instance with install records, to one met for the first time, and to concepts a person made before.
- [ ] **AC9: What doesn't change.** Nothing changes under `src/firmware/`, `firmware/` or `src/operations/rules/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. No existing test is edited.

## Done when

The core nodes graph `graph create-concept` writes fits firmware's core nodes graph schema, held by a test that judges it with the rule the misfits read uses (test plan, CS2). ADR 0089 records that the same missing slug explains firmware's own 41 core nodes graph misfits, and what the chosen option does to existing installs.

## For the person to decide before this is built

1. **That firmware's installed output may change.** The chosen option changes 41 of the nodes an install writes, from unchanged firmware files, and rewrites them on each installed instance's next `seed-firmware` run (ADR 0089, Decisions 1 and 5). The option that avoids it (B) leaves firmware's 41 misfits in place.
2. **First contact.** An instance the old install made sees 41 more nodes `kept` on its first `seed-firmware` run and needs `takeAll` or `take` to get the slug (AC7).
3. **`name` and `title`.** The ADR leaves them out. Adding them later would change the same 41 nodes a second time (ADR 0089, Decision 3).
4. **The schema or the writers.** The spec's example and every writer omit the slug, and the schema alone requires it. This story sides with the schema. Dropping the requirement in a firmware release is the other way (ADR 0089, option C).

## Out of scope

- Mending the core nodes graphs of concepts made before this story. No operation edits a core node's JSON today (ADR 0089, open question 1).
- Firmware's other ten misfits, under `graph type`, `node type`, `json schema` and `validation tool type`.
- The spec's example in `protocols/drafts/tapestry-concepts.md`.
- Any word of `lifecycle seed-firmware`'s answer.
- The firmware's nodes for its sets' links, which have no JSON (ADR 0078, open question 6).

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0089-core-nodes-graph-slug.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/89-core-nodes-graph-slug.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md` (Measured, open question 7); ADR `engineering-team/decisions/graph-operations-first-slice/0037-seed-firmware.md` (Decisions 4, 6 and 7)
