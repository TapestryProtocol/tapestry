# Story 111: The rules group reads the rulebook from the graph

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

Story 80 added `src/lib/installedFirmware.js` (the reader below), which answers what code needs to know of the installed firmware from the graph. Story 93 made `callOperation` load it before every operation of the groups `graph`, `rules`, `import` and `export`. Story 96 moved status and the Firmware Explorer onto it.

The rules group still reads the firmware's files, through `src/api/normalize/firmware.js` (the files module), in three places:

- `src/operations/catalog/rules/_rules.js`: `rulebook()` reads the graph-rule element files under the firmware's folder. `rules check` takes each rule's number from it, for its order, its `notRun` and its `complete`.
- `src/operations/catalog/rules/list-rules.js`: it reads the same files for each rule's words, and asks `src/firmware/element-sync.js` what the next firmware install would find for each one, which it answers as `installed`.
- `src/operations/rules/relationship-type-allowed.js`: the rule reads the manifest and the relationship-type element files for the types firmware reserves, and takes three relationship names from the files module.

The graph already holds the rulebook. Each rule is an element of the graph-rule concept, at `39998:<assistant>:graph-rule`, with a `graphRule` section that has its name, number, status and words. Today's install and `lifecycle seed-firmware` both write those elements.

The third file is in a protected folder, and another unmerged story changes a message in it. The owner ruled on 2026-12-11 that this story may make the ADR's Decision 7 edits to it, with no change to its message text. This story moves all three.

Two other rules in that folder, `property-has-one-parent` and `word-types-hold-concept-keys`, reach the files through `_concepts.js`'s `isFirmware` and `firmwareNodeAddresses` when they mark a finding as firmware's. Those helpers move in the story that reads what firmware made from the installed list.

## User-facing description

As the owner of an instance, I want `rules list-rules` and `rules check` to answer the rulebook my graph holds, so that they work on a firmware that didn't come from `firmware/active` and show a rule the way it is installed.

## Acceptance criteria

- [x] **AC1: The reader loads the rulebook.** A load of the reader runs a third read, F3, over the elements of the concept at `39998:<assistant>:graph-rule`. `graphRules()` answers them, ordered by name, each `{ address, name, number, status, json }`, as the ADR's Decision 1 has each field. Before the first load, with no assistant key, and over a graph with no rule, it answers `[]`. The getter runs no statement.
- [x] **AC2: Which elements count.** With an installed-firmware list, an element whose address the list names. With no list, an element the assistant signed. Another author's element is ignored. An element with no readable `graphRule` section is answered by its node's name alone and reported as `unreadable-rule`. Two with one name answer the one with the lower address and report `duplicate-rule`.
- [x] **AC3: `rulebook()` answers from the reader.** `_rules.js`'s `rulebook()` answers the reader's rules as `[{ number, name, status }]`, synchronously, with no copy of its own, and never throws. `bookDir`, `bookItems` and `readBook` are gone. `lifecycle/_seed.js`'s call of `X.rulebook()` still answers, and `leftOutOf` over it answers what it answers today.
- [x] **AC4: `rules check` follows the graph's rulebook.** `notRun` carries the graph's numbers, `complete` needs a rulebook in the graph, and the rules run in the order of the graph's numbers. Over a graph whose rulebook gives a rule another number, the answer carries that number. Over a graph with no rulebook, `notRun` holds the rules the code holds with `number` null and `complete` is false.
- [x] **AC5: `rules list-rules` answers the graph's words.** Each rule's number, status and words are its element's. `bookRead` says whether any rule could be read from the graph. The operation makes no read of its own and requires neither the files module nor `src/firmware/element-sync.js`. A rule the code holds and the graph doesn't is listed with no number and no words.
- [x] **AC6: `installed` leaves `rules list-rules`.** The key is gone from each rule's entry and from the result's schema, and the description no longer speaks of it. This is the ADR's Decision 5, which the owner accepted on 2026-12-11.
- [x] **AC7: No firmware folder.** With the firmware folder set to an empty one: `rules list-rules` answers what it answers with `firmware/active` over the same graph; `rules check` for `set-has-a-parent` answers its violations and its `notRun` with numbers; and `_rules.js`, `list-rules.js` and `check.js` leave the files module out of `require.cache`. A test holds what still fails there and why: `rules check` over a finding of `property-has-one-parent` answers 500 naming the firmware's manifest, which is `isFirmware`'s read. After story 101 retired set-has-a-parent from `rules check`, the clause on that rule's violations waits on the story that moves `isFirmware` off the files; ADR 0111's amendment on the rebase over story 101 says what RB19 holds instead.
- [x] **AC8: The fakes and the harness.** `graphFake.js` answers F3 with the rows the Cypher engine answers. The harness gives a scenario firmware 1.0.0's twelve rules when its graph holds no graph-rule element, so the rules suites that seed no rulebook pass with the numbers and the order they have today. A scenario can ask for the graph's rulebook alone.
- [x] **AC9: The list holds 16.** `test/operations/firmware-files-readers.test.js` lists 16 files: `rules/_rules.js`, `rules/list-rules.js` and `src/operations/rules/relationship-type-allowed.js` are off it. A check holds that nothing under `src/operations/catalog/rules/` or `src/operations/rules/` requires the files module or `src/firmware/`.
- [x] **AC10: The protected paths are untouched but for the one ruled on.** The diff holds no change under `src/firmware/` or `firmware/`, none under `src/operations/rules/` but `relationship-type-allowed.js`, and none to `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. In `relationship-type-allowed.js` the exports, with the refusals and the messages, are as they were. The slug-and-address rule is written in the reader's `KERNEL` and in no file this story edits.
- [x] **AC11: The words match.** The descriptions of `rules list-rules` and `rules check`, and `docs/GRAPH_OPERATIONS_CATALOG.md`'s row for `list-rules`, say the rulebook is read from the graph-rule concept's elements in the instance's graph.

- [x] **AC12: The protected rule reads the reader.** In `relationship-type-allowed.js`, `firmwareTypes()` answers from the reader's `relationshipTypes()`, keeping no copy from one load to the next; `INIT`, `PROP` and `TERM` come from the reader's `rel()`; and `conceptHandle()` answers the reader's `conceptAddress`, null with no assistant key. With the firmware folder set to an empty one, the rule reserves the kernel's types, passes a declared one and loads neither the files module nor `src/firmware/`, and `graph add-relationship` adds a declared type and refuses a reserved one. The owner's ruling of 2026-12-11 on the ADR's Decision 7.

Done when the rules group's suites pass, the new suite passes with the firmware folder set to an empty one, and the list test passes at 16.

## The protected rule

The owner ruled on 2026-12-11 that this story makes the ADR's Decision 7 edits to `src/operations/rules/relationship-type-allowed.js`: three edits, with no change to its message text. Nothing else under `src/operations/rules/` changes.

## Sibling work

- `src/operations/catalog/graph/`: no file is edited. Another unmerged branch rewrites the graph helpers' refusals there.
- `src/operations/rules/relationship-type-allowed.js`: another unmerged story changes its `undeclared-type` message, so this story changes no message text in it.
- `src/operations/index.js`: not edited. The rules group is already loaded there.

## Files the build touches

- `src/lib/installedFirmware.js`: F3, `graphRules()`, two problem codes.
- `src/operations/catalog/rules/_rules.js`: `rulebook()`; `bookDir`, `bookItems` and `readBook` removed.
- `src/operations/catalog/rules/list-rules.js`: `run`, `listed`, the schema and the description.
- `src/operations/catalog/rules/check.js`: the description.
- `src/operations/rules/relationship-type-allowed.js`: `firmwareTypes()`, the top of `declaredTypes()`, `conceptHandle()` and the header comment.
- `src/operations/catalog/lifecycle/seed-firmware.js`: the reader's load before `rulesCheck` (review round 1, finding 1).
- `docs/GRAPH_OPERATIONS_CATALOG.md`: the row for `list-rules`.
- `test/helpers/installedFirmwareGraph.js` and `test/helpers/operationsHarness.js`.
- Tests: the new suite `test/operations/rules/rulebook-from-graph.test.js`, and cases in `list-rules.test.js`, `check-not-run.test.js`, `check-by-rule.test.js`, `help-matches-answers.test.js`, `graph-fake.test.js`, `names-from-reader.test.js` and `firmware-files-readers.test.js`.

## Out of scope

- `isFirmware`, `firmwareNodeAddresses` and the other helpers for what firmware made, and `graph link-set`'s `pruned`. So `rules check` over a finding of two rules, and `rules check-brain` over a finding, still need a firmware folder after this story.
- `seed-firmware.js` beyond the reader's load before `rulesCheck`, and `rules repair` and `rules check-brain`'s code.
- Edits to `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`, and to `src/operations/rules/` beyond the three edits ruled on.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0111-rules-read-the-rulebook-from-the-graph.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.test-plan.md`
