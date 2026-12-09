# Test Plan: Story 67, each operation's help says what its answer holds

**Story:** `engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.md`
**Date:** 2026-12-09

Stack-free, in two suites found by `test/operations.test.js`.

No suite walked every declaration's help before this one: `test/operations.test.js`'s L1 loads the catalog and checks only that it loads, and its D tests read /docs for one operation. So the walk is a new suite, `test/operations/help-matches-answers.test.js`. One child process, with every service endpoint dead and its own HOME, loads the repo's catalog as the routes load it, and builds the concept `graph create-concept` makes for one name with `_concepts.js`'s `conceptNodes`; it prints the declarations' texts and schemas, that concept's JSON schema and `brain-rules/index.js`'s list, and every test reads those. The help is what `--help` shows: the summary, the description and the result's description.

The `input` of `invalid-fields` is tested in `test/operations/graph/create-element.test.js`, over its REF run and its run of story 19's refusals, which already hold every case.

| Criterion | Tests |
|---|---|
| AC1 | **HM1** for every operation, each array at the top of its declared answer is named in its help by its key, as a whole word. **HM4** no text of `rules check`, `check-brain`, `repair` or `list-rules` (summary, description, result description, refusals, inputs, and every description in the result's schema, `_rules.js`'s shared item included) says "finding"; `check` and `check-brain` name `` `violations` `` in their description and their result description, and `found` counts violations. **HM5** `graph describe-concept`'s description ties each set's element count to `` `links` ``, and its answer's key is still `links` |
| AC2 | **HM2** every shape in braces in a help (`{ a, b: x }`; braces holding quotes or brackets are code and skipped) names only keys its declared answer has, at any depth; at least 15 shapes are read; `lifecycle upload-backup` declares `offlineMs` as an integer |
| AC3 | **CE60** rex, gadget-many, gadget-missing, beagle-missing, beagle-type and survey: `invalid-fields` with `input` `fields` and `rule` as before; fido, whose problem is `word.wordTypes`: no `input`; three `no-schema` cases: no `input`; three `bad-fields` cases: `input` `fields` as before; story 19's `value-not-allowed`: no `input`; its `both`, refused by rule 4 first: `input` `fields`. The declaration's description says `invalid-fields` names `fields` in `input` |
| AC4 | **HM6** the schema `conceptNodes` makes requires the concept's key alone, and its section requires `name`, `slug` and `description`, each text, with `name` and `slug` in `x-tapestry.unique`; one paragraph of `graph create-concept`'s description says the section is under the concept's key, names each required field and that each is text, names the unique ones and the mark, and says `graph create-element`'s `fields` must give a `description`; the help names `graph add-property` and `graph set-schema` |
| AC5 | **HM3** no paragraph of any operation's description is over 400 words. **HM7** every paragraph of `rules check-brain`'s description is at most 200 words; one begins "What it takes" and names each input; one begins "What it answers" and names each key of the answer; one begins "The rules" and names all 15; one begins "Each violation" and names `violations`; each built rule has a paragraph beginning with its id (R0 to R9) or name (the three kept entries); `notJudged`, `notRun` and `complete` each begin one, and one begins "Paging". **CB15** and **CB66** in `check-brain.test.js`, unchanged, hold that the description still says each word and code it said, and what `--takeAll` also does |
| AC6 | The suites above; `test/external-cli.test.js`, unchanged, holds the skill and the CLI in step; the CLI and the skill are not changed |

Not covered here: a live instance. Nothing in this story changes what an operation reads or writes.
