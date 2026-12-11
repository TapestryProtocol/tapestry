# Test Plan: Story 2 — Import a tapestry file

**Story:** `engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md`
**ADR:** `engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md`, and ADR 0001 Amendment 2 (`dParent` in the export)
**Date:** 2026-12-09

## The worlds

All tests use generic made-up data, never the real firmware (story, Background). Every key comes from the fixtures' `KEYS`, or is made in the test from a label. No instance's assistant pubkey appears anywhere.

**World A, the exporter.** This is story 1's dummy tapestry, "Widgets and Gadgets" (`test/helpers/fileExportFixtures.js`), with three more nodes added through the real graph operations. Those nodes exercise derived d-tags that the plain dummy lacks:

| Added | What it exercises |
|---|---|
| `dimensions`, a property under widget's primary property | a second property tree under one concept |
| `depth`, a property under `dimensions` | a derived d-tag whose parent is itself derived, so its new address depends on the parent's new address (Decision 4) |
| `Shelf`, a set made under firmware's `tapestry-superset` and then linked under `widget-superset` | a derived d-tag whose parent is outside the file (Decision 4: B computes it over B's own `tapestry-superset`) |

A's export of this extended dummy holds 32 nodes. `exported()` asserts that count, so the fixture can't drift without notice.

**World B, the importer.** World B has firmware installed under a different assistant key, `KEYS_B = keyFrom('instance-b-assistant')`, and nothing of A's. `worldB({ withCat: true })` also gives B alice's cat concept, so FO5 can test reusing another author's node.

**The oracle never reads `dParent`.** The tests work out where each node must land on B on their own:
- `parentsOf(doc)` finds each hashed d-tag's parent by hashing A's real addresses.
- `hereOf(doc, pk)` recurses through derived parents. A parent outside the file is only re-keyed.
- `addressMap` and `rewrite` replace whole addresses only.

A scratch simulation of a correct import confirmed that the oracle, the FR14 comparison, and the counts of restored and not-restored links (34 and 9) agree with each other (see Verification).

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| ADR 0001 Am. 2 | FC16: every node whose d-tag ends in a hash names its parent's neutral address in `dParent` (Sprocket, Cog, Blue Widgets, size, partner, and all 11). Headers, the concept graph, the tapestry and the cat header have no `dParent`. None names the assistant | `test/operations/export/file-contents.test.js` | integration |
| ADR 0001 Am. 2 | FC17: `depth` names `dimensions`, which is itself derived. Shelf names `39999:{{ASSISTANT_PUBKEY}}:tapestry-superset`, which isn't in the file | same | integration |
| AC1, AC2, D1 | FI1: the declaration has kind write, access `owner-and-admins`, uses `run` (not `apply`), takes a file body of `application/octet-stream` up to 64 MiB, and has one optional `dryRun` input. It declares the refusals bad-file, unknown-version and bad-record (400), too-big (413), and no-assistant-key and already-here (409). MAX_NODES is 5000. It is listed as POST `/api/tapestry/import/file` and appears in `/docs` | `test/operations/import/file.test.js` | integration |
| AC2 | FI2: a visitor gets 401 and a stranger 403, and neither imports anything. A direct-local caller's dry run and an admin's import are both answered, and the change entry is the admin's | same | integration |
| AC1, D1 | FI3: `tapestry import file --dryRun < file` previews and `tapestry import file < file` imports, both as local, and stdout is the JSON answer. Run from a terminal with no stdin, it is refused with usage | same | integration |
| AC6, D1 | FI4: bad-file for not JSON, not UTF-8, an empty body, a JSON list, and another `format` | same | integration |
| AC6, D1 | FI5: unknown-version for `formatVersion` 2, and for `"1"` as text | same | integration |
| AC6, D3 | FI6: bad-record for 18 ways a file contradicts itself or the format, each naming the node or relationship at fault | same | integration |
| D3 | FI7: with twelve bad nodes, at most ten problems are named | same | integration |
| D1 | FI8: with MAX_NODES shrunk to 5, the import is refused 413 too-big, saying the limit. A body declared past 64 MiB is refused 413 before it is read | same | integration |
| AC3, D1 | FI9: no-assistant-key (409) when the instance has no key to put in the placeholder's place | same | integration |
| D1 | FI10: `application/json` and `text/plain` bodies get the built-in 415 | same | integration |
| AC6, AC10 | FI11: every refusal is JSON in words and ends "Nothing was imported." Nothing changed, was signed or was sent. A dry run in the same run was answered, proving the code under test ran | same | integration |
| D11 | FI12: `docs/TAPESTRY_GRAPH_FILE.md` documents `dParent` and has a "Reading a file" section naming already-here, already-here-reused, link-restored and link-not-restored. BIBLE lists the route, and the catalog's Import group names it | same | docs check |
| AC1, AC2, D10 | FI13: the Tapestries list page (or a component of its folder that it imports) says "Import from file", and a file of `ui/src/pages/tapestries/` calls the route | same | source check |
| AC3, D6 | FR1: each of the file's nodes is in B once, at its address on B, with its labels plus TapestryNode, its kind, and its properties under B's key. It has no letter (`id`), a tapestryKey of its own, and `created_at` set to the time of the import | `test/operations/import/file-round-trip.test.js` | integration |
| AC3, D6 | FR2: each node's tags are the file's, under B's key, addresses and keys (the d tag aside, see FR6). Each tag node is keyed, with the uuid the import gives a tag (as `_eventless.tagRows` computes it) | same | integration |
| AC3, D6 | FR3: each relationship is in B once, between the two nodes on B, with its properties, and there are no others among the imported nodes | same | integration |
| AC3 | FR4: A's key appears nowhere in B's graph, and B's key stands where A's stood | same | integration |
| AC3, D4 | FR5: each derived node is at the address B computes: Sprocket and Cog as `childDTag` (and so `firmwareElements`) finds them, depth over dimensions' new address, and Shelf over B's own `tapestry-superset`. That covers all 14 derived nodes | same | integration |
| AC3 (D5 silent) | FR6: each imported node's `d` tag equals the d of its address on B. **For the Architect, item 1** | same | integration |
| AC3, D6 | FR7: Cog CITES Sprocket's weight is stored as an integer, both with plain rows and with `driver.integers`. No `{high, low}` object reaches the answer | same | integration |
| AC4, D2 | FR8: every in-file link names B's copy by its new key, and no `{{…}}` remains. The links to Rex and to the ghost key stay as they were and are reported again | same | integration |
| AC7 | FR9: alice's cat header arrives as it was in the file, with her key, and the import reports it as other-author | same | integration |
| AC9, D7 | FR10: each left-out link whose other end B holds is restored once, in its direction, and reported link-restored. The rest are reported link-not-restored. `counts.linksRestored` matches | same | integration |
| AC10 | FR11: no node B held before has changed. The only new relationships at an old node are the restored links | same | integration |
| AC10, D9 | FR12: nothing is signed or sent. There is exactly one change entry, with operation `import file`, made by the owner, naming nodes-added, relationships-added and links-restored, and no nodes-reused | same | integration |
| AC8, D8 | FR13: the answer names the root on B (address, key, name), counts what the file held, reports `landed` as read back, and gives `cacheOutOfDate` | same | integration |
| AC8 | FR14: B's export of the imported tapestry is A's file, apart from `exportedAt`, the recomputed addresses, the d tags, and the links B restored | same | integration |
| AC8 | FR15: the imported concept headers are among those the Concepts page's header query finds | same | integration (engine) |
| AC1, D8 | FR16: a dry run answers the same plan the import then carries out, and changes nothing | same | integration |
| AC5, D5 | FO1: importing the same file a second time is refused 409 already-here, naming all 31 own nodes it overlaps, each with its key and name. Nothing changes, and a dry run of it is refused too | `test/operations/import/file-overlap.test.js` | integration |
| AC5 | FO2: the file imported back into A is refused already-here, and A is unchanged | same | integration |
| AC5 | FO3: one own eventless node at a file address refuses the file, and only that node is named | same | integration |
| AC5, D5 | FO4: a bare placeholder node (no letter) at a file address counts as already here | same | integration |
| AC5, AC7, D5 | FO5: another author's node already on B (alice's cat) is reused, not doubled, and reported already-here-reused. The file's relationship and link to it reach the existing node | same | integration |
| D6 | FO6: a number not named in `integers` is written as the driver sends it, not as an integer. A tag's value3 and value4 are written | same | integration |
| D2 step 8 | FO7: an own node committed by another transaction just as the import takes the concept lock is caught inside the transaction, and nothing of the import remains | same | integration |
| AC6, D2 step 8 | FO8: a failure at the change-entry write, after nodes and relationships were written, rolls back everything | same | integration |
| AC6, D2 step 8 | FO9: a failure partway through, at one tag's write, rolls back everything | same | integration |
| AC1, AC2, D10 | IM1, IM2: the owner and an admin who isn't the owner see "Import from file". IM3, IM4: a guest and a signed-out visitor see no Import control | `tests/brainstorm/tapestry-import-file.spec.js` | browser (mocked) |
| AC1 | IM5: picking a file sends its exact bytes, as `application/octet-stream`, to `?dryRun=true`. A dialog shows counts by label and by type, and the reports, with links that won't connect first, plus Import and Cancel. Nothing is imported yet | same | browser (mocked) |
| AC1, AC8 | IM6: Import sends the same bytes without `dryRun`, then shows what landed, the root's name and key, and a link to the Concepts page | same | browser (mocked) |
| AC1 | IM7: Cancel closes the dialog and sends no second request | same | browser (mocked) |
| AC5, AC6 | IM8: a refusal shows its message, and there is no Import button | same | browser (mocked) |
| D11 | DS14, EN29, MF15, LM23 re-aimed: the catalog's "At a glance" now counts 68 operations | `test/operations/graph/{declare-shared,enumerate,mark-field,list-misfits}.test.js` | docs check |

## Edge cases

- [x] An empty body, a body that isn't UTF-8, a JSON list (FI4).
- [x] A version written as text, `"1"` (FI5).
- [x] More than ten problems in one file (FI7).
- [x] A body declared past `maxBytes`, refused before it is read (FI8).
- [x] A placeholder node counts as already here (FO4).
- [x] Another transaction lands a node at a file address mid-import (FO7).
- [x] A failure late in the write (FO8) and partway through (FO9).
- [x] A derived parent that is itself derived, and one outside the file (FR5, FC17).
- [x] The real driver's integer shapes (FR7).
- [ ] A left-out link whose other end is given as a key rather than an address. The dummy has none (see "For the Architect", item 9).
- [ ] Concurrent imports of the same file. Only the "meanwhile" race (FO7) is covered.

## Choices made where the ADR is silent

1. **`landed` has the shape `{ nodes, relationships, nodesByLabel, relationshipsByType }`**, matching the file's `counts`. FR13 asserts that `landed` holds at least the file's relationships by type. It doesn't pin whether restored links are counted.
2. **A dry run that overlaps is refused 409**, the same as the real import (FO1), reading Decision 2 step 7 as applying before the dry-run branch.
3. **FI8 accepts `too-large` or `too-big`** as the code for a body past `maxBytes` (see "For the Architect", item 3).
4. **`created_at` is the import time in whole seconds**, checked within the run's time window. `kind` and `created_at` may be stored as floats, following the precedent of `makeNode`. FR1 compares them by value.
5. **The probe of FI11 (a dry run in the same run was answered)** is what keeps the refusal checks from passing against an operation that answers nothing.

## For the Architect

1. **The `d` tag (FR6 depends on this).** Decision 5 rewrites only whole addresses. A node's `d` tag holds a bare d-tag (`['d','sprocket-cab13851']`), not an address. So under the ADR as written, an imported Sprocket at `…:sprocket-<B's hash>` keeps A's hash in its `d` tag, and a letter later built from its tags would land at a different address. FR6 pins the `d` tag to the new address's d. If you rule that it stays as it was, FR6 is deleted and FR14's d-tag mapping goes with it.
2. **Two operations called `import file`.** The catalog's §5 already has a planned `file` row ("Record a file (markdown, PDF, image, …) as a node", `docs/GRAPH_OPERATIONS_CATALOG.md:174`), counted in "Import (4)" and in the 67. Decision 11 adds a row and raises the count to 68. That gives two rows named `file` in one group, and one route. I re-aimed the four pins to 68 as Decision 11 says, but either the planned row needs renaming or the count shouldn't move.
3. **too-big vs too-large.** Decision 1's table says `too-big` (413) is "built in past maxBytes". The built-in code is `too-large` (`src/operations/declaration.js`). An operation can't redeclare `too-large`, and declaring `too-big` doesn't change what the built-in returns. FI8 accepts either. Please pick one.
4. **Does `landed` count restored links?** Not pinned (choice 1).
5. **Is an overlapping dry run refused?** I assumed yes (choice 2).
6. **What does `counts.nodes` mean when a node is reused?** Not pinned (FO5 checks only the report and the reuse).
7. **Should `kind` and `created_at` be integers?** Not pinned (choice 4).
8. **Is a reused node also reported other-author?** Not asserted.
9. **A left-out link whose other end is a key.** Not exercised, because the dummy has none.

## Test infrastructure

- **Framework.** Node's built-in runner, through the operations harness (child processes, `test/helpers/operationsHarness`), and Playwright for the page.
- **Fakes.** cypherGraphFake and the Cypher engine stand in for Neo4j, and relayFake stands in for strfry. Nothing touches a live stack.
  - `failures.failWrite` drives FO8 and FO9.
  - `failures.meanwhile` drives FO7.
  - `driver.integers` drives FR7.
- **No firmware-install precondition.** The fixtures lay firmware down in the fake graph themselves.
- **Fixtures added or changed:**
  - **`test/helpers/fileImportFixtures.js` (new).** It builds worlds A and B, the extended dummy, A's export, request builders, the address oracle, and graph readers.
  - **`test/helpers/relayFake.js`.** It gains an `IMPORT_FILE_MAX_NODES` seam that sets `import/file.js`'s `MAX_NODES` inside the child (FI8), and throws "does not exist yet" while the operation is missing.
  - **`test/helpers/fileExportFixtures.js`.** `dParent` is added to the optional node-record keys, so FC7 keeps passing once the export gains it.
- **The environment is left alone.** Keys are set only inside `run()` and restored in `finally`.
- **Playwright cannot use this machine's `:7778`.** That port answers with a strfry page, not this repo's stack.
  - `vite` dev mode also fails here. It can't import the shared CommonJS module `src/lib/appearance.js` as ESM (`does not provide an export named 'normalizeChoice'`), so the page is blank.
  - The spec was therefore run against a production build served by `vite preview`, with every route mocked (command below).

## How to run

```
node test/operations/import/file.test.js
node test/operations/import/file-round-trip.test.js
node test/operations/import/file-overlap.test.js
node test/operations/export/file-contents.test.js
for f in declare-shared enumerate mark-field list-misfits; do node test/operations/graph/$f.test.js; done
```

Don't treat a plain `npm test` as the verdict on this machine. A repo-root `.env` and a foreign service on `:7778` skew it.

For the browser spec, with no stack:
```
cd ui && npx vite build --outDir /tmp/tapestry-ui-dist && npx vite preview --port 5199 --strictPort --outDir /tmp/tapestry-ui-dist &
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:5199 npx playwright test tests/brainstorm/tapestry-import-file.spec.js --project=chromium
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-09 at commit `d5da165b3`, with no `src/operations/catalog/import/file.js`:

```
=== operations: import file — its declaration, its callers, its refusals ===
  FAIL  FI1 … FI11   src/operations/catalog/import/file.js does not exist yet (ADR firmware-from-file/0002 Decision 1)
  FAIL  FI12         the format's description documents dParent (ADR 0001 Amendment 2)
  FAIL  FI13         a file under ui/src/pages/tapestries/ calls /api/tapestry/import/file; none of 15 does
operations: import file — its declaration, its callers, its refusals: 0 passed, 13 failed, 0 skipped

=== operations: import file — the round trip into another instance ===
  FAIL  FR1 … FR16   src/operations/catalog/import/file.js does not exist yet (ADR firmware-from-file/0002 Decision 1)
operations: import file — the round trip into another instance: 0 passed, 16 failed, 0 skipped

=== operations: import file — nothing already here, and all or nothing ===
  FAIL  FO1 … FO9    src/operations/catalog/import/file.js does not exist yet (ADR firmware-from-file/0002 Decision 1)
operations: import file — nothing already here, and all or nothing: 0 passed, 9 failed, 0 skipped

=== operations: export file — what the file holds, on the dummy tapestry ===
  FAIL  FC16 ... sprocket's record names its parent, 39998:{{ASSISTANT_PUBKEY}}:widget, in dParent; got undefined
  FAIL  FC17 ... depth names dimensions, itself derived, in dParent; got undefined
operations: export file — what the file holds, on the dummy tapestry: 15 passed, 2 failed, 0 skipped

  FAIL  DS14 ... "At a glance" counts 68 operations (Decision 10: 62 → 65; story dlist-watchlist #3: 66; story #57: 67; firmware-from-file #2: 68)
operations: graph declare-shared: 13 passed, 1 failed, 0 skipped
  FAIL  EN29 ... "At a glance" counts 68 operations
operations: graph enumerate: 30 passed, 1 failed, 0 skipped
  FAIL  MF15 ... the catalog's "At a glance" counts 68 operations
operations: graph mark-field: 16 passed, 1 failed, 0 skipped
  FAIL  LM23 ... "At a glance" counts 68 operations (… 67 until story firmware-from-file #2 added import file) and 11 graph reads …; got "At a glance (67 
operations: graph list-misfits: 24 passed, 1 failed, 0 skipped

operations: export file — its declaration, its callers, its refusals: 13 passed, 0 failed, 0 skipped   (unchanged by the fixture edit)
```

**The re-aimed pins pass once the catalog says 68.** With the heading temporarily changed to "At a glance (68 operations)" and then restored from git, all four suites passed: 14/14, 31/31, 17/17 and 25/25.

**A probe confirmed the assertions themselves fail.** A stub `import file` was placed temporarily and deleted before hand-off (`src/` is clean). It had a declaration matching Decision 1, and a `run` that drained the body and answered `{}`. Against it, 36 of 38 tests failed on content, for example:
- FI2 "the direct-local caller's dry run answers the plan; got {}";
- FI4 "bf-not-json is refused 400 bad-file; got 200";
- FR1 "the import made 32 nodes, one for each of the file's; got 0";
- FR5 "Sprocket is at 39999:<B>:sprocket-ab6aa739, childDTag(name, 39998:<B>:widget), where firmwareElements looks; got none there";
- FO1 "again is refused 409 already-here; got 200";
- FO7 "the lock was never taken";
- FO8 "the import fails, in words; got 200".

FI1 and FI10 passed against the stub. That is correct, since they pin only the declaration and the built-in 415. FR11 first crashed on a missing `counts`, and now asserts `counts.linksRestored` before using it.

**The oracle checks out.** A scratch script built B's graph from the file the way the ADR describes, then ran B's real export over it. Every node record, relationship, left-out link (34 to 34), unresolved-key link and other-author report matched FR14's mapped expectation. 9 left-out links stay not restored.

**The browser spec, against the built UI with mocked routes:**

```
  ✘  IM1: the owner sees "Import from file"                      — waiting for getByRole('button', { name: /import from file/i }): element(s) not found
  ✘  IM2: an admin who is not the owner sees "Import from file"  — element(s) not found
  ✓  IM3: a signed-in guest sees no Import control
  ✓  IM4: a signed-out visitor sees no Import control
  ✘  IM5 … IM8                                                   — page.waitForEvent: Timeout 30000ms exceeded while waiting for event "filechooser"
  6 failed
  2 passed (1.3m)
```

IM3 and IM4 are the negative guards and pass today by design. The page rendered under every mock: each test first waits for the "View Tapestries" heading. The owner's screenshot shows the OWNER badge and "+ Create New Tapestry", with no Import control.
