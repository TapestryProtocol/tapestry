# Test Plan: Story 89, a core nodes graph holds the slug its concept's schema requires

**Story:** `engineering-team/stories/graph-operations-first-slice/89-core-nodes-graph-slug.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0089-core-nodes-graph-slug.md`
**Date:** 2026-12-10

Stack-free, in one new suite found by `test/operations.test.js`: `test/operations/graph/core-nodes-graph-slug.test.js`. It also runs alone with `node`. The runs that install firmware use `test/helpers/seedFirmwareFixtures.js`'s `runSeed`: the real catalog in a child process over the cypher engine, with `TAPESTRY_FIRMWARE_DIR` naming a copy of `firmware/active`, as `seed-firmware.test.js` runs it. ADR 0089's Measured section was taken the same way, so every figure below has been seen once.

The schema every test judges against is read from `firmware/active`, never written into the suite. A later firmware that asks more of the section fails these tests until the builder writes it.

## The runs

**BUILT, in-process.** `K.conceptNodes` called twice for `coffee house`: with `create-concept`'s arguments (`names`, `d`, `ta`), and with the install target's (`coreD`, `zOf`, `aliases`, `oTags: false`, as `src/firmware/target.js:298` passes them). No graph.

**FRESH.** One `runSeed` over an empty graph:

1. `lifecycle seed-firmware`;
2. `graph create-concept` for `widget maker`;
3. `graph list-misfits` with `concept` set to `core nodes graph`'s header key, `limit` 200;
4. `graph list-misfits` with no concept, `limit` 200;
5. `graph update-concept` renames `widget maker` to `gadget maker`;
6. steps 3 and 4 again.

The header's key is read from the graph's state after step 1, in a first `runSeed`, or from `graph resolve` in the same run; the build picks.

**BEFORE, a helper in the suite.** FRESH's state after step 1, turned into what an install before this story left: for each node whose role is `coreNodesGraph`, the `slug` key is taken out of the section in its json tag, and its `installed` record's `digest` and `parts` are set to `_seed.js`'s `contentOf` of the node as it now is. Everything else in the record stays. The helper asserts it changed 41 nodes.

**EDITED.** BEFORE, with the description in `dog`'s core nodes graph section changed by hand and its record left as BEFORE made it.

**FIRST.** `seedFirmwareFixtures.todaysGraph()`, the graph the old install makes, with the `slug` key taken out of each core nodes graph's section. It has no install records. This is an instance the old install made before this story.

**ROUTE.** `test/helpers/todaysCreateConcept.js`'s `runCreateConcept` for `coffee house`, which runs `handleCreateConcept` from its source in a sandbox.

## Tests

| Criterion | Tests |
|---|---|
| AC1 | **CS1** BUILT: the core nodes graph's JSON, judged by `_schemas.js`'s `problemsOf` against the `jsonSchema` of `firmware/active/concepts/core-nodes-graph/json-schema.json`, has no problem, for both sets of arguments. *Fails today:* `problemsOf` answers "`coreNodesGraph.slug` is required". **CS2** FRESH, steps 3 and 4: the call with `core nodes graph` as `concept` doesn't name `core nodes graph for the concept of widget makers` in `elements`, and its `judged` counts that node; the call with no concept answers top-level `misfits` 0 and names no node whose `findings` hold a `core nodes graph` finding. This is the done-when's test: the read judges with `element-fits-schema` through `judgePairs`, against the schema node the install wrote. *Fails today:* the call with no concept answers `misfits` 1 and names that node with "`coreNodesGraph.slug` is required" (ADR 0089, Measured). |
| AC2 | **CS3** BUILT, both sets of arguments: `coreNodesGraph.slug` equals `word.slug` and `core-nodes-graph-for-the-concept-of-coffee-houses`; it equals the `slug` of the entry in `graph.nodes` whose `uuid` is the node's own address; the section's keys are `slug`, `description` and `constituents` and no other; `description` and `constituents` equal what the commit before this story builds, given in the test as literal values for `coffee house`. *Fails today:* the section has no `slug`. |
| AC3 | **CS4** FRESH, steps 5 and 6: after the rename the node's `word.name` is the new name's, its section's `slug` is still `core-nodes-graph-for-the-concept-of-widget-makers`, and neither `list-misfits` call names it. *Fails today:* it is named before and after the rename. |
| AC4 | **CS5** FRESH, step 4: no entry of `firmware.elements` has `core nodes graph` among its `concepts` with `outcome: misfit`; from the state after step 1, each of the 41 nodes at `39999:<assistant>:<slug>-core-nodes-graph` that the target lists with role `coreNodesGraph` holds a section `slug` equal to its `word.slug`. The test doesn't pin how many firmware misfits remain, since the other ten are not this story's and may be mended by another. *Fails today:* 41 entries are misfits of `core nodes graph`. |
| AC5 | **CS6** ROUTE: both versions of the core nodes graph the route signs (the first, with `constituents.coreNodesGraph` empty, and the last) have `coreNodesGraph.slug` equal to `word.slug`, and the last has no problem by `problemsOf` against firmware's schema. *Fails today:* neither version has the key. **CS7** by source, as FN6 reads a handler's body (`test/firmware-nodes-hold-their-concepts-keys.test.js:157`): in `handleNormalizeSkeleton` and in `handleNormalizeJson`, the `coreNodesGraph: {` section's first key is `slug`, with the `core-nodes-graph-for-the-concept-of-` text and the handler's plural slug. A shape test, since neither handler has a sandbox helper; it says so in its name. *Fails today:* each section opens with `description`. **The existing oracle tests,** run in the same pass and not edited: CC2, ST2, ST4, SP3, SP5, SF3, SF22, SF23. They pass today and pass after; they fail if `conceptNodes` changes and `handleCreateConcept` doesn't (ADR 0089, Measured). |
| AC6 | **CS8** `lifecycle seed-firmware` over BEFORE, twice: the first answer's counts are 41 `changed`, 419 `unchanged` and nothing else; every entry of `nodes` has role `coreNodesGraph`, outcome `changed` and no `parts`; `change` is an entry; `rulesCheck.findings` is 0; the version is 1.0.0 and `source.digest` equals FRESH's. The second answers 460 `unchanged` and `change` null. After the first, each of the 41 holds its slug and its record's digest is its content's. *Fails today:* the first run answers 460 `unchanged`, since the target has no slug either. **CS9** over EDITED: 40 `changed`, 1 `kept`; the kept entry is `dog`'s core nodes graph with `parts: ["json"]` and `fromSource: ["json"]`, and the graph keeps the hand's description and no slug; a second call with `take` naming its address answers it `changed`, and it then holds the slug and the firmware's description. *Fails today:* 459 `unchanged` and 1 `kept`, and `take` writes a node with no slug. **CS10** `lifecycle status` over BEFORE, before any run: `seeded.changedSince` is 0. It passes today and after; it holds what ADR 0089 Decision 5 says an operator sees before the run, which is nothing. |
| AC7 | **CS11** `lifecycle seed-firmware` over FIRST: each of the 41 core nodes graphs is `kept` with `noRecord: true` and `parts: ["json"]`; the kept count is 41 more than `seedFirmwareFixtures.keptOnFirstContact` gives for the same graph; nothing is `changed`. Then with `takeAll`: each of the 41 is `changed`, holds its slug, and is named in `letterOutOfDate`. *Fails today:* the 41 are `unchanged` and adopted, since today's target has no slug. |
| AC8 | Not a test. The review reads ADR 0089's Measured and Decision 5 against CS2, CS5, CS8, CS9 and CS11. |
| AC9 | **CS12** in the review: `git diff --stat` against the base shows nothing under `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`, and under `test/` only the new suite. The suite itself holds that `list-misfits-whole-graph.test.js`, `create-concept.test.js` and the four `seed-firmware` suites named in AC5 are present, so a rename of one is noticed. |

## Mutation targets for the review

Each line is one mutation, with the test expected to fail.

**`_concepts.js`, `conceptNodes`**

1. The `slug` key dropped from the section: CS1, CS2, CS3, CS5, and CC2 against the changed route.
2. Its value the concept's plural slug (`names.oSlugs.plural`), as a superset's is: CS3.
3. Its value `slugOf.conceptGraph`: CS3.
4. Its value built from the new names on a rename (the plural slug taken from `names.oNames`): CS4.
5. Written only when `oTags` is true, so the install target lacks it: CS1 (the target's arguments), CS5, ST4.
6. Written only when `oTags` is false: CS1 (`create-concept`'s arguments), CS2.
7. `name` or `title` added to the section: CS3 (no other key).
8. The key put on the `graph` section in place of `coreNodesGraph`: CS1.
9. `description` or `constituents` changed while adding the key: CS3.

**`src/api/normalize/index.js`**

10. The key dropped from `handleCreateConcept`: CS6, CC2, ST4, SF3.
11. Its value there without `-for-the-concept-of-`: CS6, CC2.
12. Added to the last version only, the first signed without it: CS6.
13. The key dropped from `handleNormalizeSkeleton`, or from `handleNormalizeJson`: CS7.

**The suite's own helpers**

14. BEFORE leaves the records as they were, so each node looks edited: CS8 (41 `kept`, none `changed`).
15. BEFORE strips fewer than 41: its own assertion.
16. FIRST built without stripping: CS11 (none `kept` beyond today's).

## Not covered here

- A live instance, and Neo4j. Every run is over the cypher engine.
- `handleNormalizeSkeleton` and `handleNormalizeJson` run for real. CS7 reads their source.
- `export nostr` after `seed-firmware` writes the 41 nodes.
- Concepts made before this story. Nothing writes their core nodes graphs, so there is nothing to test (ADR 0089, open question 1).
