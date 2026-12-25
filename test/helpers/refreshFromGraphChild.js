'use strict';
/**
 * The child process of test/operations/graph/refresh-from-graph.test.js (story tapestry-explorer-change #20, ADR
 * tapestry-explorer-change/0020 Decision 2): it runs the real derive step's refreshFromGraph (src/lib/tapestry-derive.js
 * and the derivers) over a graph state, every statement run by test/helpers/cypherEngine.js, against an in-memory store,
 * and prints what each call answered and what it did to the store. A child of its own, so the stubs it puts in
 * require.cache never reach another suite. It opens no Neo4j, no LMDB and no network: nothing here can write a graph or a
 * real store.
 *
 *   node test/helpers/refreshFromGraphChild.js <state.json> <plan.json>
 *
 * plan: {
 *   entries:   { <tapestryKey>: <envelope { updatedAt, rebuiltFrom?, data }> }, the store before the first call;
 *   steps:     [{ id, call: 'refresh' | 'deriveNode' | 'deriveByKey', key, fromGraph?, failQuery?, failPut?, failDate? }],
 *              in order.
 *              failQuery: text; while the step runs, a read whose statement holds it throws, as a derive that breaks
 *              midway does. failPut: true; while the step runs, the store's put throws. failDate: true; while the step
 *              runs, every writeCypher throws, as a date write on the node that breaks does.
 *   register:  true registers the derivers before the first step (src/lib/derivers/index.js's registerAll); left out,
 *              nothing registers them, so refreshFromGraph must.
 * }
 * stdout: one line `RESULT:<json>`, { steps: { <id>: { answer, threw, before, after, date, calls, writes, labels } } }
 * or { error }. before and after are the store's envelope for the step's key; date is the node's tapestryJsonUpdatedAt
 * once the step ran, null for none; calls the store calls it made, each
 * { op: 'get' | 'put' | 'remove', key }; writes the writeCypher calls, each { cypher, params }; labels the derivers
 * registered once the step ran.
 */

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const E = require('./cypherEngine');
const state = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const plan = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));

function stub(rel, exportsObj) {
  const file = require.resolve(path.join(ROOT, rel));
  require.cache[file] = { id: file, filename: file, loaded: true, children: [], paths: [], exports: exportsObj };
}
const copy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const dateOf = (key) => {
  const n = state.nodes.find((x) => x.props.tapestryKey === key);
  return (n && n.props.tapestryJsonUpdatedAt) ?? null;
};

let now = { calls: [], writes: [], failQuery: null, failPut: false, failDate: false };
const read = async (q, p) => {
  if (now.failQuery && String(q).includes(now.failQuery)) throw new Error(`the child failed the read that holds ${now.failQuery}`);
  return E.run(state, q, p || {}, { write: false }).rows;
};
stub('src/lib/neo4j-driver.js', {
  runCypher: read,
  streamCypher: async (q, p, on) => { for (const r of await read(q, p)) on(r); },
  writeCypher: async (q, p) => {
    now.writes.push({ cypher: String(q), params: copy(p || {}) });
    if (now.failDate) throw new Error('the child failed the date write on the node');
    return E.run(state, q, p || {}).rows;
  },
  explainCypher: async () => { throw new Error('the engine plans nothing'); },
  getDriver: () => { throw new Error('the refresh child has no driver'); },
  closeDriver: async () => {},
  toJS: (x) => x,
});
const cache = new Map(Object.entries(plan.entries || {}).map(([k, v]) => [k, copy(v)]));
let tick = 1800000000;
stub('src/lib/tapestry-store.js', {
  get: (k) => { now.calls.push({ op: 'get', key: k }); return cache.has(k) ? copy(cache.get(k)) : null; },
  put: async (k, data, meta = {}) => {
    now.calls.push({ op: 'put', key: k });
    if (now.failPut) throw new Error('the child failed the store\'s put');
    tick += 1;
    const e = { updatedAt: tick, ...meta, data: copy(data) };
    cache.set(k, e);
    return copy(e);
  },
  remove: async (k) => { now.calls.push({ op: 'remove', key: k }); cache.delete(k); },
  stats: () => ({ entries: cache.size }),
  listKeys: () => [...cache.keys()],
  close: async () => {},
  getDb: () => null,
});

(async () => {
  try {
    if (plan.register) require(path.join(ROOT, 'src/lib/derivers')).registerAll();
    const derive = require(path.join(ROOT, 'src/lib/tapestry-derive'));
    const out = {};
    for (const step of plan.steps || []) {
      const before = cache.has(step.key) ? copy(cache.get(step.key)) : null;
      now = { calls: [], writes: [], failQuery: step.failQuery || null, failPut: !!step.failPut, failDate: !!step.failDate };
      let answer = null;
      let threw = null;
      try {
        if (step.call === 'refresh') {
          if (typeof derive.refreshFromGraph !== 'function') throw new Error('src/lib/tapestry-derive.js exports no refreshFromGraph (ADR tapestry-explorer-change/0020 Decision 2)');
          answer = await derive.refreshFromGraph(step.key);
        } else if (step.call === 'deriveNode') {
          const rows = await read('MATCH (n {tapestryKey: $key}) RETURN n.tapestryKey AS tapestryKey, n.uuid AS uuid, n.name AS name, n.slug AS slug, n.kind AS kind, n.pubkey AS pubkey, n.tapestryOwnSections AS tapestryOwnSections, n.cameFrom AS cameFrom, n.installed AS installed, labels(n) AS labels, elementId(n) AS elementId', { key: step.key });
          answer = await derive.deriveNode(rows[0], step.fromGraph ? { fromGraph: true } : {});
          answer = answer ? { derivedBy: answer.derivedBy } : null;
        } else {
          answer = await derive.deriveByKey(step.key);
          answer = answer ? { derivedBy: answer.derivedBy } : null;
        }
      } catch (e) {
        threw = String((e && e.message) || e);
      }
      out[step.id] = {
        answer: copy(answer), threw, before,
        after: cache.has(step.key) ? copy(cache.get(step.key)) : null,
        date: dateOf(step.key),
        calls: now.calls, writes: now.writes,
        labels: typeof derive.registeredLabels === 'function' ? derive.registeredLabels() : null,
      };
    }
    process.stdout.write(`RESULT:${JSON.stringify({ steps: out })}\n`);
  } catch (e) {
    process.stdout.write(`RESULT:${JSON.stringify({ error: String((e && e.stack) || e) })}\n`);
  }
})();
