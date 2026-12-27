# ADR 0014: A named setting keeps the session cookie to HTTPS

**Status:** Proposed
**Date:** 2026-12-26
**Story:** `engineering-team/stories/security-auth-exposure/33-the-session-cookie-can-be-kept-to-https.md`
**Builds on:** ADR 0011 (the sign-in handshake and which requests have a session), ADR 0001 (the direct-local caller),
ADR 0012 (the gate has a session instance of its own) and ADR `graph-operations-first-slice/0070` (how
`TAPESTRY_LOCAL_TRUST` is read, checked and logged).
**Amends:** ADR `graph-operations-first-slice/0070`, Decision 1: `problems()` also checks this setting, and `bootLines()`
gives a third line for it.

## Context

An instance can be served over HTTPS in two ways. The app can end the TLS connection itself, which `USE_HTTPS=true`
turns on, and its session cookie is then marked `Secure`. Or a proxy in front ends it and passes the request on over
plain HTTP, with `X-Forwarded-Proto` saying how it arrived. An operator of the second kind needs a way to have the
cookie marked `Secure` too.

The answer has to fit how the app works:

- The rule for a direct-local caller asks for the real address of whoever connected (ADR 0001). Express's `trust proxy`
  setting is off so that `req.ip` is that address.
- With a `Secure` cookie, the session library sets no cookie on an answer to a request that it doesn't take for HTTPS.
  The sign-in would then have no session to keep its challenge in, so the caller has to be told.
- The command-line client finds the session cookie by its name.

No concepts are touched.

## Options considered

### Option A: Turn on the framework's proxy trust

Set Express's `trust proxy`, so that the whole app takes the scheme and the address from the proxy's headers.

- For: one line, and the usual way to run Express behind a proxy.
- Against: it changes whose address the app sees, everywhere. The local-caller rule of ADR 0001 depends on that
  address.

### Option B: `Secure` as the default

Mark the cookie `Secure` on every instance, with no setting.

- For: nothing to configure.
- Against: a sign-in over plain HTTP would then fail. That is how a run from a checkout is used, and a container on a
  home network.

### Option C: A named setting *(chosen)*

The operator says that the instance is served over HTTPS. The session alone reads the proxy's header, for this one
question.

- For: an instance without the setting keeps its cookie as it is. The caller's address stays the socket's.
- Against: one more setting, and it needs a proxy that sends `X-Forwarded-Proto`.

## Decision

**Option C.**

1. **The setting is `TAPESTRY_SECURE_COOKIE`.** `on` turns it on. Unset, empty or `off` leave it off. Any other value
   stops the server at start with one line that names the setting and doesn't print the value, as
   `TAPESTRY_LOCAL_TRUST` does. One line at start says whether it is on.

2. **Off, the session's options are the ones it had before this record.** `USE_HTTPS=true` still marks the cookie
   `Secure`. With both on, the cookie is the same as with one.

3. **On, the cookie is `Secure`, `HttpOnly` and `SameSite=Lax`, with `Path=/` and no `Domain`.** The browser sends it
   over HTTPS only, and to this host only.

4. **The app's view of the caller's address does not change.** The session library's own `proxy` option reads
   `X-Forwarded-Proto`, for the one question of whether this request arrived over HTTPS. `trust proxy` stays off, and
   `req.ip` is still the address of the socket's other end.

5. **A sign-in that did not arrive over HTTPS is told so and begins nothing.** With the setting on, each of the four
   sign-in routes (`POST /api/auth/verify`, `verify-user`, `login` and `login-user`) answers such a request `400`,
   before it looks at anything else:

   ```json
   { "success": false, "code": "https-required", "error": "This instance keeps its session only over HTTPS." }
   ```

   No challenge is issued or spent, nothing is kept, and no cookie is set. The answer is the same for every key, as
   ADR 0011 Decision 1 asks, and for a caller who is already signed in, who stays signed in. A server that ends TLS
   itself refuses nothing. The web app's sign-in page and the server's own two show the answer's sentence. The older graph page committed as a
   build under `public/kg/` keeps its usual words. A body that can't be parsed is answered before any handler runs, the
   same for everyone. A direct-local caller needs no session, so
   its reads and writes go on as before.

   **A session without a `Secure` cookie is no session while the setting is on.** A session made before the setting
   was turned on has a cookie that isn't `Secure`. Each stored session holds its cookie's attributes, so where a
   session is read, one whose cookie isn't `Secure` is ended and the request counts as signed out. Only a stored
   `secure` that is `true` itself counts as `Secure`. If the session can't be ended, the request still counts as signed
   out, and one log line says so without the session's id. A read that fails is a failed read: it is passed up, and
   nothing is ended. The app's session and the gate's judge alike, since both read through the same store. The person
   signs in once more and gets a `Secure` cookie. A session ended this way stays ended if the setting is turned off
   again.

6. **One function builds the session's options.** The app's session and the gate's own instance (ADR 0012) both use it.

7. **The command-line client accepts the cookie under two names:** `connect.sid` and the host-only name,
   `__Host-connect.sid`. It keeps the cookie under the name the server sent. If both arrive, it takes the host-only
   one. The server sends only `connect.sid`.

8. **Renaming the cookie is a later decision.** A browser accepts a cookie whose name starts with `__Host-` only when
   it is `Secure`, has `Path=/` and names no domain, and the cookie of Decision 3 fits that. But installed clients
   find the cookie by name, and one that knows only the old name would lose its sign-in. So the client learns the new
   name first. The rename waits until the clients in use have it.

9. **Tests.** `test/session-cookie.test.js`, over the real app in a child process, has the cookie with the setting off
   and on; the refusal on all four routes, for every key and for a signed-in caller; a server that ends TLS itself; a
   local caller; the address the app sees; what becomes of a session when the setting is turned on and off; a value
   that isn't allowed; and the one set of options. The pages are tested in `test/sign-in-handshake.test.js` and
   `test/sign-in-return.test.js`, and the client's two names in `test/external-cli.test.js`.

## Consequences

- An operator whose instance is behind an HTTPS proxy can have the session cookie marked `Secure` with one setting.
- **The setting needs a proxy that sends `X-Forwarded-Proto: https` all the way to the app.** Without the header, every
  sign-in from outside is answered `https-required`. An operator checks one sign-in on the host after turning it on.
- An instance with the setting on can't be signed in to over plain HTTP, from a home network for instance.
- **Turning the setting on signs everyone out once.** Each person signs in again and gets a `Secure` cookie.
- **After the setting is turned off again, a browser may keep the old `Secure` cookie.** It then refuses the cookie of a
  sign-in over plain HTTP at the same host name, and that sign-in doesn't hold until the old cookie is cleared or
  expires.
- A client that has been updated is ready for the rename, whenever that is decided.
- **Firmware reinstall required?** No.

## Implementation notes

- **`src/lib/instance-access.js`:** `secureCookieOn()` reads the setting, and `arrivedOverHttps(req)` answers as
  express-session's own check does. The setting has its line in `problems()` and in `bootLines()`.
- **`src/app.js`:** `sessionOptionsFor()`, the function of Decision 6. With the setting on it adds express-session's
  `proxy: true` and puts the store below around the store given.
- **`src/middleware/secureSessionStore.js`:** new. `SecureSessionStore` asks the real store, and ends a session whose
  cookie isn't `Secure` (Decision 5).
- **`src/middleware/auth.js`:** `refusedWithoutHttps()` gives the refusal. The handlers of all four routes ask it before
  anything else: `startSignIn` for `verify` and `verify-user`, `handleAuthLogin` and `handleAuthLoginUser`. Signing out
  is not refused.
- **`src/api/openapi.yaml`:** the `https-required` answer among the `400`s of the four routes.
- **The three sign-in pages:** `ui/src/context/AuthContext.jsx`, `public/pages/sign-in.html` and
  `public/pages/sign-in-owner.html` show the answer's `error` when its code is `https-required`, and `message` for any
  other refusal.
- **`clients/cli/src/instance.js`:** `sessionCookie` only. The MCP server signs in through the same code and needs no
  change of its own.
- **`docs/CONFIGURATION.md`:** a row for the setting, beside `TAPESTRY_LOCAL_TRUST`.
- **`test/helpers/builtApp.js`:** clears the setting for the apps it starts, unless a test sets it.
- **Order.** This lands after ADR 0012's change, because the gate's session instance comes with it.
- **Long-lived branches.** `feat/tags` and `feature-magic-carpet` each get this change as a port of their own, after
  `staging` and `main`, and after their port of ADR 0012. With the setting unset, a branch behaves as before.
- **Tests are Phase 3's.** The new suite is registered in `test/registry.js`.

## Out of scope

- Renaming the cookie to the host-only name.
- Turning the setting on for a hosted brain. The launcher does that in a change of its own.
- What the proxy and nginx do with `X-Forwarded-Proto`.
- Ending TLS in the app (`USE_HTTPS`).
