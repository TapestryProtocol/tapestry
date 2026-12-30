# Test Plan: Story 4: Choice of look inside a brain

**Story:** `engineering-team/stories/brain-home/4-choice-of-look-inside-a-brain.md`
**ADR:** `engineering-team/decisions/brain-home/0002-look-choice-and-logo-ground.md`
**Date:** 2026-12-29

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | `LS1` pure module, constants, and Vite alias | `test/brain-look-switch.test.js` | unit |
| AC1 | `LS2` read precedence and hostile storage/cookie table | `test/brain-look-switch.test.js` | unit |
| AC2 | `LS3` site-only writes, throwing storage, no `document.cookie` assignment | `test/brain-look-switch.test.js` | unit |
| AC3 | `LS4` `skinFor(pathname, onBrain, look)` full table | `test/brain-look-switch.test.js` | unit |
| AC4 | `LS5` module-load first wear across storage, cookie, blocked storage, and brain cache | `test/brain-look-switch.test.js` | integration |
| AC5 | `LS6` `LookProvider` switches immediately with no reload and persists site-only | `test/brain-look-switch.test.js` | integration |
| AC6 | `LS7` `LookControl` markup, roving tab stop, pointer click, arrow wrap, modifier immunity | `test/brain-look-switch.test.js` | integration |
| AC7 | `LS8` Settings `AppearanceCard` on a brain (short and full) vs off a brain (signed in and out) | `test/brain-look-switch.test.js` | integration |
| AC8 | `LS9` `BrainTopBar` logo and small mark table across all four Look x Appearance combinations | `test/brain-look-switch.test.js` | integration |
| AC9 | `LS10` control top stays within 1px after pointer and arrow-key switches with font reflow | `test/brain-look-switch.test.js` | integration |
| AC11 | `LS11` both faces asked for once the control is drawn, wait before switch, 120ms cap, rapid-switch cancel | `test/brain-look-switch.test.js` | integration |
| AC11 | `LS13` the faces `ui/index.html` adds, against the library's reading, `skinFor` and the stylesheets' own `@font-face` rules | `test/brain-look-switch.test.js` | integration |
| AC12 | `KM7` and `KB8` where the two sheets are brought in; `KB9` four links at 320px | `test/tapestry-explorer-kilim.test.js`, `test/brain-pages-kilim.test.js` | static |
| AC10 | `LS12` only `ui/src/skins/skin.js` sets or removes `data-skin` | `test/brain-look-switch.test.js` | static |

## Edge cases

- Hostile storage values: empty, casing variants, surrounding whitespace, skin digits, prototype keys (`__proto__`, `constructor`, `toString`), non-strings.
- Hostile cookies: multiple entries, spaces/tabs, duplicate names taking the first even when invalid, suffix-only names, percent-encoded values, invalid percent sequences, 100 KB values, newlines, extra `=`, empty values, non-strings.
- Blocked `localStorage` getter and throwing `document.cookie` getter.
- Rapid switching while a font load is still pending.
- Modifier keys (`Alt`, `Ctrl`, `Meta`, `Shift`) combined with every arrow key.
- Signed-out and non-brain Settings rendering unchanged.

## Cannot be judged without a browser

- Visual rendering of `.brain-look-control` and `.brain-look-label` inside Linen and Kilim cards (Light and Dark, 320px–1440px, 200% zoom).
- Whether the browser paints zero fallback-font frames on the first switch to Kilim.
- Real viewport scroll anchoring and `getBoundingClientRect` stability during live CSS sheet switching and font decoding.
- Cross-subdomain cookie delivery from the launch page to a brain host.
- Actual contrast of the logo files on the rendered Kilim and Linen top bars.
- Screen reader announcements for the labelled Look radio group and Appearance card copy.

A browser check on 2026-12-29 covered all of these but the cookie's delivery between two real hosts and a real screen reader. It read the control's names and roles from the accessibility tree.

## Test infrastructure

- Node built-in runner (`node test/brain-look-switch.test.js`), registered in `test/registry.js`.
- Stack-free: runs through `test/helpers/jsxRender.js` with stand-in `window`, `document`, `localStorage`, and `document.fonts`.

## How to run

```
node test/brain-look-switch.test.js
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-29 at commit `fd24132cd` (`0 passed, 12 failed`):

```
  FAIL  LS1: src/lib/look.js is a pure CJS module with no DOM or requires, and ui/vite.config.js aliases @tapestry/look
        src/lib/look.js does not exist
  FAIL  LS2: read order is site storage, then cookie, then Linen; hostile storage and cookie values resolve safely
        src/lib/look.js does not exist
  FAIL  LS3: writeStoredLook writes normalized values to site storage only, never throws, and app code never assigns document.cookie
        src/lib/look.js does not exist
  FAIL  LS4: skinFor(pathname, onBrain, look) answers the chosen skin on the same pages as before and null everywhere else
        expected LINEN='2', KILIM='1'; got ["2",null]
  FAIL  LS5: loading skin.js wears the right skin from storage, cookie, blocked storage, throwing cookie, and kept brain cache
        {"pathname":"/explorer","kept":null,"storedLook":"kilim","cookie":"tapestry_look=linen","want":"1"}: root.skin got "2", want "1"
  FAIL  LS6: LookProvider switches immediately with no reload, persists to site storage only, never writes cookies, and is mounted in main.jsx
        jsxRender: ui/src/context/LookContext.jsx does not exist
  FAIL  LS7: LookControl is a labelled radiogroup with one tab stop, arrow-key wrap, and modifier-key immunity
        jsxRender: ui/src/context/LookContext.jsx does not exist
  FAIL  LS8: Settings Appearance card shows Look above Appearance with updated copy on a brain, and is unchanged off a brain
        jsxRender: ui/src/context/LookContext.jsx does not exist
  FAIL  LS9: BrainTopBar picks plain or reversed logo and small mark by bar ground across all four Look x Appearance combinations
        jsxRender: ui/src/context/LookContext.jsx does not exist
  FAIL  LS10: switching looks by pointer or keyboard keeps the Look control top within 1px after layout and font reflow
        jsxRender: ui/src/context/LookContext.jsx does not exist
  FAIL  LS11: LookControl warms Kilim font before switching skin, bounds the wait at 120ms, and cancels stale rapid switches
        src/lib/look.js does not exist
  FAIL  LS12: only ui/src/skins/skin.js sets or removes data-skin, and LookContext delegates to it
        skin.js must export applyLook

brain-look-switch: 0 passed, 12 failed
```

The tests added with the stylesheets also failed first:

```
  FAIL  KM7: kilim.css comes in right after linen.css in the two places that need it, and only the files of the look name skin 1 or Kilim
        the two files that bring linen.css; got []
  FAIL  KB8: the brain's bar brings kilim-brain.css in right after linen-brain.css, and a build has its rules
        the bar alone brings it; got []
  FAIL  KB9: four links, the mark and the account button fit a bar 320 px wide
        they take 392 px
  FAIL  LS11: LookControl warms Kilim font before switching skin, bounds the wait at 120ms, and cancels stale rapid switches
        the control asks for both looks' faces once it is drawn; asked for []
  FAIL  LS13: ui/index.html asks for the chosen look's faces before the bundle, by the library's reading, only where a page wears a look
        240 disagree: /explorer/concepts stored=null cookie="": [], the library says linen
```
