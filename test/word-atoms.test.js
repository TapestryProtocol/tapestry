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
 *
 * node-reduction-verdict #5: "Create its Atoms…" on this tab.
 *
 * Story: engineering-team/stories/node-reduction-verdict/5-create-atoms-from-the-picture.md
 * ADR:   engineering-team/decisions/node-reduction-verdict/0004-one-create-atoms-control-on-two-tabs.md
 * Plan:  engineering-team/stories/node-reduction-verdict/5-create-atoms-from-the-picture.test-plan.md (WA-U15 to WA-U37)
 *
 * The stand-in server answers graph create-atoms too, and gives the word its Atoms once a change is sent. The outlet's
 * refreshWord raises `version`, as the word page's does; the page draws the real toast; and each ref records its focus.
 * "Node reduction" keeps its own suite, tapestry-explorer-node-reduction, which that story leaves as it is.
 *
 * EXPECTED before story 5 is built: WA-U15 to WA-U31 FAIL, each for want of the button or its words; the rest pass.
 * WA-U32 was added while building, and WA-U33 to WA-U37 from review round 1. Before that round's fix WA-U33 to WA-U36 FAIL.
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

/** graph create-atoms' answers, as "Node reduction"'s suite gives them: Holland Lop's nine Atoms, seven values made and two shared. */
const MATCH = { outcome: 'passes', cause: null, unplaced: 0, differences: [] };
const WOULD = { outcome: 'would-create', atoms: 9, values: { made: 7, shared: 2 }, match: MATCH, change: null };
const CREATED = { ...WOULD, outcome: 'created', change: { id: F.key(701), at: '2026-12-25T10:00:00.000Z' } };
const ALREADY = { ...WOULD, outcome: 'already-atomized', values: { made: 0, shared: 0 } };

/**
 * The tab on the word, seen from `seen`. `see(key)` is the switch, `again()` a word read again, as after an edit.
 * `create` holds create-atoms' answers in order, null for the usual one: a dry run's counts, or the Atoms made, which
 * `made` then is what describe-atoms answers. `holdBack(op)` keeps that operation's next answers until what it gives is called.
 */
async function open({ answer = F.holland(), seen = F.SOURCE, fail = {}, refuse = null, hold = null, width = 1100, nested = null, role = 'owner', create = [], made = F.holland() } = {}) {
  assert(fs.existsSync(path.join(EXPLORER, 'WordGraphical.jsx')), `ui/src/pages/explorer/WordGraphical.jsx does not exist yet (${ADR} Decision 5)`);
  const calls = [];
  const sent = [];
  const opened = [];
  const statusSeen = [];
  const posts = [];
  const focused = [];
  const gates = {};
  let refreshed = 0;
  let letGo = () => {};
  const held = new Promise((r) => { letGo = r; });
  const word = nested ? nested.word : F.LOP;
  const now = { answer };
  const concepts = nested ? [nested.concept] : [F.SOURCE, F.WORD];
  const fetchFn = async (url, init) => {
    const u = new URL(url, 'https://home.example');
    const op = u.pathname.split('/').pop();
    if (init && init.method === 'POST') {
      const body = JSON.parse(init.body);
      posts.push({ op, ...body });
      sent.push('POST');
      const given = create[posts.length - 1] || null;
      if (gates[op]) await gates[op];
      const out = given || { status: 200, body: { success: true, data: body.dryRun === true ? WOULD : CREATED } };
      const done = out.body.success ? out.body.data.outcome : null;
      if (done === 'created' || done === 'already-atomized') now.answer = made;
      return { ok: out.status === 200, status: out.status, headers: { get: () => 'application/json' }, json: async () => out.body, text: async () => show(out.body) };
    }
    calls.push(`${op}?${u.searchParams.get('node') ? 'node' : 'concept'}=${u.searchParams.get('node') || u.searchParams.get('concept')}&pov=${u.searchParams.get('pov')}`);
    sent.push((init && init.method) || 'GET');
    if (hold === op) await held;
    if (gates[op]) await gates[op];
    const status = refuse === op ? 403 : fail[op] ? 500 : 200;
    const concept = concepts.find((c) => c.key === u.searchParams.get('concept'));
    const data = {
      'describe-atoms': () => now.answer,
      'list-core-nodes': () => ({ coreNodes: nested ? nested.coreNodes : F.core(concept), missing: [], cursor: null }),
      'list-properties': () => ({ properties: nested ? nested.properties : F.tree(concept), schemaFields: { read: true, withNoNode: [] }, cursor: null }),
    }[op];
    // A new object each time, as an answer read from the network is.
    const body = status === 200 && data ? { success: true, data: JSON.parse(show(data())) } : { success: false, error: 'no' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => show(body) };
  };
  const box = () => ({
    clientWidth: width, clientHeight: 640, scrollLeft: 0, scrollTop: 0, style: {},
    addEventListener() {}, removeEventListener() {}, contains: () => false, setPointerCapture() {}, releasePointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height: 640 }),
  });
  // One stand-in for each element with a ref, kept while it is drawn. Its focus() records the element as last drawn.
  const doms = new Map();
  const restore = install({ fetch: fetchFn, ResizeObserver: class { observe() {} disconnect() {} }, window: { addEventListener() {}, removeEventListener() {} }, document: { activeElement: null } });
  const ctx = { nodeKey: word.key, seen: seen.key, version: 0, check: null, role, refreshWord: () => { refreshed += 1; ctx.version += 1; setCtx({ ...ctx }); }, onReadStatus: (s) => statusSeen.push(s), data: { node: { tapestryKey: word.key, name: word.name }, concepts: concepts.map((c) => ({ tapestryKey: c.key, name: c.name })) } };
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
        const id = n.type === 'button' ? `button ${flat(text(n))}` : n.props.className || n.type;
        if (!doms.has(id)) doms.set(id, { ...box(), focus() { focused.push(this.is); } });
        doms.get(id).is = n;
        if (typeof n.props.ref === 'function') n.props.ref(doms.get(id)); else n.props.ref.current = doms.get(id);
      }
    },
  });
  const settle = async () => { await env.settle(); await sleep(3); await env.settle(); await sleep(1); await env.settle(); };
  try {
    const Tab = env.load(path.join(EXPLORER, 'WordGraphical.jsx')).default;
    const { ToastProvider } = env.load(path.join(EXPLORER, 'ToastContext.jsx'));
    // The word page: it hands the tab what the outlet holds, and draws it again when that, or the panels, change.
    const Page = function Page() {
      const [held, set] = env.React.useState(ctx);
      const [, setP] = env.React.useState(null);
      setCtx = set;
      setPreview = setP;
      outlet = held;
      return env.h(ToastProvider, null, env.h(Tab));
    };
    await env.mount(env.h(Page));
    await settle();
  } catch (e) { restore(); throw e; }
  const move = async (more) => { Object.assign(ctx, more); setCtx({ ...ctx }); await settle(); };
  return {
    env, calls, sent, posts, opened, focused, statusSeen, settle, fail, cleanup: restore,
    refreshes: () => refreshed,
    holdBack: (op) => { let go; gates[op] = new Promise((r) => { go = r; }); return async () => { delete gates[op]; go(); await settle(); }; },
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

// ── story node-reduction-verdict #5: "Create its Atoms…" on this tab ──
const ADR4 = 'ADR node-reduction-verdict/0004';
// AT14 and AT15 as the owner approved them. WA-L2 holds WORDS to the same text.
const COVERS = 'This makes the Atoms for all of its concepts, not only {concept}.';
const CANT = `${F.LOP.name} can't be reduced now.`;
const DASHED = F.proposed(F.holland());
const LOP_IS = { name: F.LOP.name };
const DRY = { op: 'create-atoms', node: LOP, dryRun: true };
const GO = { op: 'create-atoms', node: LOP };
const TITLE = fill(WORDS.CH361, LOP_IS);
const TOAST = fill(WORDS.CH365, LOP_IS);
const NOT_CREATED = fill(WORDS.CH366, LOP_IS);
const SECRET = 'per design D9, run graph create-atoms';
const no = (status, code, more = {}) => ({ status, body: { success: false, code, error: SECRET, ...more } });
const already = { status: 200, body: { success: true, data: ALREADY } };
const askButton = (p) => buttonOf(p, WORDS.CH360);
const makeButton = (p) => buttonOf(p, WORDS.CH364);
const toastsIn = (p) => all(p.env.tree, (n) => has(n, 'explorer-toast-text')).map((n) => flat(text(n)));
const alertsIn = (p) => all(p.env.tree, (n) => n.props && n.props.role === 'alert');
const readsOfAtoms = (p) => p.calls.filter((c) => c.startsWith('describe-atoms')).length;
const solid = (p) => ofKind(p, 'atom').filter((n) => String(n.props['data-proposed']) !== 'true').length;
const dashed = (p) => ofKind(p, 'atom').length - solid(p);
// As a browser presses: it doesn't wait for what the press sends, so an answer can be held back.
const pressOn = async (p, node, words) => { assert(node, `a button "${words}"; the tab reads "${said(p).slice(0, 90)}"`); assert(!node.props.disabled, `"${words}" can be pressed`); node.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} }); await p.settle(); };
/** The tab of a word that can be reduced and has no Atoms, with "Create its Atoms…" pressed. */
const onCard = (options, fn) => with_({ answer: DASHED, ...options }, async (p) => {
  assert(askButton(p), `the tab shows "${WORDS.CH360}" (${ADR4} Decision 2); it reads "${said(p).slice(0, 90)}"`);
  await pressOn(p, askButton(p), WORDS.CH360);
  await fn(p);
});
/** Where a word stands among everything drawn, to compare two places on the tab. */
const orderOf = (p) => all(p.env.tree, (n) => typeof n.type === 'string');

test('WA-U15 (#5 AC1): for a word that can be reduced and has no Atoms the owner and an admin get "Create its Atoms…", under the line over the picture and above the picture, from either concept; anyone else gets the same picture without it', async () => {
  for (const [role, may] of [['owner', true], ['admin', true], ['guest', false], [null, false]]) {
    await with_({ answer: DASHED, role }, async (p) => {
      for (const [concept, atoms] of [[F.SOURCE, 6], [F.WORD, 3]]) {
        if (concept === F.WORD) await p.see(F.WORD);
        const at = `${role}, seen from ${concept.name}`;
        assert(dashed(p) === atoms && said(p).includes(WORDS.AT4), `${at}: guard: ${atoms} dashed Atoms; got ${dashed(p)}`);
        assert(!!askButton(p) === may, `${at}: "${WORDS.CH360}" ${may ? 'stands' : "doesn't"} (${ADR4} Decision 2)`);
        if (!may) continue;
        const order = orderOf(p);
        const [line, button, picture] = [order.findIndex((n) => has(n, 'explorer-whole-lines-said')), order.indexOf(askButton(p)), order.findIndex((n) => has(n, 'explorer-whole-host'))];
        assert(line >= 0 && line < button && button < picture, `${at}: under the line and above the picture; got ${show([line, button, picture])}`);
      }
      assert(p.posts.length === 0, `${role}: opening the tab and choosing another concept send no change; got ${show(p.posts)}`);
    });
  }
});

test('WA-U16 (#5 AC1): the button stands also when none of the dashed Atoms are this concept\'s, since the word gets them all the same', () => {
  const answer = F.proposed(F.holland());
  for (const x of answer.concepts[1].places) if (x.proposed) Object.assign(x, { proposed: false, why: 'not-filled', value: null });
  return with_({ answer, seen: F.WORD }, async (p) => {
    assert(ofKind(p, 'atom').length === 0 && said(p).includes(WORDS.AT12), `guard: none here; got ${said(p).slice(0, 300)}`);
    assert(askButton(p), `"${WORDS.CH360}" stands`);
  });
});

test('WA-U17 (#5 AC1): no button for a word that has Atoms, that can\'t be reduced, or whose check didn\'t run, and none while the tab is read or could not be; a word that can\'t be reduced keeps its link to "Node reduction"', async () => {
  await with_({ answer: DASHED }, async (p) => assert(askButton(p), 'guard: the word that can be reduced has it'));
  for (const [what, answer] of [['has Atoms', F.holland()], ["can't be reduced", { ...DASHED, reducible: 'fails' }], ['not checked', { ...DASHED, reducible: 'unchecked' }]]) {
    await with_({ answer }, async (p) => {
      assert(ofKind(p, 'atom').length === 6 && !askButton(p), `${what}: the picture, with no button`);
      assert(!!linkOf(p, WORDS.X198[2]) === (what !== 'has Atoms'), `${what}: ${what === 'has Atoms' ? 'no link' : 'the link stays'}`);
    });
  }
  await with_({ answer: DASHED, fail: { 'describe-atoms': true } }, async (p) => assert(alertsIn(p).length === 1 && !askButton(p), 'the failure shows without it'));
  await with_({ answer: DASHED, hold: 'describe-atoms' }, async (p) => {
    assert(nodesIn(p).length === 0 && !askButton(p), 'none before the word is read');
    await p.release();
    assert(askButton(p), 'and there once it is');
  });
});

test('WA-U18 (#5 AC2): the button asks first. It sends one dry run, and a card gives the title, the three counts for the whole word, that it makes them for all of its concepts and not only the one shown, in bold, and what can\'t be undone. Nothing can be confirmed before the counts are in, and nothing is made', () => with_({ answer: DASHED }, async (p) => {
  const reads = p.calls.length;
  const letGo = p.holdBack('create-atoms');
  await pressOn(p, askButton(p), WORDS.CH360);
  assert(show(p.posts) === show([DRY]), `one POST, ${show(DRY)}; sent ${show(p.posts)}`);
  assert(said(p).includes(TITLE) && !said(p).includes(fill(WORDS.CH362[0], { n: 9 })) && (!makeButton(p) || makeButton(p).props.disabled === true), 'the card stands at once, with no counts and nothing to confirm yet');
  await letGo();
  const t = said(p);
  const lines = [TITLE, fill(WORDS.CH362[0], { n: 9 }), fill(WORDS.CH362[1], { n: 7 }), fill(WORDS.CH362[2], { n: 2 }), fill(COVERS, { concept: F.SOURCE.name }), fill(WORDS.CH363, LOP_IS)];
  const at = lines.map((l) => t.indexOf(l));
  assert(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), `the card reads, in this order, ${show(lines)} (${ADR4} Decisions 1 and 3); found at ${show(at)} in ${show(t.slice(0, 900))}`);
  const sentence = all(p.env.tree, (n) => n.type === 'p' && flat(text(n)) === lines[4])[0];
  assert(sentence && all(sentence, (n) => ['strong', 'b'].includes(n.type)).some((n) => text(n) === F.SOURCE.name), 'the concept in bold');
  assert(makeButton(p) && !makeButton(p).props.disabled && buttonOf(p, WORDS.CH27) && !askButton(p), `"${WORDS.CH364}" and "${WORDS.CH27}" in the button's place`);
  assert(p.posts.length === 1 && p.calls.length === reads && toastsIn(p).length === 0 && dashed(p) === 6, 'nothing is made: no more sent, nothing read again, no toast, the six dashed still');
}));

test('WA-U19 (#5 AC2): a word of one concept gets the same card without that sentence; a word with no name is called what it is called elsewhere, in the toast too', async () => {
  for (const name of ['Lop', null]) {
    const nested = F.nested();
    nested.word = { ...nested.word, name };
    nested.answer = { ...F.proposed(nested.answer), reducible: 'passes' };
    const called = { name: name || WORDS.X84 };
    await with_({ answer: nested.answer, nested, seen: nested.concept, made: F.nested().answer }, async (p) => {
      await pressOn(p, askButton(p), WORDS.CH360);
      assert(said(p).includes(fill(WORDS.CH361, called)) && said(p).includes(fill(WORDS.CH363, called)), `the card, for ${called.name}; got ${said(p).slice(0, 400)}`);
      assert(!said(p).includes('for all of its concepts'), 'no sentence on other concepts');
      await pressOn(p, makeButton(p), WORDS.CH364);
      assert(show(toastsIn(p)) === show([fill(WORDS.CH365, called)]), `the toast "${fill(WORDS.CH365, called)}"; got ${show(toastsIn(p))}`);
    });
  }
});

test('WA-U20 (#5 AC2): choosing another concept with the card open keeps the card, which then names that one, and asks for no new counts', () => onCard({}, async (p) => {
  await p.see(F.WORD);
  assert(dashed(p) === 3 && said(p).includes(TITLE) && said(p).includes(fill(WORDS.CH362[0], { n: 9 })), `the picture of word, with the card and its counts (${ADR4} Decision 2); got ${said(p).slice(0, 500)}`);
  assert(said(p).includes(fill(COVERS, { concept: F.WORD.name })) && !said(p).includes(fill(COVERS, { concept: F.SOURCE.name })), 'the card names the concept now shown');
  assert(show(p.posts) === show([DRY]), `nothing more is sent; got ${show(p.posts)}`);
}));

test('WA-U21 (#5 AC2, AC5): "Cancel" and Esc close the card, send nothing more and give the button back, with the focus; counts that come after "Cancel" open nothing', async () => {
  const cancel = (p) => pressOn(p, buttonOf(p, WORDS.CH27), WORDS.CH27);
  const esc = async (p) => {
    const card = all(p.env.tree, (n) => n.props && n.props.role === 'group' && typeof n.props.onKeyDown === 'function' && text(n).includes(TITLE))[0];
    assert(card, 'the card, a group that takes keys');
    card.props.onKeyDown({ key: 'Escape', stopPropagation() {}, preventDefault() {} });
    await p.settle();
  };
  for (const [how, leave] of [[WORDS.CH27, cancel], ['Esc', esc]]) {
    await onCard({}, async (p) => {
      p.focused.length = 0;
      await leave(p);
      assert(!said(p).includes(TITLE) && askButton(p) && show(p.posts) === show([DRY]) && dashed(p) === 6, `${how}: the card is gone, the button is back, only the dry run was sent; got ${show(p.posts)}`);
      assert(show(p.focused.map((n) => flat(text(n)))) === show([WORDS.CH360]), `${how}: the focus is on the button; got ${show(p.focused.map((n) => flat(text(n))))}`);
    });
  }
  await with_({ answer: DASHED }, async (p) => {
    const letGo = p.holdBack('create-atoms');
    await pressOn(p, askButton(p), WORDS.CH360);
    await cancel(p);
    await letGo();
    assert(p.posts.length === 1 && !said(p).includes(TITLE) && askButton(p) && alertsIn(p).length === 0, 'the late counts open nothing');
  });
});

test('WA-U22 (#5 AC3): "Create its Atoms" sends one change, with the word alone, and can\'t be pressed twice. Made, the toast is "Node reduction"\'s, the word is read again, its dashed Atoms are solid, the line counts them, the button is gone, and nothing on the page says "proposed"; the other concept shows its own', () => onCard({}, async (p) => {
  const reads = readsOfAtoms(p);
  const letGo = p.holdBack('create-atoms');
  await pressOn(p, makeButton(p), WORDS.CH364);
  assert(!makeButton(p) || makeButton(p).props.disabled === true, `while they are made, "${WORDS.CH364}" can't be pressed again`);
  await letGo();
  assert(show(p.posts) === show([DRY, GO]), `the change is ${show(GO)}; sent ${show(p.posts)}`);
  assert(show(toastsIn(p)) === show([TOAST]), `the toast "${TOAST}"; got ${show(toastsIn(p))}`);
  assert(p.refreshes() === 1 && readsOfAtoms(p) === reads + 1, `the word is read again, once (${ADR4}, Settled here, 1); got ${p.refreshes()} and ${readsOfAtoms(p) - reads}`);
  assert(solid(p) === 6 && dashed(p) === 0 && said(p).includes('6 of its 9 Atoms belong to external source.'), `six solid, and the line; got ${solid(p)} solid, ${dashed(p)} dashed, ${said(p).slice(0, 300)}`);
  assert(!askButton(p) && !said(p).includes(TITLE), 'no button and no card');
  const spoken = [said(p), ...all(p.env.tree, (n) => n.props && n.props['aria-label']).map((n) => n.props['aria-label'])].filter((x) => /proposed/i.test(x));
  assert(spoken.length === 0, `nothing says "proposed"; got ${show(spoken.map((x) => x.slice(0, 120)))}`);
  await p.see(F.WORD);
  assert(solid(p) === 3 && dashed(p) === 0 && !askButton(p) && readsOfAtoms(p) === reads + 1, 'word\'s three, solid too, from the same read');
}));

test('WA-U23 (#5 AC3): while the word is read again the picture stays, without the button, so it is never offered twice; when that read fails the tab says so, and "Try again" draws the Atoms. Should the word have none after all, the button is back', async () => {
  await onCard({}, async (p) => {
    const letGo = p.holdBack('describe-atoms');
    await pressOn(p, makeButton(p), WORDS.CH364);
    assert(p.posts.length === 2 && show(toastsIn(p)) === show([TOAST]), 'guard: they are made, and the word is being read again');
    assert(ofKind(p, 'atom').length === 6 && !askButton(p) && !said(p).includes(TITLE), `the picture stands, with no button and no card (${ADR4}, Settled here, 2)`);
    await letGo();
    assert(solid(p) === 6 && !askButton(p), 'then the Atoms, solid');
  });
  await onCard({}, async (p) => {
    p.fail['describe-atoms'] = true;
    await pressOn(p, makeButton(p), WORDS.CH364);
    assert(alertsIn(p).length === 1 && nodesIn(p).length === 0 && !askButton(p), 'the failure shows alone');
    p.fail['describe-atoms'] = false;
    await pressOn(p, buttonOf(p, WORDS.X33), WORDS.X33);
    assert(solid(p) === 6 && !askButton(p) && p.posts.length === 2, 'the Atoms, with no new change sent');
  });
  await onCard({ made: DASHED }, async (p) => {
    const letGo = p.holdBack('describe-atoms');
    await pressOn(p, makeButton(p), WORDS.CH364);
    assert(p.posts.length === 2 && !askButton(p), 'guard: the word is being read again');
    await letGo();
    assert(dashed(p) === 6 && askButton(p), 'the answer has none, so the button is offered again');
  });
});

test('WA-U24 (#5 AC3): once they are made the focus goes to the picture\'s title, that once; neither opening the tab nor a later read moves it', async () => {
  const title = `h2 ${fill(WORDS.L8, LOP_IS)}`;
  const on = (p) => p.focused.map((n) => `${n.type} ${flat(text(n))}`);
  await onCard({}, async (p) => {
    p.focused.length = 0;
    const letGo = p.holdBack('describe-atoms');
    await pressOn(p, makeButton(p), WORDS.CH364);
    assert(p.focused.length === 0, `not before the new picture is drawn; got ${show(on(p))}`);
    await letGo();
    assert(show(on(p)) === show([title]) && String(p.focused[0].props.tabIndex) === '-1', `the focus goes to "${title}", which takes it from code (${ADR4}, Settled here, 3); got ${show(on(p))}`);
    await p.again();
    assert(show(on(p)) === show([title]), `and stays where the reader has it after that; got ${show(on(p))}`);
  });
  await with_({ answer: DASHED }, async (p) => { await p.again(); assert(askButton(p) && p.focused.length === 0, `no focus moves as the tab opens or is read again; got ${show(on(p))}`); });
});

test('WA-U25 (#5 AC3): a preview open on a proposed Atom or value closes once they are made; one open on another node stays', async () => {
  for (const [kind, name, closes] of [['atom', 'slug', true], ['value', F.DATA.externalSource.slug, true], ['property', 'slug', false]]) {
    await with_({ answer: DASHED }, async (p) => {
      await press(p.env, named(p, kind, name));
      await p.settle();
      assert(p.opened.length === 1 && p.opened[0].name.startsWith(name), `guard: the preview of ${kind} ${name}; got ${show(p.opened)}`);
      await pressOn(p, askButton(p), WORDS.CH360);
      assert(p.opened.length === 1, `${kind}: it stays while the card asks`);
      await pressOn(p, makeButton(p), WORDS.CH364);
      assert(solid(p) === 6, 'guard: they are made');
      assert(show(p.opened.slice(1)) === show(closes ? [null] : []), `${kind}: the preview ${closes ? 'closes' : 'stays'} (${ADR4}, Settled here, 4); got ${show(p.opened.slice(1))}`);
    });
  }
});

test('WA-U26 (#5 AC3): the picture is kept as the reader left it: a node dragged and the zoom stay. A proposed Atom that was dragged stands in its own place once it is made', () => with_({ answer: DASHED }, async (p) => {
  const place = (n) => [parseFloat(n.props.style.left), parseFloat(n.props.style.top)];
  const atom = () => named(p, 'atom', 'slug');
  const property = () => named(p, 'property', 'slug');
  const target = { closest: () => null, setPointerCapture() {}, releasePointerCapture() {} };
  const ev = (x, y) => ({ pointerId: 1, button: 0, pointerType: 'mouse', clientX: x, clientY: y, currentTarget: target, target, preventDefault() {}, stopPropagation() {} });
  const drag = async (node) => {
    node().props.onPointerDown(ev(100, 100));
    node().props.onPointerMove(ev(190, 145));
    await p.settle();
    node().props.onPointerUp(ev(190, 145));
    await press(p.env, node());
  };
  const zoom = () => Number(all(p.env.tree, (n) => has(n, 'explorer-whole-host'))[0].props['data-zoom']);
  const [atomAt, propertyAt] = [place(atom()), place(property())];
  await drag(atom);
  await drag(property);
  await press(p.env, buttonOf(p, WORDS.X180[0]));
  const [moved, z] = [place(property()), zoom()];
  assert(place(atom())[0] > atomAt[0] + 40 && moved[0] > propertyAt[0] + 40, 'guard: both moved');
  await pressOn(p, askButton(p), WORDS.CH360);
  await pressOn(p, makeButton(p), WORDS.CH364);
  assert(solid(p) === 6, 'guard: they are made');
  assert(show(place(property())) === show(moved) && zoom() === z, `the property and the zoom stay; got ${show([place(property()), zoom()])}, had ${show([moved, z])}`);
  assert(show(place(atom())) === show(atomAt), `the Atom in its own place (${ADR4}, Settled here, 5); got ${show(place(atom()))}, want ${show(atomAt)}`);
}));

test('WA-U27 (#5 AC3): when the dry run or the change finds that the word has its Atoms already, the card goes, no toast says they were made, and the tab reads again and draws them', async () => {
  for (const [what, create, sent] of [['the dry run', [already], [DRY]], ['the change', [null, already], [DRY, GO]]]) {
    await onCard({ create }, async (p) => {
      if (sent.length === 2) await pressOn(p, makeButton(p), WORDS.CH364);
      assert(show(p.posts) === show(sent) && toastsIn(p).length === 0 && !said(p).includes(TITLE), `${what}: no card and no toast; sent ${show(p.posts)}, toasts ${show(toastsIn(p))}`);
      assert(p.refreshes() === 1 && solid(p) === 6 && !askButton(p), `${what}: read again, and drawn solid; got ${p.refreshes()} and ${solid(p)}`);
    });
  }
});

test('WA-U28 (#5 AC3): choosing another concept while the Atoms are being made loses nothing: the answer brings the toast, and that concept\'s Atoms are drawn solid', () => onCard({}, async (p) => {
  const letGo = p.holdBack('create-atoms');
  await pressOn(p, makeButton(p), WORDS.CH364);
  await p.see(F.WORD);
  assert(dashed(p) === 3 && !askButton(p), 'word\'s picture, and no second button while the change is out');
  await letGo();
  assert(show(p.posts) === show([DRY, GO]) && show(toastsIn(p)) === show([TOAST]) && solid(p) === 3 && !askButton(p), `made once, said, and drawn; got ${show([p.posts, toastsIn(p), solid(p)])}`);
}));

test('WA-U29 (#5 AC4): refused, by the dry run or by the change, a panel reads as on "Node reduction": that the Atoms are not created, and what this instance is missing, that a concept is protected, or that it was refused. Never the operation\'s own words, no toast, the picture stays, and the button is there to ask again', async () => {
  const missing = ['the concept "tapestry value"', 'the relationship type "has tapestry value"'];
  const plain = (x) => x.replace(/\*\*/g, '');
  for (const [refusal, says] of [
    [no(409, 'not-ready', { missing }), [fill(WORDS.CH367, { missing: missing.join(', ') })]],
    [no(403, 'protected-concept', { concepts: [F.WORD.key] }), [plain(fill(WORDS.CH47[0], { concept: F.WORD.name }))]],
    [no(409, 'atoms-would-differ'), [WORDS.CH54, WORDS.CH53[0]]],
  ]) {
    for (const [when, create] of [['the dry run', [refusal]], ['the change', [null, refusal]]]) {
      await onCard({ create }, async (p) => {
        const at = `${refusal.body.code}, ${when}`;
        if (create.length === 2) await pressOn(p, makeButton(p), WORDS.CH364);
        const its = alertsIn(p).map((n) => flat(text(n)));
        assert(its.length === 1 && [NOT_CREATED, ...says].every((x) => its[0].includes(x)), `${at}: one panel with ${show([NOT_CREATED, ...says])}; got ${show(its)}`);
        assert(!said(p).includes(SECRET) && toastsIn(p).length === 0 && p.posts.length === create.length && p.refreshes() === 0, `${at}: not the operation's words, no toast, nothing sent or read again`);
        assert(dashed(p) === 6 && askButton(p), `${at}: the picture and the button stay`);
      });
    }
  }
});

test('WA-U30 (#5 AC4): a word that can\'t be reduced any more says so with the link "Node reduction", to that tab, and doesn\'t name "Check again", which this tab has not', async () => {
  const refusal = no(409, 'not-reducible', { problems: [{ path: 'data.noLists', message: SECRET }] });
  for (const create of [[refusal], [null, refusal]]) {
    await onCard({ create }, async (p) => {
      if (create.length === 2) await pressOn(p, makeButton(p), WORDS.CH364);
      const [panel] = alertsIn(p);
      const words = panel && flat(text(panel));
      assert(words && words.includes(NOT_CREATED) && words.includes(CANT), `"${NOT_CREATED}" and "${CANT}" (${ADR4} Decision 3, AT15); got ${show(words)}`);
      assert(!words.includes('Check again') && !words.includes(SECRET), `no "Check again"; got ${show(words)}`);
      const link = all(panel, (n) => n.type === 'a' && flat(text(n)) === WORDS.X198[2])[0];
      assert(link && link.props.href.startsWith(`/explorer/node/${LOP}?`) && link.props.href.includes('advanced=reduction') && link.props.href.includes(`from=${F.SOURCE.key}`), `the link to that tab, in the panel; got ${show(link && link.props.href)}`);
    });
  }
});

test('WA-U31 (#5 AC4): no answer shows the same title with "Try again", which sends that call again; a refused sign-in goes to the gate', async () => {
  const lost = { status: 500, body: { success: false, error: SECRET } };
  await onCard({ create: [lost, null] }, async (p) => {
    const words = alertsIn(p).map((n) => flat(text(n)));
    assert(words.length === 1 && words[0].includes(NOT_CREATED) && words[0].includes(WORDS.CH509), `the dry run: "${NOT_CREATED}" with "${WORDS.CH509}"; got ${show(words)}`);
    assert(!buttonOf(p, WORDS.CH507), `the dry run: no "${WORDS.CH507}"`);
    await pressOn(p, buttonOf(p, WORDS.X33), WORDS.X33);
    assert(show(p.posts) === show([DRY, DRY]) && alertsIn(p).length === 0, `the dry run: that call again, ${show([DRY, DRY])}; sent ${show(p.posts)}`);
    assert(said(p).includes(TITLE) && dashed(p) === 6, 'the dry run: and it goes on from there');
  });
  await onCard({ create: [null, lost, null] }, async (p) => {
    await pressOn(p, makeButton(p), WORDS.CH364);
    const words = alertsIn(p).map((n) => flat(text(n)));
    assert(words.length === 1 && words[0].includes(WORDS.CH506) && words[0].includes(WORDS.CH52[0]), `the change: "${WORDS.CH506}" with "${WORDS.CH52[0]}"; got ${show(words)}`);
    assert(!buttonOf(p, WORDS.X33), `the change: no "${WORDS.X33}"`);
    const reloadBtn = buttonOf(p, WORDS.CH507);
    assert(reloadBtn, `the change: "${WORDS.CH507}"`);
    let reloads = 0;
    const hadWindow = 'window' in globalThis;
    const prevWindow = globalThis.window;
    if (!globalThis.window) globalThis.window = { location: { reload: () => { reloads += 1; } } };
    else {
      const prevLoc = globalThis.window.location;
      if (!prevLoc) globalThis.window.location = { reload: () => { reloads += 1; } };
      else {
        const prevReload = prevLoc.reload;
        prevLoc.reload = () => { reloads += 1; };
        try { await pressOn(p, reloadBtn, WORDS.CH507); } finally { prevLoc.reload = prevReload; }
        assert(reloads === 1 && show(p.posts) === show([DRY, GO]), `the change: Reload reloads with no extra POST; reloads=${reloads} sent=${show(p.posts)}`);
        return;
      }
    }
    try {
      await pressOn(p, reloadBtn, WORDS.CH507);
    } finally {
      if (!hadWindow) delete globalThis.window;
      else globalThis.window = prevWindow;
    }
    assert(reloads === 1 && show(p.posts) === show([DRY, GO]), `the change: Reload reloads with no extra POST; reloads=${reloads} sent=${show(p.posts)}`);
  });
  await onCard({ create: [no(401, 'sign-in-required')] }, async (p) => assert(p.statusSeen.includes(401), `a 401 goes to the gate; got ${show(p.statusSeen)}`));
});

test('WA-U32 (#5 AC3; added while building): a dashed Atom opened while the word is being read again closes too, so its preview never goes on calling it proposed; once the Atoms are drawn, one opened stays', () => onCard({}, async (p) => {
  const letGo = p.holdBack('describe-atoms');
  await pressOn(p, makeButton(p), WORDS.CH364);
  assert(p.posts.length === 2 && dashed(p) === 6 && p.opened.length === 0, 'guard: made, and the old picture still stands');
  await pressOn(p, named(p, 'atom', 'slug'), 'slug');
  assert(p.opened.length === 2 && p.opened[0].key === null && p.opened[1] === null, `it closes; got ${show(p.opened)}`);
  await letGo();
  await pressOn(p, named(p, 'atom', 'slug'), 'slug');
  assert(solid(p) === 6 && p.opened.length === 3 && p.opened[2].key === F.ATOM('externalSource.slug'), `the Atom made opens and stays; got ${show(p.opened.slice(2))}`);
}));

// Review round 1: the word read again with a card open, as after "Restore firmware's version…" in the head. It gets fewer
// Atoms then, so counts from before can be told from counts after.
const FEWER = (() => {
  const a = F.proposed(F.holland());
  for (const x of a.concepts[1].places) if (x.proposed) Object.assign(x, { proposed: false, why: 'not-filled', value: null });
  return a;
})();
const SIX = { status: 200, body: { success: true, data: { ...WOULD, atoms: 6, values: { made: 5, shared: 1 } } } };
const LOST = { status: 500, body: { success: false, error: SECRET } };
const counts = (p, n) => said(p).includes(fill(WORDS.CH362[0], { n }));
const cardless = (p) => !said(p).includes(TITLE) && !makeButton(p) && alertsIn(p).length === 0;

test('WA-U33 (#5 AC2; review round 1): a card or a panel that is open when the word is read again goes, with no focus moved and nothing sent; the button then counts the word as it is now', async () => {
  const pressGo = (p) => pressOn(p, makeButton(p), WORDS.CH364);
  for (const [what, create, before] of [
    ['the counts', [], async () => {}],
    ['a refusal of the dry run', [no(409, 'atoms-would-differ')], async () => {}],
    ['a change with no answer', [null, LOST], pressGo],
  ]) {
    const n = Math.max(create.length, 1);
    await onCard({ create: [...(create.length ? create : [null]), SIX] }, async (p) => {
      await before(p);
      assert(!cardless(p) && p.posts.length === n, `guard, ${what}: a card or a panel is open; sent ${show(p.posts)}`);
      p.focused.length = 0;
      await p.again(FEWER);
      assert(cardless(p) && p.posts.length === n, `${what}: it goes, and nothing is sent (${ADR4}, Amendment 1); the tab reads "${said(p).slice(0, 420)}"`);
      assert(askButton(p) && p.focused.length === 0, `${what}: the button is there, and the focus stays where the reader is; got ${show(p.focused.map((x) => flat(text(x))))}`);
      await pressOn(p, askButton(p), WORDS.CH360);
      assert(show(p.posts[n]) === show(DRY) && counts(p, 6) && !counts(p, 9), `${what}: asked again, it is counted again; sent ${show(p.posts)}`);
    });
  }
  for (const [what, next, drawn] of [['has its Atoms now', F.holland(), 6], ["can't be reduced any more", { ...DASHED, reducible: 'fails' }, 0]]) {
    await onCard({}, async (p) => {
      await p.again(next);
      assert(cardless(p) && !askButton(p) && solid(p) === drawn && p.posts.length === 1, `a word that ${what} keeps no card, and gets no button; the tab reads "${said(p).slice(0, 420)}"`);
    });
  }
});

test('WA-U34 (#5 AC2; review round 1): counts asked for before the word was read again are never shown after it. A press made meanwhile waits for that answer, then asks for its own, once', async () => {
  await with_({ answer: DASHED, create: [null, SIX] }, async (p) => {
    const letGo = p.holdBack('create-atoms');
    await pressOn(p, askButton(p), WORDS.CH360);
    await p.again(FEWER);
    assert(cardless(p) && askButton(p), 'the card goes while its counts are still out');
    await pressOn(p, askButton(p), WORDS.CH360);
    await pressOn(p, buttonOf(p, WORDS.CH27), WORDS.CH27);
    await pressOn(p, askButton(p), WORDS.CH360);
    assert(said(p).includes(TITLE) && makeButton(p).props.disabled === true && p.posts.length === 1, `the new card waits; sent ${show(p.posts)}`);
    await letGo();
    assert(show(p.posts) === show([DRY, DRY]) && counts(p, 6) && !counts(p, 9), `its own counts, asked for once; sent ${show(p.posts)}, and the tab reads "${said(p).slice(0, 420)}"`);
  });
  for (const [what, then] of [['no press', async () => {}], ['a press that was cancelled', async (p) => { await pressOn(p, askButton(p), WORDS.CH360); await pressOn(p, buttonOf(p, WORDS.CH27), WORDS.CH27); }]]) {
    await with_({ answer: DASHED }, async (p) => {
      const letGo = p.holdBack('create-atoms');
      await pressOn(p, askButton(p), WORDS.CH360);
      await p.again(FEWER);
      await then(p);
      await letGo();
      assert(cardless(p) && askButton(p) && p.posts.length === 1, `with ${what} the late counts open nothing, and nothing more is sent; sent ${show(p.posts)}`);
    });
  }
});

test('WA-U35 (#5 AC2, AC3; review round 1): a card whose change is out stays when the word is read again, until the answer comes. With no answer, "Try again" then counts the word again before anything is made', async () => {
  await onCard({}, async (p) => {
    const letGo = p.holdBack('create-atoms');
    await pressOn(p, makeButton(p), WORDS.CH364);
    await p.again();
    assert(said(p).includes(TITLE) && makeButton(p).props.disabled === true && !askButton(p), 'the card stands while the change is out');
    await letGo();
    assert(show(p.posts) === show([DRY, GO]) && show(toastsIn(p)) === show([TOAST]) && solid(p) === 6 && cardless(p), `made once, said, and drawn; got ${show([p.posts, toastsIn(p), solid(p)])}`);
  });
  await onCard({ create: [null, LOST, SIX] }, async (p) => {
    const letGo = p.holdBack('create-atoms');
    await pressOn(p, makeButton(p), WORDS.CH364);
    await p.again(FEWER);
    await letGo();
    assert(alertsIn(p).length === 1, 'guard: no answer, so the panel');
    const words = alertsIn(p).map((n) => flat(text(n)));
    assert(words[0].includes(WORDS.CH506) && words[0].includes(WORDS.CH52[0]), `WA-U35: CH506 and CH52; got ${show(words)}`);
    assert(!buttonOf(p, WORDS.X33), 'WA-U35: no Try again on unreached');
    const reloadBtn = buttonOf(p, WORDS.CH507);
    assert(reloadBtn, 'WA-U35: Reload on unreached');
    let reloads = 0;
    const prevLoc = globalThis.window && globalThis.window.location;
    const hadLoc = !!(globalThis.window && 'location' in globalThis.window);
    const prevReload = prevLoc && prevLoc.reload;
    const hadWindow = 'window' in globalThis;
    if (!globalThis.window) globalThis.window = { location: { reload: () => { reloads += 1; } } };
    else if (!globalThis.window.location) globalThis.window.location = { reload: () => { reloads += 1; } };
    else globalThis.window.location.reload = () => { reloads += 1; };
    try {
      await pressOn(p, reloadBtn, WORDS.CH507);
    } finally {
      if (!hadWindow) delete globalThis.window;
      else if (!hadLoc) delete globalThis.window.location;
      else if (prevLoc) prevLoc.reload = prevReload;
      else globalThis.window.location = prevLoc;
    }
    assert(reloads === 1 && show(p.posts) === show([DRY, GO]), `WA-U35: Reload reloads with no extra POST; reloads=${reloads} sent=${show(p.posts)}`);
  });
});

test('WA-U36 (#5 AC3; review round 1): once they are made the focus goes to the picture\'s title only when nothing else has it, so a reader who has moved on stays there', async () => {
  const elsewhere = { is: 'the search box' };
  const body = { is: 'the page' };
  for (const [where, at, moved] of [['the search box', elsewhere, 0], ['nothing', body, 1]]) {
    await onCard({}, async (p) => {
      const letGo = p.holdBack('describe-atoms');
      await pressOn(p, makeButton(p), WORDS.CH364);
      p.focused.length = 0;
      Object.assign(globalThis.document, { body, activeElement: at });
      await letGo();
      assert(solid(p) === 6 && p.focused.length === moved, `with the focus on ${where}: moved ${moved} times (${ADR4}, Amendment 1); got ${show(p.focused.map((x) => flat(text(x))))}`);
    });
  }
});

test('WA-U37 (#5 AC3; review round 1): when the read after the change fails, the focus goes to the picture\'s title once "Try again" has drawn the Atoms', () => onCard({}, async (p) => {
  p.fail['describe-atoms'] = true;
  await pressOn(p, makeButton(p), WORDS.CH364);
  p.fail['describe-atoms'] = false;
  p.focused.length = 0;
  await pressOn(p, buttonOf(p, WORDS.X33), WORDS.X33);
  assert(solid(p) === 6 && show(p.focused.map((n) => `${n.type} ${flat(text(n))}`)) === show([`h2 ${fill(WORDS.L8, LOP_IS)}`]), `the title; got ${show(p.focused.map((n) => flat(text(n))))}`);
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
