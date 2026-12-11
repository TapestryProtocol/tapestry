'use strict';
/**
 * The child process of test/operations/firmware-install-leaves-a-list.test.js (story graph-operations-first-slice #110,
 * ADR graph-operations-first-slice/0110 Decision 7). It loads src/api/firmware/installRoute.js with two stand-ins in
 * require.cache: src/firmware/install.js, whose handleFirmwareInstall answers what the case says, and
 * src/operations/index.js, whose findOperation answers a marker for lifecycle seed-firmware and whose callOperation
 * records its arguments and answers what the case says. A child of its own, so the stand-ins reach no other suite.
 *
 * stdin: { cases: [{ trust?, body?, install: { status?, body, async? }, seed?: { status, body, after? } }], alone? }
 *   install  what the stand-in install answers through the response it is given (status left out: none set)
 *   seed     callOperation's answer; after: the number of functions in its `after`, each recording when it ran;
 *            throw: callOperation throws an error with these words instead
 *   alone    require installRoute.js, with the install's stand-in alone, then report whether src/operations/index.js was loaded
 * stdout: one line `@@RESULT@@<json>` with { results: [{ status, json, jsonCalls, installCalls, findCalls, calls,
 * afterRan, order }] } or { indexLoaded }. order records 'finish' when the response emits its finish event.
 */

const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '../..');
const MARKER = Object.freeze({ group: 'lifecycle', name: 'seed-firmware', marker: 'the stand-in seed-firmware' });

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

async function main() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  const scenario = JSON.parse(input);
  for (const level of ['log', 'warn', 'error', 'info', 'debug']) console[level] = () => {};
  const INDEX = require.resolve(path.join(ROOT, 'src/operations/index'));
  const ROUTE = path.join(ROOT, 'src/api/firmware/installRoute.js');

  if (scenario.alone) {
    stubModule(require.resolve(path.join(ROOT, 'src/firmware/install')), { handleFirmwareInstall: () => {} });
    require(ROUTE);
    process.stdout.write(`\n@@RESULT@@${JSON.stringify({ indexLoaded: Boolean(require.cache[INDEX]) })}\n`);
    return;
  }

  const record = { install: 0, find: 0, calls: [], order: [], c: null };
  stubModule(require.resolve(path.join(ROOT, 'src/firmware/install')), {
    handleFirmwareInstall: async (req, res) => {
      record.install += 1;
      record.order.push('install');
      const i = record.c.install;
      if (i.async) await new Promise((r) => setTimeout(r, 5));
      return i.status ? res.status(i.status).json(i.body) : res.json(i.body);
    },
  });
  stubModule(INDEX, {
    findOperation: (group, name) => { record.find += 1; return group === 'lifecycle' && name === 'seed-firmware' ? MARKER : null; },
    callOperation: async (op, raw, context, opts) => {
      record.order.push('seed');
      record.calls.push({ marker: op === MARKER, raw, via: context && context.via, role: context && context.caller && context.caller.role, opts });
      const s = record.c.seed || { status: 500, body: { success: false, error: 'no seed answer given' } };
      if (s.throw) throw new Error(s.throw);
      const after = [];
      for (let k = 0; k < (s.after || 0); k++) after.push(() => { record.order.push(`after${k}`); });
      return { status: s.status, body: s.body, after };
    },
    runAfterAnswer: (after) => { for (const fn of after || []) fn(); },
    loadOperations: () => ({ operations: [MARKER] }),
    listEntry: () => ({}), failureMessage: (e) => String(e && e.message), LIST_ROUTE: '/api/tapestry/operations',
  });
  const { firmwareInstallRoute } = require(ROUTE);

  const results = [];
  for (const c of scenario.cases || []) {
    record.install = 0; record.find = 0; record.calls = []; record.order = []; record.c = c;
    if (c.trust === undefined) delete process.env.TAPESTRY_LOCAL_TRUST; else process.env.TAPESTRY_LOCAL_TRUST = c.trust;
    let jsonCalls = 0;
    let finish = null;
    const finished = new Promise((r) => { finish = r; });
    const res = {
      statusCode: 200, body: null, headersSent: false, writableEnded: false,
      status(code) { this.statusCode = code; return this; },
      json(o) { jsonCalls += 1; record.order.push('json'); this.body = o; this.headersSent = true; this.writableEnded = true; setImmediate(() => { record.order.push('finish'); (this._finish || []).forEach((f) => f()); finish(); }); return this; },
      on(ev, f) { if (ev === 'finish' || ev === 'close') (this._finish = this._finish || []).push(f); return this; },
      once(ev, f) { return this.on(ev, f); },
    };
    const req = {
      method: 'POST', path: '/api/firmware/install', url: '/api/firmware/install', params: {}, query: {}, headers: {},
      body: c.body === undefined ? {} : c.body,
      session: { authenticated: true, pubkey: process.env.TEST_OWNER },
    };
    let threw = null;
    try { await firmwareInstallRoute(req, res); } catch (e) { threw = String(e && e.message); }
    await Promise.race([finished, new Promise((r) => setTimeout(r, 200))]);
    await new Promise((r) => setTimeout(r, 20));
    results.push({ status: res.statusCode, json: res.body, jsonCalls, installCalls: record.install, findCalls: record.find, calls: record.calls, order: record.order, threw });
  }
  process.stdout.write(`\n@@RESULT@@${JSON.stringify({ results })}\n`);
}

main().catch((err) => {
  process.stdout.write(`\n@@RESULT@@${JSON.stringify({ error: String((err && err.stack) || err) })}\n`);
  process.exitCode = 1;
});
