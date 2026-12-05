# Story 2: Ratify what a Word is, and what a validation node judges

**Status:** Done
**Created:** 2026-12-03
**Type:** Doc
**Mode:** Docs mode (Protocol-Spec Workflow, phase 3: Test Design skipped)
**Loom:** A10.54.b — https://loom.brainstorm.world/t/A10.54.b (the second of A10.54's three ADRs)

## Background

The owner settled the core of the Tapestry LMDB protocol on 2026-11-30 as ten decisions, C1 to C10, recorded in [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md) §3. Loom task A10.54 ratifies them in three ADRs. [Story 1](./1-where-a-nodes-content-lives-and-which-copy-counts.md) ratified five of them as ADR tapestry-lmdb-protocol/0001: a node's own content is its tapestryValue, a copy the graph can rebuild is its tapestryCache, and a node's state, Packed or Expanded, says which copy counts. This story is the second. The third, on the pointer, follows it.

**What this piece ratifies.** Two of the ten:

- **C1, what a Word is.** A node is a Word if and only if its validation node is a JSON Schema. A validation node is the node that says what a valid element of a concept is, and it gives the format of the element's tapestryValue. So a node's value can be a file, such as a JPEG, and that node is not a Word. Every node is still an element of a concept.
- **C2, what a validation node judges.** The element's whole Neo4j node: its tapestryValue, its tapestryCache and its other properties. It says what each state requires.

**What the canon says today.** On three points it says otherwise, or less:

1. **A Word is defined by its content.** Firmware's `word` concept and the glossary's *word* both say "A node whose content is structured JSON data." BIBLE §29 says "For a Word, a node whose content is JSON, the tapestryValue is JSON". ADR 0001 used that meaning "until story 2 ratifies C1".
2. **Every node has a Word's JSON.** Decision 4 of ADR graph-operations-first-slice/0020a is headed "Every node has tapestryJson; that is the default the exceptions may relax." The derive step picks a deriver by a node's label, and each of the two it has builds a `word` block and a `graphContext` (`src/lib/derivers/`). The BIBLE says it in passing too. §21's *Word-wrapper* reads: "The canonical JSON format where every node's data includes a `word` section plus type-specific sections."
3. **A validation node judges one JSON document.** BIBLE §10's rule 4 reads "Elements MUST validate against their concept's JSON Schema: a node's fully realized tapestryJson does". ADR 0020a's Decision 1 decided that, and the rulebook's rule 7, `element-fits-schema`, enforces it ([docs/GRAPH_RULES.md](../../../docs/GRAPH_RULES.md)). The owner's glossary says the same of the tapestry value. Its *validation node* reads: "the tapestry value of the element at the end of each such thread must validate against it". None of the four speaks of the node's other properties, or of its state.

**What is built.** JSON Schema is the only validation method that code checks, and rule 7 is the rule that checks it. Every concept firmware ships has a JSON Schema of its own, `image`, `image-type` and `image-validation-script` among them, and those three have no element on staging (read 2026-12-03). The relationship types that the glossary's *validation method* names for JPG and PNG validation nodes are on the owner's instance and not in firmware. This story changes what the spec says. It changes nothing a running instance does.

**What story 1 left to this one.**

- **Which nodes have a tapestryCacheJson.** ADR 0001 says of ADR 0020a's Decision 4: "Which nodes have one is story 2's, with C1." The handoff doc's §5 answers "Only a Word has one (C1)", and has the derive step skip a node that isn't a Word.
- **What a node owes the cache table,** which "stays ADR 0020a's Decision 4 until story 2" (ADR 0001, Consequences). OPEN.md row 137 asks the same.
- **The word itself.** BIBLE §29 ends: "What a Word is, what a validation node judges, and how a node points at a value in the LMDB are ratified separately: stories 2 and 3 of the epic `tapestry-lmdb-protocol`."
- **Its list of glossary entries.** ADR 0001, Decision 12: "Stories 2 and 3 add their own entries to this list."

**Why now.** The third ADR and the later builds rest on it:

- C9, which the third ADR ratifies, describes a file that enters the graph as a node of its own, "an element of a concept whose validation method isn't JSON Schema". That is C1's node that isn't a Word.
- The derive step can't skip "a node that isn't a Word" (the handoff doc's §7, step 6) until the spec says what one is.
- The state on the node, and unpacking (step 5), need what each state requires.
- The first concept whose elements aren't Words (step 7) has no place in a spec that gives every node a Word's JSON.

Until then BIBLE §29 carries a meaning of "Word" that the owner has already replaced.

**Who is affected.** The owner, whose graph and glossary these words describe. Every contributor and agent session that touches validation, the derive step or the rulebook. Whoever builds steps 5 to 7, and whoever runs the glossary pass after the third ADR.

## User-facing description

As the owner of a Tapestry instance, I want the spec to say what makes a node a Word and what a concept's validation node has a say over, so that a node whose content is a file can be an element of a concept without being given a Word's JSON, a concept can say what its elements must carry in each state, and nobody builds against the statements this replaces.

## Acceptance criteria

Each is checked by reading the document it names, against §3 of the handoff doc.

- [ ] **AC-1: An ADR records the decision,** under `engineering-team/decisions/tapestry-lmdb-protocol/`.
  - It decides C1 and C2, each traceable to §3 of the handoff doc.
  - It says of each statement whether it is in the owner's words, with the date, or a drafting position he accepted. The handoff doc has not had his review, so his acceptance of the ADR is what confirms the drafting positions.
  - It weighs the alternatives, among them the canon's present answers: a Word defined by its content, and a validation node that judges the tapestryValue alone.
  - It names each record it amends, and what changes in each:
    - BIBLE §29, and the BIBLE's other statements of what a Word is or what is validated;
    - ADR graph-operations-first-slice/0020a, Decisions 1 and 4.
  - It says how far it answers the two points story 1 left: which nodes have a tapestryCacheJson, and what a node owes the cache table (OPEN.md row 137). ADR 0001 is not amended, since it left those points to this story by name.
  - It lists what it leaves open (see Open questions), and decides none of it.
  - It says what has to be built before each statement holds on a running instance, and whether a firmware reinstall is needed.
- [ ] **AC-2: The BIBLE says what a Word is (C1).**
  - A node is a Word if and only if its validation node is a JSON Schema.
  - The validation node gives the format of a node's tapestryValue. A tapestryValue need not be JSON: it can be a file, such as a JPEG, and a node whose value is a file is not a Word.
  - Every node is an element of at least one concept, Word or not. Design D9 stands.
  - A node has one format. Several JSON Schemas can judge one Word, each its own section of the JSON, and a node is never both a file and a Word.
  - Only a Word has a tapestryJson, so the tapestryValueJson and the tapestryCacheJson of ADR 0001 are a Word's. The derive step builds no JSON for a node that isn't a Word.
- [ ] **AC-3: The BIBLE says what a validation node judges (C2).**
  - It judges the element's whole Neo4j node: its tapestryValue, its tapestryCache and its other properties.
  - A validation node belongs to a concept. A state belongs to an element, as ADR 0001 has it (Decision 5). So the validation node says what each state requires. For a Word:
    - **Packed:** the tapestryValue fits the schema. Properties are optional, and any that exist are copies.
    - **Expanded:** each marked field is on the node, with the type its property node gives, and is the copy that counts.
  - What it requires of a Word's tapestryCache is what ADR 0020a decided and ADR 0001 named: the fully realized tapestryCacheJson fits the schema.
- [ ] **AC-4: What is decided is kept apart from what is built.**
  - Wherever the BIBLE states one of these decisions, it also says what a running instance does today:
    - the derive step builds a Word's JSON for every node it has a deriver for;
    - a concept's JSON Schema is applied to a node's JSON: its tapestryJson, or the JSON a write builds (rule 7). ADR 0020a's Decision 1 says "Every reader judges this one document";
    - no node records a state, as ADR 0001 found;
    - firmware ships no concept whose validation node isn't a JSON Schema, and no code checks a file.
  - Every such statement is marked ratified and not built, the rows of §21 among them.
  - No passage that describes built behaviour is rewritten as if the decision were built. BIBLE §10's rule 4, which rule 7 enforces as it reads, is one of them.
- [ ] **AC-5: The records this amends say so.**
  - ADR 0020a gets a line at each of Decisions 1 and 4 pointing to the new ADR. Its own words stay.
  - BIBLE §29's last line names only what is still to ratify: the pointer, in story 3.
  - The handoff doc stays 🔴 OPEN, since the pointer is not ratified. Its header and its §0 both say C1 and C2 are ratified and where they landed, and they agree.
  - The epic file's lines for stories 1 and 2 are current.
  - OPEN.md row 137 gains a dated note saying how far this answers it.
- [ ] **AC-6: The glossary's part is named, and nothing on the owner's instance changes.**
  - The ADR lists the glossary entries this decision changes, and what each must then say. The handoff doc names four: *word*, *validation node*, *validation method* and *validity*. Planning's read of the glossary on 2026-12-03 found six more that speak of the tapestry value alone, or describe an image another way: *validation thread*, *class thread validation*, *tapestry value*, *node type*, *image* and *validation tool*. The ADR checks each of the ten.
  - It also names what is on the owner's instance and says the same without being a glossary entry: his concept graph rule *validation*, and the concept *validation method* with its three elements.
  - Nothing on david.tapestry.ninja is edited in this story. The entries change in one pass after the third ADR, each edit with the owner's yes (settled at story 1's planning gate, 2026-12-01).
- [ ] **AC-7: What stays as it is.**
  - No code, firmware, config or wire format changes, and no firmware reinstall is needed.
  - The rulebook is not edited. Its entries are installed as firmware's `graph-rule` elements, so a change to one is a firmware change. The ADR says what rules 7, 8 and 12 must say once a concept whose elements aren't Words is built.
  - C7 to C9 are not ratified here, and neither is the research half (R1 to R6).
  - Design D5 and D9 stand, and so does ADR 0001. ADR 0020a's rule that a schema describes the full document stands for every Word.
  - Nothing here says what happens to a node that doesn't fit. Rule 7 refuses only the owner's and the admins' own writes, and reports an element an import brought in. The glossary's *validity* says a graph "doesn't have to be valid to work". Principles 1 to 3 in CLAUDE.md read as before: no signed event is gated at write time, and no view is made global.

**Checks for the Reviewer.**

- Each claim the ADR and the BIBLE make about today's code, firmware or docs is true on the branch's base.
- Every quotation is word for word, and every `file:line` citation holds the text it is cited for. A second reader checks both against the sources, independently of the review.
- A search of the repo's docs for statements that say the opposite, such as "every node" having a Word's JSON, with what it found recorded.
- The BIBLE's table of contents, its §-links and its anchors resolve, and its **Last updated** line has a new first entry.
- CLAUDE.md is not changed. It is at its line cap.
- `bash scripts/harness-lint.sh` reports no new violation.
- `npm test`, read with `npm run gate:status`, shows no suite failing that passes on the base.

## Concepts touched

None changes. Nine firmware concepts are named in prose. The local stack did not answer during planning, so their handles and element counts were read from staging's public summaries on 2026-12-03 (`/api/concept-graph/summaries`). `<SBA>` is the instance's own assistant (`GET /api/assistant/pubkey`).

- `39998:<SBA>:word` — word, 507 elements. Its description, "A node whose content is structured JSON data.", is the meaning C1 replaces. The description is firmware, so it changes with a build, not here (read).
- `39998:<SBA>:json-schema` — json schema, 46 elements. Each is a validation node (read).
- `39998:<SBA>:validation-tool` — validation tool, 46 elements. It is firmware's word for a validation node (read).
- `39998:<SBA>:validation-tool-type` — validation tool type, 2 elements: the headers of `json-schema` and `image-validation-script` (read).
- `39998:<SBA>:node-type` — node type, 2 elements: the headers of `word` and `image` (read).
- `39998:<SBA>:image`, `39998:<SBA>:image-type` and `39998:<SBA>:image-validation-script` — image, image type and image validation script. Each has a JSON Schema of its own, and no element (read).
- `39998:<SBA>:graph-rule` — graph rule, 12 elements, rules 7, 8 and 12 among them (read).

## Out of scope

- **The third ratification.** The pointer (C7 to C9) is story 3. It also has a word to check: the glossary gained an entry *pointer* after story 1, which calls a node's unique identifier its pointer, where the handoff doc's pointer is a value of the form `lmdb:<tapestryKey>`.
- **The research half** (R1 to R6: atoms, value nodes, the reduced state and the `.tsy` file), which is held. That covers what the validation node for Atoms checks, and the clash between the glossary's "Words are the atoms of the concept graph" and Atom.
- **Every build.** The derive step skipping a node that isn't a Word, the state on the node, and the first concept whose elements aren't Words are steps 5 to 7 of the handoff doc's §7. None starts here.
- **Firmware.** Its concept descriptions, its `image` concept (see For the Architect), and the relationship types for other validation methods all change with a build.
- **The glossary,** and every other write to david.tapestry.ninja.
- **Answers to the handoff doc's open questions,** beyond what the owner gives at this story's gates.
- **The guard on the offload,** which another session is planning as story 4 of this epic.
- **`protocols/`.** The letter form of a node that isn't a Word is not designed.
- **Promotion to `main`,** which waits for the owner's word.

## Open questions

**For the owner at the planning gate.**

1. **The handoff doc's open questions that this piece touches.** Two of §6's fourteen bear on it, and each is the owner's to answer. The recommendation is that the ADR records both as open, with what the doc says so far, and decides neither. Any he answers now go in as decided.
   - **Question 4, concepts whose elements aren't Words.** It has four parts:
     - what a validation node that isn't a JSON Schema holds, and whether one serves every image concept or each has its own;
     - where such a concept's superset sits, if not under Word's;
     - whether a file's node carries any property of its own, or everything said about it is in a Word that points at it;
     - what the validation node for Atoms checks, which belongs to the research half.
   - **Question 1, how an element records its state.** ADR 0001 already records it as open, and already has each node record one.
2. **Two drafting positions that the doc itself lists as open.** The recommendation is that the ADR records each as drafting's position and ratifies neither, since question 4 asks both:
   - C1's last sentence: "So what is said about a file, such as its title and description, belongs to a Word that points at the file's node."
   - §5's row on rule 8: "The superset of a concept whose elements aren't Words sits outside Word's."
3. **C2's line for the Reduced state.** Drafting gives a Word three lines: Packed, Expanded and Reduced ("no property is required"). The Reduced state is the research half's, and ADR 0001 ratified Packed and Expanded only. The recommendation is to ratify the first two lines, as AC-3 has them, and leave the third with the research half.
4. **Loom.** A10.54.b is proposed, with no owner and no decider, and it waits on A10.54.a, which Loom also shows as proposed. Nothing is claimed or written there without the owner's word. He says whether this session claims the subtask and records the pull request as its evidence, or leaves Loom to him.

**Settled by the owner at the planning gate, 2026-12-04** ("Approved. Enter architecture"):

1. The ADR records questions 4 and 1 as open, with what the handoff doc says so far, and decides neither.
2. The two drafting positions are recorded as drafting's, and neither is ratified.
3. C2's line for the Reduced state stays with the research half.
4. Loom had no recommendation, and the answer chose none, so nothing is claimed or written there. The question comes back at the architecture gate.

The wording below stands too.

**Wording, for the owner to change if he wants.**

- **"Validation node"** throughout, as the glossary has had it since 2026-11-20. "Validation tool" is named once, as firmware's and tapestry-cli's word for the same node.
- **"Word"** with a capital, as the handoff doc writes it, and `word` for the firmware concept. The glossary's entry is *word*.
- **"Judges"** stands for the owner's "jurisdiction" and "full authority". Loom's title for the subtask uses it, and the glossary's *tapestry value* does too.
- **"The element's whole Neo4j node"** stands for his "the entire neo4j node which is the element".
- **"A file"** stands for a tapestryValue that isn't JSON. His words: "a JPEG or an mpg or a binary or .sql or .csv or anything".
- From story 1, unchanged: tapestryKey in full, "the copy that counts", and `tapestryJson`.

**For the Architect.**

- **Which validation node C1 means, when a node has several.** An element ends a validation thread from each concept whose class thread reaches it (the glossary's *validation thread*), and `word`'s class thread reaches nearly every element (rule 8). Drafting's "a node has one format" is what keeps C1 whole. The ADR words the rule so that it holds for a node with several validation nodes.
- **Firmware's `image` is a concept of Words.** Its JSON Schema is "for the word JSON of image nodes" and "validates the metadata that describes an image, not the image file itself". It requires a `path`, the "Path or URL to the image file" (`firmware/versions/v1.0.0/concepts/image/json-schema.json`). The manifest's `sets.words` puts its superset under `word`'s, with sixteen others (`firmware/versions/v1.0.0/manifest.json`). So by C1 an element of it is a Word, and it is not the concept for JPEGs on the deck's slide 1. Firmware has no concept whose validation node isn't a JSON Schema: each of its 46 concept folders holds a `json-schema.json`.
- **Three accounts of an image.** The ADR ratifies C1 at the level C1 speaks, and names the rest as what the first image concept has to settle (question 4):
  - The tapestry-cli entries in the glossary (*node type*, *image*, *validation tool*) give an image node an `image` tag holding a path or a URL. A script checks it, and no JSON Schema does. Its content is "always external".
  - Firmware's `image`, as shipped, is the concept of Words above.
  - The owner's entries of 2026-11-20 and C1 join a validation node to its concept by a relationship type of its own, and make the tapestryValue "the JPEG itself". BIBLE §29 leaves a value kept outside both stores to story 3.
- **Nodes no concept reaches.** Rule 8's entry says person nodes and placeholders "are elements of no concept today", and it exempts tags and change entries as "parts of letters and of the history, not elements". A node with no validation node is not a Word by C1 as written. The ADR says what C1 means for each kind.
- **A label.** The handoff doc says the deck's JPEG node is "labelled `JPEG` and not `Word`". BIBLE §6's table of labels has no `Word`. Whether Word is a Neo4j label is not among the settled decisions.
- **Whether a node that isn't a Word has a tapestryCache.** C2 quotes the owner giving the validation node "full authority over the format not only of tapestryValue but also of tapestryCache", which a format other than JSON could use. §5 only has the derive step skip such a node.
- **C2's Expanded line and the fields that aren't marked.** It speaks of marked fields alone. ADR 0001 makes the tapestryValue the copy that counts for every other field, judged with the sections computed from the graph set aside. The ADR puts the two together.
- **The rulebook and firmware.** `node src/firmware/graph-rules.js` makes firmware's `graph-rule` elements from docs/GRAPH_RULES.md and each rule's code, and a stack-free test fails while the committed files differ. That is why AC-7 leaves the rulebook alone.
- **OPEN.md row 137** asks three things: when a node's entry must be fully derived, when its `word` section may be left out, and when the entry may be left out altogether. C1 answers the third for a node that isn't a Word. The exceptions for performance that ADR 0020a's Decision 2 expects are another matter, and stay open.
- **The BIBLE's lines to weigh,** on the branch's base: §29's model row (`BIBLE.md:2009`) and last line (`:2104`); §10's rules 4 and 11 (`:485`, `:492`); §21's rows *graphContext* (`:1740`), *tapestryValue* (`:1768`) and *Word-wrapper* (`:1771`), with no row yet for Word or for validation node; §19's third key design decision (`:1703`); §16's line on the word-wrapper format (`:1577`); §8 (`:454`). Some state a decision and need the mark of AC-4. Others describe what is built and stay.
- **The wire-format draft.** `protocols/drafts/tapestry-concepts.md` calls the word-wrapper "a canonical payload structure" "for all Tapestry nodes" (`:19`). It stays as it is while the letter form of a node that isn't a Word is not designed. The ADR says so.
- **The team's shared vocabulary.** NosFabrica/protocols' CONCEPTS.md, as it stood on its `main` on 2026-12-03, defines neither Word nor validation node. Whether it gains them is that repo's, after the third ADR.
- **Test Design is skipped** (docs mode). Nothing here is executable.

## Deviations

Small calls made at Implementation, each inside the ADR's decisions:

- **"What a Word is" follows the three bullets under the "Two names" table,** where the ADR's notes say after the table, so the bullets stay with the table they explain.
- **The BIBLE calls the rulebook's rule 7 `element-fits-schema`,** where the ADR says rule 7, since BIBLE §10 numbers another list of rules and its rule 7 is not this one.
- **"What an instance does today" also says that firmware names a kind of validation node for images, `image-validation-script`, and ships none** (`firmware/versions/v1.0.0/manifest.json`, `elements.validation-tool-types`). Without it, "Every validation node is a JSON Schema" could be read as saying firmware names no other kind.
- **§29 leaves out the Reduced state and the validation node for Atoms.** Both are the research half's, which §29 doesn't describe. The ADR records both (Decisions 7 and 11).
- **The handoff doc's list of the questions open by the owner's word gains question 4,** which he recorded as open at the planning gate.

## Linked artifacts

- Design: [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md), §3 (C1, C2), §5 and §6
- Loom task: A10.54.b, the second subtask of A10.54, which was drafted from proposal P-168
- Epic: [tapestry-lmdb-protocol](../../epics/tapestry-lmdb-protocol.md)
- Book: [tapestry-lmdb-protocol](../../audits/tapestry-lmdb-protocol/book.md)
- Rests on: [ADR tapestry-lmdb-protocol/0001](../../decisions/tapestry-lmdb-protocol/0001-where-a-nodes-content-lives-and-which-copy-counts.md)
- ADR: [tapestry-lmdb-protocol/0002](../../decisions/tapestry-lmdb-protocol/0002-what-a-word-is-and-what-a-validation-node-judges.md) (accepted 2026-12-04; the owner accepted its Amendment 1 the same day, after review round 4)
- Test plan: none (docs mode)
- Review: [reviews/tapestry-lmdb-protocol/2](../../reviews/tapestry-lmdb-protocol/2-what-a-word-is-and-what-a-validation-node-judges.md)
