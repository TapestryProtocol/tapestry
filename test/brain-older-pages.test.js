'use strict';
/**
 * The older pages on a brain (story brain-home #12, ADR brain-home/0008): a brain serves the older pages it links to, to
 * its owner and its admins, each at one address. Any other page file is not found.
 *
 * Plan:  engineering-team/stories/brain-home/12-the-older-pages-a-brain-keeps.test-plan.md (BO1-BO12)
 *
 * And how the three older profile pages write a profile (story brain-home #13, plan beside it, BO13-BO17).
 *
 * Stack-free. The real app over HTTP on 127.0.0.1 (test/helpers/builtApp.js), with real sign-ins. The pages' own scripts
 * run in node:vm with stand-in elements. How a page looks can't be judged here.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const NOT_FOUND = 'Not found\n';
const MARK = '<meta name="tapestry-brain" content="yes" />';
const HIDDEN = 'data-not-on-a-brain';
const PRIVATE_CACHE = 'private, no-cache';
const MOUNTS = ['', '/control', '/legacy'];

/** The pages a brain keeps, by their paths under public/, and the addresses that serve each. The first is its own. */
const KEPT = {
  'pages/index.html': ['/legacy/', '/legacy/index.html'],
  'pages/manage/manage-administrators.html': ['/legacy/manage-administrators.html'],
  'pages/manage/manage-administrator.html': ['/legacy/manage-administrator.html'],
  'pages/manage/task.html': ['/legacy/task.html'],
};
const MENUS = ['unauthenticated', 'guest', 'customer', 'owner', 'basic_content'].map((n) => `components/header/navbars/nav_${n}.html`).concat('components/header/navbars/nav2.html');
const HEADER = 'components/header/header.html';
const FOOTER = 'components/footer/footer.html';
const PIECES = [HEADER, FOOTER, ...MENUS];

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const page = (rel) => read(`public/${rel}`);
const url = (p) => p.split('/').map(encodeURIComponent).join('/');
const said = (r) => `${r.status} ${show(r.headers.location)} ${show(r.text.slice(0, 80))}`;
/** An answer as a caller sees it, without the time it was given. */
const whole = (r) => { const { date, ...headers } = r.headers; return show([r.status, headers, r.text]); };
const plain = (r) => r.status === 404 && r.text === NOT_FOUND && r.headers['content-type'] === 'text/plain; charset=utf-8' && r.headers['cache-control'] === PRIVATE_CACHE && !r.headers.location;

/** Every page file and piece of a page under public/. */
const FILES = fs.readdirSync(PUBLIC, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile() && e.name.endsWith('.html')).map((e) => path.relative(PUBLIC, path.join(e.parentPath || e.path, e.name))).sort();
const DROPPED = FILES.filter((f) => !KEPT[f] && !PIECES.includes(f));

/** The page a file's name alone leads to: the first of these folders that has it. */
const NAMED = new Map();
for (const folder of ['pages/customers', 'pages/manage', 'pages', '.']) {
  for (const f of FILES) if (path.dirname(f) === folder && !NAMED.has(path.basename(f))) NAMED.set(path.basename(f), f);
}
const APP_PAGE = fs.existsSync(path.join(ROOT, 'dist/index.html'));

/** Each address of a file: below the three folders, by its name, and by its folder when it is an index.html. */
function addressesOf(f) {
  const at = MOUNTS.map((m) => `${m}/${url(f)}`);
  if (f.endsWith('/index.html')) for (const m of MOUNTS) at.push(`${m}/${url(path.dirname(f))}/`, `${m}/${url(path.dirname(f))}`);
  const name = path.basename(f);
  if (NAMED.get(name) === f) {
    at.push(`/legacy/${url(name)}`);
    if (name === 'index.html') at.push('/legacy/', '/legacy');
    if (name !== 'index.html' || !APP_PAGE) at.push(`/${url(name)}`);
  }
  return at;
}

/** Other spellings of addresses that lead to a file under the folders or by its name. */
function spellingsOf(f) {
  const [dir, name] = [url(path.dirname(f)), url(path.basename(f))];
  const first = encodeURIComponent(`%${f.charCodeAt(0).toString(16)}`).replace(/^%25/, '%') + url(f).slice(1);
  const at = [
    `/${first}`, `/${dir}//${name}`, `//${dir}/${name}`, `/${dir}/./${name}`, `/${dir}/none/../${name}`, `/${encodeURIComponent(f)}`,
    `/CONTROL/${dir}/${name}`, `/Legacy/${dir}/${name}`, `/control//${dir}/${name}`, `/legacy/${encodeURIComponent(f)}`,
    `/control/../${dir}/${name}`, `/legacy/%2e%2e/${dir}/${name}`, `/none/..%2F${dir}/${name}`,
  ];
  if (NAMED.get(path.basename(f)) === f) at.push(`/LEGACY/${name}`, `/legacy/${name}/`, `/legacy/${name.replace(/html$/, 'HTML')}`);
  return at;
}

const people = { owner: makePerson(), admin: makePerson(), guest: makePerson() };
const CONF = [`export BRAINSTORM_OWNER_PUBKEY="${people.owner.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${people.admin.pubkey}"`];

/** Runs fn with the app and each kind of caller, as what a request of theirs adds. */
async function withApp({ firmware = 'v2', readAccess = 'public' }, fn) {
  const app = await startBuiltApp({ readAccess, conf: CONF, env: firmware ? { TAPESTRY_FIRMWARE: firmware } : {} });
  try {
    const callers = { visitor: {}, local: { direct: true } };
    for (const who of Object.keys(people)) callers[who] = { cookie: (await app.signIn(people[who])).cookie };
    return await fn(app, callers);
  } finally { await app.stop(); }
}

// ── What is kept ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('BO1: the list holds the four pages by their paths, each with its address, and the pieces their scripts ask for', () => {
  const { KEPT_PAGES, KEPT_PIECES } = require('../src/lib/brainOlderPages');
  assert(show([...KEPT_PAGES]) === show(Object.entries(KEPT)), `the pages; got ${show([...KEPT_PAGES])}`);
  assert(show([...KEPT_PIECES.keys()].sort()) === show([...PIECES].sort()), `the pieces; got ${show([...KEPT_PIECES.keys()])}`);
  for (const f of [...Object.keys(KEPT), ...PIECES]) assert(FILES.includes(f), `${f} is a file`);
  assert(DROPPED.length > 60 && DROPPED.includes('kg/index.html') && DROPPED.includes('pages/about.html'), `control: many others; got ${DROPPED.length}`);
  // The scripts' code without its comments. The information menu is the About pages' alone.
  const scripts = ['public/components/header/header.js', 'public/components/footer/footer.js', ...Object.keys(KEPT).map((f) => `public/${f}`)]
    .map((f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('\n');
  const asked = [...new Set([...scripts.matchAll(/['"`](?:\/control)?\/(components\/[^'"`]+\.html)['"`]/g)].map((m) => m[1]))].filter((f) => !f.endsWith('nav_info.html'));
  assert(show(asked.sort()) === show([...PIECES].sort()), `the scripts ask for ${show(asked)}`);
});

// ── Who gets them ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('BO2: the older pages of a brain are for its owner and its admins', () => {
  const { getsOlderPages } = require('../src/middleware/appPage');
  const before = process.env.BRAINSTORM_CONF_PATH;
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'brain-older-'));
  const log = console.log;
  try {
    console.log = () => {};
    fs.writeFileSync(path.join(dir, 'brainstorm.conf'), `${CONF.join('\n')}\n`);
    process.env.BRAINSTORM_CONF_PATH = path.join(dir, 'brainstorm.conf');
    const as = (pubkey, authenticated = true) => ({ session: { authenticated, pubkey } });
    assert(getsOlderPages(as(people.owner.pubkey)) === true, 'the owner');
    assert(getsOlderPages(as(people.admin.pubkey)) === true, 'an admin');
    for (const [who, req] of [['someone else signed in', as(people.guest.pubkey)], ['nobody', {}], ['a local caller', { localTrusted: true }], ['a sign-in not finished', as(people.owner.pubkey, false)]]) assert(getsOlderPages(req) === false, who);
  } finally {
    console.log = log;
    if (before === undefined) delete process.env.BRAINSTORM_CONF_PATH; else process.env.BRAINSTORM_CONF_PATH = before;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('BO3: a kept page answers the owner and an admin at its own address, and every other address of it leads there with the query', () => withApp({}, async (app, callers) => {
  for (const [f, own] of Object.entries(KEPT)) for (const who of ['owner', 'admin']) {
    for (const p of [...own, ...own.map((a) => `${a}?a=1&b=%2F`)]) {
      const r = await app.ask({ path: p, ...callers[who] });
      assert(r.status === 200 && r.text.includes(MARK) && r.text.split('</head>')[1] === page(f).split('</head>')[1], `${who}, ${p}: the page of ${f}; got ${said(r)}`);
      assert(r.headers['cache-control'] === PRIVATE_CACHE, `${who}, ${p}: got ${r.headers['cache-control']}`);
    }
    for (const p of [...addressesOf(f), ...spellingsOf(f)].filter((a) => !own.includes(a))) for (const query of ['', '?a=1&b=%2F&to=//x.example']) {
      const r = await app.ask({ path: p + query, ...callers[who] });
      assert(r.status === 302 && r.headers.location === own[0] + query && r.headers['cache-control'] === PRIVATE_CACHE, `${who}, ${p}${query}: leads to ${own[0]}; got ${said(r)} ${r.headers['cache-control']}`);
    }
  }
}));

test('BO4: to anyone else a kept page, a piece, a dropped page and a name that is no file are one plain answer, at every address', () => withApp({}, async (app, callers) => {
  for (const who of ['visitor', 'local', 'guest']) {
    const want = await app.ask({ path: '/legacy/about.html', ...callers[who] });
    assert(plain(want), `${who}: the plain answer, for no shared cache; got ${whole(want)}`);
    for (const p of ['/legacy/no-such-page.html', '/no-such-page.html']) {
      const r = await app.ask({ path: p, ...callers[who] });
      assert(whole(r) === whole(want), `${who}, ${p}: got ${whole(r)}`);
    }
    for (const f of [...Object.keys(KEPT), ...PIECES]) for (const p of [...addressesOf(f), ...spellingsOf(f)]) {
      const r = await app.ask({ path: `${p}?a=1`, ...callers[who] });
      assert(whole(r) === whole(want), `${who}, ${p}: got ${whole(r)}`);
    }
  }
}));

test('BO5: every other page file is not found, at each of its addresses and spellings, for every caller', () => withApp({}, async (app, callers) => {
  for (const f of DROPPED) for (const who of Object.keys(callers)) {
    const at = who === 'owner' || who === 'visitor' ? [...addressesOf(f), ...spellingsOf(f)] : addressesOf(f);
    for (const p of at) {
      const r = await app.ask({ path: p, ...callers[who] });
      assert(plain(r), `${who}, ${p}: got ${said(r)}`);
    }
  }
  const head = await app.ask({ method: 'HEAD', path: '/pages/about.html' });
  assert(head.status === 404 && head.text === '', `HEAD: got ${said(head)}`);
  for (const p of ['/css/common.css', '/control/css/common.css', '/legacy/components/header/header.js', '/img/brainstorm010.svg']) assert((await app.ask({ path: p })).status === 200, `${p}: the other files are served`);
}));

test("BO6: a session that can't be read gets no older page, and a private brain sends a visitor to its sign-in page", async () => {
  await withApp({}, async (app, callers) => {
    await app.failNextRead('stopped');
    const r = await app.ask({ path: '/pages/manage/task.html', ...callers.owner });
    assert(plain(r), `got ${said(r)}`);
    // Below the static folders the app loads the session for every address alike, and says that it couldn't.
    for (const p of ['/legacy/task.html', '/legacy/', '/legacy/about.html']) {
      await app.failNextRead('stopped');
      const own = await app.ask({ path: p, ...callers.owner });
      assert(own.status === 500 && !own.text.includes(MARK) && !own.text.includes('footer.js'), `${p}: the app's own answer and no page; got ${said(own)}`);
    }
  });
  await withApp({ readAccess: 'private' }, async (app, callers) => {
    for (const p of ['/legacy/', '/pages/manage/task.html', '/legacy/about.html']) {
      const r = await app.ask({ path: p, headers: { Accept: 'text/html' } });
      assert(r.status === 302 && r.headers.location === `/sign-in?next=${encodeURIComponent(p)}`, `${p}: got ${said(r)}`);
    }
    assert((await app.ask({ path: '/legacy/', ...callers.owner })).status === 200 && plain(await app.ask({ path: '/legacy/about.html', ...callers.owner })), 'the owner gets the same as on a public one');
    assert(plain(await app.ask({ path: '/legacy/', ...callers.local })), 'a local caller with no session is not the owner');
  });
});

// ── The menu, the footer and the links ────────────────────────────────────────────────────────────────────────────────

/** Each link of some markup: its address, its label, and its whole tag. */
const links = (html) => [...html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ to: m[1], label: m[2].trim(), all: m[0] }));

test("BO7: on a brain every menu is the one of the owner's links that lead to kept pages, and the footer has no link to a dropped one", () => withApp({}, async (app, callers) => {
  const want = links(page('components/header/navbars/nav_owner.html')).filter((l) => KEPT[NAMED.get(l.to.slice(1))]);
  assert(want.length === 1 && want[0].label === 'Manage Admins', `control: ${show(want)}`);
  for (const who of ['owner', 'admin']) {
    const menus = [];
    for (const f of MENUS) for (const m of MOUNTS) {
      const r = await app.ask({ path: `${m}/${f}`, ...callers[who] });
      assert(r.status === 200 && /^text\/html/.test(r.headers['content-type']) && r.headers['cache-control'] === PRIVATE_CACHE, `${who}, ${m}/${f}: got ${said(r)}`);
      menus.push(r.text);
    }
    assert(new Set(menus).size === 1, `${who}: one menu`);
    assert(show(links(menus[0]).map((l) => l.all)) === show(want.map((l) => l.all)), `${who}: got ${show(links(menus[0]))}`);
    const frame = (html) => html.replace(/<a\b[\s\S]*<\/a>/, '').replace(/\s+/g, ' ').trim();
    assert(frame(menus[0]) === frame(page('components/header/navbars/nav_owner.html')), `${who}: in the same frame; got ${frame(menus[0])}`);
    const header = await app.ask({ path: `/control/${HEADER}`, ...callers[who] });
    assert(header.status === 200 && header.text === page(HEADER), `${who}: the header is the file`);
    const footer = await app.ask({ path: `/${FOOTER}`, ...callers[who] });
    const withoutDropped = page(FOOTER).replace(/\s*<div class="footer-item">\s*<a href="\/about[^"]*\.html"[^>]*>[^<]*<\/a>\s*<\/div>/g, '');
    assert(footer.status === 200 && footer.text === withoutDropped && links(withoutDropped).every((l) => /^https:/.test(l.to)), `${who}: got ${footer.text}`);
  }
}));

test('BO8: on a brain each link of a kept page that the owner or an admin can see leads somewhere or is hidden, and off one nothing is', async () => {
  // Blocks of the dashboard for a visitor, a customer and someone who signs up. Neither the owner nor an admin sees them.
  const others = ['unauthenticatedStatus', 'customerStatus', 'guestStatus', 'successMessage'];
  const own = page('pages/index.html');
  assert(others.every((id) => own.includes(`id="${id}"`)), 'control: the blocks are there');
  const start = own.indexOf('id="ownerStatus"');
  const seen = { 'pages/index.html': own.slice(start, own.indexOf('id="customerStatus"')) };
  for (const f of Object.keys(KEPT)) for (const { to, all } of links(seen[f] || page(f).split('<script>')[0])) {
    const file = /^\/([\w-]+\.html)/.test(to) ? NAMED.get(to.slice(1)) : null;
    if (file) assert(all.includes(HIDDEN) === !KEPT[file], `${f}: ${all}`);
    else assert(!all.includes(HIDDEN), `${f}: ${all}`);
  }
  const rule = `<style>[${HIDDEN}] { display: none !important; }</style>`;
  await withApp({}, async (app, callers) => {
    for (const [p] of Object.values(KEPT)) {
      const { text } = await app.ask({ path: p, ...callers.owner });
      assert(text.split('</head>')[0].split(rule).length === 2, `${p}: the rule, once, in the head`);
    }
    const app1 = await app.ask({ path: '/', ...callers.owner });
    assert(!app1.text.includes(HIDDEN), "the app's own page has no such rule");
  });
  await withApp({ firmware: null }, async (app, callers) => {
    for (const [f, [p]] of Object.entries(KEPT)) for (const who of Object.keys(callers)) {
      const r = await app.ask({ path: p, ...callers[who] });
      assert(r.status === 200 && r.text === page(f), `${who}, ${p}: the file; got ${said(r)}`);
    }
  });
});

test("BO9: the app's menus offer the older dashboard on a brain to its owner and admins alone, and elsewhere to everyone", async () => {
  const { destinationLinksFor } = await import(pathToFileURL(path.join(ROOT, 'ui/src/config/avatarMenuLinks.js')).href);
  const offers = (who, options) => destinationLinksFor(who, options).some((l) => l.to === '/legacy/');
  for (const who of ['owner', 'admin']) for (const firmware of ['v1', 'v2', null]) assert(offers(who, { firmware }) && offers(who, { firmware, onBrain: true, showAdvanced: true }), `${who}, ${firmware}`);
  for (const who of ['customer', 'guest', 'unauthenticated', null]) {
    assert(!offers(who, { firmware: 'v2' }), `${who}, on a brain`);
    for (const firmware of ['v1', null, undefined]) assert(offers(who, { firmware }), `${who}, ${firmware}`);
    const rest = (o) => show(destinationLinksFor(who, o).map((l) => l.key).filter((k) => k !== 'legacy-dashboard'));
    assert(rest({ firmware: 'v2' }) === rest({ firmware: 'v1' }), `${who}: the other entries stay`);
  }
  for (const f of ['components/Header.jsx', 'components/BrainstormUserMenu.jsx', 'pages/BrainstormSearch.jsx']) {
    const calls = [...read(`ui/src/${f}`).matchAll(/destinationLinksFor\(([^)]*)\)/g)].map((m) => m[1]);
    assert(calls.length === 1 && /\bfirmware\b/.test(calls[0]), `${f} passes the firmware; got ${show(calls)}`);
  }
});

// ── How the pages write a name ────────────────────────────────────────────────────────────────────────────────────────

const VALUE = `Ann <i>B</i> "C" 'D' & $& E`;
const TEXT = 'Ann &lt;i&gt;B&lt;/i&gt; &quot;C&quot; &#039;D&#039; &amp; $&amp; E';

const escaped = (v) => (v instanceof Element ? v.html : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'));

/** An element as far as the pages use one. `html` is it as markup: its text and its attributes escaped, its innerHTML as given. */
class Element {
  constructor(tag) { Object.assign(this, { tag, style: {}, dataset: {}, held: [], listeners: {}, classList: { add() {}, remove() {}, contains: () => false } }); }
  append(...more) { this.held.push(...more); }
  appendChild(one) { this.held.push(one); return one; }
  replaceChildren(...all) { this.held = all; }
  set textContent(v) { this.held = [v]; }
  get textContent() { return this.held.map((h) => (h instanceof Element ? h.textContent : String(h))).join(''); }
  set innerHTML(v) { this.held = v === '' ? [] : [{ html: String(v) }]; }
  get inner() { return this.held.map((h) => (h && h.html !== undefined ? h.html : escaped(h))).join(''); }
  get html() {
    const named = { class: this.className, id: this.id, href: this.href, title: this.title, ...Object.fromEntries(Object.entries(this.dataset).map(([k, v]) => [`data-${k}`, v])) };
    return `<${this.tag}${Object.entries(named).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${escaped(v)}"`).join('')}>${this.inner}</${this.tag}>`;
  }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  all() { return this.held.flatMap((h) => (h instanceof Element ? [h, ...h.all()] : [])); }
  setAttribute() {}
  querySelector() { return new Element('i'); }
  remove() {}
}

/** Runs a page's own script with stand-in elements, and hands over its functions, its values and its elements. `given` is there before it runs. */
function runPage(file, { search = '', fetch = () => new Promise(() => {}), given: before = {} } = {}) {
  const made = new Map();
  const body = new Element('body');
  const getElementById = (id) => {
    const drawn = body.all().find((e) => e.id === id);
    if (drawn) return drawn;
    if (!made.has(id)) made.set(id, new Element('div'));
    return made.get(id);
  };
  const document = { body, getElementById, head: new Element('head'), createElement: (tag) => new Element(tag), createTextNode: (t) => t, querySelector: () => new Element('i'), querySelectorAll: () => [], addEventListener() {} };
  const window = { location: { search, href: `http://brain.example/legacy/${path.basename(file)}${search}`, pathname: `/legacy/${path.basename(file)}` } };
  const context = vm.createContext({ document, window, URLSearchParams, URL, fetch, localStorage: { getItem: () => null, setItem() {} }, alert() {}, confirm: () => true, console: { log() {}, error() {} }, setTimeout: () => 0 });
  // As in a browser, an element of the page with an id is a value of that name.
  for (const [, id] of page(file).matchAll(/ id="([A-Za-z]\w*)"/g)) if (!(id in context)) context[id] = getElementById(id);
  Object.assign(context, before);
  vm.runInContext([...page(file).matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n'), context);
  return { run: (code, given = {}) => { Object.assign(context, given); return vm.runInContext(code, context); }, element: getElementById, body };
}

/** The value stands in the markup as text, this many times or more, and nowhere as itself. */
function writtenAsText(what, html, times = 1) {
  assert(!/<i>|"C"|'D'/.test(html), `${what}: the value is text everywhere; got ${html}`);
  assert(html.split(TEXT).length - 1 >= times, `${what}: it is there ${times} times; got ${html.split(TEXT).length - 1} in ${html}`);
}

test("BO10: the task page writes the values it shows as text, and its Run Task button takes the task's name from the page", async () => {
  const p = runPage('pages/manage/task.html', { search: `?taskName=${encodeURIComponent(VALUE)}` });
  const event = { eventType: VALUE, taskName: VALUE, pid: VALUE, sessionId: VALUE, source: VALUE, target: VALUE, timestamp: '2026-01-01T00:00:00Z' };
  const session = { status: VALUE, pid: VALUE, sessionId: VALUE, startTime: null, phases: [{ phase: VALUE, step: VALUE, description: VALUE, timestamp: event.timestamp }], errors: [], events: [event, { ...event, metadata: { description: VALUE } }, { ...event, metadata: VALUE }] };
  const row = p.run('createSessionElement(session, 0)', { session });
  writtenAsText('a session', row.html, 30);
  const held = (cls, holder = row) => holder.all().filter((e) => e.className === cls).map((e) => e.inner);
  assert(show(held('metadata-content')) === show([escaped(JSON.stringify({ description: VALUE }, null, 2)), TEXT]), `the metadata; got ${show(held('metadata-content'))}`);
  assert(held('raw-data').length === 3 && held('raw-data').every((h, i) => h.includes(escaped(JSON.stringify(session.events[i], null, 2)))), `the whole event; got ${show(held('raw-data'))}`);

  const list = runPage('pages/manage/task.html', { search: `?taskName=${encodeURIComponent(VALUE)}`, fetch: async () => ({ ok: true, json: async () => ({ customers: [{ pubkey: VALUE, name: VALUE, customerName: VALUE }] }) }) });
  await list.run('taskName = getTaskNameFromURL(); taskData = { scope: "customer" }; handleRunTask()');
  writtenAsText('the choice of a customer', list.body.html, 5);
  const ran = [];
  list.run('runTaskWithCustomer = (name) => ran.push(name)', { ran });
  list.element('run-with-customer-btn').listeners.click({});
  assert(show(ran) === show([VALUE]), `the button runs the page's own task; got ${show(ran)}`);

  const calls = [];
  const runner = runPage('pages/manage/task.html', { fetch: async (at) => { calls.push(at); return { json: async () => ({ success: true }) }; } });
  await runner.run('executeTask(name, { pubkey: name, customerName: name })', { name: VALUE });
  const [run] = calls.filter((at) => at.startsWith('/api/run-task'));
  assert(run === `/api/run-task?taskName=${encodeURIComponent(VALUE)}&pubkey=${encodeURIComponent(VALUE)}&customerName=${encodeURIComponent(VALUE)}`, `what is asked for; got ${run}`);

  p.run('showExecutionModal(name, { customerName: name, pubkey: "a".repeat(64) }); updateExecutionModal({ success: true, message: name }); displayError(name)', { name: VALUE });
  writtenAsText('a run and its result', p.body.html, 4);
  writtenAsText('an error', p.element('error-container').html);
});

test("BO11: the admin pages write a profile's values as text, and the Remove button takes the admin's name from the page", () => {
  const PICTURE = 'https://ann.example/ann.png?size="big"&of=<ann>';
  const list = runPage('pages/manage/manage-administrators.html');
  list.run('renderAdmins([{ pubkey: name, npub: "", name, nip05: name, picture }])', { name: VALUE, picture: PICTURE });
  const { inner } = list.element('adminList');
  writtenAsText('the list', inner, 3);
  assert(inner.includes(`<button class="admin-remove-btn" data-pubkey="${TEXT}" data-name="${TEXT}" onclick="removeAdmin(this.dataset.pubkey, this.dataset.name)">Remove</button>`), `the button; got ${inner}`);
  assert(inner.includes(`<a href="/legacy/manage-administrator.html?pubkey=${escaped(encodeURIComponent(VALUE))}" `), `the link to the admin's page; got ${inner}`);
  assert(inner.includes(`<img src="${escaped(PICTURE)}" class="admin-avatar"`), `the picture; got ${inner}`);
  const one = runPage('pages/manage/manage-administrator.html');
  one.run('renderProfile("a".repeat(64), { name, npub: name, lud16: name, website: "https://ann.example/?q=" + name, picture })', { name: VALUE, picture: PICTURE });
  writtenAsText('the fields', one.element('profileFields').inner, 4);
  const avatar = one.element('avatarContainer').inner;
  assert(avatar.startsWith(`<img src="${escaped(PICTURE)}" class="admin-profile-avatar"`), `the picture; got ${avatar}`);
  const shown = one.element('profileLinks').inner;
  assert(shown.includes(`<a href="${escaped(`https://njump.me/${encodeURIComponent(VALUE)}`)}" `), `the link to njump.me; got ${shown}`);
  assert(/<a href="\/profile\.html\?pubkey=a+" class="admin-link-item"[^>]* data-not-on-a-brain>👤 Legacy Profile Page<\/a>/.test(shown) && shown.split(HIDDEN).length === 2, `the one link to a page a brain doesn't keep is marked; got ${shown}`);
  for (const [website, link] of [['https://ann.example', true], ['ann.example', true], ['mailto:ann@ann.example', false]]) {
    one.run('renderProfile("a".repeat(64), { name: "Ann", website })', { website });
    const got = one.element('profileFields').inner;
    assert(got.includes(`>${website}<`) && got.includes(`<a href="${website}" target="_blank">`) === link, `${website}: ${link ? 'a link' : 'text'}; got ${got}`);
  }
});

test('BO12: the dashboard and the analysis page write names as text, and a value in a link is encoded', async () => {
  const own = runPage('pages/index.html');
  const SHORT = `<i>"C"'D'`;
  const customer = { customerName: VALUE, customerId: VALUE, status: VALUE, relayPubkey: SHORT, pubkey: SHORT };
  own.run('showExistingCustomerDetails(customer); showNewCustomerDetails(customer)', { customer });
  writtenAsText('a customer', own.element('existingCustomerDetails').inner, 2);
  writtenAsText('a new customer', own.element('newCustomerDetails').inner, 3);
  const nip85Data = { customer: { hasRelayKeys: true, relayKeys: { pubkey: SHORT } }, kind10040: { matchDetails: { message: VALUE }, relayPubkey: SHORT }, kind30382: { count: 1200 } };
  own.run('showRelayKeyMismatch(nip85Data, "a"); showNewKind10040Needed(nip85Data, "a"); showCompleteNip85Status(nip85Data)', { nip85Data });
  writtenAsText('a mismatch', own.element('nip85MismatchDetails').inner);
  writtenAsText('a relay key', own.element('nip85NewDetails').inner, 0);
  assert(own.element('nip85NewDetails').inner.includes(`${escaped(SHORT)}...`), 'which is shown');
  const signer = runPage('pages/index.html', { fetch: async () => ({ ok: true, json: async () => ({ success: true, data: { unsignedEvent: {} } }) }) });
  await signer.run('window.nostr = { signEvent: async () => ({ id: name }) }; handleCreateAndPublishKind10040("a")', { name: VALUE });
  writtenAsText('the event published', signer.element('kind10040Published').inner);

  const [ann, bob] = [`${VALUE}${'a'.repeat(32)}`, 'b'.repeat(64)];
  const asked = [];
  const analysis = runPage('pages/grapevine-analysis.html', { search: `?observer=${encodeURIComponent(ann)}&observee=${bob}&interactionType=frens`, fetch: (at) => { asked.push(at); return new Promise(() => {}); } });
  assert(asked[0] === `/api/get-kind0?pubkey=${encodeURIComponent(ann)}`, `the profile asked for; got ${asked[0]}`);
  const head = (profiles) => { analysis.run(`Object.assign(profileCache, profiles); setHeaderFromMeta({ title: 'Frens', description: 'By {{observer}} and {{observee}}, not {{observer}}.' })`, { profiles }); return analysis.element('interactionTypeHeader'); };
  const link = (key, name) => `<a href="${escaped(`profile.html?pubkey=${encodeURIComponent(key)}`)}">${escaped(name)}</a>`;
  const want = (a, b) => `<div class="analysis-title">Frens</div><div class="analysis-description">By ${link(ann, a)} and ${link(bob, b)}, not ${link(ann, a)}.</div>`;
  for (const [profiles, a, b] of [[{}, ann, bob], [{ [ann]: { display_name: VALUE, name: 'Ann' }, [bob]: { name: VALUE } }, VALUE, VALUE]]) {
    const got = head(profiles).inner;
    assert(got === want(a, b), `got ${got}; want ${want(a, b)}`);
  }
  analysis.run('allProfiles = [{ pubkey: name, hops: 1, influence: 0.5 }]; renderTable()', { name: ann });
  const row = analysis.element('grapevineProfilesTableBody').inner;
  writtenAsText('a row', row, 1);
  assert(row.includes(`href="${escaped(`https://njump.me/p/${encodeURIComponent(ann)}`)}"`), `the row's link; got ${row}`);
});

// ── How the profile pages write a profile ─────────────────────────────────────────────────────────────────────────────

const PROFILE_PAGES = ['profile', 'profile_deprecated', 'profile_backupBeforeObserverSelector'].map((n) => `pages/${n}.html`);
const KEY = 'a'.repeat(64);

/** Runs a profile page at an address, for the page's usual observer. */
const profilePage = (file, search = `?pubkey=${KEY}`, more = {}) => runPage(file, { search, given: { currentObserverPubkey: 'owner' }, ...more });
/** Shows a profile, with its event, on a page. */
const showProfile = (p, content, event = {}) => { p.run('displayKind0Data(event)', { event: { ...event, content: JSON.stringify(content) } }); return p; };
/** The rows of the profile's table: each one's label, and the cell of its value. */
const fieldsOf = (p) => new Map(p.element('metadataTable').all().filter((e) => e.tag === 'tr').map((row) => { const [label, value] = row.all().filter((e) => e.tag === 'td'); return [label.inner.replace(/\s+/g, ' ').trim(), value]; }));
/** What an element holds, in order: its text, and each link as its address and its text. */
const parts = (el) => el.held.filter((h) => h !== '').map((h) => (h instanceof Element ? { tag: h.tag, to: h.href, text: h.inner } : h));

test('BO13: the profile pages write each field of a profile as text, and link the website and the event', () => {
  const LINK = '<a href="https://ann.example">Ann</a>';
  for (const file of PROFILE_PAGES) {
    const p = showProfile(profilePage(file), { name: VALUE, display_name: VALUE, nip05: VALUE, lud16: VALUE, website: `ann.example/${VALUE}`, motto: LINK, [VALUE]: VALUE }, { id: VALUE, created_at: 1767225600 });
    const fields = fieldsOf(p);
    assert(show([...fields.keys()]) === show(['Name', 'Display name', 'Nip05', 'Lud16', 'Website', 'Motto', 'Ann &lt;i&gt; B&lt;/i&gt; &quot; C&quot; &#039; D&#039; &amp; $&amp; E', 'Profile Updated', 'Event I D']), `${file}: the labels; got ${show([...fields.keys()])}`);
    for (const label of ['Name', 'Display name', 'Nip05', 'Lud16']) assert(show(parts(fields.get(label))) === show([VALUE]), `${file}, ${label}: its text; got ${fields.get(label).inner}`);
    assert(show(parts(fields.get('Motto'))) === show([LINK]), `${file}: a field whose text begins with <a is that text; got ${show(parts(fields.get('Motto')))}`);
    assert(show(parts(fields.get('Website'))) === show([{ tag: 'a', to: `https://ann.example/${VALUE}`, text: `ann.example/${TEXT}` }]), `${file}: the website; got ${fields.get('Website').inner}`);
    const [event] = fields.get('Event I D').held;
    assert(event instanceof Element && event.tag === 'a' && event.href === `https://njump.me/${encodeURIComponent(VALUE)}` && event.inner === TEXT, `${file}: the link to the event; got ${fields.get('Event I D').inner}`);
    assert(event.target === '_blank' && event.rel === 'noopener', `${file}: it opens in a new tab; got ${event.target} ${event.rel}`);
    for (const [id, want] of [['displayName', TEXT], ['username', TEXT], ['nip05', `✓ ${TEXT}`]]) assert(p.element(id).inner === want, `${file}, ${id}: got ${p.element(id).inner}`);
    p.run('showError(name)', { name: VALUE });
    assert(p.element('errorMessage').inner === TEXT, `${file}: an error; got ${p.element('errorMessage').inner}`);
  }
});

test("BO14: the profile pages write the about text as text, with a link where it holds a web address", () => {
  const [one, two] = ['https://ann.example/?a=1&b=2', 'http://ann.example/"x"<i>'];
  const link = (at) => ({ tag: 'a', to: at, text: escaped(at) });
  const cases = [
    [VALUE, [VALUE]],
    [`${VALUE}\nSee ${one} and\n${two} too.`, [`${VALUE}\nSee `, link(one), ' and\n', link(two), ' too.']],
    [one, [link(one)]],
    ['ann.example, mailto:ann@ann.example, ftp://ann.example', ['ann.example, mailto:ann@ann.example, ftp://ann.example']],
    [42, ['42']],
  ];
  for (const file of PROFILE_PAGES) for (const [about, want] of cases) {
    const el = showProfile(profilePage(file), { about }).element('aboutText');
    assert(show(parts(el)) === show(want), `${file}: got ${show(parts(el))}; want ${show(want)}`);
    for (const a of el.all()) assert(a.target === '_blank' && a.rel === 'noopener noreferrer', `${file}: a link opens in a new tab; got ${a.target} ${a.rel}`);
  }
});

test('BO15: the profile pages write the counts and the reports as text, and link each count to its list', () => {
  const nip56 = { totals: { nip56TotalGrapeRankScore: 1.5, nip56TotalVerifiedReportCount: VALUE, nip56TotalReportCount: null }, byReportType: { [VALUE]: { grapeRankScore: null, verifiedReportCount: VALUE, reportCount: VALUE }, spam: { grapeRankScore: 0.25, verifiedReportCount: 2, reportCount: 3 } } };
  for (const file of PROFILE_PAGES) {
    const p = profilePage(file);
    p.run('displayNeo4jData(data, meta)', { data: { ownerPubkey: VALUE, pubkey: KEY, npub: VALUE, followingCount: VALUE, frenCount: 7, hops: VALUE, nip56 }, meta: { observerPubkey: VALUE, pubkey: KEY } });
    const rows = p.element('nip56ReportsTableBody').held.map((row) => row.held.map((cell) => `${cell.tag} ${cell.inner}`));
    assert(show(rows) === show([['td <b>Total</b>', 'td 1.500', `td ${TEXT}`, 'td —'], [`td ${TEXT}`, 'td —', `td ${TEXT}`, `td ${TEXT}`], ['td spam', 'td 0.250', 'td 2', 'td 3']]), `${file}: the reports; got ${show(rows)}`);
    for (const [id, type, text] of [['followingCountValue', 'follows', TEXT], ['frenCountValue', 'frens', '7'], ['mutualIdolCountValue', 'mutualIdols', '0']]) {
      const [a, ...rest] = p.element(id).held;
      const to = `/grapevine-analysis.html?observer=${encodeURIComponent(VALUE)}&observee=${KEY}&interactionType=${type}`;
      assert(a instanceof Element && !rest.length && a.tag === 'a' && a.href === to && a.className === 'sg-link' && a.title === `View ${type} list` && a.inner === text, `${file}, ${id}: got ${p.element(id).inner}`);
    }
    for (const id of ['npubDisplay', 'hopsValue', 'trustHopsValue']) assert(p.element(id).inner === TEXT, `${file}, ${id}: got ${p.element(id).inner}`);
  }
});

test('BO16: the profile pages encode each value that they put in an address', () => {
  const at = encodeURIComponent(VALUE);
  for (const file of PROFILE_PAGES) {
    const p = showProfile(profilePage(file, `?pubkey=${at}`), { twitter: `@${VALUE}`, github: 'ann' });
    assert(p.element('pubkeyDisplay').inner === TEXT, `${file}: the key; got ${p.element('pubkeyDisplay').inner}`);
    for (const [id, to] of [['grapeRankReviewLink', `graperank-calculations-review.html?pubkey=${at}`], ['profileNjumpLink', `https://njump.me/p/${at}`]]) assert(p.element(id).href === to, `${file}, ${id}: got ${p.element(id).href}`);
    const social = p.element('profileLinks').all().map((a) => [a.href, a.inner]);
    assert(show(social) === show([[`https://twitter.com/${at}`, 'Twitter'], ['https://github.com/ann', 'GitHub']]), `${file}: got ${show(social)}`);
  }
  const asked = [];
  profilePage('pages/profile.html', `?npub=${at}`, { fetch: (to) => { asked.push(to); return new Promise(() => {}); } });
  assert(show(asked) === show([`/api/get-pubkey-from-npub?npub=${at}`]), `the key asked for; got ${show(asked)}`);
});

test("BO17: the profile pages show a picture at a web address or at a path of the install, and their own picture otherwise", () => {
  for (const file of PROFILE_PAGES) for (const [picture, shown] of [['https://ann.example/ann.png?size="big"&of=<ann>', true], ['http://ann.example/ann.png', true], ['/img/ann.png', true], ['ftp://ann.example/ann.png', false], ['mailto:ann@ann.example', false], ['http://', false]]) {
    const img = showProfile(profilePage(file), { picture }).element('profilePicture');
    assert(img.src === (shown ? picture : undefined), `${file}, ${picture}: got ${img.src}`);
    if (shown) { img.onerror(); assert(img.src === '/img/default-avatar.png', `${file}: a picture that doesn't load; got ${img.src}`); }
  }
});

async function run() {
  console.log('\nbrain-home #12 and #13: the older pages a brain keeps, and the older profile pages');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}\n        ${String(e.message).slice(0, 600)}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`\nbrain-older-pages: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
