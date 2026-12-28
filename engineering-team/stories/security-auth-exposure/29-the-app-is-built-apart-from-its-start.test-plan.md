# Test Plan: Story 29: The app is built apart from its start

**Story:** `engineering-team/stories/security-auth-exposure/29-the-app-is-built-apart-from-its-start.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md`, amended by this story
**Book:** `engineering-team/audits/private-by-default/book.md`
**Date:** 2026-12-26
**State:** done. `test/app-build.test.js`, 9 tests, registered in `test/registry.js`. The suites that read the entry
point's text now read the file that holds it.

## Coverage map

| Criterion | Test name | Test file |
|---|---|---|
| AC-1 | the app builds with a memory session store, and no connection or port is opened | `test/app-build.test.js` |
| AC-1 | buildApp refuses to build without a session store | `test/app-build.test.js` |
| AC-2 | requiring the entry point starts nothing | `test/app-build.test.js` |
| AC-2 | the entry point starts the app when it is the program | `test/app-build.test.js` |
| AC-2 | LB2: bin/control-panel.js asks problems() and exits 1 after its configuration is loaded, where it reads the port, before either listen | `test/operations/listen-host-and-local-trust.test.js` |
| AC-3 | beforeRegister runs before the API registers, and afterRegister before the page catch-all | `test/app-build.test.js` |
| AC-3 | an owner-only write with no sign-in is refused by the auth check, before the API route | `test/app-build.test.js` |
| AC-3 | the well-known documents are served and set no cookie | `test/app-build.test.js` |
| AC-3 | a real file in a static folder is served, and a missing one of that shape gets the 404 rule's answer | `test/app-build.test.js` |
| AC-4 | LT2, LT4 to LT9 and LT4b (eight tests): each kind of peer, with and without a forwarding header, with local trust on and off | `test/operations/listen-host-and-local-trust.test.js` |
| AC-4 | LT3: auth.js holds one call of localTrustOn(), inside authMiddleware's step 2, and reads TAPESTRY_LOCAL_TRUST nowhere itself | `test/operations/listen-host-and-local-trust.test.js` |
| AC-4 | S: auth middleware treats a forwarding header as proof of proxying and stamps req.localTrusted | `test/close-unauth-write-surface.test.js` |
| AC-5 | src/app.js names the data folder only through dataPath() | `test/app-build.test.js` |
| AC-5 | the edited suites below, with the same test names as before | the gate |

LT3 kept its name. It now holds the one call of `isDirectLocal(req)`, and that a request that can't be read is not local.

## The suites that followed the text

Most read `bin/control-panel.js` as text and now read `src/app.js`, or both. LT3, LD2 and `close-unauth-write-surface`
follow the direct-local test from `src/middleware/auth.js` to `src/lib/instance-access.js`. LB2 still reads
`bin/control-panel.js`. No test was removed or renamed.

- `llms-txt`, `site-trust-signals`, `stamped-composite-avatar`, `information-for-agents`, `openapi-coverage`
- `operations.test.js` (D5), `operations/paths-from-settings`, `tagging-edges-wiring` (SWR10), `tapestry-key-paths` (G17)
- `operations/listen-host-and-local-trust` (LB2, LT3, LD2), `close-unauth-write-surface`

## AC-3, compared once

The whole list of layers and a fixed set of requests were compared between the code before and the code after, with
stand-ins for Redis, the queue and Neo4j. The layer lists are equal and in the same order, and each request gets the same
status, headers and body, apart from one missing page whose answer prints its folder's path. That comparison is not a test in the gate. The four AC-3 tests above hold the parts of the order
that matter most. The pull request records the comparison.

## Mutations tried, and what caught each

| Mutation | Caught by |
|---|---|
| The page catch-all placed above `afterRegister` | `app-build`, `site-trust-signals` |
| The run-as-program guard removed | `app-build` |
| The auth check moved below the API, or removed | `app-build` |
| `start()` stops passing `useHTTPS`; the queue starts after the API registers, or isn't awaited | `app-build` |
| The default port changed; the port setting ignored | LB2 |
| The stop handlers installed after the build | `app-build` |
| The middleware stops asking the one function | `close-unauth-write-surface`, LT2, LT3, LT4 |
| The `x-real-ip` test dropped | LT4 |
| Local trust ignored | LT2, LT3, LT4b, LT6, LT7, LT9 |
| Any peer accepted | LT4 |
| A request that can't be read counts as local | LT3 |

## Not held by a test

- That the session cookie is `Secure` when HTTPS is on. The hand-over of the setting is held; its use is not. The code
  before had the same gap.
- The CORS answer, the body limit, the session store's prefix, `saveUninitialized` and the schedule reconcile. The places
  of `/docs`, the `.html` redirect and the WebSocket polyfill, and that the auth check stands after the session. The code
  before had the same gaps.
- `app-build` stands in for the owner assistant's keys and the router's start. A real build also writes the router's
  configuration file.

## How to run

```
node test/app-build.test.js
node test/operations/listen-host-and-local-trust.test.js
npm test
```

## Verification

Before the change `test/app-build.test.js` does not exist and `src/app.js` cannot be required. With the change all 9 of its
tests pass, and the edited suites pass with the names and counts they had. The pull request records the run.
