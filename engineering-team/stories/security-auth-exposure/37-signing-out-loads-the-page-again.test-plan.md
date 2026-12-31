# Test Plan: Story 37: Signing out loads the page again, and a sign-out that failed says so

**Story:** `engineering-team/stories/security-auth-exposure/37-signing-out-loads-the-page-again.md`
**Date:** 2026-12-31

## Coverage map

The Node tests are in `test/sign-out.test.js` unless the table names another file. They run the real providers and the real
sign-in page over the real app.

| Criterion | Test name | Level |
|---|---|---|
| AC-1 | a good sign-out loads the page again, and nothing is drawn as signed out before it | integration |
| AC-1 | the server then answers for this address: a private install its sign-in page, a public one the page | integration |
| AC-1 | a place after the # goes along to the page asked for (`test/sign-in-return.test.js`) | integration |
| AC-1 | SV14, a sign-out while the signer's question is open (`tests/brainstorm/treasure-map-save.spec.js`, changed) | browser |
| AC-2 | a sign-out that failed says so, and the person stays signed in on screen | integration |
| AC-2 | the next press tries again, also when the first one ended the session and its answer was lost | integration |
| AC-3 | "Use another account" on the sign-in page: the page loads again at its own address, and the button stays off | integration |
| AC-3 | a signed-in stranger reads that this account can't open the brain, and can use another (`test/sign-in-return.test.js`, changed: the page loads again in between) | integration |
| AC-2, AC-3 | G7, a sign-out's check that fails leaves the page as it was (`test/tapestry-explorer-gate.test.js`, changed) | unit |
| AC-2, AC-3 | P38, with the server out of reach the Explorer's page and menu stay (`test/tapestry-explorer-page.test.js`) | integration |

## Changed for the reload

- `tests/brainstorm/list-headers-author-options.spec.js`: its rows wait for the instance's owner on every page load, and no
  longer on the first one alone. L9 signs out, so it now loads the page twice.
- SV14: the signer answers while the old page still stands, since the new page holds no save.
- `test/tapestry-explorer-gate.test.js`, G2: a failure's empty answer is now read on the check after a 403.

## By hand, in a browser

Headless Chromium over the built UI and the real app, on a private brain, a public brain and a public instance that is not
a brain. On each of Home, Settings, the Explorer and Connect the account menu's "Sign out" was pressed four times over: with
a good answer, with a 500, with a request that didn't arrive, and with the browser offline. The same walk over the build
before this change showed the search page on a private brain's Home.

| What was looked at | Result |
|---|---|
| Private, a good answer | one page load, then the sign-in page, with the address to go back to |
| Public, a good answer | one page load at the same address, as a visitor sees it |
| A 500, no answer, or offline | no page load, still signed in, and the window with the words of AC-2 |

A public instance that is not a brain has no Connect page and no menu there.

## Not covered

Safari and Firefox.
