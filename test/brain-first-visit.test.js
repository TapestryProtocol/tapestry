'use strict';
/**
 * The first visit to a brain (story brain-home #7, ADR brain-home/0004): the page the server hands a brain's owner or an
 * admin says that this install is a brain, so the first page drawn is the brain's own, in its look.
 *
 * Plan:  engineering-team/stories/brain-home/7-the-first-visit-to-a-brain.test-plan.md (FV1-FV12)
 *
 * Stack-free. The server's half answers over HTTP on 127.0.0.1, with a page in a temp folder and stand-in sessions. The
 * browser's half runs through test/helpers/jsxRender.js. What a browser paints can't be judged here.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const SENDER = path.join(ROOT, 'src/middleware/appPage.js');
const LIB = path.join(ROOT, 'src/lib/brainHome.js');
const HOST = 'my.brain.example';
const KEPT = `tapestry_brain_v2_${HOST}`;
const SETUP = '/api/tapestry/lifecycle/setup-status';
const OWNER = '11'.repeat(32);
const ADMIN = '22'.repeat(32);
const STRANGER = '33'.repeat(32);
const PAGES = ['/', '/settings', '/connect', '/advanced', '/explorer/concepts', '/search?q=x'];
const LOADING = 'Looking at your brain…';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const need = (file) => { assert(fs.existsSync(file), `${path.relative(ROOT, file)} does not exist`); return require(file); };
const count = (s, part) => s.split(part).length - 1;

// ── The server's half ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Runs fn with the app's page served as src/app.js serves it, to whoever the header X-Test-Key names. */
async function withServer(firmware, fn) {
  const { appFiles, sendAppPage } = need(SENDER);
  const express = require('express');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'first-visit-'));
  const names = ['BRAINSTORM_CONF_PATH', 'TAPESTRY_SETTINGS_PATH', 'TAPESTRY_FIRMWARE'];
  const before = Object.fromEntries(names.map((k) => [k, process.env[k]]));
  const log = console.log;
  let server;
  try {
    const page = path.join(dir, 'index.html');
    fs.writeFileSync(page, read('ui/index.html'));
    fs.writeFileSync(path.join(dir, 'a.svg'), '<svg/>');
    fs.writeFileSync(path.join(dir, 'brainstorm.conf'), `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"\nexport BRAINSTORM_ADMIN_PUBKEYS="${ADMIN}"\n`);
    process.env.BRAINSTORM_CONF_PATH = path.join(dir, 'brainstorm.conf');
    process.env.TAPESTRY_SETTINGS_PATH = path.join(dir, 'settings.json');
    if (firmware === null) delete process.env.TAPESTRY_FIRMWARE; else process.env.TAPESTRY_FIRMWARE = firmware;
    console.log = () => {};
    const app = express();
    app.use(appFiles(dir));
    app.use((req, res, next) => {
      const key = req.headers['x-test-key'];
      if (key === 'broken') Object.defineProperty(req, 'session', { get() { throw new Error('no session'); } });
      else if (key) req.session = { authenticated: true, pubkey: key };
      next();
    });
    app.get('*', (req, res) => sendAppPage(page, req, res));
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const ask = (p, { key, method = 'GET', headers = {} } = {}) => new Promise((resolve, reject) => {
      http.request({ host: '127.0.0.1', port: server.address().port, path: p, method, headers: { Connection: 'close', ...(key ? { 'X-Test-Key': key } : {}), ...headers } }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { body += c; });
        res.on('end', () => { const { date, ...rest } = res.headers; resolve({ status: res.statusCode, headers: rest, body }); });
      }).on('error', reject).end();
    });
    return await fn({ ask, page });
  } finally {
    if (server) await new Promise((resolve) => { server.close(resolve); });
    console.log = log;
    for (const k of names) if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k];
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const MARK = '<meta name="tapestry-brain" content="yes" />';
/** A brain's page with the tab's icon and title put back as built: every caller's page has those two (ADR brain-home/0007). */
const asBuilt = (body) => body.replace('/brand/tapestry-mark-small.svg', '/brainstorm.svg').replace('<title>Your brain</title>', '<title>Brainstorm Search</title>');

test("FV1: a brain's owner and an admin get the mark in every page of the app, once, before any script", () => withServer('v2', async ({ ask }) => {
  const plain = read('ui/index.html');
  for (const p of PAGES) for (const key of [OWNER, ADMIN]) {
    const r = await ask(p, { key });
    assert(r.status === 200 && /^text\/html/.test(r.headers['content-type']), `${p}: a page; got ${r.status} ${r.headers['content-type']}`);
    assert(count(r.body, MARK) === 1, `${p}: the mark, once; got ${count(r.body, MARK)}`);
    assert(r.body.indexOf(MARK) < r.body.indexOf('<script') && r.body.indexOf(MARK) > r.body.indexOf('<head>'), `${p}: in the head, before the scripts that read it`);
    assert(asBuilt(r.body.replace(/\n *<meta name="tapestry-brain"[^>]*>/, '')) === plain, `${p}: but for the tab's icon and title (ADR brain-home/0007) the rest of the page is as it was`);
    assert(r.headers['cache-control'] === 'private, no-cache', `${p}: kept by no shared cache, and asked for again each time; got ${r.headers['cache-control']}`);
  }
  const head = await ask('/', { key: OWNER, method: 'HEAD' });
  assert(head.status === 200 && head.body === '', 'HEAD answers with no body');
}));

test("FV2: a stranger, a signed-in stranger and a session that cannot be read get one page, which is the built one but for the tab", () => withServer('v2', async ({ ask }) => {
  const plain = read('ui/index.html');
  for (const method of ['GET', 'HEAD']) {
    const first = await ask('/', { method });
    for (const p of PAGES) for (const key of [undefined, STRANGER, 'broken']) {
      const r = await ask(p, { key, method });
      assert(show(r) === show(first), `${method} ${p} ${key}: the same page and headers for each; got ${show(r.headers)}, not ${show(first.headers)}`);
    }
    assert(first.status === 200 && !first.body.includes(MARK), `${method}: a page without the mark`);
    if (method === 'GET') assert(first.body !== plain && asBuilt(first.body) === plain, 'the page as built, but for the icon and the title');
  }
}));

test('FV3: off a brain the owner gets the page as built, with the file\'s own headers', async () => {
  for (const firmware of [null, 'v1']) {
    await withServer(firmware, async ({ ask }) => {
      for (const p of PAGES) {
        const mine = await ask(p, { key: OWNER });
        assert(mine.body === read('ui/index.html') && show(mine) === show(await ask(p)), `${firmware} ${p}: the owner's page is everyone's; got ${show(mine.headers)}`);
      }
    });
  }
});

test('FV4: a kept copy of one page is never taken for the other', () => withServer('v2', async ({ ask }) => {
  const plain = await ask('/');
  const marked = await ask('/', { key: OWNER });
  const again = (r) => ({ 'If-None-Match': r.headers.etag, ...(r.headers['last-modified'] ? { 'If-Modified-Since': r.headers['last-modified'] } : {}) });
  assert(plain.headers.etag && marked.headers.etag && plain.headers.etag !== marked.headers.etag, `each has a tag of its own; got ${plain.headers.etag} and ${marked.headers.etag}`);
  const signedIn = await ask('/', { key: OWNER, headers: again(plain) });
  assert(signedIn.status === 200 && signedIn.body.includes(MARK), `after a sign-in the marked page comes; got ${signedIn.status}`);
  const signedOut = await ask('/', { headers: again(marked) });
  assert(signedOut.status === 200 && !signedOut.body.includes(MARK), `after a sign-out the plain one comes; got ${signedOut.status}`);
  assert((await ask('/', { key: OWNER, headers: again(marked) })).status === 304, 'the same page is not sent twice');
}));

test('FV5: the other files are served as before, and a missing page is missing for everyone', () => withServer('v2', async ({ ask, page }) => {
  assert((await ask('/a.svg', { key: OWNER })).body === '<svg/>', 'a file comes from the folder');
  fs.writeFileSync(page, '<!doctype html><title>no head tag</title>');
  const odd = await ask('/', { key: OWNER });
  assert(odd.status === 200 && odd.body === '<!doctype html><title>no head tag</title>', 'a page with no head goes out as it is');
  assert(show(odd) === show(await ask('/')), 'and with the headers everyone gets');
  fs.rmSync(page);
  assert((await ask('/', { key: OWNER })).status === (await ask('/')).status, 'no page: the same answer for the owner');
}));

test('FV6: src/app.js serves the app through that one module, below the session', () => {
  const src = read('src/app.js');
  const files = src.indexOf('app.use(appFiles(');
  assert(src.includes('const loadAppSession = loadSession(sessionOptions);'), 'loadAppSession is the session step');
  const session = src.indexOf('app.use(loadAppSession)');
  const page = src.search(/sendAppPage\(path\.join\(__dirname, '\.\.\/dist\/index\.html'\), req, res\)/);
  assert(files !== -1 && session > files && page > session, `the files, the session, then the page; got ${files}, ${session}, ${page}`);
  assert(!/express\.static\(path\.join\(__dirname, '\.\.\/dist'\)/.test(src), 'nothing else in src/app.js serves dist/');
  assert(!/TAPESTRY_FIRMWARE|=== 'v2'/.test(read('src/middleware/appPage.js')), 'isV2 of src/lib/installedFirmware.js decides, not a copy');
});

// ── The browser's half ────────────────────────────────────────────────────────────────────────────────────────────────

function storageOf(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); }, removeItem: (k) => { map.delete(k); }, dump: () => Object.fromEntries(map) };
}

/** A document that holds the metas given, as { name: content }. */
function docWith(metas = {}) {
  const root = { skin: null, setAttribute(n, v) { if (n === 'data-skin') root.skin = v; }, removeAttribute(n) { if (n === 'data-skin') root.skin = null; }, getAttribute: (n) => (n === 'data-skin' ? root.skin : null) };
  return {
    title: 'Brainstorm Search', documentElement: root, cookie: '', body: { contains: () => false }, addEventListener() {}, removeEventListener() {},
    querySelector(q) {
      const m = /^meta\[name="([^"]+)"\]$/.exec(q);
      return m && m[1] in metas ? { getAttribute: (n) => (n === 'content' ? metas[m[1]] : null) } : null;
    },
  };
}
const MARKED = { 'tapestry-brain': 'yes' };

async function inBrowser({ pathname = '/', metas = {}, store = {}, blocked = false, fetchImpl, timers = null }, fn) {
  const names = ['window', 'document', 'fetch', 'setTimeout', 'clearTimeout'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const storage = storageOf(store);
  const document = docWith(metas);
  const window = { document, location: { host: HOST, hostname: HOST, pathname, search: '', hash: '', origin: `https://${HOST}` }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'localStorage', { get() { if (blocked) throw new Error('SecurityError'); return storage; } });
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('window', window);
  put('document', document);
  put('fetch', fetchImpl || (async () => ({ ok: false, status: 404, json: async () => ({ success: false }) })));
  if (timers) {
    put('setTimeout', (run, ms) => { const t = { run, ms, over: false }; timers.push(t); return t; });
    put('clearTimeout', (t) => { if (t) t.over = true; });
  }
  try {
    return await fn({ storage, document, root: document.documentElement });
  } finally {
    for (const k of names) if (before[k]) Object.defineProperty(globalThis, k, before[k]); else delete globalThis[k];
  }
}

test('FV7: the mark is read as written, and kept over an older answer; without it nothing is kept', async () => {
  const L = need(LIB);
  assert(typeof L.withBrainMark === 'function' && typeof L.keepServedAnswer === 'function', 'src/lib/brainHome.js writes the mark and reads it');
  assert(L.withBrainMark('<head></head>').includes(MARK), 'the server writes it');
  for (const [metas, store, want] of [
    [MARKED, {}, 'yes'], [MARKED, { [KEPT]: 'no' }, 'yes'], [MARKED, { [KEPT]: 'yes' }, 'yes'],
    [{}, {}, null], [{}, { [KEPT]: 'no' }, 'no'], [{}, { [KEPT]: 'yes' }, 'yes'],
    [{ 'tapestry-brain': 'no' }, {}, null], [{ 'tapestry-brain': 'YES' }, {}, null], [{ 'tapestry-brain': '' }, {}, null], [{ 'tapestry-brain-x': 'yes' }, {}, null],
  ]) {
    const s = storageOf(store);
    L.keepServedAnswer(docWith(metas), s, HOST);
    assert(s.getItem(KEPT) === want, `${show(metas)} over ${show(store)}: ${show(s.getItem(KEPT))}, not ${show(want)}`);
  }
  for (const doc of [null, undefined, {}, { querySelector() { throw new Error('no'); } }]) assert(L.keepServedAnswer(doc, storageOf(), HOST) === false, 'no document to read is no mark');
  assert(L.keepServedAnswer(docWith(MARKED), null, HOST) === false, 'no storage: nothing kept, nothing thrown');
});

test('FV8: loading the app on a marked page puts the look on before anything is drawn, with nothing kept or an old "no"', async () => {
  for (const pathname of ['/', '/settings', '/connect', '/advanced']) for (const look of [null, 'linen', 'kilim']) for (const kept of [null, 'no']) {
    const store = { ...(look ? { tapestry_look: look } : {}), ...(kept ? { [KEPT]: kept } : {}) };
    const want = look === 'kilim' ? '1' : '2';
    await inBrowser({ pathname, metas: MARKED, store }, ({ root, storage }) => {
      jsxEnv().load(UI('skins/skin.js'));
      assert(root.skin === want, `${pathname} ${look} ${kept}: skin ${root.skin}, not ${want}`);
      assert(storage.getItem(KEPT) === 'yes', `${pathname}: the answer is kept`);
    });
    await inBrowser({ pathname, store }, ({ root }) => {
      jsxEnv().load(UI('skins/skin.js'));
      assert(root.skin === null, `${pathname} ${look} ${kept}, no mark: no look, as before; got ${root.skin}`);
    });
  }
  await inBrowser({ metas: MARKED, blocked: true }, ({ root }) => { jsxEnv().load(UI('skins/skin.js')); assert(root.skin === null, 'blocked storage: as before'); });
});

test("FV9: ui/index.html asks for the look's faces on a marked page exactly where skinFor gives a look", async () => {
  const code = [...read('ui/index.html').split('</head>')[0].matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const asked = ({ pathname, metas, store }) => {
    const faces = [];
    class FontFace { constructor(family) { this.family = family; } load() { return Promise.resolve(this); } }
    const document = { ...docWith(metas), fonts: { add: (f) => faces.push(f.family) } };
    const window = { document, FontFace, matchMedia: () => ({ matches: false }), location: { pathname, host: HOST }, localStorage: storageOf(store) };
    window.window = window;
    vm.runInContext(code, vm.createContext(window), { timeout: 1000 });
    return faces.join();
  };
  const NAMES = { 1: 'Commissioner,Red Hat Mono', 2: 'Instrument Sans,Red Hat Mono' };
  await inBrowser({}, () => {
    const { skinFor } = jsxEnv().load(UI('skins/skin.js'));
    for (const pathname of ['/', '/connect', '/advanced/', '/Settings', '/explorer', '/sign-in', '/search', '/settings/x']) for (const look of [null, 'linen', 'kilim']) for (const kept of [null, 'no', 'yes']) {
      const got = asked({ pathname, metas: MARKED, store: { ...(look ? { tapestry_look: look } : {}), ...(kept ? { [KEPT]: kept } : {}) } });
      const want = NAMES[skinFor(pathname, true, look || undefined)] || '';
      assert(got === want, `${pathname} look ${look} kept ${kept}: ${show(got)}, not ${show(want)}`);
    }
  });
  assert(asked({ pathname: '/', metas: {}, store: {} }) === '', 'no mark and nothing kept: nothing asked for, as before');
});

/** A brain's page under the real BrainModeProvider. The first list holds what was drawn, tree by tree. */
function pageEnv(file, { user, loading = false, firmware = null }, drawn) {
  const auth = { user, loading };
  const env = jsxEnv({
    onCommit: (tree) => { drawn.push(tree); },
    stubs: (h) => ({
      'react-router-dom': { __esModule: true, useNavigate: () => () => {}, Link: ({ children }) => h('a', null, children) },
      'context/AuthContext': { __esModule: true, useAuth: () => auth },
      'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware }) },
      'context/AdvancedToolsContext': { __esModule: true, useAdvancedTools: () => ({ showAdvanced: false, loading: false }) },
      'components/BrainTopBar': { __esModule: true, default: () => h('header', { 'data-stub': 'bar' }) },
      'components/BrainAdmins': { __esModule: true, default: () => null },
      'pages/BrainstormSearch': { __esModule: true, default: () => h('div', { 'data-stub': 'search' }, 'SEARCH') },
    }),
  });
  env.load(UI('skins/skin.js')); // main.jsx loads it before React draws
  const { default: Page } = env.load(UI(file));
  const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
  return { env, auth, elem: env.h(BrainModeProvider, null, env.h(Page, { notFound: env.h('div', null, 'NOT FOUND') })) };
}
const has = (tree, stub) => all(tree, (n) => n.props && n.props['data-stub'] === stub).length > 0;
const owner = { pubkey: OWNER, classification: 'owner' };
const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
const READY = { on: true, mayInstall: true, graph: 'ready', firmware: { configured: true, installed: true }, foundation: { configured: true, installed: true, parts: [] }, packs: [], job: null };
const later = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };

test('FV10: a first visit on a marked page draws the brain from the first tree on, and Home reads setup once', async () => {
  for (const file of ['HomeRoute', 'ConnectPage', 'AdvancedPage']) {
    let setupReads = 0;
    const answer = later();
    await inBrowser({ metas: MARKED, fetchImpl: async (url) => {
      if (url === SETUP) { setupReads += 1; return answer.promise; }
      return json({ success: true, data: { on: true, wefts: [] } });
    } }, async () => {
      const drawn = [];
      const { env, auth, elem } = pageEnv(`pages/brain-home/${file}.jsx`, { user: null, loading: true }, drawn);
      await env.mount(elem);
      Object.assign(auth, { user: owner, loading: false });
      await env.mount(elem);
      assert(text(env.tree).includes(LOADING), `${file}: the brain's loading line while the answer is on its way; got ${show(text(env.tree))}`);
      answer.resolve(json({ success: true, data: READY }));
      await env.settle();
      const wrong = drawn.filter((t) => !has(t, 'bar') || has(t, 'search') || /NOT FOUND/.test(text(t)));
      assert(drawn.length > 1 && wrong.length === 0, `${file}: ${wrong.length} of ${drawn.length} trees are not the brain's`);
      assert(!text(env.tree).includes(LOADING), `${file}: the page itself in the end`);
      assert(setupReads === 1, `${file}: setup is read once; got ${setupReads}`);
    });
  }
});

test('FV11: an answer that never comes ends after ten seconds in a page that is true', async () => {
  for (const [what, file, given, metas, want] of [
    ['on a brain, Home', 'HomeRoute', { user: owner, firmware: 'v2' }, MARKED, /Look again/],
    ['on a brain, Connect', 'ConnectPage', { user: owner, firmware: 'v2' }, MARKED, /Copy/],
    ['off a brain, Connect', 'ConnectPage', { user: owner, firmware: 'v1' }, {}, /NOT FOUND/],
  ]) {
    const timers = [];
    let signal = null;
    await inBrowser({ metas, timers, fetchImpl: (url, o = {}) => {
      if (url !== SETUP) return Promise.resolve(json({ success: false }, 500));
      signal = o.signal;
      return new Promise((_, reject) => { if (o.signal) o.signal.addEventListener('abort', () => reject(new Error('aborted'))); });
    } }, async () => {
      const { env, elem } = pageEnv(`pages/brain-home/${file}.jsx`, given, []);
      await env.mount(elem);
      const limit = timers.filter((t) => t.ms === 10000 && !t.over);
      assert(limit.length === 1 && signal, `${what}: the read has a limit of 10 s; timers ${show(timers.map((t) => t.ms))}`);
      limit[0].run();
      await env.settle();
      assert(want.test(text(env.tree)), `${what}: ${want}; got ${show(text(env.tree))}`);
      assert(!text(env.tree).includes(LOADING), `${what}: not the loading line`);
    });
  }
});

test('FV12: an answer inside the limit takes its timer with it', async () => {
  const cleared = [];
  const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };
  const limits = new Set();
  await inBrowser({ metas: MARKED, fetchImpl: async (url) => json(url === SETUP ? { success: true, data: READY } : { success: true, data: { on: true, wefts: [] } }) }, async () => {
    globalThis.setTimeout = (run, ms, ...a) => { const t = real.set(run, ms, ...a); if (ms === 10000) limits.add(t); return t; };
    globalThis.clearTimeout = (t) => { if (limits.has(t)) cleared.push(t); return real.clear(t); };
    const { env, elem } = pageEnv('pages/brain-home/HomeRoute.jsx', { user: owner }, []);
    await env.mount(elem);
    await env.settle();
    assert(limits.size === 1 && cleared.length === 1, `one limit, ended; got ${limits.size} and ${cleared.length}`);
  });
});

async function run() {
  console.log('\nbrain-home #7: the first visit to a brain');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}\n        ${e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`\nbrain-first-visit: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
