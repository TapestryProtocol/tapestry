# Story 6: A set, a property, a JSON Schema node and a graph node

**Status:** Done
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-connections` (#6), `engineering-team/epics/tapestry-explorer-connections.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2, queue story 12.
**Depends on:** `tapestry-explorer-read` #3, #4, #5, #6, #7 (concepts, tables, word page, fields, marks), `tapestry-explorer-connections` #1 (trail) and #3 (`"Seen from"`), all Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.14, §6 (Relationships: ENUMERATES as the graph holds it), and D2, D3, D46, D54, D57
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P8 and B17 (A set, a property, a JSON Schema node or a graph node), B6–B11, B13 rule f, B24, B25, B34. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string verbatim and by id (`K8`–`K18`, `T5`–`T9`, `T11`, `T31`, `RT1`, `RT2`, `RT9`–`RT11`, `RT13`, `X82`, `X109`, `X146`–`X158`, `L20`). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`: `R3-Superset.dc.html`, `R3-Set.dc.html`, `R3-PropertyReportsTo.dc.html`, `R3-PropertyDog.dc.html`, `R3-SchemaEnumerated.dc.html`, `R3-SchemaWrittenContent.dc.html`, `R3-Schema.dc.html`.

## Background

When a user opens a set, superset, property, primary property, JSON Schema node, set of properties, property tree graph, concept graph, core nodes graph, concept header, or tapestry as a word at `/explorer/node/{key}`, the word page currently shows the generic `K5`/`K6` kind line with `T2` and no part block above the tier line, and most references to these nodes in concept tables and cards (`ElementsTable`, `SetsTable`, `PropertiesTable`, `CoreNodesTable`, `RelationshipsTable`, `ConceptOverview`, `WordConcepts`) remain plain text.

## User-facing description

As an instance's owner or one of its admins, I want each part of a concept (set, superset, property, JSON Schema node, graph node, concept header) and each tapestry opened as a word to display its role-specific kind line, sentence, and part block above the tier line, and I want every reference to these nodes in concept tables and cards to link directly to their pages.

## Acceptance criteria

Strings are verbatim from `product-team/guides/tapestry-explorer-design-words.md`, with their ids.

- [x] **Kind line, switch, block title, and concept/table links.** A set, superset, property, primary property, set of properties, JSON Schema node, and graph node each open `/explorer/node/{key}` seen from the concept of its kind (`set`, `property`, `json schema`, `graph`, etc.), with the role kind line (`K8`–`K18`), role sentence (`T5`–`T9`, `T11`, `T31`, `K14`–`K17`), `"Seen from"` switch (`B25`), and one block above the tier line titled `"Part of the concept **{concept}**"` (`X146`). All references to sets, properties, JSON Schema nodes, graph nodes, and tapestries in concept tables (`Elements`, `Sets`, `Properties`, `Core nodes`, `Relationships`) and cards (`Under which concepts`, `Tapestries that list this concept`, `Which concepts it belongs to`) link to their node pages via the trail.
- [x] **A set or superset.** Shows `"Sits inside"`, `"Sets inside it"`, and `"Elements directly in it"` (`X147`). `"Sits inside"` lists every parent set as a link, or `"No set"` (`X148`). `"Sets inside it"` lists the first twelve child sets in name order as links, then `"and {n} more"` (`X82`), or `"No set"` (`X148`). `"Elements directly in it"` renders a table of direct elements with marks (no mark filter) checked against the set's concept's JSON Schema, each element linking with `from={conceptKey}`. Under the table `"{n} more elements sit in the sets inside it."` (`X149`) shows when descendant sets hold more elements; an empty set shows `"No element is directly in this set yet."` (`X109`).
- [x] **A property.** Shows `"Field name"`, `"JSON type"`, `"Required"`, `"Title"`, `"Description"`, `"Parent property"`, and `"Takes its values from"` (`X150`), with `"Parent property"` linking to parent property nodes. Where `ENUMERATES` runs from a superset to the property, `"Takes its values from"` holds the concept link, `"{property} is set to take its values from the concept **{concept}**."` (`RT1`), `"Open its elements"` (`X151`), the first twelve elements in name order as links (`from={sourceConceptKey}`), then `"and {n} more"` (`X82`), and the `ENUMERATES` relationship link. With none it reads `"No ENUMERATES relationship ends at this property, so it takes any value of its type."` (`X152`). No delete/connect controls appear.
- [x] **A JSON Schema node.** Shows a card with `"JSON Schema of"` linking to the concept, the summary `"In the section {concept key}, it requires {n} fields: {names}. It names {m} more: {names}."` (`RT13`), and `"Words it checks · {n}"` (`X153`) linking to the concept's Elements tab. Under the card, `"Fields it names"` (`X153`) renders a table with headings `"Field name"`, `"JSON type"`, `"Required"`, and `"Has a property node"` (`X154`, `"Yes"` linking to the property node or `"No"`), with the `L20` field total (e.g., `"3 fields"`).
- [x] **ENUMERATES to a JSON Schema node.** Where `ENUMERATES` runs from a superset to a JSON Schema node, the card adds `"An ENUMERATES relationship runs from the superset of the concept **{B}** to the JSON Schema of the concept **{A}**."` (`RT2`) and two side-by-side lists: `"Fixed list in this JSON Schema · {n} values"` and `"Elements of the concept **{B}** · {m}"` (`X155`), without claiming one takes values from the other.
- [x] **Graph nodes, concept header as word, tapestry as word.** `conceptGraph`, `coreNodesGraph`, and `propertyTreeGraph` show their role sentence (`RT10`, `RT11`, `RT9`) and `"It lists {n} nodes and {m} relationships."` (`X156`). A concept header opened as a word (`K8`/`T9`) shows `"Open the concept **{concept}**"` (`X158`) with no block title. A tapestry opened as a word (`K18`/`T31`) shows `"Read this tapestry as the graph in view"` (`X157`) with no block title.
- [x] **Designed states.** Loading (`X85` + skeleton bars), failure (`X43` + `Try again` `X33`), empty states (`X109`, `X152`), and 401/403 status forwarding follow `B34` in Light and Dark appearance.

## Concepts touched

Reads `:TapestryNode`, `:Superset`, `:Set`, `:Property`, `:JSONSchema`, `:ENUMERATES`, `:IS_A_SUPERSET_OF`, `:HAS_ELEMENT`, `:IS_A_PROPERTY_OF`, schema/graph JSON tags. No graph writes, no new firmware handles, and no hardcoded assistant pubkey.

## Out of scope

- Interactive `"Advanced"` tab (next epic).
- Switching the graph in view to a tapestry (story 22 / Tapestries epic; `X157` renders as its quiet action/link target cleanly).
- Editing, deleting, or connecting `ENUMERATES` or any graph relationship (D3).
