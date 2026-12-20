# The Explorer's top bar now departs in six ways from the product team's design documents, which the open Phase 2 book still binds at review

**Id:** 2026-12-20-explorer-top-bar-departs-design-guide
**Type:** docs
**Opened:** 2026-12-20 (`tapestry-explorer-read` #9, a bug the owner reported on 2026-12-19)
**Status:** OPEN
**Done:** —

At the owner's request, the Explorer's top bar now matches `/treasure-map`'s, and its wordmark opens the landing page (story `tapestry-explorer-read` #9, ADR `tapestry-explorer-read/0009`). The product team's documents still draw the earlier bar:

| | Design guide, Top bar (`product-team/guides/tapestry-explorer-design-guide.md:1180-1195`) | As built (ADR 0009) |
|---|---|---|
| 1 | The design system's Wordmark (also V23 at `:453`, and the PRD's principle 12 at `product-team/prd/tapestry-explorer.md:774`) | The product's wordmark (`/brainstorm-wordmark.svg`), in the design shell's home link to `/` |
| 2 | 24 px high | 26 px, the shell's `.bsd-logo img` |
| 3 | The black form in Light and the white form in Dark (also `:287`, `:1306`, `product-team/prd/tapestry-explorer.md:747` and `product-team/stories-queue.md:757`) | One purple-to-cyan form in both looks |
| 4 | The ground `--surface-card` | `--surface-page` at 0.78, with the page blurred 12 px behind it |
| 5 | A 1 px `--border-hairline` line at the bottom | No line |
| 6 | The words file (`product-team/guides/tapestry-explorer-design-words.md`) names no home link | The link's name is "Brainstorm home", the design shell's string, held in `ExplorerFrame.jsx` as `HOME_LINK_NAME` |

The canvas draws the earlier bar too: the first version's R3-TopBar artboard (`product-team/guides/tapestry-explorer-wireframes/R3-TopBar.dc.html`, `wordmarkHeight: 24`) and every wireframe in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Each draws or imports a 64 px bar on `--card` with a 1 px line and a 24 px wordmark (for example `Main.dc.html:31-33`). Seventeen draw it in their own markup, DarkConfirm and NarrowNewElement import it, and those with a Dark form switch to a Dark image (for example `Sets.dc.html:224`).

Story 9's epic, `tapestry-explorer-read`, belongs to the book `tapestry-explorer-first-version`, which closed on 2026-12-13; its `prd-addendum.md` is the return edge for what shipped by then. The documents are still read: the open book `tapestry-explorer-change-the-graph` binds the same guide, words file and Phase 2 wireframes at review (`engineering-team/epics/tapestry-explorer-change.md:7`) and realizes the same PRD's §9 (`engineering-team/audits/tapestry-explorer-change-the-graph/book.md:10`), and that epic's guardrails now say the top bar follows ADR 0009. Whether story 9 is also counted in the open book, so that its close reports these departures, is the owner's call. Engineering does not write into `product-team/`.

**Fix shape:** the product team updates the design guide's Top bar section and its three other lines (`:287`, `:453`, `:1306`), the PRD's two lines (`:747`, `:774`), the queue's appearance story, the R3-TopBar artboards and every Phase 2 wireframe. The guide's call 69 (`:2970`) and the PRD's open question 35 (`product-team/prd/tapestry-explorer.md:1483`) record the earlier choice as history; whether to edit them is the product team's call. It adds "Brainstorm home" to the words file if the owner wants the link's name there. Close this row with the PR that does it, or when the owner decides the guide stays as it is.

**Pointer:** `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md` § Consequences; the story's Deviations.
