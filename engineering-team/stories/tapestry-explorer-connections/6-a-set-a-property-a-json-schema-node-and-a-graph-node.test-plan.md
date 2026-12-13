# Test Plan: A set, a property, a JSON Schema node and a graph node

**Story:** `engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0007-a-set-a-property-a-json-schema-node-and-a-graph-node.md`

## Stack-free operation tests (`test/operations/graph/describe-part.test.js`)

- **DP1:** Declaration shape (`read`, `owner-and-admins`, `node`, `pov`), catalog (`docs/GRAPH_OPERATIONS_CATALOG.md`, 96 ops / 32 Graph reads), and `clients/cli/skill/SKILL.md`.
- **DP2:** Seeded Cypher graph verifying:
  - Superset & set: `parents`, `children`, `indirectCount` (distinct descendant elements minus direct elements).
  - Property & primary property: `fieldName`, `type`, `required`, `title`, `description`, `parents`, `enumerates` (with superset concept + elements, ordinary set source, and empty list).
  - JSON Schema: `conceptKey`, `elementsCount`, `summary` (`required`, `optional`), `fields` (matched property node link vs `null`), and `enumerations` (`fixedValues` + source concept elements).
  - Graph nodes: `conceptGraph`, `coreNodesGraph`, `propertyTreeGraph` (`graph: { nodes, relationships }`).
  - Concept header / tapestry / element pass-through and refusals (`404 unknown-node`, `400 invalid-input`, `400 unknown-pov`).

## Stack-free unit tests (`test/tapestry-explorer-part-lib.test.js`)

- **PL1:** `src/lib/explorerPart.js` is plain CJS with zero `require` and zero `import`.
- **PL2:** `src/lib/explorerWords.js` holds `T5`–`T9`, `T11`, `T31`, `K8`–`K18`, `RT13`, `X109`, `X146`, `X147`, `X149`–`X158`, `FILLS.thisPart` verbatim against `product-team/guides/tapestry-explorer-design-words.md`.
- **PL3:** `partHead`, `needsPartRead`, `sliceTwelve`, `schemaSummaryText`, `graphRoleSentence`, `fieldsTotalText`.

## Stack-free UI tests (`test/tapestry-explorer-part.test.js`)

- **PP1:** Set & superset pages (`K9`/`K10`, `T6`/`T5`, `X146`, `X147` parent/child links & `No set`, `"Elements directly in it"` table with marks and `from={conceptKey}`, `X149` indirect count, empty set `X109`).
- **PP2:** Property & primary property pages (`K12`/`K13`, `T8`/`T7`, `X150` rows, `Parent property` link, `Takes its values from` with `ENUMERATES` `RT1`/`X151`/12 elements + `X82`/relationship link and without `ENUMERATES` `X152`).
- **PP3:** JSON Schema page (`K11`, `T11`, `X153`, `RT13`, `Words it checks · {n}`, `ENUMERATES` second shape `RT2`/`X155` side-by-side comparison, `"Fields it names"` `X154` table + `L20` total).
- **PP4:** Graph nodes (`conceptGraph` `K16`/`RT10`, `coreNodesGraph` `K17`/`RT11`, `propertyTreeGraph` `K15`/`RT9` + `X156`), `set of properties` (`K14`), concept header (`K8`/`T9` + `X158`), tapestry (`K18`/`T31` + `X157`).
- **PP5:** Loading (`X85`), failure (`X43` + `Try again`), and 401/403 status forwarding.
- **PP6:** `WordPartBlock.jsx` wiring and `explorer.css` `T8` dark-mode compliance.

## Updated pre-story-12 guards

- `test/operations/graph/list-validation-nodes.test.js` (`ANSWER_KEYS` includes `'tapestry'`).
- `test/tapestry-explorer-wiring.test.js` (`explorerPart` alias + `/api/tapestry/graph/describe-part`).
- `test/tapestry-explorer-concept.test.js` (`CG8`, `CG9`, `CG12`, `CG13`, `CG17`, `CG19`, `CG25`, `CG26`, `CG27`) & `test/tapestry-explorer-word.test.js` (`WP10`).
