'use strict';
/**
 * graph batch: its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/79-graph-batch.md (AC1–AC12, AC14)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0079-graph-batch.md (Decisions 1–12, Implementation
 *          notes, Amendments)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/79-graph-batch.test-plan.md
 *
 * Stack-free: the real catalog through test/helpers/operationsHarness.js over test/helpers/graphFake.js. BASE is
 * test/helpers/createElementGraph.js's seed (its header says what each node is for) with one relationship type, OWNS,
 * declared by graph create-element in the relationship type concept, and one OWNS link from rover to lucky added by
 * graph add-relationship. Every run starts from a copy of BASE:
 *   MAIN    batches that make things, their repeats, an admin's batch and the command's; AFTER reads its history back
 *   SINGLE  the same writes as single calls, and the single calls a refused step is compared with (SINGLE2 adds the link
 *           between two elements SINGLE made)
 *   REF     batches refused in a step's own guard or apply, which must leave the graph as it was
 *   CAPS    batches refused before any statement, with the caps shrunk by a preload (MAX_STEPS 3, MAX_CHARS 2,000)
 *   PATCH   batches run with the clock held still, writeStep wrapped to record its calls, and three failures set off
 *           by a preload: EntityNotFound once or always, a plain throw, and a change entry that can't be written
 *   NI      with no assistant key; ENUM over test/helpers/enumerationGraph.js's linked seed
 *   ROUND1  (review round 1) the graph seam's writeTransaction run again on an error the driver would retry, as
 *           session.executeWrite does, and create-element's apply set by a preload to throw a deadlock once, throw a
 *           client error, answer a key that is no key, answer no element, or answer a change name that isn't kebab-case
 *   ACCESS  (review round 1) add-relationship's declaration set to owner-only by a preload
 *
 *   GB1  declared once: the loader, the list, the command's help, /docs; 401, 403 and 415 write nothing
 *   GB2  the same steps given four ways, and through the command two ways, answer alike; no inputs is missing-input
 *   GB3  the table of kinds: each a loaded graph write with apply and the batch's access, never afterAnswer
 *   GB4  any other op is step-not-allowed, naming every kind
 *   GB5  a step answers and writes what the single call does
 *   GB6  writeStep is write.js's, attempt calls it; batch.js and _batch.js hold no Cypher, call no rule or helper
 *   GB7  writeStep runs each step, in order, with the loaded operation, the checked inputs and the one transaction
 *   GB8  a step sees the steps before it
 *   GB9  labels and references in from and to; a reference in set reaches create-element as a key
 *   GB10 keyInputsOf reads the key inputs from the declarations
 *   GB11 an object with a ref key in fields is plain data
 *   GB12 bad-label; GB13 unknown-label; GB14 a ref of the wrong shape is the checker's invalid-input
 *   GB15 a refused step's answer, held whole; GB16 every refusal a step can meet is the single call's, plus step
 *   GB17 the checker's refusals for a step; GB18 the batch lists every step code at the step's status
 *   GB19 steps-too-large; GB20 too-many-steps; GB21 bad-steps; GB22 the order; GB23 no statement before them
 *   GB24 each step's change entry is the single call's; GB25 by; GB26 at rises a millisecond a step; GB27 batch is
 *   the only new field
 *   GB28 the answer validates against the declared result
 *   GB29 repeated, nothing changes; GB30 one element named twice; GB31 a repeat with a field changed
 *   GB32 EntityNotFound once: one clean run; GB33 twice: failed; GB34 any other throw isn't tried again; GB35 the entry
 *   GB36 the single writes' suites are this story's to leave alone; GB37 step only on a batch's refusal, of its shape
 *   GB38 the words, and the catalog's row
 * Review round 1:
 *   GB39 a step's failure is the error it threw, the step named in its words; GB40 the driver's retry runs the batch
 *   again; GB41 a step is checked as a JSON body; GB42 pass 2's check; GB43 the caller's text cut in a refusal;
 *   GB44 stepRefusals' two statuses and a labelled step that answers no key; GB45 a kind's access at run time;
 *   GB46 a step's change name is checked
 * The owner's rulings (2026-12-10; ADR 0079, Decision 8 and the Owner's rulings section):
 *   GB47 each entry a batch records holds batch: { id, index }, one id for the batch, the step's index, history alike
 *   GB48 a step that recorded nothing leaves no entry, and the others' indexes are still their steps'
 *   GB49 an entry a single call records holds no batch key, in the write's answer and in history
 *   GB50 the stored entry holds batchId (text) and batchIndex (an integer), no nested map; a single's holds neither
 *   GB51 a batch run again, after EntityNotFound or a transient error, makes a new id; only the last run's survives
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const E = require('../../helpers/createElementGraph');
const EG = require('../../helpers/enumerationGraph');
const { writeState } = require('../../helpers/graphFake');
const { isStoredInt } = require('../../helpers/pathCypherFake');

const { ROOT, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph batch');

const ROUTE = '/api/tapestry/graph/batch';
const BATCH = path.join(ROOT, 'src/operations/catalog/graph/batch.js');
const HELPERS = path.join(ROOT, 'src/operations/catalog/graph/_batch.js');
const WRITE = path.join(ROOT, 'src/operations/write.js');
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const INDEX = path.join(ROOT, 'src/operations/index.js');
const NOBODY = '00000000-0000-4000-8000-0000000000cc';
const NOSET = '00000000-0000-4000-8000-0000000000dd';
// The commit this story's branch started from (XB2 and GB36 read the story's own commits after it).
const BRANCH_BASE = '53781dd6b6d8ff424f1a1129883252c152784d14';
const STILL = '2026-12-10T12:00:00.000Z';

/** JSON with object keys sorted (array order kept), so equality never depends on the order keys were set in. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

function needBatch() {
  if (!fs.existsSync(BATCH)) throw new Error('src/operations/catalog/graph/batch.js does not exist yet (ADR graph-operations-first-slice/0079 Decision 1)');
}
function need(abs, why) {
  if (!fs.existsSync(abs)) throw new Error(`${path.relative(ROOT, abs)} does not exist yet (${why})`);
  return require(abs);
}

// ── steps and requests ──
const ce = (inputs, as) => ({ op: 'create-element', ...(as === undefined ? {} : { as }), inputs });
const ar = (inputs, as) => ({ op: 'add-relationship', ...(as === undefined ? {} : { as }), inputs });
const ref = (label) => ({ ref: label });
const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });
const batch = (id, steps, caller = 'owner') => post(id, caller, { steps });
const single = (id, name, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller, body });

// ── BASE, and runs over copies of it ──
let BASE = null;
function base() {
  if (BASE) return BASE;
  BASE = (async () => {
    const seed = await E.seedCreateElement();
    const k = seed.keys;
    const dir = tmp('batch-base-');
    const file = seed.file(dir);
    const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
      single('owns', 'create-element', { concept: k.relationshipType, name: 'Owns', fields: { alias: 'OWNS' } }),
      single('link', 'add-relationship', { from: k.rover, to: k.lucky, type: 'OWNS' }),
    ] }] }, { dir });
    const a = S.answered(r);
    for (const id of ['owns', 'link']) assert(a.req(id).status === 200, `BASE's ${id} must succeed; got ${a.req(id).status} ${show(a.req(id).body).slice(0, 300)}`);
    const state = S.readState(file);
    state.log = [];
    return { state, k, u: seed.uuids };
  })();
  return BASE;
}
async function copyOfBase(prefix) {
  const b = await base();
  const f = path.join(tmp(prefix), 'graph.json');
  writeState(f, b.state);
  return f;
}
/** One harness run over a state file; the answers. */
function runOn(file, requests, { cli = [], env = null, preload = null, spy = false } = {}) {
  const dir = path.dirname(file);
  const spec = { spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] };
  if (preload) spec.preload = preload;
  const r = S.runHarness(spec, { dir, env: env ? env(dir) : null });
  const answers = S.answered(r);
  answers.runs = (r.data && r.data.runs) || {};
  return answers;
}
/** A preload module written beside the run's graph. */
function preloadFile(dir, text) {
  const f = path.join(dir, `preload-${Math.random().toString(36).slice(2)}.js`);
  fs.writeFileSync(f, `'use strict';\nconst ROOT = ${JSON.stringify(ROOT)};\nconst path = require('path');\n${text}\n`);
  return f;
}

// ── reading a state ──
const entryNodes = (s) => s.nodes.filter((n) => n.labels.includes('GraphChange'));
const named = (s, name) => s.nodes.filter((n) => n.props.name === name && !n.labels.includes('GraphChange') && !n.labels.includes('NostrEventTag'));
const graphPart = (s) => ({ nodes: s.nodes, rels: s.rels });
/** The transactions in a state's log, in order: { end: 'commit'|'rollback', entries, error }. */
function transactions(log) {
  const out = [];
  let cur = null;
  for (const e of log || []) {
    if (e.call === 'begin') { cur = { entries: [] }; continue; }
    if (!cur) continue;
    if (e.call === 'commit' || e.call === 'rollback') { out.push({ end: e.call, entries: cur.entries, error: e.error || null }); cur = null; continue; }
    cur.entries.push(e);
  }
  return out;
}
/** What a node is, with no key and no time: its labels and properties, new keys replaced. */
function footprint(s, key, keys) {
  const node = s.nodes.find((n) => n.props.tapestryKey === key);
  if (!node) return null;
  const scrub = (v) => (typeof v === 'string' && keys.has(v) ? '<new>' : v);
  const desc = (n) => {
    const props = {};
    for (const [p, v] of Object.entries(n.props)) if (p !== 'tapestryKey' && p !== 'created_at') props[p] = scrub(v);
    return canon({ labels: [...n.labels].sort(), props });
  };
  const byEid = new Map(s.nodes.map((n) => [n.eid, n]));
  const tagEids = new Set(s.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => r.to));
  const mine = new Set([node.eid, ...tagEids]);
  const end = (eid) => (mine.has(eid) ? desc(byEid.get(eid)) : `base:${byEid.get(eid).props.tapestryKey}`);
  const rels = s.rels.filter((r) => mine.has(r.from) || mine.has(r.to)).map((r) => canon({ type: r.type, from: end(r.from), to: end(r.to) })).sort();
  return { node: desc(node), tags: [...tagEids].map((e) => desc(byEid.get(e))).sort(), rels };
}
/** A value with each key of `map` replaced by its name, and a change entry's id and at taken out. */
function scrubbed(x, map) {
  return JSON.parse(JSON.stringify(x, (k, v) => {
    if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(map, v)) return `<${map[v]}>`;
    return v;
  }), (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && typeof v.id === 'string' && typeof v.at === 'string' && v.operation ? { ...v, id: '<id>', at: '<at>' } : v));
}
const changesOf = (body) => ((body && body.data && body.data.steps) || []).filter((s) => s.data && s.data.change).length;

// ── MAIN ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-main-');
    const before = S.readState(file);
    const s0 = ce({ concept: k.beagle, name: 'Rover', fields: { description: 'a good beagle' } }, 'rv');
    const s1 = ce({ concept: k.beagle, name: 'Lucky', set: k.showBeagles, fields: { description: 'a lucky beagle' } }, 'lk');
    const s2 = ar({ from: ref('rv'), to: ref('lk'), type: 'OWNS' });
    const three = [s0, s1, s2];
    const gb9 = [
      ce({ concept: k.beagle, name: 'Pippin', fields: { description: 'a beagle in a batch' } }, 'pippin'),
      ce({ concept: k.pet, name: 'Ann', fields: { description: 'a person with a dog' } }, 'ann'),
      ar({ from: ref('ann'), to: ref('pippin'), type: 'OWNS' }),
    ];
    const gb31 = [ce({ concept: k.beagle, name: 'Pippin', fields: { description: 'a beagle, changed' } }, 'pippin'), gb9[1], gb9[2]];
    const a = runOn(file, [
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
      batch('gb2-typed', three),
      batch('gb2-text-list', [JSON.stringify(three)]),
      batch('gb2-text-each', three.map((x) => JSON.stringify(x))),
      batch('gb2-mixed', [s0, JSON.stringify(s1), JSON.stringify([s2, s2])]),
      batch('gb5-solo', [ce({ concept: k.beagle, name: 'Solo', fields: { description: 'one alone' } })]),
      batch('gb5-link', [ar({ from: k.lucky, to: k.rover, type: 'OWNS' })]),
      batch('gb9', gb9),
      batch('gb29', gb9),
      batch('gb31', gb31),
      batch('gb30', [ce({ concept: k.beagle, name: 'Twice', fields: { description: 'named twice' } }, 'first'), ce({ concept: k.beagle, name: 'Twice', fields: { description: 'named twice' } }, 'second')]),
      batch('gb11', [ce({ concept: k.beagle, name: 'Label Pup', fields: { description: 'labelled rover' } }, 'rover'), ce({ concept: k.graph, name: 'Refy', fields: { ref: 'rover' } })]),
      batch('gb8-alone', [ar({ from: k.rover, to: k.lucky, type: 'ADMIRES' })]),
      batch('gb8', [ce({ concept: k.relationshipType, name: 'Admires', fields: { alias: 'ADMIRES' } }), ar({ from: k.rover, to: k.lucky, type: 'ADMIRES' })]),
      batch('gb25-admin', [ce({ concept: k.beagle, name: 'Admin Pup', fields: { description: 'the admin\'s' } }, 'pup'), ce({ concept: k.pet, name: 'Admin Ann', fields: { description: 'the admin\'s' } }, 'aa'), ar({ from: ref('aa'), to: ref('pup'), type: 'OWNS' })], 'admin'),
      // GB48: a repeat of gb30's element first, so the step that records an entry is step 1.
      batch('gb48', [ce({ concept: k.beagle, name: 'Twice', fields: { description: 'named twice' } }), ce({ concept: k.beagle, name: 'Index Pup', fields: { description: 'made second' } })]),
    ], {
      spy: true,
      cli: [
        { id: 'gb1-help', argv: ['graph', 'batch', '--help'] },
        { id: 'gb2-cli-list', argv: ['graph', 'batch', '--steps', JSON.stringify(three)] },
        { id: 'gb2-cli-each', argv: ['graph', 'batch', ...three.flatMap((x) => ['--steps', JSON.stringify(x)])] },
        { id: 'gb25-cli', argv: ['graph', 'batch', '--steps', JSON.stringify([ce({ concept: k.beagle, name: 'Command Pup', fields: { description: 'from the command' } })])] },
      ],
    });
    const after = runOn(file, [{ id: 'history', method: 'GET', url: '/api/tapestry/graph/history?limit=200', caller: 'owner' }]);
    return { a, after, file, before, k, three, gb9 };
  })();
  return MAIN;
}
async function mainOk(id) {
  needBatch();
  const x = (await main()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
const cliBody = (c) => { try { return JSON.parse(c.stdout); } catch { return null; } };

// ── SINGLE ──
let SINGLE = null;
function singles() {
  if (SINGLE) return SINGLE;
  SINGLE = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-single-');
    const req = [];
    for (const [id, name, body] of refusedSteps(k)) req.push(single(`s-${id}`, name, body));
    const a = runOn(file, [
      ...req,
      single('s-gb15', 'add-relationship', { from: k.rover, to: k.lucky, type: 'ADORES' }),
      single('s-ck-unknown', 'create-element', { concept: k.beagle, name: 'Colour', fields: { description: 'x' }, color: 'red' }),
      single('s-ck-missing', 'create-element', { concept: k.beagle, fields: { description: 'x' } }),
      single('s-ck-invalid', 'add-relationship', { from: k.rover, to: k.lucky, type: 'has space' }),
      single('s-ty-name5', 'create-element', { concept: k.beagle, name: 5, fields: { description: 'x' } }),
      single('s-ty-from-list', 'add-relationship', { from: [k.rover], to: k.lucky, type: 'OWNS' }),
      single('s-bk', 'add-relationship', { from: 'not-a-key', to: k.lucky, type: 'OWNS' }),
      single('s-solo', 'create-element', { concept: k.beagle, name: 'Solo', fields: { description: 'one alone' } }),
      single('s-link', 'add-relationship', { from: k.lucky, to: k.rover, type: 'OWNS' }),
      single('s-pippin', 'create-element', { concept: k.beagle, name: 'Pippin', fields: { description: 'a beagle in a batch' } }),
      single('s-ann', 'create-element', { concept: k.pet, name: 'Ann', fields: { description: 'a person with a dog' } }),
    ]);
    const keyOf = (id) => { const x = a.req(id); assert(x.status === 200, `SINGLE's ${id} must succeed; got ${x.status} ${show(x.body).slice(0, 300)}`); return x.body.data.element.tapestryKey; };
    const pippin = keyOf('s-pippin');
    const ann = keyOf('s-ann');
    const a2 = runOn(file, [
      single('s-owns', 'add-relationship', { from: ann, to: pippin, type: 'OWNS' }),
      // GB49: the single calls' entries as history answers them.
      { id: 's-history', method: 'GET', url: '/api/tapestry/graph/history?limit=200', caller: 'owner' },
    ]);
    return { a, a2, file, pippin, ann };
  })();
  return SINGLE;
}

/** Each refusal a step can meet in its own guard or apply: [id, operation, inputs]. */
function refusedSteps(k) {
  const b = (name, extra = {}) => ({ concept: k.beagle, name, fields: { description: 'x' }, ...extra });
  return [
    ['bad-name', 'create-element', b('   ')],
    ['bad-fields', 'create-element', { concept: k.beagle, name: 'Garbled', fields: 'not json' }],
    ['invalid-fields', 'create-element', { concept: k.beagle, name: 'Nameless' }],
    ['no-schema', 'create-element', { concept: k.scroll, name: 'Parchment' }],
    ['unknown-concept', 'create-element', { concept: NOBODY, name: 'Nobody' }],
    ['made-elsewhere', 'create-element', { concept: k.fw['concept-header'], name: 'A header' }],
    ['reserved-key', 'create-element', { concept: k.word, name: 'Lexeme' }],
    ['no-superset', 'create-element', { concept: k.widgets[0], name: 'Sprocket' }],
    ['unknown-node-set', 'create-element', b('Setless', { set: NOSET })],
    ['not-a-set', 'create-element', b('In Rover', { set: k.rover })],
    ['not-in-class-thread', 'create-element', { concept: k.dog, name: 'Lapdog', set: k.lapPets }],
    ['no-free-address', 'create-element', b('Crowd')],
    ['undeclared-type', 'add-relationship', { from: k.rover, to: k.lucky, type: 'ADORES' }],
    ['reserved-type', 'add-relationship', { from: k.rover, to: k.lucky, type: 'HAS_ELEMENT' }],
    ['unknown-node-from', 'add-relationship', { from: NOBODY, to: k.lucky, type: 'OWNS' }],
    ['unknown-node-to', 'add-relationship', { from: k.rover, to: NOBODY, type: 'OWNS' }],
  ];
}
const CODE_OF = {
  'unknown-node-set': 'unknown-node', 'unknown-node-from': 'unknown-node', 'unknown-node-to': 'unknown-node',
};

// ── REF ──
let REF = null;
function refRun() {
  if (REF) return REF;
  REF = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-ref-');
    const before = S.readState(file);
    const precursor = ce({ concept: k.beagle, name: 'Precursor', fields: { description: 'would be made' } });
    const sound = [ce({ concept: k.beagle, name: 'Visitor Pup', fields: { description: 'x' } })];
    const a = runOn(file, [
      batch('visitor', sound, 'visitor'),
      batch('stranger', sound, 'stranger'),
      post('text', 'owner', null, { contentType: 'text/plain', rawBody: JSON.stringify({ steps: sound }) }),
      batch('gb15', [
        ce({ concept: k.beagle, name: 'Refused Rover', fields: { description: 'x' } }, 'rr'),
        ce({ concept: k.pet, name: 'Refused Ann', fields: { description: 'x' } }),
        ar({ from: k.rover, to: k.lucky, type: 'ADORES' }),
        ce({ concept: k.beagle, name: 'Refused Last', fields: { description: 'x' } }),
      ]),
      ...refusedSteps(k).map(([id, name, body]) => batch(`r-${id}`, [precursor, { op: name, inputs: body }])),
      batch('r-setref', [ce({ concept: k.beagle, name: 'Setref Pup', fields: { description: 'x' } }, 'pup'), ce({ concept: k.beagle, name: 'Inside', set: ref('pup'), fields: { description: 'x' } })]),
    ], { spy: true });
    return { a, file, before, k };
  })();
  return REF;
}

// ── CAPS ──
const CAP_STEPS = 3;
const CAP_CHARS = 2000;
// GB43: the caller's text, each longer than the cut and short enough to pass the shrunk size cap.
const CUT = 80;
const LONG_OP = `graph-${'z'.repeat(394)}`;
const LONG_AS = `a${'b'.repeat(399)}`;
const LONG_KEY = `k${'e'.repeat(399)}`;
let CAPS = null;
function capsRun() {
  if (CAPS) return CAPS;
  CAPS = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-caps-');
    const before = S.readState(file);
    const pre = preloadFile(path.dirname(file), `const B = require(path.join(ROOT, 'src/operations/catalog/graph/_batch.js'));
B.MAX_STEPS = ${CAP_STEPS};
B.MAX_CHARS = ${CAP_CHARS};`);
    const pup = (name, as) => ce({ concept: k.beagle, name, fields: { description: 'x' } }, as);
    const four = [pup('Four A'), pup('Four B'), pup('Four C'), pup('Four D')];
    const longFour = ['Long A', 'Long B', 'Long C', 'Long D'].map((n) => ce({ concept: k.beagle, name: n, fields: { description: 'y'.repeat(600) } }));
    const a = runOn(file, [
      // GB19
      batch('too-large', ['x'.repeat(CAP_CHARS - 3)]),
      batch('at-chars', ['x'.repeat(CAP_CHARS - 4)]),
      // GB20
      batch('over-typed', four),
      batch('over-text', [JSON.stringify(four)]),
      // GB21
      batch('bs-parse', ['{nope']),
      batch('bs-entry5', [5]),
      batch('bs-empty-typed', []),
      batch('bs-number-text', ['5']),
      batch('bs-empty-text', ['[]']),
      batch('bs-key', [pup('Noted'), { ...pup('Noted Too'), note: 'x' }]),
      batch('bs-inputs-list', [{ op: 'create-element', inputs: [] }]),
      // GB22
      batch('order-both', longFour),
      batch('order-bad-then-label', [{ ...pup('Bad First'), note: 1 }, ar({ from: ref('ghost'), to: k.lucky, type: 'OWNS' })]),
      batch('order-label-then-op', [pup('Bad Label', '9bad'), { op: 'nope', inputs: {} }]),
      batch('order-last-missing', [pup('Sound A'), pup('Sound B'), ce({ concept: k.beagle, fields: { description: 'x' } })]),
      // GB2's last sentence
      batch('no-inputs', [{ op: 'create-element' }]),
      // GB4
      batch('sna-delete', [pup('Before'), { op: 'delete-node', inputs: { node: k.rover } }]),
      batch('sna-spaced', [pup('Before'), { op: 'graph create-element', inputs: { concept: k.beagle, name: 'Spaced' } }]),
      batch('sna-missing', [pup('Before'), { inputs: { concept: k.beagle, name: 'Opless' } }]),
      batch('sna-number', [pup('Before'), { op: 5, inputs: {} }]),
      // GB12
      batch('bl-twice', [pup('Twin One', 'pup'), pup('Twin Two', 'pup')]),
      batch('bl-on-link', [ar({ from: k.rover, to: k.lucky, type: 'OWNS' }, 'link')]),
      batch('bl-digit', [pup('Nine', '9lives')]),
      batch('bl-long', [pup('Long Label', 'a'.repeat(65))]),
      batch('bl-empty', [pup('Empty Label', '')]),
      batch('bl-number', [pup('Number Label', 5)]),
      // GB13
      batch('ul-none', [pup('Lonely', 'lonely'), ar({ from: ref('ghost'), to: k.lucky, type: 'OWNS' })]),
      batch('ul-later', [ar({ from: ref('later'), to: k.lucky, type: 'OWNS' }), pup('Later', 'later')]),
      batch('ul-own', [ce({ concept: k.beagle, name: 'Selfish', set: ref('self'), fields: { description: 'x' } }, 'self')]),
      // GB14
      batch('ref-number', [ar({ from: { ref: 5 }, to: k.lucky, type: 'OWNS' })]),
      batch('ref-extra', [pup('Extra', 'extra'), ar({ from: k.rover, to: { ref: 'extra', x: 1 }, type: 'OWNS' })]),
      // GB17
      batch('ck-unknown', [pup('Before'), ce({ concept: k.beagle, name: 'Colour', fields: { description: 'x' }, color: 'red' })]),
      batch('ck-missing', [pup('Before'), ce({ concept: k.beagle, fields: { description: 'x' } })]),
      batch('ck-invalid', [pup('Before'), ar({ from: k.rover, to: k.lucky, type: 'has space' })]),
      // GB41 (review round 1): a typed value of the wrong type and a list of one, the bad step second
      batch('ty-name5', [pup('Before'), ce({ concept: k.beagle, name: 5, fields: { description: 'x' } })]),
      batch('ty-from-list', [pup('Before'), ar({ from: [k.rover], to: k.lucky, type: 'OWNS' })]),
      // GB43 (review round 1): the caller's text past the cut
      batch('cut-op', [pup('Before'), { op: LONG_OP, inputs: {} }]),
      batch('cut-op-object', [pup('Before'), { op: { kind: LONG_OP }, inputs: {} }]),
      batch('cut-as', [pup('Long As', LONG_AS)]),
      batch('cut-key', [pup('Before'), { ...pup('Keyed'), [LONG_KEY]: 1 }]),
      batch('cut-ref', [ar({ from: ref(LONG_AS), to: k.lucky, type: 'OWNS' })]),
      // GB20's last sentence, last: it writes
      batch('at-cap', [pup('Cap A'), pup('Cap B'), pup('Cap C')]),
    ], { preload: [pre] });
    return { a, file, before, k };
  })();
  return CAPS;
}

// ── PATCH ──
let PATCH = null;
function patchRun() {
  if (PATCH) return PATCH;
  PATCH = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-patch-');
    const before = S.readState(file);
    const pre = preloadFile(path.dirname(file), `const LONER = ${JSON.stringify(k.loner)};
const FIXED = Date.parse(${JSON.stringify(STILL)});
const Real = Date;
class Still extends Real {
  constructor(...a) { if (a.length) super(...a); else super(FIXED); }
  static now() { return FIXED; }
}
global.Date = Still;
const notFound = () => Object.assign(new Error('Unable to load NODE: deleted meanwhile (the suite\\'s preload)'), { code: 'Neo.ClientError.Statement.EntityNotFound' });
const I = require(path.join(ROOT, 'src/operations/inputs.js'));
// Review round 1 (GB7): each object the checker answered, so a writeStep call can say whether its inputs are one.
const answered = new WeakSet();
const checkInputs = I.checkInputs;
I.checkInputs = function wrappedCheck(...args) {
  const r = checkInputs.apply(this, args);
  if (r && r.ok && r.inputs && typeof r.inputs === 'object') answered.add(r.inputs);
  return r;
};
const W = require(path.join(ROOT, 'src/operations/write.js'));
const { findOperation } = require(path.join(ROOT, 'src/operations/index.js'));
if (typeof W.writeStep !== 'function') throw new Error('write.js exports no writeStep');
const calls = [];
globalThis.__opsRuns = globalThis.__opsRuns || {};
globalThis.__opsRuns.writeSteps = calls;
const ids = new WeakMap();
let next = 1;
const step = W.writeStep;
W.writeStep = async function wrapped(tx, op, inputs, context, at, ...rest) {
  if (!ids.has(tx)) ids.set(tx, next++);
  // GB51: the batch each call was given, if any; rest is passed on as it came.
  const given = rest[0] && typeof rest[0] === 'object' ? JSON.parse(JSON.stringify(rest[0])) : null;
  calls.push({ tx: ids.get(tx), group: op.group, name: op.name, loaded: findOperation(op.group, op.name) === op, checked: answered.has(inputs), inputs: JSON.parse(JSON.stringify(inputs)), at, batch: given });
  let t = tx;
  if (inputs && inputs.name === 'Entry Fails') {
    t = {
      read: (c, p) => tx.read(c, p),
      run: (c, p) => { if (/CREATE\\s*\\(\\w+:GraphChange/.test(String(c))) throw new Error('the change entry could not be written (the suite\\'s preload)'); return tx.run(c, p); },
    };
  }
  return step.call(this, t, op, inputs, context, at, ...rest);
};
const CE = require(path.join(ROOT, 'src/operations/catalog/graph/create-element.js'));
const ceApply = CE.apply;
let vanished = false;
CE.apply = async function (inputs, ctx) {
  if (inputs.name === 'Vanish Once' && !vanished) { vanished = true; throw notFound(); }
  if (inputs.name === 'Plain Throw') throw new Error('a plain failure (the suite\\'s preload)');
  return ceApply.call(this, inputs, ctx);
};
const AR = require(path.join(ROOT, 'src/operations/catalog/graph/add-relationship.js'));
const arApply = AR.apply;
AR.apply = async function (inputs, ctx) {
  if (inputs.to === LONER) throw notFound();
  return arApply.call(this, inputs, ctx);
};`);
    const pup = (name, as) => ce({ concept: k.beagle, name, fields: { description: 'x' } }, as);
    const a = runOn(file, [
      batch('p32', [pup('Once A'), pup('Once B'), pup('Vanish Once')]),
      batch('p33', [pup('Always A', 'a'), pup('Always B'), ar({ from: ref('a'), to: k.loner, type: 'OWNS' })]),
      batch('p34', [pup('Plain A'), pup('Plain Throw')]),
      batch('p35', [pup('Entry A'), pup('Entry Fails')]),
      batch('p7', [pup('Seven A', 'sa'), ce({ concept: k.pet, name: 'Seven B', fields: { description: 'x' } }, 'sb'), ar({ from: ref('sb'), to: ref('sa'), type: 'OWNS' }), ar({ from: ref('sa'), to: k.lucky, type: 'OWNS' })]),
      batch('p26', [pup('Still A'), pup('Still B'), pup('Still C')]),
      { id: 'p26-history', method: 'GET', url: '/api/tapestry/graph/history?limit=200', caller: 'owner' },
    ], { preload: [pre] });
    return { a, file, before, k };
  })();
  return PATCH;
}

// ── ROUND1 (review round 1) ──
let ROUND1 = null;
function round1Run() {
  if (ROUND1) return ROUND1;
  ROUND1 = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-round1-');
    const before = S.readState(file);
    const pre = preloadFile(path.dirname(file), `const core = require(require.resolve('neo4j-driver-core', { paths: [ROOT] }));
const { Neo4jError, isRetryableError } = core;
globalThis.__opsRuns = globalThis.__opsRuns || {};
const failed = [];
globalThis.__opsRuns.failedWork = failed;
// The seam's writeTransaction, run again as session.executeWrite runs its work again: while the error is one the
// driver's own isRetryableError takes, a few times. The harness sets the fake in after this preload, through the setter.
const seam = require(path.join(ROOT, 'src/operations/graph.js'));
let inner = seam.writeTransaction;
async function retrying(work) {
  for (let tries = 0; ; tries += 1) {
    try { return await inner(work); } catch (e) {
      failed.push({ neo4jError: e instanceof Neo4jError, retriable: isRetryableError(e), code: e && e.code, message: String(e && e.message) });
      if (tries < 3 && isRetryableError(e)) continue;
      throw e;
    }
  }
}
Object.defineProperty(seam, 'writeTransaction', { configurable: true, enumerable: true, get: () => retrying, set: (fn) => { inner = fn; } });
// GB51: the batch each writeStep call was given, by the step's name.
const W = require(path.join(ROOT, 'src/operations/write.js'));
const writeStep = W.writeStep;
const given = [];
globalThis.__opsRuns.batchesGiven = given;
W.writeStep = async function wrapped(tx, op, inputs, context, at, ...rest) {
  given.push({ name: inputs && inputs.name, batch: rest[0] && typeof rest[0] === 'object' ? JSON.parse(JSON.stringify(rest[0])) : null });
  return writeStep.call(this, tx, op, inputs, context, at, ...rest);
};
const CE = require(path.join(ROOT, 'src/operations/catalog/graph/create-element.js'));
const ceApply = CE.apply;
let deadlocked = false;
CE.apply = async function (inputs, ctx) {
  if (inputs.name === 'Deadlock Once' && !deadlocked) { deadlocked = true; throw new Neo4jError('a deadlock (the suite\\'s preload)', 'Neo.TransientError.Transaction.DeadlockDetected'); }
  if (inputs.name === 'Client Fails') throw new Neo4jError('a client error (the suite\\'s preload)', 'Neo.ClientError.Statement.ArgumentError');
  const out = await ceApply.call(this, inputs, ctx);
  if (inputs.name === 'Bad Key') return { ...out, data: { ...out.data, element: { ...out.data.element, tapestryKey: 'not-a-key' } } };
  if (inputs.name === 'No Key') { const data = { ...out.data }; delete data.element; return { ...out, data }; }
  if (inputs.name === 'Bad Change') return { ...out, changes: out.changes.map((c) => ({ ...c, change: 'Bad Name' })) };
  return out;
};`);
    const pup = (name, as) => ce({ concept: k.beagle, name, fields: { description: 'x' } }, as);
    const a = runOn(file, [
      batch('dl', [pup('Deadlock A'), pup('Deadlock Once')]),
      batch('nr', [pup('Client A'), pup('Client Fails')]),
      batch('bk', [pup('Bad Key', 'bk'), ar({ from: ref('bk'), to: k.lucky, type: 'OWNS' })]),
      batch('nk', [pup('No Key', 'nk')]),
      batch('bc', [pup('Change A'), pup('Bad Change')]),
    ], { preload: [pre] });
    return { a, file, before, k };
  })();
  return ROUND1;
}

// ── ACCESS (review round 1) ──
let ACCESS = null;
function accessRun() {
  if (ACCESS) return ACCESS;
  ACCESS = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-access-');
    const before = S.readState(file);
    const pre = preloadFile(path.dirname(file), `require(path.join(ROOT, 'src/operations/catalog/graph/add-relationship.js')).access = 'owner-only';`);
    const pup = (name, as) => ce({ concept: k.beagle, name, fields: { description: 'x' } }, as);
    const a = runOn(file, [
      batch('acc-link', [pup('Access A'), ar({ from: k.rover, to: k.lucky, type: 'OWNS' })]),
      batch('acc-element', [pup('Access B')]),
    ], { preload: [pre] });
    return { a, file, before, k };
  })();
  return ACCESS;
}

/** A refusal answer: its status, code and step; returns the body. */
function refusedWith(x, status, code, step) {
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code,
    `${x.id}: ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 500)}`);
  if (step === null) assert(!('step' in x.body), `${x.id}: no step; got ${show(x.body.step)}`);
  else if (step) assert(same(x.body.step, step), `${x.id}: step ${show(step)}; got ${show(x.body.step)}`);
  return x.body;
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

test('GB1: declared once: the loader, the list, the command\'s help and /docs; 401, 403 and 415 write nothing', async () => {
  needBatch();
  const { loadOperations } = require(INDEX);
  const { operations, problems } = loadOperations();
  assert(!problems.some((p) => p.file === 'graph/batch.js'), `the loader takes graph/batch.js with no problem; got ${show(problems)}`);
  const op = operations.find((o) => o.group === 'graph' && o.name === 'batch');
  assert(op, 'the loader registers graph batch');
  assert(op.kind === 'write' && op.access === 'owner-and-admins' && op.method === 'POST' && op.route === ROUTE && show(op.repeatKey) === show(['steps']),
    `a write for the owner and admins, POST ${ROUTE}, safe to repeat by steps; got ${show({ kind: op.kind, access: op.access, method: op.method, route: op.route, repeatKey: op.repeatKey })}`);
  assert(op.result.schema && op.result.schema.properties && op.result.schema.properties.change, 'its result declares change');
  assert(typeof op.declaration.apply === 'function' && op.declaration.run === undefined, 'it has apply and no run');
  const { a } = await main();
  const listed = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'batch');
  assert(listed && listed.route === ROUTE, `the list shows it to an admin; got ${show(listed && listed.route)}`);
  const help = a.cmd('gb1-help');
  assert(help.code === 0 && /--steps/.test(help.stdout) && /step-not-allowed/.test(help.stdout) && /invalid-fields/.test(help.stdout) && /undeclared-type/.test(help.stdout),
    `tapestry graph batch --help prints its input and its refusals, the steps' among them; got ${help.code} ${help.stdout.slice(0, 400)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('batch-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
  const r = await refRun();
  const [v, s, t] = ['visitor', 'stranger', 'text'].map((id) => r.a.req(id));
  assert(v.status === 401 && s.status === 403 && t.status === 415, `401, 403 and 415; got ${v.status} ${s.status} ${t.status}`);
  assert(!named(S.readState(r.file), 'Visitor Pup').length, 'none of them made anything');
});

test('GB2: the same three steps given four ways, and through the command two ways, answer alike step for step', async () => {
  const typed = await mainOk('gb2-typed');
  const { a } = await main();
  assert(typed.steps.length === 3 && show(typed.steps.map((s) => s.data.outcome)) === show(['already-exists', 'already-exists', 'already-there']),
    `the three steps repeat BASE's rover, lucky and their OWNS link; got ${show(typed.steps.map((s) => s.data.outcome))}`);
  for (const id of ['gb2-text-list', 'gb2-text-each']) {
    const d = await mainOk(id);
    assert(same(d.steps, typed.steps) && same(d.labels, typed.labels) && same(d.counts, typed.counts), `${id} answers as the typed list does; got ${show(d).slice(0, 600)}`);
  }
  const mixed = await mainOk('gb2-mixed');
  assert(mixed.steps.length === 4 && same(mixed.steps.slice(0, 3), typed.steps) && same(mixed.steps[3].data, typed.steps[2].data) && mixed.steps[3].index === 3,
    `a typed step, a step's text and a text holding a list of two: four steps, the first three as before and the fourth as the third; got ${show(mixed.steps).slice(0, 600)}`);
  for (const id of ['gb2-cli-list', 'gb2-cli-each']) {
    const c = a.cmd(id);
    const body = cliBody(c);
    assert(c.code === 0 && body && body.success && same(body.data.steps, typed.steps) && same(body.data.labels, typed.labels),
      `the command's ${id} answers as the route does; got ${c.code} ${String(c.stdout).slice(0, 500)} ${String(c.stderr).slice(0, 300)}`);
  }
  const { a: caps } = await capsRun();
  refusedWith(caps.req('no-inputs'), 400, 'missing-input', { index: 0, op: 'create-element', as: null });
  assert(caps.req('no-inputs').body.input === 'concept', `the checker names the first input missing; got ${show(caps.req('no-inputs').body)}`);
});

test('GB3: the table of kinds: create-element, add-relationship, remove-relationship (ADR tapestry-explorer-change/0002), update-node and update-concept (ADR graph-operations-first-slice/0136 Amendment 1), create-concept and link-set (ADR graph-operations-first-slice/0140), each a loaded graph write with apply and the batch\'s access', () => {
  needBatch();
  const B = need(HELPERS, 'ADR 0079 Implementation notes');
  const { findOperation } = require(INDEX);
  const kinds = Object.keys(B.KINDS || {}).sort();
  assert(show(kinds) === show(['add-relationship', 'create-concept', 'create-element', 'link-set', 'remove-relationship', 'update-concept', 'update-node']), `the kinds; got ${show(kinds)}`);
  const me = findOperation('graph', 'batch');
  for (const kind of kinds) {
    const op = findOperation('graph', kind);
    assert(op && op.group === 'graph' && typeof op.declaration.apply === 'function' && op.access === me.access, `${kind} is a loaded graph write through the write path, for whom the batch is for; got ${show(op && { access: op.access })}`);
    const text = fs.readFileSync(path.join(ROOT, 'src/operations/catalog', op.file), 'utf8');
    assert(!/afterAnswer/.test(text), `${kind} leaves no work for after the answer`);
  }
  assert(typeof B.KINDS['create-element'].made === 'function' && !B.KINDS['add-relationship'].made && !B.KINDS['remove-relationship'].made, 'create-element reads the node it makes; add-relationship and remove-relationship make none');
});

test('GB4: any other op is refused step-not-allowed (400), naming every kind; nothing written', async () => {
  needBatch();
  const { a } = await capsRun();
  for (const [id, op] of [['sna-delete', 'delete-node'], ['sna-spaced', 'graph create-element'], ['sna-missing', null], ['sna-number', null]]) {
    const b = refusedWith(a.req(id), 400, 'step-not-allowed', { index: 1, op, as: null });
    assert(b.input === 'steps' && /create-element/.test(b.error) && /add-relationship/.test(b.error) && /remove-relationship/.test(b.error), `${id}: input steps, every kind named; got ${show(b)}`);
  }
});

test('GB5: a step answers and writes what the single call does, but for keys, addresses and times', async () => {
  const solo = await mainOk('gb5-solo');
  const link = await mainOk('gb5-link');
  const { a: sa, file: sfile } = await singles();
  const { file } = await main();
  const one = solo.steps[0].data;
  const alone = sa.req('s-solo').body.data;
  const bk = one.element.tapestryKey;
  const sk = alone.element.tapestryKey;
  // The step's entry holds batch, which the single's lacks (GB27, GB47); the rest is alike.
  const noBatch = (d) => (d && d.change ? { ...d, change: Object.fromEntries(Object.entries(d.change).filter(([f]) => f !== 'batch')) } : d);
  assert(same(scrubbed(noBatch(one), { [bk]: 'new' }), scrubbed(alone, { [sk]: 'new' })), `create-element's data alike; batch ${show(one).slice(0, 500)} single ${show(alone).slice(0, 500)}`);
  const fb = footprint(S.readState(file), bk, new Set([bk]));
  const fs1 = footprint(S.readState(sfile), sk, new Set([sk]));
  assert(fb && same(fb, fs1), `the same node, tags and links; batch ${show(fb).slice(0, 600)} single ${show(fs1).slice(0, 600)}`);
  const l1 = link.steps[0].data;
  const l2 = sa.req('s-link').body.data;
  assert(same(scrubbed(noBatch(l1), {}), scrubbed(l2, {})), `add-relationship's data alike; batch ${show(l1)} single ${show(l2)}`);
  const owns = (s) => S.relsOf(s, 'OWNS').filter((r) => r.from === l1.relationship.from && r.to === l1.relationship.to).length;
  assert(owns(S.readState(file)) === 1 && owns(S.readState(sfile)) === 1, 'one OWNS link from lucky to rover on each copy');
});

test('GB6: writeStep is write.js\'s and attempt calls it; batch.js and _batch.js hold no Cypher and call no rule or step helper', () => {
  needBatch();
  const W = require(WRITE);
  assert(typeof W.writeStep === 'function', 'write.js exports writeStep');
  const wtext = fs.readFileSync(WRITE, 'utf8');
  const attempt = (wtext.match(/async function attempt\([\s\S]*?\n}\n/) || [''])[0];
  assert(/writeStep\(/.test(attempt), `attempt calls writeStep; got ${show(attempt.slice(0, 400))}`);
  const both = [BATCH, HELPERS].map((f) => fs.readFileSync(f, 'utf8'));
  for (const [i, text] of both.entries()) {
    const file = path.basename([BATCH, HELPERS][i]);
    const strings = text.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || [];
    const cypher = strings.filter((s) => /\b(MATCH|MERGE|CREATE|DETACH|DELETE|RETURN|UNWIND|REMOVE|OPTIONAL)\b/.test(s));
    assert(!cypher.length, `${file} holds no Cypher in a string; got ${show(cypher)}`);
    const requires = (text.match(/require\(\s*['"`][^'"`]+['"`]\s*\)/g) || []);
    assert(!requires.some((r) => /rules|_elements|_sets|_schemas|_fields/.test(r)), `${file} requires no rule and no step helper; got ${show(requires)}`);
    assert(!/\.violations\(|findRule/.test(text), `${file} calls no guard`);
  }
  assert(both.some((t) => /writeStep\(/.test(t)) && both.some((t) => /checkInputs\(/.test(t)), 'between them they call writeStep and checkInputs');
});

test('GB7: writeStep runs each step, in order, with the loaded operation, the inputs its checker returned and the batch\'s one transaction', async () => {
  needBatch();
  const { a, k } = await patchRun();
  const x = a.req('p7');
  assert(x.status === 200, `p7 answers 200; got ${x.status} ${show(x.body).slice(0, 400)}`);
  const runs = a.runs.writeSteps || [];
  const first = runs.find((c) => c.inputs && c.inputs.name === 'Seven A');
  assert(first, `writeStep was called for Seven A; got ${show(runs).slice(0, 400)}`);
  const mine = runs.filter((c) => c.tx === first.tx);
  const L = x.body.data.labels;
  const want = [
    // The checker fills in each default: create-element's tolerate is false (story dlist-watchlist #6).
    ['create-element', { concept: k.beagle, name: 'Seven A', fields: { description: 'x' }, tolerate: false }],
    ['create-element', { concept: k.pet, name: 'Seven B', fields: { description: 'x' }, tolerate: false }],
    ['add-relationship', { from: L.sb, to: L.sa, type: 'OWNS' }],
    ['add-relationship', { from: L.sa, to: k.lucky, type: 'OWNS' }],
  ];
  assert(mine.length === 4, `four calls in the batch's one transaction; got ${show(mine)}`);
  mine.forEach((c, i) => {
    assert(c.group === 'graph' && c.name === want[i][0] && c.loaded === true && same(c.inputs, want[i][1]), `call ${i}: ${want[i][0]}, the loaded operation, inputs ${show(want[i][1])}; got ${show(c)}`);
    // Review round 1, finding 4: the very object the step's checker answered in pass 2, not the inputs before it.
    assert(c.checked === true, `call ${i}: its inputs are the object the checker answered; got ${show(c)}`);
  });
});

test('GB8: a step sees the steps before it: a type declared in step 0 takes a relationship in step 1', async () => {
  needBatch();
  const { a } = await main();
  refusedWith(a.req('gb8-alone'), 409, 'undeclared-type', { index: 0, op: 'add-relationship', as: null });
  const d = await mainOk('gb8');
  assert(d.steps[0].data.outcome === 'created' && d.steps[1].data.outcome === 'added', `the type is declared, then a relationship of it added; got ${show(d.steps.map((s) => s.data.outcome))}`);
});

test('GB9: labels name what earlier steps made, in from and to; a reference in set reaches create-element as a key', async () => {
  const d = await mainOk('gb9');
  const [pippin, ann, link] = d.steps.map((s) => s.data);
  assert(pippin.outcome === 'created' && ann.outcome === 'created' && link.outcome === 'added', `made, made, added; got ${show(d.steps.map((s) => s.data.outcome))}`);
  assert(same(d.labels, { pippin: pippin.element.tapestryKey, ann: ann.element.tapestryKey }), `labels give both keys; got ${show(d.labels)}`);
  assert(link.relationship.from === ann.element.tapestryKey && link.relationship.to === pippin.element.tapestryKey && link.relationship.type === 'OWNS', `the link runs from Ann to Pippin; got ${show(link.relationship)}`);
  const { file } = await main();
  assert(S.relsOf(S.readState(file), 'OWNS').some((r) => r.from === d.labels.ann && r.to === d.labels.pippin), 'the graph holds it');
  const { a } = await refRun();
  const b = refusedWith(a.req('r-setref'), 409, 'not-a-set', { index: 1, op: 'create-element', as: null });
  assert(b.input === 'set', `create-element refused the key as a set, naming set; got ${show(b)}`);
});

test('GB10: keyInputsOf reads the inputs that take a tapestryKey from the declarations, and nothing else', () => {
  needBatch();
  const B = need(HELPERS, 'ADR 0079 Implementation notes');
  const { findOperation } = require(INDEX);
  const N = require(path.join(ROOT, 'src/operations/catalog/graph/_nodes.js'));
  assert(show(B.keyInputsOf(findOperation('graph', 'create-element'))) === show(['concept', 'set']), `create-element: concept and set; got ${show(B.keyInputsOf(findOperation('graph', 'create-element')))}`);
  assert(show(B.keyInputsOf(findOperation('graph', 'add-relationship'))) === show(['from', 'to']), `add-relationship: from and to; got ${show(B.keyInputsOf(findOperation('graph', 'add-relationship')))}`);
  const fake = { inputs: { a: { schema: { type: 'string', pattern: N.KEY_PATTERN } }, b: { schema: { type: 'string' } }, c: { schema: { type: 'string', pattern: '^x$' } } } };
  assert(show(B.keyInputsOf(fake)) === show(['a']), `only an input whose pattern is KEY_PATTERN; got ${show(B.keyInputsOf(fake))}`);
});

test('GB11: an object with a ref key in fields is the caller\'s data, stored as given', async () => {
  const d = await mainOk('gb11');
  const key = d.steps[1].data.element.tapestryKey;
  const json = C.json(S.readState((await main()).file), key) || {};
  const sections = Object.entries(json).filter(([k2]) => k2 !== 'word').map(([, v]) => v);
  assert(sections.some((s) => s && s.ref === 'rover'), `the element's section holds ref: "rover", not a key; got ${show(json)}`);
});

test('GB12: bad-label (400): a label twice, on a step that makes no node, or of the wrong form; nothing written', async () => {
  needBatch();
  const { a } = await capsRun();
  for (const [id, step] of [['bl-twice', { index: 1, op: 'create-element', as: 'pup' }], ['bl-on-link', { index: 0, op: 'add-relationship', as: 'link' }],
    ['bl-digit', { index: 0, op: 'create-element', as: '9lives' }], ['bl-long', { index: 0, op: 'create-element', as: 'a'.repeat(65) }],
    ['bl-empty', { index: 0, op: 'create-element', as: '' }], ['bl-number', { index: 0, op: 'create-element', as: null }]]) {
    const b = refusedWith(a.req(id), 400, 'bad-label', step);
    assert(b.input === 'steps', `${id} names steps; got ${show(b)}`);
  }
});

test('GB13: unknown-label (400): a label no step has, a later step\'s, and the step\'s own; nothing written', async () => {
  needBatch();
  const { a } = await capsRun();
  for (const [id, step] of [['ul-none', { index: 1, op: 'add-relationship', as: null }], ['ul-later', { index: 0, op: 'add-relationship', as: null }], ['ul-own', { index: 0, op: 'create-element', as: 'self' }]]) {
    const b = refusedWith(a.req(id), 400, 'unknown-label', step);
    assert(b.input === 'steps', `${id} names steps; got ${show(b)}`);
  }
});

test('GB14: a ref of any other shape in a key input is the step\'s checker\'s invalid-input, naming the input', async () => {
  needBatch();
  const { a } = await capsRun();
  assert(refusedWith(a.req('ref-number'), 400, 'invalid-input', { index: 0, op: 'add-relationship', as: null }).input === 'from', 'ref-number names from');
  assert(refusedWith(a.req('ref-extra'), 400, 'invalid-input', { index: 1, op: 'add-relationship', as: null }).input === 'to', 'ref-extra names to');
});

/** A step's refusal, as a batch says it: its own words, then that no step was kept (ADR graph-operations-first-slice/0140 Amendment 1). */
const kept = (words) => `${words} The whole batch was refused, and no step of it was kept.`;

test('GB15: a refused step\'s answer, held whole: the step\'s own refusal plus step; nothing of any step kept', async () => {
  needBatch();
  const { a, file, before } = await refRun();
  const { a: sa } = await singles();
  const x = a.req('gb15');
  const want = { success: false, error: kept(sa.req('s-gb15').body.error), code: 'undeclared-type', rule: 'relationship-type-allowed', step: { index: 2, op: 'add-relationship', as: null } };
  assert(x.status === 409 && same(x.body, want), `exactly ${show(want)}; got ${x.status} ${show(x.body)}`);
  const after = S.readState(file);
  assert(!named(after, 'Refused Rover').length && !named(after, 'Refused Ann').length && entryNodes(after).length === entryNodes(before).length, 'no Rover, no Ann, no entry');
});

test('GB16: each refusal a step can meet in its guards or apply is the single call\'s, plus step; nothing written', async () => {
  needBatch();
  const { a, k } = await refRun();
  const { a: sa } = await singles();
  for (const [id, name] of refusedSteps(k)) {
    const x = a.req(`r-${id}`);
    const s = sa.req(`s-${id}`);
    const code = CODE_OF[id] || id;
    assert(s.body.code === code, `the single call is refused ${code}; got ${s.status} ${show(s.body).slice(0, 300)}`);
    refusedWith(x, s.status, code, { index: 1, op: name, as: null });
    for (const f of ['error', 'rule', 'input']) assert(same(x.body[f], f === 'error' ? kept(s.body[f]) : s.body[f]), `${id}: ${f} as the single call's; batch ${show(x.body[f])}, single ${show(s.body[f])}`);
  }
  const { a: ni } = await niRun();
  const n = ni.req('ni-batch');
  const ns = ni.req('ni-single');
  assert(ns.body.code === 'not-installed', `the single call with no assistant key is not-installed; got ${show(ns.body)}`);
  refusedWith(n, ns.status, 'not-installed', { index: 0, op: 'create-element', as: null });
  assert(n.body.error === kept(ns.body.error), `the words; batch ${show(n.body.error)}, single ${show(ns.body.error)}`);
  const { a: en, before, file } = await enumRun();
  const e = en.req('en-batch');
  const es = en.req('en-single');
  assert(es.body.code === 'value-not-allowed', `the single call is value-not-allowed; got ${show(es.body).slice(0, 300)}`);
  refusedWith(e, es.status, 'value-not-allowed', { index: 1, op: 'create-element', as: null });
  for (const f of ['error', 'rule', 'input']) assert(same(e.body[f], f === 'error' ? kept(es.body[f]) : es.body[f]), `value-not-allowed's ${f} as the single call's`);
  const after = S.readState(file);
  assert(same(graphPart(after), graphPart(before)), 'ENUM wrote nothing');
});

test('GB17: the step\'s checker refuses it as the single call\'s checker does, with step', async () => {
  needBatch();
  const { a } = await capsRun();
  const { a: sa } = await singles();
  for (const [id, code, op, input] of [['ck-unknown', 'unknown-input', 'create-element', 'color'], ['ck-missing', 'missing-input', 'create-element', 'name'], ['ck-invalid', 'invalid-input', 'add-relationship', 'type']]) {
    const b = refusedWith(a.req(id), 400, code, { index: 1, op, as: null });
    const s = sa.req(`s-${id}`).body;
    assert(b.input === input && b.error === s.error && s.code === code, `${id}: input ${input} and the single call's words; batch ${show(b)}, single ${show(s)}`);
  }
});

test('GB18: the batch lists every code the step kinds and their rules list, at the step\'s status, and each code once', async () => {
  needBatch();
  const { a } = await main();
  const ops = (a.req('list').body.data || {}).operations || [];
  const of = (name) => ops.find((o) => o.group === 'graph' && o.name === name);
  const mine = of('batch').refusals;
  const codes = mine.map((r) => r.code);
  assert(new Set(codes).size === codes.length, `no code twice; got ${show(codes)}`);
  for (const kind of ['create-element', 'add-relationship', 'remove-relationship']) {
    for (const r of of(kind).refusals) {
      const m = mine.find((x) => x.code === r.code);
      assert(m && m.status === r.status, `${kind}'s ${r.code} (${r.status}) is the batch's at the same status; got ${show(m)}`);
    }
  }
  for (const [code, status] of [['step-not-allowed', 400], ['bad-steps', 400], ['bad-label', 400], ['unknown-label', 400], ['too-many-steps', 413], ['steps-too-large', 413]]) {
    assert(mine.some((r) => r.code === code && r.status === status), `its own ${code} (${status})`);
  }
  const shared = mine.find((r) => r.code === 'unknown-node');
  assert(shared && /create-element/.test(shared.when) && /add-relationship/.test(shared.when) && /remove-relationship/.test(shared.when), `a shared code's when names each operation that gives it; got ${show(shared)}`);
});

test('GB19: steps-too-large (413), with the cap shrunk: one character over is refused, giving the cap and the size; at the cap is not', async () => {
  needBatch();
  const B = need(HELPERS, 'ADR 0079 Decision 2');
  assert(B.MAX_CHARS === 5000000 && B.MAX_STEPS === 500, `the caps as the ADR sets them; got ${show({ MAX_CHARS: B.MAX_CHARS, MAX_STEPS: B.MAX_STEPS })}`);
  const { a } = await capsRun();
  const b = refusedWith(a.req('too-large'), 413, 'steps-too-large', null);
  assert(b.input === 'steps' && b.error.includes((CAP_CHARS).toLocaleString('en-US')) && b.error.includes((CAP_CHARS + 1).toLocaleString('en-US')), `input steps, the cap and the size in the words; got ${show(b)}`);
  assert(a.req('at-chars').body.code === 'bad-steps', `at the cap, the size passes and the text is read; got ${show(a.req('at-chars').body)}`);
});

test('GB20: too-many-steps (413): one past the cap, typed and as one text; a list at the cap passes', async () => {
  needBatch();
  const { a } = await capsRun();
  for (const id of ['over-typed', 'over-text']) {
    const b = refusedWith(a.req(id), 413, 'too-many-steps', null);
    assert(b.input === 'steps' && b.error.includes(String(CAP_STEPS)) && b.error.includes(String(CAP_STEPS + 1)), `${id}: the cap and the count in the words; got ${show(b)}`);
  }
  const x = a.req('at-cap');
  assert(x.status === 200 && x.body.data.counts.steps === CAP_STEPS, `a list at the cap is made; got ${x.status} ${show(x.body).slice(0, 300)}`);
});

test('GB21: bad-steps (400): text that doesn\'t parse, a number, an empty list, a stray key, inputs that are a list (Amendment 1: a typed 5 or [] is the schema\'s)', async () => {
  needBatch();
  const { a } = await capsRun();
  for (const id of ['bs-parse', 'bs-number-text', 'bs-empty-text']) assert(refusedWith(a.req(id), 400, 'bad-steps').input === 'steps', `${id} names steps`);
  refusedWith(a.req('bs-key'), 400, 'bad-steps', { index: 1, op: 'create-element', as: null });
  refusedWith(a.req('bs-inputs-list'), 400, 'bad-steps', { index: 0, op: 'create-element', as: null });
  for (const id of ['bs-entry5', 'bs-empty-typed']) {
    const b = refusedWith(a.req(id), 400, 'invalid-input', null);
    assert(b.input === 'steps', `${id}: the input's own schema refuses it, naming steps; got ${show(b)}`);
  }
});

test('GB22: the order: size, then the list, then the count, then step by step; every step is checked before any runs', async () => {
  needBatch();
  const { a } = await capsRun();
  refusedWith(a.req('order-both'), 413, 'steps-too-large');
  refusedWith(a.req('order-bad-then-label'), 400, 'bad-steps', { index: 0, op: 'create-element', as: null });
  refusedWith(a.req('order-label-then-op'), 400, 'bad-label', { index: 0, op: 'create-element', as: '9bad' });
  assert(refusedWith(a.req('order-last-missing'), 400, 'missing-input', { index: 2, op: 'create-element', as: null }).input === 'name', 'the last step names name');
});

test('GB23: the batch\'s own refusals and the checkers\' open no statement, and write nothing', async () => {
  needBatch();
  const { a, file, before } = await capsRun();
  const after = S.readState(file);
  const tx = transactions(after.log);
  assert(tx.length >= 2 && tx[tx.length - 1].end === 'commit', `the run's last transaction, at-cap's, commits; got ${show(tx.map((t) => t.end))}`);
  const refused = tx.slice(0, -1);
  assert(refused.every((t) => t.end === 'rollback' && !t.entries.length), `each refused batch's transaction rolled back with no statement; got ${show(refused.map((t) => ({ end: t.end, n: t.entries.length, first: t.entries[0] })).filter((t) => t.n)).slice(0, 600)}`);
  const made = after.nodes.filter((n) => !before.nodes.some((m) => m.eid === n.eid));
  const names = made.filter((n) => n.labels.includes('ListItem')).map((n) => n.props.name).sort();
  assert(show(names) === show(['Cap A', 'Cap B', 'Cap C']), `only at-cap's elements are new; got ${show(names)}`);
  assert(before.nodes.every((n) => after.nodes.some((m) => m.eid === n.eid && same(m.props, n.props))), 'every node before is as it was');
  assert(entryNodes(after).length === entryNodes(before).length + 3, 'three entries, at-cap\'s');
  assert(a.req('at-cap').status === 200, 'at-cap was made');
});

test('GB24: each step records the entry its single call would, and the batch none of its own', async () => {
  const d = await mainOk('gb9');
  const { after, a, file, before } = await main();
  const { a: sa, a2, pippin, ann } = await singles();
  const hist = after.req('history');
  assert(hist.status === 200, `history answers; got ${hist.status}`);
  const entries = hist.body.data.entries;
  const mine = d.steps.map((s) => entries.find((e) => e.id === s.data.change.id));
  assert(mine.every(Boolean), 'history holds each step\'s entry');
  mine.forEach((e, i) => assert(same(e, d.steps[i].data.change), `entry ${i} is the change in its step's data; history ${show(e)}, step ${show(d.steps[i].data.change)}`));
  assert(show(mine.map((e) => e.operation)) === show(['graph create-element', 'graph create-element', 'graph add-relationship']), `the operations; got ${show(mine.map((e) => e.operation))}`);
  const map = { [d.labels.pippin]: 'pippin', [d.labels.ann]: 'ann' };
  const smap = { [pippin]: 'pippin', [ann]: 'ann' };
  const singleChanges = [sa.req('s-pippin'), sa.req('s-ann'), a2.req('s-owns')].map((x) => x.body.data.change.changes);
  mine.forEach((e, i) => assert(same(scrubbed(e.changes, map), scrubbed(singleChanges[i], smap)), `entry ${i}'s changes are the single call's, keys apart; batch ${show(e.changes).slice(0, 400)}, single ${show(singleChanges[i]).slice(0, 400)}`));
  assert(d.change === null, 'the batch\'s change is null');
  const s = S.readState(file);
  assert(!entryNodes(s).some((n) => n.props.operation === 'graph batch'), 'no entry is the batch\'s');
  let made = 0;
  for (const q of Object.values(a.requests)) if (q.status === 200 && q.body && q.body.data && Array.isArray(q.body.data.steps)) made += changesOf(q.body);
  for (const c of Object.values(a.cli)) { const b = cliBody(c); if (b && b.success && Array.isArray(b.data.steps)) made += changesOf(b); }
  assert(entryNodes(s).length === entryNodes(before).length + made, `MAIN's entries are its steps' changes, no more; ${entryNodes(before).length} before, ${made} changes, ${entryNodes(s).length} after`);
});

test('GB25: by: an admin\'s batch records the admin on every entry, the command\'s records local', async () => {
  const d = await mainOk('gb25-admin');
  assert(d.steps.length === 3 && d.steps.every((s) => s.data.change && same(s.data.change.by, { role: 'admin', pubkey: ADMIN })), `every entry is the admin's; got ${show(d.steps.map((s) => s.data.change && s.data.change.by))}`);
  const { a } = await main();
  const c = cliBody(a.cmd('gb25-cli'));
  assert(c && c.success && c.data.steps[0].data.change && same(c.data.steps[0].data.change.by, { role: 'local', pubkey: null }), `the command's is local; got ${show(c).slice(0, 400)}`);
  const g = await mainOk('gb9');
  assert(g.steps.every((s) => same(s.data.change.by, { role: 'owner', pubkey: OWNER })), 'the owner\'s are the owner\'s');
});

test('GB26: with the clock held still, the entries\' at rise by one millisecond a step, and history lists them last step first', async () => {
  needBatch();
  const { a } = await patchRun();
  const x = a.req('p26');
  assert(x.status === 200, `p26 answers 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const ats = x.body.data.steps.map((s) => s.data.change.at);
  const t = Date.parse(STILL);
  assert(show(ats) === show([0, 1, 2].map((n) => new Date(t + n).toISOString())), `at: the still time, then one and two milliseconds later; got ${show(ats)}`);
  const ids = x.body.data.steps.map((s) => s.data.change.id);
  const listed = a.req('p26-history').body.data.entries.map((e) => e.id).filter((id) => ids.includes(id));
  assert(show(listed) === show([...ids].reverse()), `history lists them newest first: the last step's first; got ${show(listed)}, ids ${show(ids)}`);
});

test('GB27: an entry a step records holds the single call\'s fields and batch, and no other; stored, batchId and batchIndex', async () => {
  const d = await mainOk('gb9');
  const { a: sa, a2 } = await singles();
  const singlesOf = [sa.req('s-pippin'), sa.req('s-ann'), a2.req('s-owns')].map((x) => x.body.data.change);
  d.steps.forEach((s, i) => {
    const extra = Object.keys(s.data.change).filter((f) => !(f in singlesOf[i]));
    assert(show(extra) === show(['batch']), `step ${i}'s entry has batch and no other field of its own (the owner's ruling 1); got ${show(extra)}`);
    const missing = Object.keys(singlesOf[i]).filter((f) => !(f in s.data.change));
    assert(!missing.length, `step ${i}'s entry lacks none of the single's fields; got ${show(missing)}`);
  });
  const { file } = await main();
  const { file: sfile } = await singles();
  const propsOf = (f, id) => Object.keys((S.readState(f).nodes.find((n) => n.props.tapestryKey === id) || { props: {} }).props).sort();
  d.steps.forEach((s, i) => assert(show(propsOf(file, s.data.change.id)) === show([...propsOf(sfile, singlesOf[i].id), 'batchId', 'batchIndex'].sort()),
    `the stored entry ${i} has the single's properties, batchId and batchIndex; got ${show(propsOf(file, s.data.change.id))}`));
});

test('GB28: the answer validates against the declared result, and its parts add up', async () => {
  const d = await mainOk('gb9');
  const { a } = await main();
  const op = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'batch');
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const validate = new Ajv({ allErrors: true, strict: false }).compile(op.result.schema);
  for (const id of ['gb9', 'gb29', 'gb30', 'gb11', 'gb2-typed']) {
    const data = (await mainOk(id));
    assert(validate(data), `${id} validates; got ${show(validate.errors)}`);
    assert(data.steps.every((s, i) => s.index === i && typeof s.op === 'string' && 'as' in s && s.data), `${id}: each step { index, op, as, data } in order`);
    const changed = data.steps.filter((s) => s.data.change).length;
    assert(same(data.counts, { steps: data.steps.length, changed, unchanged: data.steps.length - changed }), `${id}: counts add up; got ${show(data.counts)}`);
  }
  assert(d.steps[2].as === null && same(Object.keys(d.labels).sort(), ['ann', 'pippin']), 'as is null with no label; labels hold the labels given and no other');
});

test('GB29: the same batch again changes nothing, records nothing and gives the same labels', async () => {
  const first = await mainOk('gb9');
  const d = await mainOk('gb29');
  assert(show(d.steps.map((s) => s.data.outcome)) === show(['already-exists', 'already-exists', 'already-there']), `already-exists, already-exists, already-there; got ${show(d.steps.map((s) => s.data.outcome))}`);
  assert(same(d.labels, first.labels) && d.steps[0].data.element.tapestryKey === first.labels.pippin, `the same labels; got ${show(d.labels)}`);
  assert(d.counts.changed === 0 && d.steps.every((s) => s.data.change === null), 'nothing recorded');
});

test('GB30: one batch naming an element twice answers created then already-exists, both labels naming one key', async () => {
  const d = await mainOk('gb30');
  assert(d.steps[0].data.outcome === 'created' && d.steps[1].data.outcome === 'already-exists', `created, already-exists; got ${show(d.steps.map((s) => s.data.outcome))}`);
  assert(d.labels.first === d.labels.second && d.labels.first === d.steps[0].data.element.tapestryKey, `one key; got ${show(d.labels)}`);
});

test('GB31: a repeat with a field changed answers already-exists, naming the field in differs', async () => {
  const first = await mainOk('gb9');
  const d = await mainOk('gb31');
  const s0 = d.steps[0].data;
  assert(s0.outcome === 'already-exists' && s0.element.tapestryKey === first.labels.pippin && s0.differs.some((x) => x.input === 'fields.description'), `already-exists, differs naming fields.description; got ${show(s0).slice(0, 400)}`);
});

test('GB32: EntityNotFound once, from the third step\'s apply: one clean run, each element and entry once', async () => {
  needBatch();
  const { a, file, before } = await patchRun();
  const x = a.req('p32');
  assert(x.status === 200 && show(x.body.data.steps.map((s) => s.data.outcome)) === show(['created', 'created', 'created']), `the answer of one clean run; got ${x.status} ${show(x.body).slice(0, 400)}`);
  const s = S.readState(file);
  for (const n of ['Once A', 'Once B', 'Vanish Once']) assert(named(s, n).length === 1, `${n} once; got ${named(s, n).length}`);
  const ids = x.body.data.steps.map((st) => st.data.change.id);
  assert(ids.every((id) => entryNodes(s).filter((n) => n.props.tapestryKey === id).length === 1), 'each entry once');
  const tx = transactions(s.log);
  assert(tx[0] && tx[0].end === 'rollback' && /Unable to load/.test(tx[0].error) && tx[1] && tx[1].end === 'commit', `one transaction rolled back, then one committed; got ${show(tx.slice(0, 2).map((t) => ({ end: t.end, error: t.error })))}`);
  assert(entryNodes(before).length < entryNodes(s).length, 'entries were added');
});

test('GB33: EntityNotFound at the same step both times: 500 failed, naming step 2 and add-relationship; nothing written', async () => {
  needBatch();
  const { a, file } = await patchRun();
  const x = a.req('p33');
  assert(x.status === 500 && x.body.code === 'failed' && /step 2/.test(x.body.error) && /add-relationship/.test(x.body.error), `500 failed, the step named; got ${x.status} ${show(x.body)}`);
  const s = S.readState(file);
  assert(!named(s, 'Always A').length && !named(s, 'Always B').length, 'nothing written');
  const tx = transactions(s.log);
  assert(tx[2] && tx[2].end === 'rollback' && tx[3] && tx[3].end === 'rollback', `two transactions, both rolled back; got ${show(tx.map((t) => t.end))}`);
});

test('GB34: any other throw from a step isn\'t tried again: one transaction, 500, the step named, nothing written', async () => {
  needBatch();
  const { a, file } = await patchRun();
  const x = a.req('p34');
  assert(x.status === 500 && x.body.code === 'failed' && /step 1/.test(x.body.error) && /create-element/.test(x.body.error) && /a plain failure/.test(x.body.error), `500 failed, the step and its words; got ${x.status} ${show(x.body)}`);
  const s = S.readState(file);
  assert(!named(s, 'Plain A').length, 'nothing written');
  const tx = transactions(s.log);
  assert(tx[4] && tx[4].end === 'rollback' && /a plain failure/.test(tx[4].error) && tx[5] && !/a plain failure/.test(String(tx[5].error)), `one transaction for it; got ${show(tx.map((t) => ({ end: t.end, error: t.error })))}`);
});

test('GB35: a throw from the change entry\'s write for the last step keeps no step', async () => {
  needBatch();
  const { a, file } = await patchRun();
  const x = a.req('p35');
  assert(x.status === 500 && x.body.code === 'failed' && /step 1/.test(x.body.error), `500 failed, step 1 named; got ${x.status} ${show(x.body)}`);
  const s = S.readState(file);
  assert(!named(s, 'Entry A').length && !named(s, 'Entry Fails').length, 'no step kept');
  const tx = transactions(s.log);
  assert(show(tx.map((t) => t.end)) === show(['rollback', 'commit', 'rollback', 'rollback', 'rollback', 'rollback', 'commit', 'commit']),
    `PATCH's transactions in order: p32 twice, p33 twice, p34, p35, p7, p26; got ${show(tx.map((t) => t.end))}`);
});

test('GB36: the single writes\' suites and the write path\'s are left as they were by this story\'s commits', () => {
  const r = spawnSync('git', ['log', '--format=%s', `${BRANCH_BASE}..HEAD`, '--', 'test/operations/write-path.test.js', 'test/operations/graph/create-element.test.js', 'test/operations/graph/add-relationship.test.js'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`could not read the history after ${BRANCH_BASE.slice(0, 9)} (a full history is needed): ${String(r.stderr).split('\n')[0]}`);
  const mine = r.stdout.split('\n').filter((l) => /^story 79\b/i.test(l));
  assert(!mine.length, `no commit of this story changes them; got ${show(mine)}`);
});

test('GB37: step is on a batch\'s refusal only, and only of its shape', async () => {
  const { refusal } = require(REFUSAL);
  const good = refusal('x-code', 'words', { step: { index: 2, op: 'create-element', as: null } });
  assert(same(good.extra.step, { index: 2, op: 'create-element', as: null }), `kept; got ${show(good.extra)}`);
  assert(same(refusal('x-code', 'w', { step: { index: 0, op: null, as: 'pup' } }).extra.step, { index: 0, op: null, as: 'pup' }), 'an op of null is kept (Amendment 2)');
  for (const bad of [{ index: -1, op: 'x', as: null }, { index: 1.5, op: 'x', as: null }, { index: '1', op: 'x', as: null }, { index: 1, op: 5, as: null }, { index: 1, op: 'x', as: 5 }, { index: 1, op: 'x' }, null, 'step', []]) {
    assert(!('step' in refusal('x-code', 'w', { step: bad }).extra), `a step of the wrong shape is dropped: ${show(bad)}`);
  }
  const { a: sa } = await singles();
  assert(!('step' in sa.req('s-invalid-fields').body), `a single call's refusal has no step; got ${show(sa.req('s-invalid-fields').body)}`);
});

test('GB38: the words, and the catalog\'s row', () => {
  needBatch();
  const B = need(HELPERS, 'ADR 0079 Implementation notes');
  const d = require(BATCH);
  const text = d.description || '';
  for (const part of ['create-element', 'add-relationship', '`as`', '`ref`', '`step`', B.MAX_STEPS.toLocaleString('en-US'), B.MAX_CHARS.toLocaleString('en-US'), '--steps "$(cat steps.json)"', 'one `--steps` for each step', 'change entry']) {
    assert(text.includes(part), `the description says ${show(part)}`);
  }
  assert(/refus/.test(text) && /nothing/.test(text), 'it says one refused step refuses all and writes nothing');
  const all = JSON.stringify({ summary: d.summary, description: d.description, inputs: d.inputs, result: d.result });
  assert(!/\b[A-Z]\d+\.\d+\b/.test(all) && !/\bP-\d+\b/.test(all), 'no task id in the words');
  const cat = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const writes = cat.findIndex((l) => /^## 2\. Graph writes/.test(l));
  const nextSection = cat.findIndex((l, i) => i > writes && /^## /.test(l));
  const row = cat.slice(writes, nextSection).find((l) => l.startsWith('| `batch` |')) || '';
  assert(row && /Built: `POST \/api\/tapestry\/graph\/batch`/.test(row), `a row for batch under Graph writes, built at its route; got ${show(row.slice(-200))}`);
});

// ── review round 1 ──

test('GB39: a step\'s failure is the error it threw: its class, code and retriable kept, the step named at the front of its words', () => {
  needBatch();
  const B = need(HELPERS, 'ADR 0079 Decision 6');
  const { Neo4jError, isRetryableError } = require(require.resolve('neo4j-driver-core', { paths: [ROOT] }));
  const step = { index: 2, op: 'add-relationship', as: null };
  const deadlock = new Neo4jError('Deadlock found while trying to lock', 'Neo.TransientError.Transaction.DeadlockDetected');
  assert(isRetryableError(deadlock), 'the driver retries a deadlock');
  const out = B.onStep(deadlock, step);
  assert(out === deadlock, `the same object is thrown on; got ${show(out && { name: out.name, message: out.message })}`);
  assert(out instanceof Neo4jError && isRetryableError(out) && out.retriable === true && out.code === 'Neo.TransientError.Transaction.DeadlockDetected',
    `still a retriable Neo4jError with its code; got ${show({ name: out.name, code: out.code, retriable: out.retriable })}`);
  assert(out.message === 'step 2 (add-relationship): Deadlock found while trying to lock', `the step at the front of its words; got ${show(out.message)}`);
  const client = new Neo4jError('Bad argument', 'Neo.ClientError.Statement.ArgumentError');
  const c = B.onStep(client, step);
  assert(c === client && !isRetryableError(c) && /^step 2 \(add-relationship\): Bad argument$/.test(c.message), `a client error stays itself and unretried; got ${show({ message: c.message, retriable: c.retriable })}`);
  const gone = Object.assign(new Error('Unable to load NODE'), { code: 'Neo.ClientError.Statement.EntityNotFound' });
  assert(B.onStep(gone, step) === gone && gone.code === 'Neo.ClientError.Statement.EntityNotFound', 'a plain error with a code is the same error, its code kept');
  const odd = B.onStep('not an error', step);
  assert(odd instanceof Error && odd.message === 'step 2 (add-relationship): not an error', `a throw that is no Error becomes one naming the step; got ${show(odd && odd.message)}`);
  const r = B.onStep(require(REFUSAL).refusal('undeclared-type', 'words', { rule: 'relationship-type-allowed' }), step);
  assert(r.code === 'undeclared-type' && same(r.extra.step, step) && r.extra.rule === 'relationship-type-allowed', 'a refusal is still the step\'s, with step');
});

test('GB40: a step\'s transient error runs the whole batch again, as the driver does, and it succeeds; a client error answers 500, the step named, run once', async () => {
  needBatch();
  const { a, file } = await round1Run();
  const fails = a.runs.failedWork || [];
  const x = a.req('dl');
  assert(x.status === 200 && show(x.body.data.steps.map((st) => st.data.outcome)) === show(['created', 'created']), `the batch run again succeeds; got ${x.status} ${show(x.body).slice(0, 400)}`);
  const s = S.readState(file);
  for (const n of ['Deadlock A', 'Deadlock Once']) assert(named(s, n).length === 1, `${n} once; got ${named(s, n).length}`);
  const dl = fails.filter((f) => /a deadlock/.test(f.message));
  assert(dl.length === 1 && dl[0].neo4jError && dl[0].retriable && dl[0].code === 'Neo.TransientError.Transaction.DeadlockDetected' && /^step 1 \(create-element\): a deadlock/.test(dl[0].message),
    `the deadlock left the batch's work as a retriable Neo4jError naming step 1, once; got ${show(dl)}`);
  const nr = a.req('nr');
  assert(nr.status === 500 && nr.body.code === 'failed' && /step 1 \(create-element\): a client error/.test(nr.body.error), `500 failed, the step named; got ${nr.status} ${show(nr.body)}`);
  const cl = fails.filter((f) => /a client error/.test(f.message));
  assert(cl.length === 1 && cl[0].neo4jError && !cl[0].retriable && cl[0].code === 'Neo.ClientError.Statement.ArgumentError', `run once, still the client error; got ${show(cl)}`);
  assert(!named(s, 'Client A').length && !named(s, 'Client Fails').length, 'nothing of the failed batch written');
});

test('GB41: a step is checked as a JSON body, as the single call\'s route checks it: name 5 and a from of one key in a list are invalid-input', async () => {
  needBatch();
  const { a } = await capsRun();
  const { a: sa } = await singles();
  for (const [id, op, input] of [['ty-name5', 'create-element', 'name'], ['ty-from-list', 'add-relationship', 'from']]) {
    const b = refusedWith(a.req(id), 400, 'invalid-input', { index: 1, op, as: null });
    const s1 = sa.req(`s-${id}`);
    assert(s1.status === 400 && s1.body.code === 'invalid-input' && s1.body.input === input, `the single call refuses it; got ${s1.status} ${show(s1.body)}`);
    assert(b.input === input && b.error === s1.body.error, `${id}: input ${input} and the single call's words; batch ${show(b)}, single ${show(s1.body)}`);
  }
  // GB23 holds that each of these opened no statement; here, that nothing of them was made.
  const after = S.readState((await capsRun()).file);
  assert(!named(after, '5').length && !named(after, 'Before').length, 'nothing written');
});

test('GB42: pass 2 checks each step again once its references are keys: a made key that is no key is invalid-input, with step; nothing written', async () => {
  needBatch();
  const { a, file } = await round1Run();
  const { a: sa } = await singles();
  const b = refusedWith(a.req('bk'), 400, 'invalid-input', { index: 1, op: 'add-relationship', as: null });
  assert(b.input === 'from' && b.error === kept(sa.req('s-bk').body.error), `from, with the single call's words; batch ${show(b)}, single ${show(sa.req('s-bk').body)}`);
  assert(!named(S.readState(file), 'Bad Key').length, 'nothing written');
});

test('GB43: a refusal gives an op, a label, a key or a reference the caller sent cut to 80 characters', async () => {
  needBatch();
  const { a } = await capsRun();
  const cut = (t) => `${t.slice(0, CUT)}…`;
  const op = refusedWith(a.req('cut-op'), 400, 'step-not-allowed', { index: 1, op: cut(LONG_OP), as: null });
  assert(op.error.includes(JSON.stringify(cut(LONG_OP))) && !op.error.includes(LONG_OP.slice(0, CUT + 1)) && op.error.length < 300, `the op cut in the words; got ${show(op.error)}`);
  const obj = refusedWith(a.req('cut-op-object'), 400, 'step-not-allowed', { index: 1, op: null, as: null });
  assert(obj.error.length < 300, `an op that is no text, cut as JSON text; got ${show(obj.error)}`);
  const as = refusedWith(a.req('cut-as'), 400, 'bad-label', { index: 0, op: 'create-element', as: cut(LONG_AS) });
  assert(as.error.includes(JSON.stringify(cut(LONG_AS))) && as.error.length < 300, `the label cut in the words; got ${show(as.error)}`);
  const key = refusedWith(a.req('cut-key'), 400, 'bad-steps', { index: 1, op: 'create-element', as: null });
  assert(key.error.includes(JSON.stringify(cut(LONG_KEY))) && key.error.length < 300, `the stray key cut in the words; got ${show(key.error)}`);
  const r = refusedWith(a.req('cut-ref'), 400, 'unknown-label', { index: 0, op: 'add-relationship', as: null });
  assert(r.error.includes(JSON.stringify(cut(LONG_AS))) && r.error.length < 300, `the reference's label cut in the words; got ${show(r.error)}`);
  assert(/80 characters/.test(require(BATCH).description), 'the description says so');
});

test('GB44: stepRefusals throws on one code at two statuses, naming it; a labelled step that answers no key fails, the step named, nothing written', async () => {
  needBatch();
  const B = need(HELPERS, 'ADR 0079 Decision 1');
  const kind = (status, when) => ({ declaration: { refusals: [{ code: 'x-shared', status, when }] }, made: null });
  let threw = null;
  try { B.stepRefusals({ one: kind(400, 'one'), two: kind(409, 'two') }); } catch (e) { threw = e; }
  assert(threw && /x-shared/.test(threw.message) && /400/.test(threw.message) && /409/.test(threw.message), `two statuses for one code throw, naming it; got ${show(threw && threw.message)}`);
  const merged = B.stepRefusals({ one: kind(400, 'when one'), two: kind(400, 'when two') });
  assert(merged.length === 1 && merged[0].status === 400 && /one/.test(merged[0].when) && /two/.test(merged[0].when), `one status: one entry naming both; got ${show(merged)}`);
  assert(same(B.stepRefusals(), B.stepRefusals(B.KINDS)), 'with no table, the kinds\'');
  const { a, file } = await round1Run();
  const x = a.req('nk');
  assert(x.status === 500 && x.body.code === 'failed' && /step 0 \(create-element\)/.test(x.body.error) && /no key/.test(x.body.error) && /nk/.test(x.body.error), `500 failed, step 0 and its label named; got ${x.status} ${show(x.body)}`);
  assert(!named(S.readState(file), 'No Key').length, 'nothing written');
});

test('GB45: a step kind whose loaded access isn\'t the batch\'s fails any batch with a step of it, naming both; nothing written', async () => {
  needBatch();
  const { a, file } = await accessRun();
  const x = a.req('acc-link');
  assert(x.status === 500 && x.body.code === 'failed' && /step 1 \(add-relationship\)/.test(x.body.error) && /owner-only/.test(x.body.error) && /owner-and-admins/.test(x.body.error),
    `500 failed, the step and both accesses named; got ${x.status} ${show(x.body)}`);
  const s = S.readState(file);
  assert(!named(s, 'Access A').length, 'nothing written');
  const y = a.req('acc-element');
  assert(y.status === 200 && named(s, 'Access B').length === 1, `a batch with no step of that kind still runs; got ${y.status} ${show(y.body).slice(0, 300)}`);
});

test('GB46: a step whose apply answers a change name that isn\'t kebab-case fails, the step named; nothing written (the review\'s Left 1)', async () => {
  needBatch();
  const { a, file } = await round1Run();
  const x = a.req('bc');
  assert(x.status === 500 && x.body.code === 'failed' && /step 1 \(create-element\)/.test(x.body.error) && /kebab-case/.test(x.body.error), `500 failed, the step named; got ${x.status} ${show(x.body)}`);
  const s = S.readState(file);
  assert(!named(s, 'Change A').length && !named(s, 'Bad Change').length, 'nothing written');
});

// ── the owner's rulings (2026-12-10) ──

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

test('GB47: each entry a batch records holds batch: { id, index }, one id for the whole batch and the step\'s index; history answers it alike', async () => {
  const d = await mainOk('gb9');
  const admin = await mainOk('gb25-admin');
  const b = d.steps.map((s) => s.data.change.batch);
  assert(b.every((x) => x && typeof x.id === 'string' && UUID.test(x.id)), `each step's entry holds batch with a UUID id; got ${show(b)}`);
  assert(new Set(b.map((x) => x.id)).size === 1, `one id across the batch's entries; got ${show(b.map((x) => x.id))}`);
  assert(show(b.map((x) => x.index)) === show([0, 1, 2]), `each index is its step's; got ${show(b.map((x) => x.index))}`);
  assert(b.every((x) => same(Object.keys(x).sort(), ['id', 'index'])), `batch holds id and index and nothing else; got ${show(b)}`);
  const other = admin.steps.map((s) => s.data.change.batch);
  assert(other.every((x) => x && x.id === other[0].id) && other[0].id !== b[0].id, `another batch has an id of its own; got ${show(other)} beside ${show(b[0])}`);
  const { after } = await main();
  const entries = after.req('history').body.data.entries;
  for (const s of [...d.steps, ...admin.steps]) {
    const e = entries.find((x) => x.id === s.data.change.id);
    assert(e && same(e.batch, s.data.change.batch), `history answers batch as the write did; history ${show(e && e.batch)}, step ${show(s.data.change.batch)}`);
  }
});

test('GB48: a step that recorded nothing leaves no entry, and the steps that did keep their own index', async () => {
  const d = await mainOk('gb48');
  assert(d.steps[0].data.outcome === 'already-exists' && d.steps[0].data.change === null, `step 0 is a repeat and records nothing; got ${show(d.steps[0].data).slice(0, 300)}`);
  const c = d.steps[1].data.change;
  assert(d.steps[1].data.outcome === 'created' && c && c.batch && c.batch.index === 1 && UUID.test(c.batch.id), `step 1's entry says index 1; got ${show(c && c.batch)}`);
  const twice = await mainOk('gb30');
  assert(twice.steps[0].data.change.batch.index === 0 && twice.steps[1].data.change === null, `gb30: index 0, then no entry; got ${show(twice.steps.map((s) => s.data.change && s.data.change.batch))}`);
});

test('GB49: an entry a single call records holds no batch key, in the write\'s answer and in graph history', async () => {
  const { a: sa, a2 } = await singles();
  const singlesOf = [sa.req('s-pippin'), sa.req('s-ann'), sa.req('s-solo'), sa.req('s-link'), a2.req('s-owns')].map((x) => x.body.data.change);
  assert(singlesOf.every((c) => c && !('batch' in c)), `no single's entry has a batch key; got ${show(singlesOf.map((c) => c && Object.keys(c)))}`);
  const h = a2.req('s-history');
  assert(h.status === 200, `history answers; got ${h.status} ${show(h.body).slice(0, 300)}`);
  const listed = h.body.data.entries.filter((e) => singlesOf.some((c) => c.id === e.id));
  assert(listed.length === singlesOf.length && listed.every((e) => !('batch' in e)), `history lists them with no batch key; got ${show(listed.map((e) => Object.keys(e)))}`);
});

test('GB50: the stored entry holds batchId as text and batchIndex as an integer, no nested map; a single\'s holds neither', async () => {
  const d = await mainOk('gb9');
  const { file } = await main();
  const s = S.readState(file);
  const plain = (v) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || isStoredInt(v)
    || (Array.isArray(v) && v.every((x) => typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean' || isStoredInt(x)));
  d.steps.forEach((st, i) => {
    const n = s.nodes.find((x) => x.props.tapestryKey === st.data.change.id);
    assert(n, `entry ${i} is stored`);
    assert(n.props.batchId === st.data.change.batch.id, `batchId is the batch's id; got ${show(n.props.batchId)}`);
    assert(isStoredInt(n.props.batchIndex) && n.props.batchIndex.$int === String(i), `batchIndex is the integer ${i}, not a float; got ${show(n.props.batchIndex)}`);
    assert(!('batch' in n.props), 'no batch property: Neo4j holds no nested map');
    const bad = Object.entries(n.props).filter(([, v]) => !plain(v)).map(([k]) => k);
    assert(!bad.length, `every property is a value Neo4j holds; got ${show(bad)}`);
  });
  const { a: sa, file: sfile } = await singles();
  const one = S.readState(sfile).nodes.find((x) => x.props.tapestryKey === sa.req('s-pippin').body.data.change.id);
  assert(one && !('batchId' in one.props) && !('batchIndex' in one.props), `a single's stored entry has neither; got ${show(one && Object.keys(one.props))}`);
});

test('GB51: a batch run again, after EntityNotFound or a transient error, makes a new id; only the last run\'s entries survive', async () => {
  needBatch();
  const check = (label, given, names, answer, file) => {
    const first = given.filter((g) => g.name === names[0]);
    assert(first.length === 2 && first.every((g) => g.batch && UUID.test(g.batch.id)), `${label}: ${names[0]} ran twice, each with a batch; got ${show(first)}`);
    assert(first[0].batch.id !== first[1].batch.id, `${label}: the run again made a new id; got ${show(first.map((g) => g.batch.id))}`);
    const runs = [first[0].batch.id, first[1].batch.id];
    const all = given.filter((g) => names.includes(g.name));
    assert(all.every((g) => runs.includes(g.batch.id)), `${label}: each call is one of the two runs'; got ${show(all)}`);
    const ids = answer.steps.map((st) => st.data.change.batch.id);
    assert(ids.every((id) => id === runs[1]), `${label}: the answer's entries hold the last run's id; got ${show(ids)}, runs ${show(runs)}`);
    const stored = entryNodes(S.readState(file)).map((n) => n.props.batchId);
    assert(!stored.includes(runs[0]) && stored.filter((id) => id === runs[1]).length === names.length, `${label}: only the last run's entries are stored; got ${show(stored.filter((id) => runs.includes(id)))}`);
  };
  const p = await patchRun();
  const x = p.a.req('p32');
  assert(x.status === 200, `p32 answers 200; got ${x.status}`);
  check('EntityNotFound', (p.a.runs.writeSteps || []).map((c) => ({ name: c.inputs && c.inputs.name, batch: c.batch })), ['Once A', 'Once B', 'Vanish Once'], x.body.data, p.file);
  const r = await round1Run();
  const y = r.a.req('dl');
  assert(y.status === 200, `dl answers 200; got ${y.status}`);
  check('a deadlock', r.a.runs.batchesGiven || [], ['Deadlock A', 'Deadlock Once'], y.body.data, r.file);
});

// ── NI and ENUM ──
let NI = null;
function niRun() {
  if (NI) return NI;
  NI = (async () => {
    const { k } = await base();
    const file = await copyOfBase('batch-ni-');
    const body = { concept: k.beagle, name: 'Keyless', fields: { description: 'x' } };
    const a = runOn(file, [batch('ni-batch', [ce(body)]), single('ni-single', 'create-element', body)], {
      env: (dir) => { const env = S.childEnv(dir); delete env.TA_PUBKEY; return env; },
    });
    return { a, file };
  })();
  return NI;
}
let ENUM = null;
function enumRun() {
  if (ENUM) return ENUM;
  ENUM = (async () => {
    const ctx = await EG.prepareLinked('batch-enumerated');
    const { file, c } = ctx;
    const before = S.readState(file);
    const bad = { concept: c.bot, name: 'Bad Name', fields: { description: 'Bad Name, a bot', project: 'Infinite Harness' } };
    const a = runOn(file, [
      batch('en-batch', [ce({ concept: c.project, name: 'Batch Project', fields: { description: 'would be made' } }), ce(bad)]),
      single('en-single', 'create-element', bad),
    ]);
    return { a, before, file };
  })();
  return ENUM;
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
