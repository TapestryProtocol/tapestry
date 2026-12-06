# ADR 0009: The graph names the tapestries it holds under another author's concept

**Status:** Proposed
**Date:** 2026-12-05
**Story:** `engineering-team/stories/tapestries/9-tapestries-under-another-authors-concept.md`
**Supersedes in part:** ADR `tapestries/0001`, where it makes one relay scan of the instance's own tapestry concept the directory's only read. That scan stands, and a second source is added beside it. ADR `tapestries/0007` and ADR `tapestries/0008` left what View Tapestries reads to OPEN.md #136 stage 2; this record decides one part of it and leaves the rest there.

## Context

`ui/src/pages/tapestries/Index.jsx` runs `queryRelay({ kinds: [39999], '#z': ['39998:<TA>:tapestry'] })`. The `z` tag names the concept a record is an element of, and each instance's tapestry concept is authored by its own assistant, so the scan returns the instance's own tapestries and no others. A tapestry made on another instance has `z = 39998:<that instance's assistant>:tapestry`. The tapestry's page reads a record by its address, whoever the author is, so it opens such a tapestry. The directory has no row for it.

The story raises three questions.

1. Which records count as a tapestry when the author's concept is another instance's?
2. How does the list mark such a tapestry?
3. Can they be found without reading every kind 39999 record?

### What the existing records say

- **ADR 0001** reads the directory from the relay and keeps the epic's guardrail: no new backend, reuse the existing read routes, `/api/neo4j/query` among them.
- **ADR 0007** writes the instance's own tapestry letters to the graph when they are published. It defers flipping the directory's read to the graph until a general ingest for other authors' letters exists (#136 stage 2).
- **ADR 0008** reads concepts graph-first and merges the relay in, with `Promise.allSettled` so that one failed source costs only its own rows, and with the merge in a pure `.mjs` module the Node runner can load.
- **BIBLE §30**: the graph is the definitive "me", and a signed event is a letter. **BIBLE §6** and ADR `graph-operations-first-slice/0032`: `import nostr` records another author's event as a graph node (`NostrEvent`, with `HAS_TAG` edges to its tag nodes) and stores nothing in strfry. A `z` tag creates no placeholder and no `HAS_ELEMENT` edge while the concept it names is absent from the graph.
- **Repo invariants** (`CLAUDE.md`): point of view first, filter at view time.

None of these rules the change out. ADR 0007 names the missing ingest as the reason the directory stayed on the relay, and `import nostr` now brings another author's letter into the graph.

### Measured on staging.brainstorm.world, 2026-12-05, by its public reads

| Fact | Value |
|---|---|
| Kind 39999 records in the relay | 55,765 (the scan route returns at most 20,000) |
| Kind 39999 nodes in the graph | 491 |
| Tag nodes on those | 3,354 |
| Graph indexes that help | `nostrEvent_kind` (`setup/neo4jConstraintsAndIndexes.sh`); none on tag type or value (ledger `2026-11-20-z-wiring-scans-every-tag-node`) |
| Relay scan of the own concept | 4 records, about 0.18 s |
| Relay scan `{ kinds: [39998], '#d': ['tapestry'] }` | 5 headers; the author of the imported tapestry's concept is not one of them |
| The imported tapestry in the graph | labels `NostrEvent`, `ListItem`, `TapestryNode`; `HAS_TAG` to its `d`, `name`, `z` and `json` tags; no `HAS_ELEMENT`, because its concept's header is in neither store |
| The graph read this record chooses | 1 row; 0.29 s on the first run, 0.06 s on the next |
| The page's three reads against staging, in sequence | own scan 115 ms, graph read 112 ms, record scan 90 ms |

A `json` tag's value in the graph may be an `lmdb:` pointer that only the server's `resolveValue` follows, so the public query route does not reliably return a tapestry's title and description.

## Options considered

### Option A: test the record's shape on the relay

Scan kind 39999 and keep the records whose JSON has `graph.graphType` equal to `tapestry`.

The relay has no index on JSON content, so this reads every kind 39999 record: 55,765 on staging, where one scan returns 20,000 at most. It also lists every tapestry-shaped letter any relay sync brought in, held by the instance or not.

### Option B: find the tapestry concepts on the relay, then their elements

Scan `{ kinds: [39998], '#d': ['tapestry'] }` for every tapestry concept header, then `{ kinds: [39999], '#z': [each header's handle] }`. Both scans are indexed.

It misses the live case: the header of the concept "the kernel" is under is not on staging's relay, and nothing obliges an importer to bring a concept's header along with its element. It also lists a tapestry letter on staging's relay, under another instance's concept, that the graph does not hold. An instance with relay sync on would list whatever arrived.

### Option C: the graph names them, the relay supplies their records

Keep ADR 0001's scan for the own concept. Add one read through `POST /api/neo4j/query`: the kind 39999 nodes with a `z` tag naming a `39998:<64 hex>:tapestry` other than the instance's own. Read each one's record from the relay by address (`authors` and `#d`, both indexed) for its title and description. A node with no relay record is listed from the graph's `name`.

The read starts from the kind index and touches the instance's own 39999 nodes and their tags, which is hundreds on staging against tens of thousands of relay records. It needs no new route. It lists what the instance holds, which is the question the page is asked. Its cost: two more requests on a page that made one, and rows whose page can't open when the relay has no record.

### Option D: read everything from the graph

Flip the own-concept rows to the graph as well, with one read for the whole list.

This is #136 stage 2. Row content would need a server read that follows `lmdb:` pointers, which is a new endpoint and outside the epic's guardrail, and an own tapestry on the relay with no graph node would vanish from the list until that stage's ingest exists.

## Decision

We chose **Option C**.

1. **What counts.** A tapestry is an element of a tapestry concept. The list shows the elements of the instance's own tapestry concept, as before, and the kind 39999 nodes the instance's graph holds whose `z` tag names another author's tapestry concept: a handle of the form `39998:<64 hex>:tapestry`. The concept's header need not be present. A record's JSON shape is not the test, and neither is its presence on the relay.
2. **How they are found.** One Cypher read through the existing public route, anchored on `nostrEvent_kind`, with the own concept passed as a parameter. No pubkey is written into the query text.
3. **Where a row's content comes from.** The tapestry's relay record, fetched by address. With no relay record, the graph's `name` (falling back to the d-tag) and an empty description.
4. **How the list marks them.** A "Tapestry concept" column reads "This instance's" or "Another author's", with the concept's handle as the cell's title. The count above the table says how many are under another author's concept. A row with no relay record says so in its description cell, because the tapestry's page reads the relay and can't open it.
5. **Failure.** The two reads settle independently. A failed relay scan of the own concept is the page's error, as before. A failed graph read leaves the own rows and puts a notice on the page. A failed fetch of the held records lists them from the graph with no "no record" note, since the page does not know.
6. **Order.** The own concept's rows first, in the relay's order as before; then the others by title. One row per address; a tapestry both reads return keeps its own-concept row.

## Consequences

- A tapestry brought in from another instance has a row, and the row says whose concept it is under.
- The directory now has two sources. A reader of ADR 0001 must also read this record; BIBLE §6 and §13 say what the directory reads.
- The page makes up to three requests where it made one: the two reads in parallel, then one scan per 20 held tapestries.
- The graph read walks every kind 39999 node's tags. On staging that is 491 nodes. An instance holding tens of thousands of list items in its graph would want an index on tag value or a labelled read; the ledger row `2026-11-20-z-wiring-scans-every-tag-node` already tracks the missing index.
- A held tapestry with no relay record has a row and no page until the tapestry's page reads the graph (ledger `2026-12-05-tapestry-page-reads-the-relay-only`).
- Every held tapestry is listed. Filtering by point of view happens at view time and is not built here.
- The own-concept rows and the tapestry's page stay on the relay (#136 stage 2).
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- File: `ui/src/pages/tapestries/tapestryRows.mjs` (new, no React or DOM imports). Exports `TAPESTRY_KIND`, `tapestryConceptOf(pubkey)`, `HELD_TAPESTRIES_CYPHER`, `rowFromEvent(ev)`, `heldTapestries(graphRows, taPubkey)`, `recordFilters(held, size = 20)` and `mergeTapestryRows({ ownEvents, held, heldEvents })`.
  - `HELD_TAPESTRIES_CYPHER` matches `(e:NostrEvent)-[:HAS_TAG]->(z:NostrEventTag)` with `e.kind = 39999`, `z.type = 'z'`, a loose prefix and suffix test on `z.value`, and `z.value <> $ownConcept`. It returns `uuid`, `author`, `name` and `concept`. It must stay free of the route's write keywords.
  - `heldTapestries` applies the exact handle shape, drops the own concept and any row whose uuid is not a kind 39999 address, and returns one entry per uuid.
  - `mergeTapestryRows` sets `ownConcept` and `inRelay` (`true`, `false`, or `null` when the fetch failed) on every row, and ignores a relay record at an address the graph did not name.
- File: `ui/src/pages/tapestries/Index.jsx`. `load()` runs the relay scan and `cypher(HELD_TAPESTRIES_CYPHER, { ownConcept })` under `Promise.allSettled`, then fetches the held records with `recordFilters`. It adds the "Tapestry concept" column, the note on a row with no relay record, the count and the notice for a failed graph read.
- File: `BIBLE.md`, §6 (graph-embedding convention) and §13 (route tree).
- No server file changes, no new route, no OpenAPI change.
- Test files (the Tester's lane): `test/tapestries-under-another-concept.test.js` registered in `test/registry.js`; `tests/brainstorm/tapestries-under-another-concept.spec.js`; one added mock of `/api/neo4j/query` in `tests/brainstorm/tapestries-nav-and-directory.spec.js`.

## Out of scope

- Reading the own concept's rows, or the tapestry's page, from the graph (#136 stage 2).
- A server read of a tapestry's title and description from the graph.
- Point of view or web of trust filtering of the list.
- Importing a tapestry's concept header along with the tapestry.
- Who may edit another author's tapestry.
