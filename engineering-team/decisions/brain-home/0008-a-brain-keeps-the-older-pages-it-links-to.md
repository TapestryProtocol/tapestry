# ADR 0008: A brain keeps the older pages it links to

Status: Proposed. The owners have decided who gets the pages (Decision 2). They have not approved the rest.
Date: 2026-12-31
Story: `engineering-team/stories/brain-home/12-the-older-pages-a-brain-keeps.md`

## Context

A brain is one person's own place. The older Brainstorm tools in `public/` are for an install that serves many people, and they are not part of a brain. Its app links to three of them, and one of those opens a fourth.

One image serves brains and other installs, so the files are in both. A page file has several addresses. The static folders in `src/app.js` answer for it at `/`, `/control/` and `/legacy/`, and two routes know the pages by name.

## Options considered

### Option A: Leave the files out of a brain's image

Pros: nothing to decide when a page is asked for. Cons: one image would become two, and an install's kind is a setting that can be read only when it starts.

### Option B: Refuse the addresses of the other pages

Pros: small. Cons: one file has many addresses and spellings, and a new page would be served until someone added it to the list.

### Option C: Decide by the file, from a list of what is kept

The step that already stands above the static folders on a brain finds the file a request leads to, and looks it up in a list of kept files. Pros: a file has one name however its address is spelled, and a new page isn't served on a brain until it is put on the list. Cons: a brain looks at the disk for each page or file asked for.

## Decision

We chose Option C.

### Decision 1: One list

`src/lib/brainOlderPages.js` holds the kept pages, by their paths under `public/`, each with its addresses, and the pieces the pages load. `brainPages`, `sendOlderPage` and the tests read it. Test TI5 holds it to the links in the app.

### Decision 2: The old tools on a brain are for its owner and admins

`getsOlderPages` in `src/middleware/appPage.js` is the one place that says so, and it asks what ADR brain-home/0004 asks before it gives a page the line: is this the owner or an admin. Everyone else gets the plain `Not found` for a kept page, the same as for any other. A local caller without a session is neither, and gets it too.

The account menus follow. In `ui/src/config/avatarMenuLinks.js` the entry Legacy Dashboard is for the owner and the admins on a brain, by the firmware that `/api/status` names. Until the app has that answer the entry shows, as it does off a brain.

### Decision 3: The file decides

`brainPages` asks the disk for the real path of what a request leads to, below `public/`, and reads the path both as it is and without `/control` or `/legacy` at its start. When that is an `.html` file, the step answers and the static folders don't see the request. The step runs the app's own session step, for those requests alone, because it stands above the place where the app mounts it. The app builds that session step once and uses it in both places. When the session can't be loaded there, the caller counts as nobody. A kept page's own address passes on to where the session step is mounted, and there it answers a failure of the store with `500` at every address. The static folders on a brain no longer look for an `index.html` or add a slash to a folder's address.

### Decision 4: One address each

A kept page is served at its own address under `/legacy/`, and the dashboard at `/legacy/` and `/legacy/index.html`. Its other addresses answer the owner and the admins with a `302` to it. The address comes from the list and the query from the request.

The redirect has `Cache-Control: private, no-cache`, and so has the plain `Not found` on a brain, for a name that is no file too. At one address the owner gets a page or a redirect and someone else gets `Not found`, so a cache that people share keeps none of them. Off a brain the plain answer has no such header.

### Decision 5: The pieces, and links to pages that aren't there

The kept pages' script asks for a header, a footer and one of six menus. On a brain each of the six is the menu in `src/middleware/brainPieces/`, which has the entries of the owner's menu that lead to kept pages. The footer there is the usual one without its links to pages a brain doesn't keep. The two files are outside `public/`, so no install gets a new address.

A link inside a kept page to a page that a brain doesn't keep carries `data-not-on-a-brain`, and a brain adds one style rule to the page's head that hides what carries it. Links that only a customer or a guest can see are left, since neither gets the page.

### Decision 6: Values as text

The kept pages and `public/pages/grapevine-analysis.html` write the names and values they show as text, and encode one that goes into a link's address. The task page builds its elements and sets their text. These files are the same in every install.

## What this replaces

- In ADR brain-home/0007: in Decision 2, that every page file is answered with the brain's tab and that nobody gets the line there. The kept pages have the tab and the line. The rest of that record stands.
- In ADR brain-home/0006: the list of three pages, which was in `src/middleware/appPage.js`.
- In story security-auth-exposure #38: that every page keeps its addresses on a brain. Off one it does.

## Consequences

- Someone who isn't the owner or an admin of a brain finds no older page there, and no link to one.
- A new older page is not found on a brain until it is put on the list.
- A bookmark of the owner's to a page that a brain doesn't keep answers `Not found`.
- An admin can open Manage Administrators and one administrator's page, and reads there that they are the owner's. The dashboard tells an admin that the account's status is unknown.
- A folder's address in `public/` without its slash, such as `/css`, gets the app's page on a brain, with no redirect that adds the slash.
- A brain looks up at most four paths on the disk for each `GET` that reaches the step.
- Firmware reinstall required? No.

## Implementation notes

- `src/lib/brainOlderPages.js`: `KEPT_PAGES` and `KEPT_PIECES`.
- `src/middleware/appPage.js`: `brainPages(dist, session)`, `getsOlderPages(req)`, `sendOlderPage` and `sendNotFound`.
- `src/middleware/brainPieces/`: `menu.html` and `footer.html`.
- `src/lib/brainHome.js`: `withOlderPageDress(html)`.
- `src/app.js`: builds the app's session step once, hands it to `brainPages` and mounts it below the static folders, and gives the static folders their two settings on a brain.
- `ui/src/config/avatarMenuLinks.js`: `audienceOnBrain`, and `firmware` among the options of `destinationLinksFor`.
- `public/pages/index.html`, `public/pages/manage/manage-administrators.html`, `manage-administrator.html` and `task.html`, and `public/pages/grapevine-analysis.html`.

## Out of scope

- What the kept pages say.
- The styles, scripts and pictures in `public/`.
