# ADR 0080: Read installed firmware from the graph, through one module

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.md`
**Builds on:** ADR graph-operations-first-slice/0032 (import nostr), 0034 (export nostr), 0037 (seed-firmware, the installed-firmware graph), 0043 (firmware ships as pinned releases; Decisions 1, 6 and 8), 0069 (status counts firmware by either install)

## Context

1. **The files module.** `src/api/normalize/firmware.js` reads `firmware/active`, or the folder `TAPESTRY_FIRMWARE_DIR` names, once per process. 26 files under `src/` require it. ADR 0043's implementation notes give the two `git grep` commands that find them.
2. **What it answers.** Relationship names (`relAlias`, fifteen files, three of them at module load), every relationship type with its category (`allRelationshipTypes`), a firmware concept's address (`conceptUuid`, which reads the manifest to check the slug), the manifest (`getManifest`), a concept's header and schema (`getConcept`, `getConceptSchema`), and the folder itself (`firmwareDir`), under which eight callers list and read files of their own.
3. **Who stays on the files.** Today's install (`src/firmware/install.js`, with `src/firmware/element-sync.js`), the generator `src/firmware/graph-rules.js` (ADR 0043 Decision 6), and `lifecycle seed-firmware`'s source of today's files. They leave with the files, in other stories.
4. **The graph holds the relationship types.** Each is an element of the relationship-type concept, whose header is at `39998:<assistant>:relationship-type`. Its JSON has a `relationshipType` section with `slug`, `alias` and `category`. Firmware 1.0.0 has fourteen: three class-thread types, six core-node types, two property-tree types, and three of the `nostr` category (`AUTHORS`, `HAS_TAG`, `REFERENCES`). The manifest's `relationshipTypes` lists eleven: the three `nostr` types are element files only, which today's install makes by its scan of the elements folder and seed-firmware lists, so the files module's `allRelationshipTypes()` answers the eleven. An admin's own types are elements of the same concept, and so is any author's element whose letter `import nostr` recorded with a `z` tag for that concept. `src/operations/brain-rules/_rho.js` and the `relationship-type-allowed` rule's `declaredTypes` already read these elements.
5. **The graph holds a list of what was installed, sometimes.** Seed-firmware writes the installed-firmware graph at `39999:<assistant>:installed-firmware` (ADR 0037 Decision 9): `graph.nodes` (each node's address as its slug), `graph.relationships`, and `installedFirmware` with the version, the source and `references` (the curators' headers it lists so their slugs resolve). Its JSON may be an `lmdb:` reference. `_seed.js` tells its own record from another node at that address by a mark: the node's `installed` property and the JSON's `installedFirmware` section. Today's install writes no list, and it is still the install every deployment runs.
6. **Firmware's nodes can't be told apart by shape.** The owner's own concepts are also at `39998:<assistant>:<slug>`, signed by the same key. Only a list says which nodes firmware made.
7. **The callers are synchronous.** `rel()` and `conceptUuid` are called in the middle of building a statement's text. A graph read is asynchronous.
8. **Today's install runs on an empty graph.** It drives the normalize routes, which need every relationship name and many concept addresses before any firmware node exists.
9. **More than one process.** The server, the internal CLI (`bin/tapestry.js`, which runs operations in its own process) and worker children each hold their own memory. A seed-firmware run from the CLI changes the graph under a running server.
10. **Test graphs hold little firmware.** `graphOpsSuite.js` seeds three of firmware's fourteen types and four of an admin's. `conceptGraph.js` seeds twelve headers and no relationship-type elements. None holds an installed-firmware graph apart from seed-firmware's own suites.
11. **The fakes.** `test/helpers/graphFake.js` runs a fixed set of statement shapes. `test/helpers/cypherEngine.js` runs a subset of Cypher as Neo4j would, and import nostr's and export nostr's suites use it.
12. **Protected paths.** `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` are not edited by this story.
13. **Open.** Whether the firmware keeps today's slugs and addresses (`docs/STACK.md`, Open questions).

## Options considered

### Where the graph reads live

- **Make the files module's exports read the graph.** No caller changes, and no protected file is touched. But `getManifest` and `firmwareDir` describe files, and eight callers read a folder listing under them, which a graph can't stand in for. Today's install, the generator and seed-firmware's source still need the real file reads from the same exports. One name would mean two things. Rejected.
- **Put them in `_concepts.js`,** where `rel()` and `firmwareUuid` are. The older routes and the UI's routes would then depend on the graph group's helper, and the file is large already. Rejected.
- **A new module under `src/lib/`.** Chosen (Decision 1).

### How a synchronous caller gets a graph answer

- **Make every caller asynchronous.** A wide change across fifteen files, three of which read at module load. Rejected.
- **A snapshot loaded ahead of use, with synchronous getters.** Chosen (Decision 4).

### What answers before a load, and on an empty graph

- **Refuse.** Today's install then can't run on an empty graph (Context 8). Rejected.
- **Fall back to the files.** The files leave. Rejected.
- **A table in code.** Chosen (Decision 2). It is also where the slug and address assumption goes.

### Which relationship-type elements are firmware's

- **Every element of the concept.** An admin's type would become a structure type `import nostr` accepts in a claim, which it isn't today. Rejected.
- **Those with a firmware category.** An admin can give an element any category. Rejected.
- **Those the installed list names, or, when there is no list, the assistant's own elements whose slug the kernel table holds.** Chosen (Decision 3).

### How another process's change is noticed

- **A stamp query before every use.** One more statement per operation, and a stamp has to cover both the list and every relationship-type element. Rejected for now.
- **Load again after a few seconds.** Chosen (Decision 6). The load is two statements.

## Decision

### Decision 1. One module reads installed firmware from the graph

`src/lib/installedFirmware.js`. It requires nothing at load beyond Node's own modules, and never requires `src/api/normalize/firmware.js` or reads under `firmware/`. The files module stays as the files' reader for the three in Context 3 until the files leave.

Its exports in this story:

| Export | Answer |
|---|---|
| `KERNEL` | the kernel table (Decision 2), frozen: `{ headerKind, slugs, types }` |
| `MAX_AGE_MS` | 5,000, how old a snapshot may be (Decision 6) |
| `await ensure(read, { now } = {})` | loads or refreshes the snapshot (Decisions 4 and 6); `read(cypher, params)` answers rows; `now` is a number of milliseconds or a function answering one, `Date.now` by default |
| `invalidate()` | the next `ensure` loads |
| `relName(slug)` | the Neo4j name of a canonical relationship, such as `IS_THE_CONCEPT_FOR` for `CLASS_THREAD_INITIATION`; a name that is itself an alias is answered as given; an unknown one throws, as `relAlias` does |
| `rel()` | `{ INIT, PROP, TERM, SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH, MEMBER, ENUM }`, the keys `_concepts.js`'s `rel()` answers, each through `relName` |
| `relationshipTypes()` | `{ <slug>: { relationshipType: { slug, alias, category, … } } }`, firmware's types only, in `allRelationshipTypes`' form: a firmware element's whole JSON, its `word` section included; a kernel entry the graph doesn't hold has only `relationshipType`, with `slug`, `alias` and `category`, and no `word` |
| `conceptAddress(slug)` | `39998:<assistant>:<slug>` for a slug of the kernel table, or one whose header the installed list names; null otherwise, and with no assistant key |
| `installed()` | `{ source, version, at, nodes, relationships }` (Decision 7) |
| `problems()` | what the last load found wrong, each `{ code, message }` |

A concept's header and schema, the rulebook and a header's community reference are read by later stories, which add their exports here.

### Decision 2. The kernel table is the one place for the slug and address assumption

`KERNEL` holds:

- **The address rule:** a firmware concept's header is at kind 39998 (`KERNEL.headerKind`), under the instance's assistant, with the slug as its d-tag. The assistant comes from `getOwnerAssistantPubkey()` at each call, never from the table. One function beside the table, `addressOf(ta, slug)`, writes the rule out; `conceptAddress` and the load of the relationship-type concept both use it.
- **The concept slugs code names,** sixteen: `word`, `relationship`, `graph`, `set`, `concept-header`, `property`, `superset`, `primary-property`, `core-nodes-graph`, `concept-graph`, `validation-tool`, `relationship-type`, `property-tree-graph`, `json-schema`, `properties-set`, `graph-rule`.
- **The relationship types of firmware 1.0.0,** fourteen, each `{ slug, alias, category }`:

| Slug | Alias | Category |
|---|---|---|
| `CLASS_THREAD_INITIATION` | `IS_THE_CONCEPT_FOR` | `classThread` |
| `CLASS_THREAD_PROPAGATION` | `IS_A_SUPERSET_OF` | `classThread` |
| `CLASS_THREAD_TERMINATION` | `HAS_ELEMENT` | `classThread` |
| `CORE_NODE_JSON_SCHEMA` | `IS_THE_JSON_SCHEMA_FOR` | `coreNodeWiring` |
| `CORE_NODE_PRIMARY_PROPERTY` | `IS_THE_PRIMARY_PROPERTY_FOR` | `coreNodeWiring` |
| `CORE_NODE_PROPERTIES` | `IS_THE_PROPERTIES_SET_FOR` | `coreNodeWiring` |
| `CORE_NODE_PROPERTY_TREE_GRAPH` | `IS_THE_PROPERTY_TREE_GRAPH_FOR` | `coreNodeWiring` |
| `CORE_NODE_CORE_GRAPH` | `IS_THE_CORE_GRAPH_FOR` | `coreNodeWiring` |
| `CORE_NODE_CONCEPT_GRAPH` | `IS_THE_CONCEPT_GRAPH_FOR` | `coreNodeWiring` |
| `PROPERTY_MEMBERSHIP` | `IS_A_PROPERTY_OF` | `propertyTree` |
| `PROPERTY_ENUMERATION` | `ENUMERATES` | `propertyTree` |
| `AUTHORS` | `AUTHORS` | `nostr` |
| `HAS_TAG` | `HAS_TAG` | `nostr` |
| `REFERENCES` | `REFERENCES` | `nostr` |

The installed-firmware graph's address is taken from `_seed.js`'s exported `installedGraphAddress(ta)`, required when a load runs, so that address has one home too.

**This table is the one place for the assumption that firmware keeps today's slugs and sits at `39998:<assistant>:<slug>`.** A firmware that renames a concept changes the slug list. One that puts headers elsewhere changes the address rule, or turns `conceptAddress` into a lookup in the installed list. Callers keep calling `conceptAddress('set')`. A firmware whose addresses can't be worked out from a slug has to say which node plays each role; this ADR doesn't design that.

**Why the table is needed at all.** To read the relationship-type concept's elements, code has to walk a class thread, which takes the three class-thread names. To install into an empty graph, the normalize routes need all eleven structural names and the addresses before any node exists (Context 8). Test graphs hold a few types (Context 10).

**Leaks this story doesn't close.** Each holds the same assumption outside the table, and stays as it is here:

- `src/api/normalize/firmware.js`'s `conceptUuid`, and its 24 remaining callers, until each moves;
- `src/firmware/install.js`, `src/firmware/target.js` and `lifecycle/_seed.js`, which build firmware addresses for the install;
- the core-node d-tags (`<slug>-superset`, `<slug>-schema` and the rest) in `handleCreateConcept` and `_concepts.js`;
- the element d-tags of `src/lib/dtag.js`, which hash the concept's address;
- the UI, which builds `39998:<assistant>:` prefixes in `ui/src/pages/tapestries/conceptOptions.mjs` and elsewhere;
- relationship names written out in statements: 28 files under `src/` contain `IS_THE_CONCEPT_FOR` and 32 `IS_A_SUPERSET_OF`;
- test helpers that build `39998:<TA>:<slug>` by hand.

### Decision 3. Where each answer comes from

A load runs two reads.

**F1, the relationship types.** With `handle` the relationship-type concept's address by the kernel rule, `INIT`, `PROP`, `TERM` the kernel's class-thread aliases and `TAG` the kernel's alias for `HAS_TAG`:

```
MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
MATCH (h)-[:INIT]->(:Superset)-[:PROP*0..]->()-[:TERM]->(e)
WITH DISTINCT e
OPTIONAL MATCH (e)-[:TAG]->(t:NostrEventTag {type: 'json'})
RETURN e.uuid AS address, e.pubkey AS author, t.value AS json
```

The path down the concept's sets has no upper bound, on purpose. The walk starts at one header found by address and follows `PROP` down through the relationship-type concept's sets: firmware 1.0.0 gives it none and an admin adds few. Neo4j uses a relationship once a path, so a loop ends the walk, and it runs at most once in five seconds a process, only while an import or export runs. The graph group's walks are unbounded the same way. A bound, such as `_rho.js`'s 12 sets, would trade an element deeper than that for a type the reader misses without a word.

Each `json` is resolved through `src/lib/tapestry-resolve` when it is an `lmdb:` reference, then parsed. An element counts when its JSON is an object whose `relationshipType` is an object with a `slug` and an `alias` that are strings and match `^[A-Z][A-Z0-9_]{0,63}$`, the test `import/_letters.js` and `export/_scope.js` apply before a type reaches a statement.

**F2, the installed list.** The statement `_seed.js`'s `seeded` runs:

```
MATCH (n:NostrEvent|TapestryNode {uuid: $uuid})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
RETURN t.value AS json, n.installed AS installed
```

with `uuid` from `installedGraphAddress(ta)`, and `HAS_TAG` taken from the kernel table as in F1. Decision 8 says when the row is a list.

**Which elements are firmware's.** With a list, an element whose address the list names. With no list, or a list that can't be read, an element the assistant signed (its `pubkey` is the assistant's) whose `relationshipType.slug` is one of the kernel's fourteen. Every other element is someone's own and is ignored without a report: `import nostr` joins any author's letter to the concept when its `z` tag names it, so without the author clause one letter could rename a class-thread type.

**The types answered.** The kernel's fourteen, each replaced by the firmware element of the same slug when the graph holds one, plus every firmware element whose slug the kernel doesn't hold (a list is needed for one to count). `relName` and `rel()` answer from the same merged set, so a kernel name the graph doesn't hold still answers.

**With no assistant key,** neither read runs; the load leaves the kernel's answers and reports `no-assistant`.

### Decision 4. Synchronous getters over a snapshot

- `ensure(read)` loads the snapshot. `relName`, `rel`, `relationshipTypes`, `conceptAddress`, `installed` and `problems` answer from it and run no statement.
- Before the first load they answer from the kernel table: the fourteen types, the sixteen addresses, `installed()` with `source: null`, and no problems.
- **Who calls `ensure` in this story:** `import nostr`'s and `export nostr`'s `run`, after its input checks, before its first read of the graph and before any firmware answer is used, with `require('../../graph').read` as they read the graph elsewhere. A dry run calls it too. A call refused for its inputs then costs no read.
- **Not at the operations' entry yet.** Calling it in `callOperation` would make every suite's fake run F1 and F2, and `graphFake.js` runs fixed shapes (Context 11). The story that moves the graph group's helpers places it there and extends the fakes. Until then a caller that didn't load gets the kernel's answers, which match every firmware that exists.
- **A load that fails** (the read throws) throws from `ensure`, and the operation fails as it does for any failed read. The snapshot it had stays, and the next `ensure` loads again.
- **One load at a time.** Two `ensure` calls that overlap share one load.

### Decision 5. Where the graph and the kernel differ, the graph wins and says so

When a firmware element's alias or category differs from the kernel's entry for its slug, the element's values are used, and `problems()` holds `differs-from-kernel` naming the slug, the kernel's value and the graph's. Statements that write a relationship name out (Decision 2's leaks) won't follow a changed alias, which is why it is reported. Two firmware elements with one slug: with a list, the one with the lower address is used; with no list, one that says what the kernel says (its alias and category are the kernel's) is used when there is one, and otherwise the one with the lower address. Either way `duplicate-type` reports both. A firmware element that fails F1's test is left out and reported, `unreadable-type` naming its address; the kernel's entry for its slug, if any, then answers. Nothing in this story shows `problems()` to a person; the story that moves `lifecycle status` does.

### Decision 6. Freshness

- The snapshot records when it loaded. `ensure` loads again when there is no snapshot, after `invalidate()`, when the snapshot is older than `MAX_AGE_MS`, 5,000 (at exactly 5,000 it still answers), or when `now` is earlier than its load, as after a clock set back. `now` is `Date.now` unless the caller gives a number or a function, which the tests do.
- An `ensure` that waited on a load in flight, where `invalidate()` was called during that load, loads again, so it answers the graph as it was after the change.
- The getters answer from the newest snapshot this process loaded. A long `import nostr` in a server may see firmware's names change between two events when another call's `ensure` loads. That is accepted, for the same reason as the five seconds.
- *Amendment 1 (Proposed, at the end) adds a call that asks for the current list.*
- So a change another process made is used within five seconds of the next operation that calls `ensure`. For that window an operation may answer from the firmware as it was. That is accepted: a firmware change is rare and is an admin's act.
- `invalidate()` is exported for the writers that change firmware. No writer calls it in this story, because every writer that changes firmware is either protected (`_seed.js`) or moves later. The five-second rule covers them meanwhile.
- A stamp read before each use (Options) can replace the timer when a caller on a hot path needs it.

### Decision 7. With no installed-firmware graph, `installed()` answers `source: null`

- With a list: `{ source: 'seed-firmware', version, at, nodes, relationships }`. `version` and `at` are `installedFirmware.version` and `.at`, or null. `nodes` is a `Set` of the addresses in `graph.nodes[].slug` that are strings, the ones in `installedFirmware.references` left out, as `seeded` counts them. `relationships` is `[{ from, type, to }]` from `graph.relationships`' `nodeFrom.slug`, `relationshipType.slug` and `nodeTo.slug`, entries without all three left out.
- With none (no node at the address, or a node that isn't seed-firmware's record): `{ source: null, version: null, at: null, nodes: new Set(), relationships: [] }`.
- `source` is a string so that another install can name itself later. An instance that today's install wrote and seed-firmware never ran on answers `source: null`, and so will a firmware imported from a file until its import records a list.
- **What `source: null` means for the refusals that protect firmware's nodes is not decided here.** Those refusals (`firmwareNodeAddresses`, `firmwareElements`, `firmwareLinks`, `firmwareMemberships`) still read the files after this story. The story that moves them decides whether every install must leave a list, or what they answer without one. In this story nothing reads `installed().nodes` except Decision 3's test of which elements are firmware's, which has the kernel to fall back on.

### Decision 8. The reader holds its own copy of the mark check, pinned to `_seed.js` by a test

`_seed.js` is protected and doesn't export `installedGraphOf`. The reader applies the same test to F2's row:

- `installed` parses to a JSON object;
- `json`, resolved when it is an `lmdb:` reference, is a JSON object;
- that object has an `installedFirmware` section that is an object.

All three: a list. `installed` is an object but the JSON can't be read: no list, and `problems()` holds `unreadable-list`. Anything else at the address: no list and no report, since it is someone's own node.

A test runs the reader and `_seed.js`'s `seeded(read, ta)` over the same states (Decision 10's helper, and seed-firmware's own fixtures) and requires that one answers a list exactly when the other answers non-null, with the same version. If `_seed.js` changes its mark, that test fails and the reader follows.

### Decision 9. Import nostr and export nostr move onto the reader

- `import/_letters.js`: `structureTypes()` becomes the aliases of `relationshipTypes()` whose category isn't `nostr`, less any alias a `nostr` type also has, plus `IMPORT`, `SUPERCEDES` and `PROVIDED_THE_TEMPLATE_FOR`, as today. Its process-long cache goes: it reads the snapshot each call. Its two uses of `_concepts.js`'s `rel()` take `rel()` from the reader.
- `export/_letters.js`: `nostrTypes()` becomes the aliases of `relationshipTypes()` whose category is `nostr`. Its cache goes too.
- `export/_scope.js`: `rel()` takes the reader's `rel()` and keeps its own check of each name; `isGraphElement` takes `conceptAddress('graph')`.
- `import/nostr.js` and `export/nostr.js`: `run` calls `ensure` after its input checks, before its first read of the graph and before any firmware answer is used.
- `structureTypes()` answers the same set as before, since it read the element files. `nostrTypes()` was empty, since it read the manifest's eleven, and is now the three. So `uncarried-relationship` stops reporting a relationship of a `nostr` type between two sent nodes, which is what ADR 0034 Amendment 1 item 1 says and the code didn't do.
- `_concepts.js`, `_nodes.js` and the write path are not edited. `K.headersByKey`, which `import/_letters.js` still takes from `_concepts.js`, is a graph read.

### Decision 10. A list of the files that may require the files module, and a helper that seeds firmware without them

**The list.** `test/operations/firmware-files-readers.test.js` finds every file under `src/` that requires `normalize/firmware`, or `./firmware` from within `src/api/normalize/`, by the two patterns of ADR 0043's implementation notes, and compares them with a list written in the test. After this story the list has 24 files: the 27 on `staging` less `import/_letters.js`, `export/_letters.js` and `export/_scope.js`. The 27th, `graph/_allMisfits.js`, reached `staging` while this story was in review, and the test caught it on the rebase. A file that requires the module and isn't listed fails the test, and so does a listed file that no longer requires it, so each later story shortens the list in the same pull request. It ends at the files of Context 3. A second pattern finds a file that reads the folder itself, through `TAPESTRY_FIRMWARE_DIR` or a path to `firmware/active` or `firmware/versions`; such a file is the files module or on the list.

**The helper.** `test/helpers/installedFirmwareGraph.js` adds a firmware to a state in `graphFake.js`'s shape, which `cypherEngine.js` shares:

- the sixteen concepts of the kernel's slug list, each a header at `39998:<TA>:<slug>` and a superset at `39999:<TA>:<slug>-superset`, joined by `IS_THE_CONCEPT_FOR`, unless the state already holds that header;
- the relationship-type concept's elements, from a table of the fourteen types written out in the helper, each with the JSON a firmware element has; options leave types out (`types`), change one (`change`), add one (`extra`, with its own `d` and `author`), or put one under a set below the superset (`inSet`);
- when asked (`list`), an installed-firmware graph at `39999:<TA>:installed-firmware` with seed-firmware's mark, listing every node the helper made, with a version; `list.references`, `list.relationships` and `list.nodes` add entries; `offload` stores its JSON behind an `lmdb:` reference.

The helper reads nothing under `firmware/` and requires nothing under `src/`. Its table is written out a second time on purpose: it is what the tests check the kernel against. One test compares both with `firmware/active`'s relationship-type element files while that folder exists, and goes when the folder goes. When ADR 0043's test copy of a pinned release exists, the helper can seed from it.

## Consequences

- **Enables:** `import nostr` and `export nostr` work with no firmware folder. Later stories move the other readers by changing a `require` and, where they need the list, reading `installed()`. The slug and address assumption has one home for everything that moves.
- **Costs:**
  - A table in code that has to match the firmware. A firmware that changes a structural relationship name needs a code change anyway (Decision 2's leaks); the table makes the mismatch visible.
  - Two more reads per process every five seconds while import or export run, the second returning a JSON of 409,030 characters on firmware 1.0.0 seeded on an empty graph (460 nodes, 936 relationships).
  - Up to five seconds of stale answers after another process changes firmware.
  - Two readers of the relationship types during the move: the files module for the callers not yet moved, the graph for these two operations. The files module answers eleven types and the reader fourteen.
- **Firmware reinstall required?** No.
- **Changes an answer?** Yes, one. `structureTypes()` answers the same set, and `nostrTypes()`, empty before, is now `AUTHORS`, `HAS_TAG` and `REFERENCES`, so `export nostr`'s `uncarried-relationship` stops reporting a relationship of a `nostr` type between two sent nodes, as ADR 0034 Amendment 1 item 1 says.
- **Not checked, for later stories:**
  - a hand-built firmware, since none is in the repo;
  - the cost of F2 on an instance whose installed-firmware graph is offloaded to the LMDB;
  - whether `graphFake.js` can run F1 and F2, which matters when `ensure` moves to the operations' entry;
  - the plan Neo4j picks for F1 and F2's `(h:NostrEvent|TapestryNode {uuid: ...})`: `NostrEvent` has a uniqueness constraint on `uuid` and `TapestryNode` an index, and `_seed.js` already uses the pattern, but no `PROFILE` was run, since no scratch stack was started.

## Out of scope

- The other 24 readers, and the files module's own exports.
- Showing `problems()` in `lifecycle status`.
- A list for today's install or for a file import.
- Any change to what `import nostr` or `export nostr` accept or answer, apart from the report above.

*Note, 2026-12-11:* the table's concept slugs are seventeen. `tapestry` joined them because `graph list-tapestries` names it (ADR `tapestry-explorer-read/0003`, Amendment 3). Of firmware 1.0.0's 41 concepts, 24 are now outside the table.

## Amendment 1 (2026-12-25, Proposed): a call can ask for the current list

**Status:** Proposed. Merging the pull request that carries this amendment doesn't accept it.

**Why.** `lifecycle seed-firmware`, `lifecycle restore` and `lifecycle migrate` run in processes of their own, and each can leave the graph with another installed-firmware list. `invalidate()` clears the snapshot of the process that calls it. The server needs the new list as soon as the command ends, because the list decides which nodes are locked.

**Decision.**

- `ensure(read, { now, current: true })` answers only from a snapshot whose list is the one the graph holds. Within the five seconds it reads the list's stamp, `installed` on the installed-firmware record, and compares it with the stamp the snapshot was loaded from. The same stamp: the snapshot answers. Another stamp, or none where there was one, or one where there was none: it loads again.
- The stamp is enough because `lifecycle seed-firmware` sets it in the transaction that writes the list, with the time of the run in milliseconds and a digest of the content. `restore` brings back a list with its own stamp, and the migration writes the list through `seed-firmware`. No command has to tell the server anything.
- A load reads the list before the relationship types and the rules. A change made while a load runs then leaves a stamp that differs from the graph's, and the next call that asks loads again.
- A call that waited on another call's load accepts it only when that load began after the call was made. Otherwise it reads the stamp, and when the load it waited on failed, it loads for itself.
- A snapshot that found no firmware has no stamp to compare, so a call that asks for the current list loads again.
- A stamp that can't be read never counts as the same, and the load that follows reads the graph again.
- `callOperation` asks for the current list (ADR 0093, Amendment 1), and so does `routeFirmware.load()`, for the older routes and their firmware locks (ADR 0112, Amendment 1). A plain `ensure` keeps Decision 6 as it is: `import nostr` and `export nostr` inside their run, the lifecycle group, and the firmware and Tapestries read routes that call the reader themselves use it.

**What the stamp doesn't tell.** An element of the relationship-type or graph-rule concept that changes without a new install leaves the stamp as it is, so Decision 6's five seconds hold for it.

**Costs.** One indexed read, which returns one short property, for each graph, rules, import and export operation that finds a young snapshot, and for each request to a route that calls `routeFirmware.load()`. On an instance with no firmware each of them runs the four reads of a load, over concepts that aren't there.

**This settles the option left open above,** a stamp query before each use, for the list alone.
