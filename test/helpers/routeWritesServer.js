'use strict';
/**
 * An instance's older write routes in a process of their own, over the graph file of test/helpers/installWorld.js's world,
 * so an install command can run beside them. Started with the world's overGraph environment, whose preload puts the graph
 * file in place of the Neo4j driver. It mounts the real /api/normalize routes and POST /api/strfry/publish on a loopback
 * port of its own, each caller the local operator, and writes one line, {"port":…}, when it listens.
 *
 *   startRouteWrites(world) → { post(path, body), get(path) → { status, body }, published(), reads(), close() }
 *     published()  every event the routes have given the relay, in order
 *     reads()      how many statements the routes have read since the last call: { all, stamp }, stamp being the reads of
 *                  the installed-firmware list's stamp alone
 *
 * The reader's clock stands still, so only a different list, never the snapshot's age, makes it load again. The relay
 * is a list: `strfry import` adds to it, and `strfry scan` finds nothing. PATH is empty, so nothing outside this process
 * is run.
 */

const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');

async function serve() {
  const driver = require(path.join(ROOT, 'src/lib/neo4j-driver.js'));
  const count = { all: 0, stamp: 0 };
  const read = driver.runCypher;
  driver.runCypher = async (cypher, params) => {
    count.all += 1;
    if (/\{type: 'json'\}\)\s+RETURN n\.installed AS installed\s*$/.test(String(cypher))) count.stamp += 1;
    return read(cypher, params);
  };

  const published = [];
  const childProcess = require('child_process');
  childProcess.exec = (command, opts, done) => {
    const stdin = new (require('events'))();
    let text = '';
    stdin.write = (chunk) => { text += chunk; return true; };
    stdin.end = () => {
      if (command === 'strfry import') published.push(...text.split('\n').filter(Boolean).map((line) => JSON.parse(line)));
      setImmediate(() => done(null, '', ''));
    };
    if (command !== 'strfry import') stdin.end();
    return { stdin };
  };

  const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  const ensure = reader.ensure;
  const now = Date.now();
  reader.ensure = (readOf, opts) => ensure(readOf, { ...opts, now });

  const express = require('express');
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use((req, res, next) => { req.localTrusted = true; next(); });
  await require(path.join(ROOT, 'src/api/normalize/index.js')).registerNormalizeRoutes(app);
  app.post('/api/strfry/publish', require(path.join(ROOT, 'src/api/strfry/commands/publishEvent.js')).handlePublishEvent);
  app.get('/test/published', (req, res) => res.json(published));
  app.get('/test/reads', (req, res) => { res.json({ ...count }); count.all = 0; count.stamp = 0; });
  const server = app.listen(0, '127.0.0.1', () => process.stdout.write(`${JSON.stringify({ port: server.address().port })}\n`));
}

function startRouteWrites(world) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [__filename], { cwd: ROOT, env: { ...world.overGraph, PATH: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error(`the routes' server didn't start: ${err.slice(-800)}`)); }, 60000);
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`the routes' server stopped (${code}): ${err.slice(-800)}`)); });
    child.stdout.on('data', (d) => {
      out += d;
      const line = out.split('\n').find((l) => /^\{"port":\d+\}$/.test(l));
      if (!line) return;
      clearTimeout(timer);
      const base = `http://127.0.0.1:${JSON.parse(line).port}`;
      const send = async (method, url, body) => {
        const r = await fetch(base + url, { method, ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
        const text = await r.text();
        let json = null;
        try { json = JSON.parse(text); } catch { /* the test shows it */ }
        return { status: r.status, body: json };
      };
      resolve({
        post: (url, body) => send('POST', url, body),
        get: (url) => send('GET', url),
        published: async () => (await send('GET', '/test/published')).body,
        reads: async () => (await send('GET', '/test/reads')).body,
        close: () => child.kill('SIGKILL'),
      });
    });
  });
}

module.exports = { startRouteWrites };
if (require.main === module) serve().catch((e) => { process.stderr.write(`${(e && e.stack) || e}\n`); process.exit(1); });
