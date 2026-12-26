# ADR 0008: Phase 2 writes gate over HTTP in the MCP server

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
**Date:** 2026-12-22
**Story:** `engineering-team/stories/mcp-server/8-mcp-server-http-writes-phase-2-gate.md`

## Context

Proposed ADR `mcp-server/0007` enabled opt-in additive phase-1 writes over HTTP (`graph create-element` without `tolerate`, `graph add-relationship`, `graph create-concept`), leaving phase-2 writes (`graph update-node`, `graph add-to-concept`, `graph add-property`, `graph update-property`) refused at startup.

Unlike phase 1, phase-2 writes change existing nodes, concept memberships, and concept schemas. Enabling phase 2 over HTTP requires:

1. A separate off-by-default server setting (`TAPESTRY_MCP_HTTP_PHASE_2=on`) so turning on phase 1 never turns on phase 2.
2. Separate plain-language user approval (`mcp:write:phase-2`) warning that the assistant may change existing notes, with no silent upgrade for reading or phase-1 grants.
3. Automated gate tests verifying all five phase-2 gate criteria:
   - Gate 1: every phase-2 write keeps the earlier value (`was`) and each of the four writes can be restored from its change record.
   - Gate 2: every write names assistant, approval, and time in the owner-readable audit log (`changeId` linked to `graph history`).
   - Gate 3: phase 2 is approved separately from phase 1 on a plain-language screen saying it may change notes, and a phase-1 grant never gains phase 2 without a new approval.
   - Gate 4: revoking stops phase-2 writes at once, with a per-grant write rate limit.
   - Gate 5: firmware's own core, firmware-made sets, and the installed-firmware record stay locked over HTTP in both phases regardless of the instance's firmware safety switch, HTTP writes pause while a firmware install is running, additions beside the core stay allowed and restorable from their change records, and `tolerate` is refused on HTTP writes.

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### 1. Server activation switch for HTTP phase 2

- **Option 1A (chosen):** Require BOTH `TAPESTRY_MCP_WRITES=phase-2` AND a dedicated off-by-default switch `TAPESTRY_MCP_HTTP_PHASE_2=on` (default `off`/unset) to start HTTP mode with phase 2. Setting `TAPESTRY_MCP_WRITES=phase-2` alone over HTTP continues to stop the server at startup (exit 2), and setting `TAPESTRY_MCP_HTTP_PHASE_2=on` with `TAPESTRY_MCP_WRITES` set to `off` or `phase-1` stops at startup rather than silently enabling writes.
- **Option 1B:** Allow `TAPESTRY_MCP_WRITES=phase-2` alone over HTTP. Rejected because phase 2 needs an explicit second gate distinct from `phase-1`, and existing startup checks pin that `TAPESTRY_MCP_WRITES=phase-2` alone stays refused over HTTP.

### 2. Per-grant phase-2 approval and scope hierarchy

- **Option 2A (chosen):** Advertise `mcp:write:phase-2` in PRM and AS metadata only when HTTP phase 2 is enabled. On the consent screen, present reading as base access, an unchecked phase-1 checkbox (`#allow-writes`), and a separate unchecked phase-2 checkbox (`#allow-phase-2`) in plain language warning that it may change existing notes. Bind `approved_writes` (`'off'`, `'phase-1'`, or `'phase-2'`) and exact plain-language `contentByMode[mode]` inside the signed NIP-98 approval. Enforce `serverPolicy ∩ grantWrites ∩ tokenScopes` on `initialize`, `tools/list`, and `tools/call`:
  - `off` grant -> reads only;
  - `phase-1` grant -> reads + 3 phase-1 writes (never phase-2 writes, cannot widen on refresh);
  - `phase-2` grant -> reads + 3 phase-1 writes + 4 phase-2 writes (may narrow to `phase-1` or read-only on refresh).

### 3. Input restrictions, Gate 1 restore paths, and Gate 5 firmware boundaries

- **Definition of "the core":** Every node named by the installed-firmware record (`39999:<assistant>:installed-firmware`) regardless of author, those nodes' own fields and sections, firmware-made sets, the links firmware made, and the installed-firmware record and its tag nodes.
- **Adding beside the core (allowed):** Over HTTP, an assistant may add beside the core without rewriting anything of firmware's own:
  - an owner's section kept beside a firmware node (`tapestryOwnSections`) via `graph add-to-concept` and edits to that owner section beside a firmware element via `graph update-node`;
  - a new element in an owner concept, in an owner-made set, or in a firmware concept outside firmware's own sets via `graph create-element`;
  - a link of a new declared, non-reserved type between two firmware nodes or between an owner node and a firmware node via `graph add-relationship`;
  - an owner's own note placed into a firmware concept (outside firmware's own sets), a firmware element or firmware concept header placed into another concept with a section kept beside it, or a firmware element placed into an owner-made set anywhere (including inside that element's own firmware concept) via `graph add-to-concept`.
  - Leaving `set` out on `graph create-element` or `graph add-to-concept` against a firmware concept places the new element or note into the concept's superset and adds only a link, leaving every firmware node unchanged. Naming that superset as `set` is refused (`firmware-locked`), like every set that firmware made.
  - Who made the set decides: a set firmware made is closed over HTTP, and a set the owner made is open wherever it sits.
  - Each addition beside the core is recorded in the write audit log with its instance `changeId` and can be restored from its change record. Editing a section beside a firmware concept header remains refused.
- **Firmware lock over HTTP (`clients/mcp/src/firmware-guard.js`, `clients/mcp/src/mapping.js`, and `src/lib/installedFirmware.js`):** When the instance's installed-firmware state is `listed`, `isFirmwareNode` treats the installed-firmware record's list as the authority for every address it names regardless of author. Over HTTP, in both write phases, the MCP server first checks every provided write input against the JSON type declared in the instance's live operations list (`findInvalidInputTypes`; undeclared input types default to plain text, and any mismatch is refused locally with `invalid-input-type` before the guard runs, within ADR `0007`'s refused-input audit bound) and refuses any undeclared input name (`unknown-input`) while building inputs on a null-prototype object (`toOperationInputs`). It then keeps firmware's own core, firmware-made sets, and the installed-firmware record and its tag nodes locked regardless of the instance's firmware safety switch (the instance switch is for the owner's own direct work). Before forwarding any HTTP write, `createHttpFirmwareGuard` checks an explicit allowlist of the seven HTTP write operations (`KNOWN_HTTP_WRITES`; any write without a rule is refused `firmware-check-unavailable`), independently refuses any non-text key input (`invalid-input-type`), inspects targets through the instance's live read operations (`graph describe-node` with `view: 'full'` and `graph describe-concept`), reads `GET /api/deploy-safety/status`, and then after the caller-role check reads `GET /api/deploy-safety/status` again via `checkNoFirmwareInstall` as the server's final check right before writing the pending audit line and sending the write.
  - **Failing closed:** Missing read operations, thrown errors, non-JSON answers, HTTP errors (other than 404 codes declared in the read operation's `refusals` list), missing or non-boolean `firmware` fields, missing node `address`, `partOf`, or `fields` (or unreadable `fields.letter` on a firmware node), empty or unfamiliar `partOf` entries on `graph update-property`, unreadable or truncated incoming `HAS_TAG` links on `NostrEventTag` nodes in `graph add-relationship`, missing concept `key`, non-text key inputs, and unreadable deploy-safety status on either read all refuse the write locally (`firmware-check-unavailable` or `invalid-input-type`) without sending a write to the instance.
  - **Refused targets (`firmware-locked`):**
    - any write targeting the installed-firmware record (identified by its reserved address `39999:<64-hex>:installed-firmware`), and any `graph add-relationship` targeting a tag node whose incoming `HAS_TAG` link belongs to that record;
    - any addition into a set made by firmware (`graph create-element` or `graph add-to-concept` with a `set` whose node reports `firmware: true`);
    - renaming a firmware node (`graph update-node` with `name`), editing a firmware node's own section, or editing any structural firmware node (concept header, superset, set, property, core node, or firmware set-link node);
    - adding a property to a firmware concept or under a firmware property (`graph add-property`), or updating a firmware property, a property with truncated owners (`partOfMore`), or a property owned by a firmware concept (`graph update-property`);
    - targeting a firmware set-link node in `graph add-to-concept`, or adding a section whose key matches a section already held in firmware's own JSON without an owner-made set on an existing membership.
  - **Install in progress (`firmware-install-running`):** The server checks `GET /api/deploy-safety/status` at the end of `checkWrite` and reads it again through `checkNoFirmwareInstall` after the caller-role check as its last step right before sending a write. Whenever `firmware.installCount > 0`, every HTTP write is refused with `code: 'firmware-install-running'` and a plain sentence saying firmware is being installed and to try again in a moment; writes are not queued. An install that starts after that final read is not covered by this HTTP server.
  - **A new list counts from the next operation (Proposed with this record; merging the pull request doesn't accept it):** Each instance operation the guard reads through, and each write it sends, first checks that the installed-firmware list it judges by is the one in the graph (ADR `graph-operations-first-slice/0080`, Amendment 1). So the first HTTP write after `lifecycle seed-firmware`, `lifecycle restore` or `lifecycle migrate` ends is judged by the list that command left, though each command runs in a process of its own. The instance's older write routes read the current list as well (ADR `graph-operations-first-slice/0112`, Amendment 1).
  - The stdio server stays unchanged (aside from refusing undeclared input names in `toOperationInputs`).
- **Input restrictions (`HTTP_PHASE_2_DISALLOWED_INPUTS`):**
  - Refuse `tolerate` over HTTP on `graph update-node` and `graph add-to-concept`, as well as on `graph create-element` (`code: 'input-not-allowed'`, omitted from `inputSchema`, refused locally before reaching the instance). Without `tolerate`, schema-breaking values are refused by the instance. Named as a limit that can be opened later; stdio remains unchanged.
  - Refuse `acceptBreaking` on `graph update-node` (`code: 'input-not-allowed'`, omitted from `inputSchema`).
  - Refuse `ruling` on all seven HTTP write tools (named limit that can be opened later; stdio remains unchanged).
- **Gate 1 restore paths from `was` records:**
  - `graph update-node` (`node-renamed`, `field-changed` with `was`/`now`): restored directly from `was` via `graph update-node` (restoring changed fields without disturbing later changes to other fields).
  - `graph update-property` (`property-changed` with `was: { schema, required }`): restored directly from `was` via `graph update-property` (restoring the changed attributes while preserving later changes to other attributes).
  - `graph add-to-concept` (`membership-added` naming `concept`, `field-changed` on `word.wordTypes` with `was`/`now`): restored from the recorded `concept` and `node` via the instance's `graph remove-from-concept` (an admin/owner CLI operation; never offered over MCP because deletes/removals are permanently excluded), leaving subsequent edits to other concepts intact.
  - `graph add-property` (`property-added` naming the added property's `tapestryKey` in `node`, plus `schema-changed` with prior JSON Schema in `was`): restored selectively via the instance's `graph remove-property` using the recorded property key (an admin/owner CLI operation; never offered over MCP), which removes only that property and preserves properties added afterwards. (`graph set-schema` with `schema-changed.was` replaces the entire schema and is not used when later properties must be kept.)
  - No single-change undo operation exists in the instance catalog yet; `lifecycle restore` restores a whole backup. Automated Gate 1 demonstrates making a second change after each of the four writes, restoring the first from its recorded change entry, and verifying the second survives.

## Decision

We adopt **Options 1A, 2A, and 3**:

1. **`clients/mcp/src/phases.js`, `config.js`:** Keep `HTTP_WRITE_PHASES['phase-2']` (HTTP phase 1 + `graph update-node`, `graph add-to-concept`, `graph add-property`, `graph update-property`), `HTTP_PHASE_2_DISALLOWED_INPUTS` (`tolerate` on `graph create-element`, `graph update-node`, and `graph add-to-concept`; `acceptBreaking` on `graph update-node`; `ruling` on all seven HTTP write tools), and `resolveHttpPhase2Flag(env.TAPESTRY_MCP_HTTP_PHASE_2)` (default `off`).
2. **`clients/mcp/src/firmware-guard.js`, `server.js`, `http.js`, `src/lib/installedFirmware.js`:** Enforce the HTTP-only firmware lock through the isolated `FIRMWARE_GUARD_METHODS` (`checkWrite`, `checkNoFirmwareInstall`) seam backed by live instance read operations, with the installed-firmware record as authority for `isFirmwareNode` in `listed` state, recording refusals in the write audit log and sending zero write requests to the instance.
3. **`clients/mcp/src/oauth/metadata.js`, `consent.js`, `router.js`, `tokens.js`, `grants.js`:** Support `mcp:write:phase-2` and `'phase-2'` approvals cleanly alongside `'off'` and `'phase-1'`, with separate unchecked consent checkboxes in plain words and strict per-grant enforcement + write audit + per-grant write rate limits.
4. **`test/mcp-server-http.test.js`:** Pin `P2_OFF`, `GATE1` through `GATE5` (verifying firmware lock, installed-firmware record and record-tag lock, firmware-made set and superset refusal, owner-made set allowance, non-text key input refusals across both phases and safety states, whole-core before/after comparison, restoring from change records, `tolerate` refusal over HTTP, and unchanged stdio behavior), and `FG1` through `FG12` (unknown-write refusal and phase coverage, fail-closed edge checks and isolated protections including empty/unfamiliar `partOf`, record tag nodes, throwing/empty guard, 409 not-found, and `view: 'full'`, refusal audit with bounded pre-rate-limit and rate-limit logging and 500-approval cap, install-in-progress pause across all seven writes including mid-role-check install starts and final install-read ordering, declared input-type validation before the guard runs, a direct lock check in `test/operations/graph/mcp-firmware-lock-every-node.test.js` over every node named by the installed-firmware record using real read answers, a live HTTP sweep in `FG6` over a runtime-picked sample of those nodes with full-record setup checks and whole-core before/after comparison plus an opt-in full HTTP sweep over every named node behind `TAPESTRY_MCP_FULL_FIRMWARE_SWEEP=1`, undeclared input refusal including `__proto__` on a null-prototype object and for only the call of a batch that holds it, slow-pipe `writes list` output, ADR `0008` superset documentation, the installed-firmware reader renewing its list when the `lifecycle seed-firmware` operation, `POST /api/firmware/install`, or the `installed-firmware-list` migration finishes or throws after its commit, and the first write after `lifecycle seed-firmware`, `lifecycle restore` or `lifecycle migrate`, each run in a process of its own beside the instance's server, answering `firmware-locked` for a node the new list names).

## Decisions for the owner

- **Activation rule:** Keep `TAPESTRY_MCP_HTTP_PHASE_2=off` by default on `staging` until the maintainers accept this record and backups exist before phase 2 touches a real person's notes.

## Consequences

- **What this enables:** Phase 2 over HTTP is implemented behind an explicit off-by-default setting, enforces the HTTP-only firmware lock regardless of instance firmware safety, keeps additions beside the core working and restorable, and refuses `tolerate` on HTTP writes.
- **What this constrains:** Default HTTP deployments remain read-only (`off`), phase-1 deployments never expose phase-2 tools, and `TAPESTRY_MCP_WRITES=phase-2` without `TAPESTRY_MCP_HTTP_PHASE_2=on` still stops at startup.
- **New debt and stopgaps:**
  - **Stopgap — two-switch activation (`TAPESTRY_MCP_WRITES=phase-2` + `TAPESTRY_MCP_HTTP_PHASE_2=on`):** Keeps phase 2 explicitly gated until accepted; can be collapsed once phase 2 graduates.
  - **Stopgap — owner CLI restore for `add-to-concept` and `add-property`:** Until the instance adds a dedicated single-change undo operation, restoring those two writes uses `graph remove-from-concept` and `graph remove-property` driven from the `GraphChange` record.
  - **Stopgap — MCP-side HTTP firmware guard (`firmware-guard.js`) and client-side `acceptBreaking` / `tolerate` / `ruling` refusal:** Isolated in `firmware-guard.js` and `phases.js` so each can be replaced or opened alone if the instance later enforces per-caller firmware and write policies directly.
- **Firmware reinstall required?** No.
