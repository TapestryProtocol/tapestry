'use strict';
/**
 * publish-switch #2: the router, the syncs and the legacy kind-10040 routes obey the switch — the Node half.
 *
 * Story: engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md
 * ADR:   engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md
 * Plan:  engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.test-plan.md
 * Browser half: tests/brainstorm/publish-switch-uploads.spec.js (X-class — what the Relays page SAYS).
 *
 * Classes:
 *   D — ADR § 1's one rule, directionUnderPolicy(dir, localOnly), and § 5's server-side copy. Pure.
 *   R — the router (ADR § 2), in a CHILD process per scenario:
 *       - a temp settings file and brainstorm.conf;
 *       - the router's three fixed paths (/etc config, /var/lib state, /var/log log) redirected to a temp dir;
 *       - child_process.exec stubbed to say the router is STOPPED, so every apply takes the write-and-restart path and
 *         no log is waited on;
 *       - src/middleware/auth.js stubbed (every request is localTrusted).
 *       Boot, save, toggle, restart, applyPublishPolicy() and the PUT's re-apply are driven, and the config strfry
 *       would read is parsed.
 *   S — syncs and presets (ADR § 3), in a child with child_process.spawn stubbed by a fake strfry that records its
 *       argv and exits 0, and NEGENTROPY_PRESETS_PATH pointed at a temp store.
 *   K — the kind-10040 routes (ADR § 4): the bin script runs for real against a fake `ws` (preloaded) that records
 *       every URL it would open and answers OK; the create-and-publish handler runs with execFile stubbed; the other
 *       two handlers and the .mjs are source sentinels (they write under /var/lib first).
 *   U — wiring this runner can't render: the switch's onPolicy prop and copy, RelaySettings' notes and badges.
 *   O — the API docs and the operator docs.
 *
 * Everything here FAILS against the code before this story except the tests marked (regression).
 * Nothing here opens a socket, signs with a real key, writes outside a temp dir or reaches a stack.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const VAR = 'BRAINSTORM_PUBLISH_LOCAL_ONLY';
const POLICY = path.join(REPO, 'src/api/publish-policy/index.js');
const OPENAPI = path.join(REPO, 'src/api/openapi.yaml');
const SWITCH = path.join(REPO, 'ui/src/pages/settings/PublishOutsideSwitch.jsx');
const RELAY_SETTINGS = path.join(REPO, 'ui/src/pages/settings/RelaySettings.jsx');
const BIN_10040 = path.join(REPO, 'bin/brainstorm-create-and-publish-kind10040.js');
const MJS_10040 = path.join(REPO, 'src/algos/nip85/publish_nip85_10040.mjs');
const H_SIGNED = path.join(REPO, 'src/api/export/nip85/commands/publish-signed-kind10040.js');
const H_EVENT = path.join(REPO, 'src/api/export/nip85/commands/kind10040.js');
const DOCS = {
  configuration: path.join(REPO, 'docs/CONFIGURATION.md'),
  development: path.join(REPO, 'docs/DEVELOPMENT.md'),
  operations: path.join(REPO, 'OPERATIONS.md'),
};

const OWNER = 'bb'.repeat(32);

// ADR publish-switch/0002 § 5, word for word.
const SYNC_NOTE = 'Ran download-only: this instance publishes to its own relay only.';
const SYNC_SKIP = 'Not run: this instance publishes to its own relay only, so nothing is uploaded.';
const NOTE_10040 = "Sent to this instance's own relay only: it publishes to its own relay only.";
const UI_COPY = {
  UPLOADS_PAUSED: 'Uploads are paused while this instance publishes to its own relay only. Streams and syncs that upload run download-only until you turn on Publish to outside relays above.',
  DOWNLOAD_ONLY_BADGE: 'download-only for now',
  PAUSED_BADGE: 'paused for now',
};

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }
const show = (v) => JSON.stringify(v);

const LOCAL_ONLY = { publishPolicy: { allowExternalPublish: false } };
const OUTSIDE = { publishPolicy: { allowExternalPublish: true } };

/* ───────────────────────── one child per scenario ───────────────────────── */

// Shared prelude: silence, the install-prefix redirect, mock res, the auth stub.
const PRELUDE = `
'use strict';
const fs = require('fs'); const path = require('path'); const Module = require('module'); const cp = require('child_process');
const { EventEmitter } = require('events');
const ROOT = process.env.PS_REPO; const spec = JSON.parse(process.env.PS_SPEC); const TMP = process.env.PS_TMP;
const logs = [];
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = (...a) => { logs.push(a.map(String).join(' ')); };
const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const orig = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(PREFIX)) request = path.join(ROOT, request.slice(PREFIX.length));
  return orig.call(this, request, ...rest);
};
const authId = require.resolve(path.join(ROOT, 'src/middleware/auth.js'));
const stub = new Module(authId, module); stub.filename = authId; stub.loaded = true;
stub.exports = { isOwner: () => false, isOwnerOrAdmin: () => true };
require.cache[authId] = stub;
const settingsFile = process.env.TAPESTRY_SETTINGS_PATH;
const mockRes = () => {
  const r = { statusCode: 200, body: undefined, headers: {}, chunks: [], ended: false, headersSent: false };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; r.headersSent = true; r.ended = true; if (r.done) r.done(); return r; };
  r.setHeader = (k, v) => { r.headers[k] = v; };
  r.writeHead = (c, h) => { r.statusCode = c; r.headersSent = true; Object.assign(r.headers, h || {}); };
  r.write = (c) => { r.chunks.push(String(c)); };
  r.end = () => { r.ended = true; if (r.done) r.done(); };
  r.finished = () => new Promise((resolve) => { if (r.ended) resolve(); else r.done = resolve; setTimeout(resolve, 4000); });
  return r;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { results: [], logs, error: null };
`;

const CHILD_ROUTER = PRELUDE + `
const MAP = {
  '/etc/strfry-router-tapestry.config': path.join(TMP, 'router.config'),
  '/var/lib/brainstorm/router-state.json': path.join(TMP, 'router-state.json'),
  '/var/log/supervisor/strfry-router-error.log': path.join(TMP, 'router.log'),
};
const REAL = {};
for (const m of ['existsSync', 'readFileSync', 'writeFileSync', 'statSync', 'openSync', 'appendFileSync', 'unlinkSync']) {
  REAL[m] = fs[m];
  fs[m] = function (p, ...rest) { return REAL[m].call(fs, (typeof p === 'string' && MAP[p]) || p, ...rest); };
}
const commands = [];
cp.exec = function (cmd, opts, cb) {
  if (typeof opts === 'function') cb = opts;
  commands.push(cmd);
  setImmediate(() => cb(null, /status/.test(cmd) ? 'strfry-router                    STOPPED   Dec 03 12:00 AM' : 'strfry-router: started', ''));
  return new EventEmitter();
};
const readConfig = () => { try { return REAL.readFileSync(MAP['/etc/strfry-router-tapestry.config'], 'utf8'); } catch { return null; } };
const readState = () => { try { return JSON.parse(REAL.readFileSync(MAP['/var/lib/brainstorm/router-state.json'], 'utf8')); } catch { return null; } };
const req = (body) => ({ body, localTrusted: true, session: {}, headers: {}, method: 'POST' });
(async () => {
  try {
    const rc = require(path.join(ROOT, 'src/api/strfry/routerConfig.js'));
    const pp = require(path.join(ROOT, 'src/api/publish-policy'));
    for (const s of spec.steps) {
      if (s.op === 'state') REAL.writeFileSync(MAP['/var/lib/brainstorm/router-state.json'], JSON.stringify({ streams: s.streams }, null, 2));
      else if (s.op === 'settings') REAL.writeFileSync(settingsFile, typeof s.content === 'string' ? s.content : JSON.stringify(s.content));
      else if (s.op === 'init') { await rc.initRouter(); out.results.push({ config: readConfig() }); }
      else if (s.op === 'save') { const res = mockRes(); await rc.handleUpdateRouterConfig(req({ streams: s.streams }), res); out.results.push({ status: res.statusCode, body: res.body, config: readConfig(), state: readState() }); }
      else if (s.op === 'toggle') { const res = mockRes(); await rc.handleToggleStream(req({ name: s.name, enabled: s.enabled }), res); out.results.push({ status: res.statusCode, body: res.body, config: readConfig(), state: readState() }); }
      else if (s.op === 'restart') { const res = mockRes(); await rc.handleRestartRouter(req({}), res); out.results.push({ status: res.statusCode, body: res.body, config: readConfig(), state: readState() }); }
      else if (s.op === 'reapply') {
        if (typeof rc.applyPublishPolicy !== 'function') { out.results.push({ missing: 'applyPublishPolicy' }); continue; }
        const result = await rc.applyPublishPolicy();
        out.results.push({ result, config: readConfig(), state: readState() });
      }
      else if (s.op === 'put') {
        const before = readConfig(); const res = mockRes();
        await pp.handlePutPublishPolicy({ method: 'PUT', body: s.body, session: {}, headers: {} }, res);
        const deadline = Date.now() + 4000;
        while (Date.now() < deadline && readConfig() === before) await sleep(50);
        await sleep(100);
        out.results.push({ status: res.statusCode, body: res.body, config: readConfig(), state: readState(), restarts: commands.filter((c) => /restart/.test(c)).length });
      }
      else throw new Error('unknown op ' + s.op);
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  process.stdout.write('\\n@@RESULT@@' + JSON.stringify(out));
  process.exit(0);
})();
`;

const CHILD_SYNC = PRELUDE + `
const spawns = [];
cp.spawn = function (cmd, args) {
  const proc = new EventEmitter();
  proc.stdout = new EventEmitter(); proc.stderr = new EventEmitter(); proc.pid = 4242 + spawns.length; proc.kill = () => {};
  spawns.push({ cmd, args: [...args] });
  setTimeout(() => {
    proc.stderr.emit('data', Buffer.from('Set reconcile complete. Have 0 need 0\\nDOWN: 0 events (0 remaining)\\nUP: 0 events (0 remaining)\\n'));
    proc.emit('close', 0);
  }, 20);
  return proc;
};
const handlers = {};
const app = { post: (p, ...fns) => { handlers['POST ' + p] = fns[fns.length - 1]; }, get: (p, ...fns) => { handlers['GET ' + p] = fns[fns.length - 1]; }, put() {}, delete() {} };
const dirOf = (args) => { const i = args.indexOf('--dir'); return i < 0 ? null : args[i + 1]; };
(async () => {
  try {
    const ns = require(path.join(ROOT, 'src/api/strfry/negentropySync.js'));
    ns.registerNegentropySyncRoutes(app);
    const np = require(path.join(ROOT, 'src/api/strfry/negentropyPresets.js'));
    for (const s of spec.steps) {
      const before = spawns.length;
      if (s.op === 'post') {
        const res = mockRes();
        handlers['POST /api/strfry/negentropy-sync']({ body: { relay: s.relay, dir: s.dir, filter: { kinds: [1] } }, localTrusted: true, session: {}, on() {} }, res);
        await res.finished();
        out.results.push({ status: res.statusCode, body: res.body, spawned: spawns.slice(before).map((x) => ({ dir: dirOf(x.args), relay: x.args[1] })) });
      } else if (s.op === 'stream') {
        const res = mockRes();
        handlers['GET /api/strfry/negentropy-sync/stream']({ query: { relay: s.relay, dir: s.dir, filter: JSON.stringify({ kinds: [1] }) }, localTrusted: true, session: {}, on() {} }, res);
        await res.finished();
        out.results.push({ status: res.statusCode, body: res.body === undefined ? null : res.body, sse: res.chunks.join(''), ended: res.ended, contentType: res.headers['Content-Type'] || null, spawned: spawns.slice(before).map((x) => ({ dir: dirOf(x.args), relay: x.args[1] })) });
      } else if (s.op === 'run') {
        let result; let threw = null;
        try { result = await ns.runStrfrySync(s.relay, s.dir, { kinds: [1] }, { timeoutMs: 3000 }); } catch (e) { threw = String(e && e.message); }
        out.results.push({ result: result === undefined ? null : result, threw, spawned: spawns.slice(before).map((x) => ({ dir: dirOf(x.args), relay: x.args[1] })) });
      } else if (s.op === 'presets') {
        fs.writeFileSync(process.env.NEGENTROPY_PRESETS_PATH, JSON.stringify({ version: 1, presets: s.presets }, null, 2));
        const r = await np.runEnabledPresets();
        out.results.push({ run: r, store: JSON.parse(fs.readFileSync(process.env.NEGENTROPY_PRESETS_PATH, 'utf8')), spawned: spawns.slice(before).map((x) => ({ dir: dirOf(x.args), relay: x.args[1] })) });
      } else if (s.op === 'status') {
        const res = mockRes();
        handlers['GET /api/strfry/negentropy-sync/status']({ query: {}, localTrusted: true, session: {}, on() {} }, res);
        out.results.push({ body: res.body });
      } else throw new Error('unknown op ' + s.op);
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  process.stdout.write('\\n@@RESULT@@' + JSON.stringify(out));
  process.exit(0);
})();
`;

const CHILD_HANDLER = PRELUDE + `
const calls = [];
cp.execFile = function (cmd, args, opts, cb) { if (typeof opts === 'function') cb = opts; calls.push([cmd, ...(args || [])]); setImmediate(() => cb(null, 'done', '')); return new EventEmitter(); };
cp.spawn = function () { throw new Error('spawn must not run here'); };
(async () => {
  try {
    const h = require(path.join(ROOT, 'src/api/export/nip85/commands/create-and-publish-kind10040.js'));
    for (const s of spec.steps) {
      if (s.op === 'create') {
        const res = mockRes();
        h.handleCreateAndPublishKind10040({ session: { authenticated: true }, body: {}, headers: {} }, res);
        await res.finished();
        out.results.push({ status: res.statusCode, body: res.body === undefined ? null : res.body, ran: calls.length });
      } else throw new Error('unknown op ' + s.op);
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  process.stdout.write('\\n@@RESULT@@' + JSON.stringify(out));
  process.exit(0);
})();
`;

/**
 * Run one scenario. `env` is the variable's value or undefined (removed); `settings` an object (JSON), a string (raw)
 * or null (no file); `extraEnv` more variables for the child.
 */
function runChild(script, { env, settings = null, conf = '', steps, extraEnv = {} }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-switch-2-'));
  const confFile = path.join(dir, 'brainstorm.conf');
  const settingsFile = path.join(dir, 'settings.json');
  fs.writeFileSync(confFile, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"${NL}${conf}`);
  if (settings !== null) fs.writeFileSync(settingsFile, typeof settings === 'string' ? settings : JSON.stringify(settings, null, 2) + NL);
  const childEnv = {
    ...process.env, PS_REPO: REPO, PS_SPEC: JSON.stringify({ steps }), PS_TMP: dir,
    TAPESTRY_SETTINGS_PATH: settingsFile, BRAINSTORM_CONF_PATH: confFile, BRAINSTORM_BASE_DIR: dir,
    NEGENTROPY_PRESETS_PATH: path.join(dir, 'negentropy-presets.json'), ...extraEnv,
  };
  delete childEnv[VAR];
  if (env !== undefined) childEnv[VAR] = env;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: REPO, env: childEnv, encoding: 'utf8', timeout: 90000 });
  const marker = String(child.stdout || '').lastIndexOf('@@RESULT@@');
  let data = null;
  if (marker >= 0) { try { data = JSON.parse(child.stdout.slice(marker + '@@RESULT@@'.length)); } catch { /* reported below */ } }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp */ }
  assert(data, `the child produced no result (status ${child.status}; stderr: ${String(child.stderr || '').slice(0, 400)})`);
  assert(!data.error, `the child threw: ${String(data.error).slice(0, 700)}`);
  return data.results;
}

/** The streams in a router config, as { name: dir }. */
function streamsIn(configText) {
  const out = {};
  for (const m of String(configText || '').matchAll(/^ {4}(\w+) \{\n {8}dir = "(\w+)"/gm)) out[m[1]] = m[2];
  return out;
}

const stream = (name, dir, enabled = true) => ({
  name, description: '', dir, filter: { kinds: [1], limit: 0 }, urls: [`wss://${name.toLowerCase()}.example`], pluginDown: '', pluginUp: '', enabled,
});
const STREAMS = [stream('bothStream', 'both'), stream('upStream', 'up'), stream('downStream', 'down'), stream('offStream', 'both', false)];
const SAVED = { bothStream: 'both', upStream: 'up', downStream: 'down', offStream: 'both' };
const LOCAL_ONLY_CONFIG = { bothStream: 'down', downStream: 'down' };
const OUTSIDE_CONFIG = { bothStream: 'both', upStream: 'up', downStream: 'down' };
const savedDirs = (state) => Object.fromEntries(((state && state.streams) || []).map((s) => [s.name, s.dir]));

/* ───────────────────────── D — the one rule and the copy ───────────────────────── */

test('D1: directionUnderPolicy(dir, localOnly) follows ADR § 1\'s table: both → down, up → nothing, down stays; nothing changes when outside is allowed (AC-1, AC-3)', () => {
  delete require.cache[require.resolve(POLICY)];
  const pp = require(POLICY);
  assert(typeof pp.directionUnderPolicy === 'function', 'src/api/publish-policy/index.js must export directionUnderPolicy(dir, localOnly) (ADR § 1)');
  const table = [
    ['down', false, { dir: 'down', paused: false }], ['both', false, { dir: 'both', paused: false }], ['up', false, { dir: 'up', paused: false }],
    ['down', true, { dir: 'down', paused: false }], ['both', true, { dir: 'down', paused: true }], ['up', true, { dir: null, paused: true }],
  ];
  const wrong = table.filter(([d, l, want]) => show(pp.directionUnderPolicy(d, l)) !== show(want))
    .map(([d, l, want]) => `directionUnderPolicy(${show(d)}, ${l}) must be ${show(want)}, got ${show(pp.directionUnderPolicy(d, l))}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('D2: the server-side copy is exported word for word (ADR § 5)', () => {
  delete require.cache[require.resolve(POLICY)];
  const pp = require(POLICY);
  const want = { LOCAL_ONLY_SYNC_NOTE: SYNC_NOTE, LOCAL_ONLY_SYNC_SKIP: SYNC_SKIP, LOCAL_ONLY_10040_NOTE: NOTE_10040 };
  const wrong = Object.entries(want).filter(([k, v]) => pp[k] !== v).map(([k, v]) => `${k} must be ${show(v)}, got ${show(pp[k])}`);
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── R — the router ───────────────────────── */

test('R1: at boot while local-only, the config strfry reads uploads nothing — both runs down, up is left out — and router-state.json keeps every saved direction (AC-1, AC-2)', () => {
  const [boot] = runChild(CHILD_ROUTER, { settings: LOCAL_ONLY, steps: [{ op: 'state', streams: STREAMS }, { op: 'init' }] });
  const got = streamsIn(boot.config);
  assert(show(got) === show(LOCAL_ONLY_CONFIG), `the booted config must hold ${show(LOCAL_ONLY_CONFIG)}; it holds ${show(got)}`);
});

test('R2: the environment\'s starting point and an unreadable settings file both count as local-only at boot (AC-2, ADR 0001 § 1)', () => {
  const wrong = [];
  const [env] = runChild(CHILD_ROUTER, { env: 'true', settings: null, steps: [{ op: 'state', streams: STREAMS }, { op: 'init' }] });
  if (show(streamsIn(env.config)) !== show(LOCAL_ONLY_CONFIG)) wrong.push(`${VAR}=true, no settings file: expected ${show(LOCAL_ONLY_CONFIG)}, got ${show(streamsIn(env.config))}`);
  const [bad] = runChild(CHILD_ROUTER, { settings: '{ not json', steps: [{ op: 'state', streams: STREAMS }, { op: 'init' }] });
  if (show(streamsIn(bad.config)) !== show(LOCAL_ONLY_CONFIG)) wrong.push(`settings.json unreadable: expected ${show(LOCAL_ONLY_CONFIG)}, got ${show(streamsIn(bad.config))}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('R3 (regression): with outside publishing allowed, the router runs every enabled stream in its saved direction', () => {
  const [boot] = runChild(CHILD_ROUTER, { settings: OUTSIDE, steps: [{ op: 'state', streams: STREAMS }, { op: 'init' }] });
  assert(show(streamsIn(boot.config)) === show(OUTSIDE_CONFIG), `expected ${show(OUTSIDE_CONFIG)}, got ${show(streamsIn(boot.config))}`);
});

test('R4: save, toggle and restart from the Relays page obey local-only, keep the saved directions, and name the paused streams (AC-2, ADR § 2)', () => {
  const [save, toggle, restart] = runChild(CHILD_ROUTER, {
    settings: LOCAL_ONLY,
    steps: [
      { op: 'state', streams: STREAMS },
      { op: 'save', streams: STREAMS },
      { op: 'toggle', name: 'offStream', enabled: true },
      { op: 'restart' },
    ],
  });
  const wrong = [];
  const check = (label, r, wantConfig, wantPaused) => {
    if (r.status !== 200 || !r.body || r.body.success !== true) { wrong.push(`${label}: expected 200 success, got ${r.status} ${show(r.body)}`); return; }
    const got = streamsIn(r.config);
    if (show(got) !== show(wantConfig)) wrong.push(`${label}: the config must hold ${show(wantConfig)}, it holds ${show(got)}`);
    const paused = r.body.pausedByLocalOnly;
    if (!Array.isArray(paused) || show([...paused].sort()) !== show([...wantPaused].sort())) wrong.push(`${label}: the answer must carry pausedByLocalOnly ${show(wantPaused)}, got ${show(paused)}`);
  };
  check('save', save, LOCAL_ONLY_CONFIG, ['bothStream', 'upStream']);
  if (show(savedDirs(save.state)) !== show(SAVED)) wrong.push(`save: router-state.json must keep ${show(SAVED)}, it holds ${show(savedDirs(save.state))}`);
  check('toggle offStream on', toggle, { ...LOCAL_ONLY_CONFIG, offStream: 'down' }, ['bothStream', 'upStream', 'offStream']);
  if (show(savedDirs(toggle.state)) !== show(SAVED)) wrong.push(`toggle: router-state.json must keep ${show(SAVED)}, it holds ${show(savedDirs(toggle.state))}`);
  check('restart', restart, { ...LOCAL_ONLY_CONFIG, offStream: 'down' }, ['bothStream', 'upStream', 'offStream']);
  assert(wrong.length === 0, wrong.join(NL));
});

test('R5 (regression): with outside publishing allowed, a save answers no pausedByLocalOnly', () => {
  const [save] = runChild(CHILD_ROUTER, { settings: OUTSIDE, steps: [{ op: 'state', streams: STREAMS }, { op: 'save', streams: STREAMS }] });
  assert(save.status === 200 && save.body && save.body.success === true, `expected 200 success, got ${save.status} ${show(save.body)}`);
  const paused = save.body.pausedByLocalOnly;
  assert(paused === undefined || (Array.isArray(paused) && paused.length === 0), `no stream is paused when outside publishing is allowed; got pausedByLocalOnly ${show(paused)}`);
});

test('R6: applyPublishPolicy() re-applies the saved streams under the policy as it is now, and writes nothing to router-state.json (ADR § 2)', () => {
  const r = runChild(CHILD_ROUTER, {
    settings: OUTSIDE,
    steps: [
      { op: 'state', streams: STREAMS }, { op: 'init' },
      { op: 'settings', content: LOCAL_ONLY }, { op: 'reapply' },
      { op: 'settings', content: OUTSIDE }, { op: 'reapply' },
    ],
  });
  assert(!r[1].missing, 'src/api/strfry/routerConfig.js must export applyPublishPolicy() (ADR § 2)');
  const wrong = [];
  if (show(streamsIn(r[1].config)) !== show(LOCAL_ONLY_CONFIG)) wrong.push(`after turning local-only on: expected ${show(LOCAL_ONLY_CONFIG)}, got ${show(streamsIn(r[1].config))}`);
  if (show(streamsIn(r[2].config)) !== show(OUTSIDE_CONFIG)) wrong.push(`after turning it off again: expected ${show(OUTSIDE_CONFIG)}, got ${show(streamsIn(r[2].config))}`);
  if (show(savedDirs(r[2].state)) !== show(SAVED)) wrong.push(`router-state.json must keep ${show(SAVED)}, it holds ${show(savedDirs(r[2].state))}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('R7: PUT /api/publish-policy re-applies the router with no other action: within seconds it uploads nothing, and turning it off restores every saved direction; the PUT\'s answer is unchanged (AC-1, ADR § 2)', () => {
  const [, off, on] = runChild(CHILD_ROUTER, {
    settings: OUTSIDE,
    steps: [
      { op: 'state', streams: STREAMS }, { op: 'init' },
      { op: 'put', body: { allowExternalPublish: false } },
      { op: 'put', body: { allowExternalPublish: true } },
    ],
  });
  const wrong = [];
  if (show(off.body) !== show({ success: true, allowExternalPublish: false, source: 'owner' })) wrong.push(`the PUT's answer must stay exactly ADR 0001's; got ${show(off.body)}`);
  if (show(streamsIn(off.config)) !== show(LOCAL_ONLY_CONFIG)) wrong.push(`after PUT false the running router's config must hold ${show(LOCAL_ONLY_CONFIG)} within 4 s; it holds ${show(streamsIn(off.config))}`);
  if (show(streamsIn(on.config)) !== show(OUTSIDE_CONFIG)) wrong.push(`after PUT true it must hold ${show(OUTSIDE_CONFIG)} again; it holds ${show(streamsIn(on.config))}`);
  if (show(savedDirs(on.state)) !== show(SAVED)) wrong.push(`router-state.json must keep ${show(SAVED)}, it holds ${show(savedDirs(on.state))}`);
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── S — syncs and presets ───────────────────────── */

test('S1: a both sync from the Relays page runs download-only while local-only, and says so (AC-3, ADR § 3)', () => {
  const [post] = runChild(CHILD_SYNC, { settings: LOCAL_ONLY, steps: [{ op: 'post', relay: 'wss://s1.example', dir: 'both' }] });
  const wrong = [];
  if (show(post.spawned.map((x) => x.dir)) !== show(['down'])) wrong.push(`strfry must run once with --dir down; it ran with ${show(post.spawned)}`);
  if (!post.body || post.body.downloadOnly !== true) wrong.push(`the answer must carry downloadOnly: true; got ${show(post.body)}`);
  if (!post.body || post.body.note !== SYNC_NOTE) wrong.push(`the answer must carry note ${show(SYNC_NOTE)}; got ${show(post.body && post.body.note)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('S2: an up sync from the Relays page doesn\'t run while local-only, answers why, and leaves the sync slot free (AC-3, ADR § 3)', () => {
  const [post, status] = runChild(CHILD_SYNC, { settings: LOCAL_ONLY, steps: [{ op: 'post', relay: 'wss://s2.example', dir: 'up' }, { op: 'status' }] });
  const wrong = [];
  if (post.spawned.length !== 0) wrong.push(`strfry must not run; it ran ${show(post.spawned)}`);
  const want = { success: false, code: 'local-only', error: SYNC_SKIP };
  if (post.status !== 200 || !post.body || post.body.success !== false || post.body.code !== 'local-only' || post.body.error !== SYNC_SKIP) wrong.push(`expected 200 ${show(want)}, got ${post.status} ${show(post.body)}`);
  if (status.body && status.body.active) wrong.push(`the sync slot must stay free; status answered ${show(status.body)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('S3: the streaming sync obeys too — both runs download-only and its start event says so; up streams one skipped event with the reason, then ends (AC-3, ADR § 3, Amendment 1 item 1)', () => {
  const [both, up, status] = runChild(CHILD_SYNC, { settings: LOCAL_ONLY, steps: [{ op: 'stream', relay: 'wss://s3a.example', dir: 'both' }, { op: 'stream', relay: 'wss://s3b.example', dir: 'up' }, { op: 'status' }] });
  const wrong = [];
  if (show(both.spawned.map((x) => x.dir)) !== show(['down'])) wrong.push(`both: strfry must run with --dir down; it ran ${show(both.spawned)}`);
  const start = (both.sse.match(/event: start\ndata: (.*)\n/) || [])[1];
  let startData = null; try { startData = JSON.parse(start); } catch { /* reported */ }
  if (!startData || startData.downloadOnly !== true || startData.note !== SYNC_NOTE) wrong.push(`both: the start event must carry downloadOnly: true and note ${show(SYNC_NOTE)}; it was ${show(start)}`);
  if (up.spawned.length !== 0) wrong.push(`up: strfry must not run; it ran ${show(up.spawned)}`);
  // An EventSource can't read a non-200 body, so the skip travels as an event on a 200 stream (Amendment 1 item 1).
  const want = { success: false, code: 'local-only', error: SYNC_SKIP };
  const events = [...String(up.sse || '').matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ event: m[1], data: m[2] }));
  if (up.status !== 200 || !String(up.contentType || '').includes('text/event-stream')) wrong.push(`up: expected a 200 text/event-stream answer; got ${up.status} ${show(up.contentType)} body ${show(up.body)}`);
  if (events.length !== 1 || events[0].event !== 'skipped' || events[0].data !== show(want)) wrong.push(`up: expected exactly one event, skipped, with data ${show(want)}; got ${show(events)}`);
  if (!up.ended) wrong.push('up: the response must end after the skipped event');
  if (status.body && status.body.active) wrong.push(`up: the sync slot must stay free; status answered ${show(status.body)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('S4: the presets\' path, runStrfrySync, runs both as down and resolves { skipped: "local-only" } for up without spawning (AC-3, ADR § 3)', () => {
  const [both, up] = runChild(CHILD_SYNC, { settings: LOCAL_ONLY, steps: [{ op: 'run', relay: 'wss://s4a.example', dir: 'both' }, { op: 'run', relay: 'wss://s4b.example', dir: 'up' }] });
  const wrong = [];
  if (show(both.spawned.map((x) => x.dir)) !== show(['down'])) wrong.push(`both: expected one run with --dir down, got ${show(both.spawned)}`);
  if (up.threw) wrong.push(`up: must resolve, not reject; it threw ${show(up.threw)}`);
  else if (!up.result || up.result.skipped !== 'local-only') wrong.push(`up: must resolve { skipped: "local-only" }, got ${show(up.result)}`);
  if (up.spawned.length !== 0) wrong.push(`up: strfry must not run; it ran ${show(up.spawned)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('S5: the scheduled preset run uploads nothing while local-only: up is skipped (not failed) with the reason, both runs download-only, and the store keeps every direction (AC-3, ADR § 3)', () => {
  const preset = (id, name, dir) => ({ id, name, relay: `wss://${id}.example`, dir, filter: { kinds: [1] }, enabled: true });
  const presets = [preset('p1', 'a-both', 'both'), preset('p2', 'b-up', 'up'), preset('p3', 'c-down', 'down')];
  const [r] = runChild(CHILD_SYNC, { settings: LOCAL_ONLY, steps: [{ op: 'presets', presets }] });
  const wrong = [];
  const spawned = Object.fromEntries(r.spawned.map((x) => [x.relay, x.dir]));
  if (show(spawned) !== show({ 'wss://p1.example': 'down', 'wss://p3.example': 'down' })) wrong.push(`strfry must run p1 and p3 with --dir down and not p2; it ran ${show(r.spawned)}`);
  if (!r.run || r.run.failed !== 0) wrong.push(`no preset may count as failed; the run answered ${show(r.run)}`);
  const byId = Object.fromEntries(r.store.presets.map((p) => [p.id, p]));
  if (!byId.p2 || !byId.p2.lastRun || byId.p2.lastRun.skipped !== SYNC_SKIP) wrong.push(`p2's lastRun.skipped must be ${show(SYNC_SKIP)}; it is ${show(byId.p2 && byId.p2.lastRun)}`);
  if (!byId.p1 || !byId.p1.lastRun || byId.p1.lastRun.downloadOnly !== true) wrong.push(`p1's lastRun must carry downloadOnly: true; it is ${show(byId.p1 && byId.p1.lastRun)}`);
  const dirs = r.store.presets.map((p) => p.dir);
  if (show(dirs) !== show(['both', 'up', 'down'])) wrong.push(`the store must keep the saved directions ["both","up","down"]; it holds ${show(dirs)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('S6 (regression): with outside publishing allowed, both passes no --dir, up passes --dir up, and nothing says download-only', () => {
  const [both, up] = runChild(CHILD_SYNC, { settings: OUTSIDE, steps: [{ op: 'post', relay: 'wss://s6a.example', dir: 'both' }, { op: 'post', relay: 'wss://s6b.example', dir: 'up' }] });
  const wrong = [];
  if (show(both.spawned.map((x) => x.dir)) !== show([null])) wrong.push(`both: expected one run with no --dir, got ${show(both.spawned)}`);
  if (both.body && both.body.downloadOnly) wrong.push(`both: the answer must not say downloadOnly; got ${show(both.body)}`);
  if (show(up.spawned.map((x) => x.dir)) !== show(['up'])) wrong.push(`up: expected one run with --dir up, got ${show(up.spawned)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── K — the kind-10040 routes ───────────────────────── */

// A fake `ws`, preloaded with -r: records every URL the script would open and answers OK to its EVENT.
const FAKE_WS = `
const Module = require('module'); const fs = require('fs'); const { EventEmitter } = require('events');
class FakeWS extends EventEmitter {
  constructor(url) { super(); fs.appendFileSync(process.env.PS_SOCKETS, url + '\\n'); this.readyState = 1; setImmediate(() => this.emit('open')); }
  send(msg) { let id = null; try { id = JSON.parse(msg)[1].id; } catch {} setImmediate(() => this.emit('message', Buffer.from(JSON.stringify(['OK', id, true, ''])))); }
  close() { this.readyState = 3; setImmediate(() => this.emit('close')); }
  terminate() { this.close(); }
}
FakeWS.OPEN = 1; FakeWS.CLOSED = 3;
const load = Module._load;
Module._load = function (request, ...rest) { if (request === 'ws') return FakeWS; return load.call(this, request, ...rest); };
`;

function runBin10040({ settings, relayUrl }) {
  const { finalizeEvent, generateSecretKey } = require('nostr-tools');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-switch-10040-'));
  const event = finalizeEvent({ kind: 10040, created_at: Math.floor(Date.now() / 1000), tags: [], content: '' }, generateSecretKey());
  const eventFile = path.join(dir, 'kind10040_signed.json');
  fs.writeFileSync(eventFile, JSON.stringify(event));
  const preload = path.join(dir, 'fake-ws.js');
  fs.writeFileSync(preload, FAKE_WS);
  const sockets = path.join(dir, 'sockets.txt');
  fs.writeFileSync(sockets, '');
  const confFile = path.join(dir, 'brainstorm.conf');
  fs.writeFileSync(confFile, [
    `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`,
    ...(relayUrl ? [`export BRAINSTORM_RELAY_URL="${relayUrl}"`] : []),
    'export BRAINSTORM_NIP85_RELAYS="wss://nip85-a.example,wss://nip85-b.example"',
    'export BRAINSTORM_POPULAR_GENERAL_PURPOSE_RELAYS="wss://general-a.example"',
  ].join(NL) + NL);
  const settingsFile = path.join(dir, 'settings.json');
  fs.writeFileSync(settingsFile, JSON.stringify(settings));
  const env = { ...process.env, BRAINSTORM_CONF_PATH: confFile, TAPESTRY_SETTINGS_PATH: settingsFile, BRAINSTORM_BASE_DIR: dir, PS_SOCKETS: sockets };
  delete env[VAR];
  delete env.BRAINSTORM_RELAY_URL; // the brainstorm.conf above decides it; the gate's own environment may set one
  const child = spawnSync(process.execPath, ['-r', preload, BIN_10040, eventFile], { cwd: REPO, env, encoding: 'utf8', timeout: 60000 });
  const opened = fs.readFileSync(sockets, 'utf8').split(NL).filter(Boolean);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temp */ }
  return { status: child.status, opened, output: `${child.stdout || ''}${child.stderr || ''}` };
}

test('K1: the kind-10040 script sends only to this instance\'s relay while local-only, and says so (AC-4, ADR § 4)', () => {
  const r = runBin10040({ settings: LOCAL_ONLY, relayUrl: 'wss://own.example' });
  const wrong = [];
  if (show(r.opened) !== show(['wss://own.example'])) wrong.push(`it must open only wss://own.example; it opened ${show(r.opened)}`);
  if (!r.output.includes(NOTE_10040)) wrong.push(`it must print ${show(NOTE_10040)}; it printed ${show(r.output.slice(-600))}`);
  if (r.status !== 0) wrong.push(`it must exit 0, exited ${r.status}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('K2: with no BRAINSTORM_RELAY_URL while local-only, the kind-10040 script opens no socket and exits 0 with the note (ADR § 4)', () => {
  const r = runBin10040({ settings: LOCAL_ONLY, relayUrl: '' });
  const wrong = [];
  if (r.opened.length !== 0) wrong.push(`it must open no socket; it opened ${show(r.opened)}`);
  if (!r.output.includes(NOTE_10040)) wrong.push(`it must print ${show(NOTE_10040)}`);
  if (r.status !== 0) wrong.push(`it must exit 0, exited ${r.status}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('K3 (regression): with outside publishing allowed, the kind-10040 script still sends to this relay, the NIP-85 relays and the general-purpose relays', () => {
  const r = runBin10040({ settings: OUTSIDE, relayUrl: 'wss://own.example' });
  const want = ['wss://own.example', 'wss://nip85-a.example', 'wss://nip85-b.example', 'wss://general-a.example'];
  assert(show(r.opened) === show(want), `expected ${show(want)}, opened ${show(r.opened)} (exit ${r.status}; ${r.output.slice(-400)})`);
});

test('K4: POST /api/create-and-publish-kind10040 answers localOnly and the note while local-only, and localOnly: false without a note otherwise (AC-4, ADR § 4)', () => {
  const [on] = runChild(CHILD_HANDLER, { settings: LOCAL_ONLY, steps: [{ op: 'create' }] });
  const [off] = runChild(CHILD_HANDLER, { settings: OUTSIDE, steps: [{ op: 'create' }] });
  const wrong = [];
  if (!on.body || on.body.localOnly !== true || on.body.note !== NOTE_10040) wrong.push(`local-only: the answer must carry localOnly: true and note ${show(NOTE_10040)}; got ${show(on.body)}`);
  if (!off.body || off.body.localOnly !== false || 'note' in off.body) wrong.push(`outside allowed: the answer must carry localOnly: false and no note; got ${show(off.body)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('K5: the other two kind-10040 handlers and the .mjs publisher read the one policy and say so (AC-4, ADR § 4)', () => {
  const wrong = [];
  for (const [label, file] of [['publish-signed-kind10040.js', H_SIGNED], ['kind10040.js (publish-kind10040-event)', H_EVENT]]) {
    const src = safeRead(file);
    if (!/isPublishLocalOnly\s*\(/.test(src)) wrong.push(`${label} must ask isPublishLocalOnly() when the request arrives`);
    if (!/localOnly\s*:/.test(src)) wrong.push(`${label}'s answer must carry localOnly`);
    if (!/LOCAL_ONLY_10040_NOTE/.test(src)) wrong.push(`${label} must answer the note LOCAL_ONLY_10040_NOTE when local-only`);
  }
  const mjs = safeRead(MJS_10040);
  if (!/api\/publish-policy/.test(mjs) || !/isPublishLocalOnly\s*\(/.test(mjs)) wrong.push('publish_nip85_10040.mjs must read the policy through src/api/publish-policy (isPublishLocalOnly())');
  if (!/LOCAL_ONLY_10040_NOTE/.test(mjs)) wrong.push('publish_nip85_10040.mjs must print LOCAL_ONLY_10040_NOTE when local-only');
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── U — the Relays page ───────────────────────── */

test('U1: the switch reports the policy to its page through an optional onPolicy prop, and exports LOCAL_ONLY_UPLOAD_COPY word for word (AC-5, ADR § 5)', () => {
  const src = safeRead(SWITCH);
  const wrong = [];
  if (!/export\s+default\s+function\s+PublishOutsideSwitch\s*\(\s*\{[^}]*\bonPolicy\b/.test(src)) wrong.push('PublishOutsideSwitch must take an optional onPolicy prop');
  if ((src.match(/onPolicy\s*\(/g) || []).length < 2 && !/onPolicy\?\.\(/.test(src)) wrong.push('it must call onPolicy after the first read and after each successful save');
  if (!/export\s+const\s+LOCAL_ONLY_UPLOAD_COPY\s*=/.test(src)) wrong.push('it must export LOCAL_ONLY_UPLOAD_COPY');
  for (const [k, v] of Object.entries(UI_COPY)) if (!src.includes(v)) wrong.push(`LOCAL_ONLY_UPLOAD_COPY.${k} must be ${show(v)}`);
  assert(wrong.length === 0, wrong.join(NL));
});

test('U2: RelaySettings hands localOnly to the router and sync sections, which show the paused note in a status region and the two badges (AC-5, ADR § 5)', () => {
  const src = safeRead(RELAY_SETTINGS);
  const wrong = [];
  if (!/<PublishOutsideSwitch[^>]*\bonPolicy=/.test(src)) wrong.push('RelaySettings must pass onPolicy to <PublishOutsideSwitch />');
  if (!/<RouterStatus[^>]*\blocalOnly=/.test(src)) wrong.push('RelaySettings must pass localOnly to <RouterStatus />');
  if (!/<NegentropySync[^>]*\blocalOnly=/.test(src)) wrong.push('RelaySettings must pass localOnly to <NegentropySync />');
  if (!/function\s+RouterStatus\s*\(\s*\{[^}]*\blocalOnly\b/.test(src)) wrong.push('RouterStatus must take localOnly');
  if (!/function\s+NegentropySync\s*\(\s*\{[^}]*\blocalOnly\b/.test(src)) wrong.push('NegentropySync must take localOnly');
  for (const k of Object.keys(UI_COPY)) if (!src.includes(k)) wrong.push(`RelaySettings must use LOCAL_ONLY_UPLOAD_COPY.${k}`);
  if ((src.match(/role=["']status["']/g) || []).length < 2) wrong.push('the paused note must sit in a role="status" region in both sections');
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── O — the docs ───────────────────────── */

test('O1: the API docs describe pausedByLocalOnly, downloadOnly, the local-only skip as the stream\'s skipped event, and the kind-10040 answers (ADR Implementation notes, Amendment 1 item 1)', () => {
  const doc = safeRead(OPENAPI);
  const missing = ['pausedByLocalOnly', 'downloadOnly', 'local-only', 'localOnly'].filter((w) => !doc.includes(w));
  assert(missing.length === 0, `openapi.yaml must mention ${missing.map(show).join(', ')}`);
  const at = doc.indexOf('/api/strfry/negentropy-sync/stream:');
  const next = doc.slice(at + 1).search(/\n  \/api\//);
  const route = at < 0 ? '' : doc.slice(at, next < 0 ? undefined : at + 1 + next);
  assert(route, 'openapi.yaml must document /api/strfry/negentropy-sync/stream');
  assert(/`skipped`|event: skipped|skipped event/.test(route), 'the stream route must document the skipped event an up sync sends while local-only');
  const conflict = (route.match(/'409':[\s\S]*?(?=\n        '\d{3}':|$)/) || [''])[0];
  assert(!/local-only/.test(conflict), `the stream's 409 must no longer name local-only; it reads ${show(conflict.trim().slice(0, 300))}`);
});

test('O2: the operator docs no longer say the router, syncs and kind-10040 routes ignore the switch, and say uploads run download-only (ADR Consequences)', () => {
  const wrong = [];
  for (const [label, file] of Object.entries(DOCS)) {
    const text = safeRead(file);
    if (/story 2/i.test(text) && /publish-switch story 2/i.test(text)) wrong.push(`${label}: still says the router/syncs wait for publish-switch story 2`);
  }
  if (!/download-only/i.test(safeRead(DOCS.configuration))) wrong.push('docs/CONFIGURATION.md must say uploads run download-only while local-only');
  assert(wrong.length === 0, wrong.join(NL));
});

/* ───────────────────────── runner ───────────────────────── */

async function run() {
  console.log(`${NL}=== publish-switch-uploads (publish-switch #2) ===`);
  let pass = 0, fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass++; }
    catch (err) { console.log(`  FAIL  ${name}${NL}        ${String(err.message).split(NL).join(`${NL}        `)}`); failures.push({ name, message: err.message }); fail++; }
  }
  console.log(`${NL}publish-switch-uploads: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
