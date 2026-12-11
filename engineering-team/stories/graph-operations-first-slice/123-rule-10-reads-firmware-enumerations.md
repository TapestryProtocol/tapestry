# Story 123: Rule 10 reads firmware's enumerations

**Status:** Done
**Created:** 2026-12-11
**Type:** Feature

## Background

Firmware v1.0.0 makes five enumerations. Each is an `ENUMERATES` from a source concept's superset to another concept's JSON schema node, carrying `sourcePath` and `destinationPath` (`src/firmware/install.js` step 1d¾, `src/firmware/target.js` 1d¾). Today's install ends by copying the allowed values into the schemas as `enum`s (`handleApplyEnumerations`, `src/api/normalize/index.js:5972`), and rule 4 judges against the copy. Seed-firmware copies nothing (ADR 0037 Decision 5).

Rule 10, `enumerated-value-allowed`, reads only the form `graph enumerate` makes, an `ENUMERATES` into a property node. Its first read stops at property nodes (`src/operations/catalog/graph/_enumerations.js:143-156`), and its suite holds that firmware's link is never read (EV12). So on an instance seed-firmware installs, `graph.graphType`, `property.type`, `relationship.relationshipType` and `dog.breed` take any text.

ADR 0122 chose Option D: rule 10 reads firmware's form too. The owner accepted it on 2026-12-11 and answered its three questions (ADR 0122, Amendment 1). This story builds it.

Where rule 10 runs, read at `9bd3c5e20`:

- The write guard, `src/operations/rules/enumerated-value-allowed.js`, runs in `graph create-element` (`create-element.js:190`), `graph update-node` (`update-node.js:398-401`) and `graph add-to-concept` (`add-to-concept.js:234-244`).
- `graph list-misfits` and `graph describe-node` run that same file through `_misfits.js:141`.
- `rules check-brain` runs its own copy, `src/operations/brain-rules/enumerated-value-allowed.js`. It takes the guard's first read and check from `_enumerations.js`, and finds the concepts to scan with its own read, `ENUMERATED` (line 46), which also stops at property nodes.
- Neither install writes through those three operations. Seed-firmware writes its nodes with its own statements, then runs `rules check` with `SEED_RULES` (`_seed.js:743`), which leaves rule 10 out. Today's install writes through `/api/normalize/*`. So no install is refused by this story, and the order in which an install writes relationship types and relationships doesn't matter.
- The property writes (`graph add-property`, `update-property`, `set-schema`) write `property.type` from a schema piece and run neither rule. A piece that doesn't compile is refused (`bad-schema`, `_properties.js:89`), and ajv refuses a `type` outside JSON Schema's seven, all of which are elements of json data type. `graph update-node` refuses a property node (`made-elsewhere`).

What a fresh install of firmware v1.0.0 holds, worked out from `buildTarget` over `firmware/active`:

| Field | Source and its elements | Allowed values | Values on firmware's own nodes |
|---|---|---|---|
| `graph.graphType` | graph type: 4 concept headers | `coreNodesGraph`, `conceptGraph`, `propertyTreeGraph`, `tapestry`, at `conceptHeader.oKeys.singular` | none; no firmware graph holds a graphType |
| `property.type` | json data type: 8 elements | `array`, `boolean`, `integer`, `null`, `number`, `object`, `regex`, `string`, at `jsonDataType.slug` | 41, all allowed |
| `relationship.relationshipType` | relationship type: 14 elements | each one's `relationshipType.alias` | none; relationship's 22 elements are the set-link nodes, which have no JSON |
| `dog.breed` | dog breed: no elements | none | Rover's `goldenRetriever`, not allowed |

Dog breed has no elements because the manifest's dog-breeds existing nodes name `golden-retriever` and `irish-setter`, which the manifest doesn't define (ADR 0037 Amendment 1, item 4). Today's apply-enumerations skips an enumeration with no elements, so `dog`'s file `enum` stays. Rover's breed is the one value on a fresh install that rule 10 reports, which the owner ruled is a true finding (Rulings, item 2).

## User-facing description

As the owner, or an agent writing through the graph operations, I want a graph type, a relationship's type or a dog's breed that names nothing in its source concept to be refused when I write it, and reported where the graph already holds it, so that these fields hold only values their source concepts list, whichever install set the instance up.

## Acceptance criteria

- [x] **AC1: A write refuses a value its source doesn't hold.** Given an `ENUMERATES` that AC4 reads, from a source concept's superset to a concept's JSON schema node, when `graph create-element`, `graph update-node` or `graph add-to-concept` would store at its `destinationPath` a value that AC3 doesn't allow, then the write is refused 400 `value-not-allowed`, after rule 7's check, and nothing changes. The refusal names the field by its `destinationPath`, each value not allowed, the source concept by name and tapestryKey, the `sourcePath`, the allowed values (the first 50, sorted, then how many more, or that there are none), and the way on: `graph list-elements` on the source, and `graph create-element` or `graph add-to-concept` there. It ends "Nothing changed." On a fresh seed-firmware install, `graph create-element` of a `graph` element with graphType `fooGraph`, and of a `relationship` element with relationshipType `NOT_A_TYPE`, are each refused so. (A `dog` element is left out here: `dog`'s file schema keeps its own `enum` and breed conditionals, so rule 7 refuses a breed before rule 10 is asked.)
- [x] **AC2: It accepts the value once an element holds it.** The same write with a value an element of the source holds is not refused by rule 10. A value refused is accepted on the next write once an element holding it joins the source, with no other call. On a fresh install, a `graph` element with graphType `tapestry` and a `relationship` element with relationshipType `IS_A_SUPERSET_OF` pass rule 10; a `relationship` element with relationshipType `MENTORS` is refused, then accepted once `graph create-element` has added a relationship type whose `relationshipType.alias` is `MENTORS`.
- [x] **AC3: The allowed values.** Read at each check, from the graph as it stands before the write. Each element the source superset's class thread reaches (`IS_A_SUPERSET_OF*0..` then `HAS_ELEMENT`, by the installed firmware's names), that counts from the owner's point of view as rule 10's trust test has it, gives one value: what its JSON holds at `sourcePath` when that is a string that isn't empty, a number or a boolean, as text, and no value at all when it is an empty string, as apply-enumerations drops one; else the `slug` of its first section other than `word` and `graphContext` whose `slug` is text that isn't empty; else its name. An element's JSON is its json tag with this instance's sections kept beside it laid over, as the writes read it, never the derived cache; an element whose JSON can't be read gives its name. A value is allowed when it is a string equal to one of these. A list is judged item by item; a `null`, as the field's value or as an item, and a field left out, aren't judged.
- [x] **AC4: Which links are read.** Read: an `ENUMERATES` from a node labelled `Superset` to a `JSONSchema` node that is `IS_THE_JSON_SCHEMA_FOR` the item's concept header, whose `destinationPath` is text that isn't empty. Not read: one whose `destinationPath` is `word.wordTypes` (ADR 0122 Decision 3), one that starts at a set below a superset, and one with no `destinationPath`. A link with no `sourcePath` is read, and its values are the stand-ins of AC3. `graph enumerate`'s form is judged as before, and an item holding fields of both forms is judged by both in one call.
- [x] **AC5: A value only uncounted elements hold.** It is refused, and the refusal says the elements holding it don't count from the owner's point of view.
- [x] **AC6: tolerate.** `graph add-to-concept` and `graph update-node` with `tolerate: true` save the node and list each such finding in `tolerated` and in a `misfit-tolerated` change, with rule `enumerated-value-allowed` and the `destinationPath` as its problem's path.
- [x] **AC7: graph list-misfits and graph describe-node report.** They judge existing elements by AC3 and AC4 and list each value not allowed as a rule 10 finding on its field. On a fresh seed-firmware install, `graph list-misfits` with no concept lists Rover under `firmware` as a misfit with one rule 10 finding, on `dog.breed`, and gives no rule 10 finding on any other node.
- [x] **AC8: rules check-brain reports.** Its `enumerated-value-allowed` scans the elements of every concept that either form reaches, and reports each value not allowed: code `value-not-allowed`, `key` the `destinationPath`, `reasons` `not-a-source-value` or `not-counted`, and a way on that fits the node and each reason. On a fresh install it reports Rover's `dog.breed` and nothing else, and counts the 22 set-link nodes `no-json` in `notJudged`. Its paragraph in check-brain's description says what it reads.
- [x] **AC9: Reads.** A concept that neither form reaches costs the guard two reads. Ten items cost what one costs: each source whose field holds a value is read once a call. Over a read `Sch.sharing` made, a concept's firmware-form fields and a source's values are read once for the call.
- [x] **AC10: The words follow the rule.** Rule 10's `summary` and its refusal's `when`, its entry in `docs/GRAPH_RULES.md` (Says, Refuses or reports, Check, Enforced by) and firmware's graph-rule element for it, made from them by `node src/firmware/graph-rules.js`, say that it reads both forms. The Check field keeps the sentences story 97's suite asserts. The owner cleared the one generated file (Rulings, item 1).
- [x] **AC11: ADR 0122 is accepted.** Its Status says Accepted, and Amendment 1 holds the owner's three answers and the decisions this story's design adds. (This commit.)
- [x] **AC12: What doesn't change.** No file under `src/firmware/`, and `src/operations/catalog/lifecycle/_seed.js`, change. `graph enumerate`'s report and `allowed` list, `graph describe-concept`'s enumerations and `_removal.js` read the first form alone, as before. Today's apply-enumerations and the `enum`s it copied are left as they are. The element writes' existing suites pass untouched.

## Concepts touched

- `graph` (firmware): its `graph.graphType` is judged against graph type's elements.
- `graph type` (firmware): a source.
- `property` (firmware): its `property.type` is judged against json data type's elements.
- `json data type` (firmware): a source.
- `relationship` (firmware): its `relationship.relationshipType` is judged against relationship type's elements.
- `relationship type` (firmware): a source.
- `dog` (firmware): its `dog.breed` is judged against dog breed's elements.
- `dog breed` (firmware): a source, with no elements in v1.0.0.
- `word` (firmware): its `word.wordTypes` link is not read.

## Out of scope

- Taking the copied `enum`s out of the four schemas on instances today's install set up. The owner's answer to ADR 0122 Question 2 is yes, as its own task, together with the work that makes seed-firmware the install. Until then both checks run there. The copy still refuses a newer type's values.
- `word.wordTypes`: word-types-hold-concept-keys stays in charge (the owner's answer to Question 1).
- The property writes, which write `property.type` themselves and run neither rule (Background).
- `graph describe-concept` listing firmware's enumerations beside `graph enumerate`'s.
- `graph enumerate` on one of the four fields: it refuses a firmware concept's property, so it can't add a second link to them.
- Firmware's data: dog breed's missing elements, and dog-breeds' `sourcePath`, `dogBreed.oKeys.singular`, which the breed headers wouldn't hold if they were installed: a later firmware release (Rulings, Follow-up).
- A stored index of a source's values. The read takes every element of the source; ADR 0122 Amendment 1 names this as a stopgap.
- A run on Neo4j: the image isn't built for this story.

## Rulings

The design raised two points, and the owner ruled on each on 2026-12-11.

1. **Firmware's graph-rule element for rule 10 is under `firmware/`.** ADR 0122 Decision 5 clears rule 10's rule file and its rulebook entry, and says no file under `firmware/` changes. `firmware/versions/v1.0.0/concepts/graph-rule/elements/enumerated-value-allowed.json` is made from that entry and from the rule's `summary` and `refusals` by `node src/firmware/graph-rules.js`, and `--check` fails while it differs (EV16, `rules-7-10-check-fields.test.js` RC4). AC10 changes the entry, so the element changes with it. The owner ruled that this one generated file is cleared for this story, written only by `node src/firmware/graph-rules.js` and never by hand, as story 97 did with its approval. If the script rewrites any other file under `firmware/`, those changes are reverted and the build stops to ask. On an instance seed-firmware installed, the next run answers that graph-rule node `changed` and writes it.
2. **A fresh install reports Rover.** With rule 10 reading firmware's form, `graph list-misfits` and `rules check-brain` on a fresh install of v1.0.0 each report Rover's `dog.breed`, `goldenRetriever`, because dog breed has no elements (Background). The rule is right by ADR 0122 Decision 2: no element of dog breed holds that value. The owner ruled that rule 10 reports it as a true finding, and doesn't skip a link whose source has no element. Rule 10's way on for a firmware node already says a value its file holds waits for a firmware release.

**Follow-up, a later firmware release.** Dog breed needs elements: the manifest's dog-breeds existing nodes name `golden-retriever` and `irish-setter`, which v1.0.0's concept list doesn't define. And dog-breeds' `sourcePath`, `dogBreed.oKeys.singular`, wouldn't match a concept header's JSON if they were defined: a header holds `conceptHeader.oKeys.singular`. Until that release, a fresh install reports Rover.

## Build notes

Where the build differs from the test plan, and why:

1. `check-brain.test.js`'s CB40 changed in one case. It runs over LINKED, whose firmware-form link into `bot.spare` EV12 turns over, so its `firmwareEdge` case now gives one finding, reason `not-a-source-value`, where it gave none. The rest of the suite runs untouched.
2. Suite 1's setup makes word's JSON schema node by hand, since the seed gives word none, and reads project's slugs from `P.slugOf`, which gives `owner-s-plan` for "Owner's Plan".
3. FI6 finds rule 10's problem by its message: `graph describe-node`'s problems name no rule.
4. FI7 reads not-a-source-value from the message and the way on: check-brain's answer carries each violation's way on, not its `reasons`. The rule's own findings carry `reasons`, which SL22, BS3 and CB40 read.
5. The full gate found two suites the plan didn't name. `loops-sweep.test.js` counts each file's class-thread walks, and the source read is a third in `_enumerations.js`: its count is 3, and a new call, SW10b, runs the read over a source on a loop. `graph-rules-builder.test.js` (GB3) pins rule 10's Source field, which AC10 doesn't ask to change, so it stays as it was.

## Review fixes

Review round 1 (`engineering-team/reviews/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.md`) passed with fixes. Each test below was checked against its mutation, applied by hand and taken back: it fails with the mutation and passes without it.

1. SL23: an element three sets below project's superset gives its value. Kills M6b, a walk one set deep.
2. SL24: a source element's section kept beside it is laid over its json tag. Kills M15.
3. SL25: a value a counted and an uncounted element both give is allowed, in either order, and an author with two `NostrUser` nodes, one above the cutoff, counts, in either order. Kills M8 and M9.
4. AC3, ADR 0122 Amendment 1 item 3, the rulebook's Says field and the code's comment say "a string that isn't empty". SL26 kills M16. Round 2 changed what an empty string gives; see Review round 2 fixes, item 1.
5. The test plan's edge cases are ticked: SL27 (a superset no header names), SL28 (two links into one field), SW10b (a loop), FI8 (`graph batch`; the case reworded to "made by the same step") and FI9 (`graph update-node` leaving a value no longer allowed).
6. FI7 counts what check-brain's scan listed: the elements of graph, property, relationship and dog, none of word's alone. Kills M34.
7. `_misfits.js`'s comment says rule 10 reads each firmware-form source once a call.
8. Rule 10's Check field says "On firmware v1.0.0, a fresh install reports one value, Rover's `dog.breed`", so it stays true after a later release. The graph-rule element is regenerated by `node src/firmware/graph-rules.js`, and `--check` exits 0.

## Review round 2 fixes

Review round 2 passed with four non-blocking findings. Each test was checked against its mutation, applied by hand and taken back.

1. An empty string at `sourcePath` gives no value at all. apply-enumerations turns it into `''` and drops it, and the slug doesn't stand in, so rule 10 now does the same, as ADR 0122 Decision 2 asks. AC3, Amendment 1 item 3, the rulebook's Says field and the code's comment say so. SL26 holds that neither `''` nor Empty Sign's slug is allowed, and fails with the old fallback and with M16.
2. SL29: two links with no `sourcePath`, from person and project, into `bot.both`, each judged by its own source. Kills N9 and N10.
3. SL30: sections kept beside with no json tag are the element's JSON (N4), a section's empty `slug` stands in for nothing (N6), `graphContext` is skipped on its own (N7), and a boolean at `sourcePath` is its text (N8).
4. The FI suite's header lists FI1 to FI9 in order.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0122-firmware-enumerations-follow-their-source.md` (Amendment 1)
- Test plan: `engineering-team/stories/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.test-plan.md`
- Builds on: story `19-enumerate.md` and ADR `0019-enumerate-and-unenumerate.md` (rule 10); ADR `0037-seed-firmware.md` (Decision 5); story 60 and ADR `0060-check-brain-runs-two-kept-entries.md` (check-brain's copy); ADR `0091-one-schema-judge-a-call.md` (the shared store); story `97-rules-7-and-10-say-how-they-are-checked.md` (the rulebook's Check field)
