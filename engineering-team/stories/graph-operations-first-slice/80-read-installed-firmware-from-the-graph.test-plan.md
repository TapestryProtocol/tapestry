# Test Plan: Story 80, read installed firmware from the graph

**Story:** `engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0080-read-installed-firmware-from-the-graph.md`
**Date:** 2026-12-10

Stack-free, in three new suites under `test/operations/`. Each exports `{ run }` from `graphOpsSuite.js`'s `makeSuite`, as every suite there does.

## How the gate finds them

`test/registry.js` has one entry for the folder, `{ file: 'operations.test.js', expand: 'operations' }`. The gate runs every `*.test.js` under `test/operations/` as a suite of its own, and `test/operations.test.js` run by hand runs them too; both find files by `test/helpers/discoverSuites.js`. So the three suites need no line in the registry. A helper under `test/helpers/` is not a suite and is never run by itself.

## The suites

- `test/operations/installed-firmware.test.js` runs `src/lib/installedFirmware.js` in a child process for each test, so that a fresh module, the assistant key's cache, the environment and the LMDB never carry from one test, or one suite, to the next (the suites under `test/operations/` share one process when `test/operations.test.js` runs them). In the child, `read` runs `test/helpers/cypherEngine.js`'s `run(state, cypher, params)` over a state in memory and answers the rows, counting the statements it ran; the state is built in the test's process with the helper. Each child sets `TA_PUBKEY` to `graphOpsSuite.js`'s `TA` unless the test says otherwise, and each test passes its own `now`.
- `test/operations/installed-firmware-readers.test.js` runs `import nostr` and `export nostr` through the harness with the firmware folder set to an empty one (below).
- `test/operations/firmware-files-readers.test.js` holds the list.

## The helper

`test/helpers/installedFirmwareGraph.js`, new. It requires nothing under `src/` and reads nothing under `firmware/`.

- `TYPES`: the fourteen types of ADR Decision 2's table, written out again, each `{ slug, alias, category }`.
- `SLUGS`: the sixteen concept slugs, written out again.
- `seedFirmware(state, opts)` → `{ state, addresses, installedAddress }`, changing a state in `graphFake.js`'s shape in place. `opts`:
  - `ta` (default `graphOpsSuite.js`'s `TA`);
  - `types`: `'all'` (default), or a list of slugs to seed;
  - `change`: `{ <slug>: { alias?, category?, json? } }`, to seed an element with other values, or with `json` as its raw json tag;
  - `extra`: more elements, each `{ slug, alias, category, firmware: true|false, d?, author? }`; `firmware: true` puts it in the list; `d` is its d-tag (default the slug in lower case); `author` signs it (default `ta`), its address then `39999:<author>:<d>`; a `category` left out is left out of the JSON;
  - `inSet`: slugs whose element hangs from a set below the relationship-type superset (`39999:<ta>:firmware-relationship-types`) in place of the superset;
  - `list`: `false` (default) or `{ version, at, references?, relationships?, nodes? }`, which adds the installed-firmware graph with seed-firmware's mark (`installed` set to a JSON object's text; a json tag holding `word`, `graph.nodes`, `graph.relationships` and `installedFirmware: { version, at, references: [] }`), naming every node the helper made as `{ slug: <address>, uuid: <address>, name }`, and each `IS_THE_CONCEPT_FOR` it made as a relationship; `references` are addresses added to `graph.nodes` and named in `installedFirmware.references`, `relationships` raw entries added to `graph.relationships`, `nodes` more addresses added to `graph.nodes` as firmware's own;
  - `offload`: with `list`, the json tag is `lmdb:<key>` and the helper answers `{ lmdbEntries: [[key, json]] }` for the caller to store.
- Each element is at `39999:<ta>:<slug in lower case>`, labelled `NostrEvent`, `ListItem`, `TapestryNode`, with a json tag `{ word: { slug, name, wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug, alias, name, category } }`, and `HAS_ELEMENT` from the relationship-type superset. A header the state already holds is reused.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | IF1, IF2, IF10a, IF14 |
| AC2 | IF1 to IF4 |
| AC3 | IF5 to IF9, IF5a to IF5f, IR7 |
| AC4 | IF10 to IF12, IF12a |
| AC5 | IF13, IF13b; IF15 to IF21 for ADR 0080's Amendment 1 (Proposed) |
| AC6 | IR1 to IR7, and the existing import and export suites unchanged |
| AC7 | FL1 to FL3 |
| AC8 | IH1 to IH3 |

## The kernel table answers with no graph

- **IF1** No `ensure` called. `relName('CLASS_THREAD_INITIATION')` is `IS_THE_CONCEPT_FOR`, and each of the eleven structural slugs answers its alias in the ADR's table. `relName('HAS_ELEMENT')` is `HAS_ELEMENT` (an alias is answered as given). `relName('NOPE')` throws, and the message names `NOPE`. `rel()` is exactly `{ INIT: 'IS_THE_CONCEPT_FOR', PROP: 'IS_A_SUPERSET_OF', TERM: 'HAS_ELEMENT', SCHEMA: 'IS_THE_JSON_SCHEMA_FOR', PRIMARY: 'IS_THE_PRIMARY_PROPERTY_FOR', PROPERTIES: 'IS_THE_PROPERTIES_SET_FOR', TREE: 'IS_THE_PROPERTY_TREE_GRAPH_FOR', CORE: 'IS_THE_CORE_GRAPH_FOR', GRAPH: 'IS_THE_CONCEPT_GRAPH_FOR', MEMBER: 'IS_A_PROPERTY_OF', ENUM: 'ENUMERATES' }`. `relationshipTypes()` has fourteen keys, the helper's `TYPES` by slug, alias and category. `installed()` is `{ source: null, version: null, at: null }` with an empty `nodes` Set and `relationships` `[]`. `problems()` is `[]`.
- **IF2** `conceptAddress(slug)` is `39998:<TA>:<slug>` for each of the helper's sixteen `SLUGS`; `conceptAddress('dog')` and `conceptAddress('')` are null. With `TA_PUBKEY` unset and no key store, every slug answers null.
- **IF3** `KERNEL` is frozen at every level (an assignment to a type's alias changes nothing), and holds the fourteen types and sixteen slugs of the helper's tables, no more.
- **IF4** `ensure` over an empty state: two statements run. The answers are IF1's. `problems()` is `[]`. With no assistant key, `ensure` runs no statement and `problems()` holds one `no-assistant`.

## Relationship types read from the graph

- **IF5** A full seed, no list (`seedFirmware(state)`). After `ensure`, `relationshipTypes()` has the fourteen, each with its element's `alias` and `category`, and its element's whole JSON: `word.slug` and `relationshipType.name` are there. `problems()` is `[]`.
- **IF6** A partial seed, as `graphOpsSuite.js`'s `seedGraph()` makes: three firmware types and an admin's `CITES`, `DEPENDS_ON` (under a set), `BROKEN` (JSON that doesn't parse) and `NO_ALIAS`. After `ensure`: fourteen types, the kernel's; no `CITES`, `DEPENDS_ON`, `BROKEN` or `NO_ALIAS` among them; `relName('CITES')` throws; `problems()` is `[]`, since the broken ones are an admin's.
- **IF7** A type under a set below the superset is found: seed `REFERENCES`'s element under a set and change its category to `custom`; `relationshipTypes().REFERENCES.relationshipType.category` is `custom`.
- **IF8** With a list: `extra: [{ slug: 'ANNOTATES', alias: 'ANNOTATES', category: 'editorial', firmware: true }, { slug: 'CITES', alias: 'CITES', category: 'custom', firmware: false }]`. `relationshipTypes()` has fifteen keys, `ANNOTATES` among them and `CITES` not; `relName('ANNOTATES')` is `ANNOTATES`. The same seed with `list: false`: fourteen, without `ANNOTATES`.
- **IF9** With a list, a kernel type the list doesn't name: seed `HAS_TAG`'s element outside the list with alias `TAGGED`. `relName('HAS_TAG')` is `HAS_TAG` (the kernel's), and no problem is reported for it.

## The graph's value wins and the mismatch is reported

- **IF5a** `change: { CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } }`, no list. `relName('CLASS_THREAD_TERMINATION')` and `rel().TERM` are `HOLDS`. `problems()` has one `differs-from-kernel` whose message names `CLASS_THREAD_TERMINATION`, `HAS_ELEMENT` and `HOLDS`. A changed category alone (`AUTHORS` to `custom`) reports the same code and is used.
- **IF5b** A firmware element whose alias is `has element`, one whose JSON is `{"relationshipType": {"alias": "BROK`, and one whose JSON is `lmdb:<a key the store lacks>`, each in turn, for the slug `REFERENCES` in a listed seed: the kernel's `REFERENCES` answers, and `problems()` has one `unreadable-type` naming the element's address. Nothing throws.
- **IF5c** Two listed elements with the slug `AUTHORS`, aliases `AUTHORS` and `WROTE`: the one with the lower address is used, and `problems()` has one `duplicate-type` naming both addresses. With no list, the assistant's second `AUTHORS` element, alias `WROTE`, at the lower address (`a-authors`): the kernel's `AUTHORS` answers, since that element says what the kernel says, and `duplicate-type` names both.
- **IF5d** An alias of 65 characters is left out as IF5b's is; one of 64 is used.
- **IF5e** With no list, an element for `CLASS_THREAD_TERMINATION` with alias `EVIL`, signed by another key, once with a pubkey sorting below the assistant's and once above: `relName` and `rel().TERM` are `HAS_ELEMENT`, its category `classThread`, and `problems()` is `[]`.
- **IF5f** With a list, one listed element each: a slug `lower_case` that fails the name pattern (left out, `unreadable-type`); `AUTHORS` with no category (not read as `nostr`, `differs-from-kernel`); `TAGS_TOO` whose alias is `HAS_TAG`, a `nostr` type's (not in `structureTypes()`); `MENTIONS` in the `nostr` category with alias `MENTIONED_BY` (`nostrTypes()` holds the alias, not the slug).

## The installed list

- **IF10** `list: { version: '9.9.9', at: '2026-12-01T00:00:00.000Z' }`. `installed()` is `source: 'seed-firmware'`, `version: '9.9.9'`, that `at`; `nodes` is a Set holding every address the helper answered in `addresses` and no other; `relationships` holds `{ from: <a header>, type: 'IS_THE_CONCEPT_FOR', to: <its superset> }` for each of the sixteen concepts. An address the JSON's `installedFirmware.references` names is in `graph.nodes` and not in `nodes`. A relationship entry with no `nodeTo` is left out.
- **IF10a** A list naming `39998:<TA>:dog-breed` as one of firmware's nodes: `conceptAddress('dog-breed')` is that address, and `conceptAddress('cat')` null. With no list, `conceptAddress('dog-breed')` is null.
- **IF11** Not a list, each answering `source: null` with empty lists: no node at the address; a node there with a json tag and no `installed` property; one with `installed` and a JSON that has no `installedFirmware` section. None is reported. A node with `installed` set whose json tag doesn't parse: `source: null`, and `problems()` has one `unreadable-list`; the assistant's `CLASS_THREAD_TERMINATION` element changed to `HOLDS` is used, since with the list unreadable the kernel's slugs and the assistant's key say which elements count.
- **IF12** Offloaded: `offload: true`, with the entry stored in an LMDB under the test's temp folder (`TAPESTRY_LMDB_PATH`), answers IF10's. The same with the entry missing answers IF11's last case.
- **IF12a, agreement with `_seed.js`.** For each state of IF10, IF11 and IF12, and an offloaded list whose LMDB entry is the JSON's text (not a list for either), and for a state `seedFirmwareFixtures.js`'s `runSeed` leaves after seed-firmware installs `firmware/active` on an empty graph: `require('src/operations/catalog/lifecycle/_seed').seeded(read, TA)` is non-null exactly when `installed().source` is `'seed-firmware'`, and then its `version` equals `installed().version`. On the `runSeed` state, `installed().nodes.size` equals the number of `graph.nodes` entries that `installedFirmware.references` doesn't name, and `relationshipTypes()` has the fourteen with no problem.

## Freshness

- **IF13** With `now` given by the test: the first `ensure` runs two statements; a second at `now + 4999` runs none; one at `now + 5001` runs two. After `invalidate()`, the next runs two whatever the time. Between loads, change the state (`HAS_ELEMENT`'s alias to `HOLDS`): the answer changes only after the load at `now + 5001`. Two `ensure` calls started together run two statements in all. One hundred calls of `relName`, `rel`, `relationshipTypes`, `conceptAddress`, `installed` and `problems` run no statement. A `read` that throws: `ensure` rejects with that error, and the answers stay as the last load left them.
- **IF13b** `now` given as a function: the first `ensure` runs two statements, one at exactly `+ 5000` none, one at `+ 5001` two. A `now` earlier than the last load (a clock set back) runs two. After a `read` that throws, the next `ensure` with a working `read` runs two. A load started, the graph changed and `invalidate()` called before it ends: a second `ensure` awaited after that answers the change.
- **IF15 to IF21, the current list (ADR 0080, Amendment 1, Proposed).** With `current: true` and a clock that stands still: the same list costs one read of its stamp, a new one is loaded at once, and the plain call still reads nothing within five seconds (IF15). A list that appears, a list that goes, and firmware put into an empty graph each change the reader's state at the next call (IF16). A call that waits on a load begun before the list was written answers the new list, whether that load ends well or fails (IF17). A list written after the first, second or third read of a load is loaded by the next call (IF18). A stamp that can't be read leads to a load, a graph that doesn't answer rejects the call, four calls together make at most two loads, and with no assistant key nothing is read (IF19). A snapshot taken before there was an assistant key is loaded again once there is one (IF20), and so is one that `invalidate()` outdates while the stamp is read (IF21).

## No firmware file is read

- **IF14** In a child process with `TAPESTRY_FIRMWARE_DIR` set to an empty folder: require the reader, `ensure` over IF10's state, and call every export. Afterwards no key of `require.cache` ends in `src/api/normalize/firmware.js`, and none is under `src/firmware/`. The source of `src/lib/installedFirmware.js` contains neither `normalize/firmware` nor `firmware/active`.

## Import nostr and export nostr on the reader

**The empty firmware folder.** Each run's child gets `TAPESTRY_FIRMWARE_DIR=<an empty temp folder>`. Each child with the folder empty also runs `graph create-concept`, which still reads the files, and the test requires its 500 to name the manifest, so the empty folder was in force. "The same as with `firmware/active`" in IR1, IR3 and IR4 compares two runs of this story's code with different folders, not the answers before this story. The files module reads that variable once at load and `getManifest()` throws "Firmware manifest not found" in an empty folder, so any file read on the operations' path turns the answer into a 500. `exportFixtures.js`'s `runExport` takes it through its `env` option. `importFixtures.js`'s `runImport` has no such option; the builder adds `env = {}` to it, merged over `envFor`'s result, and nothing else in that helper changes. The states are built in the test's process and may use the fixtures as they are.

- **IR1** `export nostr` with `node` naming an own element, as a dry run and then for real, over `exportFixtures.js`'s fixture with `seedFirmware(state)` added, the folder empty: both answer 200 with the letters the same run answers when the folder is `firmware/active`. Compare the two answers whole, the times aside.
- **IR2** `export nostr` with `graph` naming a graph element answers 200, and with `graph` naming an element of another concept answers `not-a-graph` (400), the folder empty. So `isGraphElement` found the graph concept without the files.
- **IR3** The relationships export reports as not carried by any letter (`uncarried`): over the fixture `nostr-links.test.js` uses for that report, the folder empty, the answer equals the one with `firmware/active`. A `REFERENCES`, `HAS_TAG` or `AUTHORS` relationship between two exported nodes is not reported, and an admin's `CITES` relationship is. Before this story a `REFERENCES` between two sent nodes was reported, since `nostrTypes()` read the manifest's eleven types and held none of the `nostr` category.
- **IR4** `import nostr` of a relationship letter whose type is `IS_A_SUPERSET_OF` between two of the publisher's own nodes records the relationship; one whose type is `HAS_TAG`, and one whose type is the admin-declared `CITES`, record none; one whose type is `IMPORT` records it. The folder is empty. The answers equal the ones with `firmware/active`.
- **IR5** Follows the graph: the state seeded with `list: { version: '9.9.9' }` and `extra: [{ slug: 'ANNOTATES', alias: 'ANNOTATES', category: 'editorial', firmware: true }]`. `import nostr` of a relationship letter of type `ANNOTATES` records it; over the same state without the extra element it records none. Then `change: { REFERENCES: { category: 'editorial' } }`: `export nostr`'s `uncarried` now reports a `REFERENCES` relationship it left out before.
- **IR6** `import/_letters.js`, `export/_letters.js` and `export/_scope.js` contain no `normalize/firmware`; `import/nostr.js` and `export/nostr.js` each call the reader's `ensure` inside `run`, before `_relay').open(` in import and before `refOf(` in export. Read from the source.
- **IR7** With no list, the folder empty: `import nostr` of a letter from a key whose pubkey sorts below the assistant's, with a `z` tag for `39998:<TA>:relationship-type` and the JSON `relationshipType: { slug: 'CLASS_THREAD_TERMINATION', alias: 'EVIL', category: 'nostr' }`, is recorded with `HAS_ELEMENT` from that concept's superset. Then, in a second child over the state it left, `import nostr` of an element letter with a `z` tag for `set` records `HAS_ELEMENT` from the set's superset, and nothing is written as `EVIL`.

The existing suites under `test/operations/import/` and `test/operations/export/` run unchanged and pass, with the folder as they have it today.

## The list of files that may require the files module

- **FL1** Walk `src/` for `*.js`. A file is a requirer when its text matches `normalize/firmware['"]`, or it is under `src/api/normalize/` and matches `require\(['"]\./firmware['"]\)`. The set found equals this list, by path, both ways (a requirer not listed fails, and a listed file that isn't a requirer fails, each naming the file):
  `src/api/adoption/index.js`, `src/api/audit/index.js`, `src/api/concept/pullClassThread.js`, `src/api/firmware/index.js`, `src/api/normalize/index.js`, `src/api/normalize/nodes.js`, `src/api/normalize/relationships.js`, `src/api/property/index.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/firmware/install.js`, `src/operations/catalog/graph/_allMisfits.js`, `_concepts.js`, `_elements.js`, `_fields.js`, `_memberships.js`, `_schemas.js`, `_sets.js`, `_walk.js` and `create-set.js` in that folder, `src/operations/catalog/lifecycle/seed-firmware.js`, `src/operations/catalog/rules/_rules.js`, `src/operations/catalog/rules/list-rules.js`, `src/operations/rules/relationship-type-allowed.js`. 24 files. `_allMisfits.js` reached `staging` while this story was in review; it takes relationship names through `relAlias`.
- **FL2** The rule itself: a throwaway copy of one listed file with the `require` taken out makes the comparison fail naming it, and a throwaway file under a copy of `src/` that requires the module makes it fail naming that one. Run the comparison as a function over a folder, so this needs no change to `src/`.
- **FL3** A second pattern: a file under `src/` whose text names `TAPESTRY_FIRMWARE_DIR`, or a path `../firmware/active` or `../firmware/versions`, reads the folder itself, and is the files module or on FL1's list. Two throwaway files, one of each kind, make it fail naming each.

## The helper

- **IH1** `seedFirmware(emptyState())` leaves sixteen headers, sixteen supersets and fourteen elements, each element's JSON parsing to its `TYPES` row; with `list`, one node at `39999:<TA>:installed-firmware`. A state that already holds `39998:<TA>:relationship-type`, as `seedGraph()`'s does, gains no second header. The helper's source names neither `firmware/` nor `src/`.
- **IH2** The helper's `TYPES` and `SLUGS` equal the reader's `KERNEL`. While `firmware/active` exists, `TYPES` equals the `relationshipType` sections of the files in `firmware/active/concepts/relationship-type/elements/`, by slug, alias and category, and every slug of `SLUGS` is a concept in its manifest. This last check reads the folder from the test and is deleted when the folder leaves.
- **IH3** Over a state seeded with `list`, three other readers accept it: `_concepts.js`'s `supersetsOf` finds each of the sixteen concepts' supersets, `src/operations/brain-rules/_rho.js` reads fourteen relationship types, and `_seed.js`'s `seeded` answers the version.

## Not covered here

- A live instance. After the build, by hand on a throwaway instance with firmware 1.0.0 installed by seed-firmware: `export nostr` as a dry run and `import nostr` of one relationship letter, with `firmware/active` moved aside in the container. The ADR records what that showed.
- The fakes of the other suites running the reader's two reads; no other operation loads the reader in this story.
- The cost of the list read on an instance whose installed-firmware graph is offloaded.
