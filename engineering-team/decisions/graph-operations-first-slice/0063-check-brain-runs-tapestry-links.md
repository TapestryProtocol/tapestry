# ADR 0063: `rules check-brain` runs the kept entry `tapestry-link-names-a-node`

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/63-check-brain-runs-tapestry-links.md`
**Builds on:** ADR graph-rules/0002 (the two link forms, the rule, the parser), ADR graph-operations-first-slice/0057 (the folder, the command), 0058 (the cursor's version), 0059 (R1's items from the key's index, `key-shared`, the walk's `countLeftOut`), 0060 (the kept entries' scopes, a node's JSON as the writes keep it, `unreadable-json`)

## Context

1. **The rule.** `docs/GRAPH_RULES.md` section 9: every `tapestry:` link in the markdown of the instance's own nodes names a node in this graph other than a change entry or a tag, whatever the point of view. It is a graph rule about the instance's own nodes (design D4); links in other people's letters are left alone; a `nostr:` link isn't judged; a value held as an `lmdb:` pointer is read from the text it resolves to (ADR graph-rules/0002 Decision 6); markdown is read with a CommonMark parser (its Implementation notes). It only reports: `graph delete-node` leaves links dead, and a renderer shows one as its text (Decision 4).
2. **The parser.** `src/lib/markdownLinks.js`'s `findLinks` (micromark 4) gives each inline link, image, autolink, definition and reference with its destination as written; a reference carries its definition's. Nothing in a code span or code block is a link. Export nostr's `rewriteLinks` treats a link as `tapestry:` when its destination starts with that text, in lower case, and turns it into an naddr only when the rest is a key in the graph's form (`_letters.js`'s `REF`, the same as `_enumerations.js`'s): anything else is dropped as "it isn't tapestry: and a tapestryKey".
3. **Where markdown is.** No schema marks a markdown field (ADR graph-rules/0002 leaves `contentMediaType` to the rendering story), and the graph operations write text in many places: an element's fields in its section (`graph update-node --fields` and `--description`, `graph create-element`), a concept's description (`graph update-concept` and `create-concept` write it into the header's JSON, `conceptHeader.description`, and into a `description` tag, the same text), a set's description (`graph create-set`, its JSON and a `description` tag), a property's description (`graph add-property` and `update-property`, its JSON and a `description` tag, and the schema made from it). Export nostr rewrites every string of a letter.
4. **Whose text.** `_nodes.js`'s `factsOf` says whose a node is: the instance's own when it is no person node, no placeholder, and its author is none or one of the instance's keys. `_memberships.js`'s `keptIn` says where a write keeps a node's sections: in the json tag of the instance's own non-firmware node, and beside every other node, in `tapestryOwnSections`, which `graph add-to-concept` writes and `graph update-node --fields` changes. Every reader of a node's JSON lays those sections over it (`_fields.js`'s `overlaySections`).
5. **What changes each node's text.** `graph update-node` refuses a node another operation changes (`_elements.js`'s `changedElsewhere`, by the node's concepts and then its labels: a concept header or a core node, `graph update-concept`; a JSON schema, `graph set-schema`; a property, `graph update-property`; a set, not yet; a graph rule, the rulebook), a node no concept but word reaches (`not-an-element`), and, for a node kept beside, a section its letter or firmware's file holds; it changes the instance's own element's section in its json tag, and the section kept beside any other node. `graph update-concept` changes the description of a concept whose header's author is the instance's assistant and that isn't firmware's (`not-own-concept`, `firmware-concept`).
6. **Few own nodes.** On an instance that imports letters, most nodes are other authors' letters, person nodes and tags. A read that lists only the instance's own nodes from the key's index, with the test in its `WHERE`, passes about `nodes × limit / own` entries for a page, and the whole index when the own nodes are few: the case ADR 0060's review found for its `LISTED` read. No index holds a node's author.

## Options considered

### For the items

- **A. Every keyed node, by key** (chosen). Each read passes about a page of the index whatever the graph holds; other authors' nodes with nothing beside them are judged with nothing read. `judged` counts every node.
- **B. Only the nodes that hold something to read**, filtered in the scan. `judged` counts what was read, but a page passes the whole index when own nodes are few (Context 6), and a read can't stop short of its page without ending the rule in the walk.
- **C. B with a choice of reads**, as ADR 0060's `SIZES`. There is no second way to reach the own nodes: no index on the author, and they aren't under one concept.

### For the fields

- **Every string of the JSON** (chosen), as export nostr reads a letter. A link in any field is found, and the rule needs no list of fields that would go stale.
- **The fields named markdown**: none is, today (Context 3).

### For the findings

- **One a node** (chosen): its message lists each field and its dead keys. The id hangs on the node and the code, so it holds while any dead link stays; a page holds one entry for a node with fifty dead links.
- **One a dead link**: an id for each key and field, and a page filled by one node's links.

## Decision

Option A, every string, one finding a node, in `src/operations/brain-rules/tapestry-link-names-a-node.js`, which requires nothing of `src/operations/rules/` or `catalog/rules/`.

### Decision 1. Items and scopes

Over the graph: each `TapestryNode` whose key is text other than `''` and `'{}'`, tags and change entries aside, as R1 reads a key (ADR 0059 Decision 2), from the key's index past `after`, ordered by key and cut by `LIMIT`, `DISTINCT`, so a key two nodes share is one item. Over a concept: its header and the nodes its class thread reaches by `HAS_ELEMENT`, `IS_A_SUPERSET_OF` at most 12 sets down (R1's depth), each once, read down from the header. Over a node: that node, with no read. `canRun` answers null for the three.

### Decision 2. The instance's own markdown in a node

For a node of the instance's own by `factsOf` (firmware's own included, since the assistant is their author): its JSON, read as story 60 reads one (its json tag, an `lmdb:` reference resolved, two that differ not guessed between, an object), with the sections kept beside it laid over. For any other node, another author's letter, a person node or a placeholder: the sections kept beside it alone, which this instance wrote; its letter is left alone. Such a node isn't counted in `notJudged`: the rulebook leaves it out of the rule, and counting it would keep `complete` false on every instance that imports a letter. The judging read gives each node's labels, author, `created_at` and sections kept beside it; `factsOf` decides on that row, the same test the writes make, and a second read fetches the json tags of the nodes it calls the instance's own, so another author's letter is never read.

Each string value of that JSON, at any depth, is read as markdown. A string whose whole value is `lmdb:` and a key in the store's form (the store is keyed by `tapestryKey`, so 8-4-4-4-12 hexadecimal in lower case) is read from what the store holds for it (`tapestry-resolve.js`), and each string of that, once: a stored value that is itself `lmdb:` is text. Any other string that starts with `lmdb:`, such as a description that begins "lmdb: pointers hold…", is text, so prose can't make a node `unreadable-json`. A whole json tag keeps `readJson`'s own test, as story 60 reads one. A field is named by its path, `dog.description` or `dog.links.0`; a field whose first key is a section kept beside the node is marked so. Only a string that holds `tapestry:` is parsed. A concept's description is read from `conceptHeader.description` in its header's JSON; the `description` tag a header, a set or a property carries beside the same text isn't read, so one link isn't reported twice. A tag that differs from its JSON is missed.

### Decision 3. Links and dead keys

A link is each entry `findLinks` gives whose destination, as written, starts with `tapestry:`, as export nostr's rewrite reads one: `TAPESTRY:` and a destination written with an entity or an escape aren't judged. A reference repeats its definition's destination, so each key is named once a field. The rest of the destination is the key. A key that isn't in the graph's form (`REF`, 8-4-4-4-12 hexadecimal in lower case) names no node, with no read: a key in upper case, a name, an address, `tapestry:` alone, a key with a fragment. A space ends a destination in CommonMark, so `[x](tapestry:Proof Note)` is plain text and not judged; a name with a space is a link only in angle brackets, `[x](<tapestry:Proof Note>)`. `<tapestry:Proof Note>` alone isn't an autolink either, since an autolink holds no space. A key in that form is looked up in one read a chunk of 1,000, `UNWIND` on `TapestryNode {tapestryKey}`, change entries and tags aside; with no row it is dead. Neither the node's author nor the owner's point of view counts. A key two nodes share names a node: which one is R0's question.

### Decision 4. The finding

`dead-link`, about `{ kind: node, key }`, `node` the node as the read conventions answer it, `key` null, `fix` null. Its message: `The node "<name>" (<address>), labels <labels>, has <n> tapestry: links that name no node of this graph: <field> links to tapestry:<key> and tapestry:<key>; <field> (this instance's section kept beside it) links to tapestry:<key>, which isn't a tapestryKey. …` At most 20 links are named, and the rest counted (`and 3 more`), so one node's text can't fill a page.

### Decision 5. The way on

`choice.why`: `rules check-brain` only reports, and which node a link means, or whether it stays a link, is the owner's to say. `choice.wayOn` is one sentence for the links in the node's JSON and one for those in a section kept beside it, each chosen by the first that fits, then a last sentence: point each link at a node that exists (`graph resolve` gives a node's key from its name), or make it plain text. For the node, the two reads `graph update-node` makes of a node's concepts (`_fields.js`'s `conceptsOfNodes`, then `_concepts.js`'s `headersByKey`), for the nodes with a finding only, then `changedElsewhere`, so the way on and `graph update-node`'s refusal are one reading:

- links in its JSON, one of firmware's graph rules: `graph update-node` refuses it (`made-elsewhere`), and any run of `lifecycle seed-firmware` puts it back as the rulebook says (`put-back`); a link the rulebook holds waits for the rulebook to change;
- links in its JSON, one of firmware's other nodes: `graph update-node` refuses it, `made-elsewhere` for a concept header, a superset, a JSON schema, a property or a set (it asks `changedElsewhere` first, `update-node.js:229`), `firmware-node` for an element; if it was edited since it was installed, `lifecycle seed-firmware` with `--take` naming it writes it again as its file says, where a plain run keeps an edited node as it is (`kept`); a link firmware's file holds waits for a firmware release. This comes before the next case, since firmware's headers are concept headers that `graph update-concept --description` refuses too (`firmware-concept`);
- a node another operation changes: a concept header (`graph update-concept --description` changes `conceptHeader.description`, for a concept whose header's author is the assistant; `graph update-node` refuses it, `made-elsewhere`); a concept's other core nodes (`graph update-concept` changes only the names they take from it); a JSON schema (`graph update-property --description` changes a property's description in it, `graph set-schema` the schema whole); a property (`graph update-property --description`); a set or superset (no graph operation changes a set's text yet); a graph rule (the rulebook). This sentence covers a section kept beside such a node too, since `graph update-node` refuses the node before it reads a section;
- links in its JSON, a node of the instance's own that no concept but word reaches: `graph update-node` refuses it (`not-an-element`), and `graph add-to-concept` makes it an element first;
- links in its JSON, the instance's own element: `graph update-node --fields` changes a field of the section of one of its concepts, with `--concept` when it has more than one; its word block changes only with its name;
- links in a section kept beside a node that a concept other than word reaches: `graph update-node --fields`, with `--concept` the section's concept, changes that section while that concept's class thread reaches the node (`not-its-concept` otherwise, and `graph add-to-concept` puts the node in it again);
- links in a section kept beside a node no concept but word reaches, such as one `graph unlink-set` cut off: `graph update-node` refuses it (`not-an-element`) before it reads a section, and `graph add-to-concept` makes it an element of that concept again first.

### Decision 6. Counts

`key-shared`, from the judging read: two rows for a key. `unreadable-json`: a node of the instance's own whose json tags differ, whose json tag doesn't parse, isn't an object, or is an `lmdb:` reference the store has no entry for or that throws; sections kept beside any node that aren't JSON of an object; a string of the JSON, `lmdb:<key>`, the store has no entry for or throws on. Such a node gets no finding, as in story 60. `countLeftOut`, over the graph only, `no-key`: each node, tags and change entries aside, that the scan can't list (no `TapestryNode`, or a key that isn't text other than `''` and `'{}'`) and that holds something the rule would read: the instance's own by the same test with a json tag, or any node with sections kept beside it. One read, once a check. A node with no json tag and nothing beside it holds no markdown: it is judged, and isn't `no-json`.

### Decision 7. Cost

Each page: the scan (about a page of the index, tags and change entries passed over); the judging read (the page's nodes); the json tags of the instance's own among them; the lookups, 1,000 keys a read; and, when a finding is made, `graph update-node`'s two reads of those nodes' concepts. No read but the last takes more than a page's worth of the graph. That one walks up each node's class threads path by path, as `graph update-node` does, at any depth: on a ladder of sets two wide and twelve deep it would read 4,096 paths for each node with a finding (ledger `2026-12-09-r3-r5-reads-walk-every-path`). It runs for the nodes with a finding alone. The `no-key` count reads every node once a check, as R1's does.

### Decision 8. The cursor

`CURSOR_VERSION` goes to `brain-rules-7`.

### Decision 9. The rulebook's entry

`docs/GRAPH_RULES.md`'s entry for this rule says nothing enforces it yet and that `rules check` will, and its status is proposed. Nothing in `src/operations/rules/` holds it, and `src/firmware/graph-rules.js` reads that line beside the rule files. The file is left as it is; its lines for this rule change when the old rulebook is taken out and `rules check-brain` takes its place.

## Consequences

- `rules check-brain` runs thirteen rules: R0 to R9 and the three kept entries. R10 and R11 answer `not-built`.
- `judged` counts every keyed node for this rule, other authors' letters among them. Over a large graph the rule takes about one call for each 20,000 nodes (Measured).
- Every string is read as markdown, so a `[x](tapestry:…)` in a name or a slug is judged too; a marker for markdown fields, when it comes, can narrow it.
- A link in a `description` tag that differs from the JSON's description is missed (Decision 2).
- A destination written with an entity or an escape, or `TAPESTRY:`, isn't judged, as export nostr doesn't rewrite one.
- The way on reads a node's concepts as `graph update-node` does, path by path; it is read only for the nodes with a finding, and costs what that refusal's read costs.
- Over a concept the items go 12 sets down, as R1 reads a class thread; the way on, as `graph update-node`, reads at any depth.
- Over a concept, the walk reads the concept's items whole, once a call (ADR 0053): for a concept of 200,000 elements, 1.2 million database hits and half a second a call (Measured).
- The `no-key` count reads every node once a check.
- The rulebook's "Enforced by" line for the rule stays out of date until the old rulebook is taken out (Decision 9).

## Measured

On a throwaway `neo4j:5.26` container (2 GB, heap 768 MB, page cache 384 MB, auth off, bolt on 127.0.0.1 only), with the setup's constraints and indexes, firmware v1.0.0 installed by `lifecycle seed-firmware` (460 added, 21.8 s), then `lifecycle migrate tapestry-keys` (the uniqueness rule and the uuid index added). Each read the rule made was logged with its parameters and the largest of each kind profiled once. Before the migration the key's index isn't there, and the judging read took 3,035,967 database hits for 467 keys: the rule, like every reader by key, needs it.

**A fresh install** (3,245 nodes, 3,714 links). The rule alone: one call, 467 judged, nothing found, nothing in `notJudged`, 0.48 s. Firmware's text holds no dead link. All thirteen rules: one call, 1,769 judged, 9 findings (R5's, ADR 0061's nine supersets), R10 and R11 `not-built`, 1.4 s.

| Read (fresh) | Hits | ms |
|---|---|---|
| The scan, 467 keys | 6,959 | 22 |
| The nodes, 467 keys | 5,604 | 26 |
| Their json tags, 467 keys, 417 the instance's own | 10,602 | 45 |
| `no-key`, every node once | 7,427 | 11 |

**A large graph** (503,520 nodes, 403,898 links): the fresh install, a concept made by `graph create-concept` with a set made by `graph create-set`, and, made by Cypher, 100,000 of the instance's own elements, each with a json tag whose description holds two live links (one inline, one a reference), a link inside a code span, a dead link in each hundredth and `[a name](tapestry:Proof Note)` in each five hundredth; 100,000 elements of another author's letters, each with a dead link in its letter, half with this instance's section kept beside them holding a live link, and a dead one in each hundredth of those; 100,000 person nodes; 100 of the instance's own nodes with a json tag and no key.

The rule alone, to its end: 16 calls, 300,476 judged, 2,000 findings (the 1,000 own elements and the 1,000 sections kept beside, each named; the 100,000 dead links in other authors' letters and the links in code left alone), `no-key` 100, 21.8 s. The 200 nodes with `[a name](tapestry:Proof Note)` tested nothing: a space ends a destination, so that text holds no link, which the 2,000 findings agree with (each of those nodes is a hundredth too); each call stopped at 20,000 items in 1.2 to 1.5 s, the first 2.8 s with the `no-key` count and a cold cache.

| Read (large) | Reads | Largest: keys, hits, ms |
|---|---|---|
| The scan | 601 | 500 keys, 2,126 hits, 20 ms |
| The nodes | 601 | 500 keys, 5,500 hits, 19 ms |
| Their json tags | 601 | 202 keys, 2,222 hits, 11 ms |
| The lookups | 601 | 487 keys, 1,936 hits, 15 ms |
| The concepts, `graph update-node`'s read, for the nodes with a finding | 574 | 9 keys, 171 hits, 17 ms |
| The headers, `headersByKey` | 574 | 1 key, 44 hits, 15 ms |
| `no-key`, every node once a check | 1 | 1,608,999 hits, 205 ms |

Over the concept (its header and 200,002 elements): a call reads the concept's elements once, 1,200,096 hits and 0.45 to 0.54 s for 200,003 keys, then judges 19,975 items (page full at 200 findings), 2.7 s; the walk reads a scope other than the graph whole, once a call (ADR 0053), as `enumerated-value-allowed` does.

**A name as a link, again.** On a second throwaway `neo4j:5.26` container under the same rules, the same build at a tenth of the size (53,520 nodes: 10,000 of each kind), with `[a name](tapestry:proof-note)` and `[the same](<tapestry:Proof Note>)` in 20 own elements that are no hundredth: 2 calls, 30,476 judged, 220 findings (100 own, 100 beside, and the 20), `no-key` 100, 2.2 s. Each of the 20 names both links as no tapestryKey, with no lookup for either. `<tapestry:Proof Note>` written alone was no link there either. The container was removed after.

**The way on, followed.** Each case was made on the large graph, judged, and handled as its way on says, then judged again:

| Case | The way on followed | After |
|---|---|---|
| An element made by `graph create-element` with a dead link | `graph update-node --fields` | nothing |
| A concept header's description, given a dead link by `graph update-concept --description` | `graph update-node`: `made-elsewhere`; `graph update-concept --description` | nothing |
| A property made by `graph add-property` with a dead link in its description, and the JSON schema it goes into | `graph update-node` on the property: `made-elsewhere`; `graph update-property --description` | nothing on either |
| A set made by `graph create-set` with a dead link in its description | `graph update-node`: `made-elsewhere` | the finding stays |
| An own node no concept reaches, made by Cypher | `graph update-node`: `not-an-element`; `graph add-to-concept`, then `graph update-node --fields` | nothing |
| This instance's section kept beside another author's node | `graph update-node --concept --fields` | nothing |
| One of firmware's own elements, its JSON given a dead link by Cypher | `graph update-node`: `firmware-node`; `lifecycle seed-firmware`: `kept`, the finding stays; `lifecycle seed-firmware --take` | nothing |

The container was removed after.
