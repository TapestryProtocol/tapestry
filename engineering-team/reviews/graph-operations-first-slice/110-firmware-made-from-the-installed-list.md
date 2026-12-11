# Review: Story 110, what firmware made is read from the installed-firmware list

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff d54aa6f0e..be50f5585` (three commits: design `cf1059ef6`, failing tests `ffde70c09`, code `be50f5585`).

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] 38 suites the diff touches or feeds, run one at a time at the head: all passed. Among them `graph/firmware-from-list` 29, `installed-firmware-made` 9, `firmware-install-leaves-a-list` 8, `lifecycle/migrate` 34, `lifecycle/migrate-job` 10, `lifecycle/seed-firmware` 45, `graph/delete-concept` 57, `graph/list-misfits-whole-graph` 33, `rules/check-brain` 66, `rules/repair` 16.
- [x] `test/brains-launcher-repo.test.js` has no runner of its own, so `node` on the file prints nothing and exits 0. Run through its `run()`: 44 passed.
- [x] The reviewer read story 110, its test plan, ADR 0110, the whole diff and the callers of the changed helpers.
- [x] 122 mutations, one at a time, each file restored by `git checkout -- <file>` and `git status` checked clean before the next: 95 killed, 27 survived.
- [x] Probes outside the suites: 391 write calls compared between the base and the head over a seeded firmware with its list, and again with no list; `graph remove-from-concept` for all 88 firmware elements over the state the migration leaves (finding 1); `graph unlink-set` of a community link in four states (finding 2); the on-boot script against a stub `curl` that answers the route's real 500 body (finding 3); the install route with seven spellings of its flags (finding 4).
- [x] Protected paths: under `src/operations/rules/` one line changed, in `word-types-hold-concept-keys.js`. Nothing under `src/firmware/` or `firmware/`, and neither `docs/GRAPH_RULES.md`, `lifecycle/_seed.js` nor `src/operations/write.js`.
- [x] No person's name and no task id in any added line under `src/`, `tools/` or `test/`. The only added lines with the word "protected" are the test that forbids it.
- [x] `~/.tapestry` doesn't exist after the runs. The tree holds this file and nothing else new.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1, Decision 1. The reader answers `listed`, `unlisted`, `none` and `unread`, and F3 asks for the headers of `KERNEL.slugs`, so it follows the table when the table grows. Two answers differ from the ADR's wording (finding 8).
- [x] AC2, AC3, with the list written by seed-firmware over an empty graph. 390 of 391 write answers are the same at the base and the head: 41 `update-concept` and 41 `delete-concept` refused `firmware-concept`, 76 renames and 76 deletes refused `firmware-node`, 22 `delete-set` refused `firmware-node`. All 41 headers, 438 nodes, 88 elements and 22 sets are recognised. The one that differs is finding 2.
- [ ] AC3 over the state the migration and the install route leave. Memberships are weaker there (finding 1).
- [x] `firmware-prunes` at 41 concepts. `firmwareSuperset` covers a superset whose header the list names, so it follows the installed firmware and not the files. S6 and S7 (every superset covered, none covered) are killed by OP6, which also shows the owner's own concept still links. In `unlisted` and `unread` it covers every header under the assistant, which is the window's rule. Not over-broad.
- [x] AC5, AC6, Decisions 5 and 6. With firmware and no list, all 391 writes of graph and rules answer 409 `firmware-unlisted` before they run, `rules repair` among them, and GT1 shows the same for a `graph batch` step. Reads answer. `import nostr`, `export nostr` and lifecycle aren't refused and call none of the firmware helpers. The install itself writes through the older `/api/normalize` routes, so the gate doesn't stop it.
- [x] AC7, Decision 7, as tested: seed-firmware runs through `callOperation` after a full successful install, and `list-not-written` answers 500. What the on-boot script does with that 500 is finding 3. The route's idea of a dry run is finding 4.
- [x] AC8, Decision 8. Nothing happens with a list or with no firmware. Otherwise a backup, then seed-firmware under the job's lock (G6, G12 and G13 are killed by MG7). A second run answers already applied. Backup before the first write is pinned by M2 through the shared job code: G14, which applies before the backup, is killed there. MG7 itself asserts only that a backup exists, which is enough while the job's order is shared.
- [x] On boot. The migration runs only in the branch where the firmware is installed and the marker matches, after the install loop. A failure is logged and the script exits 0 (B3 killed by BT3). The entrypoint starts the script in the background, so it can't hold the boot either way.
- [x] Rules: the slug-and-address assumption stays in `KERNEL`. `src/operations/write.js` isn't edited. The allowed list stands at 16 here (see the rebase note).

## Findings

### Blocking

1. **Over today's install with a list written on top, most firmware memberships can be taken out.** The probe used `seededOverTodayState()`, the fixture for what the migration and the install route leave. Each of the 88 firmware elements was put in a second concept first, so `last-concept` wouldn't answer for it. `graph remove-from-concept` then answers 200 for 67 of the 88 at the head. The base refuses 76 with `firmware-membership` and the other 12 with `made-elsewhere`. The relationship types' own elements are among the 67 (`authors`, `class-thread-initiation`). Over a list written on an empty graph all 88 are refused, which is why FH4 and OP passes hide it.

   The cause is in `firmwareMembership`'s third step. Today's install hangs these elements from the concept's superset (`relationship-type-superset HAS_ELEMENT authors`). Seed-firmware keeps that relationship as someone else's and records only the kept `the-set-of-relationship-types-for-nostr HAS_ELEMENT authors`, which the graph doesn't hold. The step looks for a listed `CLASS_THREAD_INITIATION` straight into the listed source and never climbs the list's own `IS_A_SUPERSET_OF` to a superset with a listed header. Counts over that state: 580 relationships listed, 356 kept (315 `HAS_ELEMENT`).

   Either the fixture is faithful and production instances lose this guard on the boot that migrates them, or it isn't and MG7, SL1 and SL2 prove less than they claim. **Fix:** from each source the list names for the node, walk the list's `IS_A_SUPERSET_OF` upward until a superset with a listed header; add a case to FH4 over `seededOverTodayState()` that asserts all 76.

2. **The links to the curators' supersets are no longer guarded.** Today's install wires `IS_A_SUPERSET_OF` from a firmware concept's superset to the curator's superset for each community reference (five in firmware 1.0.0). `graph unlink-set` of `tag-superset` from the curator's `tag-superset` answers 409 `firmware-link` at the base and 200 `unlinked` at the head with a list. It answers 200 in `unread` too. The list's `graph.relationships` never names that link, since the far end isn't the assistant's. UL11 passes because its list is written by hand. **Fix:** count a link as firmware's when `installedFirmware.references` names its far end, and give UL11 a list seed-firmware wrote.

### Non-blocking

3. **`list-not-written` doesn't make the on-boot script try again (medium).** Decision 7.6 says the 500 is there so the script retries. The body is `{ "success": false, "code": "list-not-written", ..., "install": { "success": true, ... } }`, and the script tests the answer with the substring `"success":true`. Run against a stub that answers that body, the script logged "firmware v2 is installed", wrote the marker and went on to the migration. So the migration on the same boot is the only second try, and when it fails too the marker stays and the next boot installs nothing. No BT case feeds the script the route's real 500. **Fix:** test for `"code":"list-not-written"` first in the script, or leave `install` out of the 500 body, and add the BT case.

4. **The route and the install disagree on what a dry run is (medium).** `notRun` tests `dryRun === true` and `pass1 === false || pass2 === false`. `src/firmware/install.js` tests truthiness. With `{ "dryRun": 1 }`, `{ "dryRun": "true" }`, `{ "pass2": 0 }`, `{ "pass1": null }` or `{ "pass2": "" }` the install does nothing or half, and the route then runs seed-firmware, which writes the whole firmware and a list. `list.state` answers `written`. **Fix:** read the three flags the way the install does, in one shared function, and add the cases to IR.

5. **A failing migration takes a new backup on every boot (medium).** The plan can't foresee a refusal from seed-firmware. In MG9's state (a node of the owner's at the list's address) each boot plans, takes a backup with the graph offline, and fails again. A search of `_store.js`, `_jobs.js` and `backup.js` found nothing that prunes backups. **Fix:** have the plan run seed-firmware's own checks dry and answer `needsBackup: false` with the refusal when it would refuse, or skip the backup when the last run of this migration failed the same way and the graph hasn't changed.

6. **An instance without `tapestry-keys` stays in the window after boot (medium).** The migration requires `tapestry-keys`, the script runs only `installed-firmware-list`, and nothing on boot runs `tapestry-keys`. On such an instance every graph and rules write answers `firmware-unlisted` until someone runs two commands by hand, and the log line names only the second. **Fix:** name both commands in the script's log line when the answer's code is `run-tapestry-keys-first`, and say in the ADR which instances this covers.

7. **The refusals in `unread` and the new wording have no test (medium).** M2 (leaving a concept not guarded outside `listed`), U2 (`unlink-set` lets a link go when it only may be firmware's) and S8 (`firmware-prunes` off outside `listed`) survive. The gate covers `unlisted`, so these lines guard `unread` alone, and GT5 tries one write there. M7 and U1 drop the separate wording for a link or membership that "may be firmware's own" and survive: that wording is one of the builder's departures and no test reads it. **Fix:** in GT5 also call `remove-from-concept`, `unlink-set` and `link-set`, and assert the code and the words.

8. **Two reader answers differ from the ADR (low).** In `listed`, `isFirmwareConcept` answers only what the list names, where Decision 1 says the kernel's concepts count too. In `none`, `isFirmwareNode` answers true for a kernel header's address, where the ADR says false; R13 gives the ADR's answer and survives. Three more survive in the reader: R10 (any kind counts as a header), R22 (a list's slug and a caller's name are no longer matched through the kernel's alias) and R25 (direction ignored in `listed`). **Fix:** settle each in the ADR, then pin it in IM1 and IM3. For R22, list one relationship by a slug whose name differs.

9. **The one changed rule line isn't pinned, and `wayOn` reads as a fragment (low).** W1 (the full stop kept) and W2 (another `wayOn`) survive. "Then repair again." has nothing before it to follow once `why` and `wayOn` are shown apart. **Fix:** "Run the command above, then repair again.", with an assertion on both fields in WT1.

10. **Seed-firmware takes any live lock for the caller's (low).** F1 reduces the check to "a lock exists" and survives. A `heldLock` that names another run should be refused. F5 (the reload without `invalidate`) survives too, so a snapshot under five seconds old would keep the old state after the transaction. **Fix:** one case in SF1-110 with a lock held by a different run id, and one in SF3-110 that loads the reader just before the run.

11. **The route's two edges are untested (low).** IR10 (a throw from `callOperation` rethrown instead of answered) and IR9 (the work after the answer run at once) survive. The IR suite stubs both the install and `callOperation`, so no test runs the real route over the real seed-firmware. **Fix:** an IR case whose `callOperation` throws, and one run of the route over the fake graph with neither stub.

12. **Three migration lines aren't pinned (low).** G10 (the plan without `invalidate`), G11 (seed-firmware's work after the answer never run) and G15 (the note's words) survive. `applyList` also throws the "carries no firmware files" words whenever the second plan has no `carried`, which includes a second plan that answers `listed` because something else wrote the list during the backup. **Fix:** answer applied in that case, and assert the note in MG7.

13. **The harness's departures are thinly pinned (low).** HD1 kills H5. H1 (a list added though `firmwareList: false`), H2 (the default list never taken back), H3 (a changed list taken back too), H4 (`externalCliServer` adds none) and H6 (the default list without the relationship types' elements) survive the suites run against them. The departures themselves are sound: without a default list every older graph suite would sit in the window. **Fix:** HD cases for take-back and for `keepFirmwareList`.

### Left

1. S13, FS15 and FS25 tested `_sets.js`'s `firmwareLinks` and `_concepts.js`'s `firmwareHeadersIn`, which the story removes. Removing them is right. S13's subject, the community links, is what finding 2 lost, so its replacement belongs with that fix.
2. MG7 and MG9 move the state under a new assistant with a real key because a backup needs one. Justified.
3. Ten `nostr-relay-superset` links in the fixture for today's install aren't firmware's at the head. The prune removes them and `last-parent` answers first.
4. I7 (the gate checked before the load as well) survives: a stale snapshot could refuse for up to five seconds. C6 and B6 are equivalent mutants.
5. The on-boot script's `sed` for `state` is greedy and takes the last `"state"` in the answer.
6. Rebase onto staging (`f0a186674`) conflicts in `src/lib/installedFirmware.js` (the header comment and the exports line), `_concepts.js` (staging still defines and exports `firmwareHeadersIn`, and its FS6, FS15 and FS25 expect it), `lifecycle/status.js` (three descriptions), `test/helpers/installedFirmwareGraph.js` and five test files. FL1's count needs recounting: 16 here, 19 on staging. The branch that rewrites the keyless refusals merges cleanly into every source file this story changes; only `names-from-reader.test.js` conflicts.
7. Staging has 17 kernel slugs. IM7 asserts `concepts.length === 17` for the kernel and dog, which becomes 18. The helper's `SLUGS` lists 16 by hand. "Sixteen" stands in the reader's header comment, three `status.js` descriptions, IM3's name and `firmwareListGraph.js`.

## Mutations

122 run, 95 killed, 27 survived. One runner fault was caught and corrected: its failure check matched "500 failed" in a test's name, so nine migration mutants were run again against the suite's summary line.

| File | Run | Killed | Survived |
|---|---|---|---|
| `src/lib/installedFirmware.js` | 25 | 20 | R10, R13, R22, R24, R25 |
| `src/operations/index.js` | 7 | 6 | I7 |
| `src/operations/declaration.js` | 3 | 3 | |
| `_concepts.js`, `_elements.js`, `_sets.js`, `_memberships.js` | 26 | 22 | C6, S8, M2, M7 |
| `unlink-set.js`, `update-node.js`, `delete-node.js`, `delete-set.js`, `_allMisfits.js`, `describe-node.js`, `list-misfits.js` | 9 | 7 | U1, U2 |
| `src/api/firmware/installRoute.js` | 15 | 13 | IR9, IR10 |
| `_migrations.js`, `_jobs.js`, `migrate.js` | 15 | 12 | G10, G11, G15 |
| `lifecycle/seed-firmware.js` | 5 | 3 | F1, F5 |
| `rules/word-types-hold-concept-keys.js` | 3 | 1 | W1, W2 |
| `tools/firmware-on-boot.sh` | 8 | 7 | B6 |
| test helpers | 6 | 1 | H1, H2, H3, H4, H6 |

Every refusal decision in the `listed` state is killed: C1 to C5, E1, E2, S1 to S7, M1, M3 to M6, M8, N4, and the gate's I1 to I6 and D1 to D3. The survivors that matter are in findings 7 to 13.

## Verdict

**FAIL.** Findings 1 and 2 make firmware's protection weaker than at the base in the `listed` state, on the instances this story migrates. Fix both, with tests over the state the migration leaves, then fix 3 and 4 before the next round.
