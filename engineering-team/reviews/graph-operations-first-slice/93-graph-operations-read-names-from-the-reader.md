# Review: Story 93, graph operations read names from the reader

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff beeaf7dc8..7c445beee` (four commits: design `458d48315`, failing tests `17202a615`, code `5e31e8a39`, fix-up `7c445beee`).

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here. The builder's run of the gate: 2417 passed, 0 failed, 20 skipped.
- [x] `test/operations/graph/names-from-reader.test.js`: 13 passed. `graph-fake.test.js`: 35. `firmware-files-readers.test.js`: 4. `lifecycle/status-firmware.test.js`: 16. `installed-firmware.test.js`: 26. `installed-firmware-readers.test.js`: 7. `test/operations/walk.test.js`: 11.
- [x] `test/operations.test.js`'s own 50 tests, run with `{ discovered: 'separately' }`: 50 passed, L6 among them.
- [x] Graph suites the diff's helpers feed: `create-set` 35, `update-concept` 13, `delete-concept` 57, `unenumerate` 17, `list-misfits-whole-graph` 33. All passed.
- [x] The reviewer read story 93, ADR 0093's six decisions, the test plan, the whole diff, `src/lib/installedFirmware.js`, `src/operations/http.js`, `src/operations/files.js` and the callers of the changed helpers outside the catalog.
- [x] 53 mutations, one at a time, each file restored by `git checkout -- <file>` and `git status` checked clean before the next: 44 killed, 9 survived (findings 1, 2, 4 and 5; Left 3 and 4).
- [x] Three probes outside the suites: every operation of the four groups called over a dead Neo4j with and without the load (finding 3); the body stream held and released four ways (finding 4); what firmware made, compared between the merge base and the head in three states of the reader (Decision 3, below).
- [x] No protected path is in the diff: nothing under `src/firmware/`, `firmware/`, `src/operations/rules/`, and neither `docs/GRAPH_RULES.md`, `lifecycle/_seed.js` nor `src/operations/write.js`.
- [x] No person's name and no task id in any added line or commit message.
- [x] `~/.tapestry` doesn't exist after the runs.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1, AC2. The six helper files take names from the reader's `rel()` and addresses from its `conceptAddress`. `_schemas.js` and `_allMisfits.js` change by one require line and one call site each, and nothing else.
- [x] AC3 and Decision 3, by probe. `isFirmware` over the manifest's 41 slugs, `firmwareHeadersIn` over all 41 headers, `firmwareNodeAddresses`, `isFirmwareNode`, `firmwareElements` (88), `firmwareLinks` and `firmwareMemberships` were hashed at the merge base and at the head, each with no load, after a load of a seeded firmware with its list, and after a load of a graph that renames three relationship types. All seven answers are the same in all six runs. At the head `rel()` followed the renamed graph and the seven answers did not move. Mutations K3, K4 and K5, which send either lookup to the reader, are killed by GN5 and GN6.
- [x] AC4, as code. `callOperation` loads after `checkInputs`, inside the `try`, for graph, rules, import and export. Lifecycle is left out, and L6 shows lifecycle status answering 200 over a dead Neo4j with no call to `ensure`. The tests of the order and of a failed load are weaker than they read (findings 1 and 2), and one answer changed that the ADR doesn't name (finding 3).
- [x] AC5. The fake runs F1 and F2 and GF1 checks its rows against the Cypher engine's over four states.
- [x] AC6, for the schema type. GN10 renames one type only (finding 5).
- [x] AC7, AC8. GN11 and GN12 run with an empty firmware folder, and the list test stands at 19.
- [x] Decision 2. Every slug the code passes to `firmwareUuid` or `conceptAddress` is a kernel slug. `supersetsOf` is called with `['property']` and `FIRMWARE_SLUGS` only.

## Findings

### Blocking

None.

### Non-blocking

1. **GN7 doesn't show that the load comes after the input check.** Mutation A6 moves the load above `checkInputs` and every test passes. GN7 sends the two refused walks and the two good ones in one run and asserts that the log starts with F1 and F2 and holds them once. With the load first, the refused walk loads, the log starts the same way, and the good walks find the snapshot fresh. **Fix:** give the two refused walks a run of their own with `firmwareLoad: 'through-graph'` and assert `reader.ensureCalls === 0` and an empty log.

2. **No test tells a failed load from the walk's own failed read.** Mutation A5 swallows the load's error (`loadReader(...).catch(() => {})`) and survives. In GN8a the graph fails every statement, so the walk fails at its own first read with the same 500 and the same text. **Fix:** a graph that fails its first statement only (F1), then answers. The walk must answer 500 `failed` and run no statement of its own.

3. **Four operations answer differently when Neo4j is down, and the ADR says none does.** Decision 1 says a failed load fails the operation "as its own first read would". Four operations refuse on their inputs inside `run`, before any read: `export nostr` (`no-scope`), `import nostr` (`no-source`), `graph adopt` (`no-source`) and `graph list-elements` (`concept-or-set`). Called with nothing over a dead Neo4j they answered 400 with that code before; they now answer 500 `failed` with the driver's message. The other 43 answers of the probe are the same. With Neo4j up the same four calls now pay for a load they didn't need. The new answer is an honest one for an instance whose graph is down, so the code can stay. **Fix:** say it in Decision 1, name the four, and pin one of them in a test so the next change to the order is seen.

4. **`loadReader`'s hold is sound for a reader that uses `for await`, and has two edges.** The probe held a `limitStream` body as `loadReader` does. A body that passes its limit during the hold: a `for await` afterwards throws `too-large`, so the refusal isn't lost. A body of 500,000 bytes within its limit: all bytes arrive after the hold, and backpressure pauses the client meanwhile. A client that disconnects during the load destroys the stream with its error, and the reader meets it the same way. The edges:
   - A reader that attaches `data`, `end` and `error` listeners after an error was held gets none of them and waits for ever. Nothing reads a body that way today.
   - When the load itself fails, the hold comes off, nobody reads the body, and a later `too-large` has no listener: the probe got an `uncaughtException`. This needs a limit under the stream's buffers (about 32 KB), since an unread body stops at backpressure. The same was true before this story of any operation that throws before it reads its body.
   - Mutations A9 and X1 (the hold never removed, or removed only when the load succeeds) survive.

   No operation of the four groups declares a file body. The only one is `lifecycle upload-backup`, which never loads. So the hold runs for fixture operations only, and the comment should say so. **Fix:** put one permanent no-op `error` listener on the stream where `http.js` makes it, and drop the hold and release in `loadReader`. A destroyed stream keeps its error for `for await` and `pipeline`, so the operation still meets it, and a body nobody reads can no longer stop the process. Add a test with a small limit and a load that fails.

5. **GN10 covers the schema type only.** Mutations S1 and W1 hard-code the three class-thread names in `_sets.js`'s `aliases()` and `_walk.js`'s `types()` and survive: GN1 compares them with the kernel's names, which are the same, and GN10 renames `CORE_NODE_JSON_SCHEMA` alone. **Fix:** in GN10 also rename `CLASS_THREAD_TERMINATION` and assert that `_sets.js`'s and `_walk.js`'s maps name it after the load.

6. **The helpers have callers that never load, and the ADR names only lifecycle.** `src/lib/derivers/schema-verdicts.js` calls `_fields.js` and `_schemas.js`, and it is reached from `src/lib/tapestry-derive.js` and from routes outside `callOperation`. There the reader answers the kernel's names until some operation in the process has loaded, and the last snapshot after that, however old. Today both are the names the files gave, so nothing changes. **Fix:** one sentence in Decision 1 beside the one on lifecycle.

7. **Only `graph walk` is shown loading through the graph.** L6 reads `READS_FIRMWARE`'s members from the source text. No write and no operation of rules, import or export runs with `firmwareLoad: 'through-graph'`, and the harness's own read hides the load everywhere else. **Fix:** one through-graph run of a write (`graph create-set` will do) asserting F1 and F2 come before the transaction opens, and one read each from rules and export.

8. **The ADR's size for F2 is stale.** It says about 100 KB. Story 80 measured the installed list's json at 409,030 characters. A CLI run inside the instance is a new process, so every graph, rules, import or export command pays F1 and F2 once. **Fix:** correct the number and add the CLI's cost to Decision 1's consequences.

### Left

1. **FS5 asks `word` in place of `dog`.** Right. The test called `supersetsOf` with a slug no code passes; the guard is called with kernel slugs only. Status still counts `dog` in FS4, and `firmwareHeadersIn` still answers it from the manifest (GN5).
2. **GN7 identifies F1 and F2 by text.** Acceptable. The two texts come from the reader itself at run time, cut as the fake's log cuts them, so a reworded statement follows. Finding 1 is about what GN7 asserts with them.
3. **GN1, GN5 and GN6 passed before the code.** GN5 and GN6 state Decision 3, which must hold before the code and after it, and they kill K3, K4 and K5. GN1 passes before and after because the names are equal; GN2, GN9 and GN10 are the tests that show the switch.
4. **The fakes.** H3 (the harness's quiet read answering no rows whatever the graph) survives the two suites it was run against. T1 and T2 (`externalCliServer.js`'s replacement passing the real read, or doing nothing) survive three agent-through-CLI suites. The replacements are there for suites that count statements; no finding. The preload for X2 and `external-cli`'s `internal()` make `ensure` a no-op for fixture operations that read nothing, which hides nothing those tests are about.
5. **Cost per call.** One load per process every five seconds, shared by calls that arrive together. A failed load isn't kept, so each call over a dead Neo4j tries again; the probe's later calls failed in about 1 ms each.

## Mutations

53 run, 44 killed, 9 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `index.js`: `READS_FIRMWARE`, the call, `loadReader` | A1 to A11, X1, X2 | 13 | 9 | A5, A6, A9, X1 |
| `_concepts.js`: `rel`, `firmwareUuid`, `manifestUuid`, `isFirmware`, `firmwareHeadersIn`, `supersetsOf` | K1 to K6 | 6 | 6 | |
| `_fields.js`, `_sets.js`, `_walk.js` | F1 to F3, S1 to S4, W1 to W3 | 10 | 8 | S1, W1 |
| `_schemas.js`, `_allMisfits.js` | C1 to C3, M1, M2 | 5 | 5 | |
| `_elements.js`, `_memberships.js`, `create-set.js` | E1 to E4, B1, B2, D1, D2 | 8 | 8 | |
| Test helpers: harness, graph fake, suite env, CLI server | H1 to H6, R1, R2, G1, T1, T2 | 11 | 8 | H3, T1, T2 |

Survivors by finding: A6 is finding 1. A5 is finding 2. A9 and X1 are finding 4. S1 and W1 are finding 5. H3, T1 and T2 are Left 4.

## Verdict

**PASS WITH FIXES**

The code does what the story and the six decisions say, and Decision 3 holds by probe. Findings 1 and 2 are two tests for AC4, to add before the merge. Finding 4 is a smaller change in `http.js` that removes the hold. Findings 3, 6 and 8 are sentences in the ADR, with one test for finding 3. Findings 5 and 7 are tests.

## After the fixes

- [ ] Findings 1 to 8 settled, story `**Status:**` set to `Done` and its criteria ticked in the same commit.

## Review round 1

The developer's answer to each finding, in three commits: the failing tests (`55ecd7d7a`), the code fixes (`ab20cbca2`) and the documents. The verdict above stands until the next round's review, and the story's status is left for it.

1. **Done, test.** GN7a runs the two refused walks alone with `firmwareLoad: 'through-graph'`: both 400, `ensureCalls` 0, an empty log.
2. **Done, code and tests, in the direction the coordinator set.** A failed load no longer fails the operation. The reader's `ensure` still throws, as ADR 0080 has it, and now records the failure: `problems()` answers `load-failed` after the last good load's problems until a load succeeds. `callOperation`'s `loadReader` catches it, logs one line naming the operation, and the operation goes on with the snapshot it had, or the kernel table. GN8a (every read failing: the walk's own 500, the record and the log line), GN8b (only F1 failing, through the Cypher fake's new `failures.failReads`: the walk answers as with no failure, with the record and the log line) and GN8c (in process: the record follows the last load's problems, the answers stay, a good load clears it).
3. **Done, by finding 2's change, and a test.** The four operations answer their 400s over a dead Neo4j again. GN13 pins `graph list-elements` (`concept-or-set`) and `export nostr` (`no-scope`). Decision 1 names the four, says what the first build answered, and that with Neo4j up they still pay for the load.
4. **Done, code and test.** `loadReader` holds nothing. `http.js` and `cli.js` each put one lasting no-op `error` listener on the file body they make; the command gets one too, since its body waits for the load the same way. F9: a fixture operation that throws before reading its body, sent 8,000 bytes over a 1,024-byte limit on the route and on the command, with the load failing; `file-write` past its limit still answers 413; calls after them answer; the harness runs to the end. Decision 1 says why, and that no operation of the four groups declares a file body today.
5. **Done, test.** GN10 also renames `CLASS_THREAD_TERMINATION` to `HOLDS` and requires `_sets.js`'s `aliases()` and `_walk.js`'s map to name it after the load, with two `differs-from-kernel`.
6. **Done, text.** Decision 1 names `schema-verdicts.js` and its callers outside `callOperation`, which answer the kernel's names or the process's last snapshot.
7. **Done, test.** GN14: `graph create-set` with F1 and F2 in the log before its transaction's `begin`; `rules list-rules` with F1 and F2 first; `export nostr` with F1 and F2 its only statements. Export has no read operation, so its one write stands in for the read the finding asked for.
8. **Done, text.** The cost line gives 409,030 characters, about 409 KB, and Decision 1's costs add a command's own load per run and the retry per call over a dead Neo4j.

Also in the documents: Decision 5 says the harness replaces `ensure` before its scenarios run and answers no rows with no fake installed, as built; the test plan names L6 (L5 was taken) and F9.

**Mutations rerun.** One at a time, each file put back with `git checkout` and `git status` checked clean after the last.

| Id | Mutation | Result | First test to fail |
|---|---|---|---|
| A5 | the failed load swallowed with no log line | killed | GN8a |
| A5b | the reader records no failure | killed | GN8a |
| A5c | a good load never clears the record | killed | GN8c |
| A6 | the load above `checkInputs` | killed | GN7a |
| A12 | a failed load fails the operation, as first built | killed | GN8a |
| L1 | no listener on the route's body | killed | F2 (the harness stops) |
| L2 | no listener on the command's body | killed | F9 |
| S1 | `_sets.js`'s `aliases()` hard-coded | killed | GN10 |
| W1 | `_walk.js`'s map hard-coded | killed | GN10 |

A9 and X1 mutated the hold in `loadReader`, which is gone; L1 and L2 replace them. H3, T1 and T2 (Left 4) were not rerun.


## Round 2

**Reviewer:** the same Claude agent. It wrote none of the fixes.
**Date:** 2026-12-10
**Diff:** `git diff 230586497..163b8d261` (failing tests `55ecd7d7a`, fixes `ab20cbca2`, documents `163b8d261`).

### Gates

- [ ] The full gate: not run here. The builder's run: 2423 passed, 0 failed, 20 skipped.
- [x] `names-from-reader.test.js`: 18 passed. `test/operations.test.js`'s own tests: 51, F9 among them. `installed-firmware.test.js` 26, `installed-firmware-readers.test.js` 7, `graph-fake.test.js` 35, `firmware-files-readers.test.js` 4, `import/cypher-engine.test.js` 12.
- [x] 23 fresh mutations, each file restored by `git checkout -- <file>` and `git status` checked clean: 22 killed, 1 survived.
- [x] No protected path in the diff, no person's name and no task id in an added line or a commit message. `~/.tapestry` doesn't exist after the runs.

### The eight findings

1. **Met.** GN7a runs the refused walks alone: `ensureCalls` 0 and an empty log. The load moved above `checkInputs` is killed by it (N13).
2. **Met, in the direction the coordinator set.** A failed load is recorded and logged and the operation goes on. GN8a, GN8b and GN8c hold each part: rethrowing in `loadReader` (N10), dropping the log line (N11) or the operation's name from it (N12), and each change to the record (N1 to N8) are killed.
3. **Met.** The four operations answer their 400s over a dead graph again. GN13 pins two of them, and Decision 1 names all four.
4. **Met.** The hold is gone. One lasting no-op listener sits on the body in `http.js` and in `cli.js`. F9 sends 8,000 bytes over a 1,024-byte limit with the load failing: the unread body stops nothing, the read one is still 413. Removing either listener is killed (N17, N18).
5. **Met.** GN10 renames `CLASS_THREAD_TERMINATION` as well, and `_sets.js` and `_walk.js` must follow.
6. **Met.** Decision 1 names the callers that never load.
7. **Met.** GN14 shows F1 and F2 before `graph create-set`'s `begin`, first for `rules list-rules`, and alone for `export nostr`. Dropping `rules` or `export` from the set, or skipping the load for writes, is killed (N14, N15, N16).
8. **Met.** The ADR gives 409,030 characters and the command's cost per run.

### The builder's deviations

1. **The listener in `cli.js` too.** Right. The command's body waits for the same load, and F9 covers it.
2. **GN14 uses `export nostr`, a write.** Accepted. The export group has no other operation, and the call is refused `no-scope` after the load, so nothing is written.
3. **`failures.failReads` in the Cypher fake.** Accepted. It is eight lines, it acts on `read()` only, its header says so, and three mutations of it are killed (N20 to N22).
4. **GN8c arrived in the failing-tests commit without a word in its message.** History only. The test failed before the fix and passes after, which is what that commit is for. No change asked.
5. **The reader module was edited.** Accepted. It is outside the protected paths, the change is the failure record and nothing else, and story 80's two suites pass unchanged. `ensure` still throws, as ADR 0080 has it.
6. **Decision 5's new text.** It matches the harness as built: `ensure` is replaced before the scenarios run, and with no fake installed the read answers no rows.

### Left

1. **A write after a failed load uses the names it has.** With the graph answering and the load alone failing, a write goes on with the last snapshot, or the kernel table in a fresh process. On firmware 1.0.0 those are the graph's names, so nothing differs. Decision 1 should gain a sentence on this when a firmware first renames a type.
2. **ADR 0080 lists the codes of `problems()` without `load-failed`.** The reader's header and ADR 0093 both name it. A pointer from 0080 would save the next reader a search.
3. **N9 survives:** the tail of the record's message (which answers stand in after the failure) is not tested. Wording only.
4. Over a dead graph every call logs one line. It is one line per call and names the operation.

### Mutations

23 run, 22 killed, 1 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| The reader: the `load-failed` record, its clearing, its place and text in `problems()` | N1 to N9 | 9 | 8 | N9 |
| `index.js`: `loadReader`'s catch and log, the order, the set, writes | N10 to N16, N23 | 8 | 8 | |
| `http.js` and `cli.js`: the listeners | N17 to N19 | 3 | 3 | |
| The Cypher fake's `failReads` | N20 to N22 | 3 | 3 | |

### Verdict

**PASS**

## On PASS

- [x] Story `**Status:**` set to `Done` and its eight criteria ticked. Left 1 to 4 of this round and Left 1 to 5 of the first stand as written. Nothing was run against a real Neo4j, and the pull request's CI is still to come.
