# ADR 0127: Each concept's Properties Set is a real set

**Status:** Accepted (the owner, 2026-12-12: open questions 1 to 3 answered as recommended)
**Date:** 2026-12-12
**Story:** `engineering-team/stories/graph-operations-first-slice/127-properties-set-is-a-real-set.md`
**Builds on:** ADR graph-operations-first-slice/0016 (create-concept's wiring and memberships), 0017 (delete-concept and delete-set), 0018 (the property writes: one `commit` for every write to a concept's tree), 0028 (link-set and unlink-set), 0037 (lifecycle seed-firmware: what it rewrites and what it leaves), 0061 (R6), 0101 (unlink-set refuses by R6), 0104 (create-concept's link under word's superset, and the migration `word-over-concepts`, whose shape this one follows); ADR graph-operations-foundation/0003 (the migrations)

## Context

1. **The node today.** Every concept has a Properties Set: d-tag `<slug>-properties`, named "the set of properties for the concept of …", `wordTypes` `["word", "set", "propertiesSet"]`. `graph create-concept` and firmware both build it through `K.conceptNodes`, where `CORE.properties` has `label: null` (`src/operations/catalog/graph/_concepts.js:38`). So it is labelled `ListItem` (and `NostrEvent`, `TapestryNode`) and never `Set`. Its only membership is properties-set (`MEMBERSHIPS.properties`, `:55`). Its only links are `HAS_ELEMENT` from properties-set's superset and `IS_THE_PROPERTIES_SET_FOR` to its header. This was read on david.tapestry.ninja on 2026-12-12 for node type's Properties Set. Import already labels one `Set` when it comes in a letter, from its `wordTypes` (`import/_letters.js:51`, `:171`).
2. **Why it fails.** The derive step picks a deriver by label (`src/lib/tapestry-derive.js`, `labelPriority`), so it builds this node with the word deriver. That deriver writes no `elements`, `childSets` or `parentSets`. Firmware 1.0.0's word schema keeps one conditional: when `word.wordTypes` contains `set`, `graphContext` requires those three (`firmware/versions/v1.0.0/concepts/word/json-schema.json`, `allOf[0]`). So every Properties Set's entry fails word's schema: 92 of the 506 failing entries on david.tapestry.ninja on 2026-12-12.
3. **How a concept's properties are linked today.** A property node is labelled `ListItem` and `Property`. It reaches its parent by `IS_A_PROPERTY_OF`, and is a direct `HAS_ELEMENT` element of property's superset (`_properties.js:836-840`, inside `commit`). The concept's property tree on david.tapestry.ninja, measured 2026-12-12:
   - each concept's primary property `IS_A_PROPERTY_OF` the concept's JSON schema node, and is an element of property's superset and of primary-property's superset;
   - 378 properties `IS_A_PROPERTY_OF` a primary property directly;
   - 60 more `IS_A_PROPERTY_OF` another property, a nested field;
   - 51 concepts have 3 to 22 properties below their primary property, and 47 have none.

   No node gathers one concept's properties today. `load` already reads each concept's Properties Set (`_properties.js:636`, `propertiesSet` in its answer) and puts it in the property tree graph's JSON, with no link.
4. **Where properties are written.** Every write that adds or removes a property node goes through `commit` (`_properties.js`): add-property, update-property, remove-property, set-schema, and the catching up of Decision 6 of ADR 0018. It refuses a firmware concept (`firmware-concept`, `:646`) and another author's (`not-own-concept`, `:645`). A removed property is deleted with `DETACH DELETE` (`NODE_DELETE`), so every link to it goes with it.
5. **What reads a `Set`.** A sweep of `src/`, `ui/src/` and `clients/` (2026-12-12) found these readers. Nothing in it changes until a node has the label or the new links.
   - **The derive step.** `pickDeriver` takes the set deriver for `Set` (priority 3) over `ListItem` (1). The set deriver (`src/lib/derivers/set.js:107-114`) overwrites `word.wordTypes` with `['word', 'set']` (or with `superset` too), dropping `propertiesSet` from the cached copy. ADR 0047 Context 5 noted it. `graphContext` gets `elements` (direct, indirect), `childSets` and `parentSets`. Each property's own entry gains the Properties Set in `elementOf`. Property's superset's entry gains each Properties Set in `childSets`.
   - **The brain rules.** R6 (`src/operations/brain-rules/r6.js`) judges a node that starts a `HAS_ELEMENT` or `IS_A_SUPERSET_OF` link. It holds when the node is a concept's superset, or below one by `IS_A_SUPERSET_OF`, whatever its labels. R9 judges the end of an `IS_A_SUPERSET_OF` link. R5 and the rest change only their wording (`_sorts.wayOf`).
   - **set-has-a-parent** (`src/operations/rules/set-has-a-parent.js:33`) is label-gated. It is retired from `rules check` but still in seed-firmware's `SEED_RULES` (`_seed.js:743`). A `Set` with no superset parent would be a finding of the next seed-firmware run.
   - **The set writes.** `S.kindOf` (`_sets.js:157`) answers `set` for a `Set`. So create-set's parent, link-set's and unlink-set's `set` and `parent`, `whereTo` (`_elements.js:285`) and move-element's `from` and `to` would accept a Properties Set. Writes of an element into one are refused already (property is made elsewhere).
   - **delete-set** still refuses one (`delete-set.js:32-34`: a concept's core node, and `wiredAsCore`).
   - **delete-concept** (`_removal.js`) deletes the node with its new links. They stay inside the delete. Its count of relationships rises by the concept's properties plus one, against `TOO_MANY`.
   - **The reads.**
     - describe-node: `kind` becomes `set`, and `partOf` gains the property concept, as set.
     - resolve and search: `kind` is `set`.
     - describe-concept, list-sets and list-concepts' `counts.sets`: the property concept (and word) has one more set for each concept.
     - list-elements: `set=<a Properties Set>` works where it was refused `not-a-set`. With `withSets`, each property lists its Properties Set.
     - list-concept-relationships for property: the new rows.
     - Element counts don't change: every walk takes each node once.
   - **Export.** A Properties Set's letter gains an `s` tag naming property's superset (`export/_letters.js:132`, `:153`), and its rank in the send order moves from 3 to 2 (`_scope.js:308`). Letters carry no `HAS_ELEMENT`, so a property's membership in its Properties Set doesn't travel.
   - **The UI.** The Explorer and the concept pages read through the operations above, so property's set count grows. SetDetail and OrganizationView render a Properties Set as a set.
   - **The protected-concept guard** (`src/operations/protected.js:121`). A protected property concept would cover every Properties Set.
   - **The old routes.** The Health Audit's superset-link check (`src/api/audit/index.js:176`) passes once the node is a `Set`.
6. **Firmware's own concepts.** `src/firmware/target.js:298` builds each firmware concept's nodes with `K.conceptNodes` and copies each node's labels from it (`:311`). It writes its own `HAS_ELEMENT` memberships (`MEMBER_OF`) and doesn't read `conceptNodes`' `under`. So a change to `CORE.properties.label` would change firmware's target: a fresh install would label 44 Properties Sets `Set` with no parent, and set-has-a-parent would report each one.
   - seed-firmware's `rewrite` adds labels and never takes one away (`_seed.js:519-525`). A node's labels aren't in its content digest (Decision 6 of ADR 0037).
   - A relationship between two firmware nodes that the target doesn't make, and the last install didn't list, is kept as `others` (`_seed.js:445`).
   - So a label and links that a migration adds to firmware's Properties Sets survive every seed-firmware run.
   - The old install (`POST /api/firmware/install`, `src/firmware/install.js:801-891`) prunes, for each firmware concept with a manifest, a direct `HAS_ELEMENT` from its superset to an element it also reaches through a set. Property has a manifest, so a run of that route would take out property's superset's direct link to each property that a Properties Set under it holds.
7. **What may not change in this epic** without the owner's word: `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `lifecycle/_seed.js`. This design changes none of them. The derive step's set deriver (`src/lib/derivers/set.js`) is outside that list.
8. **The migrations.** The four entries of `lifecycle/_migrations.js` each give `{ name, summary, requires, plan, apply, describe }`. `plan` only reads, and `lifecycle status` calls it on every call. Whether one is applied is read from the graph each time. `word-over-concepts` (ADR 0104 Decision 12) is the nearest precedent: it links supersets in batches of 500, locking them first.
9. **Line numbers** were read at `4a3b204eb` (staging, 2026-12-12).

## Options considered

### The shape of the fix

**Option A. A real set** (P-213, the owner's choice of 2026-12-12). The Properties Set is labelled `Set`. It goes under property's superset by `IS_A_SUPERSET_OF`, so R6 finds it on a class thread. It holds the concept's properties by `HAS_ELEMENT`. The set deriver then builds its entry with real elements and parents.
- For: the graph says what the node's word types already claim. One read lists a concept's properties. The protocol draft's "Collection of all properties" becomes true.
- Against: it touches create-concept, every property write, a migration, and each reader in Context 5.

**Option B. Build these nodes with the set deriver, unchanged in the graph** (P-157's smallest shape). The entry passes, but its `elements` are empty and its `parentSets` name nothing. It records that a set holds nothing, which isn't so.

**Option C. Ask word's set conditional only of nodes labelled `Set`.** It changes firmware's word schema, a firmware change, and leaves the node claiming to be a set it isn't.

A is the owner's choice, accepted with P-213, and this ADR designs it. B and C are kept here as the alternatives it was weighed against.

### Open question 1: does a property move into its Properties Set, or sit in both?

**Option 1a. Both.** A property stays a direct element of property's superset, as `commit` writes it today, and is also an element of its concept's Properties Set.
- No reader of property's direct elements changes, and no existing link is deleted.
- A second way down to a node breaks no rule (the engine's case W7, ADR 0104 Context 4).
- The old install's prune (Context 6) would later take out the direct link for every property a Properties Set holds. That leaves 1b's shape, and every property is still an instance of property. Both shapes therefore have to read as right.

**Option 1b. Move.** A property is an element of its Properties Set only, and the migration deletes each direct link from property's superset.
- It is the shape firmware's prune converges on.
- But it deletes several hundred links on every instance, of which 438 are on david.tapestry.ninja.
- A property whose concept has no Properties Set would be left in no set of property's.
- Every write that makes a property would have to find the set before it could make the node an instance of property.

**Recommended: 1a.** It deletes nothing and keeps every current reader as it is. The checks in this design read the Properties Set's own links only, so a graph the old route pruned into 1b's shape reads as right too.

### Open question 2: is the primary property an element of its own Properties Set?

**Option 2a. Yes.** The Properties Set holds the primary property and every property below it.
- The primary property is a property: it is labelled `Property`, is an element of property's superset, and is the root of the property tree.
- The property tree graph already counts it.
- Every concept's Properties Set then holds at least one element, firmware's 44 included. Firmware makes no property beyond the primary one, so without it those 44 would stay empty sets.

**Option 2b. No.** The set holds the properties below the primary property only. That matches the wording "those reaching its primary property". But 47 concepts on david.tapestry.ninja would have an empty Properties Set, and a reader wanting the whole tree would read two places.

**Recommended: 2a.**

### Open question 3: what else changes once these nodes carry `Set`

Every reader in Context 5 was weighed. Most need no change: the counts and kinds they report become true. The ones that do need a change follow.

- **The set writes.** As the code stands, a Properties Set could be given a child set (create-set's `parent`), linked under a second parent, taken out from under property's superset, or named in move-element.
  - A child set's elements would become instances of property, and a second parent would make every one of the concept's properties an instance of that parent's concept.
  - The set's links belong to its concept's property writes, as word's link to a concept belongs to create-concept (ADR 0104 Decision 9).
  - So these writes refuse a Properties Set, with one new refusal, `properties-set`.
- **The set deriver.** It keeps the node's own word types, so `propertiesSet` stays in the cached copy (Decision 7).
- **Firmware's target is not changed** (Decision 5). Firmware's concepts get the change from the migration on an instance, and go out in the firmware export.

Everything else in Context 5 is left as the code stands, and the Consequences list it.

## Decision

We chose **Option A**, with **1a** (both) and **2a** (the primary property is an element). The owner ruled on 2026-12-12 that the three open questions are answered as recommended.

1. **What "a real Properties Set" means.** For a concept whose header is keyed `h`, its Properties Set `ps` (the node whose `IS_THE_PROPERTIES_SET_FOR` link ends at `h`) is *in line* when all three of these hold:
   - (a) `ps` carries the label `Set`;
   - (b) an `IS_A_SUPERSET_OF` link (`K.rel().PROP`) runs to `ps` directly from property's superset, the superset of the concept at `K.firmwareUuid('property')`;
   - (c) a `HAS_ELEMENT` link (`K.rel().TERM`) runs from `ps` to each node of the concept's property tree. The tree is the concept's primary property (`IS_THE_PRIMARY_PROPERTY_FOR` → `h`, labelled `Property`) and every `Property` that reaches it by `IS_A_PROPERTY_OF`, as `TREE_KEYS` reads it (`_properties.js:486`, the same depth).

   A `HAS_ELEMENT` from `ps` to a node outside the tree is an *extra*. Extras are reported and never deleted (BIBLE §30).

   One helper, `K.alignPropertiesSet(tx, read, { header, propertiesSet, propertySuperset })` in `_concepts.js`, makes a concept's Properties Set in line. It merges the label, the parent link and each missing element link. Called a second time it writes nothing. It answers `{ labelled, linked, elementsAdded, extras }`. A reader, `K.propertiesSetState(read, …)`, answers what is missing without writing. create-concept, `commit` and the migration all use these two.
2. **create-concept** makes the new concept's Properties Set in line, in its transaction under the concept lock, after its memberships and word's link:
   - the label `Set`;
   - the link from `supersets.property` (property is among the twelve firmware concepts it reads, `FIRMWARE_SLUGS`);
   - the element link to the new primary property.

   `conceptNodes` keeps `CORE.properties.label: null` (Decision 5). It answers a new field, `propertiesSet: { label: 'Set', under: 'property' }`, which create-concept applies and firmware's target doesn't read.
   - The answer's shape stays as it is.
   - The change entry's `nodes` stay the eight; the links are wiring.
   - A repeat (`already-exists`) writes nothing, as today: the migration mends an older concept.
   - The description gains one sentence: the Properties Set is a set under property's superset, holding the concept's properties.
3. **Every property write keeps it in line.**
   - In `commit`, after its node writes and in the same transaction, when `state.propertiesSet` is set, it locks that node (`tapestryLock`, as `S.lockNodes` does) and calls `alignPropertiesSet` on the tree as written.
   - A property made by the write becomes an element. A property removed has its link gone already, by `DETACH DELETE`.
   - A concept made before this story is brought fully in line by its first property write, as Decision 6 of ADR 0018 catches its schema up.
   - With no Properties Set (a concept an old route made without one), the write goes on as today. Its answer says `propertiesSet: null`, and nothing makes the node.
   - Each answer gains `propertiesSet: { key, labelled, linked, elementsAdded, extras }`, or null.
   - The change entry gains one `properties-set-aligned` change when anything was written.
   - Firmware's concepts and other authors' are refused before `commit`, as today.
4. **The set writes refuse a Properties Set:** `properties-set`, 409, nothing written.
   - create-set: as `parent`.
   - link-set: as `set` or as `parent`.
   - unlink-set: as `set` or as `parent`.
   - move-element: as `from` or `to`.

   The test is one read, `K.isPropertiesSet(read, key)`: a node an `IS_THE_PROPERTIES_SET_FOR` link starts at. It sits beside the existing `firmware-link` and `word-link` refusals. The words say the set holds its concept's properties, and that graph add-property and graph remove-property change what it holds.

   delete-set already refuses one. delete-concept takes it, with its links, as it takes the other core nodes.
5. **Firmware's target is unchanged.** No file under `src/firmware/` or `firmware/` changes. `target.js` reads `conceptNodes`' nodes and wiring, and neither changes, so the target, its digests and a fresh install are exactly as before. A test holds the target's Properties Set nodes and links byte for byte. Firmware's concepts get the change from the migration (Decision 6), run on an instance. That instance's firmware tapestry then carries it into the next firmware release, by the firmware export (`export file`, epic firmware-from-file). Until then, a fresh install of firmware 1.0.0 reads as needing the migration.
6. **The migration `properties-sets-are-sets`,** a fifth entry in `_migrations.js`, with `requires: ['tapestry-keys']`.
   - **Which concepts.** Every concept header the instance's assistant wrote, firmware's and the instance's own, with a Properties Set the assistant wrote. Each concept is judged by Decision 1.
   - **What it leaves out, and counts in `leftOut`:**
     - another author's concepts, `other-author`: their properties are that author's claim (design D4);
     - a concept with no Properties Set, `no-properties-set`;
     - a Properties Set that is also a `Superset`, or one that property's superset would close a loop through, `would-loop`.
   - A concept with two Properties Sets has each made in line, and is counted in `details.twoPropertiesSets`.
   - **plan** reads property's superset and each such Properties Set's state. Its reads take each node once and match on `TapestryNode` keys. It answers:
     - `applied` when none is missing (a), (b) or (c);
     - `changes: { labels, links, elements }`, the counts;
     - `needsBackup` when any is missing;
     - `details`: the counts left out, the extras found, and the first twenty concepts by name.
   - With no property concept, no superset for it, or no assistant key, `plan` answers `applied: true`, `details.property: null`, and a note that says to install the firmware first (as ADR 0104 Decision 13).
   - **apply.**
     - It takes the Properties Sets in tapestryKey order, 200 to a transaction, one statement each.
     - It locks each set, then reads each one's tree inside the transaction and merges what is missing.
     - A set deleted since the plan matches nothing.
     - After each batch commits, it derives each changed Properties Set again, as seed-firmware's `refreshCache` does, and counts each failure in `cacheOutOfDate`.
     - Property's superset and the properties themselves get their new lists at the next `cache rebuild`, as with `word-over-concepts`.
     - Its report gives `labelled`, `linked`, `elementsAdded`, `extras`, `leftOut`, `cacheOutOfDate` and the first twenty concepts. `describe` says the same in words.
   - **A second run** finds nothing missing and answers `already-applied`, with no backup. It records no change entry, as the other migrations record none.
7. **The set deriver keeps a set's own word types.** `deriveSet` starts its `wordTypes` from the node's own list when that is a list of strings (`base.word.wordTypes`). It puts `word` first, then adds `superset` (for a Superset) and `set` where missing, and keeps every other entry in its order. So a Properties Set's entry keeps `propertiesSet`. Every other set's entry keeps its own extra types too, from its next derive. A set with no list gets today's.
8. **`lifecycle migrate` and `lifecycle status`.** migrate's summary, description and `migration` input name the fifth migration and what it writes: a label and links, nothing deleted. status lists it with no code change.
9. **The words.**
   - create-concept's description (Decision 2).
   - add-property's, remove-property's, update-property's and set-schema's: what their answers' `propertiesSet` means.
   - create-set's, link-set's, unlink-set's and move-element's: `properties-set`.
   - `docs/GRAPH_OPERATIONS_CATALOG.md`'s rows for each of those, and for `lifecycle migrate`.
   - The CLI skill's paragraph on a concept's properties: one set lists them.
   - `protocols/drafts/tapestry-concepts.md`'s note that "the key for the Properties Set is not yet specified" is left as it is: this design doesn't settle that key.
   - No new text names a task id or a person.
10. **Earlier ADRs.** Once this ADR is accepted, the story adds an Amendment section to each of these, pointing here and keeping the text above it as it is:
    - ADR 0016: the wiring gains the Properties Set's label and links;
    - ADR 0018: `commit` keeps the set in line;
    - ADR 0028: link-set and unlink-set gain `properties-set`;
    - ADR graph-operations-foundation/0003: the list gains an entry.

## Consequences

- **Every concept's Properties Set lists its properties,** and its Tapestry LMDB entry passes word's schema once derived, with real `elements`, `childSets` (none) and `parentSets` (property's superset, and word's above it). That clears 92 of david.tapestry.ninja's 506 failing entries once the migration has run there and the cache is rebuilt.
- **Counts that grow.**
  - The property concept (and word) reports one more set for each concept: about 98 on david.tapestry.ninja, in describe-concept, list-sets, list-concepts' `counts.sets`, the Explorer, the Dashboard's label counts and the Nodes page's `Set` count.
  - Each property's derived `elementOf`, and list-elements with `withSets`, name its Properties Set.
  - Element counts don't change.
- **Firmware 1.0.0 stays as it is.**
  - A fresh install reads as needing `properties-sets-are-sets` until a firmware release made by the firmware export carries the change.
  - seed-firmware keeps the label and links the migration added.
  - A run of the old install route prunes property's superset's direct link to each property the Properties Sets now hold. That leaves Option 1b's shape, which reads as in line.
- **Export.** Each own Properties Set's letter gains an `s` tag naming property's superset. Its letter reads as out of date after the migration, and export nostr sends it again. A property's membership in its Properties Set doesn't travel in letters, since letters carry no `HAS_ELEMENT` today. That gap is left for the protocol (Out of scope).
- **The set writes refuse more.** A person can no longer make a set under a Properties Set, or link one elsewhere. That loses nothing today: no reader used it.
- **A protected property concept** (`src/operations/protected.js`) covers every Properties Set below it.
- **link-set below property's thread reads more.** `S.firmwarePrunes` walks every set directly under a covered superset, and property's superset now has one more for each concept.
- **The set deriver's word types change** for every set whose stored list holds more than `word`, `superset` and `set`, from that set's next derive.
- **Firmware reinstall required?** No. No concept definition changes. Firmware's own concepts are brought in line by running the migration on an instance, never by editing `firmware/`. Running it on a live instance (staging, production, david.tapestry.ninja, this Mac's agent-memory instance) is a separate step with the owner's yes each time, and an owner-only run is the owner's.

## Implementation notes

- `src/operations/catalog/graph/_concepts.js`:
  - `alignPropertiesSet`, `propertiesSetState` and `isPropertiesSet` (Decisions 1 and 4);
  - `conceptNodes`' answer gains `propertiesSet: { label: 'Set', under: 'property' }`;
  - `CORE.properties.label` stays `null`.
- `src/operations/catalog/graph/create-concept.js`: after `built.under` (`:147`), apply `built.propertiesSet` with `alignPropertiesSet`, the primary property as the tree.
- `src/operations/catalog/graph/_properties.js`:
  - `commit` calls `alignPropertiesSet` after its node writes (after `:840` and the rewrites), locking `state.propertiesSet` first;
  - the answer and the change entry gain what Decision 3 says;
  - add-property, update-property, remove-property and set-schema declare the new answer field.
- `src/operations/catalog/graph/_sets.js`, `create-set.js`, `link-set.js`, `unlink-set.js`, `move-element.js`: the `properties-set` refusal (Decision 4), declared once beside `firmware-link` and `word-link`, and listed in each operation's refusals.
- `src/operations/catalog/lifecycle/_migrations.js`: the fifth entry (Decision 6). `migrate.js`'s words (Decision 8).
- `src/lib/derivers/set.js:107-114`: Decision 7.
- `docs/GRAPH_OPERATIONS_CATALOG.md` and `clients/cli/skill/SKILL.md`: Decision 9.
- Amendments to ADRs 0016, 0018 and 0028, and to graph-operations-foundation/0003 (Decision 10).
- **What the tests hold** (for the Tester; the suites are the Tester's to choose):
  - create-concept's Properties Set in line (Decision 1's (a) to (c));
  - add-property, a nested add-property, remove-property, update-property and set-schema keeping it so, including on a concept made before this story;
  - each `properties-set` refusal;
  - the migration's plan, apply, second run, left-out kinds, two Properties Sets, extras kept, and a graph in Option 1b's shape reading as applied;
  - firmware's target unchanged;
  - the set deriver keeping `propertiesSet`;
  - a derived Properties Set entry passing firmware 1.0.0's word schema;
  - `rules check-brain` over a migrated graph finding no Properties Set under R6 or R9;
  - delete-concept taking the new links.
- **No live instance is touched** by the build or its tests. The scoped-gate rules for this Mac apply (stubbed curl and docker, a dead conf).

## Out of scope

- Running the migration on any live instance, and making the next firmware release from an instance that ran it.
- Carrying a property's membership in its Properties Set in letters (a `HAS_ELEMENT`-bearing tag): a protocol question for the wire format, if the team wants it.
- The key for the Properties Set in `coreNodesGraph.constituents` (the protocol draft's open note).
- Deleting extras, or making a Properties Set for a concept that lacks one.
- The other 414 failing entries on david.tapestry.ninja.

## Open questions

Answered by the owner on 2026-12-12, as recommended: a property sits in both (1a); the primary property is an element of its own Properties Set (2a); the `properties-set` refusal on create-set, link-set, unlink-set and move-element stands, and firmware's target is left as it is, so firmware's concepts change through the migration and then the firmware export.

## Amendment 1 (2026-12-12, after review round 1; ratified at the next gate)

The owner had all eight findings of review round 1 fixed. This amendment records the four that change what the decisions above say. The text above it stays as it is.

1. **Decision 1: two forms of one check (review finding 3, the story's deviation 1).**
   - create-concept and `commit` call `K.alignPropertiesSet` with the tree their caller wrote. It is built from statements the operation suites' fake graph already runs.
   - The migration runs the same check as one batch statement, `K.ALIGN_PROPERTIES_SETS`, and reads with `K.propertiesSetState`. Both answer the same labels and links for the same graph.
   - Both count an *extra* the same way: a node the Properties Set holds by `HAS_ELEMENT` that is labelled `TapestryNode`, isn't a `GraphChange`, and isn't in the tree.
2. **Decision 3: only the assistant's own Properties Set (review finding 2).**
   - `commit` aligns a concept's Properties Set only when its author is the instance's assistant, as the migration does (Decision 6, `other-author`).
   - For one with another author, the write goes on as today, and its answer's `propertiesSet` is `null`, as for a concept with none.
3. **Decision 6: the migration's cache refresh keeps the store's entry (review finding 1, blocking).**
   - After each batch, each changed Properties Set is derived again *without* removing its LMDB entry first: seed-firmware's `refreshCache` with the keys on its `records` list, never its `json` list.
   - The migration rewrites no json tag, so the entry may hold the node's only copy of its JSON: an older offload route leaves a json tag that reads `lmdb:<the node's own key>`. Removing the entry would lose that copy (BIBLE §30).
4. **Decision 6: a batch that meets a deadlock is tried again (review finding 5).**
   - A property write takes its locks in another order (the header, property's superset, then the Properties Set). So Neo4j may abort a migration batch that runs beside one, with a transient deadlock error.
   - The batch runs in a transaction that is retried on a transient error, as the operations' `executeWrite` retries: three tries in all. Only then does the run fail, and a later run picks up where it stopped.
5. **Decision 6: the plan reads only the assistant's headers (review finding 8).**
   - It reads the assistant's concept headers and counts other authors' in Cypher, with no list.
   - `describe`'s first sentence counts every Properties Set the run changed, whether it was labelled, linked or given elements.
6. **Decision 7: what the set deriver does (review finding 4, the story's deviation 3).**
   - The set deriver starts from the node's own `word.wordTypes` only when that list holds an entry other than `word`, `superset` and `set`. It then puts `word` first, keeps every other entry once and in its order, and adds `superset` (for a Superset) and `set` where missing.
   - Otherwise it writes today's list, so a firmware superset's stored order is unchanged.
   - Consequences already said this; Decision 7's own text didn't.
