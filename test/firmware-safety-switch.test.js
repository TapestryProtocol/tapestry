'use strict';
/**
 * firmware-safety-switch #2: the owner's firmware safety switch — its reader, its two routes, who may use them, the
 * general settings routes that never write it, and the docs that say what it does.
 *
 * Story: engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.md (AC-1 to AC-4, AC-11)
 * ADR:   engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md (§ 1, § 7)
 * Plan:  engineering-team/stories/firmware-safety-switch/2-safety-switch-and-firmware-guards.test-plan.md
 * The locks, the reads, the load-bearing few and the delete notes are in
 * test/operations/graph/firmware-safety-locks.test.js.
 *
 * Classes:
 *   R — the reader, readFirmwareSafety() and isFirmwareSafetyOn() (ADR § 1's three rows), in a CHILD process per
 *       scenario with a temp settings file (TAPESTRY_SETTINGS_PATH, fixed when src/config/settings.js loads), a temp
 *       brainstorm.conf (BRAINSTORM_CONF_PATH) and a temp base folder (BRAINSTORM_BASE_DIR). Nothing under /etc or
 *       /var/lib is read or written.
 *   E — the two handlers, GET and PUT /api/firmware-safety (ADR § 1, "The routes"), called with mock req/res in the
 *       same kind of child.
 *   A — who may use the routes: the route table, pure, the registration in src/api/index.js, and the REAL
 *       authMiddleware through test/helpers/accessHarness.js (mode 'middleware').
 *   S — the general settings routes never write firmwareSafety (ADR § 1, "The general settings routes"), through
 *       accessHarness (mode 'handlers').
 *   U — the docs (ADR § 7): openapi.yaml, the operations catalog, the agents' skill, BIBLE and CONFIGURATION.md.
 *       Source sentinels, in the style of publish-switch-owner.test.js's U cases.
 *
 * Everything here fails against the code before this story except the cases marked (regression): there is no module,
 * no route, no table entry, no settings refusal and no docs.
 *
 * Nothing here signs, writes a key, reaches a stack or reads the live instance. Safe to run anywhere.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const SWITCH = path.join(REPO, 'src/api/firmware-safety/index.js');
const SWITCH_REL = 'src/api/firmware-safety/index.js';
const API_INDEX = path.join(REPO, 'src/api/index.js');
const DEFAULTS = path.join(REPO, 'src/config/defaults.json');
const ROUTE_ACCESS = path.join(REPO, 'src/middleware/routeAccess.js');
const OPENAPI = path.join(REPO, 'src/api/openapi.yaml');
const CATALOG = path.join(REPO, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(REPO, 'clients/cli/skill/SKILL.md');
const BIBLE = path.join(REPO, 'BIBLE.md');
const CONFIGURATION = path.join(REPO, 'docs/CONFIGURATION.md');
const HARNESS = path.join(REPO, 'test/helpers/accessHarness.js');

// Fixture keys, never live ones.
const OWNER = 'bb'.repeat(32);
const ADMIN = 'ad'.repeat(32);
const CUSTOMER = 'cc'.repeat(32);
const GUEST = 'c1'.repeat(32);

// ADR firmware-safety-switch/0002, word for word.
const BAD_BODY = 'Send { "on": true } or { "on": false }.';
const GENERAL_REFUSAL = 'Firmware safety has a route of its own: PUT /api/firmware-safety.';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }
const show = (v) => JSON.stringify(v);

/* ───────────────────────── the child runner (R, E) ───────────────────────── */

// Runs in a fresh process, so each scenario's settings path and conf path are read when the modules load.
const CHILD = `
'use strict';
const fs = require('fs'); const path = require('path'); const Module = require('module');
const ROOT = process.env.FS_REPO; const spec = JSON.parse(process.env.FS_SPEC);
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};
const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const orig = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(PREFIX)) request = path.join(ROOT, request.slice(PREFIX.length));
  return orig.call(this, request, ...rest);
};
const file = process.env.TAPESTRY_SETTINGS_PATH;
const read = () => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const mockRes = () => { const r = { statusCode: 200, body: undefined }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const out = { results: [], error: null, loadError: null };
(async () => {
  let fsw = null;
  try { fsw = require(path.join(ROOT, 'src/api/firmware-safety')); } catch (e) { out.loadError = String((e && e.message) || e).split('\\n')[0]; }
  try {
    for (const s of spec.steps) {
      const has = (name) => fsw && typeof fsw[name] === 'function';
      if (s.op === 'read') out.results.push(has('readFirmwareSafety') ? fsw.readFirmwareSafety() : { missing: 'readFirmwareSafety' });
      else if (s.op === 'isOn') out.results.push(has('isFirmwareSafetyOn') ? fsw.isFirmwareSafetyOn() : { missing: 'isFirmwareSafetyOn' });
      else if (s.op === 'get') {
        if (!has('handleGetFirmwareSafety')) { out.results.push({ missing: 'handleGetFirmwareSafety' }); continue; }
        const res = mockRes();
        await fsw.handleGetFirmwareSafety({ method: 'GET', query: {}, session: {}, headers: {} }, res);
        out.results.push({ status: res.statusCode, body: res.body === undefined ? null : res.body, after: read() });
      } else if (s.op === 'put') {
        if (!has('handlePutFirmwareSafety')) { out.results.push({ missing: 'handlePutFirmwareSafety' }); continue; }
        const before = read(); const res = mockRes();
        await fsw.handlePutFirmwareSafety({ method: 'PUT', body: s.body, session: {}, headers: {} }, res);
        out.results.push({ status: res.statusCode, body: res.body === undefined ? null : res.body, before, after: read() });
      }
      else if (s.op === 'write') fs.writeFileSync(file, s.content);
      else if (s.op === 'remove') { try { fs.rmSync(file, { recursive: true, force: true }); } catch { /* none */ } }
      else if (s.op === 'mkdir') { try { fs.rmSync(file, { force: true }); } catch { /* none */ } fs.mkdirSync(file, { recursive: true }); }
      else throw new Error('unknown op ' + s.op);
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  process.stdout.write('\\n@@RESULT@@' + JSON.stringify(out));
})();
`;

/**
 * One scenario in a child. `settings` is an object (written as JSON), a string (written raw), 'DIR' (a folder at the
 * settings path, so the file exists and can't be read) or null (no file). `dir` reuses a folder from an earlier run
 * (its settings file kept), for a restart; `keep` leaves the folder for the caller to reuse.
 * → { results, loadError, dir }
 */
function runChild({ settings = null, steps, dir = null, keep = false }) {
  const d = dir || fs.mkdtempSync(path.join(os.tmpdir(), 'firmware-safety-'));
  const confFile = path.join(d, 'brainstorm.conf');
  const settingsFile = path.join(d, 'settings.json');
  if (!dir) {
    fs.writeFileSync(confFile, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
    if (settings === 'DIR') fs.mkdirSync(settingsFile);
    else if (settings !== null) fs.writeFileSync(settingsFile, typeof settings === 'string' ? settings : JSON.stringify(settings, null, 2) + NL);
  }
  const childEnv = { ...process.env, FS_REPO: REPO, FS_SPEC: JSON.stringify({ steps }), TAPESTRY_SETTINGS_PATH: settingsFile, BRAINSTORM_CONF_PATH: confFile, BRAINSTORM_BASE_DIR: d };
  const child = spawnSync(process.execPath, ['-e', CHILD], { cwd: REPO, env: childEnv, encoding: 'utf8', timeout: 60000 });
  const marker = String(child.stdout || '').lastIndexOf('@@RESULT@@');
  let data = null;
  if (marker >= 0) { try { data = JSON.parse(child.stdout.slice(marker + '@@RESULT@@'.length)); } catch { /* reported below */ } }
  if (!keep) { try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* temp */ } }
  assert(data, `the child produced no result (status ${child.status}; stderr: ${String(child.stderr || '').slice(0, 400)})`);
  assert(!data.error, `the child threw: ${String(data.error).slice(0, 600)}`);
  return { results: data.results, loadError: data.loadError, dir: d };
}

/** The module must load; a step that names a function the module lacks is reported by its name. */
function need(run, what) {
  assert(!run.loadError, `${SWITCH_REL} must exist and load (ADR § 1): ${run.loadError}`);
  const missing = run.results.find((r) => r && typeof r === 'object' && r.missing);
  assert(!missing, `${SWITCH_REL} must export ${missing && missing.missing}() (ADR § 1, ${what})`);
  return run.results;
}

const describe = (c) => (c.settings === null || c.settings === undefined ? 'no settings file' : c.settings === 'DIR' ? 'a folder where settings.json should be' : `settings ${show(c.settings)}`);

function expectReads(cases) {
  const wrong = [];
  for (const c of cases) {
    const [r, on] = need(runChild({ settings: c.settings === undefined ? null : c.settings, steps: [{ op: 'read' }, { op: 'isOn' }] }), 'the reader');
    const got = r && typeof r === 'object' ? { on: r.on, source: r.source } : r;
    if (show(got) !== show(c.want)) wrong.push(`${describe(c)}: readFirmwareSafety() must answer ${show(c.want)}, got ${show(r)}`);
    if (on !== c.want.on) wrong.push(`${describe(c)}: isFirmwareSafetyOn() must answer ${c.want.on}, got ${show(on)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
}

const OFF = { firmwareSafety: { on: false } };
const ON = { firmwareSafety: { on: true } };

/* ───────────────────────── R — the reader ───────────────────────── */

test('R1: with no choice stored, safety is on, source "default": no settings file, an empty one, one holding only other keys (AC-1, ADR § 1 row 3)', async () => {
  expectReads([
    { settings: null, want: { on: true, source: 'default' } },
    { settings: {}, want: { on: true, source: 'default' } },
    { settings: { adminPubkeys: [ADMIN], publishPolicy: { allowExternalPublish: false } }, want: { on: true, source: 'default' } },
  ]);
});

test('R2: the owner\'s choice, firmwareSafety.on a boolean, is read as it is, source "owner": off only when on === false (AC-3, ADR § 1 row 2)', async () => {
  expectReads([
    { settings: OFF, want: { on: false, source: 'owner' } },
    { settings: ON, want: { on: true, source: 'owner' } },
    { settings: { adminPubkeys: [ADMIN], firmwareSafety: { on: false } }, want: { on: false, source: 'owner' } },
  ]);
});

test('R3: a firmwareSafety that isn\'t an object holding a boolean on counts as no choice: safety on, source "default" (AC-1, ADR § 1 row 3)', async () => {
  expectReads([
    { settings: { firmwareSafety: false }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: 'off' }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: { on: 'false' } }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: { on: 0 } }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: { on: null } }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: {} }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: [false] }, want: { on: true, source: 'default' } },
    { settings: { firmwareSafety: null }, want: { on: true, source: 'default' } },
  ]);
});

test('R4: a settings file that exists but can\'t be read, can\'t be parsed or doesn\'t hold an object fails safe: safety on, source "unreadable" (AC-1, ADR § 1 row 1)', async () => {
  expectReads([
    { settings: '{ "firmwareSafety": { "on": fal', want: { on: true, source: 'unreadable' } },
    { settings: 'not json at all', want: { on: true, source: 'unreadable' } },
    { settings: 'null', want: { on: true, source: 'unreadable' } },
    { settings: '[]', want: { on: true, source: 'unreadable' } },
    { settings: '"off"', want: { on: true, source: 'unreadable' } },
    { settings: '42', want: { on: true, source: 'unreadable' } },
    { settings: 'false', want: { on: true, source: 'unreadable' } },
    { settings: 'DIR', want: { on: true, source: 'unreadable' } },
  ]);
});

test('R5: the reader reads the file at every call, with no cache, so a change reaches the next call in the same process with no restart (AC-3, ADR § 1)', async () => {
  const run = runChild({
    settings: { adminPubkeys: [ADMIN] },
    steps: [
      { op: 'read' },
      { op: 'write', content: JSON.stringify(OFF) }, { op: 'read' }, { op: 'isOn' },
      { op: 'write', content: JSON.stringify(ON) }, { op: 'read' }, { op: 'isOn' },
      { op: 'write', content: JSON.stringify(OFF) }, { op: 'read' },
      { op: 'write', content: '{broken' }, { op: 'read' },
      { op: 'remove' }, { op: 'read' },
    ],
  });
  const r = need(run, 'the reader');
  const pick = (x) => (x && typeof x === 'object' ? { on: x.on, source: x.source } : x);
  const got = r.map(pick);
  const want = [
    { on: true, source: 'default' },
    { on: false, source: 'owner' }, false,
    { on: true, source: 'owner' }, true,
    { on: false, source: 'owner' },
    { on: true, source: 'unreadable' },
    { on: true, source: 'default' },
  ];
  assert(show(got) === show(want), `in one process, across six changes to the file: expected ${show(want)}, got ${show(got)}`);
});

test('R6: defaults.json never carries firmwareSafety, so the key in settings.json always means the owner chose (ADR § 1)', async () => {
  let d = null;
  try { d = JSON.parse(safeRead(DEFAULTS)); } catch (e) { throw new Error(`src/config/defaults.json must parse: ${e.message}`); }
  assert(d && !Object.prototype.hasOwnProperty.call(d, 'firmwareSafety'), `src/config/defaults.json must not hold firmwareSafety; it holds ${show(d && d.firmwareSafety)}`);
});

/* ───────────────────────── E — the endpoints ───────────────────────── */

test('E1: GET /api/firmware-safety answers 200 { success: true, on, source } for each source (AC-2, ADR § 1)', async () => {
  const wrong = [];
  for (const c of [
    { settings: null, want: { success: true, on: true, source: 'default' } },
    { settings: { adminPubkeys: [ADMIN] }, want: { success: true, on: true, source: 'default' } },
    { settings: OFF, want: { success: true, on: false, source: 'owner' } },
    { settings: ON, want: { success: true, on: true, source: 'owner' } },
    { settings: '{broken', want: { success: true, on: true, source: 'unreadable' } },
  ]) {
    const [r] = need(runChild({ settings: c.settings, steps: [{ op: 'get' }] }), 'handleGetFirmwareSafety');
    if (r.status !== 200 || show(r.body) !== show(c.want)) wrong.push(`${describe(c)}: expected 200 ${show(c.want)}, got ${r.status} ${show(r.body)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('E2: PUT writes firmwareSafety: { on } to settings.json, keeps every other override, answers with the fresh read, and GET says so at once, either way (AC-3, ADR § 1)', async () => {
  const seed = { adminPubkeys: [ADMIN], aRelays: { aProfileRelays: ['wss://relay.example'] }, publishPolicy: { allowExternalPublish: false } };
  const run = runChild({
    settings: seed,
    steps: [{ op: 'put', body: { on: false } }, { op: 'get' }, { op: 'put', body: { on: true } }, { op: 'get' }],
  });
  const [off, getOff, on, getOn] = need(run, 'handlePutFirmwareSafety');
  const wantOff = { success: true, on: false, source: 'owner' };
  const wantOn = { success: true, on: true, source: 'owner' };
  assert(off.status === 200 && show(off.body) === show(wantOff), `PUT { on: false } must answer 200 ${show(wantOff)}; got ${off.status} ${show(off.body)}`);
  let saved = null; try { saved = JSON.parse(off.after); } catch { /* reported */ }
  assert(saved && saved.firmwareSafety && saved.firmwareSafety.on === false && Object.keys(saved.firmwareSafety).length === 1, `settings.json must hold firmwareSafety: { on: false } after the PUT; it holds ${off.after}`);
  for (const k of Object.keys(seed)) assert(show(saved[k]) === show(seed[k]), `the PUT must keep ${k}; the file holds ${off.after}`);
  assert(getOff.status === 200 && show(getOff.body) === show(wantOff), `GET straight after must answer ${show(wantOff)}; got ${show(getOff.body)}`);
  assert(on.status === 200 && show(on.body) === show(wantOn), `PUT { on: true } must answer 200 ${show(wantOn)}; got ${on.status} ${show(on.body)}`);
  assert(getOn.status === 200 && show(getOn.body) === show(wantOn), `GET straight after must answer ${show(wantOn)}; got ${show(getOn.body)}`);
});

test('E3: writing the value already held records the owner\'s choice: PUT { on: true } over no choice stores it, and the source becomes "owner" (ADR § 1)', async () => {
  const [put, get] = need(runChild({ settings: { adminPubkeys: [ADMIN] }, steps: [{ op: 'put', body: { on: true } }, { op: 'get' }] }), 'handlePutFirmwareSafety');
  assert(put.status === 200, `the PUT must succeed; got ${put.status} ${show(put.body)}`);
  let saved = null; try { saved = JSON.parse(put.after); } catch { /* reported */ }
  assert(saved && saved.firmwareSafety && saved.firmwareSafety.on === true, `settings.json must hold firmwareSafety: { on: true }; it holds ${put.after}`);
  assert(get.body && get.body.source === 'owner' && get.body.on === true, `the source must become "owner"; GET answered ${show(get.body)}`);
});

test('E4: a PUT whose body is not exactly { "on": <boolean> } is 400 bad-request, in the ADR\'s sentence, and changes nothing (ADR § 1)', async () => {
  const bodies = [{}, { on: 'false' }, { on: 0 }, { on: null }, { on: true, extra: 1 }, [false], { firmwareSafety: { on: false } }, { off: true }, 'false'];
  const seed = { adminPubkeys: [ADMIN], firmwareSafety: { on: true } };
  const r = need(runChild({ settings: seed, steps: bodies.map((body) => ({ op: 'put', body })) }), 'handlePutFirmwareSafety');
  const wrong = [];
  r.forEach((x, i) => {
    const b = x.body || {};
    if (x.status !== 400 || b.success !== false || b.code !== 'bad-request' || b.error !== BAD_BODY) wrong.push(`body ${show(bodies[i])}: expected 400 { success: false, code: "bad-request", error: ${show(BAD_BODY)} }, got ${x.status} ${show(x.body)}`);
    if (x.after !== x.before) wrong.push(`body ${show(bodies[i])}: settings.json must be unchanged; it became ${x.after}`);
  });
  assert(wrong.length === 0, wrong.join(NL));
});

test('E5: a PUT while settings.json can\'t be parsed, or doesn\'t hold an object, is 500 settings-unreadable, leaves the file exactly as it was, and answers no error\'s own words (ADR § 1)', async () => {
  const wrong = [];
  for (const content of ['{"adminPubkeys": ["ad', 'null', '[]', '"off"']) {
    const [x] = need(runChild({ settings: content, steps: [{ op: 'put', body: { on: false } }] }), 'handlePutFirmwareSafety');
    const b = x.body || {};
    if (!(x.status === 500 && b.success === false && b.code === 'settings-unreadable' && typeof b.error === 'string' && b.error.length > 0)) {
      wrong.push(`settings ${show(content)}: expected 500 { success: false, code: "settings-unreadable", error: <a sentence> }, got ${x.status} ${show(x.body)}`);
    }
    if (/Unexpected|JSON|position|does not hold an object|SyntaxError/.test(String(b.error))) wrong.push(`settings ${show(content)}: the answer must not carry the thrown error's message; got ${show(b.error)}`);
    if (x.after !== x.before) wrong.push(`settings ${show(content)}: the file must not be overwritten; it became ${x.after}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('E6: safety stays off across a restart, and nothing turns it on by itself: a second process reads the owner\'s off, and its reads leave the file as it was (AC-3)', async () => {
  const first = runChild({ settings: { adminPubkeys: [ADMIN] }, steps: [{ op: 'put', body: { on: false } }], keep: true });
  try {
    const [put] = need(first, 'handlePutFirmwareSafety');
    assert(put.status === 200, `the first process's PUT { on: false } must succeed; got ${put.status} ${show(put.body)}`);
    const second = runChild({ dir: first.dir, steps: [{ op: 'read' }, { op: 'get' }, { op: 'read' }], keep: true });
    const [r1, get, r2] = need(second, 'the reader');
    const want = { on: false, source: 'owner' };
    assert(show({ on: r1.on, source: r1.source }) === show(want) && show({ on: r2.on, source: r2.source }) === show(want), `after a restart the reader must answer ${show(want)} each time; got ${show(r1)} and ${show(r2)}`);
    assert(get.status === 200 && get.body && get.body.on === false, `after a restart GET must say off; got ${get.status} ${show(get.body)}`);
    assert(get.after === put.after, `reading must never write: the file must stay as the PUT left it; it became ${get.after}`);
  } finally {
    try { fs.rmSync(first.dir, { recursive: true, force: true }); } catch { /* temp */ }
  }
});

test('E7: no answer of the switch\'s module carries an error\'s own words: the failure-answers scan finds no site in it (ADR § 1, answerFailure)', async () => {
  const src = safeRead(SWITCH);
  assert(src, `${SWITCH_REL} must exist (ADR § 1)`);
  const { scanSource } = require('./helpers/failureAnswersScan');
  const sites = scanSource(SWITCH_REL, src);
  assert(sites.length === 0, `${SWITCH_REL} must answer no error binding, stderr or stdout (use answerFailure); the scan found ${show(sites)}`);
  assert(!/err(or)?\.message/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), `${SWITCH_REL} must not answer err.message`);
});

/* ───────────────────────── A — who may use the routes ───────────────────────── */

test('A1: the route table makes GET /api/firmware-safety an owner read (owner, admins, local) and PUT an owner-only action (owner, local) (AC-2, AC-3, ADR § 1)', async () => {
  const ra = require(ROUTE_ACCESS);
  const get = ra.ROUTE_ACCESS['GET /api/firmware-safety'];
  const put = ra.ROUTE_ACCESS['PUT /api/firmware-safety'];
  const wrong = [];
  if (!(get && get.access === 'owner' && get.kind === 'read')) wrong.push(`ROUTE_ACCESS['GET /api/firmware-safety'] must be OWNER_READ { access: 'owner', kind: 'read' }; it is ${show(get)}`);
  if (!(put && put.access === 'owner-only' && put.kind === 'action')) wrong.push(`ROUTE_ACCESS['PUT /api/firmware-safety'] must be OWNER_ONLY_ACTION { access: 'owner-only', kind: 'action' }; it is ${show(put)}`);
  if (ra.resolveRouteAccess('GET', '/api/firmware-safety') !== 'owner') wrong.push(`resolveRouteAccess('GET', '/api/firmware-safety') must be 'owner'; it is ${show(ra.resolveRouteAccess('GET', '/api/firmware-safety'))}`);
  if (ra.resolveRouteAccess('PUT', '/api/firmware-safety') !== 'owner-only') wrong.push(`resolveRouteAccess('PUT', '/api/firmware-safety') must be 'owner-only'; it is ${show(ra.resolveRouteAccess('PUT', '/api/firmware-safety'))}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('A2: src/api/index.js registers both routes on the switch\'s own handlers (ADR Implementation notes)', async () => {
  const src = safeRead(API_INDEX);
  const wrong = [];
  if (!/app\.get\(\s*['"]\/api\/firmware-safety['"]\s*,\s*[\w.]*handleGetFirmwareSafety\b/.test(src)) wrong.push("app.get('/api/firmware-safety', …handleGetFirmwareSafety)");
  if (!/app\.put\(\s*['"]\/api\/firmware-safety['"]\s*,\s*[\w.]*handlePutFirmwareSafety\b/.test(src)) wrong.push("app.put('/api/firmware-safety', …handlePutFirmwareSafety)");
  if (!/require\(\s*['"]\.\/firmware-safety['"]\s*\)/.test(src)) wrong.push("require('./firmware-safety')");
  assert(wrong.length === 0, `src/api/index.js must hold: ${wrong.join('; ')}`);
});

let MRUN = null;
function middlewareRun() {
  if (MRUN) return MRUN;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'firmware-safety-access-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const CALLERS = ['owner', 'admin', 'customer', 'guest', 'signedOut', 'local'];
  const spec = {
    mode: 'middleware',
    routes: [{ method: 'PUT', path: '/api/firmware-safety' }, { method: 'GET', path: '/api/firmware-safety' }],
    callers: {
      owner: { session: { authenticated: true, pubkey: OWNER }, proxied: true },
      admin: { session: { authenticated: true, pubkey: ADMIN }, proxied: true },
      customer: { session: { authenticated: true, pubkey: CUSTOMER }, proxied: true },
      guest: { session: { authenticated: true, pubkey: GUEST }, proxied: true },
      signedOut: { session: null, proxied: true },
      local: { session: null, proxied: false },
    },
    customers: [CUSTOMER],
    requests: [
      ...CALLERS.map((c) => ({ id: `put-${c}`, method: 'PUT', url: '/api/firmware-safety', caller: c, body: { on: false } })),
      ...CALLERS.map((c) => ({ id: `get-${c}`, method: 'GET', url: '/api/firmware-safety', caller: c })),
    ],
    timeoutMs: 60000,
  };
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = { ...process.env, TAPESTRY_SETTINGS_PATH: settings, BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: dir };
  const child = spawnSync(process.execPath, [HARNESS, specFile, outFile], { cwd: REPO, env, encoding: 'utf8', timeout: 90000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported by the tests */ }
  const byId = new Map();
  if (data) for (const r of data.results) byId.set(r.id, r);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp */ }
  MRUN = { child, data, byId };
  return MRUN;
}
function m(id) {
  const run = middlewareRun();
  const r = run.byId.get(id);
  assert(r, `no harness result for ${id} (harness error: ${run.data && run.data.error}; stderr: ${String(run.child.stderr || '').slice(0, 300)})`);
  return r;
}
function expectAccess(rows) {
  const wrong = [];
  for (const [id, wantStatus, wantReached] of rows) {
    const r = m(id);
    if (r.status !== wantStatus || r.reached !== wantReached) wrong.push(`${id}: expected ${wantStatus}${wantReached ? ' and the handler reached' : ', handler not reached'}; got ${r.status}, reached ${r.reached} ${show(r.body)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
}

test('A3: through the real authMiddleware, only the owner and a call from the instance itself reach the PUT; an admin, a customer and a guest get 403, a signed-out visitor 401 (AC-3, the owner\'s ruling 1)', async () => {
  expectAccess([
    ['put-owner', 200, true], ['put-local', 200, true],
    ['put-admin', 403, false], ['put-customer', 403, false], ['put-guest', 403, false], ['put-signedOut', 401, false],
  ]);
});

test('A4: through the real authMiddleware, the owner, an admin and a call from the instance itself reach the GET; a customer and a guest get 403, a signed-out visitor 401 (AC-2, the owner\'s ruling 2)', async () => {
  expectAccess([
    ['get-owner', 200, true], ['get-admin', 200, true], ['get-local', 200, true],
    ['get-customer', 403, false], ['get-guest', 403, false], ['get-signedOut', 401, false],
  ]);
});

/* ───────────────────────── S — the general settings routes ───────────────────────── */

let SRUN = null;
function settingsRun() {
  if (SRUN) return SRUN;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'firmware-safety-settings-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  const seed = { adminPubkeys: [ADMIN] };
  const seedSet = { adminPubkeys: [ADMIN], firmwareSafety: { on: false } };
  fs.writeFileSync(settings, JSON.stringify(seed));
  const patch = { firmwareSafety: { on: false } };
  const spec = {
    mode: 'handlers',
    callers: {
      owner: { session: { authenticated: true, pubkey: OWNER } },
      admin: { session: { authenticated: true, pubkey: ADMIN } },
      local: { session: null, localTrusted: true },
    },
    customers: [],
    scenarios: [
      { id: 'update-owner', kind: 'settings-update', caller: 'owner', seedSettings: seed, body: patch },
      { id: 'update-admin', kind: 'settings-update', caller: 'admin', seedSettings: seed, body: patch },
      { id: 'update-local', kind: 'settings-update', caller: 'local', seedSettings: seed, body: patch },
      { id: 'update-owner-on', kind: 'settings-update', caller: 'owner', seedSettings: seedSet, body: { firmwareSafety: { on: true } } },
      { id: 'update-admin-mixed', kind: 'settings-update', caller: 'admin', seedSettings: seed, body: { ...patch, aRelays: { aProfileRelays: ['wss://relay.example'] } } },
      { id: 'reset-owner-key', kind: 'settings-reset', caller: 'owner', seedSettings: seedSet, params: { keyPath: 'firmwareSafety' } },
      { id: 'reset-owner-leaf', kind: 'settings-reset', caller: 'owner', seedSettings: seedSet, params: { keyPath: 'firmwareSafety.on' } },
      { id: 'reset-admin-key', kind: 'settings-reset', caller: 'admin', seedSettings: seedSet, params: { keyPath: 'firmwareSafety' } },
      { id: 'reset-admin-leaf', kind: 'settings-reset', caller: 'admin', seedSettings: seedSet, params: { keyPath: 'firmwareSafety.on' } },
      { id: 'reset-local-key', kind: 'settings-reset', caller: 'local', seedSettings: seedSet, params: { keyPath: 'firmwareSafety' } },
      { id: 'reset-local-leaf', kind: 'settings-reset', caller: 'local', seedSettings: seedSet, params: { keyPath: 'firmwareSafety.on' } },
      { id: 'other-admin', kind: 'settings-update', caller: 'admin', seedSettings: seedSet, body: { aRelays: { aProfileRelays: ['wss://relay.example'] } } },
      { id: 'other-owner', kind: 'settings-update', caller: 'owner', seedSettings: seedSet, body: { aRelays: { aProfileRelays: ['wss://relay.example'] } } },
    ],
    timeoutMs: 60000,
  };
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = { ...process.env, TAPESTRY_SETTINGS_PATH: settings, BRAINSTORM_CONF_PATH: conf, BRAINSTORM_BASE_DIR: dir };
  const child = spawnSync(process.execPath, [HARNESS, specFile, outFile], { cwd: REPO, env, encoding: 'utf8', timeout: 90000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported by the tests */ }
  const byId = new Map();
  if (data) for (const r of data.results) byId.set(r.id, r);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp */ }
  SRUN = { child, data, byId };
  return SRUN;
}
function s(id) {
  const run = settingsRun();
  const r = run.byId.get(id);
  assert(r, `no harness result for ${id} (harness error: ${run.data && run.data.error}; stderr: ${String(run.child.stderr || '').slice(0, 300)})`);
  return r;
}
function expectRefused(ids) {
  const wrong = [];
  for (const id of ids) {
    const r = s(id);
    if (r.status !== 403 || !r.body || r.body.error !== GENERAL_REFUSAL) wrong.push(`${id}: expected 403 with error ${show(GENERAL_REFUSAL)}, got ${r.status} ${show(r.body && (r.body.error || r.body.success))}`);
    if (r.settingsAfter !== r.settingsBefore) wrong.push(`${id}: the settings file must be unchanged; it became ${show(JSON.parse(r.settingsAfter || 'null'))}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
}

test('S1: PUT /api/settings never writes firmwareSafety — refused 403 for the owner, an admin and a call from the instance itself, alone or mixed, either value, and the file is unchanged (AC-4, ADR § 1)', async () => {
  expectRefused(['update-owner', 'update-admin', 'update-local', 'update-owner-on', 'update-admin-mixed']);
});

test('S2: DELETE /api/settings/firmwareSafety and /firmwareSafety.on are refused 403 for the owner, an admin and the instance itself, and the owner\'s choice stays (AC-4, ADR § 1)', async () => {
  expectRefused(['reset-owner-key', 'reset-owner-leaf', 'reset-admin-key', 'reset-admin-leaf', 'reset-local-key', 'reset-local-leaf']);
});

test('S3: the owner and an admin may still change other settings through PUT /api/settings, and the switch stays as it was (regression)', async () => {
  const wrong = [];
  for (const id of ['other-admin', 'other-owner']) {
    const r = s(id);
    if (!(r.status === 200 && r.body && r.body.success === true)) wrong.push(`${id}: saving aRelays must still succeed; got ${r.status} ${show(r.body && r.body.error)}`);
    let after = null; try { after = JSON.parse(r.settingsAfter); } catch { /* reported */ }
    if (!(after && after.firmwareSafety && after.firmwareSafety.on === false)) wrong.push(`${id}: the owner's firmwareSafety must stay { on: false }; the file holds ${r.settingsAfter}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── U — the docs (AC-11, ADR § 7) ───────────────────────── */

/** The block of openapi.yaml for one path, up to the next path. */
function pathBlock(doc, p) {
  const start = doc.indexOf(`\n  ${p}:`);
  if (start < 0) return '';
  const next = doc.slice(start + 1).search(/\n  \/[^\s]*:/);
  return next < 0 ? doc.slice(start) : doc.slice(start, start + 1 + next);
}
/** One method's block inside a path block. */
function methodBlock(block, method) {
  const at = block.search(new RegExp(`\\n    ${method}:`));
  if (at < 0) return '';
  const rest = block.slice(at + 1);
  const next = rest.slice(1).search(/\n    (get|put|post|delete|patch|head):/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

test('U1: the API docs describe both routes under the Firmware tag — the answer\'s on and source, the PUT body, its 400 and 500 — and the /api/settings PUT says it refuses firmwareSafety (AC-11, ADR § 7)', async () => {
  const doc = safeRead(OPENAPI);
  const block = pathBlock(doc, '/api/firmware-safety');
  assert(block, 'openapi.yaml must document /api/firmware-safety');
  const get = methodBlock(block, 'get');
  const put = methodBlock(block, 'put');
  const wrong = [];
  if (!get) wrong.push('the get');
  if (!put) wrong.push('the put');
  if (get && !/tags:\s*\[\s*Firmware\s*\]/.test(get)) wrong.push('the get under tags: [Firmware]');
  if (put && !/tags:\s*\[\s*Firmware\s*\]/.test(put)) wrong.push('the put under tags: [Firmware]');
  if (!/\bsource\b/.test(block)) wrong.push("the answer's source");
  if (!/\bon:/.test(block)) wrong.push('the field on');
  if (put && !/'400'/.test(put)) wrong.push("the put's 400");
  if (put && !/'500'/.test(put)) wrong.push("the put's 500");
  if (put && !/bad-request/.test(put)) wrong.push('bad-request');
  if (put && !/settings-unreadable/.test(put)) wrong.push('settings-unreadable');
  const settingsPut = methodBlock(pathBlock(doc, '/api/settings'), 'put');
  if (!/firmwareSafety/.test(settingsPut) || !/\/api\/firmware-safety/.test(settingsPut)) wrong.push('the /api/settings put naming firmwareSafety and /api/firmware-safety');
  assert(wrong.length === 0, `openapi.yaml must document: ${wrong.join('; ')}`);
});

/** A catalog row by its operation's name. */
function catalogRow(text, name) {
  return text.split(NL).find((l) => l.startsWith(`| \`${name}\` |`)) || '';
}

test('U2: the operations catalog has a convention on the switch (its route, what it opens, load-bearing and acceptBreaking), and the rows naming the four locks say what safety off opens (AC-11, ADR § 7)', async () => {
  const text = safeRead(CATALOG);
  const conventions = (text.split('\n## Conventions')[1] || '').split('\n## ')[0];
  const wrong = [];
  if (!/firmware safety/i.test(conventions)) wrong.push('Conventions: a line on firmware safety');
  if (!/\/api\/firmware-safety/.test(conventions)) wrong.push('Conventions: the route /api/firmware-safety');
  if (!/`load-bearing`/.test(conventions)) wrong.push('Conventions: `load-bearing`');
  if (!/`acceptBreaking`/.test(conventions)) wrong.push('Conventions: `acceptBreaking`');
  for (const name of ['list-element-moves', 'list-set-links', 'delete-concept', 'update-node', 'remove-from-concept', 'move-element', 'delete-node', 'unlink-set', 'delete-set', 'update-concept']) {
    const row = catalogRow(text, name);
    if (!row) { wrong.push(`a row for ${name}`); continue; }
    if (!/safety/i.test(row)) wrong.push(`${name}'s row: what safety off opens`);
  }
  for (const name of ['delete-concept', 'update-concept', 'update-node', 'delete-node', 'delete-set']) {
    const row = catalogRow(text, name);
    if (row && !(/`load-bearing`/.test(row) && /`acceptBreaking`/.test(row))) wrong.push(`${name}'s row: \`load-bearing\` and \`acceptBreaking\``);
  }
  assert(wrong.length === 0, `docs/GRAPH_OPERATIONS_CATALOG.md must hold: ${wrong.join('; ')}`);
});

test('U3: the agents\' skill says a firmware concept\'s schema, properties and names are closed while firmware safety is on (AC-11, ADR § 7)', async () => {
  const text = safeRead(SKILL);
  const lines = text.split(/\r?\n/);
  const at = lines.indexOf('## Before you make a concept');
  assert(at >= 0, 'SKILL.md keeps its section "Before you make a concept"');
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((l) => /^## /.test(l));
  const section = (end < 0 ? rest : rest.slice(0, end)).join('\n');
  const sentence = section.split(/(?<=\.)\s+/).find((x) => /are closed/.test(x)) || '';
  assert(sentence, `the section still says its schema, its properties and its names are closed; got ${show(section.slice(0, 600))}`);
  const around = section.slice(Math.max(0, section.indexOf(sentence) - 200), section.indexOf(sentence) + sentence.length + 300);
  assert(/firmware safety/i.test(around) && /\bon\b/.test(around), `the closed sentence, or the one beside it, must say this holds while firmware safety is on; got ${show(around)}`);
  assert(/`firmware-concept`/.test(section), 'the section still names `firmware-concept`');
});

/** BIBLE's text from a heading line to the next heading of the same or a higher level. */
function bibleSection(text, heading) {
  const lines = text.split(NL);
  const at = lines.indexOf(heading);
  if (at < 0) return '';
  const level = heading.match(/^#+/)[0].length;
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((l) => { const mm = l.match(/^(#+)\s/); return mm && mm[1].length <= level; });
  return (end < 0 ? rest : rest.slice(0, end)).join(NL);
}

test('U4: BIBLE gives the two routes rows in §11 "Settings (Owner only)", the switch a place in §7 Firmware, and firmwareSafety among §14\'s top-level keys (AC-11, ADR § 7)', async () => {
  const text = safeRead(BIBLE);
  const wrong = [];
  const settings = bibleSection(text, '### Settings (Owner only)');
  if (!/^\|\s*GET\s*\|\s*`\/api\/firmware-safety`\s*\|/m.test(settings)) wrong.push('§11 Settings (Owner only): a GET `/api/firmware-safety` row');
  if (!/^\|\s*PUT\s*\|\s*`\/api\/firmware-safety`\s*\|/m.test(settings)) wrong.push('§11 Settings (Owner only): a PUT `/api/firmware-safety` row');
  const firmware = bibleSection(text, '## 7. Firmware');
  if (!/firmware safety/i.test(firmware)) wrong.push('§7 Firmware: the safety switch');
  const config = bibleSection(text, '## 14. Configuration');
  const keys = (config.match(/\*\*Top-level keys:\*\*[^\n]*/) || [''])[0];
  if (!/`firmwareSafety`/.test(keys)) wrong.push(`§14's top-level keys naming \`firmwareSafety\` (got ${show(keys)})`);
  assert(wrong.length === 0, `BIBLE.md must hold: ${wrong.join('; ')}`);
});

test('U5: docs/CONFIGURATION.md has a section on firmware safety after "Publish policy", naming the key and the route (AC-11, ADR § 7)', async () => {
  const text = safeRead(CONFIGURATION);
  const headings = text.split(NL).map((l, i) => ({ l, i })).filter((x) => /^#{2,4}\s/.test(x.l));
  const publish = headings.find((h) => /Publish policy/.test(h.l));
  const safety = headings.find((h) => /firmware safety/i.test(h.l));
  assert(publish, 'CONFIGURATION.md keeps its "Publish policy" section');
  assert(safety, `CONFIGURATION.md must have a heading on firmware safety; its headings are ${show(headings.map((h) => h.l).slice(0, 12))}`);
  assert(safety.i > publish.i, `the firmware safety section comes after "Publish policy" (line ${safety.i + 1} vs ${publish.i + 1})`);
  const next = headings.find((h) => h.i > safety.i && h.l.match(/^#+/)[0].length <= safety.l.match(/^#+/)[0].length);
  const body = text.split(NL).slice(safety.i, next ? next.i : undefined).join(NL);
  assert(/firmwareSafety/.test(body) && /\/api\/firmware-safety/.test(body), `the section names the key firmwareSafety and the route /api/firmware-safety; got ${show(body.slice(0, 500))}`);
});

test('U6: all four safety-off documentation places name the installed-firmware record exception (stays locked)', async () => {
  const wrong = [];
  const hasRecordException = (s) => /installed-firmware record|record of the installed firmware/i.test(s) && /stays?\s+locked|remains?\s+locked/i.test(s);

  const catalog = safeRead(CATALOG);
  const conventions = (catalog.split('\n## Conventions')[1] || '').split('\n## ')[0];
  const fwBullet = (conventions.split('\n').find((l) => /\*\*Firmware safety\.\*\*/.test(l)) || '');
  if (!hasRecordException(fwBullet)) wrong.push('docs/GRAPH_OPERATIONS_CATALOG.md Conventions Firmware safety bullet');

  const moveRow = catalogRow(catalog, 'list-element-moves');
  if (!hasRecordException(moveRow)) wrong.push('docs/GRAPH_OPERATIONS_CATALOG.md list-element-moves row');

  const bibleFw = bibleSection(safeRead(BIBLE), '## 7. Firmware');
  const bibleSafetyIdx = bibleFw.indexOf('Firmware safety locks');
  const bibleSafetyText = bibleSafetyIdx >= 0 ? bibleFw.slice(bibleSafetyIdx, bibleSafetyIdx + 2400) : '';
  if (!hasRecordException(bibleSafetyText)) wrong.push('BIBLE.md §7 Firmware safety section');

  const openapi = safeRead(OPENAPI);
  const oaIdx = openapi.indexOf('/api/firmware-safety:');
  const oaBlock = oaIdx >= 0 ? openapi.slice(oaIdx, oaIdx + 1600) : '';
  if (!hasRecordException(oaBlock)) wrong.push('src/api/openapi.yaml /api/firmware-safety description');

  assert(wrong.length === 0, `Missing installed-firmware record exception sentence in: ${wrong.join('; ')}`);
});

/* ───────────────────────── runner ───────────────────────── */

async function run() {
  console.log('\n=== firmware-safety-switch (firmware-safety-switch #2) ===');
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}firmware-safety-switch: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
