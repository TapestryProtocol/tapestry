# ADR 0125: The legacy routes that write the concept graph, run code or sign, owner-only

**Status:** Accepted (the owner, 2026-12-11: every route that writes the concept graph owner-only, and the routes that run code, control services, sign or hold keys owner-only; see "The owner's choice"; amended by the owner's ruling on review round 1, Amendment 2)
**Date:** 2026-12-11
**Story:** `engineering-team/stories/graph-operations-first-slice/125-legacy-routes-owner-only.md`
**Builds on:** ADR graph-operations-first-slice/0100 (the protected-concepts guard, Decision 3: who is held), 0124 (the writes outside the write path, Out of scope: the routes under `/api`); ADR security-auth-exposure/0005 (one route table, the central check)

## Context

1. **What is left open.** ADR 0124's Out of scope names the routes under `/api`. The route table (`src/middleware/routeAccess.js`) gives 134 actions the access `owner`: the owner, admins and direct-local callers. None of them goes through the operations or `writeStep`, so the guard holds none of them, and an agent's admin key calls each one.
2. **What they write.** Each of the 134 was traced to its handler:
   - 50 write the concept graph: the 39 under `/api/normalize/`, the four under `/api/concept/:handle/`, `io/imports/:tempId/execute`, `neo4j/event-update`, `property/generate-json-schema`, `delete-all-relationships`, `firmware/install`, `tapestry-key/initialize` and `run-script`. Eight of them change the whole graph or much of it: `delete-all-relationships` deletes every relationship, `restore-brain` replaces the graph, `apply-enumerations`, `wire-implicit-elements` and `migrate-primary-property-ztags` rewrite every node of a kind, `tapestry-key/initialize` sets a property on every node, `firmware/install` installs firmware, and `run-script` runs any file on disk.
   - `POST /api/tapestry-key/:key` writes any JSON into the Tapestry LMDB under any key. A node whose `json` tag is an `lmdb:` pointer reads its content from there, so the route changes what a concept node holds.
   - 83 write other things: score and trust data on `NostrUser` nodes, relay and search state, services, scheduled tasks, settings, customers, admins and keys, and events the instance's assistant signs.
3. **A route open to the public writes Cypher.** `POST /api/neo4j/query` is `public` in the table, since its reads serve public browsing. Its handler (`src/api/neo4j/queryPost.js`) lets write Cypher through for `isOwner(req) || req.localTrusted`, and `isOwner` is the alias of `isOwnerOrAdmin`. So an admin writes any Cypher to the graph.
4. **Several of the 83 give an admin more than the instance's data.** `run-script` and `brainstorm-control` pass a path to `execSync`. `run-task` runs any task in the registry, and `scheduled-tasks/create` and `/update` schedule one. `post-blacklist-config`, `post-graperank-config` and `post-whitelist-config` write values a shell script then `source`s, unquoted or quoted without escaping. `service-management/control`, `GET /api/systemd-services`, `streaming-etl/control` and `strfry/router-restart` start, stop and restart services. `trusted-list/publish`, `generate-nip85` and `publish-kind30382` sign events, and `create-all-customer-relays` makes relay keys and writes their secrets to `brainstorm.conf`.
5. **Owner-only already exists for routes.** The table's `owner-only` access is the owner and direct-local callers. The central check in `src/middleware/auth.js` refuses an admin there with 403 "Only the owner can do this." before the handler runs. Direct-local callers pass before the table is read, so the firmware install's in-process bridge, which calls the `/api/normalize/` routes from loopback, passes as it does today.
6. **What an admin loses.** Most of the concept-graph routes have a guarded operation that does the same write: `graph create-concept`, `create-element`, `create-set`, `add-property`, `set-schema`, `update-node`, `update-concept`, `add-relationship`, `remove-relationship`, `add-to-concept`, `link-set`, `enumerate`, `wire-to-shared`, `defer-sharing` and `declare-shared`, `import nostr` for an import and an event, `lifecycle seed-firmware` for firmware, and `lifecycle migrate tapestry-keys`. Five have none: `fork-node`, `prune-superset-edges`, `skeleton`, `json` and the goal and work-record routes.

## Options considered

### The routes that write the concept graph

- **Owner-only.** One entry each in the table, and write Cypher on `neo4j/query` for the owner and a local caller only. An admin uses the guarded operations. Chosen.
- **The guard on each single write**, and owner-only for the whole-graph ones. Each of about 42 handlers would work out the keys it changed and call `judge`, and several write through shell scripts that name no key.
- **The guard on every route.** A whole-graph change and raw Cypher can't name the keys they change, so the guard would refuse most of them to an admin anyway.

### The routes that write other things

- **Owner-only for those that run code, control services, sign or hold keys**, and the rest as they are. Chosen, with the wipes, the customer keys and the job queue added.
- **Owner-only for all 83.**
- **As they are**, with a task of their own.

## The owner's choice (2026-12-11)

| Routes | Choice |
|---|---|
| The 50 that write the concept graph, and `POST /api/tapestry-key/:key` | owner-only |
| Write Cypher through `POST /api/neo4j/query` | the owner and a local caller only |
| Those that run code, control services, sign or make keys (Context 4) | owner-only |
| `strfry/wipe`, `meili/wipe`, `meili/prune-unscored` | owner-only |
| `backup-customers`, `restore/customer` | owner-only |
| `USE /admin/queues` | owner-only |
| The other routes that write | as they are |

## Decisions

### Decision 1. The concept-graph routes are owner-only

These 51 entries in `ROUTE_ACCESS` become `OWNER_ONLY_ACTION`:

- `POST /api/normalize/` and: `add-node-as-element`, `add-relationship`, `add-subset`, `add-to-set`, `adoption-disposition`, `apply-enumerations`, `approve-proposal`, `create-child-goal`, `create-concept`, `create-element`, `create-property`, `create-resource`, `create-set`, `create-work-record`, `delete-relationship`, `enumerate`, `fork-node`, `generate-property-tree`, `json`, `link-concepts`, `make-proposal`, `migrate-primary-property-ztags`, `note-goal-idea`, `prune-superset-edges`, `reconcile-primary-property`, `record-priority-signal`, `record-restore-drill`, `restore-brain`, `save-element-json`, `save-schema`, `set-b-tag`, `set-json-tag`, `set-slug`, `skeleton`, `skip-proposal`, `trusted-dictionary-snapshot`, `update-goal-intent`, `verify-resource`, `wire-implicit-elements` (39);
- `POST /api/concept/:handle/` and: `b-append`, `b-defer`, `pull-community-class-thread`, `self-declare`;
- `POST /api/io/imports/:tempId/execute`, `POST /api/neo4j/event-update`, `POST /api/property/generate-json-schema`, `POST /api/delete-all-relationships`, `POST /api/firmware/install`, `POST /api/tapestry-key/initialize`, `POST /api/run-script`, `POST /api/tapestry-key/:key`.

### Decision 2. Write Cypher is the owner's and a local caller's

- `queryPost` lets a write through only for the owner's session or a direct-local caller. An admin's write gets 403, and nothing runs. Reads answer as today, for every caller. (Amendment 2 changes this for an admin's read: it gets the plan check a visitor's read gets.)
- The owner's session is told apart the way the central check tells it for `owner-only`: a signed-in session whose pubkey is `BRAINSTORM_OWNER_PUBKEY`. `auth.js` exports that check, and both use it.
- The route stays `public` in the table, and `CUSTOMER_OR_OWNER_ROUTES` keeps it.

### Decision 3. The routes that run code, control services, sign or hold keys are owner-only

These 21 entries become `OWNER_ONLY_ACTION` (`run-script` is in Decision 1):

- **They run code:** `POST /api/brainstorm-control`, `POST /api/run-task`, `POST /api/scheduled-tasks/create`, `POST /api/scheduled-tasks/update`, `POST /api/post-blacklist-config`, `POST /api/post-graperank-config`, `POST /api/post-whitelist-config`.
- **They control services:** `POST /api/service-management/control`, `GET /api/systemd-services`, `POST /api/streaming-etl/control`, `POST /api/strfry/router-restart`.
- **They sign or make keys:** `POST /api/trusted-list/publish`, `POST /api/generate-nip85`, `POST /api/publish-kind30382`, `POST /api/create-all-customer-relays`.
- **They wipe:** `POST /api/strfry/wipe`, `DELETE /api/search/profiles/meili/wipe`, `POST /api/search/profiles/meili/prune-unscored`.
- **They hold customers' keys:** `POST /api/backup-customers`, `POST /api/restore/customer`.
- **The job queue:** `USE /admin/queues`. Its own guard (`requireOwnerOrAdmin`) still refuses a direct-local caller, so only the owner's session reaches it. That guard let an admin through too; Amendment 1 item 1 says why and what the build changed.

### Decision 4. The words that send a caller to one of these routes

An operation's description or refusal that sends its caller to one of these routes (such as `graph mark-field`'s to `POST /api/normalize/generate-property-tree`) says that only the owner can call it.

## Consequences

- An agent's admin key writes the concept graph only through the operations, where the guard holds it. It no longer runs any script or task it names, controls services, signs through these routes, wipes, or reads customers' keys (the backup download and a customer's relay keys are owner-only by Amendment 2). It still starts two fixed jobs; see Out of scope.
- An admin signed in to the control panel's legacy pages gets 403 from these routes' buttons, with the words "Only the owner can do this."
- Five concept-graph routes have no operation that does the same write, so an admin can't make those changes: `fork-node`, `prune-superset-edges`, `skeleton`, `json`, and the goal and work-record routes.
- The owner and a direct-local caller see no change. On an instance run from a checkout with local trust on, every caller on the machine is local and passes (ADR 0100 Decision 3).
- **What changes.** `src/middleware/routeAccess.js` (72 entries), `src/middleware/auth.js` (the owner's-session check, exported), `src/api/neo4j/queryPost.js`, and the descriptions Decision 4 names. The route-walk suite and the route table's tests follow the table. The build changed more (Amendment 1): the queue dashboard's guard in `src/api/index.js`, and the API description.
- **Protected paths.** Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changes. `firmware/install`'s handler is `src/api/firmware/installRoute.js`, and only its table entry changes.
- **Firmware reinstall required?** No.

## Amendment 1 (the build, 2026-12-11)

Four things the build found that Decisions 1 to 4 and "What changes" didn't say:

1. **The queue dashboard's guard.** The central check passes every path outside `/api/` on, and `src/api/index.js` mounts `/admin/queues` behind `requireOwnerOrAdmin`, not the central check. So the table's entry holds nothing there, and an admin still reached the dashboard with the entry owner-only. The build mounts it behind `requireOwnerOnly`, the guard the admin-management routes use: the owner's session passes, an admin gets 403, and a caller with no session, a direct-local one included, gets 401. This takes back ADR 0016's widening for this mount. The board's title and its boot log say "owner only", OPERATIONS.md §10.2 says who may use it, and `test/bullboard-admin-access.test.js` T4, T6 and T8 now pin the owner-only guard.
2. **Two paths `POST /api/tapestry-key/:key` also matches.** The strictest matching entry wins, and `:key` matches one segment, so `POST /api/tapestry-key/offload` and `POST /api/tapestry-key/offload-all` resolve as owner-only now, though their own entries keep `owner`. Both handlers answer that the route is closed, so an admin gets 403 where it got that answer. LR11 names the two. `POST /api/tapestry-key/initialize` is matched by `:key` the same way, so its own entry is shadowed: it would resolve owner-only without it. The entry is kept for clarity, so the table names the route Decision 1 names, and LR1 checks it.
3. **The API description.** `src/api/openapi.yaml` describes 54 of the 72 routes, each as the owner's, an admin's or a direct-local caller's. Each now says the owner or a direct-local caller, never an admin. Its 403 says the caller is signed in but not the owner: 18 of them refer to a new `NotOwner` response, and the other 36 give those words inline, with what else their handler refuses. LR20 holds each to that. The firmware install's 409 is the owner's alone there and in `docs/CONFIGURATION.md`; `POST /api/run-task` gives the central check's owner-only words for its 401 and 403; `POST /api/neo4j/query` says an admin's write gets 403.
4. **The words Decision 4 covers.** The test plan's LR13 asks more than Decision 4: no sentence of an operation's description or refusal names one of the 72 without saying it is the owner's, whether or not it sends the caller there. The build changes eight such sentences under `src/operations/catalog/`; `graph mark-field`'s description now names `graph set-schema` first, as its refusal does, and its pinned hash moves once. `graph mark-field`'s `no-property-node` refusal and its `when` keep their words: they are the rule `field-mark-allowed`'s, word for word, its suite holds them to that, and the rule is under the protected `src/operations/rules/`. LR13 lets a sentence through when it is a rule's own words. Other text outside the operations still names `POST /api/normalize/skeleton` with no word on who may call it: the rule `property-has-one-parent`'s way out (`src/operations/rules/property-has-one-parent.js`) and the own texts of brain rules R5 and R7 (`src/operations/brain-rules/`). All of these are left for a change of their own.

Tests that had an admin reach one of these routes now expect 403: `admin-action-sweep-named` N5, `task-routes-owner-admin` T5, `offload-guard` G1, G2 and G4 (item 2), `openapi-document` N2, `tagging-edges-pass-routes` PX33, PX34 and PX37 (an admin runs the gap-filling pass from `POST /api/tagging-edges/pass/run`, which stays the owner's side's), and, under `test/operations/`, `firmware-install-refuses-without-local-trust` FR10 to FR15 and `listen-host-and-local-trust` LT9 (whose owner's-side example route is now `POST /api/restore/upload`).

## Amendment 2 (the owner's ruling on review round 1, 2026-12-11)

Review rounds 1 and 2 (`engineering-team/reviews/graph-operations-first-slice/125-legacy-routes-owner-only.md`) found four things the decisions left open. The owner ruled on each:

1. **The backup download is owner-only.** `POST /api/backup-customers` is owner-only by Decision 3 because the zips it writes hold customers' keys: each carries `secure-keys-manifest.json`, with every customer's relay key. `GET /api/backups/download` streams any zip in the backups folder, and it was `owner`, so an admin could list the backups and download one. Its entry becomes `OWNER_ONLY_READ`. `GET /api/backups`, which lists the zips' names, stays the owner's side's. An admin on the control panel's customer backup page (`public/pages/manage/customer-backup.html`) still sees the list, and gets 403 from each download link. LR14 and LR15.
2. **A customer's relay keys are owner-only** (round 2). `GET /api/get-customer-relay-keys` answers any customer's relay `nsec` and `privkey`, and it was `owner`, with a handler that lets an admin's session through too. Its entry becomes `OWNER_ONLY_READ`, so the central check refuses an admin 403 before the handler runs; the handler's own check, which still names admins, is left as it is. A direct-local caller passes the central check, and the handler then asks for a session, as before. An admin on the customer page (`public/pages/customers/manage-customer.html`) loses the relay key section: it reads "Keys Not Found", with no relay pubkey, npub or reveal buttons, and the checks of the customer's kind 30382 author and kind 10040 relay key say "No customer relay keys". The page doesn't tell that answer apart from a customer with no keys. LR14 and LR15.
3. **An admin's read on `POST /api/neo4j/query` is planned.** Decision 2 left an admin's read as it was: no plan check. But `apoc.load.*` is on the procedure allowlist, and a request Neo4j makes to the control panel's own port carries no forwarding header, so the central check would stamp it direct-local and pass it on every owner-only route. Only Neo4j's `internal.dbms.cypher_ip_blocklist` stopped that, and no stack-free test reaches it. Now only the owner's session and a direct-local caller read without the plan check; an admin's read gets the check a visitor's gets (`publicPlanRefusal` on `explainCypher`, from story security-auth-exposure/12). The same check closes the writes the keyword test can't see, such as `CALL gds.pageRank.write(...)` or a write built inside `apoc.periodic.iterate`, for everyone but those two callers: they are procedure calls. For the owner's session and a direct-local caller, Neo4j's refusal to write in the READ session `runCypher` opens still holds those, as before. LR6 and LR16.

   **What an admin loses.** Through this route, an admin can no longer call a procedure other than `db.labels`, `db.relationshipTypes` and `db.propertyKeys` (so no `apoc.*`, `gds.*` or `dbms.*`), use `LOAD CSV`, or run a `SHOW` other than constraints and indexes or an administrative command. Each of its reads also costs one EXPLAIN first. No page of the control panel sends such a query: the queries under `ui/src/` are plain reads, `CALL db.labels()`, the Dashboard's `SHOW CONSTRAINTS` and `SHOW INDEXES`, and a `CALL (...) { ... }` subquery on the concepts page, all of which a visitor may run already. Under `public/`, only the built bundle of that app (`public/kg/assets/index-*.js`) calls the route, with the same queries; no other page does. So an admin page loses nothing.
4. **Input checking.** `queryPost` read `cypher` and `params` from the body without checking their types. Now a cypher that isn't a string is refused with 400, and so is params that isn't an object, before anything is planned or run. Absent or null params are read as none; the falsy `0`, `false` and `''` are not objects, so they get 400 too (before, `|| {}` read them as none). A body with no cypher gets 400 as before. LR17 and LR18; LR21 and LR22 hold the API description of the route to this.

The review's nits are done too: LR13 now asks for "only the owner" and refuses a sentence that names an admin or the owner's side; LR19 holds the owner's session to an authenticated one; LR20 holds the API description's 403s and texts; Decision 3 points to Amendment 1; Amendment 1 says how the 403s are written and that `tapestry-key/initialize` is shadowed. The API description's `POST /api/neo4j/query` now says who gets the plan check, and documents its 400 and 403.

## Out of scope

- The other routes that write, which stay open to admins: score and trust runs and their configs other than the three shell-sourced ones, negentropy syncs and presets, the router's config, Meilisearch's backfill, load and resync, settings, customers' records, `scheduled-tasks/delete`, `restore/upload`, `io/exports`, `io/imports/upload` and the `tapestry-key` derive routes.
- Quoting the values the three config routes write. They are owner-only now, and the owner's own values are not escaped either.
- `GET` routes that act (`GET /api/personalized-pagerank`, `GET .../precompute-whitelist-maps`): they stay as they are, apart from `GET /api/systemd-services`.
- `io/imports/:tempId/execute` imports events with `strfry import --no-verify`. Owner-only now; the import still trusts what the owner uploads.
- `delete-customer`, which answers 401 to everyone.
- Two routes that start a fixed job stay open to admins, as score and trust runs: `POST /api/customer-schedule/trigger` posts to `/api/run-task?taskName=processCustomer` on loopback for a known customer, and `POST /api/process-all-active-customers` runs `processAllActiveCustomers.sh`, whose `publishNip85.sh` signs kind 30382 events with each customer's relay key. Neither takes a script or task name from the caller.
