# ADR 0004: A brain says so in the page it serves

**Status:** Proposed. The owners have not approved it.
**Superseded in part by:** ADR `brain-home/0007` (2026-12-31, proposed), on what a visitor can tell from the page.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/brain-home/7-the-first-visit-to-a-brain.md`

## Context

`BrainModeContext` asks `lifecycle setup-status` whether the install is a brain and keeps the answer in the browser for each address. `skin.js` and the fonts' script in `ui/index.html` start from the kept answer (ADR brain-home/0001 Decision 3, ADR brain-home/0002). A first visit has none.

The server knows without asking the graph: `isV2()` in `src/lib/installedFirmware.js` reads one setting, and `setup-status` answers `on` from the same function. The server also knows, when it serves the page, who is asking.

Every address of the app answers with one file, `dist/index.html`. `src/app.js` serves it.

## Options considered

### Option A: Read the answer while signing in

The app would wait for `setup-status` before it leaves the sign-in page. Pros: no server change. Cons: it helps only a person who signs in on that page. A browser with a session and nothing kept, going straight to `/settings`, still sees the wrong page. A slow answer makes the sign-in slow, and a failed one leaves the first visit as it was.

### Option B: A line in the page, for those who may know

The server adds one `<meta>` line to the page when the install is a brain and the caller is its owner or an admin. Pros: the answer comes with the page, before any script runs, so it can't be late or fail by itself. It covers every way to a page. Cons: the page differs by caller, so caches have to be right.

### Option C: Hold the first drawing

The app would draw an empty ground until the answer comes, for a short time at most. Pros: small. Cons: it delays the page for everyone who has no kept answer, an owner on an install that isn't a brain included, and a slow answer still ends in the wrong page.

## Decision

We chose **Option B**, because it is the only one that holds for each way to a page and for each kind of answer.

### Decision 1: Who gets the line

`src/middleware/appPage.js` sends the page. It adds `<meta name="tapestry-brain" content="yes" />` right after `<head>` when `isV2()` and `isOwnerOrAdmin(req)` are both true. Those two functions are the existing rules, called and not copied. Everyone else gets the file through `sendFile`, as before.

What a caller can learn about the install:

| Caller | Before | After |
|---|---|---|
| Not signed in, private brain | The sign-in page and the closed answer; neither names the firmware | The same, byte for byte |
| Not signed in, public brain | `/api/status` names the firmware | The same. The page itself says nothing more |
| Signed in, neither owner nor admin | As the two rows above | The same |
| Owner or admin | `setup-status` says it | The page says it as well |

The page never says "this is not a brain". A page without the line is what any install sends, so its absence tells nobody anything.

### Decision 2: The line becomes the kept answer

As `skin.js` loads, `keepServedAnswer` in `src/lib/brainHome.js` writes the line's "yes" where `BrainModeContext` keeps its answers, over an older "no". From there a first visit is a return visit: the same code draws the same loading line, and `setup-status` still has the last word. `BrainModeContext` stays the one place that decides, and `skinFor` the one that picks the look.

The fonts' script in `ui/index.html` runs before the app and has to read the line itself. FV9 holds it to `skinFor`.

### Decision 3: `/` goes the way of every other address

`express.static` answered `/` above the session, where the caller isn't known on a public brain. On a brain `/` now goes on to the catch-all route, which serves every other address of the app. Off a brain it is answered where it was. `appFiles` does this by turning the folder's index off, and still returns the handler `express.static` made: `test/read-access-sweep.test.js` knows the folder by it.

### Decision 4: Caches

The page with the line has `Cache-Control: private, no-cache` and its own `ETag`. A browser asks again on each load, and after a sign-in or a sign-out the tag it holds doesn't match, so it gets the other page.

### Decision 5: The setup read has a limit

`setup-status` stops waiting for the graph database after 5 seconds and answers "starting". The browser now stops waiting after 10 and treats the read as failed. Before, a request that hung left the loading line up with no way on. What a failed read shows is unchanged.

## Consequences

- The first visit no longer reads setup twice. Home is mounted from the start, so its read and the provider's are the same one.
- On a public brain `/` now reads the session, as the other addresses do. If the session store is down, a visitor who has a session cookie gets an error there.
- `vite`'s own dev server doesn't add the line, so a first visit there is as before.
- A person on a slow line sees an empty page until the app's script has loaded, in the ground every page has before its look is on. The Explorer and a return visit have it too.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/middleware/appPage.js`: `appFiles(dist)` and `sendAppPage(file, req, res)`; `src/app.js` mounts both.
- `src/lib/brainHome.js`: `withBrainMark(html)` for the server and `keepServedAnswer(doc, storage, host)` for the browser, so the line's name is written once for both.
- `ui/src/skins/skin.js`, `ui/index.html`, `ui/src/context/BrainModeContext.jsx`: as above.

## Out of scope

- Which choice of look wins when the launch page and the brain disagree.
- Any other fact in the page, such as the caller's name or the look.
