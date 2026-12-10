# Story 80: Read installed firmware from the graph, with import nostr and export nostr on the reader

**Status:** In progress
**Created:** 2026-12-10
**Type:** Feature

## Background

Code learns what firmware is from the files under `firmware/active`, through `src/api/normalize/firmware.js` (the files module below). 26 files under `src/` require it. ADR 0043 has firmware ship as releases and leave the repo, and lists "reading the installed firmware from the graph" among the stories that come first (its Decision 8). A firmware that is built by hand and installed from a file or a release never passes through `firmware/active`, so code that reads the files can't see it.

The graph already says what was installed, in two places. The relationship-type concept's elements each hold a type's name, alias and category in their JSON. `lifecycle seed-firmware` keeps the installed-firmware graph at `39999:<assistant>:installed-firmware`, which lists every node and relationship it wrote and names the version (ADR 0037 Decision 9). Today's install writes no such list.

`import nostr` and `export nostr` read the files for two things. `structureTypes()` in `import/_letters.js` takes firmware's relationship types and their categories from the manifest and the relationship-type element files. `nostrTypes()` in `export/_letters.js` takes them from the manifest alone, which lists eleven types and none of the `nostr` category, so it answers none. `isGraphElement` in `export/_scope.js` takes the graph concept's address from `conceptUuid('graph')`. Both operations also take the class-thread and core-node relationship names from `_concepts.js`'s `rel()`, which reads the files.

`docs/STACK.md` keeps open whether the firmware keeps today's slugs and the `39998:<assistant>:<slug>` addresses. This story doesn't answer that. It puts the assumption in one module.

## User-facing description

As the owner of an instance whose firmware didn't come from `firmware/active`, I want `import nostr` and `export nostr` to take firmware's relationship types and addresses from my graph, so that they work on the firmware that is installed.

## Acceptance criteria

- [ ] **AC1: One reader.** `src/lib/installedFirmware.js` answers, from the graph: firmware's relationship types with their aliases and categories (`relationshipTypes()`), the Neo4j name of a canonical relationship (`relName(slug)`, and `rel()` for the eleven the operations use), a firmware concept's address (`conceptAddress(slug)`), and what is installed (`installed()`: its source, version, nodes and relationships). It requires neither the files module nor any file under `firmware/`.
- [ ] **AC2: The kernel table.** The module holds one table: the address rule, the sixteen concept slugs code names, and the fourteen relationship types of firmware 1.0.0 with their aliases and categories. It answers from that table before its first load and for whatever the graph doesn't hold, so an instance with no firmware installed gets today's answers.
- [ ] **AC3: Relationship types from the graph.** After a load, a firmware relationship type's alias and category are the ones its element in the relationship-type concept holds. An element is firmware's when the installed-firmware graph lists it or, with no such graph, when the instance's assistant signed it and the kernel table names its slug. A type an admin declared is not firmware's. Where the graph and the table differ, the graph's value is used and `problems()` reports it. An element whose JSON can't be read, or whose alias can't be written into a statement, is left out and reported when it is firmware's.
- [ ] **AC4: What is installed.** `installed()` answers `source: 'seed-firmware'` with the version, the node addresses and the relationships of seed-firmware's installed-firmware graph, read through the LMDB when its JSON is offloaded. A node at that address without seed-firmware's mark is not a list. With no list, it answers `source: null`, no version and empty lists. For every seeded state, it answers a list exactly when `lifecycle status`'s `seeded` does, with the same version.
- [ ] **AC5: Fresh.** `ensure(read)` loads once and answers from memory after that. It loads again after `invalidate()`, and when its last load is older than five seconds, so a change made by another process is picked up. The synchronous answers run no statement.
- [ ] **AC6: Import nostr and export nostr on the reader.** `structureTypes()`, `nostrTypes()`, `isGraphElement` and both operations' relationship names come from the reader. Each operation's `run` calls `ensure` after its input checks, before its first read of the graph and before any firmware answer is used. Their existing suites pass unchanged. A new suite runs both operations with the firmware folder set to an empty one, and they answer as they do today, apart from `uncarried-relationship`, which leaves out the `nostr` types as ADR 0034 Amendment 1 says.
- [ ] **AC7: The list of files that may read the files.** A test holds the 23 files under `src/` that may still require the files module, and fails when a file not on it does, or when a file on it no longer does.
- [ ] **AC8: A test helper.** `test/helpers/installedFirmwareGraph.js` puts a firmware into a test graph (the sixteen concepts, the relationship-type concept's elements and, when asked, an installed-firmware graph) without reading `firmware/`.

Done when import nostr and export nostr pass their suites, the new suite passes with the firmware folder set to an empty one, and the list test passes.

## Out of scope

- Every other reader of the files module. The graph group's helpers, the rules group, lifecycle status, the routes under `/api/firmware/`, the normalize routes and the Tapestries pages each move in a later story.
- What "no installed list" means for the refusals that protect firmware's nodes. This story answers `source: null`; the story that moves those refusals decides.
- Loading the reader before every operation. Here only import nostr and export nostr load it.
- Edits to `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.
- Whether the firmware keeps today's slugs, addresses and relationship names.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0080-read-installed-firmware-from-the-graph.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.test-plan.md`
