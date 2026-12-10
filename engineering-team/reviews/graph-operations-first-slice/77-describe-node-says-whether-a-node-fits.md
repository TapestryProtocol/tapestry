# Review: Story 77, `graph describe-node` says whether the node fits each of its concepts

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging..9e3b54225` (four commits: the failing tests, `judgePairs`, the read's four fields, and the suite's `run` export). The review began on `5cb2931e4`, whose `src/`, `docs/` and `engineering-team/` are the same; only the last four lines of the new suite differ.

## Quality gates

- [ ] `npm test` and `node test/operations.test.js`: not run here. The coordinator runs the whole of it, and the pull request's CI runs `npm test`.
- [x] `test/operations/graph/describe-node-fits.test.js`: 11 passed, 0 failed. `describe-node.test.js`: 18 passed. `list-misfits.test.js`: 25 passed. Run on a copy of `9e3b54225`.
- [x] `describe-node-agent-through-cli.test.js`: 2 passed. `list-misfits-agent-through-cli.test.js`: 1 passed. `test/operations/catalog-counts.test.js`: 15 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] Tests first: on a copy of the first commit, `ab563434c`, the new suite fails 11 of 11 and `describe-node.test.js` passes 18.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0077, ADR 0072's Question 4, ADR dlist-watchlist/0003, ADR 0066, and the code the judge calls: `nodesWithJson`, `jsonFrom`, `jsonRead`, `keptIn`, `findingsOf`, `toleratedOf`, `judge`, `schemaOf`, `compile`, `problemOf`, the rules `element-fits-schema` and `enumerated-value-allowed`, `enumeratedFieldsOf`, `check`, `resolvePov`, `conceptsOf` and `list-misfits.js`.
- [x] 122 mutation runs, one at a time, on two copies of `HEAD` in a scratch folder (`git archive`), each file put back after its run and compared with `HEAD` at the end. The worktree was never changed. Section Mutations lists them.
- [x] Five probes outside the suites, on the suites' own two graphs saved once and read by a copy of `origin/staging` and a copy of `HEAD`:
  1. `graph list-misfits` on every header and five sets, from both points of view, whole and one element a page, and the walk called directly on each: 605 calls.
  2. `graph describe-node` on every node that isn't a tag and on 60 tags, from both points of view: 2,046 answers, each checked against the declared result, with its reads counted.
  3. Every verdict of probe 2 compared with probe 1's lists, both ways.
  4. Fifteen nodes made by hand on the first graph, under 15 concepts with odd schemas and 60 plain ones, each described and each concept listed (the ACs and the findings below name them).
  5. Fifty of the seed's schemas compiled, timed.
- [x] `~/.tapestry/lmdb` doesn't exist after the runs. `git status` in the worktree is clean but for this file.
- [ ] Nothing was run against Neo4j, and no Docker. The reads counted are the fake's.

## Spec and ADR adherence

- [x] **AC1, a verdict for each concept.** Every concept entry of the 2,046 answers has the six fields and validates. `fits` true has no problems and a null `problem`; false has one to five and `problemsMore`; null has a `problem`. Rule 7's problems come before rule 10's (DF6; M14 and D26 killed). Five are listed and the rest counted (D01, D02, D07, D08, D09 killed). What one problem holds is not cut (finding 1).
- [x] **AC2, two concepts, one link.** DF3 and DF4 make `pet dog` under `pet` through the real writes and hold both verdicts before and after `graph add-to-concept`.
- [x] **AC3, it agrees with `graph list-misfits`.** Probe 3: 218 node and concept pairs on the first graph and 260 on the second, from each point of view, with no disagreement. A misfit has the list's problems in the list's order, a node the list names `no-json` or `unreadable-json` has its words, a concept the list refuses `no-schema` has the refusal's words (237 pairs), and a node the list passes over is `fits: true`. Every element a list names has that concept among its `concepts`. The hand-made cases agree too:
  - a node that lacks only graphContext: true here, passed over there;
  - a graphContext of the wrong type: false here, a misfit there;
  - a node that carries the install record, under a schema that takes no other field: true, where the same JSON without the record on the node has two problems, in both reads;
  - another author's node with no section beside, a tag given a `HAS_ELEMENT`, and a concept header and a superset made elements: each the same in both reads;
  - a header that is only a `ListHeader`: judged by both.

  A node the point of view leaves out is judged here and not listed there (finding 4).
- [x] **AC4, one judge.** `describe-node.js` reaches the JSON and the rules through `judgePairs` alone, once a call (DF8, DF10). `judgeChunk` is `judgePairs` with one concept.
- [x] **AC5, no schema to judge by.** `fits: null` with rule 7's words for a schema that is missing, doubled, not an object, not JSON, an LMDB reference with no entry, an LMDB reference of 5,000 characters, and one that doesn't compile. The rest of each answer is given. `list-misfits` refuses each in the same words.
- [x] **AC6, unchanged otherwise.**
  - `describe-node`: outside the four new fields, all 2,046 answers are `origin/staging`'s, character for character. The order, the cap of 50 and `conceptsMore` hold (DF10; D13, D14, D16 killed). A node in 60 concepts has 50 judged.
  - `list-misfits`: all 605 answers and refusals are `origin/staging`'s, the cursors included. Twenty read counts differ, each for the walk called directly on a concept with no schema, which the operation never does because it asks rule 7 first. There `judgeChunk` now runs rule 10's first read before it refuses: 5 reads where there were 4, the same code, words and `input`. No test reaches that refusal (finding 2).
  - The description and the declared result say what is judged, by which rules, from which JSON, and name `graph list-misfits` (DF11; D17 to D22 and D29 killed). Four of its sentences have no test (finding 2).
- [x] **Nothing the node holds makes the read throw (ADR 0066 Decision 8).** None of the 2,046 answers threw, nor any hand-made case: a json tag that is an LMDB reference of 5,000 characters (`unreadable-json`, and `fits: null` in those words), a header whose own json tag is one, JSON of 1,655,372 characters (`json-too-large` in `fields`, and still judged), a tag, a header, a superset. `judgePairs` rethrows what `jsonFrom` throws other than `unreadable-json`; `fieldsPart` calls the same `jsonRead` unguarded before it, so that adds no new way to fail.
- [x] **The ADR's cost.** Counted on the fake against `origin/staging`: one read for the node's JSON and two for each concept listed (rule 7's schema read and rule 10's read of the enumerated properties). That is 3 more for one concept, 5 for two, 7 for three, 29 for 14 and 101 for 50. One more only, when the JSON can't be judged. A concept with enumerated fields adds 2 or 3 in all. "About five" and "about 100" are right. What the paragraph leaves out is finding 3.
- [x] **Hard rules.** `git diff --stat origin/staging..HEAD` names eight files, none under `src/operations/rules`, `src/firmware`, `firmware`, `clients`, the fakes, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js`. No person's name or private path is in the added lines or the four commit messages. ADR 0077 names a board task id twice (finding 5).

## Findings

### Blocking

None.

### Non-blocking

1. **Five problems are listed; what one problem holds is not cut.** A problem's `message` is ajv's words, and for `enum` it lists every allowed value (`problemWords` in `_schemas.js`). Its `path` is the JSON's own keys.
   - A concept whose schema has an `enum` of 20,000 values, and a node that doesn't meet it: one problem of 1,168,918 characters. The answer is 1,181,178 characters, where `origin/staging` answers 8,776 for the same node.
   - A node with a key of 200,000 characters under a schema that takes no other field: one problem of 200,052 characters.

   `graph list-misfits` answers the same findings whole today, so this is no new leak. It is new on this read, whose values story 66's review had cut at `MAX_VALUE` (2,000 characters) for the same reason, and one such concept makes every describe of each of its misfits that large. It needs a schema or a key written that way, which is why it doesn't block. Fix: cut each problem's `path` and `message` at `MAX_VALUE`, say so in the two fields' descriptions, and point to `graph list-misfits` for the whole text, as `problemsMore` already does. Test: a schema with a long `enum` and a node that misses it.

2. **Seventeen surviving runs are behaviour the story or the ADR states and no test holds, and five are sentences of the description.**
   - M22, M23, M24, M25: `judgeChunk`'s own `no-schema` refusal, its words, its `input` and its code. With the line taken out, both suites pass. The operation's own check refuses first, so the walk's refusal is reached only when a schema goes between the two. The ADR says it throws "as before", and probe 1 saw it do so 20 times. Test: call `walk` on scroll and expect the refusal, with the operation's words.
   - M10 and D03: a node that went between the reads. `gone` taken as fitting passes both suites. Test: `judgePairs` over a key no node has, and `verdictOf` on its entry.
   - M06: the install record's sections set aside. Probe 4 saw it work; no node of either suite carries a record under a schema that would refuse `cameFrom`. Test: such a node, described and listed.
   - M02: a node with no json tag and a section kept beside is judged, not `no-json`.
   - M04: the `no-json` words. DF7 compares the two reads, which take them from the same line.
   - D23, D24, D25, D30, D27: the description's "from the owner's point of view, whatever pov is", "problems only about graphContext set aside", "the read refuses nothing for it" and the way on (`graph list-misfits`, `graph add-to-concept`), and the declared shape of one problem. DF11 looks for five words.

   M02, M04, M06 and M10 are older than this story for `list-misfits`. They are listed because the story makes the same lines `describe-node`'s.

3. **ADR 0077's Cost counts reads, and leaves out four things.**
   - It lists "one judging read for the values" among the reads made for each concept. It is one read for all of them, with the owner's point of view and the headers read once beside it, and only when a listed concept has an enumerated field.
   - Each call compiles the schema of every concept listed with a new Ajv, and nothing is kept between calls. Fifty of the seed's schemas, about 1,000 characters each, took about 90 ms here. A schema with a 20,000-value `enum` took the describe of its misfit from 0.3 s to between 2 and 3 s.
   - A node whose JSON is over the 1,000,000 characters `fields` answers is still judged whole, against up to 50 schemas. The answer then says `json-too-large` with `fields.json` null, and verdicts beside it. That is right, and neither Decision 3 nor the description says it.
   - Ajv warns once for each compile of a schema with a format it doesn't know (`unknown format "email" ignored`). The writes and `list-misfits` already print it. A read an agent calls for each node now prints it for each describe of such a concept's element.

   Fix: three sentences in Consequences, and one in the description for the JSON over the size. Whether to quiet the warning is a call for a story of its own.

4. **The description says the two reads agree, and doesn't say where they part.** Ace is in gadget and the owner's point of view leaves it out. `describe-node` answers gadget `fits: false`, and `graph list-misfits` on gadget from the owner's point of view doesn't name Ace; with `pov=everyone` it does. Nine such pairs are in the two graphs, two of them `fits: false`. ADR 0077's Decision 5 says a node the point of view leaves out is still judged. An agent reading only the description is sent to `graph list-misfits` for "every one" and won't find the node there. Fix: one clause in the description: a node the point of view leaves out is judged all the same, and `graph list-misfits` names it only with `pov=everyone`.

5. **Small prose.**
   - ADR 0077 names a board task id in two places (Options, "Which judge", B; and Consequences, Debt). Name what it is instead: the story that keeps the derived cache fresh.
   - Decision 2 says `problem` is "in `judgePairs`' words". For a node that went, the words are `verdictOf`'s own, and the declared `problem` gives two reasons for null where there are three.
   - The comment over `viewOf` in `_misfits.js` gives a view as `{ keptIn, json }`. It also holds `record`.

### Left

1. Eight surviving runs change nothing an answer shows: M01 (the view kept for a key read twice saves a parse, no read), M17 and M20 (each guards the other: a pair that is `no-schema` shows no findings either way), M26 (neither caller passes the two rule items on), each against both suites.
2. A schema's `pattern` runs as written, so one that backtracks without bound holds the process for as long as it runs. That is true of every caller of rule 7 and older than this story. It wasn't run here.
3. The tests-first commit is followed by three commits, not one. The second leaves `describe-node` unchanged and `list-misfits` on `judgePairs`; its suites weren't run at that commit.
4. Nothing here ran on Neo4j. That the two reads for each concept stay cheap on a large graph is not measured.

## Mutations

Ids: M in `_misfits.js`, D in `describe-node.js`. A plain id ran against `describe-node-fits`. A trailing b is the same M mutation against `list-misfits`; a trailing c is the same D mutation against `describe-node`. D28 was not run and is not counted. No run timed out.

122 runs, 61 killed and 61 survived.

| Id | Mutation |
|---|---|
| M01 | a node's view not kept between pairs |
| M02 | `no-json` whatever is kept beside |
| M03 | never `no-json` |
| M04 | the `no-json` words shortened |
| M05 | the letter left out of the JSON |
| M06 | no install record set aside |
| M07 | `unreadable-json` thrown |
| M08 | unreadable named `no-json` |
| M09 | the unreadable words replaced |
| M10 | a node gone taken as fitting |
| M11 | the words of a node not judged dropped |
| M12, M13 | rule 7, rule 10 given empty JSON |
| M14 | rule 10's findings first |
| M15, M16 | rule 10, rule 7 not run |
| M17 | rule 10's findings kept on a `no-schema` pair |
| M18 | a `no-schema` finding taken as a problem |
| M19 | the `no-schema` words dropped |
| M20 | misfit set over any outcome |
| M21 | never a misfit |
| M22 to M25 | `judgeChunk`'s refusal: gone, its words, its `input`, its code |
| M26 | the rule items left on the entries |
| M27 | findings not passed through `toleratedOf` |
| M28 | no node read |
| M29, M30 | always kept in the json tag, always beside |
| M31 | `judgeChunk` judges its first row only |
| M32 | `judgeChunk` refuses a misfit |
| D01, D02 | four problems, six problems |
| D03 | a node gone answered true |
| D04 | one that fits answered null |
| D05 | why it wasn't judged dropped |
| D06 | not judged answered false |
| D07, D08 | `problemsMore` counts all, always 0 |
| D09 | no cap on `problems` |
| D10 | path and message swapped |
| D11 | a misfit answered true |
| D12 | `problem` an empty text for a misfit |
| D13 | concepts past the cap judged |
| D14 | the first verdict for every concept |
| D15 | the header judged in place of the node |
| D16 | verdicts in reverse order |
| D17 to D20 | declared: `problem` not required, no `maxItems`, `fits` not nullable, `problem` not nullable |
| D21 to D25, D30 | description: the cache, rule 10, the point of view, graphContext, "refuses nothing", the way on, each taken out |
| D26 | findings in reverse order |
| D27 | a problem's shape not declared |
| D29 | `problemsMore` names no read for the rest |

Killed (61): M03, M05, M07, M11 to M16, M18, M19, M21, M27, M28, M29, M31, M32; M03b, M05b, M07b, M08b, M09b, M11b to M16b, M21b, M27b to M32b; D01, D02, D04 to D22, D26, D29; D16c, D19c, D20c.

Survived (61):
- Finding 2 (22): M02, M02b, M04, M04b, M06, M06b, M10, M10b, M22, M22b, M23, M23b, M24, M24b, M25, M25b, D03; D23, D24, D25, D27, D30.
- Left 1 (8): M01, M01b, M17, M17b, M20, M20b, M26, M26b.
- Held by the other suite (5): M08, M09 and M30 pass the new suite, which compares the two reads and so can't see a change both share, and are killed as b. M18b and M19b pass `list-misfits`' suite, where the operation refuses before the walk, and are killed plain.
- `describe-node`'s older suite isn't meant to hold the new fields (26): D01c to D15c, D17c, D18c, D21c to D27c, D29c, D30c.

## Verdict

**PASS WITH FIXES**

Nothing blocks. The judge is one function, the two reads agreed on all 478 pairs from both points of view, `list-misfits` answers what it answered, and no node made the read throw. Finding 1 is the one to do before the merge: a cut at `MAX_VALUE` and one test. Finding 2's first test, the walk's own refusal, holds the one line of `judgeChunk` that nothing reaches. Findings 3 to 5 are sentences.

## On PASS (same commit)

What the builder did with each finding, checked by running `test/operations/graph/describe-node-fits.test.js` again (14 of 14 pass):

1. Each problem's `path` and `message` is cut at `MAX_VALUE`, and the `problems` description says so and points to `graph list-misfits` for the whole text. DF12 shrinks `MAX_VALUE` to 5 in the child and checks every problem against the whole one, cut.
2. DF14 calls `walk` on scroll and expects `no-schema` on `concept`, in the words `list-misfits` refuses with (M22 to M25). DF13 runs `judgePairs` over a key no node has, and describe-node with every entry gone (M10, D03). DF11 now looks for the description's sentences on the point of view, `graphContext`, the read refusing nothing, `graph add-to-concept` and `pov=everyone`, and checks each problem's declared shape is `_elements.PROBLEM` (D23 to D30). M02, M04 and M06 have no new test: each is a line `list-misfits` already had before this story, and testing it belongs with that read.
3. ADR 0077's Consequences gives the reads as counted here, a paragraph on compiling and one on the warning. Decision 3 says JSON over the size is judged whole, and so does the description.
4. The description and ADR 0077 say a node the point of view leaves out is judged, and that `graph list-misfits` names it only with `pov=everyone`.
5. ADR 0077 names no board id. Decision 2 says whose words `problem` is in, and the `problem` field gives its three reasons. The comment over `viewOf` names `record`.

- [x] Story 77 marked Done.
- [x] Commit: the builder commits this review with the fixes.
