# Review: Story 1 — `remove-from-concept` says first what a take-out would take: `dryRun`

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 8bc7ad8de..HEAD` (HEAD 2bbf4272c): three commits on `A12.16.a-remove-from-concept-dry-run`, d2c6286ba (failing tests and test plan), bcc22f036 (RD9's pattern), 2bbf4272c (implementation)
**Story:** `engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.md` · **ADR:** `engineering-team/decisions/concept-sets-workspace/0001-remove-from-concept-dry-run.md` · **Test plan:** `engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.test-plan.md`

## Quality gates (run by reviewer, not trusted)

On this Mac the whole-suite `npm test` writes to a live personal instance, so it was not run. A scoped gate stood in. Every run went through the safe wrapper, with curl and docker stubbed first on PATH, a dead-port Neo4j conf, and dead endpoints. No run printed a `safebin:` line, so no suite tried to reach curl or docker.

- [x] Scoped gate (`tmp/ste4/gate-entries.js`, `GATE_JOBS=6`): the whole `operations` expansion, plus `mcp-server`, `external-cli`, `llms-txt` and `harness-lint`. Its `gate:status` line:

  `20261220T175913Z-91313-fd94 [review-cs1-dryrun] started 2026-12-20T17:59:13.513Z on 2bbf4272 — FAIL, exit 1, 4172 passed, 35 failed, 36 skipped, 274/274 suites; failed: mcp-server · …/tmp/gate-runs/20261220T175913Z-91313-fd94.json`

  The record shows commit 2bbf4272c and a clean tree (`dirty: false`).
  - **The 35 failures are all in `mcp-server`, and all come from the environment.** This worktree has no `clients/mcp/node_modules`:
    - 30 say `clients/mcp/node_modules is missing (@modelcontextprotocol/client not installed)`;
    - S5, W2 and N4 fail on `ERR_MODULE_NOT_FOUND` for `@modelcontextprotocol/server`;
    - A1 and A2 then find 0 requests and 0 sign-ins, because no server ever started.

    The suite's 15 cases that need no install pass, N2 among them (the MCP instructions are generated from SKILL.md at run time), and so do W5, U1 to U3 and A3. `remove-from-concept` is never offered over MCP anyway (`clients/mcp/src/mapping.js:16`).
  - **The 36 skips are expected.** Three suites that need the live stack skip whole: `export/nostr-live` (6), `import/nostr-live` (6) and `lifecycle/seed-firmware-live` (4). The rest are 4 in `lifecycle/shared-keys` and 16 in `llms-txt`.
  - **Every other suite passes**, the story's included: `write-path-rolled-back` 7/7, `write-path` 13/13, `write-path-after-commit` 8/8, `external-cli` 69/69, `harness-lint` 85/85.
- [x] The test plan's three suites, each run alone:
  - `test/operations/graph/remove-from-concept-dry-run.test.js`: 12 passed, 0 failed, 0 skipped.
  - `test/operations/write-path-rolled-back.test.js`: 7 passed, 0 failed, 0 skipped.
  - `test/operations/graph/remove-from-concept.test.js`: 36 passed, 0 failed, 0 skipped (AC5's unchanged suite).
- [x] A throwaway check of the dry notes (my own script in the scratchpad, not committed). It printed the dry and real notes for RD2's eight take-outs, so I could compare each dry note with ADR Decision 4 (see Test coverage).
- [ ] `npm run test:playwright`: not applicable. No UI changed.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| AC | Evidence |
|---|---|
| AC1: a dry run lists each link, the concepts left and stayed in, says it is a dry run and nothing changed, leaves the graph unchanged, records no entry, `change: null` | RD1 (`remove-from-concept-dry-run.test.js:153`). The take-out from show beagles lists both links: the set's own, and the one from `innerShow`, the set below it. `left` is empty and `concepts` holds beagle. The note starts `Nothing changed: a dry run.` and `change` is null. Afterwards the graph and the entry count are as they began, and a second dry run answers the same. |
| AC2: the take-out afterwards takes exactly the listed links, and answers the same but for outcome, note and change; never `already-removed` | RD2 (`:207`) over eight take-outs: a set and a set below, a section and a z, two concepts left through a set, the owner's claim beside, a cached node, the marks' copies, a JSON in the store, firmware's own element. It compares every other field after sorting, and checks the real call answers `removed`. The `marks` take-out confirms `copies` isn't empty, so the copies comparison means something. |
| AC3: leaving the concept is named in `left` and not in `concepts`; a set take-out where the concept still reaches the node keeps it | RD3 (`:225`): `shared-set` leaves dog and pet and keeps beagle; `set-inner` keeps beagle; `two-home` leaves pet. |
| AC4: every refusal is the same with `dryRun`; `already-removed` with it too; whatever the safety switch does, the dry run does the same | RD4 (`:283`) sends all 13 refusals (12 from the operation, plus the guard's `last-concept`) both ways and compares status, code, words, `rule` and `input`. Two dry runs whose concept or set doesn't reach the node answer `already-removed`. `dryRun: "yes"` is 400 `invalid-input`. Nothing changed and nothing was signed. RD5 (`:302`) covers the re-check's `last-concept` after the deletes, RD6 (`:315`) `not-installed`, and RD7 (`:326`) `protected-concept` for an admin, with and without a ruling, and on unmarking. The safety switch holds by construction: the dry run runs step 6 itself. A file-level three-way merge with `origin/A12.15.b-safety-switch` merges remove-from-concept.js cleanly, with `FS.firmwareLocked()` at step 6 and the dry run's step 10 side by side. |
| AC5: without `dryRun`, or with `dryRun: false`, unchanged | RD8 (`:237`): `dryRun: false` takes out and records its entry. `remove-from-concept.test.js` passes 36 of 36. |
| AC6: declared and documented; `--dryRun true` | RD10 (`:375`): the listed declaration has `dryRun` as an optional boolean and `would-remove` in the outcome enum, the description says to call with `dryRun: true` first, and `/docs` takes `dryRun`. RD11 (`:396`): the catalog's §2 row (`docs/GRAPH_OPERATIONS_CATALOG.md:151`) and the skill's Remove line (`clients/cli/skill/SKILL.md:262`). RD12 (`:406`): the command takes `--dryRun true` and answers `would-remove` with `change: null`. |

## ADR adherence

- [x] Files changed match the ADR's implementation notes.
- [x] Layering / module boundaries respected.
- [x] No new dependencies the ADR didn't authorize.

Each decision against the code:

- **Decision 1 (the input).** `remove-from-concept.js:63` matches the ADR's declaration character for character. `const dryRun = inputs.dryRun === true` is at `:97`. `repeatKey` is unchanged (`:90`).
- **Decision 2 (steps 1 to 9 as today).** The diff touches nothing between `:99` and `:221`.
  - Both `already-removed` returns (`:122`, `:159`) still go out without `dryRun`, so the path commits them as before. The only writes before them are the locks, which set a property and clear it again (`_sets.js:302-305`), as today.
  - The ADR asked that the requires and step 6's firmware check be left alone, because A12.15.b edits both. They are untouched: requires at `:20-29`, step 6 at `:130-132`.
- **Decision 3 (the write path).**
  - `RolledBack` is a plain class carrying `data` (`write.js:56-58`), exported at `:143`.
  - `writeStep` throws it only after the changes' names are checked (`:125-127`) and after the protected judgement (`:129-133`), and before `recordChange` (`:139`).
  - Inside a batch it throws the Decision's `Error` instead (`:136`).
  - `applyWrite` catches `RolledBack` from either attempt (`:63-74`). A `RolledBack` has no `code`, so the inner VANISHED catch rethrows it rather than running the write again. It returns `e.data` with no `afterCommit`.
  - The header's numbered list gains step 7, citing the ADR (`:17-21`).
  - The rollback relies on throwing a non-Error value out of `executeWrite` (`graph.js:8-10`), which `adopt` (`_adopt.js:42`, `:284`) has done in production since 2026-12-09.
- **Decision 4 (`would-remove`).** Step 10 builds the answer once (`:240-251`). A dry run returns it with outcome `would-remove`, a new note, and `dryRun: true` (`:252-259`). The path then sets `change: null`.
  - The note opens exactly as the ADR words it, and adds the `left` clause only when `left` isn't empty.
  - Its beside, letters and cache sentences are in the conditional, and it leaves out the change-entry sentence. The throwaway run confirmed all of this on all eight take-outs.
  - The cache sentence reads "after the take-out readers of the cache, such as the node's JSON page, may see the old JSON until cache rebuild (to come)". The ADR quotes it without the inserted phrase, which is the same sense, so this is not a deviation.
- **Decision 5 (schema and words).**
  - The outcome's enum and description are at `:71`.
  - "or would" is added to `links`, `left`, `concepts`, `copies`, `letterOutOfDate`, `cacheOutOfDate` and `note` (`:76-83`).
  - The new description paragraph (`:54`) matches the ADR word for word.
- **Decision 6 (without `dryRun`).** It returns `{ data, changes }` exactly as before (`:252`). RD8 and RM1 to RM47 pass.
- **Implementation notes.**
  - The catalog row names `dryRun?`, `would-remove` and ADR concept-sets-workspace/0001 (`:151`).
  - The skill's Remove line says what the dry run answers (`SKILL.md:262`).
  - There is no client change. `/docs` and the CLI follow from the declaration.
- **Nothing else calls the new code paths.**
  - No other operation's apply returns a top-level `dryRun: true`; `adopt` still throws its own `Answer`.
  - Nothing calls remove-from-concept's `apply` internally.
  - It is not a batch step kind.
  - No helper on its path queues `afterAnswer` work, or writes outside `tx`: `F.writeCopies` and `F.mapNodes` write through `tx`, and the store is only read.

**Deviations from the ADR: none found.**

**A12.15.b coordination.** As the ADR expects, the catalog conflicts at merge. The conflict hunk is two rows, though, not one: A12.15.b also edits the adjacent `move-element` row, which this branch leaves alone. remove-from-concept.js, write.js and SKILL.md merge cleanly.

## Test coverage and quality

- **The two new suites test behavior.** Both run the real catalog over the graph fake (RD7 on the Cypher engine). Each negative check sits beside a "the path under test ran" check that proves it can fail.
- **The write path is tested on its own.** WR1 to WR7 cover it with a fixture write: rollback, no entry, no `afterCommit`, still name-checked, guard first, the command too, the exported class, and the batch `Error`.
- **The RD9 change (bcc22f036) keeps the test's intent, and fixes it.**
  - The original assertion matched `/GraphChange/` anywhere in the dry run's statements. The take-out's own delete names `GraphChange` to skip one: `WHERE NOT a:GraphChange AND NOT b:GraphChange` (`remove-from-concept.js:38`), and `writeCopies` and the lock do the same. So no correct implementation could pass it.
  - The new pattern, `ENTRY` (`remove-from-concept-dry-run.test.js:67`), matches `CREATE (c:GraphChange`, which is the only entry-creating statement in `src/` (`changes.js:219`).
  - The positive check on the take-out's own transaction (`:371`) proves the pattern finds a real entry, so the negative check (`:370`) isn't vacuous.
  - The state-level checks in RD1, RD4 and RD7 still hold independently.
  - So this narrows a test that could never pass. It doesn't weaken it.
- **No test turns the firmware safety switch off.** Neither suite names `safety`, `firmwareLocked` or `firmware-safety`, except RD's header comment saying it doesn't. A12.15.b's switch defaults to on, so RD4's `fw-file` holds on both branches.
- **One gap: the note's wording.** Only the note's first words are asserted (`DRY_NOTE`, `:63`, checked at `:161` and `:216`). See non-blocking finding 1.

## Concept-graph integrity

- [x] Handles are in `kind:pubkey:slug` form. No handles changed. The test fixtures use the helpers' own test pubkeys.
- [x] Firmware reinstall called out if concept definitions changed. None changed, and ADR Consequences says "No".
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable: no concept work.

## Things tests can't catch

- [x] No secrets in committed files. The added lines have no keys, no `nsec`, and no SBA literal.
- [x] No leftover debug logging or `console.log`.
- [x] No commented-out code.
- [x] Error paths and edge cases handled where it matters. A `RolledBack` from the second (VANISHED-retry) attempt is caught too, and a dry run inside a batch fails loudly instead of rolling back the whole batch.
- [x] Concurrency / race conditions considered. A dry run holds the take-out's node and header locks until it rolls back, which the ADR records and the declaration says. The re-check's race is covered by RD5.
- [x] Security: input validation at boundaries, no obvious injection vectors. `dryRun` is schema-checked (`"yes"` is refused), access is unchanged (`owner-and-admins`), and an admin's dry run is judged against protected concepts like the write (RD7).

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling without an ADR.
- [x] The SBA pubkey is not hardcoded anywhere in the diff.

## Product-guide adherence *(when the story traces to a PRD)*

Not applicable. The book is acceptance-frame, with no PRD, and this story has no UI.

## Findings

### Blocking

None.

### Non-blocking

1. **`test/operations/graph/remove-from-concept-dry-run.test.js:161`, `:216`: only the note's opening is asserted.**
   - Decision 4's other parts go unchecked: the `left` clause, the beside sentence, "would still state", the cache sentence, and the change-entry sentence being left out. I confirmed by a throwaway run that each is right on all eight take-outs, but a later edit could drift unseen.
   - Optional improvement: in RD2, assert that `two-home`'s note has `, and takes the node out of each concept in left` and `set-inner`'s doesn't; that `peer`'s says `would be left as it is`; that `pair`'s says `after the take-out`; and that no dry note says `change entry`.
2. **bcc22f036: RD9's change isn't recorded.**
   - The story has no `## Deviations` line, and the test plan still reads as if RD9 had always used its current pattern. The Implementer role says a wrong test goes back to the Tester. The change is in a commit of its own, marked as a test commit, but no record says who made it or why.
   - The change itself is sound (see Test coverage).
   - Optional improvement: add one line to the test plan's Verification saying RD9's pattern went from `/GraphChange/` to the entry's own `CREATE`, and why.
3. **`src/operations/catalog/graph/remove-from-concept.js:66`: `result.description` still describes only a real call.** It says "whether this call took the membership out … the change entry this call recorded". Decision 5 didn't list it, so this is not a deviation, and the outcome's enum and description (`:71`) already name `would-remove`. Optional improvement: add "or, for a dry run, would" there too.
4. **`docs/GRAPH_OPERATIONS_CATALOG.md:151`: the merge conflict with A12.15.b is two rows, not one.** ADR Consequences says "one line of the table", but A12.15.b also edits the adjacent `move-element` row. Whichever branch merges second must keep A12.15.b's `move-element` row whole, and combine both edits to the `remove-from-concept` row: this branch's `dryRun?` and `would-remove` words, and A12.15.b's safety-switch words. This is a note for the merger, not a change to this branch.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*

1. None new. The full `npm test` can't run safely on this Mac, and this worktree lacks `clients/mcp/node_modules`. Both are known environment limits, handled above with the scoped gate and the environment-limited reading of `mcp-server`.

## Verdict

**PASS**

The diff meets AC1 to AC6, follows ADR 0001's Decisions 1 to 6 and its implementation notes with no deviation, and leaves A12.15.b's two code spots untouched. The story's suites pass, and the only failures in the scoped gate are `mcp-server`'s, all from the missing `clients/mcp/node_modules`. The four findings above are non-blocking.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place, and its `- Review:` link filled in, in this review's commit (made by the session that ran the review).
- [x] Completion detection performed: the book (`engineering-team/audits/concept-sets-workspace/book.md`) is not complete. This is story 1 of seven, and most of its acceptance frame isn't built, so there is no offer to close it.
