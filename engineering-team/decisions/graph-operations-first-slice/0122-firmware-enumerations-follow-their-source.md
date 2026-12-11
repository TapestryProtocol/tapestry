# ADR 0122: Rule 10 checks firmware's enumerated fields against their source concepts, read through firmware's own ENUMERATES

**Status:** Accepted (the owner answered its three questions on 2026-12-11; Amendment 1)
**Date:** 2026-12-11
**Amends:** ADR graph-operations-first-slice/0037, Decision 5 (seed-firmware leaves out apply-enumerations): its reason, that rule 10 reads the `ENUMERATES` relationships seed-firmware keeps, becomes true.
**Builds on:** ADR graph-operations-first-slice/0019 (graph enumerate and rule 10), ADR graph-operations-first-slice/0043 (firmware ships as pinned Tapestry releases)

## Context

1. **Today's install copies allowed values into schemas.** `src/firmware/install.js` ends by calling `POST /api/normalize/apply-enumerations` (`handleApplyEnumerations`, `src/api/normalize/index.js`). For each `ENUMERATES` from a superset to a JSON schema node, it reads each element of the superset's class thread, takes the value at the relationship's `sourcePath` (else the element's concept-scoped slug, else its name), and writes the sorted values as the `enum` of the field at `destinationPath`. Rule 4 (element-fits-schema) then refuses any other value. Firmware v1.0.0 has five such relationships:

   | Enumeration | Field | Source concept | `sourcePath` |
   |---|---|---|---|
   | concept-headers | `word.wordTypes` | concept-header | `conceptHeader.oKeys.singular` |
   | graph-types | `graph.graphType` | graph-type | `conceptHeader.oKeys.singular` |
   | json-data-types | `property.type` | json-data-type | `jsonDataType.slug` |
   | relationship-types | `relationship.relationshipType` | relationship-type | `relationshipType.alias` |
   | dog-breeds | `dog.breed` | dog-breed | `dogBreed.oKeys.singular` |

   The copy is a snapshot. A concept, graph type or relationship type added later is not among the values until apply-enumerations runs again, and until then rule 4 refuses its own elements' values.

2. **Seed-firmware leaves the copy out.** ADR 0037 Decision 5 installs each schema as its file says, keeps the `ENUMERATES` relationships (step 1d¾ in `src/firmware/target.js`), and gives as its reason that rule 10, enumerated-value-allowed, reads them. The firmware schema files hold no `enum` for these fields: `graph.graphType`, for one, is a plain string in `firmware/active/concepts/graph/json-schema.json`.

3. **Rule 10 reads another form.** Rule 10 (`src/operations/rules/enumerated-value-allowed.js`, its reads in `src/operations/catalog/graph/_enumerations.js`) finds a concept's enumerated fields by an `ENUMERATES` from a superset into a property node, as `graph enumerate` makes it, and requires each value to be `tapestry:<tapestryKey>`, naming an element of the source that counts from the owner's point of view. Firmware's relationships run into a JSON schema node, carry `sourcePath` and `destinationPath`, and their fields hold slugs. Rule 10 finds none of them.

4. **So the five fields go unchecked once seed-firmware is the install** (A10.53 on the board). On an instance today's install installed, the snapshot copies stay in the schemas.

5. **`word.wordTypes` has its own rule.** word-types-hold-concept-keys says a node's `wordTypes` hold the key of each concept whose class thread reaches it, and `rules repair` adds the keys a node lacks. It reports and does not refuse.

## Options considered

- **A. Firmware's enumerations take rule 10's form.** Each becomes an `ENUMERATES` into a property node, and every value becomes `tapestry:<tapestryKey>`. Rejected: it changes firmware's data and every existing value in the five fields, and the code that reads those fields would have to read references where it reads slugs today. How much code that is was not counted.
- **B. Seed-firmware copies firmware's allowed values into the schemas.** Rejected: it brings back the snapshot of Context 1, which refuses a new concept's or type's own elements until something copies again, and three of the five sources grow as people use the graph.
- **C. The five fields go unchecked.** Rejected: a graph's type, a property's JSON type and a relationship element's type then take any text.
- **D. Rule 10 also reads firmware's form.** Chosen. The values follow the source as it changes, with no copy and no change to firmware's data.

## Decision

### Decision 1. Rule 10 reads a second form of the link

Besides an `ENUMERATES` into a property node, rule 10 reads an `ENUMERATES` from a superset into a concept's JSON schema node that carries `destinationPath`. For an item `{ concept, json }`, each such relationship into the concept's schema names a field: the value at `destinationPath` in the item's JSON, judged item by item when it is a list. A null and a field left out are not judged, as in rule 10 today.

### Decision 2. The allowed values are read as apply-enumerations reads them, at write time

A value is allowed when it equals the value that an element of the source superset's class thread holds at `sourcePath`. The elements are found as apply-enumerations finds them (`IS_A_SUPERSET_OF*0..10` then `HAS_ELEMENT`), and each counts only when it counts from the owner's point of view, as rule 10's trust test has it. With no `sourcePath`, or nothing there, the element's concept-scoped slug stands in, then its name, as apply-enumerations does. So the allowed values are the values today's copy writes, minus elements the owner's point of view does not count, read at each write.

### Decision 3. `word.wordTypes` is left to word-types-hold-concept-keys

The concept-headers relationship is not read by rule 10. word-types-hold-concept-keys already says what `wordTypes` must hold, more strictly than "any concept's key", and the wordType conditionals P-156 found unmeetable never return.

### Decision 4. ADR 0037 Decision 5 stands

Seed-firmware installs each schema as its file says and copies nothing. Its reason now holds.

### Decision 5. The protected files this changes

Accepting this ADR clears, for the story that builds it, the edits to `src/operations/rules/enumerated-value-allowed.js` and to rule 10's entry in `docs/GRAPH_RULES.md` that Decisions 1 to 3 need. No file under `src/firmware/` or `firmware/` changes.

## Consequences

- An instance seed-firmware installs refuses a graph type, JSON type, relationship type or breed that names no element of its source, from the first write, and accepts a new one as soon as the element exists.
- `graph list-misfits` and `rules check-brain` report existing values that break the rule, through rule 10's check.
- A value an element of another author's concept supplies, which the owner's point of view does not count, is refused under rule 10 where today's copy allowed it.
- On an instance today's install installed, the copied `enum` stays in the four schemas until something takes it out (Question 2), so both checks run there, and the copy's snapshot still refuses a newer type's values.
- Until A10.53, today's install still runs apply-enumerations, so its copies keep being written.

## Out of scope

- Moving firmware's enumerations to rule 10's first form (Option A).
- What `graph enumerate` writes: it keeps making the first form.

## Questions for the owner

Answered on 2026-12-11; the answers are in Amendment 1.

1. **Should rule 10 also refuse a `wordTypes` value that names no concept?** Today's copy refuses one, and word-types-hold-concept-keys only reports. Decision 3 leaves it to that rule.
2. **Should the copied `enum`s leave the four schemas on instances today's install installed?** Leaving them keeps a snapshot that refuses a newer type. A migration that takes out an `enum` equal to what apply-enumerations wrote would leave rule 10 alone in charge.
3. **The stand-in values of Decision 2** (the slug, then the name, where an element has nothing at `sourcePath`): keep them, as apply-enumerations does, or count only values at `sourcePath`?

## Amendment 1 (2026-12-11, at story design; the owner's answers, and what the code adds)

### The owner's answers

1. **No.** Rule 10 doesn't read the concept-headers link, and doesn't refuse a `wordTypes` value. Decision 3 stands, and word-types-hold-concept-keys stays in charge of `word.wordTypes`.
2. **Yes, later, as its own task.** The copied `enum`s leave the four schemas together with the work that makes seed-firmware the install. Story 123 doesn't take them out, and names the gap in its Out of scope.
3. **Keep them.** An element with nothing at `sourcePath` gives its slug, then its name, as Decision 2 says.

### What the code adds

Story 123's design read the code at `9bd3c5e20`. These points follow from it, and the story's criteria hold them.

**1. An element's JSON is read as the writes read it.** apply-enumerations reads the derived cache (`store.get(tapestryKey).data`). The graph operations never read that cache, and an element `graph create-element` makes has no entry in it, so a value it holds would never be allowed. Rule 10 reads each element's json tag, inline or through its LMDB reference, with the sections this instance keeps beside it laid over (`tapestryOwnSections`), as `_fields.js` reads an element. An element whose JSON can't be read gives its name.

**2. The class thread is walked as rule 10 walks it.** Decision 2's `IS_A_SUPERSET_OF*0..10` becomes rule 10's own walk, `IS_A_SUPERSET_OF*0..` then `HAS_ELEMENT` by the installed firmware's names, each element once. A source deeper than ten sets would otherwise hide an element a user can see, and ADR 0102 already holds the unbounded walk to its loops.

**3. The value an element gives.** What its JSON holds at `sourcePath` when that is a string that isn't empty, a number or a boolean, as text; an empty string there gives no value at all, and the slug doesn't stand in: apply-enumerations turns it into `''` and drops it, so its `enum` holds nothing from that element (story 123, review rounds 1 and 2). Otherwise the `slug` of its first section, other than `word` and `graphContext`, whose `slug` is text that isn't empty; otherwise its name. An object or a list at `sourcePath` falls to the slug: its text would be `[object Object]` or a joined list, which nobody means as a value.

**4. What is allowed.** A value in the item is allowed when it is a string equal to one an element gives that counts from the owner's point of view. A number or boolean in the item is refused, as rule 10's first form refuses anything but a string. Every element of the source is read with whether it counts, so a value only uncounted elements give is refused with the reason `not-counted`, and a value no element gives with a new reason, `not-a-source-value`.

**5. Which links are read.** An `ENUMERATES` from a node labelled `Superset` to a `JSONSchema` node that is `IS_THE_JSON_SCHEMA_FOR` the item's concept header, whose `destinationPath` is text that isn't empty. The concept-headers link is left out by its `destinationPath`, `word.wordTypes` (Decision 3). A link from a set below a superset isn't read, as rule 10's first form reads none. A link with no `sourcePath` is read, and its values are the stand-ins.

**6. The refusal.** The code stays `value-not-allowed`, 400, so tolerate in `graph add-to-concept` and `graph update-node` keeps working unchanged. The message names the field by its `destinationPath`, each value and why, the source concept and its `sourcePath`, and the allowed values, the first 50 sorted and how many more, or that none counts yet. It names `graph list-elements` on the source, and `graph create-element` or `graph add-to-concept` there, and ends "Nothing changed."

**7. Reads.** The firmware-form fields of an item's concept are a second first read, so a concept that neither form reaches costs the guard two reads where it cost one. Each source a call needs is read once for all its items. Over a read `Sch.sharing` made, both are kept in the call's store beside the first form's fields (ADR 0091), so `graph list-misfits` reads each once a call.

**8. The first form's reader is left alone.** `enumeratedFieldsOf` keeps answering the first form alone, for `graph enumerate`, `graph describe-concept` and `_removal.js`. Rule 10 and check-brain's copy read the second form beside it.

**9. check-brain's copy follows.** `src/operations/brain-rules/enumerated-value-allowed.js`, which isn't protected, finds the concepts to scan through either form, judges with the same check, and adds a way on for `not-a-source-value`. Relationship's 22 elements, the set-link nodes, have no JSON, so it lists them and counts each `no-json`.

**10. A fresh install reports one value.** Worked out over firmware v1.0.0: `property.type` holds 41 values, all allowed; no firmware graph holds a `graph.graphType`; relationship's elements hold no JSON. Rover's `dog.breed`, `goldenRetriever`, is reported, because dog breed has no elements in v1.0.0 (ADR 0037 Amendment 1, item 4). The owner ruled on 2026-12-11 that the report is a true finding: rule 10 doesn't skip a source with no elements (story 123, Rulings, item 2). The fix is a later firmware release, which defines dog breed's elements `golden-retriever` and `irish-setter` and gives dog-breeds a `sourcePath` their headers hold, since `dogBreed.oKeys.singular` isn't in a concept header's JSON.

**11. Decision 5's files.** Rule 10's entry in `docs/GRAPH_RULES.md`, with the rule's `summary` and `refusals`, makes firmware's graph-rule element for rule 10 through `node src/firmware/graph-rules.js`, and `--check` fails while they differ. Changing the entry changes `firmware/versions/v1.0.0/concepts/graph-rule/elements/enumerated-value-allowed.json`, which Decision 5 says doesn't change. The owner ruled on 2026-12-11 that this one generated file is cleared for story 123, written only by `node src/firmware/graph-rules.js` and never by hand (story 123, Rulings, item 1). No other file under `firmware/` or `src/firmware/` changes.

**12. A stopgap, named.** Each check reads every element of each source it needs. The five firmware sources hold at most a few dozen elements, and a user's source would read all its elements on every write into a field linked to it. What replaces the read is a stored list of each source's values, kept by the writes that add, change or remove an element; it waits until a source is large enough to need it.
