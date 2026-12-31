# Test Plan: Story 10, The tab icon on a brain

Story: `engineering-team/stories/brain-home/10-the-tab-icon-on-a-brain.md`
ADR: `engineering-team/decisions/brain-home/0006-the-tab-icon-follows-the-mark.md`
Date: 2026-12-30
Status: Waiting for the owners' approval

## Coverage map

TI tests are in `test/brain-tab-icon.test.js`. The last column names one fault put into the finished code and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1, AC4, AC5 | TI2: who gets which icon at five addresses, on a brain and on two installs that are not | the icon sent to everyone, or sent off a brain: TI2, TI4 |
| AC2 | TI1: the file holds the launch page's own drawing, and `ui/index.html` names the other icon | the drawing for dark grounds used: TI1 |
| AC3 | TI3: a marked page names one icon, however it named its own; TI6: a page that has the icon is not written to again | the old icon left in place: TI2, TI3, TI4. Written again: TI6 |
| AC4 | TI6: a browser that kept a "yes" changes nothing for a visitor, a guest, or before it is known who is asking | the kept answer used: TI6 |
| AC6 | TI7: signed out, signed in, signed out again | the old icon never put back: TI7 |
| AC7 | TI4: three older pages, and one that no link leads to; TI5: the list holds the pages the app links to; TI8: Task Queues, with a stand-in queue | every older page changed: TI4. A page missing from the list: TI4, TI5. Task Queues changed off a brain: TI8 |
| AC8 | No test. The change touches no title | |

FV1 of `test/brain-first-visit.test.js` compared the owner's page with the built one. It now allows for the icon. FV2, FV3 and FV4 are unchanged and pass: they compare the page and its headers for everyone else.

## Verification

All eight tests were written first and failed on the code this story started from:

```
brain-tab-icon: 0 passed, 8 failed
```

## Checked in a browser

Chromium against the real `src/app.js` with a built `dist/` and no graph database, on the starting build and on this one. The requests were read at the server.

- Thirty addresses, on a private and a public brain and on a private and a public install that is not one, as the owner, an admin, someone else signed in, and nobody: 420 loads on each build. On the private install that is not a brain only the owner and nobody were tried. For a brain's owner and its admins the icon changed at 26 of the 30. The other four are an older page that no link leads to, at two addresses, the old graph app at `/kg/`, and the API's documentation. For everyone else, and off a brain, no icon and no title changed.
- A first visit as the owner to `/`, `/connect`, `/settings`, `/explorer`, `/search` and `/legacy/`: the first icon asked for is the mark. With the app's half alone the old icon was asked for first on the five that are the app's.
- One browser profile that had stored the old icon for `/`, `/settings` and `/legacy/`: after one load on this build its record of icons names the mark for all three.
- Task Queues with a stand-in queue: the page keeps the icon it is given.

## Not covered

- A running brain with its graph database, a phone, and any browser but Chromium.
- The tab strip itself. What was read is the icon the page names, the addresses the browser asks for, and the browser's own record of icons.
- Task Queues with real queues, or inside the running app.

## How to run

```
node test/brain-tab-icon.test.js
```
