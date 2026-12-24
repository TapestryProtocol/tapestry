# Story 4: Instance-side read-only role for operations callers

**Status:** Draft
**Created:** 2026-12-19
**Type:** Proposal

## Background

Today, a Tapestry instance recognizes three privileged caller roles in `src/operations/http.js` (`callerOf`):
`local` (direct loopback without `X-Forwarded-For`), `owner` (`BRAINSTORM_OWNER_PUBKEY`), and `admin`
(`settings.json`'s `adminPubkeys` / `BRAINSTORM_ADMIN_PUBKEYS`). Every `owner-and-admins` operation — 48 reads and 34
writes in the current catalog — is open to every admin key.

Because of this, `clients/mcp` currently enforces its default read-only posture with a client-side filter
(`clients/mcp/src/mapping.js`, ADR `mcp-server/0001` Decision 4). That filter is an explicit stopgap: the underlying
agent key is still an `admin` on the instance, so any direct HTTP request made with that key's session can execute
writes even when the MCP server hides them. This is also open question 3 in `docs/GRAPH_OPERATIONS_CATALOG.md` §10
("Are all admins equal? Could one agent be read-only, or kept away from deletes?").

This story proposes adding an instance-side read-only role so the instance itself — rather than the MCP client —
enforces read-only access for keys designated as readers. **Draft proposal only: no code or tests are included in this
branch.**

## User-facing description

As an instance owner running read-only agents (including `clients/mcp` in its default mode, read-only CLI profiles, or
analytics scripts), I want an instance setting that names public keys allowed to call `read` operations only, so that a
compromised or misconfigured read-only client cannot execute any write operation even by calling `/api/tapestry/`
directly.

As a client maintainer (`clients/cli`, `clients/mcp`), I want `GET /api/tapestry/operations` to report the caller's
`reader` role and list only the `read` operations that key may call, so `clients/mcp` can retire its client-side
read-only filter stopgap and let the instance remain the single authority on access control.

## Proposed acceptance criteria (for owner review)

- [ ] **AC1 — Instance setting for read-only pubkeys.**
  - A configuration source matching `getAdminPubkeys()` in `src/utils/config.js` names read-only pubkeys:
    `settings.json`'s `readerPubkeys` (runtime-editable, persistent across restarts) with fallback to
    `BRAINSTORM_READER_PUBKEYS` in `/etc/brainstorm.conf` (and Docker env `READER_PUBKEYS`).
  - Only valid 64-character hex pubkeys are accepted; empty/unset defaults to an empty list.
- [ ] **AC2 — `callerOf` and `gate` enforcement in `src/operations/http.js`.**
  - `callerOf(req)` returns `{ role: 'reader', pubkey: s.pubkey }` when a signed-in session's pubkey is in
    `getReaderPubkeys()` (and is neither `owner` nor `admin`; precedence: `local` > `owner` > `admin` > `reader` >
    `signed-in`).
  - `gate` admits `role === 'reader'` solely on operations where `op.kind === 'read'` and `op.access === 'owner-and-admins'`.
    Three reads are the exception and stay with the owner and admins: `lifecycle status`, `lifecycle list-backups` and
    `lifecycle auto-adopt-results`.
  - Any `write` operation or any `owner-only` operation (including `owner-only` reads such as `lifecycle download-backup`)
    called by a `reader` session is refused with HTTP `403`, `code: 'not-allowed'`.
- [ ] **AC3 — Central route table and sign-in alignment.**
  - `POST /api/auth/verify-user` and `POST /api/auth/login-user` admit `reader` pubkeys through the same signed kind
    `22242` challenge flow (`ADR security-auth-exposure/0003`).
  - `src/operations/routeTable.js` and `src/middleware/routeAccess.js` open only `GET /api/tapestry/operations` and
    `GET /api/tapestry/<group>/<name>` entries whose declaration has `kind === 'read'` and `access === 'owner-and-admins'`
    to the `reader` tier; all `POST /api/tapestry/*` routes, all `owner-only` routes, and all non-operations owner routes
    (such as `/api/admin/*`, `/api/neo4j/query` writes, `/api/normalize/*`, `/api/strfry/*`) remain closed (`403`) to
    `reader` keys.
- [ ] **AC4 — `GET /api/tapestry/operations` list and `/docs` updates.**
  - For a `reader` caller, `GET /api/tapestry/operations` returns `caller: { role: 'reader', pubkey }` and filters
    `operations` to `op.kind === 'read' && op.access === 'owner-and-admins'` (zero writes, zero `owner-only` operations).
  - `src/operations/openapi.js` (`whoMayCall`) reflects that `owner-and-admins` reads are open to the owner, admins and
    readers, while writes remain open to the owner and admins, and `owner-only` operations remain open to the owner only.
- [ ] **AC5 — Client impact and stopgap retirement.**
  - `clients/cli` (`tapestry whoami`) recognizes `caller.role === 'reader'` cleanly without erroring as "neither".
  - Once shipped and deployed, `clients/mcp` retires its client-side read-only filter stopgap for read-only keys: an
    owner simply registers the MCP server's agent key as a `reader` on the instance, and the operations list naturally
    offers reads only while the instance enforces the write boundary.
- [ ] **AC6 — Verification suite.**
  - Automated tests verify sign-in, `callerOf`, `gate`, `GET /api/tapestry/operations` filtering, `403 not-allowed` on
    every write and `owner-only` read, `routeAccess.js` / `test/admin-action-sweep.test.js` totality, `openapi.js` `/docs`
    text, precedence when a pubkey is listed in both `adminPubkeys` and `readerPubkeys`, and `clients/cli` / `clients/mcp`
    end-to-end compatibility.

## Concepts touched

None.

## Out of scope

- Fine-grained per-operation write allowlists or delete-excluding admin roles on the instance (may follow as a separate
  proposal if needed).
- Changes to public/unauthenticated read visibility of legacy `/api/concept-graph/*` routes (catalog §10 question 1).
- Implementation code or test edits in this proposal branch.

## Open questions

1. Should `reader` pubkeys be manageable through new owner-only `/api/reader/add`, `/api/reader/remove` and
   `/api/reader/list` endpoints alongside `/api/admin/*`, or via `settings.json` / `BRAINSTORM_READER_PUBKEYS` only in
   the first slice?
   **Answered 2026-12-22:** `settings.json` and `BRAINSTORM_READER_PUBKEYS` only, in the first slice. The endpoints
   follow in a change of their own.
2. Should a `reader` key be allowed to call `lifecycle list-backups`, `lifecycle status` and `lifecycle auto-adopt-results`
   (which are `kind: 'read'`, `access: 'owner-and-admins'`), or should `lifecycle` reads stay `owner-and-admins` only?
   ADR 0004 notes both options for the owner's call.
   **Answered 2026-12-22:** they stay `owner-and-admins` only.

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0004-instance-read-only-role.md`
- Replaces stopgap in: `engineering-team/decisions/mcp-server/0001-mcp-server-made-from-the-operations-list.md` (Decision 4)
- Catalog question: `docs/GRAPH_OPERATIONS_CATALOG.md` §10, Question 3
