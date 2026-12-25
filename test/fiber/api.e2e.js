'use strict';
/**
 * End to end over the tapestry-fiber stand-up, never another instance: run inside its container, as a local caller.
 *   docker exec -i tapestry-fiber node - < test/fiber/api.e2e.js
 * It refuses to run where TAPESTRY_FIRMWARE isn't v2. It leaves its demo nodes in the graph (a dog concept and its parts).
 */
if (process.env.TAPESTRY_FIRMWARE !== 'v2') { console.error('not a firmware v2 instance: nothing run'); process.exit(2); }
const BASE = 'http://127.0.0.1:7778/api/tapestry';
let failed = 0;
async function get(path) { const r = await fetch(`${BASE}/${path}`); return { status: r.status, ...(await r.json()) }; }
async function post(path, body) { const r = await fetch(`${BASE}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; }
function check(what, ok, got) { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${JSON.stringify(got).slice(0, 900)}`}`); }
const kept = (r) => r.success === true;
const tight = async (after) => { const r = await get('rules/check-wire'); check(`tight after ${after}`, r.data && r.data.tight, r.data || r); return r.data; };

(async () => {
  const start = await tight('the start');
  check('it enforces', start.mode === 'enforce', start.mode);
  const list = await get('graph/list-concepts?limit=200&counts=true&placement=true');
  check("list-concepts lists the warp's 9 concepts and the strata's 19", kept(list) && list.data.concepts.filter((c) => /^(99\d{3}|(meaning|nostr|app)#\d+)$/.test(c.tapestryKey)).length === 28, list.data ? list.data.concepts.length : list);

  const dog = await post('graph/create-concept', { name: 'dog', description: 'A dog.' });
  check('create-concept dog', kept(dog), dog);
  const C = dog.data.concept;
  await tight('create-concept');
  const make = (concept, name, more) => post('graph/create-element', { concept, name, ...more });
  const rex = await make(C.conceptHeader, 'Rex');
  const fido = await make(C.conceptHeader, 'Fido');
  check('create-element Rex and Fido', kept(rex) && kept(fido), [rex, fido]);
  const set = await post('graph/create-set', { parent: C.nodes.superset, name: 'good dogs' });
  check('create-set good dogs', kept(set), set);
  const setKey = set.data && set.data.set.tapestryKey;
  const inSet = await make(C.conceptHeader, 'Lassie');
  const moved = await post('graph/move-element', { node: inSet.data.element.tapestryKey, from: C.nodes.superset, to: setKey });
  check('move Lassie into the set', kept(moved), moved);
  const type = await make('99001', 'barks at', { fields: { alias: 'BARKS_AT' } });
  check('declare the relationship type BARKS_AT', kept(type), type);
  const a = rex.data.element.tapestryKey; const b = fido.data.element.tapestryKey;
  const link = await post('graph/add-relationship', { from: a, to: b, type: 'BARKS_AT' });
  check('add-relationship Rex BARKS_AT Fido', kept(link), link);
  await tight('elements, a set and a relationship');
  const relay = await make('nostr#200006', 'my relay');
  check('an element in a concept of the weft (nostr relay)', kept(relay), relay);
  const weird = await post('graph/add-to-concept', { node: 'nostr#200028', concept: C.conceptHeader, tolerate: true });
  check('a weird element, the relay nos.lol as a dog, is allowed', kept(weird), weird);
  await tight('the weird element');

  const before = await get('rules/check-wire');
  // The app's own guards pass this one: nothing but R2 says a link type must stay declared while links use it.
  const bad = await post('graph/delete-node', { node: type.data.element.tapestryKey });
  check('deleting a relationship type that links still use is refused broken-end, with the sentence', bad.status === 409 && bad.code === 'broken-end' && bad.brokenEnds[0].rule === 'r2' && bad.brokenEnds[0].says === 'Every link type is a declared relationship type.' && bad.brokenEnds[0].name === 'BARKS_AT', bad);
  const bare = await make('99000', 'thing');
  check('a bare element of the concept of concepts is refused, by the app itself', bare.status === 409 && bare.code === 'made-elsewhere', bare);

  // A batch's steps can't reach a broken end through the app's own guards, so a concept is first taken out from under the
  // superset of words behind the app's back. That alone breaks nothing: the concept is empty. An element put in it does.
  const lamp = (await post('graph/create-concept', { name: 'lamp' })).data.concept;
  const cypher = (q) => cp.execFileSync('cypher-shell', ['-a', 'bolt://127.0.0.1:7687', '-u', 'neo4j', '-p', process.env.NEO4J_PASSWORD, q]);
  const cp = require('child_process');
  const ends = `(w:TapestryNode {tapestryKey: '99020'}), (s:TapestryNode {tapestryKey: '${lamp.nodes.superset}'})`;
  cypher(`MATCH ${ends} MATCH (w)-[r:IS_A_SUPERSET_OF]->(s) DELETE r`);
  const ready = await tight('the empty concept outside word');
  const batch = await post('graph/batch', { steps: [
    { op: 'create-element', inputs: { concept: C.conceptHeader, name: 'Batch Dog' } },
    { op: 'create-element', inputs: { concept: lamp.conceptHeader, name: 'Anglepoise' } },
  ] });
  check('a batch with one bad step is refused, naming R10 and the element', batch.status === 409 && batch.code === 'broken-end' && batch.brokenEnds.some((e) => e.rule === 'r10' && e.name === 'Anglepoise' && e.inGraph === false), batch);
  const dogs = await get(`graph/list-elements?concept=${encodeURIComponent(C.conceptHeader)}`);
  const rolled = await get('rules/check-wire');
  check("the batch's good step is rolled back with it", !JSON.stringify(dogs.data.elements).includes('Batch Dog') && rolled.data.nodes === ready.nodes && rolled.data.triples === ready.triples, [ready, rolled.data]);
  cypher(`MATCH ${ends} CREATE (w)-[:IS_A_SUPERSET_OF]->(s)`);
  const goodBatch = await post('graph/batch', { steps: [{ op: 'create-element', inputs: { concept: lamp.conceptHeader, name: 'Anglepoise' } }, { op: 'create-element', inputs: { concept: lamp.conceptHeader, name: 'Tizio' } }] });
  check('the same kind of batch is kept once the concept is whole', kept(goodBatch), goodBatch);
  const after = await get('rules/check-wire');
  // lamp's eight nodes and its two elements are all that came since, and nothing of what was refused.
  check('nothing of the refused writes is kept', after.data.nodes === before.data.nodes + 10, [before.data, after.data]);
  const warp = await get('lifecycle/export-warp');
  check('the firmware in the graph is still the files, byte for byte', kept(warp) && warp.data.same, warp.data && warp.data.files.map((f) => ({ ...f, text: undefined })));

  // Every other way to change the graph, on a concept of its own.
  const cat = await post('graph/create-concept', { name: 'cat' });
  const K = cat.data.concept;
  const tom = (await make(K.conceptHeader, 'Tom')).data.element.tapestryKey;
  const steps = [
    ['update-concept', { concept: K.conceptHeader, description: 'A cat.' }],
    ['update-node', { node: tom, name: 'Tommy' }],
    ['add-property', { concept: K.conceptHeader, name: 'colour', type: 'string' }],
    ['add-to-concept', { node: tom, concept: C.conceptHeader, tolerate: true }],
    ['remove-from-concept', { node: tom, concept: C.conceptHeader }],
    ['delete-node', { node: tom }],
    ['delete-concept', { concept: K.conceptHeader }],
  ];
  for (const [op, inputs] of steps) { const r = await post(`graph/${op}`, inputs); check(op, kept(r), r); }
  await tight('every other write');
  for (const read of ['graph/list-nodes', `graph/describe-concept?concept=${encodeURIComponent(C.conceptHeader)}`, 'graph/describe-concept?concept=99000', 'graph/describe-concept?concept=nostr%23200000', 'graph/describe-node?node=99004', 'graph/describe-node?node=nostr%23200024', 'graph/list-elements?concept=nostr%23200006', 'graph/list-sets?concept=nostr%23200006', 'graph/list-properties?concept=99019', 'graph/list-core-nodes?concept=99000', 'graph/list-relationship-types', 'graph/list-misfits', 'graph/search-explorer?q=relay', 'graph/picture', 'graph/list-tapestries', 'graph/list-graphs', 'rules/list-rules', 'lifecycle/status', 'graph/history']) {
    const r = await get(read); check(`read ${read}`, kept(r), r);
  }
  const brain = await get('rules/check-brain?scope=graph&limit=50');
  check("the app's older judge of the same rules finds nothing either", kept(brain) && brain.data.found === 0, brain.data ? brain.data.violations : brain);
  const misfits = await get('graph/list-misfits?limit=50');
  console.log(`info  misfits of JSON (value checks, deferred): ${misfits.data.misfits}: ${misfits.data.elements.map((e) => `${e.name}: ${e.findings.map((f) => f.message.slice(0, 160))}`).join(' | ')}`);
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
