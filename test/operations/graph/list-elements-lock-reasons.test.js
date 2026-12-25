'use strict';
/**
 * graph list-elements, each set's lock reasons: story concept-sets-workspace #2's addition to the read, in a suite of
 * its own (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.md
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0002-list-elements-lock-reasons.md (Decisions 1–9, Amendment 1)
 *   Plan:  engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/moveElementGraph.js's seed for test/helpers/graphFake.js, the seed
 * list-element-moves' and move-element's suites run on, with the installed-firmware list the harness gives it there and
 * the owner's firmware safety switch set in a settings file of each run's own. The operations themselves are the
 * oracle: story 1's dry-run take-out, move-element and list-element-moves. To the seed, fresh() adds five memberships
 * no operation would make, each a refusal that comes first in its operation's order (ADR Decisions 2 and 3):
 *   heldCard      a node labelled Set with no address, under beagle's superset, holding toCommon: not-a-set
 *   heldTag       a tag node, an element of beagle's superset: tag-node
 *   beaglePS      beagle's Properties Set, labelled Set and put under beagle's superset, holding toContext:
 *                 properties-set for a move, nothing for a take-out
 *   pet           pet's concept header, an element of beagle's superset: a take-out takes it, a move never does
 *   propertyNode  the property node, an element of beagle's superset: made-elsewhere
 *
 *   LR1 the declaration: each set's removeRefused and moveRefused, required, nullable, with ADR Decision 1's codes; the
 *       result's addRefused, nullable and not required; the description names all three and the safety switch; /docs
 *       carries them
 *   LR2 the hand answers, each first checked against the operations (a guard that passes today): a take-out's
 *       author-claim by a z (AC1's example, an element in two concepts) and by an n, last-concept, firmware-membership,
 *       not-a-set, tag-node, made-elsewhere for a node and for a concept, reserved-key; a move's properties-set,
 *       made-elsewhere for a header the take-out takes, firmware-membership where the take-out says last-concept
 *   LR3 every row of beagle's, pet's, json-data-type's, word's and the concept-header concept's listings agrees with the
 *       operations: a take-out reason is the dry run's refusal, no reason is no refusal of those codes; a move reason is
 *       list-element-moves' answer for that node and set; a set's listing gives the reasons its concept's listing gives;
 *       for commonSet, which beagle and word reach, a refusal of the concept itself (reserved-key) only when each concept
 *       gives it, and otherwise what each concept that doesn't refuse it gives (review round 1, finding 2)
 *   LR4 safety off: no row says firmware-membership, firmware's rows say what comes next, and every other reason is
 *       the same; the dry runs with safety off agree
 *   LR5 addRefused: null for beagle, reserved-key for word and graphContext, made-elsewhere for the concept-header and
 *       set concepts, no-superset for a header with no superset, each what add-to-concept refuses; none for a set's
 *       listing, nor without sets
 *   LR6 in bulk: a page of 1 and a page of 200 read the same number of statements, at most 8 more than without sets
 *       for a concept (one for the sets, 8 for the reasons is 9), at most 10 for a set one concept reaches, at most 12
 *       for commonSet, which two reach, at most 3 for an empty page; every statement a read; the page of 200 has every
 *       reason
 *   LR7 nothing else changes: without sets, today's answer; with sets, the same rows, order, counts and cursor, each
 *       set exactly { tapestryKey, name, removeRefused, moveRefused }; the same reasons from the owner as from
 *       everyone, and paged as in one page
 *   LR8 the catalog's §1 row and the skill's list-elements line name the three fields and the ADR; the command prints
 *       the route's body; every answer validates against the declared result
 *   LR9 one place for the checks (ADR Decision 7): _locks.js holds them, list-element-moves takes its claim check
 *       from there, and the three writes point at it
 *   LR10 the installed-firmware record, in the seed's concepts and in the seeded graph's: each listing's reasons are the
 *       operations' refusals, safety on and off
 *   LR11 the record in the seeded graph as it stands: graph's superset listed by set says what graph's own listing says
 *   LR12 the record in one concept only, each concept in turn: last-concept from both listings and from the take-out
 *
 * Left out of LR3: unkeyedN, whose n tag has no tapestryKey, which a take-out can't take out until lifecycle migrate
 * runs (a 500, not a refusal), as list-element-moves' suite leaves it out.
 *
 * EXPECTED at Test Design: LR1–LR9 fail, each on what list-elements doesn't give yet (removeRefused, moveRefused,
 * addRefused), the documents that don't name them, and the missing _locks.js. Every guard on the operations passes.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const ME = require('../../helpers/moveElementGraph');
const MG = require('../../helpers/membershipGraph');
const PSG = require('../../helpers/propertiesSetGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-elements, lock reasons (concept-sets-workspace #2)');

const ROUTE = '/api/tapestry/graph/list-elements';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-elements.js');
const LOCKS = path.join(ROOT, 'src/operations/catalog/graph/_locks.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR concept-sets-workspace/0002';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const SET_KEYS = ['moveRefused', 'name', 'removeRefused', 'tapestryKey'];
const PLAIN_KEYS = ['concept', 'cursor', 'direct', 'elements', 'kept', 'leftOut', 'pov', 'set'];

// ADR Decision 1 (and Amendment 1, item 2), in each operation's order.
const REMOVE_CODES = ['tag-node', 'made-elsewhere', 'reserved-key', 'not-a-set', 'last-concept', 'firmware-membership', 'firmware-record', 'author-claim'];
const MOVE_CODES = ['tag-node', 'made-elsewhere', 'not-a-set', 'properties-set', 'firmware-membership', 'firmware-record', 'author-claim'];
const ADD_CODES = ['reserved-key', 'no-superset', 'made-elsewhere'];

const same = (a, b) => show(a) === show(b);
const sortedCodes = (list) => [...list].map((x) => (x === null ? 'null' : String(x))).sort();

/* ───────────────────────── the graph ───────────────────────── */

/** The seed, with the five memberships of the header; also wordSuperset and chSuperset by name. */
async function fresh(mutate = null) {
  const seed = await ME.seedMoveElement();
  const s = seed.state;
  const k = seed.keys;
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels, props: { tapestryKey: crypto.randomUUID(), ...props } }; s.nodes.push(n); return n; };
  const link = (a, type, b) => s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} });
  const N = (key) => C.node(s, key);
  const beagleSup = N(k.beagleSuperset);

  const card = add(['Set', 'TapestryNode'], { name: 'a held card set' });
  link(beagleSup, 'IS_A_SUPERSET_OF', card);
  link(card, 'HAS_ELEMENT', N(k.toCommon));
  k.heldCard = card.props.tapestryKey;

  const tag = add(['NostrEventTag', 'TapestryNode'], { uuid: 'held-tag', type: 't', value: 'held' });
  link(beagleSup, 'HAS_ELEMENT', tag);
  k.heldTag = tag.props.tapestryKey;

  const psKey = PSG.propertiesSetsOf(s, k.beagle)[0];
  const ps = N(psKey);
  if (!ps.labels.includes('Set')) ps.labels.push('Set');
  link(beagleSup, 'IS_A_SUPERSET_OF', ps);
  link(ps, 'HAS_ELEMENT', N(k.toContext));
  k.beaglePS = psKey;

  link(beagleSup, 'HAS_ELEMENT', N(k.pet));
  link(beagleSup, 'HAS_ELEMENT', N(k.propertyNode));

  k.wordSuperset = k.supersets.word;
  k.chSuperset = k.supersets['concept-header'];
  if (mutate) mutate(s, k, { add, link, N });
  const file = seed.file(tmp('list-elements-lock-reasons-'));
  return { file, k, seed };
}

/** A settings file of the run's own: the admin, and the owner's firmware safety switch. */
function settingsFile(mode) {
  const f = path.join(tmp('list-elements-lock-reasons-settings-'), 'settings.json');
  fs.writeFileSync(f, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }, null, 2) + '\n');
  return f;
}
/** One harness run over the file, safety on or off. */
function runOn(file, requests, { mode = 'on', cli = [], spy = false } = {}) {
  const dir = path.dirname(file);
  const env = S.childEnv(dir);
  env.TAPESTRY_SETTINGS_PATH = settingsFile(mode);
  return S.answered(S.runHarness({ spy, firmwareList: MG.firmwareListOf(S.readState(file)), scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir, env }));
}

/**
 * What a request costs a harness run, in dry runs' worth. list-element-moves tries every set the node could go to, so
 * one call took about 0.8 s on this suite's graph locally (65 took 52 s); a dry run, a move or a listing about 0.05 s.
 */
const costOf = (r) => (r.url.startsWith('/api/tapestry/graph/list-element-moves') ? 16 : 1);
/**
 * Read-only requests over the file in runs of at most `budget` (by costOf), read back as one answer. Each run then
 * takes about 8 s locally, well inside the harness's 100-second limit on CI's runners, which ran this suite about 2.3
 * times slower. Only for requests that change nothing: each run sees the same graph. A request no run answered names
 * every run that stopped, and why.
 */
function runReads(file, requests, { mode = 'on', budget = 160 } = {}) {
  const parts = [];
  let part = [];
  let spent = 0;
  for (const r of requests) {
    if (part.length && spent + costOf(r) > budget) { parts.push(part); part = []; spent = 0; }
    part.push(r);
    spent += costOf(r);
  }
  if (part.length) parts.push(part);
  const answers = parts.map((p) => runOn(file, p, { mode }));
  const req = (id) => {
    const a = answers.find((x) => Object.prototype.hasOwnProperty.call(x.requests, id));
    if (a) return a.req(id);
    const stopped = answers.map((x, i) => (x.error ? `run ${i + 1} of ${answers.length} stopped: ${x.error}` : null)).filter(Boolean);
    throw new Error(`request ${id} never ran${stopped.length ? `; ${stopped.join('; ')}` : ''}`);
  };
  return { req };
}

const q = (params) => {
  const u = new URLSearchParams();
  for (const [key, v] of Object.entries(params)) if (v !== undefined) u.set(key, String(v));
  return `${ROUTE}?${u.toString()}`;
};
const le = (id, params) => ({ id, method: 'GET', url: q(params), caller: 'owner' });
const rm = (id, node, concept, set) => ({ id, method: 'POST', url: '/api/tapestry/graph/remove-from-concept', caller: 'owner', body: { node, concept, set, dryRun: true } });
const mv = (id, node, from, to) => ({ id, method: 'POST', url: '/api/tapestry/graph/move-element', caller: 'owner', body: { node, from, to } });
const lem = (id, node) => ({ id, method: 'GET', url: `/api/tapestry/graph/list-element-moves?node=${node}`, caller: 'owner' });
const addTo = (id, node, concept) => ({ id, method: 'POST', url: '/api/tapestry/graph/add-to-concept', caller: 'owner', body: { node, concept } });

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.elements), `${id} answers { elements, … }; got ${show(d).slice(0, 600)}`);
  return d;
}
/** What an operation's call answered: its outcome, or "<status> <code>" for a refusal. */
function said(x) {
  if (x.status === 200) return (x.body && x.body.data && x.body.data.outcome) || 'answered';
  return `${x.status} ${x.body && x.body.code}`;
}
const codeOf = (x) => (x.status === 200 ? null : (x.body && x.body.code) || `status ${x.status}`);
/** list-element-moves' answer for a node and a set of a concept: its top-level refusal, the row's, or undefined. */
function lemSays(x, concept, set) {
  const d = x.status === 200 && x.body && x.body.data;
  if (!d) return undefined;
  if (d.refused) return d.refused;
  const c = (d.concepts || []).find((y) => y.concept === concept);
  const row = c && c.moves.find((m) => m.from === set);
  return row ? row.refused : undefined;
}

/* ───────────────────────── the hand answers ───────────────────────── */

/**
 * [listing, element, set, removeRefused, moveRefused], safety on. The keys are fresh()'s and the seed's names. A move
 * reason other than null is tried into TO[set], a set that keeps the node's concepts (ADR Decision 3).
 */
const HAND = [
  ['beagle', 'filer', 'beagleSuperset', 'last-concept', null],
  ['beagle', 'setItem', 'showBeagles', null, null],
  ['beagle', 'peerItem', 'beagleSuperset', 'author-claim', null],
  ['beagle', 'peerInSet', 'showBeagles', 'author-claim', 'author-claim'],
  ['beagle', 'peerInSet', 'beagleSuperset', 'last-concept', null],
  ['beagle', 'toCommon', 'heldCard', 'not-a-set', 'not-a-set'],
  ['beagle', 'heldTag', 'beagleSuperset', 'tag-node', 'tag-node'],
  ['beagle', 'toContext', 'beaglePS', null, 'properties-set'],
  ['beagle', 'pet', 'beagleSuperset', 'last-concept', 'made-elsewhere'],
  ['beagle', 'propertyNode', 'beagleSuperset', 'made-elsewhere', 'made-elsewhere'],
  ['jdt', 'fwInteger', 'numericTypes', 'firmware-membership', 'firmware-membership'],
  ['jdt', 'fwInteger', 'jsonDataTypeSuperset', 'last-concept', 'firmware-membership'],
  ['jdt', 'fwNumber', 'jsonDataTypeSuperset', 'firmware-membership', 'firmware-membership'],
  ['jdt', 'fwString', 'numericPets', 'last-concept', null],
  ['pet', 'fwNumber', 'petSuperset', null, null],
  ['pet', 'peerShared', 'sharedSet', 'last-concept', null],
  ['word', 'inCommon', 'commonSet', 'reserved-key', null],
  ['word', 'wordOnly', 'wordSuperset', 'reserved-key', null],
  ['ch', 'conceptHeader', 'chSuperset', 'made-elsewhere', 'made-elsewhere'],
];
/** With safety off, the rows that change (ADR Decision 5); every other row of HAND is the same. */
const HAND_OFF = [
  ['jdt', 'fwInteger', 'numericTypes', null, null],
  ['jdt', 'fwInteger', 'jsonDataTypeSuperset', 'last-concept', null],
  ['jdt', 'fwNumber', 'jsonDataTypeSuperset', null, null],
];
const TO = {
  beagleSuperset: 'showBeagles', showBeagles: 'beagleSuperset', heldCard: 'showBeagles', beaglePS: 'showBeagles',
  jsonDataTypeSuperset: 'numericTypes', numericTypes: 'jsonDataTypeSuperset', chSuperset: 'beagleSuperset',
};
const LISTINGS = ['beagle', 'pet', 'jdt', 'word', 'ch'];
/** The concepts whose class thread reaches commonSet: beagle's and word's. */
const CS_CONCEPTS = (k) => [k.beagle, k.word];
const conceptsOf = (k) => ({ beagle: k.beagle, pet: k.pet, jdt: k.jsonDataType, word: k.word, ch: k.conceptHeader });

/* ───────────────────────── reading an answer ───────────────────────── */

/** Each (element, set) of a listing, keyed `element|set`, with the reasons as given (undefined when absent). */
function rowsOf(d, { skip = [] } = {}) {
  const out = new Map();
  for (const e of d.elements) {
    if (skip.includes(e.tapestryKey)) continue;
    for (const s of e.sets || []) {
      if (typeof s.tapestryKey !== 'string') continue;
      out.set(`${e.tapestryKey}|${s.tapestryKey}`, { element: e.tapestryKey, set: s.tapestryKey, removeRefused: s.removeRefused, moveRefused: s.moveRefused, keys: Object.keys(s).sort() });
    }
  }
  return out;
}
/**
 * The reasons of every set, in one shape for comparing: element|set → [removeRefused, moveRefused]. A reason the set
 * doesn't carry reads ABSENT, so it never compares equal to null.
 */
const ABSENT = '(absent)';
const given = (v) => (v === undefined ? ABSENT : v);
const reasonsOf = (d) => Object.fromEntries([...rowsOf(d)].map(([key, r]) => [key, [given(r.removeRefused), given(r.moveRefused)]]));
/** A row's name for messages, by the seed's keys. */
function namer(k) {
  const idOf = new Map(Object.entries(k).filter(([, v]) => typeof v === 'string').map(([id, v]) => [v, id]));
  return (key) => idOf.get(key) || key;
}

/* ───────────────────────── MAIN: three runs over one graph ───────────────────────── */

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, k } = await fresh();
    const CON = conceptsOf(k);
    const name = namer(k);
    const all = { pov: 'everyone', limit: 200 };

    // Run 1: the listings, safety on, and the command.
    const r1 = [
      ...LISTINGS.map((id) => le(`on-${id}`, { concept: CON[id], ...all, sets: true })),
      le('sb', { set: k.showBeagles, ...all, sets: true }),
      le('cs', { set: k.commonSet, ...all, sets: true }),
      le('sb-plain', { set: k.showBeagles, ...all }),
      le('b-plain', { concept: k.beagle, ...all }),
      le('b-false', { concept: k.beagle, ...all, sets: false }),
      le('b-owner', { concept: k.beagle, limit: 200, sets: true }),
      le('add-graphContext', { concept: k.graphContextConcept, ...all, sets: true }),
      le('add-set', { concept: k.fw.set, ...all, sets: true }),
      le('add-widget', { concept: k.widgets[0], ...all, sets: true }),
      le('route-cli', { concept: k.beagle, sets: true, pov: 'everyone', limit: 200 }),
    ];
    const a1 = runOn(file, r1, { spy: true, cli: [{ id: 'cli', argv: ['graph', 'list-elements', '--concept', k.beagle, '--sets', 'true', '--pov', 'everyone', '--limit', '200'] }] });

    // The rows each listing gives today, which the oracle tries whatever reasons they carry.
    const rows = {};
    for (const id of LISTINGS) rows[id] = rowsOf(ok(a1, `on-${id}`), { skip: [k.unkeyedN] });
    rows.cs = rowsOf(ok(a1, 'cs'), { skip: [k.unkeyedN] });

    // Run 2: the operations, safety on. Nothing here changes the graph: dry runs, refused moves and reads.
    const r2 = [];
    HAND.forEach(([listing, e, set, , move], i) => {
      r2.push(rm(`h-rm-${i}`, k[e], CON[listing], k[set]), lem(`h-lm-${i}`, k[e]));
      if (move !== null) r2.push(mv(`h-mv-${i}`, k[e], k[set], k[TO[set]]));
    });
    const oracle = [];
    for (const id of LISTINGS) {
      for (const r of rows[id].values()) {
        const n = oracle.length;
        oracle.push({ listing: id, ...r, rm: `o-rm-${n}` });
        r2.push(rm(`o-rm-${n}`, r.element, CON[id], r.set));
      }
    }
    // commonSet's rows, each taken out naming each concept that reaches it: beagle, then word.
    const csRows = [...rows.cs.values()].map((r, n) => ({ ...r, rm: CS_CONCEPTS(k).map((c, j) => `cs-rm-${n}-${j}`) }));
    for (const r of csRows) CS_CONCEPTS(k).forEach((c, j) => r2.push(rm(r.rm[j], r.element, c, r.set)));
    const nodes = [...new Set([...oracle, ...csRows].map((o) => o.element))];
    nodes.forEach((node, i) => r2.push(lem(`o-lm-${i}`, node)));
    const lemId = new Map(nodes.map((node, i) => [node, `o-lm-${i}`]));
    const ADDS = { beagle: k.beagle, word: k.word, graphContext: k.graphContextConcept, conceptHeader: k.conceptHeader, set: k.fw.set, widget: k.widgets[0] };
    for (const [id, c] of Object.entries(ADDS)) r2.push(addTo(`add-${id}`, k.commandBeagle, c));
    const a2 = runReads(file, r2);

    // Run 3: safety off. The listings, json-data-type's dry runs and firmware's moves read.
    const r3 = [
      ...['beagle', 'pet', 'jdt'].map((id) => le(`off-${id}`, { concept: CON[id], ...all, sets: true })),
      ...[...rows.jdt.values()].map((r, i) => rm(`off-rm-${i}`, r.element, CON.jdt, r.set)),
      ...HAND_OFF.map(([, e], i) => lem(`off-lm-${i}`, k[e])),
    ];
    const a3 = runReads(file, r3, { mode: 'off' });

    return { file, k, CON, name, a1, a2, a3, rows, oracle, csRows, lemId, ADDS };
  })();
  return MAIN;
}

/* ───────────────────────── LR1 ───────────────────────── */

test('LR1: the declaration gives each set removeRefused and moveRefused, required, with ADR Decision 1\'s codes or null; the result addRefused, not required; the description names all three and the safety switch; /docs carries them', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ result: d.result, description: d.description, docs: p && p.get ? p.get.responses : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-elements-lock-reasons-decl-')) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x && x.result && x.result.schema, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  const schema = x.result.schema;
  const sets = schema.properties && schema.properties.elements && schema.properties.elements.items && schema.properties.elements.items.properties && schema.properties.elements.items.properties.sets;
  const item = sets && sets.items;
  assert(item && item.properties, `the declared element describes its sets' items; got ${show(sets).slice(0, 400)}`);
  for (const [field, codes] of [['removeRefused', REMOVE_CODES], ['moveRefused', MOVE_CODES]]) {
    const f = item.properties[field];
    assert(f, `each set declares ${field} (${ADR} Decision 9); got the fields ${show(Object.keys(item.properties))}`);
    assert(f.type === 'string' && f.nullable === true, `${field} is a nullable string; got ${show(f)}`);
    assert(same(sortedCodes(f.enum || []), sortedCodes([...codes, null])), `${field}'s codes are ${show(codes)} or null (${ADR} Decision 1); got ${show(f.enum)}`);
    assert(Array.isArray(item.required) && item.required.includes(field), `${field} is required in each set; got ${show(item.required)}`);
  }
  const add = schema.properties.addRefused;
  assert(add && add.type === 'string' && add.nullable === true, `the result declares addRefused, a nullable string (${ADR} Decision 9); got ${show(add)}`);
  assert(same(sortedCodes(add.enum || []), sortedCodes([...ADD_CODES, null])), `addRefused's codes are ${show(ADD_CODES)} or null (${ADR} Decision 4); got ${show(add.enum)}`);
  assert(!(schema.required || []).includes('addRefused'), `addRefused isn't required: only a concept's listing with sets carries it; got ${show(schema.required)}`);
  const words = Array.isArray(x.description) ? x.description.join('\n') : String(x.description || '');
  for (const w of ['removeRefused', 'moveRefused', 'addRefused']) assert(words.includes(w), `the description names ${w} (${ADR} Decision 9)`);
  assert(/safety/i.test(words), `the description says the firmware reason follows the firmware safety switch (${ADR} Decision 5)`);
  const docs = show(x.docs);
  for (const w of ['removeRefused', 'moveRefused', 'addRefused']) assert(docs.includes(w), `/docs' answer for list-elements carries ${w}`);
});

/* ───────────────────────── LR2 ───────────────────────── */

test('LR2: the hand answers, safety on: each first checked against the dry-run take-out, the move and list-element-moves, then read from list-elements', async () => {
  const { k, CON, a1, a2 } = await main();
  const wrong = [];
  HAND.forEach(([listing, e, set, remove, move], i) => {
    const label = `${listing}: ${e} in ${set}`;
    // Guards: the operations themselves (these pass today).
    const r = a2.req(`h-rm-${i}`);
    assert(remove === null ? !REMOVE_CODES.includes(codeOf(r)) : codeOf(r) === remove, `guard, ${label}: the dry-run take-out ${remove === null ? 'is refused none of the lock codes' : `is refused ${remove}`}; it said ${said(r)}`);
    const l = lemSays(a2.req(`h-lm-${i}`), CON[listing], k[set]);
    if (listing !== 'word') assert(l === move, `guard, ${label}: list-element-moves says ${show(move)}; it says ${show(l)}`);
    if (move !== null) {
      const m = a2.req(`h-mv-${i}`);
      assert(codeOf(m) === move, `guard, ${label}: move-element into ${TO[set]} is refused ${move}; it said ${said(m)}`);
    }
    // The read.
    const d = ok(a1, `on-${listing}`);
    const el = d.elements.find((x) => x.tapestryKey === k[e]);
    const s = el && (el.sets || []).find((x) => x.tapestryKey === k[set]);
    if (!s) { wrong.push(`${label}: the listing gives no such set for it (sets ${show(el && el.sets)})`); return; }
    if (s.removeRefused !== remove || s.moveRefused !== move) wrong.push(`${label}: want removeRefused ${show(remove)}, moveRefused ${show(move)}; got ${show(s.removeRefused)}, ${show(s.moveRefused)}`);
  });
  assert(wrong.length === 0, `each set an element is in says what always stops its take-out and its move (${ADR} Decisions 1–3, Amendment 1): ${wrong.join('; ')}`);
});

/* ───────────────────────── LR3 ───────────────────────── */

test('LR3: every row of five listings agrees with the operations: a take-out reason is the dry run\'s refusal and no reason no refusal of those codes; a move reason is list-element-moves\' answer; a set\'s listing gives its concept\'s reasons, and for a set two concepts reach a concept\'s refusal only when both give it', async () => {
  const { k, CON, name, a1, a2, oracle, csRows, lemId } = await main();
  assert(oracle.length > 100, `the oracle tries every row of the five listings; it has ${oracle.length}`);
  const wrong = [];
  for (const o of oracle) {
    const label = `${o.listing}: ${name(o.element)} in ${name(o.set)}`;
    if (!REMOVE_CODES.includes(o.removeRefused) && o.removeRefused !== null) { wrong.push(`${label}: removeRefused is ${show(o.removeRefused)}, not a code of ${show(REMOVE_CODES)} or null`); continue; }
    if (!MOVE_CODES.includes(o.moveRefused) && o.moveRefused !== null) { wrong.push(`${label}: moveRefused is ${show(o.moveRefused)}, not a code of ${show(MOVE_CODES)} or null`); continue; }
    const r = a2.req(o.rm);
    if (o.removeRefused === null ? REMOVE_CODES.includes(codeOf(r)) : codeOf(r) !== o.removeRefused) {
      wrong.push(`${label}: removeRefused ${show(o.removeRefused)}, and the dry-run take-out said ${said(r)}`);
    }
    const l = lemSays(a2.req(lemId.get(o.element)), CON[o.listing], o.set);
    if (l !== undefined && l !== o.moveRefused) wrong.push(`${label}: moveRefused ${show(o.moveRefused)}, and list-element-moves says ${show(l)}`);
  }
  assert(wrong.length === 0, `${wrong.length} of ${oracle.length} rows disagree with the operations (${ADR} Decisions 2 and 3; story AC2): ${wrong.slice(0, 12).join('; ')}`);
  const fromConcept = reasonsOf(ok(a1, 'on-beagle'));
  const fromSet = reasonsOf(ok(a1, 'sb'));
  const differ = Object.keys(fromSet).filter((key) => !same(fromSet[key], fromConcept[key]));
  assert(Object.keys(fromSet).length > 0 && differ.length === 0, `showBeagles, listed as set, gives each of its rows beagle's reasons (${ADR} Decision 2, item 2); differ: ${differ.map((key) => `${key.split('|').map(name).join(' in ')} ${show(fromSet[key])} vs ${show(fromConcept[key])}`).join('; ')}`);

  // commonSet, listed as set, which beagle and word both reach (review round 1, finding 2). A refusal of the concept
  // itself or of the set counts only when each concept's dry run gives it (ADR Decision 2, item 2); otherwise the row
  // says what each concept that doesn't refuse it gives.
  const STEP3 = ['reserved-key', 'made-elsewhere', 'not-a-set'];
  const fits = (reason, code) => (reason === null ? !REMOVE_CODES.includes(code) : code === reason);
  assert(csRows.length > 0, 'commonSet, listed as set, has rows');
  const two = [];
  let dissent = 0;
  for (const r of csRows) {
    const label = `commonSet: ${name(r.element)} in ${name(r.set)}`;
    const answers = r.rm.map((id) => a2.req(id));
    const codes = answers.map(codeOf);
    assert(!codes.includes('not-in-class-thread'), `guard, ${label}: beagle and word both reach commonSet, so neither dry run is refused not-in-class-thread; they said ${answers.map(said).join(', ')}`);
    if (codes.every((c) => c === codes[0])) {
      if (!fits(r.removeRefused, codes[0])) two.push(`${label}: removeRefused ${show(r.removeRefused)}, and both dry runs said ${said(answers[0])}`);
    } else {
      dissent += 1;
      const passing = codes.filter((c) => !STEP3.includes(c));
      if (STEP3.includes(r.removeRefused)) two.push(`${label}: removeRefused ${show(r.removeRefused)}, a refusal only one concept gives; the dry runs said ${answers.map(said).join(', ')}`);
      else if (!passing.length || !passing.every((c) => fits(r.removeRefused, c))) two.push(`${label}: removeRefused ${show(r.removeRefused)}, and the dry runs said ${answers.map(said).join(', ')}`);
    }
    const l = lemSays(a2.req(lemId.get(r.element)), CON.beagle, r.set);
    if (l !== undefined && l !== r.moveRefused) two.push(`${label}: moveRefused ${show(r.moveRefused)}, and list-element-moves says ${show(l)}`);
  }
  assert(dissent > 0, 'guard: word refuses a take-out from commonSet reserved-key and beagle doesn\'t, for some row, so the rule for a refusal only one concept gives is tried');
  assert(two.length === 0, `a set two concepts reach gives a concept's refusal only when both give it (${ADR} Decision 2, item 2): ${two.join('; ')}`);
});

/* ───────────────────────── LR4 ───────────────────────── */

test('LR4: with safety off no row says firmware-membership, firmware\'s rows say what comes next, every other reason is the same, and the dry runs agree', async () => {
  const { k, CON, name, a1, a3, rows } = await main();
  const wrong = [];
  for (const id of ['beagle', 'pet', 'jdt']) {
    const on = reasonsOf(ok(a1, `on-${id}`));
    const off = reasonsOf(ok(a3, `off-${id}`));
    for (const [key, r] of Object.entries(off)) {
      if (r.includes('firmware-membership')) wrong.push(`${id}: ${key.split('|').map(name).join(' in ')} says firmware-membership with safety off`);
      const before = on[key];
      if (before && !before.includes('firmware-membership') && !same(before, r)) wrong.push(`${id}: ${key.split('|').map(name).join(' in ')} was ${show(before)} with safety on and is ${show(r)} off`);
    }
    if (!Object.keys(off).length) wrong.push(`${id}: no rows with safety off`);
  }
  HAND_OFF.forEach(([listing, e, set, remove, move], i) => {
    const l = lemSays(a3.req(`off-lm-${i}`), CON[listing], k[set]);
    assert(l === move, `guard, safety off, ${e} in ${set}: list-element-moves says ${show(move)}; it says ${show(l)}`);
    const got = reasonsOf(ok(a3, `off-${listing}`))[`${k[e]}|${k[set]}`];
    if (!same(got, [remove, move])) wrong.push(`safety off, ${e} in ${set}: want ${show([remove, move])}, got ${show(got)}`);
  });
  const offRows = rowsOf(ok(a3, 'off-jdt'));
  [...rows.jdt.values()].forEach((r, i) => {
    const x = a3.req(`off-rm-${i}`);
    assert(codeOf(x) !== 'firmware-membership', `guard, safety off: taking ${name(r.element)} out of ${name(r.set)} isn't refused firmware-membership; it said ${said(x)}`);
    const o = offRows.get(`${r.element}|${r.set}`);
    const reason = o ? o.removeRefused : undefined;
    if (reason === undefined || (reason === null ? REMOVE_CODES.includes(codeOf(x)) : codeOf(x) !== reason)) wrong.push(`safety off, ${name(r.element)} in ${name(r.set)}: removeRefused ${show(reason)}, and the dry run said ${said(x)}`);
  });
  assert(wrong.length === 0, `the firmware reason follows the safety switch, and nothing else does (${ADR} Decision 5; story AC3): ${wrong.slice(0, 12).join('; ')}`);
});

/* ───────────────────────── LR5 ───────────────────────── */

test('LR5: a concept\'s listing says once what add-to-concept refuses every add with: null for beagle, reserved-key for word and graphContext, made-elsewhere for the concept-header and set concepts, no-superset for a header with no superset; a set\'s listing and a listing without sets carry none', async () => {
  const { a1, a2 } = await main();
  const WANT = { beagle: null, word: 'reserved-key', graphContext: 'reserved-key', conceptHeader: 'made-elsewhere', set: 'made-elsewhere', widget: 'no-superset' };
  const LIST = { beagle: 'on-beagle', word: 'on-word', graphContext: 'add-graphContext', conceptHeader: 'on-ch', set: 'add-set', widget: 'add-widget' };
  const wrong = [];
  for (const [id, want] of Object.entries(WANT)) {
    const x = a2.req(`add-${id}`);
    assert(codeOf(x) === want, `guard: add-to-concept, adding an ordinary beagle element to ${id}, ${want ? `is refused ${want}` : 'is refused nothing'}; it said ${said(x)}`);
    const d = ok(a1, LIST[id]);
    if (!Object.prototype.hasOwnProperty.call(d, 'addRefused') || d.addRefused !== want) wrong.push(`${id}: want addRefused ${show(want)}; got ${Object.prototype.hasOwnProperty.call(d, 'addRefused') ? show(d.addRefused) : 'no addRefused'}`);
  }
  assert(ok(a1, 'add-widget').elements.length === 0, 'the widget, with no superset, has no elements');
  assert(wrong.length === 0, `addRefused is add-to-concept's refusal of every add (${ADR} Decision 4; story AC4): ${wrong.join('; ')}`);
  for (const id of ['sb', 'sb-plain', 'b-plain', 'b-false']) assert(!Object.prototype.hasOwnProperty.call(ok(a1, id), 'addRefused'), `${id} carries no addRefused: only a concept's listing with sets does (${ADR} Decision 1)`);
});

/* ───────────────────────── LR6 ───────────────────────── */

let BULK = null;
function bulk() {
  if (BULK) return BULK;
  BULK = (async () => {
    const f = await fresh((s, k, { add, link, N }) => {
      const agility = N(k.agilityBeagles);
      for (let i = 0; i < 200; i++) {
        const n = add(['ListItem', 'TapestryNode'], { uuid: `39999:${ME.TA}:bulk-${i}`, kind: 39999, pubkey: ME.TA, name: `bulk ${i}`, tapestryValue: `bulk ${i}` });
        link(agility, 'HAS_ELEMENT', n);
      }
    });
    const text = fs.readFileSync(f.file, 'utf8');
    const statements = (params, keep = null) => {
      const file = path.join(tmp('list-elements-lock-reasons-count-'), 'state.json');
      fs.writeFileSync(file, text);
      const before = S.readState(file).log.length;
      const a = runOn(file, [le('one', params)]);
      const d = ok(a, 'one');
      const log = S.readState(file).log.slice(before);
      assert(log.every((e) => e.call === 'read'), `list-elements opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
      if (keep) keep.d = d;
      return log.length;
    };
    return { ...f, statements };
  })();
  return BULK;
}

test('LR6: in bulk: a page of 1 and a page of 200 read the same number of statements, at most 9 more than without sets for a concept, 10 for a set one concept reaches, 12 for one two reach, 3 for an empty page; every statement a read; the page of 200 carries every reason', async () => {
  const { k, statements } = await bulk();
  const concept = { concept: k.beagle, pov: 'everyone' };
  const page200 = {};
  const c1 = statements({ ...concept, limit: 1, sets: true });
  const c200 = statements({ ...concept, limit: 200, sets: true }, page200);
  const p200 = statements({ ...concept, limit: 200 });
  const set = { set: k.agilityBeagles, pov: 'everyone' };
  const s1 = statements({ ...set, limit: 1, sets: true });
  const s200 = statements({ ...set, limit: 200, sets: true });
  const sp200 = statements({ ...set, limit: 200 });
  const common = { set: k.commonSet, pov: 'everyone' };
  const cs1 = statements({ ...common, limit: 1, sets: true });
  const cs200 = statements({ ...common, limit: 200, sets: true });
  const csp200 = statements({ ...common, limit: 200 });
  const w = statements({ concept: k.widgets[0], sets: true });
  const wp = statements({ concept: k.widgets[0] });
  const d = page200.d;
  assert(d.elements.length === 200, `the page of 200 is full; got ${d.elements.length}`);
  const missing = d.elements.filter((e) => !(e.sets || []).every((x) => 'removeRefused' in x && 'moveRefused' in x));
  assert(missing.length === 0, `every set of the page of 200 carries removeRefused and moveRefused, from one call (${ADR} Decision 6; story AC5); ${missing.length} elements lack them, such as ${show(missing[0] && missing[0].sets)}`);
  assert(c1 === c200, `a concept's page of 1 and its page of 200 read as many statements (${ADR} Decision 6: "whose number doesn't depend on the page"); got ${c1} and ${c200}`);
  assert(c200 - p200 <= 9, `a concept's listing with sets reads at most 9 statements more than without: the sets' one and at most 8 for the reasons; got ${c200} with and ${p200} without`);
  assert(s1 === s200, `a set's page of 1 and its page of 200 read as many statements; got ${s1} and ${s200}`);
  assert(s200 - sp200 <= 10, `a set one concept reaches, listed with sets, reads at most 10 statements more than without: the sets' one, 7, and 2 for the concept; got ${s200} with and ${sp200} without`);
  assert(cs1 === cs200, `commonSet's page of 1 and its page of 200 read as many statements; got ${cs1} and ${cs200}`);
  assert(cs200 - csp200 <= 12, `commonSet, which two concepts reach, listed with sets, reads at most 12 statements more than without: the sets' one, 7, and 2 for each concept (review round 1, finding 2); got ${cs200} with and ${csp200} without`);
  assert(w - wp <= 3, `an empty page with sets reads at most 3 statements more, for addRefused; got ${w} with and ${wp} without`);
});

/* ───────────────────────── LR7 ───────────────────────── */

test('LR7: nothing else changes: without sets today\'s answer; with sets the same rows, order, counts and cursor, each set exactly { tapestryKey, name, removeRefused, moveRefused }; the owner\'s reasons are everyone\'s; paged reasons are one page\'s', async () => {
  const { file, k, name, a1 } = await main();
  const plain = ok(a1, 'b-plain');
  assert(same(ok(a1, 'b-false'), plain), 'sets=false answers what no sets answers');
  assert(same(Object.keys(plain).sort(), PLAIN_KEYS), `without sets the answer is today's: ${show(PLAIN_KEYS)}; got ${show(Object.keys(plain).sort())}`);
  assert(plain.elements.every((e) => same(Object.keys(e).sort(), NODE_KEYS)), 'without sets no element carries sets or a reason');
  const withSets = ok(a1, 'on-beagle');
  assert(same(Object.keys(withSets).sort(), [...PLAIN_KEYS, 'addRefused'].sort()), `with sets a concept's listing adds addRefused alone; got ${show(Object.keys(withSets).sort())}`);
  assert(same(withSets.elements.map((e) => e.tapestryKey), plain.elements.map((e) => e.tapestryKey)), 'with sets, the same elements in the same order');
  for (const f of ['concept', 'set', 'direct', 'pov', 'kept', 'leftOut', 'cursor']) assert(same(withSets[f], plain[f]), `with sets, ${f} is as without; got ${show(withSets[f])} and ${show(plain[f])}`);
  const shaped = [];
  for (const e of withSets.elements) for (const s of e.sets) if (!same(Object.keys(s).sort(), SET_KEYS)) shaped.push(`${name(e.tapestryKey)}: ${show(Object.keys(s).sort())}`);
  assert(shaped.length === 0, `each set is exactly ${show(SET_KEYS)} (${ADR} Decision 1); ${shaped.slice(0, 5).join('; ')}`);
  const sb = ok(a1, 'sb');
  assert(same(sb.elements.map((e) => e.tapestryKey), ok(a1, 'sb-plain').elements.map((e) => e.tapestryKey)), 'a set\'s listing: the same elements in the same order with sets');
  const owner = reasonsOf(ok(a1, 'b-owner'));
  const everyone = reasonsOf(withSets);
  const pov = Object.keys(owner).filter((key) => !same(owner[key], everyone[key]));
  assert(Object.keys(owner).length > 0 && pov.length === 0, `the owner's point of view gives each row everyone's reasons (${ADR} Decision 8); differ: ${pov.slice(0, 5).map((key) => key.split('|').map(name).join(' in ')).join('; ')}`);
  const paged = {};
  let cursor;
  for (let round = 0; round < 10; round++) {
    const a = runOn(file, [le('page', { concept: k.beagle, pov: 'everyone', limit: 25, sets: true, cursor })]);
    const d = ok(a, 'page');
    Object.assign(paged, reasonsOf(d));
    cursor = d.cursor;
    if (cursor === null) break;
  }
  assert(cursor === null, 'pages of 25 reach a null cursor');
  assert(same(Object.keys(paged).sort(), Object.keys(everyone).sort()) && Object.keys(paged).every((key) => same(paged[key], everyone[key])), 'pages of 25 give each row the reasons one page of 200 gives');
});

/* ───────────────────────── LR8 ───────────────────────── */

test('LR8: the catalog\'s §1 row and the skill\'s list-elements line name the three fields and the ADR; the command prints the route\'s body; every answer validates against the declared result', async () => {
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith('| `list-elements` |')) || '';
  for (const w of ['`removeRefused`', '`moveRefused`', '`addRefused`', 'concept-sets-workspace/0002', '`sets?`', 'tapestry-explorer-read/0003']) {
    assert(row.includes(w), `the catalog's §1 list-elements row names ${w} (${ADR} Decision 9); got ${show(row.slice(0, 600))}`);
  }
  const skill = fs.readFileSync(SKILL, 'utf8').split('\n').filter((l) => l.includes('graph list-elements')).join('\n');
  for (const w of ['removeRefused', 'moveRefused', 'addRefused']) assert(skill.includes(w), `the skill's list-elements line names ${w} (${ADR} Decision 9); got ${show(skill.slice(0, 600))}`);

  const { a1, a3 } = await main();
  const cmd = a1.cmd('cli');
  assert(cmd.code === 0, `the command exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  let body = null;
  try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
  assert(body && show(body) === show(a1.req('route-cli').body), `the command prints what the route answers; command ${show(body).slice(0, 300)}, route ${show(a1.req('route-cli').body).slice(0, 300)}`);
  assert(ok(a1, 'route-cli').elements.some((e) => e.sets.some((x) => 'removeRefused' in x)), 'the command\'s answer carries the reasons');
  assert(Array.isArray(a1.spy) && a1.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a1.spy)}`);

  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-elements-lock-reasons-result-')) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(result.schema);
  const answers = [
    ...LISTINGS.map((id) => [`on-${id}`, a1]), ['sb', a1], ['cs', a1], ['sb-plain', a1], ['b-plain', a1], ['b-owner', a1],
    ['add-graphContext', a1], ['add-set', a1], ['add-widget', a1], ['off-jdt', a3], ['off-beagle', a3],
  ];
  for (const [id, a] of answers) {
    const d = ok(a, id);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

/* ───────────────────────── LR9 ───────────────────────── */

test('LR9: one place for the checks: _locks.js holds them, list-elements reads through it, list-element-moves takes its claim check from it, and the three writes point at it', () => {
  assert(fs.existsSync(LOCKS), `src/operations/catalog/graph/_locks.js exists (${ADR} Decision 7)`);
  const child = spawnSync(process.execPath, ['-e', `const L = require(${JSON.stringify(LOCKS)}); process.stdout.write('RESULT:' + JSON.stringify(Object.fromEntries(Object.entries(L).map(([k, v]) => [k, typeof v]))))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-elements-lock-reasons-locks-')) });
  const exported = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(exported, `_locks.js loads in a child; ${(child.stderr || '').slice(-600)}`);
  for (const f of ['claimRefusal', 'removeRefusal', 'moveRefusal', 'lockReasons']) assert(exported[f] === 'function', `_locks.js exports ${f} (${ADR} Implementation notes); it exports ${show(exported)}`);
  const src = (f) => fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph', f), 'utf8');
  assert(/require\('\.\/_locks'\)/.test(src('list-elements.js')), 'list-elements.js reads the reasons through _locks.js');
  const moves = src('list-element-moves.js');
  assert(/require\('\.\/_locks'\)/.test(moves) && /claimRefusal\(/.test(moves), `list-element-moves.js takes its firmware and author check from _locks.js's claimRefusal (${ADR} Decision 7)`);
  assert(!/M\.firmwareMembership\(|M\.authorClaim\(/.test(moves), 'list-element-moves.js no longer calls firmwareMembership or authorClaim itself');
  for (const f of ['remove-from-concept.js', 'move-element.js', 'add-to-concept.js']) assert(src(f).includes('_locks.js'), `${f} points at _locks.js beside the checks list-elements follows (${ADR} Decision 7)`);
});

/* ───────────────────────── LR10 ───────────────────────── */

/** The seeded graph's node at an address, no tag. */
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && !n.labels.includes('NostrEventTag'));

/**
 * The seeded graph's concepts the record is placed in, each with its superset: every one with a superset but graph and
 * word, which hold it already, and those whose elements another operation makes → [{ ch, sup }].
 */
function sweptConcepts(st) {
  const X = require(path.join(ROOT, 'src/operations/catalog/graph/_elements.js'));
  const elsewhereSlugs = new Set(Object.keys(X.MADE_ELSEWHERE));
  const byEid = new Map(st.nodes.map((n) => [n.eid, n]));
  const out = [];
  for (const r of st.rels.filter((x) => x.type === 'IS_THE_CONCEPT_FOR')) {
    const ch = byEid.get(r.from);
    const sup = byEid.get(r.to);
    if (!ch || !sup || !ch.props || !sup.props || !ch.props.tapestryKey || !sup.props.tapestryKey) continue;
    const slug = String(ch.props.uuid || '').split(':').slice(2).join(':');
    if (slug === 'graph' || slug === 'word' || elsewhereSlugs.has(slug)) continue;
    out.push({ ch, sup });
  }
  return out;
}

test('LR10: the installed-firmware record reports firmware-membership with safety on and firmware-record with safety off, matching dry-run remove-from-concept, move-element and list-element-moves', async () => {
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const IF = require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'));
  const { file, k } = await fresh();
  const st0 = S.readState(file);
  IF.addDefaultList(G, file, { ta: S.TA, given: MG.firmwareListOf(st0) });
  const st = S.readState(file);
  const rec = st.nodes.find((n) => n.props && n.props.uuid === `39999:${S.TA}:installed-firmware` && !n.labels.includes('NostrEventTag'));
  assert(rec && rec.props.tapestryKey, 'setup: graph holds the installed-firmware record');
  const recKey = rec.props.tapestryKey;
  const beagleSup = C.node(st, k.beagleSuperset);
  const petSup = C.node(st, k.petSuperset);
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: beagleSup.eid, to: rec.eid, props: {} });
  st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: petSup.eid, to: rec.eid, props: {} });
  G.writeState(file, st);

  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const decl = require(DECL);
  const valid = new Ajv({ allErrors: true, strict: false }).compile(decl.result.schema);

  for (const [mode, want] of [['on', 'firmware-membership'], ['off', 'firmware-record']]) {
    const a = runOn(file, [
      le('list', { concept: k.beagle, pov: 'everyone', limit: 200, sets: true }),
      rm('rm', recKey, k.beagle, k.beagleSuperset),
      mv('mv', recKey, k.beagleSuperset, k.showBeagles),
      lem('lem', recKey),
    ], { mode });
    const d = ok(a, 'list');
    assert(valid(d), `LR10 (${mode}): list-elements answer validates against result.schema; got ${show(valid.errors).slice(0, 400)}`);
    const el = d.elements.find((e) => e.tapestryKey === recKey);
    const s = el && (el.sets || []).find((x) => x.tapestryKey === k.beagleSuperset);
    assert(s && s.removeRefused === want && s.moveRefused === want,
      `LR10 (${mode}): want removeRefused=${want}, moveRefused=${want}; got ${show(s)}`);
    assert(codeOf(a.req('rm')) === want, `LR10 (${mode}): dry-run remove-from-concept answers ${want}; got ${said(a.req('rm'))}`);
    assert(codeOf(a.req('mv')) === want, `LR10 (${mode}): move-element answers ${want}; got ${said(a.req('mv'))}`);
    assert(lemSays(a.req('lem'), k.beagle, k.beagleSuperset) === want,
      `LR10 (${mode}): list-element-moves answers ${want}; got ${show(lemSays(a.req('lem'), k.beagle, k.beagleSuperset))}`);
  }

  // Real seeded graph (lifecycle seed-firmware): listing the `word` concept with sets matches remove-from-concept for
  // the installed-firmware record (safety on and off), and placing the record in `property` matches move-element.
  const F = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const seededSt = F.seededState();
  const sRec = seededSt.nodes.find((n) => n.props && n.props.uuid === `39999:${S.TA}:installed-firmware` && !n.labels.includes('NostrEventTag'));
  const wordH = seededSt.nodes.find((n) => n.props && n.props.uuid === `39998:${S.TA}:word` && !n.labels.includes('NostrEventTag'));
  const propH = seededSt.nodes.find((n) => n.props && n.props.uuid === `39998:${S.TA}:property` && !n.labels.includes('NostrEventTag'));
  const propSup = seededSt.nodes.find((n) => n.props && n.props.uuid === `39999:${S.TA}:property-superset` && !n.labels.includes('NostrEventTag'));
  assert(sRec && wordH && propH && propSup, 'setup: seeded graph holds record, word, property and property superset');
  const seededWordFile = path.join(tmp('lr10-seeded-word-'), 'graph.json');
  G.writeState(seededWordFile, seededSt);

  // Hand-placed property case on a copy so the word-only case stays untouched by made-elsewhere.
  const propSt = JSON.parse(JSON.stringify(seededSt));
  const pRec = propSt.nodes.find((n) => n.props && n.props.tapestryKey === sRec.props.tapestryKey);
  const pSup = propSt.nodes.find((n) => n.props && n.props.tapestryKey === propSup.props.tapestryKey);
  const propSetKey = '11111111-1111-4111-8111-111111111199';
  const propSetEid = propSt.nextEid++;
  propSt.nodes.push({
    eid: propSetEid,
    labels: ['TapestryNode', 'Set', 'ListItem'],
    props: { tapestryKey: propSetKey, name: 'Test Property Subset', tapestryValue: 'Test Property Subset', uuid: `39999:${S.TA}:test-prop-subset` },
  });
  propSt.rels.push({ eid: propSt.nextEid++, type: 'IS_A_SUPERSET_OF', from: pSup.eid, to: propSetEid, props: {} });
  propSt.rels.push({ eid: propSt.nextEid++, type: 'HAS_ELEMENT', from: pSup.eid, to: pRec.eid, props: {} });
  const seededPropFile = path.join(tmp('lr10-seeded-prop-'), 'graph.json');
  G.writeState(seededPropFile, propSt);

  for (const [mode, want] of [['on', 'firmware-membership'], ['off', 'firmware-record']]) {
    // 1. Real seeded graph: list-elements on `word` with sets (paginating if needed to reach the record).
    let recEntry = null;
    let cursor;
    for (let page = 0; page < 10 && !recEntry; page += 1) {
      const qParams = { concept: wordH.props.tapestryKey, pov: 'everyone', limit: 200, sets: true, ...(cursor ? { cursor } : {}) };
      const a = runOn(seededWordFile, [le('wlist', qParams)], { mode });
      const d = ok(a, 'wlist');
      recEntry = d.elements.find((e) => e.tapestryKey === sRec.props.tapestryKey) || null;
      cursor = d.cursor || null;
      if (!cursor) break;
    }
    assert(recEntry && Array.isArray(recEntry.sets) && recEntry.sets.length > 0,
      `LR10 seeded word (${mode}): record appears in word listing with sets; got ${show(recEntry)}`);
    const wordSet = recEntry.sets[0];
    const rmAns = runOn(seededWordFile, [rm('wrm', sRec.props.tapestryKey, wordH.props.tapestryKey, wordSet.tapestryKey)], { mode });
    const rmCode = codeOf(rmAns.req('wrm'));
    const rmNoSetAns = runOn(seededWordFile, [rm('wrm2', sRec.props.tapestryKey, wordH.props.tapestryKey)], { mode });
    const rmNoSetCode = codeOf(rmNoSetAns.req('wrm2'));
    assert(rmCode === want && rmNoSetCode === want,
      `LR10 seeded word (${mode}): remove-from-concept answers ${want}; with set=${said(rmAns.req('wrm'))}, without set=${said(rmNoSetAns.req('wrm2'))}`);
    assert(wordSet.removeRefused === rmCode,
      `LR10 seeded word (${mode}): list-elements removeRefused (${show(wordSet.removeRefused)}) must match remove-from-concept (${show(rmCode)})`);

    // 1b. Real seeded graph: list-elements on `graph` with sets matches remove-from-concept (last-concept, on and off, with and without set).
    const graphH = seededSt.nodes.find((n) => n.props && n.props.uuid === `39998:${S.TA}:graph` && !n.labels.includes('NostrEventTag'));
    assert(graphH, 'setup: seeded graph holds graph concept');
    const ga = runOn(seededWordFile, [le('glist', { concept: graphH.props.tapestryKey, pov: 'everyone', limit: 200, sets: true })], { mode });
    const gd = ok(ga, 'glist');
    const gEntry = gd.elements.find((e) => e.tapestryKey === sRec.props.tapestryKey) || null;
    assert(gEntry && Array.isArray(gEntry.sets) && gEntry.sets.length > 0,
      `LR10 seeded graph (${mode}): record appears in graph listing with sets; got ${show(gEntry)}`);
    const graphSet = gEntry.sets[0];
    const gRmAns = runOn(seededWordFile, [
      rm('grm', sRec.props.tapestryKey, graphH.props.tapestryKey, graphSet.tapestryKey),
      rm('grm2', sRec.props.tapestryKey, graphH.props.tapestryKey),
    ], { mode });
    const gRmCode = codeOf(gRmAns.req('grm'));
    const gRmNoSetCode = codeOf(gRmAns.req('grm2'));
    assert(gRmCode === 'last-concept' && gRmNoSetCode === 'last-concept',
      `LR10 seeded graph (${mode}): remove-from-concept answers last-concept; with set=${said(gRmAns.req('grm'))}, without set=${said(gRmAns.req('grm2'))}`);
    assert(graphSet.removeRefused === gRmCode,
      `LR10 seeded graph (${mode}): list-elements removeRefused (${show(graphSet.removeRefused)}) must match remove-from-concept (${show(gRmCode)})`);

    // 2. Hand-placed in `property`: list-elements moveRefused matches move-element (safety on and off).
    const ap = runOn(seededPropFile, [
      le('plist', { concept: propH.props.tapestryKey, pov: 'everyone', limit: 200, sets: true }),
      mv('pmv', sRec.props.tapestryKey, propSup.props.tapestryKey, propSetKey),
      rm('prm', sRec.props.tapestryKey, propH.props.tapestryKey, propSup.props.tapestryKey),
    ], { mode });
    const pd = ok(ap, 'plist');
    const pEl = pd.elements.find((e) => e.tapestryKey === sRec.props.tapestryKey);
    const pRow = pEl && (pEl.sets || []).find((x) => x.tapestryKey === propSup.props.tapestryKey);
    const pmvCode = codeOf(ap.req('pmv'));
    const prmCode = codeOf(ap.req('prm'));
    assert(pmvCode === want, `LR10 property (${mode}): move-element answers ${want}; got ${said(ap.req('pmv'))}`);
    assert(pRow && pRow.moveRefused === pmvCode,
      `LR10 property (${mode}): list-elements moveRefused (${show(pRow && pRow.moveRefused)}) must match move-element (${show(pmvCode)})`);
    assert(pRow && pRow.removeRefused === prmCode,
      `LR10 property (${mode}): list-elements removeRefused (${show(pRow && pRow.removeRefused)}) must match remove-from-concept (${show(prmCode)})`);
  }

  // 3. Sweep every concept with a superset in the seeded graph: placing the record in it, compare list-elements
  // removeRefused with dry-run remove-from-concept (with and without set), safety on and off.
  const conceptPairs = sweptConcepts(seededSt);
  assert(conceptPairs.length >= 20, `LR10 sweep: expected >=20 non-made-elsewhere concepts with supersets in seeded graph; got ${conceptPairs.length}`);
  const sweepDir = tmp('lr10-seeded-sweep-');
  const stAll = JSON.parse(JSON.stringify(seededSt));
  const recAll = stAll.nodes.find((n) => n.props && n.props.tapestryKey === sRec.props.tapestryKey);
  const requests = [];
  const meta = [];
  for (const { ch, sup } of conceptPairs) {
    const supAll = stAll.nodes.find((n) => n.props && n.props.tapestryKey === sup.props.tapestryKey);
    const already = stAll.rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === supAll.eid && r.to === recAll.eid);
    if (!already) stAll.rels.push({ eid: stAll.nextEid++, type: 'HAS_ELEMENT', from: supAll.eid, to: recAll.eid, props: {} });
    const idPrefix = ch.props.tapestryKey;
    requests.push(
      le(`list-${idPrefix}`, { concept: ch.props.tapestryKey, pov: 'everyone', limit: 200, sets: true }),
      rm(`rm-set-${idPrefix}`, sRec.props.tapestryKey, ch.props.tapestryKey, sup.props.tapestryKey),
      rm(`rm-noset-${idPrefix}`, sRec.props.tapestryKey, ch.props.tapestryKey),
    );
    meta.push({ ch, sup, idPrefix });
  }
  const allFile = path.join(sweepDir, 'all-concepts.json');
  G.writeState(allFile, stAll);
  for (const mode of ['on', 'off']) {
    const envFile = path.join(sweepDir, `settings-${mode}.json`);
    fs.writeFileSync(envFile, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }));
    const a = S.answered(S.runHarness({
      timeoutMs: 180000,
      firmwareList: MG.firmwareListOf(seededSt),
      scenarios: [{ graphFake: { stateFile: allFile }, requests }],
    }, {
      dir: sweepDir,
      env: { ...S.childEnv(sweepDir), TAPESTRY_SETTINGS_PATH: envFile },
    }));
    const mismatches = [];
    for (const { ch, sup, idPrefix } of meta) {
      const d = ok(a, `list-${idPrefix}`);
      const el = d.elements.find((e) => e.tapestryKey === sRec.props.tapestryKey);
      const row = el && (el.sets || []).find((x) => x.tapestryKey === sup.props.tapestryKey);
      if (!row) { mismatches.push(`${ch.props.uuid}: record missing from listing`); continue; }
      const rmSetCode = codeOf(a.req(`rm-set-${idPrefix}`));
      const rmNoSetCode = codeOf(a.req(`rm-noset-${idPrefix}`));
      if (row.removeRefused !== rmSetCode || row.removeRefused !== rmNoSetCode) {
        mismatches.push(`${ch.props.uuid} (${mode}): predicted=${show(row.removeRefused)} rmSet=${show(rmSetCode)} rmNoSet=${show(rmNoSetCode)}`);
      }
    }
    assert(mismatches.length === 0, `LR10 sweep (${mode}, ${conceptPairs.length} concepts) mismatches:\n${mismatches.join('\n')}`);
  }
});

/* ───────────────────────── LR11 ───────────────────────── */

/** The listing's row for a node and a set, read page by page: the set's { removeRefused, moveRefused }, or null. */
function listedRow(file, params, node, set, mode) {
  let cursor = null;
  for (let page = 0; page < 10; page += 1) {
    const d = ok(runOn(file, [le('list', { ...params, pov: 'everyone', limit: 200, sets: true, ...(cursor ? { cursor } : {}) })], { mode }), 'list');
    const el = d.elements.find((e) => e.tapestryKey === node);
    if (el) return (el.sets || []).find((x) => x.tapestryKey === set) || null;
    cursor = d.cursor || null;
    if (!cursor) break;
  }
  return null;
}

test('LR11: in the seeded graph, the listing of graph\'s superset by set gives the installed-firmware record the removeRefused graph\'s own listing gives, last-concept, as remove-from-concept answers for graph; with safety on and off', async () => {
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const F = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const st = F.seededState();
  const at = (uuid) => { const n = nodeAt(st, uuid); assert(n && n.props.tapestryKey, `setup: the seeded graph holds ${uuid}`); return n.props.tapestryKey; };
  const record = at(`39999:${S.TA}:installed-firmware`);
  const graph = at(`39998:${S.TA}:graph`);
  const word = at(`39998:${S.TA}:word`);
  const superset = at(`39999:${S.TA}:graph-superset`);
  const seededFile = path.join(tmp('lr11-seeded-'), 'graph.json');
  G.writeState(seededFile, st);

  // Beside the record, on a copy: an element of graph that isn't firmware's.
  const besideSt = JSON.parse(JSON.stringify(st));
  const plain = { eid: besideSt.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), uuid: `39999:${S.TA}:a-plain-graph`, name: 'a plain graph' } };
  besideSt.nodes.push(plain);
  besideSt.rels.push({ eid: besideSt.nextEid++, type: 'HAS_ELEMENT', from: nodeAt(besideSt, `39999:${S.TA}:graph-superset`).eid, to: plain.eid, props: {} });
  const besideFile = path.join(tmp('lr11-beside-'), 'graph.json');
  G.writeState(besideFile, besideSt);

  const problems = [];
  for (const [mode, own] of [['on', 'firmware-membership'], ['off', 'firmware-record']]) {
    for (const [what, file, node, fromWord] of [['the record', seededFile, record, own], ['a plain element', besideFile, plain.props.tapestryKey, 'reserved-key']]) {
      const a = runOn(file, [rm('graph', node, graph, superset), rm('word', node, word, superset)], { mode });
      const row = {
        writeForGraph: codeOf(a.req('graph')),
        writeForWord: codeOf(a.req('word')),
        graphListing: (listedRow(file, { concept: graph }, node, superset, mode) || {}).removeRefused,
        wordListing: (listedRow(file, { concept: word }, node, superset, mode) || {}).removeRefused,
        setListing: (listedRow(file, { set: superset }, node, superset, mode) || {}).removeRefused,
      };
      const want = { writeForGraph: 'last-concept', writeForWord: fromWord, graphListing: 'last-concept', wordListing: fromWord, setListing: 'last-concept' };
      if (!same(row, want)) problems.push(`safety ${mode}, ${what}: want ${show(want)}; got ${show(row)}`);
    }
  }
  assert(!problems.length, `LR11:\n${problems.join('\n')}`);
});

/* ───────────────────────── LR12 ───────────────────────── */

test('LR12: with the installed-firmware record in one concept only, each concept in turn, its listing and its superset\'s say last-concept, as remove-from-concept answers with and without set; with safety on and off', async () => {
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const F = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const base = F.seededState();
  const firmwareList = MG.firmwareListOf(base);
  const record = nodeAt(base, `39999:${S.TA}:installed-firmware`);
  assert(record && record.props.tapestryKey, 'setup: the seeded graph holds the record');
  const node = record.props.tapestryKey;
  const pairs = sweptConcepts(base);
  assert(pairs.length >= 20, `setup: 20 concepts or more to place the record in; got ${pairs.length}`);
  // The switch is set before each request, so one run per concept reads both ways.
  const FLIP = path.join(ROOT, 'test/helpers/firmwareSafetyFlip.js');
  const problems = [];
  for (const { ch, sup } of pairs) {
    const st = JSON.parse(JSON.stringify(base));
    st.rels = st.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.to === record.eid));
    st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: sup.eid, to: record.eid, props: {} });
    const dir = tmp('lr12-one-concept-');
    const file = path.join(dir, 'graph.json');
    G.writeState(file, st);
    const concept = ch.props.tapestryKey;
    const set = sup.props.tapestryKey;
    const requests = ['on', 'off'].flatMap((mode) => [
      le(`concept-${mode}`, { concept, pov: 'everyone', limit: 200, sets: true }),
      le(`set-${mode}`, { set, pov: 'everyone', limit: 200, sets: true }),
      rm(`rm-set-${mode}`, node, concept, set),
      rm(`rm-${mode}`, node, concept),
    ].map((r) => ({ ...r, headers: { 'X-Test-Firmware-Safety': mode } })));
    const env = { ...S.childEnv(dir), TAPESTRY_SETTINGS_PATH: settingsFile('on') };
    const a = S.answered(S.runHarness({ firmwareList, preload: [FLIP], scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir, env }));
    for (const mode of ['on', 'off']) {
      const listed = (id) => {
        const el = ok(a, id).elements.find((e) => e.tapestryKey === node);
        const row = el && (el.sets || []).find((x) => x.tapestryKey === set);
        return row ? row.removeRefused : ABSENT;
      };
      const got = [listed(`concept-${mode}`), listed(`set-${mode}`), codeOf(a.req(`rm-set-${mode}`)), codeOf(a.req(`rm-${mode}`))];
      if (!got.every((c) => c === 'last-concept')) problems.push(`${ch.props.uuid}, safety ${mode}: concept's listing, set's listing, take-out with set, without: ${show(got)}`);
    }
  }
  assert(!problems.length, `LR12, of ${pairs.length} concepts:\n${problems.join('\n')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
