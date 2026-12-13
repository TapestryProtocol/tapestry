# ADR 0008: Owner-only firmware reinstall control and Explorer line RL2

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.md`

## Context

Under PRD D57, when a word fails a JSON Schema of the concept **word** on `word.wordTypes` because the instance's `word` JSON Schema is older than firmware's (holding the legacy 47-type allowed list and `if`/`then` pairs), the Tapestry Explorer displays line `RL2`:

> "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it."

Where the Explorer cannot tell, `RL6` serves. Because Settings → Firmware previously hid the install button whenever `installStatus.installed` was true, Story 5 deferred `RL2` until an owner-only reinstall control shipped (`ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`).

## Decision

### Decision 1: Owner-only reinstall control in `FirmwareExplorer.jsx`

`InstallStatusBanner` in `ui/src/pages/settings/FirmwareExplorer.jsx` reads `useAuth()` (`user?.classification === 'owner'` and `authLoading`):
- When `installStatus.installed` is true and `isOwner` is true, it renders a `"Reinstall Firmware"` button (disabled when `installing`, `!constraintsReady`, or `!installStatus?.carriedVersion`).
- Clicking `"Reinstall Firmware"` opens an inline `<div role="alert">` confirmation naming what a reinstall rebuilds (firmware concepts, relationship types, and the installed-firmware list) and what it preserves (user-created concepts and elements), with `"Confirm reinstall"` and `"Cancel"`.
- Confirming calls `installFirmware()` (`POST /api/firmware/install`), which is already gated server-side by `OWNER_ONLY_ACTION` in `src/middleware/routeAccess.js`, then refreshes `fetchInstallStatus()`, `fetchFirmwareManifest()`, and `fetchFirmwareVersions()`.
- Non-owners (including admins) see `"Only the instance owner can reinstall firmware."` once auth finishes loading and have no active install or reinstall button.

### Decision 2: Carried firmware `word` JSON Schema reader in `src/api/firmware/carried.js`

`src/api/firmware/carried.js` (the single module designated by ADR `graph-operations-first-slice/0096` Decision 5 for reading `firmware/active` / `TAPESTRY_FIRMWARE_DIR`) adds `carriedWordSchema({ activeDir } = {})`. It reads `concepts/word/json-schema.json` in the active firmware folder and returns the parsed JSON object when present and valid, or `null` when absent or unreadable, without throwing.

### Decision 3: `olderWordSchema` on `CHECK` in `src/operations/catalog/graph/_check.js`

`CHECK` gains boolean `olderWordSchema` (required on every check emitted by `graph check-node` and `graph check-elements`). `checkOf` sets `olderWordSchema: false` on all non-failing checks. When a check fails on `concept.key === 'word'` with at least one `const` or `enum` finding at `word.wordTypes` (or `word.wordTypes.*`), `isOlderWordSchema` resolves `opts.carriedWordSchema` (or `carriedWordSchema()`), parses and compiles it through `_schemas.js` `readSchema` + `_check.js`'s LRU `validatorFor`, runs it on the same `stored.json`, and returns `true` iff firmware's `word` schema produces no `const` or `enum` finding on `word.wordTypes`. If no firmware files are carried or firmware's schema fails to compile, it returns `false`, honoring PRD D57 ("Where the Explorer cannot tell, RL6 serves").

### Decision 4: `RL2` in `explorerWords.js`, `explorerWord.js`, and Explorer UI

- `src/lib/explorerWords.js` adds `RL2` verbatim from `product-team/guides/tapestry-explorer-design-words.md`.
- `src/lib/explorerWord.js` attaches `olderWordSchema: true` only on `RS6` reasons at `word.wordTypes` when `check.olderWordSchema === true && check.concept && check.concept.key === 'word'` (leaving all other reason objects' keys unchanged). `lineOf(r)` returns `'RL2'` when `r.olderWordSchema === true`, else `LINES[r.id] || null`. `linesOf` and `titleFail` preserve deduplication and title-fail behavior automatically.
- `WordPage.jsx`, `ValidationNodes.jsx`, and `MarkCell.jsx` render reason lines via `<Sentence of={sentenceOf({ id: line, fills: {} }, WORDS)} />` so `**word**` in `RL2` renders as `<strong>word</strong>` without needing router or trail context.

## Consequences

- Instance owners can safely confirm and reinstall firmware directly from Settings → Firmware, closing `ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`.
- `graph check-node` and `graph check-elements` return `olderWordSchema` on every `CHECK`, keeping Explorer marks and Elements table cells consistent.
- When firmware files are not carried on an instance, `olderWordSchema` is `false` and `RL6` remains the fallback line.
- Existing `CHECK_KEYS` pins in `check-node.test.js` and `check-elements.test.js`, and the pre-`RL2` guard in `tapestry-explorer-word-lib.test.js`, are updated to reflect `olderWordSchema` and `RL2`.
