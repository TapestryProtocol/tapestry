# Test Plan — Story 5: Advanced, "Stored JSON"

**Story:** `engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md`

## Suites

1. **`test/operations/graph/describe-stored-json.test.js` (stack-free via `graphFake.js` + temporary `TAPESTRY_LMDB_PATH`)**
   - `SJ1`: `place: 'all'` (default) validates response against result JSON schema via `Ajv`, asserts read-only (`{ nodes, rels }` unchanged), checks node facts & sorted `validationNodes`.
   - `SJ2`: `place: 'json-tags'` handles 0 tags (`[]`), 1 tag (`holds: 'json'` with strict schema checks e.g. missing `graphContext`), 2+ tags ordered by `tapestryKey`, and invalid JSON tag (`holds: 'non-json'`, empty checks).
   - `SJ3`: `place: 'tapestry-value'` handles `equalsName: true` when matching node `name`, `equalsName: false` for arbitrary non-JSON text, `holds: 'json'` with strict schema checks, and `holds: 'nothing'` when absent.
   - `SJ4`: `place: 'tapestry-json'` reads LMDB entry (`holds: 'json'`, formatted text, `builtAt`, strict checks), built-but-missing LMDB entry (`holds: 'nothing'`, `builtAt` preserved), never-built missing LMDB entry (`holds: 'nothing'`, `builtAt: null`), and unreadable/non-object LMDB bytes (`holds: 'non-json'`).
   - `SJ5`: Storage isolation: `place: 'json-tags'` and `place: 'tapestry-value'` succeed even when `TAPESTRY_LMDB_PATH` points to an unusable path; `place: 'tapestry-json'` rejects when LMDB fails; `~/.tapestry/lmdb` is never created or touched.
   - `SJ6`: `unknown-node` (404) for missing key or change entry; `invalid-input` (400) for malformed key.

2. **`test/tapestry-explorer-stored-json-lib.test.js` (stack-free)**
   - `SL1`: Verbatim design words check against `product-team/guides/tapestry-explorer-design-words.md` for `RA1`–`RA15`, `AN8`, `L7`, `L15`, `X46`, `X47`, `X205`–`X211`.
   - `SL2`: `diffJson` & `deepEqual`: identical objects with reordered keys (`[]`), missing object keys (`set: false`), nested paths (`a.b.c`), arrays with differing order/lengths (`items[0]`, `items[2]`), type mismatches (`1` vs `"1"`, `null` vs absent).
   - `SL3`: `storedBuildLine` covers `RA10`, `RA11`, `RA12` with UTC `"16 Nov 2026, 07:23 UTC"` format.
   - `SL4`: `storedPlaceName` covers 1 tag (`X205[0]`), 2 tags (`X206[0..1]`), and 3+ tags.
   - `SL5`: `storedReasonsOf` converts root missing `graphContext` (`RS3`) to `RA4` while preserving all other reasons from `explorerWord.reasonsOf`.
   - `SL6`: `comparedPairsOf` covers 0 places (`RA14[0] + RA14[2]`), 1 place (`RA14[0] + RA14[1]`), multiple equal/differing pairs (`RA13`, `X208`, `RA15` form 0 and form 1), and `viewerLines` splits CRLF/LF cleanly without truncation.

3. **`test/tapestry-explorer-stored-json.test.js` (rendered UI via `test/helpers/jsxRender.js`)**
   - `SP1`: Navigation from word Advanced tab `"Stored JSON"` to `?advanced=stored` (`aria-current="page"`), preserved trail and `from`, `"Back to {name}"`, and non-word fallback to `"Neo4j properties"` without tab row.
   - `SP2`: `R3-StoredToday` layout (`tapestryKey` + Copy, `RA1`, json tag `RA4` failure, `tapestryValue` `RA3` + `RA5`, `Tapestry JSON` `RA12` + `RA6`, `Compared` `RA14[0] + RA14[1]`).
   - `SP3`: `R3-StoredBuilt` & `R3-StoredThree` comparisons, `Not set` (`X83`), `RA15` forms 0 and 1, and >20 differences capped at 20 with `"Show all {n}"` toggle.
   - `SP4`: `R3-StoredBuiltGone` (`RA11`) and `R3-StoredInvalid` (non-JSON without `RA3`).
   - `SP5`: `R3-StoredTwoTags` (`json tag node 1 of 2`, `json tag node 2 of 2`, `"json tag node 1 and json tag node 2"` `Compared · strictly equal`).
   - `SP6`: Read-only viewer (`"View"`/`"Hide"`, `AN8`, `L7` region, `aria-hidden` line numbers, full lines, `.explorer-stored-card-open` class, URL unchanged; no button when holding nothing).
   - `SP7`: Independent loading skeletons (`L15`, `X210`) and independent Neo4j (`X47`) / LMDB (`X46`) failure panels with `X211` and targeted `"Try again"` recovery, plus `401`/`403` gate handling.

4. **Updated existing suites**
   - `test/tapestry-explorer-wiring.test.js` (`ADDRESSES`), `test/tapestry-explorer-advanced-lib.test.js` (`AL2`, `AL3`), `test/tapestry-explorer-advanced.test.js` (`AP3`).
   - Registered in `test/registry.js` plus full `operations.test.js`, `tapestry-explorer-tokens.test.js`, `loops-sweep.test.js`, `stack-free-npm-test.test.js`, `harness-lint`, and `ui` production build.
