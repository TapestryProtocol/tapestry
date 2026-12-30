'use strict';
/**
 * tapestry-explorer-change #5: the name is taken. While the reader types a new element's name, the Explorer looks the
 * name up (graph lookup-name) and shows a box under Name with three choices of the same weight: open a node already in
 * this concept (CH39), add a node from another concept (CH40, add-to-concept, the toast CH72), or make a new one (CH41).
 * When the instance's own element of this concept has the name, the box reads CH42 and offers no new one. Rendered in
 * Node from the outside.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0005-the-name-is-taken.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-new-element.test.js's (story 4's), copied as each page suite copies
 * it, with four changes: its fetch also answers graph lookup-name ('lookup', GET) and add-to-concept ('add', POST) from
 * the fake graph; an element with the hidden attribute counts as unseen, as an aria-hidden one does; each render records
 * the form's status regions, so a test reads whether the box's first line was announced; and each page waits out the
 * lookup's pause before the globals are restored. The fake graph's lookups (lookupsOf below) are the drawing's: Buddy,
 * two words (another author's in dog, the owner's in pet); Rover, dog's own element (CH42); Spot, one node; Bolt, one
 * word; Max, 52 words with 50 on the page. Any other name has no match. The pause is waited out in real time
 * (LOOKUP_PAUSE, 300 ms, and a margin).
 *
 *   NT1  when it looks: nothing while the reader types, one lookup once they stop, at once when they leave Name, with
 *        { name, concept, pov: everyone, limit: 50 }; no match leaves the form as story 4 has it
 *   NT2  the box: named by Name's aria-describedby, under Name; CH38 in a status region that stood empty before, focus
 *        left in Name; dog's Buddy first with "Open this Buddy" (a link to the node), pet's with "Add this Buddy to
 *        dog"; each control's aria-describedby names its row's line (kind, who made it, key cut to 8), the concept bold,
 *        the author and key mono
 *   NT3  CH38's one-match form, "node" or "word"; X82 past the page's rows
 *   NT4  the third choice: "A new {name}", its line and "Make a new {name}" as the last row, a toggle with
 *        aria-expanded and aria-controls; until chosen the slug line, the fields and the filled button are hidden, only
 *        Cancel shows under the box, and Enter sends nothing; chosen, it reads "Making a new {name}" and shows them;
 *        pressed again, it hides them; from there, making is story 4's
 *   NT5  "Add this Buddy to dog": one JSON POST of { node, concept }, every control disabled while it sends; on added
 *        the form closes, the table reads again with the node, focus returns to "New element", and the toast reads CH72
 *        with "Open Buddy", "See the change" and Close; on already-element, CH37, and the table reads again
 *   NT6  an add refused for its fields: the fields show, CH43 and CH73 in the panel, a problem at the section's name in
 *        the panel and not under Name, focus on the first input with a problem, no "Save anyway"; the next press sends
 *        the fields; CH73's one-field form; name-in-use reads CH54 with CH53; an unreachable graph CH52 with "Try
 *        again", which sends the same add
 *   NT7  already made, by you: CH42 with the concept bold, the one row's "Open this Rover", no third choice, no fields,
 *        no filled button, and Enter sends nothing
 *   NT8  a different name withdraws the box at once; an older lookup's late answer is dropped; a failed lookup shows no
 *        box; a 401 goes to the gate
 *   NT9  the submit guard: Enter before any answer looks first, and with matches shows the box and sends nothing; with
 *        no match, or a failed lookup, "Make {name}" sends create-element after the lookup; a name changed during the
 *        guard's wait sends nothing until it is looked up in its turn
 *   NT10 the files and the rules: useNameLookup.js and NameTaken.jsx (general, its controls explorer-text-control),
 *        ChangeForm's submitShown, and explorer.css's .explorer-name-taken rules (grid, --border, --space-2, the name
 *        semibold, the chosen control in the body color, no motion, nothing red, rows stacked at 760 px); since review
 *        1, the drawing's frame, a semibold first line flush with the rows, a rule above the first row, a semibold
 *        chosen control and a body-small name
 *
 * EXPECTED at Test Design: NT1 to NT9 fail at the first thing story 5 adds that the page lacks: NT1 at its first
 * lookup (the form reads none), NT2 to NT9 where they wait for the box, the add or the lookup. NT10 at the missing
 * ui/src/pages/explorer/useNameLookup.js and NameTaken.jsx.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0004';
const ADR5 = 'ADR tapestry-explorer-change/0005';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const DOG = conceptPath('tk-dog', 'elements');
const IMAGE = conceptPath('tk-image', 'elements');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
// The operation's own words, which no page shows (story AC7).
const SECRET = 'Rover per design D9: run graph add-to-concept';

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
  const ch44 = words('CH44')[1];
  wCache = {
    CH1: one('CH1'), CH15: words('CH15'), CH16: one('CH16'), CH17: words('CH17'), CH26: words('CH26'), CH27: one('CH27'),
    CH28: one('CH28'), CH30: one('CH30'), CH31: one('CH31'), CH32: words('CH32'), CH34: one('CH34'), CH35: one('CH35'),
    CH36: one('CH36'), CH37: one('CH37'), CH43: one('CH43'), CH44: ch44, CH45: one('CH45'), CH47: one('CH47'),
    CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH63: one('CH63'), CH64: words('CH64'), CH506: one('CH506'), CH507: one('CH507'),
    CH44one: ch44.replace('{n} fields do not fit', '1 field does not fit').replace('Under each of those fields is', 'Under that field is').replace('Change the {n} fields', 'Change the field'),
    X33: words('X33'), X76: one('X76'), X107: one('X107'), X108: one('X108'), X118: words('X118'), X127: words('X127'), X177: words('X177'),
    // Story 5's words (CH38 to CH42, CH72, CH73), and the kind and count words a row and the box use.
    CH38many: words('CH38')[0], CH38one: words('CH38')[words('CH38').length - 1], CH39: one('CH39'), CH40: one('CH40'),
    CH41: words('CH41'), CH42: one('CH42'), CH72: one('CH72'), CH73: words('CH73'), K5: words('K5', 'Kind line')[0], X82: one('X82'),
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);
// The chooser's button before a choice (plan, "Words the plan pins"; the owner's choice at the test-design gate).
const chooseWords = (concept) => `Choose ${/^[aeiou]/i.test(concept) ? 'an' : 'a'} ${concept}`;

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeOf = (k, name, kind = 39999) => ({ tapestryKey: k, name, address: `${kind}:${AUTHOR}:${k}`, author: AUTHOR, own: true });
const prop = (name, type, o = {}) => ({ property: `tk-p-${name}`, name, path: [name], type, required: !!o.required, description: null, marked: null, enumerates: o.enumerates || null });
const DOG_SCHEMA = {
  type: 'object', required: ['dog'],
  properties: {
    dog: {
      type: 'object', required: ['name', 'slug', 'breed'],
      properties: {
        name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' }, breed: { type: 'string' },
        born: { type: 'string', format: 'date' }, weight: { type: 'number', examples: [30] }, goodBoy: { type: 'boolean' },
      },
    },
  },
};
const DOG_PROPS = [
  prop('name', 'string', { required: true }), prop('slug', 'string', { required: true }), prop('description', 'string'),
  prop('breed', 'string', { required: true, enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed' } }),
  prop('born', 'string'), prop('weight', 'number'), prop('goodBoy', 'boolean'),
];

function makeGraph() {
  const concepts = new Map();
  const concept = (k, name, oKey, plural) => {
    const c = { key: k, name, oKey, names: { singular: name, plural }, superset: { tapestryKey: `${k}-superset`, name: `superset for the concept of ${plural}` }, elements: [] };
    concepts.set(k, c);
    return c;
  };
  const dog = concept('tk-dog', 'dog', 'dog', 'dogs');
  dog.elements.push({ ...nodeOf('tk-rover', 'Rover'), sets: [dog.superset] });
  const breed = concept('tk-breed', 'breed', 'breed', 'breeds');
  breed.elements.push({ ...nodeOf('tk-beagle-0001', 'Beagle'), sets: [breed.superset] }, { ...nodeOf('tk-golden-0002', 'Golden Retriever'), sets: [breed.superset] });
  concept('tk-image', 'image', 'image', 'images');
  return { concepts, made: 0, adds: 0, lookups: lookupsOf() };
}
const rowOf = (c) => ({ ...nodeOf(c.key, c.name, 39998), description: null, names: c.names, hasSuperset: true });
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph create-element failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
const problem = (keyword, field, params, extra = {}) => ({ concept: 'tk-dog', path: field, message: SECRET, field, keyword, schemaPath: `#/properties/${field.split('.').join('/properties/')}/${keyword}`, params, ...extra });

/** The element create-element made, as it answers: the fake adds it to dog's elements, so the table's next read has it. */
function created(G, call) {
  const name = String(call.body.name).trim().replace(/\s+/g, ' ');
  G.made += 1;
  const k = `tk-made-${G.made}`;
  const dog = G.concepts.get('tk-dog');
  dog.elements.push({ ...nodeOf(k, name), sets: [dog.superset] });
  return ok({
    outcome: 'created',
    element: { tapestryKey: k, address: `39999:${AUTHOR}:${k}`, name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), concept: 'tk-dog', parents: [dog.superset.tapestryKey], hasLetter: false },
    concepts: [{ concept: 'tk-dog', key: 'dog', fits: true, problems: [], problem: null, waiting: false }],
    differs: [], copies: [], skipped: [], note: 'kept here',
    change: { id: `tk-change-${G.made}`, at: '2026-12-14T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph create-element', changes: [] },
  });
}
const alreadyMade = ok({
  outcome: 'already-exists',
  element: { tapestryKey: 'tk-rover', address: `39999:${AUTHOR}:tk-rover`, name: 'Rover', slug: 'rover', concept: 'tk-dog', parents: ['tk-dog-superset'], hasLetter: false },
  concepts: [], differs: [], copies: [], skipped: [], change: null,
});

function defaultAnswer(G, call) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept'));
  if (call.kind === 'page') return c ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [rowOf(c)], cursor: null }) : refused(404, 'unknown-node');
  if (call.kind === 'elements' || call.kind === 'choices') {
    if (!c) return refused(404, 'unknown-node');
    return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: c.elements.length, leftOut: 0, elements: c.elements.slice(), cursor: null });
  }
  if (call.kind === 'marks') return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
  if (call.kind === 'describe') {
    if (!c || c.key !== 'tk-dog') return refused(404, 'unknown-node');
    return ok({
      concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog', slug: 'dog', names: c.names, description: null },
      author: AUTHOR, own: true, firmware: false, pov: POV,
      schema: { node: 'tk-dog-schema', document: DOG_SCHEMA, problem: null },
      properties: DOG_PROPS, treeInLine: true, superset: c.superset, sets: [], under: [], elements: { count: c.elements.length, first: [] }, fieldsUsed: [], problems: [],
    });
  }
  if (call.kind === 'create') return created(G, call);
  if (call.kind === 'lookup') return lookupAnswer(G, call);
  if (call.kind === 'add') return addedAnswer(G, call);
  // Story 5: graph lookup-name finds no node of the typed name, so the form is story 4's.
  if (call.kind === 'lookup') return ok({ pov: POV, name: q.get('name'), concept: q.get('concept'), wordKey: 'tk-word', total: 0, matches: [], repeat: null, cursor: null });
  return R500;
}

function kindOf(op, q, method) {
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  if (op === 'list-elements') return q.get('concept') === 'tk-breed' ? 'choices' : 'elements';
  if (op === 'create-element' && method === 'POST') return 'create';
  if (op === 'lookup-name' && method === 'GET') return 'lookup';
  if (op === 'add-to-concept' && method === 'POST') return 'add';
  return { 'check-elements': 'marks', 'describe-concept': 'describe' }[op] || null;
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

// ── the stand-in router (test/tapestry-explorer-marks.test.js's) ─────────────────────────────────────────────────────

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
  const r = { entries: [{ path: start, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace });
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
  const press = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press(href, props.replace);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace }); }, [target]);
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

// Story 5: an element with the hidden attribute is neither shown nor heard, as the fields region is until "Make a new
// {name}" is chosen (ADR tapestry-explorer-change/0005 Decision 5: a wrapper with hidden, not unmounted).
const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true'
  || x.props.hidden === true || x.props.hidden === '' || x.props.hidden === 'hidden');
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
const cardsIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && x.props['data-ds'] === 'Card');

/** The alert that reads `sentence`, and its Try again. */
function failure(tree, sentence) {
  const alerts = visibleAll(tree, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33) : null };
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
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
async function enter(p, value) {
  let box = inputLabelled(p.env.tree, W().X76);
  assert(box, `"${W().X76}" stands with its label`);
  if (typeof box.props.onChange === 'function') { await type(p, box, value); box = inputLabelled(p.env.tree, W().X76); }
  const target = { value };
  const k = { key: 'Enter', code: 'Enter', keyCode: 13, target, currentTarget: target, preventDefault() {}, stopPropagation() {} };
  if (typeof box.props.onKeyDown === 'function') await box.props.onKeyDown(k);
  else {
    const form = visibleAll(p.env.tree, (x) => x.type === 'form' && contains(x, box))[0];
    assert(form && typeof form.props.onSubmit === 'function', `"${W().X76}" acts on Enter`);
    await form.props.onSubmit({ preventDefault() {}, stopPropagation() {}, target: { elements: { 0: target } } });
  }
  await calm(p);
  return p.env.tree;
}
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const queryOf = (c) => Object.fromEntries([...c.query.entries()].filter(([k]) => k !== 'cursor').sort());
const sameQuery = (c, want) => show(queryOf(c)) === show(Object.fromEntries(Object.entries(want).sort()));

// ── focus, opening dog's Elements tab ────────────────────────────────────────────────────────────────────────────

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
 * Mount the Explorer's routes at o.at (dog's Elements tab by default) as o.role (owner by default). o.answers replaces a
 * read's or the write's answers by kind: an answer, a queue, a function of the call, hold(), or null for the fake's.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  assert(fs.existsSync(TOAST_CONTEXT), `ui/src/pages/explorer/ToastContext.jsx does not exist yet, so the stand-in for ExplorerPage cannot hold the toast as ExplorerPage does (${ADR} Decision 9)`);
  const p = { status: [], router: makeRouter(o.at || DOG), handlerErrors: [], focused: [], formStatuses: [] };
  p.G = o.graph || makeGraph();
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(p, tree); p.formStatuses.push(formStatuses(tree)); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), 'explorerRoutes.jsx exports the Explorer\'s child routes');
    let toast;
    try { toast = p.env.load(TOAST_CONTEXT); } catch (err) { throw new Error(`ToastContext.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const ToastProvider = toast && (toast.ToastProvider || toast.default);
    assert(typeof ToastProvider === 'function', `ToastContext.jsx exports ToastProvider (${ADR} Decision 9); got ${show(toast && Object.keys(toast))}`);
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
    // Story 5: a lookup the form scheduled fires LOOKUP_PAUSE after the last keystroke; let it land before the globals go.
    let pause = 0;
    try { pause = Number(require(path.join(ROOT, 'src/lib/explorerChange.js')).LOOKUP_PAUSE) || 0; } catch { pause = 0; }
    if (pause > 0) { await new Promise((r) => setTimeout(r, pause + 50)); await calm(p); }
    p.restore();
  }
}

// ── reading the form, the toast and the panels ───────────────────────────────────────────────────────────────────

const tableCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-table-card')) || null;
const formOf = (tree) => visibleAll(tree, (x) => x.type === 'form')[0] || null;
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type) || (x.type === 'button' && x.props['aria-labelledby'] !== undefined);
/** The control a label names: a label whose text is `label`, or `label` and CH16, by htmlFor, around it, or aria-labelledby. */
function fieldNamed(scope, label) {
  const want = [label, `${label} ${W().CH16}`];
  const labels = visibleAll(scope, (x) => x.type === 'label' || x.props.id !== undefined);
  for (const c of visibleAll(scope, isField)) {
    if (c.props.type === 'radio') continue;
    const id = c.props.id;
    const byFor = id ? visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0] : null;
    const around = visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
    const by = c.props['aria-labelledby'];
    const named = by ? labels.find((x) => String(by).split(/\s+/).includes(x.props.id)) : null;
    for (const l of [byFor, around, named]) if (l && want.includes(flat(vtext(l, (x) => isField(x))))) return c;
  }
  return null;
}
/** The label text a field stands under: its label's text, CH16 included when it is there. */
function labelOf(scope, c) {
  const id = c.props.id;
  const l = (id && visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0])
    || visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0]
    || (c.props['aria-labelledby'] && visibleAll(scope, (x) => String(c.props['aria-labelledby']).split(/\s+/).includes(x.props.id))[0]);
  return l ? flat(vtext(l, (x) => isField(x))) : null;
}
/** The Yes and No of a yes-or-no field: a fieldset whose legend is the field's name, holding two radio inputs. */
function radiosOf(scope, field) {
  const set = visibleAll(scope, (x) => x.type === 'fieldset' && visibleAll(x, (y) => y.type === 'legend' && flat(vtext(y)) === field).length > 0)[0];
  if (!set) return null;
  const out = {};
  for (const r of visibleAll(set, (x) => x.type === 'input' && x.props.type === 'radio')) {
    const l = labelOf(set, r) || flat(vtext(visibleAll(set, (x) => x.type === 'label' && contains(x, r))[0] || ''));
    out[l] = r;
  }
  return out;
}
const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => visibleAll(scope, (x) => x.props.role === 'alert')[0] || null;
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const posts = (p) => p.f.calls.filter((c) => c.kind === 'create');
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono')).map((x) => flat(vtext(x)));

async function key(p, node, k, what) {
  assert(node, `${what}: not on the page`);
  const target = { value: node.props.value };
  const e = { key: k, code: k, keyCode: k === 'Enter' ? 13 : 27, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  // The key goes to the node, then up through each ancestor that listens, as it bubbles in a browser.
  let stopped = false;
  e.stopPropagation = () => { stopped = true; };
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
async function choose(p, radio, what) {
  assert(radio && typeof radio.props.onChange === 'function', `${what}: the radio button takes a choice (onChange)`);
  const target = { checked: true, value: radio.props.value };
  try { await radio.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
/** Open the form, as the owner presses "New element". */
async function openForm(p) {
  const b = buttonNamed(tableCard(p.env.tree) || p.env.tree, W().CH1);
  assert(b, `the Elements card's head holds "${W().CH1}" (CH1) for ${show(p.status)}`);
  await press(p, b, `"${W().CH1}"`);
  const form = formOf(p.env.tree);
  assert(form, `pressing "${W().CH1}" opens a form in place (${ADR} Decision 2; guide, "The edit form")`);
  return form;
}
async function typeIn(p, label, value) {
  const c = fieldNamed(formOf(p.env.tree), label);
  assert(c, `the form has an input labelled "${label}"`);
  return type(p, c, value);
}
/** Fill the form: a name, Beagle from the chooser, a weight, and Yes. */
async function fillDog(p, name = 'Big Rover') {
  await typeIn(p, W().X127[0], name);
  const b = fieldNamed(formOf(p.env.tree), 'breed');
  await press(p, b, 'breed\'s chooser button');
  const beagle = buttonsIn(p.env.tree).find((x) => flat(vtext(x)).startsWith('Beagle'));
  await press(p, beagle, 'the chooser\'s row Beagle');
  await typeIn(p, 'weight', '30');
  const r = radiosOf(formOf(p.env.tree), 'goodBoy');
  await choose(p, r && r[W().X118[0]], 'goodBoy\'s Yes');
}
const makeButton = (p, name) => buttonNamed(formOf(p.env.tree), fill(W().CH26[0], { name }));

// ── the name is taken: the lookups the fake graph answers ────────────────────────────────────────────────────────

const OTHER = `9a410c3d${'0'.repeat(56)}`;
const K_DOG_BUDDY = '0a1b2c3d-0000-4000-8000-000000000001';
const K_PET_BUDDY = '5e6f7a8b-0000-4000-8000-000000000002';
const K_SPOT = 'aa11bb22-0000-4000-8000-000000000003';
const K_BOLT = 'cc33dd44-0000-4000-8000-000000000004';
const C_DOG = { tapestryKey: 'tk-dog', name: 'dog' };
const C_PET = { tapestryKey: 'tk-pet', name: 'pet' };
const found = (k, name, o = {}) => ({
  tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: !o.author || o.author === AUTHOR,
  kind: o.kind || 'word', concepts: o.concepts || [], inConcept: !!(o.concepts || []).some((c) => c.tapestryKey === 'tk-dog'),
});
const cleanName = (s) => String(s || '').trim().replace(/\s+/g, ' ');
/**
 * What graph lookup-name finds, by the name lowercased:
 *   buddy  two words, as the NameTaken drawing has them: another author's Buddy in dog, and the owner's in pet
 *   rover  taken: dog's own Rover, the repeat (CH42)
 *   spot   one node outside every concept, another author's
 *   bolt   one word, the owner's, in pet
 *   max    52 words in pet, 50 of them on the page
 * Any other name: no match.
 */
function lookupsOf() {
  const dogBuddy = found(K_DOG_BUDDY, 'Buddy', { author: OTHER, concepts: [C_DOG] });
  const petBuddy = found(K_PET_BUDDY, 'Buddy', { concepts: [C_PET] });
  const rover = found('tk-rover', 'Rover', { concepts: [C_DOG] });
  const max = Array.from({ length: 50 }, (_, i) => found(`ee000000-0000-4000-8000-${String(i).padStart(12, '0')}`, 'Max', { concepts: [C_PET] }));
  return {
    buddy: { total: 2, matches: [petBuddy, dogBuddy], repeat: null },
    rover: { total: 1, matches: [rover], repeat: rover },
    spot: { total: 1, matches: [found(K_SPOT, 'Spot', { author: OTHER, kind: 'outside' })], repeat: null },
    bolt: { total: 1, matches: [found(K_BOLT, 'Bolt', { concepts: [C_PET] })], repeat: null },
    max: { total: 52, matches: max, repeat: null },
  };
}
function lookupAnswer(G, call) {
  const name = cleanName(call.query.get('name'));
  const f = G.lookups[name.toLowerCase()] || { total: 0, matches: [], repeat: null };
  return ok({ pov: POV, name, concept: call.query.get('concept'), wordKey: 'tk-word', total: f.total, matches: f.matches, repeat: f.repeat, cursor: null });
}
/** add-to-concept's answer: the fake puts the node in dog's elements, so the table's next read has it. */
function addedAnswer(G, call, outcome = 'added') {
  const key = call.body && call.body.node;
  const all = Object.values(G.lookups).flatMap((f) => f.matches);
  const n = all.find((m) => m.tapestryKey === key) || found(key, 'Unknown');
  const dog = G.concepts.get('tk-dog');
  if (outcome === 'added' && !dog.elements.some((e) => e.tapestryKey === key)) dog.elements.push({ tapestryKey: key, name: n.name, address: n.address, author: n.author, own: n.own, sets: [dog.superset] });
  G.adds += 1;
  return ok({
    outcome, node: { tapestryKey: key, name: n.name, address: n.address, author: n.author, own: n.own }, concept: 'tk-dog', set: null, kept: 'beside',
    concepts: [], tolerated: [], differs: [], copies: [], skipped: [], letterOutOfDate: false, cacheOutOfDate: false,
    change: outcome === 'added' ? { id: `tk-change-add-${G.adds}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph add-to-concept', changes: [] } : null,
  });
}
const alreadyElement = (G, call) => addedAnswer(G, call, 'already-element');

// ── the name is taken: reading the box ───────────────────────────────────────────────────────────────────────────

/** LOOKUP_PAUSE (300 ms, CL11) and a margin: the time after the last keystroke by which the lookup has gone. */
const PAUSE_MS = 380;
async function pause(p, ms = PAUSE_MS) { await new Promise((r) => setTimeout(r, ms)); await calm(p); return p.env.tree; }
const nameInput = (p) => fieldNamed(formOf(p.env.tree), W().X127[0]);
const typeName = (p, v) => typeIn(p, W().X127[0], v);
async function blur(p, input) {
  assert(input && typeof input.props.onBlur === 'function', `Name takes leaving it (onBlur): the Explorer looks when the reader leaves Name (${ADR5} Decision 2)`);
  const target = { value: input.props.value };
  try { await input.props.onBlur({ target, currentTarget: target, relatedTarget: null, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
const lookups = (p) => reads(p, 'lookup');
const adds = (p) => p.f.calls.filter((c) => c.kind === 'add');
/** The elements Name's aria-describedby names. */
function describedBy(tree, el) {
  const ids = String((el && el.props['aria-describedby']) || '').split(/\s+/).filter(Boolean);
  return ids.map((id) => all(tree, (x) => !!x && typeof x === 'object' && !!x.props && x.props.id === id)[0]).filter(Boolean);
}
/** The box: the element Name's aria-describedby names that holds `first`. */
function boxOf(p, first) {
  const name = nameInput(p);
  return describedBy(p.env.tree, name).find((x) => flat(vtext(x)).includes(first)) || null;
}
/** Every box-like thing a reader could see: any visible text holding a first line of CH38 or CH42. */
function anyBoxText(tree) {
  const w = W();
  const heads = [w.CH38many.split('{n}')[0], w.CH38one.split('{word}')[0], plain(w.CH42).split('{name}')[0]];
  return heads.some((h) => flat(vtext(tree)).includes(h.trim()));
}
/** The controls of the box, in order: each { node, text, isLink, line } where line is the text its aria-describedby names. */
function controlsOf(tree, box) {
  return visibleAll(box, (x) => isButton(x) || isLink(x)).map((c) => {
    const lineEl = describedBy(tree, c)[0] || null;
    return { node: c, text: flat(vtext(c)), isLink: isLink(c) && !isButton(c), line: lineEl ? flat(vtext(lineEl)) : null, lineEl };
  });
}
const FRAME = '{kind} · made by {who} · {key}';
const cut8 = (s) => `${s.slice(0, 8)}…`;
const rowLine = (kind, who, key) => fill(FRAME, { kind, who, key: cut8(key) });
/** The form's status regions' words at each render, so a test can see that the box's first line was announced. */
function formStatuses(tree) {
  const f = formOf(tree);
  return f ? visibleAll(f, (x) => x.props.role === 'status').map((x) => flat(text(x))) : null;
}
/** Whether `line` first stood in a status region of the form at a render right after one where the form held an empty one. */
function announced(p, line) {
  const i = p.formStatuses.findIndex((s) => s && s.includes(line));
  return i > 0 && Array.isArray(p.formStatuses[i - 1]) && p.formStatuses[i - 1].includes('');
}
/** The buttons in the form that stand outside the box. */
const buttonsOutside = (p, box) => buttonsIn(formOf(p.env.tree)).filter((b) => !contains(box, b));

// ── NT1 to NT3: when the Explorer looks, and the box ─────────────────────────────────────────────────────────────

test('NT1: the Explorer looks once the reader stops typing for a moment, or leaves Name, with lookup-name from everyone\'s point of view; no match leaves the form as story 4 has it', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    await typeName(p, 'B');
    await typeName(p, 'Bu');
    await typeName(p, 'Buddy');
    assert(lookups(p).length === 0, `NT1: nothing is looked up while the reader types (${ADR5} Decision 2, LOOKUP_PAUSE); got ${show(lookups(p).map((c) => c.url))}`);
    await pause(p);
    const l = lookups(p);
    assert(l.length === 1, `NT1: one lookup once the reader stops typing, for the last name only; got ${show(l.map((c) => c.url))}`);
    assert(sameQuery(l[0], { name: 'Buddy', concept: 'tk-dog', pov: 'everyone', limit: '50' }), `NT1: lookup-name reads { name, concept, pov: everyone, limit: 50 } (owner's decision: everyone's point of view, as every Explorer page reads); got ${show(queryOf(l[0]))}`);
    await typeName(p, 'Rex');
    await blur(p, nameInput(p));
    const rex = lookups(p).filter((c) => c.query.get('name') === 'Rex');
    assert(rex.length === 1, `NT1: leaving Name looks at once, before the pause; got ${show(lookups(p).map((c) => c.query.get('name')))}`);
    await pause(p);
    assert(lookups(p).filter((c) => c.query.get('name') === 'Rex').length === 1, 'NT1: and leaving Name cleared the pause, so Rex is looked up once');
    // Rex has no match: no box, and the form as story 4 has it.
    assert(!anyBoxText(p.env.tree), 'NT1: a name with no match shows no box');
    const form = formOf(p.env.tree);
    assert(hasText(form, plain(fill(w.CH17[0], { slug: 'rex' }))), 'NT1: the slug line shows, as story 4 has it');
    assert(fieldNamed(form, 'breed') && fieldNamed(form, 'weight'), 'NT1: the fields show, as story 4 has it');
    assert(makeButton(p, 'Rex'), `NT1: the filled button "${fill(w.CH26[0], { name: 'Rex' })}" shows, as story 4 has it`);
  });
});

test('NT2: matches show a box under Name, named by its aria-describedby: CH38 announced, one row for each, the one in this concept first with "Open this {name}", the other with "Add this {name} to {concept}"', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    await typeName(p, 'Buddy');
    const focusedBefore = p.focused.length;
    await pause(p);
    const first = fill(w.CH38many, { n: 2, words: 'words', name: 'Buddy' });
    const box = boxOf(p, first);
    assert(box, `NT2: Name's aria-describedby names a box whose first line reads "${first}" (CH38, story AC2); Name's aria-describedby is ${show(nameInput(p) && nameInput(p).props['aria-describedby'])}`);
    const form = formOf(p.env.tree);
    const order = all(form, () => true);
    assert(contains(form, box) && order.indexOf(nameInput(p)) < order.indexOf(box), 'NT2: the box stands in the form, under Name');
    const status = visibleAll(form, (x) => x.props.role === 'status' && flat(text(x)) === first)[0];
    assert(status, `NT2: the first line stands in a role="status" region, so a screen reader hears it when it appears (${ADR5} Decision 4)`);
    assert(announced(p, first), `NT2: that region stood empty in the form before the line came, as the toast's does, so the line is announced; the form's status regions read ${show(p.formStatuses.filter(Boolean).slice(-4))}`);
    assert(p.focused.length === focusedBefore, `NT2: focus stays in Name when the box appears; got focus() on ${show(p.focused.slice(focusedBefore).map((x) => x.type))}`);
    const cs = controlsOf(p.env.tree, box);
    const texts = cs.map((c) => c.text);
    const open = fill(w.CH39, { name: 'Buddy' });
    const addTo = fill(w.CH40, { name: 'Buddy', concept: 'dog' });
    assert(texts[0] === open && texts[1] === addTo, `NT2: the rows' controls, in order: "${open}" (CH39) for dog's Buddy, then "${addTo}" (CH40) for pet's; got ${show(texts)}`);
    assert(cs[0].isLink && /\/explorer\/node\/0a1b2c3d-0000-4000-8000-000000000001(\/|\?|$)/.test(cs[0].node.props.href), `NT2: "${open}" is a link that opens that node; got ${show(cs[0].node.props.href)}`);
    assert(cs[1].node.type === 'button' && cs[1].node.props['data-ds'] !== 'Button', 'NT2: "Add this Buddy to dog" is a text control, not the filled Button');
    const dogLine = rowLine(plain(fill(w.K5, { concept: 'dog' })), cut8(OTHER), K_DOG_BUDDY);
    const petLine = rowLine(plain(fill(w.K5, { concept: 'pet' })), 'you', K_PET_BUDDY);
    assert(cs[0].line === dogLine && cs[1].line === petLine, `NT2: each control's aria-describedby names its row's line, "${dogLine}" and "${petLine}" (the kind, who made it, the key cut to 8), so two like controls are told apart; got ${show([cs[0].line, cs[1].line])}`);
    assert(bolds(cs[0].lineEl).includes('dog'), 'NT2: the concept in a row\'s line is bold (K5)');
    // The drawing sets the author cut to 8 and the key in the type class mono (review 1, non-blocking 2).
    const monoIn = (el) => visibleAll(el, (x) => String(x.props.className || '').split(/\s+/).includes('mono')).map((x) => flat(vtext(x)));
    const monos = [monoIn(cs[0].lineEl), monoIn(cs[1].lineEl)];
    assert(show(monos) === show([[cut8(OTHER), cut8(K_DOG_BUDDY)], [cut8(K_PET_BUDDY)]]), `NT2: in a row's line the author and the key are mono, "you" is not, as the NameTaken drawing has them; got ${show(monos)}`);
    assert(visibleAll(box, (x) => flat(vtext(x)) === 'Buddy').length >= 2, 'NT2: each row shows the node\'s name above its line');
  });
});

test('NT3: CH38\'s form for one match says "word" or "node"; past the page\'s rows the box says how many more (X82)', async () => {
  const w = W();
  for (const [name, word] of [['Spot', 'node'], ['Bolt', 'word']]) {
    await withPage({}, async (p) => {
      await openForm(p);
      await typeName(p, name);
      await pause(p);
      const first = fill(w.CH38one, { word, name });
      assert(boxOf(p, first), `NT3: one ${word}: the box reads "${first}" (CH38, one)`);
    });
  }
  await withPage({}, async (p) => {
    await openForm(p);
    await typeName(p, 'Max');
    await pause(p);
    const box = boxOf(p, fill(w.CH38many, { n: 52, words: 'words', name: 'Max' }));
    assert(box, 'NT3: 52 matches: CH38 counts all 52');
    assert(hasText(box, fill(w.X82, { n: 2 })), `NT3: after the 50 rows, "${fill(w.X82, { n: 2 })}" (X82; ${ADR5} Decision 3, more)`);
  });
});

// ── NT4: the third choice ────────────────────────────────────────────────────────────────────────────────────────

test('NT4: "A new {name}" is the last row; until chosen, the slug line, the fields and the filled button are hidden and only Cancel shows; choosing shows them, pressing again hides them', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    await typeName(p, 'Buddy');
    await pause(p);
    const first = fill(w.CH38many, { n: 2, words: 'words', name: 'Buddy' });
    let box = boxOf(p, first);
    assert(box, 'NT4: the box shows');
    const make = fill(w.CH41[2], { name: 'Buddy' });
    const making = fill(w.CH41[3], { name: 'Buddy' });
    let cs = controlsOf(p.env.tree, box);
    const last = cs[cs.length - 1];
    assert(last && last.text === make && last.node.type === 'button', `NT4: the box's last control is "${make}" (CH41); got ${show(cs.map((c) => c.text))}`);
    assert(hasText(box, fill(w.CH41[0], { name: 'Buddy' })), `NT4: its row reads "${fill(w.CH41[0], { name: 'Buddy' })}"`);
    const newLine = plain(fill(w.CH41[1], { concept: 'dog' }));
    const lineEl = visibleAll(box, (x) => flat(vtext(x)) === newLine).pop();
    assert(lineEl && bolds(lineEl).includes('dog'), `NT4: over "${newLine}", dog in bold (CH41)`);
    assert(String(last.node.props['aria-expanded']) === 'false', `NT4: the control is a toggle, aria-expanded false until chosen; got ${show(last.node.props['aria-expanded'])}`);
    const controls = last.node.props['aria-controls'];
    const region = controls && all(p.env.tree, (x) => !!x && typeof x === 'object' && !!x.props && x.props.id === controls)[0];
    assert(region, `NT4: aria-controls names the region of the slug line, the fields and the filled button, which stays in the page while hidden; got ${show(controls)}`);
    let form = formOf(p.env.tree);
    assert(!hasText(form, plain(fill(w.CH17[0], { slug: 'buddy' }))), 'NT4: until chosen, the slug line is hidden');
    assert(!fieldNamed(form, 'breed') && !fieldNamed(form, 'weight'), 'NT4: until chosen, the fields are hidden');
    assert(!makeButton(p, 'Buddy'), `NT4: until chosen, the filled button "${fill(w.CH26[0], { name: 'Buddy' })}" is hidden`);
    const outside = buttonsOutside(p, box).map((b) => flat(vtext(b)));
    assert(show(outside) === show([w.CH27]), `NT4: only "${w.CH27}" shows under the box; got ${show(outside)}`);
    await key(p, nameInput(p), 'Enter', 'Name');
    assert(posts(p).length === 0 && adds(p).length === 0, 'NT4: Enter in Name sends nothing while the box stands and "new" is not chosen');
    // Choose it.
    await press(p, last.node, `"${make}"`);
    box = boxOf(p, first);
    cs = controlsOf(p.env.tree, box);
    const chosen = cs[cs.length - 1];
    assert(chosen && chosen.text === making && String(chosen.node.props['aria-expanded']) === 'true', `NT4: once chosen the control reads "${making}" (CH41) with aria-expanded true; got ${show(chosen && { text: chosen.text, expanded: chosen.node.props['aria-expanded'] })}`);
    form = formOf(p.env.tree);
    assert(hasText(form, plain(fill(w.CH17[0], { slug: 'buddy' }))) && fieldNamed(form, 'breed') && makeButton(p, 'Buddy'), 'NT4: choosing shows the slug line, the fields and the filled button "Make Buddy"');
    // Press again: hidden again.
    await press(p, chosen.node, `"${making}"`);
    form = formOf(p.env.tree);
    assert(!fieldNamed(form, 'breed') && !makeButton(p, 'Buddy'), 'NT4: pressing it again hides them');
    // From there, making the element is story 4's.
    await press(p, controlsOf(p.env.tree, boxOf(p, first)).pop().node, `"${make}"`);
    await fillDog(p, 'Buddy');
    await press(p, makeButton(p, 'Buddy'), '"Make Buddy"');
    const sent = posts(p);
    assert(sent.length === 1 && sent[0].body && sent[0].body.name === 'Buddy' && sent[0].body.concept === 'tk-dog', `NT4: "Make Buddy" sends create-element as story 4 does; got ${show(sent.map((c) => c.body))}`);
    assert(toastOf(p.env.tree), 'NT4: and its toast shows');
  });
});

// ── NT5 and NT6: adding a node from another concept ──────────────────────────────────────────────────────────────

/** Open the form, type Buddy, wait for the box, and press "Add this Buddy to dog". */
async function addBuddy(p) {
  const w = W();
  await openForm(p);
  await typeName(p, 'Buddy');
  await pause(p);
  const box = boxOf(p, fill(w.CH38many, { n: 2, words: 'words', name: 'Buddy' }));
  assert(box, 'the box shows for Buddy');
  const addTo = controlsOf(p.env.tree, box).find((c) => c.text === fill(w.CH40, { name: 'Buddy', concept: 'dog' }));
  assert(addTo, '"Add this Buddy to dog" stands in the box');
  await press(p, addTo.node, '"Add this Buddy to dog"');
  return p.env.tree;
}
const addControl = (p) => {
  const w = W();
  const box = boxOf(p, fill(w.CH38many, { n: 2, words: 'words', name: 'Buddy' }));
  return box ? (controlsOf(p.env.tree, box).find((c) => c.text === fill(w.CH40, { name: 'Buddy', concept: 'dog' })) || {}).node : null;
};

test('NT5: "Add this {name} to {concept}" sends add-to-concept; on added the form closes, the table reads again with the node, and the toast reads CH72; on already-element, CH37', async () => {
  const held = hold();
  await withPage({ answers: { add: held } }, async (p) => {
    await addBuddy(p);
    const sent = adds(p);
    assert(sent.length === 1, `NT5: one POST to add-to-concept; got ${sent.length}`);
    assert(/^application\/json/.test(String(sent[0].type)), `NT5: Content-Type application/json; got ${show(sent[0].type)}`);
    assert(show(sent[0].body) === show({ node: K_PET_BUDDY, concept: 'tk-dog' }), `NT5: the body is { node, concept }, no fields until an add is refused for them (${ADR5} Decision 6); got ${show(sent[0].body)}`);
    const form = formOf(p.env.tree);
    const live = visibleAll(form, (x) => ['input', 'textarea', 'button'].includes(x.type)).filter((x) => !isOff(x)).map((x) => flat(vtext(x)) || x.props.id || x.type);
    assert(live.length === 0, `NT5: while it sends, every control of the form and the box is disabled; still usable: ${show(live)}`);
    held.release(null);
    await calm(p);
  });
  await withPage({}, async (p) => {
    const w = W();
    const before = reads(p, 'elements').length;
    await addBuddy(p);
    assert(!formOf(p.env.tree), 'NT5: on added the form closes');
    assert(reads(p, 'elements').length > before, 'NT5: the Elements table reads the graph again');
    assert(linksIn(tableCard(p.env.tree)).some((a) => flat(vtext(a)) === 'Buddy'), 'NT5: and shows the node\'s row');
    assert(lastFocus(p) && flat(vtext(lastFocus(p))) === w.CH1, `NT5: focus returns to "${w.CH1}"`);
    const t = toastOf(p.env.tree);
    const want = plain(fill(w.CH72, { name: 'Buddy', concept: 'dog' }));
    assert(t && flat(vtext(t)).startsWith(want), `NT5: the toast reads "${want}" (CH72); got ${show(t && flat(vtext(t)))}`);
    assert(bolds(t).includes(boldParts(w.CH72)[0]) && bolds(t).includes('dog'), `NT5: "${boldParts(w.CH72)[0]}" and dog are bold; got ${show(bolds(t))}`);
    const openLink = linkNamed(t, fill(w.CH36, { name: 'Buddy' }));
    assert(openLink && /\/explorer\/node\/5e6f7a8b-0000-4000-8000-000000000002(\/|\?|$)/.test(openLink.props.href), `NT5: "${fill(w.CH36, { name: 'Buddy' })}" (CH36) opens the node; got ${show(openLink && openLink.props.href)}`);
    const change = linkNamed(t, w.CH34);
    assert(change && /\/explorer\/node\/tk-change-add-1(\/|\?|$)/.test(change.props.href), `NT5: "${w.CH34}" (CH34) opens the change entry; got ${show(change && change.props.href)}`);
    const close = buttonsIn(t).find((b) => flat(vtext(b)) === w.CH64[0]);
    assert(close && close.props['aria-label'] === fill(w.CH64[1], { name: 'Buddy' }), `NT5: "${w.CH64[0]}" with CH64's accessible name; got ${show(close && close.props['aria-label'])}`);
  });
  const G = makeGraph();
  await withPage({ graph: G, answers: { add: (call) => alreadyElement(G, call) } }, async (p) => {
    const w = W();
    const before = reads(p, 'elements').length;
    await addBuddy(p);
    const t = toastOf(p.env.tree);
    assert(t && flat(vtext(t)).startsWith(fill(w.CH37, { name: 'Buddy' })), `NT5: already-element: the toast reads "${fill(w.CH37, { name: 'Buddy' })}" (CH37); got ${show(t && flat(vtext(t)))}`);
    assert(!formOf(p.env.tree), 'NT5: already-element: the form closes, as on added');
    assert(reads(p, 'elements').length > before, 'NT5: already-element: the Elements table reads the graph again, as on added (story AC4, "the same"; review 1, non-blocking 3)');
  });
});

test('NT6: an add refused for its fields shows them with CH73 in the panel, a name or slug problem in the panel, and sends the fields on the next press; other refusals by story 4\'s rules', async () => {
  const w = W();
  const two = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [
    problem('type', 'dog.weight', { type: 'number' }),
    problem('type', 'dog.name', { type: 'string' }),
  ] });
  await withPage({ answers: { add: [two, null] } }, async (p) => {
    await addBuddy(p);
    const form = formOf(p.env.tree);
    assert(form, 'NT6: the form stays open');
    const weight = fieldNamed(form, 'weight');
    assert(weight, `NT6: the fields show for the refused add (${ADR5} Decision 6, addFor)`);
    const a = alertOf(form);
    const many = plain(fill(w.CH73[0], { n: 2, concept: 'dog', name: 'Buddy' }));
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(many), `NT6: the panel reads "${w.CH43}" (CH43) and "${many}" (CH73); got ${show(a && flat(vtext(a)))}`);
    assert(String(weight.props['aria-invalid']) === 'true', 'NT6: weight carries aria-invalid, its line under it');
    const line = visibleAll(form, (x) => x.props.id && String(weight.props['aria-describedby'] || '').split(/\s+/).includes(x.props.id))[0];
    assert(line && flat(vtext(line)).includes('the JSON Schema of the concept dog requires a number here.'), `NT6: weight's line, by story 4's rule; got ${show(line && flat(vtext(line)))}`);
    assert(flat(vtext(a)).includes('the JSON Schema of the concept dog requires text here.'), `NT6: the problem at dog.name belongs to the node being added, so it stands in the panel; got ${show(flat(vtext(a)))}`);
    assert(String(nameInput(p).props['aria-invalid']) !== 'true', 'NT6: Name is not marked: the name problem is not the Name input\'s');
    assert(lastFocus(p) && lastFocus(p).props.id === weight.props.id, `NT6: focus goes to the first input with a problem, weight; got ${show(lastFocus(p) && lastFocus(p).props.id)}`);
    assert(!hasText(p.env.tree, 'Save anyway'), 'NT6: no "Save anyway" on an add (out of scope)');
    await typeIn(p, 'weight', '30');
    await press(p, addControl(p), '"Add this Buddy to dog", again');
    const sent = adds(p);
    assert(sent.length === 2 && show(sent[1].body) === show({ node: K_PET_BUDDY, concept: 'tk-dog', fields: { weight: 30 } }), `NT6: pressing it again sends the add with the fields given; got ${show(sent.map((c) => c.body))}`);
    assert(toastOf(p.env.tree) && !formOf(p.env.tree), 'NT6: and on added the form closes with the toast');
  });
  const one = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [problem('format', 'dog.born', { format: 'date' })] });
  await withPage({ answers: { add: one } }, async (p) => {
    await addBuddy(p);
    const a = alertOf(formOf(p.env.tree));
    const want = plain(fill(w.CH73[1], { concept: 'dog', name: 'Buddy' }));
    assert(a && flat(vtext(a)).includes(want), `NT6: one field reads "${want}" (CH73, one field); got ${show(a && flat(vtext(a)))}`);
  });
  await withPage({ answers: { add: refused(409, 'name-in-use') } }, async (p) => {
    await addBuddy(p);
    const a = alertOf(formOf(p.env.tree));
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(w.CH54) && buttonsIn(a).some((b) => flat(vtext(b)) === w.CH53[0]), `NT6: name-in-use reads CH43, CH54 and "${w.CH53[0]}" (CH53), by story 4's rules; got ${show(a && flat(vtext(a)))}`);
    assert(!flat(vtext(p.env.tree)).includes(SECRET), 'NT6: none of the operation\'s own words reach the page');
  });
  await withPage({ answers: { add: [R500, null] } }, async (p) => {
    await addBuddy(p);
    const a = alertOf(formOf(p.env.tree));
    assert(a && hasText(a, w.CH506) && flat(vtext(a)).includes(w.CH52), `NT6: an add with no clear answer reads CH506 over CH52; got ${show(a && flat(vtext(a)))}`);
    assert(!buttonNamed(a, w.X33[0]), `NT6: no "${w.X33[0]}" (X33)`);
    const reloadBtn = buttonNamed(a, w.CH507);
    assert(reloadBtn, `NT6: with "${w.CH507}" (CH507)`);
    let reloads = 0;
    const prevReload = global.window.location.reload;
    global.window.location.reload = () => { reloads += 1; };
    try {
      await press(p, reloadBtn, `"${w.CH507}"`);
    } finally {
      global.window.location.reload = prevReload;
    }
    assert(reloads === 1 && adds(p).length === 1, `NT6: "${w.CH507}" reloads with no second add; reloads=${reloads} adds=${adds(p).length}`);
  });
});

// ── NT7: already made, by you ────────────────────────────────────────────────────────────────────────────────────

test('NT7: when the instance\'s own element of this concept has the name, the box reads CH42, its row offers "Open this {name}", and there is no third choice', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    await typeName(p, 'Rover');
    await pause(p);
    const ch42 = plain(fill(w.CH42, { name: 'Rover', concept: 'dog' }));
    const box = boxOf(p, ch42);
    assert(box, `NT7: the box reads "${ch42}" (CH42)`);
    const head = visibleAll(box, (x) => flat(vtext(x)) === ch42).pop();
    assert(head && bolds(head).includes('dog'), 'NT7: dog is bold in CH42');
    const cs = controlsOf(p.env.tree, box);
    assert(cs.length === 1 && cs[0].text === fill(w.CH39, { name: 'Rover' }) && cs[0].isLink && /\/explorer\/node\/tk-rover(\/|\?|$)/.test(cs[0].node.props.href), `NT7: the one row offers "${fill(w.CH39, { name: 'Rover' })}", opening tk-rover; got ${show(cs.map((c) => [c.text, c.node.props.href]))}`);
    assert(!hasText(box, fill(w.CH41[0], { name: 'Rover' })) && !cs.some((c) => c.text === fill(w.CH41[2], { name: 'Rover' })), 'NT7: no "A new Rover" row and no "Make a new Rover"');
    assert(!makeButton(p, 'Rover') && !fieldNamed(formOf(p.env.tree), 'breed'), 'NT7: no filled button and no fields');
    await key(p, nameInput(p), 'Enter', 'Name');
    assert(posts(p).length === 0, 'NT7: Enter in Name sends nothing: nothing can send create-element for that name');
  });
});

// ── NT8 and NT9: stale answers, failures, and the submit guard ───────────────────────────────────────────────────

test('NT8: a new name withdraws the box at once, an older lookup\'s answer is dropped, a failed lookup shows no box, and a 401 goes to the gate', async () => {
  const w = W();
  await withPage({}, async (p) => {
    await openForm(p);
    await typeName(p, 'Buddy');
    await pause(p);
    assert(boxOf(p, fill(w.CH38many, { n: 2, words: 'words', name: 'Buddy' })), 'NT8: the box shows for Buddy');
    await typeName(p, 'Buddys');
    assert(!anyBoxText(p.env.tree), `NT8: typing a different name withdraws the box at once, before the next lookup (${ADR5} Decision 2)`);
    assert(makeButton(p, 'Buddys') && fieldNamed(formOf(p.env.tree), 'breed'), 'NT8: and the form is story 4\'s until the next answer');
  });
  const held = hold();
  await withPage({ answers: { lookup: [held, null] } }, async (p) => {
    await openForm(p);
    await typeName(p, 'Buddy');
    await pause(p);
    await typeName(p, 'Rex');
    await pause(p);
    assert(lookups(p).length === 2, `NT8: two lookups, Buddy's still unanswered; got ${show(lookups(p).map((c) => c.query.get('name')))}`);
    held.release(null);
    await calm(p);
    assert(!anyBoxText(p.env.tree), 'NT8: Buddy\'s answer, arriving after Rex was typed, is dropped: no box');
    assert(makeButton(p, 'Rex'), 'NT8: the form stays story 4\'s for Rex');
  });
  for (const failure of [R500, THROW]) {
    await withPage({ answers: { lookup: failure } }, async (p) => {
      await openForm(p);
      await typeName(p, 'Buddy');
      await pause(p);
      assert(lookups(p).length === 1 && !anyBoxText(p.env.tree) && makeButton(p, 'Buddy'), `NT8 (${failure === THROW ? 'no answer' : '500'}): a failed lookup shows no box, and the form stays story 4's`);
    });
  }
  await withPage({ answers: { lookup: R401 } }, async (p) => {
    await openForm(p);
    await typeName(p, 'Buddy');
    await pause(p);
    assert(p.status.includes(401), `NT8: a 401 on the lookup goes to the gate through onReadStatus; got ${show(p.status)}`);
  });
});

test('NT9: a make sent before an answer for the name looks first: matches show the box and send nothing; no match, or a failed lookup, sends create-element as story 4 does', async () => {
  const w = W();
  await withPage({}, async (p) => {
    await openForm(p);
    await typeName(p, 'Buddy');
    await key(p, nameInput(p), 'Enter', 'Name');
    assert(lookups(p).length === 1, `NT9: Enter before the pause looks the name up at once (${ADR5} Decision 5); got ${lookups(p).length}`);
    assert(posts(p).length === 0, 'NT9: Buddy has matches, so nothing is sent');
    assert(boxOf(p, fill(w.CH38many, { n: 2, words: 'words', name: 'Buddy' })), 'NT9: and the box shows');
  });
  for (const [what, answers] of [['no match', {}], ['a failed lookup', { lookup: R500 }]]) {
    await withPage({ answers }, async (p) => {
      await openForm(p);
      await fillDog(p, 'Rex');
      await press(p, makeButton(p, 'Rex'), '"Make Rex"');
      assert(lookups(p).length >= 1, `NT9 (${what}): pressing "Make Rex" before the pause looks first`);
      const first = p.f.calls.findIndex((c) => c.kind === 'lookup');
      const made = p.f.calls.findIndex((c) => c.kind === 'create');
      assert(made > first && posts(p).length === 1 && posts(p)[0].body.name === 'Rex', `NT9 (${what}): then sends create-element, as story 4 does; got ${show(p.f.calls.map((c) => c.kind))}`);
    });
  }
  // Name stays editable while the guard's lookup runs. A name changed to another during that wait has not been looked
  // up, so nothing is sent for the old name or the new; the new name's own lookup follows (review 1, non-blocking 4).
  const held = hold();
  await withPage({ answers: { lookup: [held, null] } }, async (p) => {
    await openForm(p);
    await fillDog(p, 'Rex');
    const pressing = press(p, makeButton(p, 'Rex'), '"Make Rex"');
    await calm(p);
    assert(lookups(p).length === 1, `NT9 (changed during the wait): "Make Rex" looks Rex up first; got ${show(lookups(p).map((c) => c.query.get('name')))}`);
    await typeName(p, 'Rexa');
    held.release(null);
    await pressing;
    await calm(p);
    await calm(p);
    assert(posts(p).length === 0, `NT9 (changed during the wait): Rex's answer came after the name became Rexa, so nothing is sent, not Rex and not an unlooked-up Rexa; got ${show(posts(p).map((c) => c.body && c.body.name))}`);
    await pause(p);
    assert(lookups(p).some((c) => c.query.get('name') === 'Rexa'), 'NT9 (changed during the wait): Rexa is looked up in its turn');
    await press(p, makeButton(p, 'Rexa'), '"Make Rexa"');
    assert(posts(p).length === 1 && posts(p)[0].body.name === 'Rexa', `NT9 (changed during the wait): the next "Make Rexa" sends the name as it stands; got ${show(posts(p).map((c) => c.body && c.body.name))}`);
  });
});

// ── NT10: the files and the rules the guide sets ─────────────────────────────────────────────────────────────────

test('NT10: the box is its own general part, ChangeForm takes submitShown, and explorer.css holds the box\'s rules: a grid, tokens, 44 px controls, the frame, rows stacked at 760 px, no motion, nothing red', () => {
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8');
  const wrong = [];
  for (const f of ['useNameLookup.js', 'NameTaken.jsx']) if (!fs.existsSync(path.join(EXPLORER, f))) wrong.push(`ui/src/pages/explorer/${f} does not exist`);
  if (!wrong.length) {
    const box = src('NameTaken.jsx');
    if (/create-element|add-to-concept|useChange|useNameLookup/.test(box)) wrong.push('NameTaken.jsx knows nothing about elements or sending: the caller passes the model and the handlers, so the new-concept form can reuse it');
    if (!/explorer-text-control/.test(box)) wrong.push('NameTaken.jsx\'s controls are explorer-text-control (44 px, the 2 px focus outline)');
    if (!/explorer-name-taken/.test(box)) wrong.push('NameTaken.jsx uses the .explorer-name-taken classes');
    const boxCss = (src('explorer.css').match(/[^{}]*explorer-name-taken[^{}]*\{[^{}]*\}/g) || []).join('\n');
    if (!/semibold|font-weight:\s*(600|var\(--font-weight-semibold\))/.test(`${box}\n${boxCss}`)) wrong.push('each row\'s name is semibold (story AC2)');
    const hook = src('useNameLookup.js');
    if (!/lookup-name/.test(hook) || !/LOOKUP_PAUSE/.test(hook)) wrong.push('useNameLookup.js reads lookup-name after LOOKUP_PAUSE');
  }
  if (!/submitShown/.test(src('ChangeForm.jsx'))) wrong.push('ChangeForm.jsx takes submitShown (default true, so story 4 is unchanged)');
  const css = src('explorer.css');
  const lines = css.split('\n');
  const rules = [];
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => { if (/explorer-name-taken/.test(sel)) rules.push({ sel: sel.trim(), body }); return m; });
  if (!rules.length) wrong.push('explorer.css has no .explorer-name-taken rule');
  else {
    if (!rules.some((r) => /display:\s*grid/.test(r.body))) wrong.push('a row is a two-column grid (display: grid)');
    if (!rules.some((r) => /--border\b/.test(r.body))) wrong.push('rows have a 1 px rule between them in --border');
    if (!rules.some((r) => /--space-2\b/.test(r.body))) wrong.push('rows have --space-2 above and below');
    if (!rules.some((r) => /(aria-expanded="true"|chosen)/.test(r.sel) && /color:\s*hsl\(var\(--foreground\)\)/.test(r.body))) wrong.push('the chosen "Making a new {name}" takes the body color, hsl(var(--foreground))');
    const allText = rules.map((r) => `${r.sel}{${r.body}}`).join('\n') + lines.filter((l) => /explorer-name-taken/.test(l)).join('\n');
    if (/transition|animation/.test(allText)) wrong.push('the box has no motion');
    if (/destructive|\bred\b|#[0-9a-f]{3,6}\b/i.test(allText)) wrong.push('nothing in the box is red (no --destructive, no colour literal)');
  }
  // Review 1 of story 5: the drawing's values NT10 had not pinned. The box's frame, its first line, the rule above the
  // first row, the chosen control's weight, the row name's type, and rows that stack at 760 px itself.
  if (rules.length) {
    const own = (cls) => rules.filter((r) => r.sel.split(',').some((s) => new RegExp(`\\.${cls}$`).test(s.trim())));
    const box = own('explorer-name-taken').map((r) => r.body).join('\n');
    for (const [what, re] of [
      ['a 1 px --border edge', /border:\s*var\(--line-1\)\s+solid\s+hsl\(var\(--border\)\)/],
      ['--radius-lg', /border-radius:\s*var\(--radius-lg\)/],
      ['padding --space-3 --space-4', /padding:\s*var\(--space-3\)\s+var\(--space-4\)/],
      ['at most 640 px wide', /max-width:\s*640px/],
    ]) if (!re.test(box)) wrong.push(`the box is framed as the NameTaken drawing frames it: ${what} on .explorer-name-taken (story AC6)`);
    if (!/font-weight:\s*(600|var\(--font-weight-semibold\))/.test(own('explorer-name-taken-first').map((r) => r.body).join('\n'))) wrong.push('the box\'s first line is semibold, as the drawing has it');
    if (!/border-top:/.test(own('explorer-name-taken-row').map((r) => r.body).join('\n'))) wrong.push('every row, the first too, has the 1 px rule above it (a border-top on .explorer-name-taken-row itself, not only between rows)');
    if (!rules.some((r) => /(aria-expanded="true"|chosen)/.test(r.sel) && /font-weight:\s*(600|var\(--font-weight-semibold\))/.test(r.body))) wrong.push('the chosen "Making a new {name}" is semibold, as the drawing has it');
  }
  if (fs.existsSync(path.join(EXPLORER, 'NameTaken.jsx'))) {
    const box = src('NameTaken.jsx');
    if (!/body-small explorer-name-taken-name/.test(box) || /"body explorer-name-taken-name/.test(box)) wrong.push('each row\'s name is body-small, as the drawing has it');
    // The first line stands flush with the rows: none of its classes may take padding from a rule elsewhere in
    // explorer.css (review 1 found .explorer-table-card .explorer-status padding it by --space-4).
    const firstClasses = ((box.match(/<p[^>]*explorer-name-taken-first[^>]*>/) || [''])[0].match(/className="([^"]*)"/) || ['', ''])[1].split(/\s+/).filter(Boolean);
    const padded = [];
    css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => {
      if (/padding/.test(body)) for (const c of firstClasses) if (new RegExp(`\\.${c}(?![\\w-])`).test(sel)) padded.push(`${sel.trim()} pads .${c}`);
      return m;
    });
    if (!firstClasses.includes('explorer-name-taken-first')) wrong.push('the box\'s first line is a <p> with the class explorer-name-taken-first');
    if (padded.length) wrong.push(`the box's first line stands flush with the rows, with no padding from another rule: ${padded.join('; ')}`);
  }
  // Story AC6: "At 760 px the rows stack". A max-width rule fires at 760 px when its width is 760 px or more; the
  // Explorer's narrow rules all sit at max-width: 1023px (AA2, B23, forbids a 760 px one). The rule must stack the row.
  const stacks = [];
  css.replace(/@media[^{]*max-width:\s*(\d+)px[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (m, w, inner) => {
    if (Number(w) >= 760 && /\.explorer-name-taken-row\s*\{[^{}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/.test(inner)) stacks.push(Number(w));
    return m;
  });
  if (!stacks.length) wrong.push('explorer.css stacks each row at 760 px (story AC6: "At 760 px the rows stack"): a max-width media rule of 760 px or more, such as the narrow layout\'s 1023px, giving .explorer-name-taken-row one column, so nothing scrolls sideways');
  assert(wrong.length === 0, `NT10 (${ADR5} Decision 4; story AC6): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #5: the name is taken${NL}`);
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
