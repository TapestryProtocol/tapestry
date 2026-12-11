# ADR 0113: The Tapestries pages read the instance's concepts from the graph

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md`
**Builds on:** ADR 0080 (the installed-firmware reader), ADR 0093 (graph operations read names from the reader), ADR 0096 (status and the Firmware Explorer read the graph; Decisions 3 and 10), ADR `tapestry-explorer-read/0003` Amendment 3 (`tapestry` joins `KERNEL.slugs`)
**Amended:** 2026-12-10, before the build (Amendment 1), and after review round 1 (Amendment 2). Both are at the end.
**Supersedes in part:** ADR `tapestries/0008`. Its Decision 1-A merges the relay's header letters into the picker, and its Decision 2-A finds an import's graph through the member concepts' core nodes. Decisions 2 and 5 here replace both. The rest of ADR `tapestries/0008` stands: the option's shape, the `concept-headers` read, and the relay as the source for what the graph lacks.

## Context

1. **The pages.** `ui/src/App.jsx` puts three routes under `/tapestry/tapestries`, each a file in `ui/src/pages/tapestries/`:

   | Route | Page | What it is |
   |---|---|---|
   | (index) | `Index.jsx` | View Tapestries, the directory |
   | `new` | `NewTapestry.jsx` | the form that makes a Tapestry |
   | `:uuid` | `TapestryDetail.jsx` | one Tapestry: its members, its composed graph, a member's core nodes |

   Two hooks make the reads this story is about. `useConceptOptions.js` loads the concept picker for the create form (through `useCreateTapestry.js`), for `AddConceptToTapestry.jsx` and for `RemoveConceptFromTapestry.jsx`. `useTapestryGraph.js` reads a Tapestry and resolves its `graph.imports`.

2. **The routes they call.**

   | Route | Server file | Called by |
   |---|---|---|
   | `GET /api/concept-graph/concept-headers` | `src/api/concept-graph/index.js`, `src/lib/conceptHeaders.js` | the picker |
   | `GET /api/concept-graph/node/:handle/core-nodes` | `src/api/concept-graph/index.js`, `src/lib/conceptCoreNodes.js` | the import lookup, and a member's detail pane |
   | `GET /api/strfry/scan` | `src/api/strfry/` | the picker (kind 39998 by the assistant), the Tapestry's own letter, an import's letter, the directory |
   | `POST /api/neo4j/query` | `src/api/neo4j/queryPost.js` | the directory (ADR `tapestries/0009`) |
   | `GET` the concept-members read | behind `ui/src/api/conceptMembers.js` | a member's Elements and Sets panes |
   | `POST /api/strfry/publish` | `src/api/strfry/` | create, add, take out |

   None of these server files requires the files module or reads the firmware's folder, and none is on the allowed list.

3. **What still reads the relay for the instance's own concepts.** The picker scans `{ kinds: [39998], authors: [<assistant>] }` and appends any header letter the graph does not hold. The import lookup asks the relay for every import that the members' core nodes did not answer.

4. **Where the import lookup misses a node the graph holds.** It reaches the graph only through a member: a node of the Tapestry's own `graph.nodes` whose address starts `39998:`. An import with no member node goes to the relay. So does an import whose concept has no concept-graph link to its header, and one whose header the graph lacks while it holds the concept graph. In each case an older letter in the relay is shown in place of the graph's node. The lookup also makes one request per member: 41 for a Tapestry of the whole firmware.

5. **Firmware without letters.** `lifecycle seed-firmware` writes its headers with the labels `ListHeader`, `ConceptHeader` and `TapestryNode`, and publishes nothing. A firmware installed from a file arrives the same way. An instance updated from an older firmware may hold that firmware's letters in its relay.

6. **The reader.** `src/lib/installedFirmware.js` answers `concepts()` (the installed firmware's headers, or the kernel table's slugs with no list), `basis()` (`'list'` or `'kernel'`) and `relName(slug)`. A route loads it with `ensure(read)` before it reads a getter (ADR 0096 Decision 3).

7. **The headers read is keyed on a label.** `CONCEPT_HEADERS_CYPHER` matches `(h:ConceptHeader)`. It returns a header whichever install wrote it, with or without a list, and with or without the `NostrEvent` label.

8. **The page reads the Tapestry itself from the relay.** `useTapestryGraph.js` reads the element by its address with `queryRelay`, and shows "Tapestry not found." when the relay has none. The epic's breakdown leaves this out of the epic. The ledger row `2026-12-05-tapestry-page-reads-the-relay-only` holds it, with the fix it expects: a server read that follows an `lmdb:` reference.

9. **The UI builds firmware concept addresses.** ADR 0080 Decision 2 lists the UI among the places that hold the slug and address assumption outside the kernel table. In these pages:
   - `tapestryRows.mjs` builds the `tapestry` concept's address in `tapestryConceptOf(pubkey)`. The directory scans the relay by it and passes it to its graph read.
   - `tapestryDraft.mjs` builds the same address for a new Tapestry's `z` tag.
   - `conceptOptions.mjs` builds the prefix `39998:<assistant>:`, the start of every firmware concept's address, to keep the instance's own headers.

   `tapestry` is in the kernel table's slugs since ADR `tapestry-explorer-read/0003` Amendment 3, so `conceptAddress('tapestry')` answers the kernel rule's address with or without a list. Decision 13 lists every other place under `ui/src` that a search finds.

10. **Stories running beside this one.** One changes the graph helpers' firmware checks under `src/operations/catalog/graph/`. Another changes the normalize routes (`src/api/normalize/index.js`, `nodes.js`, `relationships.js`), the audit route and the class-thread pull.

11. **Existing checks stand on the relay merge.** `test/graph-only-concepts-in-tapestries.test.js`, `test/add-a-concept-to-a-tapestry.test.js` and `test/create-tapestry.test.js` assert that the picker scans kind 39998. The browser specs `tapestry-create`, `tapestry-add-concept` and `tapestry-remove-concept` answer `concept-headers` with an empty list and give the picker its concepts through the relay scan.

## Options considered

### Where the picker's options come from

- **Keep the merge, graph first.** A header letter left by an older firmware is still offered after an update drops the concept. The epic asks for the graph alone. Rejected.
- **The graph's headers alone.** Chosen (Decision 2).

### Whether the picker asks the reader which concepts are firmware's

- **Mark each header `firmware` from `concepts()`, and answer `basis`.** With no list the mark would sit on the kernel table's slugs and miss the other 25 that today's install wrote. Nothing on the pages uses the mark: a firmware concept is picked, shown and taken out like any concept of the instance. Rejected.
- **Offer every header of the instance's, with no firmware mark.** Chosen (Decision 3).

### How an import finds its node in the graph

- **Keep the lookup through members, and add a second lookup for the misses.** Two paths, and still one request per member. Rejected.
- **`GET /api/concept-graph/node/:handle` per import.** Its match has no label, which ADR `tapestries/0008` timed at 2.9 s a call on a large graph, and it answers the raw tag, which may be an `lmdb:` reference. Rejected.
- **`POST /api/neo4j/query` from the page.** The same `lmdb:` problem. Rejected.
- **One new read: the JSON of the nodes at a list of addresses, resolved on the server.** Chosen (Decision 4).

### Where the pages get the `tapestry` concept's address

- **Leave the UI building it.** A second copy of the assumption that `KERNEL` is to hold alone. Rejected.
- **A field in an answer the pages already fetch.** The create form fetches `concept-headers`. The directory fetches no concept answer, so it would load every header's JSON to learn one address. `GET /api/assistant/pubkey` is fetched by every page, and a firmware concept's address does not belong in an answer about a key. Rejected.
- **A small public read that answers one named concept from the reader.** One statement on the server, and both pages ask the same thing. Chosen (Decision 12).

### How the picker keeps the instance's own headers

- **The prefix test in the UI.** It builds the start of every firmware concept's address. Rejected.
- **An `own` mark on each header, set on the server from the reader.** `concept-headers` is already fetched, so this is a field and costs no request. Chosen (Decision 3).

### A Tapestry whose own letter the relay lacks

- **Read the element from the graph in this story.** The new read makes it cheap. The epic's breakdown puts it outside the epic, the directory's words for such a row would change with it, and so would the suites of ADR `tapestries/0009`. Left for the owner (Decision 8).
- **Leave the page as it is.** Chosen for this story (Decision 8).

## Decision

### Decision 1. Which pages and reads are in this story

The Tapestries pages are the three in Context 1. This story changes three things:

- the picker's read (`useConceptOptions.js`, so the create form, add and take out);
- the import lookup (`useTapestryGraph.js`, so the Tapestry's page);
- where the directory and the create form get the `tapestry` concept's address (Decision 12).

It adds two server reads (Decisions 4 and 12) and one field (Decision 3).

It leaves alone where the directory's rows come from, the read of a Tapestry's own letter, a member's detail pane, the add and take-out builders in `tapestryDraft.mjs`, and the three publishing paths.

### Decision 2. The picker reads the graph's headers alone

`useConceptOptions.js` calls `fetchConceptHeaders()` and nothing else. It makes no relay scan.

`conceptOptions.mjs`:

- `conceptOptionsFromHeaders({ graphHeaders })` replaces `mergeConceptOptions`. It keeps the headers whose `own` is `true` (Decision 3), builds one option per handle through `optionFromHeader`, and sorts by name. It takes no key and builds no prefix. Missing or malformed input answers `[]`.
- `optionFromHeader` is unchanged.
- `optionFromEvent` and `mergeConceptOptions` are removed. Nothing else calls them.

When the read fails, the picker shows its existing error line, `Could not load concepts: <message>`. There is no second source to fall back on. The hook keeps its `catch` and `finally`, so it never stays on "Loading concepts…".

A header letter in the relay with no node in the graph is no longer offered. ADR `tapestries/0008` measured none on a live instance.

### Decision 3. The headers read marks the instance's own, and marks nothing as firmware's

`GET /api/concept-graph/concept-headers` gains one field on each header: `own`, a boolean. It is true when the header's address is a concept header's address under the instance's assistant.

The rule is the reader's. `src/lib/installedFirmware.js` gains one export, `ownsHeader(address)`: true when `address` is a string that starts with the kernel rule's address for the assistant and an empty slug, and is longer than it. It is false with no assistant key. It uses `addressOf`, beside the kernel table, as `listed` does. The handler calls `listConceptHeaders()`, then sets `own` on each entry. It loads no snapshot: `ownsHeader` reads the assistant's key and the kernel rule, never the snapshot (Amendment 2). `src/lib/conceptHeaders.js` does not change.

The answer has no `firmware` mark and no `basis`. A firmware concept reaches the picker because its header is a `ConceptHeader` node of the instance's own, as any concept of the instance does. So the picker's answer over a graph is the same with a list and without one (Decision 6).

### Decision 4. One read answers nodes' JSON by address

`GET /api/concept-graph/node-json?uuid=<address>&uuid=<address>…`, a public read, registered beside the other concept-graph reads.

- **Asks.** One to 50 distinct `uuid` values; a repeat is counted once. Each is a string of 1 to 512 characters. With none, with more than 50 distinct, or with a value outside those bounds it answers 400 `{ success: false, error }`.
- **The client's share.** `fetchNodeJson` leaves out an address over 512 characters and reports it with `console.warn`, so the import is read from the relay and the others still come from the graph. It cuts the rest into chunks of at most 50 whose query string stays within 6,144 characters, under nginx's default 8 KB request line (Amendment 2).
- **Answers.** 200 `{ success: true, count, nodes: [{ uuid, json }] }`, one entry per distinct address, in the order first asked. `json` is the node's JSON as an object. It is null when the graph has no node at the address, when the node has no `json` tag, when the tag is an `lmdb:` reference whose entry is missing, and when the value does not parse to an object.
- **Reads.** A new file, `src/lib/nodeJson.js`, exports `nodeJsonCypher(tag)` and `readNodeJson(uuids, deps)`. The statement is the reader's own list read in form, one run per address:

  `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid})-[:<tag>]->(t:NostrEventTag {type: 'json'}) RETURN t.value AS json LIMIT 1`

  `<tag>` is `relName('HAS_TAG')` from the reader. The file writes no relationship name of its own and builds no address. Each value goes through `resolveValue` and `coerceJson`, as `conceptCoreNodes.js` reads a node's JSON. `deps` injects `runCypher`, `resolveValue` and `relName` for tests.
- **Loads the reader.** The handler calls `installedFirmware.ensure(read)` first (ADR 0096 Decision 3). A failed load or a failed read answers 500 `{ success: false, error }`, as the file's other handlers do.
- **Also changes.** `src/middleware/routeAccess.js` (`PUBLIC_READ`), `src/api/openapi.yaml` (a path entry), `BIBLE.md` (the concept-graph route table), and the header comment of `src/api/concept-graph/index.js`.

The read exposes nothing new. A node's JSON is already public through two reads together: `GET /api/concept-graph/node/:handle` answers any node's tags, an `lmdb:<key>` reference included, and `GET /api/tapestry-key/:key` answers the entry.

It answers the whole JSON, of which the import lookup takes `graph`. A later reader of a Tapestry's element (Decision 8) needs `tapestry` and `graph` from the same node, and then needs no further server change.

### Decision 5. An import resolves by its own address, graph first

`useTapestryGraph.js`, after it has the Tapestry's `graph`:

1. Takes the addresses of `graph.imports` (entries with a string `uuid`).
2. Asks the new read for them through `fetchNodeJson(addresses)` in a new client file, `ui/src/api/nodeJson.js`. It sends 50 addresses a request, the requests in parallel, and answers the entries of every request in one array. An answer whose `nodes` is not an array counts as no entries.
3. Builds a map with `importGraphsFromNodeJson(entries)` in `conceptOptions.mjs`: address to `json.graph`, for each entry whose `json.graph` is an object.
4. Resolves each import from the map. Only an import the map lacks goes to the relay, through `readByUuid` as today.

`conceptOptions.mjs` also exports `addressChunks(addresses, size = 50)`, which `fetchNodeJson` uses: the distinct string addresses, in order, in arrays of at most `size`.

`importGraphsFromCoreNodes` is removed. The hook no longer calls `fetchConceptCoreNodes`. A member's detail pane in `TapestryDetail.jsx` still does.

The rule is one rule for every import, whoever its author: the graph's node when the graph holds one with a `graph` block, the relay's letter otherwise. A concept graph of another author that the graph does not hold is read from the relay, as before.

### Decision 6. What each page shows in each state of the graph

| The graph holds | The reader's `basis()` | The picker (create, add, take out) | A Tapestry's page | The `tapestry` concept (Decision 12) |
|---|---|---|---|---|
| A firmware with its installed-firmware list (seed-firmware, alone or over today's install) | `list` | Every firmware concept and every concept the owner made, named from the graph's header. A concept with no letter in the relay is offered. A concept with an older letter shows the graph's name. | Every import whose address the graph holds shows the graph's `graph` block. The relay is asked only for the rest. | Installed, at the address the list names. The directory lists the instance's Tapestries, and the create form works. |
| Today's install and no list | `kernel` | The same as the row above. The headers are in the graph, and the read does not ask for a list. | The same as the row above. | Installed, at the kernel rule's address. The same pages as the row above. |
| Only the kernel table's concepts, no list | `kernel` | Those concepts, and any concept the owner made. A header with no JSON is named by its d-tag. | The same rule. An import of a concept the graph lacks is read from the relay, or its member shows as a bare node. | Installed, at the kernel rule's address, since the table holds `tapestry`. |
| No firmware | `kernel` | The owner's own concepts if the graph holds any. With none, the add control on a Tapestry's page shows no match. The create form draws no picker, since the `tapestry` concept is not installed. | Every import goes to the relay. A member's detail pane says the concept is not in the graph, as today. | Not installed. The pages say so, and the create form draws no form. |
| Neo4j can't be read | none (the load fails) | The add control says `Could not load concepts:`. The create form draws no picker (the next column). | Every import goes to the relay, with the line of Decision 7. | The read answers 500 with the kernel rule's address. The directory lists the instance's own Tapestries from the relay and says why. The create form says it could not read the concept and draws no form. |

With or without a list, the read answers installed exactly when the graph holds a concept header at the kernel rule's address for `tapestry`, as `conceptAddress` answers it for every slug in the table.

The create form's line "No concepts found on this instance." stays for a picker read that answers no own header while the `tapestry` concept answers installed, as when the two reads straddle a change to the graph. No state in the table above shows it.

### Decision 7. A failed graph read on a Tapestry's page is said

When `fetchNodeJson` throws, the hook resolves every import from the relay, as a failed core-nodes read does today, and sets `graphFailed: true` in its state. `TapestryDetail.jsx` then shows one line above the layout:

`The graph couldn't be read, so this page shows what the relay holds.`

Without the line, a reader would take a letter for the graph's copy.

### Decision 8. A Tapestry with no letter in the relay (a proposal for the owner)

This story does not change it. The page reads the Tapestry's own element from the relay, and with no letter it shows "Tapestry not found.", as today. The epic's breakdown puts this outside the epic, and the ledger row in Context 8 holds it.

**Proposed for the owner:** a story of its own, after this one. With no letter in the relay, the page asks `node-json` for the Tapestry's address. When the graph holds the element, the page shows it read-only, with a line that says it is the graph's copy and that the relay holds no letter. The add and take-out controls stay hidden, because both republish from the letter. The directory's note on such a row ("No record in this relay, so its page can't open.") changes with it. Decision 4's read already answers what that story needs.

The owner may instead want it in this story. It would add one acceptance criterion, the directory's note, and changes to the suites of ADR `tapestries/0009`.

### Decision 9. The allowed list does not change

No file leaves the list in `test/operations/firmware-files-readers.test.js`, and none joins it. It holds 19 at this story's base and 19 after it. The Tapestries pages never read the firmware's files; they read the instance's own letters, which is the epic's second kind of reader.

This story does not edit that test, so it does not collide with the stories that shorten the list. Its own suite pins that the server files of these reads neither require the files module nor read the firmware's folder, and that none is on the list: `src/api/concept-graph/index.js`, `src/lib/conceptHeaders.js`, `src/lib/conceptCoreNodes.js`, `src/lib/nodeJson.js` and `src/lib/installedFirmware.js`.

### Decision 10. No Tapestries read lives in another running story's file

None of the files in Context 2 is under `src/operations/catalog/graph/`, and none is a normalize route, the audit route or the class-thread pull. Nothing in this story waits on those stories.

One neighbour is named so that nobody trips on it: `POST /api/strfry/publish` writes an own Tapestry to the graph through `src/api/strfry/tapestryBrainWrite.js`, which requires `src/api/normalize/helpers.js`. That is the write path. This story touches neither file.

### Decision 11. The browser check

One Playwright spec, `tests/brainstorm/tapestries-pages-read-graph.spec.js`, in the form of `firmware-explorer-reads-graph.spec.js`: every `/api` route is answered by the spec, a catch-all registered first answers 599 and is counted, and a prerequisite test checks that the served build holds Decision 7's line.

The mocked `tapestry` concept sits at an address the kernel rule would never build, so a page that builds the address itself fails the check. The graph's answers come from a fixture, `tests/brainstorm/fixtures/tapestries-seeded.json`. A Node suite runs the real handlers of `src/api/concept-graph/index.js` in a child, over a graph that seed-firmware filled alone, with an empty firmware folder, and compares their answers with the file. `UPDATE_FIXTURES=1` writes it. So the pages are checked against what the routes answer for a firmware that has no letters.

### Decision 12. The pages ask the server for the `tapestry` concept's address

The UI no longer builds a firmware concept's address. It asks a small public read, which answers from the reader. A read was chosen over a field because the directory fetches no concept answer to put a field in (Options considered).

**The reader.** No change for this read. `KERNEL.slugs` holds `tapestry` (ADR `tapestry-explorer-read/0003` Amendment 3), so the existing `conceptAddress(slug)` answers it: the kernel rule's address for a slug in the table, null with no assistant key. This story's one addition to the reader is Decision 3's `ownsHeader`. Another story of this epic may add exports to the same file at the same time, and the two merge by hand.

**The read.** `GET /api/concept-graph/firmware-concept/:slug`, a public read in `src/api/concept-graph/index.js`:

1. A slug not in `KERNEL.slugs` answers 404 `{ success: false, error }`.
2. `await installedFirmware.ensure(read)`, then `address = conceptAddress(slug)`.
3. With an address, one statement asks whether the graph holds a concept header there: `MATCH (h:NostrEvent|TapestryNode {uuid: $uuid}) WHERE h:ConceptHeader RETURN h.uuid AS uuid LIMIT 1`.
4. Found: 200 `{ success: true, slug, installed: true, address, basis }`.
5. No address, or no header there: 200 `{ success: true, slug, installed: false, address: null, basis }`. The address is withheld so that a page cannot use a concept the graph lacks.
6. A failed load or read: 500 `{ success: false, slug, error, address }`. `address` is `conceptAddress(slug)`, which for a slug of the kernel table needs no read, or null with no assistant key (Amendment 2). With no assistant key nothing is read, so the answer is step 5's.

It also goes in `src/middleware/routeAccess.js`, `src/api/openapi.yaml` and `BIBLE.md`, as Decision 4's read does.

**The pages.**

- `ui/src/api/firmwareConcept.js` (new) exports `fetchFirmwareConcept(slug)`.
- `ui/src/pages/tapestries/useTapestryConcept.js` (new) calls it with `'tapestry'` and answers `{ loading, error, installed, address, relayAddress }`. `relayAddress` is the address a failed answer gave, and null otherwise; the client puts it on its error as `err.address`.
- `tapestryRows.mjs`: `tapestryConceptOf` is removed. `heldTapestries(graphRows, ownConcept)` takes the address in place of a key. With `ownConcept` null it drops nothing as the instance's own.
- `Index.jsx` waits for the hook. Installed: it scans the relay with `'#z': [address]` and passes `ownConcept: address` to its graph read, as today. Not installed: it makes no own-concept scan, passes `ownConcept: ''` to the graph read so that held Tapestries are still listed, and shows above the table: `The tapestry concept is not installed on this instance, so it has no Tapestries of its own.`
- `tapestryDraft.mjs`: `buildTapestryDraft` takes `tapestryConcept`, the address, and writes it as the `z` tag. With none it throws `A tapestry needs the instance's tapestry concept.` It no longer builds the address from `taPubkey`.
- `useCreateTapestry.js` reads the hook and passes the address. `NewTapestry.jsx`, when the concept is not installed, shows `The tapestry concept is not installed on this instance, so a Tapestry can't be made here.` and draws no form.
- When the read fails with an address (Neo4j down), `Index.jsx` scans the relay with `'#z': [relayAddress]`, makes no graph read, lists what the relay holds, and shows above the table: `The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept.` This keeps what the page did before this story when the graph was down (Amendment 2).
- When the read fails with no address (no assistant key, or an answer that isn't the server's), `Index.jsx` shows `Could not read the tapestry concept: <message>` and lists nothing. The create form shows that line on any failed read and draws no form.

### Decision 13. Every place under `ui/src` that builds a firmware concept's address

Found with `grep -rnE '3999[89]:' ui/src`, comments set aside.

**Moved in this story**

| File | What it built | Now |
|---|---|---|
| `pages/tapestries/tapestryRows.mjs` (`tapestryConceptOf`) | `39998:<pubkey>:tapestry` | the read of Decision 12 |
| `pages/tapestries/tapestryDraft.mjs` (the `z` tag) | `39998:<assistant>:tapestry` | the read of Decision 12 |
| `pages/tapestries/conceptOptions.mjs` (`ownPrefix`) | `39998:<assistant>:` | the `own` mark of Decision 3 |
| `pages/tapestries/conceptOptions.mjs` (`optionFromEvent`) | a header's address from a letter | removed with the relay source |

**Left, in the Tapestries pages**

| File | What it does | Why it stays |
|---|---|---|
| `tapestryRows.mjs` (`TAPESTRY_CONCEPT`, `HELD_TAPESTRIES_CYPHER`) | matches another author's `39998:<key>:tapestry` | It recognises an address another instance wrote. The reader answers for this instance's assistant only. A rule for other authors' firmware is a decision the reader does not hold yet. |
| `tapestryDraft.mjs` (imports) | `39999:<assistant>:<slug>-concept-graph` | A core node's d-tag, which ADR 0080 Decision 2 lists as its own leak. It is a concept graph's address, for any concept, firmware's or the owner's. |
| `tapestryDraft.mjs`, `tapestryGraphModel.js` | `startsWith('39998:')` | They read the kind of an address they were given. They build none. |
| `tapestryDraft.mjs` | `39999:<author>:<d-tag>` | The Tapestry's own address, from its author and d-tag. |

**Left, in other pages.** Each builds `39998:<assistant>:<slug>` for a slug of firmware 1.0.0, and is outside the Tapestries pages:

- `utils/publishProfileTag.js`: `nostr-user-tag`, with a fixed key and with the instance's assistant.
- `utils/publishTagPin.js`: `tag-pinning`, the same two ways.
- `hooks/useProfileTags.js`: `tag`, the same two ways.

Moving one takes its slug in `KERNEL.slugs` and a call to Decision 12's read. They are for the owner to schedule.

**Not firmware concept addresses.** These build or parse an address of another kind:

- `pages/shared-concepts/Index.jsx` and `SelfDeclaredSharedConcepts.jsx` (`shared-concept`), `pages/brain/GoalSets.jsx` (`goal-set`), `pages/brain/Rationale.jsx`: concepts and nodes that firmware 1.0.0 does not have.
- `pages/lists/`, `pages/dictionary/`, `utils/listHeaderDisposition.js`, `utils/treasureMap.js`: the address of a list or concept from its own event's author and d-tag.
- `pages/dictionary/github.js` and `v4v.js`: fixed addresses of other authors' lists.
- `pages/reading/readVerbs.js` and `writeVerbs.js`: kind tests on addresses, a header derived from a core node's d-tag, and an element's address.
- `pages/events/`, `pages/grapevine/`, `pages/shared-concepts/New.jsx`: kind tests and display text.

## Consequences

- The owner picks, adds, sees and takes out a firmware concept that has no letter, and the page shows it with its own graph. An instance updated from an older firmware shows the graph's copy of a concept, and no longer offers a concept that only an old letter names.
- The picker has one source. A failed graph read is an error on the picker, where before the relay's concepts were offered.
- An own header letter that the graph has no node for is no longer offered. Importing the letter puts it in the graph.
- The Tapestry's page makes one request for up to 50 imports, where it made one per member. It no longer fetches a member's core nodes at load, which removes the double fetch ADR `tapestries/0008` recorded as debt.
- An import with no member node, and one whose concept lacks its concept-graph link, now resolve from the graph.
- For the take-out control, a member whose concept only a relay letter names is no longer among the picker's options, so the builder's match by option has nothing for it. Its other two matches are unchanged.
- Existing suites are re-aimed (Context 11). The test plan lists each.
- No file under `ui/src/pages/tapestries/` builds a firmware concept's address. The directory and the create form make one more request each.
- An instance with no `tapestry` concept says so on both pages. Before, the create form published a Tapestry tagged to a concept the graph did not hold.
- `concept-headers` loads no snapshot (Amendment 2). `node-json` and `firmware-concept` load it.
- With Neo4j down, View Tapestries still lists the instance's own Tapestries from the relay, as it did before this story, and says the graph couldn't be read. As before, the Tapestries held under another author's concept are not listed then; the line names only the relay's.
- The suites of ADR `tapestries/0009` and of the create form are re-aimed for the new arguments and the new read.
- `CONCEPT_HEADERS_CYPHER` and `CORE_NODES_CYPHER` still write relationship names out. They are among the statements ADR 0080 Decision 2 lists as staying.
- **Firmware reinstall required?** No. Nothing in the graph changes.

## Out of scope

- A Tapestry whose own letter the relay lacks (Decision 8).
- Where the directory's rows come from: the relay for the instance's own, the graph for those held under another author's concept.
- The add and take-out builders, the publishing paths and the graph write behind `POST /api/strfry/publish`.
- The addresses Decision 13 lists as left.
- Marking firmware concepts in the picker.
- `test/operations/firmware-files-readers.test.js`.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`. This story edits none of them.

## Amendment 1 (2026-12-10, before the build)

Staging added `tapestry` to `KERNEL.slugs` (ADR `tapestry-explorer-read/0003` Amendment 3), so the table holds seventeen slugs. Decision 12 as first written added a second list, `KERNEL.alsoNamed`, and a reader export, `namedConceptAddress`, to reach the same slug. Both are dropped: the read resolves `tapestry` through the existing `conceptAddress`, and this story makes no other edit to `KERNEL`. What follows from it:

- Over a graph holding only the kernel table's concepts, the `tapestry` concept is installed (Decision 6).
- With a list, a `tapestry` header the list does not name still reads as installed, as every slug in the table does.
- No check counts `KERNEL.slugs` as a fixed number. Where a count is needed, it is `KERNEL.slugs.length` or the helper's `SLUGS.length`.

## Amendment 2 (2026-12-10, after review round 1)

The review (`engineering-team/reviews/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md`) passed the story with fixes. What changed:

- **Neo4j down (finding 1).** As built, the directory waited for the `tapestry` concept's read, which answers 500 when Neo4j is down, and then listed nothing. Before this story it listed the instance's own Tapestries from the relay. Review round 1 asked for that behaviour back. The read's 500 now gives the kernel rule's address, which `conceptAddress` answers for a slug of the kernel table with no read, and the directory lists the own Tapestries the relay holds there, with a line saying the graph couldn't be read. With the graph up, nothing changes: the picker reads the graph alone. Decision 12 and the Consequences say this.
- **What an empty graph shows (finding 2).** Over an empty graph the `tapestry` concept is not installed, so the create form draws no form and never shows "No concepts found on this instance." Decision 6's "No firmware" row and AC7 now say what the form shows, and the table gains a row for Neo4j down. The browser check takes the down answers from the handlers, through the fixture's `down` section, as it takes the others.
- **The loads (finding 4).** `concept-headers` no longer calls `ensure`: `ownsHeader` reads the assistant's key and the kernel rule, never the snapshot, so the load bought nothing and cost up to two reads every five seconds on a public route. Decision 3 drops the sentence that asked for it. `node-json` keeps its load, and a test now pins it with a firmware that renames `HAS_TAG`.
- **Long addresses (finding 5).** An address over 512 characters is left out of the request on the client and read from the relay, so one bad import in a Tapestry's letter doesn't send the whole page to the relay. The batch is cut by the length of its query as well as by count, at 6,144 characters. Chunking was chosen over a POST body because it changes only the client. The route stays a GET, so it stays a public read with no new mutation to gate in `routeAccess.js`, no new OpenAPI shape and no new server test. A Tapestry of the whole firmware sends 4.4 KB today, so a batch takes a second request only when its addresses average more than about 120 encoded characters.
- **Limits stated once (finding 7).** The 50 counts distinct addresses, as the code and the OpenAPI document already said, and Decision 4 now says so too.

