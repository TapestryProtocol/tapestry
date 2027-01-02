# ADR 0004: Instance-side read-only role for operations callers

**Status:** Proposed. One owner approved Option A on 2026-12-22 and answered the two questions under "Decisions for
the owner". A second maintainer reviews the decision in this pull request. Merging the pull request does not accept
the record. Nothing here is built. Amendment 1 (2027-01-01, Proposed) changes how a reader's operations are chosen.
**Date:** 2026-12-19
**Story:** `engineering-team/stories/mcp-server/4-instance-read-only-role.md`

## Context

In `src/operations/http.js`, `callerOf(req)` classifies every caller as `local`, `owner`, `admin`, `signed-in`, or
`null`, and `gate(access, caller)` checks only two declaration tiers: `'owner-only'` and `'owner-and-admins'`. Any
agent key granted `admin` access to read the graph via `/api/tapestry/` automatically gains permission to call all 34
`owner-and-admins` write operations (including `graph delete-node`, `graph delete-concept`, `graph set-schema`,
`export nostr`, and `lifecycle backup`).

As a temporary measure, `clients/mcp` filters out writes on the client side by default (ADR `mcp-server/0001` Decision
4). Client-side filtering protects against unintended tool calls from an LLM, but it is not a security boundary: the
instance still accepts writes from the MCP server's agent session if anything sends a direct HTTP `POST`. Putting the
read-only boundary in the instance fixes this for every client (`clients/mcp`, `clients/cli`, and custom scripts) and
answers `docs/GRAPH_OPERATIONS_CATALOG.md` §10 Question 3.

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### Option A — A third caller role (`reader`) beside `owner` and `admin`

Add a `reader` role backed by `settings.json`'s `readerPubkeys` (falling back to `BRAINSTORM_READER_PUBKEYS` in
`/etc/brainstorm.conf`, mirroring `getAdminPubkeys()` in `src/utils/config.js`). `callerOf(req)` in
`src/operations/http.js` resolves `local` > `owner` > `admin` > `reader` > `signed-in`. `gate(op, caller)` checks both
`op.access` and `op.kind`: `reader` is admitted only when `op.access === 'owner-and-admins'` and `op.kind === 'read'`.
`GET /api/tapestry/operations` reports `caller: { role: 'reader', pubkey }` and returns only those reads.

- *Pros:* Small, explicit diff across `src/utils/config.js`, `src/middleware/routeAccess.js`, `src/middleware/auth.js`,
  `src/operations/routeTable.js`, `src/operations/http.js` and `src/operations/openapi.js`; fits the existing static
  role model (`ACCESS_ORDER` in `routeAccess.js`, `callerOf` in `http.js`, `whoami` in `clients/cli`); zero changes to
  the sign-in wire protocol or session format; completely backwards-compatible for existing `owner` and `admin` keys.
- *Cons:* Coarse-grained (read-only vs full admin); does not express intermediate write subsets such as "phase-1 writes
  only" without a later extension.

### Option B — Per-key list of allowed operation kinds (or operation names) in instance settings

Replace or supplement `adminPubkeys` with a map `{ "<pubkey>": { kinds: ["read"] | ["read", "write"], groups?: [...] } }`
evaluated inside `callerOf` / `gate`.

- *Pros:* Generalizes naturally from read-only keys to group-scoped or write-phase keys (potentially retiring Story 2's
  client-side write phase table as well).
- *Cons:* Breaks the simple `ACCESS_ORDER` total order used by `src/middleware/routeAccess.js` and
  `test/admin-action-sweep.test.js` (because access becomes a per-key capability set rather than a linear tier); adds
  policy-management complexity and UI/settings surface before write-phase needs are proven on real deployments; harder
  to summarize cleanly in `/docs` (`openapi.js`) and `GET /api/tapestry/operations`'s `caller` field.

### Option C — Scopes requested and bound on the session during sign-in

Keep keys in `adminPubkeys`, let a client ask for `scope: "read"` during `POST /api/auth/verify-user` /
`/api/auth/login-user`, and store `req.session.scope = 'read'` on the session cookie.

- *Pros:* Lets a single admin key voluntarily down-scope a session (useful for least-privilege tooling).
- *Cons:* Fails the core security goal: if the agent's key is still an `admin` key, anything that holds or compromises
  that key can simply sign in again without `scope: "read"` and obtain a full write session! Down-scoping a session is
  not a substitute for a key that the instance itself never allows to write.

## Decision

We recommend **Option A (a third role `reader` beside `owner` and `admin`)** for owner approval.

### Effect on each layer of the instance

*Amendment 1 replaces the test of `op.kind === 'read'` in the points below with a list by name.*

1. **Configuration (`src/utils/config.js`):**
   - Add `getReaderPubkeys()` and `isReaderPubkey(pubkey)` following the exact precedence of `getAdminPubkeys()`: read
     `settings.json`'s `readerPubkeys` first, falling back to `BRAINSTORM_READER_PUBKEYS` in `/etc/brainstorm.conf`
     (populated from `READER_PUBKEYS` in Docker compose/entrypoint).
2. **Caller resolution and gating (`src/operations/http.js`):**
   - `callerOf(req)` returns:
     1. `{ role: 'local', pubkey: null }` when `req.localTrusted === true`;
     2. `{ role: 'owner', pubkey: s.pubkey }` when `s.pubkey === owner`;
     3. `{ role: 'admin', pubkey: s.pubkey }` when `getAdminPubkeys().includes(s.pubkey)`;
     4. `{ role: 'reader', pubkey: s.pubkey }` when `getReaderPubkeys().includes(s.pubkey)`;
     5. `{ role: 'signed-in', pubkey: s.pubkey }` otherwise.
   - `gate(op, caller)` (taking both `access` and `kind`, or a `readOnlyAdmitted` flag):
     - `local` and `owner` pass every operation;
     - `admin` passes every `owner-and-admins` operation (`read` and `write`);
     - `reader` passes ONLY `op.access === 'owner-and-admins' && op.kind === 'read'`; on any `write` or `owner-only`
       operation, returns `403 { success: false, error: 'Only the owner or an admin can do this.', code: 'not-allowed' }`
       (or `'Only the owner can do this.'` for `owner-only`).
   - Answered on 2026-12-22: the three `lifecycle` reads (`lifecycle status`, `lifecycle list-backups`,
     `lifecycle auto-adopt-results`) stay with the owner and admins. A `reader` is refused them with `403`
     (`code: 'not-allowed'`), and they are not in a reader's operations list. The implementing change marks this in
     each operation's declaration, so `gate` reads the declaration and has no special case for a group.
3. **Operations list (`GET /api/tapestry/operations`, `listHandler` in `src/operations/http.js`):**
   - `listHandler` admits `local`, `owner`, `admin` and `reader`.
   - Returns `data.caller = { role: caller.role, pubkey: caller.pubkey }`.
   - Filters `visible`:
     - `owner` / `local`: all valid operations;
     - `admin`: `op.access === 'owner-and-admins'`;
     - `reader`: `op.access === 'owner-and-admins' && op.kind === 'read'`.
   - Because `clients/cli` and `clients/mcp` build their commands/tools exclusively from `GET /api/tapestry/operations`,
     both clients automatically expose only `read` operations for a `reader` key with zero hardcoded filtering.
4. **Central access table (`src/middleware/routeAccess.js`, `src/operations/routeTable.js`, `src/middleware/auth.js`):**
   - Add `'reader'` to `ACCESS_ORDER` strictly between `'signed-in'` and `'owner'`:
     `['public', 'signed-in', 'reader', 'owner', 'owner-only']`.
   - `src/operations/routeTable.js` emits `{ access: 'reader', kind: 'read' }` for `GET /api/tapestry/<group>/<name>`
     when `op.access === 'owner-and-admins' && op.kind === 'read'`, and keeps `{ access: 'owner', kind: 'action' }` for
     `owner-and-admins` writes and `{ access: 'owner-only', kind: ... }` for `owner-only` operations (including
     `owner-only` reads such as `lifecycle download-backup`).
   - `GET /api/tapestry/operations` in `ROUTE_ACCESS` moves from `OWNER_READ` to `READER_READ` (`{ access: 'reader', kind: 'read' }`).
   - Every non-operations route in `ROUTE_ACCESS` stays unchanged (`OWNER_READ` / `OWNER_ACTION` / `OWNER_ONLY_*`), so a
     `reader` key cannot access `/api/admin/*`, `/api/normalize/*`, `/api/strfry/*`, write Cypher, or control-panel
     management endpoints!
   - `authMiddleware` and `handleAuthVerifyUser` in `src/middleware/auth.js` recognize `isReaderPubkey(pubkey)` as an
     authorized sign-in pubkey and satisfy the `'reader'` tier (while failing `'owner'` and `'owner-only'` checks with
     `403`).
5. **OpenAPI `/docs` (`src/operations/openapi.js`):**
   - `whoMayCall(op)` returns:
     - `'the owner only'` when `op.access === 'owner-only'`;
     - `'the owner, admins and readers'` when `op.access === 'owner-and-admins' && op.kind === 'read'`;
     - `'the owner and admins'` when `op.access === 'owner-and-admins' && op.kind === 'write'`.
   - List route `/docs` entry notes `caller.role` may be `'local'`, `'owner'`, `'admin'`, or `'reader'`.
6. **Replacing the MCP server's read-only stopgap:**
   - ADR `mcp-server/0001` Decision 4 explicitly named `clients/mcp`'s default read-only filter a stopgap. Once Story 4
     lands, an operator deploying a read-only MCP server registers the agent key in `readerPubkeys` / `READER_PUBKEYS`.
     `GET /api/tapestry/operations` then returns reads only and the instance refuses any write with `403 not-allowed`.
     The MCP server's client-side read-only stopgap can then be removed for `reader` keys (retaining only its
     never-offered safety belt for `admin` keys and opt-in write phases).

## Decisions for the owner

1. **A `reader` role (Option A)** rather than per-key operation kinds (B) or down-scoped sessions (C).
2. **Lifecycle reads for a reader.** Whether `lifecycle status`, `lifecycle list-backups` and
   `lifecycle auto-adopt-results` are open to a reader (the default here, following `kind: 'read'`) or kept to admins.
3. **Managing readers.** Whether `readerPubkeys` is edited only in `settings.json` and `READER_PUBKEYS` at first, or also
   through management routes like the admins' in the same change.

**Answers, 2026-12-22.**

1. Option A: a `reader` role.
2. Kept to admins. A reader reads the graph and does not see how the instance is run. Opening these reads later
   breaks nobody, and closing them later would. `clients/mcp` calls none of the three. Wherever this record admits a
   reader to every `owner-and-admins` read, these three are the exception.
3. `settings.json` and `READER_PUBKEYS` only, in this change. Management routes follow in a change of their own. Until
   then, adding or removing a reader needs access to the instance's settings, which a person on a hosted instance does
   not have.

## Alignment with `CLAUDE.md` architecture invariants

1. **POV-first:** The `reader` role governs *instance API authorization* (which delegated keys may call read operations
   on this box), never graph truth. Every read called by a `reader` still evaluates from the requested `pov` (`owner` by
   default, or `everyone`) using the same WoT scoring and `reads.js` helpers; `reader` keys do not create a separate
   global view or bypass POV filtering.
2. **Decentralized-first:** Publishing on Nostr stays completely permissionless. `readerPubkeys` never filters which
   Nostr authors' events are accepted or imported into the graph; trust filtering remains per-POV at read time.
3. **Filter at view time, not write time:** No per-role tables, cached lists or denormalized copies are stored.
   `callerOf`, `gate`, `authMiddleware` and `listHandler` check the caller's role dynamically on every request.
4. **Local-first:** Neo4j remains the definitive self. A `reader` key cannot open a write transaction, alter event-less
   local graph state, touch backups/firmware, or trigger strfry exports — strengthening local-first durability by
   preventing accidental writes from read-only agents.

## Tests needed when implemented

1. **Auth & route-table tests:**
   - `reader` pubkey signs in via `/api/auth/verify-user` + `/api/auth/login-user` and gets a session cookie.
   - `test/admin-action-sweep.test.js` passes with `'reader'` in `ACCESS_ORDER` and verifies zero `action` routes or
     non-operations owner routes admit `reader`.
   - Precedence test: a pubkey listed in both `adminPubkeys` and `readerPubkeys` resolves to `admin`; a pubkey equal to
     `BRAINSTORM_OWNER_PUBKEY` always resolves to `owner`.
2. **Operations HTTP tests (`test/operations.test.js` / dedicated suite):**
   - `GET /api/tapestry/operations` as `reader` returns `caller: { role: 'reader', pubkey }` and lists ONLY `read`
     operations with `access === 'owner-and-admins'` (zero writes, zero `owner-only` reads).
   - Calling an `owner-and-admins` read as `reader` succeeds (`200`).
   - Calling any `owner-and-admins` write as `reader` returns `403` (`code: 'not-allowed'`) before any handler/guard
     runs (zero write transactions opened).
   - Calling any `owner-only` read (`lifecycle download-backup`) or write (`import file`, `lifecycle restore`) as
     `reader` returns `403` (`code: 'not-allowed'`).
   - Calling `lifecycle status`, `lifecycle list-backups` or `lifecycle auto-adopt-results` as `reader` returns `403`
     (`code: 'not-allowed'`), and none of the three is in a reader's operations list.
   - `/docs` (`openapi.js`) names readers on `owner-and-admins` reads and omits readers on writes and `owner-only` ops.
3. **Client integration tests:**
   - `test/external-cli.test.js`: `tapestry whoami` reports `reader`; `tapestry <read>` succeeds; unlisted writes fail
     cleanly.
   - `test/mcp-server.test.js`: connecting `clients/mcp` with a `reader` key sees only reads from the instance and
     confirms retiring the client-side read-only stopgap leaves zero writes callable.

## Consequences

- **What this enables:** True defense-in-depth for read-only MCP assistants, read-only CLI profiles, and monitoring
  scripts; retires ADR `mcp-server/0001`'s client-side read-only filter stopgap cleanly.
- **What this constrains:** Adds a fourth role (`reader`) to `ACCESS_ORDER` and `callerOf`, requiring `clients/cli`
  (`whoami`) and any caller inspecting `caller.role` to handle `'reader'`. Does not by itself replace write-phase
  gating for keys that do need limited writes (Story 2).
- **New debt and stopgaps:** One. Readers are managed in `settings.json` and `READER_PUBKEYS` only, until management
  routes like the admins' are added in a change of their own. This proposal also retires an existing stopgap.
- **What it does not retire:** the MCP server's hand list of delete-like writes (ADR `mcp-server/0001` Decision 6). A
  declaration says nothing about what a write removes. A `destructive` (or `effect`) field in the declaration, listed
  by `GET /api/tapestry/operations`, would let every client read it there and retire the hand list.
- **Firmware reinstall required?** No: no concept definitions change.

## Amendment 1 (2027-01-01, Proposed — A list by name, and the connector's own key)

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept it in a change of its own.

It changes how a reader's operations are chosen, and adds a reader for the connector of a hosted brain (ADR `brains-launcher/0005`). Option A and the answers of 2026-12-22 stand. Where the text above admits a reader by `op.kind === 'read'`, this amendment replaces it.

1. **A list by name, closed by default.** What a reader may call is one list in the code. It names every `owner-and-admins` read as allowed or refused. The gate, the operations list, the route table and `/docs` all ask that list, and the clients see the same through `GET /api/tapestry/operations`. An operation that isn't on it is refused. This takes the place of a mark in each declaration.
   - A test fails when a read is declared that the list doesn't name, so nobody can add one without deciding. It also fails when the list names an operation that doesn't exist, or allows a write or an `owner-only` operation.
   - A write is refused whatever the list says.

2. **The list at its start.** Refused:
   - every read of the `lifecycle` group, following answer 2 and with those declared since then;
   - `export file`, which hands over a whole tapestry in one call;
   - the checks that can run over the whole graph: `rules check`, `rules check-brain`, `rules check-wire`, `graph check-json-schemas` and `graph list-misfits`.

   The other reads of the `graph` and `rules` groups that are declared on the day this is built are allowed, each by its name. Opening one later breaks nobody.

   `graph history` is among the allowed, knowingly. A change entry keeps what the change took out, a deleted node as it was among them, so an assistant can read notes that were removed.

3. **What a reader reaches.** Its own sign-in, `GET /api/tapestry/operations`, and the operations its list allows. For everything else it is a signed-in stranger: the relay, the database's pages, backups, settings, and any other route that a visitor can't read. ADR `security-auth-exposure/0012` Amendment 1 says the same of a private brain.

4. **The connector's key has a setting of its own,** read from the environment alone. It is apart from `readerPubkeys` because a list saved in `settings.json` takes the place of the server's own, as `getAdminPubkeys()` does for admins.
   - It holds exactly one key, never a list. Anything else counts as no key, and a start-up line says so without the value. So does the owner's own key.
   - The brain compares it with the key that this caller signed in with.
   - A caller signed in with it is a reader and never more, also when the same key is on the list of admins.
   - With no key set, the brain has no connector's reader.

5. **Every read by the connector's key names an approval,** in a header and never in an address. The brain looks each time whether that approval stands (ADR `security-auth-exposure/0020` Decision 7). Without one that stands, the connector's key opens the list of operations, and the two calls that hand over a request and collect its answer, and no read.

   **What the approval's name limits:** a stolen key. Without the name of an approval that stands, the key reads nothing of the brain.

   **What it doesn't limit:** a broken connector. While an approval stands, the connector knows its name. Whoever controls the connector can then read everything on the reader's list until the approval ends. The reader's list, the connector's separate network and its limits are what stand against that.

6. **This change builds the connector's reader alone.** The readers of `readerPubkeys` and `READER_PUBKEYS`, in the Decision above, come in a later change. They aren't refused on a brain for being hosted, and they name no approval.

**Two proofs, each a test that runs over every operation the list allows,** so that an operation added to the list is covered from that day:

- **No allowed operation passes the caller's text into a database query.** Each is called with a text of the test's own in every input, and that text may reach the database as a parameter only. Names of relationship types and labels are the one exception, because these statements write them into the query:
   - A relationship type may stand there when it is a plain name by `TYPE_PATTERN`, as in `graph walk` and `graph list-relationships`.
   - A label may stand there when the database itself has listed it, as in `graph list-nodes` and `graph list-labels` on a large graph. Being listed isn't enough alone. A label reaches a query's text only when it is a plain name by a fixed pattern of letters, digits and underscores. Any other label the database lists is left out of that statement. The test, "a label that is not a plain name", puts such labels in the graph and runs both operations over the bound that makes a graph large.
- **No allowed operation can change the graph, whatever it is sent.** Each runs its queries in a session that is opened for reading only, as `runCypher` in `src/lib/neo4j-driver.js` does, and the database refuses a write there. The test sends a write through such a session to see it refused, fails when an allowed operation opens any other session, and compares the graph before and after.

**Tests, besides those above:** every address in the app tried with the connector's key, with an approval and without one, on a private brain and on a public one. The connector's key with no approval, with one that has ended, and with a name that was never given. A made-up new operation that nobody has decided on. The same key set for the connector and saved as an admin.
