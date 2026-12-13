# Test Plan — Story 3: The page that cannot read the graph, and every part's three states

**Story:** `engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0002-graph-failure-page-and-three-states.md`

## Suites

1. **`test/tapestry-explorer-three-states-lib.test.js` (stack-free)**
   - `TSL1`: Verifies `X30`, `X31`, `X32`, `X34`, `X48`, and `AN10` verbatim against `product-team/guides/tapestry-explorer-design-words.md`, plus `WORDS.X33` and `SHOW_DETAILS`.
   - `TSL2`: `classifyFailure` & `isGraphFailure` across `408`/`504`/timeout errors, `0`/`502`/`503`/Neo4j/connection errors, and generic `500` part errors.
   - `TSL3`: `sanitizeFailureDetail` strips URLs, IPv4/hostnames/ports, Unix/Windows paths, Nostr bech32 identifiers, UUIDs, and hex keys while keeping safe text or falling back cleanly.
   - `TSL4`: `ui/vite.config.js` declares `@tapestry/explorerFailure` in both `resolve.alias` and `build.commonjsOptions.include`.

2. **`test/tapestry-explorer-three-states.test.js` (rendered UI via `test/helpers/jsxRender.js`)**
   - `TS1`: P15 whole-page graph-unreachable (`503` / network error) across Concepts, Nodes, Picture, Concept, Word, and Relationship pages keeps top bar/context row, renders `role="alert"` `<h1>` `X30`, `X31`, `X32`, `"Try again"` (`X33`), `"Show details"` (`AN10`), redacts secrets in details, and recovers on retry.
   - `TS2`: Timeout (`504` / `408`) shows `X30` + `X34` (`"The graph took too long to answer. Try again."`) + `"Try again"` + `"Show details"`.
   - `TS3`: Role check (`X21`, `X212`), mid-visit sign-out (`X29`, `X28`), and whole-page reading `<h1>` inside `role="status"` (`X85[3]`) on Concept, Word, and Relationship pages.
   - `TS4`: Stored JSON `Compared` renders `X48` when Neo4j or LMDB place read fails, and recovers after retry.
   - `TS5`: Part isolation & retained rows (`X35`, `X40`/`X43`, `X45` + `"Open {table}"`, `X42`).
   - `TS6`: Empty states (`L16`, `L17`, `X80` + `"Clear the filter"`, `P14` `X49`–`X51`).

3. **Existing & cross-cutting checks**
   - Updated `test/tapestry-explorer-wiring.test.js` (`ALIASED_MODULES`) & `test/tapestry-explorer-stored-json.test.js` (`SP7` checks `X48`).
   - Registered in `test/registry.js`; all `test/tapestry-explorer-*.test.js`, `stack-free-npm-test.test.js`, `ui` build, and `harness-lint` pass.
