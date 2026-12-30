# ADR 0001: The MCP server — a thin client made from the instance's list of operations

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
**Date:** 2026-12-19
**Story:** `engineering-team/stories/mcp-server/1-mcp-server-reads.md`

## Context

Decision D14 ([docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md](../../../docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md)) defines two
thin clients over `/api/tapestry/`: the external CLI (`clients/cli`, ADR `graph-operations-foundation/0006`) and an MCP
server built the same way. ADR 0006 structured `clients/cli` as a library with a thin `bin` so the MCP server can reuse
its identity, sign-in, operations-list and call code directly.

Key facts from the repository today:

1. **Operations list.** `GET /api/tapestry/operations` returns `{ success: true, data: { caller, operations, problems } }`.
   Each operation entry carries `group`, `name`, `summary`, `description`, `kind` (`read` or `write`), `access`
   (`owner-and-admins` or `owner-only`), `method`, `route`, `command`, `inputs`, `result`, `refusals`, and (for write-path
   operations) `guards` and `repeatKey`. The catalog currently declares 87 operations (graph 69, rules 4, import 2,
   export 2, lifecycle 10): 48 reads and 39 writes; 6 are `owner-only` and 81 are `owner-and-admins`.
2. **No read-only role on the instance.** `callerOf` in `src/operations/http.js` recognizes `local`, `owner`, `admin`
   and `signed-in`. Every admin key can call all 81 `owner-and-admins` reads and writes.
3. **CLI library boundary.** `clients/cli` is CommonJS (Node `>=20`) with `ajv` 8.18.0 and `nostr-tools` 2.10.4. Its
   modules export `operations.js` (`fetchList`, `listFor`, `callOperation`, `queryOf`, `bodyOf`, `pages`), `signin.js`
   (`signIn`, `authed`, `signOut`, `isSignInRefusal`, `isNotAllowed`), `instance.js`, `identity.js` and `errors.js`.
   The run-context helper `context(io, env, home, g)` in `clients/cli/src/main.js` is not yet exported.
   `signin.authed` sets `ctx.signedInAgain = true` on a 401 retry to cap retries at one per CLI run; a long-lived
   server must pass a fresh shallow copy of `ctx` per request so subsequent calls after a later session expiry can still
   re-sign-in once.
4. **Skills layer.** `clients/cli/skill/SKILL.md` contains the canonical jobs table under `## The operations, by job`,
   held to the loaded catalog by `test/operations/help-matches-answers.test.js` (HM23).
5. **CI and Docker image.** `.github/workflows/test.yml` runs `npm ci` at the root and then `npm test` in six parts on
   Node 22. The `Dockerfile` runs `npm install` at the root (including `devDependencies`), so adding packages to root
   `package.json` enlarges every Tapestry instance image. `.dockerignore` already excludes `clients/`.
6. **MCP TypeScript SDK v2.** `@modelcontextprotocol/server` 2.6.0 and `@modelcontextprotocol/client` 2.6.0 are the
   current stable v2 line (Node `>=20`, ESM-first, implementing MCP up to revision 2026-07-28; v1 `@modelcontextprotocol/sdk`
   is maintenance-only and stops at 2025-11-25).

**Orientation.** This story changes no concept in the Concept Graph, so no concept handle is touched.

## Options considered

### 1. Protocol layer: Official MCP TypeScript SDK v2 vs hand-written JSON-RPC server

- **Option 1A — Official MCP TypeScript SDK v2 (`@modelcontextprotocol/server` 2.6.0, `@modelcontextprotocol/client` 2.6.0 for tests).**
  - *Pros:* Conforms to MCP 2025-era and 2026-07-28 wire framing, capability negotiation, error codes and transports
    (`serveStdio` / `StdioServerTransport` in Story 1, `createMcpHandler` Streamable HTTP in Story 3). Avoids
    maintaining custom JSON-RPC framing, protocol negotiation and SSE/Streamable HTTP state machines.
  - *Cons:* Introduces a third-party dependency tree (`@modelcontextprotocol/server`, `@modelcontextprotocol/core`,
    `zod`) inside `clients/mcp/`.
- **Option 1B — Hand-written JSON-RPC 2.0 server over stdio with zero new dependencies.**
  - *Pros:* No packages to install in CI or locally.
  - *Cons:* Must hand-implement protocol version negotiation, cancellation, error framing, and later full Streamable
    HTTP session/streaming framing in Story 3. High protocol-drift risk against real hosts.

### 2. How the MCP server's dependencies reach CI

- **Option 2A — Pin `@modelcontextprotocol/server` and `@modelcontextprotocol/client` in root `devDependencies`.**
  - *Pros:* Root `npm ci` installs everything in one command; `.github/workflows/test.yml` stays unchanged.
  - *Cons:* The `Dockerfile` runs `npm install` at the root with `devDependencies` included, so every Tapestry instance
    container image would bundle the MCP server and client SDKs despite `.dockerignore` excluding `clients/`.
- **Option 2B — One `npm ci` step in `clients/mcp` inside `.github/workflows/test.yml` before `npm test` (default).**
  - *Pros:* Root `package.json`, root `package-lock.json` and every instance Docker image stay completely untouched.
    `clients/mcp/` owns its exact pins and its own `package-lock.json`, mirroring `clients/cli/`.
  - *Cons:* Adds one step to `.github/workflows/test.yml` (a harness path, requiring a `CHANGELOG.md` row) and requires
    contributors running `test/mcp-server.test.js` locally to run `cd clients/mcp && npm ci` once.
- **Option 2C — No SDK (Option 1B above).**
  - Rejected for the reasons in Option 1B.

### 3. Module format for `clients/mcp/`: ESM vs CommonJS

- **Option 3A — ESM (`"type": "module"`) in `clients/mcp/`, loading CommonJS `clients/cli` via `createRequire`.**
  - *Pros:* Matches the ESM-first design of MCP SDK v2 and its subpath exports (`@modelcontextprotocol/server/stdio`,
    `@modelcontextprotocol/client/stdio`), while leaving `clients/cli` untouched as CommonJS.
  - *Cons:* CommonJS gate suites under `test/` load ESM test helpers or client SDK packages via dynamic `import()` /
    `createRequire`.
- **Option 3B — CommonJS in `clients/mcp/`.**
  - *Pros:* Uniform with `clients/cli` and `src/`.
  - *Cons:* Works against the SDK's primary ESM target and complicates future ESM-only adapters.

### 4. Read-only filter and list-refresh strategy

- **Read-only filter (stopgap):**
  - *Option 4A — Client-side filter in `clients/mcp/src/mapping.js`, documented as a stopgap until the instance adds a
    read-only role (Story 4).* Allows shipping read-only MCP access immediately without altering instance auth or
    rolling brain images.
  - *Option 4B — Block MCP until an instance read-only role is built and deployed.* Delays local read-only MCP behind
    an instance schema/auth change that needs separate review.
- **Operations list refresh:**
  - *Option 4C — Read once on client connect (for initial tool map and `instructions`), and re-read on subsequent
    `tools/list` requests.* Keeps startup + first `tools/list` to a single HTTP fetch, ensures `initialize`
    `instructions` reflects the live catalog, and picks up catalog changes whenever a client re-lists tools without
    adding an extra HTTP round-trip to every `tools/call`.
  - *Option 4D — Read on every `tools/call`.* Doubles HTTP traffic and latency for every tool invocation.
  - *Option 4E — Read once at process start and never refresh.* Misses operations added to an instance during a
    long-lived session.

## Decision

We chose **Options 1A, 2B (default), 3A, 4A (stopgap) and 4C**, and adopt the following eight binding design decisions
for the `mcp-server` epic:

1. **The server defines nothing.** Every tool comes from `GET /api/tapestry/operations` at run time. No operation name,
   route, input schema or graph rule is written into the server's code, except the filter tables for never-offered
   operations (Decision 6) and write phases (Story 2), which name operations solely to filter them.
2. **No copied code.** `clients/mcp/` imports `clients/cli/src/` by relative path (`../../cli/src/...` via
   `createRequire(import.meta.url)`), never as a separate npm package and never copying identity, sign-in, session,
   listing or call logic. The single change in `clients/cli/` is exporting `context` from `clients/cli/src/main.js`
   (`module.exports = { main, context, BANNER }`). Each call to the CLI library passes a shallow copy
   `{ ...baseCtx, signedInAgain: false }` so long-lived server processes retain per-call 401 retry behavior without
   modifying `clients/cli/src/signin.js`.
3. **Three replaceable parts with narrow interfaces:**
   - **Client (`clients/mcp/src/client.js`):** wraps the CLI library behind `{ origin, identity, fetchOperations(), callOperation(op, inputs) }`. Imports nothing from the MCP SDK or any transport.
   - **Mapping (`clients/mcp/src/mapping.js`):** pure functions from `(operations, config)` to MCP tool definitions and
     `byName` lookup, from MCP tool call arguments to operation inputs, and from operation responses `{ status, json }`
     to MCP tool results (`content`, `isError`). Imports nothing from the CLI, the MCP SDK or any transport.
   - **Transport (`clients/mcp/src/stdio.js`, and later `src/http.js` in Story 3):** binds the transport-agnostic
     protocol core (`clients/mcp/src/server.js`) to stdio (`serveStdio` / `StdioServerTransport`). No transport imports
     another transport.
   To swap any part (or replace the whole server), a replacement implements the same narrow module interface — or, for
   a full rewrite, passes the external MCP contract suite (`test/mcp-server.test.js`) unmodified.
4. **Shared capabilities belong in the instance, never in the server.** The server holds no brain state, caches
   nothing beyond one run's operations list, and adds no graph logic. The read-only filter in `src/mapping.js` is the
   sole **stopgap**: it breaks D14's principle that the instance enforces access, and will be removed once the
   instance-side read-only role (Story 4) lands.
5. **The tests are the contract.** `test/mcp-server.test.js` drives `clients/mcp/bin/tapestry-mcp.js` as a child
   process through `@modelcontextprotocol/client` against throwaway `test/helpers/externalCliServer.js` instances (both
   the real catalog and fixture catalogs), asserting observable behavior at the MCP boundary rather than internal
   implementation details.
6. **Never offered, whatever the configuration:**
   - any operation whose list entry has `access === 'owner-only'`;
   - every operation in the `lifecycle` group (`group === 'lifecycle'`);
   - delete-like graph writes: `delete-concept`, `delete-node`, `delete-set`, `remove-from-concept`,
     `remove-property`, `remove-relationship`, `unlink-set`, `unenumerate`, `unmark-field`.
   In Story 1, all `write` operations are also excluded (`kind !== 'read'`). Calling any unoffered tool name is refused
   as an MCP tool error (`isError: true`, code `tool-not-offered`) before reaching the instance.
7. **Names, descriptions, schemas and hints.**
   - Tool name: `${op.group}_${op.name}` with any character outside `[A-Za-z0-9_]` replaced by `_` (so kebab-case
     operation names become snake_case, e.g., `graph list-concepts` → `graph_list_concepts`, `graph walk` →
     `graph_walk`). Every tool name across all 87 real operations is unique and at most 32 characters long. Collisions
     in a custom catalog raise a plain error rather than silently shadowing a tool.
   - Description: `op.summary`, followed by `\n\n${op.description}` when `op.description` is non-empty and differs from
     `op.summary`.
   - Input schema: one JSON Schema object `{ type: 'object', properties, required? }` built directly from `op.inputs`,
     preserving each input's `schema`, `description` and `required` flag, except for the generic read defaults in the
     2026-12-20 Amendment below (`view=lean` and page `limit=25`, disabled with `TAPESTRY_MCP_DEFAULTS=off`).
   - Annotations: `read` operations carry `{ readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }`.
     `write` operations (used in Story 2) derive `{ readOnlyHint: false, destructiveHint: true, idempotentHint: Array.isArray(op.repeatKey) && op.repeatKey.length > 0, openWorldHint: op.group === 'import' || op.group === 'export' }` solely from the list entry.
8. **Answers and errors.**
   - A successful response (`2xx` and `json.success !== false`, covering both `{ success: true, data }` and JSON file
     reads such as `export file`) returns `{ content: [{ type: 'text', text: JSON.stringify(r.json) }] }` (compact JSON).
   - A paged read returns its single page and `cursor` verbatim; the server never follows cursors on its own.
   - Declared refusals (matching both HTTP status and `code` in the operation's `refusals`, excluding HTTP `500` `failed`)
     return `{ isError: true, content: [{ type: 'text', text }] }` carrying the instance's JSON answer. A read answered
     `401` or `403` with a JSON object whose `code` is missing, empty or `null`, when the operation declares
     `sign-in-required` (`401`) or `not-allowed` (`403`), returns that `code` with a fixed plain sentence and zero upstream body text, sending the raw detail to `onError`
     (Proposed 2026-12-24 amendment below). Any other undeclared read error (including codeless `404`/`500` and `401`/`403`
     with an undeclared `code`) returns `code: 'failed'` with one plain unexpected-answer sentence while logging detail to
     `onError`. Writes follow ADR `0007`: codeless `401`/`403` responses remain `outcome-unknown` (never recorded as
     `refused`), and a redirect or a `413` is a refusal (`http-redirect`, `http-413`).
   - A read returns `code: 'call-failed'` with one fixed plain sentence when no answer arrives or the answer can't be read.
     An answer whose body isn't a JSON object can't be read, whatever its status, `401` and `403` included (Proposed
     2026-12-24 amendment below). The error's own message goes only to `onError`.

**Instructions generation (`clients/mcp/src/instructions.js`).** Generated at startup from
`clients/cli/skill/SKILL.md`: parses the markdown table under `## The operations, by job`, maps each `<group> <name>`
through `toolNameFor`, keeps only operations offered by this server, and puts before the table the bullets of the
skill's `## Answering` section, each `<group> <name>` in them named as its tool. The answering rules are the skill's text,
so the CLI's agents and the MCP server's read the same rules, and `clients/mcp` holds none of its own. A skill without
either heading stops the server at start, naming the heading.

**List-refresh choice (Option 4C).** When a client connects (at startup for stdio), the server fetches
`GET /api/tapestry/operations` once so the initial `initialize` response carries instructions built from the instance's
real list. The first `tools/list` returns that freshly loaded map; subsequent `tools/list` requests re-fetch the
instance's list and rebuild the tool map if it changed. If the instance is unreachable at startup (while local
configuration is valid), the server logs a warning to stderr, falls back to policy-filtered skill instructions, and
fetches on `tools/list` so transient startup races surface cleanly as MCP errors rather than silent crashes. Invalid
local configuration (missing instance, missing key, loose key permissions, invalid URL) exits non-zero immediately with
a plain message on stderr.

What is refreshed and what is not: the tool map follows the instance's list on every `tools/list` after the first, and
a `tools/call` is checked against the latest map, so a tool the instance has dropped is refused locally
(`tool-not-offered`) once the client has listed again (test L1). The instructions are built once per connection and are
not rebuilt. The server does not advertise `listChanged` and sends no `notifications/tools/list_changed`: over HTTP each
request gets a fresh server with no channel to notify on, so a client sees a changed list only when it lists again. A
client that lists once per session keeps the tools it first saw until it reconnects.

**Low-level `Server` with dynamic JSON Schema.** Because tool definitions come from the instance as JSON Schema at run
time rather than compile-time Zod schemas, `src/server.js` uses `@modelcontextprotocol/server`'s low-level `Server`
with `setRequestHandler('tools/list', ...)` and `setRequestHandler('tools/call', ...)` so raw JSON Schemas pass through
unchanged and the instance stays the only validator of inputs.

## Decisions for the owner

1. **How the server's dependencies reach CI** (Options considered, 2). Built as 2B: a second `npm ci` in `clients/mcp`
   in `.github/workflows/test.yml`. 2A (the SDK in the root `package.json`) would put it in every instance image; 2C
   (no SDK) would mean a hand-written protocol layer.
2. **Tool names are `<group>_<operation>`** (Decision 7). Once clients and prompts use them, a rename breaks them.
3. **Where the never-offered list lives** (Decision 6). Built in `clients/mcp/src/mapping.js`, matched by operation name
   for the delete-like writes, because a declaration says nothing about what a write removes. Story 4 proposes moving
   read-only into the instance; a field in the declaration would retire the hand list.
4. **List refresh without `listChanged`** (Option 4C, as above). A client sees a changed list when it lists again.

## Consequences

- **What this enables:**
  - Any MCP client on the same machine can read a Tapestry instance's concept graph through the guarded operations with
    zero duplicated operation definitions.
  - New read operations added to an instance appear as MCP tools immediately with no client release.
  - Story 2 (gated writes) and Story 3 (Streamable HTTP + OAuth) plug into the same mapping and client modules without
    touching stdio or `clients/cli`.
- **What this constrains:**
  - Contributors running `test/mcp-server.test.js` locally must run `cd clients/mcp && npm ci` once. The suite fails
    with a plain install instruction (never skips) if `clients/mcp/node_modules` is absent.
  - Every CI `stack-free-part` runner adds one `npm ci` in `clients/mcp` (~1–2 s).
  - Tool names follow `<group>_<operation>` with non-`[A-Za-z0-9_]` normalized to `_`, which becomes the external
    contract for MCP prompts and instructions.
- **New debt and stopgaps:**
  - **Stopgap — client-side read-only filter (`clients/mcp/src/mapping.js`):** The server filters out writes even
    though the underlying admin key can still call writes on the instance directly. **Replaced by:** Story 4
    (`stories/mcp-server/4-instance-read-only-role.md`), which enforces a read-only role inside `src/operations/http.js`
    so the instance itself omits writes from `GET /api/tapestry/operations` and refuses write calls with 403.
  - **Stopgap — client-side `lifecycle` and delete-like exclusions:** Until the instance exposes finer-grained
    operation access or capability scopes, the never-offered table in `src/mapping.js` keeps high-impact operations out
    of MCP clients.
- **Firmware reinstall required?** No: no concept definitions change.

## Implementation notes

**Changed files outside `clients/mcp/`:**

- `clients/cli/src/main.js` — export `context` beside `main` and `BANNER` (`module.exports = { main, context, BANNER };`). No behavior change to the CLI.
- `.github/workflows/test.yml` — add `- run: npm ci` with `working-directory: clients/mcp` between root `npm ci` and `npm test` (Option 2B).
- `engineering-team/CHANGELOG.md` — append a row in the same commit as `.github/workflows/test.yml` (harness-lint L10).
- `docs/STACK.md` — name `clients/mcp` beside `clients/cli` in Layer 3, update "The person or agent" so it no longer says the MCP server is unbuilt, update the operation count to 87 (graph 69, rules 4, import 2, export 2, lifecycle 10) and the "on staging today" line, keeping the "Other clients" line intact and leaving `### Firmware` untouched.
- `README.md` and `docs/QUICKSTART.md` — add a concise pointer to `clients/mcp` beside the `clients/cli` pointers in Agent Setup.

**New files in `clients/mcp/`:**

- `clients/mcp/package.json` — `tapestry-operations-mcp`, `private: true`, `license: "AGPL-3.0"`, `"type": "module"`, `engines.node: ">=20"`, `bin: { "tapestry-mcp": "bin/tapestry-mcp.js" }`, `dependencies: { "@modelcontextprotocol/server": "2.6.0" }`, `devDependencies: { "@modelcontextprotocol/client": "2.6.0" }`.
- `clients/mcp/package-lock.json` — generated by `npm install` of those exact pinned versions.
- `clients/mcp/bin/tapestry-mcp.js` — thin executable entry point (`#!/usr/bin/env node`), starts stdio server, logs errors only to stderr.
- `clients/mcp/src/config.js` — reads/validates env and CLI configuration via `clients/cli/src/main.js`'s `context` and `clients/cli/src/identity.js`'s `homeDir`.
- `clients/mcp/src/client.js` — thin adapter over `clients/cli/src/operations.js` (`fetchList`, `callOperation`) and `signin.js` (`isSignInRefusal`, `isNotAllowed`), using a fresh shallow copy of `ctx` per call.
- `clients/mcp/src/mapping.js` — pure functions: `NEVER_OFFERED_GROUPS`, `NEVER_OFFERED_DELETE_NAMES`, `isNeverOffered`, `isOperationOffered`, `toolNameFor`, `toToolDescription`, `toInputSchema`, `toAnnotations`, `mapOperationsToTools`, `toOperationInputs`, `formatOperationResult`, `formatToolError`.
- `clients/mcp/src/instructions.js` — `parseJobsTable`, `buildInstructions`, `loadSkillMarkdown`.
- `clients/mcp/src/server.js` — transport-agnostic MCP `Server` wiring (`createTapestryMcpServer`).
- `clients/mcp/src/stdio.js` — stdio transport wiring (`runStdioServer`).
- `clients/mcp/README.md` — overview, install from checkout, generic stdio client configuration and Claude Desktop example, configuration env vars, never-offered list, read-only stopgap note.

**For the Tester (Phase 3):**

- `engineering-team/stories/mcp-server/1-mcp-server-reads.test-plan.md` — full coverage map of AC1–AC7 and edge cases.
- `test/mcp-server.test.js` — new top-level suite registered in `test/registry.js` right after `external-cli.test.js`. Uses `test/helpers/externalCliServer.js` (real catalog and fixture catalogs) and spawns `clients/mcp/bin/tapestry-mcp.js` driven by `@modelcontextprotocol/client` (`Client`, `StdioClientTransport`). Fails plainly (never skips) when `clients/mcp/node_modules` is missing. Covers tool listing parity (including added operation with zero server change), naming/descriptions/schemas/hints, reads-only default, never-offered exclusions, calling and raw JSON answers, paged reads without auto-follow, refusals with codes, sign-in reuse and 401 retry (and no retry on declared 401), instructions generated from `SKILL.md` with drift check, A-group request audit (only sign-in and `/api/tapestry/`, no leaked secret, no relay modules), `.dockerignore` / server isolation, package pins, `clients/cli/src/main.js` `context` export, and README coverage.

## Amendment (2026-12-20) — Generic MCP read defaults and `TAPESTRY_MCP_DEFAULTS`

Decision 7 preserved each input's declared `default` and `description` verbatim. To keep interactive MCP sessions within
model context budgets without duplicating operation names or breaking non-MCP callers, `clients/mcp/src/mapping.js`
defines one generic read-defaults table (`MCP_DEFAULTS`) applied solely from each read operation's declared inputs at run
time:

- Any `read` declaring `view` with `'lean'` in its enum advertises `default: 'lean'`, appends a note telling the caller
  how to pass `'full'`, and fills `view: 'lean'` when omitted.
- Any paged `read` (`cursor` or `offset` declared) whose integer `limit` declares a default above `25` (with `25` within
  its `minimum`/`maximum` bounds) advertises `default: 25`, appends a note, and fills `limit: 25` when omitted.
- Writes, non-paged reads, reads already at `limit <= 25`, and older instances that do not declare `view` are unaffected.
- `TAPESTRY_MCP_DEFAULTS` (`on` by default or unset; `off` to disable both overrides; any other value exits non-zero at
  startup) lets any host restore each instance's declared defaults without code changes.
- All default selection and schema note formatting live beside `MCP_DEFAULTS` in `clients/mcp/src/mapping.js`; `toInputSchema`
  contains no input-name special cases.
- Because paged reads default to 25 items, `clients/cli/skill/SKILL.md` (`## Answering`) adds one rule copied into MCP
  instructions stating that a non-null `cursor` means more pages exist and must be followed before concluding absence.

## Amendment (2026-12-24) — Codeless 401 and 403 read access refusals

**Status:** Proposed. Merging the pull request that adds this amendment does not accept it; maintainers accept it in a change of its own.

When the instance's central access check refuses a read with HTTP `401` or `403` in a JSON object whose `code` is missing, empty or `null`, `codelessReadAccessRefusal` in `clients/mcp/src/mapping.js` maps the response to `sign-in-required` (`401`) or `not-allowed` (`403`) with a fixed plain sentence containing no text from the response body, provided the operation declares that status and code in `refusals`. The raw response detail goes only to `onError` (server stderr).

`isDeclaredRefusal` stays unchanged (requiring both status and a non-empty string `code`, excluding HTTP `500` `failed`), so:
- Codeless `404` and `500` reads, `401`/`403` reads carrying an undeclared `code`, and reads that do not declare `sign-in-required`/`not-allowed` still return `failed` with the unexpected-answer sentence.
- Codeless `401` and `403` writes still return `outcome-unknown` and are recorded as `unknown`, never `refused` (ADR `0007`).

An answer whose body isn't a JSON object (HTML, empty, a list, a string or `null`) gets no reason from its status. The CLI's `send` throws on it, so a read answered `401` or `403` that way returns `call-failed` with the fixed sentence "could not reach the brain or read its answer", and no part of the body. The instance's access check always answers with a JSON object, so such an answer comes from something in front of the instance. The error's own message goes only to `onError`.

## Amendment (2026-12-30): the instructions open with the brain itself

**Status:** Proposed. The owners have not approved it.

The instructions opened with one sentence about the server and its operations list. An assistant was not told whose brain this is, when to go to it first, that the brain may hold its own method, or where a write lands.

The opening now says, in this order:

1. This is one brain, a graph of what its owner has put in it, and its address.
2. When to use it: first, before the assistant's own memory and other sources. With more than one brain connected, the assistant names the one it read.
3. How to work in it: use the brain's own method, from a page if the assistant was given one. Otherwise look its entry up by its whole name, before the first answer and before adding anything, then walk to its steps and take them in order. If the brain has no such entry, the skill's rules are enough.
4. Where a write goes: into this brain. It does not say "and nowhere else", since a brain set to publish outside may also send a save to relays. A `local#` key does not mean the entry is on the person's computer. The line that says which writes are on (ADR `0002`) closes this part.

These words are the server's own and live in `clients/mcp/src/instructions.js`. The answering rules and the jobs table still come from the skill as before, and nothing after the opening changed. The opening names one operation, `graph resolve`, and its tool name comes from the same mapping as the skill's rules. It holds no copy of the operations list.

The address is the host, with its port if it has one, of the instance the server is set to use. `clients/mcp/src/brain-address.js` works it out. When the server's public URL is on another machine, the sentences leave the address out, whatever the instance's host is. Such a server may reach its brain by an inside name, such as a container's name or a private address. No person knows the brain by that name, and showing it would hand the server's inside naming to the assistant's provider. The public URL is the server's own, which need not be the brain's, so it is not shown instead. Code that starts the server and knows the brain's address can pass it in as `brainAddress`, and it is then shown. No setting does this yet.

## Out of scope

- Write operations and write phases (Story 2, ADR 0002).
- Streamable HTTP transport and OAuth 2.1 authorization (Story 3, ADR 0003).
- Instance-side read-only role and context read operation (Stories 4 and 5).
- Publishing an npm package or hosted deployment configuration.
