# The Explorer's design system files come from the design system's published page until someone runs the brand repository's sync

**Id:** 2026-12-09-explorer-design-system-sync
**Type:** cleanup
**Opened:** 2026-12-09 (tapestry-explorer-read #1, Implementation)
**Status:** OPEN
**Done:** —

ADR tapestry-explorer-read/0001, Decision 7, takes the Explorer's design system files from the brand repository `NosFabrica/brainstorm-brand` through its `scripts/sync-tokens.sh`. That private repository was out of reach at implementation. So the five files in `ui/src/pages/explorer/ds/` (`tokens.css`, `bundle.css`, `Button.jsx`, `Card.jsx` and `Wordmark.jsx`) and the two wordmark images in `ui/public/explorer-ds/assets/logo/` come from the design system's published page at version 1796703589-7a8c, the version the design guide read. `ui/src/pages/explorer/ds/SOURCE.md` names each file's source path and sha256.

Fix shape: someone with access to the brand repository runs its sync into `ui/src/pages/explorer/ds/` and copies the two images to `ui/public/explorer-ds/assets/logo/`. Then `node scripts/explorer-tokens.js` writes `ui/src/pages/explorer/explorer-tokens.css` again, and one commit holds the files and that output. `SOURCE.md` then names the brand repository's commit in place of the page version, and this row closes.

**Pointer:** `ui/src/pages/explorer/ds/SOURCE.md` (its section "After a sync"); ADR `engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md`, Decision 7 and Consequences.
