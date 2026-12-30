# ADR 0139: both shapes of the primary property's link are read

**Status:** Accepted (by the owner, 2026-12-30)
**Date:** 2026-12-30
**Story:** `engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md`

## Context

ADR 0138 decided that `IS_THE_PRIMARY_PROPERTY_FOR` will go from the primary property to the concept's JSON Schema, and that the primary property's `IS_A_PROPERTY_OF` will go. This ADR makes every reader accept that shape before anything makes it.

Paths are under `src/operations/catalog/graph/` unless said. No stack runs here, so the facts come from the code and from a prototype on the tests' Cypher engine (`test/helpers/cypherEngine.js`). It wasn't run on Neo4j.

**Four kinds of reader depend on today's shape**

1. **Those that look for a node one step from the header by `IS_THE_PRIMARY_PROPERTY_FOR`.** In the new shape it is two steps away. Many share the pattern in `_tops.js:15`. Others write their own: `_concepts.js:974`, `_reduction.js:79`, `_atoms.js:92`, `_fields.js:216`, `_fileConcepts.js:29`, `list-properties.js:54,95`, `list-node-relationships.js:140`, `src/operations/formats.js:50`, `src/operations/brain-rules/enumerated-value-allowed.js:58`, `src/lib/conceptCoreNodes.js:26`, the old routes (`src/api/normalize`, `audit`, `property`, `concept-graph`, `brain`), `src/firmware/install.js:423` and four older pages.
2. **Those that take every core node by a list of types into the header:** `_removal.js:111`, `_conceptParts.js:346`, `_concepts.js:657` (`rolesOf`), `src/operations/protected.js:115`, `export/_scope.js:246`, `export/_letters.js:136`, `import/_takeovers.js:76,102`, `import/_ownership.js:572`, `src/api/concept/exportSet.js:58` and `src/lib/brain/hygiene.js:55`. They would miss the primary property without an error.
3. **Those that climb `IS_A_PROPERTY_OF` as far as the JSON Schema.** The last step changes type: `src/api/property/index.js:51`, `src/api/normalize/index.js:261,3906,3920,3980`, and in the UI `NewProperty.jsx:43`, `ConceptOverview.jsx:18`, `ConceptList.jsx:28`, `ConceptProperties.jsx:23`, `PropertyTreeView.jsx:50` and `readVerbs.js:395,783,844`.
4. **Those that state the links as they should be:** the rule (`src/operations/rules/property-has-one-parent.js`), two checks in `src/api/audit/index.js:179,827`, the property tree graph's JSON (`_properties.js:1409`), and the Explorer's picture (`src/lib/explorerConceptGraph.js:173`), which draws a line to the header without reading one.

**Four of these would do harm quietly, not just show less**

- `protected.js` would stop guarding a protected concept's primary property as a core node.
- `POST /api/normalize/skeleton` (`src/api/normalize/index.js:518`) would think there is none and make a second one.
- `graph delete-concept` would leave the primary property out of its list of core nodes.
- A property write would rewrite the property tree graph's JSON to say `IS_A_PROPERTY_OF` where the graph no longer has it.

**The prototype.** One pattern finds the primary property in either shape:

```
down:  (h)<-[:IS_THE_JSON_SCHEMA_FOR*0..1]-()<-[:IS_THE_PRIMARY_PROPERTY_FOR]-(pp:Property)
up:    (pp)-[:IS_THE_PRIMARY_PROPERTY_FOR]->()-[:IS_THE_JSON_SCHEMA_FOR*0..1]->(h)
```

Taking no step gives today's shape, and one step the new. It gave the same answer in today's shape, the new one and a mix of the two. In the mix it finds the node twice, so a reader has to keep each node once. The repo already sends Neo4j a pattern with `*0..1` (`_fields.js:252`).

**Existing tests.** The prototype put the pattern in eight of the operations' files, `_tops.js` among them, and 149 suites of the graph operations ran on it, today's shape in all of them. One test failed: HL5 in `concept-writes-take-header-lock.test.js` knows the property node's read by its old text, though the reads come in the same order. The suites of the old routes and the pages weren't run; some of their stand-ins answer by a statement's text, so a few may need the same change.

## Options considered

### Option A: one shared set of patterns that match both shapes
Every reader takes its pattern from one small module. Pros: one definition; a reader can't get half of it right; the statement stays one read. Cons: about thirty files change, mostly by one line each.

### Option B: read the shape first, then use the pattern for that shape
Pros: each statement is as simple as today's. Cons: one more read everywhere; a statement over many concepts holds both shapes at once, so it needs both patterns anyway.

### Option C: keep an extra link or a mark from the header to the primary property
Pros: few readers change. Cons: it brings back the second link that can disagree with the first, which is what ADR 0138 takes away.

## Decision

We chose **Option A**.

### 1. The patterns, in one module

A small module under `src/lib`, with no requirements of its own so that the UI can import it as it does others, gives:

| Pattern | For |
|---|---|
| down, and up | kind 1 |
| every core node of a header, with its role | kind 2 |
| a property up to the JSON Schema, by either type | kind 3 |

- `_tops.js` builds on it, so the readers that already share `topOf` and `isTop` change with it.
- The pattern up always asks that its end is a concept header. In the new shape the first step ends at a JSON Schema node.
- Each reader keeps a node once (AC8).
- Import's step-by-step readers (`_takeovers.js`, `_ownership.js`) take the second step in the same way.

**A sweep keeps it so.** A test reads `src` and `ui/src` and fails when `IS_THE_PRIMARY_PROPERTY_FOR` stands in a query pattern outside that module, but for a short list of writers, each with its reason. It is a test, not new tooling.

### 2. A write keeps the shape (AC4)

The property writes never touch the primary property's own links, so most need nothing. The property tree graph's JSON says the link the graph has: `IS_A_PROPERTY_OF` or `IS_THE_PRIMARY_PROPERTY_FOR` to the JSON Schema. The two old routes that rebuild the core nodes graph's JSON do the same.

### 3. What the answers say (AC1, AC3)

- `graph list-properties` keeps `parents` as it is documented: the nodes a property points to by `IS_A_PROPERTY_OF`. For a primary property in the new shape it is empty.
- Each primary property's row gains `primaryFor`: the nodes its `IS_THE_PRIMARY_PROPERTY_FOR` runs to, each a concept header or a JSON Schema. The Explorer's picture draws its lines from `parents` and `primaryFor`, and the Properties table names the JSON Schema above it in both shapes.
- The sentence for the relationship, which reads "… of the concept …", names the concept when the link ends at its JSON Schema too.
- `graph check-reduction-readiness` and `graph check-concept` count a primary property as joined to its JSON Schema by either type.

### 4. The rule `property-has-one-parent` (AC2, AC9)

A primary property is in place in either shape:

- **today's:** `IS_THE_PRIMARY_PROPERTY_FOR` to its header, and `IS_A_PROPERTY_OF` to that header's one JSON Schema;
- **the new one:** `IS_THE_PRIMARY_PROPERTY_FOR` to its concept's one JSON Schema, and no `IS_A_PROPERTY_OF`;
- **both at once,** when they name the same concept. The later move passes through this inside its transaction.

It is `primary-property-misplaced` when it points to more than one JSON Schema, to one that belongs to no concept, or to another concept's. In the new shape the graph alone can't tell "another concept's", since pointing at a schema is what makes it that concept's. The node's own JSON says which concept it belongs to (`word.coreMemberOf`), so the rule compares that. Where the JSON doesn't say, it reports nothing on this point.

The scan of the whole graph lists the primary properties too, since in the new shape they have no `IS_A_PROPERTY_OF` to be found by. The two audit checks accept both ends.

### 5. A concept that has lost its JSON Schema (AC10)

`describe-concept` already reports the two missing core nodes as `missing-core-node`. When both are missing, it looks for the primary property that was cut off, and the message names it.

- **Where it looks:** among the elements of the concept's Properties Set, and of firmware's concept for primary properties.
- **What counts:** a property with no `IS_THE_PRIMARY_PROPERTY_FOR`, whose JSON names this header in `coreMemberOf`. ADR 0138 named that field; the two lists keep the search from reading every property.
- `graph delete-concept` uses the same search, so that node goes with its concept, as it does today.
- `POST /api/normalize/skeleton` uses it too, and doesn't make a second primary property. It says which one it found. Joining it again is for the later stories.

### 6. What doesn't change (AC11, AC12)

- Every writer of the links: `create-concept`, promotion, import, the old skeleton route and firmware's install.
- A concept from a text file: its tree starts at its JSON Schema only where it has no primary property in either shape.
- Firmware's text for the types.

BIBLE §6 and rule 11 in `docs/GRAPH_RULES.md` say that both shapes are read, that today's is still made, and that the new one is coming (AC13).

## Consequences

- The next story can change the writers, and nothing that reads will notice.
- Reading both stays for good, for other authors' concepts. The cost is one optional step in a pattern that starts from one header, or from a list of them.
- An instance without this story can't find the primary property of a new-shape concept. The next story has to settle that first.
- **Not checked here:** Neo4j itself. The first run on it is staging, after the ordinary deploy, by reads through the declared operations. All its concepts have today's shape, so that shows only that nothing changed; the new shape is covered by the tests until the next story.
- **Risk:** a reader missed by this list. The sweep covers queries that name the type. A second test runs the whole set of reading operations over one concept in each shape and compares the answers.

## Implementation notes

- Write the module and the sweep first. The sweep's failures are then the list of files to change.
- The tests need one concept built twice, in each shape. Build it with today's `create-concept`, then change its links in the test's own graph.
- Order: patterns and `_tops.js`; the operations; protection, delete, export and import; the rule and the audit; the old routes; the pages; the documents.
- Existing tests that would have to change are listed for the owner in the test plan, before any is touched.

## Out of scope

- Making the new shape, the move, and firmware's text: the next two stories.
- The kinds of node each end allows (accepted proposal P-226).
- `graph.graphType` and the `graph` JSON Schema.
