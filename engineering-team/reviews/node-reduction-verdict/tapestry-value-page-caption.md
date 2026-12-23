# Review: the caption on *tapestry value*'s Elements tab (a fix after story 2 reached staging)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-23
**Diff:** `git diff 918b0814b...9a3dcb0e6`, three commits: `edd228741` (test), `7165623ab` (fix), `9a3dcb0e6` (records). Round 2: `7e9de4a10`.
**Checked against:** story `node-reduction-verdict` #2 ("After staging", "Evidence"), ADR 0002 Decision 8, the test plan's "After staging". A bug may skip Architecture, so there is no new ADR.

## Quality gates (run by reviewer)

- [ ] `npm test`: **not run, on purpose.** This Mac's local instance holds live data. CI runs the full gate on the pull request, so there is no `gate:status` line to quote.
- [x] Through the safe wrapper: `tapestry-explorer-marks`, 23 passed. Eleven more passed: `check-elements` (21), and the Explorer's `concept`, `new-element`, `non-word-lib`, `delete-node`, `three-states`, `trail`, `wiring`, `rename-delete-concept`, `table` and `nodes-lib`.
- [x] The red run is as recorded. The new suite over `918b0814b`'s two files: 22 passed, 1 failed (MK23, at the request the page didn't send).
- [x] `git diff --check` and `scripts/harness-lint.sh`: clean.

## The behaviour

Run in a copy, with extra cases added to the suite:

- [x] **Value nodes alone:** one request for the concept's own key, then X110, two headings and no choice row. 450 of them, over three pages of the list, still send one, also when opened at page 7. A value that looks like a UUID changes nothing.
- [x] **Words alone, a mix, no elements:** as before. An empty concept sends nothing (MK13).
- [x] **A failure, then "Try again":** one more request, then X110. A failed read of the list, tried again, ends right too.
- [x] **401 and 403** go to the gate.
- [x] **Moving to another concept with a request out:** the late answer changes nothing there.
- [x] **The new array on each render** causes no loop. `useMarks` compares the keys as text.
- [x] **The server takes the key.** `list-concepts`, which opens the page, and `check-elements` use the same key pattern and the same lookup, so a page can't open under a key `check-elements` refuses. CE5 covers a concept's own header among the keys.
- [x] **The live concept will read X110.** The file *tapestry value* was imported from has no `JSONSchema` label and no `IS_THE_JSON_SCHEMA_FOR`, which is what the operation looks for.

## Would the tests catch a wrong fix?

Fifteen faults, each in its own copy. MK23 caught eight that MK1 to MK21 miss: the old line; "Checking…" shown; the effect following the list and not its text; a wrong key; X110 whatever the answer; a hidden failure; and value keys handed on from the screen or sent with the rest (the last also by MK22). Older tests caught three more: asking too early, asking beside a mix's words, and a dead "Try again". Four went unnoticed; see Non-blocking 4.

## The records

True where I could check them: the merge commit and its time, the CI and deploy runs, 92 then 93 operations, the bundle names, the change entry, the counts of Atoms and values, the word before and after, both JSON Schemas, the second run and the refused delete.

**Not verified,** since no saved output was found: the backup's id and its 62 seconds, the graph's totals after the write, the `check-brain` result, the smoke test's status codes, what Chrome showed, and the owner's quoted words. The fix has been seen in a browser since, from a local build (Round 2), and on no instance yet.

## Findings

### Blocking
None.

### Non-blocking
1. **`ui/src/pages/explorer/ElementsTable.jsx:279`**: until the answer comes, and for as long as a failure stands, the tab still says "The words that belong to…" over value nodes. ADR tapestry-explorer-read/0007 Decision 4 has the caption stand until the first answer, so this is by design. *tapestry value* with no elements yet reads the same. The story could say so.
2. **`ui/src/pages/explorer/useMarks.js:23`**: the comment says the keys are "the concept's own when every row is a value node". That holds for the Elements tab only. The table on a set's page (`WordPartBlock.jsx:59`) sends none then.
3. **`ui/src/pages/explorer/useMarks.js:61`**, older than this diff: after the marks fail, a new read of the list leaves the failure strip up for good, and "Try again" does nothing. I saw it with a test button that calls `read.retry`, as the form does after making an element. Reloading clears it. It deserves its own fix.
4. **`test/tapestry-explorer-marks.test.js:1905`**, three gaps, each right in the code today. No test has a 401 or 403 with value nodes alone. None opens such a page at an address with a mark choice: without `|| unasked` (`ElementsTable.jsx:130`) its table is empty while the request is out. And the fake's value nodes carry no `kind`, which the real read gives; other suites cover that. The fourth unnoticed fault changes nothing a reader sees.
5. **Two older lines are out of date:** `audits/node-reduction-verdict/book.md:21` says story 2 is "still to be planned", and `tapestry-explorer-design-words.md:1806` says no real concept lacks a JSON Schema.

### Harness friction
None.

## Round 2

`git diff 9a3dcb0e6..7e9de4a10`: the five points, answered. In `ui/` only a comment changes. Through the safe wrapper: the marks suite, 23 passed, and five suites that read the words guide (`nodes-lib`, `lib`, `concept-lib`, `word-lib`, `reduction-lib`). `harness-lint` is clean, and the red run over `918b0814b` is still 22 passed, 1 failed.

1. **The story: true.** An empty concept keeps the old sentence, and so does a failure. The browser look's server log shows *tapestry value*, *atom* and *external source* read, and one check failed and then asked again. The request for *tapestry value*'s own key shows the build held the fix. The log can't show the widths, the 30 words' marks or what was on screen.
2. **The comment: true.**
3. **The ledger row: true,** and `whats-open.sh` lists it. I saw the bug again with one request and with three: the marks arrive, the strip stays, and "Try again" sends nothing. The fix it suggests works in a copy, and the suite still passes.
4. **The tests: the gaps are closed.** I ran all fifteen faults again. The 401 or 403 dropped, and `|| unasked` removed: MK23 catches each. The read's `kind` ignored: MK22 and MK23. The one still unnoticed changes nothing a reader sees. Value nodes with no `kind` are no longer in this suite, and CG20b, LP-U1b, PP1b, WP18 and WP19 still cover them.
5. **`book.md` and the words guide: true.**

**One nit, not blocking:** the test plan (`2-create-a-words-atoms.test-plan.md:166`) says a mark choice in the address "settles away once answered". The choice goes at once, before the answer; it is the marks sort that waits for it.

## Verdict
**PASS**, in both rounds.

The story is already Done, so its status doesn't change.
