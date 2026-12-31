'use strict';
/**
 * The browser's tab on a brain (stories brain-home #10 and #11, ADRs brain-home/0006 and 0007): the Tapestry mark and a
 * title without "Brainstorm" for everyone who asks a brain for a page, and nothing changed on an install that is not one.
 *
 * Plan:  engineering-team/stories/brain-home/11-the-tab-on-a-brain-for-everyone.test-plan.md (TI1-TI14)
 *
 * Stack-free. The server's half answers over HTTP on 127.0.0.1: some tests with stand-in sessions, and TI10, TI11 and TI14
 * with the real app in a child process (test/helpers/builtApp.js). The browser's half runs the real BrainModeProvider
 * through test/helpers/jsxRender.js. What a browser puts in its tab can't be judged here.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { jsxEnv } = require('./helpers/jsxRender');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');
const L = require('../src/lib/brainHome');
const { WORDS } = require('../src/lib/brainHomeWords');
const { isAlwaysOpen } = require('../src/lib/readAccess');
const { KEPT_PAGES } = require('../src/lib/brainOlderPages');
const { sendAppPage, sendOlderPage } = require('../src/middleware/appPage');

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
const TITLE = 'Your brain';
const MARK = '<meta name="tapestry-brain" content="yes" />';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
/** The address of each icon a page names, in order. */
const icons = (html) => [...html.matchAll(/<link\b[^>]*\brel="[^"]*\bicon\b[^"]*"[^>]*>/g)].map((m) => (m[0].match(/\bhref="([^"]*)"/) || [])[1]);

/** The page's title: what its head names, or null. */
const title = (html) => (html.split(/<\/head>/i)[0].match(/<title\b[^>]*>([^<]*)<\/title>/i) || [])[1] ?? null;
/** Every .html file below a folder of the repo, as paths from that folder. */
const htmlBelow = (rel) => fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile() && e.name.endsWith('.html')).map((e) => path.relative(path.join(ROOT, rel), path.join(e.parentPath || e.path, e.name))).sort();

/** Runs fn with an app of its own, set up by `mount`, for whoever the header X-Test-Key names. */
async function withServer(firmware, mount, fn, { owner = OWNER, admin = ADMIN, env = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tab-icon-'));
  const names = ['BRAINSTORM_CONF_PATH', 'TAPESTRY_SETTINGS_PATH', 'TAPESTRY_FIRMWARE', ...Object.keys(env)];
  const before = Object.fromEntries(names.map((k) => [k, process.env[k]]));
  const log = console.log;
  let server;
  try {
    fs.writeFileSync(path.join(dir, 'brainstorm.conf'), `export BRAINSTORM_OWNER_PUBKEY="${owner}"\nexport BRAINSTORM_ADMIN_PUBKEYS="${admin}"\n`);
    process.env.BRAINSTORM_CONF_PATH = path.join(dir, 'brainstorm.conf');
    process.env.TAPESTRY_SETTINGS_PATH = path.join(dir, 'settings.json');
    if (firmware === null) delete process.env.TAPESTRY_FIRMWARE; else process.env.TAPESTRY_FIRMWARE = firmware;
    Object.assign(process.env, env);
    console.log = () => {};
    const app = require('express')();
    app.use((req, res, next) => { const key = req.headers['x-test-key']; if (key) req.session = { authenticated: true, pubkey: key }; next(); });
    mount(app);
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    return await fn((p, key, more = {}) => new Promise((resolve, reject) => {
      http.request({ host: '127.0.0.1', port: server.address().port, path: p, headers: { Connection: 'close', ...(key ? { 'X-Test-Key': key } : {}), ...more } }, (res) => {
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

test("TI1: the brain's icon is the launch page's own picture, its title is Home's own words, and each is written once", () => {
  assert(L.BRAIN_ICON === BRAIN && WORDS.homeHeading === TITLE, `the icon and Home's heading; got ${show([L.BRAIN_ICON, WORDS.homeHeading])}`);
  const launch = decodeURIComponent(read('deploy/launcher/public/index.html').match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/)[1]);
  assert(read(`ui/public${BRAIN}`).trim() === launch.trim(), 'the file and the launch page hold the same drawing');
  assert(show(icons(read('ui/index.html'))) === show([BUILT]) && title(read('ui/index.html')) === 'Brainstorm Search', 'control: ui/index.html names the other icon and title');
  for (const f of ['src/lib/brainHome.js', 'src/middleware/appPage.js', 'src/app.js', 'src/manage/taskQueue/queue/bullBoardMount.js']) {
    assert(!read(f).includes(`'${TITLE}'`), `${f} takes the title from src/lib/brainHomeWords.js`);
    assert(f === 'src/lib/brainHome.js' || !read(f).includes('tapestry-mark-small'), `${f} takes the icon from src/lib/brainHome.js`);
  }
});

const ADDRESSES = ['/', '/settings', '/explorer/concepts', '/search', '/sign-in', '/sign-in?next=%2F', '/no-such-page'];
const appPage = (app) => app.get('*', (req, res) => sendAppPage(path.join(ROOT, 'ui/index.html'), req, res));

test("TI2: every caller's page of a brain has the brain's icon and title; the line is the owner's and the admins'; off a brain it is the file", async () => {
  const built = read('ui/index.html');
  const forEveryone = built.replace(BUILT, BRAIN).replace('<title>Brainstorm Search</title>', `<title>${TITLE}</title>`);
  const forTheTold = forEveryone.replace('<head>', `<head>\n    ${MARK}`);
  await withServer('v2', appPage, async (ask) => {
    for (const p of ADDRESSES) for (const key of [OWNER, ADMIN, STRANGER, undefined]) {
      const { status, headers, body } = await ask(p, key);
      const told = key === OWNER || key === ADMIN;
      assert(status === 200 && body === (told ? forTheTold : forEveryone), `${p} ${key}: the built page with the icon${told ? ', the title and the line' : ' and the title'}, and nothing else; got ${show([icons(body), title(body), body.includes(MARK)])}`);
      assert(headers['cache-control'] === 'private, no-cache', `${p} ${key}: kept by no shared cache; got ${headers['cache-control']}`);
    }
  });
  const file = (app) => app.get('*', (req, res) => res.sendFile(path.join(ROOT, 'ui/index.html')));
  for (const firmware of ['v1', null]) {
    const want = await withServer(firmware, file, (ask) => ask('/'));
    await withServer(firmware, appPage, async (ask) => {
      for (const p of ADDRESSES) for (const key of [OWNER, ADMIN, STRANGER, undefined]) assert(show(await ask(p, key)) === show(want), `${firmware} ${p} ${key}: the file, header for header`);
    });
  }
});

test("TI3: however a page names its icon, a brain's page names one, the brain's; a title loses the word Brainstorm, and any other stays", () => {
  for (const dress of [L.withBrainTab, L.withBrainMark]) {
    for (const given of [
      '<link rel="icon" type="image/svg+xml" href="/brainstorm.svg" />', '<link rel="shortcut icon" href="/control/img/brainstorm010.svg">', '<link href="/a.svg" rel="icon">',
      "<link rel='icon' href='/a.svg'>", '<LINK REL="ICON" HREF="/a.svg">', '<link rel="alternate icon" href="/a.png">\n<link rel="icon" href="/a.svg">', '',
    ]) {
      const got = dress(`<html><head>\n${given}\n<link rel="stylesheet" href="/icon.css"></head><body>rel="icon"</body></html>`);
      assert(show(icons(got)) === show([BRAIN]), `${given}: got ${show(icons(got))}`);
      assert(!/\/a\.|brainstorm/.test(got) && got.includes('<link rel="stylesheet" href="/icon.css">') && got.includes('<body>rel="icon"</body>'), `${given}: nothing else is touched; got ${got}`);
    }
    for (const [given, want] of [
      ['Brainstorm Search', TITLE], ['Brainstorm', TITLE], ['Brainstorm Customer Sign Up', TITLE], ['brainSToRm', TITLE], ['\n  Brainstorm\n', TITLE],
      ['Manage Administrators', 'Manage Administrators'], ['', ''],
      // Joined to something else at its start or its end, the word goes and the rest stays.
      ['Task Explorer - Brainstorm', 'Task Explorer'], ['Brainstorm - Profile Search', 'Profile Search'], ['Neo4j - Logs - brainstorm', 'Neo4j - Logs'], ['NIP-56 - Brainstorm', 'NIP-56'],
      // Whatever is left may not say it either, and an empty title is none.
      ['Brainstorm - Brainstorm', TITLE], ['Brainstorm - About Brainstorm', TITLE], ['Search - Brainstorm - Help', TITLE], ['Brainstorm - ', TITLE], ['Task-Brainstorm', TITLE],
    ]) {
      const got = dress(`<html><head><title>${given}</title></head><body><h1>Brainstorm</h1><svg><title>Brainstorm</title></svg></body></html>`);
      assert(title(got) === want, `${show(given)}: ${show(want)}; got ${show(title(got))}`);
      assert(got.endsWith('<body><h1>Brainstorm</h1><svg><title>Brainstorm</title></svg></body></html>'), `${show(given)}: the words in the page stay; got ${got}`);
    }
    const untitled = dress('<html><head></head><body><svg><title>Brainstorm</title></svg></body></html>');
    assert(untitled.endsWith('<svg><title>Brainstorm</title></svg></body></html>'), 'a picture in the page keeps its own title');
    assert(dress('<nav>Brainstorm</nav>') === null, 'a piece of a page, with no head, is not a page');
  }
  assert(!L.withBrainTab('<head></head>').includes('<meta') && L.withBrainMark('<head></head>').includes(MARK), 'only withBrainMark writes the line');
});

test("TI4: an older page a brain keeps has the brain's icon, the title and the line, and off a brain it is the file", async () => {
  const files = { 'index.html': OLDER('index.html'), 'manage-administrators.html': OLDER('manage/manage-administrators.html'), 'manage-administrator.html': OLDER('manage/manage-administrator.html'), 'task.html': OLDER('manage/task.html'), 'about.html': OLDER('about.html') };
  const titles = { 'index.html': TITLE, 'manage-administrators.html': 'Manage Administrators', 'manage-administrator.html': title(fs.readFileSync(files['manage-administrator.html'], 'utf8')), 'task.html': 'Task Details' };
  const mount = (app) => app.get('/legacy/:name', (req, res) => sendOlderPage(files[req.params.name], req, res));
  await withServer('v2', mount, async (ask) => {
    for (const f of Object.keys(titles)) for (const key of [OWNER, ADMIN]) {
      const { headers, body } = await ask(`/legacy/${f}`, key);
      assert(show(icons(body)) === show([BRAIN]) && title(body) === titles[f], `${f} ${key}: got ${show([icons(body), title(body)])}`);
      assert(body.includes(MARK), `${f} ${key}: has the line`);
      assert(headers['cache-control'] === 'private, no-cache', `${f} ${key}: got ${headers['cache-control']}`);
    }
  });
  const plain = await withServer(null, (app) => app.get('/legacy/:name', (req, res) => res.sendFile(files[req.params.name])), async (ask) => Object.fromEntries(await Promise.all(Object.keys(files).map(async (f) => [f, await ask(`/legacy/${f}`)]))));
  await withServer(null, mount, async (ask) => {
    for (const f of Object.keys(files)) for (const key of [OWNER, STRANGER, undefined]) assert(show(await ask(`/legacy/${f}`, key)) === show(plain[f]), `${f} ${key}: off a brain the file, header for header`);
  });
});

test('TI5: each older page the app links to is one a brain keeps, at that address, and src/app.js serves them through sendOlderPage', () => {
  const under = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? under(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const code = [...under(UI('')), path.join(ROOT, 'src/lib/brainAdvancedLinks.js')].filter((f) => /\.jsx?$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const linked = [...new Set([...code.matchAll(/\b(?:to: |href=\{?)['"`](\/legacy\/(?:[\w-]+\.html)?)/g)].map((m) => m[1]))].sort();
  assert(show(linked) === show(['/legacy/', '/legacy/manage-administrators.html', '/legacy/task.html']), `control: the app's links; got ${show(linked)}`);
  // The admin list opens the fourth, one admin's page.
  const own = [...KEPT_PAGES.values()].map(([address]) => address).filter((a) => a !== '/legacy/manage-administrator.html').sort();
  assert(show(linked) === show(own), `links lead to ${show(linked)}; the list holds ${show(own)}`);
  const serve = read('src/app.js').split('function serveHtmlFile(')[1].split('\n}\n')[0];
  assert((serve.match(/sendOlderPage\(file, req, res, done\)/g) || []).length === 1 && !/res\.sendFile/.test(serve), 'whichever folder a page is in');
});

// ── The browser's half ────────────────────────────────────────────────────────────────────────────────────────────────

const person = (classification) => ({ pubkey: OWNER, classification });
const answer = (on) => async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: { on, graph: 'ready' } }) });
const never = () => new Promise(() => {});

/** Mounts the real provider on a page with this icon and title, and hands over all that is written to either. */
async function inTab({ served = BRAIN, pageTitle = TITLE, kept = null, user = null, loading = false, fetchImpl = never }, fn) {
  const names = ['window', 'document', 'fetch'];
  const before = Object.fromEntries(names.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const store = new Map(kept ? [[KEPT, kept]] : []);
  const tab = { now: served, written: [], titles: [] };
  const link = { getAttribute: (n) => (n === 'href' ? tab.now : null), setAttribute: (n, v) => { if (n === 'href') { tab.now = v; tab.written.push(v); } } };
  const document = {
    get title() { return tab.titles.at(-1) ?? pageTitle; }, set title(v) { tab.titles.push(v); },
    querySelector: (q) => (/^link\[rel/.test(q) ? link : null), querySelectorAll: (q) => (/^link\[rel/.test(q) ? [link] : []), addEventListener() {}, removeEventListener() {},
  };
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

test('TI6: the browser writes neither the icon nor the title, whoever is there and whatever the install answers', async () => {
  for (const [what, given] of [
    ['owner, a brain', { user: person('owner'), fetchImpl: answer(true) }],
    ['admin, a brain', { user: person('admin'), fetchImpl: answer(true) }],
    ['owner, no answer yet', { user: person('owner') }],
    ['owner, no answer at all', { kept: 'yes', user: person('owner'), fetchImpl: async () => { throw new Error('down'); } }],
    ['nobody signed in', {}],
    ['nobody signed in, in a browser that kept a "yes"', { kept: 'yes' }],
    ['a "yes" kept, and who is asking not known yet', { kept: 'yes', loading: true }],
    ['signed in, neither owner nor admin', { user: person('guest'), fetchImpl: answer(true) }],
    ['owner, not a brain', { served: BUILT, pageTitle: 'Brainstorm Search', user: person('owner'), fetchImpl: answer(false) }],
    ['owner, an old "yes", not a brain any more', { served: BUILT, pageTitle: 'Brainstorm Search', kept: 'yes', user: person('owner'), fetchImpl: answer(false) }],
    ['nobody signed in, not a brain', { served: BUILT, pageTitle: 'Brainstorm Search' }],
  ]) {
    await inTab(given, ({ tab }) => { assert(show([tab.written, tab.titles]) === show([[], []]), `${what}: got ${show([tab.written, tab.titles])}`); });
  }
  const under = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? under(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const f of under(UI('')).filter((x) => /\.jsx?$/.test(x))) {
    const text = fs.readFileSync(f, 'utf8');
    assert(!/rel~?=\\?["'][^"']*\bicon\b/.test(text), `${path.relative(ROOT, f)} leaves the tab's icon to the page`);
    for (const [line] of text.matchAll(/document\.title\s*=.*/g)) assert(!/brainstorm/i.test(line), `${path.relative(ROOT, f)}: ${line}`);
  }
});

test('TI7: signing in and out without a page load leaves the tab as the server made it', () => inTab({ fetchImpl: answer(true) }, async ({ tab, draw }) => {
  for (const [what, user] of [['signed in', person('owner')], ['signed out', null], ['signed in as neither', person('guest')], ['signed out again', null]]) {
    await draw({ user });
    assert(tab.now === BRAIN && show([tab.written, tab.titles]) === show([[], []]), `${what}: got ${show(tab)}`);
  }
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

test('TI9: after a sign-in or a sign-out a kept copy is not taken for the other page, nor is one from before the update', async () => {
  const again = (r) => ({ 'If-None-Match': r.headers.etag, ...(r.headers['last-modified'] ? { 'If-Modified-Since': r.headers['last-modified'] } : {}) });
  const old = await withServer(null, appPage, (ask) => ask('/'));
  await withServer('v2', appPage, async (ask) => {
    const [stranger, guest, owner, admin] = [await ask('/'), await ask('/', STRANGER), await ask('/', OWNER), await ask('/', ADMIN)];
    assert(show(stranger) === show(guest) && show(owner) === show(admin), 'one page for those who are told and one for all others, header for header');
    assert(stranger.headers.etag && owner.headers.etag && new Set([old, stranger, owner].map((r) => r.headers.etag)).size === 3, 'each has a tag of its own');
    for (const [what, kept, key, status] of [['a sign-in', stranger, OWNER, 200], ['a sign-out', owner, undefined, 200], ['the update, signed out', old, undefined, 200], ['the update, signed in', old, OWNER, 200],
      ['no change, signed out', stranger, undefined, 304], ['no change, signed in', owner, OWNER, 304]]) {
      const r = await ask('/', key, again(kept));
      assert(r.status === status && (status === 304 || r.body === (key ? owner : stranger).body), `${what}: ${status}; got ${r.status}`);
    }
  });
});

const MOUNTS = ['', '/control', '/legacy'];
const FILES = htmlBelow('public');
const url = (p) => p.split('/').map(encodeURIComponent).join('/');
/** Each address a file of public/ has below the three folders, a folder's own address for its index.html included. */
const addressesOf = (f) => MOUNTS.flatMap((m) => [`${m}/${url(f)}`, ...(f.endsWith('/index.html') ? [`${m}/${url(f).slice(0, -'index.html'.length)}`] : [])]);

test('TI10: on a brain the older pages it keeps have the tab, every other page file is not found, and so are all of them to a visitor', async () => {
  const owner = makePerson();
  const app = await startBuiltApp({ readAccess: 'public', conf: [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`], env: { TAPESTRY_FIRMWARE: 'v2' } });
  try {
    const { cookie } = await app.signIn(owner);
    for (const f of FILES) for (const p of addressesOf(f)) {
      const visitor = await app.ask({ path: p });
      assert(visitor.status === 404 && visitor.text === 'Not found\n', `${p}: not a visitor's; got ${visitor.status}`);
      if (/^components\//.test(f)) continue;
      const got = await app.ask({ path: p, cookie });
      const kept = KEPT_PAGES.get(f);
      assert(kept ? got.status === 302 && got.headers.location === kept[0] : got.status === 404 && got.text === 'Not found\n', `${p}: ${kept ? `leads to ${kept[0]}` : 'not found'}; got ${got.status} ${got.headers.location}`);
    }
    for (const [address] of KEPT_PAGES.values()) {
      const { status, headers, text } = await app.ask({ path: address, cookie });
      assert(status === 200 && show(icons(text)) === show([BRAIN]) && !/brainstorm/i.test(title(text) || ''), `${address}: got ${status} ${show([icons(text), title(text)])}`);
      assert(headers['cache-control'] === 'private, no-cache' && headers.etag && !headers['last-modified'], `${address}: a tag of its own; got ${show(headers)}`);
    }
    for (const p of ['/pages/../../package.json', '/control/%2e%2e/package.json', '/pages/%00.html', '/pages/%zz.html']) assert(!(await app.ask({ path: p, cookie })).text.includes('"dependencies"'), `${p}: nothing outside the folder`);
    const head = await app.ask({ method: 'HEAD', path: '/legacy/', cookie });
    assert(head.status === 200 && head.text === '' && head.headers['cache-control'] === 'private, no-cache', `HEAD: the same headers and no body; got ${show(head.headers)}`);
    assert((await app.ask({ method: 'POST', path: '/legacy/', cookie })).status === 404, 'only a page asked for is answered');
    const docs = await app.ask({ path: '/docs/' });
    assert(show(icons(docs.text)) === show([BRAIN]) && title(docs.text) === 'Tapestry API Docs', `the API's documentation; got ${show([icons(docs.text), title(docs.text)])}`);
    const ico = await app.ask({ path: '/favicon.ico' });
    assert(ico.status === 302 && ico.headers.location === BRAIN, `/favicon.ico leads to the mark; got ${ico.status} ${ico.headers.location}`);
  } finally { await app.stop(); }
});

test('TI11: off a brain each of those addresses answers every caller with the file, by the headers a plain static folder gives it', async () => {
  const people = { owner: makePerson(), guest: makePerson() };
  const app = await startBuiltApp({ readAccess: 'public', conf: [`export BRAINSTORM_OWNER_PUBKEY="${people.owner.pubkey}"`] });
  const express = require('express');
  const plain = (a) => { for (const m of MOUNTS) a.use(m || '/', express.static(path.join(ROOT, 'public'))); };
  try {
    const cookies = [undefined, (await app.signIn(people.owner)).cookie, (await app.signIn(people.guest)).cookie];
    await withServer(null, plain, async (ask) => {
      for (const f of FILES) for (const p of addressesOf(f)) {
        const want = await ask(p);
        for (const cookie of cookies) {
          const got = await app.ask({ path: p, cookie });
          assert(got.status === want.status && got.text === want.body, `${p}: the file`);
          for (const h of ['content-type', 'cache-control', 'etag', 'last-modified', 'content-length', 'accept-ranges']) assert(got.headers[h] === want.headers[h], `${p}: ${h} is ${want.headers[h]}; got ${got.headers[h]}`);
        }
      }
    });
    for (const cookie of cookies) {
      const ico = await app.ask({ path: '/favicon.ico', cookie });
      assert(ico.status === 404 && ico.text === 'Not found\n', `/favicon.ico: missing, as before; got ${ico.status} ${show(ico.text)}`);
      const docs = await app.ask({ path: '/docs/', cookie });
      assert(show(icons(docs.text)) === show(['./favicon-32x32.png', './favicon-16x16.png']), `/docs/: its own icons; got ${show(icons(docs.text))}`);
    }
  } finally { await app.stop(); }
});

test('TI12: the signed-out page of a private brain can show its icon, and nothing else beside it is open', () => {
  assert(isAlwaysOpen('GET', BRAIN) && isAlwaysOpen('HEAD', BRAIN), `${BRAIN} is open`);
  assert(isAlwaysOpen('GET', BUILT), 'and so is the icon of an install that is not a brain');
  for (const p of ['/brand/', '/brand', '/brand/tapestry-logo.svg', '/brand/tapestry-logo-reversed.svg', '/brand/tapestry-mark-small-reversed.svg', '/brand/Tapestry-mark-small.svg', `${BRAIN}/`, '/favicon.ico']) assert(!isAlwaysOpen('GET', p), `${p} is not`);
  assert(!isAlwaysOpen('POST', BRAIN), 'nor is another method');
  assert(!/['"(]\/brand\//.test(read('ui/src/pages/SignIn.jsx')), 'control: the sign-in page itself asks for nothing in /brand/');
});

test('TI13: two brains with other names, owners and looks give a visitor the same page, byte for byte', async () => {
  const brains = [
    { owner: OWNER, admin: ADMIN, env: { DOMAIN_NAME: 'ada.brains.example' }, host: 'ada.brains.example', look: 'linen' },
    { owner: '44'.repeat(32), admin: '55'.repeat(32), env: { DOMAIN_NAME: 'grace.brains.example' }, host: 'grace.brains.example', look: 'kilim' },
  ];
  const pages = [];
  for (const b of brains) await withServer('v2', appPage, async (ask) => { pages.push(await ask('/sign-in', undefined, { Host: b.host, Cookie: `tapestry_look=${b.look}` })); }, b);
  assert(pages[0].status === 200 && show(pages[0]) === show(pages[1]), 'the same page and headers');
  assert(show([icons(pages[0].body), title(pages[0].body)]) === show([[BRAIN], TITLE]), `got ${show([icons(pages[0].body), title(pages[0].body)])}`);
  for (const b of brains) for (const word of [b.owner, b.admin, b.host, b.host.split('.')[0]]) assert(!pages[0].body.includes(word), `the page holds no ${word}`);
  assert(!pages[0].body.includes(MARK), 'and no line');
});

test('TI14: a private brain still refuses a visitor its older pages, its documentation and /favicon.ico', async () => {
  const app = await startBuiltApp({ readAccess: 'private', env: { TAPESTRY_FIRMWARE: 'v2' } });
  try {
    for (const p of ['/index.html', '/pages/about.html', '/control/pages/about.html', '/legacy/', '/legacy/about.html', '/kg/', '/docs/', '/favicon.ico', '/brand/tapestry-logo.svg']) {
      const r = await app.ask({ path: p, headers: { Accept: 'text/html' } });
      assert(r.status === 302 && r.text === '' && r.headers.location === `/sign-in?next=${encodeURIComponent(p)}`, `${p}: sent to the sign-in page; got ${r.status} ${r.headers.location}`);
    }
  } finally { await app.stop(); }
});

async function run() {
  console.log('\nbrain-home #10 and #11: the tab on a brain');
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
