#!/usr/bin/env node
'use strict';
/**
 * Where an operation's time went: src/operations/timing.js, and the Server-Timing header src/operations/http.js sends
 * with it. Stack-free: no Neo4j, no app; the operation answered over HTTP is one of a throwaway catalog.
 *
 *   T1 a measured call answers its work's result and a header with its total, its parts and how often each ran
 *   T2 a statement counts its wait as db and Neo4j's own time as db-server; one that fails is counted and still throws
 *   T3 outside a measured call, span and statement only run their work
 *   T4 two calls at once keep their times apart
 *   T5 with TAPESTRY_TIMING=log one line names the slowest statements, by text; without it nothing is logged
 *   T6 an operation's answer carries the header over HTTP, a refused caller's doesn't
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const T = require('../src/operations/timing');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const result = (after, consumed, n) => ({ records: Array(n).fill({}), summary: { resultAvailableAfter: after, resultConsumedAfter: consumed } });
const durOf = (header, part) => { const m = header.match(new RegExp(`(?:^|, )${part};dur=([0-9.]+)`)); return m ? Number(m[1]) : null; };

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('T1 total, parts and counts', async () => {
  const { result: r, header } = await T.measure('x y', async () => { await T.span('a', () => sleep(15)); await T.span('a', () => 1); return 'out'; });
  assert.strictEqual(r, 'out');
  assert.ok(durOf(header, 'total') >= 14 && durOf(header, 'a') >= 14, header);
  assert.ok(header.includes(';desc="2 times"'), header);
});

test('T2 statements', async () => {
  let threw = null;
  const { header } = await T.measure('x y', async () => {
    await T.statement('RETURN 1', async (seen) => { await sleep(15); return seen(result(3, 2, 1)); });
    try { await T.statement('BAD', async () => { throw new Error('no'); }); } catch (e) { threw = e.message; }
  });
  assert.strictEqual(threw, 'no');
  assert.ok(durOf(header, 'db') >= 14, header);
  assert.strictEqual(durOf(header, 'db-server'), 5);
  assert.ok(/db;dur=[0-9.]+;desc="2 times"/.test(header), header);
});

test('T3 outside a call', async () => {
  assert.strictEqual(await T.span('a', () => 7), 7);
  assert.deepStrictEqual(await T.statement('RETURN 1', async (seen) => seen({ rows: 1 })), { rows: 1 });
});

test('T4 two at once', async () => {
  const [one, two] = await Promise.all([
    T.measure('a', async () => { await sleep(5); await T.span('mine', () => sleep(5)); }),
    T.measure('b', async () => { await T.span('other', () => sleep(5)); }),
  ]);
  assert.ok(durOf(one.header, 'mine') !== null && durOf(one.header, 'other') === null, one.header);
  assert.ok(durOf(two.header, 'other') !== null && durOf(two.header, 'mine') === null, two.header);
});

test('T5 the log', async () => {
  const lines = [];
  const log = console.log;
  const was = process.env.TAPESTRY_TIMING;
  const run = () => T.measure('graph x', () => T.statement('MATCH (n)\n  RETURN n', async (seen) => seen(result(1, 0, 4))));
  console.log = (...a) => lines.push(a.join(' '));
  try {
    delete process.env.TAPESTRY_TIMING;
    await run();
    process.env.TAPESTRY_TIMING = 'log';
    await run();
  } finally {
    console.log = log;
    if (was === undefined) delete process.env.TAPESTRY_TIMING; else process.env.TAPESTRY_TIMING = was;
  }
  assert.strictEqual(lines.length, 1);
  assert.ok(lines[0].startsWith('[timing] graph x {'), lines[0]);
  const said = JSON.parse(lines[0].slice(lines[0].indexOf('{')));
  assert.deepStrictEqual(said.slowest.map((s) => [s.rows, s.cypher]), [[4, 'MATCH (n) RETURN n']]);
});

test('T6 over HTTP', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timing-'));
  fs.mkdirSync(path.join(dir, 'lifecycle'));
  fs.writeFileSync(path.join(dir, 'lifecycle', 'ping.js'), `module.exports = { group: 'lifecycle', name: 'ping', kind: 'read', access: 'owner-and-admins', summary: 'Answers', inputs: {},
    result: { description: 'ok', schema: { type: 'object' } }, refusals: [], async run() { return { ok: true }; } };`);
  const app = require('express')();
  app.use((req, res, next) => { if (req.headers['x-local']) req.localTrusted = true; next(); });
  require('../src/operations/http').registerOperationRoutes(app, { dir });
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  try {
    const url = `http://127.0.0.1:${server.address().port}/api/tapestry/lifecycle/ping`;
    const ok = await fetch(url, { headers: { 'x-local': '1' } });
    assert.strictEqual(ok.status, 200);
    assert.ok(/^total;dur=/.test(ok.headers.get('server-timing') || ''), String(ok.headers.get('server-timing')));
    const no = await fetch(url);
    assert.strictEqual(no.status, 401);
    assert.strictEqual(no.headers.get('server-timing'), null);
  } finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

async function run() {
  let pass = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); pass++; console.log(`  PASS  ${name}`); } catch (e) { failures.push({ name, message: e.message }); console.log(`  FAIL  ${name}: ${e.message}`); }
  }
  console.log(`${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
