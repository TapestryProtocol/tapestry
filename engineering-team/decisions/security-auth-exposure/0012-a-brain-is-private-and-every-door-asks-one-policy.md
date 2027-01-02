# ADR 0012: A brain is private unless its owner opens it, and every door asks one policy

**Status:** Proposed
**Date:** 2026-12-26
**Story:** `engineering-team/stories/security-auth-exposure/31-a-brain-is-private-by-default.md`
**Amends:** ADR 0005, item 5 of its owner's decisions ("Every other read keeps the access it has today"). On a private
brain a read is closed to everyone outside the owner's side, except the list in Decision 5. ADR 0005's table and its
order of checks stand, and the gate below runs before them.
**Builds on:** ADRs 0001 and 0002 (the direct-local caller), 0003 (signed sign-in), 0008 (fixed failure answers) and 0011
(which requests have a session). ADR `publish-switch/0001` gives the setting its shape.

## Context

A brain is one hosted Tapestry instance, owned by one nostr key. `deploy/RUNBOOK.md` tells its readers that what is in a
brain can be read by anyone with its URL, and to put nothing private in one yet. ADR `brains-launcher/0001` left making a
brain private as separate work. This record is that work.

What the runbook says that shapes it:

- A brain has more doors than its pages and its API: a relay at `/relay`, and a database page at `/browser/` that connects
  at the root of the brain's name.
- The launcher waits for `GET /api/ready` before it calls a brain ready.
- A request counts as local only when its peer is loopback and it has no forwarding header.

No concepts, event kinds or firmware are touched.

## Options considered

### Option A: A gate in the app alone

One middleware in front of the pages, the static files and the API.

- For: one place, and nothing changes outside the app.
- Against: the relay and the database have doors of their own. A setting called private that governed only some of the
  doors would mislead the owner.

### Option B: A rule in each proxy's own configuration

nginx and the edge each get a private form of their configuration, written when the brain is made.

- For: no request to the app for each connection.
- Against: three programs would each hold a copy of the rule, and the copies can drift. A proxy can't tell an owner's
  session from any other. The edge serves every brain from one file that never changes per brain, and this would end that.

### Option C: One policy in the app, asked from every door *(chosen)*

A module in the app decides. The app's gate asks it in process. nginx and the edge ask it over HTTP for the doors that are
theirs.

- For: one rule and one place to change it. The proxies' files stay the same for every brain and in both modes.
- Against: those doors now need the app to be up, and opening a connection costs one small request more.

### Sub-decision: private unless set *(chosen)* or public unless set

With "public unless set", the launcher would write `private` for each new brain and every other install would stay as it
is. It needs no step at upgrade. It was rejected because every way of losing the setting would open the brain: a line
dropped from a file, a settings file that can't be read, a brain made by hand from the template. With "private unless
set", losing the setting closes the brain, which its owner notices and can put right. The cost is the upgrade step in
Decision 7.

## Decision

**Option C, private unless set.**

1. **The setting.** A brain's read access is `private` or `public`. `private` is the default. The module,
   `src/lib/readAccess.js`, answers two questions: `getReadAccess()` gives the mode and where it came from, and
   `mayRead(req)` says whether this caller passes. A door only ever asks the second. A later mode with a list of invited
   readers would change `mayRead` and leave every door as it is.

2. **Where the setting is read**, on every call, first match wins:

   | | Source | Answer |
   |---|---|---|
   | 1 | `settings.json` exists and can't be read or parsed, or isn't an object | `private` |
   | 2 | the owner closed this brain, as the first-start record keeps it; else the owner's saved choice, `readAccess.mode` in `settings.json` | `private`; else that value |
   | 3 | the first-start record is there and can't be read, or names no mode | `private` |
   | 4 | `BRAINSTORM_READ_ACCESS` in the environment | that value |
   | 5 | `BRAINSTORM_READ_ACCESS` in `brainstorm.conf` | that value |
   | 6 | the first-start record on the data volume (Decision 7) | that value |
   | 7 | nothing set | `private` |

   Rows 1, 2, 4 and 5 follow the publish switch, and the file is read with the same strict reader,
   `getOverridesStrict`. Three things differ. The default is the closed value. In any row only the exact string `public` opens the brain, so a
   misspelled value is `private`. An empty string counts as not set, because compose passes an empty string for a line
   the `.env` lacks. The saved choice is written by one route, `PUT /api/read-access`, which answers the owner and the
   direct-local caller. The general settings routes refuse the key for everyone, as they do for `publishPolicy`.

   Row 3 keeps a damaged record from opening a brain. A file that is there and can't be read closes the brain in rows 1
   and 3 alike. The owner's saved `public` stands above row 3, so the owner can open the brain again by saving it.

   **A choice of `private` is kept in two files.** The route writes it to the first-start record before it saves it in
   `settings.json`, and row 2 reads the record first. Either file keeps the brain closed. So a settings file that is
   lost or replaced doesn't open a brain its owner closed, and neither does a value in the environment. Only a save of
   `public` through that route ends it: the save first takes the owner's `private` out of the record, then writes the
   settings file. A save that fails changes nothing: when the record can't be changed nothing is saved, and when the
   settings file can't be written after the record was opened, the record is closed again. If that can't be done
   either, the answer is still the failure, and its `mode` says what is in force. A save of `private` is saved
   once the record holds it, also while the settings file can't be read. A save of `public` is refused while the
   settings file can't be read. The save's status says whether the choice was saved, and `mode` in its answer says
   what is in force.

   In the conf file a plain `NAME=value` line counts, with `export` before it or not. When the name stands on several
   such lines the last one counts, as it would for the shell that reads the file. A value that isn't one plain word
   opens nothing. Nothing else a shell can do in that file is followed.

3. **Who passes on a private brain:** the owner, an admin, and the direct-local caller. A session that belongs to neither
   the owner nor an admin is a stranger's. The gate and the central check ask the same function who is direct-local, so
   the two can't disagree. *Amendment 1 adds the reader, for a few paths.*

4. **One policy, asked from every door.**
   - **The app's gate** asks in process. Nothing that can answer a request stands before it. It comes before any request
     body is read, before every static mount and page, and before the route table. On a request it lets through, the
     route table and the route guards still decide what the caller may do.
   - **The check route, `GET /api/read-access/check`,** is the same policy over HTTP. It answers `204` to a caller who
     passes and `401` to one who doesn't, and says nothing about why.
   - **nginx** asks the check route before the relay path, over WebSocket and plain HTTP alike, and before the database's
     pages and its wire protocol at its own path.
   - **The edge** asks it before the database's wire protocol at the root address.
   - If the check route can't be reached, the door stays shut.
   - A brain publishes no port but its web server's. The edge reaches it on a private network.
   - **The words come last.** `deploy/RUNBOOK.md` and the launcher's page keep their warning until every door asks.
   - **The parts land apart.** Story 31 builds the app's part: the module, the gate and the check route. The web
     server's part and the edge's part come with the stories of the `brains-launcher` epic. Until they have landed,
     those doors don't ask, and the setting governs the app's pages, files and API alone.

5. **What a stranger may reach on a private brain.** This list and nothing else:

   | Open | Why |
   |---|---|
   | The sign-in page and the files it loads | The owner has to be able to sign in. The files are built into the image and hold nothing from the brain. |
   | The sign-in routes: `GET /api/auth/status`; `POST /api/auth/verify`, `verify-user`, `login`, `login-user`, `logout` | Signing in happens before there is a session. |
   | `GET /api/ready` | The launcher and other health checks ask it from outside. It says ready or not, and which part isn't. |
   | `GET /robots.txt` | On a private brain it tells crawlers to stay away from everything. |

   The list lives in `src/lib/readAccess.js`, each entry with its reason, and a test holds it frozen. A new entry, or one
   without a reason, fails the build. A route, page or static folder added later is closed with nobody having to
   remember it.

   The Assistant's avatar under `/generated` and the names in `/.well-known/nostr.json` are closed on a private brain too.
   The setting's documentation says so.

6. **What a closed door answers.**
   - An API path answers `401` with `{ success: false, code: "sign-in-required", error }` and never a redirect, so that
     the command-line client can sign in again on that code. A signed-in stranger gets the same answer. The route table's
     `403` is unchanged for a caller the gate has let through.
   - A browser asking for a page (a `GET` that accepts HTML, outside the API) is sent to the sign-in page, and after
     signing in returns to the page it asked for. The return address is a path on the same brain, never another site.
   - Any other request answers `401`.
   - A path that doesn't exist answers exactly as a closed one does.

7. **On its own, an upgrade closes no install that already holds data.** At its first start on a
   version with this setting, every instance writes the record of row 6, once:
   - an install that already holds data, with nothing in rows 2, 4 and 5, records `public`, with the date and a mark that the
     upgrade left it public;
   - an install with no data records `private`;
   - an install with a value in rows 2, 4 or 5 records `private`, so losing that value later closes the brain;
   - an install that can't tell whether it holds data writes nothing. It logs one line, and the next start decides. It
     can't tell when looking at any path on the list of data files fails with an error other than "absent". Until a
     record is written, the brain is private unless rows 2, 4 or 5 say otherwise.

   Once the record is there the question is never asked again, so a new brain isn't taken for an old one at its second
   start. After that the record changes in one direction only, from `public` to `private`: when the owner saves
   `private`, and at a start where the environment or the conf file says `private`. So an install that was closed either
   way stays closed when that choice or that value is lost later. A settings file that can't be read closes the brain
   while it can't be read, and changes no record.

   A decision that was made and couldn't be written isn't lost. The process holds it and uses it as the record, logs one
   line, and writes it as soon as the folder allows. An install that already holds data therefore stays open through
   such a start. If the process ends before the write succeeds, the next start decides again. The record is a file of its own beside `settings.json`, so losing the settings file doesn't ask it again
   either. While the mark stands, the mode in force is `public` and the owner hasn't chosen, the owner sees a notice on
   every page that anyone with the address can read this brain, with one action that closes it. Saving either value ends
   the notice. The app can't tell a hosted brain from any other server, so this rule is for every install. On a hosted
   brain the launcher's value comes before the first-start rule, so the launcher's marking decides.

8. **On a public brain** the gate and the check route let everyone through, and the route table decides. What the relay
   accepts and answers there is outside this record. `deploy/RUNBOOK.md` describes it, and changing it needs a record of
   its own.

9. **The tests that hold it.**
   - **The sweep, in the normal gate** (`test/read-access-sweep.test.js`). It builds the real app with an in-memory
     session store and no services, and sends real requests to every registered route, every static mount, and one
     made-up route added for the test. The routes and mounts are read from the app itself, never from a list kept by
     hand. Five callers make each request: a stranger, a signed-in stranger, an admin, the owner, and the direct-local
     caller. Each outside caller has a forwarding header, as one that came through nginx has. The sweep fails, naming the
     path, when a stranger of either kind gets anything but Decision 6's answer from a path that isn't on the list, and
     when the list differs from its frozen copy.
   - **The policy** (`test/read-access-policy.test.js`): every row of Decision 2, a broken settings file, an empty and a
     misspelled value, each case of Decision 7 at a first and a second start, and a setting lost after the first start.
   - **The proxies' files** (`test/read-access-doors.test.js`): every nginx location that proxies to anything but the app
     asks the check route, and so does the edge's rule for the root address.
   - **The outside check on a running brain** (`deploy/launcher/test/read-access.js`), for the doors the app can't see:
     the relay path (read, write, search, plain HTTP), each database path, and the wire protocol at the root address. It
     runs as a stranger and as the owner, and in both modes.

## Consequences

- An owner can put private things in a new brain once every door asks. `deploy/RUNBOOK.md` and the launcher's page then
  stop telling people not to.
- **On a private brain, a client that can't send the owner's or an admin's session is refused.** That covers:
  - a nostr app pointed at the brain's relay, for reading and for writing;
  - another Tapestry instance, or any relay, that syncs from the brain's relay;
  - a database tool outside the browser page the brain itself serves.
- The web app, the command-line client and the MCP server keep working. They use the API with a session, and none of them
  needs the relay path. The MCP server sends that session on its read of the deploy-safety status too.
- Pulling a class thread uses the app's own port. The optional search service needs a way in of its own before it can
  index a private brain. It is off unless an owner turns it on.
- In both modes, the relay and the database pages need the app to be up. While the app restarts, new connections to them
  fail.
- A connection is checked when it opens. Closing a brain, or signing out, doesn't end a relay or database connection that
  is already open.
- Outside links to a private brain's Assistant avatar don't load, and names at its address don't resolve.
- A script that reads a private brain's public status routes, such as `scripts/check-safe-to-merge.sh`, needs a session.
- Every new route is closed on a private brain until someone writes a reason. That is one more thing to know when adding a
  route meant for strangers, and the failing test says it.
- **Open:** a screen for opening a private brain (the route exists), a list of invited readers, the relay on a public
  brain, and the search service on a private one.
- **Firmware reinstall required?** No.

## Implementation notes

- **New `src/lib/readAccess.js`:** `getReadAccess()`, `mayRead(req)` and `ALWAYS_OPEN` (method, path, reason). `mayRead`
  asks `isDirectLocal` (`src/lib/instance-access.js`) before it touches the session or the response, so the firmware
  install's in-process calls need neither.
- **New `src/middleware/readAccessGate.js`:** the gate, mounted in `src/app.js` before the body parsers and the first
  static mount.
- **New `src/api/read-access/index.js`:** `GET /api/read-access/check`; `GET /api/read-access` (mode, source and mark, for
  the owner and the direct-local caller); and `PUT /api/read-access` (`owner-only`, body exactly
  `{ "mode": "private" | "public" }`; a save of `public` is refused while the settings file can't be read, as the publish
  switch does). All three
  get route-table entries and entries in `src/api/openapi.yaml`.
- **The check route needs no place on the always-open list.** The gate gives a stranger its 401, and the handler answers
  204 to everyone who gets past the gate.
- **`src/api/settings/settingsApi.js`:** `readAccess` joins `OWN_ROUTE_REFUSALS`, beside `publishPolicy`. The general
  settings routes then refuse it for everyone, the owner included.
- **`docker/nginx.conf`:** one `internal` location proxies to the check route, and each door names it with `auth_request`.
  That location sets `X-Forwarded-For` as every other one does (the deploy requirement of ADR 0001), passes no body, and
  leaves the caller's other headers as they came.
- **`deploy/edge/Caddyfile`:** `forward_auth` on the root address's WebSocket matcher, asked of the brain's web server.
  The file stays the same for every brain. `deploy/host/roll-brains.sh` validates it before an update changes anything
  and reloads Caddy with it after the roll (`deploy/RUNBOOK.md`, "Change the Caddyfile").
- **First start:** `bin/control-panel.js` decides whether the install already holds data, before it builds the app, and
  writes the record. It goes by a named list of files that only use creates, since the container's own start-up writes to
  the data folder and Neo4j may not answer yet. Each path is looked at in a way that tells "absent" from every other
  error. The launcher's mark arrives as `BRAINSTORM_READ_ACCESS_LEFT_PUBLIC`, which only the notice reads.
- **`clients/mcp/src/client.js`:** the deploy-safety status read sends the session.
- **`src/api/concept/pullClassThread.js`:** the default base is the app's own port, and `TAPESTRY_API_BASE` still wins.
- **`ui/`:** the owner's notice, and the sign-in page's return address.
- **`docs/CONFIGURATION.md`** gains the setting and its order. `deploy/RUNBOOK.md` gains them with the launcher's
  stories.
- **Long-lived branches.** This is for hosted brains. `feat/tags` and `feature-magic-carpet` aren't brains the launcher
  runs, and need no port of their own. The code is shared, so each gets this when its branch next takes these changes. Its
  instance holds data, so it then stays public by Decision 7. The sweep covers the routes that only that branch has.
- **Tests are Phase 3's.** The sweep runs in a child process, for the reasons `test/helpers/routeWalk.js` gives, and the
  new suites are registered in `test/registry.js`.

## Out of scope

- What the relay accepts and answers on a public brain.
- The list of invited readers, and any finer rule than "may read this brain".
- Encrypting a brain's data. Whoever has root on the host can still read it (ADR `brains-launcher/0001`).

## Amendment 1 (2027-01-01): the reader passes where its list allows

**Status:** Proposed. Merging this amendment does not accept it.

ADR `mcp-server/0004` adds a caller who may read and do nothing else. This amends Decision 3. The first such caller is the connector of
a hosted brain, and its Amendment 1 leaves readers saved in Settings for a later change.

1. **A reader passes on a private brain** for `GET /api/tapestry/operations` and for the operations that its list in ADR
   `mcp-server/0004` Amendment 1 allows, and for nothing else. The caller signed in with the connector's key passes for the reads
   only while it names an approval that stands. It also passes for the two calls that hand over a request and collect its answer
   (ADR 0020).
2. **Everywhere else a reader is a stranger.** The check route answers it `401`, so the relay path, the database's pages and its wire
   protocol stay shut. A page, a file and any other API path answer it as Decision 6 has it.
3. **The list of Decision 5 doesn't change.** None of these paths is open to a caller without a session.
4. **The sweep of Decision 9 gets two more callers:** the connector's key with an approval that stands, and the connector's key with
   none. It fails when either gets anything but a stranger's answer from a path that isn't theirs.
