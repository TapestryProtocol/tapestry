# Review: Story 125, the legacy routes that write the concept graph, run code or sign, owner-only

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11

## Round 1

**Diff:** `git diff origin/staging...a3583f00b` (the design commit `9df021357`, the tests `98b37ff11`, the build `a3583f00b`), against the merge base `92eff8c95`.
**Verdict:** CHANGES_REQUESTED, nothing blocking.

### Quality gates

- [x] The reviewer read ADR 0125 with its Amendment 1, story 125 and its test plan, the 124 review, the checklist, and the whole diff.
- [x] Each of the 72 routes was followed from its key in `src/middleware/routeAccess.js` to its registration in `src/api/index.js` (or `src/api/normalize/index.js`, `src/api/tapestry-key/index.js`) and to `authMiddleware`. Every one now resolves `owner-only` through `resolveRouteAccess`, and an admin's session gets 403 "Only the owner can do this." before the handler. Case, a trailing slash and HEAD resolve to the same strictest entry (the table compiles each key with Express's own matcher and options, `authMiddleware` lowercases `req.path`, and HEAD takes the GET entries). No handler of the 72 is registered a second time under another path: the one shared name, `handleUpdateGrapeRankConfig` at `POST /api/algos/config/update/graperank`, is a different function (`src/api/algos/config/commands/graperank.js`, which only switches a customer's preset among three fixed names). None of the 72 is in `CUSTOMER_OR_OWNER_ROUTES`, and none is mounted outside `/api` but `USE /admin/queues`, whose guard is now `requireOwnerOnly`.
- [x] Loopback paths that reach the 72 from inside: the firmware install's bridge (passes as direct-local, LR12), and `POST /api/customer-schedule/trigger`'s timer, which posts to `/api/run-task?taskName=processCustomer` on loopback for a known customer (nit 7). No other in-process or script caller of the 72 was found in `src/` or `bin/`.
- [x] `test/fixtures/legacy-routes-owner-only/route-table-before.json` was compared with `ROUTE_ACCESS` loaded from the merge base's own `src/`: 476 keys each side, no key, access or kind differs. The table on the branch has the same 476 keys, and exactly 72 entries changed access.
- [x] Suites run on the branch (each in its own process): the new suite 13 passed; `admin-action-sweep` 9, `-access` 13, `-named` 6; `bullboard-admin-access` 9; `offload-guard` 15; `openapi-document` 10; `task-routes-owner-admin` 5; `tagging-edges-pass-routes` 40; `neo4j-query-public-reads` 30 (1 live skipped); under `test/operations/`: `firmware-install-refuses-without-local-trust` 15, `listen-host-and-local-trust` 23, `graph/mark-field-checks-inputs` 11, `graph/mark-field` 17, `graph/delete-concept` 57, `graph/enumerate` 31, `graph/unenumerate` 17, `rules/field-mark-allowed` 14, `rules/property-has-one-parent` 11, `lifecycle/seed-firmware` 45, `installed-firmware-readers` 7; `firmware-nodes-hold-their-concepts-keys` 11. All passed.
- [x] 44 mutations of the production code, one at a time in the worktree, each put back with `git checkout`: 42 killed, 2 survived (finding 3; one of them near-equivalent). The worktree was left as found.
- [x] Protected paths untouched: no change under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] No person's name and no new task id in the diff or the three commit messages (the one task id on an added line, `A10.34` in `_enumerations.js`, was already on the line it replaces). Each commit message ends with the Co-Authored-By line.
- [ ] The full gate was not run by the reviewer, and nothing ran against a live instance or a live Neo4j.

### Findings

1. **should-fix.** `src/middleware/routeAccess.js:145`, `'GET /api/backups/download': OWNER_READ`. `POST /api/backup-customers` is owner-only now because it holds customers' keys, but the zips it writes stay downloadable by an admin. Each zip carries `secure-keys-manifest.json` with every customer's `relay_nsec` (`src/api/customers/commands/backup-customers.js:115`), the zip lands in `dataPath('backups')`, and `src/api/customers/queries/download-backup.js` streams any `.zip` there. Failure: the owner makes a backup; an admin calls `GET /api/backups` (also open to admins) and then `GET /api/backups/download?file=<name>.zip` and reads every customer's relay key. ADR 0125's Consequences (line 79) says an admin "no longer ... reads customers' keys", which is not true while this route is open to admins. Suggested fix: put `GET /api/backups/download` to the owner (owner-only, in the same table, with LR8 to LR10 extended), or narrow the Consequences sentence to what holds and name the route in Out of scope. It is the owner's call, since the owner's table named only the two writes.

2. **should-fix.** `src/api/neo4j/queryPost.js:84`, and LR6 (`test/legacy-routes-owner-only.test.js:288`). An admin's read on `POST /api/neo4j/query` still skips the plan check, and LR6 pins that with `CALL apoc.load.json(...)`. `apoc.load.*` is on the procedure allowlist (`Dockerfile:63`), and `apoc.load.jsonParams` sends a body, so a POST. A request Neo4j makes to `127.0.0.1:7778` carries no `X-Forwarded-For`, so `authMiddleware` would stamp it direct-local and pass it on every owner-only route, `/api/run-script` included. Only `internal.dbms.cypher_ip_blocklist` keeps an admin's read from doing that (`Dockerfile:66`, `setup/install-neo4j.sh:100`), which no stack-free test can exercise and which this review did not try on a live Neo4j. Before this change the same reach gave an admin nothing the `owner` access hadn't already; after it, the reach is a way to every route Decisions 1 and 3 closed. The same holds for writes the keyword test misses (`WRITE_KEYWORDS` at `queryPost.js:17` reads text: `CALL gds.pageRank.write(...)`, `CALL db.createLabel('X')`, or a write built by string concatenation inside `apoc.periodic.iterate` carry none of its words): what stops those is Neo4j refusing a write in the READ session `runCypher` opens, which is not tested either. Suggested fix: give an admin's read the plan check a visitor's gets, or a narrower one that refuses `LoadCSV`, `apoc.load.*` and any procedure outside `PUBLIC_PROCEDURES` for everyone but the owner's session and a direct-local caller, and decide writes from the plan (EXPLAIN's query type) rather than the text. Decision 2 says reads answer "as today", so this needs the owner's word; at the least, the ADR should name the IP blocklist and the READ session as what holds an admin's reach on this route.

3. **nit.** Two mutations survived every suite. M43: `src/api/openapi.yaml`'s description of `POST /api/strfry/wipe` put back to "Owner, admin or a direct-local caller only"; no test reads the descriptions Amendment 1 item 3 changed, so any of the 54 can drift back. Suggested fix: a case in `openapi-document` (or LR8) that each owner-only route the document describes names no admin as a caller and refers its 403 to `NotOwner` or the owner-only words. M33: `isOwnerSession` without its `session.authenticated` test; near-equivalent (see the table), so a test is optional: one request with the owner's pubkey and `authenticated: false` would hold it.

4. **nit.** LR13 (`test/legacy-routes-owner-only.test.js:460`) passes any sentence with the word "owner" in it, so "the owner's side calls POST /api/normalize/skeleton" or "the owner or an admin can call it" would pass, though both say an admin may. No sentence in the catalog does that today. Suggested fix: refuse a sentence that also names an admin or "the owner's side", or match the phrases the build uses ("only the owner can call").

5. **nit.** ADR 0125 Decision 3 (line 71) says the queue dashboard's guard is `requireOwnerOrAdmin` and that "only the owner's session reaches it". Under `requireOwnerOrAdmin` an admin reached it too; Amendment 1 item 1 says so and changes the guard. Suggested fix: a pointer to Amendment 1 at the end of that bullet.

6. **nit.** ADR 0125 Amendment 1 item 3 says each described route's 403 "is a new `NotOwner` response". 18 of them `$ref` `NotOwner`; the rest carry an inline "Signed in, but not the owner". Both say the same; the sentence should say so, or the inline ones move to the `$ref`.

7. **nit.** The Consequences say an admin "no longer runs code". An admin still starts fixed jobs through routes the owner left open: `POST /api/customer-schedule/trigger` posts to `/api/run-task?taskName=processCustomer` on loopback (`src/api/customer-schedule/index.js:70`), and `POST /api/process-all-active-customers` runs `processAllActiveCustomers.sh`, whose `publishNip85.sh` signs kind 30382 with each customer's relay key. Both are "score and trust runs", which Out of scope keeps open. Suggested fix: "It no longer runs any script or task it names, ..." or a line in Out of scope naming these two.

8. **nit.** `POST /api/tapestry-key/initialize` matches `POST /api/tapestry-key/:key` too, so its own entry is redundant at runtime: flipping it back to `owner` still resolves owner-only, and only LR1's look at the entry catches it (M09). Harmless; worth a word beside Amendment 1 item 2, which names `offload` and `offload-all` for the same reason.

### Prose

The changed descriptions, the OPERATIONS.md section, `docs/CONFIGURATION.md`, the comments in `routeAccess.js`, `auth.js`, `queryPost.js`, `index.js` and `bullBoardMount.js`, and the ADR were read against the code. Apart from findings 1, 5, 6 and 7, each sentence says what the code does. The `graph mark-field` description now names `graph set-schema` first, as its refusal does; `graph set-schema` and the other property writes do bring the property tree in line with the schema, as the rule's own refusal says.

### Mutations

Each mutation was made in the worktree, the suites listed under Quality gates (the new suite, the sweeps, `bullboard-admin-access`, `offload-guard`, `task-routes-owner-admin`, `neo4j-query-public-reads`, `openapi-document`, `tagging-edges-pass-routes`, `firmware-install-refuses-without-local-trust`, `listen-host-and-local-trust`, `mark-field-checks-inputs`, `delete-concept`) were run in that order, stopping at the first suite that failed (M01 and M02 ran them all), and the file was put back with `git checkout`. The Result column names the first failing suite and its failing cases.

| # | Mutation | Result |
|---|---|---|
| M01 | table: normalize/create-concept back to owner | killed (new suite LR1, LR2) |
| M02 | table: normalize/restore-brain | killed (new suite LR1, LR2) |
| M03 | table: normalize/wire-implicit-elements | killed (new suite LR1, LR2) |
| M04 | table: normalize/skeleton | killed (new suite LR1, LR2) |
| M05 | table: concept/:handle/self-declare | killed (new suite LR1, LR2) |
| M06 | table: io/imports/:tempId/execute | killed (new suite LR1, LR2) |
| M07 | table: firmware/install | killed (new suite LR1, LR2) |
| M08 | table: POST tapestry-key/:key | killed (new suite LR1, LR2) |
| M09 | table: tapestry-key/initialize | killed (new suite LR1) |
| M10 | table: run-script | killed (new suite LR1, LR2) |
| M11 | table: delete-all-relationships | killed (new suite LR1, LR2) |
| M12 | table: neo4j/event-update | killed (new suite LR1, LR2) |
| M13 | table: property/generate-json-schema | killed (new suite LR1, LR2) |
| M14 | table: brainstorm-control | killed (new suite LR8, LR9) |
| M15 | table: run-task | killed (new suite LR8, LR9) |
| M16 | table: scheduled-tasks/update | killed (new suite LR8, LR9) |
| M17 | table: post-graperank-config | killed (new suite LR8, LR9) |
| M18 | table: GET systemd-services | killed (new suite LR8, LR9) |
| M19 | table: strfry/router-restart | killed (new suite LR8, LR9) |
| M20 | table: trusted-list/publish | killed (new suite LR8, LR9) |
| M21 | table: create-all-customer-relays | killed (new suite LR8, LR9) |
| M22 | table: DELETE meili/wipe | killed (new suite LR8, LR9) |
| M23 | table: restore/customer | killed (new suite LR8, LR9) |
| M24 | table: USE /admin/queues | killed (new suite LR8) |
| M25 | mount guard back to requireOwnerOrAdmin | killed (new suite LR9) |
| M26 | queryPost: drop || req.localTrusted on write | killed (new suite LR5) |
| M27 | queryPost: write test back to isOwner | killed (new suite LR4) |
| M28 | queryPost: drop the write check | killed (new suite LR4, LR7) |
| M29 | queryPost: isPublic uses isOwnerSession (admin read planned) | killed (new suite LR6) |
| M30 | auth: isOwnerSession accepts an admin | killed (new suite LR2, LR4, LR9) |
| M31 | auth: owner-only branch uses isOwnerOrAdmin | killed (new suite LR2, LR9) |
| M32 | auth: change 403 words | killed (new suite LR2, LR9) |
| M33 | auth: isOwnerSession ignores authenticated flag | **survived** |
| M34 | Decision 4: delete-concept refusal reverted | killed (new suite LR13) |
| M35 | Decision 4: _removal NO_SUPERSET reverted | killed (new suite LR13) |
| M36 | Decision 4: seed-firmware description reverted | killed (new suite LR13) |
| M37 | Decision 4: enumerate description reverted | killed (new suite LR13) |
| M38 | AC4: a non-72 entry moves (restore/upload owner-only) | killed (new suite LR11) |
| M39 | AC4: a key added to the table | killed (admin-action-sweep T2) |
| M40 | table: offload made owner-only in its own entry | killed (new suite LR11) |
| M41 | queryPost: WRITE_KEYWORDS loses MERGE | killed (listen-host-and-local-trust LT9) |
| M42 | bullBoardMount title back to Owner + Admin | killed (bullboard-admin-access) |
| M43 | openapi: one route says an admin may call it | **survived** |
| M44 | unenumerate description reverted | killed (new suite LR13) |

M33 is near-equivalent: `finalizeAuthenticatedSession` (`src/middleware/auth.js:52`) sets `session.pubkey` only with `session.authenticated`, so no session in production has the owner's pubkey without the flag. M09 is caught only by LR1's look at the entry (nit 8). M39 is caught by the route-walk suite, whose T2 refuses a key with no registered route.

### Worth a follow-up on staging (not this change)

- `src/api/neo4j/queryPost.js:64` to `67`: `cypher` and `params` are read from the body with no type check, so a `cypher` that isn't a string is not refused with 400. The route is public. Answered in round 2 (ADR 0125 Amendment 2: such a body gets 400, and nothing is planned or run).
- Admins pass `requireOwner` on `PUT /api/settings`, which refuses only `adminPubkeys` and `signUp` to them; no setting found there reaches the 72, but the list of settings an admin may change was not walked in full.
