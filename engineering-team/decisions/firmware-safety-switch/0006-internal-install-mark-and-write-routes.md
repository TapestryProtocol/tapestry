# ADR 0006: Per-call internal install mark and firmware locks on write routes

**Status:** Proposed (maintainers accept this record in a change of its own; merging the PR that adds it does not accept it)
**Date:** 2026-12-23

## Context

`POST /api/firmware/install` runs the two-pass firmware installer (`src/firmware/install.js`) in-process by calling older Express routes through `createInternalBridge(app)`. Those routes also accept requests outside an install and must enforce the firmware safety switch and the installed-firmware record lock.

A module-wide flag (such as `_internalMode` or `src/firmware/inFlight.js`) cannot separate the install's own in-process route calls from an outside HTTP request arriving at the same time, and request headers, body fields, query parameters, cookies, and session values do not identify an in-process install call.

## Decision

1. **Per-call in-memory install mark.**
   `src/lib/routeFirmwareLock.js` holds a private `WeakSet` (`INSTALL_REQUESTS`) keyed strictly by the Express request object's identity in process memory.
   - `markInstallRequest(req)` adds a single synthetic request object and returns an idempotent `unmark()` function.
   - `isInstallRequest(req)` returns `true` only while that exact request object is in `INSTALL_REQUESTS`. It never reads headers, body fields, query parameters, cookies, sessions, `_internalMode`, or `src/firmware/inFlight.js`.
   - Only `createInternalBridge(app)` in `src/firmware/install.js` (and `handleApplyEnumerations` when forwarding an already-marked install request to its internal `handleSaveSchema` helper) marks a synthetic request right before dispatch and calls `unmark()` as soon as the response settles or throws.
   - `handleFirmwareInstall` binds each install's bridge inside an `AsyncLocalStorage` store (`bridgeStore`) so two concurrent installs do not overwrite or clear each other's bridge.
   - Running `node src/firmware/install.js` directly from another process cannot carry the in-memory mark; when firmware safety is on (and `--dry-run` is not set), the CLI exits before its first write with a plain message pointing to `POST /api/firmware/install` and `lifecycle seed-firmware`. With firmware safety off, the CLI runs as before.

2. **Routes checking the mark and locks.**
   `POST /api/normalize/create-element`, `POST /api/normalize/create-concept`, `POST /api/normalize/save-schema`, `POST /api/strfry/publish`, `POST /api/neo4j/event-update`, `POST /api/io/imports/:tempId/execute`, and `POST /api/neo4j/query` all check the firmware lock through `src/lib/routeFirmwareLock.js` before writing, letting only requests carrying the in-memory install mark pass while firmware safety is on.
   - `POST /api/normalize/create-element` checks the landing address before signing or writing: the installed-firmware record is refused with safety on and off, firmware nodes follow the switch, and new ordinary elements (including inside firmware concepts) remain allowed.
   - `POST /api/normalize/create-concept` checks the header and all seven core node landing addresses before the first write, and `POST /api/normalize/save-schema` checks the concept header, JSON schema node (and landing address), and primary property node (and landing address) before writing; firmware concepts refuse with `firmware-concept` and firmware non-header nodes refuse with `firmware-node`.
   - `POST /api/strfry/publish` checks the landing address for assistant-authored replaceable events on both the server-signed (`signAs: 'assistant'`) and pre-signed (`signAs: 'client'`) paths before publishing to strfry, and refuses assistant-authored kind-5 deletions targeting firmware nodes (safety on) or the installed-firmware record (safety on and off) by address (`a` tag) or event id (`e` tag); ordinary events and other authors' events stay open.
   - `POST /api/neo4j/event-update` refuses locked addresses (including by event id when the event's landing address is locked) before writing to Neo4j. `POST /api/io/imports/:tempId/execute` checks each zip item before writing to strfry or Neo4j, skips locked items while importing ordinary items, enforces link and label locks in phases 2 and 3, and reports refused items and links with reasons.
   - Multi-node routes (`POST /api/normalize/json`, `POST /api/normalize/skeleton`, `POST /api/normalize/generate-property-tree`, `POST /api/normalize/create-property`, and `POST /api/normalize/add-node-as-element`) derive their planned targets from the same plans and `ORDER BY t.uuid` tag queries used by signing and writing, and refuse with zero writes if any target (including properties joined into the tree during `generate-property-tree`) is locked. `POST /api/normalize/add-to-set` follows `graph add-to-concept`: it always refuses the installed-firmware record (as item or set) and unlisted or unread firmware, refuses `tag-node` and `made-elsewhere` items, allows ordinary items into firmware-made sets, and skips re-signing a firmware item while firmware safety is on. `POST /api/normalize/prune-superset-edges` simulates sequential pruning before checking all links to delete so mutual loops keep one edge while locked links cause zero writes. `POST /api/normalize/create-set` enforces node, record, and link locks. `POST /api/normalize/apply-enumerations` pre-checks each edge's source, link, target header, schema (and landing address), and primary property (and landing address) before the first write. `POST /api/normalize/wire-implicit-elements` simulates the multi-concept wire and prune pass before the first write so any link made redundant by an earlier concept is checked upfront, while marked firmware installs skip that pre-check and run the unchanged pass.
   - Relationship, fork, reconcile, and primary-property migration routes (`POST /api/normalize/add-relationship`, `POST /api/normalize/delete-relationship`, `POST /api/normalize/fork-node`, `POST /api/normalize/reconcile-primary-property`, and `POST /api/normalize/migrate-primary-property-ztags`) enforce the same firmware node, landing-address, and link locks before the first write (`fork-node` checks the source node, the edited landing address after `editTags`/`addTags`/`removeTags`, and all swappable links; `migrate-primary-property-ztags` pre-checks all matching primary properties before signing any event; `reconcile-primary-property` reads tags in `ORDER BY t.uuid` order matching `regenerateJson`).
   - Superseded write routes (`POST /api/normalize/enumerate` → `graph enumerate`, `POST /api/normalize/link-concepts` → `graph link-set`, `POST /api/normalize/add-subset` → `graph create-set`, `POST /api/normalize/set-json-tag` → `graph update-node`, `POST /api/normalize/set-slug` → `graph update-concept`, and `POST /api/tapestry-key/:key` → `graph update-node` and cache derive) are closed and answer `410` naming their replacement while writing nothing; (`GET /api/tapestry-key/:key` stays open, and `GET /api/normalize/node-primitives` answers `operations: []` now that `add-subset` is closed).

3. **Raw queries on `POST /api/neo4j/query`.**
   Arbitrary Cypher cannot be inspected node by node, so `POST /api/neo4j/query` refuses queries matching its `WRITE_KEYWORDS` check whenever firmware safety is on and the request does not carry the internal install mark; reads remain unchanged.

## Modularity and Cost

- **Replaceability:** `markInstallRequest` and `isInstallRequest` in `src/lib/routeFirmwareLock.js` are the single implementation of the mark, and every route lock checks them in one module. Replacing the older install route with `lifecycle seed-firmware` removes `createInternalBridge` and the `WeakSet` cleanly without touching individual routes' lock semantics.
- **Cost:** One `WeakSet` lookup per write request; zero extra network or database calls on marked install requests or non-replaceable events.

## Consequences

- `POST /api/firmware/install` runs end to end with firmware safety on across empty, installed, edited (`undoFirmwareEdits` and `keepFirmwareEdits`), and unlisted graphs while concurrent outside requests to these routes meet the lock.
- Running `node src/firmware/install.js` from a separate process requires turning firmware safety off or using `POST /api/firmware/install` / `lifecycle seed-firmware`.
