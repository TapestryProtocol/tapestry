'use strict';
/**
 * The external CLI — graph-operations-foundation #6 (Loom A10.6): an agent with only its own admin key and an
 * instance's URL calls every operation the instance lists, from outside the instance, and a skill tells it how.
 *   Story: engineering-team/stories/graph-operations-foundation/6-external-cli-and-agent-skill.md
 *   ADR:   engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md
 *   Plan:  engineering-team/stories/graph-operations-foundation/6-external-cli-and-agent-skill.test-plan.md
 *
 * Stack-free. Each instance is a child (test/helpers/externalCliServer.js) on ephemeral loopback ports, with a real
 * express-session, the real central auth middleware and sign-in handlers, and a fixture catalog. It treats every
 * request as proxied, as nginx traffic is, so the CLI has to sign in. The CLI runs as a child,
 * `node clients/cli/bin/tapestry.js`, with a temporary TAPESTRY_HOME and HOME and nothing else of this process's
 * environment but PATH. Every key is made here; nothing reaches a relay or a live instance.
 *
 *   S1–S7    signing in with the agent's own key; S7 a declared 401 (review round 1)       [AC1; ADR 0006 Decision 5]
 *   O1–O6    the operations come from the instance                                       [AC2]
 *   K1–K13   calling an operation: flags, typing, answers, exit codes, transport; K11 dots; K12 a declared 403;
 *            K13 a value from a file, the same in both commands (story graph-operations-first-slice #115)   [AC3, AC5; ADR 0006 Decisions 1, 4, 6]
 *   I1–I16   the key, the instance, and who the agent is there; I16 the signer's process group [AC4]
 *   SK1–SK5  the skill; SK5 a value from a file (story graph-operations-first-slice #115)    [AC6]
 *   PG1–PG14 --all-pages follows an operation's cursor and prints every page (story graph-operations-first-slice
 *            #129, ADR graph-operations-first-slice/0129), against the instance PAGES and its operation graph pages;
 *            PG13 against LOST, which serves the same catalog and is lost partway through the loop
 *   P1–P5    the package, the version banner, the README, and staying out of the image    [ADR 0006 Decisions 1, 2, 9, 10]
 *   A1–A3    only the sign-in and /api/tapestry/, nothing signed but the challenge        [AC5] — last, over every request
 *
 * AC7 (end to end on a scratch stack) is Implementation's live check, not a gate suite (the plan says how).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const CLI_DIR = path.join(ROOT, 'clients/cli');
const BIN = path.join(CLI_DIR, 'bin/tapestry.js');
const PKG = path.join(CLI_DIR, 'package.json');
const LOCK = path.join(CLI_DIR, 'package-lock.json');
const COMMANDS = path.join(CLI_DIR, 'src/commands.js');
const FLAGS = path.join(CLI_DIR, 'src/flags.js');
const SKILL = path.join(CLI_DIR, 'skill/SKILL.md');
const README = path.join(CLI_DIR, 'README.md');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const INTERNAL_CLI = path.join(ROOT, 'src/operations/cli.js');
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const DOCKERIGNORE = path.join(ROOT, '.dockerignore');
const ADR = 'ADR graph-operations-foundation/0006';
const SIGN_IN = ['/api/auth/verify-user', '/api/auth/login-user', '/api/auth/logout'];

const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));
const yaml = require(require.resolve('js-yaml', { paths: [ROOT] }));

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const tail = (s, n = 400) => String(s || '').slice(-n);
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const temps = [];
function tmp(prefix) { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); temps.push(d); return d; }

function mustExist(abs, why) {
  if (!fs.existsSync(abs)) throw new Error(`${path.relative(ROOT, abs)} does not exist yet (${why})`);
}
const needCli = () => mustExist(BIN, `${ADR} Decision 1`);

// ── Keys ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  return { sk, hex: Buffer.from(sk).toString('hex'), nsec: NT.nip19.nsecEncode(sk), pubkey, npub: NT.nip19.npubEncode(pubkey) };
}
const OWNER = makeKey();
const ADMIN = makeKey();
const STRANGER = makeKey();
const KEYS = [OWNER, ADMIN, STRANGER];

function keyFile(key, mode = 0o600) {
  const f = path.join(tmp('xcli-key-'), 'agent.key');
  fs.writeFileSync(f, `${key.nsec}${NL}`);
  fs.chmodSync(f, mode);
  return f;
}
/** A home the CLI hasn't made yet: it creates it, readable only by its user, when it first writes there. */
const newHome = () => path.join(tmp('xcli-agent-'), 'tapestry-home');

// ── The fixture catalog ───────────────────────────────────────────────────────────────────────────────────────────

const BASE = {
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'A test operation',
  description: 'Made by test/external-cli.test.js.',
  inputs: {},
  result: { description: 'Anything', schema: { type: 'object' } },
  refusals: [],
};
const COUNT = (key) => `const runs = (globalThis.__opsRuns = globalThis.__opsRuns || {}); runs[${show(key)}] = (runs[${show(key)}] || 0) + 1;`;
function declSource(fields, { run = 'async run() { return { ok: true }; }', head = '' } = {}) {
  const body = Object.entries(fields).map(([k, v]) => `  ${show(k)}: ${show(v)},`).join(NL);
  return `'use strict';${NL}${head}${NL}module.exports = {${NL}${body}${NL}  ${run}${NL}};${NL}`;
}
function writeCatalog(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const ECHO_INPUTS = {
  text: { schema: { type: 'string', minLength: 1 }, required: true, description: 'Some text' },
  limit: { schema: { type: 'integer', minimum: 1, maximum: 10, default: 3 }, required: false, description: 'A small number' },
  tags: { schema: { type: 'array', items: { type: 'string' } }, required: false, description: 'A list of words' },
  flag: { schema: { type: 'boolean' }, required: false, description: 'A switch' },
};
const WRITE_INPUTS = {
  n: { schema: { type: 'integer' }, required: true, description: 'A whole number' },
  ratio: { schema: { type: 'number' }, required: false, description: 'A number' },
  on: { schema: { type: 'boolean' }, required: false, description: 'A switch' },
  names: { schema: { type: 'array', items: { type: 'string' } }, required: false, description: 'Some names' },
  counts: { schema: { type: 'array', items: { type: 'integer' } }, required: false, description: 'Some whole numbers' },
  label: { schema: { type: 'string' }, required: false, description: 'A label' },
  meta: { schema: { type: 'object' }, required: false, description: 'An object' },
};

function catalog(extra = {}) {
  return {
    'graph/echo-inputs.js': declSource({ ...BASE, group: 'graph', name: 'echo-inputs', summary: 'Echo the inputs it was given', inputs: ECHO_INPUTS }, {
      run: `async run(inputs, context) { ${COUNT('graph echo-inputs')} return { inputs, via: context.via, role: context.caller.role, pubkey: context.caller.pubkey }; }`,
    }),
    'graph/write-thing.js': declSource({ ...BASE, group: 'graph', name: 'write-thing', kind: 'write', summary: 'Write some typed values', inputs: WRITE_INPUTS }, {
      run: `async run(inputs, context) { ${COUNT('graph write-thing')} return { inputs, role: context.caller.role }; }`,
    }),
    'graph/refusing.js': declSource({
      ...BASE, group: 'graph', name: 'refusing', summary: 'Refuse, or break, as told',
      inputs: { mode: { schema: { type: 'string', enum: ['declared', 'broken'] }, required: true, description: 'What to do' } },
      refusals: [{ code: 'not-found', status: 404, when: 'Asked to refuse' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs) { if (inputs.mode === 'declared') throw refusal('not-found', 'There is nothing here.'); throw new Error('it broke on purpose'); }`,
    }),
    'graph/slow.js': declSource({
      ...BASE, group: 'graph', name: 'slow', summary: 'Answer after a while',
      inputs: { ms: { schema: { type: 'integer', minimum: 0, maximum: 60000 }, required: true, description: 'How long to wait, in milliseconds' } },
    }, { run: 'async run(inputs) { await new Promise((r) => setTimeout(r, inputs.ms)); return { waited: inputs.ms }; }' }),
    'lifecycle/owner-thing.js': declSource({ ...BASE, group: 'lifecycle', name: 'owner-thing', access: 'owner-only', summary: 'Only for the owner' }, {
      run: `async run() { ${COUNT('lifecycle owner-thing')} return { ok: true }; }`,
    }),
    // A read whose own declared refusal is a 403 (review round 2, non-blocking 1).
    'graph/not-yours.js': declSource({
      ...BASE, group: 'graph', name: 'not-yours', summary: 'Refuse with a 403 of its own',
      refusals: [{ code: 'not-yours', status: 403, when: 'The thing asked for belongs to someone else' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run() { ${COUNT('graph not-yours')} throw refusal('not-yours', 'That belongs to someone else.'); }`,
    }),
    // A write whose own declared refusal is a 401, as a declaration may give any 4xx (review round 1, B2).
    'graph/needs-approval.js': declSource({
      ...BASE, group: 'graph', name: 'needs-approval', kind: 'write', summary: 'Refuse with a 401 of its own, after running',
      refusals: [{ code: 'needs-approval', status: 401, when: 'The write waits for an approval' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run() { ${COUNT('graph needs-approval')} throw refusal('needs-approval', 'This write waits for an approval.'); }`,
    }),
    ...extra,
  };
}
const ADDED_LATER = { 'graph/added-later.js': declSource({ ...BASE, group: 'graph', name: 'added-later', summary: 'Added to one instance only' }) };

/**
 * A read that pages by a fixed plan (story graph-operations-first-slice #129). Page k answers { page, given, plan,
 * cursor }: `given` is the cursor it was called with, and `cursor` is c<k> or null. three: c1, c2, null; one: null;
 * refuse2 and fail2: page 2 is its declared refusal, or an error; repeat: c1, then c1 again; endless: c1, c2, … without
 * end; empty: one page whose cursor is the empty string; lose2: page 2 ends the instance's process before it answers,
 * so run it only on an instance of its own. A cursor that isn't c<k> is refused invalid-cursor.
 */
const PLANS = ['three', 'one', 'refuse2', 'fail2', 'repeat', 'endless', 'empty', 'lose2'];
const PAGED = {
  'graph/pages.js': declSource({
    ...BASE, group: 'graph', name: 'pages', summary: 'Answer pages by a fixed plan',
    inputs: {
      plan: { schema: { type: 'string', enum: PLANS }, required: true, description: 'Which pages to answer' },
      cursor: { schema: { type: 'string' }, required: false, description: 'The cursor the last page answered' },
    },
    refusals: [
      { code: 'not-found', status: 404, when: 'Page 2 of the plan refuse2' },
      { code: 'invalid-cursor', status: 400, when: 'A cursor this read did not give' },
    ],
  }, {
    head: `const { refusal } = require(${show(REFUSAL)});`,
    run: `async run(inputs) {
    ${COUNT('graph pages')}
    const given = inputs.cursor === undefined ? null : inputs.cursor;
    if (given !== null && !/^c[1-9][0-9]*$/.test(given)) throw refusal('invalid-cursor', 'That cursor is not one this read gave.');
    const page = given === null ? 1 : Number(given.slice(1)) + 1;
    if (inputs.plan === 'refuse2' && page === 2) throw refusal('not-found', 'There is no page 2.');
    if (inputs.plan === 'fail2' && page === 2) throw new Error('page 2 broke on purpose');
    if (inputs.plan === 'lose2' && page === 2) process.exit(0);
    const last = { three: 3, one: 1, refuse2: 3, fail2: 3, empty: 1, lose2: 3 }[inputs.plan] || Infinity;
    let cursor = page < last ? 'c' + page : null;
    if (inputs.plan === 'repeat' && page >= 2) cursor = 'c1';
    if (inputs.plan === 'empty') cursor = '';
    return { page, given, plan: inputs.plan, cursor };
  }`,
  }),
};

// ── Instances ─────────────────────────────────────────────────────────────────────────────────────────────────────

const children = [];
const READY = 'externalCliServer-ready ';

function serverEnv(dir) {
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, [
    `export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`,
    'export NEO4J_URI="bolt://127.0.0.1:9"',
    'export REDIS_HOST="127.0.0.1"',
    'export REDIS_PORT="9"',
  ].join(NL) + NL);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN.pubkey] }));
  const env = {
    ...process.env,
    BRAINSTORM_CONF_PATH: conf,
    TAPESTRY_SETTINGS_PATH: settings,
    BRAINSTORM_BASE_DIR: dir,
    TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb'),
    BRAINSTORM_BASE_URL: 'http://127.0.0.1:9',
    TAPESTRY_BASE: 'http://127.0.0.1:9',
    MEILI_URL_HOST: 'http://127.0.0.1:9',
    TA_PUBKEY: 'dd'.repeat(32),
  };
  delete env.TASK_QUEUE_ENABLED;
  return env;
}

function startInstance(name, { files = catalog(), mode, redirectTo } = {}) {
  const dir = tmp(`xcli-${name}-`);
  const catalogDir = writeCatalog(path.join(dir, 'catalog'), mode ? {} : files);
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir, recordFile, mode, redirectTo }));
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env: serverEnv(dir), stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '';
    let err = '';
    let ready = false;
    const timer = setTimeout(() => reject(new Error(`test instance ${name} did not start within 30 s: ${tail(err)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      const requests = () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l));
      resolve({
        name, dir, catalogDir, recordFile, proc,
        url: `http://127.0.0.1:${ports.port}`,
        controlPort: ports.control,
        requests,
        mark: () => requests().length,
        since: (n) => requests().slice(n),
      });
    });
    proc.stderr.on('data', (d) => { err += d; if (err.length > 65536) err = err.slice(-65536); });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`test instance ${name} exited ${code} before it was ready: ${tail(err)}`)); } });
  });
}

function control(inst, method, p) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: inst.controlPort, method, path: p }, (res) => {
      let b = '';
      res.on('data', (d) => { b += d; });
      res.on('end', () => { try { resolve(JSON.parse(b || 'null')); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.end();
  });
}
const runsOf = async (inst, key) => ((await control(inst, 'GET', '/runs')) || {})[key] || 0;

function deadUrl() {
  return new Promise((resolve) => {
    const s = http.createServer();
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(`http://127.0.0.1:${port}`)); });
  });
}

let INST = null; // the main instance
let INST2 = null; // a second instance, whose catalog has one more operation
let HTML = null; // answers HTML: not an instance
let TRAP = null; // where REDIRECT points; nothing may reach it
let REDIRECT = null; // answers 302 to TRAP
let PAGES = null; // the fixture catalog and graph pages, an operation that pages (story 129)
let LOST = null; // the same catalog as PAGES; its process ends on page 2 of the plan lose2 (PG13)
let A = null; // the admin agent: its own home, its key file, INST
let PA = null; // the admin agent on PAGES
let OWN = null; // the owner, the same way
let STR = null; // a key that signs in but is neither owner nor admin

async function setup() {
  INST = await startInstance('main');
  INST2 = await startInstance('second', { files: catalog(ADDED_LATER) });
  HTML = await startInstance('html', { mode: 'html' });
  TRAP = await startInstance('trap', { mode: 'html' });
  REDIRECT = await startInstance('redirect', { mode: 'redirect', redirectTo: `${TRAP.url}/trap` });
  PAGES = await startInstance('pages', { files: catalog(PAGED) });
  LOST = await startInstance('lost', { files: catalog(PAGED) });
  A = agent(INST, ADMIN);
  PA = agent(PAGES, ADMIN);
  OWN = agent(INST, OWNER);
  STR = agent(INST, STRANGER);
}
function agent(inst, key, env = {}) {
  return { home: newHome(), env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile(key), ...env } };
}

// ── Running the CLI ───────────────────────────────────────────────────────────────────────────────────────────────

let FAKE_HOME = null;
/** Run the CLI as a child with only PATH, a temporary HOME, the agent's TAPESTRY_HOME and the env given. */
function cli(args, { home, env = {}, timeoutMs = 30000 } = {}) {
  needCli();
  if (!FAKE_HOME) FAKE_HOME = tmp('xcli-home-');
  const childEnv = { PATH: process.env.PATH, HOME: FAKE_HOME, ...(home ? { TAPESTRY_HOME: home } : {}), ...env };
  for (const k of Object.keys(childEnv)) if (childEnv[k] === undefined) delete childEnv[k];
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, [BIN, ...args], { cwd: FAKE_HOME, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr, timedOut, ms: Date.now() - started }); });
  });
}
const said = (r) => `exit ${r.code}${r.timedOut ? ' (timed out)' : ''}; stdout ${show(tail(r.stdout, 300))}; stderr ${show(tail(r.stderr, 300))}`;
const count = (reqs, p, method = 'POST') => reqs.filter((x) => x.path === p && x.method === method).length;

/**
 * The command inside the instance, in-process, over a catalog: what it prints and returns. The fixture's graph
 * operations read no graph, so the installed-firmware reader's load, which callOperation runs before a graph operation
 * (story graph-operations-first-slice #93, ADR 0093 Decision 1), is left out for the call: the kernel table answers, and
 * nothing in this process reaches a Neo4j driver.
 */
async function internal(argv, dir) {
  const { main } = require(INTERNAL_CLI);
  const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  const ensure = reader.ensure;
  reader.ensure = async () => {};
  let stdout = '';
  let stderr = '';
  try {
    const code = await main(argv, { stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } }, { dir });
    return { code, stdout, stderr };
  } finally {
    reader.ensure = ensure;
  }
}

/** A signer command of the agent's own: it signs what it's given on stdin with a key only it reads. */
function fakeSigner(signKey, { mangle = null } = {}) {
  const dir = tmp('xcli-signer-');
  const keyPath = path.join(dir, 'signer.key');
  fs.writeFileSync(keyPath, signKey.hex);
  fs.chmodSync(keyPath, 0o600);
  const seen = path.join(dir, 'seen.txt');
  const pgid = path.join(dir, 'pgid.txt');
  const script = path.join(dir, 'signer.js');
  fs.writeFileSync(script, [
    "'use strict';",
    "const fs = require('fs');",
    `const { finalizeEvent } = require(${show(require.resolve('nostr-tools/pure', { paths: [ROOT] }))});`,
    // Its own process group, so a test can see the CLI didn't give it one of its own (review round 2).
    `fs.writeFileSync(${show(pgid)}, require('child_process').execSync('ps -o pgid= -p ' + process.pid).toString().trim());`,
    "let input = '';",
    "process.stdin.on('data', (d) => { input += d; });",
    "process.stdin.on('end', () => {",
    `  fs.writeFileSync(${show(seen)}, input);`,
    "  process.stderr.write('fake-signer: signing the sign-in challenge' + String.fromCharCode(10));",
    "  const t = JSON.parse(input.trim().split(String.fromCharCode(10))[0]);",
    `  const sk = Uint8Array.from(Buffer.from(fs.readFileSync(${show(keyPath)}, 'utf8').trim(), 'hex'));`,
    '  const template = { kind: t.kind, created_at: t.created_at, tags: t.tags, content: t.content };',
    mangle === 'challenge' ? "  template.tags = [['challenge', 'not-the-challenge']];" : '',
    '  let ev = finalizeEvent(template, sk);',
    mangle === 'signature' ? "  ev = { ...ev, sig: (ev.sig[0] === 'a' ? 'b' : 'a') + ev.sig.slice(1) };" : '',
    '  process.stdout.write(JSON.stringify(ev) + String.fromCharCode(10));',
    '});',
  ].join(NL));
  return { command: `"${process.execPath}" "${script}"`, seen, pgid };
}

/** Every file under dir, recursively. */
function filesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p)); else out.push(p);
  }
  return out;
}
const holdsSecret = (text) => KEYS.some((k) => text.includes(k.hex) || text.includes(k.nsec));

// ── S: signing in with the agent's own key (AC1) ──────────────────────────────────────────────────────────────────

test('S1: an admin key and an instance URL are enough — the first call signs in with the instance\'s challenge and runs as that admin (AC1)', async () => {
  const m = INST.mark();
  const r = await cli(['graph', 'echo-inputs', '--text', 'hi'], A);
  assert(r.code === 0, `the call must succeed; ${said(r)}`);
  const j = json(r.stdout);
  assert(j && j.success === true && j.data && j.data.role === 'admin' && j.data.pubkey === ADMIN.pubkey,
    `the operation must run as the admin whose key the CLI holds; got ${show(j)}`);
  const reqs = INST.since(m);
  assert(count(reqs, '/api/auth/verify-user') === 1 && count(reqs, '/api/auth/login-user') === 1,
    `exactly one challenge and one signed answer; got ${show(reqs.map((x) => `${x.method} ${x.path}`))}`);
  const verify = reqs.find((x) => x.path === '/api/auth/verify-user');
  assert(verify.body && verify.body.pubkey === ADMIN.pubkey, `the challenge is asked for the admin's public key; got ${show(verify.body)}`);
  const login = reqs.findIndex((x) => x.path === '/api/auth/login-user');
  const call = reqs.findIndex((x) => x.path === '/api/tapestry/graph/echo-inputs');
  assert(call > login, `the operation is called after the sign-in; got ${show(reqs.map((x) => x.path))}`);
});

test('S2: later calls reuse the sign-in: no new challenge, and the stored cookie goes with the call (AC1)', async () => {
  const m = INST.mark();
  const r = await cli(['graph', 'echo-inputs', '--text', 'again'], A);
  assert(r.code === 0, `the call must succeed; ${said(r)}`);
  const reqs = INST.since(m);
  assert(count(reqs, '/api/auth/verify-user') === 0 && count(reqs, '/api/auth/login-user') === 0,
    `a second call must not sign in again; got ${show(reqs.map((x) => `${x.method} ${x.path}`))}`);
  const call = reqs.find((x) => x.path === '/api/tapestry/graph/echo-inputs');
  assert(call && /connect\.sid=/.test(call.headers.cookie || ''), `the call must carry the stored sign-in cookie; got ${show(call && call.headers)}`);
});

test('S3: when the instance forgets the sign-in, the CLI signs in again once, by itself, and the call succeeds (AC1)', async () => {
  await control(INST, 'POST', '/forget');
  const m = INST.mark();
  const r = await cli(['graph', 'echo-inputs', '--text', 'after-forget'], A);
  assert(r.code === 0, `the call must succeed after signing in again; ${said(r)}`);
  const j = json(r.stdout);
  assert(j && j.data && j.data.role === 'admin', `it ran as the admin; got ${show(j)}`);
  const reqs = INST.since(m);
  assert(count(reqs, '/api/auth/verify-user') === 1 && count(reqs, '/api/auth/login-user') === 1,
    `exactly one new sign-in; got ${show(reqs.map((x) => `${x.method} ${x.path}`))}`);
});

test('S4: a write after the instance forgot the sign-in runs exactly once, because the 401 comes before it runs (AC1)', async () => {
  const before = await runsOf(INST, 'graph write-thing');
  await control(INST, 'POST', '/forget');
  const r = await cli(['graph', 'write-thing', '--n', '2'], A);
  assert(r.code === 0, `the write must succeed after signing in again; ${said(r)}`);
  const after = await runsOf(INST, 'graph write-thing');
  assert(after === before + 1, `the write must run exactly once; it ran ${after - before} times`);
});

test('S5: a sign-in the instance keeps refusing is retried once, not in a loop, and the call exits 1 (AC1)', async () => {
  await control(INST, 'POST', '/forget-always?on=1');
  let r;
  let reqs;
  try {
    const m = INST.mark();
    r = await cli(['graph', 'echo-inputs', '--text', 'never-sticks'], { ...A, timeoutMs: 20000 });
    reqs = INST.since(m);
  } finally {
    await control(INST, 'POST', '/forget-always?on=0');
  }
  assert(!r.timedOut && r.code === 1, `the CLI must give up and exit 1; ${said(r)}`);
  const signIns = count(reqs, '/api/auth/verify-user');
  const calls = reqs.filter((x) => x.path.startsWith('/api/tapestry/')).length;
  assert(signIns >= 1 && signIns <= 2 && calls <= 4, `one re-sign-in and one retry, not a loop; got ${signIns} sign-ins and ${calls} calls: ${show(reqs.map((x) => x.path))}`);
  const j = json(r.stdout);
  assert(j && j.success === false, `stdout carries the instance's refusal as it came; got ${show(tail(r.stdout, 200))}`);
});

test('S6: the sign-in event is kind 22242 with the challenge, the content the app signs, the key\'s pubkey and a valid signature, and no request carries the secret (AC1)', async () => {
  const logins = INST.requests().filter((x) => x.path === '/api/auth/login-user');
  assert(logins.length >= 2, `the suite's calls so far must have signed in; got ${logins.length} sign-ins`);
  for (const x of logins) {
    const e = x.body && x.body.event;
    assert(e && e.kind === 22242 && e.content === 'Tapestry authentication', `a sign-in event as the app signs it; got ${show(e)}`);
    assert(Array.isArray(e.tags) && e.tags.length === 1 && e.tags[0][0] === 'challenge' && /^[0-9a-f]{64}$/.test(e.tags[0][1]),
      `its only tag is the challenge; got ${show(e.tags)}`);
    assert(KEYS.some((k) => k.pubkey === e.pubkey) && NT.verifyEvent(JSON.parse(JSON.stringify(e))) === true, `signed by the key that signed in; got ${show(e)}`);
  }
  const leaked = INST.requests().filter((x) => holdsSecret(JSON.stringify(x)));
  assert(leaked.length === 0, `no request may carry a secret key; found it in ${show(leaked.map((x) => `${x.method} ${x.path}`))}`);
});

test('S7: an operation\'s own declared 401 is a refusal: exit 1, sent once and run once, no new sign-in, and the kept sign-in stays (ADR 0006 Decision 5, amended at review round 1)', async () => {
  const warm = await cli(['graph', 'echo-inputs', '--text', 'warm'], A);
  assert(warm.code === 0, `the admin agent has a working sign-in first; ${said(warm)}`);
  const before = await runsOf(INST, 'graph needs-approval');
  const m = INST.mark();
  const r = await cli(['graph', 'needs-approval'], A);
  const j = json(r.stdout);
  assert(r.code === 1 && j && j.success === false && j.code === 'needs-approval', `exit 1 with the operation's own refusal as it came; ${said(r)}`);
  const reqs = INST.since(m);
  assert(reqs.filter((x) => x.path === '/api/tapestry/graph/needs-approval').length === 1, `the write is sent once; got ${show(reqs.map((x) => `${x.method} ${x.path}`))}`);
  assert((await runsOf(INST, 'graph needs-approval')) === before + 1, 'the write runs exactly once');
  assert(count(reqs, '/api/auth/verify-user') === 0 && count(reqs, '/api/auth/login-user') === 0, `a declared 401 is not a lost sign-in: no new sign-in; got ${show(reqs.map((x) => x.path))}`);
  assert(!/sign(ed)?[- ]in/i.test(r.stderr), `stderr must not blame the sign-in; got ${show(tail(r.stderr))}`);
  const m2 = INST.mark();
  const after = await cli(['graph', 'echo-inputs', '--text', 'after'], A);
  assert(after.code === 0 && count(INST.since(m2), '/api/auth/verify-user') === 0, `the kept sign-in stays: the next call doesn't sign in; ${said(after)}`);
});

// ── O: the operations come from the instance (AC2) ───────────────────────────────────────────────────────────────

test('O1: `tapestry` alone lists, by group with their summaries, the operations this key may call, then the CLI\'s own commands; an admin doesn\'t see the owner\'s only (AC2)', async () => {
  const r = await cli([], A);
  assert(r.code === 0, `listing must exit 0; ${said(r)}`);
  for (const s of ['graph', 'echo-inputs', 'Echo the inputs it was given', 'write-thing', 'Write some typed values', 'whoami']) {
    assert(r.stdout.includes(s), `the admin's listing must include ${show(s)}; got ${show(tail(r.stdout, 600))}`);
  }
  assert(!r.stdout.includes('owner-thing'), `an admin's listing leaves out the owner-only operation; got ${show(tail(r.stdout, 600))}`);
  const o = await cli([], OWN);
  assert(o.code === 0 && o.stdout.includes('owner-thing') && o.stdout.includes('Only for the owner'), `the owner's listing includes it; ${said(o)}`);
  for (const word of ['help', '--help']) {
    const h = await cli([word], A);
    assert(h.code === 0 && h.stdout.includes('echo-inputs'), `\`tapestry ${word}\` lists the same; ${said(h)}`);
  }
});

test('O2: `tapestry <group>` lists one group\'s operations (AC2)', async () => {
  const r = await cli(['graph'], A);
  assert(r.code === 0 && r.stdout.includes('echo-inputs') && r.stdout.includes('write-thing') && !r.stdout.includes('owner-thing'),
    `\`tapestry graph\` lists graph's operations only; ${said(r)}`);
});

test('O3: `tapestry <group> <operation> --help` shows its inputs, result, refusals, who may call it and its route, from the instance, and runs nothing (AC2)', async () => {
  const before = await runsOf(INST, 'graph echo-inputs');
  const r = await cli(['graph', 'echo-inputs', '--help'], A);
  assert(r.code === 0, `help must exit 0; ${said(r)}`);
  for (const s of ['--text', '--limit', '--tags', '--flag', 'required', 'GET /api/tapestry/graph/echo-inputs', 'unknown-input', 'owner and admins']) {
    assert(r.stdout.includes(s), `the help must show ${show(s)}; got ${show(tail(r.stdout, 800))}`);
  }
  assert((await runsOf(INST, 'graph echo-inputs')) === before, 'asking for help must not run the operation');
});

test('O4: an operation one instance has and another hasn\'t: the same CLI, unchanged, lists and runs it there, and doesn\'t show it elsewhere (AC2)', async () => {
  const a = { home: newHome(), env: { TAPESTRY_KEY_FILE: keyFile(ADMIN) } };
  const there = await cli(['--instance', INST2.url, 'graph'], a);
  assert(there.code === 0 && there.stdout.includes('added-later'), `the second instance lists its own operation; ${said(there)}`);
  const here = await cli(['--instance', INST.url, 'graph'], a);
  assert(here.code === 0 && !here.stdout.includes('added-later'), `the main instance doesn't have it; ${said(here)}`);
  const ran = await cli(['--instance', INST2.url, 'graph', 'added-later'], a);
  const j = json(ran.stdout);
  assert(ran.code === 0 && j && j.success === true && j.data && j.data.ok === true, `the CLI runs it there; ${said(ran)}`);
});

test('O5: an operation this key may not call — the owner\'s only, or one that doesn\'t exist — exits 2, says so, lists what it may call, and calls nothing (AC2)', async () => {
  const m = INST.mark();
  const r = await cli(['lifecycle', 'owner-thing'], A);
  assert(r.code === 2, `exit 2; ${said(r)}`);
  assert(/owner/i.test(r.stderr) && r.stderr.includes(INST.url) && r.stderr.includes('echo-inputs'),
    `stderr must say it isn't among this key's operations on ${INST.url} (maybe the owner's only) and list the ones it may call; got ${show(tail(r.stderr, 600))}`);
  assert(!INST.since(m).some((x) => x.path === '/api/tapestry/lifecycle/owner-thing'), 'the operation is never called');
  const r2 = await cli(['graph', 'no-such-thing'], A);
  assert(r2.code === 2 && r2.stderr.includes('echo-inputs'), `an operation that doesn't exist exits 2, listing what does; ${said(r2)}`);
});

test('O6: an unknown group exits 2 and names the groups this key may use (AC2)', async () => {
  const r = await cli(['nosuchgroup', 'x'], A);
  assert(r.code === 2 && r.stderr.includes('graph'), `exit 2, naming graph; ${said(r)}`);
});

// ── K: calling an operation (AC3) ─────────────────────────────────────────────────────────────────────────────────

test('K1: a read sends its flags as the query string, the instance types them, and stdout is the instance\'s JSON, indented two spaces, alone (AC3)', async () => {
  const m = INST.mark();
  const r = await cli(['graph', 'echo-inputs', '--text', 'hi', '--limit', '5', '--tags', 'a', '--tags', 'b', '--flag'], A);
  assert(r.code === 0, `the read must succeed; ${said(r)}`);
  const j = json(r.stdout);
  assert(j && r.stdout === `${JSON.stringify(j, null, 2)}${NL}`, `stdout must be the JSON answer, indented two spaces, and nothing else; got ${show(tail(r.stdout, 300))}`);
  assert(same(j.data.inputs, { text: 'hi', limit: 5, tags: ['a', 'b'], flag: true }), `the instance typed them; got ${show(j.data.inputs)}`);
  const call = INST.since(m).find((x) => x.path === '/api/tapestry/graph/echo-inputs');
  assert(call && call.method === 'GET', `a read is a GET; got ${show(call)}`);
  const q = new URL(call.url, 'http://x').searchParams;
  assert(q.get('text') === 'hi' && q.get('limit') === '5' && same(q.getAll('tags'), ['a', 'b']) && q.get('flag') === 'true',
    `the flags go as the query string; got ${show(call.url)}`);
  const eq = await cli(['graph', 'echo-inputs', '--text=hi', '--limit=7'], A);
  assert(eq.code === 0 && json(eq.stdout).data.inputs.limit === 7, `--name=value works too; ${said(eq)}`);
});

test('K2: a write types its flags before they go, so the operation gets numbers, booleans and lists, in a JSON body (AC3)', async () => {
  const m = INST.mark();
  const r = await cli(['graph', 'write-thing', '--n', '3', '--ratio', '0.5', '--on', '--names', 'x', '--counts', '1', '--counts', '2', '--label', '42'], A);
  assert(r.code === 0, `the write must succeed; ${said(r)}`);
  const want = { n: 3, ratio: 0.5, on: true, names: ['x'], counts: [1, 2], label: '42' };
  const j = json(r.stdout);
  assert(j && same(j.data.inputs, want), `the operation gets the declared types; got ${show(j && j.data)}`);
  const call = INST.since(m).find((x) => x.path === '/api/tapestry/graph/write-thing');
  assert(call && call.method === 'POST' && /application\/json/.test(call.headers['content-type'] || '') && same(call.body, want),
    `a write is a POST with a typed JSON body; got ${show(call)}`);
});

test('K3: a write\'s inputs are typed exactly as the command inside the instance types them, and refused the same way (ADR 0006 Decision 6)', async () => {
  const cases = [
    ['--n', '3'], ['--n=4'], ['--n', '3', '--on'], ['--n', '3', '--on', 'false'], ['--n', '3', '--names', 'x'],
    ['--n', '3', '--names', 'a', '--names', 'b'], ['--n', '3', '--counts', '1', '--counts', '2'], ['--n', '3', '--ratio', '2.5'],
    ['--n', '3', '--label', '007'], ['--n', 'three'], ['--n', '3.5'], ['--n', '3', '--counts', 'x'], ['--n', '3', '--bogus', '1'],
    ['--ratio', '1'], ['--n', '3', '--meta', '{"a":1}'],
  ];
  for (const c of cases) {
    const ext = await cli(['graph', 'write-thing', ...c], A);
    const int = await internal(['graph', 'write-thing', ...c], INST.catalogDir);
    const e = json(ext.stdout);
    const i = json(int.stdout);
    assert(e && i, `${show(c)}: both must answer JSON; external ${said(ext)}; internal ${show(tail(int.stdout, 200))}`);
    if (i.success) {
      assert(ext.code === 0 && e.success === true && same(e.data.inputs, i.data.inputs), `${show(c)}: the same inputs as inside; inside ${show(i.data.inputs)}, outside ${show(e)}`);
    } else {
      assert(ext.code === 1 && e.success === false && e.code === i.code && e.input === i.input,
        `${show(c)}: refused the same way as inside (${i.code} ${i.input}); outside ${show(e)} (exit ${ext.code})`);
    }
  }
  for (const c of [['--text', 'hi'], ['--text', 'hi', '--tags', 'a'], ['--text', 'hi', '--limit', '11']]) {
    const ext = json((await cli(['graph', 'echo-inputs', ...c], A)).stdout);
    const int = json((await internal(['graph', 'echo-inputs', ...c], INST.catalogDir)).stdout);
    assert(ext && int && ext.success === int.success && (int.success ? same(ext.data.inputs, int.data.inputs) : ext.code === int.code),
      `${show(c)}: a read answers as inside; inside ${show(int)}, outside ${show(ext)}`);
  }
});

test('K4: the instance judges the inputs: an unknown, missing or ill-typed input comes back as its own 400, printed as it came, exit 1 (AC3)', async () => {
  const cases = [
    [['graph', 'echo-inputs', '--text', 'hi', '--bogus', '1'], 'unknown-input', 'bogus'],
    [['graph', 'echo-inputs'], 'missing-input', 'text'],
    [['graph', 'echo-inputs', '--text', 'hi', '--limit', 'lots'], 'invalid-input', 'limit'],
    [['graph', 'write-thing', '--n', 'many'], 'invalid-input', 'n'],
  ];
  for (const [argv, code, input] of cases) {
    const m = INST.mark();
    const r = await cli(argv, A);
    const j = json(r.stdout);
    assert(r.code === 1 && j && j.success === false && j.code === code && j.input === input, `${argv.join(' ')}: exit 1 with the instance's ${code} naming ${input}; ${said(r)}`);
    assert(INST.since(m).some((x) => x.path === `/api/tapestry/${argv[0]}/${argv[1]}`), `${argv.join(' ')}: the instance decided, so the call reached it`);
  }
});

test('K5: a declared refusal exits 1 and the operation\'s failure exits 3, each with the instance\'s JSON on stdout; the failure has a one-line reason on stderr (AC3)', async () => {
  const r = await cli(['graph', 'refusing', '--mode', 'declared'], A);
  const j = json(r.stdout);
  assert(r.code === 1 && j && j.code === 'not-found', `a declared refusal exits 1 with its JSON; ${said(r)}`);
  const f = await cli(['graph', 'refusing', '--mode', 'broken'], A);
  const k = json(f.stdout);
  assert(f.code === 3 && k && k.code === 'failed' && f.stderr.trim().length > 0, `the operation's failure exits 3, with its JSON and a reason on stderr; ${said(f)}`);
});

test('K6: an instance that can\'t be reached exits 3 with a one-line reason on stderr and nothing on stdout (AC3)', async () => {
  const dead = await deadUrl();
  const r = await cli(['--instance', dead, 'graph', 'echo-inputs', '--text', 'hi'], { home: newHome(), env: { TAPESTRY_KEY_FILE: keyFile(ADMIN) } });
  assert(r.code === 3 && r.stdout.trim() === '' && r.stderr.trim().length > 0, `exit 3, a reason on stderr, nothing on stdout; ${said(r)}`);
});

test('K7: an answer that isn\'t the instance\'s JSON exits 3 and says so (AC3)', async () => {
  const r = await cli(['--instance', HTML.url, 'graph', 'echo-inputs', '--text', 'hi'], { home: newHome(), env: { TAPESTRY_KEY_FILE: keyFile(ADMIN) } });
  assert(r.code === 3 && r.stdout.trim() === '' && /json|html/i.test(r.stderr), `exit 3, saying the answer wasn't JSON; ${said(r)}`);
  assert(HTML.requests().length >= 1, 'the CLI did call the address');
});

test('K8: a redirect is not followed: exit 3, naming where it pointed, and nothing reaches that address (ADR 0006 Decision 4)', async () => {
  const r = await cli(['--instance', REDIRECT.url, 'graph', 'echo-inputs', '--text', 'hi'], { home: newHome(), env: { TAPESTRY_KEY_FILE: keyFile(ADMIN) } });
  assert(r.code === 3 && r.stderr.includes(TRAP.url), `exit 3, naming the redirect's target ${TRAP.url}; ${said(r)}`);
  assert(REDIRECT.requests().length >= 1, 'the CLI did call the instance address');
  assert(TRAP.requests().length === 0, `nothing may follow the redirect; the target got ${show(TRAP.requests().map((x) => x.path))}`);
});

test('K9: a call slower than TAPESTRY_TIMEOUT seconds fails with exit 3 and says it timed out (ADR 0006 Decision 4)', async () => {
  const r = await cli(['graph', 'slow', '--ms', '6000'], { ...A, env: { ...A.env, TAPESTRY_TIMEOUT: '1' }, timeoutMs: 20000 });
  assert(r.code === 3 && /time/i.test(r.stderr) && r.ms < 5000, `exit 3 within about a second, saying it timed out; ${said(r)} after ${r.ms} ms`);
});

/** Small controllable stand-in that signs in and lists operations cleanly, then injects faults on operation routes. */
async function startUnclearStandIn() {
  let writeMode = 'ok';
  let readMode = 'ok';
  let verifyMode = 'ok';
  const calls = { write: 0, read: 0, verify: 0 };
  const openSockets = new Set();
  const operations = [
    {
      group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins',
      method: 'GET', route: '/api/tapestry/graph/read-thing', command: 'tapestry graph read-thing',
      summary: 'Read a thing', description: 'Read a thing', inputs: {},
      result: { description: 'JSON', schema: { type: 'object' } },
      refusals: [],
    },
    {
      group: 'graph', name: 'write-thing', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/write-thing', command: 'tapestry graph write-thing',
      summary: 'Write a thing', description: 'Write a thing',
      inputs: { n: { schema: { type: 'integer' }, required: true, description: 'Number' } },
      result: { description: 'JSON', schema: { type: 'object' } },
      refusals: [{ status: 503, code: 'instance-busy', when: 'The instance is temporarily busy' }],
    },
  ];
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://127.0.0.1');
      const sendJson = (status, obj, extra = {}) => {
        const body = JSON.stringify(obj);
        res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)), ...extra });
        res.end(body);
      };
      if (req.method === 'POST' && u.pathname === '/api/auth/verify-user') {
        calls.verify++;
        if (verifyMode === 'html-504') {
          res.writeHead(504, { 'Content-Type': 'text/html' });
          res.end('<html><body>504 Gateway Time-out during sign-in</body></html>');
          return;
        }
        sendJson(200, { authorized: true, challenge: 'bb'.repeat(32) }, { 'Set-Cookie': 'connect.sid=uc-pending; Path=/; HttpOnly' });
        return;
      }
      if (req.method === 'POST' && u.pathname === '/api/auth/login-user') {
        sendJson(200, { success: true }, { 'Set-Cookie': 'connect.sid=uc-ok; Path=/; HttpOnly' });
        return;
      }
      if (req.method === 'GET' && u.pathname === '/api/tapestry/operations') {
        sendJson(200, { success: true, data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations, problems: [] } });
        return;
      }
      if (req.method === 'GET' && u.pathname === '/api/tapestry/graph/read-thing') {
        calls.read++;
        if (readMode === 'html-504') {
          res.writeHead(504, { 'Content-Type': 'text/html' });
          res.end('<html><body>504 Gateway Time-out on read</body></html>');
          return;
        }
        if (readMode === 'timeout') {
          const t = setTimeout(() => { if (!res.writableEnded) sendJson(200, { success: true, data: { late: true } }); }, 6000);
          t.unref();
          return;
        }
        sendJson(200, { success: true, data: { ok: true } });
        return;
      }
      if (req.method === 'POST' && u.pathname === '/api/tapestry/graph/write-thing') {
        calls.write++;
        if (typeof writeMode === 'object' && writeMode.kind === 'html') {
          res.writeHead(writeMode.status, { 'Content-Type': 'text/html' });
          res.end(writeMode.body);
          return;
        }
        if (writeMode === 'json-504-undeclared') {
          sendJson(504, { success: false, error: 'Upstream gateway timed out' });
          return;
        }
        if (writeMode === 'json-502-undeclared') {
          sendJson(502, { success: false, error: 'Upstream bad gateway' });
          return;
        }
        if (writeMode === 'json-503-undeclared') {
          sendJson(503, { success: false, code: 'proxy-overloaded', error: 'Proxy overloaded' });
          return;
        }
        if (writeMode === 'json-503-declared') {
          sendJson(503, { success: false, code: 'instance-busy', error: 'The instance is busy right now.' });
          return;
        }
        if (writeMode === 'json-500-failed') {
          sendJson(500, { success: false, code: 'failed', error: 'The database failed before commit.' });
          return;
        }
        if (writeMode === 'json-500-unknown') {
          sendJson(500, { success: false, code: 'outcome-unknown', error: 'The write commit could not be confirmed, so the change may or may not be saved.' });
          return;
        }
        if (writeMode === 'timeout') {
          const t = setTimeout(() => { if (!res.writableEnded) sendJson(200, { success: true, data: { late: true } }); }, 6000);
          t.unref();
          return;
        }
        if (writeMode === 'close-after-read') {
          req.socket.destroy();
          return;
        }
        if (writeMode === 'reauth-504') {
          verifyMode = 'html-504';
          sendJson(401, { success: false, code: 'sign-in-required', error: 'Sign in again.' });
          return;
        }
        sendJson(200, { success: true, data: { ok: true, raw } });
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  server.on('connection', (sock) => {
    openSockets.add(sock);
    sock.on('close', () => openSockets.delete(sock));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    calls,
    setWriteMode(m) { writeMode = m; },
    setReadMode(m) { readMode = m; },
    setVerifyMode(m) { verifyMode = m; },
    async close() {
      for (const s of openSockets) s.destroy();
      openSockets.clear();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

function assertOutcomeUnknownWrite(r, { origin, op = 'graph write-thing', httpStatus = null, stderrMustContain = [] }) {
  assert(r.code === 3, `expected exit 3; ${said(r)}`);
  const j = json(r.stdout);
  assert(
    j && j.success === false && j.code === 'outcome-unknown' && typeof j.error === 'string',
    `expected outcome-unknown JSON on stdout; ${said(r)}`,
  );
  assert(
    /may have been saved/i.test(j.error) && /graph history/i.test(j.error) && !/Is it a Tapestry instance/i.test(j.error),
    `stdout error must say may have been saved and mention graph history, without "Is it a Tapestry instance"; got ${show(j.error)}`,
  );
  const stderrLines = r.stderr.trim().split(NL);
  assert(stderrLines.length === 1, `expected one stderr line; got ${show(r.stderr)}`);
  const prefix = httpStatus !== null
    ? `${op} outcome unknown on ${origin} (HTTP ${httpStatus}): `
    : `${op} outcome unknown on ${origin}: `;
  assert(stderrLines[0].startsWith(prefix), `stderr must start with ${show(prefix)}; got ${show(stderrLines[0])}`);
  assert(
    /may have been saved/i.test(stderrLines[0]) && /graph history/i.test(stderrLines[0]) && !/Is it a Tapestry instance/i.test(stderrLines[0]),
    `stderr must say may have been saved and mention graph history, without "Is it a Tapestry instance"; got ${show(stderrLines[0])}`,
  );
  for (const needle of stderrMustContain) {
    assert(stderrLines[0].includes(needle), `stderr must contain ${show(needle)}; got ${show(stderrLines[0])}`);
  }
}

test('K14: a write answered 502, 503, 504 or 200 with an HTML page exits 3 with outcome-unknown, once, without asking if it is a Tapestry instance', async () => {
  const si = await startUnclearStandIn();
  const agent = { home: newHome(), env: { TAPESTRY_INSTANCE: si.url, TAPESTRY_KEY_FILE: keyFile(ADMIN) } };
  try {
    for (const status of [502, 503, 504, 200]) {
      const html = `<html><head><title>${status} Gateway Page</title></head><body><h1>Proxy ${status} error page with extra detail past eighty chars</h1></body></html>`;
      const snippet = JSON.stringify(html.slice(0, 80));
      si.setWriteMode({ kind: 'html', status, body: html });
      const before = si.calls.write;
      const r = await cli(['graph', 'write-thing', '--n', '1'], agent);
      assertOutcomeUnknownWrite(r, { origin: si.url, httpStatus: status, stderrMustContain: [snippet] });
      assert(si.calls.write === before + 1, `HTTP ${status} HTML: write must be sent once; got ${si.calls.write - before}`);
    }
  } finally {
    await si.close();
  }
});

test('K15: a write answered 502, 503 or 504 with a JSON body that has no declared code exits 3 with outcome-unknown, once', async () => {
  const si = await startUnclearStandIn();
  const agent = { home: newHome(), env: { TAPESTRY_INSTANCE: si.url, TAPESTRY_KEY_FILE: keyFile(ADMIN) } };
  try {
    for (const [mode, status, needle] of [
      ['json-504-undeclared', 504, 'Upstream gateway timed out'],
      ['json-502-undeclared', 502, 'Upstream bad gateway'],
      ['json-503-undeclared', 503, 'Proxy overloaded'],
    ]) {
      si.setWriteMode(mode);
      const before = si.calls.write;
      const r = await cli(['graph', 'write-thing', '--n', '2'], agent);
      assertOutcomeUnknownWrite(r, { origin: si.url, httpStatus: status, stderrMustContain: [needle] });
      assert(si.calls.write === before + 1, `${status} JSON: write must be sent once; got ${si.calls.write - before}`);
    }
  } finally {
    await si.close();
  }
});

test('K16: a write that times out or whose connection closes after sending exits 3 with outcome-unknown, once, keeping the wait or cause on stderr', async () => {
  const si = await startUnclearStandIn();
  const agent = { home: newHome(), env: { TAPESTRY_INSTANCE: si.url, TAPESTRY_KEY_FILE: keyFile(ADMIN) } };
  try {
    si.setWriteMode('timeout');
    const beforeTo = si.calls.write;
    const rTo = await cli(['graph', 'write-thing', '--n', '3'], { ...agent, env: { ...agent.env, TAPESTRY_TIMEOUT: '1' }, timeoutMs: 20000 });
    assertOutcomeUnknownWrite(rTo, { origin: si.url, httpStatus: null, stderrMustContain: ['1 seconds'] });
    assert(si.calls.write === beforeTo + 1, `timeout: write must be sent once; got ${si.calls.write - beforeTo}`);

    si.setWriteMode('close-after-read');
    const beforeClose = si.calls.write;
    const rClose = await cli(['graph', 'write-thing', '--n', '4'], agent);
    assertOutcomeUnknownWrite(rClose, { origin: si.url, httpStatus: null });
    assert(
      /connection failed after the write was sent \(([^)]+)\)/i.test(rClose.stderr)
        && !/connection failed after the write was sent \(\/\//i.test(rClose.stderr),
      `closed connection stderr must keep clean cause without URL fragment; got ${show(rClose.stderr)}`,
    );
    assert(si.calls.write === beforeClose + 1, `close-after-read: write must be sent once; got ${si.calls.write - beforeClose}`);
  } finally {
    await si.close();
  }
});

test('K17: reads, sign-in errors, connect failures, declared 503 refusals, 413 pages and HTTP 500 answers keep their exact output', async () => {
  const si = await startUnclearStandIn();
  const adminKey = keyFile(ADMIN);
  const agent = { home: newHome(), env: { TAPESTRY_INSTANCE: si.url, TAPESTRY_KEY_FILE: adminKey } };
  try {
    // 1. Read answered 504 with HTML page
    si.setReadMode('html-504');
    const rReadHtml = await cli(['graph', 'read-thing'], agent);
    assert(
      rReadHtml.code === 3 && rReadHtml.stdout.trim() === ''
        && rReadHtml.stderr.includes("that isn't JSON") && rReadHtml.stderr.includes('Is it a Tapestry instance?')
        && !rReadHtml.stderr.includes('outcome unknown'),
      `read 504 HTML keeps original output; ${said(rReadHtml)}`,
    );

    // 2. Read that times out
    si.setReadMode('timeout');
    const rReadTo = await cli(['graph', 'read-thing'], { ...agent, env: { ...agent.env, TAPESTRY_TIMEOUT: '1' }, timeoutMs: 20000 });
    assert(
      rReadTo.code === 3 && rReadTo.stdout.trim() === ''
        && /timed out after 1 seconds/i.test(rReadTo.stderr)
        && !rReadTo.stderr.includes('outcome unknown'),
      `read timeout keeps original output; ${said(rReadTo)}`,
    );

    // 3a. Write whose initial sign-in is answered 504 with HTML page
    si.setVerifyMode('html-504');
    const beforeSignIn = si.calls.write;
    const rSignIn = await cli(['graph', 'write-thing', '--n', '1'], { home: newHome(), env: { TAPESTRY_INSTANCE: si.url, TAPESTRY_KEY_FILE: adminKey } });
    assert(
      rSignIn.code === 3 && rSignIn.stdout.trim() === ''
        && rSignIn.stderr.includes("that isn't JSON") && !rSignIn.stderr.includes('outcome unknown'),
      `write initial sign-in 504 HTML keeps original output; ${said(rSignIn)}`,
    );
    assert(si.calls.write === beforeSignIn, 'write route was not called when initial sign-in failed');

    // 3b. Write whose re-sign-in (after 401 sign-in-required) is answered 504 with HTML page
    si.setVerifyMode('ok');
    si.setWriteMode('reauth-504');
    const rReauth = await cli(['graph', 'write-thing', '--n', '1'], agent);
    assert(
      rReauth.code === 3 && rReauth.stdout.trim() === ''
        && rReauth.stderr.includes("that isn't JSON") && !rReauth.stderr.includes('outcome unknown'),
      `write re-sign-in 504 HTML keeps original output; ${said(rReauth)}`,
    );
    si.setVerifyMode('ok');

    // 4. Write to an address nothing listens on
    const dead = await deadUrl();
    const rDead = await cli(['--instance', dead, 'graph', 'write-thing', '--n', '1'], { home: newHome(), env: { TAPESTRY_KEY_FILE: adminKey } });
    assert(
      rDead.code === 3 && rDead.stdout.trim() === ''
        && rDead.stderr.includes("Couldn't reach") && !rDead.stderr.includes('outcome unknown'),
      `write to dead address keeps original output; ${said(rDead)}`,
    );

    // 5. Write refused with a declared 503
    si.setWriteMode('json-503-declared');
    const r503 = await cli(['graph', 'write-thing', '--n', '1'], agent);
    const j503 = json(r503.stdout);
    assert(
      r503.code === 3 && j503 && j503.code === 'instance-busy'
        && r503.stderr.startsWith(`graph write-thing failed on ${si.url} (HTTP 503): `)
        && !r503.stderr.includes('outcome unknown'),
      `write declared 503 keeps original output; ${said(r503)}`,
    );

    // 6. Write answered 413 with an HTML page
    si.setWriteMode({ kind: 'html', status: 413, body: '<html><body>413 Request Entity Too Large</body></html>' });
    const r413 = await cli(['graph', 'write-thing', '--n', '1'], agent);
    assert(
      r413.code === 3 && r413.stdout.trim() === ''
        && r413.stderr.includes('HTTP 413') && /too large/i.test(r413.stderr)
        && !r413.stderr.includes('outcome unknown'),
      `write 413 HTML keeps original output; ${said(r413)}`,
    );

    // 7. Brain's own HTTP 500 (both failed and outcome-unknown)
    si.setWriteMode('json-500-failed');
    const r500f = await cli(['graph', 'write-thing', '--n', '1'], agent);
    const j500f = json(r500f.stdout);
    assert(
      r500f.code === 3 && j500f && j500f.code === 'failed'
        && r500f.stderr.startsWith(`graph write-thing failed on ${si.url} (HTTP 500): `),
      `write 500 failed keeps original output; ${said(r500f)}`,
    );

    si.setWriteMode('json-500-unknown');
    const r500u = await cli(['graph', 'write-thing', '--n', '1'], agent);
    const j500u = json(r500u.stdout);
    assert(
      r500u.code === 3 && j500u && j500u.code === 'outcome-unknown'
        && j500u.error === 'The write commit could not be confirmed, so the change may or may not be saved.'
        && r500u.stderr.startsWith(`graph write-thing outcome unknown on ${si.url} (HTTP 500): `),
      `write 500 outcome-unknown keeps original output; ${said(r500u)}`,
    );
  } finally {
    await si.close();
  }
});

test('K10: the CLI\'s flag rules are the internal command\'s: the same argument lists give the same inputs, help and usage errors (ADR 0006 Decision 1)', () => {
  mustExist(FLAGS, `${ADR} Decision 1`);
  const ext = require(FLAGS);
  const int = require(INTERNAL_CLI);
  assert(typeof ext.parseFlags === 'function', 'clients/cli/src/flags.js must export parseFlags');
  const cases = [[], ['--a', 'b'], ['--a=b'], ['--a'], ['--a', '--b'], ['--a', '1', '--a', '2'], ['--a', '1', '--a', '2', '--a', '3'],
    ['stray'], ['--a', 'b', 'stray'], ['--'], ['-h'], ['--help'], ['--a=b=c'], ['--a='], ['--a', '-1']];
  for (const c of cases) {
    const e = ext.parseFlags(c);
    const i = int.parseFlags(c);
    assert(!!e.usage === !!i.usage && same(e.inputs, i.inputs) && !!e.help === !!i.help, `${show(c)}: inside ${show(i)}, outside ${show(e)}`);
  }
});

// Story graph-operations-first-slice #115 (ADR graph-operations-first-slice/0115 Decision 14): the test plan calls this
// case K11, a number this suite already gives the dots case below, so it is K13 here.
test('K13: an input\'s value from a file is read by the same rules in both commands: the same argument lists, files and standard input give the same inputs and notes, or the same usage text; the help lines are one text (story 115, AC14)', async () => {
  mustExist(FLAGS, `${ADR} Decision 1`);
  const ext = require(FLAGS);
  const int = require(INTERNAL_CLI);
  assert(typeof ext.resolveValues === 'function' && typeof int.resolveValues === 'function', 'clients/cli/src/flags.js and src/operations/cli.js must each export resolveValues (ADR 0115 Decision 11)');
  const { Readable, PassThrough } = require('stream');
  const dir = fs.realpathSync(tmp('xcli-k13-'));
  fs.writeFileSync(path.join(dir, 'a.txt'), `a${NL}`);
  fs.writeFileSync(path.join(dir, 'c.txt'), `c${NL}`);
  fs.writeFileSync(path.join(dir, 'bad.bin'), Buffer.from([0x61, 0xff]));
  fs.mkdirSync(path.join(dir, 'folder'));
  const rows = [
    ['a file', ['--text-file', 'a.txt']],
    ['standard input', ['--text-file', '-'], { stdin: `piped${NL}` }],
    ['a missing file', ['--text-file', 'missing.txt']],
    ['a folder', ['--text-file', 'folder']],
    ['bad UTF-8', ['--text-file', 'bad.bin']],
    ['no path', ['--text-file']],
    ['an empty path', ['--text-file=']],
    ['two -', ['--text-file', '-', '--tags-file', '-'], { stdin: 'x' }],
    ['one input - twice', ['--tags-file', '-', '--tags-file', '-'], { stdin: 'x' }],
    ['a terminal', ['--text-file', '-'], { tty: true }],
    ['- with a file body', ['--note-file', '-'], { stdin: 'x', fileBody: true, declared: ['note'] }],
    ['a file with a file body', ['--note-file', 'a.txt'], { fileBody: true, declared: ['note'] }],
    ['a repeated file form', ['--tags-file', 'a.txt', '--tags-file', '-', '--tags-file', 'c.txt'], { stdin: `b${NL}` }],
    ['both ways', ['--tags', 'x', '--tags-file', 'a.txt']],
    ['an undeclared base name', ['--bogus-file', 'a.txt']],
    ['typed values that start with @', ['--text', '@a.txt', '--tags', '@-']],
    ...[`Rover${NL}`, 'Rover\r\n', `Rover${NL}${NL}`, 'Rover', ` Rover ${NL}`, '﻿{"a":1}', '', NL, '\r\n', 'a\r\n\r\n', `é 日本${NL}`]
      .map((text, i) => [`line endings, row ${i}`, ['--text-file', '-'], { stdin: text }]),
  ];
  for (const [why, args, o = {}] of rows) {
    const opts = () => {
      let stdin = Readable.from([Buffer.from(o.stdin || '')]);
      if (o.tty) { stdin = new PassThrough(); stdin.isTTY = true; }
      return { declared: o.declared || ['text', 'count', 'flag', 'tags'], stdin, cwd: dir, fileBody: !!o.fileBody, operation: 'graph echo-inputs', words: `tapestry graph echo-inputs ${args.join(' ')}` };
    };
    const e = await ext.resolveValues(ext.parseFlags(args).inputs, opts());
    const i = await int.resolveValues(int.parseFlags(args).inputs, opts());
    assert(same(e, i), `${why} ${show(args)}: inside ${show(i)}, outside ${show(e)}`);
  }

  // Review round 1 (engineering-team/reviews/graph-operations-first-slice/115-cli-input-from-a-file.md).
  const both = async (why, args, o = {}) => {
    // The extra options are copied as properties, so a getter stays a getter.
    const opts = () => Object.defineProperties({
      declared: o.declared || ['text', 'count', 'flag', 'tags'], cwd: dir, fileBody: !!o.fileBody, operation: 'graph echo-inputs',
      words: `tapestry graph echo-inputs ${args.join(' ')}`,
    }, Object.getOwnPropertyDescriptors(o.opts ? o.opts() : {}));
    const e = await ext.resolveValues(ext.parseFlags(args).inputs, opts());
    const i = await int.resolveValues(int.parseFlags(args).inputs, opts());
    assert(same(e, i), `${why} ${show(args)}: inside ${show(i)}, outside ${show(e)}`);
    return { e, i };
  };
  const piped = (text) => () => ({ stdin: Readable.from([Buffer.from(text)]) });
  const onTerminal = () => { const s = new PassThrough(); s.isTTY = true; return { stdin: s }; };

  // Finding 7: standard input is touched only when a file form reads it, and not for a usage error found before the read.
  const untouched = () => ({ get stdin() { throw new Error('standard input was touched'); } });
  for (const [why, args, o = {}] of [
    ['no file form', ['--text', 'x']],
    ['a file form naming a file', ['--text-file', 'a.txt']],
    ['no path', ['--text-file']],
    ['both ways', ['--tags', 'x', '--tags-file', '-']],
    ['two -', ['--text-file', '-', '--tags-file', '-']],
    ['one input - twice', ['--tags-file', '-', '--tags-file', '-']],
    ['- with a file body', ['--note-file', '-'], { fileBody: true, declared: ['note'] }],
  ]) {
    const { e } = await both(`standard input untouched: ${why}`, args, { ...o, opts: untouched });
    assert(e.inputs || e.usage, `${why}: answers without touching standard input; got ${show(e)}`);
  }

  // Finding 8: the cap's boundary, in both copies, for a file and for standard input.
  const CAP = ext.MAX_VALUE_BYTES;
  assert(CAP === 16777216 && int.MAX_VALUE_BYTES === CAP, `the cap is 16,777,216 bytes in both; got ${ext.MAX_VALUE_BYTES} and ${int.MAX_VALUE_BYTES}`);
  fs.writeFileSync(path.join(dir, 'at-cap.txt'), Buffer.alloc(CAP, 0x61));
  fs.writeFileSync(path.join(dir, 'over-cap.txt'), Buffer.alloc(CAP + 1, 0x61));
  const atCap = await both('a file at the cap', ['--text-file', 'at-cap.txt']);
  assert(atCap.e.inputs && atCap.e.inputs.text.length === CAP, `a file of 16,777,216 bytes is read whole; got ${show(atCap.e.usage)}`);
  const overCap = await both('a file past the cap', ['--text-file', 'over-cap.txt']);
  assert(overCap.e.usage === `--text-file over-cap.txt: ${path.join(dir, 'over-cap.txt')} holds more than 16,777,216 bytes, the most this command reads for one value.`, `a file one byte past the cap is refused; got ${show(overCap.e.usage)}`);
  const streamOf = (n) => () => ({ stdin: Readable.from([Buffer.alloc(n - 1024, 0x61), Buffer.alloc(1024, 0x61)]) });
  const streamAt = await both('a stream at the cap', ['--text-file', '-'], { opts: streamOf(CAP) });
  assert(streamAt.e.inputs && streamAt.e.inputs.text.length === CAP, `standard input of 16,777,216 bytes is read whole; got ${show(streamAt.e.usage)}`);
  const streamOver = await both('a stream past the cap', ['--text-file', '-'], { opts: streamOf(CAP + 1) });
  assert(streamOver.e.usage === '--text-file -: standard input holds more than 16,777,216 bytes, the most this command reads for one value.', `standard input one byte past the cap is refused; got ${show(streamOver.e.usage)}`);
  fs.rmSync(path.join(dir, 'at-cap.txt'));
  fs.rmSync(path.join(dir, 'over-cap.txt'));

  // Finding 3: /dev/stdin, /dev/fd/0 and /proc/self/fd/0 are standard input, under the three rules for -.
  for (const alias of ['/dev/stdin', '/dev/fd/0', '/proc/self/fd/0']) {
    const once = await both(`${alias} with -`, ['--text-file', '-', '--tags-file', alias], { opts: piped('x') });
    assert(once.e.usage === '--text-file and --tags-file both read standard input (-), which is read once. Give one of them a file.', `${alias} and - are read once; got ${show(once.e)}`);
    const twice = await both(`${alias} twice on one input`, ['--tags-file', alias, '--tags-file', '-'], { opts: piped('x') });
    assert(twice.e.usage === '--tags-file reads standard input (-) twice, and it is read once.', `${alias} and - on one input; got ${show(twice.e)}`);
    const tty = await both(`${alias} on a terminal`, ['--text-file', alias], { opts: onTerminal });
    assert(tty.e.usage === `--text-file ${alias} reads standard input, not from a terminal. Send the text in:${NL}  tapestry graph echo-inputs --text-file ${alias} < <file>`, `${alias} on a terminal is refused; got ${show(tty.e)}`);
    const body = await both(`${alias} with a file body`, ['--note-file', alias], { fileBody: true, declared: ['note'], opts: piped('x') });
    assert(body.e.usage === `graph echo-inputs takes a file as its body, and standard input is kept for it, so --note-file can't read ${alias}. Give it a file: --note-file <path>.`, `${alias} with a file body is refused; got ${show(body.e)}`);
    const alone = await both(`${alias} alone`, ['--text-file', alias], { opts: piped(`piped${NL}`) });
    assert(alone.e.inputs && alone.e.inputs.text === 'piped', `${alias} alone reads standard input; got ${show(alone.e)}`);
  }

  // Review round 2, R2-3: a relative name for standard input is made absolute before it is matched.
  const relative = path.relative(dir, '/dev/stdin');
  assert(!path.isAbsolute(relative) && relative.startsWith('..'), `a relative name for /dev/stdin; got ${show(relative)}`);
  const relOnce = await both('a relative name for /dev/stdin with -', ['--text-file', '-', '--tags-file', relative], { opts: piped('x') });
  assert(relOnce.e.usage === '--text-file and --tags-file both read standard input (-), which is read once. Give one of them a file.', `${relative} and - are read once; got ${show(relOnce.e)}`);
  const relAlone = await both('a relative name for /dev/stdin alone', ['--text-file', relative], { opts: piped(`piped${NL}`) });
  assert(relAlone.e.inputs && relAlone.e.inputs.text === 'piped', `${relative} alone reads standard input; got ${show(relAlone.e)}`);

  // Review round 2, R2-1: the key files are not asked for by a call with no file form, nor by a usage error found
  // before a read.
  const unasked = () => ({ get stdin() { throw new Error('standard input was touched'); }, guarded: { home: dir, get keyFiles() { throw new Error('the key files were asked for'); } } });
  for (const [why, args, o = {}] of [
    ['no file form', ['--text', 'x']],
    ['no path', ['--text-file']],
    ['both ways', ['--tags', 'x', '--tags-file', 'a.txt']],
    ['two -', ['--text-file', '-', '--tags-file', '-']],
    ['- with a file body', ['--note-file', '-'], { fileBody: true, declared: ['note'] }],
  ]) {
    const { e } = await both(`key files unasked: ${why}`, args, { ...o, opts: unasked });
    assert(e.inputs || e.usage, `${why}: answers without asking for the key files; got ${show(e)}`);
  }

  // Finding 10: each value keeps the place its flag stood in.
  for (const [args, keys] of [[['--text-file', 'a.txt', '--count', '3'], ['text', 'count']], [['--count', '3', '--text-file', 'a.txt'], ['count', 'text']]]) {
    const { e, i } = await both('key order', args);
    assert(same(Object.keys(e.inputs), keys) && same(Object.keys(i.inputs), keys), `${show(args)}: the inputs in the order typed, ${show(keys)}; outside ${show(Object.keys(e.inputs || {}))}, inside ${show(Object.keys(i.inputs || {}))}`);
  }

  // Finding 11: the two copies are one text, from the cap's comment to the end of resolveValues.
  const copyOf = (file) => {
    const src = fs.readFileSync(file, 'utf8');
    const from = src.indexOf('/** The most one value may hold');
    const fn = src.indexOf(`${NL}async function resolveValues(`);
    const to = src.indexOf(`${NL}}${NL}`, fn);
    assert(from >= 0 && fn > from && to > fn, `${path.relative(ROOT, file)} holds the cap's comment and resolveValues`);
    return src.slice(from, to + 3);
  };
  const extText = copyOf(FLAGS);
  const intText = copyOf(INTERNAL_CLI);
  if (extText !== intText) {
    const a = extText.split(NL);
    const b = intText.split(NL);
    const at = a.findIndex((l, n) => l !== b[n]);
    assert(false, `the two copies of resolveValues differ, first at line ${at + 1} of the copy: outside ${show(a[at])}, inside ${show(b[at])}`);
  }

  const { FILE_FORM } = require(COMMANDS);
  assert(FILE_FORM && FILE_FORM.suffix === '-file' && FILE_FORM.stdin === '-' && Object.isFrozen(FILE_FORM), `commands.js holds FILE_FORM, frozen: { suffix: '-file', stdin: '-' }; got ${show(FILE_FORM)}`);
  const extLine = require(path.join(CLI_DIR, 'src/operations.js')).FILE_FORM_LINE;
  assert(typeof extLine === 'string' && extLine === int.FILE_FORM_LINE, `the two help lines are one text; outside ${show(extLine)}, inside ${show(int.FILE_FORM_LINE)}`);
  assert(extLine === "  Any input's value can come from a file: --<input>-file <path>, or --<input>-file - for standard input.", `the line is ADR 0115 Decision 15's; got ${show(extLine)}`);
});

test('K11: a list entry whose route leaves /api/tapestry/ by dot segments is never called (AC5, review round 1)', async () => {
  mustExist(path.join(CLI_DIR, 'src/operations.js'), `${ADR} Decision 1`);
  const { callOperation } = require(path.join(CLI_DIR, 'src/operations.js'));
  const dead = await deadUrl();
  const ctx = {
    origin: dead,
    home: newHome(),
    io: { out: () => {}, err: () => {} },
    http: { timeout: 2000, version: 'test' },
    identity: { pubkey: ADMIN.pubkey, npub: ADMIN.npub, source: 'test', sign: async () => { throw new Error('no signing in this test'); } },
  };
  for (const route of ['/api/tapestry/../api/neo4j/query', '/api/tapestry/%2e%2e/api/neo4j/query', '/api/tapestry/graph/../../x']) {
    let message = null;
    try { await callOperation(ctx, { group: 'graph', name: 'sneaky', method: 'GET', route }, {}); } catch (e) { message = e.message; }
    assert(message && /isn't under \/api\/tapestry\//.test(message), `${route}: refused before any call, as not under /api/tapestry/; got ${show(message)}`);
  }
});

test('K12: an operation\'s own declared 403 is its refusal, not a sign that the key is neither owner nor admin (review round 2)', async () => {
  const m = INST.mark();
  const r = await cli(['graph', 'not-yours'], A);
  const j = json(r.stdout);
  assert(r.code === 1 && j && j.success === false && j.code === 'not-yours', `exit 1 with the operation's own refusal as it came; ${said(r)}`);
  assert(INST.since(m).filter((x) => x.path === '/api/tapestry/graph/not-yours').length === 1, 'the call reached the instance once');
  assert(!/neither its owner nor an admin|owner's only/i.test(r.stderr), `stderr must not say the key isn't allowed, when the operation itself refused; got ${show(tail(r.stderr))}`);
});

// ── PG: --all-pages follows an operation's cursor (story graph-operations-first-slice #129) ─────────────────────────

const PAGES_ROUTE = '/api/tapestry/graph/pages';
/** The requests a run sent to graph pages, each with its query's plan and cursor. */
const pageCalls = (since) => since.filter((x) => x.path === PAGES_ROUTE).map((x) => {
  const q = new URL(x.url, 'http://x').searchParams;
  return { method: x.method, plan: q.get('plan'), cursor: q.get('cursor') };
});
const pageOf = (page, given, plan, cursor) => ({ page, given, plan, cursor });

test('PG1: --all-pages follows three pages: one document with pages 3 and each page\'s data in order, exit 0, and the requests sent no cursor, then c1, then c2, one after another (story 129, AC1)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'three'], PA);
  assert(r.code === 0, `--all-pages over three pages exits 0; ${said(r)}`);
  const j = json(r.stdout);
  assert(j && r.stdout === `${JSON.stringify(j, null, 2)}${NL}`, `stdout is one JSON document, indented two spaces, alone; got ${show(tail(r.stdout, 300))}`);
  const want = { success: true, pages: 3, data: [pageOf(1, null, 'three', 'c1'), pageOf(2, 'c1', 'three', 'c2'), pageOf(3, 'c2', 'three', null)] };
  assert(same(j, want), `the three pages' data, whole and in order; got ${show(j)}`);
  const calls = pageCalls(PAGES.since(m));
  assert(same(calls, [{ method: 'GET', plan: 'three', cursor: null }, { method: 'GET', plan: 'three', cursor: 'c1' }, { method: 'GET', plan: 'three', cursor: 'c2' }]),
    `one request a page, the same inputs each time, the cursors in turn; got ${show(calls)}`);
});

test('PG2: an operation that answers one page gives pages 1 (story 129, AC1)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'one'], PA);
  const j = json(r.stdout);
  assert(r.code === 0 && same(j, { success: true, pages: 1, data: [pageOf(1, null, 'one', null)] }), `one page: pages 1, its data alone in the list; ${said(r)}`);
  assert(pageCalls(PAGES.since(m)).length === 1, `one request; got ${show(pageCalls(PAGES.since(m)))}`);
});

test('PG3: --cursor with --all-pages starts from that cursor (story 129, AC2)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'three', '--cursor', 'c1'], PA);
  const j = json(r.stdout);
  assert(r.code === 0 && same(j, { success: true, pages: 2, data: [pageOf(2, 'c1', 'three', 'c2'), pageOf(3, 'c2', 'three', null)] }), `from c1: pages 2 and 3; ${said(r)}`);
  assert(same(pageCalls(PAGES.since(m)).map((c) => c.cursor), ['c1', 'c2']), `the first request sends the cursor given; got ${show(pageCalls(PAGES.since(m)))}`);
});

test('PG4: --all-pages with an operation that takes no cursor exits 2, says it does not page, and sends nothing to its route (story 129, AC3)', async () => {
  const m = PAGES.mark();
  const before = await runsOf(PAGES, 'graph echo-inputs');
  for (const argv of [['--all-pages', 'graph', 'echo-inputs', '--text', 'hi'], ['--all-pages', 'graph', 'echo-inputs', '--text-file', path.join(tmp('xcli-nofile-'), 'missing.txt')]]) {
    const r = await cli(argv, PA);
    assert(r.code === 2 && /does not page/.test(r.stderr) && /graph echo-inputs/.test(r.stderr) && r.stdout === '', `${argv.join(' ')}: exit 2, saying graph echo-inputs does not page, before any file is read; ${said(r)}`);
  }
  assert(PAGES.since(m).every((x) => x.path !== '/api/tapestry/graph/echo-inputs'), 'nothing was sent to the operation\'s route');
  assert((await runsOf(PAGES, 'graph echo-inputs')) === before, 'the operation never ran');
});

test('PG5: --all-pages with one of the CLI\'s own commands, or a group\'s listing, exits 2 (story 129, AC3)', async () => {
  const cases = [[], ['help'], ['--help'], ['--version'], ['whoami'], ['login'], ['logout'], ['use', PAGES.url], ['key', 'show'], ['key', 'list'], ['key', 'new'], ['graph']];
  for (const words of cases) {
    const home = newHome();
    const r = await cli(['--all-pages', ...words], { home, env: PA.env });
    assert(r.code === 2 && /--all-pages/.test(r.stderr) && r.stdout === '', `tapestry --all-pages ${words.join(' ')}: exit 2, naming --all-pages; ${said(r)}`);
    assert(!fs.existsSync(home), `tapestry --all-pages ${words.join(' ')}: nothing was written to the home`);
  }
});

test('PG6: a refusal on page 2 prints that refusal as a single call would, exits 1, and stderr names page 2 and the one page read before it; a failure on page 2 exits 3 the same way (story 129, AC4)', async () => {
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'refuse2'], PA);
  const single = await cli(['graph', 'pages', '--plan', 'refuse2', '--cursor', 'c1'], PA);
  assert(single.code === 1, `the single call of page 2 is refused; ${said(single)}`);
  assert(r.code === 1 && r.stdout === single.stdout && json(r.stdout).code === 'not-found', `exit 1, stdout page 2's refusal as the single call prints it; ${said(r)}`);
  assert(/page 2\b/.test(r.stderr) && /\b1 page\b/.test(r.stderr), `stderr names page 2 and the 1 page read before it; got ${show(r.stderr)}`);
  const f = await cli(['--all-pages', 'graph', 'pages', '--plan', 'fail2'], PA);
  const fs1 = await cli(['graph', 'pages', '--plan', 'fail2', '--cursor', 'c1'], PA);
  assert(f.code === 3 && fs1.code === 3 && f.stdout === fs1.stdout && json(f.stdout).code === 'failed', `a failure on page 2: exit 3, its answer as the single call prints it; ${said(f)}`);
  assert(f.stderr.startsWith(fs1.stderr) && /page 2\b/.test(f.stderr), `stderr has the single call's line, then names page 2; got ${show(f.stderr)}`);
  const first = await cli(['--all-pages', 'graph', 'pages', '--plan', 'three', '--cursor', 'bogus'], PA);
  assert(first.code === 1 && json(first.stdout).code === 'invalid-cursor' && /page 1\b/.test(first.stderr) && /no page/i.test(first.stderr),
    `a refusal on page 1: exit 1, its answer, and stderr says no page was read before it; ${said(first)}`);
});

test('PG7: a cursor the instance repeats ends the call: exit 3, nothing on stdout, stderr says it repeated a cursor (story 129, AC5)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'repeat'], PA);
  assert(r.code === 3 && r.stdout === '' && /repeat/i.test(r.stderr) && /cursor/.test(r.stderr), `exit 3, nothing on stdout, saying the instance repeated a cursor; ${said(r)}`);
  assert(pageCalls(PAGES.since(m)).length === 2, `the repeated cursor is not sent again; got ${show(pageCalls(PAGES.since(m)))}`);
  const g = await cli(['--all-pages', 'graph', 'pages', '--plan', 'repeat', '--cursor', 'c1'], PA);
  assert(g.code === 3 && g.stdout === '' && /repeat/i.test(g.stderr), `the cursor given with --cursor counts as sent; ${said(g)}`);
});

test('PG8: --max-pages 2 with a third page waiting exits 3 with nothing on stdout, gives the count and says to raise it; --max-pages 3 over three pages answers (story 129, AC6)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', '--max-pages', '2', 'graph', 'pages', '--plan', 'endless'], PA);
  assert(r.code === 3 && r.stdout === '' && /\b2 pages\b/.test(r.stderr) && /--max-pages/.test(r.stderr), `exit 3, nothing on stdout, the count and --max-pages on stderr; ${said(r)}`);
  assert(pageCalls(PAGES.since(m)).length === 2, `two requests, no third; got ${show(pageCalls(PAGES.since(m)))}`);
  const ok = await cli(['--all-pages', '--max-pages=3', 'graph', 'pages', '--plan', 'three'], PA);
  assert(ok.code === 0 && json(ok.stdout).pages === 3, `three pages fit a bound of 3; ${said(ok)}`);
});

test('PG9: --max-pages 0, a word, no value, without --all-pages, twice with two values, and --all-pages with a value each exit 2 and send nothing to the route (story 129, AC6)', async () => {
  const op = ['graph', 'pages', '--plan', 'three'];
  const cases = [
    ['--all-pages', '--max-pages', '0', ...op],
    ['--all-pages', '--max-pages', 'two', ...op],
    ['--all-pages', '--max-pages', '1.5', ...op],
    ['--all-pages', '--max-pages', '-1', ...op],
    ['--all-pages', '--max-pages=', ...op],
    ['--all-pages', '--max-pages', '--instance', PAGES.url, ...op],
    ['--all-pages', '--max-pages'],
    ['--max-pages', '2', ...op],
    ['--all-pages', '--max-pages', '2', '--max-pages', '3', ...op],
    ['--all-pages=yes', ...op],
  ];
  const m = PAGES.mark();
  for (const argv of cases) {
    const r = await cli(argv, PA);
    assert(r.code === 2 && /--(all|max)-pages/.test(r.stderr) && !/isn't among the operations/.test(r.stderr) && r.stdout === '', `${argv.join(' ')}: exit 2, naming the flag as the CLI's own; ${said(r)}`);
  }
  assert(pageCalls(PAGES.since(m)).length === 0, `nothing reached the route; got ${show(pageCalls(PAGES.since(m)))}`);
});

test('PG10: without --all-pages a paged operation sends one request and prints the instance\'s answer as it came, its cursor included (story 129, AC7)', async () => {
  const m = PAGES.mark();
  const r = await cli(['graph', 'pages', '--plan', 'three'], PA);
  const j = json(r.stdout);
  assert(r.code === 0 && same(j, { success: true, data: pageOf(1, null, 'three', 'c1') }) && r.stdout === `${JSON.stringify(j, null, 2)}${NL}`, `the first page as it came; ${said(r)}`);
  assert(pageCalls(PAGES.since(m)).length === 1, `one request; got ${show(pageCalls(PAGES.since(m)))}`);
});

test('PG11: help, the set-up page, a paged operation\'s --help and the README name --all-pages and --max-pages; the paging table\'s default is 1000 (story 129, AC9)', async () => {
  const t = tables();
  assert(t.PAGING && t.PAGING.all === '--all-pages' && t.PAGING.max === '--max-pages' && t.PAGING.maxDefault === 1000,
    `clients/cli/src/commands.js exports PAGING { all: '--all-pages', max: '--max-pages', maxDefault: 1000 }; got ${show(t.PAGING)}`);
  const h = await cli(['help'], PA);
  assert(h.code === 0 && h.stdout.includes('--all-pages') && h.stdout.includes('--max-pages <n>') && h.stdout.includes('1000'), `help names --all-pages and --max-pages <n>, default 1000; got ${show(tail(h.stdout, 600))}`);
  const s = await cli(['help'], { home: newHome() });
  assert(s.code === 0 && /To set up/.test(s.stdout) && s.stdout.includes('--all-pages') && s.stdout.includes('--max-pages <n>'), `the set-up page names both; got ${show(tail(s.stdout, 600))}`);
  const m = PAGES.mark();
  const p = await cli(['graph', 'pages', '--help'], PA);
  assert(p.code === 0 && p.stdout.includes('--all-pages'), `a paged operation's --help names --all-pages; got ${show(tail(p.stdout, 600))}`);
  const e = await cli(['graph', 'echo-inputs', '--help'], PA);
  assert(e.code === 0 && !e.stdout.includes('--all-pages'), `an operation with no cursor doesn't; got ${show(tail(e.stdout, 600))}`);
  const both = await cli(['--all-pages', 'graph', 'pages', '--help'], PA);
  assert(both.code === 0 && both.stdout === p.stdout, `--all-pages with an operation's --help prints its help; ${said(both)}`);
  assert(pageCalls(PAGES.since(m)).length === 0, 'help calls nothing');
  const readme = fs.readFileSync(README, 'utf8');
  assert(readme.includes('--all-pages') && readme.includes('--max-pages <n>'), 'the README names --all-pages and --max-pages <n>');
});

test('PG12: --max-pages 1 with a second page waiting exits 3 with nothing on stdout, and stderr counts "1 page", not "1 pages" (ADR 0129 Decision 7)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', '--max-pages', '1', 'graph', 'pages', '--plan', 'three'], PA);
  assert(r.code === 3 && r.stdout === '' && /--max-pages/.test(r.stderr), `exit 3, nothing on stdout, --max-pages on stderr; ${said(r)}`);
  assert(/\bread 1 page\b/.test(r.stderr) && !/\b1 pages\b/.test(r.stderr), `stderr says it read 1 page, in the singular; got ${show(r.stderr)}`);
  assert(pageCalls(PAGES.since(m)).length === 1, `one request, no second; got ${show(pageCalls(PAGES.since(m)))}`);
});

test('PG13: an instance lost partway through the loop, with page 2 sent and no answer, exits 3 with nothing on stdout; stderr says it couldn\'t reach the instance, then names page 2 and the 1 page read before it (ADR 0129 Decision 5)', async () => {
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'lose2'], agent(LOST, ADMIN));
  assert(r.code === 3 && r.stdout === '', `exit 3, nothing on stdout; ${said(r)}`);
  assert(/Couldn't reach/.test(r.stderr) && /page 2 of graph pages/.test(r.stderr) && /\b1 page was read before it and is not printed\b/.test(r.stderr),
    `stderr says the instance couldn't be reached, then names page 2 and the 1 page read before it; got ${show(r.stderr)}`);
  assert(same(pageCalls(LOST.requests()).map((c) => c.cursor), [null, 'c1']), `page 1, then page 2 sent with c1, which got no answer; got ${show(pageCalls(LOST.requests()))}`);
});

test('PG14: a page whose cursor is the empty string is the last: exit 0, pages 1, that page\'s data with its empty cursor, and no second request (ADR 0129 Decision 3)', async () => {
  const m = PAGES.mark();
  const r = await cli(['--all-pages', 'graph', 'pages', '--plan', 'empty'], PA);
  const j = json(r.stdout);
  assert(r.code === 0 && same(j, { success: true, pages: 1, data: [pageOf(1, null, 'empty', '')] }), `one page, its empty cursor kept as the instance gave it; ${said(r)}`);
  assert(same(pageCalls(PAGES.since(m)).map((c) => c.cursor), [null]), `one request, and no cursor sent after it; got ${show(pageCalls(PAGES.since(m)))}`);
});

// ── I: the key, the instance, and who the agent is there (AC4) ───────────────────────────────────────────────────

test('I1: `tapestry key new` makes a key only its user can read, prints its npub and hex but not the secret, and never overwrites one (AC4)', async () => {
  const home = newHome();
  const r = await cli(['key', 'new'], { home });
  const j = json(r.stdout);
  assert(r.code === 0 && j && j.file === path.join(home, 'key'), `key new writes <home>/key; ${said(r)}`);
  assert((fs.statSync(j.file).mode & 0o777) === 0o600, `the key file is 0600; got ${(fs.statSync(j.file).mode & 0o777).toString(8)}`);
  assert((fs.statSync(home).mode & 0o077) === 0, `the home is readable only by its user; got ${(fs.statSync(home).mode & 0o777).toString(8)}`);
  const nsec = fs.readFileSync(j.file, 'utf8').trim();
  const decoded = NT.nip19.decode(nsec);
  assert(decoded.type === 'nsec' && NT.getPublicKey(decoded.data) === j.pubkey && NT.nip19.npubEncode(j.pubkey) === j.npub, `the file holds the nsec of the npub and hex printed; got ${show(j)}`);
  assert(!r.stdout.includes(nsec) && !r.stdout.includes(Buffer.from(decoded.data).toString('hex')) && !r.stderr.includes(nsec), 'the secret is never printed');
  const again = await cli(['key', 'new'], { home });
  assert(again.code !== 0 && fs.readFileSync(j.file, 'utf8').trim() === nsec && again.stderr.includes(j.file), `a second key new refuses and leaves the key as it was; ${said(again)}`);
  const other = path.join(tmp('xcli-keyfile-'), 'chosen.key');
  const third = await cli(['key', 'new', '--file', other], { home });
  assert(third.code === 0 && fs.existsSync(other) && (fs.statSync(other).mode & 0o777) === 0o600 && json(third.stdout).file === other, `--file writes there, 0600; ${said(third)}`);
});

test('I2: `tapestry key show` names where the key comes from and its public key, never the secret (AC4)', async () => {
  const fromFile = await cli(['key', 'show'], A);
  const j = json(fromFile.stdout);
  assert(fromFile.code === 0 && j && j.npub === ADMIN.npub && j.pubkey === ADMIN.pubkey && String(j.source).includes(A.env.TAPESTRY_KEY_FILE), `from the key file; ${said(fromFile)}`);
  const fromEnv = await cli(['key', 'show'], { home: newHome(), env: { TAPESTRY_SECRET_KEY: STRANGER.nsec } });
  const k = json(fromEnv.stdout);
  assert(fromEnv.code === 0 && k && k.pubkey === STRANGER.pubkey && /TAPESTRY_SECRET_KEY/.test(String(k.source)), `from the environment; ${said(fromEnv)}`);
  const signer = fakeSigner(ADMIN);
  const fromSigner = await cli(['key', 'show'], { home: newHome(), env: { TAPESTRY_SIGNER: signer.command, TAPESTRY_PUBKEY: ADMIN.npub } });
  const s = json(fromSigner.stdout);
  assert(fromSigner.code === 0 && s && s.pubkey === ADMIN.pubkey && /signer/i.test(String(s.source)), `from a signer; ${said(fromSigner)}`);
  for (const r of [fromFile, fromEnv, fromSigner]) assert(!holdsSecret(r.stdout + r.stderr), 'key show never prints a secret');
});

test('I3: a key file other users can read is refused, naming `chmod 600`, and nothing is sent; the same file at 0600 works (AC4)', async () => {
  const f = keyFile(ADMIN, 0o644);
  const env = { TAPESTRY_INSTANCE: INST.url, TAPESTRY_KEY_FILE: f };
  const m = INST.mark();
  const r = await cli(['graph', 'echo-inputs', '--text', 'hi'], { home: newHome(), env });
  assert(r.code === 2 && r.stderr.includes('chmod 600') && r.stderr.includes(f), `refused with exit 2, naming chmod 600 and the file; ${said(r)}`);
  assert(INST.since(m).length === 0, `nothing may reach the instance; got ${show(INST.since(m).map((x) => x.path))}`);
  fs.chmodSync(f, 0o600);
  const ok = await cli(['graph', 'echo-inputs', '--text', 'hi'], { home: newHome(), env });
  assert(ok.code === 0, `the same file at 0600 works; ${said(ok)}`);
});

test('I4: a key in TAPESTRY_SECRET_KEY, as hex or nsec, works, and the CLI writes it nowhere (AC4)', async () => {
  for (const secret of [ADMIN.hex, ADMIN.nsec]) {
    const home = newHome();
    const r = await cli(['graph', 'echo-inputs', '--text', 'hi'], { home, env: { TAPESTRY_INSTANCE: INST.url, TAPESTRY_SECRET_KEY: secret } });
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.data.pubkey === ADMIN.pubkey, `${secret === ADMIN.hex ? 'hex' : 'nsec'}: runs as the admin; ${said(r)}`);
    const files = filesUnder(home);
    assert(files.length >= 1, `the CLI keeps its sign-in in the home; found ${show(files)}`);
    for (const p of files) assert(!holdsSecret(fs.readFileSync(p, 'utf8')), `${path.relative(home, p)} must not hold the secret`);
  }
});

test('I5: a signer of the agent\'s own signs the challenge: it gets the unsigned event on stdin, its stderr reaches the agent, and the CLI never holds the key (AC4)', async () => {
  const signer = fakeSigner(ADMIN);
  const home = newHome();
  const r = await cli(['graph', 'echo-inputs', '--text', 'signed-elsewhere'], { home, env: { TAPESTRY_INSTANCE: INST.url, TAPESTRY_SIGNER: signer.command, TAPESTRY_PUBKEY: ADMIN.npub } });
  const j = json(r.stdout);
  assert(r.code === 0 && j && j.data.pubkey === ADMIN.pubkey, `the call runs as the signer's key; ${said(r)}`);
  assert(r.stderr.includes('fake-signer: signing the sign-in challenge'), `the signer's stderr reaches the agent; got ${show(tail(r.stderr))}`);
  const given = json(fs.readFileSync(signer.seen, 'utf8').trim().split(NL)[0]);
  assert(given && given.kind === 22242 && given.pubkey === ADMIN.pubkey && given.content === 'Tapestry authentication'
    && Array.isArray(given.tags) && given.tags.length === 1 && given.tags[0][0] === 'challenge' && !given.sig,
    `the signer gets the unsigned sign-in event, one JSON line on stdin; got ${show(given)}`);
  for (const p of filesUnder(home)) assert(!holdsSecret(fs.readFileSync(p, 'utf8')), `${path.relative(home, p)} must not hold a secret`);
});

test('I6: a signer that returns the wrong event — another challenge, another key, or a bad signature — fails the sign-in, and that event is never sent (AC4)', async () => {
  const wrong = [['challenge', fakeSigner(ADMIN, { mangle: 'challenge' })], ['key', fakeSigner(STRANGER)], ['signature', fakeSigner(ADMIN, { mangle: 'signature' })]];
  for (const [what, signer] of wrong) {
    const m = INST.mark();
    const r = await cli(['graph', 'echo-inputs', '--text', 'hi'], { home: newHome(), env: { TAPESTRY_INSTANCE: INST.url, TAPESTRY_SIGNER: signer.command, TAPESTRY_PUBKEY: ADMIN.npub } });
    assert(r.code === 3, `${what}: the sign-in fails with exit 3; ${said(r)}`);
    assert(fs.existsSync(signer.seen), `${what}: the signer was asked`);
    assert(count(INST.since(m), '/api/auth/login-user') === 0, `${what}: the wrong event is never sent`);
  }
});

test('I7: two agents\' keys in one home never share a sign-in: each call runs as its own key, and each key signs in once (AC4)', async () => {
  const home = newHome();
  const as = (key) => ({ home, env: { TAPESTRY_INSTANCE: INST.url, TAPESTRY_SECRET_KEY: key.hex } });
  const m = INST.mark();
  for (const [key, role] of [[ADMIN, 'admin'], [OWNER, 'owner'], [ADMIN, 'admin'], [OWNER, 'owner']]) {
    const r = await cli(['graph', 'echo-inputs', '--text', role], as(key));
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.data.role === role && j.data.pubkey === key.pubkey, `the ${role}'s call runs as the ${role}; ${said(r)}`);
  }
  const signIns = INST.since(m).filter((x) => x.path === '/api/auth/verify-user').map((x) => x.body && x.body.pubkey);
  assert(signIns.length === 2 && signIns.includes(ADMIN.pubkey) && signIns.includes(OWNER.pubkey), `one sign-in per key; got ${show(signIns)}`);
});

test('I8: the instance comes from --instance, then TAPESTRY_INSTANCE, then `tapestry use`; one key stays signed in to two instances at once (AC4)', async () => {
  const home = newHome();
  const env = { TAPESTRY_KEY_FILE: keyFile(ADMIN) };
  const use = await cli(['use', INST2.url], { home, env });
  assert(use.code === 0 && json(use.stdout) && json(use.stdout).instance === INST2.url, `\`tapestry use\` sets the default; ${said(use)}`);
  const byConfig = await cli(['graph'], { home, env });
  assert(byConfig.code === 0 && byConfig.stdout.includes('added-later'), `with no flag or variable, the default is used; ${said(byConfig)}`);
  const byEnv = await cli(['graph'], { home, env: { ...env, TAPESTRY_INSTANCE: INST.url } });
  assert(byEnv.code === 0 && !byEnv.stdout.includes('added-later'), `TAPESTRY_INSTANCE beats the default; ${said(byEnv)}`);
  const byFlag = await cli(['--instance', INST2.url, 'graph'], { home, env: { ...env, TAPESTRY_INSTANCE: INST.url } });
  assert(byFlag.code === 0 && byFlag.stdout.includes('added-later'), `--instance beats TAPESTRY_INSTANCE; ${said(byFlag)}`);
  const m1 = INST.mark();
  const m2 = INST2.mark();
  for (const url of [INST.url, INST2.url, INST.url, INST2.url]) {
    const r = await cli(['--instance', url, 'graph', 'echo-inputs', '--text', 'both'], { home, env });
    assert(r.code === 0, `${url}: ${said(r)}`);
  }
  assert(count(INST.since(m1), '/api/auth/verify-user') === 0 && count(INST2.since(m2), '/api/auth/verify-user') === 0,
    'both sign-ins are kept: alternating between the instances signs in to neither again');
});

test('I9: everything the CLI keeps is readable only by the agent\'s user (AC4)', async () => {
  const home = A.home;
  const files = filesUnder(home);
  assert(files.length >= 1, `the admin agent's home must hold its sign-in by now; found ${show(files)}`);
  assert((fs.statSync(home).mode & 0o077) === 0, `the home is 0700; got ${(fs.statSync(home).mode & 0o777).toString(8)}`);
  for (const p of files) assert((fs.statSync(p).mode & 0o077) === 0, `${path.relative(home, p)} must be readable only by its user; got ${(fs.statSync(p).mode & 0o777).toString(8)}`);
});

test('I10: plain http to a host other than this machine is refused, as is a URL with a path, and nothing is sent (ADR 0006 Decision 4)', async () => {
  const a = { home: newHome(), env: { TAPESTRY_KEY_FILE: keyFile(ADMIN) } };
  const http1 = await cli(['--instance', 'http://example.com', 'graph'], a);
  assert(http1.code === 2 && /https/i.test(http1.stderr), `plain http to another host exits 2, asking for https; ${said(http1)}`);
  const m = INST.mark();
  const withPath = await cli(['--instance', `${INST.url}/api`, 'graph'], a);
  assert(withPath.code === 2, `a URL with a path exits 2; ${said(withPath)}`);
  assert(INST.since(m).length === 0, 'nothing is sent for a refused URL');
  const ok = await cli(['--instance', INST.url, 'graph'], a);
  assert(ok.code === 0, `http to 127.0.0.1 is allowed; ${said(ok)}`);
});

test('I11: `tapestry whoami` says owner, admin or neither; for neither it exits 1 and says the owner can make the key an admin (AC4)', async () => {
  for (const [agentOf, key, role] of [[OWN, OWNER, 'owner'], [A, ADMIN, 'admin']]) {
    const r = await cli(['whoami'], agentOf);
    const j = json(r.stdout);
    assert(r.code === 0 && j && j.role === role && j.npub === key.npub && j.pubkey === key.pubkey && j.instance === INST.url, `the ${role}: ${said(r)}`);
  }
  const n = await cli(['whoami'], STR);
  const j = json(n.stdout);
  assert(n.code === 1 && j && j.role === 'neither' && j.npub === STRANGER.npub, `neither: exit 1 with role neither; ${said(n)}`);
  assert(n.stderr.includes(STRANGER.npub) && n.stderr.includes(INST.url) && /admin/i.test(n.stderr), `stderr names the npub and the instance, and that the owner can make it an admin; got ${show(tail(n.stderr))}`);
});

test('I12: a key that signs in but isn\'t the owner or an admin is told so plainly on every operation command, exit 1, never an empty list (AC4)', async () => {
  const list = await cli([], STR);
  assert(list.code === 1 && list.stderr.includes(STRANGER.npub) && /admin/i.test(list.stderr), `\`tapestry\` says so, exit 1; ${said(list)}`);
  const call = await cli(['graph', 'echo-inputs', '--text', 'hi'], STR);
  const j = json(call.stdout);
  assert(call.code === 1 && call.stderr.includes(STRANGER.npub) && /admin/i.test(call.stderr), `an operation command says so, exit 1; ${said(call)}`);
  assert(!j || j.success === false, `stdout is the instance's refusal, if anything; got ${show(tail(call.stdout, 200))}`);
});

test('I13: with no key, an operation command says how to set one up and exits 2, sending nothing; with no instance it exits 2 too; help still works (AC4)', async () => {
  const home = newHome();
  const m = INST.mark();
  const r = await cli(['graph', 'echo-inputs', '--text', 'hi'], { home, env: { TAPESTRY_INSTANCE: INST.url } });
  assert(r.code === 2 && r.stderr.includes('key new') && r.stderr.includes('TAPESTRY_KEY_FILE'), `exit 2, naming \`tapestry key new\` and TAPESTRY_KEY_FILE; ${said(r)}`);
  assert(INST.since(m).length === 0, 'nothing is sent without a key');
  const noInstance = await cli(['graph'], { home: newHome(), env: { TAPESTRY_KEY_FILE: keyFile(ADMIN) } });
  assert(noInstance.code === 2 && /TAPESTRY_INSTANCE|tapestry use|--instance/.test(noInstance.stderr), `exit 2, saying how to name an instance; ${said(noInstance)}`);
  const help = await cli(['help'], { home: newHome() });
  assert(help.code === 0 && help.stdout.includes('key new') && help.stdout.includes('whoami'), `help works with nothing set up; ${said(help)}`);
});

test('I14: `tapestry login` signs in afresh and says the role; `tapestry logout` ends the sign-in on the instance and forgets it, so the next call signs in again (AC4)', async () => {
  const a = agent(INST, ADMIN);
  assert((await cli(['graph', 'echo-inputs', '--text', 'first'], a)).code === 0, 'the first call signs in');
  let m = INST.mark();
  const login = await cli(['login'], a);
  assert(login.code === 0 && json(login.stdout) && json(login.stdout).role === 'admin', `login says the role; ${said(login)}`);
  assert(count(INST.since(m), '/api/auth/verify-user') === 1 && count(INST.since(m), '/api/auth/login-user') === 1, 'login signs in afresh, though a sign-in was kept');
  m = INST.mark();
  const logout = await cli(['logout'], a);
  const out = INST.since(m).find((x) => x.path === '/api/auth/logout');
  assert(logout.code === 0 && out && /connect\.sid=/.test(out.headers.cookie || ''), `logout ends the sign-in on the instance, with its cookie; ${said(logout)}`);
  m = INST.mark();
  const next = await cli(['graph', 'echo-inputs', '--text', 'after-logout'], a);
  assert(next.code === 0 && count(INST.since(m), '/api/auth/verify-user') === 1, `the next call signs in again; ${said(next)}`);
});

test('I15: runs started at once by one agent all succeed, and what they keep stays usable (AC4)', async () => {
  const a = agent(INST, ADMIN);
  const runs = await Promise.all([1, 2, 3].map((i) => cli(['graph', 'echo-inputs', '--text', `parallel-${i}`], a)));
  for (const r of runs) assert(r.code === 0, `every parallel run succeeds; ${said(r)}`);
  const m = INST.mark();
  const later = await cli(['graph', 'echo-inputs', '--text', 'later'], a);
  assert(later.code === 0 && count(INST.since(m), '/api/auth/verify-user') === 0, `a later run reuses a kept sign-in; ${said(later)}`);
});

test('the client keeps a session cookie under either name, and prefers the host-only one', () => {
  const { sessionCookie } = require(path.join(CLI_DIR, 'src/instance.js'));
  const until = 'Wed, 01 Jan 2098 00:00:00 GMT';
  const plain = `connect.sid=s%3Aplain; Path=/; Expires=${until}; HttpOnly; SameSite=Lax`;
  const hostOnly = `__Host-connect.sid=s%3Ahost; Path=/; Expires=${until}; HttpOnly; Secure; SameSite=Lax`;
  const kept = (pair) => ({ cookie: pair, expires: Date.parse(until) });
  for (const [what, sent, want] of [
    ['the plain name', [plain], kept('connect.sid=s%3Aplain')],
    ['the host-only name', [hostOnly], kept('__Host-connect.sid=s%3Ahost')],
    ['both, the plain one first', [plain, hostOnly], kept('__Host-connect.sid=s%3Ahost')],
    ['both, the host-only one first', [hostOnly, plain], kept('__Host-connect.sid=s%3Ahost')],
    ['another cookie before it', ['theme=dark; Path=/', plain], kept('connect.sid=s%3Aplain')],
    ['no date', ['connect.sid=s%3Aplain; Path=/'], { cookie: 'connect.sid=s%3Aplain', expires: null }],
    ['other names alone', ['theme=dark', 'x-connect.sid=a', '__Secure-connect.sid=a', 'connect.sid2=a', '__host-connect.sid=a'], null],
    ['none', [], null],
    ['no list', undefined, null],
  ]) assert(show(sessionCookie(sent)) === show(want), `${what}: ${show(want)}; got ${show(sessionCookie(sent))}`);
});

test('I16: a signer runs in the CLI\'s own process group, so it keeps the terminal for a passphrase and Ctrl-C reaches it (review round 2)', async () => {
  const signer = fakeSigner(ADMIN);
  const r = await cli(['graph', 'echo-inputs', '--text', 'same-group'], { home: newHome(), env: { TAPESTRY_INSTANCE: INST.url, TAPESTRY_SIGNER: signer.command, TAPESTRY_PUBKEY: ADMIN.npub } });
  assert(r.code === 0, `the call through the signer succeeds; ${said(r)}`);
  assert(fs.existsSync(signer.pgid), 'the signer ran and recorded its process group');
  // The CLI ran in this process's group (spawned without detached), so a signer in the CLI's group is in this one.
  const mine = require('child_process').execSync(`ps -o pgid= -p ${process.pid}`).toString().trim();
  const its = fs.readFileSync(signer.pgid, 'utf8').trim();
  assert(its === mine, `the signer must share the CLI's process group (${mine}), not lead one of its own; it ran in ${its}`);
});

// ── SK: the skill (AC6) ───────────────────────────────────────────────────────────────────────────────────────────

function skill() {
  mustExist(SKILL, `${ADR} Decision 8`);
  const text = fs.readFileSync(SKILL, 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert(fm, 'the skill must open with YAML frontmatter between --- lines');
  return { text, front: yaml.load(fm[1]) || {}, body: text.slice(fm[0].length) };
}
function tables() {
  mustExist(COMMANDS, `${ADR} Decision 1`);
  const t = require(COMMANDS);
  assert(Array.isArray(t.COMMANDS) && Array.isArray(t.GLOBAL_FLAGS) && Array.isArray(t.ENV) && t.EXIT_CODES && typeof t.EXIT_CODES === 'object',
    'clients/cli/src/commands.js must export { COMMANDS: [{ words, flags? }], GLOBAL_FLAGS, ENV, EXIT_CODES }');
  return t;
}
/** The `tapestry …` commands the skill shows, from inline code and code blocks. */
function shownCommands(text) {
  const spans = [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
  const blocks = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].flatMap((m) => m[1].split(NL));
  return [...spans, ...blocks].map((s) => s.trim()).filter((s) => /^tapestry(\s|$)/.test(s));
}

test('SK1: the skill is a SKILL.md that Claude Code and OpenClaw load: name tapestry-operations, a description of when to use it, and OpenClaw\'s need of the `tapestry` command (AC6)', () => {
  const { front } = skill();
  assert(front.name === 'tapestry-operations', `name: tapestry-operations; got ${show(front.name)}`);
  assert(typeof front.description === 'string' && front.description.length >= 40 && /tapestry/i.test(front.description), `a description saying when to use it; got ${show(front.description)}`);
  const bins = front.metadata && front.metadata.openclaw && front.metadata.openclaw.requires && front.metadata.openclaw.requires.bins;
  assert(Array.isArray(bins) && bins.includes('tapestry'), `metadata.openclaw.requires.bins includes tapestry; got ${show(front.metadata)}`);
});

test('SK2: the skill covers what the story lists, in order for a cold start: whoami, then lifecycle status, then the listing (AC6)', () => {
  const { body } = skill();
  const topics = {
    'what the operations are for': [/concept graph/i, /nostr/i],
    'installing the CLI': [/npm ci/, /npm link/, /which -a tapestry/, /tapestry --version/],
    'its own key': [/tapestry key new/, /TAPESTRY_KEY_FILE/, /TAPESTRY_SECRET_KEY/, /TAPESTRY_SIGNER/, /TAPESTRY_HOME/],
    'being made an admin': [/owner/i, /admin/i, /manage-administrators/],
    'choosing the instance': [/tapestry use/, /--instance/, /TAPESTRY_INSTANCE/],
    'the cold start': [/tapestry whoami/, /tapestry lifecycle status/],
    'help': [/--help/],
    'answers, refusals and exit codes': [/exit/i, /refus/i],
    'what never to do': [/never/i, /owner['’]s key/i, /cypher/i],
    'the roles whoami names (review round 1)': [/`owner`/, /`admin`/, /`neither`/, /`local`/],
  };
  for (const [topic, res] of Object.entries(topics)) for (const re of res) assert(re.test(body), `the skill must cover ${topic}: missing ${re}`);
  const w = body.indexOf('tapestry whoami');
  const s = body.indexOf('tapestry lifecycle status');
  assert(w >= 0 && s > w, 'the cold start runs whoami before lifecycle status');
  // A failure may come after a write has half-run, so the skill mustn't tell the agent to resend it blindly (review round 1).
  const failedRow = body.split(NL).find((l) => /^\|\s*3\s*\|/.test(l));
  assert(failedRow && /write/i.test(failedRow), `the exit 3 row must say what to do about a write that failed; got ${show(failedRow)}`);
});

test('SK3: the skill and the CLI agree: every command, global flag, variable and exit code in the CLI\'s tables is in the skill, and the skill names none it lacks (AC6)', () => {
  const { body } = skill();
  const t = tables();
  const firstWords = new Set(t.COMMANDS.map((c) => c.words[0]));
  for (const c of t.COMMANDS) assert(body.includes(`tapestry ${c.words.join(' ')}`), `the skill must explain \`tapestry ${c.words.join(' ')}\``);
  for (const f of t.GLOBAL_FLAGS) assert(body.includes(f), `the skill must name the global flag ${f}`);
  // The paging flags (story graph-operations-first-slice #129, ADR 0129 Decision 1): --all-pages takes no value,
  // --max-pages takes one.
  const P = t.PAGING;
  assert(P && typeof P.all === 'string' && typeof P.max === 'string' && typeof P.maxValue === 'string', `clients/cli/src/commands.js must export PAGING { all, max, maxValue }; got ${show(P)}`);
  assert(body.includes(P.all), `the skill must name the paging flag ${P.all}`);
  assert(body.includes(`${P.max} <${P.maxValue}>`), `the skill must name the paging flag ${P.max} <${P.maxValue}>`);
  for (const v of t.ENV) assert(body.includes(v), `the skill must name ${v}`);
  // The skill may also name a setting of the instance that the CLI names in its messages and never reads (story 90,
  // ADR graph-operations-first-slice/0090 Decision 9: the table INSTANCE_SETTINGS).
  const settings = t.INSTANCE_SETTINGS || [];
  for (const v of new Set(body.match(/TAPESTRY_[A-Z_]+/g) || [])) assert(t.ENV.includes(v) || settings.includes(v), `the skill names ${v}, which the CLI doesn't read and the instance's settings table doesn't hold`);
  const known = new Set([...t.GLOBAL_FLAGS, P.all, P.max, ...t.COMMANDS.flatMap((c) => c.flags || []), '--help', '-h', '--version']);
  for (const line of shownCommands(body)) {
    const words = line.split(/\s+/).slice(1);
    let i = 0;
    // Before the command: a global flag and --max-pages each take a value, --all-pages none.
    for (;;) {
      if (words[i] === P.all) i += 1;
      else if (i < words.length && (t.GLOBAL_FLAGS.includes(words[i]) || words[i] === P.max)) i += 2;
      else break;
    }
    const first = words[i];
    const ok = first === undefined || firstWords.has(first) || /^<.*>$/.test(first) || known.has(first) || (first === 'lifecycle' && words[i + 1] === 'status');
    assert(ok, `the skill shows \`${line}\`, but ${show(first)} is neither a CLI command, <group>, nor lifecycle status`);
    for (const f of words.filter((x) => /^--?[a-z]/.test(x))) {
      const flag = f.split('=')[0];
      assert(known.has(flag) || first === undefined || /^<.*>$/.test(first) || first === 'lifecycle', `the skill shows the flag ${flag} in \`${line}\`, which the CLI doesn't take`);
    }
    // A CLI command is shown by all its words, and anything after them is a flag, a flag's value or a <placeholder>
    // (review round 1: `tapestry key rotate` must not pass for `tapestry key new`).
    if (firstWords.has(first)) {
      const rest = words.slice(i);
      const cmd = t.COMMANDS.find((c) => c.words.every((x, k) => rest[k] === x));
      assert(cmd, `the skill shows \`${line}\`, which is no CLI command: ${show(rest.slice(0, 2).join(' '))}`);
      const after = rest.slice(cmd.words.length);
      for (let k = 0; k < after.length; k++) {
        const x = after[k];
        if (/^--?[a-z]/.test(x)) { if (k + 1 < after.length && !/^-/.test(after[k + 1])) k++; continue; }
        assert(/^<[^>]+>$/.test(x), `the skill shows \`${line}\`, but ${show(x)} after \`tapestry ${cmd.words.join(' ')}\` is neither a flag nor a <placeholder>`);
      }
    }
  }
  // Every exit code the skill gives is one the CLI has (review round 1: an exit 4 must not pass).
  const given = new Set([
    ...[...body.matchAll(/^\|\s*(\d+)\s*\|/gm)].map((m) => m[1]),
    ...[...body.matchAll(/\bexit(?:s| code| status)?\s+(\d+)\b/gi)].map((m) => m[1]),
  ]);
  for (const code of given) assert(Object.prototype.hasOwnProperty.call(t.EXIT_CODES, code), `the skill gives exit ${code}, which the CLI doesn't have`);
  const want = { 0: 'answered', 1: 'refused', 2: 'usage', 3: 'failed' };
  assert(same(Object.fromEntries(Object.entries(t.EXIT_CODES).map(([k, v]) => [String(k), v])), Object.fromEntries(Object.entries(want).map(([k, v]) => [String(k), v]))),
    `the exit codes are the internal command's: ${show(want)}; got ${show(t.EXIT_CODES)}`);
  for (const [code, word] of Object.entries(want)) {
    assert(body.split(NL).some((l) => l.includes(code) && new RegExp(word, 'i').test(l)), `the skill must give exit ${code} as ${word}`);
  }
  // Since the amendment of 2026-12-11 to ADR graph-operations-foundation/0006, the skill names operations as
  // `<group> <name>`, and shows a command line for none but lifecycle status; --all-pages, which takes no value, is
  // stepped over like a flag with one.
  const shown = new RegExp(`^tapestry\\s+(?:${P.all}\\s+|--\\S+\\s+\\S+\\s+)*(graph|raw|rules|import|export|cache|lifecycle)\\s+([a-z][a-z0-9-]*)`, 'g');
  const named = shownCommands(body).flatMap((line) => [...line.matchAll(shown)].map((m) => `${m[1]} ${m[2]}`));
  for (const n of named) assert(n === 'lifecycle status', `the skill shows a command line for no operation but tapestry lifecycle status; it shows one for ${n}`);
  // Story graph-operations-first-slice #115 (ADR 0115 Decision 15): the skill gives the file form from the table.
  assert(t.FILE_FORM && typeof t.FILE_FORM.suffix === 'string' && typeof t.FILE_FORM.stdin === 'string', `clients/cli/src/commands.js must export FILE_FORM { suffix, stdin }; got ${show(t.FILE_FORM)}`);
  assert(body.includes(`${t.FILE_FORM.suffix} <path>`) && body.includes(`${t.FILE_FORM.suffix} ${t.FILE_FORM.stdin}`), `the skill must give the file form, ${t.FILE_FORM.suffix} <path> and ${t.FILE_FORM.suffix} ${t.FILE_FORM.stdin}`);
});

test('SK4: the CLI\'s help names every command in its table, and a word that is neither a command nor a group exits 2 (AC6)', async () => {
  const t = tables();
  const h = await cli(['help'], { home: newHome() });
  assert(h.code === 0, `help exits 0; ${said(h)}`);
  for (const c of t.COMMANDS) assert(h.stdout.includes(c.words.join(' ')), `help must name \`tapestry ${c.words.join(' ')}\`; got ${show(tail(h.stdout, 600))}`);
  // The "Before the command" line names every global flag (story 90, ADR graph-operations-first-slice/0090 Decision 11).
  const before = h.stdout.split(NL).find((l) => l.startsWith('Before the command:'));
  for (const f of t.GLOBAL_FLAGS) assert(before && before.includes(`${f} <`), `help's "Before the command" line must name ${f}; got ${show(before)}`);
  const u = await cli(['frobnicate'], A);
  assert(u.code === 2, `an unknown word exits 2; ${said(u)}`);
});

test('SK5: the README and the skill say how to give a value from a file and from standard input, the text rules, the size limit, and that a file in the CLI\'s home isn\'t sent; neither holds an @ form; the skill names graph batch and steps, which the catalog holds (story 115, AC15)', () => {
  mustExist(README, `${ADR} Decision 1`);
  const { body } = skill();
  const section = body.split('## Find and call an operation')[1].split(`${NL}## `)[0];
  for (const [name, text] of [['the README', fs.readFileSync(README, 'utf8')], ['the skill', body]]) {
    // \w before the suffix, so key new's own --file <path> doesn't count.
    for (const re of [/\w-file <path>/, /\w-file -(\s|`|$)/m]) assert(re.test(text), `${name} must give the form ${re}`);
    for (const re of [/UTF-8/, /byte order mark/i, /line ending/i, /16,777,216 bytes/]) assert(re.test(text), `${name} must give the text rules and the size limit: missing ${re}`);
    assert(/home/i.test(text) && /key file/i.test(text) && /isn't sent|never sent|sends neither/i.test(text), `${name} must say a file in the CLI's home, or its key file, isn't sent`);
    assert(!/(^|[\s`=])@[\w.\-]/m.test(text), `${name} must hold no @ form (ADR 0115, the owner's ruling)`);
  }
  assert(section.includes('`graph batch`') && section.includes('`steps`') && section.includes('-file'), `the skill's "Find and call an operation" must name \`graph batch\` and \`steps\` with the file form; got ${show(section.slice(-800))}`);
  const batch = require(path.join(ROOT, 'src/operations/catalog/graph/batch.js'));
  assert(batch.group === 'graph' && batch.name === 'batch' && batch.inputs && batch.inputs.steps, 'the real catalog has graph batch, and it declares steps');
});

test('SK6: the skill says an element made later under a narrower concept gets each broader concept\'s section with name and slug alone and fills it with graph update-node, and Change notes concept for multi-concept nodes', () => {
  const { body } = skill();
  const multi = body.split('## A node in more than one concept')[1].split(`${NL}## `)[0];
  const later = multi.split(/\n\s*\n/).map((p) => p.trim()).find((p) => /made later/.test(p));
  assert(later, `expected a paragraph about elements made later in "A node in more than one concept"; got ${show(multi)}`);
  assert(later.includes('`graph create-element`'), `made-later paragraph must name \`graph create-element\`; got ${show(later)}`);
  assert(later.includes('`graph update-node`') && later.includes('`concept`') && later.includes('`node`') && later.includes('`fields`'),
    `made-later paragraph must name \`graph update-node\`, \`node\`, \`concept\`, and \`fields\`; got ${show(later)}`);
  assert(later.includes('name and slug alone') && later.includes('`concepts`') && later.includes('`fits`'),
    `made-later paragraph must say it gets each broader section with name and slug alone and point to \`concepts\` / \`fits\`; got ${show(later)}`);
  assert(!later.includes("that concept's section only"), `made-later paragraph must no longer say "that concept's section only"; got ${show(later)}`);
  assert(!later.includes('`graph add-to-concept`'), `made-later paragraph must not tell callers to use \`graph add-to-concept\`; got ${show(later)}`);

  const change = body.split(`${NL}## Change${NL}`)[1].split(`${NL}## `)[0];
  const updateLine = change.split(NL).find((l) => l.includes('`graph update-node`'));
  assert(updateLine && /more than one concept/.test(updateLine) && updateLine.includes('`concept`'),
    `## Change's \`graph update-node\` bullet must say a node in more than one concept needs \`concept\`; got ${show(updateLine)}`);
});

test('SK7: the misfits step splits missing sections (graph add-to-concept) from present ones (graph update-node) and names already-element', () => {
  const { body } = skill();
  const multi = body.split('## A node in more than one concept')[1].split(`${NL}## `)[0];
  const step2 = multi.split(NL).find((l) => /^2\. /.test(l));
  assert(step2, `expected numbered step 2 in "A node in more than one concept"; got ${show(multi)}`);
  for (const token of ['`graph add-to-concept`', '`graph update-node`', '`already-element`', '`node`', '`concept`', '`fields`']) {
    assert(step2.includes(token), `step 2 must name ${token}; got ${show(step2)}`);
  }
  assert(/changed nothing/.test(step2), `step 2 must say \`graph add-to-concept\` changed nothing on \`already-element\`; got ${show(step2)}`);
  const example = multi.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p.includes('`pet dog`') && p.includes('`pet cat`'));
  assert(example && example.includes('`graph add-to-concept`') && example.includes('`graph update-node`'),
    `the pet dog / pet cat example must agree with both operations; got ${show(example)}`);
});

test('SK8: ## Answering has a single-line bullet naming `graph list-relationships` alone in backticks, `node`, and `leftOut`', () => {
  const { body } = skill();
  const answering = body.split(`${NL}## Answering${NL}`)[1].split(`${NL}## `)[0];
  const bullets = answering.split(NL).filter((l) => l.startsWith('- '));
  const relBullet = bullets.find((l) => l.includes('`graph list-relationships`'));
  assert(relBullet, `## Answering must have a bullet with \`graph list-relationships\` alone in backticks; got ${show(bullets)}`);
  assert(relBullet.includes('`node`') && relBullet.includes('`leftOut`') && /walk/i.test(relBullet) && /second link/i.test(relBullet),
    `the \`graph list-relationships\` bullet must name \`node\`, \`leftOut\`, and explain that a walk can miss a second link; got ${show(relBullet)}`);
});

// ── P: the package, the banner, the README and the image (ADR 0006 Decisions 1, 2, 9, 10) ────────────────────────

test('P1: clients/cli is its own package — tapestry-operations-cli, private, the tapestry bin, Node 20 or later, and only nostr-tools and ajv at the root\'s versions, with its own lockfile (ADR 0006 Decision 1)', () => {
  mustExist(PKG, `${ADR} Decision 1`);
  const pkg = JSON.parse(fs.readFileSync(PKG, 'utf8'));
  assert(pkg.name === 'tapestry-operations-cli' && pkg.private === true, `name and private; got ${show({ name: pkg.name, private: pkg.private })}`);
  assert(pkg.bin && String(pkg.bin.tapestry).replace(/^\.\//, '') === 'bin/tapestry.js', `bin.tapestry is bin/tapestry.js; got ${show(pkg.bin)}`);
  assert(pkg.engines && pkg.engines.node === '>=20', `engines.node >=20; got ${show(pkg.engines)}`);
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  const rootVersion = (n) => lock.packages[`node_modules/${n}`].version;
  assert(same(Object.keys(pkg.dependencies || {}).sort(), ['ajv', 'nostr-tools']), `only ajv and nostr-tools; got ${show(pkg.dependencies)}`);
  for (const n of ['ajv', 'nostr-tools']) assert(pkg.dependencies[n] === rootVersion(n), `${n} pinned exactly at the root's ${rootVersion(n)}; got ${show(pkg.dependencies[n])}`);
  mustExist(LOCK, `${ADR} Decision 1`);
});

test('P2: bin/tapestry.js has a node shebang and is executable (ADR 0006 Decision 1)', () => {
  needCli();
  assert(fs.readFileSync(BIN, 'utf8').split(NL)[0] === '#!/usr/bin/env node', 'the first line is #!/usr/bin/env node');
  assert((fs.statSync(BIN).mode & 0o111) !== 0, 'the file is executable');
});

test('P3: `tapestry --version` prints the banner with the package\'s version and /api/tapestry/, with no network and no key (ADR 0006 Decision 2)', async () => {
  mustExist(PKG, `${ADR} Decision 1`);
  const { version } = JSON.parse(fs.readFileSync(PKG, 'utf8'));
  const r = await cli(['--version'], { home: newHome() });
  assert(r.code === 0 && r.stdout.includes(`tapestry ${version}`) && r.stdout.includes('/api/tapestry/'), `the banner names the version and /api/tapestry/; ${said(r)}`);
});

test('P4: the CLI stays out of the instance: .dockerignore lists clients/, and nothing in src/ or bin/ loads it (ADR 0006 Decision 10)', () => {
  const lines = fs.readFileSync(DOCKERIGNORE, 'utf8').split(NL).map((l) => l.trim());
  assert(lines.includes('clients/'), '.dockerignore must list clients/');
  const files = [...filesUnder(path.join(ROOT, 'src')), ...filesUnder(path.join(ROOT, 'bin'))].filter((f) => f.endsWith('.js'));
  assert(files.length > 50, `src/ and bin/ were scanned; found ${files.length} files`);
  const loads = files.filter((f) => /require\([^)]*clients\//.test(fs.readFileSync(f, 'utf8')));
  assert(loads.length === 0, `the server must not load the client; found ${show(loads.map((f) => path.relative(ROOT, f)))}`);
});

test('P5: the README says how to install from a checkout, and to check for another `tapestry` first (ADR 0006 Decision 9)', () => {
  mustExist(README, `${ADR} Decision 1`);
  const text = fs.readFileSync(README, 'utf8');
  for (const re of [/npm ci/, /npm link/, /which -a tapestry/, /skill/i]) assert(re.test(text), `the README must cover ${re}`);
});

// ── A: only the sign-in and /api/tapestry/, nothing signed but the challenge (AC5) — over every request above ─────

test('A1: across this suite, the CLI reached instances only through the sign-in and /api/tapestry/, every time with its User-Agent (AC5)', () => {
  const all = [INST, INST2, PAGES, LOST].flatMap((i) => i.requests());
  assert(all.length >= 30, `the suite's calls must have reached the instances; got ${all.length} requests`);
  const allowed = (x) => (x.method === 'POST' && SIGN_IN.includes(x.path)) || x.path.startsWith('/api/tapestry/');
  const other = all.filter((x) => !allowed(x));
  assert(other.length === 0, `only the sign-in and /api/tapestry/; also reached ${show([...new Set(other.map((x) => `${x.method} ${x.path}`))])}`);
  const agents = [...new Set(all.map((x) => x.headers['user-agent']))];
  assert(agents.every((u) => /^tapestry-operations-cli\/\S+/.test(u || '')), `every request carries User-Agent tapestry-operations-cli/<version>; got ${show(agents)}`);
});

test('A2: the only signed events the CLI sent were sign-in events, and no request anywhere carried a secret key (AC5, AC1)', () => {
  const all = [INST, INST2, HTML, REDIRECT, TRAP, PAGES, LOST].flatMap((i) => i.requests());
  const withEvent = all.filter((x) => x.body && typeof x.body === 'object' && x.body.event);
  assert(withEvent.length >= 5, `the suite must have signed in several times; got ${withEvent.length}`);
  for (const x of withEvent) assert(x.path === '/api/auth/login-user' && x.body.event.kind === 22242, `a signed event went to ${x.method} ${x.path}, kind ${x.body.event.kind}`);
  const sigs = all.filter((x) => /"sig"\s*:/.test(JSON.stringify(x.body || {})) && x.path !== '/api/auth/login-user');
  assert(sigs.length === 0, `no other request carries a signature; found ${show(sigs.map((x) => x.path))}`);
  const leaked = all.filter((x) => holdsSecret(JSON.stringify(x)));
  assert(leaked.length === 0, `no request may carry a secret key; found ${show(leaked.map((x) => `${x.method} ${x.path}`))}`);
});

test('A3: the CLI\'s code opens no relay connection: no WebSocket, relay, pool or NIP-46 module (AC5)', () => {
  const files = [...filesUnder(path.join(CLI_DIR, 'src')), ...filesUnder(path.join(CLI_DIR, 'bin'))].filter((f) => f.endsWith('.js'));
  assert(files.length >= 3, `clients/cli/src and bin must hold the CLI; found ${files.length} files`);
  const re = /require\(\s*['"](ws|websocket|websocket-polyfill)['"]\s*\)|nostr-tools\/(relay|pool|nip46|abstract-relay|abstract-pool)|\bWebSocket\b/;
  const opening = files.filter((f) => re.test(fs.readFileSync(f, 'utf8')));
  assert(opening.length === 0, `the CLI never talks to a relay; found ${show(opening.map((f) => path.relative(ROOT, f)))}`);
});

// ── Runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  console.log(`${NL}=== external-cli ===`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  try {
    try {
      await setup();
    } catch (err) {
      console.log(`  FAIL  setup: ${err.message}`);
      return { pass: 0, fail: tests.length, failures: tests.map(([name]) => ({ name, message: `setup failed: ${err.message}` })), skipped: 0 };
    }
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
  } finally {
    for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } }
    for (const t of temps) { try { fs.rmSync(t, { recursive: true, force: true }); } catch { /* best effort */ } }
  }
  console.log(`${NL}external-cli: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
