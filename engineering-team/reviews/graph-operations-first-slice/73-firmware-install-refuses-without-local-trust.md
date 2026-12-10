# Review: Story 73, the firmware install route refuses while local trust is off

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff ed238dff8..f796990b1` (the story's three commits, from the branch's merge-base with `staging`). The branch's fourth commit, `567a4d948`, retires a test of another story and ships separately; it is not reviewed here.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/firmware-install-refuses-without-local-trust.test.js`: 16 passed, 0 failed. `test/operations/lifecycle/seed-firmware.test.js`, which holds the moved pin SF30: 40 passed.
- [x] The suites the test plan names as leaning on the route or its registration, each run alone with `TAPESTRY_LOCAL_TRUST` unset: `brains-launcher-repo` (exit 0), `deploy-safety-sees-installs` 42, `close-unauth-write-surface` 14, `event-less-create-set` 14, `default-deny-mutations` 14, `admin-action-sweep` 9, `admin-action-sweep-access` 13, `openapi-coverage` 13 and `listen-host-and-local-trust` 23. All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `node test/operations.test.js`, the whole of it, once: 2257 passed, 0 failed, 23 skipped. No suite timed out.
- [x] `~/.tapestry` doesn't exist after any run. `git status` in the worktree was empty before this file.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0070 with its answered open question, `installRoute.js`, both registrations and the order `src/api/index.js` calls them in, `localTrustOn` in `src/lib/instance-access.js`, step 2 and step 4 of `authMiddleware`, `createInternalBridge`, `handleFirmwareInstall` and the script entry of `src/firmware/install.js`, `installFirmware` in `ui/src/api/firmware.js`, `tools/firmware-on-boot.sh`, the suite and its child helper.
- [x] 81 mutation runs, one at a time, on a copy of `HEAD` in a scratch folder (`git archive`), each file put back after its run. Section Mutations lists them.
- [x] Two probes outside the suite, on a second copy:
  - **The route on a real Express app, over HTTP.** Express 4.21.2, a JSON body parser, the real `authMiddleware`, then the route registered twice in the order `src/api/index.js` gives: the export as the normalize registration passes it, then `registerFirmwareApiRoutes` for real. `install.js` was a stand-in that counts its calls. With `off`: no session 401 and a stranger 403, each with the central check's body, and neither registration reached; an admin and the owner 409 with the body's three keys and the sentence of AC2, 316 bytes, for an empty body, a dry run, pass 2 alone, no body, and through `X-Forwarded-For`. The first registration answered each time and the second was never reached. With the setting unset, empty and `on`, each caller from loopback reached the stand-in once through the first registration, and the answer was the stand-in's own.
  - **`install.js` run as a script against a server that answers 401 to every request**, which is what a server with local trust off answers a caller with no sign-in. It made 188 requests, printed a failure for each concept and exited 1 with the 401's message. It doesn't report success.
- [ ] The done-when of the test plan, FR1 by hand against a server started from a checkout with local trust off, was not done here. No container was started and no image built.

## Spec and ADR adherence

- [x] **AC1, with local trust off the route refuses.** 409 `{ success: false, code: 'local-trust-off', error }`, for every body, before `handleFirmwareInstall`, the bridge or the app is touched. Held by FR1 and FR2 on each registration and by the HTTP probe. Another status, another body, a refusal that falls through to the install, and a dry run or a single pass let through were each killed (A04 to A09, A13, A25 to A31, A33, A34, A37).
- [x] **AC2, the message.** The sentence is a constant with no interpolation. FR3 compares it whole and puts a marker in every other variable of the environment, the headers and the body (A10 to A12, A35, A36).
- [x] **AC3, both registrations refuse.** One export, passed by name in both files. FR4 compares the function each registers with the export, and FR1 runs each alone. Either registration put back, dropped, wrapped, doubled or preceded by a pass-through was killed (B01 to B07, B10 to B14). An unguarded registration outside `src/api` is not seen (finding 2).
- [x] **AC4, with local trust on the route is today's.** The wrapper is one comparison and `return handleFirmwareInstall(req, res)`. It has the handler's arity of two, so Express treats it as it treated the handler. It catches nothing and logs nothing, so an install that rejects still rejects out of the route as it did. `installRoute.js` requires `install.js` at load, as `src/api/firmware/index.js` did before, and the normalize registration still requires it inside the function. The setting is read on each call (A20 to A24, E05). The suite holds the hand-on for a handler that returns; it has no case for one that throws or rejects (finding 1).
- [x] **AC5, a visitor learns nothing new.** The refusal is in the handler's position. `src/middleware/auth.js` and `routeAccess.js` are not in the diff. FR10 to FR13 run the real central check in front of the route, and E01, E02 and E04 were killed.
- [x] **AC6, the API description.** The 409 is listed with its code, the setting and a schema. FR14 holds the four statuses and two words of the 409's description (finding 3).
- [x] **AC7, the docs.** The `TAPESTRY_LOCAL_TRUST` row of `docs/CONFIGURATION.md` and the line in `docs/DEVELOPMENT.md` say the route refuses with a 409 and point to `lifecycle seed-firmware`. Neither doc says "answers success" anywhere now. Both read true against the code.
- [x] **AC8, the protected paths.** `git diff --stat ed238dff8..f796990b1` over `src/firmware/`, `src/operations/rules/`, `firmware/`, `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js`, `src/middleware/`, `bin/`, `docker/`, `setup/`, `systemd/`, `deploy/`, `Dockerfile`, the compose files, `clients/` and `ui/` is empty.
- [x] **Other ways to the install.** Under `src/`, `bin/`, `tools/`, `scripts/`, `clients/` and `ui/`, only `installRoute.js` requires `handleFirmwareInstall`. `createInternalBridge` is not exported and is called only inside `handleFirmwareInstall`. `bin/control-panel.js` registers no `/api/` route before `authMiddleware`. `tools/firmware-on-boot.sh`, `scripts/brain-drill.sh` and `scripts/scratch-stack.sh` call the route over HTTP and each treats an answer without `"success":true` as a failure, so a 409 or a 401 stops them with the answer printed. The Firmware Explorer throws `data.error` whenever `success` is not true, whatever the status, so the page shows the sentence. The script entry fails with exit 1 (the second probe). No caller found answers success with nothing installed.
- [x] **The ADR's answer.** The paragraph under the open question says who decided, what the route now does and where, and names the three earlier lines of the ADR that describe the route before this story. Each of those lines is in the ADR as quoted.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the three commit messages.
- [x] **Against the tip of `staging`.** `git diff origin/staging..HEAD` also shows ADR 0072 and story 72 going back to Proposed and Draft. That is `staging` having moved since the branch was cut (two commits, the ADR's acceptance). The branch doesn't touch either file and a merge keeps staging's.

## Findings

### Blocking

None.

### Non-blocking

1. **No test has an install that fails, so a route that swallows the failure passes.** AC4 says the route "returns what it returns", and the story's Decisions say it "catches nothing and logs nothing, so every answer and every error of the install is the handler's own". The stand-in `handleFirmwareInstall` only ever returns a marker. A route that catches a rejection of the install and answers 500 itself survives the whole suite (A39), as does a `try`/`catch` around the hand-on (A38), a route made `async` (A32) and a line logged with trust on (A40). The code is right today; the claim has no test.

   Fix: in FR6, two more cases per registration with the setting unset. In one the stand-in throws, in the other it returns a promise that rejects, each with a marked error. The route's own return value, taken without `await`, is the same object the stand-in returned (or the same error is thrown), the response stand-in recorded no write, and `console.log`, `warn` and `error` were not called.

2. **FR5 looks for an unguarded registration only under `src/api`.** `app.post('/api/firmware/install', require('../src/firmware/install').handleFirmwareInstall)` added to `bin/control-panel.js` above `api.register(app)` survives (B09). Express would reach it first, and the install would again answer success with nothing installed while local trust is off.

   Fix: FR5 lists the files under `src/` and `bin/` whose code names `handleFirmwareInstall`, and expects `src/firmware/install.js` and `src/api/firmware/installRoute.js` and no other.

3. **The description and the docs are held by a few words each.** In `src/api/openapi.yaml`, the 409's example code changed to another word (C05), its pointer changed to another command (C08) and the sentence added to the operation's description removed (C06) each survive. In the docs, `503` in place of `409` in the CONFIGURATION row (D05), `500` in the DEVELOPMENT line (D06) and "refuses everyone" in place of "refuses the owner or an admin" (D09) each survive, because FR15 accepts `409` or `refuses`.

   Fix: FR14 also checks that the 409's description names `lifecycle seed-firmware`, that the schema's `code` example is `local-trust-off`, and that the operation's description names the 409. FR15 asks each line for `409` itself, and the CONFIGURATION row for "the owner or an admin".

4. **Small things.**
   - The story's `**Status:**` is `In progress` and its eight criteria are unticked. Both change on this PASS.
   - The story lists the refusals under `src/operations/catalog/graph/` that say "Install it first (POST /api/firmware/install)" as out of scope. On a run from a checkout that advice now leads to the 409, whose sentence gives the working command, so a person gets there in two steps. A follow-up story could name `lifecycle seed-firmware` in those refusals.
   - `status(409)` called twice survives (A41). It changes nothing a caller sees.

### Left

1. A server whose setting is changed without a restart doesn't exist: the setting is the process's environment. The route reads it on each request all the same, as the central check does, so the two can't disagree within one request.
2. With local trust on the install is as it was, including what was already true of it: `handleFirmwareInstall` keeps its bridge in module state, so two installs at once share it. This story doesn't touch that file.
3. The normalize registration was exercised in the suite's child with stand-ins for the driver, the keys and the store, and in the HTTP probe by the same export registered first. `registerNormalizeRoutes` was not run against a real graph here.
4. Four survivors change nothing a reader of the story would call wrong, or belong to finding 1's one fix: A32, A38, A40 and A41.

## Mutations

Ids: A in `src/api/firmware/installRoute.js`; B in the two registrations, `src/api/index.js` and `bin/control-panel.js`; C in `src/api/openapi.yaml`; D in the two docs and two files of the container's start; E in the central check, the route table, `src/lib/instance-access.js` and `src/firmware/install.js`; F in the child helper. A plain id ran against the new suite. A trailing b ran against `test/operations/lifecycle/seed-firmware.test.js` alone.

81 runs, 69 killed and 12 survived.

Killed (69): A01 to A31, A33 to A37; B01 to B08, B10 to B14; C01 to C04, C07; D01 to D04, D07, D08; E01 to E05; F01; B01b, A14b, A37b.

What the killed ones were:
- A: the condition inverted, never true, always true; the status 503 and 200; `success: true`; the code reworded and removed; the setting's value added to the body; the message without its last sentence, with a header in it, with a variable of the environment in it, with the setting misnamed, with the command misnamed; a refusal with no `return`, which goes on to the install; no answer at all; `send` in place of `json`; a `Retry-After` header; `error` renamed; the bridge made, or a request handed to the app, before refusing; a refusal only for a request with a session; a dry run let through, pass 2 alone let through, a read of the body that throws when there is none; with trust on, the return value dropped, a copy of the request, a third argument, the handler called twice, a header set, a status set; the setting read at load, read from the environment in the file itself, matched in any case, trimmed, and off for `false` and `0`.
- B: either registration put back to the handler; the firmware registration passing a wrapper of its own; the normalize one passing a wrapper under the export's name, an unguarded copy that never names the handler, the route twice, a pass-through in front of it, another path; either registration dropped; the firmware one as `GET`, and with a second handler after the route; a second unguarded route in `src/api/index.js`.
- C: the 409 removed, listed as 503, without its code, without the setting; the 403 removed.
- D: either doc back to "answers success"; either without `lifecycle seed-firmware`; the setting named in `docker-compose.yml` and in `docker/entrypoint.sh`.
- E: the route made public in the table; a loopback caller trusted while the rule is off; the 401's message naming the setting; `localTrustOn()` false for `OFF`; `install.js` answering by another line.
- F: the child ignoring the value of the setting a case asks for.
- b: the firmware registration put back to the handler, and the hand-on removed or its `return` dropped, each caught by SF30.

Survived (12):
- Finding 1 (4): A32, A38, A39, A40.
- Finding 2 (1): B09.
- Finding 3 (6): C05, C06, C08, D05, D06, D09.
- Finding 4 (1): A41.

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. With `TAPESTRY_LOCAL_TRUST=off` the owner and an admin are answered the 409 from whichever registration Express reaches, for every body, a visitor and a stranger get the central check's 401 and 403 first, and the sentence holds nothing read at run time. With the setting unset, empty or `on` the route is `handleFirmwareInstall(req, res)` and nothing else. No other caller of the install was found that reports success with nothing installed. The fixes are tests: finding 1 holds the story's own claim that the install's errors pass through untouched, finding 2 widens one search, and finding 3 tightens four checks of text.

## On PASS

- [ ] Story `**Status:**` flipped to `Done` and its criteria ticked. Left to the developer with the fixes; this review changed no file but itself.

## Fixes

1. **Finding 1, an install that fails.** FR6 has two more cases per registration with the setting unset. In one the stand-in `handleFirmwareInstall` throws a marked error, and the route throws that same error there and then. In the other it returns a promise that rejects with a marked error, and the route returns that same promise, which rejects with it. In both the response stand-in records no write and `console`'s `log`, `warn`, `error` and `info` are not called. Every hand-on case now takes the route's return value without `await` and counts console calls, in this process and in the child (`test/helpers/firmwareInstallRouteChild.js`). Commit `37bd23021`. Kills A32, A38, A39 and A40.
2. **Finding 2, a registration outside `src/api`.** FR5 lists the files under `src/` and `bin/` whose code names `handleFirmwareInstall` and expects `src/firmware/install.js` and `src/api/firmware/installRoute.js` and no other. Commit `37bd23021`. Kills B09.
3. **Finding 3, the description and the docs.** FR14 asks the 409's description for `local-trust-off`, `TAPESTRY_LOCAL_TRUST=off`, `lifecycle seed-firmware` and its sentence on who gets it ("Given to the owner or an admin, for every body, a dry run included."), the 409's schema for `success`, `code` and `error` with the examples `false` and `local-trust-off`, and the operation's description for the 409 given to the owner and an admin with `TAPESTRY_LOCAL_TRUST=off`, nothing installed and `lifecycle seed-firmware`. FR15 asks the CONFIGURATION row for "refuses the owner or an admin with a 409" and the DEVELOPMENT line for "refuses with a 409 and installs nothing", and each for no 4xx or 5xx status but 409. Commit `37bd23021`. Kills C05, C06, C08, D05, D06 and D09.
4. **Finding 4, small things.** The story's criteria are ticked and its status is Done. Its new Follow-up section names the refusals under `src/operations/catalog/graph/` and the one in `src/api/concept/pullClassThread.js` that say "Install it first (POST /api/firmware/install)", which with local trust off now lead to the 409; they are left for a story of their own. Commit `ba1774437`. A41 is left as it was: `status(409)` called twice changes nothing a caller sees.

The test plan's rows for FR5, FR6, FR14 and FR15 say what the suite now checks (commit `37bd23021`).

**Mutations, rerun.** The review's 81 mutations, unchanged, on a fresh `git archive` of `37bd23021` in a scratch folder: 80 killed, 1 survived. The survivor is A41, for the reason above.

**Gates.** The new suite 16 passed; `test/operations/lifecycle/seed-firmware.test.js` 40; story 70's suites `listen-host-and-local-trust` 23, `local-trust-agent-through-cli` 4, `close-unauth-write-surface` 14 and `external-cli` 53, each run alone with `TAPESTRY_LOCAL_TRUST` unset. `scripts/harness-lint.sh` clean, 0 violations. `node test/operations.test.js`, the whole of it, once: 2260 passed, 0 failed, 20 skipped. `~/.tapestry` doesn't exist after any run.
