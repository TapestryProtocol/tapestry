# ADR 0066: `graph describe-node`, one node in one read

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/66-describe-a-node.md`
**Builds on:** ADR graph-operations-first-slice/0009 (what a ref names), 0011 (the read conventions, C5 and C6), 0022 (the concepts reaching a node; the rule `node-has-a-concept`), 0034 (`export nostr`, `sentTo`, `sentIds`), 0065 (`describe-concept`, `refOf`, reports in place of refusals)

## Context

1. **What an agent needs.** Before an agent writes to a node it needs to know what the node is: its JSON as the writes will read it, its tags, its concepts, what it is part of, what it links to, where it came from, where it was sent, and what is wrong with it. Today that is five reads, each by tapestryKey, and the agent puts the answer together itself.
2. **The readers already there.** `_memberships.js` reads a node's JSON as the writes read it (`readNode`, `keptIn`, `jsonFrom`), but `jsonFrom` throws `unreadable-json`, a write's refusal, when the JSON can't be read. `search.js` names the concepts reaching a set of nodes (`conceptsOf`, its statement S2). `_elements.js`'s `conceptsReaching` names the concepts reaching a set or a superset. `_properties.js`'s `conceptOfProperty` names the concept whose tree holds a property, and throws `tangled-tree` when two do. `list-relationships.js` counts and pages a node's relationships with two statements of its own. `changes.js`'s `readHistory` reads the change entries that name a node.
3. **Provenance on the node.** `export nostr` sets `sentTo` (`own`, then each relay) and `sentIds` (the event ids it signed, at most 20, the latest last) and records a `letter-sent` change. The import writes the event's `id`, `kind`, `created_at` and author on the node and records `event-recorded`, `placeholder-filled` or `event-updated`. The firmware install writes `cameFrom` and `installed` on each node it makes. Which relay an import read an event from is recorded nowhere.
4. **Refs.** `refOf` in `resolve.js` (ADR 0065, Decision 2) resolves a ref and then confirms the key names a node that is neither a change entry nor a tag.
5. **Story 65's review.** Two blockers were raised on `describe-concept` and fixed there: a read that threw on bad data instead of reporting it, and lists with no cap. This read is built to avoid both from the start.

## Options considered

### For JSON that can't be read

- **Call `jsonFrom` and catch its refusal.** The refusal's words are a write's ("Nothing changed."), and catching a refusal to answer is how story 65's first blocker began.
- **Split `jsonFrom` into a reader that answers what is wrong, `jsonRead`, and keep `jsonFrom` as the writes' wrapper that refuses.** The writes refuse in their words as before; this read reports. Chosen.

### For a property in two trees

- **Call `conceptOfProperty` and catch `tangled-tree`.** The same objection.
- **Give `_properties.js` a reader that answers every concept whose tree holds the property, `conceptsOfProperty`, and build `conceptOfProperty` on it.** Chosen.

### For a tag's key

- **Refuse it, as `refOf` does today.** An agent reading `tags` gets keys it can't ask about.
- **Let `refOf` take a `tags` option, and describe a tag with a `tag-node` report naming the nodes it belongs to.** Chosen.

### For the change entries

- **Index them by node now.** Every write records an entry, so the change touches every write and the entries already recorded. It is its own story.
- **Call `readHistory` as it is, limit 5, and measure it.** Chosen, with a ledger row for the index.

## Decision

### Decision 1. One answer, each part from the reader that already reads it

`src/operations/catalog/graph/describe-node.js` declares `graph describe-node`, a read for the owner and admins. Its answer is one object:

| Field | Reader |
|---|---|
| `node` | DN0 (Decision 7), `_nodes.js`'s `factsOf`, `resolve.js`'s `kindOf`, `reads.js`'s `nodeOf`; `firmware` is `_concepts.js`'s `isFirmware` or `isFirmwareNode`; `counts` is one read with `reads.js`'s `trust` fragment |
| `pov` | `resolvePov` |
| `fields`, `tags` | Decision 2 |
| `concepts` | Decision 4 |
| `partOf` | Decision 6 |
| `relationships` | Decision 5 |
| `provenance` | Decision 7 |
| `problems` | Decision 8 |

The node named is never left out, whatever the point of view (C6); `node.counts` says whether the point of view counts it.

### Decision 2. Fields and tags as the writes read them, refusing nothing

`_memberships.js`'s `readNode(read, key, { values })` reads the node and its tags; with `values` each tag also gets `values`, `[value, value1 … value4]` with the trailing nulls dropped. Its statement now also returns `value1` to `value4`; the writes read what they read before. `jsonRead(row, tags, kept, { letter })` is the body of `jsonFrom` that answers instead of throwing: the JSON as before, or `{ why, jsonTags, cached }`. `jsonFrom` calls it and throws `unreadable-json` on a `why`, word for word as before.

`fields` is `keptIn`; `json`, the JSON the writes read (for a node kept beside, the letter with this instance's sections laid over); `letter` and `ownSections`, the two apart, for a node kept beside (null and `{}` otherwise); `cached`; `offloaded`, a json tag that is an LMDB reference; and `problem`. When the JSON can't be read, `json`, `letter` and `ownSections` are null and `problem` gives `jsonRead`'s reason. When it is over `_elements.js`'s `MAX_JSON` (1,000,000 characters, the bound the element writes keep), the same three are null and `sections` lists each top-level section with its size.

An LMDB reference whose key is longer than any the store holds (lmdb-js's 1,978 bytes) is answered as a missing entry without the store being asked: `tapestry-resolve.js`'s `resolveValue` and `resolveEnvelope` check the key first, since a get of a key of 4,096 bytes or more throws. `_fields.js`'s `readJson` says the key is too long rather than quoting it. Both `readJson`s, this read's and `headersByKey`'s, go through `resolveValue`, so a header with such a reference names its concept as one whose JSON can't be read does, and its elements are described.

`tags` are the tags other than json, sorted by type, then values, then key, each `{ tapestryKey, type, values, cut }`. A type or value past 2,000 characters (`MAX_VALUE`) is cut, and `cut` says so; so is a section's key in `fields.sections`.

### Decision 3. The node is a ref, resolved by `refOf` with tags allowed

`refOf` gains `tags` (default false). With it, the confirming read refuses only change entries, so a tag's key names its tag; `export nostr` and `describe-concept` pass nothing and answer as before. This read passes its point of view, `kind: 'node'`, `tags: true`, and an `absent` that refuses `unknown-node` (404), naming `graph history` for a change entry's key.

### Decision 4. The concepts reaching a node: `conceptsOf`, moved to `_walk.js`

`search.js`'s `conceptsOf(read, keys)`, statement S2, moves to `_walk.js` beside the class-thread walk and is exported. `search` takes it from there and answers as before. This read calls it for one key; each concept is `{ tapestryKey, name }`, by name.

### Decision 5. Relationships: `list-relationships`' statements in `_relationships.js`, and DN1

`list-relationships.js`'s count and page statements move, their text unchanged, into `_relationships.js` (`patternOf`, `FILTER`, `countStatement(direction, type)`, `pageStatement(direction, type, limit)`). `list-relationships` builds them from there and answers as before. `pageStatement` checks its limit, which is new; `list-relationships` never passes one under 1.

`relationships.out` and `.in` are `pageStatement` with no type and a limit of 26, from the read's point of view, tags left out and loops kept: `graph list-relationships --direction out --limit 25`'s rows, and the same inward. `more.out` and `more.in` say a 26th was there. DN1, one statement each way, counts every relationship by type, tags and every author included, reading no node at the other end:

```
MATCH (x:TapestryNode {tapestryKey: $key})-[r]->(m) RETURN type(r) AS type, count(r) AS n ORDER BY type LIMIT 51
```

`kept` and `leftOut` aren't answered: they need a trust test at every other end, and `list-relationships` gives them. DN1 also counts relationships to a change entry or to a node with no tapestryKey, which `list-relationships` never lists, and `byType`'s description says so.

### Decision 6. What a node is part of: `conceptsReaching`, `conceptsOfProperty` and DN2

`partOf` lists `{ concept, name, as }`: `conceptHeader` for a concept header; `superset` or `set` for each concept `conceptsReaching` names; `property` for each concept `conceptsOfProperty` names, with `tangled-tree` reported when there are two or more; and, from DN2, the role a core node has in each concept whose header it is wired to, named as `graph describe-concept` names it (`_concepts.js`'s `ROLES`: `jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `coreNodesGraph`, `conceptGraph`):

```
MATCH (n:TapestryNode {tapestryKey: $key})-[r:IS_THE_JSON_SCHEMA_FOR|…]->(h)
WHERE h:ConceptHeader OR h:ListHeader
RETURN DISTINCT type(r) AS type, h.tapestryKey AS concept ORDER BY concept, type LIMIT 51
```

`conceptsOfProperty(read, key)` is `conceptOfProperty`'s read, answering the sorted concepts and refusing nothing; `conceptOfProperty` refuses on it as before.

### Decision 7. Provenance from DN0 and `readHistory`

DN0 reads the node whole and, as columns of their own, `id`, `kind`, `created_at`, `sentTo`, `sentIds`, `cameFrom` and `installed`, so each is converted by the driver as a top-level value is.

- `origin`: `person` (a `NostrUser`), `placeholder` (a `NostrEvent` with no `created_at`), `firmware`, `imported` (any other `NostrEvent`), `tag` (a `NostrEventTag`), else `made-here`. It reads labels and the address only. `imported` means the node holds an event that came in as one: the import brought it, or a node made here was adopted when an event at its address came in (`ADOPT` in `graph/_dispositions.js`). A node whose author is the instance's own can carry the label. Whose it is, and whether this instance signed and sent it, are `own`, `letter` and `sent`; the description says so.
- `letter`: `{ id, kind, created_at, address }` when the node holds an event and its id is text; null otherwise.
- `cameFrom`, `installed`: the firmware record, JSON text of an object as seed-firmware writes it (Neo4j holds no maps). Each is null when absent; when it is over 10,000 characters (`MAX_RECORD`) or isn't JSON of an object, it is null and `record-too-large` says which.
- `sent`: `{ to, toMore, ids, idsMore }` from `sentTo` and `sentIds`, the latest ids kept; null when the node holds neither. A letter no relay took leaves its id with `to` empty.
- `changes`: `readHistory(read, { node, limit: 5 })`, unchanged. Each entry is `{ id, at, by, operation, did, didMore }`, where `did` counts that entry's changes that name this node, by kind (`keysOf` decides what a change names). One `export nostr` entry holds a change for every letter of its call, so the changes themselves are left out; `graph history` gives them. `more` is true when `readHistory` gives a cursor.

### Decision 8. Every list capped; what is wrong is reported

Caps, each a property of the declaration: 20 labels, 100 tags, 50 concepts, 50 in `partOf`, 50 types each way, 25 relationships each way, 5 entries, 20 kinds in an entry's `did`, 50 relays and 20 ids in `sent`, 10 nodes in a tag's report, 100 sections; 2,000 characters in a tag's type or value and in a section's key, and 10,000 in a firmware record. Each says when it is cut: `labelsMore`, `tagsMore`, `conceptsMore`, `partOfMore`, `byTypeMore`, `more.out`, `more.in`, `changes.more`, `didMore`, `toMore`, `idsMore`, `sectionsMore`, a tag's or a section's `cut`, `record-too-large`, and the tag's report in words. The descriptions of the cut relationship and change lists name `graph list-relationships` and `graph history`.

Refused: `bad-ref`, `unknown-ref`, `ambiguous-ref`, `unknown-node`, `unknown-pov`, and the built-in refusals. Reported in `problems`, each code once:

| Code | When | What is null or empty |
|---|---|---|
| `unreadable-json` | `jsonRead` gives a reason: json tags that differ, one that doesn't parse, a missing LMDB entry, JSON that isn't an object, or sections kept beside that aren't one | `fields.json`, `.letter`, `.ownSections` |
| `json-too-large` | The JSON, or the letter for a node kept beside, is over 1,000,000 characters | the same; `fields.sections` gives the sizes |
| `no-concept` | No concept but word or graphContext reaches it, as the rule `node-has-a-concept` judges a node; a node in a concept's structure, such as a set no class thread reaches, is judged the same way (not reported for a tag, which the rule exempts) | `concepts` holds only those |
| `not-counted` | The point of view doesn't count its author | nothing |
| `person-node` | A `NostrUser`. Its name and its own JSON stay as the import made them; this instance's sections can be kept beside it | nothing |
| `placeholder-node` | A `NostrEvent` with no `created_at`. The same, until its event is imported | `provenance.letter` |
| `tag-node` | A `NostrEventTag`; names the nodes it is a tag of, or says none is | nothing |
| `tangled-tree` | A property in the trees of two or more concepts; names them | nothing: `partOf` lists each |
| `no-letter` | The instance's own, holding no event, and not a person, placeholder or tag | `provenance.letter` |
| `record-too-large` | A firmware record (`cameFrom`, `installed`) over 10,000 characters, or not JSON of an object; names which | that part of `provenance` |

### Decision 9. A read the CLI already knows

`access: 'owner-and-admins'`. It opens no write transaction, records no change entry and signs nothing. The internal command and /docs come from the declaration. The external CLI reads the catalog and needed no change; the agent-through-CLI suite checks that `clients/cli` names no `describe-node`.

`describe-concept`'s `not-a-concept` refusal for a node that is no set names `graph describe-node`.

### Decision 10. The fakes need nothing new

Every statement here runs on `graphFake.js` as it is: DN0 and the trust read on `nodeCypherFake`, DN1 and the page statement as one-hop reads from a key, DN2 with `[r:A|B]` alternation on `pathCypherFake`.

### Where the code and the design differ

The design was written before the code was read line by line. Where they differ, the code was followed:

1. **`jsonRead` and `conceptsOfProperty` are readers that answer.** The design caught `jsonFrom`'s and `conceptOfProperty`'s refusals. Their words are a write's, and catching a refusal is the pattern story 65's review blocked.
2. **`refOf` takes `tags`.** The design described a tag by its key, but `refOf` refuses a tag's key, so the option was needed.
3. **`origin` has `tag`.** A tag records no author and no letter; `made-here` would be wrong for one an import brought in.
4. **`did` counts kinds.** The design gave the names of the entry's changes that name the node. An `export nostr` entry over many letters, or an update-node entry with many fields, would repeat a name many times; each kind with its count is shorter and capped at 20.
5. **More lists are capped.** Labels, `byType` each way, `sent.to`, `sent.ids` and `did` had no cap in the design.
6. **`no-concept` sets word and graphContext aside**, as the rule `node-has-a-concept` and `graph update-node` count a node's concepts.
7. **The JSON's section sizes are in `fields.sections`**, capped at 100, rather than in the report's words.
8. **`ownSections` is null when the JSON can't be read or is too large**, rather than `{}`, so an agent can't take it for "nothing kept beside".
9. **DN0 returns the provenance properties as columns.** The driver's conversion leaves integers inside a node as Integer objects; a column comes back as a number.
10. **Tags are sorted by type and values**, not in the order the letter holds them, which the graph doesn't record.
11. **`no-concept` judges a structure node as the rule does.** The design left out a node that is part of a concept's structure; the rule names such a node when no concept reaches it, so this read reports it too (review finding 6).
12. **`partOf.as` uses `ROLES`' names**, the design's kebab-case names being a second set for the same nodes (review finding 7).
13. **Item sizes are capped** (review finding 2): a tag's type and values and a section's key at 2,000 characters, a firmware record at 10,000. The design capped the lists only.

## Consequences

- An agent reads any node in one call, by name, address or key, and is told what is wrong with it instead of being refused.
- `list-relationships` and this read run one page statement; `search` and this read one concepts statement. A change to either changes both readers.
- The writes still refuse `unreadable-json` and `tangled-tree` in their own words; the readers under them now answer instead.
- The answer is bounded by its caps; the reads under it are not all bounded. Each of these reads more than it answers, and is cut after:
  - DN0 returns the node whole, every property it holds.
  - `readNode`'s U1 reads every tag of the node with its five values, and the whole json tag or LMDB entry, before 100 tags are kept and before the JSON is measured.
  - DN1 reads every relationship record of the node, and no node at the other end.
  - The page statement reads every other end, with its labels and the trust test, to sort its first 26, as a `list-relationships` page does.
  - `conceptsOf`, `conceptsReaching` and `conceptsOfProperty` walk up from the node with no `LIMIT` and no depth bound, and are cut to 50 after.
  - `headersByKey` reads the JSON of each of up to 50 headers named, twice when the node is part of a structure (once for `concepts`, once for `partOf`).
  - `readHistory` reads every change entry when fewer than 6 name the node (ledger row `2026-12-09-history-by-node-reads-every-entry`).
  - A ref that isn't a key runs `resolve.js`'s name lookup, which tests every node's name.

  Measured gives the cost of the largest: the two pages, `readHistory` and the name lookup.
- `fields` answers each of `json`, `letter` and `ownSections` up to 1,000,000 characters, so a node kept beside can answer up to three times that. Each part keeps the bound the writes keep on one JSON.
- "Came from" is recorded in part. Which relay an import read an event from is still not, and no write here changes that.

## Measured

On a throwaway `neo4j:5.26` container (the plain image; 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt on 127.0.0.1 only), with the setup's 26 constraints and indexes and firmware v1.0.0 installed by `lifecycle seed-firmware` (460 added, 16.9 s; 3,245 nodes, 3,714 links). The `tapestry-keys` migration's effect was applied by hand, since its backup step needs the instance's own container: no node lacked a key, and `tapestry_key` and `tapestry_node_uuid` were added, with `graph_change_at` and `graph_change_by`, which the control panel makes at start. The container was removed after.

Proof item was made with `graph create-concept`, and proof hub and proof busy in it with `graph create-element`. Then, by Cypher: 60,000 `LINKS` from proof hub and 40,000 `CITES` to it, from and to nodes shaped as elements with a json tag, half of the nodes it links to by a peer no score counts; and 200,000 change entries shaped as `recordChange` writes them, none naming proof hub, the newest 20 naming proof busy, then 3 more naming proof hub. The graph: 403,396 nodes, 203,878 links, 200,008 change entries.

| Call | ms | Reads | Answer |
|---|---|---|---|
| proof hub by name, cold | 2,337 | 16 | `LINKS` out 60,000, `CITES` in 40,000; 25 each way, `more` both; 4 entries, no more; `no-letter` |
| proof hub by name, warm (twice) | 782, 690 | 16 | the same |
| proof hub by key | 360 | 13 | the same |
| proof hub by key, `pov=everyone` | 297 | 12 | the same |
| proof busy by key (twice) | 15, 13 | 13 | 5 entries, `more` |

The reads of proof hub by key, warm:

| Read | ms | Hits | Rows |
|---|---|---|---|
| The page out, `pageStatement` | 131 | 450,101 | 26 |
| The page in, `pageStatement` | 112 | 320,093 | 26 |
| The change entries, `readHistory` | 92 | 400,037 | 4 |
| DN1 out | 7 | 120,015 | 2 |
| DN1 in | 5 | 80,009 | 2 |

Every other read took 2 ms or less. Each page reads every other end, with its labels and the trust test, to sort the first 26; a `list-relationships` page of proof hub costs the same. DN1 reads each relationship record and no node at the other end, two hits a relationship. `readHistory` read all 200,008 entries, two hits each, to find proof hub's 4; for proof busy, whose entries are the newest, it took 1 ms or less. That is the ledger row's case: a node that changed little costs a read of the whole history, on every describe.

By name, two reads of `resolve.js`'s name lookup took 229 ms (1,709,729 hits) and 206 ms (1,211,163 hits): it tests every node's name, as `graph resolve` does for any ref that isn't a key.

## Amendment (2026-12-20) — `view=lean` (C7)

`graph describe-node` adds an optional `view` input (`reads.js` C7: `full` by default, or `lean`). Default answers (`view`
omitted or `view=full`) are byte-for-byte unchanged, and the declared `result.schema` preserves the full view's `fields`,
`relationships`, `concepts`, and `problems` schemas strictly unchanged.

`view=lean` returns distinct top-level keys so no key changes meaning between views:

- `tapestryKey`, `name`, `kind`, `own` (whether the node is the instance's own, as the full view's `node.own`), `counts` (honouring `pov`),
- `memberOf` (`[{ tapestryKey, name }]`, up to `MAX_CONCEPTS`, with `memberOfMore: true` when capped; skips schema `judgePairs`),
- `json` (the merged JSON as writes read it, or `null` with `jsonProblem` and optional `sections` / `sectionsMore` when unreadable or over `MAX_JSON`),
- `relationshipCounts` (counted by type and direction, with `relationshipCountsMore: true` when capped; omits `out`/`in` relationship pages, pointing callers to `graph list-relationships` and `graph walk`),
- `problemCodes` (warning codes matching the full view's `problems` codes in order, including `not-counted` under `pov`, `placeholder-node`, `person-node`, `tag-node`, `no-concept`, `tangled-tree`, `no-letter`, `unreadable-json`, `json-too-large`, and `record-too-large`).

The lean view leaves out whether the node fits each concept (`fits`, with its `problems`), and the description says so: `graph check-node` judges one node against its concepts, and `graph list-misfits` a concept's elements.
