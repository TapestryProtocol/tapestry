# Review: Story 2 — The owner's safety switch, and the graph operations' firmware guards follow it

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff origin/staging...HEAD`: 0717a05fc (failing tests, with ADR Amendment 1 and the story's test-plan link) and 6cf943eca (implementation). HEAD is 6cf943eca on branch `A12.15.b-safety-switch`, 42 files. The merge base is the ADR commit 0719afe93, merged to staging in #519.
**Inputs:**
- story `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md` (AC-1 to AC-11, and its `## Deviations`);
- ADR `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md` (Accepted; Amendment 1 ratified at the test gate);
- test plan `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.test-plan.md` (rulings Q1–Q9);
- epic spec `docs/loom/A12.15.md` § A12.15.b;
- CLAUDE.md's invariants and the SBA-pubkey rule.

## Quality gates (run by reviewer, not trusted)

I didn't run the full `npm test` on this Mac, because it writes to the live agent-memory instance. Every run below went through the safe wrapper, one file at a time. The wrapper puts stubbed curl and docker first on PATH, points `BRAINSTORM_CONF_PATH` at a dead file, and uses dead endpoints. For the runs, I linked the main checkout's `node_modules` into the worktree. Afterwards I checked the link was a symlink and trashed it.

- [x] **Scoped gate (the orchestrator's run, which I was told to rely on).** `npm run gate:status`:

  > `20261220T070918Z-26470-b951 [a12-15-b] started 2026-12-20T07:09:18.040Z on 0717a05f+dirty — FAIL, exit 1, 8197 passed, 11 failed, 231 skipped, 443/443 suites; failed: router-stream-limit-on-connect, safe-to-merge-check`

  - It ran with the implementation not yet committed. The record's `dirtyCount` of 32 is the implementation's 31 files plus the `node_modules` link.
  - The run finished at 07:17:35Z, and 6cf943eca was committed at 07:18:33Z.
  - Both failures come from this Mac, not the diff:
    - router-stream-limit-on-connect's patch script uses GNU `sed -i`, which BSD sed refuses.
    - safe-to-merge-check's script calls curl, which the wrapper stubs.

    Neither suite reads a file this diff changes.
  - I didn't re-run the whole gate.
- [x] **The story's three suites, re-run at HEAD:**
  - `test/firmware-safety-switch.test.js`: 25 passed, 0 failed
  - `test/operations/graph/firmware-safety-locks.test.js`: 39 passed, 0 failed
  - `test/operations/graph/firmware-guards-over-today.test.js`: 3 passed, 0 failed
- [x] **The suites whose words or paths the diff touches, re-run at HEAD.** 32 files, all passing:

  | Suite | Passed | Suite | Passed | Suite | Passed |
  |---|---|---|---|---|---|
  | delete-set | 31 | delete-node | 40 | delete-concept | 58 |
  | slug-may-repeat | 42 | update-node | 47 | update-node-beside | 27 |
  | update-node-shared | 13 | describe-section | 9 | list-set-links | 13 |
  | list-element-moves | 7 | move-element | 45 | remove-from-concept | 36 |
  | unlink-set | 22 | update-concept | 13 | describe-concept | 21 |
  | add-property | 22 | update-property | 14 | remove-property | 11 |
  | remove-property-dry-run | 16 | set-schema | 12 | enumerate | 31 |
  | unenumerate | 17 | declare-shared | 14 | defer-sharing | 11 |
  | wire-to-shared | 20 | help-matches-answers | 24 | catalog-counts | 15 |
  | openapi-coverage | 13 | openapi-document | 10 | admin-action-sweep | 9 |
  | legacy-routes-owner-only | 22 | failure-answers-scan | 31 | | |
- [x] **`safebin:` lines:** none in any run above, any bite run or either probe.
- [x] **`bash scripts/harness-lint.sh`:** clean (0 violations) before this file was written. With this file added, it reports L1 against the story until its Status is Done. That is expected for a PASS whose Done flip is left to the coordinator.
- [ ] `npm run test:playwright`: not run. No UI file changes.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### Bite checks

For each row:
1. I backed the file up and made the scratch edit, which had to match exactly once.
2. I ran the named suites through the wrapper.
3. I restored the file from the backup and checked `git diff --quiet -- <file>`.

All 67 rows applied and were restored identical. At the end, `git status --short` showed only the `node_modules` link, which is now trashed.

The rows:
- **P:** the plan's table.
- **U:** each lock site left unconditional.
- **N:** each lock site thrown without the line.
- **B, T, D, I:** the plan's load-bearing, note, read and update-node rows. B10 to B12 are my additions.
- **O:** behaviours I looked for beyond the plan.
- **C01:** the plan's Option C row.

Every row the plan names fails at least the cases the plan expects, except the five O rows marked none (finding 4). The plan's table differs from the runs in a few places (finding 6).

| # | Guard taken out | Plan expects | Cases that failed |
|---|---|---|---|
| P01 | The reader lets a thrown read throw (`firmware-safety/index.js:27-28`) | R4, E1, FS2, L1c | R4, R5, E1 (switch suite); FS2, FS3, L1c (locks suite) |
| P01b | The reader answers `default` for a thrown read | (the same row) | R4, R5, E1 |
| P02 | `on === false` loosened to a falsy test (`:31-32`) | R3, FS2 | R3; none in the locks suite |
| P03 | A cache on the reader, first read kept | R5, FS2, FS3, L4a, L4b | R5, E2 (switch suite); FS2, FS3, L4a, L4b (locks suite) |
| P04 | PUT allows extra keys (`:69`) | E4 | E4 |
| P05 | PUT skips its `getOverridesStrict()` check, so its 500 path is gone (`:74`) | E5 | E5 |
| P06 | `PUT /api/firmware-safety` made `OWNER_READ` (`routeAccess.js:376`) | A1, A3 | A1, A3 |
| P07 | `OWN_ROUTE_REFUSALS.firmwareSafety` taken out (`settingsApi.js:77`) | S1, S2 | S1, S2 |
| P08 | `firmwareLocked()` always false | FS2, L1a–d, L4a, L4b | FS2, FS3, L1a, L1b, L1c, L1d, L2, L4a, L4b |
| P09 | `firmwareLocked()` always true | FS2, FS3, L3a–e, L4a, L5a, L5c, L6a, L6c, L8a–g, L9a | FS2, FS3, L3a–e, L4a, L4b, L5a, L5c, L6a, L6c, L8a–g, L9a, L9b, L9d |
| P10 | `lockRefusal` without the line | FS3, L1a–d, L4, FG3 | FS3, L1a, L1b, L1c, L1d, L4a, L4b; FG3 |
| U01 | Unconditional again: `_properties.js:672` | its L3 row | L3b, L3c, L9d |
| U02 | Unconditional again: `update-concept.js:90` | its L3 row | L3a, L8a, L8b, L8f, L9d |
| U03 | Unconditional again: `delete-concept.js:126` | its L3 row | L3a, L3e, L8a, L8b, L9b, L9d |
| U04 | Unconditional again: `_dispositions.js:89` | its L3 row | L3a, L3b, L9d |
| U05 | Unconditional again: `move-element.js:299` | its L3 row | L3a, L4a, L4b, L8d, L8f, L9d |
| U06 | Unconditional again: `remove-from-concept.js:127` | its L3 row | L3a, L4a, L4b, L9d |
| U07 | Unconditional again: `unlink-set.js:100` | its L3 row | L3a, L9d |
| U08 | Unconditional again: update-node (`opened` never true, `:244`) | its L3 row | L3a, L3b, L3d, L4a, L4b, L5a, L5c, L8c, L8f, L8g, L9d |
| U09 | Unconditional again: `delete-node.js:208` | its L3 row | L3a, L8d, L8f, L9a, L9d |
| U10 | Unconditional again: `_setTarget.js:66` | its L3 row | L3e, L6a, L8e, L9b, L9d |
| N01 | No line: `_properties.js:672` | its L1 row | L1a, L1b, L1c |
| N02 | No line: `update-concept.js:90` | its L1 row | L1a, L1b, L1c, L4b |
| N03 | No line: `delete-concept.js:126` | its L1 row | L1a, L1b, L1c |
| N04 | No line: `_dispositions.js:89` | its L1 row | L1a, L1b, L1c |
| N05 | No line: `say.firmwareMembership`, listed branch (`_memberships.js:158`), for move-element and remove-from-concept | its L1 row | L1a, L1b, L1c |
| N05b | No line: `say.firmwareMembership`, unlisted branch (`:157`) | its L1 row | FG3 |
| N07 | No line: `unlink-set.js:103` (listed branch) | its L1 row | L1a, L1b, L1c, L4b |
| N08 | No line: update-node's `theirs()` (`:140`) | its L1 row | L1a, L1b, L1c, L1d, L4a, L4b |
| N09 | No line: `delete-node.js:209` | its L1 row | L1a, L1b, L1c, L4b |
| N10 | No line: `_setTarget.js:67` | its L1 row | L1a, L1b, L1c |
| B01 | Load-bearing check removed: delete-concept (`:127`) | L8a | L8a |
| B02 | Load-bearing check removed: update-concept (`:92`) | L8a, L8f | L8a, L8f |
| B03 | Load-bearing check removed: update-node (`:318`) | L8c, L8f | L8c, L8f |
| B04 | Load-bearing check removed: delete-node (`:211`) | L8d, L8f | L8d, L9a |
| B05 | Load-bearing check removed: delete-set (`:105`) | L8e | L8e, L8f |
| B06 | Load-bearing check run before the lock (delete-node), so it fires with safety on | L1a, L1b | L1a, L1b, L8d |
| B07 | `acceptBreaking` not honoured (delete-node only) | L8b–e, L9a (all five) | L8d, L8f, L9a |
| B08 | Load-bearing applied to a description (`typeBreaks`) | L8c | L8c, L8f |
| B09 | Load-bearing applied to any relationship type (`kernelSection`) | L8g | L8g |
| B10 | `acceptBreaking` opens delete-node's lock with safety on (`:208`) | (reviewer's) | L1a, L1b |
| B11 | `acceptBreaking` opens delete-concept's lock with safety on (`:126`) | (reviewer's) | L1a, L1b |
| B12 | `acceptBreaking` changes an own delete's answer (delete-node `:273`) | (reviewer's) | L9c |
| T01 | Delete note left out: delete-node (`:273`) | L9a | L9a |
| T02 | Delete note left out: `noteOf` (`_removal.js:590`) | L9b | L9b |
| T03 | Delete note added to own deletes: delete-node | L9c | L9c |
| T04 | Delete note added to own deletes: `noteOf` | L9c | L9c |
| T05 | "safety" said in a load-bearing refusal | L9d | L9d |
| D01 | Firmware branch kept with safety off: list-element-moves (`:155`) | L6a | L6a |
| D02 | Firmware branch kept with safety off: list-set-links (`:173`) | L6a | L6a |
| D03 | Firmware branch kept with safety off: describe-section (`opened` false, `:127`) | L6a | L6a |
| D04 | Firmware branch kept with safety off: describe-concept's `writable` (`:299`) | L6c | L6c |
| I01 | update-node moves a beside section into the json tag (`:381`) | L5b | L5b |
| I02 | update-node records the json-tag change with `property` (`:494`) | L5a | L5a |
| I03 | `made-elsewhere` moved after the lock (delete-node) | L7b | L7b |
| C01 | Option C: the installed-firmware reader answers "not firmware" with safety off (`installedFirmware.js:547`, `:556`) | L6b, L7a | L3b, L5b, L5c, L6b, L7a, L8a, L8c, L8d, L8e, L8f, L9a, L9b |
| O01 | Amendment 1 item 1 taken out: the installed-firmware graph counted as a use again (`_removal.js:455`) | (reviewer's) | L3e, L9b |
| O02 | update-node refuses a set link's node whole even when opened (`:258`) | (reviewer's) | L3b, L5c, L9d |
| O03 | update-node's changed json tag not written (`:464`) | (reviewer's) | L5a, L8c |
| O04 | Deviation 3 taken out: `nodeChanged` back to `!beside` (`:481`) | (reviewer's) | **none** |
| O05 | Deviation 1 taken out: the firmware note on a dry run too (`_removal.js:590`) | (reviewer's) | **none** |
| O06 | Deviation 4 taken out: describe-section's rename `null` on unreadable JSON (`:166`) | (reviewer's) | **none** |
| O07 | describe-section answers `firmware-node` for a set link's node even when opened (`:150`) | (reviewer's) | **none** |
| O08 | describe-section leaves the opened json-tag section out of its answer (`:173`) | (reviewer's) | **none** |

The plan's "load-bearing applied to a move" row has no guard to take out: move-element has no load-bearing check. L8d's `lb-mv` holds that a move between relationship type's sets goes through.

### Probes of what no case pins

Both probes are scratch scripts, not committed. They run the real catalog through the operations harness over the locks suite's own fixtures.

**Probe 1, at HEAD, safety off:**
- **describe-section on the relationship superset's set-link node** answers `rename` `yes`, `fields` `no-section`, `whose` `firmware`. update-node of that node with a `fields` change refuses `no-section` (409). The read matches the write, and a node with no json tag behaves as Amendment 1 item 2 says.
- **describe-section on ROVER's dog section** answers `fields` `yes` and `rename` `yes`. Its `section` equals the json tag's dog section exactly.
- **remove-from-concept of LASSIE from dog** answers 200. Afterwards LASSIE's json tag still holds a `dog` section, `word.wordTypes` is still `["word","dog"]`, and its z tag still names dog's header (finding 5).
- **Dry runs of delete-node FIDO and delete-set GUARD** answer `would-delete` with no "next firmware install" sentence (deviation 1).

**Probe 2, safety on (no choice stored):** the SEEDED graph, with the installed-firmware list's entry for `39998:<SBA>:list` taken out. The list still names that concept's seven core nodes (`list-superset`, `list-schema`, and so on).
- **At HEAD:** delete-concept `list` dry run answers `would-delete` with no reasons. The real call answers 200 `deleted`, and the header is gone.
- **With only `_removal.js:455`'s new clause taken out (staging's read):** the dry run answers `blocked`, `in-use`. The real call answers 409 `in-use`, naming the "installed firmware" graph, and the header stays.

So with safety on, this delete went from refused to done (finding 3).

## Spec adherence

| AC | Tests | Result |
|---|---|---|
| AC-1 safety on by default, and when in doubt | R1, R3, R4, R6, E1; FS2; L1a–L1d, L2; FG3 | **Met, with one edge (finding 3).** No choice stored, safety on, and an unreadable file each give today's code, 409, today's words followed by the line once, and leave the graph byte for byte the same (L1a–L1c). I traced every changed line with safety on. Two other changes show to callers, and both are intended: the five load-bearing operations now take `acceptBreaking`, where it used to get 400 `unknown-input` (ADR § 3), and the declarations' `when` texts change (ADR § 5). B10 and B11 confirm `acceptBreaking` can't open a lock. |
| AC-2 reading the switch | E1, A1, A4 | Met. `OWNER_READ` (`routeAccess.js:375`). The real middleware lets the owner, an admin and local callers through, refuses customer and guest with 403, and refuses a signed-out caller with 401. |
| AC-3 flipping the switch | R2, R5, E2, E3, E5, E6, A1, A3; FS2, FS3; L4a | Met. `OWNER_ONLY_ACTION` (`:376`), so an admin gets 403 before the handler runs. There is no cache (P03), and off survives into a second process (E6). Nothing else writes the key back: every settings writer goes through `updateOverrides`, which keeps other keys. |
| AC-4 nothing else writes the choice | S1, S2, S3 | Met (`settingsApi.js:77`; P07). |
| AC-5 safety off opens the four locks | L3a–L3e, L5a–L5c, L4a | Met for the owner, an admin and local callers, and each write keeps its change entry, recorded by role (`byRole`). Each of the ten sites made unconditional again fails its L3 row (U01–U10). Amendment 1 item 1's exclusion is held by L3e and L9b (O01). |
| AC-6 the reads match | L2, L6a, L6b, L6c | Met. Each read's firmware branch kept with safety off fails L6a or L6c (D01–D04). describe-section on a set link's node and on an opened section matches update-node (probe 1), though no case pins either (finding 4). |
| AC-7 still guarded | L7a–L7e | Met. `made-elsewhere` stays ahead of every lock (I03 fails L7b). |
| AC-8 the load-bearing few | L1a/L1b (`acceptBreaking` rows), L8a–L8g, L10b | Met. Removing any operation's check fails its row (B01–B05), and so does running it before the lock (B06), applying it to a description (B08) or applying it to any type (B09). The words match Decision 3's table (Q5). |
| AC-9 what answers say | L9a–L9d | Met. The note appears on a real delete only (deviation 1), and no answer from a safety-off run mentions safety (L9d; T05). create-concept's note is now untrue with safety off, but AC-9 requires it unchanged (finding 2). |
| AC-10 back on keeps every edit | L1b, L4b | Met. The edits stay, and ROVER is refused under its edited name. |
| AC-11 the docs | U1–U5, L10a, L10b | Met. The catalog's convention line and rows; openapi's two routes under Firmware and its `/api/settings` PUT note; SKILL.md's "while firmware safety is on", with no new code span, so no `CITED_FIRST` row is owed (Q6); BIBLE §7, §11 and §14; CONFIGURATION.md's new section after "Publish policy". |

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behaviour beyond the story and ADR, apart from the five declared deviations, audited below.

## ADR adherence

- [x] **Decision 1, the switch** (`src/api/firmware-safety/index.js`, beside the publish switch).
  - `readFirmwareSafety()` (`:23-35`) calls `getOverridesStrict()` on every call, with no cache.
    - A thrown read gives `{ on: true, source: 'unreadable' }`.
    - Only a `firmwareSafety` object (not an array) holding a boolean `on` gives `source: 'owner'`. Anything else gives on, with `'default'`.
    - There is no environment or conf layer.
  - GET answers `{ success: true, on, source }`.
  - PUT:
    - It takes exactly `{ on: <boolean> }` (`:68-71`). Anything else gets 400 `bad-request` with `BAD_BODY`, word for word.
    - It calls `getOverridesStrict()` first (`:74`). If that throws, it answers 500 `settings-unreadable` with the publish switch's own sentence and writes nothing (Amendment 1 item 3; identical to `publish-policy/index.js:122`).
    - Then it calls `updateOverrides({ firmwareSafety: { on } })` and answers with a fresh read.
  - Other failures go through `answerFailure` with fixed sentences (`:54`, `:82`), which E7 holds.
  - The settings module is required lazily, as `publish-policy` does it.
- [x] **Routes and tiers.**
  - Registered beside the publish switch (`src/api/index.js:670-674`).
  - `GET` is `OWNER_READ` and `PUT` is `OWNER_ONLY_ACTION` (`routeAccess.js:373-376`).
  - `OWN_ROUTE_REFUSALS.firmwareSafety` holds the ADR's sentence word for word (`settingsApi.js:77`).
- [x] **Decision 2, the four locks.** `_firmwareSafety.js` provides:
  - `firmwareLocked()`, read fresh through `isFirmwareSafetyOn()`;
  - `lockRefusal()`;
  - `SAFETY_LINE`, word for word.

  I grepped `src/` for the four codes, `FIRMWARE_*.code`, `firmwareMembership(`, `theirs(` and the firmware tests. The results are exactly Decision 2's sites, and each is now conditional:
  - `_properties.js:672`, `update-concept.js:90`, `delete-concept.js:126` and `_dispositions.js:89`;
  - `move-element.js:299` and `remove-from-concept.js:127`. Both get the line through `M.say.firmwareMembership`, in both of its branches (`_memberships.js:154-159`), and these two sites are its only callers;
  - `unlink-set.js:100-104`, with both branches going through `lockRefusal`;
  - update-node's `theirs()` firmware branch (`:140`). It is reached only from `:254`, `:258` and `:312`, and each of those is gated on `!opened`;
  - `delete-node.js:208`;
  - `_setTarget.js:66`, the last branch of `targetRefusal`, which then answers `null`.

  The catalog's other firmware tests are facts and are unchanged: `describe-node`, `list-concepts`, `lookup-name`, `create-concept`, `_allMisfits` and `owedWordLink`. Two other refusals involve firmware items: Amendment 1's `in-use`, and the set link's `no-section`. Neither exists only because firmware made the item.
- [x] **update-node writes firmware's element in place** (Decision 2; Amendment 1 item 2).
  - **What `opened` is.** `opened` (`:244`) is exactly `theirs()`'s firmware case: not a person, not a placeholder, firmware-listed or own, and kept beside, with the switch off. It is read once per call, after the node lock. describe-section's `opened` (`:127`) is the same test, through `whoseOf`.
  - **Sections.**
    - A section held only in the json tag changes there (`inTag`, `:313`). The change is recorded with no `property` (L5a; I02).
    - A section kept beside the element stays beside it (`:311`; L5b; I01).
  - **Renames.**
    - A rename writes the name, tapestryValue and name tag, and renames the json tag's sections and the beside sections, each where it is (`:351-359`).
    - A set link's node gets through (`:258`; O02).
    - A node with no json tag reads as `{}`. A rename of it goes through, and a section change refuses `no-section` (`:314`; probe 1, Q2).
  - **The json tag.** `kept.base` comes from the node's own json tags, not from a firmware file (`_memberships.js:459-481`). It is written back inline only when it changed (`:395`, `:464`; O03).
  - **No schema bypass.** The opened path runs `element-fits-schema` and `enumerated-value-allowed` over the merged JSON for every changed section, renamed ones included (`:438-449`), as the kept-beside path does. `tolerate` records findings in place of refusing, as it does for the instance's own nodes. The name-in-use check runs on an opened rename.
  - **`keptIn`** is unchanged.
- [x] **Decision 3, the load-bearing few.**
  - `LOAD_BEARING` is `{ code: 'load-bearing', status: 409, when }`. `acceptBreaking` is an optional boolean on the five operations, and each declares `LOAD_BEARING` once (L10b).
  - Each check runs only past its firmware lock, so only with safety off:
    - delete-concept `:127`, the dry run too;
    - update-concept `:92`, only when the slug changes;
    - update-node `:318`, only on the opened json-tag path, only for relationship type's own concept and a kernel slug, and only when slug, alias or category actually changes. `typeBreaks` compares values, so giving the same value again passes;
    - delete-node `:211`, through `kernelType` over the node's json tag. JSON that can't be read counts as no kernel type, as the code reading it would;
    - delete-set `:104-106`, for the two sets found by runtime address, the dry run too (Amendment 1 item 4).
  - Each refusal writes nothing, carries `input: 'acceptBreaking'`, and never says "safety". A move between relationship type's sets isn't checked (L8d `lb-mv`).
  - **No other route to the same breakage with safety off.** I looked for one:
    - Renaming a kernel type can't change `relationshipType.slug`. `renamedJson` (`_elements.js:498`) rewrites a section's slug only when it equals `slug(oldName)`, and `slug('has tag')` is `has-tag`, never `HAS_TAG`. It never touches `alias` or `category`.
    - remove-from-concept can't take a kernel type out of relationship type when that is its last concept other than word: `node-has-a-concept` refuses.
    - unlink-set can't leave a non-empty relationship-type set unreachable: `not-empty` refuses.
    - The fields set and the relays set are found by address (`_fields.js:242`, `relaySource.js:67`), so unlinking them breaks nothing.
    - update-node refuses concept headers, core nodes and sets with `made-elsewhere`, so it can't rename a kernel concept.
- [x] **Decision 4, the reads.**
  - Each read checks the switch once per call:
    - list-element-moves (`:137`, `:155`);
    - list-set-links (`:160`, `:173`, and `deleteRefused` through `targetRefusal`);
    - describe-section (`:127`, `:149-150`, `:161-174`);
    - describe-concept's `writable` (`:299`).
  - The facts don't change with the switch. L6b holds:
    - describe-section's `whose` and `keptIn`;
    - describe-node;
    - list-concepts;
    - describe-concept's `firmware`.

    create-concept's and lookup-name's `firmware`, and `_allMisfits`, don't read the switch at all.
  - C01 confirms Option C would break both L6b and L7a.
- [x] **Decision 5, what answers say.**
  - The line is added through `lockRefusal` or `say.firmwareMembership`, exactly once.
  - `LOCK_WHEN` is appended to all seven declarations of the four codes (L10a).
  - The delete note is `FIRMWARE_NOTE`, word for word: on delete-node (`:273`), and through `noteOf` (`_removal.js:590`) for delete-set and delete-concept.
  - No answer says safety is off (L9d).
- [x] **Decision 6.** `made-elsewhere` still comes before every lock (L7b). The graph-rule concept's header is load-bearing (L8a `lb-gr-slug`).
- [x] **Decision 7, the docs.** As AC-11 above. The catalog's convention line and operation rows match the code.
- [x] **Amendment 1.**
  - **Item 1.** `_removal.js:455` adds `AND (e.uuid IS NULL OR e.uuid <> $installed)`, with `$installed = listAddress()`. A null `$installed` would drop every row, but it can't reach the read: with no assistant key, `K.firmwareUuid('graph')` is null and the read is skipped, and delete-set and delete-concept refuse `not-installed` first. The amendment's claim that "with safety on, nothing changes" has an edge (finding 3).
  - **Items 2–4:** as above.
- [x] **Consequences.** The two follow-ups are ledger rows `2026-12-20-installed-firmware-graph-unlocked` and `2026-12-20-unlisted-kernel-header-deletable`, in the form OPEN.md asks for.
- [x] **Other checks.**
  - No new dependency.
  - The files match the implementation notes.
  - The new helper is `_`-prefixed, so the catalog loader skips it.

## Deviations (Implementer) — audited

1. **A firmware delete's note appears on a real delete only.** Within bounds. A dry run deletes nothing, and the story's AC-9 and the epic spec both describe a delete that "goes through". Probe 1 confirms it. No case pins it (O05; finding 4).
2. **An opened rename renames the beside sections too.** Within bounds. It is what update-node's own path does on a rename ("each section's name and slug"). The implementation notes' "leave sections kept beside where they are" is about where they live, and this keeps them there. It writes `tapestryOwnSections` only when a section's name or slug followed the old name.
3. **An opened change to the node itself sets `letterOutOfDate` and drops the "kept beside" note.** Within bounds, and the truthful answer: the node's name or json tag no longer matches its letter. One consequence needs the owner's attention (finding 1). No case pins it (O04; finding 4).
4. **describe-section, opened, with JSON it can't read, answers `rename` `unreadable-json`.** Within bounds. update-node's opened path then refuses the rename `unreadable-json` too, because `M.jsonOf` (`:306`) throws first. So the read matches the write, as AC-6 asks. No case pins it (O06; finding 4).
5. **create-concept's note is unchanged.** AC-9 ("No other answer changes, with safety on or off") and L9d require this. But with safety off the note is untrue (finding 2).

## Concept-graph integrity

- [x] **Handles.**
  - `kernelConcept` and `kernelType` build kernel addresses through `conceptAddress` (`src/lib/installedFirmware.js:401`), which reads the assistant on each call.
  - update-node's load-bearing check uses `K.firmwareUuid('relationship-type')`.
  - `loadBearingSet` (`_firmwareSafety.js:116`) builds the two set addresses from `getOwnerAssistantPubkey()`.
  - `listAddress()` reads the assistant too.
  - The added lines hold no 64-hex literal and no `82b75e47`.
- [x] **Firmware reinstall:** not needed. No concept definition, schema or firmware file changes, and `git diff --stat origin/staging...HEAD -- firmware/ src/firmware/` is empty.
- [x] **Orientation:** the helpers read the installed-firmware reader's facts, not prose.

## Things tests can't catch

- [x] **Secrets:** none in committed files.
- [x] **Leftovers:** no debug logging, `console.*`, TODO or commented-out code in the added lines.
- [x] **Failure answers.** The switch's two handlers answer fixed sentences through `answerFailure`, and failure-answers-scan passes.
- [x] **Concurrency.**
  - Each lock site reads the switch once. update-node reads it once per call, after its node lock, and its three `theirs()` sites share that one read.
  - A load-bearing check never reads the switch again: it runs only past a lock that just passed.
  - So a flip in the middle of a call can make one call see both states only across separate sites or batch steps, which the ADR accepts, and it can never skip a load-bearing check.
  - The PUT's gap between check and write is the same as the publish switch's.
- [x] **Input validation.** The PUT body is checked exactly. `acceptBreaking` is declared boolean, so the operations layer refuses other types.
- [x] **Behaviour with safety on.** I traced each changed line with safety on.
  - update-node's `besideChanged` (`:397`, `:452`) replaces an unconditional write. With safety on it is true whenever a kept-beside field changed, because an unchanged call returns `unchanged` earlier (`:413`).
  - `nodeChanged` (`:481`) reduces to `!beside`, since a beside node that isn't opened can't be renamed and its base never changes.
  - So letters, notes and change entries are as before.

  Finding 3 is the one edge.
- [x] **Security.** Only the owner or a direct local caller can open firmware. The switch widens what writers may change, not who may write, and the general settings routes can't reach the key.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling, and no `package.json` change.

## Findings

### Blocking

None.

### Non-blocking

1. **should-fix: export nostr can now sign and send an opened edit to firmware's element, and the story puts that out of scope.** `src/operations/catalog/graph/update-node.js:481-486` (deviation 3); `src/operations/catalog/export/_letters.js:57-69`.
   - **What happens.**
     - With safety off, renaming firmware's element, or changing a section only its json tag holds, makes the node differ from its letter. update-node now says so: it sets `letterOutOfDate` and notes that "export nostr sends one that matches when the assistant signed it".
     - Firmware's elements are the assistant's kind-39999 letters, and `classOf` has no firmware test. export nostr's scope `node`, `graph` or `everything` would re-sign the edited element under the assistant's key and send it. Only the publish switch (`isPublishLocalOnly`) and the owner's protected concepts stop it.
   - **Why it matters.** The story's Out of scope lists "Publishing the owner's firmware edits, or sending them to other instances". The ADR's Consequences don't mention the export path. This follows from Decision 2 opening the writes at all; deviation 3 only makes it visible.
   - **Fix asked.** Record it: a sentence in ADR 0002's Consequences plus a ledger row, either for a firmware test in export nostr or for a decision that sending is fine. Or the owner ratifies it at this gate as part of deviation 3. I don't ask to undo the deviation.
2. **should-fix: create-concept's note is untrue with safety off.** `src/operations/catalog/graph/create-concept.js:23` (used at `:109`); deviation 5.
   - With safety off, create-concept of a firmware concept still answers "Writes to its properties or its schema are refused (firmware-concept)", though the next write goes through.
   - AC-9 and L9d hold the words, so the Implementer was right to leave them.
   - **Fix asked.** A ledger row, or a line in ADR 0002's Consequences, that names the outdated note for story 3 or a follow-up. The likely fix is a note saying those writes are refused while firmware safety is on.
3. **should-fix: Amendment 1 item 1 changes a delete with safety on, for a concept whose header the installed-firmware list doesn't name.** `src/operations/catalog/graph/_removal.js:455`, with `delete-concept.js:125-126`.
   - **What the amendment assumes.** The amendment says that with safety on nothing changes, because "the list names only firmware's items, and the firmware lock refuses them first". But delete-concept's lock asks only about the header, while the `listed` read checks every part's address.
   - **What probe 2 shows.** Take concept `list`, with its header removed from the list and its seven core nodes still listed, and safety on:
     - at HEAD, the delete goes through;
     - with staging's read, the same call is refused `in-use`.
   - **How likely it is.** It needs a list that names a concept's parts but not its existing header. A current seed-firmware run lists every firmware node already in the graph, so I can't show this happens on a real instance.
   - **The ledger row.** `2026-12-20-unlisted-kernel-header-deletable` calls its neighbouring case "from before the safety switch". That holds only when the list names none of the concept's parts.
   - **Fix asked (either one):**
     - Apply the exclusion only while the lock is open: pass `$installed` as `null` while `FS.firmwareLocked()`, and write the clause as `($installed IS NULL OR e.uuid IS NULL OR e.uuid <> $installed)`. With safety on, the read is then exactly today's. A row in L1 would pin it.
     - Or add one sentence to the ledger row and to Amendment 1 item 1 naming this edge.
4. **should-fix: deviations 1, 3 and 4, and two of describe-section's opened answers, have no case.** Each of these scratch edits left every case in the locks suite passing. These behaviours exist only with safety off, so no other suite can pin them:
   - O04: deviation 3, `update-node.js:481`;
   - O05: deviation 1, `_removal.js:590`;
   - O06: deviation 4, `describe-section.js:166`;
   - O07: describe-section on a set link's node with safety off, `describe-section.js:150`. AC-6 wants this to match update-node, which writes it;
   - O08: describe-section's opened `section`, `describe-section.js:173`.

   Probe 1 shows O05, O07 and O08's behaviours are right today.

   **Fix asked:** a case for each in `test/operations/graph/firmware-safety-locks.test.js`:
   - a dry-run row in L9a or L9b;
   - an L5 row on a lettered element, for `letterOutOfDate` and the dropped note;
   - L6a rows for describe-section on the set link's node and on ROVER's dog section;
   - a describe-section row on unreadable JSON.
5. **nit: an opened remove-from-concept leaves the old concept's marks on firmware's element.** `src/operations/catalog/graph/remove-from-concept.js:160-190`.
   - Probe 1: with safety off, removing LASSIE from dog takes away the membership link and leaves three marks: dog's section in the json tag, dog's key in `word.wordTypes`, and dog's z tag.
   - This matches the ADR: `keptIn` is unchanged, and a beside node's json tag is firmware's.
   - No rule flags it, because `word-types-hold-concept-keys` reports only keys a node lacks. The next install writes the node again.
   - A reader of the json tag still sees a membership the edges don't hold.
   - **Fix asked:** none in this story. One sentence in the ADR's Consequences would tell story 4's "Restore firmware's version".
6. **nit: the test plan's bite table differs from the runs in places.** `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.test-plan.md:164-166` and its load-bearing rows:
   - loosening `on === false` fails R3 but not FS2, since FS2 holds no falsy non-boolean `on`;
   - the thrown read also fails R5;
   - the cache also fails E2;
   - removing delete-node's load-bearing check fails L8d and L9a, not L8f.

   Every guard is still caught. **Fix asked:** none, unless the plan is touched again.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*

None new.
- The local-gate failures (router-stream-limit-on-connect, safe-to-merge-check, failure-answers-walk's `HOME`, and mcp-server) are the ones story 1's review recorded.
- With a PASS verdict, the review template's "On PASS" heading after the verdict doesn't misread (OPEN.md row 28).

## Verdict
**PASS**

**Why it passes:**
- Every acceptance criterion is met and covered by a case that fails without its guard. All 67 bite checks were caught, apart from the five uncovered behaviours in finding 4.
- The ten lock sites are all found and all follow the switch.
- The facts don't move.
- The load-bearing checks run only with safety off and can't be opened by `acceptBreaking` with safety on.
- Pubkeys are read at runtime.
- With safety on, every changed line behaves as before, apart from finding 3's edge.

**What's left is non-blocking.**
- Findings 1 to 3 are records the owner should see before merge. Finding 3 also offers a small code fix that would make AC-1 exact.
- Finding 4 asks for cases pinning behaviour that probe 1 shows is right today.

The independent pre-commit check (workflow 5, optional) was not applied.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. Left to the coordinator, as instructed, if the owner accepts this verdict.
- [ ] Completion detection: left to the coordinator, in the chat.


## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 6cf943eca..4c4e5f568`: three commits, 7 files, +332 −42. HEAD is 4c4e5f568 on branch `A12.15.b-safety-switch`.
- dba355605, tests: L1e (finding 3); L5d, L6d, L6e, L6f and L9e (finding 4); the test plan's case rows, fixtures and bite table (finding 6).
- 63e6b0a3d, records: ADR 0002 Amendment 2, items 1 and 2; ledger rows `2026-12-20-export-sends-opened-firmware-edits` and `2026-12-20-create-concept-firmware-note-outdated`; a paragraph added to `2026-12-20-unlisted-kernel-header-deletable`.
- 4c4e5f568, code: `_removal.js`'s `listed` read passes `$installed` as null while `FS.firmwareLocked()`, with the clause `($installed IS NULL OR e.uuid IS NULL OR e.uuid <> $installed)`.

**Inputs:** round 1 above (findings 1 to 6); the story; ADR 0002 with Amendment 2; the test plan; `origin/staging` at 30dd7bea9 for the `listed` read.

### What I ran

The rules were round 1's:
- I didn't run the full `npm test`, and I never ran `test/operations.test.js`.
- Every run went through the safe wrapper, one file at a time, from the worktree.
- I used the worktree's existing `node_modules` link and left it in place.
- I wrote no file in the worktree. Every bite and the probe were applied in memory.

The runs:
- **The locks suite at HEAD:** 45 passed, 0 failed, 0 skipped.
- **The suites that reach the changed read, re-run at HEAD.** The `listed` read runs only inside `carryOut`, which delete-set and delete-concept call. I re-ran every suite that runs either operation through the operations harness, and the switch suite. Fourteen files, all passing:

  | Suite | Passed | Suite | Passed |
  |---|---|---|---|
  | delete-concept | 58 | delete-set | 31 |
  | delete-node | 40 | list-set-links | 13 |
  | firmware-from-list | 33 | firmware-guards-over-today | 3 |
  | firmware-safety-switch | 25 | sets-reached | 25 |
  | protected-concepts | 35 | loops-sweep | 41 |
  | word-link | 39 | delete-concept-agent-through-cli | 2 |
  | retired-rules | 16 | tapestry-explorer-rename-delete-concept | 28 |

  Four other suites name the two operations but don't run them through the harness: the two explorer suites `sets-change` and `wiring`, catalog-counts and help-matches-answers. They read text or a faked server, and round 2 changed no declaration or doc, so I didn't run them. mcp-server fails on this Mac for the reason round 1 recorded.
- **16 bite checks** (table below):
  - They use the Tester's preload, `bite-preload.js`, with my own copy of `bite-run.js`. My copy writes only to my scratch folder and runs the committed suite file, which is byte for byte the Tester's deliverable.
  - Each edit had to match its file exactly once. Every edit applied in all 39 child processes.
  - After each run, each named file matched HEAD and its hash from before the run.
- **A probe of a flip inside one call.** It is a scratch script, not committed.
  - A preload edit made `firmwareLocked()` answer a given sequence and log where each call came from.
  - Each run sent one request.
  - The scratch files are in `/private/tmp/claude-501/s/332368011228/scratchpad/review-r2/`.
- **`bash scripts/harness-lint.sh`:** 1 violation, L1 against the story. Round 1's PASS is the file's last verdict, and the story is still Approved. With this section appended, the last verdict is CHANGES_REQUESTED, and L1 no longer fires. L15 accepts both new ledger ids.
- **`safebin:` lines:** none in any run, bite or probe.
- **`git status --short`:** the same three lines before and after: the story's uncommitted review link, the round-1 review file, and the `node_modules` link. The six source and test files the bites and probe named have the same hashes as before, and `git diff --quiet -- src test` is clean.

### Bite checks (round 2)

| # | Guard taken out | Expected | Cases that failed |
|---|---|---|---|
| R01 | Finding 3's fix: `installed` is always `listAddress()` | L1e | L1e |
| R01b | Round 1's code exactly (that parameter, and the clause without `$installed IS NULL`) | L1e | L1e |
| R02 | The ternary inverted: the list is left out only while safety is on | L1e, L3e, L9b | L1e, L3e, L9b, L9e |
| R03 | `$installed IS NULL OR` dropped, so the null that safety on passes drops every row with an address | L1e | L1e |
| R04 | The exclusion taken out (round 1's O01, at HEAD) | L3e, L9b | L3e, L9b, L9e |
| R05 | `installed` always null (staging's read whatever the switch) | L3e, L9b | L3e, L9b, L9e |
| R06 | The guard written `$installed IS NOT NULL AND (…)` | L1e | L1e |
| O04 | Deviation 3 taken out: `nodeChanged = !beside` (`update-node.js:481`) | L5d | L5d |
| O04b | `nodeChanged = true`, so a change kept beside says the letter differs | L5d | L5d |
| O04c | The "letter now differs" note dropped (`update-node.js:486`) | L5d | L5d |
| O05a | Deviation 1 taken out in `noteOf` (`_removal.js:591`) | L9e | L9e |
| O05b | Deviation 1 taken out in delete-node: the dry run's note gains the firmware note (`delete-node.js:248`) | L9e | L9e |
| O06 | Deviation 4 taken out: describe-section's rename `null` on JSON it can't read (`describe-section.js:166`) | L6f | L6f |
| O07 | describe-section answers `firmware-node` for a set link's node even when opened (`:150`) | L6d | L6d |
| O08 | describe-section leaves the opened json-tag section out of its answer (`:173`) | L6e | L6e |
| O08b | describe-section answers the kind's code for an opened json-tag section (`:172`) | L6e | L6a, L6e |

### The probe: a flip inside one delete call

| Graph and call | Switch at each read | Answer | Where it read the switch |
|---|---|---|---|
| SEEDED, delete-concept `list` (header listed) | off, off | 200 deleted | `delete-concept.js:126`, then `_removal.js:462` |
| | off, on | 409 `in-use`, graph unchanged | the same two |
| | on, … | 409 `firmware-concept` | `delete-concept.js:126` only |
| L1e's graph (header unlisted), delete-concept `list` | on | 409 `in-use` | `_removal.js:462` only |
| | off | 200 deleted | `_removal.js:462` only |
| FW, delete-set GUARD | off, off | 200 deleted | `_setTarget.js:66`, then `_removal.js:462` |
| | off, on | 409 `in-use`, graph unchanged | the same two |
| | on, … | 409 `firmware-node` | `_setTarget.js:66` only |

A delete call now reads the switch at most twice: at its lock, only for firmware's own item, and in `reasonsOf`. Round 1's concurrency note said each lock site reads it once, and this second read is new. What a flip can do:
- **Off at the lock, on at `reasonsOf`:** the delete is refused `in-use`, and nothing changes.
- **On at the lock:** the lock refuses, and `reasonsOf` is never reached.
- **Header unlisted:** the lock doesn't read the switch, so the one read decides.

So every answer is either a refusal or the answer of a call made wholly in one state. A flip adds no unsafe outcome.

### Round 1's findings

**Finding 1 (export nostr can send an opened firmware edit): not resolved.** Amendment 2 item 2 and ledger row `2026-12-20-export-sends-opened-firmware-edits` do what round 1 asked:
- they record the path;
- they name the two ways to decide it;
- they don't undo deviation 3.

The rest of the record checks out against the code:
- `classOf` (`src/operations/catalog/export/_letters.js:57-69`) has no firmware test. A firmware element, the assistant's kind-39999 node at its address, comes back `null`, which means signable.
- The `everything` scope and the `graph` scope's class thread take firmware's elements: `isOwn` (`_scope.js:114-115`) counts the assistant's and the owner's nodes (`ownKeys()`) and nodes with no author, and the `everything` query (`:224`) counts `n.pubkey IS NULL OR n.pubkey IN $own`.

But both files also say what stops the path, in words carried over from round 1's finding 1, and those words are wrong (finding 7).

**Finding 2 (create-concept's note): resolved.**
- Ledger row `2026-12-20-create-concept-firmware-note-outdated` names `FIRMWARE_NOTE` (`create-concept.js:23`), which is used on `already-exists` (`:109`).
- It quotes the note's second sentence exactly, and paraphrases AC-9 fairly ("No other answer changes, with safety on or off").
- It has the template's header fields. A nit on its pointer is finding 9.

**Finding 3 (Amendment 1 item 1 changed a delete with safety on): resolved.**
- **With safety on, the read is staging's.**
  - Against `git show origin/staging:src/operations/catalog/graph/_removal.js`, the `listed` read differs only by the added clause and the `installed` parameter.
  - With `$installed` null, the clause reads `true OR …`. Cypher's three-valued logic makes that true whatever the rest is, so the read returns exactly the rows staging's does.
  - An unreadable settings file reads as safety on, so it gets staging's read too.
  - L1e passes at HEAD in both modes, absent and on.
- **A null can't drop rows.** The `$installed IS NULL` guard is what makes that so. Written without it (R03), or as `IS NOT NULL AND …` (R06), the null drops every row with an address, and L1e catches both.
- **With safety off, Amendment 1 item 1 still holds.** L3e and L9b pass at HEAD. Taking the exclusion out (R04), or passing null whatever the switch says (R05), fails L3e, L9b and L9e.
- **L1e fails without the fix.** R01 and R01b, which is round 1's code exactly, fail L1e and nothing else.
- **Reading the switch here** adds no unsafe outcome (the probe above).
- **The records.**
  - Amendment 2 item 1 matches the code. Its implementation line is the code as committed.
  - The paragraph added to `2026-12-20-unlisted-kernel-header-deletable` matches the probe: with the header unlisted, safety on gives `in-use` and safety off deletes.
  - `_removal.js`'s comment says the same.
  - One record was missed (finding 8).

**Finding 4 (five behaviours with no case): resolved.** Each new case passes at HEAD and fails under its bite:

| Case | Bites | Behaviour |
|---|---|---|
| L5d | O04, O04b, O04c | deviation 3 |
| L9e | O05a, O05b | deviation 1, both code paths |
| L6f | O06 | deviation 4 |
| L6d | O07 | describe-section on a set link's node |
| L6e | O08, O08b | describe-section's opened section |

- The cases read what they claim. `fwOff` sends `rename`, `fields`, `fields-beside` and `r-section`, and `seededOff.owner` sends `setlink-rename`. L5d checks that ROVER has an event id before it relies on `letterOutOfDate`.
- L9d now reads the three new runs with safety off too.

**Finding 5 (the old concept's marks after an opened remove-from-concept): unchanged, as the owner chose.** Closed.

**Finding 6 (the plan's bite table): resolved.**
- The "Cases that fail" column now matches round 1's results row by row: P01 to P10, U, N, B01 to B09, T, D, C01 and I.
- The four corrections it lists are round 1's four.
- The B04 note checks out against L8d, L8f and L9a. `lb-dn` deletes, `lb-dn-acc` gets the repeat answer, L8f still counts one delete-node, and `lb-dn-acc`'s note has no firmware sentence.
- The new "review's cases" table matches the Tester's runs and mine. At 6cf943eca, O01 fails L3e, L9b and L9e, and R04 at HEAD fails the same three.
- The table also catches more than the plan expected in a few rows, such as P08's FS3 and L2. Those are extra cases caught, not misses, so the "wrong in four places" line is fair.

### Findings

#### Blocking

7. **`engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md:357` and `ledger/2026-12-20-export-sends-opened-firmware-edits.md:9`: the record names two things that stop export nostr from signing an opened firmware edit. For the owner's own export, one of them never applies, and the other doesn't stop the signing.**
   - **What the record says.**
     - The ADR: "Only two things stop that: the publish switch keeping the instance local-only, or the element sitting in one of the owner's protected concepts."
     - The row: "Only the publish switch (local-only) or the owner's protected concepts hold it back."
   - **What the code does.**
     - Protected concepts hold only an admin's export. `heldOf` returns no verdicts unless `PC.isGuarded(ctx.caller)` (`src/operations/catalog/export/nostr.js:440`). `isGuarded` is false for the owner and for a local caller (`src/operations/protected.js:91-94`). export nostr's own description says so: "The owner's and a local caller's exports are never held." Only the owner can turn safety off, and the owner's export is never held.
     - The publish switch doesn't stop the signing. With `localOnly`, each outside relay gets `not-sent` (`nostr.js:359`). The letter is still signed under the assistant's key (`:348`), put into the instance's own relay (`:351`), and recorded on the node. With no `relays` named, the instance's own relay is the only place it goes anyway.
   - **So:** with safety off, the owner's or a local caller's `export nostr` of an edited firmware element signs it as the assistant and puts it in the instance's own relay, whatever the publish switch says. Local-only keeps it off outside relays. The protected concepts hold it only in an admin's export.
   - **Where the error came from.** Round 1's finding 1 said "Only the publish switch (`isPublishLocalOnly`) and the owner's protected concepts stop it". That was my sentence, and it was wrong. Both new records repeat it. This round I checked it as a claim (the reviewer role, step 10).
   - **Why it blocks.** The owner is asked to ratify Amendment 2 at this gate, and the ledger row is what the later decision will read. Both understate what happens on the owner's own export, which is the case that matters, because only the owner can open firmware.
   - **Asked change.** In both files, replace the sentence with what the code does:
     - the edited element is signed under the assistant's key and put into the instance's own relay, whatever the publish switch says;
     - local-only keeps it off outside relays;
     - the owner's protected concepts hold it only in an admin's export, never in the owner's or a local caller's.

     No code change.

#### Non-blocking

8. **should-fix: `ledger/2026-12-20-installed-firmware-graph-unlocked.md:11` still states Amendment 1 item 1 with no condition.** It says delete-set's and delete-concept's `in-use` check "no longer counts the list's naming an address as a use (ADR 0002 Amendment 1, item 1)". Since Amendment 2, that holds only while firmware safety is off. **Asked change:** add "while firmware safety is off (Amendment 2 item 1)", in the same commit as finding 7.
9. **nit: `ledger/2026-12-20-create-concept-firmware-note-outdated.md:13` points only at `FIRMWARE_NOTE`.** A fix will have to change three other places too:
   - create-concept's description, which says the same thing in other words (`src/operations/catalog/graph/create-concept.js:43`);
   - `test/operations/graph/create-concept.test.js:590`, which pins the note word for word;
   - `test/operations/graph/concepts-agent-through-cli.test.js:124`, which pins it too.

   Optional: name them in the pointer.

#### Harness friction

None new.
- This section ends at its verdict, with no "On PASS" heading after it. With a CHANGES_REQUESTED verdict, that heading would read as the file's last verdict (OPEN.md row 28).
- The same harness-lint L1 note as round 1 applies.

### Verdict

**CHANGES_REQUESTED**

- **One blocking item, finding 7:** a sentence in each of two records. No code change.
- **Round 1's findings:** 2, 3, 4 and 6 are resolved. Finding 5 stays as the owner chose. Finding 1 is resolved once finding 7 is.
- **The code is right:**
  - with safety on, the `listed` read returns what staging's does;
  - with safety off, Amendment 1 item 1 holds;
  - a null can't drop a row;
  - a flip inside one call can only add a refusal;
  - each new case fails under its bite.
- **What happens next:** the story stays Approved, so there is no Done flip. Round 3 needs only the records commit checked, with harness-lint.


## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git show 00e4ac284`, records only, 4 files, +7 −5: ADR 0002 Amendment 2 item 2, and ledger rows `2026-12-20-export-sends-opened-firmware-edits`, `2026-12-20-installed-firmware-graph-unlocked` and `2026-12-20-create-concept-firmware-note-outdated`. HEAD is 00e4ac284 on branch `A12.15.b-safety-switch`.

### What I ran

- **`bash scripts/harness-lint.sh`:** clean, 0 violations. Before this section is appended, the report's last verdict is round 2's CHANGES_REQUESTED.
- **No test suite.** The commit changes no source or test file.
- **I wrote nothing in the worktree.** `git status --short` shows the same three lines as in round 2.
- **Each changed sentence, checked against the code as a fresh claim.** That includes the wording round 2 suggested (the reviewer role, step 10).

### Round 2's findings

**Finding 7 (what holds back an opened firmware edit's export): resolved.** ADR 0002 Amendment 2 item 2 (`0002-safety-switch-opens-firmware-guards.md:357-359`) and the ledger row (`ledger/2026-12-20-export-sends-opened-firmware-edits.md:9`) now say what the code does:
- **The element is signed under the assistant's key and put into the instance's own relay.** That's `nostr.js:348` and `:351`. Nothing in export nostr stops it for the owner: its refusals concern only the scope, the inputs, the relays and the assistant key (`nostr.js:171-243`), and none of them concerns firmware.
- **Local-only keeps the letter off outside relays only.** Each outside relay answers `not-sent` (`nostr.js:359`). Otherwise the letter goes to the relays the call names.
- **The protected concepts hold back only a guarded caller's export.** `heldOf` returns no verdicts unless `PC.isGuarded(ctx.caller)` (`nostr.js:440`). `isGuarded` is false for the owner and for a local caller (`src/operations/protected.js:91-94`). export nostr is `owner-and-admins`, so its guarded caller is an admin, as the row says.
- **The pointers name real code:** `heldOf`, the local-only branch, and `isGuarded`.
- **No copy of the old sentence is left** outside the review files (`grep -rn` over the repo's `.md` and `.js` files).

One wording note, which needs no change. The ADR says "only the owner can turn safety off". A direct local caller passes every tier too (`src/middleware/auth.js:363-380`), so it can also send the PUT. That sentence follows the convention of the ADR's own `SAFETY_LINE` ("Only the owner can open firmware's own items, …"), which counts a direct local caller as the owner's. A local caller isn't guarded either, so the conclusion holds for both.

**Finding 8 (the installed-firmware-graph row): resolved.** `ledger/2026-12-20-installed-firmware-graph-unlocked.md:11` now says:
- the list stops counting as a use only while firmware safety is off (Amendment 1 item 1, as Amendment 2 item 1 limits it);
- with safety on, the list counts, as before.

That matches `_removal.js:462` and round 2's probe.

**Finding 9 (the create-concept row's pointer): resolved.** `ledger/2026-12-20-create-concept-firmware-note-outdated.md:13` now names:
- the operation's description beside `FIRMWARE_NOTE`;
- `test/operations/graph/create-concept.test.js`;
- `test/operations/graph/concepts-agent-through-cli.test.js`.

Each pins or repeats the note (`create-concept.js:43`, and the two suites at `:590` and `:124`).

**Round 1's findings:** all closed.
- Findings 2, 3, 4 and 6 were resolved in round 2.
- Finding 1 is resolved with finding 7.
- Finding 5 stays as the owner chose.

### Findings

#### Blocking

None.

#### Non-blocking

None new.

#### Harness friction

None new.

### Verdict

**PASS**

Why it passes:
- The diff since round 1 does what rounds 1 and 2 asked, and every record now matches the code.
- Round 2's code and test results stand. This commit changes neither:
  - with safety on, the `listed` read returns what staging's does;
  - with safety off, Amendment 1 item 1 holds;
  - each of the six new cases fails under its bite.
- Amendment 2 is ready for the owner to ratify at this gate.

Once this section is appended, harness-lint reports L1 against the story until its Status is Done. That's expected; the flip is left to the coordinator.

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place, by the coordinator, after the owner accepted this verdict ("Proceed", 2026-12-20). The same answer ratified Amendment 2, now recorded in the ADR's Status line.
- [x] Completion detection: the book (`engineering-team/audits/firmware-safety-switch/book.md`) is not complete. Stories 3 and 4 (Loom A12.15.c and A12.15.d) have no story files yet, and this story is not yet merged into staging. No close-book offer.
