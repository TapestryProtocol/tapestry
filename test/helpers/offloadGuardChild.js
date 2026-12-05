'use strict';
/**
 * The child behind test/offload-guard.test.js (story tapestry-lmdb-protocol #4): the real tapestry-key routes
 * (registerTapestryKeyRoutes) behind the real auth middleware, on an ephemeral loopback port, with the Tapestry LMDB
 * store and the Neo4j driver stubbed. A child of its own, so the auth middleware reads the owner and the admins from
 * the files the parent names, and nothing the gate's other suites loaded is shared.
 *
 *   BRAINSTORM_CONF_PATH=<conf> TAPESTRY_SETTINGS_PATH=<absent file> node test/helpers/offloadGuardChild.js <plan.json>
 *   plan.json: { pubkeys: { owner, admin, stranger }, requests: [{ id, method, path, caller, body? }] }
 *   caller:    owner | admin | stranger (signed in, through the proxy) · visitor (not signed in, through the proxy)
 *              · local (a direct-local caller: loopback, no forwarding header)
 *
 * Each request starts from the same graph and store, and the answer records what the handler did with them:
 *   { status, body, puts: [{ key, meta }], removes: [key], writes: [cypher], reads: [cypher] }
 * stdout: one line `RESULT:<json>`, { answers: { <id>: <answer> } } or { error }.
 *
 * The stubs' graph: two inline json tags, tag-inline on the node keyed key-inline and tag-inline-2 on key-inline-2,
 * which is what offload and offload-all read; and the counts offload-status reads, 482 inline and 3 offloaded. The
 * store holds one entry, key-offloaded, the JSON an earlier offload left. Nothing opens Neo4j, the LMDB or any
 * network but loopback.
 */

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const fs = require('fs');
const http = require('http');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const oneLine = (q) => String(q).replace(/\s+/g, ' ').trim();

// ── The graph and the store each request starts from ──
const INLINE_TAGS = [
  { tagId: 'tag-inline', tapestryKey: 'key-inline', value: JSON.stringify({ word: { slug: 'fixture-inline', name: 'Fixture inline', wordTypes: ['word'] } }) },
  { tagId: 'tag-inline-2', tapestryKey: 'key-inline-2', value: JSON.stringify({ note: 'a json tag with no word block' }) },
];
const OFFLOADED_ENTRY = { updatedAt: 1764806400, rebuiltFrom: 'offload', data: { word: { slug: 'fixture-offloaded', name: 'Fixture offloaded', wordTypes: ['word'] } } };
let entries = new Map();
let rec = null;
function reset() {
  entries = new Map([['key-offloaded', JSON.parse(JSON.stringify(OFFLOADED_ENTRY))]]);
  rec = { puts: [], removes: [], writes: [], reads: [] };
}
reset();

/** The rows each read the routes make gets from the graph above; any other read gets none. */
function rowsFor(q, p) {
  const s = oneLine(q);
  if (/elementId\(tag\)\s*=\s*\$elementId/.test(s)) {
    const t = INLINE_TAGS.find((x) => x.tagId === (p && p.elementId));
    return t ? [{ value: t.value, tapestryKey: t.tapestryKey, tagId: t.tagId }] : [];
  }
  if (/NOT tag\.value STARTS WITH 'lmdb:'/.test(s)) return INLINE_TAGS.map((t) => ({ tagId: t.tagId, value: t.value, tapestryKey: t.tapestryKey }));
  if (/count\(\s*tag\s*\)/.test(s)) return [{ offloaded: false, count: 482 }, { offloaded: true, count: 3 }];
  return [];
}

const STORE = require.resolve(path.join(ROOT, 'src/lib/tapestry-store'));
const DRIVER = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver'));
require.cache[STORE] = {
  id: STORE, filename: STORE, loaded: true, children: [], paths: [],
  exports: {
    put: async (key, data, meta = {}) => {
      rec.puts.push({ key, meta });
      const envelope = { updatedAt: 1764806401, ...meta, data };
      entries.set(key, envelope);
      return envelope;
    },
    get: (key) => entries.get(key) || null,
    remove: async (key) => { rec.removes.push(key); entries.delete(key); },
    stats: () => ({ count: entries.size, path: '(the offload-guard child\'s stub)' }),
    listKeys: () => [...entries.keys()],
    close: () => {},
  },
};
require.cache[DRIVER] = {
  id: DRIVER, filename: DRIVER, loaded: true, children: [], paths: [],
  exports: {
    runCypher: async (q, p) => { rec.reads.push(oneLine(q)); return rowsFor(q, p); },
    streamCypher: async (q, p, on) => { rec.reads.push(oneLine(q)); for (const r of rowsFor(q, p)) on(r); },
    writeCypher: async (q) => { rec.writes.push(oneLine(q)); return []; },
    explainCypher: async () => [],
    getDriver: () => { throw new Error('the offload-guard child has no Neo4j driver'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  },
};

const SESSION_OF = { owner: 'owner', admin: 'admin', stranger: 'stranger' };

(async () => {
  let server = null;
  let out;
  try {
    const express = require('express');
    const { authMiddleware } = require(path.join(ROOT, 'src/middleware/auth.js'));
    const { registerTapestryKeyRoutes } = require(path.join(ROOT, 'src/api/tapestry-key'));
    const app = express();
    app.use(express.json());
    // The session the request names, as express-session would have restored it after a verified sign-in.
    app.use((req, res, next) => {
      const s = req.headers['x-test-session'];
      req.session = s ? JSON.parse(s) : {};
      next();
    });
    app.use(authMiddleware);
    registerTapestryKeyRoutes(app);
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const port = server.address().port;

    const send = (r) => new Promise((resolve, reject) => {
      const headers = { 'Content-Type': 'application/json' };
      if (r.caller !== 'local') headers['X-Forwarded-For'] = '203.0.113.9';
      if (SESSION_OF[r.caller]) headers['X-Test-Session'] = JSON.stringify({ authenticated: true, pubkey: plan.pubkeys[SESSION_OF[r.caller]] });
      const q = http.request({ host: '127.0.0.1', port, path: r.path, method: r.method, headers, agent: false }, (res) => {
        let text = '';
        res.on('data', (c) => { text += c; });
        res.on('end', () => {
          let body = text;
          try { body = JSON.parse(text); } catch { /* not JSON: kept as text */ }
          resolve({ status: res.statusCode, body });
        });
      });
      q.on('error', reject);
      q.end(r.method === 'GET' ? undefined : JSON.stringify(r.body === undefined ? {} : r.body));
    });

    const answers = {};
    for (const r of plan.requests) {
      reset();
      const a = await send(r);
      answers[r.id] = { ...a, ...rec };
    }
    out = { answers };
  } catch (e) {
    out = { error: String((e && e.stack) || e) };
  } finally {
    if (server) { server.close(); if (typeof server.closeAllConnections === 'function') server.closeAllConnections(); }
  }
  // Exit once the line is flushed: stdout is a pipe, and nothing the routes load should keep the child up.
  process.stdout.write(`RESULT:${JSON.stringify(out)}\n`, () => process.exit(0));
})();
