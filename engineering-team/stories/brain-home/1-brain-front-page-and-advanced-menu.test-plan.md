# Test Plan: Story 1, Brain front page and advanced menu

Status: Draft, awaiting owner approval.
Suite: `test/brain-home.test.js` (stack-free Node JSX rendering via `test/helpers/jsxRender.js`, registered in `test/registry.js`).

## Test cases

| Case | Description | Covers |
|---|---|---|
| a | On v1 (`on: false`), signed-out, guest, and customer: `/` renders search with no Home UI, account menus show today's list, `/settings` omits `Advanced tools`, and per-host cache draws search immediately on a repeat v1 visit then corrects if live read says `on: true`. | AC1, AC2 |
| b | On an uncached host, `/` draws search immediately with no loading line and switches to Home when `on: true` arrives; on a cached `yes` host, `/` shows the shared top bar, `h1` `Your brain`, and `Looking at your brain…` while checking; `/search` routes to `BrainstormSearch`; `/connect` and `/advanced` receive `notFound={<NotFound />}`; search links point to `/search` on a brain. | AC1, AC2, AC7 |
| c | Each of the three Home states (New, Empty, In use) draws from its reads with exact text and button targets; In use renders all four parts in order, starts `rules/check-wire` last, and contains no Brainstorm search or graph picture. | AC3, AC5, AC6 |
| d | Four edge cases: `graph: 'starting'` polls and displays the starting message; `mayInstall: false` shows the owner-only message with no button; `own` count ignores warp, foundation, and pack entries and treats missing `own: true` on success as `0`; failed reads display `Could not read your brain.` and `Look again` and never draw a state or zero. | AC4 |
| e | `Added lately` prints `by you` for the signed-in pubkey and `by another key,` plus short npub for any other key, includes relative time with full date and time `title`, skips unnameable entries, and hides the section when none can be named. | AC5 |
| f | Check line covers all four states: loading (`Checking your brain…`), `tight: true` (`Everything is in order`), `tight: false` (`Something needs a look` linking to `/explorer/findings`), and error (`Could not check your brain.`). | AC5 |
| g | `Show advanced tools` switch starts off, sends `PUT /api/user-prefs` `{ showAdvancedTools: true }`, persists across remount, leaves a second person off, and hides off a brain. | AC10 |
| h | Shared account menu (`BrainstormUserMenu`, `BrainstormSearch` UserMenu, `Header`) with Advanced off and on, on a brain (including ExplorerFrame's `extraSection`) and off a brain; `BrainTopBar` marks the current page. | AC7, AC8 |
| i | `/advanced` with switch off and on, exact group order (`Explorer` first to `/explorer`), and completeness check against every non-stub link in `avatarMenuLinks.js`, `BrainstormUserMenu.jsx`, `Header.jsx`, and `Layout.jsx`. | AC11, AC12 |
| j | `EXPLORER_PATH` is `/explorer` and account menu `Explorer` link points to `/explorer`; `SETUP.open` is `Go to Home` and `SetupPage`'s final button navigates to `/`. | AC9 |
| k | `/connect` renders exact copy in order, `Copy` transitions to `Copied`, owner gets `Add the key` link to `/legacy/manage-administrators.html`, admin gets `Only the brain's owner can add a key.`. Story 14 changed this test and added k2 and k3. | AC13 |
| l | Restricted words stay off Home, Connect, top bar, and `Advanced tools`; fixed sentences in `brainHomeWords.js` are not repeated in other source files (exempting staging's separate `src/lib/explorerWords.js`). | AC14, AC15 |
| m | Home re-reads setup status when opened again without a page reload, transitioning from New to Empty after setup completes. | AC4 |
| n | Signed-out, guest, customer, and uncached hosts never show `Looking at your brain…` and write nothing to the per-host cache. | AC2 |
| o | On a host whose stored answer is `yes`, Home, Connect, Advanced, and Settings show the shared top bar and loading line while session, role, setup status, or preferences are still pending. | AC2, AC3 |
| p | `/connect` and `/advanced` render `NotFound` off a brain or for signed-out, guest, and customer visitors. | AC11, AC13 |
| q | Long URL and 64-character id wrap inside `Added lately` using `overflow-wrap: anywhere` without breaking short words into letters. | AC16 |
| r | Copy failure shows `Could not copy. Select the line and copy it.` with selectable text (the address before story 14); failed Advanced save reverts the switch and stored value and shows `Could not save. Try again.`. | AC10, AC13 |
| s | `BrainTopBar` carries `title={host}`; `brain.css` sets keyboard focus ring scoped to `.brain-top-bar`, single-row top bar with ellipsis host, `--bsp-ink-2` for grey text, page and section heading sizes, sibling heading size for `Advanced tools` on `/settings`, 20px weight 600 figure, 64px top bar, `38rem` measure, and 44px accent button; `BrainHome.jsx` uses uncolliding `.brain-read-error`. | AC7, AC16 |
| t | Home renders `h1` `Your brain` in checking, starting, failed-read, and in-use states; New and Empty keep their own headings; tab titles match each brain page. | AC16 |
| u | `src/lib/brainAdvancedLinks.js` omits working placement labels; `test/fiber/setup.ui.e2e.js` expects `Go to Home` and `/`; epic, story, and test plan use plain sentences. | AC9, AC11 |
| v | On a brain with Advanced off, `/settings` shows only `Your Profile`, `Appearance`, and `Advanced tools`; with Advanced on it shows all cards; off a brain Settings is unchanged. | AC10 |
| w | `Added lately` lists only whole-thing addition change kinds (`element-created`, `concept-created` via `concept`, `set-created`, and `item-adopted`) and excludes parts (`atom-created`, `value-node-created`, `property-added`, core nodes), mixed `nodes-added` import batches, edits, deletes, links, exports, and parent-node fallbacks. | AC5 |
| x | Late `firmware` arrival still lets Home re-read after setup, and returning during an in-flight read waits for that read instead of starting a second. | AC4 |
| y | Once Home has drawn, late `firmware` and later reads keep the page and search input value on screen until the answer differs. | AC4 |
| z | Failed `setup-status` read for an owner or admin on `firmware: 'v2'` renders `Could not read your brain.` and `Look again` even when browser storage holds `no`. | AC4 |

## Deliberate breaks

Run one at a time after tests are green, confirming failure, then reverting:
1. Send `/` to search on a brain (case b fails).
2. Draw Empty state from a failed `list-wefts` read (case d fails).
3. Show `Advanced` in the menu with the switch off (case h fails).
4. Drop one sidebar destination from `src/lib/brainAdvancedLinks.js` (case i fails).
