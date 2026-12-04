'use strict';
/**
 * The child behind seed-firmware.test.js's SF33 and seed-firmware-record.test.js's SR7 (story
 * graph-operations-first-slice #37, review round 1, Blocking 1; ADR graph-operations-first-slice/0037 Amendment 3,
 * items 1 and 2): an instance that offloaded json tags before the offload was closed, then derived, so a later harness
 * run reads what they left.
 *
 *   TAPESTRY_LMDB_PATH=<dir> node test/helpers/seedFirmwareOffloadChild.js <state.json> <keys.json>
 *   keys.json: { offload: [tapestryKey…], derive: [tapestryKey…] }
 *
 * 1. What the offload left on the json tags of the nodes `offload` names, staged here. Both offload routes refuse since
 *    story tapestry-lmdb-protocol #4, and no test runs an offload through a route (its AC4). The staging is what
 *    POST /api/tapestry-key/offload-all did, step for step, through the same reads and writes: each inline json tag's
 *    JSON is put in the store under its node's tapestryKey (rebuiltFrom 'offload-all'), the tag becomes
 *    lmdb:<tapestryKey>, and the node's tapestryJsonUpdatedAt is the entry's updatedAt. A tag whose value isn't JSON is
 *    left as it is and counted in `errors`, as the route counted it.
 * 2. The derive step (src/lib/tapestry-derive.js, the real derivers) for each key `derive` names: each entry is
 *    overwritten with the tapestryJSON the derive builds, a superset's word.wordTypes in the set deriver's order.
 * 3. The state is written back to <state.json>.
 * stdout: one line `RESULT:<json>`, { offloaded, errors, derived: { <key>: <the entry's data> } } or { error }.
 *
 * The stubs: src/lib/neo4j-driver.js only (runCypher and streamCypher read the state through test/helpers/
 * cypherEngine.js; writeCypher writes it). The store is the real LMDB store, at TAPESTRY_LMDB_PATH, which the parent
 * names and later hands to the harness run. Nothing here opens Neo4j or the network.
 */

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const E = require('./cypherEngine');
const stateFile = process.argv[2];
const { offload = [], derive: deriveKeys = [] } = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const OFFLOAD = new Set(offload);
const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));

if (!process.env.TAPESTRY_LMDB_PATH) { process.stdout.write(`RESULT:${JSON.stringify({ error: 'TAPESTRY_LMDB_PATH must name the store the harness run will read' })}\n`); process.exit(0); }
const file = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver.js'));
const read = async (q, p) => E.run(state, q, p || {}, { write: false }).rows;
const write = async (q, p) => E.run(state, q, p || {}, { atomic: false }).rows;
require.cache[file] = {
  id: file, filename: file, loaded: true, children: [], paths: [],
  exports: {
    runCypher: read,
    streamCypher: async (q, p, on) => { for (const r of await read(q, p)) on(r); },
    writeCypher: write,
    getDriver: () => { throw new Error('the offload child has no driver'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  },
};

/** What offload-all left on the inline json tags of the nodes `offload` names: → { offloaded, errors }. */
async function stageOffload(store, toLmdbRef) {
  const tags = (await read(`
    MATCH (ev)-[:HAS_TAG]->(tag {type: 'json'})
    WHERE NOT tag.value STARTS WITH 'lmdb:'
      AND ev.tapestryKey IS NOT NULL
    RETURN elementId(tag) AS tagId, tag.value AS value, ev.tapestryKey AS tapestryKey
  `)).filter((r) => OFFLOAD.has(r.tapestryKey));
  let offloaded = 0;
  let errors = 0;
  for (const { tagId, value, tapestryKey } of tags) {
    let parsed;
    try { parsed = JSON.parse(value); } catch { errors++; continue; }
    const envelope = await store.put(tapestryKey, parsed, { rebuiltFrom: 'offload-all' });
    await write(`
      MATCH (tag) WHERE elementId(tag) = $tagId
      SET tag.value = $ref
    `, { tagId, ref: toLmdbRef(tapestryKey) });
    await write(`
      MATCH (n { tapestryKey: $tapestryKey })
      SET n.tapestryJsonUpdatedAt = $ts
    `, { tapestryKey, ts: envelope.updatedAt });
    offloaded++;
  }
  return { offloaded, errors };
}

(async () => {
  try {
    const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
    const { toLmdbRef } = require(path.join(ROOT, 'src/lib/tapestry-resolve'));
    const { offloaded, errors } = await stageOffload(store, toLmdbRef);
    require(path.join(ROOT, 'src/lib/derivers')).registerAll();
    const derive = require(path.join(ROOT, 'src/lib/tapestry-derive'));
    const derived = {};
    for (const key of deriveKeys) {
      await derive.deriveByKey(key);
      const entry = store.get(key);
      derived[key] = entry ? entry.data : null;
    }
    fs.writeFileSync(stateFile, JSON.stringify(state));
    if (typeof store.close === 'function') await store.close();
    process.stdout.write(`RESULT:${JSON.stringify({ offloaded, errors, derived })}\n`);
  } catch (e) {
    process.stdout.write(`RESULT:${JSON.stringify({ error: String((e && e.stack) || e) })}\n`);
  }
})();
