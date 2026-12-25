# ADR 0093: The graph operations take names and addresses from the reader, loaded before each operation

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/93-graph-operations-read-names-from-the-reader.md`
**Builds on:** ADR graph-operations-first-slice/0080 (the reader, its kernel table, `ensure`), 0037 (seed-firmware, the installed-firmware graph), 0043 (firmware ships as pinned releases), 0069 (status counts firmware by either install), graph-operations-foundation/0001 (one declaration, `callOperation`) and 0004 (the write path)

## Context

1. **The reader.** `src/lib/installedFirmware.js` answers `rel()`, `relName(slug)`, `relationshipTypes()`, `conceptAddress(slug)`, `installed()` and `problems()` from a snapshot, and from its kernel table before the first load. `ensure(read)` loads the snapshot with two reads, F1 (the relationship-type concept's elements) and F2 (the installed-firmware graph), and loads again after five seconds or `invalidate()` (ADR 0080 Decisions 3, 4 and 6).
2. **`conceptAddress(slug)`** answers `39998:<assistant>:<slug>` for the kernel's sixteen slugs with no read, and for any other slug only when the installed list names that header.
3. **Who loads it today.** `import nostr`'s and `export nostr`'s `run`. ADR 0080 Decision 4 left the general place to this story, because `test/helpers/graphFake.js` runs fixed statement shapes.
4. **The graph group's readers of the files module,** nine files:
   - names: `_concepts.js` `rel()`; `_fields.js`, `_sets.js` and `_walk.js` (an alias map each); `_schemas.js` and `_allMisfits.js` (the JSON-schema relationship's name);
   - addresses of slugs written in code: `_concepts.js` `firmwareUuid`; `_elements.js` `changedElsewhere` and `madeElsewhere`; `_memberships.js` `relationshipEvents`; `create-set.js`;
   - what firmware made: `_concepts.js` `isFirmware` and `firmwareNodeAddresses` (through `src/firmware/target.js`); `_elements.js` `firmwareElements`; `_sets.js` `firmwareLinks`; `_memberships.js` `firmwareMemberships`;
   - a constant: `_concepts.js` takes `JSON_SCHEMA_WORD_TYPES`.
5. **Every slug written in code is a kernel slug.** `FIRMWARE_SLUGS`, `CHANGED_ELSEWHERE`, `MADE_ELSEWHERE`, the brain rules' `word`, `concept-header`, `relationship-type`, `validation-tool`, `superset` and `set`, and `property`, `graph`, `relationship` and `graph-rule` elsewhere: all sixteen and no other.
6. **Two callers pass slugs that aren't written in code.** `isFirmware(uuid)` takes the d-tag of any header and asks `firmwareUuid` for it. `firmwareHeadersIn(read, slugs)` is given every slug of the manifest by `lifecycle status`. Firmware 1.0.0 has 41 concepts, 25 of them outside the kernel.
7. **`isFirmware` gates refusals.** `update-concept`, `delete-concept`, the property writes and the sharing writes refuse `firmware-concept` on it; `describe-concept`, `describe-node`, `create-concept`'s `similar` and three rules report it.
8. **No list on most instances.** Today's install writes no installed-firmware graph (ADR 0080 Context 5). There the reader names sixteen headers as firmware's, and the files name 41. What the protecting refusals should treat as firmware's with no list is undecided.
9. **`callOperation`** in `src/operations/index.js` checks the inputs, then calls `applyWrite` or the declaration's `run`. The route and the internal command both go through it. A batch is one call.
10. **Lifecycle operations run without Neo4j.** `lifecycle status` answers when the graph can't be reached, and backup and restore stop Neo4j.
11. **Other branches** are editing `src/operations/write.js`, `_batch.js`, `batch.js`, `_allMisfits.js`, `_enumerations.js`, `_misfits.js`, `_schemas.js`, `create-concept.js` and `link-set.js`.
12. **The fakes.** `graphFake.js` routes F1's shape to `readDeclared`, which answers the columns `tapestryKey`, `value`, `slug` and `name` only. Its path reader has not been run on F2. `cypherGraphFake.js` runs both. Several suites count or list the statements an operation ran, and some make a chosen read fail.

## Options considered

### Where `ensure` runs

- **In `applyWrite` (`write.js`).** Covers writes only, so reads would need a second place, and the file is being edited on another branch. Rejected.
- **In each operation's `run`,** as story 80 did for two. Fifty call sites, and a new operation can forget it. Rejected.
- **In `callOperation`, for every operation.** One place. But a lifecycle operation would then read a graph that may be stopped (Context 10). Rejected as written.
- **In `callOperation`, for the groups whose operations read firmware's names.** Chosen (Decision 1).

### `isFirmware`

- **Move it to `conceptAddress`.** With no list it would answer for sixteen concepts where it answers for 41 today, and `update-concept` would start changing firmware's `dog` (Contexts 6 to 8). That decides the open question by accident. Rejected.
- **Leave it on the files, apart from `firmwareUuid`.** Chosen (Decision 3).

### `firmwareUuid` for a slug outside the kernel

- **Fall back to the files module inside `firmwareUuid`.** One function with two sources, and an empty firmware folder would make it throw for a slug the kernel doesn't hold. Rejected.
- **`firmwareUuid` is the reader's; the two callers of Context 6 keep a lookup of their own on the files.** Chosen (Decisions 2 and 3).

### The fakes' statement counts

- **Change each suite's expected counts.** Many suites, and the load runs or doesn't by the clock. Rejected.
- **The harness loads the reader through a read the fakes don't log.** Chosen (Decision 5).

## Decision

### Decision 1. `callOperation` loads the reader, for four groups

In `src/operations/index.js`, after `checkInputs` passes and inside the `try` that turns a throw into the operation's failure:

```
if (READS_FIRMWARE.has(op.group)) await loadReader(op);
```

`READS_FIRMWARE` is `graph`, `rules`, `import` and `export`, a frozen set beside `callOperation`. `loadReader(op)` calls the reader's `ensure` with `graph.read`, and catches what it throws (review round 1):

```
try {
  await require('../lib/installedFirmware').ensure((cypher, params) => graph.read(cypher, params));
} catch (err) {
  console.warn(`[installed firmware] ${op.group} ${op.name}: the load failed (...); ...`);
}
```

- **After the inputs are checked,** so a call refused for its inputs reads nothing, as ADR 0080 has it for the two operations.
- **Outside any transaction.** The load is a read of its own. A write's rules and statements then take names from a snapshot loaded before its transaction opened.
- **The lifecycle group is left out.** Its operations answer when Neo4j can't be reached. `lifecycle seed-firmware` and `lifecycle status` call some graph helpers; with no load in their process they get the kernel's names, which is what they get today on firmware 1.0.0. The story that moves status decides whether it loads.
- **Callers outside `callOperation` never load.** `src/lib/derivers/schema-verdicts.js` calls `_fields.js` and `_schemas.js`, and it is reached from `src/lib/tapestry-derive.js` and from routes that don't go through `callOperation`. There the helpers get the kernel's names until an operation in the same process has loaded, and after that the last snapshot loaded, however old. On firmware 1.0.0 both are the names the files gave.
- **A load that fails doesn't fail the operation** (review round 1, findings 2 and 3). The reader's `ensure` still throws, as ADR 0080 has it, and keeps the snapshot it had. It also records the failure: `problems()` answers `load-failed`, after the last good load's problems, until a load succeeds. `loadReader` logs one line naming the operation, and the operation goes on with the snapshot it had, or the kernel table before any load. Its own reads then meet the graph as they did before this story, so its answer is the same. As first built, a failed load failed the operation with a 500, and four operations that refuse their inputs inside `run`, before any read, changed their answer over a dead Neo4j: `export nostr` (`no-scope`), `import nostr` (`no-source`), `graph adopt` (`no-source`) and `graph list-elements` (`concept-or-set`). They answer those 400s again. With Neo4j up, the four still pay for a load they don't use.
- **At most two reads every five seconds per process,** whatever the number of operations (ADR 0080 Decision 6). *Amendment 1 (Proposed, at the end) adds one read of the list's stamp for each operation.*
- **`import nostr` and `export nostr` keep their own `ensure`.** It runs no statement on a fresh snapshot, and story 80's tests hold it.
- **`write.js` is not edited. `http.js` and `cli.js` each gain one line** (review round 1, finding 4): a no-op `error` listener on the file body they make. A graph operation now waits for the load before it reads its body, and a body nobody reads may pass its limit meanwhile, or at any time. With the listener the stream keeps its error for whoever reads it (`for await` and `pipeline` both throw it), and the process doesn't stop on an error nobody listens for. No operation of the four groups declares a file body today; the only one, `lifecycle upload-backup`, never loads.

### Decision 2. Names and code-named addresses come from the reader

| File | Change |
|---|---|
| `_concepts.js` | `rel()` returns the reader's `rel()`. `firmwareUuid(slug)` returns the reader's `conceptAddress(slug)` |
| `_fields.js` | its alias map takes `INIT`, `PROP`, `TERM`, `SCHEMA`, `PRIMARY` and `MEMBER` from the reader's `rel()` |
| `_sets.js` | its alias map takes `INIT`, `PROP` and `TERM` from the reader's `rel()`. `firmwareLinks` is not edited |
| `_walk.js` | the same three |
| `_schemas.js` | its relationship name is the reader's `rel().SCHEMA` |
| `_allMisfits.js` | the same, in the one statement that names it |
| `_elements.js` | `changedElsewhere` and `madeElsewhere` take each address from the reader's `conceptAddress`. `firmwareElements` is not edited |
| `_memberships.js` | `relationshipEvents` takes the relationship concept's address from `conceptAddress('relationship')`. `firmwareMemberships` is not edited |
| `create-set.js` | the set concept's address from `conceptAddress('set')` |

Each file requires the reader where it required the files module, inside the function, so nothing is opened at load. The brain rules need no edit: `_thread.js`, `_rho.js` and `r1.js` take `firmwareUuid` and `rel` from `_concepts.js`.

**What changes for a caller.** On firmware 1.0.0, nothing: the kernel's eleven structural names are the files', and the sixteen addresses follow the same rule. Two differences elsewhere:

- `conceptUuid` answered null for a kernel slug the folder's manifest lacked. `firmwareUuid` now answers the address, and the graph read that follows finds no header there and refuses `not-installed`, as it does for a concept that was never installed. Whether a concept is installed is the graph's to say.
- When firmware's relationship-type element holds another alias, the helpers use it after a load, and `problems()` reports `differs-from-kernel` (ADR 0080 Decision 5). Statements elsewhere that write a name out don't follow.

### Decision 3. `isFirmware` and `firmwareHeadersIn` stay on the files, through one private lookup

`_concepts.js` gains `manifestUuid(slug)`, not exported: today's body of `firmwareUuid`, `require('../../../api/normalize/firmware').conceptUuid(slug) || null`. `isFirmware(uuid)` and `firmwareHeadersIn(read, slugs)` call it where they called `firmwareUuid`. So:

- `isFirmware` answers true for the same 41 headers as before, and every refusal and report of Context 7 is unchanged;
- `lifecycle status` counts the same concepts;
- with no firmware folder, both throw as they do today.

**This story decides nothing about what firmware made.** `manifestUuid`, `firmwareNodeAddresses`, `firmwareElements`, `firmwareLinks` and `firmwareMemberships` move together, in the story that reads the installed list, once it is settled what an instance with no list answers. `firmwareHeadersIn` moves with `lifecycle status`.

`supersetsOf(read, slugs)` keeps `firmwareUuid`: its two callers pass `FIRMWARE_SLUGS` and `property`.

### Decision 4. Which files leave the list

`test/operations/firmware-files-readers.test.js`'s list goes from 24 to 19. Off it: `_allMisfits.js`, `_fields.js`, `_schemas.js`, `_walk.js` and `create-set.js`.

Four graph files stay, and a test holds why. In each, the files module is required only inside these functions:

| File | Functions that still require the files module |
|---|---|
| `_concepts.js` | `manifestUuid`, `firmwareNodeAddresses`, and `conceptNodes`, for `JSON_SCHEMA_WORD_TYPES` |
| `_elements.js` | `firmwareElements` |
| `_memberships.js` | `firmwareMemberships` |
| `_sets.js` | `firmwareLinks` |

`_concepts.js` also still requires `src/firmware/target.js`, in `firmwareNodeAddresses`.

### Decision 5. The fakes run the load, and the harness keeps it out of their logs

- **`graphFake.js`** answers F1 and F2. `readDeclared` gains the columns `uuid` and `pubkey`. F2 is run by the path reader or by a shape of its own, whichever is smaller. Over any state, the fake's rows for both equal `cypherEngine.js`'s.
- **`operationsHarness.js`** replaces the reader's `ensure`, before its scenarios run, with one that calls the real `ensure` with a read that runs the installed graph fake over the same state without adding to its statement log and without taking an injected failure. With no fake installed that read answers no rows, so the fixture catalogs' graph operations load the kernel's answers and never reach Neo4j. So a suite that counts an operation's statements, or makes its first read fail, sees what it saw before. `spec.firmwareLoad: 'through-graph'` leaves `ensure` as it is, for the test that shows `callOperation` passes `graph.read`.
- A state with no relationship-type concept and no list loads the kernel's answers, so no seed has to change.

### Decision 6. Graph suites get firmware without the folder from the helper, where they can

- `graphOpsSuite.js`'s `childEnv(dir, { firmwareFolder } = {})` sets `TAPESTRY_FIRMWARE_DIR` to the folder given. `'empty'` makes an empty folder under `dir`. Left out, the child keeps today's folder, since most graph suites reach `isFirmware` (Decision 3).
- The new suite seeds with `test/helpers/installedFirmwareGraph.js`'s `seedFirmware(state)` over the existing seeds of `walkGraph.js`, `elementsGraph.js`, `relationshipsGraph.js` and `searchGraph.js`, and runs with the empty folder.
- When what firmware made moves to the reader, `childEnv`'s default becomes the empty folder and every graph seed takes `seedFirmware`. Not here.

## Consequences

- **Enables:** every graph operation, rule and brain rule builds its statements from the installed firmware's names. The four reads that touch nothing else run with no firmware folder. The next story moves what firmware made without touching names again.
- **Costs:**
  - Two reads at most every five seconds in each process that runs graph, rules, import or export operations. F2 returns the installed list's json, which story 80 measured at 409,030 characters on a seeded instance, about 409 KB.
  - A command run inside the instance is a process of its own, so every `tapestry graph`, `rules`, `import` or `export` command pays F1 and F2 once, before its operation runs.
  - Over a dead Neo4j each call tries the load again, since a failed load isn't kept as fresh; the probe's tries failed in about 1 ms.
  - `_concepts.js` holds two lookups of a firmware address until the next story, one on the reader and one on the files.
  - The harness changes the reader's `ensure` under test, so a statement log no longer shows the load. One test runs it unchanged.
- **Firmware reinstall required?** No.
- **Changes an answer?** Not on firmware 1.0.0, with Neo4j up or down. Decision 2 names the two cases off it. The reader's `problems()` gains `load-failed`, and a failed load logs a line.
- **Not done here, said plainly:** the graph group as a whole doesn't yet pass with no firmware folder. Any operation that reaches `isFirmware` or the four helpers of Decision 3 still reads the files.
- **Not checked, for the build:**
  - whether `graphFake.js`'s path reader runs F2 as it is;
  - whether any suite calls `firmwareUuid` with a slug outside the kernel. AC2's test of the code-named slugs covers `src/`; a suite that does it needs `isFirmware` or a kernel slug instead.

## Out of scope

- What firmware made, and an instance with no installed list.
- The normalize routes, the rules group's rulebook, status and the routes under `/api/firmware/`.
- Loading the reader for the lifecycle group.
- The protected paths.

*Note, 2026-12-11:* the table's concept slugs are seventeen. `tapestry` joined them because `graph list-tapestries` names it (ADR `tapestry-explorer-read/0003`, Amendment 3). Of firmware 1.0.0's 41 concepts, 24 are now outside the table.

## Amendment 1 (2026-12-25, Proposed): `callOperation` asks for the current list

**Status:** Proposed. Merging the pull request that carries this amendment doesn't accept it.

`loadReader` calls `ensure` with `{ current: true }` (ADR 0080, Amendment 1). An operation of the four groups then judges by the installed-firmware list the graph holds when the operation starts, whichever process wrote that list. The rest of Decision 1 stands: the load comes after the inputs are checked and outside any transaction, and a load that fails is recorded and logged while the operation goes on with the snapshot it had.

It adds one read to each operation of the four groups whose snapshot is under five seconds old.

The older routes run outside `callOperation`. They read the current list through `routeFirmware.load()` (ADR 0112, Amendment 1).
