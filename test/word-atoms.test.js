'use strict';
/**
 * node-reduction-verdict #3: a word's tab "Graphical View", rendered.
 *
 * Story: engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.md
 * ADR:   engineering-team/decisions/node-reduction-verdict/0003-one-read-places-a-words-atoms.md (Decisions 4 to 6)
 * Plan:  engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.test-plan.md (WA-U1 to WA-U14)
 *
 * Stack-free. Mounts WordGraphical.jsx in Node through test/helpers/jsxRender.js, with a stand-in router, the word page's
 * outlet, a stand-in for the panels that records what the preview panel is asked to open, and test/helpers/wordAtomsFixtures.js's
 * answers. What it opens is then given to the real PreviewPanel.jsx. The tab in the word page's own bar, its route, and a
 * node that is no word are tested in tapestry-explorer-word-relationships and tapestry-explorer-non-word.
 *
 * EXPECTED before the story is built: every test FAILS, since WordGraphical.jsx doesn't exist.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');
const F = require('./helpers/wordAtomsFixtures');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ADR = 'ADR node-reduction-verdict/0003';
const { WORDS, fill } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
const own = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js')).GRAPHICAL_WORDS;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOP = F.LOP.key;

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

/** The tab on the word, seen from `seen`. `see(key)` is the switch, `again()` a word read again, as after an edit. */
async function open({ answer = F.holland(), seen = F.SOURCE, fail = {}, refuse = null, hold = null, width = 1100, nested = null } = {}) {
  assert(fs.existsSync(path.join(EXPLORER, 'WordGraphical.jsx')), `ui/src/pages/explorer/WordGraphical.jsx does not exist yet (${ADR} Decision 5)`);
  const calls = [];
  const sent = [];
  const opened = [];
  const statusSeen = [];
  let letGo = () => {};
  const held = new Promise((r) => { letGo = r; });
  const word = nested ? nested.word : F.LOP;
  const now = { answer };
  const concepts = nested ? [nested.concept] : [F.SOURCE, F.WORD];
  const fetchFn = async (url, init) => {
    const u = new URL(url, 'https://home.example');
    const op = u.pathname.split('/').pop();
    calls.push(`${op}?${u.searchParams.get('node') ? 'node' : 'concept'}=${u.searchParams.get('node') || u.searchParams.get('concept')}&pov=${u.searchParams.get('pov')}`);
    sent.push((init && init.method) || 'GET');
    if (hold === op) await held;
    const status = refuse === op ? 403 : fail[op] ? 500 : 200;
    const concept = concepts.find((c) => c.key === u.searchParams.get('concept'));
    const data = {
      'describe-atoms': () => now.answer,
      'list-core-nodes': () => ({ coreNodes: nested ? nested.coreNodes : F.core(concept), missing: [], cursor: null }),
      'list-properties': () => ({ properties: nested ? nested.properties : F.tree(concept), schemaFields: { read: true, withNoNode: [] }, cursor: null }),
    }[op];
    const body = status === 200 && data ? { success: true, data: data() } : { success: false, error: 'no' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => show(body) };
  };
  const box = () => ({
    clientWidth: width, clientHeight: 640, scrollLeft: 0, scrollTop: 0, style: {},
    addEventListener() {}, removeEventListener() {}, contains: () => false, setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height: 640 }),
  });
  const doms = new Map();
  const restore = install({ fetch: fetchFn, ResizeObserver: class { observe() {} disconnect() {} }, window: { addEventListener() {}, removeEventListener() {} }, document: { activeElement: null } });
  const ctx = { nodeKey: word.key, seen: seen.key, version: 0, check: null, role: 'owner', onReadStatus: (s) => statusSeen.push(s), data: { node: { tapestryKey: word.key, name: word.name }, concepts: concepts.map((c) => ({ tapestryKey: c.key, name: c.name })) } };
  let setCtx = () => {};
  let outlet = null;
  let setPreview = () => {};
  let previewNow = null;
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        __esModule: true,
        Link: ({ to, children, state, ...p }) => h('a', { ...p, href: typeof to === 'string' ? to : show(to) }, children),
        NavLink: ({ to, children, className, end, ...p }) => h('a', { ...p, href: to }, children),
        Navigate: () => null,
        Outlet: () => null,
        useLocation: () => ({ pathname: `/explorer/node/${word.key}/graphical`, search: `?from=${ctx.seen}`, state: null }),
        useParams: () => ({ key: word.key }),
        useOutletContext: () => outlet,
        useNavigate: () => () => {},
        useSearchParams: () => [new URLSearchParams(`from=${ctx.seen}`), () => {}],
      },
      'pages/explorer/PanelsContext': {
        __esModule: true,
        usePanels: () => ({ preview: previewNow, openPreview: (t) => { opened.push(t); previewNow = t; setPreview(t); }, closePreview: () => { opened.push(null); previewNow = null; setPreview(null); }, layoutMode: { floating: false, listFloat: false, previewFloat: false }, renames: new Map() }),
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
    const Tab = env.load(path.join(EXPLORER, 'WordGraphical.jsx')).default;
    // The word page: it hands the tab what the outlet holds, and draws it again when that, or the panels, change.
    const Page = function Page() {
      const [held, set] = env.React.useState(ctx);
      const [, setP] = env.React.useState(null);
      setCtx = set;
      setPreview = setP;
      outlet = held;
      return env.h(Tab);
    };
    await env.mount(env.h(Page));
    await settle();
  } catch (e) { restore(); throw e; }
  const move = async (more) => { Object.assign(ctx, more); setCtx({ ...ctx }); await settle(); };
  return {
    env, calls, sent, opened, statusSeen, settle, fail, cleanup: restore,
    see: (concept) => move({ seen: concept.key }),
    again: (next) => { if (next) now.answer = next; return move({ version: ctx.version + 1 }); },
    release: async () => { letGo(); await settle(); },
    /** What the preview panel shows for a target: the panel's own tree. */
    preview: async (target) => {
      previewNow = target;
      const Panel = env.load(path.join(EXPLORER, 'PreviewPanel.jsx')).default;
      await env.mount(env.h(Panel, { onReadStatus: (s) => statusSeen.push(s) }));
      await settle();
      return env.tree;
    },
  };
}
const has = (n, c) => typeof n.props.className === 'string' && n.props.className.split(' ').includes(c);
const nodesIn = (p) => all(p.env.tree, (n) => n.type === 'button' && has(n, 'explorer-whole-node'));
const ofKind = (p, kind) => nodesIn(p).filter((n) => n.props['data-kind'] === kind);
const placesIn = (p) => all(p.env.tree, (n) => has(n, 'explorer-whole-place') && n.props['data-kind'] === 'place');
const named = (p, kind, name) => { const hit = ofKind(p, kind).filter((n) => String(n.props['aria-label']).startsWith(name)); assert(hit.length >= 1, `a ${kind} named ${name}; got ${show(ofKind(p, kind).map((n) => n.props['aria-label']))}`); return hit[0]; };
const linesIn = (p, type) => all(p.env.tree, (n) => n.type === 'g' && has(n, 'explorer-whole-line') && (!type || n.props['data-type'] === type));
const buttonOf = (p, words) => all(p.env.tree, (n) => n.type === 'button' && flat(text(n)) === words)[0];
const said = (p) => flat(text(p.env.tree));
const linkOf = (p, words) => all(p.env.tree, (n) => n.type === 'a' && flat(text(n)) === words)[0];
const with_ = async (options, fn) => { const p = await open(options); try { await fn(p); assert(p.env.errors.length === 0, `no error in the page; got ${show(p.env.errors.map((e) => e.message))}`); } finally { p.cleanup(); } };

test('WA-U1 (AC2, AC4): seen from external source it draws the word, its six Atoms with their values and the six properties, and says that the other three belong to word', () => with_({}, async (p) => {
  assert(ofKind(p, 'atom').length === 6 && ofKind(p, 'value').length === 6 && ofKind(p, 'property').length === 6, `six of each; got ${show(['atom', 'value', 'property'].map((k) => ofKind(p, k).length))}`);
  assert(nodesIn(p).some((n) => String(n.props['aria-label']).startsWith(F.LOP.name)) && nodesIn(p).some((n) => n.props['data-kind'] === 'header' && String(n.props['aria-label']).startsWith('external source')), 'the word and the header');
  assert(said(p).includes('6 of its 9 Atoms belong to external source.') && said(p).includes('The others belong to word.'), `the line over it; got ${said(p).slice(0, 300)}`);
  assert(all(p.env.tree, (n) => ['strong', 'b'].includes(n.type)).some((n) => text(n) === 'external source'), 'the concept in bold, as in every such line');
}));

test('WA-U2 (AC2): choosing word in "Seen from" draws word\'s three, with its three empty places, and says where the rest are; it reads word\'s nodes alone, not the Atoms again', () => with_({}, async (p) => {
  const before = p.calls.length;
  await p.see(F.WORD);
  assert(ofKind(p, 'atom').length === 3 && placesIn(p).length === 3, `three and three; got ${ofKind(p, 'atom').length} and ${placesIn(p).length}`);
  assert(said(p).includes('3 of its 9 Atoms belong to word.') && said(p).includes('The others belong to external source.'), said(p).slice(0, 300));
  const now = p.calls.slice(before).sort();
  assert(show(now) === show([`list-core-nodes?concept=${F.WORD.key}&pov=everyone`, `list-properties?concept=${F.WORD.key}&pov=everyone`]), `the two reads of the concept; got ${show(now)}`);
}));

test('WA-U3 (AC8): it sends three reads, from everyone\'s point of view, and nothing that changes the graph; while they are out it says it is reading, and a word read again reads its Atoms again', async () => {
  const p = await open({ hold: 'describe-atoms' });
  try {
    assert(nodesIn(p).length === 0, 'nothing drawn yet');
    const status = all(p.env.tree, (n) => n.props && n.props.role === 'status').map(text).join(' ');
    assert(flat(status) !== '' && status.includes(F.LOP.name), `it says it is reading; got ${show(status)}`);
    await p.release();
    assert(nodesIn(p).length > 15, 'drawn');
    assert(show([...p.calls].sort()) === show([`describe-atoms?node=${LOP}&pov=everyone`, `list-core-nodes?concept=${F.SOURCE.key}&pov=everyone`, `list-properties?concept=${F.SOURCE.key}&pov=everyone`]), show(p.calls));
    await p.again(F.change({ ...F.holland(), matches: 'fails' }, F.SOURCE, 'externalSource.slug', { differs: true }));
    assert(p.calls.filter((c) => c.startsWith('describe-atoms')).length === 2 && said(p).includes('differs'), 'read again, and drawn as it is now');
    assert(p.sent.every((m) => m === 'GET'), 'reads alone');
  } finally { p.cleanup(); }
});

test('WA-U4 (AC5): with no Atoms the six are drawn dashed, named as proposed, with dashed values and lines, and it says so', () => with_({ answer: F.proposed(F.holland()) }, async (p) => {
  assert(said(p).includes('It has no Atoms yet. The dashed ones are proposed.'), said(p).slice(0, 300));
  for (const [kind, words] of [['atom', 'proposed Atom'], ['value', 'proposed value']]) {
    const its = ofKind(p, kind);
    assert(its.length === 6 && its.every((n) => String(n.props['data-proposed']) === 'true' && n.props['aria-label'].endsWith(words)), `${kind}: marked and named; got ${show(its.map((n) => [n.props['data-proposed'], n.props['aria-label']]))}`);
  }
  for (const type of ['IS_ATOMIZED_INTO', 'IS_AN_ATOM_OF', 'HAS_TAPESTRY_VALUE']) assert(linesIn(p, type).length === 6 && linesIn(p, type).every((n) => has(n, 'is-proposed')), `${type}: six, dashed`);
  assert(linesIn(p, 'IS_A_PROPERTY_OF').every((n) => !has(n, 'is-proposed')), 'and no line the graph holds');
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer-graphical.css'), 'utf8');
  assert(/\.is-proposed[^{]*\{[^}]*stroke-dasharray/.test(css) && /\[data-proposed="true"\][^{]*\{[^}]*dashed/.test(css), 'the style sheet dashes both');
}));

test('WA-U5 (AC5, AC7): a word that can\'t be reduced says so, and one whose Atoms no longer match says that, each with the link "Node reduction" to that tab', async () => {
  const link = `/explorer/node/${LOP}?`;
  for (const [answer, words] of [[{ ...F.proposed(F.holland()), reducible: 'fails' }, "It can't be reduced yet. The dashed Atoms are the ones it could have."], [{ ...F.holland(), matches: 'fails' }, 'Its Atoms no longer match its data.']]) {
    await with_({ answer }, async (p) => {
      assert(said(p).includes(words), `${words}; got ${said(p).slice(0, 300)}`);
      const a = linkOf(p, WORDS.X198[2]);
      assert(a && a.props.href.startsWith(link) && a.props.href.includes('advanced=reduction') && a.props.href.includes(`from=${F.SOURCE.key}`), `the link; got ${show(a && a.props.href)}`);
    });
  }
  await with_({}, async (p) => assert(!linkOf(p, WORDS.X198[2]), 'and no link when nothing is wrong'));
});

test('WA-U6 (AC6): an empty place shows its field and its reason, and can\'t be pressed: each reason in its own words', () => with_({ nested: F.nested(), answer: F.nested().answer, seen: F.nested().concept }, async (p) => {
  const want = { origin: 'not filled', home: 'not filled', town: 'not filled', tags: 'a list', age: "can't be a value node", note: 'no Atom', extra: 'no property node', width: 'no property node' };
  const got = Object.fromEntries(placesIn(p).map((n) => [Object.keys(want).find((k) => flat(text(n)).startsWith(k)), flat(text(n))]));
  for (const [field, words] of Object.entries(want)) assert(got[field] === `${field} ${words}` || got[field] === `${field}${words}`, `${field}: ${words}; got ${show(got)}`);
  assert(placesIn(p).length === 8 && placesIn(p).every((n) => n.type !== 'button' && !n.props.onClick), 'words, not controls');
  await p.see(F.nested().concept);
}).then(() => with_({ seen: F.WORD }, async (p) => assert(placesIn(p).filter((n) => text(n).includes('from the graph')).length === 2, 'wordTypes and coreMemberOf come from the graph'))));

test('WA-U7 (AC7): an Atom that differs says so under its name and in its accessible name; the others don\'t, and nothing is dashed beside them', () => with_({ answer: F.change({ ...F.holland(), matches: 'fails' }, F.SOURCE, 'externalSource.slug', { differs: true }) }, async (p) => {
  const slug = named(p, 'atom', 'slug');
  assert(text(slug).includes('differs') && slug.props['aria-label'].includes('differs'), `slug; got ${show([text(slug), slug.props['aria-label']])}`);
  assert(ofKind(p, 'atom').filter((n) => text(n).includes('differs')).length === 1 && !nodesIn(p).some((n) => String(n.props['data-proposed']) === 'true'), 'it alone, and nothing proposed');
}));

test('WA-U8 (AC8): pressing an Atom lights it and its property node together, with its three lines, and opens its preview: its field in full and its whole value, with "Open" to its page; pressing it again closes it', () => with_({}, async (p) => {
  const slug = () => named(p, 'atom', 'slug');
  await press(p.env, slug());
  await p.settle();
  assert(slug().props['aria-pressed'] === true && has(named(p, 'property', 'slug'), 'is-near'), 'the Atom pressed, its property lit');
  assert(show(linesIn(p).filter((n) => has(n, 'is-lit')).map((n) => n.props['data-type']).sort()) === show(['HAS_TAPESTRY_VALUE', 'IS_AN_ATOM_OF', 'IS_ATOMIZED_INTO']), 'its three lines');
  const target = p.opened[p.opened.length - 1];
  await press(p.env, slug());
  assert(slug().props['aria-pressed'] === false && p.opened[p.opened.length - 1] === null, 'pressed again, closed');
  const panel = flat(text(await p.preview(target)));
  assert(['Atom', 'Field', 'externalSource.slug', 'Value', F.DATA.externalSource.slug].every((w) => panel.includes(w)) && !panel.includes('proposed'), `the preview; got ${panel}`);
  const link = linkOf(p, WORDS.X194[0]);
  assert(link && link.props.href.startsWith(`/explorer/node/${F.ATOM('externalSource.slug')}`), `"Open" goes to the Atom's page; got ${show(link && link.props.href)}`);
}));

test('WA-U9 (AC8): a proposed Atom\'s preview says it is proposed, with its field and value and no "Open"; a value\'s shows it whole, however long, with "Open" only when it is the key of a node', async () => {
  await with_({ answer: F.proposed(F.holland()) }, async (p) => {
    await press(p.env, named(p, 'atom', 'bTag'));
    const panel = flat(text(await p.preview(p.opened[p.opened.length - 1])));
    assert(['proposed Atom', 'Field', 'externalSource.bTag', 'Value', F.DATA.externalSource.bTag].every((w) => panel.includes(w)), `the preview; got ${panel}`);
    assert(!linkOf(p, WORDS.X194[0]), 'nothing to open');
  });
  const long = 'a long text '.repeat(160).trim();
  await with_({ answer: F.change(F.change(F.holland(), F.SOURCE, 'externalSource.description', { value: long }), F.SOURCE, 'externalSource.bTag', { value: F.key(900) }) }, async (p) => {
    const value = named(p, 'value', 'a long text');
    await press(p.env, value);
    const panel = text(await p.preview(p.opened[p.opened.length - 1]));
    assert(panel.includes(long) && flat(panel).includes('tapestry value') && flat(panel).includes('Value'), `the whole ${long.length} characters; got ${panel.length}`);
    assert(!linkOf(p, WORDS.X194[0]), 'a text has no page');
  });
  await with_({ answer: F.change(F.holland(), F.SOURCE, 'externalSource.bTag', { value: F.key(900) }) }, async (p) => {
    await press(p.env, named(p, 'value', F.key(900)));
    await p.preview(p.opened[p.opened.length - 1]);
    const link = linkOf(p, WORDS.X194[0]);
    assert(link && link.props.href.startsWith(`/explorer/node/${F.key(900)}`), `a key opens its node; got ${show(link && link.props.href)}`);
  });
});

test('WA-U10 (AC8): a node drags with its lines and selects nothing, "Put back" returns it, zoom and "Fit all" change the scale', () => with_({}, async (p) => {
  const at = () => { const s = named(p, 'atom', 'slug').props.style; return [parseFloat(s.left), parseFloat(s.top)]; };
  const before = at();
  const target = { closest: () => null, setPointerCapture() {}, releasePointerCapture() {} };
  const ev = (x, y) => ({ pointerId: 1, button: 0, pointerType: 'mouse', clientX: x, clientY: y, currentTarget: target, target, preventDefault() {}, stopPropagation() {} });
  const drag = async () => {
    named(p, 'atom', 'slug').props.onPointerDown(ev(100, 100));
    named(p, 'atom', 'slug').props.onPointerMove(ev(190, 145));
    await p.settle();
    named(p, 'atom', 'slug').props.onPointerUp(ev(190, 145));
    await press(p.env, named(p, 'atom', 'slug'));
  };
  assert(buttonOf(p, own.putBack).props.disabled === true, '"Put back" has nothing to do yet');
  await drag();
  assert(at()[0] > before[0] + 40 && p.opened.length === 0, `moved, nothing selected; got ${show([before, at()])}`);
  await press(p.env, buttonOf(p, own.putBack));
  assert(show(at()) === show(before), 'back in its place');
  const zoom = () => Number(all(p.env.tree, (n) => has(n, 'explorer-whole-host'))[0].props['data-zoom']);
  const z = zoom();
  await press(p.env, buttonOf(p, WORDS.X180[0]));
  assert(zoom() > z, '"Zoom in"');
  await press(p.env, buttonOf(p, WORDS.X180[2]));
  assert(zoom() <= 1, '"Fit all"');
}));

test('WA-U11 (AC8): the key names each shape and each relationship drawn, and none that isn\'t', async () => {
  const key = (p) => flat(text(all(p.env.tree, (n) => has(n, 'explorer-whole-key'))[0]));
  await with_({}, async (p) => {
    for (const w of ['concept header', 'superset', 'property', 'Atom', 'tapestry value', 'IS_ATOMIZED_INTO', 'IS_AN_ATOM_OF', 'HAS_TAPESTRY_VALUE', 'HAS_ELEMENT']) assert(key(p).includes(w), `${w} in the key; got ${key(p)}`);
    assert(!key(p).includes('proposed') && !key(p).includes('ENUMERATES'), 'nothing that is not drawn');
  });
  await with_({ answer: F.proposed(F.holland()) }, async (p) => assert(key(p).includes('proposed Atom') && key(p).includes('proposed value'), `the proposed ones by their names; got ${key(p)}`));
});

test('WA-U12 (AC8): when any of the three reads fails it says so and draws nothing, and "Try again" sends that one again; a refused read goes to the gate', async () => {
  for (const op of ['describe-atoms', 'list-core-nodes', 'list-properties']) {
    await with_({ fail: { [op]: true } }, async (p) => {
      assert(nodesIn(p).length === 0 && all(p.env.tree, (n) => n.props && n.props.role === 'alert').length === 1, `${op}: the failure shows alone`);
      const before = p.calls.length;
      p.fail[op] = false;
      await press(p.env, buttonOf(p, WORDS.X33));
      await p.settle();
      assert(nodesIn(p).length > 15 && p.calls.slice(before).every((c) => c.startsWith(op)) && p.calls.length === before + 1, `${op}: read again, and drawn; got ${show(p.calls.slice(before))}`);
    });
  }
  const q = await open({ refuse: 'describe-atoms' });
  try { assert(q.statusSeen.includes(403), 'a 403 goes to the gate'); } finally { q.cleanup(); }
});

test('WA-U13 (AC8): a concept with no property tree says so, and still draws the word under its sets', () => {
  const answer = F.holland();
  Object.assign(answer.concepts[0], { tree: 'none', atoms: 0, places: [] });
  answer.count = 3;
  return with_({ answer }, async (p) => {
    assert(said(p).includes("The concept external source has no property tree, so it holds none of this word's Atoms."), said(p).slice(0, 400));
    assert(ofKind(p, 'atom').length === 0 && nodesIn(p).some((n) => String(n.props['aria-label']).startsWith(F.LOP.name)), 'the word is there');
  });
});

test('WA-U14 (AC8): on a phone it opens on the word and its Atoms at half size or more', () => with_({ width: 340 }, async (p) => {
  const zoom = Number(all(p.env.tree, (n) => has(n, 'explorer-whole-host'))[0].props['data-zoom']);
  assert(zoom >= 0.5 && zoom < 0.65, `the scale; got ${zoom}`);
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
  console.log(`\nword-atoms: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
