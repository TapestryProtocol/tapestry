# Test Plan: Story 1 — The older reinstall stops for firmware edits, and the boot install keeps them

**Story:** `engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md`
**ADR:** `engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md`
**Date:** 2026-12-19

All of it is stack-free. Nothing here installs firmware, reads the live instance or needs a container.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 the stop | RS1: with edits, a full install answers 409 firmware-edited, and runs neither the install nor seed-firmware | `test/operations/firmware-install-stops-for-edits.test.js` | route, stand-ins |
| AC-1 | RS2: the Settings page's body and a single pass are stopped the same way | same | route, stand-ins |
| AC-1, AC-2 | RE1: a header renamed by graph update-node stops the next reinstall, which lists it and writes nothing | same | real route, faked graph |
| AC-2 the list | FE1–FE3, FE10, FE12: each item's shape (name and tapestryKey, or type and both ends), what would be put back, when and by whom, the count and the first ones in a fixed order | `test/operations/lifecycle/firmware-edits.test.js` | unit (pure) |
| AC-3 the undo input | RS3: undoFirmwareEdits: true runs the install and seed-firmware as today | `test/operations/firmware-install-stops-for-edits.test.js` | route, stand-ins |
| AC-4 (a) a fresh instance | RE1, its first step: a fresh instance installs with no stop | same | real route, faked graph |
| AC-4 (b) kept items nobody changed | FE4: kept items no change entry names count for nothing. RE2: real kept items plus a seed-firmware entry, no stop | both | unit; real route |
| AC-4 (c) only non-edit kinds | FE5–FE8: other groups' entries, deletions, sections kept beside, nodes not kept. RE2 | both | unit; real route |
| AC-4 | RS4: with no edits the answer is today's, with or without keepFirmwareEdits | route suite | route, stand-ins |
| AC-5 a dry run | RS5: a dry run runs as today and adds edits | route suite | route, stand-ins |
| AC-6 the page | FR6: the stop's heading, words and list in place of the success panel, no undo control, the button still usable | `test/firmware-reinstall-control.test.js` | UI (jsxRender) |
| AC-6 | FR7: any other failure shows the plain error, not the stop | same | UI (jsxRender) |
| AC-7 the boot install | BK1: every install POST sends `{"keepFirmwareEdits":true}` | `test/brains-launcher-repo.test.js` | script, stub curl |
| AC-7 | BK2: the skipped answer writes the marker, logs one line, then runs the migrations | same | script, stub curl |
| AC-7 | RS6, RS7: keepFirmwareEdits with edits skips the older install and runs seed-firmware; a refusal there is list-not-written | route suite | route, stand-ins |
| AC-7 | RE3: keepFirmwareEdits over a real edit: skipped, the list there, the edit kept | route suite | real route, faked graph |
| AC-4 (boot) | BK3: an ordinary answer logs no kept-edits line | `test/brains-launcher-repo.test.js` | script, stub curl |
| AC-8 | RS10: local trust off answers 409 local-trust-off before the edits are read | route suite | route, stand-ins |
| AC-8 (by hand) | No new test. `node src/firmware/install.js` doesn't pass through the route, and this story doesn't touch that file. The Reviewer checks the diff leaves it alone. | — | review |
| ADR Decision 2.2 | RS8: an input that isn't a boolean, or both true, answers 400 bad-request, and nothing runs | route suite | route, stand-ins |
| ADR Decision 2.3 | RS9: edits that can't be read answer 500 edits-unreadable in a fixed sentence. RS11: requiring the route loads neither the operations module nor `_edits.js` | route suite | route, stand-ins |

FE9 (a relationship counts only for a change with its type and both ends, in that direction) and FE11 (an unreadable entry is skipped) cover Decision 1's matching rule and its implementation note.

### Review round 1 (ADR 0001 Amendment 2)

Added to `test/operations/lifecycle/firmware-edits.test.js`, written before the fixes:

| Finding | Case | What it holds |
|---|---|---|
| Blocking 1 | FE13 | `concept-updated` counts its concept's header: a description alone, a slug alone, and a rename beside `core-nodes-renamed`'s core nodes |
| Blocking 1 (guard) | FE17 | every change kind `src/operations/catalog/graph/` records (`change: '<kind>'`, `entry('<kind>'`) is classed in the suite's `KINDS`, and every kind there is still recorded |
| Blocking 1, non-blocking 1 (guard) | FE18 | each kind in `KINDS`, in the shape its operation records, counts as its class says (node, concept, relationship, deletion, nothing) |
| Non-blocking 1 | FE14 | a relationship change's `node` and `nodes` count for nothing; firmware's own kept relationship still counts |
| Non-blocking 1 | FE15 | `misfit-tolerated` counts for nothing; the write it came with counts |
| Non-blocking 6 | FE16 | two entries at the same `at`: `last` is the greater id, in either order |
| Non-blocking 4 | FE19 | `readFirmwareEdits`, in a child with `_concepts.assistant` and `_seed`'s `readState` and `plan` patched: none, reading no change entries, with no assistant key, a held address and plan's `address-held`; through the same patches, a kept node an entry names counts |

FE6 changes with the amendment: its other change naming the node in `nodes` is now `core-nodes-renamed`, since `enumeration-added` changes a relationship.

Before the fixes, FE13, FE14, FE15, FE16 and FE18 fail. FE18 names `concept-updated`, the four membership and enumeration kinds, and `misfit-tolerated`. FE17 and FE19 pass already. FE17 holds the table to the catalog as it is. FE19 covers early returns the code already has. Each one's bite is checked with a scratch edit after the fixes.

After the fixes, FE passes 19 of 19. Each guard was then taken out of `_edits.js` by a scratch edit, one at a time, and the file restored after (it matched its backup byte for byte):

| Guard taken out | Cases that fail |
|---|---|
| `concept-updated`'s `concept` | FE13, FE18 |
| the `continue` after a relationship change | FE14, FE18 |
| `misfit-tolerated` in `NOTHING` | FE15, FE18 |
| the tie-break by id | FE16 |
| the assistant key check | FE19 |
| the held-address check | FE19 |
| the `address-held` catch | FE19 |
| (a scratch file recording `change: 'scratch-kind'` under the graph catalog) | FE17, naming the kind and its file |

The fix round's scoped gate (record `tmp/gate-runs/20261220T025518Z-62362-b8ed.json`) ran the same 310 suites: 5,274 passed, 3 failed, 70 skipped. The three are again `router-stream-limit-on-connect`'s P1–P3, the macOS `sed` failure. No `safebin:` refusal.

### Review round 2 (ADR 0001 Amendment 2 item 9)

Round 2 found that the six property writes rewrite the concept's property tree graph, and no change entry names it. Written before the fix:

| Case | What it holds |
|---|---|
| FE20 | each property write's change counts the property tree graph of the concept whose header its `concept` names, when that tree graph is kept: an enumerate's catch-up adding a property counts the tree graph alone, and a schema change counts the property, the schema and the tree graph. Another concept's tree graph isn't counted, and neither is any other kind naming the header (`field-marked`, `section-added`, `misfit-tolerated`) |
| FE18 | the five property-write kinds move to the class `property` in `KINDS`. With a concept's header and a kept property tree graph in the plan, only that class counts the tree graph |
| RE4 | the real route and seed-firmware over the installed graph: the word concept's property tree graph is renamed, and one `graph add-property` entry names only the header and a new property. The reinstall stops, listing the tree graph, and writes nothing. This also holds the read to asking for entries that name such a header |

Before the fix: FE18 fails, naming the property kinds that don't count the tree graph. FE20 fails on its first assertion. RE4 answers 200, its list `kept: 8` (the older installer's seven differences and the rewritten tree graph).

**Written during the fix: FE21, and a change to RE4.** The first bite check of the read found nothing failing when the fix's header keys were taken out of it. On the installed fixture the older installer leaves every core node's membership missing (`HAS_ELEMENT` from each core-node superset), so every header is already an end of a kept relationship, and the read reaches the entry that way. A clean instance has no such leftovers. FE21 holds the read there. In a child, the plan keeps only the tree graph, the header is unchanged and there is no kept relationship. The read must ask for the header's key, and the tree graph counts from the entry. RE4 now picks its concept from seed-firmware's own plan over the installed graph: one whose header and tree graph aren't kept before the rewrite. Its comment says why it can't guard the read on that fixture.

After the fix, FE passes 21 of 21 and the route suite 15 of 15. The new guards, taken out of `_edits.js` one at a time by scratch edits (the file restored and compared after each):

| Guard taken out | Cases that fail |
|---|---|
| the tree graph in a property write's names | FE18, FE20, FE21, RE4 |
| the headers in the read's keys | FE21 |
| the named concept's tree graph (every tree counted instead) | FE20 |
| the property-write kinds (any kind naming a header counts its tree) | FE18, FE20 |

Round 1's bite table was run again over the new code, and every row still fails as listed.

The round-2 fix's scoped gate (record `tmp/gate-runs/20261220T033018Z-15835-62e1.json`) ran the same 310 suites: 5,277 passed, 3 failed, 70 skipped. The three failures are again `router-stream-limit-on-connect`'s macOS `sed` cases. There was no `safebin:` refusal.

### Review round 3 (ADR 0001 Amendment 2 item 9, revised)

Round 3 found that the same property commit also rewrites the concept's primary property, and no change names it. FE18, FE20, FE21 and RE4 now hold the primary property beside the tree graph:

- **FE18:** the class `property` must count both kz's kept tree graph kg and its primary property kq, and every other class neither.
- **FE20:** the enumerate's catch-up counts dog's tree graph and primary property. The schema change counts four nodes: the property, the primary property, the schema and the tree graph. Cat's tree graph and primary property count nothing.
- **FE21:** on a clean instance with both kept, the read asks for the header, and both count.
- **RE4:** picks a concept whose header, tree graph and primary property aren't kept, renames the tree graph and the primary property, and the stop lists both.

Before the fix, each fails because the primary property isn't counted. RE4 lists the tree graph alone (`count: 1`).

After the fix, FE passes 21 of 21 and the route suite 15 of 15. The guards, taken out of `_edits.js` one at a time by scratch edits (the file restored and compared after each):

| Guard taken out | Cases that fail |
|---|---|
| both rewritten nodes in a property write's names | FE18, FE20, FE21, RE4 |
| the headers in the read's keys | FE21 |
| the named concept's nodes (every concept's counted instead) | FE20 |
| the property-write kinds (any kind naming a header counts its nodes) | FE18, FE20 |
| the primary property (tree graph only) | FE18, FE20, FE21, RE4 |
| the tree graph (primary property only) | FE18, FE20, FE21, RE4 |

Round 1's bite table was run again over the new code, and every row still fails as listed.

The round-3 fix's scoped gate (record `tmp/gate-runs/20261220T040242Z-12571-68da.json`) ran the same 310 suites: 5,277 passed, 3 failed, 70 skipped. The three failures are again `router-stream-limit-on-connect`'s macOS `sed` cases. There was no `safebin:` refusal.

## Edge cases

- [x] **No edits.** RS4, RE2 and BK3 show today's answer and today's log, unchanged.
- [x] **The read fails.** RS9: it fails closed, so nothing runs, and the words don't leak.
- [x] **Inputs of the wrong type, or both inputs given.** RS8, which holds `false` (RS2) apart from absent.
- [x] **Edits past the cap.** FE12: 25 edits show 20 plus "5 more". FR6 shows "and 1 more" on the page.
- [x] **An edit restored, or a firmware node deleted and made again.** FE8 (outcomes changed, put-back, added).
- [x] **The same node named by several entries.** FE10: the latest counting entry wins, and a later non-graph entry doesn't.
- [x] **The instance's own writes (`byRole: 'local'`).** FE10: the pubkey is null, as the change history gives it. FR6: the page says "the instance".
- [ ] **Concurrent calls.** Not covered. The ADR accepts the race between the read and the older install (Consequences).
- [ ] **Concept Graph API unavailable.** Not applicable. The route reads Neo4j directly, and RS9 covers that read failing.

## Test infrastructure

- Test framework: Node's built-in runner. The two new suites under `test/operations/` are found by `test/helpers/discoverSuites.js`, so they need no registry line. The other two suites are already in `test/registry.js`.
- **Changes to test helpers:**
  - `test/helpers/firmwareInstallListChild.js` gains an always-present stand-in for `src/operations/catalog/lifecycle/_edits.js`. It answers "no edits" unless a case says otherwise, so the cases of story 110's suite (IR1–IR10) still read no graph once the route reads edits. Its `alone` mode also reports `editsLoaded`. IR1–IR11 still pass with it.
  - The stub curl in `test/brains-launcher-repo.test.js` now records each install POST's `-d` body as `postBodies`, which leaves `posts` as it was.
- **The real-graph cases (RE1–RE3)** run the real route over the real operations module, seed-firmware and `_edits.js`, through `test/helpers/firmwareListGraph.js`'s `opsRun` and `test/helpers/cypherEngine.js`. Only the older install is stood in for, as IR11 does it.
  - The fixture is `seedFirmwareFixtures.todayState()` and a copy of `firmware/active`.
  - RE1 reinstalls once to get seed-firmware's list. Then it renames the word, superset or set header in a copy of that graph, and adds `GraphChange` nodes in the shape `src/operations/changes.js` writes.
- **For the Implementer:**
  - The cypher engine's subset has no `any()` (see its `FUNCTIONS`). Write Decision 1's read as `size([k IN c.keys WHERE k IN $keys]) > 0`, which the engine runs, or add `any` to the engine with a test.
  - The read's rows are `{ id, at, byRole, byPubkey, operation, changes }`, so alias each column. Without aliases the rows come back keyed `c.at` and so on. FE takes entries in that shape.
- Firmware state: none. No `POST /api/firmware/install` precondition, since nothing touches the live instance.
- Fixtures: inline in each suite. FE builds seed-firmware plan results and `state.found` by hand.

## How to run

On this Mac, never run the full `npm test`: it writes to the live agent-memory instance. Run each suite alone through the safe wrapper. It puts a curl and a docker that refuse first on PATH, sets a dead `BRAINSTORM_CONF_PATH` and dead endpoints, and runs `node` in the worktree.

```
safe-run.sh test/operations/lifecycle/firmware-edits.test.js
safe-run.sh test/operations/firmware-install-stops-for-edits.test.js
safe-run.sh test/operations/firmware-install-leaves-a-list.test.js
safe-run.sh test/firmware-reinstall-control.test.js
safe-run.sh -e "require('./test/brains-launcher-repo.test.js').run().then(r=>console.log(JSON.stringify(r)))"
```

On CI, `npm test` runs them all.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-19 at a47601a86 (the ADR commit) with these tests added. The safe wrapper's log showed no `safebin:` refusal in any run.

```
operations: what counts as a firmware edit (firmware-safety-switch #1): 0 passed, 12 failed, 0 skipped
  every FE case: src/operations/catalog/lifecycle/_edits.js is missing: ADR firmware-safety-switch/0001 Decision 1 makes it, exporting editsOf

operations: the older reinstall stops for firmware edits (firmware-safety-switch #1): 4 passed, 10 failed, 0 skipped
  RS1  {}: 409 firmware-edited; got 200 {"success":true,"created":3,"list":{"state":"written",...}}
  RS2  {"pass1":true,"pass2":true,"dryRun":false}: 409 firmware-edited; got 200 {...}
  RS4  {}: the edits were read; got 0
  RS5  the dry run's answer holds the edits; got undefined
  RS6  200 skipped firmware-edits; got 200 {"success":true,"created":3,"list":{...}}
  RS7  seed-firmware was called and the install wasn't; got 1 and 1
  RS8  {"undoFirmwareEdits":"yes"}: 400 bad-request with words; got 200 {...}
  RS9  500 edits-unreadable; got 200 {...}
  RE1  409 firmware-edited; got 200 {"success":true,"created":0,"list":{"state":"unchanged",...,"kept":8,...}}
  RE3  200 skipped firmware-edits; got 200 {"success":true,"created":0,"list":{"state":"unchanged",...}}
  passing now, as guards of today's behaviour: RS3 (undo runs as today), RS10 (local trust off first),
  RS11 (nothing loaded at require), RE2 (no stop without a graph entry)

firmware-reinstall-control: 5 passed, 2 failed
  FR6  FirmwareExplorer exports FIRMWARE_REINSTALL_COPY.stoppedHeading
  FR7  FirmwareExplorer exports FIRMWARE_REINSTALL_COPY.stoppedHeading

brains-launcher-repo: 48 passed, 3 failed
  BK1  the install POST's body is {"keepFirmwareEdits":true}; got "{}"
  BK2  one line matching /^\[firmware-on-boot\] kept the owner's firmware edits\b.*seed-firmware/; got [...]
  O1   got "unassigned"  (pre-existing here, not this story's: see below)

operations: the firmware install route leaves an installed-firmware list: 11 passed, 0 failed (with the child's new stand-in)
```

**O1 fails in this worktree before any change.** HEAD's own copy of the suite fails it the same way. O1 resolves nostr-tools under the worktree's path, and the worktree has no `node_modules`. CI has them.

RE1's stopped-for answer above shows `kept: 8`. One is the rename. The other seven are the older installer's drift (ADR 0089), the case FE4 and RE2 keep out of the count.

### After implementation

All this story's tests pass, run through the safe wrapper on 2026-12-19. The log showed no `safebin:` refusal.

```
operations: what counts as a firmware edit (firmware-safety-switch #1): 12 passed, 0 failed
operations: the older reinstall stops for firmware edits (firmware-safety-switch #1): 14 passed, 0 failed
firmware-reinstall-control: 7 passed, 0 failed
brains-launcher-repo: 51 passed, 0 failed
```

The scoped gate (record `tmp/gate-runs/20261220T020903Z-70194-2fa0.json`) ran 310 suites: every suite under `test/operations/`, and 42 top-level suites that read a changed file, BIBLE or `docs/STACK.md`. It found 5,267 passed, 3 failed and 70 skipped. The three failures are P1–P3 of `router-stream-limit-on-connect`. Its patch script uses GNU `sed -i`, which this Mac's BSD `sed` refuses ("invalid command code f"). The story doesn't touch that script, and CI runs Linux.

Three suites outside the plan changed with the code:

- **`test/operations/firmware-install-refuses-without-local-trust.test.js` and `test/helpers/firmwareInstallRouteChild.js`** stand in `_edits.js` with one that answers no edits. See the story's Deviations.
- **`test/operations/firmware-files-readers.test.js` and `test/operations/firmware-reading-docs.test.js`** hold six readers of the firmware's files, not five. See ADR 0001 Amendment 1.

FR14 in the local-trust suite fixes the 409's documented fields at `success`, `code` and `error`. So `src/api/openapi.yaml`'s 409 describes `edits` in its words rather than as a field.

O1 passed here with the main checkout's `node_modules` linked into the worktree while the tests ran. The link was taken out before the commit.
