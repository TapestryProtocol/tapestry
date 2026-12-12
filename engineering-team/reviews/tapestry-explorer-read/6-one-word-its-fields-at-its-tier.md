# Review: Story 6, One word: its fields at its tier (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff origin/staging...HEAD` (merge base `3e2cd6ff1`, head `ea5b4bbe2`), branch `A11.5-word-fields-at-tier`, Loom A11.5. Five commits: story `b9cca6531`, ADR `31203d151`, prd `35eab76b0`, failing tests `ffd6b8157`, implementation `ea5b4bbe2`.

**Safety.** This machine's `tapestry` container is the owner's live agent-memory instance, so I ran no full `npm test` and sent no request to the local stack. Every test process went through `tmp/explorer-6/safe/safe-run.sh`: `curl` and `docker` stubbed first on `PATH` (checked first: they exit 7 and 1), a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and `TAPESTRY_CONTAINER` unset. No `NEO4J_*` variable is set in this shell, so `tagging-edges-live` skips. The owner's instance (david.tapestry.ninja) was read only with read operations, as Zeus, and with `TAPESTRY_SIGNER=/usr/bin/false`, so the CLI could not start a sign-in. The session was valid until 2026-12-18 and none was needed.

**Method.** I ran every check myself and took no result from the Implementer's runs. I read the whole diff against the story, the ADR, the plan, the PRD (§5.11, §6 Word, D58, D59, D61), the words file, the design guide (Tier line, Field list, B10, B12, B33, B34) and the drawings R3-Rover, R3-NarrowRover, R3-WordFails and R3-PhysicsOutside. To judge the tests, I ran mutants: each a one-line change to the built code, loaded through a preload hook (`tmp/explorer-6/review/mutate-hook.js`, with `mutants.js` and the two mutant lists beside it) that swaps the source as it is read, so no file in the repository changed. The check figures were confirmed by running the built code over the owner's data (below).

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T192502Z-85917-1b4e`.** `gate:status` reads: `20261212T192502Z-85917-1b4e [explorer-6-review] started 2026-12-12T19:25:02.422Z on ea5b4bbe — FAIL, exit 1, 5781 passed, 8 failed, 88 skipped, 316/316 suites; failed: safe-to-merge-check`.
  - **The list** has 94 entries: the union of my own list, built by story 5's method (`tmp/explorer-6/review/derive.js`, gitignored: CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, every registered suite whose source names a changed file or a touched name; 59 entries), and the Implementer's 65 (`tmp/explorer-6/scoped-run.txt`). Then `operations.test.js=operations` runs all 222 files under `test/operations/`, both new ones included. `event-tagging-firmware-seed` is not in the list.
  - **The one failure** is `safe-to-merge-check`: B1, B2, B3, B5, B6, B8, B9 and B10 fail behind the stub `curl`, which its script meets for every answer. It fails on every branch under the wrapper, and failed the same way in the Implementer's run (`tmp/explorer-6/gate-impl.log`, `20261212T191032Z-81769-6697`: 5050 passed, 8 failed, 45 skipped, 288 suites). It is not this change's.
  - **The story's own suites** (passed/failed/skipped): `operations/graph/list-node-fields` 10/0/0, `check-node` 21/0/0, `list-validation-nodes` 11/0/0, `list-node-concepts` 10/0/0, `loops-sweep` 33/0/0, `operations/catalog-counts` 15/0/0, `operations/help-matches-answers` 24/0/0; `tapestry-explorer-fields-lib` 14/0/0, `-fields` 16/0/0, `-word` 18/0/0, `-word-lib` 27/0/0, `-wiring` 11/0/0; the guards `describe-concept` 21/0/0, `describe-node` 18/0/0, `list-elements` 30/0/0, `element-schemas` 14/0/0, `external-cli` 55/0/0, `openapi-coverage` 13/0/0, `openapi-document` 10/0/0, `admin-action-sweep` 9/0/0, `admin-action-sweep-access` 13/0/0, `stack-free-npm-test` 6/0/1, `gate-result-record` 34/0/0, `harness-lint` 85/0/0, `ledger-row-ids` 6/0/0, and every other `tapestry-explorer-*` suite.
  - **The stubs.** `grep -c safebin:` on the log gives 1: one refused `docker` inside `operational-direction`, which passed 76/0/10. That suite was picked up only because it names `SKILL.md`. No `curl` refusal shows in the log. `safe-to-merge-check`'s script meets the stub inside the suite, which keeps its children's output, and that is why those eight fail.
- [x] **The new tests fail on the old code.** The Tester's logs (`tmp/explorer-6/verify-*.log`) match the plan's Verification: `-fields-lib` 0/14, `-fields` 0/16, `list-node-fields` 0/10, `loops-sweep` 32/1 (SW32), with story 5's `-word` 18/0 and `catalog-counts` 15/0 beside them.
- [x] **Mutants** (`tmp/explorer-6/review/mutants-lib.log`, `mutants-page.log`).
  - Pure module: 16 mutants of `tierOf`, `valueOf` and `fieldsOf`. The FL suite caught all 15 that change behavior, among them rules 2 and 3 swapped, a missing mark read as TL3, Name read from the section `word` first, a header's description skipping `conceptHeader`, a list as JSON, `noSection` without `held`, `advanced` at TL6, no dedupe, and a schema matched by key alone. The one survivor, `String(v)` for `JSON.stringify(v)`, gives the same text for every JSON number, true, false and null.
  - Page: 19 mutants of `WordFields.jsx` and `WordPage.jsx`. The WF suite caught 17: no status role on the tier line, no `scope="row"`, skeletons not hidden, no pending skeletons, X128 as a link, `pov` dropped, the status region unmounted after reading, field names or JSON not in mono, "Not set" without its class, a Try again that does nothing, a concept not semibold, the tier line after the cards, Names shown raw, X129's key not in mono, and no fields card on a page with no check. Two survived: both are Deviations the page made and no test pins (Non-blocking 1).
- [x] **harness-lint:** `harness-lint: clean (0 violations)` at `ea5b4bbe2`.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [ ] **Browser run:** none recorded for this story. See Non-blocking 2.
- [x] **The check figures on the owner's instance:** confirmed. See "The check figures".

## Spec adherence

- [x] Every acceptance criterion has a passing test (the plan's coverage map: FL1 to FL14, WF1 to WF16, LF1 to LF10, SW32).
  - **The tier line:** FL1 to FL4, WF1, WF2, WF3, WF10 and WF14.
  - **Tier 2:** FL5 to FL7, LF2 to LF5, LF8, WF1, WF4, WF5, WF6 and WF15.
  - **Tier 1:** FL8 to FL10, WF2, WF7 and WF8.
  - **A missing section and no JSON Schema:** FL11, WF9 and WF10.
  - **No Tier 3:** FL12 and WF13.
  - **Designed states:** FL13, WF11, WF12 and WF15.
- [x] No criterion is silently dropped. X128 and X129 each follow a Deviation in the reading states, and neither is pinned (Non-blocking 1).
- [x] No behavior beyond the story. Links by key, Advanced, the switch, the tabs, X146, the hints and Tier 3 are all absent. X128 is plain text.

## ADR adherence

- [x] The files match the ADR's implementation notes. The Deviations, judged:
  - **X129 waits for the tier** (`WordFields.jsx:87`). Accepted. R3-PhysicsOutside draws the TL6 card as Name over skeleton rows with no sentence, and the plan left the call to the page. It is not pinned (Non-blocking 1).
  - **X128 waits for the fields read** (`WordFields.jsx:117`). Accepted. "Everything else this word holds" means nothing over a card that holds no rows, and criterion 6's TL7 case (the check failed, the fields read answered) still shows X128 (WF11). It is not pinned (Non-blocking 1).
  - **A field name is mono at semibold** (`explorer.css:952-955`). Accepted. R3-Rover, R3-NarrowRover and R3-PhysicsOutside each draw `th.mono` with `font-weight: var(--font-weight-semibold)`. The guide's "mono for a field name" holds.
  - **`list-node-fields.js` copies `check-node`'s label and its `json` ternary** (`list-node-fields.js:23`, `:105`). Accepted. Two lines, and moving them would reach into `check-node` beyond Decision 3. The label only shapes a problem text the read throws away.
  - **`fieldsNamed`** gives null for an undefined key, and reads `schema.properties[key]` with no own-property check (`_word.js:124-128`). Accepted. A key such as `constructor` reads a function, which is no object, so it gives `[]`. This is what `describe-concept` reads.
  - **`sections` keeps the stored order** (`list-node-fields.js:30-34`). Accepted.
  - **The CLI skill lists the read** (`clients/cli/skill/SKILL.md:134`, `:161`). Accepted, and needed: HM23 asks it of every catalog operation, as story 5's review recorded. The bullet is accurate to the answer.
  - **Wiring S4's address list** gained `list-node-fields` (`test/tapestry-explorer-wiring.test.js:103-104`). Accepted. The plan's Amendment records it. One address was added and no check was loosened.
- [x] Layering is respected. The read sits in the graph catalog on `_word.js`'s walk and `storedJsonOf`. The tier and the rows are pure functions in `src/lib/explorerWord.js` (CJS, no requires). The page reads through `readAll.js`. `schemaOrder` moved to `_word.js` unchanged (LF10), and `check-node`'s 21 tests pass.
- [x] No new dependency. Each JSON Schema is compiled with the Ajv already in use, through `validatorOf`.

## Concept-graph integrity

- [x] No handle is written, and no file or answer holds a 64-character hex (LF7, S4). The read resolves headers from the graph.
- [x] No concept definition changed, so no firmware reinstall is needed (ADR Consequences).
- [x] The read reuses the Concept Graph's own walk (W1) and describe-concept's reading of "declared" fields, not BIBLE.md. The ADR records that the local `/summaries` answered a database error on 2026-12-12 and that it oriented from firmware's files (AGENTS.md §2).

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code, no `dangerouslySetInnerHTML`. Every value renders as a React text node or inside `<code>`.
- [x] **It only reads.** `run` calls `graph.read` and `storedJsonOf` alone, and LF7 compares the graph and the store before and after. Access is `owner-and-admins` and `kind` is `read`.
- [x] **The point of view** is resolved and answered, and decides nothing, as in the other three reads. The page sends `pov=everyone` (WF16; mutant P7 caught).
- [x] **Races.** `useReadOne` keys its effect on the query string, every read has a `live` guard, and each Try again repeats its own read alone (WF11, WF12). The tier follows `seen` with no new read (WF2). A row the fields answer lacks, after the graph changed between reads, gives that row no fields. The ADR's rule 4 covers the same race for the marks.
- [x] **Security.** `node` must match `KEY_PATTERN`. Every statement only matches and returns.

## House rules check

- [x] Concept Graph API authority is respected.
- [x] No new lint, typecheck or build tooling.
- [x] The assistant's key is never hardcoded, and no Explorer file reads `PovContext`.

## Product-guide adherence

- [x] Copy matches the words file verbatim: TL1 to TL4, TL6, TL7, L1, X127, X128, X129, X247, and FILLS.wordFields from the story. FL14 checks each against the words file at run time, and I compared `explorerWords.js:146-156` with the words file's lines 440-446 and 814-818 myself. TL5, TL8 and TL9 are absent.
- [x] Design-guide patterns.
  - **The tier line** is a `caption` in `--text-body` with its concept semibold, a row of its own, and no hint (`WordFields.jsx:111`, `explorer.css:918-921`).
  - **The field list** is a Card no wider than `--container-prose`, with an `h2.h4` title and a table with no heading row. Each row is a `th scope="row"` and a `td`, with a 1 px `--border-hairline` line between rows and none above the first, and "Not set" in `--text-muted` (`explorer.css:922-967`).
  - **The narrow layout:** rows stack under 1024 px, with the drawing's paddings (`explorer.css:968-984`).
  - **The skeleton rows** follow R3-PhysicsOutside: `aria-hidden`, a 200 px and a 32 px bar 16 px high, and still.
  - **Tokens.** Every colour in the new rules is a semantic token that `explorer-tokens.css` maps for both Light and Dark.
  - **Unchecked by eye.** Nobody has looked at these in a browser (Non-blocking 2).

## The check figures

The story says no test pins a figure from the owner's instance and "the review confirms them there again". I fed the owner's data through the built code, unchanged: `list-node-fields.js`'s own `fieldsOf` and `sectionsOf`, compiled from the file as it stands with one export line appended, and through them `_word.js`'s `fieldsNamed` and `schemaOrder`; then `explorerWord.js`'s `tierOf` and `fieldsOf`, and `namesLine`, as `WordFields.jsx` calls them. `list-node-fields` is not deployed on the instance, so its answer is built from the deployed reads:
- the concepts and keys from `list-node-concepts`;
- the JSON Schema nodes from `list-validation-nodes`;
- each JSON Schema from `describe-concept`'s `schema.document`, checked against the validation node's key;
- the Tapestry JSON from `GET /api/tapestry-key/{key}`;
- `header` from `describe-concept`, which answers for a header and refuses `not-a-concept` for any other node.

The script and its two outputs are in `tmp/explorer-6/review-reads/` (`emulate.js`, `emulate-planning.txt`, `emulate-fresh.txt`).

**Over the planning records** (`tmp/explorer-6/planning-reads/`, read 16:45 to 16:48 UTC), every figure in the story comes out exactly:

| Figure | The built code gives |
|---|---|
| Rover from dog | TL1 with **dog**; slug "rover", breed "goldenRetriever", name "Rover" |
| Rover from word | TL2 with **word**; Name "dog: Rover", Description "Not set"; X128 |
| dog's concept header from concept header | TL1; oNames, oSlugs, oKeys, oTitles, oLabels in mono (oNames `{"singular":"dog","plural":"dogs"}`), then description "Dog is a concept." |
| dog's concept header from word | TL2; Names "dog (singular) · dogs (plural)", Description "Dog is a concept."; X128 |
| tapestry protocol from tapestry | TL2 (no Tapestry JSON, built 5 Dec, so RS5); Name and Description "Not set"; no X129 |
| physics glossary entry's header from concept header | TL2 (no Tapestry JSON, never built, so RS4); Names and Description "Not set"; no X129 |
| the record from relationship | TL2 with **relationship**; Name "superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays", Description "Not set"; X129 with `relationship` and **relationship**; X128 |

**Read again on the instance** (`tmp/explorer-6/review-reads/`, 19:30 to 19:31 UTC, every graph read with `--pov everyone`):
- **Still the same:** Rover from dog, dog's concept header from concept header, and the record from relationship come out exactly as above.
- **Changed, because the instance changed:**
  - All five nodes were rebuilt between 18:58 and 19:02 UTC. Each Tapestry JSON and each `builtAt` now carries those times.
  - tapestry protocol and physics glossary entry's header now hold a Tapestry JSON.
  - Rover and dog's concept header now pass word's JSON Schema. Dog's and concept header's JSON Schemas are unchanged.
- **What the code shows now:**
  - Rover from word: TL1, word's six fields (slug "dog--rover", name "dog: Rover", title "Dog: Rover", description "Not set", wordTypes one item under another, coreMemberOf "Not set").
  - dog's concept header from word: TL1, the same six fields for the header.
  - tapestry protocol from tapestry: TL1, three fields (slug, title, description).
  - physics glossary entry's header from concept header: TL1, its six fields.
- **Each new value is what the story's rules give for the new state.** The record still shows Tier 1 and X129 on the live graph, but none of the five figure nodes now lacks a Tapestry JSON.

## Findings

### Blocking

None.

### Non-blocking

The owner fixes findings before the pull request, so each one below is asked too.

1. **`ui/src/pages/explorer/WordFields.jsx:87` and `:117`: the page's two Deviations are unpinned.** A mutant that shows X129 while the tier line reads TL6, and one that shows X128 while the fields read runs and after it fails, each pass all 16 WF tests. WF11 never looks for X129, and WF12 never looks for X128. The story logs both choices as the Implementers', and the next change to `Rows` or the X128 line could undo either one silently. Asked change: the Tester adds to WF11, for the record seen from relationship with the check held, no X129 under the TL6 rows, then X129 once the mark arrives. The Tester adds to WF12, at Tier 1 (Rover from word), no X128 while the fields read is held or after it fails, then X128 once it lands. Each test fails on the matching mutant (`tmp/explorer-6/review/mutants-page.log`, P4 and P14).
2. **No browser run (`ui/src/pages/explorer/explorer.css:909-995`).** Story 5's Implementation looked at its page in a browser (`tmp/explorer-5/browser/notes.md` in the main checkout). This story's looks are checked only as CSS text (WF15). Nobody has seen the stacked rows at 760 px, the list of values in a cell, the skeleton rows under Name and Description, X128's place under the card, or a long JSON object wrapping, in either theme. Asked change: a browser run on a build served by story 5's `fake-api.js`, extended to answer `list-node-fields` and to hold the check. Cover Rover from dog and from word, dog's concept header from concept header, the record (X129), Max's value forms, a TL6 hold, a TL7 and an X43, in Dark at 1440 px and in Light at 760 px. Notes go in `tmp/explorer-6/browser/notes.md`, and anything that differs from R3-Rover, R3-NarrowRover, R3-WordFails or R3-PhysicsOutside is fixed or recorded.

### Noted, no change asked

- **The story's Planning evidence describes the graph of 16:45 UTC.** Four of its seven figure values no longer hold on the instance, for the reason above. They were true when read, the story dates them, and this review records the change. A line in the pull request's body saying so would save the next reader a false alarm.
- **The narrow layout sets `display: block` on table cells** (`explorer.css:968-978`). Some screen readers have dropped table semantics for such cells, and with them the `th scope="row"` pairing. R3-NarrowRover's own markup, a `th` row then a `td` row, has the same weakness, so this follows the drawing. Worth a VoiceOver pass in the browser run.
- **The fields read compiles every JSON Schema of the word's concepts** with Ajv only to decide whether `fields` is null (`list-node-fields.js:25`), as `check-node` does. On the owner's instance a word has two or three. Measure it with the other reads if the word page ever feels slow.

### Harness friction

1. None new. The scoped gate's one failure is `safe-to-merge-check` behind the stub `curl`, a known cost of the wrapper (ledger row `2026-11-05-suite-probe-reaches-private-container`). The scoped list is still built by hand from the diff (ledger rows `2026-11-21-scoped-gate-lists-built-by-hand` and `2026-11-22-scoped-gate-recipe-lives-in-tmp`).

## Verdict

**PASS**

The diff meets every criterion, the ADR and the plan. Each criterion has tests that fail on the old code, and the mutants show they would catch a wrong tier, a wrong fallback or a missing accessibility attribute. The read only reads, sends and answers the point of view, and moves the catalog, STACK and the CLI skill by exactly one operation each. Every string is the words file's. The built code, fed the owner's data, gives every check figure the story names. The four that differ on today's graph differ because the instance rebuilt those words this evening, and the code gives what the rules ask for the new state. Nothing blocks. The two non-blocking asks, pinning the page's two Deviations and a browser run, go into the same round, since the owner fixes findings before the pull request.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Not done by this Reviewer: the brief for this review allowed no edit but this file and no commit, so the flip goes with the commit of this review.
- [ ] Completion detection: reported in the chat, not in this file.

## Review round 2 (2026-12-12)

**Diff:** `git diff 294a5c5fd..2072f7908`, on top of round 1's diff. One commit, test-only:
- `2072f7908`: two checks added to `test/tapestry-explorer-fields.test.js` (WF11 at `:1204-1213`, WF12 at `:1255-1269`, with the suite's header lines for both), and the test plan's "Amendment at Review round 1" (`6-one-word-its-fields-at-its-tier.test-plan.md:144-149`).

Non-blocking 2's browser run left records and no commit: `tmp/explorer-6/browser/notes.md`, `fake-api.js`, `build.log` and `dist/`. `git diff ea5b4bbe2 2072f7908 -- src ui` is empty, so no production code changed in this round.

**Against:** round 1's two non-blocking findings, the story's Deviations, the test plan, and the drawings R3-Rover, R3-NarrowRover, R3-WordFails and R3-PhysicsOutside.

**Method.** As in round 1, every run went through `tmp/explorer-6/safe/safe-run.sh`, and nothing reached the local stack. I re-ran every one of round 1's page mutants against the new suite myself, not just the two named. The mutant tooling (`tmp/explorer-6/review/mutate-hook.js`, `mutants.js`, `page-mutants.json`) is byte-identical to round 1's copies. `r2-mutants.json`'s two entries are round 1's P4 and P14, unchanged. I read the browser notes and the fake, and checked the build against the code. I have no browser in this session, so the screens themselves rest on the notes.

### Quality gates (run by reviewer, not trusted)

- [x] **The fields suite alone:** 16 passed, 0 failed (`tmp/explorer-6/review/fields-r2.log`). `grep -c safebin:` gives 0.
- [x] **Mutants, all 19 page mutants of round 1** (`tmp/explorer-6/review/mutants-page-r2-review.log`). The suite now catches all 19:
  - P4 (X129 at TL6) fails WF11.
  - P14 (X128 while the fields read runs or after it fails) fails WF12.
  - The other 17 are still caught. P6, P11 and P18 now also fail one of the new checks.
  - This matches the coordinator's `tmp/explorer-6/review/mutants-r2.log`.
- [ ] **Scoped gate, run `20261212T194947Z-81153-7901`.** `gate:status` reads: `20261212T194947Z-81153-7901 [explorer-6-review-r2] started 2026-12-12T19:49:47.921Z on 2072f790 — FAIL, exit 1, 215 passed, 2 failed, 1 skipped, 9/9 suites; failed: harness-lint`.
  - **The list:** the changed suite and its neighbours, and the suites that scan every test file or harness document. That is `tapestry-explorer-fields` 16/0, `-fields-lib` 14/0, `-word` 18/0, `-word-lib` 27/0, `-wiring` 11/0, `gate-result-record` 34/0, `stack-free-npm-test` 6/0/1, `ledger-row-ids` 6/0 and `harness-lint` 83/2. Round 1's full list ran on `ea5b4bbe2`. Since then only one test file and the plan changed, so the operations entries were not run again.
  - **The two failures** are `harness-lint`'s two real-repo checks, in a full clone and in a shallow one. Both report one violation, and `scripts/harness-lint.sh` names it: `L1 … review … is PASS-final but story status is 'Approved'`. Round 1's commit `294a5c5fd` recorded the PASS but, under that round's brief, not the story's flip. The flip below clears it (see the next item). The `safebin:` count is 0.
- [x] **harness-lint after the flip:**
  - `scripts/harness-lint.sh` reads `harness-lint: clean (0 violations)` in the working tree.
  - The suite (`tmp/explorer-6/review/harness-lint-r2-after-flip.log`) passes 84 and fails 1. The one is the shallow-clone check, which clones the committed tree and so still sees round 1's commit. It clears when the commit carrying this section and the flip lands.

### Round 1's findings

| Finding | Result |
|---|---|
| Non-blocking 1: the page's two Deviations unpinned (`WordFields.jsx:87`, `:117`) | **Resolved.** WF11 now opens the record seen from relationship with its check held. At TL6 it reads Name and Description over three skeleton rows with no X129 (`pageWrong` without `x129` asserts its absence). It releases the check and asserts TL2 with X129 under the rows and X128 after the card. WF12 now opens Rover seen from word, Tier 1. With the fields read held, it asserts TL2, the reading caption over three skeletons and no X128. Then it asserts the Tier 1 rows with X128 under the card. With the read failing (500), it asserts no X128. Each mutant now fails exactly the test that names its Deviation, and the plan's Amendment says so accurately. |
| Non-blocking 2: no browser run (`explorer.css:909-995`) | **Resolved, on the notes' evidence.** The run covered every case I asked for, plus blank word (X247), Biscuit, grocery list (TL4), the unusable-schema word (TL3) and tapestry protocol with no Tapestry JSON. It covered the four states: slow marks on the record matching R3-PhysicsOutside, failed marks (TL7, X36), a slow fields read, and a failed fields read whose Try again repeats that read alone. It ran in Dark at 1440 px and in Light at 760 px. At 760 px each label stands over its value, and nothing runs past the 760 px page, a 104-character value and a 76-character field name included. "Not set" is `rgb(102,112,127)` on white, which works out to about 5.0:1. The notes report nothing that differs from the drawings. I checked the evidence I could check: the build (`build.log`, exit 0) holds story 6's code, its stylesheet holds the `max-width: 1023px` rule for `explorer-field-list`, and no production file changed after `ea5b4bbe2`, so the build is the reviewed code. `fake-api.js` is story 5's server plus the `list-node-fields` route and story 6's cases. It only listens on 127.0.0.1 and opens no outbound request, and its answer has the read's shape. The temporary `launch.json` entry is gone. |
| Noted: the narrow layout's `display: block` cells | Partly checked. In Chromium's accessibility tree the table keeps its table role at 760 px, every label is `th scope="row"`, and there is one status region after the card's title and one on the tier line. The tool shows no row or cell roles at either width, so how VoiceOver in Safari reads the stacked rows is still unchecked. It stays noted, with no change asked, since R3-NarrowRover's own markup has the same weakness. |

### Blocking

None.

### Non-blocking

None.

### Noted, no change asked

- **The fake's grocery list and odd word show X129**, because the fake's Tapestry JSON for each lacks the section of its concept: `note` and `sampler`. That is the story's rule, X129 at either tier whenever a held Tapestry JSON lacks the section. The suite's fixtures hold those sections, which is why WF10 sees no X129.
- **Round 1's PASS left the tree failing harness-lint L1** until this round's flip, because round 1's brief withheld the Status flip that workflow 5 puts in the PASS commit. The flip and this round's section belong in one commit.

### Harness friction

1. None new. The L1 failure is the harness working as meant: it caught a PASS committed without its story flip.

### Verdict (round 2)

**PASS.** Both of round 1's non-blocking findings are resolved, and nothing new blocks.
- The two Deviations now each have a test, and that test fails on its mutant. All 19 page mutants are caught.
- The browser run covers the asked cases and states, in both themes and at both widths, on a build of the reviewed code served by a fake that reaches no instance, and it found nothing to change.
- No production code changed in this round.
- The only red check, harness-lint L1, is cleared by flipping the story to Done in the same commit as this section.

### On PASS (round 2)

- [x] Story `**Status:**` flipped to `Done` in place (`engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md:3`). Nothing else edited, and no commit: the coordinator commits this section and the flip together.
- [ ] Completion detection: reported in the chat, not in this file.
