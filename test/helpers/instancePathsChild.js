'use strict';
/**
 * A child process that records where the server's code looks — story graph-operations-first-slice #68
 * (ADR graph-operations-first-slice/0068; test plan 68-paths-from-settings.test-plan.md). Run as
 * `node test/helpers/instancePathsChild.js <spec.json> <out.json>`, never required in-process.
 *
 * Before it loads anything of the checkout it:
 *   - replaces Module._resolveFilename with a recorder that maps nothing: every request is recorded, and a request
 *     for a module the spec hides (`hide: { 'nostr-tools': ['src/middleware/auth.js'] }`, from those files, or from
 *     every file when the list is empty) fails as a missing module does;
 *   - wraps `fs` (sync, callback and promise forms) so every path opened, read, written, listed or tested is recorded,
 *     with the step it was recorded in. With `block` on (the default), a path under /var/lib/brainstorm,
 *     /var/log/brainstorm, /etc, the install path or HOME answers ENOENT and is never touched.
 *
 * Then it runs the spec's steps in order. A step is a name from STEPS below, or { name, eval } whose `eval` is the
 * body of an async function given `ctx` ({ ROOT, env, require, step results so far }); what it returns is the
 * step's result. A step that throws records its error and the next one runs.
 *
 *   out.json: { requests: [string], records: [{ step, op, path, blocked, write }], results: { [step]: value },
 *               errors: { [step]: message }, roots: [string] }
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const [SPEC_FILE, OUT_FILE] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(SPEC_FILE, 'utf8'));
const out = { requests: [], records: [], results: {}, errors: {}, roots: [] };

const realWrite = fs.writeFileSync;
function finish(code) {
  try { realWrite(OUT_FILE, JSON.stringify(out)); } catch (e) { process.stderr.write(`instancePathsChild: cannot write ${OUT_FILE}: ${e.message}\n`); code = 2; }
  process.exit(code);
}

if (!spec.loud) for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};

// ── the resolver recorder ──
// hide: { [module]: [files of the checkout it is hidden from] }; an empty list hides it from every file.
const HIDE = spec.hide || {};
const realResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string') {
    out.requests.push(request);
    const from = HIDE[request];
    const parent = rest[0] && rest[0].filename;
    if (Array.isArray(from) && (from.length === 0 || from.some((rel) => path.join(ROOT, rel) === parent))) {
      const err = new Error(`Cannot find module '${request}' (hidden by the test)`);
      err.code = 'MODULE_NOT_FOUND';
      throw err;
    }
  }
  return realResolve.call(this, request, ...rest);
};

// ── the fs recorder ──
const HOME = process.env.HOME || '';
const ROOTS = ['/var/lib/brainstorm', '/var/log/brainstorm', '/etc', '/usr/local/lib/node_modules/brainstorm'];
if (HOME) ROOTS.push(HOME);
out.roots = ROOTS;
const BLOCK = spec.block !== false;
let current = 'start';

const under = (p, root) => p === root || p.startsWith(root.endsWith('/') ? root : `${root}/`);
const isBlocked = (p) => ROOTS.some((r) => under(p, r));
function asPath(p) {
  if (typeof p === 'string') return path.resolve(p);
  if (Buffer.isBuffer(p)) return path.resolve(p.toString());
  if (p instanceof URL && p.protocol === 'file:') return path.resolve(decodeURIComponent(p.pathname));
  return null;
}
function enoent(op, p) {
  const err = new Error(`ENOENT: no such file or directory, ${op} '${p}' (blocked by the test)`);
  err.code = 'ENOENT';
  err.errno = -2;
  err.syscall = op;
  err.path = p;
  return err;
}

const WRITES = new Set(['writeFile', 'appendFile', 'mkdir', 'mkdtemp', 'rename', 'copyFile', 'cp', 'createWriteStream', 'rm', 'rmdir', 'unlink', 'chmod', 'symlink', 'link', 'truncate', 'utimes']);
const TWO_PATHS = new Set(['rename', 'copyFile', 'cp', 'symlink', 'link']);
const NAMES = ['access', 'appendFile', 'chmod', 'copyFile', 'cp', 'createReadStream', 'createWriteStream', 'exists', 'lstat',
  'mkdir', 'mkdtemp', 'open', 'opendir', 'readdir', 'readFile', 'readlink', 'realpath', 'rename', 'rm', 'rmdir', 'stat', 'symlink',
  'link', 'truncate', 'unlink', 'utimes', 'writeFile', 'watch', 'watchFile'];

// Files a dependency reads to learn the platform, not a place the server keeps anything: node-gyp-build tests
// /etc/alpine-release on Linux to tell musl from glibc when a native module loads. They pass through, unrecorded,
// so the record is the same on every platform.
const PLATFORM_PROBES = new Set(['/etc/alpine-release']);

/** Record the paths of one call; the first blocked one, or null. */
function note(base, args) {
  const n = TWO_PATHS.has(base) ? 2 : 1;
  let blocked = null;
  for (let i = 0; i < n; i++) {
    const p = asPath(args[i]);
    if (p === null || PLATFORM_PROBES.has(p)) continue;
    const b = isBlocked(p);
    // open with a write flag is a write.
    const write = WRITES.has(base) || (base === 'open' && typeof args[1] === 'string' && /[wa+]/.test(args[1]));
    out.records.push({ step: current, op: base, path: p, blocked: BLOCK && b, write });
    if (BLOCK && b && blocked === null) blocked = p;
  }
  return blocked;
}

function wrapSync(obj, name, base) {
  const real = obj[name];
  if (typeof real !== 'function') return;
  const wrapped = function (...args) {
    const b = note(base, args);
    if (b !== null) {
      if (base === 'exists') return false;
      throw enoent(base, b);
    }
    return real.apply(this, args);
  };
  for (const k of Object.keys(real)) wrapped[k] = real[k];
  obj[name] = wrapped;
}
function wrapCallback(obj, name, base) {
  const real = obj[name];
  if (typeof real !== 'function') return;
  const wrapped = function (...args) {
    const b = note(base, args);
    if (b !== null) {
      const cb = [...args].reverse().find((x) => typeof x === 'function');
      if (base === 'exists') { if (cb) process.nextTick(cb, false); return undefined; }
      if (base === 'createReadStream' || base === 'createWriteStream' || base === 'watch') throw enoent(base, b);
      if (cb) process.nextTick(cb, enoent(base, b));
      return undefined;
    }
    return real.apply(this, args);
  };
  for (const k of Object.keys(real)) wrapped[k] = real[k];
  obj[name] = wrapped;
}
function wrapPromise(obj, name, base) {
  const real = obj[name];
  if (typeof real !== 'function') return;
  obj[name] = function (...args) {
    const b = note(base, args);
    if (b !== null) return Promise.reject(enoent(base, b));
    return real.apply(this, args);
  };
}
for (const base of NAMES) {
  wrapSync(fs, `${base}Sync`, base);
  wrapCallback(fs, base, base);
  if (fs.promises) wrapPromise(fs.promises, base, base);
}
wrapSync(fs, 'openSync', 'open');

// ── the steps ──
const OWNER = 'aa'.repeat(32);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const need = (rel) => require(path.join(ROOT, rel));

/** A response that records what a handler answered. */
function response() {
  const res = { statusCode: 200, body: null, headers: {} };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  res.send = (b) => { res.body = b; return res; };
  res.set = (k, v) => { res.headers[k] = v; return res; };
  res.setHeader = res.set;
  res.end = () => res;
  return res;
}

/** A PNG: the signature and a few bytes, enough for storeCompositeAvatar's check. */
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('a test picture')]);

const STEPS = {
  /** The four modules that died at boot, then register(app) on a bare Express app. */
  async load() {
    const loaded = [];
    for (const rel of ['src/api/profiles/fetchProfiles.js', 'src/api/reactions/fetchReactions.js', 'src/api/concept/sharingState.js', 'src/api/concept/sharedByMe.js']) {
      need(rel);
      loaded.push(rel);
    }
    const express = need('node_modules/express');
    const app = express();
    let registerError = null;
    try { await need('src/api').register(app); } catch (e) { registerError = String((e && e.message) || e); }
    await sleep(300); // what register started without waiting for (the customer schedulers) settles here
    const routes = ((app._router && app._router.stack) || []).filter((l) => l.route).length;
    return { loaded, registerError, routes };
  },
  /**
   * register(app) with test/helpers/routeWalk.js's stubs (the owner-assistant key loader, router initialisation, and
   * TASK_QUEUE_ENABLED read as unset) but none of its mapping, counting routes as it does: one per method per route,
   * routers walked.
   */
  async walk() {
    const keys = need('src/utils/assistantKeys');
    keys.getOwnerAssistantKeys = async () => ({ privkey: '11'.repeat(32), pubkey: '22'.repeat(32) });
    process.env.TA_PUBKEY = process.env.TA_PUBKEY || '22'.repeat(32);
    need('src/api/strfry/routerConfig').initRouter = async () => {};
    const bc = need('src/utils/brainstormConfig');
    const realGet = bc.get.bind(bc);
    bc.get = (name) => (name === 'TASK_QUEUE_ENABLED' ? undefined : realGet(name));
    const app = need('node_modules/express')();
    let registerError = null;
    try { await need('src/api').register(app); } catch (e) { registerError = String((e && e.message) || e); }
    let routes = 0;
    const count = (stack) => {
      for (const layer of stack) {
        if (layer.route) {
          const m = layer.route.methods;
          routes += Object.keys(m).filter((k) => m[k] && k !== '_all').length + (m._all ? 1 : 0);
        } else if (layer.handle && Array.isArray(layer.handle.stack)) {
          count(layer.handle.stack);
        }
      }
    };
    count((app._router && app._router.stack) || []);
    return { registerError, routes };
  },
  async assistantKey() {
    const keys = need('src/utils/assistantKeys');
    const own = await keys.getOwnerAssistantKeys();
    const viaOwner = await keys.getAssistantKeys(OWNER);
    return { own: own ? own.pubkey : null, viaOwner: viaOwner ? viaOwner.pubkey : null };
  },
  async settingsSave() {
    const s = need('src/config/settings');
    s.updateOverrides({ testedBy: 'paths-from-settings' });
    return s.getSettingsPath();
  },
  async storeOpen() {
    const store = need('src/lib/tapestry-store');
    const at = store.storePath();
    store.getDb();
    return at;
  },
  async userPrefsSave() {
    const api = need('src/api/settings/userPrefsApi');
    const res = response();
    api.handleUpdateUserPrefs({ session: { pubkey: OWNER }, body: { theme: 'dark' } }, res);
    return res.body;
  },
  async povRead() {
    return need('src/api/_shared/pov').readUserPrefs(OWNER);
  },
  async routerSave() {
    // No supervisor here: every supervisorctl call fails at once, as it does on a host without one.
    const cp = require('child_process');
    const realExec = cp.exec;
    cp.exec = (cmd, opts, cb) => { const f = typeof opts === 'function' ? opts : cb; process.nextTick(f, new Error('no supervisor in the test'), '', ''); return { on() {} }; };
    try {
      const router = need('src/api/strfry/routerConfig');
      const res = response();
      await router.handleUpdateRouterConfig({ localTrusted: true, body: { streams: [{ name: 'test', dir: 'down', urls: ['wss://relay.example'] }] } }, res);
      const status = need('src/api/strfry/routerStatus');
      const sres = response();
      await status.handleRouterStatus({}, sres);
      const r = (sres.body && sres.body.router) || {};
      return { saved: res.body, configPath: r.configPath, statePath: r.statePath };
    } finally {
      cp.exec = realExec;
    }
  },
  async avatarStore() {
    const stored = need('src/api/assistant/avatar').storeCompositeAvatar(PNG);
    return stored && stored.path;
  },
  async scheduledTasksRead() {
    const st = need('src/api/scheduled-tasks');
    const config = st.readConfig();
    st.getRecentRuns('processCustomer', 1);
    return { entries: Array.isArray(config && config.entries) ? config.entries.length : null };
  },
  async structuredEvent() {
    need('src/utils/structuredEvents').emitTaskEvent('TASK_START', 'pathsFromSettings', { note: 'a test event' });
    return true;
  },
};

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

(async () => {
  const timer = setTimeout(() => { out.errors.timeout = 'the child did not finish within 90 s'; finish(1); }, 90000);
  for (const s of spec.steps || []) {
    const name = typeof s === 'string' ? s : s.name;
    current = name;
    try {
      if (typeof s === 'string') {
        if (!STEPS[s]) throw new Error(`no step named ${s}`);
        out.results[name] = await STEPS[s]();
      } else {
        const fn = new AsyncFunction('ctx', s.eval);
        out.results[name] = await fn({ ROOT, env: process.env, require: need, requireModule: require, results: out.results, response, OWNER });
      }
    } catch (e) {
      out.errors[name] = String((e && e.stack) || e);
    }
  }
  current = 'end';
  clearTimeout(timer);
  finish(0);
})().catch((e) => { out.errors.child = String((e && e.stack) || e); finish(1); });
