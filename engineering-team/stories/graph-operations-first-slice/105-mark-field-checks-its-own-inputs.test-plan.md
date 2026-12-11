# Test Plan: Story 105, mark-field checks its own inputs

**Story:** `engineering-team/stories/graph-operations-first-slice/105-mark-field-checks-its-own-inputs.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0105-mark-field-checks-its-own-inputs.md`
**Date:** 2026-12-10

Stack-free. One new suite found by `test/operations.test.js`: `test/operations/graph/mark-field-checks-inputs.test.js`, which also runs alone with `node`. It runs the real catalog through the harness (`test/helpers/graphOpsSuite.js`) over `test/helpers/graphFake.js`. Two existing suites change: `mark-field.test.js` and `concept-writes-take-header-lock.test.js`. No helper is expected to change; the test designer says here if one does.

The firmware's engine gives this story no case: none of the fifteen reads a mark. The cases are the rule's own, from `test/operations/rules/field-mark-allowed.test.js`, asked of the operation.

## The graphs

**FIELDS, `test/helpers/fieldGraph.js`'s `seedFields()`,** as `mark-field.test.js` and the rule's suite use it, with the same seed options: `noConcept`, `noFirstSet`, `marks`, `copies`, `bigCount`.

**LAMP, `test/helpers/propertyGraph.js`'s seed,** as `concept-writes-take-header-lock.test.js` prepares it in `marks()`: lamp with a string field `color`, and copies of the graph after another write ran alone. This story adds one copy, `added-alone`: over a base where lamp has no `shade`, `graph add-property` adds `shade` as a string.

**The runs.** CASES: one harness run for each of the rule suite's seeds, asking `graph mark-field` for the item the rule's case names. RACE: runs over copies of LAMP with `failures.meanwhile`, built as HL6 and HL7 build theirs.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| AC1 | **MC1** from `GET /api/tapestry/operations`: `graph mark-field` lists `guards: []`, and no operation of the catalog lists `field-mark-allowed` among its guards. The source of `mark-field.js` holds no `field-mark-allowed` and no require of the rules' loader. No line of code in `_fields.js` requires a file under `src/operations/rules/`. Fails today: mark-field lists the rule. **FR1**, in the rule's suite, is the guard that the loader still finds the rule with its eight refusals; it passes untouched. |
| AC2 | **MC2** over CASES, for each refusing case of the rule's suite (`noConcept`, `noFirstSet`, `unknownKey`, `notAHeader`, `wordSection`, `leftSchema`, `noNode`, `createPropertyOnly`, `noPrimaryProperty`, `object`, `listOfObjects`, `listOfLists`, `unusable`, `taken`, `inUse`), and six the rule's suite doesn't ask (`protoName`, dog's `constructor`, refused `unknown-field`; and one field for each of `notPlain`'s other five wordings, `noType`, `twoTypes`, `otherType`, `mixedItems` and `untypedItems`, each a field of dog's tree whose schema the seed's `dogFields` changes): the route answers the status the rule declares for the code, the code, and no `rule` key in the body; the graph and the change entries are as before the call. Fails today: each body has `rule`. **MC3** the words: over the same seeds, the rule's `violations`, run as the rule's suite runs it, gives each case a code and a message, and the route's `code` and `error` equal them, character for character. For the five `notPlain` cases, the error also names what the field holds. For each of the eight codes, mark-field's listed refusal has the status and the `when` of `findRule('field-mark-allowed').refusals`. Passes today, as a **guard** on the copy: it stops a build that rewords a message or a `when`. It is deleted with the rule's file (ADR 0105, Consequences). **MC4** the order: each of FR11's cases, which break two checks, is refused by the route with the earlier code. Passes today as a **guard**; it stops a build that reorders the checks. |
| AC3 | **MC5** the listing's refusal codes for mark-field are, in order, the built-in ones as today, then `not-installed`, `unknown-concept`, `unknown-field`, `no-property-node`, `not-plain`, `unusable-name`, `property-taken`, `property-in-use`, `too-many-elements`; that half passes today and is a **guard** on the order. The declaration's own `refusals` (the loaded operation's `declaredRefusals`, read in a child process) hold those nine. `_fields.js` exports `MARK_REFUSALS` with the eight, and `checkMark`. Fails today: the declaration's own list holds `too-many-elements` alone, and neither export exists. |
| AC4 | **MC6** in the log of a refused mark (`unknown-field` on lamp), the first two statements are the lock's, on lamp's header, and no `tx.read` comes before them; the transaction rolls back. Fails today: the guard's reads come first and no lock statement runs. **MC7** RACE, a field added meanwhile: a mark of lamp's `shade` over the base, with `added-alone` committing while it waits for lamp's header. The answer is 200 `marked`, the mark's edge goes to the `shade` node `added-alone` made, and the graph is `added-alone`'s plus the mark and its entry. Fails today: 404 `unknown-field`, from the guard before the lock. **HL5 to HL7**, rewritten below, hold the lock's place and the two refusals beside a property write. |
| AC5 | **MC8** in the committed transaction of a first mark of lamp's `color`, the statement that reads the concept (S1) appears once before the MERGE, and the statement that reads its elements (S4) once in the whole transaction. After the MERGE the mapping's `marksOf` reads lamp's header again; that read is the mapping's (the story's Deviations). Fails today: three of each. **MC9** over FIELDS with `bigCount: 10001` and one of the big concept's elements given a hand-written copy of the property: the answer is `property-in-use`, as today, which holds that the eight come before `too-many-elements`. A **guard**. The seed gives the big concept's first element the copy by hand, and the read returns it among the first 10,001. **MF8** holds `too-many-elements` at 10,001 and a mark at 10,000, unchanged. |
| AC6 | **MF1 to MF5, MF13, MF14, MF16 and MF17** pass unchanged: the answer, the edge, the copies, `skipped`, the entry, the repeat. **MC10** (**guard**) the `field-marked` change of MF1's entry has the keys `change`, `node`, `concept`, `field` and `property`, and no `rule`. Passes today. |
| AC7 | **MC11** mark-field's `/docs` entry, built as MF12 builds it, holds no `field-mark-allowed` and no "Guards". The catalog's row for `mark-field` holds no `field-mark-allowed` and no "by the rule", and still names an unknown concept or field, no property node, a field that isn't plain, an unusable name, a name another mark yields, a name an element already carries, and more than 10,000 elements. mark-field's `description` is, character for character, the one at staging `35e6e8b03`, kept in the test as a hash. The two header comments hold no "its guard is" and no "the rule field-mark-allowed". None of these holds a task id (the suite's usual patterns). Fails today on the first two and the last. |
| AC8 | `unmark-field.test.js`, `map-fields.test.js` and `fields-agent-through-cli.test.js` pass untouched. By the reviewer: `git diff` names neither `unmark-field.js` nor `map-fields.js`. |
| AC9 | By the reviewer, on the story's diff: `git diff --name-only` against the branch's base names no file under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `test/operations/rules/field-mark-allowed.test.js`, `list-rules.test.js`, `test/graph-rules-builder.test.js`, `test/graph-rule-firmware.test.js` and `test/firmware-element-sync.test.js` pass untouched. |
| AC10 | By the reviewer: ADR graph-operations-foundation/0005 and ADR 0018 each have an Amendment that points to ADR 0105, and `git diff` shows no line above either changed. |

## Existing tests, and what each becomes

**`test/operations/graph/mark-field.test.js`**

| Test | Today | Becomes |
|---|---|---|
| the header comment and `RULE` (`:22`, `:31`, `:52`) | name `field-mark-allowed` as the source of the refusals and the guard | the comment says the refusals are the operation's own; `RULE` goes |
| MF6 | each of twelve refusals has its status and code, and `rule` is `field-mark-allowed` | the same statuses, codes and words; the body has no `rule` key. Its name says "each refusal of AC3 is the operation's own" |
| MF7 | `not-installed`, with `rule`, and the whole sentence character for character | the same without `rule`; the sentence is unchanged |
| MF11 | the command's refusal equals the route's in `code`, `error` and `rule` | equal in `code` and `error`, and neither has `rule`. Today's comparison would pass with both undefined, so the assertion is rewritten to say so |
| MF12 | listed with `guards: ['field-mark-allowed']`; the eight codes and `too-many-elements` among its refusals | `guards: []`; the same codes. Its name says "with no guard" |
| MF17 | a node deleted just before the MERGE fails with 500; its message words cite "after its guard" | passes unchanged; the assertion's words say "after it was checked" |
| MF3 | a repeat with the mark there writes nothing else | the same, and `carried` is 1: rover is the one element that carries `dog_breed`. Added after the review, so a repeat can't answer `carried: 0` whatever the elements hold |
| MF1, MF2, MF4, MF5, MF8 to MF10, MF13 to MF16 | | pass unchanged. MF15 reads the catalog's counts and the add-property row, and pins none of the mark-field row's words |

**`test/operations/graph/concept-writes-take-header-lock.test.js`**

| Test | Today | Becomes |
|---|---|---|
| the header comment and `RULE` (`:26-30`, `:47`) | HL5 "the rule field-mark-allowed's reads run again after them"; HL6 and HL7 "with the rule's name" | HL5 "it reads nothing before them, and its checks' reads come after"; HL6 and HL7 drop "with the rule's name"; `RULE` goes |
| HL5 (`:309`) | the first two statements that write are the lock on lamp's header, then the MERGE; the reads before the lock run again, in order, right after it | the first two statements that write are the lock, then the MERGE; no `tx.read` comes before the lock; between the lock and the MERGE the reads are the checks', in the ADR's order: the first set, the concept, the property node, the marks, the elements. Fails before the build on "no read before the lock" |
| HL6 (`:322`) | refused `not-plain` with `rule` | refused `not-plain`, 409, with no `rule` key. Its `markEdges` finds the first set by uuid, as MC7 does, and asserts both nodes are there, and HL6 checks that it counts 1 on the graph where color was marked alone |
| HL7 (`:333`) | refused `unknown-field` with `rule` | refused `unknown-field`, 404, with no `rule` key; the rest unchanged |
| HL0 to HL4 | | pass unchanged |

**`test/operations/rules/field-mark-allowed.test.js`**

It tests the rule's file and its rulebook entry over a reader, and calls no operation. It stays and passes untouched (AC9). The new suite takes its case names and seeds from it; if that needs an export from the rule's suite, the test designer copies the case table instead, so the file stays untouched.

**Others that name the rule:** `test/graph-rules-builder.test.js`, `test/graph-rule-firmware.test.js` and `test/firmware-element-sync.test.js` read the rule's rulebook entry or its firmware element. None changes.

**Others that name mark-field:** `unmark-field.test.js`, `map-fields.test.js`, `fields-agent-through-cli.test.js`, `catalog-counts.test.js`, the property and concept suites and `neo4j-property-firmware.test.js` mark fields as setup or count rows. None asserts a `rule` or a guard of mark-field. The builder runs the whole of `test/operations.test.js` and reports any that fails.

## Mutation targets for the review

1. The guard left on the declaration: MC1, MF12.
2. A `rule` field left on a refusal: MC2, MF6, MF7, HL6, HL7.
3. A message or a `when` reworded: MC3.
4. Two checks swapped: MC4.
5. One of the eight dropped from the checks: MC2. Dropped from the declared refusals: MC5, and MC2 by a 500.
6. The checks run before the lock, or before and after: MC6, MC7, HL5.
7. The checks run before the lock alone: HL6, HL7.
8. The lock left out of a refused call: MC6.
9. `apply` reading the concept or the elements again: MC8.
10. `too-many-elements` judged before the eight: MC9.
11. The catalog's row or `/docs` still naming the rule: MC11.
12. The description changed: MC11.
13. A file under a kept path changed: the reviewer, on the diff.

## Not covered here

A live instance, and two transactions at once on Neo4j itself: MC7, HL6 and HL7 stand for them in the fake, by what story 43's probe found Neo4j does with the lock statement. The reviewer may run a mark beside an add-property on a scratch stack; it isn't a gate.

`rules list-rules`' words for the rule, `docs/GRAPH_RULES.md` entry 3 and the firmware's element, which stay as they are and are false until the rulebook is rewritten (ADR 0105, Consequences). What `rules check` says of the rule in `notRun`.
