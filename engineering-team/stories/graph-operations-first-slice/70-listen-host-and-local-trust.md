# Story 70: The server listens on the host its settings name, and local trust is a setting

**Status:** In progress
**Created:** 2026-12-09
**Type:** Feature

## Background

Every instance runs in its container. Where the server listens and whom it trusts are both written for that place, and neither has a setting (`docs/loom/` holds the breakdown this story is the second of three from; story 68 is the first and story 71 the third).

- **Every interface.** `bin/control-panel.js` calls `listen(port, callback)` with no host, for its HTTP server and for its HTTPS one, so the server answers on every address the machine has. In the container that is wanted: `docker-compose.yml` publishes 7778, and `docker/nginx.conf` proxies to `127.0.0.1:7778` from inside. On a laptop it puts a throwaway instance on the local network.
- **Loopback counts as local.** Step 2 of `authMiddleware` in `src/middleware/auth.js` passes any `/api/` request whose socket peer is `127.0.0.1`, `::1` or `::ffff:127.0.0.1` and that carries no `X-Forwarded-For` or `X-Real-IP`, and stamps it `req.localTrusted`, before any sign-in is read (ADR security-auth-exposure/0001, broadened to every `/api/` path by 0002). In the container nginx adds `X-Forwarded-For` to every request from outside, so only the container's own processes are local: the scheduled jobs, the firmware install's in-process calls, an operator's `docker exec … curl`.

From a checkout nothing sits in front of the server. Every call from the same machine is local:

- **A sign-in can't be tested.** The external CLI (`clients/cli`) signs in when an answer tells it to. A local caller is never told to, so `tapestry whoami` answers `local` for any key. A rehearsal on 2026-12-09 put a proxy in front that added the header, as `test/helpers/externalCliServer.js` does for every suite.
- **Any web page can call it.** `bin/control-panel.js` sets CORS with `origin: true` and `credentials: true`. A page from any site, open in the developer's browser, can send a request to `http://127.0.0.1:<port>/api/…`. The browser adds no forwarding header and the peer is loopback, so the request is local: it may write Cypher through `POST /api/neo4j/query`, run any operation, and publish as the assistant, and CORS lets the page read each answer. Listening on `127.0.0.1` does not stop it, since the browser is on that machine.

`req.localTrusted` is read in 39 places in 17 files after the middleware: `callerOf` in `src/operations/http.js`, which answers the role `local` for every operation, and in-handler checks of the form `isOwner(req) || req.localTrusted` across `src/api/normalize/`, `src/api/brain/`, `src/api/strfry/`, `src/api/concept/`, `src/api/assistant/`, `src/api/settings/`, `src/api/owner-scores/`, `src/api/tagging-edges/` and `src/api/neo4j/queryPost.js`. The ADR lists them and says what each does with the rule off.

## User-facing description

As a developer or an agent running a throwaway instance from a checkout, I want to name the address the server listens on and to turn off the trust it gives loopback, so that the instance answers on localhost only, no page in my browser can act as its owner, and the external CLI signs in to it as an admin with no proxy in front. As the owner of a brain in its container, I want none of that to change how my server listens or whom it trusts.

## Acceptance criteria

- [ ] **AC1: The listen host.** `CONTROL_PANEL_HOST`, read from the environment where `CONTROL_PANEL_PORT` is read, names the address both servers listen on: `listen(port, host, callback)`. Unset or empty, each calls `listen(port, callback)`, the call it makes today. The value is passed to node as given. With `CONTROL_PANEL_HOST=127.0.0.1` a server listening by those arguments is bound to `127.0.0.1` alone, and a connection to another of the machine's addresses on that port is refused.
- [ ] **AC2: The trust setting.** `TAPESTRY_LOCAL_TRUST`, read from the environment. The loopback rule is off when its value is exactly `off`, three lower-case characters. Unset, empty, `on` or any other value, the rule is as it is today. The middleware reads the value on each request, so a process that changes it between two requests gets the new answer on the second, with no reload of `auth.js`.
- [ ] **AC3: With both unset, every trust decision is today's.** For each loopback form (`127.0.0.1`, `::1`, `::ffff:127.0.0.1`) a request with no forwarding header passes and is stamped `req.localTrusted`; the same request with `X-Forwarded-For`, with `X-Real-IP`, or with both is judged by its sign-in and not stamped; `X-Forwarded-For: 127.0.0.1` earns nothing; a non-loopback peer with no header is judged by its sign-in. The same holds for `TAPESTRY_LOCAL_TRUST` set to the empty string, `on`, `OFF`, `Off`, `false`, `0`, `no` and `off` with a space before or after it. Paths outside `/api/` pass as before in every case.
- [ ] **AC4: With the rule off, no request is local.** With `TAPESTRY_LOCAL_TRUST=off`, a request from each loopback form with no forwarding header and no session is a visitor: it is not stamped, a route the table gives to the owner's side answers 401 `Sign in as the owner or an admin to do this.`, an owner-only route 401 `Sign in as the owner to do this.`, a signed-in route 401, and a public route passes. A signed-in admin from loopback is judged an admin: the owner's side's routes pass, an owner-only route answers 403, and `callerOf` answers `{ role: 'admin', pubkey }`. The owner is judged the owner, and a signed-in key that is neither answers 403. A request with a forwarding header and one from a non-loopback peer are judged as they are with the rule on.
- [ ] **AC5: A value the server doesn't know stops the start.** `bin/control-panel.js` checks `TAPESTRY_LOCAL_TRUST` before it listens. Unset, empty, `on` and `off` pass. Any other value prints one line that names the setting and the two values it takes, never the value given, and the process exits 1 with nothing listening. `CONTROL_PANEL_HOST` is not checked: an address the machine doesn't have fails in `listen`, as a taken port does today.
- [ ] **AC6: Both are logged at start.** Beside today's `running on HTTP port` line, which is unchanged, the server logs the address it listens on (`CONTROL_PANEL_HOST`'s value, or that it is unset and every interface is used) and whether local trust is on or off, each on one line. The lines hold nothing else from the environment or the conf.
- [ ] **AC7: An agent signs in with no proxy.** The external CLI (`clients/cli/bin/tapestry.js`), holding an admin's key, calls a server started with `TAPESTRY_LOCAL_TRUST=off` whose requests reach the central check exactly as the CLI sent them, with no `X-Forwarded-For` added by the helper or by anything else. `tapestry whoami` signs in and answers `admin` with the key's pubkey, and an operation open to admins then answers it on that sign-in. The same server with the setting unset answers `whoami` with `local`. The CLI signs in before its first call whenever it keeps no sign-in for the instance, so that request carries the sign-in's cookie and is still answered `local`; the rule answers `local` only for a request with no forwarding header, which shows that nothing added one.
- [ ] **AC8: What leaned on the rule is listed.** The ADR lists every reader of `req.localTrusted` and every caller that reaches the server over loopback, and says for each what happens with the rule off and whether a run from a checkout needs it. `lifecycle seed-firmware` and `lifecycle status` make no call to the server's own API, and their declarations open them to a signed-in admin, so both run with the rule off. `docs/CONFIGURATION.md` names both settings, their values, and that `TAPESTRY_LOCAL_TRUST=off` is for a run from a checkout and stops a container's own jobs.
- [ ] **AC9: The container is unchanged.** No file under `docker/` or `setup/` changes, nor `Dockerfile`, `docker-compose.yml` or `config/brainstorm.conf.template`. No container sets either setting, so each listens and trusts as it did. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or lifecycle's `_seed.js` changes. `trust proxy` stays off.

## Out of scope

- The CORS settings. `origin: true` with credentials stays, in the container and from a checkout. With the rule off a page in the browser is a visitor, and it holds no session of the CLI's.
- A check that the host is loopback, or a warning when the rule is on and the host is not.
- Making the container's jobs sign in, so that a container could run with the rule off.
- The command that starts an instance from a checkout and sets both settings, its example conf and its doc. That is story 71.
- The paths the server reads. That is story 68.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/70-listen-host-and-local-trust.test-plan.md`
