# Test plan: Links by key in a word

**Story:** `engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0004-links-by-key-in-a-word.md`

Every string asserted comes verbatim from `product-team/guides/tapestry-explorer-design-words.md` at run time (`AN9`, `X33`, `X41`, `X43`, `X142`–`X145`). Stack-free against `cypherGraphFake.js`, `graphFake.js`, and `jsxRender.js`.

## 1. Backend catalog reads

### `test/operations/graph/list-node-fields.test.js` (`LF11`, extending `LF1`–`LF10`)
- **`ANSWER_KEYS`** includes `enumerated`.
- **`LF11`:** Given a concept whose primary property holds top-level property `glossaryTerms` pointed to by `ENUMERATES` from a concept's `:Superset`, `enumerated` lists `{ concept, field: 'glossaryTerms', source: { tapestryKey, name } }` sorted deterministically; when `ENUMERATES` runs to a `:JSONSchema` node or from a plain `:Set` (not `:Superset`), it is NOT listed.

### `test/operations/graph/list-node-links.test.js` (`LL1`–`LL8`)
- **`LL1`:** Listed for `owner-and-admins` as `GET /api/tapestry/graph/list-node-links` with `{ node, pov }` inputs; 401 visitor, 403 stranger, admin parity with owner; CLI `graph list-node-links` parity (`0` / `1`).
- **`LL2`:** Refusals for missing/malformed `node`, unknown node, `GraphChange`, invalid/unknown `pov`, unknown input.
- **`LL3`:** Walks all `sections` (`word`, `conceptHeader`, and concept keys) extracting whole-value links (`tapestry:<uuid>` single string or inside arrays), markdown inline links (`[w](tapestry:<uuid>)` & `<tapestry:<uuid>>`), reference links (`[w][r]` / `[r]: tapestry:<uuid>`), and autolinks (`<tapestry:<uuid>>`), ignoring links inside inline code spans and fenced code blocks. Returns empty `targets: []` when unlinked.
- **`LL4`:** Existing word target returns `{ tapestryKey, exists: true, name, workedOutName: null, concepts }`; unnamed tag node / placeholder returns `name: null` and `workedOutName` (`W7`); missing node returns `{ tapestryKey, exists: false, name: null, workedOutName: null, concepts: [] }`.
- **`LL5`:** Target `concepts` are deduplicated, sorted concept keys reaching the target node through class threads; loops prune cleanly; respects `pov=everyone` vs `pov=owner` trust filtering on target membership.
- **`LL6`:** Targets are ordered deterministically by `tapestryKey`.
- **`LL7`:** Read-only (store and graph untouched), validates against declared result schema, holds no 64-char hex literals.
- **`LL8`:** Listed in `docs/GRAPH_OPERATIONS_CATALOG.md` (`93 operations`, `Graph reads (29)`) and `clients/cli/skill/SKILL.md`.

## 2. Shared pure library (`test/tapestry-explorer-links-lib.test.js`, `EL1`–`EL8`)
- **`EL1`:** Plain CJS with zero `require` and zero `import`.
- **`EL2`:** `explorerWords.js` holds `AN9`, `X41`, `X142`–`X145` verbatim from `tapestry-explorer-design-words.md` and `FILLS.linkNames`.
- **`EL3`:** `parseValueLink` matches whole `tapestry:<uuid>` (case-insensitive hex normalized lowercase), rejecting prefixed/suffixed strings or non-UUIDs.
- **`EL4`:** `parseTextLinks` parses inline links, angle-bracket destinations, reference links, and autolinks (`words: null` falls back to target name/key), leaving inline code spans and fenced code blocks untouched.
- **`EL5`:** `keysInFields` collects sorted distinct keys from string values, array items, and text links across displayed rows.
- **`EL6`:** `accessibleName` returns `null` when `words.trim().toLowerCase() === targetName.trim().toLowerCase()`, and fills `AN9` otherwise.
- **`EL7`:** `enumeratedSource` finds `{ tapestryKey, name }` by `(concept, field)` and returns `null` otherwise.
- **`EL8`:** `captionForValue` and `linksOutcome` cover reading (`null`, never `X144`), failed (`null`), missing target (`X144`), plain text in enumerated field (`X142`), outside target (`X143`), valid element (`null`).

## 3. UI & wiring (`test/tapestry-explorer-links.test.js`, `LP1`–`LP10`)
- **`LP1` (`R3-WordLinkValues`):** Valid link-as-value (`glossaryTerms`) renders `Observer` link with no caption; clicking opens `/explorer/node/:key` and appends step to trail (no `from=`); unnamed existing target renders mono `8chars…` link.
- **`LP2` (`R3-WordLinksText`):** Inline link renders link's own words, sets `AN9` `aria-label` (`"World: The Loop Count"`), omits redundant `aria-label` when words equal target name (case-insensitive), shows floating hint (`role="tooltip"`) on hover/focus, and dismisses hint on `Escape`.
- **`LP3` (Missing links `X144`):** Dead value link shows mono `8chars…` plain text + `X144`; dead text link shows own words as plain text + `X144`.
- **`LP4` (`X142` & `X143`):** Plain text in superset-enumerated field shows `X142` (bold concept name); outside-concept target shows `X143`; valid element shows no caption; non-superset (`list-node-fields.enumerated` empty) shows no `X142`/`X143`.
- **`LP5` (Marks & tier unchanged):** Captions do not change `"Validation nodes"` marks or `TL1`–`TL7`.
- **`LP6` (`B34` reading state `X145`):** While `list-node-links` is in flight, value links render clickable `"{8chars}… reading the name…"`, text links remain clickable with `X145` hint on hover/focus, and `X144` never appears.
- **`LP7` (`B34` failure state `X41`, `X43`, `X33`):** Failed `list-node-links` keeps fields visible, value link shows clickable `"name not read"` (`X41`), renders alert strip `"The Explorer could not read the linked names."` (`X43`) + `"Try again"` (`X33`), and retry repeats ONLY `list-node-links`.
- **`LP8` (Auth forwarding):** `401` / `403` on `list-node-links` forwards to `onReadStatus`.
- **`LP9` (No-op without links):** Word whose displayed fields hold zero `tapestry:` links sends zero `list-node-links` requests.
- **`LP10` (Source boundaries):** `WordFields.jsx` reads via `readAll.js`, links via `useTrailLinks`, `explorer.css` uses tokens only and zero motion.
