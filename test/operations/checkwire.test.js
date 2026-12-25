'use strict';
/**
 * The check wire on the write path: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/check-wire/1-check-wire-on-the-write-path.md
 *   ADR:   engineering-team/decisions/check-wire/0001-check-wire-on-the-write-path.md
 *
 * Stack-free. CW6 to CW10 run real operations over the graph lifecycle seed-firmware installs (seedFirmwareFixtures'
 * seededState), through test/helpers/cypherEngine.js.
 *
 *   CW1  the vendored files are the ones README.md records, byte for byte
 *   CW2  every #const of rules.dl is bound, and nothing else is
 *   CW3  bind: each name gets this instance's key; a name with no node, and one whose address two nodes share, is missing
 *   CW4  diff: what is new, and what was there
 *   CW5  mode: the environment, then the conf, then off on firmware v1 and enforce on v2; a word it doesn't know is the default
 *   CW6  a write that makes a concept with no superset is refused broken-end, naming R5 and R7, and nothing is written
 *   CW7  an element of an odd kind under a concept is allowed, over the broken ends firmware came with
 *   CW8  create-concept, then create-element in it, pass; the route refuses an element of firmware's dog 409, with brokenEnds;
 *        with CHECK_WIRE not set it keeps it
 *   CW9  a batch is judged as a whole: one bad step refuses it, and no step's node is kept
 *   CW10 report keeps the write and logs the new broken end; off reads nothing; a missing binding skips the check, logged
 *   CW11 in report the check stands outside the write: it reads before the transaction and after its commit, and one that
 *        fails is logged and the write is kept; in enforce it reads inside, and one that fails fails the write
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const F = require('../helpers/seedFirmwareFixtures');
const S = require('../helpers/graphOpsSuite');
const CW = require('../../src/operations/checkwire');

const { assert, show, ROOT, TA } = F;
const { test, run } = S.makeSuite('operations: the check wire on the write path');
const DIR = path.join(ROOT, 'src/firmware/v2/fibercode');
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

test('CW1 the vendored files are the ones README.md records, byte for byte', () => {
  const readme = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
  const files = ['js', 'checkwire', 'warps', 'wefts'].flatMap((d) => fs.readdirSync(path.join(DIR, d)).map((f) => `${d}/${f}`));
  assert(files.length === 11, show(files));
  for (const f of files) {
    const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex');
    assert(readme.includes(sha), `README.md records ${f}'s sha256, ${sha}: vendor it again from fibercode rather than editing it here`);
  }
});

test('CW2 every #const of rules.dl is bound, and nothing else is', () => {
  const named = [...fs.readFileSync(CW.RULES_FILE, 'utf8').matchAll(/^#const\s+(\w+)/gm)].map((m) => m[1]).sort();
  const bound = [...Object.keys(CW.CONCEPTS), ...Object.keys(CW.TYPES)].sort();
  assert(named.length > 0 && same(named, bound), `bound ${show(bound)}, named ${show(named)}`);
});

const firmware = (without = []) => ({
  conceptAddress: (slug) => (without.includes(slug) ? null : `c:${slug}`),
  typeAddress: (slug) => (without.includes(slug) ? null : `t:${slug}`),
  relationshipTypes: () => Object.fromEntries([...Object.entries(CW.TYPES).map(([name, slug]) => [slug, name]), ['AUTHORS', 'AUTHORS']]
    .map(([slug, alias]) => [slug, { relationshipType: { slug, alias } }])),
});
const rowsFor = (p) => [...new Set([...Object.values(p.names), ...p.types.map((t) => t.address)])].map((address) => ({ address, key: `key of ${address}`, name: address }));

test('CW3 bind gives each name its key here, and says which have none', () => {
  const p = CW.plan(firmware());
  assert(p.missing.length === 0, `nothing is missing; got ${show(p.missing)}`);
  const b = CW.bind(rowsFor(p), p);
  assert(b.missing.length === 0 && b.consts.concept === 'key of c:concept-header' && b.consts.intension === 'key of c:validation-tool', show(b));
  assert(b.consts.HAS_ELEMENT === 'key of t:CLASS_THREAD_TERMINATION' && b.middle.get('HAS_ELEMENT') === b.consts.HAS_ELEMENT && b.middle.get('AUTHORS') === 'key of t:AUTHORS', show([...b.middle]));
  assert(same(CW.plan(firmware(['word', 'PROPERTY_ENUMERATION'])).missing, ['word', 'ENUMERATES']), 'a name with no address is missing from the plan');
  assert(same(CW.bind(rowsFor(p).filter((r) => r.address !== 'c:set'), p).missing, ['set_concept']), 'one whose node the graph lacks is missing');
  assert(same(CW.bind([...rowsFor(p), { address: 'c:word', key: 'another', name: null }], p).missing, ['word']), 'one whose address two nodes share is missing');
});

test('CW4 diff tells what is new from what was there', () => {
  const d = CW.diff([['r1', 'a'], ['r5', 'b']], [['r1', 'a'], ['r5', 'a'], ['r7', 'b']]);
  assert(same(d, { added: [['r5', 'a'], ['r7', 'b']], existing: [['r1', 'a']] }), show(d));
});

/** Run fn with process.env changed, then put it back. */
async function withEnv(vars, fn) {
  const saved = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  const set = (o) => { for (const [k, v] of Object.entries(o)) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  set(vars);
  try { return await fn(); } finally { set(saved); }
}
/** Run fn and give what it logged with it. */
async function logged(fn) {
  const saved = { log: console.log, warn: console.warn };
  const lines = [];
  console.log = console.warn = (...a) => lines.push(a.join(' '));
  try { return { value: await fn(), lines: lines.filter((l) => l.startsWith('[check wire]')) }; } finally { Object.assign(console, saved); }
}

test('CW5 mode: the environment, then the conf, then off on v1 and enforce on v2', async () => {
  const conf = path.join(S.tmp('checkwire-conf-'), 'brainstorm.conf');
  const at = (text, env, firmware) => { fs.writeFileSync(conf, text); return withEnv({ BRAINSTORM_CONF_PATH: conf, CHECK_WIRE: env, TAPESTRY_FIRMWARE: firmware }, () => logged(() => CW.mode())); };
  assert((await at('', undefined)).value === 'off', 'off by default on v1');
  assert((await at('', undefined, 'v2')).value === 'enforce', 'enforce by default on v2');
  assert((await at('', 'report', 'v2')).value === 'report', 'v2 can be told to report');
  assert((await at('', 'on', 'v2')).value === 'enforce', "a word it doesn't know is enforce on v2");
  assert((await at('export CHECK_WIRE="enforce"\n', undefined)).value === 'enforce', 'the conf says enforce');
  assert((await at('# export CHECK_WIRE=report\n', undefined)).value === 'off', 'a comment says nothing');
  assert((await at('CHECK_WIRE=report\n', 'off')).value === 'off', 'the environment comes first');
  const odd = await at('', 'on');
  assert(odd.value === 'off' && odd.lines.length === 1, `a word it doesn't know is off, and logged; got ${show(odd)}`);
});

/** One check over a copy of the installed graph, changed by `change(state)` between begin and finish. */
async function checked(change, mode = 'enforce') {
  const state = copy(F.seededState());
  let reads = 0;
  const read = async (cypher, params) => { reads++; return F.cy(state, cypher, params || {}); };
  return withEnv({ TA_PUBKEY: TA, CHECK_WIRE: mode }, async () => {
    const R = require('../../src/lib/installedFirmware');
    R.invalidate();
    await R.ensure(read);
    reads = 0;
    const r = await logged(async () => {
      const watch = await CW.begin(read);
      change(state);
      try { return { answer: await CW.finish(watch, read, 'graph test') }; } catch (e) { if (!e.isRefusal) throw e; return { refused: e }; }
    });
    return { ...r.value, lines: r.lines, reads };
  });
}
const nodeAt = (state, uuid) => state.nodes.find((n) => n.props.uuid === uuid && n.labels.includes('TapestryNode'));
const linkTo = (state, from, type, to) => state.rels.push({ eid: `cw-${state.rels.length}`, type, from: from.eid, to: to.eid, props: {} });
function bareConcept(state) {
  const n = { eid: 'cw-bare', labels: ['TapestryNode', 'ConceptHeader'], props: { tapestryKey: 'bare-key', uuid: `39998:${TA}:bare`, name: 'bare', created_at: 1 } };
  state.nodes.push(n);
  linkTo(state, nodeAt(state, `39999:${TA}:concept-header-superset`), 'HAS_ELEMENT', n);
}

test('CW6 a concept with no superset is refused, naming each rule and node', async () => {
  const r = await checked(bareConcept);
  assert(r.refused && r.refused.code === 'broken-end', show(r));
  assert(same(r.refused.extra.brokenEnds, [['r5', 'Every concept has exactly one superset.'], ['r7', 'Every concept has exactly one intension.']].map(([rule, says]) => ({ rule, says, tapestryKey: 'bare-key', name: 'bare', inGraph: false }))), show(r.refused.extra));
  assert(/R5 bare-key "bare" \(Every concept has exactly one superset\.\)/.test(r.refused.message), r.refused.message);
});

test('CW7 an element of an odd kind is allowed, over the broken ends firmware came with', async () => {
  const r = await checked((state) => linkTo(state, nodeAt(state, `39999:${TA}:nostr-relay-superset`), 'HAS_ELEMENT', nodeAt(state, `39999:${TA}:image-schema`)));
  assert(r.answer && r.answer.added.length === 0 && r.answer.existing.length > 0, show(r));
  assert(r.lines.length === 1 && r.lines[0].includes(`${r.answer.existing.length} broken ends there before this write`), `the ones there are logged; got ${show(r.lines)}`);
});

const post = (id, op, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller: 'owner', body });
/** The requests over a copy of `state`, in enforce unless told otherwise; null leaves CHECK_WIRE unset. */
function over(state, requests, mode = 'enforce') {
  const saved = process.env.CHECK_WIRE;
  if (mode === null) delete process.env.CHECK_WIRE; else process.env.CHECK_WIRE = mode;
  try { return F.runSeed({ state, firmwareDir: F.sharedFirmware(), label: 'checkwire-', requests }); } finally {
    if (saved === undefined) delete process.env.CHECK_WIRE; else process.env.CHECK_WIRE = saved;
  }
}
const headerKey = (state, slug) => nodeAt(state, `39998:${TA}:${slug}`).props.tapestryKey;
const named = (state, name) => state.nodes.filter((n) => n.props.name === name).length;
const FIDO = { name: 'Fido', tolerate: true };
let LAMP = null;
function withLamp() {
  if (!LAMP) { const a = over(F.seededState(), [post('lamp', 'create-concept', { name: 'lamp' })]); LAMP = { key: F.data(a, 'lamp').concept.conceptHeader, state: a.state() }; }
  return LAMP;
}

test("CW8 a concept and its element pass; an element of firmware's dog, which word doesn't reach, is refused 409 in enforce and kept by default", () => {
  const lamp = withLamp();
  const dog = headerKey(lamp.state, 'dog');
  const a = over(lamp.state, [post('anglepoise', 'create-element', { concept: lamp.key, name: 'Anglepoise' }), post('fido', 'create-element', { concept: dog, ...FIDO })]);
  F.data(a, 'anglepoise');
  const body = F.refused(a, 'fido', 409, 'broken-end');
  assert(Array.isArray(body.brokenEnds) && body.brokenEnds.length === 1 && body.brokenEnds[0].rule === 'r10' && typeof body.brokenEnds[0].name === 'string', show(body));
  assert(named(a.state(), body.brokenEnds[0].name) === 0, 'nothing of the refused write is kept');
  F.data(over(lamp.state, [post('kept', 'create-element', { concept: dog, ...FIDO })], null), 'kept');
});

test('CW9 a batch is judged as a whole, and kept or refused as one', () => {
  const lamp = withLamp();
  const step = (concept, rest) => ({ op: 'create-element', inputs: { concept, ...rest } });
  const a = over(lamp.state, [
    post('good', 'batch', { steps: [step(lamp.key, { name: 'Tizio' }), step(lamp.key, { name: 'Arco' })] }),
    post('bad', 'batch', { steps: [step(lamp.key, { name: 'Tolomeo' }), step(headerKey(lamp.state, 'dog'), FIDO)] }),
  ]);
  assert(F.data(a, 'good').counts.changed === 2, 'the good batch is kept');
  F.refused(a, 'bad', 409, 'broken-end');
  const text = JSON.stringify(a.state().nodes);
  assert(text.includes('Tizio') && !text.includes('Tolomeo'), "the bad batch's good step is rolled back with it");
});

test('CW10 report keeps and logs; off reads nothing; a missing binding skips the check', async () => {
  const report = await checked(bareConcept, 'report');
  assert(report.answer && report.answer.added.length === 2 && report.lines.some((l) => /2 new broken ends, kept/.test(l)), show(report));
  const off = await checked(bareConcept, 'off');
  assert(off.answer === null && off.reads === 0 && off.lines.length === 0, show(off));
  const state = copy(F.seededState());
  nodeAt(state, `39998:${TA}:word`).props.uuid = 'elsewhere';
  const r = await withEnv({ TA_PUBKEY: TA, CHECK_WIRE: 'enforce' }, () => logged(() => CW.begin(async (q, p) => F.cy(state, q, p || {}))));
  assert(r.value === null && r.lines.length === 1 && r.lines[0].includes('word'), show(r));
});

test('CW11 in report no failure of the check fails the write; in enforce one does', async () => {
  const graph = require('../../src/operations/graph');
  const { applyWrite } = require('../../src/operations/write');
  const R = require('../../src/lib/installedFirmware');
  const op = { group: 'graph', name: 'test', declaration: { apply: async () => ({ data: { done: true }, changes: [] }) } };
  const saved = { read: graph.read, writeTransaction: graph.writeTransaction };
  const state = copy(F.seededState());
  /** One write whose check's nth read fails, outside the transaction or in it → what happened, in order. */
  const write = (mode, failAt) => withEnv({ TA_PUBKEY: TA, CHECK_WIRE: mode }, async () => {
    const seen = [];
    const reader = (where) => async (cypher, params) => {
      if (seen[seen.length - 1] !== where) seen.push(where);
      if (--failAt === 0) throw new Error('out of memory');
      return F.cy(state, cypher, params || {});
    };
    R.invalidate();
    await R.ensure(async (q, p) => F.cy(state, q, p || {}));
    graph.read = reader('outside');
    graph.writeTransaction = async (work) => { seen.push('open'); const d = await work({ read: reader('inside'), run: async () => ({ rows: [] }) }); seen.push('commit'); return d; };
    const r = await logged(async () => { try { return await applyWrite(op, {}, { caller: { role: 'local' } }); } catch (e) { return e; } });
    return { ...r, seen };
  });
  try {
    const well = await write('report', -1);
    assert(well.value.done === true && show(well.seen) === show(['outside', 'open', 'commit', 'outside']), show(well));
    const reads = 2; // the nodes and the links, before the write; the third is the first after it
    for (const n of [1, reads + 1]) {
      const r = await write('report', n);
      assert(r.value.done === true && r.seen.includes('commit') && r.lines.some((l) => /the check failed.*out of memory/.test(l)), `read ${n}: ${show(r)}`);
    }
    const strict = await write('enforce', 1);
    assert(strict.value instanceof Error && !strict.seen.includes('commit') && !strict.seen.includes('outside'), show(strict.seen));
    const off = await write('off', 1);
    assert(off.value.done === true && show(off.seen) === show(['open', 'commit']), show(off.seen));
  } finally { Object.assign(graph, saved); R.invalidate(); }
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
