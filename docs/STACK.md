# The stack

How a person or an agent reads and changes a Tapestry instance's concept graph, layer by layer, and what exists at each layer on `staging` today (e315db69b, 7 December 2026).

The layers were agreed on the R&D call of 8 December 2026. They are the list in [the design handoff's §2](GRAPH_OPERATIONS_DESIGN_HANDOFF.md#2-the-stack-and-the-priorities), with two changes from that call: the CLI holds the sign-in, and the top layer of tooling is called the skills layer. [ARCHITECTURE.md](ARCHITECTURE.md) covers the services inside the container; this file covers what an agent goes through to use them.

## The layers, bottom up

1. **Firmware.** The concept graph every instance starts with, and the graph rules every write must keep. A brain is firmware plus everything its owner adds.
2. **API.** The graph operations, one route each under `/api/tapestry/`. Each operation holds its Cypher and checks the rules as it writes. An operation never signs a nostr event, except `export nostr`.
3. **CLI.** `clients/cli`, the `tapestry` command. It signs in to an instance, asks it which operations exist, and calls them. It defines no operations of its own.
4. **Skills layer.** Files an agent reads to know which command to use for which job, and how. It names CLI commands; it doesn't call the API itself.
5. **The person or agent.** Claude, Grok, a local model, or a person at a terminal. Whatever runs the agent (Claude Code, Pi, Hermes) is outside this stack.

Each layer talks only to the one below it. An agent with the CLI and the skills needs no Cypher and no shell inside the container.

## What exists at each layer

### Firmware

- `firmware/active` points to `firmware/versions/v1.0.0`: 41 concepts, including the graph-rule concept with the twelve rules of the earlier rulebook, and the test concepts dog, dog-breed and Rover.
- An instance gets it from `POST /api/firmware/install` (`src/api/firmware/installRoute.js`, running `src/firmware/install.js`), which signs each node with the instance's assistant key. After a full install the route runs `lifecycle seed-firmware`, which writes the installed-firmware list. `tools/firmware-on-boot.sh` calls the route on first boot when `TAPESTRY_FIRMWARE_ON_BOOT=true`, and on later starts runs the migration that gives an older install its list.
- `lifecycle seed-firmware` (`src/operations/catalog/lifecycle/seed-firmware.js`) installs the same files unsigned, as ADR 0043's install path, and writes the installed-firmware list: the graph's own record of which nodes and relationships are firmware's. The install route and the `installed-firmware-list` migration both run it.
- Code reads the installed firmware from the graph, through `src/lib/installedFirmware.js`: the relationship types' names, the firmware concepts and their addresses, the rulebook, and which nodes firmware made. Routes outside the operations reach it through `src/lib/routeFirmware.js`. Before its first load, and for what a graph doesn't hold, it answers from `KERNEL`, a table in the same file. The reader takes the assumption that firmware keeps today's slugs and that a firmware concept's header is at `39998:<assistant>:<slug>` from `KERNEL`, and the graph operations, the rules, status, the Firmware page, the older routes and the Tapestries pages read through the reader. Other files still build a firmware concept's address from a slug themselves: the installs, ten server files and three UI files. `test/operations/firmware-address-builders.test.js` lists them, and fails when another file's code holds a quoted `39998:` without being listed.
- Five files may read the firmware's files, and a test holds the list (`test/operations/firmware-files-readers.test.js`): today's install (`src/firmware/install.js`, `src/firmware/element-sync.js`), the rules generator (`src/firmware/graph-rules.js`), seed-firmware's source (`src/operations/catalog/lifecycle/seed-firmware.js`, which hands the folder to the install target to read), and `src/api/firmware/carried.js`, which says what files the instance carries. They read through `src/api/normalize/firmware.js`, except `carried.js`, which reads the folder itself. All five go when `firmware/` leaves the repository.

The firmware agreed in December keeps the rules R0 to R11, plus three rules of the earlier rulebook: a tapestry link names a node, an enumerated value is allowed, and word types hold concept keys. It is being built by hand and is not in this repo yet.

### API

- One file per operation in `src/operations/catalog/<group>/<name>.js`. From each declaration, `src/operations/index.js` makes the route (`http.js`), its access entry (`routeTable.js`), its `/docs` entry (`openapi.js`), a command of the internal CLI (`cli.js`), and a line in `GET /api/tapestry/operations`.
- 67 operations are built: graph 49, rules 4, import 2, export 2, lifecycle 10. [GRAPH_OPERATIONS_CATALOG.md](GRAPH_OPERATIONS_CATALOG.md) plans 86.
- Rules are checked inside the write's transaction (`src/operations/write.js`), from the modules in `src/operations/rules/`. Those modules come from the earlier rulebook; none of them checks R0 to R11 as written.
- A caller is `local` (loopback, the internal CLI), the `owner`, or an `admin` (`http.js`, `callerOf`). Every built operation is open to the owner and admins. Sign-in is a signed challenge that returns a session cookie.

### CLI

- `clients/cli` is the external CLI: `tapestry <group> <operation>`, with commands made from the instance's own list (ADR graph-operations-foundation/0006). Install it from a checkout with `npm ci --omit=dev && npm link`.
- `tapestry use <url>` points it at an instance. It takes a key from a file, the environment, or an outside signer such as a NIP-46 bunker, and signs only the sign-in challenge. Sessions live in `$TAPESTRY_HOME`, one home per agent.
- The internal `tapestry` (`bin/tapestry.js`) runs inside the container with no sign-in.
- Not built: sending and receiving backup files through the external CLI. `download-backup` answers with a tar file and `upload-backup` needs one, and the CLI sends and reads only JSON.

### Skills layer

- `clients/cli/skill/SKILL.md` teaches an agent to install the CLI, keep its key, get made an admin, start cold, and read answers and refusals. On purpose it names only a few operations and never says which one fits which job (ADR 0006). Agents list the operations instead.
- No skill is generated from the operation declarations; the CLI's `--help` is.
- `README.md` and `docs/QUICKSTART.md` still point agents to the older Cypher-based `tapestry-cli` and its skill.

### The person or agent

- Nothing here connects an agent runner to the external CLI yet. The MCP server planned in D14, a second client of the same API, is not built.
- A `brain` CLI kept outside this repo has its own hooks and agent memory. It reaches the instance through older routes and raw Cypher, not through the operations (see Other clients).

## One operation through every layer

A new operation lands as one pull request. `graph list-misfits` (#267) is the pattern:

- the declaration, `src/operations/catalog/graph/list-misfits.js`, and its helpers: that file alone gives the route, both CLI commands, the `/docs` entry and the listing;
- its test suite, plus a test that drives the external CLI with an admin's own key against the real list (`test/operations/graph/list-misfits-agent-through-cli.test.js`);
- its row in the catalog, and the BIBLE where the protocol changes;
- the graph-rule firmware elements and `docs/GRAPH_RULES.md`, regenerated when a rule changes;
- the story, test plan, ADR, review and ledger entry.

`SKILL.md` changes only when what agents are told in general changes. If the skills layer comes to name operations, this list gains a line for the skill.

## Words

- **Skills layer**: layer 4, the files that tell an agent which command to use. The design handoff called this "an agentic harness".
- **Harness**: here, whatever runs the agent: Claude Code, Pi, Hermes. The word is still used both ways in the team; this file uses it only in this sense, until that is settled.
- **Firmware**: the graph every instance starts with, rules included. The kernel is the smallest part of it.

## Open questions

| Question | Who decides | Where it stands |
|---|---|---|
| Whose key signs in: one per agent, each made an admin, or one per machine that any agent drives? | The owners of the graph operations and of the `brain` CLI | The CLI does one per agent. One per machine works by configuration: one `TAPESTRY_HOME` and one signer. |
| How an instance installs the new firmware: a signed release over nostr (ADR 0043), a Neo4j backup, or a JSON file | The graph operations' owner | ADR 0043 is written for releases. Backup and restore are built (`lifecycle backup`, `restore`). The JSON tool is not in this repo. |
| When the write path checks R0 to R11 and the three kept rules in place of the earlier rulebook | The graph operations' owner | Today's modules are the earlier rulebook's. |
| Whether the firmware keeps today's slugs and addresses | The graph operations' owner | The reader holds the assumption in one table, `KERNEL` in `src/lib/installedFirmware.js`. The installs, ten server files and three UI files still build firmware addresses themselves (`test/operations/firmware-address-builders.test.js` lists them), and four more match a firmware address by pattern, so changing a slug or the address rule means changing that table, those files and the four. |
| Whether the skills layer names operations, reversing ADR 0006 | The graph operations' owner | `SKILL.md` names few today. |
| Whether agents may run raw Cypher once the operations cover what they need | The team | The planned `raw` group is refused today. |

## Other clients

Clients of the same instance that don't go through the operations yet:

- The `brain` CLI, outside this repo. It reads over HTTP, writes with `docker exec` on loopback or with a session on a hosted instance, and uses `/api/normalize/*`, `/api/strfry/publish` and raw Cypher. Its graph verbs map onto operations that already exist, or onto operations the catalog plans. Nodes the operations make have no `NostrEvent` label, so a client that looks nodes up by that label won't find them.
- `nous-clawds4/tapestry-cli`, the older Cypher-based CLI, last changed in March 2026.
- A connector CLI and MCP server outside this repo, which sign in with an agent's key but call older routes.

Whether each moves onto the operations, or keeps only its harness work and runs that over the operations, is still open.
