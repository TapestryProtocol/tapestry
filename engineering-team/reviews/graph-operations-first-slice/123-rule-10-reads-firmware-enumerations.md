# Review: Story 123, Rule 10 reads firmware's enumerations

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff 9bd3c5e20..90cc9c356` (the story's five commits: `6d4e5a575` the design, `4499e29bc` the rulings, `5d465ad8d` the tests, `75eb826f5` the code, `90cc9c356` the loops sweep and the Source field).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] The two new suites: `enumerated-value-allowed-schema-links.test.js` 22 passed, `schema-links-on-a-fresh-install.test.js` 7 passed. The changed suites: `enumerated-value-allowed` 17, `check-brain-set-links` 5, `one-judge-a-call` 19, `check-brain` 66, `loops-sweep` 28, all passed. `rules-7-10-check-fields` 6 passed.
- [x] AC12's untouched suites, all passing: `create-element` 41, `update-node` 46, `update-node-beside` 27, `add-to-concept` 60, `add-to-concept-tolerate` 19, `enumerate` 31, `unenumerate` 17, `describe-concept` 21, `describe-node-fits` 14, `list-misfits` 25, `list-misfits-whole-graph` 33, `firmware-set-links` 17, `core-nodes-graph-slug` 12, `help-matches-answers` 23, `catalog-counts` 15, `graph-fake` 37, `failure-answers-scan` 31, `graph-rules-builder` 26.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current", exit 0. `firmware/active` links to `versions/v1.0.0`, so the committed element is byte for byte what the generator makes from the new entry and the rule's `summary` and `refusals`.
- [x] Protected paths. Among `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `lifecycle/_seed.js`, the diff names three files: `src/operations/rules/enumerated-value-allowed.js`, `docs/GRAPH_RULES.md` (rule 10's entry alone) and `firmware/versions/v1.0.0/concepts/graph-rule/elements/enumerated-value-allowed.json`. Nothing under `src/firmware/` and no `_seed.js`.
- [x] 41 mutations, each one exact replacement in the worktree, the suites run in order until one failed, then `git checkout -- <file>`. `git status` was clean after each and at the end, and `~/.tapestry/lmdb` didn't exist after any run. Section Mutations lists them.
- [x] Two probes outside the suites, over the same harness as FI (a first seed-firmware run, then requests through the real catalog). The findings that use them name them.
- [x] The prose scanner (llm-tic-taxonomy, core and nonfiction patterns) over the story, ADR 0122's Amendment 1 and rule 10's rulebook entry. Every hit is literal: the story template's bold lead-ins, code spans with underscores (`IS_A_SUPERSET_OF`), `--check`, `tapestry:` keys, "carrying" for a link's properties, the book's slug `graph-operations-first-slice`, and "a field linked to it", where the field is linked. No tic to fix.
- [ ] Nothing was run against Neo4j, as the story's Out of scope says.

## Spec and ADR adherence

- [x] **AC1.** FI1 holds both refusals on a fresh install: 400 `value-not-allowed`, rule `enumerated-value-allowed`, the field by its `destinationPath`, the source by name and tapestryKey, its `sourcePath`, the four graph types, "Nothing changed." and nothing written. The rule still runs after rule 7 (`create-element.js:190`, unchanged). M31 (status 409) and M26 (no "Nothing changed.") killed.
- [x] **AC2.** FI3 holds MENTORS refused, then made once the relationship type exists. Probe 1: a `graph batch` whose first step makes a relationship type with alias `COACHES` and whose second makes a relationship with that type answers 200; the reverse order is refused at step 0. A step sees the elements the steps before it made, since no write uses `Sch.sharing`'s store.
- [ ] **AC3.** Every element's value, the stand-ins, the json tag over the cache and the trust test are held (M7, M10 to M14, M20, M42 killed). Four parts of the criterion have no test: the depth of the walk (finding 1), the sections kept beside a source element (finding 2), a value given by a counted and an uncounted element at once (finding 3), and an empty string at `sourcePath` (finding 4).
- [x] **AC4.** `word.wordTypes`, a link from a set and a link with no `destinationPath` aren't read (M1, M3 killed); both forms in one call (SL18). A link with no `sourcePath` gives the stand-ins (M30 killed).
- [x] **AC5.** `not-counted`, with its sentence (M7, M21 killed).
- [x] **AC6.** FI4, and probe 1: `graph update-node` with `tolerate: true` and relationshipType `NOPE_TYPE` answers `updated` with one tolerated finding of rule 10. Without `tolerate` it is refused 400 `value-not-allowed`; with the number 7 it is refused `invalid-fields` by rule 7 first.
- [x] **AC7.** FI5 and FI6. M32 (the guard returns before the firmware-form fields) killed by FI1, FI3 to FI6.
- [x] **AC8.** FI7 and BS3. M35 to M38 (the brain copy's four touch points) killed by FI7. Its paragraph in `check-brain.js:78` says what it reads.
- [x] **AC9.** SL19 to SL21 and OJ19 hold the two reads, one source read a call, and the shared store (M22 to M24, M39 killed). The store lives for one `graph list-misfits` or `graph describe-node` call, which writes nothing, so nothing in it can go stale within the call, and no call reuses another's (ADR 0091 Decision 5).
- [x] **AC10.** Says, Refuses or reports, Check and Enforced by name both forms; `rules-7-10-check-fields` passes, so story 97's sentences stand. The Source field is unchanged, as build note 5 says.
- [x] **AC11.** ADR 0122 is Accepted with Amendment 1.
- [x] **AC12.** The protected-path check above; `enumeratedFieldsOf` is untouched, so `graph enumerate`, `graph describe-concept` and `_removal.js` read the first form alone; the untouched suites pass.
- [x] **Repo rules.** No person's name and no Loom id in the added lines outside `docs/loom/A10.82.md`, nor in the five commit messages ("docs/loom note" names a path). The new refusal words are a rule's refusal, built by `say` as the first form's are; no answer carries an error's message, so `src/lib/answer-failure.js` has nothing to take. No test diffs the branch against `origin/staging`.

## Findings

### Blocking

None. Each criterion is built and holds on a fresh install. The gaps below are tests the plan or the ADR promised and the suites don't hold.

### Non-blocking

1. **Medium. The unbounded walk has no test: a walk one set deep passes every suite.** `_enumerations.js:212`; ADR 0122 Amendment 1, item 2; AC3. Item 2 changes Decision 2's `*0..10` to `*0..` so that no element is hidden by depth, but the deepest element any suite reads, `deep-project`, sits one set below project's superset (`enumerationGraph.js:268-270`). M6b (`*0..1`) survives all thirteen suites, and so would `*0..10`. Fix, tests first: LINKS gains an element of project two sets below flagship (flagship, then a set under it, then one under that); SL3 holds its slug allowed.

2. **Medium. The sections kept beside a source element are read and no test says so.** `_enumerations.js:419`; AC3 ("with this instance's sections kept beside it laid over"); Amendment 1, item 1. M15 returns the json tag alone and every suite passes. Fix, tests first: LINKS gains a person element of another author whose json tag's `person.slug` is `theirs` and whose `tapestryOwnSections` gives `person.slug` `kept-beside`; SL9 holds `kept-beside` allowed for `bot.team.deputy` (L5, `person.slug`) and `theirs` refused.

3. **Low. A value given by a counted element and an uncounted one isn't tested, in either order.** `_enumerations.js:448`, `:406`. M8 (the last element giving a value decides whether it counts) and M9 (the last of two rows for one element decides) survive. Today's code is right: a value counts when any counted element gives it. Fix: SL5 gains a value two project elements give, one counted and one not, made in both orders of key, allowed both times; and an element of an author with two `NostrUser` nodes, one above the cutoff, counted.

4. **Low. AC3 and the ADR say a string at `sourcePath` is the value; the code skips an empty one, and no test holds either.** `_enumerations.js:423`, `:433`; story AC3 (line 42); ADR 0122 Amendment 1, item 3. The code's comment says "a string other than ''", and an element whose `sourcePath` holds `''` gives its slug. M16, which makes `''` the value, survives. The code's choice is the better one (an empty value would allow `''`). Fix: AC3 and item 3 say "a string that isn't empty", and SL9 gains an element whose `person.callSign` is `''`, giving its slug.

5. **Low. Four of the test plan's five edge cases have no test, and none is ticked.** Test plan lines 90-94. The loop (line 92) is SW10b. A source superset with no concept header (line 90), two links into one field (91), an element of the source made in the same write (93), and `graph update-node` leaving a firmware-form field holding a value no longer allowed (94) are not run by any suite. Probe 1 adds a case line 93 doesn't name: within `graph batch`, an element an earlier step made does count for a later step. Fix: SL cases for lines 90 and 91 (the finding's `source` nulls and the message naming the superset; two findings on one field, one per link); an FI case for line 94; line 93 reworded to "made by the same step" with a batch case beside it; tick line 92 with SW10b.

6. **Low. Check-brain's scan lists word's elements if the `word.wordTypes` test is dropped, and nothing notices.** `brain-rules/enumerated-value-allowed.js:126`. M34 lets `ENUMERATED` keep the concept the word-types link reaches; word has no field rule 10 reads, so nothing is judged and no answer changes, but the scan then pages through every node word reaches. Fix: BS3 or FI7 holds that rule 10's scan over a fresh install lists relationship's 22 set-link nodes and Rover's concept's elements, and no node of word alone, by the count of items it checked.

7. **Low. A comment in `_misfits.js` now says the wrong thing.** `_misfits.js:72-73` says rule 10 "reads its values and the owner's point of view each batch, as before". With this story the firmware-form sources are kept in the call's store (`sourceElements`) and read once a call. Fix: one clause: "rule 10 reads graph enumerate's references and the owner's point of view each batch, and each firmware-form source once a call".

8. **Low. The rulebook's Check field names today's state of one firmware release.** `docs/GRAPH_RULES.md:163`, "On a fresh install of firmware v1.0.0 it reports one value, Rover's `dog.breed` …". The sentence goes into firmware's graph-rule element, and the release that gives dog breed its elements makes it untrue, so that release must remember to rewrite rule 10's entry too. Fix, optional: keep the sentence in the story and ADR (Amendment 1, item 10, already holds it) and take it out of the entry, regenerating the one cleared file; or leave it and add the entry to the story's Follow-up.

### Left

1. **M2, an empty `destinationPath` read.** Its path is `['']`; no item holds a key `''` under an object, so nothing is judged and no answer changes.
2. **M40, the source's cache key without the point of view.** Rule 10 always judges from the owner's point of view, so one store never holds two.
3. **M41b, the source read without `DISTINCT`.** `sourceElementsRead` keeps each key once, so the answer is the same.
4. **Rover can't be fixed by update-node.** Probe 2: `graph update-node` of Rover, with a description or with `fields`, is refused 409 `firmware-node` before rule 10 runs. The finding stays until a firmware release, as Rulings item 2 says.
5. **The stopgap.** Each check reads every element of each source it needs (`SOURCE_ELEMENTS`, an unbounded walk, then `DISTINCT`). Amendment 1, item 12 names it and what replaces it.

## Mutations

Ids M1 to M42 and M4b to M41b. Each ran against the suites in this order, stopping at the first that failed: `enumerated-value-allowed-schema-links` (SL), `enumerated-value-allowed` (EV), `schema-links-on-a-fresh-install` (FI), `check-brain-set-links` (BS), `check-brain` (CB), `one-judge-a-call` (OJ), `loops-sweep` (SW), `rules-7-10-check-fields` (RC), `graph-rules-builder` (GB), then `help-matches-answers`, `list-misfits-whole-graph`, `add-to-concept-tolerate` and `describe-node-fits`. A survivor passed all thirteen. Six first tries matched two places (the first form's read and check share the text) and ran again with a longer anchor (M4b, M5b, M6b, M17b, M18b, M41b); M25 was a placeholder and didn't run.

41 runs, 32 killed and 9 survived.

| Id | File | The change | Result | First tests that failed |
|---|---|---|---|---|
| M1 | `_enumerations.js` | `word.wordTypes` read | killed | SL15 |
| M2 | `_enumerations.js` | an empty `destinationPath` read | survived | Left 1 |
| M3 | `_enumerations.js` | a link from a set read | killed | SL16 |
| M4b | `_enumerations.js` | the superset's `HAS_ELEMENT` alone | killed | SL2, SL3 |
| M5b | `_enumerations.js` | the walk from depth 1 | killed | SL2 to SL6, SL9 |
| M6b | `_enumerations.js` | the walk to depth 1 only | survived | finding 1 |
| M7 | `_enumerations.js` | the trust test dropped | killed | SL2, SL5, SL22 |
| M8 | `_enumerations.js` | a value counts by the last element giving it | survived | finding 3 |
| M9 | `_enumerations.js` | two rows of one element: the last decides | survived | finding 3 |
| M10 | `_enumerations.js` | a number at `sourcePath` not its text | killed | SL9 |
| M11 | `_enumerations.js` | `String(v)` of an object or list | killed | SL9, SL10 |
| M12 | `_enumerations.js` | the slug stand-in dropped | killed | SL9, SL10 |
| M13 | `_enumerations.js` | `word` and `graphContext` not skipped | killed | SL9 |
| M14 | `_enumerations.js` | the name stand-in dropped | killed | SL9 |
| M15 | `_enumerations.js` | sections kept beside not laid over | survived | finding 2 |
| M16 | `_enumerations.js` | `''` at `sourcePath` is a value | survived | finding 4 |
| M17b | `_enumerations.js` | a list judged whole | killed | SL6, SL12 |
| M18b | `_enumerations.js` | a `null` list item judged | killed | SL6 |
| M19 | `_enumerations.js` | a `null` field judged | killed | SL7 |
| M20 | `_enumerations.js` | compared as `String(value)` | killed | SL10 |
| M21 | `_enumerations.js` | the two reason codes swapped | killed | SL5, SL22 |
| M22 | `_enumerations.js` | sources not kept in the shared store | killed | SL21 |
| M23 | `_enumerations.js` | firmware-form fields not kept in the shared store | killed | SL21 |
| M24 | `_enumerations.js` | each source read per item and field | killed | SL20, SL21 |
| M26 | `_enumerations.js` | "Nothing changed." dropped | killed | SL2 |
| M27 | `_enumerations.js` | the allowed list 51 long | killed | SL12 |
| M28 | `_enumerations.js` | uncounted values listed as allowed | killed | SL2 |
| M29 | `_enumerations.js` | a source with no element skipped | killed | SL13 |
| M30 | `_enumerations.js` | `sourcePath` ignored | killed | SL2, SL9, SL18 |
| M31 | `rules/enumerated-value-allowed.js` | the refusal 409 | killed | SL1 |
| M32 | `rules/enumerated-value-allowed.js` | early return on the first form's fields alone | killed | FI1, FI3 to FI6 |
| M33 | `rules/enumerated-value-allowed.js` | no firmware-form fields passed to the check | killed | SL1, SL2, SL4 to SL6, SL8 |
| M34 | `brain-rules/enumerated-value-allowed.js` | word listed through `word.wordTypes` | survived | finding 6 |
| M35 | `brain-rules/enumerated-value-allowed.js` | `ENUMERATED` left at property nodes | killed | FI7 |
| M36 | `brain-rules/enumerated-value-allowed.js` | the check without firmware-form fields | killed | FI7 |
| M37 | `brain-rules/enumerated-value-allowed.js` | `fieldsAt` ignores firmware-form fields | killed | FI7 |
| M38 | `brain-rules/enumerated-value-allowed.js` | no way on for `not-a-source-value` | killed | FI7 |
| M39 | `_schemas.js` | `sharing` keeps no firmware-form store | killed | SL21 |
| M40 | `_enumerations.js` | the source's cache key without the point of view | survived | Left 2 |
| M41b | `_enumerations.js` | the source read without `DISTINCT` | survived | Left 3 |
| M42 | `_enumerations.js` | the json tag never read | killed | SL2 to SL6, SL9 |

Of the 9 survivors, three change no answer (M2, M40, M41b) and six want a test: M6b (finding 1), M15 (finding 2), M8 and M9 (finding 3), M16 (finding 4), M34 (finding 6).

## Verdict

**PASS WITH FIXES**

Rule 10 reads firmware's form beside graph enumerate's, refuses and reports as the twelve criteria say, and on a fresh install reports Rover's `dog.breed` and nothing else. The one generated firmware file is what the generator makes, and no other protected file changed. A batch sees the elements its earlier steps made, and the shared store lives for one read-only call.

Before the story is Done:

- Finding 1: a test of an element two sets below the source's superset.
- Finding 2: a test of a source element's section kept beside it.

Findings 3 to 8 are tests, a word in AC3 and the ADR, a comment and a line of the rulebook. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once findings 1 and 2 are closed.
