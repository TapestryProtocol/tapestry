'use strict';
/**
 * The app on firmware v2: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/fibercode-v2/1-the-app-on-firmware-v2.md
 *   ADR:   engineering-team/decisions/fibercode-v2/0001-the-app-on-firmware-v2.md
 *
 * Stack-free. FV4 to FV9 run the real operations with TAPESTRY_FIRMWARE=v2 over test/helpers/cypherEngine.js. Over a real
 * Neo4j, in the tapestry-fiber stand-up only: test/fiber/api.e2e.js and test/fiber/ui.e2e.js.
 *
 *   FV1  the warp and the three wefts the app carries are the recorded ones, and read and write back byte for byte
 *   FV2  a text that isn't canonical fibercode is refused
 *   FV3  the target gives every node its key in the whole concept graph, an address of its own and plain labels, and keeps
 *        every triple
 *   FV4  seed-warp writes every node and link, tight, and export-warp gives the same files back
 *   FV5  it refuses a graph that holds anything, and an instance on v1
 *   FV6  only the owner may seed
 *   FV7  rules check-wire says tight, then names each broken end with its sentence
 *   FV8  create-concept and create-element are kept, and leave the graph tight
 *   FV9  with CHECK_WIRE not set, a write that adds a broken end is refused, with the ends, and nothing is kept
 *   FV63 the locks go by the warp: a warp node and the installed-firmware record's address are locked, a weft's node and one
 *        made here are not; and a warp another process wrote is loaded by the next call that asks for the current list
 *   FV64 an element made here becomes a concept in place, keeps its key and leaves the graph tight; a warp node doesn't
 *   FV65 a rename of a value that things in a file's concept hold, in a field whose values have a format, is refused as
 *        for a concept made here (graph-operations-first-slice #136)
 *   FV61 the Health Audit passes a file's concept, which has no primary property, and still fails one made here that lost its own
 *   FV62 of a file's concept it still fails a field with no node, a node the JSON Schema has no field for, another type, a
 *        JSON Schema that is missing or can't be used, and a second JSON Schema made here
 *   FV10 the screens' reader of broken ends keeps what it can show and drops the rest
 *   FV11 a weft on another warp, a weft naming a number nobody defines, and two wefts of one name are refused
 *   FV12 every name the rules use is bound to the number rules.dl gives it
 *   FV13 an address holds a weft node's key, escaped, and reads back as that key
 *   FV14 the demo panel shows only with FIBER_DEMO=on, on v2, enforcing, and only to the owner or a local caller
 *   FV15 only the warp's nodes are locked: a weft's relay is renamed and deleted, and the check wire still guards a weft's
 *        link type in use
 *   FV16 load-weft's dry run answers what Dogs adds, tight, and writes nothing; the load writes it, list-wefts shows it, and
 *        export-warp gives the file back; a second load is refused
 *   FV17 a newer version adds what is new, renames what nobody edited here, and is refused when it takes something out
 *   FV18 a weft is refused on another warp, without a weft beneath it or with one too old, on shared numbers, for a number
 *        nobody defines, for a link type's name in use, for a node deleted here, and when it isn't fibercode
 *   FV19 a weft with a node in no concept shows R1 in the preview, is refused broken-end, and is kept when accepted
 *   FV20 a concept whose name another has gets an address of its own
 *   FV22 export-weft gives each file back byte for byte, the warp too; a weft changed here is the next version with its new
 *        links, one that lost a node is refused, and a link to a node made here is left out
 *   FV23 every key is a number: what each write makes is local#, tags and change entries have series of their own
 *   FV24 a deleted node's number is never given again, and local leaves the block of a weft loaded before it
 *   FV25 export-local: local.weft checks tight over the strata, comes back byte for byte, and grows by version
 *   FV26 a weft whose block another has is left out of local.weft, with the nodes only it holds
 *   FV27 local.weft loads where nothing was made yet, and numbering goes on after it; a name the app numbers by is refused
 *   FV28 export-tapestry: a tapestry made here is a weft of its own, with local's numbers: tight, and the same bytes where
 *        it is loaded and where it was made; loaded back here it is already present
 *   FV29 an empty tapestry is a file with no node, one named as a loaded weft gets another name, and it only grows
 *   FV30 what a tapestry's nodes link to and it doesn't hold is told, and is not in its file
 *   FV41 a node with a sym and no name is called by its sym, and its file comes back with no name; one with neither is refused
 *   FV40 meaning, nostr or app from before json, wot and neo4j were split off them is refused, and so is one of those three
 *        where such a draft is loaded
 *   FV42 a newer version that retires: the retired node stays with its links, marked; the retired link goes; what was made,
 *        renamed or deleted here is left as it is; the file comes back byte for byte
 *   FV43 where the weft was never loaded a retired node isn't written, until another weft that names it is
 *   FV44 a mark taken off again: the node that stayed is used again, not written twice
 *   FV45 a retired link someone here added to stays, a new link to a node deleted here is left out, and a version whose
 *        retiring would break a rule is refused with nothing written
 *   FV46 a form offers no retired field, and one in use as before
 *   FV47 a weft with a text file: refused without it or with another, its descriptions written where the app keeps them, and
 *        both files back byte for byte
 *   FV48 a newer version's names and descriptions are taken where nobody edited them, and a person's own stay
 *   FV49 a weft's fields and their schemas are its concept's: required, kinds of value and the values a link allows
 *   FV50 such a concept takes a field made here, and its file's fields change here; one with no schema stays as it is
 *   FV66 a file's object field lists the full definitions of the fields under it, and the file reads back the same (story
 *        graph-operations-first-slice #138)
 *   FV51 a newer version brings fields to a concept in use: older things stay, and are listed where they don't fit
 *   FV52 a text file gives a thing its fields' values: they are kept as the app keeps its own, and a newer version's are
 *        taken where nobody changed them; one that points at no node beneath, or on a concept, refuses the file
 *   FV53 a field retired for one other: a person's values move to it, once, listed first; where both have one, both stay
 *   FV54 a weft that puts another's node in its concept gives it that concept's section, and leaves a person's alone
 *   FV55 what the things made here say goes in the text file of local and of a tapestry, and comes back where it is loaded
 *   FV56 a thing made here has its name and slug for each concept above its own, and can be renamed while one lacks more
 *   FV57 a newer version's field of the same name as one made here leaves that one, and its values, as they are
 *   FV58 a person's values under a retired field move too when local was exported before, or was loaded from its file
 *   FV59 a retired concept stays with what is in it, says it is retired, and takes nothing new
 *   FV60 a number is a name on v1, found by it and no link's end; on v2 a warp node's number and a weft's name and number are keys
 *   FV21 only the owner loads; an admin sees the list; on firmware v1 both say so
 */

const F = require('../helpers/seedFirmwareFixtures');
const S = require('../helpers/graphOpsSuite');
const fibercode = require('../../src/firmware/v2/fibercode');
const { buildTarget } = require('../../src/firmware/v2/target');

const { assert, show } = S;
const { TA } = F;
const { test, run } = S.makeSuite('operations: the app on firmware v2');
const copy = (x) => JSON.parse(JSON.stringify(x));

const WEFT = 'nostr';
let NODES; let TRIPLES; let WARP; let CARRIED;
const ready = fibercode.load().then((l) => { ({ nodes: NODES, triples: TRIPLES, warp: WARP, wefts: CARRIED } = l); });

test('FV1 the files are the recorded ones, and read and write back byte for byte', () => {
  assert(WARP.sha256 === fibercode.WARP.sha256 && fibercode.write(WARP.nodes, WARP.triples) === WARP.text, 'the same warp back');
  CARRIED.forEach((w, i) => assert(w.sha256 === fibercode.WEFTS[i].sha256 && fibercode.write(w.nodes, w.triples, w.weft) === w.text, `the same ${w.weft.name} back`));
  assert(CARRIED.map((w) => w.weft.name).join() === 'meaning,json,nostr,wot,neo4j,app' && WARP.nodes.size === 44 && NODES.length === 166 && TRIPLES.length === 327, show([WARP.nodes.size, NODES.length, TRIPLES.length]));
});

test("FV2 a text that isn't canonical fibercode is refused", async () => {
  const { text } = WARP;
  const lines = text.split('\n');
  const swapped = [lines[0], lines[2], lines[1], ...lines.slice(3)].join('\n');
  const bad = { 'no last newline': text.slice(0, -1), 'nodes out of order': swapped, 'another header': text.replace('fibercode 1', 'fibercode 2'), 'a blank line': `${text}\n`, empty: '', 'a weft with no warp': text.replace('fibercode 1\n', 'fibercode 1\nweft x\n'), 'a weft with no version': CARRIED[0].text.replace('weft meaning 1', 'weft meaning') };
  for (const [what, t] of Object.entries(bad)) {
    let threw = null;
    try { await fibercode.read(t); } catch (e) { threw = e; }
    assert(threw && await fibercode.isFibercodeError(threw), `${what} is refused; got ${threw}`);
  }
});

test('FV3 the target keeps every key and triple, with an address each', () => {
  const t = buildTarget({ woven: { nodes: NODES, triples: TRIPLES }, ta: TA });
  assert(t.nodes.length === NODES.length && t.links.length === TRIPLES.length, 'every node and triple');
  assert(new Set(t.nodes.map((n) => n.uuid)).size === t.nodes.length, 'no two nodes share an address');
  for (const n of t.nodes) {
    assert((n.weft === null ? /^99\d{3}$/ : /^(meaning#1|json#8|nostr#2|wot#9|neo4j#10|app#3)\d{5}$/).test(n.key) && n.uuid.split(':')[1] === TA, show(n.key));
    assert(n.labels.every((l) => /^[A-Za-z][A-Za-z0-9_]*$/.test(l)), show(n.labels));
  }
});

// ── over the engine ──
const at = (id, method, op, body, caller = 'owner') => ({ id, method, url: `/api/tapestry/${op}`, caller, ...(body ? { body } : {}) });
const seedWarp = (id, caller) => at(id, 'POST', 'lifecycle/seed-warp', {}, caller);
/** The requests over a copy of `state` (an empty graph when null), on v2 with CHECK_WIRE not set. */
function v2(state, requests, firmware = 'v2') {
  const saved = { f: process.env.TAPESTRY_FIRMWARE, c: process.env.CHECK_WIRE };
  process.env.TAPESTRY_FIRMWARE = firmware;
  delete process.env.CHECK_WIRE;
  try { return F.runSeed({ state, label: 'firmware-v2-', requests, firmwareLoad: 'through-graph' }); } finally {
    for (const [k, v] of [['TAPESTRY_FIRMWARE', saved.f], ['CHECK_WIRE', saved.c]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
}
let SEEDED = null;
function seeded() {
  if (!SEEDED) { const a = v2(null, [seedWarp('seed'), at('export', 'GET', 'lifecycle/export-warp'), at('wire', 'GET', 'rules/check-wire')]); SEEDED = { a, state: a.state() }; }
  return SEEDED;
}
const byKey = (state, key) => state.nodes.find((n) => n.props.tapestryKey === key && n.labels.includes('TapestryNode'));

test('FV4 seed-warp writes every node and link, tight, and export-warp gives the same files back', () => {
  const { a, state } = seeded();
  const made = F.data(a, 'seed');
  assert(made.sha256 === WARP.sha256 && show(made.wefts) === show(CARRIED.map((w) => ({ name: w.weft.name, version: 1, sha256: w.sha256 }))) && made.nodes === 166 && made.triples === 327 && made.tight === true, show(made));
  assert(state.nodes.filter((n) => n.props.warp === WARP.sha256).length === 44 && CARRIED.every((w) => state.nodes.filter((n) => n.props.weft === w.sha256).length === w.nodes.size), 'each node carries the file it came from');
  assert(byKey(state, '99004').props.alias === 'HAS_ELEMENT' && byKey(state, 'wot#900000').props.alias === 'FOLLOWS', 'keys are the whole concept graph\'s');
  const out = F.data(a, 'export');
  assert(out.same === true && out.files.length === 7 && out.files.every((f, i) => f.text === [WARP, ...CARRIED][i].text), show(out.files.map((f) => ({ ...f, text: undefined }))));
});

test('FV5 a graph that holds anything, and an instance on v1, are refused, and nothing is written', () => {
  const { state } = seeded();
  const again = v2(state, [seedWarp('again')]);
  F.refused(again, 'again', 409, 'not-empty');
  assert(again.state().nodes.length === state.nodes.length, 'nothing is written');
  const v1 = v2(null, [seedWarp('v1')], '');
  F.refused(v1, 'v1', 409, 'not-v2');
  assert(v1.state().nodes.length === 0, 'nothing is written');
});

test("FV42 firmware v1's installer writes nothing on v2, by the operation and by the older route", async () => {
  const a = v2(seeded().state, [at('seed', 'POST', 'lifecycle/seed-firmware', {})]);
  F.refused(a, 'seed', 409, 'not-v1');
  assert(a.state().nodes.length === seeded().state.nodes.length, 'nothing is written');
  const saved = process.env.TAPESTRY_FIRMWARE;
  process.env.TAPESTRY_FIRMWARE = 'v2';
  try {
    const answer = {};
    const res = { status(code) { answer.status = code; return this; }, json(body) { answer.body = body; return this; } };
    await require('../../src/api/firmware/installRoute').firmwareInstallRoute({ body: {} }, res);
    assert(answer.status === 409 && answer.body.code === 'not-v1', show(answer));
    let threw = null;
    try { await require('../../src/firmware/install').install({ dryRun: true }); } catch (e) { threw = e; }
    assert(threw && /runs firmware v2/.test(threw.message), 'the script refuses too');
  } finally { if (saved === undefined) delete process.env.TAPESTRY_FIRMWARE; else process.env.TAPESTRY_FIRMWARE = saved; }
});

test('FV6 only the owner may seed', () => {
  const a = v2(null, [seedWarp('admin', 'admin'), seedWarp('stranger', 'stranger')]);
  for (const id of ['admin', 'stranger']) assert(a.req(id).status === 403, `${id}: ${show(a.req(id))}`);
  assert(a.state().nodes.length === 0, 'nothing is written');
});

test('FV7 rules check-wire says tight, then names each broken end with its sentence', () => {
  const { a, state } = seeded();
  const tight = F.data(a, 'wire');
  assert(tight.tight === true && tight.brokenEnds.length === 0 && tight.missing.length === 0 && tight.mode === 'enforce', show(tight));
  const broken = copy(state);
  broken.nodes.push({ eid: 'fv-stray', labels: ['TapestryNode'], props: { tapestryKey: 'stray', uuid: `39999:${TA}:stray`, name: 'stray', created_at: 1 } });
  const d = F.data(v2(broken, [at('wire', 'GET', 'rules/check-wire')]), 'wire');
  // In no concept, it breaks R1; in no concept but word's reach, vacuously a word that isn't one, R10.
  assert(d.tight === false && show(d.brokenEnds.map((e) => e.rule)) === show(['r1', 'r10']), show(d.brokenEnds));
  const [end] = d.brokenEnds;
  assert(end.rule === 'r1' && end.says === 'Every node is an instance of some concept.' && end.tapestryKey === 'stray' && end.name === 'stray' && end.inGraph === true, show(end));
});

let LAMP = null;
function lamp() {
  if (!LAMP) { const a = v2(seeded().state, [at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' })]); LAMP = { key: F.data(a, 'lamp').concept.conceptHeader, state: a.state() }; }
  return LAMP;
}

test('FV8 a concept and its element are kept, and leave the graph tight', () => {
  const l = lamp();
  const a = v2(l.state, [at('made', 'POST', 'graph/create-element', { concept: l.key, name: 'Anglepoise' }), at('wire', 'GET', 'rules/check-wire'), at('export', 'GET', 'lifecycle/export-warp')]);
  F.data(a, 'made');
  assert(F.data(a, 'wire').tight === true, show(F.data(a, 'wire').brokenEnds));
  assert(F.data(a, 'export').same === true, "the firmware's own part is still the file");
});

test('FV9 with CHECK_WIRE not set, a write that adds a broken end is refused with its ends, and nothing is kept', () => {
  const l = lamp();
  const state = copy(l.state);
  // Word no longer reaches lamp, so an element of it would be a word by its schema alone (R10).
  const headerEid = byKey(state, l.key).eid;
  const superset = state.rels.find((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === headerEid).to;
  state.rels = state.rels.filter((r) => !(r.type === 'IS_A_SUPERSET_OF' && r.to === superset));
  const a = v2(state, [at('bad', 'POST', 'graph/create-element', { concept: l.key, name: 'Tizio', tolerate: true })]);
  const body = F.refused(a, 'bad', 409, 'broken-end');
  assert(body.brokenEnds.length > 0 && body.brokenEnds.every((e) => /^r\d+$/.test(e.rule) && typeof e.says === 'string' && typeof e.inGraph === 'boolean'), show(body.brokenEnds));
  assert(!JSON.stringify(a.state().nodes).includes('Tizio'), 'nothing of it is kept');
});

test('FV64 promote-to-concept makes an own element a concept in place, tight, and refuses a warp node', () => {
  const a = v2(seeded().state, [at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' })]);
  const lamp = F.data(a, 'lamp').concept.conceptHeader;
  const b = v2(a.state(), [at('desk', 'POST', 'graph/create-element', { concept: lamp, name: 'desk lamp' })]);
  const desk = F.data(b, 'desk').element.tapestryKey;
  const c = v2(b.state(), [at('go', 'POST', 'graph/promote-to-concept', { node: desk }), at('in', 'POST', 'graph/create-element', { concept: desk, name: 'the green one' }), at('warp', 'POST', 'graph/promote-to-concept', { node: '99004' }), at('wire', 'GET', 'rules/check-wire')]);
  const made = F.data(c, 'go');
  assert(made.outcome === 'promoted' && made.concept.conceptHeader === desk && Object.values(made.concept.nodes).every((k) => /^local#\d+$/.test(k)), show(made));
  assert(F.data(c, 'in').outcome === 'created', 'the new concept takes an element');
  F.refused(c, 'warp', 409, 'firmware-node');
  const wire = F.data(c, 'wire');
  assert(wire.tight === true, show(wire.brokenEnds));
});

test('FV63 the route locks go by the warp, also with no installed-firmware record, and a warp written elsewhere is loaded', () => {
  const nodes = [['relationship-type', 'a'.repeat(64)], ['superset', 'a'.repeat(64)]];
  // A process of its own: the reader keeps one snapshot, and the safety setting is a file.
  const code = `
    const ta = ${JSON.stringify(TA)};
    require('./src/utils/assistantKeys').getOwnerAssistantPubkey = () => ta;
    const safety = require('./src/api/firmware-safety');
    let on = true; safety.isFirmwareSafetyOn = () => on;
    const R = require('./src/lib/installedFirmware'), L = require('./src/lib/routeFirmwareLock');
    let nodes = ${JSON.stringify(nodes)}; const log = [];
    const read = async (q, p) => { log.push(q); const rows = nodes.map(([slug, warp]) => ({ uuid: '39998:' + ta + ':' + slug, warp }));
      if (q.includes('n.warp IS NOT NULL')) return rows;
      if (q.includes('RETURN n.warp AS warp')) return rows.filter((n) => n.uuid === p.uuid);
      return []; };
    const code = (kind, d, author = ta) => { const e = L.addressesLockRefusal([kind + ':' + author + ':' + d]); return e ? e.code : null; };
    const all = () => [code(39998, 'superset'), code(39998, 'nostr-relay'), code(39998, 'lamp'), code(39999, 'installed-firmware')];
    (async () => {
      const out = {};
      out.unread = all();
      await R.ensure(read, { current: true }); out.on = all(); on = false; out.off = all(); on = true;
      const state = R.firmwareState();
      let n = log.length; await R.ensure(read, { current: true }); out.same = log.length - n;
      nodes = [['relationship-type', 'b'.repeat(64)], ['superset', 'b'.repeat(64)], ['nostr-relay', 'b'.repeat(64)]];
      await R.ensure(read, { current: true }); out.newer = all();
      process.stdout.write('RESULT:' + JSON.stringify({ state, ...out }));
    })();`;
  const env = { ...process.env, TAPESTRY_FIRMWARE: 'v2' };
  const out = JSON.parse(require('child_process').execFileSync(process.execPath, ['-e', code], { cwd: require('path').join(__dirname, '../..'), env, encoding: 'utf8' }).split('RESULT:')[1]);
  assert(show(out) === show({
    state: 'listed',
    unread: ['firmware-node', 'firmware-node', 'firmware-node', 'firmware-node'],
    on: ['firmware-node', null, null, 'firmware-node'],
    off: [null, null, null, 'firmware-record'],
    same: 1,
    newer: ['firmware-node', 'firmware-node', null, 'firmware-node'],
  }), show(out));
});

test('FV61 the Health Audit passes a concept from a file, and still fails one made here that lost its primary property', () => {
  const audit = at('audit', 'GET', 'graph/check-json-schemas?pov=everyone&limit=200');
  const one = v2(null, [seedWarp('seed'), at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' }), audit]);
  const { conceptHeader: made, nodes } = F.data(one, 'lamp').concept;
  // The seed fills no store here, so the rows that read one say so: FV62 judges what it holds.
  const tree = (s) => [s.propertyTree.cause || s.propertyTree.outcome, s.propertyTree.primaryProperties.length, s.propertyTreeMatch.blockedBy].join(' ');
  const { concepts } = F.data(one, 'audit');
  const files = concepts.filter((c) => c.tapestryKey !== made);
  const wrong = files.filter((c) => c.schemas.length !== 1 || tree(c.schemas[0]) !== 'passes 0 tapestryJson');
  assert(files.length > 20 && !wrong.length, `every file's concept passes with no primary property; got ${show(wrong.map((c) => [c.name, c.schemas.map(tree)]))}`);
  const lamp = concepts.find((c) => c.tapestryKey === made).schemas[0];
  assert(lamp.propertyTree.outcome === 'passes' && lamp.propertyTree.primaryProperties.length === 1, show(lamp));

  // The same answers from check-concept; then lamp without its primary property's link.
  const state = one.state();
  const eid = (key) => byKey(state, key).eid;
  state.rels = state.rels.filter((x) => !(x.type === 'IS_THE_PRIMARY_PROPERTY_FOR' && x.to === eid(made)));
  const two = v2(state, [at('file', 'GET', `graph/check-concept?pov=everyone&concept=${encodeURIComponent(files[0].tapestryKey)}`), at('made', 'GET', `graph/check-concept?pov=everyone&concept=${encodeURIComponent(made)}`)]);
  const file = F.data(two, 'file');
  assert(file.coreNodes.outcome === 'passes' && file.coreNodes.expected === 3 && file.propertyTree.schemas[0].propertyTree.outcome === 'passes', show(file));
  const broken = F.data(two, 'made');
  assert(broken.coreNodes.missing.includes('primaryProperty') && !('expected' in broken.coreNodes) && broken.propertyTree.schemas[0].propertyTree.cause === 'none', show([nodes, broken]));
});

test("FV62 the real faults of a file's concept still fail", () => {
  const { judgeSchemas } = require('../../src/operations/catalog/graph/_conceptHealth');
  const { forestOf } = require('../../src/operations/catalog/graph/_reduction');
  const said = { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' } };
  const schema = (fields) => ({ jsonSchema: { type: 'object', properties: { dog: { type: 'object', properties: { ...said, ...fields } } } } });
  const field = (key, type, given = true) => ({ property: { key, type, ...(given ? { schema: { type } } : {}) } });
  /** dog's JSON Schema `json`, and the property nodes under it: name → [its stored JSON, whether a file brought it, whether
   *  the file has retired it]. */
  const judge = (json, props = {}, nodes = [{ tapestryKey: 's', name: 's' }]) => {
    const rows = Object.keys(props).map((k) => ({ concept: 'h', id: `id-${k}`, tapestryKey: k, property: true, primary: false, up: 'id-s', upKey: 's' }));
    const store = { s: json, other: schema({}), ...Object.fromEntries(Object.entries(props).map(([k, [j]]) => [k, j])) };
    const storedOf = (k) => (store[k] ? { json: store[k], missing: false } : { json: null, missing: true });
    const files = { schemas: new Map([['s', 'id-s']]), rows, fromFile: new Set(Object.keys(props).filter((k) => props[k][1])), retired: new Set(Object.keys(props).filter((k) => props[k][2])) };
    return judgeSchemas({ concept: { tapestryKey: 'h', name: 'dog', key: 'dog' }, nodes, forest: forestOf(rows, storedOf), storedOf, files });
  };
  const match = (...a) => { const [{ propertyTreeMatch: m, fields }] = judge(...a); return show([m.cause || m.outcome, m.differences.map((d) => [d.path, d.only]), fields]); };
  const is = (what, got, want) => assert(got === show(want), `${what}: ${got}`);
  is('no field but the three', match(schema({})), ['passes', [], { named: 0, held: 0 }]);
  is('a field and its node', match(schema({ breed: { type: 'string' } }), { breed: [field('breed', 'string'), true] }), ['passes', [], { named: 1, held: 1 }]);
  is("a file's field with no schema", match(schema({}), { breed: [field('breed', 'string', false), true] }), ['passes', [], { named: 0, held: 0 }]);
  is('a field with no node', match(schema({ breed: { type: 'string' } })), ['differs', [['dog.breed', 'schema']], { named: 1, held: 0 }]);
  is("a file's node with a schema and no field", match(schema({}), { breed: [field('breed', 'string'), true] }), ['differs', [['dog.breed', 'tree']], { named: 0, held: 0 }]);
  is('a field its file has retired', match(schema({}), { breed: [field('breed', 'string'), true, true] }), ['passes', [], { named: 0, held: 0 }]);
  is('a node made here with no field', match(schema({}), { breed: [field('breed', 'string', false), false] }), ['differs', [['dog.breed', 'tree']], { named: 0, held: 0 }]);
  is('another type', match(schema({ breed: { type: 'string' } }), { breed: [field('breed', 'number'), true] }), ['differs', [['dog.breed', null]], { named: 1, held: 1 }]);
  is("a node that can't say its field", match(schema({}), { breed: [{}, true] }), ['unreadable', [], { named: 0, held: 0 }]);
  is('no section for the concept', match({ jsonSchema: { type: 'object', properties: {} } }), ['no-section', [], null]);
  const [gone] = judge(null);
  assert(gone.tapestryJson.cause === 'missing' && gone.propertyTreeMatch.blockedBy === 'tapestryJson', show(gone));
  const [unusable] = judge({ jsonSchema: { type: 'nonsense' } });
  assert(unusable.usable.cause === 'no-compile' && unusable.propertyTreeMatch.blockedBy === 'usable', show(unusable));
  const [, second] = judge(schema({}), {}, [{ tapestryKey: 's', name: 's' }, { tapestryKey: 'other', name: 'other' }]);
  assert(second.propertyTree.cause === 'none', `a second JSON Schema, made here, has no property tree: ${show(second)}`);
});

test('FV10 the reader of broken ends keeps what it can show and drops the rest', async () => {
  const { brokenEndsOf } = await import('../../src/lib/explorerChange.js').then((m) => m.default || m);
  const got = brokenEndsOf([{ rule: 'r5', says: 'x', tapestryKey: '99001', name: 'dog', inGraph: true }, { rule: 'r2', tapestryKey: 7, name: '' }, null, 'r1', {}]);
  assert(show(got) === show([{ rule: 'r5', says: 'x', tapestryKey: '99001', name: 'dog', inGraph: true }, { rule: 'r2', says: null, tapestryKey: null, name: null, inGraph: false }]), show(got));
  assert(brokenEndsOf(undefined).length === 0, 'none when none were sent');
});

test('FV11 a weft that does not belong on the warp is refused', async () => {
  const good = `fibercode 1\nweft x 1\nwarp ${WARP.sha256}\nn 100000 {"name":"x"}\nt 99008 99004 100000\n`;
  const { key } = (await fibercode.weave(WARP.text, [good])).nodes.at(-1);
  assert(key === 'x#100000', key);
  const bad = { 'another warp': [good.replace(WARP.sha256, 'a'.repeat(64))], 'a missing number': [good.replace('t 99008', 't 99025')], 'the same name twice': [good, good], 'a second warp': [WARP.text] };
  for (const [what, wefts] of Object.entries(bad)) {
    let threw = null;
    try { await fibercode.weave(WARP.text, wefts); } catch (e) { threw = e; }
    assert(threw && await fibercode.isFibercodeError(threw), `${what} is refused; got ${threw}`);
  }
});

test('FV12 every name the rules use is bound to the number rules.dl gives it', () => {
  const CW = require('../../src/operations/checkwire');
  const said = [...require('fs').readFileSync(CW.RULES_FILE, 'utf8').matchAll(/^#const (\w+)\s*= (\d+)\./gm)].map((m) => [m[1], m[2]]);
  const { state } = seeded();
  const rows = state.nodes.filter((n) => n.labels.includes('TapestryNode')).map((n) => ({ key: n.props.tapestryKey, address: n.props.uuid, name: n.props.name }));
  const { KERNEL } = require('../../src/lib/installedFirmware');
  const typeAddress = (slug) => { const of = KERNEL.types.find((x) => x.slug === slug); const n = of && state.nodes.find((x) => x.props.alias === of.alias); return n ? n.props.uuid : null; };
  const planned = CW.plan({ conceptAddress: (slug) => `39998:${TA}:${slug}`, typeAddress, relationshipTypes: () => ({}) });
  const { consts } = CW.bind(rows, planned);
  assert(said.length === 12 && said.every(([name, number]) => consts[name] === number), show([said, consts]));
});

test("FV13 an address holds a weft node's key, escaped, and reads back as that key", async () => {
  const A = await import('../../src/lib/explorerAddress.js').then((m) => m.default || m);
  const key = `${WEFT}#200028`;
  const at = A.nodePath(key, '99000');
  assert(at === '/explorer/node/nostr%23200028?from=99000', at);
  assert(show(A.nodeAddressOf('/explorer/node/nostr%23200028')) === show({ form: 'open', key }), show(A.nodeAddressOf('/explorer/node/nostr%23200028')));
  assert(A.pageOf(A.conceptPath(key, 'elements')).key === key, 'a concept page');
  const rel = A.pageOf(A.relationshipPath('HAS_ELEMENT', key, '99004'));
  assert(rel.from === key && rel.to === '99004', show(rel));
  const steps = [{ concept: key }, { node: '99004' }, { relationship: { type: 'HAS_ELEMENT', from: key, to: 'nostr#200029' } }, { relationship: { type: 'X', from: '12345678-abcd-4bcd-8bcd-123456789012', to: key } }];
  assert(show(A.readRoute(A.writeRoute(steps))) === show(steps), show(A.readRoute(A.writeRoute(steps))));
});

test('FV14 the demo panel shows only where it is turned on, and only to the owner or a local caller', () => {
  const { handleFiberDemo } = require('../../src/api/fiber-demo');
  const was = { env: { ...process.env } };
  const said = (req) => { let body; handleFiberDemo(req, { json: (b) => { body = b; } }); return body.data.on; };
  const local = { localTrusted: true };
  try {
    Object.assign(process.env, { FIBER_DEMO: 'on', TAPESTRY_FIRMWARE: 'v2', CHECK_WIRE: 'enforce' });
    assert(said(local) === true, 'on for a local caller');
    assert(said({}) === false && said({ session: { authenticated: true, pubkey: 'b'.repeat(64) } }) === false, 'off for a visitor and for another signed-in person');
    for (const [name, value] of [['FIBER_DEMO', ''], ['TAPESTRY_FIRMWARE', ''], ['CHECK_WIRE', 'report']]) {
      const kept = process.env[name];
      process.env[name] = value;
      assert(said(local) === false, `off with ${name}=${value || 'nothing'}`);
      process.env[name] = kept;
    }
  } finally {
    for (const k of ['FIBER_DEMO', 'TAPESTRY_FIRMWARE', 'CHECK_WIRE']) { if (was.env[k] === undefined) delete process.env[k]; else process.env[k] = was.env[k]; }
  }
  // The repair finds what the break made by its mark alone.
  const D = require('../../src/lib/explorerDemo');
  assert(D.BREAK.includes(`{fiberDemo: '${D.MARK}'}`) && D.REPAIR.includes(`{fiberDemo: '${D.MARK}'}`), 'the mark');
});

// ── loading a weft (ADR fibercode-v2/0002) ──
const DOGS = require('fs').readFileSync(require('path').join(__dirname, '../fiber/wefts/dogs.weft'), 'utf8');
const load = (id, text, query = '', caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/lifecycle/load-weft${query}`, caller, contentType: 'application/octet-stream', rawBody: text });
const wefts = (id, caller) => at(id, 'GET', 'lifecycle/list-wefts', null, caller);
const wire = at('wire', 'GET', 'rules/check-wire');
const size = (state) => [state.nodes.length, state.rels.length].join();

test("FV15 only the warp is locked: a weft's nodes are edited and deleted, still under the check wire", () => {
  const relay = `${WEFT}#200028`;
  const a = v2(seeded().state, [
    at('warp', 'POST', 'graph/delete-node', { node: '99021' }),
    at('rename', 'POST', 'graph/update-node', { node: relay, name: 'nos dot lol' }),
    at('named', 'GET', `graph/describe-node?node=${encodeURIComponent(relay)}`),
    at('delete', 'POST', 'graph/delete-node', { node: relay }),
    at('unused', 'POST', 'graph/delete-node', { node: 'wot#900002' }),
    wire, at('export', 'GET', 'lifecycle/export-warp'), wefts('list'),
  ]);
  assert(a.req('warp').status === 409, `a warp node stays: ${show(a.req('warp').body)}`);
  F.data(a, 'rename');
  assert(show(F.data(a, 'named')).includes('nos dot lol'), 'the new name');
  F.data(a, 'delete'); F.data(a, 'unused');
  assert(!byKey(a.state(), relay) && byKey(a.state(), '99021'), 'the relay is gone, and the warp node is there');
  assert(F.data(a, 'wire').tight === true, show(F.data(a, 'wire').brokenEnds));
  const { files } = F.data(a, 'export');
  assert(show(files.map((f) => f.same)) === show([true, true, true, false, false, true, true]), 'only the nostr and wot files differ from what was loaded');
  assert([2, 3].every((i) => F.data(a, 'list').wefts[i].inGraph === F.data(a, 'list').wefts[i].nodes - 1), show(F.data(a, 'list')));
  const inUse = v2(seeded().state, [at('type', 'POST', 'graph/delete-node', { node: 'meaning#100003' })]);
  assert(inUse.req('type').status === 409 && byKey(inUse.state(), 'meaning#100003'), `a link type in use stays: ${show(inUse.req('type').body)}`);
});

let KENNEL = null;
function kennel() {
  if (!KENNEL) {
    const a = v2(seeded().state, [load('preview', DOGS, '?dryRun=true'), wefts('before'), load('dogs', DOGS), load('again', DOGS), wefts('after'), wire, at('export', 'GET', 'lifecycle/export-warp')]);
    KENNEL = { a, state: a.state() };
  }
  return KENNEL;
}

test('FV16 Dogs: the preview writes nothing, the load is tight and listed, and the file comes back', () => {
  const { a, state } = kennel();
  const seen = F.data(a, 'preview');
  assert(seen.dryRun === true && seen.tight === true && seen.nodes === 11 && seen.triples === 20 && seen.was === null && seen.change === null && seen.weft.name === 'dogs', show(seen));
  assert(F.data(a, 'before').wefts.length === 6, 'the preview loaded nothing');
  const made = F.data(a, 'dogs');
  assert(made.dryRun === false && made.nodes === 11 && made.triples === 20 && made.change.operation === 'lifecycle load-weft', show(made));
  assert(byKey(state, 'dogs#100007').props.name === 'Fido' && byKey(state, 'dogs#100000').props.uuid === `39998:${TA}:dog`, 'its nodes are there');
  F.refused(a, 'again', 409, 'already-loaded');
  const listed = F.data(a, 'after');
  assert(listed.mayLoad === true && listed.wefts.length === 7 && listed.wefts[6].name === 'dogs' && listed.wefts[6].stratum === false && listed.wefts[5].stratum === true && listed.wefts[6].version === 1 && listed.wefts[6].inGraph === 11 && listed.warp.inGraph === 44, show(listed));
  assert(F.data(a, 'wire').tight === true && F.data(a, 'wire').nodes === seen.graph.nodes && F.data(a, 'wire').triples === seen.graph.triples, 'the preview foresaw the graph');
  const out = F.data(a, 'export');
  assert(out.same === true && out.files[7].text === DOGS, 'Dogs, byte for byte');
});

const DOGS2 = DOGS.replace('weft dogs 1', 'weft dogs 2').replace('"Rex"', '"Rexie"').replace('"chihuahua"}\n', '"chihuahua"}\nn 100011 {"name":"Lassie"}\n').replace('t 100001 99007 100006\n', 't 100001 99004 100011\nt 100001 99007 100006\n');

test('FV17 a newer version adds only what is new, and may take nothing out', () => {
  const a = v2(kennel().state, [
    at('gone', 'POST', 'graph/delete-node', { node: 'dogs#100009' }),
    load('cut', DOGS2.replace('n 100010 {"name":"chihuahua"}\n', '').replace('t 100004 99004 100010\n', ''), '?dryRun=true'),
    load('same', DOGS.replace('"Rex"', '"Rexie"')),
    load('two', DOGS2), wefts('list'), wire,
  ]);
  F.data(a, 'gone');
  const cut = F.refused(a, 'cut', 409, 'not-append-only');
  assert(/removes 1 node \(100010\)/.test(cut.error) && /removes 1 triple/.test(cut.error), cut.error);
  assert(/higher version/.test(F.refused(a, 'same', 409, 'already-loaded').error), 'a changed file of the same version');
  const two = F.data(a, 'two');
  assert(two.was === 1 && two.nodes === 1 && two.triples === 1 && two.relabelled === 1 && two.tight === true, show(two));
  const state = a.state();
  assert(byKey(state, 'dogs#100011').props.name === 'Lassie' && byKey(state, 'dogs#100008').props.name === 'Rexie' && !byKey(state, 'dogs#100009'), 'Lassie is new, Rex has the new name, and the beagle stays deleted');
  const dogs = F.data(a, 'list').wefts[6];
  assert(dogs.version === 2 && dogs.nodes === 12 && dogs.inGraph === 11, show(dogs));
  assert(F.data(a, 'wire').tight === true, 'tight');
});

test('FV18 each weft that does not fit is refused, with nothing written', () => {
  const on = (names, first = 900000) => `fibercode 1\nweft x 1\nwarp ${WARP.sha256}\n${names.map((n) => `on ${n}\n`).join('')}n ${first} {"name":"x"}\n`;
  const inRelays = 't 200007 99004 900000\n';
  const cases = {
    'another warp': [DOGS.replace(WARP.sha256, 'a'.repeat(64)), 409, 'wrong-warp'],
    'a weft beneath that is missing': [`${on(['cats 1'])}t 99017 99004 900000\n`, 409, 'missing-stratum'],
    'a weft beneath that is too old': [`${on(['nostr 2'])}${inRelays}`, 409, 'missing-stratum'],
    'numbers shared with a weft beneath': [`${on(['meaning 1'], 100000)}t 99017 99004 100000\n`, 409, 'wont-weave'],
    'a number nobody defines': [`${on([])}${inRelays}`, 409, 'wont-weave'],
    "a link type's name in use": [`${on([]).replace('{"name":"x"}', '{"alias":"FOLLOWS","name":"x"}')}t 99009 99004 900000\n`, 409, 'alias-taken'],
    'a property the app has none for': [`${on([]).replace('{"name":"x"}', '{"colour":"red","name":"x"}')}t 99017 99004 900000\n`, 400, 'bad-weft'],
    'a warp': [WARP.text, 400, 'bad-weft'],
    'other text': ['hello\n', 400, 'bad-weft'],
    'an empty file': ['', 400, 'bad-weft'],
  };
  const list = Object.entries(cases);
  const { state } = seeded();
  const a = v2(state, list.map(([, [text]], i) => load(`c${i}`, text)));
  list.forEach(([what, [, status, code]], i) => {
    const r = a.req(`c${i}`);
    assert(r.status === status && r.body.code === code && /Nothing was loaded\.$/.test(r.body.error), `${what}: ${r.status} ${show(r.body)}`);
  });
  assert(size(a.state()) === size(state), 'nothing is written');
  const gone = v2(state, [at('gone', 'POST', 'graph/delete-node', { node: 'wot#900002' }), load('x', `${on(['wot 1'], 1100000)}t 1100000 900002 1100000\n`)]);
  F.data(gone, 'gone');
  assert(/wot#900002 \(report\)/.test(F.refused(gone, 'x', 409, 'missing-node').error), 'the deleted node is named');
});

test('FV40 meaning, nostr or app from before the split is refused, and so is json, wot or neo4j where one is loaded', async () => {
  const draft = (text, n) => text.replace('\nn ', `\nn ${n} {"name":"moved"}\nn `);
  for (const w of CARRIED) assert(!fibercode.isDraft(w), `${w.weft.name} is current`);
  const old = draft(CARRIED[0].text, 100001);
  assert(fibercode.isDraft(await fibercode.read(old)), 'a draft is told by a number that moved');
  const { state } = seeded();
  const a = v2(state, [load('old', old)]);
  F.refused(a, 'old', 409, 'draft-weft');
  assert(size(a.state()) === size(state), 'nothing is written');
  // A graph that took a draft: the change entry of its load keeps the file.
  const held = JSON.parse(JSON.stringify(state));
  held.nodes.find((n) => n.props.weftName === 'meaning').props.weftText = old;
  F.refused(v2(held, [load('json', CARRIED[1].text)]), 'json', 409, 'draft-weft');
});

test('FV41 a node with no name is called by its sym, and its file comes back as it was', () => {
  const nameless = DOGS.replace('"name":"Rex"', '"sym":"rex"');
  assert(nameless !== DOGS, 'Rex lost his name');
  const { state } = seeded();
  const a = v2(state, [
    load('preview', nameless, '?dryRun=true'), load('dogs', nameless), wire, at('node', 'GET', 'graph/describe-node?node=dogs%23100008'),
    at('told', 'POST', 'graph/update-node', { node: 'dogs#100008', description: 'A good dog' }), out('same', 'dogs'),
    at('rename', 'POST', 'graph/update-node', { node: 'dogs#100008', name: 'Rexie' }), out('named', 'dogs'),
  ]);
  assert(F.data(a, 'preview').tight === true && F.data(a, 'dogs').nodes === 11 && F.data(a, 'wire').tight === true, show(F.data(a, 'dogs')));
  assert(show(F.data(a, 'node')).includes('"name":"rex"'), show(F.data(a, 'node')));
  F.data(a, 'told');
  assert(F.data(a, 'same').text === nameless && F.data(a, 'same').changed === false, F.data(a, 'same').text);
  F.data(a, 'rename');
  assert(F.data(a, 'named').text.includes('{"name":"Rexie","sym":"rex"}'), 'a name given here is its name');
  const b = v2(state, [load('bare', DOGS.replace('"name":"Rex"', '"plural":"rexes"')), load('empty', DOGS.replace('"name":"Rex"', '"name":" ","sym":"rex"'))]);
  for (const id of ['bare', 'empty']) assert(/Node 100008 has (no|an empty) name/.test(F.refused(b, id, 400, 'bad-weft').error), id);
});

test('FV19 a weft that would break a rule shows it first, and is kept only when accepted', () => {
  const stray = DOGS.replace('"chihuahua"}\n', '"chihuahua"}\nn 100011 {"name":"stray"}\n');
  const { state } = seeded();
  const a = v2(state, [load('preview', stray, '?dryRun=true'), load('refused', stray)]);
  const seen = F.data(a, 'preview');
  assert(seen.tight === false && seen.brokenEnds.some((e) => e.rule === 'r1' && e.tapestryKey === 'dogs#100011' && e.name === 'stray' && e.inGraph === false), show(seen.brokenEnds));
  assert(F.refused(a, 'refused', 409, 'broken-end').brokenEnds.length === seen.brokenEnds.length, 'the same ends');
  assert(size(a.state()) === size(state), 'nothing is written');
  const kept = v2(state, [load('kept', stray, '?acceptBroken=true'), wire]);
  assert(F.data(kept, 'kept').nodes === 12 && F.data(kept, 'wire').tight === false && F.data(kept, 'wire').brokenEnds.length === seen.brokenEnds.length, show(F.data(kept, 'wire').brokenEnds));
});

test('FV20 a concept whose name another has gets an address of its own', () => {
  const a = v2(seeded().state, [at('dog', 'POST', 'graph/create-concept', { name: 'dog' }), load('dogs', DOGS), wire]);
  F.data(a, 'dog'); F.data(a, 'dogs');
  const state = a.state();
  assert(byKey(state, 'dogs#100000').props.uuid === `39998:${TA}:dog-dogs-100000` && byKey(state, 'dogs#100003').props.uuid === `39998:${TA}:dog-breed`, byKey(state, 'dogs#100000').props.uuid);
  const uuids = state.nodes.filter((n) => n.labels.includes('TapestryNode') && n.props.uuid).map((n) => n.props.uuid);
  assert(new Set(uuids).size === uuids.length, 'no two nodes share an address');
  assert(F.data(a, 'wire').tight === true, 'tight');
});

test('FV21 only the owner loads, an admin sees the list, and v1 takes none', () => {
  const { state } = seeded();
  const a = v2(state, [load('admin', DOGS, '', 'admin'), load('stranger', DOGS, '?dryRun=true', 'stranger'), wefts('list', 'admin')]);
  assert(a.req('admin').status === 403 && a.req('stranger').status === 403 && size(a.state()) === size(state), 'refused');
  assert(F.data(a, 'list').mayLoad === false && F.data(a, 'list').wefts.length === 6, show(F.data(a, 'list')));
  const v1 = v2(null, [load('v1', DOGS), wefts('list')], '');
  F.refused(v1, 'v1', 409, 'not-v2');
  assert(F.data(v1, 'list').on === false, 'off on v1');
});

// ── a newer version that retires (fibercode SPEC.md, Retiring; ADR fibercode-v2/0005) ──
// Version 2: Lassie is new, chihuahua is retired, and Fido leaves the small dogs for dogs in general.
const RETIRED = DOGS2.replace('"Rexie"', '"Rex"').replace('t 100001 99004 100008\n', 't 100001 99004 100007\nt 100001 99004 100008\n') + 'r 100010\nr 100006 99004 100007\n';
const has = (state, from, to) => state.rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === byKey(state, from).eid && r.to === byKey(state, to).eid);

test('FV42 a newer version retires in place, and leaves what a person made, renamed or deleted', () => {
  const plain = v2(kennel().state, [load('preview', RETIRED, '?dryRun=true'), load('two', RETIRED), out('dogs', 'dogs'), at('warp', 'GET', 'lifecycle/export-warp'), wefts('list'), wire, load('again', RETIRED)]);
  const seen = F.data(plain, 'preview');
  assert(seen.tight && seen.nodes === 1 && seen.triples === 2 && seen.linksRetired === 1 && seen.linksKept === 0 && show(seen.retired) === show([{ tapestryKey: 'dogs#100010', name: 'chihuahua' }]), show(seen));
  assert(F.data(plain, 'wire').tight && F.data(plain, 'wire').nodes === seen.graph.nodes && F.data(plain, 'wire').triples === seen.graph.triples, 'the preview foresaw the graph');
  const state = plain.state();
  assert(byKey(state, 'dogs#100010').props.retired === 'dogs 2' && has(state, 'dogs#100004', 'dogs#100010'), 'chihuahua stays a breed, marked');
  assert(!has(state, 'dogs#100006', 'dogs#100007') && has(state, 'dogs#100001', 'dogs#100007'), 'Fido left the small dogs');
  assert(state.nodes.filter((n) => n.props.retired).length === 1, 'no other node is marked');
  assert(F.data(plain, 'two').change.changes.some((c) => c.change === 'relationship-removed' && c.from === 'dogs#100006' && c.to === 'dogs#100007') && F.data(plain, 'two').change.changes.some((c) => c.change === 'nodes-retired'), 'the history says so');
  assert(F.data(plain, 'dogs').text === RETIRED && F.data(plain, 'dogs').changed === false, F.data(plain, 'dogs').text);
  assert(F.data(plain, 'warp').files[7].text === RETIRED, 'export-warp too');
  const listed = F.data(plain, 'list').wefts[6];
  assert(listed.version === 2 && listed.nodes === 12 && listed.inGraph === 12 && listed.retired === 1, show(listed));
  F.refused(plain, 'again', 409, 'already-loaded');

  const mine = v2(kennel().state, [
    at('rename', 'POST', 'graph/update-node', { node: 'dogs#100008', name: 'Rexie' }), at('gone', 'POST', 'graph/delete-node', { node: 'dogs#100009' }),
    at('made', 'POST', 'graph/create-element', { concept: 'dogs#100003', name: 'poodle' }),
    at('type', 'POST', 'graph/create-element', { concept: '99001', name: 'is like', fields: { alias: 'IS_LIKE' } }),
    at('like', 'POST', 'graph/add-relationship', { from: 'local#10000000', to: 'dogs#100010', type: 'IS_LIKE' }), load('two', RETIRED), wire,
  ]);
  for (const id of ['rename', 'gone', 'made', 'type', 'like', 'two']) F.data(mine, id);
  const after = mine.state();
  assert(byKey(after, 'dogs#100008').props.name === 'Rexie' && !byKey(after, 'dogs#100009') && byKey(after, 'local#10000000').props.name === 'poodle', 'the rename, the delete and the poodle');
  assert(after.rels.some((r) => r.type === 'IS_LIKE' && r.to === byKey(after, 'dogs#100010').eid), "the person's own link to the retired node");
  assert(F.data(mine, 'wire').tight === true, show(F.data(mine, 'wire').brokenEnds));
});

test('FV42b a retired node names its version only when it is known, and an older file is called older', () => {
  const chihuahua = (state) => byKey(state, 'dogs#100010').props.retired;
  const three = RETIRED.replace('weft dogs 2', 'weft dogs 3');
  const next = DOGS2.replace('weft dogs 2', 'weft dogs 3') + 'r 100010\n';
  const a = v2(kennel().state, [load('three', three), load('older', RETIRED), load('changed', three.replace('"Rex"', '"Rexie"'))]);
  F.data(a, 'three');
  assert(chihuahua(a.state()) === 'dogs', `from 1 to 3, either may have retired it: ${chihuahua(a.state())}`);
  const older = F.refused(a, 'older', 409, 'already-loaded').error;
  assert(older === 'dogs 3 is loaded, and this file is dogs 2, an older version. A graph never goes back to one. Nothing was loaded.', older);
  assert(/is another dogs 3\. A changed weft/.test(F.refused(a, 'changed', 409, 'already-loaded').error), 'the same version, changed');
  const b = v2(kennel().state, [load('two', DOGS2), load('three', next)]);
  F.data(b, 'two'); F.data(b, 'three');
  assert(chihuahua(b.state()) === 'dogs 3', `2 had it still: ${chihuahua(b.state())}`);
  const c = v2(kennel().state, [load('two', RETIRED), load('three', three)]);
  F.data(c, 'two'); F.data(c, 'three');
  assert(chihuahua(c.state()) === 'dogs 2', `a mark there stays: ${chihuahua(c.state())}`);
});

// A weft whose own dog is like the retired chihuahua.
const pups = () => `fibercode 1\nweft pups 1\nwarp ${WARP.sha256}\non dogs 1\nn 1100000 {"name":"Pip"}\nn 1100001 {"alias":"IS_LIKE","name":"is like"}\nt 99009 99004 1100001\nt 100001 99004 1100000\nt 1100000 1100001 100010\n`;

test("FV43 a retired node isn't written where the weft is new, until another weft names it", () => {
  const a = v2(seeded().state, [load('two', RETIRED), out('dogs', 'dogs'), wefts('list'), wire]);
  assert(F.data(a, 'two').nodes === 11 && !byKey(a.state(), 'dogs#100010') && F.data(a, 'wire').tight, show(F.data(a, 'two')));
  assert(F.data(a, 'dogs').text === RETIRED && F.data(a, 'dogs').changed === false, 'the whole file comes back all the same');
  assert(F.data(a, 'list').wefts[6].nodes === 11 && F.data(a, 'list').wefts[6].inGraph === 11 && F.data(a, 'list').wefts[6].retired === 0, show(F.data(a, 'list').wefts[6]));
  const b = v2(a.state(), [load('pups', pups()), out('dogs', 'dogs'), out('file', 'pups'), wire]);
  assert(F.data(b, 'pups').nodes === 3 && F.data(b, 'wire').tight, show(F.data(b, 'pups')));
  const back = byKey(b.state(), 'dogs#100010');
  assert(back.props.retired === 'dogs 2' && back.props.weft === fibercode.sha256(RETIRED) && has(b.state(), 'dogs#100004', 'dogs#100010'), show(back.props));
  assert(F.data(b, 'dogs').text === RETIRED && F.data(b, 'file').text === pups(), 'both files, byte for byte');
});

test('FV44 a mark taken off again: the node that stayed is used, not written twice', () => {
  const three = RETIRED.replace('weft dogs 2', 'weft dogs 3').replace(/r .*\n/g, '');
  const a = v2(kennel().state, [load('two', RETIRED), load('three', three), out('dogs', 'dogs'), wire]);
  F.data(a, 'two');
  assert(F.data(a, 'three').nodes === 0 && F.data(a, 'three').triples === 1, show(F.data(a, 'three')));
  const state = a.state();
  assert(state.nodes.filter((n) => n.props.tapestryKey === 'dogs#100010').length === 1 && byKey(state, 'dogs#100010').props.retired === undefined && has(state, 'dogs#100006', 'dogs#100007'), 'one chihuahua, unmarked, and Fido is small again');
  assert(F.data(a, 'dogs').text === three && F.data(a, 'wire').tight, 'the file, tight');
});

test("FV45 a person's own link stays, a deleted node isn't linked to, and a version that would break a rule is refused", () => {
  const held = copy(kennel().state);
  held.rels.find((r) => r.type === 'HAS_ELEMENT' && r.from === byKey(held, 'dogs#100006').eid).props.note = 'he is tiny';
  const a = v2(held, [load('two', RETIRED), wire]);
  assert(F.data(a, 'two').linksRetired === 0 && F.data(a, 'two').linksKept === 1 && has(a.state(), 'dogs#100006', 'dogs#100007') && F.data(a, 'wire').tight, show(F.data(a, 'two')));

  const more = RETIRED.replace('t 100001 99007 100006\n', 't 100001 99004 100009\nt 100001 99007 100006\n').replace('t 100001 99004 100009\n', '').replace('t 100001 99004 100008\n', 't 100001 99004 100008\nt 100001 99004 100009\n');
  const b = v2(kennel().state, [at('gone', 'POST', 'graph/delete-node', { node: 'dogs#100009' }), load('two', more), wire]);
  F.data(b, 'gone');
  assert(F.data(b, 'two').skipped === 1 && !byKey(b.state(), 'dogs#100009') && F.data(b, 'wire').tight, show(F.data(b, 'two')));

  const wrong = `${DOGS.replace('weft dogs 1', 'weft dogs 2')}r 99008 99004 100003\n`;
  const c = v2(kennel().state, [load('wrong', wrong)]);
  assert(F.refused(c, 'wrong', 409, 'broken-end').brokenEnds.length > 0 && size(c.state()) === size(kennel().state), 'refused, nothing written');
});

test('FV46 a form offers no retired field', () => {
  const { formFields } = require('../../src/lib/explorerChange');
  const field = (name, retired) => ({ name, path: [name], type: 'string', retired });
  assert(formFields([field('tail', 'dogs 2'), field('coat', null), { name: 'when', path: ['when'], type: 'string' }], null, 'dog').map((f) => f.field).join() === 'coat,when', 'tail is left out');
});

// ── a weft with a text file: its descriptions and schemas (fibercode SPEC.md, Text; ADR fibercode-v2/0006) ──
const textOf = (...entries) => `fibercode-text 1\nof dogs\n${entries.map(([n, c]) => `n ${n} ${JSON.stringify(c)}\n`).join('')}`;
const TOLD = [[100000, { description: 'A pet that barks.' }], [100001, { description: 'Every dog there is.' }], [100002, { description: 'What a dog must have.', schema: { required: ['name'], type: 'object' } }], [100006, { description: 'Dogs under ten kilos.' }], [100008, { description: 'A red setter.' }]];
const naming = (weft, text) => weft.replace(/(\nwarp .*\n(?:on .*\n)*)/, `$1text ${fibercode.sha256(text)}\n`);
const tagOf = (state, key, type) => {
  const n = byKey(state, key);
  const t = state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === n.eid).map((r) => state.nodes.find((x) => x.eid === r.to)).filter((x) => x.props.type === type);
  return t.length === 1 ? t[0].props.value : t.length ? t.map((x) => x.props.value) : null;
};
const jsonOf = (state, key) => JSON.parse(tagOf(state, key, 'json'));

test('FV47 a weft with a text file is loaded with it, and gives both back', () => {
  const text = textOf(...TOLD);
  const weft = naming(DOGS, text);
  const { state } = seeded();
  const bad = v2(state, [
    load('alone', weft), load('other', weft + textOf(...TOLD.slice(1))), load('unasked', DOGS + text), load('odd', weft + text.replace('n 100000 ', 'n 0100000 ')),
    load('empty', naming(DOGS, textOf([100000, { description: ' ' }])) + textOf([100000, { description: ' ' }])),
  ]);
  assert(/Send both/.test(F.refused(bad, 'alone', 400, 'text-missing').error), 'the weft alone');
  for (const id of ['other', 'unasked', 'odd', 'empty']) F.refused(bad, id, 400, 'wrong-text');
  assert(size(bad.state()) === size(state), 'nothing is written');

  const a = v2(state, [load('preview', weft + text, '?dryRun=true'), load('dogs', weft + text), out('back', 'dogs'), out('nostr', 'nostr'), wefts('list'), wire, at('dog', 'GET', 'graph/describe-concept?concept=dogs%23100000')]);
  assert(F.data(a, 'preview').described === 5 && F.data(a, 'dogs').described === 5 && F.data(a, 'dogs').nodes === 11, show(F.data(a, 'dogs')));
  const got = a.state();
  assert(tagOf(got, 'dogs#100000', 'description') === 'A pet that barks.' && jsonOf(got, 'dogs#100000').conceptHeader.description === 'A pet that barks.', 'a concept');
  assert(tagOf(got, 'dogs#100001', 'description') === 'Every dog there is.' && jsonOf(got, 'dogs#100001').superset.description === 'Every dog there is.', 'a superset');
  assert(tagOf(got, 'dogs#100002', 'description') === 'What a dog must have.' && jsonOf(got, 'dogs#100002').jsonSchema.description === 'What a dog must have.', 'a schema');
  assert(tagOf(got, 'dogs#100006', 'description') === 'Dogs under ten kilos.', 'a set');
  assert(jsonOf(got, 'dogs#100008').dog.description === 'A red setter.', show(jsonOf(got, 'dogs#100008')));
  assert(F.data(a, 'dog').concept.description === 'A pet that barks.', show(F.data(a, 'dog').concept));
  const back = F.data(a, 'back');
  assert(back.text === weft && back.changed === false && back.textFile.text === text && back.textFile.file === 'dogs-1.text' && F.data(a, 'nostr').textFile === null, show(back));
  assert(F.data(a, 'list').wefts[6].hasText === true && F.data(a, 'list').wefts[5].hasText === false && F.data(a, 'wire').tight, 'listed, tight');
});

test("FV48 a newer version's names and descriptions are taken where nobody edited them", () => {
  const text = textOf(...TOLD);
  const next = textOf(...TOLD.slice(0, 4).map(([n, c]) => [n, { ...c, description: `${c.description} Really.` }]), [100008, { description: 'An Irish setter.' }], [100009, { description: 'A beagle.' }]);
  const renamed = DOGS.replace('weft dogs 1', 'weft dogs 2').replace('"Rex"', '"Rexie"').replace('{"name":"dog","plural":"dogs"}', '{"name":"hound","plural":"hounds"}');
  const two = naming(renamed, next);
  assert(two !== DOGS && two.includes('hound'), 'version 2 renames the concept');
  // From a version with no text at all.
  const plain = v2(kennel().state, [
    at('mine', 'POST', 'graph/create-element', { concept: 'dogs#100000', name: 'Lassie', fields: { description: 'Mine.' } }),
    load('two', two + next), out('back', 'dogs'), wire, at('more', 'POST', 'graph/create-element', { concept: 'dogs#100000', name: 'Laika' }),
  ]);
  for (const id of ['mine', 'two', 'more']) F.data(plain, id);
  assert(F.data(plain, 'two').relabelled === 2 && F.data(plain, 'two').described === 6 && F.data(plain, 'two').changesKept === 0 && F.data(plain, 'two').nodes === 0, show(F.data(plain, 'two')));
  const state = plain.state();
  const header = byKey(state, 'dogs#100000');
  assert(header.props.name === 'hound' && header.props.tapestryValue === 'hound' && header.props.plural === 'hounds' && tagOf(state, 'dogs#100000', 'names') === 'hound' && tagOf(state, 'dogs#100000', 'description') === 'A pet that barks. Really.', show(header.props));
  assert(header.props.uuid === byKey(kennel().state, 'dogs#100000').props.uuid && jsonOf(state, 'dogs#100000').conceptHeader.oKeys.singular === 'dog' && jsonOf(state, 'dogs#100000').conceptHeader.oNames.singular === 'hound', 'the same address and key');
  assert(jsonOf(state, 'dogs#100008').dog.name === 'Rexie' && jsonOf(state, 'dogs#100008').dog.description === 'An Irish setter.' && tagOf(state, 'dogs#100008', 'name') === 'Rexie', show(jsonOf(state, 'dogs#100008')));
  assert(jsonOf(state, 'local#10000000').dog.description === 'Mine.' && jsonOf(state, 'local#10000001').dog.name === 'Laika', 'what was made here fits the concept still');
  assert(F.data(plain, 'back').text === two && F.data(plain, 'back').changed === false && F.data(plain, 'back').textFile.text === next && F.data(plain, 'wire').tight, F.data(plain, 'back').text);

  // From one with a text, where a person changed three things.
  const one = naming(DOGS, text);
  const mine = v2(seeded().state, [
    load('one', one + text), at('name', 'POST', 'graph/update-node', { node: 'dogs#100008', name: 'Sir Rex' }),
    at('words', 'POST', 'graph/update-concept', { concept: 'dogs#100000', description: 'My best friend.' }), load('two', two + next), wire,
  ]);
  for (const id of ['one', 'name', 'words', 'two']) F.data(mine, id);
  const after = mine.state();
  assert(F.data(mine, 'two').changesKept === 2 && F.data(mine, 'wire').tight, show(F.data(mine, 'two')));
  assert(byKey(after, 'dogs#100008').props.name === 'Sir Rex' && jsonOf(after, 'dogs#100008').dog.name === 'Sir Rex' && jsonOf(after, 'dogs#100008').dog.description === 'An Irish setter.', show(jsonOf(after, 'dogs#100008')));
  assert(tagOf(after, 'dogs#100000', 'description') === 'My best friend.' && jsonOf(after, 'dogs#100000').conceptHeader.description === 'My best friend.' && byKey(after, 'dogs#100000').props.name === 'hound', 'their words, the new name');
});

// ── a concept's fields from its weft (ADR fibercode-v2/0007) ──
// The dogs in a block of their own, on meaning, whose link type a field is drawn with.
const PACK = DOGS.replace(/\b1000(\d\d)\b/g, '5000$1').replace(/(\nwarp .*\n)/, '$1on meaning 1\n');
/** A weft with lines put in where canonical fibercode has them. */
const grow = (weft, nodes, triples, over = []) => {
  const lines = weft.trimEnd().split('\n');
  const nums = (l) => l.split(' ').slice(1).map(Number);
  const by = (a, b) => { const [x, y] = [nums(a), nums(b)]; return x[0] - y[0] || (x[1] || 0) - (y[1] || 0) || (x[2] || 0) - (y[2] || 0); };
  const head = lines.filter((l) => !/^[ntr] /.test(l));
  const of = (k, more) => [...lines.filter((l) => l.startsWith(`${k} `)), ...more.map((x) => `${k} ${x}`)].sort(k === 'n' ? (a, b) => nums(a)[0] - nums(b)[0] : by);
  return `${[...head, ...of('n', nodes), ...of('t', triples), ...over.map((x) => `r ${x}`)].join('\n')}\n`;
};
// A dog has a breed, one of the dog breeds, an age, and a tail its file gives no schema for.
const FIELDS = grow(PACK, ['500011 {"name":"breed"}', '500012 {"name":"age"}', '500013 {"name":"tail"}'],
  ['99023 99004 500011', '99023 99004 500012', '99023 99004 500013', '500011 100003 500002', '500012 100003 500002', '500013 100003 500002', '500004 99032 500011', '500004 99032 500013']);
const SAYS = [[500002, { schema: { required: ['breed'], type: 'object' } }], [500011, { description: 'What kind.', schema: { type: 'string' } }], [500012, { schema: { minimum: 0, type: 'integer' } }]];
const dogs = (weft, ...says) => { const text = textOf(...says); return naming(weft, text) + text; };
const dog = (id) => at(id, 'GET', 'graph/describe-concept?concept=dogs%23500000');
const make = (id, name, fields, more) => at(id, 'POST', 'graph/create-element', { concept: 'dogs#500000', name, ...(fields ? { fields } : {}), ...more });
const REX = { breed: 'tapestry:dogs#500009' };
const shown = (d) => d.properties.map((p) => [p.name, p.type, p.required, p.retired].join(':')).join(' ');

test("FV49 a weft's fields and their schemas are its concept's, and what is made anew fits them", () => {
  const { state } = seeded();
  F.refused(v2(state, [load('typeless', dogs(FIELDS, ...SAYS.slice(0, 2), [500012, { schema: { minimum: 0 } }]))]), 'typeless', 400, 'wrong-text');
  const a = v2(state, [
    load('dogs', dogs(FIELDS, ...SAYS)), dog('dog'), at('listed', 'GET', 'graph/list-properties?concept=dogs%23500000'),
    make('none', 'A'), make('kind', 'B', { ...REX, age: 'old' }), make('plain', 'C', { breed: 'beagle' }), make('other', 'D', { breed: 'tapestry:dogs#500007' }),
    make('good', 'E', { ...REX, age: 3, tail: 'anything' }), wire, out('back', 'dogs'),
  ]);
  F.data(a, 'dogs');
  const d = F.data(a, 'dog');
  assert(shown(d) === 'breed:string:true: age:integer:false: tail:string:false:' && d.treeInLine === true, `${shown(d)} ${d.treeInLine}`);
  assert(d.light === false && !d.problems.some((p) => p.code === 'missing-core-node'), `its three nodes are whole (ADR graph-operations-first-slice/0141 Amendment 1); got ${show(d.problems)}`);
  assert(d.properties[0].enumerates.concept === 'dogs#500003' && d.properties[0].description === 'What kind.' && d.properties[2].enumerates === null, show(d.properties));
  const section = d.schema.document.properties.dog;
  assert(Object.keys(section.properties).join() === 'name,slug,description,breed,age' && section.required.join() === 'breed' && section.properties.age.minimum === 0, show(section));
  const listed = F.data(a, 'listed');
  assert(listed.total === 3 && listed.schemaFields.withNoNode.length === 0 && listed.properties.find((p) => p.name === 'breed').required === true, show(listed));
  F.refused(a, 'none', 400, 'invalid-fields'); F.refused(a, 'kind', 400, 'invalid-fields');
  F.refused(a, 'plain', 400, 'value-not-allowed'); F.refused(a, 'other', 400, 'value-not-allowed');
  F.data(a, 'good');
  assert(F.data(a, 'wire').tight && F.data(a, 'back').changed === false, 'tight, and the same file back');
});

test("FV50 a file's concept takes a field here, and its file's fields change here", () => {
  const { state } = seeded();
  const base = v2(state, [load('dogs', dogs(FIELDS, ...SAYS)), at('coat', 'POST', 'graph/add-property', { concept: 'dogs#500000', name: 'coat', type: 'string', required: true })]);
  const added = F.data(base, 'coat').property;
  assert(added.path.join() === 'coat' && F.data(base, 'coat').caughtUp.added.length === 0, show(F.data(base, 'coat')));
  const was = tagOf(base.state(), 'dogs#500011', 'json');
  const a = v2(base.state(), [
    dog('dog'), make('bare', 'A', REX), at('loose', 'POST', 'graph/update-property', { property: added.property, required: false }), make('fine', 'B', REX),
    at('words', 'POST', 'graph/update-property', { property: 'dogs#500012', description: 'In years.' }),
    at('tail', 'POST', 'graph/update-property', { property: 'dogs#500013', type: 'number' }), at('again', 'POST', 'graph/add-property', { concept: 'dogs#500000', name: 'tail', type: 'string' }),
    at('off', 'POST', 'graph/remove-property', { property: added.property }), dog('after'), wire, out('back', 'dogs'),
  ]);
  assert(shown(F.data(a, 'dog')) === 'breed:string:true: age:integer:false: coat:string:true: tail:string:false:', shown(F.data(a, 'dog')));
  F.refused(a, 'bare', 400, 'invalid-fields'); F.refused(a, 'tail', 409, 'not-in-schema'); F.refused(a, 'again', 409, 'name-in-use');
  for (const id of ['loose', 'fine', 'words', 'off']) F.data(a, id);
  const after = F.data(a, 'after');
  assert(shown(after) === 'breed:string:true: age:integer:false: tail:string:false:' && after.properties[1].description === 'In years.' && after.treeInLine === true, show(after.properties));
  assert(tagOf(a.state(), 'dogs#500011', 'json') === was && byKey(a.state(), 'dogs#500013'), "a file's field nobody changed is as it was");
  assert(F.data(a, 'wire').tight && F.data(a, 'back').changed === false, 'the file is unchanged');
});

test("FV66 a file's object field lists the full definitions of the fields under it, and the file reads back the same", () => {
  const COAT = grow(FIELDS, ['500014 {"name":"coat"}', '500015 {"name":"colour"}'], ['99023 99004 500014', '99023 99004 500015', '500014 100003 500002', '500015 100003 500014']);
  const colour = { enum: ['red', 'black'], type: 'string' };
  const file = dogs(COAT, ...SAYS, [500014, { schema: { type: 'object' } }], [500015, { description: 'Seen from afar.', schema: colour }]);
  const a = v2(seeded().state, [load('dogs', file), dog('dog'), out('back', 'dogs'), wire]);
  F.data(a, 'dogs');
  const held = jsonOf(a.state(), 'dogs#500014').property;
  const sorted = (x) => show(Object.entries(x || {}).sort());
  assert(sorted(held.properties.colour) === sorted({ ...colour, description: 'Seen from afar.' }), `coat holds colour's full definition (ADR graph-operations-first-slice/0138 Decision 3); got ${show(held)}`);
  assert(F.data(a, 'dog').problems.every((p) => p.code !== 'definitions-behind'), show(F.data(a, 'dog').problems));
  assert(F.data(a, 'back').changed === false && F.data(a, 'wire').tight, 'the file reads back as it was');
});

test('FV51 a newer version brings fields to a concept in use: what is there stays, and is listed where it does not fit', () => {
  const next = grow(FIELDS.replace('weft dogs 1', 'weft dogs 2'), ['500014 {"name":"weight"}'], ['99023 99004 500014', '500014 100003 500002'], ['500012']);
  const says = [SAYS[0], SAYS[1], [500014, { schema: { type: 'number' } }]];
  const a = v2(seeded().state, [
    load('one', FIELDS), make('old', 'Old', { breed: 'beagle' }), at('coat', 'POST', 'graph/add-property', { concept: 'dogs#500000', name: 'coat', type: 'string' }),
    load('two', dogs(next, ...says)), dog('dog'), make('bare', 'New'), at('misfits', 'GET', 'graph/list-misfits?concept=dogs%23500000'), wire, out('back', 'dogs'),
  ]);
  for (const id of ['one', 'old', 'coat', 'two']) F.data(a, id);
  assert(F.data(a, 'dog').properties.map((p) => [p.name, p.required, p.retired].join(':')).sort().join() === 'age:false:dogs 2,breed:true:,coat:false:,tail:false:,weight:false:', shown(F.data(a, 'dog')));
  assert(F.data(a, 'two').changesKept === 0 && jsonOf(a.state(), 'local#10000000').dog.breed === 'beagle', 'what was made is as it was');
  F.refused(a, 'bare', 400, 'invalid-fields');
  assert(F.data(a, 'misfits').elements.some((e) => e.tapestryKey === 'local#10000000'), show(F.data(a, 'misfits')));
  assert(F.data(a, 'wire').tight && F.data(a, 'back').changed === false, 'tight');
});

test("FV52 a text file gives a thing its fields' values", () => {
  const { state } = seeded();
  const rex = (fields) => [500008, { description: 'A red setter.', fields }];
  const says = (fields) => [SAYS[0], rex(fields), SAYS[1], SAYS[2]];
  const wrong = { name: { name: 'R' }, empty: {}, list: ['x'], lost: { breed: { node: 500099 } }, other: { colours: [{ node: 100200 }] } };
  const no = v2(state, Object.entries(wrong).map(([id, fields]) => load(id, dogs(FIELDS, ...says(fields)))));
  for (const id of Object.keys(wrong)) F.refused(no, id, 400, 'wrong-text');
  F.refused(v2(state, [load('core', dogs(FIELDS, [500000, { fields: { age: 1 } }], ...says({ age: 2 })))]), 'core', 400, 'wrong-text');

  const file = dogs(FIELDS, ...says({ age: 4, breed: { node: 500009 }, colour: 'red', likes: [{ node: 500007 }, { node: 99004 }, 3, { node: 1, or: 2 }], tail: 'long' }));
  const misfits = (id) => at(id, 'GET', 'graph/list-misfits?concept=dogs%23500000');
  const a = v2(state, [load('dogs', file), misfits('fit'), wire, out('back', 'dogs')]);
  F.data(a, 'dogs');
  const { dog: section } = jsonOf(a.state(), 'dogs#500008');
  assert(show([section.colour, section.tail, section.likes]) === show(['red', 'long', ['tapestry:dogs#500007', 'tapestry:99004', 3, { node: 1, or: 2 }]]), `a value stands as it is, a field with no schema too: ${show(section)}`);
  assert(section.breed === 'tapestry:dogs#500009' && section.age === 4 && section.description === 'A red setter.', show(section));
  assert(!F.data(a, 'fit').elements.some((e) => e.tapestryKey === 'dogs#500008'), show(F.data(a, 'fit').elements));
  const back = F.data(a, 'back');
  assert(F.data(a, 'wire').tight && back.changed === false && back.text + back.textFile.text === file, 'both files back as they were');

  // A person's age stays; the breed nobody touched takes the new version's.
  const next = dogs(grow(FIELDS.replace('weft dogs 1', 'weft dogs 2'), ['500015 {"name":"Setter"}'], ['500004 99004 500015']), ...says({ age: 5, breed: { node: 500015 } }));
  const b = v2(a.state(), [at('mine', 'POST', 'graph/update-node', { node: 'dogs#500008', concept: 'dogs#500000', fields: { age: 9 } }), load('two', next), wire]);
  F.data(b, 'mine');
  const after = jsonOf(b.state(), 'dogs#500008').dog;
  assert(F.data(b, 'two').changesKept === 1 && after.age === 9 && after.breed === 'tapestry:dogs#500015' && F.data(b, 'wire').tight, show([F.data(b, 'two').changesKept, after]));
});

// The tail is retired for a brush, as a weft's text file says it.
const BRUSH = grow(FIELDS.replace('weft dogs 1', 'weft dogs 2'), ['500014 {"name":"brush"}'], ['99023 99004 500014', '500014 100003 500002'], ['500013']);
const goneFor = (...by) => [500013, { retired: { replacedBy: by.map((node) => ({ node })), why: 'A brush says more.' } }];

test("FV53 a person's values move from a retired field to the one that replaces it, listed first", () => {
  const { state } = seeded();
  const rex = [500008, { fields: { tail: 'short' } }];
  const one = v2(state, [load('dogs', dogs(FIELDS, SAYS[0], rex, SAYS[1], SAYS[2])), make('e', 'E', { ...REX, tail: ['long', { curl: 2 }] }), make('both', 'Both', { ...REX, tail: 'old', brush: 'new' }), make('none', 'None', REX),
    at('beside', 'POST', 'graph/add-to-concept', { node: 'wot#900000', concept: 'dogs#500000', fields: REX })]);
  F.data(one, 'dogs'); F.data(one, 'none'); F.data(one, 'beside');
  const held = one.state(); // and one whose section is kept beside it, as another author's is
  byKey(held, 'wot#900000').props.tapestryOwnSections = JSON.stringify({ dog: { name: 'follows', ...REX, tail: 'mine' } });
  const [e, both] = ['e', 'both'].map((id) => F.data(one, id).element.tapestryKey);
  const says = (tail, ...more) => dogs(BRUSH, SAYS[0], [500008, { fields: { tail: 'short' } }], SAYS[1], SAYS[2], ...tail, ...more);
  const no = v2(held, [load('form', says([[500013, { retired: { replacedBy: [500014] } }]])), load('lost', says([goneFor(500099)])), load('live', dogs(BRUSH, ...SAYS, [500014, { retired: { why: 'No.' } }]))]);
  for (const id of ['form', 'lost', 'live']) F.refused(no, id, 400, 'wrong-text');

  const a = v2(held, [load('seen', says([goneFor(500014)]), '?dryRun=true'), load('two', says([goneFor(500014)])), wire, out('back', 'dogs')]);
  const seen = F.data(a, 'seen');
  const two = F.data(a, 'two');
  assert(show(seen.moves) === show(two.moves) && show(seen.movesKept) === show(two.movesKept), show([seen.moves, two.moves]));
  assert(show(two.moves.map((m) => [m.tapestryKey, m.from, m.to, m.value])) === show([[e, 'tail', 'brush', ['long', { curl: 2 }]], ['wot#900000', 'tail', 'brush', 'mine']]) && two.moves[0].name === 'E' && two.moves[0].concept === 'dogs#500000', show(two.moves));
  assert(two.movesKept.length === 1 && two.movesKept[0].tapestryKey === both, show(two.movesKept));
  const of = (st, key) => jsonOf(st, key).dog;
  const after = a.state();
  assert(show(of(after, e).brush) === show(['long', { curl: 2 }]) && of(after, e).tail === undefined && of(after, e).breed === REX.breed, show(of(after, e)));
  assert(of(after, both).tail === 'old' && of(after, both).brush === 'new', show(of(after, both)));
  assert(of(after, 'dogs#500008').tail === 'short' && of(after, 'dogs#500008').brush === undefined, "the file's own value is the file's to change");
  const own = JSON.parse(byKey(after, 'wot#900000').props.tapestryOwnSections).dog;
  assert(own.brush === 'mine' && own.tail === undefined, show(own));
  const told = two.change.changes.filter((c) => c.change === 'field-changed');
  assert(show(told.slice(0, 2).map((c) => [c.node, c.field, c.was, c.now])) === show([[e, 'tail', ['long', { curl: 2 }], null], [e, 'brush', null, ['long', { curl: 2 }]]]) && told.length === 4 && told[2].property === 'tapestryOwnSections', show(told));
  assert(F.data(a, 'wire').tight && F.data(a, 'back').changed === false, 'tight, and both files back');

  // Once: a value given the old field since stays, and a version that skips one follows on.
  const three = (from) => dogs(grow(BRUSH.replace('weft dogs 2', 'weft dogs 3'), ['500015 {"name":"plume"}'], ['99023 99004 500015', '500015 100003 500002'], ['500013', '500014']), SAYS[0], rex, SAYS[1], SAYS[2], goneFor(500014), [500014, { retired: { replacedBy: from.map((node) => ({ node })) } }]);
  const b = v2(after, [at('again', 'POST', 'graph/update-node', { node: e, concept: 'dogs#500000', fields: { tail: 'back' }, tolerate: true }), load('three', three([500015]))]);
  F.data(b, 'again'); F.data(b, 'three');
  assert(of(b.state(), e).tail === 'back' && show(of(b.state(), e).plume) === show(['long', { curl: 2 }]), show(of(b.state(), e)));
  // It goes by whether the last version named a replacement, not by the line's words: another `why` moves nothing again.
  const reworded = [500013, { retired: { replacedBy: [{ node: 500014 }], why: 'Said another way.' } }];
  const w = v2(after, [at('again', 'POST', 'graph/update-node', { node: e, concept: 'dogs#500000', fields: { tail: 'back', brush: null }, tolerate: true }),
    load('three', dogs(BRUSH.replace('weft dogs 2', 'weft dogs 3'), SAYS[0], rex, SAYS[1], SAYS[2], reworded))]);
  F.data(w, 'again');
  assert(F.data(w, 'three').moves.length === 0 && F.data(w, 'three').movesKept.length === 0 && of(w.state(), e).tail === 'back', show([F.data(w, 'three').moves, of(w.state(), e)]));
  const c = v2(held, [load('three', three([500015]))]);
  assert(F.data(c, 'three').moves.every((m) => m.to === 'plume') && F.data(c, 'three').moves.length === 3, show(F.data(c, 'three').moves));
  const d = v2(held, [load('none', says([goneFor()]))]);
  assert(F.data(d, 'none').moves.length === 0 && show(of(d.state(), e).tail) === show(['long', { curl: 2 }]), 'with no replacement nothing moves');
});

test('FV57 a newer version that brings a field of the same name as one made here leaves that one as it is', () => {
  const next = grow(FIELDS.replace('weft dogs 1', 'weft dogs 2'), ['500014 {"name":"weight"}'], ['99023 99004 500014', '500014 100003 500002']);
  const says = [...SAYS, [500014, { description: 'In kilos.', schema: { pattern: '^[0-9]+$', type: 'string' } }]];
  const a = v2(seeded().state, [
    load('one', dogs(FIELDS, ...SAYS)), at('mine', 'POST', 'graph/add-property', { concept: 'dogs#500000', name: 'weight', type: 'string', description: 'A guess.' }),
    make('old', 'Old', { ...REX, weight: 'heavy' }), load('two', dogs(next, ...says)), dog('dog'), make('more', 'More', { ...REX, weight: 'light' }),
    at('misfits', 'GET', 'graph/list-misfits?concept=dogs%23500000'), wire, out('back', 'dogs'),
  ]);
  for (const id of ['one', 'mine', 'old', 'more']) F.data(a, id);
  assert(F.data(a, 'two').changesKept === 1, show(F.data(a, 'two')));
  const held = Object.values(jsonOf(a.state(), 'dogs#500002')).map((s) => s.properties && s.properties.dog).find(Boolean) || jsonOf(a.state(), 'dogs#500002').properties.dog;
  assert(held.properties.weight.description === 'A guess.' && held.properties.weight.pattern === undefined, show(held));
  assert(!F.data(a, 'misfits').elements.some((e) => e.name === 'Old' || e.name === 'More'), show(F.data(a, 'misfits')));
  assert(F.data(a, 'wire').tight && F.data(a, 'back').changed === false, 'tight, and both files back');
});

test("FV58 a person's values move also when local was exported before, or came from its file", () => {
  const tail = { ...REX, tail: 'long' };
  const one = v2(seeded().state, [load('dogs', dogs(FIELDS, ...SAYS)), make('e', 'E', tail), at('file', 'POST', 'lifecycle/export-local', {})]);
  const key = F.data(one, 'e').element.tapestryKey;
  const { text, textFile } = F.data(one, 'file');
  const two = dogs(BRUSH, ...SAYS, goneFor(500014));
  const moved = (r, how) => {
    assert(show(F.data(r, 'two').moves.map((m) => [m.tapestryKey, m.from, m.to, m.value])) === show([[key, 'tail', 'brush', 'long']]), how + ': ' + show(F.data(r, 'two').moves));
    const { dog: d } = jsonOf(r.state(), key);
    assert(d.brush === 'long' && d.tail === undefined, how + ': ' + show(d));
    assert(F.data(r, 'again').changed === true && F.data(r, 'again').textFile.text.includes('"brush":"long"') && F.data(r, 'wire').tight, how + ': the next export says where the value is now');
  };
  const after = [load('two', two), at('again', 'POST', 'lifecycle/export-local', {}), wire];
  moved(v2(one.state(), after), 'exported here');
  const fresh = v2(seeded().state, [load('dogs', dogs(FIELDS, ...SAYS)), load('mine', text + textFile.text), ...after]);
  F.data(fresh, 'mine');
  moved(fresh, 'loaded from the file');
});

test('FV59 a retired concept stays with what is in it, says so, and takes nothing new', () => {
  const two = `${DOGS.replace('weft dogs 1', 'weft dogs 2')}r 100003\nr 100004\nr 100005\n`;
  const of = encodeURIComponent('dogs#100003');
  const a = v2(kennel().state, [
    at('poodle', 'POST', 'graph/create-element', { concept: 'dogs#100003', name: 'poodle' }), load('two', two), wire,
    at('new', 'POST', 'graph/create-element', { concept: 'dogs#100003', name: 'pug' }),
    at('again', 'POST', 'graph/create-element', { concept: 'dogs#100003', name: 'poodle' }),
    at('add', 'POST', 'graph/add-to-concept', { concept: 'dogs#100003', node: 'dogs#100007' }),
    at('rename', 'POST', 'graph/update-node', { node: 'local#10000000', name: 'toy poodle' }),
    at('dog', 'POST', 'graph/create-element', { concept: 'dogs#100000', name: 'Lassie' }),
    at('list', 'GET', `graph/list-concepts?concept=${of}&takes=true`), at('other', 'GET', 'graph/list-concepts?concept=dogs%23100000&takes=true'),
    at('described', 'GET', `graph/describe-concept?concept=${of}`), at('in', 'GET', `graph/list-elements?concept=${of}`),
  ]);
  assert(F.data(a, 'two').retired.length === 3 && F.data(a, 'wire').tight, show(F.data(a, 'two')));
  for (const id of ['new', 'add']) assert(/^dogs 2 retired "dog breed"/.test(F.refused(a, id, 409, 'retired-concept').error), id);
  assert(F.data(a, 'again').outcome === 'already-exists' && F.data(a, 'rename').outcome === 'updated' && F.data(a, 'dog').outcome === 'created', 'what is in it answers and changes, and other concepts take new things');
  const [row] = F.data(a, 'list').concepts;
  const [dog] = F.data(a, 'other').concepts;
  assert(row.retired === 'dogs 2' && row.takes === false && !('retired' in dog) && dog.takes === true, show([row, dog]));
  assert(F.data(a, 'described').retired === 'dogs 2', 'describe-concept says so too');
  assert(show(F.data(a, 'in').elements.map((e) => e.name).sort()) === show(['beagle', 'chihuahua', 'toy poodle']), show(F.data(a, 'in').elements));
});

test("FV54 a weft that puts another's node in its concept gives it that concept's section", () => {
  const { state } = seeded();
  const cats = `fibercode 1\nweft cats 1\nwarp ${WARP.sha256}\non dogs 1\non meaning 1\nn 1100000 {"name":"Tom"}\nt 500001 99004 100021\nt 500001 99004 1100000\n`;
  const a = v2(state, [load('dogs', FIELDS), at('mine', 'POST', 'graph/update-node', { node: 'meaning#100021', description: 'Mine.' }), load('cats', cats), wire]);
  F.data(a, 'dogs'); F.data(a, 'cats');
  const json = jsonOf(a.state(), 'meaning#100021');
  assert(json.dog && json.dog.name === 'tapestry' && json.word.wordTypes.includes('dog') && json.graphType && json.conceptHeader.oKeys.singular === 'tapestry', show(json));
  assert(F.data(a, 'wire').tight, 'tight');
});

test("FV55 what the things made here say is in the text file of local and of a tapestry", async () => {
  const { state } = seeded();
  const base = v2(state, [load('dogs', dogs(FIELDS, ...SAYS)), make('e', 'E', { ...REX, age: 3, tail: 'long', description: 'My dog.' }), make('f', 'F', { ...REX, tail: 1.5 })]);
  F.data(base, 'dogs');
  const [e, f] = ['e', 'f'].map((id) => F.data(base, id).element.tapestryKey);
  const s = v2(base.state(), [at('friend', 'POST', 'graph/update-node', { node: e, concept: 'dogs#500000', fields: { likes: [`tapestry:${f}`, 'tapestry:dogs#500008', 'tapestry:wot#900000', 'tapestry:99004'] } }), local('one'), local('again'), out('seen', 'local')]);
  F.data(s, 'friend');
  const one = F.data(s, 'one');
  const said = (await fibercode.readText(one.textFile.text)).nodes;
  const n = (k) => Number(k.slice(6));
  assert(show(said.get(n(e))) === show({ description: 'My dog.', fields: { age: 3, breed: { node: 500009 }, likes: [{ node: n(f) }, { node: 500008 }, { node: 900000 }, { node: 99004 }], tail: 'long' } }), show(said.get(n(e))));
  assert(show(one.valuesLeft.map((v) => [v.key, v.field])) === show([[f, 'tail']]) && said.get(n(f)).fields.breed.node === 500009, show(one.valuesLeft));
  assert(/^on wot 1$/m.test(one.text) && one.textFile.file === 'local-1.text' && (await fibercode.checkText(one.text, one.textFile.text)).length === 0, one.text.slice(0, 500));
  assert(F.data(s, 'again').changed === false && F.data(s, 'again').textFile.text === one.textFile.text && F.data(s, 'seen').textFile.text === one.textFile.text, 'the same again');

  const fresh = v2(state, [load('dogs', dogs(FIELDS, ...SAYS)), load('local', one.text + one.textFile.text), out('back', 'local'), wire]);
  F.data(fresh, 'dogs'); F.data(fresh, 'local');
  assert(show(Object.entries(jsonOf(fresh.state(), e).dog).sort()) === show(Object.entries(jsonOf(s.state(), e).dog).sort()), show([jsonOf(fresh.state(), e).dog, jsonOf(s.state(), e).dog]));
  assert(F.data(fresh, 'back').changed === false && F.data(fresh, 'back').textFile.text === one.textFile.text && F.data(fresh, 'wire').tight, 'byte for byte, and tight');

  // Another value is another version, and a value that points at what is gone is left out.
  const next = v2(s.state(), [at('age', 'POST', 'graph/update-node', { node: e, concept: 'dogs#500000', fields: { age: 4 } }), local('two')]);
  F.data(next, 'age');
  assert(F.data(next, 'two').version === 2 && F.data(next, 'two').changed === true, show(F.data(next, 'two').version));

  const lampy = v2(s.state(), [at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' }), tapestry('t', 'Desk')]);
  const { conceptHeader } = F.data(lampy, 'lamp').concept;
  const t = F.data(lampy, 't').element.tapestryKey;
  const made = v2(listing(lampy.state(), t, [conceptHeader]), [at('arco', 'POST', 'graph/create-element', { concept: conceptHeader, name: 'Arco', fields: { colour: 'red', near: `tapestry:${e}` } })]);
  const arco = F.data(made, 'arco').element.tapestryKey;
  const x = v2(made.state(), [exportOne('one', t), exportOne('again', t)]);
  const desk = F.data(x, 'one');
  assert(show((await fibercode.readText(desk.textFile.text)).nodes.get(n(arco))) === show({ fields: { colour: 'red' } }) && show(desk.valuesLeft.map((v) => [v.key, v.field])) === show([[arco, 'near']]), show([desk.textFile, desk.valuesLeft]));
  assert(F.data(x, 'again').changed === false && F.data(x, 'again').textFile.text === desk.textFile.text, 'the same again');
  const y = v2(state, [load('desk', desk.text + desk.textFile.text), wire]);
  F.data(y, 'desk');
  assert(jsonOf(y.state(), arco.replace('local#', 'desk#')).lamp.colour === 'red' && F.data(y, 'wire').tight, 'and it loads elsewhere');
});

test('FV56 a thing made here has its name and slug for each concept above its own', () => {
  const a = v2(seeded().state, [load('dogs', dogs(FIELDS, ...SAYS)), at('pup', 'POST', 'graph/create-concept', { name: 'pup' })]);
  F.data(a, 'dogs');
  const { conceptHeader, nodes } = F.data(a, 'pup').concept;
  const b = v2(a.state(), [at('under', 'POST', 'graph/link-set', { parent: 'dogs#500001', set: nodes.superset }), at('make', 'POST', 'graph/create-element', { concept: conceptHeader, name: 'Bo' })]);
  F.data(b, 'under');
  const { element, concepts } = F.data(b, 'make');
  const json = jsonOf(b.state(), element.tapestryKey);
  assert(show(json.dog) === show({ name: 'Bo', slug: 'bo' }) && show(json.pup) === show({ name: 'Bo', slug: 'bo' }), show(json));
  const { fits, problems } = concepts.find((x) => x.key === 'dog');
  assert(fits === false && problems.length === 1 && /dog\.breed/.test(problems[0].message), show(concepts));
  // What it lacks is left for later, and a rename doesn't wait for it; its breed goes in like any other's.
  const c = v2(b.state(), [at('name', 'POST', 'graph/update-node', { node: element.tapestryKey, name: 'Bob' }), at('kind', 'POST', 'graph/update-node', { node: element.tapestryKey, concept: 'dogs#500000', fields: REX }), at('fit', 'GET', 'graph/list-misfits?concept=dogs%23500000'), wire]);
  F.data(c, 'name'); F.data(c, 'kind');
  assert(show(jsonOf(c.state(), element.tapestryKey).dog) === show({ name: 'Bob', slug: 'bob', ...REX }), show(jsonOf(c.state(), element.tapestryKey)));
  assert(!F.data(c, 'fit').elements.some((e) => e.tapestryKey === element.tapestryKey) && F.data(c, 'wire').tight, 'it fits, and the graph is tight');
});

const out = (id, weft, caller) => at(id, 'GET', `lifecycle/export-weft${weft ? `?weft=${weft}` : ''}`, null, caller);

test('FV22 export-weft: the same file back, a changed weft as its next version, and nothing taken out', () => {
  const { state } = kennel();
  const names = ['meaning', 'json', 'nostr', 'wot', 'neo4j', 'app', 'dogs'];
  const a = v2(state, [out('warp'), ...names.map((n) => out(n, n)), out('cats', 'cats'), out('admin', 'dogs', 'admin')]);
  assert(F.data(a, 'warp').text === WARP.text && F.data(a, 'warp').sha256 === WARP.sha256, 'the warp');
  names.forEach((n, i) => { const d = F.data(a, n); assert(d.text === [...CARRIED.map((w) => w.text), DOGS][i] && d.changed === false && d.version === 1 && d.leftOut === 0, `${n}: ${show({ ...d, text: undefined })}`); });
  F.refused(a, 'cats', 404, 'not-loaded');
  assert(a.req('admin').status === 403, 'the owner alone');

  const edited = v2(state, [
    at('rename', 'POST', 'graph/update-node', { node: 'dogs#100008', name: 'Rexie' }),
    at('small', 'POST', 'graph/move-element', { node: 'dogs#100008', from: 'dogs#100001', to: 'dogs#100006' }),
    out('moved', 'dogs'),
  ]);
  F.data(edited, 'rename'); F.data(edited, 'small');
  assert(/removes 1 triple \(100001 99004 100008\)/.test(F.refused(edited, 'moved', 409, 'not-append-only').error), 'a move takes a link out');

  const grown = v2(state, [
    at('rename', 'POST', 'graph/update-node', { node: 'dogs#100008', name: 'Rexie' }),
    at('both', 'POST', 'graph/add-to-concept', { node: 'dogs#100009', concept: 'dogs#100000', tolerate: true }),
    at('made', 'POST', 'graph/create-element', { concept: 'dogs#100000', name: 'Lassie' }),
    out('dogs', 'dogs'),
  ]);
  for (const id of ['rename', 'both', 'made']) F.data(grown, id);
  const two = F.data(grown, 'dogs');
  assert(two.version === 2 && two.loadedVersion === 1 && two.changed === true && two.leftOut === 1 && two.file === 'dogs-2.weft', show({ ...two, text: undefined }));
  assert(two.text === DOGS.replace('weft dogs 1', 'weft dogs 2').replace('"Rex"', '"Rexie"').replace('t 100001 99004 100008\n', 't 100001 99004 100008\nt 100001 99004 100009\n'), two.text);
  const round = v2(state, [load('two', two.text), out('again', 'dogs')]);
  assert(F.data(round, 'two').triples === 1 && F.data(round, 'two').relabelled === 1, 'another graph takes it as the next version');

  const cut = v2(state, [at('gone', 'POST', 'graph/delete-node', { node: 'dogs#100007' }), out('dogs', 'dogs')]);
  F.data(cut, 'gone');
  assert(/removes 1 node \(100007\)/.test(F.refused(cut, 'dogs', 409, 'not-append-only').error), 'the deleted node is named');
});

test('FV43 a weft that comes to name a node only a later version beneath has says it needs that version', () => {
  const MEANING2 = CARRIED[0].text.replace('weft meaning 1', 'weft meaning 2')
    .replace(/(n 100029 .*\n)/, '$1n 100030 {"alias":"VOUCHES_FOR","layer":"F1i","name":"vouching","sym":"VOUCHES_FOR","verb":"vouches for"}\n')
    .replace(/(t 99009 99004 100029\n)/, '$1t 99009 99004 100030\n');
  const a = v2(seeded().state, [load('two', MEANING2), out('before', 'nostr'),
    at('link', 'POST', 'graph/add-relationship', { from: 'nostr#200000', to: 'nostr#200003', type: 'VOUCHES_FOR' }), out('nostr', 'nostr')]);
  F.data(a, 'two');
  assert(F.data(a, 'before').changed === false, 'a newer version beneath alone changes nothing');
  F.data(a, 'link');
  const { text, version } = F.data(a, 'nostr');
  assert(version === 2 && text.includes('t 200000 100030 200003\n') && text.includes('\non meaning 2\n') && !text.includes('on meaning 1'), text.slice(0, 200));
});

test('FV44 the status every page reads says which firmware runs, and the pages ask nothing more for it', async () => {
  const { handleStatus } = require('../../src/api/status/queries/system');
  const said = async (value) => {
    const was = process.env.TAPESTRY_FIRMWARE;
    if (value) process.env.TAPESTRY_FIRMWARE = value; else delete process.env.TAPESTRY_FIRMWARE;
    try { return (await new Promise((resolve) => { handleStatus({}, { json: resolve }); })).firmware; }
    finally { if (was === undefined) delete process.env.TAPESTRY_FIRMWARE; else process.env.TAPESTRY_FIRMWARE = was; }
  };
  assert(await said('v2') === 'v2' && await said(null) === 'v1', 'v2 on v2, v1 otherwise');
  const ui = (p) => require('fs').readFileSync(require('path').join(__dirname, '../../ui/src', p), 'utf8');
  assert(/setFirmware\(d\.firmware\)/.test(ui('context/ConfigContext.jsx')) && /return useConfig\(\)\.firmware === 'v2';/.test(ui('pages/explorer/useSetup.js')), 'useOnV2 reads the shared configuration');
});

test('FV60 a number is a name on v1, and on v2 only a number a node can have is a key', () => {
  // Each firmware in a process of its own: the shape is read once, from the setting the process starts with.
  const read = (firmware) => {
    const env = { ...process.env };
    delete env.TAPESTRY_FIRMWARE;
    if (firmware) env.TAPESTRY_FIRMWARE = firmware;
    const code = `const R = require('./src/operations/resolve'), L = require('./src/operations/catalog/export/_letters'), N = require('./src/operations/catalog/graph/_nodes');
      const of = (x) => [R.readingsOf(x).family === 'key', new RegExp(N.KEY_PATTERN).test(x), L.REF.test('tapestry:' + x)].map(Number).join('');
      process.stdout.write(JSON.stringify(['2026', '7', 'foo#12', '99004', '99004-x', 'nostr#200000', '6c185a48-944e-42ad-b811-d12d816d6e1f'].map(of)));`;
    return JSON.parse(require('child_process').execFileSync(process.execPath, ['-e', code], { cwd: require('path').join(__dirname, '../..'), env, encoding: 'utf8' })).join(' ');
  };
  assert(read(null) === '000 000 000 000 000 000 111', `v1: ${read(null)}`);
  assert(read('v2') === '000 000 111 111 000 111 111', `v2: ${read('v2')}`);
});

// ── local, the weft of what is made here (ADR fibercode-v2/0003) ──
const NUMBER = /^(?:[a-z][a-z0-9-]*#)?[1-9][0-9]*$/;
const odd = (state) => state.nodes.filter((n) => !NUMBER.test(String(n.props.tapestryKey))).map((n) => [n.labels, n.props.tapestryKey]);
const local = (id) => at(id, 'POST', 'lifecycle/export-local', {});

let SHELF = null;
/** A concept with a property, two elements, a set and a link of a type made here, over the strata. */
function shelf() {
  if (!SHELF) {
    const one = v2(seeded().state, [at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' }), at('type', 'POST', 'graph/create-element', { concept: '99001', name: 'shines on', fields: { alias: 'SHINES_ON' } })]);
    const { concept } = F.data(one, 'lamp');
    const two = v2(one.state(), [
      at('a', 'POST', 'graph/create-element', { concept: concept.conceptHeader, name: 'Anglepoise' }),
      at('b', 'POST', 'graph/create-element', { concept: concept.conceptHeader, name: 'Tizio' }),
      at('set', 'POST', 'graph/create-set', { parent: concept.nodes.superset, name: 'desk lamps' }),
      at('prop', 'POST', 'graph/add-property', { concept: concept.conceptHeader, name: 'colour', type: 'string' }),
    ]);
    const key = (id) => F.data(two, id).element.tapestryKey;
    F.data(two, 'set'); F.data(two, 'prop');
    const three = v2(two.state(), [at('link', 'POST', 'graph/add-relationship', { from: key('a'), to: key('b'), type: 'SHINES_ON' }), wire]);
    F.data(three, 'link');
    assert(F.data(three, 'wire').tight === true, show(F.data(three, 'wire').brokenEnds));
    SHELF = { concept, a: key('a'), b: key('b'), state: three.state() };
  }
  return SHELF;
}

test('FV23 every key is a number, and what is made here is numbered in local', () => {
  const s = shelf();
  assert(odd(s.state).length === 0, show(odd(s.state)));
  assert([s.concept.conceptHeader, ...Object.values(s.concept.nodes), s.a, s.b].every((k) => /^local#100000\d\d$/.test(k)), show([s.concept, s.a, s.b]));
  const numbers = s.state.nodes.map((n) => n.props.tapestryKey).filter((k) => k.startsWith('local#')).map((k) => Number(k.slice(6))).sort((a, b) => a - b);
  assert(numbers[0] === 10000000 && numbers.at(-1) === 10000000 + numbers.length - 1, `in a row from 10000000: ${show(numbers)}`);
  assert(s.state.nodes.filter((n) => n.labels.includes('NostrEventTag')).every((n) => n.props.tapestryKey.startsWith('tag#')), 'tags');
});

test("FV24 a deleted node's number is never given again, and local keeps out of a loaded weft's block", () => {
  const s = shelf();
  const a = v2(s.state, [at('gone', 'POST', 'graph/delete-node', { node: s.b }), at('next', 'POST', 'graph/create-element', { concept: s.concept.conceptHeader, name: 'Arco' })]);
  F.data(a, 'gone');
  const key = F.data(a, 'next').element.tapestryKey;
  assert(!s.state.nodes.some((n) => n.props.tapestryKey === key) && key !== s.b, key);
  const cats = (block) => DOGS.replace('weft dogs 1', 'weft cats 1').replace(/ 1000(\d\d)/g, (_, n) => ` ${block}000${n}`);
  const b = v2(seeded().state, [load('cats', cats(100)), at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' })]);
  F.data(b, 'cats');
  const low = v2(seeded().state, [load('cats', cats(7)), at('lamp', 'POST', 'graph/create-concept', { name: 'lamp' })]);
  F.data(low, 'cats');
  assert(F.data(low, 'lamp').concept.conceptHeader === 'local#10000000', `a weft in block 7 doesn't move it: ${F.data(low, 'lamp').concept.conceptHeader}`);
  assert(F.data(b, 'lamp').concept.conceptHeader === 'local#10100000', F.data(b, 'lamp').concept.conceptHeader);
});

test('FV25 export-local: a tight weft, the same bytes again, and a next version that only adds', async () => {
  const s = shelf();
  const a = v2(s.state, [out('seen', 'local'), local('one'), local('again'), out('read', 'local'), wefts('list'), at('more', 'POST', 'graph/create-element', { concept: s.concept.conceptHeader, name: 'Arco' }), local('two'), at('gone', 'POST', 'graph/delete-node', { node: s.b }), local('cut')]);
  const one = F.data(a, 'one');
  assert(one.version === 1 && one.file === 'local-1.weft' && one.leftOut === 0 && one.leftNodes.length === 0 && one.change.changes[0].change === 'weft-exported' && F.data(a, 'seen').text === one.text, show({ ...one, text: undefined }));
  const file = await fibercode.read(one.text);
  assert(fibercode.write(file.nodes, file.triples, file.weft) === one.text && file.weft.beneath.some(([n, v]) => n === 'meaning' && v === 1), show(file.weft));
  assert([...file.nodes.values()].some((c) => c.alias === 'SHINES_ON') && [...file.nodes.values()].some((c) => c.name === 'lamp' && c.plural === 'lamps'), one.text.slice(0, 900));
  // The vendored weaver and check wire, with nothing of the app's between.
  const { weave } = await import('../../src/firmware/v2/fibercode/js/weave.mjs');
  const whole = weave(WARP.text, [...CARRIED.map((w) => w.text), one.text]);
  const { check } = await import('../../src/firmware/v2/fibercode/js/checkwire.mjs');
  const rules = require('fs').readFileSync(require('../../src/operations/checkwire').RULES_FILE, 'utf8');
  const ends = check([...whole.nodes.keys()], whole.triples, rules);
  assert(ends.length === 0, show(ends));
  const again = F.data(a, 'again');
  assert(again.changed === false && again.change === null && again.text === one.text && F.data(a, 'read').text === one.text, 'the same file, and no new record');
  const row = F.data(a, 'list').wefts.find((w) => w.own);
  assert(row.name === 'local' && row.version === 1 && row.nodes === one.nodes && row.sha256 === one.sha256, show(row));
  const two = F.data(a, 'two');
  assert(two.version === 2 && two.loadedVersion === 1 && two.nodes === one.nodes + 1 && fibercode.compat(file, await fibercode.read(two.text)).length === 0, show({ ...two, text: undefined }));
  F.data(a, 'gone');
  assert(/removes 1 node/.test(F.refused(a, 'cut', 409, 'not-append-only').error), 'nothing may go');
  F.refused(v2(seeded().state, [local('none')]), 'none', 404, 'nothing-local');
});

test('FV26 a weft whose block meaning has is left out, with the nodes only it holds', async () => {
  const s = shelf();
  const a = v2(s.state, [load('dogs', DOGS), at('lassie', 'POST', 'graph/create-element', { concept: 'dogs#100000', name: 'Lassie' }), local('file')]);
  const d = F.data(a, 'file');
  assert(show(d.sharesBlock) === show([{ weft: 'dogs', with: 'meaning' }]) && show(d.leftNodes) === show([{ key: F.data(a, 'lassie').element.tapestryKey, name: 'Lassie' }]) && d.leftOut === 1, show({ ...d, text: undefined }));
  assert(!d.text.includes('Lassie') && !/^on dogs/m.test(d.text), 'neither is in the file');
});

test('FV27 local.weft loads where nothing was made yet, and numbering goes on after it', () => {
  const s = shelf();
  const { text, nodes, triples } = F.data(v2(s.state, [local('file')]), 'file');
  const a = v2(seeded().state, [load('preview', text, '?dryRun=true'), load('local', text), out('back', 'local'), at('cup', 'POST', 'graph/create-concept', { name: 'cup' }), wire]);
  const seen = F.data(a, 'preview');
  assert(seen.tight === true && seen.nodes === nodes && seen.triples === triples, show(seen));
  F.data(a, 'local');
  assert(F.data(a, 'back').text === text && F.data(a, 'back').changed === false, 'byte for byte');
  assert(F.data(a, 'cup').concept.conceptHeader === `local#${10000000 + nodes}` && F.data(a, 'wire').tight === true, F.data(a, 'cup').concept.conceptHeader);
  const b = v2(lamp().state, [load('taken', text)]);
  F.refused(b, 'taken', 409, 'reserved-name');
  F.refused(v2(seeded().state, [load('tag', DOGS.replace('weft dogs 1', 'weft tag 1'))]), 'tag', 409, 'reserved-name');
});

// ── a tapestry made here, as a weft (ADR fibercode-v2/0004) ──
const tapestry = (id, title) => at(id, 'POST', 'graph/create-element', { concept: 'meaning#100021', name: title });
const exportOne = (id, key) => at(id, 'POST', 'lifecycle/export-tapestry', { tapestry: key });
/** The state with a tapestry's list set to these nodes, as the Tapestries page's own writes leave it. */
function listing(state, key, keys) {
  const s = copy(state);
  const of = (k) => s.nodes.find((n) => n.props.tapestryKey === k);
  const tags = new Set(s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === of(key).eid).map((r) => r.to));
  const tag = s.nodes.find((n) => tags.has(n.eid) && n.props.type === 'json');
  const json = JSON.parse(tag.props.value);
  json.graph = { graphType: 'tapestry', nodes: keys.map((k) => ({ slug: k, uuid: of(k).props.uuid })), relationships: [], imports: [] };
  tag.props.value = JSON.stringify(json);
  return s;
}

test('FV28 export-tapestry: a weft of its own, tight, the same bytes where it is loaded, and already present where it was made', async () => {
  const s = shelf();
  const a = v2(s.state, [tapestry('t', 'Desk things'), at('cup', 'POST', 'graph/create-concept', { name: 'cup' })]);
  const t = F.data(a, 't').element.tapestryKey;
  const state = listing(a.state(), t, [s.concept.conceptHeader]);
  const b = v2(state, [wefts('before'), exportOne('one', t), exportOne('again', t), wefts('after'), local('local')]);
  const one = F.data(b, 'one');
  const row = (id) => F.data(b, id).tapestries.find((x) => x.key === t);
  assert(row('before').weft === 'desk-things' && row('before').version === 0 && row('after').version === 1 && row('after').nodes === one.nodes, show([row('before'), row('after')]));
  assert(!F.data(b, 'after').wefts.some((w) => w.name === 'desk-things'), 'it is not a loaded weft here');
  const file = await fibercode.read(one.text);
  assert(file.weft.name === 'desk-things' && file.weft.version === 1 && one.file === 'desk-things-1.weft' && one.leftOut === 0 && one.outside.length === 0 && one.elsewhere.length === 0, show({ ...one, text: undefined }));
  const whole = await fibercode.read(F.data(b, 'local').text);
  const names = [...file.nodes.values()].map((c) => c.name);
  assert(['lamp', 'Anglepoise', 'Tizio', 'desk lamps', 'colour', 'shines on'].every((n) => names.includes(n)) && !names.some((n) => /cup|Desk things/.test(n)), show(names));
  assert([...file.nodes].every(([n, c]) => show(whole.nodes.get(n)) === show(c)), "local's numbers and contents");
  assert(F.data(b, 'again').text === one.text && F.data(b, 'again').changed === false && F.data(b, 'again').change === null, 'the same file again, and no new record');
  const c = v2(seeded().state, [load('seen', one.text, '?dryRun=true'), load('load', one.text), out('back', 'desk-things'), wire]);
  assert(F.data(c, 'seen').tight === true && F.data(c, 'seen').nodes === one.nodes, show(F.data(c, 'seen')));
  F.data(c, 'load');
  assert(F.data(c, 'back').text === one.text && F.data(c, 'wire').tight === true, 'byte for byte, and tight');
  assert(c.state().nodes.some((n) => n.props.tapestryKey === s.concept.conceptHeader.replace('local#', 'desk-things#')), 'the same number under its own name');
  const back = v2(b.state(), [load('same', one.text, '?dryRun=true'), load('other', one.text.replace('weft desk-things 1', 'weft desk-things 2'))]);
  assert(/already present/.test(F.refused(back, 'same', 409, 'already-loaded').error) && /second copy/.test(F.refused(back, 'other', 409, 'already-loaded').error), 'no second copy');
});

test('FV29 an empty tapestry, one named as a loaded weft, and a weft that only grows', async () => {
  const s = shelf();
  const a = v2(s.state, [tapestry('t', 'Lights'), tapestry('u', 'Dogs'), load('dogs', DOGS)]);
  const [t, u] = ['t', 'u'].map((id) => F.data(a, id).element.tapestryKey);
  const b = v2(a.state(), [exportOne('empty', t), exportOne('twin', u), exportOne('none', s.a)]);
  const empty = F.data(b, 'empty');
  assert(empty.nodes === 0 && empty.triples === 0 && empty.text.split('\n').length === 4 && F.data(b, 'twin').weft === `dogs-${u.slice(6)}`, show([empty, F.data(b, 'twin').weft]));
  F.refused(b, 'none', 404, 'unknown-tapestry');
  const l = v2(seeded().state, [load('load', empty.text), out('back', 'lights'), wire]);
  assert(F.data(l, 'load').nodes === 0 && F.data(l, 'back').text === empty.text && F.data(l, 'wire').tight === true, 'an empty weft loads and comes back');
  const c = v2(listing(b.state(), t, [s.concept.conceptHeader]), [exportOne('two', t), at('gone', 'POST', 'graph/delete-node', { node: s.b }), exportOne('cut', t)]);
  assert(F.data(c, 'two').version === 2 && F.data(c, 'two').loadedVersion === 1, show({ ...F.data(c, 'two'), text: undefined }));
  F.data(c, 'gone');
  assert(/lights was changed.*removes 2 nodes/.test(F.refused(c, 'cut', 409, 'not-append-only').error), 'nothing may go');
  F.refused(v2(listing(c.state(), t, []), [exportOne('unlisted', t)]), 'unlisted', 409, 'not-append-only');
});

test("FV30 what a tapestry's nodes link to and it doesn't hold is told, and is not in its file", async () => {
  const s = shelf();
  const a = v2(s.state, [tapestry('t', 'Cups'), at('cup', 'POST', 'graph/create-concept', { name: 'cup' }), load('dogs', DOGS)]);
  const t = F.data(a, 't').element.tapestryKey;
  F.data(a, 'dogs');
  const cup = F.data(a, 'cup').concept.conceptHeader;
  const b = v2(a.state(), [at('mug', 'POST', 'graph/create-element', { concept: cup, name: 'Mug' })]);
  const mug = F.data(b, 'mug').element.tapestryKey;
  const c = v2(b.state(), [at('link', 'POST', 'graph/add-relationship', { from: mug, to: s.a, type: 'SHINES_ON' })]);
  F.data(c, 'link');
  const d = v2(listing(c.state(), t, [cup, 'dogs#100000', s.b]), [exportOne('file', t)]);
  const one = F.data(d, 'file');
  assert(one.outside.some((x) => x.key === s.a && x.name === 'Anglepoise') && one.elsewhere.length === 1 && one.elsewhere[0].weft === 'dogs', show({ ...one, text: undefined }));
  assert(one.leftNodes.some((x) => x.key === s.b) && !/Anglepoise|Tizio/.test(one.text) && /Mug/.test(one.text), show(one.leftNodes));
  const e = v2(seeded().state, [load('load', one.text), wire]);
  F.data(e, 'load');
  assert(F.data(e, 'wire').tight === true, show(F.data(e, 'wire').brokenEnds));
});

test("FV65 a value a file's concept's things hold in a format can't be renamed from under them, nor one a concept made here holds", () => {
  const add = (id, concept) => at(id, 'POST', 'graph/add-property', { concept, name: 'coat', type: 'string' });
  const element = (id, concept, name, fields) => at(id, 'POST', 'graph/create-element', { concept, name, ...(fields ? { fields } : {}) });
  const a = v2(seeded().state, [load('dogs', dogs(FIELDS, ...SAYS)), at('kind', 'POST', 'graph/create-concept', { name: 'coat kind' }), at('cat', 'POST', 'graph/create-concept', { name: 'cat' }), add('dog-coat', 'dogs#500000')]);
  const kind = F.data(a, 'kind').concept.nodes.conceptHeader;
  const cat = F.data(a, 'cat').concept.nodes.conceptHeader;
  const b = v2(a.state(), [add('cat-coat', cat), at('d', 'GET', `graph/describe-concept?concept=${encodeURIComponent(kind)}`)]);
  const document = copy(F.data(b, 'd').schema.document);
  const { key } = F.data(b, 'd').concept;
  Object.assign(document.properties[key], { required: ['name', 'slug'], 'x-tapestry': { unique: ['name', 'slug'] } });
  const format = `${key}.slug`;
  const link = (id, answer) => at(id, 'POST', 'graph/enumerate', { property: answer.property.property, source: kind, format });
  const c = v2(b.state(), [
    at('schema', 'POST', 'graph/set-schema', { concept: kind, schema: document }), element('Wavy', kind, 'Wavy'), element('Curly', kind, 'Curly'),
    link('dogs-take', F.data(a, 'dog-coat')), link('cats-take', F.data(b, 'cat-coat')),
    make('rover', 'Rover', { ...REX, coat: 'wavy' }), element('tom', cat, 'Tom', { coat: 'curly' }),
  ]);
  for (const id of ['schema', 'dogs-take', 'cats-take']) F.data(c, id);
  const rename = (id, name) => at(id, 'POST', 'graph/update-node', { node: F.data(c, id).element.tapestryKey, name });
  const d = v2(c.state(), [rename('Wavy', 'Wavy hair'), rename('Curly', 'Curly hair')]);
  for (const [id, holder] of [['Wavy', 'rover'], ['Curly', 'tom']]) {
    F.refused(d, id, 409, 'value-in-use');
    const { holders, nodes } = d.req(id).body;
    assert(holders === 1 && show(nodes.map((n) => n.tapestryKey)) === show([F.data(c, holder).element.tapestryKey]), `${id}: it names ${holder}; got ${show(d.req(id).body)}`);
  }
});

const runReady = async (...args) => { await ready; return run(...args); };
module.exports = { run: runReady };
if (require.main === module) runReady().then((r) => process.exit(r.fail ? 1 : 0));
