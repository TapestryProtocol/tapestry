# Story 103: A concept's slug may repeat

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

The firmware's rules are fifteen: R0 to R11, and three entries kept from the old rulebook (`src/operations/brain-rules/index.js`, the lists `FIRMWARE` and `KEPT`). None of them names a slug, and none asks that a concept's key be held by one concept. The firmware's engine, which the fifteen are checked against, reads triples and node identifiers and nothing else.

Two graph operations still enforce a rule of the old rulebook that the fifteen dropped, `concept-slug-unique`:

- `graph create-concept` runs it as its guard (`create-concept.js:78`) and again after its lock (`:92`, through `_concepts.js:827-835`). It refuses `key-in-use` for a name whose key another of the instance's own concepts holds.
- `graph update-concept` runs it for a slug (`update-concept.js:62`, `:76`). It refuses `slug-in-use` for a slug another own concept holds.

create-concept also finds a repeated call by the slug: an own concept whose `slug` tag is the slug the name gives is answered `already-exists` (`create-concept.js:95`). update-concept can change that tag, so the test for "the same concept" rests on a value that moves.

ADR 0103 takes the rule out of both operations. It records the owner's rulings of 2026-12-10:

- A key stays unique among the instance's own concepts, checked by create-concept itself. Its message no longer cites BIBLE §10.
- A create-concept call repeats an earlier one when an own concept stands at an address its name gives and was made with the slug the name gives. So `tea-room` repeats `tea room`, and `c++` is made beside `c`.
- update-concept checks a slug's shape, and refuses a slug a firmware concept holds.

## User-facing description

As an agent or a person building a concept graph through the operations, I want to meet the rules the firmware states and no others, so that I can give two of my concepts one slug, while a firmware concept's slug stays firmware's, a repeated `graph create-concept` still answers with the concept it made and no second concept can take a key the first holds.

## Acceptance criteria

- [x] **AC1: No operation runs the rule.** `graph create-concept` and `graph update-concept` declare no guard, and neither calls `concept-slug-unique` after its lock. No operation of the catalog names the rule as a guard. `K.recheck` and `K.createItems` are gone from `_concepts.js`. The rule's file stays as it is, loaded and unused by any operation (ADR 0103 Decision 1).
- [x] **AC2: update-concept takes a slug another concept holds.** A slug another of the instance's own concepts holds is taken: the answer is `updated`, the `slug` tag changes, and both concepts hold the slug. A slug that isn't kebab-case is refused `invalid-input`, as today. `slug-in-use` is no longer among its refusals. A slug change reads nothing about other concepts (Decision 6).
- [x] **AC3: update-concept keeps keys apart.** For a concept whose header's JSON holds `oKeys`, a rename, a slug change and a description change each leave its key, `oSlugs`, labels and address as they were, as today, and read no other concept. A header whose JSON holds no `oKeys` has its singular name's key, which a rename moves: when another of the instance's own concepts holds the key the new name gives, update-concept refuses `key-in-use` (409), naming the holder, with `input: 'name'`, and nothing changes. The answer gives the key and slug the concept holds after the write (Decision 6).
- [x] **AC4: A repeat is found by the address and the slug the concept was made with.** create-concept answers `already-exists` when one of the instance's own concepts has its header at an address the name gives, `39998:<assistant>:<d>` with `d` the name's d-tag, plain or with a nonce from `~1` to `~99`, and that concept's `oSlugs.singular` is the slug the name gives. For a header with no `oSlugs`, `toSlugName` of its singular name stands in. It changes nothing and records nothing, and `differs` names each input given that differs from what the concept holds, as today. The concept's `slug` tag plays no part: a concept whose slug update-concept changed is still found by the name it was made with. `tea-room` after `tea room` is a repeat (Decisions 3 and 4).
- [x] **AC5: The nonce path.** A name that gives the address of an own concept made with another slug is not a repeat: `c++` after `c` is made at `c~1`, as today, and `c++` again answers `already-exists` with the concept at `c~1`. When a node that isn't one of the instance's own concepts holds one of the eight addresses the plain d-tag gives, the concept is made at the first nonce whose eight addresses are free, as today, and the same call again answers `already-exists` with it (Decision 3).
- [x] **AC6: A key stays with one concept.** When the call is no repeat and an own concept holds the key the name gives, create-concept refuses `key-in-use` (409), naming the holder, and nothing changes, whether the holder stands at an address the name gives or at another. The message is today's without "(BIBLE §10, rule 10)". The refusal is the operation's own: it is declared in create-concept's `refusals`, and its answer has no `rule` field (Decision 2).
- [x] **AC7: Two calls at once make one concept.** create-concept takes the concept lock before it reads anything about the graph, and reads the instance's own concepts once, after the lock. Of two calls with one name that run at once, the second answers `already-exists` with the concept the first made. Of two calls whose names give one key and different addresses, the second is refused `key-in-use`. Neither pair leaves two concepts with one key (Decision 5).
- [x] **AC8: A slug can be shared through create-concept too.** After update-concept gives a concept the slug `lantern`, `graph create-concept` named `lantern` makes a new concept, at its own address and with its own key, whose `slug` tag is also `lantern`. Its `similar` lists the first concept as `same-slug` with `own: true` (Decisions 3 and 7).
- [x] **AC9: `similar` names an own concept with the slug.** `same-slug` is any other concept whose slug is the slug asked for, the instance's own or another author's. Among `same-slug` entries the instance's own come first, then address order. The other three matches are as today (Decision 7).
- [x] **AC10: What two concepts with one slug changes for a reader.** `graph resolve` given that slug lists both, with `ambiguous: true`. `graph describe-concept`, `graph describe-node` and `export nostr` given it as a ref refuse `ambiguous-ref` with both as candidates, and take either by its tapestryKey. No reader picks one. Nothing else in the catalog finds a concept by its slug (Decision 9).
- [x] **AC11: The words reach agents.** create-concept's description, its result's descriptions and `K.CONCEPT`'s `slug` say a repeat is found by the address the name gives, that a slug may be shared, and that a key may not. update-concept's description says a slug is checked for its shape, that a firmware concept's is refused, and what a shared slug does to a ref. Neither says a slug is unique, names `concept-slug-unique` or `slug-in-use`, or cites BIBLE §10's rule 10. `docs/GRAPH_OPERATIONS_CATALOG.md`'s rows for the two say the same. `clients/cli/skill/SKILL.md` holds no sentence that says a slug is unique or that create-concept finds a concept by its slug. No task id and no person is named (Decision 8).
- [x] **AC12: What doesn't change.** Nothing changes under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. `test/operations/rules/concept-slug-unique.test.js` passes untouched. `rules check`, `rules repair`, `rules list-rules` and `rules check-brain` answer as today.
- [x] **AC13: ADR 0016 is amended.** Once ADR 0103 is accepted, ADR 0016 has an Amendment 6 that points to ADR 0103 and says which of its Decisions 5, 6, 7 and 9 this story replaces. Its text above the amendment is unchanged.
- [x] **AC14: A firmware concept's slug is refused.** `graph update-concept` given a slug the active firmware names a concept by (`K.isFirmware` of `39998:<assistant>:<slug>`) refuses `firmware-slug` (409), naming the input `slug` and the firmware concept's address, and changes nothing. It refuses whether or not the graph holds that firmware concept, after `unknown-concept`, `not-own-concept` and `firmware-concept`, and without a read. A concept that already holds such a slug keeps it, and restating it answers `unchanged`. `firmware-slug` is among update-concept's refusals (Decision 6).

## Out of scope

- Deleting `src/operations/rules/concept-slug-unique.js`, its entry in `docs/GRAPH_RULES.md` and its firmware element. Until the rulebook is rewritten, `rules list-rules` goes on saying the rule refuses and that the two operations' guards enforce it (ADR 0103, Consequences).
- BIBLE §10's rule 10, "Concept slugs MUST be locally unique". The BIBLE is left as it is for the task that rewrites the rulebook.
- Finding or mending an own concept that already holds a firmware slug, or two own concepts an import left with one key.
- The old routes: `POST /api/normalize/set-slug` keeps its own check for a slug in use, and `POST /api/normalize/skeleton` and `POST /api/property/generate-json-schema` go on reading the slug tag (ADR 0103, Context 8).
- R10's link from word's superset to a new concept's superset, which story 104 writes.
- Reading the firmware's names from the graph in these operations, which another epic does.

## Deviations

- **MAIN is three harness runs on one state file, in the plan's order.** A harness request is written before the run starts, so it can't name a key an earlier request of the same run made. The creates run first, then the updates and the creates that follow them, then the reads.
- **SR0 passes in the failing-tests commit.** The fake's `atLock` mode is test code and lands with the tests. SR18 and SR19 pass there too, since the code before the story ran the rule again after the lock: they are guards, which fail a build that reads the own concepts before the lock or takes no lock.
- **SR16 runs `rules check-brain` and `rules check` in a child process over `test/helpers/cypherEngine.js`,** paged by cursor, once over MAIN's end state and once over a copy where each shared slug tag is made unique, and compares the findings by rule, code, subject and the node's tapestryKey. On this seed `rules check-brain` runs 11 of the fifteen (R4 and R7 need concepts the seed lacks, and R10 and R11 aren't built), and `rules check` runs three, with `concept-slug-unique` among those it lists as `no-scan`.
- **CC8 and the CLI refusal in create-concept's suite use `web 3` after `web3` for `key-in-use`,** since `cat` is now a repeat.
- **With several own concepts holding a key, `key-in-use` names the first by its address in string order.**
- **SR27's routes.** The code commit changed how SR27 finds each answer's route: each run keeps its requests' routes by id (`urls`). The tests commit read a `url` from each answer instead.
- **After the review.** ADR 0103 is accepted, ADR 0016 has its Amendment 6, and the review's findings are fixed: AC3 says what a rename of a header with no `oKeys` does, and SR36 to SR41 are new (the review's Fixes section lists each).

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0103-a-concepts-slug-may-repeat.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/103-a-concepts-slug-may-repeat.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0016-create-concept-and-update-concept.md` (Decisions 3 to 9, Amendment 1.2); ADR `engineering-team/decisions/graph-operations-first-slice/0075-create-concept-names-firmware-and-matches-by-word.md` (the near matches); ADR `engineering-team/decisions/graph-operations-first-slice/0009-resolve-and-naming-a-node.md` (what a ref names); ADR `engineering-team/decisions/graph-operations-first-slice/0057-check-brain-runs-r0-and-r8.md` (the fifteen)
