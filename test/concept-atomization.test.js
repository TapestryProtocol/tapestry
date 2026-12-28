'use strict';
/**
 * concept-graphical-view #2: the tab "Atomization" of an element's panel on a concept's "Graphical View", rendered.
 *
 * Story: engineering-team/stories/concept-graphical-view/2-an-elements-atomization.md
 * ADR:   engineering-team/decisions/concept-graphical-view/0002-an-elements-atoms-stand-left-of-the-sets.md (Decisions 2 to 5)
 * Plan:  engineering-team/stories/concept-graphical-view/2-an-elements-atomization.test-plan.md (CEA-U1 to CEA-U30)
 *
 * Stack-free. Through test/helpers/jsxRender.js it mounts ConceptGraphical.jsx and PreviewPanel.jsx beside each other as
 * ExplorerPage does: the real panels' context round both, the real toast round the page alone. fetch answers from
 * test/helpers/shownAtomsFixtures.js. Where the story says "as on the element's own Graphical View", WordGraphical.jsx is
 * mounted on the same answer and the two are compared, so that no words are copied here.
 *
 * What the tab holds is what stands in its tab panel, put there by the panel or through a portal (tabOf).
 *
 * Before the story was built every test failed because no panel had the tab "Atomization", and CEA-U3 on the third tab the
 * arrow keys should reach. CEA-U27 and CEA-U28 came with the implementation, CEA-U29 and
 * CEA-U30 after the review.
 */

const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const F = require('./helpers/shownAtomsFixtures');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ADR = 'ADR concept-graphical-view/0002';
const { WORDS, fill } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
const { GRAPHICAL_WORDS: OWN } = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
const [TAB, SHOW, HIDE] = ['Atomization', 'Show atomization', 'Hide atomization'];
const [OVERVIEW, JSON_TAB] = [WORDS.X126[0], WORDS.X205[2]];
const NEW_KINDS = ['atom', 'value', 'place'];
const NEW_TYPES = ['HAS_TAPESTRY_VALUE', 'IS_AN_ATOM_OF', 'IS_ATOMIZED_INTO'];
const { DOG, WORD, ROVER, FIDO, REX, HOUND } = F;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const squash = (s) => String(s || '').replace(/\s+/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

/** graph create-atoms' answers for Rover: six Atoms, five values made and one shared. */
const MATCH = { outcome: 'passes', cause: null, unplaced: 0, differences: [] };
const WOULD = { outcome: 'would-create', atoms: 6, values: { made: 5, shared: 1 }, match: MATCH, change: null };
const CREATED = { ...WOULD, outcome: 'created', change: { id: F.key(701), at: '2026-12-28T10:00:00.000Z' } };

/**
 * The concept's view with the preview panel beside it, or with `own`, a word's own page seen from *dog*. `answers` is what
 * describe-atoms gives for each word, by key; `create` holds create-atoms' answers in order, null for the usual one.
 *   holdBack(op, node)  keeps that operation's next answers until what it gives is called
 *   leave(), back()     another page, and this one again
 */
async function open({ reads = F.dog(), concept = DOG, answers = {}, role = 'owner', create = [], fail = {}, refuse = null, own = null } = {}) {
  const now = Object.fromEntries([ROVER, FIDO, REX, HOUND].map((w) => [w.key, F.answerFor(w)]));
  Object.assign(now, answers);
  const calls = [];
  const posts = [];
  const focused = [];
  const statusSeen = [];
  const gates = new Map();
  const gateOf = (op, node) => gates.get(`${op} ${node}`) || gates.get(`${op} *`);
  const fetchFn = async (url, init) => {
    const u = new URL(url, 'https://home.example');
    const op = u.pathname.split('/').pop();
    if (init && init.method && init.method !== 'GET') {
      const body = JSON.parse(init.body);
      posts.push({ op, ...body });
      const given = create[posts.length - 1] || null;
      if (gateOf(op, body.node)) await gateOf(op, body.node);
      const out = given || { status: 200, body: { success: true, data: body.dryRun === true ? WOULD : CREATED } };
      if (out.body.success && out.body.data.outcome === 'created') now[body.node] = F.answerFor([ROVER, REX, HOUND].find((w) => w.key === body.node), { made: true });
      return { ok: out.status === 200, status: out.status, headers: { get: () => 'application/json' }, json: async () => out.body, text: async () => show(out.body) };
    }
    const node = u.searchParams.get('node');
    calls.push(`${op}?${u.search.slice(1)}`);
    if (gateOf(op, node)) await gateOf(op, node);
    const status = refuse === op ? 403 : fail[op] ? 500 : 200;
    const data = {
      'list-core-nodes': () => ({ coreNodes: reads.coreNodes, missing: [], cursor: null }),
      'list-sets': () => ({ sets: reads.sets, cursor: null }),
      'list-set-links': () => ({ sets: reads.links, cursor: null }),
      'list-elements': () => ({ elements: reads.elements, cursor: null }),
      'list-properties': () => ({ properties: reads.properties, schemaFields: { read: true, withNoNode: [] }, cursor: null }),
      'list-node-relationships': () => ({ out: { relationships: [] }, in: { relationships: [] }, types: [], cursor: null }),
      'list-validation-nodes': () => ({ isWord: true, word: { description: null } }),
      'list-concepts': () => ({ concepts: [{ tapestryKey: node, name: 'a concept', counts: {}, names: {} }], cursor: null }),
      'check-node': () => ({ checks: [] }),
      'describe-stored-json': () => ({ tapestryJson: { holds: 'json', text: show({ word: { of: node } }), json: { word: { of: node } }, builtAt: null, checks: [] } }),
      'describe-relationship': () => ({ type: u.searchParams.get('type'), from: { tapestryKey: u.searchParams.get('from'), name: 'a' }, to: { tapestryKey: u.searchParams.get('to'), name: 'b' } }),
      'describe-atoms': () => now[node],
    }[op];
    const value = status === 200 && data ? data() : null;
    // A new object each time, as an answer read from the network is.
    const body = value ? { success: true, data: JSON.parse(show(value)) } : { success: false, error: 'no' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => show(body) };
  };
  const box = () => ({
    clientWidth: 1100, clientHeight: 640, scrollLeft: 0, scrollTop: 0, style: {},
    addEventListener() {}, removeEventListener() {}, contains: () => false, setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1100, height: 640 }),
    focus() { focused.push(flat(text(this.is))); },
  });
  // One stand-in for each element with a ref, kept while it is drawn. As in React, a ref that is a function hears null once
  // its element is gone or no longer has it.
  const doms = new Map();
  const attached = new Map();
  const idOf = (n) => (n.props.role === 'tabpanel' ? `tabpanel ${n.props.id}` : n.type === 'button' ? `button ${flat(text(n))}` : `${n.type} ${n.props.className || ''}`);
  const doc = { activeElement: null, body: {}, getElementById: () => null };
  const restore = install({ fetch: fetchFn, ResizeObserver: class { observe() {} disconnect() {} }, window: { innerWidth: 1600, scrollX: 0, location: { host: 'home.example' }, addEventListener() {}, removeEventListener() {} }, document: doc });
  const HERE = own ? `/explorer/node/${own.key}/graphical` : `/explorer/concept/${concept.key}/graphical`;
  let at = { pathname: HERE, search: own ? `?from=${concept.key}` : '', state: null };
  let again = () => {};
  const onReadStatus = (s) => statusSeen.push(s);
  const outlet = own
    ? { nodeKey: own.key, seen: concept.key, version: 0, role, refreshWord() {}, onReadStatus, data: { node: { tapestryKey: own.key, name: own.name }, concepts: now[own.key].concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name })) } }
    : { concept, role, onReadStatus };
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        __esModule: true,
        Link: ({ to, children, state, ...p }) => h('a', { ...p, href: typeof to === 'string' ? to : show(to) }, children),
        NavLink: ({ to, children, className, end, ...p }) => h('a', { ...p, href: to }, children),
        Navigate: () => null,
        Outlet: () => null,
        useLocation: () => at,
        useParams: () => ({ key: concept.key }),
        useOutletContext: () => outlet,
        useNavigate: () => () => {},
        useSearchParams: () => [new URLSearchParams(at.search), () => {}],
      },
    }),
    onCommit: (tree) => {
      const seen = new Map();
      for (const n of all(tree, (x) => x.props && x.props.ref)) {
        const id = idOf(n);
        if (!doms.has(id)) doms.set(id, box());
        doms.get(id).is = n;
        seen.set(id, n.props.ref);
        if (typeof n.props.ref === 'function') n.props.ref(doms.get(id)); else n.props.ref.current = doms.get(id);
      }
      for (const [id, ref] of attached) if (typeof ref === 'function' && !seen.has(id)) { ref(null); doms.delete(id); }
      attached.clear();
      for (const [id, ref] of seen) attached.set(id, ref);
    },
  });
  const settle = async () => { for (let i = 0; i < 3; i++) { await env.settle(); await sleep(i ? 1 : 3); } await env.settle(); };
  try {
    const Page = env.load(path.join(EXPLORER, own ? 'WordGraphical.jsx' : 'ConceptGraphical.jsx')).default;
    const Panel = env.load(path.join(EXPLORER, 'PreviewPanel.jsx')).default;
    const { ToastProvider } = env.load(path.join(EXPLORER, 'ToastContext.jsx'));
    const { PanelsProvider, usePanels } = env.load(path.join(EXPLORER, 'PanelsContext.jsx'));
    const Shell = function Shell() {
      const { preview } = usePanels();
      return env.h('div', null, env.h(ToastProvider, null, at.pathname === HERE ? env.h(Page) : env.h('p', null, 'another page')), preview ? env.h(Panel, { onReadStatus }) : null);
    };
    const App = function App() {
      const [, set] = env.React.useState(0);
      again = () => set((n) => n + 1);
      return env.h(PanelsProvider, null, env.h(Shell));
    };
    await env.mount(env.h(App));
    await settle();
  } catch (e) { restore(); throw e; }
  const go = async (to) => { at = to; again(); await settle(); };
  const here = at;
  return {
    env, calls, posts, focused, statusSeen, settle, fail, doms, doc, now, cleanup: restore,
    leave: () => go({ pathname: '/explorer/concepts', search: '', state: null }),
    back: () => go({ ...here }),
    holdBack: (op, node = '*') => { let let_go; gates.set(`${op} ${node}`, new Promise((r) => { let_go = r; })); return async () => { gates.delete(`${op} ${node}`); let_go(); await settle(); }; },
  };
}
const with_ = async (options, fn) => { const p = await open(options); try { await fn(p); assert(p.env.errors.length === 0, `no error in the page; got ${show(p.env.errors.map((e) => e.message))}`); } finally { p.cleanup(); } };

// ── reading the page ────────────────────────────────────────────────────────────────────────────────────────────────────

const has = (n, c) => typeof n.props.className === 'string' && n.props.className.split(' ').includes(c);
const nodesIn = (p) => all(p.env.tree, (n) => n.type === 'button' && has(n, 'explorer-whole-node'));
const placesIn = (p) => all(p.env.tree, (n) => has(n, 'explorer-whole-place') && n.props['data-kind'] === 'place');
const ofKind = (p, kind) => (kind === 'place' ? placesIn(p) : nodesIn(p).filter((n) => n.props['data-kind'] === kind));
const label = (n) => String(n.props['aria-label'] || flat(text(n)));
const linesIn = (p, type) => all(p.env.tree, (n) => n.type === 'g' && has(n, 'explorer-whole-line') && (!type || n.props['data-type'] === type));
const panelIn = (p) => all(p.env.tree, (n) => n.type === 'aside')[0] || null;
const tabsIn = (p) => all(p.env.tree, (n) => n.props && n.props.role === 'tab');
const tabNames = (p) => tabsIn(p).map((n) => flat(text(n)));
const chosen = (p) => tabsIn(p).filter((n) => n.props['aria-selected'] === true).map((n) => flat(text(n))).join();
/** What stands in the panel's tab panel: its own children, and what is put into it from elsewhere. */
function tabOf(p) {
  const panel = all(p.env.tree, (n) => n.props && n.props.role === 'tabpanel')[0];
  assert(panel, `the panel has a tab panel; it reads "${flat(text(panelIn(p))).slice(0, 120)}"`);
  const dom = p.doms.get(`tabpanel ${panel.props.id}`);
  const into = dom && dom.is === panel ? all(p.env.tree, (n) => n.type === 'portal-stand-in' && n.props.into === dom) : [];
  return { type: 'tab', props: {}, children: [...panel.children, ...into.flatMap((n) => n.children)] };
}
const inTab = (p, words) => all(tabOf(p), (n) => n.type === 'button' && flat(text(n)) === words)[0];
const tabSays = (p) => flat(text(tabOf(p)));
const buttonOf = (p, words) => all(p.env.tree, (n) => n.type === 'button' && flat(text(n)) === words)[0];
const alertsIn = (node) => all(node, (n) => n.props && n.props.role === 'alert');
const toastsIn = (p) => all(p.env.tree, (n) => has(n, 'explorer-toast-text')).map((n) => flat(text(n)));
const linkOf = (node, words) => all(node, (n) => n.type === 'a' && flat(text(n)) === words)[0];
const keyIn = (p) => all(p.env.tree, (n) => has(n, 'explorer-whole-key'))[0];
const readsOf = (p, op) => p.calls.filter((c) => c.startsWith(`${op}?`));
const solid = (p) => ofKind(p, 'atom').filter((n) => String(n.props['data-proposed']) !== 'true').length;
const dashed = (p) => ofKind(p, 'atom').length - solid(p);
const pathOf = (g) => all(g, (n) => n.type === 'path')[0].props.d;
const spot = (n) => [parseFloat(n.props.style.left), parseFloat(n.props.style.top)];
/** The concept as it is drawn, without an element's Atoms: each node's name and place, and each line. */
const conceptIn = (p) => [...all(p.env.tree, (n) => n.props && n.props.style && (has(n, 'explorer-whole-node') || has(n, 'explorer-whole-place') || has(n, 'explorer-whole-more')) && !NEW_KINDS.includes(n.props['data-kind'])).map((n) => show([label(n), ...spot(n)])), ...linesIn(p).filter((n) => !NEW_TYPES.includes(n.props['data-type'])).map((n) => show([n.props['data-type'], pathOf(n)]))].sort();
/** The Atoms, values and empty places with their notes, and the lines they came with. */
const atomsIn = (p) => [...NEW_KINDS.flatMap((k) => ofKind(p, k).map((n) => show([k, label(n), flat(text(n)), String(n.props['data-proposed']) === 'true']))), ...linesIn(p).filter((n) => NEW_TYPES.includes(n.props['data-type'])).map((n) => show([n.props['data-type'], has(n, 'is-proposed')]))].sort();
/** Where the view stands: its scale, and the point of the drawing at the box's top left corner. */
function viewOf(p) {
  const zoom = Number(all(p.env.tree, (n) => has(n, 'explorer-whole-host'))[0].props['data-zoom']);
  const origin = spot(all(p.env.tree, (n) => has(n, 'explorer-whole-origin'))[0]);
  const dom = p.doms.get('section explorer-whole-box');
  return { zoom, x: dom.scrollLeft / zoom - origin[0], y: dom.scrollTop / zoom - origin[1] };
}
const near = (a, b) => Math.abs(a.zoom - b.zoom) < 0.001 && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
/** Whether a node, with the width its name takes, is on screen. */
function onScreen(p, n) {
  const v = viewOf(p);
  const [x, y] = spot(n);
  return x >= v.x - 1 && x + parseFloat(n.props.style.width) <= v.x + 1100 / v.zoom + 1 && y >= v.y - 1 && y <= v.y + 640 / v.zoom;
}

// ── using it ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// As a browser presses: it doesn't wait for what the press sends, so an answer can be held back.
const press = async (p, node, words) => { assert(node, `there is a "${words}" to press`); assert(!node.props.disabled, `"${words}" can be pressed`); node.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {}, target: {} }); await p.settle(); };
const nodeOf = (p, name, kind = null) => { const hit = nodesIn(p).filter((n) => (!kind || n.props['data-kind'] === kind) && label(n).startsWith(name)); assert(hit.length, `a ${kind || 'node'} named ${name} is drawn; got ${show(nodesIn(p).filter((n) => !kind || n.props['data-kind'] === kind).map(label).slice(0, 12))}`); return hit[0]; };
const select = (p, name, kind) => press(p, nodeOf(p, name, kind), name);
const pick = async (p, tab) => { const hit = tabsIn(p).find((n) => flat(text(n)) === tab); assert(hit, `the panel has a tab "${tab}" (${ADR} Decision 3); it has ${show(tabNames(p))}`); await press(p, hit, tab); };
/** Selects an element and opens its tab "Atomization". */
const toTab = async (p, word = ROVER) => { await select(p, `${word.name},`); assert(tabNames(p).includes(TAB), `the panel of ${word.name} has a tab "${TAB}" (${ADR} Decision 3); it has ${show(tabNames(p))}`); if (chosen(p) !== TAB) await pick(p, TAB); };
/** And shows its Atoms. */
const showIts = async (p, word = ROVER) => { await toTab(p, word); await press(p, inTab(p, SHOW), SHOW); };
/** And presses "Create its Atoms…", so that the card asks. */
const toCard = async (p) => { await showIts(p); assert(inTab(p, WORDS.CH360), `the tab offers "${WORDS.CH360}"; it reads "${tabSays(p)}"`); await press(p, inTab(p, WORDS.CH360), WORDS.CH360); };
const HOW = { name: ROVER.name };
const TITLE = fill(WORDS.CH361, HOW);
const DRY = { op: 'create-atoms', node: ROVER.key, dryRun: true };
const GO = { op: 'create-atoms', node: ROVER.key };
const SECRET = 'per design D9, run graph create-atoms';
const no = (status, code, more = {}) => ({ status, body: { success: false, code, error: SECRET, ...more } });

/** What the element's own Graphical View shows for the same answer: its Atoms and the line over the picture. */
async function ownView(word, answer) {
  let out = null;
  await with_({ own: word, answers: { [word.key]: answer } }, async (p) => {
    const line = all(p.env.tree, (n) => has(n, 'explorer-whole-lines-said'))[0];
    out = { atoms: atomsIn(p), says: line ? flat(text(line)) : '', link: line && linkOf(line, WORDS.X198[2]) ? linkOf(line, WORDS.X198[2]).props.href : null };
  });
  assert(out.atoms.length > 5, `guard: ${word.name}'s own view draws its Atoms`);
  return out;
}

// ── AC1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U1 (AC1): an element\'s panel has the third tab "Atomization", after "Tapestry JSON", with one button, "Show atomization"; opening it reads nothing and draws nothing', () => with_({}, async (p) => {
  for (const word of [ROVER, HOUND]) {
    const [before, reads] = [conceptIn(p), readsOf(p, 'describe-atoms').length];
    await select(p, `${word.name},`);
    assert(same(tabNames(p), [OVERVIEW, JSON_TAB, TAB]), `the panel of ${word.name} has a tab "${TAB}" (${ADR} Decision 3); it has ${show(tabNames(p))}`);
    assert(word !== ROVER || chosen(p) === OVERVIEW, `it opens on "${OVERVIEW}"; got ${chosen(p)}`);
    await pick(p, TAB);
    assert(chosen(p) === TAB && tabSays(p) === SHOW && all(tabOf(p), (n) => n.type === 'button').length === 1, `the button alone; the tab reads "${tabSays(p)}"`);
    const panel = all(p.env.tree, (n) => n.props && n.props.role === 'tabpanel')[0];
    const mine = tabsIn(p)[2];
    assert(panel.props['aria-labelledby'] === mine.props.id && mine.props['aria-controls'] === panel.props.id, 'the tab and its panel name each other');
    assert(atomsIn(p).length === 0 && same(conceptIn(p), before) && readsOf(p, 'describe-atoms').length === reads && p.posts.length === 0, `${word.name}: nothing drawn, nothing read, nothing sent`);
  }
}));

test('CEA-U2 (AC1): the header, a superset, the JSON Schema node, a property, a set, an element that is no word, a header that is an element of its own concept, and a line have no such tab', async () => {
  const reads = F.dog();
  reads.elements.push({ tapestryKey: DOG.key, name: DOG.name, address: `39998:${'ab'.repeat(32)}:dog`, sets: [F.ref(2, 'superset for dogs')] });
  await with_({ reads }, async (p) => {
    await toTab(p);
    for (const name of ['dog, ', 'superset for dogs', 'JSON schema for dogs', 'primary property for dog', 'breed,', 'good dogs,', `${F.ATOM.name},`, `${F.VALUE.name},`]) {
      await select(p, name);
      assert(same(tabNames(p), [OVERVIEW, JSON_TAB]), `${name}: the two tabs it had; got ${show(tabNames(p))}`);
    }
    const hit = all(linesIn(p, 'IS_THE_JSON_SCHEMA_FOR')[0], (n) => n.type === 'path' && has(n, 'explorer-whole-hit'))[0];
    await press(p, hit, 'a line');
    assert(panelIn(p) && tabsIn(p).length === 0, `a line has no tabs; got ${show(tabNames(p))}`);
  });
});

test('CEA-U3 (AC1): the arrow keys go along the three tabs, round from the last to the first, with the focus; with two tabs they work as before', () => with_({}, async (p) => {
  const arrow = async (key) => {
    const els = tabsIn(p).map((n) => ({ is: n, id: n.props.id, focus() { p.focused.push(flat(text(n))); } }));
    const list = { children: els, firstElementChild: els[0], lastElementChild: els[els.length - 1], querySelectorAll: () => els };
    els.forEach((e, i) => Object.assign(e, { nextElementSibling: els[i + 1] || null, previousElementSibling: els[i - 1] || null, parentElement: list, parentNode: list }));
    p.doc.getElementById = (id) => els.find((e) => e.id === id) || null;
    const i = tabsIn(p).findIndex((n) => n.props['aria-selected'] === true);
    const node = tabsIn(p)[i].props.onKeyDown ? tabsIn(p)[i] : all(p.env.tree, (n) => n.props && n.props.role === 'tablist')[0];
    p.focused.length = 0;
    node.props.onKeyDown({ key, preventDefault() {}, stopPropagation() {}, target: els[i], currentTarget: node.props.role === 'tab' ? els[i] : list });
    await p.settle();
    assert(p.focused[p.focused.length - 1] === chosen(p) && same(tabsIn(p).map((n) => n.props.tabIndex), tabsIn(p).map((n) => (n.props['aria-selected'] ? 0 : -1))), `the focus is on "${chosen(p)}", the one Tab reaches; got ${show(p.focused)}`);
    return chosen(p);
  };
  const along = async (keys) => { const out = []; for (const k of keys) out.push(await arrow(k)); return out; };
  await select(p, 'good dogs,');
  assert(same(await along(['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']), [JSON_TAB, OVERVIEW, JSON_TAB, OVERVIEW]), 'guard: a set\'s two');
  await select(p, 'Rover,');
  const right = await along(['ArrowRight', 'ArrowRight', 'ArrowRight']);
  assert(same(right, [JSON_TAB, TAB, OVERVIEW]), `right: ${show([JSON_TAB, TAB, OVERVIEW])}; got ${show(right)}`);
  const left = await along(['ArrowLeft', 'ArrowLeft', 'ArrowLeft']);
  assert(same(left, [TAB, JSON_TAB, OVERVIEW]), `left: ${show([TAB, JSON_TAB, OVERVIEW])}; got ${show(left)}`);
}));

test('CEA-U4 (AC1): the other two tabs show what they showed, also while the Atoms are drawn', () => with_({}, async (p) => {
  await select(p, 'Rover,');
  const overview = tabSays(p);
  assert(overview.includes(WORDS.X102[1]) && overview.includes('superset for dogs'), `guard: the overview has its sets; got ${overview}`);
  await pick(p, TAB);
  await press(p, inTab(p, SHOW), SHOW);
  await pick(p, OVERVIEW);
  assert(tabSays(p) === overview, `the overview as before; got ${tabSays(p)}`);
  await pick(p, JSON_TAB);
  assert(all(tabOf(p), (n) => n.type === 'pre').length === 1 && tabSays(p).includes(ROVER.key) && !tabSays(p).includes(HIDE), `its stored JSON; got ${tabSays(p)}`);
  assert(dashed(p) === 3, 'and its Atoms stay drawn');
}));

// ── AC2 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U5 (AC2): "Show atomization" reads the element\'s Atoms once and draws what its own Graphical View draws, seen from this concept: the same names, roles, notes, dashes and lines; the concept stays as it was and the button reads "Hide atomization"', async () => {
  const differs = F.answerFor(FIDO);
  Object.assign(differs, { matches: 'fails' }).concepts[0].places[1].differs = true;
  const cases = [['proposed', ROVER, F.answerFor(ROVER)], ['made', ROVER, F.answerFor(ROVER, { made: true })], ["can't be reduced", REX, F.answerFor(REX)], ['one differs', FIDO, differs], ['a concept\'s header', HOUND, F.answerFor(HOUND)]];
  for (const [what, word, answer] of cases) {
    const own = await ownView(word, answer);
    await with_({ answers: { [word.key]: answer } }, async (p) => {
      const before = conceptIn(p);
      await showIts(p, word);
      assert(same(readsOf(p, 'describe-atoms'), [`describe-atoms?node=${word.key}&pov=everyone`]), `${what}: one read, from everyone's point of view; got ${show(readsOf(p, 'describe-atoms'))}`);
      const got = atomsIn(p);
      assert(same(got, own.atoms), `${what}: as on its own view; missing ${show(own.atoms.filter((x) => !got.includes(x)).slice(0, 3))}, over ${show(got.filter((x) => !own.atoms.includes(x)).slice(0, 3))}`);
      assert(same(conceptIn(p), before), `${what}: the concept stays where it was`);
      assert(inTab(p, HIDE) && !inTab(p, SHOW), `${what}: the button reads "${HIDE}"; the tab reads "${tabSays(p)}"`);
      assert(placesIn(p).every((n) => n.type !== 'button' && !n.props.onClick), `${what}: an empty place can't be pressed`);
    });
  }
});

test('CEA-U6 (AC2): the key under the picture names the new shapes and lines while they are drawn, dashed where they are proposed, and only then', () => with_({}, async (p) => {
  const items = () => all(keyIn(p), (n) => n.type === 'li').map((n) => flat(text(n)));
  const before = items();
  await showIts(p);
  const added = items().filter((x) => !before.includes(x));
  for (const want of [WORDS.AT10[0], WORDS.AT10[1], WORDS.AT7[4], ...NEW_TYPES]) assert(added.includes(want), `the key has "${want}"; it adds ${show(added)}`);
  assert(all(keyIn(p), (n) => n.type === 'li' && NEW_TYPES.includes(n.props['data-type'])).every((n) => has(n, 'is-proposed')), 'the proposed lines are dashed in it');
  await press(p, inTab(p, HIDE), HIDE);
  assert(same(items(), before), `and it is as it was once they are hidden; got ${show(items())}`);
}));

test('CEA-U7 (AC2, AC4): the view goes to the Atoms, near enough to read; "Hide atomization" brings it back to where the reader had it', async () => {
  const sole = F.dog();
  Object.assign(sole, { sets: sole.sets.slice(0, 1), elements: sole.elements.slice(0, 1) });
  const big = F.madeUp({ elements: 268, sets: 54, fields: 8, deep: 2 });
  const far = big.words[230];
  for (const [what, options, word] of [['a small concept', { reads: sole }, ROVER], ['dog', {}, ROVER], ['a large one', { reads: big.reads, concept: { key: F.key(1), name: 'thing' }, answers: { [far.key]: big.answerFor(far.key, false) } }, far]]) {
    await with_(options, async (p) => {
      await toTab(p, word);
      await press(p, buttonOf(p, WORDS.X180[0]), WORDS.X180[0]);
      const had = viewOf(p);
      await press(p, inTab(p, SHOW), SHOW);
      const its = NEW_KINDS.flatMap((k) => ofKind(p, k));
      const out = its.filter((n) => !onScreen(p, n)).map(label);
      assert(its.length >= 7 && out.length === 0, `${what}: all ${its.length} are on screen (${ADR} Decision 2.1); not ${show(out.slice(0, 4))}`);
      assert(viewOf(p).zoom >= 0.5 && viewOf(p).zoom <= 1, `${what}: at half size or more; got ${viewOf(p).zoom}`);
      if (what === 'a small concept') assert(onScreen(p, nodeOf(p, 'Rover,')) && onScreen(p, nodeOf(p, 'breed,', 'property')), 'with the element and the properties, where all of it fits');
      await press(p, inTab(p, HIDE), HIDE);
      assert(near(viewOf(p), had), `${what}: back to ${show(had)} (${ADR} Decision 2.2); got ${show(viewOf(p))}`);
    });
  }
});

// ── AC3 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U8 (AC3): shown, the tab says word for word what stands over the element\'s own picture, under the button, with the link to "Node reduction" where that has it, and nothing where that says nothing', async () => {
  const unlike = { ...F.answerFor(ROVER, { made: true }), matches: 'fails' };
  const cases = [[ROVER, F.answerFor(ROVER), WORDS.AT4], [REX, F.answerFor(REX), WORDS.AT5[0]], [ROVER, F.answerFor(ROVER, { made: true }), '3 of its 6 Atoms belong to dog.'], [ROVER, unlike, WORDS.AT6], [FIDO, F.answerFor(FIDO), '']];
  for (const [word, answer, guard] of cases) {
    const own = await ownView(word, answer);
    assert(guard ? own.says.includes(guard) : own.says === '', `guard: its own view says "${guard}"; got "${own.says}"`);
    await with_({ role: 'guest', answers: { [word.key]: answer } }, async (p) => {
      await showIts(p, word);
      assert(squash(tabSays(p)) === squash(HIDE + own.says), `the tab reads "${HIDE}" and then "${own.says}"; got "${tabSays(p)}"`);
      const link = linkOf(tabOf(p), WORDS.X198[2]);
      assert((link ? link.props.href : null) === own.link, `the link goes where that one does, ${own.link}; got ${link && link.props.href}`);
    });
  }
});

test('CEA-U9 (AC3): with no property tree to hang them from, the tab says so, nothing is added and the view stays', () => {
  const answer = F.answerFor(ROVER);
  Object.assign(answer.concepts[0], { tree: 'none', atoms: 0, places: [] });
  return with_({ answers: { [ROVER.key]: answer } }, async (p) => {
    await toTab(p);
    const [before, had] = [conceptIn(p), viewOf(p)];
    await press(p, inTab(p, SHOW), SHOW);
    assert(tabSays(p).includes(fill(WORDS.AT9, { concept: 'dog' }).replace(/\*\*/g, '')) && inTab(p, HIDE), `the tab reads "${tabSays(p)}"`);
    assert(atomsIn(p).length === 0 && same(conceptIn(p), before) && near(viewOf(p), had), 'the picture is as it was');
  });
});

test('CEA-U10 (AC3): while it reads, the tab says so under the button, with the concept drawn; the Atoms come when the answer does, also when the reader has gone on to another node', () => with_({}, async (p) => {
  await toTab(p);
  const before = conceptIn(p);
  const letGo = p.holdBack('describe-atoms');
  await press(p, inTab(p, SHOW), SHOW);
  const status = all(tabOf(p), (n) => n.props && n.props.role === 'status').map((n) => flat(text(n))).join();
  assert(status === fill(WORDS.X195[0], HOW) && inTab(p, HIDE) && !inTab(p, WORDS.CH360), `"${fill(WORDS.X195[0], HOW)}" in a status region, under "${HIDE}"; the tab reads "${tabSays(p)}"`);
  assert(atomsIn(p).length === 0 && same(conceptIn(p), before), 'the concept stays drawn');
  await select(p, 'good dogs,');
  await letGo();
  assert(dashed(p) === 3, 'the Atoms are drawn');
  await select(p, 'Rover,');
  assert(chosen(p) === TAB && !tabSays(p).includes(fill(WORDS.X195[0], HOW)) && tabSays(p).includes(WORDS.AT4), `and the tab says what they are; it reads "${tabSays(p)}"`);
}));

test('CEA-U11 (AC3): a failed read says so in the tab, with "Try again", and leaves the concept drawn; a refused one goes to the gate', async () => {
  await with_({ fail: { 'describe-atoms': true } }, async (p) => {
    const before = conceptIn(p);
    await showIts(p);
    const alerts = alertsIn(tabOf(p)).map((n) => flat(text(n)));
    assert(alerts.length === 1 && alerts[0].includes(fill(WORDS.X43, HOW)) && inTab(p, HIDE) && !inTab(p, WORDS.CH360), `"${fill(WORDS.X43, HOW)}" under "${HIDE}"; the tab reads "${tabSays(p)}"`);
    assert(same(conceptIn(p), before) && atomsIn(p).length === 0, 'the concept stays drawn');
    p.fail['describe-atoms'] = false;
    await press(p, inTab(p, WORDS.X33), WORDS.X33);
    assert(dashed(p) === 3 && alertsIn(tabOf(p)).length === 0 && readsOf(p, 'describe-atoms').length === 2, `"${WORDS.X33}" reads it again and draws them`);
  });
  await with_({ refuse: 'describe-atoms' }, async (p) => { await showIts(p); assert(p.statusSeen.includes(403), `a 403 goes to the gate; got ${show(p.statusSeen)}`); });
});

// ── AC4 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U12 (AC4): "Hide atomization" takes the Atoms out and leaves the concept as it was, with "Show atomization" to draw them again', () => with_({}, async (p) => {
  await toTab(p);
  const before = [conceptIn(p), linesIn(p).length, nodesIn(p).length];
  for (const time of ['once', 'twice']) {
    await press(p, inTab(p, SHOW), SHOW);
    assert(dashed(p) === 3 && ofKind(p, 'value').length === 3 && placesIn(p).length === 1, `${time}: guard: shown`);
    await press(p, inTab(p, HIDE), HIDE);
    assert(same([conceptIn(p), linesIn(p).length, nodesIn(p).length], before) && atomsIn(p).length === 0, `${time}: the concept as before`);
    assert(tabSays(p) === SHOW, `${time}: the button alone; the tab reads "${tabSays(p)}"`);
  }
}));

test('CEA-U13 (AC4): the Atoms stay while the reader selects other nodes, one of the Atoms or a line, and when the panel closes; another visit starts with none', () => with_({}, async (p) => {
  await showIts(p);
  const its = atomsIn(p);
  for (const [name, kind] of [['good dogs,', 'set'], ['Fido,', 'element'], ['slug', 'atom'], ['breed,', 'property']]) {
    await select(p, name, kind);
    assert(same(atomsIn(p), its), `they stay with ${name} selected`);
  }
  await press(p, all(panelIn(p), (n) => n.type === 'button' && n.props['aria-label'] === WORDS.AN5)[0], 'Close');
  assert(!panelIn(p) && same(atomsIn(p), its), 'and with the panel closed');
  await toTab(p);
  assert(inTab(p, HIDE) && readsOf(p, 'describe-atoms').length === 1, `the tab still has "${HIDE}", with nothing read again; it reads "${tabSays(p)}"`);
  await p.leave();
  await p.back();
  assert(nodesIn(p).length > 30 && atomsIn(p).length === 0, 'another visit draws the concept alone');
  await toTab(p);
  assert(tabSays(p) === SHOW, `and its tab says "${SHOW}"; it reads "${tabSays(p)}"`);
}));

test('CEA-U14 (AC4): one at a time: another element\'s tab offers "Show atomization" while the first\'s are drawn, and pressing it takes the first\'s out; an answer that comes for the first after that draws nothing', async () => {
  await with_({}, async (p) => {
    await showIts(p);
    await select(p, 'Fido,');
    assert(chosen(p) === TAB && tabSays(p) === SHOW && dashed(p) === 3, `Fido's tab reads "${SHOW}" beside Rover's Atoms; it reads "${tabSays(p)}"`);
    const letGo = p.holdBack('describe-atoms', FIDO.key);
    await press(p, inTab(p, SHOW), SHOW);
    assert(atomsIn(p).length === 0, `Rover's go at once, before Fido's are read; got ${show(atomsIn(p).slice(0, 2))}`);
    await letGo();
    assert(solid(p) === 4 && dashed(p) === 0 && !ofKind(p, 'value').some((n) => label(n).startsWith('rover')), `Fido's four alone; got ${solid(p)} and ${dashed(p)} dashed`);
    await select(p, 'Rover,');
    assert(tabSays(p) === SHOW, `and Rover's tab is back to "${SHOW}"; it reads "${tabSays(p)}"`);
  });
  await with_({}, async (p) => {
    await toTab(p);
    const letGo = p.holdBack('describe-atoms', ROVER.key);
    await press(p, inTab(p, SHOW), SHOW);
    await select(p, 'Fido,');
    await press(p, inTab(p, SHOW), SHOW);
    await letGo();
    assert(solid(p) === 4 && dashed(p) === 0, `Rover's late answer draws nothing; got ${solid(p)} and ${dashed(p)} dashed`);
  });
});

test('CEA-U15 (AC4): an Atom the reader has dragged keeps its place when it is hidden and shown again, and moves no other element\'s; "Put back" is there only for a node that is drawn', () => with_({}, async (p) => {
  const atom = () => nodeOf(p, 'slug', 'atom');
  const back = () => buttonOf(p, OWN.putBack);
  const target = { closest: () => null, setPointerCapture() {}, releasePointerCapture() {} };
  const ev = (x, y) => ({ pointerId: 1, button: 0, pointerType: 'mouse', clientX: x, clientY: y, currentTarget: target, target, preventDefault() {}, stopPropagation() {} });
  await showIts(p, REX);
  const rexs = spot(atom());
  await showIts(p);
  const home = spot(atom());
  assert(back().props.disabled === true, 'guard: nothing dragged yet');
  atom().props.onPointerDown(ev(100, 100));
  atom().props.onPointerMove(ev(150, 145));
  await p.settle();
  atom().props.onPointerUp(ev(150, 145));
  await press(p, atom(), 'the click that ends a drag');
  const moved = spot(atom());
  assert(moved[0] > home[0] + 40 && !back().props.disabled && chosen(p) === TAB, `guard: it moved, and nothing was selected; from ${show(home)} to ${show(moved)}`);
  await press(p, inTab(p, HIDE), HIDE);
  assert(back().props.disabled === true, `hidden, "${OWN.putBack}" has nothing to do`);
  await press(p, inTab(p, SHOW), SHOW);
  assert(same(spot(atom()), moved) && !back().props.disabled, `shown again, it stands where it was dragged to, ${show(moved)}; got ${show(spot(atom()))}`);
  await showIts(p, REX);
  assert(same(spot(atom()), rexs), `Rex's own stands in its place, ${show(rexs)}; got ${show(spot(atom()))}`);
  await showIts(p);
  await press(p, back(), OWN.putBack);
  assert(same(spot(atom()), home) && back().props.disabled === true, `and "${OWN.putBack}" returns it to ${show(home)}; got ${show(spot(atom()))}`);
}));

// ── AC5 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U16 (AC5): pressing an Atom lights its lines and opens the panel as on the element\'s own picture: what it is, its field and its whole value, in the wide panel, with no tabs; selecting the element again brings back the tab', () => with_({}, async (p) => {
  await showIts(p);
  await select(p, 'slug', 'atom');
  const lit = linesIn(p).filter((n) => has(n, 'is-lit')).map((n) => n.props['data-type']).sort();
  assert(same(lit, NEW_TYPES) && nodeOf(p, 'slug', 'atom').props['aria-pressed'] === true && has(nodeOf(p, 'slug', 'property'), 'is-near'), `its three lines and its property; got ${show(lit)}`);
  const panel = () => flat(text(panelIn(p)));
  assert([WORDS.AT10[0], ...WORDS.AT11, 'dog.slug', 'rover'].every((w) => panel().includes(w)) && !linkOf(panelIn(p), WORDS.X194[0]), `the panel says it is proposed, with its field and value, and has no page to open; got "${panel()}"`);
  assert(tabsIn(p).length === 0 && has(panelIn(p), 'explorer-preview-wide'), 'no tabs, the same width');
  await select(p, 'beagle', 'value');
  assert(panel().includes(WORDS.AT10[1]) && panel().includes('beagle'), `a value the same; got "${panel()}"`);
  await select(p, 'Rover,');
  assert(chosen(p) === TAB && inTab(p, HIDE), `and Rover's tab is back; it reads "${tabSays(p)}"`);
  await select(p, 'slug', 'atom');
  await select(p, 'slug', 'atom');
  assert(!panelIn(p) && dashed(p) === 3, 'pressed twice, an Atom closes the panel and stays');
}));

test('CEA-U17 (AC5): an Atom that is made opens its own page, a value shows whole however long it is, and a line the graph doesn\'t hold yet opens its Atom, not a relationship', async () => {
  await with_({}, async (p) => {
    await showIts(p, FIDO);
    await select(p, 'slug', 'atom');
    const its = F.answerFor(FIDO).concepts[0].places.find((x) => x.path === 'dog.slug').atom;
    const link = linkOf(panelIn(p), WORDS.X194[0]);
    assert(link && link.props.href.startsWith(`/explorer/node/${its}`) && flat(text(panelIn(p))).includes(WORDS.X169[6]) && !/proposed/.test(text(panelIn(p))), `"${WORDS.X194[0]}" goes to the Atom's page; got ${show(link && link.props.href)}`);
    await select(p, 'A long story', 'value');
    assert(text(panelIn(p)).includes(F.LONG), `all ${F.LONG.length} characters`);
    await press(p, all(linesIn(p, 'IS_AN_ATOM_OF')[0], (n) => has(n, 'explorer-whole-hit'))[0], 'a line');
    assert(readsOf(p, 'describe-relationship').length === 1 && readsOf(p, 'describe-relationship')[0].includes('type=IS_AN_ATOM_OF'), 'a line the graph holds opens as a relationship');
  });
  await with_({}, async (p) => {
    await showIts(p);
    await press(p, all(linesIn(p, 'IS_AN_ATOM_OF')[0], (n) => has(n, 'explorer-whole-hit'))[0], 'a proposed line');
    assert(flat(text(panelIn(p))).includes(WORDS.AT10[0]) && readsOf(p, 'describe-relationship').length === 0, `a proposed one opens its Atom; got "${flat(text(panelIn(p)))}"`);
  });
});

test('CEA-U18 (AC5): the reader\'s tab is kept from node to node: one without "Atomization" shows "Overview", and the next element shows "Atomization" again', () => with_({}, async (p) => {
  await toTab(p);
  await select(p, 'good dogs,');
  assert(chosen(p) === OVERVIEW && same(tabNames(p), [OVERVIEW, JSON_TAB]) && tabSays(p) !== '', `a set shows "${OVERVIEW}"; got ${chosen(p)}`);
  await select(p, 'Fido,');
  assert(chosen(p) === TAB && tabSays(p) === SHOW, `Fido shows "${TAB}"; got ${chosen(p)}`);
  await pick(p, JSON_TAB);
  await select(p, 'breed,');
  assert(chosen(p) === JSON_TAB, `and "${JSON_TAB}" is kept as before; got ${chosen(p)}`);
}));

// ── AC6 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U19 (AC6): "Create its Atoms…" stands last in the tab, for the owner and an admin, while the Atoms are shown, for an element that can be reduced and has none; for anyone else, any other element, or before and after it is shown, it doesn\'t', async () => {
  for (const [role, may] of [['owner', true], ['admin', true], ['guest', false], [null, false]]) {
    await with_({ role }, async (p) => {
      await toTab(p);
      assert(!inTab(p, WORDS.CH360), `${role}: not before they are shown`);
      await press(p, inTab(p, SHOW), SHOW);
      assert(dashed(p) === 3 && squash(tabSays(p)) === squash(HIDE + WORDS.AT4 + (may ? WORDS.CH360 : '')), `${role}: ${may ? 'the button last' : 'no button'}; the tab reads "${tabSays(p)}"`);
      await press(p, inTab(p, HIDE), HIDE);
      assert(!buttonOf(p, WORDS.CH360) && p.posts.length === 0, `${role}: not once they are hidden, and nothing sent`);
    });
  }
  for (const [what, word, answer] of [['has Atoms', FIDO, F.answerFor(FIDO)], ["can't be reduced", REX, F.answerFor(REX)], ['not checked', ROVER, F.answerFor(ROVER, { reducible: 'unchecked' })]]) {
    await with_({ answers: { [word.key]: answer } }, async (p) => { await showIts(p, word); assert(ofKind(p, 'atom').length >= 2 && !buttonOf(p, WORDS.CH360), `${what}: no button; the tab reads "${tabSays(p)}"`); });
  }
});

test('CEA-U20 (AC6): it asks first, with the card of the element\'s own view: the counts for the whole word, that it makes them for all of its concepts and not only this one, and what can\'t be undone. "Cancel" and Esc send nothing more', async () => {
  const card = [TITLE, fill(WORDS.CH362[0], { n: 6 }), fill(WORDS.CH362[1], { n: 5 }), 'This makes the Atoms for all of its concepts, not only dog.', fill(WORDS.CH363, HOW)];
  for (const how of [WORDS.CH27, 'Esc']) {
    await with_({}, async (p) => {
      await toCard(p);
      const at = card.map((l) => tabSays(p).indexOf(l));
      assert(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `the card reads, in this order, ${show(card)}; the tab reads "${tabSays(p)}"`);
      assert(same(p.posts, [DRY]) && inTab(p, WORDS.CH364) && !inTab(p, WORDS.CH364).props.disabled && inTab(p, HIDE), `one dry run; got ${show(p.posts)}`);
      if (how === 'Esc') {
        const group = all(tabOf(p), (n) => n.props && n.props.role === 'group' && typeof n.props.onKeyDown === 'function')[0];
        group.props.onKeyDown({ key: 'Escape', stopPropagation() {}, preventDefault() {} });
        await p.settle();
      } else await press(p, inTab(p, how), how);
      assert(!tabSays(p).includes(TITLE) && inTab(p, WORDS.CH360) && same(p.posts, [DRY]) && dashed(p) === 3 && toastsIn(p).length === 0, `${how}: the button is back, nothing is made; sent ${show(p.posts)}`);
    });
  }
  // A word of one concept alone.
  const one = F.answerFor(ROVER);
  one.concepts.length = 1;
  await with_({ answers: { [ROVER.key]: one } }, async (p) => { await toCard(p); assert(tabSays(p).includes(TITLE) && !tabSays(p).includes('for all of its concepts'), `no sentence on other concepts; the tab reads "${tabSays(p)}"`); });
});

test('CEA-U21 (AC6): hiding the Atoms with the card open closes the card; shown again there is the button, and counts that come late open nothing', () => with_({}, async (p) => {
  await showIts(p);
  const letGo = p.holdBack('create-atoms');
  await press(p, inTab(p, WORDS.CH360), WORDS.CH360);
  assert(tabSays(p).includes(TITLE), 'guard: the card stands while it counts');
  await press(p, inTab(p, HIDE), HIDE);
  await letGo();
  assert(tabSays(p) === SHOW && same(p.posts, [DRY]), `the button alone; the tab reads "${tabSays(p)}"`);
  await press(p, inTab(p, SHOW), SHOW);
  assert(inTab(p, WORDS.CH360) && !tabSays(p).includes(TITLE), `and no card; the tab reads "${tabSays(p)}"`);
}));

test('CEA-U22 (AC6): once made, the dashed Atoms are solid in place, the toast says so, the button is gone and the lines say what is now; the Atoms alone are read again, the view stays, and nothing says "proposed"', () => with_({}, async (p) => {
  await toCard(p);
  const where = () => ofKind(p, 'atom').map((n) => show([label(n).split(',')[0], ...spot(n)])).sort();
  const [had, stood, before, reads] = [viewOf(p), where(), conceptIn(p), p.calls.length];
  const letGo = p.holdBack('describe-atoms');
  await press(p, inTab(p, WORDS.CH364), WORDS.CH364);
  assert(dashed(p) === 3 && !inTab(p, WORDS.CH360) && !tabSays(p).includes(TITLE), `until the answer is in, the picture stays and the button is not offered twice; ${dashed(p)} dashed, the tab reads "${tabSays(p)}"`);
  await letGo();
  assert(same(p.posts, [DRY, GO]) && same(toastsIn(p), [fill(WORDS.CH365, HOW)]), `one change, and the toast; sent ${show(p.posts)}, toasts ${show(toastsIn(p))}`);
  assert(solid(p) === 3 && dashed(p) === 0 && same(where(), stood) && same(conceptIn(p), before), `three solid, where they stood; got ${solid(p)} solid, ${dashed(p)} dashed`);
  assert(squash(tabSays(p)) === squash(`${HIDE}3 of its 6 Atoms belong to dog. The others belong to word.`), `the tab reads "${tabSays(p)}"`);
  assert(same(p.calls.slice(reads), [`describe-atoms?node=${ROVER.key}&pov=everyone`]), `the Atoms alone are read again (${ADR} Decision 4.2); got ${show(p.calls.slice(reads))}`);
  assert(near(viewOf(p), had), `the view stays (${ADR} Decision 2.3); had ${show(had)}, got ${show(viewOf(p))}`);
  const spoken = [flat(text(p.env.tree)), ...nodesIn(p).map(label)].filter((x) => /proposed/i.test(x));
  assert(spoken.length === 0, `nothing says "proposed"; got ${show(spoken.map((x) => x.slice(0, 80)))}`);
}));

test('CEA-U23 (AC6): once they are made the focus goes to "Hide atomization", unless the reader has it elsewhere', async () => {
  for (const elsewhere of [false, true]) {
    await with_({}, async (p) => {
      await toCard(p);
      p.focused.length = 0;
      if (elsewhere) p.doc.activeElement = { elsewhere };
      await press(p, inTab(p, WORDS.CH364), WORDS.CH364);
      assert(solid(p) === 3, 'guard: they are made');
      assert(same(p.focused, elsewhere ? [] : [HIDE]), `${elsewhere ? 'it stays' : `it goes to "${HIDE}"`} (${ADR} Decision 4.2); got ${show(p.focused)}`);
    });
  }
});

test('CEA-U24 (AC6): while they are being made they can\'t be hidden and no other element\'s can be shown, so a refusal has its place; a panel open on a proposed Atom closes once they are made, one on another node stays', async () => {
  await with_({ create: [null, no(409, 'not-ready', { missing: ['the concept "tapestry value"'] })] }, async (p) => {
    await toCard(p);
    const letGo = p.holdBack('create-atoms');
    await press(p, inTab(p, WORDS.CH364), WORDS.CH364);
    assert(inTab(p, HIDE).props.disabled === true, `"${HIDE}" can't be pressed (${ADR} Decision 4.3)`);
    await select(p, 'Fido,');
    assert(inTab(p, SHOW) && inTab(p, SHOW).props.disabled === true, `nor Fido's "${SHOW}"`);
    await letGo();
    assert(!inTab(p, SHOW).props.disabled && dashed(p) === 3, 'then it can, with Rover\'s still drawn');
    await select(p, 'Rover,');
    assert(alertsIn(tabOf(p)).length === 1 && tabSays(p).includes(fill(WORDS.CH366, HOW)) && !inTab(p, HIDE).props.disabled, `the refusal stands in Rover's tab; it reads "${tabSays(p)}"`);
  });
  for (const [name, kind, closes] of [['slug', 'atom', true], ['beagle', 'value', true], ['breed,', 'property', false]]) {
    await with_({}, async (p) => {
      await toCard(p);
      const letGo = p.holdBack('create-atoms');
      await press(p, inTab(p, WORDS.CH364), WORDS.CH364);
      await select(p, name, kind);
      assert(panelIn(p), `guard: the panel of ${name}`);
      await letGo();
      assert(solid(p) === 3 && same(toastsIn(p), [fill(WORDS.CH365, HOW)]), `${name}: made, and said, wherever the panel is`);
      assert(!panelIn(p) === closes, `${name}: the panel ${closes ? 'closes' : 'stays'} (${ADR} Decision 4.4)`);
    });
  }
});

test('CEA-U25 (AC6): refused, by the dry run or by the change, the tab says why in the words of the element\'s own view, never the operation\'s, and the button is there to ask again; no answer offers "Try again"', async () => {
  const plain = (x) => x.replace(/\*\*/g, '');
  const missing = ['the concept "tapestry value"', 'the relationship type "has tapestry value"'];
  const title = fill(WORDS.CH366, HOW);
  for (const [refusal, says] of [
    [no(409, 'not-ready', { missing }), fill(WORDS.CH367, { missing: missing.join(', ') })],
    [no(403, 'protected-concept', { concepts: [WORD.key] }), plain(fill(WORDS.CH47[0], { concept: WORD.name }))],
    [no(409, 'not-reducible', { problems: [{ path: 'dog', message: SECRET }] }), fill(WORDS.AT15, HOW)],
  ]) {
    for (const create of [[refusal], [null, refusal]]) {
      await with_({ create }, async (p) => {
        await toCard(p);
        if (create.length === 2) await press(p, inTab(p, WORDS.CH364), WORDS.CH364);
        const at = `${refusal.body.code}, ${create.length === 1 ? 'the dry run' : 'the change'}`;
        const its = alertsIn(tabOf(p)).map((n) => flat(text(n)));
        assert(its.length === 1 && its[0].includes(title) && its[0].includes(says) && !tabSays(p).includes(SECRET), `${at}: "${title}" and "${says}"; got ${show(its)}`);
        assert(inTab(p, WORDS.CH360) && dashed(p) === 3 && toastsIn(p).length === 0 && readsOf(p, 'describe-atoms').length === 1, `${at}: the button and the picture stay`);
        const link = linkOf(alertsIn(tabOf(p))[0], WORDS.X198[2]);
        assert(!!link === (refusal.body.code === 'not-reducible') && (!link || (link.props.href.includes(ROVER.key) && link.props.href.includes('advanced=reduction'))), `${at}: the link to "${WORDS.X198[2]}" where it says more; got ${show(link && link.props.href)}`);
      });
    }
  }
  await with_({ create: [{ status: 500, body: { success: false, error: SECRET } }, null] }, async (p) => {
    await toCard(p);
    assert(alertsIn(tabOf(p)).length === 1 && tabSays(p).includes(WORDS.CH52[0]), `no answer: "${WORDS.CH52[0]}"; the tab reads "${tabSays(p)}"`);
    await press(p, inTab(p, WORDS.X33), WORDS.X33);
    assert(same(p.posts, [DRY, DRY]) && tabSays(p).includes(TITLE), 'and "Try again" asks again');
  });
});

// ── AC7 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('CEA-U26 (AC7): until something is shown the view reads what it read before; opening, showing, hiding and cancelling send no change', () => with_({}, async (p) => {
  const ops = [...new Set(p.calls.map((c) => c.split('?')[0]))].sort();
  assert(same(ops, ['list-core-nodes', 'list-elements', 'list-node-relationships', 'list-properties', 'list-set-links', 'list-sets']), `the reads of story 1 alone; got ${show(ops)}`);
  await toCard(p);
  await press(p, inTab(p, WORDS.CH27), WORDS.CH27);
  await press(p, inTab(p, HIDE), HIDE);
  await select(p, 'Fido,');
  await press(p, inTab(p, SHOW), SHOW);
  assert(p.posts.length === 1 && p.posts.every((x) => x.dryRun === true), `one dry run and no change; sent ${show(p.posts)}`);
}));

// ── added in the implementation: the view on the ways no test above takes ──────────────────────────────────────────────

test('CEA-U27 (AC4, AC6): where the read after making them fails, "Try again" draws them with the view where the reader has it, and "Hide atomization" still goes back to where it stood before they were shown', () => with_({}, async (p) => {
  await toTab(p);
  await press(p, buttonOf(p, WORDS.X180[0]), WORDS.X180[0]);
  const had = viewOf(p);
  await press(p, inTab(p, SHOW), SHOW);
  await press(p, inTab(p, WORDS.CH360), WORDS.CH360);
  await press(p, buttonOf(p, WORDS.X180[1]), WORDS.X180[1]);
  const now = viewOf(p);
  assert(!near(now, had), 'guard: the view has moved');
  p.fail['describe-atoms'] = true;
  await press(p, inTab(p, WORDS.CH364), WORDS.CH364);
  assert(alertsIn(tabOf(p)).length === 1, `guard: the read failed; the tab reads "${tabSays(p)}"`);
  p.fail['describe-atoms'] = false;
  await press(p, inTab(p, WORDS.X33), WORDS.X33);
  assert(solid(p) === 3 && near(viewOf(p), now), `they are made, and the view stays at ${show(now)}; got ${show(viewOf(p))}`);
  await press(p, inTab(p, HIDE), HIDE);
  assert(near(viewOf(p), had), `back to ${show(had)}; got ${show(viewOf(p))}`);
}));

test('CEA-U28 (AC4): showing another element\'s, then hiding them, goes back to where the view stood before that; when nothing could be drawn for it, the view stays', async () => {
  for (const fails of [false, true]) {
    await with_({}, async (p) => {
      await showIts(p);
      await toTab(p, FIDO);
      await press(p, buttonOf(p, WORDS.X180[1]), WORDS.X180[1]);
      const had = viewOf(p);
      p.fail['describe-atoms'] = fails;
      await press(p, inTab(p, SHOW), SHOW);
      assert(solid(p) === (fails ? 0 : 4) && dashed(p) === 0 && near(viewOf(p), had) === fails, `guard: ${fails ? 'nothing drawn' : 'the view goes to them'}`);
      await press(p, inTab(p, HIDE), HIDE);
      assert(near(viewOf(p), had), `${fails ? 'failed' : 'drawn'}: at ${show(had)}; got ${show(viewOf(p))}`);
    });
  }
});

// ── added after the review: two faults no test above notices ───────────────────────────────────────────────────────────

test('CEA-U29 (AC6; review round 1, finding 1): showing another element\'s with the card open drops the card: until the other\'s answer comes the tab only says that it reads, so nothing asks to make its Atoms over the first one\'s counts', () => with_({}, async (p) => {
  await toCard(p);
  await select(p, 'Fido,');
  const letGo = p.holdBack('describe-atoms', FIDO.key);
  await press(p, inTab(p, SHOW), SHOW);
  const reading = fill(WORDS.X195[0], { name: FIDO.name });
  assert(squash(tabSays(p)) === squash(HIDE + reading), `"${HIDE}" and "${reading}" alone; the tab reads "${tabSays(p)}"`);
  await letGo();
  assert(solid(p) === 4 && !inTab(p, WORDS.CH364) && same(p.posts, [DRY]), `Fido's Atoms and no card; the tab reads "${tabSays(p)}", sent ${show(p.posts)}`);
}));

test('CEA-U30 (AC1; review round 1, finding 2): the panel holds one tab panel, whichever tab is open, and the overview is not in "Atomization"', () => with_({}, async (p) => {
  await select(p, 'Rover,');
  const overview = tabSays(p);
  for (const tab of [OVERVIEW, JSON_TAB, TAB]) {
    await pick(p, tab);
    const panels = all(p.env.tree, (n) => n.props && n.props.role === 'tabpanel');
    assert(panels.length === 1, `${tab}: one tab panel; got ${panels.length}`);
    assert((flat(text(panelIn(p))).includes(overview)) === (tab === OVERVIEW), `${tab}: the overview is ${tab === OVERVIEW ? '' : 'not '}in the panel; it reads "${flat(text(panelIn(p)))}"`);
  }
}));

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); passed++; } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\nconcept-atomization: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
