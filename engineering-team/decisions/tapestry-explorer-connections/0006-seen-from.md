# ADR 0006: "Seen from": switch, trail concept memory, and B11 fallback

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-connections/3-seen-from.md`

## Context

`WordPage.jsx` already accepts `?from=` and resolves validation checks, tier lines, `"Validation nodes"`, and `"Fields"` for the selected concept (`seen`). However, it has no visible UI control to switch `?from=` on multi-concept words, does not render the `X125` line on single-concept words, does not inspect the `?route=` concept step when falling back from a missing or stale `?from=`, and does not remember a reader-switched `?from=` when navigating back via trail steps.

### What already exists

1. **`graph list-validation-nodes`** already returns `concepts` in B11 order (`placementGraph` + `conceptOrder`, most specific chains first) alongside `place` for rule F.
2. **`graph check-node` and `graph list-node-fields`** already return checks and sections for all joined concepts in one read per word, so switching `?from=` updates `ValidationNodes` (`X131`), `WordFields`, `tierOf`, and `titleFail` purely on the client with zero redundant network requests.
3. **`explorerWord.js`** exports `seenFrom(concepts, from)`.
4. **`explorerTrail.js` & `useTrail.js`** compute trail items and `stepLinks(trail)` for node pages.

## Options considered

### Option A: Pure client switch + `explorerWord` / `explorerTrail` extensions (chosen)

- Add `W2`, `X124`, `X125` to `src/lib/explorerWords.js`.
- Extend `seenFrom(concepts, from, routeFrom)` in `src/lib/explorerWord.js` so fallback honors: explicit `?from=` -> route concept step -> B11 first concept.
- Add `routeSeenFrom(steps)` and optional `seenByNode` support to `stepLinks(trail, seenByNode)` in `src/lib/explorerTrail.js`, fed by `useTrail.js` recording each word's active `seen` on `here(...)`.
- Build `ui/src/pages/explorer/SeenFromSwitch.jsx` and integrate it + `X125` into `WordPage.jsx`.
- **Pros:** Zero new backend endpoints or redundant reads; instantaneous concept switching with browser history entries; keeps trail Steps and B13 rule d intact.
- **Cons:** None identified.

### Option B: Store chosen concept in component-local React state instead of URL `?from=`

- **Rejected:** Violates B24 (reloading or copying the link loses the selected concept, and browser Back wouldn't return to the prior concept).

## Decision

We adopt **Option A**:

1. **`src/lib/explorerWords.js`:** Add `W2: 'Seen from'`, `X124: 'Seen from: {concept}'`, and `X125: 'Seen from the concept **{concept}**. The graph joins this word to no other concept.'`.
2. **`src/lib/explorerWord.js`:** Update `seenFrom(concepts, from, routeFrom = null)` to match `from` first if present in `concepts`, then `routeFrom` if present in `concepts`, else `concepts[0].tapestryKey`.
3. **`src/lib/explorerTrail.js` & `ui/src/pages/explorer/useTrail.js`:**
   - Export `routeSeenFrom(steps)` returning the preceding `concept` key when a route ends in a concept-table step (`elements`, `sets`, `properties`, `core`, `relationships`).
   - Update `stepLinks(trail, seenByNode)` to prefer `seenByNode` for a node step (and its `/relationships` child) before falling back to the route's concept step.
   - Update `useTrail.js` `cacheReducer` to record `seen` in `cache.seenByNode` whenever `here({ key, ..., seen })` reports a non-empty `seen` key.
4. **`ui/src/pages/explorer/SeenFromSwitch.jsx` & `ui/src/pages/explorer/WordPage.jsx`:**
   - When `concepts.length > 1`, `Head` renders `<div className="explorer-title-row">` with `<h1>` and `<SeenFromSwitch />` (`W2` plain text button per PRD D58, colon, and menu button with `aria-label={fill(WORDS.X124, { concept })}`, `aria-expanded`, floating menu listing `concepts` in B11 order with `aria-current="true"` on the active one, closing on `Escape` and outside click).
   - When `concepts.length === 1`, `Head` renders `<p className="body-small explorer-seen-line"><Parts of={parts(WORDS.X125, { concept })} /></p>` directly under the sentence.
   - Switching calls `navigate` with `{ replace: false, state }` updating only `?from=` (preserving pathname `/relationships`, `?route=`, trail, and kind line). Stale `?from=` rewrites to `seen` with `{ replace: true }`.
5. **`ui/src/pages/explorer/explorer.css`:** Token-only styles for `.explorer-title-row`, `.explorer-seen-switch`, `.explorer-seen-menu`, `.explorer-seen-item`, `.explorer-seen-line` with dark-mode contrast under `:root[data-appearance="dark"] .explorer` (never `.dark .explorer`) and narrow-screen wrap (`max-width: 1023px`).

## Consequences

- Multi-concept words become interactively inspectable from every joined concept with full URL/Back/trail fidelity.
- Existing single-concept (`WP1`) and non-word (`NWP*`) assertions stay intact because DOM order keeps `KindLine` -> `h1` -> `T2` -> `X125`, and non-word shells never render `Head` or `SeenFromSwitch`.
