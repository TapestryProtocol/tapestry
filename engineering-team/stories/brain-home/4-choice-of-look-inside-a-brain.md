# Story 4: Choice of look inside a brain

Status: Draft, waiting for the owners' approval.
Epic: `brain-home`
Date: 2026-12-29

## Background

A page of the app wears a skin as a value of `data-skin` on `<html>`: Linen is `'2'` and Kilim is `'1'`. The launch page lets a visitor pick between Linen and Kilim, stores that choice under `tapestry_look`, and writes a cookie of the same name for the whole server so a brain opened for the first time in that browser can read it.

Inside a brain, `skin.js` currently hardcodes Linen for every page that wears a skin, and `BrainTopBar` chooses the plain or reversed logo by Light or Dark alone. Kilim's bar is black in Light and yellow in Dark, so the logo rule must follow the bar's ground rather than the appearance alone.

## User-facing description

As the owner of a brain, I want to pick between Linen and Kilim in Settings and have a brain opened for the first time in this browser start in the look I picked on the launch page, so that the brain matches my preference and keeps a brain-specific override in this browser.

## Acceptance criteria

- AC1 (Pure look module and read order): `src/lib/look.js` has no DOM references and no requires, and is aliased as `@tapestry/look`. Two looks exist: `linen` (skin `'2'`, default) and `kilim` (skin `'1'`). Reading checks this site's `localStorage.tapestry_look` first, else the `tapestry_look` cookie, else `linen`. Hostile, malformed, encoded, duplicate, suffix-only, oversized, and throwing values all resolve cleanly with no error.
- AC2 (Site-only writes): Writing stores the normalized look under this site's `localStorage.tapestry_look` only. The app never writes `document.cookie`. Blocked or throwing storage returns `false` without throwing.
- AC3 (`skinFor` follows the choice): `skinFor(pathname, onBrain, look)` answers the chosen look's skin wherever it previously answered Linen, and `null` everywhere else. Which pages wear a skin does not change.
- AC4 (First wear at module load): When `ui/src/skins/skin.js` loads, it reads the browser's look (site storage, else cookie, else Linen) and the kept brain answer, so a returning visitor's first drawing is already right.
- AC5 (Live switch with no reload): A provider (`LookProvider`) exposes the current look and a setter that re-wears immediately with no reload on whatever skinned page is showing, saves to site storage only, and re-renders consumers.
- AC6 (Look radio group and keyboard): `LookControl` renders a radio group labelled "Look" with two choices, "Linen" and "Kilim". Only the checked option is a tab stop (`tabIndex=0`; the other `-1`). ArrowRight, ArrowDown, ArrowLeft, and ArrowUp move, choose, and wrap. While Alt, Ctrl, Meta, or Shift is held, the handler does nothing and cancels nothing.
- AC7 (Settings Appearance card): On a brain (both short Settings and full Settings), the Appearance card shows the Look control above the System, Light, and Dark choices, and its line reads: `"Choose a look, and System, Light or Dark. Both are kept in this browser only."` Off a brain (signed in or signed out), the Appearance card stays exactly as it is today: no Look control and its line reads `"Choose System, Light or Dark. It's kept in this browser only."`
- AC8 (Logo follows the bar's ground): `BrainTopBar` selects plain or `-reversed` for both the wide logo and the small mark by the bar's ground: Linen+Light plain, Linen+Dark reversed, Kilim+Light reversed, Kilim+Dark plain.
- AC9 (The control keeps its place): Switching looks by pointer or keyboard keeps the Look control's top in the window within 1px wherever the page can scroll by the difference. Where it can't, at the top or on a page that fits its window, the control moves by what the two looks' headings differ, and the option pressed stays under the pointer.
- AC10 (One owner of `data-skin`): `ui/src/skins/skin.js` stays the only code that sets or removes `data-skin`.
- AC11 (The right face from the first word): `ui/index.html` adds the chosen look's faces to the page before the app loads, wherever the page wears a look, and they stay when the window changes size. Settings asks for both looks' faces once the control is drawn. No word shows in another face first, on a load or on the first switch, unless a font takes longer than the app itself or the switch waits its full 120 ms.
- AC12 (Both sheets are in): `kilim.css` is imported right after `linen.css`, and `kilim-brain.css` right after `linen-brain.css`. On a phone 320px wide, Kilim's bar holds four links as Linen's does.

## Concepts touched

None. The story changes browser appearance state only and reads or writes nothing in the graph.

## Out of scope

- Anything under `deploy/launcher/`.
- New rules in the skins' stylesheets, except the four-link bar's in `kilim-brain.css`.
- Which pages wear a skin, the bar a signed-out visitor sees, threads, or layout.
- Storing a look on the server or in the brain's data; the choice is per browser.

## Open questions

- Another tab that is already open keeps its look until it is reloaded, as it does for Light and Dark. Should it follow at once?

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0002-look-choice-and-logo-ground.md`
- Test plan: `engineering-team/stories/brain-home/4-choice-of-look-inside-a-brain.test-plan.md`
