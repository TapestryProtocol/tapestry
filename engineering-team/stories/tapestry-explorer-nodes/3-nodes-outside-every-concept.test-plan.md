# Test Plan: Nodes outside every concept

**Story:** `engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0003-nodes-outside-every-concept.md`

## Stack-free unit tests (`test/tapestry-explorer-outside-lib.test.js`)

- **ONL1:** `src/lib/explorerWords.js` holds `K4`, `K27`, `NW8`, `X101`, `X178`, `X242` verbatim against `product-team/guides/tapestry-explorer-design-words.md`.
- **ONL2:** `src/lib/explorerNonWord.js` includes `'outside'` in `NON_WORD_KINDS` (`isNonWordKind('outside') === true`), returns `{ kindId: 'K27', sentenceIds: ['NW8'] }` from `nonWordMeta`, and returns `null` from `relationshipQuery('outside')`.

## Stack-free operation tests (`test/operations/graph/describe-non-word.test.js`)

- **DNW6 (extended):**
  - Outside `ConceptHeader` (no superset): `kind === 'outside'`, `outside: { isHeader: true, names: { singular, plural }, description }`.
  - Outside non-header item with a `description` tag: `kind === 'outside'`, `outside: { isHeader: false, names: null, description }`.
  - Outside non-header item without a `description` tag: `kind === 'outside'`, `outside: { isHeader: false, names: null, description: null }`.

## Stack-free UI tests (`test/tapestry-explorer-outside.test.js`)

- **ONP1:** Concepts table links both a concept with a superset and a same-named concept header with no superset to distinct `/explorer/concept/{key}` addresses, revealing no author.
- **ONP2:** No-superset concept header page opens with `K4`, title (`X84` when nameless), `X100`, `X101`, two tabs `X178` (`Overview`, `Relationships`), Overview rows `Names` and `Description` (`X83` when absent), plain-text `0 sets` / `0 properties` / `0 elements` (no links), and `X242` (`"Open the concept header as a node"`), firing zero `counts` / `placement` / `list-tapestries` reads.
- **ONP3:** Sub-tab paths (`/sets`, `/elements`, `/properties`, `/core`) on a no-superset header redirect to `Overview` without fetching tab data; `/relationships` opens `WordRelationshipsView` (`list-node-relationships`, B26).
- **ONP4:** Clicking `X242` navigates to `/explorer/node/{key}` and renders the outside-every-concept node page (`K27`, title, no redundant `X84` caption, `NW8`, `X126` tabs with plain-text `Advanced`, `Names` + `Description` with `X83` fallback, zero mark / tier line / switch, zero `check-node` or `list-node-fields` calls).
- **ONP5:** Non-header outside nodes render `K27`, `NW8`, `Name` (`X127[0]`) and `Description` (`X127[1]`) with `X83` fallback, plus `Relationships` via `list-node-relationships` (showing `X139`/`X140` or `X141`).
- **ONP6:** Nodes table displays `"outside every concept"` (`X169`) and links its Name cell to `/explorer/node/{key}` without `?route=`, yielding trail `Whole graph › Nodes › {name}`.
- **ONP7:** Loading (`X85`), failure (`X43` + `Try again`), and 401/403 status forwarding on both no-superset concept page and outside node page.
- **ONP8:** Dark-mode selector rule (`!/.dark\s+\.explorer/.test(css)`).

## Updated pre-story-16 guards in existing suites

- `test/tapestry-explorer-table.test.js` (`CT20`): no-superset rows link Name cell to concept Overview.
- `test/tapestry-explorer-concept.test.js` (`CG4`): no-superset header renders P6/B30 instead of `NotFound`, redirects non-Overview/Relationships tabs.
- `test/tapestry-explorer-nodes.test.js` (`NP7`): `outside` rows link to `/explorer/node/{key}` with no `from` and no `route`.
- `test/tapestry-explorer-word-relationships.test.js` (`WRP4`): `outside` neighbors link to `/explorer/node/{key}` through `useTrailLinks`.
- `test/tapestry-explorer-word.test.js` (`WP3`): `outside` node renders P10/B20 outside-every-concept page (no marks, no tier line, no switch, no `?from=` rewrite).
- `test/tapestry-explorer-fields.test.js` (`WF16`): `outside` node sends zero `fields` read and shows no tier line and no `X128`.
- `test/tapestry-explorer-non-word-lib.test.js` (`NWL3`) & `test/tapestry-explorer-non-word.test.js` (`NWP8`): `outside` included in `NON_WORD_KINDS` and renders P10/B20 page.
