# ADR 0119: graph delete-node and graph update-node refuse a set-link node firmware installed

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.md`
**Builds on:** ADR graph-operations-first-slice/0110 (firmware made, read from the installed-firmware list; Decisions 1 to 3, 5 and 6), 0095 (the set-link node, open question 3), 0026 (graph delete-node, Decisions 5 and 15), 0021 (graph update-node, Decision 4), ADR dlist-watchlist/0002 (a node kept beside, Decision 2)

## Context

Items 1 to 6 are as found on 2026-12-10, before story 110 merged. The Amendment says what changed.

1. **The node.** For each set file, firmware installs the set and a node that carries the link from the set's parent to it, with `nodeFrom`, `nodeTo` and `relationshipType` tags, at a random d-tag. ADR 0095 calls it a set-link node. Firmware v1.0.0 has 22. Each is an element of `relationship`, has no JSON, and carries the install record `lifecycle seed-firmware` writes: `cameFrom`, naming its set's file, and `installed`. `K.isFirmwareSetLink` (`_concepts.js`) tells one by its shape, its author and that record.
2. **How the two writes tell a firmware node today.** `graph delete-node` refuses `firmware-node` when `X.firmwareElementOf(uuid)` names a file (`delete-node.js`, step 4), and `graph update-node` when the node is kept beside and that function names a file, or the node is the instance's own and kept beside (`update-node.js`, `theirs`). `firmwareElementOf` knows element files alone, by the address install gives each. A set-link node's address is random, so neither write takes it for firmware's.
3. **What each did, tried on 2026-12-10.** Stack-free, in `test/helpers/seedFirmwareFixtures.js`'s harness: the real catalog over the cypher engine, firmware v1.0.0 from `firmware/active` installed by `lifecycle seed-firmware` on an empty graph, then the writes from the owner's point of view, then a second seed-firmware run.
   - `graph delete-node` of a set-link node answers 200 `deleted`. Of two, both go. The next seed-firmware run answers `added` 2: it makes each again at a new random address.
   - `graph update-node` of one, with `name`, with `description`, and with `fields`, answers 409 `unreadable-json`, "it has no json tag". It takes none, but says nothing of firmware.
   - `graph add-to-concept` of one to `relationship` answers 200 `added`, `kept: 'json-tag'`: since `M.keptIn` takes the node for the instance's own, it writes a json tag on it. After that, `graph update-node` with `description` and `tolerate` answers 200 `updated`, and with `name` and no `tolerate` 400 `invalid-fields` (relationship's schema wants `nodeFrom`, `relationshipType` and `nodeTo` in the section). The next seed-firmware run answers `kept` 1, naming the node and its `json` part as differing from the source.
   So delete-node takes a set-link node on a fresh install, and update-node takes one once add-to-concept has given it a json tag. In both cases the next `lifecycle seed-firmware` run reports or rewrites it.
4. **What a firmware element gets from update-node.** A firmware element is kept beside (ADR dlist-watchlist/0002). A rename is refused `firmware-node`. A change to a section its file holds is refused `firmware-node`. A change to a section neither its file nor the owner's own sections beside it hold is refused `no-section`, whose words point to `graph add-to-concept`. A change to a section the owner keeps beside it is made there, in `tapestryOwnSections`.
5. **What the next seed-firmware run compares.** A set-link node's parts are its name, its tags and its JSON (none), as the `kept` entry in item 3 shows. `tapestryOwnSections` is no part of it.
6. **Not tried on Neo4j.** An install on Neo4j needs the tapestry image, which isn't built for this story. The harness runs the real catalog and the real seed-firmware over the cypher engine, as ADR 0095's Measured did.

## Options considered

### For graph update-node

**Option A. Treat a set-link node as kept beside, as a firmware element is.** A rename is refused `firmware-node`. A section change finds no section in the node's JSON and none beside it, so it is refused `no-section`, which tells the caller to use `graph add-to-concept`. That write keeps the section in the node's json tag (item 3), so the caller's next update-node is refused `firmware-node`, and the json tag add-to-concept wrote is left on firmware's node. It mirrors item 4 to the letter and sends the caller through a write that changes firmware's node.

**Option B. Refuse every call on a set-link node with `firmware-node`.** Firmware's definition holds the whole node (item 5), and nothing keeps a section beside it, so there is nothing of the owner's to change. A rename gets the words a firmware element's rename gets. Any other call gets the same opening and close, with "the whole node is firmware's: its name, its tags and any JSON on it." in the middle, and no word of a section kept beside, which a set-link node never has. The middle holds on a fresh install, where the node has no JSON, and after add-to-concept has written some. A call that gives only the name the node has is refused too, where a firmware element answers `unchanged`.

### For both writes, how a write tells one

**Option C. A helper over the node already read.** `K.firmwareSetLinkOf(read, key, node)` takes the node as U0 reads it (its properties and `_labels`), answers null when it is labelled `Set` or `K.isFirmwareSetLink` fails for its author and record with the letter test taken as passed, and only then reads its tags with `_memberships.js`'s U1 to check the three letter tags. It answers the set's file from `cameFrom`, or null. A node with no record costs no read.

**Option D. Read the tags first, always.** One more read on every call of both writes, for every node.

## Decision

**Options B and C**, Option C's mark taken from the installed-firmware list since story 110 (Amendment).

1. **The mark.** `graph update-node` takes a node for one firmware installed for a set link when `K.firmwareSetLinkOf(address)` answers. It answers the list's address when the reader's state is `listed`, the list names the node, and the list makes it an element of firmware's `relationship` concept: a `HAS_ELEMENT` the list names runs into it from a set, and that set is the one `relationship`'s header points to by the list's `IS_THE_CONCEPT_FOR`, or sits below it by the list's `IS_A_SUPERSET_OF`. It answers null otherwise, and in every other state. It reads the reader's snapshot and runs no statement. The node's tags, labels and install record play no part.
2. **graph delete-node.** No change. Since story 110 it refuses `firmware-node` for any node the list names (`X.firmwareElementOf`, ADR 0110 Decision 3), a set-link node among them, in a firmware element's words with the node's label and the list's address. It follows `made-elsewhere` and comes before `not-an-element`.
3. **graph update-node.** Right after `made-elsewhere` and the rename check, a set-link node is refused `firmware-node` whatever the call gives: a rename with a firmware element's rename words (the node is kept beside, so the rename check refuses it first), any other call, a `concept` the node isn't in among them, with the same opening and close and "the whole node is firmware's: its name, its tags and any JSON on it." (Option B). The check comes before the concept is resolved and before the JSON is read, so a call naming another concept isn't refused `not-its-concept`, and no call reaches `no-section`, whose words point to add-to-concept. A rename keeps a firmware element's rename words, which close on update-node changing only a section kept beside a node, never its name: every node the list names gets the one rename refusal, and the words say what the rename can't do. The whole-node words go to the calls whose element words would offer a section kept beside (review 119 round 2, finding 3, left for the owner).
4. **The words.** Both writes' `firmware-node` declarations, their descriptions, and the catalog's rows for them say that the node firmware installed for one of its sets' links is refused, and that the list names it. No task id is added.
5. **What doesn't change.** `X.firmwareElementOf`, `K.isFirmwareNode`, `K.isFirmwareSetLink` (false, ADR 0110 Decision 2), `M.keptIn` and every caller of each elsewhere. `graph add-to-concept` and the other membership writes (open question 1). Nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Consequences

- **On a fresh install** a person can't delete or change any of the 22 through these two writes. Both refusals name the installed-firmware list and `lifecycle seed-firmware`.
- **After add-to-concept** has made one an element of `relationship`, which since story 110 keeps the section beside the node in `tapestryOwnSections`, update-node still refuses every call, and delete-node refuses it. The section kept beside stays, and a seed-firmware run finds every node `unchanged`. So update-node won't change a section the owner keeps beside a set-link node, where it changes one kept beside a firmware element (open question 1).
- **A call that changes nothing** on a set-link node is refused, where the same call on a firmware element answers `unchanged`. No caller needs that call.
- **A look-alike** (the same tags with no record, another author, a record naming another file, a `Set` with a set file's record, a record with none of the three tags, the owner's key) is a node the list doesn't name, so it is the person's, and each write treats it as it did.
- **When firmware's own can't be told apart.** With firmware in the graph and no list, `callOperation` refuses every write of the graph group `firmware-unlisted` (ADR 0110 Decision 6). With nothing read, every node under the assistant is taken for firmware's and kept beside (ADR 0110 Decision 5), so update-node refuses a rename and a section firmware may hold, as for any such node; `firmwareSetLinkOf` answers null there. With no assistant key both writes refuse `not-installed` first.
- **No read.** The mark runs no statement, so each write makes the reads it made before story 119, and a refused update-node makes the reads of a refused rename.
- **The mark follows the list.** A firmware whose `relationship` concept ships elements of its own, which no firmware does today, would have update-node refuse every call on those too. A set-link node a seed-firmware run found blocked isn't listed, so it is the person's.
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- `graph add-to-concept` and `graph remove-from-concept` on a set-link node: `M.keptIn` takes it for the instance's own (open question 1).
- `graph delete-set` and the other writes that refuse firmware's nodes by address.
- The brain rules' way on for a set-link node (ADR 0095 open question 2).
- An instance with no installed-firmware list: ADR 0110's migration writes one, and until then every write is refused `firmware-unlisted`.

## Open questions

1. **The membership writes, and a section kept beside a set-link node.** Before story 110, `M.keptIn` answered `json-tag` for a set-link node, so `graph add-to-concept` wrote a json tag on firmware's node, and a later seed-firmware run reported it `kept`. Since story 110 `keptIn` answers `beside` for any node the list names, so add-to-concept keeps the section in `tapestryOwnSections`, writes nothing firmware's run compares, and the next run finds the node `unchanged` (WR4). That part is settled. Still open: add-to-concept takes a set-link node at all, and update-node then refuses to change the section it kept, where it changes one kept beside a firmware element. Whether add-to-concept should refuse a set-link node, or update-node change the owner's section beside one (Option A, which is what staging did after story 110), is for a story of its own. `graph remove-from-concept` on such a section was not tried.
2. **One predicate.** Whether `X.firmwareElementOf` and `K.firmwareSetLinkOf` should become one question every write asks is left for when firmware ships as a file (ADR 0095 open question 4, ADR 0110 Decision 9).

## Implementation notes

- **`src/operations/catalog/graph/_concepts.js`:** `firmwareSetLinkOf(address)` beside `isFirmwareSetLink`, exported, and named in the header comment's section for firmware's own nodes. It requires the reader when called, as its neighbours do.
- **`delete-node.js`:** the `firmware-node` declaration's `when` and the description's words.
- **`update-node.js`:** `theirs` takes `{ whole }` and, with it, the middle words of Decision 3; the check after the rename check; the declaration's `when`, the description's words and the header comment.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** the `update-node` and `delete-node` rows.

## Amendment (2026-12-11, after story 110)

Story 110 (ADR 0110) merged into staging after this ADR was written. Firmware's own nodes are now those the installed-firmware list names. `K.isFirmwareSetLink` answers false, since the list names a set link's node by the address it has in the graph, and `firmwareElementOf` answers the list's address for every node the list names. Over a fresh seed-firmware install in the suites' harness, on staging at `dac6b53bd`, for a set-link node:

- `graph delete-node`: 409 `firmware-node`, through the list. Decision 2 as first written is done by story 110, and its own check went in the merge.
- `graph update-node` with a new name: 409 `firmware-node`.
- `graph update-node` with a description: 409 `no-section`, whose words point to `graph add-to-concept`.
- `graph add-to-concept` to `relationship` with `tolerate`: 200 `added`, `kept: 'beside'`. Then `graph update-node` with a description and `tolerate`: 200 `updated`, in the section kept beside. Then `graph delete-node`: 409 `firmware-node`.
- A following seed-firmware run: `unchanged` 460.

So staging treats a set-link node as Option A does, and the gap this story closed was open again for update-node.

What changed here:

- **Decision 1 rests on the list.** As first written, `K.firmwareSetLinkOf(read, key, node)` took ADR 0095's shape mark: the node's author and install record through `K.isFirmwareSetLink`, no `Set` label, and the three letter tags read with U1. With `isFirmwareSetLink` false that mark holds for nothing, and ADR 0110 Context 6 says firmware's nodes can't be told by shape. So `firmwareSetLinkOf(address)` now asks the list. The list records no kind for a node it names, only its address and name, but it names the relationships the run made. For each of v1.0.0's 22 set-link nodes it names a `HAS_ELEMENT` from `relationship-superset`, and that superset holds nothing else. Firmware's `relationship` concept has no element files. So "the list makes it an element of firmware's relationship concept" picks out exactly the 22, needs no read, and is the smallest choice ADR 0110 leaves open: ADR 0110 says how to tell firmware's nodes from the owner's, not one of firmware's from another. The climb through the list's sets below the superset is there because firmware places elements of other concepts in sets that way (ADR 0110 Decision 3, `_memberships.js`), though no set link sits in one today.
- **Decision 2 has nothing left to add,** and delete-node's code is staging's.
- **Decision 3 keeps its words and moves.** update-node reads its node with `N.whoseNode` again, as on staging. The check sits after the rename check, which refuses a set-link node's rename first now that it is kept beside.
- **Consequences** drop the U1 read, the install record and the unreadable firmware folder, and gain the state with no list.
- **Open question 1** is half settled by story 110, and its rest is reworded.

The suites follow in `test/operations/graph/writes-refuse-set-links.test.js`: WR1 and WR3 are now guards, WR4 sees `kept: 'beside'` and a seed run after it, WR6 tests the new mark over the list, edited lists and the states with no list, and WR8 holds that the mark reads nothing.
