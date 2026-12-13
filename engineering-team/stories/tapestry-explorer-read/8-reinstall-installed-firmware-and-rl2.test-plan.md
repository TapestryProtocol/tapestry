# Test Plan: Story 8 — Owner-only firmware reinstall control and Explorer line RL2

**Story:** `engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0008-reinstall-installed-firmware-and-rl2.md`

## Suites

1. `test/firmware-reinstall-control.test.js` (registered in `test/registry.js`):
   - `FR1`: Owner + `installed: true` + `carriedVersion: '1.0.0'` + `constraintsReady: true` renders `"Reinstall Firmware"`, opens `role="alert"` confirmation naming what reinstall rebuilds/preserves, and `"Cancel"` sends zero `POST /api/firmware/install` requests.
   - `FR2`: Confirming reinstall calls `POST /api/firmware/install`, shows `"✅ Firmware reinstalled!"` with pass1/pass2 counts, and refreshes `install-status`, `manifest`, and `versions`.
   - `FR3`: Failed `POST /api/firmware/install` renders the error banner and keeps the UI usable.
   - `FR4`: Non-owners (`admin`, `customer`, unauthenticated) see no `"Reinstall Firmware"` or `"Install Firmware"` button, see `"Only the instance owner can reinstall firmware."` once auth loads, and `src/middleware/routeAccess.js` keeps `'POST /api/firmware/install': OWNER_ONLY_ACTION`.
   - `FR5`: Owner with `carriedVersion: null` sees disabled `"Reinstall Firmware"` with `"This instance carries no firmware files to reinstall."`; owner with `!constraintsReady` sees disabled button with Neo4j constraints warning.

2. `test/tapestry-explorer-rl2.test.js` (registered in `test/registry.js`):
   - `RL2-1`: `WORDS.RL2` matches row `RL2` of `product-team/guides/tapestry-explorer-design-words.md` verbatim.
   - `RL2-2`: `carriedWordSchema()` in `src/api/firmware/carried.js` reads `concepts/word/json-schema.json` when present and returns `null` when absent or invalid.
   - `RL2-3`: `_check.js`'s `checkOf` sets `olderWordSchema: true` when `concept.key === 'word'`, `const`/`enum` fails on `word.wordTypes` (or `word.wordTypes.*`), and carried firmware's `word` JSON Schema has no `const`/`enum` finding on `word.wordTypes`; sets `olderWordSchema: false` for other concepts, non-failing checks, non-`wordTypes` failures, absent carried firmware (`TAPESTRY_FIRMWARE_DIR` empty), or when carried firmware schema also fails `word.wordTypes`.
   - `RL2-4`: `explorerWord.js` (`reasonsOf`, `lineOf`, `linesOf`, `titleFail`) maps `olderWordSchema: true` `RS6` findings on `word.wordTypes` to `'RL2'` (deduplicated once under the last matching reason, `'RL6'` for other findings, `'RL6'` when `olderWordSchema` is false/absent).
   - `RL2-5`: Mounted `WordPage`, `ValidationNodes`, and `MarkCell` render `RL2` with `<strong>word</strong>` (no literal `**word**`) under the title, in the `word` validation row, and in expanded `MarkCell`, while falling back to `RL6` when `olderWordSchema` is false.

3. **Updated existing guards:**
   - `test/tapestry-explorer-word-lib.test.js` (`WL20`): allow `RL2` in `WORDS` now that Story 8 ships it.
   - `test/operations/graph/check-node.test.js` and `test/operations/graph/check-elements.test.js` (`CHECK_KEYS`): include `'olderWordSchema'`.
   - `test/helpers/wordGraph.js`: add `olderWordSchema` to `check` helper (`false` by default, `true` on `dog-header`, `record`, and `newcomer`'s `word-schema` checks).
