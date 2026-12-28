# ADR 0135: `graph promote-to-concept` rewrites the element's own node as a concept header

**Status:** Accepted (by the owner, 2026-12-27, "Approve ADR 0135", the added refusal `named-by-address` included)
**Date:** 2026-12-27
**Story:** `engineering-team/stories/graph-operations-first-slice/135-promote-an-element-to-a-concept.md`

## Context

Story 135 asks for an operation that turns one of the instance's own plain elements into a concept, in Neo4j only. The node must stay the same node: tapestryKey, name, author, memberships, fields and relationships (AC2). The owner chose changing the node in place.

**Orientation.** No local stack ran for this ADR. The concept shapes come from the code at 1785249 and from read-only answers of staging.brainstorm.world. The Tester re-checks them on a scratch stack.

**What an element and a concept header differ in.** From `graph describe-properties` on staging, *golden retriever* (element) and *irish setter* (concept and dog breed):

| | Element | Concept header |
|---|---|---|
| Labels | `ListItem` | `ListHeader`, `ConceptHeader` |
| `kind`, `uuid` | 39999, `39999:<SBA>:golden-retriever-87c03c61` | 39998, `39998:<SBA>:irish-setter` |
| Own tags | d, name, z, json | d, names, slug, concept-graph, description, z, json |
| JSON | `word`, `dogBreed` | `word`, `conceptHeader`, `dogBreed` |

**Facts from the code that shape the design:**

1. **The address can't stay.** Nothing is published, but code tells a concept by `kind` or address: about twenty reads in `src/api/normalize/index.js` (`h.kind IN [9998, 39998]`), `HEADER_ADDRESS` in `src/lib/explorerConceptGraph.js:97`, and create-concept's repeat test, `standingAt` (`_concepts.js`), which looks for `39998:<SBA>:<d>`.
2. **Only relationships and tapestryKeys survive an address change by themselves.** Text that holds the address doesn't: a graph element's `graph.nodes` lists `{ slug, uuid }` (`tapestryDraft.mjs:67`), and a tag can hold an address.
3. **create-concept writes all eight nodes itself** (`create-concept.js`, from `K.conceptNodes` to `K.alignPropertiesSet`). Nothing lets it take a header that is already there.
4. **A concept's names are lowercase.** `deriveAllNames` lowercases `oNames` (`conceptNames.js:115`), and create-concept names the header with it. An element keeps its case: "Holland Lop".
5. **A dry run can be the real call, rolled back.** `apply` answering `dryRun: true` makes the write path roll back and record nothing (`write.js` step 7).
6. **A header is already a good element.** add-to-concept takes headers, and a rename through update-concept follows a header's other sections (ADR 0049 Decision 7). `graph update-node` refuses a header.
7. **A set's stored member list takes a node's slug from its first section that has one** (`derivers/set.js`, `resolveSlug`). `conceptHeader` has none at its top level, so the list goes on saying `golden-retriever`.

## Options considered

### Option A: rewrite the node as the header, address included, and build the rest around it

The node's labels, kind, address, own tags and JSON become a header's. The other seven core nodes and the property nodes are made as create-concept makes them. Text of the instance's own that names the old address is changed in the same transaction.

Pros: every relationship and tapestryKey holds with no copying, and every reader that tells a concept by kind or address is right. Cons: it is the first operation to change a node's address, so old addresses in text have to be found.

### Option B: the same, but keep the `39999` address

Pros: no text to find. Cons: a concept header that the normalize reads skip, that the Explorer's picture draws as an element, and that create-concept doesn't recognise, so it would make a second concept of the same name. Each reader would need changing.

### Option C: make a new concept with create-concept, move the relationships and the tapestryKey to it, delete the old node

Pros: create-concept is used as it is. Cons: every relationship, property and tag relationship has to be copied, and one missed is lost without a word. It has Option A's address problem too.

## Decision

We chose **Option A**. It meets AC2 by not touching what must stay, and leaves no reader to change.

1. **The operation.** `graph promote-to-concept`, a write for the owner and admins: `node` (required), `plural`, `description` and `dryRun`. Outcomes: `promoted`, `already-concept`, `would-promote`. The answer gives the concept and its properties as create-concept does, the concepts the node is an element of with whether it fits each, `addressWas`, the nodes whose text was changed (`readdressed`), and `cacheOutOfDate` and `cacheNotRebuilt`.

2. **One builder, shared with create-concept.** The part of `create-concept.js` that writes the concept moves to `_makeConcept.js`, which takes an optional existing header. With none, it writes what it writes today. So a promoted concept can't drift from a created one, and later changes reach both.

3. **What the node becomes.**
   - Labels: `ListItem` goes; `ListHeader` and `ConceptHeader` come. `TapestryNode` stays.
   - `kind` 39998, and the address `K.freeD` gives for the name, as create-concept picks it.
   - JSON: the `word` block takes a header's slug, name and title and keeps its other fields. `wordTypes` keeps every value and gains `conceptHeader` after `word`. `conceptHeader` is added. Every other section stays as it was.
   - Tags: `d` and `json` take their new values. `name` is replaced by `names`, `slug` and `concept-graph`, and by `description` when one is given. The `z` and `n` tags stay, since they say its memberships.
   - tapestryKey, author, `created_at`, marked-field copies and every relationship stay.

4. **The name keeps its case.** The node's `name` and `tapestryValue` stay "Holland Lop" (AC2). `conceptHeader.oNames` and the `names` tag are lowercase, as every concept's are (AC1). A later rename through update-concept must still move the node's name, though its case differs from `oNames`; the rename rule is changed if it doesn't.

5. **Text that names the old address follows it.** In the same transaction, each json tag, `tapestryOwnSections` and tag value of the instance's own nodes that holds the old address as a whole string takes the new one. A node with a letter that is changed so is reported as differing from its letter. Where the address stands in text this can't safely change (another author's node, JSON kept in the LMDB, JSON that doesn't parse, or inside a longer text), the call is refused `named-by-address`, naming the nodes. The installed-firmware list isn't scanned. **This refusal is an addition to the story's AC4.** Without it, AC2 would be broken without a word.

6. **What it refuses** (AC4), in this order, before anything is written:

   | Case | Code |
   |---|---|
   | No such node | `unknown-node` |
   | A person node, a placeholder, or another author's node | `person-node`, `placeholder-node`, `not-own-node` |
   | A firmware node, whatever the firmware safety switch says | `firmware-node` |
   | A set, a concept's part, an Atom or a graph rule, by `X.changedElsewhere`, or a node with a concept's own wiring | `made-elsewhere` |
   | A tag, or a node in no concept | `not-an-element` |
   | A node with a letter | `has-letter` |
   | A node with Atoms | `has-atoms` |
   | A name or plural a concept can't have; a description likewise | `bad-name`, `bad-description` |
   | Another of the instance's concepts holds the key, or stands where the name would put this one | `key-in-use`, with `holder` |
   | JSON that can't be read, or that already has a `conceptHeader` section | `unreadable-json` |
   | The JSON fits one of its concepts before and wouldn't after | `invalid-fields` |
   | Decision 5's | `named-by-address` |

   Firmware missing, and no free address, are refused as create-concept refuses them. A node that already is one of the instance's own concept headers answers `already-concept`, with any `plural` or `description` given that differs in `differs`.

7. **Locks.** The concept lock first (`K.lock`), as every concept write takes it, then the node, then its concepts' headers in tapestryKey order, as delete-node does. Every read that decides the call comes after them. add-to-concept's `lockOrder` reads a node's labels before it locks, and its comment says labels never change; now they can. It reads the node again after the lock, so its answer stays right. At worst Neo4j sees a deadlock and the write path's retry settles it. The comment is corrected.

8. **The dry run is the real call, rolled back.** It therefore gives the real call's refusals. It answers null for the tapestryKeys of nodes that were not kept. `graph batch` doesn't take the operation.

9. **The change entry** holds, in order: `element-promoted` (the node, with its labels, properties and tags as they were, and what they became); create-concept's `concept-created` and `property-added`; and `address-followed` for each node Decision 5 changed, with the old and new values. `element-promoted` and `address-followed` name their node in `node`, so the owner's protected concepts hold this write as they hold any other.

10. **Stored JSON is brought up to date after the commit** (AC5), through `refreshedList`: the promoted node and the nodes made, in create-concept's order, then the nodes Decision 5 changed, then each set that directly holds the promoted node, *concept header*'s superset among them. Sets go last because their lists read their members' stored JSON. Any not rebuilt is named in `cacheNotRebuilt`.

## Consequences

- Any plain element can be given elements of its own without breaking a `tapestry:<key>` that names it, which the ENUMERATES design relies on.
- **A promoted node's own fields can't be edited with `graph update-node`,** which refuses concept headers. *Irish setter* is the same today. Changing a promoted breed's `dogBreed` fields takes remove-from-concept and add-to-concept until update-node takes headers. That is a follow-up.
- `graph delete-concept` is then what deletes the node. No operation turns it back; the entry holds what it was.
- A node's address can change for the first time. Anyone who wrote the old one down outside the graph finds nothing at it; the tapestryKey still works.
- Decision 5's scan reads every json tag of the graph once per call. Promotion is rare, so that is accepted. The Tester measures it on a graph of david.tapestry.ninja's size.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- `src/operations/catalog/graph/promote-to-concept.js`: the declaration, `apply` and `afterCommit`. The loader finds it; the route and the CLI command follow from it.
- `src/operations/catalog/graph/_makeConcept.js`: `makeConcept(tx, read, { built, tree, supersets, inst, createdAt, header })`, moved from `create-concept.js`, and `afterCommit`'s Properties Set order. `create-concept.js` calls it, and its statements and answers don't change.
- `src/operations/catalog/graph/_eventless.js`: `becomeHeader(tx, key, …)`, which swaps the labels, kind, address and tags. Labels come from `LABELS`, never from input.
- `src/operations/catalog/graph/_readdress.js`: Decision 5's scan and rewrite, with addresses passed as parameters.
- Reuse: `N.whoseNode`, `N.refuseUnlessOwn`, `X.changedElsewhere`, `X.firmwareElementOf`, `A.atomized`, `M.jsonOf`, `K.keyHolder`, `K.repeatOf`, `K.freeD`, `P.planNewTree`, `Sch.fits`, `F.mapNodes`, `RF.refreshedList`.
- `_memberships.js`: `lockOrder`'s comment. `_concepts.js`: the rename rule, only if Decision 4 needs it.
- Docs: a row and the "At a glance" line in `docs/GRAPH_OPERATIONS_CATALOG.md`, the operations table in `clients/cli/skill/SKILL.md`, and BIBLE §11's API table.
- Phase 3 owns the changes to existing suites, `test/operations/catalog-counts.test.js` among them.

## Out of scope

- Making a concept an element again, promoting published or reduced nodes, and an Explorer button.
- Letting `graph update-node` edit a header's other sections.
- Putting the new superset under another concept's, which `graph link-set` does.

## Amendment 1 (2026-12-27; approved by the owner, "Approve both amendments and start the review")

Decision 5's list of text the call can't safely change gains one case: a node of firmware's own that names the old address. A firmware reinstall would write its text again as it was, and with firmware safety on no write may change it. The call is refused `named-by-address`, naming it. No firmware file names an element an owner made, so this is only for one edited by hand.

## Amendment 2 (2026-12-27, after the review's first round; approved by the owner, "Approve both amendments and start the second review")

- **Decision 7 gains the nodes Decision 5 changes.** They are found, locked in tapestryKey order after the headers, and read again until no new one turns up. An edit another call saves meanwhile is kept. An edit and a promotion that each wait for the other are a deadlock, which Neo4j ends and the write path tries again.
- **Decision 5 covers the promoted node's own `tapestryOwnSections`,** as it does any other node's.
- **A correction:** Option A does not leave "no reader to change". Three older counts take only elements labelled `NostrEvent` or `ListItem`, so a promoted node leaves its concept's count there, as any concept header with no event does today. The graph operations and the Explorer count it. OPEN.md row `2026-12-27-old-counts-miss-header-elements` holds the fix, which is not part of this story.

## Amendment 3 (2026-12-27, after the review's second round; approved by the owner 2026-12-28, "Approve & review again")

- **Decision 6, "fits before":** an element with no event has no `graphContext`, so against *word* it is only waiting for that. If all the rest fits, it counts as fitting before, and a promotion that would break it is refused `invalid-fields`.
- **Decision 5, what counts as naming the address:** a letter or `_` right before the address no longer hides it. A digit there still makes it another address, and so does a letter, a digit, `_`, `~` or `-` and more right after it.
- **What Decision 7's locks can't cover:** a node that starts naming the old address after the last scan keeps it. Neo4j has no lock for that. The tapestryKey still works.
- **Corrections:** the scan runs once when no node names the address and at least twice when one does, not "once per call"; each takes about a quarter of a second or less over 100,000 nodes. And more than three older readers leave a promoted node out of their count; the OPEN.md row says how to find them.
