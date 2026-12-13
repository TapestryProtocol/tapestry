# Review: Story 8 — Owner-only firmware reinstall control and Explorer line RL2

**Story:** `engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0008-reinstall-installed-firmware-and-rl2.md`
**Test Plan:** `engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.test-plan.md`

## Summary of Audit

1. **Owner-only firmware reinstall control (`ui/src/pages/settings/FirmwareExplorer.jsx`):**
   - `InstallStatusBanner` gates both install and reinstall strictly on `user?.classification === 'owner'` via `useAuth()`.
   - When `installStatus.installed` is true and `isOwner` is true, `"Reinstall Firmware"` opens an inline `role="alert"` confirmation explaining what reinstalling rebuilds (firmware concepts, relationship types, installed-firmware list) and preserves (user-created concepts and elements), with `"Confirm reinstall"` and `"Cancel"`.
   - Confirming posts to `POST /api/firmware/install` (kept `OWNER_ONLY_ACTION` in `src/middleware/routeAccess.js`), displays `"✅ Firmware reinstalled!"` with pass1/pass2 counts, and refreshes `install-status`, `manifest`, and `versions`.
   - Non-owners (including admins) see `"Only the instance owner can reinstall firmware."` once auth loads and have no active install or reinstall button. Missing carried firmware files (`carriedVersion == null`) or `!constraintsReady` disables the control with a clear notice.
2. **Explorer `RL2` (`src/api/firmware/carried.js`, `src/operations/catalog/graph/_check.js`, `src/lib/explorerWords.js`, `src/lib/explorerWord.js`, `WordPage.jsx`, `ValidationNodes.jsx`, `MarkCell.jsx`):**
   - `carriedWordSchema()` stays inside `src/api/firmware/carried.js` (honoring `firmware-files-readers.test.js`), returning `null` safely when no firmware files are carried.
   - `_check.js` computes `olderWordSchema` (required boolean on `CHECK`) when `concept.key === 'word'` fails with a `const`/`enum` finding on `word.wordTypes` and the carried firmware `word` JSON Schema does not produce that finding on the same `stored.json` (`false` otherwise or when no firmware files are carried).
   - `explorerWords.js` holds `RL2` verbatim from `product-team/guides/tapestry-explorer-design-words.md`; `explorerWord.js` attaches `olderWordSchema: true` only on qualifying `RS6` reasons and resolves `lineOf` to `'RL2'`; `WordPage.jsx`, `ValidationNodes.jsx`, and `MarkCell.jsx` render reason lines via `<Sentence of={sentenceOf({ id: line, fills: {} }, WORDS)} />` so `**word**` renders as `<strong>word</strong>`.
3. **Ledger closure & protected paths:**
   - `ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md` is marked `DONE`.
   - Protected paths (`src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js`) were not modified.

## Verification

- `test/firmware-reinstall-control.test.js`: 5 passed, 0 failed
- `test/tapestry-explorer-rl2.test.js`: 5 passed, 0 failed
- `test/operations/graph/check-node.test.js`: 22 passed, 0 failed
- `test/operations/graph/check-elements.test.js`: 15 passed, 0 failed
- `test/operations/firmware-files-readers.test.js`, `firmware-reading-docs.test.js`, `firmware-routes-read-graph.test.js`, `firmware-install-leaves-a-list.test.js`, `catalog-counts.test.js`, `help-matches-answers.test.js`, `reads.test.js`: all passed
- `test/tapestry-per-concept-detail-views.test.js`, `firmware-concept-elements-sets.test.js`, `default-deny-mutations.test.js`, and all `test/tapestry-explorer-*.test.js` suites: all passed
- `test/stack-free-npm-test.test.js`: 6 passed, 0 failed, 1 skipped (`G2` offline live-stack check)
- `npm --prefix ui run build`: clean build
- `bash scripts/harness-lint.sh`: 0 violations

**Verdict: PASS**
