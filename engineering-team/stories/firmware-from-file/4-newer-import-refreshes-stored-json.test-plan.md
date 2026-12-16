# Test Plan: Story 4 — A newer import shows the file's values, not the old ones

**Story:** `engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md` (owner decision 1: a membership change counts as a change)
**ADR:** `engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md` (accepted with the owner's four decisions)
**Date:** 2026-12-16

## What these tests prove, in one paragraph

The case that matters most is the round trip that failed on 2026-12-15, and it now runs stack-free in the gate: world A edits an element through the real `graph update-node` (as the Explorer's edit form does), exports, and instance B imports the newer file over the old one. Then B reads the element through `graph list-node-fields`, the read the Explorer's element page uses. Today that read still shows the old description and no size. The preview says "1 to change (Sprocket: tags)" and `cacheOutOfDate` is 0, exactly as on 2026-12-15. The test passes only when the read shows the file's values with no edit or save. Around it, the other cases pin which nodes are rebuilt and which are left alone; that cache-only content is kept and reported, never laundered; that a failed rebuild never fails the import; and the answer and dialog fields that tell the person.

## The worlds

All data is generic and made up (the "Widgets and Gadgets" dummy of stories 1–3), never the real firmware. No instance's assistant pubkey appears.

**World A and instance B** are story 2's (`test/helpers/fileImportFixtures.js`): A's extended dummy exports 32 nodes, and B is firmware installed under a throwaway key `KEYS_B`.

**Versions of the tapestry** (`test/helpers/fileRebuildFixtures.js`, `versions()`). Each is made on a copy of world A and exported by the real `export file`:

| Version | Made by | What differs from v1 |
|---|---|---|
| `v1` | world A as it stands | (the base) |
| `edit` | real `graph update-node` on Sprocket: `size: "large"` and a new description | Sprocket's json tag only (the Eagle case) |
| `setDesc` | an engine statement: Blue Widgets' json tag gains `set.description` (no operation edits a set) | Blue Widgets' json tag only |
| `in` | an engine statement: `Shelf HAS_ELEMENT Sprocket` | one relationship; no node's labels, properties or tags |
| `newInSet` | real `graph create-element` Gear in Blue Widgets | Gear made; Blue Widgets' own record unchanged |
| `weight` | an engine statement: Cog CITES Sprocket's `weight` 3 → 9 | one relationship's properties only |

`checkVersions` asserts each row's "only" claim when the fixtures are built, so a fixture can't drift into testing something else without failing as setup.

**B's starting point.** `baseB()` imports v1 into a fresh B and keeps the run's folder: its graph and its own LMDB store. `fork(base)` copies both, so every case starts from the same B.

## Test infrastructure (and what was added)

- **Runner.** Node's built-in runner through the gate. The suites under `test/operations/import/` are found by `operations.test.js`'s `expand`. The dialog suite is registered in `test/registry.js`.
- **No live stack, no live Neo4j, nothing skipped.** Every suite is stack-free. None needs `POST /api/firmware/install` or any container: firmware on B is the fixtures' install-shaped graph.
- **Two ways to run the derive step inside the operations harness:**
  - **The stand-in** (the existing `test/helpers/refreshFromGraphStub.js`, preloaded by default) answers a chosen outcome per key. It records each call with the json tags the node held when the call ran, which proves the call came after the commit. Used by `file-rebuild-answer.test.js`.
  - **The real thing** (new): `test/helpers/neo4jDriverOverGraphFake.js` is a harness preload. It replaces `src/lib/neo4j-driver.js` with one that runs every statement through `cypherGraphFake.exec` over the graph fake's own state file, read fresh at each call. So the real `refreshFromGraph` and the derivers read the graph the import committed and write the run's real LMDB (`<dir>/lmdb`). It records each `store.put` (`runs.storePuts`), and it can fail a store write or a derive read for chosen keys (`driverOverGraph.failPutFor` / `failReadsHolding`). Used with `spec.refreshStub: 'real'` by the fresh, links and kept suites.
  - This is the ADR's "child harness like refreshFromGraphChild.js" taken one step further. It runs inside the real import, so the whole path is exercised: the plan, the commit, the rebuild list, `refreshFromGraph`, the derivers, the store, and the field read. `file-rebuild-set-deriver.test.js` also uses `refreshFromGraphChild.js` itself, for the deriver-level check.
- **`test/helpers/deriveModuleFailsToLoad.js`** (new preload): every require of `src/lib/tapestry-derive.js` throws (RA14).
- **`test/helpers/exportFixtures.js` `runExport`** gains an optional `harness` object, merged into the harness spec (refreshStub, preload, driverOverGraph). Left out, the spec is byte-for-byte as before. Stories 2 and 3's import suites were re-run after the change and pass unchanged.
- **The dialog suite** renders `ImportFromFile.jsx` with `test/helpers/jsxRender.js`. jsxRender's TypeScript transpile keeps a `.mjs` file an ES module, which it can't evaluate. So the suite loads the real `importFile.mjs` (and its `exportFile.mjs`) as CommonJS itself and hands it over as that import. No fake of the page's own logic is used.

## Coverage map

Level key: **unit** = pure, in-process. **wiring** = harness, refresh stand-in. **e2e** = harness, real derive step and store. **deriver** = refreshFromGraphChild. **UI** = jsxRender.

| Criterion | Test | File | Level |
|---|---|---|---|
| **AC1 — the 2026-12-15 round trip** | RF1: Sprocket edited on A by update-node, exported, imported over v1. The preview says 1 to change (Sprocket: tags). Before the import, the field read shows v1's description and no size. After it, the field read shows the file's description and size, with no edit or save. The stored entry is stamped `derive:` and holds the graph's section. The answer lists Sprocket in `cacheRebuilt` | `file-rebuild-fresh.test.js` | e2e |
| AC1 — changed element, wiring | RA1: one `refreshFromGraph` call, for Sprocket alone, made after the commit (the node held the file's json then). `cacheRebuilt` is `[{ key, name: 'Sprocket' }]`, `cacheNotRebuilt` is empty, `cacheOutOfDate` is 0 | `file-rebuild-answer.test.js` | wiring |
| AC1 — changed set | RF2: B's stored entry for Blue Widgets holds the file's `set.description`, is stamped `derive:Set`, and still lists Sprocket among its elements | `file-rebuild-fresh.test.js` | e2e |
| AC1 — changed set, wiring | RA2: one call, for Blue Widgets, after the commit; it is listed in `cacheRebuilt` | `file-rebuild-answer.test.js` | wiring |
| AC1 / Decision 3 — the set deriver | SD1: without `fromGraph` the set deriver still builds on the stored entry (the default is unchanged). SD2: with `fromGraph` it builds from the json tag, keeping the set's own word type (ADR 0127 D7). SD3: `refreshFromGraph` on a set answers refreshed, stamped `derive:Set`, with its elements taken from the graph | `file-rebuild-set-deriver.test.js` | deriver |
| **AC2 — unchanged untouched** | RF3: in RF1's import, every other node's entry is exactly as it was (content, `updatedAt`, stamp), no entry is added or removed, and the store is written for Sprocket's key alone. The test also checks that write happened | `file-rebuild-fresh.test.js` | e2e |
| AC2 — wiring | RA1: no refresh call for any node the file leaves as it is | `file-rebuild-answer.test.js` | wiring |
| AC2 — pure | RL5: an unchanged node that no added, removed or restored relationship reaches is not listed | `file-rebuild-list.test.js` | unit |
| **AC3 — same file twice** | RF4: no store write at all, and every entry as it was. `cacheRebuilt` and `cacheNotRebuilt` are empty, `cacheOutOfDate` is 0 | `file-rebuild-fresh.test.js` | e2e |
| AC3 — wiring and pure | RA3: no refresh call, both lists empty, `cacheOutOfDate` 0. RL6: the plan gives an empty list | answer / list | wiring / unit |
| **Owner decision 1 — put in** | LK1: after version `in`, Sprocket's stored `elementOf` names Shelf (and still Blue Widgets), Shelf's `elements` names Sprocket, and both are stamped `derive:`. LK2: the store is written for those two keys alone, and every other entry is as it was | `file-rebuild-links.test.js` | e2e |
| Owner decision 1 — put in, wiring | RA4: refresh calls for Sprocket and Shelf, once each, and no other. Neither is counted or listed as "to change" in the preview or the import (the owner's preview decision) | `file-rebuild-answer.test.js` | wiring |
| **Owner decision 1 — taken out** | LK3: the import of v1 after `in` writes both ends again, and neither stored entry names the other any more (Sprocket keeps Blue Widgets) | `file-rebuild-links.test.js` | e2e |
| Owner decision 1 — taken out, wiring | RA5: calls for both, no other | `file-rebuild-answer.test.js` | wiring |
| **Owner decision 1 — new element in an existing set** | LK4: Blue Widgets' stored `elements` names Gear beside Sprocket. Gear's own entry is stamped `derive:` and names Blue Widgets, and Gear's field read shows its description | `file-rebuild-links.test.js` | e2e |
| Owner decision 1 — new element, wiring | RA6: Blue Widgets is not "to change". The calls are Gear, then Blue Widgets, and no other. `cacheRebuilt` names both, in that order | `file-rebuild-answer.test.js` | wiring |
| **Relationship properties only** | RF5: Cog CITES Sprocket's weight changes; neither end's entry is written and both are as they were. RA7: no refresh call, `cacheRebuilt` empty. RL5: `relsChanged` ends are not listed | fresh / answer / list | e2e / wiring / unit |
| **AC4 — hand-written, unstamped** | KP1: Sprocket's entry written through the store's put with no stamp, holding a section no graph node holds. After the import it is exactly as it was, with no store write for it; the graph holds the file's Sprocket; `cacheNotRebuilt` names Sprocket as `kept` with why, and `cacheOutOfDate` is 1 | `file-rebuild-kept.test.js` | e2e |
| AC4 + Decision 5 — non-derive stamp | KP2: the same entry stamped `hand-written` keeps its stamp and content. The import never re-stamps it, so the launder is gone for `import file` | `file-rebuild-kept.test.js` | e2e |
| AC4 + answer 3 + owner decision 2 — `lmdb:` pointer meets inline JSON | KP3: B's Sprocket is set up as the old offload left a node: json tag `lmdb:<key>`, entry stamped `offload`. After the import, B's json tag is the file's, inline. The offloaded entry, now the only copy of the pre-file JSON, is kept as it was, and the answer names Sprocket as `kept` | `file-rebuild-kept.test.js` | e2e |
| AC4 — wiring | RA9: a `kept` outcome lands in `cacheNotRebuilt` with its why; `cacheOutOfDate` is 1 | `file-rebuild-answer.test.js` | wiring |
| **AC5 — store write fails** | KP4: the import answers 200 success and is committed (graph and change entry). The old entry is still there, unchanged, because nothing is removed first. `cacheNotRebuilt` names Sprocket as `failed` with why; `cacheOutOfDate` is 1 | `file-rebuild-kept.test.js` | e2e |
| AC5 — derive read fails | KP5: the same, with a read of the derive step failing | `file-rebuild-kept.test.js` | e2e |
| AC5 — wiring | RA8: a `failed` outcome still gives success, is committed, writes the change entry, and is named by key and name with why. RA10 (Decision 2): outcome `none` goes in neither list | `file-rebuild-answer.test.js` | wiring |
| AC5 / Decision 2 — derive module won't load | RA14: the import still succeeds and is committed. Every node it would have rebuilt (Gear, then Blue Widgets) is in `cacheNotRebuilt`, `failed`, with the load error as why | `file-rebuild-answer.test.js` | wiring |
| **AC5 — the dialog warns** | DW1: the result names each node not rebuilt. Failed nodes are shown together with how to repair them (save once, in the Explorer), apart from kept nodes, which say their stored copy was kept. DW2: a node with no name is shown by its key | `test/tapestry-import-file-dialog.test.js` | UI |
| AC5 — no warning when all rebuilt | DW3: with every node rebuilt, no warning words appear, and `cacheRebuilt` is not shown (Decision 4). DW5: an answer from before this story (neither field) shows no warning | same | UI |
| Decision 4 — the old sentence | DW4: "… could not be rebuilt; cache rebuild can." is gone from the dialog and from `ImportFromFile.jsx` | same | UI |
| **Dry run** | RA11: a dry run (versions `edit` and `in`) calls no refresh and answers none of `cacheRebuilt`, `cacheNotRebuilt` or `cacheOutOfDate`; the real import does carry them. AO2: the same at `answerOf`. FR16 (edited): the round-trip dry run carries neither new field | answer / list / round-trip | wiring / unit / integration |
| Dry run — link-only nodes not "to change" | RA4, RA5, RA6: `counts.changed` is 0 and `changed` is empty in the preview, while the import rebuilds them | `file-rebuild-answer.test.js` | wiring |
| **First-import regression** | RF6: every one of the 32 nodes made gets an entry stamped `derive:` for its own key; `cacheRebuilt` lists each, and `cacheNotRebuilt` is empty. RA12: each made node and each restored link's far end is refreshed exactly once, the made first; `cacheRebuilt` follows the call order | fresh / answer | e2e / wiring |
| First import — restored links' far ends (ADR Consequences) | RF7: each of B's own nodes at the far end of a restored link (firmware's supersets) gets an entry stamped `derive:` that names the imported node | `file-rebuild-fresh.test.js` | e2e |
| **Decision 1 — the pure list** | RL1: shape `{ key, name }`. RL2: order: made in the writes' order (not the plan's), then changed, then the ends of added, removed and restored relationships. RL3: each key once, at its first place. RL4: an end with no key here is skipped. RL5: left out on purpose. RL7: names from the plan (name, else tapestryValue, else the name tag; a reused node's name here; a restored link's `otherName`; else null). RL8: both ends of a restored link, either direction. RL9: a reused node at the end of a new relationship is listed | `file-rebuild-list.test.js` | unit |
| Decision 4 — answer fields | AO1: `answerOf` carries both fields and `cacheOutOfDate` for a real import. Every wiring and e2e case asserts `cacheOutOfDate === cacheNotRebuilt.length` | list / all | unit |
| Decision 4 — declaration and docs | RA13: the result schema has `cacheRebuilt` and `cacheNotRebuilt` as arrays, its description names both, and `docs/TAPESTRY_GRAPH_FILE.md` names both | `file-rebuild-answer.test.js` | wiring |

## Edge cases

- [x] Empty input: the same-file-twice plan gives an empty list (RL6, RA3, RF4).
- [x] Duplicates: a node reached by several relationships, or both made and linked, is rebuilt once (RL3, RA12).
- [x] An end with no key here, and a restored link with no `otherKey` (RL4).
- [x] A node that is no file node: a restored link's far end (RL8, RA12, RF7) and a reused node (RL9).
- [x] Concurrent or partial failure: a store write that throws, a read that throws, and the derive module failing to load. Each leaves the import committed and reports the node (KP4, KP5, RA14). Nothing is removed before a rebuild (KP4, KP5).
- [x] An older answer shape with neither new field (DW5).
- [x] An unnamed node in the warning (DW2).
- [ ] Concept Graph API unavailable / handle not found: not applicable. The import reads no concept by handle and no concept definition changes.

## Edits to existing tests

1. `test/operations/import/file-round-trip.test.js`:
   - **FR13**: the header and the assertion message now give `cacheOutOfDate` ADR 0003's meaning ("the nodes whose stored JSON wasn't rebuilt, kept or failed") instead of "the value-store copies not derived". The assertion itself is unchanged.
   - **FR16**: the dry-run check now also requires no `cacheRebuilt` and no `cacheNotRebuilt`. This strengthens it and passes today.
2. `test/helpers/exportFixtures.js`: `runExport` takes an optional `harness` object (see Test infrastructure). It is backward compatible, and the existing suites pass unchanged.
3. `test/registry.js`: registers `tapestry-import-file-dialog.test.js`.

No assertion was weakened or removed. No existing test asserted the old dialog sentence. The Playwright spec `tests/brainstorm/tapestry-import-file.spec.js` keeps `cacheOutOfDate: 0` in its mocked answer, which ADR 0003 says stays valid. It is not edited: the dialog's new behaviour is pinned stack-free by DW1–DW5, and that spec only runs with `BRAINSTORM_SERVER_ACCESSIBLE=true`.

## How to run

One suite at a time (each is a fresh process; the gate runs them in parallel):

```
node test/operations/import/file-rebuild-list.test.js
node test/operations/import/file-rebuild-answer.test.js
node test/operations/import/file-rebuild-fresh.test.js
node test/operations/import/file-rebuild-links.test.js
node test/operations/import/file-rebuild-kept.test.js
node test/operations/import/file-rebuild-set-deriver.test.js
node test/tapestry-import-file-dialog.test.js
```

Or the whole gate: `npm test`, with the result read per engineering-team/README.md, "Running and reading the test gate". Each harness suite takes about 45–60 s on this machine, most of it building world A and the five versions.

## Verification

### The new tests fail with the current code

Run on 2026-12-16 on branch `firmware-from-file-reimport-stale-cache` at commit `3c588e174` (the ADR's), one suite at a time:

| Suite | Passed | Failed | What fails, and why |
|---|---|---|---|
| file-rebuild-list | 1 | 10 | RL1–RL9: `_file.js exports no rebuildList`. AO1: `cacheRebuilt as given; got undefined`. AO2 is a guard that passes today |
| file-rebuild-answer | 0 | 14 | No refresh is ever asked for (`got []`), or `cacheRebuilt` is missing, or the declaration's schema lacks it |
| file-rebuild-fresh | 1 | 6 | RF1: **the bug itself**. RF2: the set keeps its stale section. RF4–RF6: the answer field is missing. RF7: the restored far ends are never derived. RF3 is a guard that passes today |
| file-rebuild-links | 0 | 4 | The link-only ends are never rebuilt |
| file-rebuild-kept | 0 | 5 | KP1–KP3: the import re-stamps the hand-written entry `derive:ListItem` (the launder). KP4–KP5: `cacheNotRebuilt` is missing |
| file-rebuild-set-deriver | 1 | 2 | SD2–SD3: `set.js` ignores `fromGraph`. SD1 is a guard that passes today |
| tapestry-import-file-dialog | 2 | 3 | DW1, DW2: no node is named. DW4: the old sentence shows. DW3 and DW5 are guards that pass today |

The heart of it, RF1, fails on exactly the 2026-12-15 symptom:

```
  FAIL  RF1 [AC1; the 2026-12-15 round trip]: after a newer import, the field read shows the file's values, with no edit or save
        the field read shows the file's description, "a toothed wheel, made bigger for version two"; got "a toothed wheel" (the stored copy kept v1's values: the bug of 2026-12-15)
```

Each suite's output, every failing case with its first message line (long lines cut at 220 characters):

```
=== operations: import file — the nodes whose stored JSON it rebuilds (the rebuild list) ===
  FAIL  RL1 [Decision 1]: rebuildList is exported and answers one { key, name } per node
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL2 [Decision 1]: made first in the order the writes returned them, then changed, then the ends of relationships added, removed and restored
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL3 [Decision 1]: each key once, at its first place
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL4 [Decision 1]: an end with no key here is skipped
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL5 [Decision 1]: the ends of a relationship whose properties alone change, and an unchanged node nothing reaches, are left out
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL6 [AC3]: the same file twice gives an empty list
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL7 [Decision 1]: the names come from the plan
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL8 [Decision 1]: a restored link lists the file's node and the node outside the file, in either direction
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  RL9 [Decision 1]: another author's node already here, at the end of a new relationship, is listed
        src/operations/catalog/import/_file.js exports no rebuildList(p, keyOf, { made, changed }) (ADR firmware-from-file/0003 Decision 1)
  FAIL  AO1 [Decision 4]: a real import's answer carries cacheRebuilt, cacheNotRebuilt and cacheOutOfDate
        cacheRebuilt as given; got undefined
  PASS  AO2 [Decision 4]: a dry run's answer carries none of cacheRebuilt, cacheNotRebuilt and cacheOutOfDate
operations: import file — the nodes whose stored JSON it rebuilds (the rebuild list): 1 passed, 10 failed, 0 skipped

=== operations: import file — what it asks to rebuild after the commit, and what its answer says ===
  FAIL  RA1 [AC1, AC2]: a changed element is rebuilt after the commit, alone, and listed in cacheRebuilt
        one refresh, for Sprocket, and none for a node the file leaves as it is; got []
  FAIL  RA2 [AC1]: a changed set is rebuilt after the commit and listed in cacheRebuilt
        one refresh, for Blue Widgets; got []
  FAIL  RA3 [AC3]: the same file twice asks for no rebuild, and the answer says none was
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RA4 [owner decision 1]: an unchanged element put into an existing set: both rebuilt, neither "to change"
        refreshes for Sprocket and Shelf, once each, and no other; got []
  FAIL  RA5 [owner decision 1]: taken out of the set again: both rebuilt, no other
        refreshes for Sprocket and Shelf, once each, and no other; got []
  FAIL  RA6 [owner decision 1]: a new element made in an existing, unchanged set: the new element, then the set, rebuilt
        refreshes for Gear (made), then Blue Widgets (its new element), and no other; got [] (Gear f2285e0a-e45f-4ee1-b0a7-5893a7c8096c, Blue Widgets 14f4370f-1a6a-4268-a6ec-e6af11fd51b5)
  FAIL  RA7 [Decision 1]: a relationship whose properties alone change asks for no rebuild
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RA8 [AC5]: a refresh that fails: the import still succeeds and is committed, and the answer names the node as failed
        the import asked refreshFromGraph to rebuild Sprocket, after the commit (ADR 0003 Decision 2); got []
  FAIL  RA9 [AC4, AC5]: a refresh that keeps the stored entry: the answer names the node as kept
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RA10 [Decision 2]: a node no deriver takes (outcome none) is in neither list
        the import asked refreshFromGraph to rebuild Sprocket, after the commit (ADR 0003 Decision 2); got []
  FAIL  RA11 [Decision 4]: a dry run asks for no rebuild and answers none of the cache fields
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RA12 [regression: a first import]: every node made is rebuilt once, and so is each restored link's far end; the made first
        the made node aece7490-7f73-4969-9a60-1918d0f40ce7 is refreshed; got []
  FAIL  RA14 [Decision 2]: the derive step cannot be loaded: the import still succeeds, and every listed node is reported failed
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RA13 [Decision 4]: the declaration and the file format's doc name cacheRebuilt and cacheNotRebuilt
        the result schema has cacheRebuilt, a list; got undefined
operations: import file — what it asks to rebuild after the commit, and what its answer says: 0 passed, 14 failed, 0 skipped

=== operations: import file — a newer import shows the file's values (the real derive step) ===
  FAIL  RF1 [AC1; the 2026-12-15 round trip]: after a newer import, the field read shows the file's values, with no edit or save
        the field read shows the file's description, "a toothed wheel, made bigger for version two"; got "a toothed wheel" (the stored copy kept v1's values: the bug of 2026-12-15)
  FAIL  RF2 [AC1; Decision 3]: a changed set's stored JSON holds the file's description, built by the set's deriver from the graph
        Blue Widgets' stored set section holds the file's description, "widgets painted blue, described in version two"; got {"slug":"blue-widgets","name":"Blue Widgets","title":"Blue Widgets"}
  PASS  RF3 [AC2]: a newer import leaves every unchanged node's stored entry exactly as it was, and writes the store for the changed node alone
  FAIL  RF4 [AC3]: the same file twice writes nothing to the store, and the answer lists nothing rebuilt
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RF5 [Decision 1]: a relationship whose properties alone change writes neither end's stored entry
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RF6 [regression: a first import]: every node made gets an entry the derive step stamped, and the answer lists each
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  RF7 [ADR Consequences: a first import]: each of B's nodes at the far end of a restored link gets an entry that names the imported node
        the far end superset for the concept of concept headers has an entry stamped by the derive step; got undefined
operations: import file — a newer import shows the file's values (the real derive step): 1 passed, 6 failed, 0 skipped

=== operations: import file — a membership change rebuilds both ends' stored JSON (the real derive step) ===
  FAIL  LK1 [owner decision 1]: an unchanged element put into an existing set: both stored entries show the new link
        Sprocket's stored entry names Shelf among the sets it is an element of; got ["6d3b601c-204d-4e10-af18-c1da243dee56"]
  FAIL  LK2 [owner decision 1; AC2]: the store is written for the two ends alone; every other entry is as it was
        store writes for Sprocket and Shelf, and no other key; got []
  FAIL  LK3 [owner decision 1]: taken out of the set again: neither stored entry names the other
        the import that takes Sprocket out writes the store for Sprocket and Shelf, and no other key; got []
  FAIL  LK4 [owner decision 1; ADR Consequences]: a new element made in an existing, unchanged set: the set's stored entry lists it
        Blue Widgets' stored entry names Gear among its elements; got ["c6d118c9-e15c-4c4a-bc6f-5507e449df3b"] (Gear 6eab380a-feaa-4087-89b2-21af5c9bd9a2)
operations: import file — a membership change rebuilds both ends' stored JSON (the real derive step): 0 passed, 4 failed, 0 skipped

=== operations: import file — what the store alone holds is kept and reported; a failed rebuild is reported (the real derive step) ===
  FAIL  KP1 [AC4]: an entry written by hand, unstamped, is kept exactly as it was, and the answer names it as kept
        no store write for Sprocket; got [{"key":"e925574a-1d76-40b1-934b-9668cdf0e405","rebuiltFrom":"derive:ListItem","failed":false}]
  FAIL  KP2 [AC4; Decision 5]: an entry stamped by another writer keeps its stamp and content; the import never re-stamps it
        no store write for Sprocket; got [{"key":"e925574a-1d76-40b1-934b-9668cdf0e405","rebuiltFrom":"derive:ListItem","failed":false}]
  FAIL  KP3 [AC4; answer 3]: an lmdb: pointer meets the file's inline JSON: the graph takes the file's, and the offloaded entry is kept and reported
        no store write for Sprocket; got [{"key":"e925574a-1d76-40b1-934b-9668cdf0e405","rebuiltFrom":"derive:ListItem","failed":false}]
  FAIL  KP4 [AC5]: a store write that fails: the import succeeds and is committed, the old entry stays, and the answer names the node as failed
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
  FAIL  KP5 [AC5]: a read of the derive step that fails: the import succeeds and is committed, the old entry stays, and the answer names the node as failed
        the answer carries cacheRebuilt, a list (ADR 0003 Decision 4); got undefined
operations: import file — what the store alone holds is kept and reported; a failed rebuild is reported (the real derive step): 0 passed, 5 failed, 0 skipped

=== operations: the set's deriver builds from the graph with fromGraph (a newer import's sets) ===
  PASS  SD1 [Decision 3]: without fromGraph the set's deriver still builds on the stored entry
  FAIL  SD2 [Decision 3]: deriveNode(set, { fromGraph: true }) builds from the json tag
        the set section's description is the json tag's, "widgets painted blue, as the graph now holds them"; got {"slug":"blue-widgets","name":"Blue Widgets","title":"Blue Widgets","description":"the stale description, 
  FAIL  SD3 [Decision 3]: refreshFromGraph on a set rebuilds it from the graph
        its set section is the json tag's; got {"slug":"blue-widgets","name":"Blue Widgets","title":"Blue Widgets","description":"the stale description, from the entry built before"}
operations: the set's deriver builds from the graph with fromGraph (a newer import's sets): 1 passed, 2 failed, 0 skipped

=== firmware-from-file #4: the Import from file dialog warns about stored copies not rebuilt ===
  FAIL  DW1 [AC5; AC4]: the result names each node not rebuilt, failed ones with how to repair them, kept ones apart
        the result names Flywheel Unrebuilt; got Import from fileImport from file×Imported Workshop, key 00000000-0000-4000-8000-000000000001: 0 nodes and 0 relationships landed. The cache of 2 nodes could not be rebuilt
  FAIL  DW2 [AC5]: a node with no name is named by its key
        the result names the unnamed node by its key, 00000000-0000-4000-8000-000000000013; got Import from fileImport from file×Imported Workshop, key 00000000-0000-4000-8000-000000000001: 0 nodes and 0 relationships la
  PASS  DW3 [AC5]: every node rebuilt: no warning, and the rebuilt nodes are not listed
  FAIL  DW4 [Decision 4]: the sentence naming a "cache rebuild" command is gone
        the dialog names no "cache rebuild" command, which doesn't exist; got Import from fileImport from file×Imported Workshop, key 00000000-0000-4000-8000-000000000001: 0 nodes and 0 relationships landed. The cache of
  PASS  DW5 [Decision 4]: an answer with no cacheRebuilt or cacheNotRebuilt shows the result with no warning
firmware-from-file #4: the Import from file dialog warns about stored copies not rebuilt: 2 passed, 3 failed, 0 skipped
```

### The tests are right: a scratch reference implementation passes them all

To check that the tests fail for the right reasons, and not because they ask for something the ADR doesn't say, ADR 0003 was implemented as a throwaway reference. It went into a copy of the tree in the session scratchpad, never into this worktree's `src/`. The reference is about 40 lines: `rebuildList` and the answer fields in `_file.js`; `refreshCopies` in `file.js`; the two-line `fromGraph` change in `set.js`; a warning block in `ImportFromFile.jsx`; and one docs line. The copy was deleted afterwards. The script that applied it was `/tmp/claude-1000/s/600391402919/scratchpad/reimport-proto/apply-ref.js`; it is scratch and may be cleared, and it is not a design for the Implementer. Against it:

- **The new suites:** all pass. That is file-rebuild-list 11/11, file-rebuild-answer 14/14, file-rebuild-fresh 7/7, file-rebuild-links 4/4, file-rebuild-kept 5/5, file-rebuild-set-deriver 3/3 and tapestry-import-file-dialog 5/5.
- **The existing suites:** file-round-trip 16/16 and file-update 12/12 pass with the reference, so ADR 0003 breaks none of stories 2 and 3's tests. So does ADR 0020's refresh-from-graph 10/10.
- **Against today's code:** file.test 13/13, file-overlap 9/9, file-round-trip 16/16 and file-update 12/12 still pass after the fixture change. `stack-free-npm-test` G5 (every suite registered) passes.

## Ambiguities in the ADR, and how the tests read them

1. **Order inside one relationship.** Decision 1 orders the groups (made, changed, then the ends of `p.rels`, `p.relsRemoved` and `p.restores`). It doesn't say whether a relationship's `from` end comes before its `to` end. RL2 pins the group order only, so either reading of the inner order passes.
2. **Group order among link-touched ends.** "For each relationship in p.rels, p.relsRemoved and p.restores" is read as those three in that order. RL2 asserts it. If the Implementer reads it otherwise, RL2 is the one test to revisit.
3. **What if `refreshFromGraph` throws?** Decision 2 relies on "it never throws". No test makes it throw, because the behaviour is unspecified. If it ever did throw, after the commit, the import would answer an error for a write that landed. A `try` around each call in `refreshCopies` (counting it as `failed`) would close that, but the ADR doesn't ask for one. This is flagged for the Implementer and Reviewer, not tested.
4. **"Grouped by outcome" in the dialog.** The tests pin only that a failed node and a kept node never share their block's text, and that each block carries its advice (save once in the Explorer; kept). Headings and sentences are left to the Implementer, as Decision 4 says.
5. **"No warning" is checked by absence of warning words.** DW3 and DW5 assert that the result view holds none of: stored copy, stored JSON, cache, rebuil, "may show/differ", "save it". A wording that warns without any of these would slip through. A result view that uses "cache" for something else would fail falsely. The words come from the ADR's own phrasing.
6. **Names for changed nodes.** Decision 1 says `nameOf(node)`. The plan's changed item carries `nameOf(n) || held.name`. RL7 uses a changed node that has a name in the file, so the fallback isn't pinned either way.
7. **Untestable as written: the ledger and OPEN.md notes** (Decision 5, Consequences). These are prose edits for the Reviewer. Only the format doc and the declaration are checked (RA13).
