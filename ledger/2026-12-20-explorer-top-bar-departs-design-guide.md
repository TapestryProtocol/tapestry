# The Explorer's top bar now departs from its design guide in six ways, and its book closed before the change, so no book close carries them to the product team

**Id:** 2026-12-20-explorer-top-bar-departs-design-guide
**Type:** docs
**Opened:** 2026-12-20 (`tapestry-explorer-read` #9, a bug the owner reported on 2026-12-19)
**Status:** OPEN
**Done:** —

At the owner's request, the Explorer's top bar now matches `/treasure-map`'s, and its wordmark opens the landing page (story `tapestry-explorer-read` #9, ADR `tapestry-explorer-read/0009`). The product team's documents still draw the earlier bar:

| | Design guide, Top bar (`product-team/guides/tapestry-explorer-design-guide.md:1180-1195`) | As built (ADR 0009) |
|---|---|---|
| 1 | The design system's Wordmark | The product's wordmark (`/brainstorm-wordmark.svg`), in the design shell's home link to `/` |
| 2 | 24 px high | 26 px, the shell's `.bsd-logo img` |
| 3 | The black form in Light and the white form in Dark (also `:287`, `:1306`, and `product-team/stories-queue.md:757`) | One purple-to-cyan form in both looks |
| 4 | The ground `--surface-card` | `--surface-page` at 0.78, with the page blurred 12 px behind it |
| 5 | A 1 px `--border-hairline` line at the bottom | No line |
| 6 | The words file (`product-team/guides/tapestry-explorer-design-words.md`) names no home link | The link's name is "Brainstorm home", the design shell's string, held in `ExplorerFrame.jsx` as `HOME_LINK_NAME` |

The book these documents belong to, `tapestry-explorer-first-version`, closed on 2026-12-13, and its `prd-addendum.md` is the return edge for what shipped by then. Engineering does not write into `product-team/`.

**Fix shape:** the product team updates the design guide's Top bar section and its two other mentions, the queue's appearance story, and the canvas's R3-TopBar artboards. It adds "Brainstorm home" to the words file if the owner wants the link's name there. Close this row with the PR that does it, or when the owner decides the guide stays as it is.

**Pointer:** `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md` § Consequences; the story's Deviations.
