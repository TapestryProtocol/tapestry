# ADR 0089: A core nodes graph holds the slug its concept's schema requires

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/89-core-nodes-graph-slug.md`
**Builds on:** ADR graph-operations-first-slice/0078 (Measured, and open question 7), 0037 (`lifecycle seed-firmware`: Decision 4, the target; Decisions 6 and 7, a node's content and its outcome), 0016 (`graph create-concept`: it writes what the old route signs)

## Context

1. **What the schema asks.** Firmware v1.0.0's schema for the concept `core nodes graph` requires a `coreNodesGraph` section (`firmware/versions/v1.0.0/concepts/core-nodes-graph/json-schema.json:25`) and, inside it, `slug` (`:36`). The section's declared properties are `slug`, `name`, `title` and `description`, each a string. It doesn't declare `constituents` and doesn't close the section to other keys, so `constituents` passes.
2. **What is written.** `conceptNodes` builds a concept's eight nodes (`src/operations/catalog/graph/_concepts.js:206`). Its core nodes graph has a `word` block whose `slug` is `core-nodes-graph-for-the-concept-of-<plural slug>` (`_concepts.js:221`, `:361`), a `graph` section, and `coreNodesGraph: { description, constituents }` (`_concepts.js:392`). The section has no `slug`.
3. **Who builds with `conceptNodes`.** Three callers:
   - `graph create-concept` (`src/operations/catalog/graph/create-concept.js:116`);
   - `graph update-concept`'s rename, which builds the nodes for the old names and for the new and writes only the values that differ between the two builds (`_concepts.js:822`). Both builds keep the concept's slugs, so a rename never touches a slug;
   - firmware's install target, once for each firmware concept (`src/firmware/target.js:298`). `lifecycle seed-firmware` installs that target.
4. **So the gap is in two places.** Every concept `graph create-concept` makes has a core nodes graph that fails `core nodes graph`'s schema, and so does every firmware concept's own. ADR 0078 measured 51 of firmware's own nodes failing a concept on a fresh install, 41 of them under `core nodes graph`, and firmware 1.0.0 has 41 concepts. This ADR's Measured section confirms the 41 are the 41 core nodes graphs, each with the one finding "`coreNodesGraph.slug` is required".
5. **The old routes write the same section.** `src/api/normalize/index.js` writes `coreNodesGraph: { description, constituents }` in three handlers: `handleNormalizeSkeleton` (`:642`), `handleNormalizeJson` (`:1023`) and `handleCreateConcept` (`:1655`, signed a second time at `:1691`). The old firmware install calls `handleCreateConcept` for each concept, and eight other callers in that file do too (`:2620` to `:5594`).
6. **The spec's example has no slug either.** `protocols/drafts/tapestry-concepts.md:147` shows the section with `description` and `constituents`. The schema is the only one of the four (schema, spec, operations, old routes) that names `slug`.
7. **What the oracles hold.** The suites for `graph create-concept` and `lifecycle seed-firmware` compare what the operations write with what the old routes sign, and they run the old routes from their source (`test/helpers/todaysCreateConcept.js:51`), so the oracle moves when the route moves. Eight tests compare a core nodes graph's JSON or content: CC2 (`test/operations/graph/create-concept.test.js:199`), ST2 and ST4 (`test/operations/lifecycle/seed-firmware-target.test.js:114`, `:129`), SP3 and SP5 (`test/operations/lifecycle/seed-firmware-plan.test.js:133`, `:165`), SF3, SF22 and SF23 (`test/operations/lifecycle/seed-firmware.test.js:260`, `:591`, `:606`). No test in the repository pins a digest of the target or of a node's content as a saved value: `test/` was searched for `buildTarget`, and each use compares with the oracle or with the files.
8. **How `seed-firmware` decides a node's outcome.** A node's content is its name, its tags other than json, and its JSON by value with `graphContext`, `cameFrom` and `installed` set aside (`src/operations/catalog/lifecycle/_seed.js:45`, `:105`, `:119`). For a node the graph already holds, `plan` computes the content of the target's node (`source`, `_seed.js:354`) and of the graph's (`have`, `:355`). Then:
   - with an install record: the node is edited when `have` differs from the record's parts (`:360`), and `fileChanged` is `source.digest !== rec.installed.digest` (`:361`). The name says file, and the test is on the target's content, whatever made it differ. Not edited and `fileChanged`: `changed`, and it is written (`:363`). Edited: `kept`, unless `take` names it or `takeAll` is set (`:364`, `:365`). A core node's `updateElements` is false (`src/firmware/target.js:311`), so it is never `put-back`;
   - with no record (an instance the old install made, met for the first time): equal content is `unchanged` and adopted (`:369`); different content is `kept` with `noRecord`, unless taken (`:371`, `:372`).
9. **What `status` shows.** `seeded.changedSince` counts nodes whose content differs from their own record (`_seed.js:824`). It never compares with the target, so it doesn't move when the code that builds the target changes.
10. **No operation mends a core node's JSON.** `graph update-node` refuses a core node, `made-elsewhere` (`src/operations/catalog/graph/update-node.js:55`), and a rename leaves slugs alone (Context 3).
11. **Paths this story may not change:** `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Decisions

### Decision 1. Who writes the slug

- **A. `conceptNodes` writes it, for every caller.** One line in `_concepts.js`. `graph create-concept` writes a core nodes graph that fits. Firmware's install target changes too, from unchanged firmware files: each of its 41 core nodes graphs gains the slug.
  - *For:* one builder and one answer. Firmware's 41 misfits go with the same line, and `list-misfits` over a fresh install drops from 51 of firmware's own to 10. A concept made by the operation and a firmware concept keep the same shape, which ST2, ST4 and SF3 hold.
  - *Against:* an instance that already installed v1.0.0 gets 41 nodes rewritten on its next `seed-firmware` run, with the same firmware version and the same source digest in the answer. An instance the old install made, on first contact, sees 41 more nodes `kept` (Decision 5). Eight oracle tests fail unless the old create-concept route follows (Decision 4).
- **B. Only `graph create-concept` writes it; the install target stays as today.** `conceptNodes` takes a new option that defaults to no slug, and `create-concept.js` and the rename pass it. `src/firmware/target.js` is not touched and builds what it builds today.
  - *For:* no installed instance changes, and no oracle test either, since CC2 can be narrowed to this one key.
  - *Against:* the builder has two shapes for one node, and the default is the one that fails the schema. Firmware's 41 misfits stay, and every whole-graph read keeps listing them. The fix for them would later need either this same change or a change under `src/firmware/`. CC2's claim, that the operation writes what the old route signs, gets its first exception.
- **C. The schema stops requiring `slug`.** A firmware release changes `core-nodes-graph/json-schema.json`.
  - *For:* it mends every core nodes graph there is, on every instance, by changing one schema node: firmware's 41, each concept a person already made, and each lettered concept. The spec's example and three writers already agree with each other, and the schema is the odd one out (Context 6). Its four declared properties are the same four as `superset`'s and `set`'s sections, which suggests it was copied from them.
  - *Against:* it is under `firmware/`, which this story may not change, and it needs a firmware version. A schema that requires nothing of the section says less about a core nodes graph than one that asks for its slug. It is the firmware owner's call.
- **D. A, and a write that gives the slug to the core nodes graphs already made.** A repair for the instance's own concepts made before this story.
  - *Against, for this story:* it is a new write over nodes no operation edits today (Context 10), with its own design. Open question 1 keeps it.

**Chosen: A.** The schema is the firmware's word on what a core nodes graph holds, and the builder should write what it asks. B keeps firmware's 41 misfits and gives the builder a second shape to do it. C may still be right, and A doesn't close it: `slug` is a declared property, so a node that holds it fits the schema whether or not the schema requires it.

What A changes for firmware's install is Decision 5. It needs the person's yes, since it changes what an install writes from unchanged firmware files.

**The person chose A on 2026-12-10,** with the slug alone: `name` and `title` stay out of the section (Decision 3).

### Decision 2. The value

`coreNodesGraph.slug` is `slugOf.coreNodesGraph`: `core-nodes-graph-for-the-concept-of-<plural slug>`, the node's own `word.slug` (`_concepts.js:221`).

Two forms were weighed:

- **The node's own slug.** The schema's words for the property are "The slug for this core nodes graph". The node already names itself by this slug in its `graph.nodes` list (`_concepts.js:376`) and in the relationship from itself to its header (`:387`). Firmware's own elements do the same where a section describes the node itself: a relationship type's `relationshipType.slug` equals its `word.slug` (`firmware/versions/v1.0.0/concepts/relationship-type/elements/core-node-core-graph.json:3`, `:10`).
- **A shorter slug of its own,** such as `core-nodes-for-the-concept-of-<plural slug>`, as a set's section has (`set.slug` is `properties-for-the-concept-of-…` where `word.slug` is `the-set-of-properties-for-the-concept-of-…`, `_concepts.js:218`, `:314`; a superset's is the concept's plural slug, `:249`). There the section names the set, which is a thing apart from the node's word. A core nodes graph has no second thing to name, and a second slug would be a second identifier to keep unique.

**Chosen: the node's own slug.** The schema marks `slug` unique (`x-tapestry.unique`, `json-schema.json:70`). No rule or write reads that mark for this concept (not checked beyond a search of `src/` for `x-tapestry` with `unique`, which finds only schema writers and one old route's comment). The value is as unique as `word.slug` is, since it is the same text.

A rename doesn't move it: the old and the new build hold the same slug, so the rename's comparison finds no difference there (`_concepts.js:822`).

### Decision 3. `name` and `title`

The schema declares them and doesn't require them.

- **Add them, equal to `word.name` and `word.title`.** Firmware's relationship type elements repeat both in their section. Adding them now means the 41 installed nodes change once; adding them later changes them a second time.
- **Leave them out.** The `word` block already holds both. Two more copies are two more values a rename must move, and two more that can drift when a node is edited by hand.

**Chosen: leave them out.** The story's aim is that the node fits its schema, and `slug` is what the schema requires. If the firmware's owner wants every declared property filled, this is the cheapest time to say so (open question 2).

### Decision 4. The old routes

- **`handleCreateConcept` gains the same key, same value, in this story** (`src/api/normalize/index.js:1655`; the second signing at `:1691` reuses the object). The oracle runs this handler from its source, so with this one line the eight tests of Context 7 pass as they are written (Measured). Without it they fail, and each would need an exception for one key of one node. The old install calls this handler, so an instance installed by the old route after this story also holds core nodes graphs that fit, and `seed-firmware` meets them as equal on first contact.
- **`handleNormalizeSkeleton` and `handleNormalizeJson` gain it too** (`:642`, `:1023`). `handleNormalizeJson` rebuilds a core nodes graph's whole JSON and signs it over the old one (`regenerateJson`, `:60`), so left as it is it would take the slug off a lettered concept that `handleCreateConcept` had given one. `handleNormalizeSkeleton` is the route the operations still name for a concept that lacks a core node (`test/operations/graph/delete-concept.test.js:554`), so it should make one that fits.

Each is one line with the value Decision 2 gives, from the plural slug each handler already holds. No other line of those handlers changes. Neither of the last two has a sandbox helper, so the test plan holds them by reading their source, as FN6 does (`test/firmware-nodes-hold-their-concepts-keys.test.js:165`).

### Decision 5. What option A does to an install

`_seed.js` is not changed. What follows is what its existing logic does with the new target (Context 8), each case run in the stack-free harness (Measured).

**A fresh install.** Each of the 41 core nodes graphs is written with its slug. `list-misfits` with no concept then counts 10 of firmware's own nodes failing a concept, where it counted 51, and none under `core nodes graph`.

**An instance that installed v1.0.0 with `seed-firmware`, on its next run.** Each core nodes graph has a record, isn't edited, and its target content now differs from the record's digest, so it is `changed` and written: 41 `changed`, 419 `unchanged`, one change entry, and rules check finds nothing. The answer names version 1.0.0 and the same source digest as before, since no firmware file changed; the cause is the builder. A run after that answers every node `unchanged`. Until the first run nothing shows it: `status`'s `changedSince` stays 0 (Context 9), and the 41 stay listed as misfits. No script in the repository runs `seed-firmware` at startup (`*.sh`, `*.yml` and the `Dockerfile` were searched for its name), so the owner or an admin runs it.

**The same instance, where someone edited a core nodes graph's JSON.** That node is `kept`, with `parts: ["json"]` and `fromSource: ["json"]`, and keeps its misfit until `take` names it or `takeAll` is set. This is how every edited firmware node is treated.

**An instance the old install made before this story, on first contact.** Its core nodes graphs have no record and no slug, so each differs from the target and is `kept` with `noRecord` and `parts: ["json"]`: 41 more beside the seven first contact keeps today on an old install nobody edited (412 `unchanged`, 48 `kept`; SF22's fixture, which adds two hand edits, gives 410 and 50). The answer reads as if 41 nodes had been edited locally, when what differs is that the old install wrote them without the slug. `takeAll`, or `take` with their addresses, writes them. The note the answer gives doesn't say why they differ, and this story can't add to it, since the words are `seed-firmware`'s. The repository keeps no release notes, so the operator learns it from `seed-firmware`'s row in `docs/GRAPH_OPERATIONS_CATALOG.md`, which this story extends: 41 `changed` on the next run where install records exist, then `unchanged`, and on an old install the 41 `kept` with `noRecord` until `takeAll` or `take` writes them.

**A concept a person made with `graph create-concept` before this story.** Nothing rewrites it. Its core nodes graph stays a misfit, named by `list-misfits`, and no operation mends it (Context 10; open question 1).

### Decision 6. The test that judges

The done-when is held by the read that reported the gap. In one run of the harness: `lifecycle seed-firmware` installs firmware from the repository's own files, `graph create-concept` makes a concept, and `graph list-misfits` is called with `core nodes graph`'s header as `concept`, then with none. The new concept's core nodes graph isn't named by either call. That read judges through `judgePairs`, which runs `element-fits-schema` by `findingsOf` (`src/operations/catalog/graph/_schemas.js:338`), against the schema node the install wrote from `firmware/active`. So the test fails if the builder drops the slug, and it fails if a later firmware asks the section for something the builder doesn't write.

A second, fast test judges the built JSON with `_schemas.js`'s `problemsOf` against the schema file, with no graph, for the arguments `create-concept` passes and for those the install target passes. The test plan has both, as CS1 and CS2.

## Consequences

- **A concept made from now on has a core nodes graph that fits.** The one misfit every `graph create-concept` call added to a whole-graph read is gone.
- **Firmware's own misfits drop from 51 to 10 on a fresh install.** The ten left are under `graph type` (4), `node type` (2), `json schema` (2) and `validation tool type` (2). They have other causes and are not this story's.
- **Installed instances change on their next `seed-firmware` run,** as Decision 5 says: 41 nodes written where records exist, 41 more `kept` on first contact with an old install.
- **What an install writes depends on the builder as well as on the firmware's files.** That was already so (`src/firmware/target.js:298`). This is the first time a change to the builder alone moves the content of installed nodes, and the answer's version and source digest don't show it.
- **The old routes write one more key.** Letters signed by them from now on carry it. Letters already signed don't change.
- **The spec's example lags.** `protocols/drafts/tapestry-concepts.md:147` shows the section without `slug` (open question 3).
- **Firmware reinstall required?** No firmware file changes. An instance gets the slug on firmware's own core nodes graphs when `lifecycle seed-firmware` next runs.

## Measured

On 2026-12-10, stack-free, in the suites' own harness (`test/helpers/seedFirmwareFixtures.js`'s `runSeed`, the real catalog over the cypher engine), with firmware 1.0.0 from `firmware/active` and a trial copy of option A that was removed afterwards. Nothing here ran against Neo4j.

**The misfits, on a fresh install followed by `graph create-concept` for `widget maker` and `graph list-misfits` with no concept, `limit` 200.**

| | Today | With the slug |
|---|---|---|
| top level: `judged` / `misfits` | 9 / 1 | 9 / 0 |
| `firmware.judged` / `firmware.misfits` | 416 / 51 | 416 / 10 |
| firmware's misfits under `core nodes graph` | 41 | 0 |
| under `graph type`, `node type`, `json schema`, `validation tool type` | 4, 2, 2, 2 | 4, 2, 2, 2 |
| `notJudged.noJson`, top level | 22 | 22 |

Today's one top-level misfit is `core nodes graph for the concept of widget makers`, with the finding "`coreNodesGraph.slug` is required". Each of firmware's 41 has that finding and no other. The figures for today equal ADR 0078's, which were taken on Neo4j 5.26.

**The suites, with `conceptNodes` changed alone.** Eight tests fail: CC2; ST2 and ST4 (41 of 438 nodes differ from the old install's); SP3 and SP5; SF3, SF22 and SF23. SF22 shows first contact: 410 `unchanged` and 50 `kept`, where it expects 451 and 9.

**With `handleCreateConcept` changed too.** All eight pass as written: `create-concept.test.js` 46 of 46, `seed-firmware-oracles` 8 of 8, `seed-firmware-target` 34 of 34, `seed-firmware-plan` 9 of 9, `seed-firmware` 40 of 40. `list-misfits-whole-graph.test.js` passes 33 of 33 either way. The whole of `test/operations.test.js` with both changes: 2,357 passed, 0 failed, 20 skipped.

**A second run on an instance installed before the change.** Installed without the slug (460 `added`, then 460 `unchanged`), then run with it: 41 `changed`, all with role `coreNodesGraph`, 419 `unchanged`, a change entry, rules check 0 findings over 438 nodes judged. Run again: 460 `unchanged`. With `dog`'s core nodes graph description edited by hand before the run: 40 `changed`, 1 `kept` with `parts: ["json"]` and `fromSource: ["json"]`.

**On the build, 2026-12-10.** The same read was run again with the story's commits, and once with `_concepts.js` and `src/api/normalize/index.js` checked out from the commit before them, in the same harness:

| | Before the story | With the story |
|---|---|---|
| `list-misfits` with `core nodes graph` as `concept`: `judged` / `misfits` | 42 / 42 | 42 / 0 |
| top level: `judged` / `misfits` | 9 / 1 | 9 / 0 |
| `firmware.judged` / `firmware.misfits` | 416 / 51 | 416 / 10 |
| firmware's misfits under `core nodes graph` | 41 | 0 |
| under `graph type`, `node type`, `json schema`, `validation tool type` | 4, 2, 2, 2 | 4, 2, 2, 2 |
| first contact with the old install's graph, unedited: `unchanged` / `kept` | 453 / 7 | 412 / 48 |

The first contact row is `todaysGraph` with no hand edits, so it keeps 7 of its own where SF22's fixture keeps 9; the story adds the same 41 to either. The suite `test/operations/graph/core-nodes-graph-slug.test.js` holds the rest: on an instance that installed v1.0.0 before the story, the next `seed-firmware` run answers 41 `changed` and 419 `unchanged`, with one change entry and no rules check finding, and the run after that answers all 460 `unchanged` (CS8). With dog's core nodes graph edited by hand, that run answers 40 `changed` and 1 `kept` until `take` names it (CS9). `status` counts 0 changed since the install before either run (CS10).

**Not measured:** a live instance; `export nostr` after the 41 are written; `handleNormalizeSkeleton` and `handleNormalizeJson` run for real.

## Out of scope

- Any change under `src/firmware/`, `firmware/`, `src/operations/rules/`, to `docs/GRAPH_RULES.md` or to `_seed.js`.
- Firmware's other ten misfits.
- A write that mends core nodes graphs made before this story (open question 1).
- `name` and `title` in the section (Decision 3).
- The spec's example (open question 3).
- The words of `seed-firmware`'s answer.

## Open questions

1. **Concepts made before this story.** Each concept `graph create-concept` made, and each lettered concept, keeps a core nodes graph without the slug, and no operation can give it one. Whether a repair writes it, or `graph update-concept` gives it on its next write to the concept, or option C makes it moot. For whoever owns the rules' repairs.
2. **`name` and `title`.** Whether the section should hold every property the schema declares. For the firmware's owner. If yes, it is cheapest in this story, before instances take the 41 changes.
3. **The spec's example.** Whether `protocols/drafts/tapestry-concepts.md` should show `slug` in the section, or the schema should stop requiring it (option C). The spec and the schema disagree today, and this story sides with the schema. For the spec's owner and the firmware's.
4. **A builder change that moves installed content.** Whether `seed-firmware`'s answer should say when nodes changed with no firmware file changed, so an operator isn't left to guess. For `seed-firmware`'s owner.
5. **First contact's 41.** Whether an instance the old install made should have these 41 taken without `takeAll`, since the difference is the installer's and nobody's edit. Today's logic can't tell the two apart with no record. For `seed-firmware`'s owner.

## Implementation notes

- **`src/operations/catalog/graph/_concepts.js`:** in `conceptNodes`, `coreWord.coreNodesGraph` gains `slug: slugOf.coreNodesGraph` as its first key, before `description` (`:392`). Nothing else in the file changes. The function's header comment says the section holds the slug the firmware's schema requires, and names this ADR.
- **`src/api/normalize/index.js`:** the same key, first in the section, in `handleCreateConcept` (`:1655`), `handleNormalizeSkeleton` (`:642`) and `handleNormalizeJson` (`:1023`), each from the plural slug the handler already has (`slugPlural`, `slugPlural`, `ngSlugPlural`). The key goes first in both the builder and `handleCreateConcept`: CC2 and ST2 compare the core nodes graph's json tag with the route's as text, so the key's place in the section is held as well as its value.
- **Existing suites:** none changes. CC2, ST2, ST4, SP3, SP5, SF3, SF22 and SF23 pass because their oracle is the route's source.
- **Tests are in the test plan:** a new suite, `test/operations/graph/core-nodes-graph-slug.test.js`.
- **Docs:** `docs/GRAPH_OPERATIONS_CATALOG.md`'s rows for `create-concept` and `seed-firmware` say nothing of the section's keys and need no change (not checked line by line; the build reads both rows).
- **Not touched:** `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js`, `protocols/`, `clients/cli`.
