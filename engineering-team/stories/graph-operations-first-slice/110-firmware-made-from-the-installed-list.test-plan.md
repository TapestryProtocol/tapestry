# Test plan: Story 110, what firmware made is read from the installed-firmware list

**Story:** `engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0110-firmware-made-from-the-installed-list.md`

## The owner's rulings of 2026-12-11

Two rulings came after this plan was written, and are recorded in ADR 0110 as the owner's rulings 3 and 4.

1. **The window.** `tools/firmware-on-boot.sh` also runs `lifecycle migrate --migration installed-firmware-list` on every boot, after its install step, the way it reaches the install route: `curl` on loopback with no forwarding header. A failed migration is logged and doesn't stop the boot (ADR 0110 Decision 12). The BT cases below test it.
2. **One file under `src/operations/rules/` may change.** `word-types-hold-concept-keys.js` prints the problem alone, without "Mend the firmware folder". Nothing else in it changes. WT1 checks it.

## How the gate finds the suites

Suites under `test/operations/` are found by `test/operations.test.js` through `test/helpers/discoverSuites.js`. Each exports `{ run }` from `graphOpsSuite.makeSuite`. No registry line is needed.

## Files

| File | New or changed | Holds |
|---|---|---|
| `test/helpers/firmwareListGraph.js` | new | the states FW, FW-NOLIST and their addresses |
| `test/helpers/installedFirmwareGraph.js` | changed | `list.kept` |
| `test/helpers/graphFake.js`, `test/helpers/cypherEngine.js` | changed | both answer F4 |
| `test/helpers/operationsHarness.js` | changed | `spec.firmwareList` |
| `test/operations/installed-firmware-made.test.js` | new | IM1 to IM8, FK1 |
| `test/operations/graph/firmware-from-list.test.js` | new | FH1 to FH7, OP1 to OP11, GT1 to GT7, HD1 to HD7 |
| `test/operations/graph/firmware-guards-over-today.test.js` | new | FG1 to FG3 |
| `test/operations/firmware-install-leaves-a-list.test.js` | new | IR1 to IR11 |
| `test/operations/lifecycle/migrate.test.js`, `migrate-job.test.js` | changed | MG1 to MG11; MG11 to MG14 in `migrate-job.test.js` |
| `test/operations/lifecycle/seed-firmware.test.js` | changed | SF1 to SF3, SL1, SL2 |
| `test/operations/firmware-files-readers.test.js` | changed | FL1 at 13, FL4, FL7 |
| `test/brains-launcher-repo.test.js` | changed | BT1 to BT6; F1 to F10 count install calls apart from migration calls |
| the suites under "Re-aimed" | changed | their firmware cases name a list |

## Names used below

- `TA`: `graphOpsSuite.js`'s assistant, `'dd'.repeat(32)`. `PEER`: `'ee'.repeat(32)`.
- `LIST`: `39999:<TA>:installed-firmware`.
- `U_MSG`, exactly: ``This instance's firmware has no installed-firmware list, so its own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's. Run `tapestry lifecycle migrate --migration installed-firmware-list`, which writes the list with lifecycle seed-firmware.``
- `R_MSG`, exactly: `The installed firmware hasn't been read in this process, so this instance's own nodes can't be told from firmware's, and every node under its assistant is taken for firmware's.`
- `F4`, exactly: `MATCH (h:NostrEvent|TapestryNode) WHERE h.uuid IN $uuids RETURN h.uuid AS uuid LIMIT 1`, with `uuids` the seventeen addresses `39998:<TA>:<slug>` in `KERNEL.slugs`' order. The reader's F3 is story 111's read of the rulebook, which every load with an assistant key runs.
- "No folder": the child runs with `childEnv(dir, { firmwareFolder: 'empty' })`. Every IM, FH, OP, GT and HD case runs with no folder.

## The states

`test/helpers/firmwareListGraph.js` exports `fw()` and `fwNoList()`, each answering `{ state, keys, at }`: `keys` maps each name below to its tapestryKey, `at` to its address. It builds the nodes in the shapes `test/helpers/elementsGraph.js` gives a header, a superset, a set and an element (labels, `pubkey`, `tapestryKey`, a `json` tag, and for an element a `z` tag naming its concept's header), all signed by `TA`, then calls `seedFirmware`.

**FW.** The seventeen kernel concepts from `seedFirmware`, plus:

| Name | Address | What | In the list |
|---|---|---|---|
| H_DOG | `39998:<TA>:dog` | concept header | yes |
| S_DOG | `39999:<TA>:dog-superset` | its superset | yes |
| WORKING | `39999:<TA>:working-dogs` | set | yes |
| HERDING | `39999:<TA>:herding-dogs` | set | yes |
| GUARD | `39999:<TA>:guard-dogs` | set, with no element | yes |
| ROVER | `39999:<TA>:rover` | element, `z` H_DOG | yes |
| LASSIE | `39999:<TA>:lassie` | element, `z` H_DOG | yes |
| FIDO | `39999:<TA>:fido` | element, `z` H_DOG | yes |
| MY_DOGS | `39999:<TA>:my-dogs` | set | no |
| REX | `39999:<TA>:rex` | element, `z` H_DOG | no |
| H_TOY | `39998:<TA>:toy` | concept header | no |
| S_TOY | `39999:<TA>:toy-superset` | its superset | no |
| SOFT | `39999:<TA>:soft-toys` | set | no |
| PLUSH | `39999:<TA>:plush-toys` | set | no |
| BALL | `39999:<TA>:ball` | element, `z` H_TOY | no |
| H_PET | `39998:<TA>:pet` | concept header | no |
| S_PET | `39999:<TA>:pet-superset` | its superset | no |

Relationships in the graph, and where the list names each:

| From | Type | To | In the list |
|---|---|---|---|
| H_DOG | `IS_THE_CONCEPT_FOR` | S_DOG | `graph.relationships` |
| S_DOG | `IS_A_SUPERSET_OF` | WORKING | `graph.relationships` |
| WORKING | `IS_A_SUPERSET_OF` | HERDING | `graph.relationships` |
| WORKING | `IS_A_SUPERSET_OF` | GUARD | `keptRelationships` |
| S_DOG | `IS_A_SUPERSET_OF` | GUARD | no |
| S_DOG | `IS_A_SUPERSET_OF` | MY_DOGS | no |
| S_DOG | `HAS_ELEMENT` | ROVER | `graph.relationships` |
| HERDING | `HAS_ELEMENT` | LASSIE | `graph.relationships` |
| MY_DOGS | `HAS_ELEMENT` | FIDO | no |
| S_DOG | `HAS_ELEMENT` | REX | no |
| H_TOY | `IS_THE_CONCEPT_FOR` | S_TOY | no |
| S_TOY | `IS_A_SUPERSET_OF` | SOFT | no |
| SOFT | `IS_A_SUPERSET_OF` | PLUSH | no |
| S_TOY | `HAS_ELEMENT` | BALL | no |
| MY_DOGS | `IS_A_SUPERSET_OF` | WORKING | no |
| H_PET | `IS_THE_CONCEPT_FOR` | S_PET | no |
| S_PET | `HAS_ELEMENT` | ROVER, LASSIE and FIDO | no |

The pet concept and WORKING's second parent are there so that the guards an operation runs first let the firmware checks speak: `node-has-a-concept` would refuse OP8's calls for a node left in no concept, and `set-has-a-parent` would refuse OP4's for a set left under no parent.

One more entry is in `keptRelationships` and absent from the graph: S_DOG `HAS_ELEMENT` FIDO.

The list: `seedFirmware(state, { list: { version: '1.0.0', at: '2026-12-01T00:00:00.000Z', nodes: [the eight "yes" addresses], relationships: [the five graph.relationships rows], kept: [the two kept rows] } })`. `list.kept` is new: raw entries, in `graph.relationships`' form, written to `installedFirmware.keptRelationships`.

**FW-NOLIST.** FW's nodes and relationships with `list: false`.

**EMPTY.** No nodes.

**TODAY** and **SEEDED-OVER-TODAY.** `seedFirmwareFixtures.todayState()` and `seededOverTodayState()`, as story 96's plan describes them.

## Coverage

| AC | Tests |
|---|---|
| AC1 | IM1 to IM8, FK1 |
| AC2 | FH1 to FH7, FL4, FL7 |
| AC3 | OP1 to OP11, SL2 |
| AC4 | OP1 to OP10 (the codes), GT4, FH7 |
| AC5 | IM2, IM4, FH5, GT2 |
| AC6 | GT1 to GT7 |
| AC7 | IR1 to IR8 |
| AC8 | MG1 to MG11 |
| AC9 | SF1 to SF3, SL1 |
| AC10 | FL1, FL4, FL7 |
| AC11 | story 96's RD1 to RD10 and RG3 to RG5, unchanged and passing |
| ruling 3 | BT1 to BT4 |
| ruling 4 | WT1 |

## The reader: `test/operations/installed-firmware-made.test.js`

Each case loads the reader in a child over a state through the Cypher fake, as `installed-firmware.test.js` does, with `ensure(read, { now: 0 })`, and logs the statements `read` was given.

- **IM1 (listed).** Over FW:
  - `firmwareState()` is `'listed'`; the log holds three statements, F1, F2 and F3, and no F4;
  - `isFirmwareConcept(H_DOG)` true; `isFirmwareConcept('39998:<TA>:word')` true; `isFirmwareConcept(H_TOY)` false; `isFirmwareConcept(ROVER)` false; `isFirmwareConcept(null)` false;
  - `isFirmwareNode(ROVER)` true; `isFirmwareNode(GUARD)` true; `isFirmwareNode(REX)` false; `isFirmwareNode(H_TOY)` false;
  - `madeRelationship('IS_A_SUPERSET_OF', S_DOG, WORKING)` true; `('IS_A_SUPERSET_OF', WORKING, GUARD)` true (kept); `('IS_A_SUPERSET_OF', S_DOG, GUARD)` false; `('IS_A_SUPERSET_OF', S_DOG, MY_DOGS)` false; `('HAS_ELEMENT', S_DOG, WORKING)` false;
  - `madeInto('HAS_ELEMENT', FIDO)` deep-equals `[S_DOG]`; `madeInto('IS_THE_CONCEPT_FOR', S_DOG)` deep-equals `[H_DOG]`; `madeInto('HAS_ELEMENT', REX)` deep-equals `[]`;
  - `listAddress()` is LIST; `unlisted()` is null; no entry of `problems()` has the code `firmware-unlisted`.
- **IM2 (unlisted).** Over FW-NOLIST:
  - `firmwareState()` is `'unlisted'`; the log holds four statements, the fourth F4 with its seventeen `uuids`;
  - `isFirmwareConcept(H_TOY)` true; `isFirmwareConcept('39998:<PEER>:toy')` false; `isFirmwareConcept('39998:<TA>:')` false;
  - `isFirmwareNode(REX)` true; `isFirmwareNode('30023:<TA>:x')` true; `isFirmwareNode('39999:<PEER>:x')` false; `isFirmwareNode('')` false;
  - `madeRelationship('IS_A_SUPERSET_OF', S_DOG, MY_DOGS)` true; `madeRelationship('IS_A_SUPERSET_OF', S_DOG, '39999:<PEER>:x')` false;
  - `madeInto('HAS_ELEMENT', ROVER)` deep-equals `[]`;
  - `unlisted()` deep-equals `{ code: 'firmware-unlisted', message: U_MSG }`, and `problems()` holds exactly one entry equal to it.
- **IM3 (none).** Over EMPTY: `firmwareState()` is `'none'`; four statements; `isFirmwareConcept('39998:<TA>:word')` true; `isFirmwareConcept(H_DOG)` false; `isFirmwareNode(ROVER)` false; `madeRelationship('HAS_ELEMENT', S_DOG, ROVER)` false; `unlisted()` null.
- **IM4 (unread).** In a fresh child with no `ensure` call: `firmwareState()` is `'unread'`; `isFirmwareNode(REX)` true; `isFirmwareConcept(H_TOY)` true; `unlisted()` deep-equals `{ code: 'firmware-unlisted', message: R_MSG }`; `problems()` deep-equals `[]`.
- **IM5 (no assistant key).** Over FW with no key: `ensure` runs no statement; `firmwareState()` is `'none'`; `isFirmwareNode(ROVER)`, `isFirmwareConcept(H_DOG)` and `madeRelationship('HAS_ELEMENT', S_DOG, ROVER)` are false; `listAddress()` is null; `unlisted()` is null.
- **IM6 (a list that names no header).** Over FW-NOLIST plus `listAlone({ nodes: [ROVER] })`'s node: `basis()` is `'kernel'`, F4 runs, and `firmwareState()` is `'unlisted'`. Over `listAlone({ nodes: [ROVER] })` alone: `'none'`.
- **IM7 (what stays).** Over FW: `basis()` is `'list'`; `concepts()` holds 18 entries, the seventeen kernel slugs and `dog`; `installed().relationships` holds no entry to GUARD from WORKING and none to FIDO; `installed().version` is `'1.0.0'`.
- **IM8 (a first load that fails).** With a read that throws: `ensure` rejects; `firmwareState()` is `'unread'`; `problems()` holds one entry, code `load-failed`.
- **Review round 1, finding 8.** IM1 also runs over FW-NOLIST with a list naming H_DOG, S_DOG, WORKING and ROVER, and two relationships: S_DOG to ROVER listed as `CLASS_THREAD_TERMINATION`, and S_DOG to WORKING as `IS_A_SUPERSET_OF`. The state is `'listed'`. `isFirmwareConcept` and `isFirmwareNode` of `39998:<TA>:word`, a kernel header the list doesn't name, are false, and `isFirmwareConcept(H_DOG)` is true. `madeRelationship` of S_DOG to ROVER is true asked as `HAS_ELEMENT` and as `CLASS_THREAD_TERMINATION`, and `madeInto` of ROVER answers `[S_DOG]` both ways. Turned round, ROVER to S_DOG and WORKING to S_DOG, both are false. IM2 adds `isFirmwareConcept(S_DOG)` and `isFirmwareConcept(REX)`, both false. IM3 adds `isFirmwareNode('39998:<TA>:word')` true, and `isFirmwareNode('39999:<TA>:word-superset')` and `isFirmwareConcept('39999:<TA>:word')` false. IM4 adds `isFirmwareConcept(REX)` false.
- **Review round 2, R2-2: `madeReference`.** IM1's small list also has H_DOG to S_DOG by `IS_THE_CONCEPT_FOR`, and H_DOG to `39998:<PEER>:cat` and to `39999:<PEER>:mouse` by `REFERENCES`. `madeReference(S_DOG, '39999:<PEER>:cat-superset')` is true. It is false to `mouse-superset`, since that reference isn't a header. It is false from WORKING or from H_DOG, and false to `39999:<PEER>:cat` or `39998:<PEER>:cat-superset`. In IM2 (unlisted) and IM4 (unread), it is true only from the assistant's node to another author's address of kind 39999 ending `-superset`. In IM3 (none) it is false.
- **FK1 (the fakes).** `graphFake.js` and `cypherEngine.js` answer F4 with the same rows over FW (one row, `uuid` a kernel address), FW-NOLIST (one row) and EMPTY (none).

## The helpers: `test/operations/graph/firmware-from-list.test.js`

FH cases run in a child that loads the reader over the state, then requires the four graph files and calls each helper. `read` is a function that counts its calls.

- **FH1 (`_concepts.js`, listed).** Over FW:
  - `K.isFirmware(H_DOG)` true; `K.isFirmware(H_TOY)` false;
  - `K.firmwareNodeAddresses()`: `addresses.has(ROVER)` true, `addresses.has(REX)` false, `letterFiles.size` 0, `problems` deep-equals `[]`;
  - `K.isFirmwareNode(LASSIE)` true; `K.isFirmwareOwn({ address: ROVER })` true; `K.isFirmwareOwn({ address: REX })` false;
  - `K.isFirmwareSetLink({ author: TA, relationshipLetter: true, installed: '{"digest":"x","parts":{}}', cameFrom: '{"kind":"file","address":"concepts/dog/sets/working-dogs.json"}' })` false;
  - `typeof K.firmwareHeadersIn` is `'undefined'`.
- **FH2 (`_elements.js`, listed).** `X.firmwareElementOf(ROVER)` is LIST; `X.firmwareElementOf(WORKING)` is LIST; `X.firmwareElementOf(REX)` is null; `X.firmwareElementOf(undefined)` is null; `typeof X.firmwareElements` is `'undefined'`.
- **FH3 (`_sets.js`, listed).**
  - `S.firmwareSetOf(WORKING)` is LIST; `S.firmwareSetOf(SOFT)` is null;
  - `await S.isFirmwareLink(read, { uuid: S_DOG }, { uuid: WORKING })` deep-equals `{ part: 'list', what: 'the installed-firmware list (<LIST>), which names this link among those firmware 1.0.0 made' }`;
  - the same for `(WORKING, GUARD)`; null for `(S_DOG, GUARD)` and `(S_DOG, MY_DOGS)`;
  - `read` was called 0 times; `typeof S.firmwareLinks` is `'undefined'`.
- **FH4 (`_memberships.js`, listed).** With `way(n)` standing for `{ from: keys[n], uuid: at[n], labels: <that node's labels> }`:
  - `{ facts: { uuid: ROVER }, ways: [way('S_DOG')], left: [] }` answers `{ what: 'the installed-firmware list (<LIST>), which names the membership of <ROVER> in <S_DOG>' }`;
  - `{ facts: { uuid: REX }, ways: [way('S_DOG')], left: [] }` answers null;
  - `{ facts: { uuid: FIDO }, ways: [way('MY_DOGS')], left: [{ concept: keys.H_DOG, uuid: H_DOG }] }` answers `{ what: 'the installed-firmware list (<LIST>), which makes <FIDO> an element of <H_DOG>' }`;
  - the same with `left: [{ concept: keys.H_TOY, uuid: H_TOY }]` answers null;
  - `{ facts: {}, ways: [way('S_DOG')], left: [] }` answers null;
  - `typeof M.firmwareMemberships` is `'undefined'`.
- **FH5 (unlisted).** Over FW-NOLIST:
  - `K.isFirmware(H_TOY)` true; `K.isFirmwareNode(REX)` true;
  - `K.firmwareNodeAddresses()`: `addresses.size` 0, `letterFiles.size` 0, `problems` deep-equals `[U_MSG]`;
  - `X.firmwareElementOf(REX)` is LIST; `S.firmwareSetOf(SOFT)` is LIST;
  - `S.isFirmwareLink(read, { uuid: S_DOG }, { uuid: MY_DOGS })` deep-equals `{ part: 'unlisted', what: U_MSG }`;
  - `M.firmwareMembership(read, { facts: { uuid: REX }, ways: [way('S_DOG')], left: [] })` deep-equals `{ what: U_MSG }`.
- **FH6 (none).** Over EMPTY: `K.isFirmware(H_DOG)` false; `K.firmwareNodeAddresses()` has two empty sets and `problems` `[]`; `X.firmwareElementOf(ROVER)` null; `S.isFirmwareLink(read, { uuid: S_DOG }, { uuid: WORKING })` null; `await S.firmwarePrunes(read, { parent: 'k1', set: 'k2' })` deep-equals `[]` with `read` called 0 times.
- **FH7 (the source).** With comments stripped (`S.stripComments`):
  - none of `_concepts.js`, `_elements.js`, `_memberships.js`, `_sets.js` matches `/firmware\/target/`;
  - `S.functionsHolding(text, /normalize\/firmware/)` is `['conceptNodes']` for `_concepts.js` and `[]` for the other three;
  - none of the four matches `/manifestUuid|firmwareLinks|firmwareMemberships|firmwareElements\b/`;
  - `firmware-unlisted`'s words, as GT1's writes and command answer them, and the `when` of `firmware-unlisted` and the six firmware codes, as the list route answers them, use no word `protected`; the list lists each code. (Until story 100 it was checked over the lines this story adds under `src/`, against the merge base; story 100 adds the word under `src/` by design, so that diff check went.)

## The operations over a list: OP cases

One harness run over FW, no folder, `spec.firmwareList` left out (the state has its list). Calls are the owner's, over HTTP. "Names the list" means the error holds `the installed-firmware list (<LIST>)` and doesn't match `/\.json|concepts\//`. "Unchanged" means the node's name, tags and relationships equal the seed's and no change entry was recorded.

- **OP1.** `graph update-node` of ROVER, with a new name: 409 `firmware-node`; names the list; unchanged. Of REX, with the name `Rexy`: 200, and REX's name is `Rexy`.
- **OP2.** `graph delete-node` of ROVER: 409 `firmware-node`; names the list; ROVER is still there. Of REX: 200, and REX is gone.
- **OP3.** `graph delete-set` of GUARD: 409 `firmware-node`; names the list; GUARD is still there.
- **OP4.** `graph unlink-set`, set WORKING, parent S_DOG: 409 `firmware-link`; the error holds `the installed-firmware list (<LIST>), which names this link among those firmware 1.0.0 made`; the link is still there.
- **OP5.** `graph unlink-set`, set GUARD, parent WORKING (the kept one): 409 `firmware-link`, the same words. Set GUARD, parent S_DOG (the owner's): 200 `unlinked`, and GUARD is still under WORKING.
- **OP6.** `graph link-set`, parent S_DOG, set HERDING: 409 `firmware-prunes`; no link S_DOG to HERDING after. Parent S_TOY, set PLUSH: 200 `linked`.
- **OP7.** `graph move-element` of ROVER from S_DOG to WORKING: 409 `firmware-membership`; the error holds `which names the membership of <ROVER> in <S_DOG>`; unchanged. Of REX from S_DOG to MY_DOGS: 200.
- **OP8.** `graph remove-from-concept`, concept dog:
  - node ROVER: 409 `firmware-membership`, the words of OP7;
  - node FIDO: 409 `firmware-membership`; the error holds `which makes <FIDO> an element of <H_DOG>`; MY_DOGS still holds FIDO;
  - node LASSIE: 409 `firmware-membership`; the error holds `which names the membership of <LASSIE> in <HERDING>`.
- **OP9.** `graph add-to-concept`, concept toy, each call with `tolerate: true` (toy's schema requires a description the call doesn't give):
  - node ROVER: 200; toy's section is in ROVER's `tapestryOwnSections`; ROVER's `json` tag equals the seed's;
  - node LASSIE: 200; the section is in `tapestryOwnSections` (beside). A set can't stand in here: add-to-concept refuses any set `made-elsewhere` before it reads what firmware made;
  - concept dog, node BALL: 200; dog's section is in BALL's `json` tag.
- **OP10.** `graph update-concept` of dog: 409 `firmware-concept`; unchanged. Of toy, with a new description: 200. `graph delete-concept` of dog: 409 `firmware-concept`.
- **OP11.** `graph describe-concept` of dog answers `firmware: true`; of toy, `firmware: false`. Its answer has no `writable` field, so the build checks `firmware` alone. `graph describe-node` of ROVER answers its firmware mark true; of REX, false.

## The window: GT cases

Runs over FW-NOLIST, no folder, `spec.firmwareList: false`. `G_ERR` is `U_MSG + ' Nothing changed.'`.

- **GT1.** Each of these answers 409 with `code: 'firmware-unlisted'` and `error` exactly `G_ERR`: `graph update-node` (REX), `graph delete-node` (REX), `graph create-concept` (a new name), `graph link-set` (S_TOY, PLUSH), `graph unlink-set` (S_DOG, GUARD), `graph add-to-concept` (BALL, dog), `graph batch` (one `update-node`), `rules repair`. After the run the state equals the seed, no change entry exists, and the fake's log holds no transaction begin. The command (`tapestry graph update-node …`) answers the same refusal.
- **GT2.** Reads answer 200: `graph describe-concept` of toy with `firmware: true`; `graph list-elements` of toy with BALL; `rules check`.
- **GT3.** Over EMPTY, `graph create-concept` answers the refusal it answers today (`not-installed`), never `firmware-unlisted`. Over FW, OP1's REX call answers 200.
- **GT4.** From the list route: every operation whose kind is `write` and whose group is `graph` or `rules` lists `{ code: 'firmware-unlisted', status: 409 }` among its refusals, and no other operation does. `BUILT_IN_REFUSALS` holds it once.
- **GT5.** With `failures.failReads` failing F1 alone (the load fails, the state is `unread`): `graph update-node` of REX doesn't answer `firmware-unlisted`. It answers 409 `firmware-node`, and REX is unchanged.
- **GT6.** `import nostr` with no source answers its own 400 `no-source`. `lifecycle status` answers 200.
- **GT7.** `src/operations/write.js` doesn't hold the text `firmware-unlisted`. (It also checked that `git diff` against the merge base listed no change to write.js, until story 100 changed the write path, whose own tests hold it.)

## Over today's install with a list: FG cases, in `firmware-guards-over-today.test.js`

Review round 1, findings 1, 2 and 7. The owner calls over HTTP through the harness, with no firmware folder.

- **FG1.** Over SEEDED-OVER-TODAY with a concept `gadget` of the owner's, each of the 88 elements of firmware 1.0.0 is also an element of gadget's superset, wired in the state. `remove-from-concept` from its firmware concept refuses all 88: 76 `firmware-membership`, each naming the list, and 12 `made-elsewhere`, as the base does. No membership goes.
- **FG2, review round 2 (R2-2).** Each refusal holds `…, which names the community reference firmware 1.0.0 made this link for`. Unread, the owner's link from gadget's superset to another author's set that isn't a superset goes.
- **FG2.** As today's install wires them, a curator's superset at `39999:<curator>:<d>-superset` for each community reference, linked from the referring concept's superset; and gadget's superset linked to the first. `unlink-set` refuses each of the five or more firmware links `firmware-link`, naming the list, and they stay; gadget's own link goes. Unread, one is refused `firmware-link` in the may-be words with R_MSG.
- **FG3.** Over FW, unread: `remove-from-concept` of ROVER from dog answers `firmware-membership`, and `unlink-set` of WORKING from S_DOG answers `firmware-link`. Each error says the node may be firmware's own, holds R_MSG, ends `Nothing changed.` and names no list. `link-set` of HERDING under S_DOG answers `firmware-prunes`. Nothing changes.

## The harness default: HD cases

- **HD1.** A spec with no `firmwareList` over `graphOpsSuite.seedGraph()`'s state (a kernel header, no list): after the harness starts, the state holds an installed-firmware graph at LIST naming the relationship-type header and superset, and a graph write answers as it did before this story.
- **HD2.** `firmwareList: false` over the same state: no node at LIST, and a graph write answers `firmware-unlisted`.
- **HD3.** `firmwareList: { version: '9.9.9', nodes: [X] }`: the reader answers `installed().version` `'9.9.9'` and `isFirmwareNode(X)` true. Over a state with no kernel header and no `firmwareList`, nothing is added.
- **HD4.** Over FW-NOLIST, kept: the default list names each of the fourteen relationship-type elements under the assistant. Not kept, after a read: no node at LIST, and the state equals the seed.
- **HD5.** `firmwareList: false` with `keepFirmwareList: true`: no node at LIST after the run, and describe-node takes a node under the assistant for firmware's.
- **HD6.** Over TODAY, carried, a seed-firmware run rewrites the default list: after the run the state still holds seed-firmware's list for 1.0.0.
- **HD7.** `test/helpers/externalCliServer.js`, started over `seedGraph()`'s state, adds a list; with `firmwareList: false` it adds none.

## The install route: `test/operations/firmware-install-leaves-a-list.test.js`

Runs `src/api/firmware/installRoute.js` in a child, as `test/helpers/firmwareInstallRouteChild.js` does, with two stand-ins put in `require.cache` before the route loads: `src/firmware/install.js`, whose `handleFirmwareInstall(req, res)` answers what the case says, and `src/operations/index.js`, whose `findOperation` answers a marker for `('lifecycle', 'seed-firmware')` and whose `callOperation` records its arguments and answers what the case says. The request is the owner's, body `{}` unless said. `INSTALL_OK` is `res.json({ success: true, created: 3 })`.

- **IR1.** Install `INSTALL_OK`; seed-firmware answers `{ status: 200, body: { success: true, data: { version: '1.0.0', counts: { added: 0, unchanged: 459 }, change: { key: 'c1' }, note: 'n' } }, after: [] }`. The route answers 200 with exactly `{ success: true, created: 3, list: { state: 'written', version: '1.0.0', counts: { added: 0, unchanged: 459 }, change: { key: 'c1' }, note: 'n' } }`. `callOperation` was called once, with the marker, inputs `{}`, a context whose `via` is `'http'` and whose `caller.role` is `'owner'`, and `{ source: 'body' }`. The real response's `json` was called once.
- **IR2.** The same with `change: null`: `list.state` is `'unchanged'`.
- **IR3.** Body `{ dryRun: true }`: 200, `list` is `{ state: 'not-run', why }` with `why` matching `/dry run/`; `callOperation` wasn't called. Body `{ pass2: false }` and body `{ pass1: false }`: the same, `why` matching `/pass/`.
- **IR4.** Install answers `res.status(500).json({ success: false, error: 'boom' })`: the route answers 500 with exactly that body; `callOperation` wasn't called.
- **IR5.** Install `INSTALL_OK`; seed-firmware answers `{ status: 409, body: { success: false, code: 'busy', error: 'E1' }, after: [] }`. The route answers 500; the body's `success` is false, `code` is `'list-not-written'`, `install` deep-equals `{ success: true, created: 3 }`, and `error` holds `E1` and `lifecycle migrate --migration installed-firmware-list`.
- **IR6.** With `TAPESTRY_LOCAL_TRUST=off`: 409 `local-trust-off`, as `firmware-install-refuses-without-local-trust.test.js` has it; neither stand-in was called.
- **IR7.** Seed-firmware's answer carries `after: [fn]`: `fn` ran exactly once, after the response's `json`.
- **IR8.** Requiring `installRoute.js` alone leaves `src/operations/index.js` out of `require.cache` (run without that stand-in).
- **IR7, review round 1.** The stand-in response records `finish` when it emits it, and `fn` runs after it.
- **IR9.** The route reads `dryRun`, `pass1` and `pass2` as `handleFirmwareInstall` does. Bodies `{ dryRun: 1 }`, `{ dryRun: 'true' }`, `{ dryRun: 'false' }` and `{ dryRun: {} }` answer `not-run` matching `/dry run/`. Bodies `{ pass2: 0 }`, `{ pass1: null }`, `{ pass2: '' }` and `{ pass1: false, pass2: false }` answer `not-run` matching `/pass/`. In each case `callOperation` isn't called. Bodies `{ dryRun: 0 }`, `{ dryRun: null }`, `{ dryRun: '' }`, `{ pass1: 1, pass2: 'yes' }` and `{ pass1: undefined }` write the list.
- **IR10.** `callOperation` throws `MARKED-SEED-THROW`: the route throws nothing and answers 500 `list-not-written`, its error a fixed sentence that names `lifecycle seed-firmware` and not the words (ADR security-auth-exposure/0008), and `install` the install's answer; `json` is called once.
- **IR11.** The real route, the real operations module and the real seed-firmware, over TODAY through the harness, carried, with no list. A preload stands in for `src/firmware/install.js` alone and mounts the route. The install answers 200 with `list.state` `'written'` for 1.0.0, and the graph holds LIST after. A second install answers `list.state` `'unchanged'`.

## The migration: MG cases

In `migrate.test.js` (the operation, over the harness and `lifecycleFakes.js`) and `migrate-job.test.js` (the job). "Carried" means `TAPESTRY_FIRMWARE_DIR` is `F.copyFirmware()`; otherwise no folder.

- **MG1.** `migrations.names()` deep-equals `['tapestry-keys', 'event-less-nodes', 'installed-firmware-list']`; the third entry's `requires` deep-equals `['tapestry-keys']`.
- **MG2.** `plan` over FW deep-equals `{ applied: true, needsBackup: false, changes: { list: false }, details: { state: 'listed', version: '1.0.0' } }`.
- **MG3.** `plan` over EMPTY deep-equals `{ applied: true, needsBackup: false, changes: { list: false }, details: { state: 'none' } }`.
- **MG4.** `plan` over FW-NOLIST, carried, deep-equals `{ applied: false, needsBackup: true, changes: { list: true }, details: { state: 'unlisted', carried: '1.0.0' } }`. With no folder: `needsBackup` false and `details.carried` null.
- **MG5.** `lifecycle migrate --migration installed-firmware-list` over FW answers 200 `{ migration: 'installed-firmware-list', state: 'already-applied', runId: null, backup: null, report: null, note: 'installed-firmware-list is already applied: nothing was changed, and no backup was taken.' }`. No job started, no backup taken, the state equals the seed. Over EMPTY: the same.
- **MG6.** Over a graph where `tapestry-keys` isn't applied: 409 `run-tapestry-keys-first`, the error naming `tapestry-keys`.
- **MG7 (the job, real seed-firmware).** Over TODAY, carried, with the request's `by` the owner's pubkey and `byRole` `'owner'`:
  - the fake records one backup, taken before any graph write;
  - the record's outcome is `done`; `report.version` is `'1.0.0'`; `report.list` is LIST; `report.counts` has the seven outcomes as integers with `added` 0; `report.relationships` has four integers; `report.change` isn't null;
  - loading the reader over the state after it: `firmwareState()` is `'listed'`, `installed().version` is `'1.0.0'`, `concepts()` holds 41;
  - the change entry seed-firmware recorded carries the role `owner`;
  - the lifecycle lock is released;
  - a second run answers `already-applied`.
- **MG8.** The job over FW-NOLIST with no folder: the record's outcome is a failure whose error matches `/carries no firmware files/` and `/nothing was changed/i`; no backup was taken; the state equals the seed; the lock is released.
- **MG9.** The job over TODAY, carried, with a node of the owner's at LIST that lacks seed-firmware's mark: a backup is taken; the record fails with seed-firmware's `address-held` words; no list is written; the lock is released.
- **MG10.** `runMigrateJob` calls `apply` with a fourth argument deep-equal to `{ runId, by, byRole }` of its request. The existing cases of both older migrations pass unchanged.
- **MG7, review round 1.** The answer's `note` is `Wrote the installed-firmware list (<LIST>) for firmware 1.0.0, through seed-firmware: ` followed by `report.note`.
- **MG11 (`migrate-job.test.js`).** In a child, the reader loads over FW-NOLIST (`'unlisted'`); a moment later the plan runs over FW and answers applied, `details.state` `'listed'`.
- **MG12.** `apply` given the full plan over FW (`'listed'`) throws nothing and calls no operation. Its report is `{ version: '1.0.0', list: LIST, change: null, ... }`, and `describe` gives `The installed-firmware list (<LIST>) for firmware 1.0.0 was already there; nothing was changed.`
- **MG13.** With `callOperation` stood in for, answering one function in `after`: that function runs once, before `apply` answers.
- **MG14 (review round 2, R2-1).** Over MG9's graph, three runs in one backups folder. The first fails after its backup. Then the graph gains a node, and the second run also fails after a backup of its own. Before taking it, the second run deletes the first one's, so the store still holds one backup. Then the owner's node at LIST goes, and the third run is done: it takes a fresh backup and deletes the second's. Its answer and its run record name only that fresh backup. Both failed runs' records say their backup was deleted, and by which run.
- **MG15.** `failedAttemptBackups('installed-firmware-list')` over run records and backups written by hand. It answers `{ keep, remove }`: the backup kept for an attempt that may have written, and those the next attempt deletes. The chain is the attempts finished since the last done one.
  - the last attempt failed with `wroteNothing`, its backup whole: it is removed;
  - the last attempt failed without `wroteNothing`: its backup is kept;
  - an earlier attempt failed and the last was done: nothing;
  - the failed attempt belongs to another migration, its backup is gone, or its note isn't this migration's: nothing;
  - a run still going, with no outcome, comes after a failed one: the failed one's is removed;
  - the failed run's record says its backup was deleted, and a backup of that id is back: nothing;
  - three failures, the first and third without `wroteNothing`, the second with it: the first is kept, the second and third removed;
  - the first failure wrote nothing and its backup went, the second may have written: the second's is kept;
  - an `interrupted` attempt, then a failed one: the interrupted one's is kept, the failed one's removed;
  - the first attempt that may have written has lost its backup: the next such attempt's is kept, a later one's removed;
  - of the migrations, only installed-firmware-list has `oneFailedBackup`.
- **MG16 (the commit case).** A preload makes seed-firmware's rules check throw, which happens after its transaction has committed. Four attempts run in one backups folder, with the committed list taken out of the graph between them, so each has something to write. The first three fail after the commit. After the second, the store holds the first attempt's backup and the second's. After the third, it holds the first's and the third's. Then the fourth attempt runs without the preload and is done; the store holds the first attempt's backup and the fourth's own. No failed record says `wroteNothing`.
- **MG11 (`migrate.test.js`).** `lifecycle status` over FW-NOLIST lists three migrations; the third is `{ name: 'installed-firmware-list', applied: false, requires: ['tapestry-keys'] }` with its other keys. Over FW it is applied.

## Seed-firmware: SF and SL cases, in `seed-firmware.test.js`

- **SF1.** With the lifecycle lock held by run `r1`, op `migrate`: `callOperation(seedFirmware, {}, { via: 'job', caller: { role: 'local', pubkey: null }, heldLock: 'r1' })` over EMPTY, carried, answers 200, and the lock is still held by `r1` after. The same call without `heldLock` answers 409 `busy`.
- **SF1, review round 1.** `heldLock` naming another run than the lock's answers 409 `busy`, and the lock is still the run's.
- **SF2.** Over HTTP, a body `{ heldLock: 'r1' }` answers 400 `unknown-input`, and the held lock still refuses the call `busy` without that key.
- **SF3.** One run over EMPTY, carried, in a fresh child, with the statement log kept, a graph read just before it, so the reader's snapshot is under five seconds old when the run commits: after the transaction's commit and before the first statement of the rules check, the log holds F1 and F2. `rulesCheck` in the answer equals what `seed-firmware-rules.test.js` expects today.
- **SL1.** Over SEEDED-OVER-TODAY, with the reader loaded: every node that isn't labelled `Set`, is signed by `TA`, and has the tags `nodeFrom`, `nodeTo` and `relationshipType` answers `isFirmwareNode(address)` true. Their count equals `F.targetLetters(F.oracle()).length` and is above 0.
- **SL2.** Over SEEDED-OVER-TODAY, no folder: `K.isFirmware` is true for each of the 41 addresses of `concepts()`; `K.firmwareNodeAddresses().addresses.size` equals `installed().nodes.size`; and `graph unlink-set` answers 409 `firmware-link` for every `IS_A_SUPERSET_OF` entry of `installed().relationships` whose two ends are in the graph, with no link gone after. A set of the owner's is put above each listed set first, since the `last-parent` guard runs before the firmware check.

## The allowed list: `firmware-files-readers.test.js`

- **FL1.** `LISTED` holds 13: story 111's 16 less `src/operations/catalog/graph/_elements.js`, `_memberships.js` and `_sets.js`. The comparison passes both ways.
- **FL4.** `STAYING` is `{ 'src/operations/catalog/graph/_concepts.js': ['conceptNodes'] }`, and the check passes.
- **FL7.** No `*.js` under `src/operations/catalog/graph/` matches `/firmware\/target['"]/`.

## The migration on boot: BT cases, in `test/brains-launcher-repo.test.js`

That suite already runs `tools/firmware-on-boot.sh` for real, with a stand-in `curl` first on `PATH` that answers from files and logs each call (F1 to F10). The stand-in now logs a POST's body as well, and tells the install route from the migrate route by the URL. F1 to F10 count install calls alone, as before.

- **BT1.** Firmware already installed, marker matching (F1's case): no install call, and exactly two POSTs to `/api/tapestry/lifecycle/migrate` with `Content-Type: application/json`, the bodies `{"migration":"tapestry-keys","wait":600}` and then `{"migration":"installed-firmware-list","wait":600}`. Exit 0.
- **BT2.** A fresh instance (F2's case): the install call comes first, the two migration calls after it, once each. Exit 0, marker written.
- **BT3.** The migration answers `{"success":false,"code":"busy"}`, or nothing: exit 0, the marker as before, and stdout holds a line saying the migration failed. With `{"success":true,"data":{"state":"already-applied"}}`, stdout names `already-applied`.
- **BT4.** An install that never finishes (F9's case, three tries): no migration call; exit non-zero as before.
- **BT5.** The install answers the route's real 500 `list-not-written` body, taken from `installRoute.js` in a child, which holds the install's own `"success":true`: no marker, and the install is tried again.
- **BT7 (review round 2, R2-3).** An answer `{"error":"x","success":true,…}` is logged as a failed migration. With `FIRMWARE_ON_BOOT_MIGRATE_TRIES` unset and `busy` throughout, the list's migration is called 120 times.
- **BT6.** `tapestry-keys` answers `running`; installed-firmware-list answers `busy` twice, then `done`: the script asks again after each `busy`, and logs `done`. Busy throughout: it stops after `FIRMWARE_ON_BOOT_MIGRATE_TRIES` and logs the failure, exit 0. Another refusal isn't asked again.

## The rule file's message, WT1

- **WT1.** `src/operations/rules/word-types-hold-concept-keys.js` doesn't hold `Mend the firmware folder` or `Firmware's definition can't be read`. Against the merge base, its diff changes one line, the `return` of the branch that reads `firmware.problems`, and that line is `return { why: firmware.problems[0].replace(/\.$/, ''), wayOn: 'Repair again once the problem is mended.' };`.

## Re-aimed

These existing cases took what is firmware's from the files. Each suite now runs with no folder where the table says so and passes `spec.firmwareList` naming the nodes and relationships its cases treat as firmware's, at the addresses its seed already gives them. The assertion that a refusal names a file or a part of the definition becomes "names the list" (above). Codes and statuses are unchanged.

| Suite | Cases | Change |
|---|---|---|
| `graph/update-node.test.js` | UN25, UN9 | no folder; the list names rover's node and dog's header; UN25 names the list |
| `graph/delete-node.test.js` | DN26 | no folder; as UN25 |
| `graph/delete-set.test.js` | DS10 | no folder; the list names the firmware sets it deletes; names the list |
| `graph/unlink-set.test.js` | UL11, UL12, UL13 | no folder; the list names each link `CT.firmwareDefinition()` yields, by the addresses in the seeded graph; UL11 and UL12 require the words of OP4 for every part; UL13's pair is not in the list |
| `graph/link-set.test.js` | LS11 to LS14, LS29 | no folder; the list names the firmware concepts' headers; LS14's second half flips: under a firmware concept whose folder has no `manifest.json`, both shapes are now refused `firmware-prunes`; its first half (the owner's own concept) still links |
| `graph/move-element.test.js` | ME12, ME38 | no folder; the list names the manifest's edge and the element's membership under its concept's superset; ME38 requires the words of OP7 and OP8 |
| `graph/remove-from-concept.test.js` | RM11, RM36 | no folder; as ME38 |
| `graph/add-to-concept.test.js` | AT12, AT47 | no folder; the list names firmware's element |
| `graph/header-as-element.test.js` | HA7, HA6b, HA9, HA14 | the list names json-data-type's header and the memberships the manifest's `elements` entries make; HA9 names the list |
| `graph/firmware-set-links.test.js` | its `isFirmwareSetLink` cases | `isFirmwareSetLink` answers false for every input; the cases that marked a set link's node now mark it through a list that names its address |
| `graph/names-from-reader.test.js` | GN5, GN6 | `firmwareHeadersIn` is gone; `isFirmware` follows the reader: over a list naming `dog` it answers true for dog, and with a renamed-types graph the answers still don't move |
| `graph/describe-node.test.js`, `graph/memberships-shared.test.js`, `graph/update-node-shared.test.js`, `rules/check-brain.test.js`, `test/helpers/wholeMisfitsGraph.js` | the cases that call `firmwareNodeAddresses()` or stub it | the list names the nodes; `letterFiles` is empty |
| `lifecycle/status-firmware.test.js` | the cases that call `firmwareHeadersIn` | removed; `headersAt`'s cases stay |
| every suite that pins a graph or rules write's listed refusals | the listing case | the list gains `firmware-unlisted:409` |
| `rules/repair.test.js` | the firmware cases | the list names firmware's nodes; a case over FW-NOLIST answers `firmware-unlisted` |

## Not covered by a test

- The time the install route adds. The build reports one measured run over TODAY.
- Who runs the migration after a deploy.
