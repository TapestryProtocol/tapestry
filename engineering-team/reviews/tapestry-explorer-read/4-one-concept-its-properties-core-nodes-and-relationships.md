# Review: Story 4, One concept: its Properties, Core nodes and Relationships (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-11
**Diff:** `git diff 3cec51379..HEAD` on branch `A11.3-properties-core-nodes-relationships`, HEAD `13900afa6`. `3cec51379` is the base taken from `origin/staging`. Three commits are under review:
- `a6ee25c36`: ADR 0004, accepted at its gate.
- `6d5a3a8d3`: the test plan and the failing tests. Three new operations suites (`list-properties`, `list-core-nodes`, `list-concept-relationships`), the seed helper `test/helpers/conceptPartsGraph.js`, the graph fake's listed-entries check in `test/helpers/graphFake.js`, and additions to story 1's, 2's and 3's page suites.
- `13900afa6`: the implementation. The three reads and `_conceptParts.js`'s `coreRoles`; the catalog and `docs/STACK.md`; the four pure modules; the three new tables, the routes, the tab row, the Overview link, the type filter in `ExplorerTable.jsx`, `readAll.js`, `useTableView.js` and two CSS rules; ADR 0004's Measured section; the story's Deviations.

**Against:**
- story [`4-one-concept-its-properties-core-nodes-and-relationships.md`](../../stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md): its acceptance criteria, the calls settled at planning, and its Deviations;
- ADR [`tapestry-explorer-read/0004`](../../decisions/tapestry-explorer-read/0004-properties-core-nodes-and-relationships-three-reads-and-three-tables.md): Decisions 1 to 11, the Consequences, the Implementation notes and the Measured section;
- test plan [`4-…test-plan.md`](../../stories/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.test-plan.md), its manual checks and its "Left to review";
- the product guides the story binds: `product-team/guides/tapestry-explorer-design-guide.md` and `tapestry-explorer-design-words.md`.

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the wrapper `tmp/explorer-4/safe-run.sh`: stub `curl` and `docker` first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here. So two independent reviewers read the diff with none of the Implementer's reasoning: one on the server reads and their shared module, one on the page and its pure modules. Each read files only and ran nothing. Together they reported 12 findings. I checked each finding against the code, the ADR and the plan, and I list below what holds.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T161240Z-34381-4ce6`.** `npm run gate:status -- --label explorer-4-review` reads: `20261211T161240Z-34381-4ce6 [explorer-4-review] started 2026-12-11T16:12:40.786Z on 13900afa — PASS, exit 0, 4793 passed, 0 failed, 163 skipped, 272/272 suites`.
  - **The list** comes from the diff by story 3's method (`tmp/explorer-4/review/derive.js`, gitignored): CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a name the change touched. That gives 95 registered suites. The `operations` entry expands to one unit for each file under `test/operations/`, the three new suites among them.
  - **The skips** are live tests in suites that need a stack. No skip falls in the story's suites.
  - **The story's own suites** (passed, failed, skipped): `operations/graph/list-properties` 16/0/0, `list-core-nodes` 12/0/0, `list-concept-relationships` 18/0/0, `tapestry-explorer-concept-lib` 23/0/0, `-table-lib` 25/0/0, `-concept` 23/0/0, `-wiring` 11/0/0, `-lib` 8/0/0.
  - **describe-node** passes 18 of 18 in this run, DN13 and DN18 included.
  - **The stubs** refused `docker` seven times, each from a live case that then skips. `curl` was never called.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`.
- [x] **Decision 11's measure** (ADR 0004, Measured): the Relationships read for the concept **word** took 1,646 ms cold over its 9 requests, under the 2 s bound, and 245 to 417 ms warm. Its 1,800 rows matched the seeded graph.
- [~] **Build and browser run (the Implementer's).** `vite build` of `13900afa6` succeeds. The run behind it is partial and has no record in the repo: Blocking 1.
- [ ] **The check figures on the owner's instance.** Not yet run. They need the owner's yes. See "Manual checks still open".
- [ ] _Lint not configured; skipped._
- [ ] _Typecheck not configured; skipped._

## Spec adherence
- [x] Every acceptance criterion has a passing test.
- [~] No criterion is silently dropped. The criterion "Designed states", in Light and in Dark, has no Dark run behind it (Blocking 1).
- [x] No behavior added that isn't in the story.

## ADR adherence
- [~] Files changed match the ADR's implementation notes. `readAll.js`, `useTableView.js` and `explorer.css` are beyond them, and the Deviations log each change. `list-properties`' fields with no property node depart from Decision 1 with no log (Blocking 2).
- [x] Layering / module boundaries respected. Each read keeps its statements in its own file or in `_conceptParts.js`. `_concepts.js`'s `rolesOf`, `_properties.js` and `export/_scope.js` are unchanged, as the Implementation notes ask. The page reaches the server only through the addresses the wiring suite's S4 lists.
- [x] No new dependencies the ADR didn't authorize.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form. No assistant key is hardcoded, and no 64-character hex appears in the diff.
- [x] Firmware reinstall called out (or performed) if concept definitions changed. No concept definition changed, and the reader's table of slugs keeps its seventeen.
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable: the reads are graph operations.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging or `console.log`.
- [x] No commented-out code.
- [~] Error paths and edge cases handled where it matters. The code stops a read on a failed later page, but no test holds it (Non-blocking 1).
- [x] Concurrency / race conditions considered. The page remounts on a new key, and each read checks a live flag, so a late answer never lands on another concept.
- [x] Security: every input reaches Cypher as a parameter. `limit` is checked as a whole number. Relationship types in statement text come only from installed firmware. The listed entries' type is tested in the WHERE as a parameter.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling without an ADR.

## Product-guide adherence
- [x] Copy matches the words file verbatim: CP5 to CP7, X81, X112 to X120, X122, X123 and L20's eight forms, each by its id. X119one is Decision 10 case 5's singular form, which W2 derives from X119 and checks.
- [~] Design-guide patterns honored. The new CSS uses tokens only and adds no color. The loading, failure and empty states are built, but no run has looked at them in Dark (Blocking 1).

## Findings

### Blocking

1. **The browser run is partial, and the repo holds no record of it.** The plan's manual check (test plan, Manual checks) asks for a run in Light and in Dark, at full width and at 760 px, covering R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships and R3-GrokBotProperties, with R3-FailurePart and R3-DarkFailurePart for the states. The story's "Designed states" criterion names Light and Dark. The Implementer's run (`tmp/explorer-4/browser/notes.md`, gitignored) covered Dark at 800 px and Light at 760 px. It never drew Dark at full width, R3-GrokBotProperties, dog's own figures (the primary property alone with X120 and X119 for three fields, 8 core nodes, 8 relationships as the table opens), X115 on the page, or a failed Properties or Relationships read. In Dark, a pressed type button sets `code.mono` text on `--surface-muted`, and no one has looked at it.
   **Asked change:** shape the fake on the drawings' figures (dog and grok bot), run every screen the plan names in Light and in Dark at full width and at 760 px, with each part's failure and X115, and record the run in the test plan's Manual checks as story 3's plan records its own.

2. **`src/operations/catalog/graph/list-properties.js:82-87`: a field's path follows only parents labelled `Property`.** `walkOf` links a node to `(up:Property)`. Decision 1 gives a field's path as "the names of the nodes from just under a primary property down to it, through `IS_A_PROPERTY_OF`", with no label, and the row walk (`propertiesWalk`, `IS_A_PROPERTY_OF*0..`) passes through any node. In a tree where `ext:Property` sits under a node `phone` that lacks the label, `ext` is a row with the parent "phone", and the same answer's `withNoNode` holds `phone.ext`. So X119 says that `phone.ext` has no property node while the table lists `ext` under phone. The story asks for no false sentence, and the Deviations don't log this.
   **Asked change:** tests first: a seed case with such a node and the two `withNoNode` entries it should give (`phone` alone). Then the fix: a path passes through any node of `IS_A_PROPERTY_OF` in the walk, and a node with no key, or with no `Property` label, stands for no field.

### Non-blocking

1. **No test fails or refuses a later page.** CG11 and CG22 fail page 1 only. `readAll.js:50-53` stops on any page and drops what it read, and Properties and Core nodes now read `schemaFields` and `missing` from the last page's answer (`readAll.js:72,77`). **Asked change:** a CG22 case on word's Relationships with a 500 on page 2, and one with a 403 on page 2.
2. **The logged deviation on a listed HAS_ELEMENT has no test.** A HAS_ELEMENT a graph lists, to an element the point of view leaves out, stays a row with `classThread` false, and `leftOut` skips it (`list-concept-relationships.js:246-251`). No seed case holds it, so RL10 would pass if the row went or counted twice. **Asked change:** list a left-out element's HAS_ELEMENT in a seeded graph and assert the row and `leftOut` from the owner.
3. **The page copies `_concepts.js`'s ROLES by hand** (`src/lib/explorerConcept.js:53`). A role the server answers outside the copy would drop its row, and "{n} nodes" would count one too few. **Asked change:** a test that compares the two lists.
4. **Smaller server cases no test holds:** a further graph named in both `graph.nodes` and `graph.imports`; one node in two roles (`_conceptParts.js` dedupes by role and key); an end that is a change entry; a start two headers point to; a piece with no description beside a description tag. Each reads right in the code. **Optional:** add those the Tester finds cheap.
5. **X84 sorts two ways in one table.** Field name, From and To sort a node with no name last (`PropertiesTable.jsx:34,80`, `RelationshipsTable.jsx:65,67`), by story 2's rule for a name. Parent property sorts a parent with no name by the words "no name of its own" (`explorerConcept.js:137-141`), as Decision 6 reads. **Asked change:** log it under the story's Deviations.
6. **A role held twice reads twice in "Listed by".** With two concept graphs that list one relationship, the cell reads "the concept graph, the concept graph". The server is right, since their keys differ, and Decision 10 case 1 shows each node. Keep as built; the book's close can carry it to the product team.
7. **A Properties tab with no row and no note shows only its caption.** A concept with no primary property and a schema the Explorer can't read gives that. Decision 10 case 6 chose no table and no total line, and the words file has no sentence for the case. No code change: the book's close carries it back as a words gap, beside X119one.
8. **A link whose only chosen type is gone opens on X115** (`explorerTable.js:179-185`), the plan's "Left to review" item. The sentence is true, the address round-trips, and every button stays pressable. Keep as built.
9. **Two logged deviations judged sound.** `required` is yes when any source says yes, where `_properties.js`'s `requiredIn` lets the piece decide. The two differ only in a hand-edited tree, and Decision 10 case 7 reads "Yes when either requires it". `description` follows Decision 1's whole chain, so a primary property can show create-concept's tag where `describe-concept` shows none. The tag describes the node truly.
10. **`list-properties` and `list-core-nodes` have run only in the fake.** Their `EXISTS {}` subqueries and aliases match what `list-sets` already ships. Staging, on Neo4j 5.26.10, gives all three reads their first real run.
11. **The merge of staging before the PR conflicts in `test/helpers/graphFake.js`.** `origin/staging` (`7ff130671`) changed the fake beside the new listed-entries check (stories graph-operations-first-slice #102 to #104). The catalog still plans 77 operations on staging, so "80" and "60 built" hold after the merge.

### Harness friction
1. None.

## Manual checks still open

- **The check figures**, on the owner's instance, read only, on the owner's yes: custom nip's 5 Properties rows, physics glossary entry's 16 rows and four sources, dog's three tables, and the handles of "Concepts touched". The three new reads run on no instance until a deploy. So the figures come from the reads Planning used, or from staging after the merge, as story 3's came.

## Verdict
**CHANGES_REQUESTED**

The reads, the tables and the type filter match the ADR, the gate is clean, and the measure is well under its bound. Two things block. The browser run is partial and has no record in the repo. A field's path in `schemaFields` departs from Decision 1 and can state a false X119. Non-blocking 1 to 3 and 5 ask small changes, and the owner fixes findings before the PR.

## Round 2 (2026-12-11)

**Diff:** `git diff b0434ab70..c6ea88b52`, on top of round 1's diff. Two commits:
- `164e676da`: the tests for round 1's findings. PR17 in `list-properties`, CN13 in `list-core-nodes`, RL19 and RL20 in `list-concept-relationships`, CG24 in the page suite and CC15 in the concept library suite. The seed gains place's ext under phone, the concept listed thread and the concept two roles. The test plan records each addition.
- `c6ea88b52`: the fix. `_conceptParts.js`'s `propertiesWalk` takes an `end`. `list-properties.js`'s `walkOf` walks to any node, and `fieldsWithNoNode` lets only a keyed property node stand for a field. The story's Deviations log the walk and the X84 sort. The test plan records the browser run and the fix's gate runs.

**Against:** round 1's two blocking findings and its five asked non-blocking ones, the story, ADR 0004, the test plan, and the design guide.

**Method.** As in round 1. One independent reviewer read both commits with no word of the Implementer's view, and ran nothing. I checked each of its findings against the code, the records and the run's notes. I also rebuilt the page and derived the gate list again.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T163646Z-50160-ae68`.** `gate:status` reads `PASS, exit 0, 4799 passed, 0 failed, 163 skipped, 272/272 suites`. The run stood on `164e676d` with the fix's files uncommitted. `c6ea88b52` commits those files and adds one sentence to the test plan. The list derived again from `3cec51379..c6ea88b52` is round 1's 95 entries, and the run holds each of them. The six new tests account for the six passes over round 1's count. The stubs refused `docker` seven times, the same seven probes as in round 1.
- [x] **The new tests fail on the old code.** Run `20261211T163247Z-47901-e67f` put the new tests on round 1's source. `list-properties` gave 14 passed and 3 failed: PR17, PR8 and PR9, each because place's `withNoNode` holds `phone.ext`. The other four suites passed on both trees. Their new tests guard calls the build already made.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean (0 violations) at `c6ea88b52`.
- [x] **Build.** A `vite build` of HEAD gives the browser run's bundles byte for byte. So the run drew the page code under review.
- [x] **House rules.** The diff holds no 64-character hex, no name of a person or host, and no new tooling.

### Round 1's findings

| Finding | Result |
|---|---|
| Blocking 1: the browser run is partial and unrecorded | Recorded, but still partial: Blocking 1 below. |
| Blocking 2: a field's path follows only parents labelled `Property` | Fixed. The schemaFields walk is `propertiesWalk(rels, 'p')` (`_conceptParts.js:82-87`, `list-properties.js:87-91`). The rows and `countParts` keep the default end, so no row, total or count moves. The nodes that stand for a field are the rows: same walk, same label, same key test. PR17 fails if the walk asks the label again or if phone stands for a field. |
| Non-blocking 1: no test fails or refuses a later page | Fixed by CG24. It proves the failure fell on page 2 (the second read carries page 1's cursor), and it checks that no row and no type button from page 1 stand. |
| Non-blocking 2: the listed HAS_ELEMENT deviation has no test | Fixed by RL19. It counts that row exactly once, checks `leftOut` 0, and shows the owner's view does leave the element out elsewhere. |
| Non-blocking 3: the page copies ROLES by hand | Fixed by CC15. It reads `ROLES` from `_concepts.js`'s text and fails when it reads nothing. |
| Non-blocking 4: smaller server cases (optional) | Two of five: CN13 and RL20. The plan says why the other three would move existing figures. |
| Non-blocking 5: X84 sorts two ways | Logged under the story's Deviations. |
| Non-blocking 6 to 11 | Stand as written, for the book's close and the PR. |

### Blocking

1. **The browser run still leaves cells of its plan undrawn.** Round 1 asked for every screen the plan names, in Light and in Dark, at full width and at 760 px, with each part's failure and X115. The record (test plan, Manual checks, from line 356) says "Done" and names no cell's scheme or width. The run's notes (the main checkout's `tmp/explorer-4/browser/r2-notes.md`) show these cells never drawn:
   - dog's Properties and dog's Core nodes at 760 px, in either scheme;
   - grok bot's Properties in Dark at full width, and in Light at 760 px;
   - dog's Relationships in Light: it was read as text only, so no one has seen Light's pressed type button. Also in Light at 760 px;
   - X115 in Light;
   - each part's failure in its other scheme;
   - the reading state (X85's captions over skeleton rows), and X80 and X81, in either scheme, in this round or in round 1. The story's criterion "Designed states" names them, and the plan maps "Designed states in Light and in Dark" to this run alone (line 188).

   A Dark skeleton caption with weak contrast, or a Light Properties table at 760 px that made the page scroll sideways, would pass this record.
   **Asked change:** draw the missing cells with the same fake (its `slow` mode holds a read open). Record a table of screen, scheme and width in Manual checks. Otherwise record exactly what ran and ask the owner to accept the smaller set.

### Non-blocking

1. **Nothing tests the half of the fix that asks for a key.** `list-properties.js:133` lets a node stand for a field when it is keyed and labelled `Property`. ghost has no key and holds echo, but place's section names neither (`test/helpers/conceptPartsGraph.js:268-269`). Removing `keyed(...)` would fail no test. **Asked change:** add `ghost {echo}` to place's section, and expect `ghost` in `withNoNode` with no `ghost.echo`.
2. **The record in the repo leaves out two facts the notes hold.** The fake named the core nodes graph's wiring IS_THE_CORE_NODES_GRAPH_FOR, where the graph says IS_THE_CORE_GRAPH_FOR, and shots 04 and 09 show it. The home page's routes went unanswered, where the record says the fake "answered every `/api` route". **Asked change:** say both in the record.
3. **A node with no `Property` label can start a path.** `walkOf`'s `primary` asks no label (`list-properties.js:91`). So a node in the walk with no label that also points to the header as its primary property becomes a start (`list-properties.js:155`). The walk itself starts only at a labelled primary property, so this needs a hand-made tree. No change.
4. **The plan's rule for a contrast check** (line 342) applies to the next run. Measure the text element itself, and skip its button or link container. After a press, wait for transitions to end.

### Harness friction

1. None new.

### Verdict (round 2)

**CHANGES_REQUESTED.** The code fix is right, every new test bites, and the gate passes. The browser run still leaves undrawn cells that round 1 asked for, the reading state among them, in both schemes. The ask needs a browser run and its record, with no code change. Non-blocking 1 asks for one seed line and one expected field.

## Round 3 (2026-12-11)

**Diff:** `git diff 72e17f142..9bcbf4f35`, on top of round 2's diff. Two commits:
- `3fdb94f4c`: the test for round 2's Non-blocking 1. place's section gains ghost {echo}, and PR18 expects `ghost` in `withNoNode` with no `ghost.echo`. The test plan records PR18 and its two runs.
- `9bcbf4f35`: the second browser run's record, for round 2's Blocking 1 and Non-blocking 2 and 4. Manual checks gain a table of screen, scheme and width, the states in both schemes, X80 and X81, and contrast figures. The record says what the fake answers, and which shots of the first run show the fake's wrong wiring name. The contrast rule in Edge cases is ticked.

No commit since round 2 changes source. `git diff 13900afa6 HEAD -- ui/` is empty, so both browser runs drew the page under review.

**Against:** round 2's blocking finding and its asked non-blocking ones, the story's criterion "Designed states", the test plan, and the design guide.

**Method.** As in rounds 1 and 2. One independent reviewer opened all 35 shots of the second run and the first run's shots the record cites. It checked each against the record and the story, with no word of the Implementer's view, and ran nothing. I checked each of its findings against the shots, the guide and the code, and I ran the gate again.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T165500Z-86805-689a`** on `9bcbf4f3`. `gate:status` reads `PASS, exit 0, 4800 passed, 0 failed, 163 skipped, 272/272 suites`. The list derived again from `3cec51379..9bcbf4f35` names round 2's 34 changed files and its 95 entries. PR18 accounts for the one pass over round 2's count. The stubs refused `docker` seven times, the same seven probes as before. Log: the main checkout's `tmp/explorer-4/r3-gate.log`.
- [x] **PR18 bites.** The test plan records the mutant run `20261211T164817Z-55617-bb72`. With the key test dropped, PR18 fails, and so do PR8, PR9 and PR17.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean (0 violations) at `9bcbf4f35`.
- [x] **House rules.** The diff holds no 64-character hex, no name of a person or host, and no new tooling.

### Round 2's findings

| Finding | Result |
|---|---|
| Blocking 1: the browser run leaves cells undrawn | Fixed. Each listed cell has a shot, and each shot matches its label: dog's Properties and Core nodes at 760 px (r3 14, 15, 29, 30); grok bot's Properties in Dark at full width (r3 21) and in Light at 760 px (r3 17); dog's Relationships in Light (r3 01, 16); X115 in Light (r3 05); each failure in its other scheme (r3 08, 09, 25, 35); the reading state in both schemes (r3 11 to 13, 26 to 28); X80 and X81 in both (r3 06, 07, 23, 24). Manual checks hold the table of cells. |
| Non-blocking 1: nothing tests the key half of the fix | Fixed by PR18. |
| Non-blocking 2: the record leaves out two facts | Fixed. The record says the fake answers every read the Explorer makes, and answers 404 to the frame's own routes. It says the first run's shots 04 and 09 show IS_THE_CORE_NODES_GRAPH_FOR. The second run's shots show IS_THE_CORE_GRAPH_FOR (r3 16, 31). |
| Non-blocking 3: a node with no label can start a path | Stands as written. No change. |
| Non-blocking 4: the contrast rule | Followed. The second run measured text elements on load, with no press before a measure. Every figure passes 4.5:1. |

### Blocking

None.

### Non-blocking

1. **The record's tables leave blanks they do not explain.** The table of cells has no shot for X115, X80, X81 or the reading state at 760 px, and none for two failures in Light at 760 px. The contrast table has no Light figure for a table cell. Round 2 asked for none of these, so the run meets its ask, but a reader of the record cannot tell that. **Asked change:** one sentence under the table of cells saying no round asked for its blank cells, and the contrast table's blank marked "not measured".
2. **X80 and X81 are drawn from the address alone.** The run reached both through `?filter=zzz` on tables of 7 and 8 rows. Those tables show no filter box, because the box needs more than 10 rows (`ui/src/pages/explorer/ExplorerTable.jsx:257`, guide item 15). So no shot shows X80 or X81 as a reader meets them after typing. The page suite types into the box to reach both (CG17 for X80, CG20 for X81). The filter row itself stays, as the guide asks (`ExplorerTable.jsx:256`). No change.
3. **The run's notes claim totals the 760 px shots do not show.** The main checkout's `tmp/explorer-4/browser/r3-notes.md` says dog's Relationships reads "8 relationships", "the same in both schemes and widths". Shots r3 16 and 31 stop at the sixth row, and r3 17 and 32 cut grok bot's total at the bottom edge. The record in the repo claims no width for a total. **Asked change:** correct that sentence of the notes. The notes sit outside the repo, so this needs no commit.
4. **The full-width shots are small.** At about 0.28 scale, the Dark shots 18 to 21 show only counts and buttons legibly. The cropped shots of states read well. For a later run, crop at full scale. No change.
5. **What a reader sees at 760 px.** The Properties table's last heading, "Takes its values from", is cut at the card's edge, with a thin scrollbar as the only cue (r3 14, 17, 29, 32). This is B4's design: a wide table scrolls inside its card. Light's skeleton bars are faint (r3 11 to 13). They carry no text, the caption above them names the read in a live region, and they come from story 3's `Reading.jsx`. No change.
6. **The first run's shot 06 shows grok bot.** The record cites it for Dark's Properties failure and names no concept there, so the record holds. No change.

### Completion detection

The story's book, `engineering-team/audits/tapestry-explorer-first-version/book.md`, computes completion over 28 stories in five epics. This epic's queue stories 5 and 6 are still to come, so the book is not complete.

### Harness friction

1. None new.

### Verdict (round 3)

**PASS.** Every cell rounds 1 and 2 asked for is drawn, and each shot matches the record. No source changed since round 2, which found the code right, and the gate passes with PR18. Non-blocking 1 and 3 each ask for one sentence: one in the test plan, one in the run's notes.

### Round 3's asked changes, checked

The owner chose to fix both before the PR.
- **Non-blocking 1,** fixed by `b817251a5`, which changes the test plan alone. The table of cells now says the reviews asked for the four screens at both widths and for each state in each scheme, so no round asked for a blank cell. I listed every blank: each is a state at 760 px, or the odd-cases row the first run drew at one width. Each state has a shot in each scheme, and the four screens fill every column, so the sentence holds. The contrast table's one blank now reads "not measured".
- **Non-blocking 3,** fixed in the main checkout's `tmp/explorer-4/browser/r3-notes.md`. It now says "8 relationships" shows in shots 01 and 20, and that the 760 px shots stop at the sixth row (16, 31) or cut grok bot's total (17, 32).
- harness-lint is clean at `b817251a5`. No source or test changed, so the gate of round 3 stands. The verdict stays **PASS**.

### The merge of staging, checked

Merging `origin/staging` (`f2da17f0e`) gave one conflict, in `test/helpers/graphFake.js`, and the merge commit `68086b873` keeps both sides. The scoped gate on it failed staging's loops sweep, SW24, on `list-properties.js` (ADR 0004 Amendment 1 says why). The owner ruled the fix. I checked it:
- `da13e7be1` adds SW31 to `test/operations/graph/loops-sweep.test.js`, and `_conceptParts.js`'s entry lists `list-sets` and `list-concept-relationships`. SW31's 27 rows are cat's class thread over the six loops: the superset, the seven sets under it, the twelve links among the sets, and the seven elements. A run with `setsWalk` held to one level fails it (`20261211T171139Z-67663-b3f3`).
- `93b6f7cba` renames the local read to `parentsRead`, and changes nothing else in source. It records Amendment 1, a Deviations bullet and the test plan's section "The merge of staging: the loops sweep".
- Only `graphFake.js`, `docs/GRAPH_OPERATIONS_CATALOG.md` and `docs/STACK.md` changed on both sides. The docs merged with no conflict, and `catalog-counts` holds their counts.
- **Scoped gate, run `20261211T171256Z-75226-09ff`** on `93b6f7cb`: `PASS, exit 0, 5413 passed, 0 failed, 163 skipped, 301/301 suites`. Its 95 entries are round 3's, derived again from the PR's 35 files. The `operations` entry runs staging's new suites, the sweep among them. The stubs refused `docker` seven times, as before.
- harness-lint is clean at `93b6f7cba`.

The verdict stays **PASS**.
