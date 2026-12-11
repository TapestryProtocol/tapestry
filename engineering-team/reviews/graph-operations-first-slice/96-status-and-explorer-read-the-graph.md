# Review: Story 96, status, readiness and the Firmware Explorer read the graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff 81599aa3d..cc896d6c4` (four commits: design `b398ebbad`, Decision 6 accepted `0a067f9f6`, failing tests `332557bb6`, code `cc896d6c4`).

**Verdict: PASS WITH FIXES.** The five readers do what ADR 0096 decides, and the launcher's contract holds. AC7 can't be ticked as the ADR words it, because one sentence of Decision 4 is false (finding 1). The owner has one ruling to make there.

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] `test/operations/firmware-routes-read-graph.test.js`: 22 passed. `installed-firmware-concepts.test.js`: 5. `lifecycle/status-firmware.test.js`: 22. `lifecycle/status.test.js`: 10. `firmware-files-readers.test.js`: 5. `graph/names-from-reader.test.js`: 18. `installed-firmware.test.js`: 26.
- [x] `test/brains-launcher-repo.test.js`, run alone: exit 0. It prints nothing that way, so its count isn't given here.
- [x] The browser spec, `tests/brainstorm/firmware-explorer-reads-graph.spec.js`: 6 passed (B0 to B5), against a build made in a scratch copy of the tree and served from there. Nothing was built or installed in the checkout.
- [x] The reviewer read the story, the test plan, ADR 0096's eleven decisions, the whole diff, `src/lib/installedFirmware.js`, `src/api/firmware/ready.js`, `tools/firmware-on-boot.sh` and `deploy/launcher/backends/compose.js`.
- [x] 82 mutations, one at a time, in scratch copies of the tree, each file restored from the checkout before the next: 60 killed, 22 survived (findings 4 to 8; Left 5).
- [x] Three probes outside the suites: `/api/ready` and install-status over four graph states at the merge base and at the head (finding 1); the routes registered with an empty firmware folder and the real install module (finding 3); an installed-firmware list that names no header, and no assistant key over a dead Neo4j (finding 2, Left 6).
- [x] No protected path is in the diff: nothing under `src/firmware/`, `firmware/`, `src/operations/rules/`, and none of `docs/GRAPH_RULES.md`, `lifecycle/_seed.js`, `src/api/firmware/installRoute.js`. `src/api/firmware/ready.js` and `tools/firmware-on-boot.sh` are unchanged too.
- [x] No person's name and no task id in any added line or commit message. The fixture's only 64-character key is the suites' test assistant (`dd` repeated).
- [x] `git status` shows this file only. `~/.tapestry` doesn't exist after the runs.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1, Decisions 1 and 2. `concepts()` and `basis()` read the snapshot and run no statement. `readInstallState` loads the reader, counts with staging's statement unchanged, and requires neither the files module nor the folder. Mutations I2 to I6, I8, I9, X1, X4 and X7 are killed.
- [x] AC2, Decision 4, for the states the launcher meets. Today's install, seed-firmware over today's install, an empty graph and a failed read answer the same status and body at the merge base and at the head. `ready.js` is byte for byte the same. The launcher reads the HTTP status alone (`curl -sf`), and its instances install on boot through today's install, so they wait on the marker as before. RD1 to RD7 hold, and X3 (count any label) is killed by RD3.
- [x] AC3. `activeVersion` is the carried version, else the installed one, else null. X5 and X6 are killed, and RD6 pins the marker comparison both ways.
- [x] AC4, AC5, Decisions 8 and 9, with gaps in what the tests pin (finding 4). The concept route finds the header at the firmware's address, and another author's header named `word` no longer answers (RG10).
- [x] AC6, Decision 7. With every read failing the firmware part answers `known: false` after a good run in the same process, and the other three parts answer (FS21). Status never answers a count from the snapshot: the 41 single reads and `headersAt` both run on every call.
- [ ] AC7. Finding 1 for seed-firmware's graph, finding 3 for the routes in a real server.
- [x] AC8, Decisions 5 and 6. C1 to C4, C6, C8, C10 and C11 are killed.
- [x] AC9, Decision 10. U1, U3 to U6 are killed in the browser.
- [x] AC10, Decision 11. The list holds 19, and FL5 passes.
- [x] The slug-and-address assumption. `addressOf` and the sixteen slugs are in `KERNEL`'s file alone. `index.js`, `status.js` and `carried.js` build no address. `_concepts.js` keeps `manifestUuid` for `isFirmware` and `firmwareHeadersIn`, which the ADR leaves out of scope.

## Findings

### Blocking

None.

### Non-blocking

1. **Medium. A graph filled only by seed-firmware reads 503 on ready and 0 of 41 on install-status, and Decision 4 says otherwise.** Decision 4's first bullet ends "seed-firmware labels them". It doesn't: its headers are `ListHeader|ConceptHeader|TapestryNode`, and the count matches `NostrEvent`. The test plan's SEEDED state repeats the mistake ("41 headers labelled `NostrEvent`"). The builder met this, built the route cases over today's install followed by seed-firmware, and left AC7 unticked with no note in the story.
   - **Is it new?** No. The probe ran both codes over seed-firmware's graph with files carried: 503 `firmware` and `installedCount: 0, totalCount: 41` at the merge base and at the head. Staging's `readInstallState` has the same `NostrEvent` match.
   - **Whose is it?** The rule is ADR 0069 Context 4's and AC2's own words ("labelled `NostrEvent`"), which the owner accepted. Read strictly, AC7 holds: AC2 answers 503 for unlabelled headers, as it says it will. What fails is the instance the story's Background names, one whose firmware came from seed-firmware or an import, which can never read ready. That is a readiness rule, so it is the owner's to change. `_seed.js` is protected and doesn't need to change.
   - **Smallest right answer, in two steps.** Now, with no ruling needed: correct Decision 4's sentence and the plan's SEEDED line, add one case over `seededState()` that pins 503 `firmware`, `installedCount: 0`, `totalCount: 41`, `basis: 'list'` beside status's `installed: 'all'`, `withLetters: 0`, and tick AC7 with a note that says so. Then the owner rules on this: when `basis` is `list`, count a header present under `NostrEvent|TapestryNode`. That is one line in `readInstallState` and RD3 re-aimed. With `basis: 'kernel'` the `NostrEvent` match stays, so today's installs and the launcher see no change. The list is seed-firmware's own record that it installed these headers, so their presence is the evidence. The reviewer recommends that ruling, in this story or the next of the epic.

2. **Medium. A list that names no header reads ready over an empty graph.** The probe gave the reader an installed-firmware graph with seed-firmware's mark and no nodes. `concepts()` answered `[]`, `basis()` `list`, and `/api/ready` answered 200 `{ ready: true }`, because 0 equals 0. Status says `installed: 'none'` for the same graph. seed-firmware doesn't write such a list, so it takes a damaged or hand-made one. **Fix:** in `concepts()` and `basis()`, a list that names no header of the assistant answers the kernel's sixteen and `kernel`. Add an IC case and an RD case.

3. **Medium. In a real server with no firmware folder, none of these routes is registered.** `registerFirmwareApiRoutes` now requires `./installRoute` as its first line. That loads `src/firmware/install.js`, which reads the manifest as it loads. The probe registered the routes with an empty folder and the real install module: it threw `Firmware manifest not found` before `app.get` ran once. The route suite passes because its child puts a stand-in in place of `install.js`. The lazy require does what its comment says for `lifecycle status` (X29, the require moved back to the top, is killed by FS17 to FS21). **Fix:** register the five GETs first and require `./installRoute` inside the POST's handler, answering a plain refusal when it can't load. Run one RG case without the stand-in. `installRoute.js` itself doesn't change.

4. **Low. Four things the manifest and concept routes answer aren't pinned.**
   - X31: `version: carried().version || installed.version` survives. RG6 runs with no folder only. Add the manifest route to RG4's carried 1.1.0 case and assert `1.0.0`.
   - X20: `problems: []` survives. Give one case a state with a `differs-from-kernel` type and assert the route passes it on.
   - X28: dropping the store lookup in `jsonOf` survives, because every state holds its JSON inline. Decision 8 says the JSON is resolved through the store. Add a header whose json tag is an `lmdb:` reference.
   - X23: `name: slug` in the concept route survives, because `word`'s name is its slug. Ask `concept-header` as well.

5. **Low. Nothing shows that status loads the reader through its own read.** X2 (`ensure(graphRead)` inside `readInstallState`) and S1 (`readInstallState()` with no read) both survive. FS21's child fails the driver and the graph seam together. **Fix:** fail the driver alone while the seam answers, and assert the part is known.

6. **Low. Three of the firmware sentence's branches aren't pinned.** S8 survives: with today's install and no folder the note can read "this instance carries null" and FS19 passes. S3 (`carried` taken from `activeVersion`) and S11 (`listed` dropped) survive too. S5 survives: with no assistant key, `missing` can be empty and no case looks. **Fix:** FS19 asserts the note holds neither `carries` nor `null`; FS20's no-key run asserts `missing` holds the sixteen.

7. **Low. The page, where the spec doesn't look.** U2 survives: with `activeVersion` null the banner can print `(v)`, and B4 looks for `vnull` only. U7 (the summary heading, drawn when not installed) and U8 (the Integrations divider drawn with no tabs under it) survive. Separately, on every instance installed by today's install the page now lists the kernel's 16 concepts where it listed 41, and nothing on it says why: `basis` is answered and never shown. The ADR's Consequences accept the count. **Fix:** B4 asserts the banner holds no `(v)`; B5 asserts no Integrations divider; and the page prints one line when `manifest.basis` is `kernel`.

8. **Low. `firmwareHeadersIn` has no caller left in `src/`.** Status was its only one. K7 (every slug with an address counts as present) survives both suites that name it. The ADR's Out of scope says it "keeps reading the manifest for the other operations", and there are none. **Fix:** remove it and FS15, or say in the ADR that it stays unused until the story that needs it.

9. **Low. The papers.** The story leaves AC7 unticked with no word on why. The test plan still numbers the new status cases FS12 to FS17, where the suite has FS17 to FS22, and its coverage table follows the old numbers. The ADR's status line says Proposed though the owner accepted it. **Fix:** three edits.

### Left

1. **The lazy `installRoute` require.** Right for status, and killed when undone (X29). What it doesn't reach is finding 3.
2. **The `status.test.js` stubs.** Right. The stubbed `readInstallState` now answers `concepts` with addresses, because status counts the node at each. P7 names two kernel slugs and 16, since the count with no list is the kernel's. The reader's two statements answer no rows there, which is the no-list case.
3. **`carried()` answers no versions folder when `TAPESTRY_FIRMWARE_DIR` is set.** Acceptable. `src/api/normalize/firmware.js` records that no deployment sets it, so only suites see this. C1 (answer the checkout's versions there) is killed by RG11 and RG12.
4. **FS17 to FS22.** The plan's ids were taken by story 69's cases. The new names carry the plan's id in brackets. Finding 9 asks the plan to follow.
5. **Survivors that change nothing a reader can see.** I1 (with no assistant key a load never has a list), X32 (a null in the `IN` list matches nothing), X15 (two rows for one header), I7 (an address with an empty d-tag), K1 (duplicate addresses passed to `headersAt`, which status never passes), C5, C7 and C9 (a version folder with no manifest, a version that isn't a string, a manifest that is JSON `null`).
6. **Three answers that moved, all acceptable.**
   - `GET /api/firmware/versions` now needs the graph, so with Neo4j down it answers `success: false` where it listed the folders. The page can't load its manifest then either.
   - With no assistant key and Neo4j down, `/api/ready` answers 503 `firmware` where staging answered 503 `neo4j`, because a concept with no address is never read. The status code is the same.
   - Without on-boot, a new instance reads ready once the kernel's sixteen headers are labelled, where it waited for 41. Decision 4 says so.
7. **On boot with no files and no list.** `activeVersion` is then null, and a marker written by an earlier install never equals it. No instance is in that state today. The story that removes `firmware/` has to land with the migration that writes the list, as the ADR's Context 9 expects.

## Mutations

82 run, 60 killed, 22 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `src/lib/installedFirmware.js`: `basis`, `concepts` | I1 to I9 | 9 | 7 | I1, I7 |
| `src/api/firmware/index.js`: `readInstallState`, install-status, manifest, concept, versions, the lazy require | X1 to X32 | 32 | 25 | X2, X15, X20, X23, X28, X31, X32 |
| `src/api/firmware/carried.js` | C1 to C11 | 11 | 8 | C5, C7, C9 |
| `src/operations/catalog/graph/_concepts.js`: `headersAt`, `firmwareHeadersIn` | K1 to K7 | 7 | 5 | K1, K7 |
| `src/operations/catalog/lifecycle/status.js`: the part, the sentence, the schema | S1 to S15 | 15 | 10 | S1, S3, S5, S8, S11 |
| `ui/src/pages/settings/FirmwareExplorer.jsx` (browser spec) | U1 to U8 | 8 | 5 | U2, U7, U8 |
