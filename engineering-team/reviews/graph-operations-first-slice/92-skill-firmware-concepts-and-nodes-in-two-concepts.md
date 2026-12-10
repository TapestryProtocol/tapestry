# Review: Story 92, the skill on firmware concepts and on nodes in two concepts

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` at `1243e3807`, five commits: ADR 0072 and story 72 restored (`668ad7666`), the design (`a97da798d`), the failing tests (`651c886c4`), the skill and the two help sentences (`6edea8831`), and the three narrowed checks (`1243e3807`). 12 files, 696 lines added, 12 removed.

## Quality gates

- [ ] `npm test` and `node test/operations.test.js`: not run here, as asked. The builder's full run gave 2372 passed, 0 failed.
- [x] `test/operations/help-matches-answers.test.js`: 22 passed. `describe-concept-agent-through-cli`: 2 passed. `describe-node-agent-through-cli`: 2 passed. `list-misfits-whole-graph`: 33 passed. `test/external-cli.test.js`, for SK1 to SK3: 53 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run. `git status` in the worktree was empty before this file and after each batch of mutations.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0092, ADR 0072, and the source of each operation the skill cites: `create-concept.js`, `_concepts.js` (`SIMILAR`, `FIRMWARE_CONCEPT`), `link-set.js`, `list-misfits.js`, `add-to-concept.js` (its `apply`, steps 6 to 10), `create-element.js`, `_elements.js` (`MADE_ELSEWHERE`, `RESERVED_KEYS`), `describe-node.js`, `describe-concept.js`, `_removal.js` (`dryRun`) and `lifecycle/status.js`.
- [x] Every cited name was also read from the loaded declarations by a script: which operations declare `firmware-concept` (twelve: eleven of `graph` and `rules repair`), `made-elsewhere` (six), `no-schema` (one), and each cited input and result field.
- [x] 92 mutation runs, one at a time in the worktree, each file put back before the next. Section Mutations lists them.
- [x] A rehearsal of the two Done-when cases through the real operations. `lifecycle seed-firmware` installed a copy of `firmware/active` (1.0.0) on an empty test graph, with the seed-firmware suite's own helper (`seedFirmwareFixtures.runSeed`, the `cypher` engine), and each later call ran through its route on that graph. Section Rehearsal has the notes. No agent was in the loop: the reviewer made the calls the skill gives, and the calls a reader could take it to mean.
- [ ] Nothing was run against Neo4j or a live instance.

## Spec and ADR adherence

- [x] **AC1, the first section.** The title is the one `FIRMWARE_NOTE` cites. The parts are there in the story's order. Each cited name is what the skill says it is (Correctness, below).
- [x] **AC2, firmware 1.0.0.** The last paragraph opens "On firmware 1.0.0", names both slugs, and no other paragraph names `dog-breed`. Which version the command gives is in finding 9.
- [x] **AC3, the second section.** Every part the criterion lists is there. Two of its sentences leave an agent to guess (findings 2 and 3), and its last sentence promises more than the read gives on 1.0.0 (finding 1).
- [x] **AC4, where they sit.** One hunk of 40 added lines between the exit-code table and `## Never`. No line of the skill is removed, and the frontmatter is as it was.
- [x] **AC5, AC6.** Each backticked span has a row and each row holds. No span begins `tapestry` but `tapestry lifecycle status`. SK3 and HM14 pass unchanged.
- [x] **AC7, AC8.** Each sentence is where the story puts it, word for word. `FIRMWARE_NOTE` is unchanged.
- [x] **AC9.** No answer, input, refusal or schema changes. `docs/` is untouched. The description paragraphs are 107, 107, 116 and 254 words for create-concept, and 101, 139 and 89 for link-set.
- [x] **AC10.** The examples are `pet`, `pet dog` and `pet cat`. No person, board id or promise of later work is in either section.
- [ ] **Done when, 1.** Held in the rehearsal, with one guess (finding 6).
- [ ] **Done when, 2.** Not met, and no agent can meet it on firmware 1.0.0 (finding 1).
- [x] **ADR 0072, Question 2.** The four cases are the ADR's, each with its move. The agent asks when the description doesn't settle same or different, and is told to say the name it chose and why in every case. The 1.0.0 rule is the ADR's: never file under `dog` or `dog-breed`, never link to either, treat them as another concept.
- [x] **ADR 0072, Question 4.** A node fits every concept that reaches it; link-set checks no schema and names the concepts; the mend is `graph list-misfits` on each, then `graph add-to-concept`; an instance made later needs the same call.
- [x] **ADR 0072 and story 72 restored.** Both files are byte for byte what `0526d9100` ("ADR 0072 accepted") left: `git diff 0526d9100 HEAD` over the two is empty.
- [x] **Protected paths.** `git diff --stat origin/staging...HEAD` over `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/` and `src/operations/catalog/lifecycle/_seed.js` is empty.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the five commit messages. No added line has an em dash. No use-case word is in the diff.

### Correctness of the six claims the brief names

| The skill says | In the code | Holds |
|---|---|---|
| A write to a firmware concept's schema, properties or names is refused `firmware-concept` | `_concepts.js:145`. Declared by `graph set-schema`, `add-property`, `update-property`, `remove-property`, `enumerate`, `unenumerate`, `update-concept`, `delete-concept` and the three sharing writes. Rehearsal: `graph update-concept` with a new name for `image` is refused 409 `firmware-concept` | yes |
| A refusal `made-elsewhere` names the operation that makes that kind of node | `_elements.js:88`: ten slugs name `graph create-concept`, `graph create-set` or `graph add-property`. The eleventh, `graph-rule`, names "the rulebook" and no operation | ten of eleven (finding 7) |
| `graph list-misfits` refuses a concept with no schema `no-schema`; `misfits` and `cursor` page | `list-misfits.js:30`, and its fifth paragraph: the counts run from the first page to the end of the one answered, and are the totals on the last, whose `cursor` is null. So "follow `cursor` to the last page, done when `misfits` is 0" is right | yes |
| create-element's `concepts` says which concepts are above, and whether the element fits each | `create-element.js:203`: the named concept first, then each other, each with `fits`. Rehearsal: a dog made after the link is answered with `pet` at `fits: false`, "`pet` is required" | yes |
| `graph add-to-concept` adds no second link | `add-to-concept.js`, step 8: `linking = !inConcept \|\| !inSet`. A node the thread already reaches, with no `set` given, gets its section and no link. Rehearsal: the change entry has `section-added` and no `membership-added` | yes |
| With no `concept`, firmware's own nodes are listed apart, under `firmware` | True of the nodes firmware's address list holds. The 22 nodes it installs for its sets' links come in `elements` as `no-json`, as the operation's own description says | in part (finding 1) |

## Rehearsal

On a test graph with firmware 1.0.0 installed by `lifecycle seed-firmware` and nothing else in it.

**"My dogs."**

- `graph create-concept` with `dog`: `already-exists`, `concept.firmware` true, nothing made, and the note cites the skill's section. `similar` lists `dog-breed`, firmware's, `shares-word`.
- `graph create-concept` with `pet dog`: `created`. `similar` lists `dog`, `firmware` true, `shares-word`. The 1.0.0 paragraph makes this the fourth case, so nothing is linked.
- `graph create-element` under `pet dog`, twice, each with a description: `created`, `fits` true.
- `graph create-concept` with `dogs`, the person's word as said: `created`, with the names `dogs` and `dogss`. `similar` lists `dog`, `plural-swap` (finding 6).
- The firewall doesn't keep an agent out of the examples. `graph create-element` under firmware's `dog` with no fields answers `created`, `fits` true. Only the skill's paragraph stops it, which is what ADR 0072 chose.

**"My pets."**

- `graph create-concept` with `pet`: `created`. `similar` lists `pet cat` and `pet dog`, both the person's own.
- `graph link-set`, `pet dog`'s superset under `pet`'s, then `pet cat`'s: each `linked`, each naming `pet` in `concepts`, with a note that gives the next command.
- `graph list-misfits` on `pet`: `misfits` 3, both dogs and the cat, each "`pet` is required".
- `graph add-to-concept` with no `fields`: refused 400 `invalid-fields`, "`pet.description` is required" (finding 2). With a description: `added`, and `concepts` gives `pet` and `pet dog` both `fits` true.
- `graph list-misfits` on `pet` again: `misfits` 0, `cursor` null.
- A third dog made under `pet dog`: `concepts` names `pet` with `fits: false`.
- `graph describe-node` on a dog: `pet` and `pet dog`, both `fits` true.
- `graph list-misfits` with no `concept`: `misfits` 4 and 26 entries in `elements`. One is the third dog, not yet mended. Three are the core nodes graphs of `pet`, `pet dog` and `pet cat`, each the instance's own, each failing firmware's `core nodes graph` schema ("`coreNodesGraph.slug` is required"). The other 22 are firmware's set-link nodes, `no-json`. Under `firmware`: 416 judged, 51 misfits.

**A concept under firmware's, the second and third cases.** `holiday image` made, one element, its superset linked under firmware `image`'s superset: `concepts` names `image` and `word`. `graph list-misfits` on `image` names the element, and `graph add-to-concept` with the path `image`'s schema asks for mends it. `graph list-misfits` on `word` answers `misfits` 0, with 44 `no-json` entries. `graph add-to-concept` with `word` is refused 409 `reserved-key` (finding 5).

`graph delete-concept` with `dryRun: true` on a concept just made answers `would-delete`, and without it `deleted`. No firmware 1.0.0 concept is refused `no-schema` by `graph list-misfits`.

## Findings

### Blocking

1. **High. Done-when 2 can't be met on firmware 1.0.0, and the skill's last sentence doesn't say what the whole-graph read answers there.** `SKILL.md`, the second section's last sentence; the story's Done when, item 2; the test plan's R5. After every right move, `graph list-misfits` with no `concept` still answers one misfit for each concept the person made: that concept's core nodes graph, which `graph create-concept` makes without the `slug` firmware's schema requires. ADR 0078 records it as open question 7. The node is the instance's own, so it comes in `elements` and counts in `misfits`, and by their declarations `graph update-node` and `graph add-to-concept` leave a core node to `graph create-concept`, so the agent has no write that mends it. `elements` also holds firmware's 22 set-link nodes as `no-json` (ADR 0078, open question 6), where the skill says firmware's own nodes are apart. So "lists no misfit among the person's nodes" is false for any agent, and R5's "`misfits` is 0 and `elements` is empty" is false on an instance with nothing of a person's in it: that graph already answers 22 entries. An agent that runs the check the skill offers sees three misfits on nodes it made and nothing that tells it they aren't from its link. Fix, in three parts:
   - The story's Done when, item 2, and R5 say what holds: `graph list-misfits` on `pet`, `pet dog` and `pet cat`, each followed to its last page, answers `misfits` 0; `graph describe-node` on each dog and the cat gives `fits` true for every concept; and the whole-graph read names none of the dogs or the cat. R5 names what the read does still list: one core nodes graph for each concept made, and the 22 `no-json` nodes.
   - The skill's last sentence says how to read the answer. For example: "It names each node once, with each concept it fails, and lists firmware's own nodes apart, under `firmware`. An entry marked `no-json` has no JSON to judge and is no misfit. Follow `cursor` as above." `no-json` takes a row (an `enum` at `elements[].outcome`), and HM17 holds the words.
   - The decider rules whether the skill also names the core nodes graph. A sentence in the present tense keeps to AC10: "Each concept `graph create-concept` makes shows one misfit of its own there, its core nodes graph, which no write of yours mends." Without it the agent reports three misfits it can't explain. The defect itself belongs to create-concept or to firmware's schema, and stays out of this story.

### Non-blocking

2. **Medium. Step 2 doesn't say which values the section needs, so the first call is refused.** `SKILL.md`, the numbered list's second item: "the section's values as `fields`". `graph list-misfits` says only "`pet` is required". Rehearsal: `graph add-to-concept` with no `fields` is refused `invalid-fields`, "`pet.description` is required". The agent gets there after one refusal, which the test plan asks the rehearsal to note. Fix: one sentence after the item's first: "The section must fit the concept's schema, which `graph describe-concept` gives; a concept made by `graph create-concept` asks for a description." `graph describe-concept` takes a row in the second table.

3. **Medium. The skill never gives the move for the person's own concepts: one of theirs under a broader one of theirs.** `SKILL.md`, the second section. The first section's table gives the link only for a firmware concept. The second section starts from a link already made, and its example ("with `pet dog` and `pet cat` both under `pet`") leaves the agent to work out that each superset goes under `pet`'s superset, and where a superset's key is read. This is the step the first rehearsal failed at: the agent left `pet` out. link-set's help does say to pass a superset's key, so an agent that reads it gets there. Fix: one sentence at the head of the section's second paragraph: "To put one concept under a broader one, link its superset under the broader concept's superset; `graph describe-concept` gives each as `superset`." `superset` takes a row (describe-concept's result).

4. **Medium. The three checks now skip a folder, and nothing reads the rest of the skill for an operation's name.** `describe-concept-agent-through-cli.test.js:103`, `describe-node-agent-through-cli.test.js:104`, `list-misfits-whole-graph.test.js:1035`. The narrowing is sound for what it is for: the two sections name the three operations, and HM19 and HM20 hold each name. A mention in `clients/cli/README.md` or `clients/cli/src/main.js` still fails each check (N1 to N3 killed). What is lost:
   - Any other file put in `clients/cli/skill/` may name the three with no test failing (N4 survives all five suites).
   - The skill outside the two sections is read by no test for operation names. A sentence in "Find and call an operation" that names `graph describe-node` and `graph no-such-operation` passes all five suites (N5). Before this commit CX1 and NX1 failed on it. HM19 reads the two sections only, and SK3 reads only spans that begin `tapestry`.

   Fix: skip the one file, `clients/cli/skill/SKILL.md`, in place of the folder. Add a test beside HM19 for the rest of the skill: outside the two sections, a backticked span of the shape `<group> <name>`, where the group is one of the catalog's, is one of the three older names (`import nostr`, `export nostr`, `graph declare-shared`). In `list-misfits-whole-graph.test.js` the comment sits under the line it explains; move it above.

5. **Low. "For each concept above" sends an agent to a call that is refused when the concept above is firmware's.** `SKILL.md`, "The link goes on working" paragraph. A superset linked under a firmware concept's superset joins `word` too: the rehearsal's link under `image` names `image` and `word`. `graph add-to-concept` with `word` is refused `reserved-key`, and nothing needs doing: `graph list-misfits` on `word` gives `misfits` 0, and create-element's `concepts` gives `word` with `fits` null and "There is nothing for you to do". The numbered steps come out right, since step 2 acts only on misfits. The later paragraph says "for each concept above". Fix: "so it needs the same `graph add-to-concept` call for each concept above that it doesn't fit. The answer's `concepts` says which those are: each whose `fits` is false." `fits` takes a second place in its row (create-element's `concepts[].fits`).

6. **Low. "With the person's word" makes a concept named `dogs`.** `SKILL.md`, "Call `graph create-concept` with the person's word". The Done-when's own words are "my dogs". Rehearsal: the name `dogs` is `created`, with the plural `dogss`, and firmware's `dog` comes back as `plural-swap`. create-concept's help does say the name is singular. Fix: "with the person's word, in the singular".

7. **Low. `made-elsewhere` doesn't always name an operation.** `SKILL.md`, the table's first row. For `graph-rule` the refusal says the rules are made from the rulebook and names no operation. Fix: "A refusal `made-elsewhere` says what makes that kind of node."

8. **Low. Seven changes of meaning pass every test.** S35, S36, S38 and S61 to S64 in Mutations. Among them: the 1.0.0 paragraph sending `dog` to the first case, "It adds a second link", and "done when `misfits` is 1". HM19 and HM20 hold names, and HM15 to HM17 hold some phrases; these sentences are held by neither. Fix: five more phrases. In HM15, "You may make elements and sets under a firmware concept" and "Treat them as the fourth case". In HM17, "It adds no second link", "when `misfits` is 0" and "null when it can't be judged".

9. **Low. Which version `tapestry lifecycle status` gives.** `SKILL.md`, the 1.0.0 paragraph's last sentence; `CITED_FIRST`'s `cli` row. The row holds `firmware.version`, which the declaration describes as the version the instance carries. What is in the graph is `firmware.installedVersion`, and it is null for an install that recorded none. The two differ on an instance that carries a later firmware than it has installed. An agent on such an instance reads the wrong one. In practice `similar` shows `dog` with `firmware` true wherever it is installed, so the cost is small. Fix: "gives the version of the firmware installed", with the row holding `firmware.installedVersion`; or leave the sentence and say in the row's comment that `version` is meant.

10. **Low. Two sentences say a little more than the code does.** "It judges every concept in one read": a call stops when its page is full, at its item bound or at its time bound, and carries on by `cursor`. The fix is in finding 1's second part. "A concept with no schema is refused `no-schema`: there is nothing to fit": the refusal also covers a schema that can't be read or doesn't compile, where there is something to mend. Fix: "A concept whose schema is missing or can't be used is refused `no-schema`, and the refusal says why."

### Left

1. The first section's order follows ADR 0092 Decision 3: call `graph create-concept`, then read. On a name that only shares a word the concept is made before the agent has read the firmware concept, and the take-back sentence covers the one case where that is wrong. The rehearsal found no step where this leaves a concept behind.
2. The rows hold a span against every operation a section uses it of. `concepts` is held against link-set, create-element and describe-node, and `concept` against both operations that take it. A span that two sentences use with two meanings still has one row; a reviewer checks the sentence by eye, as ADR 0092 Decision 2 says.
3. The first tries at S18 and S21 changed the span's first place in the file, which for `dryRun` and `tapestry lifecycle status` is outside the two sections, and passed. They aren't counted. They show the same thing as N5: spans outside the two sections have no table.
4. ADR 0092's open question 1 stands: a caller of the HTTP routes with no skill is sent to "the CLI skill" by the note and the two sentences.
5. The commits are authored under the repository owner's GitHub account, as every commit on `staging` is. No message names a person.

## Mutations

Ids: S in `clients/cli/skill/SKILL.md`; D in the two descriptions and `FIRMWARE_NOTE`; C in the catalog's code, a name the skill cites changed where it is declared; N for the three narrowed checks. S, D and C ran against `node test/operations/help-matches-answers.test.js`. N1 to N3 ran against the suite that owns the check; N4 and N5 against all three, `help-matches-answers` and `test/external-cli.test.js`.

92 runs, 83 killed and 9 survived.

| Id | Change | Result | Tests that fail |
|---|---|---|---|
| S1 | first heading "Before you create a concept" | killed | HM15, HM16, HM18, HM19, HM21, HM22 |
| S2 | second heading "A node in two concepts" | killed | HM15, HM17, HM18, HM19, HM21, HM22 |
| S3 | first heading made `###` | killed | HM15, HM16, HM18, HM19, HM21, HM22 |
| S4 | a heading between the two sections | killed | HM18 |
| S5 | first section moved after "Never" | killed | HM18 |
| S6 | second heading with a trailing space | killed | HM15, HM17, HM18, HM19, HM21, HM22 |
| S7 | `firmware-concept` to `firmware-closed` | killed | HM15, HM19 |
| S8 | `graph create-concept` to `graph make-concept` | killed | HM15, HM19 |
| S9 | `already-exists` to `exists` | killed | HM15, HM19 |
| S10 | `concept.firmware` to `concept.isFirmware` | killed | HM15, HM19 |
| S11 | `similar` to `near` | killed | HM15, HM19 |
| S12 | `shares-word` to `shared-word` | killed | HM19 |
| S13 | `match` to `matched` | killed | HM19 |
| S14 | `graph describe-concept` to `graph describe` | killed | HM15, HM19 |
| S15 | `schema` to `jsonSchema` | killed | HM19 |
| S16 | `properties` to `props` | killed | HM19 |
| S17 | `made-elsewhere` to `made-otherwise` | killed | HM19 |
| S18 | `dryRun` to `dry-run`, in the section | killed | HM19 |
| S19 | the slug `image` to `picture` | killed | HM19 |
| S20 | `dog-breed` to `dog-breeds` | killed | HM15, HM19 |
| S21 | `tapestry lifecycle status` to `tapestry lifecycle version`, in the section | killed | HM15, HM19 |
| S22 | the "ask them" sentence dropped | killed | HM15 |
| S23 | "tell the person the name you chose and why" dropped | killed | HM15 |
| S24 | the table's fourth row dropped | killed | HM15, HM16 |
| S25 | the fourth case links under firmware's | killed | HM16 |
| S26 | the first case told to link | killed | HM16 |
| S27 | the third case under a "broader name" | killed | HM16 |
| S28 | the second case uses firmware's concept | killed | HM16 |
| S29 | the `graph delete-concept` sentence dropped | killed | HM15, HM19 |
| S30 | the pointer to the second section dropped | killed | HM15 |
| S31 | the pointer quotes another title | killed | HM15 |
| S32 | the 1.0.0 rule reversed | killed | HM15 |
| S33 | the paragraph opens "On firmware 1.1.0" | killed | HM15 |
| S34 | a paragraph after the 1.0.0 one | killed | HM15 |
| S35 | 1.0.0: "the fourth case" to "the first case" | survived | |
| S36 | "You may not make elements or sets under a firmware concept" | survived | |
| S37 | the two bullets swapped | killed | HM15 |
| S38 | `shares-word` "means the two are one concept" | survived | |
| S39 | "checks no schema" to "checks every schema" | killed | HM17 |
| S40 | `note` to `notes` | killed | HM17, HM19 |
| S41 | link-set's `concepts` to `brought` | killed | HM17, HM19 |
| S42 | step 1's `graph list-misfits` to `graph misfits` | killed | HM17, HM19 |
| S43 | `no-schema` to `schema-missing` | killed | HM19 |
| S44 | `node` to `element` | killed | HM17, HM19 |
| S45 | `fields` to `values` | killed | HM17, HM19 |
| S46 | `cursor` to `next` | killed | HM19 |
| S47 | `misfits` to `count` | killed | HM19 |
| S48 | step 2 names `graph update-node` | killed | HM17, HM19 |
| S49 | `fits` to `fit` | killed | HM17, HM19 |
| S50 | "with no `concept`" reworded | killed | HM17 |
| S51 | "under `firmware`" to "under `own`" | killed | HM17, HM19 |
| S52 | the example `pet cat` to `pet fish` | killed | HM19 |
| S53 | a whole command, `tapestry graph link-set` | killed | HM17, HM19 |
| S54 | an operation by its name alone, `link-set` | killed | HM19 |
| S55 | a board id | killed | HM22 |
| S56 | "is not built yet" | killed | HM22 |
| S57 | steps 1 and 2 swapped | killed | HM17 |
| S58 | the "made later" paragraph dropped | killed | HM17, HM19 |
| S59 | the `graph describe-node` paragraph dropped | killed | HM17, HM19 |
| S60 | "one section for each" dropped | killed | HM17 |
| S61 | "It adds a second link" | survived | |
| S62 | "done when `misfits` is 1" | survived | |
| S63 | `fits`: "true or false", null dropped | survived | |
| S64 | `concepts` "names each element the link moved" | survived | |
| S65 | step 3 dropped | killed | HM19 |
| S66 | the `pet` example sentence dropped | killed | HM19 |
| S67 | a new span with no row, `limit` | killed | HM19 |
| S68 | "rules group" in a section | killed | HM14, HM19 |
| S69 | the first heading a second time | killed | HM15, HM16, HM19, HM22 |
| D1 | create-concept's sentence dropped | killed | HM21 |
| D2 | create-concept's sentence cites another title | killed | HM21 |
| D3 | create-concept's sentence moved to the paragraph's end | killed | HM21 |
| D4 | link-set's sentence dropped | killed | HM21 |
| D5 | link-set's sentence cites another title | killed | HM21 |
| D6 | `FIRMWARE_NOTE` cites another title | killed | HM15 |
| C1 | list-misfits: the refusal `no-schema` renamed | killed | HM20 |
| C2 | link-set: the result's `note` renamed | killed | HM20 |
| C3 | describe-node: `fits` renamed | killed | HM20 |
| C4 | create-concept: `shares-word` out of `match`'s enum | killed | HM20 |
| C5 | create-concept: a `similar` entry no longer requires `firmware` | killed | HM20 |
| C6 | add-to-concept: the input `fields` renamed | killed | HM20 |
| C7 | list-misfits: the result's `cursor` renamed | killed | HM20 |
| C8 | create-element: `made-elsewhere` out of its refusals | killed | HM20 |
| C9 | update-concept: `firmware-concept` out of its refusals | killed | HM20 |
| C10 | list-misfits: the whole-graph `firmware` renamed | killed | HM20 |
| C11 | delete-concept: the input `dryRun` renamed | killed | HM20 |
| C12 | list-misfits: the top-level `misfits` renamed | killed | HM20 |
| N1 | `clients/cli/README.md` names describe-node | killed | NX1 |
| N2 | `clients/cli/src/main.js` names describe-concept | killed | CX1 |
| N3 | `clients/cli/README.md` names list-misfits | killed | LW23 |
| N4 | a second file in `clients/cli/skill/` names all three | survived | |
| N5 | "Find and call an operation" names `graph describe-node` and `graph no-such-operation` | survived | |

Every wrong or vanished name is caught: all 44 changes to a cited span, heading or title (S1 to S21, S40 to S54, S67, S69, D2, D5, D6) and all twelve renames in the code. The nine survivors are seven changes of meaning in prose (finding 8) and the two the narrowing lets through (finding 4).

## Verdict

**CHANGES_REQUESTED**

One thing blocks. The story's second Done-when can't be reached on firmware 1.0.0 by any agent, because the whole-graph read names one misfit for every concept `graph create-concept` makes and 22 of firmware's own nodes as `no-json`, and the skill's last sentence sends an agent to that read without a word on either (finding 1). The fix is small: the Done-when and R5 reworded to what holds, one or two sentences in the skill, a row, and a phrase in HM17. It needs the decider's word on whether the skill names the core nodes graph.

The rest is sound. Every field, code, input and enum value the two sections cite is in the merged code as the skill says, with two small overstatements (findings 7 and 10). The text carries out ADR 0072's Questions 2 and 4 as accepted. The table tests catch every wrong or vanished name tried, in the skill and in the code. The first Done-when holds in the rehearsal.

Before the story is Done, with finding 1: findings 2 and 3, a sentence each, since each is a step of the second case that an agent guesses at or gets right only after a refusal; and finding 4, so that the rest of the skill is read by some test again. Findings 5 to 10 are a few words each and can follow.

## When it passes

- [ ] ADR 0092 `**Status:**` moved from `Proposed` once the decider rules on its four decisions.
- [ ] Story `**Status:**` flipped to `Done` and its criteria ticked, once findings 1 to 4 are closed. This review changed no file but itself.
- [ ] The rehearsal with an agent in the loop, R1 to R5 as the test plan gives them after finding 1's change, with its notes added here.

## Fixes, by the builder

All ten findings are fixed in one commit, "Story 92: review and its fixes". The tests changed first and failed for the reasons below; the text followed. Left 1 to 5 stand as the review wrote them.

1. **The whole-graph read.**
   - The story's Done when, item 2, and the test plan's R5 now say what holds: `graph list-misfits` on `pet`, `pet dog` and `pet cat`, each followed to its last page, answers `misfits` 0; `graph describe-node` gives `fits` true for every concept of each dog and the cat; and the whole-graph read names none of them. Both say what that read still lists: firmware's 22 set-link nodes as `no-json`, and, until story 89 is merged, one core nodes graph for each concept made. That second one is a defect of `graph create-concept`, and it is not the skill's to explain.
   - The skill's last sentence now says how to read the answer: "It names each node once, with each concept it fails, and lists firmware's own nodes apart, under `firmware`. An entry marked `no-json` has no JSON to judge and is no misfit. Follow `cursor` as above." `no-json` has a row, an `enum` at list-misfits' `elements[].outcome`. HM17 holds the three sentences.
   - As ruled, the skill has no sentence about the core nodes graph.
2. **Step 2's values.** After its first sentence, step 2 says: "The section must fit the concept's schema, which `graph describe-concept` gives; a concept made by `graph create-concept` asks for a description." Both operations have `op` rows in the second table, and HM17 holds the sentence.
3. **One concept under a broader one.** The second section's link paragraph now opens: "To put one concept under a broader one, link its superset under the broader concept's superset; `graph describe-concept` gives each as `superset`." `superset` has a row, describe-concept's result. HM17 holds the sentence.
4. **The narrowed checks.** CX1, NX1 and LW23 now skip only `clients/cli/skill/SKILL.md`, not the folder. A second file in `clients/cli/skill/` that names the three operations fails all three again (N4). The new HM23 reads the skill outside the two sections. There, each backticked `<group> <name>` span whose group is one of the catalog's must be `import nostr`, `export nostr` or `graph declare-shared`. N5 now fails HM23. In `list-misfits-whole-graph.test.js`, the comment sits above the line it explains.
5. **Concepts above that it doesn't fit.** "The link goes on working" now says "for each concept above that it doesn't fit. The answer's `concepts` says which those are: each whose `fits` is false." The `fits` row holds create-element's `concepts[].fits` as well as describe-node's. HM17 holds the words.
6. **In the singular.** "Call `graph create-concept` with the person's word, in the singular". HM15 holds it.
7. **`made-elsewhere`.** The table's first row says "A refusal `made-elsewhere` says what makes that kind of node". HM16 holds it.
8. **The prose survivors.** HM15 holds "You may make elements and sets under a firmware concept" and "Treat them as the fourth case". HM17 holds "It adds no second link", "when `misfits` is 0" and "null when it can't be judged". S35, S36 and S61 to S63, run again, each now fail. S38 and S64 still pass: no phrase was asked for them.
9. **Which version.** The 1.0.0 paragraph ends "`tapestry lifecycle status` gives the version of the firmware installed." The `cli` row holds `firmware.installedVersion`. HM15 holds the words.
10. **What the code does.** Step 1 says "A concept whose schema is missing or can't be used is refused `no-schema`, and the refusal says why." "In one read" is gone, replaced by finding 1's sentences.

The story's "The draft" section, its table of cited names, and the test plan's tables and test rows match the new text.

Two edits to this file, made so `scripts/harness-lint.sh` reads its verdict: the verdict line now says `CHANGES_REQUESTED`, the lint's own token, in place of "CHANGES NEEDED". The heading "On PASS" became "When it passes", because the lint reads the last PASS on a heading as the final verdict.

Runs after the fixes: `help-matches-answers` 23 passed, `external-cli` 53, `describe-concept-agent-through-cli` 2, `describe-node-agent-through-cli` 2, `list-misfits-whole-graph` 33, `create-concept` 46 and `link-set` 32, none failed. `harness-lint`: clean. `~/.tapestry` doesn't exist after them.

## Re-review

By the reviewer, 2026-12-10, of commit `84ead58fa`. The reviewer read its whole diff against `1243e3807` and checked each fix against its finding.

Runs: `help-matches-answers` 23 passed, 0 failed. `scripts/harness-lint.sh`: clean. `git status` was empty after the mutation runs, and `~/.tapestry` doesn't exist.

### The ten findings

| Finding | Resolved | How |
|---|---|---|
| 1. The whole-graph read | yes | The Done when and R5 now say what holds on firmware 1.0.0, and name what the read still lists: 22 `no-json` nodes, and one core nodes graph for each concept made until story 89 is merged. The skill says how to read the answer, with `no-json` as a row. The decider ruled that the skill doesn't name the core nodes graph, and the caveat is in the story and the test plan in its place |
| 2. Step 2's values | yes | The sentence is in step 2, and HM17 holds it. Both operations it names have rows |
| 3. One concept under a broader one | yes | The link paragraph opens with the move and where a superset is read. `superset` has a row, and HM17 holds the sentence |
| 4. The narrowed checks | yes | CX1, NX1 and LW23 skip the one file. HM23 reads the skill outside the two sections. N4 and N5 are both killed now |
| 5. Each concept above | yes | "for each concept above that it doesn't fit", with `fits` held against create-element's answer too |
| 6. In the singular | yes | HM15 holds the words |
| 7. `made-elsewhere` | yes | "says what makes that kind of node"; HM16 holds it |
| 8. The prose survivors | yes | The five phrases asked for are held. S38 and S64 still pass, and no phrase was asked for them |
| 9. Which version | yes | "gives the version of the firmware installed", and the row holds `firmware.installedVersion` |
| 10. What the code does | yes | Step 1's sentence is reworded, and "in one read" is gone |

HM23 does what finding 4 asked. It takes the two sections out of the text, reads every backticked span of the shape `<group> <name>` whose group is one of the catalog's, and fails on any but the three older names. It also fails when one of the three is gone. A span that names a made-up group, such as `things do`, is outside it, as it was outside CX1 and NX1 before.

### Mutations

18 runs against the fixed tree, 16 killed and 2 survived.

| Id | Change | Result | Tests that fail |
|---|---|---|---|
| S35 | 1.0.0: "the fourth case" to "the first case" | killed | HM15 |
| S36 | "You may not make elements or sets under a firmware concept" | killed | HM15 |
| S38 | `shares-word` "means the two are one concept" | survived | |
| S61 | "It adds a second link" | killed | HM17 |
| S62 | "done when `misfits` is 1" | killed | HM17 |
| S63 | `fits`: "true or false", null dropped | killed | HM17 |
| S64 | `concepts` "names each element the link moved" | survived | |
| N4 | a second file in `clients/cli/skill/` names all three | killed | NX1, CX1, LW23 |
| N5 | "Find and call an operation" names `graph describe-node` and `graph no-such-operation` | killed | HM23 |
| R1 | `no-json` to `no-JSON` in the skill | killed | HM17, HM19 |
| R2 | `superset` to `supersets` in the skill | killed | HM17, HM19 |
| R3 | "in the singular" dropped | killed | HM15 |
| R4 | "that it doesn't fit" dropped | killed | HM17 |
| R5 | the version sentence as it was | killed | HM15 |
| R6 | `rules check` named outside the two sections | killed | HM14, HM23 |
| R7 | an older name, `graph declare-shared`, loses its backticks | killed | HM23 |
| R8 | `no-json` out of `OUTCOMES` in `_misfits.js` | killed | HM20 |
| R9 | lifecycle status: `installedVersion` renamed | killed | HM20 |

With the first round, 110 runs: 99 killed. Of the nine first-round survivors, seven are now killed. The two left are sentences of explanation that no row or phrase holds.

### Still open, and not this story's

- The rehearsal with an agent in the loop, R1 to R5. The reviewer's run of the same calls through the real operations is in Rehearsal above.
- ADR 0092 is still `Proposed`. Its four decisions are the decider's.
- Story 89, for the core nodes graph. When it is merged, the caveat in this story's Done when and in R5 comes out.

### Final verdict: PASS

The story is set to `Done` and its ten criteria are ticked.
