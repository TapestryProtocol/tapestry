#!/usr/bin/env node
'use strict';
/**
 * Start a throwaway Tapestry instance from this checkout, and take it down again.
 *   Story: engineering-team/stories/graph-operations-first-slice/71-run-from-a-checkout.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0071-run-from-a-checkout.md
 *   Doc:   docs/DEVELOPMENT.md, "Run an instance from a checkout"
 *
 *   node scripts/run-from-checkout.js up --admin <npub or hex> [--admin …] [--owner <npub or hex>] [--name <name>]
 *                                        [--run-dir <path>] [--port <n>] [--bolt-port <n>] [--redis-port <n>]
 *   node scripts/run-from-checkout.js down [--name <name>] [--run-dir <path>]
 *   node scripts/run-from-checkout.js status [--name <name>] [--run-dir <path>]
 *
 * `up` makes the run folder and run.json, the secrets, the assistant's key and the conf, starts Neo4j and Redis in
 * containers of the run's own, sets the constraints and indexes, starts bin/control-panel.js from the checkout on
 * 127.0.0.1 with local trust off, waits until its port answers and its log says it listens there, and prints one JSON
 * object on stdout. Progress goes to stderr. A failed or interrupted `up` keeps each container's log in logs/, stops
 * what it started by the record in its memory, and keeps the folder for `down` to remove. `down` removes what `up` made
 * and only that; `status` says what is running and changes nothing. Both refuse a run.json that isn't the caller's or
 * isn't in the shapes `up` writes, and one written against another Docker daemon.
 *
 * This file parses, calls the parts under scripts/run-from-checkout/ and prints. main(argv, world) takes the things
 * the command acts through as `world` (scripts/run-from-checkout/world.js), so a test can hand it stand-ins.
 */

const fs = require('fs');
const path = require('path');
const { parseArgs, UsageError, USAGE } = require('./run-from-checkout/args');
const RF = require('./run-from-checkout/run-folder');
const D = require('./run-from-checkout/docker');
const { SETUP_SCRIPT, readStatements, applySchema } = require('./run-from-checkout/schema');
const { makeAssistantKey } = require('./run-from-checkout/assistant-key');
const C = require('./run-from-checkout/conf');
const { serverSpawn, waitReady } = require('./run-from-checkout/server');
const { portsProblem } = require('./run-from-checkout/ports');
const { planDown, carryOut, notOurs } = require('./run-from-checkout/down');

const NEO4J_WAIT_MS = 180000;
const REDIS_WAIT_MS = 60000;

function interruptedError() { return Object.assign(new Error('interrupted'), { interrupted: true }); }

/** Run fn with console's output sent to stderr: SecureKeyStorage logs, and stdout carries one JSON object alone. */
async function consoleToStderr(say, fn) {
  const saved = { log: console.log, info: console.info, warn: console.warn, error: console.error };
  const to = (...a) => say(`${a.map(String).join(' ')}\n`);
  Object.assign(console, { log: to, info: to, warn: to, error: to });
  try { return await fn(); } finally { Object.assign(console, saved); }
}

/** Poll `check` until it answers true, for up to `timeoutMs`. `alongside(i)` may throw to stop early. */
async function waitFor(check, { w, timeoutMs, what, every = 2000, alongside = null }) {
  const until = w.now() + timeoutMs;
  for (let i = 0; ; i++) {
    if (w.interrupted()) throw interruptedError();
    if (await check()) return;
    if (alongside) alongside(i);
    if (w.now() >= until) throw new Error(`${what} did not answer within ${Math.round(timeoutMs / 1000)} seconds`);
    await w.sleep(every);
  }
}

async function up(opts, w) {
  const say = (s) => w.say(`run-from-checkout: ${s}\n`);
  const checkout = RF.resolvePath(w.checkout);
  const runDir = RF.runDirFor(opts, w.tmpdir);
  const problem = RF.runDirProblem(runDir, checkout, { uid: w.uid });
  if (problem) { say(`refused: ${problem}`); return 1; }
  const ports = { server: opts.port, bolt: opts.boltPort, redis: opts.redisPort };
  const portProblem = await portsProblem(ports, w.portFree);
  if (portProblem) { say(`refused: ${portProblem}`); return 1; }

  const L = RF.layout(runDir);
  const names = D.containerNames(opts.name);
  const url = `http://127.0.0.1:${ports.server}`;
  const record = {
    runId: Buffer.from(w.random(16)).toString('hex'), name: opts.name, runDir, checkout, ports,
    containers: [], server: null, assistant: null, admins: opts.admins, owner: opts.owner, dockerId: null,
  };
  const save = () => RF.writeRunJson(runDir, record);
  RF.makeRunDir(runDir);
  save();
  say(`run ${opts.name} in ${runDir}`);
  const step = (what) => { if (w.interrupted()) throw interruptedError(); say(what); };

  try {
    step('asking Docker which daemon answers');
    record.dockerId = D.daemonId(w.docker);
    save();

    step('checking that no container has the run\'s names');
    for (const n of Object.values(names)) {
      if (D.containerExists(w.docker, n)) {
        throw new Error(`a container named ${n} already exists, and up removes nothing it did not start; give another --name, or remove that container yourself if it is yours`);
      }
    }

    step('making the secrets and the assistant\'s key');
    const secrets = C.makeSecrets(w.random);
    for (const d of [L.data, L.logs, L.router, L.home, L.tmp]) RF.makePrivateDir(d);
    const assistant = await consoleToStderr(w.say, () => makeAssistantKey({
      keysDir: L.keys, random: w.random, ...(w.SecureKeyStorage ? { SecureKeyStorage: w.SecureKeyStorage } : {}),
    }));
    record.assistant = assistant;
    save();

    step('writing the conf');
    const confText = C.renderConf(C.confValues({ checkout, runDir, ports, admins: opts.admins, owner: opts.owner, assistant, secrets }), { execPath: w.execPath });
    const assignments = C.parseConf(confText);
    RF.writePrivate(L.conf, confText);
    RF.writePrivate(L.neo4jEnv, `NEO4J_AUTH=neo4j/${secrets.neo4jPassword}\n`);

    const start = (role, args) => {
      step(`starting ${role === 'neo4j' ? 'Neo4j' : 'Redis'} as ${names[role]}`);
      const entry = { role, name: names[role], id: null };
      record.containers.push(entry);
      save();
      entry.id = D.runContainer(w.docker, args);
      save();
      return entry.id;
    };
    const neo4jId = start('neo4j', D.neo4jRunArgs({ name: opts.name, runId: record.runId, boltPort: ports.bolt, envFile: L.neo4jEnv }));
    start('redis', D.redisRunArgs({ name: opts.name, runId: record.runId, redisPort: ports.redis }));

    step('waiting for Neo4j (up to three minutes)');
    const db = w.neo4j.connect({ uri: `bolt://127.0.0.1:${ports.bolt}`, user: 'neo4j', password: secrets.neo4jPassword });
    try {
      await waitFor(async () => { try { await db.run('RETURN 1 AS ok'); return true; } catch { return false; } }, {
        w, timeoutMs: NEO4J_WAIT_MS, what: 'Neo4j',
        alongside: (i) => {
          if (i % 5 !== 4) return;
          const c = D.inspect(w.docker, neo4jId);
          if (!c || !c.running) throw new Error(`the Neo4j container stopped; its log is kept in ${containerLogFile(L, 'neo4j')}`);
        },
      });
      step('waiting for Redis');
      await waitFor(() => w.tcpPing(ports.redis), { w, timeoutMs: REDIS_WAIT_MS, what: 'Redis', every: 1000 });
      step('setting the constraints and indexes from setup/neo4jConstraintsAndIndexes.sh');
      const made = await applySchema(db, readStatements(fs.readFileSync(SETUP_SCRIPT, 'utf8')));
      say(`${made.constraints} constraints and ${made.indexes} indexes are in place`);
    } finally {
      try { await db.close(); } catch { /* the run goes on, or is cleaned up, either way */ }
    }

    step('starting the server from the checkout');
    const env = C.serverEnv({ callerEnv: w.env, assignments, runDir, port: ports.server });
    const spec = serverSpawn({ execPath: w.execPath, checkout, runId: record.runId, env, layout: L });
    const { pid } = w.spawnServer(spec);
    record.server = { pid, command: [spec.command, ...spec.args], startTime: null };
    save();
    record.server.startTime = w.processes.startTime(pid);
    save();

    step(`waiting for the server at ${url} (up to two minutes; its log is ${L.serverLog})`);
    await waitReady({ url, port: ports.server, log: L.serverLog, pid, processes: w.processes, httpReady: w.httpReady, clock: w, interrupted: w.interrupted });

    say(`ready at ${url}. Take it down with: node scripts/run-from-checkout.js down${opts.runDir ? ` --run-dir ${runDir}` : opts.name !== 'default' ? ` --name ${opts.name}` : ''}`);
    w.print(`${JSON.stringify({ name: opts.name, runDir, url, assistantPubkey: assistant.pubkey, admins: opts.admins, owner: opts.owner })}\n`);
    return 0;
  } catch (e) {
    say(e.interrupted ? 'interrupted; stopping what was started' : `failed: ${e.message}; stopping what was started`);
    keepContainerLogs(record, L, w, say);
    try {
      // The record in memory is this run's, and as new as anything this run wrote. The run.json on disk is whatever the
      // folder holds now, which may be another run's.
      const plan = planDown({ runDir, record, docker: w.docker, processes: w.processes });
      const done = await carryOut(plan, { docker: w.docker, processes: w.processes, clock: w, say, deleteFolder: false });
      for (const l of done.left) say(`left: ${l}`);
    } catch (cleanupError) {
      say(`the clean-up stopped: ${cleanupError.message}`);
    }
    say(`the run folder is kept with its logs: ${runDir}. Remove it with: node scripts/run-from-checkout.js down --run-dir ${runDir}`);
    return 1;
  }
}

const containerLogFile = (L, role) => path.join(L.logs, `${role}.log`);

/** Save the log of each container this run started into logs/<role>.log (mode 600), before the clean-up removes it. */
function keepContainerLogs(record, L, w, say) {
  for (const c of record.containers) {
    if (!c.id) continue;
    const file = containerLogFile(L, c.role);
    try {
      RF.writePrivate(file, D.containerLogs(w.docker, c.id));
      say(`kept the ${c.role} container's log in ${file}`);
    } catch (e) {
      say(`the ${c.role} container's log was not kept: ${e.message}`);
    }
  }
}

/**
 * The run.json of the folder `opts` names: the caller's, with the shapes up writes, naming that folder, and written
 * against the Docker daemon that answers now. Otherwise a refusal is said and the record is null.
 */
function recordFor(opts, w, say, nothingMessage) {
  const runDir = RF.runDirFor(opts, w.tmpdir);
  const loaded = RF.loadRunJson(runDir, { uid: w.uid });
  if (loaded.none) { say(`${nothingMessage} at ${runDir}: there is no run.json there`); return { runDir, record: null }; }
  if (loaded.problem) { say(`${loaded.problem}; nothing was changed`); return { runDir, record: null }; }
  const { record } = loaded;
  if (record.runDir !== runDir) { say(`the run.json in ${runDir} names another folder, ${record.runDir}; nothing was changed`); return { runDir, record: null }; }
  if (record.dockerId) {
    let now;
    try { now = D.daemonId(w.docker); } catch (e) { say(`${e.message}; nothing was changed`); return { runDir, record: null }; }
    if (now !== record.dockerId) {
      say(`docker now answers from another daemon than the one up used (${now || 'no id'}, not ${record.dockerId}); point docker back at that one (its context or DOCKER_HOST) and run this again. Nothing was changed`);
      return { runDir, record: null };
    }
  }
  return { runDir, record };
}

async function down(opts, w) {
  const say = (s) => w.say(`run-from-checkout: ${s}\n`);
  const { runDir, record } = recordFor(opts, w, say, 'found nothing to take down');
  if (!record) return 1;
  const plan = planDown({ runDir, record, docker: w.docker, processes: w.processes });
  const done = await carryOut(plan, { docker: w.docker, processes: w.processes, clock: w, say, deleteFolder: true });
  for (const l of done.left) say(`left: ${l}`);
  if (done.folderDeleted) say(`removed the run folder ${runDir}`);
  else say(`kept the run folder ${runDir}: something of the run is left, so run.json stays for the next down. The run's containers carry the label ${D.LABEL}=${record.runId}`);
  w.print(`${JSON.stringify({ runDir, stopped: done.stopped, removed: done.removed, left: done.left, folderDeleted: done.folderDeleted })}\n`);
  return done.folderDeleted && done.left.length === 0 ? 0 : 1;
}

async function status(opts, w) {
  const say = (s) => w.say(`run-from-checkout: ${s}\n`);
  const { runDir, record } = recordFor(opts, w, say, 'found no run');
  if (!record) return 1;
  let server = null;
  if (record.server) {
    const pid = record.server.pid;
    const alive = w.processes.alive(pid);
    const p = { pid, role: 'server', checkout: record.checkout, runId: record.runId, startTime: record.server.startTime === undefined ? null : record.server.startTime };
    server = { pid, alive, ours: alive && notOurs(p, w.processes) === null };
  }
  const containers = [];
  const ids = (record.containers || []).map((c) => c.id).filter(Boolean);
  try { for (const id of D.idsByLabel(w.docker, record.runId)) if (!ids.some((x) => x === id || x.startsWith(id) || id.startsWith(x))) ids.push(id); } catch (e) { say(e.message); }
  for (const id of ids) {
    const known = (record.containers || []).find((c) => c.id === id);
    let found = null;
    try { found = D.inspect(w.docker, id); } catch (e) { say(e.message); }
    containers.push({ name: known ? known.name : null, id, running: !!(found && found.running), ours: !!(found && found.runId === record.runId), gone: !found });
  }
  w.print(`${JSON.stringify({
    name: record.name, runDir, url: `http://127.0.0.1:${record.ports.server}`, server, containers,
    assistantPubkey: record.assistant ? record.assistant.pubkey : null, admins: record.admins, owner: record.owner,
  }, null, 2)}\n`);
  return 0;
}

/** Run the command; its exit code: 0 done, 1 refused or failed, 2 a usage error. */
async function main(argv, world) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    world.say(`run-from-checkout: ${e.message}. ${USAGE}\n`);
    return 2;
  }
  if (opts.command === 'up') return up(opts, world);
  if (opts.command === 'down') return down(opts, world);
  return status(opts, world);
}

module.exports = { main };

if (require.main === module) {
  // SecureKeyStorage reads both ahead of the key folder's own master key; the script gives it that key itself, and
  // neither reaches the server, whose environment is built from nothing (ADR 0071 Decisions 5 and 6).
  delete process.env.RELAY_KEY_MASTER_KEY;
  delete process.env.RELAY_KEY_STORAGE;
  const { realWorld } = require('./run-from-checkout/world');
  const flag = { set: false };
  const onSignal = () => { flag.set = true; };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  main(process.argv.slice(2), realWorld({ interruptedFlag: flag })).then((code) => {
    process.removeListener('SIGINT', onSignal);
    process.removeListener('SIGTERM', onSignal);
    process.exitCode = code;
    setTimeout(() => process.exit(code), 2000).unref();
  }, (e) => {
    process.stderr.write(`run-from-checkout: ${e && e.message ? e.message : e}\n`);
    process.exit(1);
  });
}
