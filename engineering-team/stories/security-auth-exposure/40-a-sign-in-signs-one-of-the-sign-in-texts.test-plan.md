# Test Plan: Story 40: A sign-in signs one of the instance's sign-in texts

**Story:** `engineering-team/stories/security-auth-exposure/40-a-sign-in-signs-one-of-the-sign-in-texts.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0018-a-sign-in-signs-one-of-the-sign-in-texts.md`
**Date:** 2027-01-01

## Coverage map

The tests in `test/sign-in-handshake.test.js` ask the real app over HTTP.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | each of the sign-in texts signs in, at both sign-ins | `test/sign-in-handshake.test.js` | integration |
| AC-2 | any other text is refused at both sign-ins, leaves the session signed out and spends the challenge | `test/sign-in-handshake.test.js` | integration |
| AC-3 | the sign-in texts are the ones that the sign-in pages and the command line sign | `test/login-signature-verification.test.js` | unit |
| AC-4 | the AC-7 tests of story 35 and the tests of story 39, unchanged | `test/passkey-sign-in.test.js` | integration |
| AC-5 | none: read by eye | | |

## Changed helpers

`signChallenge` in `test/helpers/builtApp.js` and `mintSigned` in `test/login-signature-verification.test.js` sign
the first text of the server's list. `signChallenge` takes another text, and more tags, when it is given them.

## Edge cases

- No text, with and without one more tag.
- Each sign-in text in small letters, in capitals, with a space or a line break around it, with more words, and its first
  word alone.
- A right text signed for a challenge that a refused text has spent.

## How to run

```
node test/sign-in-handshake.test.js
node test/login-signature-verification.test.js
```

## Verification

With the list in place and the check not yet written, the AC-2 test failed, and the AC-1 and AC-3 tests passed. With the
check, all three pass.
