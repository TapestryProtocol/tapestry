# Older element counts leave out an element that is itself a concept and has no event

**Id:** 2026-12-27-old-counts-miss-header-elements
**Type:** bug
**Opened:** 2026-12-27 (`graph-operations-first-slice` #135, review)
**Status:** OPEN
**Done:** —

**What was seen.** At least three readers match `HAS_ELEMENT` to `(e:NostrEvent|ListItem)`: `/api/concept-graph/summaries`, the concept counts in
`ui/src/utils/conceptCounts.js`, and `src/api/brain/index.js`. A concept header with no event has neither label, so *irish setter* should be missing
from *dog breed*'s count there, and a promoted element drops out. `graph list-elements` and the Explorer count both. Found by reading and by
running the summaries' match on a test graph, not on an instance.

**Fix shape.** Match any `TapestryNode`; `src/api/brain/index.js` also asks for `kind = 39999`, which has to go too. More readers use the same
match, `ui/src/pages/concepts/ConceptList.jsx` and `src/api/normalize/index.js` among them, so search for it first. The first two are held equal by `test/summaries-element-count.test.js`, so they change together.

**Pointer:** `src/api/concept-graph/index.js:61`; review of #135, non-blocking 2.
