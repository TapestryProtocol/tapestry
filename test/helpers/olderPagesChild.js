'use strict';
/**
 * The child process of test/both-shapes-on-the-older-pages.test.js (graph-operations-first-slice #139): it calls real
 * handlers of the control panel's older routes over a graph held in a file, and prints what they answered.
 *
 * argv[2]: a spec file, { scenarios: [{ graphFake: { stateFile } }], taPrivkey, calls }. The first part is what
 * test/helpers/neo4jDriverOverGraphFake.js reads: src/lib/neo4j-driver.js becomes the Cypher engine over that file, and a
 * write is saved back to it. Each call is
 *   { module, register, method, path, params?, query?, body? }   one route that module's `register` registers, or
 *   { module, handler, method, ... }                             a handler it exports
 * stdout: one line `@@RESULT@@<json>` with { results: [{ status, body } | { error }], published, scans }.
 *
 * `strfry import` records the events it is given, in `published`; `strfry scan` its command, in `scans`, and finds
 * nothing. No other program is launched and nothing leaves the process. The assistant's key is `taPrivkey`. Each POST is
 * marked as an install's, so that the firmware lock, which other suites hold, doesn't stand in front of what is tested,
 * unless the call says `asPerson` (graph-operations-first-slice #142). With spec.operations, the operations a route calls
 * run over the same file (test/helpers/cypherGraphFake.js).
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');
const childProcess = require('child_process');
const { EventEmitter } = require('events');

const ROOT = path.resolve(__dirname, '../..');
const spec = JSON.parse(fs.readFileSync(path.resolve(process.argv[2]), 'utf8'));
const published = [];
const scans = [];

const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const resolve0 = Module._resolveFilename;
Module._resolveFilename = function resolveInCheckout(request, ...rest) {
  const at = typeof request === 'string' && request.startsWith(PREFIX) ? path.join(ROOT, request.slice(PREFIX.length)) : request;
  return resolve0.call(this, at, ...rest);
};

childProcess.exec = function recordStrfry(command, ...rest) {
  const cb = rest.find((x) => typeof x === 'function');
  if (/^strfry scan /.test(command)) { scans.push(command); process.nextTick(() => cb && cb(null, '', '')); return new EventEmitter(); }
  const child = new EventEmitter();
  let buf = '';
  child.stdin = {
    on() { return this; },
    write(s) { buf += String(s); return true; },
    end() {
      const ours = /strfry import/.test(command);
      if (ours) for (const line of buf.split('\n').filter((l) => l.trim())) published.push(JSON.parse(line));
      process.nextTick(() => cb && cb(ours ? null : Object.assign(new Error(`not launched by the test: ${command}`), { code: 'EPERM' }), '', ''));
    },
  };
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = () => true;
  return child;
};
const refused = (what) => () => { throw Object.assign(new Error(`${what} is refused by the test (test/helpers/olderPagesChild.js)`), { code: 'EPERM' }); };
for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'execSync', 'fork']) childProcess[name] = refused(`child_process.${name}`);
globalThis.fetch = async (url) => { throw new Error(`a network call to ${url} is refused by the test (test/helpers/olderPagesChild.js)`); };

const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
const pubkey = nt.getPublicKey(Uint8Array.from(Buffer.from(spec.taPrivkey, 'hex')));
const KEYS = require.resolve(path.join(ROOT, 'src/utils/assistantKeys'));
require.cache[KEYS] = {
  id: KEYS, filename: KEYS, loaded: true, children: [], paths: [],
  exports: { getOwnerAssistantKeys: async () => ({ privkey: spec.taPrivkey, pubkey }), getOwnerAssistantPubkey: () => spec.taPubkey || pubkey },
};
require('./neo4jDriverOverGraphFake');
// Two things these routes' Cypher does that the engine doesn't: UNION ALL, run here as its parts one after another, and a
// variable called desc, which the engine reads as the word for an order.
const driver = require(path.join(ROOT, 'src/lib/neo4j-driver.js'));
const runOne = driver.runCypher;
driver.runCypher = async (cypher, params) => {
  const rows = [];
  for (const part of String(cypher).split(/\bUNION ALL\b/)) rows.push(...await runOne(part.replace(/\bdesc(?=[:.])/g, 'described'), params));
  return rows;
};

if (spec.operations) {
  const fake = require('./cypherGraphFake');
  const { stateFile } = spec.scenarios[0].graphFake;
  require('./installedFirmwareGraph').addDefaultList(fake, stateFile, { ta: spec.taPubkey || pubkey });
  const seam = require(path.join(ROOT, 'src/operations/graph.js'));
  const over = fake.fakeGraph(stateFile);
  for (const k of ['writeTransaction', 'read']) seam[k] = over[k];
}

async function one(call) {
  const mod = require(path.join(ROOT, call.module));
  const routes = {};
  const on = (method) => (p, ...handlers) => { routes[`${method} ${p}`] = handlers[handlers.length - 1]; };
  if (call.register) await mod[call.register]({ get: on('GET'), post: on('POST'), put: on('PUT'), delete: on('DELETE'), use: () => {} });
  const handler = call.handler ? mod[call.handler] : routes[`${call.method} ${call.path}`];
  if (!handler) throw new Error(`${call.method} ${call.path} is not registered by ${call.register}`);
  const req = { method: call.method, body: call.body || {}, params: call.params || {}, query: call.query || {}, headers: {}, session: {}, localTrusted: !call.signedOut };
  let sent;
  const done = new Promise((resolve) => { sent = resolve; });
  const res = {
    statusCode: 200, body: null, headersSent: false,
    status(c) { this.statusCode = c; return this; },
    set() { return this; }, setHeader() { return this; },
    json(o) { this.body = o; this.headersSent = true; sent(); return this; },
    send(o) { return this.json(o); },
  };
  const unmark = call.method === 'POST' && !call.asPerson ? require(path.join(ROOT, 'src/lib/routeFirmwareLock')).markInstallRequest(req) : null;
  try { await handler(req, res); await done; } finally { if (typeof unmark === 'function') unmark(); }
  return { status: res.statusCode, body: res.body };
}

(async () => {
  const results = [];
  for (const call of spec.calls) {
    try { results.push(await one(call)); } catch (err) { results.push({ error: String((err && err.stack) || err) }); }
  }
  process.stdout.write(`\n@@RESULT@@${JSON.stringify({ results, published, scans, pubkey })}\n`, () => process.exit(0));
})();
