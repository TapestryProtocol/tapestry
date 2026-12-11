# ADR 0001: A node's content is its tapestryValue, its state says which copy counts, and the Tapestry LMDB keeps values that exist nowhere else apart from its cache

**Status:** Accepted
**Date:** 2026-12-01 (accepted by the owner at the architecture gate that day; he accepted the two amendments at the end of this file the same day, after their review; Amendment 3, of 2026-12-11, records his answer to Loom A11.29)
**Story:** `engineering-team/stories/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md`
**Mode:** Docs mode (Protocol-Spec Workflow, phase 3: Test Design skipped)
**Loom:** decision task A10.54. This is the first of the three ADRs that answer it.

## Context

The story asks for the first of three ratifications of the core of the Tapestry LMDB protocol. The owner settled that core on 2026-11-30 as ten decisions, C1 to C10, in [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md) §3, called the handoff doc below. This ADR takes five of them: C3, C10, C4, C5 and C6. It weighs them against the alternatives, says what each changes, and says how the BIBLE states a decision that isn't built yet. It changes no code.

The story's acceptance criteria ask for:

- an ADR that decides the five and says whose words each statement is (AC-1);
- the BIBLE saying each decision, and §30 and CLAUDE.md saying which part of the LMDB is the self (AC-2 to AC-7);
- what is decided kept apart from what is built (AC-8);
- each amended record pointing here (AC-9);
- the glossary's part named, with nothing on the owner's instance changed (AC-10);
- no code, firmware or config change (AC-11).

**Four words need care,** because the owner's glossary uses them otherwise or not at all:

- **tapestryKey** is always written in full. In the glossary, *key* is a concept's camelCase name in JSON (`coffeeHouse`), which ADR 0005 calls the concept key, and *uuid* is a node's a-tag.
- **The copy that counts** is the one copy of a piece of data that every other copy is rebuilt from. The handoff doc says "home", a drafting word. The owner's words are "source of truth" and "The property wins".
- **Word** means what the glossary's *word* says, a node whose content is JSON, until story 2 ratifies C1.
- **Table** is one of two key spaces in the one store. The LMDB package calls it a named database.

What bears on the decision:

1. **Where a node's content is today.**
   - **An element the instance made:** in its `json` tag, a tag node that holds the JSON as text. The graph operations write one on a node with no event too, as the tag its letter would carry (ADR graph-operations-first-slice/0016, Decision 1; 0020, Decision 9).
   - **A node from someone else's letter:** in the letter's `json` tag, which the instance never writes. The sections the instance adds for it are in a node property, `tapestryOwnSections`, which every reader lays over the letter's JSON (ADR graph-operations-first-slice/0022, Decision 6).
   - **What seed-firmware records:** in two node properties, `cameFrom` and `installed`, which the derive step copies into the node's JSON (ADR graph-operations-first-slice/0037, Decision 6).
   - **Marked fields:** on the node as well, as `<concept key>_<field>`, each a copy that `graph map-fields` corrects to match the JSON (ADR graph-operations-foundation/0005).

   The handoff doc's table of what the design changes (§5) lists neither `tapestryOwnSections` nor the install record.
2. **A node's name is in two properties.**
   - It is in `name`, and in `tapestryValue` on the nodes that the graph operations, `import nostr` and `lifecycle seed-firmware` make (design D11).
   - Five files under `src/` write a name to `tapestryValue`, and ten read a name from `tapestryValue` first. The handoff doc counted five readers.
   - The search index `graph_search_text` covers `tapestryValue` (`src/lib/graph-search-index.js:22`).
   - The migration D11 planned, copying `name` into `tapestryValue`, was never built: `lifecycle migrate` has two migrations, `tapestry-keys` and `event-less-nodes`. So a node none of those writes has touched has no `tapestryValue`.
3. **The store today** (`src/lib/tapestry-store.js`).
   - It is one LMDB, opened at `TAPESTRY_LMDB_PATH`, else `~/.tapestry/lmdb`, which is `/root/.tapestry/lmdb` in the container. Only tests set the variable.
   - Compression is on, and the map is 256 MB.
   - Every entry is in the store's root database under a node's tapestryKey, as an envelope `{ updatedAt, rebuiltFrom?, data }`.
   - It is on no Docker volume. `docker-compose.yml` gives the container `tapestry-strfry`, `tapestry-data` (at `/var/lib/brainstorm`) and `tapestry-logs`.
   - It is in no backup. `lifecycle backup` holds the graph, the assistant's key and the admin list, in a folder under `/var/lib/brainstorm/backups/`, and ADR graph-operations-foundation/0002 puts "the cache store" out of scope.
4. **Four writers, not one.** Design D10's drafting, ADR 0020a's Decision 3 and the catalog's §7 say only the derive step writes to the store. Today four places do:
   - the derive step (`src/lib/tapestry-derive.js:130`);
   - `POST /api/tapestry-key/:key`, which stores whatever it is given (`src/api/tapestry-key/index.js:191`);
   - `POST /api/tapestry-key/offload` (`:255`) and `/offload-all` (`:345`).

   Two places remove an entry: seed-firmware's cache refresh (`src/operations/catalog/lifecycle/_seed.js:725`) and the tapestry publish hook (`src/api/strfry/tapestryBrainWrite.js:115`).
5. **The offload already puts a node's only copy in the store.**
   - It moves a `json` tag's text into the store under the node's tapestryKey, and sets the tag to `lmdb:<tapestryKey>` (BIBLE §29).
   - The derive step writes its own document under that same key (ADR 0020a, fact 10).
   - Both routes are the owner's (`src/middleware/routeAccess.js:475–476`), and a node's Overview page has a button for the first (`ui/src/pages/nodes/NodeOverview.jsx:57–76`).
   - After the container is recreated, the pointer resolves to nothing (ADR 0005, Context 7).
6. **No instance has used the offload, and the stores are empty.** Read on 2026-12-01 from each instance's `GET /api/tapestry-key/offload-status` and `/status`:

   | Instance | `json` tags | Offloaded | Nodes with a tapestryKey | Entries in the store |
   |---|---|---|---|---|
   | staging.brainstorm.world | 482 | 0 | 3,780 | 0 |
   | tapestry.brainstorm.world | 455 | 0 | 3,621 | 0 |
   | david.tapestry.ninja | 2,597 | 0 | 19,392 | 0 |

   So on these three no value sits in an unprotected store as its only copy, and nothing has to be carried over before the store changes shape.
7. **What the LMDB package offers** (`lmdb` 3.5.2, from its README).
   - One store can hold several named databases, opened with `openDB`. They share one file, one map and one write transaction. The limit is 12 unless `maxDbs` raises it.
   - Entries in the root database share a key space with the named databases' own records, and mixing the two "is not recommended". Today's entries are in the root database.
   - `clearAsync` empties one database and leaves the others. `backup(path)` makes a snapshot copy.
   - A key is at most 1,978 bytes. A tapestryKey is 36.
   - Compression is LZ4 for entries above 1,000 bytes, and a named database inherits it unless it is told otherwise.
   - A read returns a whole value. Nothing streams.

   **Not checked:** how large a value the store handles in the container, in memory and in time, and how its map grows. Proposal P-168's case against names this gap. It is the handoff doc's question 2.
8. **What the canon says today.**
   - **BIBLE §29:** the store is "a rebuildable cache", "never a source of truth". §4 says the same.
   - **BIBLE §30:** the tapestry LMDB is "a subordinate cache — never a co-equal seat of self"; "A Neo4j backup restores the self in full"; and, among what can be recomputed, "all tapestry-LMDB derived JSON, by definition". The fourth invariant in CLAUDE.md and ADR self-ontology/0001 say the same.
   - **Design D10:** a node's Tapestry JSON "lives in LMDB as a cache", "the LMDB then needs no backup, only a rebuild", and large original content lives "outside both". The owner said there: "If we worry about LMDB being too ephemeral, we can at a later date decide to implement a backup procedure."
   - **Design D11:** "A concept's or an element's `tapestryValue` is its name."
   - **ADR graph-operations-foundation/0005:** a marked field's property is a copy, and `graph map-fields` adds, corrects or removes each copy "to match the JSON" (Decision 8).
   - **ADR graph-operations-first-slice/0020a:** "The derive step stays the only writer of the tapestry-store" (Decision 3); "Every node has tapestryJson" (Decision 4); "A section never lives only in tapestryJson, until the store is backed up" (Decision 9).
9. **The owner's glossary** (the concept *tapestry glossary entry* on david.tapestry.ninja, 57 entries, read 2026-12-01).
   - ***tapestry value*** (2026-11-20) already holds part of this design. The tapestry JSON "can live in LMDB, or in tapestryValue, or both". It is "sometimes cache, and sometimes not", and when the graph can't rebuild it, "it is part of the self, wherever it is kept". "The property wins."
   - ***expanded*** speaks of a concept graph: one that "is not in its fully reduced state".
   - ***duality***, which the handoff doc doesn't list, says "The topological form is the source of truth" and calls the serialized form "a derived artifact". It also describes the Packed state without the name: "Imported data may initially exist only in serialized form".
10. **Two open rows in OPEN.md.** Row 137 asks what the store is for, and what a node owes it. Row 139 records that the word deriver starts from its own cached entry before the node's `json` tag (`src/lib/derivers/word.js:62`).
11. **The cache operations aren't built.** Loom A10.36 (`cache get`, `check` and `rebuild`) is proposed and unowned. Its text says "Only the derive step writes to the cache (D10)".
12. **Line budgets.** CLAUDE.md is at its cap of 190 lines (`scripts/harness-budgets.txt`). It is a harness-definition path, so a commit that touches it also adds a row to `engineering-team/CHANGELOG.md` (lint L10).
13. **What the owner settled at the planning gate** (2026-12-01). The handoff doc's questions 1, 2, 5 and 6 are recorded here as open, and none is decided. The glossary changes in one pass after the third ADR.

Concepts named, by handle. `<SBA>` is the instance's own assistant (`GET /api/assistant/pubkey`). The local stack did not answer, so both handles are built from firmware's slugs and need a check against a live graph.

- `39998:<SBA>:word` — word, whose schema describes a Word's full document (read; unchanged).
- `39998:<SBA>:neo4j-property` — neo4j property. Its description says each element "carries the field's value from its JSON on its node", and its first set's says `graph mark-field` "copies the field's value from each element's JSON" (`firmware/versions/v1.0.0/concepts/neo4j-property/`; read; unchanged here).

## Options considered

### Option A — Ratify the settled design

A node's own content is its tapestryValue, and a copy the graph can rebuild is its tapestryCache. A node's state, Packed or Expanded, says which copy of a piece of data counts. The LMDB keeps values that exist nowhere else in one table and rebuildable copies in another, and the first table is part of the self.

- **Pros:**
  - **It meets the owner's goal** as he stated it: large values in the LMDB, "with the tapestryKey as the pointer to it".
  - **The store and the key exist already.** The LMDB sits beside the graph and is keyed by tapestryKey.
  - **A node's own content and its derived copy stop sharing one key** (fact 5).
  - **Every rebuild gets one rule it can follow:** it touches the cache table only.
  - **An imported JSON gets a named state** and a rule for which copy counts until it is unpacked.
  - **The property as the copy that counts** matches how Cypher reads and writes, and what the owner's glossary has said since 2026-11-20.
- **Cons:**
  - **It reopens a ratified ontology** (BIBLE §30, ADR self-ontology/0001) and four decisions that A10 is built on, while A10 is still being built.
  - **A backup of the self spans two stores.**
  - **A store that was safe to delete stops being so.**
  - **Almost none of it is true of a running instance** until seven builds land.
  - **The LMDB's behaviour with large values hasn't been measured** (fact 7).

### Option B — The LMDB stays a cache, and large values live outside both stores

This is P-168's own case against: "an outside home for large values, as D5 and D10 say, would do". A large value is outside data that its node points at. The store stays free to drop, and the JSON stays the source of every property.

- **Pros:**
  - **Nothing ratified changes.** §29, §30, D10, D11, ADR 0005 and ADR 0020a stand as written.
  - **"Only the derive step writes" can simply be enforced,** by closing the three other writers (fact 4).
  - **No new duty lands on the LMDB.**
- **Cons:**
  - **"Outside" has to be built.** A value the owner authors on the instance has no outside home today. It would need a place, a key scheme, a backup and a restore. Those are the duties Option A gives the LMDB, moved to a second store that doesn't exist.
  - **The tapestryKey isn't the pointer,** which is the half of the owner's goal that names a mechanism.
  - **An imported JSON stays in Neo4j** until it is unpacked. That is the bloat the owner wants out.
  - **The offload's contradiction stands:** a node's only copy in a store the spec calls a cache (fact 5).
  - **"Which copy counts" stays unanswered** between a property and the JSON. The glossary says the property wins, and ADR 0005 says the JSON does.

### Option C — The settled design, with a second store for the values that exist nowhere else

The names and the states are Option A's. The store differs: today's LMDB stays the cache, and the values that exist nowhere else go in a second LMDB, or in files, on the data volume.

- **Pros:**
  - **A fault in the cache's code can't reach the values,** since they are behind another handle.
  - **The cache stays one directory that can be deleted.**
  - **A backup is a copy of one directory,** and each store's map is sized on its own.
- **Cons:**
  - **The owner accepted "two tables in the one store"** (2026-11-30).
  - **Two stores to open, size and keep in step.** A value and its cache can no longer commit in one transaction (fact 7).
  - **`lmdb:<tapestryKey>` would have to say which store,** or every read would try both.

**How the BIBLE carries a decision that isn't built** is a smaller choice, with three ways:

1. **Rewrite §29 and §30 as if it were built.** This presents unbuilt behaviour as present, which ADR self-ontology/0001 names as the central danger of ratifying.
2. **Leave the BIBLE as built, and let this ADR hold the decision** until the builds land. The canon would go on saying "never a source of truth", which is the risk the story exists to close.
3. **State the model in the BIBLE, apart from what is built** (chosen). §29 gains the model ahead of its description of today's store, each obligation with a status line, and a list of what is open. That is §30's own shape: ratified, binding but not yet enforced, and open.

## Decision

We chose **Option A**, and the BIBLE states it the third way.

- **Why A over B.** B leaves the owner's goal unmet and moves the same duties to a store that doesn't exist. A value the owner authors on the instance needs a place, a key, a backup and a restore wherever it lives, and the LMDB already has the key and sits beside the graph. B also leaves an imported JSON in Neo4j, and leaves the offload's contradiction standing.
- **Why A over C.** The owner accepted two tables in the one store, and one store lets a value and its cache commit together. C's real advantage is that a fault in the cache's code can't reach the values. Decision 10 keeps that as a rule for the build.
- **The cost.** A ratified ontology and four decisions that A10 is built on change mid-build. A backup of the self spans two stores. The store's directory can no longer be deleted to reset the cache.

**How to read the decisions.** Each statement is marked:

- **Owner:** his words, from the conversation of 2026-11-29 and 2026-11-30 as the handoff doc's §3 records it, unless another source is named.
- **Drafting:** a position proposed in drafting. He accepted the drafting positions round by round on 2026-11-30 ("I agree with almost everything you are saying", then "All of this makes sense"), without restating each one. The handoff doc has not had his review, so his acceptance of this ADR is what confirms them.

**1. Two names, each defined by what it is for (C3).**

- **`tapestryValue`** is a node's own content, in the format its validation node gives. For a Word that is JSON.
- **tapestryCache** is a copy the graph can rebuild, such as a Word's fuller JSON with the lists and context computed from the graph. It is always in the LMDB, and it is never the only copy of anything.
- **Owner:** "we need two different names for the data in the two different places: tapestryValue for what's in neo4j, tapestryCache for what's in LMDB."
- **Drafting:** the two are defined by purpose and not by place, so that a file kept in the LMDB isn't called a cache. This goes a step past the owner's sentence, since a large tapestryValue lives in the LMDB (Decision 2). For a Word of ordinary size the two readings agree: the value in Neo4j, the cache in the LMDB.
- **Words for writing.**
  - **Owner:** `tapestryJson` means either one, by context, and `tapestryValueJson` and `tapestryCacheJson` say which. Another format follows the pattern: "tapestryCsv, tapestryValueCsv, and tapestryCacheCsv".
  - **Drafting:** the Neo4j property is `tapestryValue` for every format, since the validation node already gives the format.

**2. Where a tapestryValue lives (C3).**

- **On the node,** in its `tapestryValue` property, when it is small. (**Drafting.**)
- **In the LMDB,** in the value table of Decision 7, when it is large. (**Owner,** 2026-11-29: "so that large files can be put there instead of inside neo4j itself".) What "large" is stays open (question 2). How the node points to it is story 3 (C7).
- **Nowhere,** when the graph already holds everything it would say. (**Owner,** 2026-11-20, in the glossary's *tapestry value*.)
- **Outside both stores,** behind a property such as a URL, stays possible, as design D5 has it. Story 3 ratifies that with the pointer (C8).

**3. A node's name is a property, and not its tapestryValue (C3; reverses design D11).**

- The name is in the node's `name` property. `tapestryValue` holds content, or nothing. (**Drafting,** in the handoff doc's §5: "The tapestryValue is the node's content (C3), and the name is a property.")
- One property can't hold a name and a JSON. So names leave `tapestryValue` before any content is written there. The rest of the migration is open (question 6).

**4. One schema, two documents (C10).**

- ADR 0020a stands. A concept's JSON Schema describes a Word's full document: its `word` block, a section for each concept it is an element of, and its `graphContext`. That document is the tapestryCacheJson. `tapestryJson` stays a correct name for it, as the code and the BIBLE use it.
- **Drafting:** a Word's tapestryValueJson is that document without the sections computed from the graph, and it is judged with those set aside. A write already judges its JSON that way (ADR 0020a, Decision 5).
- **Owner:** "In principle, the validation node should have full authority over the format not only of tapestryValue but also of tapestryCache." His deck (slide 3) says the two JSONs "are not necessarily identical; (2) may be a scaled-down version of (3)".
- `graphContext` is the section computed from the graph today (ADR 0020a, Decision 3). What else is computed, such as the parts of the `word` block that the derive step fills in, is for the build to list.

**5. A node's state says which copy counts (C4).**

- **Packed.**
  - **Owner** (his deck, slide 4): "JSON has been imported from an external source, such as a nostr event, but has not yet been analyzed; its data has not yet been extracted ('unpacked')."
  - **Owner:** "When I import a node and I have not yet unpacked the data from the JSON, it is still in the Packed state."
  - The tapestryValue is the copy that counts. The node's properties, "if they exist at all yet, are not the source of truth" (**Owner**).
- **Expanded.**
  - It is the working state. A node made on the instance starts in it, since new information goes straight to a property: "fast and easy, with no complex graph navigation necessary" (his deck, slide 3).
  - **Owner:** "In the Expanded state, that same piece of data may be in location (1), (2), and (3), in which case (1) should typically be considered the source of truth." Location 1 is the Neo4j property, 2 the `tapestryValue` and 3 the LMDB.
  - His glossary said the same on 2026-11-20: "The property wins."
- **Drafting: one copy counts, and every other copy is rebuilt from it.**

  | State | The copy that counts |
  |---|---|
  | Packed | the tapestryValue |
  | Expanded | the Neo4j property, for a field that is one (Decision 6); the tapestryValue, for any other field |
  | either | never the tapestryCache |

- **Unpacking** takes a node from Packed to Expanded. It writes each marked field from the JSON to its property, and from then on the property counts. Today's `graph map-fields` does that copying. (**Drafting.**)
- **A state belongs to a node.** One element of a concept can be Packed while another is Expanded. (**Drafting.**)
- The handoff doc's three further states, Atomized, Pre-reduced and Reduced, belong to the research half. This ADR ratifies none of them.

**6. Which fields are properties (C5).**

- **Owner:** "we should develop a convention where the neo4j node property name comes from; it comes from the property node, but is it the name, the slug, something else?" **Drafting** answered that the convention exists and should stand, and he accepted.
- **What stands** is ADR graph-operations-foundation/0005. A field is a Neo4j property when its concept marks it (`graph mark-field`), and the property is named `<concept key>_<field name>`, as in `dog_breed`. A concept that wants every field on its nodes marks every field.
- **What changes** is the direction. Under ADR 0005 the property is a copy and the JSON is the source. On an Expanded node the property is the copy that counts. Copying from the JSON to the property is then unpacking, and it applies to a Packed node only.
- A field that can't be a Neo4j property, such as an object or a list of objects (ADR 0005's `not-plain`), stays in the tapestryValue in both states.

**7. The LMDB holds two kinds of entry, in two tables of the one store (C6).**

- **Owner:** "large JSON files can be rebuilt from neo4j, so LMDB for large JSON files arguably needs no backup. But LMDB for other large file types, like JPEG or videos, cannot be rebuilt from neo4j."
- **Owner,** to drafting's recommendation of two tables, a place on the data volume, a backup and a size ceiling: "Your recommendations make sense."

  | Table | Holds | Backed up | A rebuild |
  |---|---|---|---|
  | **the value table** | values that exist nowhere else: a tapestryValue too large for its node | yes | never overwrites or drops an entry |
  | **the cache table** | copies the graph can rebuild: the tapestryCache | no | may overwrite or drop any entry, at any time |

- **Drafting:** which table an entry goes in follows whether it is the only copy, not its file type. A large JSON that is still Packed can't be rebuilt from Neo4j, so it goes in the value table.
- Both tables are keyed by tapestryKey, so a node can have an entry in each. Its own content and its derived copy stop sharing one key.
- **"The value table" is this ADR's name.** The handoff doc calls the second "the cache table" and gives the first no short name.
- **Drafting:** one value has a size ceiling, to be set by measuring (question 2).

**8. The value table is part of the self (C6; amends BIBLE §30 and ADR self-ontology/0001).**

- **Drafting,** in the handoff doc's §5: "The table of only-copy values is part of the self, with Neo4j. What §30 asks for Neo4j's state holds for it: no rebuild may destroy it, and a backup carries it. The cache table stays what §29 and §30 describe."
- **This is the largest change here, and the sentence is drafting's.** The owner's own words are that such values "cannot be rebuilt from neo4j" (Decision 7). His glossary's *tapestry value* says that a tapestry JSON the graph can't rebuild "is part of the self, wherever it is kept".
- What follows for §30:
  - **The stores.** The self is Neo4j and the value table. The cache table is the "subordinate cache", "never a co-equal seat of self".
  - **"A Neo4j backup restores the self in full"** holds only while the value table is empty. Once it holds an entry, a backup of the self is the graph and the value table together.
  - **The asserted core.** What can be recomputed is the cache table, not "all tapestry-LMDB derived JSON". Nothing in the value table can be.
  - **The rebuild invariant** covers the value table. No pipeline may destroy an entry in it, the derive step and a wipe of the store's directory among them.
  - **The LMDB's roles are three.** The first is new: the home of large values. The second is the cache. The third is the lossless serialization for backup, which §30 already asks for and nothing builds yet. The two tables tell the first from the second. How a serialization run is marked stays open, as §30 has it.
- Principles 1 to 3 are untouched. This is the identity axis: which store holds the self.

**9. No only copy goes into the LMDB until the store is safe (C6).**

- **Drafting,** accepted with Decision 7's recommendation: before the first entry is written to the value table, the LMDB is on the data volume, and `lifecycle backup` and `restore` carry the value table.
- Until then the rule is plain: nothing is written to the LMDB as its only copy.
- The offload routes can break that rule today (fact 5). This ADR changes no code, so it says what the rule means for them: an owner doesn't offload a `json` tag on an instance whose store is on no volume and in no backup. Closing the routes, or turning them into a write to the value table, is the first build story's. (**Drafting,** new at Architecture.)

**10. A rebuild touches the cache table only (C6).**

- These are the rebuilds: the derive step after a write; a derive pass, such as a firmware reinstall's Pass 3 or `derive-all`; seed-firmware's cache refresh; and `cache check` and `cache rebuild`, once Loom A10.36 builds them.
- Each writes and removes entries in the cache table, and none overwrites or drops an entry in the value table. (**Drafting,** accepted with Decision 7.)
- None can reach the value table at all: the code that clears or rebuilds the cache holds the cache table only. That keeps Option C's one advantage. (**Drafting,** new at Architecture.)
- **ADR 0020a's Decision 3** becomes: the derive step is the only writer of the cache table. A write that makes a value too large for its node writes the value table itself.
- **The other writers of fact 4 go or change:** `POST /api/tapestry-key/:key`, which the catalog's §7 already drops, and the offload (Decision 9).
- **ADR 0020a's Decision 9** loses its end date. It said a section never lives only in tapestryJson "until the store is backed up". The cache table is never backed up, so nothing ever lives only there. (**Drafting,** new at Architecture, from Decision 1's "never the only copy of anything".)

**11. What this amends.** Each record keeps its own words and gains a line pointing here (Implementation notes, 5).

| Record | What it says | What changes |
|---|---|---|
| BIBLE §29, and §4's paragraph on the store | The store is "a rebuildable cache", "never a source of truth". | That is true of the cache table. The value table is the opposite (Decisions 7 and 8). |
| BIBLE §30; the fourth invariant in CLAUDE.md; ADR self-ontology/0001 | The tapestry LMDB is "a subordinate cache", and a Neo4j backup restores the self in full. | The value table is part of the self (Decision 8). |
| Design D10 | Large original content lives outside both stores; the LMDB needs no backup; only the derive step writes to it. | A large value may live in the LMDB. The value table is backed up. The derive step is the only writer of the cache table (Decisions 2, 7 and 10). |
| Design D11 | A concept's or an element's `tapestryValue` is its name. | It is the node's content, and the name is in `name` (Decision 3). |
| ADR graph-operations-foundation/0005 | A marked field's property is a copy, corrected to match the JSON. | Its naming and its marking stand. On an Expanded node the property is the copy that counts (Decision 6). |
| ADR graph-operations-first-slice/0020a, Decision 3 | The derive step is the only writer of the store. | Of the cache table (Decision 10). |
| ADR graph-operations-first-slice/0020a, Decision 4 | "Every node has tapestryJson". | The document it means is the tapestryCacheJson (Decision 4). Which nodes have one is story 2's, with C1. |
| ADR graph-operations-first-slice/0020a, Decision 9 | A section never lives only in tapestryJson, "until the store is backed up". | Never, with no end date (Decision 10). |

Found at Architecture, and not in the handoff doc's table:

- **ADR graph-operations-foundation/0002** calls a graph dump, the assistant's key and the admin list "the whole instance". It stands until the first build story adds the value table to the backup. It gets no line now.
- **ADRs graph-operations-first-slice/0022 (Decision 6) and 0037 (Decision 6)** put content in node properties of their own (fact 1). Both stand. Where they sit under the new names is open (Decision 13, b).
- **Eleven ADRs build on D11:** graph-operations-first-slice/0008, 0009, 0011, 0016, 0018, 0021, 0027, 0032 and 0037, and graph-operations-foundation/0003 and 0004. They keep their words. The build of Decision 3 changes what they describe.

**12. The glossary's part.** Nothing on the owner's instance changes in this story. These are the entries this decision changes, and what each must say once the glossary story runs, after the third ADR:

| Entry | What it must then say |
|---|---|
| *tapestry value* | The two names, by what each is for (Decision 1). Where the value lives (Decision 2). That "sometimes cache, and sometimes not" is now two names: the cache is always a cache, and the value is the node's own. That "The property wins" on an Expanded node, and the JSON on a Packed one (Decision 5). Its account of today's stack, which changes as the builds land. |
| *expanded* | It is also a state of a node, the one after Packed, in which the property counts (Decision 5). Its sense for a concept graph, not fully reduced, is the research half's to keep or change. |
| *duality* | Its "The topological form is the source of truth" needs the Packed state it already describes (fact 9). Its line that imports enter "the key-value store first" becomes: a large Packed JSON is in the value table, and a small one is on the node. Its account of the tapestryKey's default value is out of date. |

Stories 2 and 3 add their own entries to this list.

**13. What this leaves open.** It decides none of these.

From the handoff doc's §6, each recorded as open by the owner's word at the planning gate:

- **Question 1, how an element records its state.** "Packed and Expanded can't be told apart by looking, since a node can hold both a JSON and properties. A property on the node would do for those two."
- **Question 2, what "large" is.** The glossary says "bigger than a short string" (owner, 2026-11-20), and Loom P-161 suggested about 200 characters. For the ceiling on one value, drafting suggested a few megabytes until it is measured.
- **Question 5, other people's nodes.** Drafting, not confirmed: a node made from someone else's letter stays Packed for good, since the instance never edits a peer's node (design D4).
- **Question 6, the migration.** Names move to `name`, and the reads with them, before any JSON is written to `tapestryValue`. Then each Word's JSON moves from its `json` tag to `tapestryValue`. The order is open, and so is whether a letter's `json` tag stays as the record of what was received.

Found at Architecture, for the owner:

- **(a) The state of the nodes that already exist.** Every write today treats the JSON as the source and corrects the properties from it. So no node behaves as Expanded yet, the ones made on the instance included. When states are first recorded, each existing node needs one. It belongs with question 1.
- **(b) The instance's sections beside someone else's letter.** They are in `tapestryOwnSections` (fact 1), a second place where the instance's own content sits on a node. Whether they are that node's tapestryValue, or stay a property of their own, isn't settled. It belongs with question 5.
- **(c) `name` and `word.name`.** A node's `name` property and the `name` in its JSON's `word` block hold the same words, and a rename writes both today. Which one counts on an Expanded node isn't said. It belongs with question 6.
- **(d) What an Expanded node's tapestryValue holds:** the whole document, with its copies of the marked fields, or only the fields that can't be properties.
- **(e) The offload routes** (Decision 9): closed, or turned into a write to the value table.
- **(f) The name "the value table"** (Decision 7).

Already open in BIBLE §30, and still so: how a serialization run is marked, provenance, and the backup's mechanics.

**Decided, and built today.** No decision above is built. This is what an instance does today, and the step of the handoff doc's §7 that builds each:

| Decision | What an instance does today | Built by |
|---|---|---|
| 1, 2: `tapestryValue` is content | `tapestryValue` holds a name, or nothing. A Word's content is in its `json` tag. | step 4 |
| 3: the name is in `name` | The name is in `name`, and in `tapestryValue` too on the nodes of fact 2. | step 4 |
| 4: two documents | One document has a name: tapestryJson, the store's. A write judges its JSON with `graphContext` set aside. | steps 4 and 6 |
| 5: Packed and Expanded | No node records a state. The JSON is the source for every node. | step 5 |
| 6: the property counts | `graph map-fields` corrects each property from the JSON. | step 5 |
| 7: two tables | One table: the store's root database. | step 2 |
| 8, 9: the value table is the self, and the store is safe first | The store is on no volume and in no backup. It is empty on the three instances measured. | step 1 |
| 10: a rebuild touches the cache table only | Four writers, and the offload shares the derive step's key. | steps 1 and 6 |

*Step 1 is built (2026-12-08):* the store is on the data volume, and `lifecycle backup` and `restore` carry it whole — story tapestry-lmdb-protocol #5, [ADR 0003](0003-the-lmdb-on-the-data-volume-and-in-the-backup.md). The row of Decisions 8 and 9 above is kept as it was written (Decision 11); its value table, step 2, is not built.

## Consequences

**What this enables**

- **The owner's goal.** A large value can live in the LMDB under its node's tapestryKey. Story 3's pointer and the builds rest on this.
- **One key, two entries.** A node's own content and its derived copy stop overwriting each other (fact 5).
- **One rule for every rebuild:** the cache table only.
- **A scope for the cache operations** (Loom A10.36). They read, check and rebuild the cache table.
- **Most of an answer to OPEN.md row 137:** what the store is for is two tables with two jobs. What a node owes the cache table stays ADR 0020a's Decision 4 until story 2.

**What this constrains**

- **A backup of the self spans two stores.** `lifecycle backup` has to carry the value table, taken at the same moment as the graph, or a restore can leave a pointer with nothing behind it.
- **The store's directory can't be deleted to reset the cache** once it holds a value table. Clearing the cache means clearing one table.
- **One store means one map.** The two tables share its size, so a cache that grows without bound can leave no room for a value.
- **Today's entries are in the root database,** which the package says not to mix with named databases (fact 7). The build moves the cache into a table of its own. Every store measured is empty, so nothing needs carrying over there.
- **Compression is inherited.** A JPEG gains nothing from LZ4, so the value table may want it off.
- **Ten files read a name from `tapestryValue`, five write one there, and the search index covers it** (fact 2). All of them change before content is written to `tapestryValue`.
- **`graph map-fields` would undo an edit to a property** if it ran on an Expanded node as it works today. It has to learn a node's state before any node is treated as Expanded.
- **The firmware concept neo4j property describes the old direction,** in its own description and its first set's. Both change with the build of Decision 6.

**New debt and follow-ups**

- **The seven builds** of the handoff doc's §7, each a story of this epic, the store first.
- **The offload is a live risk.** On any instance an owner can move a node's only copy into a store that a recreated container loses (fact 5). No instance measured has done it. A guard is small, but it is code, so it is not this story's. It is worth a task of its own, ahead of the builds.
- **Loom A10.36's text and the catalog's §7** say "the cache" for the whole store. They need "the cache table" once this is accepted.
- **The glossary story,** after the third ADR (Decision 12).
- **The six points found at Architecture** (Decision 13).

**Firmware reinstall required?** No. This ADR changes no firmware. The build of Decision 6 changes two descriptions in the firmware concept neo4j property, and needs one then.

## Implementation notes

Docs mode. The Implementer writes the BIBLE's prose, one line of CLAUDE.md, a changelog row and the pointer lines. There is no source, test, firmware or config change, and no write to the owner's instance.

**The rule for every sentence:** what is decided goes in the model, in the present tense of a rule ("the value table holds…"). What an instance does goes in the description of today's store. No sentence does both.

### 1. BIBLE §29

- **Its number stays, and its title changes** to "A Node's Content and Its Copies: tapestryValue, tapestryCache and the Tapestry LMDB". The present title, "Derived-JSON Store", is wrong for a store that holds values nothing derives. The first line names the old title, so a search for it still lands. Only the BIBLE's own table of contents links to the anchor.
- **Its status note** says the model is ratified and almost none of it is built.
- **Four blocks, in this order:**
  1. **The model (ratified).** Decisions 1 to 8, with the two tables above and Decision 5's table. It cites this ADR and repeats none of its reasoning.
  2. **What an instance does today.** The section's present paragraphs, kept, with three changes:
     - "Where it lives" says the store has one table today, that everything the derive step writes there can be rebuilt, and that the offload is the exception (fact 5);
     - "The `lmdb:` pointer convention" and "Write / derive path" say the offload is not to be used on an instance whose store is on no volume and in no backup (Decision 9);
     - "What a concept's schema describes" names the document tapestryCacheJson once, and keeps `tapestryJson`.
  3. **Obligations (binding; not yet built).** One line each, with a **Status** line naming today's gap, from the table "Decided, and built today":
     - no only copy in the LMDB until the store is on the data volume and in the backup;
     - two tables;
     - a rebuild touches the cache table only;
     - `tapestryValue` holds content, and the name is in `name`;
     - each node records its state, and unpacking makes the property the copy that counts;
     - nothing lives only in the cache table.
  4. **Deliberately open.** Decision 13's ten points, one line each.

### 2. BIBLE §30

Edits in place. The section keeps its three blocks.

- **The stores table.** The LMDB's row becomes two:
  - the value table: part of the definitive "me", with Neo4j; values that exist nowhere else; decided and not built, since today's store has no value table (§29);
  - the cache table: the present row's words.
- **Neo4j's row.** "A Neo4j backup restores the self in full" gains its condition: while the value table is empty, as it is on every instance today.
- **The asserted core.** "all tapestry-LMDB derived JSON, by definition (§29)" becomes the cache table's content, and a sentence says nothing in the value table can be recomputed.
- **The non-destructive rebuild invariant** names the value table, and adds the store's own pipelines to its list: the derive step, a cache rebuild, and a wipe of the store's directory.
- **"LMDB dual role"** becomes the LMDB's three roles (Decision 8), each with its status.
- **The closing line** cites this ADR beside ADR 0001 (`self-ontology`).

### 3. The rest of the BIBLE

- **§4, "Not a Docker volume — the derived-JSON store":** it is on no volume today; by this ADR it moves onto the data volume before anything is kept there as its only copy.
- **§6's import bullet** describes built behaviour, and stays. It gains a pointer to §29: by this ADR the name stays in `name` and `tapestryValue` becomes the node's content, which isn't built.
- **§8's sentence on the offload** gains Decision 9's caution.
- **§21** gains four one-line entries, each pointing to §29: tapestryValue, tapestryCache, Packed and Expanded.
- **The table of contents** gets §29's new title and anchor, and the **Last updated** line a new first entry.

### 4. CLAUDE.md

The fourth invariant is one paragraph on one line, and stays one line, so the file stays at 190.

- In that line, "the tapestry LMDB is a subordinate cache;" becomes: "the tapestry LMDB's cache is a subordinate cache, and any value it holds that exists nowhere else is part of the self (BIBLE §29; decided, not built);".
- In the same line, the list of what may not destroy locally authored state gains "cache rebuild".
- The heading, and principles 1 to 3, stay as they are.
- The same commit adds a row to `engineering-team/CHANGELOG.md` (lint L10). `scripts/harness-budgets.txt` is not touched.

### 5. The pointer lines

One italic line at the decision it amends, in the form ADR 0020 uses for ADR 0042. Each record's own words stay.

- `engineering-team/decisions/done/self-ontology/0001-ratify-the-self-ontology.md`, at its Decision: amended by this ADR's Decision 8.
- `engineering-team/decisions/graph-operations-foundation/0005-field-mapping.md`, at its Decision 8: amended by Decision 6.
- `engineering-team/decisions/graph-operations-first-slice/0020a-the-document-a-schema-describes.md`, at its Decisions 3, 4 and 9: amended by Decisions 10 and 4.
- `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md`, at D10 and at D11: amended by Decisions 2, 7 and 10, and reversed by Decision 3.

### 6. The handoff doc

It stays 🔴 OPEN. Under its Status line it gains a line in the form docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md uses: partly ratified, with the date, this story and this ADR; C3, C10, C4, C5 and C6 are in BIBLE §29 and §30; C1, C2 and C7 to C9 wait for stories 2 and 3; the research half is held.

### 7. OPEN.md

Rows 137 and 139 stay open. Each gains a dated note:

- **row 137:** what the store is for is answered here, as two tables. What a node owes the cache table waits for story 2.
- **row 139:** the cache is never the copy that counts (Decision 5). So a derive that keeps a section from its cached entry after the node's own content changed is wrong, as ADR 0020a's Decision 3 already says. The fix is the build's.

### What the Reviewer checks

- Every claim about today's code and docs, here and in the BIBLE, against the branch's base. The file and line references above are from `2bc71e481`.
- That no sentence in §29's model or §30 says an instance does something it doesn't (AC-8).
- The BIBLE's table of contents, §-links and anchors.
- `wc -l CLAUDE.md` is 190, the changelog row is in the same commit, and `bash scripts/harness-lint.sh` is clean.
- `npm test`, read with `npm run gate:status`, shows no suite failing that passes on the base.

## Out of scope

- **Stories 2 and 3:** what a Word is and what a validation node judges (C1, C2), and the pointer (C7 to C9).
- **The research half** (R1 to R6), which is held.
- **Every build,** the offload's guard among them.
- **Any write to the owner's glossary.**
- **An answer to any open question** (Decision 13).
- **The design of the cache operations** (Loom A10.36).
- **How a backup carries the value table,** the serialization mode and the backup pipeline that BIBLE §30 leaves open.
- **A multi-tenant instance,** where §30 already says "me" is the owner's slice.
- **Where Tapestry Improvement Proposals live** (the handoff doc's question 14).

## Amendment 1 (2026-12-01, at Implementation) — what the status route counts

Fact 6 says the stores are empty. The route it read counts less than that, so the claim is narrowed. No decision changes.

- `GET /api/tapestry-key/status` counts the nodes that have an address, a `uuid` or an `id`, and looks up the store only under those nodes' tapestryKeys (`src/api/tapestry-key/index.js:38–88`).
- So the table's fourth column is the addressed nodes, every one of which has a tapestryKey. Its fifth is how many of those have an entry in the store: none, on all three instances.
- An entry under the tapestryKey of a node that has since been deleted would not show. `graph delete-node` leaves one behind (ADR graph-operations-first-slice/0026, Decision 13). It is a cache leftover, which a rebuild may drop.
- Where this ADR says a store is empty, read: no addressed node has an entry in it. That is what BIBLE §29 says.
- What rests on the fact still holds. No `json` tag is offloaded on any of the three, so nothing sits in a store as its only copy, and nothing has to be carried over before the store changes shape.

## Amendment 2 (2026-12-01, after review round 1; corrected in place since) — corrections of fact, the offload, and the notes that follow

Review round 1 ([the review](../../reviews/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md)) found errors of fact in the Context, a rule in Decision 9 whose condition is not enough, and docs the Implementation notes did not reach. The text above stays as the owner accepted it, but for one line of its header: the Date line, which now records the two amendments and his acceptance of them. This amendment says how to read the rest, and it is the owner's to accept, as the ADR was. Review round 2 then found one sentence of this amendment wrong, on which nodes an offload costs their content (part 3), and nine smaller points, most of them in this amendment. Its text is corrected in place, since it had not been accepted. Review round 3 left eight optional points of wording, five of them in this amendment, and they are taken here too, at the owner's word.

**Accepted.** The owner accepted Amendments 1 and 2 on 2026-12-01, after the review's fourth round ("Accept both"). From here this text changes only by another amendment. One clause he accepted knowing it says too much, the backup clause of part 3: it is recorded in OPEN.md row `2026-12-01-offload-can-lose-node-content`, with the wording that corrects it.

No decision changes direction. Two rules inside decisions change: Decision 9's rule for the offload loses its condition (part 4), and Decision 8's sentence on what a Neo4j backup restores gains one (part 5). Part 6 also adds a rebuild to Decision 10's list, a twelfth ADR to Decision 11's count, and a way to read the statements that carry no mark. None of those is a rule.

**1. Fact 2: which files read a node's name from `tapestryValue`.** "Ten" is wrong, and a list is safer than a new count. At `2bc71e481`, under `src/`:

- **Nine files choose in a query,** with `coalesce(x.tapestryValue, x.name)`: `src/api/normalize/index.js`, `src/operations/reads.js`, `src/operations/resolve.js`, `src/operations/rules/property-has-one-parent.js`, `src/operations/catalog/rules/_rules.js`, and `_enumerations.js`, `_nodes.js`, `delete-node.js` and `search.js` under `src/operations/catalog/graph/`.
- **One more chooses in JavaScript,** as `_nodes.js` also does: `src/operations/catalog/export/_scope.js`.
- **Two read it through an alias,** `n.tapestryValue AS value`, and take that before `name`: `src/operations/catalog/graph/_properties.js` and `src/operations/catalog/graph/update-node.js`.
- **Two select it beside `name` and choose nowhere themselves:** `src/operations/catalog/export/_own.js`, which hands both to `_nodes.js`, and `src/operations/catalog/graph/_concepts.js`, for a rename.

So twelve files take a name from `tapestryValue` first, and fourteen read it. The five writers stand. Seven files also call a node's name "its tapestryValue" in the description of an operation: `src/operations/reads.js`, and `_elements.js`, `_enumerations.js`, `_memberships.js`, `create-element.js`, `create-set.js` and `update-node.js` under `src/operations/catalog/graph/`. Where the Consequences say "Ten files read a name from `tapestryValue`", read this list: every file on it changes before content is written to `tapestryValue`.

The handoff doc counted five readers. Its §5 is corrected in this change to give the nine of the first bullet and to point here (the owner's word, passed on 2026-12-01).

**2. Fact 3: the volumes.** `docker-compose.yml` gives the container four volumes, not three: `tapestry-neo4j` (at `/var/lib/neo4j/data`), `tapestry-strfry`, `tapestry-data` and `tapestry-logs`. The store is on none of them, as fact 3 says.

**3. Fact 5: who can offload, from where, and what it loses.**

- **Who.** Both routes are `OWNER_ACTION` (`src/middleware/routeAccess.js:475–476`), which admits the owner, admins and direct-local callers (`:12`). Where this ADR says the routes are "the owner's" or that "an owner" offloads, read: the owner, an admin or a direct-local caller.
- **Two buttons, not one.**
  - A node's Overview page has "Offload", for that node's tag (`ui/src/pages/nodes/NodeOverview.jsx:155–163`; the lines fact 5 cites, `:57–76`, are in its handler). It calls `POST /api/tapestry-key/offload`.
  - The Dashboard has "Offload N tags" (`ui/src/pages/Dashboard.jsx:695–704`). It calls `POST /api/tapestry-key/offload-all` after one confirm prompt (`:559–576`), which moves every inline `json` tag on the instance. It shows to the owner and to admins whenever every addressed node has a tapestryKey and any tag is inline (`:520`, `:614–615`). That is what all three instances of fact 6 return.
- **The install guide told operators to click it.** README.md's step 8 said of the Dashboard's two lines: "Click the blue buttons on each line." This change corrects it (part 7).
- **What the next derive does.** It writes its document over the offloaded entry, under the same tapestryKey (`src/lib/tapestry-derive.js:130`). The word deriver starts from that entry only when it has a `word` block (`src/lib/derivers/word.js:61–63`). When it has none, the deriver looks at the `json` tag, finds the pointer to the same entry, and starts from an empty document (`:65–77`, `:94`). The set deriver, which derives a `Set` and a `Superset`, does the same (`src/lib/derivers/set.js:31–47`, `:104`). So an offloaded JSON with no `word` block is not carried into what the derive writes, on any instance, with a volume and a backup or without.
- **Whose only copy it is.**
  - **A node whose signed letter is in the instance's own relay** has there the JSON as the letter has it (ADR graph-operations-first-slice/0020a, "New debt and follow-ups"). What the graph changed since the letter is not there: a graph write changes the node and signs nothing, and the letter differs from the node until `export nostr` sends a new one (`src/operations/catalog/graph/update-node.js:324–327`; ADR graph-operations-first-slice/0021, Decision 15). After an offload those changes are in the store's entry, and, where the write recorded them, value by value in the graph's change entries (`update-node.js:331–332`; `src/operations/changes.js:150–154`), from which nothing rebuilds a node today.
  - **A node with no letter** has its JSON nowhere else.
  - **A node whose letter is not in the instance's own relay,** such as one `import nostr` made from another relay, has it nowhere else on the instance, since that import keeps nothing in the relay (BIBLE §6). The relay it was read from may still hold its letter.
  - **Outside Neo4j, the LMDB and the relay,** the firmware's files can give the JSON of one of the firmware's own nodes, as the firmware has it, and a backup made before the offload has the JSON of each node the graph then held, as it was then. Neither has what was changed on the instance since.
  - Where this ADR and the BIBLE say the offload moves a node's "only copy", read: its only whole copy, for every node but one whose letter in the instance's own relay still matches it.

**4. Decision 9: the rule for the offload has no condition.** As accepted, it reads: "an owner doesn't offload a `json` tag on an instance whose store is on no volume and in no backup". Part 3 shows that a volume and a backup are not enough while the store has one table. The rule reads: **no one offloads a `json` tag, on any instance.** Whether the routes are then closed, or turned into a write to the value table, stays open (Decision 13, e). (**Drafting,** new after review, for the owner to accept with this amendment.)

**5. Decision 8 and Implementation note 2: what a Neo4j backup restores.** "A Neo4j backup restores the self in full" holds "only while the value table is empty" in the model, where a value that exists nowhere else can be in no other place. Today the offload can put one in the store's single table, and a backup doesn't carry it (`src/operations/catalog/lifecycle/_common.js:29`). So for today the sentence has two conditions: no `json` tag is offloaded, and the value table holds no entry. Note 2's "as it is on every instance today" claimed more than was read. BIBLE §30's row gives both conditions, and says of today only what the three instances of fact 6 returned.

**6. Smaller corrections.**

- **Decision 11, "Eleven ADRs build on D11".** A twelfth does: ADR graph-rules/0002, which says a rename writes a node's "name, tapestryValue, name tag and sections".
- **Decision 10's list of rebuilds** leaves out the tapestry publish hook, which removes a node's entry and derives it again (`src/api/strfry/tapestryBrainWrite.js:115–116`; fact 4 names its remove). It is a rebuild, and the rule covers it.
- **"No decision above is built"** (above the table "Decided, and built today") against "almost none of it is built" (Implementation note 1). "Almost none" is the true one. Built today: a concept marks a field and names its property, which Decision 6 keeps (ADR graph-operations-foundation/0005), and a schema describes the full document, which Decision 4 keeps (ADR graph-operations-first-slice/0020a).
- **"The key".** Where the text says "the key", "that same key" or "one key" for a tapestryKey (fact 5, Option A's pros, "Why A over B", Decision 7, the table's row for Decision 10, and the Consequences), read tapestryKey, as "Four words need care" asks.
- **Marks.** "How to read the decisions" says each statement is marked, and some carry no mark. One of them is Decision 3's line that names leave `tapestryValue` before any content is written there, which BIBLE §29 leans on. None of the unmarked statements is in the owner's own words: where his words are given, they are quoted, and marked **Owner** or with their source (his deck, his glossary). So read every unmarked statement of Decisions 1 to 10 as **Drafting**. Some were first written in this ADR, as Decision 7 says of the name "the value table", and those are new at Architecture.
- **Amendment 1's last line** says "nothing sits in a store as its only copy". The two routes show less: that no `json` tag is offloaded, and that no addressed node's tapestryKey has an entry. Read: no `json` tag's content sits in a store as its only copy.
- **Implementation note 4's sentence for CLAUDE.md** has "any value it holds", where "it" can be read as the cache. It reads "any value the LMDB holds".

**7. The Implementation notes gain these edits.** All are docs. Each follows from a part above or from a point of the review.

- **README.md, step 8:** it no longer tells the operator to click the offload button, and says not to use it (part 4).
- **BIBLE §29:**
  - "Write / derive path" and §8 give the rule with no condition, and say what an offload loses and for which nodes (parts 3 and 4);
  - "Where it lives" says a derive pass rebuilds the store when one is run, and names the one thing that runs a pass on its own: the firmware install an instance can be set to run at start (`TAPESTRY_FIRMWARE_ON_BOOT`, off by default; `tools/firmware-on-boot.sh`);
  - "Where it lives" and the first obligation's status say whose only whole copy an offloaded tag is (part 3);
  - "Where the instances stand" names no deployment and points to fact 6;
  - the model's table says a value kept outside both stores is story 3's to ratify (Decision 2);
  - the obligations name the publish hook among the rebuilds, and say names leave `tapestryValue` first (Decision 3);
  - the open list says names leave first and the rest of the migration is open, as Decisions 3 and 13 have it;
  - the section, its obligations and the **Last updated** line no longer say that none of it is built (part 6).
- **BIBLE §21:** the tapestryCache row says it is ratified and not built.
- **BIBLE §30:** the Neo4j row (part 5).
- **CLAUDE.md:** "any value the LMDB holds", on the same one line, with its changelog row (part 6).
- **The handoff doc:** §0's "Not started" and "Next" lines agree with its header, and §5's row on `tapestryValue` gives part 1's readers.
- **docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md** gains a dated line under its header, which sends a reader of its §2, §3 and §6 to BIBLE §29 and §30.
- **The pointer at ADR 0020a's Decision 9** says the rule's new form isn't built.
- **The epic file** dates its sentence on what the spec called the store, and lists the guard on the offload.
- **OPEN.md row 137** names §30's block by its new title, and rows 137 and 139 give the word deriver's lines as they are today.
- **Two ledger rows** for part 8's follow-ups.

**8. The Consequences' follow-ups, as they now stand.**

- **The offload is a live risk, and a larger one than was written.** The owner or an admin can move the content of every inline `json` tag into the store with one button, and the install guide told operators to. No instance read has done it. The guard is code, so it is still not this story's. It is filed as OPEN.md row `2026-12-01-offload-can-lose-node-content`, for a task of its own ahead of the builds.
- **"The cache" for the whole store.** Loom A10.36's text, the catalog's §7 and OPERATIONS.md §16 say it. They are filed as OPEN.md row `2026-12-01-lmdb-called-the-cache-in-docs`.

## Amendment 3 (2026-12-11, Loom A11.29) — Decision 4's set-aside is how the graph operations judge a Word's own JSON

The owner answered the Tapestry Explorer PRD's open question 11 (Loom A11.29; its spec is [docs/loom/A11.29.md](../../../docs/loom/A11.29.md)). The Explorer's marks are stricter than the graph operations', by design (the PRD's D54). This amendment scopes one line of Decision 4. No other decision changes, and no code changes.

- **The line.** "A Word's tapestryValueJson is that document without the sections computed from the graph, and it is judged with those set aside." (**Drafting.**) ADR 0002's Decision 7 cites it in its rows for Packed and Expanded.
- **Read:** that is how the graph operations judge a Word's own JSON. They are the check on a write (ADR graph-operations-first-slice/0042, Decision 3), `graph list-misfits` (ADR dlist-watchlist/0003, Decision 3) and `graph describe-node`'s `fits` (ADR graph-operations-first-slice/0077). They stay as built.
- **The Explorer follows the owner's own answers,** the PRD's D30, D33 and D34, which he kept on 2026-12-11:
  - on a word's page and in a concept's Elements table, where a JSON Schema asks for `graphContext`, the Explorer looks for it in the Tapestry JSON, and a Word with none fails, with the reason that it has not been built. It judges the rest on the Word's JSON in the graph;
  - in "Advanced", each place that holds a Word's JSON is judged against the whole JSON Schema, with nothing set aside.
- **His words.** Offered "Make the tools agree", under which `list-misfits` and `describe-node` would also look in the Tapestry JSON, he chose "Differ by design (Recommended)". So for a Word with no Tapestry JSON, the Explorer says "Fails", the check on a write answers `waiting`, `list-misfits` doesn't list it, and `describe-node` answers `fits: true`.
- **What already reads as the Explorer does.** Decision 4's first point, that a concept's JSON Schema describes a Word's full document. ADR 0002's Decision 7, in its row for either state. Rule 7's check of a node as it stands (ADR 0042, Decision 2), which gives a node with no tapestryJson a finding marked `missing`.
- **What this leaves open.** Whether each place later gets a JSON Schema of its own stays with the PRD's open question 14 (Loom A11.31). Word's old allowed list of `wordTypes`, which the graph operations set aside (ADR graph-operations-first-slice/0104, Decision 20), stays with the PRD's open question 23, at the owner's word.

**Accepted.** The owner gave the answer on 2026-12-11. His merge of the pull request that adds this amendment accepts its wording.
