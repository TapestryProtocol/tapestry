# Review: Story 120, the list at its end state, and the docs

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff origin/staging...HEAD` (three commits: design `adbf67d88`, failing tests `567fa7506`, code `52a27acb0`).

## Quality gates

- [x] The full gate, `node test/test.js`, at `52a27acb0`: 594 suites, 11,328 passed, 3 failed, 670 skipped. The three failures are P1 to P3 of `router-stream-limit-on-connect`, where macOS's `sed` refuses the router patch's command. They fail the same way in a copy of `567fa7506` and touch nothing of this story.
- [x] The story's suites at `52a27acb0`: `firmware-files-readers` 10 passed, `firmware-reading-docs` 9, `concept-nodes-word-types` 3, `firmware-nodes-hold-their-concepts-keys` 11, `route-firmware` 11, `core-nodes-graph-slug` 12, `firmware-from-list` 33.
- [x] The failing-tests commit was red for the reasons the plan gives. In a copy of `567fa7506` outside the repository: FL1, FL4, FL8, FL9, FL10, CN3 and DR1 to DR8 fail; CN1, CN2, FN1 and RF9 pass.
- [x] The reviewer read the story, ADR 0120's ten decisions and four questions, the test plan, the whole diff, `src/api/normalize/firmware.js` at both ends, `src/lib/installedFirmware.js`, `src/api/firmware/carried.js`, `src/api/firmware/index.js`, `src/api/firmware/installRoute.js` and `tools/firmware-on-boot.sh`.
- [x] 59 mutations, one at a time, six suites run against each, each file put back with `git checkout -- <file>` and `git status` checked clean before the next: 47 killed, 12 survived (findings 2, 3, 5 and 6).
- [x] No protected path is in the diff: `git diff --stat origin/staging...HEAD` over `src/firmware`, `firmware`, `src/operations/rules`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` prints nothing.
- [x] No person's name and no task id in any added line or commit message. The one hit of the search is BIBLE's "Last updated" line, whose older entries were there before.
- [x] `scripts/harness-lint.sh` is clean. The CHANGELOG row for `AGENTS.md` is there and names no one.
- [x] `~/.tapestry/lmdb` doesn't exist after the runs. The tree is clean but for this file.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1. `LISTED` is the five, in the ADR's order. `compare(ROOT)` answers no problem. The suite's header says the list is at its end state and gives each file's reason.
- [x] AC2. `_concepts.js` line 260 is Decision 2's line and nothing else in the file changed. CN1 to CN3 hold the eight nodes, the copy and the load. Mutations C1 to C5 are killed.
- [x] AC3. The module exports the six. The nine exports are gone with their functions, `loadConcepts` and the `_concepts` cache. The module no longer requires `src/lib/jsonSchemaWordTypes.js`.
- [x] AC4. FL10 holds each of the six to a listed caller. A seventh export fails (X7, X8, X10), and so does an export whose last caller goes (X11).
- [x] AC5. No file under `src/firmware/` is in the diff. The install's suites, `graph-rule-firmware` and the seed-firmware suites pass in the gate.
- [x] AC6. The five test readers take the list from `src/lib/jsonSchemaWordTypes.js`, and none asserts that the files module exports it.
- [ ] AC7 and AC8. The sentences are Decision 5's and Decision 6's, word for word. Two of them are false against the code (finding 1).
- [x] AC9. The three replacements are Decision 7's. The "Last updated" line is set. The boot-install sentence stays, and its new reason is right (below).
- [x] AC10, with the gaps of finding 3.
- [x] AC11, but for the three failures named above.

## What the review was asked to check

**Callers of the removed names.** A word search for each of the nine exports and for `loadConcepts` over every tracked file outside `engineering-team/` and the Markdown files finds no caller. The hits are `clearCache` as a method of `src/utils/customerManager.js` and inside a bundled worker under `public/`, five of the names as text in `test/operations/older-routes-read-graph.test.js`, which checks they are absent, and `allRelationshipTypes` in one test comment. The files module is required by 5 files under `src/` (carried.js names it in a comment only, so 4 require it) and 24 under `test/`, and by nothing under `tests/`, `tools/`, `scripts/`, `bin/`, `ui/`, `setup/`, `lib/` or `plugins/`. No file reaches the module by a computed name: the one `fw[name]` in the tests, in `test/helpers/conceptGraphRoutesChild.js`, is over the reader. Every `firmware.JSON_SCHEMA_WORD_TYPES` left in `src/api/normalize/index.js` is over `src/lib/routeFirmware.js`.

**`loadConcepts`.** It was never an export. The base's `module.exports` holds fifteen names and `loadConcepts` is none of them. Its two callers were `getConcept` and `allConcepts`, so it goes with them, and Decision 3's table says so in the row for those two. Nine exports went, and one internal function. The removal is inside the design. The test plan's FL9 lists it too.

**Question 1 of ADR 0120.** True. `handleApplyEnumerations` (`src/api/normalize/index.js`, lines 6002 to 6004) calls `carriedEnumerations()` and `carried()` inside the handler. `handleVersions` calls `carried()` at line 118 of `src/api/firmware/index.js`, and `readInstallState` calls `carried().version` at line 145, on each request. `carried.js` keeps no cache, so each call reads `manifest.json`. `src/firmware/install.js` posts to `/api/normalize/apply-enumerations` at line 1329.

**FH7.** The re-aim is needed. With this story's `_concepts.js` copied into the `567fa7506` tree, the old FH7 fails: it wanted `conceptNodes` to name the files module and it no longer does. The new FH7 wants none of the four graph files to name it, and mutations C1, C5 and L10 are killed by it.

**The boot-install sentence in BIBLE §7.** `tools/firmware-on-boot.sh` skips the install only when the status reads installed and the marker file holds the active version (lines 66 to 68), and writes the marker only after its own install answered success (line 77). An instance seed-firmware installed has no marker, so the script installs over it. The departure is right.

## Findings

### Blocking

1. **`KERNEL` is not the one place, and other code does build firmware addresses from slugs.** `docs/STACK.md` says "`KERNEL` is the one place that holds the assumption" and "No other code builds a firmware address from a slug." `AGENTS.md` §5 says "Code does not" and "held in one place". BIBLE §7 says "the one place" and then allows one exception, `conceptUuid(slug)` for today's install. A search of `src/` and `ui/src/` for `39998:` finds these builders of a firmware concept's address, each with a firmware slug written in the file or passed to it:

   | Where | Slug | Whose pubkey |
   |---|---|---|
   | `src/api/normalize/firmware.js:135` (`conceptUuid`) | any manifest slug | the assistant |
   | `src/firmware/install.js:360, 386, 424, 505, 519, 824, 975, 1099, 1238` | the manifest's slugs | the assistant |
   | `src/firmware/target.js:281, 282` | the manifest's slugs | the assistant |
   | `src/operations/catalog/lifecycle/_seed.js:267, 677` | a target's concept; `graph` | the assistant |
   | `src/operations/catalog/lifecycle/seed-firmware.js:159` | `concept-header` | the assistant |
   | `src/operations/catalog/graph/update-concept.js:89` | the slug a caller gives, to ask whether it is firmware's | the assistant |
   | `src/operations/catalog/graph/_properties.js:606` | `property`, in a refusal's text | the assistant |
   | `src/lib/event-tagging/handles.js:11, 14, 17` | `tag`, `nostr-event-tag`, `tagging-with-specific-tag` | the assistant |
   | `src/lib/event-tagging/taggings.js:46, 63` | `nostr-user-tag`, `nostr-event-tag` | the assistant |
   | `src/lib/tagging-edges/contract.js:73`, called from `sweep.js:90 to 93, 124` | `nostr-user-tag`, `tag` | two pubkeys |
   | `src/api/assistant/identificationTaggings.js:122` | `nostr-user-tag` | the assistant |
   | `src/api/trustedList/index.js:455` | `tag-pinning` | the assistant |
   | `src/api/strfry/tapestryBrainWrite.js:40, 99` | `tapestry` | the assistant |
   | `src/api/profile-tags/index.js:63 to 65` | `tag`, `nostr-user-tag`, `tag-pinning` | a fixed key |
   | `src/api/concept/pullClassThread.js:133` | `set` | a curator |
   | `ui/src/hooks/useProfileTags.js:11, 129` | `tag` | a fixed key, the assistant |
   | `ui/src/utils/publishProfileTag.js:24, 102` | `nostr-user-tag` | a fixed key, the assistant |
   | `ui/src/utils/publishTagPin.js:48, 131, 370` | `tag-pinning` | a fixed key, the assistant |

   The first five rows are the two installs, which the files serve. The last three are the UI files Decision 10 names. The ten rows between them are server code outside any install, and neither the ADR nor the docs name them. Five of the slugs they use (`tag`, `nostr-user-tag`, `nostr-event-tag`, `tag-pinning` and `tagging-with-specific-tag`) are not in `KERNEL.slugs`, which holds 17 of firmware's 41. A change to a slug or to the address rule means changing these files as well as the table, so the open-question cell in `docs/STACK.md` is wrong too.

   **Fix:** say what is true. In the three docs, `KERNEL` is where the reader holds the slugs and the address rule, and the code that asks the reader builds no address. Drop "No other code builds a firmware address from a slug" and "Code does not", or follow each with the list of files that still do. Add the ten server rows to Decision 10 as a follow-up beside the three UI files, and to the story's Out of scope. The open-question cell names the table and the follow-up. A check that would keep the list honest: a case that searches `src/` for a template literal beginning `39998:${` and compares the files found with a list in the suite.

### Non-blocking

2. **Three ways to reach the files pass the list test (medium).** The story says a developer who adds a file that reads the firmware's files gets a failing test. Mutation L7 adds `src/lib/zz-ext.js` with `require('../api/normalize/firmware.js')` and every suite passes: `requirers` matches `normalize/firmware'` and not `normalize/firmware.js'`. L8 requires the module through `path.join` and L9 reads `firmware/active/manifest.json` through `path.join(..., 'firmware', 'active', ...)`; both pass. The patterns are story 80's and Decision 9 leaves them, but this story calls the list its end state. FL9's own helper already allows the extension. **Fix:** in `requirers`, match `normalize\/firmware(\.js)?['"]`, and add the extension case to FL2. Name the `path.join` limit in the suite's header, or add a case that requires every file under `src/lib/` and `src/operations/` in a child and fails when the files module is in `require.cache`.

3. **Six doc sentences can be turned around and the docs suite still passes (medium).** AC10 says the suite fails when a doc again says the code reads firmware from the files.
   - A5: `AGENTS.md` §2 changed to "Server code reads the firmware files" passes. A2: the whole added sentence of §2 removed passes, since §5 still names the reader and `KERNEL` and DR4 reads the file whole.
   - S11: `docs/STACK.md` changed to say `carried.js` reads through the files module passes.
   - S8: "No other code builds" changed to "Other code builds" passes. After finding 1 the sentence changes anyway.
   - B10: BIBLE's boot bullet changed to say the boot install skips an instance seed-firmware installed passes. B11: "from `KERNEL` otherwise" changed to "from the files" passes.

   **Fix:** in DR4, check the card paragraph of §2 on its own: it names the reader and holds "from the graph". Add "reads the firmware files" to `OLD`; the sentence about the install says "read the firmware files" and does not match. In DR6, require the bullet that names `tools/firmware-on-boot.sh` to hold "runs today's signing install". The rest can stay.

4. **Two comments in `src/` say what this story made false (low).**
   - `src/lib/jsonSchemaWordTypes.js`, header: "`src/api/normalize/firmware.js` exports this same array for the readers that have not moved." It no longer does. FL8 checks the files module's text and not this file's.
   - `src/api/normalize/firmware.js`, above `categoryToSlug`: "The install and remove-from-concept's firmware check both read the manifest's categories through it." Only `src/firmware/install.js` calls it, as Context 5 says and FL10 pins. The line was already stale; the story rewrote the module's header and left it.

   **Fix:** drop the first sentence, and cut the second to the install.

5. **A new file reader inside the files module passes (low).** Mutation X12 adds an unexported `readConceptFile` that reads a concept's header file. No listed file calls it and nothing fails. Decision 4 is about exports, so this is outside it. It can stay.

6. **Smaller survivors (low).** A4: `firmware/*.json` is named twice in `AGENTS.md`, so the card can lose it and DR4 passes. B9: the "Last updated" line is not pinned, which AC9 asks for by hand only. Both can stay.

7. **"Five files" is the list's count (low).** `src/firmware/target.js` reads the folder's files with `fs` when seed-firmware hands it the folder. Decision 1 says so and keeps it off the list, and DR7 forbids a sixth path in STACK's bullet. The docs say five files "still read the firmware's files", which a reader will take as a count of readers. **Fix:** in BIBLE's paragraph, "`lifecycle seed-firmware`'s source, read through `src/firmware/target.js`".

8. **Documents (low).**
   - The test plan's table of files lists neither `firmware-from-list.test.js` nor DR9. The story's Departures name both.
   - The test plan's FL9 says the module "names none of" ten names and the next sentence calls them nine. The tenth is `loadConcepts`.
   - A hand-off that counts ten removed exports is one too many: nine exports and one internal function.
   - ADR 0120's status is still "Proposed".

### Left

1. **The docs' other sentences, checked against the code.** The install route's file is `src/api/firmware/installRoute.js`, and it runs `lifecycle seed-firmware` only after both passes answered success. The boot script runs `tapestry-keys` and then `installed-firmware-list` on a start where firmware is installed. `readInstallState` counts `NostrEvent|TapestryNode` on basis `list` and `NostrEvent` otherwise. `conceptAddress(slug)` exists and answers a kernel slug by the rule and any other slug from the list. The five listed files are the only files under `src/` the suite's patterns find, and four of them read through the files module.
2. **`KERNEL.slugs` holds 17 of firmware's 41 slugs.** BIBLE says "the slugs" sit in the table. For the other 24 the reader answers from the installed-firmware list. The sentence that follows says so.
3. **The gate's three failures.** They need GNU `sed`.
4. **The date line of `docs/STACK.md`** is unchanged, as Question 2 asks the owner.

## Mutations

59 run, 47 killed, 12 survived. Each ran against `firmware-files-readers`, `firmware-reading-docs`, `concept-nodes-word-types`, `firmware-nodes-hold-their-concepts-keys`, `route-firmware` and `firmware-from-list`.

| Area | Ids | Run | Killed | Survived |
|---|---|---|---|---|
| `src/api/normalize/firmware.js`: a removed export back with and without a caller, `loadConcepts` back, the word types back, a seventh export three ways, an export dropped, `install.js` without `conceptUuid` | X1 to X12 | 12 | 11 | X12 |
| The list: `_concepts.js` back on it, the count at 6, `carried.js` off it, a new requirer, a new folder reader, `LISTED` not exported | L1 to L11 | 11 | 8 | L7, L8, L9 |
| `_concepts.js` and `src/lib/jsonSchemaWordTypes.js`: the require reverted, the list written out, no copy, another order, the files module loaded beside it, the list not frozen | C1 to C6 | 6 | 6 | |
| `docs/STACK.md` | S1 to S12 | 12 | 10 | S8, S11 |
| `AGENTS.md` | A1 to A5 | 5 | 2 | A2, A4, A5 |
| `BIBLE.md` §7 and its date line | B1 to B11 | 11 | 8 | B9, B10, B11 |
| `src/lib/installedFirmware.js`: `headerKind` changed, `KERNEL` renamed | K1, K2 | 2 | 2 | |

Survivors by finding: L7, L8 and L9 are finding 2. S8, S11, A2, A5, B10 and B11 are finding 3. X12 is finding 5. A4 and B9 are finding 6.

First test to fail, for the mutations the brief names: a removed export back with a fake caller in `seed-firmware.js` (X2) FL9; `_concepts.js` back on the list (L1) FL1; FL1's count changed to 6 (L2) FL1; the list and the count both changed (L4) FL1, on the comparison with the code; `_concepts.js`'s require reverted (C1) FL1, CN1 and FH7; the old reading sentence back in `docs/STACK.md` (S1) DR1 and DR2; `carried.js` out of STACK's five-files bullet (S3) DR7; "construct handles deterministically" back in `AGENTS.md` (A1) DR4; BIBLE's old runtime sentence back (B1) DR5.

## Verdict

**PASS WITH FIXES**
