# ADR 0002: `graph update-node` changes the owner's section kept beside any node, and takes `tolerate` for a partial fix

**Status:** Accepted
**Date:** 2026-12-05
**Story:** `engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.md`

## Context

Story 2 is the acceptance frame's second bullet: a tolerated item's fields are filled in later, another author's item included.

**Orientation.** The Concept Graph API didn't answer from the host on 2026-12-05 (`/api/concept-graph/summaries`, on :8080 and :7778), though the `tapestry` container was up. So I followed AGENTS.md §2's fallback ladder, as ADR 0001 did. The one concept the change touches is `39998:<TA>:graph-rule`, whose elements `node src/firmware/graph-rules.js` makes from the rulebook. Its handle should be checked again against a live graph. The rest is source.

**How update-node works today** (`src/operations/catalog/graph/update-node.js`):

- **Step 3.** `N.requireOwn` refuses every node that isn't the instance's own, by kind:
  - `person-node` for a person node;
  - `placeholder-node` for a placeholder;
  - `not-own-node` for another author's node, with a letter or with none.
- **Step 4.** After `made-elsewhere`, it refuses every one of firmware's own elements (`firmware-node`, naming its file), then a node in no concept but word (`not-an-element`).
- **Step 6.** It picks the concept whose section changes: `unknown-concept`, `reserved-key`, `not-its-concept`, `concept-needed`.
- **Step 7.** It reads the node's json tag (`unreadable-json`), and refuses `no-section` when the JSON lacks the concept's section.
- **Step 8.** It merges the fields into that section, after the rename if there is one. A name or slug in `fields` must be the node's, or what the section holds (`bad-fields`). Then the length limit.
- **Step 9.** A call that changes nothing answers `unchanged`, before any check.
- **Step 11.** For each concept whose section changed, it runs rule 7, then rule 10, with `{ every: true }`: one refusal names every finding, and its code is the first finding's.
- **Steps 12 and 14.**
  - It writes the json tags inline and the name tags.
  - It records `node-renamed` and one `field-changed` per field, `{ node, concept, field, was, now }`.
  - It answers `own: true` always, and `letterOutOfDate` whenever the node has a letter.

**Where a node's sections are kept** (`_memberships.js`, ADR graph-operations-first-slice/0022 Decision 2, ADR 0049 Decision 3).

- `M.keptIn(facts)` answers `'json-tag'` only for one of the instance's own nodes that is neither firmware's own element nor a firmware concept's header. It answers `'beside'` for every other node.
- For a node kept beside, `graph add-to-concept` writes the owner's section into the node property `tapestryOwnSections`: an object keyed by concept key, JSON text.
- `M.jsonOf(read, facts, 'beside')` reads it whole, as `{ view, base, own, tags, jsonTags, cached }`:
  - `base` is the letter's JSON, or firmware's file's;
  - `own` is the owner's sections;
  - `view` is `F.overlaySections(base, own)`: each section the owner keeps replaces the letter's section of that key whole.

**Who reads the owner's sections.**

- **The derive step** overlays them (`src/lib/derivers/word.js:97–99`).
- **The field mapping** does too (`F.mapNodes`, through `elementsOf`, `_fields.js:261–263`).
- **The rule `word-types-hold-concept-keys`** reads them (`:101–103`).
- **The import** keeps the property when it imports the letter again (`test/operations/import/nostr-order.test.js` IO7, `:207–250`, which story 1 relied on).

So a change to `tapestryOwnSections` is seen by every reader, and lasts.

**What story 1 left** (ADR dlist-watchlist/0001).

- add-to-concept takes `tolerate`. Its pieces live in add-to-concept itself:
  - `TOLERABLE`;
  - `toleratedOf` (Amendment 1 drops a closing "Nothing changed.");
  - the loop that collects both rules' findings and throws any it may not let through;
  - the `tolerated` item schema `{ rule, code, message, problems }`.
- `Sch.findingsOf` is in `_schemas.js`.
- The change `misfit-tolerated` is `{ node, concept, rule, problems }`.

**Constraints.**

- **The author's letter, and firmware's file, never change** (design D4; the story's Background). Nothing is signed.
- **Principle 4, BIBLE §30.** The owner's section kept beside a letter is the owner's own graph state, with no event behind it. It is written where the import and the derive step already keep it, and never rebuilt from the relay.
- **Principles 1–3.** The section is the owner's view of the item. Nothing here gates anyone's publishing, or filters at write time what another author's letter says.
- **The story's choices (2026-12-05).** A partial fix is strict unless tolerated, for every node alike. Every node kept beside gets the fix path. Listing current misfits is story 3.

## Options considered

### Option A — update-node learns where a node's sections are kept, and takes `tolerate` (chosen)

update-node reads `M.keptIn(facts)`.

- **One of the instance's own nodes, kept in its json tag,** takes today's path, step for step.
- **A node kept beside** has its one section changed in `tapestryOwnSections`, checked on the view (the letter with the owner's sections laid over it). The letter and its tags are never written.
- **What stays the author's is refused,** with the code its kind already has (`not-own-node`, `person-node`, `placeholder-node`, `firmware-node`):
  - a new name;
  - a section held only in the letter or the firmware file.
- **`tolerate`** is a new input, as add-to-concept's is. Its pieces move to `_schemas.js`, so the two operations share one list of what may be let through, one shape and one set of words.

Pros:

- AC1 names update-node, and agents already know it as the way to change a node's fields.
- One operation changes a section, whatever the node.
- `fields`, `description`, `concept`, the name and slug checks and the `field-changed` entries all carry over.
- The ledger row's fix shape is exactly this.

Cons:

- update-node grows a second path.
- Its four kind refusals now mean "this part is theirs" rather than "this node is theirs", so their declared words change.

### Option B — add-to-concept changes the owner's section on a repeat

A call to add-to-concept for a node already in the concept would merge its `fields` into the owner's section kept beside, instead of answering `already-element` with `differs`.

Pros: add-to-concept already writes `tapestryOwnSections`, and update-node is untouched.

Cons:

- It breaks add-to-concept's "safe to repeat: changes nothing, records nothing" and its `differs` answer, which story 22 made a contract.
- One node's fields would change through two operations, chosen by the kind of node.
- update-node needs `tolerate` for one of the instance's own nodes anyway (AC2).
- AC1 names update-node.

### Option C — a new operation for sections kept beside, such as `graph update-section`

Pros: update-node stays as it is.

Cons:

- One more write for agents to choose between, by a property of the node they can't see in its JSON.
- It would repeat update-node's merge, concept choice, name and slug checks, rule checks and entries.
- AC1 names update-node.

## Decision

We chose **Option A**. The fix path for every node is the operation that already fixes the instance's own nodes. The owner's section is written where every reader already looks, and the author's part stays refused.

We trade away update-node's single path, and the plain "this node is someone else's" meaning of its four kind refusals. Their words change; their codes and statuses don't.

### Decisions

1. **Where the node's sections are kept.** Step 3 becomes:
   - `facts = await N.whoseNode(read, key)`, refusing `unknown-node` as `requireOwn` does, with the same words;
   - then `kept = M.keptIn(facts)`.

   `requireOwn` is no longer called. A node kept in its json tag is one of the instance's own by `keptIn`'s definition (`facts.own === true`), so it would always pass.
   - **`kept === 'json-tag'`:** every later step is today's, with no change to what it reads, writes, refuses or records. The only additions are Decision 6's way-on sentence and Decision 7's `tolerated: []`.
   - **`kept === 'beside'`:** another author's node (an admin's included), a person node, a placeholder, one of firmware's own elements, or a firmware concept's header (which step 4 refuses `made-elsewhere`, as today: AC3).

2. **What stays theirs, for a node kept beside.** Each is refused with its kind's code, status 409 and `input: 'node'`, as `requireOwn`'s refusals are, so a caller that handles those codes today needs no change. The kinds are checked in `requireOwn`'s order: `person-node`, then `placeholder-node`, then `firmware-node` (`X.firmwareElementOf(facts.uuid)`), then `not-own-node`.
   1. **A new name.** It is checked in step 4, right after `made-elsewhere`, before `not-an-element`. A new name is `X.cleanName(inputs.name)` differing from the node's name; the same name given again is no rename, as today.

      The message says:
      - whose node it is, in `requireOwn`'s words: its label and address, and either "came from an event <author> signed" or "records <author> as its author, with no letter";
      - that its name is that author's (the person's, the event's, firmware's file's);
      - that update-node changes only the owner's own section kept beside it;
      - "Nothing changed.";
      - the way on:
        - `not-own-node`: graph copy-node (A10.24, to come) makes a copy of one's own;
        - `firmware-node`: the file, changed through lifecycle seed-firmware (A10.37);
        - `placeholder-node`: importing the event;
        - `person-node`: none.
   2. **A section held only in the letter or the file.** For a call that changes a section, step 7 looks for it under the concept's key in two places, in this order:
      - **The owner's sections hold an object under the concept's key:** that section changes (Decision 3).
      - **Else, the letter's or file's JSON (`base`) holds an object there:** the section is theirs, and the call is refused with the kind's code. The message names the section's key, the concept, and the words of item 1, with "its section … is the one its letter holds" (or "its file holds") in place of the name.

        In practice this is a membership the letter claims. add-to-concept copies a letter's section into the owner's sections whenever it adds a node to a concept the letter doesn't claim (its step 8, `sectionWritten`). So the only way a node is in the concept with only the letter's section is the import reading the letter's own `z` or `n` tag (AC3's second bullet).

        I considered copying the letter's section into the owner's sections and changing that copy. AC3 rules it out: it would replace the author's claimed section with the owner's in every reader's view, with no step that says so. That is what graph copy-node (A10.24) is for.
      - **Else:** `no-section`, as today, pointing to graph add-to-concept. Its words name both places: "neither its JSON nor this instance's sections kept beside it hold a `<key>` section".

   `N.whoseOf(facts)`, the phrase `refuseUnlessOwn` builds, is exported from `_nodes.js` so these messages and `requireOwn`'s say it in one set of words.

3. **The change, for a node kept beside.**
   - **Step 7** reads `json = await M.jsonOf(read, facts, 'beside')`: `unreadable-json` when the letter's JSON or the owner's sections can't be read, as add-to-concept refuses it. A node with no json tag reads as `base = {}`, unlike step 7's own-node path, which refuses "it has no json tag".
   - **Step 8** merges into `before = json.own[targetKey]`, with today's merge, its name and slug checks (the node's name is `facts.name`, or ""), and its `fieldChanges`. Then:
     - `newOwn` is `json.own` with that key's section replaced, every other key as it was;
     - `view = F.overlaySections(json.base, newOwn)`;
     - `text = JSON.stringify(newOwn)` meets `X.MAX_JSON`, as add-to-concept's does.
   - **Step 9's `unchanged`** reports `json.view`.
   - **Step 11** judges `[{ concept: target, json: view, record: facts.record }]`. Only the target's section changed, since a node kept beside is never renamed.
   - **Step 12** writes one property: `F.writeCopies(tx, [{ key, props: { tapestryOwnSections: text } }])`, which must write 1. No tag is written, and no json tag, name tag or `tapestryValue` changes.
   - **Step 13** is today's: `F.mapNodes` lays the owner's sections over the JSON, so the marked fields' copies follow.

4. **`tolerate`, the input.** It is add-to-concept's, word for word apart from the verb:

   `tolerate: { schema: { type: 'boolean', default: false }, description: "true: save the change even when the JSON it leaves doesn't fit a concept's schema (invalid-fields) or holds a value an enumerated field doesn't allow (value-not-allowed), and list every problem in tolerated and in the change entry (--tolerate true on a command line); false by default. A concept with no schema to check against is still refused (no-schema), and so is every other refusal" }`

   - It is read as `inputs.tolerate === true`.
   - `repeatKey` stays `['node', 'concept', 'name', 'description', 'fields']`. Step 9's `unchanged` comes before any check, so the same call again, with `tolerate` or without it, changes nothing and records nothing (AC3).
   - The internal CLI's `--tolerate true` comes from the declaration, as it did for add-to-concept (story 1's TT16).

5. **Step 11 under `tolerate: true`.** For a node of either kind:
   - `tolerated = await Sch.tolerateFindings(read, [['element-fits-schema', items], ['enumerated-value-allowed', items]])` (Decision 8);
   - it throws the first finding that isn't tolerable, as add-to-concept does;
   - it keeps every other finding, rule 7's first, then rule 10's, which run whether or not rule 7 found one;
   - every refusal before step 11 runs as today, whatever `tolerate` says (AC2's last bullet).

6. **Step 11 without `tolerate`.** Today's two calls, `{ every: true }`, in today's order, with one more sentence:
   - **The sentence**, at the end of the refusal: "The same call with tolerate: true saves the change anyway and records every problem in its change entry."
   - **When it is added:** only when every finding the refusal names is tolerable. update-node joins several concepts' findings into one refusal, so a joined `no-schema` would make the sentence false.
   - **How:** `checkElements` and `checkRule` gain an option `wayOn`, a sentence. `throwFindings` appends it in exactly that case, so `_schemas.js` decides it from the findings themselves.
   - Its code, status, `rule` and the rest of its words are unchanged.

7. **The answer.**
   - **`tolerated`:** a new required array, `[]` whenever nothing was tolerated (no `tolerate`, a node that fits, `unchanged`). Each item is Decision 8's shape.
   - **`node.own`** is `facts.own`, no longer `true` always: `false` for another author's node, a person node and a placeholder; `true` for firmware's own element, whose author is the assistant.
   - **`letterOutOfDate`** is `kept === 'json-tag' && facts.hasLetter`: a node kept beside never changes its letter.
   - **`cacheOutOfDate`** is as today: the derive step's cached copy includes the owner's sections, so a fix makes it out of date.
   - **`note`** gains two sentences:
     - for a node kept beside, add-to-concept's own sentence: "The node's own JSON[, its letter <address>,] is left as it is: this instance's section is kept beside it, in its tapestryOwnSections property." It moves to `M.say.keptBeside(facts)` so the two operations share it.
     - when `tolerated` isn't empty, one naming each concept a tolerated finding is about, with `graph history` by that concept's key.
   - **The result's description and `required`** take `tolerated`.

   For one of the instance's own nodes without `tolerate`, this is AC3's "answers exactly as today" read as: the same outcome, node, `changed`, `concepts`, copies, writes, change entry and refusal codes. The two additions are AC2's way-on sentence and the empty `tolerated`, which keeps the answer one shape with or without the flag, as add-to-concept's is.

8. **The shared tolerate pieces, in `_schemas.js`.** These move from add-to-concept, which then imports them:
   - **`TOLERABLE`:** `['invalid-fields', 'value-not-allowed']`, frozen.
   - **`toleratedOf(f)`:** story 1's, with Amendment 1's dropped "Nothing changed.". It gains `concept: f.concept`. Both rules' findings for a write's items carry it (`element-fits-schema.js:105`, `_enumerations.js:344`).
   - **`tolerateFindings(read, runs)`:** add-to-concept's loop, as a function. `runs` is `[[ruleName, items], …]`, run in order. It throws the first finding whose code isn't in `TOLERABLE` as `refusal(f.code, f.message, { rule: f.rule })`, and returns `toleratedOf` of all the others.
   - **`TOLERATED_ITEM`:** the item schema `{ rule, code, concept, message, problems }`, with `concept` required: the tapestryKey of the concept whose schema, or whose link's source, found it.
     - Each operation keeps its own description of the array.
     - `X.PROBLEM` is required lazily if `_schemas.js` and `_elements.js` would otherwise load each other.

   `concept` is new for add-to-concept too, where it is always the call's concept. It is additive, but it changes story 1's declared item shape, so story 1's TT18, which pins the item's `required` as exactly four, is re-aimed in Phase 3.

   Why `concept` is needed: update-node's rename of one of the instance's own nodes changes every section that held the old name, so one call's tolerated findings can be about several concepts. An agent fixing them needs to know which section each is about without parsing the message.

9. **The change entry.**
   - **Each `field-changed`** of a node kept beside gains `property: 'tapestryOwnSections'`, as add-to-concept's `section-added` has it.
   - **Each tolerated finding** adds `{ change: 'misfit-tolerated', node: key, concept: t.concept, rule: t.rule, problems: t.problems }` after the others, as story 1's does.
   - **`graph history`** files an entry under each `concept` and `node` its changes name, so it finds the fix both ways (AC4).
   - **`src/operations/changes.js`:**
     - `property`'s description widens: "The node property a mark carries, <concept key>_<field>, such as dog_breed; or, for a section's change kept beside a node, tapestryOwnSections".
     - The header comment says update-node's `field-changed` and add-to-concept's or update-node's `misfit-tolerated`.

   AC4 asks for "the section as it was and as it is now". update-node records a section's change as it always has: one `field-changed` per field changed, each with `was` and `now`, a field taken out with `now: null`. A whole-section change isn't added, so update-node's entries keep one shape whatever the node.

10. **The declaration's words** (AC5).
    - **`summary`:** "Change an element's name, description or fields: one of this instance's own, or the owner's own section kept beside any other node, each section it changes checked against its concept's schema".
    - **`description`'s first paragraph** says:
      - which nodes it changes in full (the instance's own, kept in its json tag);
      - which it changes only in the owner's section kept beside them (another author's, a person node, a placeholder, firmware's own element);
      - what stays theirs (the name, a section the letter or firmware's file holds), refused by kind;
      - that the letter and firmware's file are never written, and nothing is signed.
    - **A tolerate paragraph,** after the one on rule 4, as add-to-concept's: a partial fix with `tolerate: true` is saved; every problem is listed in `tolerated` and recorded as `misfit-tolerated`; `no-schema` and every earlier refusal still refuse; without it, the refusal names `tolerate`.
    - **The four kind refusals** get update-node's own declared `when`, with the same code and status: "A node that came from another author's event, or records another author, when the call renames it or changes a section its letter holds: …" and the like. `N.NOT_OWN_NODE`, `N.PERSON_NODE` and `N.PLACEHOLDER_NODE` stay as they are for the other operations that use them.
    - **`node`'s and `concept`'s input descriptions** drop "one of this instance's own".
    - **The file's header comment** names story dlist-watchlist #2 and this ADR.
    - `/docs` and the agents' listing are made from the declaration (ADR graph-operations-foundation/0004), so they follow.

    **add-to-concept's description, AC5's second bullet:**
    - **The tolerate paragraph's last sentence** becomes: "A tolerated node's missing fields are filled in later with `graph update-node`, for any node, a step at a time with its `tolerate`."
    - **The "Safe to repeat" paragraph's two sentences** on `differs` become: "`graph update-node` changes those: for one of this instance's own nodes, its JSON; for a node kept beside, the owner's own section. A section the author's letter holds, for a membership their letter claims, stays theirs."

11. **The written rules** (AC5's third bullet).
    - **`docs/GRAPH_RULES.md` §7, `element-fits-schema`:**
      - *Kind*: "…adds with `graph add-to-concept`'s or changes with `graph update-node`'s `tolerate`…";
      - *Refuses or reports*: "`graph add-to-concept` and `graph update-node` with `tolerate: true` save the node instead…";
      - *Enforced by* names update-node's tolerate;
      - *Source* adds this ADR.
    - **§10, `enumerated-value-allowed`:** the same, for `value-not-allowed`.
    - **Regeneration:** run `node src/firmware/graph-rules.js` and commit the graph-rule element files it rewrites, in the same change.
    - **BIBLE §10, *Intentional Violations*:** the *Tolerated misfits* bullet reads "an element the owner or an admin added with `graph add-to-concept --tolerate true`, or changed with `graph update-node --tolerate true`, although its JSON doesn't fit its concept's schema…; story dlist-watchlist #1 and #2".
    - **`docs/GRAPH_OPERATIONS_CATALOG.md`:**
      - update-node's row: the owner's section kept beside any node; what stays the author's (still naming `not-own-node`); `tolerate`; this ADR;
      - add-to-concept's row: unchanged unless it names the removal-and-add path (it doesn't today).
    - **No TIP,** for the reason ADR 0001 Decision 10 gives.

12. **The ledger.** Row `2026-11-18-update-node-refuses-owner-sections-beside` is flipped to DONE in the implementation commit, naming this story. Its fix shape is Decisions 1–3.

## Consequences

- **What this enables.**
  - The watchlist's path 2 is whole: add another author's item with `tolerate`, then fill it in, a field at a time if need be, with `graph update-node`. For Dutch: `graph update-node --node <Dutch> --fields '{"description": "…"}'`.
  - A person node, a placeholder or firmware's own element in one of the owner's concepts can be corrected the same way.
  - The removal-and-add workaround, refused for a node's last concept, is no longer needed.
- **What it constrains.**
  - update-node's four kind refusals now cover only a node's name and a section its letter or file holds. A client that took `not-own-node` to mean "update-node changes nothing of this node" now finds the owner's section changeable.
  - `tolerated` joins update-node's required answer.
  - add-to-concept's `tolerated` items gain `concept`.
  - The external CLI prints answers as they come, so it needs no change.
- **Existing tests this re-aims** (the Tester's, in Phase 3, each in its own `test:` commit before the implementation):
  - `test/operations/graph/add-to-concept.test.js` AT58 and AT61 pin the description's removal-and-add sentences, which Decision 10 replaces. They are re-aimed to the new sentences:
    - update-node changes the owner's own section of any node kept beside;
    - a section the author's letter holds, for a membership their letter claims, stays theirs.
  - `test/operations/graph/add-to-concept-tolerate.test.js` TT18's item `required` gains `concept` (Decision 8).
  - `test/graph-rules-builder.test.js` GB3: rules 7 and 10's Source gains this ADR.
  - These stay green if Decision 2's messages keep the words they pin:
    - update-node's UN23: a section held in another author's letter (`other`, `admin-letter`), and a rename of a node with no letter (`drifter`), each `not-own-node` with `input: 'node'`, naming the author, the address, a letter or a recorded author, and copy-node (A10.24);
    - UN25: firmware's rover, its `dog` section in its file, `firmware-node`, naming the file and seed-firmware;
    - update-node-shared's SN13: a person node's and a placeholder's rename, `person-node` and `placeholder-node`, with `input: 'node'`;
    - memberships-shared's MS15.
  - The Tester checks each against its fixtures. One that fails for a reason this ADR changes is re-aimed, not the code.
- **The owner's instance.** As with story 1, david.tapestry.ninja's copies of rules 7 and 10 keep their old words until a firmware install, and `rules list-rules` shows them `installed: differs`. Nothing reads those words to decide a write.
- **Firmware reinstall required?** No. No concept definition changes, and the regenerated graph-rule files change only two rules' wording and Source.

## Implementation notes

- **`src/operations/catalog/graph/_schemas.js`:**
  - `TOLERABLE`, `toleratedOf`, `tolerateFindings`, `TOLERATED_ITEM` (Decision 8);
  - `checkElements` and `checkRule` take `{ every, wayOn }`, and `throwFindings` appends `wayOn` when every finding it names is tolerable (Decision 6);
  - the header table's lines.
- **`src/operations/catalog/graph/add-to-concept.js`:**
  - import those four, and delete its own copies;
  - its result's `tolerated.items` becomes `Sch.TOLERATED_ITEM`;
  - its step 9 tolerate branch calls `Sch.tolerateFindings(read, [['element-fits-schema', items4], [RULE10, items10]])`;
  - its default branch is unchanged, `memberMisfit`'s words included;
  - its note's kept-beside sentence comes from `M.say.keptBeside(facts)`;
  - the two description sentences (Decision 10).
- **`src/operations/catalog/graph/_memberships.js`:** `say.keptBeside(facts)`.
- **`src/operations/catalog/graph/_nodes.js`:** export `whoseOf(facts)`, used by `refuseUnlessOwn` (Decision 2).
- **`src/operations/catalog/graph/update-node.js`:**
  - requires `./_memberships` and `./_schemas` at the top;
  - Decisions 1–7 and 9–10, in its steps:
    - 3: `whoseNode`, `keptIn`;
    - 4: the rename refusal for a node kept beside, and the firmware-node refusal taken out of its unconditional place;
    - 7: the two reads;
    - 8: the merge into the right place;
    - 11: the tolerate branch, and `wayOn`;
    - 12: the one property's write;
    - 14: the answer and the entry;
  - the four kind refusals' own `when` and their messages;
  - the `tolerate` input, the `tolerated` result.
- **`src/operations/changes.js`:** `property`'s description, and the header comment (Decision 9).
- **Docs:** `docs/GRAPH_RULES.md` §7 and §10, `BIBLE.md` §10, `docs/GRAPH_OPERATIONS_CATALOG.md` (Decision 11). Then `node src/firmware/graph-rules.js`, committing the element files it rewrites under `firmware/versions/v1.0.0/concepts/graph-rule/elements/`.
- **`ledger/2026-11-18-update-node-refuses-owner-sections-beside.md`:** DONE (Decision 12).
- **For the Tester** (Phase 3 writes these; listed so the plan covers each decision). A new stack-free suite, `test/operations/graph/update-node-beside.test.js`, over `membershipGraph.js`'s seed with Dutch added, as story 1's suite has it, covering:
  - **Another author's node:** Dutch, after a tolerated add to beagle (the stand-in for rabbit breed):
    - given its description, it fits;
    - its letter's tags and json tag are compared whole before and after;
    - `tapestryOwnSections` holds the fix;
    - `node.own` is `false`, and `letterOutOfDate` is `false`.
  - **A person node, a placeholder and firmware's own element,** each with an owner's section added first, changed the same way.
  - **Each of Decision 2's refusals:**
    - a rename of each kind;
    - a section only the letter holds;
    - a section only firmware's file holds;
    - `no-section` when neither holds one;
    - a concept header kept beside, still `made-elsewhere`.
  - **A partial fix:**
    - refused without `tolerate`, ending with the way-on sentence;
    - saved with it, `tolerated` naming what is left, each item's `concept`, and the `misfit-tolerated` changes;
    - `graph history` by node and by concept.
  - **The same for one of the instance's own nodes**, and its calls without `tolerate`: unchanged answers apart from Decision 7's two additions.
  - **Without `tolerate`, a joined refusal** that includes `no-schema` gets no way-on sentence.
  - **`tolerate: true` on a change that fits:** `tolerated: []`.
  - **The repeat:** `unchanged`, no entry.
  - **The re-import:** the import of Dutch's letter again keeps the membership and the fix.
  - **The view as readers get it:** the word deriver over the fixed node holds the description.
  - **`--tolerate true`** through the internal CLI, with no sign-in.
  - **The declaration's words and the docs** (AC5).
  - **Every answer** validates against the declared result.
- **AC5's live check** (an admin agent with its own key, through the external CLI, gives Dutch its description) runs on a scratch stack, as story 1's was planned to. If no scratch stack boots, as on 2026-12-05, it joins ledger row `2026-12-06-dlist-1-live-check-not-run`, and the Reviewer's probe through the external CLI stands in, as it did for story 1.
- **Branches.** A feature, on `feat/dlist-watchlist`, shipped to staging through the usual PR.

## Out of scope

- **Renaming a node kept beside,** and changing a section its author's letter or firmware's file holds: graph copy-node (A10.24) and lifecycle seed-firmware (A10.37).
- **`tolerate` on create-element, create-set and the property operations.**
- **Listing a concept's current misfits:** story 3.
- **graph search seeing the owner's sections kept beside a letter:** ledger row `2026-11-18-search-misses-owner-sections-beside`.
- **A filter in `graph history` by change type.**
