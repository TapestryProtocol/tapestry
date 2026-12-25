'use strict';
/**
 * The check wire over a real Neo4j (ADR check-wire/0001): real operations through the write path, what each answers, the
 * broken ends a fresh install has, and how long a check takes. It runs on a throwaway container with the list-misfits
 * measurement's env.js, and never touches a running instance:
 *
 *   MEASURE_CONTAINER=<name> MEASURE_PORT=<port> bash scripts/measure/list-misfits/container.sh start
 *   MEASURE_PORT=<port> MEASURE_DIR=<scratch> node scripts/measure/check-wire/run.js [elements]
 *   MEASURE_CONTAINER=<name> bash scripts/measure/list-misfits/container.sh stop
 *
 * On a new, empty container it applies the schema and runs lifecycle seed-firmware once, as check-brain/fresh-install.js
 * does. `elements` (2000) is how many extra elements the larger timing has; they are made with raw Cypher, in one
 * statement, under a concept create-concept made. It stops on a graph that isn't empty. Exit 1 when an answer isn't the
 * one expected.
 */

const E = require('../list-misfits/env');
const fs = require('fs');
const path = require('path');

// Refusals are measured in enforce; the default is report.
process.env.CHECK_WIRE = 'enforce';

const EXTRA = Number(process.argv[2] || 2000);
const at = (p) => path.join(E.ROOT, p);
const out = [];
const print = (s) => { out.push(s); process.stdout.write(`${s}\n`); };
let wrong = 0;

(async () => {
  const db = E.cypher();
  const [{ n }] = await db.run('MATCH (n) RETURN count(n) AS n');
  if (Number(n) !== 0) throw new Error(`the graph on port ${E.PORT} holds ${n} nodes; start a new container`);
  const schema = require(at('scripts/run-from-checkout/schema.js'));
  await schema.applySchema({ run: (c) => db.run(c) }, schema.readStatements(fs.readFileSync(at('setup/neo4jConstraintsAndIndexes.sh'), 'utf8')));
  await db.run('CREATE CONSTRAINT tapestry_key IF NOT EXISTS FOR (n:TapestryNode) REQUIRE n.tapestryKey IS UNIQUE');
  await db.run('CREATE INDEX tapestry_node_uuid IF NOT EXISTS FOR (n:TapestryNode) ON (n.uuid)');
  await db.run('CALL db.awaitIndexes(300)');
  const seeded = await E.call('lifecycle', 'seed-firmware', {});
  if (seeded.status !== 200) throw new Error(`seed-firmware answered ${seeded.status}: ${JSON.stringify(seeded.body).slice(0, 400)}`);
  print(`firmware ${seeded.body.data.version || ''} installed: ${JSON.stringify(seeded.body.data.counts)}`);

  const graph = require(at('src/operations/graph.js'));
  const CW = require(at('src/operations/checkwire'));
  const firmware = require(at('src/lib/installedFirmware.js'));
  const { applyWrite } = require(at('src/operations/write.js'));
  const read = (q, p) => graph.read(q, p);
  const size = async () => Number((await db.run('MATCH (n) RETURN count(n) AS n'))[0].n);
  const ms = async (fn) => { const t = performance.now(); const r = await fn(); return { r, ms: Math.round(performance.now() - t) }; };

  async function time(label) {
    await firmware.ensure(read);
    const planned = CW.plan();
    const s = await ms(() => CW.snapshot(read, planned));
    if (s.r.missing) throw new Error(`not bound: ${s.r.missing}`);
    const j = await ms(() => CW.judge({ ...s.r, id: `${label} timing` }));
    print(`time, ${label}: ${s.r.nodes.length} nodes, ${s.r.triples.length} triples; snapshot ${s.ms} ms, check ${j.ms} ms; ${j.r.length} broken ends`);
    return { snap: s.r, found: j.r };
  }
  async function expect(what, want, fn) {
    const before = await size();
    const { r, ms: took } = await ms(fn);
    const got = r.status === 200 ? 'passes' : `refused ${r.body.code}`;
    const ends = (r.body.brokenEnds || []).map((b) => `${b.rule} ${b.name}`);
    const kept = (await size()) - before;
    const ok = got === want && (r.status === 200 || kept === 0);
    if (!ok) wrong++;
    print(`${ok ? 'ok   ' : 'WRONG'} ${what}: ${got}${ends.length ? ` [${ends.join('; ')}]` : ''}, ${kept} nodes added, ${took} ms${ok ? '' : ` (expected ${want}) ${JSON.stringify(r.body).slice(0, 500)}`}`);
    return r.body.data;
  }
  /** A write no operation makes, through the write path itself. */
  const raw = (name, cypher, params) => async () => {
    const op = { group: 'graph', name, declaration: { guards: [], apply: async (_, ctx) => { await ctx.tx.run(cypher, params); return { data: {}, changes: [{ change: 'made-raw' }] }; } } };
    try { return { status: 200, body: { data: await applyWrite(op, {}, { caller: { role: 'owner', pubkey: E.OWNER } }) } }; } catch (e) {
      if (!e.isRefusal) throw e;
      return { status: 409, body: { code: e.code, error: e.message, ...e.extra } };
    }
  };

  const fresh = await time('fresh firmware');
  const address = new Map((await db.run('MATCH (n:TapestryNode) WHERE n.uuid IS NOT NULL RETURN n.tapestryKey AS k, n.uuid AS u')).map((r) => [r.k, r.u.replace(E.TA, '<assistant>')]));
  for (const [rule, key] of fresh.found) print(`  there already: ${rule} ${fresh.snap.names.get(key)} (${address.get(key)})`);

  const outside = await db.run(`MATCH (h:ConceptHeader)-[:IS_THE_CONCEPT_FOR]->(s) WHERE h.uuid <> $w AND NOT EXISTS { MATCH (:TapestryNode {uuid: $w})-[:IS_THE_CONCEPT_FOR]->()-[:IS_A_SUPERSET_OF*0..12]->(s) } RETURN h.name AS name ORDER BY name`, { w: `39998:${E.TA}:word` });
  print(`firmware concepts word's class thread doesn't reach (a new element of one alone breaks R10): ${outside.map((r) => r.name).join(', ')}`);

  const keyOf = async (uuid) => (await db.run('MATCH (n:TapestryNode {uuid: $uuid}) RETURN n.tapestryKey AS k', { uuid }))[0].k;
  const supersetOf = async (k) => (await db.run('MATCH (:TapestryNode {tapestryKey: $k})-[:IS_THE_CONCEPT_FOR]->(s) RETURN s.tapestryKey AS k', { k }))[0].k;
  const call = (name, inputs) => () => E.call('graph', name, inputs);
  const teahouse = (await expect('create-concept "teahouse"', 'passes', call('create-concept', { name: 'teahouse' }))).concept.conceptHeader;
  const blue = (await expect('create-element under teahouse', 'passes', call('create-element', { concept: teahouse, name: 'Blue Door' }))).element.tapestryKey;
  await expect('create-element under teahouse, again', 'passes', call('create-element', { concept: teahouse, name: 'Red Door' }));
  const rhoKey = await keyOf(`39998:${E.TA}:relationship-type`);
  await expect('create-element CITES under relationship type', 'passes', call('create-element', { concept: rhoKey, name: 'cites', fields: { alias: 'CITES' } }));
  await expect('add-relationship CITES, element to concept', 'passes', call('add-relationship', { from: blue, to: teahouse, type: 'CITES' }));
  await expect('batch: two elements and a relationship', 'passes', call('batch', { steps: [
    { op: 'create-element', as: 'a', inputs: { concept: teahouse, name: 'Green Door' } },
    { op: 'create-element', as: 'b', inputs: { concept: teahouse, name: 'Gold Door' } },
    { op: 'add-relationship', inputs: { from: { ref: 'a' }, to: { ref: 'b' }, type: 'CITES' } },
  ] }));
  const dog = await keyOf(`39998:${E.TA}:dog`);
  await expect("create-element under firmware's dog", 'refused broken-end', call('create-element', { concept: dog, name: 'Fido', tolerate: true }));
  await expect('batch whose second step breaks a rule', 'refused broken-end', call('batch', { steps: [
    { op: 'create-element', inputs: { concept: teahouse, name: 'Grey Door' } },
    { op: 'create-element', inputs: { concept: dog, name: 'Rex', tolerate: true } },
  ] }));
  const kappa = await supersetOf(await keyOf(`39998:${E.TA}:concept-header`));
  const concept = "MATCH (s:TapestryNode {tapestryKey: $s}) CREATE (n:TapestryNode:ListItem {tapestryKey: randomUUID(), uuid: $u, name: $name, created_at: 1}) MERGE (s)-[:HAS_ELEMENT]->(n)";
  await expect('a bare concept, no superset or schema', 'refused broken-end', raw('raw-concept', concept, { s: kappa, u: `39998:${E.TA}:bare`, name: 'bare' }));
  const teaSet = await supersetOf(teahouse);
  await expect('an element of an odd kind (a JSON Schema) under teahouse', 'passes', raw('raw-odd',
    "MATCH (s:TapestryNode {tapestryKey: $s}) MATCH (j:TapestryNode {uuid: $j}) MERGE (s)-[:HAS_ELEMENT]->(j)", { s: teaSet, j: `39999:${E.TA}:nostr-relay-schema` }));
  const bare = (name) => raw('raw-concept', concept, { s: kappa, u: `39998:${E.TA}:${name}`, name });
  delete process.env.CHECK_WIRE;
  await expect('CHECK_WIRE not set: a bare concept', 'passes', bare('bare-default'));
  process.env.CHECK_WIRE = 'report';
  await expect('CHECK_WIRE=report: a bare concept', 'passes', bare('bare-report'));
  process.env.CHECK_WIRE = 'off';
  await expect('CHECK_WIRE=off: another', 'passes', bare('bare-off'));
  process.env.CHECK_WIRE = 'enforce';
  await expect('enforce again, a good write over those broken ends', 'passes', call('create-element', { concept: teahouse, name: 'White Door' }));

  await db.run("MATCH (s:TapestryNode {tapestryKey: $s}) UNWIND range(1, $n) AS i CREATE (e:TapestryNode:ListItem {tapestryKey: randomUUID(), uuid: $p + toString(i), name: 'extra ' + toString(i), created_at: 1}) CREATE (s)-[:HAS_ELEMENT]->(e)", { s: teaSet, n: require('neo4j-driver').int(EXTRA), p: `39999:${E.TA}:extra-` });
  await time(`${EXTRA} extra elements`);
  await expect(`create-element with ${EXTRA} extra, first write`, 'passes', call('create-element', { concept: teahouse, name: 'Big One' }));
  await expect(`create-element with ${EXTRA} extra, next write`, 'passes', call('create-element', { concept: teahouse, name: 'Big Two' }));
  process.env.CHECK_WIRE = 'off';
  await expect(`create-element with ${EXTRA} extra, check off`, 'passes', call('create-element', { concept: teahouse, name: 'Big Three' }));
  delete process.env.CHECK_WIRE;
  fs.writeFileSync(path.join(E.DIR, 'check-wire.txt'), `${out.join('\n')}\n`);
  await db.close();
  if (wrong) { print(`${wrong} answers were not the ones expected`); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exit(1); });
