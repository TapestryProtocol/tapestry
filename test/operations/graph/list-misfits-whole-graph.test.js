'use strict';
/**
 * graph list-misfits with no concept — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/78-list-misfits-over-the-whole-graph.md (AC1–AC12)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md (Decisions
 *          1–6, Implementation notes)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/78-list-misfits-over-the-whole-graph.test-plan.md
 *
 * Stack-free: the real catalog through the harness over test/helpers/graphFake.js, with the harness's spy on
 * everything that signs or reads a key. test/operations/graph/list-misfits.test.js keeps holding a named concept.
 *
 * SEED is test/helpers/wholeMisfitsGraph.js's (its header says what each node is for). PET is built through the real
 * operations on test/helpers/conceptGraph.js's seed: create-concept makes pet and pet dog, create-element Rex and Fido
 * in pet dog and Tom in pet, link-set puts pet dog's superset under pet's, add-to-concept gives Rex its pet section.
 * ENUM is test/helpers/enumerationGraph.js's linked seed, Grok One given a boolean its schema refuses. The children call
 * the declaration and _allMisfits.js's walkAll directly over SEED's graph, as list-misfits.test.js's WALK run does.
 *
 *   LW1  with no concept: today's ten keys and firmware, concepts, conceptsNotJudged, conceptsNotJudgedMore; concept null
 *   LW2  kept and leftOut count every keyed node some concept's thread reaches, from each point of view, once each
 *   LW3  PET: after link-set, one call names each pet dog that lacks its pet section; add-to-concept mends one
 *   LW4  the whole pass names what the single-concept calls name together, over every concept with a usable schema
 *   LW5  firmware's own misfits come in their own list, with their own counts
 *   LW6  a node failing two concepts is named once, its findings in its concepts' order
 *   LW7  rule 10's findings, and both rules for one concept
 *   LW8  a node's JSON is read once a chunk; each concept is sorted once a call
 *   LW9  conceptsNotJudged holds at most 50, by key, and says when there were more
 *   LW10 with the firmware folder empty nothing changes: the installed-firmware list says what firmware made (story 110)
 *   LW11 a concept with no schema node is judged against nothing and counted; concepts counts the headers
 *   LW12 a concept whose schema can't be used is named in conceptsNotJudged, and its elements aren't named
 *   LW13 JSON that isn't there or can't be read is named apart, never as a misfit
 *   LW14 a node a page: the cursors reach every misfit of both lists once, to the same totals
 *   LW15 limit applies to each list; page-full when the next named node has no room in its own list
 *   LW16 the walk's stops with small bounds, and carrying on
 *   LW17 a cursor works only in the mode and point of view that gave it
 *   LW18 the point of view
 *   LW19 a named concept answers and refuses byte for byte as before
 *   LW20 the declaration's words
 *   LW21 every answer validates against the declared result
 *   LW22 the catalog's row and /docs
 *   LW23 a read: nothing changes, nothing is signed; who may call it; the command
 *   LW24 the walk judges with judgePairs and nothing of its own; nothing it mustn't touch is touched
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const WM = require('../../helpers/wholeMisfitsGraph');
const EG = require('../../helpers/enumerationGraph');
const C = require('../../helpers/conceptGraph');
const G = require('../../helpers/graphFake');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-misfits over the whole graph');

const ROUTE = '/api/tapestry/graph/list-misfits';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js');
const ALL = path.join(ROOT, 'src/operations/catalog/graph/_allMisfits.js');
const MISFITS = path.join(ROOT, 'src/operations/catalog/graph/_misfits.js');
const FIXTURE = path.join(ROOT, 'test/fixtures/list-misfits-named-concept/run-before-story-78.js');
const RULE7 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
const TEN = ['concept', 'cursor', 'elements', 'judged', 'kept', 'leftOut', 'misfits', 'notJudged', 'pov', 'stopped'];
const WHOLE_KEYS = [...TEN, 'concepts', 'conceptsNotJudged', 'conceptsNotJudgedMore', 'firmware'].sort();
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ELEMENT_KEYS = [...NODE_KEYS, 'findings', 'keptIn', 'outcome', 'problem'].sort();
const NODE_ENTRY_KEYS = [...ELEMENT_KEYS, 'concepts', 'conceptsMore'].sort();
const NOTHING_CHANGED = /Nothing changed\.?\s*$/;
const SUMMARY = "The nodes that don't fit their concepts now, by a concept's schema or by the values its enumerated fields allow, each with its problems, from a point of view: one concept's elements, or with no concept every concept's, firmware's own nodes apart";
const TASK_ID = [/\b[A-Z]\d+\.\d+/, /\bP-\d+/];
const CUTOFF = 0.05;

function needDecl() {
  if (!fs.existsSync(ALL)) throw new Error('src/operations/catalog/graph/_allMisfits.js does not exist yet (ADR graph-operations-first-slice/0078 Implementation notes)');
}

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const list = (id, params, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const post = (id, op, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller: 'owner', body });

function runOn(file, requests, { cli = [], spy = false } = {}) {
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  return S.answered(r);
}
/** `x`'s answer, asserted 200 with the whole-graph shape. */
function whole(x, id) {
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.elements), `${id} must answer 200 with { elements, … }; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body.data;
  needDecl();
  assert(d.concept === null && d.firmware && Array.isArray(d.firmware.elements), `${id}: with no concept, concept is null and firmware lists firmware's own nodes (ADR 0078 Decision 5); got ${show({ concept: d.concept, firmware: d.firmware }).slice(0, 400)}`);
  return d;
}
function single(x, id) {
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.elements), `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
function refused(x, id, status, code, input) {
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

// ── reading answers and states ──
const keysOf = (elements) => elements.map((e) => e.tapestryKey);
const sorted = (xs) => [...xs].sort();
const named = (d) => [...d.elements, ...d.firmware.elements];
const byKey = (elements, key) => elements.find((e) => e.tapestryKey === key) || null;
const nodeFacts = (e) => Object.fromEntries(NODE_KEYS.map((k) => [k, e[k]]));
const messagesOf = (f) => [String(f.message), ...(Array.isArray(f.problems) ? f.problems : []).map((p) => `${p.path} ${p.message}`)];
const outcomeIn = (e, concept) => ((e.concepts || []).find((c) => c.tapestryKey === concept) || {}).outcome;
const countsOf = (d) => ({ judged: d.judged, misfits: d.misfits, notJudged: d.notJudged });
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const graphOf = (g) => {
  const entries = new Set(entriesIn(g).map((n) => n.eid));
  return show({
    nodes: g.nodes.filter((n) => !entries.has(n.eid)).map((n) => ({ eid: n.eid, labels: [...n.labels].sort(), props: n.props })),
    rels: g.rels.filter((r) => !entries.has(r.from) && !entries.has(r.to)).map((r) => ({ type: r.type, from: r.from, to: r.to, props: r.props })),
  });
};
const cursorOf = (read, scope, position) => Buffer.from(JSON.stringify([read, scope, position])).toString('base64url');
const scopeOf = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);

/** The concept headers of a state: ConceptHeader or ListHeader, no change entry. */
const headersOf = (s) => s.nodes.filter((n) => (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader')) && !n.labels.includes('GraphChange'));
/** Those with exactly one JSON schema node, however many links it has to the header (review 78, finding 12). */
const withSchemaOf = (s) => headersOf(s).filter((h) => new Set(s.rels.filter((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === h.eid && s.nodes.find((n) => n.eid === r.from && n.labels.includes('JSONSchema'))).map((r) => r.from)).size === 1);
/**
 * How a node's JSON reads, by hand, as the description gives it: 'no-json' with no json tag and no section kept beside
 * it; 'unreadable' for json tags that differ, JSON that doesn't parse or isn't an object, an LMDB reference (the run's
 * store holds none), or tapestryOwnSections that isn't JSON of an object; else 'reads'.
 */
function jsonOf(s, n) {
  const values = [...new Set(s.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => s.nodes.find((x) => x.eid === r.to)).filter((x) => x && x.props.type === 'json').map((x) => x.props.value))];
  const own = n.props.tapestryOwnSections;
  if (!values.length && (own === undefined || own === null)) return 'no-json';
  const object = (v) => { try { const j = JSON.parse(v); return !!j && typeof j === 'object' && !Array.isArray(j); } catch { return false; } };
  if (values.length > 1 || (values.length && (String(values[0]).startsWith('lmdb:') || !object(values[0])))) return 'unreadable';
  if (own !== undefined && own !== null && !object(own)) return 'unreadable';
  return 'reads';
}
/** A cursor's position, as the walk handed it out. */
const positionOf = (cursor) => JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'))[2];
/**
 * WG0 by hand: each keyed node, no change entry, that some header's class thread reaches (header, initiation, a
 * superset, propagations, termination), once; and of those, the ones the point of view keeps (reads.js's trust).
 */
function reachedOf(s, everyone) {
  const out = (n, type) => s.rels.filter((r) => r.from === n.eid && r.type === type).map((r) => s.nodes.find((x) => x.eid === r.to)).filter(Boolean);
  const reached = new Map();
  const concepts = new Map();
  for (const h of headersOf(s)) {
    const seen = new Set();
    let frontier = out(h, 'IS_THE_CONCEPT_FOR').filter((n) => n.labels.includes('Superset'));
    while (frontier.length) {
      const next = [];
      for (const n of frontier) {
        if (seen.has(n.eid)) continue;
        seen.add(n.eid);
        for (const e of out(n, 'HAS_ELEMENT')) {
          const key = e.props.tapestryKey;
          if (key === null || key === undefined || key === '{}' || e.labels.includes('GraphChange')) continue;
          reached.set(key, e);
          if (!concepts.has(key)) concepts.set(key, new Set());
          concepts.get(key).add(h.props.tapestryKey);
        }
        next.push(...out(n, 'IS_A_SUPERSET_OF'));
      }
      frontier = next;
    }
  }
  const users = new Map(s.nodes.filter((n) => n.labels.includes('NostrUser')).map((n) => [n.props.pubkey, n.props.influence]));
  const counts = (e) => everyone || e.props.pubkey === null || e.props.pubkey === undefined || [TA, OWNER].includes(e.props.pubkey) || (typeof users.get(e.props.pubkey) === 'number' && users.get(e.props.pubkey) > CUTOFF);
  const all = sorted(reached.keys());
  return { all, kept: all.filter((k) => counts(reached.get(k))), nodes: reached, concepts };
}

// ── SEED ──
let SEED = null;
function seedRun() {
  if (SEED) return SEED;
  SEED = (async () => {
    const seed = await WM.seedWholeMisfits();
    const file = seed.file(tmp('lmw-seed-'));
    return { file, k: seed.keys, fw: seed.fwAddresses, state: S.readState(file) };
  })();
  return SEED;
}
async function copyOf(prefix) {
  const { file } = await seedRun();
  const f = path.join(tmp(prefix), 'graph.json');
  fs.copyFileSync(file, f);
  return f;
}

// ── MAIN: every whole-graph read, every concept's single read, the command, over SEED ──
let MAIN = null;
function mainRun() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { k, state } = await seedRun();
    const file = await copyOf('lmw-main-');
    const before = S.readState(file);
    const headers = headersOf(state).map((h) => h.props.tapestryKey);
    const a = runOn(file, [
      list('w-owner', { limit: 200 }),
      list('w-owner-named', { limit: 200, pov: 'owner' }),
      list('w-everyone', { limit: 200, pov: 'everyone' }),
      list('w-default', {}),
      list('w-admin', { limit: 200 }, 'admin'),
      list('w-visitor', { limit: 200 }, 'visitor'),
      list('w-stranger', { limit: 200 }, 'stranger'),
      list('w-limit1', { limit: 1 }),
      list('w-limit2', { limit: 2 }),
      list('n-gadget', { concept: k.gadget, limit: 200 }),
      list('n-beagle', { concept: k.beagle, limit: 200 }),
      list('n-scroll', { concept: k.scroll, limit: 200 }),
      list('n-gadget-1', { concept: k.gadget, limit: 1 }),
      ...headers.map((h) => list(`c-owner-${h}`, { concept: h, limit: 200 })),
      ...headers.map((h) => list(`c-everyone-${h}`, { concept: h, limit: 200, pov: 'everyone' })),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'list-misfits', '--limit', '200'] }],
    });
    return { a, k, file, headers, before, after: S.readState(file) };
  })();
  return MAIN;
}
async function main(id) { return whole((await mainRun()).a.req(id), id); }

// ── CURSORS: the cursors MAIN's pages gave, and those this read must refuse ──
let CURSORS = null;
function cursorsRun() {
  if (CURSORS) return CURSORS;
  CURSORS = (async () => {
    const { a, k } = await mainRun();
    const file = await copyOf('lmw-cursors-');
    const two = a.req('w-limit2').body.data || {};
    const one = a.req('w-limit1').body.data || {};
    const named1 = (a.req('n-gadget-1').body.data || {}).cursor;
    const scope = scopeOf(['every-concept', 'owner']);
    const fwZero = { judged: 0, misfits: 0, noJson: 0, unreadable: 0 };
    const good = { after: k.both, judged: 1, misfits: 1, noJson: 0, unreadable: 0, firmware: fwZero };
    const b = runOn(file, [
      list('x-next', { limit: 2, cursor: two.cursor }),
      list('x-page2', { limit: 1, cursor: one.cursor }),
      list('x-whole-with-concept', { concept: k.gadget, limit: 2, cursor: two.cursor }),
      list('x-single-without', { limit: 1, cursor: named1 }),
      list('x-other-pov', { limit: 2, pov: 'everyone', cursor: two.cursor }),
      list('x-garbage', { cursor: 'garbage' }),
      list('x-no-firmware', { cursor: cursorOf('graph list-misfits', scope, { after: k.both, judged: 1, misfits: 1, noJson: 0, unreadable: 0 }) }),
      list('x-negative', { cursor: cursorOf('graph list-misfits', scope, { ...good, firmware: { ...fwZero, misfits: -1 } }) }),
      list('x-crafted', { limit: 200, cursor: cursorOf('graph list-misfits', scope, good) }),
      list('x-crafted-concept-scope', { cursor: cursorOf('graph list-misfits', scopeOf(['owner']), good) }),
      // Review 78, findings 9 and 10: after is any text the walk could hand out, never empty or not text; no key it
      // didn't give.
      list('x-after-empty', { cursor: cursorOf('graph list-misfits', scope, { ...good, after: '' }) }),
      list('x-after-number', { cursor: cursorOf('graph list-misfits', scope, { ...good, after: 7 }) }),
      list('x-extra-key', { cursor: cursorOf('graph list-misfits', scope, { ...good, extra: 1 }) }),
      list('x-after-text', { limit: 200, cursor: cursorOf('graph list-misfits', scope, { ...good, after: 'not a uuid' }) }),
    ]);
    return { b, two, one };
  })();
  return CURSORS;
}

// ── PET: the done-when case, through the real operations ──
let PET = null;
function petRun() {
  if (PET) return PET;
  PET = (async () => {
    const seed = await C.seedConcepts();
    const file = seed.file(tmp('lmw-pet-'));
    const made = runOn(file, [post('pet', 'create-concept', { name: 'pet' }), post('pet-dog', 'create-concept', { name: 'pet dog' })]);
    for (const id of ['pet', 'pet-dog']) assert(made.req(id).status === 200, `setup: graph create-concept ${id} answers 200; got ${made.req(id).status} ${show(made.req(id).body).slice(0, 400)}`);
    const pet = made.req('pet').body.data.concept;
    const dog = made.req('pet-dog').body.data.concept;
    const els = runOn(file, [
      post('rex', 'create-element', { concept: dog.conceptHeader, name: 'Rex', fields: { description: 'a dog' } }),
      post('fido', 'create-element', { concept: dog.conceptHeader, name: 'Fido', fields: { description: 'a dog' } }),
      post('tom', 'create-element', { concept: pet.conceptHeader, name: 'Tom', fields: { description: 'a cat' } }),
      list('before', { limit: 200 }),
    ]);
    for (const id of ['rex', 'fido', 'tom']) assert(els.req(id).status === 200, `setup: graph create-element ${id} answers 200; got ${els.req(id).status} ${show(els.req(id).body).slice(0, 400)}`);
    const key = (id) => els.req(id).body.data.element.tapestryKey;
    const linked = runOn(file, [
      post('link', 'link-set', { set: dog.nodes.superset, parent: pet.nodes.superset }),
      list('after', { limit: 200 }),
      list('pet', { concept: pet.conceptHeader, limit: 200 }),
      list('pet-dog', { concept: dog.conceptHeader, limit: 200 }),
    ]);
    assert(linked.req('link').status === 200 && linked.req('link').body.data.outcome === 'linked', `setup: graph link-set puts pet dog's superset under pet's; got ${linked.req('link').status} ${show(linked.req('link').body).slice(0, 400)}`);
    const mended = runOn(file, [
      post('add', 'add-to-concept', { node: key('rex'), concept: pet.conceptHeader, fields: { description: 'a pet' } }),
      list('mended', { limit: 200 }),
    ]);
    assert(mended.req('add').status === 200, `setup: graph add-to-concept gives Rex its pet section; got ${mended.req('add').status} ${show(mended.req('add').body).slice(0, 400)}`);
    return { els, linked, mended, pet: pet.conceptHeader, dog: dog.conceptHeader, rex: key('rex'), fido: key('fido'), tom: key('tom') };
  })();
  return PET;
}

// ── ENUM: rule 10 over bot's elements ──
let ENUM = null;
function enumRun() {
  if (ENUM) return ENUM;
  ENUM = (async () => {
    const ctx = await EG.prepareLinked('lmw-enumerated');
    const a = runOn(ctx.file, [
      post('g1-mixed', 'update-node', { node: ctx.el.grokOne, fields: { mixed: true }, tolerate: true }),
      list('e-owner', { limit: 200 }),
      list('e-everyone', { limit: 200, pov: 'everyone' }),
      list('bot-owner', { concept: ctx.c.bot, limit: 200 }),
    ]);
    const x = a.req('g1-mixed');
    assert(x.status === 200 && x.body.data.outcome === 'updated', `setup: Grok One's mixed, a boolean its schema refuses, is saved with tolerate; got ${x.status} ${show(x.body).slice(0, 400)}`);
    return { a, ctx };
  })();
  return ENUM;
}

// ── BROKEN: 53 more concepts whose schemas don't compile, in a copy of SEED ──
let BROKEN = null;
function brokenRun() {
  if (BROKEN) return BROKEN;
  BROKEN = (async () => {
    const { k } = await seedRun();
    const file = await copyOf('lmw-broken-');
    const s = S.readState(file);
    const more = WM.addBrokenConcepts(s, 53);
    G.writeState(file, s);
    const a = runOn(file, [list('b-all', { limit: 200 })]);
    return { a, keys: sorted([k.broken, k.twoSchemas, ...more]) };
  })();
  return BROKEN;
}

// ── CHILD: the declaration and walkAll called directly over SEED's graph ──
function childRun(prefix, body, { env = {}, from = null } = {}) {
  return (async () => {
    const file = await copyOf(prefix);
    if (from) fs.copyFileSync(from, file);
    const dir = path.dirname(file);
    const outFile = path.join(dir, 'out.json');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const FILE = ${JSON.stringify(file)};
const out = {};
const settle = async (f) => { try { return { value: await f() }; } catch (e) { return { threw: true, code: e && e.code, message: String(e && e.message), input: e && e.input, extra: e && e.extra, stack: e && e.code ? undefined : String(e && e.stack) }; } };
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(FILE));
    // The operations route loads the installed-firmware reader before a call (story 110); a direct call loads it here.
    await require(ROOT + '/src/lib/installedFirmware').ensure((c, p) => require(ROOT + '/src/operations/graph.js').read(c, p)).catch(() => {});
    const R = require(ROOT + '/src/operations/reads.js');
    // The body runs in a function of its own, so a return in it still writes what it found.
    await (async () => {
    ${body}
    })();
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: { ...S.childEnv(dir), ...env }, timeout: 300000, maxBuffer: 256 * 1024 * 1024 });
    let out = null;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
    assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
    assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
    return out;
  })();
}

let WALK = null;
function walkRun() {
  if (WALK) return WALK;
  WALK = (async () => {
    const { k } = await seedRun();
    return childRun('lmw-walk-', `
    const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
    const IFW = require(ROOT + '/src/lib/installedFirmware.js');
    const st = G.readState(FILE);
    const recordAddr = IFW.listAddress();
    out.firmwareKeys = st.nodes.filter((n) => typeof n.props.uuid === 'string' && (K.isFirmware(n.props.uuid) || K.isFirmwareNode(n.props.uuid) || (recordAddr && n.props.uuid === recordAddr))).map((n) => n.props.tapestryKey).filter(Boolean);
    const raw = G.readerOver(st);
    const reads = [];
    // WG1's $after, read by read: '' for a walk's first chunk, never null, so Neo4j can seek the key index from it.
    const afters = [];
    const read = (cypher, params) => {
      reads.push(String(cypher));
      if (/ORDER BY tapestryKey/.test(cypher) && /EXISTS/.test(cypher)) afters.push(params && Object.prototype.hasOwnProperty.call(params, 'after') ? params.after : 'absent');
      return raw(cypher, params);
    };
    // LW19: the fixture's run, as the declaration ran before this story, for a named concept.
    const F = require(${JSON.stringify(FIXTURE)});
    out.before = {};
    for (const [id, inputs] of Object.entries(${JSON.stringify({ 'n-gadget': { concept: k.gadget, limit: 200 }, 'n-beagle': { concept: k.beagle, limit: 200 }, 'n-scroll': { concept: k.scroll, limit: 200 }, 'n-gadget-1': { concept: k.gadget, limit: 1 } })})) {
      out.before[id] = await settle(() => F.run(inputs));
    }
    const pov = await R.resolvePov(read, 'owner');
    let A = null;
    try { A = require(ROOT + '/src/operations/catalog/graph/_allMisfits.js'); } catch (e) { out.allError = String(e && e.message || e); return; }
    const D = require(ROOT + '/src/operations/catalog/graph/list-misfits.js');
    const shape = (r) => ({ page: r.page, firmwarePage: r.firmwarePage, counts: r.counts, firmwareCounts: r.firmwareCounts, conceptsNotJudged: r.conceptsNotJudged, conceptsNotJudgedMore: r.conceptsNotJudgedMore, stopped: r.stopped, next: r.next });
    out.firstAfters = [];
    const go = async (limit, opts) => {
      const calls = [];
      let from = null;
      const start = afters.length;
      try {
        for (let i = 0; i < 400; i++) {
          const r = await A.walkAll(read, { pov, limit, from }, opts);
          calls.push(shape(r));
          if (r.next === null || r.next === undefined) break;
          from = r.next;
        }
      } catch (e) { calls.push({ threw: String(e && e.stack || e) }); }
      out.firstAfters.push(afters[start] === undefined ? 'none' : afters[start]);
      return calls;
    };
    // LW16: the walk with WALK's bounds and with small ones.
    out.one = await go(200);
    out.items = await go(200, { bounds: { read: 2, items: 3, ms: 1e9 } });
    let t = 0;
    out.time = await go(200, { bounds: { read: 2, items: 1e9, ms: 1000 }, now: () => (t += 1000) });
    out.afters = afters.slice();
    out.wg1 = require(ROOT + '/src/operations/catalog/graph/_walk.js').reachedPageOf({ INIT: 'I', PROP: 'P', TERM: 'T' }, 3);

    // LW8: the reads of one call, one chunk and many: the nodes' JSON once a chunk, each concept sorted once a call.
    const Sch = require(ROOT + '/src/operations/catalog/graph/_schemas.js');
    const judge = Sch.judge;
    let sorts = [];
    Sch.judge = (r) => {
      const j = judge(r);
      return { ...j, check: (concept, given, opts) => {
        const stack = String(new Error().stack);
        if (given && typeof given === 'object' && !Object.keys(given).length && !stack.includes('element-fits-schema')) sorts.push(concept);
        return j.check(concept, given, opts);
      } };
    };
    const tally = async (bounds) => {
      reads.length = 0;
      sorts = [];
      const calls = await go(200, { bounds });
      const json = reads.filter((c) => c.startsWith('UNWIND $keys AS key') && c.includes('n.tapestryOwnSections AS own')).length;
      const walks = reads.filter((c) => /ORDER BY tapestryKey/.test(c) && /EXISTS/.test(c)).length;
      const counts = {};
      for (const c of sorts) counts[c] = (counts[c] || 0) + 1;
      return { calls: calls.length, threw: calls.find((c) => c.threw) || null, json, walks, sortedTwice: Object.entries(counts).filter(([, n]) => n > 1).map(([c]) => c), sorted: Object.keys(counts).length };
    };
    out.reads = { one: await tally({ read: 500, items: 20000, ms: 1e9 }), many: await tally({ read: 7, items: 20000, ms: 1e9 }) };
    Sch.judge = judge;

    // LW14: a node a page, through the declaration.
    out.pages = [];
    let cursor;
    for (let i = 0; i < 200; i++) {
      const r = await settle(() => D.run({ limit: 1, ...(cursor ? { cursor } : {}) }));
      if (r.threw) { out.pages.push(r); break; }
      out.pages.push(r.value);
      cursor = r.value.cursor;
      if (!cursor) break;
    }

    // LW21: a node's concepts cut at the cap, which a child may shrink.
    Object.assign(A, { MAX_CONCEPTS: 1 });
    out.capped = await settle(() => D.run({ limit: 200 }));
    // Review 78, finding 11: at the cap, a node with exactly that many concepts lists them all and says no more.
    Object.assign(A, { MAX_CONCEPTS: 2 });
    out.capped2 = await settle(() => D.run({ limit: 200 }));
    Object.assign(A, { MAX_CONCEPTS: 50 });

    // LW12: conceptsNotJudged cut at its cap, which a child may shrink: SEED has exactly two such concepts.
    out.notJudgedCap = {};
    for (const cap of [1, 2]) {
      Object.assign(A, { MAX_NOT_JUDGED: cap });
      const r = await settle(() => D.run({ limit: 200 }));
      out.notJudgedCap[cap] = r.threw ? r : { n: r.value.conceptsNotJudged.length, more: r.value.conceptsNotJudgedMore };
    }
    Object.assign(A, { MAX_NOT_JUDGED: 50 });

    `);
  })();
  return WALK;
}

/** LW10: the firmware folder pointed at an empty folder, which since story 110 no operation reads. */
let FWLESS = null;
function fwlessRun() {
  if (FWLESS) return FWLESS;
  FWLESS = childRun('lmw-fwless-', `
    const empty = require('path').join(require('os').tmpdir(), 'lmw-empty-firmware-' + process.pid);
    require('fs').mkdirSync(empty, { recursive: true });
    const firmware = require(ROOT + '/src/api/normalize/firmware.js');
    firmware.relAlias('CLASS_THREAD_INITIATION');
    firmware.firmwareDir = () => empty;
    const D = require(ROOT + '/src/operations/catalog/graph/list-misfits.js');
    out.answer = await settle(() => D.run({ limit: 200 }));
    require('fs').rmSync(empty, { recursive: true, force: true });
  `);
  return FWLESS;
}

// ── PROBE: a copy of SEED with the cases story 78's review asked for (wholeMisfitsGraph's addProbes) ──
let PROBE = null;
function probeRun() {
  if (PROBE) return PROBE;
  PROBE = (async () => {
    const { k, fw } = await seedRun();
    const file = await copyOf('lmw-probe-');
    const s = S.readState(file);
    const p = WM.addProbes(s, k, fw);
    G.writeState(file, s);
    const a = runOn(file, [list('p-owner', { limit: 200 }), list('p-everyone', { limit: 200, pov: 'everyone' })]);
    return { a, p, k, file, state: S.readState(file) };
  })();
  return PROBE;
}

/** Review 78, findings 9 and 10: the declaration over PROBE with WALK's bounds shrunk to a node a call, cursors followed. */
let SHRUNK = null;
function shrunkRun() {
  if (SHRUNK) return SHRUNK;
  SHRUNK = (async () => {
    const { file } = await probeRun();
    return childRun('lmw-shrunk-', `
    const rules = require(ROOT + '/src/operations/catalog/rules/_rules.js');
    rules.WALK = Object.freeze({ read: 2, items: 1, ms: 1e9 });
    const D = require(ROOT + '/src/operations/catalog/graph/list-misfits.js');
    const follow = async (limit) => {
      const pages = [];
      let cursor;
      for (let i = 0; i < 2000; i++) {
        const r = await settle(() => D.run({ limit, ...(cursor ? { cursor } : {}) }));
        if (r.threw) { pages.push(r); break; }
        pages.push(r.value);
        cursor = r.value.cursor;
        if (!cursor) break;
      }
      return pages;
    };
    out.pages = await follow(200);
    `, { from: file });
  })();
  return SHRUNK;
}

/** Review 78, finding 1: gadget's header by an author who is neither the instance's own nor scored. */
const UNSCORED = 'ce'.repeat(32);
let AUTHOR = null;
function authorRun() {
  if (AUTHOR) return AUTHOR;
  AUTHOR = (async () => {
    const { k } = await seedRun();
    const file = await copyOf('lmw-author-');
    const s = S.readState(file);
    const header = s.nodes.find((n) => n.props.tapestryKey === k.gadget);
    assert(header && !s.nodes.some((n) => n.labels.includes('NostrUser') && n.props.pubkey === UNSCORED) && ![TA, OWNER].includes(UNSCORED), 'setup: gadget\'s header is there, and its new author is neither own nor scored');
    header.props.pubkey = UNSCORED;
    G.writeState(file, s);
    const a = runOn(file, [list('a-owner', { limit: 200 }), list('a-everyone', { limit: 200, pov: 'everyone' })]);
    return { a };
  })();
  return AUTHOR;
}

/** Review 78, findings 5 and 8: walkAll over SEED, the graph changed at the walk's first read of the nodes' JSON. */
let CHANGE = null;
function changeRun() {
  if (CHANGE) return CHANGE;
  CHANGE = (async () => {
    const { k } = await seedRun();
    return childRun('lmw-change-', `
    const A = require(ROOT + '/src/operations/catalog/graph/_allMisfits.js');
    const GADGET = ${JSON.stringify(k.gadget)};
    const BOTH = ${JSON.stringify(k.both)};
    const BROKEN = ${JSON.stringify(WM.BROKEN_SCHEMA)};
    const isJsonRead = (c) => String(c).startsWith('UNWIND $keys AS key') && String(c).includes('n.tapestryOwnSections AS own');
    const pass = async (change) => {
      const st = G.readState(FILE);
      const raw = G.readerOver(st);
      let changed = false;
      const read = (cypher, params) => {
        if (change && !changed && isJsonRead(cypher)) { changed = true; change(st); }
        return raw(cypher, params);
      };
      const pov = await R.resolvePov(read, 'owner');
      const r = await settle(() => A.walkAll(read, { pov, limit: 200, from: null }));
      return { ...r, changed };
    };
    const header = (st) => st.nodes.find((n) => n.props.tapestryKey === GADGET);
    const schemaLinks = (st) => st.rels.filter((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === header(st).eid);
    out.base = await pass(null);
    // Gadget's schema swapped for one that doesn't compile, after the sorting.
    out.broken = await pass((st) => {
      for (const l of schemaLinks(st)) {
        const t = st.rels.filter((r) => r.from === l.from && r.type === 'HAS_TAG').map((r) => st.nodes.find((n) => n.eid === r.to)).find((n) => n && n.props.type === 'json');
        const j = JSON.parse(t.props.value);
        t.props.value = JSON.stringify(j.jsonSchema ? { ...j, jsonSchema: BROKEN } : BROKEN);
      }
    });
    // Gadget's schema node gone, after the sorting.
    out.gone = await pass((st) => { const links = new Set(schemaLinks(st)); st.rels = st.rels.filter((r) => !links.has(r)); });
    // Both deleted between the walk's read and its JSON read.
    out.deleted = await pass((st) => {
      const n = st.nodes.find((x) => x.props.tapestryKey === BOTH);
      st.nodes = st.nodes.filter((x) => x !== n);
      st.rels = st.rels.filter((r) => r.from !== n.eid && r.to !== n.eid);
    });
    `);
  })();
  return CHANGE;
}

/** Review 78, finding 3: an instance with no assistant key. */
let NOKEY = null;
function nokeyRun() {
  if (NOKEY) return NOKEY;
  NOKEY = childRun('lmw-nokey-', `
    out.ta = require(ROOT + '/src/utils/assistantKeys.js').getOwnerAssistantPubkey();
    const D = require(ROOT + '/src/operations/catalog/graph/list-misfits.js');
    // From everyone's point of view: with no assistant key, the owner's keeps none of the assistant's nodes.
    out.answer = await settle(() => D.run({ limit: 200, pov: 'everyone' }));
  `, { env: { TA_PUBKEY: '' } });
  return NOKEY;
}

// ── AC1 ──
test('LW1 [AC1, Decision 5]: with no concept the answer has today\'s ten keys and firmware, concepts, conceptsNotJudged and conceptsNotJudgedMore, and no other; concept is null; pov is the owner\'s', async () => {
  const d = await main('w-owner');
  assert(show(sorted(Object.keys(d))) === show(WHOLE_KEYS), `the answer is { ${WHOLE_KEYS.join(', ')} }; got ${show(sorted(Object.keys(d)))}`);
  assert(d.concept === null, `concept is null; got ${show(d.concept)}`);
  assert(d.pov && d.pov.name === 'owner', `the owner's point of view by default; got ${show(d.pov)}`);
  assert(show(d.pov) === show((await mainRun()).a.req('n-gadget').body.data.pov), `pov is the object a call with a concept answers; got ${show(d.pov)}`);
  assert(show(sorted(Object.keys(d.firmware))) === show(['elements', 'judged', 'misfits', 'notJudged', 'problem']), `firmware is { judged, misfits, notJudged, elements, problem }; got ${show(Object.keys(d.firmware))}`);
  assert(show(sorted(Object.keys(d.concepts))) === show(['seen', 'withSchema']), `concepts is { seen, withSchema }; got ${show(d.concepts)}`);
  assert(d.elements.length > 0 && d.stopped === null && d.cursor === null, `one page of 200 holds every misfit over SEED; got ${show({ n: d.elements.length, stopped: d.stopped, cursor: d.cursor })}`);
  for (const e of named(d)) assert(show(sorted(Object.keys(e))) === show(NODE_ENTRY_KEYS), `${e.name}: a node named is today's element and concepts and conceptsMore; got ${show(sorted(Object.keys(e)))}`);
  const dflt = await main('w-default');
  assert(dflt.concept === null && show(keysOf(dflt.elements)) === show(keysOf(d.elements).slice(0, dflt.elements.length)), `the default limit pages the same list; got ${show(keysOf(dflt.elements))}`);
});

test('LW2 [AC1, Decisions 1 and 2]: kept and leftOut count each keyed node some concept\'s thread reaches, once, from each point of view: a change entry and a node with no key are never walked', async () => {
  const { state } = await seedRun();
  const o = await main('w-owner');
  const e = await main('w-everyone');
  const owner = reachedOf(state, false);
  const every = reachedOf(state, true);
  assert(o.kept === owner.kept.length && o.leftOut === owner.all.length - owner.kept.length, `the owner's: kept ${owner.kept.length}, left out ${owner.all.length - owner.kept.length}, counted from the state; got ${show({ kept: o.kept, leftOut: o.leftOut })}`);
  assert(e.kept === every.all.length && e.leftOut === 0, `everyone's: kept ${every.all.length}, left out 0; got ${show({ kept: e.kept, leftOut: e.leftOut })}`);
  const { k } = await seedRun();
  assert(!owner.all.includes(k.underScrollEntry), 'the change entry under scroll is not among the nodes counted by hand either');
});

// ── AC2 ──
test('LW3 [AC2, done-when]: after graph link-set puts pet dog\'s superset under pet\'s, one call with no concept names Rex and Fido, each with pet a misfit and pet dog fitting; Tom isn\'t named; graph add-to-concept mends Rex; the single-concept calls agree', async () => {
  const p = await petRun();
  const before = whole(p.els.req('before'), 'before');
  assert(!byKey(named(before), p.rex) && !byKey(named(before), p.fido), `before the link, neither Rex nor Fido is named; got ${show(keysOf(named(before)))}`);
  const after = whole(p.linked.req('after'), 'after');
  const two = sorted([p.rex, p.fido]);
  assert(show(keysOf(after.elements)) === show(two), `after the link, Rex and Fido, each once, in tapestryKey order; got ${show(after.elements.map((e) => e.name))}`);
  assert(after.misfits === 2 && after.firmware.elements.length === 0, `misfits is 2, and nothing is firmware's; got ${show({ misfits: after.misfits, firmware: after.firmware.elements.length })}`);
  for (const e of after.elements) {
    assert(e.outcome === 'misfit' && e.findings.length === 1, `${e.name}: a misfit with one finding; got ${show(e)}`);
    const [f] = e.findings;
    assert(f.concept === p.pet && f.rule === RULE7 && f.code === 'invalid-fields' && messagesOf(f).every((m) => !NOTHING_CHANGED.test(m)), `${e.name}: its finding is ${RULE7}'s, naming pet, in tolerate's words; got ${show(f)}`);
    assert(/pet/.test(f.message), `${e.name}: the finding says the pet section is missing; got ${show(f.message)}`);
    assert(outcomeIn(e, p.pet) === 'misfit' && outcomeIn(e, p.dog) === 'fits', `${e.name}: concepts gives pet misfit and pet dog fits; got ${show(e.concepts)}`);
  }
  assert(!byKey(after.elements, p.tom), 'Tom fits pet and isn\'t named');
  const petOne = single(p.linked.req('pet'), 'pet');
  assert(show(keysOf(petOne.elements)) === show(two), `graph list-misfits on pet names the same two; got ${show(keysOf(petOne.elements))}`);
  for (const e of petOne.elements) assert(show(e.findings) === show(byKey(after.elements, e.tapestryKey).findings), `${e.name}: the same findings with pet named; got ${show(e.findings)}`);
  assert(single(p.linked.req('pet-dog'), 'pet-dog').elements.length === 0, 'graph list-misfits on pet dog names none');
  const mended = whole(p.mended.req('mended'), 'mended');
  assert(show(keysOf(mended.elements)) === show([p.fido]), `once Rex has its pet section, the call names Fido alone; got ${show(mended.elements.map((e) => e.name))}`);
});

test('LW4 [AC2, Decision 1]: from each point of view, the whole pass names exactly what the single-concept calls over every concept with a usable schema name together, each node with the same facts', async () => {
  const { a, headers } = await mainRun();
  for (const [pov, wid] of [['owner', 'w-owner'], ['everyone', 'w-everyone']]) {
    const w = await main(wid);
    const wholeTuples = new Set();
    for (const e of named(w)) {
      if (e.outcome === 'misfit') for (const f of e.findings) wholeTuples.add(show([e.tapestryKey, f.concept, f]));
      else wholeTuples.add(show([e.tapestryKey, e.outcome, e.problem]));
    }
    const unionTuples = new Set();
    const seen = new Map();
    let usable = 0;
    for (const h of headers) {
      const x = a.req(`c-${pov}-${h}`);
      if (x.status === 409 && x.body.code === 'no-schema') continue;
      const d = single(x, `c-${pov}-${h}`);
      usable++;
      assert(d.stopped === null, `c-${pov}-${h}: one page holds them all`);
      for (const e of d.elements) {
        if (e.outcome === 'misfit') for (const f of e.findings) unionTuples.add(show([e.tapestryKey, f.concept, f]));
        else unionTuples.add(show([e.tapestryKey, e.outcome, e.problem]));
        seen.set(e.tapestryKey, e);
      }
    }
    assert(usable >= 5, `${pov}: several concepts have usable schemas; got ${usable}`);
    const missing = [...unionTuples].filter((t) => !wholeTuples.has(t));
    const extra = [...wholeTuples].filter((t) => !unionTuples.has(t));
    assert(!missing.length && !extra.length, `${pov}: the whole pass names what the single calls name; missing ${show(missing.slice(0, 3)).slice(0, 600)}, extra ${show(extra.slice(0, 3)).slice(0, 600)}`);
    for (const e of named(w)) {
      const s = seen.get(e.tapestryKey);
      assert(s && show(nodeFacts(e)) === show(nodeFacts(s)) && e.keptIn === s.keptIn && e.problem === s.problem, `${pov}, ${e.name}: its five facts, keptIn and problem are the single call's; got ${show(e).slice(0, 300)}, single ${show(s).slice(0, 300)}`);
    }
  }
});

test('LW6 [AC2, Decision 5]: both, failing gadget and beagle, is named once with findings for each, in concepts\' order, rule 7\'s first within a concept; twoFaced is named with gadget and pet each a misfit', async () => {
  const { k } = await seedRun();
  const d = await main('w-owner');
  const b = d.elements.filter((e) => e.tapestryKey === k.both);
  assert(b.length === 1, `both is named once; got ${b.length}`);
  const [e] = b;
  assert(outcomeIn(e, k.beagle) === 'misfit' && outcomeIn(e, k.gadget) === 'misfit', `concepts gives beagle and gadget misfit; got ${show(e.concepts)}`);
  const order = e.concepts.map((c) => c.tapestryKey);
  const names = e.concepts.map((c) => c.name);
  assert(show(names) === show(sorted(names)), `concepts come by name; got ${show(names)}`);
  const fc = e.findings.map((f) => f.concept);
  assert(show(fc) === show([...fc].sort((x, y) => order.indexOf(x) - order.indexOf(y))), `findings follow concepts' order; got ${show(fc)} for ${show(order)}`);
  assert(fc.includes(k.beagle) && fc.includes(k.gadget), `findings name both; got ${show(fc)}`);
  for (const c of [k.beagle, k.gadget]) {
    const rules = e.findings.filter((f) => f.concept === c).map((f) => f.rule);
    assert(show(rules) === show([...rules].sort((x, y) => [RULE7, RULE10].indexOf(x) - [RULE7, RULE10].indexOf(y))), `within ${c}, rule 7's first; got ${show(rules)}`);
  }
  const tf = byKey(d.elements, k.twoFaced);
  assert(tf && outcomeIn(tf, k.gadget) === 'misfit' && outcomeIn(tf, k.pet) === 'misfit' && tf.findings.some((f) => f.concept === k.gadget) && tf.findings.some((f) => f.concept === k.pet), `twoFaced, whose gadget section lacks size and pet section lacks a description, is named with both; got ${show(tf).slice(0, 600)}`);
});

test('LW7 [AC2, Decision 1]: rule 10: a value a link doesn\'t allow is named with enumerated-value-allowed\'s finding; a node failing both rules for one concept has both, rule 7\'s first', async () => {
  const { a, ctx } = await enumRun();
  const d = whole(a.req('e-owner'), 'e-owner');
  const all = named(d);
  const four = byKey(all, ctx.el.grokFour);
  assert(four && four.findings.some((f) => f.rule === RULE10 && f.code === 'value-not-allowed' && f.concept === ctx.c.bot), `Grok Four's project is named with ${RULE10}'s finding, naming bot; got ${show(four).slice(0, 500)}`);
  const one = byKey(all, ctx.el.grokOne);
  const forBot = one ? one.findings.filter((f) => f.concept === ctx.c.bot).map((f) => f.rule) : [];
  assert(show(forBot) === show([RULE7, RULE10]), `Grok One fails both rules for bot: ${RULE7}'s then ${RULE10}'s; got ${show(one && one.findings)}`);
  const s = single(a.req('bot-owner'), 'bot-owner');
  for (const x of s.elements) {
    const w = byKey(all, x.tapestryKey);
    assert(w && show(w.findings.filter((f) => f.concept === ctx.c.bot)) === show(x.findings), `${x.name}: bot's findings are the single call's; got ${show(w && w.findings)}`);
  }
});

test('LW8 [AC2, Decision 1]: a node\'s JSON is read once a chunk, whatever its pairs; each concept is sorted once a call, however many chunks name it', async () => {
  const out = await walkRun();
  assert(!out.allError, `_allMisfits.js loads; got ${out.allError}`);
  const { one, many } = out.reads;
  assert(!one.threw && !many.threw, `the walks answer; got ${show(one.threw || many.threw).slice(0, 400)}`);
  assert(one.calls === 1 && one.walks === 1 && one.json === 1, `one call of one chunk reads the nodes' JSON once (one nodesWithJson); got ${show(one)}`);
  assert(many.json <= many.walks && many.json > 1, `chunks of 7: at most one nodesWithJson a chunk; got ${show(many)}`);
  assert(one.sortedTwice.length === 0 && many.sortedTwice.length === 0 && many.sorted === one.sorted && one.sorted > 0, `each concept the call meets is sorted once a call, however many chunks name it; got ${show({ one: one.sortedTwice, many: many.sortedTwice, sorted: [one.sorted, many.sorted] })}`);
});

// ── AC3 ──
test('LW5 [AC3, Decision 3]: firmware\'s own misfits come in their own list: the two firmware nodes lacking size and the firmware concept\'s header; none in the top-level list, nothing else under firmware; their counts apart', async () => {
  const { k } = await seedRun();
  const out = await walkRun();
  const fwKeys = new Set(out.firmwareKeys);
  const d = await main('w-owner');
  const misfits = d.firmware.elements.filter((e) => e.outcome === 'misfit');
  assert(show(sorted(keysOf(misfits))) === show(sorted([k.fwMisfitA, k.fwMisfitB, k.fwHeader])), `firmware.elements' misfits are the two firmware nodes and the header; got ${show(misfits.map((e) => e.name))}`);
  for (const e of misfits) assert(outcomeIn(e, k.gadget) === 'misfit', `${e.name}: gadget misfit; got ${show(e.concepts)}`);
  assert(byKey(d.firmware.elements, k.fwNoJson) && byKey(d.firmware.elements, k.fwNoJson).outcome === 'no-json', 'the firmware node with no json tag is named no-json under firmware');
  assert(d.firmware.elements.every((e) => fwKeys.has(e.tapestryKey)), `nothing but firmware's own is under firmware; got ${show(d.firmware.elements.filter((e) => !fwKeys.has(e.tapestryKey)).map((e) => e.name))}`);
  assert(d.elements.every((e) => !fwKeys.has(e.tapestryKey)), `no firmware node is in the top-level list; got ${show(d.elements.filter((e) => fwKeys.has(e.tapestryKey)).map((e) => e.name))}`);
  assert(d.firmware.misfits === 3 && d.firmware.judged >= 4 && show(d.firmware.notJudged) === show({ noJson: 1, unreadable: 0 }), `firmware: 3 misfits, judged counts the fitting one too, one no-json; got ${show(countsOf(d.firmware))}`);
  assert(d.firmware.problem === null, `firmware's nodes can be told apart: problem null; got ${show(d.firmware.problem)}`);
  const top = d.elements.filter((e) => e.outcome === 'misfit').length;
  assert(d.misfits === top, `the top-level misfits leave firmware's out; got ${d.misfits} for ${top}`);
});

test('LW10 [AC3, Decision 3; story 110]: with the firmware folder empty nothing changes, since the installed-firmware list, not the files, says what firmware made: firmware.problem is null; the two firmware nodes and the firmware concept\'s header stay under firmware', async () => {
  const { k } = await seedRun();
  const out = await fwlessRun();
  assert(out.answer && !out.answer.threw, `the call answers; got ${show(out.answer).slice(0, 500)}`);
  const d = out.answer.value;
  assert(d.firmware.problem === null, `firmware.problem is null; got ${show(d.firmware.problem)}`);
  assert(byKey(d.firmware.elements, k.fwMisfitA) && byKey(d.firmware.elements, k.fwMisfitB) && !byKey(d.elements, k.fwMisfitA) && !byKey(d.elements, k.fwMisfitB), `the two firmware nodes stay under firmware; got ${show(d.elements.map((e) => e.name))}`);
  assert(byKey(d.firmware.elements, k.fwHeader) && !byKey(d.elements, k.fwHeader), `the firmware concept's header stays under firmware; got ${show(d.firmware.elements.map((e) => e.name))}`);
});

// ── AC4 ──
test('LW11 [AC4, Decision 1]: scroll has no schema node: the call answers, never no-schema; an element of scroll and gadget is judged against gadget, scroll given no-schema; concepts counts the headers and those with one schema node', async () => {
  const { k, state } = await seedRun();
  const d = await main('w-owner');
  const sg = byKey(d.elements, k.scrollGadget);
  assert(sg && outcomeIn(sg, k.gadget) === 'misfit' && outcomeIn(sg, k.scroll) === 'no-schema' && sg.findings.every((f) => f.concept === k.gadget), `scrollGadget: gadget misfit, scroll no-schema, findings only gadget's; got ${show(sg).slice(0, 500)}`);
  assert(!byKey(named(d), k.scrolled), 'scrolled, in scroll alone, isn\'t named');
  assert(!d.conceptsNotJudged.some((c) => c.tapestryKey === k.scroll), 'scroll, with no schema node, isn\'t in conceptsNotJudged');
  assert(d.concepts.seen === headersOf(state).length && d.concepts.withSchema === withSchemaOf(state).length, `concepts: ${headersOf(state).length} seen, ${withSchemaOf(state).length} with one schema node; got ${show(d.concepts)}`);
  const ids = new Set(withSchemaOf(state).map((h) => h.props.tapestryKey));
  assert(ids.has(k.broken) && !ids.has(k.twoSchemas) && !ids.has(k.scroll), 'broken has one schema node; twoSchemas and scroll don\'t');
});

test('LW12 [AC4, Decision 1]: broken and twoSchemas are named in conceptsNotJudged, by key, with why; their elements aren\'t named', async () => {
  const { k } = await seedRun();
  const d = await main('w-owner');
  const nj = d.conceptsNotJudged;
  assert(show(keysOf(nj)) === show(sorted([k.broken, k.twoSchemas])), `conceptsNotJudged holds broken and twoSchemas, by key; got ${show(nj)}`);
  const b = nj.find((c) => c.tapestryKey === k.broken);
  const t = nj.find((c) => c.tapestryKey === k.twoSchemas);
  assert(b.name === 'broken' && /compile/.test(b.problem) && /broken/.test(b.problem), `broken: its name, and a problem that names it and says its schema doesn't compile; got ${show(b)}`);
  assert(t.name === 'two-schemas' && /more than one JSON schema node/.test(t.problem) && /two-schemas/.test(t.problem), `twoSchemas: a problem that names it and says it has more than one schema node; got ${show(t)}`);
  assert(!byKey(named(d), k.brokenOne) && !byKey(named(d), k.twoOne), 'their elements aren\'t named');
  assert(d.conceptsNotJudgedMore === false, 'over SEED there are no more than 50');
  const out = await walkRun();
  assert(show(out.notJudgedCap) === show({ 1: { n: 1, more: true }, 2: { n: 2, more: false } }), `with the cap at 1, one and more; at 2, exactly the two and no more; got ${show(out.notJudgedCap)}`);
});

test('LW9 [AC4, Decision 5]: with 55 concepts whose schemas can\'t be used, conceptsNotJudged holds the first 50 by key and conceptsNotJudgedMore is true', async () => {
  const { a, keys } = await brokenRun();
  const d = whole(a.req('b-all'), 'b-all');
  assert(show(keysOf(d.conceptsNotJudged)) === show(keys.slice(0, 50)), `the first 50 by key; got ${d.conceptsNotJudged.length} ${show(keysOf(d.conceptsNotJudged).slice(0, 3))}`);
  assert(d.conceptsNotJudgedMore === true, 'conceptsNotJudgedMore is true');
});

test('LW13 [AC5, Decision 5]: JSON that isn\'t there or can\'t be read is named apart, its usable concepts not-judged, counted in notJudged, never a misfit; onlyScroll, whose one concept has no schema, is named nowhere', async () => {
  const { k } = await seedRun();
  const d = await main('w-owner');
  const mute = byKey(d.elements, k.mute);
  const garble = byKey(d.elements, k.garble);
  assert(mute && mute.outcome === 'no-json' && garble && garble.outcome === 'unreadable-json', `mute is no-json and garble unreadable-json; got ${show([mute && mute.outcome, garble && garble.outcome])}`);
  for (const e of [mute, garble]) {
    assert(e.findings.length === 0 && typeof e.problem === 'string' && e.problem.length > 0, `${e.name}: no findings, a problem; got ${show(e)}`);
    assert(outcomeIn(e, k.beagle) === 'not-judged', `${e.name}: beagle not-judged; got ${show(e.concepts)}`);
  }
  const top = d.elements;
  assert(d.notJudged.noJson === top.filter((e) => e.outcome === 'no-json').length && d.notJudged.unreadable === top.filter((e) => e.outcome === 'unreadable-json').length, `notJudged counts them; got ${show(d.notJudged)}`);
  assert(d.misfits === top.filter((e) => e.outcome === 'misfit').length, 'misfits counts only the misfits');
  assert(!byKey(named(d), k.onlyScroll), 'onlyScroll is named nowhere');
});

// ── AC6 ──
test('LW14 [AC6, Decision 2]: a node a page: following the cursors names every misfit of both lists once, in order within each, no page holding more than one in either; the last page\'s totals are a full pass\'s; the route\'s first two pages are the declaration\'s', async () => {
  const out = await walkRun();
  assert(!out.allError, `_allMisfits.js loads; got ${out.allError}`);
  const full = await main('w-owner');
  const pages = out.pages;
  assert(pages.length > 3 && pages.every((p) => !p.threw), `the pages answer; got ${pages.length} pages, ${String(show(pages.find((p) => p.threw) || pages[pages.length - 1])).slice(0, 500)}`);
  const top = pages.flatMap((p) => keysOf(p.elements));
  const fw = pages.flatMap((p) => keysOf(p.firmware.elements));
  assert(show(top) === show(keysOf(full.elements)) && show(fw) === show(keysOf(full.firmware.elements)), `the pages together name what one page of 200 names, each once, in order; got ${top.length} and ${fw.length}`);
  assert(pages.every((p) => p.elements.length <= 1 && p.firmware.elements.length <= 1), 'no page holds more than one in either list');
  assert(pages.some((p) => p.elements.length === 1 && p.firmware.elements.length === 1), 'a page may hold one of each');
  const last = pages[pages.length - 1];
  assert(last.stopped === null && last.cursor === null && show(countsOf(last)) === show(countsOf(full)) && show(countsOf(last.firmware)) === show(countsOf(full.firmware)), `the last page gives the totals; got ${show({ stopped: last.stopped, top: countsOf(last), fw: countsOf(last.firmware) })}`);
  for (const p of pages.slice(0, -1)) assert(p.stopped === 'page-full' && typeof p.cursor === 'string', `a page before the last stopped page-full; got ${show(p.stopped)}`);
  const { b } = await cursorsRun();
  assert(show(await main('w-limit1')) === show(pages[0]), 'the route\'s first page is the declaration\'s');
  assert(show(whole(b.req('x-page2'), 'x-page2')) === show(pages[1]), 'and its second');
});

test('LW15 [AC6, Decision 3]: limit is each list\'s: with limit 2, firmware\'s list holds two and the top-level what came before the third firmware misfit; page-full; the node with no room is the next page\'s first in its list', async () => {
  const { k } = await seedRun();
  const d = await main('w-limit2');
  assert(show(keysOf(d.firmware.elements)) === show([k.fwMisfitA, k.fwMisfitB]), `firmware's list holds A and B; got ${show(d.firmware.elements.map((e) => e.name))}`);
  assert(show(keysOf(d.elements)) === show([k.both, k.scrollGadget]), `the top-level holds both and scrollGadget, which came before the header; got ${show(d.elements.map((e) => e.name))}`);
  assert(d.stopped === 'page-full' && typeof d.cursor === 'string', `page-full; got ${show(d.stopped)}`);
  const { b } = await cursorsRun();
  const next = whole(b.req('x-next'), 'x-next');
  assert(next.firmware.elements.length && next.firmware.elements[0].tapestryKey === k.fwHeader, `the header is the next page's first in firmware's list; got ${show(next.firmware.elements.map((e) => e.name))}`);
});

test('LW16 [AC6, Decision 2]: the walk stops item-limit after its items, time-limit after one read, and each next carries on to the same totals; one call with WALK\'s bounds is the route\'s answer', async () => {
  const out = await walkRun();
  assert(!out.allError, `_allMisfits.js loads; got ${out.allError}`);
  const { state } = await seedRun();
  const order = reachedOf(state, false).kept;
  assert(out.one.length === 1 && !out.one[0].threw && out.one[0].stopped === null && out.one[0].next === null, `one call with WALK's bounds ends: stopped and next null; got ${show(out.one).slice(0, 500)}`);
  const one = out.one[0];
  const route = await main('w-owner');
  assert(show(one.page) === show(route.elements) && show(one.firmwarePage) === show(route.firmware.elements), 'the route answers what one walk answers');
  const POSITION = ['after', 'firmware', 'judged', 'misfits', 'noJson', 'unreadable'];
  const check = (calls, what, stop, step) => {
    assert(calls.length > 1 && calls.every((c) => !c.threw), `${what}: the walk stops more than once and reaches the end; got ${calls.length} ${show(calls.find((c) => c.threw) || '').slice(0, 400)}`);
    assert(show(calls.flatMap((c) => c.page)) === show(one.page) && show(calls.flatMap((c) => c.firmwarePage)) === show(one.firmwarePage), `${what}: the calls together name what one call names`);
    const last = calls[calls.length - 1];
    assert(show(last.counts) === show(one.counts) && show(last.firmwareCounts) === show(one.firmwareCounts), `${what}: the last gives the totals; got ${show([last.counts, last.firmwareCounts])}`);
    calls.slice(0, -1).forEach((c, i) => {
      assert(c.stopped === stop, `${what}: call ${i + 1} stopped ${stop}; got ${show(c.stopped)}`);
      assert(c.next && show(sorted(Object.keys(c.next))) === show(POSITION), `${what}: next is a position; got ${show(c.next)}`);
      assert(c.next.after === order[step * (i + 1) - 1], `${what}: call ${i + 1} handled ${step} nodes a call, every node walked counting: after is ${order[step * (i + 1) - 1]}; got ${c.next.after}`);
    });
  };
  check(out.items, 'bounds { read: 2, items: 3 }', 'item-limit', 3);
  check(out.time, 'bounds { read: 2, ms: 1000 }, a clock 1 s a look', 'time-limit', 2);
  // ADR 0078 Measured: with `$after IS NULL OR …` Neo4j scanned every node and sorted; a plain range on '' seeks the
  // tapestry_key index in order and stops at the limit.
  const firsts = out.firstAfters.slice(0, 3);
  assert(out.afters.length > 3 && show(firsts) === show(['', '', '']), `each walk's first WG1 read is sent after: ''; got ${show(firsts)}`);
  assert(out.afters.every((a) => typeof a === 'string'), `no WG1 read is sent after null or without it; got ${show(out.afters.filter((a) => typeof a !== 'string'))}`);
  assert(/e\.tapestryKey > \$after/.test(out.wg1) && !/\$after IS NULL/.test(out.wg1), `WG1 tests e.tapestryKey > $after alone; got ${show(out.wg1)}`);
});

test('LW17 [AC6, Decision 2]: a whole-graph cursor is refused with a concept, a single-concept one without, one from the other point of view, text that doesn\'t parse, and a position lacking firmware or holding a negative count; a well-made one is taken', async () => {
  const { b } = await cursorsRun();
  for (const id of ['x-whole-with-concept', 'x-single-without', 'x-other-pov', 'x-garbage', 'x-no-firmware', 'x-negative', 'x-crafted-concept-scope', 'x-after-empty', 'x-after-number', 'x-extra-key']) refused(b.req(id), id, 400, 'invalid-cursor', 'cursor');
  const t = whole(b.req('x-after-text'), 'x-after-text');
  assert(t.judged === 1 && t.misfits === 1 && t.elements.length === 0 && t.cursor === null, `an after that is text but no UUID is taken: WG1 only compares it, and no key sorts after it; got ${show(countsOf(t))}`);
  const d = whole(b.req('x-crafted'), 'x-crafted');
  assert(d.judged >= 1 && d.misfits >= 1, `a position made with the whole-graph scope is taken, its counts carried on; got ${show(countsOf(d))}`);
});

// ── AC7 ──
test('LW18 [AC7, Decision 2]: ace, the admin\'s, whose author isn\'t scored, is named from everyone\'s point of view and not the owner\'s; kept and leftOut move with it; a value\'s verdict is the same from both', async () => {
  const { k } = await seedRun();
  const o = await main('w-owner');
  const e = await main('w-everyone');
  assert(!byKey(named(o), k.ace) && byKey(named(e), k.ace), 'ace is named from everyone\'s point of view only');
  assert(byKey(named(e), k.ace).keptIn === 'beside', 'its section is kept beside its letter');
  assert(e.kept > o.kept && e.kept === o.kept + o.leftOut, `kept and leftOut move with the point of view; got ${show({ o: [o.kept, o.leftOut], e: [e.kept, e.leftOut] })}`);
  const { a, ctx } = await enumRun();
  const eo = whole(a.req('e-owner'), 'e-owner');
  const ee = whole(a.req('e-everyone'), 'e-everyone');
  const five = byKey(named(ee), ctx.el.grokFive);
  assert(five && show(five.findings) === show(byKey(named(eo), ctx.el.grokFive).findings), `Grok Five's verdict is the same from both points of view; got ${show(five).slice(0, 400)}`);
});

// ── AC8 ──
test('LW19 [AC8, Decision 5]: with concept set to gadget, beagle and scroll, the answer and the refusal are byte for byte the run before this story\'s; a named concept\'s answer has none of the new keys', async () => {
  const out = await walkRun();
  const { a } = await mainRun();
  for (const id of ['n-gadget', 'n-beagle', 'n-gadget-1']) {
    const x = a.req(id);
    const before = out.before[id];
    assert(before && !before.threw, `${id}: the fixture's run answers; got ${show(before).slice(0, 400)}`);
    assert(x.status === 200 && show(x.body.data) === show(before.value), `${id}: the route's answer is byte for byte the run before this story's; got ${show(x.body.data).slice(0, 400)}, before ${show(before.value).slice(0, 400)}`);
    assert(show(sorted(Object.keys(x.body.data))) === show(TEN) && x.body.data.elements.every((e) => !('concepts' in e)), `${id}: today's ten keys, and no element has concepts`);
  }
  const x = a.req('n-scroll');
  const before = out.before['n-scroll'];
  assert(before.threw && x.status === 409 && x.body.code === before.code && x.body.error === before.message && x.body.input === (before.extra || {}).input, `n-scroll: refused as before, byte for byte; got ${show(x.body)}, before ${show(before)}`);
});

// ── AC9 ──
test('LW20 [AC9, Decision 6]: concept isn\'t required and says what leaving it out does; the summary is Decision 6\'s; the description names firmware, concepts, conceptsNotJudged, limit for each list, the cursor\'s mode, link-set and add-to-concept; nothing published holds a task id or says "rule 10"', () => {
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  assert(decl.inputs.concept.required !== true, `concept isn't required; got ${show(decl.inputs.concept)}`);
  assert(/Leave it out to judge every concept/.test(decl.inputs.concept.description), `concept's description says what leaving it out does; got ${show(decl.inputs.concept.description)}`);
  assert(decl.summary === SUMMARY, `the summary is Decision 6's; got ${show(decl.summary)}`);
  const text = [].concat(decl.description).join(' ');
  for (const part of ['`firmware`', "each node's `concepts`", '`not-judged`', '`conceptsNotJudged`', 'each of the two lists', 'up to twice `limit`', 'whoever wrote its header', 'links between its sets', 'only in the mode that gave it', 'graph link-set', 'graph add-to-concept', 'rules check has no scan', 'With `concept`, the elements of that concept', 'with the same concept, or none, and the same pov']) {
    assert(text.includes(part), `the description says ${show(part)}; got ${show(text.slice(0, 600))}`);
  }
  // Review 78, finding 13: stopped's words give WALK's bounds.
  const { WALK: BOUNDS } = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
  const stopped = decl.result.schema.properties.stopped.description;
  assert(stopped.includes(`handled ${BOUNDS.items.toLocaleString('en-US')} nodes`) && stopped.includes(`${BOUNDS.ms / 1000} seconds`), `stopped's description gives WALK's bounds; got ${show(stopped)}`);
  const published = [decl.summary, text, show(decl.inputs), show(decl.result)].join(' ');
  for (const re of TASK_ID) assert(!re.test(published), `nothing published names a task id (${re}); got ${show((published.match(new RegExp(`.{0,60}${re.source}.{0,20}`)) || [''])[0])}`);
  assert(!/\brule 10\b/.test(published), 'nothing published says "rule 10"');
});

test('LW21 [AC9, Decision 5]: every answer of both modes validates against the declared result; its required lists are today\'s; the new parts are declared and not required; a node\'s concepts are cut at the cap and say so', async () => {
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(show(sorted(schema.required)) === show(TEN), `the result requires today's ten; got ${show(schema.required)}`);
  const P = schema.properties;
  const item = P.elements.items;
  assert(show(sorted(item.required)) === show(ELEMENT_KEYS), `an element requires today's nine; got ${show(item.required)}`);
  assert(P.concept.nullable === true, `concept is nullable; got ${show(P.concept)}`);
  for (const key of ['firmware', 'concepts', 'conceptsNotJudged', 'conceptsNotJudgedMore']) assert(P[key] && !schema.required.includes(key), `${key} is declared and not required`);
  for (const key of ['concepts', 'conceptsMore']) assert(item.properties[key] && !item.required.includes(key), `an element's ${key} is declared and not required`);
  const entry = item.properties.concepts.items;
  assert(show(sorted(entry.properties.outcome.enum)) === show(['fits', 'misfit', 'no-schema', 'not-judged']), `a concept's outcome is fits, misfit, no-schema or not-judged; got ${show(entry.properties.outcome)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const m = (await mainRun()).a;
  const c = (await cursorsRun()).b;
  const p = await petRun();
  const e = (await enumRun()).a;
  const out = await walkRun();
  const answers = [
    ...['w-owner', 'w-owner-named', 'w-everyone', 'w-default', 'w-admin', 'w-limit1', 'w-limit2', 'n-gadget', 'n-beagle', 'n-gadget-1'].map((id) => [id, m.req(id).body.data]),
    ...(await mainRun()).headers.map((h) => [`c-owner-${h}`, m.req(`c-owner-${h}`)]).filter(([, x]) => x.status === 200).map(([id, x]) => [id, x.body.data]),
    ['x-next', c.req('x-next').body.data], ['x-page2', c.req('x-page2').body.data], ['x-crafted', c.req('x-crafted').body.data],
    ['before', p.els.req('before').body.data], ['after', p.linked.req('after').body.data], ['mended', p.mended.req('mended').body.data],
    ['e-owner', e.req('e-owner').body.data], ['e-everyone', e.req('e-everyone').body.data],
    ['b-all', (await brokenRun()).a.req('b-all').body.data],
    ...out.pages.map((x, i) => [`page ${i + 1}`, x]),
  ];
  for (const [id, d] of answers) assert(d && valid(d), `${id}'s answer validates; got ${show(valid.errors).slice(0, 500)}`);
  assert(out.capped && !out.capped.threw, `the capped call answers; got ${show(out.capped).slice(0, 300)}`);
  const capped = out.capped.value;
  assert(valid(capped), `the capped answer validates; got ${show(valid.errors).slice(0, 500)}`);
  const { k } = await seedRun();
  const both = byKey(capped.elements, k.both);
  assert(both && both.concepts.length === 1 && both.conceptsMore === true && both.findings.some((f) => f.concept === k.beagle) && both.findings.some((f) => f.concept === k.gadget), `with the cap at 1, both lists one concept, says there are more, and its findings still name both; got ${show(both).slice(0, 500)}`);
  const full = byKey((await main('w-owner')).elements, k.both);
  assert(full.conceptsMore === false, 'under the cap, conceptsMore is false');
  const two = out.capped2 && !out.capped2.threw ? byKey(out.capped2.value.elements, k.both) : null;
  assert(two && two.concepts.length === 2 && two.conceptsMore === false, `with the cap at 2, both's two concepts are listed and conceptsMore is false; got ${show(two || out.capped2).slice(0, 400)}`);
});

test('LW22 [AC9, Decision 6]: the catalog\'s row gives concept?, names ADR 0078 and holds no task id; /docs lists concept as optional', () => {
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-misfits` |')) || '';
  assert(/`concept\?`/.test(row) && /0078/.test(row) && /`concept`/.test(row), `the row gives concept?, names ADR 0078, and names the input concept; got ${show(row.slice(0, 400))}`);
  for (const re of TASK_ID) assert(!re.test(row), `the row names no task id (${re})`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p.get.parameters.find((x) => x.name === 'concept')) + 'TEXT:' + JSON.stringify(JSON.stringify(p)));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('lmw-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1] || '';
  const [param, text] = line.split('TEXT:');
  const concept = param ? JSON.parse(param) : null;
  assert(concept && concept.required !== true, `/docs lists concept, not required; got ${show(concept)} ${(child.stderr || '').slice(-300)}`);
  for (const re of TASK_ID) assert(!re.test(JSON.parse(text || '""')), `/docs names no task id (${re})`);
});

// ── AC10 ──
test('LW23 [AC10, Decision 5]: a read: the graph unchanged, no change entry, nothing signed; a visitor 401, a stranger 403, an admin reads what the owner reads; the command answers the route\'s answer; clients/cli holds nothing about list-misfits\' inputs', async () => {
  const { a, before, after } = await mainRun();
  assert(graphOf(after) === graphOf(before) && entriesIn(after).length === entriesIn(before).length, 'the graph is as it was, and no change entry is recorded');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs or reads a key; the spy saw ${show(a.spy)}`);
  assert(a.req('w-visitor').status === 401 && a.req('w-stranger').status === 403, `a visitor 401, a stranger 403; got ${a.req('w-visitor').status}, ${a.req('w-stranger').status}`);
  assert(show(await main('w-admin')) === show(await main('w-owner')), 'an admin reads what the owner reads');
  const c = a.cmd('cli');
  assert(c.code === 0, `tapestry graph list-misfits exits 0; got ${c.code} ${String(c.stderr).slice(-300)}`);
  assert(show(JSON.parse(c.stdout).data) === show(await main('w-owner')), 'the command answers the route\'s answer');
  const cliDir = path.join(ROOT, 'clients/cli');
  // The skill is no code of the CLI's, and since ADR graph-operations-first-slice/0092 it names operations, each held to
  // the catalog by help-matches-answers' HM19, HM20 and HM23.
  const files = fs.existsSync(cliDir) ? require('../../helpers/discoverSuites').filesUnder(cliDir).filter((f) => /\.(js|mjs|cjs|ts|md|json)$/.test(f) && f !== path.join(cliDir, 'skill', 'SKILL.md')) : [];
  const lines = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => /list-misfits/.test(l)).map((l) => `${path.relative(ROOT, f)}: ${l.trim()}`));
  assert(lines.length === 0, `the external CLI needs no change: nothing in clients/cli names list-misfits; got ${show(lines.slice(0, 3))}`);
});

// ── AC12 ──
test('LW24 [AC12, Implementation notes]: _allMisfits.js calls judgePairs and judges nothing itself; _misfits.js keeps judgePairs and judgeChunk', () => {
  needDecl();
  const src = fs.readFileSync(ALL, 'utf8');
  assert(/judgePairs\(/.test(src), '_allMisfits.js calls judgePairs');
  assert(!src.includes(RULE7) && !src.includes(RULE10) && !/findingsOf\(/.test(src), '_allMisfits.js names neither rule and calls no findingsOf');
  const m = fs.readFileSync(MISFITS, 'utf8');
  assert(/async function judgePairs\(read, pairs\)/.test(m) && /async function judgeChunk\(judge, concept, rows\)/.test(m), '_misfits.js keeps judgePairs and judgeChunk');
  const walk = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/_walk.js'), 'utf8');
  assert(/function reachedPageOf\(/.test(walk) && /function reachedCountOf\(/.test(walk), '_walk.js holds WG0 and WG1, beside the other class-thread statements');
});

// ── Review 78's findings ──
test('LW25 [AC7, Decision 1; review 78, finding 1]: the point of view picks nodes, never concepts: with gadget\'s header by an author neither own nor scored, gadget still judges the nodes it reaches, and each answer is as before, from both points of view', async () => {
  const { k } = await seedRun();
  const { a } = await authorRun();
  for (const [id, was] of [['a-owner', 'w-owner'], ['a-everyone', 'w-everyone']]) {
    const d = whole(a.req(id), id);
    const both = byKey(d.elements, k.both);
    assert(both && outcomeIn(both, k.gadget) === 'misfit' && both.findings.some((f) => f.concept === k.gadget), `${id}: both is named with gadget a misfit; got ${show(both).slice(0, 400)}`);
    assert(show(d) === show(await main(was)), `${id}: the answer is the one with gadget's header by the instance's assistant; got ${show(countsOf(d))}, before ${show(countsOf(await main(was)))}`);
  }
});

// The install never puts a node at a set link's stand-in address: it gives the real node a random d-tag, and marks it
// firmware's by the install record it writes on it (ADR graph-operations-first-slice/0095). So a node at the stand-in
// address with no record is the person's, and stays in the top-level list.
test('LW26 [AC3, Decision 3; review 78, finding 2; ADR 0095]: a node at the stand-in address firmware\'s target gives a set\'s link, with no install record, is the person\'s, since the install never puts a node there: with no json tag it is named in the top-level list as no-json and counted there', async () => {
  const { fw } = await seedRun();
  const { p, a } = await probeRun();
  assert(fw.letters.length > 0 && fw.letters.includes(p.setLinkAddress), `setup: the address is one firmware's install gives a set's relationship letter; got ${show(p.setLinkAddress)}`);
  const d = whole(a.req('p-owner'), 'p-owner');
  const m = await main('w-owner');
  const e = byKey(d.elements, p.setLink);
  assert(e && e.outcome === 'no-json' && e.address === p.setLinkAddress, `the set-link node is in the top-level list, no-json; got ${show(e)}`);
  assert(!byKey(d.firmware.elements, p.setLink), 'it is not under firmware');
  assert(d.notJudged.noJson === m.notJudged.noJson + 1 && show(d.firmware.notJudged) === show(m.firmware.notJudged), `it is counted in the top-level notJudged; got ${show([d.notJudged, d.firmware.notJudged])}`);
});

test('LW27 [AC3, Decision 3; review 78, finding 3]: with no assistant key, firmware.problem says so and firmware\'s nodes come in the top-level list, its concepts\' headers too, as the words say (LW10 holds the header under firmware when only the folder fails)', async () => {
  const { k } = await seedRun();
  const out = await nokeyRun();
  assert(out.ta === null, `setup: the child has no assistant key; got ${show(out.ta)}`);
  assert(out.answer && !out.answer.threw, `the call answers; got ${show(out.answer).slice(0, 500)}`);
  const d = out.answer.value;
  assert(d.firmware.problem === 'this instance has no assistant key', `firmware.problem says why; got ${show(d.firmware.problem)}`);
  assert(byKey(d.elements, k.fwMisfitA) && byKey(d.elements, k.fwMisfitB), `the two firmware nodes are in the top-level list; got ${show(d.elements.map((e) => e.name))}`);
  assert(byKey(d.elements, k.fwHeader) && d.firmware.elements.length === 0, `the firmware concept's header too, and nothing is under firmware; got ${show(d.firmware.elements.map((e) => e.name))}`);
  delete require.cache[require.resolve(DECL)];
  const words = require(DECL).result.schema.properties.firmware.properties.problem.description;
  assert(/no assistant key, every node is in elements/.test(words) && /all but its concepts' headers/.test(words), `firmware.problem's words say what each cause leaves in elements; got ${show(words)}`);
});

test('LW28 [AC4, AC5, Decision 5; review 78, finding 4]: judged counts, by hand, the kept nodes a usable concept reaches whose JSON reads, firmware\'s own apart; kept less both lists\' judged and notJudged is the kept nodes no usable concept reaches', async () => {
  const { k, state } = await seedRun();
  const out = await walkRun();
  const fwKeys = new Set(out.firmwareKeys);
  const usable = new Set(withSchemaOf(state).map((h) => h.props.tapestryKey).filter((h) => h !== k.broken));
  for (const [everyone, id] of [[false, 'w-owner'], [true, 'w-everyone']]) {
    const d = await main(id);
    const r = reachedOf(state, everyone);
    const zero = () => ({ judged: 0, noJson: 0, unreadable: 0 });
    const t = { own: zero(), fw: zero(), none: 0 };
    for (const key of r.kept) {
      if (![...r.concepts.get(key)].some((c) => usable.has(c))) { t.none++; continue; }
      const c = fwKeys.has(key) ? t.fw : t.own;
      const how = jsonOf(state, r.nodes.get(key));
      if (how === 'no-json') c.noJson++;
      else if (how === 'unreadable') c.unreadable++;
      else c.judged++;
    }
    assert(d.judged === t.own.judged && d.firmware.judged === t.fw.judged, `${id}: judged ${t.own.judged} and firmware's ${t.fw.judged}, by hand; got ${d.judged} and ${d.firmware.judged}, notJudged ${show([d.notJudged, d.firmware.notJudged])} for ${show(t)}`);
    assert(show(d.notJudged) === show({ noJson: t.own.noJson, unreadable: t.own.unreadable }) && show(d.firmware.notJudged) === show({ noJson: t.fw.noJson, unreadable: t.fw.unreadable }), `${id}: notJudged by hand; got ${show([d.notJudged, d.firmware.notJudged])} for ${show(t)}`);
    const rest = d.kept - d.judged - d.notJudged.noJson - d.notJudged.unreadable - d.firmware.judged - d.firmware.notJudged.noJson - d.firmware.notJudged.unreadable;
    assert(t.none > 0 && rest === t.none, `${id}: kept less both lists' counts is the ${t.none} kept nodes no usable concept reaches; got ${rest}`);
  }
});

test('LW29 [AC4, Decision 1; review 78, finding 5]: a schema that changes between the sorting and the judging: one that no longer compiles joins conceptsNotJudged in rule 7\'s words; one whose node is gone doesn\'t; either way both is named for beagle alone, gadget no-schema, and a node gadget alone reaches is passed over', async () => {
  const { k } = await seedRun();
  const out = await changeRun();
  for (const id of ['base', 'broken', 'gone']) assert(out[id] && !out[id].threw && out[id].changed === (id !== 'base'), `${id}: the walk answers, the graph changed in it; got ${show(out[id]).slice(0, 400)}`);
  const nj = (r) => r.conceptsNotJudged.map((c) => c.tapestryKey);
  assert(!nj(out.base.value).includes(k.gadget), 'setup: unchanged, gadget is usable');
  const b = out.broken.value;
  const g = out.gone.value;
  const gb = b.conceptsNotJudged.find((c) => c.tapestryKey === k.gadget);
  assert(gb && /compile/.test(gb.problem), `a schema that no longer compiles: gadget is in conceptsNotJudged, saying so; got ${show(b.conceptsNotJudged)}`);
  assert(!nj(g).includes(k.gadget), `a schema node gone: gadget isn't in conceptsNotJudged; got ${show(g.conceptsNotJudged)}`);
  for (const [what, r] of [['broken', b], ['gone', g]]) {
    const both = byKey(r.page, k.both);
    assert(both && outcomeIn(both, k.gadget) === 'no-schema' && outcomeIn(both, k.beagle) === 'misfit' && both.findings.length > 0 && both.findings.every((f) => f.concept === k.beagle), `${what}: both is named for beagle alone, gadget no-schema; got ${show(both).slice(0, 500)}`);
    assert(!byKey(r.firmwarePage, k.fwMisfitA) && !byKey(r.page, k.fwMisfitA), `${what}: Firmware A, which gadget alone reaches, is passed over`);
    assert(r.counts.judged < out.base.value.counts.judged, `${what}: fewer nodes judged; got ${r.counts.judged} for ${out.base.value.counts.judged}`);
  }
});

test('LW30 [AC5, Decision 1; review 78, finding 8]: a node deleted between the walk\'s read and its JSON read is named nowhere and counted nowhere, and the call answers', async () => {
  const { k } = await seedRun();
  const out = await changeRun();
  assert(out.deleted && !out.deleted.threw && out.deleted.changed, `the walk answers; got ${show(out.deleted).slice(0, 400)}`);
  const d = out.deleted.value;
  const base = out.base.value;
  assert(byKey(base.page, k.both), 'setup: unchanged, both is named');
  assert(!byKey(d.page, k.both) && !byKey(d.firmwarePage, k.both), 'both is named nowhere');
  assert(d.counts.judged === base.counts.judged - 1 && d.counts.misfits === base.counts.misfits - 1 && show(d.counts.notJudged) === show(base.counts.notJudged) && show(d.firmwareCounts) === show(base.firmwareCounts), `both is counted nowhere; got ${show([d.counts, d.firmwareCounts])} for ${show([base.counts, base.firmwareCounts])}`);
});

test('LW31 [AC4, Decision 1; review 78, finding 6]: a concept whose schema asks of an empty JSON only graphContext, which the derive step builds, is usable: its element that fails a field is named, and it isn\'t in conceptsNotJudged', async () => {
  const { p, a } = await probeRun();
  const d = whole(a.req('p-owner'), 'p-owner');
  assert(!d.conceptsNotJudged.some((c) => c.tapestryKey === p.waits), `waits isn't in conceptsNotJudged; got ${show(d.conceptsNotJudged)}`);
  const w = byKey(d.elements, p.waitsOne);
  assert(w && outcomeIn(w, p.waits) === 'misfit' && w.findings.some((f) => f.concept === p.waits && f.rule === RULE7), `Waits One is named, a misfit of waits; got ${show(w).slice(0, 500)}`);
});

test('LW32 [AC1, AC2, Decisions 1, 2 and 5; review 78, findings 7 and 12]: the thread\'s shape: a concept that is only a ListHeader, a node two propagations down, and a thread whose first node isn\'t a superset; concepts counts schema nodes, not links, and no change entry', async () => {
  const { k } = await seedRun();
  const { p, a, state } = await probeRun();
  for (const [everyone, id] of [[false, 'p-owner'], [true, 'p-everyone']]) {
    const d = whole(a.req(id), id);
    const r = reachedOf(state, everyone);
    assert(r.all.includes(p.listOnlyOne) && r.all.includes(p.deepOne) && !r.all.includes(p.strayOne), 'setup: by hand, a thread reaches List Only One and Deep One and none Stray One');
    assert(d.kept === r.kept.length && d.leftOut === r.all.length - r.kept.length, `${id}: kept ${r.kept.length} and leftOut ${r.all.length - r.kept.length}, by hand; got ${show([d.kept, d.leftOut])}`);
    const lo = byKey(d.elements, p.listOnlyOne);
    assert(lo && outcomeIn(lo, p.listOnly) === 'misfit', `${id}: List Only One, under a header that is only a ListHeader, is a misfit of it; got ${show(lo).slice(0, 400)}`);
    const deep = byKey(d.elements, p.deepOne);
    assert(deep && outcomeIn(deep, k.gadget) === 'misfit', `${id}: Deep One, in a set of a set of gadget's superset, is a misfit of gadget; got ${show(deep).slice(0, 400)}`);
    assert(!byKey(named(d), p.strayOne), `${id}: Stray One is named nowhere`);
    const ids = new Set(withSchemaOf(state).map((h) => h.props.tapestryKey));
    assert(ids.has(k.gadget) && headersOf(state).some((h) => h.props.tapestryKey === p.listOnly) && !headersOf(state).some((h) => h.props.tapestryKey === p.headerEntry), 'setup: gadget, its one schema node linked twice, has one schema node; a ListHeader alone is a header; a change entry labelled ConceptHeader isn\'t');
    assert(d.concepts.seen === headersOf(state).length && d.concepts.withSchema === withSchemaOf(state).length, `${id}: concepts: ${headersOf(state).length} seen, ${withSchemaOf(state).length} with one schema node; got ${show(d.concepts)}`);
    const both = byKey(d.elements, k.both);
    assert(!d.conceptsNotJudged.some((c) => c.tapestryKey === k.gadget) && both && outcomeIn(both, k.gadget) === 'misfit', `${id}: gadget is still judged`);
  }
});

test('LW33 [AC6, Decision 2; review 78, findings 9 and 10]: with WALK shrunk to a node a call, the declaration answers a cursor for item-limit as LW14 holds it for page-full, a key that isn\'t a UUID doesn\'t stop the pass, and every cursor carries on from a node a thread reaches', async () => {
  const out = await shrunkRun();
  const { p, a, state } = await probeRun();
  const full = whole(a.req('p-owner'), 'p-owner');
  const kept = new Set(reachedOf(state, false).kept);
  assert(kept.has(p.odd), 'setup: the odd key is kept');
  {
    const what = 'limit 200';
    const pages = out.pages;
    assert(pages.length > 3 && pages.every((x) => !x.threw), `${what}: every call answers; got ${pages.length} ${show(pages.find((x) => x.threw) || '').slice(0, 400)}`);
    const last = pages[pages.length - 1];
    assert(last.cursor === null && last.stopped === null, `${what}: the last call ends the pass; got ${show([last.stopped, last.cursor])}`);
    assert(show(pages.flatMap((x) => keysOf(x.elements))) === show(keysOf(full.elements)) && show(pages.flatMap((x) => keysOf(x.firmware.elements))) === show(keysOf(full.firmware.elements)), `${what}: the calls together name what one call names`);
    assert(show(countsOf(last)) === show(countsOf(full)) && show(countsOf(last.firmware)) === show(countsOf(full.firmware)), `${what}: the last call gives the totals; got ${show([countsOf(last), countsOf(last.firmware)])}`);
    const afters = pages.slice(0, -1).map((x) => positionOf(x.cursor).after);
    assert(afters.every((x) => kept.has(x)), `${what}: every cursor carries on from a kept node a thread reaches; got ${show(afters.filter((x) => !kept.has(x)))}`);
  }
  // A node a call: every call but the last stops item-limit, after each node in turn, the odd key's too.
  assert(out.pages.slice(0, -1).every((x) => x.stopped === 'item-limit'), `each call before the last stopped item-limit; got ${show([...new Set(out.pages.map((x) => x.stopped))])}`);
  assert(out.pages.some((x) => x.cursor && positionOf(x.cursor).after === p.odd), 'a call stops after the odd key, and the next carries on');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
