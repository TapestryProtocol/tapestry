# Test Plan: Story 1 — Brain front page and advanced menu

**Status:** Draft — awaiting owner approval
**Suite:** `test/brain-home.test.js` (stack-free Node JSX rendering via `test/helpers/jsxRender.js`, registered in `test/registry.js`)

## Test cases

| Case | Description | Covers |
|---|---|---|
| **a** | On v1 (`on: false`), signed-out, guest, and customer: `/` renders search with no Home UI, account menus show today's list, `/settings` omits `Advanced tools`, and per-host cache draws search immediately on a repeat v1 visit then corrects if live read says `on: true`. | AC1, AC2 |
| **b** | On a brain (`on: true` + owner or admin): `/` shows only `Looking at your brain…` while checking, then renders Home and shared top bar; `/search` routes to `BrainstormSearch`; search links point to `/search` on a brain. | AC1, AC2, AC7 |
| **c** | Each of the three Home states (New, Empty, In use) draws from its reads with exact text and button targets; In use renders all four parts in order, starts `rules/check-wire` last, and contains no Brainstorm search or graph picture. | AC3, AC5, AC6 |
| **d** | Four edge cases: `graph: 'starting'` polls and displays the starting message; `mayInstall: false` shows the owner-only message with no button; `own` count ignores warp/foundation/pack entries and treats missing `own: true` on success as `0`; failed reads display `Could not read your brain.` + `Look again` and never draw a state or a zero. | AC4 |
| **e** | `Added lately` prints `by you` for the signed-in pubkey and `by another key,` plus short npub for any other key, includes relative time with full date/time `title`, skips unnameable entries, and hides the section when none can be named. | AC5 |
| **f** | Check line covers all four states: loading (`Checking your brain…`), `tight: true` (`Everything is in order`), `tight: false` (`Something needs a look` linking to `/explorer/findings`), and error (`Could not check your brain.`). | AC5 |
| **g** | `Show advanced tools` switch starts off, sends `PUT /api/user-prefs` `{ showAdvancedTools: true }`, persists across remount, leaves a second pubkey off, and hides on non-brain installs. | AC10 |
| **h** | Shared account menu (`BrainstormUserMenu`, `BrainstormSearch` UserMenu, `Header`) with Advanced off and on, on a brain (including ExplorerFrame's `extraSection`) and off a brain; plus `BrainTopBar` current-page markers. | AC7, AC8 |
| **i** | `/advanced` with switch off and on, exact group order (`Explorer` first to `/explorer`), and completeness check against every non-stub link in `avatarMenuLinks.js`, `BrainstormUserMenu.jsx`, `Header.jsx`, and `Layout.jsx`. | AC11, AC12 |
| **j** | `EXPLORER_PATH` is `/explorer` and account menu `Explorer` link points to `/explorer`; `SETUP.open` is `Go to Home` and `SetupPage`'s final button navigates to `/`. | AC9 |
| **k** | `/connect` renders exact text in order, `Copy` transitions to `Copied`, owner gets `Add the key` link to `/legacy/manage-administrators.html`, admin gets `Only the brain's owner can add a key.`. | AC13 |
| **l** | None of the restricted words appear in Home, Connect, `BrainTopBar`, or `Advanced tools`; every fixed sentence in `src/lib/brainHomeWords.js` appears in no other source file under `ui/src/` or `src/lib/`. | AC14, AC15 |

## Mutation checks ("break it on purpose")

Run one at a time after all tests are green, confirming failure, then reverting cleanly:
1. Send `/` to search on a brain (case **b** fails).
2. Draw Empty state from a failed `list-wefts` read (case **d** fails).
3. Show `Advanced` in the menu with the switch off (case **h** fails).
4. Drop one sidebar destination from `src/lib/brainAdvancedLinks.js` (case **i** fails).
