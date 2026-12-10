# Story 73: The firmware install route refuses while local trust is off

**Status:** Done
**Created:** 2026-12-10
**Type:** Fix

## Background

Story 70 gave the server `TAPESTRY_LOCAL_TRUST`. Set to `off`, the central check stops treating a loopback request with no forwarding header as a local caller, and every request is judged by its sign-in (ADR 0070 Decision 3). A run from a checkout sets it (story 71).

`POST /api/firmware/install` depends on that trust. Its handler, `handleFirmwareInstall` in `src/firmware/install.js`, installs through `createInternalBridge`: it hands the app requests of its own, with the peer `127.0.0.1` and an empty session, for `/api/normalize/*`, `/api/tapestry-key/*`, `/api/neo4j/query`, `/api/strfry/publish` and `/api/relay/external`. With local trust off each of those is a visitor's request, and every write is refused 401 or 403. `install.js` records a refused concept as one that exists and goes on, and the handler answers success unless something throws. So an owner or admin who calls the route is answered 200 `{ success: true, … }` and nothing is installed (ADR 0070 Decision 5, the bridge's row).

ADR 0070 left this as its open question: whether the route should refuse while local trust is off, where the route is registered. On 2026-12-10 the repository's owner decided that it does.

Three facts set the shape of the fix:

- **The route is registered twice.** `registerNormalizeRoutes` in `src/api/normalize/index.js` ends with `app.post('/api/firmware/install', handleFirmwareInstall)`, and `registerFirmwareApiRoutes` in `src/api/firmware/index.js` has the same line. `src/api/index.js` calls the normalize registration first, and the handler never calls `next()`, so Express runs the normalize registration's handler and the firmware one's is never reached. Both must refuse, so that the answer doesn't depend on that order.
- **`src/firmware/` is protected.** `install.js` doesn't change. The refusal sits in `src/api`, in front of the handler.
- **The central check runs first.** `bin/control-panel.js` mounts `authMiddleware` on the app before any route of `src/api`, and `src/middleware/routeAccess.js` gives `POST /api/firmware/install` to the owner's side. With local trust off a request with no session is answered 401 there, and a signed-in key that is neither the owner nor an admin 403, before any handler runs.

Who calls the route:

- **The Firmware Explorer page.** `installFirmware` in `ui/src/api/firmware.js` reads the answer's JSON whatever its status and throws `data.error` when `success` is not true. `FirmwareExplorer.jsx` shows that text in the page's error line. So a refusal with `success: false` and an `error` is shown to the person as written, with no change to the UI.
- **`tools/firmware-on-boot.sh`.** It calls the route from inside the container with no session, and treats any answer without `"success":true` as an install that did not finish. In a container local trust is on and the script is unaffected. In a container whose operator set `off`, the central check already answers it 401 (ADR 0070 Decision 5), so it never reaches the handler either way.

## User-facing description

As the owner or an admin of an instance run with local trust off, when I ask for the firmware install I want to be told that it can't run here, which setting is the reason, and how to put firmware in, so that I'm never told an install worked that wrote nothing. As the owner of a brain in its container, I want the route to do what it does today.

## Acceptance criteria

- [x] **AC1: With local trust off, the route refuses.** With `TAPESTRY_LOCAL_TRUST=off`, a `POST /api/firmware/install` that passed the central check is answered 409 with the body `{ success: false, code: 'local-trust-off', error }`. `handleFirmwareInstall` is not called, `createInternalBridge` is not called, and no request is handed to the app. The answer is the same for every body, a dry run and a single pass included.
- [x] **AC2: The message.** `error` reads: `Firmware was not installed. This route installs through calls the server makes to itself, which it accepts only while local trust is on, and local trust is off here (TAPESTRY_LOCAL_TRUST=off). Put firmware in with lifecycle seed-firmware instead. Nothing changed.` It names the setting and `lifecycle seed-firmware`. It holds nothing read from the environment, the conf or the request.
- [x] **AC3: Both registrations refuse.** The route registered by `registerNormalizeRoutes` and the one registered by `registerFirmwareApiRoutes` are the same function, exported by one new module under `src/api/firmware/`. Neither file passes `handleFirmwareInstall` to `app.post` itself. The answer of AC1 holds for each registration taken alone, so it doesn't depend on which `src/api/index.js` registers first.
- [x] **AC4: With local trust on, the route is today's.** With `TAPESTRY_LOCAL_TRUST` unset, empty, `on`, or any value `localTrustOn()` answers true for, the route calls `handleFirmwareInstall(req, res)` once with the request and response it was given, returns what it returns, and writes nothing to the response itself. The setting is read on each request, as the central check reads it.
- [x] **AC5: A visitor learns nothing new.** The refusal is made in the route's handler position, after the central check. With local trust off, a request with no session is answered 401 `Sign in as the owner or an admin to do this.`, and a signed-in key that is neither the owner nor an admin 403, each by the central check, with a body that names neither the setting nor `seed-firmware`. Only the owner and an admin receive the 409. `src/middleware/auth.js` and `src/middleware/routeAccess.js` don't change.
- [x] **AC6: The API description says so.** `src/api/openapi.yaml` lists the 409 for `POST /api/firmware/install`, with its code and when it is given.
- [x] **AC7: The docs say what the route does.** The `TAPESTRY_LOCAL_TRUST` row of `docs/CONFIGURATION.md` and the list of what a run from a checkout doesn't run in `docs/DEVELOPMENT.md` say that the route refuses with local trust off and point to `lifecycle seed-firmware`. Neither says the route answers success.
- [x] **AC8: The protected paths are untouched.** Nothing under `src/firmware/`, `src/operations/rules/` or `firmware/` changes, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. No file of the container's start changes, and none sets `TAPESTRY_LOCAL_TRUST`.

## Decisions

**The status is 409.** The request is well formed and the caller is allowed to make it. What stands in its way is the state of the server: a setting the caller can read about and an operator can change. 409 says that, and the API already uses it for a request that can't run as things stand (a run that is already queued, for one). 503 was the other candidate. It tells a client and a monitor that the service is down for now and worth trying again, and a retry here gets the same answer until someone restarts the server with another setting. 401 and 403 are ruled out because the caller is signed in with enough standing: the external CLI signs in again on a sign-in refusal, and the UI would tell an owner they aren't one. A 200 with `success: false` would be read as success by anything that checks the status alone.

**The body has `success`, `code` and `error`.** `success: false` and `error` are what the UI and `tools/firmware-on-boot.sh` read today. `code` gives a client one fixed word to test for, as the API's other refusals do.

**The refusal comes after the central check.** It is the first thing the route's handler does, and it is not a middleware in front of `authMiddleware`. A visitor and a signed-in stranger get the 401 and 403 they get today, so the 409 tells only the owner and admins that local trust is off. The boot log already tells the operator the same thing (ADR 0070 Decision 4).

**One wrapper, registered twice.** A module `src/api/firmware/installRoute.js` requires `localTrustOn` from `src/lib/instance-access.js` and `handleFirmwareInstall` from `src/firmware/install.js`, and exports one function that refuses or hands on. Both registrations pass that function. The duplicate registration itself stays: removing one is a change to what the two modules register, which other suites pin, and it is not needed for the fix.

**A dry run is refused too.** The route gives one answer while local trust is off. A dry run that reported what an install would do would describe an install that can't happen here.

**With trust on, nothing is added.** The wrapper does one string comparison and calls the handler with the same two arguments. It catches nothing and logs nothing, so every answer and every error of the install is the handler's own.

## Out of scope

- Making the install's bridge work with local trust off, by giving its requests the caller's session or a standing of their own. That changes `src/firmware/install.js`.
- Removing the second registration of the route.
- `install.js` run as a script over `TAPESTRY_API_BASE`. It calls the routes over HTTP and never passes through this route.
- The refusals under `src/operations/catalog/graph/` that say `Install it first (POST /api/firmware/install)`. With local trust off that advice now leads to a 409 whose message names `lifecycle seed-firmware`.
- The Firmware Explorer page. It shows the refusal's text in its error line as it shows any other failure.
- Making a container's scheduled jobs and firmware on boot sign in, so that a container could run with local trust off.

## Follow-up

- **The refusals that send a person to the route.** The refusals under `src/operations/catalog/graph/` (`_properties.js`, `_elements.js`, `_concepts.js`, `_memberships.js`, `_removal.js`, `_fields.js`, `create-set.js`, `update-node.js`, `delete-node.js`) and the one in `src/api/concept/pullClassThread.js` say "Install it first (POST /api/firmware/install)". With local trust off that advice now leads to this story's 409, whose sentence names `lifecycle seed-firmware`, so a person gets there in two steps. A follow-up story could have those refusals name `lifecycle seed-firmware` too. That changes each refusal's text and the suites that pin it, so this story leaves it.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md` (its open question, answered 2026-12-10)
- Test plan: `engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.test-plan.md`
