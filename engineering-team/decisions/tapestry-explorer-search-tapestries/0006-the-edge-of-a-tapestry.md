# ADR 0006: The edge of a tapestry

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-search-tapestries/5-the-edge-of-a-tapestry.md`

## Context

`A11.22` landed `GET /api/tapestry/graph/describe-tapestry` and loaded the active tapestry's member concepts (`concepts`) and held nodes (`nodes`) in `GraphContext`. Inside a tapestry (`?graph={tapestryKey}`), readers can still encounter external nodes or concepts through field links (`WordFields`), direct `/explorer/node/:key` or `/explorer/concept/:key` URLs, pasted `tapestryKey` navigation (`SearchPanel`), or multi-concept `"Seen from"` switches (`SeenFromSwitch`). Per `B28` and PRD `D57`, those links must remain active, show `"outside {tapestry}"` (`X68`/`X241`), widen to the whole graph with notice `X67`, and let `"Back to {tapestry}"` return to the page left inside the tapestry.

## Decision

### Decision 1: Pure boundary helpers in `explorerWords.js` and `explorerTapestry.js`

- Add `X67`, `X68`, and `X241` verbatim from `product-team/guides/tapestry-explorer-design-words.md` to `src/lib/explorerWords.js`.
- Extend zero-require `src/lib/explorerTapestry.js` with:
  - `heldKeySets(tapestryData)`: computes `{ nodes: Set|null, concepts: Set|null }` once `tapestryData.status === 'loaded'`, treating `tapestry.tapestryKey`, all `nodes[].tapestryKey`, and all `concepts[].tapestryKey` as held nodes and `concepts[].tapestryKey` as held concepts.
  - `isOutsideTapestry(heldSet, key)`: returns `true` when `heldSet` is loaded and does not contain `key`.
  - `orderSeenFromConcepts(concepts, heldConceptSet)`: moves outside concepts after in-tapestry concepts (preserving B11 relative order within each group) and marks `outside: boolean`.
  - `edgeNoticeParts(nodeName, tapestryName, WORDS)`: splits `WORDS.X67` around `"Back to {tapestry}"` so `<NoticeLine />` renders the inline underlined link cleanly.

### Decision 2: Automatic widening & departure state in `GraphContext.jsx`

- Track the most recent in-tapestry URL (`lastTapestryHrefRef`) whenever `graphKey` is active on a non-outside route (falling back to `conceptsPath(tapestryKey)` on direct URL/pasted-key entry).
- Expose `heldNodeKeys`, `heldConceptKeys`, `leftTapestry`, `leaveTapestry(info)`, and `clearLeftTapestry()` from `useGraph()`.
- When `graphKey` is active, `tapestryData.status === 'loaded'`, and the current route targets `/explorer/node/:key` or `/explorer/concept/:key` whose key fails `heldNodeKeys`:
  - Call `navigate(strippedUrl, { replace: true, state: location.state })` (removing `graph`, keeping `?from=` / `?route=` / `state`) and set `leftTapestry` (`{ tapestryKey, tapestryName, nodeKey, nodeName, backHref }`), keeping `X67` visible immediately while the widened page loads (`TL6`).
- Provide `reportGone(key)` so `NoNode` 404 hides any stale `X67` banner, and clear `leftTapestry` when the reader explicitly chooses another graph in `GraphPicker` or navigates back into a tapestry.

### Decision 3: Notice line, trail preservation, `WordFields`, and `SeenFromSwitch`

- Add `ui/src/pages/explorer/NoticeLine.jsx`, rendered inside `<ExplorerPage />` right above `<Outlet />` (below `.explorer-context-row`), resolving the live node name from `trail` name cache or `leftTapestry.nodeName`.
- In `useTrail.js`: when `leftTapestry` is active on the widened page, render the first trail item with `leftTapestry.tapestryName` -> `conceptsPath(leftTapestry.tapestryKey)` while `GraphPicker` shows `"Whole graph"` (`X8`) and `SearchBox` shows `"Search the whole graph"` (`X10`), and notify `GraphContext` on `report.gone`.
- In `WordFields.jsx`: pass `heldNodeKeys` from `useGraph()`, keep outside links clickable, and display `X241` (`"outside {tapestry}"`) below `StringValue` and `TextLink` targets not in `heldNodeKeys`.
- In `SeenFromSwitch.jsx` & `WordPage.jsx`: reorder `concepts` via `orderSeenFromConcepts`, display `X68` (`"outside {tapestry}"`) beside outside concepts, and when an outside concept is chosen, widen via `leaveTapestry` + navigate to `nodePath(nodeKey)` with `from={conceptKey}` (no `?graph=`).

## Consequences

- Existing whole-graph flows remain completely unaffected (`heldNodeKeys` and `heldConceptKeys` are `null` when `!graphKey`).
- Backend `describe-tapestry` requires no schema changes because `nodes` and `concepts` already enumerate every key held by the active tapestry.
- No 44 px link box is added around the inline `"Back to {tapestry}"` notice link, matching the Notice line design spec (`R3-PhysicsOutside`) and `T8` `:hover` token rules.
