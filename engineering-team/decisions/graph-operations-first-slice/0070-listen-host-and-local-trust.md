# ADR 0070: The server listens on the host its settings name, and local trust is a setting

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/70-listen-host-and-local-trust.md`
**Amended by:** story `security-auth-exposure` #29 (2026-12-26). The rule is unchanged; where it is written changed. Decision 3's test of a direct-local caller is one function, `isDirectLocal(req)`, in `src/lib/instance-access.js`, and step 2 of `authMiddleware` asks it (Context 4, Decision 3). That module now answers three things, and it exports that function beside those in Decision 1's table. The app is built in `src/app.js`, so `bin/control-panel.js` can be loaded without starting the server (Decision 1), and the CORS answer of Context 5 is given in `src/app.js`.
**Amended by:** ADR security-auth-exposure/0014 (2026-12-27, proposed). In Decision 1's table, `problems()` also checks `TAPESTRY_SECURE_COOKIE`, and `bootLines()` gives a third line, which says whether that setting is on.
**Builds on:** ADR security-auth-exposure/0001 (the loopback rule: a loopback peer with no forwarding header is trusted, and `trust proxy` stays off), ADR security-auth-exposure/0002 (the rule broadened to every `/api/` path, for the scheduled jobs and the install's bridge), ADR security-auth-exposure/0005 (Decision 2: the central check's order, with the rule as its step 2), ADR security-auth-exposure/0006 (a bad value is refused by naming the setting, never the value), ADR graph-operations-foundation/0006 (the external CLI and its sign-in)

Nothing in those four security decisions is superseded. With neither setting given, the rule they describe runs as they describe it.

## Context

1. **What the run needs.** Story 71 starts an instance from a checkout. Its instance must listen on localhost only, and the external CLI must sign in to it as an admin with no proxy in front. This story gives the server the two settings that make that possible. It starts nothing.
2. **The container must not move.** Every brain runs in its container. With neither setting given, the server must make the same `listen` call and trust the same callers as today.
3. **How the server listens.** `bin/control-panel.js` reads `process.env.CONTROL_PANEL_PORT || 7778` and calls `httpServer.listen(port, callback)`, or `httpsServer.listen(port, callback)` under `USE_HTTPS=true`. With no host node binds every interface. `docker-compose.yml` publishes `7778:7778`, and every `proxy_pass` to the app in `docker/nginx.conf` goes to `127.0.0.1:7778`, each with `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`. The HTTP server has no `error` handler, so a failed `listen` ends the process; the HTTPS server's handler logs the error.
4. **The rule.** Step 2 of `authMiddleware`: `isLoopbackPeer` (the peer is `127.0.0.1`, `::1` or `::ffff:127.0.0.1`) and not `viaProxy` (no `X-Forwarded-For`, no `X-Real-IP`) sets `req.localTrusted = true` and calls `next()`, for every path under `/api/`, before the session is read. ADR 0001 chose it because the signal can't be forged from outside a container: a request from outside has a forwarding header or a non-loopback peer. ADR 0002 lists who it is for: the in-process firmware bridge, the loopback jobs, and an operator inside the container.
5. **What ADR 0001's argument rests on.** Only the container's own processes can reach its loopback. From a checkout that fails twice. Every process of every user on the machine reaches `127.0.0.1`. And the developer's browser is one of those processes: `bin/control-panel.js` answers CORS with `origin: true`, `credentials: true` and the `Content-Type` header allowed, so a page from any origin can send a JSON `POST` to `http://127.0.0.1:<port>/api/…` and read the answer. The browser adds no forwarding header. The request is local, with the powers the rule gives: write Cypher, every operation, publishing as the assistant, the owner-only settings. One reader already guards against this for itself: the tagging-edges pass refuses a local caller whose `Origin` is another host (`sameHost` in `src/api/tagging-edges/pass.js`). No other does.
6. **The CLI signs in when told to.** The external CLI calls `GET /api/tapestry/operations` and signs in when the answer is a sign-in refusal. A local caller gets 200 with `caller.role` `local`, so the CLI never signs in and `whoami` prints `local`, whatever key it holds. `test/helpers/externalCliServer.js` adds `X-Forwarded-For` to every request so that its suites see a sign-in. (Corrected below, under "Where the code and the design may differ": the CLI also signs in before its first call when it keeps no sign-in, so it does sign in to a local server, and is still answered `local`.)
7. **Who reads the rule's answer.** 39 reads of `req.localTrusted` in 17 files, listed under Decision 5 with the callers that reach the server over loopback.
8. **When settings are read.** `auth.js` is loaded once per process. `test/helpers/accessHarness.js`, `operationsHarness.js` and the suites that call `authMiddleware` directly load it once and run many cases. Story 68's path helper reads the environment on each call and counts an empty value as unset; its branch is not merged, and this story depends on none of its files.

## Options considered

### For the loopback rule from a checkout

- **Leave the rule and require a proxy.** What the rehearsal did. The run needs one more process, and the app's own port still answers on loopback beside the proxy's, so a page that calls the app's port directly is local. It tests the sign-in and closes nothing.
- **A sign-in wins on loopback.** A loopback request with a signed-in session is judged by the session, and one with no session is still local. It needs no setting. It fails on three counts. (The first count is wrong, for the reason Context 6's note gives; see "Where the code and the design may differ".) The CLI's first call carries no session, is answered as `local`, and never leads to a sign-in (Context 6), so the admin sign-in still can't be tested without changing the CLI. A page in the browser sends no session and stays local, so Context 5 stands. And it changes the rule in every container with no way to leave it as it is: a loopback caller that carries a cookie would lose the owner-only routes an admin can't call.
- **Narrow CORS.** It changes every container's answer to browsers, which the epic rules out. CORS also decides only whether a page may read an answer and send a request that needs a preflight; a request with no preflight is still sent and still local, and other processes on the machine are not browsers.
- **A secret that local callers present.** The jobs, the bridge and the operator would each carry it. That is a new credential in the container for a problem the container doesn't have.
- **A setting that turns the rule off.** With it off the middleware skips step 2: no request is stamped, and each is judged by steps 3 and 4, the session and the route table. The CLI's first call is refused 401 and it signs in. A page's request is a visitor's. Unset, the rule runs as it does. Chosen.

### For the setting's values

- **A boolean read loosely** (`false`, `0`, `no`, `off`, any case). More spellings turn the rule off, and each is one more way for a container's conf to do it by accident.
- **One value turns it off, and every other value leaves it on, silently.** No typo can take the rule from a container. A developer who writes `false` believes the rule is off while every page in the browser is still local.
- **One value turns it off, `on` says the default aloud, and any other value stops the start.** The middleware's own reading stays the narrow one: off for `off` alone. The entrypoint refuses a value it doesn't know before it listens. Chosen. A person who set the variable wanted something, and a server that doesn't start trusts no one. A warning would be one line of the boot log, and a person who believes the rule is off has no reason to read it. No container sets the variable, so none can fail on it.

### For when the middleware reads it

- **When `auth.js` loads.** One read. The harnesses load `auth.js` once and would hold the first value for every case, and the two halves of AC3 and AC4 would each need a process of their own.
- **On each request.** A string comparison per request. Tests set and unset it between cases in one process. Chosen. Nothing in the server writes to the environment after start: `bin/control-panel.js` loads `secure-storage.env` and `lib/config.js` loads `.env` while the entrypoint is still loading, before the check of Decision 4 and before `listen`.

### For the listen host

- **Default to `127.0.0.1` outside a container.** The server can't tell where it runs, and a guess that is wrong in a container cuts the published port off.
- **Read the host from the conf through `getConfigFromFile`.** The port is read from the environment, and the container's start script sources the conf into the environment first. Two sources for one pair of values.
- **`CONTROL_PANEL_HOST` from the environment, beside the port; unset, the call made today.** Chosen.

## Decision

### Decision 1. `src/lib/instance-access.js`

One module answers both settings, so that tests can ask it without loading `bin/control-panel.js`, which can't be loaded without starting the server. It requires nothing and reads `process.env` on each call.

| Function | Answers |
|---|---|
| `listenHost()` | `CONTROL_PANEL_HOST`, or `null` when it is unset or empty |
| `listenArgs(port)` | `[port]` when `listenHost()` is null, else `[port, host]` |
| `localTrustOn()` | `false` when `TAPESTRY_LOCAL_TRUST` is exactly `off`; `true` for anything else |
| `problems()` | `[]` when `TAPESTRY_LOCAL_TRUST` is unset, empty, `on` or `off`; else one line |
| `bootLines()` | the two lines of Decision 4 |

The file sits beside story 68's `src/lib/instance-paths.js` and shares no code with it.

### Decision 2. The listen call

`bin/control-panel.js` calls `httpsServer.listen(...listenArgs(port), callback)` and `httpServer.listen(...listenArgs(port), callback)`. With the setting unset that is `listen(port, callback)`, argument for argument. The value is passed to node as given: an IPv4 or IPv6 address, or a name node resolves. The doc and story 71 use `127.0.0.1`; `localhost` may resolve to `::1` alone, where a client calling `127.0.0.1` finds nothing.

`CONTROL_PANEL_HOST` is not validated. A value the machine can't bind fails in `listen` as a taken port does (Context 3), and the handlers for that are left as they are.

### Decision 3. The rule is skipped when the setting is `off`

In step 2 of `authMiddleware`, `isDirectLocal` becomes `isLoopbackPeer && !viaProxy && localTrustOn()`. Nothing else in the middleware changes. With the rule off:

- `req.localTrusted` is never set by the middleware, so every reader of it sees a caller with no local standing.
- A request with no session is a visitor: public routes pass, signed-in routes answer 401, the owner's side's routes answer 401 `Sign in as the owner or an admin to do this.`, owner-only routes 401 `Sign in as the owner to do this.`
- A signed-in request is judged by its key, as a request through nginx is today.
- The peer's address and the forwarding headers decide nothing in the central check. Two routes read them again after it, and each can only refuse (`isLoopbackRequest`, under Decision 5).

`TAPESTRY_LOCAL_TRUST` is named for what it governs and carries the `TAPESTRY_` prefix the newer settings use (`TAPESTRY_SETTINGS_PATH`, `TAPESTRY_FIRMWARE_ON_BOOT`). Its values:

| Value | The rule | At start |
|---|---|---|
| unset, or empty | on, as today | starts |
| `on` | on, as today | starts |
| `off` | off | starts |
| anything else (`OFF`, `false`, `0`, `off ` with a space) | on, if a process got this far | the entrypoint exits 1 before it listens |

The change is off by default in this sense: it does nothing until someone sets `TAPESTRY_LOCAL_TRUST=off`. No container sets it, `config/brainstorm.conf.template` is not changed, and so every container's rule is on.

`trust proxy` stays off. `req.ip` is still the socket peer.

### Decision 4. Checked and logged at start

Where `bin/control-panel.js` reads the port, after its configuration is loaded, it asks `problems()`. For a value it doesn't know it prints the line and exits 1:

`TAPESTRY_LOCAL_TRUST must be "on" or "off" (unset means on). The server did not start.`

The line names the setting and never the value, as ADR security-auth-exposure/0006 does for a bad conf value: whatever was pasted there stays out of the log.

In the `listen` callback, after today's `running on HTTP port` or `running on HTTPS port` line, it logs `bootLines()`:

- `Listening on 127.0.0.1 (CONTROL_PANEL_HOST).` or `Listening on every interface (CONTROL_PANEL_HOST is not set).`
- `Local trust is on: a loopback request with no X-Forwarded-For or X-Real-IP is a local caller.` or `Local trust is off (TAPESTRY_LOCAL_TRUST=off): every request is judged by its sign-in.`

The host is printed as given. It is an address, and the line is of no use without it. Nothing else from the environment or the conf is printed.

### Decision 5. What leaned on the rule

With the rule off, each of these behaves as it does today for a request that came through nginx. "From a checkout" says whether a run from a checkout needs it.

**Readers of `req.localTrusted`.**

| Reader | With the rule on, a local caller | With the rule off | From a checkout |
|---|---|---|---|
| `callerOf` in `src/operations/http.js` | is the role `local`: every operation, owner-only ones too, and its change entries name no key | the caller is the owner, an admin, signed-in or a visitor; a change entry names the key that wrote it | Wanted. The CLI's admin calls every operation open to admins. Owner-only operations need the owner's key |
| `src/api/neo4j/queryPost.js` | may write Cypher, and reads with no public limits | a write needs the owner or an admin signed in; a read with no session is a public read | Not needed |
| `src/api/neo4j/wipe.js` | may wipe the Neo4j graph while firmware safety is off | only the owner signed in (never an admin) | Not needed |
| `src/api/normalize/index.js` (16 checks), `nodes.js`, `relationships.js` | may call the normalize writes | owner or admin signed in | Not needed; `lifecycle seed-firmware` and the graph operations write through the operations' own path |
| `src/api/brain/index.js` (8 checks) | may call the brain routes | owner or admin signed in | Not needed |
| `src/api/strfry/wipe.js`, `routerConfig.js`, `negentropyAccess.js`, `commands/publishEvent.js` | may wipe, save the router's config, run syncs, publish as the assistant | owner or admin signed in | Not needed; a run from a checkout has no strfry |
| `src/api/concept/bDisposition.js`, `selfDeclare.js` | may append, defer and self-declare | owner or admin signed in | Not needed |
| `src/api/owner-scores/index.js` | may run the scores hand-over | owner or admin signed in | Not needed |
| `src/api/settings/settingsApi.js` | may change an owner-only setting | the owner signed in | Not needed |
| `src/api/assistant/avatar.js`, `src/api/assistant/index.js` | acts as the owner for the assistant's own routes, and may fall back to a relay | the signed-in person, by their key | Not needed |
| `src/api/tagging-edges/pass.js` | runs the pass as `local`, if its `Origin` is this host | owner or admin signed in, with the same cross-site check | Not needed |

Every one has a signed-in path. None is reachable only by a local caller.

**Callers that reach the server over loopback with no session.**

| Caller | Calls | With the rule off | From a checkout |
|---|---|---|---|
| The firmware install's bridge (`createInternalBridge` in `src/firmware/install.js`, used by `POST /api/firmware/install`): `app.handle` with a request whose `ip` is `127.0.0.1` and whose session is empty | `/api/normalize/*`, `/api/tapestry-key/*`, `/api/neo4j/query` writes, `/api/strfry/publish`, `/api/relay/external` | Every write the bridge makes is refused 401 or 403, and nothing is installed. The route still answers 200 `{ success: true, … }`: `install.js` records a refused concept as one that exists and goes on, and the handler answers success unless something throws. So an owner or admin who calls it is told it worked. The file is not changed, by this story or to work around it; whether the route should refuse while local trust is off is an open question below | Not needed. The signing install publishes to strfry, which a run from a checkout doesn't start. Firmware goes in by `lifecycle seed-firmware` |
| `install.js` run as a script, over `TAPESTRY_API_BASE` | the same routes over HTTP | Its default base is `http://localhost:80`, nginx, which adds the header: it is not local today. Pointed at the app's port it is local today and a visitor with the rule off | Not needed |
| `tools/firmware-on-boot.sh` | `POST /api/firmware/install` | 401 | Not run; the entrypoint starts it |
| `src/api/concept/pullClassThread.js` | `GET /api/relay/external` and `POST /api/strfry/publish` of a signed event, over `TAPESTRY_API_BASE` | Unchanged. Both routes are public, and its default base is nginx. It never leaned on the rule | Not usable for another reason: it needs strfry |
| `src/api/customer-schedule/index.js` | `POST /api/run-task` | 401 | Not run; it needs the task queue's jobs |
| `src/algos/nip85/ownerScoreSigners.js`, `loadScoresIntoMeilisearch.js` (and the customers' copy) | the hand-over, `meili/load-scores` | 401 | Not run; started by the container's algorithms |
| `src/manage/negentropySync/syncPresets.sh`, `src/algos/refreshSearchIndex.sh`, `refreshPinnedTagTLs.sh`, `refreshApplicabilityLists.sh` | the presets run, the search resync, the two list refreshes | 401; `refreshSearchIndex.sh`'s read of the preferences is public and still answers | Not run; they need strfry, Meilisearch or the scheduler |
| An operator's `docker exec … curl http://127.0.0.1:7778/…`, as the comments in `nodes.js` and `relationships.js` show | any route | Needs a sign-in | The external CLI, signed in, is that operator |

**Other checks of the peer's address.** `isLoopbackRequest` in `src/api/trustedList/index.js` reads `req.socket.remoteAddress`, `X-Forwarded-For` and `X-Real-IP` itself, for `POST /api/trusted-list/refresh-all-pinned-tags` and `POST /api/trusted-list/refresh-applicability-lists`, and answers 403 to a caller that isn't on loopback. It lets no one past the central check. Both routes are the owner's side's in the route table, so with the rule off a loopback caller with no session gets 401 from the central check, and a signed-in owner or admin on loopback passes both checks. Behind nginx no one reaches them, as today. `sameHost` in `src/api/tagging-edges/index.js`, which the tagging-edges pass calls, compares the `Origin` header with `Host` and also only refuses. Neither file is changed.

**What doesn't go through the middleware and is untouched.** The internal command (`src/operations/cli.js`) calls each operation in its own process as `{ role: 'local' }`. `invokeNormalizeHandler` in `src/api/normalize/index.js` stamps the request it builds itself. `lifecycle seed-firmware` and `lifecycle status` read and write through the operations' own path and call no route of the server; their declarations give them to the owner and admins, so a signed-in admin runs both with the rule off.

So a run from a checkout loses nothing it uses. A container with the rule off would lose its scheduled jobs, the signing install and firmware on boot, which is why no container sets it and the doc says not to.

### Decision 6. The docs

`docs/CONFIGURATION.md` gains both settings, in a section of their own apart from the variables `docker-compose.yml` sets: `CONTROL_PANEL_HOST` (unset: every interface, which the container needs) and `TAPESTRY_LOCAL_TRUST` (`on` or `off`; unset means on; `off` is for a run from a checkout; in a container it stops the scheduled jobs and firmware on boot, and the signing install answers success with nothing installed). Story 71's section in `docs/DEVELOPMENT.md` says why its command sets both.

### Where the code and the design may differ

The developer records here any site this ADR names that turned out to need another shape, with why.

- **The CLI signs in before its first call (Context 6, AC7).** `authed` in `clients/cli/src/signin.js` signs in whenever it keeps no sign-in for the instance, before it sends the request, and signs in again when an answer is a sign-in refusal. So the CLI's first call already carries a session, and a server with the rule on is asked a sign-in too. AC7's "receives no sign-in request" doesn't hold, and Context 6 is wrong in the same way. The `local` answer is still the check that nothing added the header: the rule stamps a request that carries a session as local only when it has no forwarding header. The suite's LX2 asserts `local`, and that the list was asked with the sign-in's cookie; it asserts nothing about the sign-in. The CLI is not changed.
- **"A sign-in wins on loopback" loses one of its three counts.** Since the CLI signs in first, that option would let the CLI's admin sign in with no change to the CLI. It still fails on the other two: a page in the browser sends no session and stays local (Context 5), and every container's rule changes with no way to keep it. The choice of the setting stands.

### Open question

- **Whether `POST /api/firmware/install` should refuse while local trust is off.** With the rule off the route answers success and installs nothing (Decision 5). A refusal of that one route while the rule is off, made where the route is registered, would stop it saying so. That is a decision for whoever owns the firmware install, and this story doesn't make it. Until it is made, `docs/CONFIGURATION.md` says what the route does, and firmware goes in from a checkout by `lifecycle seed-firmware`. Story 71's doc should say the same.

  **Answered 2026-12-10.** The repository's owner decided that the route refuses while local trust is off. Story 73 (`engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.md`) makes the refusal where the route is registered, in both registrations, after the central check: the owner or an admin is answered 409 with a message that names `TAPESTRY_LOCAL_TRUST` and points to `lifecycle seed-firmware`, and `src/firmware/install.js` is not changed. With the setting unset or `on` the route is as it was. Once story 73 ships, three lines above describe what the route did before it and are kept as written: the bridge's row of Decision 5 ("The route still answers 200"), Decision 6 ("the signing install answers success with nothing installed") and the fourth consequence ("The signing install answers success and installs nothing"). The docs describe the new behaviour. No new ADR records this: the choice was the one this question set out, and the story holds its details.

## Consequences

- A server started with `CONTROL_PANEL_HOST=127.0.0.1` and `TAPESTRY_LOCAL_TRUST=off` answers on localhost only, and every caller there is judged by its sign-in: the CLI signs in as the admin it is, and a page in the browser is a visitor.
- No container sets either setting, so each calls `listen(port, callback)` and trusts loopback as before. The middleware does one more string comparison per `/api/` request.
- With the rule off, every change entry written over HTTP names the key that wrote it. The role `local` then appears only for the internal command.
- A container whose operator sets `TAPESTRY_LOCAL_TRUST=off` starts, logs that the rule is off, and its jobs answer 401. The signing install answers success and installs nothing. Nothing stops this but the doc and the boot line. Making those callers sign in is a separate piece of work.
- A value such as `TAPESTRY_LOCAL_TRUST=false` stops the server at start where today the variable is ignored. No deployment made from this repo sets the variable.
- `CONTROL_PANEL_HOST=127.0.0.1` with the rule left on is allowed, and is as open to the browser as today's run from a checkout. The boot lines show the pair. A warning for it is out of scope.
- CORS is unchanged. A browser session with the instance's UI is open to other origins exactly as it is in a container today; the rule being off neither adds to that nor takes from it.
- `test/helpers/externalCliServer.js` keeps adding `X-Forwarded-For` for the suites that have it today. The test plan says how one suite runs without it.
- Story 68 changes `auth.js` only at its `nostr-tools` load and `bin/control-panel.js` only at its `secure-storage.env` list and its `/generated` mount. This story changes `auth.js` at step 2 of `authMiddleware` and `bin/control-panel.js` beside the port and at the two `listen` calls. The two merge in either order with no line in common. Both add rows to `docs/CONFIGURATION.md`, which may need a hand merge.
