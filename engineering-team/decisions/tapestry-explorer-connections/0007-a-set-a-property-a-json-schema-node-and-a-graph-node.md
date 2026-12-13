# ADR 0007: A set, a property, a JSON Schema node and a graph node: part details read, part block above tier line, and concept table links

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.md`

## Context

Queue story 12 renders P8/B17 role-specific word pages for every part of a concept (`superset`, `set`, `primaryProperty`, `property`, `properties`, `jsonSchema`, `propertyTreeGraph`, `conceptGraph`, `coreNodesGraph`, `conceptHeader`) and for tapestries opened as words, plus enables navigation links to all of those nodes across concept tables and word/concept cards (`ElementsTable`, `SetsTable`, `PropertiesTable`, `CoreNodesTable`, `RelationshipsTable`, `ConceptOverview`, `WordConcepts`).

Existing endpoints (`list-validation-nodes`, `check-node`, `list-node-concepts`, `list-node-fields`) already handle word concepts, marks, and fields, and `list-elements?set={key}&direct=true&sets=true` + `check-elements` already page and mark direct set elements. What is missing is a read returning each part's role-specific metadata (parent/child sets + indirect count, property attributes + `ENUMERATES` sources, JSON Schema summary + field-to-property match + `ENUMERATES` comparison, and graph-node counts) plus whether a word belongs to the `tapestry` concept.

## Decision

### Decision 1: Add `GET /api/tapestry/graph/describe-part` and `tapestry` flag on `graph list-validation-nodes`

1. **`src/operations/catalog/graph/_word.js` & `list-validation-nodes.js`:**
   - Add `isTapestry(concepts)` (parallel to `isRelationshipRecord(concepts)`, resolving `firmwareUuid('tapestry')` and falling back to `c.key === 'tapestry' || c.name === 'tapestry'`) and expose `tapestry: boolean` in `list-validation-nodes` results and schema.
2. **`src/operations/catalog/graph/describe-part.js` (`GET /api/tapestry/graph/describe-part`):**
   - `kind: 'read'`, `access: 'owner-and-admins'`, inputs `{ node, pov }`, refusals `[UNKNOWN_NODE, R.UNKNOWN_POV]`.
   - Reuses `wordOf`, `placeOf`, `placementGraph`, `conceptOrder`, `headersByKey`, `countElements`, `propertiesWalk`, `readSchema`, and `jsonOf`.
   - Answers `{ node, pov, role, concept, set?, property?, schema?, graph? }` where `role = place && place.as` and `concept = place && place.concept`:
     - **`superset` / `set`:** `set: { parents, children, indirectCount }` — direct `IS_A_SUPERSET_OF` parents/children (sorted by `nameOrder`) and the count of distinct keyed elements reachable via `IS_A_SUPERSET_OF*1.. -> HAS_ELEMENT` that are not already directly under `$key`, respecting `pov`.
     - **`primaryProperty` / `property`:** `property: { fieldName, type, required, title, description, parents, enumerates }` — reuses `list-properties.js` tag/JSON extraction rules (`typeOfRec`, `viewType`, `blocksOf`, `parentRequires`), resolves incoming `ENUMERATES` edges with start node (`tapestryKey`, `name`, `isSuperset`), linked source concept (`{ tapestryKey, name } | null` so ordinary-set sources under open question 62 still return cleanly), and up to the first 12 source elements in name order from `pov`.
     - **`jsonSchema`:** `schema: { conceptKey, elementsCount, summary, fields, enumerations }` — extracts `properties[conceptKey]` from the schema node's JSON, computes `{ conceptKey, required, optional }` for `RT13`, matches each declared field against concept property nodes from `propertiesWalk` (`property: { tapestryKey, name } | null`), counts concept elements from `pov`, and inspects incoming `ENUMERATES` from `:Superset` along with fixed `enum` arrays inside `properties[conceptKey]`.
     - **`conceptGraph` / `coreNodesGraph` / `propertyTreeGraph`:** `graph: { nodes, relationships }` — reads the graph node's `json` tag and returns node and relationship counts.
   - Updates `docs/GRAPH_OPERATIONS_CATALOG.md` (`96 operations`, `Graph reads (32)`) and `clients/cli/skill/SKILL.md`.

### Decision 2: Pure CJS rules (`src/lib/explorerPart.js`) and verbatim words (`src/lib/explorerWords.js`)

- Add `T5`–`T9`, `T11`, `T31`, `K8`–`K18` (`K14`–`K17` as `{ kind, sentence }`), `RT13`, `X109`, `X146`, `X147`, `X149`–`X158`, and `FILLS.thisPart` verbatim to `src/lib/explorerWords.js`.
- Add pure CJS `src/lib/explorerPart.js` (zero `require`/`import`, aliased as `@tapestry/explorerPart` in `ui/vite.config.js` and `test/tapestry-explorer-wiring.test.js`):
  - `partHead(place, isTapestry, WORDS)` resolves `{ kindLine, sentence, hideConceptTag }` for `conceptHeader`, `superset`, `set`, `jsonSchema`, `primaryProperty`, `property`, `properties`, `propertyTreeGraph`, `conceptGraph`, `coreNodesGraph`, and `tapestry`.
  - `needsPartRead(role)` returns true for `superset`, `set`, `primaryProperty`, `property`, `jsonSchema`, `propertyTreeGraph`, `conceptGraph`, `coreNodesGraph`.
  - `sliceTwelve`, `schemaSummaryText`, `graphRoleSentence`, `fieldsTotalText`.

### Decision 3: Word Head, Part Block Above Tier Line, and Concept/Word Links

- **`WordPage.jsx`:** Renders role-specific head (`partHead`) when `place` (or `data.tapestry === true`) applies, preserving `K19` and default `K5`/`K6` + `T2` otherwise.
- **`WordOverview.jsx` + `WordPartBlock.jsx`:** Mounts `<WordPartBlock>` directly above `<WordFields>` on Overview:
  - Concept header link (`X158`) with no block title -> `/explorer/concept/{key}`.
  - Tapestry action link (`X157`) with no block title.
  - Set of properties card (`X146`).
  - Set/Superset block (`X146`, `X147`, `Sets inside it` capped at 12 + `X82`, `SetElementsTable` via `list-elements?set={nodeKey}&direct=true&sets=true` and `useMarks` with no mark filter, `X109`, `X149`).
  - Property block (`X146`, all 7 `X150` rows, `RT1`, `X151`, first 12 elements + `X82`, `ENUMERATES` relationship link, `X152`).
  - JSON Schema block (`X146`, `X153`, `RT13`, `RT2`, `X155` side-by-side comparison, `X154` `"Fields it names"` table with `"Yes"` property link / `"No"`, `L20` total).
  - Graph node block (`X146`, `RT9`/`RT10`/`RT11` + `X156`).
- **Concept Tables & Cards Links:** Link sets, properties, schemas, graph nodes, and tapestries through `useTrailLinks` across `ElementsTable`, `SetsTable`, `PropertiesTable`, `CoreNodesTable`, `RelationshipsTable`, `ConceptOverview`, `WordConcepts`, `MoreList`, `Parts`, and `explorerConcept.js` (`underLines`).
- **CSS:** Token-only `.explorer-enum-compare`, `.explorer-part-list`, `.explorer-part-values` in `ui/src/pages/explorer/explorer.css` obeying `T8`.

## Consequences

- Every part of a concept opens its full P8/B17 page with links both into and out of it across tables, overviews, relationships, and the trail (`B13` rule f).
- Pre-story-12 guards in `test/tapestry-explorer-concept.test.js` (`CG8`, `CG9`, `CG12`, `CG13`, `CG17`, `CG19`, `CG25`–`CG27`), `test/tapestry-explorer-word.test.js` (`WP10`), and `test/operations/graph/list-validation-nodes.test.js` update to assert the new behavior.
