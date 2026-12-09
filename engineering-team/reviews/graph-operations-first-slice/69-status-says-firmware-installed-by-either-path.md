# Review: Story 69, `lifecycle status` says firmware is installed, by either install

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff origin/staging..00d361a91` (the story's three commits). A fourth commit, `24f9055b0`, landed while the review ran: it adds `firmwareHeadersIn`'s query to `test/operations/lifecycle/nostr-event-lookups-kept.json`. It was read, and the two suites that read that list were run at it. The mutations ran at `00d361a91`.

## Quality gates

- [ ] `npm test` and `node test/operations.test.js`: not run here. The whole run was going on elsewhere while this review ran, and the pull request's CI runs it.
- [x] `test/operations/lifecycle/status-firmware.test.js`: 7 passed, 0 failed. `status.test.js`: 9 passed. `seed-firmware.test.js`: 40 passed.
- [x] Suites of the code the constant reached: `graph/create-concept` 23, `graph/concept-writes-take-header-lock` 8, `graph/create-set` 35, `graph/add-property` 15. All passed.
- [x] At `24f9055b0`: `lifecycle/tapestry-key-paths` 20 passed, `test/concepts-list-shows-concepts-with-no-event.test.js` 10 passed and 5 skipped.
- [x] `scripts/harness-lint.sh` before this file was added: clean, 0 violations.
- [x] The declaration loads with no problems, and the `/docs` entry built from it (`withOperationDocs`) for `GET /api/tapestry/lifecycle/status` holds `withLetters`, `installedBy` and `installedVersion` and no longer says "counting the headers a letter backs". The CLI's help is built from the same declaration (`helpFor` in `src/operations/cli.js`); it wasn't run.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0069, ADR 0037's Decision 12, `readInstallState`, `conceptUuid`, `_seed.js`'s `seeded`, `supersetsOf`, `lock`, and the fixture `statusFirmware`.
- [x] 79 mutation runs, one at a time, in a detached worktree of `00d361a91` in a scratch folder, each file put back after its run. The story's worktree was never changed. Section Mutations lists them.
- [x] Fourteen probes outside the suites, through the fixture's `statusFirmware` over a real seed-firmware run with cases made by hand. Section Probes gives each answer.
- [x] `~/.tapestry` doesn't exist after the runs, so neither does `~/.tapestry/lmdb`.
- [ ] Nothing was run against Neo4j, and no Docker. `MATCH (h:NostrEvent|TapestryNode) WHERE h.uuid IN $uuids RETURN h.uuid, h:NostrEvent` was answered by the cypher fake only.

## Spec and ADR adherence

- [x] **AC1, one meaning.** `FIRMWARE_HEADER_LABELS` is exported once, and `supersetsOf`, `lock` and `firmwareHeadersIn` build their queries from it. The three texts are the old ones with the constant in place of the label union. `firmwareHeadersIn` answers `{ present, withLetters }` from one read. FS6 holds the constant's value and that two of the three functions use it; it doesn't look at `lock` (C16, C17). "In the order given" has no test (C13).
- [x] **AC2, the count.** `installed`, `conceptsInGraph` and `missing` come from `firmwareHeadersIn`. The list of slugs, `concepts` and `version` come from `readInstallState`, and status reads no firmware file. Putting the old count back fails FS1, FS4, FS5, P3 and SF9 (S03).
- [x] **AC3, three fields.** Each is declared, each answer validates, and the values are right in every probe. Two of its sentences have no test: `installedBy` null whenever `installed` is 'none' (S07, S14), and `'seed-firmware'` when both installs have run (S08).
- [ ] **AC4, the note.** The first sentence gives the answer in all four graphs the suite builds. It is wrong when the instance carries a different version from the one seed-firmware installed (finding 1). "Ten at most, then how many more" works (probes f and f2) and has no test (S39 to S42). The sentence about letters names all three readers and has a test for one (S19).
- [ ] **AC5, status and the guard agree.** True on the three graphs FS5 builds. False when a header is there and its link to its superset is not (finding 2).
- [x] **AC6, what stays.** `git diff --stat origin/staging..HEAD -- src/api/firmware` is empty, and P7 passes untouched. The part still answers `{ known: false, problem }` when a read inside it throws, by `run()`'s `allSettled`. No test holds that for the part's own reads: P5 puts a throwing function in place of the whole part (S53, S55).
- [x] **AC7, docs.** The catalog's row says what the story asks and names the right route. ADR 0037 carries the amendment in its header and under Decision 12. The CLI skill's sentence is there; finding 1 is about what it says.
- [x] **Hard rules.** `git diff --stat` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js` and `src/api/firmware` is empty. No person's name and no task id is in the added lines or the four commit messages. The strings the diff adds for a reader (the note, the schema's descriptions, the catalog row, the skill's sentence) hold no em dash. The operation's long description has one, in the part about migrations, which this diff didn't write.

## Findings

### Blocking

1. **"'all' means seed-firmware needn't be run again" is false when the instance carries a newer firmware than the one installed, and the note hides the difference.** With the graph seeded at 1.0.0 and the manifest's version made 1.1.0 (probe h), status answers `installed: 'all'`, `installedVersion: '1.0.0'`, `version: '1.1.0'`, and this note: "Firmware 1.0.0 is installed: all 41 of its concepts are in the graph, put there by lifecycle seed-firmware at …". 1.1.0 is nowhere in it. Three places then tell the agent to stop: `installed`'s description, the operation's description, and the skill ("the firmware is installed, by either install, and needn't be installed again"). Seed-firmware is the update as well as the install, so this is the state after any upgrade that brings a new firmware, and the agent is told not to run the one operation that applies it.

   The same cause gives a wrong sentence when the lists differ. The 41 slugs counted are the carried manifest's. If 1.1.0 adds a concept, the note reads "Firmware 1.0.0 is partly installed: 41 of its 42 concepts", which is untrue of 1.0.0.

   Fix:
   - In `firmwareSentence`, when `installedVersion` is set and differs from `carried`, count against the carried firmware and say both: "Firmware 1.0.0 is installed, and this instance carries 1.1.0: all 41 of 1.1.0's concepts are in the graph, put there by lifecycle seed-firmware at …; lifecycle seed-firmware updates it to 1.1.0."
   - In the three descriptions, say what 'all' does mean: seed-firmware needn't be run to install it, and it is still the way to update when `version` differs from `installedVersion`.
   - Amend AC7's wording and ADR 0069's Decision 4 to match.
   - Tests: a seeded graph read with a firmware copy whose manifest says 1.1.0 (`copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '1.1.0' }) })`): `version` 1.1.0, `installedVersion` 1.0.0, and a first sentence that names both. That also kills S13, S26 and S37, which survive today because every graph in the suite carries the version it installed.

### Non-blocking

2. **Status and the guard can still disagree, and ADR 0069 says they can't.** `firmwareHeadersIn` counts the header alone. `supersetsOf` needs the header and its `IS_THE_CONCEPT_FOR` link to a `Superset`. Two probes:
   - a: the seeded graph with dog's link to its superset removed. Status: 'all', none missing. `supersetsOf(['dog'])`: `not-installed`. Seed-firmware run again answered 460 `unchanged` and the refusal stayed.
   - a2: only the 41 headers, each a letter, nothing else. Status: 'all', `installedBy: 'install'`, "Firmware is installed". Every guarded slug: `not-installed`.

   An agent meets it only on a graph someone edited by hand, or one that holds the headers' letters without the rest of the firmware. Neither install leaves that. `readInstallState` counted the header alone before this story too, so nothing got worse. That is why it doesn't block.

   Record it, don't fix it here: counting supersets would make status's meaning differ from `withLetters`' and from the readers the next task moves. In ADR 0069, replace "Status and the guard can't disagree, since they share one constant" with what is true (they share the label match; the guard also needs the superset), add the case to Consequences, and end `installed`'s description with "a write also needs each concept's superset, which this doesn't check". Reword AC5 to "on the graphs either install leaves". The refusal's own words name the missing superset, so an agent who meets it is told what is wrong.

3. **With no assistant key, the note sends the agent to an operation that refuses.** Status answers 'none' and "lifecycle seed-firmware installs it" (probe g2). Seed-firmware then refuses `no-assistant` (SF27). `lock`'s refusal already says "and the instance has no assistant key". Fix: when `getOwnerAssistantPubkey()` is empty, say so in the first sentence in place of the pointer to seed-firmware. One test with `TA_PUBKEY` unset; `statusFirmware` needs a `noAssistant` option, which `envFor` already takes.

4. **Twenty-one surviving mutations are behaviour the story or the ADR states and no test holds.** Finding 1's test covers three more (S13, S26, S37). The 21, by the test that would hold them:
   - A seeded graph with every header gone (probe c): `installed` 'none', `installedBy` and `installedVersion` null, `seeded` still set, the first sentence "not installed". Kills S07, S14, S54. This is AC3's "null whenever `installed` is 'none'", which the empty graph can't show because its `seeded` is null.
   - Both installs (probe b: `runSeed` over `todaysGraph`): `installedBy` 'seed-firmware', `withLetters` 41, no sentence about letters. Kills S08.
   - FS4, the counts in words: assert "40 of its 41" in the first sentence and "40 of them" in the next. Kills S16 and S43. Today `unsigned` could count the missing concept as unsigned and the first sentence could say "41 of its 41".
   - Twelve headers gone (probe f): ten named, then "and 2 more"; ten gone: no "more". Kills S39 to S42.
   - The sentence about letters: in FS1 assert it names `GET /api/firmware/install-status` and the Firmware Explorer page; with all but one header signed (probe e2), "1 of them has". Kills S19 and S20.
   - Neither record (probe g: the seeded graph without its installed-firmware graph): `installedBy` null and the "neither install's record" sentence. P3 reaches this state and checks only "partly installed" and "dog". Kills S35.
   - FS1: assert the first sentence holds `seeded.at`. Kills S32.
   - A read that throws inside the part: with the graph seam's `read` throwing, and again with `readInstallState` throwing, `run()` answers `firmware: { known: false, problem }`. Kills S53 and S55. The test plan credits P5 with this; P5 replaces the whole part.
   - `firmwareHeadersIn` by itself, with a `read` written in the test: two rows at one address, the letter first and then last, gives one present slug with a letter (C07); a slug given twice is answered once (C11); `present` comes back in the order given (C13).
   - FS6: add `lock` to the functions whose source must name the constant. Kills C16 and C17 as FS6 kills C02 and C15 today.

5. **Small things in the note and the descriptions.**
   - The seeded note gives the same time twice, in the first sentence and in the sentence about `seeded`. Drop "at <at>" from the first, or the whole second clause when `installedBy` is 'seed-firmware'.
   - In the partial case the note reads "…; missing: dog. 40 of them have no letter yet". "Them" follows the missing list. Say "40 of the concepts in the graph have no letter yet".
   - `installedBy`'s description says "Which install put the concepts there". After today's install and then seed-firmware (probe b) it answers 'seed-firmware' for headers today's install wrote and seed-firmware adopted. ADR Decision 3 chose that. Say it in the description: "'seed-firmware' once it has run, whichever install wrote the headers first".
   - Status's note says "lifecycle seed-firmware installs it". `supersetsOf`'s and `lock`'s refusals, for the same state, say "Install it first (POST /api/firmware/install)". Two instructions for one condition. The refusals are older than this story; they want the same words when the install route gives way to seed-firmware.
   - FS7's "every answer validates" can't fail on a key the declaration lacks: a part's schema allows other properties. The list of keys FS7 checks by name is what holds the shape.
   - ADR graph-operations-foundation/0001's table still gives the part as six keys "from `readInstallState()`". A line there pointing at ADR 0069 would save a reader the search.

### Left

1. `readInstallState` still runs its 41 reads, and status now uses only its lists and two numbers from them. Status makes 43 reads where it made 42. The task that moves the list onto the installed-firmware graph removes them.
2. C12 changes nothing: an address of null in `$uuids` matches no node.
3. S56 (the description's "needn't be run again" taken out) survives, and finding 1 changes that sentence. Its words are a reviewer's to check, as the test plan says of AC7.
4. No graph suite of the four run fails when `lock` or `supersetsOf` matches one label alone (C16, C17, and C02 and C15 but for FS6): their seeds' headers carry both labels. That gap is older than this story. FS5 does fail when `supersetsOf` matches `NostrEvent` alone (C14).
5. Nothing here ran on Neo4j. Whether the label union with `IN $uuids` uses the uuid index is unmeasured; at 41 addresses it matters little.
6. The new suite's title and header comment each hold an em dash, as every suite's title in the folder does.

## Probes

Each through `seedFirmwareFixtures.statusFirmware`, over the graph one real seed-firmware run leaves (460 nodes), changed by hand as said.

| Probe | Graph | Answer |
|---|---|---|
| a | dog's link to its superset removed | 'all', none missing; `supersetsOf` refuses dog `not-installed` (finding 2) |
| a2 | only the 41 headers, each a letter | 'all', `installedBy` 'install'; `supersetsOf` refuses every slug (finding 2) |
| b | today's install, then seed-firmware | 'all', `withLetters` 41, `installedBy` 'seed-firmware', `installedVersion` 1.0.0, no sentence about letters |
| c | seeded, every header removed | 'none', `installedBy` and `installedVersion` null, `seeded` 1.0.0; "Firmware is not installed…", then the sentence about `seeded` |
| d, d2 | a second node at dog's address with a letter, after the first and before it | 41 present, `withLetters` 1 both ways |
| e | dog's header given `NostrEvent` | `withLetters` 1, "40 of them have no letter yet" |
| e2 | every header but dog's given `NostrEvent` | `withLetters` 40, "1 of them has no letter yet … count it missing until it is signed" |
| f | twelve headers removed | 'some', 29; ten named, "and 2 more" |
| f2 | ten headers removed | 'some', 31; ten named, no "more" |
| g | the installed-firmware graph removed | 'all', `installedBy` null, "with neither install's record in the graph (no letter, and no installed-firmware graph); this instance carries 1.0.0" |
| g2 | no assistant key, an empty graph | 'none', 0 of 41, `seeded` null; `readInstallState` asks for `39998:null:<slug>`; the note points at seed-firmware (finding 3) |
| h | the manifest's version made 1.1.0 | 'all', `version` 1.1.0, `installedVersion` 1.0.0; the note names 1.0.0 only (finding 1) |
| i | dog's header left with `ListHeader` alone | 'some', dog missing, and `supersetsOf` refuses dog: the two agree |

## Mutations

Ids: C in `src/operations/catalog/graph/_concepts.js`, S in `src/operations/catalog/lifecycle/status.js`. Every mutation ran against `status-firmware`, `status` and `seed-firmware`'s SF9, the one test of that suite's 40 that reads status (the suite's own file, loaded with the others filtered out). C01, C02 and C14 to C17 also ran against `graph/create-concept`, `concept-writes-take-header-lock`, `create-set` and `add-property`.

79 runs, 53 killed and 26 survived.

| Id | Mutation | Result | Killed by |
|---|---|---|---|
| C01 | the constant is `NostrEvent` alone | killed | FS1, FS4, FS5, FS6, SF9 |
| C02 | the constant is `TapestryNode` alone | killed | FS6 |
| C03 | `firmwareHeadersIn` matches `NostrEvent` alone | killed | FS1, FS4, FS5, FS6, SF9 |
| C04 | every header found has a letter | killed | FS1, SF9 |
| C05 | no header found has a letter | killed | FS2 |
| C06 | the letter is read from `TapestryNode` | killed | FS1, SF9 |
| C07 | two nodes at one address: the last row decides the letter | survived | |
| C08 | a letter needs an earlier row to have one | killed | FS2, P3 |
| C09 | every slug with an address is present | killed | FS3, FS4, FS5, P3 |
| C10 | every present slug has a letter | killed | FS1, P3, SF9 |
| C11 | a slug given twice is answered twice | survived | |
| C12 | a slug with no address is asked for too | survived | |
| C13 | `present` comes back in reverse order | survived | |
| C14 | `supersetsOf` matches `NostrEvent` alone | killed | FS5, FS6 |
| C15 | `supersetsOf` matches `TapestryNode` alone | killed | FS6 |
| C16 | `lock` matches `NostrEvent` alone | survived | |
| C17 | `lock` matches `TapestryNode` alone | survived | |
| C18 | `withLetters` is `present` | killed | FS1, P3, SF9 |
| C19 | the read asks for no address | killed | FS1, FS2, FS4, FS5, P3, SF9 |
| C20 | the address filter is inverted | killed | FS1, FS2, FS4, FS5, SF9 |
| C21 | the read runs only when there is no address | killed | FS1, FS2, FS4, FS5, P3, SF9 |
| C22 | only a row with a letter counts as present | killed | FS1, FS4, FS5, P3, SF9 |
| S01 | the list is `readInstallState`'s installed slugs alone | killed | FS1, FS3, FS4, FS5, SF9 |
| S02 | the list is its missing slugs alone | killed | FS2, P3 |
| S03 | the count is `readInstallState`'s again (the bug) | killed | FS1, FS4, FS5, P3, SF9 |
| S04 | 'none' when no header has a letter | killed | FS1, FS4, P3, SF9 |
| S05 | 'all' and 'some' swapped | killed | FS1, FS2, FS4, P3, SF9 |
| S06 | 'all' only when every header has a letter | killed | FS1, P3, SF9 |
| S07 | `installedBy` isn't forced null when `installed` is 'none' | survived | |
| S08 | letters win over the installed-firmware graph | survived | |
| S09 | a seeded instance answers 'install' | killed | FS1, FS4, SF9 |
| S10 | 'install' with no letter | killed | P3 |
| S11 | 'seed-firmware' with neither record | killed | P3 |
| S12 | 'install' only when every header has a letter | killed | P3 |
| S13 | `installedVersion` is the version carried | survived | |
| S14 | `installedVersion` from `seeded` whatever `installedBy` says | survived | |
| S15 | today's install answers the version carried | killed | FS2, P3 |
| S16 | the count with no letter includes the missing | survived | |
| S17 | the sentence about letters when every header has one | killed | FS2 |
| S18 | no sentence about letters | killed | FS1 |
| S19 | that sentence names `GET /api/ready` alone | survived | |
| S20 | no singular in that sentence | survived | |
| S21 | `conceptsInGraph` is `readInstallState`'s count | killed | FS1, FS4, P3, SF9 |
| S22 | `concepts` is how many are present | killed | FS4, P3 |
| S23 | `missing` is `readInstallState`'s | killed | FS1, FS4, FS5, P3, SF9 |
| S24 | `withLetters` is how many are present | killed | FS1, P3, SF9 |
| S25 | `withLetters` is `readInstallState`'s count | killed | P3 |
| S26 | `version` is the installed one when there is one | survived | |
| S27 | `installedBy` always null | killed | FS1, FS2, FS4, P3, SF9 |
| S28 | `installedVersion` always null | killed | FS1, FS4, SF9 |
| S29 | `seeded` always null | killed | FS1, SF9 |
| S30 | 'none': the sentence doesn't name seed-firmware | killed | FS3 |
| S31 | 'none': the sentence doesn't name the version carried | killed | FS3 |
| S32 | the first sentence doesn't say when | survived | |
| S33 | today's install: no word that it records no version | killed | FS2 |
| S34 | today's install: the version carried isn't named | killed | FS2 |
| S35 | neither record reads as today's install | survived | |
| S36 | the first sentence never names a version | killed | FS1 |
| S37 | the first sentence names the version carried as the one installed | survived | |
| S38 | 'all' reads as "partly installed" | killed | FS1, FS2 |
| S39 | one missing slug named, not ten | survived | |
| S40 | every missing slug named | survived | |
| S41 | "and 0 more" at exactly ten | survived | |
| S42 | the "more" count is the whole list's | survived | |
| S43 | partly: "41 of its 41" | survived | |
| S44 | partly: the missing aren't named | killed | FS4, P3 |
| S45 | no "Nothing has been installed by lifecycle seed-firmware yet" | killed | P3, SF9 |
| S46 | `installedBy`'s enum has no null | killed | FS7 |
| S47 | `installedBy`'s enum has no 'install' | killed | FS7 |
| S48 | `installedVersion` isn't nullable | killed | FS7 |
| S49 | `withLetters` isn't declared | killed | FS7 |
| S50 | `installed`'s description says the old thing | killed | FS7 |
| S51 | `seeded` is never read | killed | FS1, FS4, P3, SF9 |
| S52 | a sentence stands before the answer | killed | FS1, FS2, FS3, FS4 |
| S53 | a header read that throws reads as 'none' | survived | |
| S54 | 'none' with a `seeded` record takes the "partly" sentence | survived | |
| S55 | a `readInstallState` that throws is swallowed | survived | |
| S56 | `installed`'s description loses "needn't be run again" | survived | |
| S57 | `installedBy` isn't nullable | killed | FS7 |

Survived (26):
- Finding 1 (3): S13, S26, S37.
- Finding 4 (21): C07, C11, C13, C16, C17, S07, S08, S14, S16, S19, S20, S32, S35, S39, S40, S41, S42, S43, S53, S54, S55. C16 and C17 are also Left 4, older than this story.
- Left (2): C12 (changes nothing), S56 (a description's words).

## Verdict

**PASS WITH FIXES**

The bug is fixed and the fix is the right size: one constant, one read, and a part that counts by them. A seeded instance now reads 'all' with the install and version named, today's install reads as before with its letters counted, and the old count put back fails five tests. Finding 1 should be fixed before the merge, since it makes the story's own sentence, "needn't be run again", untrue after any upgrade that carries a new firmware; it is one branch in `firmwareSentence`, three descriptions and one test. Finding 2 is a sentence to correct in the ADR and one to add to a description. Finding 3 is one branch and one test. Finding 4 is tests; the seeded graph with its headers gone, both installs, and a read that throws are the ones to write first.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once finding 1 is fixed. `scripts/harness-lint.sh` reports L1 against the story from the moment this file is added until then.

## Fixes

| Finding | Commits | What changed |
|---|---|---|
| 1, a newer firmware carried | `8ac8121f7` (FS8, red), `b590a8141` | The first sentence names the version installed and the one carried, counts the carried firmware's concepts, and says lifecycle seed-firmware updates it. `installed`'s description, the operation's description and the CLI skill say 'all' with `installedVersion` equal to `version` leaves nothing to do. AC7 and ADR 0069 Decision 4 match. |
| 2, status and the guard can disagree | `b590a8141` | Recorded, not fixed: ADR 0069's Options and Consequences say where, `installed`'s description says a write also needs each superset, AC5 says "on the graphs either install leaves". |
| 3, no assistant key | `8ac8121f7` (FS9, red), `b590a8141` | The note says the instance has no assistant key and nothing can be installed until it has one. |
| 4, surviving mutations | `8ac8121f7`, `d1f3a305e` | FS10 to FS15, P3b, and FS1, FS2, FS4, FS6 and FS7 extended. |
| 5, wording | `8ac8121f7` (FS1, FS4, FS13, red), `b590a8141` | "of the concepts in the graph"; seed-firmware's time given once; `installedBy`'s description says "whichever install wrote the headers first"; FS7 checks every answered key is declared; ADR graph-operations-foundation/0001's firmware row points at ADR 0069. The "Install it first (POST /api/firmware/install)" refusals stay: the words are in eleven refusals across nine files, several for an instance with no assistant key, where seed-firmware refuses too; the task that makes seed-firmware the install changes them together (ADR 0069 Amendment 1). |

### Mutations rerun

At `b590a8141`, in a detached worktree in a scratch folder, each against `status-firmware` and `status`. The ids are this review's, rewritten for the code as it now stands; S37 is split in two, since the newer-version branch is new.

| Id | Result | Killed by |
|---|---|---|
| C07, C11, C13 | killed | FS15 |
| C16, C17 | killed | FS6 |
| S07, S14, S54 | killed | FS10 |
| S08 | killed | FS11 |
| S13, S26 | killed | FS8 |
| S16, S43 | killed | FS4 |
| S19 | killed | FS1, FS13 |
| S20 | killed | FS13 |
| S32 | killed | FS1 |
| S35 | killed | FS14 |
| S37a (`what` names the carried version as installed) | survived at `b590a8141`; killed by FS2 at `d1f3a305e` | FS2 |
| S37b (the newer-version branch never taken) | killed | FS8 |
| S39, S40, S41, S42 | killed | FS12 |
| S53, S55 | killed | P3b |
| F3 (the no-assistant branch never taken) | killed | FS9 |

C12 and S56 are left, as Left 2 and 3 say.
