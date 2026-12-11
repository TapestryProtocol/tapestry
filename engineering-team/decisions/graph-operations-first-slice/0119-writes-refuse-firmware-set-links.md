# ADR 0119: graph delete-node and graph update-node refuse a set-link node firmware installed

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.md`
**Builds on:** ADR graph-operations-first-slice/0095 (the mark, Decisions 1 and 3, open question 3), 0026 (graph delete-node, Decisions 5 and 15), 0021 (graph update-node, Decision 4), ADR dlist-watchlist/0002 (a node kept beside, Decision 2)

## Context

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

**Options B and C.**

1. **The mark.** Both writes take a node for a set-link node firmware installed when `K.firmwareSetLinkOf` names a file. It holds exactly when `K.isFirmwareSetLink` holds for the node's author, `cameFrom` and `installed`, the node isn't labelled `Set`, and it has each of `K.LETTER_TAGS`, which is ADR 0095's mark. It answers `cameFrom.address`, the file of the node's set.
2. **graph delete-node.** At step 4, where it refuses a firmware element, `file` is `X.firmwareElementOf(uuid)`, or else `K.firmwareSetLinkOf`'s file. The refusal is the firmware element's: code `firmware-node`, status 409, input `node`, the same sentence with the node's label and that file. It follows `made-elsewhere` and comes before `not-an-element`, as it does for a firmware element.
3. **graph update-node.** It reads the node with U0 and takes its facts with `N.factsOf`, as delete-node does, in place of `N.whoseNode`, which makes the same read. Right after `made-elsewhere`, a set-link node is refused `firmware-node` whatever the call gives: a rename with `theirs`' words for a firmware element's rename, any other call, a `concept` the node isn't in among them, with the same opening and close and "the whole node is firmware's: its name, its tags and any JSON on it." (Option B). The file is the set's. The check comes before the concept is resolved, so a call naming another concept isn't refused `not-its-concept`, whose words point to add-to-concept.
4. **The words.** Both writes' `firmware-node` declarations, their descriptions, and the catalog's rows for them say that the node firmware installed for one of its sets' links is refused as its elements are, and the refusal names the set's file. No task id is added.
5. **What doesn't change.** `X.firmwareElementOf`, `K.isFirmwareNode`, `K.isFirmwareSetLink`, `M.keptIn` and every caller of each elsewhere. `graph add-to-concept` and the other membership writes (open question 1). Nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Consequences

- **On a fresh install** a person can't delete or change any of the 22 through these two writes. Both refusals name the set's file and `lifecycle seed-firmware`.
- **After add-to-concept** has written a json tag on one, update-node still refuses it, and so does delete-node. The json tag stays, and each seed-firmware run reports the node `kept` (Context 3). Whether a run with `take` takes the json tag off was not tried.
- **A call that changes nothing** on a set-link node is refused, where the same call on a firmware element answers `unchanged`. No caller needs that call.
- **A look-alike** (the same tags with no record, another author, a record naming another file, a `Set` with a set file's record, a record with none of the three tags) is the person's, and each write treats it as it did.
- **When firmware's nodes can't be told apart**, with no assistant key or a firmware folder that can't be read, `letterFiles` is empty and no set-link node is marked. With no key both writes refuse `not-installed` first. With an unreadable folder `firmwareElementOf` knows no element either, so delete-node takes a firmware element as it takes a set-link node. That is as it is today for elements.
- **One more read**, U1, only for a node that is the assistant's, carries a set-link file's whole record, and isn't a `Set`. Every other call makes the reads it made.
- **Firmware reinstall required?** No. No firmware file changes.

## Out of scope

- `graph add-to-concept` and `graph remove-from-concept` on a set-link node: `M.keptIn` takes it for the instance's own (open question 1).
- `graph delete-set` and the other writes that refuse firmware's nodes by address.
- The brain rules' way on for a set-link node (ADR 0095 open question 2).
- An instance installed before seed-firmware wrote records: its set-link nodes carry no record, and both writes take them as before until a seed-firmware run writes one (ADR 0095, Consequences).

## Open questions

1. **The membership writes.** `M.keptIn` answers `json-tag` for a set-link node, so `graph add-to-concept` writes a json tag on firmware's node, and a later seed-firmware run reports it `kept`. Whether keptIn should answer `beside` for one, which changes every reader of keptIn, is for a story of its own.
2. **One predicate.** Whether `X.firmwareElementOf` and `K.firmwareSetLinkOf` should become one question every write asks, with the file it answers, is left for when firmware ships as a file (ADR 0095 open question 4).

## Implementation notes

- **`src/operations/catalog/graph/_concepts.js`:** `firmwareSetLinkOf(read, key, node)` beside `isFirmwareSetLink`, exported, and named in the header comment's section for firmware's own nodes. It requires `_memberships.js` when called, since `_memberships.js` requires `_concepts.js` when it loads.
- **`delete-node.js`:** step 4's `file`, and the `firmware-node` declaration's `when` and the description's words.
- **`update-node.js`:** U0 and `N.factsOf` in step 3; `theirs` takes the set's file as a third argument and, with it and no rename, the middle words of Decision 3; the check after `made-elsewhere`; the declaration's `when` and the description's words.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`:** the `update-node` and `delete-node` rows.
