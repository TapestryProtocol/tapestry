# Story 93: The graph operations take relationship names and firmware addresses from the reader

**Status:** In progress
**Created:** 2026-12-10
**Type:** Feature

## Background

Story 80 added `src/lib/installedFirmware.js` (the reader below), which answers firmware's relationship names and a firmware concept's address from the graph, with a kernel table for whatever the graph doesn't hold. `import nostr` and `export nostr` use it. Every other operation still takes both from the files under `firmware/active`, through `src/api/normalize/firmware.js` (the files module).

In the graph group, nine files require the files module:

- for relationship names: `rel()` in `_concepts.js`, and the alias helpers in `_allMisfits.js`, `_fields.js`, `_schemas.js`, `_sets.js` and `_walk.js`, each through `relAlias`;
- for the address of a concept code names: `firmwareUuid` in `_concepts.js`, and `conceptUuid` in `_elements.js`, `_memberships.js` and `create-set.js`;
- for what firmware made: `isFirmware` and `firmwareNodeAddresses` in `_concepts.js`, `firmwareElements` in `_elements.js`, `firmwareLinks` in `_sets.js` and `firmwareMemberships` in `_memberships.js`.

The brain rules under `src/operations/brain-rules/` take names and addresses from `_concepts.js`, so they follow it.

The first two kinds are this story's. Every slug these callers pass is one of the sixteen in the reader's kernel table, so the reader answers each address with no read. The third kind decides which nodes the protecting refusals treat as firmware's. On an instance with no installed-firmware graph the reader can't answer that yet, and what it should answer there is still open. It stays on the files here.

The reader's answers are synchronous over a snapshot that `ensure(read)` loads. Story 80 called `ensure` only in `import nostr` and `export nostr`, because `test/helpers/graphFake.js` runs fixed statement shapes and every suite's fake would have had to run the load.

## User-facing description

As the owner of an instance, I want every graph operation and rule to take relationship names and the addresses of firmware's concepts from my graph, so that they keep working when the firmware didn't come from `firmware/active`.

## Acceptance criteria

- [ ] **AC1: Names from the reader.** `_concepts.js`'s `rel()` answers the reader's `rel()`. `_fields.js`, `_sets.js` and `_walk.js` build their alias maps from the reader, and `_schemas.js` and `_allMisfits.js` take the JSON-schema relationship's name from it. No file under `src/operations/catalog/graph/` or `src/operations/brain-rules/` calls `relAlias`.
- [ ] **AC2: Addresses from the reader.** `firmwareUuid(slug)` answers the reader's `conceptAddress(slug)`. `_elements.js`'s `changedElsewhere` and `madeElsewhere`, `_memberships.js`'s `relationshipEvents` and `create-set.js` take their addresses from it. For each of the kernel's sixteen slugs the answer is `39998:<assistant>:<slug>`, and null with no assistant key.
- [ ] **AC3: What firmware made is unchanged.** `isFirmware(uuid)` and `firmwareHeadersIn(read, slugs)` answer exactly as before, from the files module, for every slug of the firmware's manifest. `firmwareNodeAddresses`, `firmwareElements`, `firmwareLinks` and `firmwareMemberships` are not edited. Every refusal that protects a firmware concept, node, link or membership fires for the same nodes as before.
- [ ] **AC4: Loaded before an operation runs.** `callOperation` in `src/operations/index.js` calls the reader's `ensure` after the inputs are checked and before the operation runs, for operations of the groups `graph`, `rules`, `import` and `export`. An operation of another group runs no load. A load that fails is recorded in the reader's `problems()` as `load-failed` and logged, and the operation goes on with the snapshot the reader had, so it answers as it did before the load was added, over a dead graph too (review round 1). `src/operations/write.js` is not edited.
- [ ] **AC5: The fakes run the load.** `test/helpers/graphFake.js` runs the reader's two reads and answers what `test/helpers/cypherEngine.js` answers over the same state. The harness loads the reader through a read that the fakes neither log nor fail, so no suite's count of statements changes.
- [ ] **AC6: Follows the graph.** Over a graph whose relationship-type elements for `CORE_NODE_JSON_SCHEMA` and `CLASS_THREAD_TERMINATION` hold other aliases, every helper of AC1 answers that name once the reader has loaded, the statements they build carry it, and the reader's `problems()` reports the difference.
- [ ] **AC7: No firmware folder.** With the firmware folder set to an empty one: every helper of AC1 and AC2 answers, the brain rules' `handle` answers, and `graph walk`, `graph list-elements`, `graph list-relationships` and `graph search` answer what they answer with `firmware/active`.
- [ ] **AC8: The list is shorter by five.** `test/operations/firmware-files-readers.test.js` lists 19 files: `_allMisfits.js`, `_fields.js`, `_schemas.js`, `_walk.js` and `create-set.js` are off it. `_concepts.js`, `_elements.js`, `_memberships.js` and `_sets.js` stay, each for the part AC3 names, and a test holds which of their functions still require the files module.

Done when the graph group's and the rules group's suites pass unchanged, the new suite passes with the firmware folder set to an empty one, and the list test passes at 19.

## Sibling work

Other branches are editing some of these files. Each edit here is a `require` line and its call sites:

- `src/operations/catalog/graph/_allMisfits.js`: one line, the `relAlias` lookup in its statement.
- `src/operations/catalog/graph/_schemas.js`: one function body, two lines.
- `src/operations/write.js`, `_batch.js`, `batch.js`, `_enumerations.js`, `_misfits.js`, `create-concept.js`, `link-set.js`: not touched.
- `src/operations/http.js` and `src/operations/cli.js`: one line each, a no-op `error` listener on the file body (review round 1, finding 4).

## Out of scope

- `isFirmware`, `firmwareHeadersIn`, `firmwareNodeAddresses`, `firmwareElements`, `firmwareLinks` and `firmwareMemberships`: what firmware made, and what that means with no installed list. So the graph group as a whole still needs a firmware folder; the suites that reach those helpers keep theirs.
- The normalize routes, which compute relationship names when their modules load.
- `src/operations/catalog/rules/`, `lifecycle status` and the routes under `/api/firmware/`.
- `JSON_SCHEMA_WORD_TYPES`, a constant `_concepts.js` takes from the files module.
- Edits to `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0093-graph-operations-read-names-from-the-reader.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/93-graph-operations-read-names-from-the-reader.test-plan.md`
