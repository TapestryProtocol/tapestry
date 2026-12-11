# Test Plan: Story 103, a concept's slug may repeat

**Story:** `engineering-team/stories/graph-operations-first-slice/103-a-concepts-slug-may-repeat.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0103-a-concepts-slug-may-repeat.md`
**Date:** 2026-12-10

Stack-free. One new suite found by `test/operations.test.js`: `test/operations/graph/slug-may-repeat.test.js`, which also runs alone with `node`. It runs the real catalog through the harness (`test/helpers/graphOpsSuite.js`) over `test/helpers/graphFake.js`, on `test/helpers/conceptGraph.js`'s seed. Two existing suites change: `create-concept.test.js` and `update-concept.test.js`. One helper changes: `graphFake.js`.

The cases come from the firmware's engine in one way only: it reads no slug and no key, so it has no case that a shared slug breaks. SR16 holds that with `rules check-brain`.

Not checked when this plan was written: that `graphFake.js` can stand for another write committing while a C1 lock statement waits. Its `failures.meanwhile` fires at a statement of `lockNode`'s shape alone (`graphFake.js:744-754`). The test designer adds that, as below, and says here what was added.

## The graphs

**SEED, `conceptGraph.js`'s `seedConcepts()`,** as it is. What the new tests use of it: `beagle`, own and lettered; `cat`, own, at `39998:<TA>:cat`, key `cat`, its slug changed to `feline`; `bird`, own, at `avian`, slug and key `avian`; firmware's `set`; another author's `nostr relay`; a node that isn't a concept at `39998:<TA>:held`.

**PAIR, a seed option added to `conceptGraph.js`** (`{ pair: true }`): two own concepts as today's create-concept leaves `c` and then `c++`, the first at `39998:<TA>:c` with key `c`, the second at `39998:<TA>:c~1` with key `c++` and slug `c++`. One own concept header at `39998:<TA>:elsewhere` whose names are `gadget` and `gadgets`, with slug `gadget` and key `gadget`: a concept that stands at an address its name doesn't give. One own header at `39998:<TA>:plainhead`, named `plainhead`, with a `names` tag and no JSON, so no `oSlugs`. And one own concept, `spanner`, whose `slug` tag is `set`, as an import could leave it.

**The runs.** MAIN: one harness run over SEED, in the order the tests name. PAIRS: one over PAIR. RACE: runs over copies of SEED with `failures.meanwhile`, as `concept-writes-take-header-lock.test.js` builds its races.

**The fake.** `failures.meanwhile` gains a way to fire at the first C1 lock statement of a transaction (kind `lock`), given `{ atLock: true, graph }`: the other write's graph becomes the committed graph and this transaction's just before the lock statement runs, and the log gets `{ call: 'meanwhile', at: 'lock' }`. It fires once, and throws if the transaction has already written, as today. SR0 holds it.

## Tests

Each row says what the test holds and why it fails before the build. A test marked **guard** passes before the build and names the change it stops.

| Criterion | Tests |
|---|---|
| the fake | **SR0** `failures.meanwhile` with `atLock` fires once, at the first statement of kind `lock`, commits its graph so that a rollback keeps it, logs where, and refuses a transaction that has already written. It doesn't fire for a run with no `atLock`. Fails today: there is no `atLock`. |
| AC1 | **SR1** from `GET /api/tapestry/operations`: `graph create-concept` and `graph update-concept` each list `guards: []`, and no operation of the catalog lists `concept-slug-unique` among its guards. `_concepts.js` exports no `recheck` and no `createItems`, and still exports `ownConcepts`. The source of the two declarations holds no `concept-slug-unique`. Fails today: both list the rule. **SR2** (**guard**) `findRule('concept-slug-unique')` still answers the rule, with `refuses: true` and its two refusals. Passes today. It stops a build that takes the rule out of the loader. |
| AC2 | **SR3** over MAIN: `lamp` is made, then `graph update-concept` gives it the slug `beagle`. The answer is 200 `updated`, `changed` is `['slug']`, the entry is `concept-updated` with `was: 'lamp'` and `now: 'beagle'`, and `lamp`'s and `beagle`'s headers both hold a `slug` tag `beagle`. Fails today: 409 `slug-in-use`. **SR4** a second concept, `stool`, is given the slug `lamp`, the slug lamp was made with and no longer holds: `updated`. `graph create-concept` named `lamp` still answers lamp (SR8), and named `stool` answers stool. Fails today only because SR3's change, which it follows, is refused. **SR5** in the slug change's committed transaction, no read's text names `ConceptHeader OR h:ListHeader` with `h.pubkey = $ta` (C2, the own-concepts read): a slug change reads nothing about other concepts, the firmware check included. Fails today: the guard and the recheck each run C2. |
| AC3 | **SR6** (**guard**) after SR3 and a rename of `lamp`, its key is `lamp`, its `oSlugs` are `{ singular: 'lamp', plural: 'lamps' }`, and its address and labels are as made. update-concept's declared inputs are `concept`, `name`, `plural`, `slug` and `description`, with no `key`. Passes today. It stops a build that gives update-concept a key to change. |
| AC4 | **SR7** over MAIN: `graph create-concept` named `cat` answers 200 `already-exists` with the seeded cat, `differs` empty, `change` null, and the graph has no node at `39998:<TA>:cat~1`. Fails today: 409 `key-in-use` (CC8). **SR8** after SR3, `graph create-concept` named `lamp` answers `already-exists` with lamp, though its slug is `beagle`. Fails today: `key-in-use`. **SR9** (**guard**) `tea-room` after `Tea Room` answers `already-exists` with it, and `differs` names the name: given `tea-room`, holds `tea room`. Passes today (CC18). It stops a build that asks for an equal key. **SR10** (**guard**) `c++` after `c`, both made in the run: `created` at `39998:<TA>:c~1`, with slug `c++` and key `c++`, its core nodes at `c~1-<suffix>`. Passes today. It stops a build that finds the repeat by the address alone. **SR28** `c++` again answers `already-exists` with the concept at `c~1`, `differs` empty, and nothing is at `c~2`; `c` again answers the one at `c`. Then update-concept gives the concept at `c~1` the slug `cpp`, and `c++` still answers it. Fails today on that last call: no own concept holds the slug `c++` and its key is held, so it is refused `key-in-use`. **SR29** (**guard**) over PAIRS: `plainhead`, whose header has no `oSlugs`, answers `already-exists` with it, by `toSlugName` of its name. Passes today by the slug's own fallback. It stops a build that takes a missing `oSlugs` for no match and refuses `key-in-use`. |
| AC5 | **SR11** `held` is made at `held~1`, as CC9 holds; `held` again answers `already-exists` with that concept, and nothing is at `held~2`. Passes today by the slug; with SR28 it stops a build that looks at the plain address alone. **SR12** (**guard**) over PAIRS: `c` answers the concept at `c`, and `c++` the concept at `c~1`, each `already-exists` with `differs` empty; `c#`, made with neither's slug, is `created` at `c~2`. Passes today. It stops a build that answers the first concept of the d-tag for any name. |
| AC6 | **SR13** `web3` is made, then `web 3`: 409 `key-in-use`. The body has no `rule` field. `error` is, word for word, `The key web3, which elements' JSON is filed under, belongs to web3 (39998:<TA>:web3), whose slug is web3: two of this instance's concepts can't share a key, and a concept's key never changes. Give the new concept another name.` It holds no "BIBLE" and no "rule 10". Nothing is at `39998:<TA>:web-3`, and no change entry was recorded. Fails today on `rule`, which is `concept-slug-unique`, and on the citation. **SR14** over PAIRS: `gadget` is refused `key-in-use`, naming the header at `39998:<TA>:elsewhere`. Fails today: `already-exists`. **SR30** the holder at an address the name gives: `x-y` is made, then `x -y`, which gives the same d-tag and key and the slug `x--y`. It is no repeat, and is refused `key-in-use` naming the concept at `39998:<TA>:x-y`, with no `rule`; nothing is at `x-y~1`. Fails today on `rule` alone. It also stops a build that runs the key check only against concepts off the name's addresses, which would make a key twin at `x-y~1`. **SR15** (**guard**) another author's key doesn't count: with the other author's `nostr relay` in SEED, `nostr relay` is made as the instance's own, as CC7 holds. |
| AC7 | **SR17** in every committed transaction of MAIN that makes a concept, and in SR7's and SR13's, no read of the own concepts (C2) comes before the lock statement, and C2 is read once. Fails today: the guard reads C2 before the lock, and C2 is read three times. **SR18** RACE, one name: over a copy of SEED, `kettle` is made; then over SEED, `kettle` is asked with `failures.meanwhile` holding the copy's graph at the lock. The answer is `already-exists` with the copy's concept, one header is at `39998:<TA>:kettle`, and this call recorded no change. Fails today: `atLock` doesn't exist; once it does, a build that reads the own concepts before the lock makes a second concept at `kettle~1` or fails on a held address. **SR19** RACE, one key: the copy makes `web3`; `web 3` is asked with the copy's graph at the lock. The answer is 409 `key-in-use`, and nothing is at `39998:<TA>:web-3`. Fails as SR18. |
| AC8, AC9 | **SR20** `cat`'s slug is `feline` in SEED. `graph create-concept` named `feline` answers `created`, at `39998:<TA>:feline`, with key `feline` and slug `feline`; cat's header and the new header both hold the `slug` tag `feline`; `similar` holds cat as `{ match: 'same-slug', own: true }`. Fails today: `already-exists` with cat. **SR21** the order: a name whose slug an own concept and the twelve other authors' `widget` headers hold lists the own one first among `same-slug`, then others by address, capped at ten with `moreSimilar: true`. The setup gives an own concept the slug `widget` with update-concept. Fails today: update-concept takes the slug (no own concept holds it), but the own concept is then the repeat and is in no list. **SR22** (**guard**) `relay`, `bird`, `mice` and `meece` list what CC7 and CC19 hold: another author's `same-slug`, the own `same-name`, both `plural-swap`s. |
| AC10 | **SR23** after SR3, `graph resolve` given `beagle` with `kind: 'concept'` answers both headers with `ambiguous: true`, and lamp's candidate says it matched by its slug. Fails today: SR3's setup is refused. **SR24** `graph describe-concept` given `beagle` is refused 409 `ambiguous-ref` with both as `candidates`; given each tapestryKey it answers that concept. `graph describe-node` given `beagle` the same. `export nostr` given `beagle` as its `node` is refused `ambiguous-ref` and signs nothing (the harness's spy); if the harness can't run it as far as its ref, the test designer says so here. Fails today: as SR23. **SR25** (**guard**) `graph list-concepts` lists both, once each. |
| AC11 | **SR26** the declarations' words. create-concept's description has four paragraphs; its third names the address the name gives, the slug the concept was made with and `key-in-use`, and holds no "has the slug the name gives" and no "under another slug"; its `result.description` and `outcome`'s description hold no "had the slug". `K.CONCEPT.slug`'s description holds no "rule 10" and no "unique", and says two concepts may hold one. update-concept's description holds no `slug-in-use` and no "can't have it", and names `ambiguous-ref` and `firmware-slug`. The catalog's two rows hold no `concept-slug-unique`, no `slug-in-use` and no "by slug". None of these holds "BIBLE §10, rule 10". `clients/cli/skill/SKILL.md` holds no sentence with "slug" and "unique", and none that says create-concept finds a concept by its slug. None of them holds a task id (the suite's usual patterns). Fails today on each of the first three. **SR27** every answer of MAIN, PAIRS and RACE validates against its operation's declared result, and every refusal's code is one its operation lists; `key-in-use` is in create-concept's list with status 409, `slug-in-use` is in neither operation's, and `firmware-slug` is in update-concept's with status 409. Fails today: update-concept lists `slug-in-use`. |
| AC12 | **FL15**, in `firmware-set-links.test.js`, runs on this branch as on every other and holds the protected paths. **SR16** over MAIN's end state, where two pairs of own concepts share a slug: `rules check-brain` and `rules check` answer what they answer over the same graph with each shared slug changed to one no other concept holds: the same findings, by rule and by node. It holds that none of the fifteen reads a slug. Fails today: the setup's slug change is refused. `test/operations/rules/concept-slug-unique.test.js` and `test/operations/rules/list-rules.test.js` pass untouched. |
| AC14 | **SR31** `graph update-concept` gives `stool` the slug `set`: 409 `firmware-slug`, `input: 'slug'`, the message naming `39998:<TA>:set` and saying nothing changed; stool's `slug` tag is as it was, and no change entry was recorded. Fails today: 409 `slug-in-use`. **SR32** the slug `image`, which firmware v1.0.0 names and SEED's graph doesn't hold: `firmware-slug` too, and the refused transaction holds no C2 read. Fails today: `updated`. **SR33** (**guard**) the order of refusals: the slug `set` for another author's concept is `not-own-concept`, for firmware's `word` it is `firmware-concept`, with an empty name it is `bad-name`, and for a ref that names nothing `unknown-concept`. Passes today. It stops a build that tests the slug first. **SR34** over PAIRS: `spanner` already holds the slug `set`. A rename of it is `updated` and it keeps the slug; `slug: 'set'` for it answers `unchanged`; `slug: 'wrench'` is `updated`. Not run today: the seed option is new. **SR35** (**guard**) `graph create-concept` named `set` answers firmware's `set`, `already-exists` with `concept.firmware: true`, and makes nothing, as CC6 holds. |
| AC13 | By the reviewer: ADR 0016 has an Amendment 6 that points to ADR 0103, and `git diff` shows no line above it changed. |

## Existing tests, and what each becomes

**`test/operations/graph/create-concept.test.js`**

| Test | Today | Becomes |
|---|---|---|
| the header comment and `RULE` | name `concept-slug-unique` as the guard | the comment says the repeat is by address and the key check is the operation's; `RULE` goes |
| CC5 | the same name, or the same slug in other case and spacing, is `already-exists` | passes unchanged; its name says "the same name in other case and spacing" |
| CC6, CC7, CC9, CC10, CC11, CC11b, CC12 to CC15, CC19, CC21, CC22 | | pass unchanged |
| CC8 | `cat` is refused `key-in-use`, with `rule`, naming the seeded cat | rewritten as SR7's case in this suite's words: `cat` answers `already-exists` with the seeded cat and no second cat is made. The `key-in-use` case moves to two new requests in the main run, `web3` then `web 3` (SR13's case), asserted here too, with no `rule` and no citation |
| CC16 | the refused command is `--name cat`, compared with the route's refusal of `cat`, `rule` included | the refused command is `--name 'web 3'`, compared with the route's refusal of `web 3`; the comparison drops `rule` |
| CC17 | listed with `guards: ['concept-slug-unique']`; `key-in-use` among its refusals | `guards: []`; `key-in-use` still among its refusals |
| CC18 | `tea-room` repeats `tea room` "by slug" | passes unchanged; its name and message say "by the address the name gives" |
| CC20 | a bad plural or description on `cat` is refused before the rule reads the graph, "not key-in-use" | passes unchanged; its name says "before anything is read", since `cat` is now a repeat |
| CC23 to CC45 (story 75) | | pass unchanged. CC40 reads the description and the list; the builder reports any line of it that pins the third paragraph's old words |

**`test/operations/graph/update-concept.test.js`**

| Test | Today | Becomes |
|---|---|---|
| the header comment and `RULE` | name the rule | the comment says a slug is checked for its shape; `RULE` goes |
| UC3, `c-new-slug` | `lantern` after lamp's slug became `lantern`: `already-exists` with lamp | `created`: a second concept at `39998:<TA>:lantern`, key `lantern`, both holding the slug; `similar` lists lamp as `same-slug`, own |
| UC3, `c-old-name` | `lamp` is refused `key-in-use`, with `rule` | `already-exists` with lamp; `differs` names the name, given `lamp`, holds `light` |
| UC3, `c-dog-house` | `dog house` after `dog-house`'s slug became `kennel`: a new concept at `dog-house~1`, key `dogHouse` | `already-exists` with `dog-house`, which was made with the slug `dog-house`; `differs` names the name; nothing at `dog-house~1` |
| UC3, `other-slug` | lamp takes `nostr-relay`, another author's slug, which doesn't count | firmware v1.0.0 names a concept `nostr-relay`, so where the harness's firmware is that one the request is refused `firmware-slug`. The builder moves it to a slug only another author holds, and its message drops "rule 10 is per author" |
| UC6, `slug-in-use` | lamp's slug to `beagle` is refused `slug-in-use`, from the rule, naming beagle | the request is renamed `slug-shared` and answers `updated`; both hold `beagle`. It runs before `other-slug`, which then finds lamp's slug `beagle` and changes it; the builder checks each later assertion on lamp's slug |
| UC6, `slug-bad` | a slug that isn't kebab-case: `invalid-input` | passes unchanged |
| UC7 | listed with `guards: ['concept-slug-unique']`; `slug-in-use` among its refusals | `guards: []`; `slug-in-use` is not among them, and `firmware-slug` is |
| UC9 | a bad name with another concept's slug: `bad-name`, "not slug-in-use" | passes unchanged; its name drops "not slug-in-use" |
| UC1, UC2, UC4, UC5, UC8, UC10, UC11, HA5, HA5b | | pass unchanged |

**`test/operations/graph/concept-writes-take-header-lock.test.js`**

No test here asserts a slug refusal. HL1 holds update-concept's two locks with a rename, which declares no guard item today, and passes unchanged. HL5 to HL7 are mark-field's, and name the rule `field-mark-allowed`; they are story 105's. The suite passes untouched.

**`test/operations/rules/concept-slug-unique.test.js`**

It tests the rule's file and its rulebook entry, over a reader, and calls neither operation. It stays and passes untouched (AC12).

**Others that name the rule:** `test/firmware-element-sync.test.js`, `test/graph-rules-builder.test.js`, `test/graph-rule-firmware.test.js` and `test/operations/lifecycle/seed-firmware.test.js` read the rule's file, its rulebook entry or its firmware element. None changes.

**`test/operations/help-matches-answers.test.js`:** HM6, HM15 and HM21 read create-concept's description. The paragraph count and order stay (ADR 0103 Decision 8), so they are expected to pass; the builder runs the suite and reports any line that pins the old third paragraph.

## Mutation targets for the review

1. The repeat still found by the `slug` tag: SR7, SR8, SR20, SR28.
2. The repeat found by the address alone: SR10, SR12.
3. The repeat found by the made slug alone, at any address: SR14.
4. The repeat found at the plain address alone: SR11, SR28.
5. The repeat asked to hold the name's key as well: SR9.
6. A header with no `oSlugs` never a repeat: SR29.
7. The key check dropped: SR13, SR14, SR19, SR30.
8. The key check held to concepts off the name's addresses: SR30.
9. The key check run before the repeat: SR7, SR8.
10. The own concepts read before the lock: SR17, SR18, SR19.
11. The guard left on update-concept, or `K.recheck` left in its `apply`: SR1, SR3, SR5.
12. A `rule` field or the citation left on `key-in-use`, or the message reworded: SR13.
13. `same-slug` still another author's only, or the own not sorted first: SR20, SR21.
14. `slug-in-use` left in update-concept's refusals, or `firmware-slug` not declared: SR27.
15. The firmware-slug check dropped: SR31, SR32.
16. The firmware-slug check made by a read of the graph's headers: SR5, SR32.
17. The firmware-slug check run before the concept's own checks, or on a slug that doesn't change: SR33, SR34.
18. A file under a protected path changed: FL15.

## Not covered here

A live instance, and two transactions at once on Neo4j itself: SR18 and SR19 stand for them in the fake, by what story 43's probe found Neo4j does with C1's statement. The reviewer may run two creates at once on a throwaway instance; it isn't a gate.

The old routes (`set-slug`, `skeleton`, `generate-json-schema`), which this story doesn't change. A graph where an import left two own concepts with one key. BIBLE §10's row 10, left for the rulebook task. `rules list-rules`' words for the rule, which stay as they are and are false until the rulebook is rewritten (ADR 0103, Consequences).
