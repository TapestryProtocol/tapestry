# ADR 0071: One command starts an instance from a checkout, and one takes it down

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/71-run-from-a-checkout.md`
**Builds on:** ADR graph-operations-first-slice/0068 (the server's paths from its settings), ADR graph-operations-first-slice/0070 (the listen host, and local trust as a setting), ADR security-auth-exposure/0006 (a bad value is refused by naming the setting, never the value; the conf renderer's refusals), ADR graph-operations-foundation/0006 (the external CLI and its sign-in), ADR graph-operations-foundation/0001 (Decision 12, how a suite is found)

The story has a record of its own because the command deletes things: a process, containers and a folder. How it knows that each is its own is a decision the next person to change it must find.

## Context

1. **What is there.** After stories 68 and 70 the server boots from a checkout with settings alone, listens where it is told, and can judge every request by its sign-in. Nothing starts it, and nothing documents how.
2. **What a start takes.** Two containers, 26 schema statements, an assistant's key in the key store, a conf, an environment and a process (the story's Background).
3. **Where the code reads a value.** `getConfigFromFile` reads the conf file: the owner and admin keys, the Neo4j address and password, `REDIS_HOST`, `SESSION_SECRET`, `TASK_QUEUE_ENABLED`, `BRAINSTORM_LOG_DIR`, the assistant's pubkey. Other sites read `process.env` for some of the same names (`NEO4J_URI`, `NEO4J_PASSWORD`, `REDIS_HOST`, `BRAINSTORM_PUBLISH_LOCAL_ONLY`), and `lib/config.js` reads the environment first and the conf second. In the container the two agree, because the start script sources the conf before node runs.
4. **What story 68 left reading `$HOME`.** `secureKeyStorage.js` looks for a master key at `$HOME/.brainstorm/relay-master.key` when the key folder holds none. `avatar.js` and the customer backup routes fall back to folders under the home folder when theirs under the data folder can't be made. `bin/control-panel.js` reads `$HOME/.ssl` under `USE_HTTPS=true`. `lib/config.js` loads `.env` from the folder the server is started in. None is reached on a healthy run. Each is reached when something else has gone wrong.
5. **Where the assistant's pubkey comes from.** `getOwnerAssistantPubkey` answers `TA_PUBKEY` from the environment, else the conf's `BRAINSTORM_RELAY_PUBKEY`, else the key store's file. Lifecycle's `_identity.js` reads the first two. Lifecycle's restore warns that `TA_PUBKEY` in the environment outranks a restored key.
6. **Whose containers are on the machine.** A developer's machine may hold the team's own stack (`tapestry`), the scratch stack, and brains. A command that removes containers by a name it computes can remove one of those when a name is mistyped or a default changes.
7. **Lifecycle's jobs are processes of their own.** `_jobs.js` starts a job's worker detached, with the server's environment, and the lifecycle lock in the backups folder names its pid. A worker can outlive the server.
8. **The tests have no Docker.** The gate runs stack-free suites found under `test/operations/`.

## Options considered

### For the language

- **A bash script, as `scripts/scratch-stack.sh` is.** Short for the Docker calls. The key store and the driver need node anyway, so it would call three node one-liners, and its argument parsing, its conf and its take-down could only be tested by running it against Docker.
- **A node script with its parts as modules.** Each part (arguments, the conf's values, the Docker calls as argument lists, the statements, what `down` removes) is a function a stack-free suite calls with a stand-in for Docker. It loads `nostr-tools`, `neo4j-driver` and `SecureKeyStorage` in its own process, so no secret crosses a command line. Chosen.

### For the run folder

- **A folder in the checkout, git-ignored.** Easy to find. A `git clean`, a suite that walks the tree, or an image build from that checkout would meet a key store and a conf with a password. `.gitignore` would change for it.
- **A folder outside the checkout, named by the caller or under the system's temp folder.** Nothing the instance writes can be committed or built into an image. Chosen, and a folder inside the checkout is refused.

### For the databases' data

- **Bind-mount Neo4j's and Redis's data into the run folder.** One folder holds everything. On Docker Desktop for Mac a bind mount is slow for a database, and on Linux the files belong to the container's user, so `down` could not delete them without `sudo`.
- **Leave the data in the containers' own volumes, removed with the containers.** Nothing to own or to clean by hand. The graph does not outlive `down`, which a throwaway instance doesn't need. Chosen. The run folder holds what the server writes.

### For knowing a container is the run's

- **By name.** `docker rm -f <name>`, as the scratch stack does for its two fixed names. A computed name can be someone else's (Context 6).
- **By a recorded id alone.** Safe, but a crash between `docker run` and the write of its id leaves a container no record names.
- **By a label that carries the run's random id, checked before every removal.** `down` gathers the ids `run.json` recorded and the containers whose label is this run's id, and removes one only after `docker inspect` shows the label on it. No container the run didn't start can carry it. Chosen.

### For the schema statements

- **A list in JavaScript, with a test that it equals the setup script's.** Two lists and a third in `expectedNeo4jSchema.js`.
- **Read the setup script's `CYPHER_COMMAND` when `up` runs.** One list. A test holds that what is read is 8 constraints and 18 indexes with the names the status check expects, so a statement added to the script and not to the status list fails the gate. Chosen.

### For the server's environment

- **The caller's environment, plus the run's settings.** A stray `TAPESTRY_LOCAL_TRUST`, `TA_PUBKEY`, `RELAY_KEY_MASTER_KEY`, `NEO4J_PASSWORD` or `BRAINSTORM_BASE_DIR` in a developer's shell would reach the server, and the last could point it at a real data folder.
- **An environment built from nothing.** `PATH` and `LANG`, the conf's assignments, and the run's settings. Chosen.

### For the admin

- **Add the admin through `POST /api/admin/add` after the start, signed in as an owner.** What the rehearsal did. It needs an owner's key and a sign-in inside the script.
- **Write the admin into the conf.** `getAdminPubkeys` falls back to the conf's `BRAINSTORM_ADMIN_PUBKEYS` while `settings.json` holds no list, and a fresh run has none. Chosen. `up` takes public keys and never a secret one.

## Decision

### Decision 1. The files

| File | What it is |
|---|---|
| `scripts/run-from-checkout.js` | The command: `up`, `down`, `status`. It parses, calls the parts and prints |
| `scripts/run-from-checkout/` | Its parts, one module each: the arguments, the run folder and `run.json`, the conf's values and its rendering, the Docker calls, the schema statements, the assistant's key, the server's process, and `down`'s plan. Each loads with no Docker and no network, and takes the things it acts through (a function that runs a command, a clock, a random source) as arguments |
| `config/brainstorm.conf.from-checkout.example` | The conf for a run from a checkout, and the template `up` renders |
| `test/operations/run-from-checkout.test.js` | The stack-free suite |
| `docs/DEVELOPMENT.md` | The section "Run an instance from a checkout" |

No file under `src/`, `bin/` or `lib/` changes. The script uses `SecureKeyStorage` with its `storagePath` given, the `neo4j-driver` package with the address and password given, and `nostr-tools` for the key and for reading an npub. `src/lib/neo4j-driver.js` is not used: it reads its address from the conf through a driver kept for the process, and its `runCypher` opens read sessions.

### Decision 2. The run folder and `run.json`

The folder is `--run-dir`, or `tapestry-checkout-<name>` under `os.tmpdir()`. `up` resolves it, symlinks followed for the part that exists, and refuses when it exists with anything in it, when another user owns it, when the folder that would hold it doesn't exist, or when it lies inside the checkout. It also refuses a run folder or a checkout whose path holds `'`: `getConfigFromFile` reads a quoted value up to the first quote of either kind, so the server would read such a path cut short and write outside the run folder. It makes the folder alone, never its parents, with mode 700.

`run.json` is written first, mode 600, and rewritten whole, through a temp file and a rename, each time `up` starts something. It holds a run id of 16 random bytes in hex, the name, the folder's own path, the checkout's path, the three ports, the id of the Docker daemon that answered, the containers' names and ids, the server's pid, command line and start time (`ps -o lstart=`), the assistant's pubkey, the admins and the owner. It holds no secret. `down` deletes a folder only when the `run.json` inside it names that folder and that run, so a `down` pointed at another folder by mistake deletes nothing.

`down` and `status` read `run.json` through one function that refuses it, with exit 1 and nothing touched, unless the caller owns the folder and the file and every field has the shape `up` writes: a run id of 32 hex characters, absolute paths, three ports, container ids of 12 to 64 hex characters, a pid above 1, pubkeys in hex. A failed `up` cleans up from the record in its memory and never reads `run.json` back, since the folder may hold another run's by then.

Under the folder: `brainstorm.conf` and `neo4j.env` (mode 600), `data/` (`BRAINSTORM_BASE_DIR`), `logs/` (`BRAINSTORM_LOG_DIR`, with `server.log`, and `neo4j.log` and `redis.log` after a failed `up`), `router/` (the file `BRAINSTORM_ROUTER_CONFIG_PATH` names would be written here), `home/` (the server's `HOME` and its working folder) and `tmp/` (the server's `TMPDIR`).

### Decision 3. The containers

Names are `tapestry-checkout-<name>-neo4j` and `tapestry-checkout-<name>-redis`. The prefix is fixed, so no name the caller gives can make either one equal to a container of the team's stack, the scratch stack or a brain. `up` refuses when either name exists, and never removes or reuses a container it finds.

Both are started with `docker run -d`, the label `tapestry.run-from-checkout.run=<run id>`, and no `--rm`, so a container that dies keeps its log until it is removed. Every Docker call is an argument list handed to `docker` with no shell. `docker inspect` is asked for the labels as JSON (`{{json .Config.Labels}}`), last on its line, and the run's label is read by its key, so a container with no label of ours reads as having none.

- **Neo4j:** `neo4j:5.26`, `-p 127.0.0.1:<bolt port>:7687`, `--env-file <run>/neo4j.env` for `NEO4J_AUTH`, APOC core through the image's `NEO4J_PLUGINS=["apoc"]`, which the 5.26 image takes from its own `labs/` folder, `NEO4J_dbms_usage__report_enabled=false`, and `--memory 2g` with a 768 MB heap and a 384 MB page cache. The three sizes are the rehearsal's. A second database on a laptop that already runs the team's stack must start small.
- **Redis:** `redis:7-alpine`, `-p 127.0.0.1:<redis port>:6379`.

`up` waits for Neo4j by asking `RETURN 1` through the driver, for up to three minutes, and for Redis by a connection to its port.

The Neo4j password is in the container's environment, so `docker inspect` shows it to anyone who can run Docker on the machine. That person can already read the run folder. The database is published on loopback alone and holds a throwaway graph.

Redis has no password. It is published on `127.0.0.1` alone, so another machine can't reach it. Any process on this machine can, whichever user runs it. Redis holds the server's sessions, so such a process can ask the server for a sign-in challenge, which gives it a session cookie of its own, and then write `authenticated` and an admin's pubkey into that session's key: it is an admin with no key. Run by the developer's own user it gains nothing, since that user can read the conf. Run by another user of the machine it gains the instance. `bin/control-panel.js` makes its Redis client from a host and a port alone, so a password needs a change there, which this story's AC15 rules out (Follow-ups).

### Decision 4. The ports

Defaults: 17778 for the server, 17687 for Bolt, 16379 for Redis, each 10000 above the port the container uses, so a default run stands beside the team's stack. `--port`, `--bolt-port` and `--redis-port` change them. `up` tries to listen on each at `127.0.0.1` and closes it again before it starts anything. A taken port is refused by naming it and its flag. A port taken between the check and the start fails in Docker or in the server's `listen`, and `up` cleans up as for any failed step.

### Decision 5. The secrets and the assistant's key

The Neo4j password and the session secret are 32 random bytes each, in hex, from `crypto.randomBytes`. They exist in the process's memory, in `brainstorm.conf` and, for the password, in `neo4j.env`. `up` prints neither, puts neither in `run.json` or on a command line, and the server's own conf reader logs a key's name and never its value.

The assistant's key is made in the script's process with `nostr-tools`. The script writes `data/secure-keys/.master-key` (32 random bytes in hex, mode 600), then stores the key through `SecureKeyStorage.storeRelayKeys('tapestry-assistant', …)` with that folder as `storagePath`, then reads it back and compares the pubkey. That is the store `setup/create_nostr_identity.sh` leaves, made by the same class. The script removes `RELAY_KEY_MASTER_KEY` and `RELAY_KEY_STORAGE` from its own environment first, since the class reads both ahead of the file. The conf gets the pubkey and the npub. `TA_PUBKEY` is not set in the server's environment: the conf line is what a container has, and lifecycle treats the variable as an override (Context 5).

### Decision 6. The conf and the server's environment

`config/brainstorm.conf.from-checkout.example` has the template's shape, with `${NAME}` for each value of the run. `up` renders it by running `tools/render-conf-template.js` as a child whose environment holds those values and nothing else, and writes the output as `brainstorm.conf`, mode 600. The renderer refuses a value that holds `"`, `$`, a backtick, a backslash or a line break, and names the variable. A run folder or a checkout at such a path is refused that way.

What the example sets, beside the run's own values:

| Key | Value | Why |
|---|---|---|
| Every relay key (`BRAINSTORM_RELAY_URL`, the WoT, NIP-85 and general-purpose lists and their defaults) | `ws://127.0.0.1:9` | The discard port: nothing listens, and a connection fails at once on the machine itself |
| `BRAINSTORM_PUBLISH_LOCAL_ONLY` | `true` | No publish leaves the instance |
| `TASK_QUEUE_ENABLED` | `false` | No queue, no workers, no scheduled jobs |
| `BRAINSTORM_OWNER_PUBKEY` | the owner's hex, or `unassigned` | The entrypoint writes `unassigned` for a missing owner, and no sign-in matches it |
| `BRAINSTORM_ADMIN_PUBKEYS` | the admins' hex, comma-separated | The admin is set in the conf (the last option above) |
| `BRAINSTORM_MODULE_BASE_DIR` | the checkout, with the trailing slash the template's other paths expect | |

The server's environment is built from nothing:

| Setting | Value |
|---|---|
| `PATH`, `LANG` | the caller's |
| every assignment in the rendered conf | as rendered. `up` reads the file back line by line, and stops on a line that is neither a comment, an assignment nor an `export` of a name, so the environment and the conf agree as they do in a container |
| `BRAINSTORM_CONF_PATH` | `<run>/brainstorm.conf` |
| `BRAINSTORM_ROUTER_CONFIG_PATH` | `<run>/router/strfry-router-tapestry.config` |
| `TAPESTRY_LMDB_LEGACY_PATH` | `<run>/home/.tapestry/lmdb`, which doesn't exist |
| `BRAINSTORM_SECURE_STORAGE_ENV` | `<run>/secure-storage.env`, which doesn't exist, so the server loads none |
| `HOME` | `<run>/home` |
| `CONTROL_PANEL_HOST` | `127.0.0.1` |
| `CONTROL_PANEL_PORT` | the server's port |
| `TAPESTRY_LOCAL_TRUST` | `off` |
| `TAPESTRY_API_BASE` | `http://127.0.0.1:<port>` |
| `MEILI_URL` | `http://127.0.0.1:9` |
| `TMPDIR` | `<run>/tmp`, mode 700 |

- **`HOME` is still set.** After story 68 a healthy run reads nothing there. The reads of Context 4 are fallbacks for a run that isn't healthy, and a throwaway instance that falls back should land in its own folder. It costs one line.
- **The working folder is `<run>/home`,** so the `.env` that `lib/config.js` loads from the working folder is never the checkout's or the caller's.
- **`TAPESTRY_API_BASE` is the instance itself.** Its default is `http://localhost:80`. On a laptop that is whatever the developer runs on port 80, and the two callers that use it would send their requests there.
- **`MEILI_URL` points at the discard port.** Its default is a host name of the container's network, and a lookup of it leaves the machine.
- **`TMPDIR` is the run's `tmp/`,** so what the server writes through `os.tmpdir()` stays in the run folder. A few routes and `lib/publish.js` write to fixed paths under `/tmp` when called; those files land outside it.
- **Four settings are left unset:** `TAPESTRY_SETTINGS_PATH`, `TAPESTRY_LMDB_PATH`, `TAPESTRY_BACKUPS_DIR` and `TAPESTRY_SECURE_KEYS_DIR`. Each defaults to its place under the data folder (ADR 0068). `TAPESTRY_SECURE_KEYS_DIR` steers lifecycle's reads alone, so setting it could only make lifecycle look in a folder the server doesn't use.
- **`NODE_ENV` is not set.** Nothing on the boot path asks for it, and the server's own default applies.

### Decision 7. The server's process

`up` starts `process.execPath` with `bin/control-panel.js` by its full path and one more argument, `--run-id=<run id>`. The server reads no arguments, so the argument does nothing there. It makes the command line the run's own, which `down` checks. The process is detached, its working folder `<run>/home`, its output appended to `<run>/logs/server.log`, opened with mode 600.

`up` records the process's start time beside its pid. It polls `GET http://127.0.0.1:<port>/api/auth/status`, a public route, for up to two minutes, and stops early if the process has exited. An answer alone is not ready, since another program that took the port after the port check would answer too. Ready is an answer, then `logs/server.log` holding the two lines `bin/control-panel.js` writes from its `listen` callback (`Brainstorm Control Panel running on HTTP port <port>` and story 70's `Listening on 127.0.0.1 (CONTROL_PANEL_HOST).`), then the pid still alive. Only the run's server writes that log. On success `up` prints the JSON object of the story's AC10 on stdout. Progress goes to stderr, so a caller can read stdout alone.

When a step fails, or on an interrupt, `up` first saves each container it started with `docker logs` into `logs/neo4j.log` or `logs/redis.log` (mode 600), then runs `down`'s plan, built from the record in its memory, for the process and the containers, and keeps the folder, so the logs can be read. The failure line names the saved file. It says where the folder is and that `down` removes it.

### Decision 8. Down

`down` builds a plan from `run.json` and what it finds, and then carries it out. The plan is a list a test can read.

0. **The record and the daemon.** `run.json` is read and checked as Decision 2 says. When it records a Docker daemon id, `docker info` must answer the same id; a `docker` pointed at another daemon would answer "no such container" for every id, which `down` would read as gone. Either refusal changes nothing.
1. **The server.** The pid in `run.json`, if a process with that pid is running, `ps -p <pid> -o command=` holds both the `bin/control-panel.js` of the checkout `run.json` names and `--run-id=<run id>`, and `ps -o lstart=` answers the start time `up` recorded. It gets a term signal, ten seconds, then a kill. A pid that fails the check is left and named in the output. A pid another user owns is alive (the signal check answers `EPERM`), so it is judged and left, never read as gone.
2. **A lifecycle worker.** The lifecycle lock in `<run>/data/backups/.lock` names its lifecycle run's id and its holders, each with the start time lifecycle reads from `/proc` (null where there is none). A holder whose start time differs from the one `/proc` gives now is gone, its pid another process's, and is skipped. A holder whose command line holds the checkout's `src/operations/catalog/lifecycle/_worker.js` and, as a whole argument, the lock's run id is stopped the same way. The worker's command line carries nothing of this run's own id: the lock's run id, in this run's folder, is what ties it to the run, and a worker of another run from the same checkout has another. From a checkout the only job that gets as far as a worker is a migration.
3. **The containers.** The ids in `run.json`, and the ids `docker ps -aq --filter label=tapestry.run-from-checkout.run=<run id>` answers. Each is inspected, and removed with `docker rm -fv` only if its label is this run's id. An id that fails, an inspect that answers with an error other than "no such container", and a label search that fails are each left and named, so `down` exits 1 and keeps the folder.

Each pid's check is asked again right before each signal, so a pid that comes to belong to another process during the ten seconds gets no kill.
4. **The folder.** Deleted when its `run.json` names it and steps 1 to 3 left nothing running. If something was left, the folder stays, so that `run.json` is still there for the next `down`.

`down` exits 0 when nothing of the run is left, and 1 when it left something or found no `run.json`.

### Decision 9. What the doc says about the firmware and the first migration

Firmware goes in by `lifecycle seed-firmware`. `POST /api/firmware/install` with local trust off answers success and installs nothing (ADR 0070, Decision 5 and its open question), and the doc says so in the list of what a run from a checkout doesn't run.

The doc puts `lifecycle migrate --migration tapestry-keys` before `lifecycle seed-firmware`. On an empty graph the migration has no node to change, so it takes no backup, and it adds the `tapestry_key` rule. Run after data exists it may want a backup first, and a backup can't be taken from a checkout. `up` does not run it: it is an operation, an admin runs it signed in, and its change entry should name that admin.

The doc tells the reader to make the admin's key with `tapestry key new` in a `TAPESTRY_HOME` of their choosing and to delete that folder themselves. The key can't live in the run folder, because `up` wants the folder empty and the key comes first.

### Where the code and the design may differ

The developer records here any part this ADR names that turned out to need another shape, with why. Three are likely:

- **APOC.** If the 5.26 image's `NEO4J_PLUGINS` reaches for the network, the container's command copies the jar from `labs/` to `plugins/` itself before it starts Neo4j. Either way the live run checks `RETURN apoc.version()` with the machine's network as it is, and the test plan's step for it says which way was built.
- **The migration's order.** If `lifecycle seed-firmware` on an empty graph with the migration not yet run leaves every node with its key and the migration then needs no backup, the doc can give either order. The live run tries the documented order only.
- **The port check on Linux.** A listener on every interface may or may not block a bind to `127.0.0.1` on the same port, by platform. The check is a courtesy. The start itself is what fails.

What the build changed from the text above, each with its reason:

- **APOC, as built.** The Neo4j container gets `NEO4J_PLUGINS=["apoc"]` and nothing else for APOC: no copy of the jar and no `unrestricted` setting, since the container's own Neo4j runs `apoc.periodic.iterate` with an allowlist alone. The live run's `RETURN apoc.version()` settles whether the image reached for the network.
- **Three of the template's keys are left out of the example conf.** `BRAINSTORM_NODE_BIN` is read by the container's shell scripts alone, and its value, node's own path, can sit under `/usr/local`, which AC8 forbids in the conf. `STRFRY_PLUGINS_BASE` and `STRFRY_PLUGINS_DATA` name strfry's folders, and strfry is not run. `BRAINSTORM_NEO4J_BROWSER_URL` names a port that is not published. The example adds `REDIS_HOST`, `REDIS_PORT`, `BRAINSTORM_RELAY_PUBKEY`, `BRAINSTORM_RELAY_NPUB` and `BRAINSTORM_PUBLISH_LOCAL_ONLY`, which the container gets from its entrypoint, its first-start script or its environment.
- **The check for a container of the run's names comes after `run.json` is written.** The test plan's RF3 wants `run.json` before any call to Docker, and the check is one. So a refusal for a name already taken leaves the run folder, as any failed step does, and `down` removes it; nothing else is made by then.
- **Redis is waited for by `PING`, not by a connection alone.** Docker Desktop's port proxy accepts a connection before Redis inside the container listens.
- **The wait for Neo4j also stops when its container stops.** Every fifth try `up` inspects the container, so a container that dies (the live run's L19) fails the step at once instead of after three minutes.
- **`down` and `status` refuse a `run.json` that names another folder outright.** AC11 says such a folder is not deleted; the build also stops no pid and removes no container on its word, since the record was not made for that folder.
- **A lifecycle lock holder that fails its check keeps the folder, as the server's pid does.** `down` names it and exits 1, so `run.json` stays for the next `down`.
- **The three ports must differ.** The same port given twice is a usage error.
- **`SecureKeyStorage` is given its master key and kind of store.** The script deletes `RELAY_KEY_MASTER_KEY` and `RELAY_KEY_STORAGE` from its own environment as Decision 5 says, and the key's module also hands the class the file's master key and `encrypted-file`, so a caller of the module (a test) gets the same store whatever its environment holds.
- **`status` prints one JSON object,** pretty-printed, as `up` prints one, so an agent reads both the same way.

What the review's fixes changed, each with its reason:

- **A failed `up` cleans up from its record in memory.** The first build read `run.json` back, which another run could have replaced (review finding 1).
- **`'` in a path is refused by `up`,** since the renderer passes it and `getConfigFromFile` stops at it (finding 3).
- **Start times, the lock's run id and a check before each signal** guard against a reused pid (finding 4). `ps -o lstart=` is the server's start time on both platforms; lifecycle's lock records `/proc`'s, so a holder is compared only where `/proc` exists.
- **`run.json` is checked on read, and `inspect` reads labels as JSON** (finding 5). A container with no label once read its running state as its run id.
- **Ready is the server's own log line** (finding 6).
- **The run's `TMPDIR`, no parents made for `--run-dir`, the owner check and the Docker daemon id** are from the review's small things (finding 8).
- **Each container's log is saved before a failed `up` removes it** (the live run's L19, where the failure line pointed at a container `up` then removed).

## Consequences

- A developer or an agent with Docker and a checkout gets an instance in one command and loses it in one, with no image built.
- The command is the first thing that boots `bin/control-panel.js` and `lib/config.js` from a checkout against a live Neo4j and Redis. Stories 68 and 70 held those two files by text alone, and this story's live run closes that.
- The schema has one list of statements again for the two ways an instance starts. `expectedNeo4jSchema.js` is still kept by hand, and the gate now fails when it and the setup script disagree.
- The run's containers are found by a label. Someone who removes a container by hand, or deletes `run.json`, leaves `down` with nothing to go on. The doc gives the label, so the rest can be found with `docker ps --filter`.
- The instance has no relay, no search index, no task queue and no UI build. A route that needs one fails as it would in a container with that service down. Routes that fetch from outside relays when called take their relay lists from the settings' shipped defaults as well as the conf, so the doc promises no outside connection at start and at rest, which the live run checks, and makes no promise for every route.
- Lifecycle's backup and restore stay container-only. A graph made on a run from a checkout can't be backed up there, and goes with `down`.
- The live acceptance is run by hand and recorded in the review. A change to the script that the stack-free suite can't see is caught only by running it again, and the test plan says when that is owed.
- `scripts/scratch-stack.sh` stays. It runs a checkout's `src/` inside the real image, with strfry and nginx, and the suites that use it need those.
- Redis and the run folder are what another user's process on a shared machine could reach: the folder is mode 700 and owned by the developer, and Redis takes any local connection (Decision 3). A run from a checkout is for a machine whose users trust each other, and the doc says so.

## Follow-ups

- **A Redis password.** The server's Redis client in `bin/control-panel.js` takes a host and a port alone. Once it reads a password (from the conf, as it reads `NEO4J_PASSWORD`), `up` makes one per run beside the other two secrets, hands it to the Redis container in a mounted conf file, off its command line, and writes it to `brainstorm.conf`. That change is under `bin/`, which this story leaves untouched.
