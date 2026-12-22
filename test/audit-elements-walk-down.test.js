'use strict';
/**
 * The audit endpoints find a concept's elements by walking IS_A_SUPERSET_OF from its superset down to the sets below
 * it, as concept-graph/summaries and the concept pages do (ADR graph-curation-ui/0003 and 0004). Walked the other way,
 * a concept misses what its subsets hold and picks up what the sets above it hold.
 *
 * Stack-free: the real handlers run in this process over a small graph on test/helpers/cypherEngine.js.
 *
 *   animal's superset      holds Tom
 *     └ dog's superset     holds Rex
 *         └ setters        holds Spot, Fido, and Rex again
 */

const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const SD = require('./helpers/neo4jDriverStandIn');
const E = require('./helpers/cypherEngine');
const AUDIT = require.resolve(path.join(ROOT, 'src/api/audit/index.js'));
const FIRMWARE = require.resolve(path.join(ROOT, 'src/lib/routeFirmware.js'));
const COUNTS = path.join(ROOT, 'ui/src/utils/conceptCounts.js');

/** Each concept's elements: its own superset's, and those of every set below. */
const WANT = { animal: ['Fido', 'Rex', 'Spot', 'Tom'], dog: ['Fido', 'Rex', 'Spot'] };

function graph() {
  const nodes = [];
  const rels = [];
  const node = (key, labels, props) => { nodes.push({ eid: key, labels, props }); return key; };
  const rel = (from, type, to) => rels.push({ eid: `r${rels.length}`, type, from, to, props: {} });
  const named = (key, labels) => node(key, ['NostrEvent', ...labels], { uuid: key, name: key });
  for (const concept of ['animal', 'dog']) {
    named(concept, ['ListHeader', 'ConceptHeader']);
    node(`${concept}-names`, ['NostrEventTag'], { uuid: `${concept}-names`, type: 'names', value: concept });
    rel(concept, 'HAS_TAG', `${concept}-names`);
    named(`all ${concept}s`, ['ListItem', 'Superset']);
    rel(concept, 'IS_THE_CONCEPT_FOR', `all ${concept}s`);
  }
  named('setters', ['ListItem', 'Set']);
  for (const x of ['Tom', 'Rex', 'Spot', 'Fido']) named(x, ['ListItem']);
  rel('all animals', 'IS_A_SUPERSET_OF', 'all dogs');
  rel('all dogs', 'IS_A_SUPERSET_OF', 'setters');
  rel('all animals', 'HAS_ELEMENT', 'Tom');
  rel('all dogs', 'HAS_ELEMENT', 'Rex');
  rel('setters', 'HAS_ELEMENT', 'Spot');
  rel('setters', 'HAS_ELEMENT', 'Fido');
  rel('setters', 'HAS_ELEMENT', 'Rex');
  return { nodes, rels, nextEid: 1000 };
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function equal(got, want, what) { if (show(got) !== show(want)) throw new Error(`${what}: want ${show(want)}, got ${show(got)}`); }

let routes;
async function get(route, query = {}) {
  let body;
  const res = { status() { return res; }, json(b) { body = b; return res; } };
  await routes[route]({ query }, res);
  if (!body || body.success !== true) throw new Error(`${route} did not answer: ${show(body)}`);
  return body;
}
const names = (rows) => rows.map((r) => r.name).sort();
const concepts = Object.keys(WANT);

test('stats: each concept counts the elements at or below its superset', async () => {
  const { data } = await get('/api/audit/stats');
  equal(Object.fromEntries(data.concepts.map((c) => [c.concept, c.elements])), { animal: 4, dog: 3 }, 'elements');
});

test('threads, no concept: the same counts', async () => {
  const { data } = await get('/api/audit/threads');
  equal(Object.fromEntries(data.map((c) => [c.concept, c.elements])), { animal: 4, dog: 3 }, 'elements');
});

test('threads, one concept: its elements, each once', async () => {
  for (const concept of concepts) equal(names((await get('/api/audit/threads', { concept })).data), WANT[concept], concept);
});

test('threads: depth limits how far down the walk goes', async () => {
  equal(names((await get('/api/audit/threads', { concept: 'animal', depth: '1' })).data), ['Rex', 'Tom'], 'animal, depth 1');
});

test('concept: its elements and their total', async () => {
  for (const concept of concepts) {
    const { elements } = await get('/api/audit/concept', { concept });
    equal([elements.total, names(elements.items)], [WANT[concept].length, WANT[concept]], concept);
  }
});

test('the counts equal the concept page\'s own rule', async () => {
  const { conceptCountsCypher } = await import(pathToFileURL(COUNTS).href);
  const { data } = await get('/api/audit/stats');
  for (const { concept, elements } of data.concepts) {
    const { rows } = E.run(graph(), conceptCountsCypher(), { conceptUuid: concept });
    equal(elements, rows[0].elementCount, concept);
  }
});

async function run() {
  console.log('\n--- audit endpoints walk down to a concept\'s elements ---');
  let pass = 0;
  let fail = 0;
  const failures = [];
  const before = new Map([AUDIT, FIRMWARE].map((k) => [k, require.cache[k]]));
  const driver = SD.install({ engine: { state: graph() } });
  require.cache[FIRMWARE] = { id: FIRMWARE, filename: FIRMWARE, loaded: true, exports: { load: async () => {}, conceptUuid: () => null } };
  delete require.cache[AUDIT];
  try {
    routes = {};
    require(AUDIT).registerAuditRoutes({ get: (route, handler) => { routes[route] = handler; } });
    for (const { name, fn } of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
        console.log(`  FAIL  ${name}\n        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    driver.uninstall();
    for (const [k, m] of before) { if (m) require.cache[k] = m; else delete require.cache[k]; }
  }
  console.log(`\naudit-elements-walk-down: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
