# Test Plan: Story 33: The session cookie can be kept to HTTPS

**Story:** `engineering-team/stories/security-auth-exposure/33-the-session-cookie-can-be-kept-to-https.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0014-the-session-cookie-can-be-kept-to-https.md`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | with the setting off the session cookie is what it was | `test/session-cookie.test.js` | integration |
| AC-2 | with the setting on, a sign-in that arrived over HTTPS gets a cookie marked Secure, HttpOnly and SameSite=Lax, for this host only | `test/session-cookie.test.js` | integration |
| AC-2 | with the setting on, a server that ends TLS itself gives a Secure cookie and refuses nothing | `test/session-cookie.test.js` | integration |
| AC-3 | with the setting on, a sign-in that did not arrive over HTTPS is told so, for every key alike, and begins nothing | `test/session-cookie.test.js` | integration |
| AC-3 | with the setting on, each of the four sign-in routes refuses a request that did not arrive over HTTPS | `test/session-cookie.test.js` | integration |
| AC-3 | with the setting on, a caller who is already signed in is refused too when a sign-in step did not arrive over HTTPS | `test/session-cookie.test.js` | integration |
| AC-3 | with the setting on, a session made without it is signed out, and a new sign-in works | `test/session-cookie.test.js` | integration |
| AC-3 | a session made with the setting on stays signed in | `test/session-cookie.test.js` | integration |
| AC-3 | a session ended this way stays ended when the setting is turned off again | `test/session-cookie.test.js` | integration |
| AC-3 | with the setting on, a stored session counts only when its cookie's secure is true itself | `test/session-cookie.test.js` | unit |
| AC-3 | with the setting on, a session the store fails to read is a failed read, and is not ended | `test/session-cookie.test.js` | integration |
| AC-3 | the log line for a session that could not be ended holds no session id | `test/session-cookie.test.js` | unit |
| AC-3 | a sign-in refused for want of HTTPS shows the server's sentence, and any other refusal the usual words | `test/sign-in-return.test.js` | unit |
| AC-3 | a sign-in page shows the server's sentence when a step is refused for want of HTTPS | `test/sign-in-handshake.test.js` | integration |
| AC-3 | a sign-in page shows the usual words for any other refusal | `test/sign-in-handshake.test.js` | integration |
| AC-1 | with the setting off, nothing changes for an existing session | `test/session-cookie.test.js` | integration |
| AC-4 | with the setting on, a local caller reads and writes as before | `test/session-cookie.test.js` | integration |
| AC-4 | the setting does not change which caller counts as local | `test/session-cookie.test.js` | integration |
| AC-5 | the setting does not change whose address the app sees | `test/session-cookie.test.js` | integration |
| AC-6 | a value that is neither on nor off stops the server and is not printed | `test/session-cookie.test.js` | integration |
| AC-7 | the app's session and the gate's are built from one set of options | `test/session-cookie.test.js` | integration |
| AC-8 | the client keeps a session cookie under either name, and prefers the host-only one | `test/external-cli.test.js` | unit |

## Edge cases

- The setting unset, empty and `off`, each compared with the options from before the story.
- `USE_HTTPS=true` alone, and with the setting on. Over a real TLS connection, with no `X-Forwarded-Proto` and with `http`.
- The refusal for the owner's key, an admin's, a stranger's, and one that isn't 64 hex characters. All four answers are
  the same.
- All four routes, `verify`, `verify-user`, `login` and `login-user`, each asked signed out, signed in, and by a local
  caller.
- A stored `secure` that is `true`, a string, `1`, `false` or missing, and a session with no cookie data.
- A session store that fails to read, and one that fails to end a session.
- `X-Forwarded-Proto` set to `http`, and missing.
- The line logged at start, with the setting on and off.
- The client given a cookie of another name: it keeps none.

## Test infrastructure

- The real app from story 29, in a child process, with an in-memory session store. `test/helpers/builtApp.js` clears the
  setting unless a test sets it, so the shell a suite runs in doesn't matter.
- The TLS connection uses a key both ends hold, made for the run, so no certificate is needed.
- A stand-in session store, for the reads and endings that fail.
- `test/session-cookie.test.js` is new and is registered in `test/registry.js`.

## Mutations to try

| Break | The test that must fail |
|---|---|
| Turn on `trust proxy` in place of the session's own option | the setting does not change whose address the app sees |
| Mark the cookie `Secure` with the setting off | with the setting off the session cookie is what it was |
| Answer a sign-in over plain HTTP with `200` | with the setting on, a sign-in that did not arrive over HTTPS is told so, for every key alike, and begins nothing |
| Give the gate's session its own copy of the options | the app's session and the gate's are built from one set of options |
| Don't ask whether the socket is a TLS one | with the setting on, a server that ends TLS itself gives a Secure cookie and refuses nothing |
| Leave out the refusal for a signed-in caller | with the setting on, a caller who is already signed in is refused too when a sign-in step did not arrive over HTTPS |
| Count any stored `secure` that isn't empty | with the setting on, a stored session counts only when its cookie's secure is true itself |
| Count a failed read as no session | with the setting on, a session the store fails to read is a failed read, and is not ended |
| Put the session's id in the log line | the log line for a session that could not be ended holds no session id |
| Count a request with `X-Forwarded-Proto` as not local | the setting does not change which caller counts as local |
| Show any answer's `error` on a sign-in page | a sign-in page shows the usual words for any other refusal |
| Let the client accept any cookie name | the client keeps a session cookie under either name, and prefers the host-only one |

## How to run

```
node test/session-cookie.test.js
node test/external-cli.test.js
node test/own-origin.test.js
node test/sign-in-handshake.test.js
node test/sign-in-return.test.js
node test/app-build.test.js
node test/read-access-gate.test.js
node test/read-access-sweep.test.js
node test/operations/listen-host-and-local-trust.test.js
node test/openapi-document.test.js
node test/openapi-coverage.test.js
node test/failure-answers-scan.test.js
npm test
```

## Verification

The pull request for this change records the run: all the tests above pass with the change. On the code before it, seven
of them pass too, because they guard what was already right:

- with the setting off the session cookie is what it was
- with the setting on, a server that ends TLS itself gives a Secure cookie and refuses nothing
- the setting does not change which caller counts as local
- the setting does not change whose address the app sees
- a session made with the setting on stays signed in
- with the setting off, nothing changes for an existing session
- a sign-in page shows the usual words for any other refusal

The others fail there. A run in a container shows the same through nginx: a sign-in with `X-Forwarded-Proto: https`
holds, and one without the header is told `https-required`.
