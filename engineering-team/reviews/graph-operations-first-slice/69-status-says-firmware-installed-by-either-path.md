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

## Round 2 (follow-up: the NostrEvent label)

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff origin/staging..ce4f958d1` (two commits: `51ee611d8` the tests, `ce4f958d1` the words and ADR 0069 Amendment 2).

### Claims checked against the code

| Claim | Where it was checked | Holds |
|---|---|---|
| export nostr records a letter in `id`, `created_at`, `sentTo` and `sentIds`, and adds no `NostrEvent` label | `src/operations/catalog/export/_record.js`: `SET_LETTER` sets `id`, `created_at`, `sentTo`; the next statement sets `sentIds`; no statement sets a label; line 25 says so. `_letters.js` only reads labels | yes |
| today's install labels each header `NostrEvent` | `src/firmware/install.js` imports each signed header with `buildImportCypher` (`src/api/neo4j/eventSync.js` lines 214 to 225: `SET x:NostrEvent`, `MERGE (e:NostrEvent {uuid})`) | yes |
| `GET /api/ready` and `GET /api/firmware/install-status` count that label | `readInstallState` in `src/api/firmware/index.js` line 140 matches `(h:NostrEvent {uuid})`; `ready.js` compares its `installedCount` with `totalCount` | yes |
| `withLetters` counts the same label, and the count didn't change | `firmwareHeadersIn`'s query is untouched: `h:NostrEvent AS letter` | yes |
| "no header labelled NostrEvent, and no installed-firmware graph" in the first sentence | `installedBy` is null only when `seeded` is null and `withLetters` is empty | yes |
| status reads the install and version from the graph at `39999:<assistant>:installed-firmware` | `seeded()` and `installedGraphAddress` in `_seed.js` | yes, with finding 1 |
| a release is installed by importing a tapestry graph file (format `tapestry-graph-file`, book `firmware-from-file`) | neither name is in `origin/staging`; both are on `origin/feat/firmware-from-file` | see finding 3 |

### Findings

1. **Medium. Amendment 2 item 4 leaves out seed-firmware's mark, so an import that follows it gets `seeded: null`.** Item 4 says the import must write the installed-firmware graph "as seed-firmware does, with `installedFirmware.version` and a `source.kind` naming the file". `seeded()` reads three things, through `installedGraphOf` (`_seed.js` lines 78 to 91 and 801 to 813): a node labelled `NostrEvent` or `TapestryNode` at the address; a `json` tag on it (inline, or an LMDB reference that resolves) holding an object with an `installedFirmware` object; and the node's own `installed` property, a JSON object. Without the `installed` property `seeded()` answers null, and status then says neither install's record is in the graph. A node at that address without the mark also makes a later seed-firmware refuse `address-held`.
   - **Fix:** list the three in item 4, and say the `installed` property on the node is part of the mark. Say too that the import has to write that property itself if the file doesn't hold it.
2. **Medium. Item 4 says status will "give a version and an install", but status would name the wrong install.** `installedBy` is `'seed-firmware'` whenever `seeded` isn't null (`status.js` line 239); it never reads `seeded.source.kind`. An import that writes the graph as item 4 asks reads as `installedBy: 'seed-firmware'`, and the note says "put there by lifecycle seed-firmware at …". Item 3 says `installedBy` "should take the import's name", and neither item says status must change for that.
   - **Fix:** add to item 4 that, until status reads `source.kind`, such an instance reads as `'seed-firmware'`, and that the import's task changes `installedBy` and the first sentence to read it.
3. **Medium. Item 3 sits beside ADR 0043 Decision 8 without saying how the two relate, and it cites a book that staging doesn't hold.** ADR 0043 Decision 8, and this ADR's own "A release install" bullet, say seed-firmware installs a pinned release. Item 3 says a published release is installed by importing a tapestry graph file. The bullet now holds both sentences. The `firmware-from-file` epic, on `origin/feat/firmware-from-file` only, says its import uses no release pin and that signed releases stay the later end state.
   - **Fix:** in item 3, say the file import is the first way firmware is installed from outside the repo and that ADR 0043's pinned release stays the later one (or that this supersedes it, if that is the ruling). Say the book and `docs/TAPESTRY_GRAPH_FILE.md` are not in staging yet.
4. **Low. Three reworded descriptions are pinned by no test** (survivors M12, M13, M14 below): `installedBy`'s, `installed`'s and the operation's. An agent reads all three. FS7's check of `installed`'s description, `/either install|with a letter or without/`, still accepts the old words.
   - **Fix:** in FS16, assert that `installed`'s and `installedBy`'s descriptions and `status.description` match `/NostrEvent/` and don't match `/a letter backs|with a letter or without|has a letter|signs a letter/`; drop `with a letter or without` from FS7's pattern.
5. **Low. "Letter" still stands for the label in test names, messages and the test plan.** Nothing says "until they are signed" any more outside Amendment 2's quotation of the old note and the tests that forbid it. `clients/cli/skill/SKILL.md` (line 57) and the catalog row are clean. What is left:
   - `test/operations/lifecycle/status-firmware.test.js`: header lines 14 and 16; the titles of FS1 ("no letters"), FS2 and FS11 ("every header a letter", "no sentence about letters") and FS15 ("with a letter either way round"); the comment at line 89 ("count letters only"); the messages at lines 92, 104 and 287.
   - `test/operations/lifecycle/status.test.js` line 220 (P3's title, "with a letter or without one") and line 224 ("slug → has a letter").
   - `test/operations/lifecycle/seed-firmware.test.js` line 391 ("no letters").
   - The test plan, line 14 ("every header but dog's given a letter"), line 23 (FS2, "no sentence about missing letters") and line 25 (P3, "two without a letter").
   - `BIBLE.md` line 446, from story 37: `install-status` "counts the headers a letter backs (`NostrEvent`)". It is outside this follow-up's list and says the same wrong thing.
   - **Fix:** say "labelled NostrEvent" in each. The query's alias `AS letter` and the name `withLetters` stay, as Amendment 2 item 2 rules.
6. **Low. The note's "until those readers count the node at each address" names one of two ways the label arrives.** An import of the letter gives the node `NostrEvent` back (`src/api/normalize/helpers.js` lines 74 to 79, `eventSync.js` line 216). The sentence is true while it shows, since it goes once the label is there.
   - **Fix:** none needed in the note; one line in Amendment 2 item 1 would record it.
7. **Nit.** The amendment, story and test plan are dated 2026-12-10; the commits are 2026-12-09 20:37 -0500. The operation's description, re-added as one line, still holds an em dash that staging already had ("its last run — who ran it").

### Repo rules

No person's name and no task id in the diff or the two commit messages. No file changed under `src/operations/rules/`, `src/firmware/`, `firmware/`, `src/api/firmware/`, nor `docs/GRAPH_RULES.md` or `_seed.js`. No em dash in a newly written string (nit 7 is staging's).

### Mutations

At `ce4f958d1`, in a detached worktree in a scratch folder, each against `status-firmware` and `status`. Both suites passed unmutated (16 and 10). `status` killed none. 17 runs, 14 killed and 3 survived.

| Id | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | the note is the old sentence ("no letter yet … until they are signed") | killed | FS1, FS4, FS13, FS16 |
| M2 | the note drops "whether or not export nostr has signed them" | killed | FS13, FS16 |
| M3 | the note says "no letter" for "no NostrEvent label" | killed | FS1, FS4, FS13, FS16 |
| M4 | the note drops "until those readers count the node at each address as status does" | killed | FS13 |
| M5 | the note ends "until they are signed" after the new clause | killed | FS13, FS16 |
| M6 | the singular "has" is "have" | killed | FS13 |
| M7 | the singular "signed it" is "signed them" | killed | FS13 |
| M8 | the note drops `GET /api/firmware/install-status` | killed | FS1, FS13 |
| M9 | the first sentence says "no letter" for "no header labelled NostrEvent" | killed | FS16 |
| M10 | `withLetters`' description is the old one ("a letter backs") | killed | FS16 |
| M11 | `withLetters`' description drops the export nostr sentence | killed | FS16 |
| M12 | `installedBy`'s description is the old one ("signs a letter for each header … has a letter") | **survived** | |
| M13 | `installed`'s description says "with a letter or without one" | **survived** | |
| M14 | the operation's description says "how many of those a letter backs" | **survived** | |
| M15 | the note's sentence shows when no header is unlabelled (`> 0` to `>= 0`) | killed | FS2, FS11 |
| M16 | the query counts a header that holds a letter's `id` too | killed | FS16 (`withLetters` 41, not 0) |
| M17 | the unlabelled count is always 0 | killed | FS1, FS4, FS13, FS16 |

FS16 alone kills M9, M10, M11 and M16. Finding 4 covers the three survivors.

### Verdict

**PASS WITH FIXES**

The reworded note, `withLetters`' description and the first sentence are true against `_record.js`, today's install and the two routes, and the tests hold them. Findings 1 and 2 should be fixed before the merge: Amendment 2 item 4 is the instruction the import's task will follow, and as written it produces `seeded: null` or the wrong install's name. Finding 3 needs a ruling on how the file import stands beside ADR 0043. Findings 4 and 5 are small and can ride with them.

### Round 2 fixes

| Finding | Commit |
|---|---|
| 1. Item 4 lists the three things `seeded()` needs: the node at the address, its `installed` mark, and its `json` tag with `installedFirmware` and `graph.nodes` | `2f2b3c86a` |
| 2. Item 4 says `installedBy` doesn't read `source.kind`, so such an import reads as `'seed-firmware'` until status changes | `2f2b3c86a` |
| 3. Item 3 says the file import was settled on 2026-12-09, that its book and format are open in a pull request and not on staging, and that how it meets ADR 0043 Decision 8 is that book's decision | `2f2b3c86a` |
| 4. FS16 pins `installed`'s, `installedBy`'s and the operation's descriptions; FS7 no longer accepts "with a letter or without" | `680c6f1e1` |
| 5. Test titles and messages (`status-firmware`, P3, SF9) | `680c6f1e1` |
| 5. The test plan's lines and `BIBLE.md`'s install-status sentence | `2f2b3c86a` |
| 6. Item 1 records that importing the letter gives the label back; `withLetters`' description, the ADR's table and the catalog row say the label comes from importing an event | `2f2b3c86a` |
| 7. Amendment 2, the story's follow-up and the test plan's follow-up dated 2026-12-09. The em dash is staging's and stays | `2f2b3c86a` |

M12, M13 and M14, rerun at `2f2b3c86a` in a detached worktree (removed afterwards): each killed by FS16.
