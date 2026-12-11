# ADR 0125: The legacy routes that write the concept graph, run code or sign, owner-only

**Status:** Accepted (the owner, 2026-12-11: every route that writes the concept graph owner-only, and the routes that run code, control services, sign or hold keys owner-only; see "The owner's choice")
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

- `queryPost` lets a write through only for the owner's session or a direct-local caller. An admin's write gets 403, and nothing runs. Reads answer as today, for every caller.
- The owner's session is told apart the way the central check tells it for `owner-only`: a signed-in session whose pubkey is `BRAINSTORM_OWNER_PUBKEY`. `auth.js` exports that check, and both use it.
- The route stays `public` in the table, and `CUSTOMER_OR_OWNER_ROUTES` keeps it.

### Decision 3. The routes that run code, control services, sign or hold keys are owner-only

These 21 entries become `OWNER_ONLY_ACTION` (`run-script` is in Decision 1):

- **They run code:** `POST /api/brainstorm-control`, `POST /api/run-task`, `POST /api/scheduled-tasks/create`, `POST /api/scheduled-tasks/update`, `POST /api/post-blacklist-config`, `POST /api/post-graperank-config`, `POST /api/post-whitelist-config`.
- **They control services:** `POST /api/service-management/control`, `GET /api/systemd-services`, `POST /api/streaming-etl/control`, `POST /api/strfry/router-restart`.
- **They sign or make keys:** `POST /api/trusted-list/publish`, `POST /api/generate-nip85`, `POST /api/publish-kind30382`, `POST /api/create-all-customer-relays`.
- **They wipe:** `POST /api/strfry/wipe`, `DELETE /api/search/profiles/meili/wipe`, `POST /api/search/profiles/meili/prune-unscored`.
- **They hold customers' keys:** `POST /api/backup-customers`, `POST /api/restore/customer`.
- **The job queue:** `USE /admin/queues`. Its own guard (`requireOwnerOrAdmin`) still refuses a direct-local caller, so only the owner's session reaches it.

### Decision 4. The words that send a caller to one of these routes

An operation's description or refusal that sends its caller to one of these routes (such as `graph mark-field`'s to `POST /api/normalize/generate-property-tree`) says that only the owner can call it.

## Consequences

- An agent's admin key writes the concept graph only through the operations, where the guard holds it. It no longer runs code, controls services, signs through these routes, wipes, or reads customers' keys.
- An admin signed in to the control panel's legacy pages gets 403 from these routes' buttons, with the words "Only the owner can do this."
- Five concept-graph routes have no operation that does the same write, so an admin can't make those changes: `fork-node`, `prune-superset-edges`, `skeleton`, `json`, and the goal and work-record routes.
- The owner and a direct-local caller see no change. On an instance run from a checkout with local trust on, every caller on the machine is local and passes (ADR 0100 Decision 3).
- **What changes.** `src/middleware/routeAccess.js` (72 entries), `src/middleware/auth.js` (the owner's-session check, exported), `src/api/neo4j/queryPost.js`, and the descriptions Decision 4 names. The route-walk suite and the route table's tests follow the table.
- **Protected paths.** Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changes. `firmware/install`'s handler is `src/api/firmware/installRoute.js`, and only its table entry changes.
- **Firmware reinstall required?** No.

## Out of scope

- The other routes that write, which stay open to admins: score and trust runs and their configs other than the three shell-sourced ones, negentropy syncs and presets, the router's config, Meilisearch's backfill, load and resync, settings, customers' records, `scheduled-tasks/delete`, `restore/upload`, `io/exports`, `io/imports/upload` and the `tapestry-key` derive routes.
- Quoting the values the three config routes write. They are owner-only now, and the owner's own values are not escaped either.
- `GET` routes that act (`GET /api/personalized-pagerank`, `GET .../precompute-whitelist-maps`): they stay as they are, apart from `GET /api/systemd-services`.
- `io/imports/:tempId/execute` imports events with `strfry import --no-verify`. Owner-only now; the import still trusts what the owner uploads.
- `delete-customer`, which answers 401 to everyone.
