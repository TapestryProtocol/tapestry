'use strict';
/**
 * graph-graphical-view #1: a graph's picture "Graphical View", rendered on the Picture tab.
 *
 * Story: engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.md
 * ADR:   engineering-team/decisions/graph-graphical-view/0001-the-arrangement-and-the-shared-drawing.md
 * Plan:  engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.test-plan.md
 *
 * Stack-free. Mounts PicturePage.jsx in Node through test/helpers/jsxRender.js, with a stand-in router and graph context,
 * a preview panel that records what it is asked to open, and the saved read of 2026-12-19 as the graph's answer. What
 * "Concept headers only" shows is read from that picture itself, on the same page.
 *
 * EXPECTED NOW (before implementation): U1 FAILS because the tab offers two choices; U2 to U12 because
 * picture=graphical opens no picture of its own; U13 because the view's style sheet has no color for the three kinds;
 * U14 because the shared drawing doesn't listen for two fingers.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');
const FX = require('./helpers/conceptHeadersFixture');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const { WORDS, FILLS, fill } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
const { GRAPHICAL_WORDS } = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
const INTEGRATION = '/api/tapestry/graph/concept-integration';
const KINDS = ['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR'];
const NAMES = { SUBSUMES: 'subsumes', HAS_INSTANCE: 'has as an instance', PROVIDES_VALUES_FOR: 'provides values for' };

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const own = () => require(path.join(ROOT, 'src/lib/explorerIntegrationGraph.js')).INTEGRATION_WORDS;

// ── the page ───────────────────────────────────────────────────────────────────────────────────────────────────────────

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
const good = (data) => ({ status: 200, body: { success: true, data } });
const BAD = { status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const FOCUS = {}; // stands for something inside the drawing that has the focus

/**
 * open({ picture, tapestry, answers, hold })
 *   picture   'graphical' (the default), 'headers', or null for the address with none
 *   tapestry  a tapestry of the fixture, or null for the whole graph
 *   answers   concept-integration's answers in turn, the last one repeating; by default the fixture's
 *   hold      keep the first answer until release()
 */
async function open({ picture = 'graphical', tapestry = null, answers = null, hold = false } = {}) {
  const graphKey = tapestry ? FX.tapestryKey(tapestry) : null;
  const queue = answers ? [...answers] : [good(FX.answer(tapestry || 'whole'))];
  const calls = [];
  const opened = [];
  const statusSeen = [];
  const loc = { picture };
  let let_go = () => {};
  const held = new Promise((r) => { let_go = r; });
  const fetchFn = async (url, init) => {
    const u = new URL(url, 'https://home.example');
    calls.push({ path: u.pathname, query: u.searchParams, method: (init && init.method) || 'GET' });
    let a = good({ pov: FX.POV, kept: 0, leftOut: 0, pairs: [], relationships: [], joins: [] });
    if (u.pathname === INTEGRATION) { if (hold) await held; a = queue.length > 1 ? queue.shift() : queue[0]; }
    return { ok: a.status === 200, status: a.status, headers: { get: () => 'application/json' }, json: async () => a.body, text: async () => show(a.body) };
  };
  const box = () => {
    const heard = [];
    return {
      heard, clientWidth: 1100, clientHeight: 640, scrollLeft: 0, scrollTop: 0, style: {},
      addEventListener: (type, fn) => { heard.push({ type, fn }); },
      removeEventListener: (type, fn) => { const i = heard.findIndex((l) => l.type === type && l.fn === fn); if (i >= 0) heard.splice(i, 1); },
      contains: (x) => x === FOCUS, setPointerCapture() {}, releasePointerCapture() {}, focus() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1100, height: 640 }),
    };
  };
  const doms = new Map();
  const doc = { activeElement: null };
  const restore = install({ fetch: fetchFn, ResizeObserver: class { observe() {} disconnect() {} }, window: { addEventListener() {}, removeEventListener() {} }, document: doc });
  const outlet = { onReadStatus: (s) => statusSeen.push(s) };
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        __esModule: true,
        Link: ({ to, children, replace, ...p }) => h('a', { ...p, href: to, 'data-replace': replace ? 'true' : undefined }, children),
        NavLink: ({ to, children, className, end, ...p }) => h('a', { ...p, href: to }, children),
        Navigate: () => null,
        Outlet: () => null,
        useLocation: () => ({ pathname: '/explorer/picture', search: `?${new URLSearchParams({ ...(graphKey ? { graph: graphKey } : {}), ...(loc.picture ? { picture: loc.picture } : {}) })}`, state: null }),
        useParams: () => ({}),
        useOutletContext: () => outlet,
        useNavigate: () => () => {},
        useSearchParams: () => [new URLSearchParams(), () => {}],
      },
      'pages/explorer/PanelsContext': {
        __esModule: true,
        usePanels: () => ({ preview: opened.length ? opened[opened.length - 1] : null, openPreview: (t) => opened.push(t), closePreview: () => opened.push(null), holdColumns: () => undefined }),
      },
      'pages/explorer/GraphContext': {
        __esModule: true,
        useGraph: () => ({ graphKey, tapestryName: tapestry, tapestryData: graphKey ? { status: 'loaded', key: graphKey, data: { picture: null } } : { status: 'idle', key: null, data: null }, retryTapestry() {} }),
      },
      'pages/explorer/GraphHead': { __esModule: true, default: () => null },
      'pages/explorer/GraphTabs': { __esModule: true, default: () => null },
      // The first picture has suites of its own. Here only what the page hands it matters.
      'pages/explorer/GraphPicture': { __esModule: true, default: ({ choices }) => h('div', { className: 'first-picture' }, (choices || []).map((c) => (c.current ? h('span', { key: c.label, 'aria-current': 'page' }, c.label) : h('a', { key: c.label, href: c.to }, c.label)))) },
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
  const p = { env, calls, opened, statusSeen, settle, doms, doc, cleanup: restore, reads: () => calls.filter((c) => c.path === INTEGRATION) };
  p.release = async () => { let_go(); await settle(); };
  try {
    const mod = env.load(path.join(EXPLORER, 'PicturePage.jsx'));
    p.visit = async (next) => { loc.picture = next; await env.mount(env.h(mod.default)); await settle(); };
    await p.visit(picture);
  } catch (e) { restore(); throw e; }
  return p;
}
async function with_(opts, body) {
  const p = await open(opts);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `rendering raised ${show(p.env.errors.map((e) => e.message))}`);
  } finally { p.cleanup(); }
}

// ── reading it ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const has = (n, c) => typeof n.props.className === 'string' && n.props.className.split(' ').includes(c);
const cardsIn = (p) => all(p.env.tree, (n) => n.type === 'button' && has(n, 'explorer-whole-node'));
const linesIn = (p, type) => all(p.env.tree, (n) => n.type === 'g' && has(n, 'explorer-whole-line') && (!type || n.props['data-type'] === type));
const litIn = (p) => linesIn(p).filter((n) => has(n, 'is-lit'));
const pathsOf = (g) => all(g, (n) => n.type === 'path').map((n) => n.props.d);
const cardOf = (p, name) => cardsIn(p).find((n) => n.props.title === name);
const buttonOf = (p, words) => all(p.env.tree, (n) => n.type === 'button' && flat(text(n)) === words)[0];
/** The key's button for a kind of line. */
const kindOf = (p, type) => all(p.env.tree, (n) => n.type === 'button' && n.props['data-type'] === type && n.props['aria-pressed'] !== undefined)[0];
const isPressed = (b) => String(b.props['aria-pressed']) === 'true';
const placesIn = (p) => show(cardsIn(p).map((n) => [n.props.title, n.props.style.left, n.props.style.top]));
const zoomIn = (p) => Number(all(p.env.tree, (n) => has(n, 'explorer-whole-host'))[0].props['data-zoom']);
const boxIn = (p) => p.doms.get('explorer-whole-box');
const choicesIn = (p) => all(p.env.tree, (n) => (n.type === 'a' || n.props['aria-current'] === 'page') && [...WORDS.X248, GRAPHICAL_WORDS.tab].includes(flat(text(n))));
/** The view is there at all: without it every test would only say that something is missing. */
function drawn(p, n) {
  const got = cardsIn(p).length;
  assert(got === n, `picture=graphical draws ${n} concepts as "Graphical View"; got ${got} (ADR graph-graphical-view/0001 Decision 5)`);
}

/** A small answer by name: lines as [type, from, to]. */
const small = (specs, names) => {
  const key = (x) => FX.headerKey(x);
  return good({
    pov: FX.POV, kept: names.length, leftOut: 0, tapestry: null,
    concepts: names.map((n) => ({ tapestryKey: key(n), name: n, address: null, author: null, own: true })),
    lines: specs.map(([type, a, b]) => ({ type, from: key(a), to: key(b), properties: type === 'PROVIDES_VALUES_FOR' ? 1 : 0, routes: [], routesLeftOut: 0 })),
  });
};

// ── the choice ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('GGV-U1 (AC-1): the Picture tab offers "Graphical View" third, for the whole graph and for a tapestry, each choice with its own address; the tab still opens on the first', async () => {
  for (const tapestry of [null, 'bot team']) {
    const parts = (choice) => [tapestry && `graph=${FX.tapestryKey(tapestry)}`, choice && `picture=${choice}`].filter(Boolean).join('&');
    const at = (choice) => `/explorer/picture${parts(choice) && '?'}${parts(choice)}`;
    const labels = [...WORDS.X248, 'Graphical View'];
    const paths = [at(null), at('headers'), at('graphical')];
    await with_({ picture: null, tapestry }, async (p) => {
      assert(all(p.env.tree, (n) => has(n, 'first-picture')).length === 1, 'an address with no picture opens "Concepts with their supersets"');
      for (const [i, picture] of [null, 'headers', 'graphical'].entries()) {
        await p.visit(picture);
        const row = choicesIn(p);
        assert(show(row.map((n) => flat(text(n)))) === show(labels), `the three choices in order; got ${show(row.map((n) => flat(text(n))))}`);
        row.forEach((n, k) => {
          if (k === i) assert(n.props['aria-current'] === 'page' && n.type !== 'a', `${labels[k]} is the one in view`);
          else assert(n.type === 'a' && n.props.href === paths[k] && !n.props['data-replace'], `${labels[k]} links to ${paths[k]}, and Back returns from it; got ${n.props.href}`);
        });
      }
    });
  }
});

// ── the drawing ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('GGV-U2 (AC-2, AC-10): it reads what "Concept headers only" reads, once, and writes nothing; it says it is drawing until the answer comes, then draws every concept', async () => {
  await with_({ hold: true }, async (p) => {
    const said = all(p.env.tree, (n) => n.props && n.props.role === 'status').map((n) => flat(text(n))).join(' ');
    assert(cardsIn(p).length === 0 && said.includes(fill(WORDS.X189, { name: FILLS.theWholeGraph })), `it says "Drawing the picture of…" while it reads; got ${show(said)}`);
    await p.release();
    drawn(p, 92);
    assert(p.reads().length === 1 && show([...p.reads()[0].query]) === show([['pov', 'everyone']]), show(p.reads().map((c) => [...c.query])));
    assert(p.calls.every((c) => c.method === 'GET'), 'no write');
    assert(linesIn(p).length === 84 + 8, `84 lines and eight small loops; got ${linesIn(p).length}`);
    const words = flat(text(p.env.tree));
    assert(words.includes(fill(WORDS.X259[0], { n: 28 })) && words.includes(WORDS.X260), 'the strip at the bottom stands under words that say what it is');
  });
  await with_({ tapestry: 'bot team' }, async (p) => {
    drawn(p, 6);
    assert(p.reads()[0].query.get('tapestry') === FX.tapestryKey('bot team'), 'a tapestry\'s picture reads the tapestry');
    assert(linesIn(p).length === 12, `nine lines and three loops; got ${linesIn(p).length}`);
  });
});

test('GGV-U3 (AC-6): the key names the three kinds, each a button that hides and shows its lines; no concept moves', async () => {
  await with_({}, async (p) => {
    drawn(p, 92);
    const places = placesIn(p);
    const count = () => KINDS.map((t) => linesIn(p, t).length);
    assert(show(count()) === show([27, 9 + 1, 48 + 7]), `each kind's lines and its small loops; got ${show(count())}`);
    for (const type of KINDS) {
      const b = () => kindOf(p, type);
      assert(b() && isPressed(b()) && flat(text(b())).toLowerCase().includes(NAMES[type]), `a pressed button in the key names "${NAMES[type]}" and carries data-type ${type}`);
      const before = count();
      await press(p.env, b());
      await p.settle();
      assert(!isPressed(b()) && linesIn(p, type).length === 0, `"${NAMES[type]}" is hidden`);
      assert(KINDS.every((t, i) => t === type || linesIn(p, t).length === before[i]), 'the other two kinds stay');
      assert(placesIn(p) === places, 'no concept moved');
      await press(p.env, b());
      await p.settle();
      assert(show(count()) === show(before) && placesIn(p) === places, 'and shown again');
    }
  });
});

/** How often the page works out an arrangement while `body` runs. It takes half a second, so a press must not. */
async function arranging(body) {
  const file = path.join(ROOT, 'src/lib/explorerIntegrationGraph.js');
  const M = fs.existsSync(file) ? require(file) : {};
  const real = M.layoutIntegrationGraph;
  let n = 0;
  M.layoutIntegrationGraph = (...a) => { n += 1; return real(...a); };
  try { await body(); } finally { M.layoutIntegrationGraph = real; }
  return n;
}

test('GGV-U4 (AC-7): a busy concept says its count; selecting it draws its folded lines, and one control draws or folds them all; no concept moves, and nothing is arranged again', async () => {
  const times = await arranging(() => with_({}, async (p) => {
    drawn(p, 92);
    const places = placesIn(p);
    const card = (name) => cardOf(p, name);
    for (const [name, words, n, type] of [['word', 'subsumes 61 concepts', 61, 'SUBSUMES'], ['concept header', 'has 91 concepts as instances', 91, 'HAS_INSTANCE']]) {
      assert(flat(text(card(name))).includes(words), `${name} reads "${words}"; got ${show(flat(text(card(name))))}`);
      assert(flat(card(name).props['aria-label']).startsWith(name) && card(name).props['aria-label'].includes(words), `and so does a screen reader; got ${show(card(name).props['aria-label'])}`);
      const before = linesIn(p, type).length;
      await press(p.env, card(name));
      await p.settle();
      assert(linesIn(p, type).length === before + n, `selecting ${name} draws its ${n} folded lines; got ${linesIn(p, type).length - before}`);
      assert(placesIn(p) === places, 'and moves nothing');
      await press(p.env, card(name));
      await p.settle();
      assert(linesIn(p, type).length === before, 'pressing it again folds them');
    }
    assert(!flat(text(card('dog'))).includes('concepts'), 'a concept that folds nothing has no count');
    const total = FX.answer('whole').lines.length;
    const control = () => buttonOf(p, own().drawFolded);
    assert(control() && !isPressed(control()), `the control "${own().drawFolded}" stands unpressed`);
    await press(p.env, control());
    await p.settle();
    assert(isPressed(control()) && linesIn(p).length === total, `it draws every line of the read, ${total}; got ${linesIn(p).length}`);
    await press(p.env, kindOf(p, 'SUBSUMES'));
    await p.settle();
    assert(linesIn(p, 'SUBSUMES').length === 0, 'a hidden kind stays hidden, folded lines too');
    await press(p.env, kindOf(p, 'SUBSUMES'));
    await press(p.env, control());
    await p.settle();
    assert(linesIn(p).length === 92 && placesIn(p) === places, 'and folds them again, with every concept where it was');
  }));
  assert(times === 1, `the arrangement is worked out once, when the answer comes; got ${times} times`);
});

// ── moving around ──────────────────────────────────────────────────────────────────────────────────────────────────────

const pointer = (x, y, more = {}) => ({ pointerId: 1, button: 0, pointerType: 'mouse', clientX: x, clientY: y, currentTarget: { setPointerCapture() {}, releasePointerCapture() {} }, target: { closest: () => null }, preventDefault() {}, stopPropagation() {}, ...more });
async function dragCard(p, name, dx, dy) {
  cardOf(p, name).props.onPointerDown(pointer(100, 100));
  cardOf(p, name).props.onPointerMove(pointer(100 + dx, 100 + dy));
  await p.settle();
  cardOf(p, name).props.onPointerUp(pointer(100 + dx, 100 + dy));
  await press(p.env, cardOf(p, name)); // the click a browser sends after a drag
  await p.settle();
}

test('GGV-U5 (AC-8): a concept can be dragged and its lines follow; the drag selects nothing; "Put back" returns it; leaving the view forgets it', async () => {
  await with_({ tapestry: 'bot team' }, async (p) => {
    drawn(p, 6);
    const places = placesIn(p);
    const runs = () => show(linesIn(p).map(pathsOf));
    const before = runs();
    const name = FX.names('bot team')[0];
    assert(buttonOf(p, GRAPHICAL_WORDS.putBack).props.disabled === true, '"Put back" has nothing to do yet');
    await dragCard(p, name, 90, 45);
    assert(placesIn(p) !== places && runs() !== before, `${name} moved, and its lines with it`);
    assert(p.opened.length === 0, 'a drag selects nothing');
    await press(p.env, buttonOf(p, GRAPHICAL_WORDS.putBack));
    await p.settle();
    assert(placesIn(p) === places && runs() === before, 'everything is back');
    await dragCard(p, name, 90, 45);
    await p.visit('headers');
    await p.visit('graphical');
    assert(placesIn(p) === places, 'a dragged place is not kept after leaving');
  });
});

test('GGV-U6 (AC-8): it opens on the whole graph; "Zoom in", "Zoom out", "Fit all" and the wheel change the scale, and the ground drags', async () => {
  await with_({}, async (p) => {
    drawn(p, 92);
    const opened = zoomIn(p);
    const host = all(p.env.tree, (n) => has(n, 'explorer-whole-origin'))[0].props.style;
    const el = boxIn(p);
    const seen = (n) => {
      const x = (parseFloat(n.props.style.left) + parseFloat(host.left)) * opened - el.scrollLeft;
      const y = (parseFloat(n.props.style.top) + parseFloat(host.top)) * opened - el.scrollTop;
      return x >= 0 && y >= 0 && x + parseFloat(n.props.style.width) * opened <= el.clientWidth + 1 && y <= el.clientHeight;
    };
    const out = cardsIn(p).filter((n) => !seen(n)).map((n) => n.props.title);
    assert(out.length === 0, `every concept is in sight when it opens; out of sight: ${out.slice(0, 5).join(', ')}`);
    await press(p.env, buttonOf(p, WORDS.X180[0]));
    assert(zoomIn(p) > opened, '"Zoom in"');
    await press(p.env, buttonOf(p, WORDS.X180[1]));
    await press(p.env, buttonOf(p, WORDS.X180[1]));
    assert(zoomIn(p) < opened, '"Zoom out"');
    await press(p.env, buttonOf(p, WORDS.X180[2]));
    await p.settle();
    assert(Math.abs(zoomIn(p) - opened) < 1e-6, '"Fit all" shows everything again');
    const wheel = async () => { for (const l of el.heard.filter((x) => x.type === 'wheel')) l.fn({ deltaY: -60, clientX: 400, clientY: 300, preventDefault() {} }); await p.settle(); };
    await wheel();
    assert(Math.abs(zoomIn(p) - opened) < 1e-6, 'the wheel scrolls the page until the picture has the focus');
    p.doc.activeElement = FOCUS;
    await wheel();
    assert(zoomIn(p) > opened, 'then it zooms');
    const ground = () => all(p.env.tree, (n) => has(n, 'explorer-whole-box'))[0].props;
    const from = el.scrollLeft;
    ground().onPointerDown(pointer(500, 300));
    ground().onPointerMove(pointer(420, 300));
    ground().onPointerUp(pointer(420, 300));
    assert(el.scrollLeft === from + 80, 'dragging the ground moves the view');
  });
});

/** Two fingers on a drawing's box, as a touch screen reports them to the listeners the drawing adds by hand. */
async function fingers(p, type, points) {
  const touches = points.map(([clientX, clientY], identifier) => ({ identifier, clientX, clientY }));
  const e = { type, touches, targetTouches: touches, changedTouches: touches, cancelable: true, stopped: false, preventDefault() { this.stopped = true; }, stopPropagation() {} };
  for (const l of [...boxIn(p).heard].filter((x) => x.type === type)) l.fn(e);
  await p.settle();
  return e;
}
/** The point of the layout under a point of the box. */
const under = (p, x, y) => {
  const o = all(p.env.tree, (n) => has(n, 'explorer-whole-origin'))[0].props.style;
  return [(boxIn(p).scrollLeft + x) / zoomIn(p) - parseFloat(o.left), (boxIn(p).scrollTop + y) / zoomIn(p) - parseFloat(o.top)];
};
async function pinches(p) {
  const z0 = zoomIn(p);
  const one = await fingers(p, 'touchstart', [[400, 300]]);
  const oneMove = await fingers(p, 'touchmove', [[460, 300]]);
  assert(zoomIn(p) === z0 && !one.stopped && !oneMove.stopped, 'one finger still scrolls, and changes no scale');
  await fingers(p, 'touchend', []);
  const middle = under(p, 500, 300);
  await fingers(p, 'touchstart', [[400, 300], [600, 300]]);
  const e = await fingers(p, 'touchmove', [[370, 300], [630, 300]]);
  assert(Math.abs(zoomIn(p) / z0 - 1.3) < 0.05, `fingers 1.3 times as far apart zoom in 1.3 times; got ${(zoomIn(p) / z0).toFixed(2)}`);
  assert(e.stopped, 'the browser does not also zoom the page');
  const now = under(p, 500, 300);
  assert(Math.hypot(now[0] - middle[0], now[1] - middle[1]) * zoomIn(p) < 3, 'what lies between the fingers stays between them');
  await fingers(p, 'touchmove', [[430, 300], [570, 300]]);
  assert(zoomIn(p) < z0, 'and together, zoom out');
  await fingers(p, 'touchend', []);
}

test('GGV-U7 (AC-8): two fingers pinch it on a touch screen, about the point between them; one finger still scrolls', async () => {
  await with_({}, async (p) => { drawn(p, 92); await pinches(p); });
});

// ── reading about it ───────────────────────────────────────────────────────────────────────────────────────────────────

async function lastOpened(p, node) {
  await press(p.env, node);
  await p.settle();
  return p.opened[p.opened.length - 1];
}

test('GGV-U8 (AC-9): selecting a concept lights its lines and opens the same preview as in "Concept headers only", in the wide panel and with its Tapestry JSON; pressing it again closes it', async () => {
  const want = new Map();
  const names = ['dog', 'word', 'concept header', 'grok bot'];
  await with_({ picture: 'headers' }, async (p) => {
    for (const n of names) want.set(n, await lastOpened(p, all(p.env.tree, (x) => x.type === 'button' && has(x, 'explorer-picture-node-btn') && flat(text(x)) === n)[0]));
  });
  assert(want.get('dog').kind === 'headers-concept' && want.get('dog').lines.length > 0, 'what "Concept headers only" opens');
  assert(names.every((n) => !want.get(n).wide && !want.get(n).json), '"Concept headers only" keeps the panel it had');
  await with_({}, async (p) => {
    drawn(p, 92);
    const card = (n) => cardOf(p, n);
    for (const n of names) assert(show(await lastOpened(p, card(n))) === show({ ...want.get(n), wide: true, json: true }), `${n} opens the same preview, in the wide panel and with its Tapestry JSON; got ${show(p.opened[p.opened.length - 1]).slice(0, 200)}`);
    await press(p.env, card('dog'));
    await p.settle();
    const k = FX.headerKey('dog');
    const joins = FX.answer('whole').lines.filter((l) => (l.from === k || l.to === k) && !(l.type === 'SUBSUMES' && l.from === FX.headerKey('word')) && !(l.type === 'HAS_INSTANCE' && l.from === FX.headerKey('concept header')));
    assert(litIn(p).length === joins.length && joins.length > 0, `dog's ${joins.length} drawn lines light; got ${litIn(p).length}`);
    assert(card('dog').props['aria-pressed'] === true && linesIn(p).some((n) => has(n, 'is-dim')), 'it is pressed, and the other lines step back');
    assert(await lastOpened(p, card('dog')) === null && litIn(p).length === 0, 'pressing it again closes the preview');
  });
});

test('GGV-U9 (AC-9, AC-2): selecting a line, or the small loop of a line to itself, lights it and opens the same preview as in "Concept headers only", in the wide panel', async () => {
  const want = [];
  const loops = [];
  await with_({ picture: 'headers', tapestry: 'bot team' }, async (p) => {
    const targets = () => all(p.env.tree, (n) => n.type === 'button' && has(n, 'explorer-headers-target'));
    for (let i = 0; i < targets().length; i++) want.push(await lastOpened(p, targets()[i]));
    const owns = () => all(p.env.tree, (n) => n.type === 'button' && has(n, 'explorer-headers-own'));
    for (let i = 0; i < owns().length; i++) loops.push(await lastOpened(p, owns()[i]));
  });
  assert(want.length === 9 && loops.length === 3, show([want.length, loops.length]));
  await with_({ tapestry: 'bot team' }, async (p) => {
    drawn(p, 6);
    // A lit line is drawn last, so each is found by its run, which selecting doesn't change.
    const runs = linesIn(p).map((n) => pathsOf(n)[0]);
    assert(new Set(runs).size === 12, `twelve lines, each with a run of its own; got ${new Set(runs).size}`);
    const seen = [];
    for (const run of runs) {
      const g = linesIn(p).find((n) => pathsOf(n)[0] === run);
      seen.push(await lastOpened(p, all(g, (n) => n.type === 'path' && has(n, 'explorer-whole-hit'))[0]));
      assert(litIn(p).length === 1 && pathsOf(litIn(p)[0])[0] === run, 'the line alone is lit');
    }
    assert(show(seen.map(show).sort()) === show([...want, ...loops].map((t) => show({ ...t, wide: true })).sort()), `the same twelve previews, wide, and none asks for JSON; got ${show(seen.map((t) => t && t.kind))}`);
  });
});

test('GGV-U16 (AC-9): the real panel, on a concept of the view: "Overview" ends with its lines in this picture, and "Tapestry JSON" shows its JSON alone', async () => {
  let target = null;
  await with_({}, async (p) => { target = await lastOpened(p, cardOf(p, 'dog')); });
  const asked = [];
  const fetchFn = async (url) => {
    const u = new URL(url, 'https://home.example');
    asked.push(`${u.pathname.split('/').pop()} ${u.searchParams.get('node') || u.searchParams.get('concept')}`);
    const data = u.pathname.endsWith('/describe-stored-json')
      ? { tapestryJson: { holds: 'json', text: '{ "word": "dog" }', json: { word: 'dog' }, builtAt: null, checks: [] } }
      : { concepts: [{ tapestryKey: target.key, name: 'dog', names: { singular: 'dog', plural: 'dogs' }, counts: {}, placement: null }] };
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ success: true, data }), text: async () => show({ success: true, data }) };
  };
  const restore = install({ fetch: fetchFn });
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ to, children, ...rest }) => h('a', { ...rest, href: to }, children) },
      'pages/explorer/PanelsContext': { __esModule: true, usePanels: () => ({ preview: target, closePreview() {}, layoutMode: {} }) },
      'pages/explorer/useTrail': { __esModule: true, useTrailLinks: () => ({ link: () => ({ to: '/open' }) }) },
    }),
  });
  const settle = async () => { await env.settle(); await sleep(3); await env.settle(); };
  const tabs = () => all(env.tree, (n) => n.props && n.props.role === 'tab');
  const saysLines = () => flat(text(env.tree)).includes(WORDS.X265[0]);
  try {
    await env.mount(env.h(env.load(path.join(EXPLORER, 'PreviewPanel.jsx')).default, { onReadStatus() {} }));
    await settle();
    assert(all(env.tree, (n) => n.type === 'aside' && has(n, 'explorer-preview-wide')).length === 1, 'the wide panel');
    assert(tabs().length === 2 && saysLines() && flat(text(env.tree)).includes('irish setter'), `the overview, and its lines; got ${flat(text(env.tree)).slice(0, 300)}`);
    await press(env, tabs()[1]);
    await settle();
    assert(all(env.tree, (n) => n.type === 'pre').map(text).join() === '{ "word": "dog" }' && asked.includes(`describe-stored-json ${target.key}`), show(asked));
    assert(!saysLines(), 'its lines are part of the overview, and give way with it');
    await press(env, tabs()[0]);
    await settle();
    assert(saysLines() && all(env.tree, (n) => n.type === 'pre').length === 0, 'and back');
  } finally { restore(); }
});

test('GGV-U10 (AC-9): each concept is a button a keyboard reaches, named by its name, and says what it is', async () => {
  await with_({ tapestry: 'bot team' }, async (p) => {
    drawn(p, 6);
    const names = FX.names('bot team');
    const got = cardsIn(p);
    assert(show(got.map((n) => n.props.title).sort()) === show([...names].sort()), show(got.map((n) => n.props.title)));
    for (const n of got) {
      assert(n.type === 'button' && n.props.tabIndex !== -1 && n.props['aria-pressed'] === false, `${n.props.title}: a button that Tab reaches, with its state`);
      assert(String(n.props['aria-label']).startsWith(n.props.title) && flat(text(n)).startsWith(n.props.title), `${n.props.title}: its name is in the card and starts its accessible name`);
    }
    const region = all(p.env.tree, (n) => has(n, 'explorer-whole-box'))[0];
    assert(region.props['aria-label'] === fill(WORDS.L8, { name: 'bot team' }) && region.props.tabIndex === 0, 'the picture is a named region that takes the focus');
  });
});

const titleOf = (g) => flat(text(all(g, (n) => n.type === 'title')[0]));
test('GGV-U15 (AC-6): pointing at a line names its kind in the key\'s own words', async () => {
  await with_({}, async (p) => {
    drawn(p, 92);
    for (const type of KINDS) {
      const got = [...new Set(linesIn(p, type).map(titleOf))];
      assert(show(got) === show([NAMES[type]]), `every ${type} line, a line to itself too, says "${NAMES[type]}"; got ${show(got)}`);
    }
  });
});

// ── when there is nothing to draw ──────────────────────────────────────────────────────────────────────────────────────

test('GGV-U11 (AC-10): a failed read says so with "Try again", which reads again and draws; a refused read goes to the gate; a graph that can\'t be reached shows the page\'s own panel', async () => {
  await with_({ answers: [BAD, good(FX.answer('whole'))] }, async (p) => {
    assert(cardsIn(p).length === 0 && flat(text(p.env.tree)).includes(WORDS.X262), `the failure shows; got ${show(flat(text(p.env.tree)).slice(0, 200))}`);
    assert(choicesIn(p).some((n) => n.props['aria-current'] === 'page' && flat(text(n)) === 'Graphical View'), 'as "Graphical View", with the other choices beside it');
    await press(p.env, buttonOf(p, WORDS.X33));
    await p.settle();
    assert(p.reads().length === 2, 'it reads again');
    drawn(p, 92);
  });
  await with_({ answers: [{ status: 403, body: { success: false } }] }, async (p) => assert(p.statusSeen.includes(403) && cardsIn(p).length === 0 && p.reads().length === 1, 'a 403 goes to the gate'));
  const down = { status: 503, body: { success: false, error: 'Neo4j is unavailable', code: 'neo4j-unavailable' } };
  const panel = async (picture) => { let out; await with_({ picture, answers: [down] }, async (p) => { out = flat(text(p.env.tree)); }); return out; };
  const [mine, theirs] = [await panel('graphical'), await panel('headers')];
  assert(theirs.includes(WORDS.X30) && mine === theirs, `the same panel as in "Concept headers only"; got ${show(mine.slice(0, 160))}`);
});

test('GGV-U12 (AC-10): a graph with no concepts, a tapestry with none, and concepts with no line between them each say so', async () => {
  const none = good({ pov: FX.POV, kept: 0, leftOut: 0, tapestry: null, concepts: [], lines: [] });
  await with_({ answers: [none] }, async (p) => {
    assert(flat(text(p.env.tree)).includes(WORDS.L16.title) && choicesIn(p).some((n) => n.props['aria-current'] === 'page' && flat(text(n)) === 'Graphical View'), 'a graph with no concepts');
    assert(cardsIn(p).length === 0, 'and nothing drawn');
  });
  await with_({ tapestry: 'reading list', answers: [none] }, async (p) => {
    assert(flat(text(p.env.tree)).includes(WORDS.X190) && choicesIn(p).some((n) => n.props['aria-current'] === 'page' && flat(text(n)) === 'Graphical View'), 'a tapestry that lists none');
  });
  await with_({ tapestry: 'reading list' }, async (p) => {
    drawn(p, 3);
    const words = flat(text(p.env.tree));
    assert(words.includes(WORDS.X261) && !words.includes(fill(WORDS.X259[0], { n: 3 })) && linesIn(p).length === 0, 'three concepts and no line');
  });
  await with_({ answers: [small([['SUBSUMES', 'a', 'b']], ['a', 'b', 'c'])] }, async (p) => {
    drawn(p, 3);
    const words = flat(text(p.env.tree));
    assert(words.includes(WORDS.X259[1]) && !words.includes(WORDS.X260), 'one concept with no line of its own, and no word of counts where none folds');
  });
});

// ── how the lines look ─────────────────────────────────────────────────────────────────────────────────────────────────

test('GGV-U13 (AC-6): each kind has its own color in Light and in Dark and its own dash pattern, and its head points at the destination', async () => {
  const css = fs.readFileSync(path.join(EXPLORER, 'explorer-graphical.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap((m) => m[1].split(',').map((sel) => ({ sel: flat(sel), body: m[2] })));
  const decl = (sel, prop) => rules.filter((r) => r.sel === sel).map((r) => (r.body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+)`)) || [])[1]).filter(Boolean).map((v) => v.trim()).pop();
  const LIGHT = '.explorer .explorer-whole';
  const DARK = `:root[data-appearance="dark"] ${LIGHT}`;
  const color = (type, dark) => {
    const line = decl(`${LIGHT} [data-type="${type}"]`, '--line');
    assert(line, `explorer-graphical.css gives ${type} a color (ADR graph-graphical-view/0001 Decision 6)`);
    const name = (line.match(/^var\((--[\w-]+)\)$/) || [])[1];
    return (name ? (dark && decl(DARK, name)) || decl(LIGHT, name) : line).toLowerCase();
  };
  const light = KINDS.map((t) => color(t, false));
  const dark = KINDS.map((t) => color(t, true));
  // Checked for color blindness with the mockup (ADR Decision 6).
  assert(show(light) === show(['#0f9d74', '#d27f0c', '#7c4dff']), `in Light; got ${show(light)}`);
  assert(show(dark) === show(['#0f9d74', '#d28e05', '#9887ef']), `in Dark; got ${show(dark)}`);
  const dash = KINDS.map((t) => decl(`${LIGHT} [data-type="${t}"] .explorer-whole-stroke`, 'stroke-dasharray') || 'none');
  assert(dash[0] === 'none' && dash[1] !== 'none' && dash[2] !== 'none' && dash[1] !== dash[2], `"subsumes" solid, the other two each dashed in its own way; got ${show(dash)}`);
  await with_({ tapestry: 'bot team' }, async (p) => {
    drawn(p, 6);
    for (const g of linesIn(p)) {
      const [run, head] = pathsOf(g);
      const last = run.split(/[ML]/).pop().trim();
      assert(head.trim().startsWith(`M ${last}`), `the head's point stands at the line's end; ${last} and ${head}`);
    }
  });
});

// ── what the other views gain ──────────────────────────────────────────────────────────────────────────────────────────

test('GGV-U14 (AC-8; ADR Decision 4): the shared drawing pinches for a concept\'s own "Graphical View" too', async () => {
  await with_({ picture: 'headers', tapestry: 'reading list' }, async (p) => {
    const C = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
    const key = (n) => FX.keyOf(`pinch:${n}`);
    const graph = C.buildConceptGraph({
      conceptKey: key(1), conceptName: 'dog', links: [], supplies: [], properties: [], elements: [],
      coreNodes: [{ role: 'conceptHeader', tapestryKey: key(1), name: 'dog' }, { role: 'superset', tapestryKey: key(2), name: 'superset for dogs' }],
      sets: [{ tapestryKey: key(2), name: 'superset for dogs', superset: true, inside: [], elements: 0 }],
    });
    const layout = C.layoutConceptGraph(graph);
    const Canvas = p.env.load(path.join(EXPLORER, 'ConceptGraphCanvas.jsx')).default;
    const nothing = () => {};
    const words = { label: (n) => n.name, name: (n) => n.name, more: nothing };
    const props = { regionLabel: 'dog', graph, layout, places: layout.places, words, selected: null, lit: new Set(), onControls: nothing, onSelectNode: nothing, onSelectLine: nothing, onMove: nothing };
    await p.env.mount(p.env.h(Canvas, props));
    await p.settle();
    assert(all(p.env.tree, (n) => has(n, 'explorer-whole-node')).length >= 2, 'the concept is drawn');
    for (const g of linesIn(p)) assert(titleOf(g) === g.props['data-type'], `and pointing at its lines says what it said before, the stored type; got ${show(titleOf(g))}`);
    await pinches(p);
  });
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
  console.log(`\ngraph-graphical-view: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
