'use strict';
/**
 * tapestry-explorer-change #8: add and remove a relationship, and move one of its ends, from a word's Relationships tab,
 * rendered in Node from the outside. Who sees "Add a relationship" (CH8), "Move" (CH95) and "Remove" (CH9), and on
 * which rows (CH74); the form of a new relationship (CH78 to CH87, CH141) with its chooser of types (CH82 to CH84) and
 * the chooser over the whole graph (CH75 to CH77); added, already there, refused (CH88 to CH90, CH43, CH47, CH52 to
 * CH54); remove (CH91 to CH94); move (CH96 to CH102); and the looks in source.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/8-relationships.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0008-relationships.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/8-relationships.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (the stand-in router that keeps a navigation's
 * state, the design system's Button and Card, the window, the tree readers, the recorded focus and the stand-in for
 * ExplorerPage with its toast), copied as each page suite copies it, with its fake graph replaced. fetch answers, by kind:
 *   - 'word'           GET  list-validation-nodes      a word's head: node, concepts, place
 *   - 'nodeConcepts'   GET  list-node-concepts         its concepts
 *   - 'fields'         GET  list-node-fields           no fields
 *   - 'dry'            POST delete-node, dryRun true   refused firmware-node, so story 7's control stays away
 *   - 'rels'           GET  list-node-relationships    the word's relationships, as the fake holds them
 *   - 'types'          GET  list-relationship-types    child of, knows and lives on declared; HAS_ELEMENT reserved
 *   - 'search'         GET  search-explorer            the fake's nodes whose name holds the words
 *   - 'describe'       GET  describe-relationship      a relationship's properties
 *   - 'lookup'         GET  lookup-nodes               names by key
 *   - 'add'            POST add-relationship           added, or already-there; unknown-node for a key it lacks
 *   - 'remove'         POST remove-relationship        removed, or already-gone
 *   - 'batch'          POST batch                      a removal then an addition, both or neither
 *   - 'edits'        GET  lifecycle/firmware-edits   nothing listed (story firmware-safety-switch #4): a word's page asks it
 *                                                 for the owner on any word of its own, so the fake answers it empty
 *   - 'conceptPage', 'elements', 'marks', 'describeConcept'   the relationship type concept's Elements tab, after CH1
 *
 * Rover, one of the instance's own words and an element of dog, has five relationships: Rover LIVES_ON the farm and
 * Rover CHILD_OF Bella (out), Spot KNOWS Rover with the property since, Max FRIEND_OF Rover (a type nobody declares and
 * nothing reserves), and HAS_ELEMENT from dog's superset (reserved) (in). The barn is an element of place.
 *
 *   RC1  the owner and an admin: CH8 at the right end of the head row, which holds CP8; one read of
 *        list-relationship-types; "Move" then "Remove" at the end of each row of a declared type, after "Preview", with
 *        CH95's and CH9's accessible names; none on the reserved row nor on the undeclared one; CH74 under the caption
 *   RC2  no control and no types read for a signed-in reader or a reader with no role; no row control while the types
 *        read is out or when it failed, and no CH74; CH8 shows all the same
 *   RC3  the form: CH8 open; CH78 its title; CH79 over CH80 (chosen, focused) and CH81; CH82; CH85; CH141 disabled;
 *        Cancel closes it at once, sends nothing, and focus returns to CH8
 *   RC4  the chooser of types: CH30's filter, one row per type (the element's name, the type in mono), CH83; the filter
 *        by name or type; choosing closes it and the button reads the type; Esc closes it; focus back on the button
 *   RC5  no type to add: CH84 in CH82's place and "New element" (CH1), which opens the relationship type concept's
 *        Elements tab with its form open, once: the state then leaves the history entry (review 1, NB7); the types
 *        read failed: X43 with "this graph" and Try again
 *   RC6  the chooser over the whole graph: CH75 while empty, nothing read; after the pause one search-explorer read of
 *        { q, limit 10, offset 0, pov everyone }; each row a name, its kind line, its key cut to 8; CH76 past 10; CH77
 *        for none and for bad-query; X43 with "the whole graph" for a failure; a 401 to the gate; a late answer dropped
 *   RC7  adding: CH86 and CH87 once both are chosen, either way round; one POST of { from, to, type }; every control
 *        disabled while it goes; then the form closes, the tables read again, the toast CH88 with "See the change" and
 *        CH64's accessible name, and focus on CH8
 *   RC8  already there: the form closes, the tables read again, the toast CH89 with "Close" alone
 *   RC9  a refused add stands at the form's top titled CH43: CH90 for unknown-node on the other end, CH54 on the
 *        word's; CH47 naming the concept, from the word's, the chosen node's, or a lookup-nodes read; CH52 with Try
 *        again, which sends the same body; CH54 with CH53; a 401 to the gate; the form keeps its choices
 *   RC10 remove: one POST of the row's { from, to, type }, asked nothing first; CH91, muted and aria-disabled, while it
 *        goes, "Move" aria-disabled too, a second press sending nothing; then the tables read again, the toast CH92,
 *        and focus on the head row
 *   RC11 already gone: CH93 with "Close" alone; a refused removal: CH94 at the top of the row's card, CH54 or CH52
 *        with Try again
 *   RC12 the move card: a row of its own under the row, one cell across, titled CH96; "Move" open; CH97 focused; one
 *        describe-relationship read; no filled button before a choice; Cancel, and "Move" again, close it
 *   RC13 the properties: CH102 with the names in mono; the filled button waits on the read; a failed read shows X43
 *        with "this relationship" and Try again
 *   RC14 moving: CH98 and CH99; one POST of the batch's two steps, the word keeping its end; then the card closes, the
 *        tables read again, the toast CH100 with the word's end first and the add step's change, focus on the head row
 *   RC15 a refused move turns the card into the panel alone, which takes focus: CH101 over CH90 for unknown-node in
 *        the add step, with the chooser CH97 kept so the reader can choose again, CH54 in the remove step, CH47, CH52
 *        with Try again (review 1, Blocking 3)
 *   RC16 the files: explorer.css holds the head row, the controls cell, the muted removing, the move card, CH74 in the
 *        body color, and under 1024 px the controls on a line of their own at the row's start, 44 px high (review 1,
 *        Blocking 2 and NB8), with no color of its own and no motion; Chooser.jsx exports ChooserShell;
 *        GraphChooser.jsx exists; the concept's Relationships tab passes no change to the view
 *   RC17 review 1's other fixes: a chosen chooser named by its words then the choice (NB1); CH8 not drawn while the
 *        form is open (NB8); CH74 only over rows a card draws (NB4); the table's class for the narrow rule; focus kept
 *        after the first add and the last removal (NB5); a refused removal's CH94 gone after an add or a move (NB3); a
 *        move card's filled button waiting on a removal, its choice kept when another row goes (NB6)
 *
 * EXPECTED at Test Design: RC1 to RC15 fail at the first missing control ("Add a relationship" is not on the page, or a
 * row has no "Move"), RC2's reader cases pass as guards; RC16 at the first missing CSS rule or file. Added at review 1:
 * RC5's NB7 lines, RC15's shape, RC16's narrow rule and RC17 failed on the round-1 code (4 failed, 13 passed).
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0008';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const EDITS_PATH = '/api/tapestry/lifecycle/firmware-edits';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const nodePath = (k) => `/explorer/node/${k}`;
const RELS = `${nodePath('tk-rover')}/relationships`;
// The fills X43 takes here (src/lib/explorerWords.js FILLS, the words file's X43 examples).
const FILL = { graph: 'this graph', theWholeGraph: 'the whole graph', thisRelationship: 'this relationship' };

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'LIVES_ON per design D9: run graph add-relationship with the change log';

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

let rowsCache = null;
function wordsFile() {
  if (rowsCache) return rowsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  rowsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r, `the words file has no row with the id ${id}`);
  const q = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const one = (id) => words(id)[0];
  wCache = {
    X126: words('X126'), CH1: one('CH1'), CH8: one('CH8'), CH9: words('CH9'), CH27: one('CH27'), CH30: one('CH30'), CH34: one('CH34'), CH43: one('CH43'),
    CH47: one('CH47'), CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH64: words('CH64'),
    CH95: [one('CH95'), words('CH95', 'Where it stands').slice(-1)[0]], CH141: one('CH141'),
    CP8: words('CP8', 'Caption')[0], X33: words('X33'), X43: one('X43'), X138: words('X138'), X141: one('X141'), X177: words('X177'), K5: words('K5', 'Kind line')[0],
  };
  for (let n = 74; n <= 102; n++) if (n !== 95) wCache[`CH${n}`] = one(`CH${n}`);
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('').split('`').join('');

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeOf = (k, name, o = {}) => ({ tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false });
const DOG_C = { tapestryKey: 'tk-dog', name: 'dog' };
const PLACE_C = { tapestryKey: 'tk-place', name: 'place' };
const RT_C = { tapestryKey: 'tk-rt', name: 'relationship type' };
const DOG_SUPERSET = { tapestryKey: 'tk-dog-superset', name: 'superset for the concept of dogs' };
const UNNAMED = '0a1b2c3d-0000-4000-8000-000000000001';
const TYPES = {
  concept: { tapestryKey: 'tk-rt', address: `39998:${AUTHOR}:relationship-type`, found: true },
  types: [
    { type: 'CHILD_OF', element: { tapestryKey: 'tk-rt-child-of', name: 'child of' } },
    { type: 'KNOWS', element: { tapestryKey: 'tk-rt-knows', name: 'knows' } },
    { type: 'LIVES_ON', element: { tapestryKey: 'tk-rt-lives-on', name: 'lives on' } },
  ],
  reserved: ['FOLLOWS', 'HAS_ELEMENT', 'REFERENCES'],
};

function makeGraph() {
  const nodes = new Map();
  const add = (k, name, o = {}) => { nodes.set(k, { key: k, name, node: nodeOf(k, name, o), concepts: o.concepts || [], kind: o.kind || 'word', workedOutName: o.workedOutName || null }); };
  add('tk-rover', 'Rover', { concepts: [DOG_C] });
  add('tk-farm', 'the farm', { concepts: [PLACE_C] });
  add('tk-barn', 'the barn', { concepts: [PLACE_C] });
  add('tk-bella', 'Bella', { concepts: [DOG_C] });
  add('tk-max', 'Max', { concepts: [DOG_C] });
  add('tk-spot', 'Spot', { concepts: [DOG_C] });
  add('tk-dog-superset', DOG_SUPERSET.name, { kind: 'superset' });
  add(UNNAMED, null, { concepts: [PLACE_C], workedOutName: null });
  const rels = [
    { type: 'LIVES_ON', from: 'tk-rover', to: 'tk-farm', props: {} },
    { type: 'CHILD_OF', from: 'tk-rover', to: 'tk-bella', props: {} },
    { type: 'KNOWS', from: 'tk-spot', to: 'tk-rover', props: { since: '2020' } },
    { type: 'FRIEND_OF', from: 'tk-max', to: 'tk-rover', props: {} },
    { type: 'HAS_ELEMENT', from: 'tk-dog-superset', to: 'tk-rover', props: {} },
  ];
  return { nodes, rels, changes: 0 };
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph add-relationship failed: ${SECRET}`, code: 'failed' } };
const THROW = { __throw: 'Failed to fetch' };

const hasRel = (G, r) => G.rels.some((x) => x.type === r.type && x.from === r.from && x.to === r.to);
const neighbor = (G, k) => {
  const n = G.nodes.get(k);
  return { ...(n ? n.node : nodeOf(k, null)), workedOutName: n ? n.workedOutName : null, kind: n ? n.kind : 'outside', isWord: !!n && n.kind === 'word' };
};
function relsAnswer(G, call) {
  const k = call.query.get('node');
  if (!G.nodes.has(k)) return refused(404, 'unknown-node', { input: 'node' });
  const asked = call.query.getAll('types').filter(Boolean);
  const order = (a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : 0);
  const outAll = G.rels.filter((r) => r.from === k).sort(order);
  const inAll = G.rels.filter((r) => r.to === k && r.from !== k).sort(order);
  const row = (r, direction) => ({ type: r.type, direction, from: r.from, to: r.to, node: neighbor(G, direction === 'out' ? r.to : r.from) });
  const keep = (list) => (asked.length ? list.filter((r) => asked.includes(r.type)) : list);
  const counts = new Map();
  for (const r of outAll) counts.set(r.type, { type: r.type, count: (counts.get(r.type) || { count: 0 }).count + 1, out: ((counts.get(r.type) || {}).out || 0) + 1, in: (counts.get(r.type) || {}).in || 0 });
  for (const r of inAll) counts.set(r.type, { type: r.type, count: (counts.get(r.type) || { count: 0 }).count + 1, out: (counts.get(r.type) || {}).out || 0, in: ((counts.get(r.type) || {}).in || 0) + 1 });
  const bucket = (list, direction) => ({ total: list.length, matched: keep(list).length, offset: 0, relationships: keep(list).map((r) => row(r, direction)) });
  return ok({
    node: G.nodes.get(k).node, pov: POV, types: [...counts.values()].sort(order), tagCount: 0, hasAuthor: false,
    out: bucket(outAll, 'out'), in: bucket(inAll, 'in'),
  });
}
function changeEntry(G, op, changes) {
  G.changes += 1;
  return { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: `graph ${op}`, changes, note: SECRET };
}
function addAnswer(G, b) {
  for (const end of ['from', 'to']) if (!G.nodes.has(b[end])) return refused(404, 'unknown-node', { input: end });
  const relationship = { type: b.type, from: b.from, to: b.to };
  if (hasRel(G, b)) return ok({ relationship, outcome: 'already-there', change: null });
  G.rels.push({ ...relationship, props: {} });
  return ok({ relationship, outcome: 'added', change: changeEntry(G, 'add-relationship', [{ change: 'relationship-added', ...relationship }]) });
}
function removeAnswer(G, b) {
  for (const end of ['from', 'to']) if (!G.nodes.has(b[end])) return refused(404, 'unknown-node', { input: end });
  const relationship = { type: b.type, from: b.from, to: b.to };
  if (!hasRel(G, b)) return ok({ relationship, outcome: 'already-gone', change: null });
  G.rels = G.rels.filter((x) => !(x.type === b.type && x.from === b.from && x.to === b.to));
  return ok({ relationship, outcome: 'removed', change: changeEntry(G, 'remove-relationship', [{ change: 'relationship-removed', ...relationship }]) });
}
function batchAnswer(G, b) {
  const saved = { rels: G.rels.slice(), changes: G.changes };
  const steps = [];
  for (const [index, s] of (b.steps || []).entries()) {
    const a = s.op === 'remove-relationship' ? removeAnswer(G, s.inputs) : s.op === 'add-relationship' ? addAnswer(G, s.inputs) : refused(400, 'invalid-input');
    if (a.__status !== 200) {
      G.rels = saved.rels;
      G.changes = saved.changes;
      return { __status: a.__status, body: { ...a.body, step: { index, op: s.op, as: null } } };
    }
    steps.push({ index, op: s.op, as: null, data: a.body.data });
  }
  const changed = steps.filter((s) => s.data.change).length;
  return ok({ steps, labels: {}, counts: { steps: steps.length, changed, unchanged: steps.length - changed }, change: null });
}
function searchAnswer(G, call) {
  const q = String(call.query.get('q') || '').trim().toLowerCase();
  if (!/[a-z0-9]/.test(q)) return refused(400, 'bad-query', { input: 'q' });
  const limit = Number(call.query.get('limit') || 20);
  const hits = [...G.nodes.values()].filter((n) => n.kind === 'word' && n.name && n.name.toLowerCase().includes(q))
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .map((n) => ({ ...n.node, kind: 'word', hasSuperset: false, concepts: n.concepts }));
  return ok({ total: hits.length, results: hits.slice(0, limit) });
}

function defaultAnswer(G, call) {
  const q = call.query;
  if (call.kind === 'edits') return ok({ count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 });
  if (['word', 'nodeConcepts', 'fields'].includes(call.kind)) {
    const k = q.get('node');
    const n = G.nodes.get(k);
    if (!n) return refused(404, 'unknown-node');
    const concepts = n.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }));
    if (call.kind === 'word') return ok({ node: n.node, pov: POV, concepts, validationNodes: [], place: { as: 'element', concept: concepts[0] || DOG_C }, relationshipRecord: false, tapestry: false });
    if (call.kind === 'nodeConcepts') return ok({ node: k, pov: POV, concepts: concepts.map((c) => ({ ...c, key: c.name, sets: [] })), wordTypes: null });
    return ok({ node: k, pov: POV, header: false, json: 'missing', concepts: concepts.map((c) => ({ ...c, key: c.name })), sections: {}, schemas: [] });
  }
  if (call.kind === 'dry') return refused(409, 'firmware-node', { input: 'node' });
  if (call.kind === 'rels') return relsAnswer(G, call);
  if (call.kind === 'types') return ok(TYPES);
  if (call.kind === 'search') return searchAnswer(G, call);
  if (call.kind === 'describe') {
    const r = G.rels.find((x) => x.type === q.get('type') && x.from === q.get('from') && x.to === q.get('to'));
    return r ? ok({ type: r.type, pov: POV, from: neighbor(G, r.from), to: neighbor(G, r.to), properties: r.props }) : refused(404, 'unknown-relationship');
  }
  if (call.kind === 'lookup') {
    return ok({ pov: POV, nodes: q.getAll('nodes').map((k) => ({ tapestryKey: k, exists: G.nodes.has(k), name: G.nodes.has(k) ? G.nodes.get(k).name : null, workedOutName: null, kind: G.nodes.has(k) ? G.nodes.get(k).kind : null })) });
  }
  if (call.kind === 'add') return addAnswer(G, call.body || {});
  if (call.kind === 'remove') return removeAnswer(G, call.body || {});
  if (call.kind === 'batch') return batchAnswer(G, call.body || {});
  if (call.kind === 'conceptPage') {
    return q.get('concept') === 'tk-rt'
      ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [{ ...nodeOf('tk-rt', 'relationship type'), address: TYPES.concept.address, description: null, names: { singular: 'relationship type', plural: 'relationship types' }, hasSuperset: true }], cursor: null })
      : refused(404, 'unknown-node');
  }
  if (call.kind === 'elements') return ok({ concept: q.get('concept'), set: null, direct: false, pov: POV, kept: 0, leftOut: 0, elements: [], cursor: null });
  if (call.kind === 'marks') return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
  return R500;
}

function kindOf(op, q, method, body) {
  if (op === 'lifecycle/firmware-edits') return method === 'GET' ? 'edits' : null;
  if (method === 'POST') {
    if (op === 'delete-node') return body && body.dryRun === true ? 'dry' : 'delete';
    return { 'add-relationship': 'add', 'remove-relationship': 'remove', batch: 'batch' }[op] || null;
  }
  if (method !== 'GET') return null;
  if (op === 'list-concepts' && q.get('concept')) return 'conceptPage';
  return {
    'list-validation-nodes': 'word', 'list-node-concepts': 'nodeConcepts', 'list-node-fields': 'fields',
    'list-node-relationships': 'rels', 'list-relationship-types': 'types', 'search-explorer': 'search',
    'describe-relationship': 'describe', 'lookup-nodes': 'lookup', 'list-elements': 'elements', 'check-elements': 'marks',
    'describe-concept': 'describeConcept',
  }[op] || null;
}

function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
function seq(x) {
  const items = Array.isArray(x) ? x.slice() : [x];
  return (call) => {
    const item = items.length > 1 ? items.shift() : items[0];
    return typeof item === 'function' ? item(call) : item;
  };
}

function makeFetch(G, answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  const f = { calls, unknown };
  f.fetch = async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const method = String((init && init.method) || 'GET').toUpperCase();
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : u.pathname === EDITS_PATH ? 'lifecycle/firmware-edits' : null;
    const headers = (init && init.headers) || {};
    const type = typeof headers.get === 'function' ? headers.get('Content-Type') : (headers['Content-Type'] || headers['content-type']);
    let body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
    const kind = op && kindOf(op, u.searchParams, method, body);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method, type: type || null, body, index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (typeof a === 'function') a = a(call);
    if (a && a.__throw) throw new TypeError(a.__throw);
    const s = a && a.__status !== undefined ? a : { __status: 200, body: a };
    const response = {
      ok: s.__status >= 200 && s.__status < 300,
      status: s.__status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => JSON.parse(JSON.stringify(s.body)),
      text: async () => JSON.stringify(s.body),
    };
    response.clone = () => response;
    return response;
  };
  return f;
}

// ── the stand-in router (test/tapestry-explorer-new-element.test.js's, keeping a navigation's state) ──────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
/** Every branch of the route tree, as React Router's flattenRoutes builds them: a route with no path and no index none. */
function flatten(routes, parents = [], base = '') {
  const out = [];
  routes.forEach((route) => {
    const own = route.path || '';
    const full = own.startsWith('/') ? own : joinPaths(base, own);
    const chain = [...parents, { route, path: full }];
    if (route.children && route.children.length) out.push(...flatten(route.children, chain, full));
    if (route.path == null && !route.index) return;
    const segs = full.split('/');
    let score = segs.length + (segs.includes('*') ? -2 : 0) + (route.index ? 2 : 0);
    for (const s of segs) if (s !== '*') score += PARAM.test(s) ? 3 : s === '' ? 1 : 10;
    out.push({ path: full, chain, score });
  });
  return out;
}
function matchRoutes(tree, pathname) {
  const branches = flatten(tree).map((b, i) => ({ ...b, i })).sort((a, b) => b.score - a.score || a.i - b.i);
  const segs = segsOf(pathname).map(decodeURIComponent);
  for (const b of branches) {
    const pat = segsOf(b.path);
    const params = {};
    let ok2 = true;
    let splat = false;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); splat = true; break; }
      if (i >= segs.length) { ok2 = false; break; }
      if (PARAM.test(pat[i])) params[pat[i].slice(1)] = segs[i];
      else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) { ok2 = false; break; }
    }
    if (!ok2 || (!splat && segs.length !== pat.length)) continue;
    return b.chain.map((m) => {
      const fixed = segsOf(m.path).filter((s) => s !== '*').length;
      return { route: m.route, params, pathnameBase: `/${segs.slice(0, fixed).join('/')}`, splat: segsOf(m.path).includes('*') };
    });
  }
  return null;
}

function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state === undefined ? null : e.state, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}`, state: opts.state === undefined ? null : opts.state };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace, state: entry.state });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: there is no entry before this one'); r.at -= 1; tell(); };
  return r;
}

function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}${(to && to.hash) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    assert(!m.splat, `a relative address (${show(s)}) inside the splat route ${show(m.route.path)}: give an absolute one there (plan, "The stand-in router")`);
    const [p, q] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${q ? `?${q}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const press = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press(href, props.replace, props.state);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
    return null;
  }
  const navigators = new Map();
  const module = {
    __esModule: true,
    Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => { const c = useRoute(); return { ...c.matches[c.depth].params }; },
    useLocation: () => r.location(),
    useSearchParams: () => {
      if (!ref.setSearch) {
        ref.setSearch = (next, options) => {
          const cur = new URLSearchParams(r.location().search);
          const v = typeof next === 'function' ? next(cur) : next;
          const qs = new URLSearchParams(v).toString();
          r.writes.push({ pathname: r.location().pathname, search: qs, options: options === undefined ? null : options });
          r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, options || {});
        };
      }
      return [new URLSearchParams(r.location().search), ref.setSearch];
    },
    useNavigate: () => {
      const c = useRoute();
      const base = c.matches[c.depth].pathnameBase;
      if (!navigators.has(base)) navigators.set(base, (to, opts = {}) => (typeof to === 'number' ? (to === -1 ? r.back() : assert(false, `navigate(${to})`)) : r.go(resolveTo(to, c), opts)));
      return navigators.get(base);
    },
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) { ref.unmatched.push(r.location().pathname); return null; }
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}


// ── the design system and the globals (test/tapestry-explorer-marks.test.js's) ───────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const win = {
    document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: CONCEPTS, search: '', hash: '', href: `https://${HOST}${CONCEPTS}` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}
function stubMap(h, ref) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  const router = routerModule(h, ref);
  ref.RouterRoot = router.RouterRoot;
  ref.routerModule = router.module;
  return {
    'react-router-dom': router.module,
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}


// ── reading the tree (test/tapestry-explorer-marks.test.js's) ────────────────────────────────────────────────────────

// ── reading the tree ─────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const squash = (s) => String(s).replace(/\s+/g, '');
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const isRow = (x) => x.type === 'tr' || x.props.role === 'row';
const isPreviewCell = (x) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((x && x.props && x.props.className) || ''));
const isCell = (x) => !isPreviewCell(x) && (['td', 'th'].includes(x.type) || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(x.props.role));
const isDataCell = (x) => !isPreviewCell(x) && ((x.type === 'td' && !x.props.role) || x.props.role === 'cell' || x.props.role === 'gridcell');
const isHeadCell = (x) => !isPreviewCell(x) && (x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col'));
const outsideButtons = (x) => flat(vtext(x, isButton));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s);
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s);
function pathTo(node, target, acc = []) {
  if (node === target) return [...acc, node];
  for (const c of node.children || []) {
    if (c && typeof c === 'object') { const found = pathTo(c, target, [...acc, node]); if (found) return found; }
  }
  return null;
}
/** The part a title heads: the nearest ancestor of the title that holds more than the title's own words. */
function cardOf(tree, title) {
  const hits = visibleAll(tree, (x) => flat(vtext(x)) === title);
  const deepest = hits.find((x) => !hits.some((y) => y !== x && contains(x, y)));
  if (!deepest) return null;
  const up = pathTo(tree, deepest);
  for (let i = up.length - 2; i >= 0; i--) {
    if (flat(vtext(up[i])) !== title || all(up[i], isHidden).length > 0) return up[i];
  }
  return null;
}
/** The visible strings of a part, in order, each trimmed. */
function strings(scope) {
  const out = [];
  (function go(x) {
    if (x === null || x === undefined) return;
    if (typeof x === 'string') { if (x.trim()) out.push(x.trim()); return; }
    if (isHidden(x)) return;
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
/** The still bars of a part: each empty element hidden from assistive technology, or under one that is. */
function hiddenBars(scope) {
  const out = [];
  (function go(x, hidden) {
    if (!x || typeof x === 'string') return;
    const h = hidden || isHidden(x);
    const kids = x.children || [];
    if (h && !kids.some((c) => typeof c !== 'string' || c.trim()) && !['br', 'img', 'input'].includes(x.type)) out.push(x);
    kids.forEach((c) => go(c, h));
  })(scope, false);
  return out;
}
/** Each status region of a tree as [where, words]: where is the title of the card that holds it, or "page" outside any
 *  card, so a region keeps its name from one render to the next while other regions come and go (corrected in the
 *  fix round: the first form compared the regions by count). */
function statusTexts(tree) {
  const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
  const cards = all(tree, (x) => isNode(x) && x.props['data-ds'] === 'Card');
  return all(tree, (x) => isNode(x) && x.props.role === 'status').map((x) => {
    const card = cards.filter((c) => contains(c, x)).pop();
    const h = card ? all(card, (y) => isNode(y) && /^h[1-6]$/.test(y.type))[0] : null;
    return [card ? (h ? flat(text(h)) : 'card') : 'page', flat(text(x))];
  });
}
/** Whether `caption` first stood in a status region, at render `from` or later, a render after that same region stood
 *  empty, so a screen reader hears it (B34; the tables do the same, ElementsTable.jsx). */
function heldBack(p, caption, from = 0) {
  const i = p.statuses.findIndex((s, j) => j >= from && s.some(([, words]) => words === caption));
  if (i < 1) return false;
  const where = p.statuses[i].find(([, words]) => words === caption)[0];
  return p.statuses[i - 1].some(([w, words]) => w === where && words === '');
}
/** A card's status regions: how many it holds, whether the first stands right after the card's title, and its words.
 *  A region that keeps its place keeps its node, so a caption that arrives later lands in a region that already stood
 *  (review round 2, Non-blocking 1; the tables' regions do the same, ElementsTable.jsx). */
function cardRegion(card, title) {
  const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
  const regions = all(card, (x) => isNode(x) && x.props.role === 'status');
  const kids = (card.children || []).filter(isNode);
  const afterTitle = kids.length > 1 && /^h[1-6]$/.test(kids[0].type) && flat(text(kids[0])) === title && kids[1].props.role === 'status';
  return { count: regions.length, afterTitle, words: regions.length ? flat(text(regions[0])) : null };
}
const regionWrong = (r, want) => (r.count === 1 && r.afterTitle && r.words === want ? null : `one status region right after the title, reading ${show(want)}; got ${r.count} region(s)${r.count ? `, ${r.afterTitle ? 'after the title' : 'not right after the title'}, reading ${show(r.words)}` : ''}`);
/** A card's title element: the heading whose words are `title`. */
const titleIn = (scope, title) => visibleAll(scope, (x) => /^h[1-6]$/.test(x.type) && flat(vtext(x)) === title)[0] || null;
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
/** A node's place in the tree, depth first: an earlier node stands higher on the page. -1 when it is not there. */
function order(tree, target) {
  let i = 0;
  let at = -1;
  (function go(x) {
    if (at >= 0 || !x || typeof x !== 'object') return;
    if (x === target) { at = i; return; }
    i += 1;
    for (const c of x.children || []) go(c);
  })(tree);
  return at;
}
const cardsIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && x.props['data-ds'] === 'Card');

/** The alert that reads `sentence`, and its Try again. */
function failure(tree, sentence) {
  const alerts = visibleAll(tree, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33[0]) : null };
}
function bodyRows(tree) {
  return visibleAll(tree, isRow).filter((r) => all(r, isDataCell).length > 0).map((r) => {
    const cells = all(r, isCell);
    // The wrapper carries props, as every node strings() reads does (corrected at Implementation, story #3's Deviations).
    const own = cells.length ? strings({ props: {}, children: [cells[0]] }).filter((s) => !buttonsIn(cells[0]).some((b) => flat(vtext(b)) === s)) : [];
    return { node: r, cells, name: own[0] || '', nameStrings: own, text: cells.map((c) => flat(vtext(c))) };
  });
}
function headings(tree) {
  return visibleAll(tree, isHeadCell).map((c) => {
    const bs = buttonsIn(c);
    return { node: c, term: headingWords(c) ?? outsideButtons(c), button: bs[bs.length - 1] || null, sort: c.props['aria-sort'] };
  });
}
const heading = (tree, term) => headings(tree).find((x) => x.term === term);
function inputLabelled(tree, labelText) {
  const inputs = visibleAll(tree, (x) => x.type === 'input');
  const labels = visibleAll(tree, (x) => x.type === 'label');
  for (const input of inputs) {
    const id = input.props.id;
    const byFor = labels.find((l) => id && (l.props.htmlFor === id || l.props.for === id));
    const around = labels.find((l) => contains(l, input));
    const by = input.props['aria-labelledby'];
    const named = by ? visibleAll(tree, (x) => String(by).split(/\s+/).includes(x.props.id))[0] : null;
    for (const l of [byFor, around, named]) if (l && flat(vtext(l, (x) => x.type === 'input')) === labelText) return input;
  }
  return null;
}
const tabsNav = (tree) => visibleAll(tree, (x) => x.type === 'nav' || x.props.role === 'navigation')
  .find((x) => linksIn(x).some((a) => W().X177.slice(0, 3).includes(flat(vtext(a))))) || null;

/** Press as a browser does: the handler with an event a link's default can be prevented on. */
async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function back(p) { p.router.back(); await calm(p); return p.env.tree; }

// ── focus, opening a word's page ────────────────────────────────────────────────────────────────────────────────

/** Give each ref a node; focus() records the element it was given to, in p.focused. */
function attachRefs(p, tree) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    const node = {
      scrollHeight: 20, clientHeight: 20, offsetHeight: 20, scrollWidth: 300, clientWidth: 300, scrollTop: 0, scrollLeft: 0,
      value: x.props.value === undefined ? '' : String(x.props.value), style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      focus() { p.focused.push(x); }, blur() {}, select() {}, scrollIntoView() {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
      contains: () => false, getAttribute: () => null, setAttribute() {}, removeAttribute() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 300, bottom: 20, width: 300, height: 20 }),
    };
    if (typeof x.props.ref === 'function') x.props.ref(node);
    else if (typeof x.props.ref === 'object') x.props.ref.current = node;
  }
}

/**
 * Mount the Explorer's routes at o.at (Rover's page by default) as o.role (owner by default). o.answers replaces a
 * read's or the write's answers by kind: an answer, a queue, a function of the call, hold(), or null for the fake's.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  assert(fs.existsSync(TOAST_CONTEXT), `ui/src/pages/explorer/ToastContext.jsx does not exist, so the stand-in for ExplorerPage cannot hold the toast as ExplorerPage does (ADR tapestry-explorer-change/0004 Decision 9)`);
  const p = { status: [], router: makeRouter(o.at || RELS), handlerErrors: [], focused: [] };
  p.G = o.graph || makeGraph();
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => attachRefs(p, tree) });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), 'explorerRoutes.jsx exports the Explorer\'s child routes');
    let toast;
    try { toast = p.env.load(TOAST_CONTEXT); } catch (err) { throw new Error(`ToastContext.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const ToastProvider = toast && (toast.ToastProvider || toast.default);
    assert(typeof ToastProvider === 'function', `ToastContext.jsx exports ToastProvider (ADR tapestry-explorer-change/0004 Decision 9); got ${show(toast && Object.keys(toast))}`);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role === undefined ? 'owner' : o.role };
    // The stand-in for ExplorerPage: the gate is story tapestry-explorer-read #1's; this passes the role and holds the toast.
    function ExplorerShell() { return h(ToastProvider, null, h(Outlet, { context })); }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `the page asked for an address the test does not serve: ${show(p.f.unknown)}`);
    assert(p.ref.unmatched.length === 0, `an address matched no route: ${show(p.ref.unmatched)}`);
    assert(p.handlerErrors.length === 0, `a press raised an error: ${show(p.handlerErrors.map((e) => firstLine(e && e.message)))}`);
  } finally {
    p.restore();
  }
}

// ── reading the tab, the form, the choosers, the toast and the panels ────────────────────────────────────────────

const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => visibleAll(scope, (x) => x.props.role === 'alert')[0] || null;
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono')).map((x) => flat(vtext(x)));
const wait = async (p, ms) => { await new Promise((r) => setTimeout(r, ms)); await calm(p); return p.env.tree; };
const PAUSE = 360;

async function key(p, node, k, what) {
  assert(node, `${what}: not on the page`);
  const target = { value: node.props.value };
  const e = { key: k, code: k, keyCode: k === 'Enter' ? 13 : 27, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  let stopped = false;
  e.stopPropagation = () => { stopped = true; };
  const chain = (pathTo(p.env.tree, node) || [node]).slice().reverse();
  for (const x of chain) {
    if (stopped) break;
    if (typeof x.props.onKeyDown === 'function') { try { await x.props.onKeyDown(e); } catch (err) { p.handlerErrors.push(err); } }
  }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  try { await input.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function pick(p, radio, what) {
  assert(radio && typeof radio.props.onChange === 'function', `${what}: the radio button takes a choice (onChange)`);
  const target = { checked: true, value: radio.props.value };
  try { await radio.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}

const kinds = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const writes = (p) => p.f.calls.filter((c) => ['add', 'remove', 'batch'].includes(c.kind));
const headRow = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-tab-head'))[0] || null;
const addControl = (tree) => { const h = headRow(tree); return h ? buttonNamed(h, W().CH8) : null; };
const dirCard = (tree, i) => cardsIn(tree).find((c) => titleIn(c, W().X138[i])) || null;
const isTypeLink = (y) => y.type === 'a' && hasClass(y, 'mono');
/** The row whose type link reads `type` and whose words hold `other`. */
function relRow(tree, type, other) {
  return visibleAll(tree, (x) => x.type === 'tr').find((tr) => {
    const link = visibleAll(tr, isTypeLink)[0];
    return !!link && flat(vtext(link)) === type && flat(vtext(tr)).includes(other);
  }) || null;
}
const E = {
  lives: ['Rover', 'LIVES_ON', 'the farm', 'the farm'],
  child: ['Rover', 'CHILD_OF', 'Bella', 'Bella'],
  knows: ['Spot', 'KNOWS', 'Rover', 'Spot'],
  friend: ['Max', 'FRIEND_OF', 'Rover', 'Max'],
  has: [DOG_SUPERSET.name, 'HAS_ELEMENT', 'Rover', DOG_SUPERSET.name],
};
const ends = ([from, type, to]) => ({ from, type, to });
const removeOf = (tree, e) => buttonsIn(tree).find((b) => b.props['aria-label'] === fill(W().CH9[1], ends(e))) || null;
const moveOf = (tree, e) => buttonsIn(tree).find((b) => b.props['aria-label'] === fill(W().CH95[1], { ...ends(e), other: e[3] })) || null;
const rowOf = (tree, e) => relRow(tree, e[1], e[3]);
const formOf = (tree) => visibleAll(tree, (x) => x.type === 'form' && hasClass(x, 'explorer-change-form'))[0] || null;
const chooserButtons = (scope) => visibleAll(scope, (x) => isButton(x) && hasClass(x, 'explorer-chooser-button'));
const floatingCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-chooser'))[0] || null;
const chooserRows = (card) => visibleAll(card, (x) => isButton(x) && hasClass(x, 'explorer-chooser-row'));
const filterOf = (card) => inputLabelled(card, W().CH30);
const radios = (scope) => visibleAll(scope, (x) => x.type === 'input' && x.props.type === 'radio');
const filled = (scope) => visibleAll(scope, (x) => x.props['data-ds'] === 'Button' && x.props['data-variant'] === 'primary');
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /graph (add|remove)-relationship|batch/.test(flat(vtext(tree)));
const focusedOn = (p, pred) => { const f = lastFocus(p); return !!f && pred(f); };
const isHead = (x) => hasClass(x, 'explorer-tab-head');
const isCH8 = (x) => isButton(x) && flat(vtext(x)) === W().CH8;
const moveCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-rel-move'))[0] || null;
function panelOf(scope) {
  const a = alertOf(scope);
  if (!a) return null;
  const h = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] || null;
  return { alert: a, title: h ? flat(vtext(h)) : null, words: flat(vtext(a)) };
}
const DONE = (p) => p.f.calls.filter((c) => c.kind === 'rels').length;

/** Open the form: CH8, then the form under the head. */
async function openForm(p, what) {
  const c = addControl(p.env.tree);
  assert(c, `${what}: the head row holds "${W().CH8}" (CH8); the tab reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`);
  await press(p, c, `"${W().CH8}"`);
  const form = formOf(p.env.tree);
  assert(form, `${what}: pressing "${W().CH8}" opens the form of a new relationship (${ADR} Decision 4)`);
  return form;
}
/** Choose a type in the form's chooser of types. */
async function chooseType(p, name, what) {
  const b = chooserButtons(formOf(p.env.tree))[0];
  assert(b && flat(vtext(b)) === W().CH82, `${what}: the form's first chooser reads "${W().CH82}" (CH82)`);
  await press(p, b, `"${W().CH82}"`);
  const row = chooserRows(floatingCard(p.env.tree)).find((r) => flat(vtext(r)).startsWith(name));
  assert(row, `${what}: the chooser of types has a row for ${name}; it reads ${show(floatingCard(p.env.tree) && flat(vtext(floatingCard(p.env.tree))))}`);
  return press(p, row, `the row ${name}`);
}
/** Choose a node in a chooser over the whole graph: open it, type, wait the pause, press the row. */
async function chooseNode(p, button, words, name, what) {
  assert(button, `${what}: the chooser over the whole graph's button`);
  await press(p, button, 'the chooser over the whole graph');
  const box = filterOf(floatingCard(p.env.tree));
  assert(box, `${what}: the chooser's filter box is labelled "${W().CH30}" (CH30)`);
  await type(p, box, words);
  await wait(p, PAUSE);
  const row = chooserRows(floatingCard(p.env.tree)).find((r) => flat(vtext(r)).startsWith(name));
  assert(row, `${what}: the chooser has a row for ${name}; it reads ${show(floatingCard(p.env.tree) && flat(vtext(floatingCard(p.env.tree))))}`);
  return press(p, row, `the row ${name}`);
}
/** The form with LIVES_ON and the barn chosen, starting at Rover. */
async function readyForm(p, what) {
  await openForm(p, what);
  await chooseType(p, 'lives on', what);
  await chooseNode(p, chooserButtons(formOf(p.env.tree))[1], 'barn', 'the barn', what);
  return formOf(p.env.tree);
}
async function openMove(p, e, what) {
  const m = moveOf(p.env.tree, e);
  assert(m, `${what}: the row ${e.slice(0, 3).join(' ')} ends with "Move", named "${fill(W().CH95[1], { ...ends(e), other: e[3] })}" (CH95)`);
  await press(p, m, '"Move"');
  const card = moveCard(p.env.tree);
  assert(card, `${what}: pressing "Move" opens the move card (${ADR} Decision 8)`);
  return card;
}

// ── RC1 and RC2: who sees the controls ──────────────────────────────────────────────────────────────────────────

test('RC1: the owner and an admin see CH8 at the head row\'s end, "Move" and "Remove" on each row of a declared type, and CH74', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const wrong = [];
      const head = headRow(p.env.tree);
      if (!head) wrong.push('the caption line is the head row (explorer-tab-head)');
      else {
        if (String(head.props.tabIndex) !== '-1') wrong.push(`the head row takes focus from code (tabIndex -1); got ${show(head.props.tabIndex)}`);
        if (!flat(vtext(head)).startsWith(`${W().X126[1]}${W().CP8}`)) wrong.push(`the head row holds the tab's name and CP8 at its left; got ${show(flat(vtext(head)))}`);
        const kids = (head.children || []).filter((x) => x && typeof x === 'object');
        const c = addControl(p.env.tree);
        if (!c) wrong.push(`the head row holds "${W().CH8}" (CH8)`);
        else {
          if (kids[kids.length - 1] !== c) wrong.push('CH8 is the head row\'s last child, at its right end');
          if (c.props['data-ds'] !== 'Button') wrong.push('CH8 is the filled Button (ADR tapestry-explorer-finish/0010 Decision 4)');
        }
      }
      const t = kinds(p, 'types');
      if (t.length !== 1) wrong.push(`one read of list-relationship-types; got ${t.length}`);
      for (const e of [E.lives, E.child, E.knows]) {
        const tr = rowOf(p.env.tree, e);
        const mv = moveOf(p.env.tree, e);
        const rm = removeOf(p.env.tree, e);
        if (!tr || !mv || !rm) { wrong.push(`the row ${e.slice(0, 3).join(' ')} ends with "Move" and "Remove", named by CH95 and CH9; got ${show(tr && buttonsIn(tr).map(nameOf))}`); continue; }
        if (flat(vtext(mv)) !== W().CH95[0] || flat(vtext(rm)) !== W().CH9[0]) wrong.push(`the controls read "${W().CH95[0]}" and "${W().CH9[0]}"; got ${show([flat(vtext(mv)), flat(vtext(rm))])}`);
        const cells = (tr.children || []).filter((x) => x && typeof x === 'object');
        const last = cells[cells.length - 1];
        if (!hasClass(last, 'explorer-rel-controls')) wrong.push(`${e[1]}: the controls stand in the row's last cell, explorer-rel-controls`);
        else {
          const bs = buttonsIn(last);
          if (bs[0] !== mv || bs[1] !== rm) wrong.push(`${e[1]}: "Move" comes before "Remove"`);
        }
        if (!isPreviewCell(cells[cells.length - 2])) wrong.push(`${e[1]}: the controls cell comes after "Preview"`);
      }
      for (const e of [E.friend, E.has]) {
        const tr = rowOf(p.env.tree, e);
        if (!tr) { wrong.push(`the row ${e.slice(0, 3).join(' ')} shows`); continue; }
        const named = buttonsIn(tr).map(nameOf).filter((n) => /^(Move|Remove)\b/.test(n));
        if (named.length) wrong.push(`the row ${e.slice(0, 3).join(' ')} has no "Move" and no "Remove"; got ${show(named)}`);
      }
      if (!hasText(p.env.tree, W().CH74)) wrong.push('CH74 stands under the caption, since HAS_ELEMENT shows');
      if (writes(p).length) wrong.push('nothing is sent');
      assert(wrong.length === 0, `RC1 as ${role} (${ADR} Decisions 1 to 3): ${wrong.join('; ')}`);
    });
  }
});

test('RC2: no control and no types read for a reader who may not write; no row control and no CH74 while the types read is out or failed', async () => {
  const wrong = [];
  for (const role of ['signed-in', null]) {
    await withPage({ role }, async (p) => {
      if (!hasText(p.env.tree, W().CP8)) { wrong.push(`${show(role)}: the tab shows its caption`); return; }
      if (addControl(p.env.tree) || buttonNamed(p.env.tree, W().CH8)) wrong.push(`${show(role)}: no "${W().CH8}"`);
      if (buttonsIn(p.env.tree).some((b) => /^(Move|Remove) /.test(nameOf(b)))) wrong.push(`${show(role)}: no "Move" or "Remove"`);
      if (kinds(p, 'types').length) wrong.push(`${show(role)}: no read of list-relationship-types`);
      if (hasText(p.env.tree, W().CH74)) wrong.push(`${show(role)}: no CH74`);
    });
  }
  const h = hold();
  await withPage({ answers: { types: h } }, async (p) => {
    if (!addControl(p.env.tree)) wrong.push('while the types read is out, CH8 shows');
    if (moveOf(p.env.tree, E.lives) || removeOf(p.env.tree, E.lives)) wrong.push('while the types read is out, no row control');
    if (hasText(p.env.tree, W().CH74)) wrong.push('while the types read is out, no CH74');
    h.release(null);
    await calm(p);
    if (!moveOf(p.env.tree, E.lives)) wrong.push('once it answers, the row of LIVES_ON takes its controls');
  });
  for (const [what, a] of [['a 500', R500], ['a failed fetch', THROW]]) {
    await withPage({ answers: { types: a } }, async (p) => {
      if (!addControl(p.env.tree)) wrong.push(`${what}: CH8 shows`);
      if (moveOf(p.env.tree, E.lives) || removeOf(p.env.tree, E.lives)) wrong.push(`${what}: no row control`);
      if (hasText(p.env.tree, W().CH74)) wrong.push(`${what}: no CH74`);
    });
  }
  assert(wrong.length === 0, `RC2 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

// ── RC3 to RC6: the form and its choosers ──────────────────────────────────────────────────────────────────────

test('RC3: the form of a new relationship: its title, which way it runs, its two choosers, CH141 disabled, and Cancel', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const form = await openForm(p, 'RC3');
    const c = addControl(p.env.tree);
    if (c && String(c.props['aria-expanded']) !== 'true') wrong.push(`CH8 reads as open (aria-expanded true); got ${show(c.props['aria-expanded'])}`);
    if (!titleIn(form, fill(W().CH78, { name: 'Rover' }))) wrong.push(`the form's title is "${fill(W().CH78, { name: 'Rover' })}" (CH78)`);
    const legend = visibleAll(form, (x) => x.type === 'legend')[0];
    if (!legend || flat(vtext(legend)) !== W().CH79) wrong.push(`a fieldset whose legend is "${W().CH79}" (CH79); got ${show(legend && flat(vtext(legend)))}`);
    const starts = inputLabelled(form, fill(W().CH80, { name: 'Rover' }));
    const endsAt = inputLabelled(form, fill(W().CH81, { name: 'Rover' }));
    if (!starts || !endsAt || starts.props.type !== 'radio' || endsAt.props.type !== 'radio') wrong.push('two radio buttons labelled CH80 and CH81');
    else {
      if (starts.props.checked !== true || endsAt.props.checked === true) wrong.push('CH80 is chosen when the form opens');
      if (!focusedOn(p, (f) => f.type === 'input' && f.props.type === 'radio' && f.props.checked === true)) wrong.push('CH80, the form\'s first control, takes focus');
    }
    const cb = chooserButtons(form);
    if (cb.length !== 2 || flat(vtext(cb[0])) !== W().CH82 || flat(vtext(cb[1])) !== W().CH85) wrong.push(`the choosers read "${W().CH82}" and "${W().CH85}"; got ${show(cb.map((b) => flat(vtext(b))))}`);
    const f = filled(form);
    if (f.length !== 1 || flat(vtext(f[0])) !== W().CH141 || !isOff(f[0])) wrong.push(`one filled button, "${W().CH141}" (CH141), disabled; got ${show(f.map((b) => [flat(vtext(b)), isOff(b)]))}`);
    if (visibleAll(form, (x) => x.type === 'p' && flat(vtext(x)).startsWith(W().CH86.split(' {')[0])).length) wrong.push('no CH86 line before a type and a node are chosen');
    const cancel = buttonNamed(form, W().CH27);
    if (!cancel) wrong.push(`"${W().CH27}" (CH27) follows the filled button`);
    else {
      await press(p, cancel, '"Cancel"');
      if (formOf(p.env.tree)) wrong.push('Cancel closes the form at once');
      if (!focusedOn(p, isCH8)) wrong.push('focus returns to CH8');
    }
    if (writes(p).length) wrong.push('nothing is sent');
    assert(wrong.length === 0, `RC3 (${ADR} Decision 4): ${wrong.join('; ')}`);
  });
});

test('RC4: the chooser of types lists each type by its element\'s name with the type in mono, filters, chooses, and closes on Esc', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openForm(p, 'RC4');
    const b = chooserButtons(formOf(p.env.tree))[0];
    await press(p, b, `"${W().CH82}"`);
    let card = floatingCard(p.env.tree);
    if (!card) { assert(false, 'RC4: pressing CH82 opens a floating card (explorer-chooser)'); }
    if (!filterOf(card)) wrong.push(`the card's filter box is labelled "${W().CH30}" (CH30)`);
    const rows = chooserRows(card);
    const read = rows.map((r) => [strings(r)[0], monoTexts(r)[0]]);
    if (show(read) !== show([['child of', 'CHILD_OF'], ['knows', 'KNOWS'], ['lives on', 'LIVES_ON']])) wrong.push(`one row per type, its element's name then the type in mono; got ${show(read)}`);
    const cap = visibleAll(card, (x) => hasClass(x, 'explorer-chooser-caption'))[0];
    if (!cap || flat(vtext(cap)) !== plain(W().CH83) || !bolds(cap).includes('relationship type')) wrong.push(`the caption is CH83 with "relationship type" in bold; got ${show(cap && flat(vtext(cap)))}`);
    await type(p, filterOf(card), 'LIV');
    card = floatingCard(p.env.tree);
    if (show(chooserRows(card).map((r) => strings(r)[0])) !== show(['lives on'])) wrong.push(`"LIV" leaves lives on; got ${show(chooserRows(card).map((r) => strings(r)[0]))}`);
    await type(p, filterOf(card), 'knows');
    card = floatingCard(p.env.tree);
    if (show(chooserRows(card).map((r) => strings(r)[0])) !== show(['knows'])) wrong.push(`"knows" leaves knows; got ${show(chooserRows(card).map((r) => strings(r)[0]))}`);
    await type(p, filterOf(card), 'child_of');
    card = floatingCard(p.env.tree);
    if (show(chooserRows(card).map((r) => strings(r)[0])) !== show(['child of'])) wrong.push(`"child_of" matches the type CHILD_OF; got ${show(chooserRows(card).map((r) => strings(r)[0]))}`);
    await key(p, filterOf(card), 'Escape', 'the filter box');
    if (floatingCard(p.env.tree)) wrong.push('Esc closes the card');
    if (!formOf(p.env.tree)) wrong.push('Esc closes the chooser alone, not the form');
    if (!focusedOn(p, (f) => isButton(f) && hasClass(f, 'explorer-chooser-button') && flat(vtext(f)) === W().CH82)) wrong.push('after Esc, focus is on CH82');
    await chooseType(p, 'lives on', 'RC4');
    const chosen = chooserButtons(formOf(p.env.tree))[0];
    if (floatingCard(p.env.tree)) wrong.push('choosing closes the card');
    if (!chosen || !monoTexts(chosen).includes('LIVES_ON')) wrong.push(`the button reads the type in mono; got ${show(chosen && flat(vtext(chosen)))}`);
    if (!focusedOn(p, (f) => isButton(f) && hasClass(f, 'explorer-chooser-button') && flat(vtext(f)).includes('LIVES_ON'))) wrong.push('after a choice, focus is on the button');
    if (writes(p).length) wrong.push('nothing is sent');
    assert(wrong.length === 0, `RC4 (${ADR} Decision 5): ${wrong.join('; ')}`);
  });
});

test('RC5: with no type to add, CH84 and "New element" (CH1) to the relationship type concept\'s Elements tab, its form open; a failed types read', async () => {
  const wrong = [];
  await withPage({ answers: { types: ok({ ...TYPES, types: [] }) } }, async (p) => {
    const form = await openForm(p, 'RC5');
    if (chooserButtons(form).some((b) => flat(vtext(b)) === W().CH82)) wrong.push('no CH82 button');
    const line = visibleAll(form, (x) => x.type === 'p' && flat(vtext(x)).startsWith(plain(W().CH84).slice(0, 30)))[0];
    if (!line || flat(vtext(line)) !== plain(W().CH84) || !bolds(line).includes('relationship type') || !monoTexts(line).includes('alias')) wrong.push(`CH84 stands, "relationship type" in bold and alias in mono; got ${show(line && flat(vtext(line)))}`);
    const a = linkNamed(form, W().CH1);
    if (!a) { wrong.push(`"${W().CH1}" (CH1) follows CH84`); return; }
    if (a.props.href !== conceptPath('tk-rt', 'elements')) wrong.push(`CH1 goes to ${conceptPath('tk-rt', 'elements')}; got ${show(a.props.href)}`);
    await press(p, a, `"${W().CH1}"`);
    const nav = p.router.navs.find((n) => !n.replace && n.to === conceptPath('tk-rt', 'elements'));
    if (!nav || !nav.state || nav.state.open !== 'new-element') wrong.push(`the move carries the state { open: 'new-element' }; got ${show(p.router.navs)}`);
    const opened = visibleAll(p.env.tree, (x) => x.type === 'form' && hasClass(x, 'explorer-change-form'))[0];
    if (!opened || !flat(vtext(opened)).includes('relationship type')) wrong.push(`the Elements tab opens its form of a new element of relationship type; the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`);
    // Review 1, NB7: the form opens once; the state is then taken off the entry in place, so Back to it or a reload
    // does not open the form again.
    const last = p.router.navs[p.router.navs.length - 1];
    if (!last || !last.replace || last.to !== conceptPath('tk-rt', 'elements') || (last.state && last.state.open)) wrong.push(`then the entry is replaced in place without { open }; got ${show(last)}`);
    const entry = p.router.entries[p.router.at];
    if (entry.state && entry.state.open) wrong.push(`the entry's state no longer holds open; got ${show(entry.state)}`);
    if (!visibleAll(p.env.tree, (x) => x.type === 'form' && hasClass(x, 'explorer-change-form'))[0]) wrong.push('and the form stays open');
  });
  await withPage({ answers: { types: [R500, null] } }, async (p) => {
    const form = await openForm(p, 'RC5');
    const sentence = fill(W().X43, { name: FILL.graph });
    const fail = failure(form, sentence);
    if (!fail.alert || !fail.retry) { wrong.push(`a failed types read shows "${sentence}" with "${W().X33[0]}" in the form; got ${show(flat(vtext(form)))}`); return; }
    if (chooserButtons(form).some((b) => flat(vtext(b)) === W().CH82)) wrong.push('no CH82 while the types read has failed');
    await press(p, fail.retry, '"Try again"');
    if (kinds(p, 'types').length !== 2) wrong.push(`Try again reads the types again; got ${kinds(p, 'types').length} reads`);
    if (!chooserButtons(formOf(p.env.tree)).some((b) => flat(vtext(b)) === W().CH82)) wrong.push('once it answers, CH82 stands');
    if (!moveOf(p.env.tree, E.lives)) wrong.push('once it answers, the rows take their controls');
  });
  assert(wrong.length === 0, `RC5 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

test('RC6: the chooser over the whole graph reads search-explorer after the pause, lists name, kind and key, and says more, none or failed', async () => {
  const wrong = [];
  const many = { total: 12, results: Array.from({ length: 10 }, (_, i) => ({ ...nodeOf(`tk-b${i}`, `Barn ${i + 1}`), kind: 'word', hasSuperset: false, concepts: [PLACE_C] })) };
  await withPage({ answers: { search: [null, ok(many), null, refused(400, 'bad-query', { input: 'q' }), R500] } }, async (p) => {
    await openForm(p, 'RC6');
    await press(p, chooserButtons(formOf(p.env.tree))[1], `"${W().CH85}"`);
    let card = floatingCard(p.env.tree);
    if (!card) { wrong.push('pressing CH85 opens a floating card'); return; }
    const cap = () => { const c = visibleAll(floatingCard(p.env.tree), (x) => hasClass(x, 'explorer-chooser-caption'))[0]; return c ? flat(vtext(c)) : null; };
    if (cap() !== W().CH75) wrong.push(`with the box empty, the caption is CH75; got ${show(cap())}`);
    if (chooserRows(card).length || kinds(p, 'search').length) wrong.push('with the box empty, no rows and no read');
    await type(p, filterOf(card), 'bar');
    if (kinds(p, 'search').length) wrong.push('nothing is read before the pause');
    await wait(p, PAUSE);
    const s = kinds(p, 'search');
    if (s.length !== 1) wrong.push(`one read after the pause; got ${s.length}`);
    else {
      const qy = Object.fromEntries([...s[0].query.entries()].sort());
      if (show(qy) !== show({ limit: '10', offset: '0', pov: 'everyone', q: 'bar' })) wrong.push(`search-explorer is asked { q, limit: 10, offset: 0, pov: everyone }; got ${show(qy)}`);
    }
    card = floatingCard(p.env.tree);
    const row = chooserRows(card)[0];
    const want = ['the barn', plain(fill(W().K5, { concept: 'place' })), 'tk-barn'.slice(0, 8)];
    const parts = row ? (row.children || []).filter((x) => x && typeof x === 'object').map((x) => flat(vtext(x))) : null;
    if (!row || show(parts) !== show(want)) wrong.push(`a row reads its name, its kind line, its key cut to 8, each its own part; got ${show(parts)}`);
    if (row && !bolds(row).includes('place')) wrong.push('the kind line holds the concept in bold');
    if (row && !monoTexts(row).includes('tk-barn'.slice(0, 8))) wrong.push('the key stands in mono');
    await type(p, filterOf(card), 'barn ');
    await wait(p, PAUSE);
    card = floatingCard(p.env.tree);
    if (chooserRows(card).length !== 10) wrong.push(`12 matches show 10 rows; got ${chooserRows(card).length}`);
    if (!hasText(card, fill(W().CH76, { n: 2 }))) wrong.push(`and the last line "${fill(W().CH76, { n: 2 })}" (CH76)`);
    await type(p, filterOf(card), 'zz');
    await wait(p, PAUSE);
    if (cap() !== fill(W().CH77, { words: 'zz' })) wrong.push(`nothing matches: the caption is CH77 with the words; got ${show(cap())}`);
    await type(p, filterOf(floatingCard(p.env.tree)), '--');
    await wait(p, PAUSE);
    if (cap() !== fill(W().CH77, { words: '--' })) wrong.push(`bad-query reads as nothing matches; got ${show(cap())}`);
    await type(p, filterOf(floatingCard(p.env.tree)), 'max');
    await wait(p, PAUSE);
    if (!hasText(floatingCard(p.env.tree), fill(W().X43, { name: FILL.theWholeGraph }))) wrong.push(`a failed read shows "${fill(W().X43, { name: FILL.theWholeGraph })}" in the card`);
    if (secretShown(p.env.tree)) wrong.push('no operation\'s words');
  });
  const late = hold();
  await withPage({ answers: { search: [late, null] } }, async (p) => {
    await openForm(p, 'RC6');
    await press(p, chooserButtons(formOf(p.env.tree))[1], `"${W().CH85}"`);
    await type(p, filterOf(floatingCard(p.env.tree)), 'zz');
    await wait(p, PAUSE);
    await type(p, filterOf(floatingCard(p.env.tree)), 'bella');
    await wait(p, PAUSE);
    late.release(ok({ total: 1, results: [{ ...nodeOf('tk-zz', 'Zz Top'), kind: 'word', hasSuperset: false, concepts: [DOG_C] }] }));
    await calm(p);
    const names = chooserRows(floatingCard(p.env.tree)).map((r) => strings(r)[0]);
    if (show(names) !== show(['Bella'])) wrong.push(`an answer for words no longer in the box is dropped; got ${show(names)}`);
  });
  await withPage({ answers: { search: refused(401, 'sign-in-required') } }, async (p) => {
    await openForm(p, 'RC6');
    await press(p, chooserButtons(formOf(p.env.tree))[1], `"${W().CH85}"`);
    await type(p, filterOf(floatingCard(p.env.tree)), 'bar');
    await wait(p, PAUSE);
    if (!p.status.includes(401)) wrong.push(`a 401 goes to the gate; got ${show(p.status)}`);
  });
  assert(wrong.length === 0, `RC6 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

// ── RC7 to RC9: adding ──────────────────────────────────────────────────────────────────────────────────────────

test('RC7: once both are chosen, CH86 and CH87; one POST of { from, to, type }; then the toast CH88, the tables read again, focus on CH8', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ answers: { add: h } }, async (p) => {
    let form = await readyForm(p, 'RC7');
    const line = visibleAll(form, (x) => x.type === 'p' && flat(vtext(x)) === fill(W().CH86, { from: 'Rover', type: 'LIVES_ON', to: 'the barn' }))[0];
    if (!line || !monoTexts(line).includes('LIVES_ON')) wrong.push(`CH86 reads "${fill(W().CH86, { from: 'Rover', type: 'LIVES_ON', to: 'the barn' })}" with the type in mono`);
    const nodeButton = chooserButtons(form)[1];
    if (!nodeButton || flat(vtext(nodeButton)) !== 'the barn') wrong.push(`CH85's button reads the node's name; got ${show(nodeButton && flat(vtext(nodeButton)))}`);
    let f = filled(form);
    const want = fill(W().CH87, { from: 'Rover', type: 'LIVES_ON', to: 'the barn' });
    if (f.length !== 1 || flat(vtext(f[0])) !== want || isOff(f[0])) wrong.push(`the filled button reads "${want}" (CH87) and is enabled; got ${show(f.map((b) => [flat(vtext(b)), isOff(b)]))}`);
    await pick(p, inputLabelled(form, fill(W().CH81, { name: 'Rover' })), 'CH81');
    form = formOf(p.env.tree);
    if (!hasText(form, fill(W().CH86, { from: 'the barn', type: 'LIVES_ON', to: 'Rover' }))) wrong.push('with CH81, CH86 runs from the barn to Rover');
    await pick(p, inputLabelled(form, fill(W().CH80, { name: 'Rover' })), 'CH80');
    form = formOf(p.env.tree);
    const before = DONE(p);
    await press(p, filled(form)[0], `"${want}"`);
    const a = kinds(p, 'add');
    if (a.length !== 1) wrong.push(`one POST of add-relationship; got ${a.length}`);
    else {
      if (a[0].method !== 'POST' || !/application\/json/.test(String(a[0].type))) wrong.push(`a POST of JSON; got ${a[0].method} ${show(a[0].type)}`);
      if (show(a[0].body) !== show({ from: 'tk-rover', to: 'tk-barn', type: 'LIVES_ON' })) wrong.push(`it sends { from, to, type } alone; got ${show(a[0].body)}`);
    }
    form = formOf(p.env.tree);
    const controls = form ? [...buttonsIn(form), ...radios(form)] : [];
    if (!form || controls.some((x) => !isOff(x))) wrong.push(`while it goes, every control of the form is disabled; open: ${show(controls.filter((x) => !isOff(x)).map((x) => nameOf(x) || x.props.type))}`);
    h.release(null);
    await calm(p);
    if (formOf(p.env.tree)) wrong.push('then the form closes');
    if (DONE(p) <= before) wrong.push('the tables read again');
    if (!rowOf(p.env.tree, ['Rover', 'LIVES_ON', 'the barn', 'the barn'])) wrong.push('the new row shows');
    const t = toastOf(p.env.tree);
    const text = plain(fill(W().CH88, { from: 'Rover', type: 'LIVES_ON', to: 'the barn' }));
    if (!t || !flat(vtext(t)).startsWith(text)) wrong.push(`the toast reads "${text}" (CH88); got ${show(t && flat(vtext(t)))}`);
    else {
      if (!bolds(t).includes('Saved.')) wrong.push('"Saved." in bold');
      if (!monoTexts(t).includes('LIVES_ON')) wrong.push('the type in mono');
      const see = linkNamed(t, W().CH34);
      if (!see || see.props.href !== nodePath('tk-change-1')) wrong.push(`"See the change" goes to ${nodePath('tk-change-1')}; got ${show(see && see.props.href)}`);
      const close = buttonsIn(t).find((b) => nameOf(b) === fill(W().CH64[1], { name: 'Rover LIVES_ON the barn' }));
      if (!close) wrong.push(`"Close" is named "${fill(W().CH64[1], { name: 'Rover LIVES_ON the barn' })}"; got ${show(buttonsIn(t).map(nameOf))}`);
    }
    if (!focusedOn(p, isCH8)) wrong.push('focus returns to CH8');
    if (secretShown(p.env.tree)) wrong.push('no operation\'s words');
  });
  assert(wrong.length === 0, `RC7 (${ADR} Decisions 4 and 6): ${wrong.join('; ')}`);
});

test('RC8: already there: the form closes, the tables read again, and the toast CH89 with "Close" alone', async () => {
  const G = makeGraph();
  G.rels.push({ type: 'LIVES_ON', from: 'tk-rover', to: 'tk-barn', props: {} });
  await withPage({ graph: G }, async (p) => {
    const wrong = [];
    const form = await readyForm(p, 'RC8');
    const before = DONE(p);
    await press(p, filled(form)[0], 'CH87');
    if (formOf(p.env.tree)) wrong.push('the form closes');
    if (DONE(p) <= before) wrong.push('the tables read again');
    const t = toastOf(p.env.tree);
    const text = fill(W().CH89, { from: 'Rover', type: 'LIVES_ON', to: 'the barn' });
    if (!t || !flat(vtext(t)).startsWith(text)) wrong.push(`the toast reads "${text}" (CH89); got ${show(t && flat(vtext(t)))}`);
    else if (linkNamed(t, W().CH34) || buttonsIn(t).length !== 1) wrong.push(`"Close" alone; got ${show([...linksIn(t), ...buttonsIn(t)].map((x) => flat(vtext(x))))}`);
    assert(wrong.length === 0, `RC8 (${ADR} Decision 6): ${wrong.join('; ')}`);
  });
});

test('RC9: a refused add stands at the form\'s top, titled CH43: CH90, CH54, CH47 with its concept, CH52 with Try again, and the gate', async () => {
  const wrong = [];
  const at = async (answers, check, o = {}) => {
    await withPage({ answers, ...o }, async (p) => {
      const form = await readyForm(p, 'RC9');
      if (o.reverse) await pick(p, inputLabelled(form, fill(W().CH81, { name: 'Rover' })), 'CH81');
      await press(p, filled(formOf(p.env.tree))[0], 'CH87');
      const f = formOf(p.env.tree);
      if (!f) { wrong.push(`${check.what}: the form stays open`); return; }
      const panel = panelOf(f);
      if (check.gate) { if (!p.status.includes(401)) wrong.push(`${check.what}: goes to the gate; got ${show(p.status)}`); return; }
      if (!panel) { wrong.push(`${check.what}: a failure panel in the form; got ${show(flat(vtext(f)))}`); return; }
      const kids = (f.children || []).filter((x) => x && typeof x === 'object');
      if (!contains(kids[1], panel.alert) && kids[1] !== panel.alert) wrong.push(`${check.what}: the panel stands at the form's top, under its title`);
      const wantTitle = check.retry ? words('CH506')[0] : W().CH43;
      if (panel.title !== wantTitle) wrong.push(`${check.what}: titled "${wantTitle}"; got ${show(panel.title)}`);
      if (!panel.words.includes(check.sentence)) wrong.push(`${check.what}: reads "${check.sentence}"; got ${show(panel.words)}`);
      if (check.noDetails && buttonNamed(panel.alert, W().CH53[0])) wrong.push(`${check.what}: no "${W().CH53[0]}"`);
      if (check.details && !buttonNamed(panel.alert, W().CH53[0])) wrong.push(`${check.what}: "${W().CH53[0]}" (CH53) opens the code`);
      if (!monoTexts(chooserButtons(f)[0]).includes('LIVES_ON') || flat(vtext(chooserButtons(f)[1])) !== 'the barn') wrong.push(`${check.what}: the form keeps its choices`);
      if (check.retry) {
        if (buttonNamed(panel.alert, W().X33[0])) wrong.push(`${check.what}: no "${W().X33[0]}"`);
        const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
        if (!reloadBtn) wrong.push(`${check.what}: "${words('CH507')[0]}"`);
        else {
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, '"Reload"');
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || kinds(p, 'add').length !== 1) wrong.push(`${check.what}: Reload reloads with no second add; reloads=${reloads} adds=${kinds(p, 'add').length}`);
        }
      }
      if (check.lookup !== undefined && kinds(p, 'lookup').length !== check.lookup) wrong.push(`${check.what}: ${check.lookup} lookup-nodes read(s); got ${kinds(p, 'lookup').length}`);
      if (secretShown(p.env.tree)) wrong.push(`${check.what}: no operation's words`);
    });
  };
  const held = (concepts) => refused(403, 'protected-concept', { concepts });
  await at({ add: refused(404, 'unknown-node', { input: 'to' }) }, { what: 'unknown-node on the other end', sentence: fill(W().CH90, { name: 'the barn' }), noDetails: true });
  await at({ add: refused(404, 'unknown-node', { input: 'to' }) }, { what: 'unknown-node on the word\'s end (CH81)', sentence: W().CH54 }, { reverse: true });
  await at({ add: held(['tk-dog']) }, { what: 'held, the word\'s concept', sentence: plain(fill(W().CH47, { concept: 'dog' })), lookup: 0 });
  await at({ add: held(['tk-place']) }, { what: 'held, the chosen node\'s concept', sentence: plain(fill(W().CH47, { concept: 'place' })), lookup: 0 });
  await at({ add: held(['tk-yard']), lookup: ok({ pov: POV, nodes: [{ tapestryKey: 'tk-yard', exists: true, name: 'yard', workedOutName: null, kind: 'concept-header' }] }) },
    { what: 'held, a concept the page looks up', sentence: plain(fill(W().CH47, { concept: 'yard' })), lookup: 1 });
  await at({ add: held(['tk-yard']), lookup: R500 }, { what: 'held, the lookup failing', sentence: W().CH54 });
  await at({ add: [R500, null] }, { what: 'a 500', sentence: W().CH52, retry: true });
  await at({ add: [THROW, null] }, { what: 'a failed fetch', sentence: W().CH52, retry: true });
  await at({ add: refused(409, 'undeclared-type', { rule: 'relationship-type-allowed' }) }, { what: 'undeclared-type', sentence: W().CH54, details: true });
  await at({ add: refused(401, 'sign-in-required') }, { what: 'a 401', gate: true });
  assert(wrong.length === 0, `RC9 (${ADR} Decisions 6 and 9): ${wrong.join('; ')}`);
});

// ── RC10 and RC11: remove ──────────────────────────────────────────────────────────────────────────────────────

test('RC10: Remove asks nothing; one POST of the row; CH91 muted and aria-disabled while it goes; then CH92, the tables read again, focus on the head row', async () => {
  const h = hold();
  await withPage({ answers: { remove: h } }, async (p) => {
    const wrong = [];
    const rm = removeOf(p.env.tree, E.lives);
    assert(rm, `RC10: the row Rover LIVES_ON the farm ends with "Remove", named "${fill(W().CH9[1], ends(E.lives))}" (CH9)`);
    const before = DONE(p);
    await press(p, rm, '"Remove"');
    const r = kinds(p, 'remove');
    if (r.length !== 1) wrong.push(`one POST of remove-relationship; got ${r.length}`);
    else if (show(r[0].body) !== show({ from: 'tk-rover', to: 'tk-farm', type: 'LIVES_ON' }) || r[0].method !== 'POST' || !/application\/json/.test(String(r[0].type))) wrong.push(`a JSON POST of the row's { from, to, type }; got ${r[0].method} ${show(r[0].body)}`);
    if (alertOf(p.env.tree) || visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-confirm-card')).length) wrong.push('nothing is asked first');
    const going = removeOf(p.env.tree, E.lives);
    if (!going || flat(vtext(going)) !== W().CH91 || String(going.props['aria-disabled']) !== 'true' || !hasClass(going, 'explorer-text-control-going')) wrong.push(`while it goes, "Remove" reads "${W().CH91}" (CH91), aria-disabled, muted; got ${show(going && [flat(vtext(going)), going.props['aria-disabled'], going.props.className])}`);
    if (going && going.props.disabled === true) wrong.push('"Removing…" stays focusable (aria-disabled, not disabled)');
    const mv = moveOf(p.env.tree, E.lives);
    if (!mv || String(mv.props['aria-disabled']) !== 'true') wrong.push('"Move" is aria-disabled while it goes');
    if (going) await press(p, going, '"Removing…"');
    if (mv) await press(p, mv, '"Move"');
    if (kinds(p, 'remove').length !== 1 || kinds(p, 'describe').length || moveCard(p.env.tree)) wrong.push('a press while it goes does nothing');
    h.release(null);
    await calm(p);
    if (DONE(p) <= before) wrong.push('the tables read again');
    if (rowOf(p.env.tree, E.lives)) wrong.push('the row is gone');
    const t = toastOf(p.env.tree);
    const text = plain(fill(W().CH92, ends(E.lives)));
    if (!t || !flat(vtext(t)).startsWith(text)) wrong.push(`the toast reads "${text}" (CH92); got ${show(t && flat(vtext(t)))}`);
    else {
      const see = linkNamed(t, W().CH34);
      if (!see || see.props.href !== nodePath('tk-change-1')) wrong.push(`"See the change" goes to the change entry; got ${show(see && see.props.href)}`);
      if (!buttonsIn(t).some((b) => nameOf(b) === fill(W().CH64[1], { name: 'Rover LIVES_ON the farm' }))) wrong.push('"Close" is named by CH64');
    }
    if (!focusedOn(p, isHead)) wrong.push('focus moves to the head row');
    assert(wrong.length === 0, `RC10 (${ADR} Decision 7): ${wrong.join('; ')}`);
  });
});

test('RC11: already gone reads CH93 with "Close" alone; a refused removal stands over its card, titled CH94, with CH54 or CH52 and Try again', async () => {
  const wrong = [];
  await withPage({ answers: { remove: ok({ relationship: { type: 'LIVES_ON', from: 'tk-rover', to: 'tk-farm' }, outcome: 'already-gone', change: null }) } }, async (p) => {
    await press(p, removeOf(p.env.tree, E.lives), '"Remove"');
    const t = toastOf(p.env.tree);
    const text = fill(W().CH93, ends(E.lives));
    if (!t || !flat(vtext(t)).startsWith(text) || linkNamed(t, W().CH34) || buttonsIn(t).length !== 1) wrong.push(`gone: the toast "${text}" (CH93) with "Close" alone; got ${show(t && flat(vtext(t)))}`);
  });
  for (const [what, answer, sentence, retry] of [
    ['undeclared-type', refused(409, 'undeclared-type'), W().CH54, false],
    ['a 500', [R500, null], W().CH52, true],
  ]) {
    await withPage({ answers: { remove: answer } }, async (p) => {
      await press(p, removeOf(p.env.tree, E.lives), '"Remove"');
      const card = dirCard(p.env.tree, 0);
      const panel = card && panelOf(card);
      const title = retry ? words('CH506')[0] : fill(W().CH94, ends(E.lives));
      if (!panel) { wrong.push(`${what}: a failure panel in the card "${W().X138[0]}"`); return; }
      if (panel.title !== title) wrong.push(`${what}: titled "${title}"; got ${show(panel.title)}`);
      if (!panel.words.includes(sentence)) wrong.push(`${what}: reads "${sentence}"; got ${show(panel.words)}`);
      if (order(p.env.tree, panel.alert) > order(p.env.tree, visibleAll(card, (x) => x.type === 'table')[0])) wrong.push(`${what}: the panel stands above the table`);
      if (!rowOf(p.env.tree, E.lives)) wrong.push(`${what}: the row stays`);
      if (retry) {
        if (buttonNamed(panel.alert, W().X33[0])) wrong.push(`${what}: no "${W().X33[0]}"`);
        const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
        if (!reloadBtn) wrong.push(`${what}: "${words('CH507')[0]}"`);
        else {
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, '"Reload"');
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || kinds(p, 'remove').length !== 1) wrong.push(`${what}: Reload reloads with no second remove; reloads=${reloads} removes=${kinds(p, 'remove').length}`);
        }
      }
      if (secretShown(p.env.tree)) wrong.push(`${what}: no operation's words`);
    });
  }
  assert(wrong.length === 0, `RC11 (${ADR} Decision 7): ${wrong.join('; ')}`);
});

// ── RC12 to RC15: move ─────────────────────────────────────────────────────────────────────────────────────────

test('RC12: the move card stands in a row of its own, titled CH96, CH97 focused, one describe read, no filled button before a choice; Cancel and Move close it', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const card = await openMove(p, E.lives, 'RC12');
    const title = fill(W().CH96, { ...ends(E.lives), other: 'the farm' });
    if (!titleIn(card, title) || !visibleAll(card, (x) => x.type === 'h3' && flat(vtext(x)) === title).length) wrong.push(`the card's title, an h3, is "${title}" (CH96)`);
    const tr = rowOf(p.env.tree, E.lives);
    const body = tr && pathTo(p.env.tree, tr).slice(-2)[0];
    const trs = body ? (body.children || []).filter((x) => x && x.type === 'tr') : [];
    const next = trs[trs.indexOf(tr) + 1];
    const cells = next ? (next.children || []).filter((x) => x && typeof x === 'object') : [];
    if (!next || !contains(next, card) || cells.length !== 1 || Number(cells[0].props.colSpan) !== (tr.children || []).filter((x) => x && typeof x === 'object').length) wrong.push('the card stands in the row under its row, in one cell across every column');
    const mv = moveOf(p.env.tree, E.lives);
    if (!mv || String(mv.props['aria-expanded']) !== 'true' || !hasClass(mv, 'explorer-control-open')) wrong.push('"Move" reads as open (aria-expanded true, explorer-control-open)');
    const d = kinds(p, 'describe');
    if (d.length !== 1) wrong.push(`one describe-relationship read; got ${d.length}`);
    else {
      const qy = Object.fromEntries([...d[0].query.entries()].sort());
      if (show(qy) !== show({ from: 'tk-rover', pov: 'everyone', to: 'tk-farm', type: 'LIVES_ON' })) wrong.push(`it reads the row with pov everyone; got ${show(qy)}`);
    }
    const choose = chooserButtons(card)[0];
    if (!choose || flat(vtext(choose)) !== W().CH97) wrong.push(`the chooser reads "${W().CH97}" (CH97)`);
    if (!focusedOn(p, (f) => isButton(f) && flat(vtext(f)) === W().CH97)) wrong.push('CH97, the card\'s first control, takes focus');
    if (filled(card).length) wrong.push('no filled button before a node is chosen');
    if (visibleAll(card, (x) => x.type === 'p' && flat(vtext(x)).startsWith(W().CH102.split(' This')[0])).length) wrong.push('no CH102: this relationship holds no properties');
    const cancel = buttonNamed(card, W().CH27);
    if (!cancel) wrong.push(`"${W().CH27}"`);
    else {
      await press(p, cancel, '"Cancel"');
      if (moveCard(p.env.tree)) wrong.push('Cancel closes the card');
      if (!focusedOn(p, (f) => isButton(f) && f.props['aria-label'] === fill(W().CH95[1], { ...ends(E.lives), other: 'the farm' }))) wrong.push('focus returns to "Move"');
    }
    await openMove(p, E.lives, 'RC12');
    await press(p, moveOf(p.env.tree, E.lives), '"Move" again');
    if (moveCard(p.env.tree)) wrong.push('"Move" again closes the card');
    if (writes(p).length) wrong.push('nothing is sent');
    assert(wrong.length === 0, `RC12 (${ADR} Decision 8): ${wrong.join('; ')}`);
  });
});

test('RC13: a relationship that holds properties shows CH102; the filled button waits on the read; a failed read shows X43 and Try again', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    const card = await openMove(p, E.knows, 'RC13');
    const line = visibleAll(card, (x) => x.type === 'p' && flat(vtext(x)) === fill(W().CH102, { properties: 'since' }))[0];
    if (!line || !monoTexts(line).includes('since')) wrong.push(`CH102 reads "${fill(W().CH102, { properties: 'since' })}" with the name in mono`);
  });
  const h = hold();
  await withPage({ answers: { describe: h } }, async (p) => {
    await openMove(p, E.lives, 'RC13');
    await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC13');
    const f = filled(moveCard(p.env.tree));
    if (f.length && !isOff(f[0])) wrong.push('while the properties read is out, the filled button is disabled');
    h.release(null);
    await calm(p);
    const g = filled(moveCard(p.env.tree));
    if (!g.length || isOff(g[0])) wrong.push('once it answers, the filled button is enabled');
  });
  await withPage({ answers: { describe: [R500, null] } }, async (p) => {
    await openMove(p, E.lives, 'RC13');
    const sentence = fill(W().X43, { name: FILL.thisRelationship });
    const fail = failure(moveCard(p.env.tree), sentence);
    if (!fail.alert || !fail.retry) { wrong.push(`a failed read shows "${sentence}" with Try again; got ${show(flat(vtext(moveCard(p.env.tree))))}`); return; }
    await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC13');
    const f = filled(moveCard(p.env.tree));
    if (f.length && !isOff(f[0])) wrong.push('with the read failed, the filled button is disabled');
    await press(p, failure(moveCard(p.env.tree), sentence).retry, '"Try again"');
    if (kinds(p, 'describe').length !== 2) wrong.push('Try again reads it again');
    const g = filled(moveCard(p.env.tree));
    if (!g.length || isOff(g[0])) wrong.push('once it answers, the filled button is enabled');
  });
  assert(wrong.length === 0, `RC13 (${ADR} Decision 8): ${wrong.join('; ')}`);
});

test('RC14: moving: CH98 and CH99, one POST of the two steps, the word keeping its end; the card closes; the toast CH100; focus on the head row', async () => {
  const wrong = [];
  const cases = [
    { what: 'an out row', e: E.lives, become: { from: 'Rover', type: 'LIVES_ON', to: 'the barn' }, steps: [
      { op: 'remove-relationship', inputs: { from: 'tk-rover', to: 'tk-farm', type: 'LIVES_ON' } },
      { op: 'add-relationship', inputs: { from: 'tk-rover', to: 'tk-barn', type: 'LIVES_ON' } }], moved: ['Rover', 'LIVES_ON', 'the barn', 'the barn'] },
    { what: 'an in row', e: E.knows, become: { from: 'the barn', type: 'KNOWS', to: 'Rover' }, steps: [
      { op: 'remove-relationship', inputs: { from: 'tk-spot', to: 'tk-rover', type: 'KNOWS' } },
      { op: 'add-relationship', inputs: { from: 'tk-barn', to: 'tk-rover', type: 'KNOWS' } }], moved: ['the barn', 'KNOWS', 'Rover', 'the barn'] },
  ];
  for (const c of cases) {
    const h = hold();
    await withPage({ answers: { batch: h } }, async (p) => {
      await openMove(p, c.e, 'RC14');
      await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC14');
      let card = moveCard(p.env.tree);
      const line = fill(W().CH98, c.become);
      if (!visibleAll(card, (x) => x.type === 'p' && flat(vtext(x)) === line && monoTexts(x).includes(c.become.type)).length) wrong.push(`${c.what}: CH98 reads "${line}" with the type in mono`);
      if (flat(vtext(chooserButtons(card)[0])) !== 'the barn') wrong.push(`${c.what}: CH97's button reads the node's name`);
      const f = filled(card);
      const label = fill(W().CH99, { new: 'the barn' });
      if (f.length !== 1 || flat(vtext(f[0])) !== label || isOff(f[0])) { wrong.push(`${c.what}: the filled button "${label}" (CH99); got ${show(f.map((b) => flat(vtext(b))))}`); return; }
      const before = DONE(p);
      await press(p, f[0], `"${label}"`);
      const b = kinds(p, 'batch');
      if (b.length !== 1 || show(b[0].body) !== show({ steps: c.steps })) wrong.push(`${c.what}: one POST of batch with { steps }; got ${show(b.map((x) => x.body))}`);
      card = moveCard(p.env.tree);
      if (card && [...buttonsIn(card)].some((x) => !isOff(x))) wrong.push(`${c.what}: while it goes, every control of the card is disabled`);
      h.release(null);
      await calm(p);
      if (moveCard(p.env.tree)) wrong.push(`${c.what}: the card closes`);
      if (DONE(p) <= before) wrong.push(`${c.what}: the tables read again`);
      if (rowOf(p.env.tree, c.e) || !rowOf(p.env.tree, c.moved)) wrong.push(`${c.what}: the row has moved`);
      const t = toastOf(p.env.tree);
      const text = plain(fill(W().CH100, { from: 'Rover', type: c.e[1], old: c.e[3], new: 'the barn' }));
      if (!t || !flat(vtext(t)).startsWith(text)) wrong.push(`${c.what}: the toast reads "${text}" (CH100); got ${show(t && flat(vtext(t)))}`);
      else {
        const see = linkNamed(t, W().CH34);
        if (!see || see.props.href !== nodePath('tk-change-2')) wrong.push(`${c.what}: "See the change" goes to the add step's change, tk-change-2; got ${show(see && see.props.href)}`);
        if (!buttonsIn(t).some((x) => nameOf(x) === fill(W().CH64[1], { name: `${c.become.from} ${c.become.type} ${c.become.to}` }))) wrong.push(`${c.what}: "Close" is named for the moved relationship; got ${show(buttonsIn(t).map(nameOf))}`);
      }
      if (!focusedOn(p, isHead)) wrong.push(`${c.what}: focus moves to the head row`);
    });
  }
  assert(wrong.length === 0, `RC14 (${ADR} Decision 8): ${wrong.join('; ')}`);
});

test('RC15: a refused move turns the card into the panel alone: CH101 over CH90 for the add step\'s unknown-node (its chooser kept), CH54 for the remove step\'s, CH47, and CH52 with Try again', async () => {
  const wrong = [];
  const step = (index, op) => ({ step: { index, op, as: null } });
  const title = fill(W().CH101, ends(E.lives));
  for (const [what, answer, sentence, retry, again] of [
    ['unknown-node in the add step', refused(404, 'unknown-node', { input: 'to', ...step(1, 'add-relationship') }), fill(W().CH90, { name: 'the barn' }), false, true],
    ['unknown-node in the remove step', refused(404, 'unknown-node', { input: 'to', ...step(0, 'remove-relationship') }), W().CH54, false, false],
    ['held', refused(403, 'protected-concept', { concepts: ['tk-dog'], ...step(0, 'remove-relationship') }), plain(fill(W().CH47, { concept: 'dog' })), false, false],
    ['a 500', [R500, null], W().CH52, true, false],
  ]) {
    await withPage({ answers: { batch: answer } }, async (p) => {
      await openMove(p, E.lives, 'RC15');
      await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC15');
      await press(p, filled(moveCard(p.env.tree))[0], 'CH99');
      const card = moveCard(p.env.tree);
      const panel = card && panelOf(card);
      if (!panel) { wrong.push(`${what}: the card holds a failure panel`); return; }
      const wantTitle = retry ? words('CH506')[0] : title;
      if (panel.title !== wantTitle) wrong.push(`${what}: titled "${wantTitle}"; got ${show(panel.title)}`);
      if (!panel.words.includes(sentence)) wrong.push(`${what}: reads "${sentence}"; got ${show(panel.words)}`);
      if (!rowOf(p.env.tree, E.lives)) wrong.push(`${what}: the row stays where it is`);
      // Review 1, Blocking 3 (AC6; Decision 8; the drawing's "Move refused"): the card's body is the panel alone.
      const kids = (card.children || []).filter((c) => typeof c !== 'string');
      if (kids.length !== 1 || kids[0] !== panel.alert) wrong.push(`${what}: the card holds the panel alone; got ${show(kids.map((c) => c.type + (c.props.className ? `.${c.props.className}` : '')))}`);
      if (formOf(card) || filled(card).length || buttonNamed(card, W().CH27) || hasText(card, plain(fill(W().CH96, ends(E.lives))))) wrong.push(`${what}: no title CH96, no filled button and no Cancel under the panel`);
      if (!focusedOn(p, (x) => hasClass(x, 'explorer-rel-move'))) wrong.push(`${what}: the panel's card takes focus, since the button pressed is gone`);
      const kept = chooserButtons(panel.alert);
      if (again) {
        if (kept.length !== 1 || flat(vtext(kept[0])) !== W().CH97) wrong.push(`${what}: the panel keeps the chooser "${W().CH97}" (CH97) to choose another node; got ${show(kept.map((b) => flat(vtext(b))))}`);
        else {
          await chooseNode(p, kept[0], 'barn', 'the barn', `RC15 ${what}`);
          const back = moveCard(p.env.tree);
          const f = back ? filled(back) : [];
          const want = fill(W().CH99, { new: 'the barn' });
          if (!back || alertOf(back) || f.length !== 1 || flat(vtext(f[0])) !== want) wrong.push(`${what}: choosing again turns the panel back into the card, its filled button "${want}"; got ${show(back && flat(vtext(back)))}`);
          if (!focusedOn(p, (x) => isButton(x) && hasClass(x, 'explorer-chooser-button') && flat(vtext(x)) === 'the barn')) wrong.push(`${what}: focus on the card's chooser, which reads the node chosen`);
        }
      } else if (kept.length) wrong.push(`${what}: no chooser in the panel`);
      if (retry) {
        if (buttonNamed(panel.alert, W().X33[0])) wrong.push(`${what}: no "${W().X33[0]}"`);
        const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
        if (!reloadBtn) wrong.push(`${what}: "${words('CH507')[0]}"`);
        else {
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, '"Reload"');
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || kinds(p, 'batch').length !== 1) wrong.push(`${what}: Reload reloads with no second batch; reloads=${reloads} batches=${kinds(p, 'batch').length}`);
        }
      } else {
        await press(p, moveOf(p.env.tree, E.lives), '"Move" again');
        if (moveCard(p.env.tree)) wrong.push(`${what}: "Move" again closes the card`);
      }
      if (secretShown(p.env.tree)) wrong.push(`${what}: no operation's words`);
    });
  }
  assert(wrong.length === 0, `RC15 (${ADR} Decisions 6 and 8): ${wrong.join('; ')}`);
});

// ── RC17: review 1's fixes ────────────────────────────────────────────────────────────────────────────────────

test('RC17: review 1: chosen choosers named by their words then the choice; CH8 hidden while the form is open; CH74 only over drawn rows; the narrow table; focus kept across the empty view; a stale CH94 cleared; a move waits on a removal', async () => {
  const wrong = [];
  const textOf = (tree, id) => { const n = all(tree, (x) => x.props && x.props.id === id)[0]; return n ? flat(text(n)) : null; };
  const names = (tree, b) => String((b && b.props['aria-labelledby']) || '').split(/\s+/).filter(Boolean).map((id) => textOf(tree, id));
  await withPage({}, async (p) => {
    // NB8: CH8 is not drawn while the form is open; the head row stands; Cancel brings it back with focus.
    await openForm(p, 'RC17');
    if (!headRow(p.env.tree)) wrong.push('NB8: the head row stands while the form is open');
    if (addControl(p.env.tree)) wrong.push(`NB8: "${W().CH8}" is not drawn while the form is open, as the drawing has it`);
    // NB1: once chosen, each chooser's button is named by its words, then the choice.
    await chooseType(p, 'lives on', 'RC17');
    await chooseNode(p, chooserButtons(formOf(p.env.tree))[1], 'barn', 'the barn', 'RC17');
    const ready = formOf(p.env.tree);
    if (ready) {
      const [typeB, nodeB] = chooserButtons(ready);
      if (show(names(p.env.tree, typeB)) !== show([W().CH82, 'LIVES_ON'])) wrong.push(`NB1: the chosen type's button is named "${W().CH82}" then LIVES_ON through aria-labelledby; got ${show(names(p.env.tree, typeB))}`);
      if (show(names(p.env.tree, nodeB)) !== show([W().CH85, 'the barn'])) wrong.push(`NB1: the chosen node's button is named "${W().CH85}" then the barn; got ${show(names(p.env.tree, nodeB))}`);
      await press(p, buttonNamed(formOf(p.env.tree), W().CH27), 'Cancel');
      if (!addControl(p.env.tree) || !focusedOn(p, isCH8)) wrong.push(`NB8: Cancel draws "${W().CH8}" again and gives it focus`);
    }
    // Decision 11 and Blocking 2: the table that holds the controls takes the class the narrow rule is written for.
    const t = visibleAll(dirCard(p.env.tree, 0), (x) => x.type === 'table')[0];
    if (!t || !hasClass(t, 'explorer-rel-change-table')) wrong.push('Blocking 2: the table with the controls takes explorer-rel-change-table');
    // NB1 in the move card.
    await openMove(p, E.lives, 'RC17');
    await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC17');
    const mb = chooserButtons(moveCard(p.env.tree))[0];
    if (show(names(p.env.tree, mb)) !== show([W().CH97, 'the barn'])) wrong.push(`NB1: the move card's chosen button is named "${W().CH97}" then the barn; got ${show(names(p.env.tree, mb))}`);
  });
  await withPage({ answers: { types: ok(TYPES) } }, async (p) => {
    // NB4: with every type filter off, no row is drawn, so CH74 does not stand.
    if (!hasText(p.env.tree, W().CH74)) wrong.push('NB4: CH74 stands at first, since HAS_ELEMENT shows');
    for (let i = 0; i < 20; i += 1) {
      const on = visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-filter-row'))
        .flatMap((r) => buttonsIn(r)).find((b) => String(b.props['aria-pressed']) === 'true');
      if (!on) break;
      await press(p, on, 'a type filter');
    }
    if (hasText(p.env.tree, W().CH74)) wrong.push('NB4: with every type filter off, CH74 does not stand');
  });
  // NB5: the head row stands in one place of the tab's tree, so focus survives the move between the empty view and the
  // tables'. The stand-in renderer does not model remounting, so the source is read as well.
  const src = fs.readFileSync(path.join(EXPLORER, 'WordRelationships.jsx'), 'utf8');
  if (show(src.match(/\{ctx\.nonWord \? [^}]*headRow[^}]*\}/g)) !== show(['{ctx.nonWord ? null : headRow}', '{ctx.nonWord ? headRow : null}'])) wrong.push('NB5: WordRelationships.jsx draws headRow in one place for a word, and in one for any other node');
  await withPage({ at: `${nodePath('tk-barn')}/relationships` }, async (p) => {
    if (!hasText(p.env.tree, W().X141)) { wrong.push(`NB5: the barn has no relationship, so X141 stands; got ${show(flat(vtext(p.env.tree)).slice(150, 900))}`); return; }
    await openForm(p, 'RC17 barn');
    await chooseType(p, 'lives on', 'RC17 barn');
    await chooseNode(p, chooserButtons(formOf(p.env.tree))[1], 'farm', 'the farm', 'RC17 barn');
    await press(p, filled(formOf(p.env.tree))[0], 'CH87');
    if (hasText(p.env.tree, W().X141) || !rowOf(p.env.tree, ['the barn', 'LIVES_ON', 'the farm', 'the farm'])) wrong.push('NB5: the first relationship shows in the tables');
    if (!focusedOn(p, isCH8)) wrong.push(`NB5: after the first add, focus is on "${W().CH8}"`);
  });
  await withPage({ at: `${nodePath('tk-bella')}/relationships` }, async (p) => {
    const child = ['Rover', 'CHILD_OF', 'Bella', 'Rover'];
    const rm = removeOf(p.env.tree, child);
    if (!rm) { wrong.push(`NB5: Bella's one row ends with "Remove"; got ${show(buttonsIn(p.env.tree).map(nameOf))}`); return; }
    await press(p, rm, '"Remove"');
    if (!hasText(p.env.tree, W().X141)) wrong.push('NB5: after removing the last, X141 stands');
    if (!focusedOn(p, isHead)) wrong.push('NB5: after removing the last, focus is on the head row');
  });
  // NB3: a refused removal's CH94 panel goes when a later add succeeds, and when a later move does.
  for (const later of ['add', 'move']) {
    await withPage({ answers: { remove: refused(409, 'undeclared-type') } }, async (p) => {
      await press(p, removeOf(p.env.tree, E.lives), '"Remove"');
      if (!alertOf(dirCard(p.env.tree, 0))) { wrong.push(`NB3 (${later}): the refused removal shows CH94`); return; }
      if (later === 'add') {
        await readyForm(p, 'RC17 NB3');
        await press(p, filled(formOf(p.env.tree))[0], 'CH87');
      } else {
        await openMove(p, E.child, 'RC17 NB3');
        await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC17 NB3');
        await press(p, filled(moveCard(p.env.tree))[0], 'CH99');
      }
      if (visibleAll(p.env.tree, (x) => x.props.role === 'alert').some((a) => flat(vtext(a)).startsWith(plain(fill(W().CH94, ends(E.lives)))))) wrong.push(`NB3: after a ${later} succeeds, CH94 is gone`);
    });
  }
  // NB6: an open move card's filled button waits on a removal that goes.
  const h = hold();
  await withPage({ answers: { remove: h } }, async (p) => {
    await openMove(p, E.lives, 'RC17 NB6');
    await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC17 NB6');
    await press(p, removeOf(p.env.tree, E.child), '"Remove" Bella');
    const f = filled(moveCard(p.env.tree))[0];
    if (!f || !isOff(f)) wrong.push('NB6: while a removal goes, the move card\'s filled button is disabled');
    if (f) await press(p, f, 'CH99 while a removal goes');
    if (kinds(p, 'batch').length) wrong.push('NB6: no batch is sent while a removal goes');
    h.release(null);
    await calm(p);
    const g = moveCard(p.env.tree) && filled(moveCard(p.env.tree))[0];
    if (!g || isOff(g)) wrong.push(`NB6: once the removal is done, the card keeps the node chosen and its filled button is enabled again; got ${show(moveCard(p.env.tree) && flat(vtext(moveCard(p.env.tree))))}`);
  });
  assert(wrong.length === 0, `RC17 (${ADR} Decisions 4, 7, 8 and 11; review 1): ${wrong.join('; ')}`);
});

// ── RC16: the files ────────────────────────────────────────────────────────────────────────────────────────────

test('RC16: explorer.css holds the head row, the controls cell, the muted removing and the move card from tokens; the shared choosers; the concept\'s tab unchanged', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  const wrong = [];
  const rule = (sel) => {
    const at = css.indexOf(`${sel} {`);
    return at < 0 ? null : css.slice(at, css.indexOf('}', at));
  };
  for (const [sel, re] of [
    ['.explorer .explorer-tab-head', /display:\s*flex/],
    ['.explorer .explorer-rel-controls', /white-space:\s*nowrap/],
    ['.explorer .explorer-text-control-going', /color:\s*var\(--text-muted\)/],
    ['.explorer .explorer-rel-move', /max-width:\s*var\(--container-prose\)/],
    ['.explorer .explorer-word-rel-reserved', /color:\s*var\(--text-body\)/],
  ]) {
    const r = rule(sel);
    if (r === null) wrong.push(`explorer.css has no rule for ${sel}`);
    else if (!re.test(r)) wrong.push(`${sel}: ${re}; got ${show(r)}`);
  }
  // Review 1, Blocking 2 (AC7; Decision 11): under 1024 px a row's controls fall under its text at its left edge, 44 px
  // high: the controls cell takes a line of its own across the row, at its start, inside the 1023 px media rule.
  const narrow = (sel) => {
    const at = css.indexOf(`${sel} {`);
    if (at < 0) return null;
    const media = css.lastIndexOf('@media (max-width: 1023px) {', at);
    if (media < 0) return null;
    const between = css.slice(media, at);
    const depth = (between.match(/\{/g) || []).length - (between.match(/\}/g) || []).length;
    return depth === 1 ? css.slice(at, css.indexOf('}', at)) : null;
  };
  for (const [sel, res] of [
    ['.explorer .explorer-rel-change-table tr', [/display:\s*grid/]],
    ['.explorer .explorer-rel-change-table td.explorer-rel-controls', [/grid-column:\s*1\s*\/\s*-1/, /justify-self:\s*start/, /text-align:\s*left/]],
    ['.explorer .explorer-rel-change-table .explorer-rel-move-row > td', [/grid-column:\s*1\s*\/\s*-1/]],
  ]) {
    const r = narrow(sel);
    if (r === null) wrong.push(`explorer.css has a rule for ${sel} under @media (max-width: 1023px)`);
    else for (const re of res) if (!re.test(r)) wrong.push(`${sel} under 1024 px: ${re}; got ${show(r)}`);
    if (r && /height/.test(r)) wrong.push(`${sel} under 1024 px leaves the controls' 44 px (--control-h) alone`);
  }
  const tc = rule('.explorer .explorer-text-control');
  if (!tc || !/height:\s*var\(--control-h\)/.test(tc)) wrong.push('the text controls stand var(--control-h) high');
  const at = css.indexOf('.explorer .explorer-rel-controls {');
  const block = at < 0 ? '' : css.slice(at);
  const colors = block.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\((?!var\()/g) || [];
  if (colors.length) wrong.push(`the relationships block uses tokens alone; got ${show(colors)}`);
  if (/transition|animation/.test(block)) wrong.push('no motion in the relationships block');
  const chooser = fs.readFileSync(path.join(EXPLORER, 'Chooser.jsx'), 'utf8');
  if (!/export function ChooserShell\b/.test(chooser)) wrong.push('Chooser.jsx exports ChooserShell, the card every chooser shares');
  for (const f of ['GraphChooser.jsx', 'NewRelationshipForm.jsx', 'MoveRelationship.jsx']) if (!fs.existsSync(path.join(EXPLORER, f))) wrong.push(`${f} exists`);
  const table = fs.readFileSync(path.join(EXPLORER, 'RelationshipsTable.jsx'), 'utf8');
  if (!/<WordRelationshipsView nodeKey=\{concept\.key\} onReadStatus=\{onReadStatus\} \/>/.test(table)) wrong.push('the concept\'s Relationships tab draws the view as before, with no change');
  assert(wrong.length === 0, `RC16 (${ADR} Decisions 3, 5 and 11): ${wrong.join('; ')}`);
});

// An answer the graph gives when it can't confirm a commit: the change may be there or not.
const UNKNOWN_WORDS = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';
const UNKNOWN = { __status: 500, body: { success: false, code: 'outcome-unknown', error: UNKNOWN_WORDS } };
/** What is wrong with the panel of such an answer: its title, its sentence, and no "Try again". */
function unknownWrong(panel, retry) {
  if (!panel) return ['a failure panel'];
  const words = flat(vtext(panel));
  return [
    ...(words.includes('Outcome unknown') && words.includes(UNKNOWN_WORDS) ? [] : [`titled "Outcome unknown", with the graph's sentence; got ${show(words)}`]),
    ...(buttonNamed(panel, retry) ? ['no "Try again"'] : []),
  ];
}

test('RC18: a removal, an add or a move whose commit is not confirmed: the panel says so, with no Try again, and the tables are read again', async () => {
  const wrong = [];
  const drop = (G) => { G.rels = G.rels.filter((r) => !(r.type === 'LIVES_ON' && r.from === 'tk-rover' && r.to === 'tk-farm')); };
  for (const saved of [true, false]) {
    const G = makeGraph();
    await withPage({ graph: G, answers: { remove: () => { if (saved) drop(G); return UNKNOWN; } } }, async (p) => {
      const what = `removal, ${saved ? 'saved' : 'not saved'}`;
      const n = kinds(p, 'rels').length;
      await press(p, removeOf(p.env.tree, E.lives), '"Remove"');
      const card = dirCard(p.env.tree, 0);
      const panel = card && panelOf(card);
      for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`${what}: ${w}`);
      if (kinds(p, 'rels').length !== n + 1) wrong.push(`${what}: the tables are read again`);
      if (!!rowOf(p.env.tree, E.lives) === saved) wrong.push(`${what}: the row ${saved ? 'is gone' : 'stays'}`);
      if (kinds(p, 'remove').length !== 1) wrong.push(`${what}: one POST`);
    });
  }
  await withPage({ answers: { add: UNKNOWN } }, async (p) => {
    await readyForm(p, 'RC18');
    const n = kinds(p, 'rels').length;
    await press(p, filled(formOf(p.env.tree))[0], 'CH87');
    const panel = formOf(p.env.tree) && panelOf(formOf(p.env.tree));
    for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`add: ${w}`);
    if (kinds(p, 'rels').length !== n + 1) wrong.push('add: the tables are read again');
  });
  await withPage({ answers: { batch: UNKNOWN } }, async (p) => {
    await openMove(p, E.lives, 'RC18');
    await chooseNode(p, chooserButtons(moveCard(p.env.tree))[0], 'barn', 'the barn', 'RC18');
    const n = kinds(p, 'rels').length;
    await press(p, filled(moveCard(p.env.tree))[0], 'CH99');
    const panel = moveCard(p.env.tree) && panelOf(moveCard(p.env.tree));
    for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`move: ${w}`);
    if (kinds(p, 'rels').length !== n + 1) wrong.push('move: the tables are read again');
  });
  assert(wrong.length === 0, `RC18: ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #8: add and remove a relationship, and move one of its ends${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
