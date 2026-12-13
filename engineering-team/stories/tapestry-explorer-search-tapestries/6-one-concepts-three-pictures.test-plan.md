# Test Plan: Story 6 — One concept's three pictures

**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0002-one-concepts-three-pictures.md`

## Suites

1. `test/tapestry-explorer-concept-pictures-lib.test.js` (registered in `test/registry.js`):
   - `CP-L1`: `WORDS.X179` matches words file verbatim; `explorerAddress.js` holds 7-entry `TABS` (`pictures` 7th), `CONCEPT_PICTURES`, `conceptPicturePath`, `pictureViewOf`, and `pageOf` resolves `?picture=property-tree` / `set-tree` / `'main'` while keeping `route`.
   - `CP-L2`: `layoutMainPicture` places JSON Schema (`"JSON Schema · validation node"`) at `(0,0)`, Concept Header (`"concept header"`) at `(504,0)`, Superset (`"superset"`) at `(504,168)` in an `816 × 240 px` host with `IS_THE_JSON_SCHEMA_FOR` (`RT6`) and `IS_THE_CONCEPT_FOR` (`RT5`) solid lines and cards ordered by name.
   - `CP-L3`: `layoutMainPicture` handles missing JSON Schema (header at `(0,0)`, superset at `(0,168)`, 1 line) and missing superset (`72 px` host height, 1 line or 0 lines).
   - `CP-L4`: `buildPropertyTree` builds grok-bot's 8-node tree (JSON Schema + primary property + 6 child properties) with `120 px` row pitch, `204 px` indent, `156 px` trunk x, `48 px` child branch, `ariaHidden: true` shared parent trunks with upward arrowheads, 7 selectable `IS_A_PROPERTY_OF` targets (`RT12`), name-ordered cards, and excludes the set of properties; single-primary concept returns `emptyKind: 'single-primary'`.
   - `CP-L5`: `buildSetTree` places a multi-parent set once under its first parent, renders `IS_A_SUPERSET_OF` lines from all parents (`RT3`), terminates safely on cycles, and orders cards by name.

2. `test/tapestry-explorer-concept-pictures.test.js` (registered in `test/registry.js`):
   - `CP-U1`: Concept page shows all 7 tabs (`X177`); pressing `"Pictures"` opens `"Main"` under 3 choice links (`Main`, `Property tree`, `Set tree`, `aria-current="page"` on `"Main"`), no filter box, fetches `list-core-nodes?concept=...&pov=everyone`, renders Main cards/lines and foot (`X182`, `X181`, Zoom in/out, `"Open Core nodes"`).
   - `CP-U2`: Direct URL `/explorer/concept/{key}/pictures?picture=set-tree` opens `"Set tree"` (`aria-current="page"`), fetches `list-sets`, renders multi-parent set tree, foot links `"Open Sets"`.
   - `CP-U3`: Switching to `"Property tree"` updates URL to `?picture=property-tree`, fetches `list-properties`; draws 8 node buttons + 7 `RT12` targets for grok-bot shape, toggles node and line `aria-pressed="true"` on click, zoom updates `data-zoom`; single-primary concept renders `X120` with `<strong>dog</strong>` and `"Open Properties"`.
   - `CP-U4`: Concept with no JSON Schema renders Main with header at left and no first line.
   - `CP-U5`: Designed states (`B34`): reading shows `X189` in `role="status"` over 3 aria-hidden skeleton bars; failure shows `X45` with `"Open {table}"` and `"Try again"` retrying cleanly; 401/403 forwards to `onReadStatus`.

3. **Updated existing guards:**
   - `test/tapestry-explorer-concept-lib.test.js` (`CA1`): expect 7 `TABS` including `'pictures'`.
   - `test/tapestry-explorer-concept.test.js` (`CG1`): expect 7 concept tabs (`X177`).
