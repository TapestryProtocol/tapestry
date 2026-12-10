# Where the Explorer's design system files come from

The other files in this folder, and the two wordmark images in `ui/public/explorer-ds/assets/logo/`, are the Brainstorm design system's own files. Nobody edits them by hand (ADR `tapestry-explorer-read/0001`, Decision 7).

## The true source

The design system lives in the brand repository `NosFabrica/brainstorm-brand`, a private repository. Its rule for a product: take the files with the repository's `scripts/sync-tokens.sh`, commit what the sync brings, and define no color of its own.

## The version here

The brand repository was out of reach at implementation. So these files come from the design system's published page at version `1796703589-7a8c`, which the brand repository builds. The design guide, `product-team/guides/tapestry-explorer-design-guide.md`, read the same version.

Each file equals its source byte for byte.

| File | Source path on the published page | sha256 |
|---|---|---|
| `ui/src/pages/explorer/ds/tokens.css` | `tokens.css` | `ee942a3f1d2e2c587f185b4aa7275d49bbad495ffdf89cf5cf8d2e9ab79c436a` |
| `ui/src/pages/explorer/ds/bundle.css` | `components/bundle.css` | `c6e93ff85d9e8f2a9ab961b76ba3b4ba854cfca213e6789c0b6f24b5cb4fddf7` |
| `ui/src/pages/explorer/ds/Button.jsx` | `components/core/Button.jsx` | `344d186aea88168842de07c4ecc9fa6778ee838f1f826a2de607ae4364f10eff` |
| `ui/src/pages/explorer/ds/Card.jsx` | `components/core/Card.jsx` | `6daa7b099bb79bbab099865d5208204ed555851ad8117d221f68513df513fb0c` |
| `ui/src/pages/explorer/ds/Wordmark.jsx` | `components/brand/Wordmark.jsx` | `6bb67b5b6607c193296ff5accfcb0e50eeaf636dd25723225a6ca5ddded6d73b` |
| `ui/public/explorer-ds/assets/logo/wordmark-black.svg` | `assets/logo/wordmark-black.svg` | `ebd55b1493e913f78ffe8f47f27c9cc58c567b31a18a027fdfa5f1e692b0310b` |
| `ui/public/explorer-ds/assets/logo/wordmark-white.svg` | `assets/logo/wordmark-white.svg` | `37c456fad3b23c1c6d96575418fbc23768a2003660f841d0a372240eb8ccb0b9` |

The ledger row `2026-12-09-explorer-design-system-sync` asks for the brand repository's sync. It stays open until the sync replaces these files.

## Where the two images stand

`Wordmark` builds its image's address at run time as `basePath + "assets/logo/wordmark-<variant>.svg"`. The Explorer passes `basePath="/explorer-ds/"`. So `wordmark-black.svg` and `wordmark-white.svg` stand in `ui/public/explorer-ds/assets/logo/`, and the app serves them at `/explorer-ds/assets/logo/`.

## How the Explorer uses these files

- No page imports `tokens.css` or `bundle.css`. Their rules would reach every page.
- `scripts/explorer-tokens.js` reads the two stylesheets, `tokens.css` and then `bundle.css`, and writes `ui/src/pages/explorer/explorer-tokens.css`. That file re-keys their custom properties to `.explorer` and the Dark ones to `:root[data-appearance="dark"] .explorer`, scopes six of their type classes to `.explorer`, and paints the page ground on `body:has(.explorer)` and its Dark form, the two rules outside `.explorer`.
- The page mounts `Button`, `Card` and `Wordmark` as they are.

## After a sync

1. Take the files with the brand repository's `scripts/sync-tokens.sh`. Put the five files in this folder and the two images in `ui/public/explorer-ds/assets/logo/`.
2. Run `node scripts/explorer-tokens.js` and commit its output with the files. `test/tapestry-explorer-tokens.test.js` checks that the output equals the committed file.
3. Name the brand repository's commit in place of the page version above, and update each sha256.
4. Close the ledger row.
