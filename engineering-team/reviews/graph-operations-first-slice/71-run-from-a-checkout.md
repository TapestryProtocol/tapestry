# Review: Story 71, one command starts an instance from a checkout, and one takes it down

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff origin/staging...HEAD` (the story's three commits, `a56efbc6a`, `e9ac5cee3`, `437ed9de6`; 18 files). The branch's base is `cc01ad418`, and `origin/staging` (`eb955c37c`) has moved on since, so the two-dot diff also shows staging's later commits backwards. They aren't this story's.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/run-from-checkout.test.js` in the worktree: 49 passed, 0 failed, 0 skipped. On a `git archive` copy: 47 passed, 2 skipped (RC5 and RG1 need git).
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `git status` in the worktree was empty after every run.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0071, the script and its ten modules, the example conf, the doc section and the suite. Beside the diff: `bin/control-panel.js` from the session setup to the two `listen` calls, `getConfigFromFile` and `getAdminPubkeys`, `src/utils/secureKeyStorage.js`, the lifecycle lock in `_store.js` (`startTimeOf`, `holderAlive`, the holders it writes), `runDetached` in `_jobs.js`, and the CLI's command table.
- [x] Every `process.env` name and every `getConfigFromFile` key read in `bin/control-panel.js`, `lib/`, `src/middleware/`, `src/lib/`, `src/api/lifecycle/`, lifecycle's catalog and the key store was listed and checked against the rendered conf and Decision 6's ten settings. Each one the boot path needs is set. `DOMAIN_NAME`, `USE_HTTPS`, `ALLOW_INDEXING`, `NODE_ENV` and `LOG_LEVEL` are left to their defaults.
- [x] The 26 names in `setup/neo4jConstraintsAndIndexes.sh` were compared with `expectedNeo4jSchema.js` outside the suite, by `grep` and `sort`: the same 26.
- [x] 124 mutation runs, one at a time, on a copy of `HEAD` in a scratch folder (`git archive`), each file put back after its run. Section Mutations lists them.
- [x] Four probes outside the suite, on the same copy, with a stand-in for Docker and for the process table (findings 1, 3 and 5).
- [ ] No container was started, no image pulled and `up` was not run for real. The live run of the test plan's Part 2 is the coordinating session's, and its record goes at the end of this file.

## Spec and ADR adherence

- [x] **AC1, the command.** Parsed as the story says. A bad key is named by its flag, and A02 (the value echoed) is killed. Five loosenings of the parser survive (finding 8).
- [x] **AC2, the run folder.** Mode 700, `run.json` first and mode 600, a folder inside the checkout refused with symlinks followed (F01 to F05 killed). `up` refuses any folder that holds anything, so `--run-dir` at the home folder, `/` or a parent of the checkout is refused before a byte is written.
- [x] **AC3, the containers.** Both publish on `127.0.0.1` alone, Neo4j's HTTP port is not published, the password goes by `--env-file`, both carry the label, and neither has `--rm`. Each of D01 to D11, D13 and D14 is killed by RD1.
- [x] **AC4, the ports.** Checked before anything starts (U09 killed). The check is a courtesy, as the ADR says. What follows from that for readiness is finding 6.
- [x] **AC5, the secrets.** Read for every path a secret takes. The password reaches Docker in a file and the driver in memory. The session secret reaches the server in its environment and in the conf. The renderer gets its values in a child's environment. No `docker` argument, no spawn argument, no line of `run.json`, no `say` and no `print` holds one, and a failure's message is Docker's last line of stderr, the renderer's own line (which names a variable) or the driver's. `getConfigFromFile` logs a key's name and never its value, so `server.log` gets names. D03, U07, U08, C14 and K03 put a secret on a command line, on stderr, in a third file, in a refusal and in `run.json`, and each is killed.
- [x] **AC6, the assistant's key.** Stored by the real class in the suite and read back by a new instance. The class writes its file with mode 640 in a folder the script has already made 700. The read-back check itself is not held (K06, finding 7).
- [x] **AC7, the constraints and indexes.** One list, read each run, each statement alone, the names checked after (H01 to H03 killed).
- [x] **AC8, the conf.** It renders, `bash -n` passes, and the server's own reader answers the run's values for the paths the suite tries. A path with an apostrophe in it is read wrongly (finding 3).
- [x] **AC9, the server.** The environment is PATH, LANG, the conf's assignments and the ten, and nothing else (C04, C12 killed). `CONTROL_PANEL_HOST=127.0.0.1` and `TAPESTRY_LOCAL_TRUST=off` are held three ways (C01 to C03). `bin/control-panel.js` has two `listen` calls and both take the host, and with the task queue off the server starts no other listener.
- [ ] **AC10, ready, or cleaned up.** The clean-up of a failed `up` can remove another run's server and containers (finding 1). "Ready" can be another program's answer (finding 6).
- [ ] **AC11, down removes what up made, and only that.** True for a `run.json` that `up` wrote and nobody edited: the folder check, the label check and the command-line check are each killed when loosened (U02, X01, X02, X04, X05, S01, S02). Three things fall short of "only that": pid reuse (finding 4), a `run.json` whose fields aren't what `up` writes (finding 5), and the failure paths of Docker, which no test holds (finding 7).
- [x] **AC12, status.** Prints no secret (T03 killed) and calls only `inspect`, `ps` and the process table. Its two `ours` answers are not held (finding 7).
- [x] **AC13, the doc.** The commands exist in the CLI's table, the order is the migration and then the seed, the anchor in `docs/CONFIGURATION.md` exists, and the list of what isn't run has the seven things the story asks for. One sentence claims more than the instance gives (finding 2), and three wrong values in the doc pass the suite (finding 8).
- [ ] **AC14, the live run.** Not done here.
- [x] **AC15, the rest is untouched.** The three commits change nothing under `src/`, `bin/`, `lib/`, `docker/`, `setup/`, `firmware/`, `clients/` or `tools/`, nor the Dockerfile, the compose files, the conf template or `docs/GRAPH_RULES.md`. RG1 holds it against the merge base.
- [x] **Hard rules.** No person's name, no task id and no private path is in the added lines or the three commit messages. The story's Background names the folder `docs/loom/`, which is a path in this repo.

## Findings

### Blocking

1. **A failed `up` cleans up by the `run.json` on disk, which may be another run's.** The catch block of `up` calls `planDown` with `RF.readRunJson(runDir) || record`. The record in memory is this run's and is always at least as new as its own file. The file on disk is whatever is in the folder now. Probe: `up` number one waits for Neo4j. A `down` takes its folder and containers, and a second `up` with the same folder starts and is ready. Number one then sees its container gone and fails. Its clean-up read the second run's `run.json`, sent the second run's server a term signal and removed both of the second run's containers. Two `up`s started at once in one folder reach the same place, since the loser of the container name reads the winner's file. AC10 says a failed `up` "removes the containers it started".

   Fix: `planDown({ runDir, record, … })`, the record in memory, in that catch block. The suite passes unchanged with that line (U12), so add a test: fail `up` after another run's `run.json`, containers and pid are put in its folder, and expect none of them touched.

### Non-blocking

2. **Redis has no password, and the doc says more than that allows.** The doc says `TAPESTRY_LOCAL_TRUST=off` judges every request by its sign-in "since every process on the machine and every page open in its browser can reach loopback". The session store is the run's Redis, published on `127.0.0.1:<redis port>` with no authentication. A process on the machine can ask the server for a sign-in challenge, which gives it a signed cookie for a session of its own, and then write `authenticated` and an admin's pubkey into that session's key in Redis. Run by the same user it gains nothing, since that user can read the conf. Run by another user of the machine, it is an admin with no key. A page in a browser can't do it: Redis drops a connection that opens with an HTTP request line. `bin/control-panel.js` makes its Redis client with a host and a port alone, so a password needs a change under `bin/`, which AC15 rules out here.

   Fix: say it in the doc beside the two settings and in the ADR's Consequences: Redis and the run folder are what another user's process on a shared machine could reach, and the instance is for a machine whose users trust each other. Raise a follow-up for the server to read a Redis password, after which `up` can make one and hand it to the container in a mounted conf file.

3. **A run folder or a checkout whose path holds an apostrophe sends the server's paths outside the run folder.** The renderer refuses `"`, `$`, a backtick, a backslash and a line break. It passes `'`. `parseConf` then reads the whole value, so the environment is right. `getConfigFromFile` matches `KEY=["'](.*?)["']`, which stops at the first quote of either kind. Probe, with a run folder under `…/p3-it's-gjuFmO/run`: the environment's `BRAINSTORM_LOG_DIR` is the run's `logs/`, and `getConfigFromFile('BRAINSTORM_LOG_DIR')` and `('BRAINSTORM_BASE_DIR')` both answer `…/p3-it`. Whatever reads those two keys from the conf writes there, and `down` doesn't know the place. RE4 compares the two readers only for the path the suite makes.

   Fix: `runDirProblem` refuses a run folder, and `up` a checkout, whose path holds `'`, with a message that names the character. Add the case to RN5.

4. **Pid reuse is checked more weakly than the lock itself allows.** Three places.
   - The lifecycle lock writes each holder as `{ pid, startTime }`, and lifecycle's own `holderAlive` treats a changed start time as a reused pid. `lockHolders` in `down.js` keeps the pid and drops the start time. A worker's command line is `node <checkout>/…/_worker.js <job id>` with nothing of the run in it, so `isOurWorker` passes for a worker of any run from the same checkout. AC4 lets two runs stand side by side. A stale lock in run A whose pid now belongs to run B's migration worker gets B's worker stopped by A's `down`.
   - `stopProcess` checks the command line once, in the plan. Ten seconds later it sends the kill to whatever holds the pid then.
   - `run.json` records the server's pid with no start time.

   Each needs a pid reused inside a short window, so the chance is small, and the cost of the second is a kill signal to a stranger's process. Fix: `stopProcess` takes the check as a function and asks it again right before the kill. `lockHolders` keeps `startTime` and `planDown` skips a holder whose start time differs where `/proc` gives one. `up` records the server's start time (`ps -o lstart=` works on both platforms) and `down` compares it.

5. **`down` and `status` take every field of `run.json` on trust.** The folder check stops a copied file. It doesn't stop a file whose other fields are wrong, by a hand edit or a half-written tool.
   - `inspect` splits Docker's answer on spaces. A container with no label of ours prints an empty field, so the split shifts and its run id reads as `true` or `false`, its running state. Probe: a `run.json` with `"runId": "true"` and a container entry that names someone else's running container. `down` removed that container with `rm -fv`, deleted the folder and exited 0.
   - A `run.json` with no `checkout` makes `down` throw a `TypeError` from `path.join` in place of a refusal.
   - The server's pid is checked to be an integer and not to be positive. 0 and -1 reach `alive()`; the command-line check then fails for both, so nothing is signalled today.

   Fix: one function that reads `run.json` and refuses unless `runId` is 32 hex characters, `checkout` is an absolute path, `ports` are three ports, each container id is 12 to 64 hex characters and the pid is above 1. `down` and `status` both use it. `inspect` asks for `{{json .Config.Labels}}` and reads the label by its key, or puts a separator in the format that no id or label can hold. Y01 and Y02 survive today.

6. **"Ready" is any answer on the port.** `waitReady` passes when the pid is alive and a GET to the port is answered. A program that takes the server's port between the port check and the server's `listen` (minutes, when an image is pulled) answers that GET while the server is still starting. `up` prints the JSON and exits 0, and the server then dies on `EADDRINUSE`. The developer's `tapestry use` and sign-in go to the other program.

   Fix: after the first answer, look for the server's own line in `logs/server.log` ("running on HTTP port <port>") and check the pid again. That line is written from the `listen` callback, so only the run's server can have put it there.

7. **The parts that touch the machine, and three of the safety checks, have no test that fails when they break.**
   - `world.js` is the real Docker runner, the real `ps`, the real spawn and the log's mode. The suite hands `main` stand-ins, so none of it runs. Running Docker through `sh -c` survives (W02), though RD3's name says no call is a shell. So do `server.log` at mode 644 (W01), `ps -o comm=`, which would make every pid fail its check (W03), and another user's pid read as dead (W04). Each can be held with no Docker: a fake `docker` on a `PATH` of the test's that records its arguments, `commandLine` asked about a child the test spawns, and `spawnServer` given a one-line script.
   - A Docker that fails is read correctly by the code and by no test. Any `inspect` failure read as "gone" survives (D12), and so does a failed label search that says nothing (X09). With either, `down` on a machine whose Docker is stopped would delete the folder, `run.json` with it, and exit 0 with the containers still there. Add RX7: Docker answers with an error to `inspect` and to `ps`, and `down` deletes nothing and exits 1.
   - `carryOut`'s own check that the `run.json` on disk names the folder and the run can be removed whole (X03, X07), because `recordFor` checks first. It is the last check before `rmSync`. Test `carryOut` directly with a plan whose folder holds another run's file.
   - The key store's `console.log` lines reaching stdout survive (U16). AC10 promises one JSON object there. Capture `console.log` in RU1.
   - The read-back of the assistant's key can be skipped (K06). `status` answering `ours` for any live pid and any container survives (T01, T02). A substring match in place of a whole argument survives (S03).

8. **Small things.**
   - The doc's `--admin <nsec>`, `tapestry use http://127.0.0.1:7778` and default ports of 7778, 7687 and 6379 each pass RDOC1 to RDOC3 (O03, O05, O06). Pin the three default ports and the `use` line.
   - The parser: a name that starts with `-`, two equal ports, an empty `--run-dir=` and a flag given twice each survive (A05, A08, A12, A13). One line each in RA2.
   - "The run folder holds everything the instance writes" is true at start and through the documented steps. Six routes under `src/api/` and `lib/publish.js` write to fixed paths under `/tmp`, and the server gets no `TMPDIR`, so `os.tmpdir()` is the machine's. Word the sentence as the ADR words its promise about connections, and set `TMPDIR` to a folder of the run.
   - `mkdir` with `recursive` makes the parents of a `--run-dir` that don't exist, and `down` removes the run folder alone.
   - `down` reads the default folder under the system's temp folder without checking who owns it. On a Linux machine with a shared `/tmp` another user can put a `run.json` there. Refuse a run folder or a `run.json` that the caller doesn't own.
   - A `docker` pointed at another daemon between `up` and `down` (a changed context or `DOCKER_HOST`) answers "no such container" for every id. `down` reads that as gone, deletes the folder and exits 0. Recording `docker info --format '{{.ID}}'` in `run.json` and comparing it would catch it.
   - AC11 and the doc say "this checkout's `bin/control-panel.js`". The code uses the checkout that `run.json` recorded, which is the better choice, since a `down` from a second clone still works. The words should follow the code.
   - The wait for Neo4j can be made five hours, and the check that its container still runs removed, with no test failing (I02, I03). Redis not waited for survives too (U14). The live run's L19 covers the second.
   - The example conf with the admins also written as managers passes (E07), as does a renderer that is handed the caller's whole environment (C10). RE2's marker in the caller's environment could be given to the renderer's as well.
   - The branch is seven commits behind `origin/staging`. Nothing they change is read by this story's files; `lifecycle status` words its firmware lines differently there, which the live run's L6 and L8 will show.

### Left

1. The Neo4j password is in the container's environment, which `docker inspect` shows. The ADR says so, and says who can run Docker can read the run folder.
2. `SecureKeyStorage` writes the assistant's file with mode 640 and would make its folder 750. The script makes the folder 700 first, inside a run folder that is 700.
3. The server's children are not stopped by `down`: it signals one pid. With the task queue off the only detached child is a lifecycle worker, which the lock check covers.
4. `down` ignores an interrupt while it works, by the same handler `up` uses. At worst it takes about twelve seconds for each process it stops.
5. Five survivors change nothing a reader of the story would call wrong: A01 (an nsec refused by the general message, its value still not echoed), F06 (the checkout is refused as a folder that holds something), F07 (the four inner folders at the default mode, inside a 700 folder), F09 (a file given as the run folder) and X10 (a dead lock holder judged and skipped).

## Mutations

Ids: A in `args.js`, F in `run-folder.js`, D in `docker.js`, X and Y in `down.js`, S in `server.js`, C and V in `conf.js`, E in the example conf, K in `assistant-key.js`, H in `schema.js`, U, T and I in `scripts/run-from-checkout.js`, W in `world.js`, O in `docs/DEVELOPMENT.md`, with R01, L01 and G01 one each in `docker.js` (twice) and `run-folder.js`. Each ran against `test/operations/run-from-checkout.test.js` alone.

124 runs, 91 killed and 33 survived.

Killed (91): A02 to A04, A06, A07, A09 to A11; F01 to F05, F08; D01 to D11, D13, D14; X01, X02, X04 to X06, X08; S01, S02, S04 to S09; C01 to C09, C11 to C15; V01; E01 to E06; K01 to K05; H01 to H03; U01 to U05, U07 to U11, U13, U15; T03; I01; R01, L01, G01; O01, O02, O04, O07.

What the killed ones were:
- A: a bad key's value echoed; hex kept in upper case; a name of 41 characters or with `/`, `.` and `_`; `up` with no `--admin`; a port of 0 or 99999; `down` taking `up`'s flags; a default port of 7778.
- F: a folder inside the checkout or with something in it allowed; the run folder at 755 and its files at 644; symlinks not followed; another default folder name.
- D, R, L: Bolt or Redis published on every interface; the password as `-e` on the command line; Redis without the label; usage reporting on; no memory limit; a heap larger than the limit; `--rm`; Neo4j's HTTP port published; no APOC; another image for either; another label; `rm -f` without `-v`; an existing container's name never seen.
- X, G: a container removed whatever its label; a pid or a lock holder stopped whatever its command line; the folder deleted with something left; containers found by label alone ignored; a gone id removed anyway; the lock looked for in another folder.
- S: the run id or the checkout's path dropped from the server's check; a kill after one second, a kill first, never a kill; the server's working folder the checkout; not detached; a dead server waited on.
- C, V: the server on every interface; local trust on or unset; the caller's whole environment passed; `HOME`, `TAPESTRY_API_BASE` or `MEILI_URL` unset; `TA_PUBKEY` set; the first admin made owner; one admin of two; a four-byte session secret; a fixed password; a render failure that prints the values; conf lines the reader can't read skipped; a conf value with a `$` read as given.
- E: the task queue on; publishes allowed out; a real relay in two places; Redis and Bolt at the container's addresses.
- K: the master key at 644 or of 8 bytes; another slot; the nsec in the answer; the master key taken from the environment.
- H: missing names not refused; the statements in one call; indexes not checked.
- U, T, I: `run.json` not written first; a `run.json` that names another folder accepted; a failed `up` deleting its folder; containers or the pid not recorded as they start; the password on stderr; a third file with a secret; ports not checked; `down` always exiting 0; a container of the run's name removed by `up`; a second line on stdout; the schema sent to port 7687; `status` printing the conf; an interrupt between steps ignored.
- O: the seed before the migration; the install warning or Meilisearch dropped; a command that doesn't exist.

Survived (33):
- Finding 1 (1): U12.
- Finding 5 (2): Y01, Y02.
- Finding 7 (13): W01, W02, W03, W04, D12, X09, X03, X07, U16, K06, T01, T02, S03.
- Finding 8 (12): O03, O05, O06, A05, A08, A12, A13, I02, I03, U14, E07, C10.
- Left 5 (5): A01, F06, F07, F09, X10.

One more run added an unused field to the record and changed no behaviour. It is not counted.

## Verdict

**PASS WITH FIXES**

On a `run.json` that `up` wrote, `down` stops a pid only by its command line, removes a container only by its label and deletes a folder only when the file in it names it, and each of those checks has a test that fails when it is loosened. No secret reaches a command line, an output or `run.json`, and both containers and the server listen on `127.0.0.1` alone. Finding 1 blocks the merge: a failed `up` can take down a healthy run in the same folder, the probe shows it, and the fix is one argument and one test. Findings 3, 4, 5 and 6 are checks to add to the script, each small. Finding 2 is a sentence in the doc and the ADR and a follow-up for the server. Finding 7 is tests, and the first group of them matters most, since `world.js` is where the script meets the machine and only the live run exercises it today.

## On PASS

- [ ] Story `**Status:**` stays `In progress` until finding 1 is fixed and the live run is recorded below.

## The live run

Run by the coordinating session, by hand, as the test plan's Part 2.

Machine: a Mac (Apple silicon, Docker Desktop), node 24.22.3, from a fresh clone of the branch at 437ed9de6 with `npm ci` alone. `--name a1061`, a run folder given by `--run-dir` under a temp folder. `docker ps -a` and `docker volume ls` were saved before L1 and compared after L19.

| Step | Outcome |
|---|---|
| L1 | Pass. `up --admin <npub>` exit 0 in 11 s, one JSON line. Neither the Neo4j password nor the session secret appears in its stdout or stderr. |
| L2 | Pass. Two labelled containers; `docker port`: `7687/tcp -> 127.0.0.1:17687`, `6379/tcp -> 127.0.0.1:16379`; 7474 not published. |
| L3 | Pass. One listener, `127.0.0.1:17778`; a call to the machine's LAN address on that port is refused. `logs/server.log` holds "Listening on 127.0.0.1 (CONTROL_PANEL_HOST)." and "Local trust is off (TAPESTRY_LOCAL_TRUST=off): every request is judged by its sign-in." The server's command line is node, the checkout's `bin/control-panel.js` and `--run-id=<id>`; no process's command line holds the password. |
| L4 | Pass. `GET /api/tapestry/operations` with no cookie: 401. |
| L5 | Pass. `tapestry use http://127.0.0.1:17778`, `tapestry whoami`: role `admin`, the key's pubkey. No proxy. |
| L6 | Pass. `lifecycle status` answers: firmware 1.0.0 carried, none installed (41 missing); `tapestry-keys` can run. |
| L7 | Pass. `lifecycle migrate --migration tapestry-keys`: done, `backup: null`, rule `tapestry_key` added. |
| L8 | Pass. `lifecycle seed-firmware`: 460 nodes and 936 relationships added, rules check 0 findings over 438 judged, the change entry names the admin's key, "Nothing was signed or sent to any relay." Status after: installed `all`, 41 of 41, installed by seed-firmware at 1.0.0; 3245 nodes, every one with a tapestryKey (2777 of them are the firmware events' tags). |
| L9 | Pass. In the container: 9 constraints (the 8 of AC7 and `tapestry_key`), the 18 indexes, `apoc.version()` 5.26.35. The container's log: "Installing Plugin 'apoc' from /var/lib/neo4j/labs/apoc-*-core.jar": no download. |
| L10 | Not passed, for a reason outside this story: `GET /api/status/neo4j-constraints` runs `cypher-shell` on the server's machine, which a run from a checkout does not have, so it answers `status: "not set up"`. L9 checks the same constraints in Neo4j itself. The doc should list this route among what a run from a checkout doesn't run. |
| L11 | Pass. At rest: the listener and five connections, all `127.0.0.1` (one to Redis, four to Neo4j). |
| L12 | Pass. The server's open files are under the run folder and the clone. Nothing newer than the marker in `/etc`; `~/.tapestry`, `~/.brainstorm`, `/var/lib/brainstorm`, `/var/log/brainstorm` and `/usr/local/lib/node_modules/brainstorm` absent. In the temp folder only `scarf-js-history-*.log` (written by `npm ci`) and macOS's own `.LINKS`. The clone is as `npm ci` left it. |
| L13 | Pass. `TAPESTRY_LOCAL_TRUST=false` with the run's settings: exit 1, the one line naming the setting; nothing on the port. |
| L14 | Pass. A second run (`--name a1061-two`, three other ports) came up in 12 s; both answered 401; its `down` removed its two containers and folder and left the first whole. |
| L15 | Pass. `up` again on the first run's folder: refused, exit 1, nothing changed. |
| L16 | Pass. `down` exit 0: the server stopped, both containers and their volumes removed, the folder gone, the three ports free, no labelled container, no volume beyond the ones there at the start. |
| L17 | Pass. `down` again: "found nothing to take down", exit 1. |
| L18 | Pass. With a listener on 17778: refused before any container, naming the port and `--port`; no run folder made. |
| L19 | Pass, with one flaw. `docker kill` on Neo4j during the wait: `up` exit 1, both containers removed, the folder kept with its logs; `down` removed it. The failure line points to `docker logs tapestry-checkout-a1061-neo4j`, which `up` then removes, so that log is lost. |

After L19, `docker ps -a` showed the same names, images and states as before L1, and no volume was added or removed. `~/.tapestry` does not exist.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review and the live run. Four commits: `b911a0a22` (finding 1), `f50a10a27` (findings 3 to 8 in code, and L19), `15ac531d5` (findings 2 and 8 in the doc and the ADR, and L10), `92374bc65` (tests for the survivors of the mutation rerun). The suite has 69 tests, all passing; `node test/operations.test.js` passed whole (2182 passed, 0 failed, 20 skipped); `scripts/harness-lint.sh` is clean.

1. **A failed `up` cleans up from its own record.** The catch block passes the record in memory to `planDown` and never reads `run.json` back. RU4 puts another run's `run.json`, labelled container and server in the folder between `up`'s two containers and fails the second: none of the three is touched. RU4 failed before the change, on the other run's container being removed. Commit `b911a0a22`.
2. **Redis.** The doc's section and ADR 0071 Decision 3 say Redis has no password: it is published on `127.0.0.1` alone, so another machine can't reach it, and any process on the machine, under any user, can, and can write itself an admin's session. The doc says a run from a checkout is for a machine whose users trust each other. The ADR's Consequences say Redis and the run folder are what another user's process could reach, and a new section, Follow-ups, names a Redis password, which needs a change to the server's Redis client in `bin/control-panel.js`. Nothing under `bin/` or `src/` changed. RDOC4 holds the doc's sentence. Commit `15ac531d5`.
3. **`'` in a path.** `runDirProblem` refuses a checkout or a run folder whose path holds `'`, naming the character, before anything is made. It is the only character the review found `getConfigFromFile` stops at that the renderer passes; `"`, `$`, a backtick, a backslash and a line break stay the renderer's to refuse (RN5). RN7. Commit `f50a10a27`.
4. **Pid reuse.** `up` records the server's start time (`ps -o lstart=`) and `down` and `status` compare it (RX8, RT2). `lockHolders` keeps each holder's start time and the lock's run id; a holder whose start time differs from `/proc`'s is skipped, and a worker passes only when its command line holds the checkout's `_worker.js` and the lock's run id as whole arguments. The worker's command line carries the lifecycle run's id and nothing of the checkout run's id, since `_jobs.js` starts it with the lock's run id alone; the lock sits in this run's folder, so its id is what ties a worker to this run (ADR Decision 8, item 2). `stopProcess` asks the check again before each signal (RX9). RX4. Commit `f50a10a27`.
5. **`run.json` checked on read.** `loadRunJson` refuses, with exit 1 and nothing called, signalled or deleted, a file that isn't a plain file, isn't the caller's, isn't JSON, or whose run id, name, paths, ports, container ids, pid (above 1), assistant, admins, owner or daemon id aren't the shapes `up` writes. `down` and `status` both use it. `inspect` asks for `{{json .Config.Labels}}`, last on the line, and reads the label by its key. RX10 (the review's `"runId": "true"` probe with someone else's container among its cases, and no checkout, pids of 0, -1 and 1), RD4. Commit `f50a10a27`.
6. **Ready.** `waitReady` passes when the port answers, `logs/server.log` holds both lines `bin/control-panel.js` writes from its `listen` callback (`Brainstorm Control Panel running on HTTP port <port>` and `Listening on 127.0.0.1 (CONTROL_PANEL_HOST).`), and the pid is still alive. With an answer and no such lines it fails at two minutes, naming the log and another program. RU5. Commit `f50a10a27`.
7. **Tests where the script meets the machine.** `world.js` exports its `docker`, `spawnServer` and `processes`. RW1 puts a stand-in `docker` on `PATH` and gives it arguments with spaces, `$(…)` and `;`: each arrives whole and none runs. RW2: `server.log` is 600, an existing 644 log included. RW3: a 600-character command line is read whole, a start time has `lstart`'s shape, and pid 1 is alive and left by `planDown`. RX7: an `inspect` error is left and named, and a failed label search is left and named, each with exit 1 and the folder kept. RX11 calls `carryOut` with a folder whose `run.json` names another run, another folder, or nothing. RU1 captures `console.log` around `up`. RK4 hands the key step a store that reads back another key. RT2 holds `status`'s `ours`. RX2 adds whole-argument cases. Commits `f50a10a27`, `92374bc65`.
8. **Small things.** Fixed: the doc's example values are pinned to the parser's defaults (RDOC4); the parser's four loosenings are in RA2; the server gets `TMPDIR=<run>/tmp`, made 700, and the doc's sentence about the run folder now says what goes there and that a few routes write fixed paths under `/tmp` (RE1, RF4); `up` makes the run folder alone and refuses one whose parent is missing (RF5); `up` refuses a run folder another user owns, and `down` and `status` a run folder or `run.json` another user owns (RF5); `up` records `docker info`'s daemon id and `down` and `status` refuse when Docker answers from another daemon or not at all (RX12); AC11 and the doc name the checkout `run.json` recorded; the Neo4j wait's three minutes (RU2), the stopped-container check (RU6) and the Redis wait (RU7) are held; the example conf's empty managers (RN2) and the renderer's bare environment (RN8) are held. Not fixed: the branch is still behind `origin/staging`, since this work does no rebase; the merge brings it up to date.
9. **L19.** On a failure after a container started, `up` saves each started container's `docker logs` output to `logs/neo4j.log` or `logs/redis.log` (mode 600) before it removes the container, and the failure line names the file. RU6. Commit `f50a10a27`.
10. **L10.** The doc lists `GET /api/status/neo4j-constraints` among what a run from a checkout doesn't run: it needs `cypher-shell`, so check the constraints with `docker exec` into the Neo4j container or trust `up`'s check. The test plan's L10 row expects "not set up" and names L9 as the check. RDOC4. Commit `15ac531d5`.

### The mutation rerun

The review's 124 mutations and 29 more on the code the fixes added, 153 in all, ran one at a time against the suite on a `git archive` copy of `HEAD`, with the find strings moved to the code as it is now. 145 killed, 8 survived:

- A01, F06, F09, X10: the review's Left 5; each is refused or harmless by another path.
- U06: the review's placeholder, which changes nothing.
- Y02 (`planDown` takes a pid of any integer): `loadRunJson` refuses such a `run.json` before `planDown` runs (RX10), so the check in `planDown` is a second guard no route reaches.
- N07 (`makeRunDir` makes parents): `runDirProblem` refuses a missing parent first (RF5), so the mutation can't be reached through `up`.
- N21 (`/proc` start time never read): this machine has no `/proc`. The holder's start-time comparison is held with stand-ins (RX4); the read itself runs only on Linux.
