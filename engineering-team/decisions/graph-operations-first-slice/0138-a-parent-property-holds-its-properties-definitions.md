# ADR 0138: a parent's JSON holds the full definitions of the properties under it, and IS_THE_PRIMARY_PROPERTY_FOR will point to the JSON Schema

**Status:** Accepted (the owner, 2026-12-29)
**Date:** 2026-12-29
**Story:** `engineering-team/stories/graph-operations-first-slice/138-the-primary-property-holds-its-fields-definitions.md`
**Amends:** ADR graph-operations-first-slice/0018 Decision 1 (what `property.properties` holds) and ADR graph-operations-first-slice/0133 (what a rename changes on the property tree).

## Context

Paths are under `src/operations/catalog/graph/` unless said. No stack runs here, so facts come from the code, and from reads of staging.brainstorm.world on 2026-12-29.

1. **A property node's JSON has two parts** (ADR 0018 Decision 1). `property.schema` is its piece: its own definition, with an empty `properties` where its children's go. The rest of `property` is a view of the piece, rebuilt on every write; its `properties` lists each child as `{ type }` (`viewOf`, `_properties.js:328`).
2. **The place for the definitions exists.** Firmware's JSON Schema for *property* describes `property.properties` as "Inline child property definitions (for object types)" (`firmware/active/concepts/property/json-schema.json`). It asks only that it is an object, so full definitions fit.
3. **One function builds each node's JSON** (`jsonFor`, `:835`), and `commit` (`:945`) rewrites every node whose JSON would differ. So a richer view reaches every node above a change, in the same transaction, with no new write. A new concept and a promoted element use the same function (`planNewTree`, `:900`).
4. **The other readers of the list look at its keys, or at each type.** The tree takes the order of its children from the keys (`recOf`, `:617`). The hygiene check compares keys, required list and types (`comparePropertyRecord`, `src/lib/brain/hygiene.js`).
5. **A rename doesn't go through `commit`.** `renamedTree` (`:1218`) changes a text on a node only where it still holds the old one.
6. **A repeat rewrites but records nothing.** Setting a schema to what it already is would bring an old concept's nodes into line, since fact 3's comparison sees them differ. No change entry would name them, and `describe-concept` gives the schema without its `$schema`, so sending that back is a clumsy and lossy way to ask.
7. **A concept from a text file has no primary property.** Its JSON Schema node is the top of its tree and holds the section's piece (`_tops.js`; ADR fibercode-v2/0007).
8. **Two older writers make the outline themselves:** the old save-schema route (`src/api/normalize/index.js`, near `:2480`) and firmware's install target (`src/firmware/target.js`, near `:469`), each only when the hygiene check finds a difference.
9. **`IS_THE_PRIMARY_PROPERTY_FOR` is read or written in 40 files,** 28 of them operations and 6 old routes. Staging has 65 concepts and david.tapestry.ninja 101, other authors' included.
10. **A core node can't be deleted on its own.** `delete-node` refuses one, the JSON Schema among them, and sends the caller to `delete-concept`.

## Options considered

### Option A: full definitions in `property.properties` (chosen)

- **Pros.** It is the field firmware already describes for this. Every reader of fact 4 goes on working. One function changes. `property.schema` stays the one place a property's own definition is kept.
- **Cons.** A definition is stored once more for each level above it.

### Option B: full definitions in `property.schema.properties`

- **Pros.** The node's schema would read whole in one place.
- **Cons.** The piece is what the property writes treat as the node's own word. With its children's definitions inside it, a parent and a child could each claim to decide a field, and every comparison of pieces would report a change to the parent whenever a child changed.

### Option C: work the definitions out when the node is read

- **Pros.** Nothing to keep in step.
- **Cons.** The node itself would still hold the outline, and the owner wants the information to be in the node.

## Decision

We chose **Option A**.

1. **What a parent holds.** `property.properties` holds each child's full definition, in order, exactly as the concept's JSON Schema holds it: the child's piece with its own children's definitions put back. This goes for the primary property and every object property. `property.schema` is unchanged, and so is the JSON Schema. A child in the older shape, with no piece, is listed by its type as today.

2. **It is a copy, and never decides anything.** The child's own `property.schema` stays the authority. No write reads a definition from a parent's copy. A hand edit there is replaced by the next write.

3. **`viewOf` takes the children's definitions** in place of their types. `jsonFor` passes `definitionOf` of each child. `src/firmware/v2/target.js` does the same, so that a text file's object property has the shape an operation would leave it in; what the file exports doesn't change.

4. **A rename brings the copies along.** After `renamedTree` has changed the nodes' own texts, it rebuilds the copy in each node above them from the nodes as they now stand. As today, it leaves another author's node and a tangled tree alone, and a parent with a child in the older shape keeps its list. Such a rebuild isn't listed among the properties the rename changed, as a property write doesn't list them.

5. **`describe-concept` says when a copy is behind.** It gains the problem code `definitions-behind`. Its message names each node whose `property.properties` differs from what the nodes under it say, and the fields that differ, ten at most and then how many more. It reads any concept, firmware's and other authors' too. `treeInLine` keeps its meaning, tree against JSON Schema, and `definitions-behind` is judged only where the tree isn't tangled.

6. **A new operation, `graph align-properties`,** takes `concept` and brings its property tree into line: `load`, then `commit` with the section and the frame as they are. It has the refusals, the lock and the after-commit refresh of the other property writes, and adds none. It answers `aligned` or `unchanged`, with `caughtUp`, `aligned` (the nodes whose copies it brought into line, each with its fields) and the rest of a property write's answer. A second call answers `unchanged` and records nothing. It works on one concept a call; an agent goes through a graph concept by concept. It gets a catalog row, and the skill's sentence.

7. **The change is recorded.** When a write finds copies that were behind before it began, `commit` adds one entry, `definitions-aligned`, with the concept and those nodes. Any property write does so, since any of them brings the whole tree along. A copy that changes only because of the write's own change isn't named, as today. The kind joins `PROPERTY_WRITES` in `src/operations/catalog/lifecycle/_edits.js`, and the test's KINDS.

8. **The two older writers stay as they are** (fact 8). The old route gets only cheap fixes (design D15), and firmware's own concepts are out of this story. A concept either one touches is reported by Decision 5, and the next property write brings it into line where the operations may change it.

9. **BIBLE §9** says what `property.properties` holds, that it is a copy, and which node decides.

## The relationship (AC10)

**Decided: adopt the owner's shape, in a story of its own.** `IS_THE_PRIMARY_PROPERTY_FOR` will go from the primary property to the concept's JSON Schema, and the primary property's `IS_A_PROPERTY_OF` will go. Nothing in this story changes a relationship.

**What each type will stand for**

| Relationship | What a script does |
|---|---|
| `IS_A_PROPERTY_OF` | puts the origin's full definition under its key in the list of the node it points to |
| `IS_THE_PRIMARY_PROPERTY_FOR` | puts the origin's whole section in the JSON Schema, under the concept's key, and leaves the rest of the schema alone |
| `IS_THE_JSON_SCHEMA_FOR` | carries nothing; says which concept's elements the schema judges |

**The points the story asks about**

- **A concept that has lost its JSON Schema.** The primary property would then be out of reach from the header. The operations can't cause this (fact 10), and every property write already refuses a concept with no JSON Schema, or more than one. The node still says which concept it belongs to, in its JSON's `coreMemberOf`. The follow-up gives `describe-concept` that way to find it, so the loss is reported and not silent.
- **A concept from a text file.** Its fields go on hanging from the JSON Schema by `IS_A_PROPERTY_OF`. The principle holds: that node holds the section's piece in place of a primary property (fact 7), so the script is the first row's, applied to the section. This is the one case where `IS_A_PROPERTY_OF` ends at a JSON Schema, and the rulebook will say so. Giving these concepts a primary property would add something the file doesn't have.
- **Two links that can disagree** become one, so the finding `primary-property-misplaced` keeps only "it points to no JSON Schema, or to more than one".

**How the graphs move, in this order**

1. Every reader accepts both shapes. This ships first and alone, and stays for good, since concepts published by others keep theirs.
2. The writers make the new shape: a new concept, a promotion, an import of this instance's own concepts, the old skeleton route and firmware's install.
3. An operation with a dry run moves an instance's own concepts, one recorded change for each, after a backup and with the owner's yes for each site. It adds the new link before it takes out the old two, in one transaction, and can put them back.
4. Firmware's text for the two relationship types, BIBLE §6 and §9, and rule 11 change with step 2.
5. Another author's concept is never changed. What this instance has published stays as it was signed until it is exported again.

## Consequences

- **Enables:** a reader can follow a definition up the tree one node at a time. The lists of allowed values (stage 2 of the allowlist design) can travel the same way.
- **Constrains:** more is stored. A definition is held once at each level above it as well as in the JSON Schema. A schema is at most 1,000,000 characters and 32 levels deep; real ones have two or three levels.
- **On the day it ships,** every concept made before reports `definitions-behind` until something changes one of its properties or `align-properties` is run on it. Nothing else about it is different.
- **Firmware's concepts** go on reporting it while firmware is locked.
- **Existing tests change.** Those that pin a parent's list as types only do, `add-property.test.js:254` among them, and those that expect no problems of a concept seeded in the old shape. The Tester lists each one for the owner before changing it.
- **Follow-up stories:** the relationship, as above. Full definitions for firmware's concepts, if wanted.

## Implementation notes

- Files: `_properties.js` (`viewOf`, `jsonFor`, `commit`, `renamedTree`, `CAUGHT_UP`'s neighbours), a new `align-properties.js`, `describe-concept.js`, `src/firmware/v2/target.js`, `src/operations/catalog/lifecycle/_edits.js`, `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`, `BIBLE.md`.
- One helper says which nodes' copies are behind, for Decisions 5 and 7, so that the two can't differ.
- Concept handles, to be checked on a live graph: *property*, *primary property*, *json schema*, each `39998:<SBA>:<slug>`.
- To check while building: that the reduction checklist's verdict on an object property is the same before and after, since that property's own data grows; and the time `commit` takes on a schema of 1,000 properties.

### Found while building (2026-12-29)

- **Time.** Working out which copies are behind took 2.6 ms for 999 properties side by side, and 23.7 ms for 992 properties nested 30 levels deep. This is that step alone, without the reads and writes of the graph around it.
- **The reduction checklist.** `graph check-reduction-readiness` gave the same overall answer, "fails", for a primary property and an object property, before and after. One row changed: on an object property with a child that has a list of allowed values, `data.noLists` passed before and fails now, since the copy holds that list (`property.properties.colour.enum`). That is 7 of 18 rows not passing, from 6. The primary property's count stayed at 8 of 24.
- **Another author's object property.** A change to a field is now written to every property above it. So where an object property above it belongs to another author, the write is refused `not-own-node`, and nothing changes. Before, changing only a field's description under such a property went through, and adding a field was refused already. A change elsewhere in the concept still goes through. Checked by running both versions. *Superseded by Amendment 2: the last statement held only where that copy was up to date, and the refusal is gone.*

## Out of scope

- Changing any relationship; running `align-properties` on staging or david.tapestry.ninja; firmware's concepts; the lists of allowed values.

## Amendment 1 (accepted by the owner, 2026-12-29, at Test Design)

Writing the tests, and running them against a throwaway build, settled three details.

1. **A rename also records what it brought along.** Decision 7 has `commit` record `definitions-aligned`, and a rename doesn't go through `commit`. A rename of a concept made before this story rebuilds every parent's list, so without an entry that change would go unnamed. It records the same entry, on the same terms: only the nodes that were behind before the rename began.
2. **A child in the older shape no longer holds its parent's list back.** Decision 4 says that a rename leaves such a parent's list alone. That would keep the old name in the copies of the child's siblings, against AC5. The rename rebuilds the list, with the older child listed by its type, as Decision 1 says for every other write. Another author's node and a tangled tree are still left alone.
3. **What firmware's concepts report.** "Consequences" says they go on reporting `definitions-behind`. Those with no property nodes have no copies to be behind, so they report `tree-behind-schema`, as today.

## Amendment 2 (accepted by the owner, 2026-12-29, after the first review; the exception in item 1 accepted the same day, after the fourth)

The first review found that a concept made before this story, with another author's object property in it, would refuse every property write: each write tried to bring that author's copy up to date, and may not. "Found while building" is wrong where it says that a change elsewhere in such a concept still goes through: that holds only once the other author's copy is up to date.

1. **An outdated copy in another author's node never stops a write.** Where only the copy (`property.properties`) in such a node would change, the node is left as it is and the write goes on, as a rename already does. A write that would change anything else in that node is still refused `not-own-node`. So a change to a field's description under another author's object property goes through, as it did before this story. That author's copy then stays behind; the JSON Schema, the field's own node and the primary property are right. *Exception, added while building and accepted by the owner:* a write that adds, takes out or changes the type of a field right under such a property is refused, although only the copy would change, unless the list that node holds says so already. That is the rule from before this story, which AC9 keeps.
2. **`describe-concept` says which copies can't be brought in line.** It still reports them as `definitions-behind`, and says that they are another author's and no operation changes them. `align-properties` brings the others in line, and its answer doesn't name these.
3. **`align-properties` declares the four format refusals**, as the other property writes do.
4. **Two more things count as behind:** a list whose fields are in another order than the JSON Schema has them, and a list that still holds fields when nothing is under the property and the JSON Schema has none there. A field the JSON Schema has and no node holds isn't judged: that is `tree-behind-schema`, as Amendment 1 item 3 says of firmware's concepts, and a rename never adds it to a list, and keeps it in one that has it, as the JSON Schema says it when the list is rebuilt.
