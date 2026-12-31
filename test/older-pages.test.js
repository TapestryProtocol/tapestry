'use strict';
/**
 * The older pages behind /legacy/<name> and /<name> (story security-auth-exposure #38): a page's name is one of the files
 * that exist, and any other name gets a plain answer.
 *
 * Plan:  engineering-team/stories/security-auth-exposure/38-an-older-page-is-one-of-the-files-that-exist.test-plan.md (OP1-OP10)
 *
 * Stack-free. The real app over HTTP on 127.0.0.1 (test/helpers/builtApp.js), with real sign-ins, on a brain and on an
 * install that isn't one. Which pages a brain keeps, and for whom, is test/brain-older-pages.test.js's (story brain-home #12).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { startBuiltApp, makePerson } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const FOLDERS = ['pages/customers', 'pages/manage', 'pages', '.'];
const NOT_FOUND = 'Not found\n';
const NOT_SERVED = 'This page could not be served.\n';
const INSTALLS = [['a brain', 'v2'], ['another install', 'v1']];

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

/** Every page of the four folders: its name, and the file of the first folder that has it. */
const PAGES = new Map();
for (const folder of FOLDERS) {
  for (const name of fs.readdirSync(path.join(PUBLIC, folder))) {
    if (name.endsWith('.html') && !name.startsWith('.') && !PAGES.has(name)) PAGES.set(name, path.join(PUBLIC, folder, name));
  }
}
// On an install whose web app is built, the app's own page answers /index.html.
const APP_PAGE = path.join(ROOT, 'dist/index.html');

const people = { owner: makePerson(), admin: makePerson(), guest: makePerson() };
const CONF = [`export BRAINSTORM_OWNER_PUBKEY="${people.owner.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${people.admin.pubkey}"`];

/** Runs fn with the app and each kind of caller, as what a request of theirs adds. */
async function withApp({ firmware, readAccess = 'public', env = {} }, fn) {
  const app = await startBuiltApp({ readAccess, conf: CONF, env: { TAPESTRY_FIRMWARE: firmware, ...env } });
  try {
    const callers = [['a visitor', {}], ['a local caller', { direct: true }]];
    for (const who of Object.keys(people)) callers.push([who, { cookie: (await app.signIn(people[who])).cookie }]);
    return await fn(app, callers);
  } finally { await app.stop(); }
}

const isPlain = (r, status, text) => r.status === status && r.headers['content-type'] === 'text/plain; charset=utf-8' && r.text === text && !r.headers.location;
const said = (r) => `${r.status} ${r.headers['content-type']} ${show(r.headers.location)} ${show(r.text.slice(0, 120))}`;

/** Runs fn with a file of code that the app's process runs first. */
async function withStub(code, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'older-pages-'));
  try {
    const stub = path.join(dir, 'stub.js');
    fs.writeFileSync(stub, code);
    return await fn({ NODE_OPTIONS: `--require "${stub}"` });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** Code that adds entries to what a folder of public/ holds, each { name, kind }: a file unless it names another kind. */
const listing = (folder, entries) => `{
  const fs = require('fs'); const list = fs.readdirSync;
  const entry = ({ name, kind = 'file' }) => ({ name, isFile: () => kind === 'file', isDirectory: () => kind === 'folder', isSymbolicLink: () => kind === 'link' });
  const at = ${show(path.join(PUBLIC, folder))};
  fs.readdirSync = (folder, options) => {
    const found = list(folder, options);
    if (folder !== at) return found;
    const more = ${show(entries)};
    return options && options.withFileTypes ? [...found, ...more.map(entry)] : [...found, ...more.map((e) => e.name)];
  };
}
`;

// Names that are not a page's, by kind.
const NAMES = [
  'no-such-page', // plain
  'a%3Cb%3Ec', // markup characters
  'a%22b', 'a%27b', 'a%26b', // quotes and an ampersand
  'a%3Fb', 'a%23b', // a question mark and a hash
  'a%2Fb', '%2Fabout', // a slash
  'a%5Cb', // a backslash
  '.%2Fabout', '..%2Fabout', '%2e%2e%2Fabout', '..%2F..%2Fpages%2Fabout', '..%5Cabout', // dot segments
  'a%0Ab', 'a%0D%0Ab', // a line break
  'a%00b', // a NUL
  '.about', '%2Eabout', // a leading dot
  '%C3%A9', // an accent
  'constructor', '__proto__', // names every object has
  'ABOUT', // a page's name in another case
  'a'.repeat(3000), // a long name
];

test('OP1: every page comes under its own name, for every caller', async () => {
  assert(PAGES.size > 60 && PAGES.has('profiles copy.html'), `control: many pages, one with a space in its name; got ${PAGES.size}`);
  await withApp({ firmware: 'v1' }, async (app, callers) => {
    for (const [name, file] of PAGES) for (const [who, more] of callers) {
      const r = await app.ask({ path: `/legacy/${encodeURIComponent(name)}`, ...more });
      assert(r.status === 200 && /^text\/html/i.test(r.headers['content-type']) && r.text === fs.readFileSync(file, 'utf8'), `${who}, ${name}: the page of ${path.relative(ROOT, file)}; got ${said(r)}`);
    }
  });
});

test("OP2: a page's name alone leads to the page, with its query, but for index.html where the app's own page has that address", async () => {
  const built = fs.existsSync(APP_PAGE);
  await withApp({ firmware: 'v1' }, async (app) => {
    for (const name of PAGES.keys()) for (const query of ['', '?a=1&b=2']) {
      const r = await app.ask({ path: `/${encodeURIComponent(name)}${query}` });
      if (name === 'index.html' && built) assert(r.status === 200 && r.text === fs.readFileSync(APP_PAGE, 'utf8'), `${name}${query}: the app's own page; got ${said(r)}`);
      else assert(r.status === 302 && r.headers.location === `/legacy/${encodeURIComponent(name)}${query}`, `${name}${query}: got ${said(r)}`);
    }
    const spaced = 'profiles copy.html';
    const { headers: { location } } = await app.ask({ path: '/profiles%20copy.html' });
    assert(location === '/legacy/profiles%20copy.html', `the space is encoded; got ${show(location)}`);
    const page = await app.ask({ path: location });
    assert(page.status === 200 && page.text === fs.readFileSync(PAGES.get(spaced), 'utf8'), `and the page comes; got ${said(page)}`);
  });
});

test('OP3: a name that is not a page gets the plain answer at both addresses, for every caller', async () => {
  for (const [install, firmware] of INSTALLS) await withApp({ firmware }, async (app, callers) => {
    for (const name of NAMES) for (const at of ['/legacy/', '/']) for (const [who, more] of callers) {
      const r = await app.ask({ path: `${at}${name}.html`, ...more });
      assert(isPlain(r, 404, NOT_FOUND), `${install}, ${who}, ${at}${name.slice(0, 60)}.html: the plain answer; got ${said(r)}`);
      const kept = r.headers['cache-control'];
      assert(kept === (firmware === 'v2' ? 'private, no-cache' : undefined), `${install}, ${who}, ${at}${name.slice(0, 60)}.html: got Cache-Control ${kept}`);
    }
    const head = await app.ask({ method: 'HEAD', path: '/legacy/no-such-page.html' });
    assert(head.status === 404 && head.text === '', `${install}, HEAD: got ${said(head)}`);
  });
});

test('OP4: the log holds no name from a request', async () => {
  await withApp({ firmware: 'v1' }, async (app) => {
    app.clearLog();
    for (const at of ['/legacy/', '/']) for (const name of ['marked-name', 'marked%0Aname', 'about']) await app.ask({ path: `${at}${name}.html?marked-query` });
    // The log comes through a pipe. This request writes a line of its own, after the others.
    await app.ask({ path: '/css/common.css' });
    const log = await app.logged(/Setting CSS MIME type/);
    assert(/Setting CSS MIME type/.test(log), `control: the log is read; got ${show(log)}`);
    assert(!/marked|name\.html|about\.html/.test(log), `no name; got ${show(log)}`);
  });
});

test("OP5: a page that can't be read gets a plain answer with none of the error in it, on a brain and off one", async () => {
  // gone.html is listed, and no such file is in the folder. unread.html is there for whoever looks, and can't be opened. A
  // brain keeps task.html, which can't be found when it is asked for.
  const code = `${listing('pages/customers', [{ name: 'gone.html' }, { name: 'unread.html' }])}{
  const fs = require('fs'); const { stat, createReadStream } = fs;
  const real = (file) => file === ${show(path.join(PUBLIC, 'pages/customers/unread.html'))} ? ${show(path.join(PUBLIC, 'pages/about.html'))} : file;
  const none = (file) => file === ${show(PAGES.get('task.html'))} ? file + '.none' : real(file);
  const { readFile } = fs;
  fs.readFile = (file, ...more) => readFile(none(file), ...more);
  fs.stat = (file, ...more) => stat(none(file), ...more);
  fs.createReadStream = (file, options) => createReadStream(real(file) === file ? file : file + '.none', options);
}
`;
  await withStub(code, async (env) => {
    for (const [install, firmware] of INSTALLS) await withApp({ firmware, env }, async (app, callers) => {
      const brain = firmware === 'v2';
      const asked = brain ? [['task.html']] : [['gone.html'], ['task.html'], ['unread.html'], ['unread.html', { Range: 'bytes=0-9' }]];
      for (const [name, headers] of asked) for (const [who, more] of callers.filter(([c]) => !brain || c === 'owner' || c === 'admin')) {
        app.clearLog();
        const r = await app.ask({ path: `/legacy/${name}`, headers, ...more });
        assert(isPlain(r, 500, NOT_SERVED), `${install}, ${who}, ${name}: the fixed sentence; got ${said(r)}`);
        assert(!r.headers['cache-control'] && !r.headers['last-modified'] && !r.headers['accept-ranges'] && !r.headers['content-range'], `${install}, ${who}, ${name}: nothing of a file's headers; got ${show(r.headers)}`);
        const log = await app.logged(/could not be served/);
        assert(/could not be served \(ENOENT\)/.test(log) && !log.includes(name), `${install}, ${who}, ${name}: one line, without the name; got ${show(log)}`);
      }
      const page = await app.ask({ path: '/legacy/manage-administrators.html', ...Object.fromEntries(callers).owner });
      assert(page.status === 200, `${install}, control: another page comes; got ${said(page)}`);
    });
  });
});

test('OP6: a private install answers a visitor the same for a page and for a name that is not one', async () => {
  for (const [install, firmware] of INSTALLS) await withApp({ firmware, readAccess: 'private' }, async (app, callers) => {
    for (const [who, more] of callers) {
      const [page, none] = [await app.ask({ path: '/legacy/task.html', ...more }), await app.ask({ path: '/legacy/no-such-page.html', ...more })];
      if (who === 'a visitor' || who === 'guest') assert(page.status === 401 && none.status === 401 && page.text === none.text, `${install}, ${who}: closed; got ${said(page)} and ${said(none)}`);
      // To a brain a local caller with no session is neither its owner nor an admin.
      else assert((firmware === 'v2' && who === 'a local caller' ? isPlain(page, 404, NOT_FOUND) : page.status === 200) && isPlain(none, 404, NOT_FOUND), `${install}, ${who}: got ${said(page)} and ${said(none)}`);
    }
  });
});

test('OP7: the pages are the regular files listed at the start, except those whose name starts with a dot', async () => {
  const code = listing('pages', [{ name: 'listed.html' }, { name: '.listed.html' }, { name: 'folder.html', kind: 'folder' }, { name: 'link.html', kind: 'link' }]);
  await withStub(code, (env) => withApp({ firmware: 'v1', env }, async (app) => {
    const listed = await app.ask({ path: '/listed.html' });
    assert(listed.status === 302 && listed.headers.location === '/legacy/listed.html', `control: a listed file is a page; got ${said(listed)}`);
    for (const name of ['.listed.html', 'folder.html', 'link.html']) for (const at of ['/', '/legacy/']) {
      const r = await app.ask({ path: `${at}${name}` });
      assert(isPlain(r, 404, NOT_FOUND), `${at}${name}: not a page; got ${said(r)}`);
    }
  }));
});

test("OP8: a folder that isn't there has no pages, and the app starts without it", async () => {
  const code = `const fs = require('fs'); const list = fs.readdirSync; const gone = ${show(path.join(PUBLIC, 'pages/manage'))};
fs.readdirSync = (folder, ...more) => list(folder === gone ? folder + '-none' : folder, ...more);
`;
  await withStub(code, (env) => withApp({ firmware: 'v1', env }, async (app) => {
    const [none, page] = [await app.ask({ path: '/legacy/task.html' }), await app.ask({ path: '/legacy/about.html' })];
    assert(isPlain(none, 404, NOT_FOUND) && page.status === 200, `got ${said(none)} and ${said(page)}`);
  }));
});

test('OP9: a request for a part of a page that it does not have is answered with 416', async () => {
  await withApp({ firmware: 'v1' }, async (app) => {
    const r = await app.ask({ path: '/legacy/about.html', headers: { Range: 'bytes=99999999-' } });
    assert(r.status === 416, `got ${said(r)}`);
  });
});

test('OP10: when a page stops partway, the connection ends', async () => {
  // half.html is listed, and reading it gives a few bytes and then an error.
  const code = `${listing('pages/customers', [{ name: 'half.html' }])}{
  const fs = require('fs'); const { Readable } = require('stream'); const { stat, createReadStream } = fs;
  const half = ${show(path.join(PUBLIC, 'pages/customers/half.html'))};
  fs.stat = (file, ...more) => stat(file === half ? ${show(path.join(PUBLIC, 'pages/about.html'))} : file, ...more);
  fs.createReadStream = (file, options) => (file === half ? Readable.from((async function* () { yield 'half'; await new Promise((go) => setTimeout(go, 50)); throw new Error('stopped'); })()) : createReadStream(file, options));
}
`;
  await withStub(code, (env) => withApp({ firmware: 'v1', env }, async (app) => {
    let timer;
    const waited = new Promise((resolve) => { timer = setTimeout(() => resolve('still open'), 5000); });
    const got = await Promise.race([app.ask({ path: '/legacy/half.html' }).then(said, (e) => e.code), waited]);
    clearTimeout(timer);
    assert(got === 'ECONNRESET', `the connection ends; got ${got}`);
  }));
});

async function run() {
  console.log('\nsecurity-auth-exposure #38: the older pages by their names');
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
  console.log(`\nolder-pages: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
