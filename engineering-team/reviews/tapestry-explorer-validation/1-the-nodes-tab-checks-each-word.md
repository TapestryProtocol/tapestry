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

# Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff a20fe0334..c5179d12c`, commit by commit:
- `89dc01e86`: ADR 0001 Amendment 2's range, one line (round 1, Non-blocking 8). Docs only.
- `7a8b307ff`: the Tester's NV22 to NV31, the guard `markReadsWrong`, X35 among the suite's words, and the plan's round 1 section. It touches no `src/` and no `ui/`.
- `c5179d12c`: the fixes in `ui/src/pages/explorer/NodesTable.jsx` and `useNodeMarks.js`, and three lines in the story's Deviations. It touches no `test/`.

**Safety.** As round 1: no full `npm test`, no docker, no curl. Every test process went through `tmp/explorer-nodes-validation/safe/safe-run.sh` with `HOME` set to an empty folder, which stayed empty.

**Method.** I read `NodesTable.jsx` (552 lines) and `useNodeMarks.js` (200 lines) in full at HEAD, not just the hunks. Then I wrote nine probes on a scratch copy of the NV suite's own harness: its lines before NV1, round 1's helpers and its runner, put together by a script that only reads the suite. They ran through the wrapper, and `grep -c safebin:` gives 0 on both logs. The script, the probes and their logs are kept in `tmp/explorer-nodes-validation/review-2/` (`build-probe.js`, `probes-r2.js`, `probes-r2b.js`, `probe-r2.log`, `probe-r2b.log`), so the next phase can run them again.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, the same list as round 1 (`tmp/explorer-nodes-validation/safe/gate-list-impl.txt`). `gate:status`, read with `GATE_RECORD_DIR` set to the run's folder: `20261220T135356Z-93867-96de [explorer-validation-review-2] started 2026-12-20T13:53:56.953Z on c5179d12 — PASS, exit 0, 5649 passed, 0 failed, 54 skipped, 368/368 suites · tmp/explorer-nodes-validation/safe/gate-runs/20261220T135356Z-93867-96de.json`. The tree was clean, so there is no `+dirty`.
  - `grep -c safebin:` on the log gives 0.
  - **The story's own suites** (passed/failed/skipped): `tapestry-explorer-validation` 31/0/0, up from 21 by NV22 to NV31. The rest are as round 1 recorded them: `operations/graph/list-words` 11/0/0, `check-nodes` 11/0/0, `list-nodes` 34/0/0, `loops-sweep` 43/0/0, `loops` 27/0/0, `catalog-counts` 15/0/0; `tapestry-explorer-validation-lib` 9/0/0, `-nodes` 30/0/0, `-nodes-lib` 20/0/0, `-marks` 21/0/0, `-wiring` 11/0/0, `-lib` 8/0/0, `-tokens` 9/0/0.
  - **The 54 skips** are the same ten suites as round 1.
  - **Totals.** They agree with the Implementer's last run, `20261220T074104Z-2167-6322` (PASS; 5,649/0/54 over 368 suites, summed from its record), and with round 1's 5,639 plus the ten new tests.
  - **Scope.** Round 1's fixes touch `NodesTable.jsx`, `useNodeMarks.js` and the NV suite. Every registered suite whose source names one of them is in the list. The operations files that match run under the `operations` entry.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`, before this edit and after it.
- [x] **UI build:** I linked `goofy-franklin-ac2976`'s `ui/node_modules`, after `cmp` showed its `ui/package.json` and `ui/package-lock.json` match ours. `npx vite build --outDir <scratchpad>/review2-vite-out` built in 10.08 s, with only the usual chunk-size warning. The bundle holds "Check every word", VN3's "The checks did not finish", `check-nodes` and `list-words`. I then removed the link alone; `git status --short` was empty before this edit.
- [x] **Phase boundaries:** each commit touches only what the list above says.
- [ ] _Lint and typecheck not configured; no Playwright suite for this story._

## Round 1's findings, each re-derived as a fresh claim

| Finding | Re-derived by | Result |
|---|---|---|
| **Blocking 1**, a mark choice whose count is 0 | `NodesTable.jsx:210`; NV22, NV23; probe PF | Once every word is checked, `settle` sends a mark choice whose `markCountsOf` count is 0 to "All". It keeps the sort and the page, as the Elements table's own `settle` does (`ElementsTable.jsx:122-130`). NV22 passes: `?choice=unchecked`, and the same with `sort=marks&dir=desc`. So does NV23: "Fails" held through a second check that turns it to 0. While a check runs, `markCounts` is null, so a held choice is not settled early (NV23's middle step). PF: `?choice=unchecked` on the large graph opens with "All" pressed over X244, and the address loses the choice. **Fixed.** |
| **Non-blocking 1**, "All" with a label pressed. The owner's ruling: Decision 4 | `NodesTable.jsx:311-321`, `:350`; NV24; probes PC, PD | "All" is the total with no labels: the answer on screen when it was read with none, else one `limit=1` count read with none (`everyKey`). The `{n}` of a mark choice's total line is the labels' own total (`nKey`, then `markPage(…, nTotal)`). Results: <br>• under "Fails" with ConceptHeader pressed, "All 29,708" over "8 of 41 nodes · nodes with ConceptHeader" (PC); <br>• under the marks sort with ConceptHeader pressed, "All 29,708" over "1 to 25 of 41 · nodes with ConceptHeader" (PD); <br>• on the large graph, "All" has no count, a label pressed or not (NV24). <br>**Fixed as ruled.** It sends one read twice (R2-N2), and story Deviation 3 still says the opposite (R2-N4). |
| The guard `markReadsWrong`, loosened for Non-blocking 1 | `test/tapestry-explorer-validation.test.js:267-283`, against `a20fe0334`'s | **Holds.** <br>• **Loosened by exactly one read,** a count read with no labels. At most one of each kind is allowed, and with no label pressed a read with no labels counts as the labels' own, so one read in all then. <br>• **Tightened in two ways.** A count read must carry no `words` input at all; before, it refused only `words=false`. It must also carry `pov=everyone`, which was not checked before. <br>• **Its call sites.** Its two calls from round 1 (NV12 at `:1682`, NV19 at `:1924`) are unchanged, and NV24 adds a third. <br>• **No earlier test changed.** The commit's hunks are the header, X35 in `W()`, the guard and the new tests. |
| **Non-blocking 2**, VN3 with nothing in | `NodesTable.jsx:471-473`; NV25 | X37 shows when no total came or no listed word has a mark; otherwise VN3. I suggested this at round 1, so I checked it as a claim. With list-words failing first, VN3 read "0 of 0", which was wrong. With every request failing, "3,036 of 3,036 words have no mark" was true. X37 there matches the Elements table, whose `stripLine` gives X37 when every mark is missing (`explorerConcept.js:299-301`). **Fixed.** |
| **Non-blocking 3**, a word with no check. The owner's ruling: Decision 6 | `NodesTable.jsx:418`; NV26; probe PE | An answered entry with `word: true` and `checks: []` draws an empty cell. PE gives Rover no check: <br>• he counts under no mark, so "Passes 2,425"; <br>• he is listed under no mark choice; <br>• under the marks sort he comes after every marked word (D56). <br>An entry with `word: false`, or a key the answer held no entry for, still reads "No mark", as Decision 4 says. **Fixed as ruled.** |
| **Non-blocking 4**, "No mark" for a mark on its way | `useNodeMarks.js:83-98`, `:110`; `NodesTable.jsx:420`; NV27; probe PA | A cell reads "No mark" only for a key whose last request failed (`missed`). A key leaves `missed` when it is asked again, and `checkAll` empties it. NV27 holds. **Not fully fixed.** The rule assumes that every key outside `missed` has a request on its way or coming, and one path breaks that (R2-B1). |
| **Non-blocking 5**, focus on the button | `NodesTable.jsx:453`; NV28 | While checking, the button carries `aria-disabled` and not `disabled`, and its `onClick` is undefined. So a press sends nothing, and focus stays. ChangeFailure's "Try again" (`ChangeFailure.jsx:109`) is the precedent the Deviation names. **Fixed.** The button no longer dims (Noted; Manual checks). |
| **Non-blocking 6**, requests from before a new check | `useNodeMarks.js:95`, `:109`, `:111`; NV29, NV30 | A request carries the run it was sent in. A failure from an earlier run frees its place and calls `send()`; it adds no key to `missed` and sets no failure. A failed page request calls `send()`. Both hold. But a failed *full* request of the current run still calls no `send()`. Round 1 did not name that case, and R2-B1 turns on it. |
| **Non-blocking 7**, the count read's failure | `NodesTable.jsx:98-118`, `:322-325`, `:479`, `:495`; NV31; probe PG | `useCount` holds a failure for its key until "Try again". X35 with "Try again" shows for either count read, on the large graph's branch too. PG, over X245 with the no-labels read failing once: X35 shows. "Try again" reads it again, the strip goes, and "All" stands with no count. **Fixed**, with a caveat on the words, which were mine at round 1 (R2-N3). |
| **Non-blocking 8**, Amendment 2's range | `tmp/explorer-nodes-validation/measure/measure-3036.out` and `measure-20000.out`, case `others` | At 3,036 words the later calls run 167.9 to 237.9 ms: run 1's `laterMs`, and both calls of runs 2 and 3, since Neo4j restarts per case. At 20,000 the same reading gives 238.6 to 305.2. "168–238 ms" and "239–305 ms" both hold. **Fixed.** |

## Findings

### Blocking

1. **R2-B1. `ui/src/pages/explorer/useNodeMarks.js:111` with `NodesTable.jsx:420`: after the check of every word fails, the page in view can read "Checking…" with nothing on its way, and its marks are never asked for until something is pressed.**
   - **The path.**
     - While "Check every word" runs, three requests are on their way.
     - The reader turns the page. The new page's request waits for a place: `send()` stops at `AT_ONCE` (`:69`).
     - The three then fail. They do this together when the server stops answering.
     - A failed full request ends the job (the else branch at `:111`) but calls no `send()`. A successful request does (`:119`), and so do a failed page request and an earlier run's failure. So the waiting request never goes.
   - **What shows.**
     - Probe PA: page 2's 25 words read "Checking…" under X36 and X37. No request went out after the three failed, and none was on its way 150 ms later.
     - Only a page change or "Try again" sends them. "Try again"'s first request carries page 2's keys first.
     - PA2, the control: with one place free, page 2 is asked for at once.
   - **Why it blocks.**
     - **Criterion 2:** "when it shows, then the marks of its words are worked out on that visit, with nothing to press". On this path they are not.
     - **The loading state never ends (B34).** At round 1 these cells read "No mark", since `cellChecking` was false once the check failed. NB4's fix turned that early "No mark" into an endless "Checking…". NB4's own claim, "Checking…" while a mark is on its way, fails here.
     - **Unlike NB4, it does not correct itself.** Round 1's NB4 was a "No mark" that corrected itself when the request landed.
     - **Round 1 missed half of the root.** A failed full request not freeing its place for the waiting page request was already there at round 1. Round 1's NB6 named only the page side; I missed the full side.
   - **Asked change.**
     - **The Tester adds NV32.** Three full requests are on their way, page 2 is shown and waits, and the three fail. Then page 2's word keys go out in one request with nothing pressed. Its cells read "Checking…" until that request lands, then show their marks, or "No mark" if it fails. NV17's and NV25's "no request starts after a failure" must still hold for the full job.
     - **The Implementer** lets a failed full request free its place for the page in view's request, which is a job of its own. `send()` starts no full batch while `s.failing` is set, so calling it there starts nothing for the full job.

### Non-blocking

The owner fixes findings before the pull request, so each one below is asked too.

1. **R2-N1. `useNodeMarks.js:77-78` with `NodesTable.jsx:474-476`: the page strip can stand over marks that are all in, and its "Try again" then sends nothing.**
   - **Why.** `pageFailed` clears only when a page request goes out.
   - **Two paths, both probed:**
     - **PB.** Page 122's request fails, then the reader goes to page 123, which holds no word. X36, X37 and "Try again" stay, and "Try again" sends no request.
     - **PB2.** The full check fails, then a page request fails, then the full strip's "Try again" runs to the end. The choices read "All 29,708", "Passes 2,426", "Fails 610" and "Could not be checked 0". The page strip still says "Only the marks are missing", and its "Try again" sends nothing.
   - **Its age.** It predates round 1: `send()` and the strip's rule are unchanged. Round 1 missed it.
   - **Asked change.** The strip stands only while a word on screen has no mark because its request failed (for instance, while a shown key is in `missed`), with a test for each path.
2. **R2-N2. `NodesTable.jsx:312-315`, `:321`: the no-labels count is read a second time when the last label is lifted under a mark choice.**
   - **The path.** Open at `?label=ConceptHeader`, check every word, press "Fails", then lift ConceptHeader. `nKey` and `everyKey` become the same read, so `everyRead` drops the answer it holds and `nRead` reads it again. PC counts one such read before the lift and two after.
   - **What shows meanwhile.** "All" has no count, and the total line reads "1 to 25 of 610 that match, of 3,036", then "of 29,708".
   - **Why it's a finding.** Any label change needs a new `{n}` read (point 6). This count, though, is already held.
   - **Asked change.** Use the held answer when the two keys are the same.
3. **R2-N3. `NodesTable.jsx:479`, `:495`: X35's words for a failed count read.**
   - **The claim.** I asked for X35 at round 1, so I checked it as a claim.
   - **What fits.** Its row in the words file, "strip over a table that keeps its rows after a failed read", fits.
   - **What doesn't.** Its sentence "The rows below are the last ones it read" does not. Over X244 or X245 (PG) no rows stand below it. Over a mark choice the rows below are current.
   - **No string covers it.** The words file has none for a failed count. X40's "Not counted" is for a count cell.
   - **Asked.** The owner decides. Either keep X35 as the nearest string and send this case to the product team at the book's close, with the three VN strings, or have new words approved.
4. **R2-N4. Lines 109 and 112 of the story's Deviations now describe behavior the round 1 fixes reversed.**
   - **Deviation 3** says "All" with labels pressed counts the labels' total. It now counts every node (NB1, Decision 4).
   - **Deviation 6** says a cell reads "No mark" once the page request or the full check has failed. It now reads so only for a key whose request failed (NB4).
   - **Why it matters.** The book's close draws on the Deviations.
   - **Asked change.** Mark each as reversed at review round 1, naming the finding.

### Noted, no change asked

- **"Check every word" while a check runs.** With `aria-disabled`, the design system's Button keeps its full color, its hover tint and its pointer cursor. `ds/Button.jsx:80-91` dims it and changes the cursor only when `disabled` is set. X104's "Checked {m} of {n}" beside it is the visible cue. The design guide draws an `aria-disabled` text control in `--text-muted` (its lines 3220, 3330 and 3400), but says nothing of the Button. ChangeFailure's "Try again" is the precedent. Left to the Light and Dark check below.
- **An earlier run's request that succeeds after the press** lands its answer in the new run's Map, and its keys are not asked for again. That answer was worked out as the button was pressed, so I accept it.
- **Round 1's four notes stand:** the two implementations of the order, the header test's corner, the progress line with no live region, and the growth at 20,000 words.

### Harness friction

1. None.

## Manual checks still open

- **Light and Dark of the new parts, by eye**, wide and narrow, from a build served by a fake that reaches no instance. It should cover:
  - the button, including that it no longer dims while a check runs (see Noted);
  - the progress line, the four choices and the column;
  - the strips, with X35 over X244 or X245 among them;
  - the held and failed states.

  No such check has been made, at Implementation, round 1 or here.
- **The check figures on david.tapestry.ninja**, after the nightly roll, signed in, with the owner's yes.
- **"Check every word" timed on staging** after the merge, with the owner's yes (ADR Decision 8).

## Verdict

**CHANGES_REQUESTED**

Round 1's fixes hold when re-derived, with one exception:
- Blocking 1 is fixed.
- Non-blocking 1 and 3 follow the owner's rulings exactly.
- Non-blocking 2, 5, 7 and 8 are fixed.
- Non-blocking 6's two named cases are fixed.
- The guard was loosened by one no-labels count read and nothing more.
- The gate passes, 5,649 passed and 0 failed, on a clean `c5179d12`; harness-lint is clean; the UI builds.

The exception is Non-blocking 4. Its per-key rule leaves the page in view reading "Checking…" with no request on its way, on a path that is reachable: turn the page during the check, then lose the server while three requests are out. Criterion 2's "with nothing to press" fails there, and the state never ends, where round 1 showed "No mark". So R2-B1 blocks. It needs NV32 from the Tester, then a small change in `useNodeMarks.js` from the Implementer. R2-N1 to R2-N4 can ride the same round. R2-N3 needs the owner's call on the words first.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done`. *Not applicable: CHANGES_REQUESTED. The story stays `Approved`, and its Review link already points here.*
- [ ] Completion detection. *Not applicable this round.*

# Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 23c1f1edf..2b850f995`, commit by commit:
- `cf1107f06`: the Tester's NV32 to NV35, an optional `p.onCommit` in the harness's `open()`, and the plan's "Added at review round 2" and "Changed at Review round 2". It touches no `src/` and no `ui/`.
- `2b850f995`: the fixes in `ui/src/pages/explorer/useNodeMarks.js` and `NodesTable.jsx`, and the story's Deviations: two lines marked reversed, one line added. It touches no `test/`.

**Safety.** As in rounds 1 and 2: no full `npm test`, no docker, no curl. Every test process went through `tmp/explorer-nodes-validation/safe/safe-run.sh` with `HOME` set to an empty scratchpad folder, which stayed empty. `grep -c safebin:` gives 0 on the gate log and on all four probe logs.

**Method.**
- **Read in full at HEAD:** `useNodeMarks.js` (207 lines) and `NodesTable.jsx` (554 lines). Also read: ExplorerTable's `onShown` effect and `ChoiceButton`, `nextBatch` in explorerConcept.js, `markPage` in explorerNodeMarks.js, and list-nodes' `total`.
- **Probes.** I reran round 2's nine probes against HEAD with round 2's own builder, then wrote ten more on the same harness (Q1 to Q7, R1 to R3).
- **Where they are kept:** `tmp/explorer-nodes-validation/review-3/`. The probes are `probes-r3.js` and `probes-r3b.js`; the logs are `probe-r2-at-head.log`, `probe-r2b-at-head.log`, `probe-r3.log` and `probe-r3b.log`.
- **To run one:** `node tmp/explorer-nodes-validation/review-2/build-probe.js "$PWD" <probes> <out>`, then run `<out>` through the wrapper.
- **A trap for the next probe.** The harness's `visibleAll` skips `aria-hidden` nodes, and the still bar is an `aria-hidden` span. Look for it with jsxRender's `all()` instead.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, the same list as rounds 1 and 2 (`tmp/explorer-nodes-validation/safe/gate-list-impl.txt`). `gate:status`, read with `GATE_RECORD_DIR` set to the run's folder: `20261220T144401Z-79462-75ed [explorer-validation-review-3] started 2026-12-20T14:44:01.903Z on 2b850f99 — PASS, exit 0, 5653 passed, 0 failed, 54 skipped, 368/368 suites · tmp/explorer-nodes-validation/safe/gate-runs/20261220T144401Z-79462-75ed.json`. The tree was clean, so there is no `+dirty`.
  - `grep -c safebin:` on the log gives 0.
  - **The story's own suites** (passed/failed/skipped): `tapestry-explorer-validation` 35/0/0, up from 31 by NV32 to NV35. The rest are as round 2 recorded them: `operations/graph/list-words` 11/0/0, `check-nodes` 11/0/0, `list-nodes` 34/0/0, `loops-sweep` 43/0/0, `loops` 27/0/0, `catalog-counts` 15/0/0; `tapestry-explorer-validation-lib` 9/0/0, `-nodes` 30/0/0, `-nodes-lib` 20/0/0, `-marks` 21/0/0, `-wiring` 11/0/0, `-lib` 8/0/0, `-tokens` 9/0/0.
  - **The 54 skips** are in the same ten suites, with the same counts, as round 2's log (diffed).
  - **Totals.** They agree with the Implementer's run `20261220T143446Z-75733-8a67` (PASS; 5,653 passed, 0 failed, 368 suites), and with round 2's 5,649 plus the four new tests.
  - **Scope.** Round 2's fixes touch `NodesTable.jsx`, `useNodeMarks.js` and the NV suite. Every registered suite whose source names one of them is in the list.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`, before this edit and after it.
- [x] **UI build:** I linked `goofy-franklin-ac2976`'s `ui/node_modules`, after `cmp` showed its `ui/package.json` and `ui/package-lock.json` match ours. `npx vite build --outDir <scratchpad>/review3-vite-out` built in 12.63 s, with only the usual chunk-size warning. The main bundle holds "Check every word", VN3's "The checks did not finish", `graph/check-nodes` and `graph/list-words`. I then removed the link alone; `git status --short` was empty before this edit.
- [x] **Phase boundaries:** each commit touches only what the list above says.
- [ ] _Lint and typecheck not configured; no Playwright suite for this story._

## Round 2's findings, each re-derived as a fresh claim

| Finding | Re-derived by | Result |
|---|---|---|
| **R2-B1**, the page in view after a failed full check | `useNodeMarks.js:73`, `:75-79`, `:111-117`; NV32; probes PA, Q1, Q1b | A failed full request of the current run now calls `send()` (`:116`). `send()` builds a full batch only when `!s.failing` (`:73`), so after the failure it can start only a page batch, and only while `pageWant` is set. The first `send()` clears `pageWant` (`:76`) before its request goes, so the other two failures send nothing: no double page batch. <br>• **PA at HEAD:** after the three fail, one request goes, page 2's 25 keys alone (4 requests in all, 1 on its way), and its cells read "Checking…" truthfully. At round 2: 3 requests, 0 on their way. <br>• **NV32** pins both outcomes, lands and fails, with no request of the full job after either. <br>• **Q1:** page 2's keys ride a full batch, in a place a success freed, and that batch fails. Page 2 is asked again at once, in a page request of its own keys alone. Its cells read "Checking…", then "No mark" when it fails too. Only one strip shows, the full one (`NodesTable.jsx:472-477`), and the other two landing start nothing. Q1b is the control; see Noted. <br>**Fixed.** |
| **R2-N1**, a page strip over marks that are in | `useNodeMarks.js:81`, `:196`, `:205-206`; `NodesTable.jsx:476`; NV33, NV34; probes PB, PB2, Q2 | The strip now needs the raw flag and a word key on screen in `missed`. <br>• **PB:** no strip on page 123. **PB2:** no strip once the full "Try again" has run to the end. At round 2 the strip stood in both, with a "Try again" that sent nothing. <br>• **Does it still show when it should?** Yes. A page batch clears the flag (`:81`) only as it sends. That batch carries every shown key with no entry and none on its way, at most 25, one page. So any shown key in `missed` leaves `missed` as the flag clears. <br>• **Q2:** page 1's request is out; page 2's goes, clearing the flag; the reader goes back to page 1; page 1's request fails. The strip stands. Page 2's request landing leaves it standing. "Try again" asks for page 1's keys alone, and then the strip goes. <br>• **The stale flag after a retried full check.** `retry()` asks for the shown keys first (`nextBatch` takes `shown` before the queue), so they leave `missed`. If that request fails, the job is failed and the full strip stands instead (`:472`). NV34 and PB2 show this. <br>• **No render loop from `setShownKeys`.** ExplorerTable calls `onShown` only when the joined row keys change (`ExplorerTable.jsx:305-311`), and `onShown` and `send` are stable. <br>**Fixed.** |
| **R2-N2**, the no-labels count read again | `NodesTable.jsx:89-93`, `:313-323`; NV35; probes PC, Q3, Q5, Q6, Q7, PG | A count key carries only its labels: `countRequest` sends name order A to Z, no filter, offset 0 and `limit=1`. So `everyKey` doesn't change with the sort, the filter, the page or the choice. `everyRead` now always holds it. When the two keys are the same (`oneRead`), `nRead` reads nothing and `{n}` takes `everyRead`'s answer. Under a mark choice with no label pressed, `nKey` and `everyKey` are set under the same conditions, so `oneRead` covers every such case. <br>• **PC at HEAD:** no read after the lift (round 2: one). "All 29,708" stands while it would have been held, and the line goes straight to "of 29,708". <br>• **Q3**, seven presses and lifts under "Fails": a read goes only for a new set of labels (`count[ListItem+ConceptHeader]`, `count[ListItem]`), and none for a lift or a second press. "All 29,708" is in all 14 trees. The lines are right: ConceptHeader 41, ListItem 3,036, both 3,037. <br>• **Q5, the stitched sort:** only tail reads, and "All" never loses its count. <br>• **Q6:** the no-labels read fails under "Fails" with ConceptHeader pressed, and X35 shows. X35 stays after the lift, since `everyRead` holds the failure. "Try again" reads once, and the line reads "of 29,708". <br>• **Q7:** a failed read with labels shows X35, and "Try again" reads again, to "of 3,037". <br>• **PG at HEAD:** X35 shows over X245, and "Try again" reads again. <br>• **`totalOn` compares labels alone, which is right:** list-nodes' `total` counts the nodes that carry the asked labels, before the filter (`list-nodes.js:202`, `:225`). <br>**Fixed.** An older gap on another path is R3-N1. |
| **R2-N3**, X35's words for a failed count read. The owner's ruling | story line 121 | It says X35 stays for now, its sentence doesn't fit over X244 or X245, and the words file has no string for this case. The wording goes to the product team at the book's close, with the three VN strings. **Recorded as ruled.** |
| **R2-N4**, Deviations 3 and 6 | story lines 109, 112 | Each is marked "Reversed at review round 1" and names its finding. <br>• **Line 109** says "All" counts every node, from a count read with no labels, and the total line counts within the labels. Re-derived by PC, PD and Q3: "All 29,708" over "8 of 41 nodes · nodes with ConceptHeader". It names only the count read. Decision 4, which it cites, also lets an answer on screen read with no labels serve (Q4: no read then). <br>• **Line 112** says a cell reads "No mark" only when its own word's last request failed, else "Checking…" while a request for it is on its way or waits. Re-derived by PA ("Checking…" while it waits and while it is on its way), Q1 ("No mark" once it failed), NV27 and NV32. <br>**Fixed.** |

**The new tests can't pass for the wrong reason.**
- **NV32** asserts four things in order:
  - none of the three batches holds a page 2 key;
  - page 2's cells read "Checking…" while its request waits;
  - exactly one request goes after the failures, holding page 2's keys alone. `requestWrong` checks the query's names, `pov` and the keys in row order;
  - 4 requests in all afterwards, so a full-job batch or a second page batch would fail it.

  Its two cases split "it lands" from "it fails".
- **NV33** first asserts that page 122's request failed and its strip stood, and that page 123 holds no word. Only then does it check that no strip stands.
- **NV34** first asserts that page 2's own request failed and its words read "No mark" under a strip. Then it checks that every mark came in, the choices and page 2's cells, before it checks that no strip stands.
- **NV35** holds every no-labels count read after the lift, so a read sent again would show in two places: in its `again` count, and as a tree with "All" bare, which `p.onCommit` sees. It runs `markReadsWrong` unchanged.
- **Each failed at `c5179d12c` at its own finding,** as the plan's table shows. My reruns of PA, PB, PB2 and PC at HEAD, beside round 2's logs, agree.

**No test or guard was loosened.**
- **What the commit's hunks touch:** the header comment, `open()`'s `p.onCommit`, and the four new tests at the end. `p.onCommit` is null unless a test sets it, and it is called after `attachRefs`.
- **`markReadsWrong`:** its text hashes the same at `23c1f1edf` and at HEAD.
- **Earlier tests:** none changed.

## Findings

### Blocking

None.

### Non-blocking

1. **R3-N1. `ui/src/pages/explorer/NodesTable.jsx:318-323` with `:431`: while its count read runs, "All" shows no count and no bar, which is the look the guide gives a count that could not be read.**
   - **The rule.** The Choice button piece, binding at review by the story's Guides line, says: "While the Explorer reads a count, a skeleton bar of 24 by 12 px stands in the count's place. A count that the Explorer could not read is absent." (design guide, line 805).
   - **What the code already offers.** ExplorerTable's choices take `'pending'` for this (`ExplorerTable.jsx:52`, `:113`). The Nodes table's own label buttons use it (`NodesTable.jsx:368`), and so does the Concepts table (`ConceptsTable.jsx:256`).
   - **Why it happens.** `countOr` returns null for a count still reading (`read.total` undefined), the same value a large graph's "All" gets.
   - **Two paths, both probed.** R3, the control, finds a label button's bar while the label counts read.
     - **R1.** After the check, under "All" in name order, the reader presses ConceptHeader. Once its answer replaces the no-labels one, the ADR's "one more read" (line 142) goes out. Until it lands, "All" reads "All", with no bar. In the harness that is one tree of three (Q4); in a browser it lasts as long as the read. A later press of the same label reads nothing, since `everyRead` keeps the answer.
     - **R2.** Opened at `?label=ConceptHeader`, the four choices first appear with "All" bare while the no-labels count reads.
   - **Its age.** It dates from round 1's fix for Non-blocking 1. Round 2's code works out "All" the same way on both paths. Round 2 saw a bare "All" only as a symptom of R2-N2's second read.
   - **Asked, the owner's call.** Either pass `'pending'` for "All" while its count read runs, with a test first, or send it to the book's close with R2-N3's words. The read itself is the ADR's, and stays.

### Noted, no change asked

- **Q1 against Q1b: whether the page in view gets a second request after a failed full batch depends on whether the reader turned the page during the check.**
  - **Page turned during the check (Q1).** `onShown` sets `pageWant`. It stays set while full batches carry the shown keys, because the page path runs only when the full batch is empty (`useNodeMarks.js:75`). So after the failure, `send()` spends it on those keys.
  - **Page shown since before the check (Q1b).** `pageWant` is false, since `checkAll` clears it (`:165`). Its keys read "No mark" at once.
  - **Both end truthfully,** with at most one request and one strip.
  - **Against round 2's code.** The same request went out then too, on the next landing that succeeded; the fix only makes it go at once. It matches the plan's edge case: "for the page in view's request alone".
- **A word listed after the check, from the code and not probed.**
  - Once every word is checked, `s.full` stays true. So a word on screen that list-words didn't list, one made after the listing, is asked for in a full batch (`:73`).
  - If that request fails, the whole check turns failed (`:115`): its choices go, and the view settles to "All".
  - It predates round 1, and needs a word made during the visit and a failed request. For the book's close.
- **Round 2's notes stand:**
  - the button no longer dims while a check runs (see Manual checks);
  - an earlier run's answer that lands after the press is kept;
  - round 1's four notes.

### Harness friction

1. None.

## Manual checks still open

- **Light and Dark of the new parts, by eye**, wide and narrow, from a build served by a fake that reaches no instance. It should cover:
  - the button, including that it no longer dims while a check runs;
  - the progress line, the four choices, "All" while its count reads (R3-N1), and the column;
  - the strips, with X35 over X244 or X245 among them;
  - the held and failed states.

  No such check has been made at Implementation or at any review round.
- **The check figures on david.tapestry.ninja**, after the nightly roll, signed in, with the owner's yes.
- **"Check every word" timed on staging** after the merge, with the owner's yes (ADR Decision 8).

## Verdict

**PASS**

Round 2's findings hold when re-derived against HEAD:
- **R2-B1, the blocker, is fixed.** A failed full request frees its place for the page in view's request alone, and no batch of the full job follows it. Probe PA, which left page 2 at "Checking…" with nothing on its way, now sees page 2's keys go out with nothing pressed. NV32 pins both outcomes.
- **R2-N1 and R2-N2 are fixed,** each held by its tests (NV33, NV34; NV35) and by the probes above, with nothing nearby broken.
- **R2-N3 is recorded as ruled. R2-N4 is fixed.**
- **No test or guard was loosened.**
- **The gates are clean.** The gate passes on a clean `2b850f99`: 5,653 passed, 0 failed. harness-lint is clean, and the UI builds.

R3-N1 is a small loading-state gap, older than round 2, and it does not block. The owner decides whether it is fixed before the pull request or goes to the book's close. The manual checks above stay open, as before.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed. The result is in the chat, not in this file.

# Round 4 (R3-N1 only)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 0fe1c81d3..a79a8ea39`, commit by commit:
- `61e3417ed`: the Tester's NV36, its two helpers (`allSeen`, `noLabelsCount`), two constants (`ROUND3`, `GUIDE_805`) and two header notes in `test/tapestry-explorer-validation.test.js`, plus NV36 in the plan's coverage map (AC4), its NV list and "Changed at Review round 3". It adds 68 lines to the suite and removes none. It touches no `src/` and no `ui/`.
- `a79a8ea39`: the fix in `ui/src/pages/explorer/NodesTable.jsx`, 4 lines added and 1 changed: `allReading` with its comment (`:324-326`), and "All"'s count (`:434`). It touches no `test/`.

**Scope.** This round checks only R3-N1's fix, as the owner asked. Rounds 1 to 3's findings are not re-derived here.

**Safety.** As in rounds 1 to 3: no full `npm test`, no docker, no curl. Every test process went through `tmp/explorer-nodes-validation/safe/safe-run.sh` with `HOME` set to an empty scratchpad folder, which stayed empty. `grep -c safebin:` gives 0 on the gate log, on both probe logs and on every mutation log.

**Method.**
- **Read in context at HEAD:** `useCount` (`NodesTable.jsx:98-118`), the count keys and `allReading` (`:309-330`), the choices (`:431-436`), `ChoiceButton` (`ExplorerTable.jsx:93-117`), and the gate's `onReadStatus` (`src/lib/explorerGate.js:97-102`).
- **NV36 at the base.** I built a scratch tree from `git archive 61e3417ed`, which holds the test but not the fix. Its `NodesTable.jsx` is byte-identical to `0fe1c81d3`'s. I linked the worktree's root `node_modules` and ran the NV suite on it through the wrapper.
- **Nine probes, S1 to S7,** on round 2's builder (`tmp/explorer-nodes-validation/review-2/build-probe.js`). Each ran at HEAD and on the base tree.
- **Seven mutations** of `allReading` and "All"'s choice, in a scratch tree from `git archive a79a8ea39`. Each ran on a copy of the NV suite filtered by test name. The worktree was never edited.
- **Where they are kept:** `tmp/explorer-nodes-validation/review-4/`. The probes are `probes-r4.js`, with logs `probe-r4.log` (HEAD) and `probe-r4-at-base.log`. The NV suite at the base is `nv-at-base.log`. The mutations are `mutations/r4-mutate.sh` and its logs.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, the same list as rounds 1 to 3 (`tmp/explorer-nodes-validation/safe/gate-list-impl.txt`). `gate:status`, read with `GATE_RECORD_DIR` set to the run's folder: `20261220T174340Z-65355-65fd [explorer-validation-review-4] started 2026-12-20T17:43:40.857Z on a79a8ea3 — PASS, exit 0, 5654 passed, 0 failed, 54 skipped, 368/368 suites · tmp/explorer-nodes-validation/safe/gate-runs/20261220T174340Z-65355-65fd.json`. The tree was clean, so there is no `+dirty`.
  - `grep -c safebin:` on the log gives 0.
  - **The story's own suites** (passed/failed/skipped): `tapestry-explorer-validation` 36/0/0, up from 35 by NV36. The rest are as round 3 recorded them: `operations/graph/list-words` 11/0/0, `check-nodes` 11/0/0, `list-nodes` 34/0/0, `loops-sweep` 43/0/0, `loops` 27/0/0, `catalog-counts` 15/0/0; `tapestry-explorer-validation-lib` 9/0/0, `-nodes` 30/0/0, `-nodes-lib` 20/0/0, `-marks` 21/0/0, `-wiring` 11/0/0, `-lib` 8/0/0, `-tokens` 9/0/0.
  - **The 54 skips** are in the same ten suites, with the same counts, as round 3's record.
  - **Totals.** They agree with the Implementer's run `20261220T173733Z-26925-f45c` (PASS; 5,654 passed, 0 failed, 54 skipped, 368 suites, read from its record), and with round 3's 5,653 plus NV36.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`, before this edit and after it.
- [x] **UI build:** I linked `goofy-franklin-ac2976`'s `ui/node_modules`, after `cmp` showed its `ui/package.json` and `ui/package-lock.json` match ours. `npx vite build --outDir <scratchpad>/review4-vite-out` built in 11.34 s, with only the usual chunk-size warning. The bundle holds "Check every word", `graph/check-nodes`, `graph/list-words` and `explorer-bar-choice`. I then removed the link alone; `git status --short` was empty before this edit.
- [x] **Phase boundaries:** each commit touches only what the list above says.
- [ ] _Lint and typecheck not configured; no Playwright suite for this story._

## R3-N1, re-derived as a fresh claim

**The claim.** While the count read behind "All" runs, "All" shows the still bar the design guide gives a count being read. A failed read and a graph too large to list show none. Nothing else changes.

**The rule.** The Choice button, design guide line 805: "While the Explorer reads a count, a skeleton bar of 24 by 12 px stands in the count's place. A count that the Explorer could not read is absent."

**The code.** `allReading` (`NodesTable.jsx:326`) holds exactly when three things are true:
- "All" needs a count read: every word is checked, and no answer on screen was read with no labels (`everyKey`, `:314`);
- that read has not answered: `useCount` gives `total` undefined until an answer for this key lands (`:117`). A large graph's answer gives `null`, not undefined;
- it has not failed.

Then "All"'s count is `'pending'` (`:434`). `ChoiceButton` draws the bar for `'pending'` (`ExplorerTable.jsx:113`), and `pressable: true` keeps "All" usable whatever its count (`:100`).

**R3-N1's two paths** are NV36's: pressing ConceptHeader under "All" after the check (with the read landing, and with it failing), and a view opened at `?label=ConceptHeader`.
- **At the base:** the suite gives 35 passed, 1 failed. NV36 fails at "(press, lands)", where "All" reads "All" with no bar while the read is held. That is the failure the plan's table records.
- **The second path at the base:** that failure stops NV36 before its second path. Probe S4a's first step repeats the second path's steps on the base tree, and "All" reads "All" with no bar there too.

**The edges, each probed at HEAD and on the base tree:**

| Probe | At HEAD | At the base |
|---|---|---|
| **S1**, a failed count read, then "Try again" | "All" goes `29,708` → bar → bare under X35 → bar while it reads again, with the strip gone → `29,708`. "All" stays usable throughout. | `29,708` → bare → `29,708`: reading and failure looked the same. |
| **S2**, the large graph | **No label:** no count read goes out, and "All" never shows a bar in any tree. <br>**NostrEventTag pressed:** the bar stands while the read with no labels runs. It goes when the read answers `listed: false`, leaving "All" bare. The page can't know before that answer, and ADR Decision 4 prescribes the read. <br>**Lifted:** no bar. | The same, but with no bar while the read runs. |
| **S3**, a 401 and a 403 on that read | In the harness, the status reaches `onReadStatus` and the bar stays, since the read never settles. The label buttons do the same on a refused list-labels read: `useReadOne` returns without settling (`readAll.js:132`), so their counts stay `'pending'` (`NodesTable.jsx:371`). On the real page, the gate moves to X29 or the refusal (`explorerGate.js:97-102`), and ExplorerPage puts a Refusal where the Outlet stood (`ExplorerPage.jsx:171-188`). So the table goes, with its bar. | "All" bare. |
| **S4a**, the stitched sort while the read runs | The bar stays through the switch to `sort=marks`, then "All 29,708". | Bare, then "All 29,708". |
| **S4b**, round 3's Q5: labels under the stitched sort | Tail reads only. "All 29,708" in every tree. | The same. |
| **S5**, round 3's Q3: seven presses and lifts under "Fails" | "All 29,708" in every tree, never a bar. Only the two labelled count reads go out. NV35 passes in the gate, and mutation M6 below shows that its every-tree rule catches a bar over a held count. | The same. |
| **S6**, "All" pressed while its bar stands | Under "Fails", "All" with its bar has `disabled` false, no `aria-disabled`, and an `onClick`. Pressing it writes `?label=ConceptHeader`, so the choice leaves the address. "All" with its bar is pressed. When the read lands, "All 29,708" is pressed. | The same, with "All" bare until the read lands. |
| **S7**, "All" from the answer on screen | No count read goes out. "All 29,708" in every tree, never a bar. | The same. |

**Nothing else changed.** The two probe logs differ only in the bar. Reads, addresses, total lines, strips and pressability are the same line for line.

**Fixed.**

**NV36 can't pass for the wrong reason.**
- **What it asserts, in order:**
  - "All 29,708" before the press;
  - exactly one count read with no labels held;
  - "All" reading exactly "All [bar]" while it is held. A count beside the bar would read "All 29,708 [bar]" and fail;
  - then "All 29,708" with no bar once the read lands. If it fails, "All" alone with no bar, under X35.
- **The second path** asserts the bar as the four choices first appear, then the count.
- **Mutations.** M1 to M4 ran on NV19, NV24, NV35 and NV36; M5 on those and NV22 and NV23; M6 on NV35 and NV36; M7 on the whole suite:

  | Mutation | Caught by |
  |---|---|
  | M1: the bar also after a failed read | NV36 ("press, fails") |
  | M2: the bar stays after the read lands | NV24, NV35, NV36 |
  | M6: the bar over a held count after a lift | NV35 |
  | M3: `total == null`, so a large graph's answer keeps the bar | nothing |
  | M4: the bar whenever "All" has no count and no failure | nothing |
  | M5: "All" unpressable while its bar stands | nothing |
  | M7: `pressable` dropped from "All" | nothing; all 36 pass |

  NV36 catches every wrong version of what R3-N1 asked. M3 to M7 fall outside it (see Noted).
- **No test or guard was changed.** The suite's diff adds 68 lines and removes none, so `markReadsWrong` and every earlier test stand as they were.

## Findings

### Blocking

None.

### Non-blocking

The owner fixes findings before the pull request, so this one is asked too.

1. **R4-N1. The test plan, line 486: NV35's last bullet now sits under NV36.**
   - **What happened.** The round 3 entry was inserted above NV35's last sub-bullet, "`markReadsWrong` runs unchanged on the reads after the lift." So that line now reads as NV36's, and NV35's entry has lost it.
   - **Why it's wrong.** NV36 lifts no label and never calls `markReadsWrong`. NV35 does (`test/tapestry-explorer-validation.test.js:2521`). At `0fe1c81d3` the line closed NV35's entry.
   - **Asked change.** The Tester moves the line back to the end of NV35's entry, above "Added at review round 3". It is docs only.

### Noted, no change asked

- **Nothing pins the large graph's "All" against a bar.**
  - NV19 and NV24 read "All" through `vtext`, which skips the bar's `aria-hidden` span. So mutations M3 and M4, which leave a bar standing on a large graph, pass every NV test.
  - The code is right (S2).
  - If the owner wants it pinned, NV24's large-graph case can look for the bar with jsxRender's `all()`, as NV36's `allSeen` does.
- **Nothing pins "All" as pressable while it has no count.**
  - M5 passes every test it ran on, and M7 passes all 36.
  - This gap dates from round 1's `pressable` for the large graph, not from this fix.
  - The code is right (S6).
- **S2's tree with no choice row.** While the first labelled read from X244 runs, the card shows a skeleton with no choices. That is tapestry-explorer-nodes #1's rule, "a read from that state ... shows as a first read does" (`NodesTable.jsx:338`, `:488`), and the base does the same.
- **Round 3's notes stand.**

### Harness friction

1. None.

## Manual checks still open

- **Light and Dark of the new parts, by eye**, wide and narrow, from a build served by a fake that reaches no instance. It should cover:
  - the button, including that it no longer dims while a check runs;
  - the progress line, the four choices and the column;
  - "All"'s still bar while its count reads (S1, S4a, S6), beside the label buttons' bars;
  - the strips, with X35 over X244 or X245 among them;
  - the held and failed states.

  No such check has been made at Implementation or at any review round.
- **The check figures on david.tapestry.ninja**, after the nightly roll, signed in, with the owner's yes.
- **"Check every word" timed on staging** after the merge, with the owner's yes (ADR Decision 8).

## Verdict

**PASS**

- **R3-N1 is fixed.** While the count read behind "All" runs, "All" shows the guide's still bar, on both of R3-N1's paths and through the stitched sort. A failed read shows none, under X35, and "Try again" brings the bar back while it reads again. A large graph's answer shows none. "All" stays pressable throughout.
- **Nothing else changed.** The probe logs at HEAD and at the base differ only in the bar.
- **NV36 fails at the base at the finding,** and catches every wrong version of the fix that R3-N1 covers. No test or guard was changed.
- **The gates are clean.** The gate passes on a clean `a79a8ea3`: 5,654 passed, 0 failed. harness-lint is clean, and the UI builds.

R4-N1 is a misplaced line in the test plan. The code and tests are right, so it does not block. The owner decides whether it is fixed before the pull request. The manual checks above stay open, as before.

## On PASS (same commit)

- [x] Story `**Status:**` stays `Done`, as set at round 3. The story file is unchanged.
- [x] Completion detection performed. The result is in the chat, not in this file.
