# ADR 0004: Links by key in a word: batched target resolution, superset enumeration metadata, pure link parsing, and hover/focus hints

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.md`

## Context

Story 4 of `tapestry-explorer-connections` (queue story 10) teaches the word page's "Fields" card (`ui/src/pages/explorer/WordFields.jsx`) to resolve `tapestry:<tapestryKey>` references (`B12`, `PRD §5.11`, `D35`, `D40`), both as whole field values / list items and embedded inside Markdown prose (`inline`, `reference`, and `autolink` links outside code spans/blocks).

The story requires:
1. **Whole-value links (`AC1`):** Any string or list item matching `tapestry:<uuid>` renders its target node's name (or worked-out name if unnamed, or cut 8-char mono key) as a router link to `/explorer/node/:key` adding a trail step (no `from=`, opening from its most specific concept).
2. **In-text links (`AC2`, `AN9`):** Markdown `tapestry:<uuid>` links show their own `words` as links, carry `aria-label` `"{words}: {name}"` (`AN9`, omitted when `words` equals `name` case/whitespace-insensitively), and reveal a token-styled hint with the target name on pointer hover or keyboard focus (`Escape` dismisses).
3. **Missing targets (`AC3`, `X144`):** Once the target resolution read answers cleanly and reports `exists: false`, the value renders as plain text (`8chars…` in mono for values, `words` for prose) under `"Names a node this graph does not hold."` (`X144`).
4. **Enumerated field metadata (`AC4`, `X142`, `X143`):** When a Tier 2 property receives `ENUMERATES` from a concept's `:Superset` (and never from a plain `:Set` or targeting a `:JSONSchema`), plain-text values carry `X142`, links pointing outside `{concept}` carry `X143`, and valid element links carry no caption.
5. **Independence & designed states (`AC5`, `AC6`, `B34`):** Captions leave marks and tier untouched. Words without `tapestry:` links issue zero additional reads (`WordFields` and existing suites stay completely unaffected). Unresolved links stay links showing `X145` while reading, `"name not read"` (`X41`) with a `FailurePanel` alert strip (`X43` + `X33` `"Try again"`) on failure, and `401`/`403` forward to `onReadStatus`.

### Codebase constraints

- **Existing link & enumeration helpers:** `src/lib/markdownLinks.js` exports CommonMark `findLinks(text)` via `micromark` (identifying inline, reference, and autolink links while ignoring code spans and fenced code blocks). `src/operations/catalog/graph/_enumerations.js` models `ENUMERATES` starting at `:Superset` into top-level property nodes.
- **Word page read separation (`WordFields.jsx`):** `list-node-fields` already reads the word's `sections` (`word`, `conceptHeader`, and each concept's key) and `schemas`. Adding `enumerated` metadata there avoids an extra per-concept round trip; putting batched target resolution into a dedicated `graph list-node-links` endpoint avoids penalizing words that have no `tapestry:` references.
- **Explorer boundaries:** Pure browser logic lives in plain CJS under `src/lib/explorer*.js` with zero `require`/`import`, aliased in `ui/vite.config.js`. UI network calls go strictly through `readAll.js` with `pov=everyone`. All strings come verbatim from `src/lib/explorerWords.js`. CSS uses tokens under `.explorer` with zero motion.

## Decision

1. **Extend `graph list-node-fields` with `enumerated` and add `GET /api/tapestry/graph/list-node-links`:**
   - **`src/operations/catalog/graph/list-node-fields.js`:** Add required top-level `enumerated` array of `{ concept, field, source: { tapestryKey, name } }` sorted by `(concept, field, source.tapestryKey)` covering every top-level property node (`IS_A_PROPERTY_OF` directly on a concept's primary property) that has an incoming `ENUMERATES` edge from a `:Superset` initialized by a source concept (`ConceptHeader|ListHeader`). Edges to `:JSONSchema` or starting from non-superset `:Set` nodes are excluded.
   - **`src/operations/catalog/graph/list-node-links.js` (`GET /api/tapestry/graph/list-node-links`):** Accepts `node` (required `KEY_PATTERN`) and `pov` (`R.POV_INPUT`). Reads `wordOf(read, key, { keys: true, schemas: true, json: true })`, extracts `sectionsOf(storedJsonOf(key), concepts)`, walks strings inside `sections` (detecting whole-string `tapestry:<uuid>` values and running `markdownLinks.findLinks` on strings containing `'tapestry:'`) to collect distinct target keys, and executes one batched read across those keys for: `exists`, `name` (`coalesce(n.tapestryValue, n.name)`), `workedOutName` (tag node / placeholder W7 label when unnamed), and `concepts` (concept `tapestryKey`s reaching `n` under `pov`, using `WITH DISTINCT` loop pruning). Returns `{ node, pov, targets }` ordered by `tapestryKey`. Access: `owner-and-admins`; updates `docs/GRAPH_OPERATIONS_CATALOG.md` (`93 operations`, `Graph reads (29)`) and `clients/cli/skill/SKILL.md`.

2. **Add pure CommonJS module `src/lib/explorerLinks.js` (aliased `@tapestry/explorerLinks`):**
   - Zero `require` and zero `import`.
   - Implements deterministic pure helpers:
     - `parseValueLink(text)`: matches whole-string `/^tapestry:([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/` -> `{ key }` (lowercased) or `null`.
     - `parseTextLinks(text)`: parses inline `[words](tapestry:<uuid>)` (with optional `<>` angle brackets), reference `[words][id]` / `[id]: tapestry:<uuid>` definitions, and autolinks `<tapestry:<uuid>>`, while preserving literal content inside inline backtick code spans and fenced code blocks.
     - `keysInFields(fields)`: extracts all distinct target UUIDs referenced in displayed `fields.rows`.
     - `accessibleName(words, targetName, WORDS)`: returns `null` if trimmed case-insensitive `words === targetName`, otherwise fills `WORDS.AN9`.
     - `enumeratedSource(enumerated, conceptKey, fieldName)`: looks up matching `source` from `list-node-fields.enumerated`.
     - `captionForValue({ item, target, linkState, source })` & `linksOutcome(status, body)`: computes `X142`, `X143`, `X144`, or `null` while ensuring `X144` is never shown during `'reading'` or `'failed'`.

3. **Add verbatim copy to `src/lib/explorerWords.js`:**
   - `AN9`: `'{words}: {name}'`
   - `X41`: `'name not read'`
   - `X142`: `'Plain text. It links to no element of the concept **{concept}**.'`
   - `X143`: `'This node is not an element of the concept **{concept}**.'`
   - `X144`: `'Names a node this graph does not hold.'`
   - `X145`: `'{8 characters}… reading the name…'`
   - `FILLS.linkNames`: `'the linked names'`

4. **Render links, captions, and hover/focus hints in `WordFields.jsx`:**
   - Only trigger `readAnswer('/api/tapestry/graph/list-node-links', { node: nodeKey, pov: 'everyone' })` after `list-node-fields` resolves with `keysInFields(fields).length > 0`.
   - Render value links, list links, and inline text links via `useTrailLinks().link({ node: key }, { name })` (preserving the route and omitting `from=`), with a hover/focus + `Escape`-dismissible floating hint (`role="tooltip"`, `--z-hint: 60`, `--panel-w: 320px`, zero motion) and `FailurePanel strip` on failed `list-node-links` read.

## Consequences

- Existing words with zero `tapestry:` links perform zero additional API requests, leaving all existing `WordFields` and `WordPage` tests intact.
- `list-node-fields` gains one required array property (`enumerated`), so its schema, docs, and existing `list-node-fields.test.js` contract update in lockstep.
- `WordPage` links followed from field values naturally append onto the reader's trail (`B13` rule (b)/(f)) without altering validation marks or tiers.
