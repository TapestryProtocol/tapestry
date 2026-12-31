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
| AC-3 | opening a link asks no passkey route; the last step not reached can be pressed again; reached with its answer lost, the next press leads to the sign-in page |
| AC-4 | the rows, their dates and marks; none for an admin |
| AC-5 | adding here; the second ask refused, then one more press; a link and its Copy; with none and with ten |
| AC-5 | the kept question's time runs from when it was asked, and the device gets only what is left of it |
| AC-6 | the question, Keep, Escape; removing with a passkey, with the Nostr key, the only one, and the one that opened this session, after which the page goes to the sign-in page |
| AC-7 | none of the words is one only a builder knows; the card and the link's page have no sentence of their own; no page shows an error's message |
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
| The kept question's time starts again at each cancel | AC-5 |
| The page of a link calls it dead after a lost answer | AC-3 |
| The page stays in Settings after the passkey of this session is removed | AC-6 |
| The Nostr event leaves out the question or signs another text | AC-6 |
| A server's message is shown as it is | AC-7 |
| The focus isn't moved when a row goes | AC-8 |
