'use strict';
/**
 * publish-switch #1: the owner's switch for publishing to outside relays — the Node half.
 *
 * Story: engineering-team/stories/done/publish-switch/1-owner-publish-switch.md
 * ADR:   engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md
 * Plan:  engineering-team/stories/done/publish-switch/1-owner-publish-switch.test-plan.md
 * Browser half: tests/brainstorm/publish-switch.spec.js (W-class — what the owner and an admin SEE on Settings → Relays).
 *
 * Classes:
 *   R — the reader, getPublishPolicy() and isPublishLocalOnly(): ADR § 1's five rows, in a CHILD process per scenario
 *       with a temp settings file (TAPESTRY_SETTINGS_PATH, fixed when src/config/settings.js loads), a temp
 *       brainstorm.conf (BRAINSTORM_CONF_PATH) and the environment variable set or removed. Nothing under /etc or
 *       /var/lib is read or written.
 *   E — the two handlers, GET and PUT /api/publish-policy (ADR § 2), called with mock req/res in the same kind of child.
 *   A — who may use PUT /api/publish-policy: the route table, pure, and the REAL authMiddleware through
 *       test/helpers/accessHarness.js (mode 'middleware').
 *   S — the general settings routes never write publishPolicy (ADR § 2), through accessHarness (mode 'handlers').
 *   P — the server's publishers read the one reader (AC-4): dlist-curation's copy follows the switch, and no file under
 *       src/ but the reader names the variable.
 *   B — the browser's publish path (ADR § 4): ui/src/utils/nostrPublish.js and taggingPublishReport.js loaded in Node as
 *       ESM with fetch stubbed. No socket is opened: every publish here is one the gate must skip.
 *   U — wiring this runner can't render: the switch component, its copy, its place on the Relays page, the Assistant
 *       page's link, the API docs. Source sentinels.
 *
 * Everything here FAILS against the code before this story except the tests marked (regression): there is no
 * getPublishPolicy, no PUT handler, no settings key, no fail-closed browser read, no switch, no link.
 *
 * Nothing here publishes, signs, writes a key or reaches a stack. Safe to run anywhere.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const REPO = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const VAR = 'BRAINSTORM_PUBLISH_LOCAL_ONLY';
const POLICY = path.join(REPO, 'src/api/publish-policy/index.js');
const DEFAULTS = path.join(REPO, 'src/config/defaults.json');
const ROUTE_ACCESS = path.join(REPO, 'src/middleware/routeAccess.js');
const OPENAPI = path.join(REPO, 'src/api/openapi.yaml');
const HARNESS = path.join(REPO, 'test/helpers/accessHarness.js');
const NOSTR_PUBLISH = path.join(REPO, 'ui/src/utils/nostrPublish.js');
const REPORT = path.join(REPO, 'ui/src/utils/taggingPublishReport.js');
const SWITCH = path.join(REPO, 'ui/src/pages/settings/PublishOutsideSwitch.jsx');
const RELAY_SETTINGS = path.join(REPO, 'ui/src/pages/settings/RelaySettings.jsx');
const CHECKLIST = path.join(REPO, 'ui/src/pages/assistant/ProfileChecklist.jsx');
const CHECKLIST_COPY = path.join(REPO, 'ui/src/pages/assistant/profileChecklistCopy.js');

// Fixture keys, never live ones.
const OWNER = 'bb'.repeat(32);
const ADMIN = 'ad'.repeat(32);
const CUSTOMER = 'cc'.repeat(32);
const GUEST = 'c1'.repeat(32);

// ADR publish-switch/0001, word for word.
const GENERAL_REFUSAL = 'Change publishing to outside relays on Settings → Relays.';
const BAD_BODY = 'Send { "allowExternalPublish": true } or { "allowExternalPublish": false }.';
const UNREADABLE = "This instance's settings file can't be read, so nothing was changed.";
const COPY = {
  label: 'Publish to outside relays',
  description: "When this is on, events published from this instance, by its Assistants and by anyone signed in here, also go to outside relays. When it's off, they stay on this instance's own relay.",
  starting: "This is this server's starting setting. Change it here and your choice wins.",
  unreadable: "This instance's settings file can't be read, so it is keeping everything on its own relay.",
  confirmOn: 'Turn on publishing to outside relays? From now on, new events from this instance also go to outside relays. What was made while it was off stays on this instance.',
  confirmOff: "Turn off publishing to outside relays? From now on, new events stay on this instance's own relay. What has already been published to outside relays can't be recalled.",
  ownerOnly: 'Only the owner can change this.',
  failedPrefix: "Couldn't change it: ",
};
const LINK_WORDS = 'Change this in Settings → Relays';
const UNREADABLE_ROW = "this instance's publish setting couldn't be read, so it was kept here";

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }
const show = (v) => JSON.stringify(v);

async function loadEsm(absPath) {
  try { return await import(pathToFileURL(absPath).href + `?t=${Date.now()}-${Math.random()}`); } catch (err) { return { __loadError: err }; }
}

/* ───────────────────────── the child runner (R, E, P) ───────────────────────── */

// Runs in a fresh process, so each scenario's settings path, conf path and environment are read when the modules load.
const CHILD = `
'use strict';
const fs = require('fs'); const path = require('path'); const Module = require('module');
const ROOT = process.env.PS_REPO; const spec = JSON.parse(process.env.PS_SPEC);
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};
const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const orig = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(PREFIX)) request = path.join(ROOT, request.slice(PREFIX.length));
  return orig.call(this, request, ...rest);
};
// The PUT re-applies the router after it answers (ADR publish-switch/0002 § 2). Where the router's files exist (the
// container, a bare-metal install) the real module would rewrite its config and restart it under this test's policy,
// so it is replaced by a recorder here (ADR publish-switch/0002 Amendment 1 item 2).
const routerId = require.resolve(path.join(ROOT, 'src/api/strfry/routerConfig.js'));
const routerStub = new Module(routerId, module); routerStub.filename = routerId; routerStub.loaded = true;
let reapplied = 0;
routerStub.exports = new Proxy({ applyPublishPolicy: async () => { reapplied += 1; return { applied: 'stub' }; } }, {
  get: (t, k) => (k in t ? t[k] : () => { throw new Error('the router stub has no ' + String(k)); }),
});
require.cache[routerId] = routerStub;
const file = process.env.TAPESTRY_SETTINGS_PATH;
const read = () => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } };
const mockRes = () => { const r = { statusCode: 200, body: undefined }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const out = { results: [], error: null };
(async () => {
  try {
    const pp = require(path.join(ROOT, 'src/api/publish-policy'));
    for (const s of spec.steps) {
      if (s.op === 'policy') out.results.push(typeof pp.getPublishPolicy === 'function' ? pp.getPublishPolicy() : { missing: 'getPublishPolicy' });
      else if (s.op === 'isLocalOnly') out.results.push(pp.isPublishLocalOnly());
      else if (s.op === 'get') { const res = mockRes(); await pp.handleGetPublishPolicy({ method: 'GET', query: {} }, res); out.results.push({ status: res.statusCode, body: res.body === undefined ? null : res.body }); }
      else if (s.op === 'put') {
        if (typeof pp.handlePutPublishPolicy !== 'function') { out.results.push({ missing: 'handlePutPublishPolicy' }); continue; }
        const before = read(); const res = mockRes();
        const was = reapplied;
        await pp.handlePutPublishPolicy({ method: 'PUT', body: s.body, session: {}, headers: {} }, res);
        await new Promise((r) => setTimeout(r, 20));
        out.results.push({ status: res.statusCode, body: res.body === undefined ? null : res.body, before, after: read(), reapplied: reapplied - was });
      }
      else if (s.op === 'write') fs.writeFileSync(file, s.content);
      else if (s.op === 'dlist') out.results.push(require(path.join(ROOT, 'src/api/dlist-curation')).isLocalOnly());
      else throw new Error('unknown op ' + s.op);
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  out.realRouterLoaded = require.cache[routerId] !== routerStub;
  process.stdout.write('\\n@@RESULT@@' + JSON.stringify(out));
})();
`;

/**
 * One scenario in a child. `env` is the variable's value or undefined (removed); `conf` the conf line's value or null
 * (no line); `settings` an object (written as JSON), a string (written raw) or null (no file).
 */
function runChild({ env, conf = null, settings = null, steps }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-switch-'));
  const confFile = path.join(dir, 'brainstorm.conf');
  const settingsFile = path.join(dir, 'settings.json');
  fs.writeFileSync(confFile, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}` + (conf === null ? '' : `export ${VAR}="${conf}"${NL}`));
  if (settings !== null) fs.writeFileSync(settingsFile, typeof settings === 'string' ? settings : JSON.stringify(settings, null, 2) + NL);
  const childEnv = { ...process.env, PS_REPO: REPO, PS_SPEC: JSON.stringify({ steps }), TAPESTRY_SETTINGS_PATH: settingsFile, BRAINSTORM_CONF_PATH: confFile, BRAINSTORM_BASE_DIR: dir };
  delete childEnv[VAR];
  if (env !== undefined) childEnv[VAR] = env;
  const child = spawnSync(process.execPath, ['-e', CHILD], { cwd: REPO, env: childEnv, encoding: 'utf8', timeout: 60000 });
  const marker = String(child.stdout || '').lastIndexOf('@@RESULT@@');
  let data = null;
  if (marker >= 0) { try { data = JSON.parse(child.stdout.slice(marker + '@@RESULT@@'.length)); } catch { /* reported below */ } }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp */ }
  assert(data, `the child produced no result (status ${child.status}; stderr: ${String(child.stderr || '').slice(0, 400)})`);
  assert(!data.error, `the child threw: ${String(data.error).slice(0, 600)}`);
  assert(data.realRouterLoaded === false, 'the real src/api/strfry/routerConfig.js was loaded in place of the stub; this suite must never reach the running router');
  return data.results;
}

const describe = (c) => `env ${c.env === undefined ? 'unset' : show(c.env)}, conf ${c.conf === null || c.conf === undefined ? 'no line' : show(c.conf)}, settings ${c.settings === null || c.settings === undefined ? 'no file' : show(c.settings)}`;

function expectPolicy(cases) {
  const wrong = [];
  for (const c of cases) {
    const [policy, localOnly] = runChild({ ...c, steps: [{ op: 'policy' }, { op: 'isLocalOnly' }] });
    if (policy && policy.missing) { wrong.push(`src/api/publish-policy/index.js does not export getPublishPolicy() (ADR § 1)`); break; }
    const got = { localOnly: policy && policy.localOnly, source: policy && policy.source };
    if (got.localOnly !== c.want.localOnly || got.source !== c.want.source) {
      wrong.push(`${describe(c)}: expected ${show(c.want)}, got ${show(got)}`);
    }
    if (localOnly !== c.want.localOnly) wrong.push(`${describe(c)}: isPublishLocalOnly() must answer ${c.want.localOnly}, got ${show(localOnly)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
}

const ON = { publishPolicy: { allowExternalPublish: true } };
const OFF = { publishPolicy: { allowExternalPublish: false } };

/* ───────────────────────── R — the reader ───────────────────────── */

test('R1: never set, the instance reads as today — the environment, then brainstorm.conf, only the exact "true" is local-only — with its source (AC-2, ADR § 1 rows 3-5)', async () => {
  expectPolicy([
    { env: 'true', want: { localOnly: true, source: 'configuration' } },
    { env: 'false', want: { localOnly: false, source: 'configuration' } },
    { env: 'TRUE', want: { localOnly: false, source: 'configuration' } },
    { env: '', conf: 'true', want: { localOnly: false, source: 'configuration' } },
    { env: undefined, conf: 'true', want: { localOnly: true, source: 'configuration' } },
    { env: undefined, conf: 'false', want: { localOnly: false, source: 'configuration' } },
    { env: undefined, want: { localOnly: false, source: 'default' } },
    { env: 'true', settings: { adminPubkeys: [ADMIN] }, want: { localOnly: true, source: 'configuration' } },
  ]);
});

test('R2: once the owner has set it, the switch wins over the environment and brainstorm.conf, either way (AC-2, ADR § 1 row 2)', async () => {
  expectPolicy([
    { env: 'true', settings: ON, want: { localOnly: false, source: 'owner' } },
    { env: undefined, conf: 'true', settings: ON, want: { localOnly: false, source: 'owner' } },
    { env: 'false', settings: OFF, want: { localOnly: true, source: 'owner' } },
    { env: undefined, settings: OFF, want: { localOnly: true, source: 'owner' } },
    { env: 'true', settings: { adminPubkeys: [ADMIN], publishPolicy: { allowExternalPublish: true } }, want: { localOnly: false, source: 'owner' } },
  ]);
});

test('R3: a publishPolicy that is not { allowExternalPublish: <boolean> } counts as not set (ADR § 1)', async () => {
  expectPolicy([
    { env: 'true', settings: { publishPolicy: { allowExternalPublish: 'false' } }, want: { localOnly: true, source: 'configuration' } },
    { env: undefined, settings: { publishPolicy: true }, want: { localOnly: false, source: 'default' } },
    { env: 'false', settings: { publishPolicy: { allowExternalPublish: null } }, want: { localOnly: false, source: 'configuration' } },
    { env: 'true', settings: { publishPolicy: { allowExternalPublish: 1 } }, want: { localOnly: true, source: 'configuration' } },
  ]);
});

test('R4: a settings.json that exists but cannot be parsed fails closed: local-only, source "unreadable", whatever the environment says (ADR § 1 row 1)', async () => {
  expectPolicy([
    { env: 'false', settings: '{ "publishPolicy": { "allowExternalPublish": tru', want: { localOnly: true, source: 'unreadable' } },
    { env: undefined, settings: 'not json at all', want: { localOnly: true, source: 'unreadable' } },
  ]);
});

test('R4b: a settings.json that parses to something other than an object (null, an array, a string, a number, a boolean) fails closed the same way, so it can never fall through to publishing outside (ADR § 1 row 1; ledger 2026-12-03-settings-json-null-reads-not-set)', async () => {
  expectPolicy([
    { env: undefined, settings: 'null', want: { localOnly: true, source: 'unreadable' } },
    { env: 'false', settings: '[]', want: { localOnly: true, source: 'unreadable' } },
    { env: undefined, settings: '"off"', want: { localOnly: true, source: 'unreadable' } },
    { env: undefined, settings: '42', want: { localOnly: true, source: 'unreadable' } },
    { env: undefined, settings: 'true', want: { localOnly: true, source: 'unreadable' } },
  ]);
});

test('R5: the reader reads the file at call time, so a change reaches the next call in the same process with no restart (AC-1, AC-4)', async () => {
  const r = runChild({
    env: 'false',
    steps: [
      { op: 'policy' },
      { op: 'write', content: JSON.stringify(OFF) }, { op: 'policy' }, { op: 'isLocalOnly' },
      { op: 'write', content: JSON.stringify(ON) }, { op: 'policy' }, { op: 'isLocalOnly' },
    ],
  });
  assert(!(r[0] && r[0].missing), 'src/api/publish-policy/index.js does not export getPublishPolicy() (ADR § 1)');
  const got = [r[0], r[1], r[2], r[3], r[4]].map((x) => (x && typeof x === 'object' ? { localOnly: x.localOnly, source: x.source } : x));
  const want = [{ localOnly: false, source: 'configuration' }, { localOnly: true, source: 'owner' }, true, { localOnly: false, source: 'owner' }, false];
  assert(show(got) === show(want), `before, after "off", after "on" in one process: expected ${show(want)}, got ${show(got)}`);
});

test('R6: defaults.json never carries publishPolicy, so its presence in settings.json always means the owner decided (ADR § 1)', async () => {
  let d = null;
  try { d = JSON.parse(safeRead(DEFAULTS)); } catch (e) { throw new Error(`src/config/defaults.json must parse: ${e.message}`); }
  assert(d && !Object.prototype.hasOwnProperty.call(d, 'publishPolicy'),
    `src/config/defaults.json must not hold publishPolicy; it holds ${show(d && d.publishPolicy)}`);
});

/* ───────────────────────── E — the endpoints ───────────────────────── */

test('E1: GET /api/publish-policy answers allowExternalPublish and its source, for each source (AC-1, ADR § 2)', async () => {
  const wrong = [];
  for (const c of [
    { env: undefined, want: { success: true, allowExternalPublish: true, source: 'default' } },
    { env: 'true', want: { success: true, allowExternalPublish: false, source: 'configuration' } },
    { env: 'true', settings: ON, want: { success: true, allowExternalPublish: true, source: 'owner' } },
    { env: 'false', settings: OFF, want: { success: true, allowExternalPublish: false, source: 'owner' } },
    { env: 'false', settings: '{broken', want: { success: true, allowExternalPublish: false, source: 'unreadable' } },
  ]) {
    const [r] = runChild({ ...c, steps: [{ op: 'get' }] });
    if (r.status !== 200 || show(r.body) !== show(c.want)) wrong.push(`${describe(c)}: expected 200 ${show(c.want)}, got ${r.status} ${show(r.body)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('E2: PUT writes the owner\'s choice to settings.json, keeps every other override, and GET answers with it at once, either way (AC-1, AC-2)', async () => {
  const seed = { adminPubkeys: [ADMIN], aRelays: { aProfileRelays: ['wss://relay.example'] } };
  const r = runChild({
    env: 'true', settings: seed,
    steps: [{ op: 'put', body: { allowExternalPublish: true } }, { op: 'get' }, { op: 'put', body: { allowExternalPublish: false } }, { op: 'get' }],
  });
  assert(!(r[0] && r[0].missing), 'src/api/publish-policy/index.js does not export handlePutPublishPolicy (ADR § 2)');
  const [on, getOn, off, getOff] = r;
  const wantOn = { success: true, allowExternalPublish: true, source: 'owner' };
  const wantOff = { success: true, allowExternalPublish: false, source: 'owner' };
  assert(on.status === 200 && show(on.body) === show(wantOn), `PUT { allowExternalPublish: true } must answer 200 ${show(wantOn)}; got ${on.status} ${show(on.body)}`);
  let saved = null; try { saved = JSON.parse(on.after); } catch { /* reported */ }
  assert(saved && saved.publishPolicy && saved.publishPolicy.allowExternalPublish === true, `settings.json must hold publishPolicy.allowExternalPublish = true after the PUT; it holds ${on.after}`);
  assert(show(saved.adminPubkeys) === show(seed.adminPubkeys) && show(saved.aRelays) === show(seed.aRelays), `the PUT must keep every other override; the file holds ${on.after}`);
  assert(getOn.status === 200 && show(getOn.body) === show(wantOn), `GET straight after must answer ${show(wantOn)}; got ${show(getOn.body)}`);
  assert(off.status === 200 && show(off.body) === show(wantOff), `PUT { allowExternalPublish: false } must answer 200 ${show(wantOff)}; got ${off.status} ${show(off.body)}`);
  assert(getOff.status === 200 && show(getOff.body) === show(wantOff), `GET straight after must answer ${show(wantOff)}; got ${show(getOff.body)}`);
});

test('E3: saving the value the configuration already gives still records the owner\'s decision (ADR § 2)', async () => {
  const [put, get] = runChild({ env: 'true', steps: [{ op: 'put', body: { allowExternalPublish: false } }, { op: 'get' }] });
  assert(!put.missing, 'src/api/publish-policy/index.js does not export handlePutPublishPolicy (ADR § 2)');
  assert(put.status === 200, `the PUT must succeed; got ${put.status} ${show(put.body)}`);
  assert(get.body && get.body.source === 'owner' && get.body.allowExternalPublish === false, `the source must become "owner"; GET answered ${show(get.body)}`);
});

test('E4: a PUT whose body is not exactly { allowExternalPublish: <boolean> } is a 400 and changes nothing (ADR § 2 row 2)', async () => {
  const bodies = [{}, { allowExternalPublish: 'true' }, { allowExternalPublish: 1 }, { allowExternalPublish: true, extra: 1 }, [true], { publishPolicy: { allowExternalPublish: true } }];
  const seed = { adminPubkeys: [ADMIN] };
  const r = runChild({ env: 'true', settings: seed, steps: bodies.map((body) => ({ op: 'put', body })) });
  assert(!(r[0] && r[0].missing), 'src/api/publish-policy/index.js does not export handlePutPublishPolicy (ADR § 2)');
  const wrong = [];
  r.forEach((x, i) => {
    const b = x.body || {};
    if (x.status !== 400 || b.success !== false || b.code !== 'bad-request' || b.error !== BAD_BODY) wrong.push(`body ${show(bodies[i])}: expected 400 { success: false, code: "bad-request", error: ${show(BAD_BODY)} }, got ${x.status} ${show(x.body)}`);
    if (x.after !== x.before) wrong.push(`body ${show(bodies[i])}: settings.json must be unchanged; it became ${x.after}`);
  });
  assert(wrong.length === 0, wrong.join(NL));
});

test('E5: a PUT while settings.json cannot be parsed is a 500 and leaves the file exactly as it was (ADR § 2 row 3)', async () => {
  const [x] = runChild({ env: 'false', settings: '{"adminPubkeys": ["ad', steps: [{ op: 'put', body: { allowExternalPublish: true } }] });
  assert(!x.missing, 'src/api/publish-policy/index.js does not export handlePutPublishPolicy (ADR § 2)');
  const b = x.body || {};
  assert(x.status === 500 && b.success === false && b.code === 'settings-unreadable' && b.error === UNREADABLE,
    `expected 500 { success: false, code: "settings-unreadable", error: ${show(UNREADABLE)} }, got ${x.status} ${show(x.body)}`);
  assert(x.after === x.before, `the unreadable file must not be overwritten; it became ${x.after}`);
});

test('E5b: a PUT while settings.json parses to something other than an object is the same 500 and leaves the file as it was (ADR § 2 row 3; ledger 2026-12-03-settings-json-null-reads-not-set)', async () => {
  const wrong = [];
  for (const content of ['null', '[]', '"off"']) {
    const [x] = runChild({ env: 'false', settings: content, steps: [{ op: 'put', body: { allowExternalPublish: true } }] });
    const b = x.body || {};
    if (!(x.status === 500 && b.success === false && b.code === 'settings-unreadable' && b.error === UNREADABLE)) {
      wrong.push(`settings ${show(content)}: expected 500 "settings-unreadable", got ${x.status} ${show(x.body)}`);
    }
    if (x.after !== x.before) wrong.push(`settings ${show(content)}: the file must not be overwritten; it became ${x.after}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('E6: each successful PUT reaches the router re-apply once and a refused PUT never does, through this suite\'s stub, so the suite never touches the running router (ADR publish-switch/0002 § 2, Amendment 1 item 2)', async () => {
  const on = runChild({ env: 'true', settings: { adminPubkeys: [ADMIN] }, steps: [{ op: 'put', body: { allowExternalPublish: true } }, { op: 'put', body: { allowExternalPublish: false } }, { op: 'put', body: { allowExternalPublish: 'true' } }] });
  const [bad] = runChild({ env: 'false', settings: '{"adminPubkeys": ["ad', steps: [{ op: 'put', body: { allowExternalPublish: true } }] });
  const got = [...on, bad].map((x) => ({ status: x.status, reapplied: x.reapplied }));
  const want = [{ status: 200, reapplied: 1 }, { status: 200, reapplied: 1 }, { status: 400, reapplied: 0 }, { status: 500, reapplied: 0 }];
  assert(show(got) === show(want), `expected ${show(want)}, got ${show(got)}`);
});

/* ───────────────────────── A — who may PUT ───────────────────────── */

test('A1: the route table makes PUT /api/publish-policy an owner-only action and keeps the GET public (AC-3, ADR § 2)', async () => {
  const ra = require(ROUTE_ACCESS);
  const put = ra.ROUTE_ACCESS['PUT /api/publish-policy'];
  assert(put && put.access === 'owner-only' && put.kind === 'action', `ROUTE_ACCESS['PUT /api/publish-policy'] must be { access: 'owner-only', kind: 'action' }; it is ${show(put)}`);
  assert(ra.resolveRouteAccess('PUT', '/api/publish-policy') === 'owner-only', `resolveRouteAccess('PUT', '/api/publish-policy') must be 'owner-only'`);
  assert(ra.resolveRouteAccess('GET', '/api/publish-policy') === 'public', 'the GET must stay public (regression)');
});

let MRUN = null;
function middlewareRun() {
  if (MRUN) return MRUN;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-switch-access-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN] }));
  const body = { allowExternalPublish: true };
  const spec = {
    mode: 'middleware',
    routes: [{ method: 'PUT', path: '/api/publish-policy' }, { method: 'GET', path: '/api/publish-policy' }],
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
      ...['owner', 'admin', 'customer', 'guest', 'signedOut', 'local'].map((c) => ({ id: `put-${c}`, method: 'PUT', url: '/api/publish-policy', caller: c, body })),
      { id: 'get-signedOut', method: 'GET', url: '/api/publish-policy', caller: 'signedOut' },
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
  MRUN = { child, data, byId };
  return MRUN;
}
function m(id) {
  const run = middlewareRun();
  const r = run.byId.get(id);
  assert(r, `no harness result for ${id} (harness error: ${run.data && run.data.error}; stderr: ${String(run.child.stderr || '').slice(0, 300)})`);
  return r;
}

test('A2: through the real authMiddleware, only the owner and a direct-local caller reach the PUT; an admin, a customer and a guest get 403, a signed-out visitor 401 (AC-3)', async () => {
  const wrong = [];
  for (const [id, wantStatus, wantReached] of [
    ['put-owner', 200, true], ['put-local', 200, true],
    ['put-admin', 403, false], ['put-customer', 403, false], ['put-guest', 403, false], ['put-signedOut', 401, false],
  ]) {
    const r = m(id);
    if (r.status !== wantStatus || r.reached !== wantReached) wrong.push(`${id}: expected ${wantStatus}${wantReached ? ' and the handler reached' : ', handler not reached'}; got ${r.status}, reached ${r.reached} ${show(r.body)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('A3: anyone, signed out included, may still read GET /api/publish-policy (regression)', async () => {
  const r = m('get-signedOut');
  assert(r.status === 200 && r.reached, `a signed-out GET must reach the handler; got ${r.status} ${show(r.body)}`);
});

/* ───────────────────────── S — the general settings routes ───────────────────────── */

let SRUN = null;
function settingsRun() {
  if (SRUN) return SRUN;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-switch-settings-'));
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}`);
  const seed = { adminPubkeys: [ADMIN] };
  const seedSet = { adminPubkeys: [ADMIN], publishPolicy: { allowExternalPublish: false } };
  fs.writeFileSync(settings, JSON.stringify(seed));
  const patch = { publishPolicy: { allowExternalPublish: true } };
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
      { id: 'update-admin-mixed', kind: 'settings-update', caller: 'admin', seedSettings: seed, body: { ...patch, aRelays: { aProfileRelays: ['wss://relay.example'] } } },
      { id: 'reset-owner-key', kind: 'settings-reset', caller: 'owner', seedSettings: seedSet, params: { keyPath: 'publishPolicy' } },
      { id: 'reset-admin-leaf', kind: 'settings-reset', caller: 'admin', seedSettings: seedSet, params: { keyPath: 'publishPolicy.allowExternalPublish' } },
      { id: 'reset-local-leaf', kind: 'settings-reset', caller: 'local', seedSettings: seedSet, params: { keyPath: 'publishPolicy.allowExternalPublish' } },
      { id: 'other-admin', kind: 'settings-update', caller: 'admin', seedSettings: seed, body: { aRelays: { aProfileRelays: ['wss://relay.example'] } } },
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
  SRUN = { child, data, byId };
  return SRUN;
}
function s(id) {
  const run = settingsRun();
  const r = run.byId.get(id);
  assert(r, `no harness result for ${id} (harness error: ${run.data && run.data.error}; stderr: ${String(run.child.stderr || '').slice(0, 300)})`);
  return r;
}

test('S1: PUT /api/settings never writes publishPolicy — refused 403 for the owner, an admin and a direct-local caller, alone or mixed, and the file is unchanged (AC-3, ADR § 2)', async () => {
  const wrong = [];
  for (const id of ['update-owner', 'update-admin', 'update-local', 'update-admin-mixed']) {
    const r = s(id);
    if (r.status !== 403 || !r.body || r.body.error !== GENERAL_REFUSAL) wrong.push(`${id}: expected 403 with error ${show(GENERAL_REFUSAL)}, got ${r.status} ${show(r.body)}`);
    if (r.settingsAfter !== r.settingsBefore) wrong.push(`${id}: the settings file must be unchanged; it became ${r.settingsAfter}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('S2: DELETE /api/settings/publishPolicy… is refused 403 for everyone, and the owner\'s value stays (AC-3, ADR § 2)', async () => {
  const wrong = [];
  for (const id of ['reset-owner-key', 'reset-admin-leaf', 'reset-local-leaf']) {
    const r = s(id);
    if (r.status !== 403 || !r.body || r.body.error !== GENERAL_REFUSAL) wrong.push(`${id}: expected 403 with error ${show(GENERAL_REFUSAL)}, got ${r.status} ${show(r.body)}`);
    if (r.settingsAfter !== r.settingsBefore) wrong.push(`${id}: the settings file must be unchanged; it became ${r.settingsAfter}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('S3: an admin may still change other settings through PUT /api/settings (regression)', async () => {
  const r = s('other-admin');
  assert(r.status === 200 && r.body && r.body.success === true, `an admin saving aRelays must still succeed; got ${r.status} ${show(r.body)}`);
});

/* ───────────────────────── P — the server's publishers ───────────────────────── */

test('P1: the DList curation publishes follow the owner\'s switch, not only the environment (AC-4, ADR § 1)', async () => {
  const wrong = [];
  for (const c of [
    { env: 'false', settings: OFF, want: true },
    { env: 'true', settings: ON, want: false },
    { env: 'true', want: true },
  ]) {
    const [got] = runChild({ ...c, steps: [{ op: 'dlist' }] });
    if (got !== c.want) wrong.push(`${describe(c)}: dlist-curation isLocalOnly() must answer ${c.want}, got ${show(got)}`);
  }
  assert(wrong.length === 0, wrong.join(NL));
});

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, out); }
    else if (/\.(c|m)?js$/.test(e.name)) out.push(p);
  }
  return out;
}

test('P2: no file under src/ but the reader names BRAINSTORM_PUBLISH_LOCAL_ONLY, so every server publisher asks the one reader (AC-4, ADR § 1)', async () => {
  const policyDir = path.dirname(POLICY);
  const offenders = walk(path.join(REPO, 'src'))
    .filter((f) => !f.startsWith(policyDir + path.sep))
    .filter((f) => safeRead(f).includes(VAR))
    .map((f) => path.relative(REPO, f));
  assert(offenders.length === 0, `these files read or name ${VAR} themselves instead of asking isPublishLocalOnly(): ${offenders.join(', ')}`);
});

test('P3: the server publishers named in ADR Context still default to isPublishLocalOnly() (regression)', async () => {
  const files = ['src/api/assistant/index.js', 'src/api/assistant/profilePublish.js', 'src/api/assistant/dutyMenu.js', 'src/api/assistant/dutyMenuPublish.js',
    'src/api/assistant/relayListPublish.js', 'src/api/assistant/selfMapPublish.js', 'src/api/assistant/identificationTaggings.js',
    'src/api/assistant/profileChecklist.js', 'src/operations/catalog/export/nostr.js'];
  const missing = files.filter((f) => !/isPublishLocalOnly\s*\(/.test(safeRead(path.join(REPO, f))));
  assert(missing.length === 0, `these no longer call isPublishLocalOnly(): ${missing.join(', ')}`);
});

/* ───────────────────────── B — the browser's publishes ───────────────────────── */

async function loadPublish() {
  const mod = await loadEsm(NOSTR_PUBLISH);
  assert(!mod.__loadError, `ui/src/utils/nostrPublish.js must load in Node: ${mod.__loadError && mod.__loadError.message}`);
  return mod;
}
function stubFetch(answers) {
  const calls = [];
  const saved = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init: init || null });
    const a = answers[Math.min(calls.length - 1, answers.length - 1)];
    if (a === 'throw') throw new Error('network down');
    if (typeof a === 'number') return { ok: a >= 200 && a < 300, status: a, json: async () => ({}) };
    if (a === 'badjson') return { ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token'); } };
    return { ok: true, status: 200, json: async () => a };
  };
  return { calls, restore: () => { globalThis.fetch = saved; } };
}
async function quietly(fn) {
  const saved = { info: console.info, warn: console.warn, log: console.log };
  console.info = console.warn = console.log = () => {};
  try { return await fn(); } finally { Object.assign(console, saved); }
}

test('B1: the browser asks the server on every publish, so a page opened before a change follows it without a reload (AC-5, ADR § 4)', async () => {
  const mod = await loadPublish();
  const f = stubFetch([{ success: true, allowExternalPublish: false }, { success: true, allowExternalPublish: true }, { success: true, allowExternalPublish: false }]);
  try {
    const got = [await mod.isExternalPublishAllowed(), await mod.isExternalPublishAllowed(), await mod.isExternalPublishAllowed()];
    assert(show(got) === show([false, true, false]), `three calls across two changes must answer [false, true, false]; got ${show(got)} with ${f.calls.length} fetch(es)`);
    assert(f.calls.length === 3, `each call must fetch the policy afresh; fetched ${f.calls.length} time(s)`);
    assert(f.calls.every((c) => c.url === '/api/publish-policy'), `it must fetch /api/publish-policy; fetched ${show(f.calls.map((c) => c.url))}`);
    assert(f.calls.every((c) => c.init && c.init.cache === 'no-store'), `each fetch must pass { cache: 'no-store' }; passed ${show(f.calls.map((c) => c.init))}`);
  } finally { f.restore(); }
});

test('B2: the browser fails closed — only a 200 whose body says allowExternalPublish: true lets an event out (AC-5, ADR § 4)', async () => {
  const wrong = [];
  for (const [label, answer, want] of [
    ['a network error', 'throw', false],
    ['a 500', 500, false],
    ['a 404', 404, false],
    ['a body it cannot parse', 'badjson', false],
    ['a body without the field', { success: true }, false],
    ['the string "true"', { success: true, allowExternalPublish: 'true' }, false],
    ['an explicit false', { success: true, allowExternalPublish: false }, false],
    ['an explicit true', { success: true, allowExternalPublish: true }, true],
  ]) {
    const mod = await loadPublish();
    const f = stubFetch([answer]);
    try {
      const got = await quietly(() => mod.isExternalPublishAllowed());
      if (got !== want) wrong.push(`${label}: expected ${want}, got ${show(got)}`);
    } catch (e) {
      wrong.push(`${label}: must answer ${want}, not throw (${e.message})`);
    } finally { f.restore(); }
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('B3: a skipped publish says why — gate "local-only" for the server\'s false, "unreadable" for anything else — and opens no socket (AC-5, ADR § 4)', async () => {
  const wrong = [];
  for (const [label, answer, gate] of [
    ['the server says false', { success: true, allowExternalPublish: false }, 'local-only'],
    ['the policy cannot be read', 'throw', 'unreadable'],
    ['the policy answers 500', 500, 'unreadable'],
  ]) {
    const mod = await loadPublish();
    const f = stubFetch([answer]);
    try {
      const r = await quietly(() => mod.publishToRelays({ id: 'e'.repeat(64), kind: 1, tags: [], content: '' }, ['wss://relay.invalid'], { announce: false }));
      const want = { successes: [], failures: [], skippedByGate: true, gate };
      if (show(r) !== show(want)) wrong.push(`${label}: expected ${show(want)}, got ${show(r)}`);
    } catch (e) {
      wrong.push(`${label}: publishToRelays must return the skipped result, not throw (${e.message})`);
    } finally { f.restore(); }
  }
  assert(wrong.length === 0, wrong.join(NL));
});

test('B4: the publish report keeps both skips as kept-local, and says which one it was (AC-5, ADR § 4)', async () => {
  const mod = await loadEsm(REPORT);
  assert(!mod.__loadError, `taggingPublishReport.js must load: ${mod.__loadError && mod.__loadError.message}`);
  const relays = ['wss://a.example', 'wss://b.example'];
  const base = { name: 'x', subject: 'y', local: { success: true }, relays };
  const local = mod.describeTaggingPublish({ ...base, external: { successes: [], failures: [], skippedByGate: true, gate: 'local-only' } });
  const unread = mod.describeTaggingPublish({ ...base, external: { successes: [], failures: [], skippedByGate: true, gate: 'unreadable' } });
  const wrong = [];
  if (local.outcome !== 'kept-local' || unread.outcome !== 'kept-local') wrong.push(`both must be kept-local; got ${local.outcome} and ${unread.outcome}`);
  const lines = (rep) => rep.rows.map((r) => mod.relayLine(r));
  if (show(lines(local)) !== show(relays.map(() => 'skipped (local-only publish mode)'))) wrong.push(`local-only rows must read "skipped (local-only publish mode)" (regression); got ${show(lines(local))}`);
  if (show(lines(unread)) !== show(relays.map(() => `skipped (${UNREADABLE_ROW})`))) wrong.push(`unreadable rows must read "skipped (${UNREADABLE_ROW})"; got ${show(lines(unread))}`);
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── U — the pages and the docs ───────────────────────── */

test('U1: the switch component exists and exports ADR § 3\'s copy word for word (AC-1, AC-3)', async () => {
  const src = safeRead(SWITCH);
  assert(src, 'ui/src/pages/settings/PublishOutsideSwitch.jsx must exist (ADR § 3)');
  assert(/export\s+const\s+PUBLISH_OUTSIDE_COPY\s*=/.test(src), 'it must export PUBLISH_OUTSIDE_COPY');
  const missing = Object.entries(COPY).filter(([, text]) => !src.includes(JSON.stringify(text).slice(1, -1)) && !src.includes(text)).map(([k]) => k);
  assert(missing.length === 0, `PUBLISH_OUTSIDE_COPY must hold these strings word for word: ${missing.map((k) => `${k} = ${show(COPY[k])}`).join(NL)}`);
});

test('U2: the switch reads the policy, saves with PUT only after Confirm, lets only the owner change it, and asks in an alert region (AC-1, AC-3)', async () => {
  const src = safeRead(SWITCH);
  assert(src, 'ui/src/pages/settings/PublishOutsideSwitch.jsx must exist (ADR § 3)');
  const wrong = [];
  if (!src.includes('/api/publish-policy')) wrong.push('it must read and write /api/publish-policy');
  if (!/method:\s*['"]PUT['"]/.test(src)) wrong.push("it must save with method: 'PUT'");
  if (!/allowExternalPublish/.test(src)) wrong.push('it must send allowExternalPublish');
  if (!/classification\s*===\s*['"]owner['"]/.test(src)) wrong.push("it must check user.classification === 'owner'");
  if (!/role=["']alert["']/.test(src)) wrong.push('its confirmation must be in a role="alert" region');
  if (!/>\s*Confirm\s*</.test(src) || !/>\s*Cancel\s*</.test(src)) wrong.push('it must offer "Confirm" and "Cancel" buttons');
  if (/\/api\/settings['"`]/.test(src)) wrong.push('it must not save through /api/settings');
  assert(wrong.length === 0, wrong.join(NL));
});

test('U3: the Relays page draws the switch above its own tab bar, so it shows on every Relays tab (AC-1, ADR § 3)', async () => {
  const src = safeRead(RELAY_SETTINGS);
  assert(/import\s+PublishOutsideSwitch\s+from\s+['"]\.\/PublishOutsideSwitch(\.jsx)?['"]/.test(src), 'RelaySettings.jsx must import PublishOutsideSwitch');
  const start = src.indexOf('export default function RelaySettings');
  assert(start >= 0, 'RelaySettings.jsx must still export its default component');
  const body = src.slice(start);
  const sw = body.indexOf('<PublishOutsideSwitch');
  const bar = body.indexOf('className="tab-bar"');
  assert(sw >= 0 && bar >= 0 && sw < bar, `<PublishOutsideSwitch /> must come before the tab bar in RelaySettings (switch at ${sw}, tab bar at ${bar})`);
});

function stringsIn(value, out = [], depth = 0) {
  if (depth > 6 || value == null) return out;
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => stringsIn(v, out, depth + 1));
  else if (typeof value === 'object') Object.values(value).forEach((v) => stringsIn(v, out, depth + 1));
  return out;
}

test('U4: the Assistant page links the owner, and only the owner, from its local-only line to Settings → Relays, and holds no switch (AC-6, ADR § 5)', async () => {
  const mod = await loadEsm(CHECKLIST_COPY);
  assert(!mod.__loadError, `profileChecklistCopy.js must load: ${mod.__loadError && mod.__loadError.message}`);
  const all = stringsIn(mod.PROFILE_CHECKLIST_COPY);
  const wrong = [];
  if (!all.includes(LINK_WORDS)) wrong.push(`PROFILE_CHECKLIST_COPY must hold the link's words ${show(LINK_WORDS)}`);
  const page = safeRead(CHECKLIST);
  if (!page.includes('/tapestry/settings/relays')) wrong.push('ProfileChecklist.jsx must link to /tapestry/settings/relays');
  if (!/local-only-mode/.test(page)) wrong.push("ProfileChecklist.jsx must show the link only on the 'local-only-mode' line");
  if (!/classification\s*===\s*['"]owner['"]/.test(page)) wrong.push("ProfileChecklist.jsx must show the link only when user.classification === 'owner'");
  if (/\/api\/publish-policy/.test(page) || /PublishOutsideSwitch/.test(page)) wrong.push('the Assistant page must not host the switch');
  const line = mod.PROFILE_CHECKLIST_COPY.panels && mod.PROFILE_CHECKLIST_COPY.panels.visible && mod.PROFILE_CHECKLIST_COPY.panels.visible.lines['local-only-mode'];
  if (line !== "This instance is set to publish locally only, so your Assistant's profile is not sent to outside relays.") wrong.push(`the line itself must be unchanged (regression); it is ${show(line)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('U5: the API docs describe PUT /api/publish-policy and the GET\'s source (ADR Implementation notes)', async () => {
  const doc = safeRead(OPENAPI);
  const start = doc.indexOf('/api/publish-policy:');
  assert(start >= 0, 'openapi.yaml must document /api/publish-policy');
  const next = doc.slice(start + 1).search(/\n  \/[^\s]*:/);
  const block = next < 0 ? doc.slice(start) : doc.slice(start, start + 1 + next);
  const wrong = [];
  if (!/\n\s{4}put:/.test(block)) wrong.push('the /api/publish-policy entry must document put');
  if (!/source/.test(block)) wrong.push("the /api/publish-policy entry must document the answer's source");
  if (!/allowExternalPublish/.test(block)) wrong.push('the /api/publish-policy entry must document allowExternalPublish');
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── runner ───────────────────────── */

async function run() {
  console.log('\n=== publish-switch-owner (publish-switch #1) ===');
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
  console.log(`${NL}publish-switch-owner: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
