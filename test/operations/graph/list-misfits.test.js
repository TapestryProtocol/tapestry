'use strict';
/**
 * graph list-misfits — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.md (AC1–AC5)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0003-list-misfits-judges-a-concepts-elements-now.md (Decisions 1–9,
 *          Amendment 1)
 *   Plan:  engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.test-plan.md
 *
 * Stack-free: the real catalog over the graph test/helpers/misfitsGraph.js seeds for test/helpers/graphFake.js
 * (membershipGraph's seed, whose header says what each node is for, with Dutch, Lop and OTHER's score), with the
 * harness's spy on everything that signs or reads a key; over test/helpers/enumerationGraph.js's linked seed for rule 10;
 * and, for the walk's bounds, _misfits.js's walk called in a child process over SETUP's graph (Amendment 1).
 *
 * beagle stands for rabbit breed: its section's name, slug and description are required. gadget's section wants name,
 * slug and size (an integer), takes color only as red or green, and nothing else. scroll has no schema.
 *
 * SETUP, one run, then copied for each run after it: Dutch joins beagle with tolerate, its description missing;
 * peerLucky (kept beside) and Command Beagle (the instance's own) join gadget with color blue, tolerated (size missing,
 * color not allowed); scrolled joins gadget, tolerated (size missing); ace, the admin's, joins gadget, tolerated (size
 * missing), and the owner's point of view leaves it out (only OTHER is scored). gadget already holds twoFaced, whose gadget
 * section lacks size, and gizmo and gadgetPet, which fit. So gadget's misfits are commandBeagle, peerLucky, scrolled and
 * twoFaced from the owner's point of view, and ace too from everyone's.
 * MAIN: every read and refusal over SETUP's graph, the command, and the graph compared whole after them. FIX: update-node's
 * fixes, then the lists again. SCHEMA: gadget's schema made to require weight, then its list again. ENUM: rule 10 over
 * bot's elements, then Infinite Harness moved from project to person. PAGES: gadget a misfit a page, each cursor followed. WALK:
 * the walk's stops with small bounds, and jsonFrom beside jsonOf, in a child.
 *
 *   LM1  gadget's misfits from the owner's point of view: exactly its four, each once, in tapestryKey order; gizmo and
 *        gadgetPet, which fit, aren't named; judged and misfits counted; the concept named
 *   LM2  each misfit: list-elements' five facts, where its section is kept, and its findings in tolerate's words and shape,
 *        those add-to-concept tolerated, none ending "Nothing changed."
 *   LM3  twoFaced is judged against gadget only: one finding, about its size; its pet section isn't judged
 *   LM4  rabbit breed's stand-in: beagle names Dutch with its missing description, Lop and bare; fitting beagles aren't
 *   LM5  after graph update-node gives Dutch its description, beagle no longer names it
 *   LM6  a whole fix drops peerLucky, kept beside; a partial fix leaves Command Beagle named with only what is still wrong
 *   LM7  rule 10: values a link doesn't allow are named, both rules for one element; a value whose element is taken out
 *        of the source concept is named after
 *   LM8  elements never tolerated: after gadget's schema requires weight, gizmo and gadgetPet are named
 *   LM9  the owner's point of view by default; everyone's names ace too; kept, leftOut and pov are list-elements'
 *   LM10 an element the owner's point of view leaves out is named in no outcome
 *   LM11 rule 10 judges from the owner's point of view whatever pov is
 *   LM12 JSON that isn't there or can't be read is named apart, with why, and counted in notJudged, never as a misfit
 *   LM13 a key that names no node, or a node that isn't a concept header, or a concept with no schema is refused
 *   LM14 a pov, an input or a cursor this read can't take is refused, naming it
 *   LM15 a visitor gets 401 and a stranger 403; an admin reads what the owner reads
 *   LM16 through the route, a misfit a page: the cursors reach every misfit once, and the last page holds the totals
 *   LM17 the walk stops at its item bound, its time bound and a full page, and carries on from where it stopped
 *   LM18 it changes nothing, records nothing and signs nothing
 *   LM19 the command answers what the route answers, with no sign-in
 *   LM20 it is listed for an admin, with its inputs and refusals, and has its /docs entry
 *   LM21 its summary and description say what it judges, from which point of view, where the whole graph is judged,
 *        what it leaves out (rules check and rules check-brain), and no board id or cache rebuild, in them or in the
 *        catalog's row (story 88, AC1 and AC4)
 *   LM22 every answer validates against the declared result; its findings are tolerate's items
 *   LM23 the rulebook's rules 7 and 10, firmware's copies of them, the catalog (its row and "At a glance") and BIBLE §10
 *        name it
 *   LM24 add-to-concept and update-node point to it: their descriptions, and the note of a call that tolerated a misfit
 *   LM25 one walk, one set of bounds, one way to read a node's JSON: list-elements' walk shared, WALK not copied, jsonFrom
 *        answering what jsonOf answers
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const MG = require('../../helpers/misfitsGraph');
const EG = require('../../helpers/enumerationGraph');
const G = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, assert, show, tmp } = S;
const { DUTCH, LOP, DUTCH_DESC } = MG;
const { test, run } = S.makeSuite('operations: graph list-misfits');

const ROUTE = '/api/tapestry/graph/list-misfits';
const LIST_ELEMENTS = '/api/tapestry/graph/list-elements';
const UPDATE = '/api/tapestry/graph/update-node';
const ADD = '/api/tapestry/graph/add-to-concept';
const REMOVE = '/api/tapestry/graph/remove-from-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js');
const WALKER = path.join(ROOT, 'src/operations/catalog/graph/_misfits.js');
const LE_DECL = path.join(ROOT, 'src/operations/catalog/graph/list-elements.js');
const ADD_DECL = path.join(ROOT, 'src/operations/catalog/graph/add-to-concept.js');
const UPD_DECL = path.join(ROOT, 'src/operations/catalog/graph/update-node.js');
const SCHEMAS = path.join(ROOT, 'src/operations/catalog/graph/_schemas.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const RULE7 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ELEMENT_KEYS = [...NODE_KEYS, 'findings', 'keptIn', 'outcome', 'problem'].sort();
const ANSWER_KEYS = ['concept', 'cursor', 'elements', 'judged', 'kept', 'leftOut', 'misfits', 'notJudged', 'pov', 'stopped'];
const NOTHING_CHANGED = /Nothing changed\.?\s*$/;
// ADR graph-operations-first-slice/0078 Decision 6: the summary says what a call with no concept judges too.
const SUMMARY = "The nodes that don't fit their concepts now, by a concept's schema or by the values its enumerated fields allow, each with its problems, from a point of view: one concept's elements, or with no concept every concept's, firmware's own nodes apart";

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/list-misfits.js does not exist yet (ADR dlist-watchlist/0003 Decision 1)');
}

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
/** A GET of graph list-misfits, its inputs as its query. */
const list = (id, params, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const elementsOf = (id, params) => ({ id, method: 'GET', url: q(LIST_ELEMENTS, params), caller: 'owner' });
const post = (id, url, body, caller = 'owner') => ({ id, method: 'POST', url, caller, body });

function runOn(file, requests, { cli = [], spy = false } = {}) {
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  return S.answered(r);
}
/** `x`'s answer, asserted 200 with list-misfits' shape. */
function answer(x, id) {
  needDecl();
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.elements), `${id} must answer 200 with { elements, … } (ADR dlist-watchlist/0003 Decision 7); got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
function refused(x, id, status, code, input) {
  needDecl();
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}

// ── reading answers and states ──
const keysOf = (elements) => elements.map((e) => e.tapestryKey);
const byKey = (d, key) => (d.elements || []).find((e) => e.tapestryKey === key) || null;
const withOutcome = (d, outcome) => (d.elements || []).filter((e) => e.outcome === outcome);
const sorted = (list) => [...list].sort();
const nodeFacts = (e) => Object.fromEntries(NODE_KEYS.map((k) => [k, e[k]]));
const messagesOf = (finding) => [String(finding.message), ...(Array.isArray(finding.problems) ? finding.problems : []).map((p) => `${p.path} ${p.message}`)];
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
/** The graph without its change entries: every other node's labels and properties, every link. */
const graphOf = (g) => {
  const entries = new Set(entriesIn(g).map((n) => n.eid));
  return show({
    nodes: g.nodes.filter((n) => !entries.has(n.eid)).map((n) => ({ eid: n.eid, labels: [...n.labels].sort(), props: n.props })),
    rels: g.rels.filter((r) => !entries.has(r.from) && !entries.has(r.to)).map((r) => ({ type: r.type, from: r.from, to: r.to, props: r.props })),
  });
};

// ── SETUP: the adds every later run starts from ──
const SETUP_IDS = ['add-dutch', 'add-peer-lucky', 'add-cb', 'add-scr', 'add-ace'];
let SETUP = null;
function setup() {
  if (SETUP) return SETUP;
  SETUP = (async () => {
    const seed = await MG.seedMisfits();
    const k = seed.keys;
    const file = seed.file(tmp('list-misfits-setup-'));
    const a = runOn(file, [
      post('add-dutch', ADD, { node: DUTCH, concept: k.beagle, tolerate: true }),
      post('add-peer-lucky', ADD, { node: k.peerLucky, concept: k.gadget, fields: { color: 'blue' }, tolerate: true }),
      post('add-cb', ADD, { node: k.commandBeagle, concept: k.gadget, fields: { color: 'blue' }, tolerate: true }),
      post('add-scr', ADD, { node: k.scrolled, concept: k.gadget, tolerate: true }),
      post('add-ace', ADD, { node: k.ace, concept: k.gadget, tolerate: true }),
    ]);
    for (const id of SETUP_IDS) {
      const x = a.req(id);
      assert(x.status === 200 && x.body.data && x.body.data.outcome === 'added' && x.body.data.tolerated.length > 0, `setup: ${id} must add its node with tolerate, a misfit tolerated (story dlist-watchlist #1): the runs after it start from it; got ${x.status} ${show(x.body).slice(0, 500)}`);
    }
    const tolerated = Object.fromEntries(SETUP_IDS.map((id) => [id, a.req(id).body.data.tolerated]));
    return { file, k, a, tolerated, state: S.readState(file) };
  })();
  return SETUP;
}
/** A copy of SETUP's graph, in a directory of its own. */
async function copyOf(prefix) {
  const { file } = await setup();
  const f = path.join(tmp(prefix), 'graph.json');
  fs.copyFileSync(file, f);
  return f;
}
/** A cursor, made as reads.js makes one, for the refusals of cursors this read didn't give. */
const cursorOf = (read, scope, position) => Buffer.from(JSON.stringify([read, scope, position])).toString('base64url');
const scopeOf = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);

// ── MAIN: every read and refusal, the command, over SETUP's graph ──
let MAIN = null;
function mainRun() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { k } = await setup();
    const file = await copyOf('list-misfits-main-');
    const before = S.readState(file);
    const all = { limit: 200 };
    const g = { concept: k.gadget, ...all };
    const position = { after: null, judged: 0, misfits: 0, noJson: 0, unreadable: 0 };
    const a = runOn(file, [
      list('g-owner', g),
      list('g-owner-named', { ...g, pov: 'owner' }),
      list('g-owner-pubkey', { ...g, pov: OWNER }),
      list('g-everyone', { ...g, pov: 'everyone' }),
      elementsOf('g-le-owner', g),
      elementsOf('g-le-everyone', { ...g, pov: 'everyone' }),
      list('b-owner', { concept: k.beagle, ...all }),
      list('b-everyone', { concept: k.beagle, pov: 'everyone', ...all }),
      elementsOf('b-le-owner', { concept: k.beagle, ...all }),
      elementsOf('b-le-everyone', { concept: k.beagle, pov: 'everyone', ...all }),
      list('g-admin', g, 'admin'),
      list('g-visitor', g, 'visitor'),
      list('g-stranger', g, 'stranger'),
      list('r-unknown', { concept: crypto.randomUUID() }),
      list('r-entry', { concept: k.G }),
      list('r-element', { concept: k.gizmo }),
      list('r-set', { concept: k.commonSet }),
      list('r-superset', { concept: k.beagleSuperset }),
      list('r-no-schema', { concept: k.scroll }),
      list('r-pov', { concept: k.gadget, pov: '44'.repeat(32) }),
      list('r-pov-bad', { concept: k.gadget, pov: 'someone' }),
      list('r-bad-key', { concept: 'not a key' }),
      list('r-limit-0', { concept: k.gadget, limit: 0 }),
      list('r-limit-201', { concept: k.gadget, limit: 201 }),
      list('r-input', { concept: k.gadget, set: k.commonSet }),
      list('r-cursor', { concept: k.gadget, cursor: 'garbage' }),
      list('r-cursor-read', { concept: k.gadget, cursor: cursorOf('graph list-elements', scopeOf([k.gadget, 'owner']), position) }),
      list('r-cursor-list', { concept: k.gadget, cursor: cursorOf('graph list-misfits', scopeOf([k.beagle, 'owner']), position) }),
      list('r-cursor-shape', { concept: k.gadget, cursor: cursorOf('graph list-misfits', scopeOf([k.gadget, 'owner']), 'somewhere') }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'list-misfits', '--concept', k.gadget, '--limit', '200'] }],
    });
    return { a, k, file, before, after: S.readState(file) };
  })();
  return MAIN;
}
async function main(id) { return answer((await mainRun()).a.req(id), id); }

// ── FIX: update-node's fixes, then the lists again ──
let FIX = null;
function fixRun() {
  if (FIX) return FIX;
  FIX = (async () => {
    const { k } = await setup();
    const file = await copyOf('list-misfits-fix-');
    const a = runOn(file, [
      post('dutch-fix', UPDATE, { node: DUTCH, fields: { description: DUTCH_DESC } }),
      post('lucky-fix', UPDATE, { node: k.peerLucky, concept: k.gadget, fields: { size: 3, color: 'red' } }),
      post('cb-partial', UPDATE, { node: k.commandBeagle, concept: k.gadget, fields: { size: 3 }, tolerate: true }),
      list('b-after', { concept: k.beagle, limit: 200 }),
      list('g-after', { concept: k.gadget, limit: 200 }),
    ]);
    for (const id of ['dutch-fix', 'lucky-fix', 'cb-partial']) {
      const x = a.req(id);
      assert(x.status === 200 && x.body.data && x.body.data.outcome === 'updated', `fix: ${id} must update its node (story dlist-watchlist #2): the lists after it read the fix; got ${x.status} ${show(x.body).slice(0, 500)}`);
    }
    return { a, k };
  })();
  return FIX;
}

// ── SCHEMA: gadget's schema made to require weight ──
let SCHEMA = null;
function schemaRun() {
  if (SCHEMA) return SCHEMA;
  SCHEMA = (async () => {
    const { k } = await setup();
    const file = await copyOf('list-misfits-schema-');
    const s = S.readState(file);
    const header = s.nodes.find((n) => n.props.tapestryKey === k.gadget);
    const link = s.rels.find((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === header.eid);
    assert(link, 'setup: gadget has a JSON schema node');
    const jsonTag = s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === link.from).map((r) => s.nodes.find((n) => n.eid === r.to)).find((t) => t.props.type === 'json');
    assert(jsonTag && !String(jsonTag.props.value).startsWith('lmdb:'), `setup: gadget's schema node holds its JSON in a json tag; got ${show(jsonTag && jsonTag.props)}`);
    const json = JSON.parse(jsonTag.props.value);
    const schema = json.jsonSchema || json;
    const section = schema.properties && schema.properties.gadget;
    assert(section && Array.isArray(section.required), `setup: gadget's schema has a gadget section with required fields; got ${show(schema).slice(0, 400)}`);
    section.required.push('weight');
    section.properties.weight = { type: 'integer' };
    jsonTag.props.value = JSON.stringify(json);
    G.writeState(file, s);
    const a = runOn(file, [list('g-weight', { concept: k.gadget, limit: 200 })]);
    return { a, k };
  })();
  return SCHEMA;
}

// ── ENUM: rule 10 over bot's elements ──
let ENUM = null;
function enumRun() {
  if (ENUM) return ENUM;
  ENUM = (async () => {
    const ctx = await EG.prepareLinked('list-misfits-enumerated');
    const all = { concept: ctx.c.bot, limit: 200 };
    const a = runOn(ctx.file, [
      post('g1-mixed', UPDATE, { node: ctx.el.grokOne, fields: { mixed: true }, tolerate: true }),
      list('bot-owner', all),
      list('bot-everyone', { ...all, pov: 'everyone' }),
      elementsOf('bot-le-owner', all),
    ]);
    const x = a.req('g1-mixed');
    assert(x.status === 200 && x.body.data.outcome === 'updated' && x.body.data.tolerated.some((t) => t.rule === RULE7), `setup: Grok One's mixed, a boolean its schema doesn't allow, must be saved with tolerate (story dlist-watchlist #2); got ${x.status} ${show(x.body).slice(0, 500)}`);
    // As remove-from-concept's refusal says to: a node must stay an element of some concept (design D9), so Infinite
    // Harness joins person first, then leaves project.
    const b = runOn(ctx.file, [
      post('to-person', ADD, { node: ctx.el.infiniteHarness, concept: ctx.c.person, tolerate: true }),
      post('take-out', REMOVE, { node: ctx.el.infiniteHarness, concept: ctx.c.project }),
      list('bot-after', all),
    ]);
    const z = b.req('to-person');
    assert(z.status === 200 && z.body.data && z.body.data.outcome === 'added', `setup: Infinite Harness must join person first (graph add-to-concept); got ${z.status} ${show(z.body).slice(0, 500)}`);
    const y = b.req('take-out');
    assert(y.status === 200 && y.body.data && y.body.data.outcome === 'removed', `setup: Infinite Harness must be taken out of project with graph remove-from-concept (story graph-operations-first-slice #22): the list after it reads the change; got ${y.status} ${show(y.body).slice(0, 500)}`);
    return { a, b, ctx };
  })();
  return ENUM;
}

// ── PAGES: gadget a misfit a page, through the route ──
let PAGES = null;
function pagesRun() {
  if (PAGES) return PAGES;
  PAGES = (async () => {
    const { k } = await setup();
    const file = await copyOf('list-misfits-pages-');
    const pages = [];
    let cursor = null;
    let otherPov = null;
    for (let i = 0; i < 12; i++) {
      const params = { concept: k.gadget, limit: 1, ...(cursor ? { cursor } : {}) };
      const reqs = [list('page', params)];
      if (i === 1) reqs.push(list('page-everyone', { ...params, pov: 'everyone' }));
      const a = runOn(file, reqs);
      const x = a.req('page');
      if (i === 1) otherPov = a.req('page-everyone');
      if (x.status !== 200) { pages.push({ refused: x }); break; }
      pages.push(x.body.data);
      cursor = x.body.data.cursor;
      if (!cursor) break;
    }
    return { pages, otherPov, k };
  })();
  return PAGES;
}

// ── WALK: the walk's bounds, and jsonFrom beside jsonOf, in a child (Amendment 1; Decision 8) ──
let WALK = null;
function walkRun() {
  if (WALK) return WALK;
  WALK = (async () => {
    const { file, k } = await setup();
    const keys = keysOf((await mainRun()).a.req('b-le-everyone').body.data.elements);
    const dir = tmp('list-misfits-walk-');
    const outFile = path.join(dir, 'out.json');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    const R = require(ROOT + '/src/operations/reads.js');
    const read = G.readerOver(G.readState(${JSON.stringify(file)}));
    const concept = ${JSON.stringify(k.beagle)};
    const pov = await R.resolvePov(read, 'owner');
    // Story graph-operations-first-slice #110: what firmware made is read from the installed-firmware list, so the
    // reader is loaded first, as the route loads it, over a copy of the graph with the list a harness run adds.
    {
      const listed = ${JSON.stringify(file)} + '.listed.json';
      require('fs').copyFileSync(${JSON.stringify(file)}, listed);
      const ta = require(ROOT + '/src/utils/assistantKeys.js').getOwnerAssistantPubkey() || undefined;
      require(ROOT + '/test/helpers/installedFirmwareGraph.js').addDefaultList(G, listed, { ta });
      const IF = require(ROOT + '/src/lib/installedFirmware.js');
      IF.invalidate();
      await IF.ensure(G.readerOver(G.readState(listed)));
    }

    // LM25: jsonFrom, given the node's row and tags, answers what jsonOf answers.
    out.shared = { differ: [], checked: 0 };
    try {
      const M = require(ROOT + '/src/operations/catalog/graph/_memberships.js');
      const N = require(ROOT + '/src/operations/catalog/graph/_nodes.js');
      out.shared.hasJsonFrom = typeof M.jsonFrom === 'function';
      const U1 = "MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag) RETURN n.tapestryOwnSections AS own, n.tapestryJsonUpdatedAt AS cached, t.tapestryKey AS tag, t.type AS type, t.value AS tagValue";
      const settle = async (f) => { try { return await f(); } catch (e) { return { threw: e && e.code, message: String(e && e.message) }; } };
      for (const key of ${JSON.stringify(keys)}) {
        const facts = await N.whoseNode(read, key);
        const kept = M.keptIn(facts);
        const rows = await read(U1, { key });
        const row = rows[0] || {};
        const tags = rows.filter((r) => r.type !== null && r.type !== undefined).map((r) => ({ key: r.tag, type: r.type, value: r.tagValue }));
        const a = await settle(() => M.jsonOf(read, facts, kept));
        const b = await settle(() => M.jsonFrom(facts, row, tags, kept, { letter: true }));
        out.shared.checked++;
        if (JSON.stringify(a) !== JSON.stringify(b)) out.shared.differ.push({ key, jsonOf: JSON.stringify(a).slice(0, 300), jsonFrom: JSON.stringify(b).slice(0, 300) });
      }
    } catch (e) { out.shared.error = String(e && e.stack || e); }

    // LM17: the walk, called with WALK's bounds and with small ones.
    let W = null;
    try { W = require(ROOT + '/src/operations/catalog/graph/_misfits.js'); } catch (e) { out.walkError = String(e && e.message || e); }
    if (W) {
      const go = async (limit, opts) => {
        const calls = [];
        let from = null;
        try {
          for (let i = 0; i < 300; i++) {
            const r = await W.walk(read, { concept, pov, limit, from }, opts);
            calls.push({ page: r.page, judged: r.judged, misfits: r.misfits, notJudged: r.notJudged, stopped: r.stopped, next: r.next });
            if (r.next === null || r.next === undefined) break;
            from = r.next;
          }
        } catch (e) { calls.push({ threw: String(e && e.stack || e) }); }
        return calls;
      };
      out.one = await go(200);
      out.items = await go(200, { bounds: { read: 2, items: 3, ms: 1e9 } });
      let t = 0;
      out.time = await go(200, { bounds: { read: 2, items: 1e9, ms: 10 }, now: () => (t += 1000) });
      out.limits = {};
      for (const n of [1, 2, 3]) out.limits[n] = await go(n);
    }
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
    let out = null;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
    assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
    assert(!out.error, `the child failed: ${String(out.error).slice(0, 600)}`);
    return out;
  })();
  return WALK;
}

// ── AC1: a concept's misfits ──
test('LM1 [AC1, Decisions 2, 3 and 7]: gadget\'s misfits from the owner\'s point of view: exactly its four, each once, in tapestryKey order; gizmo and gadgetPet, which fit, aren\'t named; judged and misfits counted', async () => {
  const d = await main('g-owner');
  const { k } = await mainRun();
  const four = sorted([k.commandBeagle, k.peerLucky, k.scrolled, k.twoFaced]);
  assert(show(keysOf(d.elements)) === show(four), `the four misfits, in tapestryKey order (Decisions 2 and 6): commandBeagle, peerLucky, scrolled and twoFaced; got ${show(keysOf(d.elements))}, expected ${show(four)}`);
  assert(d.elements.every((e) => e.outcome === 'misfit'), `each is named a misfit; got ${show(d.elements.map((e) => e.outcome))}`);
  assert(!byKey(d, k.gizmo) && !byKey(d, k.gadgetPet), 'gizmo and gadgetPet fit gadget, so neither is named (AC1)');
  assert(d.judged === 6 && d.misfits === 4 && show(d.notJudged) === show({ noJson: 0, unreadable: 0 }), `judged 6 (every element the owner's point of view keeps), 4 misfits, nothing not judged; got ${show({ judged: d.judged, misfits: d.misfits, notJudged: d.notJudged })}`);
  assert(d.kept === 6 && d.leftOut === 1, `kept 6 and left out 1 (ace, the admin's); got ${show({ kept: d.kept, leftOut: d.leftOut })}`);
  assert(d.concept && d.concept.tapestryKey === k.gadget && typeof d.concept.name === 'string' && d.concept.name.length > 0, `the answer names the concept, { tapestryKey, name }; got ${show(d.concept)}`);
  assert(d.stopped === null && d.cursor === null, `one page holds them all: stopped and cursor null (Decision 6); got ${show({ stopped: d.stopped, cursor: d.cursor })}`);
  assert(show(Object.keys(d).sort()) === show(ANSWER_KEYS), `the answer is { ${ANSWER_KEYS.join(', ')} } (Decision 7); got ${show(Object.keys(d).sort())}`);
});

test('LM2 [AC1, Decisions 3 and 7]: each misfit gives list-elements\' five facts, where its section is kept, and its findings in tolerate\'s words and shape: those add-to-concept tolerated, none ending "Nothing changed."', async () => {
  const d = await main('g-owner');
  const le = (await mainRun()).a.req('g-le-owner').body.data.elements;
  const { k, tolerated } = await setup();
  for (const e of d.elements) {
    assert(show(Object.keys(e).sort()) === show(ELEMENT_KEYS), `${e.name}: an element is R.NODE's five fields plus keptIn, outcome, findings and problem (Decision 7); got ${show(Object.keys(e).sort())}`);
    const same = le.find((x) => x.tapestryKey === e.tapestryKey);
    assert(same && show(nodeFacts(e)) === show(nodeFacts(same)), `${e.name}: its five facts are list-elements'; got ${show(nodeFacts(e))}, list-elements ${show(same)}`);
    assert(e.problem === null && Array.isArray(e.findings) && e.findings.length > 0, `${e.name}: a misfit has findings and no problem; got ${show({ findings: e.findings, problem: e.problem })}`);
    for (const f of e.findings) {
      assert(f.concept === k.gadget && f.rule === RULE7 && f.code === 'invalid-fields', `${e.name}: each finding is ${RULE7}'s invalid-fields, naming gadget; got ${show(f)}`);
      assert(messagesOf(f).every((m) => !NOTHING_CHANGED.test(m)), `${e.name}: no finding's words end "Nothing changed." (Decision 3: Sch.toleratedOf); got ${show(f)}`);
    }
  }
  for (const [key, keptIn] of [[k.peerLucky, 'beside'], [k.commandBeagle, 'json-tag'], [k.scrolled, 'json-tag'], [k.twoFaced, 'json-tag']]) {
    const e = byKey(d, key);
    assert(e && e.keptIn === keptIn, `${e && e.name}: its section for gadget is kept ${keptIn === 'beside' ? 'beside its letter' : 'in its json tag'} (keptIn ${keptIn}); got ${show(e && e.keptIn)}`);
  }
  for (const [id, key] of [['add-peer-lucky', k.peerLucky], ['add-cb', k.commandBeagle], ['add-scr', k.scrolled]]) {
    const e = byKey(d, key);
    assert(show(e.findings) === show(tolerated[id]), `${e.name}'s findings, judged now, are what ${id} tolerated, word for word: nothing has changed since (Decision 3); got ${show(e.findings)}, tolerated ${show(tolerated[id])}`);
  }
  const lucky = byKey(d, k.peerLucky);
  assert(lucky.findings.some((f) => messagesOf(f).some((m) => /gadget\.color/.test(m))) && lucky.findings.some((f) => messagesOf(f).some((m) => /size/.test(m))), `peerLucky's findings name its size, missing, and its color, not allowed; got ${show(lucky.findings)}`);
});

test('LM3 [AC1, Decision 3]: twoFaced is judged against gadget only: one finding, about its size; its pet section, which lacks pet\'s description, isn\'t judged', async () => {
  const d = await main('g-owner');
  const { k } = await mainRun();
  const e = byKey(d, k.twoFaced);
  assert(e && e.findings.length === 1, `twoFaced has one finding; got ${show(e)}`);
  const [f] = e.findings;
  assert(f.rule === RULE7 && f.concept === k.gadget && messagesOf(f).some((m) => /size/.test(m)), `it is ${RULE7}'s, naming gadget and its size; got ${show(f)}`);
  assert(!messagesOf(f).some((m) => /\bpet\b/.test(m)), `nothing names its pet section: its other concepts aren't judged (AC1); got ${show(f)}`);
});

test('LM4 [AC1, AC2]: rabbit breed\'s stand-in: beagle names Dutch with its missing description, as add-to-concept tolerated it, and Lop and bare, never tolerated; beagles that fit aren\'t named', async () => {
  const d = await main('b-owner');
  const { k, tolerated } = await setup();
  const dutch = byKey(d, DUTCH);
  assert(dutch && dutch.outcome === 'misfit' && dutch.keptIn === 'beside', `Dutch is named, a misfit, its section kept beside OTHER's letter; got ${show(dutch)}`);
  assert(show(dutch.findings) === show(tolerated['add-dutch']), `its findings are what its add tolerated; got ${show(dutch.findings)}, tolerated ${show(tolerated['add-dutch'])}`);
  assert(dutch.findings.length === 1 && dutch.findings[0].concept === k.beagle && messagesOf(dutch.findings[0]).some((m) => /description/.test(m)), `one finding, naming beagle and its missing description; got ${show(dutch.findings)}`);
  for (const [key, what] of [[LOP, 'Lop, an import\'s element with no beagle section'], [k.bare, 'bare, one of the instance\'s own']]) {
    const e = byKey(d, key);
    assert(e && e.outcome === 'misfit' && e.findings.length > 0 && e.findings.every((f) => f.rule === RULE7 && f.concept === k.beagle), `${what}, never added with tolerate, is named a misfit by ${RULE7}, naming beagle (AC2's last bullet); got ${show(e)}`);
  }
  for (const key of [k.lucky, k.rover, k.pluto]) assert(!byKey(d, key), `${key}: a beagle that fits isn't named`);
});

// ── AC2: judged now ──
test('LM5 [AC2, Decision 3]: after graph update-node gives Dutch its description, beagle no longer names it; Lop and bare are still named', async () => {
  const { a } = await fixRun();
  const d = answer(a.req('b-after'), 'b-after');
  assert(!byKey(d, DUTCH), `Dutch fits now and isn't named: the list judges the graph's JSON, which update-node changed, not the derived cache, which it left as it was; got ${show(byKey(d, DUTCH))}`);
  assert(byKey(d, LOP) && byKey(d, (await setup()).k.bare), 'Lop and bare are still named');
  const before = await main('b-owner');
  assert(d.misfits === before.misfits - 1 && d.judged === before.judged, `one misfit fewer, as many judged; before ${show({ judged: before.judged, misfits: before.misfits })}, after ${show({ judged: d.judged, misfits: d.misfits })}`);
});

test('LM6 [AC2, Decision 3]: a whole fix drops peerLucky, kept beside; a partial fix leaves Command Beagle named with only its color, as update-node tolerated it', async () => {
  const { a, k } = await fixRun();
  const d = answer(a.req('g-after'), 'g-after');
  assert(!byKey(d, k.peerLucky), `peerLucky, given a size and a red color in the owner's section beside it, fits and isn't named; got ${show(byKey(d, k.peerLucky))}`);
  const cb = byKey(d, k.commandBeagle);
  const left = a.req('cb-partial').body.data.tolerated;
  assert(cb && show(cb.findings) === show(left), `Command Beagle, given its size and not a color it may take, is named with what cb-partial tolerated; got ${show(cb && cb.findings)}, tolerated ${show(left)}`);
  assert(cb.findings.every((f) => messagesOf(f).some((m) => /gadget\.color/.test(m))) && !cb.findings.some((f) => messagesOf(f).some((m) => /size/.test(m))), `only its color is still wrong, and nothing names its size; got ${show(cb.findings)}`);
  assert(byKey(d, k.scrolled) && byKey(d, k.twoFaced) && d.misfits === 3, `scrolled and twoFaced are named still: 3 misfits; got ${show(keysOf(d.elements))}`);
});

test('LM7 [AC2, Decision 3]: rule 10: bot\'s elements holding values the links don\'t allow are named, each with its field; both rules for one element; a value whose element is taken out of project is named after', async () => {
  const { a, b, ctx } = await enumRun();
  const d = answer(a.req('bot-owner'), 'bot-owner');
  const el = ctx.el;
  const named = sorted([el.grokOne, el.grokFour, el.grokFive, el.peerBot]);
  assert(show(keysOf(d.elements)) === show(named), `Grok One ('Infinite Harness', a name), Grok Four ('Loom', a name), Grok Five (Peer Lo's project, which the owner's point of view leaves out) and Peer Bot are named; Grok Two and Grok Three aren't; got ${show(keysOf(d.elements))}`);
  for (const [key, field] of [[el.grokFour, 'bot.projects'], [el.grokFive, 'bot.project'], [el.peerBot, 'bot.project']]) {
    const e = byKey(d, key);
    assert(e.findings.length === 1 && e.findings[0].rule === RULE10 && e.findings[0].code === 'value-not-allowed' && e.findings[0].concept === ctx.c.bot, `${e.name}: one finding, ${RULE10}'s value-not-allowed, naming bot; got ${show(e.findings)}`);
    assert(show(e.findings[0].problems.map((p) => p.path)) === show([field]), `${e.name}: its one problem is at ${field}; got ${show(e.findings[0].problems)}`);
  }
  const one = byKey(d, el.grokOne);
  assert(show(one.findings.map((f) => f.rule)) === show([RULE7, RULE10]), `Grok One, its mixed a boolean and its project a name, has both rules' findings, ${RULE7}'s first: both rules run, as tolerate runs them (Decision 3); got ${show(one.findings)}`);
  assert(one.findings[0].problems.some((p) => /mixed/.test(`${p.path} ${p.message}`)) && one.findings[1].problems[0].path === 'bot.project', `the first names bot.mixed, the second bot.project; got ${show(one.findings)}`);
  const after = answer(b.req('bot-after'), 'bot-after');
  const two = byKey(after, el.grokTwo);
  assert(two && two.findings.length === 1 && two.findings[0].rule === RULE10 && two.findings[0].problems[0].path === 'bot.project', `once Infinite Harness is taken out of project, Grok Two, whose project names it, is named with bot.project's problem (AC2); got ${show(two)}`);
  assert(after.misfits === d.misfits + 1, `one misfit more; before ${d.misfits}, after ${after.misfits}`);
});

test('LM8 [AC2, Decision 3]: elements never tolerated: after gadget\'s schema requires weight, gizmo and gadgetPet are named with weight\'s problem, and the four stay named', async () => {
  const { a, k } = await schemaRun();
  const d = answer(a.req('g-weight'), 'g-weight');
  for (const key of [k.gizmo, k.gadgetPet]) {
    const e = byKey(d, key);
    assert(e && e.outcome === 'misfit' && e.findings.some((f) => f.rule === RULE7 && messagesOf(f).some((m) => /weight/.test(m))), `${e ? e.name : key}, which fitted before the schema changed, is named with a ${RULE7} finding naming weight; got ${show(e)}`);
  }
  assert(d.misfits === 6 && d.judged === 6, `all six of the owner's are misfits now; got ${show({ judged: d.judged, misfits: d.misfits, keys: keysOf(d.elements) })}`);
});

// ── AC3: from a point of view ──
test('LM9 [AC3, Decision 2]: the owner\'s point of view by default; everyone\'s names ace too; kept, leftOut and pov are list-elements\'', async () => {
  const o = await main('g-owner');
  const e = await main('g-everyone');
  const { a, k } = await mainRun();
  const leO = a.req('g-le-owner').body.data;
  const leE = a.req('g-le-everyone').body.data;
  assert(o.pov && o.pov.name === 'owner' && show(o.pov) === show(leO.pov), `by default, the owner's point of view, as list-elements gives it; got ${show(o.pov)}, list-elements ${show(leO.pov)}`);
  assert(o.kept === leO.kept && o.leftOut === leO.leftOut, `kept and leftOut are list-elements'; got ${show({ kept: o.kept, leftOut: o.leftOut })}, list-elements ${show({ kept: leO.kept, leftOut: leO.leftOut })}`);
  for (const id of ['g-owner-named', 'g-owner-pubkey']) assert(show(await main(id)) === show(o), `${id} answers what the default answers`);
  assert(e.pov && e.pov.name === 'everyone' && show(e.pov) === show(leE.pov) && e.kept === 7 && e.leftOut === 0, `everyone: kept 7, left out 0, list-elements' pov; got ${show({ pov: e.pov, kept: e.kept, leftOut: e.leftOut })}`);
  const ace = byKey(e, k.ace);
  const { tolerated } = await setup();
  assert(ace && ace.keptIn === 'beside' && show(ace.findings) === show(tolerated['add-ace']), `ace, the admin's, is named from everyone's point of view, with what its add tolerated; got ${show(ace)}`);
  assert(e.misfits === 5 && e.judged === 7 && !byKey(o, k.ace), `5 misfits of 7 judged from everyone's; the owner's names no ace; got ${show({ judged: e.judged, misfits: e.misfits })}`);
});

test('LM10 [AC3, Decision 2]: beagle: an element the owner\'s point of view leaves out is named in no outcome; kept and leftOut are list-elements\'', async () => {
  const d = await main('b-owner');
  const { a, k } = await mainRun();
  const le = a.req('b-le-owner').body.data;
  assert(d.kept === le.kept && d.leftOut === le.leftOut && le.leftOut >= 2, `kept and leftOut are list-elements' (drifter, the stranger's, and ace, the admin's, left out); got ${show({ kept: d.kept, leftOut: d.leftOut })}, list-elements ${show({ kept: le.kept, leftOut: le.leftOut })}`);
  const kept = new Set(keysOf(le.elements));
  assert(d.elements.every((e) => kept.has(e.tapestryKey)), `every element named is one the owner's point of view keeps; got ${show(d.elements.filter((e) => !kept.has(e.tapestryKey)).map((e) => e.name))}`);
  assert(!byKey(d, k.drifter) && !byKey(d, k.ace), 'drifter and ace are named in no outcome');
  const e = await main('b-everyone');
  assert(e.kept === d.kept + d.leftOut, `from everyone's point of view, every element is kept; got ${show({ kept: e.kept, leftOut: e.leftOut })}`);
});

test('LM11 [AC3, Decision 3]: rule 10 judges each value from the owner\'s point of view whatever pov is: from everyone\'s, Grok Five is still named, with the same finding', async () => {
  const { a, ctx } = await enumRun();
  const o = answer(a.req('bot-owner'), 'bot-owner');
  const e = answer(a.req('bot-everyone'), 'bot-everyone');
  const five = byKey(e, ctx.el.grokFive);
  assert(five && show(five.findings) === show(byKey(o, ctx.el.grokFive).findings), `Grok Five's project names Peer Lo's, which the owner's point of view leaves out: named from everyone's point of view too, with the same finding; got ${show(five)}`);
  assert(show(keysOf(e.elements)) === show(keysOf(o.elements)), `the same elements are named from both points of view; got ${show(keysOf(e.elements))}`);
});

// ── AC4: edges ──
test('LM12 [AC4, Decision 4]: JSON that isn\'t there or can\'t be read is named apart, with why, and counted in notJudged, never as a misfit', async () => {
  const d = await main('b-owner');
  const { k } = await mainRun();
  const noJson = withOutcome(d, 'no-json');
  const unreadable = withOutcome(d, 'unreadable-json');
  assert(keysOf(noJson).includes(k.mute), `mute, which has no json tag, is named no-json; got ${show(noJson.map((e) => e.name))}`);
  for (const name of ['garble', 'phantom', 'listy', 'doubleJson', 'twofer', 'peerGarbled', 'peerBadOwn']) {
    assert(keysOf(unreadable).includes(k[name]), `${name}, whose JSON can't be read, is named unreadable-json; got ${show(unreadable.map((e) => e.name))}`);
  }
  for (const e of [...noJson, ...unreadable]) {
    assert(Array.isArray(e.findings) && e.findings.length === 0 && typeof e.problem === 'string' && e.problem.length > 0, `${e.name}: no findings, and a problem saying why; got ${show(e)}`);
  }
  assert(/differ/.test(String((byKey(d, k.doubleJson) || {}).problem)), `doubleJson's problem says its json tags differ (jsonOf's own words); got ${show(byKey(d, k.doubleJson))}`);
  assert(d.notJudged.noJson === noJson.length && d.notJudged.unreadable === unreadable.length, `notJudged counts them; got ${show(d.notJudged)} for ${noJson.length} and ${unreadable.length}`);
  assert(d.misfits === withOutcome(d, 'misfit').length, `misfits counts only the misfits; got ${d.misfits} for ${withOutcome(d, 'misfit').length}`);
  assert(d.judged + d.notJudged.noJson + d.notJudged.unreadable === d.kept, `every element kept is judged or named apart: ${d.judged} + ${d.notJudged.noJson} + ${d.notJudged.unreadable} = ${d.kept}`);
  assert(show(keysOf(d.elements)) === show(sorted(keysOf(d.elements))), 'named in tapestryKey order, apart or not');
});

test('LM13 [AC4, Decision 5]: a key that names no node, a node that isn\'t a concept header, and a concept with no schema are refused, saying which', async () => {
  const { a, k } = await mainRun();
  const unknown = refused(a.req('r-unknown'), 'r-unknown', 404, 'unknown-node', 'concept');
  assert(/no node/i.test(unknown.error), `the refusal says the key names no node; got ${unknown.error}`);
  refused(a.req('r-entry'), 'r-entry', 404, 'unknown-node', 'concept');
  for (const id of ['r-element', 'r-set']) {
    const body = refused(a.req(id), id, 409, 'not-a-concept', 'concept');
    assert(/misfit/i.test(body.error), `${id}: the refusal says list-misfits lists a concept's misfits; got ${body.error}`);
  }
  const sup = refused(a.req('r-superset'), 'r-superset', 409, 'not-a-concept', 'concept');
  assert(sup.error.includes(k.beagle), `a superset: the refusal names its concept, beagle's header; got ${sup.error}`);
  const scroll = refused(a.req('r-no-schema'), 'r-no-schema', 409, 'no-schema');
  assert(/schema/i.test(scroll.error) && /scroll/.test(scroll.error), `scroll has no schema: the refusal says so, naming it; got ${scroll.error}`);
});

test('LM14 [AC4, Decisions 1, 5 and 6]: a pov, an input or a cursor this read can\'t take is refused, naming it', async () => {
  const { a } = await mainRun();
  refused(a.req('r-pov'), 'r-pov', 400, 'unknown-pov', 'pov');
  refused(a.req('r-pov-bad'), 'r-pov-bad', 400, 'invalid-input', 'pov');
  refused(a.req('r-bad-key'), 'r-bad-key', 400, 'invalid-input', 'concept');
  refused(a.req('r-limit-0'), 'r-limit-0', 400, 'invalid-input', 'limit');
  refused(a.req('r-limit-201'), 'r-limit-201', 400, 'invalid-input', 'limit');
  // A call with no concept judges the whole graph now (ADR graph-operations-first-slice/0078): its own suite,
  // list-misfits-whole-graph.test.js, holds what it answers.
  refused(a.req('r-input'), 'r-input', 400, 'unknown-input', 'set');
  for (const id of ['r-cursor', 'r-cursor-read', 'r-cursor-list', 'r-cursor-shape']) refused(a.req(id), id, 400, 'invalid-cursor', 'cursor');
  const { otherPov } = await pagesRun();
  assert(otherPov, 'the second page was asked for from everyone\'s point of view too');
  refused(otherPov, 'page-everyone', 400, 'invalid-cursor', 'cursor');
});

test('LM15 [AC4, Decision 1]: a visitor gets 401 and a stranger 403; an admin reads what the owner reads', async () => {
  const { a } = await mainRun();
  needDecl();
  const v = a.req('g-visitor');
  const s = a.req('g-stranger');
  // The route table's middleware (src/middleware/auth.js) refuses them before the operation's own gate runs, so the
  // body is its { success: false, error } with no code, as for every route: the status is what is checked, as LE23 does
  // (kick-back from Implementation, 2026-12-05).
  assert(v.status === 401 && v.body.success === false, `a visitor: 401; got ${v.status} ${show(v.body)}`);
  assert(s.status === 403 && s.body.success === false, `a stranger: 403; got ${s.status} ${show(s.body)}`);
  assert(show(await main('g-admin')) === show(await main('g-owner')), 'an admin reads what the owner reads');
});

test('LM16 [AC4, Decision 6]: through the route, a misfit a page: the cursors reach every misfit once, in order, and the last page holds the totals', async () => {
  const { pages, k } = await pagesRun();
  needDecl();
  const refusedPage = pages.find((p) => p.refused);
  assert(!refusedPage, `every page answers 200; got ${show(refusedPage && { status: refusedPage.refused.status, body: refusedPage.refused.body })}`);
  const keys = pages.flatMap((p) => keysOf(p.elements));
  const four = sorted([k.commandBeagle, k.peerLucky, k.scrolled, k.twoFaced]);
  assert(show(keys) === show(four), `the pages together name the four misfits, each once, in tapestryKey order; got ${show(keys)}`);
  assert(pages.every((p) => p.elements.length <= 1), `no page holds more than its limit, 1; got ${show(pages.map((p) => p.elements.length))}`);
  const last = pages[pages.length - 1];
  assert(last.cursor === null && last.stopped === null && last.judged === 6 && last.misfits === 4, `the last page's cursor and stopped are null, and it gives the totals, 6 judged and 4 misfits; got ${show({ cursor: last.cursor, stopped: last.stopped, judged: last.judged, misfits: last.misfits })}`);
  for (const p of pages.slice(0, -1)) assert(p.stopped === 'page-full' && typeof p.cursor === 'string', `a page before the last stopped page-full, with a cursor; got ${show({ stopped: p.stopped, cursor: p.cursor })}`);
  for (let i = 1; i < pages.length; i++) {
    assert(pages[i].judged >= pages[i - 1].judged && pages[i].misfits >= pages[i - 1].misfits, `the counts so far never go down from page to page; got ${show(pages.map((p) => [p.judged, p.misfits]))}`);
  }
});

test('LM17 [AC4, Amendment 1, Decision 6]: the walk stops at its item bound, its time bound and a full page, and carries on from where it stopped, each element once, to the same totals', async () => {
  const out = await walkRun();
  assert(!out.walkError, `src/operations/catalog/graph/_misfits.js exports walk (ADR dlist-watchlist/0003 Amendment 1); got ${out.walkError}`);
  const one = out.one;
  assert(one.length === 1 && !one[0].threw && one[0].stopped === null && one[0].next === null, `one call with WALK's bounds judges beagle whole: stopped and next null; got ${show(one).slice(0, 600)}`);
  const whole = one[0];
  const route = await main('b-owner');
  assert(show(whole.page) === show(route.elements), `the route answers what one walk with WALK's bounds answers; got ${show(keysOf(whole.page))}, the route ${show(keysOf(route.elements))}`);
  assert(whole.judged === route.judged && whole.misfits === route.misfits && show(whole.notJudged) === show(route.notJudged), `and the same counts; got ${show({ judged: whole.judged, misfits: whole.misfits, notJudged: whole.notJudged })}`);
  const POSITION = ['after', 'judged', 'misfits', 'noJson', 'unreadable'];
  const check = (calls, what, stop, max) => {
    assert(calls.length > 1 && calls.length < 300 && calls.every((c) => !c.threw), `${what}: the walk stops more than once and reaches the end; got ${calls.length} calls ${show(calls.find((c) => c.threw) || '').slice(0, 400)}`);
    assert(show(calls.flatMap((c) => c.page)) === show(whole.page), `${what}: the calls together name what one call names, each once, in order; got ${show(calls.flatMap((c) => keysOf(c.page)))}`);
    const last = calls[calls.length - 1];
    assert(last.judged === whole.judged && last.misfits === whole.misfits && show(last.notJudged) === show(whole.notJudged), `${what}: the last call gives the totals; got ${show({ judged: last.judged, misfits: last.misfits, notJudged: last.notJudged })}`);
    for (const c of calls) assert((c.next === null) === (c.stopped === null), `${what}: next is null exactly when stopped is; got ${show({ stopped: c.stopped, next: c.next })}`);
    for (const c of calls.slice(0, -1)) {
      assert(c.stopped === stop, `${what}: a call before the last stopped ${stop}; got ${show(c.stopped)}`);
      assert(c.next && show(Object.keys(c.next).sort()) === show(POSITION), `${what}: next is a position, { ${POSITION.join(', ')} }; got ${show(c.next)}`);
      if (max !== undefined) assert(c.page.length === max, `${what}: a page that stopped page-full holds ${max}; got ${c.page.length}`);
    }
  };
  check(out.items, 'bounds { read: 2, items: 3 }', 'item-limit');
  check(out.time, 'bounds { read: 2, ms: 10 }, a clock 1 s a look', 'time-limit');
  for (const n of [1, 2, 3]) check(out.limits[n], `limit ${n}`, 'page-full', n);
});

test('LM18 [AC4, Decision 1]: it changes nothing, records nothing and signs nothing', async () => {
  const { a, before, after } = await mainRun();
  await main('g-owner');
  assert(graphOf(after) === graphOf(before), 'the graph is as it was: every node\'s labels and properties, every link');
  assert(entriesIn(after).length === entriesIn(before).length, `no change entry is recorded; before ${entriesIn(before).length}, after ${entriesIn(after).length}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

// ── AC5: written down, and reaching agents ──
test('LM19 [AC5, Decision 9]: the command answers what the route answers, with no sign-in', async () => {
  const { a } = await mainRun();
  needDecl();
  const c = a.cmd('cli');
  assert(c.code === 0, `tapestry graph list-misfits exits 0; got ${c.code} ${String(c.stdout).slice(0, 300)} ${String(c.stderr).slice(-300)}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && show(body.data) === show(await main('g-owner')), `its answer is the route's; got ${show(body).slice(0, 500)}`);
});

test('LM20 [AC5, Decisions 1 and 5]: it is listed for an admin, with its inputs and refusals, and has its /docs entry', async () => {
  const { a } = await mainRun();
  needDecl();
  const listed = a.req('list');
  const e = ((listed.body.data && listed.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'list-misfits');
  assert(e, `graph list-misfits is listed for an admin; problems: ${show(listed.body.data && listed.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph list-misfits', `a GET read for the owner and admins; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(show(Object.keys(e.inputs).sort()) === show(['concept', 'cursor', 'limit', 'pov']), `its inputs: concept, pov, limit and cursor, and no set or direct (Decision 1); got ${show(Object.keys(e.inputs))}`);
  assert(e.inputs.concept.required !== true, `concept isn't required: with none, every concept is judged (ADR graph-operations-first-slice/0078 Decision 6); got ${show(e.inputs.concept)}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  // No input is required now, so the catalog lists no missing-input for it (ADR graph-operations-first-slice/0078 Decision 6).
  assert(!codes.includes('missing-input:400'), `with no input required, missing-input isn't among its refusals; got ${show(codes)}`);
  for (const c of ['unknown-node:404', 'not-a-concept:409', 'no-schema:409', 'unknown-pov:400', 'invalid-cursor:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const names = p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null;
    process.stdout.write('RESULT:' + JSON.stringify({ methods: p ? Object.keys(p) : null, names, text: p ? JSON.stringify(p) : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-misfits-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && show(docs.methods) === show(['get']), `/docs has GET ${ROUTE}; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
  assert(show(docs.names) === show(['concept', 'cursor', 'limit', 'pov']), `/docs gives its four query parameters; got ${show(docs.names)}`);
  assert(/rules check-brain/.test(docs.text) && /enumerated-value-allowed/.test(docs.text) && !/\bA\d+\.\d+/.test(docs.text), '/docs says which rules it judges and which check runs the firmware\'s rules, and names no board id (story 88, AC4)');
});

test('LM21 [AC5, Decision 9; story 88, AC1 and AC4]: its summary and description say what it judges, from which point of view, that rules check has no scan for it, and what it leaves out; nothing says "rule 10" or a board id', () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  assert(decl.group === 'graph' && decl.name === 'list-misfits' && decl.kind === 'read' && decl.access === 'owner-and-admins', `graph list-misfits, a read for the owner and admins; got ${show({ group: decl.group, name: decl.name, kind: decl.kind, access: decl.access })}`);
  assert(decl.summary === SUMMARY, `its summary is ADR graph-operations-first-slice/0078 Decision 6's; got ${show(decl.summary)}`);
  const text = [].concat(decl.description).join(' ');
  for (const [part, why] of [
    [RULE7, 'the schema rule it judges'],
    [RULE10, 'the enumerated values rule it judges'],
    ['tapestryOwnSections', 'which JSON: a node kept beside is judged with the owner\'s sections laid over its letter'],
    ['update-node', 'a fix with graph update-node shows on the next call'],
    ['everyone', 'the point of view everyone'],
    ['owner', 'the owner\'s point of view, the default, and the one enumerated values are judged from'],
    ['no-json', 'what no-json means'],
    ['unreadable-json', 'what unreadable-json means'],
    ['20,000', 'the item bound'],
    ['20 seconds', 'the time bound'],
    ['rules check', 'that rules check has no scan for either rule, so this read is where they are run over the graph'],
    ['What it leaves out', 'what it leaves out, in a paragraph of its own (story 88, AC1)'],
    ['rules check-brain', 'that rules check-brain runs the firmware\'s rules over the whole graph'],
  ]) assert(text.includes(part), `the description, which /docs and the listing are made from, mentions ${part}: ${why} (Decision 9); got ${show(text.slice(0, 900))}`);
  assert(/\bcache\b/i.test(text), 'it says the derived cache is not what it judges (Decision 3)');
  const published = [decl.summary, text, show(decl.inputs), show(decl.result)].join(' ');
  const ruleTen = published.match(/.{0,80}\brule 10\b.{0,40}/);
  assert(!ruleTen, `nothing published says "rule 10", which in BIBLE §10's numbering keeps concept slugs unique (ADR dlist-watchlist/0001 Amendment 1, item 2); got ${show(ruleTen && ruleTen[0])}`);
  const board = published.match(/.{0,60}(\bA\d+\.\d+|cache rebuild|still to come).{0,40}/i);
  assert(!board, `nothing published names a board id, a cache rebuild or something still to come (story 88, AC4); got ${show(board && board[0])}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-misfits` |')) || '';
  const inRow = row.match(/.{0,60}(\bA\d+\.\d+|cache rebuild|still to come).{0,40}/i);
  assert(row && !inRow && /With no `concept`, every concept is judged/.test(row) && !/whole graph yet/.test(row), `the catalog's row says what the help says, with no board id, cache rebuild or promise (review round 1, finding 3); got ${show(inRow ? inRow[0] : row.slice(0, 200))}`);
});

test('LM22 [AC1, AC4, Decision 7]: every answer validates against the declared result; its findings are tolerate\'s items, its outcomes and stops the three each', async () => {
  needDecl();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(show([...(schema.required || [])].sort()) === show(ANSWER_KEYS), `the declared result requires ${ANSWER_KEYS.join(', ')}; got ${show(schema.required)}`);
  const P = schema.properties || {};
  delete require.cache[require.resolve(READS)];
  const R = require(READS);
  assert(show(P.pov) === show(R.POV), `pov is reads.js's POV; got ${show(P.pov)}`);
  const item = (P.elements && P.elements.items) || {};
  assert(show([...(item.required || [])].sort()) === show(ELEMENT_KEYS), `an element requires ${ELEMENT_KEYS.join(', ')}; got ${show(item.required)}`);
  const IP = item.properties || {};
  delete require.cache[require.resolve(SCHEMAS)];
  const Sch = require(SCHEMAS);
  assert(show((IP.findings || {}).items) === show(Sch.TOLERATED_ITEM), `a finding is _schemas.js's TOLERATED_ITEM, tolerate's shape (Decision 3); got ${show((IP.findings || {}).items)}`);
  assert(show(sorted((IP.outcome || {}).enum || [])) === show(['misfit', 'no-json', 'unreadable-json']), `outcome is misfit, no-json or unreadable-json; got ${show(IP.outcome)}`);
  assert(show(sorted((IP.keptIn || {}).enum || [])) === show(['beside', 'json-tag']), `keptIn is json-tag or beside; got ${show(IP.keptIn)}`);
  assert(show(sorted(((P.stopped || {}).enum || []).filter((x) => x !== null))) === show(['item-limit', 'page-full', 'time-limit']) && (P.stopped.nullable === true || (P.stopped.enum || []).includes(null)), `stopped is page-full, item-limit, time-limit or null; got ${show(P.stopped)}`);
  const NJ = (P.notJudged && P.notJudged.properties) || {};
  assert(NJ.noJson && NJ.unreadable, `notJudged is { noJson, unreadable }; got ${show(P.notJudged)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const m = (await mainRun()).a;
  const f = (await fixRun()).a;
  const s = (await schemaRun()).a;
  const e = await enumRun();
  const answers = [
    ...['g-owner', 'g-owner-named', 'g-owner-pubkey', 'g-everyone', 'b-owner', 'b-everyone', 'g-admin'].map((i) => [i, m.req(i)]),
    ['b-after', f.req('b-after')], ['g-after', f.req('g-after')], ['g-weight', s.req('g-weight')],
    ['bot-owner', e.a.req('bot-owner')], ['bot-everyone', e.a.req('bot-everyone')], ['bot-after', e.b.req('bot-after')],
    ['cli', { status: 200, body: JSON.parse(m.cmd('cli').stdout) }],
    ...(await pagesRun()).pages.map((p, i) => [`page ${i + 1}`, { status: 200, body: { data: p } }]),
  ];
  for (const [id, x] of answers) {
    const d = answer(x, id);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors)}`);
  }
});

/** The text of a markdown document from the heading that starts with `from` up to the next heading at its level or above. */
function sectionOf(file, from) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const start = text.indexOf(from);
  assert(start >= 0, `${file} has a heading starting ${show(from)}`);
  const level = (from.match(/^#+/) || ['##'])[0];
  const rest = text.slice(start + from.length);
  const next = rest.search(new RegExp(`\\n#{1,${level.length}} `));
  return next < 0 ? rest : rest.slice(0, next);
}
const fieldOf = (section, label) => (section.split('\n').find((l) => l.startsWith(`- **${label}:**`)) || '');

test('LM23 [AC5, Decision 9]: the rulebook\'s rules 7 and 10 name it in their Check fields, and firmware\'s copies of them; the catalog has its row; BIBLE §10\'s Tolerated misfits bullet names it', () => {
  for (const [from, file] of [['## 7. `element-fits-schema`', 'element-fits-schema.json'], ['## 10. `enumerated-value-allowed`', 'enumerated-value-allowed.json']]) {
    const s = sectionOf('docs/GRAPH_RULES.md', from);
    assert(/graph list-misfits/.test(fieldOf(s, 'Check')), `the rulebook's ${from.slice(3)} names graph list-misfits in its Check field (Decision 9; what it says of each mode is story graph-operations-first-slice #97's); got ${show(fieldOf(s, 'Check').slice(0, 300))}`);
    assert(/dlist-watchlist\/0003/.test(fieldOf(s, 'Source')), `its Source gives ADR dlist-watchlist/0003; got ${show(fieldOf(s, 'Source').slice(0, 300))}`);
    const element = fs.readFileSync(path.join(ROOT, 'firmware/versions/v1.0.0/concepts/graph-rule/elements', file), 'utf8');
    assert(/graph list-misfits/.test(element), `firmware's copy of it, ${file}, made with node src/firmware/graph-rules.js, says so too`);
  }
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-misfits` |')) || '';
  assert(row && /`concept`/.test(row) && /`pov\?`/.test(row) && /`limit\?`/.test(row) && /`cursor\?`/.test(row) && /dlist-watchlist\/0003/.test(row), `the catalog has a list-misfits row, giving concept, pov?, limit?, cursor? and the ADR; got ${show(row.slice(0, 500))}`);
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  // The counts come from the catalog's own rows, never a literal (story test-suite-hermeticity #5).
  const counted = OC.countedProblems(catalog, 'Graph reads', ['list-misfits']);
  assert(counted.length === 0, `"At a glance" counts list-misfits among the graph reads; ${counted.join('; ')}`);
  const bible = sectionOf('BIBLE.md', '### Intentional Violations');
  const bullet = bible.split('\n').find((l) => /Tolerated misfits/.test(l)) || '';
  assert(/graph list-misfits/.test(bullet), `BIBLE §10's Tolerated misfits bullet names graph list-misfits for finding what is left to fix; got ${show(bullet)}`);
});

test('LM24 [AC5, Decision 9]: add-to-concept and update-node point to it: their descriptions, and the note of a call that tolerated a misfit, naming the concept', async () => {
  for (const file of [ADD_DECL, UPD_DECL]) {
    delete require.cache[require.resolve(file)];
    const text = [].concat(require(file).description).join(' ');
    assert(/graph list-misfits/.test(text), `${path.basename(file)}'s description, in its tolerate paragraph, names graph list-misfits; it doesn't yet`);
  }
  const { a, k } = await setup();
  for (const [id, key] of [['add-cb', k.gadget], ['add-dutch', k.beagle]]) {
    const note = String(a.req(id).body.data.note);
    assert(note.includes(`graph list-misfits with concept ${key}`), `${id}'s note says graph list-misfits with concept ${key} lists what is left to fix (say.toleratedNote); got ${show(note)}`);
  }
  const f = (await fixRun()).a;
  const note = String(f.req('cb-partial').body.data.note);
  assert(note.includes(`graph list-misfits with concept ${k.gadget}`), `update-node's note for a tolerated misfit says it too; got ${show(note)}`);
});

// ── the design: one walk, one set of bounds, one way to read a node's JSON ──
test('LM25 [Decisions 2, 6 and 8]: list-elements\' walk is shared, not copied; WALK is required, not copied; jsonFrom answers what jsonOf answers for each of beagle\'s elements', async () => {
  const le = fs.readFileSync(LE_DECL, 'utf8');
  assert(!/function walkOf\s*\(/.test(le) && !/function types\s*\(/.test(le), 'list-elements.js no longer defines walkOf and types itself: they moved to a shared module (Decision 2)');
  const shared = (le.match(/require\('\.\/(_[\w-]+)'\)/g) || []).map((x) => x.match(/'\.\/(_[\w-]+)'/)[1]);
  const sources = [DECL, WALKER].filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  assert(sources.length > 0, 'list-misfits.js and _misfits.js exist (Decision 1, Amendment 1)');
  const walkHome = shared.find((m) => new RegExp(`require\\('\\./${m}'\\)`).test(sources) && /walkOf/.test(fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph', `${m}.js`), 'utf8')));
  assert(walkHome, `list-misfits requires the same module list-elements takes walkOf from; list-elements requires ${show(shared)}`);
  assert(!/\b20000\b|\b20_000\b|ms:\s*20/.test(sources) && /\bWALK\b/.test(sources), 'list-misfits uses WALK, required from rules/_rules.js or reads.js, not a copy of its numbers (Decision 6)');
  const out = await walkRun();
  assert(!out.shared.error, `the child's jsonFrom check failed: ${String(out.shared.error).slice(0, 500)}`);
  assert(out.shared.hasJsonFrom === true, '_memberships.js exports jsonFrom(facts, row, tags, kept, { letter }), jsonOf\'s pure part (Decision 8)');
  assert(out.shared.checked > 40 && out.shared.differ.length === 0, `jsonFrom, given the node's row and tags, answers or refuses as jsonOf does, for each of beagle's ${out.shared.checked} elements; differ: ${show(out.shared.differ.slice(0, 3))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
