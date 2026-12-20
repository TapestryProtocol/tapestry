# Test Plan: Story 2 — The owner's safety switch, and the graph operations' firmware guards follow it

**Story:** `engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md`
**ADR:** `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md`
**Date:** 2026-12-20

Two new suites, one new helper, and five existing suites changed:

- `test/firmware-safety-switch.test.js` (new, registered in `test/registry.js`): the switch. It covers the reader, the two routes, the route table, who may use them (the real `authMiddleware`), the general settings routes, and the docs. 25 cases.
- `test/operations/graph/firmware-safety-locks.test.js` (new, found by `test/operations.test.js`): the four locks, the reads, update-node in place, what stays guarded, the load-bearing few, the delete notes, and the declarations. 39 cases.
- `test/helpers/firmwareSafetyFlip.js` (new): a preload for `test/helpers/operationsHarness.js`. Before a request carrying the header `X-Test-Firmware-Safety` (`on`, `off` or `absent`) is sent, it rewrites the run's settings file and keeps every other key, as `PUT /api/firmware-safety` would. That lets one run flip the switch between graph operations.
- Re-aimed: `test/operations/graph/firmware-guards-over-today.test.js` FG3, and four suites' exact input lists (see "Existing suites changed").

## Coverage map

| Criterion | Cases | File | Level |
|---|---|---|---|
| AC-1 Safety on by default, and when in doubt | R1, R3, R4, R6, E1; FS2; L1a, L1b, L1c, L1d, L2 | both | unit (child process), integration (harness) |
| AC-2 Reading the switch | E1, A1, A4 | switch | unit, middleware |
| AC-3 Flipping the switch | R2, R5, E2, E3, E5, E6, A1, A3; FS2, FS3; L4a | both | unit, middleware, integration |
| AC-4 Nothing else writes the choice | S1, S2, S3 | switch | handlers (accessHarness) |
| AC-5 Safety off opens the four locks | L3a, L3b, L3c, L3d, L3e; L5a, L5b, L5c | locks | integration |
| AC-6 The reads match | L2, L6a, L6b, L6c (L3e for the delete they offer) | locks | integration |
| AC-7 Still guarded with safety off | L7a, L7b, L7c, L7d, L7e | locks | integration |
| AC-8 The load-bearing few | L1a (acceptBreaking with safety on), L8a–L8g, L10b | locks | integration |
| AC-9 What answers say | L9a, L9b, L9c, L9d | locks | integration |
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
| L6a | AC-6 | Safety off: list-element-moves has no `firmware-membership`; list-set-links has every link `firmware: false` and no `firmware-node`; describe-section has rename and fields `yes`. |
| L6b | AC-6 | Facts stay the same: describe-section `whose: 'firmware'` and `keptIn: 'beside'`. describe-node and list-concepts answer identically on and off, and describe-concept's `firmware` is true. |
| L6c | AC-6 | Safety off, describe-concept counts dog writable: its `tree-behind-schema` message is the writable variant. |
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
| L9d | AC-9 | No answer in any off run mentions "safety", whether a write, a read, or a refusal (load-bearing included). |
| L10a | AC-11 | Every operation declaring one of the four codes says "safety" in its `when`. |
| L10b | AC-8, AC-11 | The five operations declare `load-bearing` 409 once, with a `when`, and an optional boolean `acceptBreaking`. |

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
- [x] A set link's node, which has no json tag (L3b, L5c; see Q2).
- [x] Graph rules' order: `made-elsewhere` comes before any lock (L7b).
- [ ] Concurrent PUTs: not covered. `updateOverrides` is the publish switch's writer, which has the same exposure.

## Test infrastructure

- Node's built-in runner. Both suites are stack-free: no Neo4j, strfry, Redis, network or docker. Nothing signs or writes a key.
- **Firmware state: no `POST /api/firmware/install` and no live graph.** Every graph is a fixture written to a temp file:
  - **FW**, `test/helpers/firmwareListGraph.js` `fw()`: firmware's dog, listed (H_DOG, S_DOG, WORKING, HERDING, GUARD, ROVER, LASSIE, FIDO), plus the owner's toy, pet, MY_DOGS and REX. The kernel headers are placeholders, and the property concept has no schema.
  - **SEEDED**, `test/helpers/seedFirmwareFixtures.js` `seededState()`: the whole of seed-firmware. That is the 17 kernel concepts, the 14 relationship types (only the kernel ones), 22 set-link nodes (no json tag), the graph rules, the fields set (empty) and the general-purpose relays set (4 elements).
  - **GADGET**: SEEDED plus `gadget` and `widget` from create-concept, and `coat` on gadget from add-property. Gadget's header and superset are then added to the installed-firmware list's JSON.
  - `P.world()` (protected toy), `M.seedMemberships()` (peerItem) and `CT.unlinkSetGraph()` (Songbirds), for L7.
- Settings per run: a temp file holding `adminPubkeys: [ADMIN]` and the mode. `TAPESTRY_SETTINGS_PATH` is passed through `opsRun`'s `env`.
- The flip preload is `test/helpers/firmwareSafetyFlip.js`, given in `spec.preload`. It is keyed on a request header, so it needs no per-request hook in the harness.

## How to run

On this Mac, never run `npm test`: it writes to the live local instance. Run one file at a time through the safe wrapper, from the worktree root:

```
/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh test/firmware-safety-switch.test.js
/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh test/operations/graph/firmware-safety-locks.test.js
/private/tmp/claude-501/s/332368011228/scratchpad/safe/safe-run.sh test/operations/graph/firmware-guards-over-today.test.js
```

In CI, both suites run in the stack-free `npm test` gate. The switch suite runs through `test/registry.js`, and the locks suite through `test/operations.test.js`'s discovery. The locks suite takes about 20 s, and the switch suite about 2 s.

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

## Planned bite checks (after implementation)

Each guard is taken out of the implementation by a scratch edit, one at a time. The file is restored and compared after each.

| Guard taken out | Cases that should fail |
|---|---|
| The reader's catch on a thrown read (let it throw, or answer `default`) | R4, E1, FS2, L1c |
| `on === false` loosened to a falsy test | R3, FS2 |
| A cache on the reader (first read kept) | R5, FS2, FS3, L4a, L4b |
| PUT's exact-body check (allow extra keys) | E4 |
| PUT's `getOverridesStrict()` check | E5 |
| The PUT entry made `OWNER_READ` or owner-and-admins | A1, A3 |
| `OWN_ROUTE_REFUSALS.firmwareSafety` | S1, S2 |
| `firmwareLocked()` always false | FS2, L1a–d, L4a, L4b |
| `firmwareLocked()` always true | FS2, FS3, L3a–e, L4a, L5a, L5c, L6a, L6c, L8a–g, L9a |
| `lockRefusal` without the line | FS3, L1a–d, L4, FG3 |
| One lock site left unconditional, each in turn | that site's L1 row (still passes) and its L3 row |
| One lock site thrown without the line, each in turn | that site's L1 row |
| The load-bearing check removed, per operation | L8a (delete-concept, update-concept), L8c (update-node), L8d (delete-node), L8e (delete-set), L8f |
| The load-bearing check run before the lock with safety on | L1a, L1b (the `acceptBreaking` rows) |
| `acceptBreaking` not honoured | L8b, L8c, L8d, L8e, L9a |
| Load-bearing applied to description, to a non-kernel type, or to a move | L8a, L8c, L8g, L8d |
| A delete's note left out / added to own deletes | L9a, L9b / L9c |
| A read's firmware branch kept with safety off (each read) | L6a, L6c |
| Option C: the installed-firmware reader answers "not firmware" while off | L6b, L7a (firmware-prunes, firmware-slug) |
| update-node moves a beside section to the json tag | L5b |
| update-node records the json-tag change with `property` | L5a |
| "safety" said in an off answer | L9d |
| `made-elsewhere` moved after the lock | L7b |

Before writing the cases, I checked the fixtures with a scratch preload, deleted afterwards and never committed. It stubbed `installedFirmware`'s `isFirmwareConcept`, `isFirmwareNode`, `madeRelationship`, `madeReference` and `madeInto` to "not firmware's", to see whether each AC-5 write goes through once firmware is open. These went through: L3a, L3c, L3d, L5a, L6a, L6c, L8g and L9d. Three cases still failed for reasons the switch doesn't touch. L3e and L9b are question Q1. L3b and L5c's set-link rename is question Q2. The stub can't stand in for `keptIn`, the set-link test or the facts, so its L5b, L6b and L7a results don't count. Its L7a failure did show that L7a catches Option C.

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
