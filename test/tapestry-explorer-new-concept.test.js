'use strict';
/**
 * tapestry-explorer-change #15: make a concept from the whole graph's Concepts page, rendered in Node from the outside.
 * The control "New concept" (CH2) and who sees it, the form (CH15, CH16, CH17, CH144 to CH146, CH26, CH27), the box under
 * Name in its concept forms (CH147 to CH151), sending create-concept (CH32), landing on the new concept's Elements tab with
 * focus on "New element" and the toast (CH35, CH34, CH64), already-exists found at the end (CH152, CH153), the refusals
 * (CH154 to CH157, CH47, CH52 to CH54), the empty Concepts table for a writer (CH158 against L16), and the files and looks.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md
 * Drawing: product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html (eleven states)
 *
 * Stack-free. The harness is test/tapestry-explorer-name-taken.test.js's (story 5's), copied as each page suite copies
 * it, with three changes: the stand-in router keeps the state a navigation passes, as React Router's does (ADR Decision
 * 8 lands with { focus: 'new-element' }); its fetch answers the Concepts table's three reads, the concept page's, the
 * Overview's, graph lookup-name in concept mode ('lookup') and graph create-concept ('make', POST) from a fake graph;
 * and with o.tapestry the stand-in for ExplorerPage holds GraphContext.jsx's GraphProvider, answering list-graphs and
 * describe-tapestry, so the Concepts page shows a tapestry. The fake graph holds the concepts dog (tk-dog, with one
 * element, Rover), pet (tk-pet) and firmware's set (tk-set). Its lookups, by the name lowercased (the drawing's):
 *   dogs  one concept: another author's dog, found by its plural (state 4)
 *   dog   two concepts named dog, each another author's (state 3)
 *   pet   the instance's own pet, the repeat (CH151, state 5)
 *   set   firmware's set, the repeat (CH151's firmware form, state 6)
 * Any other name has no match; a name with no letter a–z or digit is refused bad-name, as lookup-name refuses it.
 * create-concept makes the concept (tk-made-1, …) as the operation does: the stored names lowercased, the plural the name
 * with an s when none is given, the description "{Title} is a concept." when none is given.
 *
 *   NC1  who sees the control: the owner and an admin see "New concept" at the right end of the Concepts card's head,
 *        beside CP1; another reader sees no such control, not even a disabled one; inside a tapestry, nobody does
 *   NC2  the form: at the top of the card, above the table; its title CH15 "New concept" (an h3 in the body type,
 *        owner decision 1); focus in Name; CH2 gone while it is open; Name with CH16; no slug input; CH17 with the slug
 *        create-concept makes ("C++" gives c++), Plural (CH144) with CH145, Description with CH146 filled from the
 *        operation's own rule (iPhone gives "Iphone is a concept."); each line under its input named by its
 *        aria-describedby; "Make {concept}" with the name as typed, then Cancel
 *   NC3  Cancel closes the form at once, sends nothing, and focus returns to "New concept"
 *   NC4  Enter in Name or Plural presses "Make {concept}"; Enter in Description does not
 *   NC5  the lookup: once the reader stops typing, or leaves Name, one lookup-name read with { name, of: concepts, pov:
 *        everyone, limit: 50 } and no concept; no match, no box
 *   NC6  the box: named by Name's aria-describedby; CH147 (one or several); each concept's row, its name and CH148's line,
 *        "Open the concept {name}" (CH149) to that concept's page; the new row CH150; until it is chosen the slug line,
 *        Plural, Description and the filled button are hidden, only Cancel shows, and Enter sends nothing
 *   NC7  already made here: CH151 for the instance's own, CH151's firmware form and "made by the firmware" for set; the
 *        row's "Open the concept {name}"; no third choice and nothing to send
 *   NC8  making: "Making {name}…" with every control disabled; one JSON POST of { name }, Plural and Description sent
 *        only when not blank
 *   NC9  made: the new concept's Elements tab, CH63 with the stored name in bold, "New element" in its head with focus
 *        on it; the toast CH35 with the stored name, "See the change", Close (CH64), no "Open {name}", the tick; the
 *        Overview shows the names and description given; back on Concepts the table lists the new concept
 *   NC10 the toast keeps the page it was shown for across the navigation, and goes when the reader leaves that page
 *   NC11 already-exists found only at the end: that concept's Elements tab with focus on "New element", the toast CH152
 *        by what differs and by firmware, Close alone named CH153, no "See the change", no tick
 *   NC12 bad-name: CH154 under the input the refusal names, by the reason the operation's own check finds, before the
 *        input's own line; aria-invalid, the 2 px edge class, aria-describedby naming the problem first; focus there;
 *        no panel; an empty Name sends nothing and reads CH154's first form; the next Make clears the line
 *   NC13 bad-description: CH155 under Description, in the same way
 *   NC14 key-in-use: the alert at the top of the form, CH156's title with the typed name and its sentence naming the
 *        holder and the key in mono, or its third form with the key create-concept gives; no control; focus on Name
 *   NC15 not-installed: CH156's title and CH157, no control
 *   NC16 the other refusals: protected-concept CH47 with the typed concept; unreached CH52 with "Try again" sending the
 *        same inputs; any other CH43, CH54 and CH53 opening the code alone; everything typed stays; no operation's words,
 *        design numbers or command names
 *   NC17 an empty Concepts table: L16's title and CH158 for the owner and an admin, "New concept" still in the head; L16
 *        for any other reader
 *   NC18 the files and the looks: ConceptsPage passes role to ConceptsTable alone; NewConceptForm reuses the shared
 *        pieces and not slugOf; the shared form's rules fixed once to the drawing's values (owner decision 1: input up to
 *        480 px and the card's width under 1024 px, 16 px row gap, the title semibold, the text area at prose width at
 *        every width, its narrow rule after the input's, no side margins on the failure panel in a change form); no motion
 *        and nothing red outside the panel in those rules; the two toasts' flex bases
 *
 * EXPECTED at Test Design: NC1 to NC17 fail at the first thing story 15 adds that the page lacks: the "New concept"
 * control (NC1 to NC16), or CH158 for a writer (NC17). NC18 at the missing ui/src/pages/explorer/NewConceptForm.jsx and
 * the first shared rule that still holds the old value.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const GRAPH_CONTEXT = path.join(EXPLORER, 'GraphContext.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html');
const ADR = 'ADR tapestry-explorer-change/0015';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const OTHER = `9a410c3d${'0'.repeat(56)}`;
const SECOND = `c2a85f13${'0'.repeat(56)}`;
const CONCEPTS = '/explorer/concepts';
const K_TAP = '00000000-0000-4000-8000-00000000000a';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
// The operation's own words, which no page shows (story AC "Refused").
const SECRET = 'The key dogHouse, which elements\' JSON is filed under, belongs to kennel (39998:dd:kennel) per ADR 0103: run graph update-concept';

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
    CH1: one('CH1'), CH2: one('CH2'), CH15: words('CH15'), CH16: one('CH16'), CH17: words('CH17'), CH26: words('CH26'), CH27: one('CH27'),
    CH32: words('CH32'), CH34: one('CH34'), CH35: one('CH35'), CH36: one('CH36'), CH43: one('CH43'), CH47: one('CH47'), CH52: one('CH52'), CH506: one('CH506'), CH507: one('CH507'),
    CH53: words('CH53'), CH54: one('CH54'), CH63: one('CH63'), CH64: words('CH64'),
    CH144: one('CH144'), CH145: one('CH145'), CH146: one('CH146'), CH147: words('CH147'), CH148: words('CH148'), CH149: one('CH149'), CH150: words('CH150'),
    CH151: words('CH151'), CH152: words('CH152'), CH153: one('CH153'), CH154: words('CH154'), CH155: one('CH155'), CH156: words('CH156'), CH157: one('CH157'),
    CH158: one('CH158'), L16: words('L16'), X33: words('X33'), X107: one('X107'), X127: words('X127'), CP1: words('CP1', 'Caption')[0],
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ');
const cut8 = (s) => `${s.slice(0, 8)}…`;
const FRAME = '{kind} · made by {who} · {key}';

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const K_DOG = '0a1b2c3d-0000-4000-8000-000000000001';
const K_DOG2 = '4f60b2d8-0000-4000-8000-000000000002';
const K_PET = '7d1e4b90-0000-4000-8000-000000000003';
const K_SET = '3c9d2e71-0000-4000-8000-000000000004';
const title = (name) => name.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

function makeGraph() {
  const concepts = new Map();
  const add = (key, singular, plural, o = {}) => {
    const c = { key, name: singular, names: { singular, plural }, description: o.description || `${title(singular)} is a concept.`, author: o.author || AUTHOR, superset: { tapestryKey: `${key}-superset`, name: `superset for the concept of ${plural}` }, elements: [] };
    concepts.set(key, c);
    return c;
  };
  const dog = add('tk-dog', 'dog', 'dogs', { description: 'A dog.' });
  dog.elements.push({ tapestryKey: 'tk-rover', name: 'Rover', address: `39999:${AUTHOR}:rover`, author: AUTHOR, own: true, sets: [dog.superset] });
  add('tk-pet', 'pet', 'pets');
  add('tk-set', 'set', 'sets');
  const match = (key, singular, plural, o = {}) => ({
    tapestryKey: key, name: singular, address: `39998:${o.author || AUTHOR}:${singular}`, author: o.author || AUTHOR, own: !o.author,
    kind: 'word', concepts: [], inConcept: null, names: { singular, plural }, firmware: !!o.firmware,
  });
  const dogOther = match(K_DOG, 'dog', 'dogs', { author: OTHER });
  const dogSecond = match(K_DOG2, 'dog', 'dogs', { author: SECOND });
  const pet = match(K_PET, 'pet', 'pets');
  const set = match(K_SET, 'set', 'sets', { firmware: true });
  const lookups = {
    dogs: { total: 1, matches: [dogOther], repeat: null },
    dog: { total: 2, matches: [dogSecond, dogOther], repeat: null },
    pet: { total: 1, matches: [pet], repeat: pet },
    set: { total: 1, matches: [set], repeat: set },
  };
  return { concepts, lookups, made: 0 };
}
const rowOf = (c) => ({ tapestryKey: c.key, name: c.name, address: `39998:${c.author}:${c.name}`, author: c.author, own: c.author === AUTHOR, description: c.description, names: c.names, hasSuperset: true });
const PLACED = { reading: 'reaches-word', chain: [{ tapestryKey: 'tk-word', name: 'word' }] };
const COUNTED = (c) => ({ sets: 1, properties: 1, elements: c.elements.length, leftOut: 0 });
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph create-concept failed: ${SECRET}`, code: 'failed' } };
const THROW = { __throw: 'Failed to fetch' };
const HOLDER = { tapestryKey: 'tk-kennel', name: 'kennel', key: 'dogHouse' };

/** What create-concept answers on created, as the operation makes it; the fake adds the concept to the graph. */
function made(G, call) {
  const b = call.body || {};
  const name = clean(b.name);
  const singular = name.toLowerCase();
  const plural = (typeof b.plural === 'string' && b.plural.trim() ? clean(b.plural) : `${name}s`).toLowerCase();
  const description = typeof b.description === 'string' && b.description.trim() ? b.description.trim() : `${title(name)} is a concept.`;
  G.made += 1;
  const key = `tk-made-${G.made}`;
  const c = { key, name: singular, names: { singular, plural }, description, author: AUTHOR, superset: { tapestryKey: `${key}-superset`, name: `superset for the concept of ${plural}` }, elements: [] };
  G.concepts.set(key, c);
  return ok({
    outcome: 'created',
    concept: { conceptHeader: key, nodes: { conceptHeader: key, superset: c.superset.tapestryKey }, address: `39998:${AUTHOR}:${singular.replace(/\s+/g, '-')}`, names: c.names, slug: singular.replace(/\s+/g, '-'), key: singular, description, hasLetter: false, firmware: false },
    differs: [], similar: [], moreSimilar: false, note: 'kept here',
    change: { id: `tk-change-${G.made}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph create-concept', changes: [] },
  });
}
/** What create-concept answers on already-exists, for a concept of the fake graph. */
function existing(key, differs = [], firmware = false) {
  return (G) => {
    const c = G.concepts.get(key);
    return ok({
      outcome: 'already-exists',
      concept: { conceptHeader: key, nodes: { conceptHeader: key }, address: `39998:${AUTHOR}:${c.name}`, names: c.names, slug: c.name, key: c.name, description: c.description, hasLetter: false, firmware },
      differs: differs.map((input) => ({ input, given: 'given', holds: 'held' })), similar: [], moreSimilar: false, change: null,
    });
  };
}

function lookupAnswer(G, call) {
  const name = clean(call.query.get('name'));
  if (!/[a-z0-9]/i.test(name) || name.length > 200) return refused(400, 'bad-name', { input: 'name' });
  const f = G.lookups[name.toLowerCase()] || { total: 0, matches: [], repeat: null };
  return ok({ pov: POV, name, concept: null, wordKey: 'tk-word', total: f.total, matches: f.matches, repeat: f.repeat, cursor: null });
}

function defaultAnswer(G, call) {
  const q = call.query;
  const rows = [...G.concepts.values()];
  const c = G.concepts.get(q.get('concept'));
  const list = (concepts, extra = {}) => ok({ pov: POV, kept: concepts.length, leftOut: 0, counted: !!extra.counted, concepts, cursor: null, ...extra });
  switch (call.kind) {
    case 'names': return list(rows.map(rowOf));
    case 'placement': return list(rows.map((r) => ({ ...rowOf(r), placement: PLACED })), { word: 'tk-word' });
    case 'counts': return list(rows.map((r) => ({ ...rowOf(r), counts: COUNTED(r) })), { counted: true });
    case 'page': return c ? list([rowOf(c)]) : refused(404, 'unknown-node');
    case 'page-counts': return c ? list([{ ...rowOf(c), counts: COUNTED(c) }], { counted: true }) : refused(404, 'unknown-node');
    case 'page-placement': return c ? list([{ ...rowOf(c), placement: PLACED }], { word: 'tk-word' }) : refused(404, 'unknown-node');
    case 'tapestries': return ok({ pov: POV, kept: 0, leftOut: 0, tapestries: [], cursor: null });
    case 'elements': return c ? ok({ concept: c.key, set: null, direct: false, pov: POV, kept: c.elements.length, leftOut: 0, elements: c.elements.slice(), cursor: null }) : refused(404, 'unknown-node');
    case 'marks': return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
    case 'describe': return c ? ok({
      concept: { tapestryKey: c.key, name: c.name, key: c.name, slug: c.name, names: c.names, description: c.description }, author: AUTHOR, own: true, firmware: false, pov: POV,
      schema: { node: `${c.key}-schema`, document: { type: 'object', required: [c.name], properties: { [c.name]: { type: 'object', required: ['name', 'slug'], properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' } } } } }, problem: null },
      properties: [], treeInLine: true, superset: c.superset, sets: [], under: [], elements: { count: c.elements.length, first: [] }, fieldsUsed: [], problems: [],
    }) : refused(404, 'unknown-node');
    case 'lookup': return lookupAnswer(G, call);
    case 'make': return made(G, call);
    case 'graphs': return ok({ counts: { tapestry: 1, brain: 0, conceptGraph: 0, other: 0 }, tapestries: [{ tapestryKey: K_TAP, name: 'physics' }] });
    case 'tapestry': return ok({
      pov: POV, tapestry: { tapestryKey: K_TAP, name: 'physics', address: `39999:${AUTHOR}:physics`, author: AUTHOR, own: true, description: null },
      word: 'tk-word', wordKey: 'tk-word', concepts: [], nodes: [], missing: [], labels: [],
      picture: { pov: POV, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] },
    });
    default: return R500;
  }
}

function kindOf(op, q, method) {
  if (op === 'list-concepts') {
    if (q.get('concept')) return q.get('counts') === 'true' ? 'page-counts' : q.get('placement') === 'true' ? 'page-placement' : 'page';
    return q.get('placement') === 'true' ? 'placement' : q.get('counts') === 'true' ? 'counts' : 'names';
  }
  if (op === 'create-concept' && method === 'POST') return 'make';
  if (op === 'lookup-name' && method === 'GET') return 'lookup';
  return {
    'list-elements': 'elements', 'check-elements': 'marks', 'describe-concept': 'describe', 'list-tapestries': 'tapestries',
    'list-graphs': 'graphs', 'describe-tapestry': 'tapestry',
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
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && kindOf(op, u.searchParams, method);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const headers = (init && init.headers) || {};
    const type = typeof headers.get === 'function' ? headers.get('Content-Type') : (headers['Content-Type'] || headers['content-type']);
    let body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
    const call = { url: raw, op, kind, query: u.searchParams, method, type: type || null, body, index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (typeof a === 'function') a = a(G, call);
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

// ── the stand-in router (story 5's, keeping the state a navigation passes) ──────────────────────────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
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
  let made2 = 0;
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
    made2 += 1;
    const entry = { path: target, key: `k${made2}`, state: opts.state === undefined ? null : opts.state };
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
    assert(!m.splat, `a relative address (${show(s)}) inside the splat route ${show(m.route.path)}: give an absolute one there`);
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
  const press2 = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press2(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press2(href, props.replace, props.state);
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

// ── the design system and the globals ────────────────────────────────────────────────────────────────────────────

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

// ── reading the tree (story 5's: an element with the hidden attribute is unseen) ─────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true'
  || x.props.hidden === true || x.props.hidden === '' || x.props.hidden === 'hidden');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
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
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const classesOf = (x) => String((x && x.props.className) || '').split(/\s+/).filter(Boolean);
const cardsIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && x.props['data-ds'] === 'Card');
const tableCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-table-card')) || null;
const formOf = (tree) => visibleAll(tree, (x) => x.type === 'form')[0] || null;
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type);
/** The control a label names: a label whose text is `label`, or `label` and CH16, by htmlFor, around it, or aria-labelledby. */
function fieldNamed(scope, label) {
  if (!scope) return null;
  const want = [label, `${label} ${W().CH16}`];
  for (const c of visibleAll(scope, isField)) {
    const id = c.props.id;
    const byFor = id ? visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0] : null;
    const around = visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
    const by = c.props['aria-labelledby'];
    const named = by ? visibleAll(scope, (x) => String(by).split(/\s+/).includes(x.props.id))[0] : null;
    for (const l of [byFor, around, named]) if (l && want.includes(flat(vtext(l, (x) => isField(x))))) return c;
  }
  return null;
}
function labelOf(scope, c) {
  const id = c.props.id;
  const l = (id && visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0])
    || visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
  return l ? flat(vtext(l, (x) => isField(x))) : null;
}
const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => (scope ? visibleAll(scope, (x) => x.props.role === 'alert')[0] || null : null);
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const makes = (p) => p.f.calls.filter((c) => c.kind === 'make');
const lookups = (p) => p.f.calls.filter((c) => c.kind === 'lookup');
const queryOf = (c) => Object.fromEntries([...c.query.entries()].filter(([k]) => k !== 'cursor').sort());
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono')).map((x) => flat(vtext(x)));
/** The elements an element's aria-describedby names, in its order. */
function describedBy(tree, el) {
  const ids = String((el && el.props['aria-describedby']) || '').split(/\s+/).filter(Boolean);
  return ids.map((id) => all(tree, (x) => !!x && typeof x === 'object' && !!x.props && x.props.id === id)[0]).filter(Boolean);
}
/** The visible <p> of a scope that reads `words`, or null. */
const lineReading = (scope, words) => visibleAll(scope, (x) => x.type === 'p' && flat(vtext(x)) === flat(words))[0] || null;
const before = (tree, a, b) => { const order = all(tree, () => true); return order.indexOf(a) < order.indexOf(b); };

// ── driving the page ─────────────────────────────────────────────────────────────────────────────────────────────

async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the input takes typing (onChange)');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
async function key(p, node, k, what) {
  assert(node, `${what}: not on the page`);
  const target = { value: node.props.value };
  let stopped = false;
  const e = { key: k, code: k, keyCode: k === 'Enter' ? 13 : 27, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { stopped = true; } };
  const chain = (pathTo(p.env.tree, node) || [node]).slice().reverse();
  for (const x of chain) {
    if (stopped) break;
    if (typeof x.props.onKeyDown === 'function') { try { await x.props.onKeyDown(e); } catch (err) { p.handlerErrors.push(err); } }
  }
  // A browser submits a form on Enter in a one-line input, never in a text area.
  if (k === 'Enter' && node.type === 'input' && !e.defaultPrevented) {
    const form = visibleAll(p.env.tree, (x) => x.type === 'form' && contains(x, node))[0];
    if (form && typeof form.props.onSubmit === 'function') { try { await form.props.onSubmit({ preventDefault() {}, stopPropagation() {}, target: {} }); } catch (err) { p.handlerErrors.push(err); } }
  }
  await calm(p);
  return p.env.tree;
}
async function blur(p, input) {
  assert(input && typeof input.props.onBlur === 'function', `Name takes leaving it (onBlur): the Explorer looks when the reader leaves Name (${ADR} Decision 7, story 5's hook)`);
  const target = { value: input.props.value };
  try { await input.props.onBlur({ target, currentTarget: target, relatedTarget: null, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
/** LOOKUP_PAUSE (300 ms) and a margin. */
const PAUSE_MS = 380;
async function pause(p, ms = PAUSE_MS) { await new Promise((r) => setTimeout(r, ms)); await calm(p); return p.env.tree; }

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
 * Mount the Explorer's routes at o.at (the whole graph's Concepts page by default) as o.role (owner by default).
 * o.answers replaces a read's or the write's answers by kind; o.graph replaces the fake graph; o.tapestry holds the
 * stand-in's GraphProvider, so ?graph= shows a tapestry.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  const p = { status: [], router: makeRouter(o.at || CONCEPTS), handlerErrors: [], focused: [] };
  p.G = o.graph || makeGraph();
  if (o.mutate) o.mutate(p.G);
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(p, tree); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), 'explorerRoutes.jsx exports the Explorer\'s child routes');
    const toast = p.env.load(TOAST_CONTEXT);
    const ToastProvider = toast && (toast.ToastProvider || toast.default);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role === undefined ? 'owner' : o.role };
    let GraphProvider = null;
    if (o.tapestry) GraphProvider = p.env.load(GRAPH_CONTEXT).GraphProvider;
    // The stand-in for ExplorerPage: it passes the role and holds the toast (and, for a tapestry, the graph in view).
    function ExplorerShell() {
      const inner = h(ToastProvider, null, h(Outlet, { context }));
      return GraphProvider ? h(GraphProvider, { onReadStatus: context.onReadStatus }, inner) : inner;
    }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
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
    await new Promise((r) => setTimeout(r, PAUSE_MS));
    await calm(p);
    p.restore();
  }
}

// ── the form ─────────────────────────────────────────────────────────────────────────────────────────────────────

const newConcept = (p) => buttonNamed(tableCard(p.env.tree) || p.env.tree, W().CH2);
async function openForm(p) {
  const b = newConcept(p);
  assert(b, `the Concepts card's head holds "${W().CH2}" (CH2) for the ${p.roleName || 'owner'} on the whole graph (story AC "Who sees the control"); the card's text reads ${show(flat(vtext(tableCard(p.env.tree) || { children: [] })).slice(0, 160))}`);
  await press(p, b, `"${W().CH2}"`);
  const form = formOf(p.env.tree);
  assert(form, `pressing "${W().CH2}" opens a form in place (${ADR} Decision 6)`);
  return form;
}
const NAME = () => W().X127[0];
const nameInput = (p) => fieldNamed(formOf(p.env.tree), NAME());
const pluralInput = (p) => fieldNamed(formOf(p.env.tree), W().CH144);
const descriptionInput = (p) => fieldNamed(formOf(p.env.tree), W().X127[1]);
async function typeIn(p, which, value) {
  const c = which(p);
  assert(c, 'the form has that input, labelled');
  return type(p, c, value);
}
// A button's name is read trimmed (nameOf), so "Make {concept}" with an empty name is "Make".
const makeButton = (p, typed) => buttonNamed(formOf(p.env.tree), fill(W().CH26[3], { concept: typed }).trim());
/** Open the form, type a name and wait out the lookup. */
async function named(p, name) {
  await openForm(p);
  await typeIn(p, nameInput, name);
  await pause(p);
}
async function makeIt(p, typed) {
  const b = makeButton(p, typed);
  assert(b, `"${fill(W().CH26[3], { concept: typed })}" (CH26) stands in the form`);
  return press(p, b, `"${fill(W().CH26[3], { concept: typed })}"`);
}
/** The box: what Name's aria-describedby names that holds `first`. */
function boxOf(p, first) {
  return describedBy(p.env.tree, nameInput(p)).find((x) => flat(vtext(x)).includes(plain(first))) || null;
}
/** The words a page shows that must never show: the operation's own, a design number, a command name. */
function leaks(tree) {
  const t = flat(vtext(tree));
  const out = [];
  if (t.includes('ADR 0103') || t.includes('belongs to kennel (')) out.push('the operation\'s own message');
  if (/\b(CH|X|L|K)\d{1,3}\b/.test(t)) out.push(`a design number (${t.match(/\b(CH|X|L|K)\d{1,3}\b/)[0]})`);
  if (/graph (create-concept|update-concept)/.test(t)) out.push('a command name');
  return out;
}

// ── NC1: who sees the control ────────────────────────────────────────────────────────────────────────────────────

test('NC1: the owner and an admin see "New concept" at the right end of the Concepts card\'s head; any other reader sees no such control; inside a tapestry nobody does', async () => {
  const w = W();
  // The negatives first, each with its own positive (the page under test shows), so the stand-ins are proved before
  // the owner case fails at Test Design.
  await withPage({ role: 'signed-in' }, async (p) => {
    const card = tableCard(p.env.tree);
    assert(card && linkNamed(card, 'dog'), 'NC1 (another reader): (the path under test) the Concepts table shows, with dog');
    const any = visibleAll(p.env.tree, (x) => flat(vtext(x)) === w.CH2 || x.props['aria-label'] === w.CH2);
    assert(any.length === 0, `NC1: another reader sees no "${w.CH2}", not even a disabled one; got ${any.length}`);
  });
  await withPage({ role: 'owner', at: `${CONCEPTS}?graph=${K_TAP}`, tapestry: true }, async (p) => {
    const t = flat(vtext(p.env.tree));
    assert(t.includes(W().L16[0]), `NC1 (a tapestry): (the path under test) the tapestry's Concepts page shows, empty: "${W().L16[0]}"; got ${show(t.slice(0, 200))}`);
    assert(!t.includes(w.CH2), `NC1: inside a tapestry not even the owner sees "${w.CH2}" (story Open question 4)`);
  });
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const card = tableCard(p.env.tree);
      assert(card && linkNamed(card, 'dog'), `NC1 (${role}): (the path under test) the Concepts table shows, with dog`);
      const b = newConcept(p);
      assert(b, `NC1: the ${role} sees "${w.CH2}" (CH2) in the Concepts card (story AC "Who sees the control")`);
      const head = visibleAll(card, (x) => hasClass(x, 'explorer-change-head') && contains(x, b))[0];
      assert(head, `NC1: "${w.CH2}" stands in the card's head, a div.explorer-change-head, as the Elements card's head is (${ADR} Decision 5; NewConcept.dc.html line 110, .nc-head)`);
      const caption = visibleAll(head, (x) => hasClass(x, 'explorer-table-head') && flat(vtext(x)) === w.CP1)[0];
      assert(caption && before(head, caption, b), `NC1: the head holds the caption CP1 at its left and the control after it, at the right end; got ${show(flat(vtext(head)))}`);
      assert(b.type === 'button' && hasClass(b, 'explorer-text-control') && b.props['data-ds'] !== 'Button', `NC1: "${w.CH2}" is a text control (explorer-text-control), not the filled Button; got ${show(classesOf(b))}`);
    });
  }
});

// ── NC2 to NC4: the form ─────────────────────────────────────────────────────────────────────────────────────────

test('NC2: the form: at the top of the card, its title, focus in Name, no slug input, the three lines the operation\'s rules fill, "Make {concept}" then Cancel', async () => {
  await withPage({}, async (p) => {
    const w = W();
    const form = await openForm(p);
    const card = tableCard(p.env.tree);
    const table = visibleAll(card, (x) => x.type === 'table' || x.props.role === 'table' || x.props.role === 'grid')[0];
    assert(contains(card, form) && (!table || before(card, form, table)), 'NC2: the form opens in the card, above the table (design guide, "The form")');
    const heading = visibleAll(form, (x) => /^h[1-6]$/.test(x.type))[0];
    assert(heading && flat(vtext(heading)) === w.CH15[2], `NC2: the form's title reads "${w.CH15[2]}" (CH15); got ${show(heading && flat(vtext(heading)))}`);
    assert(heading.type === 'h3' && classesOf(heading).includes('body') && !classesOf(heading).includes('h4'), `NC2: the title is an h3 in the body type, as NewConcept.dc.html line 117 draws it (owner decision 1); got <${heading.type} class="${classesOf(heading).join(' ')}">`);
    assert(!newConcept(p), `NC2: "${w.CH2}" is gone while the form is open, as CH1 is`);
    const name = nameInput(p);
    assert(name && name.type === 'input', `NC2: a Name input (X127) with "${w.CH16}"`);
    assert(labelOf(form, name) === `${NAME()} ${w.CH16}`, `NC2: Name's label reads "${NAME()} ${w.CH16}"; got ${show(labelOf(form, name))}`);
    assert(name.props.autoFocus === true || (lastFocus(p) && lastFocus(p).props.id === name.props.id && lastFocus(p).type === 'input'), `NC2: focus goes to Name when the form opens; got ${show(lastFocus(p) && lastFocus(p).props.id)}`);
    const plural = pluralInput(p);
    const desc = descriptionInput(p);
    assert(plural && plural.type === 'input' && labelOf(form, plural) === w.CH144, `NC2: a Plural input labelled "${w.CH144}" (CH144), with no "${w.CH16}"; got ${show(plural && labelOf(form, plural))}`);
    assert(desc && desc.type === 'textarea' && labelOf(form, desc) === W().X127[1], `NC2: a Description text area labelled "${W().X127[1]}", not required; got ${show(desc && labelOf(form, desc))}`);
    const fields = visibleAll(form, isField);
    assert(fields.length === 3, `NC2: three inputs and no slug input: Name, Plural, Description (story AC "The form"); got ${fields.length}: ${show(fields.map((f) => labelOf(form, f)))}`);
    for (const [typed, slug, pluralWord, Title] of [['C++', 'c++', 'c++s', 'C++'], ['Dog House', 'dog-house', 'dog houses', 'Dog House'], ['iPhone', 'iphone', 'iphones', 'Iphone']]) {
      await typeIn(p, nameInput, typed);
      await pause(p);
      const f = formOf(p.env.tree);
      const slugLine = lineReading(f, plain(fill(w.CH17[0], { slug })));
      assert(slugLine, `NC2: typed ${show(typed)}, the line under Name reads "${plain(fill(w.CH17[0], { slug }))}" (CH17), the slug create-concept makes${typed === 'C++' ? ', not story 4\'s element slug c' : ''}; the form reads ${show(flat(vtext(f)).slice(0, 300))}`);
      assert(monoTexts(slugLine).includes(slug), `NC2: the slug ${slug} is in mono; got ${show(monoTexts(slugLine))}`);
      const pluralLine = lineReading(f, plain(fill(w.CH145, { plural: pluralWord })));
      assert(pluralLine && bolds(pluralLine).includes(pluralWord), `NC2: under Plural, "${plain(fill(w.CH145, { plural: pluralWord }))}" (CH145), the plural in bold`);
      const descLine = lineReading(f, fill(w.CH146, { Name: Title }));
      assert(descLine, `NC2: under Description, "${fill(w.CH146, { Name: Title })}" (CH146), filled from the operation's own rule, not title-cased on the page (${ADR} Decision 6)`);
      for (const [input, line, what] of [[nameInput(p), slugLine, 'Name names CH17'], [pluralInput(p), pluralLine, 'Plural names CH145'], [descriptionInput(p), descLine, 'Description names CH146']]) {
        assert(describedBy(p.env.tree, input).includes(line), `NC2: ${what} through aria-describedby; it names ${show(input && input.props['aria-describedby'])}`);
        assert(classesOf(line).includes('body-small') && classesOf(line).includes('explorer-field-note'), `NC2: ${what.split(' ')[0]}'s line is a <p class="body-small explorer-field-note"> (${ADR} Decision 6, "The lines"; .nc-line); got ${show(classesOf(line))}`);
      }
    }
    // The lines follow the Name, and stay while Plural and Description hold text.
    await typeIn(p, pluralInput, 'cats');
    await typeIn(p, descriptionInput, 'A small animal.');
    await typeIn(p, nameInput, 'Cat');
    const f = formOf(p.env.tree);
    assert(lineReading(f, plain(fill(w.CH145, { plural: 'cats' }))) && lineReading(f, fill(w.CH146, { Name: 'Cat' })), 'NC2: CH145 and CH146 follow the Name, and stand while Plural and Description hold text');
    const make = makeButton(p, 'Cat');
    const cancel = buttonNamed(f, w.CH27);
    assert(make && make.props['data-ds'] === 'Button' && make.props['data-variant'] === 'primary', `NC2: the filled button reads "${fill(w.CH26[3], { concept: 'Cat' })}" (CH26) with the name as typed`);
    assert(cancel && before(f, make, cancel), `NC2: "${w.CH27}" (CH27) comes after the filled button`);
  });
});

test('NC3: Cancel closes the form at once, sends nothing, and focus returns to "New concept"', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    await typeIn(p, nameInput, 'Cat');
    await press(p, buttonNamed(formOf(p.env.tree), w.CH27), `"${w.CH27}"`);
    assert(!formOf(p.env.tree), 'NC3: Cancel closes the form at once, asking nothing (design decision 4)');
    assert(makes(p).length === 0, 'NC3: nothing is sent');
    assert(newConcept(p) && lastFocus(p) && flat(vtext(lastFocus(p))) === w.CH2, `NC3: focus returns to "${w.CH2}"; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
  });
});

test('NC4: Enter in Name or Plural presses "Make {concept}"; Enter in Description starts a new line', async () => {
  await withPage({ answers: { make: refused(409, 'no-free-address') } }, async (p) => {
    await named(p, 'Cat');
    await key(p, descriptionInput(p), 'Enter', 'Description');
    assert(makes(p).length === 0, 'NC4: Enter in Description sends nothing');
    await key(p, nameInput(p), 'Enter', 'Name');
    assert(makes(p).length === 1, `NC4: Enter in Name sends create-concept once; got ${makes(p).length}`);
    await key(p, pluralInput(p), 'Enter', 'Plural');
    assert(makes(p).length === 2, `NC4: Enter in Plural sends it again; got ${makes(p).length}`);
  });
});

// ── NC5 to NC7: the box ──────────────────────────────────────────────────────────────────────────────────────────

test('NC5: the Explorer looks the name up once the reader stops typing, or leaves Name: lookup-name in concept mode, from everyone\'s point of view, with no concept; no match, no box', async () => {
  await withPage({}, async (p) => {
    await openForm(p);
    await typeIn(p, nameInput, 'C');
    await typeIn(p, nameInput, 'Ca');
    await typeIn(p, nameInput, 'Cat');
    assert(lookups(p).length === 0, `NC5: nothing is looked up while the reader types; got ${show(lookups(p).map((c) => c.url))}`);
    await pause(p);
    const l = lookups(p);
    assert(l.length === 1 && show(queryOf(l[0])) === show({ limit: '50', name: 'Cat', of: 'concepts', pov: 'everyone' }), `NC5: one lookup, { name, of: concepts, pov: everyone, limit: 50 } and no concept (${ADR} Decision 7: useNameLookup(null, typed, onReadStatus, { of: 'concepts' })); got ${show(l.map(queryOf))}`);
    await typeIn(p, nameInput, 'Owl');
    await blur(p, nameInput(p));
    assert(lookups(p).filter((c) => c.query.get('name') === 'Owl').length === 1, 'NC5: leaving Name looks at once');
    await pause(p);
    const f = formOf(p.env.tree);
    assert(!/This graph already has|You already made|comes with the firmware/.test(flat(vtext(f))), 'NC5: a name with no match shows no box');
    assert(pluralInput(p) && descriptionInput(p) && makeButton(p, 'Owl'), 'NC5: and the form shows Plural, Description and "Make Owl"');
  });
});

test('NC6: matches show the box under Name: CH147, a row for each concept with CH148\'s line and "Open the concept {name}", the new row CH150; until it is chosen only Cancel shows under the box', async () => {
  const w = W();
  await withPage({}, async (p) => {
    await named(p, 'dogs');
    const first = fill(w.CH147[1], { name: 'dogs' });
    const box = boxOf(p, first);
    assert(box, `NC6: Name's aria-describedby names a box whose first line reads "${first}" (CH147, one; NewConcept.dc.html state 4); Name's aria-describedby is ${show(nameInput(p) && nameInput(p).props['aria-describedby'])}`);
    const form = formOf(p.env.tree);
    assert(before(form, nameInput(p), box), 'NC6: the box stands under Name');
    const line = fill(FRAME, { kind: fill(w.CH148[0], { plural: 'dogs' }), who: cut8(OTHER), key: cut8(K_DOG) });
    assert(hasText(box, line), `NC6: the row's line reads "${line}" (CH148 in the row line's frame)`);
    assert(visibleAll(box, (x) => flat(vtext(x)) === 'dog' && hasClass(x, 'explorer-name-taken-name')).length === 1, 'NC6: the row shows the concept\'s own name, dog, over its line');
    const open = linkNamed(box, fill(w.CH149, { name: 'dog' }));
    assert(open && new RegExp(`/explorer/concept/${K_DOG}(\\?|$)`).test(open.props.href), `NC6: "${fill(w.CH149, { name: 'dog' })}" (CH149) is a link to that concept's page; got ${show(open && open.props.href)}`);
    const newRow = buttonNamed(box, fill(w.CH150[2], { name: 'dogs' }));
    assert(newRow && newRow.props['aria-expanded'] === false, `NC6: the last row offers "${fill(w.CH150[2], { name: 'dogs' })}" (CH150), a toggle not yet chosen`);
    assert(hasText(box, fill(w.CH150[0], { name: 'dogs' })) && hasText(box, plain(w.CH150[1])) && bolds(box).includes('word'), `NC6: the new row reads "${fill(w.CH150[0], { name: 'dogs' })}" over "${plain(w.CH150[1])}", word in bold`);
    assert(!lineReading(form, plain(fill(w.CH17[0], { slug: 'dogs' }))) && !pluralInput(p) && !descriptionInput(p) && !makeButton(p, 'dogs'), 'NC6: until it is chosen, the slug line, Plural, Description and the filled button are hidden');
    assert(buttonNamed(form, w.CH27), 'NC6: only Cancel shows under the box');
    await key(p, nameInput(p), 'Enter', 'Name');
    assert(makes(p).length === 0, 'NC6: Enter sends nothing while the box waits for a choice');
    await press(p, newRow, `"${fill(w.CH150[2], { name: 'dogs' })}"`);
    const chosen = buttonNamed(formOf(p.env.tree), fill(w.CH150[3], { name: 'dogs' }));
    assert(chosen && chosen.props['aria-expanded'] === true, `NC6: chosen, it reads "${fill(w.CH150[3], { name: 'dogs' })}"`);
    assert(pluralInput(p) && descriptionInput(p) && makeButton(p, 'dogs') && lineReading(formOf(p.env.tree), plain(fill(w.CH145, { plural: 'dogss' }))), 'NC6: chosen, the rest shows, CH145 saying the plural left empty would be dogss');
    await press(p, chosen, 'the chosen new row');
    assert(!pluralInput(p) && !makeButton(p, 'dogs'), 'NC6: pressed again, the rest hides');
  });
  await withPage({}, async (p) => {
    await named(p, 'dog');
    const box = boxOf(p, fill(w.CH147[0], { n: 2, name: 'dog' }));
    assert(box, `NC6: two concepts named dog: "${fill(w.CH147[0], { n: 2, name: 'dog' })}" (CH147, several; state 3)`);
    const opens = linksIn(box).filter((a) => flat(vtext(a)) === fill(w.CH149, { name: 'dog' }));
    assert(opens.length === 2 && new RegExp(K_DOG).test(opens[0].props.href), `NC6: a row for each, by name then key; got ${show(opens.map((a) => a.props.href))}`);
  });
});

test('NC7: already made here: CH151 for the instance\'s own, its firmware form for set; the row\'s "Open the concept {name}"; no third choice, nothing to send', async () => {
  const w = W();
  for (const [name, form, who, conceptKey] of [['pet', 0, 'you', K_PET], ['set', 1, w.CH148[1], K_SET]]) {
    await withPage({}, async (p) => {
      await named(p, name);
      const first = fill(w.CH151[form], { concept: name });
      const box = boxOf(p, first);
      assert(box, `NC7: ${name}: the box reads "${plain(first)}" (CH151${form ? ', firmware' : ''})`);
      assert(bolds(box).includes(name), `NC7: ${name} is bold in it`);
      assert(hasText(box, fill(FRAME, { kind: fill(w.CH148[0], { plural: `${name}s` }), who, key: cut8(conceptKey) })), `NC7: the row reads "made by ${who}"`);
      assert(linkNamed(box, fill(w.CH149, { name })), `NC7: the row offers "${fill(w.CH149, { name })}"`);
      assert(!buttonsIn(box).some((b) => flat(vtext(b)).startsWith(plain(w.CH150[2]).split('{name}')[0].trim())), 'NC7: no third choice');
      assert(!pluralInput(p) && !makeButton(p, name), 'NC7: no Plural, no filled button');
      await key(p, nameInput(p), 'Enter', 'Name');
      assert(makes(p).length === 0, 'NC7: Enter sends nothing');
    });
  }
});

// ── NC8 to NC10: making, made, the toast ─────────────────────────────────────────────────────────────────────────

test('NC8: making: "Making {name}…" with every control disabled; one JSON POST of { name }, Plural and Description only when not blank', async () => {
  const held = hold();
  await withPage({ answers: { make: [held, null] } }, async (p) => {
    const w = W();
    await named(p, 'Cat');
    await typeIn(p, pluralInput, '   ');
    await makeIt(p, 'Cat');
    const f = formOf(p.env.tree);
    const busy = buttonNamed(f, fill(w.CH32[1], { name: 'Cat' }));
    assert(busy, `NC8: the button reads "${fill(w.CH32[1], { name: 'Cat' })}" (CH32) while it saves`);
    const controls = visibleAll(f, (x) => isField(x) || isButton(x) || isLink(x));
    const on = controls.filter((c) => !isOff(c));
    assert(on.length === 0, `NC8: every control of the form is disabled until the answer; still on: ${show(on.map((c) => nameOf(c) || c.type))}`);
    assert(makes(p).length === 1, 'NC8: one POST');
    const c = makes(p)[0];
    assert(c.method === 'POST' && /application\/json/.test(String(c.type)) && show(c.body) === show({ name: 'Cat' }), `NC8: a JSON POST of { name } alone: a blank Plural and an empty Description are left out (${ADR} Decision 6); got ${c.type} ${show(c.body)}`);
    held.release(refused(409, 'no-free-address'));
    await calm(p);
    await typeIn(p, pluralInput, ' kitties ');
    await typeIn(p, descriptionInput, 'A small animal that purrs.');
    await makeIt(p, 'Cat');
    const b = makes(p)[1] && makes(p)[1].body;
    assert(b && b.name === 'Cat' && String(b.plural).trim() === 'kitties' && String(b.description).trim() === 'A small animal that purrs.', `NC8: a Plural and a Description given are sent; got ${show(b)}`);
  });
});

test('NC9: made: the new concept\'s Elements tab with CH63 and focus on "New element"; the toast CH35 with "See the change" and Close, no "Open {name}"; the Overview shows the names and description given; the Concepts table lists it', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await named(p, 'Cat');
    await typeIn(p, descriptionInput, 'A small animal that purrs.');
    await makeIt(p, 'Cat');
    const at = p.router.location();
    assert(at.pathname === conceptPath('tk-made-1', 'elements'), `NC9: on created, the new concept's page opens on its Elements tab (story Open question 3); at ${show(at.pathname)}`);
    assert(at.state && at.state.focus === 'new-element', `NC9: the navigation carries { focus: 'new-element' } (${ADR} Decision 8); got ${show(at.state)}`);
    const tree = p.env.tree;
    assert(visibleAll(tree, (x) => x.type === 'h1' && flat(vtext(x)) === 'cat').length === 1, 'NC9: the page is the concept cat\'s, by its stored name');
    const card = tableCard(tree);
    const ch63 = plain(fill(w.CH63, { concept: 'cat' }));
    assert(card && hasText(card, w.X107) && hasText(card, ch63) && bolds(card).includes('cat'), `NC9: the empty table reads "${w.X107}" and "${ch63}" (CH63), cat in bold`);
    const ch1 = buttonNamed(card, w.CH1);
    assert(ch1, `NC9: "${w.CH1}" (CH1) stands at the head of its card`);
    assert(lastFocus(p) && flat(vtext(lastFocus(p))) === w.CH1, `NC9: focus is on "${w.CH1}" (${ADR} Decision 8, ElementsTable reads location.state); got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
    const t = toastOf(tree);
    assert(t, 'NC9: a toast with the role status stands on the page it opened');
    assert(flat(vtext(t)).startsWith(plain(fill(w.CH35, { name: 'cat' }))) && bolds(t).includes(boldParts(w.CH35)[0]), `NC9: the toast reads "${plain(fill(w.CH35, { name: 'cat' }))}" (CH35), {name} the stored name, "Saved." in bold; got ${show(flat(vtext(t)))}`);
    const change = linkNamed(t, w.CH34);
    assert(change && /\/explorer\/node\/tk-change-1(\/|\?|$)/.test(change.props.href), `NC9: "${w.CH34}" (CH34) opens the change entry; got ${show(change && change.props.href)}`);
    assert(!linkNamed(t, fill(w.CH36, { name: 'cat' })), `NC9: no "${fill(w.CH36, { name: 'cat' })}": the reader is already on cat's page`);
    const close = buttonsIn(t).find((b) => flat(vtext(b)) === w.CH64[0]);
    assert(close && close.props['aria-label'] === fill(w.CH64[1], { name: 'cat' }), `NC9: "${w.CH64[0]}" named "${fill(w.CH64[1], { name: 'cat' })}" (CH64)`);
    assert(all(t, (x) => x.type === 'svg').length === 1, 'NC9: the created toast draws its tick (NewConcept.dc.html line 309)');
    // The Overview shows the names and the description given.
    const overview = linkNamed(tree, 'Overview');
    await press(p, overview, 'the Overview tab');
    const ot = flat(vtext(p.env.tree));
    assert(ot.includes('A small animal that purrs.') && ot.includes('cats'), `NC9: the Overview shows the description given and the plural; got ${show(ot.slice(0, 300))}`);
    // Back on Concepts, the table reads the graph again and lists the new concept.
    const namesBefore = p.f.calls.filter((c) => c.kind === 'names').length;
    p.router.go(CONCEPTS);
    await calm(p);
    await calm(p);
    assert(p.f.calls.filter((c) => c.kind === 'names').length > namesBefore && linkNamed(tableCard(p.env.tree), 'cat'), 'NC9: the Concepts table reads the graph again and lists cat');
  });
});

test('NC10: the toast keeps the page it was shown for across the navigation, and goes when the reader leaves that page', async () => {
  await withPage({}, async (p) => {
    await named(p, 'Cat');
    await makeIt(p, 'Cat');
    assert(p.router.location().pathname === conceptPath('tk-made-1', 'elements') && toastOf(p.env.tree), `NC10: the toast shown with the navigation stands on the page it opened (${ADR} Decision 8: show() stores \`at\`, and the path effect keeps a toast whose page it is)`);
    await calm(p);
    assert(toastOf(p.env.tree), 'NC10: it stays');
    p.router.go(conceptPath('tk-made-1', 'overview'));
    await calm(p);
    assert(!toastOf(p.env.tree), 'NC10: leaving that page takes it away');
  });
});

test('NC11: already-exists found only at the end: that concept\'s Elements tab with focus on "New element"; CH152 by what differs and by firmware; Close alone, named CH153; no tick', async () => {
  const w = W();
  const cases = [
    ['nothing differs', existing('tk-dog'), 'dog', w.CH152[0]],
    ['the description differs', existing('tk-dog', ['description']), 'dog', `${w.CH152[0]} ${fill(w.CH152[2], { input: 'description' })}`],
    ['both differ', existing('tk-dog', ['plural', 'description']), 'dog', `${w.CH152[0]} ${w.CH152[3]}`],
    ['firmware\'s set', existing('tk-set', [], true), 'set', w.CH152[1]],
  ];
  for (const [what, answer, concept, template] of cases) {
    // The box did not show it: the lookup found nothing (the concept was made while the form was open).
    await withPage({ answers: { make: () => answer, lookup: () => ok({ pov: POV, name: 'Doggo', concept: null, wordKey: 'tk-word', total: 0, matches: [], repeat: null, cursor: null }) } }, async (p) => {
      await named(p, 'Doggo');
      await makeIt(p, 'Doggo');
      const landedKey = concept === 'dog' ? 'tk-dog' : 'tk-set';
      assert(p.router.location().pathname === conceptPath(landedKey, 'elements'), `NC11 (${what}): that concept's Elements tab opens; at ${show(p.router.location().pathname)}`);
      assert(lastFocus(p) && flat(vtext(lastFocus(p))) === w.CH1, `NC11 (${what}): focus is on "${w.CH1}"`);
      const t = toastOf(p.env.tree);
      const want = plain(fill(template, { concept }));
      assert(t && flat(vtext(t)).startsWith(want), `NC11 (${what}): the toast reads "${want}" (CH152); got ${show(t && flat(vtext(t)))}`);
      assert(bolds(t).includes(concept), `NC11 (${what}): ${concept} is bold`);
      assert(!linkNamed(t, w.CH34) && linksIn(t).length === 0, `NC11 (${what}): no "${w.CH34}" and no other link: no change was recorded`);
      const close = buttonsIn(t);
      assert(close.length === 1 && flat(vtext(close[0])) === w.CH64[0] && close[0].props['aria-label'] === fill(w.CH153, { concept }), `NC11 (${what}): "${w.CH64[0]}" alone, named "${fill(w.CH153, { concept })}" (CH153)`);
      assert(all(t, (x) => x.type === 'svg').length === 0, `NC11 (${what}): no tick, as the drawing's state 10 draws none (owner decision 3)`);
    });
  }
});

// ── NC12 to NC16: refused ────────────────────────────────────────────────────────────────────────────────────────

test('NC12: bad-name: CH154 under the input the refusal names, by the operation\'s own reason, before its own line; aria-invalid and aria-describedby; focus there; no panel', async () => {
  const w = W();
  const badName = (input) => refused(400, 'bad-name', { input });
  const cases = [
    ['no slug, Name', { name: '!!!' }, 'name', fill(w.CH154[1], { input: 'name' }), plain(fill(w.CH17[0], { slug: '!!!' }))],
    ['too long, Name', { name: 'x'.repeat(201) }, 'name', fill(w.CH154[2], { input: 'name', n: 201 }), null],
    ['an invisible character, Name', { name: 'bea​gle' }, 'name', fill(w.CH154[3], { input: 'name' }), null],
    ['no slug, Plural', { name: 'Owl', plural: '!!!' }, 'plural', fill(w.CH154[1], { input: 'plural' }), plain(fill(w.CH145, { plural: 'owls' }))],
    ['a reason the Explorer can\'t tell', { name: 'Owl' }, 'name', fill(w.CH154[4], { input: 'name' }), null],
  ];
  for (const [what, typed, input, line, ownLine] of cases) {
    await withPage({ answers: { make: badName(input) } }, async (p) => {
      await named(p, typed.name);
      if (typed.plural) await typeIn(p, pluralInput, typed.plural);
      await makeIt(p, typed.name);
      const field = input === 'name' ? nameInput(p) : pluralInput(p);
      const form = formOf(p.env.tree);
      const problem = visibleAll(form, (x) => x.type === 'p' && hasClass(x, 'explorer-problem') && flat(vtext(x)).startsWith(plain(line)))[0];
      assert(problem, `NC12 (${what}): "${plain(line)}" (CH154) stands under ${input} in a p.explorer-problem; the form reads ${show(flat(vtext(form)).slice(0, 300))}`);
      assert(bolds(problem).includes(boldParts(line)[0]), `NC12 (${what}): "${boldParts(line)[0]}" in bold`);
      if (ownLine) {
        const own = lineReading(form, ownLine);
        assert(own && before(form, problem, own), `NC12 (${what}): the problem line stands before the input's own line "${ownLine}" (drawing state 7)`);
      }
      assert(field.props['aria-invalid'] === true || field.props['aria-invalid'] === 'true', `NC12 (${what}): ${input} is aria-invalid`);
      assert(classesOf(field).includes('explorer-input-invalid'), `NC12 (${what}): ${input} takes the 2 px body-color edge (explorer-input-invalid)`);
      const named1 = describedBy(p.env.tree, field)[0];
      assert(named1 && (named1 === problem || contains(named1, problem)), `NC12 (${what}): ${input}'s aria-describedby names the problem line first; it names ${show(field.props['aria-describedby'])}`);
      assert(lastFocus(p) && lastFocus(p).props.id === field.props.id, `NC12 (${what}): focus moves to ${input}`);
      assert(!alertOf(form), `NC12 (${what}): no failure panel`);
      assert(field.props.value === (input === 'name' ? typed.name : typed.plural), `NC12 (${what}): what was typed stays`);
      if (what.startsWith('a reason')) {
        const details = buttonNamed(problem, w.CH53[0]);
        assert(details, `NC12: "${w.CH53[0]}" (CH53) follows the line the Explorer can't tell the reason for`);
        await press(p, details, `"${w.CH53[0]}"`);
        assert(monoTexts(formOf(p.env.tree)).includes('bad-name'), 'NC12: it opens the refusal\'s code alone, bad-name, in mono');
      }
      assert(leaks(p.env.tree).length === 0, `NC12 (${what}): no page shows ${leaks(p.env.tree).join(', ')}`);
    });
  }
  // An empty Name: CH154's first form, with no call.
  await withPage({}, async (p) => {
    await openForm(p);
    await makeIt(p, '');
    const form = formOf(p.env.tree);
    assert(makes(p).length === 0, 'NC12: an empty Name sends nothing (story 4\'s noName path)');
    assert(visibleAll(form, (x) => hasClass(x, 'explorer-problem') && flat(vtext(x)) === plain(w.CH154[0])).length === 1, `NC12: "${plain(w.CH154[0])}" (CH154) under Name`);
    assert(lastFocus(p) && lastFocus(p).props.id === nameInput(p).props.id, 'NC12: focus goes to Name');
  });
  // The next Make clears the line.
  await withPage({ answers: { make: [badName('name'), refused(409, 'no-free-address')] } }, async (p) => {
    await named(p, '!!!');
    await makeIt(p, '!!!');
    await makeIt(p, '!!!');
    const form = formOf(p.env.tree);
    assert(!visibleAll(form, (x) => hasClass(x, 'explorer-problem')).length && alertOf(form), 'NC12: the next Make clears the earlier line; one panel stands at a time');
  });
});

test('NC13: bad-description: CH155 under Description, aria-invalid, named first by its aria-describedby, focus there', async () => {
  const w = W();
  await withPage({ answers: { make: refused(400, 'bad-description', { input: 'description' }) } }, async (p) => {
    await named(p, 'Owl');
    await typeIn(p, descriptionInput, 'a\u0001b');
    await makeIt(p, 'Owl');
    const form = formOf(p.env.tree);
    const field = descriptionInput(p);
    const problem = visibleAll(form, (x) => x.type === 'p' && hasClass(x, 'explorer-problem') && flat(vtext(x)) === plain(w.CH155))[0];
    assert(problem, `NC13: "${plain(w.CH155)}" (CH155) under Description`);
    assert(before(form, problem, lineReading(form, fill(w.CH146, { Name: 'Owl' }))), 'NC13: before Description\'s own line');
    assert(field.props['aria-invalid'] === true || field.props['aria-invalid'] === 'true', 'NC13: Description is aria-invalid');
    const named1 = describedBy(p.env.tree, field)[0];
    assert(named1 && (named1 === problem || contains(named1, problem)), 'NC13: its aria-describedby names the problem first');
    assert(lastFocus(p) && lastFocus(p).props.id === field.props.id, 'NC13: focus moves to Description');
    assert(!alertOf(form) && field.props.value === 'a\u0001b', 'NC13: no panel, and the description stays');
  });
});

test('NC14: key-in-use: the alert at the top of the form names the concept that holds the key, or says another does; no control; focus on Name', async () => {
  const w = W();
  for (const [what, extra, sentence] of [
    ['with its holder', { holder: HOLDER }, fill(w.CH156[1], { holder: 'kennel', key: 'dogHouse', name: 'dog house' })],
    ['with no holder', {}, fill(w.CH156[2], { key: 'dogHouse', name: 'dog house' })],
  ]) {
    await withPage({ answers: { make: refused(409, 'key-in-use', extra) } }, async (p) => {
      await named(p, 'dog house');
      await makeIt(p, 'dog house');
      const form = formOf(p.env.tree);
      const a = alertOf(form);
      assert(a, `NC14 (${what}): a failure panel with the role alert`);
      assert(before(form, a, nameInput(p)), `NC14 (${what}): at the top of the form, above Name`);
      const t = flat(vtext(a));
      assert(t.startsWith(fill(w.CH156[0], { name: 'dog house' })), `NC14 (${what}): its title reads "${fill(w.CH156[0], { name: 'dog house' })}" (CH156) with the typed name; got ${show(t)}`);
      assert(t.includes(plain(sentence)), `NC14 (${what}): then "${plain(sentence)}"; got ${show(t)}`);
      assert(monoTexts(a).includes('dogHouse'), `NC14 (${what}): the key in mono`);
      if (extra.holder) assert(bolds(a).includes('kennel'), 'NC14: the holder in bold');
      assert(buttonsIn(a).length === 0 && linksIn(a).length === 0, `NC14 (${what}): the panel has no control (no "Try again", no "${w.CH53[0]}")`);
      assert(lastFocus(p) && lastFocus(p).props.id === nameInput(p).props.id, `NC14 (${what}): focus moves to Name`);
      assert(nameInput(p).props.value === 'dog house', `NC14 (${what}): the name stays`);
      assert(leaks(p.env.tree).length === 0, `NC14 (${what}): no page shows ${leaks(p.env.tree).join(', ')}`);
    });
  }
});

test('NC15: not-installed: CH156\'s title and CH157, no control', async () => {
  const w = W();
  await withPage({ answers: { make: refused(409, 'not-installed') } }, async (p) => {
    await named(p, 'Owl');
    await makeIt(p, 'Owl');
    const a = alertOf(formOf(p.env.tree));
    const t = a ? flat(vtext(a)) : '';
    assert(t.startsWith(fill(w.CH156[0], { name: 'Owl' })) && t.includes(fill(w.CH157, { name: 'Owl' })), `NC15: the panel reads "${fill(w.CH156[0], { name: 'Owl' })}" then "${fill(w.CH157, { name: 'Owl' })}"; got ${show(t)}`);
    assert(buttonsIn(a).length === 0, 'NC15: no "Try again": the same press is refused until the firmware is installed');
  });
});

test('NC16: the other refusals: CH47 for a held change; CH52 with "Try again" for an unreached graph, sending the same inputs; CH43, CH54 and CH53 for any other; everything typed stays', async () => {
  const w = W();
  const fillIn = async (p) => {
    await named(p, 'Owl');
    await typeIn(p, pluralInput, 'owlets');
    await typeIn(p, descriptionInput, 'A bird of the night.');
    await makeIt(p, 'Owl');
  };
  const kept = (p, what) => assert(nameInput(p).props.value === 'Owl' && pluralInput(p).props.value === 'owlets' && descriptionInput(p).props.value === 'A bird of the night.', `NC16 (${what}): everything typed stays`);
  await withPage({ answers: { make: refused(403, 'protected-concept', { concepts: ['tk-dog'] }) } }, async (p) => {
    await fillIn(p);
    const a = alertOf(formOf(p.env.tree));
    const t = a ? flat(vtext(a)) : '';
    assert(t.startsWith(w.CH43) && t.includes(plain(fill(w.CH47, { concept: 'Owl' }))), `NC16: protected-concept reads "${w.CH43}" then "${plain(fill(w.CH47, { concept: 'Owl' }))}" (CH47, the typed concept: owner decision 2); got ${show(t)}`);
    assert(!buttonNamed(a, w.X33[0]), 'NC16: no "Try again" for a held change');
    kept(p, 'held');
  });
  for (const [what, answer] of [['a 500', R500], ['a failed fetch', THROW]]) {
    await withPage({ answers: { make: [answer, null] } }, async (p) => {
      await fillIn(p);
      const a = alertOf(formOf(p.env.tree));
      const t = a ? flat(vtext(a)) : '';
      assert(t.startsWith(w.CH506) && t.includes(w.CH52), `NC16 (${what}): "${w.CH506}" then "${w.CH52}" (CH52); got ${show(t)}`);
      kept(p, what);
      assert(!buttonNamed(a, w.X33[0]), `NC16 (${what}): no "${w.X33[0]}" (X33)`);
      const reloadBtn = buttonNamed(a, w.CH507);
      assert(reloadBtn, `NC16 (${what}): "${w.CH507}" (CH507)`);
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, `"${w.CH507}"`);
      } finally {
        global.window.location.reload = prevReload;
      }
      assert(reloads === 1 && makes(p).length === 1, `NC16 (${what}): "${w.CH507}" reloads with no second make; reloads=${reloads} makes=${makes(p).length}`);
    });
  }
  await withPage({ answers: { make: refused(409, 'no-free-address') } }, async (p) => {
    await fillIn(p);
    const a = alertOf(formOf(p.env.tree));
    const t = a ? flat(vtext(a)) : '';
    assert(t.startsWith(w.CH43) && t.includes(w.CH54), `NC16: any other refusal reads "${w.CH43}" then "${w.CH54}"; got ${show(t)}`);
    const details = buttonNamed(a, w.CH53[0]);
    assert(details, `NC16: with "${w.CH53[0]}" (CH53)`);
    await press(p, details, `"${w.CH53[0]}"`);
    assert(show(monoTexts(alertOf(formOf(p.env.tree)))) === show(['no-free-address']), 'NC16: it opens the refusal\'s code alone, in mono');
    kept(p, 'refused');
    assert(leaks(p.env.tree).length === 0, `NC16: no page shows ${leaks(p.env.tree).join(', ')}`);
  });
});

// ── NC17: an empty Concepts table ────────────────────────────────────────────────────────────────────────────────

test('NC17: an empty Concepts table reads L16\'s title and CH158 for the owner and an admin, "New concept" still in the head; L16 for any other reader', async () => {
  const w = W();
  const empty = (G) => { G.concepts.clear(); };
  await withPage({ role: 'signed-in', mutate: empty }, async (p) => {
    const card = tableCard(p.env.tree);
    assert(card && hasText(card, w.L16[0]) && hasText(card, fill(w.L16[1], { graph: 'this graph' })), `NC17: any other reader reads L16: "${w.L16[0]}" and "${fill(w.L16[1], { graph: 'this graph' })}"`);
    assert(!flat(vtext(card)).includes(plain(w.CH158)) && !newConcept(p), 'NC17: not CH158, and no control');
  });
  for (const role of ['owner', 'admin']) {
    await withPage({ role, mutate: empty }, async (p) => {
      const card = tableCard(p.env.tree);
      assert(card && hasText(card, w.L16[0]), `NC17 (${role}): (the path under test) the empty table reads L16's title "${w.L16[0]}"`);
      assert(hasText(card, plain(w.CH158)), `NC17 (${role}): its body reads "${plain(w.CH158)}" (CH158; drawing state 11) in place of L16's`);
      assert(!flat(vtext(card)).includes(fill(w.L16[1], { graph: 'this graph' })), `NC17 (${role}): not L16's body, which sends the reader to the Dashboard`);
      assert(newConcept(p), `NC17 (${role}): "${w.CH2}" still stands in the head`);
    });
  }
});

// ── NC18: the files and the looks ────────────────────────────────────────────────────────────────────────────────

/** Every rule of a stylesheet, comments out: { sel, body, media } with media the @media prelude it stands in, or null. */
function rulesOf(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const re = /@media([^{]*)\{((?:[^{}]*\{[^{}]*\})*)\s*\}|([^{}@]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[1] !== undefined) {
      const inner = /([^{}]+)\{([^{}]*)\}/g;
      let n;
      while ((n = inner.exec(m[2]))) out.push({ sel: n[1].trim(), body: n[2], media: m[1].trim() });
    } else out.push({ sel: m[3].trim(), body: m[4], media: null });
  }
  return out;
}
const selectorsOf = (r) => r.sel.split(',').map((s) => s.trim().replace(/\s+/g, ' '));
const specificity = (s) => (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) || []).length;
/** The value a declaration has in the last rule a selector is in, outside or inside a media prelude; null when none. */
function valueOf(rules, selector, prop, media = null) {
  let v = null;
  for (const r of rules) {
    if ((r.media || null) !== media && !(media && r.media && r.media.includes(media))) continue;
    if (!selectorsOf(r).includes(selector)) continue;
    const d = r.body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
    if (d) v = d[1].trim();
  }
  return v;
}

test('NC18: the files and the looks: the control in ConceptsTable alone; NewConceptForm on the shared pieces; the shared form\'s rules fixed once to the drawing\'s values (owner decision 1), the text area at prose width under 1024 px among them; no motion and nothing red in them; the toasts', () => {
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8');
  const code = (f) => src(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const wrong = [];
  if (!fs.existsSync(path.join(EXPLORER, 'NewConceptForm.jsx'))) wrong.push('ui/src/pages/explorer/NewConceptForm.jsx does not exist');
  else {
    const form = code('NewConceptForm.jsx');
    if (/\bslugOf\b/.test(form)) wrong.push(`NewConceptForm.jsx must not use slugOf, story 4's element slug (${ADR}: "The new-concept form must not reuse slugOf")`);
    if (!/@tapestry\/conceptNames/.test(form) || !/previewOf/.test(form)) wrong.push('NewConceptForm.jsx previews through @tapestry/conceptNames\'s previewOf');
    if (!/useNameLookup\(\s*null\s*,[^)]*\{\s*of:\s*['"]concepts['"]\s*\}\s*\)/.test(form)) wrong.push('NewConceptForm.jsx calls useNameLookup(null, typed, onReadStatus, { of: \'concepts\' })');
    for (const piece of ['ChangeForm', 'ChangeFailure', 'NameTaken', 'useChange', 'conceptBox', 'conceptToast', 'conceptInputs']) if (!form.includes(piece)) wrong.push(`NewConceptForm.jsx uses ${piece}`);
  }
  const page = code('ConceptsPage.jsx');
  if (!/<ConceptsTable[^>]*\brole\b/.test(page)) wrong.push('ConceptsPage.jsx reads role from the outlet context and passes it to ConceptsTable');
  if (/<TapestryConceptsTable[^>]*\brole\b/.test(page)) wrong.push('TapestryConceptsTable gets no role');
  const tap = code('TapestryConceptsTable.jsx');
  if (/CH2\b|NewConceptForm|CH158/.test(tap)) wrong.push('TapestryConceptsTable.jsx holds no "New concept", no form and no CH158');
  if (!/className/.test((code('ChangeForm.jsx').match(/function ChangeForm\(\{[^}]*\}/) || [''])[0])) wrong.push('ChangeForm takes an optional className');
  if (!/\bsentence\b/.test((code('ChangeFailure.jsx').match(/function ChangeFailure\(\{[^}]*\}/) || [''])[0])) wrong.push('ChangeFailure takes sentence');
  if (!/function Toast\(\{[^}]*\btick\b/.test(code('Toast.jsx'))) wrong.push('Toast takes tick (default true), and draws no tick when it is false');
  if (!/\.at\b|\bat:/.test(code('ToastContext.jsx'))) wrong.push('ToastContext stores the page a toast is for (at)');
  if (!/useNameLookup\([^)]*extra|function useNameLookup\([^)]*,[^)]*,[^)]*,[^)]*\)/.test(code('useNameLookup.js'))) wrong.push('useNameLookup takes a fourth argument, extra');
  if (!/new-element/.test(code('ElementsTable.jsx'))) wrong.push('ElementsTable focuses "New element" from location.state.focus');

  // The looks: owner decision 1 fixes the shared form once, to the values NewConcept.dc.html draws (and the new-element
  // drawing agrees). Each value cites the drawing's line.
  const rules = rulesOf(src('explorer.css'));
  const want = [
    ['.explorer .explorer-change-form .explorer-input', 'width', '100%', null, 'line 20 (.inp: width 100%)'],
    ['.explorer .explorer-change-form .explorer-input', 'max-width', '480px', null, 'line 20 (.inp: max-width 480px)'],
    ['.explorer .explorer-change-form .explorer-input', 'max-width', 'none', 'max-width: 1023px', 'line 61 (under 1024 px, .nc-form .inp: max-width none)'],
    ['.explorer .explorer-change-form .explorer-textarea', 'max-width', 'var(--container-prose)', null, 'line 208 (the text area at prose width)'],
    ['.explorer .explorer-change-form .explorer-textarea', 'max-width', 'var(--container-prose)', 'max-width: 1023px', 'line 208 (the text area keeps prose width under 1024 px: its max-width is set on the element itself, which line 61\'s .inp rule does not reach)'],
    ['.explorer .explorer-change-fields', 'gap', 'var(--space-4)', null, 'lines 35 and 199 (16 px between items)'],
    ['.explorer .explorer-change-title', 'font-weight', 'var(--font-weight-semibold)', null, 'line 117 (the title at weight 600)'],
  ];
  for (const [sel, prop, value, media, cite] of want) {
    const got = valueOf(rules, sel, prop, media);
    if (got !== value) wrong.push(`${sel} { ${prop}: ${value} }${media ? ` inside @media (${media})` : ''}, as NewConcept.dc.html ${cite}; got ${show(got)}`);
  }
  if (rules.some((r) => !r.media && selectorsOf(r).includes('.explorer .explorer-change-form .explorer-input') && /--input-wide-w/.test(r.body))) wrong.push('the change form\'s input no longer takes --input-wide-w (280 px)');
  // The failure panel inside a change form: no side margins, by a rule that beats .explorer-table-card .explorer-failure.
  const cardRule = rules.find((r) => !r.media && selectorsOf(r).includes('.explorer .explorer-table-card .explorer-failure'));
  const cardAt = rules.indexOf(cardRule);
  const flush = rules.filter((r, i) => !r.media && /margin\s*:\s*0\s*(;|$)/.test(r.body.trim() + ';') && selectorsOf(r).some((s) => /explorer-change-form/.test(s) && /explorer-(change-)?failure/.test(s)
    && (specificity(s) > specificity('.explorer .explorer-table-card .explorer-failure') || (specificity(s) === specificity('.explorer .explorer-table-card .explorer-failure') && i > cardAt))));
  if (!flush.length) wrong.push('the failure panel inside a change form has no side margins (margin: 0), by a rule that beats .explorer .explorer-table-card .explorer-failure, as NewConcept.dc.html line 50 (.nc-panel has no margin) draws it');
  // Under 1024 px a text area carries .explorer-input too, and the two shared rules have equal specificity, so the text
  // area's rule must come after the input's max-width: none in the 1023px block, or the text area loses prose width.
  const narrowAt = (sel, value) => rules.map((r, i) => (r.media && r.media.includes('max-width: 1023px') && selectorsOf(r).includes(sel)
    && ((r.body.match(/(?:^|;)\s*max-width\s*:\s*([^;]+)/) || [])[1] || '').trim() === value ? i : -1)).filter((i) => i >= 0);
  const inputNone = narrowAt('.explorer .explorer-change-form .explorer-input', 'none');
  const textareaProse = narrowAt('.explorer .explorer-change-form .explorer-textarea', 'var(--container-prose)');
  if (!inputNone.length || !textareaProse.length || Math.max(...textareaProse) < Math.max(...inputNone)) wrong.push(`under 1024 px the shared .explorer .explorer-change-form .explorer-textarea { max-width: var(--container-prose) } comes after .explorer .explorer-change-form .explorer-input { max-width: none } (equal specificity: the later rule wins); rule positions: input ${show(inputNone)}, text area ${show(textareaProse)}`);
  // No motion, and nothing red but the failure panel, in the shared change form's rules (story AC "Looks and reach"). The
  // concept form has no block of its own: owner decision 1 draws it with the shared rules alone (review round 1, blocking 1).
  const shared = rules.filter((r) => selectorsOf(r).some((x) => /explorer-change-(form|fields|title)/.test(x)));
  const motion = shared.filter((r) => /transition|animation/.test(r.body));
  if (motion.length) wrong.push(`no motion in the change form: ${motion.map((r) => r.sel).join(', ')}`);
  const red = shared.filter((r) => !/failure/.test(r.sel) && /destructive|tone-red|#[0-9a-f]{3,6}\b|rgb\(/i.test(r.body));
  if (red.length) wrong.push(`nothing red and no colour literal in the change form outside its failure panel: ${red.map((r) => r.sel).join(', ')}`);
  if (!shared.length) wrong.push('explorer.css holds the shared change form\'s rules');
  // The toasts' sentence bases (lines 310 and 320).
  const toastBases = rules.filter((r) => /explorer-toast/.test(r.sel)).map((r) => (r.body.match(/flex\s*:\s*1 1 (\d+)px/) || [])[1]).filter(Boolean);
  for (const basis of ['200', '320']) if (!toastBases.includes(basis)) wrong.push(`a toast's sentence takes flex: 1 1 ${basis}px, as NewConcept.dc.html line ${basis === '200' ? 310 : 320} draws it; the toast rules hold ${show(toastBases)}`);
  // The drawing still draws what these values are read from.
  const drawing = fs.readFileSync(DRAWING, 'utf8').split(NL);
  for (const [n, s] of [[20, 'max-width:480px'], [35, 'gap:var(--space-4)'], [50, '.nc-panel{padding:var(--space-4)'], [61, '.nc-form .inp{max-width:none}'], [117, 'class="body" style="margin: 0; font-weight: 600;"'], [208, 'max-width: var(--container-prose)'], [310, 'flex: 1 1 200px'], [320, 'flex: 1 1 320px']]) {
    if (!String(drawing[n - 1]).includes(s)) wrong.push(`NewConcept.dc.html line ${n} no longer holds ${show(s)}`);
  }
  assert(wrong.length === 0, `NC18 (${ADR} Decisions 5 to 8 and 12; owner decision 1): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #15: make a concept${NL}`);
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
