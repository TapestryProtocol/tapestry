# Test Plan: Story 9: The Explorer's top bar matches the Treasure Map's, and its wordmark goes home

**Story:** `engineering-team/stories/tapestry-explorer-read/9-the-explorers-top-bar-matches-the-treasure-maps.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0009-the-top-bar-takes-the-design-shells-look-and-its-wordmark-goes-home.md`
**Date:** 2026-12-19

## Approach

One new stack-free suite, `test/tapestry-explorer-top-bar.test.js`, registered in `test/registry.js`. It renders `ExplorerFrame` and `BrainstormDesignShell` through `test/helpers/jsxRender.js`, and parses `explorer.css`, `explorer-own-tokens.css`, `explorer-tokens.css` and `ui/src/styles.css` with appearance-setting's `parseCss`.

**The suite takes the design shell's values from the shell itself.** It reads the link's name, target and image from the rendered `BrainstormDesignShell`, and the glass alpha, blur, column width, side padding and wordmark height from `styles.css`. It never copies them as numbers. So each check compares the Explorer's bar with `/treasure-map`'s bar as it stands, and a later change to one bar alone fails the suite (ADR 0009 Consequences).

Four existing suites pin the old bar, with the black and the white design-system Wordmark. They are re-aimed here, in Phase 3, so Phase 4 touches no test.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1: the wordmark goes home | `TB1`: in all seven gate states (`checking`, `failed`, `signed-out`, `signed-out-during-visit`, `refused`, `owner`, `admin`), the bar holds one `a` with href `/`, named "Brainstorm home", in the Tab order, not hidden, holding one image and no text | `test/tapestry-explorer-top-bar.test.js` | unit (render) |
| AC1 | `TB2`: a press on the home link goes to `/` through the router, both while the check runs and on the owner's page | same | unit (render) |
| AC1, AC2 | `TB3`: the Explorer's link equals the rendered design shell's link in target, name, image src, alt and draggable; `ExplorerFrame.jsx` names it through one constant, `HOME_LINK_NAME = 'Brainstorm home'` | same | unit (render, source) |
| AC2: the same wordmark | `TB1` (one wordmark image in the bar and no design-system `Wordmark`), and `TB4`: `.explorer .explorer-home img` takes `height: var(--wordmark-h)`, `width: auto` and `display: block`; `--wordmark-h` equals `.bsd-logo img`'s height; no rule hides it in either look; the black and white swap is gone | same | unit (CSS) |
| AC3: the same bar | `TB5`: `.explorer .explorer-top-bar` is sticky, `top: 0`, at `z-index: var(--z-top-bar)` (equal to `.bsd-nav`'s), `height: var(--top-bar-h)` (64 px), with background `color-mix(in srgb, var(--surface-page) <shell alpha>%, transparent)`, both `backdrop-filter` forms at `blur(var(--top-bar-blur))` (equal to the shell's blur), no border, shadow or outline in any context, and no padding of its own | same | unit (CSS) |
| AC3 | `TB6`: `.explorer .explorer-top-bar-inner` is a centred flex row, `height: 100%`, `max-width: var(--container-app)` (equal to `.bsd-nav-inner`'s), `padding: 0 var(--space-6)` (equal to the shell's side padding). The context row keeps the same column, so the wordmark lines up with the content | same | unit (CSS) |
| AC4: the Explorer's own items stay | `TB1`: the bar reads exactly the home link, "Explorer" (X1), the host, the role line (X2 for the owner, X3 for an admin, none otherwise), then the account button (X5, only while the gate holds a pubkey) | same | unit (render) |
| AC4 | `TB7` (passes now): below 1024 px `.explorer .explorer-host-moves` is hidden; the host carries that class only while the menu stands; the menu is mounted with `showAlerts: false` | same | unit (render, CSS) |
| AC4 | `P4` (re-aimed): on the owner's page, with the real account menu, the bar reads home link, X1, host, X2, account button; no alert sits outside the main area | `test/tapestry-explorer-page.test.js` | unit (render) |
| AC1, AC4 | `P1` (re-aimed): while the role check runs, the bar shows the home link, X1 and the host, and no role line or account control | `test/tapestry-explorer-page.test.js` | unit (render) |
| AC5: nothing else changes | `TB8` (passes now): the design shell still draws its link to `/` named "Brainstorm home" holding `/brainstorm-wordmark.svg`, and `styles.css` still gives `.bsd-nav` its sticky glass and blur with no line, `.bsd-nav-inner` its column, and `.bsd-logo img` its height. The rest of the Explorer is held by its existing suites, which stay green | same | unit (render, CSS) |

## Re-aimed suites

Each change follows ADR 0009 Decisions 1, 2 and 4. Nothing else in these suites changes.

- **`test/tapestry-explorer-page.test.js`.**
  - `wordmarkProblems` becomes `homeLinkProblems`. It checks for no design-system `Wordmark` in the bar, one link to `/` named "Brainstorm home" holding `/brainstorm-wordmark.svg` with an empty alt, and one wordmark image in the bar.
  - `readingOrder` also records images.
  - P1 and P4 use the new check, and P4 places the home link first.
- **`test/tapestry-explorer-appearance-a11y.test.js`, AA1.** The Dark swap of the black and white wordmark becomes: no swap rule stands, `.explorer .explorer-home img` takes `var(--wordmark-h)`, and no Dark rule hides the home link. Dark now changes three things, not four.
- **`test/tapestry-explorer-wiring.test.js`, S6.**
  - The page must import `Button` and `Card` from `./ds/`, and no Explorer file may import `./ds/Wordmark`.
  - A `Wordmark` of the Explorer's own, or one taken from anywhere else, is still a stand-in.
- **`test/tapestry-explorer-trail.test.js`, NK6.** "The top bar, with its Wordmark, stays while the page reads" becomes "with its home link holding the wordmark".

**Left as they are.**
- T1, T6 and T7 in `test/tapestry-explorer-tokens.test.js`. The `ds/` files and the two SVGs stay as the published set (ADR 0009 Decision 4), and T7 still renders the design system's `Wordmark` on its own.
- The other suites that stub `pages/explorer/ds/Wordmark`. A stub of a module nothing imports is harmless.

## Edge cases

- [x] Every gate state, including the four with no pubkey, where the bar holds no account control. The link depends on no state (TB1).
- [x] Keyboard: the link is a real `a` with an href, not taken out of the Tab order and not hidden from assistive technology (TB1). Enter follows an `a` natively. Focus shows through `.explorer :focus-visible`, which `AA7` already checks.
- [x] The link's name. With an empty alt on the image, the name is the `aria-label` alone. The text "Explorer" is outside the link (TB1, TB3).
- [x] Drift between the two bars. Every expected value is read from the shell (TB3 to TB6, TB8).
- [x] A line drawn some other way: any `border*`, `box-shadow` or `outline` on the bar in any `@media` context fails TB5.
- [x] Tokens only. The background names a token in `color-mix` and holds no colour literal, so T8 (no colour literal in `explorer.css`) keeps passing. T8 runs in the implementation's check.
- [ ] The look in a real browser, which the parsed CSS cannot show: the blur behind the bar while the page scrolls, the wordmark at the content's left edge, and Light and Dark. Phase 4 checks it with `npm --prefix ui run build` and a preview in the browser pane, and records what it saw in the story's Deviations.

## Test infrastructure

- Node's own runner style (each suite exports `run()`), started through `test/test.js` and the registry. No new framework.
- **No live stack.** Every suite here is stack-free. On this Mac, each is run through the session's safe wrapper (stubbed `curl` and `docker`, a dead `BRAINSTORM_CONF_PATH`), never `npm test` (memory: the local container is the agent-memory instance). After each run, `grep -c safebin:` on its log reads 0.
- Firmware state: none needed.
- Fixtures: none. The suite builds its gate states inline.

## How to run

The five suites this story touches, each on its own:

```
node test/tapestry-explorer-top-bar.test.js
node test/tapestry-explorer-page.test.js
node test/tapestry-explorer-appearance-a11y.test.js
node test/tapestry-explorer-wiring.test.js
node test/tapestry-explorer-trail.test.js
```

Phase 4 and the review also run every `test/tapestry-explorer-*.test.js`, `test/stack-free-npm-test.test.js` (G5: every suite registered), `npm --prefix ui run build`, and `bash scripts/harness-lint.sh`. CI runs the full gate on the PR.

## Verification

The new and re-aimed tests fail with the current code, each on the old bar. Confirmed on 2026-12-19, on the base `060262ca2` (staging) plus the story and ADR commits, through the safe wrapper with no `safebin:` line:

```
tapestry-explorer-top-bar: 2 passed, 6 failed
  FAIL  TB1  gate checking: the bar mounts 2 design-system Wordmark(s) (black, white); it mounts none (ADR tapestry-explorer-read/0009 Decision 2);
             the header holds one element, div.explorer-top-bar-inner ...; it holds ["div.explorer-brand","span.explorer-host.mono","div.explorer-account"];
             the bar holds 0 link(s) to "/"; it holds one, the wordmark (Decision 1)   [and the same for the other six states]
  FAIL  TB2  gate checking: the bar holds no link to "/" to press; gate owner: the bar holds no link to "/" to press
  FAIL  TB3  the Explorer's bar holds no link to "/" (Decision 1)
  FAIL  TB4  .explorer .explorer-home img takes height var(--wordmark-h); got undefined; ... --wordmark-h ... equals the design shell's wordmark height "26px"; got undefined;
             the black and white swap still stands: .explorer .explorer-wordmark-white | :root[data-appearance="dark"] .explorer .explorer-wordmark-black | ...
  FAIL  TB5  background "color-mix(in srgb, var(--surface-page) 78%, transparent)" ...; got "var(--surface-card)"; backdrop-filter blur(var(--top-bar-blur)); got undefined; ...
             the bar draws no line: .explorer .explorer-top-bar { border-bottom: var(--line-1) solid var(--border-hairline) }; ... the bar has "0 var(--space-6)"
  FAIL  TB6  display flex; got undefined; ... max-width var(--container-app); got undefined; ... padding 0 var(--space-6); got undefined
  PASS  TB7, TB8

tapestry-explorer-page: 35 passed, 2 failed
  ✗ P1  the top bar mounts no design-system Wordmark ...; got ["black","white"]; the top bar holds one link to the landing page "/" ...; got 0
  ✗ P4  (the same two findings); the top bar holds no home link holding the wordmark

tapestry-explorer-appearance-a11y: 6 passed, 1 failed
  FAIL  AA1  no black and white wordmark swap stands (ADR tapestry-explorer-read/0009 Decision 2); got .explorer .explorer-wordmark-white | ...

tapestry-explorer-wiring: 10 passed, 1 failed
  FAIL  S6  an Explorer file imports ./ds/Wordmark, but the top bar mounts the design shell's home link and no Wordmark (ADR 0009 Decisions 2 and 4)

tapestry-explorer-trail: 25 passed, 1 failed
  FAIL  NK6  the top bar, with its home link holding the wordmark (ADR tapestry-explorer-read/0009 Decision 1), stays while the page reads

stack-free-npm-test: 6 passed, 0 failed, 1 skipped   (G5 passes: the new suite is registered)
```
