# Test Plan: Story 111, the rules group reads the rulebook from the graph

**Story:** `engineering-team/stories/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0111-rules-read-the-rulebook-from-the-graph.md`
**Date:** 2026-12-10

Stack-free. One new suite, `test/operations/rules/rulebook-from-graph.test.js`, found by `test/operations.test.js`, so it needs no line in `test/registry.js`. It exports `{ run }` from `graphOpsSuite.js`'s `makeSuite`. Seven existing suites change: `test/operations/rules/list-rules.test.js`, `check-not-run.test.js`, `check-by-rule.test.js`, `test/operations/help-matches-answers.test.js`, `test/operations/graph-fake.test.js`, `test/operations/graph/names-from-reader.test.js` and `test/operations/firmware-files-readers.test.js`.

The reader is `src/lib/installedFirmware.js`. The files module is `src/api/normalize/firmware.js`. `X` is `src/operations/catalog/rules/_rules.js`. `TA` is `graphOpsSuite.js`'s. `OTHER` is `propertyGraph.js`'s. `H` is `39998:<TA>:graph-rule`.

## The helper's additions

`test/helpers/installedFirmwareGraph.js` gains four exports. It still requires nothing under `src/` and reads no file of the firmware.

- **`RULES`**, frozen, written out in the helper: `[1, 'tapestry-key-unique', 'enforced']`, `[2, 'relationship-type-allowed', 'enforced']`, `[3, 'field-mark-allowed', 'enforced']`, `[4, 'concept-slug-unique', 'enforced']`, `[5, 'class-thread-acyclic', 'enforced']`, `[6, 'set-has-a-parent', 'enforced']`, `[7, 'element-fits-schema', 'enforced']`, `[8, 'node-has-a-concept', 'enforced']`, `[9, 'tapestry-link-names-a-node', 'proposed']`, `[10, 'enumerated-value-allowed', 'enforced']`, `[11, 'property-has-one-parent', 'enforced']`, `[12, 'word-types-hold-concept-keys', 'enforced']`, each as `{ number, name, status }`.
- **`ruleJson(rule, over = {})`**: `{ word: { slug: name, name, wordTypes: ['word', 'graphRule'] }, graphRule: { name, number, status, says: '<name> says', kind: '<name> kind', refusesOrReports: '<name> refuses or reports', enforcedBy: '<name> enforced by', source: '<name> source', ...over } }`.
- **`seedRulebook(state, opts)`** → `{ state, addresses }`, changing `state` in place. It makes the header at `39998:<ta>:graph-rule` (labels `ListHeader`, `ConceptHeader`) and the superset at `39999:<ta>:graph-rule-superset` (label `Superset`), joined by `IS_THE_CONCEPT_FOR`, unless the state holds them. For each rule it makes a node at `39999:<author>:rule-<name>` with `name` the rule's name, `pubkey` the author, and a `json` tag (a `NostrEventTag` of type `json` under `HAS_TAG`), and joins it by `HAS_ELEMENT` from the superset. Options:
  - `ta` (default `TA`);
  - `rules`: `'all'` (default) or the names to seed;
  - `change`: `{ <name>: { graphRule?, json? } }`, fields laid over the rule's `graphRule`, or `json` as the raw text of its tag;
  - `extra`: more elements, each `{ name, number, status, author?, d?, nodeName?, json? }`; `author` defaults to `ta`, `d` to `rule-<name>`, `nodeName` to `name`;
  - `inSet`: names whose element goes under a `Set` below the superset, joined by `IS_A_SUPERSET_OF`.
  - `addresses` is every element it made, so a caller can pass them to `seedFirmware`'s `list.nodes`.
- **`rulebookRows(ta = TA)`**: the twelve rows F3 answers over `seedRulebook(emptyState, { ta })`: `{ address, author, name, json }`, `json` the text of `ruleJson(rule)`.

## The harness

`test/helpers/operationsHarness.js`'s quiet read (story 93) is extended. When the statement's `handle` parameter ends in `:graph-rule` and the graph fake's rows for it are empty, it answers `rulebookRows(<the handle's middle part>)`. A scenario or spec with `rulebook: 'graph'` gets the fake's rows as they are. With `firmwareLoad: 'through-graph'` the read is the graph's and nothing is added.

A state with an installed-firmware list that doesn't name the default rows gets an empty rulebook, since the list decides. Such a suite seeds its rules with `seedRulebook` and names them in the list.

## Coverage

| Criterion | Tests |
|---|---|
| AC1 | RB1, RB2, RB3, RB9 |
| AC2 | RB4, RB5, RB6, RB7, RB8 |
| AC3 | RB10, RB11, RB12, CR5, CR6, CR9 |
| AC4 | RB13, RB14, RB15, CR1 to CR4 unchanged, BR10 |
| AC5 | RB16, RB17, LR1, LR2, LR3, LR6, LR7 |
| AC6 | LR4, LR8, RB16 |
| AC7 | RB18, RB19, RB20, RB21 |
| AC8 | GF3, RB22, RB23, GN7, GN8, GN14 |
| AC9 | FL1, FL6 |
| AC10 | RB24 |
| AC11 | RB25, the help suite |
| AC12 | RT1, RT2, RT3, RT4, FL6, RB24 |

## The reader loads the rulebook (new suite)

In-process tests delete the reader, `X`, `list-rules.js`, `check.js` and the files module from `require.cache`, set `TA_PUBKEY` to `TA`, and load the reader with `await reader.ensure(read, { now })`, where `read` runs `cypherGraphFake.js`'s `exec` over a state and records each statement and its parameters.

- **RB1** Before any load: `graphRules()` deep-equals `[]`, and `problems()` is `[]`.
- **RB2** Over `seedRulebook(G.emptyState())`: one `ensure` runs three statements. The third's parameters are `{ handle: H }`, and its text returns the four columns `address`, `author`, `name` and `json`. The first statement's text is F1's, unchanged: it returns `address`, `author`, `json` and no `name`. After the load `graphRules()` has twelve entries ordered by name. Each has `address` `39999:<TA>:rule-<name>`, the `number` and `status` of `RULES`, and `json` deep-equal to `ruleJson(rule)`. A second `ensure` at the same `now` runs no statement. Calling `graphRules()` runs none.
- **RB3** The answer is a copy or frozen: changing `graphRules()[0].json.graphRule.says`, or pushing onto the array, leaves the next `graphRules()` as it was (a throw on the change also passes).
- **RB9** With `TA_PUBKEY` unset and no key store: `ensure` runs no statement, `graphRules()` is `[]`, and `problems()` holds `no-assistant` alone. Over `G.emptyState()` with the key set: three statements, `graphRules()` is `[]`, and no problem names a rule.

## Which elements count (new suite)

- **RB4, no list.** Over `seedRulebook(state, { rules: ['set-has-a-parent'], extra: [{ name: 'their-rule', number: 40, status: 'enforced', author: OTHER }, { name: 'my-own-rule', number: 41, status: 'proposed' }], inSet: ['set-has-a-parent'] })`: `graphRules()` names `my-own-rule` and `set-has-a-parent`, in that order, and never `their-rule`. So an element in a set below the superset counts, the assistant's own extra element counts, and another author's doesn't. `problems()` names no rule.
- **RB5, with a list.** The same state plus `seedFirmware(state, { list: { version: '1.0.0', at: '2026-12-10T00:00:00.000Z', nodes: [<the address of set-has-a-parent's element>] } })`: `graphRules()` names `set-has-a-parent` alone. With the list naming `their-rule`'s address too, both are answered: the list decides, whoever signed.
- **RB6, an element elsewhere.** A node named `set-has-a-parent` with a rule's JSON, under another concept's superset and under no set of the graph-rule concept, is not answered.
- **RB7, unreadable.** `seedRulebook(state, { rules: ['set-has-a-parent', 'field-mark-allowed', 'concept-slug-unique'], change: { 'field-mark-allowed': { json: '{' }, 'concept-slug-unique': { json: '{"word":{}}' } }, extra: [{ name: 'offloaded', number: 50, status: 'enforced', json: 'lmdb:00000000-0000-4000-8000-00000000000a' }, { name: 'ghost', nodeName: '', number: 51, status: 'enforced', json: '[1]' }] })`, with the store holding `ruleJson({ number: 50, name: 'offloaded', status: 'enforced' })` at that key (`propertyGraph.js`'s `storeEntries`, and `TAPESTRY_LMDB_PATH` as that helper sets it): `field-mark-allowed` and `concept-slug-unique` are answered with `json`, `number` and `status` null, by their node's name. `offloaded` is answered with its number 50 and its JSON. `ghost` is left out. `problems()` holds three `unreadable-rule` entries, whose messages name the addresses of the three unreadable elements.
- **RB8, two with one name.** `extra` adds a second element named `set-has-a-parent` at `d: 'a-rule-first'` with `number: 99`. `graphRules()` holds one `set-has-a-parent`, the one whose address sorts lower (`39999:<TA>:a-rule-first`, number 99), and `problems()` holds one `duplicate-rule` whose message has both addresses.
- **RB8a, the node's name is the fallback only.** An element whose node is named `Shown Name` and whose JSON has `graphRule.name: 'real-name'` is answered as `real-name`.

## `rulebook()` (new suite, and three re-aimed tests)

- **RB10** After RB2's load, `X.rulebook()` deep-equals `RULES` sorted by name, each exactly `{ number, name, status }`. Before any load it is `[]`. After a later load over a state where `change` gives `set-has-a-parent` the number 60, with `now` moved 5,001 ms on, `X.rulebook()` has 60 for it: no copy is kept.
- **RB11** `X` has no `bookDir`, `bookItems` or `readBook`. Its source, comments stripped (`S.stripComments`), names neither `normalize/firmware` nor `readdirSync`.
- **RB12** In a child with the firmware folder empty and no load: `require('src/operations/catalog/lifecycle/_seed.js').leftOutOf(loadRules().rules, X.rulebook())` answers `[]` and doesn't throw. With one loaded rule given a scan and a name outside `SEED_RULES` (pass `[{ name: 'zed', scan() {} }]`), it answers one entry with `number: null`.
- **CR5** (`check-not-run.test.js`) is rewritten onto the reader: over a state with one readable rule (`good-rule`, 2, `enforced`) and one whose JSON is `{`, named `bad-rule`, `X.rulebook()` after a load is `[{ number: null, name: 'bad-rule', status: null }, { number: 2, name: 'good-rule', status: 'enforced' }]`; over `G.emptyState()` it is `[]`.
- **CR6** is rewritten: after a load over `seedRulebook(G.emptyState())`, `X.rulebook()`'s numbers, names and statuses are `rulebook.js`'s `entries()`' (status with its final full stop taken off, as LR1 does). This also holds the helper's `RULES` to `docs/GRAPH_RULES.md`.
- **CR9**'s child is rewritten: in place of swapping `firmware.firmwareDir`, it calls `X.rulebook()` before any load (`before`, 0), then loads the reader with a read that answers `rulebookRows(TA)` for the statement whose `handle` ends in `:graph-rule` and `[]` otherwise, then calls it again (`after`, 12). The rest of the child and its three assertions on `whole`, `unjudged` and `failed` stay. The first assertion's message says an empty book isn't kept.

## `rules check` (new suite)

Through the harness on the Cypher engine, caller `admin`, over `classThreadSeed.js`'s `ruleGraph()` state.

- **RB13** With `seedRulebook(state)` and `rulebook: 'graph'`: `GET /api/tapestry/rules/check?scope=graph&rules=set-has-a-parent&limit=200` answers 200. `notRun` has eleven entries, by number, each with the number `RULES` gives it; `property-has-one-parent` and `word-types-hold-concept-keys` are `not-asked`, `tapestry-key-unique` and `tapestry-link-names-a-node` are `no-code`, the other seven `no-scan`.
- **RB14** With `seedRulebook(state, { change: { 'set-has-a-parent': { graphRule: { number: 60 } } }, extra: [{ name: 'my-own-rule', number: 41, status: 'proposed' }] })` and `rulebook: 'graph'`: a call that names `word-types-hold-concept-keys` alone has `set-has-a-parent` in `notRun` with `number: 60`, last by number, and `my-own-rule` with `number: 41` and `why: 'no-code'`.
- **RB15** With `rulebook: 'graph'` and no rule seeded: the same call as RB13 answers 200 with the same `violations`; `notRun` holds exactly the rules the code holds less the one that ran, by name, each `number: null`; `complete` is false.
- **BR10** (`check-by-rule.test.js`): its child calls `X.rulebook()` with no load. It loads the reader first, as CR9's child does. Its assertions stay.
- **CR1 to CR4, CR7** and the other rules suites run unchanged over their own seeds: the harness's default rulebook gives them today's numbers and order.

## `rules list-rules` (new suite, and `list-rules.test.js`)

`list-rules.test.js`'s `graph()` and `mainRun()` keep their seed. Its scenarios run with `rulebook: 'graph'`. `FIELDS` loses `installed`. What its elements now mean:

| Element in `mainRun()` | Before | After |
|---|---|---|
| `relationship-type-allowed`, keys in reverse order | `same` | listed, words the file's |
| `tapestry-key-unique`, under the set | `same` | listed |
| `property-has-one-parent`, an `lmdb:` reference | `same` | listed, words read through the store |
| `word-types-hold-concept-keys`, `says` changed | `differs` | listed, `says` ends ` And one more word.` |
| `tapestry-link-names-a-node`, JSON `{` | `differs` | listed by name, `number` null and every word null |
| `missing`, no element (a `Set` of its name under `HAS_ELEMENT`, unsigned) | `missing` | not in the book: listed only if the code holds it, `number` null |
| `moved`, under the memo concept | `missing` | the same |
| `theirs`, by `OTHER` | `blocked` | the same |
| `both`, `OTHER`'s `{}` and the instance's own | `same` | listed once, the instance's own words |

The `Set` named like a rule carries no `pubkey`, so with no list it is not the assistant's. The builder checks that `propertyGraph.js`'s `eventless` writes none, and gives it `OTHER` if it does.

- **LR1** is re-aimed: `bookRead` is true. The rules with a number are the five readable ones that `mainRun()` seeds (`relationship-type-allowed`, `tapestry-key-unique`, `property-has-one-parent`, `word-types-hold-concept-keys` and `both`), by number, and for each the fields equal the seeded JSON's, `word-types-hold-concept-keys`' `says` with its added words. Each entry's keys are `FIELDS`, in order.
- **LR2, LR3** stay, over the rules that are listed. `NO_CODE`'s two are asserted only where the graph names them: `tapestry-key-unique` has `refuses: null`; `tapestry-link-names-a-node` is listed by name with `refuses: null` and no number.
- **LR4** is rewritten: no entry has an `installed` key; `missing`, `moved` and `theirs` are listed with `number: null` and `says: null` when the code holds a rule of that name, and are absent otherwise; the graph is unchanged and nothing was signed.
- **LR5** is rewritten: with `TA_PUBKEY` deleted from the child's environment, the answer is 200, `bookRead` is false, and `rules` are the code's rules by name with no number.
- **LR6** is rewritten onto the graph. `runOverBook` goes. Over `G.emptyState()` with `rulebook: 'graph'`: `bookRead` false, the code's rules by name, every word and `number` null, `refuses` a boolean. Over a state with five elements whose JSON is `{`, `null`, `[1]`, `7` and `{"word":{}}`, named `bad`, `none`, `list`, `number` and `no-rule`: `bookRead` false and five more rows, by those names. Adding `{ name: 'good', number: 1, status: 'enforced' }` with `graphRule.says: 'x'`: `bookRead` true, `good` has `says: 'x'` and number 1.
- **LR7** keeps its `listed` and `problemsOf` parts. `listed` is called as `listed({ book, loaded })`, with `book` written out as `[{ number: 2, name: 'b', status: 'retired', json: { graphRule: { name: 'b', number: 2, status: 'retired', says: 'x', kind: 7 } } }, { number: null, name: 'a', status: null, json: null }]`. The rows are `[2, 'b', 'retired', 'x', null, null, false, false]`, `[null, 'a', null, null, null, null, false, false]`, `[null, 'zed', null, null, null, true, true, true]` for `[number, name, status, says, kind, refuses, checked, repaired]`. Its `bookItems` and `readBook` assertions go.
- **LR8** stays, and adds: the result schema's rule item has no `installed` in `properties` or `required`.
- **RB16** (new suite) Over `seedRulebook(G.emptyState(), { change: { 'set-has-a-parent': { graphRule: { says: 'the owner changed this' } } } })` with `rulebook: 'graph'`: twelve rows by number 1 to 12; `set-has-a-parent`'s `says` is `the owner changed this`; every other rule's `says` is `<name> says`; no row has `installed`. The statement log holds no statement of the operation's own: with the default quiet load it is empty.
- **RB17** (new suite) In process, `list-rules.js`'s `run({})` with no load answers `bookRead: false` and the code's rules, and `require('src/operations/graph').read`, replaced with a function that throws, is never called.

## No firmware folder (new suite)

Each child runs with `S.childEnv(dir, { firmwareFolder: 'empty' })`.

- **RB18** `rules list-rules` over `seedRulebook(G.emptyState())` with `rulebook: 'graph'`: 200, and the whole answer deep-equals the same request's with the folder left as `firmware/active`.
- **RB19** `rules check?scope=graph&rules=set-has-a-parent&limit=200` over `ruleGraph()` plus `seedRulebook`: 200, `found` at least 3, and the whole answer deep-equals the run with `firmware/active`.
- **RB20** In a child: after requiring `X`, `list-rules.js` and `check.js`, loading the reader over a seeded state, and calling `X.rulebook()`, `X.inOrder([])` and `list-rules.js`'s `run({})`, no key of `require.cache` ends in `src/api/normalize/firmware.js` or `src/firmware/element-sync.js`.
- **RB21, what still fails.** `rules check?scope=graph&rules=property-has-one-parent&limit=200` over `propertyParentsGraph.js`'s `preparePropertyParents` graph answers 500, its message naming `manifest.json`. The test's own words say this is `isFirmware`'s read in `_concepts.js`, that it shows which lookup this story didn't move, and that the story that moves it turns the assertion over to 200.

## The fakes and the harness

- **GF3** (`graph-fake.test.js`, beside GF1) Over four states, `graphFake.js` and `cypherGraphFake.js` answer F3 with the same rows, compared as sets of rows: `G.emptyState()`; `seedRulebook(G.emptyState())`; the same with `inSet: ['set-has-a-parent']` and an `extra` by `OTHER`; and one where an element has no `json` tag (its row's `json` is null in both). F3's text is taken from the reader by recording the third statement of a load.
- **RB22** Through the harness with no `rulebook` option, over `ruleGraph()` with nothing seeded: `rules check?scope=graph&rules=set-has-a-parent` has eleven `notRun` entries with `RULES`' numbers, and the result's `reader.quietReads` is 3. With `rulebook: 'graph'` over the same state every `number` is null.
- **RB23** Through the harness with no `rulebook` option, over `seedRulebook(state, { rules: ['set-has-a-parent'], change: { 'set-has-a-parent': { graphRule: { number: 60 } } } })`: the graph's own rule answers, number 60, and the default twelve are not added.
- **GN7, GN8, GN14** (`names-from-reader.test.js`): the load's reads are three. GN7's log starts F1, F2, then a statement whose parameters are `{ handle: H }`. GN8 and its failure case count `quietReads === 3`. GN14's `export nostr` log holds three statements, and its `rules list-rules` log starts with the three.

## The list

- **FL1** `LISTED.length === 16`: `src/operations/catalog/rules/_rules.js`, `src/operations/catalog/rules/list-rules.js` and `src/operations/rules/relationship-type-allowed.js` are off it, and the requirers match. FL2 uses `list-rules.js` as its example of a listed file; it takes `src/api/property/index.js` in its place.
- **FL6** No file under `src/operations/catalog/rules/` or `src/operations/rules/` matches `normalize/firmware` or `/firmware/` followed by a file name of `src/firmware/` (`element-sync`, `target`, `install`, `graph-rules`), comments stripped.

(Added after the owner's ruling of 2026-12-11 on the ADR's Decision 7. As first planned, the list held 17 and FL6 held the files module inside `relationship-type-allowed.js`'s `firmwareTypes` and `declaredTypes`.)

## The protected rule (new suite, after the owner's ruling)

- **RT1** In a child with the firmware folder set to an empty one and no load: the rule answers `reserved-type` for each of the kernel's fourteen aliases, nothing for `CITES` (declared in `seedGraph()`'s state), `undeclared-type` for `NOPE`; `require.cache` holds neither the files module nor a file under `src/firmware/`.
- **RT2** Over `seedFirmware(state, { change: { CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } } })`: before a load `HOLDS` passes (declared, not reserved); after one it is `reserved-type`, and the declared types' walk names `[:HOLDS]`, not `[:HAS_ELEMENT]`. After a later load over a state whose alias is the kernel's, `HOLDS` is `undeclared-type`: no copy is kept.
- **RT3** With no assistant key the `undeclared-type` message names no address; with one it names `39998:<TA>:relationship-type`. The file, comments stripped, holds no `39998` and no `${ta}`, calls `conceptAddress(`, `relationshipTypes()` and `.rel()`, and names no `normalize/firmware`.
- **RT4** Through the harness with the firmware folder empty, over `seedGraph()`'s state: `graph add-relationship` with `CITES` answers 200; with `HAS_ELEMENT`, 409 `reserved-type`.
- **RB24** allows `relationship-type-allowed.js` in the diff, and holds its text from `module.exports = {` on (the refusals and every message) equal to the merge base's.

## The protected paths and the words

- **RB24** `git diff --name-only <the merge base with staging>` names no path under `src/firmware/`, `firmware/` or `src/operations/rules/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. Skipped with a note when the checkout has no `staging` ref. Read from the source too: `_rules.js`, `list-rules.js` and `check.js`, comments stripped, hold no text matching `39998:` or `` `${ ``-built addresses of the form `:graph-rule`; the reader is the one file under `src/lib/` and `src/operations/catalog/rules/` that holds the string `graph-rule` in code.
- **RB25** `rules list-rules`' description holds `graph-rule concept` and no `installed`, `firmware install would find` or `files of the firmware`. `rules check`'s description holds `graph-rule concept`. `docs/GRAPH_OPERATIONS_CATALOG.md`'s `list-rules` row holds no `installed` and no `from the firmware's files`.
- **The help suite** (`help-matches-answers.test.js`): its child loads the reader with `rulebookRows(TA)`, as CR9's does, before it reads `X.rulebook()`. Its assertions stay.

## Review round 1

Tests for the review's findings (`engineering-team/reviews/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.md`), all in the new suite:

- **RB7b** (finding 4) One more seed: an element whose `graphRule` has `name: ''`, `number: '7'` and `status: 3`, under a node named `'  spaced-rule  '`; one whose number is `7.5`; one whose `graphRule` is the string `'x'`. The first is answered as `spaced-rule`, trimmed, number and status null, its JSON kept; the second has number null; the third is unreadable, JSON null, and the one `unreadable-rule` names it.
- **RB14b** (finding 3) Over `preparePropertyParents`' graph with one set under nothing added, `rules check` for set-has-a-parent and property-has-one-parent answers set-has-a-parent's violations first; with set-has-a-parent numbered 60 in the graph, property-has-one-parent's come first.
- **RB22** (finding 6) gains a run with the scenario's own `rulebook: 'graph'`, which answers as the spec's.
- **RB26** (findings 1, 5 and 6) Through `runSeed` with the scenario's `rulebook: 'graph'` and a preload that records `inOrder` of the rules `judgeNodes` is given: `rules list-rules` first (the reader loads over a graph with no rulebook), then `lifecycle seed-firmware`, then `list-rules` and `rules check`. The install judges set-has-a-parent, property-has-one-parent, word-types-hold-concept-keys (6, 11, 12); `list-rules` answers `bookRead` true and twelve rules numbered 1 to 12; `check`'s `notRun` is numbered; the reader reports no rule problem.
- **RB27** (finding 2) With the load through the graph: over a graph unreachable from the first statement, `list-rules` answers 500 `failed`. After a good load and a pause past five seconds, over a graph that is then unreachable, it answers 500 `failed` too, not the older snapshot.
- **RB25** (findings 2 and 8) `list-rules`' description opens "Answers each rule of the rulebook the graph holds", and says it fails when the graph can't be read.

RB7b, RB14b and RB22's new run pass on the code as built: they close mutations the review found surviving (R8, R10, R11, R22, R23, H3) and hold X4 in the new suite. RB25, RB26 and RB27 fail until the fixes.

## What isn't tested here

- `rules check-brain` with no firmware folder. Its code doesn't change, and a finding's way on reaches `isFirmwareNode`, which reads the files until another story.
- F3 against a real Neo4j.
