# Story 8: Owner-only firmware reinstall control and Explorer line RL2

**Status:** Draft
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#8), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** Follow-up set aside at the planning of `tapestry-explorer-read` #5 (`ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`).
**Depends on:** `tapestry-explorer-read` #5 and #7, both Done on `staging`.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.11, §5.9, D3, D57, D59.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` and `product-team/guides/tapestry-explorer-design-words.md` (RL2, RL6, RS6).

## Background

At the canvas review (PRD D57), the line `RL2` under the `word.wordTypes` `RS6` reason against an older JSON Schema of the concept **word** became:

> "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it."

Story 5 shipped with `RL6` in place of `RL2` because once firmware was installed, no screen in Settings → Firmware offered a control to reinstall it (`ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md`). At Story 5's planning, the owner chose to add an owner-only reinstall control in Settings → Firmware (naming what a reinstall rebuilds before running), and then enable `RL2` in the Tapestry Explorer where the Explorer can tell that the instance's JSON Schema of the concept **word** is older than firmware's.

## User-facing description

As an instance's owner, I want an owner-only control in Settings → Firmware that lets me confirm and reinstall firmware when firmware is already installed, and as an Explorer reader I want `RL2` shown under the word-types reason when an older JSON Schema of the concept **word** causes it, so that I understand the problem and can fix it from the UI.

## Acceptance criteria

- [ ] **Owner-only reinstall control in Settings → Firmware.** When `installStatus.installed` is true and the signed-in user is the instance owner (`user.classification === 'owner'`), `InstallStatusBanner` in `ui/src/pages/settings/FirmwareExplorer.jsx` renders a `"Reinstall Firmware"` control.
- [ ] **Confirmation naming rebuild and preservation scope.** Pressing `"Reinstall Firmware"` opens an inline `role="alert"` confirmation explaining what reinstalling firmware does (re-creates or updates firmware concepts, relationship types, and the installed-firmware list while preserving user-created data) with `"Confirm reinstall"` and `"Cancel"` buttons. Pressing `"Cancel"` closes the confirmation without calling `POST /api/firmware/install`.
- [ ] **Reinstall execution and refresh.** Pressing `"Confirm reinstall"` calls `POST /api/firmware/install` (`installFirmware()`), disables controls while running (`"Reinstalling…"`), renders a success banner (`"✅ Firmware reinstalled!"` with pass1/pass2 counts) or an error banner on failure, and refreshes `install-status`, `manifest`, and `versions`.
- [ ] **Non-owner gating and missing-files / constraints guards.** Admins (`user.classification === 'admin'`) and other non-owners see no active reinstall (or install) button and cannot trigger `POST /api/firmware/install`; once auth finishes loading, they see `"Only the instance owner can reinstall firmware."` Server-side `POST /api/firmware/install` remains `OWNER_ONLY_ACTION`. For the owner, if `!constraintsReady` or `installStatus.carriedVersion == null` (no carried firmware files), the button is disabled with a clear notice (`"This instance carries no firmware files to reinstall."` or the Neo4j constraints warning).
- [ ] **Explorer `RL2` detection on `check-node` and `check-elements`.** In `src/operations/catalog/graph/_check.js`, each `CHECK` object includes `olderWordSchema` (boolean): `true` iff `concept.key === 'word'`, `outcome === 'fails'`, at least one `const` or `enum` finding is at `word.wordTypes` (or `word.wordTypes.*`), the instance carries firmware's `word` JSON Schema (`carriedWordSchema()` in `src/api/firmware/carried.js`), that firmware schema compiles cleanly, and checking the same `stored.json` against firmware's `word` JSON Schema produces no `const` or `enum` finding at `word.wordTypes` (or `word.wordTypes.*`); `false` otherwise (including when no firmware files are carried).
- [ ] **Explorer `RL2` selection and deduplication (`explorerWords.js` + `explorerWord.js`).** `WORDS.RL2` matches row `RL2` in `product-team/guides/tapestry-explorer-design-words.md` verbatim. `reasonsOf(check, answer, WORDS)` marks `RS6` findings at `word.wordTypes` with `olderWordSchema: true` when `check.olderWordSchema === true && check.concept.key === 'word'`. `lineOf(reason)` returns `'RL2'` when `reason.olderWordSchema === true` and `LINES[reason.id] || null` otherwise. `linesOf(reasons)` places `'RL2'` once under the last matching reason, and `titleFail` surfaces `RL2` under the word title when seen from `word`. Where `olderWordSchema` is false or absent, `RL6` serves.
- [ ] **Bold formatting in Explorer UI.** `WordPage.jsx`, `ValidationNodes.jsx`, and `MarkCell.jsx` render reason lines via `<Sentence of={sentenceOf({ id: line, fills: {} }, WORDS)} />` so `**word**` in `RL2` renders as `<strong>word</strong>` without literal asterisks.
- [ ] **Ledger closure.** `ledger/2026-12-11-no-screen-reinstalls-installed-firmware.md` is updated to `DONE`.

## Concepts touched

Read-only Explorer operations (`graph check-node`, `graph check-elements`) and Settings → Firmware UI (`POST /api/firmware/install`). No new Neo4j writes in Explorer (D3); `POST /api/firmware/install` remains owner-only.

## Out of scope

- Changing firmware concepts, `src/firmware/install.js`, or `firmware/` files.
- Rewriting `RL6` or changing how non-`wordTypes` failures are explained.
