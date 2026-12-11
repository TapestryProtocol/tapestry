# Test Plan: Story 123, Rule 10 reads firmware's enumerations

**Story:** `engineering-team/stories/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0122-firmware-enumerations-follow-their-source.md` (Decisions 1 to 5, Amendment 1)
**Date:** 2026-12-11

Stack-free. Two new suites, found by `test/operations.test.js` and runnable alone with `node`, and changes to four existing suites. No test diffs the branch against `origin/staging`; a test that did would break once the branch merged.

## The graphs

**LINKS**, for the rule-level suite. `test/helpers/enumerationGraph.js`'s `prepareEnumeration('schema-links', { bigSource: 60 })`, which makes no link, with these added by `EG.link(file, from, to, props)`, each an `ENUMERATES` into a JSON schema node (`ctx.schema.<concept>`), firmware's form:

| Link | From | Props | Covers |
|---|---|---|---|
| L1 | project's superset | `{ sourcePath: 'project.slug', destinationPath: 'bot.spare' }` | a path every element holds |
| L2 | person's superset | `{ sourcePath: 'person.callSign', destinationPath: 'bot.nickname' }` | a path no element holds: the stand-ins |
| L3 | fleet's superset (60 elements) | `{ sourcePath: 'fleet.slug', destinationPath: 'bot.pastProjects' }` | a list field; more than 50 allowed |
| L4 | cabin's superset, which holds no element | `{ sourcePath: 'cabin.slug', destinationPath: 'bot.flag' }` | no allowed value |
| L5 | person's superset | `{ sourcePath: 'person.slug', destinationPath: 'bot.team.deputy' }` | a nested destination |
| L6 | graph's superset | `{ sourcePath: 'conceptHeader.oKeys.singular', destinationPath: 'word.wordTypes' }` into word's schema | never read (Decision 3) |
| L7 | the flagship set (below project's superset) | `{ sourcePath: 'project.slug', destinationPath: 'bot.fromSet' }` | a set start, never read |
| L8 | project's superset | `{ sourcePath: 'project.slug' }`, no destinationPath, into tea house's schema | never read |
| L9 | project's superset | none, to `f.bot.project` (a property node) | `graph enumerate`'s form beside the new one |

Elements added by hand, as the helper adds project's, each with a json tag: to person, `nameless`, whose JSON is a word block alone (no section, so no slug); `garbled`, whose json tag is `{ not json`; `objectPath`, whose `person.callSign` is `{ "a": 1 }` and whose section slug is `object-path`; `numberPath`, whose `person.callSign` is the number `7`; and to project, `cacheDiffers`, the assistant's, whose json tag's `project.slug` is `from-the-tag` and whose tapestry-store entry says `from-the-cache`. Cabin is checked to hold no element (setup assertion); if the seed gives it one, use another seeded concept with none. The seed gives word no JSON schema node, so L6's is made by hand, an eventless `JSONSchema` node `IS_THE_JSON_SCHEMA_FOR` word's header.

The project elements' slugs, from their names: `infinite-harness`, `loom`, `owner-s-plan` (P.slugOf of "Owner's Plan"), `peer-hi-project`, `no-author-project`, `deep-project` (in flagship) count from the owner's point of view; `peer-lo-project`, `at-cutoff-project`, `unscored-project` and `admin-project` don't.

**LINKED**, `prepareLinked`, unchanged: its person-to-`bot.spare` link with `sourcePath: 'slug'` is now read. The existing EV suite runs over it.

**FRESH**, for the install suite. A first `lifecycle seed-firmware` run over a copy of `firmware/active` on an empty graph, in `test/helpers/seedFirmwareFixtures.js`'s `runSeed`, over `test/helpers/cypherEngine.js`, as `firmware-set-links.test.js`'s INSTALLED and `check-brain-set-links.test.js` build it. Requests through the real catalog, by the owner, follow the seed in the same run.

## Suite 1: `test/operations/rules/enumerated-value-allowed-schema-links.test.js` (new)

Calls the rule's `violations(items, read)` directly in a child with the TA and owner set (`graphOpsSuite.childEnv`), over LINKS through `graphFake`'s `readerOver`, as `enumerated-value-allowed.test.js` does, with a read that counts statements. Items are `{ concept: c.bot, json: EG.elementJson('bot', fields) }` unless said. Where a case needs `codes: true`, it calls `E.check` with the rule's first reads, as the brain copy does.

| Id | AC | Input | Expected |
|---|---|---|---|
| SL1 | AC1 | `spare: 'nope'` | one finding: `code` `value-not-allowed`, `field` `bot.spare`, `values` `['nope']`, `source` `{ concept: c.project, name: 'project', superset: sup.project }`, the item itself as `item`. The rule's one declared refusal is still `value-not-allowed` (400) |
| SL2 | AC1 | SL1's message | names `bot.spare`, `"nope"`, `project.slug`, project's name and tapestryKey, the counted slugs sorted (`deep-project`, `from-the-tag`, `infinite-harness`, `loom`, `no-author-project`, `owner-s-plan`, `peer-hi-project`), `graph list-elements`, `graph create-element`, `graph add-to-concept`, and ends `Nothing changed.`; holds no `tapestry:` |
| SL3 | AC2, AC3 | `spare: 'loom'`; `'deep-project'` (in a set below the superset); `'no-author-project'` | no finding for each |
| SL4 | AC2 | `spare: 'brand-new'`, then a project element `Brand New` added by hand to the state, then the same item | a finding, then none, with no other change |
| SL5 | AC5 | `spare: 'peer-lo-project'`; `'at-cutoff-project'`; `'admin-project'` | one finding each; with `codes: true`, `reasons` `['not-counted']`; the message says the elements holding it don't count from the owner's point of view |
| SL6 | AC3 | `pastProjects: ['vessel-000', 'nope', null, 'vessel-059']` | one finding, `field` `bot.pastProjects`, `values` `['nope']`; `pastProjects: []` and `pastProjects: [null]` give none |
| SL7 | AC3 | `spare: null`; no `spare` | none, and no source read (AC9) |
| SL8 | AC3 | `spare: 7`; `spare: true`; `spare: { "slug": "loom" }` | a finding each: only a string is allowed |
| SL9 | AC3 | `nickname: 'ada'`, `'grace'`, `'nameless'`'s name, `'garbled'`'s name, `'object-path'`, `'7'` | none: the slug stand-in, the name stand-in for no slug and for JSON that can't be read, an object at the path falls to the slug, a number at the path is its text |
| SL10 | AC3 | `nickname: 'Ada'` (ada's name, where she has a slug); `'[object Object]'`; `nickname: 7` | a finding each |
| SL11 | AC3 | `spare: 'from-the-tag'`; `spare: 'from-the-cache'` | none; a finding. The json tag is read, never the tapestry-store cache |
| SL12 | AC1 | `pastProjects: ['nope']` | the message lists the first 50 vessel slugs and says 10 more |
| SL13 | AC1 | `flag: 'anything'` | a finding whose message says cabin has no element that counts from the owner's point of view, so no value is allowed yet |
| SL14 | AC4 | `team: { deputy: 'nope' }`; `team: { deputy: 'ada' }` | a finding with `field` `bot.team.deputy`; none |
| SL15 | AC4 | `{ concept: c.word, json: { word: { slug: 'w', name: 'W', wordTypes: ['bogus'] } } }` | none: L6 isn't read |
| SL16 | AC4 | `fromSet: 'nope'` beside `spare: 'nope'` | one finding, on `bot.spare`: L7 isn't read, and the rule ran |
| SL17 | AC4 | an item for `teaHouse`, whose schema only L8 reaches, with `teaHouse.project: 'nope'` | none |
| SL18 | AC4 | `project: 'Loom'` (L9, the first form) beside `spare: 'nope'` | two findings: `bot.project` says `"Loom"` isn't a reference, `bot.spare` says no element holds `"nope"` |
| SL19 | AC9 | an item of `lamp`, which neither form reaches | no finding, after exactly two reads |
| SL20 | AC9 | one item and ten items, each holding `spare: 'nope'` and `nickname: 'nope'` | one finding per item and field, and the same number of reads as one item: each of project and person is read once |
| SL21 | AC9 | over a read `Sch.sharing` made, two calls of the rule's `violations` with SL20's items | the firmware-form fields read and each source read once across both calls; over a plain read, twice |
| SL22 | AC8 | `E.check` with `codes: true` over SL1's and SL5's items | `reasons` `['not-a-source-value']` and `['not-counted']` |

## Suite 2: `test/operations/graph/schema-links-on-a-fresh-install.test.js` (new)

Over FRESH, through the real catalog, by the owner.

| Id | AC | Requests after the seed | Expected |
|---|---|---|---|
| FI1 | AC1 | `graph create-element` of `graph` with JSON whose `graph.graphType` is `fooGraph` (the rest as graph's schema asks); of `relationship` with `relationshipType` `NOT_A_TYPE` | each 400 `value-not-allowed`, `rule` `enumerated-value-allowed`; the message names the field, the source (graph type; relationship type), its `sourcePath`, and lists the four graph types; no node and no change entry |
| FI2 | AC2 | the same with `tapestry` and `IS_A_SUPERSET_OF` | neither refused by rule 10 (each answers as create-element does with fitting JSON) |
| FI3 | AC2 | `relationship` with `MENTORS`; then `graph create-element` of `relationship type` with `relationshipType.alias` `MENTORS`; then `relationship` with `MENTORS` again | refused 400 `value-not-allowed`; made; made. The new relationship type has no tapestry-store entry, so this also holds AC3's json-tag read |
| FI4 | AC6 | `graph add-to-concept` of an own node to `relationship` with `relationshipType` `NOT_A_TYPE` and `tolerate: true` | added; `tolerated` holds one entry, rule `enumerated-value-allowed`, code `value-not-allowed`, problem path `relationship.relationshipType`; the change entry holds a `misfit-tolerated` change |
| FI5 | AC7 | `graph list-misfits` with no concept, limit 200, then with `concept` dog's header | with none: under `firmware`, Rover is a misfit whose findings hold one rule 10 finding, path `dog.breed`, naming `goldenRetriever`; no other firmware node has a rule 10 finding; the top-level list holds no rule 10 finding. With dog: Rover, the same finding |
| FI6 | AC7 | `graph describe-node` of Rover | its `dog` concept says `fits: false`, with a problem at `dog.breed` from rule 10 |
| FI7 | AC8 | `rules check-brain` with `rules` `['enumerated-value-allowed']`, every page, in a child over the cypher engine as `check-brain-set-links.test.js` runs it | one violation: Rover, `key` `dog.breed`, `reasons` `['not-a-source-value']`, a way on naming a firmware release; `notJudged` holds `{ rule: 'enumerated-value-allowed', why: 'no-json', count: 22 }` |

## Changes to existing suites

| Suite | Change | Why |
|---|---|---|
| `test/operations/rules/enumerated-value-allowed.test.js` | EV12 turns over: `firmwareEdge`'s `spare: 'anything at all'` gives one finding on `bot.spare`, since LINKED's link from person with `sourcePath: 'slug'` allows ada's, grace's and wanderer's section slugs (stand-ins). EV11's "after one read" becomes two. The header's EV12 and EV11 lines follow. EV15's regexes are kept and still pass on the new entry; EV16 passes once the element is made again (the story's Rulings, item 1) | Decision 1 |
| `test/operations/rules/check-brain-set-links.test.js` | BS3: `enumerated-value-allowed` joins `READS_THEM`; it lists every set-link node, finds nothing on them, and counts each `no-json`, as word-types-hold-concept-keys does. BS2 keeps its assertions; its findings now include Rover's | relationship is now an enumerated concept |
| `test/operations/graph/one-judge-a-call.test.js` | OJ19 (new): with no concept, a concept's firmware-form fields are read once a call, and each source once a call, over the shared read. The new reads must not match the suite's markers for a schema read (`(js:JSONSchema)` with `jt.value AS json`) or a fields read (FIELDS' first line), so OJ1 to OJ4 keep their counts | AC9 |
| `test/operations/rules/check-brain.test.js` | CB40: `firmwareEdge` leaves the list of cases with no finding, and gives one finding at `bot.spare`, reason `not-a-source-value`; the guard-agreement check already holds it. Found at Phase 3: the suite runs over LINKED, whose firmware-form link EV12 turns over | Decision 1 |
| `test/operations/graph/rules-7-10-check-fields.test.js` | none expected: RC2's and RC6's sentences are kept in the new entry, and RC4 passes once the element is made again | AC10 |

Run untouched for AC12: `create-element.test.js`, `update-node.test.js`, `update-node-beside.test.js`, `add-to-concept.test.js`, `add-to-concept-tolerate.test.js`, `enumerate.test.js`, `unenumerate.test.js`, `describe-concept.test.js`, `describe-node-fits.test.js`, `list-misfits.test.js`, `list-misfits-whole-graph.test.js`, `check-brain.test.js` (but for CB40's one case, above), `firmware-set-links.test.js`, `core-nodes-graph-slug.test.js`, `help-matches-answers.test.js`, `catalog-counts.test.js`, `graph-fake.test.js`, `failure-answers-scan.test.js` and the seed-firmware suites. If `help-matches-answers.test.js` reads check-brain's paragraph for rule 10, it follows the new words in the same commit as the code.

## Edge cases

- [x] A firmware-form link whose source superset has no concept header: the finding's `source.concept` and `name` are null, and the message names the superset by key, as the first form does. (SL27)
- [x] Two links into one field from two sources: judged at each, one finding per link (as the first form's Decision 7). (SL28)
- [x] A loop of `IS_A_SUPERSET_OF` under a source: the read ends and gives each element once (ADR 0102). (`loops-sweep.test.js` SW10b)
- [x] An element of the source made by the same step: not counted, since the allowed values are read before the step writes (SL4's first case: `brand-new` is refused while no element gives it). In a `graph batch`, an element an earlier step made gives a value to a later step, and a step whose value only a later step would give is refused, with nothing written. (FI8)
- [x] `graph update-node` that leaves a firmware-form field as it was, holding a value no longer allowed: refused, as the first form refuses an old reference (rule 10 judges the JSON a write would store). (FI9: Mentor Link's MENTORS, once the mentors type's alias is ADVISES)

## Test infrastructure

- Node's runner through `npm test`; read the verdict with `npm run gate:status`.
- `test/helpers/graphFake.js` and `pathCypherFake.js` already run relationship variables, `r.prop` and `<>`; the new reads stay inside the subset the fake lists (no `UNION`, no `CALL`, no arithmetic, no map literal). If a read needs more, the fake grows in this story's test commit, with a case in `graph-fake.test.js`.
- Each suite runs in its own temporary folders; nothing reads or writes `~/.tapestry/lmdb`.
- No firmware install on a stack: FRESH is the harness's.

## Mutation targets for the review

1. Drop the `word.wordTypes` exclusion: SL15.
2. Read the superset's `HAS_ELEMENT` alone, without `IS_A_SUPERSET_OF*0..`: SL3 (`deep-project`).
3. Drop the trust test: SL5.
4. Read the tapestry-store cache for an element's JSON: SL11, FI3.
5. `String(v)` for an object or list at `sourcePath`: SL9 (`object-path`), SL10 (`[object Object]`).
6. Compare with `==` or `String(value)`: SL8, SL10 (`nickname: 7`).
7. Read a link that starts at a set, or one with no `destinationPath`: SL16, SL17.
8. Read each source once per item or per value: SL20. Keep nothing in the shared store: SL21, OJ19.
9. A finding with another code or status, or without `Nothing changed.`: SL1, SL2, FI4 (tolerate strips the sentence).
10. Skip a link whose source has no element: SL13, FI5, FI7.
11. The brain copy's `ENUMERATED` left at property nodes: FI7, BS3.
12. A reason code other than `not-a-source-value` or `not-counted`: SL22, FI7.

## Verification

The new tests fail on `9bd3c5e20`: rule 10 reads no link into a JSON schema node, so every SL row that expects a finding gives none, FI1 and FI3's first call are made, FI5 and FI7 report no rule 10 finding, and EV12's new form fails. Confirmed at the Phase 3 commit:

```
operations: rule enumerated-value-allowed, firmware's form of the link: 5 passed, 17 failed, 0 skipped
  (SL3, SL7, SL9, SL15, SL17 pass: each expects no finding; SL22 fails with E.schemaFieldsOf is not a function)
operations: rule 10 on a fresh install, firmware's enumerations: 1 passed, 6 failed, 0 skipped
  (FI2 passes: both values are made today; FI1 fooGraph is made, 200)
operations: rule enumerated-value-allowed: 15 passed, 2 failed (EV11 reads 1, EV12 no finding)
operations: rules check-brain on a fresh install, and the nodes for firmware's set links: 4 passed, 1 failed (BS3)
operations: graph list-misfits, one schema judge a call: 18 passed, 1 failed (OJ19: no finding at bot.spare)
```
