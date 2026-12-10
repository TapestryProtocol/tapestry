# Test Plan: Story 73, the firmware install route refuses while local trust is off

**Story:** `engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md` (the open question's answer)
**Date:** 2026-12-10

Stack-free, in one new suite found by `test/operations.test.js` (ADR graph-operations-foundation/0001 Decision 12), so it needs no line in `test/registry.js`. It also runs alone: `node test/operations/firmware-install-refuses-without-local-trust.test.js`.

## How the suite loads the route

No install runs. Before it loads anything else the suite puts a stand-in for `src/firmware/install.js` in `require.cache`. The stand-in exports a `handleFirmwareInstall` that records each call's arguments and returns a marker value, and a `createInternalBridge` that records a call. The real file is never executed, and its text is read only for the pin FR9.

The two registrations are loaded for real, each with a stand-in app that records the handler passed for each method and path:

- **The firmware registration.** `registerFirmwareApiRoutes` from `src/api/firmware/index.js`, called with `{ get, post }`, as `test/brains-launcher-repo.test.js` A4 calls it.
- **The normalize registration.** `registerNormalizeRoutes` from `src/api/normalize/index.js`, in a child process, with the stand-ins `test/helpers/saveSchemaChild.js` uses for the driver, the assistant's keys and the store, plus the stand-in for `install.js`. The child sets `TAPESTRY_LOCAL_TRUST` as each case asks, calls the handler recorded for `POST /api/firmware/install` with a request and response of its own, and prints the status, the body and the stand-in's record. A child of its own keeps the stand-ins out of every other suite.

Each case sets or deletes `TAPESTRY_LOCAL_TRUST` and restores it afterwards. The response stand-in records `status`, `json` and any other write.

For the order relative to the central check, the suite calls the real `authMiddleware` of `src/middleware/auth.js` and then, only when it called `next()`, the recorded handler, as `test/operations/listen-host-and-local-trust.test.js` calls the middleware: `ip`, `connection.remoteAddress`, `headers`, `session`, `method` and `path` set per case, the owner and an admin from a conf and a settings file in a temp folder through `BRAINSTORM_CONF_PATH` and `TAPESTRY_SETTINGS_PATH`.

| Criterion | Tests |
|---|---|
| AC1 | **FR1** with `off`, the handler recorded from each registration, called with an empty body: status 409, the body's keys are `success`, `code` and `error` and no other, `success` is `false`, `code` is `local-trust-off`; the stand-in's `handleFirmwareInstall` and `createInternalBridge` were not called, and the request's `app.handle` stand-in was not called. **FR2** the same for the bodies `{ dryRun: true }`, `{ pass1: true, pass2: false }` and `{ pass1: false, pass2: true }`, and for a request with no `body` |
| AC2 | **FR3** `error` equals the sentence of AC2, character for character. With a marker value in every other variable of the environment, in the request's headers and in its body, the answer holds no marker |
| AC3 | **FR4** the function `registerFirmwareApiRoutes` registers for `POST /api/firmware/install` is the export of `src/api/firmware/installRoute.js`; the child reports the same of `registerNormalizeRoutes`. Each registers it once. **FR5** read as text, neither `src/api/firmware/index.js` nor `src/api/normalize/index.js` holds an `app.post` whose handler is `handleFirmwareInstall`, and the files under `src/` and `bin/` whose code names `handleFirmwareInstall` are `src/firmware/install.js` and `src/api/firmware/installRoute.js` and no other, so a registration in the entrypoint, which Express would reach first, is seen too. **FR1** already runs each registration's handler alone |
| AC4 | **FR6** for the setting unset and for each of the empty string, `on`, `OFF`, `Off`, `false`, `0` and `off` with a space after it, on each registration's handler: the stand-in's `handleFirmwareInstall` was called once, its two arguments are the same request and response objects the route was given, the route returned the stand-in's marker as it came, without `await`, the response stand-in recorded no write, and `console`'s `log`, `warn`, `error` and `info` were not called. With the setting unset, two more cases on each registration's handler: the stand-in throws a marked error, and the route throws that same error there and then; the stand-in returns a promise that rejects with a marked error, and the route returns that same promise, which rejects with it. In each the route writes nothing and logs nothing: it catches nothing and answers no 500 of its own. **FR7** one loaded route, three calls: unset hands on, `off` refuses, deleted again hands on, with no reload between them. **FR8** `installRoute.js` read as text calls `localTrustOn()` inside the exported function and reads `process.env` nowhere itself |
| AC5 | **FR10** with `off`, through the real `authMiddleware` and then the route, from each loopback peer with no forwarding header: no session is answered 401 `Sign in as the owner or an admin to do this.` and the route is never reached; a stranger's session 403 and the route is never reached; neither body holds `TAPESTRY_LOCAL_TRUST`, `local trust` or `seed-firmware`. An admin's session and the owner's each reach the route and receive the 409 of FR1. **FR11** the same four callers through a forwarding header and from a non-loopback peer answer the same. **FR12** with the setting unset: no session through a forwarding header is 401 and a stranger 403, as today; an admin, the owner, and a loopback caller with no header each reach the stand-in handler. **FR13** `ROUTE_ACCESS['POST /api/firmware/install']` is the owner's side's action it is today |
| AC6 | **FR14** `src/api/openapi.yaml`, parsed: `POST /api/firmware/install` lists the responses 200, 401, 403 and 409; the 409's description names `local-trust-off`, `TAPESTRY_LOCAL_TRUST=off` and `lifecycle seed-firmware` and says it is given to the owner or an admin, for every body, a dry run included; its schema has `success`, `code` and `error`, with the examples `false` and `local-trust-off`; and the operation's description says that with `TAPESTRY_LOCAL_TRUST=off` the owner and an admin are answered 409, that nothing is installed, and names `lifecycle seed-firmware` |
| AC7 | **FR15** the `TAPESTRY_LOCAL_TRUST` row of `docs/CONFIGURATION.md` says the route refuses the owner or an admin with a 409, and the `POST /api/firmware/install` line of `docs/DEVELOPMENT.md` that with local trust off it refuses with a 409 and installs nothing; each names `lifecycle seed-firmware`, names no other 4xx or 5xx status, and neither holds `answers success` |
| AC8 | **FR9** `src/firmware/install.js` read as text still exports `handleFirmwareInstall` and still holds `res.json({ success: true, ...result })`, the line the refusal stands in front of. **FR16** no file under `docker/`, `setup/`, `systemd/` or `deploy/`, nor `Dockerfile`, the compose files or the conf template, names `TAPESTRY_LOCAL_TRUST` (the naming check story 70's LC1 keeps, held here too). The rest of AC8 is a review-time check, below |

## A review-time check, kept out of the suite

"This story changes no file under `src/firmware/`" is checked once, in the review and in the pull request's description, by `git diff --stat` of the branch against its merge-base with `staging`: the diff names no file under `src/firmware/`, `src/operations/rules/`, `firmware/`, `docker/` or `setup/`, nor `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js`, `src/middleware/auth.js` or `src/middleware/routeAccess.js`. It is not a case of the suite. A diff against the base that stays in the gate goes on to judge every later branch, as stories 68 and 70 found (`ledger/2026-12-09-branch-scope-guards-outlive-their-branch.md`).

## The suites already there

The whole gate runs before the pull request (`npm test`). What keeps each kind of suite passing:

- **`test/brains-launcher-repo.test.js` A4** calls `registerFirmwareApiRoutes` with a stand-in app and looks for `GET /api/ready`. The registration still makes the same calls with the same paths.
- **`test/deploy-safety-sees-installs.test.js`** calls `handleFirmwareInstall` from `install.js` directly. The file is unchanged.
- **`test/close-unauth-write-surface.test.js`** reads `install.js` as text up to `async function handleFirmwareInstall`. Unchanged.
- **`test/event-less-create-set.test.js` S3** reads `registerNormalizeRoutes` as text for its own inline requires. The firmware lines at its end change from one require to another and S3 pins neither.
- **`test/default-deny-mutations.test.js` and the access harness suites** ask the central check about `POST /api/firmware/install`. The route table is unchanged.
- **`test/admin-action-sweep.test.js`** walks the registered routes against the table. No route is added or removed.
- **`test/openapi-coverage.test.js`** compares registered routes with the paths the description lists. A response added to a listed path changes neither side.
- **`test/operations/listen-host-and-local-trust.test.js` LD2** lists the files under `src/` that read `req.localTrusted`. `installRoute.js` reads the setting through `localTrustOn()` and reads nothing from the request, so the list stands.

Any other pin the gate finds is read before it is changed, and listed in the pull request.

Not covered here: the route on a booted server. Story 71's command starts one with local trust off. The done-when for this story repeats FR1 against it by hand: `up`, sign in with the external CLI as the admin, `POST /api/firmware/install` with that sign-in answers the 409 with the message of AC2, `lifecycle status` shows no firmware installed, and `lifecycle seed-firmware` then installs it. A container is not rebuilt: no file of its start changes, and FR6 and FR12 hold the route for every value a container can have.
