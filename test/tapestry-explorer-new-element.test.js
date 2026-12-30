'use strict';
/**
 * tapestry-explorer-change #4: make a new element of a concept from its Elements tab, rendered in Node from the outside.
 * The control "New element" (CH1) and who sees it, the form in place (CH15 to CH31), sending create-element, the toast
 * (CH34 to CH37, CH64), the panel for fields that need a change (CH43 to CH45, CH53), the other refusals (CH47, CH52,
 * CH54), and the empty concept's line (CH63).
 *
 * Story: engineering-team/stories/tapestry-explorer-change/4-make-a-new-element.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0004-make-a-new-element-and-the-shared-change-pieces.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/4-make-a-new-element.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-marks.test.js's (the stand-in router, the design system's Button and
 * Card, the window and the tree readers, copied as each page suite copies them), with three changes: the stand-in for
 * ExplorerPage passes { onReadStatus, role } as the outlet context and wraps the outlet in ToastContext.jsx's
 * ToastProvider, as ExplorerPage does (ADR Decisions 1 and 9); each ref's focus() is recorded, so a test reads where focus
 * went; and fetch keeps each request's method, Content-Type and JSON body. fetch answers, by kind:
 *   - 'page'      GET  list-concepts?concept=…      the concept's row
 *   - 'elements'  GET  list-elements of dog or image   the table's rows; dog's grow by each element the fake makes
 *   - 'choices'   GET  list-elements of breed        the chooser's rows: Beagle and Golden Retriever
 *   - 'marks'     GET  check-elements                no JSON Schema node, so the table shows no marks (X110)
 *   - 'describe'  GET  describe-concept              dog's schema.document and properties
 *   - 'create'    POST create-element                created, already-exists or any refusal a test gives
 *
 * dog's JSON Schema requires name, slug and breed. Its fields, in path order: description (text), breed (its values the
 * elements of breed: a chooser), born (a date), weight (a number, examples [30]) and goodBoy (yes or no). So the form
 * shows Name, then breed, then description, born, weight and goodBoy (Decision 3: required first).
 *
 * Words gap the plan pins: the chooser's button reads "Choose a {concept}" ("an" before a vowel) until a choice is made, then
 * the chosen element's name (no words-file row; the wireframe's words, chosen by the owner at the test-design gate).
 *
 *   NE1  who sees the control: the owner and an admin see "New element" in the Elements card's head; any other role sees
 *        no such control, not even a disabled one
 *   NE2  the form: title CH15, Name with CH16, CH17 with the slug as typed, no slug input, one input for each field by
 *        what it holds, CH16 on breed alone, CH28 under born, Yes and No, the chooser's button, "Make {name}" then
 *        Cancel; focus in Name; one describe-concept read
 *   NE3  Cancel closes the form at once, sends nothing, and focus returns to "New element"
 *   NE4  the chooser: CH30's filter, a row for each element with its key cut to 8, CH31 with breed in bold; the filter
 *        narrows; choosing closes it and the button reads the choice; Esc closes it and focus returns to its button
 *   NE5  making: "Making {name}…" with every control of the form disabled; one POST, JSON, { concept, name, fields } with
 *        empty fields left out, the number a number, Yes true and the choice tapestry:<key>
 *   NE6  made: the form closes, the table reads again and shows the new row, focus returns to "New element", and the
 *        toast: role status, "Saved." in bold, CH35, "Open {name}", "See the change" to the change entry, Close with
 *        CH64's accessible name; Close removes it
 *   NE7  the toast stays until Close, the next change, or leaving the page
 *   NE8  already made: CH37 with "Open {name}" opening the element the operation answered
 *   NE9  Enter in a one-line input makes; Enter in the description's text area does not
 *   NE10 fields that need a change: an alert with CH43 and CH44's new-element form with the count, each problem's line
 *        under its input with "Needs a change:" in bold and the guide's rule, aria-invalid and aria-describedby, focus on
 *        the first, no "Save anyway", none of the operation's words; one problem reads CH44one
 *   NE11 a problem with no rule: the guide's fallback line and "Show the technical details", which opens the keyword
 *        and path in mono; a problem with no input stands in the panel
 *   NE12 the other refusals: protected-concept reads CH47 with no "Try again"; a 500 and a failed fetch read CH52 with
 *        "Try again", which sends the same change again; another refusal reads CH54 and CH53 opening its code alone;
 *        a 401 goes to the gate; no page shows the operation's words
 *   NE13 an empty concept: X107 and CH63 with the concept in bold for a writer; X108 as before for any other reader
 *   NE14 the files and their wiring: ExplorerPage passes role and wraps ToastProvider; ConceptPage passes role on;
 *        explorer.css holds the toast, input and chooser rules the guide sets
 *   NE15 a list of a concept's elements (ADR fibercode-v2/0008): required, it is under its label with CH500 to CH502;
 *        each choice goes at the end, twice if chosen twice; "Move up" and "Remove"; sent as a list in that order
 *   NE16 [graph-operations-first-slice #136] a field whose property names a format saves the readable value; NE17 a list too
 *
 * EXPECTED at Test Design: every test fails. NE1 to NE13 at the stand-in's ToastContext.jsx, which does not exist yet
 * (or, past it, at the missing "New element" control); NE14 at the first missing wiring.
 *
 * Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Decisions 2 and 5; its test plan, "Story 4's
 * suite") makes the form look the typed name up with graph lookup-name. This suite's fetch answers that read with no
 * match (kind 'lookup'), so every test here still describes the form as story 4 has it: with no match there is no box,
 * and the submit guard's lookup sends create-element as before. Each page waits out the lookup's pause before the
 * globals are restored, so no lookup's timer fires after them. test/tapestry-explorer-name-taken.test.js tests the box.
 * EXPECTED for story 5: every test here passes, before and after its build.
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
    CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH63: one('CH63'), CH64: words('CH64'), CH500: one('CH500'), CH501: words('CH501'), CH502: words('CH502'), CH506: one('CH506'), CH507: one('CH507'),
    CH44one: ch44.replace('{n} fields do not fit', '1 field does not fit').replace('Under each of those fields is', 'Under that field is').replace('Change the {n} fields', 'Change the field'),
    X33: words('X33'), X76: one('X76'), X107: one('X107'), X108: one('X108'), X118: words('X118'), X127: words('X127'), X177: words('X177'),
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
  return { concepts, made: 0 };
}
const rowOf = (c) => ({ ...nodeOf(c.key, c.name, 39998), description: null, names: c.names, hasSuperset: true, ...(c.atomsOnly ? { atomsOnly: true } : {}) });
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
  // Story 5: graph lookup-name finds no node of the typed name, so the form is story 4's.
  if (call.kind === 'lookup') return ok({ pov: POV, name: q.get('name'), concept: q.get('concept'), wordKey: 'tk-word', total: 0, matches: [], repeat: null, cursor: null });
  return R500;
}

function kindOf(op, q, method) {
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  if (op === 'list-elements') return q.get('concept') === 'tk-breed' ? 'choices' : 'elements';
  if (op === 'create-element' && method === 'POST') return 'create';
  if (op === 'lookup-name' && method === 'GET') return 'lookup';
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
  const p = { status: [], router: makeRouter(o.at || DOG), handlerErrors: [], focused: [] };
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

// ── NE1 to NE4: the control and the form ─────────────────────────────────────────────────────────────────────────

test('NE1: the owner and an admin see "New element" in the Elements card\'s head; any other reader sees no such control', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const card = tableCard(p.env.tree);
      assert(card, 'NE1: dog\'s Elements tab shows its table card');
      const b = buttonNamed(card, W().CH1);
      assert(b && !isOff(b), `NE1 (${role}): the card holds the control "${W().CH1}" (CH1), usable (story AC1)`);
      // The head: the caption (explorer-table-head) and the control share their closest ancestor, which is not the card.
      const caption = visibleAll(card, (x) => hasClass(x, 'explorer-table-head'))[0];
      const pb = caption && pathTo(card, b);
      const pc = caption && pathTo(card, caption);
      let shared = null;
      if (pb && pc) for (let i = 0; i < Math.min(pb.length, pc.length) && pb[i] === pc[i]; i++) shared = pb[i];
      assert(caption && (contains(caption, b) || (shared && shared !== card)), `NE1 (${role}): "${W().CH1}" stands in the card's head row with its caption, not elsewhere in the card (${ADR} Decision 2)`);
      assert(b.type === 'button' && b.props['data-ds'] !== 'Button', `NE1 (${role}): it is a text control, not the design system's filled Button (guide, "Where a change control sits")`);
    });
  }
  for (const role of ['signed-in', 'refused', null]) {
    await withPage({ role }, async (p) => {
      assert(tableCard(p.env.tree), `NE1 (${show(role)}): the table card still shows`);
      const any = all(p.env.tree, (x) => !!x && typeof x === 'object' && !!x.props && flat(text(x)) === W().CH1 && (x.type === 'button' || x.props.role === 'button'));
      assert(any.length === 0, `NE1 (${show(role)}): no "${W().CH1}" at all, not even a disabled one (story AC1)`);
    });
  }
});

test('NE1b [node-reduction-verdict #2, AC3]: on atom and tapestry value, whose elements graph create-atoms alone makes (atomsOnly), the owner sees no "New element", and an empty one doesn\'t say to press it', async () => {
  const G = makeGraph();
  G.concepts.get('tk-dog').atomsOnly = true;
  await withPage({ role: 'owner', graph: G }, async (p) => {
    assert(tableCard(p.env.tree) && flat(text(tableCard(p.env.tree))).includes('Rover'), 'NE1b: guard: its elements show');
    assert(!buttonNamed(p.env.tree, W().CH1), `NE1b: no "${W().CH1}" (ADR node-reduction-verdict/0002 Amendment 2, point 3)`);
  });
  G.concepts.get('tk-dog').elements.length = 0;
  await withPage({ role: 'owner', graph: G }, async (p) => {
    assert(!flat(text(p.env.tree)).includes(W().CH1), `NE1b: with none, nothing says "${W().CH1}"; got ${show(flat(text(tableCard(p.env.tree) || p.env.tree))).slice(0, 300)}`);
  });
});

test('NE2: the form reads CH15, Name with CH16, the slug line, one input for each field by what it holds, Make and Cancel, with focus in Name', async () => {
  await withPage({}, async (p) => {
    const form = await openForm(p);
    const w = W();
    assert(hasText(form, w.CH15[0].replace('{concept}', 'dog')), `NE2: the title reads "${fill(w.CH15[0], { concept: 'dog' })}" (CH15)`);
    const card = tableCard(p.env.tree);
    assert(card && contains(card, form), 'NE2: the form opens inside the Elements card (no modal, no other page)');
    assert(!buttonNamed(card, w.CH1), `NE2: while the form is open, "${w.CH1}" is hidden (${ADR} Decision 2)`);
    const describe = p.f.calls.filter((c) => c.kind === 'describe');
    assert(describe.length === 1 && describe[0].query.get('concept') === 'tk-dog' && describe[0].query.get('pov') === 'everyone', `NE2: one describe-concept read of dog, pov everyone (${ADR} Decision 3); got ${show(describe.map((c) => c.url))}`);
    const nameBox = fieldNamed(form, w.X127[0]);
    assert(nameBox && nameBox.type === 'input', `NE2: an input labelled "${w.X127[0]}"`);
    assert(labelOf(form, nameBox) === `${w.X127[0]} ${w.CH16}`, `NE2: Name says it is required in words: "${w.X127[0]} ${w.CH16}"; got ${show(labelOf(form, nameBox))}`);
    assert(nameBox.props.autoFocus === true || (lastFocus(p) && lastFocus(p).props.id === nameBox.props.id && lastFocus(p).type === 'input'), `NE2: focus goes to Name, the form's first input (autoFocus, or its ref's focus()); got ${show(lastFocus(p) && lastFocus(p).props.id)}`);
    assert(!fieldNamed(form, 'slug') && !fieldNamed(form, 'name'), 'NE2: no slug input, and no second input for the name field');
    await typeIn(p, w.X127[0], '  Big   Rover ');
    const f2 = formOf(p.env.tree);
    const slugLine = plain(fill(w.CH17[0], { slug: 'big-rover' }));
    assert(hasText(f2, slugLine), `NE2: CH17 reads "${slugLine}" with the slug create-element will make`);
    assert(monoTexts(f2).includes('big-rover'), `NE2: the slug stands in mono; got ${show(monoTexts(f2))}`);
    // The fields, in order, each by what it holds.
    const order = visibleAll(f2, (x) => isField(x) || x.type === 'fieldset').map((x) => (x.type === 'fieldset' ? 'goodBoy' : labelOf(f2, x))).filter((x) => x && !['Yes', 'No'].includes(x));
    const want = [`${w.X127[0]} ${w.CH16}`, `breed ${w.CH16}`, 'description', 'born', 'weight', 'goodBoy'];
    assert(show(order.filter((x, i) => order.indexOf(x) === i)) === show(want), `NE2: Name, then breed (required), then description, born, weight and goodBoy in path order (${ADR} Decision 3); got ${show(order)}`);
    const desc = fieldNamed(f2, 'description');
    assert(desc && desc.type === 'textarea', `NE2: description is a text area; got ${show(desc && desc.type)}`);
    const born = fieldNamed(f2, 'born');
    assert(born && born.type === 'input' && hasText(f2, w.CH28), `NE2: born is a text input with "${w.CH28}" (CH28) under it`);
    const weight = fieldNamed(f2, 'weight');
    assert(weight && weight.type === 'input' && ['decimal', 'numeric'].includes(weight.props.inputMode), `NE2: weight is a text input that takes digits (inputMode); got ${show(weight && weight.props.inputMode)}`);
    const r = radiosOf(f2, 'goodBoy');
    assert(r && r[w.X118[0]] && r[w.X118[1]], `NE2: goodBoy is two radio buttons, "${w.X118[0]}" and "${w.X118[1]}", in a fieldset with the legend goodBoy; got ${show(r && Object.keys(r))}`);
    const breed = fieldNamed(f2, 'breed');
    assert(breed && breed.type === 'button' && flat(vtext(breed)) === chooseWords('breed'), `NE2: breed is a secondary button that opens a chooser, reading "${chooseWords('breed')}"; got ${show(breed && flat(vtext(breed)))}`);
    const make = makeButton(p, 'Big Rover');
    const cancel = buttonNamed(f2, w.CH27);
    assert(make && cancel, `NE2: the filled button "${fill(w.CH26[0], { name: 'Big Rover' })}" (CH26) and "${w.CH27}" (CH27)`);
    const btns = buttonsIn(f2);
    assert(btns.indexOf(make) < btns.indexOf(cancel), 'NE2: the filled button comes first, then Cancel');
    assert(make.props['data-ds'] === 'Button' && make.props['data-variant'] === 'primary', `NE2: "Make Big Rover" is the design system's filled Button; got ${show({ ds: make.props['data-ds'], variant: make.props['data-variant'] })}`);
    assert(!hasText(p.env.tree, 'Save anyway'), 'NE2: a new element has no "Save anyway"');
  });
});

test('NE3: Cancel closes the form at once, sends nothing, and focus returns to "New element"', async () => {
  await withPage({}, async (p) => {
    await openForm(p);
    await typeIn(p, W().X127[0], 'Big Rover');
    await press(p, buttonNamed(formOf(p.env.tree), W().CH27), '"Cancel"');
    assert(!formOf(p.env.tree), 'NE3: Cancel closes the form at once, asking nothing (design decision 4)');
    assert(posts(p).length === 0, 'NE3: Cancel sends nothing');
    const b = buttonNamed(tableCard(p.env.tree), W().CH1);
    assert(b && lastFocus(p) && flat(vtext(lastFocus(p))) === W().CH1, `NE3: focus returns to "${W().CH1}"; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
  });
});

test('NE4: the chooser lists breed\'s elements under CH30\'s filter with CH31, filters, chooses, and closes on Esc', async () => {
  await withPage({}, async (p) => {
    await openForm(p);
    const w = W();
    await typeIn(p, w.X127[0], 'Rover');
    await press(p, fieldNamed(formOf(p.env.tree), 'breed'), 'breed\'s chooser button');
    const choices = p.f.calls.filter((c) => c.kind === 'choices');
    assert(choices.length >= 1 && choices[0].query.get('pov') === 'everyone', `NE4: the chooser reads breed's elements, pov everyone (${ADR} Decision 4); got ${show(choices.map((c) => c.url))}`);
    const filter = inputLabelled(p.env.tree, w.CH30);
    assert(filter, `NE4: the chooser's filter box has the visible label "${w.CH30}" (CH30)`);
    const caption = plain(fill(w.CH31, { concept: 'breed' }));
    const cap = visibleAll(p.env.tree, (x) => flat(vtext(x)) === caption)[0];
    assert(cap && show(bolds(cap)) === show(['breed']), `NE4: the caption "${caption}" (CH31) with breed in bold`);
    const rows = buttonsIn(p.env.tree).filter((x) => /^(Beagle|Golden Retriever)/.test(flat(vtext(x))));
    assert(rows.length === 2, `NE4: one row for each element of breed; got ${show(rows.map((x) => flat(vtext(x))))}`);
    assert(monoTexts(p.env.tree).includes('tk-beagl') && monoTexts(p.env.tree).includes('tk-golde'), `NE4: each row shows its tapestryKey cut to 8 characters, in mono; got ${show(monoTexts(p.env.tree))}`);
    await type(p, filter, 'gold');
    await key(p, inputLabelled(p.env.tree, w.CH30), 'Enter', 'the filter box');
    assert(posts(p).length === 0, `NE4: Enter in the filter box makes nothing (review 1, blocking 1); got ${posts(p).length} create-element call(s)`);
    assert(inputLabelled(p.env.tree, w.CH30), 'NE4: Enter in the filter box leaves the chooser open');
    const left = buttonsIn(p.env.tree).filter((x) => /^(Beagle|Golden Retriever)/.test(flat(vtext(x))));
    assert(left.length === 1 && flat(vtext(left[0])).startsWith('Golden Retriever'), `NE4: the filter narrows the rows; got ${show(left.map((x) => flat(vtext(x))))}`);
    await press(p, left[0], 'Golden Retriever');
    assert(!inputLabelled(p.env.tree, w.CH30), 'NE4: choosing closes the chooser');
    const b = fieldNamed(formOf(p.env.tree), 'breed');
    assert(b && flat(vtext(b)) === 'Golden Retriever', `NE4: the button reads the choice; got ${show(b && flat(vtext(b)))}`);
    await press(p, b, 'breed\'s chooser button, again');
    const again = inputLabelled(p.env.tree, w.CH30);
    await key(p, again, 'Escape', 'the filter box');
    assert(!inputLabelled(p.env.tree, w.CH30), 'NE4: Esc closes the chooser');
    assert(lastFocus(p) && lastFocus(p).type === 'button' && flat(vtext(lastFocus(p))) === 'Golden Retriever', `NE4: Esc returns focus to the chooser's button; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
  });
});

// ── NE5 to NE9: making ───────────────────────────────────────────────────────────────────────────────────────────

test('NE5: Make sends one JSON POST of create-element with the fields that were given, and the form waits, disabled, reading "Making {name}…"', async () => {
  const held = hold();
  await withPage({ answers: { create: held } }, async (p) => {
    await openForm(p);
    await fillDog(p);
    await typeIn(p, 'description', '');
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    const sent = posts(p);
    assert(sent.length === 1, `NE5: one POST to create-element; got ${sent.length}`);
    const [c] = sent;
    assert(/^application\/json/.test(String(c.type)), `NE5: Content-Type application/json, which the route requires; got ${show(c.type)}`);
    const want = { concept: 'tk-dog', name: 'Big Rover', fields: { breed: 'tapestry:tk-beagle-0001', weight: 30, goodBoy: true } };
    assert(show(c.body) === show(want), `NE5: the body is ${show(want)}: empty fields left out, weight a number, Yes true, the choice tapestry:<key> (${ADR} Decision 5); got ${show(c.body)}`);
    const form = formOf(p.env.tree);
    const making = buttonNamed(form, fill(W().CH32[1], { name: 'Big Rover' }));
    assert(making, `NE5: the filled button reads "${fill(W().CH32[1], { name: 'Big Rover' })}" (CH32) while it waits`);
    const controls = visibleAll(form, (x) => ['input', 'textarea', 'button'].includes(x.type));
    const on = controls.filter((x) => !isOff(x)).map((x) => flat(vtext(x)) || x.props.id || x.type);
    assert(on.length === 0, `NE5: every control of the form is disabled until the answer (guide, "Saving"); still usable: ${show(on)}`);
    held.release(null);
    await calm(p);
  });
});

test('NE6: made: the form closes, the table reads again with the new row, focus returns, and the toast says so with its links and Close', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    await fillDog(p);
    const before = p.f.calls.filter((c) => c.kind === 'elements').length;
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    assert(!formOf(p.env.tree), 'NE6: on created the form closes');
    assert(p.f.calls.filter((c) => c.kind === 'elements').length > before, 'NE6: the Elements table reads the graph again');
    assert(linksIn(tableCard(p.env.tree)).some((a) => flat(vtext(a)) === 'Big Rover'), 'NE6: the new element\'s row shows in the table');
    assert(lastFocus(p) && flat(vtext(lastFocus(p))) === w.CH1, `NE6: focus returns to "${w.CH1}"`);
    const t = toastOf(p.env.tree);
    assert(t, `NE6: a toast with the role status (story AC3)`);
    assert(flat(vtext(t)).startsWith(plain(fill(w.CH35, { name: 'Big Rover' }))), `NE6: the toast reads "${plain(fill(w.CH35, { name: 'Big Rover' }))}" (CH35); got ${show(flat(vtext(t)))}`);
    assert(bolds(t).includes(boldParts(w.CH35)[0]), `NE6: "${boldParts(w.CH35)[0]}" is in bold`);
    const openLink = linkNamed(t, fill(w.CH36, { name: 'Big Rover' }));
    assert(openLink && /\/explorer\/node\/tk-made-1(\/|\?|$)/.test(openLink.props.href), `NE6: "${fill(w.CH36, { name: 'Big Rover' })}" (CH36) opens the new element; got ${show(openLink && openLink.props.href)}`);
    const change = linkNamed(t, w.CH34);
    assert(change && /\/explorer\/node\/tk-change-1(\/|\?|$)/.test(change.props.href), `NE6: "${w.CH34}" (CH34) opens the change entry the operation recorded; got ${show(change && change.props.href)}`);
    const close = buttonsIn(t).find((b) => flat(vtext(b)) === w.CH64[0]);
    assert(close && close.props['aria-label'] === fill(w.CH64[1], { name: 'Big Rover' }), `NE6: "${w.CH64[0]}" with the accessible name "${fill(w.CH64[1], { name: 'Big Rover' })}" (CH64); got ${show(close && close.props['aria-label'])}`);
    await press(p, close, '"Close"');
    assert(!toastOf(p.env.tree), 'NE6: Close removes the toast');
  });
});

test('NE7: the toast does not time out; it goes on the next change, or on leaving the page', async () => {
  const held = hold();
  await withPage({ answers: { create: [null, held] } }, async (p) => {
    await openForm(p);
    await fillDog(p);
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    assert(toastOf(p.env.tree), 'NE7: the toast stands after a make');
    await new Promise((r) => setTimeout(r, 60));
    await calm(p);
    assert(toastOf(p.env.tree), 'NE7: it is still there a while later: no time-out (design decision 6)');
    await openForm(p);
    await fillDog(p, 'Little Rover');
    await press(p, makeButton(p, 'Little Rover'), '"Make Little Rover"');
    assert(!toastOf(p.env.tree), 'NE7: the next change takes the toast away as it starts');
    held.release(null);
    await calm(p);
    assert(toastOf(p.env.tree) && flat(vtext(toastOf(p.env.tree))).includes('Little Rover'), 'NE7: one toast at a time: the new change\'s');
    p.router.go(IMAGE);
    await calm(p);
    assert(!toastOf(p.env.tree), 'NE7: leaving the page takes the toast away');
  });
});

test('NE8: already made: the toast reads CH37 with "Open {name}" opening the element the operation answered', async () => {
  await withPage({ answers: { create: alreadyMade } }, async (p) => {
    const w = W();
    await openForm(p);
    await typeIn(p, w.X127[0], 'Rover');
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    const t = toastOf(p.env.tree);
    assert(t && flat(vtext(t)).startsWith(fill(w.CH37, { name: 'Rover' })), `NE8: the toast reads "${fill(w.CH37, { name: 'Rover' })}" (CH37); got ${show(t && flat(vtext(t)))}`);
    const openLink = linkNamed(t, fill(w.CH36, { name: 'Rover' }));
    assert(openLink && /\/explorer\/node\/tk-rover(\/|\?|$)/.test(openLink.props.href), `NE8: "Open Rover" opens tk-rover; got ${show(openLink && openLink.props.href)}`);
    assert(!formOf(p.env.tree), 'NE8: nothing changed is not a failure: the form closes');
  });
});

test('NE9: Enter in a one-line input makes the element; Enter in the description\'s text area does not', async () => {
  await withPage({}, async (p) => {
    await openForm(p);
    await fillDog(p);
    await typeIn(p, 'description', 'A good dog');
    await key(p, fieldNamed(formOf(p.env.tree), 'description'), 'Enter', 'description');
    assert(posts(p).length === 0, 'NE9: Enter in a text area starts a new line and sends nothing');
    await key(p, fieldNamed(formOf(p.env.tree), W().X127[0]), 'Enter', 'Name');
    assert(posts(p).length === 1, `NE9: Enter in Name presses the filled button; got ${posts(p).length} POST(s)`);
  });
});

// ── NE10 to NE12: fields that need a change, and the other refusals ──────────────────────────────────────────────

test('NE10: fields that need a change: CH43 and CH44 in an alert, each line under its input, aria-invalid and aria-describedby, focus on the first', async () => {
  const two = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [
    problem('type', 'dog.weight', { type: 'number' }),
    problem('required', 'dog.breed', { missingProperty: 'breed' }),
  ] });
  await withPage({ answers: { create: two } }, async (p) => {
    const w = W();
    await openForm(p);
    await typeIn(p, w.X127[0], 'Big Rover');
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    const form = formOf(p.env.tree);
    assert(form, 'NE10: the form stays open');
    const a = alertOf(form);
    const want = plain(fill(w.CH44, { n: 2, concept: 'dog', name: 'Big Rover' }));
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(want), `NE10: an alert at the top of the form with "${w.CH43}" (CH43) and "${want}" (CH44, a new element); got ${show(a && flat(vtext(a)))}`);
    assert(bolds(a).includes('dog'), 'NE10: dog is in bold in CH44');
    const lead = plain(w.CH45.split('{')[0]).trim();
    const weight = fieldNamed(form, 'weight');
    assert(weight && String(weight.props['aria-invalid']) === 'true', 'NE10: weight carries aria-invalid');
    const line = visibleAll(form, (x) => x.props.id && x.props.id === weight.props['aria-describedby'])[0];
    const wantLine = `${lead} the JSON Schema of the concept dog requires a number here. For example: 30.`;
    assert(line && flat(vtext(line)) === wantLine, `NE10: weight's aria-describedby names its line, "${wantLine}"; got ${show(line && flat(vtext(line)))}`);
    assert(bolds(line).includes(lead) && bolds(line).includes('dog'), `NE10: "${lead}" and the concept are in bold; got ${show(bolds(line))}`);
    const breed = fieldNamed(form, 'breed');
    const bline = breed && visibleAll(form, (x) => x.props.id && x.props.id === breed.props['aria-describedby'])[0];
    assert(breed && String(breed.props['aria-invalid']) === 'true' && bline && flat(vtext(bline)).startsWith(`${lead} the JSON Schema of the concept dog requires breed.`), `NE10: breed's line names it as required; got ${show(bline && flat(vtext(bline)))}`);
    assert(lastFocus(p) && lastFocus(p).props.id === breed.props.id, `NE10: focus moves to the first input with a problem, breed; got ${show(lastFocus(p) && lastFocus(p).props.id)}`);
    assert(!hasText(p.env.tree, 'Save anyway') && !buttonNamed(p.env.tree, w.X33[0]), 'NE10: no "Save anyway" and no "Try again" on a new element\'s fields');
    assert(!flat(vtext(p.env.tree)).includes(SECRET), 'NE10: none of the operation\'s own words reach the page');
  });
  const one = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [problem('format', 'dog.born', { format: 'date' })] });
  await withPage({ answers: { create: one } }, async (p) => {
    await openForm(p);
    await typeIn(p, W().X127[0], 'Big Rover');
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    const a = alertOf(formOf(p.env.tree));
    const want = plain(fill(W().CH44one, { concept: 'dog', name: 'Big Rover' }));
    assert(a && flat(vtext(a)).includes(want), `NE10: one problem reads "${want}" (CH44one); got ${show(a && flat(vtext(a)))}`);
  });
  // The JSON Schema check reports every error, so one field can carry two problems: CH44 counts fields, not problems
  // (review 1, blocking 2).
  const oneFieldTwice = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [
    problem('type', 'dog.weight', { type: 'number' }),
    problem('minimum', 'dog.weight', { comparison: '>=', limit: 0 }),
  ] });
  await withPage({ answers: { create: oneFieldTwice } }, async (p) => {
    await openForm(p);
    await typeIn(p, W().X127[0], 'Big Rover');
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    const a = alertOf(formOf(p.env.tree));
    const want = plain(fill(W().CH44one, { concept: 'dog', name: 'Big Rover' }));
    assert(a && flat(vtext(a)).includes(want), `NE10: two problems on one field read "${want}" (CH44one, one field); got ${show(a && flat(vtext(a)))}`);
  });
});

test('NE11: a problem with no rule reads the fallback line and "Show the technical details"; a problem with no input stands in the panel', async () => {
  const odd = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [
    problem('propertyNames', 'dog.weight', { propertyName: 'X' }),
    problem('contains', 'word.wordTypes', { minContains: 1 }),
  ] });
  await withPage({ answers: { create: odd } }, async (p) => {
    const w = W();
    await openForm(p);
    await typeIn(p, w.X127[0], 'Big Rover');
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    const form = formOf(p.env.tree);
    const weight = fieldNamed(form, 'weight');
    const line = weight && visibleAll(form, (x) => x.props.id && x.props.id === weight.props['aria-describedby'])[0];
    assert(line && flat(vtext(line)).includes('The JSON Schema reports a problem with dog.weight that the Explorer has no sentence for.'), `NE11: the guide's fallback line under weight; got ${show(line && flat(vtext(line)))}`);
    const show1 = line && buttonsIn(line).find((b) => flat(vtext(b)) === w.CH53[0]);
    assert(show1, `NE11: "${w.CH53[0]}" (CH53) stands with it`);
    await press(p, show1, `"${w.CH53[0]}"`);
    const mono = monoTexts(formOf(p.env.tree)).join(' ');
    assert(/propertyNames/.test(mono) && /dog\.weight/.test(mono), `NE11: it opens the keyword and the path, in mono; got ${show(mono)}`);
    assert(buttonsIn(formOf(p.env.tree)).some((b) => flat(vtext(b)) === w.CH53[1]), `NE11: the control now reads "${w.CH53[1]}"`);
    const a = alertOf(formOf(p.env.tree));
    assert(a && /word\.wordTypes/.test(flat(vtext(a))), `NE11: the problem in the word block, which no input holds, stands in the panel; got ${show(a && flat(vtext(a)))}`);
  });
});

test('NE12: protected-concept reads CH47; an unreachable graph CH52 with "Try again"; another refusal CH54 and its code alone; a 401 goes to the gate', async () => {
  const w = W();
  const send = async (p) => {
    await openForm(p);
    await typeIn(p, w.X127[0], 'Big Rover');
    await press(p, makeButton(p, 'Big Rover'), '"Make Big Rover"');
    return formOf(p.env.tree);
  };
  await withPage({ answers: { create: refused(403, 'protected-concept', { concepts: ['tk-dog'] }) }, role: 'admin' }, async (p) => {
    const a = alertOf(await send(p));
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(plain(fill(w.CH47, { concept: 'dog' }))), `NE12: protected-concept reads CH43 and "${plain(fill(w.CH47, { concept: 'dog' }))}" (CH47); got ${show(a && flat(vtext(a)))}`);
    assert(!buttonNamed(a, w.X33[0]), 'NE12: a refusal by a rule offers no "Try again"');
  });
  for (const first of [R500, THROW]) {
    await withPage({ answers: { create: [first, null] } }, async (p) => {
      const a = alertOf(await send(p));
      assert(a && hasText(a, w.CH506) && flat(vtext(a)).includes(w.CH52), `NE12 (${first === THROW ? 'no answer' : '500'}): "${w.CH506}" and "${w.CH52}" (CH52); got ${show(a && flat(vtext(a)))}`);
      assert(!buttonNamed(a, w.X33[0]), `NE12: no "${w.X33[0]}" (X33)`);
      const reloadBtn = buttonNamed(a, w.CH507);
      assert(reloadBtn, `NE12: "${w.CH507}" (CH507) stands where no clear answer came`);
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, `"${w.CH507}"`);
      } finally {
        global.window.location.reload = prevReload;
      }
      assert(reloads === 1 && posts(p).length === 1, `NE12: "${w.CH507}" reloads with no second create; reloads=${reloads} posts=${posts(p).length}`);
    });
  }
  await withPage({ answers: { create: refused(409, 'no-superset') } }, async (p) => {
    const a = alertOf(await send(p));
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(w.CH54), `NE12: another refusal reads CH43 and "${w.CH54}" (CH54); got ${show(a && flat(vtext(a)))}`);
    assert(!buttonNamed(a, w.X33[0]), 'NE12: no "Try again" for a refusal');
    assert(!monoTexts(a).includes('no-superset'), 'NE12: the code is hidden until asked for');
    await press(p, buttonsIn(a).find((b) => flat(vtext(b)) === w.CH53[0]), `"${w.CH53[0]}"`);
    const a2 = alertOf(formOf(p.env.tree));
    assert(monoTexts(a2).includes('no-superset'), `NE12: "${w.CH53[0]}" opens the refusal's code alone, in mono; got ${show(monoTexts(a2))}`);
    assert(!flat(vtext(p.env.tree)).includes(SECRET) && !/D9|add-to-concept/.test(flat(vtext(p.env.tree))), 'NE12: no page shows the operation\'s message, a design number or a command name');
  });
  await withPage({ answers: { create: R401 } }, async (p) => {
    await send(p);
    assert(p.status.includes(401), `NE12: a 401 on the write goes to the gate through onReadStatus; got ${show(p.status)}`);
  });
});

// ── NE13 and NE14: the empty concept, and the wiring ─────────────────────────────────────────────────────────────

test('NE13: an empty concept reads X107 and CH63 for a writer, with "New element"; X108 as before for any other reader', async () => {
  const w = W();
  await withPage({ at: IMAGE }, async (p) => {
    const card = tableCard(p.env.tree);
    const want = plain(fill(w.CH63, { concept: 'image' }));
    const at = card && visibleAll(card, (x) => flat(vtext(x)) === want);
    assert(card && hasText(card, w.X107) && at.length, `NE13: image reads "${w.X107}" and "${want}" (CH63, approved at the design gate)`);
    assert(show(bolds(at[at.length - 1])) === show(['image']), 'NE13: image is in bold');
    assert(!hasText(card, plain(fill(w.X108, { concept: 'image' }))), 'NE13: X108 no longer stands for a writer');
    assert(buttonNamed(card, w.CH1), `NE13: "${w.CH1}" stands on an empty concept too`);
  });
  await withPage({ at: IMAGE, role: null }, async (p) => {
    assert(hasText(tableCard(p.env.tree), plain(fill(w.X108, { concept: 'image' }))), 'NE13: a reader who sees no change control still reads X108');
  });
});

test('NE15: a list of a concept\'s elements: several chosen in order, one twice, moved, removed, and sent as a list', async () => {
  const document = JSON.parse(JSON.stringify(DOG_SCHEMA));
  document.properties.dog.properties.mixOf = { type: 'array', items: { type: 'string' }, minItems: 1 };
  document.properties.dog.required = ['name', 'slug', 'mixOf'];
  const properties = [prop('name', 'string'), prop('slug', 'string'), { ...prop('mixOf', 'array', { required: true, enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed' } }), holdsReference: 'list' }];
  const describe = ok({
    concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog', slug: 'dog', names: { singular: 'dog', plural: 'dogs' }, description: null },
    author: AUTHOR, own: true, firmware: false, pov: POV, schema: { node: 'tk-dog-schema', document, problem: null },
    properties, treeInLine: true, superset: { tapestryKey: 'tk-dog-superset', name: 'dogs' }, sets: [], under: [], elements: { count: 0, first: [] }, fieldsUsed: [], problems: [],
  });
  await withPage({ answers: { describe } }, async (p) => {
    await openForm(p);
    const w = W();
    await typeIn(p, w.X127[0], 'Mutt');
    const field = () => fieldNamed(formOf(p.env.tree), 'mixOf');
    assert(field() && flat(vtext(field())) === chooseWords('breed'), `NE15: the button reads "${chooseWords('breed')}" before a choice; got ${show(field() && flat(vtext(field())))}`);
    const pick = async (name) => {
      await press(p, field(), 'mixOf\'s chooser button');
      await press(p, buttonsIn(p.env.tree).find((x) => flat(vtext(x)).startsWith(name) && !/^(Move|Remove)/.test(flat(vtext(x)))), `the row ${name}`);
    };
    const chosen = () => visibleAll(formOf(p.env.tree), (x) => x.type === 'li').map((x) => flat(vtext(x)));
    await pick('Beagle');
    assert(flat(vtext(field())) === fill(w.CH500, { concept: 'breed' }), `NE15: then CH500; got ${show(flat(vtext(field())))}`);
    await pick('Golden Retriever');
    await pick('Beagle');
    const labelled = (words, name) => buttonsIn(p.env.tree).filter((x) => x.props['aria-label'] === fill(words[1], { name, field: 'mixOf' }));
    assert(chosen().length === 3 && /^Beagle/.test(chosen()[0]) && /^Golden/.test(chosen()[1]) && /^Beagle/.test(chosen()[2]), `NE15: each choice at the end, one twice; got ${show(chosen())}`);
    assert(labelled(w.CH501, 'Beagle').length === 1 && labelled(w.CH501, 'Golden Retriever').length === 1, 'NE15: every one but the first has "Move up" (CH501)');
    await press(p, labelled(w.CH501, 'Golden Retriever')[0], '"Move up" on Golden Retriever');
    assert(lastFocus(p) && lastFocus(p).props.id === field().props.id, 'NE15: focus goes to the button after a move');
    await press(p, labelled(w.CH502, 'Beagle')[1], '"Remove" on the last Beagle');
    await press(p, makeButton(p, 'Mutt'), '"Make Mutt"');
    const want = { concept: 'tk-dog', name: 'Mutt', fields: { mixOf: ['tapestry:tk-golden-0002', 'tapestry:tk-beagle-0001'] } };
    assert(posts(p).length === 1 && show(posts(p)[0].body) === show(want), `NE15: sends ${show(want)}; got ${show(posts(p).map((c) => c.body))}`);
  });
});

test('NE14: ExplorerPage passes the role and holds the toast; ConceptPage passes the role on; explorer.css holds the rules the guide sets', () => {
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8');
  const wrong = [];
  for (const f of ['ToastContext.jsx', 'Toast.jsx', 'ChangeForm.jsx', 'FieldInput.jsx', 'Chooser.jsx', 'ChangeFailure.jsx', 'NewElementForm.jsx', 'useChange.js']) {
    if (!fs.existsSync(path.join(EXPLORER, f))) wrong.push(`ui/src/pages/explorer/${f} does not exist`);
  }
  const page = src('ExplorerPage.jsx');
  if (!/onReadStatus:\s*readStatus,\s*role\b|role:\s*/.test(page.slice(page.indexOf('outletContext'), page.indexOf('outletContext') + 300))) wrong.push('ExplorerPage.jsx\'s outlet context holds no role');
  if (!/ToastProvider/.test(page)) wrong.push('ExplorerPage.jsx does not wrap its outlet in ToastProvider');
  const concept = src('ConceptPage.jsx');
  if (!/role/.test(concept.slice(concept.indexOf('const context'), concept.indexOf('const context') + 400))) wrong.push('ConceptPage.jsx does not pass the role on in its outlet context');
  const css = src('explorer.css');
  const block = (sel) => { const i = css.indexOf(sel); return i < 0 ? '' : css.slice(i, css.indexOf('}', i) + 1); };
  const toast = block('.explorer-toast {') || block('.explorer-toast{');
  if (!toast) wrong.push('explorer.css has no .explorer-toast rule');
  else {
    if (!/max-width:\s*560px/.test(toast)) wrong.push('.explorer-toast is at most 560 px wide');
    if (!/position:\s*fixed/.test(toast)) wrong.push('.explorer-toast is fixed at the foot of the window');
    if (!/var\(--radius-lg\)/.test(toast)) wrong.push('.explorer-toast takes --radius-lg');
    if (!/hsl\(var\(--foreground\)\)/.test(toast)) wrong.push('.explorer-toast\'s ground is hsl(var(--foreground))');
  }
  // The guide's #a78bfa and #7237ff are the tokens --link and --aurora-purple; explorer.css holds no colour literal (T8).
  if (!/explorer-toast-link[^{]*\{[^}]*var\(--link\)/.test(css) || !/data-appearance="dark"\][^{]*explorer-toast-link[^{]*\{[^}]*var\(--aurora-purple\)/.test(css)) wrong.push('the toast\'s links take --link (#a78bfa) on Light and --aurora-purple (#7237ff) on Dark');
  const toastCss = css.split('\n').filter((l) => /explorer-toast/.test(l)).join('\n');
  if (/transition|animation/.test(toastCss) || /transition|animation/.test(toast)) wrong.push('the toast has no motion');
  if (!/\.explorer-input-invalid\b/.test(css)) wrong.push('explorer.css has no .explorer-input-invalid (the 2 px body-color edge)');
  const input = block('.explorer-input {') || block('.explorer-input{');
  if (!input || !/(min-)?height:\s*(44px|var\(--control-h\))/.test(input)) wrong.push('.explorer-input is 44 px high');
  if (!/@media[^{]*max-width:\s*1023px[^{]*\{[\s\S]*explorer-change/.test(css)) wrong.push('explorer.css stacks the form\'s rows under 1024 px (a max-width: 1023px media rule for .explorer-change-*)');
  assert(wrong.length === 0, `NE14 (${ADR} Decisions 1, 9 and 11; Implementation notes): ${wrong.join('; ')}`);
});

// ── runner ──
// ── a property that names the format of its values (story graph-operations-first-slice #136, AC5; ADR
// graph-operations-first-slice/0136 Decision 9 and Amendment 1, item 3) ──

test('NE16 [graph-operations-first-slice #136]: a field whose property names a format saves the readable value and offers no element without one; with no format it saves the tapestryKey, asking as before', async () => {
  const G = makeGraph();
  const breed = G.concepts.get('tk-breed');
  breed.elements.push({ ...nodeOf('tk-nameless-0003', 'No Slug Yet'), sets: [breed.superset] });
  const values = { 'tk-beagle-0001': 'beagle', 'tk-golden-0002': 'golden-retriever', 'tk-nameless-0003': null };
  const answers = {
    describe: (call) => {
      const a = JSON.parse(JSON.stringify(defaultAnswer(G, call)));
      a.body.data.properties.find((x) => x.name === 'breed').enumerates.format = 'breed.slug';
      return a;
    },
    choices: (call) => {
      const a = JSON.parse(JSON.stringify(defaultAnswer(G, call)));
      if (call.query.get('valuesFor')) for (const e of a.body.data.elements) e.value = values[e.tapestryKey];
      return a;
    },
  };
  await withPage({ graph: G, answers }, async (p) => {
    await openForm(p);
    await typeIn(p, W().X127[0], 'Big Rover');
    await press(p, fieldNamed(formOf(p.env.tree), 'breed'), 'breed\'s chooser button');
    const asked = p.f.calls.filter((c) => c.kind === 'choices');
    assert(asked.length && asked.every((c) => c.query.get('valuesFor') === 'tk-p-breed'), `NE16: the chooser asks for the values of the property breed (valuesFor); got ${show(asked.map((c) => c.url))}`);
    const rows = buttonsIn(p.env.tree).filter((x) => /^(Beagle|Golden Retriever|No Slug Yet)/.test(flat(vtext(x))));
    assert(rows.length === 2, `NE16: an element with no value isn't offered; got ${show(rows.map((x) => flat(vtext(x))))}`);
    await press(p, rows.find((x) => flat(vtext(x)).startsWith('Beagle')), 'Beagle');
    assert(flat(vtext(fieldNamed(formOf(p.env.tree), 'breed'))) === 'Beagle', 'NE16: the button reads the element\'s name');
    await press(p, makeButton(p, 'Big Rover'), 'the filled button');
    assert(posts(p).length === 1 && posts(p)[0].body.fields.breed === 'beagle', `NE16: the form saves the readable value; got ${show(posts(p).map((c) => c.body))}`);
  });
  await withPage({}, async (p) => {
    await openForm(p);
    await fillDog(p);
    await press(p, makeButton(p, 'Big Rover'), 'the filled button');
    assert(posts(p).length === 1 && posts(p)[0].body.fields.breed === 'tapestry:tk-beagle-0001', `NE16: with no format, the tapestryKey; got ${show(posts(p).map((c) => c.body))}`);
    assert(reads(p, 'choices').every((c) => !c.query.has('valuesFor')), 'NE16: and the chooser asks as before');
  });
});

test('NE17 [graph-operations-first-slice #136]: a list whose property names a format holds readable values, asked for from the owner\'s point of view', async () => {
  const document = JSON.parse(JSON.stringify(DOG_SCHEMA));
  document.properties.dog.properties.mixOf = { type: 'array', items: { type: 'string' } };
  const values = { 'tk-beagle-0001': 'beagle', 'tk-golden-0002': 'golden-retriever' };
  const answers = {
    describe: (call) => {
      const a = JSON.parse(JSON.stringify(defaultAnswer(makeGraph(), call)));
      a.body.data.schema.document = document;
      a.body.data.properties.push({ ...prop('mixOf', 'array', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed', format: 'breed.slug' } }), holdsReference: 'list' });
      return a;
    },
    choices: (call) => {
      const a = JSON.parse(JSON.stringify(defaultAnswer(makeGraph(), call)));
      if (call.query.get('valuesFor')) for (const e of a.body.data.elements) e.value = values[e.tapestryKey];
      return a;
    },
  };
  await withPage({ answers }, async (p) => {
    await openForm(p);
    await typeIn(p, W().X127[0], 'Mutt');
    const field = () => fieldNamed(formOf(p.env.tree), 'mixOf');
    for (const name of ['Golden Retriever', 'Beagle']) {
      await press(p, field(), 'mixOf\'s chooser button');
      await press(p, buttonsIn(p.env.tree).find((x) => flat(vtext(x)).startsWith(name) && !/^(Move|Remove)/.test(flat(vtext(x)))), `the row ${name}`);
    }
    const asked = p.f.calls.filter((c) => c.kind === 'choices');
    assert(asked.length && asked.every((c) => c.query.get('valuesFor') === 'tk-p-mixOf' && c.query.get('pov') === 'owner'), `NE17: valuesFor, and the owner's point of view; got ${show(asked.map((c) => c.url))}`);
    const chosen = visibleAll(formOf(p.env.tree), (x) => x.type === 'li').map((x) => flat(vtext(x)));
    assert(chosen.length === 2 && /^Golden Retriever/.test(chosen[0]) && /^Beagle/.test(chosen[1]), `NE17: each by its name; got ${show(chosen)}`);
    const sent = () => posts(p).map((c) => c.body.fields && c.body.fields.mixOf);
    const breed = fieldNamed(formOf(p.env.tree), 'breed');
    if (breed) { await press(p, breed, 'breed'); await press(p, buttonsIn(p.env.tree).filter((x) => flat(vtext(x)).startsWith('Beagle')).pop(), 'Beagle'); }
    await press(p, makeButton(p, 'Mutt'), '"Make Mutt"');
    assert(show(sent()) === show([['golden-retriever', 'beagle']]), `NE17: sends the readable values, in order; got ${show(posts(p).map((c) => c.body))}`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #4: make a new element of a concept${NL}`);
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
