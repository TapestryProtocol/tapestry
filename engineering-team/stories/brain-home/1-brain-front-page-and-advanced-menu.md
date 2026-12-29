# Story 1: Brain front page and advanced menu

**Status:** Draft — awaiting owner approval
**Epic:** `brain-home`

## Background

On a firmware v2 brain, signing in as owner or admin currently opens nostr profile search at `/`. Nothing on `/` explains whether the brain needs setup, is ready and empty, or is in use. In addition, the account menu's `Explorer` link goes directly to `/explorer/concepts` (skipping `/explorer`'s setup check), and the account menu exposes older dashboards to everyone.

This story adds a front page (`Home`) at `/` for a firmware v2 brain (`lifecycle/setup-status` returns `on: true`) viewed by its owner or an admin. Everywhere else — firmware v1 installs, signed-out visitors, guests, and customers — behavior stays as it is today (except the two link updates noted in AC9).

No server route, response shape, or access rule changes in this story.

## Acceptance criteria

- **AC1 (`/` and `/search`):** On a brain, `/` draws Home and Brainstorm search moves to `/search`. On a brain, links that pointed to search at `/` point to `/search`. Everywhere else `/` remains search.
- **AC2 (No false start):** While determining whether the current install is a brain, `/` renders only `Looking at your brain…`. The last answer is cached per host in browser storage so a v1 owner sees search without extra delay, then corrected if the live read differs.
- **AC3 (Three Home states):**
  - New (`needsSetup`): heading `Set up your brain`, sentence `Your brain is new. Install its two pieces and it is ready to use.`, button `Set up your brain` to `/explorer/setup`.
  - Empty (set up, zero entries made inside the brain from `lifecycle/list-wefts` `own` weft): heading `Connect your assistant`, sentence `Your brain is ready and empty. Connect an assistant so it can add what you tell it and answer from it.`, button `How to connect` to `/connect`.
  - In use (set up, own count greater than zero): the four parts of AC5.
- **AC4 (Edges):**
  - `graph: 'starting'`: renders `Your brain is starting. This page looks again by itself.` and polls every few seconds until the answer changes.
  - Setup needed with `mayInstall` false: heading `Set up your brain`, sentence `This brain is not set up yet. Its owner can set it up.`, no button.
  - Own count reads only the `own: true` weft (`inGraph`) from `lifecycle/list-wefts`; missing `own: true` on a successful read is `0`.
  - Any failed read (`setup-status`, `list-wefts`, `graph/history`, or `graph/lookup-nodes`): renders `Could not read your brain.` and button `Look again`. Never draws a state or a zero from a failed read.
- **AC5 (In use, four parts in order):**
  1. Search field labeled `Search your brain`, submitting to `/explorer/search?q=<query>`.
  2. One figure: `Things you've added` with the own count.
  3. `Added lately`: five newest nameable changes from `graph/history` resolved via `graph/lookup-nodes` (`by you` for the signed-in pubkey, `by another key, <short npub>` for any other key; relative time text with full date/time in `title`). Unnameable changes are skipped; the section is omitted if none can be named.
  4. Check line from `rules/check-wire` started last: `Everything is in order` (`tight: true`), `Something needs a look` linking to `/explorer/findings` (`tight: false`), `Checking your brain…` (loading), `Could not check your brain.` (failed).
- **AC6 (Scope of Home):** Brainstorm search and graph pictures do not appear on Home.
- **AC7 (Shared top bar):** On a brain, Home (`/`), Connect (`/connect`), Advanced (`/advanced`), and Settings (`/settings`) share one top bar displaying the host, `Home`, `Settings`, and `Advanced` only when enabled. The current page is marked visually and with `aria-current="page"`.
- **AC8 (Shared account menu):** Driven from the shared module `ui/src/config/avatarMenuLinks.js` (kept import-free). On a brain with Advanced off, the account menu offers only `Home`, `Settings`, the appearance choice, and `Sign out` (including on `/explorer/setup`). With Advanced on, it offers `Home`, `Advanced`, and everything it offers today.
- **AC9 (Two link updates):** `EXPLORER_PATH` in `ui/src/config/avatarMenuLinks.js` becomes `/explorer`. On the Set up page, the final button reads `Go to Home` (`SETUP.open` in `src/lib/explorerWords.js`) and navigates to `/`.
- **AC10 (Switch in Settings):** On `/settings` on a brain only, a section headed `Advanced tools` with sentence `Shows the Explorer and the older dashboards in the menu. Only you see this change.` and switch `Show advanced tools`, off by default. Persisted per person via `/api/user-prefs` (`showAdvancedTools`) and cached per pubkey in browser storage.
- **AC11 (Advanced page at `/advanced`):** With the switch off, displays `Advanced tools are off. Turn them on in Settings.` and a link to `/settings`. With the switch on, displays link groups in order: `Explorer` (first, `/explorer`), `Graph database`, `Trust scores`, `Nostr` (including Brainstorm search at `/search`), `Connect by command`, `Administration`, `Other`.
- **AC12 (Completeness):** Every non-stub destination offered to an owner in today's account menu or control panel sidebar is linked from `/advanced`.
- **AC13 (Connect page at `/connect`):** Heading `Connect your assistant`, exact kit instructions, host address with `Copy`/`Copied` button, `Add the key` link to `/legacy/manage-administrators.html` for owners (or `Only the brain's owner can add a key.` for admins), and the one-link status sentence.
- **AC14 (Plain vocabulary):** Home, Connect, the shared top bar, and the `Advanced tools` section never use restricted technical terms (`stem`, `pack`, `firmware`, `concept`, `node`, `instance`, `tapestry`). `/advanced` retains existing names.
- **AC15 (Single source of words):** All fixed UI strings live once in `src/lib/brainHomeWords.js` and are not duplicated across other source files.
- **Styling:** Plain semantic markup using existing app tokens, no inline styles, no fixed pixel sizes in components, no new rules in `ui/src/styles.css`.

## Boundaries

- No server changes (`src/api/`, `src/operations/`, `src/middleware/`, `src/app.js`, `docker/`).
- No changes to `deploy/launcher/` or protected firmware/rulebook paths.
- Keep `ui/src/config/avatarMenuLinks.js` import-free.
