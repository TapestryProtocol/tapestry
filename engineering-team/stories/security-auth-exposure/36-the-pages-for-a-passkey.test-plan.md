# Test Plan: Story 36: The pages for a passkey

**Story:** `engineering-team/stories/security-auth-exposure/36-the-pages-for-a-passkey.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0016-the-owner-signs-in-with-a-passkey.md`
**Date:** 2026-12-30
**State:** Planned before the code. The suite failed before it and passes with it, each break below is caught, and the checks by hand were made on 2026-12-30.

## Coverage map

One suite, `test/passkey-pages.test.js`. The pages run through `test/helpers/jsxRender.js`, and their requests go to the real app
(`test/helpers/builtApp.js`) with a stand-in device (`test/helpers/passkeyDevice.js`) behind `navigator.credentials`. A refusal
the server words another way fails here.

| Criterion | What is tested |
|---|---|
| AC-1 | passkeys off: the sign-in page, with and without a link's address, has its one button and makes the same requests; Settings has no card and asks no passkey route |
| AC-2 | a good approval goes to the page asked for; cancelled, removed, damaged file, no answer: each its sentence, and the button works again |
| AC-2 | a browser with no passkeys has no second button |
| AC-3 | the secret leaves the address bar, is in no address asked for, and the setup signs in and goes to the first page |
| AC-3 | the page shows for a stranger, a signed-in owner and on a public brain; a used link, an already saved passkey and a cancelled one each have their sentence |
| AC-3 | a browser with no passkeys gets its sentence and keeps the address |
| AC-4 | the rows, their dates and marks; none for an admin |
| AC-5 | adding here; the second ask refused, then one more press; a link and its Copy; with none and with ten |
| AC-6 | the question, Keep, Escape; removing with a passkey, with the Nostr key, the only one, and the one that opened this session |
| AC-7 | every sentence shown in any state above is one of the words, and none holds an error's name |
| AC-8 | the live lines, and where the focus is after each step |
| AC-9 | the second button has a rule in each look made of that look's own values |

`test/sign-in-return.test.js`, `test/brain-admins.test.js` and the suites of both looks pass with their assertions unchanged.

## By hand, not in CI

- Chrome with a virtual authenticator, on the built pages and the real app with made-up keys: set up by link, sign in, add, make a
  link, remove, cancel.
- Pictures of every state in Linen and Kilim, Light and Dark, at 320, 390, 700, 820 and 1440 px.
- With the setting off, pictures of the sign-in page and Settings before and after this story are equal pixel for pixel.

## Mutations to try

| Break | The test that must fail |
|---|---|
| The card or the button shows with passkeys off | AC-1 |
| The secret stays in the address bar | AC-3 |
| The page of a link sends a signed-in owner on | AC-3 |
| The kept question is dropped, or kept after another step | AC-5 |
| The Nostr event leaves out the question or signs another text | AC-6 |
| A server's message is shown as it is | AC-7 |
| The focus isn't moved when a row goes | AC-8 |
