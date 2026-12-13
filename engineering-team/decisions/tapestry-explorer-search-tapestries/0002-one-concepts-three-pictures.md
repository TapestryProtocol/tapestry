# ADR 0002: One concept's three pictures

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.md`

## Context

Each concept in the Explorer needs a seventh tab, `"Pictures"` (`X177`), drawing `"Main"`, `"Property tree"`, and `"Set tree"` (`X179`) using the reusable `PictureCard`, `PictureCanvas`, and `PictureFoot` primitives introduced by `tapestry-explorer-search-tapestries` #3.

## Decision

### Decision 1: Reuse existing graph read operations
All three concept pictures read existing catalog operations through `useReadAll` (`pov=everyone`):
- **Main:** `GET /api/tapestry/graph/list-core-nodes` (`coreNodes`).
- **Property tree:** `GET /api/tapestry/graph/list-properties` (`properties`), using `primary` and `parents` (where a primary property's parent is the JSON Schema node). The concept's set of properties is excluded automatically.
- **Set tree:** `GET /api/tapestry/graph/list-sets` (`sets`), using `superset` and `inside`.

No new backend endpoints are required.

### Decision 2: Address grammar and routing (`src/lib/explorerAddress.js`, `explorerRoutes.jsx`)
- `TABS` becomes `['overview', 'elements', 'sets', 'properties', 'core', 'relationships', 'pictures']`. `TABLE_STEPS` stays unchanged (7 entries).
- `CONCEPT_PICTURES = ['main', 'property-tree', 'set-tree']`.
- `conceptPicturePath(key, view, search)` produces `/explorer/concept/${key}/pictures`, adding `picture=${view}` for `'property-tree'` and `'set-tree'` (omitting `picture` for `'main'`), and preserving any existing `route` parameter from `search`.
- `pictureViewOf(search)` resolves `?picture=...` to `'property-tree'`, `'set-tree'`, or `'main'` (default/unknown -> `'main'`).
- `pageOf(pathname, search)` attaches `picture: pictureViewOf(search)` when `tab === 'pictures'`.
- `explorerRoutes.jsx` mounts `{ path: 'pictures', element: <ConceptPictures /> }` under `concept/:key`.

### Decision 3: Pure geometry in `src/lib/explorerPicture.js`
- `layoutMainPicture({ coreNodes, conceptName, selectedKey, WORDS, fill })`:
  - Places JSON Schema at `(0, 0)` with role `"JSON Schema · validation node"` (`X183[5]`), Concept Header at `(504, 0)` with role `"concept header"` (`X183[0]`), and Superset at `(504, 168)` with role `"superset"` (`X183[1]`) inside an `816 × 240 px` host (height `72 px` when no superset exists). When no JSON Schema node exists, Concept Header sits at `(0, 0)` and Superset at `(0, 168)` with no first line.
  - Draws solid lines `IS_THE_JSON_SCHEMA_FOR` (`RT6`) and `IS_THE_CONCEPT_FOR` (`RT5`), and orders `cards` by node name A–Z for Tab order.
- `layoutTreePicture({ nodes, edges, relType, direction, selectedKey, WORDS, fill })`:
  - Uses Design Guide tree constants (`120 px` row pitch, `204 px` level indent, `156 px` trunk offset, `48 px` child entry segment, `12 px` trunk label offset).
  - Places each reachable node once in cycle-safe DFS order under its first parent.
  - Emits one `ariaHidden: true` vertical trunk per parent (with upward arrowhead when `direction === 'up'` for `IS_A_PROPERTY_OF`) plus its single `relType` label, and emits one selectable segment + `44 px` target per `(parent -> child)` edge carrying `RT12` or `RT3` (routing secondary-parent edges through a right-side gutter so no line crosses a card). `cards` are sorted in name order A–Z.
- `buildPropertyTree({ properties, selectedKey, WORDS, fill })`: returns `{ emptyKind: 'single-primary', layout: null }` when only the primary property exists (`X120`), `{ emptyKind: 'none', layout: null }` when empty, or the `IS_A_PROPERTY_OF` upward tree rooted at the JSON Schema node.
- `buildSetTree({ sets, selectedKey, WORDS, fill })`: returns `{ emptyKind: 'none', layout: null }` when empty, or the `IS_A_SUPERSET_OF` downward tree rooted at the superset.

### Decision 4: UI components, words, and styling
- `src/lib/explorerWords.js` adds `X179: ["Main", "Property tree", "Set tree"]`.
- `ui/src/pages/explorer/PictureCard.jsx` supports an optional `emptyNode` so `X120` renders `<strong>{concept}</strong>` cleanly alongside `"Open Properties"`.
- `ui/src/pages/explorer/ConceptPictures.jsx` renders the `<nav>` row of three choice links (`aria-current="page"` on active), keyed per-view `useReadAll` fetching, zoom and selection state, `PictureCard` (no filter box), `PictureCanvas`, and `PictureFoot` (`showModeControls={false}`, `showTypes={false}`, linking `"Open Core nodes"`, `"Open Properties"`, or `"Open Sets"`).
- `ui/src/pages/explorer/explorer.css` adds token-only, zero-motion styles under `.explorer` for `.explorer-picture-choices`, `.explorer-choice[aria-current="page"]`, and link hover styling.

## Consequences

- Existing `CA1` (`explorerAddress.TABS`) and `CG1` (concept tab list) test guards are updated for the seventh tab `'pictures'`.
- `ConceptPage.jsx`'s existing `no-superset` redirect continues to restrict superset-less headers to `Overview` and `Relationships`.
- All picture layouts remain pure CommonJS in `src/lib/explorerPicture.js` and reuse `PictureCard`/`PictureCanvas`/`PictureFoot`.
