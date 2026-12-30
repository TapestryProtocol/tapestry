'use strict';
/**
 * concept-graphical-view #1: a concept's tab "Graphical View", rendered.
 *
 * Story: engineering-team/stories/concept-graphical-view/1-graphical-view-tab.md
 * ADR:   engineering-team/decisions/concept-graphical-view/0001-a-concept-drawn-whole.md
 * Plan:  engineering-team/stories/concept-graphical-view/1-graphical-view-tab.test-plan.md
 *
 * Stack-free. Mounts ConceptGraphical.jsx in Node through test/helpers/jsxRender.js, with a stand-in router, a stand-in
 * preview panel that records what it is asked to open, and fake answers of the graph reads. U12 to U16 (ledger row
 * 2026-12-26-graphical-view-panel-shows-json) mount the real PreviewPanel.jsx on what the view asks it to open.
 */

const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ref = (n, name) => ({ tapestryKey: key(n), name });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const own = () => require(path.join(ROOT, 'src/lib/explorerConceptGraph.js')).GRAPHICAL_WORDS;

const DOG = key(1);
function answers() {
  return {
    'list-core-nodes': { coreNodes: [
      { role: 'conceptHeader', ...ref(1, 'dog') },
      { role: 'superset', ...ref(2, 'superset for dogs') },
      { role: 'jsonSchema', ...ref(3, 'JSON schema for dogs') },
      { role: 'primaryProperty', ...ref(4, 'primary property for dog') },
    ] },
    'list-sets': { sets: [
      { ...ref(2, 'superset for dogs'), superset: true, inside: [], elements: 1 },
      { ...ref(10, 'good dogs'), superset: false, inside: [ref(2, 'superset for dogs')], elements: 60 },
    ] },
    'list-set-links': { sets: [] },
    'list-elements': { elements: [
      { ...ref(20, 'Rover'), sets: [ref(2, 'superset for dogs')] },
      ...Array.from({ length: 60 }, (_, i) => ({ ...ref(100 + i, `good dog ${String(i).padStart(2, '0')}`), sets: [ref(10, 'good dogs')] })),
    ] },
    'list-properties': { properties: [
      { ...ref(4, 'primary property for dog'), primary: true, parents: [ref(3, 'JSON schema for dogs')], valuesFrom: [], type: 'object', required: true },
      { ...ref(5, 'breed'), primary: false, parents: [ref(4, 'primary property for dog')], valuesFrom: [], type: 'string', required: false },
    ], schemaFields: { read: true, withNoNode: [] } },
    'list-node-relationships': { out: { relationships: [] }, in: { relationships: [] }, types: [] },
  };
}

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

async function open({ data = answers(), fail = {}, refuse = null, hold = null, search = '' } = {}) {
  const calls = [];
  const opened = [];
  const statusSeen = [];
  let let_go = () => {};
  const held = new Promise((r) => { let_go = r; });
  const fetchFn = async (url) => {
    const u = new URL(url, 'https://home.example');
    const op = u.pathname.split('/').pop();
    calls.push(`${op}?${u.search.slice(1)}`);
    if (hold === op) await held;
    const status = refuse === op ? 403 : fail[op] ? 500 : 200;
    const body = status === 200 ? { success: true, data: { cursor: null, ...data[op] } } : { success: false, error: 'no' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body) };
  };
  const box = () => ({
    clientWidth: 1100, clientHeight: 640, scrollLeft: 0, scrollTop: 0, style: {},
    addEventListener() {}, removeEventListener() {}, contains: () => false, setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1100, height: 640 }),
  });
  const doms = new Map();
  const restore = install({ fetch: fetchFn, ResizeObserver: class { observe() {} disconnect() {} }, window: { addEventListener() {}, removeEventListener() {} }, document: { activeElement: null } });
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        __esModule: true,
        Link: ({ to, children, ...p }) => h('a', { ...p, href: to }, children),
        NavLink: ({ to, children, className, end, ...p }) => h('a', { ...p, href: to }, children),
        Navigate: () => null,
        Outlet: () => null,
        useLocation: () => ({ pathname: `/explorer/concept/${DOG}/graphical`, search, state: null }),
        useParams: () => ({ key: DOG }),
        useOutletContext: () => ({ concept: { key: DOG, name: 'dog' }, onReadStatus: (s) => statusSeen.push(s) }),
        useNavigate: () => () => {},
        useSearchParams: () => [new URLSearchParams(search), () => {}],
      },
      'pages/explorer/PanelsContext': {
        __esModule: true,
        usePanels: () => ({ preview: opened.length ? opened[opened.length - 1] : null, openPreview: (t) => opened.push(t), closePreview: () => opened.push(null) }),
      },
    }),
    onCommit: (tree) => {
      for (const n of all(tree, (x) => x.props && x.props.ref)) {
        const id = n.props.className || n.type;
        if (!doms.has(id)) doms.set(id, box());
        if (typeof n.props.ref === 'function') n.props.ref(doms.get(id)); else n.props.ref.current = doms.get(id);
      }
    },
  });
  const settle = async () => { await env.settle(); await sleep(3); await env.settle(); await sleep(1); await env.settle(); };
  try {
    const mod = env.load(path.join(EXPLORER, 'ConceptGraphical.jsx'));
    await env.mount(env.h(mod.default));
    await settle();
  } catch (e) { restore(); throw e; }
  return { env, calls, opened, statusSeen, settle, release: async () => { let_go(); await settle(); }, cleanup: restore, errors: env.errors };
}
const has = (n, c) => typeof n.props.className === 'string' && n.props.className.split(' ').includes(c);
const nodesIn = (p) => all(p.env.tree, (n) => n.type === 'button' && has(n, 'explorer-whole-node'));
const nodeNamed = (p, name) => nodesIn(p).find((n) => String(n.props['aria-label']).startsWith(name));
const buttonOf = (p, words) => all(p.env.tree, (n) => n.type === 'button' && text(n).trim() === words)[0];
const linesIn = (p) => all(p.env.tree, (n) => n.type === 'g' && has(n, 'explorer-whole-line'));

test('CGV-U1 (AC-1): the tab stands eighth, after "Pictures", under its own address, and its route opens the view; a header with no superset keeps two tabs', async () => {
  const p = await open();
  try {
    const routes = p.env.load(path.join(EXPLORER, 'explorerRoutes.jsx')).default;
    const kids = routes.find((r) => r.path === 'concept/:key').children;
    const at = kids.findIndex((r) => r.path === 'graphical');
    assert(at > 0 && kids[at - 1].path === 'pictures', show(kids.map((r) => r.path)));
    const Tabs = p.env.load(path.join(EXPLORER, 'Tabs.jsx')).default;
    await p.env.mount(p.env.h(Tabs, { conceptKey: DOG, title: 'dog' }));
    const tabs = all(p.env.tree, (n) => n.type === 'a');
    assert(show(tabs.slice(0, 8).map((n) => text(n).trim())) === show([...WORDS.X177, 'Graphical View']), show(tabs.map((n) => text(n))));
    assert(tabs[7].props.href === `/explorer/concept/${DOG}/graphical`, tabs[7].props.href);
    await p.env.mount(p.env.h(Tabs, { conceptKey: DOG, title: 'dog', noSuperset: true }));
    assert(all(p.env.tree, (n) => n.type === 'a').length === 2, 'two tabs with no superset');
  } finally { p.cleanup(); }
});

test('CGV-U2 (AC-10): it reads the concept through the reads that exist, from everyone\'s point of view, and says it is drawing until they answer', async () => {
  const p = await open({ hold: 'list-properties' });
  try {
    assert(nodesIn(p).length === 0, 'nothing drawn yet');
    const status = all(p.env.tree, (n) => n.props && n.props.role === 'status').map(text).join(' ');
    assert(status.includes('Drawing the picture of dog'), `X189 in the status region; got ${show(status)}`);
    await p.release();
    assert(nodesIn(p).length > 50, 'drawn');
    const ops = [...new Set(p.calls.map((c) => c.split('?')[0]))].sort();
    assert(show(ops) === show(['list-core-nodes', 'list-elements', 'list-node-relationships', 'list-properties', 'list-set-links', 'list-sets']), show(ops));
    for (const c of p.calls.filter((x) => !x.startsWith('list-set-links'))) assert(c.includes('pov=everyone'), c);
    assert(p.calls.find((c) => c.startsWith('list-node-relationships')).includes(`node=${key(2)}&types=ENUMERATES`), 'the superset\'s ENUMERATES alone');
    assert(p.errors.length === 0, show(p.errors.map((e) => e.message)));
  } finally { p.cleanup(); }
});

test('CGV-U3 (AC-5, AC-7): each node is a toggle button named by its name and its role, in its kind\'s look; pressing one opens its preview and lights its lines, and pressing it again closes it', async () => {
  const p = await open();
  try {
    const names = nodesIn(p).map((n) => n.props['aria-label']);
    for (const want of ['dog, concept header', 'superset for dogs, superset', 'JSON schema for dogs, JSON Schema · validation node', 'breed, property', 'good dogs, set', 'Rover, element', 'primary property for dog, primary property']) assert(names.includes(want), `${want} in ${show(names.slice(0, 8))}`);
    assert(nodeNamed(p, 'breed').props['data-kind'] === 'property' && nodeNamed(p, 'good dogs').props['data-kind'] === 'set', 'data-kind sets the look');
    await press(p.env, nodeNamed(p, 'Rover'));
    await p.settle();
    const t = p.opened[p.opened.length - 1];
    assert(t.kind === 'word' && t.key === key(20) && t.fromConceptKey === DOG, show(t));
    assert(nodeNamed(p, 'Rover').props['aria-pressed'] === true, 'pressed');
    const lit = linesIn(p).filter((n) => has(n, 'is-lit'));
    assert(lit.length === 1 && lit[0].props['data-type'] === 'HAS_ELEMENT', `one line lit; got ${lit.length}`);
    await press(p.env, nodeNamed(p, 'Rover'));
    await p.settle();
    assert(nodeNamed(p, 'Rover').props['aria-pressed'] === false && p.opened[p.opened.length - 1] === null, 'closed');
    await press(p.env, nodeNamed(p, 'good dogs'));
    const s = p.opened[p.opened.length - 1];
    assert(s.kind === 'set' && s.conceptKey === DOG && s.row.elements === 60 && s.row.setsInside === 0, `the set's preview has its counts; ${show(s)}`);
    await press(p.env, nodeNamed(p, 'dog, '));
    assert(p.opened[p.opened.length - 1].kind === 'concept', 'the header opens a concept\'s preview');
    await press(p.env, nodeNamed(p, 'breed'));
    assert(p.opened[p.opened.length - 1].kind === 'property', 'a property opens a property\'s preview');
  } finally { p.cleanup(); }
});

test('CGV-U4 (AC-7): pressing a line opens the preview of that relationship', async () => {
  const p = await open();
  try {
    const line = linesIn(p).find((n) => n.props['data-type'] === 'IS_THE_JSON_SCHEMA_FOR');
    const hit = all(line, (n) => n.type === 'path' && has(n, 'explorer-whole-hit'))[0];
    await press(p.env, hit);
    const t = p.opened[p.opened.length - 1];
    assert(t.kind === 'relationship' && show(t.relationship) === show({ type: 'IS_THE_JSON_SCHEMA_FOR', from: key(3), to: DOG }), show(t));
  } finally { p.cleanup(); }
});

test('CGV-U5 (AC-6): dragging a node moves it and its line without selecting it, and "Put back" returns it', async () => {
  const p = await open();
  try {
    const at = () => { const s = nodeNamed(p, 'superset for dogs').props.style; return [parseFloat(s.left), parseFloat(s.top)]; };
    const path0 = () => all(linesIn(p).find((n) => n.props['data-type'] === 'IS_THE_CONCEPT_FOR'), (n) => n.type === 'path')[0].props.d;
    const before = at();
    const d0 = path0();
    assert(buttonOf(p, own().putBack).props.disabled === true, '"Put back" has nothing to do yet');
    const target = { closest: () => null, setPointerCapture() {}, releasePointerCapture() {} };
    const ev = (x, y) => ({ pointerId: 1, button: 0, pointerType: 'mouse', clientX: x, clientY: y, currentTarget: target, target, preventDefault() {}, stopPropagation() {} });
    nodeNamed(p, 'superset for dogs').props.onPointerDown(ev(100, 100));
    nodeNamed(p, 'superset for dogs').props.onPointerMove(ev(190, 145));
    await p.settle();
    nodeNamed(p, 'superset for dogs').props.onPointerUp(ev(190, 145));
    await press(p.env, nodeNamed(p, 'superset for dogs')); // the click a browser sends after a drag
    await p.settle();
    const after = at();
    assert(after[0] > before[0] + 40 && after[1] > before[1] + 20, `moved from ${show(before)} to ${show(after)}`);
    assert(path0() !== d0, 'its line followed');
    assert(p.opened.length === 0, 'a drag selects nothing');
    await press(p.env, buttonOf(p, own().putBack));
    await p.settle();
    assert(show(at()) === show(before) && path0() === d0, 'back in its place');
  } finally { p.cleanup(); }
});

test('CGV-U6 (AC-9): a set that holds more than it shows says so, with a link to the Sets tab on that set that keeps the trail', async () => {
  const p = await open({ search: '?route=concepts' });
  try {
    const more = all(p.env.tree, (n) => n.type === 'a' && has(n, 'explorer-whole-more'))[0];
    assert(more && text(more).includes('12 more elements'), show(more && text(more)));
    assert(more.props.href === `/explorer/concept/${DOG}/sets?route=concepts&select=${key(10)}`, more.props.href);
    assert(text(p.env.tree).includes('Draws 49 of 61 elements.'), 'the foot gives the totals');
  } finally { p.cleanup(); }
});

test('CGV-U7 (AC-10): a failed core read shows the failure and reads again; a refused one goes to the gate', async () => {
  const fail = { 'list-core-nodes': true };
  const p = await open({ fail });
  try {
    assert(nodesIn(p).length === 0 && text(p.env.tree).includes('The Explorer could not draw this picture.'), 'the failure shows');
    fail['list-core-nodes'] = false;
    await press(p.env, buttonOf(p, WORDS.X33));
    await p.settle();
    assert(nodesIn(p).length > 50, '"Try again" draws it');
  } finally { p.cleanup(); }
  const q = await open({ refuse: 'list-sets' });
  try { assert(q.statusSeen.includes(403), 'a 403 goes to the gate'); } finally { q.cleanup(); }
});

test('CGV-U8 (AC-10): when the elements cannot be read the rest stays drawn, the view says so, and "Try again" reads them', async () => {
  const fail = { 'list-elements': true };
  const p = await open({ fail });
  try {
    assert(nodeNamed(p, 'good dogs') && nodeNamed(p, 'breed') && !nodeNamed(p, 'Rover'), 'the rest is drawn');
    assert(text(p.env.tree).includes(own().elementsFailed), 'it says so');
    fail['list-elements'] = false;
    await press(p.env, buttonOf(p, WORDS.X33));
    await p.settle();
    assert(nodeNamed(p, 'Rover') && !text(p.env.tree).includes(own().elementsFailed), 'then they are drawn');
  } finally { p.cleanup(); }
});

test('CGV-U9 (AC-2, AC-5): with no JSON Schema node its place is named and is no button; the key names the kinds and the relationship types drawn', async () => {
  const data = answers();
  data['list-core-nodes'].coreNodes = data['list-core-nodes'].coreNodes.slice(0, 2);
  data['list-properties'].properties = [];
  const p = await open({ data });
  try {
    assert(text(p.env.tree).includes(own().noSchema) && !nodesIn(p).some((n) => n.props['data-kind'] === 'empty'), 'the empty place is words, not a control');
    const keyText = text(all(p.env.tree, (n) => has(n, 'explorer-whole-key'))[0]);
    for (const w of ['concept header', 'superset', 'set', 'element', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT']) assert(keyText.includes(w), `${w} in the key`);
    assert(!keyText.includes('IS_A_PROPERTY_OF') && !keyText.includes('property'), 'and nothing that is not drawn');
  } finally { p.cleanup(); }
});

test('CGV-U10 (AC-8): "Zoom in", "Zoom out" and "Fit all" change the scale', async () => {
  const p = await open();
  try {
    const zoom = () => Number(all(p.env.tree, (n) => has(n, 'explorer-whole-host'))[0].props['data-zoom']);
    const z0 = zoom();
    await press(p.env, buttonOf(p, WORDS.X180[0]));
    assert(zoom() > z0, 'in');
    await press(p.env, buttonOf(p, WORDS.X180[1]));
    await press(p.env, buttonOf(p, WORDS.X180[1]));
    assert(zoom() < z0, 'out');
    await press(p.env, buttonOf(p, WORDS.X180[2]));
    await p.settle();
    assert(zoom() <= 1, 'fit');
  } finally { p.cleanup(); }
});

test('CGV-U11 (AC-6, AC-7): a drag the browser cancels leaves the next press of a node working', async () => {
  const p = await open();
  try {
    const n = nodeNamed(p, 'Rover');
    const ev = (x, y) => ({ button: 0, pointerId: 1, pointerType: 'touch', clientX: x, clientY: y, currentTarget: {}, preventDefault() {}, stopPropagation() {} });
    n.props.onPointerDown(ev(100, 100));
    n.props.onPointerMove(ev(140, 140));
    n.props.onPointerCancel(ev(140, 140));
    await p.settle();
    await press(p.env, nodeNamed(p, 'Rover'));
    assert(p.opened.length === 1 && p.opened[0].key === key(20), show(p.opened));
  } finally { p.cleanup(); }
});

// The real preview panel, on a target the view opened. `stored` answers describe-stored-json for a node's key: its
// tapestryJson, or 'fail', or 'refuse'. `opened()` changes the target as a press of another node does.
async function openPanel(target, stored = {}) {
  const calls = [];
  const statusSeen = [];
  const shown = { preview: target };
  const fetchFn = async (url) => {
    const u = new URL(url, 'https://home.example');
    const op = u.pathname.split('/').pop();
    calls.push(`${op}?${u.search.slice(1)}`);
    const held = op === 'describe-stored-json' ? stored[u.searchParams.get('node')] : null;
    const status = held === 'fail' ? 500 : held === 'refuse' ? 403 : 200;
    const data = op === 'describe-stored-json' ? { tapestryJson: held } : op === 'list-node-concepts' ? { concepts: [] } : op === 'check-node' ? { checks: [] } : {};
    const body = status === 200 ? { success: true, data } : { success: false, error: 'no' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body) };
  };
  const restore = install({ fetch: fetchFn });
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ to, children, ...p }) => h('a', { ...p, href: to }, children) },
      'pages/explorer/PanelsContext': { __esModule: true, usePanels: () => ({ preview: shown.preview, closePreview() {}, layoutMode: {} }) },
      'pages/explorer/useTrail': { __esModule: true, useTrailLinks: () => ({ link: () => ({ to: '/open' }) }) },
    }),
  });
  const settle = async () => { await env.settle(); await sleep(3); await env.settle(); await sleep(1); await env.settle(); };
  const onReadStatus = (s) => statusSeen.push(s);
  try {
    const Panel = env.load(path.join(EXPLORER, 'PreviewPanel.jsx')).default;
    const mount = async () => { await env.mount(env.h(Panel, { onReadStatus })); await settle(); };
    await mount();
    return { env, calls, statusSeen, settle, show: async (t) => { shown.preview = t; await mount(); }, cleanup: restore };
  } catch (e) { restore(); throw e; }
}
const tabsIn = (p) => all(p.env.tree, (n) => n.props && n.props.role === 'tab');
const chosen = (p) => tabsIn(p).filter((n) => n.props['aria-selected'] === true).map((n) => text(n).trim());
const jsonIn = (p) => all(p.env.tree, (n) => n.type === 'pre')[0];
const storedReads = (p) => p.calls.filter((c) => c.startsWith('describe-stored-json'));
const heldJson = (o) => ({ holds: 'json', text: JSON.stringify(o, null, 2), json: o, builtAt: null, checks: [] });
const ROVER = { kind: 'word', key: key(20), name: 'Rover', roleCaption: 'element', wide: true, json: true };

test('CGV-U12: every node of the view asks for the wide panel with the node\'s Tapestry JSON; a line asks for the wide panel alone', async () => {
  const p = await open();
  try {
    for (const name of ['dog, ', 'superset for dogs', 'JSON schema for dogs', 'primary property for dog', 'breed', 'good dogs', 'Rover']) {
      await press(p.env, nodeNamed(p, name));
      const t = p.opened[p.opened.length - 1];
      assert(t && t.key && t.wide === true && t.json === true, `${name}: ${show(t)}`);
    }
    const line = linesIn(p).find((n) => n.props['data-type'] === 'IS_THE_JSON_SCHEMA_FOR');
    await press(p.env, all(line, (n) => n.type === 'path' && has(n, 'explorer-whole-hit'))[0]);
    const t = p.opened[p.opened.length - 1];
    assert(t.kind === 'relationship' && t.wide === true && !t.json, show(t));
  } finally { p.cleanup(); }
});

test('CGV-U13: the panel opens on "Overview", under the title, with what it showed before; "Tapestry JSON" reads that one place and shows its text as stored', async () => {
  const doc = { word: { slug: 'rover', name: 'Rover' }, graphContext: {} };
  const p = await openPanel(ROVER, { [key(20)]: heldJson(doc) });
  try {
    assert(show(tabsIn(p).map((n) => text(n).trim())) === show(['Overview', 'Tapestry JSON']), show(tabsIn(p).map(text)));
    assert(show(chosen(p)) === show(['Overview']), show(chosen(p)));
    assert(text(p.env.tree).includes(WORDS.X102[1]) && !jsonIn(p), 'the overview, and no JSON');
    assert(storedReads(p).length === 0, 'nothing read before its tab is pressed');
    await press(p.env, tabsIn(p)[1]);
    await p.settle();
    assert(show(chosen(p)) === show(['Tapestry JSON']), show(chosen(p)));
    assert(show(storedReads(p)) === show([`describe-stored-json?node=${key(20)}&place=tapestry-json`]), show(storedReads(p)));
    assert(text(jsonIn(p)) === JSON.stringify(doc, null, 2), show(text(jsonIn(p))));
    assert(!text(p.env.tree).includes(WORDS.X102[1]), 'the overview gives way');
    assert(all(p.env.tree, (n) => n.type === 'a' && text(n).trim() === WORDS.X194[0]).length === 1, '"Open" stays');
    const panel = all(p.env.tree, (n) => n.props && n.props.role === 'tabpanel')[0];
    assert(panel && panel.props['aria-labelledby'] === tabsIn(p)[1].props.id && tabsIn(p)[1].props['aria-controls'] === panel.props.id, 'the tab and its panel name each other');
    await press(p.env, tabsIn(p)[0]);
    await p.settle();
    assert(text(p.env.tree).includes(WORDS.X102[1]) && !jsonIn(p), 'and back');
  } finally { p.cleanup(); }
});

test('CGV-U14: another node keeps the tab "Tapestry JSON" and shows its own JSON, never the last node\'s', async () => {
  const p = await openPanel(ROVER, { [key(20)]: heldJson({ word: { name: 'Rover' } }), [key(21)]: heldJson({ word: { name: 'Fido' } }) });
  try {
    await press(p.env, tabsIn(p)[1]);
    await p.settle();
    await p.show({ ...ROVER, key: key(21), name: 'Fido' });
    assert(show(chosen(p)) === show(['Tapestry JSON']), show(chosen(p)));
    assert(text(jsonIn(p)).includes('Fido') && !text(jsonIn(p)).includes('Rover'), text(jsonIn(p)));
    await p.show({ kind: 'relationship', name: 'HAS_ELEMENT', sentence: 'x', row: { type: 'HAS_ELEMENT', from: ref(2, 'a'), to: ref(20, 'b') }, wide: true });
    assert(tabsIn(p).length === 0 && !jsonIn(p) && text(p.env.tree).includes('HAS_ELEMENT'), 'a line has no JSON, so no tabs');
  } finally { p.cleanup(); }
});

test('CGV-U15: a node with no Tapestry JSON says so; text that is not JSON shows with a word on it; a failed read offers "Try again", and a refused one goes to the gate', async () => {
  const stored = {
    [key(20)]: { holds: 'nothing', text: null, json: null, builtAt: null, checks: [] },
    [key(21)]: { holds: 'non-json', text: '{broken', json: null, builtAt: null, checks: [] },
    [key(22)]: 'fail',
    [key(23)]: 'refuse',
  };
  const p = await openPanel(ROVER, stored);
  try {
    await press(p.env, tabsIn(p)[1]);
    await p.settle();
    assert(!jsonIn(p) && text(p.env.tree).includes(own().noJson), text(p.env.tree));
    for (const s of [own().noJson, own().unread]) assert(/prepared copy/.test(s || '') && !/LMDB|Tapestry JSON|build|Dashboard/i.test(s), `the panel's own sentence names the prepared copy, and nothing a developer would have to explain; got ${s}`);
    await p.show({ ...ROVER, key: key(21) });
    assert(text(jsonIn(p)) === '{broken' && text(p.env.tree).includes(WORDS.RA2[1]), text(p.env.tree));
    await p.show({ ...ROVER, key: key(22) });
    assert(!jsonIn(p) && text(p.env.tree).includes(own().unread) && !text(p.env.tree).includes(WORDS.X46), text(p.env.tree));
    stored[key(22)] = heldJson({ word: { name: 'again' } });
    await press(p.env, buttonOf(p, WORDS.X33));
    await p.settle();
    assert(text(jsonIn(p)).includes('again'), '"Try again" reads it');
    await p.show({ ...ROVER, key: key(23) });
    assert(p.statusSeen.includes(403), 'a 403 goes to the gate');
  } finally { p.cleanup(); }
});

test('CGV-U16: a preview opened from any other page keeps its width and has no tabs; the view\'s is wider', async () => {
  const p = await openPanel({ kind: 'word', key: key(20), name: 'Rover' });
  const aside = () => all(p.env.tree, (n) => n.type === 'aside')[0];
  try {
    assert(tabsIn(p).length === 0 && !has(aside(), 'explorer-preview-wide'), aside().props.className);
    await p.show(ROVER);
    assert(tabsIn(p).length === 2 && has(aside(), 'explorer-preview-wide'), aside().props.className);
  } finally { p.cleanup(); }
});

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
  console.log(`\nconcept-graphical-view: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
