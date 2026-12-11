# Test Plan: Story 1 — Export a tapestry to a file

**Story:** `engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md`
**ADR:** `engineering-team/decisions/firmware-from-file/0001-export-a-tapestry-to-a-file.md`
**Date:** 2026-12-08

## The dummy tapestry

All tests use generic made-up data, never the real firmware (story, Background). `test/helpers/fileExportFixtures.js` builds it once per process, on top of export nostr's fake world (`test/helpers/exportFixtures.js`). That world already holds:
- firmware, as an install leaves it, which provides the Tapestry concept;
- pet, whose element Rex is something to link to from outside the tapestry;
- alice's cat, another author's concept;
- a "pets and dogs" tapestry whose dog concept holds a value stored outside the graph.

The dummy is **"Widgets and Gadgets"**, made with the **real graph operations** on the fake graph's Cypher engine:

| Part | What it exercises |
|---|---|
| Two concepts, widget and gadget, with all their core nodes | the scope (AC2) |
| The set Blue Widgets, holding the element Sprocket | the class thread (AC2) |
| The properties size (widget) and partner (gadget, its allowed values being widget's elements), each with name, slug and description | the property trees (AC2, Decision 2) |
| The element Cog, whose description links to Sprocket, to Rex (outside the tapestry) and to a key no node has, and whose partner field is `tapestry:<Sprocket>` | the links between nodes (AC7) |
| Cog CITES Sprocket, with weight 3 (an integer) | the integers (AC4) |
| Cog CITES Rex | the one outside link (AC2) |
| Sprocket's property `color`, which no list keeps | left-out properties (AC4) |
| A `graphContext` in Sprocket's JSON | dropped instance-local content (AC4) |
| The tapestry: a letter signed by the assistant, listing both headers and alice's cat header, importing both concept graphs, and linking to Sprocket in its description | the root (AC1–AC3), another author's node (AC4) |

Built on today's code: 29 nodes and 29 relationships in scope, in about 20 seconds.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | EF1: the declaration, a read for the owner and admins with a JSON file result, one required input `graph`, its seven refusals at their statuses, and MAX_NODES 5000. It is listed as GET `/api/tapestry/export/file`, with a `/docs` GET entry | `test/operations/export/file.test.js` | integration (stack-free) |
| AC1 | EF2: a visitor gets 401 and a stranger 403, with no file. The owner, an admin and a direct-local caller each get the file as an attachment, stating its format and version. The tapestry named by address gives the same file | same | integration |
| AC1 | EF3: `tapestry export file --graph <ref>` writes the route's document to stdout. With no `graph` it is refused and nothing is written | same | integration |
| AC1 | FC1: the document names `format`, `formatVersion` 1, `exportedAt`, both placeholders and the root. The file is named `tapestry-widgets-and-gadgets-<date>.json` | `test/operations/export/file-contents.test.js` | integration |
| AC1 | X1, X2: the owner and an admin who is not the owner see "Export to file". X3, X4: a guest and a signed-out visitor see no Export control. X7: "Save file" downloads the fetched document, byte for byte, under the server's file name, with no second fetch | `tests/brainstorm/tapestry-export-file.spec.js` | browser (mocked) |
| AC1 | EF13: a file under `ui/src/pages/tapestries/` calls the route, and TapestryDetail offers "Export to file" | `file.test.js` | source check |
| AC2 | FC2: exactly the 29 expected nodes, each once, and not Rex | `file-contents.test.js` | integration |
| AC2 | FC3: exactly the relationships among those nodes, with no HAS_TAG | same | integration |
| AC2 | FC4: Cog CITES Rex is reported `left-out-link` and not followed, and no left-out link joins two nodes of the file | same | integration |
| AC2 | FC5: the counts by label and by type tally the file's own nodes and relationships | same | integration |
| AC2 | X5: clicking asks for this tapestry's file, and a dialog shows counts and reports, with "Save file" and "Cancel", before anything downloads. X6: Cancel downloads nothing and closes the dialog | `tapestry-export-file.spec.js` | browser (mocked) |
| AC3 | FC6: the assistant key appears nowhere, and `{{ASSISTANT_PUBKEY}}` stands in the addresses, pubkey, aTag and z tag | `file-contents.test.js` | integration |
| AC3 | EF10: `no-assistant-key` (409), with no file | `file.test.js` | integration |
| AC4 | FC7: records carry only the ADR's fields, the seven kept labels and the six kept properties. Absent from the file: event fields, install records, keys, NostrEvent, TapestryNode, NostrUser, `lmdb:`, the letter's id and signature, and the owner's key | `file-contents.test.js` | integration |
| AC4 | FC8: Sprocket's `color` is left out and reported. Its JSON drops `graphContext` and keeps the rest | same | integration |
| AC4 | FC9: every `kind` is a whole number, and Cog CITES Sprocket carries `weight: 3` with `integers: ["weight"]` | same | integration |
| AC4 | FC10: alice's cat header is kept with her key and reported `other-author` | same | integration |
| AC4 | EF8: `offloaded-value` (409) on the pets-and-dogs tapestry names the node held outside the graph, for the owner and an admin, with no file. X8: the page shows a refusal's message and offers no Save file | `file.test.js`, `tapestry-export-file.spec.js` | integration, browser |
| AC5 | FC11: two exports in one run and a third in another run (by an admin) are identical apart from `exportedAt`. Nodes are in address order, relationships in (from, type, to) order | `file-contents.test.js` | integration |
| AC6 | FC12: after two exports the graph is unchanged, with nothing signed, nothing sent or connected, and no change entry | same | integration |
| AC6 | EF11: every refusal is a JSON message with no attachment, and writes, sends and signs nothing. The same run also produced a file, so the check isn't vacuous | `file.test.js` | integration |
| AC7 | FC13: no key of a node in the file, or of its tags, appears in it. Cog's markdown link, Cog's `partner` value (as a whole string) and the tapestry's own link all read `tapestry:{{KEY:<Sprocket's address>}}` | `file-contents.test.js` | integration |
| AC7 | FC14: the links to Rex and to the ghost key are each reported `unresolved-key-link`, naming Cog, and left as they were | same | integration |
| AC4 | FC15 (review round 1): with rows shaped as the real driver hands them over, where a whole number inside a map is the driver's Integer (`cypherGraphFake.js`'s `driver: { integers: true }`), Cog CITES Sprocket still carries weight 3, every kind is a number, no `{high, low}` object reaches the file, and the file equals the plain engine's apart from `exportedAt` | `file-contents.test.js` | integration |
| Decision 1 | EF4–EF7, EF9: `bad-ref`, `unknown-ref`, `ambiguous-ref`, `not-a-tapestry` and `too-big` (MAX_NODES shrunk to 5) | `file.test.js` | integration |
| Decision 9 | EF12: `docs/TAPESTRY_GRAPH_FILE.md` names the format, its version, both placeholders and `integers`, and BIBLE.md lists the route | same | doc check |

## Edge cases

- [x] **Empty or junk input:** a blank ref and a ref with a control character (EF4).
- [x] **Ref not found:** an unknown key and an unknown name (EF5).
- [x] **Ambiguous name:** EF6.
- [x] **A node that isn't a tapestry:** a saved graph and an element (EF7).
- [x] **Content held outside the graph:** EF8.
- [x] **Scope over the cap:** EF9.
- [x] **No assistant key:** EF10.
- [x] **A link to a node outside the file, and a link to a key no node has:** FC14.
- [x] **Another author's node in the tapestry:** FC10.
- [x] **The same tapestry named by address rather than key:** EF2.
- [x] **A refusal shown on the page:** X8.
- [ ] **Concurrent exports:** not tested. The export is read-only, so two at once can't interfere.
- [ ] **Concept Graph API unavailable:** not applicable. The operation reads Neo4j through the graph seam, as `export nostr` does.

## Choices the Tester made where the ADR is silent

- **Refusal statuses:**
  - `not-a-tapestry` 400, as `export nostr`'s `not-a-graph`;
  - `offloaded-value` 409;
  - `too-big` 413, as `download-backup`'s `too-large`;
  - `no-assistant-key` 409, as `export nostr`'s.

  `bad-ref`, `unknown-ref` and `ambiguous-ref` keep `resolve.js`'s 400, 404 and 409.
- **The cap is a seam:** `MAX_NODES` is a property of the declaration, read on each call, so a suite can shrink it. `test/helpers/relayFake.js`'s `installStrfry` gains one key, `FILE_MAX_NODES`, which sets it.
- **Order is plain JavaScript sort order** (by UTF-16 code units, not locale-aware), for both nodes and relationships.
- **The file's date** is the date of `exportedAt` (UTC).
- **Report fields are left open.** The suites read a report's code from `report` (or `code`), and match its nodes by searching the report's text for addresses and names. The browser spec's mocked reports carry guessed field names (`node`, `name`, `target`, `other`…). The Implementer aligns that mock with the real report shape; the assertion stays "the dialog shows each report's nodes".

## Test infrastructure

- **Framework:** Node's built-in runner through the gate (`npm test`). Both suites live under `test/operations/export/`, so the gate finds them on its own, with no registry line. Playwright runs the browser spec.
- **Fake graph:** stack-free. The graph is test/helpers' Cypher engine, run through the operations harness, with the fake relays, the fake strfry import and the signing spy.
- **Concept Graph API:** not used. There is no live suite; `export nostr`'s scratch-stack pattern is available if review wants one.
- **Firmware state:** the fake world's firmware stands in for `POST /api/firmware/install`.
- **Fixtures:** `test/helpers/fileExportFixtures.js` (new), on `test/helpers/exportFixtures.js`'s world.
- **For the Implementer:**
  - **`valueType` isn't supported** by the Cypher engine (`test/helpers/cypherEngine.js` has no `valueType` function). Decision 4's integer read needs it added to the engine, or an equivalent the engine can run. Stored integers are already told apart in the engine (`{$int}`).
  - **The browser spec needs this repo's stack** on `localhost:7778`. On this machine that port served an unrelated relay on 2026-12-08, so the spec could not run against the page. Run it at cycle-local, with `BRAINSTORM_SERVER_ACCESSIBLE=true`.

## How to run

```
node test/operations/export/file.test.js
node test/operations/export/file-contents.test.js
npm test
```

For the browser, with this branch's stack up:
```
npx playwright test tests/brainstorm/tapestry-export-file.spec.js
```

## Verification

The new tests fail on the current code. Confirmed on 2026-12-08 on `feat/firmware-from-file` at `fbea92ea6`, with the tests uncommitted:

```
=== operations: export file — its declaration, its callers, its refusals ===
  FAIL  EF1 … EF11   src/operations/catalog/export/file.js does not exist yet (ADR firmware-from-file/0001 Decision 1)
  FAIL  EF12         docs/TAPESTRY_GRAPH_FILE.md exists (ADR firmware-from-file/0001 Decision 9)
  FAIL  EF13         a file under ui/src/pages/tapestries/ calls /api/tapestry/export/file; none of 13 does
operations: export file — its declaration, its callers, its refusals: 0 passed, 13 failed, 0 skipped

=== operations: export file — what the file holds, on the dummy tapestry ===
  FAIL  FC1 … FC14   src/operations/catalog/export/file.js does not exist yet (ADR firmware-from-file/0001 Decision 1)
operations: export file — what the file holds, on the dummy tapestry: 0 passed, 14 failed, 0 skipped
```

**A probe confirmed the assertions themselves fail.** A stub `export file` was placed temporarily and deleted before commit. It answered every call with an empty file named `probe.json`. All 27 tests then failed on content, for example:
- "it declares bad-ref at 400; got []";
- "r-blank is refused 400 bad-ref; got 200";
- "the file holds exactly the 29 expected nodes; missing [...]";
- "Cog's description links [the sprocket](tapestry:{{KEY:39999:{{ASSISTANT_PUBKEY}}:sprocket-…}}); got []".

Three tests that the empty file first passed (EF3, FC7, FC11) now first require a real, non-empty file, so they can't pass vacuously.

**The browser spec has not been seen failing.** It is unverified until this branch's stack runs (see Test infrastructure). It is syntax-checked. X3 and X4 are negative guards, which pass today by design once the page renders.

## Round 2 (review round 1, 2026-12-08)

**Why.** The review found that integers from real Neo4j reach the file as the driver's Integer objects, `{"high":0,"low":3}`.
- The export reads each property as a small map inside a list, and `toJS` in `src/lib/neo4j-driver.js` converts a row's top-level integers and lists but returns maps as they are.
- The engine hands back plain numbers, so FC9 couldn't see it.

**What the Tester added:**
- **`driver: { integers: true }`** on the fake graph's state (`test/helpers/cypherGraphFake.js`). It is opt-in and off for every other suite. With it on, rows come back as the real driver's do once `toJS` has run:
  - a whole number that is a row's value, or an element of a list that is, is a plain number;
  - a whole number anywhere inside a map, including a node map, is `neo4j.int(n)`.
- **FC15**, which runs the dummy export with the switch on.

**FC15 fails on the round-1 code** (`51929fffc`), for the reason the review gave:

```
  FAIL  FC15 [AC4, Decision 4, review round 1]: with the real driver's integers, the file is the same: weight is 3, every kind a number, no {high, low} object
        no driver Integer ({high, low}) reaches the file; found "          \"high\": 0,"
operations: export file — what the file holds, on the dummy tapestry: 14 passed, 1 failed, 0 skipped
```

**EF10, the no-assistant-key test, now belongs to the Tester.** In round 1 the Implementer changed its run so the child process also gets `TA_PUBKEY: ''`. The Tester's original line faked away only the assistant's secret key. The fixtures still gave the child process the assistant's pubkey, and the export reads only that pubkey (ADR Decision 5), so the original line never made "no assistant key" true. The Reviewer confirmed it: run against the implementation, the original line answers 200 with a file. The Tester adopts the corrected line as its own: `assistantKeys: null, env: { TA_PUBKEY: '' }` (`test/operations/export/file.test.js:105–106`).
