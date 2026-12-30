# ADR 0002: Look choice and bar logo ground

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-29
**Story:** `engineering-team/stories/brain-home/4-choice-of-look-inside-a-brain.md`

## Context

Each page that wears a Tapestry skin sets `data-skin` on `<html>`: `'2'` for Linen and `'1'` for Kilim. Previously `ui/src/skins/skin.js` always picked Linen, and `BrainTopBar` chose between the plain and reversed Tapestry logo files using `data-appearance` alone.

The launch page lets a visitor choose Linen or Kilim and writes `tapestry_look` in its own storage and as a server-wide cookie so that every brain subdomain can read the initial preference. Inside a brain, an owner needs to be able to override that choice in Settings without overwriting the server-wide cookie.

## Options considered

### Option A: Write both site storage and the parent-domain cookie from the brain

Pros: changing the look in one brain would change it everywhere. Cons: a brain would need to know its parent domain, one brain's choice would override other brains unexpectedly, and writing cookies from the client adds scope and attribute risk.

### Option B: Read site storage, else cookie, else Linen; write site storage only

Pros: the launch page's choice carries cleanly into any brain opened for the first time in that browser, each brain's own choice overrides the cookie for that brain without needing to know its parent domain, and the app never mutates cookies. Cons: changing the look inside one brain does not automatically update another brain or the launch page.

## Decision

We chose **Option B**.

### Decision 1: Read order and site-only writes

`src/lib/look.js` defines two looks (`linen` -> `'2'`, default; `kilim` -> `'1'`). Reading checks:

1. This site's `localStorage.tapestry_look`, if it is strictly `'linen'` or `'kilim'`.
2. Else the `tapestry_look` cookie from `document.cookie`, if the first matching cookie's value is strictly `'linen'` or `'kilim'`.
3. Else `'linen'`.

Cookie parsing is written by hand without regexes or `decodeURIComponent`, iterates linearly with `;` and `=`, rejects names that only end in `tapestry_look`, skips ASCII spaces and tabs only, returns immediately on the first exact `tapestry_look` match (even if its value is invalid), and checks lengths before slicing so oversized values stay cheap. Writing stores only in `localStorage.tapestry_look`; the app never writes `document.cookie`.

### Decision 2: Look applies wherever a skin is worn; control shows only on a brain

`skinFor(pathname, onBrain, look)` returns the chosen look's skin wherever it previously returned Linen (the Explorer and sign-in page on every install; Home, Connect, Advanced, and Settings on a brain) and `null` everywhere else. The `LookControl` radio group renders only inside Settings' Appearance card when `onBrain` is true, above the System, Light, and Dark choices, keeping non-brain installs' Settings card unchanged.

On a brain, the Appearance card's sentence becomes: `"Choose a look, and System, Light or Dark. Both are kept in this browser only."` Off a brain, it stays: `"Choose System, Light or Dark. It's kept in this browser only."`

### Decision 3: Bar logo follows the bar's ground

Kilim's top bar is black in Light and yellow in Dark, opposite to Linen's light-in-Light and dark-in-Dark bar. `BrainTopBar` uses `barUsesReversedLogo(look, appearance)` for both the wide logo and the small mark:

| Look | Appearance | Bar ground | Logo file |
|---|---|---|---|
| Linen | Light | light | plain |
| Linen | Dark | dark | reversed |
| Kilim | Light | black | reversed |
| Kilim | Dark | yellow | plain |

### Decision 4: Single owner of `data-skin`, shared classes, scroll pinning, and font pre-warming

- `ui/src/skins/skin.js` stays the sole module that sets or removes `data-skin` via `wear`, `usePageSkin`, and exported `applyLook`. `LookContext` calls `applyLook` on every change and stores to site `localStorage` only.
- `LookControl` reuses `.bs-appearance`, `.bs-appearance-card`, and `.bs-appearance-option` (with `.is-active`) so existing skin rules style it. Two minimal layout classes, `.brain-look-control` and `.brain-look-label`, sit in `ui/src/pages/brain-home/brain.css`.
- Switching looks notes the control's viewport `top` before the change and scrolls by the difference afterward (immediately, in `useLayoutEffect`, and once `document.fonts.ready` settles) so the control stays within 1px of its position wherever the page can scroll that far. At the top of a page, or on one that fits its window, it moves by what the two looks' headings differ (at most 15px). Focus uses `{ preventScroll: true }`.
- Font specs live in `FONT_SPECS` inside `src/lib/look.js` (outside `ui/src/` so font-name isolation checks in `ui/src/` stay intact). `LookControl` calls `document.fonts.load` once it is drawn, on pointer enter, pointer down, focus, and before switching, bounded at 120 ms so an unavailable or stalled font never blocks switching.
- A second script in `ui/index.html` adds the chosen look's faces to the page before the bundle loads, by a hand copy of `readLook` and `skinFor` that LS13 checks. The stylesheets alone ask for a face only when the first word is drawn, so the first 12 to 18 frames were in another face, in Linen too. A preload link was tried and left out: the first time a window crosses a breakpoint the browser asks for those files again, and the words change face for about ten frames. Faces added by script stay.

## Consequences

- A brain opened for the first time in a browser inherits the launch page's look from the server-wide cookie.
- A brain owner can pick Linen or Kilim per brain without affecting other brains or the launch page.
- `BrainTopBar` keeps high-contrast branding in all four Look x Appearance combinations.
- Two new layout classes (`.brain-look-control` and `.brain-look-label`) are available for skin stylesheets to refine if needed.
- `SignIn.jsx` and `ExplorerFrame.jsx` import `kilim.css` right after `linen.css`, and `BrainTopBar.jsx` imports `kilim-brain.css` right after `linen-brain.css`. A page has both looks' rules, and `data-skin` says which hold.
- Opening Settings on a brain fetches the other look's faces as well, about 100 KB for Kilim, once per browser.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/lib/look.js`: pure CJS module, zero requires, zero DOM, aliased as `@tapestry/look` in `ui/vite.config.js` and added to `build.commonjsOptions.include`.
- `ui/src/skins/skin.js`: exports `LINEN`, `KILIM`, `skinFor(pathname, onBrain, look)`, `readBrowserLook()`, `applyLook(look)`, `usePageSkin(onBrain)`.
- `ui/src/context/LookContext.jsx`: `LookProvider` and `useLook()`.
- `ui/src/main.jsx`: wraps app inside `<LookProvider>`.
- `ui/src/components/LookControl.jsx`: radio group with modifier-safe arrow keys, scroll pinning, and font pre-warming.
- `ui/src/pages/brain-home/brain.css`: layout rules for `.brain-look-control` and `.brain-look-label`.
- `ui/src/pages/BrainstormSettings.jsx`: `AppearanceCard` accepts `onBrain` prop.
- `ui/src/components/BrainTopBar.jsx`: uses `barUsesReversedLogo(look, resolved)`.

## Out of scope

- Launch page cookie writing (`deploy/launcher/`).
- New rules in the four skin stylesheets, except the four-link bar's in `kilim-brain.css`.
- Persisting look preference on the server or in Neo4j.
- Changing which routes wear a skin or how signed-out visitors see the bar.
