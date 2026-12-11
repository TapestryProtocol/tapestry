# Review: Story 112, the older routes read the installed firmware from the graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff d54aa6f0e..c7a83df51` (three commits: design `dfa3082b4`, failing tests `8fe85acc8`, code `c7a83df51`).

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here. Suites were run one at a time.
- [x] The story's suites at `c7a83df51`: `route-firmware` 10 passed, `older-routes-read-graph` 40, `firmware-files-readers` 6, `firmware-install-refuses-without-local-trust` 15, `firmware-routes-read-graph` 30 (untouched, AC12), `relationship-primitives` 15 (8 skipped, live), `event-less-create-set` 14 (11 skipped, live), `trusted-dictionary` 15, `dictionary-edit-concept` 35, `community-class-thread-pull` 10, `firmware-nodes-hold-their-concepts-keys` 11.
- [ ] Every suite under `test/` that names one of the changed source files or the two oracles, 56 suites: 54 passed, 2 failed. `test/operations/graph/install-refusals-name-seed-firmware.test.js` IR2 fails because of this story (finding 1). `test/operations/lifecycle/tapestry-key-paths.test.js` G11 fails on the base commit `d54aa6f0e` too, over a line in `src/api/firmware/index.js` this story does not touch.
- [x] The failing-tests commit was red for the reasons the plan gives: at `8fe85acc8`, RF1 to RF10, 38 of the 40 older-routes cases, FL1, FL6 and FR4-FR5 fail.
- [x] The reviewer read the story, the test plan, ADR 0112's thirteen decisions, the whole diff, `src/lib/installedFirmware.js`, `src/api/firmware/index.js`, `src/api/firmware/carried.js`, `src/api/firmware/installRoute.js` and `test/helpers/olderRoutesChild.js`.
- [x] 71 mutations, one at a time, each file put back with `git checkout -- <file>` and `git status` checked clean before the next: 56 killed, 15 survived (findings 2 to 7).
- [x] Three probes outside the suites: the real `register(app)` on a real Express app that listens and answers, with an empty firmware folder and with files carried (below); every changed route over five graph states (below); the story's suites over a copy whose kernel table holds 17 slugs (below).
- [x] No protected path is in the diff: nothing under `src/firmware/`, `firmware/` or `src/operations/rules/`, and neither `docs/GRAPH_RULES.md`, `lifecycle/_seed.js` nor `src/api/firmware/installRoute.js`.
- [x] No person's name and no task id in any added line or commit message.
- [x] `~/.tapestry/lmdb` doesn't exist after the runs. The tree is clean but for this file.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Probes

**A real server with no firmware folder.** A script outside the repository registered every route of `src/api/index.js` on a real Express app, with `TAPESTRY_FIRMWARE_DIR` at an empty folder, Neo4j at a dead port, and no stand-in for `src/firmware/install.js`. `register(app)` completed. Neither `src/firmware/install.js` nor the files module was in `require.cache` after registration, nor after 18 requests. `POST /api/firmware/install` was registered once, as `refuseInstall`, and answered 503. Eleven GETs answered: the five audit routes (`success: false` with the driver's error, as before this story), the Firmware marker (200, `firmware: false`), the firmware routes and the two probes of the normalize surface. `add-node-as-element` with an empty body answered its 400 over the dead graph, and with a body its 500.

**The same with files carried.** `register(app)` completed, the install route was registered once as `firmwareInstallRoute`, and `POST /api/firmware/install` with `{ dryRun: true }` ran the real install to `success: true`.

**Every changed route, five states.** Through the suite's own child: the kernel basis, a list, an empty graph, every read failing, and no assistant key. The four audit routes, the marker, the pull, `add-node-as-element` and `apply-enumerations` answered in all five. No handler threw. With every read failing, each request tried the load once, logged one line and went on.

**Seventeen kernel slugs.** In a copy with `'tapestry'` added to `KERNEL.slugs` and to the test helper's `SLUGS`, `route-firmware` (10), `older-routes-read-graph` (40) and `firmware-files-readers` (6) all pass. No code and no assertion of this story depends on the count. The word "sixteen" is in the story, the ADR, the test plan and the titles of RF10, MK2 and SL1 (finding 8).

## Spec and ADR adherence

- [x] AC1. `routeFirmware.js` exports the nine names. It holds no slug and no address rule: `REL` is built from `reader.KERNEL.types`, less the three of category `nostr`, and RF10 holds the text to that.
- [x] AC2. `REL` in `index.js` is the module's frozen object of getters, `nodes.js` builds its three through `relNames`, and `relationships.js` builds its map in `allowed()` on each call. Requiring the three reads no name (NR1), and N3, D1, L1 and L2 are killed.
- [x] AC3. NR7 and NR8, and the oracle suites pass unchanged.
- [x] AC4, with one edge (finding 6).
- [x] AC5, by ST1 to ST4 and by the probe above.
- [x] AC6. The firmware check and its count are pinned (A5 to A9, A15, A16 killed). The loads of three of the four handlers are not (finding 3).
- [x] AC7 for the marker route. The two Dictionary reads are held by source text only (finding 4).
- [ ] AC8. The pull still cuts a slug out of an address, which Decision 9 says it no longer does (finding 2).
- [x] AC9, AC11. The list holds 12, and FL6 holds the nine files.
- [x] AC10, by the probes.
- [x] AC12. Story 96's suite passes untouched.

## The builder's departures

- **The child applies `noAssistant` after registration.** Right. `registerNormalizeRoutes` calls `loadTAKey`, which throws with no key, as it did before this story, so a child with no key at registration would test nothing. The cases then stand for an instance that lost its key after it started.
- **FR4 and FR5 are one case.** Nothing is lost. The merged case still holds that the firmware registration passes `installRoute.js`'s export once, in process and in the child with files carried, and that only `install.js` and `installRoute.js` name `handleFirmwareInstall`. It adds that the normalize routes name no install route.
- **`community-class-thread-pull.test.js` is unchanged.** Right. None of its cases stands on the manifest lookup. The test plan's table still lists it as changed (finding 8).
- **`resolveRelType` returns `allowed`.** Sound: the 400's list comes from the same map the check used. L3 and L5 are killed.
- **The pull's extra read.** It runs only with more than one reference, and it sits inside the lookup block. The diff of `pullClassThread.js` is two require lines and one constant at the top, then one run of lines from the lookup comment to `const relays`. The anchor block and everything after it are as they were, so the other branch's anchor step should conflict in that block at most.

## Findings

### Blocking

1. **Story 94's IR2 fails.** `test/operations/graph/install-refusals-name-seed-firmware.test.js` runs the pull with the files module's `getManifest` stood in for and requires exactly one read, the anchor's. The pull no longer reads the manifest, so the concept is not found; the two reads recorded are the reader's load and the answer is the 400 for no reference. The suite passes at `d54aa6f0e` and fails at `c7a83df51`. The test plan does not list it and the gate would be red. **Fix:** re-aim IR2 at a graph state: a list that names the concept, a pointer `b` on its header, no community superset. Tell the reader's two statements from the route's, as the routes child does, and require one route read with the anchor's address.

### Non-blocking

2. **The pull still finds a concept by a slug cut from an address (medium).** Decision 9 point 2 says the concept is the one whose slug or address equals the handle, and that the route no longer cuts a slug out of an address. The cut above the lookup block is still there and the lookup compares `c.slug === slug`. Probe: the handle `39998:<another author>:dog` pulls this instance's `dog` and answers 200. The route did the same before this story, so nothing regressed, but the ADR says otherwise. Mutation U2 (match by slug only) survives: PL2's address reduces to the slug `dog`, so the address branch is never the one that matches. **Fix:** in the lookup block, compare `c.slug === handle || c.address === handle` and leave the cut unused, or amend Decision 9. Add a case: another author's address with a firmware slug answers the 400.

3. **Three of the audit's four loads are not held (medium).** Mutations A2, A3 and A4 remove `await firmware.load()` from `handleHealth`, `handleLabels` and `handleConcept` and survive. AU4 to AU7 run over the kernel state, where an unloaded reader gives the same answers, and no case calls `GET /api/audit/labels`. A11 (the schema relationship written out as `IS_THE_JSON_SCHEMA_FOR`) survives for the same reason. **Fix:** run AU4 over the twelve-header list and require twelve; run AU5 over a state that renames `CORE_NODE_JSON_SCHEMA` and require the new name in the read; add a labels case over a list whose read parameters carry an address only the list gives.

4. **The marker in the two Dictionary reads is held by source text only (medium).** Mutations M4 and M5 replace `await firmwareCoords()` with an empty set in `assembleTrustedDictionary` and `assembleConceptDictionary` and survive seven suites. AC7 says the two reads keep their keys and that a failed read fails no Dictionary read; only the marker route is run. **Fix:** one case per read through the routes child: a firmware header in the graph answers `isFirmware` or `firmwareHeader` true, and with the references read failing the read still answers.

5. **The health route's readiness with no concept checked is not held (low).** Mutation A10 drops `firmwareTotal > 0 &&` and survives. With no assistant key the BIOS check would then read as ready at 0 of 0. **Fix:** AU3's state through `GET /api/audit/health`, requiring the BIOS check not to pass.

6. **`apply-enumerations` decides its no-files line and its switches from two reads (low).** The line is logged when `carried().version` is not a string; the switches come from `carriedEnumerations()`. Probe: a carried manifest with an `enumerations` section and no `version` logs that no switch was read and none is enforced, and then enforces one. Mutation N7 (the line always logged) survives, since EN3 does not require the line to be absent when files are carried. **Fix:** decide both from one read of the manifest, and in EN3 require no line that says the instance carries no files.

7. **Smaller survivors (low).** Each of these mutations passes every suite. U8: the pull's extra read runs for a single reference too; no case counts the pull's reads. A14: the header schema is read for every node, where Decision 7 says once a request. R17: `communityReferences` answers a reference twice. R18: `HAS_TAG` is written out. L4: a type that is known and not allowed answers an empty `allowed`. O1: `notChecked` is renamed in `openapi.yaml`; no test holds the audit answer's schema. **Fix:** a read count in PL1 and in AU5 with two headers; the rest can stay.

8. **Documents (low).**
   - The test plan lists `test/community-class-thread-pull.test.js` as changed and FR4 and FR5 as two cases.
   - ADR 0112 Decision 6 ends by saying it corrects ADR 0096 Decision 12 and that the build amends that sentence. ADR 0096 already gives the registration to this story, and nothing was amended. Drop the paragraph.
   - "Sixteen" in the story, the ADR, the plan and three test titles becomes 17 on the rebase.
   - `src/api/firmware/installRoute.js`'s header still says both registrations pass it. That file is the sibling story's to correct.

### Left

1. **`openapi.yaml`.** The audit entry gains a description, `notChecked`, `basis`, and notes on `total` and `firmwareReady`, and matches the handler. `/api/audit/bios`, the marker route and the pull were not in the file before this story and are not now.
2. **A load that fails is tried and logged on every request.** With Neo4j down each request to these routes logs one line. ADR 0093 accepted the retry for operations; the same holds here.
3. **The marker on an empty graph.** With no list the marker answers true for the kernel's addresses whether or not a header is there. The manifest-based marker did the same.
4. **`loadFirst` and a handler that throws.** `next()` runs inside the load's `then`; Express catches a handler's own throw before it returns, so the promise does not reject.
5. **Em dashes in added lines.** Eight, in comments, one error string and one test title, each a line that held one before the edit.

## What depends on the sibling story

The story that changes `installRoute.js` and gives every instance an installed list is meant to merge first.

- Until an instance has a list, the marker covers the kernel's headers only, the pull refuses all six concepts that carry a reference, and the audit checks eight of twelve. The ADR's Consequences say so; merging this story first puts every deployment in that state.
- Both stories edit `test/operations/firmware-install-refuses-without-local-trust.test.js` and `test/helpers/firmwareInstallRouteChild.js`. The second to merge rebases them.
- FL1's count of 12 is over story 96's branch and falls by whatever the sibling takes off the list.
- That today's install stores a header's `b` tag with `value1` set to `pointer` is taken from the ADR's Context 10. MK4 shows it for `lifecycle seed-firmware` only.

## Mutations

71 run, 56 killed, 15 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `src/lib/routeFirmware.js`: `load`, `loadFirst`, `relNames`, `REL`, `relAlias`, `conceptUuid`, `getTAPubkey`, `communityReferences` | R1 to R18 | 18 | 16 | R17, R18 |
| `src/lib/jsonSchemaWordTypes.js`, the files module's export, `src/api/property/index.js` | J1 to J3, P1 | 4 | 4 | |
| `src/api/normalize/index.js`: the middleware, `REL`, the install registration, the enumeration switch | N1 to N7 | 7 | 6 | N7 |
| `src/api/normalize/nodes.js` | D1, D2 | 2 | 2 | |
| `src/api/normalize/relationships.js`: `allowed()`, `resolveRelType`, the 400 | L1 to L5 | 5 | 4 | L4 |
| `src/api/audit/index.js`: the four loads, the firmware check, health, the header schema | A1 to A16 | 16 | 10 | A2, A3, A4, A10, A11, A14 |
| `src/api/adoption/index.js`: `firmwareCoords`, its two Dictionary callers | M1 to M5 | 5 | 3 | M4, M5 |
| `src/api/concept/pullClassThread.js`: the load, the lookup, the references, the relay | U1 to U9 | 9 | 7 | U2, U8 |
| `src/api/firmware/carried.js`: `carriedEnumerations` | C1 to C4 | 4 | 4 | |
| `src/api/openapi.yaml` | O1 | 1 | 0 | O1 |

Survivors by finding: U2 is finding 2. A2, A3, A4 and A11 are finding 3. M4 and M5 are finding 4. A10 is finding 5. N7 is finding 6. U8, A14, R17, R18, L4 and O1 are finding 7.

First test to fail, for the mutations that matter most: no load before the normalize routes (N1) NR2; an install route registered again (N4) NR2, ST2, ST3; `REL` copied at load (N3) NR1; the whitelist built once (L1) NR3; `loadFirst` calling `next` early (R4) RF7; a load that rethrows (R2) RF6; `firmwareCoords` rethrowing (M3) MK6; the pull with no load (U1) PL1.

## Verdict

**PASS WITH FIXES**

The code does what the story and the decisions say, a server with no firmware folder starts and answers, the install still runs where files are carried, and no failed load fails a request. Finding 1 is a red suite and has to be fixed before the merge: it is a re-aim of one test. Finding 2 is a line in the lookup block or a sentence in the ADR, with one test. Findings 3 to 5 are tests. Finding 6 is a small change in `handleApplyEnumerations` with one assertion. Findings 7 and 8 are tests and text.

## After the fixes

- [ ] Findings 1 to 8 settled, story `**Status:**` set to `Done` in the same commit.

## Round 2

**Reviewer:** the same Claude agent. It wrote none of the fixes.
**Diff:** `git diff a650a5406..fd9f5fce3` (two commits: tests `124483ada`, fixes `fd9f5fce3`).

### Checks

- [x] Suites at `fd9f5fce3`, one at a time: `route-firmware` 11 passed, `older-routes-read-graph` 48, `graph/install-refusals-name-seed-firmware` 2, `firmware-files-readers` 6, `firmware-install-refuses-without-local-trust` 15, `firmware-routes-read-graph` 30, `relationship-primitives` 15, `event-less-create-set` 14, `trusted-dictionary` 15, `dictionary-edit-concept` 35, `dictionary-concepts` 22, `community-class-thread-pull` 10, `firmware-nodes-hold-their-concepts-keys` 11, `word-elements-fit-the-installed-word-schema` 9, `openapi-coverage` 13, `admin-action-sweep` 9.
- [x] The source diff is two lines of code: the pull's match and the condition on the no-files line. No protected path, no name and no task id.
- [x] 32 mutations, one at a time, the tree checked clean after each: the 15 round 1 survivors and 17 fresh. 29 killed, 3 survived.
- [x] `~/.tapestry` doesn't exist after the runs.

### Round 1 findings

1. **Closed.** IR2 runs the pull through the routes child over a list that names the concept, a pointer `b` on its header and no community superset. It requires two route reads, the references and then the anchor, and no write, fetch or import. Six fresh mutations of the pull's anchor block are all killed by it (F12 to F17).
2. **Closed.** The match is `c.slug === handle || c.address === handle`. PL8 sends another author's address with an installed slug and gets the 400. U2 is killed, and so are the slug-only, address-only and ends-with variants (F1, F2, F3, F5). The `slug` variable above the lookup block is now unused; leaving it keeps the edit inside the block.
3. **Closed.** A2, A3, A4 and A11 are killed by AU4, AU9, AU5 and AU11.
4. **Closed.** MK8 and MK9 run both Dictionary reads through the child with a relay stand-in, and again with the references read failing. M4 and M5 are killed.
5. **Closed.** AU8 kills A10.
6. **Closed.** The line is logged only when no switch was read and no version is carried. EN5 holds a manifest with no version, and EN3 now requires the line to be absent. N7 is killed, and five of six variants of the condition are (F6, F8 to F11).
7. **Closed.** R17 and R18 are killed by RF11, U8 by IR2's read count and PL1's, L4 by NR3, O1 by AU10. A14 is left, under the next heading.
8. **Closed.** The plan's table is corrected, the ADR's paragraph on ADR 0096 is gone, and the count is no longer written out.

### A14

Left as equivalent, and that holds. The fallback runs for a row whose address starts `39998:` or `9998:` and that has no `z` tag. The rows come from the eight nodes of one concept's skeleton: its header and seven core nodes. The routes write core nodes as kind 39999, so in a concept they built only the header reaches the fallback and the schema is read once either way. A graph that wired a header-kind node in as a core node would cost one more read and answer the same.

### New notes

1. **F7 survives, and doesn't block.** With the line decided by the switches alone, a carried manifest that has a version and no `enumerations` section would be told it carries no files, and the suites hold no manifest like that. Firmware 1.0.0 has the section.
2. **F4 survives and is equivalent.** A concept with no address has no references, so the answer is the same 400.

### Mutations

32 run, 29 killed, 3 survived.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| Round 1 survivors, rerun | R17, R18, N7, L4, A2, A3, A4, A10, A11, A14, M4, M5, U2, U8, O1 | 15 | 14 | A14 |
| The pull's match | F1 to F5 | 5 | 4 | F4 |
| The enumerations logging | F6 to F11 | 6 | 5 | F7 |
| The pull's anchor block, held by IR2 | F12 to F17 | 6 | 6 | |

### Verdict

**PASS**

All eight findings are closed. The story's status is set to Done.

- [x] Findings 1 to 8 settled, story `**Status:**` set to `Done`.
