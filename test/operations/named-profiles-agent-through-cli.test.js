'use strict';
/**
 * Named profiles in the external CLI — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/90-named-profiles-in-the-cli.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0090-named-profiles-in-the-cli.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/90-named-profiles-in-the-cli.test-plan.md
 *
 * Stack-free. The CLI is clients/cli/bin/tapestry.js, run as a child with PATH, a temporary HOME, a TAPESTRY_HOME of
 * the case's own and what the case adds: no TAPESTRY_* variable of this process reaches it. Every key is made here or
 * by the CLI's own `key new`. The instances are test/helpers/externalCliServer.js, as children, used as they are: a
 * fixture catalog for most cases, and the real catalog over a seeded graph fake where a write must record its change
 * entry (NP15 to NP17).
 *
 *   NP1   two key-file profiles, picked by TAPESTRY_PROFILE; a relative keyFile resolves against the home    [AC1]
 *   NP2   --profile before the command, its precedence, its missing value, an empty variable, and after an op  [AC1]
 *   NP3   the name rule, by the flag, the variable and key new; own keys only                                  [AC1]
 *   NP4   a signer profile: its pubkey from the entry, never TAPESTRY_PUBKEY; key show runs no signer          [AC2]
 *   NP5   malformed entries and a malformed profiles, each a Usage error naming what is wrong                   [AC2]
 *   NP6   a profile that doesn't exist: an error, never another key, and help shows no setup page              [AC3]
 *   NP7   a profile and an explicit key source together are refused, by every command that needs the key       [AC4]
 *   NP8   with no profile, the six sources pick as today, and the no-key help and setup page are today's       [AC5]
 *   NP9   with no profile, the output and the files are today's, but for "profile": null                       [AC5]
 *   NP10  the CLI says which profile a run uses, and an operation call says nothing more                        [AC6]
 *   NP11  key new --profile makes a key in keys/<name> and an entry in config.json                             [AC7]
 *   NP12  key new --profile never overwrites, and refuses --file and two names                                 [AC7]
 *   NP13  key list                                                                                             [AC8]
 *   NP14  a profile's key file is read with the usual checks                                                   [AC2]
 *   NP15  two profiles in one home, each an admin on one instance at http://localhost, each write its own     [AC9]
 *   NP16  sessions.json holds both sign-ins under one origin, and logout as one leaves the other              [AC9]
 *   NP17  whoami and login say what local means, and only for local                                           [AC10]
 *   NP18  the docs and the tables                                                                              [AC11]
 *   NP19  no profile's name reaches an instance, and profiles stay in the CLI                                  [AC12]
 */

const fs = require('fs');
const os = require('os');
const dns = require('dns');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: named profiles in the external CLI');

const CLI_DIR = path.join(ROOT, 'clients/cli');
const BIN = path.join(CLI_DIR, 'bin/tapestry.js');
const COMMANDS_FILE = path.join(CLI_DIR, 'src/commands.js');
const IDENTITY_FILE = path.join(CLI_DIR, 'src/identity.js');
const SESSIONS_FILE = path.join(CLI_DIR, 'src/sessions.js');
const README = path.join(CLI_DIR, 'README.md');
const SKILL = path.join(CLI_DIR, 'skill/SKILL.md');
const ADR_0006 = path.join(ROOT, 'engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const READY = 'externalCliServer-ready ';
const TRUST = 'TAPESTRY_LOCAL_TRUST';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));
const IS_WIN = process.platform === 'win32';

// ── Keys ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const KNOWN = [];
function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  const k = { hex: Buffer.from(sk).toString('hex'), nsec: NT.nip19.nsecEncode(sk), pubkey, npub: NT.nip19.npubEncode(pubkey) };
  KNOWN.push(k);
  return k;
}
/** A key the CLI made, read back from its file, so the suite can look for its secret in every output. */
function knowFile(file) {
  const nsec = fs.readFileSync(file, 'utf8').trim();
  const d = NT.nip19.decode(nsec);
  const pubkey = NT.getPublicKey(d.data);
  KNOWN.push({ hex: Buffer.from(d.data).toString('hex'), nsec, pubkey, npub: NT.nip19.npubEncode(pubkey) });
  return pubkey;
}
const OWNER = makeKey();
const KA = makeKey();
const KB = makeKey();
const KC = makeKey();
const KS = makeKey(); // the signer fixture's key
const STRANGER = makeKey();

// Profile names used where a run signs in: a match in any request an instance recorded means a name was sent (NP19).
const MARKERS = ['np-me-7f3a', 'np-claude-91c2', 'np-signer-3b7e', 'np-perm-5d1e', 'np-local-2c4d', 'np-shown-8e0b'];

// ── Instances ─────────────────────────────────────────────────────────────────────────────────────────────────────

// One fixture operation, open to the owner and admins, that says who called it and what inputs it got.
const ECHO_CALLER = `'use strict';
module.exports = {
  group: 'graph',
  name: 'echo-caller',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Say who called',
  description: 'Made by test/operations/named-profiles-agent-through-cli.test.js.',
  inputs: { profile: { schema: { type: 'string' }, required: false, description: 'Any word' } },
  result: { description: 'The caller and the inputs', schema: { type: 'object' } },
  refusals: [],
  async run(inputs, context) {
    return { role: context.caller.role, pubkey: context.caller.pubkey, inputs };
  },
};
`;

const children = [];
const instances = [];
/**
 * Start the helper. `forwarded` is passed only when given, and `trust` set in its environment only when given.
 * `graphFile` serves the real catalog over that seeded graph fake; with none, the fixture catalog.
 */
function startInstance({ admins = [], forwarded, trust, graphFile } = {}) {
  const dir = tmp('np-inst-');
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const spec = { root: ROOT, recordFile };
  if (graphFile) {
    spec.catalogDir = path.join(ROOT, 'src/operations/catalog');
    spec.graphFakeState = graphFile;
  } else {
    spec.catalogDir = path.join(dir, 'catalog');
    fs.mkdirSync(path.join(spec.catalogDir, 'graph'), { recursive: true });
    fs.writeFileSync(path.join(spec.catalogDir, 'graph/echo-caller.js'), ECHO_CALLER);
  }
  if (forwarded !== undefined) spec.forwarded = forwarded;
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = S.childEnv(dir);
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: admins.map((k) => k.pubkey || k) }));
  if (trust === undefined) delete env[TRUST]; else env[TRUST] = trust;
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '', err = '', ready = false;
    const timer = setTimeout(() => reject(new Error(`the test instance didn't start within 30 s: ${err.slice(-400)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      const record = () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l));
      const inst = { port: ports.port, url: `http://127.0.0.1:${ports.port}`, record, mark: () => record().length, since: (n) => record().slice(n) };
      instances.push(inst);
      resolve(inst);
    });
    proc.stderr.on('data', (d) => { err += d; if (err.length > 65536) err = err.slice(-65536); });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

// SILENT's record must stay empty: cases that say nothing is sent point the CLI at it. FIX answers sign-ins: every
// request there carries the forwarding header, so the sign-in decides who calls.
let SILENT = null;
let FIX = null;
async function silent() { if (!SILENT) SILENT = await startInstance({ admins: [KA, KB, KC, KS] }); return SILENT; }
async function fix() { if (!FIX) FIX = await startInstance({ admins: [KA, KB, KC, KS] }); return FIX; }
function assertSilent(why, from = 0) {
  const rec = SILENT ? SILENT.since(from) : [];
  assert(rec.length === 0, `nothing may reach the instance (${why}); it saw ${show(rec.map((r) => `${r.method} ${r.path}`))}`);
}

// ── Homes, files and the CLI ──────────────────────────────────────────────────────────────────────────────────────

/** A home made here, readable only by its user, with config.json (when given) and key files under it. */
function homeWith({ config, files = {} } = {}) {
  const home = path.join(tmp('np-home-'), 'tapestry-home');
  fs.mkdirSync(home, { mode: 0o700 });
  fs.chmodSync(home, 0o700);
  if (config !== undefined) writePrivate(path.join(home, 'config.json'), typeof config === 'string' ? config : `${JSON.stringify(config, null, 2)}\n`);
  for (const [rel, f] of Object.entries(files)) writeKeyFile(path.join(home, rel), f.key, f.mode, f.text);
  return home;
}
/** A home the CLI hasn't made yet. */
const newHome = () => path.join(tmp('np-new-'), 'tapestry-home');
function writePrivate(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, text, { mode: 0o600 });
  fs.chmodSync(file, 0o600);
}
function writeKeyFile(file, key, mode = 0o600, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, text !== undefined ? text : `${key.nsec}${NL}`);
  fs.chmodSync(file, mode);
  return file;
}
/** A key file outside any home. */
const looseKeyFile = (key) => writeKeyFile(path.join(tmp('np-key-'), 'agent.key'), key);

/** Every file under dir with its mode and bytes, to see that nothing changed. */
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = fs.statSync(p);
      if (e.isDirectory()) { out[path.relative(dir, p) + '/'] = (st.mode & 0o777).toString(8); walk(p); } else out[path.relative(dir, p)] = `${(st.mode & 0o777).toString(8)}:${fs.readFileSync(p).toString('base64')}`;
    }
  };
  walk(dir);
  return show(out);
}

/** A signer command of the agent's own: it signs what it is given with a key only it reads, and logs each input. */
function fakeSigner(key) {
  const dir = tmp('np-signer-');
  const keyPath = path.join(dir, 'signer.key');
  fs.writeFileSync(keyPath, key.hex);
  fs.chmodSync(keyPath, 0o600);
  const log = path.join(dir, 'seen.log');
  const script = path.join(dir, 'signer.js');
  fs.writeFileSync(script, [
    "'use strict';",
    "const fs = require('fs');",
    `const { finalizeEvent } = require(${show(require.resolve('nostr-tools/pure', { paths: [ROOT] }))});`,
    "let input = '';",
    "process.stdin.on('data', (d) => { input += d; });",
    "process.stdin.on('end', () => {",
    `  fs.appendFileSync(${show(log)}, input.trim() + String.fromCharCode(10));`,
    "  const t = JSON.parse(input.trim().split(String.fromCharCode(10))[0]);",
    `  const sk = Uint8Array.from(Buffer.from(fs.readFileSync(${show(keyPath)}, 'utf8').trim(), 'hex'));`,
    '  const ev = finalizeEvent({ kind: t.kind, created_at: t.created_at, tags: t.tags, content: t.content }, sk);',
    '  process.stdout.write(JSON.stringify(ev) + String.fromCharCode(10));',
    '});',
  ].join(NL));
  const seen = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l)) : []);
  return { command: `"${process.execPath}" "${script}"`, seen };
}

const OUTPUTS = [];
let BASE_HOME = null;
/** Run the CLI as a child with PATH, a temporary HOME, the case's TAPESTRY_HOME and the env given; nothing else. */
function cli(args, { home, env = {}, cwd } = {}) {
  if (!BASE_HOME) BASE_HOME = tmp('np-base-');
  const childEnv = { PATH: process.env.PATH, HOME: BASE_HOME, ...(home ? { TAPESTRY_HOME: home } : {}), ...env };
  for (const k of Object.keys(childEnv)) if (childEnv[k] === undefined) delete childEnv[k];
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, ...args], { cwd: cwd || BASE_HOME, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
    child.on('close', (code) => {
      clearTimeout(timer);
      OUTPUTS.push(stdout, stderr);
      resolve({ code, stdout, stderr });
    });
  });
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-400))}`;
const signInsOf = (rec, pubkey) => rec.filter((r) => r.method === 'POST' && r.path === '/api/auth/verify-user' && (!pubkey || (r.body && r.body.pubkey === pubkey))).length;
const LOOKS_SECRET = 'a value that looks like a secret key, not a path';
const NAME_RULE = (r) => /1 to 32 characters/.test(r.stderr) && /lower-case/.test(r.stderr);
const NO_STACK = (r) => !/\n\s+at /.test(r.stderr) && !/^tapestry: /m.test(r.stderr);
const leaksSecret = (text) => /nsec1[02-9ac-hj-np-z]{20,}/.test(text) || KNOWN.some((k) => text.includes(k.hex) || text.includes(k.nsec));

// ── What today's CLI prints, written out from the CLI before this story ───────────────────────────────────────────

const FROZEN_SETUP = [
  "tapestry 0.1.0 — the external CLI for a Tapestry instance's operations (/api/tapestry/)",
  '',
  'Sign in to a Tapestry instance with your own nostr key, made an admin there, and call the operations it lists:',
  '  tapestry <group> <operation> [--input value …]',
  '',
  'To set up:',
  '  1. A key: tapestry key new, or TAPESTRY_KEY_FILE, TAPESTRY_SECRET_KEY, or TAPESTRY_SIGNER with TAPESTRY_PUBKEY.',
  "  2. Give its npub to the instance's owner, who can make it an admin.",
  '  3. The instance: tapestry use <url>, or --instance <url>, or TAPESTRY_INSTANCE.',
  '  4. Then: tapestry whoami, tapestry lifecycle status, and tapestry, which lists what you may call.',
  '',
  'Your own commands:',
  '  tapestry whoami                   Who this key is on the instance: owner, admin or neither',
  '  tapestry login                    Sign in now, afresh',
  '  tapestry logout                   Sign out of the instance, and forget the sign-in',
  '  tapestry use <url>                Make <url> the default instance',
  '  tapestry key new [--file <path>]  Make a new key, readable only by you, and print its npub',
  '  tapestry key show                 Where the key comes from, and its npub and hex',
  '  tapestry help                     The operations you may call here, or how to set up',
  '',
  'Before the command: --instance <url>, --key-file <path>. Also: tapestry --version.',
  '',
].join(NL);
const FROZEN_NO_KEY = (home) => [
  'No key to sign in with. Give the CLI your own key in one of these ways:',
  `  tapestry key new                 make one, kept in ${path.join(home, 'key')}, readable only by you`,
  '  TAPESTRY_KEY_FILE=<path>         a file holding your nsec (chmod 600)',
  '  TAPESTRY_SECRET_KEY=<nsec|hex>   your key, in the environment',
  '  TAPESTRY_SIGNER=<command>        a signer of your own, with TAPESTRY_PUBKEY=<npub>',
  "Then give your npub to the instance's owner, who can make it an admin.",
].join(NL) + NL;
const FROZEN_WHO = (v, last) => `{\n  "instance": "${v.instance}",\n  "npub": "${v.npub}",\n  "pubkey": "${v.pubkey}",\n  "source": "${v.source}",\n  ${last}\n}\n`;
const FROZEN_KEY_SHOW = (v) => `{\n  "source": "${v.source}",\n  "npub": "${v.npub}",\n  "pubkey": "${v.pubkey}"\n}\n`;
const FROZEN_KEY_NEW = (v) => `{\n  "file": "${v.file}",\n  "npub": "${v.npub}",\n  "pubkey": "${v.pubkey}"\n}\n`;
const FROZEN_USE = (origin) => `{\n  "instance": "${origin}"\n}\n`;
const FROZEN_NEITHER = (npub, origin) => `${npub} is signed in to ${origin}, but the instance treats it as neither its owner nor an admin. The owner can make this key an admin on the instance's administrators page (/pages/manage/manage-administrators.html).\n`;
const FROZEN_FIRST_LINE = (origin, npub, role) => `Tapestry operations on ${origin}, for ${npub} (${role}): tapestry <group> <operation> [--input value …]`;
/** stdout with its `"profile": null` line taken out, wherever it sits. */
const withoutNullProfile = (text) => text.replace(/,\n {2}"profile": null(?=\n\})/, '').replace(/\n {2}"profile": null,/, '');

// ── NP1–NP3: profiles, and how one is picked (AC1) ────────────────────────────────────────────────────────────────

test('NP1 [AC1]: two key-file profiles in one home, each picked by TAPESTRY_PROFILE, each its own key and name; a relative keyFile resolves against the home from any folder, and an absolute one works', async () => {
  const absFile = looseKeyFile(KB);
  const home = homeWith({ config: { profiles: { alpha: { keyFile: 'keys/alpha' }, beta: { keyFile: absFile } } }, files: { 'keys/alpha': { key: KA } } });
  const elsewhere = tmp('np-cwd-');
  for (const [name, key, file] of [['alpha', KA, path.join(home, 'keys/alpha')], ['beta', KB, absFile]]) {
    for (const cwd of [undefined, elsewhere]) {
      const r = await cli(['key', 'show'], { home, env: { TAPESTRY_PROFILE: name }, cwd });
      const j = json(r.stdout);
      assert(r.code === 0 && j && j.pubkey === key.pubkey && j.npub === key.npub && j.profile === name, `${name} answers its own key and name; ${said(r)}`);
      assert(j.source === `key file ${file} (profile ${name})`, `the source names the file and the profile; got ${show(j.source)}`);
    }
  }
});

test('NP2 [AC1]: --profile before the command picks a profile in both spellings and wins over the variable; with no value it says <name>; an empty variable picks none; after an operation\'s words it is the operation\'s input', async () => {
  const home = homeWith({ config: { profiles: { alpha: { keyFile: 'keys/alpha' }, beta: { keyFile: 'keys/beta' } } }, files: { 'keys/alpha': { key: KA }, 'keys/beta': { key: KB }, key: { key: KC } } });
  for (const args of [['--profile', 'alpha'], ['--profile=alpha']]) {
    const r = await cli([...args, 'key', 'show'], { home });
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.pubkey === KA.pubkey && j.profile === 'alpha', `${args.join(' ')} picks alpha; ${said(r)}`);
  }
  const wins = await cli(['--profile', 'alpha', 'key', 'show'], { home, env: { TAPESTRY_PROFILE: 'beta' } });
  assert(wins.code === 0 && json(wins.stdout).profile === 'alpha' && json(wins.stdout).pubkey === KA.pubkey, `the flag wins over the variable; ${said(wins)}`);
  for (const args of [['--profile'], ['--profile=', 'key', 'show'], ['--profile', '--instance', 'http://127.0.0.1:9', 'key', 'show']]) {
    const r = await cli(args, { home });
    assert(r.code === 2 && r.stderr.includes('--profile') && r.stderr.includes('<name>'), `${show(args)}: exit 2, saying --profile needs a <name>; ${said(r)}`);
  }
  // Review finding 13: two different values before the command are refused; the same value twice is fine.
  const twice = await cli(['--profile', 'alpha', '--profile', 'beta', 'key', 'show'], { home });
  assert(twice.code === 2 && twice.stdout === '' && /--profile is given twice/.test(twice.stderr) && twice.stderr.includes("'alpha'") && twice.stderr.includes("'beta'"), `two different --profile values: exit 2, naming both; ${said(twice)}`);
  const again = await cli(['--profile', 'alpha', '--profile=alpha', 'key', 'show'], { home });
  assert(again.code === 0 && json(again.stdout).profile === 'alpha', `the same --profile twice is one profile; ${said(again)}`);
  const none = await cli(['key', 'show'], { home, env: { TAPESTRY_PROFILE: '' } });
  const n = json(none.stdout);
  assert(none.code === 0 && n && n.pubkey === KC.pubkey && n.profile === null, `an empty TAPESTRY_PROFILE picks none: the home's default key, profile null; ${said(none)}`);

  const inst = await fix();
  const m = inst.mark();
  const op = await cli(['graph', 'echo-caller', '--profile', 'alpha'], { home: newHome(), env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: looseKeyFile(KC) } });
  const o = json(op.stdout);
  assert(op.code === 0 && o && o.data && o.data.pubkey === KC.pubkey && o.data.inputs && o.data.inputs.profile === 'alpha', `--profile after an operation's words is its input, and the run is still the key file's; ${said(op)}`);
  assert(inst.since(m).some((r) => r.path === '/api/tapestry/graph/echo-caller' && /profile=alpha/.test(r.url)), 'the input was sent to the instance');
});

test('NP3 [AC1]: a profile name is 1 to 32 lower-case letters, digits, _ and -, starting with a letter or digit, by the flag, the variable and key new; constructor and tostring name no profile unless config.json holds one', async () => {
  const good = ['a', 'a1', '1a', 'me', 'claude-2', 'x_y', `a${'b'.repeat(31)}`];
  const bad = ['A', 'Claude', '-a', '_a', '.a', 'a.b', 'a/b', 'a\\b', '..', 'a b', `a${'b'.repeat(32)}`, '__proto__'];
  const profiles = Object.fromEntries(good.map((n) => [n, { keyFile: 'keys/k' }]));
  const home = homeWith({ config: { profiles }, files: { 'keys/k': { key: KA } } });
  for (const name of good) {
    for (const [args, env] of [[['key', 'show'], { TAPESTRY_PROFILE: name }], [[`--profile=${name}`, 'key', 'show'], {}]]) {
      const r = await cli(args, { home, env });
      const j = json(r.stdout);
      assert(r.code === 0 && j && j.profile === name && j.pubkey === KA.pubkey, `${show(name)} is a name (${show(args[0])}); ${said(r)}`);
    }
    const made = newHome();
    const k = await cli(['key', 'new', `--profile=${name}`], { home: made });
    assert(k.code === 0 && json(k.stdout) && json(k.stdout).profile === name, `key new takes ${show(name)}; ${said(k)}`);
    knowFile(path.join(made, 'keys', name));
  }
  const before = snapshot(home);
  for (const name of bad) {
    for (const [args, env] of [[['key', 'show'], { TAPESTRY_PROFILE: name }], [[`--profile=${name}`, 'key', 'show'], {}]]) {
      const r = await cli(args, { home, env });
      assert(r.code === 2 && NAME_RULE(r) && r.stdout === '', `${show(name)} breaks the rule (${show(args[0])}): exit 2, the rule in the message; ${said(r)}`);
    }
    const made = newHome();
    const k = await cli(['key', 'new', `--profile=${name}`], { home: made });
    assert(k.code === 2 && NAME_RULE(k), `key new refuses ${show(name)}, with the rule; ${said(k)}`);
    assert(!fs.existsSync(made) || snapshot(made) === '{}', `key new made nothing for ${show(name)}; found ${snapshot(made)}`);
  }
  assert(snapshot(home) === before, 'the home is as it was');
  for (const name of ['constructor', 'tostring']) {
    const r = await cli(['key', 'show'], { home, env: { TAPESTRY_PROFILE: name } });
    assert(r.code === 2 && r.stderr.includes(`No profile '${name}'`) && NO_STACK(r), `${name} is an unknown profile, said plainly; ${said(r)}`);
  }
});

// ── NP4, NP5: a profile's key (AC2) ───────────────────────────────────────────────────────────────────────────────

test('NP4 [AC2]: a signer profile signs in with the entry\'s pubkey, as npub or hex; key show runs no signer; TAPESTRY_PUBKEY beside it is neither used nor a conflict', async () => {
  const inst = await fix();
  const name = 'np-signer-3b7e';
  for (const pubkey of [KS.npub, KS.pubkey]) {
    const signer = fakeSigner(KS);
    const home = homeWith({ config: { profiles: { [name]: { signer: signer.command, pubkey } } } });
    const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: name };
    const show1 = await cli(['key', 'show'], { home, env });
    const s = json(show1.stdout);
    assert(show1.code === 0 && s && s.pubkey === KS.pubkey && s.source === `signer (profile ${name})` && s.profile === name, `key show answers the signer's pubkey; ${said(show1)}`);
    assert(signer.seen().length === 0, `key show runs no signer; it saw ${signer.seen().length}`);
    const m = inst.mark();
    const who = await cli(['whoami'], { home, env });
    const w = json(who.stdout);
    assert(who.code === 0 && w && w.role === 'admin' && w.pubkey === KS.pubkey && w.source === `signer (profile ${name})` && w.profile === name, `whoami signs in through the signer; ${said(who)}`);
    const seen = signer.seen();
    assert(seen.length === 1 && seen[0].kind === 22242, `the signer signed one sign-in event; saw ${show(seen.map((e) => e.kind))}`);
    assert(signInsOf(inst.since(m), KS.pubkey) === 1, 'one sign-in, for the signer\'s pubkey');
  }
  const signer = fakeSigner(KS);
  const home = homeWith({ config: { profiles: { [name]: { signer: signer.command, pubkey: KS.npub } } } });
  const r = await cli(['whoami'], { home, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: name, TAPESTRY_PUBKEY: KC.npub } });
  const j = json(r.stdout);
  assert(r.code === 0 && j && j.pubkey === KS.pubkey && j.role === 'admin', `TAPESTRY_PUBKEY is not read for a profile, and is no conflict; ${said(r)}`);
});

test('NP5 [AC2]: a malformed entry, or a profiles that isn\'t an object, is a Usage error naming the profile and the fault, and sends nothing; an extra key in an entry is ignored', async () => {
  const inst = await silent();
  const m0 = inst.mark();
  const cases = [
    ['both keyFile and signer', { keyFile: 'keys/k', signer: 'true', pubkey: KA.npub }, /both/i],
    ['neither', { note: 'nothing' }, /neither/i],
    ['a signer with no pubkey', { signer: 'true' }, /has a signer and no pubkey/],
    ['a pubkey that doesn\'t decode', { signer: 'true', pubkey: 'npub1notapubkey' }, /pubkey/],
    ['keyFile 7', { keyFile: 7 }, /keyFile/],
    ['a string', 'keys/k', /object/i],
    ['an array', ['keys/k'], /object/i],
    ['null', null, /object/i],
  ];
  for (const [what, entry, fault] of cases) {
    const home = homeWith({ config: { profiles: { bad: entry } }, files: { 'keys/k': { key: KA } } });
    const r = await cli(['whoami'], { home, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: 'bad' } });
    assert(r.code === 2 && r.stderr.includes("'bad'") && fault.test(r.stderr) && r.stdout === '' && NO_STACK(r), `${what}: exit 2, naming the profile and the fault (${fault}); ${said(r)}`);
  }
  for (const [what, profiles] of [['an array', [{ keyFile: 'keys/k' }]], ['a string', 'bad']]) {
    const home = homeWith({ config: { profiles }, files: { 'keys/k': { key: KA } } });
    const r = await cli(['whoami'], { home, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: 'bad' } });
    assert(r.code === 2 && r.stderr.includes('profiles') && /object/i.test(r.stderr) && NO_STACK(r), `profiles as ${what}: exit 2, naming profiles; ${said(r)}`);
  }
  assertSilent('malformed profiles', m0);
  // Review finding 4: a keyFile that looks like a secret is never echoed, by key show, whoami or key list.
  for (const [what, value] of [['an nsec', KB.nsec], ['64 hex characters', KB.hex]]) {
    const home = homeWith({ config: { profiles: { sec: { keyFile: value }, good: { keyFile: 'keys/k' } } }, files: { 'keys/k': { key: KA } } });
    for (const args of [['key', 'show'], ['whoami']]) {
      const r = await cli(args, { home, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: 'sec' } });
      assert(r.code === 2 && r.stderr.includes("'sec'") && r.stderr.includes(LOOKS_SECRET) && NO_STACK(r), `a keyFile that is ${what}, ${show(args)}: exit 2, saying it looks like a secret; ${said(r)}`);
      assert(!(r.stdout + r.stderr).includes(value), `a keyFile that is ${what} is never printed by ${show(args)}`);
    }
    const l = await cli(['key', 'list'], { home });
    const row = json(l.stdout) && json(l.stdout).profiles.find((x) => x.name === 'sec');
    assert(l.code === 0 && row && row.source === null && row.npub === null && row.pubkey === null && String(row.problem).includes(LOOKS_SECRET), `key list: the row has no source and says it looks like a secret; ${said(l)}`);
    assert(!(l.stdout + l.stderr).includes(value), `key list never prints a keyFile that is ${what}`);
  }
  assertSilent('a keyFile that looks like a secret', m0);
  const home = homeWith({ config: { profiles: { ok: { keyFile: 'keys/k', note: 'an extra key' } } }, files: { 'keys/k': { key: KA } } });
  const ok = await cli(['key', 'show'], { home, env: { TAPESTRY_PROFILE: 'ok' } });
  assert(ok.code === 0 && json(ok.stdout).pubkey === KA.pubkey, `an extra key is ignored; ${said(ok)}`);
});

// ── NP6: a profile that doesn't exist (AC3) ───────────────────────────────────────────────────────────────────────

test('NP6 [AC3]: an unknown profile is exit 2 on every command that needs the key, naming config.json and the profiles there; the top-level key and <home>/key are not used; help shows no setup page; use, --version and key list still answer', async () => {
  const inst = await silent();
  const m0 = inst.mark();
  const top = looseKeyFile(KB);
  const home = homeWith({
    config: { keyFile: top, profiles: { me: { keyFile: 'keys/me' }, claude: { keyFile: 'keys/claude' } } },
    files: { 'keys/me': { key: KA }, 'keys/claude': { key: KC }, key: { key: KS } },
  });
  const before = snapshot(home);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: 'nope' };
  for (const args of [['whoami'], ['key', 'show'], ['graph', 'echo-caller'], [], ['help']]) {
    const r = await cli(args, { home, env });
    assert(r.code === 2 && r.stdout === '', `${show(args)}: exit 2 and nothing on stdout (no setup page); ${said(r)}`);
    assert(r.stderr.includes("'nope'") && r.stderr.includes(path.join(home, 'config.json')) && r.stderr.includes('claude, me'), `${show(args)}: stderr names nope, the config file and \`claude, me\`; ${said(r)}`);
  }
  assert(snapshot(home) === before, 'the home is byte for byte as it was');
  const bare = homeWith({ config: { keyFile: top }, files: { key: { key: KS } } });
  const none = await cli(['whoami'], { home: bare, env });
  assert(none.code === 2 && /no profiles/i.test(none.stderr) && none.stderr.includes('tapestry key new --profile nope'), `with no profiles, the message says so and how to make one; ${said(none)}`);
  assertSilent('an unknown profile', m0);
  // Review finding 7: with no instance anywhere, the profile is still the error, and help shows no setup page.
  const noInstance = homeWith({ config: { profiles: { me: { keyFile: 'keys/me' } } }, files: { 'keys/me': { key: KA } } });
  for (const extra of [{}, { TAPESTRY_KEY_FILE: top }]) {
    for (const args of [['whoami'], [], ['help']]) {
      const r = await cli(args, { home: noInstance, env: { TAPESTRY_PROFILE: 'nope', ...extra } });
      assert(r.code === 2 && r.stdout === '' && r.stderr.includes("'nope'") && !/No instance/.test(r.stderr), `no instance, ${show(args)}${extra.TAPESTRY_KEY_FILE ? ' with TAPESTRY_KEY_FILE' : ''}: exit 2 on the profile, no setup page; ${said(r)}`);
    }
  }
  const used = homeWith({});
  const u = await cli(['use', 'http://localhost:7778'], { home: used, env });
  assert(u.code === 0 && u.stdout === FROZEN_USE('http://localhost:7778'), `use still answers; ${said(u)}`);
  const v = await cli(['--version'], { home, env });
  assert(v.code === 0 && v.stdout.includes('/api/tapestry/'), `--version still answers; ${said(v)}`);
  const l = await cli(['key', 'list'], { home, env });
  assert(l.code === 0 && json(l.stdout) && Array.isArray(json(l.stdout).profiles), `key list still answers; ${said(l)}`);
});

// ── NP7: a profile and an explicit key source together (AC4) ──────────────────────────────────────────────────────

test('NP7 [AC4]: a profile, by the variable or the flag, with --key-file, TAPESTRY_KEY_FILE, TAPESTRY_SECRET_KEY or TAPESTRY_SIGNER is refused on every command that needs the key, naming both sides, before anything is read, signed, sent or written', async () => {
  const inst = await silent();
  const m0 = inst.mark();
  const home = homeWith({ config: { profiles: { p: { keyFile: 'keys/p' } } }, files: { 'keys/p': { key: KA } } });
  const configBefore = fs.readFileSync(path.join(home, 'config.json'));
  const other = looseKeyFile(KC);
  const signer = fakeSigner(KC);
  const sources = {
    '--key-file': { args: ['--key-file', other], env: {} },
    TAPESTRY_KEY_FILE: { args: [], env: { TAPESTRY_KEY_FILE: other } },
    TAPESTRY_SECRET_KEY: { args: [], env: { TAPESTRY_SECRET_KEY: KC.nsec } },
    TAPESTRY_SIGNER: { args: [], env: { TAPESTRY_SIGNER: signer.command, TAPESTRY_PUBKEY: KC.npub } },
  };
  const rows = [...Object.keys(sources).map((s) => [s]), Object.keys(sources)];
  const commands = [['whoami'], ['login'], ['logout'], ['key', 'show'], ['graph', 'echo-caller'], []];
  for (const [via, pick] of [['TAPESTRY_PROFILE', { args: [], env: { TAPESTRY_PROFILE: 'p' } }], ['--profile', { args: ['--profile', 'p'], env: {} }]]) {
    for (const row of rows) {
      const args = [...pick.args, ...row.flatMap((s) => sources[s].args)];
      const env = { TAPESTRY_INSTANCE: inst.url, ...pick.env, ...Object.assign({}, ...row.map((s) => sources[s].env)) };
      for (const cmd of commands) {
        const r = await cli([...args, ...cmd], { home, env });
        assert(r.code === 2 && r.stdout === '', `${via} with ${row.join(', ')}, ${show(cmd)}: exit 2, nothing on stdout; ${said(r)}`);
        assert(r.stderr.includes("'p'") && r.stderr.includes(via) && row.every((s) => r.stderr.includes(s)) && /unset one/i.test(r.stderr),
          `${via} with ${row.join(', ')}, ${show(cmd)}: stderr names the profile, how it was picked, each source, and to unset one; ${said(r)}`);
      }
    }
  }
  const own = await cli(['--key-file', path.join(home, 'keys/p'), 'key', 'show'], { home, env: { TAPESTRY_PROFILE: 'p' } });
  assert(own.code === 2 && own.stderr.includes('--key-file'), `the profile's own key file given as --key-file is refused too; ${said(own)}`);
  assertSilent('a profile with an explicit key source', m0);
  assert(signer.seen().length === 0, 'no signer ran');
  assert(!fs.existsSync(path.join(home, 'sessions.json')), 'no sessions.json was made');
  assert(fs.readFileSync(path.join(home, 'config.json')).equals(configBefore), 'config.json is unchanged');
  const cleared = await cli(['--key-file', other, 'key', 'show'], { home, env: { TAPESTRY_PROFILE: '' } });
  const c = json(cleared.stdout);
  assert(cleared.code === 0 && c && c.pubkey === KC.pubkey && c.profile === null, `TAPESTRY_PROFILE= with --key-file answers the file's key, profile null; ${said(cleared)}`);
});

// ── NP8, NP9: with no profile, the CLI is as it is today (AC5) ────────────────────────────────────────────────────

test('NP8 [AC5]: with no profile, in a home whose config.json holds profiles, the six sources pick as today with today\'s source text; with none, today\'s no-key help word for word, and today\'s setup page plus the flag', async () => {
  const keys = [makeKey(), makeKey(), makeKey(), makeKey(), makeKey(), makeKey()];
  const profiles = { p: { keyFile: 'keys/p' } };
  const pFile = { 'keys/p': { key: KA } };
  const f1 = looseKeyFile(keys[0]);
  const f2 = looseKeyFile(keys[1]);
  const signer = fakeSigner(keys[3]);
  const f5 = looseKeyFile(keys[4]);
  const plain = () => homeWith({ config: { profiles }, files: pFile });
  const withConfigKey = () => homeWith({ config: { keyFile: f5, profiles }, files: pFile });
  const withMade = () => homeWith({ config: { profiles }, files: { ...pFile, key: { key: keys[5] } } });
  const withBoth = () => homeWith({ config: { keyFile: f5, profiles }, files: { ...pFile, key: { key: keys[5] } } });
  const S1 = { args: ['--key-file', f1], env: {} };
  const S2 = { env: { TAPESTRY_KEY_FILE: f2 } };
  const S3 = { env: { TAPESTRY_SECRET_KEY: keys[2].nsec } };
  const S4 = { env: { TAPESTRY_SIGNER: signer.command, TAPESTRY_PUBKEY: keys[3].npub } };
  const cases = [
    ['1 alone', plain, [S1], keys[0], () => `key file ${f1}`],
    ['2 alone', plain, [S2], keys[1], () => `key file ${f2}`],
    ['3 alone', plain, [S3], keys[2], () => 'TAPESTRY_SECRET_KEY'],
    ['4 alone', plain, [S4], keys[3], () => 'signer (TAPESTRY_SIGNER)'],
    ['5 alone', withConfigKey, [], keys[4], () => `key file ${f5} (config.json)`],
    ['6 alone', withMade, [], keys[5], (home) => `key file ${path.join(home, 'key')}`],
    ['1 over 2', plain, [S1, S2], keys[0], () => `key file ${f1}`],
    ['2 over 3', plain, [S2, S3], keys[1], () => `key file ${f2}`],
    ['3 over 4', plain, [S3, S4], keys[2], () => 'TAPESTRY_SECRET_KEY'],
    ['4 over 5', withConfigKey, [S4], keys[3], () => 'signer (TAPESTRY_SIGNER)'],
    ['5 over 6', withBoth, [], keys[4], () => `key file ${f5} (config.json)`],
  ];
  for (const [what, makeHome, srcs, key, source] of cases) {
    const home = makeHome();
    const args = srcs.flatMap((s) => s.args || []);
    const env = Object.assign({}, ...srcs.map((s) => s.env));
    const r = await cli([...args, 'key', 'show'], { home, env });
    assert(r.code === 0 && withoutNullProfile(r.stdout) === FROZEN_KEY_SHOW({ source: source(home), npub: key.npub, pubkey: key.pubkey }), `${what}: today's answer; ${said(r)}`);
  }
  const signerHome = homeWith({ config: { signer: signer.command, pubkey: keys[3].npub, profiles }, files: pFile });
  const sc = await cli(['key', 'show'], { home: signerHome });
  assert(sc.code === 0 && withoutNullProfile(sc.stdout) === FROZEN_KEY_SHOW({ source: 'signer (config.json)', npub: keys[3].npub, pubkey: keys[3].pubkey }), `5 as config.json's signer: today's answer; ${said(sc)}`);
  assert(signer.seen().length === 0, 'key show ran no signer');

  const inst = await silent();
  const m0 = inst.mark();
  const home = plain();
  const r = await cli(['whoami'], { home, env: { TAPESTRY_INSTANCE: inst.url } });
  assert(r.code === 2 && r.stderr === FROZEN_NO_KEY(home) && r.stdout === '', `with none of the six, today's no-key help word for word; ${said(r)}`);
  assertSilent('no key', m0);

  const h = await cli(['help'], { home: plain() });
  assert(h.code === 0, `help exits 0; ${said(h)}`);
  const collapse = (s) => s.replace(/\s+/g, ' ').trim();
  const got = h.stdout.split(NL).map(collapse);
  let at = 0;
  for (const line of FROZEN_SETUP.split(NL).map(collapse)) {
    if (line.startsWith('tapestry key new') || line.startsWith('Before the command:')) continue;
    const i = got.indexOf(line, at);
    assert(i >= 0, `today's setup page line ${show(line)} is still there, in order; got ${show(h.stdout)}`);
    at = i + 1;
  }
  const before = got.find((l) => l.startsWith('Before the command:'));
  assert(before && ['--instance <url>', '--key-file <path>', '--profile <name>', 'tapestry --version'].every((s) => before.includes(s)), `the "Before the command" line names --profile <name>; got ${show(before)}`);
  const keyNew = got.find((l) => l.startsWith('tapestry key new'));
  assert(keyNew && keyNew.includes('--file <path>') && keyNew.includes('--profile <name>'), `key new's row names --file and --profile; got ${show(keyNew)}`);
  assert(got.some((l) => l.startsWith('tapestry key list')), 'the page names tapestry key list');
  // Review finding 11: the setup page's own line about profiles.
  assert(h.stdout.includes('tapestry key new --profile <name>') && h.stdout.includes('TAPESTRY_PROFILE'), `the setup page says how to make and pick a profile; got ${show(h.stdout)}`);
});

test('NP9 [AC5]: with no profile, whoami, login, logout and key show print today\'s JSON plus "profile": null and nothing on stderr, and leave the home as today\'s; key new, key new --file and use print today\'s text byte for byte', async () => {
  const inst = await fix();
  const file = looseKeyFile(KC);
  const home = homeWith({ config: { profiles: { p: { keyFile: 'keys/p' } } }, files: { 'keys/p': { key: KA } } });
  const configBefore = fs.readFileSync(path.join(home, 'config.json'));
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: file };
  const v = { instance: inst.url, npub: KC.npub, pubkey: KC.pubkey, source: `key file ${file}` };
  for (const [cmd, last] of [['whoami', '"role": "admin"'], ['login', '"role": "admin"'], ['logout', '"signedOut": true']]) {
    const r = await cli([cmd], { home, env });
    assert(r.code === 0 && r.stderr === '', `${cmd}: exit 0, stderr empty; ${said(r)}`);
    assert(r.stdout.includes('\n  "profile": null,\n'), `${cmd}: "profile": null before the last field; ${said(r)}`);
    assert(withoutNullProfile(r.stdout) === FROZEN_WHO(v, last), `${cmd}: today's JSON once that line is out; ${said(r)}`);
  }
  const ks = await cli(['key', 'show'], { home, env });
  assert(ks.code === 0 && ks.stderr === '' && ks.stdout.includes('"profile": null') && withoutNullProfile(ks.stdout) === FROZEN_KEY_SHOW(v), `key show: today's JSON plus profile null; ${said(ks)}`);
  if (!IS_WIN) {
    assert((fs.statSync(path.join(home, 'sessions.json')).mode & 0o777) === 0o600, 'sessions.json is 0600');
    assert((fs.statSync(home).mode & 0o777) === 0o700, 'the home is 0700');
  }
  assert(fs.readFileSync(path.join(home, 'config.json')).equals(configBefore), 'config.json is unchanged');
  assert(!fs.existsSync(path.join(home, 'keys', 'p')) || fs.readdirSync(path.join(home, 'keys')).join() === 'p', 'no other file under keys/');

  const fresh = newHome();
  const k = await cli(['key', 'new'], { home: fresh });
  const kj = json(k.stdout);
  assert(k.code === 0 && kj && k.stdout === FROZEN_KEY_NEW({ file: path.join(fresh, 'key'), npub: kj.npub, pubkey: kj.pubkey }), `key new: today's text byte for byte; ${said(k)}`);
  knowFile(kj.file);
  assert(!fs.existsSync(path.join(fresh, 'keys')) && !fs.existsSync(path.join(fresh, 'config.json')), 'key new made no keys folder and no config.json');
  const target = path.join(tmp('np-keyfile-'), 'chosen.key');
  const kf = await cli(['key', 'new', '--file', target], { home: newHome() });
  const kfj = json(kf.stdout);
  assert(kf.code === 0 && kfj && kf.stdout === FROZEN_KEY_NEW({ file: target, npub: kfj.npub, pubkey: kfj.pubkey }), `key new --file: today's text byte for byte; ${said(kf)}`);
  knowFile(target);
  const u = await cli(['use', 'http://localhost:7778/'], { home: newHome() });
  assert(u.code === 0 && u.stdout === FROZEN_USE('http://localhost:7778'), `use: today's text byte for byte; ${said(u)}`);
});

// ── NP10: the CLI says which profile a run uses (AC6) ─────────────────────────────────────────────────────────────

test('NP10 [AC6]: with a profile picked, whoami, login, logout and key show name it and its key; the operations page names it after the role; an operation call prints the instance\'s answer alone and nothing on stderr', async () => {
  const inst = await fix();
  const name = 'np-shown-8e0b';
  const home = homeWith({ config: { profiles: { [name]: { keyFile: 'keys/shown' } } }, files: { 'keys/shown': { key: KB } } });
  const file = path.join(home, 'keys/shown');
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: name };
  const source = `key file ${file} (profile ${name})`;
  for (const [cmd, last] of [['whoami', 'role'], ['login', 'role'], ['logout', 'signedOut'], ['key', 'show']]) {
    const args = cmd === 'key' ? ['key', 'show'] : [cmd];
    const r = await cli(args, { home, env });
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.profile === name && j.npub === KB.npub && j.pubkey === KB.pubkey && j.source === source, `${args.join(' ')}: the profile, its key and its source; ${said(r)}`);
    const keys = Object.keys(j);
    const want = cmd === 'key' ? ['source', 'npub', 'pubkey', 'profile'] : ['instance', 'npub', 'pubkey', 'source', 'profile', last];
    assert(show(keys) === show(want), `${args.join(' ')}: the fields, in order, are ${show(want)}; got ${show(keys)}`);
  }
  for (const args of [[], ['help']]) {
    const r = await cli(args, { home, env });
    const first = r.stdout.split(NL)[0];
    assert(r.code === 0 && first.startsWith(`Tapestry operations on ${inst.url}, for ${KB.npub} (admin, profile ${name}): `), `${show(args)}: the first line names the role and the profile; got ${show(first)}`);
  }
  const plain = await cli([], { home: newHome(), env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: looseKeyFile(KB) } });
  assert(plain.code === 0 && plain.stdout.split(NL)[0] === FROZEN_FIRST_LINE(inst.url, KB.npub, 'admin'), `with no profile the first line is today's; got ${show(plain.stdout.split(NL)[0])}`);
  const call = await cli(['graph', 'echo-caller'], { home, env });
  const c = json(call.stdout);
  assert(call.code === 0 && call.stderr === '' && c && show(Object.keys(c)) === show(['success', 'data']) && c.data.pubkey === KB.pubkey && !call.stdout.includes(name),
    `an operation call: the instance's JSON alone, nothing about the profile, stderr empty; ${said(call)}`);
  for (const text of OUTPUTS) assert(!leaksSecret(text), 'no output holds an nsec or a secret\'s hex');
});

// ── NP11, NP12: tapestry key new --profile (AC7) ──────────────────────────────────────────────────────────────────

test('NP11 [AC7]: key new --profile makes <home>/keys/<name> (0600, in a 0700 keys folder) and profiles.<name> in config.json, keeping the rest, and prints { file, npub, pubkey, profile }; picked before the command or by the variable too', async () => {
  const home = newHome();
  const r = await cli(['key', 'new', '--profile', 'me'], { home });
  const j = json(r.stdout);
  const file = path.join(home, 'keys', 'me');
  assert(r.code === 0 && j && show(Object.keys(j)) === show(['file', 'npub', 'pubkey', 'profile']) && j.file === file && j.profile === 'me', `key new --profile me; ${said(r)}`);
  assert(knowFile(file) === j.pubkey && NT.nip19.npubEncode(j.pubkey) === j.npub, 'the file holds the nsec of the key printed');
  assert(!leaksSecret(r.stdout + r.stderr), 'the secret is never printed');
  if (!IS_WIN) {
    assert((fs.statSync(file).mode & 0o777) === 0o600, `the key file is 0600; got ${(fs.statSync(file).mode & 0o777).toString(8)}`);
    assert((fs.statSync(path.join(home, 'keys')).mode & 0o777) === 0o700, 'the keys folder is 0700');
    assert((fs.statSync(path.join(home, 'config.json')).mode & 0o777) === 0o600, 'config.json is 0600');
  }
  const config = JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8'));
  assert(show(config.profiles) === show({ me: { keyFile: 'keys/me' } }), `config.json holds profiles.me; got ${show(config)}`);

  const second = homeWith({ config: { instance: 'http://localhost:7778', profiles: { me: { keyFile: 'keys/me' } } }, files: { 'keys/me': { key: KA } } });
  const c = await cli(['key', 'new', '--profile', 'claude'], { home: second });
  assert(c.code === 0 && json(c.stdout).file === path.join(second, 'keys', 'claude'), `a second profile; ${said(c)}`);
  const pubClaude = knowFile(path.join(second, 'keys', 'claude'));
  const after = JSON.parse(fs.readFileSync(path.join(second, 'config.json'), 'utf8'));
  assert(after.instance === 'http://localhost:7778' && show(after.profiles) === show({ me: { keyFile: 'keys/me' }, claude: { keyFile: 'keys/claude' } }), `instance and profiles.me are kept beside the new entry; got ${show(after)}`);
  for (const [name, pubkey] of [['me', KA.pubkey], ['claude', pubClaude]]) {
    const s = await cli(['key', 'show'], { home: second, env: { TAPESTRY_PROFILE: name } });
    assert(s.code === 0 && json(s.stdout).pubkey === pubkey, `key show as ${name} answers its key; ${said(s)}`);
  }
  for (const [args, env] of [[['--profile', 'x', 'key', 'new'], {}], [['key', 'new'], { TAPESTRY_PROFILE: 'x' }]]) {
    const h = newHome();
    const x = await cli(args, { home: h, env });
    const xj = json(x.stdout);
    assert(x.code === 0 && xj && xj.file === path.join(h, 'keys', 'x') && xj.profile === 'x', `${show(args)} ${show(env)}: makes keys/x; ${said(x)}`);
    assert(knowFile(xj.file) === xj.pubkey && JSON.parse(fs.readFileSync(path.join(h, 'config.json'), 'utf8')).profiles.x.keyFile === 'keys/x', 'and its entry');
    const s = await cli(['key', 'show'], { home: h, env: { TAPESTRY_PROFILE: 'x' } });
    assert(s.code === 0 && json(s.stdout).pubkey === xj.pubkey, `key show as x answers the key key new printed; ${said(s)}`);
  }
});

test('NP11b [AC7, review findings 2 and 3]: key new --profile runs started at once with different names: none crashes, and every run that exits 0 has its profile in config.json, naming its key file', async () => {
  for (let trial = 0; trial < 5; trial++) {
    const h = newHome();
    const names = [0, 1, 2, 3, 4, 5].map((i) => `par${trial}-${i}`);
    const runs = await Promise.all(names.map((n) => cli(['key', 'new', '--profile', n], { home: h })));
    const cfgFile = path.join(h, 'config.json');
    const config = fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {};
    const profiles = config.profiles || {};
    runs.forEach((r, i) => {
      const n = names[i];
      const file = path.join(h, 'keys', n);
      assert(NO_STACK(r) && (r.code === 0 || r.code === 2 || r.code === 3), `trial ${trial}, ${n}: no crash; ${said(r)}`);
      if (r.code === 0) {
        assert(profiles[n] && profiles[n].keyFile === `keys/${n}` && fs.existsSync(file), `trial ${trial}, ${n} exited 0, so its profile is in config.json and names its file; config holds ${show(Object.keys(profiles))}`);
        assert(knowFile(file) === json(r.stdout).pubkey, `trial ${trial}, ${n}: the key printed is the one in its file`);
      } else {
        assert(!fs.existsSync(file) && r.stdout === '', `trial ${trial}, ${n} failed, so it left no key file and printed nothing on stdout; ${said(r)}`);
      }
    });
    assert(runs.some((r) => r.code === 0), `trial ${trial}: at least one run succeeds`);
  }
});

test('NP12 [AC7]: key new --profile never overwrites a profile or a file, and refuses --file with a profile, two names, and a name that breaks the rule; a bare key new under an existing profile is refused; TAPESTRY_KEY_FILE doesn\'t stop it', async () => {
  const taken = homeWith({ config: { profiles: { me: { keyFile: 'elsewhere' } } } });
  const takenBefore = snapshot(taken);
  const t = await cli(['key', 'new', '--profile', 'me'], { home: taken });
  assert(t.code === 2 && t.stderr.includes("'me'") && t.stderr.includes(path.join(taken, 'config.json')), `a profile already there: exit 2, naming it and config.json; ${said(t)}`);
  assert(snapshot(taken) === takenBefore, 'nothing was made and config.json is unchanged');

  const occupied = homeWith({ files: { 'keys/zed': { text: 'someone else\'s bytes\n' } } });
  const occBefore = snapshot(occupied);
  const o = await cli(['key', 'new', '--profile', 'zed'], { home: occupied });
  assert(o.code === 2 && o.stderr.includes(path.join(occupied, 'keys', 'zed')), `a file already at keys/zed: exit 2, naming the file; ${said(o)}`);
  assert(snapshot(occupied) === occBefore, 'the file and config.json are unchanged');

  for (const [args, env] of [
    [['key', 'new', '--file', '<P>', '--profile', 'q'], {}],
    [['--profile', 'q', 'key', 'new', '--file', '<P>'], {}],
    [['key', 'new', '--file', '<P>'], { TAPESTRY_PROFILE: 'q' }],
    [['--profile', 'a', 'key', 'new', '--profile', 'b'], {}],
    [['key', 'new', '--profile', 'Bad'], {}],
  ]) {
    const target = path.join(tmp('np-file-'), 'k.key');
    const h = newHome();
    const r = await cli(args.map((a) => (a === '<P>' ? target : a)), { home: h, env });
    assert(r.code === 2, `${show(args)} ${show(env)}: exit 2; ${said(r)}`);
    assert(!fs.existsSync(target) && (!fs.existsSync(h) || snapshot(h) === '{}'), `${show(args)}: nothing was made`);
  }
  // Review finding 9: the two messages are their own, not the name rule's.
  const noValue = await cli(['key', 'new', '--profile'], { home: newHome() });
  assert(noValue.code === 2 && noValue.stderr.includes('--profile needs a value') && noValue.stderr.includes('<name>'), `key new --profile with no value says it needs a <name>; ${said(noValue)}`);
  const two = await cli(['key', 'new', '--profile', 'a', '--profile', 'b'], { home: newHome() });
  assert(two.code === 2 && two.stderr.includes('more than once'), `key new --profile twice says more than once; ${said(two)}`);
  // Review finding 8: a file where the keys folder goes.
  const blocked = homeWith({ files: { keys: { text: 'a file, not a folder\n' } } });
  const blockedBefore = snapshot(blocked);
  const b = await cli(['key', 'new', '--profile', 'a'], { home: blocked });
  assert(b.code === 2 && b.stderr.includes(path.join(blocked, 'keys')) && NO_STACK(b), `keys is a file: exit 2, naming it; ${said(b)}`);
  assert(snapshot(blocked) === blockedBefore, 'the home is as it was');
  // Review finding 1: config.json can't be written. The key file this run made is removed, and the error is plain.
  if (!IS_WIN && !(process.getuid && process.getuid() === 0)) {
    const ro = homeWith({});
    fs.mkdirSync(path.join(ro, 'keys'), { mode: 0o700 });
    fs.chmodSync(ro, 0o500);
    try {
      const roBefore = snapshot(ro);
      const r = await cli(['key', 'new', '--profile', 'solo'], { home: ro });
      assert(r.code === 3 && r.stdout === '' && NO_STACK(r) && r.stderr.includes(path.join(ro, 'config.json')), `config.json can't be written: exit 3, naming it, no stack trace; ${said(r)}`);
      assert(snapshot(ro) === roBefore && !fs.existsSync(path.join(ro, 'keys', 'solo')), `no key file is left and the home is as it was; found ${snapshot(ro)}`);
    } finally { fs.chmodSync(ro, 0o700); }
  }
  const existing = homeWith({ config: { profiles: { me: { keyFile: 'keys/me' } } }, files: { 'keys/me': { key: KA } } });
  const bare = await cli(['key', 'new'], { home: existing, env: { TAPESTRY_PROFILE: 'me' } });
  assert(bare.code === 2 && !fs.existsSync(path.join(existing, 'key')), `a bare key new under an existing profile is refused, and <home>/key isn't made; ${said(bare)}`);
  const h = newHome();
  const withFile = await cli(['key', 'new', '--profile', 'fine'], { home: h, env: { TAPESTRY_KEY_FILE: looseKeyFile(KC) } });
  assert(withFile.code === 0 && json(withFile.stdout).file === path.join(h, 'keys', 'fine'), `key new --profile reads no key, so TAPESTRY_KEY_FILE doesn't stop it; ${said(withFile)}`);
  knowFile(path.join(h, 'keys', 'fine'));
});

// ── NP13: tapestry key list (AC8) ─────────────────────────────────────────────────────────────────────────────────

test('NP13 [AC8]: key list answers { home, profiles } sorted by name: a key file\'s file and key, a signer\'s pubkey, and a problem for each entry the CLI wouldn\'t use; no signer, no instance, no secret', async () => {
  const inst = await silent();
  const m0 = inst.mark();
  const signer = fakeSigner(KS);
  const home = homeWith({
    config: {
      profiles: {
        good: { keyFile: 'keys/good' },
        sig: { signer: signer.command, pubkey: KS.npub },
        loose: { keyFile: 'keys/loose' },
        gone: { keyFile: 'keys/gone' },
        both: { keyFile: 'keys/good', signer: signer.command, pubkey: KS.npub },
        bogus: { keyFile: 'keys/bogus' },
        'Bad.Name': { keyFile: 'keys/good' },
      },
    },
    files: { 'keys/good': { key: KA }, 'keys/loose': { key: KB, mode: 0o644 }, 'keys/bogus': { text: 'not a key\n' } },
  });
  const r = await cli(['key', 'list'], { home, env: { TAPESTRY_INSTANCE: inst.url } });
  const j = json(r.stdout);
  assert(r.code === 0 && j && j.home === home && Array.isArray(j.profiles), `key list: exit 0, { home, profiles }; ${said(r)}`);
  const names = j.profiles.map((p) => p.name);
  assert(show(names) === show([...names].sort()) && names.length === 7, `sorted by name, all six; got ${show(names)}`);
  const by = Object.fromEntries(j.profiles.map((p) => [p.name, p]));
  for (const p of j.profiles) assert(show(Object.keys(p)) === show(['name', 'source', 'npub', 'pubkey', 'problem']), `each entry is { name, source, npub, pubkey, problem }; got ${show(p)}`);
  assert(by.good.source.includes(path.join(home, 'keys/good')) && by.good.npub === KA.npub && by.good.pubkey === KA.pubkey && by.good.problem === null, `the good one; got ${show(by.good)}`);
  assert(by.sig.source === 'signer' && by.sig.pubkey === KS.pubkey && by.sig.npub === KS.npub && by.sig.problem === null, `the signer one; got ${show(by.sig)}`);
  for (const [n, re] of [['loose', /chmod 600/], ['gone', /isn't there/], ['both', /both/i], ['bogus', /must hold a secret key/], ['Bad.Name', /1 to 32 characters/]]) {
    if (IS_WIN && n === 'loose') continue;
    assert(by[n].npub === null && by[n].pubkey === null && typeof by[n].problem === 'string' && re.test(by[n].problem), `${n}: no key, and a problem that says why (${re}); got ${show(by[n])}`);
  }
  assert(signer.seen().length === 0, 'no signer ran');
  assertSilent('key list', m0);
  assert(!leaksSecret(r.stdout + r.stderr), 'no secret is printed');
  const extra = await cli(['key', 'list', 'x'], { home });
  assert(extra.code === 2 && extra.stdout === '' && extra.stderr.includes("Unexpected 'x'"), `key list takes no words after it; ${said(extra)}`);
  const empty = await cli(['key', 'list'], { home: homeWith({}) });
  assert(empty.code === 0 && show(json(empty.stdout).profiles) === '[]', `a home with no profiles: profiles []; ${said(empty)}`);
  for (const env of [{ TAPESTRY_PROFILE: 'nope' }, { TAPESTRY_SECRET_KEY: KC.nsec }]) {
    const x = await cli(['key', 'list'], { home, env: { TAPESTRY_INSTANCE: inst.url, ...env } });
    assert(x.code === 0 && x.stdout === r.stdout, `the same answer with ${Object.keys(env)[0]} set; ${said(x)}`);
  }
});

// ── NP14: a profile's key file is read with the usual checks (AC2) ────────────────────────────────────────────────

test('NP14 [AC2]: a profile\'s key file others can read is refused naming chmod 600, and nothing is sent or kept; at 0600 it signs in; a missing file, a folder or text that is no key is refused in readKeyFile\'s words', async () => {
  if (IS_WIN) return 'skip';
  const inst = await fix();
  const name = 'np-perm-5d1e';
  const home = homeWith({ config: { profiles: { [name]: { keyFile: 'keys/perm' } } }, files: { 'keys/perm': { key: KA } } });
  const file = path.join(home, 'keys/perm');
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: name };
  for (const mode of [0o644, 0o640]) {
    fs.chmodSync(file, mode);
    const m = inst.mark();
    const r = await cli(['whoami'], { home, env });
    assert(r.code === 2 && r.stderr.includes(file) && r.stderr.includes('chmod 600'), `mode ${mode.toString(8)}: exit 2, naming the file and chmod 600; ${said(r)}`);
    assert(inst.since(m).length === 0 && !fs.existsSync(path.join(home, 'sessions.json')), 'nothing is sent and no sign-in is kept');
  }
  fs.chmodSync(file, 0o600);
  const ok = await cli(['whoami'], { home, env });
  assert(ok.code === 0 && json(ok.stdout).pubkey === KA.pubkey, `at 0600 it signs in; ${said(ok)}`);
  const odd = homeWith({ config: { profiles: { missing: { keyFile: 'keys/missing' }, folder: { keyFile: 'keys/folder' }, text: { keyFile: 'keys/text' } } }, files: { 'keys/text': { text: 'not a key\n' } } });
  fs.mkdirSync(path.join(odd, 'keys/folder'));
  for (const [n, re] of [['folder', /isn't a file/], ['text', /must hold a secret key/]]) {
    const r = await cli(['key', 'show'], { home: odd, env: { TAPESTRY_PROFILE: n } });
    assert(r.code === 2 && re.test(r.stderr) && r.stderr.includes(path.join(odd, 'keys', n)), `${n}: exit 2, in readKeyFile's words (${re}); ${said(r)}`);
  }
  // Review finding 6: a missing file gets advice that fits a profile, never TAPESTRY_KEY_FILE.
  const gone = await cli(['key', 'show'], { home: odd, env: { TAPESTRY_PROFILE: 'missing' } });
  assert(gone.code === 2 && gone.stderr.includes(path.join(odd, 'keys', 'missing')) && /isn't there/.test(gone.stderr) && gone.stderr.includes('tapestry key new --profile')
    && gone.stderr.includes(path.join(odd, 'config.json')) && !gone.stderr.includes('TAPESTRY_KEY_FILE'), `a missing file: advice for a profile; ${said(gone)}`);
});

// ── NP15, NP16: two profiles, one home, one local instance (AC9) ──────────────────────────────────────────────────

const TWO = {};
test('NP15 [AC9]: two profiles made by key new in one home, each an admin on one instance at http://localhost with local trust off and no header added: each signs in as itself, and each write names its own pubkey, in its answer and in graph history', async () => {
  const addrs = await dns.promises.lookup('localhost', { all: true });
  if (!addrs.some((a) => a.address === '127.0.0.1')) {
    throw new Error(`localhost names no IPv4 loopback address on this machine (it names ${show(addrs.map((a) => a.address))}), so the helper on 127.0.0.1 can't be reached at http://localhost`);
  }
  const home = newHome();
  const me = 'np-me-7f3a';
  const claude = 'np-claude-91c2';
  const made = {};
  for (const name of [me, claude]) {
    const r = await cli(['key', 'new', '--profile', name], { home });
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.profile === name, `key new --profile ${name}; ${said(r)}`);
    made[name] = { pubkey: j.pubkey, npub: j.npub };
    knowFile(j.file);
  }
  const seed = S.seedGraph();
  const graphFile = seed.file(tmp('np-graph-'));
  const inst = await startInstance({ admins: [made[me].pubkey, made[claude].pubkey], forwarded: false, trust: 'off', graphFile });
  const origin = `http://localhost:${inst.port}`;
  const u = await cli(['use', origin], { home });
  assert(u.code === 0, `tapestry use ${origin}; ${said(u)}`);
  const as = (name) => ({ home, env: { TAPESTRY_PROFILE: name } });
  for (const name of [me, claude]) {
    const w = await cli(['whoami'], as(name));
    const j = json(w.stdout);
    assert(w.code === 0 && j && j.role === 'admin' && j.pubkey === made[name].pubkey && j.profile === name && j.instance === origin, `whoami as ${name}: admin, its own pubkey and name; ${said(w)}`);
  }
  const { A, B } = seed.keys;
  for (const [name, from, to] of [[me, A, B], [claude, B, A]]) {
    const r = await cli(['graph', 'add-relationship', '--from', from, '--to', to, '--type', 'CITES'], as(name));
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.success && j.data.change && show(j.data.change.by) === show({ role: 'admin', pubkey: made[name].pubkey }), `${name}'s write names its own pubkey; ${said(r)}`);
  }
  const h = await cli(['graph', 'history', '--node', A], as(claude));
  const hj = json(h.stdout);
  assert(h.code === 0 && hj && hj.success, `graph history; ${said(h)}`);
  const writers = hj.data.entries.filter((e) => e.operation === 'graph add-relationship').map((e) => e.by.pubkey);
  assert(writers.length === 2 && writers.includes(made[me].pubkey) && writers.includes(made[claude].pubkey) && made[me].pubkey !== made[claude].pubkey,
    `history holds both entries, each naming the pubkey that wrote it; got ${show(hj.data.entries.map((e) => e.by))}`);
  assert(hj.data.entries.every((e) => e.by.role === 'admin'), 'each entry is recorded as an admin\'s');
  const rec = inst.record();
  assert(signInsOf(rec) === 2 && signInsOf(rec, made[me].pubkey) === 1 && signInsOf(rec, made[claude].pubkey) === 1, `one sign-in per pubkey; saw ${signInsOf(rec)}`);
  Object.assign(TWO, { home, inst, origin, made, me, claude, A });
});

test('NP16 [AC9]: sessions.json holds both sign-ins under the one origin, each under its own pubkey, version 1; logout as one leaves the other\'s, which signs in no more, and the one that left signs in again', async () => {
  assert(TWO.home, 'NP15 must have run');
  const { home, inst, origin, made, me, claude, A } = TWO;
  const file = path.join(home, 'sessions.json');
  if (!IS_WIN) assert((fs.statSync(file).mode & 0o777) === 0o600, 'sessions.json is 0600');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert(s.version === 1 && show(Object.keys(s.sessions)) === show([origin]), `version 1 and one origin, ${origin}; got ${show(Object.keys(s.sessions))}`);
  const at = s.sessions[origin];
  assert(show(Object.keys(at).sort()) === show([made[me].pubkey, made[claude].pubkey].sort()), `the two pubkeys and no third; got ${show(Object.keys(at))}`);
  const mine = at[made[me].pubkey];
  const theirs = at[made[claude].pubkey];
  assert(typeof mine.cookie === 'string' && typeof theirs.cookie === 'string' && mine.cookie !== theirs.cookie, 'each has its own cookie');
  const out = await cli(['logout'], { home, env: { TAPESTRY_PROFILE: me } });
  assert(out.code === 0 && json(out.stdout).signedOut === true && json(out.stdout).profile === me, `logout as ${me}; ${said(out)}`);
  const after = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert(show((after.sessions[origin] || {})[made[claude].pubkey]) === show(theirs) && !(after.sessions[origin] || {})[made[me].pubkey], `${claude}'s sign-in is as it was, and ${me}'s is gone; got ${show(after.sessions)}`);
  let m = inst.mark();
  const c = await cli(['graph', 'history', '--node', A], { home, env: { TAPESTRY_PROFILE: claude } });
  assert(c.code === 0 && signInsOf(inst.since(m)) === 0, `${claude}'s next call makes no new sign-in; ${said(c)}`);
  m = inst.mark();
  const again = await cli(['graph', 'history', '--node', A], { home, env: { TAPESTRY_PROFILE: me } });
  assert(again.code === 0 && signInsOf(inst.since(m), made[me].pubkey) === 1, `${me}'s next call signs in again; ${said(again)}`);
});

// ── NP17: whoami and login say what local means (AC10) ────────────────────────────────────────────────────────────

test('NP17 [AC10]: when the instance answers local, whoami and login exit 0 with role local and one line on stderr naming the origin, the npub, local and TAPESTRY_LOCAL_TRUST=off; a write there names no pubkey and says nothing; no other role gets the line', async () => {
  const seed = S.seedGraph();
  const graphFile = seed.file(tmp('np-graph-'));
  const inst = await startInstance({ admins: [KA], forwarded: false, trust: undefined, graphFile });
  const name = 'np-local-2c4d';
  const withProfile = { home: homeWith({ config: { profiles: { [name]: { keyFile: 'keys/l' } } }, files: { 'keys/l': { key: KA } } }), env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_PROFILE: name } };
  const withNone = { home: newHome(), env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: looseKeyFile(KA) } };
  for (const [what, run] of [['a profile', withProfile], ['no profile', withNone]]) {
    for (const cmd of ['whoami', 'login']) {
      const r = await cli([cmd], run);
      const j = json(r.stdout);
      const lines = r.stderr.split(NL).filter(Boolean);
      assert(r.code === 0 && j && j.role === 'local', `${cmd} with ${what}: exit 0, role local on stdout; ${said(r)}`);
      assert(lines.length === 1 && [inst.url, KA.npub, 'local', 'TAPESTRY_LOCAL_TRUST=off'].every((s) => lines[0].includes(s)), `${cmd} with ${what}: one line naming the origin, the npub, local and TAPESTRY_LOCAL_TRUST=off; ${said(r)}`);
    }
  }
  const w = await cli(['graph', 'add-relationship', '--from', seed.keys.A, '--to', seed.keys.B, '--type', 'CITES'], withNone);
  const wj = json(w.stdout);
  assert(w.code === 0 && wj && wj.data && show(wj.data.change.by) === show({ role: 'local', pubkey: null }) && w.stderr === '', `a write there names no pubkey, and says nothing on stderr; ${said(w)}`);
  assert(TWO.inst, 'NP15 must have run');
  for (const cmd of ['whoami', 'login']) {
    const off = await cli([cmd], { home: TWO.home, env: { TAPESTRY_PROFILE: TWO.claude } });
    assert(off.code === 0 && json(off.stdout).role === 'admin' && off.stderr === '', `${cmd} with local trust off: admin, no line; ${said(off)}`);
    const fwd = await cli([cmd], { home: newHome(), env: { TAPESTRY_INSTANCE: (await fix()).url, TAPESTRY_KEY_FILE: looseKeyFile(KA) } });
    assert(fwd.code === 0 && json(fwd.stdout).role === 'admin' && fwd.stderr === '', `${cmd} through the forwarding header: admin, no line; ${said(fwd)}`);
  }
  const inst2 = await fix();
  const n = await cli(['whoami'], { home: newHome(), env: { TAPESTRY_INSTANCE: inst2.url, TAPESTRY_KEY_FILE: looseKeyFile(STRANGER) } });
  assert(n.code === 1 && json(n.stdout).role === 'neither' && n.stderr === FROZEN_NEITHER(STRANGER.npub, inst2.url), `neither keeps today's stderr and gains nothing; ${said(n)}`);
});

// ── NP18: the docs and the tables (AC11) ──────────────────────────────────────────────────────────────────────────

/** The sentences of a markdown text, roughly: split at a full stop, a line break between items, or a table cell. */
const sentences = (text) => text.split(/(?<=[.!?])\s+|\n\s*\n|\n[-*|]\s*|\|/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

test('NP18 [AC11]: the README and the skill say how to make and pick a profile, that it can\'t sit with an explicit key source, how to sign in to a local instance, and that a profile is no wall; the tables, ADR 0006 and identity.js say so too', () => {
  for (const file of [README, SKILL]) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const s of ['TAPESTRY_PROFILE', '--profile', 'tapestry key new --profile', 'tapestry key list', '.claude/settings.json', 'http://localhost', 'TAPESTRY_LOCAL_TRUST']) {
      assert(text.includes(s), `${rel} must name ${s}`);
    }
    const ss = sentences(text);
    assert(ss.some((x) => /profile/i.test(x) && /(--key-file|key source)/.test(x) && /(together|both|refus)/i.test(x)), `${rel} must say a profile and an explicit key source can't be set together`);
    assert(ss.some((x) => /profile/i.test(x) && /same OS user/i.test(x) && /(key|sign-in)/i.test(x)), `${rel} must say a profile doesn't keep its key or sign-ins from another process of the same OS user`);
    assert(/separate OS users/i.test(text), `${rel} must name separate OS users as what does`);
    assert(text.includes('1 to 32 characters') && /lower-case letters, digits, `_` and `-`/.test(text) && /starting with a letter or a digit/.test(text), `${rel} must state the name rule (review finding 14)`);
  }
  // Review finding 5: the key sources say what a picked profile changes.
  const skillText = fs.readFileSync(SKILL, 'utf8');
  const beforeTable = skillText.slice(0, skillText.indexOf('| Way | When |'));
  const lastPara = beforeTable.trim().split(/\n\s*\n/).pop();
  assert(/TAPESTRY_PROFILE/.test(lastPara) && /only/.test(lastPara), `the skill says, just above its key table, that a picked profile is the only source; got ${show(lastPara)}`);
  const keyNewRow = skillText.split(NL).find((l) => l.startsWith('| `tapestry key new` |'));
  assert(keyNewRow && keyNewRow.includes('keys/<name>'), `the skill's key new row says what it makes with a profile picked; got ${show(keyNewRow)}`);
  const readmeKeys = fs.readFileSync(README, 'utf8').split(/\n\s*\n/).find((x) => x.startsWith('The key can also come from'));
  assert(readmeKeys && /TAPESTRY_PROFILE/.test(readmeKeys) && readmeKeys.includes('keys/<name>'), `the README's key paragraph says what a picked profile changes; got ${show(readmeKeys)}`);
  delete require.cache[require.resolve(COMMANDS_FILE)];
  const t = require(COMMANDS_FILE);
  assert(t.GLOBAL_FLAGS.includes('--profile'), `GLOBAL_FLAGS holds --profile; got ${show(t.GLOBAL_FLAGS)}`);
  assert(t.ENV.includes('TAPESTRY_PROFILE'), `ENV holds TAPESTRY_PROFILE; got ${show(t.ENV)}`);
  assert(t.COMMANDS.some((c) => show(c.words) === show(['key', 'list'])), 'COMMANDS holds key list');
  const keyNew = t.COMMANDS.find((c) => show(c.words) === show(['key', 'new']));
  assert(keyNew && (keyNew.flags || []).includes('--profile') && (keyNew.flags || []).includes('--file'), `key new takes --file and --profile; got ${show(keyNew)}`);
  assert(Array.isArray(t.INSTANCE_SETTINGS) && t.INSTANCE_SETTINGS.includes(TRUST), `the table of the instance's settings holds ${TRUST}; got ${show(t.INSTANCE_SETTINGS)}`);
  const adr = fs.readFileSync(ADR_0006, 'utf8').split(NL);
  assert(adr.some((l) => l.startsWith('**Amended by:**') && /ADR 0090/.test(l)), 'ADR 0006 holds an **Amended by:** line that names ADR 0090');
  const head = fs.readFileSync(IDENTITY_FILE, 'utf8').split('*/')[0];
  const p = head.indexOf('TAPESTRY_PROFILE');
  const one = head.indexOf('1. --key-file');
  assert(p >= 0 && one > p, 'the header of identity.js names TAPESTRY_PROFILE above its numbered list');
});

// ── NP19: profiles stay in the CLI (AC12) ─────────────────────────────────────────────────────────────────────────

function filesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p)); else out.push(p);
  }
  return out;
}

test('NP19 [AC12]: no request any instance recorded holds a profile\'s name; src/ and bin/ never name TAPESTRY_PROFILE; sessions.js keeps version 1; the CLI\'s code requires nothing outside clients/cli; no output held a secret', () => {
  assert(instances.length >= 4, `the suite's instances ran; got ${instances.length}`);
  assertSilent('across the suite: every case that pointed the CLI at it sends nothing');
  for (const inst of instances) {
    for (const r of inst.record()) {
      const seen = JSON.stringify([r.path, r.url, r.body, r.headers && r.headers.cookie]);
      const hit = MARKERS.find((n) => seen.includes(n));
      assert(!hit, `a request to ${r.method} ${r.path} carries the profile name ${hit}`);
    }
  }
  const server = [...filesUnder(path.join(ROOT, 'src')), ...filesUnder(path.join(ROOT, 'bin'))];
  assert(server.length > 50, `src/ and bin/ were scanned; found ${server.length} files`);
  const naming = server.filter((f) => fs.readFileSync(f, 'utf8').includes('TAPESTRY_PROFILE'));
  assert(naming.length === 0, `no file under src/ or bin/ names TAPESTRY_PROFILE; found ${show(naming.map((f) => path.relative(ROOT, f)))}`);
  const sessions = fs.readFileSync(SESSIONS_FILE, 'utf8');
  assert(sessions.includes('{ version: 1, sessions: { "<origin>": { "<pubkey hex>": { cookie, expires, signedInAt } } } }') && /version: 1, sessions: \{\}/.test(sessions), 'sessions.js keeps version 1 and the shape its header gives');
  for (const f of filesUnder(path.join(CLI_DIR, 'src')).filter((x) => x.endsWith('.js'))) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/require\(\s*['"](\.[^'"]*)['"]\s*\)/g)) {
      const target = path.resolve(path.dirname(f), m[1]);
      assert(target.startsWith(CLI_DIR + path.sep), `${path.relative(ROOT, f)} requires ${m[1]}, outside clients/cli`);
    }
  }
  for (const text of OUTPUTS) assert(!leaksSecret(text), `no output holds an nsec or a secret's hex; found one in ${show(text.slice(0, 120))}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
