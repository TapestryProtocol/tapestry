# Review: Story 7, The failing words of a concept (rounds 1 and 2)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff 38be08abb...HEAD` (commit `a1def9d22`), branch `A11.6-failing-words-of-a-concept`, Loom A11.6

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the safe wrapper (`tmp/explorer-7/gate/safe-run.sh`): `curl` and `docker` stubbed first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here, as in stories 4 and 5. So two independent reviewers read the diff with none of the Implementer's reasoning: one on the server reads and their shared modules, one on the page and its pure modules. Each read files only, ran nothing and wrote nothing. Together they reported 15 findings. I checked each one against the code, the ADR, the plan, ADR 0002's table rules, the drawings and the words file. What holds is listed below.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T190238Z-86515-c14c`.** `gate:status` reads: `20261212T190238Z-86515-c14c [explorer-7-review] started 2026-12-12T19:02:38.876Z on a1def9d2 — FAIL, exit 1, 6077 passed, 9 failed, 193 skipped, 332/332 suites; failed: failure-answers-walk, safe-to-merge-check`.
  - **The list** comes from the diff by story 5's method (`tmp/explorer-7/review/derive.js`, gitignored, with story 7's names added): CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a name the change touched. That gives 110 entries. The `operations` entry runs every file under `test/operations/`, `check-elements` and `help-matches-answers` among them.
  - **`failure-answers-walk`** failed its check that `~/.tapestry/lmdb` does not exist, which this machine has held since 2026-03-23 (ledger row `2026-12-11-failure-walk-home-lmdb-check`). Run alone with `HOME` set to a new empty folder, it passed 21 of 21 and left the folder empty (`20261212T190645Z-69629-5624`).
  - **`safe-to-merge-check`** failed B1 to B3, B5, B6 and B8 to B10. Its script calls `curl` against the suite's own loopback fake, and the wrapper's stub refuses it, so the fake sees no request. The base commit `38be08abb`, checked out apart and run through the same wrapper, fails the same eight (`20261212T190728Z-70159-631e`). It came into the list only because I added a bare `SKILL.md` token, which matches the cycle-staging skill it reads. It reads none of this story's files.
  - **The story's own suites** (passed, failed, skipped):
    - `operations/graph/check-elements` 15/0/0, `check-node` 21/0/0, `list-validation-nodes` 11/0/0, `list-elements` 30/0/0, `loops-sweep` 34/0/0, `catalog-counts` 15/0/0, `help-matches-answers` 24/0/0;
    - `tapestry-explorer-marks` 16/0/0, `-concept-lib` 30/0/0, `-concept` 29/0/0, `-wiring` 11/0/0;
    - the guards: `describe-node` 18/0/0, `search` 34/0/0, `list-nodes` 28/0/0, `list-misfits` 25/0/0 and `list-misfits-whole-graph` 33/0/0 (with check-elements, every caller of `conceptsOf`), `external-cli` 55/0/0, `openapi-coverage` 13/0/0, `openapi-document` 10/0/0, and every other `tapestry-explorer-*` suite.
  - **The stubs** refused `docker` eight times, each from a live case that then skips. `curl` was refused only inside `safe-to-merge-check`.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)` on `a1def9d22`.
- [x] **Decision 8's measure** (ADR Amendment 2, ratified by the owner at Implementation). I read its logs in `tmp/explorer-7/measure/` (`measure.out`, `measure-before-walk-fix.out`, `case-*.log`): the figures in the amendment's table match them, and the EXPLAIN lines show each statement of both calls starting from `NodeUniqueIndexSeek`.
- [x] **Browser run** (Implementation, `tmp/explorer-7/browser/notes.md`): a build served by a fake that reaches no instance, in Dark and Light, at 1280 and 760 px. It did not open a mark choice whose count is 0, which Blocking 1 is about.

## Spec adherence

- [x] Every acceptance criterion has a passing test (the plan's coverage map: CE, SW24, SW33, CC16 to CC21, MK1 to MK16, CG29).
- [ ] No criterion is silently dropped: Blocking 1 (criterion 4's "opening it again shows the same rows", through ADR 0002's rule for a choice whose count is 0).
- [x] No behavior added that isn't in the story.

## ADR adherence

- [ ] Files changed match the ADR's implementation notes, with these departures, each in the story's Deviations or ADR Amendment 2:
  - `src/operations/catalog/graph/_walk.js`: `conceptsOf` opens with `UNWIND $keys` (Amendment 2). Amendment 2 names its callers wrongly (Non-blocking 5).
  - `clients/cli/skill/SKILL.md` names `graph check-elements`, which HM23 asks of every operation.
  - Blocking 1: ADR 0002 Decision 5's rule for a choice whose count turns out 0 is not kept for the three mark choices, though ADR 0007's Context keeps every rule 0002 set.
- [x] Layering and module boundaries are respected. The read sits in the graph catalog, the check in `_check.js`, the page's rules in `explorerConcept.js`, and the page reads through `readAll.js`'s `readAnswer`.
- [x] No new dependencies.

## Concept-graph integrity

- [x] No handle is written. Every header is resolved from the graph. No file holds a 64-character hex.
- [x] No concept definition changed, so no firmware reinstall is needed.
- [x] The read uses the Concept Graph's own walks (`_walk.js`, `_word.js`), not BIBLE.md.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] Error paths: each entry follows D59's order through the moved `checkOf` (`_check.js:96-111`), byte for byte check-node's before, apart from the compile cache. An LMDB fault fails the whole request, as ADR 0005 Amendment 1 settled for check-node.
- [x] `conceptsOf`'s rows are unchanged for every caller: a null key matches nothing either way, a key asked twice is folded by `RETURN DISTINCT` and the JS, and the order still comes from the sort in JS.
- [x] Races: `OneConcept` is keyed by the concept and a tab change unmounts the table, so `useMarks` starts fresh and `live` drops late answers (D57). No key is asked twice, Try again included. A failure stops new requests while those on their way land.
- [x] Security: every key must match `KEY_PATTERN` before `run`, 1 to 100 of them; Cypher text holds only firmware relationship types; every statement goes through `graph.read`; no `dangerouslySetInnerHTML`.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] The assistant's key is never hardcoded. Every Explorer read sends `pov=everyone`, check-elements included.

## Product-guide adherence

- [x] Copy matches the words file verbatim and by id, X111's U+2026 included (CC21, and string by string by the page's reviewer).
- [ ] Design-guide patterns: Non-blocking 1 (the strip's X36), Non-blocking 3 (the toggle's 16 px).

## Findings

### Blocking

1. **`ui/src/pages/explorer/ElementsTable.jsx:71-76`.** Once every mark is in, an address holding a mark choice whose count is 0 shows nothing under the filter row: the choice pressed and disabled, no rows, no total, no sentence (`ExplorerTable.jsx:353-365` renders nothing when no row matches and no filter text is set). `settle` returns a mark choice to "all" only after a failure or with no JSON Schema. ADR 0002 Decision 5 says "A choice whose count turns out 0 opens "All"", and ADR 0007's Context keeps every rule 0002 set; `ConceptsTable.jsx:131` follows it. It is reached by a saved or shared address (`?choice=fails` on a concept whose words all pass, `?choice=unchecked` on any of the four check-figure concepts) and by a choice held while the marks arrive that turns out empty. Asked change: the Tester adds a test that such an address, once every mark is in, opens "All" and writes the address with `replace`, and that a held choice which turns out 0 does the same. The Implementer then maps the choice to "all" in `settle` when the marks are in and its count is 0.

### Non-blocking

The owner fixes findings before the pull request, so each one below is asked too.

1. **`ElementsTable.jsx:144`.** The strip's X36 is a plain `body-small` span. R3-FailurePart, R3-DarkFailurePart and R3-States draw it in `--tone-red-text` and semibold, as `explorer-failure-title` sets. Asked change: give X36's span that look. X37 or X38 may stay on its own line: B7 and the words file say "second line", where the drawings run it on.
2. **`ElementsTable.jsx:186`.** The span holding X105 is visually hidden but still in the reading order, so a screen reader moving line by line hears "You can use this when the Explorer has checked every element." with nothing for "this" to name. Q2 settled X105 as each unusable control's description and nothing more. Asked change: `hidden` on the span; `aria-describedby` still reads it.
3. **`MarkCell.jsx:49-53`.** "and {n} more reasons" starts 8 px in from the mark and the reason above it: the cell keeps its text padding and the button adds its own. Table card rule 4 says text and controls start 16 px from the edge of the cell. Asked change: align the toggle with the reason, as `MoreList` does for story 3's cells.
4. **`test/operations/graph/check-elements.test.js:573` (CE14).** It checks that each text is checked by its own text, which a build with no cache passes, and so does a cache that never drops an entry. The plan's coverage map says CE14 covers "one compile per JSON text, at most 32". The code (`_check.js:79-95`) is least-recently-used, as Decision 1 asks. Asked change: CE14 counts compiles through a wrapped `validatorOf`, set before `_check.js` loads: the same text twice compiles once, the first text after 31 others still doesn't compile again, and after 32 others it does.
5. **ADR 0007 Amendment 2, and `_walk.js:182`.** Amendment 2 names `conceptsOf`'s callers as "`describe-node`, `update-node`, `delete-node`, `remove-from-concept` and the rest", and the question put to the owner named the same. Its callers are `check-elements.js:115`, `describe-node.js:446`, `search.js:178`, `list-nodes.js:310` and `_allMisfits.js:191` (list-misfits). update-node, delete-node and remove-from-concept call `_fields.js`'s `conceptsOfNodes` (`_fields.js:515`), which still opens with `WHERE e.tapestryKey IN $keys` before the same walk, inside every element write. `_walk.js:182` points to "ADR 0007, Measured", a paragraph of Amendment 2. Asked change: an Amendment 3 corrects the callers and says `conceptsOfNodes` keeps the old shape, for the owner to ratify at the next gate; a ledger row (cleanup) records `conceptsOfNodes`, out of this story's scope; the comment points to Amendment 2.
6. **ADR 0007 Decision 2.** "Six statements at most" holds for `pov=everyone`. With `pov=owner`, `resolvePov` adds its read, so a call on RS7's path sends seven (`check-elements.js:20-21`, the catalog row and the Deviations say so). Asked change: one sentence in Amendment 3.
7. **`test/tapestry-explorer-marks.test.js` (MK8).** The Deviation "Try again resumes the same schedule" has no test: MK8 lands every request on its way before pressing Try again. I traced the code and it holds: keys on their way stay asked, only the failed batch's keys are freed, and those still open count toward three. Asked change: a test that presses Try again with one request still on its way, and checks that no key is asked twice and no more than three are on their way.
8. **`ledger/2026-12-11-async-schema-always-passes.md`.** A JSON Schema marked `$async` reads "Passes" in every cell of the Elements table now, as on the word page. Asked change: the row's Pointer names `_check.js` and `check-elements.js` too.

### Noted, no change asked

- **"Go to page" still pages while a mark choice is held** (`ExplorerTable.jsx:304-305`, `:409`), where "Previous" and "Next" don't. It shows only past 40 pages, and a waiting column has the same gap from story 3. The Deviation's wording should say "Previous" and "Next" alone; round 2 can correct it.
- **X38's `{m}` is every row less the keys answered** (`ElementsTable.jsx:142`). A key the answer held no entry for, or `element: false`, reads "No mark" but counts as answered. Only a graph that changes between the two reads gives one.
- **Focus can drop when the marks finish.** A mark choice is `aria-disabled` and focusable while checking; one whose count turns out 0 then becomes natively `disabled`, and a keyboard user on it loses focus. Narrow; for the book's close.
- **The strip is `role="alert"`.** Requests still on their way after a failure change X38's count, and some screen readers repeat the alert, up to twice more.
- **`check-node.js:23` imports `findingOf` and never calls it.** CE13 asks for it; harmless. Drop both together if anyone tidies it.
- **Words gaps for the book's close:** X106's button's accessible name and X111 with one word (ADR Consequences), and story 5's RS7 first form before a vowel ("it is a image"), seen at the browser run.

### Harness friction

1. The scoped gate went red on two checks that fail on every branch on this machine: row `2026-12-11-failure-walk-home-lmdb-check` (meta, open), and `safe-to-merge-check` under any wrapper that stubs `curl`. The second came in by my own list token; a derive script should add a changed file's path, not its bare name.

## Manual checks still open

- **Staging's figures.** Decision 8's smoke test times the marks of staging's word, signed in, after the merge.

## Verdict

**CHANGES_REQUESTED**

One finding blocks: a mark choice whose count is 0, named by the address, leaves the table blank, against ADR 0002's rule that ADR 0007 keeps. It is small, and the rest of the diff meets the story, the ADR with its two amendments, and the plan. The eight non-blocking asks go into the same round, because the owner fixes findings before the pull request.

## Round 2 (2026-12-12)

**Diff:** `git diff a96ec8a0b..d462d8717`, on top of round 1's review commit. Three commits:
- `a10c081c7`: ADR 0007's Amendment 3, the new ledger row `2026-12-12-concepts-of-nodes-superset-scan`, and the Pointer of row `2026-12-11-async-schema-always-passes`.
- `ba955ee75`: the tests for round 1's findings, MK17 to MK21 in `test/tapestry-explorer-marks.test.js` and CE14 rewritten in `test/operations/graph/check-elements.test.js`; the test plan's "Review round 1" part; the story's pager Deviation reworded.
- `d462d8717`: the fixes, in `ElementsTable.jsx`, `explorer.css` and a comment in `_walk.js`.

**Against:** round 1's one blocking and eight non-blocking findings, the story, ADR 0007 with Amendments 1 to 3, ADR 0002's Decision 5, and the test plan.

**Method.** As in round 1, an independent reviewer read the three commits with none of the Implementer's reasoning, read files only, and ran nothing. It checked each finding of round 1 as a fresh claim against the code. I checked its findings against the cited lines and ran the gate myself.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T194717Z-17773-8a81`** on `d462d871`: `FAIL, exit 1, 5974 passed, 1 failed, 179 skipped, 329/329 suites; failed: failure-answers-walk`.
  - **The list** is derived again from `git diff 38be08abb...HEAD` by round 1's script, without the bare `SKILL.md` token (round 1's Harness friction): 107 entries. `safe-to-merge-check` is no longer in it.
  - **`failure-answers-walk`** failed its one check that `~/.tapestry/lmdb` does not exist, as in round 1. Run alone with `HOME` set to a new empty folder, it passed 21 of 21 and left the folder empty (`20261212T195051Z-42987-39fe`).
  - **The story's own suites** (passed, failed, skipped): `tapestry-explorer-marks` 21/0/0, `operations/graph/check-elements` 15/0/0, `check-node` 21/0/0, `list-validation-nodes` 11/0/0, `list-elements` 30/0/0, `loops-sweep` 34/0/0, `catalog-counts` 15/0/0, `help-matches-answers` 24/0/0, `tapestry-explorer-concept-lib` 30/0/0, `-concept` 29/0/0, `-wiring` 11/0/0; every caller of `conceptsOf` (`describe-node` 18/0/0, `search` 34/0/0, `list-nodes` 28/0/0, `list-misfits` 25/0/0, `list-misfits-whole-graph` 33/0/0); `external-cli` 55/0/0, `openapi-coverage` 13/0/0, `openapi-document` 10/0/0, and the 14 `tapestry-explorer-*` suites.
  - **The stubs** refused `docker` seven times, each from a live case that then skips, and `curl` never.
- [x] **The new tests fail on the old code.** The Tester's red run (`20261212T193200Z-61233-6b61`, `tmp/explorer-7/gate/r2-red.log`) reads MK17 to MK20 failing, each for its finding's reason: MK17 and MK18 because "Could not be checked 0" stays pressed over no row with `choice=` in the address; MK19 because no element carries the class; MK20 because the X105 element has no `hidden`. MK21 and CE14 pass on the old code, as the plan says they must, and the throwaway builds the plan lists fail them: six wrong caches fail CE14 alone, and three broken "Try again"s fail MK21 alone. A fix that judges the count before every mark is in fails MK18, MK5 and MK7.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean on `d462d8717`.
- [x] **Browser run** (Implementation, `tmp/explorer-7/browser/notes.md`, gitignored), on a fresh build served by the fake that reaches no instance:
  - "custom nip" opened at `?choice=fails&sort=marks` (Fails 0): "All 31" pressed, 25 rows on page 1, the address rewritten to `?sort=marks` with replace (history length 2).
  - word, Light, 1280 px: in the first three cells holding a button, the mark, the reason and the words of "Show details" and "and 3 more reasons" each start 16 px from the cell's edge.
  - The second request failing, Light, 1280 px: X36 computed `rgb(185, 28, 28)` at weight 600, the second line plain; the X105 element is hidden, and Passes, Fails and Could not be checked each name it by `aria-describedby`. Dark, 760 px: X36 in the dark red tone at semibold.

### Round 1's findings

- **Blocking 1, fixed.** `ElementsTable.jsx:69-80`: the counts are memoised on `rows` and `markOfKey`, the only inputs `markCounts` reads, and `settle` sends a mark choice to "all" on `none || failed || (allIn && counts[v.choice] === 0)`. `allIn` holds only when `useMarks` says IN, which needs `total > 0 && arrived >= total` (`useMarks.js:117-120`), so a choice held while the marks arrive stays held (Decision 4). The "all" choice and the sorts are untouched. `useTableView.js:21-27` calls `settle` inline and its effect depends only on the two address strings, so a new `settle` on each render writes the address once, with replace, as NodesTable already does.
- **Non-blocking 1, fixed.** `ElementsTable.jsx:147` puts `explorer-failure-title` on X36's span alone; X37 or X38 keeps its plain span.
- **Non-blocking 2, fixed.** `ElementsTable.jsx:189` adds `hidden` and keeps the id and the class MK6, MK8 and MK16 match on. `explorer-sr-only` sets no `display`, so `hidden` takes the element out of the reading order, and `aria-describedby` still reads it.
- **Non-blocking 3, fixed.** `explorer.css:853-857` gives the cell's text controls `margin-left: calc(-1 * var(--space-2))`: the marks column keeps the cell's 16 px side padding, and a text control's 8 px is taken back. `explorer-mark-cell` is used only by MarkCell, which only ElementsTable uses, so the word page's "Show details" (`ValidationNodes.jsx:43`) is untouched. RS8's "Show details" in a cell is aligned too, as the comment says. No test pins it, as the plan says on purpose; the browser run measures it.
- **Non-blocking 4, fixed.** `check-elements.test.js:597-658` wraps `validatorOf` before `_check.js` loads, and guards that loading it compiles nothing. Traced by hand against `validatorFor` (`_check.js:79-95`): it pins one compile per text, 32 held, and least recently used first, since step 8 is a hit only when the cache drops the least recently used.
- **Non-blocking 5, fixed, with one slip (Non-blocking 1 below).** Amendment 3's callers of `conceptsOf` match `git grep`: `check-elements.js:115`, `describe-node.js:446`, `search.js:178`, `list-nodes.js:310` and `_allMisfits.js:191`, used only by `list-misfits`. `_fields.js:521-530` still opens with `WHERE e.tapestryKey IN $keys`. `_walk.js:182` points to Amendment 2.
- **Non-blocking 6, fixed.** `resolvePov` (`reads.js:162-169`) sends one statement for `owner`, for no pov, or for the owner's own key, and none for `everyone`; `check-elements.js:111` calls it first, so RS7's path sends seven, as `check-node.js:61` does.
- **Non-blocking 7, fixed.** MK21 (`marks.test.js:1815-1852`), traced against `useMarks.js:70-110`: "Try again" sends one batch, the failed request's 100 keys, while two are open; the second request's answer then counts; the fake's own `maxOpen` stays at 3 or under, and every key but the failed 100 is asked once.
- **Non-blocking 8, fixed.** The row's Pointer (`ledger/2026-12-11-async-schema-always-passes.md:21`) names `_check.js`'s `checkOf`, shared by both checks.

### Non-blocking

1. **The new ledger row names the wrong callers of `conceptsOfNodes`.** `ledger/2026-12-12-concepts-of-nodes-superset-scan.md:11` says that `mapNodes` reads it inside each element write, "so `update-node`, `delete-node` and `remove-from-concept` (and every other write through `mapNodes`) pay that cost too". `delete-node.js:174` calls `F.conceptsOfNodes` directly and has no `mapNodes`, and the row leaves out the other callers `git grep` finds: `add-to-concept`, `move-element`, `_properties`, `_memberships`, `_removal`, three rules (`element-fits-schema`, `node-has-a-concept`, `word-types-hold-concept-keys`), the brain rule `tapestry-link-names-a-node`, and the deriver `schema-verdicts`. **Ask:** say that every element write reads it, directly or through `mapNodes`, and so do those rules and the deriver.

### Noted, no change asked

1. The test plan (`7-the-failing-words-of-a-concept.test-plan.md:284`) says round 1 asked for "one blocking change and seven others"; it listed eight. One word.
2. ElementsTable's header comment (`ElementsTable.jsx:26-36`) lists every way the choice settles but the new one, which only the inline comment at `:72-73` names. One clause: "then a mark choice whose count is 0 opens "All"".
3. The plan still calls Non-blocking 3 "left to the browser run" (`:208`). That run is done, and this round quotes it above, so the record is here.
4. ADR 0007's Decisions 2 and 4 carry no pointer to Amendment 3, as Decision 2 carries one to Amendment 1. Optional.

### Verdict (round 2)

**PASS.** Every finding of round 1 is fixed, and the blocking one is tested by two cases that fail on the old code for its reason. The story's acceptance criteria hold as round 1 found them, and nothing in the three commits breaks them. The gate's one failure is this machine's `~/.tapestry/lmdb`, and the suite passes with an empty `HOME`. Amendment 3 waits for the owner's ratification at this gate. The one non-blocking finding and the first two notes change words in a ledger row, the plan and a comment; they are recommended before the pull request, as one commit with a check of just it.

### Check of round 2's fixes (2026-12-12)

The owner ratified Amendment 3 at the round 2 gate. `1e1bcef5c` changes words in the ADR, the ledger row and the test plan, and the header comment of `ElementsTable.jsx`. It changes no line of code.

1. Non-blocking 1: the ledger row says the element writes read `conceptsOfNodes` directly or through `mapNodes`, names `delete-node`, `add-to-concept` and `move-element` among them, and names the three rules, the brain rule and the deriver, as `git grep` finds them.
2. Note 1: the test plan counts eight non-blocking findings.
3. Note 2: the header comment says a mark choice whose count is 0 opens "All" once every mark is in.
4. Note 4: Amendment 3's heading says it is ratified, and Decisions 2 and 4 point to it.

The marks, concept and wiring suites, harness-lint and ledger-row-ids pass 152 of 152 (run `20261212T200108Z-8669-72f6`), and harness-lint is clean. The verdict stays **PASS**.
