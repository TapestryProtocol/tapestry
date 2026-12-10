# ADR 0068: The server takes its paths from its settings

**Status:** Proposed
**Date:** 2026-12-09
**Story:** `engineering-team/stories/graph-operations-first-slice/68-paths-from-settings.md`
**Builds on:** ADR security-auth-exposure/0005 (Decision 5, `BRAINSTORM_CONF_PATH`), ADR tapestry-lmdb-protocol/0003 (the store under `BRAINSTORM_BASE_DIR`, and the legacy store taken in once), ADR graph-operations-foundation/0001 (Decision 12, how a suite is found)

## Context

1. **What the run needs.** Story 71 starts an instance from a checkout against plain Neo4j and Redis containers. Its instance must read and write nothing outside the folders and files its settings name, and need nothing at the container's paths. This story makes that possible for the server's own process. It starts nothing and documents no command.
2. **The container must not move.** Every brain runs in its container. With none of the new settings given, the server must load the same modules and write the same files as today.
3. **What the container's environment already holds.** `config/brainstorm.conf.template` sets `BRAINSTORM_BASE_DIR="/var/lib/brainstorm"` and `BRAINSTORM_LOG_DIR="/var/log/brainstorm"` and exports both. `docker/entrypoint.sh` writes a start script that sources the conf and then runs node, so both are in the server's environment in every container, with those values. `bin/install.js` writes the same two values for an install outside Docker. `BRAINSTORM_CONF_PATH` is set by tests only.
4. **Where node finds a module.** The image copies the repo to `/usr/local/lib/node_modules/brainstorm/` and runs `npm install` there, so `nostr-tools` and `ws` sit in `/usr/local/lib/node_modules/brainstorm/node_modules/`. No folder under `src/` has a `package.json` or a `node_modules` of its own. A bare `require('nostr-tools')` from any file under `src/` walks up to that folder and loads the file the install path names.
5. **The paths in the code.** The story's Background lists them: 22 modules loading by the install path; 37 files the server's process loads that hold the data folder, three of them reading `BRAINSTORM_BASE_DIR` already; two conf readers on the boot path that ignore `BRAINSTORM_CONF_PATH`; the router's config file; three sites that write the events log's path into a string; and the reads at `$HOME` and `/etc/brainstorm`.
6. **The tests.** About 40 suites and helpers name `/var/lib/brainstorm`, and 13 hook module loading. Several redirect `fs` calls by the literal default path (`test/helpers/routeWalk.js`, `test/helpers/sbaRouteChain.js`, `test/publish-switch-uploads.test.js`, the router suites). The harnesses map the install path to the checkout in `Module._resolveFilename`. `test/helpers/operationsHarness.js` records `finalizeEvent` only for a load whose request is the bare name `nostr-tools`.
7. **The conf bug.** `getConfigFromFile` takes its quoted match only when the value is not empty, so `KEY=""` falls to the unquoted match and answers `""`, two characters.

## Options considered

### For the modules

- **A setting that names the modules folder.** Every site keeps a path and reads a setting for its start. It adds a setting the container never needs, and 22 sites still build a path by hand.
- **Load by name.** Node's own lookup finds the same file in the container (Context 4) and the checkout's `node_modules` from a checkout. `bin/control-panel.js` and lifecycle's `_identity.js` already do it. Chosen.
- **Keep the install path first and the bare name second, everywhere.** Eight files do this today. It keeps a path the checkout never has, and from a checkout on a machine that also holds an install it loads the install's copy.

### For the data folder

- **A setting per site.** Six sites have one. Story 71 would set a dozen variables, and a new site would need a new one.
- **One helper over `BRAINSTORM_BASE_DIR`, used by every site in the server's process.** The container already exports the variable with today's value, so nothing moves there. Chosen.
- **The helper for the boot path only.** A route called later would still write under `/var/lib/brainstorm`, or fall back to the home folder as `src/api/assistant/avatar.js` and the customer backups do when that folder can't be made.

### When the helper reads the environment

- **When the module loads.** One read. Tests set and unset the variable between cases in one process, and a constant would hold the first value.
- **When it is called.** Chosen. A site that reads its own setting at load today (`settings.js`'s `SETTINGS_PATH`, `selfMapChoice.js`, `firmware/ready.js`, `scheduled-tasks/index.js`, `negentropyPresets.js`) keeps that moment, so the suites that set the variable before loading it pass as they do now.

### For the three modules that already read `BRAINSTORM_BASE_DIR`

- **Leave them.** Three copies of the default stay in the code, and the test that no file holds the path in a string needs three exceptions.
- **Call the helper at the moment each reads the variable today.** The same variable, the same default, the same moment. Chosen.

### For the two conf readers on the boot path

- **Leave them reading `/etc/brainstorm.conf`.** On a laptop the file is absent and both fall back. On a machine that holds an install, a run from a checkout reads that install's conf, its Neo4j password included.
- **Read the file `BRAINSTORM_CONF_PATH` names.** One conf for every reader, as ADR security-auth-exposure/0005 Decision 5 set for `getConfigFromFile`. Chosen.

### For files read only if present

- **A setting for each.** Six more settings for files a run never has.
- **A setting where a read can bring another instance's state into the run, and none where the read is never reached.** Chosen; Decision 6 sorts them.

### For the empty quoted value

- **Filter the admin list where it is read.** Lifecycle does. The reader still answers `""` for every other key written empty.
- **Fix the reader.** An empty quoted value answers the default. Chosen, with the admin routes saving only keys, so a list that already holds the entry loses it.
- **Answer the empty string.** A caller with a default of `null` or `'neo4j'` would get `''` where an absent key gives the default. Bash reads `KEY=""` and an absent key the same way under `${KEY:-default}`, and the shell scripts read the same file.

## Decision

### Decision 1. Modules load by name

Each of the 22 modules calls `require('nostr-tools')` or `require('ws')`. A module that declared `NOSTR_TOOLS_PATH` or `WS_PATH` keeps the constant with the bare name as its value, and `src/api/_shared/relaySource.js` still exports both for `src/api/event/eventReadPath.js`. A site that tried the install path and then the bare name makes one call. `src/middleware/auth.js` keeps its outer `try`, so it loads with `_verifyEvent` null when the module is missing. `CONTAINER_MODULES` in `src/api/dlist-curation/update.js` goes. Where a module loaded on first use it still does.

### Decision 2. `src/lib/instance-paths.js`

One module answers where the instance's files are. It requires `path` and nothing else, and reads the environment on each call. An empty value counts as unset. A value is used as given and is not resolved against the working folder.

| Function | Setting | Unset |
|---|---|---|
| `dataDir()` | `BRAINSTORM_BASE_DIR` | `/var/lib/brainstorm` |
| `dataPath(...parts)` | `path.join(dataDir(), ...parts)` | |
| `logDir()` | `BRAINSTORM_LOG_DIR` | `/var/log/brainstorm` |
| `confPath()` | `BRAINSTORM_CONF_PATH` | `/etc/brainstorm.conf` |
| `routerConfigPath()` | `BRAINSTORM_ROUTER_CONFIG_PATH` | `/etc/strfry-router-tapestry.config` |

`BRAINSTORM_ROUTER_CONFIG_PATH` is new, named after `BRAINSTORM_ROUTER_PLUGINS_DIR` in the same file. The other three exist.

### Decision 3. Every site in the server's process takes the data folder from the helper

The rule: a file under `src/api`, `src/utils`, `src/middleware`, `src/lib`, `src/config` or `src/operations`, and `src/pipeline/tagging-edges/state.js`, `src/manage/taskQueue/queue/entryResolver.js` and `bin/control-panel.js`, holds no `/var/lib/brainstorm` in a string. That is 37 files today.

- A site with no setting calls `dataPath()` where it uses the path. A module constant becomes a small function: `SECURE_KEYS_DIR` in `assistantKeys.js`, `ROUTER_STATE_PATH` in the two router files, `PREFS_DIR`, `USER_PREFS_DIR`, `EXPORTS_DIR`, `GENERATED_DIR`, `CUSTOMERS_DIR` in `customer-schedule/index.js`, and `CONFIG_PATH` in `entryResolver.js`. `SecureKeyStorage` and `CustomerManager` read it in their constructors, after the `config` they are given.
- A site with a setting of its own keeps the setting and the moment it reads it. Its default becomes its place under `dataDir()`: `secure-keys` for `TAPESTRY_SECURE_KEYS_DIR`, `backups` for `TAPESTRY_BACKUPS_DIR`, `scheduled-tasks.json`, `firmware-on-boot.installed`, `negentropy-presets.json`, `tagging-edges`.
- `settings.js`, `tapestry-store.js` and `selfMapChoice.js` call `dataDir()` where they read `BRAINSTORM_BASE_DIR` today.
- `bin/control-panel.js` mounts `/generated` on `dataPath('generated')`, read once at start.

Three files under those folders stay as they are: `src/utils/customerManagerCli.js` and `src/utils/mergeDefaultCustomers.js` are command-line tools with `CUSTOMERS_DIR` of their own, and nothing loads `src/api/auth/signUpNewCustomer_backup.js`.

### Decision 4. One conf for the boot path, and the logs where `BRAINSTORM_LOG_DIR` says

`lib/config.js` and `src/utils/brainstormConfig.js` read `confPath()`. When that file is missing, `brainstormConfig.js` fills its table with `dataDir()` and `logDir()`, so `get('BRAINSTORM_LOG_DIR')` answers the environment's value and `structuredEvents.js` logs there. `scheduled-tasks/index.js`, `customer-schedule/index.js` and `entryResolver.js` build the events log's path from `logDir()`. The sites that already read `process.env.BRAINSTORM_LOG_DIR` in line stay as they are.

`lib/config.js` still loads `.env` from the folder the server is started in. That folder is chosen by whoever starts the server; story 71's command chooses it.

### Decision 5. The router's config file

`routerConfig.js` and `routerStatus.js` call `routerConfigPath()` and `dataPath('router-state.json')` each time they read or write. The setting steers the server only. `docker/supervisord.conf` and `docker/entrypoint.sh` name `/etc/strfry-router-tapestry.config` themselves, and no container sets the setting.

### Decision 6. Files read only if present

| File | Read by | Treated |
|---|---|---|
| `$HOME/.tapestry/lmdb` | `tapestry-store.js`, which takes its entries in and renames the folder aside | New setting `TAPESTRY_LMDB_LEGACY_PATH` names the folder. Unset, today's. A developer's laptop may hold one from an earlier run, and a throwaway instance must not take it in or rename it. |
| `/etc/brainstorm/secure-storage.env`, `$HOME/.brainstorm/secure-storage.env`, `config/secure-storage.env` | `bin/control-panel.js`, the first found, into the environment | New setting `BRAINSTORM_SECURE_STORAGE_ENV` names one file, and when it is set no other is tried. Unset, today's three. The file can name the key store's kind and its master key. |
| `/etc/brainstorm/relay-master.key`, `$HOME/.brainstorm/relay-master.key` | `secureKeyStorage.js`, when neither `RELAY_KEY_MASTER_KEY` nor `<the key folder>/.master-key` gives a master key | Left. A store with its master key beside it, as the container's first start writes it, never reaches them. |
| `$HOME/.ssl/localhost.key` and `.crt` | `bin/control-panel.js`, when `USE_HTTPS=true` | Left. Read only with that setting. |
| `$HOME/brainstorm-generated`, `brainstorm-backups`, `brainstorm-restore-uploads`, `brainstorm-restore-sets` | `avatar.js` and the customer backup routes, when their folder under the data folder can't be made or written | Left. Under a data folder the run owns they are never reached. |
| `/etc/systemd/system/processAllTasks.timer` | `selfMap.js`, an `existsSync` | Left. It reads nothing from it. |

`bin/control-panel.js` can't be loaded without starting the server, so its list of files comes from `secureStorageEnvFiles()` in `instance-paths.js`, where a test can call it. `tapestry-store.js`'s `legacyPath()` reads the new setting.

### Decision 7. What stays at the container's paths

These are known limits of a run from a checkout. Story 71's doc names them.

- **Scripts started by the install path.** About 35 JavaScript files and 45 shell scripts start or name the algorithms, the pipeline, negentropy, customer jobs and the strfry toggle through `BRAINSTORM_MODULE_BASE_DIR` or the written install path, and write under `/var/lib/brainstorm` and `/var/log/brainstorm` themselves (`src/algos/`, `src/pipeline/` other than `tagging-edges/state.js`, `src/manage/` other than `entryResolver.js`, the other files in `bin/`). They need strfry or the task queue. The tagging-edges wrapper script keeps `${TAGGING_EDGES_STATE_DIR:-/var/lib/brainstorm/tagging-edges}`, which is `state.js`'s answer in every container.
- **Routes that read a file under `/etc` when called.** `/etc/whitelist.conf`, `/etc/blacklist.conf`, `/etc/graperank.conf`, `/etc/strfry.conf`, `/etc/strfry-router.config`, Neo4j's conf folder (`NEO4J_CONF`), and `/etc/brainstorm.conf` read or written directly by the debug handlers in `auth.js` and `debug.js`, `taskDashboard`, `customerManager.js` and `customerRelayKeys.js`. ADR security-auth-exposure/0005 left the debug handlers alone, and so does this.
- **The task queue.** `/etc/brainstorm-task-queue.json` is read only with `TASK_QUEUE_ENABLED=true`.
- **Lifecycle's key folder apart from the server's.** `TAPESTRY_SECURE_KEYS_DIR` steers lifecycle's reads and not `assistantKeys.js`. A run sets `BRAINSTORM_BASE_DIR` and leaves it unset, and both read `secure-keys` under the data folder.

### Decision 8. An empty quoted value answers the default

In `getConfigFromFile`, a quoted match is taken whenever it matches. When the value between the quotes is empty the function returns `defaultValue` there, without the unquoted match and without bash. Nothing else in the function changes: a quoted value with content, an unquoted value, an absent key and `KEY=` read as before, and the key's value is still never logged.

`handleAddAdmin` and `handleRemoveAdmin` in `src/api/admin/index.js` keep only entries that match `^[0-9a-f]{64}$` in the list they save. `getAdminPubkeys` is not changed. Lifecycle's `realPubkeys` stays; its comment about the reader is brought up to date.

The story's AC9 says what each caller sees.

### Where the code and the design may differ

The developer records here any site this ADR names that turned out to need another shape, with why.

- Decision 1: `src/middleware/auth.js` keeps its own load of nostr-tools in a `try`, and with nostr-tools unfindable from that file it loads with no signature check. With nostr-tools missing from every file it can't load, now or before this change: it requires `src/utils/customerManager.js`, which requires `src/utils/customerRelayKeys.js`, which loads nostr-tools at its top. PS2 hides nostr-tools from `auth.js` alone.
- Decision 3: where a folder was a module constant and nothing else named it, it became a function read at use. Three exported constants went with it: `avatar.js` exports `generatedDir()` for `GENERATED_DIR`, and lifecycle's `_store.js` (`DEFAULT_DIR`) and the tagging-edges `state.js` (`DEFAULT_STATE_DIR`) export no default, since `backupsDir()` and `stateDir()` answer it. Nothing outside those files used the three.
- Decision 4: `src/api/scheduled-tasks`, `src/api/customer-schedule` and `src/manage/taskQueue/queue/entryResolver.js` each export `eventsPath()`, so the test reads the events log's place from the module.
- Decision 4: the parser in `src/utils/brainstormConfig.js` reads `KEY=value` lines and never read `export KEY=value`, which `lib/config.js` reads. That is unchanged.
- Decision 4: `lib/config.js`'s `getConfigValue` and the bash read at the end of `getConfigFromFile` pass the conf's path to bash as an argument (`execFileSync` with `source "$1"`), where each put it into the command unquoted. Once the path comes from a setting it can hold a space, and the old command read no value from such a path. A path without a space reads as before.
- Decision 6: the loop that loads the first `secure-storage.env` found stays in `bin/control-panel.js`. It needs `fs` and `dotenv`, and `instance-paths.js` loads only `path` (Decision 2). The test holds the statement that takes the list and the one loop that walks it.
- Decision 8: the admin routes clean the list as lifecycle's `realPubkeys` does: each entry trimmed and lower-cased, then kept if it matches `^[0-9a-f]{64}$`, once each. The story asks for 64-character hex keys and this is still that, but an upper-case key or one with a space around it is saved in lower case where the decision as written dropped it. A sign-in's key is always lower-case hex (`nostr-tools` won't hash an event whose pubkey is not), so neither form granted anything before; kept, it grants what the owner wrote it for, and the routes and a lifecycle restore now save one list the same way. `POST /api/admin/remove` looks the key up in the cleaned list, so a key saved in upper case can be removed.

## Consequences

- A server started from a checkout with `BRAINSTORM_BASE_DIR`, `BRAINSTORM_LOG_DIR`, `BRAINSTORM_CONF_PATH`, `BRAINSTORM_ROUTER_CONFIG_PATH`, `TAPESTRY_LMDB_LEGACY_PATH` and `BRAINSTORM_SECURE_STORAGE_ENV` set, and its master key in its key folder, loads its modules from the checkout and opens its own files only under those names. The routes and scripts in Decision 7 are the exception, and a run from a checkout doesn't call them.
- The container sets `BRAINSTORM_BASE_DIR` and `BRAINSTORM_LOG_DIR` to the defaults and none of the others. Every path there is the one it was.
- A deployment that set `BRAINSTORM_BASE_DIR` to another folder would see 34 more files follow it. The conf template and `bin/install.js` write `/var/lib/brainstorm`, and the conf is sourced after the container's own environment, so no deployment made from this repo does.
- From a checkout with no conf, `structuredEvents.js` used to log under `/var/log/brainstorm` whatever `BRAINSTORM_LOG_DIR` said. It now follows the setting. With a conf present nothing changes.
- A suite that sets `BRAINSTORM_CONF_PATH` now steers `lib/config.js` and `brainstormConfig.js` too. `config.neo4j` and `TASK_QUEUE_ENABLED` come from the suite's conf where they came from the defaults. The test plan says how that is checked.
- `operationsHarness.js`'s spy now sees `finalizeEvent` calls from the modules that loaded `nostr-tools` by the install path. A suite that asserts nothing was signed checks more code than before.
- The harnesses' mapping of the install path is no longer needed for any module under `src/` to load. It stays for the suites that use it for other files.
- A conf key can no longer be set to empty on purpose through `getConfigFromFile`: empty and absent read the same. No caller tells them apart today, since the old answer for empty was two quote characters. `BRAINSTORM_PUBLISH_LOCAL_ONLY` documents an empty value as present; that holds for the environment, which this does not touch. In the conf an empty value now reads as absent: the guard is off either way, and its source reads `default` where it read `configuration`.
- An admin list saved with a `""` entry keeps it until the next add or remove. Nothing rewrites `settings.json` at start.
