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
