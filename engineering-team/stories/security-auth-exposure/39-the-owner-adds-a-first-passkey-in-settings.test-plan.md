# Test Plan: Story 39: The owner adds a first passkey in Settings

**Story:** `engineering-team/stories/security-auth-exposure/39-the-owner-adds-a-first-passkey-in-settings.md`
**Date:** 2027-01-01

## Coverage map

`test/passkey-sign-in.test.js` asks the real app over HTTP, with a stand-in device and keys made for the run.
`test/passkey-pages.test.js` runs the real card in Node over the same app.

| Criterion | Test name | File |
|---|---|---|
| AC-1, AC-4 | an owner with no passkey adds the first with a fresh Nostr signature, and it signs in | `passkey-sign-in` |
| AC-1, AC-4 | the card with none: the Nostr key approves, the device makes the first one, and the row says how it came | `passkey-pages` |
| AC-2 | a session alone adds none, and neither does a signature with any one thing wrong | `passkey-sign-in` |
| AC-2 | a signature works once, for five minutes, in the session that asked and from the brain's own pages | `passkey-sign-in` |
| AC-2 | a signature is used once, also by two requests that both read the session before either used it | `passkey-sign-in` |
| AC-2 | a signature for one address saves nothing at another, also when the address changes after it | `passkey-sign-in` |
| AC-2 | no signature stands in for another: signing in, adding a first one, removing | `passkey-sign-in` |
| AC-2 | the question leaves the session before the answer is looked at, so a restart brings none back (one more case) | `passkey-sign-in` |
| AC-3 | it is there only while the owner has none, also when two are added at the same moment | `passkey-sign-in` |
| AC-3 | an admin, a stranger and a local caller can't ask for a first one | `passkey-sign-in` |
| AC-4 | a first one whose audit line can't be written is not saved | `passkey-sign-in` |
| AC-4 | adding takes a passkey approval: here, or through a link for another device (changed: how each came) | `passkey-sign-in` |
| AC-4 | --list and --remove work with the setting off, and say which passkeys count (changed: the Nostr key) | `passkey-command` |
| AC-5 | a browser that can't do it here has no button and says where to go | `passkey-pages` |
| AC-6 | the first one, when a step goes wrong: nothing is added, and the next press starts where it can | `passkey-pages` |

Each new test failed before the change, except the one for an admin, a stranger and a local caller: the owner's guard was there.

## Faults planted

Each of these was put into the server's file alone, and at least one test failed: the text not compared, the text without the
address, the signature not checked, no look for a passkey when asked, none when saving, the question not taken out of the
session, a question used twice, the address not kept with the question for the device, and a first passkey that says it came by another passkey.

## By hand, in a browser

Headless Chromium over the built pages and the real app, with a virtual device and a stand-in signer that comes 300 ms after
the page. Linen and Kilim, light and dark, at 1000 and 320 px: the card with none, the first one added with the keyboard, a
sign-in with it, and the question that Remove asks. Also a signature refused, then the device's step refused, then a good try,
which asked for no further signature. Nothing was wider than the page, and there was no error in it.

## Not covered

Safari and Firefox, a real signer extension and a real device.
