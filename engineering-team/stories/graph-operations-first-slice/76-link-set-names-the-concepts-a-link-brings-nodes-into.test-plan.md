# Test Plan: Story 76, `graph link-set` names the concepts a link brings nodes into

**Story:** `engineering-team/stories/graph-operations-first-slice/76-link-set-names-the-concepts-a-link-brings-nodes-into.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md` (Question 4), with `0028-link-set-and-unlink-set.md`
**Date:** 2026-12-10

Stack-free, in link-set's own suite, `test/operations/graph/link-set.test.js`, which `test/operations.test.js` finds and runs. It runs the real catalog through the harness over `test/helpers/classThreadSeed.js`'s `linkSetGraph()`, which gains, with its own concepts and no firmware example concept (ADR 0072 Question 1):

- `pet-dog`, its superset Pet dogs and its header named `pet dog`, with an element, Biscuit;
- Garden pets under Pets, and Pond pets under Outdoor pets, both sets of pet;
- `livestock`, whose header has no name; Farm animals, a set under Pets, Mammals and Livestock; and `pet-goat`, its superset Pet goats under nothing;
- `pet-bird`, its superset Pet birds, with Parrots under it and under Outdoor pets;
- for where a name comes from and how names sort: Ribbon winners, a set under the supersets of `prize` (its header named `prize`, with the `tapestryValue` `rosette`), `blank` (its header's name empty), `judge-a` and `judge-b` (both named `judge`, `judge-b` made second with the lower key) and `fair` (named `Zoo show`); and `pet-pony`, its superset Pet ponies under nothing.

The fake graph's log gains, for each read in a transaction, its parameters that are strings and each relationship pattern of the whole statement with the way it points (`readShape` in `test/helpers/graphFake.js`), so LS31 can say where a walk starts and which way it goes. `test/operations/graph-fake.test.js` passes unchanged.

| Criterion | Tests |
|---|---|
| AC1 | **LS24** Pet dogs under Pets names `[{ concept: <pet's key>, name: 'pet' }]`, and pet's class thread now reaches Biscuit; five answers fit the declared result (Ajv). **LS27** Pet goats under Farm animals names mammal, pet, then livestock with `name: null`, in that order; LS1's Beagles under Indoor pets and LS15's Tabbies name household and pet; LS2's two class links name mammal. **LS32** Pet ponies under Ribbon winners names `Zoo show`, the two `judge`s by key (`judge-b` first), `rosette` (the `tapestryValue`, not the name `prize`), then blank with `name: null`: the name's source, the tie-break by key, and a byte-wise sort in which a capital comes first |
| AC2 | **LS24** the whole note for one concept, built in the test from the set's and pet's names and keys. **LS27** the whole note for three, livestock by its key alone. **LS32** the whole note for five. **LS25, LS26** the note is null when nothing is named |
| AC3 | **LS25** two sets of pet (Garden pets under Outdoor pets), a set under its own concept's superset (Pond pets under Pets), and LS14's two links inside toy each answer `concepts: []`, `note: null`. **LS26** LS4's two repeats, a repeat of LS24's link and a repeat that raced (the fake's `beforeRelMerge`) each answer `[]` and null. **LS28** Parrots, under Outdoor pets, linked under Indoor pets names household and not pet |
| AC4 | **LS31** over a fresh seed, the one transaction of a link: no statement names `HAS_ELEMENT`, `HAS_TAG` or `IS_THE_JSON_SCHEMA_FOR`; two reads answer `AS concept` with every relationship pattern pointing up, one whose parameters hold `set`'s key and one `parent`'s; no read that starts from `set` has a pattern pointing down or both ways; and the transaction runs 21 statements, so a read added, or a walk moved into `tx.run`, shows. The other callers of `conceptsReaching` are held by their own suites (create-set, delete-set, move-element, describe-concept, describe-node, enumerate), run unchanged |
| AC5 | **LS29** `cycle` (LS8, LS9), `firmware-prunes` (LS12, LS13) and `not-a-set` (LS6) refuse as before, with no `concepts` and no `note`. LS5 to LS13 and LS20 to LS23 pass unchanged |
| AC6 | In `link-set.test.js`, **LS30**: the listing's summary, description and result description hold no "kind of the other" and no "every node below"; the description says every instance of the one concept is an instance of the other, both concepts' schemas, `concepts`, `note`, `graph list-misfits`, that link-set refuses nothing for schemas, and the sentences on the elements of `set` and of the sets below it, the entry's shape and its sort ("by name and then tapestryKey"), `graph list-misfits` on each concept that has a schema, `graph add-to-concept`, "a repeat brings none" and "it reads no schema and nothing below `set`"; the result's description names `concepts` and `note`; the result requires `link`, `outcome`, `concepts`, `note` and `change`, `concepts` a list of `{ concept, name }` with `name` nullable, `note` nullable. In `test/operations/help-matches-answers.test.js`, HM2 holds that the shape `{ concept, name }` names only the entry's keys, and HM1 that the help names `concepts` in backticks; the words of each sentence are LS30's |

## Edge cases

- [x] A header with no name: LS27, null and last.
- [x] A parent under several concepts: LS1, LS15, LS27.
- [x] A concept reaching `set` by another path: LS28.
- [x] A raced repeat: LS26.
- [ ] Two links at once that bring the same concept: each answer reads before its own link, under the write path's locks; not reachable by the fake, which runs one transaction at a time.

## Test infrastructure

- Node's built-in runner through `test/operations.test.js`; each suite also runs alone, `node test/operations/graph/link-set.test.js`.
- No live API. Every endpoint is dead in the harness's environment.
- Not covered here: a live instance. The rule 7 sentence for `docs/GRAPH_RULES.md` is out of scope (the story's Deviations).
