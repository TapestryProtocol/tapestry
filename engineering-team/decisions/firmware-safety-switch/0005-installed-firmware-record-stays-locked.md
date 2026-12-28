# ADR 0005: The installed-firmware record stays locked with firmware safety on or off

**Status:** Proposed (maintainers accept this record in a change of its own; merging the PR that adds it does not accept it)
**Date:** 2026-12-23

## Context

Each Tapestry instance stores a record of its installed firmware at the reserved address `39999:<assistant>:installed-firmware` (`listAddress()` in `src/lib/installedFirmware.js`). `lifecycle seed-firmware`, the firmware install route, the `installed-firmware-list` migration, and `lifecycle restore` write that node. Every firmware guard in the catalog reads that record to decide which concepts, nodes, memberships, and set links belong to firmware.

Because the installed-firmware list records the nodes that firmware installation put into the graph, the record node itself is not listed inside its own `graph.nodes` entries: the list says what the install put in, and this node is the list.

## Decision

1. **The installed-firmware record is identified by its address, never by reading its own list.**
   `isInstalledRecord(address)` in `src/lib/installedFirmware.js` returns `true` when `address === listAddress()` and `firmwareState() !== 'none'`. `installed()`, `firmwareNodeAddresses()`, and `isFirmwareNode()` remain unchanged so they continue to report exactly the nodes recorded by the install. `isFirmwareOwn()` in `src/operations/catalog/graph/_concepts.js` includes `isInstalledRecord(address)` so `graph describe-node` reports `firmware: true` and `provenance.origin: 'firmware'`, and `graph list-misfits` groups the record under `firmware`.

2. **The installed-firmware record stays locked even when firmware safety is off.**
   It is the list that the other firmware locks read, so the owner's firmware safety switch does not open it: it changes only when firmware is installed.

3. **One refusal helper guards every graph write that can reach the record.**
   `installedRecordCode`, `installedRecordRefusal`, and `refuseInstalledRecord` in `src/operations/catalog/graph/_firmwareSafety.js` make the refusal, paired with the declared refusal `FIRMWARE_RECORD` (`firmware-record`, status `409`).
   - With firmware safety on, `graph update-node` and `graph delete-node` (including dry runs) answer `firmware-node`, and `graph remove-from-concept` and `graph move-element` answer `firmware-membership`.
   - With firmware safety off, those four answer `firmware-record` (`409`).
   - `graph add-to-concept` answers `firmware-record` (`409`) with safety on or off.
   - The refusal message is `"This node is the record of the firmware installed here. It changes only when firmware is installed."` It never appends `SAFETY_LINE` and never mentions the safety switch.
   - Each of the five operations calls `refuseInstalledRecord` before any check that follows the safety switch. The operation's own refusals that can answer before it (all leaving the graph unchanged) are listed here. The checks every graph write shares come before all of them: the caller, the form of the inputs, and `firmware-unlisted`, for a graph that holds firmware and no installed-firmware list.
     - `graph update-node`: `nothing-to-change`, `bad-name`, `bad-fields`, `not-installed`, and `unknown-node`.
     - `graph delete-node`: `not-installed` and `unknown-node`.
     - `graph move-element`: `same-set`, `not-installed`, and `unknown-node`.
     - `graph add-to-concept`: `not-installed`, `unknown-node`, `tag-node`, and `made-elsewhere` (from `M.theNode`).
     - `graph remove-from-concept`: `last-concept`, from the guard `node-has-a-concept`, which runs before `apply()`; then `not-installed`, `unknown-node`, `tag-node`, and `made-elsewhere` (from `M.theNode`). The guard gives no finding, so `apply()` answers, in each of these cases:
       - `node` names no node, or a tag, or a node another operation looks after (`made-elsewhere`).
       - `concept` names no concept header, or a concept with a reserved key (`word`, `graphContext`) or with no superset.
       - `set` names no node, or a node that is neither a set nor a superset, or one outside the concept's class thread.
       - `concept` is one whose elements another operation makes, and either the node is a concept header or the concept holds no words of its own (`atom`, `tapestry value`).
       - No link runs to the node from the concept, or from the set when one is given.
       - The node would stay an element of another concept that counts, one other than `word`, `graphContext`, `atom` and `tapestry value`.
   - Outside the operations list, `POST /api/normalize/save-element-json`, `POST /api/normalize/set-json-tag`, `POST /api/normalize/set-b-tag`, and `POST /api/property/generate-json-schema` read the same lock through `routeNodeLockRefusal` (`src/operations/catalog/graph/_firmwareSafety.js`, called via `src/lib/routeFirmwareLock.js`'s `refuseLockedNode` and `refuseLockedWrite`), checking both the named node and the landing address of the event about to be signed. `POST /api/tapestry-key/:key` and `POST /api/normalize/set-slug` are closed (410) under ADR 0006 and write nothing. `POST /api/normalize/set-json-tag` closes later, as ADR 0006 says.
   - `POST /api/dictionaries/concepts/edit` and `POST /api/dictionaries/concepts/resync` follow the owner's firmware safety switch for core concept headers (checking the landing address as well) and refuse the installed-firmware record with safety on or off. On an instance with firmware and no installed list, headers authored by another Assistant (which cannot be firmware's) remain editable and re-syncable.
   - Sharing routes (`POST /api/concept/:handle/self-declare`, `b-append`, and `b-defer`, and the same three under `/api/list-headers/my-assistant/:handle/`) are a stated exception to the firmware safety switch for core concept headers (`kind 39998`) only, because they only add or change a pointer to another concept. Each route matches an event by its first `d` tag so only the pointer changes. For a node that isn't a header (`kind 39999` elements, schemas, and sets):
     - `self-declare`, `b-append`, and `b-defer` under `concept` lock firmware's own nodes behind the firmware safety switch, and refuse the installed-firmware record with safety on or off. With firmware and no installed list, they refuse every such node under the owner's Assistant, ordinary ones too, with safety on or off: the record's address as above, any other with `firmware-unlisted`.
     - The three under `my-assistant` refuse every such node (`400`), firmware's or ordinary, with safety on or off.

4. **Read predictors and `rules repair` match the write lock.**
   - `graph describe-section` reads `FS.installedRecordCode(facts.uuid, 'firmware-node')` for both `fields` and `rename`.
   - `src/operations/catalog/graph/_locks.js` (shared by `graph list-elements` and `graph list-element-moves`) and `src/operations/catalog/graph/list-element-moves.js` both select the record's code through `FS.installedRecordCode(facts.uuid, M.FIRMWARE_MEMBERSHIP.code, { locked })`, returning `firmware-membership` with safety on and `firmware-record` with safety off. For `removeRefused`, `lockReasons` checks `tag-node` / `made-elsewhere` from `M.theNode`, then `last-concept` when the `node-has-a-concept` guard runs ahead of `apply()` (for example, on the seeded `graph` concept), and then the installed-firmware record (for example, on `word`, where the guard skips `reserved-key`). A listing by `set` names no concept, so there `last-concept` comes first when the guard runs for at least one of the concepts that reach the set. For `moveRefused`, the record check runs first (matching `graph move-element`).
   - `src/operations/rules/word-types-hold-concept-keys.js` (`choiceFor`) leaves the installed-firmware record untouched with a choice explaining why, with safety on or off.

## Modularity and Cost

- **Replaceability:** `isInstalledRecord(address)` in `src/lib/installedFirmware.js` is the single predicate for identifying the record; replacing how the record is located requires changing only `listAddress()` / `isInstalledRecord()`. `installedRecordCode` / `installedRecordRefusal` / `refuseInstalledRecord` in `src/operations/catalog/graph/_firmwareSafety.js` hold the single refusal policy; changing the code or words requires editing one module.
- **Cost:** One in-memory string comparison against `listAddress()` and one `firmwareState()` read per operation call; zero additional database reads or writes.

## Consequences

- `lifecycle seed-firmware`, the firmware install route, the `installed-firmware-list` migration, and `lifecycle restore` continue to write the record without passing through the graph element writes.
- Other firmware nodes continue to follow the owner's firmware safety switch unchanged.
- `graph describe-node` reports `firmware: true` and `origin: 'firmware'` for the record, and `graph list-misfits` counts and lists it under `firmware` rather than top-level elements.

## Amendment 1 (2026-12-25, Proposed) — whole-graph wipe via `POST /api/neo4j/wipe`

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept a decision record in a change of its own.

A whole-graph wipe through `POST /api/neo4j/wipe` also removes the installed-firmware record:

- It is allowed only for the owner's session or a direct-local caller (never an admin), and only while firmware safety is off (409 otherwise).
- It takes no query and no options, deletes every node and relationship (including the installed-firmware record) in one transaction through `src/operations/graph.js`'s `writeTransaction`, and returns the deleted node count.
- It calls `installedFirmware.invalidate()` when it finishes, whether it succeeded, failed, or ended `outcome-unknown`.
