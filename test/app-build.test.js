'use strict';
/**
 * The app is built in one place and started in another: src/app.js exports buildApp(parts), which opens nothing, and
 * bin/control-panel.js connects, starts and listens when it is the program.
 *
 * Stack-free. The real app is built in a CHILD PROCESS (test/helpers/appBuildChild.js) with an in-memory session store
 * and a temp folder for everything it reads and writes. The child refuses and records every connection and every
 * listen but its own server on 127.0.0.1 with an ephemeral port.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHILD = path.join(ROOT, 'test/helpers/appBuildChild.js');
const BUILDER = path.join(ROOT, 'src/app.js');
const ENTRY = path.join(ROOT, 'bin/control-panel.js');
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
const read = (f) => fs.readFileSync(f, 'utf8');

const WELL_KNOWN = ['/robots.txt', '/llms.txt', '/.well-known/security.txt', '/information-for-agents.md'];
// One real file for each static folder, but dist/, which CI does not build.
const STATIC_FILES = [
  '/css/common.css', '/control/css/common.css', '/legacy/css/common.css', '/generated/a.txt', '/libs/chart.js/chart.js',
  '/libs/chartjs-adapter-date-fns/chartjs-adapter-date-fns.js',
];
const PATHS = [...WELL_KNOWN, ...STATIC_FILES, '/app-build-made-up-page', '/app-build-made-up.txt', '/.env', '/api/auth/status'];

const SECRET = 'app-build-test-secret';

/** Run the child in a temp folder of its own; → what it reported. */
function child(mode) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'app-build-'));
  try {
    const data = path.join(dir, 'data');
    fs.mkdirSync(path.join(data, 'generated'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'logs'));
    fs.writeFileSync(path.join(data, 'generated', 'a.txt'), 'a real file');
    const conf = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(conf, [`export SESSION_SECRET="${SECRET}"`, 'export TASK_QUEUE_ENABLED="false"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="1"', ''].join(NL));
    const env = {
      ...process.env,
      HOME: dir, BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: data, BRAINSTORM_LOG_DIR: path.join(dir, 'logs'),
      TAPESTRY_SETTINGS_PATH: path.join(data, 'settings.json'), BRAINSTORM_SECURE_STORAGE_ENV: path.join(dir, 'none.env'),
      TA_PUBKEY: '22'.repeat(32), NEO4J_URI: 'bolt://127.0.0.1:1', NEO4J_PASSWORD: 'none', REDIS_HOST: '127.0.0.1', REDIS_PORT: '1',
      APP_BUILD_SECRET: SECRET, APP_BUILD_PATHS: JSON.stringify(PATHS),
      BRAINSTORM_READ_ACCESS: 'public', // what any visitor is answered; test/read-access-gate.test.js holds a private brain's answers
    };
    for (const k of ['USE_HTTPS', 'TASK_QUEUE_ENABLED', 'SESSION_SECRET', 'TAPESTRY_LOCAL_TRUST', 'CONTROL_PANEL_HOST']) delete env[k];
    const outFile = path.join(dir, 'result.json');
    const r = spawnSync(process.execPath, [CHILD, mode, outFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 60000 });
    let result = null;
    try { result = JSON.parse(read(outFile)); } catch { /* reported below */ }
    assert(result, `the child wrote no result (exit ${r.status}): ${(r.stderr || '').slice(0, 600)}`);
    assert(!result.error && r.status === 0, `the child failed (exit ${r.status}): ${String(result.error || r.stderr).slice(0, 600)}`);
    return result;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

let BUILT = null;
function built() {
  if (!BUILT) BUILT = child('build');
  return BUILT;
}

test('the app builds with a memory session store, and no connection or port is opened', () => {
  const b = built();
  assert(b.answers['/api/auth/status'].status === 200, `the built app answers; got ${show(b.answers['/api/auth/status'])}`);
  assert(b.openedByBuild.connections.length === 0, `building connects to nothing; it tried ${show(b.openedByBuild.connections)}`);
  assert(b.openedByBuild.listens.length === 0, `building listens on nothing; it tried ${show(b.openedByBuild.listens)}`);
  assert(b.signalHandlersAdded === false, 'building installs no signal handler');
});

test('requiring the entry point starts nothing', () => {
  const e = child('entry');
  assert(show(e.exports) === show(['getConfigFromFile', 'getNeo4jConnection']), `it still gives its two functions; got ${show(e.exports)}`);
  assert(e.connections.length === 0 && e.listens.length === 0, `it opens nothing; got ${show({ connections: e.connections, listens: e.listens })}`);
  assert(e.builderLoaded === false, 'src/app.js is loaded by a start, not by a require');
  assert(e.signalHandlers === 0, `it installs no signal handler; got ${e.signalHandlers}`);
  assert(e.lingered === false, 'it leaves nothing running: the process ends by itself');
});

test('the entry point starts the app when it is the program', () => {
  const src = read(ENTRY);
  const at = src.search(/^if \(require\.main === module\) \{$/m);
  assert(at >= 0, 'bin/control-panel.js holds `if (require.main === module) {`');
  const block = src.slice(at, src.indexOf(`${NL}}`, at));
  assert(/^\s*start\(\)\.catch\(/m.test(block), `the block calls start(); it reads:${NL}${block}`);
  assert(/console\.error\('Failed to start server:', err\);\s*process\.exit\(1\);/.test(block), 'a failed start is logged and exits 1');
  assert((src.match(/\bstart\(\)/g) || []).length === 2, 'start() is declared once and called once');
  // A stop is answered from the first line on, before anything is awaited. Then the settings are checked, the store
  // connected, the app built, the hooks started, and only then the ports opened.
  const order = ['async function start() {', "process.on('SIGTERM'", "process.on('SIGINT'", '= problems();', "require('../src/app')", 'new Redis(', 'await buildApp(', 'ensureTagsConstraintOnBoot(', 'ensureSearchIndexOnBoot(', 'reconcileSchedulesFromConfig(', 'httpServer.listen('];
  const places = order.map((s) => src.indexOf(s));
  assert(places.every((p, i) => p >= 0 && (i === 0 || p > places[i - 1])), `start() holds these in order: ${show(order)}; found at ${show(places)}`);
  // What start() hands to buildApp: whether it runs over HTTPS, which makes the session cookie Secure, and the task
  // queue's start, awaited before the API routes are registered.
  const call = src.slice(src.indexOf('await buildApp({'), src.indexOf(`${NL}  });`, src.indexOf('await buildApp({')));
  assert(/^ {4}useHTTPS,$/m.test(call), `start() passes useHTTPS to buildApp; the call reads:${NL}${call}`);
  const hook = call.indexOf(`${NL}    beforeRegister: async () => {`);
  const before = hook < 0 ? '' : call.slice(hook, call.indexOf(`${NL}    },`, hook));
  assert(/^\s*await taskQueue\.initTaskQueue\(\);$/m.test(before), `the task queue is started, and awaited, in beforeRegister; the call reads:${NL}${call}`);
  assert((src.match(/initTaskQueue\(/g) || []).length === 1, 'the task queue is started nowhere else');
});

test('an owner-only write with no sign-in is refused by the auth check, before the API route', () => {
  const { forwarded, local } = built().ownerOnly;
  assert(forwarded.status === 401 && /Sign in as the owner to do this\./.test(forwarded.body), `PUT /api/publish-policy, forwarded, is answered 401 by the auth check; got ${show(forwarded)}`);
  assert(local.status === 400 && /bad-request/.test(local.body), `control: the same request from a local caller reaches the route, which answers 400; got ${show(local)}`);
});

test('beforeRegister runs before the API registers, and afterRegister before the page catch-all', () => {
  const b = built();
  const want = ['beforeRegister', 'register begins', 'register ends', 'afterRegister'];
  assert(show(b.events) === show(want), `each is awaited in turn: ${show(want)}; got ${show(b.events)}`);
  for (const p of ['/app-build-made-up-page', '/app-build-made-up.txt']) {
    assert(b.answers[p].status === 200 && b.answers[p].body === 'made up', `${p}, added by afterRegister, is reached before the 404 rule and the catch-all; got ${show(b.answers[p])}`);
  }
});

test('buildApp refuses to build without a session store', () => {
  const b = built();
  assert(b.withoutStore.length === 3 && b.withoutStore.every((m) => /sessionStore/.test(m)), `each refusal names sessionStore; got ${show(b.withoutStore)}`);
});

test('the well-known documents are served and set no cookie', () => {
  const b = built();
  for (const p of WELL_KNOWN) {
    const a = b.answers[p];
    assert(a.status === 200 && /^text\/plain/.test(a.type) && a.body.length > 20, `${p} is served as text; got ${show(a)}`);
    assert(!a.setsCookie && a.sessionReads === 0, `${p} sets no cookie and reads no session, even for a request that carries one; got ${show(a)}`);
  }
  assert(b.answers['/api/auth/status'].sessionReads > 0, 'control: an API request with the same cookie does read its session');
});

test('a real file in a static folder is served, and a missing one of that shape gets the 404 rule\'s answer', () => {
  const b = built();
  for (const p of STATIC_FILES) assert(b.answers[p].status === 200 && !/^text\/html/.test(b.answers[p].type), `${p} is served; got ${show(b.answers[p])}`);
  assert(b.answers['/.env'].status === 404 && b.answers['/.env'].body === `Not found${NL}`, `/.env gets the 404 rule's answer; got ${show(b.answers['/.env'])}`);
});

test('src/app.js names the data folder only through dataPath()', () => {
  const code = read(BUILDER).split(NL).filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join(NL);
  assert(!/\/var\/lib\/brainstorm/.test(code), 'src/app.js holds no /var/lib/brainstorm in its code (ADR graph-operations-first-slice/0068 Decision 3)');
});

async function run() {
  console.log(`${NL}=== app build ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}app build: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
