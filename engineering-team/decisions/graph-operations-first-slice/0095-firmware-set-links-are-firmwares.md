# ADR 0095: A set-link node is firmware's own by its install record

**Status:** Accepted
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/95-firmware-set-links-are-firmwares.md`
**Builds on:** ADR graph-operations-first-slice/0078 (Decision 3, Measured, open question 6), 0066 (how `graph describe-node` marks firmware's nodes), 0054 (Decision 5, `firmwareNodeAddresses`), 0037 (the install record, Decisions 4, 6, 7 and 9, Amendment 3), 0069 (Amendment 2, what an install by import must write), 0043 (firmware leaves the repo)

## Context

1. **The mark today.** A read takes a node for firmware's own when `K.isFirmware(address) || K.isFirmwareNode(address)` (`_allMisfits.js:125`, `describe-node.js:339`). `isFirmware` holds for a firmware concept's header (`_concepts.js:98`). `isFirmwareNode` looks the address up in `firmwareNodeAddresses()` (`_concepts.js:114`), the addresses of the nodes the install target lists (`src/firmware/target.js`), built once a process from the firmware folder.
2. **The nodes it leaves out.** For each set file the target lists two nodes: the set, and the node that carries the link from its parent to it, with `nodeFrom`, `nodeTo` and `relationshipType` tags (`target.js:364-371`). This ADR calls the second a set-link node. Its address in the target is a stand-in, `39999:<assistant>:<first 8 of sha256(nodeFrom relationshipType nodeTo)>` (`target.js:365`). The install gives the real node a random d-tag, as create-set does (`_seed.js:554-558`), so the stand-in names no node of the graph. `firmwareNodeAddresses` drops every target node with a `letter` for that reason (`_concepts.js:124`).
3. **How many, and what they are.** Firmware v1.0.0's target holds 460 nodes, 22 of them set-link nodes, one for each file under `concepts/*/sets/`. Each has no JSON, is tagged `z` with the `relationship` concept's header, and is an element of `relationship`'s superset (22 `HAS_ELEMENT` links in the target). The 22 sets have no JSON either, and they are at target addresses. So ADR 0078's Measured figures read: `firmware.notJudged.noJson` 22 are the sets, and the 22 `no-json` nodes in the top-level list are the set-link nodes. The first half of that was worked out from the target here, and the second is ADR 0078's own statement (Measured, last list, fifth item).
4. **What the install writes on one.** `lifecycle seed-firmware` sets two properties on each node it makes, changes, puts back or adopts: `cameFrom`, JSON of `{ kind: 'file', address: <the file's path in the firmware>, id: <the file's digest> }`, and `installed`, JSON of `{ version, source, digest, parts, at }` (`_seed.js:541-545`, `:586-593`, `target.js:283`). A set-link node's `cameFrom.address` is its set's file, such as `concepts/nostr-kind/sets/regular-kinds.json`. The set carries the same `cameFrom`. The two are properties of the Neo4j node. They are in no tag and no JSON.
5. **Who else writes them.** A search of `src/` for a write of `installed` or `cameFrom` on a node found `_seed.js` alone. Readers: `describe-node.js:316-319`, `element-fits-schema.js:39`, `tapestry-derive.js:94`. No graph operation takes either as an input. Not checked: the legacy routes under `src/api/` line by line, and what a backup restore or a future file import carries.
6. **How seed-firmware itself finds one.** It reads every node the assistant wrote that has a `relationshipType` tag, and matches each target set-link node to the first by address with the same `nodeFrom`, `relationshipType` and `nodeTo` (`_seed.js:195-213`). It finds them by their tags, and reads no record to do it.
7. **The installed-firmware graph.** After a run, the node at `39999:<assistant>:installed-firmware` lists in `graph.nodes` every node the install left, at the address it has in the graph (`_seed.js:668-675`, `:493-497`). The 22 real addresses are there. Its trust rests on its own `installed` property and an `installedFirmware` section (`_seed.js:78-90`).
8. **Where firmware is going.** ADR 0043 Decision 6 has the firmware JSON leave the repo. ADR 0069 Amendment 2 records that a published release is installed by importing a graph file, and its item 4 says that import must write the installed-firmware graph and, on each node it installs, an `installed` record.
9. **Instances the older install set up.** `POST /api/firmware/install` writes no record on any node. Its set-link nodes, made with random d-tags (`src/api/normalize/index.js:4433`), carry none until a `lifecycle seed-firmware` run adopts or rewrites them. Whether a first run adopts each was not checked on such an instance.

## Options considered

### Option A. By the node's three tags

A node the assistant wrote whose `nodeFrom`, `relationshipType` and `nodeTo` tags equal a target set-link node's is firmware's.

- **Cost.** Each reader needs three tag values. `graph describe-node` reads the tags already. The whole-graph walk would need one more read a chunk.
- **When firmware leaves the repo.** The triples come from the folder's target, as the address list does. Both need a new source then.
- **Forging.** Any node the assistant wrote with those three tags is marked, and every graph operation writes as the assistant. A look-alike is firmware's the moment it exists. To mark one of several, the read would have to pick the first by address as seed-firmware does, which needs every node with that triple.
- **The predicate.** New, over tags.
- **It works on an instance the older install set up**, the only option that does.

### Option B. By the node's install record

A node that carries seed-firmware's record is firmware's.

- **Cost.** Two properties of the node, as row fields. `graph describe-node`'s DN0 returns both today (`describe-node.js:316-319`). The whole-graph walk's WG1 adds two columns (`_walk.js:105-116`). No reader makes a new read.
- **When firmware leaves the repo.** The record stays: an import must write it (Context 8).
- **Forging.** No graph operation writes either property (Context 5).
- **The predicate.** New, over the node's `cameFrom`, `installed` and author. `isFirmwareNode(address)` can't answer it from an address.
- **What it gets wrong alone.** A node firmware once installed and no longer lists keeps its record (`_seed.js:375-377` leaves such a node as it is). Marking by the record alone would call it firmware's, where today's address test doesn't. And on an instance the older install set up there is no record yet (Context 9).

### Option C. By the installed-firmware graph's list

A node whose address the installed-firmware graph lists is firmware's.

- **Cost.** One more read a call for every reader, of one node's JSON, which holds 460 nodes and the install's relationships and may be kept in the LMDB. The answer can't be kept for the process, since a reinstall changes it.
- **When firmware leaves the repo.** It stays: an import must write it (Context 8).
- **Forging.** The node is an element of `graph`, the assistant's own, at an address `isFirmwareNode` doesn't hold. Nothing under `src/operations/catalog/graph/` names that address, so `graph update-node` may be able to change its `graph` section. Not tried.
- **The predicate.** `isFirmwareNode(address)` keeps its shape and needs a `read`, so it becomes async, and seven callers under `src/operations/brain-rules/` and one under `src/operations/rules/` call it without one.
- **None on an instance the older install set up.**

### Option D. Give the link's node an address the target can name

With a d-tag made from the link's ends, the target's address would be the real one and the address list could hold it. That changes `src/firmware/target.js` and `_seed.js`, which this story may not touch, and the 22 nodes already installed keep their random addresses. It is the answer ADR 0078's open question 6 left to the firmware's owner, and it stays theirs.

## Decision

**Option B, held to the files the active firmware's target gives its set-link nodes.**

1. **The mark.** A node is firmware's own when `K.isFirmware(address)`, or `K.isFirmwareNode(address)`, or it is a set-link node firmware installed. The third holds when all of these do:
   - it is a relationship letter as the install target builds one (`target.js:364-371`): it isn't labelled `Set`, and it has a `nodeFrom`, a `nodeTo` and a `relationshipType` tag;
   - its author is this instance's assistant;
   - its `installed` property is JSON of an object with a `digest` that is text and a `parts` that is an object, which is how `_seed.js:146-150` reads a record;
   - its `cameFrom` property is JSON of an object with `kind: 'file'` and an `address` that is the file of one of the target's set-link nodes;
   - neither property is longer than 10,000 characters, the most `graph describe-node` answers of one (`MAX_RECORD`), so no node is marked by a record its description shows as `null`.
2. **Why the file test and the shape test.** The file test keeps the mark as narrow as the address list. A node whose record names a set file the active firmware no longer has is left unmarked, as a node at an address the target no longer lists is today. A set file's record is on two nodes, the set and the node for its link. The set is at a target address and marked by it; when a release changes a set's slug and keeps its file, the old set node keeps the file's record at an address the target no longer lists. The shape test leaves that node, and any other node that holds a set file's record without being a relationship letter, unmarked.
3. **Where it lives.** `_concepts.js`:
   - `firmwareNodeAddresses()` answers one more field, `letterFiles`, a Set of the `file` of each target node that has a `letter`: 22 paths on v1.0.0. It is empty whenever `addresses` is. `addresses` doesn't change.
   - `isFirmwareSetLink({ author, cameFrom, installed, relationshipLetter })`, the third test above. `relationshipLetter` is the reader's answer to the shape test, `true` or not. `cameFrom` and `installed` are taken as the property's text or as an object.
   - `isFirmwareOwn({ address, author, cameFrom, installed, relationshipLetter })`, the three tests in order.
   - `LETTER_TAGS`, the three tag types, and `MAX_RECORD`, 10,000, which `describe-node.js` names beside its own.
   - `isFirmwareNode(address)` is unchanged, in its signature and in every answer.
4. **`graph describe-node`.** It calls `K.isFirmwareOwn` with the node's address, its author, DN0's `cameFrom` and `installed`, and `relationshipLetter` from DN0's `isSet` and the tags its fields read already returns. DN0 doesn't change, and no read is added. `node.firmware` and `provenance.origin` follow.
5. **`graph list-misfits` with no concept.** WG1 returns `e.cameFrom AS cameFrom, e.installed AS installed` and a `relationshipLetter` column beside the node's columns, and `_allMisfits.js`'s `isFirmwareOwn` takes the row. The column is `false` for a node with no `installed` or labelled `Set`; for the rest it asks whether the node has the three tags, in the same statement. The walk makes no new read. The cursor's position keeps its shape.
6. **The words.** `firmware`'s description in `list-misfits.js:127` and the paragraph that says the links' nodes are in `elements` say instead that they are firmware's when they carry its install record. `graph describe-node`'s `firmware` and `origin` descriptions say the same.
7. **ADR 0078.** This ADR answers its open question 6 without a change to the firmware's address list. The story amends ADR 0078 to say so once this ADR is accepted.
8. **What isn't in this decision.** The readers under `src/operations/brain-rules/` (Consequences), the writes that refuse a firmware node, and anything under the protected paths.

## Consequences

- **A fresh install of v1.0.0.** The 22 set-link nodes move to `firmware.elements`. Expected: `firmware.notJudged.noJson` 44, firmware's list 95 entries (51 misfits and 44 with no JSON), and none of the 22 in the top-level list. A pass at `limit` 50 still takes two calls and at `limit` 200 one. These are worked out from ADR 0078's figures; the build measures them (Measured).
- **A look-alike stays the person's.** A node with the same name, tags, author and concept and no record is in the top-level list, and `graph describe-node` answers `firmware: false`.
- **An instance installed before seed-firmware wrote records.** Its set-link nodes carry no record, so they stay in the top-level list, and `graph describe-node` answers `firmware: false` for them, until `lifecycle seed-firmware` runs there and writes their records. This is accepted. Nothing gets worse there: they are in that list today. An operator sees it two ways: `graph describe-node` of such a node answers `provenance.installed: null`, and `graph list-misfits` with no concept names in its top-level list `no-json` nodes whose names read `<a superset's name> IS_A_SUPERSET_OF <a set's name>`. Marking them by their tags (Option A) was weighed and left out, for the look-alike it brings.
- **A set-link node whose tags were edited.** If seed-firmware no longer matches it by its ends, it makes a new one, and the old one keeps its record. Both are then marked while the old one keeps the three tags. Not tried.
- **A set whose slug a release changed.** Its old node keeps the record of a file the release still has. It is labelled `Set`, so the shape test leaves it unmarked, as the address test does.
- **A record over 10,000 characters.** The node isn't marked, and `graph describe-node` answers its `provenance.installed` or `cameFrom` as `null` with `record-too-large`. seed-firmware's records are a few hundred characters.
- **A pass begun before this change and followed after it** carries counts in its cursor that put the 22 in the top-level tally. The totals of that one pass are mixed. A new pass is right.
- **The brain rules' way on.** `r1.js:70`, `r3.js:35`, `r5.js:61`, `r6.js:39`, `_sorts.js:90` (R4, R7, R9), `enumerated-value-allowed.js:185` and `tapestry-link-names-a-node.js:191` choose a finding's way on with `isFirmwareNode(address)`. On a fresh install none of them names a set-link node: it is an element of `relationship` alone, starts no link, and has no JSON. Each can name one only on a graph changed since: its `HAS_ELEMENT` link gone (R1), a second sort given it (R4), JSON given it (the two JSON rules), a class-thread link started at it (R3, R5, R6, R7, R9). The node is the assistant's, so the rule would then give the way on for the instance's own node, which names `graph add-to-concept` or `graph delete-node` where firmware's way on names `lifecycle seed-firmware`. That is the same error, on a path that needs the graph damaged first. This was read from the code; `rules check-brain` was not run on an install. They stay as they are here (open question 2).
- **`src/operations/rules/word-types-hold-concept-keys.js:129`** calls `isFirmwareNode` too, to say why `rules repair` leaves a node. A set-link node has no JSON, so the rule answers `no-json` for it before that choice is made (`:95`). It is under a protected path and doesn't change.
- **When the firmware folder leaves the repo,** `letterFiles` loses its source with `addresses`. The record on each node stays. What replaces both lists is for the decision on how firmware ships (open question 4).
- **Firmware reinstall required?** No. No firmware file changes.

## Measured

Without a stack, on 2026-12-10, in this branch's checkout:

- `buildTarget` over `firmware/active` (v1.0.0) with a made-up assistant key: no problems, 460 nodes, 22 with a `letter`, each with role `relationshipLetter`, `json: null`, a `z` tag naming `relationship`'s header, and `relationshipType` `IS_A_SUPERSET_OF`; 22 distinct triples; both ends of each at a target address; 22 `HAS_ELEMENT` links from `relationship`'s superset, one to each. The only other target nodes with no JSON are the 22 sets.
- `test/operations/lifecycle/seed-firmware-target.test.js:102` and `:287` hold the count and the 22 links; `seed-firmware.test.js:281-284` holds that a run leaves one such node for each set.

**On the build, 2026-12-10**, stack-free, as ADR 0089 measured: in the suites' own harness (`test/helpers/seedFirmwareFixtures.js`'s `runSeed`, the real catalog over the cypher engine), firmware v1.0.0 from `firmware/active` installed by `lifecycle seed-firmware` on an empty graph, then `graph list-misfits` with no concept from the owner's point of view, and `graph describe-node` of one set-link node. The same run was made on the story's tests commit, before the build, and on the build. Nothing here ran against Neo4j.

| | Before the build | With the build |
|---|---|---|
| top level: `judged` / `misfits` | 1 / 0 | 1 / 0 |
| top level: `notJudged.noJson`, and its entries | 22, 22 | 0, 0 |
| `firmware.judged` / `firmware.misfits` | 416 / 51 | 416 / 51 |
| `firmware.notJudged.noJson` | 22 | 44 |
| firmware's list: entries (`no-json` among them) | 73 (22) | 95 (44) |
| nodes whose name holds `IS_A_SUPERSET_OF`: top level / under `firmware` | 22 / 0 | 0 / 22 |
| calls a pass takes at `limit` 200 / 50 | 1 / 2 | 1 / 2 |
| `graph describe-node` of one: `node.firmware`, `provenance.origin` | false, `made-here` | true, `firmware` |

At `limit` 50 the first call stops `page-full` on firmware's list both times, and the two calls name what the one call at 200 names, to the same totals. The top level's one judged node with no misfit is the installed-firmware graph node, which no address mark takes. The figures match Consequences: the 22 set-link nodes moved to firmware's list, and the person's list lost them.

In the suite, `graph list-misfits` with no concept over LINKS (the whole-misfits seed with the 22 and their look-alikes) makes 42 reads before the build and 42 with it, and with the shape test it makes as many as over the same graph with every record taken off (FL11). FL17 holds the fresh install's figures above, worked out from the target: no `no-json` node at the top level, and `firmware.notJudged.noJson` twice the target's set count.

**WG1 on Neo4j 5.26, 2026-12-10.** The install itself wasn't run on Neo4j: that needs the tapestry image. A stock `neo4j:5.26` container (5.26.35, 768 MB heap) held a synthetic graph: one concept header and superset with 100,000 elements, each with three tags, and 500 of them (one in 200) with a record and the three letter tags. A whole pass of WG1 at `limit` 200, `$after` followed to the end (501 statements, 100,000 rows), was timed five times after two warm-up passes, alternating the statement before the build and with it, three rounds each:

| | Before the build | With the build |
|---|---|---|
| median of five passes, three rounds (ms) | 1,358 / 1,266 / 1,569 | 1,466 / 1,174 / 1,376 |
| database hits for one statement over all 100,000 (`PROFILE`) | 3,106,008 | 3,316,336 |
| rows with `relationshipLetter` true | (no column) | 500 |

The pass takes as long with the three columns as without, within the runs' spread. The database hits grow by about 7%: two property reads a node and the tag check on the 500 with a record. On a real instance the nodes with a record are the 460 or so the install left, so the tag check stays that small.

## Out of scope

- Any change under `src/firmware/`, `firmware/`, `src/operations/rules/`, to `docs/GRAPH_RULES.md` or to `src/operations/catalog/lifecycle/_seed.js`.
- The brain rules' way on for a set-link node.
- `graph delete-node`, `graph update-node` and the membership writes, which tell a firmware element by its file (`_elements.js:440-471`) and don't know a set-link node.
- Giving the 22 nodes JSON, or deciding whether `relationship`'s schema should judge them.
- A mark for a node firmware once installed and no longer lists.

## Open questions

1. **The wide reading.** This decision marks by the record only the nodes for firmware's set links. The wider rule, any node that carries the record, would also mark a node a later firmware dropped, and would need no folder. Whether it is wanted once firmware is installed from a file is open.
2. **The brain rules.** Seven readers under `src/operations/brain-rules/` choose a way on with `isFirmwareNode(address)` (Consequences). On a fresh install no set-link node reaches any of them, as read from the code; `rules check-brain` was not run on an install. Whether they move to `K.isFirmwareOwn`, each with two more columns in its judge read, is for a story of their own.
3. **The writes.** Whether `graph delete-node` and `graph update-node` should refuse a set-link node firmware installed, as they refuse a firmware element. Whether they take one today was not tried. Answered by ADR 0119 (story 119): delete-node took one on a fresh install, and update-node one that add-to-concept had given a json tag. Since story 110 (ADR 0110) delete-node refuses one because the installed-firmware list names it, and update-node refuses every call on one that the list makes an element of firmware's `relationship` concept, each with `firmware-node`.
4. **The file import.** ADR 0043 has firmware ship as pinned releases and its JSON leave the repo, and ADR 0069 Amendment 2 has a release installed by importing a graph file. That import must write each node's record itself and take none from a file it didn't check as a firmware release, or a stranger's file could mark a person's node. It also has to say what replaces `addresses` and `letterFiles`. Both are for the decision on how firmware ships.
5. **An address the target can name.** Option D stays open for the firmware's owner.

## Implementation notes

- **`src/operations/catalog/graph/_concepts.js`:** in `firmwareNodeAddresses`, build `letterFiles` from the same `target.nodes` (`n.letter && typeof n.file === 'string'`), in each of the three answers (no key, problems, built). Add `isFirmwareSetLink` and `isFirmwareOwn`, export both, and name them in the header comment's section for firmware's own nodes. A property is parsed in a `try`, and anything that isn't JSON of an object answers false.
- **`src/operations/catalog/graph/_walk.js`:** `reachedPageOf` returns the two columns and `relationshipLetter` (`letterColumn`). It is WG1, which only the whole-graph walk reads.
- **`src/operations/catalog/graph/_allMisfits.js`:** `isFirmwareOwn` at `:125` takes the row; `:199` passes it. The header comment's sentence on the mark changes with it.
- **`src/operations/catalog/graph/describe-node.js`:** calls `K.isFirmwareOwn({ address: facts.uuid, author: facts.author, cameFrom: row.cameFrom, installed: row.installed, relationshipLetter })` after its fields are read, `relationshipLetter` being `row.isSet !== true` and the node having each of `K.LETTER_TAGS` among the tags `fieldsPart` reads.
- **`test/helpers/wholeMisfitsGraph.js`:** a builder for a set-link node as the install leaves it: a random d-tag, the target's tags for one set-link node, the assistant as author, `cameFrom` and `installed` set as `test/helpers/describeNodeGraph.js:125-129` sets them on word's header.
- **ADR 0078** says the links' nodes aren't firmware's yet. Once this ADR is accepted, the story adds an Amendment section to ADR 0078 that points here and says its Decision 3's mark now takes these nodes, and marks its open question 6 answered by ADR 0095. Its text above the amendment stays.
