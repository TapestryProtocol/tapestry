# ADR 0017: `graph delete-concept` and `graph delete-set` — one shared removal, one list of what stands in the way, and plain links taken only when asked

**Status:** Accepted (by Avi, 2026-12-02; David reviews it in the pull request)
**Date:** 2026-12-02
**Story:** `engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.md`
**Builds on:** ADR graph-operations-first-slice/0026 (delete-node), 0016 (create-concept), 0027 and 0028 (sets), 0018 (properties), 0019 (enumerations), 0048 (shared concepts)

## Context

The story asks for two graph writes that delete a concept or a set whole, after a preview, when nothing depends on it. Code at staging `1f6f2f4f8`.

1. **delete-node is the model** (`src/operations/catalog/graph/delete-node.js`). It locks, finds whose node it is, counts, reads the node whole, deletes it, checks the counts, and records one `node-deleted` change with the node in `was`. Steps 6 to 9 (`:203–297`) know nothing about elements.
2. **A concept's parts.** `K.rolesOf` (`_concepts.js:470`) finds the header's seven core nodes by their wiring, one of each. It takes the lowest key when there are two. Property nodes hang by `IS_A_PROPERTY_OF` under the primary property.
3. **What a refusal can carry.** Its code, its message, `rule`, `input`, `candidates` and `more` (`refusal.js`). It can't carry a list of reasons.
4. **Locks.**
   - These take the lock on the concept's header: create-element, the property writes, mark-field, add-to-concept, remove-from-concept, delete-node of an element, update-concept and the sharing writes.
   - create-set locks the parent it names, a superset or a set. unlink-set locks the set.
   - These take no lock on a concept: link-set, add-relationship, remove-relationship and unmark-field. move-element locks the element. enumerate and unenumerate lock the property's concept, not the source's.
   - Each joins its nodes with a `MERGE` between two nodes it matched by tapestryKey.
5. **Making a relationship needs a lock on both its nodes,** in Neo4j. So a write that joins a node this delete has locked waits, and then finds the node gone. A write that took its lock first commits first, and then this delete's counts differ. To confirm on Neo4j 5.26 (Implementation notes).
6. **No tag is read by its value** (ADR 0022 Amendment 2, item 4). A class thread bounds each read below.

## Options considered

### Option A — One list of reasons, a switch for plain links, and delete-node's removal shared
`apply` works out everything in the way as a list. A call refuses with the first reason on it. A dry run answers the whole list. Plain links are a reason until `withLinks: true`.

*Pros:* The preview and the call can't disagree, since both read one list. A concept with five kind-of links takes one call. delete-node, delete-set and delete-concept record the same entry.

*Cons:* the code that makes delete-node's record moves to a shared module. The list costs reads that a first refusal would skip.

### Option B — Refuse at any link; no switch
*Pros:* The smallest code. Every link that goes is its own change, made on purpose.

*Cons:* 87 of 103 empty concepts on one instance have links that would each take a call. Avi turned it down.

### Option C — A forced form that takes whatever is there
*Pros:* One call always works.

*Cons:* It leaves elements of no concept (rule 8), sets with no parent (rule 6) and fields with no allowed values (rule 10), and it takes out other authors' claims (D4).

## Decision

We chose **Option A**.

**1. The inputs.** Both are writes through the write path, `access: 'owner-and-admins'`, with no guards.
- `delete-concept`: `concept` (required, `N.keyInput`), `withLinks` (boolean), `dryRun` (boolean). `repeatKey: ['concept']`.
- `delete-set`: `set` (required), `withLinks`, `dryRun`. `repeatKey: ['set']`.

**2. The steps of delete-concept,** in one transaction. Only locks are written before step 8, and they leave no trace.
1. `not-installed` (409) with no assistant key, or with no concept-header concept in the graph.
2. The locks (Decision 9), unless it is a dry run. No header at the key: the repeat, or `unknown-concept` (404) (Decision 8).
3. The parts (Decision 3).
4. AC3's refusals, one at a time: `person-node`, `placeholder-node` and `not-own-node` for any part (`N.refuseUnlessOwn`, input `concept`); `firmware-concept`; `name-keyed`; `shared-part`; `no-superset`.
5. The count: `too-many-relationships` (409) when the parts and their tags have more than 10,000 relationships.
6. The parts read whole (Decision 4).
7. The reasons (Decisions 5 and 6), worked out from what step 6 read. A dry run answers here (Decision 7). A call with a reason left refuses with the first.
8. The delete, its counts checked against what step 6 read (Decision 4), the answer and the entry.

**3. The parts** (`_removal.js`, `conceptParts`).
- **The header:** a `ConceptHeader` or a `ListHeader`.
- **The core nodes:** every node joined to the header by one of the seven wiring types, not only one of each. A role with none is `missing`, one with several is `doubled`, and both are answered.
- **The properties:** every `Property` node with a chain of `IS_A_PROPERTY_OF` through property nodes to one of the concept's primary properties or JSON schema nodes.
- **`shared-part`** (409): a part joined by a wiring type to another header; a core node that `X.changedElsewhere` doesn't call its role's kind of node, such as a tapestry wired as a concept graph by an old route; a property with a parent that isn't a part; or a node that isn't a part hanging under a part by `IS_A_PROPERTY_OF`. The way on: `rules check` names a property under two parents, and `rules repair` fixes one kind.
- **`no-superset`** (409): a header with none. The import ties items to a header through its superset (`_letters.js:228`), so without one their `z` tags are all there is, and no read finds those (Context 6). `POST /api/normalize/skeleton` makes one.

**4. Read once, delete what was read** (`_removal.js`).
- **`gather(read, keys)`** reads the nodes, their relationships both ways, the tags only they have, and those tags' relationships, each in one statement over all the keys. A relationship is taken once, by its elementId. One between two nodes that both go is recorded under the node it starts at.
- **The reasons and the delete both use it.** Neo4j reads what is committed at each statement, so a second read could hold a link nobody judged.
- **`remove(tx, gathered)`** deletes the tags, then the nodes, the header last. The nodes and relationships deleted must equal what `gather` read. If they don't, another write joined or left between, and the write throws, rolls back and says to try again. This covers the writes that take no lock (Context 4).
- **`recordsOf(gathered)`** makes one `node-deleted` change for each node, in the shape delete-node records. delete-node calls it too, with the one node it reads. Its statements, messages and answer don't change, and its suite, unchanged, holds that.

**5. The reasons, from the relationships.** Each relationship between a part, or a tag that goes with it, and a node outside is put in the first row that fits.

| Relationship | What it is | Reason |
|---|---|---|
| `IS_A_SUPERSET_OF` or `HAS_ELEMENT` out of a part | a set, another concept, or an element under it | `not-empty` |
| `ENUMERATES` out of a part | a field whose allowed values are its elements | `in-use` |
| `REFERENCES` or `INHERITS_FROM` in, from another author's node or a tag of another author's letter | another's letter that points at it | `claimed` |
| `REFERENCES {source: 'b-tag'}` or `INHERITS_FROM` in, from one of the instance's own nodes | a concept wired to its shared definition | `in-use` |
| `AUTHORS` in; `HAS_TAG`; a tag's relationships out; `REFERENCES {source: 'b-tag'}` and `INHERITS_FROM` out; `HAS_ELEMENT` or `IS_A_SUPERSET_OF` in; `ENUMERATES` into a property or a JSON schema part | its letter's, its own pointers, its own place, its marks, its fields' own limits | goes |
| any other type | a plain link | `still-linked`, cleared by `withLinks` |

A letter from another author can make only a tag's `REFERENCES`, a `b` link or a `z` membership at a node of ours (`_letters.js:215–246`). So every other link was made here, whoever's node is at the far end, and it is plain.

**6. The reasons no relationship shows.** Each read runs down one class thread.
- **A graph that lists it** (`in-use`): an element of the graph concept, aside from the parts, whose JSON holds one of the parts' addresses as a string anywhere. The read takes those whose `json` tag contains an address, and those held in the store (`lmdb:`), and the parsed JSON decides. Read on one instance, only tapestries list another concept's nodes: 4 of 671 graph elements.
- **A field that names it** (`in-use`): for each concept that reaches a part, aside from those keyed `word` and `graphContext`, each property its superset `ENUMERATES`, and the elements of that property's concept whose value there is `tapestry:<a part's key>`. The read takes the elements whose `json` tag contains such a reference, and those held in the store, and `_enumerations.js`'s chains and `refOf` decide, so what counts is what rule 10 counts. delete-node leaves such a value for `rules check`. Here it stops the delete, as Avi asked.
- Past 10,000 rows, either read stops, and the reason is that it couldn't be told (`in-use`, kind `not-checked`).

Each reason is `{ code, kind, count, nodes, message, clearedByWithLinks }`. `nodes` are the first twenty by tapestryKey, in the read conventions' shape, and a message names five. The order is `not-empty`, `in-use`, `claimed`, `still-linked`, then by kind. All are 409. The kinds: `elements`, `sets`, `concepts`; `enumerates`, `shared-definition`, `listed`, `field-value`, `not-checked`; `letters`; `links`.

**7. `dryRun: true`** makes the same reads, takes no lock, and records nothing. It answers `would-delete`, or `blocked` when reasons remain, with `reasons` and everything a delete's answer has. A call refused for a reason says that a dry run lists them all.

**8. A repeat.** No header, and an entry with a `concept-deleted` change for that key (`N.removalOf`): `already-gone`, with the entry as `deletion`. For delete-set, a `node-deleted` change whose `was.labels` hold `Set`. So a deleted element's key isn't taken for a concept's. With `dryRun` too.

**9. The locks.** delete-concept: the header, then its supersets in tapestryKey order.
- **The header's** is what create-element, the property writes and the rest of Context 4's first group take. So an element or a property made meanwhile waits, and then finds no concept.
- **The superset's** is what create-set takes when it names it as the parent.
- **No other lock, and not `K.lock`.** A link made by a write that takes neither is caught by the counts (Decision 4).
- **One deadlock is possible:** add-to-concept and remove-from-concept lock the node they are given before they refuse it (`_memberships.js:236`), so one given a superset and that concept's header waits both ways. Neo4j stops one, `executeWrite` runs it again, and it is then refused `made-elsewhere` or finds the concept gone.

**10. The entry** of delete-concept is one `concept-deleted` change (`node`, the header; `nodes`, all the parts; `name`; `slug`; `withLinks` when it took any), then the `node-deleted` changes. delete-set's is one `node-deleted` change.

**11. The answer.** `outcome` (`deleted`, `already-gone`, `would-delete`, `blocked`); `concept` or `set`; `nodes` (each part: role, the read conventions' five facts, `hasLetter`); `missing` and `doubled` (roles, delete-concept only); `relationships` (each that ended at a node outside, in delete-node's shape); `counts` (nodes, tags, relationships); `reasons`; `letters` (each letter of a part that remains, and each of the instance's own relationship elements that names a part, found through the relationship concept's class thread); `caches` (the nodes whose cached JSON remains); `deletion`; `note`; `change`.

**12. delete-set** has the same steps, with these differences.
- **Locks:** each concept header `X.conceptsReaching` gives for the set, aside from `word`'s and `graphContext`'s, in tapestryKey order, then the set. create-element into the set locks its concept's header and not the set, so this is what makes the two go one at a time. add-to-concept and remove-from-concept given a set as the node can wait both ways, as in Decision 9, and end the same.
- **`not-a-set`** (409): a node `X.changedElsewhere` doesn't call a set, or one with no address. For a superset, a header or a properties set, which an import can label `Set`, it names `graph delete-concept`.
- **`firmware-node`** (409): a set firmware's set files define (`S.firmwareSetOf`, from what `firmwareLinks` already reads), the set of marked fields among them.
- **The parts** are the set alone. Decisions 4 to 7 apply.
- **Its last parent** goes with it. `unlink-set` refuses a last parent and names this operation.
- A set with nothing in it leaves no element of no concept, so rule 8 has nothing to judge. This answers delete-set's half of ledger row `2026-11-18-unlink-set-skips-last-concept-guard`.

**13. What others say.** delete-node's and remove-from-concept's refusals no longer say "to come". The rulebook and firmware don't change, so no reinstall is needed.

## Consequences

- A wrong concept made through the operations can be taken out through them, in one call after a dry run.
- A concept that another author's node is an element of, or whose letter points at it, stays. `raw delete-node` (A10.30) is the owner's way.
- **What it can't find.** A tag that names the concept and has no relationship in the graph, and a `tapestry:` link in text. Rule 9, once built, reports the second.
- **A race it accepts,** as rule 10 does: a field given a reference to a part by a write that commits while the delete runs. `rules check` is to find it.
- **An entry is as large as its concept:** eight or more nodes with their JSON.
- **Undo is by hand** from the entry, or a backup. A follow-up task asks for an operation that puts an entry's nodes back.
- **A letter already sent stays.** Importing it makes the node again, with a new tapestryKey and without the concept's wiring. Such a concept is refused `no-superset` until `POST /api/normalize/skeleton` wires it (story 17, Evidence). A page that reads the relay may still show the concept.
- **An existing fault, left alone:** when a node it matched is deleted meanwhile, link-set answers `already-linked` and add-relationship `already-there` (`link-set.js:79`, `add-relationship.js:53`). A ledger row records it.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/catalog/graph/_removal.js`: `gather`, `remove`, `recordsOf`, `conceptParts`, `reasonsOf`, the refusals both declare, and the answer's schemas. It opens nothing when it loads.
- `src/operations/catalog/graph/delete-concept.js`, `delete-set.js`: the declarations.
- `src/operations/catalog/graph/delete-node.js`: its record comes from `_removal.js`'s `recordsOf`.
- `src/operations/catalog/graph/_sets.js`: `firmwareSetOf(uuid)`.
- `src/operations/changes.js`: the CHANGE comment names `concept-deleted`.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the two rows. BIBLE lists no operation of the graph group, so it doesn't change.
- The suites run on `test/helpers/cypherEngine.js` (`engine: 'cypher'`), which runs each statement as Neo4j would.
- A live check on a scratch stack (`scripts/scratch-stack.sh`): two deletes at once, and a delete beside each of create-element, create-set, link-set, add-relationship, enumerate, add-to-concept and move-element. One run gives the superset more than 50 relationships first, since Neo4j stores a dense node another way. It records what Neo4j 5.26 does (Context 5), and an amendment says so.

## Out of scope

- Undo, retracting letters, many concepts in one call, deleting what is under a concept.
- The cleanup checks (A10.31).
- Fixing link-set's and add-relationship's answer for a vanished node.

## Amendment 1 (2026-12-02, from the check on Neo4j 5.26.10)

Context 5 is confirmed. A write that joins a node this delete has locked or deleted waits, then finds the node gone. A write that joined a part nothing locks, and committed first, makes the counts differ, and the delete fails whole. Both hold for a part with 120 relationships. The possible deadlock of Decision 9 ends with add-to-concept run again and refused. The story's Evidence has the runs.

## Amendment 2 (2026-12-02, from the final review)

1. **Every part is locked,** which changes Decision 9. The header, then its supersets, then, once they are known, the other parts in tapestryKey order, in one statement. Equal counts don't prove the same relationships: one taken off and one added between the read and the delete passed the check. With every part locked, a write that adds a link waits for the delete, and then finds the node gone. One that takes a link off changes the counts. Run again on Neo4j 5.26.10, the writes that joined an unlocked part, which had made the delete fail whole, now wait.
2. **A graph's JSON held in the store** is read only for a graph element that isn't one of a concept's own graphs, which changes Decision 6. Each concept has three, so on an instance that keeps them in the store the read would pass its bound and stop every delete. Their inline JSON is still searched. So one concept's own graph that lists another concept's node is seen when its JSON is inline, and missed when it is in the store. On the instance read for Decision 6 no concept's own graph did.
3. **`not-a-set`** covers a node wired to a header as its superset that lacks the `Superset` label (Decision 12).
4. **The ways on are true ones.** A concept wired to this one's shared definition stops being in the way only when it is deleted, since no operation takes a `b` out (A10.44.a). Another author's element stays (Consequences). `too-many-relationships` says that elements, sets and properties can be taken out first. `claimed` counts letters, not links.
5. **The statements name labels that have an index,** where one does: `TapestryNode` with `tapestryKey` (`tapestry_key`) or `uuid` (`tapestry_node_uuid`, which the control panel makes when it starts). `K.headersByKey`, an earlier helper, still reads every node (ledger row `2026-12-02-headers-by-key-scans-every-node`).
