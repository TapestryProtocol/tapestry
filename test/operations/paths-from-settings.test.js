'use strict';
/**
 * The server takes its paths from its settings — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/68-paths-from-settings.md (AC1–AC8, AC11)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0068-paths-from-settings.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/68-paths-from-settings.test-plan.md
 *
 * Stack-free. Source is read as text, and the server's code runs in child processes (test/helpers/instancePathsChild.js)
 * that record every module request and every path `fs` is asked about, and answer ENOENT for any path under
 * /var/lib/brainstorm, /var/log/brainstorm, /etc, the install path or the child's own HOME, so nothing there is touched.
 * The tables below were taken from the source before the change.
 *
 *   PS1  no file under src/ names the install path's node_modules; the 22 modules load nostr-tools and ws by name, as
 *        the table says; no file under src/ loads either inside a catch; relaySource.js exports the two names  [AC1]
 *   PS2  auth.js loads when nostr-tools can't be found from it                                                [AC1]
 *   PS3  instance-paths.js: each answer unset, set and empty; read per call; relative values as given; only `path`
 *                                                                                                             [AC2]
 *   PS4  no file in the server's folders holds /var/lib/brainstorm in a string, but the three left             [AC3]
 *   PS5  each converted file's places under the data folder are the table's                                   [AC3]
 *   PS6  the nine settings still name their places; unset, each is its place under the data folder            [AC4]
 *   PS7  the two conf readers read BRAINSTORM_CONF_PATH; brainstormConfig's table for no conf follows the env   [AC5]
 *   PS8  the router's config and state follow BRAINSTORM_ROUTER_CONFIG_PATH and the data folder               [AC5]
 *   PS9  the task queue's events log follows BRAINSTORM_LOG_DIR                                                [AC5]
 *   PS10 TAPESTRY_LMDB_LEGACY_PATH names the legacy store; a store at $HOME is left alone                     [AC6]
 *   PS11 secureStorageEnvFiles() and bin/control-panel.js                                                     [AC6]
 *   PS12 from a checkout, with no mapping, the four modules load and register(app) registers every route      [AC7]
 *   PS13 with the six settings in one temp folder, nothing is opened under the five roots                     [AC7]
 *   PS14 with the settings unset or as the template sets them, every site opens what it did                   [AC8]
 *   PS15 a module loaded by name from the image's layout resolves under its node_modules                       [AC8]
 *   PS16 the branch changes no container file and none of the rules' or firmware's                           [AC8, AC11]
 *   PS17 docs/CONFIGURATION.md names the three new settings; the ADR names the three files left              [AC11]
 *   PS18 in one process, a change of the settings after load moves every site that became a function        [AC3, AC5]
 *   PS19 a conf whose path holds a space is read by both bash reads                                           [AC5]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the server takes its paths from its settings');

const NL = String.fromCharCode(10);
const CHILD = path.join(ROOT, 'test/helpers/instancePathsChild.js');
const MODULE = path.join(ROOT, 'src/lib/instance-paths.js');
const INSTALL_MODULES = '/usr/local/lib/node_modules/brainstorm/node_modules';
const INSTALL = '/usr/local/lib/node_modules/brainstorm';
const OWNER = 'aa'.repeat(32);
const ROOTS = ['/var/lib/brainstorm', '/var/log/brainstorm', '/etc', INSTALL];
const under = (p, root) => p === root || p.startsWith(`${root}/`);

/** The settings a child starts without, so the gate's own environment never steers one. */
const MANAGED = [
  'BRAINSTORM_BASE_DIR', 'BRAINSTORM_LOG_DIR', 'BRAINSTORM_CONF_PATH', 'BRAINSTORM_ROUTER_CONFIG_PATH',
  'TAPESTRY_LMDB_LEGACY_PATH', 'BRAINSTORM_SECURE_STORAGE_ENV', 'TAPESTRY_SETTINGS_PATH', 'TAPESTRY_LMDB_PATH',
  'TAPESTRY_SELF_MAP_CHOICE_PATH', 'TAPESTRY_SECURE_KEYS_DIR', 'TAPESTRY_BACKUPS_DIR', 'SCHEDULED_TASKS_CONFIG_PATH',
  'FIRMWARE_ON_BOOT_MARKER', 'NEGENTROPY_PRESETS_PATH', 'TAGGING_EDGES_STATE_DIR', 'TASK_QUEUE_ENABLED', 'TA_PUBKEY',
  'BRAINSTORM_MODULE_BASE_DIR', 'BRAINSTORM_MODULE_SRC_DIR', 'BRAINSTORM_MODULE_MANAGE_DIR', 'RELAY_KEY_MASTER_KEY',
  'RELAY_KEY_STORAGE', 'NEO4J_USER', 'NEO4J_PASSWORD', 'BRAINSTORM_OWNER_PUBKEY', 'BRAINSTORM_RELAY_PUBKEY',
  'BRAINSTORM_STRUCTURED_LOGGING', 'TAPESTRY_FIRMWARE_ON_BOOT',
];

/**
 * Run the child on `steps`. `env` is laid over a clean environment (see MANAGED) whose HOME is a temp folder of its
 * own and whose services are all dead. Answers the child's record, with `home` and a `paths(step)` reader.
 */
function child(steps, { env = {}, hide, block, home = null } = {}) {
  const dir = tmp('paths-child-');
  const h = home || path.join(tmp('paths-home-'), 'home');
  fs.mkdirSync(h, { recursive: true });
  const base = { ...process.env };
  for (const k of MANAGED) delete base[k];
  const full = {
    ...base, HOME: h, NEO4J_URI: 'bolt://127.0.0.1:9', REDIS_HOST: '127.0.0.1', REDIS_PORT: '9',
    BRAINSTORM_BASE_URL: S.DEAD, TAPESTRY_BASE: S.DEAD, MEILI_URL_HOST: S.DEAD, ...env,
  };
  for (const [k, v] of Object.entries(full)) if (v === undefined) delete full[k];
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify({ steps, hide, block }));
  const r = spawnSync(process.execPath, [CHILD, specFile, outFile], { cwd: ROOT, env: full, encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(data, `the child wrote no record (exit ${r.status}${r.signal ? `, ${r.signal}` : ''}): ${String(r.stderr || '').split(NL).slice(-6).join(' | ')}`);
  data.home = h;
  data.paths = (step) => data.records.filter((x) => step === undefined || x.step === step).map((x) => x.path);
  data.ok = (step) => {
    assert(!data.errors[step], `step ${step} failed in the child: ${String(data.errors[step]).split(NL).slice(0, 3).join(' | ')}`);
    return data.results[step];
  };
  return data;
}
const evalStep = (name, code) => ({ name, eval: code });

function mustHaveModule() {
  if (!fs.existsSync(MODULE)) throw new Error('src/lib/instance-paths.js does not exist yet (ADR graph-operations-first-slice/0068 Decision 2)');
}
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
/** Every .js file under `dir` (relative to ROOT), as relative paths. */
function jsUnder(rel) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (e.name.endsWith('.js')) out.push(p);
    }
  };
  walk(rel);
  return out.sort();
}
/** Source with comment lines (//, /*, *) blanked, so a path named in a comment is not read as code. */
const codeLines = (src) => src.split(NL).map((l) => (/^\s*(\/\/|\/\*|\*)/.test(l) ? '' : l)).join(NL);

// ── The tables, taken from the source before the change ─────────────────────────────────────────────────────────────

/** The 22 modules that loaded nostr-tools or ws by the install path, and what each loaded. */
const LOADS = {
  'src/api/_shared/noteEnrichment.js': ['nostr-tools'],
  'src/api/_shared/relaySource.js': ['nostr-tools', 'ws'],
  'src/api/assistant/dutyMenuPublish.js': ['nostr-tools'],
  'src/api/assistant/identificationTaggings.js': ['nostr-tools'],
  'src/api/assistant/relayListPublish.js': ['nostr-tools'],
  'src/api/assistant/selfMapPublish.js': ['nostr-tools'],
  'src/api/concept/sharedByMe.js': ['nostr-tools', 'ws'],
  'src/api/concept/sharingState.js': ['nostr-tools', 'ws'],
  'src/api/dlist-curation/index.js': ['nostr-tools', 'ws'],
  'src/api/dlist-curation/update.js': ['nostr-tools', 'ws'],
  'src/api/feed/feedReadPath.js': ['nostr-tools', 'ws'],
  'src/api/list-headers/myAssistantDisposition.js': ['nostr-tools'],
  'src/api/normalize/helpers.js': ['nostr-tools'],
  'src/api/normalize/index.js': ['nostr-tools'],
  'src/api/notes/userNotesReadPath.js': ['nostr-tools', 'ws'],
  'src/api/profile-tags/index.js': ['nostr-tools', 'ws'],
  'src/api/profiles/fetchProfiles.js': ['nostr-tools', 'ws'],
  'src/api/reactions/fetchReactions.js': ['nostr-tools', 'ws'],
  'src/api/relay/fetchEvents.js': ['nostr-tools', 'ws'],
  'src/api/strfry/commands/publishEvent.js': ['nostr-tools'],
  'src/api/trustedList/index.js': ['nostr-tools'],
  'src/middleware/auth.js': ['nostr-tools'],
};

/**
 * For each file that held the data folder in a string, its places under it ('' is the folder itself, '*' a part that
 * is not a literal, such as generateForApi's pubkey).
 */
const TAILS = {
  'bin/control-panel.js': ['generated'],
  'src/api/_shared/pov.js': ['user-prefs'],
  'src/api/algos/config/commands/graperank.js': ['customers'],
  'src/api/algos/config/commands/index.js': ['customers'],
  'src/api/algos/config/commands/resetToDefault.js': ['customers'],
  'src/api/algos/config/queries/graperank.js': ['customers'],
  'src/api/algos/config/queries/index.js': ['customers'],
  'src/api/algos/pagerank/commands/generateForApi.js': ['api/personalizedPageRankForApi/*/scores.json'],
  'src/api/assistant/avatar.js': ['generated'],
  'src/api/assistant/selfMapChoice.js': ['assistant-self-map.json'],
  'src/api/customer-schedule/index.js': ['customers'],
  'src/api/customers/commands/backup-customers.js': ['backups', 'secure-keys'],
  'src/api/customers/commands/restore-upload.js': ['restore-sets', 'restore-uploads'],
  'src/api/customers/queries/download-backup.js': ['backups'],
  'src/api/customers/queries/list-backups.js': ['backups'],
  'src/api/export/nip85/commands/kind10040.js': ['data'],
  'src/api/export/nip85/commands/publish-signed-kind10040.js': ['data'],
  'src/api/export/nip85/queries/kind10040.js': ['data'],
  'src/api/firmware/ready.js': ['firmware-on-boot.installed'],
  'src/api/io.js': ['exports'],
  'src/api/neo4j-health/queries/complete-neo4j-health.js': ['monitoring/neo4j_metrics.json'],
  'src/api/scheduled-tasks/index.js': ['scheduled-tasks.json'],
  'src/api/service-management/queries/status.js': ['monitoring/neo4j_metrics.json'],
  'src/api/settings/userPrefsApi.js': ['user-prefs'],
  'src/api/strfry/negentropyPresets.js': ['negentropy-presets.json'],
  'src/api/strfry/routerConfig.js': ['router-state.json'],
  'src/api/strfry/routerStatus.js': ['router-state.json'],
  'src/config/settings.js': ['settings.json'],
  'src/lib/tapestry-store.js': ['tapestry-lmdb'],
  'src/manage/taskQueue/queue/entryResolver.js': ['scheduled-tasks.json'],
  'src/operations/catalog/lifecycle/_identity.js': ['secure-keys'],
  'src/operations/catalog/lifecycle/_store.js': ['backups'],
  'src/pipeline/tagging-edges/state.js': ['tagging-edges'],
  'src/utils/assistantKeys.js': ['secure-keys'],
  'src/utils/brainstormConfig.js': [''],
  'src/utils/customerManager.js': ['customers', 'secure-keys'],
  'src/utils/secureKeyStorage.js': ['secure-keys'],
};

/** The three files AC3 leaves as they are (ADR Decision 3). */
const LEFT = ['src/api/auth/signUpNewCustomer_backup.js', 'src/utils/customerManagerCli.js', 'src/utils/mergeDefaultCustomers.js'];

/**
 * What PS13's calls opened under the five roots before the change, with no setting given (and the same with the
 * template's two): one `<step> <path>` per place, $HOME for the child's own HOME.
 */
const OPENED = [
  'load /etc/brainstorm.conf',
  'load /var/lib/brainstorm/secure-keys/tapestry-assistant.json',
  'load /var/lib/brainstorm/secure-keys/.master-key',
  'load /etc/brainstorm/relay-master.key',
  'load $HOME/.brainstorm/relay-master.key',
  'assistantKey /var/lib/brainstorm/secure-keys/.master-key',
  'assistantKey /etc/brainstorm/relay-master.key',
  'assistantKey $HOME/.brainstorm/relay-master.key',
  'assistantKey /etc/brainstorm.conf',
  'settingsSave /var/lib/brainstorm/settings.json',
  'settingsSave /var/lib/brainstorm',
  'storeOpen /var/lib/brainstorm/tapestry-lmdb',
  'userPrefsSave /var/lib/brainstorm/user-prefs',
  `povRead /var/lib/brainstorm/user-prefs/${OWNER}.json`,
  'routerSave /var/lib/brainstorm/router-state.json',
  'avatarStore /var/lib/brainstorm/generated',
  'avatarStore $HOME/brainstorm-generated',
  'avatarStore $HOME/brainstorm-generated/ta-avatar-29bf5f40882ebc062dce8dca3d553d93.png',
  'scheduledTasksRead /var/lib/brainstorm/scheduled-tasks.json',
  'scheduledTasksRead /usr/local/lib/node_modules/brainstorm/src/manage/taskQueue/taskRegistry.json',
  'scheduledTasksRead /var/log/brainstorm/taskQueue/events.jsonl',
  'structuredEvent /var/log/brainstorm/taskQueue',
  'structuredEvent /var/log/brainstorm/taskQueue/events.jsonl',
];
const CALLS = ['load', 'assistantKey', 'settingsSave', 'storeOpen', 'userPrefsSave', 'povRead', 'routerSave', 'avatarStore', 'scheduledTasksRead', 'structuredEvent'];

// ── Reading source ───────────────────────────────────────────────────────────────────────────────────────────────

/** The text from `open` (an index of '(' or '{') to its matching close, strings and comments not understood. */
function balanced(src, open) {
  const pair = { '(': ')', '{': '}' }[src[open]];
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === src[open]) depth++;
    else if (src[i] === pair && --depth === 0) return src.slice(open + 1, i);
  }
  return src.slice(open + 1);
}
/** The arguments of a call's text, split at top-level commas. */
function args(text) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/** A file's `const NAME = 'literal'` declarations. */
function constants(src) {
  const out = {};
  for (const m of src.matchAll(/\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*(['"`])([^'"`]*)\2\s*;/g)) out[m[1]] = m[3];
  return out;
}
const literal = (a, consts) => {
  const m = /^(['"`])([^'"`]*)\1$/.exec(a);
  if (m) return m[2];
  return Object.prototype.hasOwnProperty.call(consts, a) ? consts[a] : '*';
};
const tidy = (t) => t.split('/').filter(Boolean).join('/');

/** The places under the data folder a file names: its dataPath( calls, its path.join(dataDir(), …) and bare dataDir(). */
function tailsOf(src) {
  const code = codeLines(src);
  const consts = constants(code);
  const tails = new Set();
  for (const m of code.matchAll(/(?<![\w$])dataPath\s*\(/g)) {
    tails.add(tidy(args(balanced(code, m.index + m[0].length - 1)).map((a) => literal(a, consts)).join('/')));
  }
  let bare = 0;
  for (const m of code.matchAll(/(?<![\w$])dataDir\s*\(\s*\)/g)) bare++;
  for (const m of code.matchAll(/path\.join\s*\(\s*dataDir\s*\(\s*\)\s*,/g)) {
    bare--;
    tails.add(tidy(args(balanced(code, code.indexOf('(', m.index))).slice(1).map((a) => literal(a, consts)).join('/')));
  }
  if (bare > 0) tails.add('');
  return [...tails].sort();
}

/**
 * What a file loads of nostr-tools and ws: by name, or by a constant whose value is the name. NOSTR_TOOLS_PATH and
 * WS_PATH imported from relaySource.js (as src/api/event/eventReadPath.js does) count as the names they hold there.
 */
function loadsOf(src) {
  const code = codeLines(src);
  const consts = { NOSTR_TOOLS_PATH: 'nostr-tools', WS_PATH: 'ws', ...constants(code) };
  const names = new Set();
  const viaCatch = [];
  const loadsIn = (text) => {
    const found = [];
    for (const m of text.matchAll(/(?<![\w$.])require\s*\(\s*([^)]*?)\s*\)/g)) {
      const v = literal(m[1], consts);
      if (v === 'nostr-tools' || v === 'ws') found.push(v);
    }
    return found;
  };
  for (const n of loadsIn(code)) names.add(n);
  for (const m of code.matchAll(/\bcatch\s*(\([^)]*\))?\s*\{/g)) {
    const body = balanced(code, m.index + m[0].length - 1);
    viaCatch.push(...loadsIn(body));
  }
  return { names: [...names].sort(), viaCatch };
}

// ── PS1, PS2: modules by name ─────────────────────────────────────────────────────────────────────────────────────

test('PS1: no file under src/ names the install path\'s node_modules; the 22 modules load nostr-tools and ws by name, as the table says; no file under src/ loads either inside a catch; relaySource.js exports the two names', () => {
  const naming = jsUnder('src').filter((f) => read(f).includes(INSTALL_MODULES));
  assert(naming.length === 0, `no .js file under src/ holds ${INSTALL_MODULES} (AC1); these do: ${show(naming)}`);
  const wrong = [];
  for (const [file, want] of Object.entries(LOADS)) {
    const { names, viaCatch } = loadsOf(read(file));
    if (show(names) !== show(want)) wrong.push(`${file} loads ${show(names)} by name, where it loaded ${show(want)}`);
    if (viaCatch.length) wrong.push(`${file} loads ${show(viaCatch)} inside a catch (a second try)`);
  }
  assert(wrong.length === 0, `each module loads by name, once (ADR Decision 1):${NL}        ${wrong.join(`${NL}        `)}`);
  // Not only the 22: no file under src/ tries nostr-tools or ws again inside a catch. auth.js's guarded load (AC1) is a
  // try with no second load in its catch, so it needs no exception here.
  const secondTries = jsUnder('src').filter((f) => loadsOf(read(f)).viaCatch.length > 0);
  assert(secondTries.length === 0, `no file under src/ loads nostr-tools or ws inside a catch (AC1: once, with no second try); these do: ${show(secondTries)}`);
  const update = read('src/api/dlist-curation/update.js');
  assert(!/CONTAINER_MODULES/.test(update), 'CONTAINER_MODULES in src/api/dlist-curation/update.js goes (ADR Decision 1)');
  const c = child([evalStep('relaySource', "const m = ctx.require('src/api/_shared/relaySource.js'); return { n: m.NOSTR_TOOLS_PATH, w: m.WS_PATH };")]);
  const got = c.ok('relaySource');
  assert(got.n === 'nostr-tools' && got.w === 'ws', `relaySource.js exports NOSTR_TOOLS_PATH 'nostr-tools' and WS_PATH 'ws' (eventReadPath.js reads them); got ${show(got)}`);
});

test('PS2: with nostr-tools unfindable from it, src/middleware/auth.js loads, with no signature check to use', () => {
  const c = child([evalStep('auth', "const a = ctx.require('src/middleware/auth.js'); return typeof a.handleAuthLogin;")], { hide: { 'nostr-tools': ['src/middleware/auth.js'] } });
  assert(c.ok('auth') === 'function', `auth.js loads and exports its handlers when nostr-tools can't be found (its outer try stays); got ${show(c.results.auth)}`);
  assert(c.requests.includes('nostr-tools'), 'auth.js asked for nostr-tools by name');
  assert(!c.requests.some((r) => r.startsWith(INSTALL)), `nothing asked for the install path; asked: ${show(c.requests.filter((r) => r.startsWith(INSTALL)))}`);
});

// ── PS3: the module ──────────────────────────────────────────────────────────────────────────────────────────────

/** Run fn with the given env (undefined unsets), the module freshly loaded; the environment is put back after. */
function withEnv(vars, fn) {
  const saved = {};
  for (const k of Object.keys(vars)) { saved[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  try { return fn(require(MODULE)); } finally {
    for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  }
}

test('PS3: instance-paths.js answers each place from its setting when called, an empty value as unset, a relative value as given, and loads nothing but path', () => {
  mustHaveModule();
  const FNS = [
    ['dataDir', 'BRAINSTORM_BASE_DIR', '/var/lib/brainstorm'],
    ['logDir', 'BRAINSTORM_LOG_DIR', '/var/log/brainstorm'],
    ['confPath', 'BRAINSTORM_CONF_PATH', '/etc/brainstorm.conf'],
    ['routerConfigPath', 'BRAINSTORM_ROUTER_CONFIG_PATH', '/etc/strfry-router-tapestry.config'],
  ];
  for (const [fn, key, def] of FNS) {
    withEnv({ [key]: undefined }, (m) => {
      assert(typeof m[fn] === 'function', `instance-paths.js exports ${fn}() (ADR Decision 2)`);
      assert(m[fn]() === def, `${fn}() with ${key} unset is ${def}; got ${show(m[fn]())}`);
      process.env[key] = '/tmp/ps3-a';
      assert(m[fn]() === '/tmp/ps3-a', `${fn}() reads ${key} when called; got ${show(m[fn]())}`);
      process.env[key] = '/tmp/ps3-b';
      assert(m[fn]() === '/tmp/ps3-b', `${fn}() follows ${key} between two calls in one process; got ${show(m[fn]())}`);
      process.env[key] = '';
      assert(m[fn]() === def, `${fn}() with ${key} empty is ${def}, as unset; got ${show(m[fn]())}`);
      process.env[key] = 'relative/place';
      assert(m[fn]() === 'relative/place', `${fn}() answers a relative value as given; got ${show(m[fn]())}`);
    });
  }
  withEnv({ BRAINSTORM_BASE_DIR: '/tmp/ps3-data' }, (m) => {
    assert(typeof m.dataPath === 'function' && m.dataPath('a', 'b') === '/tmp/ps3-data/a/b', `dataPath('a', 'b') joins under dataDir(); got ${show(m.dataPath && m.dataPath('a', 'b'))}`);
  });
  withEnv({ BRAINSTORM_BASE_DIR: undefined }, (m) => {
    assert(m.dataPath('user-prefs') === '/var/lib/brainstorm/user-prefs', `dataPath() unset joins under /var/lib/brainstorm; got ${show(m.dataPath('user-prefs'))}`);
  });
  withEnv({ BRAINSTORM_BASE_DIR: 'relative/data' }, (m) => {
    assert(m.dataPath('a', 'b') === path.join('relative', 'data', 'a', 'b'), `dataPath() under a relative data folder joins as given, not resolved against the working folder; got ${show(m.dataPath('a', 'b'))}`);
  });
  for (const home of [undefined, '']) {
    withEnv({ HOME: home, BRAINSTORM_SECURE_STORAGE_ENV: undefined }, (m) => {
      const second = m.secureStorageEnvFiles()[1];
      assert(second === '/root/.brainstorm/secure-storage.env', `with HOME ${home === '' ? 'empty' : 'unset'}, the second secure-storage.env is under /root, as before; got ${show(second)}`);
    });
  }
  const reqs = [...codeLines(read('src/lib/instance-paths.js')).matchAll(/require\s*\(\s*([^)]*)\)/g)].map((m) => m[1].trim());
  assert(show(reqs) === show(["'path'"]), `instance-paths.js requires path and nothing else (ADR Decision 2); it requires ${show(reqs)}`);
});

// ── PS4, PS5: the data folder ────────────────────────────────────────────────────────────────────────────────────

const SERVER_DIRS = ['src/api', 'src/utils', 'src/middleware', 'src/lib', 'src/config', 'src/operations'];
const SERVER_FILES = ['src/pipeline/tagging-edges/state.js', 'src/manage/taskQueue/queue/entryResolver.js', 'bin/control-panel.js'];
const QUOTED = /(['"`])[^'"`\n]*\/var\/lib\/brainstorm/;

test('PS4: no file in the server\'s folders holds /var/lib/brainstorm between quotes or backticks, but the three left, which hold it as before', () => {
  // instance-paths.js holds the default itself (AC2), so it is the one file that may.
  const files = [...SERVER_DIRS.flatMap(jsUnder), ...SERVER_FILES].filter((f) => f !== 'src/lib/instance-paths.js');
  const holding = files.filter((f) => QUOTED.test(codeLines(read(f)))).sort();
  assert(show(holding) === show(LEFT), `only ${show(LEFT)} hold the data folder in a string (AC3, ADR Decision 3); these do: ${show(holding)}`);
});

test('PS5: each converted file names, through dataPath() or dataDir(), the places under the data folder it named before, no more and no fewer', () => {
  mustHaveModule();
  const wrong = [];
  for (const [file, want] of Object.entries(TAILS)) {
    const got = tailsOf(read(file));
    if (show(got) !== show([...want].sort())) wrong.push(`${file}: ${show(got)}, where it named ${show(want)}`);
  }
  assert(wrong.length === 0, `each site takes the data folder from instance-paths.js (AC3):${NL}        ${wrong.join(`${NL}        `)}`);
});

// ── PS6: each site's own setting ─────────────────────────────────────────────────────────────────────────────────

const PLACES = `
  const r = {};
  r.settings = ctx.require('src/config/settings').getSettingsPath();
  r.store = ctx.require('src/lib/tapestry-store').storePath();
  r.selfMap = ctx.require('src/api/assistant/selfMapChoice').SELF_MAP_CHOICE_PATH;
  r.keys = ctx.require('src/operations/catalog/lifecycle/_identity').keysDir();
  r.backups = ctx.require('src/operations/catalog/lifecycle/_store').backupsDir();
  r.tagging = await ctx.require('src/pipeline/tagging-edges/state').stateDir();
  return r;`;

/** The scheduled-tasks file, the firmware marker and the presets file, as each module opens it. */
const OPENS = [
  evalStep('scheduled', "ctx.require('src/api/scheduled-tasks').readConfig(); return true;"),
  evalStep('marker', `const { createReadyHandler } = ctx.require('src/api/firmware/ready');
    const h = createReadyHandler(async () => ({ installedCount: 1, totalCount: 1, activeVersion: '1' }), { onBoot: true });
    await h({}, ctx.response()); return true;`),
  evalStep('presets', "await ctx.require('src/api/strfry/negentropyPresets').runEnabledPresets(); return true;"),
];

test('PS6: each of the nine settings still names its file or folder; unset, each answers its place under the data folder', () => {
  mustHaveModule();
  const t = tmp('paths-ps6-');
  const set = {
    TAPESTRY_SETTINGS_PATH: path.join(t, 'set', 'settings.json'), TAPESTRY_LMDB_PATH: path.join(t, 'set', 'lmdb'),
    TAPESTRY_SELF_MAP_CHOICE_PATH: path.join(t, 'set', 'self-map.json'), TAPESTRY_SECURE_KEYS_DIR: path.join(t, 'set', 'keys'),
    TAPESTRY_BACKUPS_DIR: path.join(t, 'set', 'backups'), SCHEDULED_TASKS_CONFIG_PATH: path.join(t, 'set', 'scheduled.json'),
    FIRMWARE_ON_BOOT_MARKER: path.join(t, 'set', 'marker'), NEGENTROPY_PRESETS_PATH: path.join(t, 'set', 'presets.json'),
    TAGGING_EDGES_STATE_DIR: path.join(t, 'set', 'tagging'),
  };
  const data = path.join(t, 'data');
  const expectations = [
    [set, { settings: set.TAPESTRY_SETTINGS_PATH, store: set.TAPESTRY_LMDB_PATH, selfMap: set.TAPESTRY_SELF_MAP_CHOICE_PATH, keys: set.TAPESTRY_SECURE_KEYS_DIR, backups: set.TAPESTRY_BACKUPS_DIR, tagging: set.TAGGING_EDGES_STATE_DIR },
      { scheduled: set.SCHEDULED_TASKS_CONFIG_PATH, marker: set.FIRMWARE_ON_BOOT_MARKER, presets: set.NEGENTROPY_PRESETS_PATH }, 'set'],
    [{ BRAINSTORM_BASE_DIR: data }, { settings: `${data}/settings.json`, store: `${data}/tapestry-lmdb`, selfMap: `${data}/assistant-self-map.json`, keys: `${data}/secure-keys`, backups: `${data}/backups`, tagging: `${data}/tagging-edges` },
      { scheduled: `${data}/scheduled-tasks.json`, marker: `${data}/firmware-on-boot.installed`, presets: `${data}/negentropy-presets.json` }, `unset, with BRAINSTORM_BASE_DIR at ${data}`],
  ];
  for (const [env, want, opened, label] of expectations) {
    const c = child([evalStep('places', PLACES), ...OPENS], { env: { ...env, BRAINSTORM_CONF_PATH: path.join(t, 'none.conf') } });
    const got = c.ok('places');
    for (const k of Object.keys(want)) assert(got[k] === want[k], `${label}: ${k} is ${want[k]}; got ${show(got[k])}`);
    for (const [step, file] of Object.entries(opened)) {
      c.ok(step);
      assert(c.paths(step).includes(file), `${label}: ${step} opens ${file}; it opened ${show(c.paths(step))}`);
    }
  }
});

// ── PS7–PS9: the conf, the router's files, the events log ────────────────────────────────────────────────────────

test('PS7: lib/config.js and brainstormConfig.js read the conf BRAINSTORM_CONF_PATH names; with no conf, brainstormConfig answers the data and log folders from the environment', () => {
  mustHaveModule();
  const t = tmp('paths-ps7-');
  const conf = path.join(t, 'brainstorm.conf');
  // lib/config.js reads `export` lines; brainstormConfig.js reads bare ones (its parser has never taken `export `).
  fs.writeFileSync(conf, ['export NEO4J_USER="ps7-user"', 'PS7_ONLY_HERE="from-the-conf"', ''].join(NL));
  const READ = [
    evalStep('lib', "const c = ctx.require('lib/config.js'); return { user: c.loadConfig().neo4j.user, viaBash: c.getConfigValue('PS7_ONLY_HERE') };"),
    evalStep('bc', "const b = ctx.require('src/utils/brainstormConfig'); return { key: b.get('PS7_ONLY_HERE') || null, base: b.get('BRAINSTORM_BASE_DIR'), log: b.get('BRAINSTORM_LOG_DIR') };"),
  ];
  const set = child(READ, { env: { BRAINSTORM_CONF_PATH: conf } });
  assert(set.ok('lib').user === 'ps7-user' && set.ok('lib').viaBash === 'from-the-conf', `lib/config.js reads ${conf}; got ${show(set.results.lib)}`);
  assert(set.ok('bc').key === 'from-the-conf', `brainstormConfig.js reads ${conf}; got ${show(set.results.bc)}`);
  const etc = set.paths().filter((p) => under(p, '/etc'));
  assert(etc.length === 0, `with BRAINSTORM_CONF_PATH set, neither opens anything under /etc; they opened ${show(etc)}`);
  const identity = child([evalStep('same', "return ctx.require('src/operations/catalog/lifecycle/_identity').confPath === ctx.require('src/lib/instance-paths').confPath;")]);
  assert(identity.ok('same') === true, 'lifecycle\'s _identity.js answers confPath with instance-paths.js\'s own function, not a copy of it');

  const unset = child(READ);
  for (const step of ['lib', 'bc']) {
    unset.ok(step);
    assert(unset.paths(step).includes('/etc/brainstorm.conf'), `unset, ${step} asks for /etc/brainstorm.conf; it asked for ${show(unset.paths(step))}`);
  }
  assert(unset.results.bc.base === '/var/lib/brainstorm' && unset.results.bc.log === '/var/log/brainstorm', `with no conf and no setting, the defaults; got ${show(unset.results.bc)}`);
  const env = child(READ, { env: { BRAINSTORM_BASE_DIR: path.join(t, 'data'), BRAINSTORM_LOG_DIR: path.join(t, 'log') } });
  const bc = env.ok('bc');
  assert(bc.base === path.join(t, 'data') && bc.log === path.join(t, 'log'), `with no conf, brainstormConfig.get answers BRAINSTORM_BASE_DIR and BRAINSTORM_LOG_DIR from the environment (ADR Decision 4); got ${show(bc)}`);
});

test('PS8: a router save writes its config where BRAINSTORM_ROUTER_CONFIG_PATH says and its state under the data folder, and routerStatus reports both', () => {
  mustHaveModule();
  const t = tmp('paths-ps8-');
  const cfg = path.join(t, 'router.config');
  const data = path.join(t, 'data');
  fs.mkdirSync(data);
  const conf = path.join(t, 'brainstorm.conf');
  fs.writeFileSync(conf, '');
  const c = child(['routerSave'], { env: { BRAINSTORM_ROUTER_CONFIG_PATH: cfg, BRAINSTORM_BASE_DIR: data, BRAINSTORM_CONF_PATH: conf } });
  const r = c.ok('routerSave');
  assert(fs.existsSync(cfg) && /test/.test(fs.readFileSync(cfg, 'utf8')), `the router's config is written at ${cfg}; the save answered ${show(r.saved)}`);
  assert(fs.existsSync(path.join(data, 'router-state.json')), `the router's state is written at ${data}/router-state.json`);
  assert(r.configPath === cfg && r.statePath === path.join(data, 'router-state.json'), `routerStatus reports the two paths; got ${show(r)}`);
  const etc = c.paths().filter((p) => ROOTS.some((x) => under(p, x)));
  assert(etc.length === 0, `nothing under the roots is opened; got ${show(etc)}`);

  const unset = child(['routerSave']);
  const u = unset.ok('routerSave');
  assert(u.configPath === '/etc/strfry-router-tapestry.config' && u.statePath === '/var/lib/brainstorm/router-state.json', `unset, routerStatus reports today's paths; got ${show(u)}`);
  assert(unset.paths('routerSave').includes('/var/lib/brainstorm/router-state.json'), `unset, the save asks for /var/lib/brainstorm/router-state.json; it asked for ${show(unset.paths('routerSave'))}`);
  const noCfg = child(['routerSave'], { env: { BRAINSTORM_BASE_DIR: data } });
  noCfg.ok('routerSave');
  assert(noCfg.paths('routerSave').includes('/etc/strfry-router-tapestry.config'), `with only the router setting unset, the save writes /etc/strfry-router-tapestry.config; it asked for ${show(noCfg.paths('routerSave'))}`);
});

const EVENTS = evalStep('events', `
  const st = ctx.require('src/api/scheduled-tasks');
  st.getRecentRuns('processCustomer', 1);
  return {
    scheduled: st.eventsPath && st.eventsPath(),
    customer: (ctx.require('src/api/customer-schedule').eventsPath || (() => null))(),
    resolver: (ctx.require('src/manage/taskQueue/queue/entryResolver').eventsPath || (() => null))(),
  };`);

test('PS9: the task queue\'s events log, in scheduled-tasks, customer-schedule and entryResolver, is <BRAINSTORM_LOG_DIR>/taskQueue/events.jsonl, and /var/log/brainstorm/… unset', () => {
  mustHaveModule();
  const t = tmp('paths-ps9-');
  const log = path.join(t, 'log');
  for (const [env, want] of [[{ BRAINSTORM_LOG_DIR: log }, `${log}/taskQueue/events.jsonl`], [{}, '/var/log/brainstorm/taskQueue/events.jsonl']]) {
    const c = child([EVENTS], { env });
    const got = c.ok('events');
    for (const k of ['scheduled', 'customer', 'resolver']) assert(got[k] === want, `${k}'s events log is ${want} (ADR Decision 4); got ${show(got[k])}`);
    assert(c.paths('events').includes(want), `getRecentRuns reads ${want}; it asked for ${show(c.paths('events'))}`);
  }
});

// ── PS10, PS11: the two reads outside the settings ───────────────────────────────────────────────────────────────

test('PS10: with TAPESTRY_LMDB_LEGACY_PATH naming an empty place, opening the store takes in nothing from $HOME/.tapestry/lmdb and leaves it where it is; unset, legacyPath() is $HOME/.tapestry/lmdb', () => {
  mustHaveModule();
  const t = tmp('paths-ps10-');
  const home = path.join(t, 'home');
  const legacy = path.join(home, '.tapestry', 'lmdb');
  const MAKE = evalStep('legacy', `
    const { open } = ctx.require('node_modules/lmdb');
    const dir = ${show(legacy)};
    ctx.requireModule('fs').mkdirSync(dir, { recursive: true });
    const db = open({ path: dir, compression: true });
    db.putSync('ps10-legacy-key', { data: { from: 'home' } });
    await db.close();
    return true;`);
  const OPEN = evalStep('open', `
    const store = ctx.require('src/lib/tapestry-store');
    store.getDb();
    const r = { legacyPath: store.legacyPath(), got: store.get('ps10-legacy-key') };
    store.close && store.close();
    return r;`);
  const nowhere = path.join(t, 'no-legacy-store');
  const c = child([MAKE, OPEN], { env: { TAPESTRY_LMDB_LEGACY_PATH: nowhere, BRAINSTORM_BASE_DIR: path.join(t, 'data') }, home, block: false });
  c.ok('legacy');
  const r = c.ok('open');
  assert(r.legacyPath === nowhere, `legacyPath() is the setting's value; got ${show(r.legacyPath)}`);
  assert(r.got === null, `nothing is taken in from $HOME/.tapestry/lmdb; the store holds ${show(r.got)}`);
  assert(fs.existsSync(path.join(legacy, 'data.mdb')), 'the folder at $HOME is there afterwards');
  const aside = fs.readdirSync(path.dirname(legacy)).filter((n) => n.startsWith('lmdb.moved-'));
  assert(aside.length === 0, `and was not renamed aside; found ${show(aside)}`);
  const u = child([evalStep('legacyPath', "return ctx.require('src/lib/tapestry-store').legacyPath();")], { home });
  assert(u.ok('legacyPath') === legacy, `unset, legacyPath() is $HOME/.tapestry/lmdb; got ${show(u.results.legacyPath)}`);
});

test('PS11: secureStorageEnvFiles() answers the one file BRAINSTORM_SECURE_STORAGE_ENV names, else today\'s three in today\'s order; bin/control-panel.js takes its list from it', () => {
  mustHaveModule();
  withEnv({ BRAINSTORM_SECURE_STORAGE_ENV: '/tmp/ps11/secure-storage.env' }, (m) => {
    assert(typeof m.secureStorageEnvFiles === 'function', 'instance-paths.js exports secureStorageEnvFiles() (ADR Decision 6)');
    assert(show(m.secureStorageEnvFiles()) === show(['/tmp/ps11/secure-storage.env']), `set, only that file; got ${show(m.secureStorageEnvFiles())}`);
  });
  for (const unset of [undefined, '']) {
    withEnv({ BRAINSTORM_SECURE_STORAGE_ENV: unset, HOME: '/home/ps11' }, (m) => {
      const want = ['/etc/brainstorm/secure-storage.env', '/home/ps11/.brainstorm/secure-storage.env', path.join(ROOT, 'config/secure-storage.env')];
      assert(show(m.secureStorageEnvFiles()) === show(want), `${unset === '' ? 'empty' : 'unset'}, today's three in today's order; got ${show(m.secureStorageEnvFiles())}`);
    });
  }
  // bin/control-panel.js can't be loaded without starting the server, so its source is held: the list is
  // secureStorageEnvFiles()'s answer as it stands, and the loop that loads the first file found walks that list and
  // nothing else. (The loop stays in control-panel.js: it needs fs and dotenv, and instance-paths.js loads only path.)
  const src = codeLines(read('bin/control-panel.js'));
  assert(/^const configPaths = secureStorageEnvFiles\(\);$/m.test(src), 'bin/control-panel.js holds the statement `const configPaths = secureStorageEnvFiles();`, its list as the function answers it');
  const uses = src.match(/\bconfigPaths\b/g) || [];
  assert(uses.length === 2 && /^for \(const configPath of configPaths\) \{$/m.test(src), `configPaths is declared and walked once, by \`for (const configPath of configPaths) {\`, and touched nowhere else; it is named ${uses.length} times`);
  assert(!/secure-storage\.env/.test(src), 'bin/control-panel.js names no secure-storage.env path itself');
});

// ── PS12–PS14: from a checkout, and in the container ─────────────────────────────────────────────────────────────

/** The route count test/helpers/routeWalk.js finds, run as the suites that use it run it. */
function routeWalkCount() {
  const dir = tmp('paths-walk-');
  const out = path.join(dir, 'out.json');
  const env = { ...process.env, TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json'), BRAINSTORM_BASE_DIR: dir, BRAINSTORM_CONF_PATH: path.join(dir, 'brainstorm.conf') };
  delete env.TASK_QUEUE_ENABLED;
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, '');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'test/helpers/routeWalk.js'), out], { cwd: ROOT, env, encoding: 'utf8', timeout: 120000 });
  let data = null;
  try { data = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* below */ }
  assert(data && !data.registerError, `routeWalk.js walked the routes: ${data ? data.registerError : String(r.stderr || '').slice(-400)}`);
  return data.routes.length;
}

test('PS12: from a checkout, with no mapping of the install path, the four modules load and register(app) registers every route routeWalk.js finds', () => {
  const dir = tmp('paths-ps12-');
  fs.writeFileSync(path.join(dir, 'brainstorm.conf'), '');
  const FOUR = evalStep('four', `for (const rel of ['src/api/profiles/fetchProfiles.js', 'src/api/reactions/fetchReactions.js', 'src/api/concept/sharingState.js', 'src/api/concept/sharedByMe.js']) ctx.require(rel); return 4;`);
  const c = child(['walk', FOUR], {
    env: { TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json'), BRAINSTORM_BASE_DIR: dir, BRAINSTORM_CONF_PATH: path.join(dir, 'brainstorm.conf') },
    block: false,
  });
  assert(c.ok('four') === 4, 'the four modules that died at boot load');
  const walked = c.ok('walk');
  assert(!walked.registerError, `register(app) finished; it threw ${walked.registerError}`);
  const want = routeWalkCount();
  assert(walked.routes === want, `register(app) with no mapping registers the ${want} routes routeWalk.js finds; it registered ${walked.routes}`);
  const install = c.requests.filter((r) => r.startsWith(INSTALL));
  assert(install.length === 0, `no module asks for a path under ${INSTALL}; asked: ${show([...new Set(install)])}`);
});

/** A run folder: a conf naming the owner and the module folders in the checkout, and a key store with its master key. */
function runFolder() {
  const t = tmp('paths-run-');
  const data = path.join(t, 'data');
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(t, 'brainstorm.conf'), [
    `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"`,
    `export BRAINSTORM_MODULE_BASE_DIR="${ROOT}/"`,
    `export BRAINSTORM_MODULE_SRC_DIR="${ROOT}/src/"`,
    `export BRAINSTORM_MODULE_MANAGE_DIR="${ROOT}/src/manage"`,
    'export NEO4J_URI="bolt://127.0.0.1:9"',
    '',
  ].join(NL));
  const env = {
    BRAINSTORM_BASE_DIR: data,
    BRAINSTORM_LOG_DIR: path.join(t, 'log'),
    BRAINSTORM_CONF_PATH: path.join(t, 'brainstorm.conf'),
    BRAINSTORM_ROUTER_CONFIG_PATH: path.join(t, 'strfry-router-tapestry.config'),
    TAPESTRY_LMDB_LEGACY_PATH: path.join(t, 'legacy-lmdb'),
    BRAINSTORM_SECURE_STORAGE_ENV: path.join(t, 'secure-storage.env'),
  };
  return { t, data, env };
}
const KEY_STORE = (dir) => evalStep('keyStore', `
  const fs = ctx.requireModule('fs');
  const dir = ${show(dir)};
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const master = ctx.requireModule('crypto').randomBytes(32).toString('hex');
  fs.writeFileSync(dir + '/.master-key', master, { mode: 0o600 });
  const nt = ctx.require('node_modules/nostr-tools');
  const sk = nt.generateSecretKey();
  const pubkey = nt.getPublicKey(sk);
  const { SecureKeyStorage } = ctx.require('src/utils/secureKeyStorage');
  const store = new SecureKeyStorage({ storagePath: dir, masterKey: master, storageType: 'encrypted-file' });
  await store.storeRelayKeys('tapestry-assistant', { privkey: Buffer.from(sk).toString('hex'), pubkey, npub: nt.nip19.npubEncode(pubkey), nsec: nt.nip19.nsecEncode(sk) });
  return pubkey;`);

test('PS13: with the six settings in one temp folder, the load, the assistant\'s key and a read or write at each site on the boot path open nothing under the five roots, and write only in that folder', () => {
  mustHaveModule();
  const { t, data, env } = runFolder();
  const COUNT = evalStep('countCustomers', "return await ctx.require('src/utils/assistantKeys').countInstanceCustomers();");
  const c = child([KEY_STORE(path.join(data, 'secure-keys')), ...CALLS, COUNT], { env });
  const ta = c.ok('keyStore');
  for (const step of CALLS) c.ok(step);
  assert(c.ok('countCustomers') === 0, `countInstanceCustomers opens the run's key store and counts no customer in it; got ${show(c.results.countCustomers)}`);
  assert(c.paths('countCustomers').some((p) => under(p, path.join(data, 'secure-keys'))), `countInstanceCustomers opens its store under the data folder; it opened ${show(c.paths('countCustomers'))}`);
  assert(!c.results.load.registerError, `register(app) finished; it threw ${c.results.load.registerError}`);
  assert(c.results.assistantKey.own === ta && c.results.assistantKey.viaOwner === ta, `the assistant's key is read from the run's key store; got ${show(c.results.assistantKey)}`);
  const roots = [...ROOTS, c.home];
  const opened = [...new Set(c.paths().filter((p) => roots.some((x) => under(p, x))))];
  assert(opened.length === 0, `nothing under ${show(roots.map((x) => (x === c.home ? '$HOME' : x)))} is opened (AC7); opened:${NL}        ${opened.map((p) => p.split(c.home).join('$HOME')).join(`${NL}        `)}`);
  const install = c.requests.filter((r) => r.startsWith(INSTALL));
  assert(install.length === 0, `no module asks for the install path; asked: ${show([...new Set(install)])}`);
  const outside = [...new Set(c.records.filter((x) => x.write && !under(x.path, t)).map((x) => `${x.op} ${x.path}`))];
  assert(outside.length === 0, `every file written is in ${t}; written elsewhere: ${show(outside)}`);
  const want = { settingsSave: path.join(data, 'settings.json'), storeOpen: path.join(data, 'tapestry-lmdb') };
  assert(c.results.settingsSave === want.settingsSave, `settings are saved at ${want.settingsSave}; got ${show(c.results.settingsSave)}`);
  assert(c.results.storeOpen === want.storeOpen, `the store opens at ${want.storeOpen}; got ${show(c.results.storeOpen)}`);
  const avatar = c.records.filter((x) => x.step === 'avatarStore' && x.op === 'writeFile').map((x) => x.path);
  assert(avatar.length === 1 && avatar[0].startsWith(`${path.join(data, 'generated')}/`), `the avatar is stored under the data folder's generated/; written: ${show(avatar)}`);
  assert(fs.existsSync(path.join(env.BRAINSTORM_LOG_DIR, 'taskQueue', 'events.jsonl')), 'the structured event is written under BRAINSTORM_LOG_DIR');
  assert(fs.existsSync(path.join(data, 'user-prefs', `${OWNER}.json`)), 'the user preferences are saved under the data folder');
});

test('PS14: with BRAINSTORM_BASE_DIR and BRAINSTORM_LOG_DIR unset, then as the template sets them, PS13\'s calls open exactly the places they opened before', () => {
  for (const [label, env] of [['unset', {}], ['the template\'s values', { BRAINSTORM_BASE_DIR: '/var/lib/brainstorm', BRAINSTORM_LOG_DIR: '/var/log/brainstorm' }]]) {
    const c = child(CALLS, { env });
    const got = [];
    for (const x of c.records) {
      if (!x.blocked) continue;
      const k = `${x.step} ${x.path.split(c.home).join('$HOME')}`;
      if (!got.includes(k)) got.push(k);
    }
    const missing = OPENED.filter((k) => !got.includes(k));
    const extra = got.filter((k) => !OPENED.includes(k));
    assert(missing.length === 0 && extra.length === 0, `${label}: each site opens the path it opened before, character for character (AC8);${NL}        not opened now: ${show(missing)}${NL}        opened now, not before: ${show(extra)}`);
  }
});

test('PS15: in the image\'s layout, nostr-tools and ws loaded by name from a module under src/ resolve to the files under the install\'s node_modules; src/ holds no package.json and no node_modules', () => {
  const t = tmp('paths-ps15-');
  const brainstorm = path.join(t, 'brainstorm');
  const mod = path.join(brainstorm, 'src/api/x/m.js');
  fs.mkdirSync(path.dirname(mod), { recursive: true });
  fs.writeFileSync(mod, "module.exports = [require.resolve('nostr-tools'), require.resolve('ws')];\n");
  for (const name of ['nostr-tools', 'ws']) {
    const d = path.join(brainstorm, 'node_modules', name);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name, main: 'index.js' }));
    fs.writeFileSync(path.join(d, 'index.js'), 'module.exports = {};\n');
  }
  const r = spawnSync(process.execPath, ['-e', `process.stdout.write(JSON.stringify(require(${show(mod)})))`], { cwd: t, encoding: 'utf8', env: { ...process.env, NODE_PATH: '' } });
  const got = JSON.parse(r.stdout || 'null');
  const real = (p) => fs.realpathSync(p);
  const want = ['nostr-tools', 'ws'].map((n) => real(path.join(brainstorm, 'node_modules', n, 'index.js')));
  assert(got && show(got.map(real)) === show(want), `a bare require from src/api/x/m.js finds ${show(want)}; got ${show(got)} ${r.stderr || ''}`);
  const ls = spawnSync('git', ['ls-files', 'src'], { cwd: ROOT, encoding: 'utf8' });
  if (ls.status !== 0) return 'skip';
  const stray = ls.stdout.split(NL).filter((f) => /(^|\/)package\.json$/.test(f) || /(^|\/)node_modules\//.test(f));
  assert(stray.length === 0, `src/ holds no package.json and no node_modules, so a bare require walks up to the install's (ADR Context 4); found ${show(stray)}`);
  return undefined;
});

// ── PS16, PS17: what is not changed, and the docs ────────────────────────────────────────────────────────────────

const UNTOUCHED = [/^docker\//, /^setup\//, /^Dockerfile$/, /^config\/brainstorm\.conf\.template$/, /^src\/operations\/rules\//, /^src\/firmware\//,
  /^firmware\//, /^docs\/GRAPH_RULES\.md$/, /^src\/operations\/catalog\/lifecycle\/_seed\.js$/];

test('PS16: the branch changes no file under docker/, setup/, src/operations/rules/, src/firmware/ or firmware/, nor the Dockerfile, the conf template, docs/GRAPH_RULES.md or lifecycle\'s _seed.js', () => {
  const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' });
  let base = null;
  for (const ref of ['origin/staging', 'origin/main', 'staging', 'main']) {
    const r = git('merge-base', 'HEAD', ref);
    if (r.status === 0 && r.stdout.trim()) { base = r.stdout.trim(); break; }
  }
  if (!base) return 'skip';
  const changed = git('diff', '--name-only', base).stdout.split(NL).filter(Boolean);
  const untracked = git('ls-files', '--others', '--exclude-standard').stdout.split(NL).filter(Boolean);
  const touched = [...changed, ...untracked].filter((f) => UNTOUCHED.some((re) => re.test(f)));
  assert(touched.length === 0, `the container's files and the rules' and firmware's are not changed (AC8, AC11); changed: ${show(touched)}`);
  return undefined;
});

test('PS17: docs/CONFIGURATION.md names the three new settings, each with its default; the ADR\'s Decision 3 names the three files left', () => {
  const doc = read('docs/CONFIGURATION.md').split(NL);
  const line = (name) => doc.find((l) => l.includes(name)) || '';
  assert(line('BRAINSTORM_ROUTER_CONFIG_PATH').includes('/etc/strfry-router-tapestry.config'), 'docs/CONFIGURATION.md names BRAINSTORM_ROUTER_CONFIG_PATH with its default, /etc/strfry-router-tapestry.config');
  assert(line('TAPESTRY_LMDB_LEGACY_PATH').includes('.tapestry/lmdb'), 'docs/CONFIGURATION.md names TAPESTRY_LMDB_LEGACY_PATH with its default, $HOME/.tapestry/lmdb');
  assert(line('BRAINSTORM_SECURE_STORAGE_ENV').includes('secure-storage.env'), 'docs/CONFIGURATION.md names BRAINSTORM_SECURE_STORAGE_ENV with its default, the three secure-storage.env files');
  const adr = read('engineering-team/decisions/graph-operations-first-slice/0068-paths-from-settings.md');
  const d3 = adr.slice(adr.indexOf('### Decision 3'), adr.indexOf('### Decision 4'));
  for (const f of LEFT) assert(d3.includes(f), `the ADR's Decision 3 names ${f}`);
});

// ── PS18, PS19: read each time, and a conf path with a space ─────────────────────────────────────────────────────

/** The places PS18 moves between: two run folders, each with its data folder, log folder, conf and router config. */
function placesAt(t, label) {
  const at = path.join(t, label);
  fs.mkdirSync(path.join(at, 'data'), { recursive: true });
  fs.writeFileSync(path.join(at, 'brainstorm.conf'), `export PS18_WHICH="${label}"${NL}`);
  return {
    BRAINSTORM_BASE_DIR: path.join(at, 'data'), BRAINSTORM_LOG_DIR: path.join(at, 'log'),
    BRAINSTORM_CONF_PATH: path.join(at, 'brainstorm.conf'), BRAINSTORM_ROUTER_CONFIG_PATH: path.join(at, 'router.config'),
  };
}

test('PS18: in one process, after the modules load, a change of the settings moves every site that became a function: the router\'s state and config, the entry resolver\'s file, the key folder, the avatar folder, the user-prefs folder, the customers\' folder and the conf', () => {
  mustHaveModule();
  const t = tmp('paths-ps18-');
  const A = placesAt(t, 'a');
  const B = placesAt(t, 'b');
  const LOAD = evalStep('loadAll', `
    // No supervisor here: routerStatus takes exec when it loads, so it is replaced first (as routerSave does).
    const cp = ctx.requireModule('child_process');
    cp.exec = (cmd, opts, cb) => { const f = typeof opts === 'function' ? opts : cb; process.nextTick(f, new Error('no supervisor in the test'), '', ''); return { on() {} }; };
    const CustomerManager = ctx.require('src/utils/customerManager');
    CustomerManager.prototype.initialize = async function () {};
    CustomerManager.prototype.getCustomer = async function () { return { directory: 'ps18-customer' }; };
    for (const rel of ['src/api/strfry/routerStatus', 'src/api/strfry/routerConfig', 'src/manage/taskQueue/queue/entryResolver',
      'src/utils/assistantKeys', 'src/api/assistant/avatar', 'src/api/settings/userPrefsApi', 'src/api/_shared/pov',
      'src/api/customer-schedule', 'src/utils/config']) ctx.require(rel);
    return true;`);
  const SWITCH = evalStep('switch', `Object.assign(process.env, ${show(B)}); return true;`);
  const SITES = [
    evalStep('routerStatus', `
      const res = ctx.response();
      await ctx.require('src/api/strfry/routerStatus').handleRouterStatus({}, res);
      const r = (res.body && res.body.router) || {};
      return { configPath: r.configPath, statePath: r.statePath };`),
    evalStep('routerConfig', `
      const res = ctx.response();
      await ctx.require('src/api/strfry/routerConfig').handleUpdateRouterConfig({ localTrusted: true, body: { streams: [{ name: 'test', dir: 'down', urls: ['wss://relay.example'] }] } }, res);
      return res.body;`),
    evalStep('resolver', "return await ctx.require('src/manage/taskQueue/queue/entryResolver').resolveScheduledEntry('ps18-no-such-entry', {});"),
    evalStep('keys', "return await ctx.require('src/utils/assistantKeys').getOwnerAssistantKeys();"),
    evalStep('avatar', "return ctx.require('src/api/assistant/avatar').generatedDir();"),
    evalStep('userPrefs', `
      const res = ctx.response();
      ctx.require('src/api/settings/userPrefsApi').handleUpdateUserPrefs({ session: { pubkey: ctx.OWNER }, body: { theme: 'ps18' } }, res);
      return res.body;`),
    evalStep('pov', "return ctx.require('src/api/_shared/pov').readUserPrefs(ctx.OWNER);"),
    evalStep('customers', `
      const res = ctx.response();
      await ctx.require('src/api/customer-schedule').handleStatus({ query: { pubkey: ctx.OWNER } }, res);
      return res.body;`),
    evalStep('conf', "return ctx.require('src/utils/config').getConfigFromFile('PS18_WHICH', 'none');"),
  ];
  const c = child([LOAD, SWITCH, ...SITES], { env: A });
  c.ok('loadAll');
  c.ok('switch');
  const data = B.BRAINSTORM_BASE_DIR;
  const status = c.ok('routerStatus');
  assert(status.statePath === path.join(data, 'router-state.json') && status.configPath === B.BRAINSTORM_ROUTER_CONFIG_PATH, `routerStatus reports the router's files where the settings say now; got ${show(status)}`);
  c.ok('routerConfig');
  assert(fs.existsSync(path.join(data, 'router-state.json')) && fs.existsSync(B.BRAINSTORM_ROUTER_CONFIG_PATH), `routerConfig saves its state and config where the settings say now (${data}/router-state.json, ${B.BRAINSTORM_ROUTER_CONFIG_PATH})`);
  c.ok('resolver');
  assert(c.paths('resolver').includes(path.join(data, 'scheduled-tasks.json')), `the entry resolver reads ${data}/scheduled-tasks.json; it asked for ${show(c.paths('resolver'))}`);
  c.ok('keys');
  assert(c.paths('keys').some((p) => under(p, path.join(data, 'secure-keys'))), `the owner's Assistant key is looked for under ${data}/secure-keys; it asked for ${show(c.paths('keys'))}`);
  assert(c.ok('avatar') === path.join(data, 'generated'), `the avatar folder is ${data}/generated; got ${show(c.results.avatar)}`);
  c.ok('userPrefs');
  assert(fs.existsSync(path.join(data, 'user-prefs', `${OWNER}.json`)), `the user preferences are saved under ${data}/user-prefs`);
  assert(c.ok('pov') && c.results.pov.theme === 'ps18', `the point of view reads them from there; got ${show(c.results.pov)}`);
  c.ok('customers');
  assert(c.paths('customers').includes(path.join(data, 'customers', 'ps18-customer', 'schedule.json')), `customer-schedule reads the schedule under ${data}/customers; it asked for ${show(c.paths('customers'))}`);
  assert(c.ok('conf') === 'b', `getConfigFromFile reads the conf BRAINSTORM_CONF_PATH names now; got ${show(c.results.conf)}`);
  // settings.js reads its path when it loads, as it did before (AC3, ADR Decision 3), so the settings file stays where
  // the data folder was then; nothing else may.
  const at = path.join(t, 'a');
  const atLoad = path.join(A.BRAINSTORM_BASE_DIR, 'settings.json');
  const sites = new Set(SITES.map((x) => x.name));
  const stale = [...new Set(c.records.filter((x) => sites.has(x.step) && under(x.path, at) && x.path !== atLoad).map((x) => `${x.step} ${x.path}`))];
  assert(stale.length === 0, `after the change no site opens anything where the settings pointed when the modules loaded; opened:${NL}        ${stale.join(`${NL}        `)}`);
});

test('PS19: a conf whose path holds a space is read by both bash reads, lib/config.js\'s getConfigValue and getConfigFromFile\'s last resort', () => {
  mustHaveModule();
  const t = tmp('paths-ps19-');
  const dir = path.join(t, "sp ace's $HOME");
  fs.mkdirSync(dir);
  const conf = path.join(dir, 'brainstorm.conf');
  // `+=` is read by bash and by neither of getConfigFromFile's patterns, so only its bash read can answer it.
  fs.writeFileSync(conf, ['export PS19_VALUE="from-the-conf"', 'PS19_BASH_ONLY+=from-bash', ''].join(NL));
  const c = child([evalStep('read', `
    return {
      viaLib: ctx.require('lib/config.js').getConfigValue('PS19_VALUE'),
      viaLast: ctx.require('src/utils/config').getConfigFromFile('PS19_BASH_ONLY', 'the default'),
    };`)], { env: { BRAINSTORM_CONF_PATH: conf } });
  const r = c.ok('read');
  assert(r.viaLib === 'from-the-conf', `lib/config.js's getConfigValue reads ${show(conf)}; got ${show(r.viaLib)}`);
  assert(r.viaLast === 'from-bash', `getConfigFromFile's bash read reads ${show(conf)}; got ${show(r.viaLast)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
