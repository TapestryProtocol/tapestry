# ADR 0003: Nodes outside every concept: no-superset concept header page and fifth non-word kind

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.md`

## Context

Queue story 16 completes two paired behaviors in the Explorer:

1. **A concept header with no superset (P6 / B30, `R3-HeaderNoSuperset`):** Rows in the Concepts table with `hasSuperset === false` currently render their name as plain text, and opening `/explorer/concept/{key}` directly renders `<NotFound title={title} lines={[WORDS.X100]} />`. B30 specifies a dedicated concept page (`K4`, title, `X100`, `X101`, tabs `X178` `Overview` and `Relationships`, Overview with `Names`, `Description`, plain-text `0 sets` / `0 properties` / `0 elements`, and quiet link `X242` `"Open the concept header as a node"`).
2. **A node outside every concept (P10 / B20, D53):** Every concept header, superset, or item that no concept reaches classifies as `kind === 'outside'` in `graph describe-non-word`. Today `isNonWordKind('outside')` is `false`, so `WordPage` renders `<NotFound title={nodeName} />` and `NodesTable` / `WordRelationships` leave `outside` rows as plain text.

### Design decision needed on Open Question 61

B30 names a `"Relationships"` tab on P6 (`X178`) without specifying its content in the design guide. Because a no-superset header has no superset, class thread, or concept graph (`list-concept-relationships` returns nothing structural for it), open question 61 leaves three choices: relationships starting or ending at the header (`list-node-relationships`), concept-relationships table, or omitting the tab. The story AC and `X178` keep the `"Relationships"` tab, so choosing `list-node-relationships` (identical to the B26 view shown for that same header when opened as a node) shows all incoming/outgoing graph links on that header while keeping tag nodes and authors in `"Advanced"`.

## Decision

### Decision 1: Extend `graph describe-non-word` with `outside` details

Extend `src/operations/catalog/graph/describe-non-word.js` rather than adding a new catalog read operation:

- In the node lookup Cypher statement, return `(n:ConceptHeader OR n:ListHeader) AS isHeader`.
- When `kind === 'outside'`, attach `out.outside = { isHeader, names, description }`:
  - When `isHeader === true`, call `headersByKey(read, [key])` (shared with `list-concepts` via `./_concepts`) so `names` (`{ singular, plural }`, falling back to `{ singular: node.name, plural: null }`) and `description` match `list-concepts` identically.
  - When `isHeader === false`, read any incoming `:HAS_TAG {type: 'description'}` tag's non-empty string value (`ORDER BY t.tapestryKey ASC LIMIT 1`, matching `list-nodes.js` for non-headers), setting `names: null` and `description: value || null`.

### Decision 2: Concept header with no superset (P6 / B30) in `ConceptsTable`, `ConceptPage`, `Tabs`, `ConceptOverview`, and `RelationshipsTable`

1. **`ConceptsTable.jsx`:** Link every row's Name cell to `/explorer/concept/{tapestryKey}` through `useTrailLinks`, regardless of `row.hasSuperset`.
2. **`ConceptPage.jsx`:**
   - Guard stale render frames across sibling concept transitions by tracking `page.key === conceptKey`.
   - When `activePage.outcome === 'no-superset'`, redirect sub-tab paths other than `overview` and `relationships` (such as `/elements`, `/sets`, `/properties`, `/core`) back to `/explorer/concept/{key}` (keeping query string) with `replace`.
   - Render P6 head (`K4`, title or `X84`, `X100`, `X101`), `<Tabs conceptKey={conceptKey} title={title} noSuperset />`, and `<Outlet context={context} />` with `concept.hasSuperset = false`.
3. **`Tabs.jsx`:** When `noSuperset` is true, render only `['overview', 'relationships']` labeled from `WORDS.X178`.
4. **`ConceptOverview.jsx`:** Dispatch on `concept.hasSuperset === false` to `NoSupersetOverview`, which fires zero `counts` / `placement` / `list-tapestries` requests and renders:
   - Facts card (`Names` via `X93[0]` and `Description` via `X93[2]`, using `X83` `"Not set"` when empty) and static plain-text counts (`0 sets`, `0 properties`, `0 elements` via `countWords`, no links).
   - Quiet link `WORDS.X242` (`"Open the concept header as a node"`) linking to `{ node: concept.key }` via `useTrailLinks`.
5. **`RelationshipsTable.jsx` & `WordRelationships.jsx`:** Export `WordRelationshipsView` from `WordRelationships.jsx` (accepting optional `{ nodeKey, onReadStatus }`, defaulting to `useOutletContext()`) and render it directly when `concept.hasSuperset === false` in `RelationshipsTable.jsx`.

### Decision 3: Fifth non-word kind `'outside'` (P10 / B20)

1. **`src/lib/explorerNonWord.js`:**
   - Add `'outside'` to `NON_WORD_KINDS`. Because `NodesTable.jsx`, `WordRelationships.jsx` (`OtherNodeCell`), and `WordPage.jsx` all dispatch on `isNonWordKind(kind)`, this single extension enables links in `NodesTable` (with `route: false`), links in `WordRelationships`, and entry into `<NonWordShell>` on `/explorer/node/{key}`.
   - `nonWordMeta` returns `{ kindId: 'K27', sentenceIds: ['NW8'], ownerName: fallback }` for `kind === 'outside'`.
   - `relationshipQuery('outside')` returns `null` because `outside` nodes use `WordRelationshipsView` (`list-node-relationships`, B26) instead of `list-relationships`.
2. **`NonWordPage.jsx` & `WordPage.jsx`:**
   - `NonWordHead` and `NonWordShell` prefer the node's own name (`data.node.name`) before `workedOutName`, and suppress the `"no name of its own"` (`X84`) sub-caption when the node already carries its own name (or when an unnamed `outside` node already renders `X84` as its `<h1>`).
   - `WordPage` reports `here({ key: nodeKey, name: (data.node && data.node.name) || data.workedOutName || null, place: null })` for non-word nodes so `Nodes › {name}` displays cleanly in the trail (B13 rule f).
   - `OutsideOverview` renders `<FieldsCard>` with `Names` (`X93[0]`) + `Description` (`X93[2]`) when `data.outside.isHeader === true`, or `Name` (`X127[0]`) + `Description` (`X127[1]`) otherwise, showing `X83` (`"Not set"`) when absent.
   - `WordRelationships.jsx` dispatches `ctx.nonWord.kind !== 'outside'` to `<NonWordRelationships />` and `'outside'` (as well as words) to `<WordRelationshipsView />`.

### Decision 4: Words

Add `K4`, `K27`, `NW8`, `X101`, `X178`, and `X242` verbatim from `product-team/guides/tapestry-explorer-design-words.md` to `src/lib/explorerWords.js`.

## Consequences

- No-superset concept headers open P6/B30 from the Concepts table and navigate seamlessly via `X242` to their P10/B20 outside-every-concept node page.
- All outside nodes (headers, orphan supersets, unreached items) link from `NodesTable` (`route: false`) and `WordRelationships`, show `Overview` (`Names`/`Name`, `Description`, `X83` fallback) and `Relationships` (`B26`, tag nodes and author deferred to `Advanced`), and avoid any marks, tier line, or `"Seen from"` switch.
- Existing test guards written before story 16 (`CT20`, `CG4`, `NP7`, `WRP4`, `WP3`, `WF16`, `NWL3`, `NWP8`) update in the same PR to match the shipped behavior.
