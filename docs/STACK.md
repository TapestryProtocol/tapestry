# The stack

How a person or an agent reads and changes a Tapestry instance's concept graph, layer by layer, and what exists at each layer on `staging` today (cac7dbb7f, 18 December 2026).

The layers were agreed on the R&D call of 8 December 2026. They are the list in [the design handoff's §2](GRAPH_OPERATIONS_DESIGN_HANDOFF.md#2-the-stack-and-the-priorities), with two changes from that call: the CLI holds the sign-in, and the top layer of tooling is called the skills layer. [ARCHITECTURE.md](ARCHITECTURE.md) covers the services inside the container; this file covers what an agent goes through to use them.

## The layers, bottom up

1. **Firmware.** The concept graph every instance starts with, and the graph rules every write must keep. A brain is firmware plus everything its owner adds.
2. **API.** The graph operations, one route each under `/api/tapestry/`. Each operation holds its Cypher and checks the rules as it writes. An operation never signs a nostr event, except `export nostr`.
3. **CLI and MCP server.** `clients/cli` (the `tapestry` command) and `clients/mcp` (the `tapestry-mcp` MCP server). Both sign in to an instance, ask it which operations exist, and call them. Neither defines operations of its own.
4. **Skills layer.** Files an agent reads to know which command to use for which job, and how. It names CLI commands; it doesn't call the API itself.
5. **The person or agent.** Claude, Grok, a local model, or a person at a terminal. Whatever runs the agent (Claude Code, Pi, Hermes) is outside this stack.

Each layer talks only to the one below it. An agent with the CLI and the skills needs no Cypher and no shell inside the container.

## What exists at each layer

### Firmware

- `firmware/active` points to `firmware/versions/v1.0.0`: 41 concepts, including the graph-rule concept with the twelve rules of the earlier rulebook, and the test concepts dog and dog-breed, with Rover, an element of dog.
- An instance gets it from `POST /api/firmware/install` (`src/api/firmware/installRoute.js`, running `src/firmware/install.js`), which signs each node with the instance's assistant key. After a full install the route runs `lifecycle seed-firmware`, which writes the installed-firmware list. `tools/firmware-on-boot.sh` calls the route on first boot when `TAPESTRY_FIRMWARE_ON_BOOT=true`, and on later starts runs the migration that gives an older install its list.
- `lifecycle seed-firmware` (`src/operations/catalog/lifecycle/seed-firmware.js`) installs the same files unsigned, as ADR 0043's install path, and writes the installed-firmware list: the graph's own record of which nodes and relationships are firmware's. The install route and the `installed-firmware-list` migration both run it.
- Code reads the installed firmware from the graph, through `src/lib/installedFirmware.js`: the relationship types' names, the firmware concepts and their addresses, the rulebook, and which nodes firmware made. Routes outside the operations reach it through `src/lib/routeFirmware.js`. Before its first load, and for what a graph doesn't hold, it answers from `KERNEL`, a table in the same file. The reader takes the assumption that firmware keeps today's slugs and that a firmware concept's header is at `39998:<assistant>:<slug>` from `KERNEL`, and the graph operations, the rules, status, the Firmware page, the older routes and the Tapestries pages read through the reader. Other files still build a firmware concept's address from a slug themselves: the installs, ten server files and three UI files. `test/operations/firmware-address-builders.test.js` lists them, and fails when another file's code holds a quoted `39998:` without being listed.
- Six files may read the firmware's files, and a test holds the list (`test/operations/firmware-files-readers.test.js`): today's install (`src/firmware/install.js`, `src/firmware/element-sync.js`), the rules generator (`src/firmware/graph-rules.js`), seed-firmware's source (`src/operations/catalog/lifecycle/seed-firmware.js`, which hands the folder to the install target to read), the firmware edits today's install would undo (`src/operations/catalog/lifecycle/_edits.js`, which builds seed-firmware's plan from the same folder), and `src/api/firmware/carried.js`, which says what files the instance carries. They read through `src/api/normalize/firmware.js`, except `carried.js`, which reads the folder itself. All six go when `firmware/` leaves the repository.

The firmware agreed in December keeps the rules R0 to R11, plus three rules of the earlier rulebook: a tapestry link names a node, an enumerated value is allowed, and word types hold concept keys. It is being built by hand and is not in this repo yet.

### API

- One file per operation in `src/operations/catalog/<group>/<name>.js`. From each declaration, `src/operations/index.js` makes the route (`http.js`), its access entry (`routeTable.js`), its `/docs` entry (`openapi.js`), a command of the internal CLI (`cli.js`), and a line in `GET /api/tapestry/operations`.
- 92 operations are built: graph 73, rules 4, import 2, export 2, lifecycle 11. [GRAPH_OPERATIONS_CATALOG.md](GRAPH_OPERATIONS_CATALOG.md) plans 111.
- A write's guards run inside its transaction (`src/operations/write.js`), from four of the earlier rulebook's rule files in `src/operations/rules/`: `element-fits-schema`, `enumerated-value-allowed`, `relationship-type-allowed` and `node-has-a-concept`. None of the five rule files whose rules the firmware's rules dropped is a guard on any write (ADRs graph-operations-first-slice/0101 to 0106); `mark-field` keeps `field-mark-allowed`'s eight refusals as its own input checks, and the property writes refuse a property tree that isn't a tree (`tangled-tree`). The set writes judge the firmware's R6 themselves (`catalog/graph/_sets.js`): `unlink-set` refuses `not-empty`, and `create-set` and `link-set` refuse `unreached-parent`. `create-concept` puts the new concept's superset under word's superset, as R10 asks. `import nostr` checks no rule: it records other authors' claims as they wrote them.
- `rules check-brain` reports what breaks the firmware's rules, from `src/operations/brain-rules/`: R0 to R9 and the three kept rules are built, and R10 and R11 are not. `rules check` runs the earlier rulebook's rules that have a scan and aren't retired, which today is `word-types-hold-concept-keys` alone, and names the five dropped rules as `retired`. Both report only.
- A caller is `local` (loopback, the internal CLI), the `owner`, or an `admin` (`http.js`, `callerOf`). Every built operation is open to the owner and admins, except seven whose declaration says `access: 'owner-only'`: `lifecycle restore`, `migrate`, `seed-firmware`, `upload-backup`, `download-backup` and `firmware-edits`, and `import file`. An admin's list leaves those seven out. Sign-in is a signed challenge that returns a session cookie.

### CLI and MCP server

- `clients/cli` is the external CLI: `tapestry <group> <operation>`, with commands made from the instance's own list (ADR graph-operations-foundation/0006). Install it from a checkout with `npm ci --omit=dev && npm link`.
- `clients/mcp` is the MCP server (`tapestry-mcp`, ADRs mcp-server/0001 to mcp-server/0003, mcp-server/0006, and Proposed mcp-server/0007 and 0008), built beside the CLI and reusing its library for identity, sign-in, listing and calling. It speaks stdio by default and Streamable HTTP (`/mcp`) with embedded OAuth 2.1 when started with `--http`, where browsers are paired via one-time links with a separate pairing code printed beside the link (never in the URL) and an owner NIP-07 signature (`tapestry-mcp pair`, with browser revocation also ending the grants it approved), the owner approves each client from a paired browser by signing a NIP-98 event (kind `27235`) with a NIP-07 extension, clients may only use listed redirect URIs, writes stay off by default and opt into HTTP `phase-1` (`graph create-element` without `tolerate`, `graph add-relationship`, `graph create-concept`) or HTTP `phase-2` (behind its own off-by-default `TAPESTRY_MCP_HTTP_PHASE_2=on` switch, adding `graph update-node` without `acceptBreaking`, `graph add-to-concept`, `graph add-property`, `graph update-property`) with separate per-grant consent, an append-only write audit log (`tapestry-mcp writes list`), and per-grant write rate limits, per-caller rate limits isolate owner lanes, `POST /oauth/revoke` supports RFC 7009 revocation, and `tapestry-mcp grants` lists and revokes grants. It turns listed operations into MCP tools at run time, and generates answering instructions from `clients/cli/skill/SKILL.md`. Over stdio, writes stay off by default and opt in by named phase (`TAPESTRY_MCP_WRITES=phase-1` or `phase-2`); owner-only, `lifecycle` and delete-like operations are never offered. The client-side read-only and write-phase filters are named stopgaps until the instance adds a read-only role.
- `tapestry use <url>` points it at an instance. It takes a key from a file, the environment, or an outside signer such as a NIP-46 bunker, and signs only the sign-in challenge. Sessions live in `$TAPESTRY_HOME`, kept by instance and by key.
- Several callers that run as one OS user each get a key: a home each, or a named profile each in one home (`--profile <name>` or `TAPESTRY_PROFILE`; `tapestry key new --profile <name>`, `tapestry key list`; `clients/cli/src/identity.js`). A picked profile is the run's only key source.
- Any input's value can come from a file, `--<input>-file <path>`, or from standard input, `--<input>-file -` (ADR graph-operations-first-slice/0115).
- The internal `tapestry` (`bin/tapestry.js`) runs inside the container with no sign-in.
- Sending and receiving files through the external CLI (ADR graph-operations-first-slice/0130): `--file-body <path|->` streams a file body for operations that declare `body.file` (such as `lifecycle upload-backup` and `import file`), and `--output <path|->` (with optional `--overwrite`, or piped stdout) streams file answers atomically for operations that declare `result.file` (such as `lifecycle download-backup` and `export file`). Transfer transport sits in `clients/cli/src/files.js`, called by `clients/cli/src/instance.js`.

### Skills layer

- `clients/cli/skill/SKILL.md` teaches an agent to install the CLI, keep its key, get made an admin, start cold, and read answers and refusals. Its section "The operations, by job" names every built operation once, under one of seven jobs (find, read, make, change, remove, check, and share and look after), and says when to use which (ADR graph-operations-foundation/0006, amendment of 2026-12-11). An operation's `--help` keeps the last word on its inputs, answer and refusals.
- `test/operations/help-matches-answers.test.js` (HM23) holds the jobs table to the loaded operations: an operation added or taken away fails it until the skill follows.
- No skill is generated from the operation declarations; the CLI's `--help` is.
- `README.md` and `docs/QUICKSTART.md` point agents to `clients/cli` and its skill.

### The person or agent

- An agent with shell access runs `tapestry` and links the skill's folder into its runner's skills (`clients/cli/README.md`). An MCP-capable assistant connects over stdio or Streamable HTTP with OAuth 2.1 to `clients/mcp` (`clients/mcp/README.md`), the second client planned in D14.
- A `brain` CLI kept outside this repo has its own hooks and agent memory. It reaches the instance through older routes and raw Cypher, not through the operations (see Other clients).

## One operation through every layer

A new operation lands as one pull request. `graph list-misfits` (#267) is the pattern:

- the declaration, `src/operations/catalog/graph/list-misfits.js`, and its helpers: that file alone gives the route, both CLI commands, the `/docs` entry and the listing;
- its test suite, plus a test that drives the external CLI with an admin's own key against the real list (`test/operations/graph/list-misfits-agent-through-cli.test.js`);
- its row in the catalog, and the BIBLE where the protocol changes;
- its line in the skill: the operation in the jobs table's row for its job, and in that job's section;
- the graph-rule firmware elements and `docs/GRAPH_RULES.md`, regenerated when a rule changes;
- the story, test plan, ADR, review and ledger entry.

So `SKILL.md` changes with every new operation. The newest, `graph describe-stored-json`, landed in one commit with its declaration, its suite, its row in the catalog and its line in the skill.

## Words

- **Skills layer**: layer 4, the files that tell an agent which command to use. The design handoff called this "an agentic harness".
- **Harness**: here, whatever runs the agent: Claude Code, Pi, Hermes. The word is still used both ways in the team; this file uses it only in this sense, until that is settled.
- **Firmware**: the graph every instance starts with, rules included. The kernel is the smallest part of it.

## Open questions

| Question | Who decides | Where it stands |
|---|---|---|
| Whose key signs in: one per agent, each made an admin, or one per machine that any agent drives? | The owners of the graph operations and of the `brain` CLI | The CLI does one per agent: a `TAPESTRY_HOME` each, or a named profile each in one home. One per machine works by configuration: one `TAPESTRY_HOME` and one signer. |
| How an instance installs the new firmware: a signed release over nostr (ADR 0043), a Neo4j backup, or a JSON file | The graph operations' owner | `lifecycle seed-firmware` is built: it installs the firmware files the instance carries, unsigned. Backup and restore are built (`lifecycle backup`, `restore`, with `download-backup` and `upload-backup` to move one between instances). The JSON file is built: `export file` writes a tapestry and everything beneath it to one file and `import file` reads it in ([TAPESTRY_GRAPH_FILE.md](TAPESTRY_GRAPH_FILE.md)). A signed release over nostr is not built; ADR 0043 is written for it. None of them has installed the new firmware, which isn't in this repo. |
| Whether the firmware keeps today's slugs and addresses | The graph operations' owner | The reader holds the assumption in one table, `KERNEL` in `src/lib/installedFirmware.js`. The installs, ten server files and three UI files still build firmware addresses themselves (`test/operations/firmware-address-builders.test.js` lists them), and four more match a firmware address by pattern, so changing a slug or the address rule means changing that table, those files and the four. |
| Whether agents may run raw Cypher once the operations cover what they need | The team | The planned `raw` group is refused today (`src/operations/groups.js`). On the older routes, write Cypher through `POST /api/neo4j/query` is the owner's and a local caller's only, and so is every route that writes the concept graph (ADR graph-operations-first-slice/0125); read Cypher there stays open to anyone, with a plan check for all but the owner and a local caller. |

## Other clients

Clients of the same instance that don't go through the operations yet:

- The `brain` CLI, outside this repo. It reads over HTTP, writes with `docker exec` on loopback or with a session on a hosted instance, and uses `/api/normalize/*`, `/api/strfry/publish` and raw Cypher. Its graph verbs map onto operations that already exist, or onto operations the catalog plans. On the instance, the `/api/normalize/` writes and write Cypher are the owner's and a local caller's only (ADR graph-operations-first-slice/0125), so a session signed in as an admin can't make them. Nodes the operations make have no `NostrEvent` label, so a client that looks nodes up by that label won't find them.
- `nous-clawds4/tapestry-cli`, the older Cypher-based CLI, last changed in March 2026.
- A connector CLI and MCP server outside this repo, which sign in with an agent's key but call older routes.

Whether each moves onto the operations, or keeps only its harness work and runs that over the operations, is still open.
