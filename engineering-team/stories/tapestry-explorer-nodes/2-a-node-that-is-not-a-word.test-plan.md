# Test plan: Story 2 — A node that is not a word

**Story:** `engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0002-a-node-that-is-not-a-word.md`

## Approach

Stack-free unit, operation-harness, and JSX-render suites (no live Neo4j or Docker stack):

1. `test/operations/graph/describe-non-word.test.js` (`DNW1`–`DNW8`): verifies `graph describe-non-word` through `operationsHarness` (`engine: 'cypher'`) across tag nodes (`json` and non-json), change entries, person nodes, placeholders, words, outside-every-concept nodes, `404 unknown-node`, `400 invalid-input` / `unknown-pov`, worked-out-name parity with `list-nodes`, and `docs/GRAPH_OPERATIONS_CATALOG.md` + `clients/cli/skill/SKILL.md` presence.
2. `test/operations/graph/lookup-nodes.test.js` (`LN1`–`LN6`): verifies `graph lookup-nodes` batched lookup, deduplication preserving input order, `exists: false` for missing keys and `:GraphChange` keys, worked-out names for non-words, `pov` filtering, refusal validation (`nodes` minItems/pattern, `unknown-pov`), and catalog/skill registration.
3. `test/tapestry-explorer-non-word-lib.test.js` (`NWL1`–`NWL7`): verifies `src/lib/explorerWords.js` verbatim words (`K21`–`K24`, `NW1`–`NW7`, `X162`–`X167`, `FILLS.thisNode`, `FILLS.touchedNodes`, `FILLS.nodeRelationships`) dynamically against `product-team/guides/tapestry-explorer-design-words.md`, plus pure CommonJS `src/lib/explorerNonWord.js` behavior (300-char value preview, `Who` role mapping, 8-char key/address truncation, change row formatting, and relationship query descriptors).
4. `test/tapestry-explorer-non-word.test.js` (`NWP1`–`NWP10`): renders `explorerRoutes` in Node via `test/helpers/jsxRender.js` covering:
   - Tag node page (`json` with `NW1` + `NW2`, non-json with `NW1` alone, 300-char preview + `Show all` / `Show less`, `Belongs to` trail link, `HAS_TAG` incoming Relationships tab)
   - Change entry page (`K22`, `NW3`, standalone plain-text `Advanced` with no tab row, `When`/`Who`/`Operation`/`Nodes it touched`/`What changed` table, `X145` loading, `X41` + `X43` retry failure strip, `X165` missing node plain text, `/relationships` redirect back to Overview)
   - Person node page (`K23`, `NW4`, `X166` 8-char pubkey + `NW7`, no person name anywhere, `FOLLOWS` Relationships tab with cursor pagination)
   - Placeholder page (`K24`, `NW5`, `Stands for` address cut to 8 chars, `Why it is here` `NW6` linking to concept header, `REFERENCES` incoming Relationships tab)
   - Word/outside/unknown dispatch, loading (`X85`), failure (`X43` + `Try again`), 401/403 forwarding, empty/error relationship states, trail (`Whole graph › Nodes › {workedOutName}`), and boundary checks (`explorer.css` dark mode selector rule, zero raw strings).
5. Guard updates:
   - `test/operations/catalog-counts.test.js` (`GUARDED` adds `describe-non-word`, `lookup-nodes`)
   - `test/operations/graph/loops-sweep.test.js` (`_walk.js.ops` + `sw38`)
   - `test/tapestry-explorer-wiring.test.js` (`ALIASED_MODULES` + `ADDRESSES`)
   - `test/tapestry-explorer-nodes.test.js` (`NP7` expects links for non-word Story 15 kinds; `outside` stays plain text)
   - `test/tapestry-explorer-word-relationships.test.js` (`WRP4` expects trail links for Story 15 kinds; `outside` stays plain text)
   - `test/tapestry-explorer-word.test.js` and `test/tapestry-explorer-fields.test.js` (`defaultAnswer` handles `describeNonWord` so `WP3`/`WF16` keep covering `outside` and unknown keys)
   - `test/registry.js` registers the two new Explorer suites.
