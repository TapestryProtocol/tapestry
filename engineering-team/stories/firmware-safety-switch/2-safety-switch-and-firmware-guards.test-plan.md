# Test Plan: Story 2 — The owner's safety switch, and the graph operations' firmware guards follow it

**Story:** `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md`
**ADR:** `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md`
**Date:** 2026-12-20

Two new suites, one new helper, and five existing suites changed:

- `test/firmware-safety-switch.test.js` (new, registered in `test/registry.js`): the switch. It covers the reader, the two routes, the route table, who may use them (the real `authMiddleware`), the general settings routes, and the docs. 25 cases.
- `test/operations/graph/firmware-safety-locks.test.js` (new, found by `test/operations.test.js`): the four locks, the reads, update-node in place, what stays guarded, the load-bearing few, the delete notes, and the declarations. 45 cases: 39 from Test Design, and 6 added after review round 1 (see "Cases from the review").
- `test/helpers/firmwareSafetyFlip.js` (new): a preload for `test/helpers/operationsHarness.js`. Before a request carrying the header `X-Test-Firmware-Safety` (`on`, `off` or `absent`) is sent, it rewrites the run's settings file and keeps every other key, as `PUT /api/firmware-safety` would. That lets one run flip the switch between graph operations.
- Re-aimed: `test/operations/graph/firmware-guards-over-today.test.js` FG3, and four suites' exact input lists (see "Existing suites changed").

## Coverage map

| Criterion | Cases | File | Level |
|---|---|---|---|
| AC-1 Safety on by default, and when in doubt | R1, R3, R4, R6, E1; FS2; L1a, L1b, L1c, L1d, L1e, L2 | both | unit (child process), integration (harness) |
| AC-2 Reading the switch | E1, A1, A4 | switch | unit, middleware |
| AC-3 Flipping the switch | R2, R5, E2, E3, E5, E6, A1, A3; FS2, FS3; L4a | both | unit, middleware, integration |
| AC-4 Nothing else writes the choice | S1, S2, S3 | switch | handlers (accessHarness) |
| AC-5 Safety off opens the four locks | L3a, L3b, L3c, L3d, L3e; L5a, L5b, L5c, L5d | locks | integration |
| AC-6 The reads match | L2, L6a, L6b, L6c, L6d, L6e, L6f (L3e for the delete they offer) | locks | integration |
| AC-7 Still guarded with safety off | L7a, L7b, L7c, L7d, L7e | locks | integration |
| AC-8 The load-bearing few | L1a (acceptBreaking with safety on), L8a–L8g, L10b | locks | integration |
| AC-9 What answers say | L9a, L9b, L9c, L9d, L9e | locks | integration |
| AC-10 Turning safety back on keeps every edit | L1b, L4b | locks | integration |
| AC-11 The docs say what the switch changes | U1–U5; L10a, L10b | both | source sentinels, declarations |

### `test/firmware-safety-switch.test.js`

R and E run in a child process per scenario. Each child gets a temporary `TAPESTRY_SETTINGS_PATH`, `BRAINSTORM_CONF_PATH` and `BRAINSTORM_BASE_DIR`, and mock req/res. A and S go through `test/helpers/accessHarness.js`.

| Id | AC | What it checks |
|---|---|---|
| R1 | AC-1 | No choice stored (no file, `{}`, only other keys) reads `{ on: true, source: 'default' }`. `isFirmwareSafetyOn()` agrees. |
| R2 | AC-3 | A boolean `on` is read as it is, `source: 'owner'`. Safety is off only for `on === false`. |
| R3 | AC-1 | Malformed `firmwareSafety` values (`false`, `'off'`, `{on:'false'}`, `{on:0}`, `{on:null}`, `{}`, `[false]`, `null`) read as default, on. |
| R4 | AC-1 | A file that won't parse, or holds `null`, `[]`, a string, a number or `false`, or a folder at the path, reads `{ on: true, source: 'unreadable' }`. |
| R5 | AC-3 | The reader reads the file on every call: six changes in one process, with no restart. |
| R6 | ADR §1 | `defaults.json` holds no `firmwareSafety`. |
| E1 | AC-2 | GET answers 200 `{ success, on, source }` for each source. |
| E2 | AC-3 | PUT off, then on, writes `firmwareSafety: { on }` and keeps the other overrides. It answers with the fresh read, and GET follows at once. |
| E3 | ADR §1 | Writing the value already held records the owner's choice (`source: 'owner'`). |
| E4 | ADR §1 | Nine bodies that aren't exactly `{ "on": <boolean> }` get 400 `bad-request` with the ADR's sentence, and the file is unchanged. |
| E5 | ADR §1 | A corrupt or non-object file gives 500 `settings-unreadable`. The file is left byte for byte, and the answer carries no parse error. |
| E6 | AC-3 | Off survives a restart (a second process). Reads never write. |
| E7 | ADR §1 | The module answers no `err.message`: the failure-answers scan finds no site in it. |
| A1 | AC-2, AC-3 | `ROUTE_ACCESS`: GET is `OWNER_READ` and PUT is `OWNER_ONLY_ACTION`. `resolveRouteAccess` agrees. |
| A2 | ADR notes | `src/api/index.js` registers both routes on the switch's handlers. |
| A3 | AC-3 | Real middleware, PUT: the owner and local reach it. Admin, customer and guest get 403, signed-out gets 401, and the handler isn't reached. |
| A4 | AC-2 | Real middleware, GET: the owner, an admin and local reach it. Customer and guest get 403, signed-out 401. |
| S1 | AC-4 | `PUT /api/settings` with `firmwareSafety`, alone or mixed, either value, is refused 403 with the ADR's sentence for the owner, an admin and local. The file is unchanged. |
| S2 | AC-4 | `DELETE /api/settings/firmwareSafety` and `/firmwareSafety.on` are refused the same way for all three, and the owner's choice stays. |
| S3 | AC-4 | Other keys still save for the owner and an admin, and the switch stays (regression). |
| U1 | AC-11 | `openapi.yaml`: both routes under `tags: [Firmware]`, `on` and `source`, the PUT's 400 `bad-request` and 500 `settings-unreadable`. The `/api/settings` PUT names `firmwareSafety` and the route. |
| U2 | AC-11 | Catalog: a Conventions line (firmware safety, the route, `load-bearing`, `acceptBreaking`). The ten rows ADR §7 names mention safety, and the five load-bearing rows name `load-bearing` and `acceptBreaking`. |
| U3 | AC-11 | SKILL.md "Before you make a concept": the "are closed" sentence, or the text around it, says it holds while firmware safety is on. `firmware-concept` is still named. |
| U4 | AC-11 | BIBLE: §11 "Settings (Owner only)" has GET and PUT `/api/firmware-safety` rows. §7 Firmware names firmware safety. §14's top-level keys include `firmwareSafety`. |
| U5 | AC-11 | CONFIGURATION.md: a firmware safety heading after "Publish policy", naming the key and the route. |

### `test/operations/graph/firmware-safety-locks.test.js`

These cases run the real catalog in `operationsHarness.js` over the cypher engine. Each run gets its own settings file holding the admin and one mode: `absent`, `on`, `off` or `unreadable`. The graphs are below, under "Test infrastructure".

| Id | AC | What it checks |
|---|---|---|
| FS1 | ADR §2–3 | `_firmwareSafety.js`'s `SAFETY_LINE` word for word, and `LOAD_BEARING` `{ code: 'load-bearing', status: 409, when }`. |
| FS2 | AC-1, AC-3 | `firmwareLocked()` reads the file on every call, in one process. It is locked for no file, no choice, on, broken, `"off"` and `[]`, and open only for `on === false`. |
| FS3 | AC-3 | `lockRefusal` keeps the code and input and appends the line after the words. A PUT through the real handler reaches the next `firmwareLocked()`: locked, open, then locked again. |
| L1a/b/c | AC-1, AC-10 | Safety absent, on, or settings unreadable. Every lock site refuses with today's code and 409, its words ending `' ' + SAFETY_LINE`, exactly once. The graph is byte-for-byte unchanged. Sites: update-concept, delete-concept (and its dry run), declare-shared, defer-sharing, wire-to-shared; move-element; remove-from-concept for a listed and a kept membership; unlink-set for a listed and a kept link; update-node rename (:247), fields (:302) and a set link's node (:251); delete-node and its dry run; delete-set and its dry run (`_setTarget`); add-property, set-schema, update-property, enumerate, unenumerate and remove-property. In absent and on, the five load-bearing writes sent with `acceptBreaking: true` are also refused by the lock first. |
| L1d | AC-1 | Unread (the list's load failed), safety on: an assistant's own node is refused `firmware-node` with the line. |
| L1e | AC-1; ADR Amendment 2 item 1 | *Review finding 3.* Safety absent or on, over UNLISTED-HEADER: delete-concept `list`'s dry run answers `blocked` with an `in-use` reason, and the real call is refused 409 `in-use`, naming the installed firmware graph. The header stays, and the graph is unchanged. This is staging's answer. |
| L2 | AC-1, AC-6 | Safety on, the reads are as today: list-element-moves refuses `firmware-membership`; list-set-links has `firmware: true` and `deleteRefused: 'firmware-node'`; describe-section has rename and fields `firmware-node`; and describe-concept's `tree-behind-schema` names `firmware-concept`. |
| L3a | AC-5 | Safety off, for each of owner, admin and local on FW: update-concept, wire-to-shared, move-element, remove-from-concept, unlink-set, update-node rename and fields, and delete-node each give 200, and each records a change entry of its operation with that `byRole`. delete-concept's dry run passes the lock. The graph shows each edit. |
| L3b | AC-5 | Safety off, each caller on SEEDED: add-property, defer-sharing, declare-shared, and renaming a set link's node. |
| L3c | AC-5 | Safety off, each caller on GADGET: update-property and remove-property on a firmware concept's property. |
| L3d | AC-5 | Unread, safety off: an assistant's own node counted as firmware's is renamed. |
| L3e | AC-5, AC-6 | Safety off: delete-set GUARD and delete-concept list go through. **Open question Q1.** |
| L4a | AC-3 | One run, the switch flipped between calls: on refuses, off goes through, for the owner, an admin and local. |
| L4b | AC-10 | Flipped back on: the next write is locked for every caller (`firmware-node`, `firmware-link`, `firmware-concept`). The refusal names ROVER as "Rover two". The edits stay, and only the three off-writes are recorded. |
| L5a | ADR §2 | A section only the json tag holds (dog on ROVER) changes in the json tag, recorded `field-changed` with no `property`, and isn't moved beside. |
| L5b | ADR §2 | A section kept beside (toy on ROVER, through add-to-concept) changes beside, with `property: 'tapestryOwnSections'`. The two never trade places. |
| L5c | ADR §2 | A rename gives `node-renamed` and changes `tapestryValue`. A set link's node is renamed, both its `name` and its name tag. |
| L5d | ADR §2; deviation 3 | *Review finding 4.* Safety off, for each caller: ROVER, a firmware element with a letter, renamed (`rename`) or changed in a section only its json tag holds (`fields`), answers `letterOutOfDate: true`, and its note says its letter now differs from it, with no "kept beside" note. The owner's change to toy's section, kept beside ROVER (`fields-beside`), still answers `letterOutOfDate: false` with the "kept beside" note. |
| L6a | AC-6 | Safety off: list-element-moves has no `firmware-membership`; list-set-links has every link `firmware: false` and no `firmware-node`; describe-section has rename and fields `yes`. |
| L6b | AC-6 | Facts stay the same: describe-section `whose: 'firmware'` and `keptIn: 'beside'`. describe-node and list-concepts answer identically on and off, and describe-concept's `firmware` is true. |
| L6c | AC-6 | Safety off, describe-concept counts dog writable: its `tree-behind-schema` message is the writable variant. |
| L6d | AC-6; ADR Amendment 1 item 2 | *Review finding 4.* Safety off, on SEEDED: describe-section on a set link's node (concept relationship) answers rename `yes`, fields `no-section`, whose `firmware`. update-node of its fields is refused 409 `no-section`, and update-node's rename of it goes through (`setlink-rename`). |
| L6e | AC-6; ADR §2, §4 | *Review finding 4.* Safety off: describe-section on ROVER's dog section, which only its json tag holds, answers fields and rename `yes`, and its `section` is exactly the json tag's dog section. |
| L6f | AC-6; deviation 4 | *Review finding 4.* Safety off, over UNREADABLE: describe-section on LASSIE answers whose `firmware`, and rename and fields `unreadable-json`. update-node's rename of LASSIE is refused 409 `unreadable-json`, and the graph is unchanged. |
| L7a | AC-7 | `firmware-prunes`, `firmware-slug`, `reserved-key` and `made-elsewhere` answer identically on and off, in one flip run. Nothing changes. |
| L7b | AC-7, ADR §6 | A graph rule's rename, delete and take-out answer identically on and off, never `firmware-membership`. |
| L7c | AC-7 | `protected-concept` (an admin's create-element in the owner's protected toy) answers identically. |
| L7d | AC-7 | `author-claim` (membershipGraph's peerItem) and `peer-link` (classThreadSeed's Songbirds) answer identically. |
| L7e | AC-7 | `firmware-unlisted` (no list) answers identically. |
| L8a | AC-8 | Safety off: delete-concept of tapestry, its dry run, and a slug change of tapestry or graph-rule are each refused 409 `load-bearing`, `input: 'acceptBreaking'`, naming the concept. A description change goes through. |
| L8b | AC-8 | With `acceptBreaking`, tapestry's slug changes, and its delete goes on to the checks that follow. |
| L8c | AC-8 | A kernel relationship type's alias (references), category (authors) or slug (has tag) is refused `load-bearing`. Its description isn't, with or without `acceptBreaking`. With `acceptBreaking`, authors' alias becomes WROTE and nothing else moves. |
| L8d | AC-8 | delete-node of references, and its dry run, are refused `load-bearing`. With `acceptBreaking` it is deleted. Moving references between relationship type's sets needs no acceptance. |
| L8e | AC-8 | delete-set of the fields set, its dry run, and of the general-purpose relays set are refused `load-bearing`. With `acceptBreaking`, the delete gets past that check. |
| L8f | AC-8 | The run records only the seven writes that went through. |
| L8g | AC-8 | A relationship type whose slug isn't one of the 14 takes an alias change with no acceptance. |
| L9a | AC-9 | Safety off, a firmware node's delete note holds the ADR's sentence, for each caller and for the load-bearing delete. |
| L9b | AC-9 | Safety off, the delete notes of a firmware set and a firmware concept hold it. **Q1.** |
| L9c | AC-9 | The owner's own deletes (node, with `acceptBreaking` ignored; set; concept) don't mention the firmware install. |
| L9d | AC-9 | No answer in any off run mentions "safety", whether a write, a read, or a refusal (load-bearing included). After review round 1 it reads the three new off runs too. |
| L9e | AC-9; deviation 1 | *Review finding 4.* Safety off: dry runs of delete-node FIDO and delete-set GUARD (FW as built), and of delete-concept `list` (SEEDED), each answer `would-delete`, and none of their notes mentions the next firmware install. |
| L10a | AC-11 | Every operation declaring one of the four codes says "safety" in its `when`. |
| L10b | AC-8, AC-11 | The five operations declare `load-bearing` 409 once, with a `when`, and an optional boolean `acceptBreaking`. |

## Cases from the review (round 1)

Review round 1 (`engineering-team/reviews/firmware-safety-switch/2-safety-switch-and-firmware-guards.md`) passed with findings. The owner chose to have them fixed, tests first. Six cases come from findings 3 and 4, all in the locks suite:

- **Finding 3 → L1e.** With safety on, Amendment 1 item 1 let delete-concept delete a concept whose header the installed-firmware list doesn't name, while the list still names the concept's core nodes. Staging refuses that delete `in-use`. ADR Amendment 2 item 1 rules that the list counts as a use while safety is on. L1e holds staging's answer, so it fails at HEAD. The fix it waits for is in `_removal.js:455`: pass `$installed` as `null` while `FS.firmwareLocked()`, with the clause `($installed IS NULL OR e.uuid IS NULL OR e.uuid <> $installed)`.
- **Finding 4 → L5d, L6d, L6e, L6f, L9e.** These are five behaviours that exist only with safety off. The review's probe 1 showed each is right at HEAD, but no case pinned any of them: each of the review's scratch edits O04 to O08 left the suite passing. The new cases pass at HEAD, and each fails under its bite ("Bite checks", below):
  - L5d: deviation 3, an opened change's letter (O04);
  - L6d: describe-section on a set link's node (O07);
  - L6e: describe-section's section for an opened json-tag section (O08);
  - L6f: deviation 4, describe-section and update-node on JSON that can't be read (O06);
  - L9e: deviation 1, a firmware delete's dry run (O05).

They run over FW and SEEDED, plus two copies the suite builds, UNLISTED-HEADER and UNREADABLE ("Test infrastructure"). No helper file and no production code changed. Finding 6's corrections are in "Bite checks".

## Edge cases

- [x] A folder where `settings.json` should be: unreadable, fails safe (R4).
- [x] Settings that parse but aren't an object (`null`, `[]`, a string, a number, `false`): unreadable for the reader (R4). For the PUT, it is 500 and the file is untouched (E5).
- [x] `firmwareSafety` present but malformed: default on (R3). `"off"` as a string doesn't open anything (FS2).
- [x] PUT of the value already held (E3). PUT with extra keys, or with the key nested (E4).
- [x] A flip between two calls in one process, with no restart, for the reader (R5), the helper (FS2, FS3) and the operations (L4).
- [x] Settings unreadable while operations run: the owner is still refused by the lock (L1c). The admin isn't recognised then, so those runs call as the owner.
- [x] Unread firmware list, on and off (L1d, L3d).
- [x] Dry runs: a lock refuses them with safety on (L1). They pass the lock with safety off (L3a). The load-bearing refusal also refuses dry runs (L8a, L8d, L8e; see Q4).
- [x] `acceptBreaking` on a write that isn't load-bearing is ignored (L8c, L9c). With safety on it is refused by the lock first (L1a, L1b).
- [x] A firmware element with an owner's section kept beside it (L5b).
- [x] A set link's node, which has no json tag (L3b, L5c; see Q2). Its fields change is refused `no-section`, and describe-section says so (L6d).
- [x] An installed-firmware list that names a concept's core nodes but not its header, with safety on: delete-concept still meets the list as a use (L1e).
- [x] A firmware element whose JSON can't be read, with safety off: describe-section and update-node's rename agree on `unreadable-json` (L6f).
- [x] A firmware element with a letter, changed with safety off: its letter is out of date unless the change was kept beside it (L5d).
- [x] Dry runs of firmware deletes with safety off carry no "next firmware install" sentence (L9e).
- [x] Graph rules' order: `made-elsewhere` comes before any lock (L7b).
- [ ] Concurrent PUTs: not covered. `updateOverrides` is the publish switch's writer, which has the same exposure.

## Test infrastructure

- Node's built-in runner. Both suites are stack-free: no Neo4j, strfry, Redis, network or docker. Nothing signs or writes a key.
- **Firmware state: no `POST /api/firmware/install` and no live graph.** Every graph is a fixture written to a temp file:
  - **FW**, `test/helpers/firmwareListGraph.js` `fw()`: firmware's dog, listed (H_DOG, S_DOG, WORKING, HERDING, GUARD, ROVER, LASSIE, FIDO), plus the owner's toy, pet, MY_DOGS and REX. The kernel headers are placeholders, and the property concept has no schema.
  - **SEEDED**, `test/helpers/seedFirmwareFixtures.js` `seededState()`: the whole of seed-firmware. That is the 17 kernel concepts, the 14 relationship types (only the kernel ones), 22 set-link nodes (no json tag), the graph rules, the fields set (empty) and the general-purpose relays set (4 elements).
  - **GADGET**: SEEDED plus `gadget` and `widget` from create-concept, and `coat` on gadget from add-property. Gadget's header and superset are then added to the installed-firmware list's JSON.
  - `P.world()` (protected toy), `M.seedMemberships()` (peerItem) and `CT.unlinkSetGraph()` (Songbirds), for L7.
  - **UNLISTED-HEADER** (L1e): a copy of SEEDED with the installed-firmware list's entry for `39998:<SBA>:list` taken out. The list still names that concept's seven core nodes (`list-superset`, `list-schema`, and so on). The case builds it and checks both facts first.
  - **UNREADABLE** (L6f): a copy of FW where LASSIE's json tag holds JSON that doesn't parse.
- Settings per run: a temp file holding `adminPubkeys: [ADMIN]` and the mode. `TAPESTRY_SETTINGS_PATH` is passed through `opsRun`'s `env`.
- The flip preload is `test/helpers/firmwareSafetyFlip.js`, given in `spec.preload`. It is keyed on a request header, so it needs no per-request hook in the harness.

## How to run

On this Mac, never run `npm test`: it writes to the live local instance. Run one file at a time through the safe wrapper, from the worktree root:

```
/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh test/firmware-safety-switch.test.js
/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh test/operations/graph/firmware-safety-locks.test.js
/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh test/operations/graph/firmware-guards-over-today.test.js
```

In CI, both suites run in the stack-free `npm test` gate. The switch suite runs through `test/registry.js`, and the locks suite through `test/operations.test.js`'s discovery. The locks suite takes about 33 s, and the switch suite about 2 s.

## Existing suites changed

| File | Change | Why |
|---|---|---|
| `test/operations/graph/firmware-guards-over-today.test.js` FG3 | `/Nothing changed\.$/` becomes `endsWith(\`Nothing changed. ${SAFETY_LINE}\`)`. The line is written out in the file, not read from source. | It is the only exact match on a lock's words (ADR §5). Unread, safety on, remove-from-concept and unlink-set now end with the line. |
| `test/operations/graph/delete-set.test.js:486` | The exact input list skips `acceptBreaking` | ADR §3 adds `acceptBreaking` to delete-set. L10b holds it. |
| `test/operations/graph/delete-node.test.js:556` | Same | Same, for delete-node |
| `test/operations/graph/delete-concept.test.js:526` | Same | Same, for delete-concept |
| `test/operations/graph/slug-may-repeat.test.js:374` | Same | Same, for update-concept |
| `test/registry.js` | `{ file: 'firmware-safety-switch.test.js' }`, with a comment | stack-free-npm-test G5: every top-level suite is registered |

I checked these and they need no change, since none matches a lock's words exactly: writes-refuse-set-links WR7, update-node-beside :574, HM24, FH7, the CLI agent suites and check-brain. The whole-table suites `admin-action-sweep`, `legacy-routes-owner-only` and `openapi-coverage` take the new routes without change, per ADR Implementation notes.

## Bite checks

Each guard is taken out of the implementation by a scratch edit, one at a time, and the file is restored and compared after each.

This table was the plan before implementation. Review round 1 ran every row, and the "Cases that fail" column now gives what those runs showed, with the review's row for each (finding 6). The plan was wrong in four places:
- loosening `on === false` fails R3 but not FS2;
- the thrown read also fails R5;
- the cache also fails E2;
- removing delete-node's load-bearing check fails L8d and L9a, not L8f.

Every guard was still caught. These runs were over the 39 Test Design cases. They weren't repeated with the six cases review round 1 added.

| Guard taken out | Cases that fail | Review row |
|---|---|---|
| The reader's catch on a thrown read: let it throw | R4, R5, E1; FS2, FS3, L1c | P01 |
| The reader's catch on a thrown read: answer `default` | R4, R5, E1 | P01b |
| `on === false` loosened to a falsy test | R3. FS2 still passes, since it holds no falsy `on` that isn't a boolean. | P02 |
| A cache on the reader (first read kept) | R5, E2; FS2, FS3, L4a, L4b | P03 |
| PUT's exact-body check (allow extra keys) | E4 | P04 |
| PUT's `getOverridesStrict()` check | E5 | P05 |
| The PUT entry made `OWNER_READ` | A1, A3 | P06 |
| `OWN_ROUTE_REFUSALS.firmwareSafety` | S1, S2 | P07 |
| `firmwareLocked()` always false | FS2, FS3, L1a–d, L2, L4a, L4b | P08 |
| `firmwareLocked()` always true | FS2, FS3, L3a–e, L4a, L4b, L5a, L5c, L6a, L6c, L8a–g, L9a, L9b, L9d | P09 |
| `lockRefusal` without the line | FS3, L1a–d, L4a, L4b; FG3 | P10 |
| One lock site left unconditional, each in turn | that site's L3 row (its L1 row still passes) | U01–U10 |
| One lock site thrown without the line, each in turn | that site's L1 row; FG3 for `say.firmwareMembership`'s unlisted branch | N01–N10, N05b |
| The load-bearing check removed: delete-concept | L8a | B01 |
| The load-bearing check removed: update-concept | L8a, L8f | B02 |
| The load-bearing check removed: update-node | L8c, L8f | B03 |
| The load-bearing check removed: delete-node | L8d, L9a. Not L8f: `lb-dn` then deletes references, and `lb-dn-acc` finds it already gone, so the run still records one delete-node. That second answer has no firmware note, so L9a fails. | B04 |
| The load-bearing check removed: delete-set | L8e, L8f | B05 |
| The load-bearing check run before the lock (delete-node), so it fires with safety on | L1a, L1b, L8d | B06 |
| `acceptBreaking` not honoured (run on delete-node only) | L8d, L8f, L9a | B07 |
| Load-bearing applied to a description (`typeBreaks`) | L8c, L8f | B08 |
| Load-bearing applied to any relationship type (`kernelSection`) | L8g | B09 |
| Load-bearing applied to a move | No guard to take out: move-element has no load-bearing check. L8d's `lb-mv` holds that a move goes through. | — |
| A delete's note left out: delete-node / `noteOf` | L9a / L9b | T01 / T02 |
| A delete's note added to own deletes: delete-node / `noteOf` | L9c | T03 / T04 |
| A read's firmware branch kept with safety off: list-element-moves, list-set-links, describe-section / describe-concept's `writable` | L6a / L6c | D01–D03 / D04 |
| Option C: the installed-firmware reader answers "not firmware" while off | L3b, L5b, L5c, L6b, L7a, L8a, L8c, L8d, L8e, L8f, L9a, L9b | C01 |
| update-node moves a beside section to the json tag | L5b | I01 |
| update-node records the json-tag change with `property` | L5a | I02 |
| "safety" said in an off answer | L9d | T05 |
| `made-elsewhere` moved after the lock | L7b | I03 |

Before writing the cases, I checked the fixtures with a scratch preload, deleted afterwards and never committed. It stubbed `installedFirmware`'s `isFirmwareConcept`, `isFirmwareNode`, `madeRelationship`, `madeReference` and `madeInto` to "not firmware's", to see whether each AC-5 write goes through once firmware is open. These went through: L3a, L3c, L3d, L5a, L6a, L6c, L8g and L9d. Three cases still failed for reasons the switch doesn't touch. L3e and L9b are question Q1. L3b and L5c's set-link rename is question Q2. The stub can't stand in for `keptIn`, the set-link test or the facts, so its L5b, L6b and L7a results don't count. Its L7a failure did show that L7a catches Option C.

### The review's cases (review round 1)

Run on 2026-12-20 at `6cf943eca`, over all 45 cases. L1e fails at HEAD, so it fails in every row below until Amendment 2's fix lands. The table names it only where it passes.

Each edit had to match its file exactly once. It was applied in memory as Node loaded the file, by a scratch `--require` preload that was never committed, so no source file was edited. After each run, the file was checked against HEAD with `git diff --quiet`.

| Guard taken out | Cases that fail | Review row |
|---|---|---|
| None (HEAD): Amendment 2's fix not made yet | L1e. This is finding 3's case, with no fix to take out. Its failure is under "Verification". | — |
| Staging's read: Amendment 1's clause taken out of the `listed` read (`_removal.js:455`) | L3e, L9b, L9e. L1e passes. | O01 |
| Not a bite, a check of where L1e aims: Amendment 2's fix made (`$installed` null while `FS.firmwareLocked()`, clause `($installed IS NULL OR e.uuid IS NULL OR e.uuid <> $installed)`) | none: 45 passed | — |
| Deviation 3 taken out: `nodeChanged` back to `!beside` (`update-node.js:481`) | L5d | O04 |
| Deviation 1 taken out in `noteOf`: the firmware note on a dry run too (`_removal.js:590`) | L9e (delete-set GUARD, delete-concept list) | O05 |
| Deviation 1 taken out in delete-node: `wouldDelete`'s note gains the firmware note for firmware's element (`delete-node.js:248`) | L9e (delete-node FIDO) | O05 |
| Deviation 4 taken out: describe-section's rename `null` on JSON it can't read (`describe-section.js:166`) | L6f | O06 |
| describe-section answers `firmware-node` for a set link's node even when opened (`describe-section.js:150`) | L6d | O07 |
| describe-section leaves the opened json-tag section out of its answer (`describe-section.js:173`) | L6e | O08 |

## Open questions for the Architect

1. **Q1 (blocks L3e, L9b; affects AC-5, AC-6 and AC-9).** With safety off, delete-set of any firmware set, and delete-concept of any firmware concept, is refused `in-use`. The installed-firmware graph, `39999:<SBA>:installed-firmware`, is an element of graph, and it lists every firmware address. `_removal.js`'s "A graph that lists one of its addresses" scan (`src/operations/catalog/graph/_removal.js:445-466`) counts it. The same scan blocks dry runs. That is a refusal "whose only reason is that firmware made the item" (AC-5's last sentence). But ADR §2 says only that a skipped throw "falls through to the checks after it", so as written no firmware set or concept can be deleted with safety off. list-set-links would then offer a delete (`deleteRefused: null`) that the write refuses, against AC-6. And AC-9's notes for delete-set and delete-concept could never show. L3e and L9b follow the AC. A ruling is needed on whether the scan skips the installed-firmware list, or whether AC-5 and AC-9 change.
2. **Q2 (L3b, L5c).** ADR §2 says a set link's node "changes whole: its name, its tags and any JSON on it". Seed-firmware's set-link nodes carry no json tag, though. The own-node path refuses `unreadable-json` ("it has no json tag") before a rename (`src/operations/catalog/graph/update-node.js:310`). The cases expect the rename to go through, so the Implementer must let a set link's node with no json tag be renamed. Should a fields change on such a node answer `no-section` or `unreadable-json`? No case pins it.
3. **Q3 (E5).** The 500 `settings-unreadable` sentence isn't specified. E5 checks for a non-empty sentence that carries no parse error.
4. **Q4 (L8e).** ADR §3's dry-run sentence names delete-concept and delete-node, not delete-set. L8e expects a delete-set dry run of the two sets to get the same `load-bearing` refusal, because "as it does for every refusal today" covers it: today the lock refuses delete-set's dry run.
5. **Q5 (L8).** AC-8 says "the refusal names what would stop working", and the ADR gives the substance only. L8 checks the code, `input: 'acceptBreaking'`, and that the item is named. Please confirm that is enough.
6. **Q6 (U3, help-matches-answers).** If the SKILL.md sentence gains a backticked code span (for example `PUT /api/firmware-safety`), the "Before you make a concept" section needs a `CITED_FIRST` row (`test/operations/help-matches-answers.test.js:628`). I didn't add one, since the words are the Implementer's. Either that row comes back to the Tester, or the sentence uses no new code span.
7. **Q7 (L6c).** describe-concept's `writable` is visible only through the wording of the `tree-behind-schema` and `unreadable-schema` problems. L6c holds it through `tree-behind-schema`.
8. **Q8 (L9d).** L9d reads "No answer anywhere says that safety is off" strictly: no answer of an off run mentions "safety" at all, load-bearing refusals included. If the load-bearing words are meant to mention safety, L9d changes.
9. **Q9 (scope).** The four input-list changes above aren't lock words. I made them because ADR §3's `acceptBreaking` would otherwise break those exact matches. They skip `acceptBreaking`, and L10b specifies it.

### The Architect's rulings (ADR 0002 Amendment 1, ratified by the owner at the test gate, 2026-12-20)

- **Q1:** the `listed` read leaves out the installed-firmware graph, which is firmware's record of what it installed, not a use (Amendment 1 item 1). L3e and L9b stand as written.
- **Q2:** a firmware node with no json tag is renamed with safety off, its JSON read as `{}`. A section change on it refuses `no-section` (item 2). L3b and L5c stand. No case pins the `no-section` answer. The Reviewer checks it in the diff.
- **Q3:** the sentence is the publish switch's, `This instance's settings file can't be read, so nothing was changed.` (item 3). E5's looser check is enough.
- **Q4:** delete-set's dry run gets the same `load-bearing` refusal (item 4). L8e stands.
- **Q5:** enough. The Reviewer reads each `load-bearing` refusal's words against Decision 3's table.
- **Q6:** the Implementer either keeps the SKILL.md sentence free of a new code span, or adds the `CITED_FIRST` row in the implementation commit and says so in the gate summary.
- **Q7:** confirmed. Checking the wording is the right test.
- **Q8:** confirmed, the strict reading (Amendment 1's last paragraph).
- **Q9:** the four input-list changes stay.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-20 at commit `0719afe93` (branch `A12.15.b-safety-switch`, uncommitted test files on top), one file at a time through the safe wrapper. No `safebin:` line was printed.

### Before implementation

| File | Passed | Failed |
|---|---|---|
| `test/firmware-safety-switch.test.js` | 3 | 22 |
| `test/operations/graph/firmware-safety-locks.test.js` | 9 | 30 |
| `test/operations/graph/firmware-guards-over-today.test.js` | 2 | 1 (FG3) |
| `test/operations/graph/delete-set.test.js` | 31 | 0 (the changed line passes before and after: it skips `acceptBreaking`) |
| `test/operations/graph/delete-node.test.js` | 40 | 0 (the changed line passes before and after: it skips `acceptBreaking`) |
| `test/operations/graph/delete-concept.test.js` | 58 | 0 (the changed line passes before and after: it skips `acceptBreaking`) |
| `test/operations/graph/slug-may-repeat.test.js` | 42 | 0 (the changed line passes before and after: it skips `acceptBreaking`) |

Why each failing case fails:

- **R1–R5, E1–E6:** `Cannot find module '…/src/api/firmware-safety'`. The module doesn't exist yet.
- **E7:** `src/api/firmware-safety/index.js must exist`.
- **A1:** `ROUTE_ACCESS['GET /api/firmware-safety'] … it is undefined`, and the same for PUT.
- **A2:** `src/api/index.js` holds neither registration nor the require.
- **A3:** `put-admin: expected 403, handler not reached; got 200, reached true`. With no table entry, the middleware lets an admin through.
- **S1:** each `PUT /api/settings` carrying `firmwareSafety` answers `200 true`, and the file gains the key.
- **S2:** each `DELETE /api/settings/firmwareSafety(.on)` answers `200 true`, and the key goes or becomes `{}`.
- **U1:** `openapi.yaml must document /api/firmware-safety`.
- **U2:** the catalog has no Conventions line, the rows don't mention safety, and there's no `load-bearing` or `acceptBreaking`.
- **U3:** the "are closed" sentence says nothing of firmware safety.
- **U4:** BIBLE has no §11 rows, no §7 mention, and §14's keys lack `firmwareSafety`.
- **U5:** CONFIGURATION.md has no firmware safety heading.
- **FS1–FS3:** `Cannot find module '…/src/operations/catalog/graph/_firmwareSafety.js'`.
- **L1a, L1b, L1c:** every site has today's code and 409, but its words don't end with the line, e.g. `uc: its words must end with " Only the owner can open firmware's own items, by turning firmware safety off."`. In L1a and L1b, the five `acceptBreaking` writes also answer 400 `unknown-input`. Every graph was unchanged.
- **L1d:** `firmware-node` without the line.
- **L3a, L3b, L3c, L3d:** the first write is refused by today's lock with safety off. The responses are `firmware-concept` (uc, addprop, gp-update) and `firmware-node` (unread).
- **L3e, L9b:** `delset` is refused `firmware-node` today. Once the lock opens, it would be `in-use` (Q1).
- **L4a, L4b:** `f1-on` and `f5-on` lack the line.
- **L5a, L5c:** with no change entry, the updates were refused (`got []`).
- **L6a:** list-element-moves still answers `refused: "firmware-membership"` with safety off.
- **L6c:** `tree-behind-schema` still has the non-writable wording.
- **L8a, L8c, L8d, L8e:** the lock answers (`firmware-concept`, `firmware-node`) where `load-bearing` is expected.
- **L8b:** `'acceptBreaking' is not an input of graph update-concept`.
- **L8f:** none of the seven writes went through (`got []`).
- **L8g:** `firmware-node` on has tag.
- **L9a:** FIDO's delete is refused, so its note is `""`.
- **L9c:** `own-delnode` gets 400: `'acceptBreaking' is not an input of graph delete-node`.
- **L10a:** about 20 operation declarations of the four codes don't mention safety.
- **L10b:** `graph delete-concept declares load-bearing 409 once … got []`. Every load-bearing operation fails likewise.
- **FG3:** `remove-from-concept, unread: … the safety line …`. The words end at "Nothing changed.".

These pass before implementation, as regression guards:

- **R6:** `defaults.json` has no key.
- **A4:** for an unlisted GET, the middleware's default already matches `OWNER_READ`. A1 is what holds the entry.
- **S3:** other keys still save.
- **L2:** the reads with safety on.
- **L5b:** a beside section already changes beside a firmware element.
- **L6b:** the facts.
- **L7a–L7e:** what stays guarded.
- **L9d:** no answer mentions safety today.

### After review round 1

Run on 2026-12-20 at `6cf943eca`, with the review's six cases added and Amendment 2's fix not yet made. No `safebin:` line was printed.

| File | Passed | Failed |
|---|---|---|
| `test/operations/graph/firmware-safety-locks.test.js` | 44 | 1 (L1e) |

The 39 Test Design cases and five of the six new ones (L5d, L6d, L6e, L6f, L9e) pass. L1e fails as it should: with safety on, the delete goes through, where staging refuses it `in-use`. Its output, with each long answer cut short:

```
  FAIL  L1e [AC-1; ADR Amendment 2 item 1; review finding 3]: safety on, a concept whose header the installed-firmware list doesn't name, while it names the concept's core nodes, is refused in-use by delete-concept, dry run too, naming the installed firmware graph, as staging refuses it; nothing changes
        absent: the dry run answers blocked, with an in-use reason; got 200 outcome "would-delete", reasons []
absent: the delete is refused 409 in-use, naming the installed firmware graph, which lists 7 of list's core nodes; got 200 {"success":true,"data":{"outcome":"deleted","nodes":[{"role":"propertyTreeGraph", …
absent: list's header is still there
absent: the graph must be as it was
on: the dry run answers blocked, with an in-use reason; got 200 outcome "would-delete", reasons []
on: the delete is refused 409 in-use, naming the installed firmware graph, which lists 7 of list's core nodes; got 200 {"success":true,"data":{"outcome":"deleted","nodes":[{"role":"propertyTreeGraph", …
on: list's header is still there
on: the graph must be as it was
```

With Amendment 2's fix made in memory (see "The review's cases" under "Bite checks"), all 45 pass.
