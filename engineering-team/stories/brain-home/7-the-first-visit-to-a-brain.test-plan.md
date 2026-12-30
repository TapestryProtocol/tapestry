# Test Plan: Story 7, The first visit to a brain

Story: `engineering-team/stories/brain-home/7-the-first-visit-to-a-brain.md`
ADR: `engineering-team/decisions/brain-home/0004-a-brain-says-so-in-the-page-it-serves.md`
Date: 2026-12-30
Status: Waiting for the owners' approval

## Coverage map

FV tests are in `test/brain-first-visit.test.js`. All twelve were written first and failed on the code this story started from. FV1 to FV5 ask an Express app that mounts `src/middleware/appPage.js` as `src/app.js` does, below a real session. FV8 to FV12 run the app's own modules in the suite's stand-in for a page. The last column names one fault put into the finished code and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1, AC2 | FV1: the owner and an admin get the line at every address, once, before any script; FV10: the first tree is the brain's | `/` left to the static folder: FV1, FV4. The line placed after the scripts: FV1. Not kept as the app loads: FV8, FV10, FV11, FV12 |
| AC3 | FV8: the look is on as `skin.js` loads; FV9: `ui/index.html` asks for the fonts where `skinFor` gives a look | kept after the look is worn: FV8. The fonts' script not reading the line: FV9 |
| AC4 | FV7, FV8: an older "no" gives way | the older answer kept: FV7, FV8 |
| AC5 | FV2: status, headers and body are the same as off a brain; FV4: a kept copy of one page is never taken for the other | the line sent to everyone: FV2, FV4. No `Cache-Control`: FV1 |
| AC6 | FV3, FV5: the built file with its own headers, and the other files as before | the line sent off a brain: FV3 |
| AC7 | FV11: no answer after 10 seconds; FV12: an answer in time takes its timer with it | no limit: FV11, FV12. The request not stopped: FV11. The timer left running: FV12 |
| AC8 | FV10: one read of setup | the line not kept: FV10 |
| AC9 | No test. The change adds no text to a page | |

FV5 also covers a page that has no `<head>`, and FV6 that `src/app.js` serves the page through that one module. `test/read-access-sweep.test.js` finds the `dist/` folder by its static handler, so `appFiles` has to return that handler itself.

## Checked in a browser

Chromium against a stand-in for the server, with the setup answer after 0.2, 0.8 and 3 seconds, failed, and never, and with no look chosen, Linen and Kilim. Each frame was recorded from the start of the load, on the starting build and on this one.

- Signing in and going on to `/`, `/settings`, `/connect` or `/advanced`, and going straight there with a session: 120 loads. The starting build drew a wrong page in 24,458 frames and this one in none. A wrong page is search, "Page not found", an empty page drawn by the app, or a page with no look.
- Home's bar and heading came 0.13 to 0.14 seconds after the load began, whatever the answer. On the starting build they came after it: at about 0.7, 1.3 and 3.5 seconds, and never when no answer came.
- A browser that held the answer: 60 loads, no wrong frame on either build.
- Off a brain, with nothing kept and with an old "yes": 132 loads. The steps drawn are the same on both builds, except where the answer never comes and the page used to wait for it.
- Off a brain, six pages as owner and signed out, five widths, Light and Dark: 115 of 120 pictures are the same byte for byte. The other five are of the Explorer. They differ by at most 2 levels of 255 in 38 pixels, and ten draws of the starting build differ from each other in the same way.
- On a brain, the four pages in both looks, Light and Dark, at 320, 390, 700, 820 and 1440 px. None scrolls sideways.

Chromium against the real `src/app.js` with a built `dist/` and no graph database: a sign-in with a key on a private brain, and a session on a public one, to each of the four addresses. No wrong frame.

## Not covered

- A running brain with its graph database, a real phone, and any browser but Chromium.
- A proxy in front of the app that rewrites cache headers.
- An answer to `/api/auth/status` that never comes. The loading line stays, as it did for a browser that held the answer.

## How to run

```
node test/brain-first-visit.test.js
```
