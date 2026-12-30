#!/usr/bin/env node
'use strict';
/**
 * The Neo4j driver sends without waiting. A statement longer than about 1,400 bytes leaves the driver in more than one
 * piece. With Nagle's algorithm on, as in every 5.x driver, the last piece waits about 40 ms for the database to
 * acknowledge the one before it, on each such statement. The driver turns it off since 6.3.0.
 *
 *   ND1 the driver src/lib/neo4j-driver.js loads turns Nagle's algorithm off on the connection it opens
 *
 * Stack-free: the "database" is a socket on loopback that closes what connects to it.
 */

const assert = require('assert');
const net = require('net');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('ND1: the installed driver sets TCP_NODELAY on its connection', async () => {
  const neo4j = require('neo4j-driver');
  const server = await new Promise((resolve) => { const s = net.createServer((c) => c.destroy()); s.listen(0, '127.0.0.1', () => resolve(s)); });
  const real = net.Socket.prototype.setNoDelay;
  const said = [];
  net.Socket.prototype.setNoDelay = function setNoDelay(on) { said.push(on); return real.call(this, on); };
  const driver = neo4j.driver(`bolt://127.0.0.1:${server.address().port}`, neo4j.auth.basic('neo4j', 'x'));
  try {
    await driver.verifyConnectivity().catch(() => {});
    assert.ok(said.includes(true), 'the driver called setNoDelay(true) on its socket');
  } finally {
    net.Socket.prototype.setNoDelay = real;
    await driver.close();
    server.close();
  }
});

async function run() {
  let pass = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); pass++; console.log(`  PASS  ${name}`); } catch (e) { failures.push({ name, message: e.message }); console.log(`  FAIL  ${name}: ${e.message}`); }
  }
  console.log(`${pass} passed, ${failures.length} failed`);
  return { pass, fail: failures.length, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
