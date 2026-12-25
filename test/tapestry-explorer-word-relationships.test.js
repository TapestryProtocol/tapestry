'use strict';
/**
 * tapestry-explorer-connections #5: a word's Relationships tab, rendered in Node from the outside.
 * The word page's tab row (L4, X126), Overview unchanged (zero relationships reads on Overview), nested tab routing
 * with ?from= and ?route= preservation plus Back/Forward history, Rover check figure (L21[0] on From, 1 HAS_ELEMENT
 * row "superset" + "1 relationship" on To, X139 with 4 tags), self-loops once under From, mono plain-text types,
 * word-only links via useTrailLinks with worked-out names W7/X84, all 16 neighbor kinds, X140 author note, shared
 * type filter (all pressed on open, no X114, resets pages, URL restore, all-unpressed X115), independent 25-row
 * paging + X76 > 40 pages, zero-relationships X141 state, X85/X43/X77/X35/401/403 designed states, and CSS/source
 * boundaries.
 *
 * Story: engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.md
 * ADR:   engineering-team/decisions/tapestry-explorer-connections/0002-a-words-relationships-tab.md
 * Plan:  engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.test-plan.md (WRP1-WRP10)
 *
 * Stack-free. Every shown string comes from product-team/guides/tapestry-explorer-design-words.md, read at run time.
 *
 *   WRP1  tab row landmark L4 ("Tabs of {name}", X84 when unnamed), "Overview" and "Relationships" NavLinks with
 *         aria-current="page", the quiet link "Advanced" (story tapestry-explorer-nodes #4); opening Overview leaves existing content untouched and sends zero
 *         list-node-relationships reads
 *   WRP2  tab navigation pushes history, Back/Forward move between tabs, ?from= and ?route= preserved across tabs
 *         (rule g), invalid ?from= on /relationships preserves tab/route/type/outPage via replace, unknown sub-path
 *         redirects to Overview preserving query
 *   WRP3  Rover check figure: shared HAS_ELEMENT (1) button pressed, no X114, CP8, From card L21[0] (no table/total),
 *         To card 3 columns X138 (no sort buttons, no filter box), 1 row ("superset for the concept of dogs" link,
 *         "superset"), total "1 relationship", footer X139 (4 tag nodes), no X140
 *   WRP4  self-loop once under From only; Relationship type mono plain text; The other node links via useTrailLinks
 *         when isWord=true and plain text when isWord=false (with W7 worked-out name + X84 caption or X84 alone); all
 *         16 neighbor kinds; X140 shown when hasAuthor=true; X139 0/1/thousands; HAS_TAG & AUTHORS absent
 *   WRP5  shared type filter: all pressed on open, toggling updates both tables, resets outPage/inPage to 1 and writes
 *         address; reopening address restores filter; unpressing all shows X115 on populated card while keeping buttons
 *         above and L21 on zero-total card
 *   WRP6  independent 25-row paging (outPage, inPage): advancing From keeps To at page 1, sends outOffset=25 inOffset=0,
 *         X72 range, X75 last row of 1, X76 "Go to page" above 40 pages
 *   WRP7  zero-relationships word (out=0, in=0): CP8 + X141, no type buttons, no From/To cards, footer X139 (+ X140)
 *   WRP8  initial reading status X85 over Skeleton with no type buttons/footer; initial failure X43 + Try again
 *         repeating only list-node-relationships while word head stays intact
 *   WRP9  later-read X77 while rows stay; later-read X35 + Try again while rows stay; 401/403 forwarded to onReadStatus
 *   WRP10 WordTabs.jsx, WordOverview.jsx and WordRelationships.jsx exist, read through readAll.js, link through
 *         useTrailLinks, spell no /explorer/node literal (WP18), and explorer.css keeps token-only & zero-motion rules
 *
 * EXPECTED NOW (pre-implementation): WRP1 to WRP10 FAIL because WordTabs.jsx, WordOverview.jsx and
 * WordRelationships.jsx do not exist yet, explorerRoutes.jsx lacks nested node/:key child routes, useTrail.js lacks
 * nodeTab, and explorerWords.js lacks CP8/X126/X138-X141/L21.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-connections/0002';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const AUTHOR = '3c'.repeat(32);
const NL = String.fromCharCode(10);

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  dog: uuid(1),
  dogSup: uuid(2),
  rover: uuid(3),
  selfWord: uuid(4),
  lonely: uuid(5),
  unnamed: uuid(6),
  pagedHub: uuid(7),
  hugeHub: uuid(8),
  dogSchema: uuid(9),
  kindBase: 100,
};

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// ── words file parser ──────────────────────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r && column in r.cells, `words file row ${id} lacks "${column}"`);
  const qs = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(qs.length > 0, `words file row ${id} holds no quoted string in "${column}"`);
  return qs;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  wCache = {
    CP8: words('CP8', 'Caption')[0],
    L4: words('L4', 'Accessible name')[0],
    L20: words('L20'),
    L21: words('L21'),
    X33: words('X33')[0],
    X35: words('X35')[0],
    X43: words('X43')[0],
    X71: words('X71'),
    X72: words('X72')[0],
    X75: words('X75')[0],
    X76: words('X76')[0],
    X77: words('X77')[0],
    X84: words('X84')[0],
    X85: words('X85')[3],
    X114: words('X114')[0],
    X115: words('X115')[0],
    X126: words('X126'),
    X138: words('X138'),
    X139: words('X139'),
    X140: words('X140')[0],
    X141: words('X141')[0],
    X169: words('X169'),
    X183: words('X183'),
    thisWord: 'this word',
    wordRelationships: "this word's relationships",
  };
  return wCache;
}
const fill = (tpl, vals) => Object.entries(vals).reduce((t, [s, v]) => t.split(`{${s}}`).join(String(v)), tpl);

// ── fixture graph answers ──────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and admins.', code: 'not-allowed' } };

const nodeObj = (key, name) => ({ tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true });
const cpt = (key, name, schemaKey) => ({
  tapestryKey: key,
  name,
  key: name,
  superset: { tapestryKey: K.dogSup, name: `superset for the concept of ${name}s` },
  schema: schemaKey ? { tapestryKey: schemaKey, name: `JSON schema for the concept of ${name}s` } : null,
});
const dogConcept = cpt(K.dog, 'dog', K.dogSchema);

const KIND_CASES = [
  ['concept-header', true, 'concept header', 'sample header'],
  ['superset', true, 'superset', 'sample superset'],
  ['json-schema', true, 'JSON Schema', 'sample schema'],
  ['primary-property', true, 'primary property', 'sample primary'],
  ['set-of-properties', true, 'set of properties', 'sample props set'],
  ['property-tree-graph', true, 'property tree graph', 'sample tree graph'],
  ['concept-graph', true, 'concept graph', 'sample concept graph'],
  ['core-nodes-graph', true, 'core nodes graph', 'sample core graph'],
  ['set', true, 'set', 'sample set'],
  ['property', true, 'property', 'sample property'],
  ['tapestry', true, 'tapestry', 'sample tapestry'],
  ['word', true, 'word', 'sample word'],
  ['placeholder', true, 'placeholder', null, 'placeholder for missing event'],
  ['person-node', true, 'person node', null, 'person 77777777…'],
  ['outside', true, 'outside every concept', 'sample outside'],
  ['tag-node', true, 'tag node', 'sample tag neighbor'],
];
/** An Atom, and value nodes: one whose key is the value itself, one whose value happens to be a UUID (story
 *  node-reduction-verdict #2, ADR node-reduction-verdict/0002 Decisions 6 and 8). */
const ATOM_KEY = uuid(790);
const UUID_VALUE = uuid(791);
const ATOM_RELS = (from) => [['IS_ATOMIZED_INTO', ATOM_KEY, 'atom'], ['HAS_TAPESTRY_VALUE', 'Holland Lop', 'tapestry-value'], ['HAS_TAPESTRY_VALUE', UUID_VALUE, 'tapestry-value']]
  .map(([type, to, kind]) => ({ type, direction: 'out', from, to, node: { tapestryKey: to, name: null, address: null, author: null, own: true, workedOutName: null, kind, isWord: false } }));

function relItem(type, direction, from, to, neighbor) {
  return { type, direction, from, to, node: neighbor };
}

function defaultAnswers(call) {
  const key = call.query.get('node');
  if (call.op === 'resolve') {
    const names = { [K.dog]: 'dog', [K.rover]: 'Rover', [K.selfWord]: 'Selfie', [K.lonely]: 'Lonely', [K.unnamed]: null };
    if (!(key in names)) return ok({ candidate: null });
    return ok({ candidate: nodeObj(key, names[key]) });
  }
  if (call.op === 'list-validation-nodes') {
    const nameMap = {
      [K.rover]: 'Rover',
      [K.selfWord]: 'Selfie',
      [K.lonely]: 'Lonely',
      [K.unnamed]: null,
      [K.pagedHub]: 'Paged Hub',
      [K.hugeHub]: 'Huge Hub',
    };
    if (!(key in nameMap)) return { __status: 404, body: { success: false, code: 'unknown-node', error: 'unknown' } };
    const concepts = [dogConcept];
    return ok({
      node: nodeObj(key, nameMap[key]),
      pov: POV,
      concepts,
      validationNodes: [{ tapestryKey: K.dogSchema, name: 'JSON schema for the concept of dogs', concept: K.dog }],
      place: { as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } },
    });
  }
  if (call.op === 'check-node') {
    return ok({
      node: nodeObj(key, 'Word'),
      pov: POV,
      built: true,
      builtAt: '2026-11-16T09:08:00.000Z',
      json: { word: { wordTypes: ['word', 'dog'] } },
      checks: [{ concept: dogConcept, schema: dogConcept.schema, outcome: 'passes', cause: null, problem: null, findings: [] }],
    });
  }
  if (call.op === 'list-node-concepts') {
    return ok({ node: nodeObj(key, 'Word'), pov: POV, concepts: [{ ...dogConcept, sets: [{ tapestryKey: K.dogSup, name: 'superset for the concept of dogs' }] }], wordTypes: ['word', 'dog'] });
  }
  if (call.op === 'list-node-fields') {
    return ok({ node: nodeObj(key, 'Word'), pov: POV, concepts: [dogConcept], schemas: [], fields: [] });
  }
  if (call.op === 'list-node-relationships') {
    const typesAsked = call.query.getAll('types').filter(Boolean);
    const outOffset = Number(call.query.get('outOffset') || 0);
    const inOffset = Number(call.query.get('inOffset') || 0);
    const limit = Number(call.query.get('limit') || 25);

    if (key === K.rover) {
      const supNode = { ...nodeObj(K.dogSup, 'superset for the concept of dogs'), workedOutName: null, kind: 'superset', isWord: true };
      const allIn = [relItem('HAS_ELEMENT', 'in', K.dogSup, K.rover, supNode)];
      const filteredIn = typesAsked.length ? allIn.filter((r) => typesAsked.includes(r.type)) : allIn;
      return ok({
        node: nodeObj(K.rover, 'Rover'),
        pov: POV,
        types: [{ type: 'HAS_ELEMENT', count: 1, out: 0, in: 1 }],
        tagCount: 4,
        hasAuthor: false,
        out: { total: 0, matched: 0, offset: 0, relationships: [] },
        in: { total: 1, matched: filteredIn.length, offset: 0, relationships: filteredIn },
      });
    }

    if (key === K.lonely) {
      return ok({
        node: nodeObj(K.lonely, 'Lonely'),
        pov: POV,
        types: [],
        tagCount: 0,
        hasAuthor: true,
        out: { total: 0, matched: 0, offset: 0, relationships: [] },
        in: { total: 0, matched: 0, offset: 0, relationships: [] },
      });
    }

    if (key === K.selfWord || key === K.unnamed) {
      const outRels = [
        relItem('LINKS_TO', 'out', key, key, { ...nodeObj(key, 'Selfie'), workedOutName: null, kind: 'word', isWord: true }),
        ...KIND_CASES.map(([kind, isWord, _lbl, name, workedOutName], idx) => {
          const nk = uuid(K.kindBase + idx);
          return relItem('RELATES_TO', 'out', key, nk, {
            ...nodeObj(nk, name),
            workedOutName: workedOutName || null,
            kind,
            isWord,
          });
        }),
        relItem('RELATES_TO', 'out', key, uuid(K.kindBase + 99), {
          ...nodeObj(uuid(K.kindBase + 99), null),
          workedOutName: null,
          kind: 'outside',
          isWord: false,
        }),
      ];
      const inRels = [
        relItem('HAS_ELEMENT', 'in', K.dogSup, key, { ...nodeObj(K.dogSup, 'superset for the concept of dogs'), workedOutName: null, kind: 'superset', isWord: true }),
      ];
      const filterBy = (list) => (typesAsked.length ? list.filter((r) => typesAsked.includes(r.type)) : list);
      const outMatched = filterBy(outRels);
      const inMatched = filterBy(inRels);
      return ok({
        node: nodeObj(key, key === K.unnamed ? null : 'Selfie'),
        pov: POV,
        types: [
          { type: 'HAS_ELEMENT', count: 1, out: 0, in: 1 },
          { type: 'LINKS_TO', count: 1, out: 1, in: 0 },
          { type: 'RELATES_TO', count: KIND_CASES.length + 1, out: KIND_CASES.length + 1, in: 0 },
        ],
        tagCount: 1234,
        hasAuthor: true,
        out: { total: outRels.length, matched: outMatched.length, offset: outOffset, relationships: outMatched.slice(outOffset, outOffset + limit) },
        in: { total: inRels.length, matched: inMatched.length, offset: inOffset, relationships: inMatched.slice(inOffset, inOffset + limit) },
      });
    }

    if (key === K.pagedHub || key === K.hugeHub) {
      const totalOut = key === K.hugeHub ? 1005 : 26;
      const allOut = Array.from({ length: totalOut }, (_, i) => {
        const nk = uuid(1000 + i);
        return relItem('HAS_ELEMENT', 'out', key, nk, {
          ...nodeObj(nk, `out-${String(i + 1).padStart(4, '0')}`),
          workedOutName: null,
          kind: 'word',
          isWord: true,
        });
      });
      const inNode = { ...nodeObj(K.dogSup, 'superset for the concept of dogs'), workedOutName: null, kind: 'superset', isWord: true };
      const allIn = [
        relItem('IS_A_SUPERSET_OF', 'in', K.dogSup, key, inNode),
        relItem('HAS_ELEMENT', 'in', K.rover, key, { ...nodeObj(K.rover, 'Rover'), workedOutName: null, kind: 'word', isWord: true }),
      ];
      const fOut = typesAsked.length ? allOut.filter((r) => typesAsked.includes(r.type)) : allOut;
      const fIn = typesAsked.length ? allIn.filter((r) => typesAsked.includes(r.type)) : allIn;
      const slice = (list, off) => {
        const clamped = list.length ? Math.min(off, Math.floor((list.length - 1) / limit) * limit) : 0;
        return { clamped, rows: list.slice(clamped, clamped + limit) };
      };
      const o = slice(fOut, outOffset);
      const i = slice(fIn, inOffset);
      return ok({
        node: nodeObj(key, key === K.hugeHub ? 'Huge Hub' : 'Paged Hub'),
        pov: POV,
        types: [
          { type: 'HAS_ELEMENT', count: totalOut + 1, out: totalOut, in: 1 },
          { type: 'IS_A_SUPERSET_OF', count: 1, out: 0, in: 1 },
        ],
        tagCount: 1,
        hasAuthor: false,
        out: { total: totalOut, matched: fOut.length, offset: o.clamped, relationships: o.rows },
        in: { total: 2, matched: fIn.length, offset: i.clamped, relationships: i.rows },
      });
    }
  }
  return R500;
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
function makeFetch(answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    // The read an owner's page sends for a word of its own, and the restore (story firmware-safety-switch #4), by name.
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : ['firmware-edits', 'seed-firmware'].find((x) => u.pathname === `/api/tapestry/lifecycle/${x}`) || null;
    if (!op) { unknown.push(raw); throw new TypeError(`fetch served no route ${raw}`); }
    const call = { url: raw, op, query: u.searchParams, method: (init && init.method) || 'GET', body: init && init.body ? JSON.parse(init.body) : null, index: calls.length };
    calls.push(call);
    let a = routes[op] ? routes[op](call) : null;
    if (a === null || a === undefined) a = defaultAnswers(call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswers(call);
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
  }
  return { fetch, calls, unknown };
}

// ── stand-in router with history (Back + Forward + state) ──────────────────────────────────────────────────────────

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
  let made = 0;
  const r = { entries: [{ path: start, state: null, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state || null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, state: opts.state || null, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace, state: entry.state });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: no entry before'); r.at -= 1; tell(); };
  r.forward = () => { assert(r.at < r.entries.length - 1, 'Forward: no entry ahead'); r.at += 1; tell(); };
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
    const [p, qs] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${qs ? `?${qs}` : ''}`;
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
      if (!navigators.has(base)) {
        navigators.set(base, (to, opts = {}) => (typeof to === 'number'
          ? (to === -1 ? r.back() : assert(false, `navigate(${to})`))
          : r.go(resolveTo(to, c), opts)));
      }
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

function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const win = {
    document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: '/explorer/node', search: '', hash: '', href: `https://${HOST}/explorer/node` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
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
  return {
    'react-router-dom': router.module,
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}

const isNode = (x) => x && typeof x === 'object' && 'type' in x;
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const statusTexts = (tree) => all(tree, (x) => isNode(x) && x.props && x.props.role === 'status').map((x) => flat(text(x)));
const hasClass = (x, c) => isNode(x) && String((x.props && x.props.className) || '').split(/\s+/).includes(c);

async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function open(o = {}) {
  const missing = ['WordTabs.jsx', 'WordOverview.jsx', 'WordRelationships.jsx'].filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  assert(missing.length === 0, `ui/src/pages/explorer/ holds no ${missing.join(', ')} (${ADR} Decision 4)`);
  const p = { status: [], statuses: [], router: makeRouter(o.at) };
  p.f = makeFetch(o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { p.statuses.push(statusTexts(tree)); } });
    ref.React = p.env.React;
    const mod = p.env.load(ROUTES);
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    const trailMod = o.withTrail ? p.env.load(path.join(EXPLORER, 'useTrail.js')) : null;
    const router = routerModule(p.env.h, ref);
    const { Outlet } = router.module;
    const context = { onReadStatus: (s) => { p.status.push(s); }, ...(o.role ? { role: o.role } : {}) };
    function ExplorerShell() {
      if (!trailMod) return p.env.h(Outlet, { context });
      const { useTrail, TrailContext } = trailMod;
      const t = useTrail({ active: true, onReadStatus: context.onReadStatus });
      return p.env.h(TrailContext.Provider, { value: t.links }, p.env.h(Outlet, { context }));
    }
    ref.tree = [{ path: '/explorer', element: p.env.h(ExplorerShell), children: routes }];
    await p.env.mount(p.env.h(router.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `render raised no error; got ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `unexpected fetch URLs: ${show(p.f.unknown)}`);
  } finally {
    p.restore();
  }
}
const press = async (p, el, label) => {
  assert(el && el.props && typeof el.props.onClick === 'function', `expected clickable ${label}`);
  el.props.onClick({ defaultPrevented: false, preventDefault() {} });
  await calm(p);
};
const readsOf = (p, op) => p.f.calls.filter((c) => c.op === op);
const tabsNav = (tree) => all(tree, (x) => isNode(x) && x.type === 'nav' && x.props && typeof x.props['aria-label'] === 'string');
const linksNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === label);
const cardTitled = (tree, title) => all(tree, (x) => isNode(x) && x.props && x.props['data-ds'] === 'Card'
  && all(x, (h) => isNode(h) && /^h[1-6]$/.test(h.type) && flat(text(h)) === title).length > 0)[0] || null;
const isPreviewCell = (x) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((x && x.props && x.props.className) || ''));
const headingsOf = (node) => all(node, (x) => isNode(x) && x.type === 'th' && (!x.props || x.props.scope !== 'row') && !isPreviewCell(x));
const rowsInCard = (card) => all(card, (x) => isNode(x) && x.type === 'tr' && all(x, (td) => isNode(td) && td.props && td.props.scope === 'row').length > 0);
const choiceButtons = (tree) => all(tree, (x) => isNode(x) && x.type === 'button' && hasClass(x, 'explorer-choice'));

// ── WRP tests ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('WRP1: WordTabs renders L4 landmark, Overview/Relationships NavLinks and the quiet link Advanced; Overview sends zero relationships reads', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.rover}?from=${K.dog}` }, async (p) => {
    const navs = tabsNav(p.env.tree);
    assert(navs.length === 1 && navs[0].props['aria-label'] === fill(w.L4, { name: 'Rover' }),
      `tabs nav named "${fill(w.L4, { name: 'Rover' })}"; got ${show(navs.map((n) => n.props && n.props['aria-label']))}`);
    const ov = linksNamed(navs[0], w.X126[0])[0];
    const rel = linksNamed(navs[0], w.X126[1])[0];
    assert(ov && rel, 'Overview and Relationships are links in the tab nav');
    assert(ov.props['aria-current'] === 'page' && !rel.props['aria-current'], 'Overview carries aria-current="page"');
    const advLinks = all(navs[0], (x) => isNode(x) && (x.type === 'a' || x.type === 'button') && flat(text(x)) === w.X126[2]);
    const advUrl = advLinks.length === 1 && advLinks[0].type === 'a' ? new URL(advLinks[0].props.href, 'https://explorer.test') : null;
    assert(advUrl && advUrl.pathname === `/explorer/node/${K.rover}` && advUrl.searchParams.get('advanced') === 'properties' && advUrl.searchParams.get('from') === K.dog && !advLinks[0].props['aria-current'],
      `Advanced is the quiet link at the end of the tab row, to the node's own address with from kept and advanced=properties (story tapestry-explorer-nodes #4, ADR tapestry-explorer-nodes/0004 Decision 8); got ${show(advLinks.map((a) => a.props.href))}`);
    assert(readsOf(p, 'list-node-relationships').length === 0, 'opening Overview sends zero list-node-relationships reads');
  });

  await withPage({ at: `/explorer/node/${K.unnamed}` }, async (p) => {
    const navs = tabsNav(p.env.tree);
    assert(navs.length === 1 && navs[0].props['aria-label'] === fill(w.L4, { name: w.X84 }),
      `unnamed word tab landmark uses X84; got ${show(navs[0] && navs[0].props['aria-label'])}`);
  });
});

test('WRP2: tab switching pushes history, Back/Forward move between tabs, preserves ?from= & ?route=, invalid from rewrite & unknown child preserve query', async () => {
  const w = W();
  const route = `concepts.c-${K.dog}.elements`;
  await withPage({ at: `/explorer/node/${K.rover}?from=${K.dog}&route=${route}`, withTrail: true }, async (p) => {
    const nav = tabsNav(p.env.tree)[0];
    const relLink = linksNamed(nav, w.X126[1])[0];
    await press(p, relLink, 'Relationships tab');
    assert(p.router.location().pathname === `/explorer/node/${K.rover}/relationships`,
      `navigated to /relationships; got ${p.router.here()}`);
    const qp = new URLSearchParams(p.router.location().search);
    assert(qp.get('from') === K.dog && qp.get('route') === route,
      `from and route preserved on Relationships tab; got ${p.router.location().search}`);
    const relNav = tabsNav(p.env.tree)[0];
    assert(linksNamed(relNav, w.X126[1])[0].props['aria-current'] === 'page', 'Relationships has aria-current="page"');

    p.router.back();
    await calm(p);
    assert(p.router.location().pathname === `/explorer/node/${K.rover}`, 'Back returns to Overview');
    p.router.forward();
    await calm(p);
    assert(p.router.location().pathname === `/explorer/node/${K.rover}/relationships`, 'Forward returns to Relationships');
  });

  // Invalid ?from= on /relationships preserves /relationships, route, type, outPage
  await withPage({
    at: `/explorer/node/${K.pagedHub}/relationships?from=not-a-concept&type=HAS_ELEMENT&outPage=2&route=${route}`,
    withTrail: true,
  }, async (p) => {
    assert(p.router.location().pathname === `/explorer/node/${K.pagedHub}/relationships`,
      `invalid from rewrite stays on /relationships; got ${p.router.here()}`);
    const qp = new URLSearchParams(p.router.location().search);
    assert(qp.get('from') === K.dog && qp.get('route') === route && qp.get('type') === 'HAS_ELEMENT' && qp.get('outPage') === '2',
      `invalid from rewrite keeps route, type and outPage; got ${p.router.location().search}`);
  });

  // Unknown child path redirects to Overview keeping search params
  await withPage({ at: `/explorer/node/${K.rover}/unknown?from=${K.dog}&route=${route}` }, async (p) => {
    assert(p.router.location().pathname === `/explorer/node/${K.rover}`,
      `unknown child redirects to Overview; got ${p.router.here()}`);
    const qp = new URLSearchParams(p.router.location().search);
    assert(qp.get('from') === K.dog && qp.get('route') === route, 'redirect preserves query params');
  });
});

test('WRP3: Rover check figure: HAS_ELEMENT (1) pressed, no X114, CP8, From L21[0], To 1 HAS_ELEMENT row superset + 1 relationship, X139 4 tags, no X140', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.rover}/relationships` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.CP8), 'CP8 shown');
    assert(!bodyText.includes(w.X114), 'X114 must NOT appear');
    const choices = choiceButtons(p.env.tree);
    assert(choices.length === 1 && choices[0].props['aria-pressed'] === true && flat(text(choices[0])) === 'HAS_ELEMENT 1',
      `HAS_ELEMENT 1 pressed button; got ${show(choices.map((c) => [c.props['aria-pressed'], flat(text(c))]))}`);

    const fromCard = cardTitled(p.env.tree, w.X138[0]);
    const toCard = cardTitled(p.env.tree, w.X138[1]);
    assert(fromCard && toCard, 'both From this word and To this word cards present');
    assert(flat(text(fromCard)).includes(w.L21[0]) && all(fromCard, (x) => isNode(x) && x.type === 'table').length === 0,
      `From card holds L21[0] with no table or total`);

    assert(headingsOf(toCard).map((h) => flat(text(h))).join('|') === `${w.X138[2]}|${w.X138[3]}|${w.X138[4]}`,
      'To card shows exact 3 X138 headings');
    assert(all(toCard, (x) => isNode(x) && x.type === 'th' && all(x, (b) => isNode(b) && b.type === 'button').length > 0).length === 0,
      'no column sort buttons');
    assert(all(toCard, (x) => isNode(x) && x.type === 'input').length === 0, 'no per-table filter input');

    const rows = rowsInCard(toCard);
    assert(rows.length === 1, `1 row in To card; got ${rows.length}`);
    const rowText = flat(text(rows[0]));
    assert(rowText.includes('HAS_ELEMENT') && rowText.includes('superset for the concept of dogs') && rowText.includes('superset'),
      `Rover To row content matches check figure; got ${show(rowText)}`);
    assert(all(rows[0], (x) => isNode(x) && x.type === 'a' && flat(text(x)) === 'superset for the concept of dogs').length === 1,
      'neighbor word name links to its word page');
    assert(flat(text(toCard)).includes('1 relationship'), 'total reads "1 relationship"');

    assert(bodyText.includes('This word has 4 tag nodes. Advanced lists them.'), 'X139 for 4 tags shown');
    assert(!bodyText.includes(w.X140), 'X140 omitted when hasAuthor is false');
  });
});

test('WRP4: self-loop once under From only, mono plain-text types, word-only trail links, W7/X84 names, all 16 kinds, X140 and X139 formatting, no HAS_TAG/AUTHORS', async () => {
  const w = W();
  const route = `concepts.c-${K.dog}.elements`;
  await withPage({ at: `/explorer/node/${K.selfWord}/relationships?route=${route}`, withTrail: true }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(!bodyText.includes('HAS_TAG') && !bodyText.includes('AUTHORS'), 'HAS_TAG and AUTHORS excluded everywhere');

    const fromCard = cardTitled(p.env.tree, w.X138[0]);
    const toCard = cardTitled(p.env.tree, w.X138[1]);
    const fromRows = rowsInCard(fromCard);
    const toRows = rowsInCard(toCard);

    // Self-loop present once under From, not under To
    const loopInFrom = fromRows.filter((r) => flat(text(r)).includes('LINKS_TO'));
    const loopInTo = toRows.filter((r) => flat(text(r)).includes('LINKS_TO'));
    assert(loopInFrom.length === 1 && loopInTo.length === 0, 'self-loop shown once under From only');

    // Type column links via useTrailLinks to /explorer/relationship/{TYPE}/{from}/{to} (tapestry-explorer-connections #7)
    for (const r of [...fromRows, ...toRows]) {
      const th = all(r, (x) => isNode(x) && x.type === 'th' && x.props && x.props.scope === 'row')[0];
      const anchors = th ? all(th, (c) => isNode(c) && c.type === 'a') : [];
      assert(anchors.length === 1 && anchors[0].props.href.startsWith('/explorer/relationship/')
        && anchors[0].props.href.includes(`route=${route}.${K.selfWord}.relationships`)
        && String(anchors[0].props.className || '').includes('mono'),
      `Relationship type links in mono via useTrailLinks; got ${show(anchors[0] && anchors[0].props)}`);
    }

    // Check all 16 kinds, word link vs non-word plain text, trail route on links, W7 + X84
    const fromText = flat(text(fromCard));
    for (const [_slug, isWord, label, ownName, worked] of KIND_CASES) {
      assert(fromText.includes(label), `From table shows kind label ${show(label)}`);
      const targetText = ownName || worked;
      if (targetText) {
        const anchors = linksNamed(fromCard, targetText);
        if (isWord) {
          assert(anchors.length >= 1 && anchors[0].props.href.includes(`route=${route}.${K.selfWord}`),
            `neighbor ${targetText} links through useTrailLinks; got ${show(anchors[0] && anchors[0].props.href)}`);
        } else {
          assert(anchors.length === 0, `outside neighbor ${targetText} stays plain text`);
        }
      }
      if (worked) {
        assert(fromText.includes(worked) && fromText.includes(w.X84), `worked-out name ${show(worked)} + X84 shown`);
      }
    }

    // Unnamed non-word with no workedOutName shows X84
    assert(fromRows.some((r) => flat(text(r)).includes(w.X84)), 'unnamed neighbor shows X84');
    // Tag count with comma + X140
    assert(bodyText.includes('This word has 1,234 tag nodes. Advanced lists them.') && bodyText.includes(w.X140),
      'X139 comma count and X140 shown');
  });
});

test('WRP4b [node-reduction-verdict #2, AC10]: an Atom among the relationships reads "Atom" and links to its page; a value node reads "tapestry value" and stands as its value in plain text, with no "no name" words, unless its value is a UUID; its relationship opens nothing then: no link and no "Preview"', async () => {
  const w = W();
  const at = `/explorer/node/${K.selfWord}/relationships`;
  const rels = ATOM_RELS(K.selfWord);
  const answer = ok({
    node: nodeObj(K.selfWord, 'Selfie'), pov: POV, tagCount: 0, hasAuthor: false,
    types: [{ type: 'HAS_TAPESTRY_VALUE', count: 2, out: 2, in: 0 }, { type: 'IS_ATOMIZED_INTO', count: 1, out: 1, in: 0 }],
    out: { total: 3, matched: 3, offset: 0, relationships: rels }, in: { total: 0, matched: 0, offset: 0, relationships: [] },
  });
  await withPage({ at, answers: { 'list-node-relationships': answer } }, async (p) => {
    const rows = rowsInCard(cardTitled(p.env.tree, w.X138[0]));
    assert(rows.length === 3, `WRP4b: guard: three rows; got ${rows.length}`);
    const cells = (r) => all(r, (x) => isNode(x) && x.type === 'td');
    const other = (r) => cells(r)[0];
    const links = (r) => all(other(r), (x) => isNode(x) && x.type === 'a').map((a) => a.props.href.split('?')[0]);
    const read = rows.map((r) => [flat(text(cells(r)[1])), flat(text(other(r))), links(r)]);
    const want = [['Atom', w.X84, [`/explorer/node/${ATOM_KEY}`]], ['tapestry value', 'Holland Lop', []], ['tapestry value', UUID_VALUE, [`/explorer/node/${UUID_VALUE}`]]];
    assert(show(read) === show(want), `WRP4b (ADR node-reduction-verdict/0002 Decisions 8 and 9): [kind, the other node, its link] read ${show(want)}; got ${show(read)}`);
    const opens = rows.map((r) => [all(all(r, (x) => isNode(x) && x.type === 'th')[0], (x) => isNode(x) && x.type === 'a').length, all(r, (x) => isNode(x) && x.type === 'button').length]);
    assert(show(opens) === show([[1, 1], [0, 0], [1, 1]]), `WRP4b: [links on the type, Previews] of each row: a relationship to a value whose key is no UUID has no page to open; got ${show(opens)}`);
  });
});

test('WRP5: shared type filter opens all pressed, toggling updates tables/resets pages/writes URL, ?type= unpresses all -> X115 while L21 stays on empty side', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.pagedHub}/relationships?outPage=2` }, async (p) => {
    const choices = choiceButtons(p.env.tree);
    assert(choices.length === 2 && choices.every((b) => b.props['aria-pressed'] === true),
      'all listed types pressed on initial load');

    // Unpress HAS_ELEMENT -> out has 0 matched (shows X115 because out.total > 0), in still has IS_A_SUPERSET_OF (1 row), outPage resets to 1
    const hasEl = choices.find((b) => flat(text(b)).startsWith('HAS_ELEMENT'));
    await press(p, hasEl, 'HAS_ELEMENT type toggle');
    const qp = new URLSearchParams(p.router.location().search);
    assert(qp.getAll('type').join(',') === 'IS_A_SUPERSET_OF' && !qp.has('outPage'),
      `toggling type writes remaining type and resets outPage; got ${p.router.location().search}`);
    assert(flat(text(cardTitled(p.env.tree, w.X138[0]))).includes(w.X115),
      'out card shows X115 when HAS_ELEMENT is off');
    assert(rowsInCard(cardTitled(p.env.tree, w.X138[1])).length === 1,
      'in card keeps its 1 IS_A_SUPERSET_OF row');

    // Also unpress IS_A_SUPERSET_OF -> type= (all unpressed), both cards show X115 without sending redundant request
    const callsBefore = readsOf(p, 'list-node-relationships').length;
    const isSup = choiceButtons(p.env.tree).find((b) => flat(text(b)).startsWith('IS_A_SUPERSET_OF'));
    await press(p, isSup, 'IS_A_SUPERSET_OF off');
    assert(readsOf(p, 'list-node-relationships').length === callsBefore, 'unpressing last type needs no extra fetch');
    assert(p.router.location().search === '?type=', `all-off URL carries ?type=; got ${p.router.location().search}`);
    assert(flat(text(cardTitled(p.env.tree, w.X138[0]))).includes(w.X115)
      && flat(text(cardTitled(p.env.tree, w.X138[1]))).includes(w.X115),
      'both populated cards show X115 while type buttons stay');
    assert(choiceButtons(p.env.tree).every((b) => b.props['aria-pressed'] === false), 'type buttons stay unpressed above');
  });

  // Cold load with ?type= on Rover (out.total=0, in.total=1): out shows L21[0], in shows X115
  await withPage({ at: `/explorer/node/${K.rover}/relationships?type=` }, async (p) => {
    assert(flat(text(cardTitled(p.env.tree, w.X138[0]))).includes(w.L21[0]), 'empty direction keeps L21 on ?type=');
    assert(flat(text(cardTitled(p.env.tree, w.X138[1]))).includes(w.X115), 'populated direction shows X115 on ?type=');
  });
});

test('WRP6: independent 25-row paging (outPage, inPage), X72, X75 last row, and X76 Go to page above 40 pages', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.pagedHub}/relationships` }, async (p) => {
    const outCard = cardTitled(p.env.tree, w.X138[0]);
    const inCard = cardTitled(p.env.tree, w.X138[1]);
    assert(rowsInCard(outCard).length === 25 && flat(text(outCard)).includes('1 to 25 of 26'), 'out page 1: 25 rows, X72');
    assert(rowsInCard(inCard).length === 2 && flat(text(inCard)).includes('2 relationships'), 'in page 1: L20 total');

    const nextBtn = all(outCard, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === w.X71[1])[0];
    await press(p, nextBtn, 'Next in From card');
    const lastRead = readsOf(p, 'list-node-relationships').slice(-1)[0];
    assert(lastRead.query.get('outOffset') === '25' && !lastRead.query.has('inOffset'),
      `Next in From sends outOffset=25 with inOffset untouched; got ${lastRead.url}`);
    const outCard2 = cardTitled(p.env.tree, w.X138[0]);
    assert(rowsInCard(outCard2).length === 1 && flat(text(outCard2)).includes('Row 26 of 26'),
      'out page 2 shows 1 row and X75');
    assert(rowsInCard(cardTitled(p.env.tree, w.X138[1])).length === 2, 'in card keeps its rows');
  });

  // 1,005 out rows -> 41 pages -> X76 Go to page visible & jumps cleanly
  await withPage({ at: `/explorer/node/${K.hugeHub}/relationships` }, async (p) => {
    const outCard = cardTitled(p.env.tree, w.X138[0]);
    assert(flat(text(outCard)).includes(w.X76), 'X76 Go to page shown above 40 pages');
    const goInput = all(outCard, (x) => isNode(x) && x.type === 'input')[0];
    assert(goInput, 'Go to page input present');
    goInput.props.onChange({ target: { value: '3' } });
    await calm(p);
    goInput.props.onKeyDown({ key: 'Enter', preventDefault() {}, currentTarget: { value: '3' } });
    await calm(p);
    assert(new URLSearchParams(p.router.location().search).get('outPage') === '3', 'Enter on Go to page updates outPage=3');
    assert(readsOf(p, 'list-node-relationships').slice(-1)[0].query.get('outOffset') === '50', 'requests outOffset=50 for page 3');
  });
});

test('WRP7: zero non-tag relationships shows CP8 + X141, no type buttons, no From/To cards, followed by X139 (+ X140)', async () => {
  const w = W();
  await withPage({ at: `/explorer/node/${K.lonely}/relationships` }, async (p) => {
    const bodyText = flat(text(p.env.tree));
    assert(bodyText.includes(w.CP8) && bodyText.includes(w.X141), 'CP8 and X141 shown');
    assert(choiceButtons(p.env.tree).length === 0, 'no type filter buttons when total=0');
    assert(!cardTitled(p.env.tree, w.X138[0]) && !cardTitled(p.env.tree, w.X138[1]), 'no From/To cards when total=0');
    assert(bodyText.includes('This word has 0 tag nodes. Advanced lists them.') && bodyText.includes(w.X140),
      'X139 plural for 0 and X140 still shown');
  });
});

test('WRP8: initial reading state announces X85 over skeleton with no type buttons/footer; initial failure shows X43 + Try again preserving head', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: `/explorer/node/${K.rover}/relationships`, answers: { 'list-node-relationships': h } }, async (p) => {
    const wantCaption = fill(w.X85, { name: w.wordRelationships });
    assert(statusTexts(p.env.tree).includes(wantCaption), `status announces "${wantCaption}" while reading`);
    assert(choiceButtons(p.env.tree).length === 0, 'no type buttons while initial read runs');
    assert(!flat(text(p.env.tree)).includes('Advanced lists'), 'no X139 footer while initial read runs');
    h.release(null);
    await calm(p);
  });

  await withPage({
    at: `/explorer/node/${K.rover}/relationships`,
    answers: { 'list-node-relationships': [R500, null] },
  }, async (p) => {
    const wantErr = fill(w.X43, { name: w.wordRelationships });
    const alert = all(p.env.tree, (x) => isNode(x) && x.props && x.props.role === 'alert' && flat(text(x)).includes(wantErr))[0];
    assert(alert, `initial error alert shows "${wantErr}"`);
    assert(flat(text(p.env.tree)).includes('Rover'), 'word head stays intact on error');
    const retry = all(alert, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === w.X33)[0];
    assert(retry, 'Try again button shown');
    const prevPageReads = readsOf(p, 'list-validation-nodes').length;
    await press(p, retry, 'Try again');
    assert(readsOf(p, 'list-node-relationships').length === 2 && readsOf(p, 'list-validation-nodes').length === prevPageReads,
      'Try again repeats only list-node-relationships');
    assert(flat(text(p.env.tree)).includes('superset for the concept of dogs'), 'rows appear after retry');
  });
});

test('WRP9: later-read X77 while rows stay, later-read X35 + Try again while rows stay, and 401/403 forwarded to onReadStatus', async () => {
  const w = W();
  const page2Hold = hold();
  await withPage({
    at: `/explorer/node/${K.pagedHub}/relationships`,
    answers: { 'list-node-relationships': [null, page2Hold] },
  }, async (p) => {
    const outCard = cardTitled(p.env.tree, w.X138[0]);
    const nextBtn = all(outCard, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === w.X71[1])[0];
    await press(p, nextBtn, 'Next while held');
    const outDuring = cardTitled(p.env.tree, w.X138[0]);
    assert(rowsInCard(outDuring).length === 25, 'existing 25 rows stay visible during later read');
    assert(flat(text(outDuring)).includes('Reading rows 26 to 26…'), `X77 shown on total line; got ${flat(text(outDuring)).slice(-120)}`);
    page2Hold.release(R500);
    await calm(p);
    assert(flat(text(p.env.tree)).includes(w.X35), 'X35 shown on failed later read');
    assert(rowsInCard(cardTitled(p.env.tree, w.X138[0])).length === 25, 'existing rows stay on failed later read');
  });

  for (const [ans, code] of [[R401, 401], [R403, 403]]) {
    await withPage({
      at: `/explorer/node/${K.rover}/relationships`,
      answers: { 'list-node-relationships': ans },
    }, async (p) => {
      assert(p.status.includes(code), `${code} from list-node-relationships forwarded to onReadStatus; got ${show(p.status)}`);
    });
  }
});

test('WRP10: source files exist, use readAll/useTrailLinks, keep WP18 address rule, and explorer.css stays token-only with zero motion', () => {
  const missing = ['WordTabs.jsx', 'WordOverview.jsx', 'WordRelationships.jsx'].filter((f) => !fs.existsSync(path.join(EXPLORER, f)));
  assert(!missing.length, `missing Explorer components: ${missing.join(', ')} (${ADR} Decision 4)`);
  const relSrc = fs.readFileSync(path.join(EXPLORER, 'WordRelationships.jsx'), 'utf8');
  const tabsSrc = fs.readFileSync(path.join(EXPLORER, 'WordTabs.jsx'), 'utf8');
  assert(/from\s*'\.\/readAll(\.js)?'/.test(relSrc), 'WordRelationships.jsx reads via ./readAll');
  assert(/\buseTrailLinks\b/.test(relSrc) && /\buseTrailLinks\b/.test(tabsSrc), 'WordRelationships and WordTabs use ./useTrail');

  const files = fs.readdirSync(EXPLORER).filter((f) => /\.(jsx?|mjs)$/.test(f));
  const spelled = files.filter((f) => /\/explorer\/node\b/.test(fs.readFileSync(path.join(EXPLORER, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')));
  assert(!spelled.length, `WP18: no Explorer file spells /explorer/node literally; found ${spelled.join(', ')}`);

  const css = fs.readFileSync(path.join(EXPLORER, 'explorer.css'), 'utf8');
  const rawWeights = [...css.matchAll(/font-weight:\s*([^;]+);/g)].map((m) => flat(m[1])).filter((v) => !/^var\(--font-weight-[a-z]+\)$/.test(v));
  assert(!rawWeights.length, `TR15: every font-weight in explorer.css is a token; got ${show(rawWeights)}`);
  assert(!/\b(transition|animation)\s*:(?!\s*none\b)/.test(css), 'zero transitions or animations in explorer.css (B35)');
});

/** Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decision 5): the third tab, on a word of two concepts. */
test('WRP11 [node-reduction-verdict #3, AC1, AC2]: a word has a third tab, "Graphical View", after Relationships, at an address of its own that keeps ?from= and ?route=. It draws the concept in "Seen from", which stays on the tab when another is chosen there', async () => {
  const F = require('./helpers/wordAtomsFixtures');
  const w = W();
  const both = [F.SOURCE, F.WORD];
  const answers = {
    'list-validation-nodes': () => ok({ node: nodeObj(F.LOP.key, F.LOP.name), pov: POV, concepts: both.map((c) => cpt(c.key, c.name, null)), validationNodes: [], place: { as: 'element', concept: { tapestryKey: F.SOURCE.key, name: F.SOURCE.name } } }),
    'describe-atoms': () => ok(F.holland()),
    'list-core-nodes': (c) => ok({ coreNodes: F.core(both.find((x) => x.key === c.query.get('concept'))), missing: [], cursor: null }),
    'list-properties': (c) => ok({ properties: F.tree(both.find((x) => x.key === c.query.get('concept'))), schemaFields: { read: true, withNoNode: [] }, cursor: null }),
  };
  const at = `/explorer/node/${F.LOP.key}`;
  const query = `?from=${F.SOURCE.key}&route=concepts`;
  await withPage({ at: `${at}/relationships${query}`, answers, withTrail: true }, async (p) => {
    const row = () => all(tabsNav(p.env.tree).find((n) => n.props['aria-label'] === fill(w.L4, { name: F.LOP.name })), (x) => isNode(x) && x.type === 'a');
    assert(show(row().map((a) => flat(text(a)))) === show([w.X126[0], w.X126[1], 'Graphical View', w.X126[2]]), `the tab row; got ${show(row().map((a) => flat(text(a))))}`);
    assert(readsOf(p, 'describe-atoms').length === 0, 'the other tabs read nothing of it');
    await press(p, row()[2], 'Graphical View');
    const here = () => { const l = p.router.location(); const q = new URLSearchParams(l.search); return [l.pathname, q.get('from'), q.get('route')]; };
    assert(show(here()) === show([`${at}/graphical`, F.SOURCE.key, 'concepts']), `its address; got ${show(here())}`);
    assert(row()[2].props['aria-current'] === 'page' && !row()[0].props['aria-current'] && !row()[1].props['aria-current'], 'the tab is the one in view');
    assert(readsOf(p, 'describe-atoms').length === 1 && flat(text(p.env.tree)).includes('6 of its 9 Atoms belong to external source.'), `the picture of external source; got ${flat(text(p.env.tree)).slice(0, 400)}`);
    const button = (words) => all(p.env.tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === words)[0];
    await press(p, button(F.SOURCE.name), 'Seen from');
    await press(p, button(F.WORD.name), 'word');
    assert(show(here()) === show([`${at}/graphical`, F.WORD.key, 'concepts']), `on the tab still, seen from word; got ${show(here())}`);
    assert(flat(text(p.env.tree)).includes('3 of its 9 Atoms belong to word.') && readsOf(p, 'describe-atoms').length === 1, 'and draws that one, with no new read of the Atoms');
  });
});

test('WRP12 [node-reduction-verdict #5, AC3]: once a word\'s Atoms are made from "Graphical View" its whole page is read again behind the picture, so "Delete {name}…" in the head is checked anew and no longer promises a word that can go', async () => {
  const F = require('./helpers/wordAtomsFixtures');
  const w = require('../src/lib/explorerWords.js').WORDS;
  const both = [F.SOURCE, F.WORD];
  const node = { ...nodeObj(F.LOP.key, F.LOP.name), own: true };
  let made = false;
  const count = { outcome: 'would-create', atoms: 9, values: { made: 7, shared: 2 }, change: null };
  const answers = {
    'list-validation-nodes': () => ok({ node, pov: POV, concepts: both.map((c) => cpt(c.key, c.name, null)), validationNodes: [], place: { as: 'element', concept: { tapestryKey: F.SOURCE.key, name: F.SOURCE.name } } }),
    'describe-atoms': () => ok(made ? F.holland() : F.proposed(F.holland())),
    'list-core-nodes': (c) => ok({ coreNodes: F.core(both.find((x) => x.key === c.query.get('concept'))), missing: [], cursor: null }),
    'list-properties': (c) => ok({ properties: F.tree(both.find((x) => x.key === c.query.get('concept'))), schemaFields: { read: true, withNoNode: [] }, cursor: null }),
    'create-atoms': (c) => { if (c.body.dryRun !== true) made = true; return ok(c.body.dryRun === true ? count : { ...count, outcome: 'created' }); },
    'firmware-edits': () => ok({ count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 }),
    'delete-node': () => ok({ outcome: made ? 'blocked' : 'would-delete', node, concepts: [], relationships: [], tags: 0, letterRemains: false, cacheRemains: false, deletion: null, reasons: made ? [{ code: 'has-atoms', kind: 'atoms', count: 1, nodes: [node], clearedByWithLinks: false }] : [], change: null }),
  };
  await withPage({ at: `/explorer/node/${F.LOP.key}/graphical?from=${F.SOURCE.key}&route=concepts`, answers, role: 'owner', withTrail: true }, async (p) => {
    const button = (words) => all(p.env.tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === words)[0];
    const atoms = () => all(p.env.tree, (x) => isNode(x) && x.type === 'button' && x.props['data-kind'] === 'atom');
    const read = () => [readsOf(p, 'list-validation-nodes').length, readsOf(p, 'delete-node').length];
    assert(button(fill(w.CH14, { name: F.LOP.name })) && atoms().length === 6, 'guard: the head offers the delete, over the picture');
    const before = read();
    assert(before[1] >= 1 && button(w.CH360), `the picture offers "${w.CH360}" (ADR node-reduction-verdict/0004 Decision 2)`);
    await press(p, button(w.CH360), w.CH360);
    assert(show(read()) === show(before), 'asking reads nothing again');
    await press(p, button(w.CH364), w.CH364);
    const after = read();
    assert(after[0] === before[0] + 1 && after[1] > before[1], `the word is read again, and its delete checked again (ADR node-reduction-verdict/0004, Settled here, 1); had ${show(before)}, got ${show(after)}`);
    assert(atoms().length === 6 && atoms().every((x) => String(x.props['data-proposed']) !== 'true'), 'the picture stands, its Atoms solid');
    assert(show(readsOf(p, 'create-atoms').map((c) => c.body)) === show([{ node: F.LOP.key, dryRun: true }, { node: F.LOP.key }]), 'one dry run and one change');
  });
});

test('WRP14 [node-reduction-verdict #5, AC2; review round 1]: "Restore firmware\'s version…" in the head reads the word again, so a "Create its Atoms" card open under it goes, and the button counts the restored word before anything is made', async () => {
  const F = require('./helpers/wordAtomsFixtures');
  const w = require('../src/lib/explorerWords.js').WORDS;
  const both = [F.SOURCE, F.WORD];
  const node = { ...nodeObj(F.LOP.key, F.LOP.name), own: true };
  let restored = false;
  const counted = (atoms, made, shared) => ({ outcome: 'would-create', atoms, values: { made, shared }, change: null });
  const answers = {
    'list-validation-nodes': () => ok({ node, pov: POV, concepts: both.map((c) => cpt(c.key, c.name, null)), validationNodes: [], place: { as: 'element', concept: { tapestryKey: F.SOURCE.key, name: F.SOURCE.name } } }),
    'describe-atoms': () => ok(F.proposed(F.holland())),
    'list-core-nodes': (c) => ok({ coreNodes: F.core(both.find((x) => x.key === c.query.get('concept'))), missing: [], cursor: null }),
    'list-properties': (c) => ok({ properties: F.tree(both.find((x) => x.key === c.query.get('concept'))), schemaFields: { read: true, withNoNode: [] }, cursor: null }),
    'create-atoms': (c) => ok(c.body.dryRun === true ? (restored ? counted(6, 5, 1) : counted(9, 7, 2)) : { ...counted(9, 7, 2), outcome: 'created' }),
    'firmware-edits': () => ok(restored ? { count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 } : { count: 1, nodes: 1, relationships: 0, first: [{ kind: 'node', tapestryKey: F.LOP.key, name: F.LOP.name, differs: 'content' }], more: 0, wouldAdd: 0 }),
    'seed-firmware': () => { restored = true; return ok({ outcome: 'seeded' }); },
    'delete-node': () => ok({ outcome: 'would-delete', node, concepts: [], relationships: [], tags: 0, letterRemains: false, cacheRemains: false, deletion: null, reasons: [], change: null }),
  };
  await withPage({ at: `/explorer/node/${F.LOP.key}/graphical?from=${F.SOURCE.key}&route=concepts`, answers, role: 'owner', withTrail: true }, async (p) => {
    const button = (is) => all(p.env.tree, (x) => isNode(x) && x.type === 'button' && is(flat(text(x))))[0];
    const its = (words) => button((x) => x === words);
    const page = () => flat(text(p.env.tree));
    const sent = () => readsOf(p, 'create-atoms').map((c) => c.body);
    const count = (n) => page().includes(fill(w.CH362[0], { n }));
    await press(p, its(w.CH360), w.CH360);
    assert(count(9) && its(w.CH364), 'guard: the card is open, with its counts');
    await press(p, button((x) => x.startsWith('Restore firmware')), "Restore firmware's version…");
    await press(p, button((x) => x === `Restore ${F.LOP.name}`), `Restore ${F.LOP.name}`);
    assert(restored, 'guard: the word is restored');
    assert(!its(w.CH364) && !page().includes(fill(w.CH361, { name: F.LOP.name })) && its(w.CH360), `the card goes (ADR node-reduction-verdict/0004, Amendment 1); the page reads "${page().slice(0, 700)}"`);
    await press(p, its(w.CH360), w.CH360);
    assert(count(6) && !count(9) && show(sent()) === show([{ node: F.LOP.key, dryRun: true }, { node: F.LOP.key, dryRun: true }]), `the restored word is counted, and nothing is made; sent ${show(sent())}`);
  });
});

test('WRP13 [node-reduction-verdict #5, AC5]: on "Node reduction" the same card says nothing of the word\'s other concepts: the title, the counts, then what can\'t be undone', async () => {
  const F = require('./helpers/wordAtomsFixtures');
  const w = require('../src/lib/explorerWords.js').WORDS;
  const passes = { outcome: 'passes', cause: null, fields: [] };
  const answers = {
    'list-validation-nodes': () => ok({ node: nodeObj(F.LOP.key, F.LOP.name), pov: POV, concepts: [F.SOURCE, F.WORD].map((c) => cpt(c.key, c.name, null)), validationNodes: [], place: { as: 'element', concept: { tapestryKey: F.SOURCE.key, name: F.SOURCE.name } } }),
    'check-reduction-readiness': () => ok({
      node: F.LOP.key, pov: POV, json: 'held', reducible: { outcome: 'passes', notPassing: 0, total: 7 }, atoms: { count: 0, match: null, fits: null }, schemas: [],
      word: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1 },
      data: { structure: { ...passes, as: 'element', concept: { tapestryKey: F.SOURCE.key, name: F.SOURCE.name } }, propertyNodes: { ...passes, unreadable: 0 }, noLists: passes, keyLengths: passes, textValues: { outcome: 'passes', causes: [] }, nostrFacts: { outcome: 'unchecked', cause: 'not-worked-out' } },
    }),
    'create-atoms': () => ok({ outcome: 'would-create', atoms: 9, values: { made: 7, shared: 2 }, change: null }),
  };
  await withPage({ at: `/explorer/node/${F.LOP.key}?from=${F.SOURCE.key}&advanced=reduction`, answers, role: 'owner', withTrail: true }, async (p) => {
    const button = (words) => all(p.env.tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === words)[0];
    await press(p, button(w.CH360), w.CH360);
    const card = all(p.env.tree, (x) => isNode(x) && x.props && x.props.role === 'group' && flat(text(x)).includes(fill(w.CH361, { name: F.LOP.name })))[0];
    const lines = [fill(w.CH361, { name: F.LOP.name }), ...[9, 7, 2].map((n, i) => fill(w.CH362[i], { n })), fill(w.CH363, { name: F.LOP.name }), w.CH364, w.CH27];
    assert(card && flat(text(card)) === lines.join(''), `the card reads ${show(lines)} and no more; got ${show(card && flat(text(card)))}`);
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #5: a word's Relationships tab, rendered${NL}`);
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
