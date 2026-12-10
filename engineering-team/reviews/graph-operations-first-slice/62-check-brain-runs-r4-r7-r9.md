# Review: Story 62, `rules check-brain` runs R4, R7 and R9

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff 639c4adf2..d782fec9d` (four commits on `rules-check-brain-r4-r7-r9`, rebased onto story 61's fixes).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/rules/check-brain.test.js`: 60 passed, 0 failed.
- [x] The old rulebook's suites: `firmware-element-sync` 23, `list-rules` 8, `check-not-run` 8, `rules-agent-through-cli` 2, `check` 11, `repair` 16. All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `check-brain.test.js`, required in a fresh process, leaves `process.env` as it found it at load. `~/.tapestry` doesn't exist after the runs.
- [x] The reviewer read the diff, `_thread.js`, `r5.js` and `r6.js` for their ways on, the firmware engine's `check()` and `derive()`, the design the builder followed, and, for the ways on, `_elements.js`'s `changedElsewhere` and `madeElsewhere`, `_memberships.js`'s `theNode` and `theConcept`, `_sets.js`'s `requireEnds`, `unlink-set.js`, `set-schema.js` with `_properties.js`'s `load`, `delete-concept.js` and the skeleton route in `src/api/normalize/index.js`.
- [x] The engine's toy cases were run again through `check()`. Each gives the rule the design names: R4 on the concept that is a relationship type and on the superset that is an intension; R7 on the concept with no intension, on the intension that validates two and on the validator outside ν; nothing with τ above σ's superset; R9 on the five supersets without that link, and on the set under κ's superset (with R1); nothing once that set is in τ's superset. CB53, CB54 and CB55 restate each on the 16-node kernel and get the same rule on the same node.
- [x] 79 mutations, one at a time, each file restored by `git checkout` after its run: 25 in `_sorts.js`, 14 in `r4.js`, 17 in `r7.js`, 14 in `r9.js`, 7 in `check-brain.js`, 2 in `index.js`. 71 were killed and 8 survived, all in `_sorts.js`: 6 are in finding 4, 2 change no answer (Left 6). `git status` afterwards shows this file and nothing else.
- [x] One probe outside the suite: `changedElsewhere` called with a node's labels and no address (finding 1).
- [ ] Nothing was run against a real Neo4j by the reviewer, and no Docker. ADR 0062's Measured is the builder's. Left 1 says how far its numbers check against each other.

## Spec and ADR adherence

- [x] AC1 to AC6 and AC8 to AC12 are met by the code as tested, with the gaps finding 4 names. AC7 is met in shape; two of its texts send the owner to an operation that refuses the node, and one leaves out a route that makes the missing part (findings 1 and 2).
- [x] R4 is the engine's. The engine tests each of the six pairs of its four sorts. `r4.js` lists the instances of κ, ρ and ν and reads four booleans for each. Decision 2's argument holds: the only sort that isn't an instance of one of the three concepts is the set, and a pair has two different sorts, so each of the six pairs (κρ, κ-set, κν, ρ-set, ρν, set-ν) holds κ, ρ or ν. A node that is a set and of another sort is an instance of that other sort's concept, so it is listed. No counterexample exists. The ι and π ends the design also listed would add reads and no finding.
- [x] R7 is the engine's code. (a) is "κ's class thread reaches it and no β link ends at it". (b) flags a β source that is no instance of ν, or whose β links end at more than one node; the engine counts triples, which it keeps once each, and `r7.js` counts distinct ends. Two intensions on one concept pass (CB54), and the story, the ADR and the description each say the sentence is stricter than the code. R7 is `cannot-run` without ν.
- [x] R9 is the engine's: each ι end and each node π reaches from one, 12 sets down at most, must be an instance of τ. A π end that isn't a set holds (CB55).
- [x] `sortsOf` answers what `inst()` and `isSet()` answer. `inst(v, p)` walks ε up, π up at most 12, then ι up to the `TapestryNode` at the address. `sortsOf` collects the nodes ε then π*0..12 above the node and asks of each whether an ι link from the `TapestryNode` at the address ends at it. `isSet(v)` walks π*0..12 up to an ι end; `sortsOf` collects the nodes π*0..12 above and asks of each whether an ι link ends at it. A node within 12 links by any walk is within 12 by a path that repeats no link, so the two forms reach the same nodes. Mutations of each bound, to 11 and to 13, of each `*0..` to `*1..`, and of each direction were killed.
- [x] Shared keys and tags. `judge()` drops a key two nodes share before `sortsOf` is asked, so its rows are for keys one node holds. Tags and change entries are left out of both reads. Finding 4 and Left 7 say what isn't pinned.
- [x] The gate. `canRun` answers a string, null or `{ why, reason }`; `check-brain.js` is its only caller (`index.js:73` passes it on), and the other eleven rules answer a string or null, so their `notRun` lines are as before. `rules check` requires nothing of `brain-rules/`. `complete` asks for an empty `notRun`, so a gated R9 leaves it false, as Decision 5 and the description say (Left 3). The cursor's fingerprint holds the names asked for and a place must name a rule that runs, so a cursor made while R9 ran is refused once it is gated.
- [x] The description after the rebase. "for R5 and R6 a set or superset that graph link-set takes" matches `r5.js` (its set text, for `not-a-set`, before another author's) and `r6.js` (the same order). The catalog's row says "a way on that fits the node" and lists no order, so nothing there parts from it.
- [x] `CURSOR_VERSION` is `brain-rules-6`. CB11 pins it and refuses versions 1 to 5; both mutations of the version were killed.
- [x] Hard rules. `git diff --stat` shows `brain-rules/` (four new files and `index.js`), `catalog/rules/check-brain.js`, the catalog's row, the suite, the story's three files and the ledger row. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js`. The new files require `_thread.js`, `_sorts.js`, `../reads` and `../catalog/graph/_concepts`. CB13's fresh process runs `r4`, `r7` and `r9` with the others and loads nothing of the old rulebook or of `catalog/rules/`.
- [x] No person's name, no task id and nothing from private notes in the diff or the four commit messages.

## Findings

### Blocking

None.

### Non-blocking (fixed after `d782fec9d`)

1. The way on reads "another operation makes this node" more narrowly than the operations do, so two texts name an operation that refuses. `_sorts.js`'s `wayOf` takes the `schema`, `set` and `made` texts only for a `JSONSchema`, `Superset` or `Set` label with an address. `changedElsewhere` (`_elements.js`), which `graph add-to-concept` and `graph remove-from-concept` both ask through `theNode`, asks for an address only for `Set`. A probe gave `json-schema` by label for a `JSONSchema` node with no address, `superset` for a `Superset` node with none, and `property` for a `Property` node. It also reads the node's concepts before its labels: an element of the JSON schema concept, whose superset is below ν's, is "a concept's JSON schema" whatever its labels. Each such node is refused `made-elsewhere`. For them R4's `own` text says "graph remove-from-concept takes it out", and R7's `own` text for `not-an-intension` says "graph add-to-concept puts it in the validation tool concept". CB58 pins the wrong text: its `bare schema`, a `JSONSchema` node with no address, expects `/graph remove-from-concept takes it out/`. Fix: in `wayOf`, ask for an address only for `Set`, and add `Property`. In the two `own` texts, say the operation refuses a node that a concept another operation makes reaches (`made-elsewhere`). Change CB58's `bare schema` case and add a `Superset` with no address.
   Fixed: `wayOf` takes the `schema` text (else `made`) for any `JSONSchema`, the `set` text (else `made`) for a `Superset` or a `Set` with an address, and `made` for a `Property`, as `changedElsewhere` reads labels. R4's `made` text names a property. R4's `own` text and R7's `not-an-intension` `own` text now say the operation refuses a node that is an instance of a concept whose elements another graph operation makes (`made-elsewhere`), which covers the concepts `wayOf` can't read. CB58's `bare schema` expects the `made` text; a superset and a property with no address expect it too, and a `Set` with none expects the `own` text, for R4 and for R9. Decision 4 says how the labels are read.
2. R7's `not-validated` way on leaves out a route that makes the missing part. The text says no graph operation adds an `IS_THE_JSON_SCHEMA_FOR` link, which is true of the graph operations. `POST /api/normalize/skeleton` with `node: schema` makes a JSON schema node and its link for a header that has none linked (`src/api/normalize/index.js`, the `schemaUuid` check and the `JSON Schema` node it creates). Story 61's review fixed the same gap for a missing superset. The reviewer read the route and didn't run it. For a concept whose link was cut, the route would make a second schema node and leave the first unlinked, so the text should say which case it is for. `graph set-schema` refuses a concept with no linked schema (`no-schema`), and the text doesn't name that either. Fix: name the route and what it does in the `own` text, or say in Decision 4 why the way on doesn't send the owner there. Measured's last row ("the finding stays") is then true of the graph operations only; say so.
   Fixed: R7's `own` text for `not-validated` names `graph set-schema`'s `no-schema` and, outside the graph operations, the skeleton route with `node: "schema"`, saying it makes a second schema where a link was cut. Checked in the code (the `schemaUuid` test and `createNode` with `CORE_NODE_JSON_SCHEMA`, which is `IS_THE_JSON_SCHEMA_FOR`); not run. Decision 4 says so, and that whether the route's schema lands in the JSON schema concept wasn't checked. Measured says "the finding stays" holds for the graph operations only. The firmware's and another author's texts don't name the route.
3. The ledger row and the ADR leave R6 out. `r6.js:114` puts `T.isSet('n')` in its judging read, the same up-walk. Measured's own headless-ladder line, 73,700 hits for four nodes, is that walk. R6 pays where it finds: a node that isn't a set has no ι end above it, so the walk tries every path. The row's number, 4,118,318 hits, is R5's read. R3's wasn't measured, and on the ladder as built R3 lists none of the bottom nodes, so "costs them 2 to its depth" is unshown for R3. The row is otherwise fair: it gives one measured read, says what it was measured on, and says no brain is known to have such a ladder. Fix: name R6 in the row's title, body and pointer, in ADR Consequences and in the story's Out of scope, and say R3 is by reading, unmeasured. It is no blocker for story 61's pull request: the depth stops at 12, the two-wide read took 331 ms, and a wider ladder needs someone to build one. Three wide has 531,441 paths where two wide has 4,096, so that read would run about 130 times longer by the reviewer's sum, and the walk looks at its clock only between reads. The row lives on this branch, so story 61's pull request should say it in its own text.
   Fixed: the row's title, body and pointer name R6 and which walk each rule uses, give the 73,700-hit headless line as R6's case, and say R3's cost is by reading, unmeasured. The row's id stays as it was. ADR Context 4, Decision 1, Consequences and Measured, and the story's Out of scope, name R6 too.
4. Cases the suite lacks, each a surviving mutation or an untested pair.
   - `_sorts.js`, the sorts read without its tag and change-entry filter passes (S7). With a tag labelled `TapestryNode` on a judged node's key, the read would answer two rows and the rule would take the last. Add that tag to CB56 for one of the three rules, expecting the same finding.
   - `_sorts.js`, a concept header's text taken before another author's passes (S15). No case has another author's header of two sorts. Add one to CB58, expecting the other author's text.
   - `_sorts.js`, the set branch without its address passes (S17), and so does a header read by either label alone (S19, S25). The fix to finding 1 decides the first; add a header with `ListHeader` alone and one with `ConceptHeader` alone.
   - `_sorts.js`, `(of_p)` without `TapestryNode` passes (S10). `canRun` asks for the label already, so the answer changes only when a second node without it sits at the address. Add that node to CB59, expecting no change.
   - R4 has no finding case for a relationship type that is only also a set, or a concept that is only also a set. Dropping ρ's or κ's kind of item fails CB53, by its list of items. Add both nodes to CB53, since Decision 2's argument rests on those two pairs.
   Fixed: each is a case now. CB56 puts a tag with `TapestryNode` on the person's key; CB58 adds another author's header, a header with `ListHeader` alone and one with `ConceptHeader` alone, a `Set` and a `Superset` with no address and a property; CB59 adds an unlabelled second node at κ's address that starts a class thread holding an element of ρ, expecting no finding; CB53 adds a relationship type that is a set and a concept that is a set. S7, S10, S15, S17, S19 and S25 were run again and each fails a test now, as do three new ones (the schema and superset branches asking for an address, the property branch taken out).
5. Places where the text and the code part.
   - `_sorts.js`'s header says a key two nodes share answers two rows. With `set`, the second `WITH` groups by `key, thread`, so two nodes on one key with equal threads come back as one row with both nodes' sets above. No answer changes, since `judge()` has dropped the key. Keep `n` in that `WITH`'s grouping, or change the sentence.
   - R7's `own` text for `not-an-intension` says `graph add-to-concept` puts the node in the validation tool concept. Its text for another author's node adds "once its JSON fits that concept's schema". The same holds for the instance's own node (`invalid-fields`, unless `tolerate`).
   - R9's `own` text and R4's `header` and `own` texts name `graph remove-relationship` as what refuses the class-thread link. `graph unlink-set` is the operation that takes such a link out, and it refuses these nodes `not-a-set`. Name it too.
   Fixed: the second `WITH` keeps `n`, so the sentence holds, and Decision 1 says "a row for each". Taking `n` back out passes, as `judge()` has dropped the key (Left 6). R7's `own` text adds "once its JSON fits that concept's schema (invalid-fields otherwise)". R4's `header` and `own` texts and R9's `own` text name `graph unlink-set` and its `not-a-set` beside `graph remove-relationship`; Decision 4 says what `unlink-set` takes, from `_sets.js`'s `kindOf`.

### Left

1. Cost. The reviewer measured nothing. Measured's counts agree with each other: 100, 86 and 67 keys make the large graph's 253; the ladder adds 100 nodes to R4 and R7 and 24 sets to R9, which makes 477, with 100 `not-validated` and 24 `not-in-set-concept` making 124; three wide adds 150 and 36, which makes 589 and 186. Whether Neo4j reads `collect(DISTINCT …)` over `*0..12` each set once is the planner's choice, and CB60 pins the statement's text for the thread and not for the sets above (S22). On a wide fan, a node that is an element of many sets, the read is one visit a set and one ι test a set and concept, by reading; it wasn't measured.
2. R9's gate reads "the graph holds τ" as "a `TapestryNode` is at τ's address". A node there without the label answers `no-set-concept`, the mild answer, where the engine would run R9 and where R4 and R7 answer `cannot-run` for the same damage to κ, ρ or ν. A lookup without the label would read every node, which CB14 forbids. ADR Consequences says so and CB59 pins it. The reason text could add that a node there without the label reads the same.
3. `complete`. A brain with no set concept has R9 in `notRun` on every check, so it is never complete, though the engine calls such a graph a brain. That follows the description's "all 15 ran". R10 and R11 have gates of the same kind in the engine, so the team will meet the question again when they are built.
4. The engine's closure has no bound and these reads stop at 12 sets, as in story 61.
5. A link from a tag or a change entry counts toward "is a set" and "instance of" in `sortsOf`, as in `_thread.js` (story 61's review, Left 2).
6. Two surviving mutations change no answer: S22 (`collect(b)` for the sets above, a matter of cost) and S23 (the set branch before the schema branch: no rule gives both texts).
7. The rules weren't compared with the engine on graphs made at random. The comparison is the toy cases, the 16-node kernel, and the builder's fresh install.

### Harness friction

1. As in the reviews of stories 59 to 61, the suite's toys can't be required, so the reviewer probed through mutations and one call to `changedElsewhere` and built no graph of its own.

## Mutations

Killed (71): S1 to S6, S8, S9, S11 to S14, S16, S18, S20, S21, S24 in `_sorts.js`; A1 to A14 in `r4.js`; B1 to B17 in `r7.js`; C1 to C11 and C13 to C15 in `r9.js`; D1 to D7 in `check-brain.js`; E1, E2 in `index.js`.

Survived (8): S7, S10, S15, S17, S19, S25 (finding 4); S22, S23 (Left 6).

## Verdict

**PASS WITH FIXES**

Findings 1 and 2 before the pull request: three texts, one branch of `wayOf` and one case of CB58. Finding 3 is the ledger row and two lines of the ADR and the story. Finding 4 is tests. Finding 5 is text.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, the five findings fixed as above. Left 1 to 7 stand as the review wrote them, with one more mutation that changes no answer: the second `WITH` without `n`. The fixes haven't been read by a second reviewer, and the pull request's CI is still to come.

## Round 2 (follow-up: ADR 0062 Amendment 1, R7's `validated-many`)

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff origin/staging...921d0a4cc` (one commit on `A10.31-r7-one-intension`).

### Claims checked against the code

| Claim | Where it was checked | Holds |
|---|---|---|
| AC3 (Amendment 1): an instance of κ that β links from more than one node end at is `validated-many`, each node counted once | `r7.js`: the `sources` column, `[(s)-[β]->(n) \| elementId(s)]`, counted as a `Set`, asked only when `got.kappa`. M2 and M3 below | yes |
| The other three codes are unchanged | `r7.js`'s diff touches no other condition; CB54's earlier cases still pass with the same codes on the same nodes | yes |
| A node of two sources that is no intension also gets its own `not-an-intension` | CB54 "two nodes for one concept, one no intension"; probe P2 | yes |
| The new column is a pattern comprehension, which the test engine runs | `targets` already used the same form; the suite passes | yes |
| Item 5: `graph delete-node` takes an own plain element with every relationship, its β link too | `delete-node.js`: `D6_NODE` is `DETACH DELETE`; the record counts every relationship read | yes |
| Item 5: it refuses a `JSONSchema` by label and an element of the JSON schema concept (`made-elsewhere`), firmware's own (`firmware-node`), another author's (`not-own-node`), no concept (`not-an-element`), a class-thread link out (`holds-elements`) | `delete-node.js` steps 3 and 4; `_elements.js`'s `changedElsewhere` reads concepts, then `CHANGED_BY_LABEL` (`JSONSchema` → `json-schema`, no address asked); ν is in neither `CHANGED_ELSEWHERE` nor `MADE_ELSEWHERE`, so a plain element of ν passes | yes. The list leaves out `person-node`, `placeholder-node` and `too-many-relationships` (Left 4) |
| Item 5: `graph delete-concept` takes every β source as a JSON schema, deletes them all, lists the role in `doubled` | `_removal.js` `conceptParts`: `OPTIONAL MATCH (h)<-[r:β\|…]-(c)`, no label on `c`; `doubled` is each role with more than one | yes |
| Item 5: `sharedPart` refuses one that isn't a JSON schema by `changedElsewhere`, or has a β link to another concept | `sharedPart`'s first loop (`ROLE_SLUGS.jsonSchema` is `['json-schema']`), then its `wiring` read, which holds β, for a link to a node outside the parts | yes |
| Item 5: `delete-concept` refuses a firmware concept and a concept with a node not the instance's own | `delete-concept.js`: `refuseUnlessOwn` on each part (line 116), then `firmware-concept` (line 121) | yes |
| Item 5: `graph set-schema` refuses more than one `JSONSchema` source (`no-schema`); with one and one unlabelled node it works on the first | `_schemas.js` `schemaOf`: `OPTIONAL MATCH (h)<-[β]-(js:JSONSchema)`, `found.length > 1`; `_properties.js` `load` throws `no-schema` unless exactly one | yes |
| Item 5: `seed-firmware`'s `plan` marks a link the firmware doesn't make and the last install didn't list as `others`, and writes nothing for it, `--takeAll` or not | `_seed.js` line 445; `writes` counts only `added`, `changed`, `removed` | yes |
| Item 6: the cursor goes to `brain-rules-8`, by ADR 0058's reasoning | ADR 0058 line 63: raised so a cursor can't carry on past a rule's new findings; `check-brain.js`; CB11 refuses 1 to 7. The amendment's account of which cursors go wrong was off (finding 2) | yes, with finding 2 |
| Item 7: Measured's rows that change | ADR 0062 Measured, "The way on, followed" | partly (finding 3) |
| Items 1 and 4: the engine's R10 depends on triple order; the firmware-spec engine and kernel spec now agree | outside this repo | not checked (Left 3) |
| The catalog's row and the description no longer say two intensions pass, and name `validated-many` | `docs/GRAPH_OPERATIONS_CATALOG.md` line 163, `check-brain.js` line 70; CB15 | yes |

### Evidence

Each run in the foreground in `~/Developer/tapestry-r7-one-intension`, `node <file>`, the exit code captured. The full `npm test` was not run.

| Command | Exit | Result |
|---|---|---|
| `node test/operations/rules/check-brain.test.js` at `921d0a4cc` | 0 | 66 passed, 0 failed |
| `node test/firmware-element-sync.test.js` | 0 | 23 passed |
| `node test/operations/rules/list-rules.test.js` | 0 | 8 passed |
| `node test/operations/rules/check-not-run.test.js` | 0 | 8 passed |
| `node test/operations/rules/rules-agent-through-cli.test.js` | 0 | 2 passed |
| `node test/operations/rules/check.test.js` | 0 | 11 passed |
| `node test/operations/rules/repair.test.js` | 0 | 16 passed |
| `bash scripts/harness-lint.sh` | 0 | clean, 0 violations |
| `node test/operations/rules/check-brain.test.js` with this round's fixes | 0 | 66 passed, 0 failed |

### Mutations

Each in the worktree, restored with `git checkout` after its run. `git status` afterwards showed only this round's own edits.

| Id | Mutation | Result | Killed by |
|---|---|---|---|
| M0 | `r7.js`, `check-brain.js` and the catalog as on `origin/staging` | killed | CB11, CB15, CB54, CB58, CB66 |
| M1 | `r7.js` alone as on `origin/staging` | killed | CB54, CB58, CB66 |
| M2 | `validatedBy` counts links, not distinct sources | killed | CB54 ("from 2 nodes", and two links from one intension) |
| M3 | `validatedBy > 0` | killed | CB54, CB58, CB60 |
| M4 | `validated-many` asked of any item, not only κ's instances | **survived**, then killed by the case finding 1 adds | CB54 |
| M5 | `CURSOR_VERSION` back to `brain-rules-7` | killed | CB11 |

### Probes

A temporary test added to the suite, run once and taken out. Each answer is R7's findings and its `notJudged`.

| Probe | Answer |
|---|---|
| P1 a second source with no key and no `TapestryNode` label | `validated-many` on the concept; the source counted `no-key` |
| P2 a second source that is another author's intension | `validated-many` |
| P3 a second source that is a tag | `validated-many`; the tag isn't listed (Left 1) |
| P4 the concept's header with no key | nothing; `no-key` 1, as for `not-validated` |
| P5 the header's key shared with another node | nothing; `key-shared` 1 |
| P6 two intensions ending at a node that is no instance of κ | nothing |
| P7 another author's concept, both sources another author's | `validated-many` |

So a concept that is `validated-many` is missed only where R7 already leaves it unjudged and counts it: no key, or a shared key. The sources are read by `elementId` from every node, so whose they are, and whether they are keyed or labelled, doesn't matter. Merging the two kinds can't lose it: a concept is a κ item, and the code is asked of that item's own row.

### Findings

#### Blocking

None.

#### Non-blocking (fixed in this round)

1. **Low. No case pins that part (a) asks only of κ's instances.** M4, `if (validatedBy > 1)` without `got.kappa`, passed the suite. A β start that isn't a concept and that two nodes link to would be a finding. Fix: a CB54 case, two intensions that end at kettle's intension, expecting nothing (P6). M4 now fails CB54.
2. **Low. Item 6 says which cursors go wrong the wrong way round.** It says one "stopped before or inside R7" mixes the readings. One stopped before R7 reads R7 the new way throughout. The worst is one stopped after R7: it gives no `validated-many` at all, and its last page can say `complete`. The bump is right by ADR 0058 either way. Fix: the sentence now names the three places.
3. **Low. Item 7 leaves out a Measured row that no longer holds.** "A plain node given a β link, by Cypher" ends at a concept that already had its JSON schema, so it now also gives `validated-many` on that concept. Its way on, `graph add-to-concept`, clears `not-an-intension` and leaves `validated-many`, so its "After" is no longer nothing. Fix: item 7 says so, and that `graph delete-node` is the step after. It wasn't run.
4. **Low. The test plan.** The original AC3 row still says "a concept with two intensions: nothing", with no note, where the story and the ADR mark their superseded lines. The follow-up says the five tests failed "before the change to `r7.js`"; with `r7.js` alone reverted, CB11 and CB15 pass (M1), since they read `check-brain.js` and the catalog. Fix: the row is marked, the sentence names the three files, and the follow-up and item 8 list finding 1's case.

#### Left

1. A tag, a change entry or an unkeyed node with a β link counts as a source (P1, P3), as `validated` and `targets` already count any node. It follows the engine, which reads no labels. A tag is never listed itself.
2. **Low, for the author.** `not-an-intension`'s `own` text sends the owner to `graph add-to-concept`. When the node's link ends at a concept that already has an intension, that makes it a second intension, and `validated-many` stays (finding 3). Both findings show in one check, each with its way on, so the owner isn't stuck. The text could say that `graph delete-node` takes such a node out in one step. CB58 pins the text, so the choice is the author's.
3. Items 1 and 4 speak of the engine's R10 and of the firmware-spec engine and kernel spec outside this repo. Neither was checked. A fresh install giving no `validated-many` (item 7) wasn't measured, and nothing ran on Neo4j here. The new column has the same form as `targets`, whose read Measured has (1,960 hits for 86 keys); its cost wasn't measured.
4. `DELETE_NODE` lists five of `graph delete-node`'s refusals. It leaves out `person-node`, `placeholder-node` and `too-many-relationships`. The `own` text's `delete-concept` sentence leaves out `not-own-node` for another author's extra node, though `DELETE_NODE` in the same text names it. Each reads as a list, not all of them.
5. **Low, for the author.** Round 1 checked that the diff named no person and held nothing from private notes. Amendment items 1 and 4 and the story's follow-up name the person who ruled, and item 4 points at a spec artifact outside the repo. The commit message is clean. "The team ruled" and "the firmware spec's engine" would keep to round 1's check. Left as is, since the ruling's record is the author's call.

### Repo rules

`git diff --stat` shows `r7.js`, `check-brain.js`, the catalog's row, the suite and the story's three files. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `_seed.js`. No em dash in a new string. No new dependency.

### Verdict

**PASS WITH FIXES**

R7's new code is right, and the tests kill every mutation of it once finding 1's case is in. Each way-on claim holds against the code it cites. Findings 1 to 4 were small and are fixed in this round. Left 2 and 5 are the author's calls.

### Round 2 fixes

| Finding | Where |
|---|---|
| 1. CB54's case "two intensions for a node that is no concept" | `test/operations/rules/check-brain.test.js` |
| 2. Item 6 names inside, after and before R7 | ADR 0062 Amendment 1 |
| 3. Item 7 names the plain-node row and what follows it | ADR 0062 Amendment 1 |
| 4. The AC3 row marked; the follow-up's red-test sentence; finding 1's case in the follow-up and item 8 | the test plan; ADR 0062 Amendment 1 |

All in this review's commit. The fixes haven't been read by a second reviewer.
