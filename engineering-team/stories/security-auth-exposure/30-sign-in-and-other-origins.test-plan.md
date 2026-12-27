# Test Plan: Story 30: The sign-in handshake answers every key alike, and another origin has no session

**Story:** `engineering-team/stories/security-auth-exposure/30-sign-in-and-other-origins.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0011-sign-in-and-other-origins.md`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Date:** 2026-12-26
**State:** done. `test/sign-in-handshake.test.js`, 13 tests, and `test/own-origin.test.js`, 19 tests, both registered in
`test/registry.js`. Both send requests through the app that `src/app.js` builds, with keys made for the test. Two tests
in `own-origin` call the rule's functions directly.

## Coverage map

`SH` is `test/sign-in-handshake.test.js`. `OO` is `test/own-origin.test.js`.

| Criterion | Test name | File |
|---|---|---|
| AC-1 | both check routes give the same answer for the owner, an admin, a stranger and a brain with no owner | SH |
| AC-1 | an answer holds only authorized and challenge | SH |
| AC-1 | a missing key, and one of the wrong form, get the same answer from both check routes | SH |
| AC-1 | the first step asks the settings reader for nothing | SH |
| AC-2 | a check on its own signs nobody in | SH |
| AC-2 | the owner's sign-in route accepts the owner's signature and refuses another key's after checking it | SH |
| AC-2 | the general sign-in gives a failed signature one answer, whoever the key belongs to | SH |
| AC-2 | a refused sign-in leaves no signed-in session and spends the challenge | SH |
| AC-2 | any key signs in at the general sign-in, which answers its role once the signature is checked | SH |
| AC-2 | a sign-in page says nothing of whose key it is before the signature, and reads no details from the check | SH |
| AC-3 | a failed sign-in answers one fixed sentence | SH |
| AC-3 | the handshake logs no key and no path | SH |
| AC-3 | the API description says what the handshake answers | SH |
| AC-4 | a request from another origin is answered as signed out, for GET, POST, PUT and DELETE | OO |
| AC-4 | a sign-in from another origin gives no session | OO |
| AC-4 | a sign-in check from another origin sets no cookie, and the owner stays signed in | OO |
| AC-4 | a sibling name, a null origin and an origin that does not parse count as another origin | OO |
| AC-4 | a browser's same-site or cross-site request is answered as signed out, whatever Origin and Host say | OO |
| AC-4 | a request that carries Upgrade follows the same rule | OO |
| AC-5 | a signed-in owner's request from the brain's own origin keeps its session | OO |
| AC-5 | a request with no Origin keeps its session | OO |
| AC-5 | a browser's same-origin request keeps its session even when Host names another machine | OO |
| AC-5 | following a link from another site to a page keeps the session; to an API path, or into a frame, it does not | OO |
| AC-5 | a different port on the same hostname counts as the brain's own | OO |
| AC-5 | without Sec-Fetch-Site, an Origin that matches the configured domain name counts as the brain's own | OO |
| AC-5 | with a configured domain name, an Origin that matches Host still counts as the brain's own | OO |
| AC-5 | X-Forwarded-Host is never read | OO |
| AC-5 | DOMAIN_NAME is a host name: a value with a scheme matches no page of the brain | OO |
| AC-6 | another origin never gets the credentials header, and can still read a public answer | OO |
| AC-6 | the session cookie is SameSite=Lax and HttpOnly | OO |
| AC-7 | a loopback request from another origin is not a local caller | OO |
| all | the rule leaves the response alone, and never throws | OO |

## Suites that held the earlier answers

Each was edited to hold the new one, and each still catches the mistake its old line caught.

- `test/operations/empty-conf-value.test.js`, EC4: with no owner set, a sign-in starts as it does with one.
- `test/failure-answers-scan.test.js`: one site came off the list, and the ceiling went down by one.
- `test/tagging-edges-pass-routes.test.js`, PX34: a direct local call from another origin gets the central check's 401.

## Mutations tried, and what caught each

| Mutation | Caught by |
|---|---|
| The owner check moved back before the signature; a role or a detail added to the first answer | SH |
| The challenge kept after a refusal; a refused key left on the session | SH |
| A role named in the general sign-in's answer to a bad signature | SH |
| The settings reader asked in the first step | SH |
| A page names a match before the signature, or reads details from the check | SH |
| The origin rule mounted below the session, or applied to writes only | OO |
| `same-site` treated as the brain's own; `Origin` trusted over `Sec-Fetch-Site` | OO |
| The page exception widened to API paths, or its path test not anchored | OO |
| The configured domain name not read, or read in place of `Host` | OO |
| `X-Forwarded-Host` trusted | OO |
| A check route from another origin keeps its claim | OO |
| The origin rule taken out of the direct-local test | OO, PX34 |
| Credentials allowed to every origin; `SameSite` or `HttpOnly` dropped | OO |

## Not held by a test

- That the answers take the same time for every key. The first step asks the settings reader for nothing, and a test
  holds that.
- What a browser stores and sends. The tests send the headers a browser would; no browser runs in the gate.
- The 400 that the body parser gives a body it can't read, which comes before the handshake's own answers.
- A setting read in the first step some other way than through the settings reader.

## How to run

```
node test/sign-in-handshake.test.js
node test/own-origin.test.js
npm test
```

## Verification

The tests for new behaviour fail on the code before the change. With the change all 32 pass, and the edited suites pass.
The pull request records the run.
