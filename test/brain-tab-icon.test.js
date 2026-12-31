'use strict';
/**
 * The browser tab's icon on a brain (story brain-home #10, ADR brain-home/0006): the Tapestry mark for whoever is told
 * that the install is a brain, and Brainstorm's icon for everyone else.
 *
 * Plan:  engineering-team/stories/brain-home/10-the-tab-icon-on-a-brain.test-plan.md (TI1-TI8)
 *
 * Stack-free. The server's half answers over HTTP on 127.0.0.1 with stand-in sessions. The browser's half runs the real
 * BrainModeProvider through test/helpers/jsxRender.js. What a browser puts in its tab can't be judged here.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { jsxEnv } = require('./helpers/jsxRender');
const L = require('../src/lib/brainHome');
const { sendAppPage, sendOlderPage, LINKED_OLDER_PAGES } = require('../src/middleware/appPage');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const OLDER = (p) => path.join(ROOT, 'public/pages', p);
const HOST = 'my.brain.example';
const KEPT = `tapestry_brain_v2_${HOST}`;
const OWNER = '11'.repeat(32);
const ADMIN = '22'.repeat(32);
const STRANGER = '33'.repeat(32);
const BRAIN = '/brand/tapestry-mark-small.svg';
const BUILT = '/brainstorm.svg';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
/** The address of each icon a page names, in order. */
const icons = (html) => [...html.matchAll(/<link\b[^>]*\brel="[^"]*\bicon\b[^"]*"[^>]*>/g)].map((m) => (m[0].match(/\bhref="([^"]*)"/) || [])[1]);

/** Runs fn with an app of its own, set up by `mount`, for whoever the header X-Test-Key names. */
async function withServer(firmware, mount, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tab-icon-'));
  const names = ['BRAINSTORM_CONF_PATH', 'TAPESTRY_SETTINGS_PATH', 'TAPESTRY_FIRMWARE'];
  const before = Object.fromEntries(names.map((k) => [k, process.env[k]]));
  const log = console.log;
  let server;
  try {
    fs.writeFileSync(path.join(dir, 'brainstorm.conf'), `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"\nexport BRAINSTORM_ADMIN_PUBKEYS="${ADMIN}"\n`);
    process.env.BRAINSTORM_CONF_PATH = path.join(dir, 'brainstorm.conf');
    process.env.TAPESTRY_SETTINGS_PATH = path.join(dir, 'settings.json');
    if (firmware === null) delete process.env.TAPESTRY_FIRMWARE; else process.env.TAPESTRY_FIRMWARE = firmware;
    console.log = () => {};
    const app = require('express')();
    app.use((req, res, next) => { const key = req.headers['x-test-key']; if (key) req.session = { authenticated: true, pubkey: key }; next(); });
    mount(app);
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    return await fn((p, key) => new Promise((resolve, reject) => {
      http.request({ host: '127.0.0.1', port: server.address().port, path: p, headers: { Connection: 'close', ...(key ? { 'X-Test-Key': key } : {}) } }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { body += c; });
        res.on('end', () => { const { date, ...headers } = res.headers; resolve({ status: res.statusCode, headers, body }); });
      }).on('error', reject).end();
    }));
  } finally {
    if (server) await new Promise((resolve) => { server.close(resolve); });
    console.log = log;
    for (const k of names) if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k];
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("TI1: the brain's icon is the launch page's own picture, and the other is the one ui/index.html names", () => {
  assert(L.BRAIN_ICON === BRAIN && L.BUILT_ICON === BUILT, `src/lib/brainHome.js names both; got ${show([L.BRAIN_ICON, L.BUILT_ICON])}`);
  const launch = decodeURIComponent(read('deploy/launcher/public/index.html').match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/)[1]);
  assert(read(`ui/public${BRAIN}`).trim() === launch.trim(), 'the file and the launch page hold the same drawing');
  assert(show(icons(read('ui/index.html'))) === show([BUILT]), `ui/index.html names one icon; got ${show(icons(read('ui/index.html')))}`);
});

test("TI2: the page a brain hands its owner or an admin names the brain's icon alone; anyone else, and everyone off a brain, gets the icon as built", async () => {
  const mount = (app) => app.get('*', (req, res) => sendAppPage(path.join(ROOT, 'ui/index.html'), req, res));
  for (const firmware of ['v2', 'v1', null]) {
    await withServer(firmware, mount, async (ask) => {
      for (const p of ['/', '/settings', '/explorer/concepts', '/search', '/sign-in']) for (const key of [OWNER, ADMIN, STRANGER, undefined]) {
        const told = firmware === 'v2' && (key === OWNER || key === ADMIN);
        const { body } = await ask(p, key);
        assert(show(icons(body)) === show([told ? BRAIN : BUILT]), `${firmware} ${p} ${key}: got ${show(icons(body))}`);
        assert(told || body === read('ui/index.html'), `${firmware} ${p} ${key}: the page as built`);
      }
    });
  }
});

test('TI3: however a page names its icon, the marked page names one, the brain\'s', () => {
  for (const given of [
    '<link rel="icon" type="image/svg+xml" href="/brainstorm.svg" />', '<link rel="shortcut icon" href="/control/img/brainstorm010.svg">', '<link href="/a.svg" rel="icon">',
    "<link rel='icon' href='/a.svg'>", '<LINK REL="ICON" HREF="/a.svg">', '<link rel="alternate icon" href="/a.png">\n<link rel="icon" href="/a.svg">', '',
  ]) {
    const got = L.withBrainMark(`<html><head>\n${given}\n<link rel="stylesheet" href="/icon.css"></head><body>rel="icon"</body></html>`);
    assert(show(icons(got)) === show([BRAIN]), `${given}: got ${show(icons(got))}`);
    assert(!/\/a\.|brainstorm/.test(got) && got.includes('<link rel="stylesheet" href="/icon.css">') && got.includes('<body>rel="icon"</body>'), `${given}: nothing else is touched; got ${got}`);
  }
});

test("TI4: an older page a brain links to has the brain's icon for its owner and admins, and is the file for anyone else", async () => {
  const files = { 'index.html': OLDER('index.html'), 'manage-administrators.html': OLDER('manage/manage-administrators.html'), 'task.html': OLDER('manage/task.html'), 'about.html': OLDER('about.html') };
  const mount = (app) => app.get('/legacy/:name', (req, res) => sendOlderPage(files[req.params.name], req, res));
  const plain = {};
  await withServer(null, mount, async (ask) => { for (const f of Object.keys(files)) for (const key of [OWNER, STRANGER, undefined]) plain[`${f} ${key}`] = await ask(`/legacy/${f}`, key); });
  await withServer('v2', mount, async (ask) => {
    for (const f of Object.keys(files)) {
      const html = fs.readFileSync(files[f], 'utf8');
      for (const key of [OWNER, ADMIN]) {
        const r = await ask(`/legacy/${f}`, key);
        if (f === 'about.html') { assert(r.body === html, 'a page no link leads to is left alone'); continue; }
        assert(show(icons(r.body)) === show([BRAIN]), `${f}: got ${show(icons(r.body))}`);
        assert(r.headers['cache-control'] === 'private, no-cache', `${f}: kept by no shared cache; got ${r.headers['cache-control']}`);
      }
      for (const key of [STRANGER, undefined]) assert(show(await ask(`/legacy/${f}`, key)) === show(plain[`${f} ${key}`]), `${f} ${key}: the answer of an install that is not a brain, header for header`);
    }
  });
  for (const f of Object.keys(files)) assert(plain[`${f} ${OWNER}`].body === fs.readFileSync(files[f], 'utf8'), `${f}: off a brain the owner gets the file`);
});

test('TI5: the older pages with the icon are those the app links to, and src/app.js serves them through sendOlderPage', () => {
  const under = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? under(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const code = [...under(UI('')), path.join(ROOT, 'src/lib/brainAdvancedLinks.js')].filter((f) => /\.jsx?$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const linked = [...new Set([...code.matchAll(/\b(?:to: |href=\{?)['"`]\/legacy\/([\w-]+\.html)?/g)].map((m) => m[1] || 'index.html'))].sort();
  assert(show(linked) === show([...LINKED_OLDER_PAGES].sort()), `links lead to ${show(linked)}; the list holds ${show(LINKED_OLDER_PAGES)}`);
  const serve = read('src/app.js').split('function serveHtmlFile(')[1].split('\n}\n')[0];
  assert((serve.match(/sendOlderPage\(\w+Path, req, res\)/g) || []).length === 4 && !/res\.sendFile/.test(serve), 'each of its four folders');
});

// ── The browser's half ────────────────────────────────────────────────────────────────────────────────────────────────

const person = (classification) => ({ pubkey: OWNER, classification });
const answer = (on) => async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: { on, graph: 'ready' } }) });
const never = () => new Promise(() => {});

/** Mounts the real provider on a page whose icon is `served`, and hands over every address the icon is given. */
async function inTab({ served = BUILT, kept = null, user = null, loading = false, fetchImpl = never }, fn) {
  const names = ['window', 'document', 'fetch'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const store = new Map(kept ? [[KEPT, kept]] : []);
  const tab = { now: served, written: [] };
  const link = { getAttribute: (n) => (n === 'href' ? tab.now : null), setAttribute: (n, v) => { if (n === 'href') { tab.now = v; tab.written.push(v); } } };
  const document = { title: 'Brainstorm Search', querySelector: (q) => (/^link\[rel~="icon"\]$/.test(q) ? link : null), addEventListener() {}, removeEventListener() {} };
  const localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); } };
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('document', document);
  put('window', { document, localStorage, location: { host: HOST, pathname: '/' } });
  put('fetch', fetchImpl);
  try {
    const auth = { user, loading };
    const env = jsxEnv({ stubs: () => ({ 'context/AuthContext': { __esModule: true, useAuth: () => auth }, 'context/ConfigContext': { __esModule: true, useConfig: () => ({ firmware: null }) } }) });
    const { BrainModeProvider } = env.load(UI('context/BrainModeContext.jsx'));
    const draw = async (next = {}) => { Object.assign(auth, next); await env.mount(env.h(BrainModeProvider, null, null)); await env.settle(); };
    await draw();
    await fn({ tab, draw });
  } finally {
    for (const k of names) if (before[k]) Object.defineProperty(globalThis, k, before[k]); else delete globalThis[k];
  }
}

test("TI6: in the browser the icon follows the install's answer, and is left alone until there is one", async () => {
  for (const [what, given, want] of [
    ['owner, a brain, a page without the mark', { user: person('owner'), fetchImpl: answer(true) }, [BRAIN]],
    ['admin, a brain, a page without the mark', { user: person('admin'), fetchImpl: answer(true) }, [BRAIN]],
    ['owner, a brain, the page the server marked', { served: BRAIN, user: person('owner'), fetchImpl: answer(true) }, []],
    ['owner, the marked page, no answer yet', { served: BRAIN, user: person('owner') }, []],
    ['owner, not a brain', { user: person('owner'), fetchImpl: answer(false) }, []],
    ['owner, an old "yes", not a brain any more', { kept: 'yes', user: person('owner'), fetchImpl: answer(false) }, []],
    ['nobody signed in', {}, []],
    ['nobody signed in, in a browser that kept a "yes"', { kept: 'yes' }, []],
    ['a "yes" kept, and who is asking not known yet', { kept: 'yes', loading: true }, []],
    ['signed in, neither owner nor admin, a "yes" kept', { kept: 'yes', user: person('guest'), fetchImpl: answer(true) }, []],
  ]) {
    await inTab(given, ({ tab }) => { assert(show(tab.written) === show(want), `${what}: ${show(want)}; got ${show(tab.written)}`); });
  }
});

test('TI7: signing in and out without a page load changes the icon with the page', () => inTab({ fetchImpl: answer(true) }, async ({ tab, draw }) => {
  assert(tab.now === BUILT, `signed out: as built; got ${tab.now}`);
  await draw({ user: person('owner') });
  assert(tab.now === BRAIN, `signed in: the brain's; got ${tab.now}`);
  await draw({ user: null });
  assert(tab.now === BUILT, `signed out again: as built; got ${tab.now}`);
}));

test("TI8: the owner's Task Queues page has the brain's icon on a brain, and its own off one", async () => {
  const { mountBullBoard } = require('../src/manage/taskQueue/queue/bullBoardMount');
  const guard = (req, res, next) => (req.session && req.session.pubkey === OWNER ? next() : res.status(403).json({ error: 'no' }));
  const queue = { name: 'q', opts: {}, metaValues: { version: 'bullmq:5.0.0' }, client: Promise.resolve({}) };
  for (const [firmware, want] of [['v2', [BRAIN, BRAIN]], [null, ['static/favicon-32x32.png', 'static/images/logo.svg']]]) {
    await withServer(firmware, (app) => mountBullBoard(app, { queues: [queue], authMiddleware: guard }), async (ask) => {
      const { status, body } = await ask('/admin/queues/', OWNER);
      assert(status === 200 && show(icons(body)) === show(want), `${firmware}: ${show(want)}; got ${status} ${show(icons(body))}`);
      const refused = await ask('/admin/queues/', ADMIN);
      assert(refused.status === 403 && refused.body === '{"error":"no"}', `${firmware}: whoever is refused is told nothing; got ${refused.status} ${refused.body}`);
    });
  }
});

async function run() {
  console.log('\nbrain-home #10: the tab icon on a brain');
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
  console.log(`\nbrain-tab-icon: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
