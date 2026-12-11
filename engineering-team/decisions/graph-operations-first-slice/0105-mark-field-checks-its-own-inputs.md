# ADR 0105: mark-field checks its own inputs, once, after its lock

**Status:** Accepted
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/105-mark-field-checks-its-own-inputs.md`
**Builds on:** ADR graph-operations-foundation/0005 (Decisions 4, 5 and 7: the property name, the rule, mark-field), graph-operations-foundation/0004 (guards, and a refusal's `rule`), graph-operations-first-slice/0018 (Decision 11 and Amendment 4, item 2: mark-field's lock and the rule's second run), 0057 (the fifteen rules `rules check-brain` runs)

Accepted on 2026-12-11 under the owner's standing instruction for this work. The checks' order and codes follow his ruling of 2026-12-10 (the epic's decision 8). Option B, one run after the lock, is the design's default and is listed for his review. If he prefers Option A, an amendment brings back the run before the lock.

## Context

Line numbers were read at staging `35e6e8b03`.

1. **The rule and where it runs.** `src/operations/rules/field-mark-allowed.js` gives eight refusals, in this order: `not-installed`, `unknown-concept`, `unknown-field`, `no-property-node`, `not-plain`, `unusable-name`, `property-taken`, `property-in-use` (`:61-70`, `:72-125`). `graph mark-field` declares it as its guard (`mark-field.js:24`, `:66`), so the write path runs it before `apply`. `apply` takes the lock on the concept's header and runs the rule a second time (`:28-34`, `:74-75`; ADR 0018 Amendment 4, item 2). Then it reads the concept, the field's property node and the first set again (`:77-80`), and the elements (`:81`).
2. **The fifteen don't hold it.** The firmware's rules are R0 to R11 and three kept entries (`src/operations/brain-rules/index.js`). None says which field may be marked. The owner ruled on 2026-12-10 that mark-field keeps its eight refusals as input checks, with the same codes.
3. **Why none of the eight can go.** A mark exists so that Cypher can filter on the property, `WHERE d.dog_breed = ...` (ADR 0005 Decision 4). `unusable-name` is the check that the concept's key is letters and digits, so `<key>_<field>` can be written in Cypher without quotes (`field-mark-allowed.js:29`, `:107`). The operations pass the name to Neo4j as a map key (`_fields.js:351`) and never put it in a statement's text, so the check guards a reader's query and no write of this code. `property-taken` is the only check that keeps two concepts with one key from writing one property. Without `unknown-field` or `not-plain` a mark would name nothing, or a nested object no Neo4j property holds.
4. **What a guard adds to an answer.** The write path throws a guard's first violation with `rule`, the rule's name (`write.js:68-73`). The operations list shows the guard's name under `guards` and its refusals among the operation's (`index.js:41-48`, `:71`). `/docs` gets a line that names the guard (`openapi.js:64`). A refusal thrown from `apply` has no `rule`.
5. **The change entry never named the rule.** `field-marked` holds the property node, the concept, the field and the property name (`mark-field.js:107`).
6. **The other two field operations.** `graph unmark-field` and `graph map-fields` declare `guards: []` and call no rule (`unmark-field.js:48`, `map-fields.js:50`). No other operation names `field-mark-allowed`. `rules check` lists it in `notRun` as `no-scan`, which stays true: the file has no scan.
7. **The rule's file reads through `_fields.js`.** It requires the module for `firstSetOf`, `conceptOf`, `propertyNodeOf`, `marksOf`, `elementsOf`, `propertyName`, `MAX_ELEMENTS`, `say` and the three shared refusals (`field-mark-allowed.js:26`). Its suite, `test/operations/rules/field-mark-allowed.test.js`, runs the file over a reader and calls no operation.
8. **What may not change in this epic.** Nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `lifecycle/_seed.js`. The rule's file is deleted by the task that rewrites the rulebook.

## Options considered

The owner's ruling settles what is checked. What is left is when the checks run.

### Option A. Twice, before the lock and after it

As today, with the operation's own function in place of the rule. A mark the graph already forbids is refused without waiting for the header's lock.

- The first run decides nothing. When the graph doesn't change between the two, both give one answer. When it does, the second run's answer is the one that holds.
- Every mark reads the first set, the concept, the property node, the marks and up to 10,001 elements twice.

### Option B. Once, after the lock

`apply` takes the lock first and checks next. Nothing is read before the lock.

- One run, and the reads it makes are the reads `apply` goes on to use.
- A call that will be refused waits for the lock when another write holds the header. The story that lets a concept's slug repeat proposes the same for create-concept.
- One answer differs from today's. A mark that arrives while another write is adding its field, or making it plain, is refused today by the run before the lock. Here it waits and is made. That is the answer the same call gets a moment later today.

### Option C. Once, before the lock

It gives back what story 43 closed: a type change or a removal that commits while the mark waits would land on a field already judged. Rejected.

## Decision

**Option B.**

1. **No operation runs the rule.** mark-field declares `guards: []`. Its `RULE`, its `recheck` and its require of the rules' loader go. `src/operations/rules/field-mark-allowed.js` stays as it is, loaded and unused by any operation.
2. **The eight checks are one function in `_fields.js`,** `checkMark(read, { concept, field })`. It makes the rule's checks in the rule's order. The first that fails is thrown as `refusal(code, message)`, with the rule's code and the rule's message, word for word, and no `rule`. It doesn't require the rule's file.
3. **It answers what it found:** `{ set, concept, node, property, marked, elements }`. `marked` says the field's own mark is already there. `elements` is the list the last check read, up to 10,001, or null when no check read it, which is the case for a field already marked.
4. **The eight refusals are declared in `_fields.js`** as `MARK_REFUSALS`, in the rule's order: the three it already holds and five new ones, each with the status and the `when` of the rule's file. mark-field's `refusals` are those eight and then `too-many-elements`, so the operations list gives the codes in today's order.
5. **`apply` takes the lock, then calls `checkMark`, then writes.** It reads the concept, the property node and the first set through `checkMark` alone, and reads the elements itself only when `checkMark` didn't. `too-many-elements` is judged after the eight, as today. The failure for a node that went missing between the checks and the reads (`mark-field.js:80`) has no case left and goes. The one after the MERGE (`:94`) stays, and says "after it was checked".
6. **A refused call takes the lock too.** The lock statement names whatever node `concept` keys. For a key that names no node it matches nothing. For a node that isn't a concept header it sets and clears the lock property there, and the refusal rolls both back.
7. **The words.** mark-field's description doesn't name the rule and stays. Its header comment, `_fields.js`'s header comment and the catalog's row for mark-field stop saying a rule or a guard refuses. The operations list shows no guard, and `/docs` loses its guard line, both from the declaration.
8. **unmark-field and map-fields don't change.**

## Consequences

- A refusal of mark-field has no `rule` field. Its `code`, status and `error` are as before. The CLI prints a refusal's `code` and `error`; nothing in this repository reads `rule` off a mark-field refusal.
- A refused mark waits for the header's lock, where today it answers at once. It holds that one lock and no other, so it adds no lock cycle to those ADR 0018 Amendment 4, item 3 lists.
- `checkMark` and `apply` read the concept once and its elements once, where today each is read three times. `marksOf` adds reads of its own. It reads the header of every concept that has a mark, once in the checks and once more in the mapping after the MERGE, so a concept marked before the call is read again in the checks and the concept this call marks is read again in the mapping.
- **A stopgap, named.** The eight messages and five `when` texts now stand in two files. The task that rewrites the rulebook deletes the rule's file and ends the copy. Until then a test holds the two equal (the test plan's MC3), and it goes with the file.
- **Words that turn false and stay.** `docs/GRAPH_RULES.md` entry 3, the firmware's graph-rule element and the rule file's own comment say the rule is mark-field's guard, so `rules list-rules` says it too. They are under the paths this epic keeps, and wait for the rulebook task.
- Once this ADR is accepted, ADR graph-operations-foundation/0005 (Decisions 5 and 7) and ADR 0018 (Amendment 4, item 2) each get an Amendment that points here.

## Out of scope

- Deleting the rule's file, its rulebook entry and its firmware element.
- What `rules check` says of the rule in `notRun`.
- Batching a mark over more than 10,000 elements.

## Open questions

None.

## Implementation notes

- `notPlain`, `KEY` and `FIELD` are copied from the rule's file into `_fields.js`, which already has `PLAIN_TYPES`, `typesOf` and `isObject`. `_fields.js` still opens nothing when it loads.
- Every export of `_fields.js` the rule's file uses stays, with its signature (Context 7).
- `checkMark` reads in this order: the first set, the concept, the property node, the marks, the elements. Each read is the function the rule calls, with the same arguments.
- `marked` is `marks.some((m) => m.node === node)`, the rule's own test before its last check.
