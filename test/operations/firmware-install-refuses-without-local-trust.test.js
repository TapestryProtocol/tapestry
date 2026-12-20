'use strict';
/**
 * The firmware install route refuses while local trust is off — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md (the open question's answer)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/73-firmware-install-refuses-without-local-trust.test-plan.md
 *
 * Stack-free. No install runs: a stand-in for src/firmware/install.js sits in require.cache while the suite runs, and
 * records each call of handleFirmwareInstall and createInternalBridge. The firmware registration
 * (registerFirmwareApiRoutes) is loaded in this process with a stand-in app, and again, with the firmware's files
 * carried, in a child process of its own (test/helpers/firmwareInstallRouteChild.js), so its stand-ins
 * reach no other suite. Every require.cache entry the suite replaces or loads fresh is put back afterwards, and so is
 * every variable of the environment it sets. The central check is the real src/middleware/auth.js, with the owner and
 * an admin from a conf and a settings file in a temp folder.
 *
 * Since story firmware-safety-switch #1 (ADR firmware-safety-switch/0001 Decision 2) the route reads the firmware edits
 * before it hands on. src/operations/catalog/lifecycle/_edits.js is stood in for too, here and in the child, with one
 * that answers no edits: each case is a graph with nothing edited, and the route hands on as it did.
 *
 *   FR1-FR2  with `off`, each registration's handler answers 409 and hands nothing on, for every body  [AC1]
 *   FR3      the message, word for word, holding nothing from the environment or the request            [AC2]
 *   FR4-FR5  the firmware registration passes the one export of installRoute.js, and the normalize routes register
 *            no install route (story graph-operations-first-slice #112, ADR 0112 Decision 6)               [AC3]
 *   FR6-FR8  with the setting unset or any value but `off`, the route is today's; read on each request   [AC4]
 *   FR9      install.js still exports the handler and still answers success the way it did              [AC8]
 *   FR10-FR13 after the central check: a visitor and a stranger learn nothing new                       [AC5]
 *   FR14     the API description lists the 409                                                          [AC6]
 *   FR15     the docs say the route refuses and point to lifecycle seed-firmware                        [AC7]
 *   FR16     no container file names TAPESTRY_LOCAL_TRUST                                                [AC8]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const { spawnSync } = require('child_process');
const yaml = require('js-yaml');
const S = require('../helpers/graphOpsSuite');
const { filesUnder } = require('../helpers/discoverSuites');

const { ROOT, NL, OWNER, ADMIN, STRANGER, assert, show } = S;
const { test, run } = S.makeSuite('operations: the firmware install route refuses while local trust is off');

const INSTALL = path.join(ROOT, 'src/firmware/install.js');
const FW_API = path.join(ROOT, 'src/api/firmware/index.js');
const NORMALIZE = path.join(ROOT, 'src/api/normalize/index.js');
const ROUTE_FILE = path.join(ROOT, 'src/api/firmware/installRoute.js');
const AUTH = path.join(ROOT, 'src/middleware/auth.js');
const ROUTES = path.join(ROOT, 'src/middleware/routeAccess.js');
const SETTINGS_MODULE = path.join(ROOT, 'src/config/settings.js');
const EDITS = path.join(ROOT, 'src/operations/catalog/lifecycle/_edits.js');
const OPENAPI = path.join(ROOT, 'src/api/openapi.yaml');
const CONFIG_DOC = path.join(ROOT, 'docs/CONFIGURATION.md');
const DEV_DOC = path.join(ROOT, 'docs/DEVELOPMENT.md');
const CHILD = path.join(ROOT, 'test/helpers/firmwareInstallRouteChild.js');

const TRUST = 'TAPESTRY_LOCAL_TRUST';
const PATH = '/api/firmware/install';
const MESSAGE = 'Firmware was not installed. This route installs through calls the server makes to itself, which it accepts '
  + 'only while local trust is on, and local trust is off here (TAPESTRY_LOCAL_TRUST=off). Put firmware in with '
  + 'lifecycle seed-firmware instead. Nothing changed.';
// POST /api/firmware/install is owner-only (ADR graph-operations-first-slice/0125 Decision 1): the central check refuses a
// visitor with these words, and an admin with ADMIN_403.
const VISITOR_401 = 'Sign in as the owner to do this.';
const ADMIN_403 = 'Only the owner can do this.';

const read = (abs) => fs.readFileSync(abs, 'utf8');
const rel = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');

/** Throw the reason the route's module can't be used yet. */
function routeModule() {
  if (!fs.existsSync(ROUTE_FILE)) throw new Error('src/api/firmware/installRoute.js does not exist yet (story 73, Decisions: one wrapper, registered twice)');
  return require(ROUTE_FILE);
}

/** Run fn with each of `vars` set in the environment (undefined deletes it), restoring each afterwards. */
async function withEnv(vars, fn) {
  const saved = {};
  for (const [k, v] of Object.entries(vars)) {
    saved[k] = Object.prototype.hasOwnProperty.call(process.env, k) ? process.env[k] : undefined;
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}

/** Run fn with console.log silenced: the config reader logs every key it looks up. */
async function quietly(fn) {
  const log = console.log;
  console.log = () => {};
  try { return await fn(); } finally { console.log = log; }
}

// ── The stand-in for src/firmware/install.js, in this process ───────────────────────────────────────────────────────

const MARKER = Object.freeze({ marker: 'the stand-in install handler' });
/** What the stand-in install answers; a dry run, so the route writes no installed-firmware list (story #110, ADR 0110 Decision 7). */
const INSTALL_BODY = Object.freeze({ success: true, created: 0 });
const DRY = { versionId: 'v0.0.1', dryRun: true };
const record = { install: [], bridge: [] };
/**
 * What the stand-in handleFirmwareInstall does on its next call: 'return' gives MARKER, 'throw' throws a marked error,
 * 'reject' returns a promise that rejects with one. record.gave holds the value it returned or threw.
 */
const standInMode = { mode: 'return' };
function standInInstall(...args) {
  record.install.push(args);
  if (standInMode.mode === 'throw') {
    const err = new Error('MARKED-INSTALL-THROW');
    record.gave = err;
    throw err;
  }
  if (standInMode.mode === 'reject') {
    const p = Promise.reject(new Error('MARKED-INSTALL-REJECT'));
    p.catch(() => {}); // handled here as well, so a route that drops it can't end the process
    record.gave = p;
    return p;
  }
  record.gave = MARKER;
  // It answers through the response it is given, as the real install does (story graph-operations-first-slice #110:
  // the route holds that response and answers itself).
  if (args[1] && typeof args[1].json === 'function') args[1].json({ ...INSTALL_BODY });
  return MARKER;
}
const STAND_IN = {
  handleFirmwareInstall: standInInstall,
  createInternalBridge: (...args) => { record.bridge.push(args); return {}; },
  install: async () => { throw new Error('the stand-in install.js runs no install'); },
  pass1_bootstrap: async () => { throw new Error('the stand-in install.js runs no pass'); },
  pass2_enrich: async () => { throw new Error('the stand-in install.js runs no pass'); },
  pass_communityReferences: async () => { throw new Error('the stand-in install.js runs no pass'); },
};

/** The handlers registerFirmwareApiRoutes registers for POST /api/firmware/install, with a stand-in app. */
function firmwareRegistration() {
  const { registerFirmwareApiRoutes } = require(FW_API);
  const posted = [];
  registerFirmwareApiRoutes({ get: () => {}, post: (p, h) => { if (p === PATH) posted.push(h); } });
  return posted;
}
function firmwareHandler() {
  const posted = firmwareRegistration();
  assert(posted.length === 1, `registerFirmwareApiRoutes registers POST ${PATH} once; got ${posted.length}`);
  return posted[0];
}

/**
 * One call of a route handler, in this process, as the child makes it: what it answered and what it handed on. The
 * route's return value is taken as it comes, without await; a promise it returns is then awaited apart. c.install is
 * the stand-in's mode for the call ('return', 'throw' or 'reject'). console's log, warn, error and info are counted.
 */
async function callHere(handler, c = {}) {
  record.install.length = 0;
  record.bridge.length = 0;
  record.gave = undefined;
  standInMode.mode = c.install || 'return';
  const writes = [];
  let appHandleCalls = 0;
  const res = {
    statusCode: null, body: null,
    status(code) { this.statusCode = code; return this; },
    json(o) { this.body = o; return this; },
    send(x) { writes.push(['send', x]); return this; },
    end(x) { writes.push(['end', x]); return this; },
    write(x) { writes.push(['write', x]); return true; },
    set(...a) { writes.push(['set', a]); return this; },
    setHeader(...a) { writes.push(['setHeader', a]); return this; },
    type(x) { writes.push(['type', x]); return this; },
  };
  const req = {
    method: 'POST', path: PATH, url: PATH, params: {}, query: {},
    headers: { ...(c.headers || {}) },
    app: { handle: () => { appHandleCalls++; } },
  };
  if (!c.noBody) req.body = c.body === undefined ? {} : c.body;
  const saved = { ...process.env };
  if (c.markEnv) for (const k of Object.keys(process.env)) process.env[k] = `MARKER-ENV-${k}`;
  if (c.trust === null) delete process.env[TRUST]; else process.env[TRUST] = c.trust;
  const levels = ['log', 'warn', 'error', 'info'];
  const consoleSaved = levels.map((l) => console[l]);
  let consoleCalls = 0;
  for (const l of levels) console[l] = () => { consoleCalls++; };
  let returned;
  let threwErr = null;
  let rejectedErr = null;
  try {
    try { returned = handler(req, res); } catch (err) { threwErr = err || new Error(String(err)); }
    if (returned && typeof returned.then === 'function') {
      try { await returned; } catch (err) { rejectedErr = err || new Error(String(err)); }
    }
  } finally {
    levels.forEach((l, i) => { console[l] = consoleSaved[i]; });
    for (const k of Object.keys(process.env)) delete process.env[k];
    Object.assign(process.env, saved);
    standInMode.mode = 'return';
  }
  const calls = record.install.slice();
  const gave = record.gave;
  return {
    status: res.statusCode,
    json: res.body,
    writes: writes.concat(res.statusCode !== null ? [['status', res.statusCode]] : [], res.body !== null ? [['json', res.body]] : []),
    returnedMarker: returned === MARKER,
    returnedWhatItGave: gave !== undefined && returned === gave,
    installCalls: calls.length,
    sameArgs: calls.length === 1 && calls[0].length === 2 && calls[0][0] === req && calls[0][1] === res,
    sameReq: calls.length === 1 && calls[0].length === 2 && calls[0][0] === req,
    bridgeCalls: record.bridge.length,
    appHandleCalls,
    threw: threwErr ? String(threwErr.message) : null,
    threwWhatItGave: threwErr !== null && threwErr === gave,
    rejected: rejectedErr ? String(rejectedErr.message) : null,
    consoleCalls,
  };
}

// ── The firmware registration, in a child process ──────────────────────────────────────────────────────────────────

let childDir = null;
function childEnv() {
  if (!childDir) childDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-install-route-'));
  const conf = path.join(childDir, 'brainstorm.conf');
  fs.writeFileSync(conf, 'NEO4J_URI="bolt://127.0.0.1:9"\nNEO4J_USER="none"\nNEO4J_PASSWORD="none"\n');
  const env = {
    ...process.env,
    BRAINSTORM_CONF_PATH: conf,
    TAPESTRY_SETTINGS_PATH: path.join(childDir, 'settings.json'),
    TAPESTRY_LMDB_PATH: path.join(childDir, 'lmdb'),
    BRAINSTORM_BASE_DIR: childDir,
    HOME: childDir,
    TAPESTRY_API_BASE: 'http://127.0.0.1:9',
    BRAINSTORM_BASE_URL: 'http://127.0.0.1:9',
    MEILI_URL_HOST: 'http://127.0.0.1:9',
    NEO4J_URI: 'bolt://127.0.0.1:9',
  };
  delete env[TRUST];
  delete env.TAPESTRY_FIRMWARE_DIR; // the checkout's firmware/active: files carried, so the install route is registered
  return env;
}

/** The firmware registration's answers to `cases`, from one child: { registered, isRouteExport, results }. */
function childAnswers(cases) {
  const r = spawnSync(process.execPath, [CHILD], {
    cwd: ROOT, input: JSON.stringify({ cases }), encoding: 'utf8', env: childEnv(), maxBuffer: 64 << 20, timeout: 120000,
  });
  const at = (r.stdout || '').lastIndexOf('@@RESULT@@');
  assert(at >= 0, `the child printed no result (exit ${r.status}): ${String(r.stderr || r.stdout).slice(-800)}`);
  const out = JSON.parse(r.stdout.slice(at + 10).split('\n')[0]);
  assert(!out.error, `the firmware registration failed in the child: ${String(out.error).slice(0, 1000)}`);
  assert(out.registered === 1, `registerFirmwareApiRoutes registers POST ${PATH} once in the child; got ${out.registered}`);
  return out;
}

/** Each registration's answers to `cases`, by name. */
async function bothAnswer(cases) {
  const handler = firmwareHandler();
  const firmware = [];
  for (const c of cases) firmware.push(await callHere(handler, c));
  const child = childAnswers(cases).results;
  return { firmware, child };
}

// ── What a refusal and a hand-on look like ──────────────────────────────────────────────────────────────────────────

/** Every way `got` differs from AC1's refusal, as lines. */
function refusalProblems(got) {
  const out = [];
  if (got.threw) out.push(`threw ${got.threw}`);
  if (got.status !== 409) out.push(`status 409; got ${got.status}`);
  const keys = got.json && typeof got.json === 'object' ? Object.keys(got.json).sort() : null;
  if (show(keys) !== show(['code', 'error', 'success'])) out.push(`the body's keys are code, error and success; got ${show(keys)}`);
  else {
    if (got.json.success !== false) out.push(`success is false; got ${show(got.json.success)}`);
    if (got.json.code !== 'local-trust-off') out.push(`code is local-trust-off; got ${show(got.json.code)}`);
    if (typeof got.json.error !== 'string' || !got.json.error) out.push(`error is a sentence; got ${show(got.json.error)}`);
  }
  if (got.installCalls !== 0) out.push(`handleFirmwareInstall was not called; it was, ${got.installCalls} times`);
  if (got.bridgeCalls !== 0) out.push(`createInternalBridge was not called; it was, ${got.bridgeCalls} times`);
  if (got.appHandleCalls !== 0) out.push(`no request was handed to the app; ${got.appHandleCalls} were`);
  const others = got.writes.filter(([w]) => w !== 'status' && w !== 'json');
  if (others.length) out.push(`nothing else written; got ${show(others)}`);
  return out;
}

/**
 * Every way `got` differs from AC4's hand-on, as lines. Since story graph-operations-first-slice #110 (ADR 0110
 * Decision 7) the route hands the request and a response it holds to the install, then answers what the install
 * answered; for a dry run, with list: not-run beside it.
 */
function handOnProblems(got) {
  const out = [];
  if (got.threw || got.rejected) out.push(`threw ${got.threw || got.rejected}`);
  if (got.installCalls !== 1) out.push(`handleFirmwareInstall called once; got ${got.installCalls}`);
  else if (!got.sameReq) out.push('handleFirmwareInstall was given the same request and a response');
  const j = got.json || {};
  if (got.status !== 200 || j.success !== true || j.created !== 0 || !j.list || j.list.state !== 'not-run') out.push(`the route answered 200 with the install's answer and list not-run; got ${got.status} ${show(got.json)}`);
  const others = got.writes.filter(([k]) => k !== 'status' && k !== 'json');
  if (others.length) out.push(`the route wrote nothing else; got ${show(others)}`);
  if (got.consoleCalls) out.push(`the route logged nothing; console was called ${got.consoleCalls} times`);
  return out;
}

/**
 * Every way `got` differs from AC4's hand-on when the install fails: `how` is 'throw' (the stand-in throws a marked
 * error) or 'reject' (it returns a promise that rejects with one). The route lets the failure through as it came: the
 * same error thrown, or the same promise returned, which rejects; it answers nothing and logs nothing of its own.
 */
function failedHandOnProblems(got, how) {
  const out = [];
  if (got.installCalls !== 1) out.push(`handleFirmwareInstall called once; got ${got.installCalls}`);
  else if (!got.sameReq) out.push('handleFirmwareInstall was given the same request and a response');
  // The route awaits the install (story #110), so either failure comes back as its promise's rejection.
  const want = how === 'throw' ? 'MARKED-INSTALL-THROW' : 'MARKED-INSTALL-REJECT';
  if (got.threw) out.push(`the route threw nothing there and then; threw ${show(got.threw)}`);
  if (got.rejected !== want) out.push(`the route's promise rejects with the stand-in's error; got ${show(got.rejected)}`);
  if (got.writes.length) out.push(`the route wrote nothing itself; got ${show(got.writes)}`);
  if (got.consoleCalls) out.push(`the route logged nothing; console was called ${got.consoleCalls} times`);
  return out;
}

const OFF_BODIES = [
  ['an empty body', { body: {} }],
  ['{ dryRun: true }', { body: { dryRun: true } }],
  ['{ pass1: true, pass2: false }', { body: { pass1: true, pass2: false } }],
  ['{ pass1: false, pass2: true }', { body: { pass1: false, pass2: true } }],
  ['no body', { noBody: true }],
];

// ── AC1 and AC2 ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('FR1: with `off`, each registration\'s handler, alone, answers an empty body 409 { success: false, code: local-trust-off, error } and hands nothing on', async () => {
  routeModule();
  const { firmware, child } = await bothAnswer([{ trust: 'off', body: {} }]);
  for (const [name, got] of [['the firmware registration', firmware[0]], ['the firmware registration, in a child', child[0]]]) {
    const p = refusalProblems(got);
    assert(p.length === 0, `${name}: ${p.join('; ')}`);
  }
});

test('FR2: with `off`, the same answer for a dry run, for each single pass, and for a request with no body', async () => {
  routeModule();
  const cases = OFF_BODIES.map(([, c]) => ({ trust: 'off', ...c }));
  const { firmware, child } = await bothAnswer(cases);
  const wrong = [];
  OFF_BODIES.forEach(([label], i) => {
    for (const [name, got] of [['firmware', firmware[i]], ['child', child[i]]]) {
      const p = refusalProblems(got);
      if (p.length) wrong.push(`${name} / ${label}: ${p.join('; ')}`);
      else if (show(got.json) !== show(firmware[0].json)) wrong.push(`${name} / ${label}: the same body as the empty body's; got ${show(got.json)}`);
    }
  });
  assert(wrong.length === 0, wrong.join(`${NL}        `));
});

test('FR3: the error is AC2\'s sentence, word for word; with a marker in every other variable, the headers and the body, the answer holds no marker', async () => {
  routeModule();
  const marked = {
    trust: 'off',
    markEnv: true,
    headers: { 'x-marker': 'MARKER-HEADER', 'user-agent': 'MARKER-AGENT', host: 'marker.example.test' },
    body: { versionId: 'MARKER-BODY', dryRun: 'MARKER-DRY', note: 'MARKER-NOTE' },
  };
  const { firmware, child } = await bothAnswer([{ trust: 'off', body: {} }, marked]);
  for (const [name, got] of [['firmware', firmware], ['child', child]]) {
    assert(got[0].json && got[0].json.error === MESSAGE, `${name}: the error is AC2's sentence; got ${show(got[0].json && got[0].json.error)}`);
    const p = refusalProblems(got[1]);
    assert(p.length === 0, `${name}, marked: ${p.join('; ')}`);
    const text = show(got[1].json);
    assert(!/MARKER|marker\.example/i.test(text), `${name}: the answer holds nothing from the environment or the request; got ${text}`);
    assert(text === show(got[0].json), `${name}: the marked answer is the plain one; got ${text}`);
  }
  assert(MESSAGE.includes('TAPESTRY_LOCAL_TRUST') && MESSAGE.includes('lifecycle seed-firmware'), 'the sentence names the setting and lifecycle seed-firmware');
});

// ── AC3 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The non-comment lines of a JavaScript file. */
function codeLines(abs) {
  return read(abs).split(NL).filter((l) => { const t = l.trim(); return t && !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*'); });
}

const JS = /\.(c|m)?js$/;

test('FR4-FR5: the firmware registration registers the export of src/api/firmware/installRoute.js for POST /api/firmware/install, once, and passes it no handler of its own; the normalize routes name no install route; under src/ and bin/ only install.js and installRoute.js name handleFirmwareInstall', async () => {
  const { firmwareInstallRoute } = routeModule();
  assert(typeof firmwareInstallRoute === 'function', `installRoute.js exports firmwareInstallRoute, a function; got ${typeof firmwareInstallRoute}`);
  const posted = firmwareRegistration();
  assert(posted.length === 1, `the firmware registration registers it once; got ${posted.length}`);
  assert(posted[0] === firmwareInstallRoute, 'the firmware registration passes the export of installRoute.js');
  const out = childAnswers([]);
  assert(out.isRouteExport === true, 'in a child, with the firmware\'s files carried, the firmware registration passes the export of installRoute.js');
  const fw = read(FW_API);
  assert(!/app\.post\(\s*['"`]\/api\/firmware\/install['"`]\s*,\s*handleFirmwareInstall\s*\)/.test(fw), `${rel(FW_API)} passes handleFirmwareInstall to app.post`);
  const normalize = S.stripComments(read(NORMALIZE));
  assert(!normalize.includes('/api/firmware/install') && !normalize.includes('installRoute'), `${rel(NORMALIZE)} names no install route (ADR 0112 Decision 6)`);
  // A registration anywhere the server loads code from, the entrypoint in bin/ included, which Express would reach
  // before src/api's, would put the unguarded handler back.
  const naming = ['src', 'bin'].flatMap((d) => filesUnder(path.join(ROOT, d)))
    .filter((f) => (JS.test(f) ? codeLines(f).some((l) => l.includes('handleFirmwareInstall')) : read(f).includes('handleFirmwareInstall')))
    .map(rel)
    .sort();
  assert(show(naming) === show([rel(ROUTE_FILE), rel(INSTALL)].sort()), `under src/ and bin/ only src/firmware/install.js and src/api/firmware/installRoute.js name handleFirmwareInstall; got ${show(naming)}`);
});

// ── AC4 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const ON_VALUES = [null, '', 'on', 'OFF', 'Off', 'false', '0', 'off '];
const label = (v) => (v === null ? 'unset' : show(v));

const FAILURES = ['throw', 'reject'];

test('FR6: with the setting unset and every value but `off`, each registration hands the same request to handleFirmwareInstall once and answers what it answered, a dry run with list not-run, logging nothing; an install that throws or rejects comes through as it was', async () => {
  routeModule();
  const cases = ON_VALUES.map((trust) => ({ trust, body: DRY }))
    .concat(FAILURES.map((install) => ({ trust: null, install, body: DRY })));
  const { firmware, child } = await bothAnswer(cases);
  const wrong = [];
  ON_VALUES.forEach((v, i) => {
    for (const [name, got] of [['firmware', firmware[i]], ['child', child[i]]]) {
      const p = handOnProblems(got);
      if (p.length) wrong.push(`${name} / ${label(v)}: ${p.join('; ')}`);
    }
  });
  FAILURES.forEach((how, j) => {
    const i = ON_VALUES.length + j;
    for (const [name, got] of [['firmware', firmware[i]], ['child', child[i]]]) {
      const p = failedHandOnProblems(got, how);
      if (p.length) wrong.push(`${name} / unset, the install ${how === 'throw' ? 'throws' : 'rejects'}: ${p.join('; ')}`);
    }
  });
  assert(wrong.length === 0, wrong.join(`${NL}        `));
});

test('FR7: one loaded route, three calls: unset hands on, `off` refuses, deleted again hands on', async () => {
  routeModule();
  const cases = [{ trust: null, body: DRY }, { trust: 'off' }, { trust: null, body: DRY }];
  const { firmware, child } = await bothAnswer(cases);
  for (const [name, got] of [['firmware', firmware], ['child', child]]) {
    const a = handOnProblems(got[0]);
    const b = refusalProblems(got[1]);
    const c = handOnProblems(got[2]);
    assert(a.length === 0, `${name}, unset: ${a.join('; ')}`);
    assert(b.length === 0, `${name}, off: ${b.join('; ')}`);
    assert(c.length === 0, `${name}, deleted again: ${c.join('; ')}`);
  }
});

test('FR8: installRoute.js calls localTrustOn() inside its exported function and reads process.env nowhere itself', () => {
  routeModule();
  const src = read(ROUTE_FILE);
  const code = codeLines(ROUTE_FILE).join(NL);
  assert(/require\(\s*['"]\.\.\/\.\.\/lib\/instance-access['"]\s*\)/.test(src), 'installRoute.js asks src/lib/instance-access.js');
  assert(/require\(\s*['"]\.\.\/\.\.\/firmware\/install['"]\s*\)/.test(src), 'installRoute.js requires src/firmware/install.js');
  assert(!code.includes('process.env'), 'installRoute.js reads process.env nowhere');
  const start = src.indexOf('function firmwareInstallRoute(');
  assert(start >= 0, 'installRoute.js declares function firmwareInstallRoute(');
  const end = src.indexOf(NL + '}', start);
  const body = src.slice(start, end);
  assert((src.match(/localTrustOn\(\)/g) || []).length === 1 && body.includes('localTrustOn()'), 'one call of localTrustOn(), inside firmwareInstallRoute');
  assert(/module\.exports\s*=\s*\{[^}]*\bfirmwareInstallRoute\b[^}]*\}/.test(src), 'installRoute.js exports firmwareInstallRoute');
});

// ── AC8: the file in front of which the refusal stands ──────────────────────────────────────────────────────────────

test('FR9: src/firmware/install.js still exports handleFirmwareInstall and still answers res.json({ success: true, ...result })', () => {
  const src = read(INSTALL);
  assert(/module\.exports = \{[^}]*\bhandleFirmwareInstall\b[^}]*\}/.test(src), 'install.js exports handleFirmwareInstall');
  assert(src.includes('res.json({ success: true, ...result })'), 'install.js holds res.json({ success: true, ...result })');
});

// ── AC5: after the central check ────────────────────────────────────────────────────────────────────────────────────

const session = (pubkey) => ({ authenticated: true, pubkey });
const LOOPBACK = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const FAR = '203.0.113.9';
const FORWARDED = { 'x-forwarded-for': '203.0.113.7' };
const CALLERS = Object.freeze({ visitor: {}, stranger: session(STRANGER), admin: session(ADMIN), owner: session(OWNER) });

/** One request through the real central check, then, only when it called next(), the firmware registration's handler. */
async function throughTheCheck(handler, { peer, headers = {}, sess = {}, body = {} }) {
  const req = {
    method: 'POST', path: PATH, url: PATH, originalUrl: PATH,
    headers: { ...headers },
    ip: peer,
    connection: { remoteAddress: peer },
    socket: { remoteAddress: peer },
    session: { ...sess },
    body,
    params: {}, query: {},
    app: { handle: () => { throw new Error('the route handed a request to the app'); } },
  };
  const res = { statusCode: null, body: null, status(c) { this.statusCode = c; return this; }, json(o) { this.body = o; return this; } };
  let passed = false;
  const { authMiddleware } = require(AUTH);
  await quietly(() => authMiddleware(req, res, () => { passed = true; }));
  record.install.length = 0;
  record.bridge.length = 0;
  let returned = null;
  if (passed) returned = await handler(req, res);
  return { passed, status: res.statusCode, body: res.body, installCalls: record.install.length, bridgeCalls: record.bridge.length, handedOn: returned === MARKER, answered: !!(res.body && res.body.list && res.body.list.state === 'not-run') };
}

const NAMES_THE_SETTING = /TAPESTRY_LOCAL_TRUST|local trust|seed-firmware/i;

/** Every way the four callers' answers from `where` differ from AC5's, with the setting `off`. */
async function offAnswers(handler, where) {
  const wrong = [];
  const v = await throughTheCheck(handler, { ...where, sess: CALLERS.visitor });
  if (v.passed || v.status !== 401 || !v.body || v.body.error !== VISITOR_401) wrong.push(`no session: 401 ${show(VISITOR_401)} and never reached; got ${show(v)}`);
  if (NAMES_THE_SETTING.test(show(v.body))) wrong.push(`no session: the body names neither the setting nor seed-firmware; got ${show(v.body)}`);
  const s = await throughTheCheck(handler, { ...where, sess: CALLERS.stranger });
  if (s.passed || s.status !== 403) wrong.push(`a stranger: 403 and never reached; got ${show(s)}`);
  if (NAMES_THE_SETTING.test(show(s.body))) wrong.push(`a stranger: the body names neither the setting nor seed-firmware; got ${show(s.body)}`);
  const a = await throughTheCheck(handler, { ...where, sess: CALLERS.admin });
  if (a.passed || a.status !== 403 || !a.body || a.body.error !== ADMIN_403) wrong.push(`an admin: 403 ${show(ADMIN_403)} by the central check, and never reached; got ${show(a)}`);
  if (NAMES_THE_SETTING.test(show(a.body))) wrong.push(`an admin: the body names neither the setting nor seed-firmware; got ${show(a.body)}`);
  const r = await throughTheCheck(handler, { ...where, sess: CALLERS.owner });
  const ok = r.passed && r.status === 409 && r.body && r.body.code === 'local-trust-off' && r.body.success === false
    && r.body.error === MESSAGE && r.installCalls === 0 && r.bridgeCalls === 0;
  if (!ok) wrong.push(`owner: reaches the route and receives the 409; got ${show(r)}`);
  return wrong;
}

test('FR10: with `off`, from each loopback peer with no header: no session 401, a stranger and an admin 403 by the central check; the owner reaches the route and receives the 409', async () => {
  routeModule();
  const handler = firmwareHandler();
  const wrong = [];
  await withEnv({ [TRUST]: 'off' }, async () => {
    for (const peer of LOOPBACK) for (const w of await offAnswers(handler, { peer })) wrong.push(`${peer}: ${w}`);
  });
  assert(wrong.length === 0, wrong.join(`${NL}        `));
});

test('FR11: with `off`, the same four callers through a forwarding header and from a non-loopback peer answer the same', async () => {
  routeModule();
  const handler = firmwareHandler();
  const wrong = [];
  const wheres = [
    ...LOOPBACK.map((peer) => [`${peer} with X-Forwarded-For`, { peer, headers: FORWARDED }]),
    [`${FAR}, no header`, { peer: FAR }],
  ];
  await withEnv({ [TRUST]: 'off' }, async () => {
    for (const [lab, where] of wheres) for (const w of await offAnswers(handler, where)) wrong.push(`${lab}: ${w}`);
  });
  assert(wrong.length === 0, wrong.join(`${NL}        `));
});

test('FR12: with the setting unset: no session through a forwarding header is 401, a stranger and an admin 403; the owner and a loopback caller with no header reach the install', async () => {
  routeModule();
  const handler = firmwareHandler();
  const wrong = [];
  await withEnv({ [TRUST]: undefined }, async () => {
    const v = await throughTheCheck(handler, { peer: '127.0.0.1', headers: FORWARDED });
    if (v.passed || v.status !== 401 || !v.body || v.body.error !== VISITOR_401) wrong.push(`no session, forwarded: 401 and never reached; got ${show(v)}`);
    const s = await throughTheCheck(handler, { peer: '127.0.0.1', headers: FORWARDED, sess: CALLERS.stranger });
    if (s.passed || s.status !== 403) wrong.push(`a stranger, forwarded: 403 and never reached; got ${show(s)}`);
    const a = await throughTheCheck(handler, { peer: '127.0.0.1', headers: FORWARDED, sess: CALLERS.admin, body: DRY });
    if (a.passed || a.status !== 403 || !a.body || a.body.error !== ADMIN_403 || a.installCalls !== 0) wrong.push(`an admin, forwarded: 403 ${show(ADMIN_403)} and never reached (ADR 0125); got ${show(a)}`);
    for (const [lab, where] of [      ['the owner, forwarded', { peer: '127.0.0.1', headers: FORWARDED, sess: CALLERS.owner, body: DRY }],
      ...LOOPBACK.map((peer) => [`${peer}, no header, no session`, { peer, body: DRY }]),
    ]) {
      const r = await throughTheCheck(handler, where);
      if (!(r.passed && r.installCalls === 1 && r.answered && r.status === 200)) wrong.push(`${lab}: reaches the stand-in install; got ${show(r)}`);
    }
  });
  assert(wrong.length === 0, wrong.join(`${NL}        `));
});

test('FR13: the route table gives POST /api/firmware/install to the owner alone, as an action (ADR graph-operations-first-slice/0125 Decision 1)', () => {
  const { ROUTE_ACCESS, resolveRouteAccess } = require(ROUTES);
  assert(show(ROUTE_ACCESS[`POST ${PATH}`]) === show({ access: 'owner-only', kind: 'action' }), `the entry is the owner's alone, an action; got ${show(ROUTE_ACCESS[`POST ${PATH}`])}`);
  assert(resolveRouteAccess('POST', PATH) === 'owner-only', `resolves to owner-only; got ${resolveRouteAccess('POST', PATH)}`);
});

// ── AC6 and AC7 ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('FR14: src/api/openapi.yaml lists 200, 401, 403 and 409 for POST /api/firmware/install; the 409 gives its code, the setting, who gets it and lifecycle seed-firmware; the operation says when it is given', () => {
  const doc = yaml.load(read(OPENAPI));
  const op = doc && doc.paths && doc.paths[PATH] && doc.paths[PATH].post;
  assert(op && op.responses, `the description has POST ${PATH} with its responses`);
  const codes = Object.keys(op.responses).map(String).sort();
  for (const c of ['200', '401', '403', '409']) assert(codes.includes(c), `it lists ${c}; lists ${show(codes)}`);
  const r = op.responses['409'];
  const d = String(r.description || '');
  for (const words of ['local-trust-off', `${TRUST}=off`, 'Given to the owner, for every body, a dry run included.', 'lifecycle seed-firmware']) {
    assert(d.includes(words), `the 409's description holds ${show(words)}; got ${show(d)}`);
  }
  const schema = r.content && r.content['application/json'] && r.content['application/json'].schema;
  const props = (schema && schema.properties) || {};
  assert(show(Object.keys(props).sort()) === show(['code', 'error', 'success']), `the 409's body has success, code and error; got ${show(Object.keys(props))}`);
  assert(props.code.example === 'local-trust-off', `the 409's code example is local-trust-off; got ${show(props.code.example)}`);
  assert(props.success.example === false, `the 409's success example is false; got ${show(props.success.example)}`);
  const od = String(op.description || '');
  for (const words of [`${TRUST}=off the owner is answered 409`, 'nothing is installed', 'lifecycle seed-firmware']) {
    assert(od.includes(words), `the operation's description holds ${show(words)}; got ${show(od)}`);
  }
});

test('FR15: the TAPESTRY_LOCAL_TRUST row of CONFIGURATION.md says the route refuses the owner with a 409, the install\'s line of DEVELOPMENT.md that it refuses with a 409, and each points to lifecycle seed-firmware', () => {
  const row = read(CONFIG_DOC).split(NL).find((l) => l.startsWith(`| \`${TRUST}\``));
  const line = read(DEV_DOC).split(NL).find((l) => l.includes(`POST ${PATH}`));
  for (const [name, text, says] of [
    ['CONFIGURATION.md', row, `With \`off\`, \`POST ${PATH}\` refuses the owner, the one signed-in caller it takes, with a 409`],
    ['DEVELOPMENT.md', line, 'with local trust off refuses with a 409 and installs nothing'],
  ]) {
    assert(text, `${name} has the line`);
    assert(text.includes(says), `${name}: says ${show(says)}; got ${show(text)}`);
    assert(text.includes('lifecycle seed-firmware'), `${name}: names lifecycle seed-firmware; got ${show(text)}`);
    assert(!text.includes('answers success'), `${name}: never says the route answers success; got ${show(text)}`);
    assert(!/\b(?!409\b)[45]\d\d\b/.test(text), `${name}: names no status but 409; got ${show(text)}`);
  }
});

// ── AC8: the container ──────────────────────────────────────────────────────────────────────────────────────────────

const NAMING_DIRS = ['docker', 'setup', 'systemd', 'deploy'];
const NAMING_FILES = ['Dockerfile', 'docker-compose.yml', 'config/brainstorm.conf.template', 'docker-compose.dev.yml', 'docker-compose.override-example.yml'];

test('FR16: no file of the container\'s start names TAPESTRY_LOCAL_TRUST', () => {
  for (const d of NAMING_DIRS) assert(filesUnder(path.join(ROOT, d)).length > 0, `${d}/ is there to read`);
  for (const f of NAMING_FILES) assert(fs.existsSync(path.join(ROOT, f)), `${f} is there to read`);
  const files = [...NAMING_DIRS.flatMap((d) => filesUnder(path.join(ROOT, d))), ...NAMING_FILES.map((f) => path.join(ROOT, f))];
  const naming = files.filter((f) => read(f).includes(TRUST)).map(rel);
  assert(naming.length === 0, `no container file names ${TRUST}; these do: ${show(naming)}`);
});

// ── The suite's own environment ─────────────────────────────────────────────────────────────────────────────────────

/** A stand-in module for require.cache. */
function standIn(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  return m;
}

/**
 * The stand-in for install.js goes in require.cache before the suite loads anything, and the modules that bind it at
 * load (the firmware registration and installRoute.js) are loaded fresh; each entry is put back afterwards, as are the
 * settings module the owner and admin come from, and every variable the suite sets.
 */
async function runAll() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-install-trust-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, [`export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"'].join(NL) + NL);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const ids = [INSTALL, FW_API, ROUTE_FILE, SETTINGS_MODULE, EDITS].map((f) => { try { return require.resolve(f); } catch { return f; } });
  const saved = ids.map((id) => require.cache[id]);
  for (const id of ids) delete require.cache[id];
  require.cache[ids[0]] = standIn(ids[0], STAND_IN);
  require.cache[ids[4]] = standIn(ids[4], { readFirmwareEdits: async () => ({ count: 0, nodes: 0, relationships: 0, first: [], more: 0 }) });
  try {
    return await withEnv({ BRAINSTORM_CONF_PATH: conf, TAPESTRY_SETTINGS_PATH: settings, [TRUST]: undefined }, () => run());
  } finally {
    ids.forEach((id, i) => { if (saved[i]) require.cache[id] = saved[i]; else delete require.cache[id]; });
    fs.rmSync(dir, { recursive: true, force: true });
    if (childDir) { fs.rmSync(childDir, { recursive: true, force: true }); childDir = null; }
  }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
