# Story 1: Ratify where a node's content lives, and which copy counts

**Status:** Done
**Created:** 2026-12-01
**Type:** Doc
**Mode:** Docs mode (Protocol-Spec Workflow, phase 3: Test Design skipped)
**Loom:** A10.54 — https://loom.brainstorm.world/t/A10.54 (the first of its three ADRs)

## Background

The owner wants large values, such as an image or a long text, kept in the Tapestry LMDB and not in Neo4j, so that Neo4j stays lean, with the node's tapestryKey as the pointer (2026-11-29). The Tapestry LMDB is the key-value store an instance keeps beside Neo4j: the tapestry-store of BIBLE §29, not strfry's LMDB. A tapestryKey is the random key every node carries.

Before building that, he wanted the protocol written down. He settled its core on 2026-11-30 as ten decisions, C1 to C10, recorded in [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md) §3. None is ratified or built. Loom task A10.54 ratifies them, and on 2026-12-01 the owner split that work into three ADRs. This story is the first. The other two, on what a Word is and on the pointer, rest on it.

**What this piece ratifies.** Five of the ten:

- **C3, the two names.** `tapestryValue` is a node's own content. tapestryCache is a copy the graph can rebuild.
- **C10, one schema, two documents.** A concept's JSON Schema describes the fuller document, the cache's. A Word's tapestryValue is that document without the sections computed from the graph.
- **C4, which copy counts.** A node is Packed while its imported JSON has not been unpacked into Neo4j properties, and then the JSON counts. It is Expanded once unpacked, and then the property counts. The cache never counts.
- **C5, which fields are properties.** The ones a concept marks, named as ADR graph-operations-foundation/0005 names them.
- **C6, what the LMDB holds.** Values that exist nowhere else, kept apart from copies the graph can rebuild.

**What the canon says today.** It says otherwise on four points:

1. **The LMDB is only a cache.** BIBLE §29 calls it "a rebuildable cache", "never a source of truth". BIBLE §30 calls it "a subordinate cache", "never a co-equal seat of self", and the fourth invariant in CLAUDE.md and ADR self-ontology/0001 say the same. It is on no Docker volume and in no backup.
2. **A node's `tapestryValue` is its name** (design D11, in docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md). The graph operations and the nostr import write it that way.
3. **A marked field's Neo4j property is a copy, and the JSON is the source** (ADR graph-operations-foundation/0005).
4. **Every node has tapestryJson, and only the derive step writes to the store** (ADR graph-operations-first-slice/0020a, Decisions 4 and 3). Large original content lives outside both stores (design D10).

**Why it can't wait for the build.** A value whose only copy is in the LMDB would sit in a store that the spec, and the code written from it, treats as free to drop. Today that store is lost when the container is recreated, the derive step writes over the entry under a node's tapestryKey, and the cache operations planned as Loom A10.36 check and rebuild it. A session that reads only CLAUDE.md would also set new work back to "the LMDB is a cache". Story self-ontology #1 closed the same risk for Neo4j. This one closes it one store over.

**Who is affected.** The owner, whose content is what a wrong rebuild destroys. Every contributor and agent session that touches storage, the derive step, rebuilds or backup. Whoever builds the cache operations (A10.36) and the stories that follow this one.

## User-facing description

As the owner of a Tapestry instance, I want the spec to say what a node's content is, where it and its rebuildable copy live, which copy of a piece of data counts, and which part of the Tapestry LMDB is part of me, so that large values can live in the LMDB without a rebuild, a cache operation or a recreated container destroying them, and so that nobody builds against the statements this replaces.

## Acceptance criteria

Each is checked by reading the document it names, against §3 of the handoff doc.

- [ ] **AC-1: An ADR records the decision,** under `engineering-team/decisions/tapestry-lmdb-protocol/`.
  - It decides C3, C10, C4, C5 and C6, each traceable to §3 of the handoff doc.
  - It says of each statement whether it is in the owner's words, with the date, or a drafting position he accepted. The handoff doc has not had his review, so his acceptance of the ADR is what confirms the drafting positions.
  - It weighs the alternatives, among them proposal P-168's own case against: large values stay outside both stores, as design D5 and D10 say now.
  - It names each record it amends, and what changes in each:
    - BIBLE §29 and §30, and the fourth invariant in CLAUDE.md;
    - ADR self-ontology/0001;
    - design D10 and D11;
    - ADR graph-operations-foundation/0005, whose naming and marking stay and whose direction changes;
    - ADR graph-operations-first-slice/0020a, Decisions 3, 4 and 9.
  - It lists what it leaves open (see Open questions), and decides none of it.
  - It says what has to be built before each statement holds on a running instance, and whether a firmware reinstall is needed.
- [ ] **AC-2: The BIBLE says what a node's content is, and what its cache is (C3).**
  - `tapestryValue` is a node's own content, in the format its validation node gives. It is on the node, in the `tapestryValue` property, when it is small, and in the LMDB when it is large. A node needs none when the graph already holds everything it would say.
  - tapestryCache is a copy the graph can rebuild. It is always in the LMDB, and it is never the only copy of anything.
  - `tapestryJson` means either one when the format is JSON, and `tapestryValueJson` and `tapestryCacheJson` say which. The Neo4j property is `tapestryValue` for every format.
  - A node's name is a property of its own, not its `tapestryValue`.
- [ ] **AC-3: The BIBLE says how one schema covers two documents (C10).**
  - A concept's JSON Schema describes a Word's full document, the one the LMDB holds with its `graphContext`, as ADR 0020a decided. Its precise name is tapestryCacheJson, and `tapestryJson` stays correct for it.
  - A Word's tapestryValue is that document without the sections computed from the graph, and it is judged with those set aside.
- [ ] **AC-4: The BIBLE says which copy counts (C4).**
  - A node is **Packed** while JSON imported from an outside source, such as a nostr event, has not been unpacked. Its tapestryValue is the copy that counts, and any properties it has are copies.
  - A node is **Expanded** once unpacked, and a node made on the instance starts Expanded. For a field that is a Neo4j property, the property is the copy that counts. For any other field, the tapestryValue is.
  - The tapestryCache is never the copy that counts.
  - **Unpacking** takes a node from Packed to Expanded. It writes each marked field from the JSON to its property, and from then on the property counts.
  - Every other copy of a piece of data is rebuilt from the one that counts.
- [ ] **AC-5: The BIBLE says which fields are properties (C5).**
  - A field is a Neo4j property when its concept marks it (`graph mark-field`), and the property is named `<concept key>_<field name>`, as in `dog_breed`. ADR 0005 decided both, and both stay.
  - What changes is the direction. Under ADR 0005 the property is a copy of the JSON's value. On an Expanded node it is the copy that counts.
- [ ] **AC-6: The BIBLE says what the LMDB holds (C6).**
  - It holds two kinds of entry, kept apart: values that exist nowhere else, and copies the graph can rebuild (the tapestryCache).
  - A value that exists nowhere else is backed up, and no rebuild overwrites or drops it. A rebuildable copy can be dropped at any time and is not backed up.
  - Which kind an entry is follows whether it is the only copy, not its file type. A large JSON that is still Packed is an only copy.
  - No value is written to the LMDB as its only copy before the LMDB is on a data volume and in `lifecycle backup` and `restore`.
- [ ] **AC-7: BIBLE §30 and CLAUDE.md say which part of the LMDB is the self.**
  - §30 says the values that exist nowhere else are part of the self, with Neo4j. What it asks for Neo4j's state holds for them: no rebuild may destroy them, and a backup carries them. The rebuildable copies stay the subordinate cache §30 describes.
  - §30's passages that say otherwise follow:
    - the stores table's LMDB row, and its "A Neo4j backup restores the self in full";
    - the asserted core's "all tapestry-LMDB derived JSON";
    - the LMDB's dual role, which gains a third.
  - The fourth invariant in CLAUDE.md says the same in a line. CLAUDE.md stays within its line budget (`scripts/harness-budgets.txt`), with no change to the cap.
  - Principles 1 to 3 read as before. Nothing here gates a signed event at write time or makes a view global.
- [ ] **AC-8: What is decided is kept apart from what is built.**
  - Wherever the BIBLE states one of these decisions, it also says what a running instance does today:
    - one store with no second table, on no volume and in no backup;
    - `tapestryValue` holding a name;
    - a marked field's property corrected from the JSON;
    - no state recorded on a node.
  - No passage that describes built behaviour is rewritten as if the decision were built. BIBLE §6's line that an imported node's `tapestryValue` is its name is one of them.
- [ ] **AC-9: The records this amends say so.**
  - ADR self-ontology/0001, ADR graph-operations-foundation/0005, ADR graph-operations-first-slice/0020a, and D10 and D11 in the graph operations design doc each get a line pointing to the new ADR. Their own words stay.
  - The handoff doc stays 🔴 OPEN, since only half of its core is ratified here. It gains a note saying which decisions were ratified and where they landed.
- [ ] **AC-10: The glossary's part is named, and nothing on the owner's instance changes.**
  - The ADR lists the glossary entries this decision changes and what each must then say: *tapestry value*, *expanded* and *duality*.
  - No entry on david.tapestry.ninja is edited in this story. (The owner chose this at the planning gate: open question 2.)
- [ ] **AC-11: What stays as it is.**
  - No code, firmware, config or wire format changes, and no firmware reinstall is needed.
  - C1, C2 and C7 to C9 are not ratified here, and neither is the research half (R1 to R6).
  - What the handoff doc lists under "What stays": design D5 and D9; ADR 0005's naming and marking; the `lmdb:` and `tapestry:` forms; ADR 0020a's rule that a schema describes the full document; a unique tapestryKey on every node.

**Checks for the Reviewer.**

- Each claim the ADR and the BIBLE make about today's code or docs is true on the branch's base.
- The BIBLE's table of contents, its §-links and its anchors resolve, and its **Last updated** line has a new first entry.
- CLAUDE.md is within its cap, and the commit that touches it adds a row to `engineering-team/CHANGELOG.md` (lint L10).
- `bash scripts/harness-lint.sh` reports no new violation.
- `npm test`, read with `npm run gate:status`, shows no suite failing that passes on the base.

## Concepts touched

None changes. Two firmware concepts are named in prose. The local stack did not answer during planning, so their handles are built from firmware's slugs, for the Architect to check against a live graph. `<SBA>` is the instance's own assistant (`GET /api/assistant/pubkey`).

- `39998:<SBA>:word` — word. Its JSON Schema describes the full document of AC-3 (read).
- `39998:<SBA>:neo4j-property` — neo4j property. Its description, and its first set's, say that a marked field's value on a node is copied from the element's JSON (ADR 0005). AC-5 reverses that on an Expanded node. The descriptions are firmware, so they change with the build, not here (read).

## Out of scope

- **The other two ratifications.** What a Word is, and what a validation node judges (C1, C2), is story 2. The pointer (C7 to C9) is story 3. Until story 2, "Word" here means what the glossary's *word* says today: a node whose content is JSON.
- **The research half** (R1 to R6: atoms, value nodes, the reduced state and the `.tsy` file), which is held.
- **Every build.** The handoff doc's §7 outlines seven steps. None starts here.
- **Answers to the handoff doc's open questions,** beyond what the owner gives at this story's gates.
- **The glossary entries the other pieces change:** *word*, *validation node*, *validation method* and *validity* (story 2), and *reduced* and *fully reduced state* (the research half).
- **Where Tapestry Improvement Proposals live** (the doc's question 14; Loom A7.1 and A7.2).
- **Loom proposal P-161,** which P-168 replaced. Marking it a duplicate is the owner's, on Loom's Proposals page.

## Open questions

**For the owner at the planning gate.**

1. **The handoff doc's open questions that this piece touches.** Four of §6's fourteen bear on it, and each is the owner's to answer. The recommendation is that the ADR records all four as open, with what the doc says so far, and decides none. Any he answers now go in as decided.
   - **Question 1, how an element records its state.** Packed and Expanded can't be told apart by looking, since a node can hold both a JSON and properties.
   - **Question 2, what "large" is,** and the ceiling for one value in the LMDB.
   - **Question 5, other people's nodes.** Drafting's position, which the owner hasn't confirmed: a node made from someone else's letter stays Packed for good, since the instance never edits a peer's node (design D4).
   - **Question 6, the migration.** The order in which names move out of `tapestryValue` and JSON moves in, and whether a letter's `json` tag stays as the record of what was received.
2. **When the glossary changes.** The recommendation is one pass after the third ADR is accepted, as a story of its own, with this ADR naming the entries it changes (AC-10). The entry *tapestry value* is changed by all three ADRs, and each edit is a write to the owner's instance that waits for his yes. The other way is to edit, with this story, the two entries that only this piece changes: *expanded* and *duality*.
3. **The book's acceptance frame.** This story opens a book, [tapestry-lmdb-protocol](../../audits/tapestry-lmdb-protocol/book.md). Its frame restates proposal P-168's story list: the ratification, then the builds. The owner confirms or changes its bullets.

**Settled by the owner at the planning gate, 2026-12-01** ("Approve as recommended"):

1. The ADR records the four questions as open, with what the handoff doc says so far, and decides none.
2. The glossary changes in one pass after the third ADR, as a story of its own. AC-10 stands as written.
3. The book's acceptance frame is confirmed.

The wording below stands too.

**Wording, for the owner to change if he wants.**

- **"The copy that counts"** stands where the handoff doc says "home". "Home" is the doc's own drafting word. The owner's words are "source of truth" and "The property wins", and the Loom task says "which copy counts".
- **`tapestryJson`,** as the BIBLE, the code and the handoff doc spell it. The glossary also writes "tapestry JSON" and "tapestryJSON".
- **tapestryKey in full,** never "the key". The glossary's *key* is a concept's camelCase name in JSON, and its *uuid* is a node's a-tag.

**For the Architect.**

- **How the BIBLE keeps decided apart from built** (AC-8) is the main judgment call. ADR self-ontology/0001 did it with three blocks: ratified, binding but not yet enforced, and open.
- **The offload routes.** Today's `POST /api/tapestry-key/offload` and `/offload-all` already move a `json` tag's only copy into the store, where the derive step then writes over it (ADR 0020a, fact 10; OPEN.md row 137). The ADR says where that stands under C6.
- **The LMDB's limits.** P-168's case against says the LMDB's limits for large values were not checked. The ADR says what was checked, and what waits for measuring (question 2).
- **OPEN.md rows 137 and 139** ask what a node owes the store, and why the word deriver rebuilds from its own cached output. C3, C4 and C6 bear on both. The ADR says how far it answers each.
- **The glossary's *duality*** is not on the handoff doc's list of entries to revise. It says "The topological form is the source of truth" and calls the serialized form "a derived artifact". It also describes the Packed state without the name: "Imported data may initially exist only in serialized form", entering "the key-value store first".
- **A count to redo.** The handoff doc counts five files that read a name from `tapestryValue`. The branch's base has more.
- **Test Design is skipped** (docs mode). Nothing here is executable.

## Deviations

Small calls made at Implementation, each inside the ADR's decisions:

- **BIBLE §29's "Migration status (as of 2026-07)" paragraph became "Where the instances stand (2026-12-01)",** which says what the three instances of the ADR's fact 6 returned, without its numbers. The ADR's notes name three changes to the description of today's store, and this is a fourth. The old paragraph said "The offload is incremental and ongoing", which would have sat beside the new caution not to offload. It also pointed to README.md's install step, which told operators to offload: that step was missed here and corrected after the review (below).
- **§29's opening paragraph was reworded,** above "The model". It calls the store the Tapestry LMDB, drops "for serialized / derived per-node representations", and says what the section now covers. The ADR's notes don't list it.
- **"What a concept's schema describes" changed at its end as well.** Its "until the store is backed up" gave way to "which ADR tapestry-lmdb-protocol/0001 makes permanent for the cache table". The ADR's notes name only the tapestryCacheJson change to that paragraph. This one follows its Decision 10.
- **The handoff doc's Status line changed, as well as gaining a line.** "Nothing is built or ratified yet" became "Nothing is built yet. Half of the core is ratified (next line)". The ADR's notes only add the line under it, and the two would otherwise have contradicted each other.
- **The spec stays in the BIBLE, with nothing under `protocols/`.** The Protocol-Spec Workflow sends a ratified wire format to `protocols/`. This decision changes no wire format: it is how one instance stores a node's content, which BIBLE §29 already owned.

**After the review (2026-12-01).** The review found errors of fact in the ADR, a rule for the offload whose condition was not enough, and docs the ADR's notes did not reach. The ADR gained Amendment 2, and the second round of edits follows its part 7:

- README.md's install step no longer tells operators to click the offload button;
- BIBLE §29, §21, §30 and §8 are corrected, and CLAUDE.md's invariant says "any value the LMDB holds";
- the handoff doc's §0 agrees with its header, and its §5 gives the files that read a name from `tapestryValue`, a correction the session that wrote the doc passed on with the owner's word;
- docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md, the pointer at ADR 0020a's Decision 9, the epic file and OPEN.md rows 137 and 139 each gain or correct a line;
- two ledger rows are new: `2026-12-01-offload-can-lose-node-content` and `2026-12-01-lmdb-called-the-cache-in-docs`.

One point of the review asked for no change: the wording of the book's frame is the owner's.

**After the review's second round (2026-12-01).** It found one sentence wrong, in three places. A node whose signed letter is in the instance's own relay has there only the JSON as the letter has it, and what the graph changed since is not there. BIBLE §29, Amendment 2 and the offload's ledger row now say so, and BIBLE §8 and two more lines of §29 are worded to match. Nine smaller points are corrected with it. Most are inside Amendment 2, whose text was changed in place, since the owner had not accepted it.

**After the review's third round (2026-12-01).** It left eight optional points of wording, each with the words it asks for. The owner asked for them before he accepts the amendments ("Fix them first"), and they are applied as the review words them: in BIBLE §29, in Amendment 2 and in the offload's ledger row. One of the eight needed no edit of its own, since another's wording covers it.

## Linked artifacts

- Design: [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md), §3 (C3, C4, C5, C6, C10), §5 and §6
- Loom task: A10.54, drafted from proposal P-168
- Epic: [tapestry-lmdb-protocol](../../epics/tapestry-lmdb-protocol.md)
- Book: [tapestry-lmdb-protocol](../../audits/tapestry-lmdb-protocol/book.md)
- ADR: [tapestry-lmdb-protocol/0001](../../decisions/tapestry-lmdb-protocol/0001-where-a-nodes-content-lives-and-which-copy-counts.md)
- Test plan: none (docs mode)
- Review: [reviews/tapestry-lmdb-protocol/1](../../reviews/tapestry-lmdb-protocol/1-where-a-nodes-content-lives-and-which-copy-counts.md)
