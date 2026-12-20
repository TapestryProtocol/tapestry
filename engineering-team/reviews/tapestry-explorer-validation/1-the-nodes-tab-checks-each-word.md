# Review: Story 1, The Nodes tab checks each word against its validation nodes (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 060262ca2...HEAD` (commit `05940e21f`), branch `feat/explorer-nodes-validation`, plus the one uncommitted line in the ADR recording the owner's ratification of Amendment 2

**Safety.** This machine's `tapestry` container is a live instance, so I ran no full `npm test`, no docker and no curl. Every test process went through the safe wrapper (`tmp/explorer-nodes-validation/safe/safe-run.sh`: `curl` and `docker` stubbed first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint on a closed port, the container variables unset), with `HOME` set to an empty folder.

**Method.** I read every changed source file in full. Then I checked four claims with my own scripts, all in the scratchpad and run through the wrapper:
- the base and HEAD `list-nodes` statements, compared byte for byte;
- three probes on a scratch copy of the NV suite's own harness: an address with a mark choice whose count is 0, the "All" count with a label pressed, and a list-words read that fails on its first page;
- Amendment 2's table, against its logs in `tmp/explorer-nodes-validation/measure/`.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, the list the task named (`tmp/explorer-nodes-validation/safe/gate-list-impl.txt`: every Explorer suite, every registered suite whose source names a changed file, and the `operations` entry, which runs every file under `test/operations/`). `gate:status` (read with `GATE_RECORD_DIR` set to the run's folder) reads: `20261220T064720Z-4679-68c8 [explorer-validation-review] started 2026-12-20T06:47:20.805Z on 05940e21+dirty — PASS, exit 0, 5639 passed, 0 failed, 54 skipped, 368/368 suites · tmp/explorer-nodes-validation/safe/gate-runs/20261220T064720Z-4679-68c8.json`. The `+dirty` is the ADR's ratification line.
  - `grep -c safebin:` on the log gives 0.
  - **The story's own suites** (passed/failed/skipped): `operations/graph/list-words` 11/0/0, `check-nodes` 11/0/0, `list-nodes` 34/0/0, `loops-sweep` 43/0/0, `loops` 27/0/0, `catalog-counts` 15/0/0; `tapestry-explorer-validation` 21/0/0, `-validation-lib` 9/0/0, `-nodes` 30/0/0, `-nodes-lib` 20/0/0, `-marks` 21/0/0 (the Elements table's guard), `-wiring` 11/0/0, `-lib` 8/0/0, `-tokens` 9/0/0.
  - **The 54 skips** are all outside this story: live suites (`nostr-live`, `seed-firmware-live`), `llms-txt`, `operational-direction`, `shared-keys`, `container-apt-refresh`, `schema-save-finds-the-right-header`, `assistant-attention` and `stack-free-npm-test`.
  - **Scope.** Every registered suite that names a changed file is in the list, except `safe-to-merge-check`, which matches only because it reads a different `SKILL.md` (`.claude/skills/cycle-staging/`).
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`.
- [x] **UI build:** I linked `goofy-franklin-ac2976`'s `ui/node_modules`, after checking that its `ui/package-lock.json` and `ui/package.json` match ours byte for byte. `npx vite build --outDir <scratchpad>/review-vite-out` built in 10.8 s with only the usual chunk-size warning. The bundle holds "Check every word" and `check-nodes`. Then I unlinked it; `git status` shows only the ADR line.
- [x] **Deviation 10, byte-identical statements.** I loaded the base `list-nodes.js` (from `060262ca2`) beside HEAD's, against a stubbed `graph.read`. On six views (none, labels `ListItem`, filter `o`, `sort=labels&dir=desc`, `offset=50`, and `pov=owner`), HEAD with `words` absent and with `words=true` sends the base's statements and parameters exactly: 12 of 12 the same. With `words=false`, exactly the total and page statements gain the EXISTS test.
- [x] **Amendment 2's measure.** Its table matches `measure-3036.out` and `measure-20000.out` row by row, except one range (Non-blocking 8). The EXPLAIN lines show check-nodes' first statements starting from `NodeUniqueIndexSeek`, and list-words from the `Superset` label scan. No plan scans `TapestryNode`.
- [ ] _Lint and typecheck not configured; no Playwright suite for this story._

## Spec adherence

- [x] Every acceptance criterion has a passing test, as the plan's coverage map gives them: NV1 to NV21, VL1 to VL9, CN1 to CN11, LW1 to LW11, LN29 to LN34, SW42 and SW43.
- [ ] No criterion is silently dropped. See Blocking 1: once every word is checked, an address naming a mark choice whose count is 0 shows no designed state (criterion 4's address rule, B34, ADR 0002 Decision 5).
- [x] No behavior added that isn't in the story.

## ADR adherence

- [ ] Files changed match the ADR's implementation notes, with the departures below.
  - Deviations 1, 2, 4, 5 and 7 to 11 hold, each for the reason the story gives. I accept them:
    - Deviation 1's choices in the card's head are what Decision 4 drew ("stand beside the button"), and they must show over X244.
    - Deviation 9's `noDocument` is what makes check-nodes' checks equal check-node's.
    - Deviation 10 is verified above.
    - Deviation 11's downward walk reaches the same nodes as `conceptsOf`.
  - **Deviation 3** contradicts Decision 4 ("`all` counts every node: the `total` of a list-nodes read with no labels", ADR line 142) and the plan's "The choices" (line 141). See Non-blocking 1.
  - **Deviation 6** has a side effect the criterion forbids. See Non-blocking 4.
  - **A departure not logged:** a word with no check reads "No mark", where Decision 6 says its cell is empty (Non-blocking 3).
- [x] Layering is respected:
  - the reads are in the graph catalog, their shared parts in `_nodeRows.js`;
  - the pure rules are in `src/lib/explorerNodeMarks.js`, behind the `@tapestry/explorerNodeMarks` alias;
  - the page reads through `readAll.js`;
  - `explorerNodes.js` still requires nothing (NL16).
- [x] No new dependencies, and no new tooling: the alias in `ui/vite.config.js` follows its neighbours.

## Concept-graph integrity

- [x] No handle is written, and no file the diff adds holds a 64-character hex. Headers come from the graph, and relationship types from `installedFirmware.rel()`.
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The reads use the graph's own walks (`_walk.js`, `_word.js`, `_conceptParts.js`), not BIBLE.md.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code, no TODOs.
- [x] **Server reads against the ADR.**
  - check-nodes answers one entry per distinct key, in the order first asked (`check-nodes.js:107`, `:157`).
  - Its checks are check-node's: the same `checkOf`, store entry and `noDocument`, and a json-tag EXISTS equivalent to check-node's LIMIT 1 read.
  - Its checks come in list-validation-nodes' order: B11's order of concepts through `conceptOrder`, which sorts by name itself so input order can't change it, then `nameOrder` (`check-nodes.js:140-144` against `list-validation-nodes.js:97-107`).
  - Its row is list-nodes' row: the same `R.nodeOf`, labels sorted by `labelOrder`, `conceptsFor`, and the descriptions rule split across statements 1 and 3.
  - list-words' set is exactly list-nodes' rows of kind word, from the same row filter, the same KIND, the same thread pattern and the same `R.trust('n')`. LW3, SW42 and CN6 hold this on three seeds.
- [x] **The stitched page near its boundary.**
  - Page 122 at W = 3,036 takes words 3,025 to 3,035, then tail rows 0 to 13 (limit 14); page 123 asks offset 14, limit 25. No row is skipped or repeated.
  - The clamp (`o ≥ W + T`) is list-nodes' own clamp condition on the tail, so a shrinking tail converges.
  - The page shows only when the tail key matches the read sent (`NodesTable.jsx:254`).
- [x] **The total line (B4)** under a mark choice reads X74 or X73 with `{n}` the labels' list-nodes total (NV12). Under the stitched sort it reads `Wt` plus the tail's total.
- [x] **The address (B24):** `SPEC` carries the choice and `marks`. A held view keeps both, and a failure settles them with `replace` (NV16, NV18).
- [x] **The large graph:** the button and strips stand over X244, mark views list held rows, and the stitched page lists words alone when the tail says `listed: false` (NV19).
- [x] **POV, D2:** every read sends `pov=everyone`: check-nodes and list-words (`useNodeMarks.js:83`, `:110`), and list-nodes' rows, tail and limit=1 read through `requestOf`. check-nodes' entries ignore the point of view by design (CN7).
- [x] **D57 and D3:** the marks live in the hook's memory and go with the component. No storage API is touched, and every read is a GET (`readAll.js:34`).
- [ ] **Races.** Mostly sound:
  - at most three requests are on their way across both jobs (`useNodeMarks.js:63`);
  - the keys on screen go first;
  - a stale listing loop stops on `s.run`;
  - unmount stops every late answer.
  - Two narrow gaps remain (Non-blocking 6).
- [x] **Security:** each key must match `KEY_PATTERN`, 1 to 100 of them, before `run`. Cypher text holds only firmware relationship types and fixed fragments. `limit` is a checked integer.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] The assistant's key is never hardcoded.

## Product-guide adherence

- [x] Strings come by id from `src/lib/explorerWords.js`, VN1 to VN3 as the story approved them (VL1, W2's GAPS).
- [x] No new CSS:
  - the new parts use existing `.explorer`-scoped classes (`explorer-filter-row`, `explorer-choices`, `explorer-strip-line`, `explorer-failure-title`) and the design system's secondary `Button`;
  - X36 carries `explorer-failure-title`, as story 7's round 1 asked;
  - the widths are 28/12/20/16/24, the name column the widest.
- [ ] Designed states: Blocking 1 (an empty card under a pressed, unusable choice) and Non-blocking 2 (VN3 reading "0 of 0").

## Findings

### Blocking

1. **`ui/src/pages/explorer/NodesTable.jsx:178-193` (`settle`).**
   - **The problem.** Once every word is checked, a mark choice whose count is 0 stays in the view. `settle` sends a mark choice to "All" only after a failed check (line 180). `ExplorerTable.jsx:368-380` then renders nothing at all for no matched rows and no filter text. The reader sees "Could not be checked 0" pressed and unusable, a filter box, and no rows, no total line and no sentence.
   - **How I confirmed it.** On the NV suite's own harness, `nodesAt('choice=unchecked')` gives choices `["All 29,708","Passes 2,426","Fails 610","Could not be checked 0"]` with the last pressed, 0 rows, a null total line, no strip, and an address still holding `?choice=unchecked`.
   - **Which rule.** ADR 0002 Decision 5 makes "a choice whose count turns out 0 opens All" a rule of every table (`0002-…md:129`, `:158`). ADR 0007 Amendment 3 (`0007-…md:263`) carried it to these same three mark choices. `ElementsTable.jsx:122-126` keeps it, and this ADR's Decision 4 says the Nodes table's choices work "as in the Elements table". Story 7's round 1 blocked on the same gap (its Blocking 1).
   - **How it's reached.**
     - A saved or shared address: `?choice=unchecked` on the owner's instance today, or `?choice=fails` on an instance whose words all pass.
     - A held view whose count turns out 0 after "Check every word" is pressed again.
   - **Asked change.**
     - The Tester adds a test (NV22) with two cases. First: such an address, once every word is checked, opens "All" and writes the address with `replace`. Second: a mark choice held through a second "Check every word" whose count turns out 0 does the same.
     - The Implementer maps the choice to `all` in `settle` when `full === 'in'` and `markCountsOf(entries)[choice] === 0`, keeping the sort.

### Non-blocking

The owner fixes findings before the pull request, so each one below is asked too.

1. **`NodesTable.jsx:280-298`, `:399` (Deviation 3): "All" with a label pressed.**
   - **What it does.** "All" counts the nodes carrying the pressed labels. The probe with ConceptHeader pressed under Fails reads "All 41", "Passes 2,426", "Fails 610", over "8 of 41 nodes".
   - **What the documents say.** Decision 4 and the plan's "The choices" say "All" counts every node with no labels. The PO's call says "'All {n}' counts every node". The Implementer was caught between two documents. With labels pressed, Decision 4's count needs a no-labels read, and the plan's own guard (`markReadsWrong`, `test/tapestry-explorer-validation.test.js:247-253`) allows only one list-nodes read under a mark choice, the one with the view's labels.
   - **Asked change.** The owner chooses:
     - keep it, and record it as an ADR amendment so Decision 4 and the plan say what the page does;
     - or follow Decision 4: the Tester lets a no-labels `limit=1` read through, and "All" shows every node.
2. **`NodesTable.jsx:439-441`: VN3 when list-words fails on its first page.**
   - **What happens.** With `total` still null and nothing arrived, the strip reads "The checks did not finish. 0 of 0 words have no mark." (probe C). That says nothing is missing when nothing was checked.
   - **Asked change.** When no total has come (or no listed word has a mark), the second line reads X37, as `explorerConcept.js:299-301`'s `stripLine` does for the Elements table, with a test.
3. **`MarkCell.jsx:38` with `NodesTable.jsx:386-390`: a word with no check.**
   - **What happens.** `nodeCell` returns null and the cell reads "No mark". Decision 6 (ADR line 178) says that word's cell is empty, as a node that is not a word is. It is a declared case, with no such word on the owner's instance, and the Deviations don't log it.
   - **Asked change.** Leave the cell empty for an answered word entry with no checks, with a case in NV3. Or log it and have the owner ratify it.
4. **`NodesTable.jsx:353` (Deviation 6): "No mark" for a mark still on its way.**
   - **What happens.** `cellChecking` is one flag for the whole table. After a failed full check, a new page's words, whose page request is on its way, read "No mark" until it lands. Criterion 2 says a cell reads "Checking…" until its mark arrives, and "No mark" only for marks that could not be worked out.
   - **Asked change.** The hook keeps the keys of failed batches, and a cell reads "No mark" only for those.
5. **`NodesTable.jsx:423`: focus on "Check every word".**
   - **What happens.** `disabled={checking}` makes the button natively disabled the moment it is pressed, so a keyboard or screen-reader user loses focus at once. ExplorerTable keeps unusable choices reachable with `aria-disabled`, and the plan accepts either.
   - **Asked change.** Use `aria-disabled="true"` and a press that does nothing while checking.
6. **`useNodeMarks.js:84-94`, `:130-151`: requests from before a new check.**
   - **What happens.** Requests already on their way when "Check every word" is pressed (it can be pressed from `failed`) land in the new run. A full request of the old run that fails then marks the new run failed (`s.failing`, `setJob('failed')`). Separately, a failed page request calls no `send()`, so keys it held wait for the next landing or a press of Try again.
   - **Asked change.** Tag each request with `s.run` and ignore a stale run's failure. Call `send()` after a failed page request.
7. **`NodesTable.jsx:283-295`: the limit=1 "All" read has no failure state.**
   - **What happens.** A 500 sets its total to null with no strip and no retry. `markPage`'s `{n}` then falls back to the count of word entries, so under Fails the line would read "of 3,036" in place of "of 29,708".
   - **Asked change.** Give it the tail read's treatment: X35 with Try again.
8. **ADR line 314 (Amendment 2): a wrong range.**
   - **What's wrong.** "168–195 ms" for list-nodes with `words=false`, later, at 3,036 words, leaves out run 1's 237.9 ms (`measure-3036.out`, case `others`, `laterMs`). The same row at 20,000 includes run 1's 298.6 ms. The 2 s bound holds either way.
   - **Asked change.** "168–238 ms".

### Noted, no change asked

- **Two implementations of the order.** `markPage`'s name and label order uses JS `toLowerCase` and code-unit comparison, where list-nodes uses Cypher's `toLower`. They can differ only on rare Unicode. The ADR accepted the second implementation, and CN11 pins them together on the seeds.
- **A header test that differs in one corner.** `_nodeRows.js:56` admits a header whose `tapestryKey` is any non-null value, while `conceptsOf`'s JS keeps only text keys (`_walk.js:197`). A header with a non-text key would make a node a word for list-words and `words=false`, yet "outside" in list-nodes' own row. No such header exists.
- **The progress line.** "Checked {m} of {n}" has no live region, as the Elements table's own progress line (`ElementsTable.jsx:209`).
- **Growth.** At 20,000 words every mark takes 11 to 17 s, from list-words' repeated whole-thread walk. Amendment 2 records it and its levers.

### Harness friction

1. None.

## Manual checks still open

- **Light and Dark of the new parts, by eye** (the plan's "Left to review"). No browser run is recorded at Implementation, and none was made here. Asked for round 2: a build served by a fake that reaches no instance, in Light and Dark, wide and narrow. It should cover the button, the progress line, the four choices, the column, both strips, and the held and failed states.
- **The check figures on david.tapestry.ninja**, after the nightly roll, signed in, with the owner's yes (story, Acceptance criteria; plan, "Left to review").
- **"Check every word" timed on staging** after the merge, with the owner's yes (ADR Decision 8).

## Verdict

**CHANGES_REQUESTED**
