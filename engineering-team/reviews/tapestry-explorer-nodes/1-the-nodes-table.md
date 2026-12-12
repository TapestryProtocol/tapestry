# Review: Story 1, The Nodes table (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff 4c6e609b4...HEAD` (commit `11bd233d7`), branch `A11.14-the-nodes-table`, Loom A11.14

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the safe wrapper: `curl` and `docker` stubbed first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here, as in stories 4 and 5. So an independent reviewer read the diff with none of the Implementer's reasoning, and ran seven suites alone through the wrapper. I checked each of its findings against the code, the ADR, the plan and the words file. What holds is listed below.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T013203Z-54762-264d`.** `gate:status` reads: `20261212T013203Z-54762-264d [a11-14-review] started 2026-12-12T01:32:03.163Z on 11bd233d — FAIL, exit 1, 6200 passed, 9 failed, 194 skipped, 337/337 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - **The list** comes from the diff by story 5's method (`tmp/a11-14-review/derive.js`, gitignored, with this story's names added). It holds CI's operations entries, the suites that scan every test file or ledger row, and every suite the story added or changed. It also holds every registered suite whose source names a changed file or a name the change touched. That gives 116 entries. The `operations` entry runs every file under `test/operations/`, the two new suites among them.
  - **failure-answers-walk** fails its check that `~/.tapestry/lmdb` does not exist. This machine has held that folder since 2026-03-23. Run alone with `HOME` set to a new empty folder, the suite passed 21 of 21 and left the folder empty. Ledger row `2026-12-11-failure-walk-home-lmdb-check` records it. It is not this change's.
  - **safe-to-merge-check** spawns `scripts/check-safe-to-merge.sh`, which reaches the suite's own fixture through `curl` with its errors silenced. The wrapper's stubbed `curl` exits 7, so each of the eight behaviour cases sees no answer. The diff touches neither that script nor any `.claude/skills/` file. The suite came into the list only because my derive token `SKILL.md` also matches `.claude/skills/*/SKILL.md`, which was too broad. CI's `stack-free` check runs it with a real `curl`.
  - **The story's own suites** (passed, failed, skipped): `operations/graph/list-nodes` 21/0/0, `list-labels` 6/0/0, `tapestry-explorer-nodes-lib` 17/0/0, `tapestry-explorer-nodes` 23/0/0, `tapestry-explorer-page` 37/0/0, `tapestry-explorer-wiring` 11/0/0, `tapestry-explorer-lib` 8/0/0, `operations/import/cypher-engine` 13/0/0. Every other `tapestry-explorer-*` suite in the list, `check-brain`, `catalog-counts`, `help-matches-answers`, `external-cli` and the openapi suites passed with 0 failed. `tapestry-explorer-gate` names no changed file, so it is not in the list. It passed 19/0/0 in the Implementer's scoped gate on the same tree.
  - **The stubs** refused `docker` eight times, each from a live case that then skips. No suite printed the `curl` stub's refusal. safe-to-merge-check's script silences `curl`'s errors, so its calls show only as its failed cases.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)` on `11bd233d7`.
- [x] **Decision 8's measure** (Implementation, the ADR's Measured section): every call on a graph of the owner's size answered within 2 s cold on Neo4j 2026.01.4, the slowest in 1.55 s. The logs in `tmp/a11-14-measure/` are runs of this commit's statement and match the table.
- [x] **Browser run** (Implementation, the story's Evidence, `tmp/a11-14-measure/browser/notes.md`): a production build behind a server that answered through the operations' own `run` against that throwaway graph, and reached no instance. It covered Light and Dark, 1440 px and 760 px, the label buttons and their bars, the tabs, "Go to page" at 1,173 pages, and X77, X35, X43 and L17.
- [ ] **The check figures on the owner's instance.** Not run here. See "Manual checks still open".
- [x] _Lint, typecheck and build are not configured. The UI's `vite build` succeeded for the browser run._

## Spec adherence

- [x] Every acceptance criterion has a passing test:

  | Criterion | Tests |
  |---|---|
  | The tab and its head | NP1, NP2, NP3, NP15, NL5 to NL7, NA1, P12 |
  | The columns and "Kind" | LN3, LN4, NL9, NP4, NP6 |
  | Every node is a row | LN2, LN15, LB2, NL15, NP3, NP12 |
  | Names | LN5, LN6, LN11, NL10, NP7 |
  | Labels and the label buttons | LN3, LN9, LB2, LB3, NL3, NL11, NL12, NL14, NP8 to NP10, NP12, NP23 |
  | Sorting, the filter box and opening a name | LN7, LN8, LN10 to LN12, NL5 to NL8, NP4, NP5, NP7, NP11, NP14 |
  | Concepts | LN13, NL13, NP6 |
  | Designed states | NP9, NP13, NP16 to NP22, NL8; Light and Dark by the browser run |

- [x] No criterion is silently dropped. The check figures wait for the owner's instance, as the criteria say.
- [x] No behaviour added that isn't in the story. The implementation commit touches no test file.

## ADR adherence

- [ ] Files changed match the ADR's implementation notes, with these departures. The story's Deviations lists each one.
  - Non-blocking 1: the total line follows the address's view, as Decision 7 says (`totalLine(paged, view)`), and under X35 that can state a false count.
  - `wordKey` comes from its own small statement, with the same test as placementGraph's. One call sends up to eight statements, not five: the total, `wordKey`, the label list, the page, and for a page holding words, the concepts walk and placementGraph's two. The measure counted them, and the bound holds.
  - The filter is lowercased on both sides inside the statement, by one function, rather than sent lowercased.
  - X35 is added to `explorerWords.js`, verbatim. Decision 7 asks for the strip, and the Implementation notes' list of words left it out.
  - `clients/cli/skill/SKILL.md` names both reads in the Find job, as help-matches-answers' HM23 asks of every operation.
  - An older answer is dropped by its effect's cleanup rather than by numbering reads, with the same effect (NP21).
- [x] Layering and module boundaries are respected. The reads sit in the graph catalog, the rules in plain modules under `src/lib/`, and the page reads through `readAll.js`.
- [x] No new dependencies.

## Concept-graph integrity

- [x] No handle is written. The concept **word** comes from `firmwareUuid('word')`. No file holds a 64-character hex.
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The reads use the graph's own walks (`_walk.js`, `_conceptParts.js`, `_concepts.js`) and R1's placeholder test, not BIBLE.md.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] **Cypher on Neo4j 5.** `valueType`, `reduce`, `CALL db.labels()`, label tests inside CASE and the `$months[...]` lookup are long-standing Cypher 5. `valueType` already runs in production reads on 5.26 (`src/operations/export/file.js:138`). Every `size` and `substring` sits behind a CASE that tests for text first. The sort keys are all text. The offset goes through `toInteger`, and the limit is checked before it is written into the statement. ORDER BY before `collect` keeps its order. The staging deploy gives the statement its first run on 5.26.
- [x] **Injection.** The labels, the filter, W7's pieces and the month map are parameters. Sort and direction map to fixed words.
- [x] **Off-by-ones.** The clamp is `limit × floor((matched − 1) ÷ limit)`, and 0 with nothing matched. `pagedOf`'s range is cut to the last answer's `matched` only while the filter and labels are those it was read for.
- [x] **Races.** An older answer is dropped. The clamped page is written to the address without a second read. The pause, Try again and the drop of a label whose count is 0 don't loop. Non-blocking 2 is a gap in what a read in flight shows, not a race.
- [x] **Accessibility.** The tab in view carries `aria-current`, each label button `aria-pressed`, and a column with no sort control no `aria-sort`. X85 sits in a status region.
- [x] **The existing tables.** `paged`, `totalTail` and `sortable: false` are off unless passed. `tapestry-explorer-table` and `-concept` pass unchanged.
- [x] **Docs and counts.** The catalog's 86 operations add up (22 reads, 31 writes, 6 raw, 4 rules, 5 import, 4 export, 3 cache, 11 lifecycle). `docs/STACK.md`'s 67 built matches the files on disk. reads.js's C1 and the Paging bullet name the fourth exception.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] The assistant's key is never hardcoded. Both page reads send `pov=everyone`.

## Product-guide adherence

- [x] Copy matches the words file verbatim: X168 to X172, CP2, L17, W7, B27 in §6.1's order, X35, and L20's node forms.
- [ ] Design-guide patterns: Non-blocking 2 (what the table shows while a read that may end the "nothing matched" state runs).

## Findings

### Blocking

None.

### Non-blocking

1. **`ui/src/pages/explorer/ExplorerTable.jsx:224`: the total line under X35 can state a false count.** The line is `totalLine(target, view)`, the address's view over the last answer's figures (`NodesTable.jsx:139`, `:212`). Two cases:
   - Unfiltered page 1 is shown, the reader types "rov", and that read fails. The strip shows over the kept unfiltered rows, and the line reads "1 to 25 of 29,320 that match, of 29,320".
   - With 8 matches shown, the reader clears the filter, and that read fails. The line reads "1 to 8 of 29,320".

   The ADR prescribes this (Decision 7, `totalLine(paged, view)`), and NP18 checks the rows under the strip, not the line. Asked change: `pagedOf` also returns the filter and labels of the answer shown, and the paged mode builds the line from them. Extend NP18 to check the line. Amend the ADR's line and replace the story's Deviations bullet.
2. **`ui/src/pages/explorer/ExplorerTable.jsx:302-309`: the "nothing matched" state names text the read hasn't used.** X80 takes `view.filter`, but the page holds the read for 300 ms (`NodesTable.jsx:104-111`). Two cases:
   - With "zzz" matching nothing, a backspace to "zz" reads "No node here has “zz” in its name." for the pause and the read, before any read of "zz".
   - "Clear the filter" leaves the area under the filter row blank for the same time. With `matched` 0 and no filter the branch renders nothing, and the foot, which would show X77, stands only beside rows.

   NP20 waits past this window. Asked change: in the paged mode, while `paged.reading` and `matched` is 0, show the foot with X77 in place of X80 or the blank. Add a check to NP20 inside the window.
3. **`engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md:137`: one Deviations sentence is wrong.** It says a W7 form whose slot the read can't fill "throws when the file loads". `workedOf` runs only inside `pageOf` (`src/operations/catalog/graph/list-nodes.js:151`). So it throws on the first page read with rows, and the page shows X43. The header at `list-nodes.js:26-27` ("fails here and not on a page") has the same looseness. LN5 still fails on a change to the words file, so the cover holds. Asked change: call `workedOf` once at module level so the claim is true, or reword both.
4. **`ui/src/pages/explorer/ExplorerTable.jsx:225,276`: the filter box goes when the pressed labels hold fewer than 11 nodes, even with a filter typed.** `whole` is `paged.total`, which counts only the labelled nodes. On a small instance, a typed filter and then NostrUser (count 2) pressed would hide the box while its text still narrows the rows. This follows Decision 7 as written, and it cannot happen on the owner's instance, whose smallest label count is 92. Optional: keep the box whenever the view holds a filter.

### Noted, no change asked

- **Whose name a placeholder takes.** The test plan left this to review. AC 4 says the name of "this instance's concept header that points at it". The ADR (Decision 3's table) and the tests take the first by code point of any node that points to it through `REFERENCES`. The seed's placeholder-zebra reads a peer's header name. On the owner's instance only concept headers point to placeholders, so both rules give the same names there. The owner ratifies one at this gate.
- **A person node's author is its own key** (left to review). From the owner's point of view, a person whose key has no trust drops out of the table. The page reads with `pov=everyone`, where nothing drops out. No change asked.
- **The page suite below its first gate** (left to review). NP1 to NP23 all pass against the built page, and the implementation commit changed no test.
- **A pressed label with 0 nodes after the counts failed.** Only an address plus a failed counts read reaches it. The card then shows CP2 and the buttons, with nothing under them. Releasing the button recovers.
- **Two person nodes sharing a key** count a row twice through `R.trust`, as in other reads. The story records it.

### Harness friction

1. None new. The scoped gate's failure-answers-walk is row `2026-12-11-failure-walk-home-lmdb-check`. The safe-to-merge-check failures come from the reviewer's own wrapper, whose stubbed `curl` that suite cannot run past, and from my over-broad derive token. Neither is a repository defect.

## Manual checks still open

- **Done 2026-12-12.** All the figures below held on the owner's instance, grown: 29,441 rows, 12 outside every concept, 3 placeholders, 855 person nodes, and "1 to 25 of 25,539". The table's own reads were run against the instance's public read endpoint, read only. The story's Evidence, "On the owner's instance", has the table and the method.
- **The check figures on the owner's instance**, read only, on the owner's yes: 29,320 rows, 12 outside every concept, 3 placeholders, 855 person nodes, and "1 to 25 of 25,431" with NostrEventTag and GraphChange pressed. The read is new, so it can run only once it is deployed, on staging's graph or on the owner's instance.

## Verdict

**PASS.** Every criterion has passing tests, and the code matches the ADR apart from the departures listed, each recorded in the story. Nothing has to change before the merge. Non-blocking 1 and 2 are small changes to the paged mode's foot, where a transient or failed read shows a line that does not match what is on screen. Non-blocking 3 is a wrong sentence. If they are fixed before the pull request, round 2 checks each fix as a new claim.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed and reported in the chat. Stories 2 to 5 of this epic are not yet promoted, so the book does not look complete.

## Round 2 (2026-12-12)

**Diff:** `git diff 385fc6717..9c3f94ebb`, on top of round 1's diff. Four commits:
- `07e70a66b`: the tests and ADR Amendment 2. NL8 checks `pagedOf`'s new `filter`, NP24 the total line under X35, and NP25 the foot over nothing matched while a read waits. The test plan records each, and its red run.
- `701af08a7`: the fix for round 1's findings 1 to 3. `pagedOf` returns `filter` (`src/lib/explorerNodes.js:84`). The paged line and X80 name it, and over nothing matched a read on its way shows the foot with X77 (`ui/src/pages/explorer/ExplorerTable.jsx`). The Deviations sentence and `list-nodes.js`'s header are reworded.
- `092a9c240` and `9c3f94ebb`: the round 2 finding below, its failing case in NP25, its line in Amendment 2, and its fix.

**Against:** round 1's findings 1 to 3, which the owner asked fixed before the pull request, Amendment 2, the story and the test plan. Finding 4 was left as optional, and stays so.

**The owner's ruling at round 1's gate.** A placeholder's name keeps the ADR's rule: any node that points to it through `REFERENCES`, the first by code point. The story's Deviations and the test plan's "Left to review" record it.

**Method.** As in round 1. An independent reviewer read `385fc6717..701af08a7` with none of the Implementer's view, and ran five suites alone through the wrapper. It wrote nothing. I checked its finding against the code and traced the sequence. The fix for that finding is mine, so I am not independent of `9c3f94ebb`. Its case in NP25 failed on `701af08a7` with "Reading rows 1 to 0…" and passes now.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T020103Z-68759-1d8f`,** on `701af08a7`. `gate:status` reads: `20261212T020103Z-68759-1d8f [a11-14-review-r2] started 2026-12-12T02:01:03.149Z on 701af08a — FAIL, exit 1, 6094 passed, 1 failed, 180 skipped, 334/334 suites; failed: failure-answers-walk`.
  - The list was derived again from `385fc6717..701af08a7`, with 113 entries. It drops round 1's over-broad `SKILL.md` token, so safe-to-merge-check is not in it; this round touches no script and no skill.
  - The one failure is again "no ~/.tapestry/lmdb", ledger row `2026-12-11-failure-walk-home-lmdb-check`.
  - The stubs refused `docker` seven times, each from a live case that then skips. No suite reached `curl`.
- [x] **After `9c3f94ebb`,** which changed one condition in `ExplorerTable.jsx`, every Explorer suite was run alone through the wrapper. Passed/failed: `tapestry-explorer-nodes` 25/0, `-nodes-lib` 17/0, `-table` 20/0, `-table-lib` 25/0, `-concept` 28/0, `-concept-lib` 24/0, `-word` 18/0, `-word-lib` 27/0, `-page` 37/0, `-wiring` 11/0, `-gate` 19/0, `-tokens` 9/0, `-menu` 13/0, `-lib` 8/0.
- [x] **The new tests fail on the old code.** On `385fc6717`, NL8 failed (no `filter`), NP24 on the line under X35, and NP25 on X80 for "zz" during the pause (test plan, Verification). NP25's round 2 case failed on `701af08a7`.
- [x] **Build:** the UI's `vite build` succeeded on `9c3f94ebb` (`tmp/a11-14-review/round2/build.log`). No browser run this round. The change is which existing element stands in the empty card: the foot's paragraph with its existing classes, which the page suite renders.
- [ ] **Full `npm test`:** not run here, for round 1's reason. CI's `stack-free` check runs it on the pull request.
- [x] **harness-lint:** clean (0 violations) at this commit.

### Round 1's findings

| Finding | Result |
|---|---|
| Non-blocking 1: the total line under X35 | Fixed. `pagedOf` carries the filter of the answer on screen, `last`'s, or the view's with no `last` (`explorerNodes.js:84`). The paged line is `totalLine(target, { ...view, filter: shownFilter })` (`ExplorerTable.jsx`). NP24 pins both cases: "rov" failing over every row keeps "1 to 25 of 29,320", and a cleared filter failing over three matches keeps "3 of 29,320 nodes". |
| Non-blocking 2: "nothing matched" during a read | Fixed. While `paged.reading`, over nothing matched, the card shows the foot with X77, during the pause and while a read is in flight. X80 names `shownFilter`, so after a failed read it names the answer on screen's filter. NP25 covers the pause, "Clear the filter", a read in flight and the failed read. |
| Non-blocking 3: when an unfillable W7 slot throws | Fixed. The story (Deviations) and `list-nodes.js:26-28` say it throws when the read builds its page statement, which is where `workedOf` runs (`list-nodes.js:152`). |
| Non-blocking 4: the filter box under a small label | Not changed, as the owner left it optional. It cannot happen on the owner's instance. |

**Other tables.** Only `NodesTable.jsx` passes `paged`. For every other table `shownFilter` is `view.filter` and the new branch never runs, so their lines and empty states are unchanged. The `-table`, `-concept` and `-word` suites pass unchanged.

### Found in round 2, and fixed

1. **"Reading rows 1 to 0…" over nothing matched** (`701af08a7`, `ExplorerTable.jsx`). The fix for Non-blocking 2 showed X77 whenever a read waited over nothing matched. Take an answer for "zzz" that matched nothing. The reader backspaces to "zz", that read goes out, and the reader types "zzz" again. The filter and labels are again the answer on screen's, so `pagedOf` cuts `asked.b` to `matched`, which is 0. For the 300 ms pause the foot read "Reading rows 1 to 0…", then X80 came back, with no read sent. It was new with the fix.
   - **Fixed** in `9c3f94ebb`: X77 shows only while `asked.b` reaches `asked.a`, and X80 stays otherwise. Amendment 2 records it. NP25's case of a read in flight and the filter typed back pins it.

### Noted, no change asked

- **"Clear the filter" after a failed clear.** When the read with no filter fails, X80 under the strip names the answer on screen's filter with "Clear the filter". The box is already empty, so the button sends the same view and starts no read. The strip's "Try again", just above, repeats the read. Before the fix, the card was blank there.
- **The total line's two figures while a read waits** stay as in round 1: X77 for the rows asked for.

### Completion detection

The story's book, `engineering-team/audits/tapestry-explorer-first-version/book.md`, is open. This epic's stories 2 to 5 are not yet promoted, so the book does not look complete.

### Harness friction

1. None new.

### Verdict (round 2)

**PASS.** Round 1's three asked findings are fixed, each with a test that fails on the old code. The one finding new in this round came from the fix, and it is fixed with its own failing case. Nothing blocks the pull request. The story stays Done.

## After staging (2026-12-12)

**What happened.** The story merged into staging as `b50459559` (TapestryProtocol/tapestry#409) at 02:18:59 UTC, with `--match-head-commit` on the PR's head, `323d497ff`. All seven checks had passed, and the safe-to-merge check answered safe on its first attempt. Deploy run 48918410331 succeeded.
- Signed out, the smoke test passed. The served docs gained exactly `list-nodes` and `list-labels`. The bundle changed to `index-DwB2NJRb.js` and holds the page's words. Both reads answer 401 signed out.
- A Chrome session signed in on staging then opened `/explorer/nodes`, read-only. The page sat on "Reading the nodes of this graph…" for over 15 seconds.
- A reload's two reads answered 502, and at 02:23:18 every endpoint did. That was #410's deploy (docs only, 02:21:47 to 02:23:20), which recreated the container at 02:23:21. The Nodes reads did not cause it, and they never ran to the end on staging.

**What staging holds.** A read-only check on the server, on the owner's yes, counted 3,883,472 nodes, every one a TapestryNode. 3,138,796 of them are `NostrUser`: the web-of-trust users that every node-making statement keys (`src/lib/tapestry-key-cypher.js`). That is 132 times the owner's 29,320 and 39 times Decision 8's largest run. Neo4j there has an 8 GB heap and a 4 GB limit on transaction memory. The records are in the main checkout's `tmp/a11-14-staging/`.

### Blocking

1. **`graph list-nodes` costs more with every node, on every page** (`src/operations/catalog/graph/list-nodes.js`, `pageOf`). For each page of 25, the statement works out every matching row's kind, names and labels. It then sorts them all and collects them into one list before it cuts the page. On staging that is about 3.9 million rows held in one transaction for each page, filter and sort. It cannot answer in the time the page allows, and it may not fit in the 4 GB limit at all. `list-labels`' rows test also reads every node, though it holds none. Decision 8 measured only the owner's instance and a 100,000-node graph. Its Consequences called a larger graph something for later. Neither review round asked what the deploy targets hold: staging and production carry Brainstorm's web-of-trust graph.
   - **Asked:** back to the Architect for a read whose cost per page stays bounded on a graph of staging's size. That needs a new ADR decision, or an amendment to Decisions 1, 4, 5 and 8, and a measure at millions of nodes, either seeded or on staging with the owner's yes. The owner's own instance stays the check figures' source.

**Staging.** On the owner's yes, #409 is reverted on staging by TapestryProtocol/tapestry#411. It merged at 02:51:03 UTC as `02513332f`, after the safe-to-merge check answered safe, and deploy run 48921652470 succeeded. Afterwards staging serves the 265 operation paths it served before #409 and the same bundle, `index-DfaXjNLc.js`. Signed in, `/explorer/nodes` goes to the Concepts table, which shows no tabs row. Loom had closed A11.14 on the staging merge ("verified, weakly"), and only a person can reopen it. A memo on the task says so.

### Harness friction

1. **The measure's target** (OPEN.md row `2026-12-12-measure-at-deploy-target-size`). Decision 8, the test plan and both review rounds sized the read to "the owner's instance", the PRD's term. Nothing in the architecture or review workflow asks for the size of the graphs the change deploys to. Staging is 132 times larger. A change whose cost grows with the graph should be measured at the deploy targets' size before review passes.

### Verdict (after staging)

**CHANGES_REQUESTED.** The read is unbounded in the graph's size. It is back to the Architect, and the story returns to Approved.

## Round 3 (2026-12-12, after staging: Amendment 3)

**Diff.** The pull request carries #409's table again, then the bound.
- **The restore.** `55e10d82a` reverts #411's revert, and `f6022efbd` merges `A11.14-the-nodes-table`. Under `src`, `ui` and `test` it is identical to round 2's PASS: `git diff 1d9721c7a f6022efbd -- src ui test` is empty.
- **The bound,** `git diff f6022efbd..79311574e`, four commits:
  - `fd587652c`: Amendment 3's tests and the test plan's section;
  - `ded9d5a09`: the kick-back from Implementation, for LN23 and LN25;
  - `2782f96ba`: the code, in `_storedCounts.js`, `list-nodes.js`, `list-labels.js`, the catalog, `explorerWords.js`, `explorerNodes.js`, `NodesTable.jsx` and `explorer.css`;
  - `79311574e`: the measure's record.

**Against:** After staging's Blocking 1, Amendment 3, the story's criterion "A graph too large to list at once (D60)", and the test plan's Amendment 3 section.

**Method.** As in rounds 1 and 2. An independent reviewer read `f6022efbd..HEAD` with none of the Implementer's view, ran the four story suites alone through the wrapper, and wrote nothing. I checked each of its findings against the code.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T040244Z-59786-69ed`,** on `79311574e`. `gate:status` reads: `20261212T040244Z-59786-69ed [a11-14-review-r3] started 2026-12-12T04:02:44.024Z on 79311574 — FAIL, exit 1, 6112 passed, 1 failed, 180 skipped, 334/334 suites; failed: failure-answers-walk`.
  - The list was derived from the pull request's whole diff against `origin/staging`: 42 files, 113 entries. The derivation is round 2's, with `_storedCounts`, `storedCounts`, `X244` and `X246` added (`tmp/a11-14-review/round3/`).
  - The one failure is round 2's: "no ~/.tapestry/lmdb", ledger row `2026-12-11-failure-walk-home-lmdb-check`.
- [x] **The story's suites, run alone,** passed/failed: `list-nodes` 28/0, `list-labels` 9/0, `tapestry-explorer-nodes-lib` 20/0, `tapestry-explorer-nodes` 30/0. 15 neighbouring suites passed too, among them `openapi-coverage`, `catalog-counts`, `check-brain` and every other Explorer suite.
- [x] **The new tests fail on the old code.** On `f6022efbd`, all 21 failed, each because the bound was missing (test plan, Verification).
- [x] **The measure at staging's size** (ADR, "Measured again"): 3,938,774 nodes, every call within 2 s cold. The slowest took 1.49 s, and a read past the bound took 0.27 s with no node read.
- [x] **Staging's own plans,** read only, on the owner's yes: NodeCountFromCountStore for the count, and NodeByLabelScan of `n:NostrEventTag` and UnionNodeByLabelsScan of `n:ListHeader|Superset` for the pages. No plan scans `TapestryNode`.
- [x] **Build:** the UI's `vite build` succeeded at `2782f96ba`. No browser run this round: the large-graph states need a graph of millions of nodes. The staging smoke test opens `/explorer/nodes` signed in, where #409's failed.
- [ ] **Full `npm test`:** not run here, for round 1's reason. CI's `stack-free` check runs it on the pull request.
- [x] **harness-lint:** clean (0 violations) at this commit.

### After staging's finding

| Finding | Result |
|---|---|
| Blocking 1: `graph list-nodes` costs more with every node | Fixed by Amendment 3. A read past 50,000 nodes reads no node. On a large graph, a read within the bound starts from the asked labels through Neo4j's label index (`list-nodes.js`, `rowsOf`), so it works through 50,000 nodes at most. The measure and staging's plans confirm both. |

### Findings

#### Blocking

None.

#### Non-blocking

1. **A comment left behind** (`src/lib/explorerNodes.js:123-124`). `settleLabels`' comment, "`counts` is graph list-labels' `labels`…", now stands above `overOf`, since the two new functions went in between it and `settleLabels` (`:143`). `settleLabels` has no comment of its own.
   - **Fix:** move the two lines back above `settleLabels`.
2. **The ADR understates the statements sent** (Amendment 3, "graph list-nodes" and "graph list-labels").
   - `storedCounts` lists the labels before it counts, as the amendment defines it. So on a graph that is not large, `graph list-nodes` gains two statements, `CALL db.labels()` and the stored count of `TapestryNode`, where the ADR says one.
   - On a large graph with labels, it lists the labels three times (`list-nodes.js:274`, `:275`, and the label order).
   - `graph list-labels` on a large graph sends three label lists, one count for the size and one for each label. That was 19 on the measure's 15 labels; the ADR says "15 statements on staging".
   - Each is answered from the count store in milliseconds, as the measure shows, so nothing is slow.
   - **Fix:** amend Amendment 3's two sentences to the statements sent.
3. **Tests that could be tighter.** None hides a defect.
   - NP27's "asks for no read" presses NostrUser only when it is enabled, so when it is disabled the check proves nothing. The disabled assertion before it carries the claim.
     - **Fix:** assert that a disabled button has no `onClick`.
   - Duplicate labels on a large graph are tested only in `storedCounts` (LN22), never through `graph list-nodes`.
     - **Fix:** add a request with NostrEventTag twice to LN24.
   - Neo4j keeps a label's name after its last node goes. No test has a label that `CALL db.labels()` lists with a stored count of 0, so the filters at `list-labels.js:86` and `list-nodes.js:279` are not exercised. The test engine lists only labels some node carries, so such a test needs an engine change. **Not asked.**

### Noted, no change asked

- **Labels in statement text.**
  - A label goes into a statement only after an exact match with `CALL db.labels()`, quoted by `quoteLabel`.
  - `runCypher` opens a READ session (`src/lib/neo4j-driver.js:69`), so a statement cannot write, whatever a stored label holds.
- **X246 needs the counts.** If `graph list-labels` fails on a large graph, X244 shows without X246. No counts are then on screen for X246 to explain.
- **The address's page past the bound.** A read past the bound answers `offset` 0, so an address page above 1 becomes page 1. The answer names the page, as before. Pressed labels stay, as Amendment 3 asks.
- **The kick-back** (`ded9d5a09`). Both changes were test bugs, confirmed by the independent reader.
  - LN23: the padded graph holds 49,968 person nodes, within the bound.
  - LN25: LegacyNode's total is 0, so Decision 5 sends no page statement.
  - TapestryNode alone still covers one label past the bound.
- **The four invariants.**
  - Stored counts are the same from every point of view, as the ADR says, and X246 says so on the page. `held` is a cost gate, not a claim about whose nodes count.
  - Nothing is stored or denormalized, and both reads only read.
  - No 64-character hex is added.

### Completion detection

The story's book, `engineering-team/audits/tapestry-explorer-first-version/book.md`, is open. This epic's stories 2 to 5 are not yet promoted, so the book does not look complete.

### Harness friction

1. None new. The measure's target, after staging's friction, is what Amendment 3 put right; its ledger row stays open for the workflows.

### Verdict (round 3)

**PASS.** After staging's blocking finding is fixed by Amendment 3. The amendment is measured at staging's size and checked against staging's own plans, and every new test fails on the old code and passes on this one. Nothing blocks the pull request. Non-blocking 1 to 3 are a misplaced comment, two sentences of the ADR, and two tests that could be tighter. The story returns to Done.

## Round 4 (2026-12-12): round 3's findings, fixed before the pull request

**The owner's ruling at round 3's gate:** fix the findings first.

**Diff:** `git diff 09565b7cc..` at this commit:
- `4e8e24130`, the tests for Non-blocking 3.
- `415b20bac`, the fixes for Non-blocking 1 and 2.

| Finding | Result |
|---|---|
| Non-blocking 1: `settleLabels`' comment | Fixed. The two lines stand above `settleLabels` again (`src/lib/explorerNodes.js`). |
| Non-blocking 2: the ADR's statement counts | Fixed. Amendment 3's two sentences name the statements sent. On a graph that is not large, that is `CALL db.labels()` and the stored count of `TapestryNode`, with the further label lists on a large graph. For `graph list-labels` on a large graph, it is three label lists, one count for the size and one for each label, 19 on the measure's graph. Each sentence says what it first said. |
| Non-blocking 3: tests that could be tighter | Fixed for two of the three. LN24 asks for NostrEventTag twice: it is held once, the answer is the same as for it asked once, and no statement holds the label twice. NP27 checks that no disabled button holds an `onClick`, in place of the press that ran only when the button was enabled. Each failed on a deliberate break of the code: held summed twice gave 16, not 8, and `onClick` left on the three disabled buttons. The code was restored from git. The label `CALL db.labels()` lists with a stored count of 0 stays untested, as round 3 said, since it needs an engine change. |

**Gates.** Run alone through the wrapper at the fix commit, passed/failed:
- `list-nodes` 28/0;
- `tapestry-explorer-nodes` 30/0;
- `tapestry-explorer-nodes-lib` 20/0;
- `tapestry-explorer-wiring` 11/0.

The fixes touch one comment and two ADR sentences, and the tests touch two suites, so round 3's scoped gate stands for the rest. harness-lint is clean.

### Verdict (round 4)

**PASS.** Round 3's findings are fixed, and the tightened tests fail on the code they guard against. The story stays Done.
