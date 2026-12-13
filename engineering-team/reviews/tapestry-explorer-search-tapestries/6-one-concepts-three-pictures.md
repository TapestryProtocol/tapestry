# Review: One concept's three pictures

**Verdict: PASS**
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-search-tapestries/0002-one-concepts-three-pictures.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.test-plan.md`

## Findings

1. **Pure address, words, and geometry (`src/lib/explorerAddress.js`, `src/lib/explorerWords.js`, `src/lib/explorerPicture.js`):**
   - `TABS` gains `'pictures'` as its seventh entry while `TABLE_STEPS` keeps its 7 table entries unchanged. `CONCEPT_PICTURES`, `conceptPicturePath`, `pictureViewOf`, and `pageOf` preserve `route` query state and omit `picture=` on Main.
   - `WORDS.X179` holds `['Main', 'Property tree', 'Set tree']`.
   - `layoutMainPicture`, `layoutTreePicture`, `buildPropertyTree`, and `buildSetTree` lay out Main (`816 × 240 px`, shifting to `(0, 0)` when JSON Schema is absent and `72 px` tall when Superset is absent), Property tree (`IS_A_PROPERTY_OF` upward trunk arrowheads, child `RT12` targets, `X120` single-primary empty marker), and Set tree (cycle-safe DFS, multi-parent right-gutter routing, `RT3` targets) with A–Z card ordering and `shownNodeName` compatibility.

2. **UI & routing (`ui/src/pages/explorer/ConceptPictures.jsx`, `PictureCard.jsx`, `explorerRoutes.jsx`, `explorer.css`):**
   - `explorerRoutes.jsx` mounts `{ path: 'pictures', element: <ConceptPictures /> }` under `concept/:key` while keeping `ConceptPage.jsx` superset-less header redirects intact.
   - `ConceptPictures.jsx` renders three `<Link>` choices with `aria-current="page"` on the active view, keyed `useReadAll` requests against existing GET catalog endpoints (`list-core-nodes`, `list-properties`, `list-sets`, `pov=everyone`), zoom and selection state, `PictureCard` with `emptyNode` for `X120`, and `PictureFoot` (`showModeControls={false}`, `showTypes={false}`).
   - `explorer.css` styles choice links using design tokens under `.explorer` only, zero motion, and explicit `:hover` colors (`T8`).

## Verification

- `node test/tapestry-explorer-concept-pictures-lib.test.js`: 5/5 passed (`CP-L1`–`CP-L5`).
- `node test/tapestry-explorer-concept-pictures.test.js`: 5/5 passed (`CP-U1`–`CP-U5`).
- All 39 `test/tapestry-explorer-*.test.js` suites passed (`0` failures), including `CA1`, `CG1`, `T1`–`T9`, `S1`–`S7`, and `NA1`–`NA12`/`LK1`–`LK2`.
- `stack-free-npm-test` `.run()`: 6 passed, 0 failed, 1 live-stack gate skipped (`G2`, no local control panel running).
- `npm --prefix ui run build`: succeeded (`vite build`).
- `bash scripts/harness-lint.sh`: 0 violations.
- `~/.tapestry/lmdb`: absent.
