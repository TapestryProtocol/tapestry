# Review: Story 88, each check's help says what it covers, and what no check covers yet

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` on the branch of the story (four commits, 20 files, 341 lines added and 41 removed).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [ ] `node test/operations.test.js`, the whole of it: not run here, since another run was in progress on this machine.
- [x] `test/operations/help-matches-answers.test.js`: 14 passed, 0 failed. `rules/check` 11, `rules/check-not-run` 8, `rules/repair` 16, `rules/check-brain` 66, `graph/list-misfits` 25, `graph/element-schemas` 14, `graph/create-set` 35, `graph/create-element` 61, `graph/add-to-concept` 60, and `test/external-cli.test.js` 53, each with 0 failed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry/lmdb` doesn't exist after any run.
- [x] The reviewer read the whole diff, the story, its test plan, and the code the new sentences describe: `coverageOf`, `completeOf` and `rulesNamed` in `catalog/rules/_rules.js`, the handlers of `rules check` and `rules check-brain`, `brain-rules/index.js` and each rule's `canRun`, `cannotRun` in `_thread.js` and `_rho.js`, `tapestryJsonOf`, `compile`, `aboutGraphContext` and `judge` in `_schemas.js`, `refreshCache` in `lifecycle/_seed.js`, and every caller of `src/lib/tapestry-derive.js`.
- [x] 99 mutation runs, one at a time, each file put back with `git checkout -- <file>` after its run. Section Mutations lists them. `git status` afterwards shows this file and nothing else.
- [x] The new sentences, in a file of their own, went through the prose scanner with the core and nonfiction patterns. Seven hits, all literal: the word tapestry inside three rule names, three one-line paragraphs that are one line only because the file held each sentence apart, and the parenthesis "(its tapestryJson)", which the old text had.
- [ ] Nothing was run against Neo4j or a live instance, and no Docker. The story changes no read and no write.

## Spec adherence

- [x] **AC1, each check names the other two and what it leaves out.** Each of the three descriptions has "What it leaves out" as its second paragraph, and each names the other two by full command. `rules check`'s counts are the code's: `coverageOf` on the repo's firmware leaves nine rules in `notRun`, seven `no-scan` and two `no-code`, and the help names the same nine under the same two codes. `rules check-brain`'s list holds both tapestry-link-names-a-node and enumerated-value-allowed as built entries. element-fits-schema is in no entry of `brain-rules/index.js`, and its rule file declares no scan. In the catalog it is read by the writes, by `graph list-misfits` and by the property operations, each over one concept or one node, so "no operation judges it over the whole graph" holds. Findings 2, 5, 6 and 7 are about how the paragraphs read.
- [x] **AC2, `complete` can't be true today.** For `rules check`, `completeOf` needs `notRun` empty, and nine rules are there on every call, whatever `rules` names. For `rules check-brain`, the handler puts an entry with no rule in `notRun` as `not-built` before it looks at what was asked, and `complete` needs `notRun` empty. Both descriptions and both result schemas say so, with the reason.
- [x] **AC3, R5 near the top.** The sentence is the last of the first paragraph, and R5's own paragraph keeps its sentence. The claim is the one the R5 paragraph already made; CB50 holds it on a graph shaped like a fresh install, and nothing here ran a real install (Left 3).
- [x] **AC4, no promise, no board id, no operation that isn't one.** The texts the criterion lists hold no board id and no "cache rebuild". `not-checkable`'s words name the rule, the rules a check runs and `rules check-brain`. One row of the catalog was changed halfway (finding 3), and one "yet" of the kind the story removed stays in `rules check`'s description (finding 6).
- [x] **AC5, the waiting note.** The new `problem` says each of the four things the criterion asks. "The rest of the JSON fits" is true: `compile` builds ajv with `allErrors: true`, so every error is listed, and the note is given only when the errors left after the graphContext ones are set aside number none. `fits`, `problems` and `waiting` are as before (S08 changes `waiting` and four suites fail). Finding 1 is about what the note doesn't say.
- [x] **AC6, the skill.** One sentence pair, in "Find and call an operation", with no command and no operation named. SK3 passes unchanged, and fails when a `tapestry rules` command is shown (K03). ADR graph-operations-foundation/0006 AC6 is respected. Finding 4 is about one word of it.
- [ ] **AC7, held by tests.** HM8 to HM14 read the coverage and check-brain's list in the child, and a rule that gains a scan, or R10 built, fails them (X01 to X05). Of the criteria's own words, several can be taken out or turned round with every suite green (finding 8).
- [x] **Hard rules.** `git diff --stat origin/staging...HEAD` over `src/operations/rules`, `src/operations/brain-rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js` and `test/external-cli.test.js` is empty. No person's name and no private path is in the added lines or the four commit messages. No board id is added anywhere; the one added line that holds a board id is the catalog row of finding 3, where the id was there before.

## Findings

### Blocking

None.

### Non-blocking

1. **"No graph operation runs that step" is true by its letter, and the story's Background says more than the code does.** Severity: low. The derive engine has three callers outside itself: `lifecycle/_seed.js` (`refreshCache`, lines 719 to 733, over the nodes the install wrote), the routes `POST /api/tapestry-key/derive/:key` and `POST /api/tapestry-key/derive-all/:label` (`src/api/tapestry-key/index.js` lines 382 and 383, mounted at `src/api/index.js` line 749), and the relay's write path (`src/api/strfry/tapestryBrainWrite.js` line 116). No file under `catalog/graph` calls it, so the answer text at `_schemas.js` line 316 and the three schema descriptions are true. The no-tapestryJson text at `_schemas.js` line 143 goes one step further: after "no graph operation runs that step" it says `lifecycle seed-firmware` runs it "only on the firmware nodes it writes", which reads as the full list of what runs the step. The Background's point 5 says the engine "has no timer or queue" and that a node made through the CLI "waits for good". The two routes can derive such a node today. An agent with the CLI alone can't reach them, so "nothing for you to do" stands.

   Fix: in the Background, name the two routes and the relay's write path as callers the CLI doesn't reach. At line 143, say "no operation of the catalog runs that step but `lifecycle seed-firmware`, on the firmware nodes it writes", so the sentence claims no more than the catalog.

2. **`rules check-brain`'s first paragraph and summary say less about `scope` than the paragraph now under them.** Severity: low. Line 57 says "over `scope`, the whole graph or one node", and the summary at line 55 says "over the whole graph". Line 58, new, says "with a node's or a concept's `scope`". An agent reading top to bottom meets a concept scope in paragraph two that paragraph one didn't offer, and learns only in paragraph three that a concept header's key stands for the concept. Line 58 also says the ten are in `notRun` "as `cannot-run`": that holds when they are asked for or `rules` is left out, and a call that names other rules gets `not-asked` for them, since the handler tests what was asked first.

   Fix: in line 57, "the whole graph, a concept or one node". In line 58, "they are in `notRun` (`cannot-run` when asked for)", or leave the code out there, since the `notRun` paragraph gives each code.

3. **The catalog's row for `graph list-misfits` was changed in its middle and still ends with the sentence the help dropped.** Severity: low. `docs/GRAPH_OPERATIONS_CATALOG.md` line 70 now says no operation judges `element-fits-schema` over the whole graph yet. The same row ends "lag the graph until cache rebuild", followed by a board id. The help's first paragraph changed the same words to "can lag the graph, since no graph operation rebuilds it" (`list-misfits.js` line 35). Choice 5 leaves the catalog's other board ids to a sweep, and this one is in the row the story edits. No test reads the row: the old promise put back in it passes the three suites that name the catalog (D01).

   Fix: end the row as the help has it, with no board id. If a test should hold it, LM21 already builds the pattern; point it at the row too.

4. **The skill says "The checks are in the rules group", and one of the story's three checks is in the graph group.** Severity: low. `clients/cli/skill/SKILL.md` line 68. The story counts `graph list-misfits` as a check throughout, and AC1 gives it the same paragraph as the other two. The agent does get there, since each rules check names it. The sentence is still wider than the truth by one group.

   Fix: "Start with the checks in the rules group: each one's help says what it covers, what it leaves out, and which other check covers that." It names no operation and shows no command, so HM14 and SK3 hold with the pattern changed to match.

5. **`rules check`'s paragraph names two of the nine as run by `rules check-brain`, and two more are judged there under another name.** Severity: low. `check.js` line 44 says `rules check-brain` runs the firmware's rules "with tapestry-link-names-a-node and enumerated-value-allowed among them". The old rulebook's node-has-a-concept says every node is an element of some concept other than word, which is what R1 judges, by its own paragraph in `check-brain.js`. tapestry-key-unique is the database's uniqueness rule, which R0 checks is in place. An agent that reads line 44 as the full account takes node-has-a-concept for a rule nothing checks over the graph. HM9 can only compare names, so it can't ask for this.

   Fix: one clause after "among them": "and its R0 and R1 judge what tapestry-key-unique and node-has-a-concept say". Leave HM9 as it is.

6. **One "yet" of the promising kind stays in `rules check`, and the new sentence beside it points "above" from the last paragraph.** Severity: low. The story took "yet" out of `not-checkable`'s words because it promised a task that shipped something else. `check.js` line 47 still glosses `no-scan` as "the check can't run it yet", in the paragraph that now also says "Today nine rules never run". The same paragraph says "What it leaves out, above, names them", which is fine in `--help` and reads oddly in /docs if that page shows the result first.

   Fix: "`no-scan`, its rule file declares no scan", the words the refusal now uses. Keep "above".

7. **`graph list-misfits` now says the same thing twice in a row, and `rules check-brain`'s first paragraph uses σ before any paragraph says what σ is.** Severity: low. `list-misfits.js` line 35 ends "Only this concept is judged, not the element's other concepts." and line 36 begins "it judges one concept at a time, and only that concept's fit, not an element's other concepts". In `check-brain.js` line 57, "some of firmware's own supersets are outside σ's" comes eleven paragraphs before R5's paragraph glosses σ as this instance's superset concept, and the possessive has no noun after it in either place.

   Fix: drop the last sentence of line 35, since line 36 says it. In line 57: "some of firmware's own supersets aren't instances of the superset concept (σ)".

8. **The suites would let these words go.** Severity: medium for the first three, low for the rest. Each was run; ids are in the table.
   - HM11 asks the first paragraph for the word R5, "firmware v1.0.0" and "fresh install", each anywhere. "already breaks R4" passes, because "R5 names each" follows (B19). So does a sentence that says a fresh install breaks nothing but perhaps R5 after a write (B26), and the sentence with "before any write of yours" gone (B20). AC3 asks for all three parts.
   - HM9 holds "only the three kept entries run" and not whose scope: "a concept's" can leave "a node's or a concept's `scope`" (B24), `cannot-run` can become `not-asked` (B17), and "so they are in `notRun` on every call" can go (B25). AC1 names a node's or a concept's scope.
   - HM10 holds "`complete` is false on every instance today" and not "whatever the graph holds" (C15), which AC2 quotes.
   - Nothing holds a false statement about another check when the true one is elsewhere in the paragraph. `rules check` can say `graph list-misfits` judges the whole graph (C16). `graph list-misfits` can say `rules check` has a scan for element-fits-schema (L08) and that it is among `rules check-brain`'s rules (L10); HM9 tests the second fact for check-brain's own help only.
   - The waiting note can lose "the rest of the JSON fits … stays unjudged until an operation runs that step" (S04), which AC5 asks for. The no-tapestryJson text can say `lifecycle seed-firmware` runs the step on every node (S07).
   - `not-checkable`'s declared `when` can lose `rules check-brain` (R05); CK5 and RP13 read the refusal's words, and HM12 reads the `when` only for what it must not hold.
   - The skill can name `list-misfits` in words (K07) and hold a board id (K09). HM14 lists the rules group's four operations, and HM12 doesn't read the skill.

   Fix: HM11 matches the one sentence, "A fresh install of firmware v1.0.0 already breaks R5 before any write of yours". HM9 matches "with a node's or a concept's `scope`" and "in `notRun` on every call", and asks `graph list-misfits`'s paragraph for "has no scan for it" and "isn't among". HM10 adds "whatever the graph holds". The `saysNothingToDo` helper in the three write suites adds "the rest of the JSON fits" and "stays unjudged"; SC10 adds "only on the firmware nodes it writes". HM12 reads `NOT_CHECKABLE.when` for `rules check-brain`, and reads the skill's paragraph for the board-id pattern. HM14 fails on any `<group> <operation>` name the catalog holds, not only the rules group's.

### Left

1. The answers of `graph add-to-concept` and `graph update-node` can now hold two notes that disagree in tone: the waiting `problem`, which says no graph operation runs the derive step yet, and the `cacheOutOfDate` note, which still says "until cache rebuild" with a board id. The story puts the second out of scope, and the sweep it names should take it next.
2. B13: the last sentence of `rules check-brain`'s "What it leaves out", on what `rules check` runs, can go with every suite green. The first paragraph already names `rules check`, so AC1 still holds without it.
3. "A fresh install of firmware v1.0.0 already breaks R5" rests on the R5 paragraph's older sentence and on CB50's graph, which is built in the shape of an install. No suite seeds the repo's firmware and runs R5 over it.
4. "On every instance" rests on the repo's firmware and rulebook, as the test plan says. An instance whose rulebook can't be read answers `complete: false` too, by `known`, so the sentence holds there as well.
5. L12 and S11 change nothing an agent would miss: the clause L12 removes is said in the paragraph before (finding 7), and S11's note still names graphContext in its second sentence.
6. `--help` shows the summary, the description and the result's description. The `waiting` and `problem` sentences HM13 holds are in the result schema, which /docs shows and `--help` doesn't. The answer's own `problem` gives the agent the note, so nothing is lost.

## Mutations

Ids: C in `rules/check.js`, B in `rules/check-brain.js`, L in `graph/list-misfits.js`, R in `rules/_rules.js`, S in `graph/_schemas.js`, E in the `concepts` entry of `_elements.js`, `create-set.js` and `create-element.js`, K in the skill, D in the catalog, X in the code the child reads (`brain-rules/` and `src/operations/rules/`, changed for the run and put back).

Suites: C ran against `help-matches-answers`, `check` and `check-not-run`; B against `help-matches-answers` and `check-brain`; L against `help-matches-answers` and `list-misfits`; R against `help-matches-answers`, `check` and `repair`; S against `element-schemas`, `create-set`, `create-element` and `add-to-concept`; E against `help-matches-answers`, E02 with `create-set` too; K against `help-matches-answers` and `external-cli`; D against `help-matches-answers`, `list-misfits` and `check-not-run`; X against `help-matches-answers`, X06 with `check-brain` too.

99 runs, 80 killed and 19 survived.

| Id | Mutation | Result |
|---|---|---|
| C01 | `check`: the "What it leaves out" paragraph out | killed, HM8, HM9, HM10 |
| C02 | `check`: element-fits-schema out of the `no-scan` list | killed, HM9 |
| C03 | `check`: "Seven have no scan" to "Six" | killed, HM9 |
| C04 | `check`: tapestry-link-names-a-node out of the check-brain sentence | killed, HM9 |
| C05 | `check`: concept-slug-unique added to the check-brain sentence | killed, HM9 |
| C06 | `check`: "So `complete` is false on every instance today" out | killed, HM10 |
| C07 | `check`: "Today nine rules never run" out of the `complete` paragraph | killed, HM10 |
| C08 | `check`: the result's `complete` loses "today always false" | killed, HM10 |
| C09 | `check`: `graph list-misfits` to `graph list-elements` | killed, HM8 |
| C10 | `check`: a promise with a board id back in paragraph one | killed, HM12 |
| C11 | `check`: set-has-a-parent named among the `no-scan` rules | killed, HM9 |
| C12 | `check`: "No operation judges element-fits-schema over the whole graph yet" out | killed, HM8 |
| C13 | `check`: "What it leaves out" moved to third | killed, HM8 |
| C14 | `check`: `rules check-brain` to `rules repair` | killed, HM8, HM9 |
| C17 | `check`: node-has-a-concept moved to the `no-code` sentence, counts kept | killed, HM9 |
| C18 | `check`: "this check runs three" to four | killed, HM9 |
| C19 | `check`: "twelve rules" to eleven | killed, HM9 |
| C20 | `check`: "The other nine are in `notRun` on every call" out | killed, HM9 |
| C21 | `check`: the codes `no-scan` and `no-code` swapped | killed, HM9 |
| C15 | `check`: "whatever the graph holds" out | survived (finding 8) |
| C16 | `check`: `graph list-misfits` said to judge the whole graph | survived (finding 8) |
| B01 | `check-brain`: the R5 sentence out of paragraph one | killed, HM11 |
| B02 | `check-brain`: the R5 sentence moved to the third paragraph | killed, HM11 |
| B03 | `check-brain`: the R5 sentence moved to "What it leaves out" | killed, HM11 |
| B04 | `check-brain`: "v1.0.0" out of paragraph one | killed, HM11 |
| B05 | `check-brain`: the fresh-install sentence out of R5's own paragraph | killed, HM11 only |
| B06 | `check-brain`: only R11 said not built | killed, HM9 |
| B07 | `check-brain`: R9 said not built too | killed, HM9 |
| B08 | `check-brain`: "`complete` is false on every instance today" out | killed, HM10 |
| B09 | `check-brain`: "only the three kept entries run" out | killed, HM9 |
| B10 | `check-brain`: "judge the whole graph only" loses "only" | killed, HM9 |
| B11 | `check-brain`: the element-fits-schema sentence out | killed, HM8, HM9 |
| B12 | `check-brain`: `graph list-misfits` to `graph list-elements` | killed, HM8 |
| B14 | `check-brain`: "Until R10 and R11 are built" out of the `complete` paragraph | killed, HM10 |
| B15 | `check-brain`: the result's `complete` loses "today always false" | killed, HM10 |
| B16 | `check-brain`: a board id back in the description | killed, HM12 |
| B18 | `check-brain`: "The ten firmware rules" to nine | killed, HM9 |
| B21 | `check-brain`: "What it leaves out" padded past 200 words | killed, HM7 |
| B22 | `check-brain`: "`rules check` judges it over the whole graph" | killed, HM8 |
| B23 | `check-brain`: "isn't among the 15" to "is among the 15" | killed, HM9 |
| B13 | `check-brain`: the sentence on what `rules check` runs, out | survived (Left 2) |
| B17 | `check-brain`: `cannot-run` to `not-asked` | survived (finding 8) |
| B19 | `check-brain`: "already breaks R5" to R4 in paragraph one | survived (finding 8) |
| B20 | `check-brain`: "before any write of yours" out | survived (finding 8) |
| B24 | `check-brain`: "or a concept's" out of the scope clause | survived (finding 8) |
| B25 | `check-brain`: "so they are in `notRun` on every call" out | survived (finding 8) |
| B26 | `check-brain`: the R5 sentence turned to "breaks nothing but maybe R5 after a write" | survived (finding 8) |
| L01 | `list-misfits`: the "What it leaves out" paragraph out | killed, HM8, HM9, LM20, LM21 |
| L02 | `list-misfits`: a board id back in paragraph one | killed, HM12, LM20, LM21 |
| L03 | `list-misfits`: "until cache rebuild" back | killed, HM12, LM21 |
| L04 | `list-misfits`: the old last paragraph back, without its board id | killed, HM12, LM21 |
| L05 | `list-misfits`: the check-brain sentence out | killed, HM9 |
| L06 | `list-misfits`: check-brain said to run element-fits-schema over the whole graph | killed, HM9 |
| L07 | `list-misfits`: "one concept at a time" to "a concept at a time" | killed, HM9 |
| L09 | `list-misfits`: `rules check` to `rules repair` | killed, HM8 |
| L11 | `list-misfits`: "No operation judges … yet" out, its reasons kept | killed, HM8, LM21 |
| L08 | `list-misfits`: "`rules check` has a scan for it" | survived (finding 8) |
| L10 | `list-misfits`: "it is among `rules check-brain`'s rules" | survived (finding 8) |
| L12 | `list-misfits`: "and only that concept's fit, not an element's other concepts" out | survived (Left 5) |
| R01 | `_rules.js`: a board id back in `not-checkable`'s `when` | killed, HM12 |
| R02 | `_rules.js`: the promise with a board id back in the refusal's words | killed, CK5, RP13 |
| R03 | `_rules.js`: `rules check-brain` out of the refusal's words | killed, CK5, RP13 |
| R04 | `_rules.js`: the rules a check runs out of the refusal's words | killed, CK5, RP13 |
| R06 | `_rules.js`: "cache rebuild" in the `scope` input | killed, HM12 |
| R05 | `_rules.js`: `rules check-brain` out of `not-checkable`'s `when` | survived (finding 8) |
| S01 | `_schemas.js`: "waits for the derive step" back in the waiting note | killed, CS3, CE34, AT48 |
| S02 | `_schemas.js`: "There is nothing for you to do" out | killed, CS3, CE34, AT48 |
| S03 | `_schemas.js`: "no graph operation runs that step yet" out | killed, CS3, CE34, AT48 |
| S05 | `_schemas.js`: "cache rebuild" back in the no-tapestryJson text | killed, SC10 |
| S06 | `_schemas.js`: `lifecycle seed-firmware` out of the no-tapestryJson text | killed, SC10 |
| S08 | `_schemas.js`: `waiting` false on the note | killed, SC11, CS3, CE34, AT48 |
| S09 | `_schemas.js`: "no graph operation runs that step" out of the no-tapestryJson text | killed, SC10 |
| S10 | `_schemas.js`: "yet" out of the waiting note | killed, CS3, CE34, AT48 |
| S04 | `_schemas.js`: "the rest of the JSON fits … runs that step" out | survived (finding 8) |
| S07 | `_schemas.js`: `lifecycle seed-firmware` said to run the step on every node | survived (finding 8) |
| S11 | `_schemas.js`: the first "graphContext" of the note to "its context" | survived (Left 5) |
| E01 | `_elements.js`: "the concept waits for the derive step" back in `problem` | killed, HM13 |
| E02 | `create-set`: `waiting` loses its new sentence | killed, HM13 |
| E03 | `create-element`: `problem`'s words differ from the other writes' | killed, HM13 |
| E04 | `_elements.js`: a board id in `waiting` | killed, HM12, HM13 |
| E05 | `create-element`: "cache rebuild" in `fits` | killed, HM12 |
| E06 | `_elements.js`: "there is nothing for the caller to do" out of `problem` | killed, HM13 |
| E07 | `_elements.js`: "stays waiting" to "waits for a later call" | killed, HM13 |
| K01 | skill: the sentence out | killed, HM14 |
| K02 | skill: the sentence moved under the next heading | killed, HM14 |
| K03 | skill: a `tapestry rules check` command shown | killed, HM14, SK3 |
| K04 | skill: check and check-brain named | killed, HM14 |
| K05 | skill: "and what it leaves out" out | killed, HM14 |
| K06 | skill: a second sentence names the rules group | killed, HM14 |
| K08 | skill: "No one operation says whether the graph is sound" out | killed, HM14 |
| K07 | skill: list-misfits named in words | survived (finding 8) |
| K09 | skill: a board id beside the sentence | survived (finding 8) |
| D01 | catalog: the old promise, with its board id, back in the `list-misfits` row | survived (finding 3) |
| X01 | `brain-rules/index.js`: R10 built | killed, HM7, HM9, HM10 |
| X02 | `brain-rules/index.js`: R10 and R11 both built | killed, HM7, HM9, HM10 |
| X03 | `rules/class-thread-acyclic.js`: the rule gains a scan | killed, HM9, HM10 |
| X04 | `brain-rules/index.js`: enumerated-value-allowed no longer built | killed, HM9, HM10 |
| X05 | `brain-rules/index.js`: element-fits-schema joins the kept entries | killed, HM7, HM9, HM10 |
| X06 | `brain-rules/r5.js`: R5 runs over a node's scope | killed, CB9, CB51 |

## Verdict

**PASS**

Every new sentence was read against the code it describes, and none is false. The counts in `rules check`'s help are the ones `coverageOf` gives, `complete` can't be true on either check today for the reasons the helps give, R0 to R9 refuse any scope but the whole graph in their `canRun`, element-fits-schema is judged over the whole graph by no operation, and no file of the catalog but the install calls the derive engine. The new suite is tied to the code where it matters most: a rule that gains a scan, R10 built, or a kept entry dropped fails it until the help changes.

The eight findings are all small. Findings 1 to 7 are sentences that say a little more or a little less than the code, or that read badly beside their neighbours, and each has its replacement words above. Finding 8 is the suite: seven assertions tightened would kill 15 of the 19 survivors, and the other four are in Left or in the catalog row of finding 3.

## Next

- [ ] Findings 2, 3, 6 and 7 are a few words each in files the story already edits, and are worth the same round. Findings 1, 4 and 5 change a sentence an agent reads first, so they should be ruled on before the merge. Finding 8 can go in the same round or be filed.
- [ ] Left 1 belongs to the sweep the story's Out of scope names.

## Fixes, by the builder

Findings 1 to 8 are fixed, in `3aad9c5e1` (the tightened tests, failing) and `92b75142b` (the fixes). Left 1 to 6 stand as the review wrote them.

1. **Derive callers.** The story's Background now names the derive engine's other callers: the owner-only routes `POST /api/tapestry-key/derive/:key` and `POST /api/tapestry-key/derive-all/:label`, and the old client publish route's brain write. It says no operation of the catalog runs the engine but `lifecycle seed-firmware`, and that an agent with only the CLI reaches none of those other callers. `_schemas.js`'s text for a node with no tapestryJson now reads: "the derive step builds it, and no operation of the catalog runs that step but lifecycle seed-firmware, on the firmware nodes it writes". The waiting note keeps "no graph operation runs that step yet". Held by SC10.
2. **check-brain's scope.** The first paragraph says "the whole graph, a concept or one node". "What it leaves out" says the firmware rules "don't run (`cannot-run` in `notRun`, when asked for)" with a node's or a concept's `scope`. The summary is unchanged. Held by HM9. HM7 and CB15 still pass.
3. **The catalog's row.** The `list-misfits` row now ends "can lag the graph, since no graph operation rebuilds it", as the help does, with no board id. LM21 reads the row for a board id, "cache rebuild" and "still to come", and for the sentence on `element-fits-schema`.
4. **The skill.** The sentence now reads "Start with the checks in the rules group: each one's help says what it covers, what it leaves out, and which other check covers that." It still shows no command and names no operation. HM14 holds the new words and fails on any operation of the catalog: by its command, by a hyphenated name, or by a single-word name of the rules group other than check. The sentence uses "check" as a plain noun. SK3 passes unchanged.
5. **R0 and R1 in rules check.** After "among them", `rules check`'s paragraph adds "and its R0 and R1 judge what tapestry-key-unique and node-has-a-concept say". HM9 asks for the clause, checks that rules check never runs the two rulebook rules and that R0 and R1 are built in check-brain's list, and still fails on any other rule named there that check-brain doesn't run.
6. **The no-scan gloss.** `rules check`'s description glosses `no-scan` as "its rule file declares no scan". `_rules.js`'s shared `NOT_RUN` gloss had the same "can't run it yet" in `rules check`'s result schema, so it changed to the same words. HM12 fails on "can't run it yet" in any text of `rules check`, and asks the description for the new gloss.
7. **Repeated and unglossed words.** `graph list-misfits`'s first paragraph drops "Only this concept is judged, not the element's other concepts."; "What it leaves out" says it. `rules check-brain`'s first paragraph says "some of firmware's own supersets aren't instances of the superset concept (σ)". CB15 and LM21 pass.
8. **The tightened assertions.** They kill 15 of the review's 19 survivors (table below). The other four are B13, L12 and S11, which stand as Left 2 and Left 5, and D01, which LM21 now kills.
   - HM11 matches the one sentence.
   - HM9 matches "with a node's or a concept's `scope`", "(`cannot-run` in `notRun`, when asked for)" and "in `notRun` on every call". It also holds `rules check`'s sentence on `graph list-misfits` to one concept's elements, and asks `graph list-misfits`'s paragraph for "has no scan for it" and "isn't among".
   - HM10 adds "whatever the graph holds".
   - The `saysNothingToDo` helper in the three write suites adds "the rest of the JSON fits" and "only its graphContext stays unjudged".
   - SC10 matches "on the firmware nodes it writes".
   - HM12 asks `NOT_CHECKABLE.when` for `rules check-brain` and reads the skill's paragraph.
   - HM14 is as in finding 4.

| Id | Mutation | Killed by |
|---|---|---|
| M01 | `check`: the R0 and R1 clause out | HM9 |
| C16 | `check`: `graph list-misfits` said to judge the whole graph | HM9 |
| C15 | `check`: "whatever the graph holds" out | HM10 |
| M04 | `check`: `no-scan` glossed "the check can't run it yet" again | HM12 |
| B19 | `check-brain`: "already breaks R4" in paragraph one, with R5 still named after it | HM11 |
| B20 | `check-brain`: "before any write of yours" out | HM11 |
| B26 | `check-brain`: "breaks nothing, but maybe R5 after a write of yours" | HM11 |
| B24 | `check-brain`: "or a concept's" out of the scope clause | HM9 |
| B17 | `check-brain`: `cannot-run` to `not-asked` | HM9 |
| B25 | `check-brain`: "so they are in `notRun` on every call" out | HM9 |
| L08 | `list-misfits`: "`rules check` has a scan for it" | HM9 |
| L10 | `list-misfits`: "it is among `rules check-brain`'s rules" | HM9 |
| R05 | `_rules.js`: `rules check-brain` out of `not-checkable`'s `when` | HM12 |
| K09 | skill: a board id in the sentence | HM12 |
| K07 | skill: list-misfits named in words | HM14 |
| M16 | skill: the round-one sentence back | HM14 |
| S04 | `_schemas.js`: "the rest of the JSON fits … runs that step" out | CS3 |
| S07 | `_schemas.js`: `lifecycle seed-firmware` said to run the step on every node | SC10 |
| D01 | catalog: "until cache rebuild" and a board id back in the `list-misfits` row | LM21 |

Each mutation ran alone against one suite, `help-matches-answers` unless the row names another. Each file was restored with `git checkout` after its run, and `git status` was clean afterwards.

After the fixes, each of these suites ran alone with 0 failed and 0 skipped:

| Suite | Passed |
|---|---|
| `help-matches-answers` | 14 |
| `rules/check` | 11 |
| `rules/check-not-run` | 8 |
| `rules/repair` | 16 |
| `rules/check-brain` | 66 |
| `graph/list-misfits` | 25 |
| `graph/element-schemas` | 14 |
| `graph/create-set` | 35 |
| `graph/create-element` | 41 |
| `graph/add-to-concept` | 60 |
| `graph/update-node` | 46 |
| `word-elements-fit-the-installed-word-schema` | 9 |
| `test/external-cli.test.js` | 53 |

`~/.tapestry/lmdb` doesn't exist after any run. `scripts/harness-lint.sh` finds one violation, L1: this review's PASS is final while the story is `In progress`. It came with the review's commit, not with the fixes. Whoever moves the story on sets its status.

## After staging moved

Merging staging brought story 78, by which `graph list-misfits` with no `concept` judges every concept over the whole graph, and three conflicts: `list-misfits.js`, its suite and the catalog's row. The coordinator took staging's text for each and laid this story's changes over it: the derived cache "can lag the graph, since no graph operation rebuilds it" in place of "until cache rebuild", and a "What it leaves out" paragraph, second, saying the read runs only its two rules, which checks run the others, and that neither judges element-fits-schema, which this read does over the whole graph with no `concept`. `rules check`'s and `rules check-brain`'s sentences naming `graph list-misfits` now say it judges one concept's elements or, with no `concept`, the whole graph, and no longer say no operation judges element-fits-schema over the whole graph yet. HM8, HM9 and LM21 changed with them (story Amendment 1). Run after the merge: help-matches-answers 14/14, list-misfits 25/25, list-misfits-whole-graph 33/33, rules check 11/11, check-brain 66/66, lint clean, and the full suite (see the PR). No second read of these words was made.
