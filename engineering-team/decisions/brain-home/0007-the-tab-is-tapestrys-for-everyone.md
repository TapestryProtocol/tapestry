# ADR 0007: The tab is Tapestry's for everyone

Status: Proposed. The owners have not approved it.
Date: 2026-12-31
Story: `engineering-team/stories/brain-home/11-the-tab-on-a-brain-for-everyone.md`

## Context

ADR brain-home/0006 gave a brain's tab the Tapestry mark for whoever gets the line of ADR brain-home/0004, the owner and the admins. Its reason was that an icon that differs tells a visitor that the install is a brain. The owners have now decided that the tab is Tapestry's for everyone, and they accept what a visitor learns from it.

Three things stand in the way of that. The static folders in `src/app.js` answer for page files before there is a session, so the older pages at `/pages/`, `/control/` and `/legacy/pages/`, the old graph app at `/kg/` and the app's own file at `/index.html` never met the code that sets the icon. A private brain refuses a visitor every file that isn't on the list in `src/lib/readAccess.js`, and the mark wasn't on it. And the app set Brainstorm's icon again once it knew that the caller isn't told.

## Options considered

### Option A: Build a second page for brains

The build would make one page for each kind of install. Pros: no page is changed when it is sent. Cons: one image serves both kinds, so the server would still choose, and the older pages aren't built at all.

### Option B: Change the page as it is sent, for everyone on a brain

The step that sets the icon today would run for every caller, and the line would be added after it for the owner and the admins. Pros: one place, and the browser asks for the right icon first. Cons: the static folders need a step above them, and a private brain has to open the mark's file.

### Option C: Let the app change the tab

Pros: no change on the server. Cons: the browser asks for the old icon first, and the older pages don't run the app.

## Decision

We chose Option B.

### Decision 1: Everyone's part and the owner's part

`withBrainTab` in `src/lib/brainHome.js` gives a page the brain's icon and a title that doesn't say Brainstorm. Everyone on a brain gets that. A title that joins the word to something else with " - ", at its start or its end, keeps the rest: "Brainstorm - Profile Search" is "Profile Search". So someone with several older pages open can tell the tabs apart. Any other title that says Brainstorm becomes Home's heading. `withBrainMark` does the same and adds the line, for the owner and the admins. The icon's address is written once, in that file, and Home's heading once, in `src/lib/brainHomeWords.js`.

### Decision 2: Every page file

ADR brain-home/0008 replaces this decision's first paragraph and the line's part of the second: a brain now serves four of the older pages, to its owner and its admins, and they have the line. The tab is as written here.

`brainPages` in `src/middleware/appPage.js` stands above the static folders and below the read gate. When the app starts on a brain it lists the page files in `public/`, and a request for one of them is answered with the brain's tab. A request can only reach a file on that list. A piece of a page, which has no `<head>` and which other pages load, goes out as it is.

There is no session at that point, so nobody gets the line there, as nobody did before. `/favicon.ico`, which a browser asks for when an answer names no icon, redirects to the mark. The API's documentation gets the icon through its own setting, as Task Queues already does.

### Decision 3: What a private brain opens

The list in `src/lib/readAccess.js` gets one entry, `GET /brand/tapestry-mark-small.svg`. The file is part of the build and is the same in every install, so asking for it tells nothing about the install that answers. The list is one for all installs, so a private install that is not a brain opens the file too. Nothing else it answers has changed. `/brainstorm.svg` stays open, because an install that isn't a brain still names it. `/favicon.ico` stays closed.

### Decision 4: What a visitor learns

| Caller | Before | After |
|---|---|---|
| Not signed in, private brain | The sign-in page says "This brain is private", as it does on every private install, a brain by its firmware or not. Nothing sets the two apart | The tab's icon and title say that the install is a brain |
| Not signed in, public brain | `/api/status` names the firmware | The tab says it as well |
| Signed in, neither owner nor admin | As the two rows above | As the two rows above |
| Owner or admin | The line, the icon and `setup-status` say it | The same, and the title no longer says Brainstorm |

Nothing else is added for a visitor. The page holds no name, no owner, no look and no line, and it is the same on every brain of one build.

### Decision 5: The browser leaves the tab alone

`wearTabIcon` is gone. The server's page already has the right icon and title for every caller, so a sign-in or a sign-out without a page load has nothing to change, and no code is left that could put the old ones back. A page that sets a title of its own puts back the one it found, which is the server's.

### Decision 6: Caches

Every page a brain changes has `Cache-Control: private, no-cache` and an `ETag` made from what is sent. All callers who don't get the line get the same page and the same tag. The owner's page has another, and the page as built had a third, so a kept copy of one never passes for another.

## What this replaces

- In ADR brain-home/0004: the "After" column of Decision 1's table for everyone but the owner and the admins, and the sentence that a page without the line tells nobody anything, which now holds for the line alone. Who gets the line, and Decisions 2 to 5, stand.
- In ADR brain-home/0006: the table in Decision 1, all of Decision 2, and the sentence in Decision 3 that the other older pages go out as before. The list of three pages stays, for the line. Decision 4, and the choice of the picture, stand.

## Consequences

- A brain reads and changes a page file for every page it sends, where it streamed the file before.
- An older page has the brain's tab when it is one that a brain keeps (ADR brain-home/0008).
- The older pages named only "Brainstorm" all say "Your brain" now, so those tabs still can't be told apart. "Brainstorm Customer Sign Up" says it too.
- A visitor of someone else's public brain reads "Your brain" in the tab.
- A visitor who opens a private brain's `/api/ready` or `/robots.txt` in a tab sees no icon, because `/favicon.ico` is closed.
- A tab that was open through the update keeps what it had until it is loaded again.
- `vite`'s own dev server sends `ui/index.html` as it is, and the app no longer changes it. A developer sees Brainstorm's icon there on every screen, and "Brainstorm Search" on each screen that sets no title.
- Firmware reinstall required? No.

## Implementation notes

- `src/lib/brainHome.js`: `withBrainTab(html)` and `withBrainMark(html)`; `BUILT_ICON` and `wearTabIcon` removed.
- `src/middleware/appPage.js`: `brainPages`; `sendAppPage` and `sendOlderPage` as above.
- `src/app.js`: mounts `brainPages`, and gives the API's documentation its icon.
- `src/lib/readAccess.js`, `test/fixtures/read-access/always-open.json` and `deploy/launcher/test/read-access.js`: the one address.
- `ui/src/context/BrainModeContext.jsx`: no longer touches the tab.

## Out of scope

- What the pages themselves say or draw.
- The Neo4j Browser, which the app doesn't send.
