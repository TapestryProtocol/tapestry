# Test Plan: Story 139 — both shapes of the primary property's link are read

**Story:** `engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0139-both-shapes-of-the-primary-propertys-link-are-read.md`
**Date:** 2026-12-30
**Approved** by the owner on 2026-12-30, with the change to HL5.

In short: the tests take one small graph, give it three times over the links of today's shape, of the new shape and of both at once, and ask the real code the same questions of each.

## Coverage map

- **BS**: `test/operations/graph/both-shapes-of-the-primary-property.test.js` (new). The real operations over the in-memory graph.
- **MV**: `test/operations/import/both-shapes-move-between-instances.test.js` (new). Export on one instance, import on another.
- **OP**: `test/both-shapes-on-the-older-pages.test.js` (new). The older routes, the Explorer's own code, a sweep of the source, and the documents.

| Criterion | Test | Level |
|---|---|---|
| AC1 | BS1: 136 reads answer the same in the new shape as in today's. BS3: `list-properties` gives `parents` and `primaryFor` as the graph has them. OP1: the older routes that read a concept | integration |
| AC1, AC2, AC3 | OP10: the sweep. No query pattern in `src` or `ui/src` names the relationship outside the one module, but for the writers listed in the test with a reason. OP11: that module requires nothing, so the UI can import it | static |
| AC2 | BS1 (the checks are among its reads), OP2 (the audit's five routes), OP3 (the hygiene check): nothing is reported because of the shape. BS10, and the second half of OP2: a real fault still is | integration |
| AC3 | OP7: a concept's picture draws the links the graph has. OP8: the property tree's picture. OP9: the relationship's sentence names the concept | unit |
| AC4 | BS4: a row of 18 writes does the same in each shape and keeps it. BS5: the same refusals. BS6: the property tree graph's JSON says the link the graph has. OP4, OP5: the older routes that write | integration |
| AC5 | BS7: delete leaves what it leaves today. BS13: also with the JSON Schema gone | integration |
| AC6 | BS8: a protected concept, refused to an admin. BS9: a firmware concept, while firmware safety is on | integration |
| AC7 | MV1 to MV4: a file and a letter hold the same nodes; the concept arrives whole, in the file's shape; a second import and a dropped property. MV5, MV6: which concept a node belongs to, and which tapestry holds it | integration |
| AC8 | BS2: the 136 reads with both links at once. "Both" is also one of the shapes in BS4 to BS9, BS11, MV5, MV6, OP1 to OP4, OP7 and OP8 | integration |
| AC9 | BS11: two JSON Schemas, one of no concept, and another concept's | integration |
| AC10 | BS12: `describe-concept` names the primary property that is cut off | integration |
| AC11 | BS14: `create-concept` and `promote-to-concept` make today's shape. For imports and firmware's install the existing suites hold it, and none of them changes | integration |
| AC12 | FV47, FV52, FV55 and FV61 in `test/operations/firmware-v2.test.js`, which exist and must stay as they are | integration |
| AC13 | OP12: BIBLE §6 and rule 11 of `docs/GRAPH_RULES.md` | static |

## Edge cases

- [x] A concept in the new shape whose JSON Schema was lost: `POST /api/normalize/skeleton` makes the JSON Schema again, but no second primary property, and names the one it found (OP6; ADR Decision 5).
- [x] The two older routes that rebuild a graph node's JSON say the link the graph has (OP5; ADR Decision 2).
- [x] A primary property that points at something other than a header or a JSON Schema is still a fault in the audit (OP2).

## Two things the owner should know

1. **`rules check` doesn't run `property-has-one-parent`.** That rule was retired from `rules check` and `rules repair` by story #106; only `lifecycle seed-firmware` still runs its code. So BS11 calls the rule's code directly, and AC9 is met in that sense. On an instance, `graph check-concept` is the check a person would run.
2. **BS8 found a gap the new shape would open.** With today's code, an admin can change a protected concept's primary property once it has the new shape. No instance has that shape yet. This story closes the gap.

## Existing tests this changes

One was known when the plan was written; the owner approved it on 2026-12-30.

| Test | Today | After |
|---|---|---|
| HL5, `test/operations/graph/concept-writes-take-header-lock.test.js` | its helper `readOf` knows one read by the old query's text | it knows the same read by the new text; what HL5 asserts stays |

There may be others: some older suites use stand-ins that answer by a query's text. This list comes from reading the tests, not from running them against a build. Any other found while building is brought to the owner before it is changed.

## Found while building

**Three more existing tests needed a change.** The owner approved them on 2026-12-31, with HL5's wider text and the corrections to this story's own tests below.

| Test | Today | After |
|---|---|---|
| PR3, `test/operations/graph/list-properties.test.js` | every row has exactly eleven named fields | a primary property's row also has `primaryFor`, which ADR 0139 Decision 3 adds; every other row has the same eleven |
| CS7 and CS11, `test/operations/graph/core-nodes-graph-slug.test.js` | they run two old routes cut out of their file, with each thing those use handed to them by name | the module of patterns is handed to them too; what they assert stays |
| WT1, `test/operations/graph/firmware-from-list.test.js` | it refuses any change to the rule `word-types-hold-concept-keys` but the ones the owner approved, which it lists | the list has one more: the three changed lines by which the rule's scan of one concept finds the primary property in either shape |

HL5's approved change was made, and its text then had to be a little wider than first written: the read names two relationships for a concept whose JSON has its own section, and calls the node `section`. What HL5 asserts stays.

**Five of this story's own new tests asked for something the design doesn't do.** They were corrected while building:

- **BS3:** `list-concept-relationships` gives the links the concept's own graph nodes list. With both links in the graph, those nodes list the one to the header, so the test expects that one.
- **BS7, OP1:** the JSON of the two graph nodes says the link the graph has (Decision 2), so it differs between the shapes. The comparison leaves that JSON out, and BS7 also leaves out the primary property's own links in the change entry.
- **OP2:** the audit's count of all relationships differs, since the new shape has fewer links.
- **OP8:** the picture's code is told which node is the header, as the page tells it.

OP6 gained a second call of the route, after the JSON Schema is back.

**Where the build goes past the ADR or beside it:**

- The search for a cut-off primary property (Decision 5) runs whenever the primary property is missing, and not only when the JSON Schema is missing too. Otherwise the skeleton route, called twice, would lose sight of it. It counts only a property that is under nothing, so a concept in today's shape is treated as before.
- `ui/src/pages/concepts/ConceptList.jsx` writes the two patterns out in its query, since an existing suite runs that query as written. OP10 holds them to the module's, word for word.
- `src/api/brain/index.js` writes its own query for the hygiene check. Several existing tests list the only modules it may load.
- `src/firmware/install.js` still looks for a primary property by today's shape alone (it needs it to file one as an element of another concept). ADR 0139 Decision 6 leaves the installer as it is, and a test watches it for changes. The next story, which changes the writers, must change it.

- `POST /api/normalize/skeleton` used to write a primary property again, and join it, when it had lost both its links. It now names it and makes nothing, in today's shape too: once the links are gone the two shapes can't be told apart, and Decision 5 asks for no second one. Joining it again is for the later stories.
- Where a graph has both links to the JSON Schema, the two pictures of the property tree draw one line, `IS_A_PROPERTY_OF`, as the property tree graph's own JSON says. The Graphical View draws both.

## Added after round 1 of the review, 2026-12-31

The owner asked for the review's nine points to be fixed. Each new check fails on the code as it was, or on a copy with that part broken on purpose.

- **OP5b (new):** `json`, for every node and for that one, and `skeleton`, with the property tree graph missing, write its JSON with the link the graph has, in each shape.
- **OP8:** asserts what each line and label is called, and no longer only how many there are.
- **OP6** already held `skeleton` to one primary property.
- **BS8:** a protected concept that lost its JSON Schema still protects its primary property and the fields under it; and a node whose other core link ends at the JSON Schema isn't the concept's.
- **BS12, BS13:** another author's property that names the header isn't called the concept's, and doesn't stop the concept's delete.
- **MV7 (new):** a primary property that no graph's list names is exported by its link alone, and the tapestry that arrives holds it.

## The gate, 2026-12-30

Run over a copy of c446ba9e7 with PR3's and CS7's and CS11's changes: 881 of 892 suites passed. Of the eleven others:

- **Six** (`mcp-server`, the four shares of `mcp-server-http`, `mcp-server-http-commit-confirmation`) failed because the copy lacked the MCP client's packages. With them installed, all pass.
- **One** (`brains-launcher-service`) fails here because the container runs as root.
- **One** (`stack-free-npm-test`) found that `test/both-shapes-on-the-older-pages.test.js` was not in `test/registry.js`, so the gate never ran it. It is registered now.
- **Three** more were this story's: HL5, WT1 and `concepts-list-shows-concepts-with-no-event`. The first and the last pass after the fixes above; WT1 passes in the copy with its change.

The whole gate runs again in review, after staging is merged in.

## Test infrastructure

- New helpers: `test/helpers/primaryPropertyShapes.js` (the graph in each shape) and `test/helpers/olderPagesChild.js` (runs an older route's real handler over that graph).
- `test/helpers/cypherEngine.js`, the in-memory graph's query engine, learns the function `left()`, which `/api/concept-graph/summaries` uses.
- `create-atoms` isn't among BS4's writes, since the graph has no atom concepts. `describe-atoms`, which finds the primary property the same way, is among BS1's reads.
- Nothing here runs on a real Neo4j. The new patterns should be run on staging once the story is there, before the next story makes the new shape.

## How to run

```
node test/operations/graph/both-shapes-of-the-primary-property.test.js
node test/operations/import/both-shapes-move-between-instances.test.js
node test/both-shapes-on-the-older-pages.test.js
npm test
```

## Verification

Run on 2026-12-30 with the code of commit 546bb9c51: 32 tests, 23 fail and 9 pass.

- **Fail, each for want of this story:** BS1 (33 of the 136 reads differ), BS3, BS4, BS7, BS8, BS11, BS12, BS13; MV3, MV5, MV6; OP1 to OP12.
- **Pass, as guards that must go on passing:** BS2, BS5, BS6, BS9, BS10, BS14; MV1, MV2, MV4. BS6 proves little until the writes work in the new shape; from then on it can fail.

Not shown: that the tests can all pass. No throwaway build of the design was made this time. A test found wrong while building is brought to the owner, not changed quietly.
