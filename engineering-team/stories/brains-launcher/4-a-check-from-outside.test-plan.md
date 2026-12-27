# Test Plan: Story 4: A check from outside says whether a brain is private

**Story:** `engineering-team/stories/brains-launcher/4-a-check-from-outside.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | with one address, every named door is asked once and has a line | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | each line says closed, open or unknown, and a timeout or server error is unknown | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | any other answer is unknown, fails the check, and is named with its address and status | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | a plain request that gets a 101 upgrade never exits 0 and becomes unknown | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | a dripping body or endless 100 Continue ends as unknown at the wall-clock limit and huge bodies are cut | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | closed for a page requires exact 302 to /sign-in?next=<encoded> or 401 with sign-in-required, and missing page matches | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | a door 401 with WWW-Authenticate is unknown and a sign-in-required body at a door is noted | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | foreign-origin responses that allow credentials fail even when closed | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-2 | no relay free text or control character is printed into report lines | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | the exit code and the last line agree, for both expected modes | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | in public mode and owner mode, a relay that refuses or stays silent or a failed query is unknown | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | no ready brain at the address gives its own code | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | bad arguments exit 2 without echoing any argument value, and missing packages exit 2 without a stack | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-3 | an uncaught error exits 1 with read access: FAIL and never PASS | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-4 | a brain whose health check or sign-in page is shut fails the check | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | as the owner, stranger checks run first with no session, then every owner door answers | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | the owner's session is refused with a foreign Origin, with a cross-site Sec-Fetch-Site, and with both | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | the owner's mode refuses plain http outside loopback and bad session cookies with exit 2 | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-5 | the session is in no output, also after an error, and redactCookie hides full and partial values | `deploy/launcher/test/read-access-script.test.js` | integration |
| AC-6 | it leaves nothing stored on the brain, follows no redirect, asks no other host, and verifies TLS certificates | `deploy/launcher/test/read-access-script.test.js` | integration |

## Edge cases

- A brain where one door only is open. The check names it and fails.
- An address with a path or a trailing slash.

## Test infrastructure

- A small web server in the test plays the brain, once closed, once open, once broken.

## How to run

```
node deploy/launcher/test/read-access-script.test.js
npm --prefix deploy/launcher test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
