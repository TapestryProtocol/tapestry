# Story 104: A concept's superset goes under word's (R10)

**Status:** Draft
**Created:** 2026-12-11
**Type:** Feature

## Background

The firmware's rules are fifteen: R0 to R11, and rules 9, 10 and 12 of the old rulebook. R10 says a node is an instance of the word concept exactly when the intension of each other concept it is an instance of is a JSON schema (`src/operations/brain-rules/index.js:61`). The firmware specification's engine keeps it with one link: word's superset over the superset of each concept whose intension is a JSON schema.

`graph create-concept` doesn't write that link. A concept it makes stands under nothing, so its first element is an instance of that concept and not of word, and the engine names R10 on it (ADR 0104, Context 3, case W4). Firmware puts seventeen of its own concepts under word and no person's concept.

Three operations stand in the way of the link as the code is:

- `graph link-set` would refuse to put one concept under another (`firmware-prunes`), since word's link to the lower concept becomes one a firmware reinstall prunes. The owner ruled on 2026-12-10 that link-set leaves that link in place and doesn't refuse for it.
- `graph unlink-set` would take word's link out for any caller. Story 101 left that for this story.
- Concepts made before this story have no link. The owner ruled that a lifecycle migration adds it.

`rules check-brain` doesn't run R10, and the folder that holds its rules doesn't change in this epic. The story is checked against the engine's cases through a test helper.

ADR 0104 has seven open questions for the owner, each with the answer this story is written on. The first can stop the merge: on an instance the older install set up, word's schema may hold a list of allowed word types that a person's concept isn't on.

## User-facing description

As an agent or a person building a concept graph through the operations, I want each concept I make to sit under word as the firmware's R10 asks, and my older concepts brought into line by one migration, so that every element I make is an instance of word and the graph meets the rule the firmware states.

## Acceptance criteria

- [ ] **AC1: create-concept writes the link.** A concept made by `graph create-concept` has one `IS_A_SUPERSET_OF` link from word's superset to its superset, written in the same transaction as its nodes. The answer's shape and the change entry's are as before. A repeat (`already-exists`) writes nothing, and a graph with no word concept is refused `not-installed`, both as today (ADR 0104 Decisions 1, 3 and 4).
- [ ] **AC2: A new concept meets R10.** After create-concept and `graph create-element`, and after `graph create-set` with an element in the set, the test helper finds R10 kept for each node the calls made (W3, W5 with the link). The same graph with the link taken out by the test breaks R10 on each element (W4, W5).
- [ ] **AC3: create-concept takes no new lock.** Its committed transaction holds the concept lock as its first statement and no lock statement that names word's superset or word's header. Two calls at once still make their concepts one after the other, each with its link (Decision 5).
- [ ] **AC4: delete-concept takes the link away.** `graph delete-concept` of a concept under word's superset answers `deleted`, with the link among its `relationships` and in its counts. Afterwards no link runs from word's superset to a node that is gone, and no node of the concept is left (W9). A dry run answers `would-delete` and lists the link. The link is never a reason in `reasons`. `src/operations/catalog/graph/delete-concept.js` changes in its description only (Decision 6).
- [ ] **AC5: A concept still goes under another.** `graph link-set` with pet's superset as `parent` and cat's as `set`, both under word's, answers `linked`. Word's link to cat's superset is still there, and no refusal names it. The same holds when cat sits two concepts down. A plain set directly under word's superset that a link makes redundant is still refused `firmware-prunes` (Decision 7).
- [ ] **AC6: link-set's walk doesn't grow with the concepts.** For a link between two sets of one concept, link-set's reads are the same in number with 3 concepts under word's superset and with 300 (Decision 7).
- [ ] **AC7: A loop through word's superset is refused.** `graph link-set` with a person's superset, or a set below one, as `parent` and word's superset as `set` is refused `firmware-prunes` (409), and nothing is written (Decision 8; ADR 0102 Decision 6).
- [ ] **AC8: unlink-set refuses word's link to an owed concept.** `graph unlink-set` with word's superset as `parent` and the superset of one of the instance's own concepts as `set` is refused `word-link` (409), naming both, and nothing changes. It is refused when the concept also sits under another concept. The same call for a firmware concept's superset under word's is refused `firmware-link` as today, and for a concept that isn't owed the link it is unlinked as today (Decision 9).
- [ ] **AC9: unlink-set gives the link back.** Cat's superset sits under pet's and has no link of its own from word's. `graph unlink-set` of cat from pet answers `unlinked` with `wordLink: 'restored'`; a link from word's superset to cat's is in the graph; and the change entry holds a `set-unlinked` and a `set-linked`. When cat has its own link from word's, the answer is `wordLink: null` and nothing is written beyond the delete. `wordLink` is declared, required and nullable, and is null on `already-unlinked` and for a `set` that isn't an owed superset (Decision 10).
- [ ] **AC10: The migration is listed.** `lifecycle migrate` runs `word-over-concepts`, which needs `tapestry-keys` applied first. `lifecycle status` lists it third, with whether the graph has it. Asked before `tapestry-keys` is applied, it is refused `run-tapestry-keys-first` (Decision 12).
- [ ] **AC11: The migration brings an older graph into line.** On a graph with own concepts made without the link, some with elements, `lifecycle migrate --migration word-over-concepts` answers `done`. Each owed concept's superset then has a link from word's, the test helper finds R10 kept for each of their elements, and the report gives how many were linked and names the first twenty. A concept already under word's through another concept gets no link and is counted as reached (W6).
- [ ] **AC12: What the migration leaves out.** A firmware concept outside word's superset, another author's concept, and an own concept whose JSON schema node the JSON schema concept doesn't reach, or that has none, each get no link (W11, W12). The report counts the first and the third by kind, and none of them keeps the migration from reading as applied (Decision 2).
- [ ] **AC13: A second run does nothing.** Run again, the migration answers `already-applied`, with no backup, no run and no write. `lifecycle status` shows it applied. After a concept is made by a route that writes no link, status shows it not applied again, and a run links that one concept (Decision 12).
- [ ] **AC14: The migration beside other writes.** Each of its transactions locks the supersets it links and reads again before it writes. A concept deleted between the plan and its batch is skipped, and the run still answers `done`. A superset that gained its link in between is counted `alreadyReached` (Decision 12).
- [ ] **AC15: The migration with no word concept.** On a graph with no concept at word's address, the plan reads as applied, `lifecycle migrate` answers `already-applied` with a note that names `lifecycle seed-firmware`, and nothing is written (Decision 13).
- [ ] **AC16: The reach is unchanged.** `S.reachedBySuperset` answers the same, with the same reads, for a concept's superset, a set below it and a node under nothing, with and without the link. Story 102's `path` is the same. unlink-set's reads and locks for a set 1, 5 and 15 levels below its superset are those ADR 0102 records (Decision 15).
- [ ] **AC17: What the readers answer.** For a concept under word's superset and its elements, each reader of Decision 16's table answers as the table says. In particular `graph list-concepts` with `placement` reads `reaches-word`, `graph describe-concept` lists word's superset in `under`, `graph list-sets` names it in `inside`, and `graph create-element` lists word in `concepts` and refuses nothing for it.
- [ ] **AC18: `rules check-brain` and `rules check` answer as before.** Over a graph with owed concepts, their sets and their elements, each gives the same findings with the links and without them, and R10 is `not-built` in `notRun`.
- [ ] **AC19: The cases are the engine's.** The test helper that judges R10 gives the engine's answer for each case of ADR 0104 Context 3. Each allowed and each refused case in the test plan cites the case it rests on.
- [ ] **AC20: The words reach agents.** create-concept's description says the superset goes under word's and what that means for elements. link-set's says word's link stays and that word's superset can't go below a concept. unlink-set's names `word-link` and `wordLink`. migrate's summary, description and input name `word-over-concepts`. The catalog's rows for the four and the CLI skill say the same. No text added or changed names a task id or a person.
- [ ] **AC21: What isn't touched.** The diff changes nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, and neither `docs/GRAPH_RULES.md` nor `src/operations/catalog/lifecycle/_seed.js`. The reviewer holds this on the story's diff.
- [ ] **AC22: Earlier ADRs are amended.** Once ADR 0104 is accepted, ADRs 0016, 0028, 0101, 0102 and graph-operations-foundation/0003 each have an Amendment section that points to it. Their text above the amendment is unchanged.
- [ ] **AC23: Measured.** ADR 0104's Measured holds the figures its list names, taken on Neo4j 5.26. The first of them, word's verdict on an element of a new concept on an install by each route, is taken before anything else is built, and decides open question 1.

## Out of scope

- R10 in `rules check-brain`, and a repair for it. The folder may not change in this epic.
- Firmware's own concepts that sit outside word's superset, fourteen in firmware 1.0.0 by its manifest, and word's schema as an install leaves it.
- Other authors' concepts.
- The old install's prune, the old routes, `import nostr` and the class-thread pull, which write and delete class-thread links without this story's checks. The migration mends what they leave.
- The rulebook, `rules list-rules`, and the five rule files the fifteen dropped.
- The derive step's cached JSON.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0104-a-concepts-superset-goes-under-words.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.test-plan.md`
- Builds on: ADR `engineering-team/decisions/graph-operations-first-slice/0016-create-concept-and-update-concept.md` (Decisions 3 and 6, Amendment 2); ADR `engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md`; ADR `engineering-team/decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md` (Decision 6, Amendment 2); ADR `engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md`; ADR 0102, link-set allows a loop (story 102, not on staging when this was written); ADR `engineering-team/decisions/graph-operations-first-slice/0103-a-concepts-slug-may-repeat.md` (Decisions 4 and 5); ADR `engineering-team/decisions/graph-operations-foundation/0003-a-tapestry-key-on-every-node.md` (Decisions 3 to 6); stories 101, 102 and 103
