# Test Plan: Story 127 — Each concept's Properties Set is a real set

**Story:** `engineering-team/stories/graph-operations-first-slice/127-properties-set-is-a-real-set.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0127-properties-set-is-a-real-set.md` (Accepted; the owner's answers: 1a, 2a, the `properties-set` refusal stands, firmware's target unchanged)
**Date:** 2026-12-12

All tests are stack-free: real catalog code over the Cypher engine (`test/helpers/cypherEngine.js`), graphFake state files and lifecycleFakes. None reads or writes a live instance.

## The oracle

`test/helpers/propertiesSetGraph.js` (new) reads Decision 1 off a state: `treeOf` (the primary property and every Property reaching it by `IS_A_PROPERTY_OF`), `stateOf` / `inLine` ((a) the `Set` label, (b) one `IS_A_SUPERSET_OF` from property's superset, (c) `HAS_ELEMENT` to each tree node; anything else it holds is an extra). It also has fixture builders: `align`, `addFirmwarePropertiesSet`, `addProperty`, `addPropertiesSet`, `inLinePropertiesSet` and `setUnder`.

## Coverage map

| Criterion / Decision | Tests | File | Level |
|---|---|---|---|
| AC1 · D1, D2 (create-concept) | CC2 (Set label; primary property an element of its Properties Set), CC46 (in line, membership and answer as before, no second links), CC47 (description) | `test/operations/graph/create-concept.test.js` | operation over engine |
| AC2 · D3 (add) | AP16 (`propertiesSet {key, labelled, linked, elementsAdded 4, extras 0}`, one `properties-set-aligned` change), AP17 (nested), AP18 (pre-story beagle brought in line), AP19 (no Properties Set: write goes on, `null`, none made), AP20 (declared nullable field) | `add-property.test.js` | operation |
| AC2 · D3 (remove) | RM9 (removed subtree gone, others unchanged, adds nothing), RM10 (beagle brought in line), RM11 (declared) | `remove-property.test.js` | operation |
| AC2 · D3 (update, set-schema) | UP12 (no write when in line, no change entry), UP13, UP14; SS11, SS12 | `update-property.test.js`, `set-schema.test.js` | operation |
| AC5 · D4 (refusals, `properties-set` 409, nothing written, declared) | CS36 (create-set parent), LS33 (link-set set / parent), UL22 (unlink-set set / parent), ME46 (move-element to / from) | `create-set`, `link-set`, `unlink-set`, `move-element` suites | operation |
| AC5 · D4 (delete-concept) | DC57 (Properties Set in line before; gone with its new links; entry keeps `IS_A_SUPERSET_OF` in and `HAS_ELEMENT` out) | `delete-concept.test.js` | operation |
| D5 (firmware's target unchanged) | ST35 (guard, passes now: Properties Sets ListItem only, two links each, digest pinned `38960ab1…`), ST36 (`conceptNodes` answers `propertiesSet {label:'Set', under:'property'}`, node labels and wiring as before, `CORE.properties.label` null) | `test/operations/lifecycle/seed-firmware-target.test.js` | unit |
| AC3 · D6 (migration) | PM0 (fixture), PM1 (fifth, requires `['tapestry-keys']`), PM2 plan, PM3 apply, PM4 firmware's, PM5 left out, PM6 second run, PM7 nothing lost (BIBLE §30), PM8 extra kept, PM9 two Properties Sets, PM10 would-loop, PM11 1a and 1b shapes read applied, PM12 no property concept / no key, PM13 deleted mid-run, PM14 450 more + lock before MERGE, PM15 statement shape, PM18 route, PM20 report words | `test/operations/lifecycle/properties-sets-are-sets.test.js` (new) | migration entry in a child; route via lifecycleFakes |
| AC3 · D6, D8 (status / migrate lists) | WM1, MG1, MG11, status P2 updated to five | `word-over-concepts`, `migrate`, `status` suites | route |
| D8 (migrate's words) | PM19 | migration suite | unit |
| AC4 · D7 (deriver) | SC15 (Properties Set keeps `propertiesSet`; a superset's own types kept in order, word first; no list or non-text list → today's), SC16 (entry passes firmware 1.0.0's word schema, real elements / parentSets / childSets); PM16 (migrated entries cached and schema-valid) | `test/operations/graph/element-schemas.test.js`, migration suite | derive step in a child |
| AC5 (rules) | PM17a (guard, passes now: R6 sees a misshapen Properties Set), PM17 (R6/R9 name no Properties Set after the migration), PM17b (whole-graph `graph list-misfits` names no Properties Set and no new node) | migration suite | operation in a child |
| D9 (words) | CC47, AP20, RM11, UP14, SS12, PM19, PM20, and the refusal words in each D4 test | as above | unit |

## Edge cases

- [x] A concept with no Properties Set (lamp after its node is removed; 11 in SEED): property writes go on, `propertiesSet: null`; the migration makes none.
- [x] Another author's Properties Set, and the owner's own key's: left out, untouched.
- [x] Two Properties Sets for one header: each in line, counted.
- [x] Would-loop (a Properties Set also a Superset; one above word's superset): left out, counted, nothing written.
- [x] An extra (a non-property element): counted, kept.
- [x] A node deleted between plan and apply.
- [x] More than one batch (464 owed).
- [x] No property concept, or no assistant key.
- [x] Graphs already in 1a or 1b shape read as applied.
- [x] A nested property (city under address); a removed subtree.

## Test infrastructure

- Node built-in runner style (`S.makeSuite`), each suite runnable alone.
- Concept Graph API: not used; no live-API suites in this plan, none skipped.
- Firmware state: none required live. Fixtures build firmware's headers, supersets and Properties Sets in the fake graph (`conceptGraph` with `wordLinks` and `withWordsList`; `propertyGraph.prepare`; `classThreadSeed`; `moveElementGraph`; `deleteConceptGraph`).
- **Refusal order assumed (ADR Decision 4 doesn't fix it):** each `properties-set` check runs with the set inputs, beside `not-a-set`, before `different-concepts` (move-element) and before `not-empty` (unlink-set). Today ME46's `to` case gets `different-concepts`, and UL22 is answered 200. In move-element, an in-line Properties Set's elements are property's, so `made-elsewhere` (a node check, made before `from`/`to` are read) would stop any move out of one. So ME46's `from` case uses a Properties Set labelled `Set` with no parent link yet, holding a beagle element as an extra.
- `test/helpers/lifecycleFakes.js`: the routing regex now also sends statements naming `IS_A_SUPERSET_OF`, `IS_THE_PROPERTIES_SET_FOR`, `IS_THE_PRIMARY_PROPERTY_FOR` or `IS_A_PROPERTY_OF` to the engine. If the migration's statements name none of these, widen it.

## How to run

On this Mac, never `npm test` (the local container is a live agent-memory instance). Run each suite alone through the safe wrapper (stubbed curl and docker, dead Neo4j):

```
safe-run.sh test/operations/lifecycle/properties-sets-are-sets.test.js
safe-run.sh test/operations/graph/create-concept.test.js   # and each suite named above
```

Elsewhere (CI), `npm test`.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-12 at `ea759365d` (working tree, uncommitted). Before → after counts per suite:

```
create-concept      46/0 → 45 passed, 3 failed   (CC2, CC46, CC47)
add-property        15/0 → 15 passed, 5 failed   (AP16–AP20)
remove-property      8/0 →  8 passed, 3 failed   (RM9–RM11)
update-property     11/0 → 11 passed, 3 failed   (UP12–UP14)
set-schema          10/0 → 10 passed, 2 failed   (SS11, SS12)
create-set          35/0 → 35 passed, 1 failed   (CS36)
link-set            32/0 → 32 passed, 1 failed   (LS33)
unlink-set          21/0 → 21 passed, 1 failed   (UL22)
move-element        44/0 → 44 passed, 1 failed   (ME46)
delete-concept      57/0 → 57 passed, 1 failed   (DC57)
element-schemas     14/0 → 14 passed, 2 failed   (SC15, SC16)
seed-firmware-target 34/0 → 35 passed, 1 failed  (ST35 passes, ST36 fails)
migrate             34/0 → 32 passed, 2 failed   (MG1, MG11)
status              10/0 →  9 passed, 1 failed   (P2)
word-over-concepts  20/0 → 19 passed, 1 failed   (WM1)
properties-sets-are-sets (new) → 2 passed (PM0, PM17a), 21 failed (PM1–PM20, PM17b)
rules check-brain 66/0, check-brain-set-links 5/0, and every other lifecycleFakes consumer: unchanged, all pass
```

Failure reasons, abbreviated:

```
FAIL CC46  the Properties Set carries the label Set; got ["ListItem","TapestryNode"]
FAIL AP16  th-price's answer has propertiesSet (ADR 0127 Decision 3); got the keys ["outcome","property","caughtUp",...]
FAIL AP20  result.schema.properties.propertiesSet, nullable, described; got undefined
FAIL UL22  ps-as-set: 409 properties-set; got 200 {"success":true,"data":{"link":...,"outcome":"unlinked"...
FAIL ME46  ps-to: 409 properties-set; got 409 different-concepts
FAIL DC57  before the delete, lamp's Properties Set is in line; got [{"labelled":false,"linked":false,"parentLinks":0,"missing":[...
FAIL CS36  409 properties-set; got 200 {"success":true,"data":{"outcome":"created",...
FAIL LS33  ps-as-set: 409 properties-set; got 200 {"success":true,"data":{"link":...
FAIL ST36  conceptNodes answers propertiesSet { label: 'Set', under: 'property' }; got undefined
FAIL SC15  the Properties Set's entry keeps its own list, ['word', 'set', 'propertiesSet']; got ["word","set"]
FAIL MG1   the migrations; got ["tapestry-keys","event-less-nodes","installed-firmware-list","word-over-concepts"]
FAIL PM2   properties-sets-are-sets is not among lifecycle/_migrations.js's entries yet (ADR 0127 Decision 6)
FAIL PM18  'run' must answer 200; got 400 {"error":"There is no migration 'properties-sets-are-sets'. ..."}
FAIL PM19  migrate's summary or description names properties-sets-are-sets; got "Run a migration: ..."
```

No run reached the live stack (no `safebin:` line in any log).

## Return after implementation

The Implementer's run left failures traced to the tests and fakes, not the code. Each was checked against the test, the implementation and ADR 0127, then corrected on the test side only:

1. **The fake graph ran no label write.** `alignPropertiesSet` labels an existing Properties Set with one statement (`_concepts.js`'s `LABEL_STATEMENT`: `MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange SET n:Set RETURN count(n) AS n`), which `test/helpers/graphFake.js` refused, so every property write on an old-shape concept answered 500 (AP9, AP18, RM6, RM10, UP9, UP13, SS5, SS6, SS9, SS11, IW7). The fake now runs that shape alone: one node found by tapestryKey, labels added, nothing else. Its log kind is `label`, not `read`, so the suites that ask whether every statement read (DC, DS) see it as a write.
2. **AP3** expected a new property to be an element of property's superset alone. Ruling 1a puts it in its concept's Properties Set too: AP3 now expects exactly those two `HAS_ELEMENT` edges.
3. **PM7** compared every property of every node. Decision 6's cache refresh derives each changed Properties Set again, which stamps `tapestryJsonUpdatedAt` (a probe showed it was the only property that differed). PM7 now leaves that property out on Properties Sets only, and names any other changed property.
4. **PM17b**'s failure message called `.slice` on `show(undefined)` when the migration succeeded, so it threw before its assertions ran. The message is now built safely.
5. **LS31 and LP23** pinned their transactions' statement counts. Decision 4's `properties-set` refusal adds one `K.isPropertiesSet` read per end: 25 → 27 and 11 → 13. LP23 also checks that the two added statements are those reads.
6. **UL22** put two graph fakes in one harness run, which the harness forbids, so its second request never ran. Each case now has its own run and folder.
7. **EL6** expected every relationship among the exported nodes to come back from import. ADR 0127 (Consequences, Export; Out of scope) says letters carry no `HAS_ELEMENT`, so a property's membership in its Properties Set doesn't travel. EL6 now allows exactly that: pet's Properties Set's `HAS_ELEMENT` to each node of its property tree. The tree is read from the exporting graph (its primary property and everything reaching it through `IS_A_PROPERTY_OF`). All of EL6's other assertions stand.

## Review round 1

Tests for review round 1's findings (`engineering-team/reviews/graph-operations-first-slice/127-properties-set-is-a-real-set.md`), as ADR 0127 Amendment 1 rules them. They were written before the Implementer's fixes. Findings 4 (the ADR's text) and 6 (an unused parameter) need no test.

| Finding · Amendment 1 item | Test | File | Now |
|---|---|---|---|
| 1 (blocking) · item 3 | PM21: two owed Properties Sets already have store entries. cat's json tag reads `lmdb:<its own key>`, and its entry holds a description found nowhere else, with `propertiesSet` in wordTypes. bird's entry holds a section only the store has. After apply both entries keep that content, and their graphContext names the new elements and property's superset. | `test/operations/lifecycle/properties-sets-are-sets.test.js` | fails |
| 2 · item 2 | AP21: bookshop is an own concept, but its Properties Set is OTHER's and in today's shape. add-property goes on (`added`), answers `propertiesSet: null` and records no `properties-set-aligned` change. The set gets no label, no link and no element. | `test/operations/graph/add-property.test.js` | fails |
| 3 · item 1 | PM22: beagle's Properties Set holds a GraphChange, a node not labelled TapestryNode, and rover. The plan's and the report's extras are both 1, and all three links are kept. | migration suite | fails |
| 3 · item 1 | AP22: the same three kinds of element in gadget's Properties Set. The write's `propertiesSet.extras` is 1. This is a guard: the write path already counts this way. | `add-property.test.js` | passes |
| 5 · item 4 | PM23: 250 more owed sets, so two batches. Each batch's first try throws `Neo.TransientError.Transaction.DeadlockDetected`. The run completes: 264 labelled and linked, 267 elements, every set in line. | migration suite | fails |
| 5 · item 4 | PM24: a batch deadlocks on three tries. It is tried 3 times, then the run fails with the deadlock's error. A non-transient error (`Neo.ClientError.Statement.SyntaxError`) is tried once. That second half is a guard. | migration suite | fails (first half) |
| 8 · item 5 | PM25: 300 more header-only concepts by OTHER. `leftOut['other-author']` is 303. No statement the plan sends answers a row naming a header that isn't the assistant's. | migration suite | fails |
| 8 · item 5 | PM26: cat's set was already labelled Set, and bird's was labelled and linked. The report has labelled 12, linked 13 and 17 elements added. describe's first sentence must say 14, not 12. | migration suite | fails |
| 7 | LS31 now also checks that the two statements story 127 added are `IS_THE_PROPERTIES_SET_FOR` reads, one starting from set and one from parent, as LP23 checks. This only makes the test stricter. | `test/operations/graph/link-set.test.js` | passes |

**What the migration suite's fake system can now do.** `direct()` gained four options:
- `store` loads entries into the in-memory store before the run.
- `fail: { code, times }` makes each MERGE write throw a Neo4j-shaped error (`code`, `retriable`, name `Neo4jError`) on its first `times` tries, before the engine runs it. A failed try therefore writes nothing. Batches are told apart by their first row's `ps`, and `out.tries` counts each batch's tries.
- `recordRows` logs each statement's answered rows.
- `mayCrash` lets a test read a failed run.

The fake system also offers `sleep()`, so a retry can back off.

**Assumptions the Implementer may need to know:**
- The batch still reaches the graph through `system.cypher(…, { write: true })`, as the suite's header says. A retry through a new system method would need the fake to offer it, and that would be a test-side correction.
- PM24 reads "up to three times" as three tries in all, as the amendment's "only then does the run fail" suggests.

**Verification, 2026-12-12, at `033724c5a` plus the working tree.** Each suite was run alone through the safe wrapper (`…/a1086/runall.sh …/a1086/r2t/final <suites>`). Results before → after:

```
properties-sets-are-sets  23/0 → 23 passed, 6 failed   (PM21–PM26)
add-property              20/0 → 21 passed, 1 failed   (AP21; AP22 passes)
link-set                  33/0 → 33 passed, 0 failed   (LS31 strengthened, passes)
loops                     27/0 → 27 passed, 0 failed   (untouched; LP23's sibling)
```

```
FAIL PM21  cat's entry keeps its description … got {"word":{…"wordTypes":["word","set"]},"set":{…no description…},"graphContext":{…
FAIL PM22  the plan counts one extra, rover; … got 3
FAIL PM23  the run completes after each batch's deadlock … got Neo4jError: ForsetiClient can't acquire ExclusiveLock: deadlock detected (Neo.TransientError.Transaction.DeadlockDetected) at write (_migrations.js:37)
FAIL PM24  the batch is tried three times before the run fails … got {"<ps>":1}
FAIL PM25  the plan reads only the assistant's headers … 303 rows named another author's header, from ["MATCH (h) WHERE h:ConceptHeader OR h:ListHeader OPTIONAL MATCH …"]
FAIL PM26  the first sentence counts the 14 … got "Made 12 concepts' Properties Sets a real set, …"
FAIL AP21  propertiesSet is null … got {"key":"…","labelled":true,"linked":true,"elementsAdded":5,"extras":0}
```

No log has a `safebin:` line.
