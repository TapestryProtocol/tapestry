# Review: Story 70, the listen host and local trust as settings

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff 36d2cbb93..e1fa57561` (the story's three commits).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/listen-host-and-local-trust.test.js`: 22 passed, 0 failed. `test/operations/local-trust-agent-through-cli.test.js`: 4 passed.
- [x] The 58 suites under `test/` that load `src/middleware/auth.js`, read `bin/control-panel.js`, or stamp `req.localTrusted` themselves, each run alone with neither setting in the environment: all passed. Among them `close-unauth-write-surface` 14, `default-deny-mutations` 14, `auth-path-case` 5, `auth-head-requests` 5, `admin-action-sweep` 9, `admin-action-sweep-access` 13, `negentropy-sync-access` 10, `negentropy-sync-presets` 95, `openapi-coverage` 13, `site-trust-signals` 20, `tagging-edges-wiring` 87, `task-queue-bullmq` 18 and `external-cli` 53.
- [x] The 28 other agent-through-CLI suites under `test/operations/`, which start `externalCliServer.js` with no `forwarded` field: all passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `node test/operations.test.js`, the whole of it, once: 2059 passed, 0 failed, 20 skipped. No suite timed out.
- [x] `~/.tapestry` doesn't exist after any run. `git status` in the worktree is empty.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0070, the epic's spec in `docs/loom/`, ADRs security-auth-exposure/0001 and 0002, `authMiddleware` whole, `callerOf` and `gate`, `createInternalBridge` and `handleFirmwareInstall`, `invokeNormalizeHandler`, `authed` in `clients/cli/src/signin.js`, `docker/entrypoint.sh`, `docker-compose.yml` and both suites.
- [x] 103 mutation runs, one at a time, on a copy of `HEAD` in a scratch folder (`git archive`), each file put back after its run. Section Mutations lists them.
- [x] Three probes outside the suites, on the same copy:
  - **The two middlewares side by side.** The base's `auth.js` and this branch's were loaded in one process and asked the same 822,500 requests: every entry of the route table and five more paths (470), seven peers, five header sets, five sessions (none, the owner, an admin, a stranger, a session not authenticated), and ten values of `TAPESTRY_LOCAL_TRUST` that leave the rule on (unset, empty, `on`, `OFF`, `Off`, `false`, `0`, `true`, and `off` with a space on either side). No answer differed: the pass, the status, the body and the stamp were the same each time. With `off`, 82,250 requests: none was stamped, no request without a session passed a route that isn't public, and every request the base did not call local got the base's answer.
  - **The real entrypoint with a value it doesn't know.** `bin/control-panel.js` can't load from a checkout until story 68 merges, so it was started behind a shim that resolves the container's module path by name. With `false`, `OFF` and `off` with a trailing space it printed the line of Decision 4 on stderr, exited 1, and nothing listened on its port.
  - **The firmware install with the rule off** (finding 1).
- [ ] No container was started and no image built. The server was not booted against Neo4j or Redis; story 71 does that.

## Spec and ADR adherence

- [x] **AC1, the listen host.** `listenArgs(port)` is `[port]` unset and empty, `[port, host]` otherwise, and both servers call `listen(...listenArgs(port), callback)`. LH2 binds a real socket to `127.0.0.1` and finds a connection to each other IPv4 address of the machine refused. Each change to either function was killed (A01 to A08, A19, A36), and each change to the two `listen` calls (C01 to C04, C14).
- [x] **AC2, the trust setting.** `localTrustOn()` is false for `off` alone and reads the environment on each call. A looser match (any case, trimmed, a prefix, `false`, `0`, `no`), a value read at load, and a read of the environment in `auth.js` itself were each killed (A10, A11, A15 to A18, A38, B07, B08).
- [x] **AC3, with both unset every decision is today's.** True, by the side-by-side probe above. The suite holds it for requests with no session. For a signed-in request from loopback it holds only what LX2 holds (finding 3).
- [x] **AC4, with the rule off no request is local.** The diff to `auth.js` is one `require` and one clause in step 2. Every reader of `req.localTrusted` under `src/` is behind that stamp or behind `invokeNormalizeHandler`'s own, whose callers are gated routes. No websocket upgrade handler exists in `bin/control-panel.js`, and no `/api/` route is registered before `app.use(authMiddleware)`. One other place reads the peer's address itself, and it narrows access (finding 2). Nine ways to leave a loopback request local with the rule off were each killed (B01, B05, B06, B10, B11, B18 to B21), as was a `callerOf` and a write gate that read the peer (F01, F02).
- [x] **AC5, a value the server doesn't know stops the start.** `problems()` has a killing mutation for each of its four passing values, for a value echoed in the line, and for a trimmed or lower-cased match (A20 to A29). The exit itself is held as text only (finding 4), and by the probe above.
- [x] **AC6, both logged at start.** `bootLines()` is compared word for word for the four pairs, and a marker placed in every other variable of the environment appears in no line (A30 to A33, A37).
- [x] **AC7, an agent signs in with no proxy.** LX1 runs the real CLI with an admin's key against the helper with `forwarded: false` and the rule off: one sign-in, `whoami` answers `admin`, and an operation answers the admin by its key. LX2's `local` answer with the setting unset shows that nothing added the header. The criterion's last clause, that such a server receives no sign-in request, is false, and the ADR says so (finding 6).
- [ ] **AC8, what leaned on the rule is listed.** The 39 reads in 17 files are all in Decision 5, and LD2 holds the list against the code and against the ADR. `lifecycle seed-firmware` and `status` call no route. Two things are wrong: what the firmware install does with the rule off (finding 1), and a second loopback check the ADR doesn't name (finding 2).
- [x] **AC9, the container is unchanged.** `git diff --stat` over `docker/`, `setup/`, `systemd/`, `deploy/`, `Dockerfile`, the three compose files, `config/brainstorm.conf.template`, `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, lifecycle's `_seed.js` and `clients` is empty. Neither name appears anywhere in the repo outside this story's files, `docs/CONFIGURATION.md` and `docs/loom/`. `docker-compose.yml` passes the container a fixed list of variables, and neither is in it. `trust proxy` is set nowhere.
- [x] **The boot order.** `src/lib/instance-access.js` requires nothing, so loading it from `auth.js` and from the entrypoint adds no cycle and no work at load. The check runs after `secure-storage.env` and `lib/config` are loaded, which is where a value could come from, and before the app is made.
- [x] **The decision still stands.** `authed` signs in before its first request whenever it keeps no sign-in, so "a sign-in wins on loopback" would have let the CLI's admin in with no setting. It still leaves a page in the browser, which sends no session, local with the owner's powers, and it changes every container's rule. The first of those is the reason this story exists. B17 is that option as a mutation, and LX2 kills it.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the three commit messages.

## Findings

### Blocking

1. **With the rule off, the signing firmware install answers success having made nothing. The ADR and the doc say it fails.** Decision 5 says of the install's bridge: "Its writes are refused 401 or 403, and the signing install fails." `docs/CONFIGURATION.md` says `off` "stops" it. The probe called `handleFirmwareInstall` as a signed-in admin with the rule off, over an app made of the real central check and a stub behind it. The bridge's 146 writes were each refused with the sign-in message, the 311 calls to public routes passed as a visitor's, and the handler answered `200 { success: true, pass1, pass2, pass3 }`. `install.js` records a refused concept as `{ existing: true }` and goes on, and the handler answers success unless something throws. The stub stands in for Neo4j and strfry, so what a full stack answers was not seen; the refusals and the handler's answer don't depend on them. So an owner or admin who presses install on an instance with the rule off is told it worked. AC8 asks the ADR to say what happens to each caller, and for this one it doesn't.

   Fix: in Decision 5's row and in the `TAPESTRY_LOCAL_TRUST` row of the doc, say that `POST /api/firmware/install` answers success with its writes refused, and that firmware goes in by `lifecycle seed-firmware`. `src/firmware/install.js` is a protected path, so the handler stays as it is in this story. A refusal of that one route while the rule is off, made where the route is registered, would close it; that is the owner's call, and story 71's doc should give the warning either way.

### Non-blocking

2. **A second loopback check, which the ADR doesn't name.** `isLoopbackRequest` in `src/api/trustedList/index.js` reads `req.socket.remoteAddress` and the two forwarding headers itself, for `POST /api/trusted-list/refresh-all-pinned-tags` and `refresh-applicability-lists`. It refuses a caller who isn't on loopback; it lets no one in. Both routes are the owner's side's in the table, so with the rule off a visitor on loopback gets 401 from the central check, and a signed-in owner or admin on loopback passes both checks. Behind nginx no one reaches them, as today. Decision 3 says that with the rule off "the peer's address and the forwarding headers decide nothing", which these two routes and `sameHost` in the tagging-edges pass contradict. Fix: a row for it in Decision 5, that sentence reworded to "decide nothing in the central check", and LD2 widened to list the files under `src/api/` that read `remoteAddress`.

3. **AC3 is held only for requests with no session.** LT4's table has no row with a session, so moving step 2 below the customer-or-owner quirk survives both new suites and the eight older ones that call the middleware (B16, B16b). After that move a signed-in stranger on loopback, rule on, gets 403 from `POST /api/neo4j/query` where today the request is local. The side-by-side probe shows the branch is right; no test would catch the regression. Fix: LT4 rows for each loopback peer with a stranger's session, on the three quirk routes and one route of each kind, each expecting the local answer.

4. **The exit at start is held as text, loosely.** LB2 checks that `problems()` and `process.exit(1)` appear in order before the two `listen` calls. Changing the test to `accessProblems.length > 1`, which never exits, survives (C20). So do logging one boot line of two in the HTTPS callback (C19) and logging the whole environment beside them (C21). Fix: LB2 pins the five lines of the check whole and LB4 each callback's body whole. Story 71 can boot the server, and its done-when should start it once with `TAPESTRY_LOCAL_TRUST=false` and expect exit 1, the line, and a free port.

5. **LC1 looks for the two names in fewer files than a container reads.** It reads `docker/`, `setup/`, `Dockerfile`, `docker-compose.yml` and the conf template. Either name added to `docker-compose.dev.yml`, `docker-compose.override-example.yml`, a unit under `systemd/` or `deploy/` survives (D05, D06, D11, D12). Fix: add those four to the names check.

6. **The story and the test plan still state what the ADR found false.** AC7 says the server with the setting unset "receives no sign-in request", and the test plan's LX2 says "the record holds no request under `/api/auth/`". The suite asserts neither, rightly, and the ADR's last section says why. Context 6 and the "sign-in wins" option keep their first wording above that section. Fix: amend AC7 and the LX2 row to what LX2 asserts, and mark Context 6 and the option's first count as corrected below.

7. **Small things.**
   - LB1's refused values leave out `true`, the likeliest thing a person types. A `problems()` that passes it survives (A41). Add it.
   - A host that is only spaces is passed to node as an address (A40), and no test has a host with a capital letter (A34). The first fails in `listen`, which is what the ADR chose. One line in LH1 would hold each.
   - LD2's search misses a reader that names the request something other than `req` (D10). Say so in its comment.
   - The story, the ADR and the test plan are dated 2026-12-10. The commits are from 2026-12-09.
   - Both rows in `docs/CONFIGURATION.md` sit in the table headed "Set in `docker-compose.yml` under `environment`", and the text of each says no container sets it. A sentence above the two rows, or a table of their own, would stop a reader adding them to a compose file.

### Left

1. A browser where the developer has signed in to the instance's UI holds a session, and CORS with credentials lets a page from another site use it. The ADR's Consequences says this and the story puts CORS out of scope. With the rule off a page with no session is a visitor, which is the gain claimed.
2. Under `USE_HTTPS=true` a host the machine can't bind is logged by the server's error handler and the process stays up with nothing listening. A taken port does the same today.
3. `invokeNormalizeHandler` stamps the request it builds, in 19 places in `src/api/normalize/index.js`. I read the helper and its comment and did not trace each caller's route. The side-by-side probe shows no route but a public one passes without a session.
4. A signed-in stranger asking one of the three quirk routes makes `customerManager` try to create `/var/lib/brainstorm/customers`. On this machine that failed with EACCES and wrote nothing. It is older than this story, and story 68 moves the folder to a setting.
5. Five survivors change nothing a reader of the story would call wrong: C17 (the line on stdout in place of stderr), C18 (the check made right before `listen`, where the story's "before it listens" still holds), B17b (the older suites don't sign in from loopback; LX2 kills it), and A34 and A40 above.

## Mutations

Ids: A in `src/lib/instance-access.js`, B in step 2 of `authMiddleware`, C in `bin/control-panel.js`, E in `test/helpers/externalCliServer.js`, D in the docs and the files LD1, LD2 and LC1 read, F in two readers of the stamp (`callerOf`, and the write gate of `queryPost.js`). A plain id ran against the two new suites. A trailing b ran against eight older suites alone: `close-unauth-write-surface`, `default-deny-mutations`, `auth-path-case`, `auth-head-requests`, `admin-action-sweep-access`, `negentropy-sync-access`, `harden-compute-endpoint` and `external-cli`.

103 runs, 87 killed and 16 survived.

Killed (87): A01 to A33, A35 to A38; B01 to B08, B10 to B13, B15, B17 to B21; B02b; C01 to C16; E01 to E06; D01 to D04, D07 to D09; F01, F02.

What the killed ones were:
- A: `listenHost` without the empty case, without the unset case, trimmed, always null, read at load; `listenArgs` always with a host, never with one, in the other order, with `undefined` for no host; `localTrustOn` as `=== 'on'`, any case, trimmed, a prefix, always true, always false, inverted, off for `false`, `0` or `no`, read at load; `problems` without each of its four passing values, always empty, trimmed, lower-cased, with the value in the line, reworded, two lines; `bootLines` with either pair swapped, with the setting's value or the port added, reworded; either name changed.
- B: the clause dropped, inverted, joined by "or", the header test dropped; a stamp with no pass and a pass with no stamp while the rule is off; the value read at load and read from the environment in `auth.js`; the rule kept on, while off, for a signed-in caller, for `GET`, for `::1`, for owner-only routes, for the operations' routes and for the Cypher route; `::1` and `X-Real-IP` dropped from today's rule; a loopback caller refused outright while off; the rejected option, a sign-in that wins on loopback (LX2). B02b: the inverted clause against the older suites.
- C: each `listen` call back to `listen(port, …)`; a fixed host, a fixed port, the host read from the environment in the entrypoint; the check removed, exiting 0, not exiting, moved into the `listen` callback, moved above the configuration; the boot lines dropped from either callback, logged before the running-on line; that line reworded; `trust proxy` turned on; the value printed with the refusal.
- E: the header added only for `forwarded: true`, always, never, only for `false`, for any falsy value; `X-Real-IP` added when `forwarded` is false.
- D: either row of the doc removed; a reader's row removed from the ADR; a new reader added under `src/`; either name added to the conf template or to `docker/entrypoint.sh`; `lifecycle status` made owner-only.
- F: `callerOf` and the Cypher write gate each made to call a loopback peer local with no stamp.

Survived (16):
- Finding 3 (2): B16, B16b.
- Finding 4 (3): C19, C20, C21.
- Finding 5 (4): D05, D06, D11, D12.
- Finding 7 (2): A41, D10.
- Left 5 (5): A34, A40, B17b, C17, C18.

One more run named a comment line in `queryPost.js` and changed no code. It is not counted; F02 is the same mutation on the code.

## Verdict

**PASS WITH FIXES**

The security claim holds. With neither setting given, the new middleware answered 822,500 requests as the base's does, and the `listen` call is `listen(port, callback)`. With `TAPESTRY_LOCAL_TRUST=off` nothing is stamped, no request without a session passed a route that isn't public, and the only other loopback check in the server narrows access. Finding 1 blocks the merge because the ADR and the doc say the firmware install fails with the rule off, and it answers success; the fix is two sentences. Findings 3 and 4 are tests to write before the next change to step 2 or to the entrypoint's start. Findings 2, 5, 6 and 7 are rows, lines and wording.

## On PASS

- [x] Story `**Status:**` flipped to `Done` once finding 1 was fixed (see Fixes). The pull request's CI is still to come.

## Fixes

**Date:** 2026-12-09. Commits `201181891` (docs) and `06fdc362e` (tests). No file under `src/`, `bin/`, `src/firmware/`, `firmware/`, `docker/` or `setup/` changed. The surviving mutations were run again on a `git archive` copy of the fixes, one at a time, against the two new suites (a trailing b: against the eight older suites, as before).

1. **The firmware install with the rule off (blocking).** Decision 5's row for the bridge now says that every write it makes is refused 401 or 403, that nothing is installed, and that `POST /api/firmware/install` still answers 200 `{ success: true, … }`, because `install.js` records a refused concept as one that exists and goes on. The `TAPESTRY_LOCAL_TRUST` row of `docs/CONFIGURATION.md` says the route answers success with every write refused, and to put firmware in from a checkout with `lifecycle seed-firmware`. Decision 6 and the Consequences line say the same. `src/firmware/install.js` is unchanged and no refusal of the route was added: the ADR's new "Open question" section asks whether the route should refuse while local trust is off, and leaves it to whoever owns the install. Held by LD3 (the row still names the checkout, the container and the jobs); the words about the install are doc text, held by this review.
2. **The other loopback check.** Decision 5 has a paragraph, "Other checks of the peer's address", naming `isLoopbackRequest` in `src/api/trustedList/index.js`, its two routes, that it only refuses, and `sameHost`. Decision 3 now says the peer and the headers "decide nothing in the central check". LD2 holds the list of files under `src/` that read `remoteAddress`, `req.ip` or a forwarding header by name (`auth.js`, `install.js`, `trustedList/index.js`) and that the ADR names `isLoopbackRequest`.
3. **AC3 for signed-in requests.** LT4b: each loopback peer with no header and the owner's, an admin's or a stranger's session, on the five routes and the three quirk routes. For the setting unset and every value of LT4 each is local and stamped, and the customer check is never asked. With `off` each answers as the same session with `X-Forwarded-For` does, written out per caller and route (the stranger gets the quirk's 403 on its three routes). `CustomerManager` answers from memory, so nothing is made under `/var/lib`. B16 is killed by LT4b. B16b, the same mutation against the eight older suites only, still survives; those suites are unchanged.
4. **The start check and the callbacks.** LB2 pins the check whole (the five lines, `console.error`, `process.exit(1)`) right above `// Create Express app`, `const app = express()` and the port line, and that `accessProblems` is read nowhere else. LB4 pins each `listen` call and its callback whole, and that `bootLines()` is logged only there. C19, C20 and C21 are killed (LB4, LB2, LB4), and so are C17 and C18 (LB2). Story 71's done-when should still boot the server once with `TAPESTRY_LOCAL_TRUST=false`.
5. **LC1's names check.** It reads `docker-compose.dev.yml`, `docker-compose.override-example.yml`, `systemd/` and `deploy/` beside the files it read, and fails if any of them is missing. D05, D06, D11 and D12 are killed by LC1.
6. **AC7 and LX2.** AC7 now says the CLI signs in before its first call whenever it keeps no sign-in, so with the setting unset the request carries the sign-in's cookie and is still answered `local`. The test plan's LX2 row says what LX2 asserts and that it asserts nothing about the sign-in. Context 6 and the first count of "A sign-in wins on loopback" each have a note that points to the correction. LX2's comment in the suite says the same.
7. **Small things.**
   - LB1 refuses `true`. A41 is killed by LB1.
   - LH1 holds `Brain.Example.Test` and a host that is three spaces, each as given. A34 and A40 are killed by LH1.
   - LD2 finds a reader of the stamp whatever it names the request: `x.localTrusted` and `x?.localTrusted` not assigned, `x['localTrusted']`, and a destructuring. It checks its own search against four such lines and against the middleware's stamp and `invokeNormalizeHandler`'s object, which it leaves out. D10 (a new file reading `request.localTrusted`) is killed by LD2.
   - The dates were wrong: story 68 and all four commits are from 2026-12-09. The story, the ADR and the test plan now say 2026-12-09.
   - The two rows left the table headed "Set in `docker-compose.yml` under `environment`" for a section of their own, "Where the server listens and whom it trusts", after "Publish policy". It says no container sets either and neither belongs in `docker-compose.yml`. Story 68 adds its own section at the same place, so the merge of the two needs a hand merge there, as the ADR's Consequences says.

**Mutations run again (17):** B16, B17, C17, C18, C19, C20, C21, A34, A40, A41, D05, D06, D10, D11 and D12 killed; B16b and B17b survive, each run against the eight older suites only. B17 is the rejected option, a sign-in that wins on loopback; LT4b kills it beside LX2.

**Gates after the fixes:** `listen-host-and-local-trust` 23 passed, `local-trust-agent-through-cli` 4 passed. The 85 suites under `test/` that load `src/middleware/auth.js`, read `bin/control-panel.js` or name `localTrusted`, each run alone with neither setting in the environment: all exited 0. `node test/operations.test.js`, whole, once: 2060 passed, 0 failed, 20 skipped. `scripts/harness-lint.sh`: clean once the story is Done. `~/.tapestry` doesn't exist after any run, and the worktree was clean after each.
