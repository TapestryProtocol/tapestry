# Test Plan: Story 49 — `graph add-to-concept` and `remove-from-concept` take a concept header

**Story:** `engineering-team/stories/graph-operations-first-slice/49-a-concept-header-as-an-element.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0049-a-concept-header-as-an-element.md` (Accepted, with Amendment 1, made at test design from this plan's pushback)
**Date:** 2026-12-01
**Loom:** A10.22.a

Every suite is stack-free, as story 22's are:
- It runs the real catalog in a child process (`test/helpers/operationsHarness.js`) over the fake graph (`test/helpers/graphFake.js`).
- Every service endpoint is dead.
- The harness's spy watches everything that signs or reads a key.

The stack-free suites can't reach what ADR Decision 8 asks to be recorded, nor Neo4j's own locking. Those are the live checks L1–L9 below, for the Implementer's scratch-stack run.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1: add a header to a concept | **HA1**: beagle's header, the instance's own, joins pet directly under pet's superset, `added`, `kept: json-tag`. Its JSON gains pet's section `{ name, slug, description }` beside its unchanged `word` block and `conceptHeader` section, and `wordTypes` gains `pet`. A `z` naming pet is added. The answer's `concepts` has pet first, fitting, then the concept-header concept. **HA1b**: the change entry (`membership-added`, `section-added`, `tag-added`, `wordTypes`); nothing signed; the internal command adds cat's header too. **HA2**: the same add again is `already-element`, with no entry, for a header kept in its JSON and one kept beside; one link and one entry. **HA7** (Decision 3): a firmware concept's header, json-data-type's, is `kept: beside`. The section goes in `tapestryOwnSections`, its tags and json tag stay as firmware made them, and no `z` is added. **HA8** (Decision 1, by label): another author's header, the nostr relay's, in no concept, is `kept: beside`, their letter unchanged. **HA16** (unit): `M.keptIn` is `beside` for firmware headers (json-data-type, relationship, dog, word, concept-header, set), `json-tag` for the instance's own (beagle, pet), and `beside` for other authors' (relay, a widget). | `test/operations/graph/header-as-element.test.js`, `memberships-shared.test.js` | integration (fake); unit |
| AC2: into one of B's sets | **HA3**: mouse's header goes directly into lap pets, a set of pet's. Its link runs from the set, an `n` naming lap pets and a `z` naming pet are added, and pet judges it and it fits. | `header-as-element.test.js` | integration (fake) |
| AC3: A stays A; A's elements don't move | **HA4**: list-elements on pet (from everyone's point of view) lists exactly its elements before, plus the four headers added. None of beagle's elements is listed: rover, lucky, odie and fetch are named. Beagle's own element list is unchanged. Beagle's header is still listed among the concept-header concept's elements. The only class-thread links made are the five memberships, and none is taken out. Beagle's seven core nodes (`C.facts`) and its names, slug and d tags are as they were. **HA5**: after teacup's header (made by `graph create-concept`, with no event) is added to cupboard, `graph update-concept` renames teacup to mug. Cupboard's section on the header becomes `{ name: 'mug', slug: 'mug', description }`, unchanged otherwise, and the header is still in cupboard. **HA5b** (Decision 6, alone): over a header already holding cupboard's section and a hand-edited one, a rename makes cupboard's name and slug follow, leaves the hand-edited section and `wordTypes` as they were. | `header-as-element.test.js`, `update-concept.test.js` | integration (fake) |
| AC4: take it out again | **HA6**: beagle's header out of pet is `removed`. Its link, pet's section and its `z` go. Its JSON is exactly what it was before the add, and it is still in the concept-header concept, as listed and as linked. The entry keeps the section whole. The same call again is `already-removed`. List-elements on pet drops it. **HA6b**: out of lap pets, mouse's header leaves pet and its `n` and `z` go. Json-data-type's section kept beside goes, the property with it, and its letter is as firmware made it. **HA6c**: add-to-concept with the fields the entry kept puts the section back exactly. **HA9** (Decision 4): word's header out of node type, and golden retriever's out of dog breed, are refused `firmware-membership`, naming the firmware manifest, the category and the concept. **HA9b** (unit): `M.firmwareMemberships()` holds every `concept-header` existing-node of the manifest's `elements` as `superset-of:39998:<TA>:<parent> node:39998:<TA>:<concept>`, with a `what` naming the manifest entry. **HA18**: another author's header in pet, whose letter's `z` names pet, is refused `author-claim`, naming the tag and the author. That header is also in the concept-header concept, so pet isn't its last concept: once the guard judges a header (Amendment 1, item 1), it answers a last concept first, as RM39 has it for any node. **HA21** (Amendment 1, item 1): another author's header whose only concept is pet (the relay's, added to pet first) is refused `last-concept` up front, by the rule `node-has-a-concept`. | `header-as-element.test.js`, `memberships-shared.test.js` | integration (fake); unit |
| AC5: what stays refused | **HA13**: a header's section that doesn't fit is refused `invalid-fields` by `element-fits-schema`, naming every problem: gadget's size given as text, gadget's size left out, and pet's description left out. **HA10** (Decision 2): a header out of the concept-header concept is refused `made-elsewhere`, `input: concept`, naming `delete-concept`. Out of the superset, json-schema and set concepts, it names `graph create-concept` or `graph create-set`. **HA11**: a header into the concept-header concept or a core-node concept is refused `made-elsewhere`, `input: concept`, naming `graph create-concept`. **HA12** (Decisions 1, 7): for add and remove alike, these stay refused `made-elsewhere` as the node: six core nodes (superset, primary property, properties set, the three graphs), each naming `graph create-concept`; a JSON schema (`set-schema`); a property (`update-property`); a set (`link-set`); and a graph rule (the rulebook). None names `update-concept`. **HA14** (Decision 7): both declarations' descriptions have a sentence saying a concept header is taken, not refused. Add-to-concept's says a firmware header is kept beside. Neither description, nor either `made-elsewhere` `when`, names `update-concept`. Remove-from-concept's `when` covers the concept-header concept and `delete-concept`. **HA14b**: the `/docs` entries say a concept header is taken, and the catalog's two rows say so in what they do and name ADR 0049. **HA19**: the refusal run changed nothing, recorded nothing, signed nothing. **HA21** (Amendment 1, item 1): the relay's header, whose only concept is pet, taken out of pet: 409 `last-concept`, rule `node-has-a-concept`. The words say the removal would leave it in no concept but word. The way on names `graph add-to-concept` and says a firmware reinstall wires every concept header into the concept-header concept (pass 1d½). They never name `graph delete-node`, nor blame another write ("while this call ran"). Nothing changes, nothing is recorded, nothing is signed. The add before it is checked to have succeeded, so the refusal is the removal's. | `header-as-element.test.js` | integration (fake) |
| AC6: it reaches agents; what happens next is on record | **HA17**: through the external CLI, an admin agent with its own key makes beagle's header an element of pet, puts it in lap pets, lists pet's elements (beagle's header, not rover), takes it out of lap pets (`left: []`), then out of pet. The header ends as it began. **HA1b**: the internal command. **HA14, HA14b**: declarations and `/docs`. **L1–L9** (live): ADR Decision 8's record. | `memberships-agent-through-cli.test.js`, `header-as-element.test.js`; live | integration (fake); live |
| Decision 5: locks | **HA15**: with Command Beagle's key made the largest, a header's add and removal (beagle→pet, pet→beagle, and back out) take the two locks in tapestryKey order, either way round. Command Beagle, not a header, keeps the node's lock, then the header's, for add and remove. An add reads at most one thing before its locks (the labels). **L7**: two adds A→B and B→A at once, on Neo4j. | `header-as-element.test.js`; live | integration (fake); live |

### What changes, refusal by refusal

| Code | Before story 49, for a header as `node` | After (test) |
|---|---|---|
| `added` / `already-element` | refused `made-elsewhere` (node) | HA1–HA3, HA7, HA8, HA5, HA17 / HA2 |
| `removed` / `already-removed` | refused `made-elsewhere` (node) | HA6, HA6b, HA17 / HA6, RM32 (re-aimed: `men-header`) |
| `made-elsewhere`, `input: node` | every header, naming `update-concept` | core nodes, schema, property, set, rule only (HA12); a core node names `graph create-concept` (HA12, AT33, RM32) |
| `made-elsewhere`, `input: concept`, add | reached only by a non-header node | a header into the concept-header or a core-node concept (HA11) |
| `made-elsewhere`, `input: concept`, remove | never (ADR 0022 Decision 3) | a header out of the concept-header concept (`delete-concept`), or out of a concept another operation makes (HA10, RM32's `men-fw-header`) |
| `invalid-fields` | not reached | HA13, AT33 (re-aimed: `men-header`) |
| `firmware-membership` | not reached | a manifest `elements` existing-node (HA9, HA9b) |
| `author-claim` | not reached | another author's header whose letter's `z` names B (HA18) |
| `last-concept` | not reached | a header whose only concept is B, refused up front by the guard, never by the re-check (HA21; Amendment 1, item 1) |

### Story 22's tests re-aimed (only what ADR 0049 changes)

| Test | Was | Now | Why |
|---|---|---|---|
| **AT33** (add suite) | `men-header` refused `made-elsewhere` naming `update-concept`; `men-superset` naming `update-concept` | `men-header` reaches pet's schema: `invalid-fields` naming `pet.description`. `men-superset` names `graph create-concept`. No `made-elsewhere` names `update-concept` | Decision 1 (a header is taken), Decision 7 (core nodes name create-concept) |
| **AT20** (add suite) | the first four steps of each transaction are the locks, "before any read" | at most one `tx.read` before the locks, then the four lock statements in the old order, node then header | Decision 5: "Before either lock, each operation reads the node's labels". Command Beagle isn't a header, so its order is unchanged. AT20 passes today too (no read yet), and fails if anything more is read first (mutation D5-readfirst) |
| **RM32** (remove suite) | `men-header` (beagle out of pet) and `men-fw-header` (the set concept's header out of the concept-header concept) refused `made-elsewhere` as the node, naming `update-concept`; `men-superset` naming `update-concept` | `men-header` is `already-removed` (pet doesn't reach beagle). `men-fw-header` is refused `made-elsewhere` with `input: concept`, naming `delete-concept`. `men-superset` names `graph create-concept`. None names `update-concept` | Decisions 1, 2 and 7 |

Nothing else in story 22's suites changes. RM17 checks only the writes' order for Two Home, a non-header, which Decision 5 keeps. AT43 and RM41 hold: `men-header`'s new answers change nothing.

## Edge cases

- [x] Found by concept and found by label (Decision 1): beagle's and json-data-type's headers are in the concept-header concept; the relay's (HA8) and the claimed widget's (HA18) only carry the labels.
- [x] A header made by `graph create-concept`, with no event (HA5), and one the import made of a letter (HA1): `letterOutOfDate` true for the lettered one.
- [x] A firmware header kept beside, added and removed (HA7, HA6b); another author's (HA8).
- [x] A header in a set that only B reaches, so taking it out of the set leaves B (HA6b); out of the set while still under B's superset (HA17, `left: []`).
- [x] A and B each an element of the other at once (HA15: beagle→pet and pet→beagle): walks stop at the element.
- [x] A rename: a section holding the old name follows; one edited by hand stays (HA5b).
- [x] A header in no concept but B, as an import leaves another author's before the next reinstall: HA21 (Amendment 1, item 1).
- [x] Move-element keeps refusing a header (story 49, Out of scope). Its published `made-elsewhere` is `M.MADE_ELSEWHERE_REMOVE`, which keeps its text. remove-from-concept's gets a constant of its own, `M.MADE_ELSEWHERE_FROM_CONCEPT`, with Decision 2's concept case and Decision 7's words (Amendment 1, item 2). HA20 guards that move-element's text stays (passes today).
- [ ] Concurrency on Neo4j: L7 (live).
- [ ] The concept graph API unavailable: not applicable; every suite is stack-free.

## Statements

The fake runs every statement the ADR adds. A probe at test design ran Decision 5's `MATCH (n:TapestryNode {tapestryKey: $key}) RETURN labels(n) AS labels` over the seed through `graphFake.readerOver`. It answered `["NostrEvent","ListHeader","ConceptHeader","TapestryNode"]` for beagle's header and `["ListItem","TapestryNode"]` for Whiskers. No test pins statement text: HA15 and AT20 read the fake's log by call (`tx.read`, `tx.run`) and by the locks' keys.

## Test infrastructure

- **Runner:** each suite exports `run`. `test/operations.test.js` and the gate find every `*.test.js` under `test/operations/` (`test/helpers/discoverSuites.js`), so the new suite needs no registry line.
- **Seed:** `test/helpers/headerElementGraph.js` (new). It starts from story 22's `membershipGraph.js`, which doesn't change, and adds four things. Its header says what each is for:
  - every header the assistant authored becomes an element of the concept-header concept, as `graph create-concept` and a reinstall's pass 1d½ leave one. Other authors' headers stay in no concept, as an import leaves them;
  - firmware's node-type concept, its superset holding word's header (the manifest's `elements.node-types`, pass 1c);
  - firmware's dog-breed concept, its superset holding golden retriever's header (`elements.dog-breeds`);
  - the second widget header, another author's, in pet, its letter's `z` naming pet, and in the concept-header concept, so pet isn't its last concept (HA18 reaches `author-claim`, not the guard; Amendment 1, item 1).
  - The relay's header stays in no concept, as an import leaves another author's before the next reinstall. HA21 adds it to pet in one run, then takes it out in a second, reading the graph after each.
- **HA5's seed** is conceptGraph's, as the update-concept suite's: teacup, cupboard and saucer made by `graph create-concept` in a first run. Saucer's header JSON is then edited in the state file, as add-to-concept would leave it.
- **HA15** changes Command Beagle's tapestryKey to `ffffffff-ffff-4fff-bfff-fffffffffffe` in its own fresh seed, so "the node, then the header" and "in key order" differ for it.
- **Firmware:** the repo's active firmware (`firmware/active` → `versions/v1.0.0`) and its `manifest.json`'s `elements`. No `POST /api/firmware/install` is needed: nothing reads a live graph.
- **Not run here:** the full `npm test`. The PR's CI runs the full gate.

## How to run

Each suite alone, with every endpoint dead:

```
BRAINSTORM_BASE_URL=http://127.0.0.1:9 TAPESTRY_PORT=9 TAPESTRY_CONTAINER=no-such-container NEO4J_URI=bolt://127.0.0.1:9 REDIS_PORT=9 node -e "require('./test/operations/graph/header-as-element.test.js').run().then(r => { console.log(JSON.stringify({pass:r.pass,fail:r.fail,skipped:r.skipped})); process.exit(0); })"
```

Run the same for `add-to-concept.test.js`, `remove-from-concept.test.js`, `memberships-shared.test.js`, `update-concept.test.js` and `memberships-agent-through-cli.test.js`. Once the code is in, also run `move-element.test.js` (it shares `_memberships.js`'s refusals and `keptIn`), plus update-node's, create-concept's, delete-node's and the rule `node-has-a-concept`'s suites.

## The live check (at Implementation, on `scripts/scratch-stack.sh`, never the agent-memory instance)

ADR Decision 8 and AC6. Check `docker ps` and the shared notes before taking `tapestry-scratch`, note it there, and take it down afterwards. Make three memberships first, each into a concept B with fields:
- an instance-own header made by `graph create-concept` (**own**);
- json-data-type's header, kept beside (**firmware**);
- an own header in one of B's sets (**in a set**).

Record each outcome in ADR 0049 as an amendment, and file each surface that drops or changes a link as a Loom subtask of A10.22.a.

- **L1 (AC6):** HA17's run through the external CLI, by an admin agent with its own key, against the scratch stack. The agent makes a header an element of another concept, puts it in a set, lists the other's elements, and takes it out again.
- **L2:** a firmware reinstall (`POST /api/firmware/install`), on own, firmware and in-a-set. Record whether each link, section, `z` and `n` stays. On firmware, record whether `tapestryOwnSections` survives pass 1b's rewrite of the header's json tag (the ADR's open point).
- **L3:** `lifecycle seed-firmware` on the same three: the same record.
- **L4:** `export nostr` on each header, dry run then real, to the scratch relay. Record what each letter holds: `z`, `n`, B's section. Is firmware's header signed again, and does its letter carry the section kept beside? Is another author's header reported `not-own`?
- **L5:** a backup restored on a fresh scratch instance: the links and sections, in the json tag and beside.
- **L6:** the derive step's rebuild of each header's tapestryJson (`GET /api/tapestry-key/:key`). It should hold B's section, laid over from `tapestryOwnSections` for firmware.
- **L7 (Decision 5):** two adds at once, A's header into B and B's header into A. Both answer `added`, neither waits on the other forever, and each is one link and one entry.
- **L8 (Amendment 1, item 1):** another author's header imported after the last reinstall, so in no concept, added to B, then taken out of B. Expected, as HA21: `last-concept` from the guard, before any write, with Amendment 1's words. Then a reinstall: the header joins the concept-header concept (pass 1d½), and the same removal is `removed`.
- **L9:** across L1–L3 and L5–L8, the relay's event count is unchanged: nothing was signed. L4's real export signs by design.

## Open questions and pushback (for the Architect, not bent into a test)

Questions 1–3 and 6 are answered by ADR 0049 Amendment 1; 4 and 5 are noted there with no change (item 4). Question 7 is new: it came from simulating Amendment 1.

1. **A header in no concept but B.** *Answered by Amendment 1, item 1.* Decision 1 rested on "a header is always an element of the concept-header concept", which doesn't hold for another author's imported header before the next reinstall's pass 1d½, nor for one made by today's `POST /api/normalize/create-concept`. The guard skipped every header, and remove-from-concept's re-check after the write rolled such a removal back with false words ("another write took it out of its other concepts while this call ran"). Amendment 1 has the guard judge a header like any node, refusing `last-concept` up front with true words. HA21 tests it; L8 records it on Neo4j.
2. **A shared refusal constant.** *Answered by Amendment 1, item 2.* `M.MADE_ELSEWHERE_REMOVE` stays as it is, move-element's published refusal. remove-from-concept's `made-elsewhere` uses a constant of its own, `M.MADE_ELSEWHERE_FROM_CONCEPT`, carrying Decision 2's concept case and Decision 7's words. HA20 guards that move-element's text stays; HA14 reads remove-from-concept's own.
3. **The `theConcept` option's name.** *Answered by Amendment 1, item 3:* `theConcept(read, key, { add, nodeIsHeader })`. No test names the option.
4. **Two manifest entries name concepts that aren't installed.** *Noted (Amendment 1, item 4), no change.* `irish-setter` and `golden-retriever` have folders but aren't in `manifest.concepts`, so `K.isFirmware` is false for their headers (Decision 3 keeps them `json-tag`), and a fresh install's pass 1c finds no header for them. Decision 4 still counts their manifest edges, which HA9 and HA9b use. L2 records what an install does.
5. **Not tested.** *Noted (Amendment 1, item 4).* Moving `categoryToSlug` into `src/api/normalize/firmware.js` has no behaviour of its own. HA9b reads the manifest with its own copy, as `classThreadSeed.js` does.
6. **The ADR's status.** *Answered:* Accepted, with Amendment 1.
7. **New: Amendment 1, item 1 against Decision 2.** As written, item 1 has the guard skip a header only when its hit isn't the concept-header row, so the guard judges every header. A header taken out of the concept-header concept is the case Decision 2 refuses `made-elsewhere` for the concept, naming `graph delete-concept`. But that concept is usually the header's only one, so the guard answers first: `last-concept`, with a way on ("add it to another concept first") that can't help, since the header can't leave that concept at all. This is the situation story 22's Amendment 2 item 3 fixed for nodes another operation looks after: the guard stays silent for what apply refuses.
   - **Simulated.** Item 1 applied literally in the scratch copy: HA10 (`ha10-ch`), HA19 (whose run holds it) and RM32 (`men-fw-header`) fail with `last-concept`. Then the guard was made silent also when the node is a header and the concept is one `X.madeElsewhere` names (`if (hit && X.madeElsewhere(at.concept.uuid)) continue;`, after `anchorOf`). Every suite passes: header-as-element 22/0, remove-from-concept 36/0, memberships-shared 26/0, the agent 2/0, add-to-concept 60/0, move-element 44/0.
   - **Answered.** The Architect added that refinement to Amendment 1 item 1 (its second bullet), the same day. HA10 and RM32 keep Decision 2's answer, as written.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-01 in the worktree `A10.22.a-header-as-element` at `014638fcb`, with this phase's tests and helper laid over it (uncommitted), each suite alone with every endpoint dead:

```
operations: graph add-to-concept and remove-from-concept take a concept header: 1 passed, 21 failed, 0 skipped
  FAIL  HA1: ha1 must answer 200; got 409 {"success":false,"error":"\"beagle\" (39998:dddd…:beagle) is a concept header, which graph update-concept looks after, with the wiring such a node needs: it isn't put in a concept or taken out of one here. Nothing changed.","code":"made-elsewhere","input":"node"}
  FAIL  HA1b, HA2, HA3, HA4, HA6, HA6b, HA6c, HA7, HA8, HA15: the same refusal, for beagle's, mouse's, json-data-type's and the relay's headers
  FAIL  HA9: ha9-word must be refused 409 firmware-membership; got 409 {… "\"word\" (39998:dddd…:word) is a concept header, which graph update-concept looks after…","code":"made-elsewhere","input":"node"}
  FAIL  HA10: out of the concept-header concept: made-elsewhere, naming concept, saying a header leaves it only with its concept (graph delete-concept, A10.17) (Decision 2); got {… "is a concept header, which graph update-concept looks after…","input":"node"}
  FAIL  HA11: ha11-ch: made-elsewhere, naming concept and graph create-concept, never update-concept; got {… "input":"node"}
  FAIL  HA12: ha12-add-superset: made-elsewhere naming node and /graph create-concept/, and never graph update-concept …; got {"error":"\"superset for the concept of beagles\" (…) is a concept's superset, which graph update-concept changes with its concept; …"}
  FAIL  HA13: ha13-type must be refused 400 invalid-fields; got 409 {… "is a concept header, which graph update-concept looks after…","code":"made-elsewhere"}
  FAIL  HA18: ha18-claim must be refused 409 author-claim; got 409 {"error":"\"widget\" (39998:01f01f…:widget) is a concept header, which graph update-concept looks after…","code":"made-elsewhere"}
  FAIL  HA19: ha13-type must be refused 400 invalid-fields; got 409 … made-elsewhere
  FAIL  HA14: add-to-concept's description has a sentence saying a concept header is taken as the node, not refused (AC5, Decision 7); its sentences naming a header are []
  FAIL  HA14b: /docs POST /api/tapestry/graph/add-to-concept says a concept header is taken (AC5, AC6); got "Makes the node whose tapestryKey is `node` an element of `concept`, …"
  PASS  HA20 (a guard of what the code does)
  FAIL  HA21: the path under test ran: the relay's header, another author's, in no concept, was added to pet first, so pet is its only concept; got the add 409 {"success":false,"error":"\"nostr relay\" (39998:eeee…:nostr-relay) is a concept header, which graph update-concept looks after, with the wiring such a node needs: it isn't put in a concept or taken out of one here. Nothing changed.","code":…; the removal answered 409 {… the same made-elsewhere, at the node …}

operations: graph add-to-concept: 59 passed, 1 failed, 0 skipped
  FAIL  AT33: men-superset: made-elsewhere, naming node and the operation (/graph create-concept/), never graph update-concept (ADR 0049 Decision 7); got {"error":"\"superset for the concept of beagles\" (…) is a concept's superset, which graph update-concept changes with its concept; …"}

operations: graph remove-from-concept: 35 passed, 1 failed, 0 skipped
  FAIL  RM32: men-superset: made-elsewhere, naming node and the operation (/graph create-concept/), never graph update-concept (ADR 0049 Decision 7); got {… "which graph update-concept changes with its concept; …"}

operations: what add-to-concept and remove-from-concept share: 24 passed, 2 failed, 0 skipped
  FAIL  HA16: jsonDataType's header: beside: a firmware concept's header, which a reinstall rebuilds from its definition, so add-to-concept never writes its JSON or tags (ADR …/0049 Decision 3); got {"beagle":"json-tag","pet":"json-tag","jsonDataType":"json-tag","relationship":"json-tag","dog":"json-tag","word":"json-tag","fwConceptHeader":"json-tag","fwSet":"json-tag","relay":"beside","widget":"beside"}
  FAIL  HA9b: each is an edge, from the parent concept's superset (superset-of:<its header>) to the header (node:<its address>) … (Decision 4); missing ["superset-of:39998:dddd…:dog-breed node:39998:dddd…:irish-setter", "superset-of:39998:dddd…:dog-breed node:39998:dddd…:golden-retriever", "superset-of:39998:dddd…:node-type …", …]

operations: graph update-concept: 11 passed, 2 failed, 0 skipped
  FAIL  HA5: the path under test ran: teacup's header, made by create-concept with no event, is added to cupboard (story 49 AC1); got 409 {"error":"\"teacup\" (39998:dddd…:teacup) is a concept header, which graph update-concept looks after…","code":"made-elsewhere","input":"node"}
  FAIL  HA5b: cupboard's section held the old name and the slug it gave: both follow, and its description stays (Decision 6, by X.renamedJson's rule for an element's sections); got {"name":"saucer","slug":"saucer","description":"kept under the teacups"}

operations: an admin agent adds and removes memberships through the external CLI: 1 passed, 1 failed, 0 skipped
  FAIL  HA17: beagle's header is made an element of pet, recorded as the agent's own (AC1, AC6); exit 1; stdout "… is a concept header, which graph update-concept looks after … \"code\": \"made-elsewhere\", \"input\": \"node\" …"
```

**Every failure is the feature's.** Each test reaches its call and fails on today's answer: a header refused `made-elsewhere` as the node, a core node naming `update-concept`, `keptIn` giving `json-tag`, the missing manifest edges, or a rename leaving the old name. None failed on an import, a seed or the harness. HA5b fails on the rename alone, since its seed holds the section the add would write.

**What passes today, and why that is right:**
- AT20, re-aimed, passes: it only allows one read before the locks.
- HA20 guards move-element's published refusal.
- Every story-22 test not re-aimed passes: AT1–AT72 but AT33, RM1–RM47 but RM32, MS1–MS24, XM1, and UC1–UC11.

**Each test can pass.** The decisions were simulated in a throwaway copy under the scratchpad: a `git archive` of `014638fcb`, this phase's tests laid over it, never the real `src/`. The simulation covered:
- Decision 1: `theNode` lets a concept-header hit through.
- Decision 2: the concept check on a header's removal, naming `delete-concept` for the concept-header concept.
- Decision 3: `keptIn` gives `beside` for `K.isFirmware`.
- Decision 4: part (c) of `firmwareMemberships`.
- Decision 5: a labels read, then sorted locks for a header.
- Decision 6: `renameRows` follows other sections through `X.renamedJson`'s rule.
- Decision 7: the words and the catalog rows, with move-element given its own constant.

Every suite passed:

```
header-as-element 21/0 (before HA21), add-to-concept 60/0, remove-from-concept 36/0, memberships-shared 26/0, update-concept 13/0, memberships-agent-through-cli 2/0, move-element 44/0
```

**Each decision's tests catch it undone or overdone.** Each mutation below is one edit to that copy, restored after:

```
{"id":"D1-over","what":"every node another operation looks after let through as the node","failed":["HA12","HA19"]}
{"id":"D2-off","what":"a removal never checks the concept for a header","failed":["HA10","HA19","RM32"]}
{"id":"D2-words","what":"remove-from-concept's when without the concept case","failed":["HA14"]}
{"id":"D3-off","what":"firmware's headers kept in their JSON (keptIn without isFirmware)","failed":["HA16","HA6","HA7"]}
{"id":"D4-off","what":"no edges for the manifest's elements","failed":["HA19","HA9","HA9b"]}
{"id":"D5-off","what":"the locks node then header for a header too","failed":["HA15"]}
{"id":"D5-over","what":"the locks in key order for every node","failed":["HA15"]}
{"id":"D5-readfirst","what":"the add reads the node whole before its locks","failed":["AT20","HA15"]}
{"id":"D6-off","what":"a rename leaves other sections as they were","failed":["HA5","HA5b"]}
{"id":"D6-over","what":"a rename sets every other section's name and slug","failed":["HA5b"]}
{"id":"D7-off","what":"a core node's refusal still names update-concept","failed":["HA12"]}
{"id":"D7-shared","what":"move-element publishes remove-from-concept's made-elsewhere","failed":["HA20"]}
```

**HA21, against Amendment 1 (item 1)**, in the same copy, HA21 added and the seed's claimed widget put in the concept-header concept:

```
decisions 1–7, the guard unchanged:   header-as-element 21/1; HA21 fails on the re-check's words: "\"nostr relay\" … stays in \"pet\": another write took it out of its other concepts while this call ran, … Add it to another concept first (graph add-to-concept), or delete it (graph delete-node)."
item 1 as written:                    header-as-element 20/2 (HA10, HA19), remove-from-concept 35/1 (RM32): last-concept from the guard for a header out of the concept-header concept (Open question 7)
item 1, the guard also silent where apply refuses the concept for a header:
                                      header-as-element 22/0, remove-from-concept 36/0, memberships-shared 26/0, memberships-agent-through-cli 2/0, add-to-concept 60/0, move-element 44/0
that, with the generic way on:        header-as-element 21/1; HA21 fails on its way on (no reinstall, pass 1d½; names delete-node)
```

In D7-off, the superset's own message was left reworded, so AT33 and RM32, which read only `men-superset`, still passed. HA12 covers the other five core nodes.
