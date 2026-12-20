# ADR 0009: The Explorer's top bar takes the design shell's look, and its wordmark goes home

**Status:** Accepted
**Date:** 2026-12-19
**Story:** `engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md`
**Supersedes in part:** ADR `tapestry-explorer-read/0001`, Decision 4 (the Wordmark at the head of the top bar) and Decision 7 ("Mounted pieces": the two Wordmarks; "Hand-built pieces": the top bar's look). ADR `tapestry-explorer-finish/0003`, the Dark wordmark (the white wordmark in Dark, one of AA1's four Dark changes).

## Context

The story asks for three things. The Brainstorm wordmark at the top left of the Explorer goes to the landing page `/`. The wordmark is the one `/treasure-map` shows. The bar has `/treasure-map`'s look. Everything else in the bar stays: "Explorer" (X1), the web address, the role line (X2 or X3), and the account menu, in that order. Its acceptance criteria, in short:

1. The wordmark is a link named "Brainstorm home" that opens `/`, in every state of the page, by mouse and by keyboard.
2. One wordmark in each look: the purple-to-cyan image `/treasure-map` shows, at its height.
3. `/treasure-map`'s bar: a translucent ground with the page blurred behind it, no line under it, the same height and padding, and the contents in a centred column no wider than the Explorer's main area. It stays sticky, and the menus and floating panels still open over the page.
4. The Explorer's own items stay, in order, with the same words. The web address still moves into the menu below 1024 px. No alert is added.
5. Nothing else changes, on the Explorer or on the design-shell pages.

The story touches no concept, so this ADR orients on no concept-graph handle.

### The two bars today

- **`/treasure-map`**, and also `/dictionary` and `/assistants`, use `BrainstormDesignShell` (`ui/src/components/BrainstormDesignShell.jsx:20-35`). Its bar is a `Link to="/"` with class `bsd-logo` and `aria-label="Brainstorm home"`, holding `<img src="/brainstorm-wordmark.svg" alt="" draggable="false" />`, then the account menu with its alerts. The styling is in `ui/src/styles.css:10031-10046`:
  - `.bsd-nav` is sticky with z-index 40, has the background `var(--bsd-nav-glass)` and a 12 px backdrop blur, and has no border;
  - `.bsd-nav-inner` is 1280 px at most, centred, with 12 px × 24 px padding;
  - `.bsd-logo img` is 26 px tall.

  The glass is the shell's page colour at 0.78 alpha: `rgba(242, 243, 240, 0.78)` in Light and `rgba(14, 16, 22, 0.78)` in Dark (`styles.css:9864`, `:9986`). Measured on david.tapestry.ninja on 2026-12-19, in Dark at a 1780 px viewport, the bar is 64 px tall (12 + the 40 px avatar + 12), its column is 1280 px at x 250, and the wordmark is 26 px tall at x 274.
- **The Explorer** has its own `ExplorerFrame` (`ui/src/pages/explorer/ExplorerFrame.jsx:47-79`), because the design shell has no place for the page's name, the web address or the role line (ADR 0001 Decision 4). Its bar holds two design-system `Wordmark`s, `variant="black"` and `variant="white"`, with `basePath="/explorer-ds/"` (Decision 7, "Mounted pieces"), and CSS shows one per look (`explorer.css:246-254`). Neither is a link. The bar's styling is in `explorer.css:228-245`:
  - it runs edge to edge, `var(--top-bar-h)` (64 px) tall, with padding `0 var(--space-6)`;
  - its background is `var(--surface-card)`, with a hairline `--border-hairline` under it.

  Measured on the same page and viewport, the wordmark is 24 px tall at x 24. The context row under the bar is 1280 px at x 250, and the main area's content starts at x 274.

So the design shell's column and the Explorer's own content column are the same column: `--container-app` is `80rem` (1280 px; `explorer-tokens.css:165`), and both pad it by 24 px (`--space-6`). Both bars are 64 px tall.

### Constraints

- **Decision 7.** The files in `ds/` and the two SVGs in `ui/public/explorer-ds/` are the design system's own, and nobody edits them by hand. T6 and T7 (`test/tapestry-explorer-tokens.test.js`) check them byte for byte. The images there are only the black and the white wordmark, and the brand repository that holds the gradient one (`NosFabrica/brainstorm-brand`) was out of reach when story 1 was built (`ds/SOURCE.md`).
- **T8** (`test/tapestry-explorer-tokens.test.js:487`). `explorer.css` and `explorer-own-tokens.css` scope every selector under `.explorer`. `explorer.css` holds no colour literal (no hex, and no `rgb()` or `hsl()` without a `var(` inside) and no motion. Every rule whose subject is an `a` element needs a `:hover` rule that sets its colour.
- **Design call 78.** The few literal sizes it allows are the only literals in `explorer.css`. Sizes the design system does not name go in `explorer-own-tokens.css` (Decision 7, "The Explorer's own tokens").
- **Specificity.** `styles.css` comes after the Explorer's stylesheets, so each Explorer rule must outrank the product's globals (Decision 7, "Specificity").
- **`--top-bar-h`** (64 px) also bounds the floating panels' height (`explorer.css:71`, `:379`). A bar of another height would need those bounds changed too.

## Options considered

### Option A: restyle the Explorer's own bar, with the product's wordmark in a home link

`ExplorerFrame` keeps its bar and its items. The two `Wordmark`s give way to the design shell's own home link: a router `Link to="/"` named "Brainstorm home", holding the product's `/brainstorm-wordmark.svg` with an empty alt. `explorer.css` gives the bar the shell's look with tokens: a translucent mix of the Explorer's own `--surface-page`, a 12 px backdrop blur, no line, and an inner column of `--container-app` padded by `--space-6`. The bar's height stays `--top-bar-h`.

- **Pros.** The image is the one `/treasure-map` shows, file for file, so criterion 2 holds by construction. The design shell and its three pages are not touched (criterion 5). The bar keeps its height, so the floating panels' bounds don't move. Everything stays inside `.explorer` and the token rules.
- **Cons.** The bar's look is now written twice, once in `styles.css` for the shell and once in `explorer.css`, so the two can drift. The Explorer no longer mounts the design system's `Wordmark`. The ground is the Explorer's page colour at 78%, which differs slightly from the shell's (`#f3f3f1` against `#f2f3f0` in Light, `#0b0f19` against `#0e1016` in Dark), as the two pages' grounds already differ (Decision 7, "Appearance").

### Option B: one shared bar for the design shell and the Explorer

Lift the shell's bar out of `BrainstormDesignShell` into a shared component with a slot for the page's own items. Mount it in both the shell and `ExplorerFrame`.

- **Pros.** One bar, so the two can't drift.
- **Cons.**
  - It changes the shell that `/treasure-map`, `/dictionary` and `/assistants` share, which the story puts out of scope.
  - The shell's styling stands on `.bsd-page`'s own palette (`--bsd-nav-glass` and the rest), which `.explorer` does not define, and on `.bsd-nav-auth`'s `display: contents` grid. The Explorer's narrow rule for the web address, its menu skin and its token scoping (T8) would all have to work inside it.
  - It is the larger change for a small story.

### Option C: keep the design system's `Wordmark`, in its gradient variant

Mount `Wordmark` with `variant="gradient"` and `basePath="/explorer-ds/"`, inside the same home link. Add the design system's `assets/logo/wordmark.svg` under `ui/public/explorer-ds/assets/logo/`, and name it in `SOURCE.md`. Restyle the bar as in Option A.

- **Pros.** It stays within Decision 7's "taken unchanged" rule for the mounted pieces.
- **Cons.**
  - The gradient image has to come from the brand repository, or from the published page at version 1796703589-7a8c. The brand repository was out of reach for story 1, and its sync is still an open ledger row (`2026-12-09-explorer-design-system-sync`).
  - Nothing says that image equals `/brainstorm-wordmark.svg`, so criterion 2 ("the image `/treasure-map` shows") would hold only if the two happen to match.

## Decision

We chose **Option A**. It is the only option where the wordmark is the image `/treasure-map` shows by construction, with no change to the design shell. The bar's two definitions can drift, and a later book can join them (Consequences).

### Decision 1: the home link

The first item of the top bar is a router `Link to="/"` with the class `explorer-home` and `aria-label="Brainstorm home"`. It holds `<img src="/brainstorm-wordmark.svg" alt="" draggable="false" />`. This is the design shell's own link, the same in its name, its target, its image and its empty alt, so the link's name is the label alone.

- It is the same in every state of the page: the role check, its failure, a refusal, signed out (X29) and the open graph. The frame draws the bar in all of them (Decision 4), and the link depends on no state.
- "Explorer" (X1) stays a plain span after the link, as the design shell keeps its link to the wordmark alone.
- "Brainstorm home" is the design shell's name for the link, not an Explorer word. So it stands as a module constant in `ExplorerFrame.jsx`, `HOME_LINK_NAME`, and not in `explorerWords.js`, whose strings are the words file's (Decision 8). The design system's own alt, "Brainstorm", stood outside that module too. The test plan pins the constant equal to the `aria-label` in `BrainstormDesignShell.jsx`, so the two cannot drift.
- `Link` navigates through the router, as the shell's does. `/` is the app's root route (`ui/src/App.jsx:170`).

### Decision 2: one wordmark, in both looks

The bar mounts no design-system `Wordmark`. The rules that hid the black one in Dark and the white one in Light (`explorer.css:246-254`) go. The product's wordmark reads on both grounds, as it does on `/treasure-map`. Its height is a new Explorer token, `--wordmark-h: 26px`, in `explorer-own-tokens.css`, the height `.bsd-logo img` gives it.

### Decision 3: the bar's look

- **`.explorer .explorer-top-bar`** keeps `position: sticky`, `top: 0`, `z-index: var(--z-top-bar)` (40, the shell's value too) and `height: var(--top-bar-h)`. Its background becomes `color-mix(in srgb, var(--surface-page) 78%, transparent)`, the Explorer's own page colour at the shell's 0.78. It follows Dark through the token, with no literal, so T8 holds. It gains `backdrop-filter: blur(var(--top-bar-blur))` and the `-webkit-` form, with `--top-bar-blur: 12px` a new token in `explorer-own-tokens.css`. It loses its `border-bottom` and its padding, and the flex layout moves to the inner column.
- **`.explorer .explorer-top-bar-inner`** is a new element inside the header that holds every item the header held. It has `display: flex`, `align-items: center`, `gap: var(--space-4)` (the bar's gap today), `height: 100%`, `max-width: var(--container-app)`, `margin: 0 auto` and `padding: 0 var(--space-6)`. That is the shell's 1280 px column and 24 px side padding, and the Explorer's context row's own column (`explorer.css:284-294`). So the wordmark stands at the left edge of the Explorer's content, where `/treasure-map`'s stands.
- **The height stays 64 px**, `/treasure-map`'s measured height. The 44 px account disc centres in it, as it does today. `--top-bar-h`'s comment in `explorer-own-tokens.css` loses "with its 1 px line".
- **`.explorer .explorer-home`** has `display: flex` and `align-items: center`. `.explorer .explorer-home img` has `display: block`, `height: var(--wordmark-h)` and `width: auto`. Neither selector's subject is an `a` element, so T8's `:hover` rule doesn't apply. The link holds no text to colour. Focus shows through `.explorer :focus-visible`, as on every Explorer control.
- **Unchanged:** the brand group's gap, the web address and its rule below 1024 px, the role line, the account menu and its skin, the context row, and the main area.

### Decision 4: what this supersedes

- **ADR `tapestry-explorer-read/0001`.**
  - In Decision 4, "the Wordmark" at the head of the bar now reads "the design shell's home link, holding the product's wordmark (ADR 0009 Decision 1)".
  - In Decision 7, "Mounted pieces": the page mounts `Button` and `Card` from `ds/`. The top bar mounts no `Wordmark` (ADR 0009 Decision 2).
  - In Decision 7, "Hand-built pieces": the top bar stays hand-built, now in the design shell's look (ADR 0009 Decision 3).
  - The rest of Decision 7 stands. The `ds/` files and the two SVGs stay in place, untouched, as the published set, and T6 and T7 still check them.
- **ADR `tapestry-explorer-finish/0003`.** In Dark, three things now change instead of four: the tokens, the picture lines and the floating surfaces' edges. The top bar keeps the same wordmark.
- Each superseded ADR's **Status** line names this ADR. The two lines are edited at this gate and committed with this ADR.

## Consequences

- **What this enables.** The Explorer's wordmark goes home, as it does on every design-shell page. The Explorer's bar reads as part of the same product. The wordmark lines up with the Explorer's own content.
- **What it constrains.** The bar's look is written in two places, `styles.css` (`.bsd-nav*`) and `explorer.css` (`.explorer-top-bar*`). A later change to one should be made to the other. Option B joins them, as a later book's own story.
- **The design system's `Wordmark`** is no longer mounted by any page. It and the two SVGs stay as the published set, still checked by T6 and T7. When the brand repository's sync replaces the `ds/` files, that sync's own story decides whether the Explorer takes the design system's gradient wordmark (Option C) in place of the product's.
- **The bar now departs from the design guide in six ways.** The guide's Top bar section (`product-team/guides/tapestry-explorer-design-guide.md:1180-1195`) specifies the design system's Wordmark, 24 px high, in its black form in Light and its white form in Dark, on the ground `--surface-card` with a 1 px `--border-hairline` line at the bottom. The same bar is drawn in five other places: the guide at `:287`, `:453` (verification line V23) and `:1306`; the PRD at `product-team/prd/tapestry-explorer.md:747` (the white wordmark in Dark) and `:774` (principle 12 mounts the design system's Wordmark); the queue's appearance story at `product-team/stories-queue.md:757`; and the canvas, both the first version's R3-TopBar artboard (`product-team/guides/tapestry-explorer-wireframes/R3-TopBar.dc.html`) and every wireframe in `product-team/guides/tapestry-explorer-wireframes-phase2/`. Each draws or imports a 64 px bar on `--card` with a 1 px line and a 24 px wordmark (for example `Main.dc.html:31-33`). Seventeen draw it in their own markup, DarkConfirm and NarrowNewElement import it, and those with a Dark form switch to a Dark image (for example `Sets.dc.html:224`). This ADR gives the product's wordmark in the design shell's home link, 26 px high, in one form in both looks, on the page's own colour at 0.78 with a 12 px blur, with no line. The sixth departure is the link's name: the words file (`product-team/guides/tapestry-explorer-design-words.md`) has no entry for "Brainstorm home". This story's epic, `tapestry-explorer-read`, belongs to the book `tapestry-explorer-first-version`, which closed on 2026-12-13, so its close cannot carry the departures back. The documents themselves are still read: the open book `tapestry-explorer-change-the-graph` binds the same guide, words file and Phase 2 wireframes at review (`engineering-team/epics/tapestry-explorer-change.md:7`) and realizes the same PRD's §9 (`engineering-team/audits/tapestry-explorer-change-the-graph/book.md:10`). OPEN.md row `2026-12-20-explorer-top-bar-departs-design-guide` carries the departures to the product team, and that epic's guardrails tell its reviewers that the top bar follows this ADR. Whether story 9 is also counted in the open book is the owner's call. Engineering does not write into `product-team/`.
- **The narrow window.** Below 681 px the shell trims its bar's padding (`styles.css:10439-10441`). The Explorer keeps its own narrow rules, and the story does not ask for that trim.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **`ui/src/pages/explorer/ExplorerFrame.jsx`**
  - Import `Link` from `react-router-dom`. Drop the `Wordmark` import and `BASE_PATH`.
  - Add `const HOME_LINK_NAME = 'Brainstorm home';` with a comment naming `BrainstormDesignShell.jsx`.
  - The header becomes `<header className="explorer-top-bar"><div className="explorer-top-bar-inner">…</div></header>`. Inside the inner `div` come the brand group, the host, the role line and the account box, unchanged, except that the brand group's two `Wordmark`s give way to `<Link to="/" className="explorer-home" aria-label={HOME_LINK_NAME}><img src="/brainstorm-wordmark.svg" alt="" draggable="false" /></Link>`.
  - In the file's comment block, the bar's first item becomes "the design shell's home link (ADR 0009)", and the black and white sentence goes.
- **`ui/src/pages/explorer/explorer-own-tokens.css`**, under `.explorer`:
  - add `--wordmark-h: 26px;` and `--top-bar-blur: 12px;`, each with a comment naming `/treasure-map`'s value;
  - in `--top-bar-h`'s comment, drop "with its 1 px line".
- **`ui/src/pages/explorer/explorer.css`**
  - Rewrite `.explorer .explorer-top-bar` (`:228-239`) and add `.explorer .explorer-top-bar-inner`, `.explorer .explorer-home` and `.explorer .explorer-home img`, per Decision 3.
  - Delete the three wordmark rules (`:245-254`) and their comment.
  - Update the bar's comment (`:226-227`).
- **The superseded ADRs' Status lines.**
  - `0001` becomes "Accepted (Decision 4's Wordmark and Decision 7's two Wordmarks and top bar look superseded in part by ADR 0009)".
  - `tapestry-explorer-finish/0003` becomes "Accepted (the white wordmark in Dark superseded in part by ADR tapestry-explorer-read/0009)".
- **No other file changes.** In particular, nothing in `ui/src/components/BrainstormDesignShell.jsx`, `ui/src/styles.css`, `ds/` or `ui/public/explorer-ds/`.
- **Suites Phase 3 is expected to re-aim.** Test edits belong to the Tester (template, Implementation notes).
  - `test/tapestry-explorer-page.test.js`: the two-Wordmarks check (around `:796-801`), and P1 and P4's reading order. Each now expects one home link at the head of the bar, holding the product's wordmark.
  - `test/tapestry-explorer-appearance-a11y.test.js:492-494`: the Dark wordmark swap. It becomes one wordmark that no rule hides in either look.
  - `test/tapestry-explorer-trail.test.js`, and any other suite whose stubs or reading-order helpers expect the `Wordmark` or need a `Link` stub for the frame.
  - New checks:
    - the link's target, name and image;
    - the name equal to `BrainstormDesignShell.jsx`'s;
    - the bar's rules: the `color-mix` of `--surface-page`, the blur token, no border, the inner column of `--container-app` padded by `--space-6`, and the height `--top-bar-h`;
    - the design shell's files unchanged.
- **Branches.** The change lands on `staging` through this story's branch, `fix/explorer-header-home-link`, and reaches production with the next promotion. No other long-lived branch serves the Explorer.

## Out of scope

- A shared bar for the design shell and the Explorer (Option B).
- The design system's gradient wordmark (Option C), which waits on the brand repository's sync.
- The attention pill, the account menu's look and contents, and every other part of the Explorer (the story's Out of scope).

## Amendment 1 (2026-12-19, at Implementation): the wordmark image is hidden from assistive technology

The owner ratified this amendment at the gate into Review, on 2026-12-19.

AA6 (`test/tapestry-explorer-appearance-a11y.test.js`, story `tapestry-explorer-finish` #4) asks every Explorer image to carry a non-empty alt or `aria-hidden`. The design shell's image carries an empty alt alone, which Decision 1 copied, so the build failed AA6 on every Explorer page.

1. **The image also carries `aria-hidden="true"`.** Decision 1's image now reads `<img src="/brainstorm-wordmark.svg" alt="" draggable="false" aria-hidden="true" />`. This is the Explorer's own way with a picture that adds nothing to what a reader hears, as the account button hides its picture and its letter (ADR 0001 Decision 7, "The account menu's skin").
   - **What a reader hears is unchanged.** The empty alt already took the image out of the accessibility tree, and the link's name is still its `aria-label`, "Brainstorm home".
   - **The link is still the design shell's in every respect Decision 1 names:** its name, its target, its image and its empty alt. TB3 compares exactly those, and draggable, so it holds.
   - The design shell itself is left alone (the story's Out of scope).
