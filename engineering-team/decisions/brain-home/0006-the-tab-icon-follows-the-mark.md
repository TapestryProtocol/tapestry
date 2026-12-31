# ADR 0006: The tab icon follows the mark

Status: Proposed. The owners have not approved it.
Superseded in part by: ADR `brain-home/0007` (2026-12-31, proposed), on who gets the icon and on the browser's part.
Date: 2026-12-30
Story: `engineering-team/stories/brain-home/10-the-tab-icon-on-a-brain.md`

## Context

On a brain the browser's tab should show the Tapestry mark. Who may know that an install is a brain is settled in ADR brain-home/0004: the server adds a line to the page for the owner and the admins, and everyone else gets the page as it was built. An icon that differs says the same thing as that line, so it needs the same rule.

`ui/public/brand/tapestry-mark-small.svg` holds the drawing the launch page has in its tab. Brainstorm's icon is `/brainstorm.svg`.

## Options considered

### Option A: The app sets the icon

The app changes the icon once the install has said that it is a brain. Pros: no server change, and it covers a sign-in without a page load. Cons: the browser asks for the old icon first. In Chromium, on a first visit as the owner, it asked for `/brainstorm.svg` and then for the mark on each of five screens tried.

### Option B: The server sets the icon, for those who get the line

Pros: the browser asks for the right icon first, before any script runs, and a browser that ignores later changes to an icon still has the right one. Cons: it doesn't follow a sign-in or a sign-out without a page load.

### Option C: Both, from one definition

Pros: covers what each leaves out. Cons: two places act, so a test has to hold them together.

## Decision

We chose Option C.

### Decision 1: One rule and one definition

`withBrainMark` in `src/lib/brainHome.js` adds the line and puts the brain's icon in place of the one the page names, in the same step. A page therefore has the brain's icon if it has the line, and otherwise not. The two addresses, and `wearTabIcon` for the browser, stand in the same file.

| Caller | Icon before | Icon after |
|---|---|---|
| Owner or admin of a brain | Brainstorm's | The Tapestry mark |
| Anyone else on a brain | Brainstorm's | The same, byte for byte |
| Everyone on an install that isn't a brain | Brainstorm's | The same, byte for byte |

### Decision 2: The browser waits for the answer

`BrainModeProvider` calls `wearTabIcon` only when it has settled whether this is a brain for this person. A "yes" kept from an earlier visit doesn't change the icon by itself. The kept answer belongs to the browser and not to the person, and whoever may know already has the icon from the server.

### Decision 3: Older pages the app links to

`sendOlderPage` sends the legacy dashboard, Manage Administrators and a task's details the way the app's page is sent, so the same callers get the line and the icon. The list is in `src/lib/brainOlderPages.js` (ADR brain-home/0008), and test TI5 holds it to the links in the app. The other older pages go out as before.

Task Queues is another project's page with an icon of its own. Only the owner gets it, so on a brain its icon is set when it is mounted.

### Decision 4: A new address, and no version number

The mark has another address than the old icon, so a browser that stored the old one asks for the new one on the next load. Nothing else is needed.

## Consequences

- A tab that was open through the update keeps the old icon until it is loaded again.
- A visitor of a private brain sees Brainstorm's icon on the sign-in page, before the owner's session begins.
- The three older pages now come with `Cache-Control: private, no-cache` for the owner and the admins, as the app's page does.
- An older page that gets a link in the app has to join the list, or TI5 fails.
- On a dark tab strip the mark's dark rows are faint, as they are on the launch page.
- `vite`'s own dev server doesn't set the icon. The app changes it when the answer comes.
- Firmware reinstall required? No.

## Implementation notes

- `src/lib/brainHome.js`: `BRAIN_ICON`, `BUILT_ICON`, `withBrainMark(html)` and `wearTabIcon(doc, onBrain)`.
- `src/middleware/appPage.js`: `sendOlderPage(file, req, res)` and `LINKED_OLDER_PAGES`; `serveHtmlFile` in `src/app.js` uses it.
- `ui/src/context/BrainModeContext.jsx` and `src/manage/taskQueue/queue/bullBoardMount.js`: as above.

## Out of scope

- Any title.
- An icon for dark tab strips.
