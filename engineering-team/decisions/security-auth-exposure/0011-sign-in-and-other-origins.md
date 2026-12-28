# ADR 0011: Sign-in answers every key alike, and another origin has no session

**Status:** Proposed
**Date:** 2026-12-26
**Story:** `engineering-team/stories/security-auth-exposure/30-sign-in-and-other-origins.md`
**Supersedes (in part):** ADR 0003, item 3 of its Decision: the owner check in the `verify` handler and the role hints in
`verify-user`. The rest of ADR 0003 stands: the signed challenge, its kinds, its age limit and its single use.
**Amends:** ADR 0001, on who counts as a direct-local caller. Decision 3 below adds one condition. ADR
`tagging-edges/0006`, on its Decision 7's answers for a request from another origin. The central check refuses it first,
with a 401 (Decisions 2 and 3).
**Builds on:** ADR 0005 (one route table) and ADR 0008 (fixed failure answers), which stand.

## Context

A brain is one hosted Tapestry instance, owned by one nostr key. An owner needs two things from its sign-in. Starting to
sign in should tell a caller nothing about whose brain it is. And the session it gives should count only for the brain's
own pages.

Constraints:

- Every page and client that signs in keeps working: the web app, the older sign-in pages and the command-line
  client.
- A caller that isn't a browser sends neither `Origin` nor `Sec-Fetch-Site`. It has to keep its session.
- `docker/nginx.conf` passes the host name on without its port, so origins are compared by host name.

No concepts, event kinds or firmware are touched.

## Options considered

### The handshake

#### Option A: Check for the owner when the challenge is asked for

- For: a key that can't use the owner's sign-in learns so before it signs anything.
- Against: the first answer then depends on whose key it is, and nobody has proved that they hold the key.

#### Option B: Check for the owner after the signature *(chosen)*

- For: an answer depends on a key only once the caller has proved that it is theirs.
- Against: a person with the wrong key signs once before they are told.

### Other origins

#### Option C: A token in every request that changes something

- For: a known pattern.
- Against: every page, form and client has to carry it, reads and WebSockets are left out, and a route added later can
  forget it.

#### Option D: Restrict the cookie alone

- For: one line.
- Against: browsers treat two brains under one parent domain as the same site.

#### Option E: Judge the origin once, before anything reads the session *(chosen)*

- For: one place, for every method and every route, those added later included.
- Against: a proxy that changes the host name needs the configured domain name to be right for older browsers.

## Decision

**Options B and E, on every instance.** The cookie of Option D is a second layer.

1. **The handshake answers every key alike until a signature has been checked.** For a key of the right form, the first
   step answers with the same status, headers and fields, whoever the key belongs to and whether or not an owner is set.
   Its fields are `authorized` and `challenge`, and no other. After the signature is checked, the owner's sign-in refuses
   any key but the owner's with a fixed sentence and no new session. The challenge is spent either way. A failure answers a
   fixed sentence (ADR 0008). The handshake's own log lines hold no key and no configuration text.

2. **A request from another origin has no session.** A request that a browser sends from any origin but the instance's own
   is judged as having no session, whatever its method. A request to open a WebSocket follows the same rule.
   - `Sec-Fetch-Site`, which the browser sets itself, is read first. `same-origin` and `none` are the instance's own.
   - Where a browser sends none, `Origin` is compared by host name with the request's host and with the configured
     domain name. A value that can't be parsed, and `null`, count as another origin.
   - Following a link from another site to a page keeps the session. Following one to an API path, or into a frame,
     doesn't.
   - A caller that sends neither header is judged by its session.
   - Browsers send these headers to an instance served over HTTPS or on `localhost`, and the rule is made for those.
     Where a browser sends neither, the cookie's same-site restriction of Decision 4 is the layer that applies.
   - A check route asked from another origin starts no session and sets no cookie.

3. **A request from another origin never counts as a direct-local caller.** The rule of ADR 0001 gains this condition: a
   loopback peer, no forwarding header, local trust on, and no other origin.

4. **Credentials stay on the instance's own origin.** Only that origin is allowed to send credentials. The session cookie
   is `SameSite=Lax` and `HttpOnly`. A cross-origin read that carries no credentials still answers wherever a visitor may
   read.

5. **The tests that hold it.** `test/sign-in-handshake.test.js` holds Decision 1. `test/own-origin.test.js` holds Decisions
   2 to 4, over the real app and a real sign-in. A check of a running instance from outside should also send one request
   from another origin with a good session, and expect a refusal.

## Consequences

- Starting to sign in says nothing about who owns an instance.
- An owner's session can't be used by a page on another site, or on another brain under the same parent domain.
- A person who signs in with the wrong key learns so one step later.
- A site on another origin that calls an instance with a person's session is refused. It can still read what any visitor
  may read.
- For a browser that sends no `Sec-Fetch-Site`, two services on one host name and different ports count as one origin.
- Every later door and route gets the origin rule with no code of its own.
- **Firmware reinstall required?** No.

## Implementation notes

- **`src/middleware/auth.js`:** the four handshake handlers follow Decision 1. Failures go through
  `src/lib/answer-failure.js`.
- **`src/lib/instance-access.js`:** `isOwnOrigin(req)` holds Decision 2's rule, and `isDirectLocal(req)` asks it.
- **New `src/middleware/ownOrigin.js`:** the first middleware in the app. For another origin it drops the request's cookie
  before anything reads it. It leaves the response alone, so the firmware install's in-process requests pass through it.
- **`src/app.js`:** the mount, the credentials rule and the cookie's attributes.
- **`public/pages/sign-in-owner.html`:** the page says nothing about whose key it holds until a signature is checked.
- **`src/api/openapi.yaml`:** what the sign-in routes answer.
- **Long-lived branches.** `feat/tags` and `feature-magic-carpet` serve sign-in too, each from its own copy of the code.
  Each gets this change as a port of its own, after `staging` and `main`. The maintainers decided that order.
  - Each port needs the app's builder and the shared direct-local function of story 29 first, or the same rules placed in
    that branch's own `bin/control-panel.js` and `src/middleware/auth.js`.
  - Each port checks the sign-in pages and the routes that only that branch has.
  - Each port runs `test/sign-in-handshake.test.js` and `test/own-origin.test.js`, registered in that branch's own list of
    suites, and that branch's full gate.
- **Tests are Phase 3's.** The new suites are registered in `test/registry.js`.

## Out of scope

- Who may read an instance.
- Signing in by any other means than a nostr key.
