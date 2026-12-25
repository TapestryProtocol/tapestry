# ADR 0065: `graph describe-concept`, a concept's definition in one read

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/65-describe-a-concept.md`
**Builds on:** ADR graph-operations-first-slice/0009 (what a ref names, `resolveOne`), 0011 (the read conventions), 0016 (`describeConcept`, the concept answer), 0034 (`export nostr`'s ref inputs), dlist-watchlist/0003 (`list-misfits` on `list-elements`' walk, a node's JSON read in a chunk)

## Context

1. **The ask.** An agent needs a concept's definition before it writes to it: its names, its schema, its fields with their marks and sources, its sets and how many elements it has. It also needs to know which fields the elements hold, against what the schema declares. Today it calls four reads by tapestryKey and reads the schema node's JSON itself.
2. **The readers already there.** `_concepts.js` answers a concept (`describeConcept`, `rolesOf`, `headersByKey`, `isFirmware`). `_schemas.js`'s `schemaOf` reads a concept's schema as the derive step and the rule `element-fits-schema` read it, and answers a problem in words instead of throwing. `_properties.js` reads the property tree as the property writes read it (`PRIMARY_PROPERTIES`, `treeOf`, `below`, `pathOf`, `requiredIn`, `viewType`, `planFor`, `schemaProblem`). `_fields.js`'s `marksOf` gives each mark, `_enumerations.js`'s `enumeratedFieldsOf` each field's source, `_elements.js`'s `conceptsReaching` the concepts whose class thread reaches a set. `_memberships.js` reads many nodes' JSON at once as the writes read it (`nodesWithJson`, `keptIn`, `jsonFrom`), as `list-misfits` judges a chunk.
3. **The element count.** `list-elements` counts a concept's elements across its class thread from a point of view, exactly, with one statement, and pages them with another. `list-misfits` copied both: it took `walkOf` from `_walk.js` and wrote the two statements again around it, in `list-misfits.js` and `_misfits.js`. A third reader that counts its own way could disagree with the other two.
4. **Refs.** `export nostr` is the only operation whose inputs take a ref (ADR 0034). Its `refOf` resolves one with `resolveOne` from the owner's point of view, then reads that the key names a node that is neither a change entry nor a tag, and refuses `unknown-ref` in its own words otherwise. The catalog's paragraph on refs says the first operation that takes one builds the helper.
5. **The test fake.** `graphFake.js` and `pathCypherFake.js` run only statements they have been taught. The path fake runs `EXISTS { MATCH … }` and no `COUNT { … }`.

## Options considered

### For the ref

- **Call `resolveOne` here and write the confirming read again.** Two copies of one helper, which can drift apart in their words.
- **Move export's helper into `resolve.js` and call it from both.** Export's words stay as they are, with its last sentence passed in; a read passes its own point of view and its own refusal for a key that names nothing. Chosen.

### For the count

- **Call `list-elements`' run.** It answers a page with a cursor, and its refusals are its own.
- **Move its two statements into `_walk.js`, with the reader that runs the count.** `list-elements`, `list-misfits`, `_misfits.js` and this read build them from one place. Chosen.
- **Also group by author before the trust test,** so the count looks up a user once an author rather than once an element. It changes the statement all three reads run, and the fake would need to learn it. Left for a ledger row (Decision 4).

### For what can go wrong

- **Refuse a concept with no schema, a tangled tree or no superset,** as the writes do. A describe is how an agent looks at a broken concept, so it would refuse the one case it is most needed for.
- **Answer every part that can be read and list the rest in `problems`.** Only a ref that names nothing, or the wrong kind of node, is refused. Chosen.

## Decision

### Decision 1. One answer, each part from the reader that already reads it

`src/operations/catalog/graph/describe-concept.js` declares `graph describe-concept`, a read for the owner and admins. Its answer is one object:

| Field | Reader |
|---|---|
| `concept` | `rolesOf` and `headersByKey`, answered by `answerOf`: what `describeConcept` and `graph create-concept` answer |
| `author`, `own`, `firmware` | The header's author; `own` as the read conventions judge a node; `isFirmware` |
| `pov` | `resolvePov` |
| `schema` | `schemaOf`: `node`, `document`, or `problem` in words |
| `properties` | The primary property read (`PRIMARY_PROPERTIES`), `treeOf`, `below`, `pathOf`, `requiredIn`, `viewType`; a new-shape node's piece gives its type and description, an old-shape node's JSON, type and `description` tag, as the property writes read them; `marksOf` gives `marked`, `enumeratedFieldsOf` gives `enumerates` |
| `treeInLine` | `planFor(tree, section)`, read only, and called only when `schemaProblem` finds nothing, as the writes call it: false when it would add, change or remove a node, or change the root, as the next property write would |
| `superset` | `rolesOf`'s superset, as a node's five facts |
| `sets` | DC1 (Decision 8) |
| `under` | DC2 (Decision 8) and `conceptsReaching` |
| `elements` | `_walk.js`'s count and page (Decision 4) |
| `fieldsUsed` | Decision 6 |
| `problems` | Decision 5 |

`_properties.js` now exports `PRIMARY_PROPERTIES`, `treeOf` and `typeOfRec`, and `rolesOf` also answers `supersets`, every superset of the concept, so that `no-superset` can say how many. Nothing else in those modules changes.

### Decision 2. The concept is a ref, resolved by `refOf` in `resolve.js`

`refOf(read, { input, ref, kind, pov, tail, absent })` moves from `export nostr` into `resolve.js`. It runs `resolveOne` from `pov`, then reads that the key names a `TapestryNode` that is neither a change entry nor a tag. With no `pov` it uses the owner's, read only when the ref isn't key-shaped, as export did. A key that names no such node is refused by `absent(key)` when given, else `unknown-ref` in export's words with `tail` added, quoting the ref as export did. `export nostr` calls it with the tail ` Nothing was signed or sent.` and answers as before.

This read passes its own point of view and `kind: concept`, so a name or slug names only concepts that count, and a key is used as given whatever the point of view. Its `absent` is `unknown-concept` (404).

### Decision 3. One object, every list capped

No paging. 1,000 properties (`MAX_PROPERTIES` in `_properties.js`), 50 sets, 50 nodes above, 10 elements, 200 sampled, a schema of 1,000,000 characters (`MAX_JSON` in `_elements.js`). In `fieldsUsed`, 200 fields and 200 sections: every declared field is kept, and the rest are the ones the most elements hold, then by name. 50 concepts named for each node above and in the refusal for a set, and 10 tangled properties reported. Each capped list says when it is cut: `sets.more`, `under.more`, `elements.more`, `fieldsUsed.complete`, `fieldsMore`, `sectionsMore`, `conceptsMore`, `properties-cut`, `schema-too-large`, the refusal's "and N more", and one more `tangled-tree` report counting the rest. Where another read pages what was cut, the declaration's description and the result's field descriptions name it: `graph walk` for sets and for the concepts reaching a node, `graph list-relationships` for what is above, `graph list-elements` for elements, `graph list-misfits` for the elements whose fields the schema refuses. No read pages the properties, `fieldsUsed`'s counts or `problems`. The caps are on the declaration, read at each call, so a suite can shrink them.

Some caps bound the statements and some only the answer. Bounded in the read: the sets and the nodes above (a count, then `LIMIT`), the sample (`pageOf` at 200, though it sorts every element to find them, as Decision 4 says), and the concepts named, which are read for the first 50 only. Read whole and then cut:

- the property tree, which `treeOf` reads within 33 levels with its tags before `MAX_PROPERTIES` cuts the list. Path order and the tangled test need the whole tree, so a `LIMIT` would give a wrong one. The property writes refuse a schema of more than 1,000 properties, so only a tree made by hand or imported gets past it;
- the marks, which `marksOf` reads for the whole instance and then keeps this concept's;
- the concepts reaching each node above, one `conceptsReaching` walk for each of up to 50 nodes, with no depth bound;
- the schema document, measured after it is read, and the 200 sampled elements' JSON, each as the element writes keep it, at most 1,000,000 characters unless imported.

### Decision 4. The element count and the first page are `list-elements`' statements, moved to `_walk.js`

`_walk.js` gains `countOf(T, opts)`, `pageOf(T, opts, limit)` and `countElements(read, T, opts, params)`, the two statements `list-elements` ran, word for word. `list-elements`, `list-misfits` and `_misfits.js` build them from there, and this read counts with `countElements` and reads the first 200 with `pageOf` across the whole class thread. `elements.first` is the first 10 of those 200. `list-elements` and `list-misfits` answer as before.

The count tests trust once an element: for each element it looks up the author's `NostrUser`. Grouping by author first would look one up once an author, for every reader of the statement. It changes the statement three reads share and needs the fake taught a new shape, so it is left to the ledger row `2026-12-09-element-count-tests-trust-per-element`.

### Decision 5. What is wrong is reported; only a bad ref or the wrong kind of node is refused

Refused: `bad-ref` (400), `unknown-ref` (404) and `ambiguous-ref` (409) from `resolve.js`; `unknown-concept` (404) for a key that names no node, a change entry or a tag; `not-a-concept` (409) for a node that isn't a concept header (`ConceptHeader`, or `ListHeader` for an imported one); `unknown-pov` as every read; and the built-in refusals.

For a set or a superset, `not-a-concept` names the concepts whose class thread reaches it (`conceptsReaching`), the first 50 by tapestryKey, in its words and in a new refusal field, `concepts`, a list of tapestryKeys. Its words count the rest and name `graph walk`, which reaches them. `refusal.js` passes `concepts` through as it passes `candidates`. For any other node it names `graph list-relationships` and `graph history`, the reads that answer any node today.

Reported in `problems`, each `{ code, message }`, the answer otherwise whole:

| Code | When | What is null or empty |
|---|---|---|
| `no-schema` | No JSON schema node, more than one, or one whose JSON can't be read or isn't a schema (`schemaOf`'s problem) | `schema.document`; `treeInLine` |
| `not-wrapped` | The schema's top level isn't the concept's key alone (`schemaProblem`) | `treeInLine` |
| `unreadable-schema` | `schemaProblem` finds anything else: a field with no type or defined as `null`, a key no field can have, a description the writes refuse, properties under a field that isn't an object, more than 1,000 properties or 32 levels, or a schema that doesn't compile. The property writes refuse the concept with the same code, so the words give `schemaProblem`'s message and the one way on, `graph set-schema`. For a concept the writes don't change (another author's, or firmware's) they say so instead | `treeInLine`; `fieldsUsed.declared` still reads the section |
| `no-superset` | None, or more than one; the words say how many | With none: `superset`, `sets`, `under`, `elements` |
| `no-primary-property` | None, or more than one | `properties`, `treeInLine`; `fieldsUsed.declared` reads the schema |
| `tangled-tree` | A property under two parents, or more than 32 levels down (`treeOf().tangled`); one report each for the first 10, naming it, and one counting the rest | It and what hangs under it, from `properties`; `treeInLine` |
| `tree-behind-schema` | `planFor` would change the tree; names up to 10 paths. For the instance's own concept that isn't firmware's, the next property write is the way on; for any other, the words say the writes don't change it | Nothing: `properties` lists the tree |
| `missing-core-node` | A role of the eight is missing; names the roles | That role in `concept.nodes` |
| `unreadable-elements` | Sampled elements whose JSON can't be read; the count | They aren't counted in `fields` or `sections` |
| `schema-too-large` | The schema is over 1,000,000 characters; gives its size | `schema.document` |
| `properties-cut` | More than 1,000 properties | All past the first 1,000 |

### Decision 6. `fieldsUsed` from the first 200 elements, read as the writes read them

The first 200 elements the point of view keeps, by tapestryKey, from `pageOf`. Their JSON is read in one call with `nodesWithJson`, then `jsonFrom` with `keptIn` and `letter: true`, as `list-misfits` reads a chunk: the json tag, with this instance's sections kept beside laid over. A tapestryKey is a random UUID, so the first 200 are an even sample that stays the same from call to call.

Each key under the concept's key is a field, counted in the elements that hold it; each other top-level key is a section. `declared` is whether the schema's section declares the field, or, when the schema can't be read, whether the tree's top level holds it. A declared field no sampled element holds is listed with count 0. `marked` is `marksOf`'s node property for it. `withSection` counts the elements holding an object under the concept's key; `noSection` those whose JSON holds nothing there, or a value of another kind; `noJson` those with neither a json tag nor a section kept beside, or that went between the page and the JSON read. An element whose JSON can't be read is counted in `unreadable` and reported. The four add up to `sampled`.

### Decision 7. A read the CLI already knows

`access: 'owner-and-admins'`, as every read. It opens no write transaction, records no change entry and signs nothing. The internal command and /docs come from the declaration. The external CLI reads the catalog, so it needed no change; the agent-through-CLI suite checks that `clients/cli` names no `describe-concept`.

### Decision 8. Two new statements, DC1 and DC2, and `COUNT { }` in the fake

DC1 lists the nodes directly under the superset by `IS_A_SUPERSET_OF`: a count, then the first 50 by tapestryKey, each with its labels and `COUNT { MATCH (s)-[:HAS_ELEMENT]->() }` as `links`, which reads no node at the far end. A third read names the concept of each listed superset. DC2 lists the nodes the superset is directly under, the same way, with their five facts; `conceptsReaching` names the concepts reaching each. Neither is judged from the point of view: a set is structure, and every author's is answered, marked by `own`. `pathCypherFake.js` learns `COUNT { MATCH … [WHERE …] }` as it runs `EXISTS { }`.

### Where the code and the design differ

The design this story builds was written before the code was read line by line. Where they differ, the code was followed:

1. **`under` has its own statement, DC2.** The design named `parentsOf` in `_sets.js`, which answers no author, so it can't give a node's five facts. DC2 reads the same relationship one level up, with them.
2. **A key that names a tag is `unknown-concept` too.** The design named a missing node or a change entry. Export's confirming read also leaves out tag nodes, and `refOf` keeps it.
3. **The refusal for a node that is neither a header nor a set names `graph list-relationships` and `graph history`.** The design named `graph describe-node`, which the next story builds; that story changes the words.
4. **`not-a-concept` carries `concepts`.** The design said the refusal names the concepts; a refusal's fields were only `rule`, `input`, `candidates` and `more`, so `refusal.js` gains `concepts`, as an agent needs the keys and not only the words.
5. **`fieldsUsed` adds `withSection`, `noSection` and `noJson`.** With `unreadable` they add up to `sampled`, so each field's count can be read against the elements that could hold it.
6. **`treeInLine` is false for a concept `graph create-concept` made and no property write has touched.** Create-concept writes a schema with `name`, `slug` and `description` and no property nodes for them; `planFor` says the next property write adds them, and the answer says so. That is what the writes would do, so it is reported as it is. *(2026-12-23: a concept made since story graph-operations-first-slice #132 has the three property nodes from the start, so it is true; ADR graph-operations-first-slice/0132. It is still false for one made before and not written since.)*
7. **`enumerates` is one source or null,** as the design said: `graph enumerate` refuses a second source (`enumerated-elsewhere`). Were there two, the first by tapestryKey is given.

## Consequences

- An agent reads a concept in one call, by name, and is told what is wrong with it instead of being refused.
- `list-elements`, `list-misfits` and this read can't disagree on a count: they run one statement. A change to it, such as the ledger row's, changes all three.
- `export nostr` and this read resolve refs the same way. The next read that takes a ref calls `refOf`.
- The count is exact and visits every element of the class thread: on a concept of 202,000 elements, every one of them and its author, from the owner's point of view as from everyone's (Measured). The walk's `IS_A_SUPERSET_OF*0..` has no depth bound, which `list-elements` and `list-misfits` already carry.
- The read is bounded by its caps for sets, the nodes above, the sample and the concepts named. The property tree, the marks, the concepts reaching each node above, the schema document and the sampled JSON are read whole and cut after (Decision 3); a tree, a schema or an element's JSON past the writes' bounds gets there only by hand or by import.
- A refusal can carry `concepts`. Another refusal that names the nodes to ask for instead can use it.

## Measured

On a throwaway `neo4j:5.26` container (the plain image; 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt on 127.0.0.1 only), with the setup's constraints and indexes, firmware v1.0.0 installed by `lifecycle seed-firmware` (460 added, 16.0 s; 3,245 nodes, 3,714 links). The `tapestry-keys` migration's effect was applied by hand, since its backup step needs the instance's own container: no node lacked a key, and its uniqueness rule `tapestry_key` and index `tapestry_node_uuid` were added. The container was removed after.

Proof gadget was made with `graph create-concept`, given five more fields with `graph set-schema`, its color marked with `graph mark-field`, and given a set under its superset and a set under that with `graph create-set`. Then, by Cypher, shaped as `graph create-element` makes one, each with a json tag: 150,000 of the assistant's elements under the superset, 30,000 in the first set and 20,000 in the second, half holding a color, a fifth a size, a seventh tags and an eleventh `legacyCode`, a field the schema lacks; and 2,000 under the superset by an author with no score. The graph: 407,381 nodes, 407,866 links.

| Call | ms | Reads | Answer |
|---|---|---|---|
| By name, cold | 2,410 | 23 | kept 200,000, leftOut 2,000; 8 properties, in line; 1 set (links 30,000); 200 sampled; `legacyCode` 14, not declared; no problems |
| By name, warm (twice) | 810, 799 | 23 | the same |
| By key | 804 | 20 | the same |
| By key, `pov=everyone` | 711 | 19 | kept 202,000, leftOut 0 |

The two statements `list-elements` runs are nearly all of it. Each walks the class thread to every element and tests its author:

| Read (warm, by name) | ms | Hits | Rows |
|---|---|---|---|
| The page, `pageOf` at 200 | 386 | 1,010,646 | 200 |
| The count, `countOf` | 369 | 1,010,046 | 1 |
| The 200 elements' JSON, `nodesWithJson` | 6 | 4,400 | 200 |
| The name, `resolveOne` | 5 | 517 | 1 |
| DC1's page, with `links` | 1 | 18 | 1 |

`links` of 30,000 cost 18 hits: Neo4j reads a node's degree for `COUNT { MATCH (s)-[:HAS_ELEMENT]->() }` and no node at the far end. Every other read took under 3 ms. The page sorts every element by key to give the first 200, so it costs what the count costs; `list-elements` pays the same for its first page. Grouping by author before the trust test (the ledger row) would cut the count's per-element lookups; both walks still visit every element.
