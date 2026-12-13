# Test Plan: Story 4 — Advanced, "Neo4j properties"

**Story:** `engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.md` (Loom A11.17)
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0004-advanced-neo4j-properties.md`
**Date:** 2026-12-13

Every suite here is stack-free. No test reads a live graph or pins a figure from one. The check figures from the owner's instance appear only as fixture values (the key `0227ccfa-…`'s labels, 1795110103 and 1797101930 with their dates, the element ids `…:5174` and `…:24593`). The Review confirms them on david.tapestry.ninja.

## Coverage map

The story's seven criteria, in its order: AC1 the way in and the head, AC2 the tabs, AC3 the key, the address and the labels, AC4 "Author on record", AC5 "Tag nodes · {n}", AC6 the raw properties, AC7 every state and the copy buttons.

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | AP1: on a word, "Advanced" is the last link of the tab row. X128 at Tier 1 links to the same place. A press opens the node's own path with `from`, `advanced=properties` and `route` kept, and adds a history entry. The head shows the node page's own kind line, its name, X196 and "Back to {name}", which opens Overview with route and `from` kept. There is no switch, mark or tier line, and no check, Overview or Relationships read. The trail is unchanged (rule h). The browser's Back returns to Advanced | `test/tapestry-explorer-advanced.test.js` | UI (jsxRender) |
| AC1, AC2 | AP2: on a tag node, a person node, a placeholder and a node outside every concept, "Advanced" ends the tab row. A change entry's solo "Advanced" is a link outside any tab row. Each opens Advanced with its own kind line (K21, K23, K24, K27, K22), its worked-out name with X84 or its own name, X196 and "Back to {name}". There is no tab row and no "Stored JSON". The trail is unchanged | `test/tapestry-explorer-advanced.test.js` | UI |
| AC1 | AL2, AL3: `ADVANCED_TABS` and `advancedOf`. `pageOf` reads `advanced` and keeps kind, key, tab, from and route. `nodeAddressOf` still reads the node's own path as `open`, so the guard of ADR connections/0005 is untouched | `test/tapestry-explorer-advanced-lib.test.js` | unit |
| AC1 | AL4: `addressOf` writes `from`, then `advanced`, then `route`, always on the node's own path. Without `advanced` it writes what it writes today | `test/tapestry-explorer-advanced-lib.test.js` | unit |
| AC1 | Existing suites updated: WRP1 (the tab row's "Advanced" is the quiet link, `from` kept), NWP4 (the change entry's solo link), ONP4 (an outside node's link), and WF2, WF3 and WF7 to WF12 (X128 is a link to Advanced, through `x128Wrong`). RP1 already asserts a relationship's page has no "Advanced" and is unchanged | `test/tapestry-explorer-word-relationships.test.js`, `-non-word`, `-outside`, `-fields`, `-relationship` | UI |
| AC2 | AP3: a word's Advanced has a nav named L4 holding "Neo4j properties" (`aria-current="page"`, a link to its own address) and "Stored JSON" as plain text, no link and no button. `?advanced=stored` and `/relationships?advanced=properties` open "Neo4j properties" | `test/tapestry-explorer-advanced.test.js` | UI |
| AC3, AC7 | AP4: "tapestryKey" shows the key whole in mono with "Copy key". "Address of this node" shows `https://{host}/explorer/node/{key}` in mono with "Copy link", and X200. Each button copies its own text (the short address, not the address in view), reads X14 for two seconds (a parked 2,000 ms timer), and shows X15 beside the pressed button on a refusal or with no clipboard. "Labels" shows square tags in the stored order | `test/tapestry-explorer-advanced.test.js` | UI |
| AC3 | AL8: `shortAddress(origin, key)`, with or without a trailing slash on the origin | `test/tapestry-explorer-advanced-lib.test.js` | unit |
| AC4 | AP5: X201's four values follow the read's `author.as`. The key is cut to 8 characters in mono where one is recorded, and absent for "No author recorded". X202 stands under every value. A person node's key never shows as an author. A word's own page says nothing of its author (D36) | `test/tapestry-explorer-advanced.test.js` | UI |
| AC4 | AL5: `authorWords`, with all four values and null | `test/tapestry-explorer-advanced-lib.test.js` | unit |
| AC4 | DP5: on the server, the owner's key reads `owner`, the assistant's key in capitals reads `assistant`, any other key reads `another`, and an empty pubkey reads `none`. A person node, a tag node and a change entry read `none` with `pubkey: null`. Both keys come from the harness's configured instance (owner `aa…`, assistant `dd…`), not from fixed values | `test/operations/graph/describe-properties.test.js` | operation (cypher fake) |
| AC5 | AP6: "Tag nodes · 7" lists seven links in the read's order, worded by W7, each opening the tag node's page (no `advanced`). Values are drawn in mono: whole up to 80 characters, else 80 then "…". The json tag node draws none. The d tag link is named by L25 and the json tag link by its words. A node with no tag nodes has no row | `test/tapestry-explorer-advanced.test.js` | UI |
| AC5 | AL6: `tagEntry`: its words, the value as drawn (exactly 80 characters, over 80, json, none) and the L25 name. With no worked-out name it falls back to W7 with the owner's name or X84 | `test/tapestry-explorer-advanced-lib.test.js` | unit |
| AC5 | DP4: every tag node, ordered by type and then tapestryKey, each with its key, type, first 80 characters, whole length and worked-out name from this node's name. `null` preview and length for a tag with no value. Another node's tag is left out. `{ total: 0, items: [] }` when there are none. A whole long value never crosses the wire for its owner | `test/operations/graph/describe-properties.test.js` | operation |
| AC6 | AP7: one table with the headings X203. Each row has its name and value in mono, in the read's order. created_at and tapestryJsonUpdatedAt show the number with "19 Nov 2026, 17:41 UTC" and "12 Dec 2026, 18:58 UTC"; kind shows no date. The last row is "Neo4j id" (L23), with the element id whole and X204. A value over 300 characters shows its first 300, then "Show all" shows it whole and "Show less" cuts it again | `test/tapestry-explorer-advanced.test.js` | UI |
| AC6 | AL7, AL8: `valueText` (string, integer, float, boolean, list, null), `readableDate`, `timestampOf` (the name rule, seconds against milliseconds, a fraction, not a number) and `rawRows` (order kept, date, the 300 cut at 300 and 409,029 characters) | `test/tapestry-explorer-advanced-lib.test.js` | unit |
| AC6 | DP2, DP3, DP6: the five facts, labels as stored (unsorted), and every property `{ name, value, type }` sorted by name with its value whole and its Neo4j type (INTEGER, FLOAT, BOOLEAN, STRING, LIST). `neo4jId` is the element id. A tag node answers its own value whole (5,000 characters). A person node and a change entry are read like any node | `test/operations/graph/describe-properties.test.js` | operation |
| AC7 | AP8: "Reading this node…" while the head reads and while describe-properties reads. A 500 shows "The Explorer could not read this node." with "Try again", which reads again and shows the tab. A 404 from describe-properties shows the not-found card (X49). A 401 or 403 goes to the gate and shows nothing of the graph. A refused head read sends no describe-properties | `test/tapestry-explorer-advanced.test.js` | UI |
| AC7 | AP9: AdvancedPage.jsx and CopyText.jsx exist. CopyLink.jsx imports CopyText. explorer.css has no `.dark .explorer` selector, so Light and Dark come from the tokens | `test/tapestry-explorer-advanced.test.js` | static |
| AC7 | DP7: 404 `unknown-node`, 400 `invalid-input` for a bad key and `missing-input` for none (corrected at Implementation: the loader's code), 403 for a stranger, 200 for an admin. The graph's nodes and relationships are unchanged, and no write transaction opens (the fake's log) | `test/operations/graph/describe-properties.test.js` | operation |
| ADR 7, 9 | AL1: the words X196 to X204, L23 and L25 verbatim. AL9: the alias and the CommonJS include. DP1: the declaration's shape (`node` alone, no `pov`), the catalog's row with its counts agreeing with its rows (countedProblems), and SKILL.md. No count is stated (see Corrections at Implementation). The wiring suite's S2 and S4 gain `explorerAdvanced` and `/api/tapestry/graph/describe-properties` | `-advanced-lib`, `describe-properties`, `test/tapestry-explorer-wiring.test.js` | unit, static |

## Edge cases

- [x] A word with two concepts. Its page shows the switch and Advanced does not (AP1).
- [x] An address with `?advanced=stored`, a junk value, an empty value or a bare `advanced` (AL2, AP3).
- [x] `/relationships` with `advanced` (AL3, AP3).
- [x] A tag value of exactly 80 characters, and exactly 300 (AL6, AL8).
- [x] A tag with no value, and a json tag node (AL6, DP4, AP6).
- [x] An assistant key stored in capitals (DP5).
- [x] An empty pubkey (DP5).
- [x] A float timestamp, a milliseconds timestamp, a number whose name ends in "at" but not "_at" or "At" (`format`), and a string under a timestamp's name (AL7).
- [x] A node gone between the head read and describe-properties (AP8).
- [x] No clipboard, and a refused clipboard; X15 stands beside the pressed button only (AP4).
- [x] Another node's tag nodes are not listed (DP4).
- [ ] A temporal or spatial property answered as its string form (ADR Decision 2). The cypher fake stores only primitives and lists of them, as its header says, so no stack-free test can hold such a value. On the owner's instance no node holds one (Planning evidence). The Review checks the conversion in the code.
- [ ] Concept Graph API unavailable or concept handle not found: not applicable. The story touches no concept.

## Test infrastructure

- Test framework: Node's built-in runner through `test/registry.js`. The two new top-level suites are registered after `tapestry-explorer-outside`. The operation suite runs through the `operations.test.js` expansion. Read a run per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- **Never `npm test` on this Mac.** Its local tapestry container is the owner's agent-memory instance. Run each suite through the safe gate wrapper: curl and docker stubbed first on PATH, a dead-conf `BRAINSTORM_CONF_PATH`, every endpoint dead. The copy used here is `/private/tmp/claude-501/s/750963652811/scratchpad/safe-run.sh`, from the main checkout's `tmp/ste4/safe-run.sh`.
- Concept Graph API: not used. No live suite and no skipped suite.
- Firmware state: none. No concept changes.
- Fixtures:
  - the UI suite's fetch stand-in: list-validation-nodes, describe-non-word, describe-properties and the node page's other reads;
  - the operation suite's cypher-fake graph: a JSON Schema node with seven tag nodes and the other nodes DP5 and DP6 need;
  - the words file, read at run time;
  - the UI harness follows `test/tapestry-explorer-non-word.test.js`, with the recording clipboard and the parked two-second timer of `test/tapestry-explorer-trail.test.js`, and a `back()` on the stand-in router.
- The cypher fake was checked to run the Cypher the read will need: `labels(n)`, `[k IN keys(n) | [k, n[k], valueType(n[k])]]`, `elementId(n)`, `substring`, `size`, `toLower`, and a CASE on `valueType`.

## How to run

```
S=/private/tmp/claude-501/s/750963652811/scratchpad
$S/safe-run.sh "$PWD" test/tapestry-explorer-advanced-lib.test.js
$S/safe-run.sh "$PWD" test/tapestry-explorer-advanced.test.js
$S/safe-run.sh "$PWD" test/operations/graph/describe-properties.test.js
$S/safe-run.sh "$PWD" test/tapestry-explorer-fields.test.js     # and -non-word, -outside, -word-relationships, -wiring, -relationship
```

Before Review, run the scoped gate from the final diff through the same wrapper. It includes `operations/catalog-counts` and `help-matches-answers`, which an added operation can move.

## Verification

The new tests fail with the current code, each for the reason the plan names. Confirmed on 2026-12-13, on the branch `A11.17-advanced-neo4j-properties`, before the test commit (its parent is `ab7f1d029`):

```
tapestry-explorer-advanced-lib: 0 passed, 9 failed
  AL1 WORDS.X196 is undefined, ...      AL2 explorerAddress.js exports no ADVANCED_TABS, advancedOf
  AL3 pageOf gives no advanced          AL4 addressOf(... advanced) leaves advanced out
  AL5-AL8 src/lib/explorerAdvanced.js does not exist yet          AL9 no alias '@tapestry/explorerAdvanced'
operations: graph describe-properties: 0 passed, 7 failed
  DP1-DP7 src/operations/catalog/graph/describe-properties.js does not exist yet
tapestry-explorer-advanced: 0 passed, 9 failed
  AP1 "Advanced" (X126) is the last link of the tab row; got ["Overview","Relationships"]
  AP2 (name tag node of ...) "Advanced" is the last link of the tab row; got ["Overview","Relationships"]
  AP3 "Neo4j properties" is a link to its own address; got []
  AP4 "tapestryKey" shows the key whole, in mono; got null       AP5 the row reads "this instance's assistant"; got ""
  AP6 the row "Tag nodes · 7"           AP7 one table headed "Property" and "Value" (X203)
  AP8 while the head reads, "Reading this node…" (X85)          AP9 AdvancedPage.jsx does not exist yet
Updated suites, each failing only where this story changes what it pins:
  tapestry-explorer-fields: 8 passed, 8 failed (WF2, WF3, WF7-WF12: X128 is a link to Advanced; got null)
  tapestry-explorer-non-word: 9 passed, 1 failed (NWP4)       tapestry-explorer-outside: 7 passed, 1 failed (ONP4)
  tapestry-explorer-word-relationships: 9 passed, 1 failed (WRP1)
  tapestry-explorer-wiring: 9 passed, 2 failed (S2: no alias explorerAdvanced; S4: no Explorer file names describe-properties)
  tapestry-explorer-relationship: 11 passed, 0 failed (RP1 unchanged)
  stack-free-npm-test: G5 passes (both new suites registered)
```

AP1 and AP2 check their fixtures before their first failing assertion: the word's page shows a kind line, a trail and its switch, and each non-word page shows its kind line, trail and title. These checks pass on today's code.

## Corrections at Implementation

Four test expectations were wrong, and Implementation corrected them in the test files, each marked "corrected at Implementation". No criterion changed.

- **DP1:** it pinned "At a glance (97 operations)", "Graph reads (33)" and STACK.md's "70 operations are built: graph 52, … plans 89". `operations/catalog-counts` (CC4) forbids any test under test/ to state a count, and `countedProblems` already checks that "At a glance" agrees with the rows. The pins are gone. STACK.md's counts were also stale on staging: the loader registers 78 operations (graph 60) with this story, so STACK.md now reads "78 operations are built: graph 60, … plans 97", not the ADR's "70 … 52 … 89".
- **DP4:** a z tag's value (86 and 82 characters) is over 80, so its preview is its first 80, not the whole value.
- **DP7:** the operations loader refuses a missing required input as `missing-input` (400), not `invalid-input`. A malformed key is still `invalid-input`.
- **AP4:** the square-tag check matched any class containing `explorer-square-tag`, so it counted the shared wrapper `explorer-square-tags`, which NodesTable, WordConcepts and WordPartBlock use too. It now reads the class as a whole token, as `tapestry-explorer-word`'s `hasClass` does.
