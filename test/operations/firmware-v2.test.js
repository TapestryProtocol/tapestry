'use strict';
/**
 * The app on firmware v2: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/fibercode-v2/1-the-app-on-firmware-v2.md
 *   ADR:   engineering-team/decisions/fibercode-v2/0001-the-app-on-firmware-v2.md
 *
 * Stack-free. FV4 to FV9 run the real operations with TAPESTRY_FIRMWARE=v2 over test/helpers/cypherEngine.js. Over a real
 * Neo4j, in the tapestry-fiber stand-up only: test/fiber/api.e2e.js and test/fiber/ui.e2e.js.
 *
 *   FV1  the warp and the weft the app carries are the recorded ones, and read and write back byte for byte
 *   FV2  a text that isn't canonical fibercode is refused
 *   FV3  the target gives every node its key in the whole concept graph, an address of its own and plain labels, and keeps
 *        every triple
 *   FV4  seed-warp writes every node and link, tight, and export-warp gives the same files back
 *   FV5  it refuses a graph that holds anything, and an instance on v1
 *   FV6  only the owner may seed
 *   FV7  rules check-wire says tight, then names each broken end with its sentence
 *   FV8  create-concept and create-element are kept, and leave the graph tight
 *   FV9  with CHECK_WIRE not set, a write that adds a broken end is refused, with the ends, and nothing is kept
 *   FV10 the screens' reader of broken ends keeps what it can show and drops the rest
 *   FV11 a weft on another warp, a weft naming a number nobody defines, and two wefts of one name are refused
 *   FV12 every name the rules use is bound to the number rules.dl gives it
 *   FV13 an address holds a weft node's key, escaped, and reads back as that key
 *   FV14 the demo panel shows only with FIBER_DEMO=on, on v2, enforcing, and only to the owner or a local caller
 */

const F = require('../helpers/seedFirmwareFixtures');
const S = require('../helpers/graphOpsSuite');
const fibercode = require('../../src/firmware/v2/fibercode');
const { buildTarget } = require('../../src/firmware/v2/target');

const { assert, show } = S;
const { TA } = F;
const { test, run } = S.makeSuite('operations: the app on firmware v2');
const copy = (x) => JSON.parse(JSON.stringify(x));

const WEFT = 'brainstorm';
const { nodes: NODES, triples: TRIPLES, warp: WARP, wefts: [BRAINSTORM] } = fibercode.load();

test('FV1 the files are the recorded ones, and read and write back byte for byte', () => {
  assert(WARP.sha256 === fibercode.WARP.sha256 && fibercode.write(WARP.nodes, WARP.triples) === WARP.text, 'the same warp back');
  assert(BRAINSTORM.sha256 === fibercode.WEFTS[0].sha256 && fibercode.write(BRAINSTORM.nodes, BRAINSTORM.triples, BRAINSTORM.weft) === BRAINSTORM.text, 'the same weft back');
  assert(WARP.nodes.size === 44 && BRAINSTORM.nodes.size === 122 && NODES.length === 166 && TRIPLES.length === 327, show([WARP.nodes.size, BRAINSTORM.nodes.size, NODES.length, TRIPLES.length]));
});

test("FV2 a text that isn't canonical fibercode is refused", () => {
  const { text } = WARP;
  const lines = text.split('\n');
  const swapped = [lines[0], lines[2], lines[1], ...lines.slice(3)].join('\n');
  const bad = { 'no last newline': text.slice(0, -1), 'nodes out of order': swapped, 'another header': text.replace('fibercode 1', 'fibercode 2'), 'a blank line': `${text}\n`, empty: '', 'a weft with no warp': text.replace('fibercode 1\n', 'fibercode 1\nweft x\n'), 'a warp with a weft\'s numbers': `fibercode 1\nn ${fibercode.WEFT_FIRST} {}\n` };
  for (const [what, t] of Object.entries(bad)) {
    let threw = null;
    try { fibercode.read(t); } catch (e) { threw = e; }
    assert(threw instanceof fibercode.FibercodeError, `${what} is refused; got ${threw}`);
  }
});

test('FV3 the target keeps every key and triple, with an address each', () => {
  const t = buildTarget({ woven: fibercode.load(), ta: TA });
  assert(t.nodes.length === NODES.length && t.links.length === TRIPLES.length, 'every node and triple');
  assert(new Set(t.nodes.map((n) => n.uuid)).size === t.nodes.length, 'no two nodes share an address');
  for (const n of t.nodes) {
    assert((n.weft === null ? /^99\d{3}$/ : /^brainstorm#1\d{5}$/).test(n.key) && n.uuid.split(':')[1] === TA, show(n.key));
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
  assert(made.sha256 === WARP.sha256 && made.wefts[0].sha256 === BRAINSTORM.sha256 && made.nodes === 166 && made.triples === 327 && made.tight === true, show(made));
  assert(state.nodes.filter((n) => n.props.warp === WARP.sha256).length === 44 && state.nodes.filter((n) => n.props.weft === BRAINSTORM.sha256).length === 122, 'each node carries the file it came from');
  assert(byKey(state, '99004').props.alias === 'HAS_ELEMENT' && byKey(state, `${WEFT}#100108`).props.alias === 'FOLLOWS', 'keys are the whole concept graph\'s');
  const out = F.data(a, 'export');
  assert(out.same === true && out.files.length === 2 && out.files[0].text === WARP.text && out.files[1].text === BRAINSTORM.text, show(out.files.map((f) => ({ ...f, text: undefined }))));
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

test('FV10 the reader of broken ends keeps what it can show and drops the rest', async () => {
  const { brokenEndsOf } = await import('../../src/lib/explorerChange.js').then((m) => m.default || m);
  const got = brokenEndsOf([{ rule: 'r5', says: 'x', tapestryKey: '99001', name: 'dog', inGraph: true }, { rule: 'r2', tapestryKey: 7, name: '' }, null, 'r1', {}]);
  assert(show(got) === show([{ rule: 'r5', says: 'x', tapestryKey: '99001', name: 'dog', inGraph: true }, { rule: 'r2', says: null, tapestryKey: null, name: null, inGraph: false }]), show(got));
  assert(brokenEndsOf(undefined).length === 0, 'none when none were sent');
});

test('FV11 a weft that does not belong on the warp is refused', () => {
  const weft = (text) => ({ ...fibercode.read(text), sha256: fibercode.sha256(text) });
  const good = `fibercode 1\nweft x\nwarp ${WARP.sha256}\nn 100000 {"name":"x"}\nt 99008 99004 100000\n`;
  const key = fibercode.weave(WARP, [weft(good)]).nodes.at(-1).key;
  assert(key === 'x#100000', key);
  const bad = { 'another warp': [weft(good.replace(WARP.sha256, 'a'.repeat(64)))], 'a missing number': [weft(good.replace('t 99008', 't 99025'))], 'the same name twice': [weft(good), weft(good)], 'a second warp': [WARP] };
  for (const [what, wefts] of Object.entries(bad)) {
    let threw = null;
    try { fibercode.weave(WARP, wefts); } catch (e) { threw = e; }
    assert(threw instanceof fibercode.FibercodeError, `${what} is refused; got ${threw}`);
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
  const key = `${WEFT}#100054`;
  const at = A.nodePath(key, '99000');
  assert(at === '/explorer/node/brainstorm%23100054?from=99000', at);
  assert(show(A.nodeAddressOf('/explorer/node/brainstorm%23100054')) === show({ form: 'open', key }), show(A.nodeAddressOf('/explorer/node/brainstorm%23100054')));
  assert(A.pageOf(A.conceptPath(key, 'elements')).key === key, 'a concept page');
  const rel = A.pageOf(A.relationshipPath('HAS_ELEMENT', key, '99004'));
  assert(rel.from === key && rel.to === '99004', show(rel));
  const steps = [{ concept: key }, { node: '99004' }, { relationship: { type: 'HAS_ELEMENT', from: key, to: 'brainstorm#100055' } }, { relationship: { type: 'X', from: '12345678-abcd-4bcd-8bcd-123456789012', to: key } }];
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
  assert(D.BREAK.includes(`d.fiberDemo = '${D.MARK}'`) && D.REPAIR.includes(`{fiberDemo: '${D.MARK}'}`), 'the mark');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
