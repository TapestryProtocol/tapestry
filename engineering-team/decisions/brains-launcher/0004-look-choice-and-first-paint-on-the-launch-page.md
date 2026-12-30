# ADR 0004: Look choice storage and first-paint script on the launch page

**Status:** Proposed
**Date:** 2026-12-29
**Story:** `engineering-team/stories/brains-launcher/14-a-choice-of-look-on-the-launch-page.md`

## Context

The launcher serves one static page from `deploy/launcher/public/` (`index.html`, `page.css`, `page.js`). Story 13 added
Linen (`data-skin="2"`) alongside Kilim (`data-skin="1"`) and made Linen the default. `deploy/launcher/lib/http.js`
sends `content-security-policy: frame-ancestors 'none'; base-uri 'none'; object-src 'none'`, with no `script-src` or
`default-src` directive forbidding inline scripts, and `deploy/edge/Caddyfile` adds no Content-Security-Policy header.

No concepts are touched; this is a browser-side preference on the standalone launch page.

## Options considered

### First-paint path

#### Option A — Inline synchronous script in `<head>` *(chosen)*
Place a tiny synchronous inline `<script>` in `<head>` before `<link rel="stylesheet" href="/page.css">`. It reads
`window.localStorage.getItem('tapestry_look')` inside `try/catch` and sets `document.documentElement`'s `data-skin` to
`'1'` when the value is `'kilim'` and `'2'` otherwise. Keep `<html lang="en" data-skin="2">` as the no-script default.

- For: prevents any flash of Linen when Kilim is stored; adds no extra HTTP request or fourth static file; leaves
  `deploy/launcher/lib/http.js` and `deploy/launcher/server.js` untouched; keeps the existing CSP unchanged.
- Against: if a future CSP adds `script-src 'self'` without a hash/nonce, this inline block would need to move to a
  non-deferred external script or carry a hash.

#### Option B — Fourth non-deferred external script file
Serve a small `/look.js` file from `<head>` and add it to `STATIC` in `lib/http.js`.

- For: works even under a strict `script-src 'self'` CSP.
- Against: adds a fourth static file and a blocking request, touches `lib/http.js`, and conflicts with story 13's
  three-file invariant.

### Control widget and placement

#### Option A — `role="radiogroup"` button pair in `<footer>` *(chosen)*
Place a `<footer>` after `<main>` holding a `role="radiogroup"` labelled by **Look**, with two `<button type="button"
role="radio">` choices named **Linen** and **Kilim**, roving `tabindex`, `aria-checked`, and arrow-key cycling.

- For: names both states explicitly (unlike a toggle switch), matches the keyboard and ARIA pattern of
  `AppearanceControl.jsx`, stays visible in every page state without moving existing markup, and shares clean styling
  across both skins using only existing `--tp-*` tokens.
- Against: keyboard arrow navigation must be handled explicitly in `page.js`.

#### Option B — Toggle switch
A single switch toggling between two states.

- Against: a switch does not communicate two equal named looks clearly.

#### Option C — Native `<fieldset>` with `<input type="radio">`
Visually hidden native radio inputs inside labels.

- For: native browser arrow-key handling.
- Against: visually hidden inputs complicate consistent focus-ring geometry under Kilim's slanted `clip-path` and differ
  from the app's existing `AppearanceControl` widget.

### Storage contract

- Key: `tapestry_look` in `window.localStorage` (browser-only; nothing sent to the server).
- Valid values: `'linen'` (maps to `data-skin="2"`) and `'kilim'` (maps to `data-skin="1"`).
- Default / fallback: any missing, unknown, or blocked read resolves to `'linen'` (`data-skin="2"`).

### Cross-subdomain starting-look cookie

Each brain runs on its own subdomain (`name.<host>`), so it cannot read the launch page's `localStorage` on `<host>`. To
let a brain opened from the same browser start in the look chosen on the launch page, the launch page mirrors valid
choices into a cookie:

- Name and value: `tapestry_look=linen` or `tapestry_look=kilim` (nothing else is ever written).
- When written: on each choice by pointer or keyboard, and once on load when `localStorage` already holds a valid
  value (so choices made earlier reach the cookie). With nothing valid stored, no cookie is written.
- Attributes: `Path=/; Max-Age=31536000; SameSite=Lax`, plus `Domain=<hostname>` when the hostname has a dot and is not
  an IP address (omitted on `localhost`, bare hostnames, and IPv4/IPv6 addresses), plus `Secure` when served over
  `https:`.
- Read and failure behaviour: the launch page still decides its own look exclusively from `localStorage` and never
  reads the cookie. A browser that refuses the cookie changes nothing else; the choice still applies and is saved in
  `localStorage`.
- Server impact: browsers send this cookie to this server and to every brain subdomain under it with each request. No
  server reads it.

## Decision

We chose **inline `<head>` script** (Option A), **`role="radiogroup"` button pair in `<footer>`** (Option A), and
client-only `localStorage` under `tapestry_look` (`linen` / `kilim`, default `linen`).

## Consequences

- Visitors who choose Kilim see Kilim from the first paint with zero extra network requests and zero server changes.
- Browsers send the `tapestry_look` cookie (`linen` or `kilim`) to the launcher and every brain subdomain under it on
  each request; no server reads it.
- The launcher continues serving exactly three static files (`index.html`, `page.css`, `page.js`).
- If a stricter `script-src` CSP is introduced later on the launcher, the inline `<head>` and post-footer scripts must
  be hashed or moved to non-deferred static scripts.
- Reading the `tapestry_look` cookie inside individual brains is implemented separately on the brain side.
- **Firmware reinstall required?** No.

## Implementation notes

- `deploy/launcher/public/index.html`: inline `<script>` in `<head>` before `/page.css`; `<footer class="foot">` after
  `</main>` with `#look-label`, `#look`, `#look-linen`, `#look-kilim`; short inline `<script>` directly after
  `</footer>` that sets `aria-checked` and `tabindex` using the same `tapestry_look === 'kilim'` rule before `page.js`
  runs (so the right choice is announced even while the deferred script is delayed or unavailable).
- The choice that is on is drawn from `data-skin` on the root (`[data-skin="1"] .look-choice[data-look="kilim"]` and
  `[data-skin="2"] .look-choice[data-look="linen"]`), not from `aria-checked`. A script after the stylesheet link waits
  for the stylesheet, and the browser may paint between the two. The `<head>` script sets `data-skin` before the
  stylesheet loads, so the drawing is right in the first paint and `aria-checked` follows a moment later.
- `deploy/launcher/public/page.css`: flex-column `body` keeping `.foot` at the window bottom on short pages without
  moving content above it; shared base layout and heights (`40px` wide, `44px` at `max-width:860px`) for `.look*`;
  dynamic `--toast-clear` padding under `.foot` when a fixed bottom message is visible (`.corner` on wide windows,
  `#list-wait` on narrow windows) without moving the messages; Kilim rules under `[data-skin="1"]` and Linen rules
  under `[data-skin="2"]` using only existing tokens.
- `deploy/launcher/public/page.js`: guarded read/write/sync/choose helpers, font pre-warming on hover/press/focus with
  a 120ms bounded wait before switching `data-skin` (the choice is stored at the press, before that wait, so leaving the
  page at once does not lose it), scroll anchoring so `#look` stays at the same viewport top after
  `draw()` and `fonts.ready`, modifier-key guard on arrow shortcuts, and `syncToastClear()` keeping `--toast-clear`
  in sync without disturbing DOM state or sending requests.
- `deploy/launcher/test/page-stand-in.js` and `deploy/launcher/test/page-look.test.js`: test-only updates.

## Out of scope

- Reading the `tapestry_look` cookie inside a brain instance (the launch page only writes it).
- Modifying the launcher HTTP handler, server, or Caddy edge configuration.
- Modifying anything under `ui/`.
