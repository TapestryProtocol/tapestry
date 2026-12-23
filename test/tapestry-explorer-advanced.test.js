'use strict';
/**
 * tapestry-explorer-nodes #4: Advanced, "Neo4j properties", rendered in Node via test/helpers/jsxRender.js. Covers the
 * way in from a word's tab row and from the page of each node that is not a word, the head (the node's own kind line,
 * its title, X196, "Back to {name}"), the trail unchanged (B13 rule h), the address and the browser's Back, the tab row
 * of a word ("Neo4j properties" in view, "Stored JSON" plain), the key and the short address with "Copy key" and
 * "Copy link", the labels, "Author on record", "Tag nodes · {n}", the raw properties with their dates, long values and
 * "Neo4j id", and every state: reading, failure with "Try again", not found, the refusal, and the copy buttons' X14
 * and X15.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0004-advanced-neo4j-properties.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.test-plan.md (AP1-AP9)
 *
 * Stack-free. Expected words come from product-team/guides/tapestry-explorer-design-words.md. The harness (router,
 * window, fetch) follows test/tapestry-explorer-non-word.test.js, with the clipboard and the parked two-second timer of
 * test/tapestry-explorer-trail.test.js.
 *
 * EXPECTED NOW (pre-implementation): AP1 to AP9 FAIL because "Advanced" is plain text, no page answers
 * ?advanced=properties, and graph describe-properties does not exist.
 *
 * Story node-reduction #1 (ADR node-reduction/0001 Decisions 6 and 7; plan
 * engineering-team/stories/node-reduction/1-readiness-checklist.test-plan.md): the third tab "Node reduction" keeps
 * its place in the tab row (AP3), and its placeholder sentence X269 is retired, so W() no longer reads it. AP11 holds
 * the tab row on ?advanced=reduction, the placeholder gone and the tab's one read, graph check-reduction-readiness;
 * test/tapestry-explorer-node-reduction.test.js holds the checklist itself. makeFetch answers that read with a word
 * that has no JSON Schema.
 * EXPECTED NOW for that story: AP11 fails, since the tab still shows the placeholder and reads nothing; every other
 * test passes.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-nodes/0004';
const NL = String.fromCharCode(10);
const HOST = 'home.tapestry.example';
const ORIGIN = `https://${HOST}`;
const ASSISTANT = 'a7173e2c'.repeat(8);
const OWNER = 'e5272de9'.repeat(8);
const OTHER = '82b75e47'.repeat(8);
const PERSON_KEY = '9f8e7d6c'.repeat(8);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const isNode = (x) => x && typeof x === 'object' && 'type' in x;

let wc = null;
function words(id) {
  if (!wc) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    wc = rows;
  }
  const r = wc.get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words);
  assert(raw !== undefined, `test bug: the words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const one = (id) => words(id)[0];
  wCache = {
    K21: one('K21'), K22: one('K22'), K23: one('K23'), K24: one('K24'), K27: one('K27'),
    L4: one('L4'), L23: one('L23'), L25: one('L25'),
    X8: one('X8'), X13: one('X13'), X14: one('X14'), X15: one('X15'), X33: words('X33'), X43: one('X43'),
    X49: one('X49'), X128: one('X128'), X70: words('X70'), X84: one('X84'), X85: words('X85'), X124: one('X124'), X126: words('X126'),
    X172: words('X172'),
    X196: one('X196'), X197: one('X197'), X198: words('X198'), X199: words('X199'), X200: one('X200'),
    X201: words('X201'), X202: one('X202'), X203: words('X203'), X204: one('X204'),
  };
  return wCache;
}
const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => vals[k]);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  rover: uuid(1),
  dog: uuid(2),
  animal: uuid(3),
  schema: uuid(4),
  writtenContent: uuid(5),
  ownerNode: uuid(6),
  rhf: uuid(7),
  tagName: uuid(101),
  tagD: uuid(102), tagZ1: uuid(103), tagDesc: uuid(104), tagO: uuid(105), tagZ2: uuid(106), tagJson: uuid(107), tagN: uuid(108),
  change: uuid(201),
  person: uuid(301),
  placeholder: uuid(401),
  outside: uuid(501),
  missing: uuid(999),
};
const ELEMENT_ID = (n) => `4:48890623-5340-4776-a924-86eff079a7b4:${n}`;
const SCHEMA_NAME = 'JSON schema for the concept of written content';
const ROUTE_TEXT = `concepts.c-${K.dog}.elements`;
const LONG_VALUE = `${'v'.repeat(300)}TAIL_TEXT`;
const LONG_DESC = `${'d'.repeat(80)}MORE`;
// The placeholder tab's sentence, X269 until story node-reduction #1 retired it (ADR node-reduction/0001 Decision 7).
const PLACEHOLDER = 'Node reduction is not built yet. This tab is a placeholder.';

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const R500 = refused(500, 'failed', 'failed');
const R401 = refused(401, 'unauthorized', 'sign in');
const R403 = refused(403, 'not-allowed', 'forbidden');
const R404 = refused(404, 'unknown-node', 'No node in this graph has this tapestryKey.');
const nodeObj = (key, name, author = ASSISTANT) => ({ tapestryKey: key, name, address: `39999:${author}:${key}`, author, own: author === ASSISTANT });
const tagItem = (key, type, preview, length, owner) => ({ tapestryKey: key, type, preview, length, workedOutName: `${type} tag node of ${owner}` });

/** graph describe-properties' answers, by node (ADR Decision 2). */
function propertiesOf(key) {
  const p = (name, value, type) => ({ name, value, type });
  const S = 'STRING NOT NULL';
  const I = 'INTEGER NOT NULL';
  const answers = {
    [K.schema]: {
      node: nodeObj(K.schema, SCHEMA_NAME),
      labels: ['ListItem', 'JSONSchema', 'TapestryNode'],
      author: { as: 'assistant', pubkey: ASSISTANT },
      tags: {
        total: 7,
        items: [
          tagItem(K.tagD, 'd', 'written-content-schema', 22, SCHEMA_NAME),
          tagItem(K.tagDesc, 'description', LONG_DESC.slice(0, 80), LONG_DESC.length, SCHEMA_NAME),
          tagItem(K.tagJson, 'json', '{"word":{"name":"JSON schema for the concept of written content"},"jsonSchem', 4096, SCHEMA_NAME),
          tagItem(K.tagN, 'name', SCHEMA_NAME, SCHEMA_NAME.length, SCHEMA_NAME),
          tagItem(K.tagO, 'o', null, null, SCHEMA_NAME),
          tagItem(K.tagZ1, 'z', `39998:${ASSISTANT}:json-schema`, 83, SCHEMA_NAME),
          tagItem(K.tagZ2, 'z', `39998:${ASSISTANT}:written-content`, 87, SCHEMA_NAME),
        ],
      },
      properties: [
        p('created_at', 1795110103, I), p('kind', 39999, I), p('name', 'written content schema', S), p('pubkey', ASSISTANT, S),
        p('tapestryJsonUpdatedAt', 1797101930, I), p('tapestryKey', K.schema, S), p('tapestryValue', SCHEMA_NAME, S),
        p('uuid', `39999:${ASSISTANT}:written-content-schema`, S),
      ],
      neo4jId: ELEMENT_ID(5174),
    },
    [K.rover]: {
      node: nodeObj(K.rover, 'Rover', OTHER), labels: ['TapestryNode', 'NostrEvent', 'ListItem'], author: { as: 'another', pubkey: OTHER },
      tags: { total: 0, items: [] }, properties: [p('name', 'Rover', S), p('tapestryKey', K.rover, S)], neo4jId: ELEMENT_ID(11),
    },
    [K.ownerNode]: {
      node: nodeObj(K.ownerNode, 'owner made', OWNER), labels: ['TapestryNode'], author: { as: 'owner', pubkey: OWNER },
      tags: { total: 0, items: [] }, properties: [p('tapestryKey', K.ownerNode, S)], neo4jId: ELEMENT_ID(12),
    },
    [K.tagName]: {
      node: nodeObj(K.tagName, null), labels: ['NostrEventTag', 'TapestryNode'], author: { as: 'none', pubkey: null },
      tags: { total: 0, items: [] },
      properties: [p('tapestryKey', K.tagName, S), p('type', 'name', S), p('uuid', `tag:${K.tagName}`, S), p('value', LONG_VALUE, S)],
      neo4jId: ELEMENT_ID(24593),
    },
    [K.change]: {
      node: nodeObj(K.change, null), labels: ['TapestryNode', 'GraphChange'], author: { as: 'none', pubkey: null }, tags: { total: 0, items: [] },
      properties: [p('at', '2026-12-08T20:14:00.000Z', S), p('byPubkey', OWNER, S), p('operation', 'graph update-node', S), p('tapestryKey', K.change, S)],
      neo4jId: ELEMENT_ID(30),
    },
    [K.person]: {
      node: nodeObj(K.person, null), labels: ['TapestryNode', 'NostrUser'], author: { as: 'none', pubkey: null }, tags: { total: 0, items: [] },
      properties: [p('pubkey', PERSON_KEY, S), p('tapestryKey', K.person, S)], neo4jId: ELEMENT_ID(40),
    },
    [K.placeholder]: {
      node: nodeObj(K.placeholder, null, OTHER), labels: ['TapestryNode', 'NostrEvent'], author: { as: 'another', pubkey: OTHER }, tags: { total: 0, items: [] },
      properties: [p('tapestryKey', K.placeholder, S)], neo4jId: ELEMENT_ID(50),
    },
    [K.outside]: {
      node: nodeObj(K.outside, 'Stray Item'), labels: ['TapestryNode', 'ListItem'], author: { as: 'assistant', pubkey: ASSISTANT }, tags: { total: 0, items: [] },
      properties: [p('name', 'Stray Item', S), p('tapestryKey', K.outside, S)], neo4jId: ELEMENT_ID(60),
    },
  };
  return answers[key] ? ok(answers[key]) : R404;
}

function makeFetch(overrides = {}) {
  const calls = [];
  const counts = {};
  const next = async (kind, fn) => {
    const ov = overrides[kind];
    if (ov !== undefined) {
      const idx = counts[kind] || 0;
      counts[kind] = idx + 1;
      const val = Array.isArray(ov) ? ov[Math.min(idx, ov.length - 1)] : ov;
      if (val && typeof val.then === 'function') {
        const res = await val;
        if (res !== undefined && res !== null) return res;
      } else if (typeof val === 'function') {
        const res = val(calls[calls.length - 1].query);
        if (res !== undefined && res !== null) return res;
      } else if (val !== null) return val;
    }
    return fn(calls[calls.length - 1].query);
  };

  const concept = (key, name) => ({ tapestryKey: key, name });
  function validationNodes(q) {
    const node = q.get('node');
    if (node === K.rover) {
      return ok({
        node: nodeObj(K.rover, 'Rover', OTHER), pov: POV,
        concepts: [concept(K.dog, 'dog'), concept(K.animal, 'animal')], validationNodes: [],
        place: { as: 'element', concept: concept(K.dog, 'dog') },
      });
    }
    if (node === K.schema) {
      return ok({
        node: nodeObj(K.schema, SCHEMA_NAME), pov: POV, concepts: [concept(K.writtenContent, 'json schema')], validationNodes: [],
        place: { as: 'jsonSchema', concept: concept(K.writtenContent, 'written content') },
      });
    }
    if (node === K.ownerNode) {
      return ok({ node: nodeObj(K.ownerNode, 'owner made', OWNER), pov: POV, concepts: [concept(K.dog, 'dog')], validationNodes: [], place: { as: 'element', concept: concept(K.dog, 'dog') } });
    }
    if (node === K.change || node === K.missing) return R404;
    return ok({ node: nodeObj(node, node === K.outside ? 'Stray Item' : null), pov: POV, concepts: [], validationNodes: [], place: null });
  }

  function describeNonWord(q) {
    const node = q.get('node');
    const base = (key, kind, workedOutName, extra) => ok({ node: nodeObj(key, kind === 'outside' ? 'Stray Item' : null), kind, workedOutName, pov: POV, ...extra });
    if (node === K.tagName) return base(K.tagName, 'tag-node', 'name tag node of The RHF probability interpretation', { tag: { type: 'name', value: LONG_VALUE, belongsTo: nodeObj(K.rhf, 'The RHF probability interpretation') } });
    if (node === K.change) {
      return base(K.change, 'change-entry', 'graph update-node · 8 Dec 2026, 20:14 UTC', {
        change: { at: '2026-12-08T20:14:00.000Z', date: '8 Dec 2026, 20:14 UTC', byRole: 'owner', operation: 'graph update-node', keys: [K.rover], changes: [], batch: null, ruling: null },
      });
    }
    if (node === K.person) return base(K.person, 'person-node', 'person 9f8e7d6c…', { person: { pubkeyPrefix: '9f8e7d6c' } });
    if (node === K.placeholder) return base(K.placeholder, 'placeholder', 'placeholder for dog', { placeholder: { address: `39998:${OTHER}:rabbit-breed`, header: nodeObj(K.dog, 'dog') } });
    if (node === K.outside) return base(K.outside, 'outside', null, { outside: { isHeader: false, names: null, description: null } });
    if (Object.values(K).includes(node) && ![K.missing].includes(node)) return base(node, 'word', null, {});
    return R404;
  }

  const handlers = {
    'list-validation-nodes': validationNodes,
    'describe-non-word': describeNonWord,
    'describe-properties': (q) => propertiesOf(q.get('node')),
    'describe-part': (q) => ok({ node: nodeObj(q.get('node'), SCHEMA_NAME), pov: POV, role: null, concept: null }),
    'lookup-nodes': (q) => ok({ pov: POV, nodes: q.getAll('nodes').map((k) => ({ tapestryKey: k, exists: k === K.rover, name: k === K.rover ? 'Rover' : null, workedOutName: null, kind: k === K.rover ? 'word' : null })) }),
    'list-relationships': (q) => ok({ node: nodeObj(q.get('node'), null), type: q.get('type'), direction: 'in', pov: POV, kept: 0, leftOut: 0, tagsLeftOut: 0, relationships: [], cursor: null }),
    'list-node-relationships': (q) => ok({ node: nodeObj(q.get('node'), null), pov: POV, relationships: [], cursor: null, kept: 0, leftOut: 0, tags: 0 }),
    'list-node-fields': (q) => ok({ node: q.get('node'), pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [], enumerated: [] }),
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'check-node': (q) => ok({ node: q.get('node'), pov: POV, checks: [] }),
    // Story node-reduction #1: the tab "Node reduction" reads its checklist (ADR node-reduction/0001 Decision 1), with
    // the answer and the word's data that story node-reduction-verdict #1 adds (ADR node-reduction-verdict/0001 Decision 1)
    // and the sixth data row and the Atoms that its story #2 adds (ADR node-reduction-verdict/0002 Decision 4).
    'check-reduction-readiness': (q) => ok({ node: q.get('node'), pov: POV, json: 'held', word: { outcome: 'unchecked', cause: 'no-schemas', failing: 0, unchecked: 0, total: 0 }, schemas: [],
      reducible: { outcome: 'unchecked', notPassing: 1, total: 6 },
      data: {
        structure: { outcome: 'passes', cause: null, as: null, concept: null }, propertyNodes: { outcome: 'passes', cause: null, fields: [], unreadable: 0 },
        noLists: { outcome: 'passes', cause: null, fields: [] }, keyLengths: { outcome: 'passes', cause: null, fields: [] },
        textValues: { outcome: 'passes', causes: [] }, nostrFacts: { outcome: 'unchecked', cause: 'not-worked-out' },
      }, atoms: { count: 0, match: null, fits: null } }),
    'list-node-links': (q) => ok({ node: q.get('node'), pov: POV, targets: [] }),
    resolve: (q) => ok({ candidate: { tapestryKey: q.get('node'), name: 'Rover' } }),
  };

  async function fetch(url, init = {}) {
    const u = new URL(url, ORIGIN);
    const parts = u.pathname.split('/').filter(Boolean);
    const kind = parts[parts.length - 1];
    calls.push({ kind, method: init.method || 'GET', query: u.searchParams });
    const raw = await next(kind, handlers[kind] || (() => refused(404, 'unknown')));
    return { status: raw.__status, ok: raw.__status >= 200 && raw.__status < 300, json: async () => JSON.parse(JSON.stringify(raw.body)) };
  }
  return { fetch, calls };
}

function hold() {
  let resolve;
  const p = new Promise((r) => { resolve = r; });
  p.release = (v) => resolve(v);
  return p;
}

const segsOf = (p) => String(p || '/').split('/').filter(Boolean);
function matchRoute(pattern, segs, i) {
  if (pattern === '*') return { matched: true, params: { '*': segs.slice(i).join('/') }, used: segs.length - i };
  const p = segsOf(pattern);
  if (i + p.length > segs.length) return null;
  const params = {};
  for (let j = 0; j < p.length; j += 1) {
    if (p[j].startsWith(':')) params[p[j].slice(1)] = decodeURIComponent(segs[i + j]);
    else if (p[j] !== segs[i + j]) return null;
  }
  return { matched: true, params, used: p.length };
}
function matchRoutes(tree, pathname, i = 0, parents = []) {
  const segs = segsOf(pathname);
  for (const r of tree) {
    if (r.index) { if (i === segs.length) return [...parents, { route: r, params: {}, pathnameBase: pathname }]; continue; }
    const m = matchRoute(r.path, segs, i);
    if (!m) continue;
    const base = `/${segs.slice(0, i + m.used).join('/')}`;
    const entry = { route: r, params: m.params, pathnameBase: base };
    if (r.children) { const sub = matchRoutes(r.children, pathname, i + m.used, [...parents, entry]); if (sub) return sub; }
    else if (i + m.used === segs.length || r.path === '*') return [...parents, entry];
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, state: null, key: 'default' }], at: 0, version: 0, listeners: new Set() };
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
    tell();
  };
  r.back = () => { if (r.at > 0) { r.at -= 1; tell(); } };
  return r;
}
function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    const out = segsOf(m.pathnameBase);
    for (const seg of s.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}`;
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
  const LINK_ONLY = ['to', 'replace', 'state', 'end'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press2(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname === href.split('?')[0];
    const cls = typeof props.className === 'function' ? props.className({ isActive: cur }) : props.className;
    const go = press2(href, props.replace, props.state);
    return h('a', {
      ...rest(props), className: cls, 'aria-current': cur ? 'page' : undefined, href,
      onClick: (e) => { if (props.onClick) props.onClick(e); go(e); },
    }, props.children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
    return null;
  }
  const module = {
    __esModule: true, Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => ({ ...useRoute().matches[useRoute().depth].params }),
    useLocation: () => r.location(),
    useSearchParams: () => [new URLSearchParams(r.location().search), (next, opts) => {
      const qs = new URLSearchParams(typeof next === 'function' ? next(new URLSearchParams(r.location().search)) : next).toString();
      r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, opts || {});
    }],
    useNavigate: () => (to, opts = {}) => r.go(resolveTo(to, useRoute()), opts),
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) return null;
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
/** A clipboard that records each write and answers as the test says ('ok' or 'refuse'). */
function makeClipboard() {
  const cb = { writes: [], mode: 'ok' };
  cb.writeText = (s) => { cb.writes.push(s); return cb.mode === 'ok' ? Promise.resolve() : Promise.reject(new Error('NotAllowedError')); };
  return cb;
}
/** setTimeout that parks every timer of a second or more until the test fires it, and runs the rest. */
function makeTimers() {
  const realSet = setTimeout;
  const realClear = clearTimeout;
  const t = { parked: new Map(), next: 1 };
  t.setTimeout = (fn, ms, ...args) => {
    if (Number(ms) >= 1000) { const id = `parked-${t.next++}`; t.parked.set(id, { fn, ms: Number(ms), args }); return id; }
    return realSet(fn, ms, ...args);
  };
  t.clearTimeout = (id) => { if (t.parked.has(id)) t.parked.delete(id); else realClear(id); };
  t.fire = (ms) => {
    const due = [...t.parked.entries()].filter(([, x]) => x.ms === ms);
    for (const [id, x] of due) { t.parked.delete(id); x.fn(...x.args); }
    return due.length;
  };
  return t;
}
function fakeWindow(fetch, clipboard, timers) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const navigator = { clipboard, userAgent: 'node' };
  const win = {
    document: doc, fetch, navigator, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: ORIGIN, pathname: '/explorer', search: '', hash: '', href: `${ORIGIN}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { doc, win, navigator };
}
async function open(o = {}) {
  const p = { status: [], router: makeRouter(o.at) };
  p.f = makeFetch(o.answers || {});
  p.clipboard = makeClipboard();
  p.timers = makeTimers();
  const { win, doc, navigator } = fakeWindow(p.f.fetch, o.noClipboard ? undefined : p.clipboard, p.timers);
  // The window's address follows the router, so a page that reads window.location reads where it is.
  p.router.subscribe(() => { const l = p.router.location(); win.location.pathname = l.pathname; win.location.search = l.search; win.location.href = `${ORIGIN}${l.pathname}${l.search}`; });
  { const l = p.router.location(); win.location.pathname = l.pathname; win.location.search = l.search; win.location.href = `${ORIGIN}${l.pathname}${l.search}`; }
  p.restore = install({ window: win, document: doc, navigator, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver, setTimeout: p.timers.setTimeout, clearTimeout: p.timers.clearTimeout });
  try {
    const ref = { router: p.router };
    p.env = jsxEnv({
      stubs: (h) => {
        const router = routerModule(h, ref);
        return {
          'react-router-dom': router.module,
          'pages/explorer/ds/Button': { __esModule: true, Button: (pr) => h('button', pr, pr.children) },
          'pages/explorer/ds/Card': { __esModule: true, Card: (pr) => h('div', { ...pr, 'data-ds': 'Card' }, pr.children) },
        };
      },
    });
    ref.React = p.env.React;
    const mod = p.env.load(ROUTES);
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    const trailMod = p.env.load(path.join(EXPLORER, 'useTrail.js'));
    const Trail = p.env.load(path.join(EXPLORER, 'Trail.jsx')).default;
    const router = routerModule(p.env.h, ref);
    const { Outlet } = router.module;
    const context = { onReadStatus: (s) => { p.status.push(s); } };
    function Shell() {
      const t = trailMod.useTrail({ active: true, onReadStatus: context.onReadStatus });
      return p.env.h('div', { className: 'explorer' },
        p.env.h(Trail, { items: t.items, onMore: t.onMore }),
        p.env.h(trailMod.TrailContext.Provider, { value: t.links }, p.env.h(Outlet, { context })));
    }
    ref.tree = [{ path: '/explorer', element: p.env.h(Shell), children: routes }];
    await p.env.mount(p.env.h(router.RouterRoot));
    await calm(p);
    return p;
  } catch (err) { p.restore(); throw err; }
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => String(e && e.message).split(NL)[0]))}`);
  } finally { p.restore(); }
}

// ── reading the tree ───────────────────────────────────────────────────────────────────────────────────────────────

const press = async (p, el, what) => {
  assert(el && el.props && typeof el.props.onClick === 'function', `test: ${what} is there to press`);
  el.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} });
  await calm(p);
};
const body = (p) => flat(text(p.env.tree));
const cls = (x) => String((x && x.props && x.props.className) || '');
const linksNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === label);
const buttonsNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === label);
const h1s = (tree) => all(tree, (x) => isNode(x) && x.type === 'h1').map((h) => flat(text(h)));
const navs = (tree) => all(tree, (x) => isNode(x) && x.type === 'nav');
const navNamed = (tree, label) => navs(tree).find((n) => n.props['aria-label'] === label) || null;
const trailText = (p) => { const n = navNamed(p.env.tree, 'Where you are'); return n ? flat(text(n)) : null; };
const here = (p) => p.router.here();
const qOf = (href) => new URL(href, ORIGIN).searchParams;
const pathOf = (href) => new URL(href, ORIGIN).pathname;
/** The kind line over the title: the paragraph that holds the kind line's first word set apart (KindLine.jsx). */
const kindLineOf = (tree) => {
  const ps = all(tree, (x) => isNode(x) && x.type === 'p' && all(x, (y) => isNode(y) && cls(y).includes('explorer-kind-word')).length > 0);
  return ps.length ? flat(text(ps[0])) : null;
};
/** The smallest part of the page whose text starts with `label` and holds more: the row a label heads. */
function rowOf(tree, label) {
  // The table of raw properties holds a row "tapestryKey" too; a label of the field list is looked for outside it.
  const raw = new Set();
  for (const t of all(tree, (x) => isNode(x) && x.type === 'table' && all(x, (y) => isNode(y) && y.type === 'th' && flat(text(y)) === W().X203[0]).length > 0)) {
    for (const x of all(t, isNode)) raw.add(x);
    raw.add(t);
  }
  const hits = all(tree, (x) => isNode(x) && !raw.has(x) && x.type !== 'table' && x.type !== 'tbody' && flat(text(x)).startsWith(label) && flat(text(x)) !== label);
  hits.sort((a, b) => flat(text(a)).length - flat(text(b)).length);
  return hits[0] || null;
}
const advancedAddress = (key, extra = {}) => {
  const q = new URLSearchParams();
  if (extra.from) q.set('from', extra.from);
  q.set('advanced', extra.tab || 'properties');
  if (extra.route) q.set('route', extra.route);
  return `/explorer/node/${key}?${q.toString()}`;
};
const isAdvancedHref = (href, key) => pathOf(href) === `/explorer/node/${key}` && qOf(href).get('advanced') === 'properties';

// ── AP tests ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('AP1 [AC1]: on a word, "Advanced" is the last link of the tab row; it opens Advanced at the node\'s own path with from and route kept and advanced=properties, adding a history entry; the head shows the node page\'s kind line, its name, X196 and "Back to {name}"; no switch, no mark, no tier line; the trail is unchanged; Back returns', async () => {
  const w = W();
  const start = `/explorer/node/${K.rover}?from=${K.dog}&route=${ROUTE_TEXT}`;
  await withPage({ at: start }, async (p) => {
    const kindBefore = kindLineOf(p.env.tree);
    const trailBefore = trailText(p);
    assert(kindBefore && trailBefore, `test bug: the word's page shows a kind line and a trail; got ${show([kindBefore, trailBefore])}`);
    const seenFrom = w.X124.split('{concept}')[0].trim();
    assert(body(p).includes(seenFrom), `test bug: the word with two concepts shows its "Seen from" switch (${seenFrom}) on its page`);
    const tabs = navNamed(p.env.tree, fill(w.L4, { name: 'Rover' }));
    assert(tabs, `AP1: the word's tab row, a nav named "${fill(w.L4, { name: 'Rover' })}" (L4)`);
    const tabLinks = all(tabs, (x) => isNode(x) && x.type === 'a');
    const adv = tabLinks[tabLinks.length - 1];
    assert(adv && flat(text(adv)) === w.X126[2], `AP1: "Advanced" (X126) is the last link of the tab row (${ADR} Decision 8); got ${show(tabLinks.map((a) => flat(text(a))))}`);
    const href = adv.props.href;
    assert(isAdvancedHref(href, K.rover) && qOf(href).get('from') === K.dog && qOf(href).get('route') === ROUTE_TEXT,
      `AP1: its address is the node's own path with from, advanced=properties and route (${ADR} Decision 1); got ${show(href)}`);
    const x128 = linksNamed(p.env.tree, w.X128);
    assert(x128.length === 1 && isAdvancedHref(x128[0].props.href, K.rover) && qOf(x128[0].props.href).get('from') === K.dog && qOf(x128[0].props.href).get('route') === ROUTE_TEXT,
      `AP1: at Tier 1, X128 "${w.X128}" is a link to the same place (${ADR} Decision 8); got ${show(x128.map((a) => a.props.href))}`);
    const at0 = p.router.at;
    const calls0 = p.f.calls.length;
    await press(p, adv, '"Advanced"');
    assert(p.router.at === at0 + 1, `AP1: a press adds a history entry (story: "The browser's Back from Advanced returns to the page before"); entries ${show(p.router.entries.map((e) => e.path))}`);
    assert(isAdvancedHref(here(p), K.rover) && qOf(here(p)).get('from') === K.dog && qOf(here(p)).get('route') === ROUTE_TEXT, `AP1: Advanced's address keeps from and route; at ${here(p)}`);
    assert(kindLineOf(p.env.tree) === kindBefore, `AP1: Advanced shows the node's own kind line, the one its page shows (K26); got ${show(kindLineOf(p.env.tree))}, want ${show(kindBefore)}`);
    assert(show(h1s(p.env.tree)) === show(['Rover']), `AP1: the title is the node's name; got ${show(h1s(p.env.tree))}`);
    assert(body(p).includes(w.X196), `AP1: X196 "${w.X196}" stands in the head`);
    const back = linksNamed(p.env.tree, fill(w.X197, { name: 'Rover' }))[0];
    assert(back && pathOf(back.props.href) === `/explorer/node/${K.rover}` && qOf(back.props.href).get('advanced') === null
      && qOf(back.props.href).get('from') === K.dog && qOf(back.props.href).get('route') === ROUTE_TEXT,
    `AP1: "Back to Rover" (X197) opens the node's page on Overview with route and from kept (${ADR} Decision 1); got ${show(back && back.props.href)}`);
    assert(!body(p).includes(seenFrom), 'AP1: Advanced has no "Seen from" switch');
    assert(all(p.env.tree, (x) => isNode(x) && (cls(x).includes('explorer-tier-line') || cls(x).includes('explorer-mark'))).length === 0, 'AP1: Advanced has no tier line and no mark');
    const later = p.f.calls.slice(calls0).map((c) => c.kind);
    assert(!later.some((k) => ['check-node', 'list-node-fields', 'list-node-relationships', 'list-node-links'].includes(k)) && later.includes('describe-properties'),
      `AP1: Advanced sends describe-properties and no check, Overview or Relationships read (${ADR} Decision 3); sent ${show(later)}`);
    assert(trailText(p) === trailBefore, `AP1: the trail is the node page's trail, with no step added (B13 rule h); got ${show(trailText(p))}, want ${show(trailBefore)}`);
    await press(p, back, '"Back to Rover"');
    assert(here(p) === start || (pathOf(here(p)) === `/explorer/node/${K.rover}` && qOf(here(p)).get('advanced') === null), `AP1: "Back to Rover" opens the node's page; at ${here(p)}`);
    assert(trailText(p) === trailBefore, `AP1: and its trail as it was; got ${show(trailText(p))}`);
    p.router.back();
    await calm(p);
    assert(isAdvancedHref(here(p), K.rover) && body(p).includes(w.X196), `AP1: the browser's Back returns to Advanced; at ${here(p)}`);
  });
});

test('AP2 [AC1, AC2]: a tag node, a person node, a placeholder and a node outside every concept end their tab row with "Advanced"; a change entry\'s solo "Advanced" is a link; each opens Advanced with its own kind line, its worked-out name with X84 or its name, X196 and "Back to {name}", with no tab row and no "Stored JSON"', async () => {
  const w = W();
  const cases = [
    { key: K.tagName, title: 'name tag node of The RHF probability interpretation', kind: w.K21, worked: true },
    { key: K.person, title: 'person 9f8e7d6c…', kind: w.K23, worked: true },
    { key: K.placeholder, title: 'placeholder for dog', kind: w.K24, worked: true },
    { key: K.outside, title: 'Stray Item', kind: w.K27, worked: false },
    { key: K.change, title: 'graph update-node · 8 Dec 2026, 20:14 UTC', kind: w.K22, worked: true, solo: true },
  ];
  for (const c of cases) {
    await withPage({ at: `/explorer/node/${c.key}` }, async (p) => {
      const name = `${c.title}`;
      const kindBefore = kindLineOf(p.env.tree);
      const trailBefore = trailText(p);
      assert(kindBefore && trailBefore && show(h1s(p.env.tree)) === show([name]), `test bug (${name}): its page shows a kind line, a trail and its title; got ${show([kindBefore, trailBefore, h1s(p.env.tree)])}`);
      let adv;
      if (c.solo) {
        const found = linksNamed(p.env.tree, w.X126[2]);
        assert(found.length === 1 && !navs(p.env.tree).some((n) => all(n, (x) => x === found[0]).length > 0),
          `AP2 (${name}): a change entry's "Advanced" is one link, standing alone, in no tab row (${ADR} Decision 8); got ${found.length}`);
        adv = found[0];
      } else {
        const tabs = navNamed(p.env.tree, fill(w.L4, { name }));
        const links = tabs ? all(tabs, (x) => isNode(x) && x.type === 'a') : [];
        adv = links[links.length - 1];
        assert(adv && flat(text(adv)) === w.X126[2], `AP2 (${name}): "Advanced" is the last link of the tab row; got ${show(links.map((a) => flat(text(a))))}`);
      }
      assert(isAdvancedHref(adv.props.href, c.key), `AP2 (${name}): "Advanced" opens /explorer/node/{key}?advanced=properties; got ${show(adv.props.href)}`);
      await press(p, adv, `"Advanced" of ${name}`);
      assert(kindBefore === flat(c.kind), `test bug (${name}): its page's kind line is ${show(c.kind)}; got ${show(kindBefore)}`);
      assert(kindLineOf(p.env.tree) === kindBefore,
        `AP2 (${name}): the node's own kind line; got ${show(kindLineOf(p.env.tree))}, want ${show(kindBefore)}`);
      assert(show(h1s(p.env.tree)) === show([name]), `AP2 (${name}): the title; got ${show(h1s(p.env.tree))}`);
      if (c.worked) assert(body(p).includes(w.X84), `AP2 (${name}): X84 "${w.X84}" under a worked-out name`);
      assert(body(p).includes(w.X196) && linksNamed(p.env.tree, fill(w.X197, { name })).length === 1, `AP2 (${name}): X196 and "Back to ${name}"`);
      assert(!navs(p.env.tree).some((n) => String(n.props['aria-label'] || '').startsWith('Tabs of')) && !body(p).includes(w.X198[1]),
        `AP2 (${name}): no tab row and no "${w.X198[1]}" for a node that is not a word (${ADR} Decision 3)`);
      assert(rowOf(p.env.tree, w.X199[0]), `AP2 (${name}): "Neo4j properties" shows: the row "${w.X199[0]}"`);
      assert(trailText(p) === trailBefore, `AP2 (${name}): the trail unchanged; got ${show(trailText(p))}, want ${show(trailBefore)}`);
    });
  }
});

test('AP3 [AC2]: a word\'s Advanced has a tab row named L4 with "Neo4j properties" in view, "Stored JSON" as a link to ?advanced=stored and "Node reduction" as a link to ?advanced=reduction; /relationships?advanced=properties and unknown values open "Neo4j properties"', async () => {
  const w = W();
  for (const at of [advancedAddress(K.schema), `${advancedAddress(K.schema).replace('advanced=properties', 'advanced=unknown')}`, `/explorer/node/${K.schema}/relationships?advanced=properties`]) {
    await withPage({ at }, async (p) => {
      const tabs = navNamed(p.env.tree, fill(w.L4, { name: SCHEMA_NAME }));
      assert(tabs, `AP3 (${at}): the tab row, a nav named "${fill(w.L4, { name: SCHEMA_NAME })}" (${ADR} Decision 3); navs ${show(navs(p.env.tree).map((n) => n.props['aria-label']))}`);
      const cur = linksNamed(tabs, w.X198[0]);
      assert(cur.length === 1 && cur[0].props['aria-current'] === 'page' && isAdvancedHref(cur[0].props.href, K.schema),
        `AP3 (${at}): "${w.X198[0]}" is a link to its own address, the tab in view; got ${show(cur.map((a) => a.props))}`);
      const storedLinks = linksNamed(tabs, w.X198[1]);
      assert(storedLinks.length === 1 && qOf(storedLinks[0].props.href).get('advanced') === 'stored' && !storedLinks[0].props['aria-current'],
        `AP3 (${at}): "${w.X198[1]}" is a link to ?advanced=stored (story 18); got ${show(storedLinks.map((a) => a.props))}`);
      const reductionLinks = linksNamed(tabs, w.X198[2]);
      assert(reductionLinks.length === 1 && qOf(reductionLinks[0].props.href).get('advanced') === 'reduction' && !reductionLinks[0].props['aria-current'],
        `AP3 (${at}): "${w.X198[2]}" is a link to ?advanced=reduction, the third tab; got ${show(reductionLinks.map((a) => a.props))}`);
      assert(rowOf(p.env.tree, w.X199[0]) && !linksNamed(p.env.tree, w.X126[1]).length, `AP3 (${at}): "Neo4j properties" shows, not the Relationships tab`);
    });
  }
});

test('AP4 [AC3, AC7]: "tapestryKey" shows the key whole in mono with "Copy key"; "Address of this node" shows the short address with "Copy link" and X200; each copies its own text, reads X14 for two seconds, and shows X15 when the browser refuses or has no clipboard; "Labels" shows each label as a square tag, as stored', async () => {
  const w = W();
  const short = `${ORIGIN}/explorer/node/${K.schema}`;
  await withPage({ at: advancedAddress(K.schema, { from: K.writtenContent, route: ROUTE_TEXT }) }, async (p) => {
    const keyRow = rowOf(p.env.tree, w.X199[0]);
    assert(keyRow && all(keyRow, (x) => isNode(x) && cls(x).includes('mono') && flat(text(x)) === K.schema).length >= 1,
      `AP4: "${w.X199[0]}" shows the key whole, in mono; got ${show(keyRow && flat(text(keyRow)))}`);
    const copyKey = buttonsNamed(keyRow, w.X199[1])[0];
    await press(p, copyKey, `"${w.X199[1]}"`);
    assert(show(p.clipboard.writes) === show([K.schema]), `AP4: "Copy key" copies the key; wrote ${show(p.clipboard.writes)}`);
    assert(buttonsNamed(rowOf(p.env.tree, w.X199[0]), w.X14).length === 1 && [...p.timers.parked.values()].some((t) => t.ms === 2000),
      `AP4: "Copy key" reads "${w.X14}" (X14) for two seconds; parked ${show([...p.timers.parked.values()].map((t) => t.ms))}`);
    p.timers.fire(2000);
    await calm(p);
    assert(buttonsNamed(rowOf(p.env.tree, w.X199[0]), w.X199[1]).length === 1, 'AP4: two seconds later it reads "Copy key" again');

    const addrRow = rowOf(p.env.tree, w.X199[2]);
    assert(addrRow && all(addrRow, (x) => isNode(x) && cls(x).includes('mono') && flat(text(x)) === short).length >= 1 && flat(text(addrRow)).includes(w.X200),
      `AP4: "${w.X199[2]}" shows ${short} in mono, and X200 under it (${ADR} Decision 4); got ${show(addrRow && flat(text(addrRow)))}`);
    await press(p, buttonsNamed(addrRow, w.X13)[0], `"${w.X13}"`);
    assert(p.clipboard.writes[1] === short, `AP4: "Copy link" copies the short address, not the address in view (${here(p)}); wrote ${show(p.clipboard.writes[1])}`);
    assert(buttonsNamed(rowOf(p.env.tree, w.X199[2]), w.X14).length === 1, `AP4: "Copy link" reads "${w.X14}"`);
    p.timers.fire(2000);
    await calm(p);
    p.clipboard.mode = 'refuse';
    await press(p, buttonsNamed(rowOf(p.env.tree, w.X199[0]), w.X199[1])[0], '"Copy key", refused');
    assert(flat(text(rowOf(p.env.tree, w.X199[0]))).includes(w.X15), `AP4: when the browser refuses, X15 "${w.X15}" stands beside "Copy key"`);
    assert(!flat(text(rowOf(p.env.tree, w.X199[2]))).includes(w.X15), 'AP4: and only beside the button pressed');

    const labels = rowOf(p.env.tree, w.X199[3]);
    // The class as a whole token, as tapestry-explorer-word's hasClass reads it: the wrapper explorer-square-tags is no
    // tag (corrected at Implementation).
    const tags = labels ? all(labels, (x) => isNode(x) && cls(x).split(/\s+/).includes('explorer-square-tag')).map((x) => flat(text(x))) : [];
    assert(show(tags) === show(['ListItem', 'JSONSchema', 'TapestryNode']), `AP4: "Labels" shows each label as a square tag, in the order the graph stores them; got ${show(tags)}`);
  });
  await withPage({ at: advancedAddress(K.schema), noClipboard: true }, async (p) => {
    await press(p, buttonsNamed(rowOf(p.env.tree, W().X199[2]), W().X13)[0], '"Copy link" with no clipboard');
    assert(flat(text(rowOf(p.env.tree, W().X199[2]))).includes(W().X15), 'AP4: a browser with no clipboard shows X15');
  });
});

test('AP5 [AC4]: "Author on record" reads X201 by the read\'s answer, the key cut to 8 characters where one is recorded, and X202 under every value; a word\'s own page says nothing of its author', async () => {
  const w = W();
  const cases = [
    [K.schema, w.X201[0], `${ASSISTANT.slice(0, 8)}…`],
    [K.ownerNode, w.X201[1], `${OWNER.slice(0, 8)}…`],
    [K.rover, w.X201[2], `${OTHER.slice(0, 8)}…`],
    [K.tagName, w.X201[3], null],
    [K.person, w.X201[3], null],
    [K.change, w.X201[3], null],
  ];
  for (const [key, value, cut] of cases) {
    await withPage({ at: advancedAddress(key) }, async (p) => {
      const row = rowOf(p.env.tree, w.X199[4]);
      const t = row ? flat(text(row)) : '';
      assert(t.includes(value) && t.includes(w.X202), `AP5 (${value}): the row reads "${value}" with X202 under it; got ${show(t)}`);
      if (cut) assert(all(row, (x) => isNode(x) && cls(x).includes('mono') && flat(text(x)) === cut).length === 1, `AP5 (${value}): then the key cut, "${cut}", in mono; got ${show(t)}`);
      else assert(!/[0-9a-f]{8}…/.test(t), `AP5 (${value}): no key follows "No author recorded"; got ${show(t)}`);
      assert(!t.includes(PERSON_KEY.slice(0, 8)), 'AP5: a person node\'s key is never shown as its author');
    });
  }
  await withPage({ at: `/explorer/node/${K.rover}?from=${K.dog}` }, async (p) => {
    assert(!body(p).includes(w.X199[4]) && !w.X201.some((v) => body(p).includes(v)), 'AP5: a word\'s own page says nothing of its author (D36)');
  });
});

test('AP6 [AC5]: "Tag nodes · {n}" lists each tag node as a link to its page, its worked-out name as its words, its value\'s first 80 characters in mono under it with "…" when longer, none for the json tag node, named by L25; no row when the node has none', async () => {
  const w = W();
  await withPage({ at: advancedAddress(K.schema) }, async (p) => {
    const row = rowOf(p.env.tree, fill(w.X199[5], { n: 7 }));
    assert(row, `AP6: the row "${fill(w.X199[5], { n: 7 })}"`);
    const links = all(row, (x) => isNode(x) && x.type === 'a');
    const of = `tag node of ${SCHEMA_NAME}`;
    const wantWords = [`d ${of}`, `description ${of}`, `json ${of}`, `name ${of}`, `o ${of}`, `z ${of}`, `z ${of}`];
    assert(show(links.map((a) => flat(text(a)))) === show(wantWords), `AP6: seven links, in the read's order, worded by W7; got ${show(links.map((a) => flat(text(a))))}`);
    const keys = [K.tagD, K.tagDesc, K.tagJson, K.tagN, K.tagO, K.tagZ1, K.tagZ2];
    assert(links.every((a, i) => pathOf(a.props.href) === `/explorer/node/${keys[i]}` && qOf(a.props.href).get('advanced') === null),
      `AP6: each opens its tag node's page; got ${show(links.map((a) => a.props.href))}`);
    const rt = flat(text(row));
    assert(rt.includes('written-content-schema') && rt.includes(`${'d'.repeat(80)}…`) && !rt.includes('MORE') && !rt.includes('{"word"'),
      `AP6: values drawn: whole up to 80 characters, then "…"; the json tag node's value not drawn; got ${show(rt)}`);
    const monos = all(row, (x) => isNode(x) && cls(x).includes('mono')).map((x) => flat(text(x)));
    assert(monos.includes('written-content-schema') && monos.includes(`${'d'.repeat(80)}…`), `AP6: each value in mono; got ${show(monos)}`);
    const dLink = links[0];
    assert(dLink.props['aria-label'] === fill(w.L25, { name: `d ${of}`, value: 'written-content-schema' }), `AP6: the d tag link is named by L25; got ${show(dLink.props['aria-label'])}`);
    const jsonLink = links[2];
    assert(!jsonLink.props['aria-label'] || jsonLink.props['aria-label'] === `json ${of}`, `AP6: the json tag link is named by its words alone; got ${show(jsonLink.props['aria-label'])}`);
    await press(p, dLink, 'the d tag node');
    assert(pathOf(here(p)) === `/explorer/node/${K.tagD}` && qOf(here(p)).get('advanced') === null, `AP6: the link opens the tag node's page; at ${here(p)}`);
  });
  await withPage({ at: advancedAddress(K.tagName) }, async (p) => {
    assert(!body(p).includes('Tag nodes ·'), 'AP6: a node with no tag nodes has no row "Tag nodes" (R3-AdvancedTagNode)');
  });
});

test('AP7 [AC6]: the raw properties under "Property" and "Value": names and values in mono, in the read\'s order; a timestamp with its readable date under it; a value over 300 characters cut, with "Show all" and "Show less"; the last row "Neo4j id" with the element id and X204', async () => {
  const w = W();
  await withPage({ at: advancedAddress(K.schema) }, async (p) => {
    const tables = all(p.env.tree, (x) => isNode(x) && x.type === 'table' && all(x, (y) => isNode(y) && y.type === 'th' && flat(text(y)) === w.X203[0]).length > 0);
    assert(tables.length === 1, `AP7: one table headed "${w.X203[0]}" and "${w.X203[1]}" (X203)`);
    const tbl = tables[0];
    const heads = all(tbl, (x) => isNode(x) && x.type === 'th' && flat(text(x)) === w.X203[1]);
    assert(heads.length === 1, `AP7: its second heading reads "${w.X203[1]}"`);
    const rows = all(tbl, (x) => isNode(x) && x.type === 'tr').slice(1);
    const names = rows.map((r) => flat(text(all(r, (y) => isNode(y) && (y.type === 'th' || y.type === 'td'))[0])));
    const want = ['created_at', 'kind', 'name', 'pubkey', 'tapestryJsonUpdatedAt', 'tapestryKey', 'tapestryValue', 'uuid', w.L23];
    assert(show(names) === show(want), `AP7: one row for each property, in the read's order, then "${w.L23}" (L23); got ${show(names)}`);
    const created = flat(text(rows[0]));
    assert(created.includes('1795110103') && created.includes('19 Nov 2026, 17:41 UTC'), `AP7: created_at shows the number and "19 Nov 2026, 17:41 UTC"; got ${show(created)}`);
    assert(flat(text(rows[4])).includes('1797101930') && flat(text(rows[4])).includes('12 Dec 2026, 18:58 UTC'), `AP7: tapestryJsonUpdatedAt shows "12 Dec 2026, 18:58 UTC"; got ${show(flat(text(rows[4])))}`);
    assert(!flat(text(rows[1])).includes('UTC'), 'AP7: kind is no timestamp');
    assert(all(rows[2], (x) => isNode(x) && cls(x).includes('mono')).length >= 2, 'AP7: a row\'s name and value are in mono');
    const last = flat(text(rows[rows.length - 1]));
    assert(last.includes(ELEMENT_ID(5174)) && last.includes(w.X204), `AP7: "Neo4j id" shows the element id whole and X204 under it (${ADR} Decision 6); got ${show(last)}`);
  });
  await withPage({ at: advancedAddress(K.tagName) }, async (p) => {
    const t0 = body(p);
    assert(t0.includes('v'.repeat(300)) && !t0.includes('TAIL_TEXT'), 'AP7: a value over 300 characters shows its first 300');
    await press(p, buttonsNamed(p.env.tree, w.X70[0])[0], `"${w.X70[0]}"`);
    assert(body(p).includes(`${'v'.repeat(300)}TAIL_TEXT`), `AP7: "${w.X70[0]}" shows it whole`);
    await press(p, buttonsNamed(p.env.tree, w.X70[1])[0], `"${w.X70[1]}"`);
    assert(!body(p).includes('TAIL_TEXT'), `AP7: "${w.X70[1]}" cuts it again`);
    assert(body(p).includes(ELEMENT_ID(24593)), 'AP7: the tag node\'s own element id');
  });
});

test('AP8 [AC7]: reading shows "Reading this node…"; a failed read shows X43 and "Try again", which reads again; a node gone shows the not-found card; 401 and 403 go to the gate', async () => {
  const w = W();
  const reading = fill(w.X85[3], { name: 'this node' });
  const hHead = hold();
  await withPage({ at: advancedAddress(K.schema), answers: { 'list-validation-nodes': hHead } }, async (p) => {
    assert(body(p).includes(reading), `AP8: while the head reads, "${reading}" (X85)`);
    hHead.release(null);
    await calm(p);
  });
  const h = hold();
  await withPage({ at: advancedAddress(K.schema), answers: { 'describe-properties': [h, null] } }, async (p) => {
    assert(body(p).includes(reading), `AP8: while describe-properties reads, "${reading}"`);
    h.release(R500);
    await calm(p);
    const failed = fill(w.X43, { name: 'this node' });
    assert(body(p).includes(failed), `AP8: a failed read shows "${failed}" (X43)`);
    const n = p.f.calls.filter((c) => c.kind === 'describe-properties').length;
    await press(p, buttonsNamed(p.env.tree, w.X33[0])[0], `"${w.X33[0]}"`);
    assert(p.f.calls.filter((c) => c.kind === 'describe-properties').length === n + 1 && rowOf(p.env.tree, w.X199[0]),
      'AP8: "Try again" reads again, and the tab shows');
  });
  await withPage({ at: advancedAddress(K.schema), answers: { 'describe-properties': R404 } }, async (p) => {
    assert(body(p).includes(w.X49), `AP8: a node gone between the two reads shows the not-found card (X49)`);
  });
  for (const [r, s] of [[R401, 401], [R403, 403]]) {
    await withPage({ at: advancedAddress(K.schema), answers: { 'describe-properties': r } }, async (p) => {
      assert(p.status.includes(s), `AP8: a ${s} goes to the gate; got ${show(p.status)}`);
      assert(!rowOf(p.env.tree, w.X199[0]), `AP8: and nothing of the graph shows (${s})`);
    });
  }
  await withPage({ at: advancedAddress(K.schema), answers: { 'list-validation-nodes': R403 } }, async (p) => {
    assert(p.status.includes(403) && !p.f.calls.some((c) => c.kind === 'describe-properties'), `AP8: the refusal stands before Advanced reads anything (${show(p.f.calls.map((c) => c.kind))})`);
  });
});

test('AP11: a word\'s Advanced at ?advanced=reduction has "Node reduction" in view and "Neo4j properties" as a plain link back; the placeholder sentence is gone and the tab reads graph check-reduction-readiness, not describe-properties (story node-reduction #1; test/tapestry-explorer-node-reduction.test.js holds its checklist); a node that is not a word opens "Neo4j properties" there, with no checklist read', async () => {
  const w = W();
  await withPage({ at: advancedAddress(K.schema, { tab: 'reduction' }) }, async (p) => {
    const tabs = navNamed(p.env.tree, fill(w.L4, { name: SCHEMA_NAME }));
    assert(tabs, 'AP11: the tab row stands on a word\'s Node reduction');
    const cur = linksNamed(tabs, w.X198[2]);
    assert(cur.length === 1 && cur[0].props['aria-current'] === 'page' && qOf(cur[0].props.href).get('advanced') === 'reduction',
      `AP11: "${w.X198[2]}" is the tab in view; got ${show(cur.map((a) => a.props))}`);
    const props = linksNamed(tabs, w.X198[0]);
    assert(props.length === 1 && !props[0].props['aria-current'] && isAdvancedHref(props[0].props.href, K.schema), `AP11: "${w.X198[0]}" is a plain link back; got ${show(props.map((a) => a.props))}`);
    assert(!body(p).includes(PLACEHOLDER), `AP11: the placeholder sentence "${PLACEHOLDER}" is gone (ADR node-reduction/0001 Decision 7: X269 is retired, and the checklist takes its place)`);
    assert(!rowOf(p.env.tree, w.X199[0]), 'AP11: no Neo4j properties field list on Node reduction');
    const kinds = p.f.calls.map((c) => c.kind);
    assert(kinds.filter((k) => k === 'check-reduction-readiness').length === 1 && !kinds.some((k) => k === 'describe-properties' || k === 'describe-stored-json'),
      `AP11: the tab sends graph check-reduction-readiness once, and neither describe-properties nor describe-stored-json (ADR node-reduction/0001 Decision 6); sent ${show(kinds)}`);
  });
  await withPage({ at: advancedAddress(K.outside, { tab: 'reduction' }) }, async (p) => {
    const kinds = p.f.calls.map((c) => c.kind);
    assert(rowOf(p.env.tree, w.X199[0]) && kinds.includes('describe-properties'), `AP11: a node that is not a word opens Neo4j properties on ?advanced=reduction; sent ${show(kinds)}`);
    assert(!kinds.includes('check-reduction-readiness') && !body(p).includes(PLACEHOLDER), `AP11: and sends no checklist read, and shows no placeholder; sent ${show(kinds)}`);
  });
});

test('AP9 [AC7]: AdvancedPage.jsx and CopyText.jsx exist, CopyLink.jsx uses CopyText, and explorer.css keeps the T8 rule: no .dark .explorer selector', () => {
  for (const f of ['AdvancedPage.jsx', 'CopyText.jsx']) assert(fs.existsSync(path.join(EXPLORER, f)), `AP9: ui/src/pages/explorer/${f} does not exist yet (${ADR} Implementation notes)`);
  const copyLink = fs.readFileSync(path.join(EXPLORER, 'CopyLink.jsx'), 'utf8');
  assert(/from '\.\/CopyText'/.test(copyLink), `AP9: CopyLink.jsx is CopyText with the address in view (${ADR} Decision 5)`);
  const css = fs.readFileSync(CSS, 'utf8');
  assert(!/\.dark\s+\.explorer/.test(css), 'AP9: never a .dark .explorer selector (T8); Light and Dark come from the tokens');
});

// The merge of staging into A11.17 dropped the closing brace of the rule before this story's block (TapestryProtocol/tapestry#450).
// Vite bundles every stylesheet into one file, so an unclosed rule here nests all the CSS after it, other pages' included.
test('AP10 [AC7]: explorer.css closes every block it opens, so no rule nests inside the one before it', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  const open = [];
  let line = 1;
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === '\n') line += 1;
    else if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const stop = end === -1 ? css.length : end + 2;
      line += (css.slice(i, stop).match(/\n/g) || []).length;
      i = stop - 1;
    } else if (ch === '"' || ch === "'") {
      const end = css.indexOf(ch, i + 1);
      i = end === -1 ? css.length : end;
    } else if (ch === '{') open.push(line);
    else if (ch === '}') {
      assert(open.length > 0, `AP10: explorer.css line ${line} closes a block that was never opened`);
      open.pop();
    }
  }
  assert(open.length === 0, `AP10: explorer.css leaves ${open.length} block(s) open, the last opened on line ${open[open.length - 1]}; every rule after it nests inside it`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #4: Advanced UI tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
