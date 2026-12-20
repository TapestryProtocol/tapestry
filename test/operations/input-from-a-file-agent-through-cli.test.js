'use strict';
/**
 * An input's value from a file or standard input, in both commands; run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0115-cli-input-from-a-file.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.test-plan.md
 *   Model: test/operations/named-profiles-agent-through-cli.test.js (story 90)
 *
 * Stack-free. The external CLI is clients/cli/bin/tapestry.js, run as a child with PATH, a temporary HOME, a
 * TAPESTRY_HOME, an admin's key file made here and TAPESTRY_INSTANCE: no TAPESTRY_* variable of this process reaches
 * it. Each case sets the child's working folder and its standard input: a pipe written to and closed, a pipe never
 * closed, a file, or none. The instance is test/helpers/externalCliServer.js, as a child, over a fixture catalog of
 * four operations written here: graph echo-read (GET) and graph echo-write (POST), each declaring text, count, flag
 * and tags and answering the inputs it got (echo-read also declares an input named file); graph take-file, a write
 * whose body is a file, with one input, note; and graph no-inputs. What the CLI sent is read from the helper's record.
 * The command inside the instance is src/operations/cli.js's main, in this process, over the same catalog.
 *
 *   FV1   a write's value from a file is sent as the same text typed: the same body, typed the same way      [AC1]
 *   FV2   a read's value from a file goes in the query as the same text typed                               [AC1]
 *   FV3   paths: relative to the working folder, absolute, with a space, with =, a process substitution     [AC1]
 *   FV4   standard input with -, ./- for a file named -, and no wait on standard input without a file form   [AC2]
 *   FV5   typed values go as today, whatever their first character                                          [AC3]
 *   FV6   the text of a file: line endings, a byte order mark, an empty file, text beyond ASCII             [AC4]
 *   FV7   bytes that aren't UTF-8 are a usage error                                                         [AC4]
 *   FV8   the text of a file is never read again as a flag or a path                                        [AC4]
 *   FV9   a file that can't be read: missing, no permission, a folder, too large, no path; the cap          [AC5]
 *   FV10  standard input is read once                                                                       [AC6]
 *   FV11  - with a terminal on standard input                                                               [AC6]
 *   FV12  a repeated file form makes a list in the order typed                                              [AC7]
 *   FV13  one input given both ways is refused; two inputs may each be given either way                     [AC7]
 *   FV14  an operation whose body is a file keeps standard input for it                                     [AC8]
 *   FV15  the CLI's own files are never sent                                                                [AC9]
 *   FV16  a file form on an input the operation doesn't declare is sent as typed, and no file is read       [AC10]
 *   FV17  the CLI's own commands and global flags are unchanged, and --help reads nothing                   [AC11]
 *   FV18  a read's value too long for its address exits 3 and says so                                      [AC13]
 *   FV19  the help line, in both commands, and the operations page                                          [AC15]
 *   FV20  nothing else changes: this story's commits, INPUT_NAME_RE, the catalog's input names, today's requests [AC16]
 *
 * Review round 1 (engineering-team/reviews/graph-operations-first-slice/115-cli-input-from-a-file.md):
 *   FV22  standard input redirected from the key file or a file in the home is refused             [AC9, finding 1]
 *   FV23  a file under a linked folder in the home is refused, by either of its names               [AC9, finding 2]
 *   FV24  /dev/stdin and /dev/fd/0 are standard input, under the rules for -                       [AC6, AC8, finding 3]
 *   FV25  every key file the CLI is given is refused, whether or not the run signs with it         [AC9, finding 4]
 *   FV26  a body too large for the instance (413), and the read's message held to a read          [AC13, findings 5, 9]
 *   FV27  hard links to the home's files, at the top and in a folder, are refused                   [AC9, finding 6]
 *   FV28  the external CLI touches standard input only when a file form reads it                    [AC2, finding 7]
 *
 * Review round 2 (the same file):
 *   FV23, FV25, FV26 and FV27 gain rows for R2-5: a home given through a link, a key file named relative to the home, a
 *   body with characters of more than one byte, and a link in the home to a file outside it.
 *   FV29  the key files are listed only when a file form is read                                    [AC2, AC9, R2-1]
 *   FV30  the home is walked once in a call, however many files it reads                            [AC9, R2-2]
 *   FV31  a link to /dev/stdin, a link to it, a link to /dev/fd/0, and a FIFO on standard input named by its path,
 *         are standard input, on Linux too, where standard input from a spawn is a socket        [AC6, AC8, R2-3]
 *   FV32  the home typed in other capitals, where the file system ignores letter case              [AC9, R2-4]
 */

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { Readable, PassThrough } = require('stream');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an input\'s value from a file or standard input');

const CLI_DIR = path.join(ROOT, 'clients/cli');
const BIN = path.join(CLI_DIR, 'bin/tapestry.js');
const EXT_MAIN = path.join(CLI_DIR, 'src/main.js');
const INTERNAL_CLI = path.join(ROOT, 'src/operations/cli.js');
const DECLARATION = path.join(ROOT, 'src/operations/declaration.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));
const CAP = 16777216;
// The commit this story's branch started from.
const BRANCH_BASE = 'e60151e6c63be4917feef7d4a270191569854677';
const ECHO_WRITE = '/api/tapestry/graph/echo-write';
const ECHO_READ = '/api/tapestry/graph/echo-read';
const TAKE_FILE = '/api/tapestry/graph/take-file';
const FILE_LINE_RE = /--<input>-file <path>, or --<input>-file - for standard input/;

// ── Keys ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  return { hex: Buffer.from(sk).toString('hex'), nsec: NT.nip19.nsecEncode(sk), pubkey, npub: NT.nip19.npubEncode(pubkey) };
}
const OWNER = makeKey();
const ADMIN = makeKey();

// ── The fixture catalog ───────────────────────────────────────────────────────────────────────────────────────────

const INPUTS = {
  text: { schema: { type: 'string' }, required: false, description: 'Some text' },
  count: { schema: { type: 'integer' }, required: false, description: 'A whole number' },
  flag: { schema: { type: 'boolean' }, required: false, description: 'A switch' },
  tags: { schema: { type: 'array', items: { type: 'string' } }, required: false, description: 'Some words' },
};
const BASE = {
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'A test operation',
  description: 'Made by the suite of story 115.',
  inputs: {},
  result: { description: 'Anything', schema: { type: 'object' } },
  refusals: [],
};
function declSource(fields, run) {
  const body = Object.entries(fields).map(([k, v]) => `  ${show(k)}: ${show(v)},`).join(NL);
  return `'use strict';${NL}module.exports = {${NL}${body}${NL}  ${run}${NL}};${NL}`;
}
const FIXTURE = {
  'graph/echo-read.js': declSource({ ...BASE, group: 'graph', name: 'echo-read', summary: 'Answer the inputs it got, as a read',
    inputs: { ...INPUTS, file: { schema: { type: 'string' }, required: false, description: 'An input whose name is file' } } },
  'async run(inputs) { return { inputs }; }'),
  'graph/echo-write.js': declSource({ ...BASE, group: 'graph', name: 'echo-write', kind: 'write', summary: 'Answer the inputs it got, as a write', inputs: INPUTS },
    'async run(inputs) { return { inputs }; }'),
  'graph/take-file.js': declSource({ ...BASE, group: 'graph', name: 'take-file', kind: 'write', summary: 'Take a file as its body, and a note',
    inputs: { note: { schema: { type: 'string' }, required: false, description: 'A note' } },
    body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 1048576 } } },
  'async run(inputs, context) { const parts = []; if (context.body) for await (const c of context.body) parts.push(c); return { note: inputs.note, file: Buffer.concat(parts).toString("utf8") }; }'),
  'graph/no-inputs.js': declSource({ ...BASE, group: 'graph', name: 'no-inputs', summary: 'Take nothing' }, 'async run() { return { ok: true }; }'),
};

// ── The instance, the agent and the CLI ───────────────────────────────────────────────────────────────────────────

const children = [];
let INST = null;
let CATALOG_DIR = null;
let AGENT = null;
let BASE_HOME = null;

function startInstance() {
  const dir = tmp('fv-inst-');
  CATALOG_DIR = path.join(dir, 'catalog');
  for (const [rel, text] of Object.entries(FIXTURE)) {
    fs.mkdirSync(path.dirname(path.join(CATALOG_DIR, rel)), { recursive: true });
    fs.writeFileSync(path.join(CATALOG_DIR, rel), text);
  }
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: CATALOG_DIR, recordFile }));
  const env = S.childEnv(dir);
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [ADMIN.pubkey] }));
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
      resolve({ url: `http://127.0.0.1:${ports.port}`, record, mark: () => record().length, since: (n) => record().slice(n) });
    });
    proc.stderr.on('data', (d) => { err += d; if (err.length > 65536) err = err.slice(-65536); });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

async function ready() {
  if (INST) return;
  INST = await startInstance();
  const keyDir = tmp('fv-key-');
  const keyFile = path.join(keyDir, 'agent.key');
  fs.writeFileSync(keyFile, `${ADMIN.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const parent = tmp('fv-agent-');
  AGENT = { home: path.join(parent, 'tapestry-home'), parent, keyFile, env: { TAPESTRY_INSTANCE: INST.url, TAPESTRY_KEY_FILE: keyFile } };
  BASE_HOME = tmp('fv-base-');
  // Sign in once, so every case after finds the home and its sessions.json in place.
  const r = await cli(['whoami']);
  assert(r.code === 0, `the agent signs in; ${said(r)}`);
}

/**
 * Run the CLI as a child. stdin: undefined (none: /dev/null), { text } (a pipe written and closed), { open: true } (a
 * pipe never closed), { file } (the file itself) or { fd } (a descriptor the caller opened and closes).
 */
function cli(args, { cwd, stdin, home, env, timeoutMs = 30000 } = {}) {
  const childEnv = { PATH: process.env.PATH, HOME: BASE_HOME || tmp('fv-base-'), TAPESTRY_HOME: home || AGENT.home, ...(env || AGENT.env) };
  for (const k of Object.keys(childEnv)) if (childEnv[k] === undefined) delete childEnv[k];
  let fd = null;
  let stdio0 = 'ignore';
  if (stdin && stdin.file) { fd = fs.openSync(stdin.file, 'r'); stdio0 = fd; } else if (stdin && stdin.fd !== undefined) stdio0 = stdin.fd; else if (stdin) stdio0 = 'pipe';
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, [BIN, ...args], { cwd: cwd || BASE_HOME, env: childEnv, stdio: [stdio0, 'pipe', 'pipe'] });
    if (fd !== null) fs.closeSync(fd);
    if (child.stdin) {
      child.stdin.on('error', () => {});
      if (stdin.text !== undefined) child.stdin.end(stdin.text);
    }
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('exit', () => { if (child.stdin) child.stdin.destroy(); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr, timedOut, ms: Date.now() - started }); });
  });
}

/** Standard input for the command inside the instance: text, a terminal, or none. */
const piped = (text) => Readable.from([Buffer.from(text)]);
function terminal() { const s = new PassThrough(); s.isTTY = true; return s; }

/** The command inside the instance, in this process, over the fixture catalog, from the folder given. */
async function internal(argv, { cwd, stdin } = {}) {
  await ready();
  const { main } = require(INTERNAL_CLI);
  const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  const ensure = reader.ensure;
  reader.ensure = async () => {};
  const back = process.cwd();
  let stdout = '', stderr = '';
  try {
    if (cwd) process.chdir(cwd);
    const io = { stdin: stdin === undefined ? Readable.from([]) : stdin, stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } };
    const code = await main(argv, io, { dir: CATALOG_DIR });
    return { code, stdout, stderr };
  } finally {
    process.chdir(back);
    reader.ensure = ensure;
  }
}

const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}${r.timedOut ? ' (timed out)' : ''}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-400))}`;
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
/** A folder of the case's own, as the CLI sees it (its real path), with the files given. */
function work(files = {}) {
  const d = fs.realpathSync(tmp('fv-work-'));
  for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(d, name), bytes);
  return d;
}
const callsTo = (reqs, p) => reqs.filter((x) => x.path === p);
const lastCall = (reqs, p) => callsTo(reqs, p).pop();
const queryOf = (call) => new URL(call.url, 'http://x').searchParams;
const holds = (reqs, text) => reqs.some((x) => JSON.stringify(x).includes(text));
const dataOf = (r) => { const j = json(r.stdout); return j && j.data; };
const isRoot = () => typeof process.getuid === 'function' && process.getuid() === 0;

/** Run the external CLI and return { r, reqs }: the run and the requests the instance recorded during it. */
async function ext(args, opts) {
  await ready();
  const m = INST.mark();
  const r = await cli(args, opts);
  return { r, reqs: INST.since(m) };
}
/** A usage error that sent nothing to the route: exit 2, stdout empty. */
function usageAt(x, route, why) {
  assert(x.r.code === 2 && x.r.stdout === '', `${why}: exit 2 and stdout empty; ${said(x.r)}`);
  assert(callsTo(x.reqs, route).length === 0, `${why}: nothing reaches ${route}; got ${show(x.reqs.map((q) => `${q.method} ${q.path}`))}`);
}

// ── FV1–FV3: a value from a file (AC1) ────────────────────────────────────────────────────────────────────────────

test('FV1 [AC1]: a write\'s values from files are sent as the same text typed: the same body, key for key and type for type, the same method, route and content type, and no key ending in -file; --text-file=<path> too; the same inputs through the command inside', async () => {
  const d = work({ 'value.txt': `hello${NL}`, 'count.txt': `7${NL}`, 'flag.txt': `true${NL}` });
  const typed = await ext(['graph', 'echo-write', '--text', 'hello', '--count', '7', '--flag', 'true'], { cwd: d });
  assert(typed.r.code === 0, `the typed call answers; ${said(typed.r)}`);
  const t = lastCall(typed.reqs, ECHO_WRITE);
  for (const form of [['--text-file', 'value.txt'], ['--text-file=value.txt']]) {
    const f = await ext(['graph', 'echo-write', ...form, '--count-file', 'count.txt', '--flag-file', 'flag.txt'], { cwd: d });
    assert(f.r.code === 0, `${form.join(' ')}: the call answers; ${said(f.r)}`);
    const c = lastCall(f.reqs, ECHO_WRITE);
    assert(c && same(c.body, t.body) && c.body.count === 7 && c.body.flag === true && c.body.text === 'hello',
      `${form.join(' ')}: the body is the typed call's, count a number and flag a boolean; typed ${show(t.body)}, from files ${show(c && c.body)}`);
    assert(c.method === t.method && c.path === t.path && c.headers['content-type'] === t.headers['content-type'], `the same method, route and content type; got ${show([c.method, c.path, c.headers['content-type']])}`);
    assert(!Object.keys(c.body).some((k) => k.endsWith('-file')), `no key ends in -file; got ${show(Object.keys(c.body))}`);
    assert(same(dataOf(f.r).inputs, dataOf(typed.r).inputs), `the operation got the same inputs; got ${show(dataOf(f.r))}`);
  }
  const inside = await internal(['graph', 'echo-write', '--text-file', 'value.txt', '--count-file', 'count.txt', '--flag-file', 'flag.txt'], { cwd: d });
  assert(inside.code === 0 && same(dataOf(inside).inputs, dataOf(typed.r).inputs), `the command inside gives the operation the same inputs; ${said(inside)}`);
});

test('FV2 [AC1]: a read\'s values from files go in the query as the same text typed, with no key ending in -file', async () => {
  const d = work({ 'value.txt': `hello${NL}`, 'count.txt': `7${NL}` });
  const typed = await ext(['graph', 'echo-read', '--text', 'hello', '--count', '7'], { cwd: d });
  const f = await ext(['graph', 'echo-read', '--text-file', 'value.txt', '--count-file', 'count.txt'], { cwd: d });
  assert(typed.r.code === 0 && f.r.code === 0, `both answer; typed ${said(typed.r)}; from files ${said(f.r)}`);
  const a = lastCall(typed.reqs, ECHO_READ);
  const b = lastCall(f.reqs, ECHO_READ);
  assert(b && b.method === 'GET' && b.url === a.url, `the same address; typed ${show(a.url)}, from files ${show(b && b.url)}`);
  assert(![...queryOf(b).keys()].some((k) => k.endsWith('-file')), `no key ends in -file; got ${show(b.url)}`);
});

test('FV3 [AC1]: a relative path is read from the working folder; an absolute path, a path with a space, and a path with = after --text-file= work; a process substitution is read', async () => {
  const d1 = work({ 'value.txt': `one${NL}`, 'my value.txt': `spaced${NL}`, 'a=b.txt': `equals${NL}` });
  const d2 = work({ 'value.txt': `two${NL}` });
  const textOf = async (args, cwd) => { const x = await ext(['graph', 'echo-write', ...args], { cwd }); assert(x.r.code === 0, `${args.join(' ')}: ${said(x.r)}`); return lastCall(x.reqs, ECHO_WRITE).body.text; };
  assert((await textOf(['--text-file', 'value.txt'], d1)) === 'one', 'a relative path is read from the first folder');
  assert((await textOf(['--text-file', 'value.txt'], d2)) === 'two', 'and from the second folder, that folder\'s file');
  assert((await textOf(['--text-file', path.join(d1, 'value.txt')], d2)) === 'one', 'an absolute path works from any folder');
  assert((await textOf(['--text-file', 'my value.txt'], d1)) === 'spaced', 'a path with a space works');
  assert((await textOf(['--text-file=a=b.txt'], d1)) === 'equals', 'a path with = works after --text-file=, which splits at the first = only');
  const bash = spawnSync('bash', ['-c', 'echo ok'], { encoding: 'utf8' });
  if (bash.status !== 0 || !fs.existsSync('/dev/fd')) { console.log('        note: no bash or /dev/fd here, so the process substitution row is skipped'); return; }
  await ready();
  const m = INST.mark();
  const sub = spawnSync('bash', ['-c', `"${process.execPath}" "${BIN}" graph echo-write --text-file <(printf hello)`], {
    cwd: d1, encoding: 'utf8', env: { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: AGENT.home, ...AGENT.env }, timeout: 30000,
  });
  const c = lastCall(INST.since(m), ECHO_WRITE);
  assert(sub.status === 0 && c && c.body.text === 'hello', `--text-file <(printf hello) is read; exit ${sub.status}; stderr ${show(String(sub.stderr).slice(-300))}; body ${show(c && c.body)}`);
});

// ── FV4: standard input (AC2) ─────────────────────────────────────────────────────────────────────────────────────

test('FV4 [AC2]: --text-file - sends standard input, on a write and a read; ./- reads a file named - and leaves the pipe unread; a call with no file form never waits on standard input', async () => {
  const d = work({ '-': `dash file${NL}` });
  const w = await ext(['graph', 'echo-write', '--text-file', '-'], { cwd: d, stdin: { text: `hello${NL}` } });
  assert(w.r.code === 0 && lastCall(w.reqs, ECHO_WRITE).body.text === 'hello', `the write sends the piped text; ${said(w.r)}`);
  const r = await ext(['graph', 'echo-read', '--text-file', '-'], { cwd: d, stdin: { text: `hello${NL}` } });
  assert(r.r.code === 0 && queryOf(lastCall(r.reqs, ECHO_READ)).get('text') === 'hello', `the read sends the piped text; ${said(r.r)}`);
  const dot = await ext(['graph', 'echo-write', '--text-file', './-'], { cwd: d, stdin: { open: true }, timeoutMs: 15000 });
  assert(dot.r.code === 0 && !dot.r.timedOut && lastCall(dot.reqs, ECHO_WRITE).body.text === 'dash file', `./- reads the file named -, not the pipe; ${said(dot.r)}`);
  const none = await ext(['graph', 'echo-write', '--text', 'plain'], { cwd: d, stdin: { open: true }, timeoutMs: 15000 });
  assert(none.r.code === 0 && !none.r.timedOut, `with no file form, the CLI doesn't wait on an open pipe; ${said(none.r)}`);
  const inside = await internal(['graph', 'echo-write', '--text-file', '-'], { cwd: d, stdin: piped(`hello${NL}`) });
  assert(inside.code === 0 && dataOf(inside).inputs.text === 'hello', `the command inside reads standard input the same way; ${said(inside)}`);
});

// ── FV5: typed values (AC3) ───────────────────────────────────────────────────────────────────────────────────────

// What the CLI answered before this story for each typed value: the value, sent as text.
const FROZEN_TYPED = {
  '@home': '{\n  "success": true,\n  "data": {\n    "inputs": {\n      "text": "@home"\n    }\n  }\n}\n',
  '@-': '{\n  "success": true,\n  "data": {\n    "inputs": {\n      "text": "@-"\n    }\n  }\n}\n',
  '@@x': '{\n  "success": true,\n  "data": {\n    "inputs": {\n      "text": "@@x"\n    }\n  }\n}\n',
  '-': '{\n  "success": true,\n  "data": {\n    "inputs": {\n      "text": "-"\n    }\n  }\n}\n',
  'value.txt': '{\n  "success": true,\n  "data": {\n    "inputs": {\n      "text": "value.txt"\n    }\n  }\n}\n',
};

test('FV5 [AC3]: a typed value goes as it went before, whatever its first character: @home, @-, @@x, - and value.txt are text, and no file or standard input is read', async () => {
  const d = work({ home: 'marker-home-4a1', x: 'marker-x-9c2', 'value.txt': 'marker-value-7e3' });
  for (const [value, frozen] of Object.entries(FROZEN_TYPED)) {
    const x = await ext(['graph', 'echo-write', '--text', value], { cwd: d, stdin: { text: 'marker-stdin-5d8' }, timeoutMs: 15000 });
    assert(x.r.code === 0 && x.r.stdout === frozen, `--text ${value}: the answer it gave before; ${said(x.r)}`);
    assert(lastCall(x.reqs, ECHO_WRITE).body.text === value, `--text ${value} is sent as typed; got ${show(lastCall(x.reqs, ECHO_WRITE).body)}`);
    for (const marker of ['marker-home-4a1', 'marker-x-9c2', 'marker-value-7e3', 'marker-stdin-5d8']) assert(!holds(x.reqs, marker), `--text ${value}: no request holds ${marker}`);
  }
  const read = await ext(['graph', 'echo-read', '--text', '@home'], { cwd: d });
  assert(read.r.code === 0 && queryOf(lastCall(read.reqs, ECHO_READ)).get('text') === '@home', `a read sends @home as text; ${said(read.r)}`);
});

// ── FV6–FV8: the text of a file (AC4) ─────────────────────────────────────────────────────────────────────────────

const TEXT_ROWS = [
  ['a line feed at the end', Buffer.from(`Rover${NL}`), 'Rover'],
  ['a CR LF at the end', Buffer.from('Rover\r\n'), 'Rover'],
  ['a blank line at the end', Buffer.from(`Rover${NL}${NL}`), `Rover${NL}`],
  ['no line ending', Buffer.from('Rover'), 'Rover'],
  ['spaces at both ends', Buffer.from(` Rover ${NL}`), ' Rover '],
  ['a byte order mark', Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('{"a":1}')]), '{"a":1}'],
  ['an empty file', Buffer.alloc(0), ''],
  ['one line feed', Buffer.from(NL), ''],
  ['one CR LF', Buffer.from('\r\n'), ''],
  ['two CR LFs', Buffer.from('a\r\n\r\n'), 'a\r\n'],
  ['text beyond ASCII', Buffer.from(`é 日本 \u{1F415}${NL}`), 'é 日本 \u{1F415}'],
];

test('FV6 [AC4]: the bytes are UTF-8; one line ending at the end is dropped and nothing else; a byte order mark is dropped; an empty file is the empty text', async () => {
  const d = work();
  for (const [why, bytes, want] of TEXT_ROWS) {
    fs.writeFileSync(path.join(d, 'v.txt'), bytes);
    const x = await ext(['graph', 'echo-write', '--text-file', 'v.txt'], { cwd: d });
    const got = lastCall(x.reqs, ECHO_WRITE);
    assert(x.r.code === 0 && got && got.body.text === want, `${why}: sends ${show(want)}; got ${show(got && got.body)}; ${said(x.r)}`);
  }
});

test('FV7 [AC4]: a file holding bytes that aren\'t UTF-8 is a usage error saying so, and nothing reaches the route', async () => {
  const d = work({ 'bad.bin': Buffer.from([0x61, 0xff, 0x62]) });
  const x = await ext(['graph', 'echo-write', '--text-file', 'bad.bin'], { cwd: d });
  usageAt(x, ECHO_WRITE, 'bytes that aren\'t UTF-8');
  assert(x.r.stderr.includes(`--text-file bad.bin: ${path.join(d, 'bad.bin')} isn't UTF-8 text.`), `stderr says the file isn't UTF-8 text; ${said(x.r)}`);
});

test('FV8 [AC4]: the text of a file is a value and nothing else: --count 9 in a file is text, and a path in a file is not read', async () => {
  const d = work({ 'flags.txt': `--count 9${NL}`, 'second.txt': 'marker-second-2b6' });
  fs.writeFileSync(path.join(d, 'pointer.txt'), path.join(d, 'second.txt'));
  const a = await ext(['graph', 'echo-write', '--text-file', 'flags.txt'], { cwd: d });
  const body = lastCall(a.reqs, ECHO_WRITE).body;
  assert(a.r.code === 0 && body.text === '--count 9' && !('count' in body), `the text is sent as text, and count is absent; got ${show(body)}`);
  const b = await ext(['graph', 'echo-write', '--text-file', 'pointer.txt'], { cwd: d });
  assert(b.r.code === 0 && lastCall(b.reqs, ECHO_WRITE).body.text === path.join(d, 'second.txt'), `the path is sent as text; ${said(b.r)}`);
  assert(!holds(b.reqs, 'marker-second-2b6'), 'the second file is never read');
});

// ── FV9: a file that can't be read (AC5) ──────────────────────────────────────────────────────────────────────────

let BIG = null;
/** The two 16 MiB files, written once: one at the cap and one a byte past it. */
function bigFiles() {
  if (BIG) return BIG;
  const d = work();
  const at = path.join(d, 'at-cap.txt');
  const over = path.join(d, 'over-cap.txt');
  fs.writeFileSync(at, Buffer.alloc(CAP, 0x61));
  fs.writeFileSync(over, Buffer.alloc(CAP + 1, 0x61));
  BIG = { d, at, over };
  return BIG;
}
const noFileText = (r) => !r.stderr.includes('aaaaaaaaaaaaaaaa') && !r.stderr.includes('marker-');

test('FV9 [AC5]: a missing file, one the user may not read, a folder, one past 16,777,216 bytes, and no path are each a usage error naming the flag, the path and the reason; nothing reaches the route; a file at the cap is read', async () => {
  const d = work({ 'locked.txt': 'marker-locked-1f4' });
  fs.mkdirSync(path.join(d, 'folder'));
  const missing = await ext(['graph', 'echo-write', '--text-file', 'missing.txt'], { cwd: d });
  usageAt(missing, ECHO_WRITE, 'a missing file');
  assert(missing.r.stderr.includes(`--text-file missing.txt: can't read ${path.join(d, 'missing.txt')} (no such file).`), `names the flag, the path and no such file; ${said(missing.r)}`);
  assert(/Run `tapestry graph echo-write --help` for its inputs\./.test(missing.r.stderr), `ends with the help line every flag usage error has; ${said(missing.r)}`);
  const inMissing = await internal(['graph', 'echo-write', '--text-file', 'missing.txt'], { cwd: d });
  assert(inMissing.code === 2 && inMissing.stdout === '' && inMissing.stderr.includes(`can't read ${path.join(d, 'missing.txt')} (no such file).`), `the command inside: the same exit and words; ${said(inMissing)}`);

  if (isRoot()) console.log('        note: running as root, so the permission row is skipped');
  else {
    fs.chmodSync(path.join(d, 'locked.txt'), 0o000);
    const locked = await ext(['graph', 'echo-write', '--text-file', 'locked.txt'], { cwd: d });
    fs.chmodSync(path.join(d, 'locked.txt'), 0o600);
    usageAt(locked, ECHO_WRITE, 'a file the user may not read');
    assert(locked.r.stderr.includes(`(permission denied)`) && noFileText(locked.r), `says permission denied; ${said(locked.r)}`);
  }
  const folder = await ext(['graph', 'echo-write', '--text-file', 'folder'], { cwd: d });
  usageAt(folder, ECHO_WRITE, 'a folder');
  assert(folder.r.stderr.includes(`can't read ${path.join(d, 'folder')} (it is a folder).`), `says it is a folder; ${said(folder.r)}`);

  const big = bigFiles();
  const over = await ext(['graph', 'echo-write', '--text-file', big.over], { cwd: d });
  usageAt(over, ECHO_WRITE, 'a file past the cap');
  assert(over.r.stderr.includes(`--text-file ${big.over}: ${big.over} holds more than 16,777,216 bytes, the most this command reads for one value.`) && noFileText(over.r), `names 16,777,216 bytes; ${said(over.r)}`);
  const overIn = await ext(['graph', 'echo-write', '--text-file', '-'], { cwd: d, stdin: { file: big.over } });
  usageAt(overIn, ECHO_WRITE, 'standard input past the cap');
  assert(overIn.r.stderr.includes('--text-file -: standard input holds more than 16,777,216 bytes') && noFileText(overIn.r), `names standard input; ${said(overIn.r)}`);
  const pipedOver = await ext(['graph', 'echo-write', '--text-file', '-'], { cwd: d, stdin: { text: Buffer.alloc(CAP + 1, 0x61) } });
  usageAt(pipedOver, ECHO_WRITE, 'a pipe past the cap');
  assert(pipedOver.r.stderr.includes('standard input holds more than 16,777,216 bytes'), `a stream of unknown length stops at the cap; ${said(pipedOver.r)}`);

  for (const args of [['--text-file'], ['--text-file=']]) {
    const x = await ext(['graph', 'echo-write', ...args], { cwd: d });
    usageAt(x, ECHO_WRITE, `${args.join(' ')} with no path`);
    assert(x.r.stderr.includes('--text-file needs a path: --text-file <path>, or --text-file - for standard input.'), `shows the form; ${said(x.r)}`);
  }
  const atCap = await internal(['graph', 'echo-write', '--text-file', big.at], { cwd: d });
  const got = dataOf(atCap);
  assert(atCap.code === 0 && got && got.inputs.text.length === CAP, `a file of 16,777,216 bytes is read whole; exit ${atCap.code}, length ${got && got.inputs && got.inputs.text && got.inputs.text.length}; stderr ${show(atCap.stderr.slice(-300))}`);
  for (const x of [missing, folder, over, overIn, pipedOver]) assert(noFileText(x.r), `stderr holds no text of a file; got ${show(x.r.stderr.slice(-200))}`);
});

// ── FV10–FV11: standard input, once and not from a terminal (AC6) ─────────────────────────────────────────────────

test('FV10 [AC6]: two file forms naming -, on two inputs or one input given twice, are a usage error naming them; nothing is read or sent', async () => {
  const d = work();
  const two = await ext(['graph', 'echo-write', '--text-file', '-', '--tags-file', '-'], { cwd: d, stdin: { text: 'marker-stdin-3c9' } });
  usageAt(two, ECHO_WRITE, 'two inputs from standard input');
  assert(two.r.stderr.includes('--text-file and --tags-file both read standard input (-), which is read once. Give one of them a file.'), `names both flags; ${said(two.r)}`);
  const twice = await ext(['graph', 'echo-write', '--tags-file', '-', '--tags-file', '-'], { cwd: d, stdin: { text: 'marker-stdin-3c9' } });
  usageAt(twice, ECHO_WRITE, 'one input from standard input twice');
  assert(twice.r.stderr.includes('--tags-file reads standard input (-) twice, and it is read once.'), `names --tags-file and the word twice; ${said(twice.r)}`);
  assert(!holds([...two.reqs, ...twice.reqs], 'marker-stdin-3c9'), 'the piped text is in no request');
});

test('FV11 [AC6]: - with a terminal on standard input is a usage error that shows the command with < <file>, in both commands', async () => {
  await ready();
  const { main } = require(EXT_MAIN);
  let stdout = '', stderr = '';
  const env = { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: AGENT.home, ...AGENT.env };
  const m = INST.mark();
  const code = await main(['graph', 'echo-write', '--text-file', '-'], { stdin: terminal(), stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } }, env);
  assert(code === 2 && stdout === '', `exit 2, stdout empty; exit ${code}, stdout ${show(stdout)}`);
  assert(stderr.includes('--text-file - reads standard input, not from a terminal. Send the text in:') && stderr.includes('tapestry graph echo-write --text-file - < <file>'), `shows the command with < <file>; got ${show(stderr)}`);
  assert(callsTo(INST.since(m), ECHO_WRITE).length === 0, 'nothing reaches the route');
  const inside = await internal(['graph', 'echo-write', '--text-file', '-'], { stdin: terminal() });
  assert(inside.code === 2 && inside.stderr.includes('tapestry graph echo-write --text-file - < <file>'), `the command inside says the same; ${said(inside)}`);
});

// ── FV12–FV13: a repeated file form, and no mixing (AC7) ──────────────────────────────────────────────────────────

test('FV12 [AC7]: --tags-file a.txt --tags-file - --tags-file c.txt makes a list of three texts in the order typed, on a write and a read; one --tags-file sends what one --tags sends', async () => {
  const d = work({ 'a.txt': `a${NL}`, 'c.txt': `c${NL}` });
  const args = ['--tags-file', 'a.txt', '--tags-file', '-', '--tags-file', 'c.txt'];
  const w = await ext(['graph', 'echo-write', ...args], { cwd: d, stdin: { text: `b${NL}` } });
  assert(w.r.code === 0 && same(lastCall(w.reqs, ECHO_WRITE).body.tags, ['a', 'b', 'c']), `the write's tags are a, b, c; ${said(w.r)}`);
  const r = await ext(['graph', 'echo-read', ...args], { cwd: d, stdin: { text: `b${NL}` } });
  assert(r.r.code === 0 && same(queryOf(lastCall(r.reqs, ECHO_READ)).getAll('tags'), ['a', 'b', 'c']), `the read's query holds three tags keys in order; ${said(r.r)}`);
  const one = await ext(['graph', 'echo-write', '--tags-file', 'a.txt'], { cwd: d });
  const typed = await ext(['graph', 'echo-write', '--tags', 'a'], { cwd: d });
  assert(same(lastCall(one.reqs, ECHO_WRITE).body, lastCall(typed.reqs, ECHO_WRITE).body), `one --tags-file sends what one --tags sends; got ${show(lastCall(one.reqs, ECHO_WRITE).body)} and ${show(lastCall(typed.reqs, ECHO_WRITE).body)}`);
  const inside = await internal(['graph', 'echo-write', ...args], { cwd: d, stdin: piped(`b${NL}`) });
  assert(inside.code === 0 && same(dataOf(inside).inputs.tags, ['a', 'b', 'c']), `the command inside gives the same list; ${said(inside)}`);
});

test('FV13 [AC7]: --tags and --tags-file together are refused in either order, naming both; nothing is read or sent; --text and --tags-file run, each its own way', async () => {
  const d = work({ 'a.txt': 'marker-tags-8d2' });
  for (const args of [['--tags', 'x', '--tags-file', 'a.txt'], ['--tags-file', 'a.txt', '--tags', 'x']]) {
    const x = await ext(['graph', 'echo-write', ...args], { cwd: d });
    usageAt(x, ECHO_WRITE, args.join(' '));
    assert(x.r.stderr.includes('--tags and --tags-file are both given. Give the input one way, so its values keep their order.'), `names both; ${said(x.r)}`);
    assert(!holds(x.reqs, 'marker-tags-8d2'), 'the file is in no request');
    const inside = await internal(['graph', 'echo-write', ...args], { cwd: d });
    assert(inside.code === 2 && inside.stderr.includes('--tags and --tags-file are both given.'), `the command inside refuses the same; ${said(inside)}`);
  }
  const ok = await ext(['graph', 'echo-write', '--text', 'hello', '--tags-file', 'a.txt'], { cwd: d });
  assert(ok.r.code === 0 && same(lastCall(ok.reqs, ECHO_WRITE).body, { text: 'hello', tags: ['marker-tags-8d2'] }), `two inputs, each its own way; ${said(ok.r)}`);
});

// ── FV14: an operation whose body is a file (AC8) ─────────────────────────────────────────────────────────────────

test('FV14 [AC8]: for an operation whose body is a file, --note-file - is refused, standard input being kept for the file; --note-file <path> works, and inside the instance runs beside the file', async () => {
  const d = work({ 'note.txt': `a note${NL}` });
  const KEPT = 'graph take-file takes a file as its body, and standard input is kept for it, so --note-file can\'t read -. Give it a file: --note-file <path>.';
  const dash = await ext(['graph', 'take-file', '--note-file', '-'], { cwd: d, stdin: { text: 'marker-body-6a7' } });
  usageAt(dash, TAKE_FILE, 'standard input kept for the file');
  assert(dash.r.stderr.includes(KEPT), `says standard input is kept for its file; ${said(dash.r)}`);
  // ADR graph-operations-first-slice/0130: the external CLI streams a file body with --file-body, so --note-file works
  // beside the file body from standard input, matching the command inside the instance.
  const file = await ext(['--file-body', '-', 'graph', 'take-file', '--note-file', 'note.txt'], { cwd: d, stdin: { text: 'the file body' } });
  const sent = lastCall(file.reqs, TAKE_FILE);
  assert(sent && queryOf(sent).get('note') === 'a note', `the note reaches the instance in the query; got ${show(sent && sent.url)}`);
  assert(file.r.code === 0 && same(dataOf(file.r), { note: 'a note', file: 'the file body' }), `outside, the note from its file and the body from standard input; ${said(file.r)}`);
  const inside = await internal(['graph', 'take-file', '--note-file', 'note.txt'], { cwd: d, stdin: piped('the file body') });
  assert(inside.code === 0 && same(dataOf(inside), { note: 'a note', file: 'the file body' }), `inside, the note from its file and the body from standard input; ${said(inside)}`);
  const insideDash = await internal(['graph', 'take-file', '--note-file', '-'], { cwd: d, stdin: piped('the file body') });
  assert(insideDash.code === 2 && insideDash.stderr.includes(KEPT), `inside, - is refused the same way; ${said(insideDash)}`);
});

// ── FV15: the CLI's own files (AC9) ───────────────────────────────────────────────────────────────────────────────

test('FV15 [AC9]: the home\'s key, its sessions.json, a link to the key, a hard link to it, and the run\'s key file outside the home are each refused, and no byte of them is sent; a file beside the home is read', async () => {
  await ready();
  const homeKey = path.join(AGENT.home, 'key');
  fs.writeFileSync(homeKey, 'marker-homekey-0e5');
  fs.chmodSync(homeKey, 0o600);
  const d = work();
  fs.symlinkSync(homeKey, path.join(d, 'link.txt'));
  fs.linkSync(AGENT.keyFile, path.join(d, 'hard.txt'));
  const beside = path.join(AGENT.parent, 'tapestry-home-notes.txt');
  fs.writeFileSync(beside, `beside${NL}`);
  const OWN = "is in this CLI's home or is its key file, and the CLI sends neither.";
  for (const p of [homeKey, path.join(AGENT.home, 'sessions.json'), 'link.txt', 'hard.txt', AGENT.keyFile]) {
    const x = await ext(['graph', 'echo-write', '--text-file', p], { cwd: d });
    usageAt(x, ECHO_WRITE, `--text-file ${p}`);
    assert(x.r.stderr.includes(OWN), `${p}: says the CLI sends neither its home nor its key file; ${said(x.r)}`);
    const bodies = x.reqs.map((q) => JSON.stringify(q.body || {})).join(NL);
    assert(!holds(x.reqs, 'marker-homekey-0e5') && !holds(x.reqs, ADMIN.nsec) && !bodies.includes('connect.sid'), `${p}: no byte of it in any request`);
    assert(!x.r.stderr.includes(ADMIN.nsec) && !x.r.stderr.includes('marker-homekey-0e5'), `${p}: no byte of it on stderr`);
  }
  const ok = await ext(['graph', 'echo-write', '--text-file', beside], { cwd: d });
  assert(ok.r.code === 0 && lastCall(ok.reqs, ECHO_WRITE).body.text === 'beside', `a file beside the home, outside it, is read; ${said(ok.r)}`);
  fs.rmSync(homeKey);
});

// ── FV16: an input the operation doesn't declare (AC10) ───────────────────────────────────────────────────────────

// What the CLI answered before this story to --bogus-file marker.txt on graph echo-write.
const FROZEN_BOGUS = `${JSON.stringify({ success: false, error: "'bogus-file' is not an input of graph echo-write. Its inputs: text, count, flag, tags.", code: 'unknown-input', input: 'bogus-file' }, null, 2)}\n`;
const BOGUS_NOTE = "graph echo-write declares no input 'bogus', so --bogus-file is sent as typed and no file is read.";

test('FV16 [AC10]: --bogus-file <path> reads no file: the flag goes as typed, the instance refuses it by name as before, exit 1, and one line on stderr says why', async () => {
  const d = work({ 'marker.txt': 'marker-bogus-4f0' });
  for (const p of ['marker.txt', 'not-there.txt']) {
    const x = await ext(['graph', 'echo-write', '--bogus-file', p], { cwd: d });
    assert(x.r.code === 1 && x.r.stdout === FROZEN_BOGUS, `${p}: exit 1 and the refusal it gave before; ${said(x.r)}`);
    assert(same(lastCall(x.reqs, ECHO_WRITE).body, { 'bogus-file': p }), `${p}: the body holds bogus-file with the typed path; got ${show(lastCall(x.reqs, ECHO_WRITE).body)}`);
    assert(!holds(x.reqs, 'marker-bogus-4f0'), `${p}: the file is in no request`);
    const lines = x.r.stderr.split(NL).filter(Boolean);
    assert(lines.length === 1 && lines[0] === BOGUS_NOTE, `${p}: one line on stderr, naming bogus; got ${show(x.r.stderr)}`);
  }
  const inside = await internal(['graph', 'echo-write', '--bogus-file', 'marker.txt'], { cwd: d });
  assert(inside.code === 1 && inside.stdout === FROZEN_BOGUS && inside.stderr.split(NL).filter(Boolean).join(NL) === BOGUS_NOTE, `the command inside: the same refusal and the same line; ${said(inside)}`);
  // Review round 1, finding 10: -file inside a flag's name, not at its end, is no file form.
  const mid = await ext(['graph', 'echo-write', '--text-file-x', 'marker.txt'], { cwd: d });
  assert(mid.r.code === 1 && same(lastCall(mid.reqs, ECHO_WRITE).body, { 'text-file-x': 'marker.txt' }), `--text-file-x goes as typed and is refused by name; ${said(mid.r)}`);
  assert(!holds(mid.reqs, 'marker-bogus-4f0'), '--text-file-x reads no file');
  const midIn = await internal(['graph', 'echo-write', '--text-file-x', 'marker.txt'], { cwd: d });
  assert(midIn.code === 1 && !midIn.stdout.includes('marker-bogus-4f0'), `the command inside reads no file for --text-file-x; ${said(midIn)}`);
});

// ── FV17: operations only (AC11) ──────────────────────────────────────────────────────────────────────────────────

test('FV17 [AC11]: key new --file still names where a key goes; --instance-file before the command is refused in the words it had; --help reads no file and no standard input', async () => {
  await ready();
  const d = work();
  const target = path.join(d, 'new.key');
  const made = await cli(['key', 'new', '--file', target], { home: path.join(tmp('fv-new-'), 'tapestry-home'), env: {} });
  const j = json(made.stdout);
  assert(made.code === 0 && j && j.file === target && fs.existsSync(target), `key new --file makes the key there; ${said(made)}`);
  const listing = ['graph', '  echo-read   Answer the inputs it got, as a read', '  echo-write  Answer the inputs it got, as a write', '  no-inputs   Take nothing', '  take-file   Take a file as its body, and a note', ''].join(NL);
  const frozen = `'--instance-file x' isn't among the operations ${ADMIN.npub} may call on ${INST.url}: it may not exist there, or it may be the owner's only. This key may call:\n\n${listing}\n`;
  const g = await cli(['--instance-file', 'x', 'graph', 'echo-write']);
  assert(g.code === 2 && g.stdout === '' && g.stderr === frozen, `refused in the words it had; ${said(g)}`);
  const help = await ext(['graph', 'echo-write', '--text-file', 'missing.txt', '--help'], { cwd: d });
  assert(help.r.code === 0 && help.r.stdout.includes('graph echo-write') && callsTo(help.reqs, ECHO_WRITE).length === 0, `--help prints the help and reads no file; ${said(help.r)}`);
  const helpIn = await ext(['graph', 'echo-write', '--text-file', '-', '--help'], { cwd: d, stdin: { open: true }, timeoutMs: 15000 });
  assert(helpIn.r.code === 0 && !helpIn.r.timedOut, `--help with - doesn't wait on standard input; ${said(helpIn.r)}`);
  const inside = await internal(['graph', 'echo-write', '--text-file', '-', '--help'], { stdin: terminal() });
  assert(inside.code === 0 && inside.stdout.includes('graph echo-write'), `the command inside prints the help; ${said(inside)}`);
});

// ── FV18: a read's long value (AC13) ──────────────────────────────────────────────────────────────────────────────

test('FV18 [AC13]: a read whose value from a file is too long for its address is answered 431, and the CLI exits 3 saying why; the same file on a write answers', async () => {
  const d = work({ 'long.txt': 'x'.repeat(20000) });
  const r = await ext(['graph', 'echo-read', '--text-file', 'long.txt'], { cwd: d });
  assert(r.r.code === 3 && r.r.stdout === '', `exit 3, stdout empty; ${said(r.r)}`);
  assert(r.r.stderr.includes('HTTP 431') && r.r.stderr.includes("its inputs are too long for a read's address, where a read's inputs travel."), `names the status and the cause; ${said(r.r)}`);
  const w = await ext(['graph', 'echo-write', '--text-file', 'long.txt'], { cwd: d });
  assert(w.r.code === 0 && lastCall(w.reqs, ECHO_WRITE).body.text.length === 20000, `the write answers; ${said(w.r)}`);
});

// ── FV19: help and the operations page (AC15) ─────────────────────────────────────────────────────────────────────

/** The line after an operation's last input line, and how many lines of the help hold -file. */
function fileLineOf(help) {
  const lines = help.split(NL);
  const at = lines.findIndex((l) => l.startsWith('Inputs:'));
  let i = at + 1;
  while (i < lines.length && /^ {2}--/.test(lines[i])) i++;
  return { after: lines[i], fileLines: lines.filter((l) => l.includes('-file')).length };
}

test('FV19 [AC15]: an operation\'s help ends its inputs with one line giving the file form, in both commands; no input is listed twice; none for an operation with no inputs; the operations page gives it once, above the CLI\'s own commands', async () => {
  await ready();
  const ext1 = await cli(['graph', 'echo-write', '--help']);
  const int1 = await internal(['graph', 'echo-write', '--help']);
  for (const [who, r] of [['the external CLI', ext1], ['the command inside', int1]]) {
    assert(r.code === 0, `${who}: help answers; ${said(r)}`);
    const { after, fileLines } = fileLineOf(r.stdout);
    assert(after && FILE_LINE_RE.test(after) && after.startsWith('  '), `${who}: the line after the last input gives the file form; got ${show(after)}`);
    assert(fileLines === 1, `${who}: only that line holds -file; got ${fileLines} lines`);
  }
  assert(fileLineOf(ext1.stdout).after === fileLineOf(int1.stdout).after, 'the two commands print the same line');
  for (const r of [await cli(['graph', 'no-inputs', '--help']), await internal(['graph', 'no-inputs', '--help'])]) {
    assert(r.code === 0 && !r.stdout.includes('-file'), `no line for an operation with no inputs; ${said(r)}`);
  }
  for (const args of [[], ['help']]) {
    const p = await cli(args);
    const lines = p.stdout.split(NL);
    const at = lines.findIndex((l) => FILE_LINE_RE.test(l));
    const own = lines.indexOf('Your own commands:');
    assert(p.code === 0 && lines.filter((l) => FILE_LINE_RE.test(l)).length === 1 && at >= 0 && own > at, `\`tapestry ${args.join(' ')}\` gives the line once, above "Your own commands:"; ${said(p)}`);
  }
});

// ── FV20: nothing else changes (AC16) ─────────────────────────────────────────────────────────────────────────────

// What the CLI sent before this story, for command lines with no flag ending in -file (shaped as K1, K2 and XB1).
const FROZEN_REQUESTS = [
  [['graph', 'echo-read', '--text', 'hi', '--count', '5', '--tags', 'a', '--tags', 'b', '--flag'], { method: 'GET', url: '/api/tapestry/graph/echo-read?text=hi&count=5&tags=a&tags=b&flag=true', body: {} }],
  [['graph', 'echo-read', '--text=hi', '--count=7'], { method: 'GET', url: '/api/tapestry/graph/echo-read?text=hi&count=7', body: {} }],
  [['graph', 'echo-write', '--count', '3', '--flag', '--tags', 'x', '--text', '42'], { method: 'POST', url: ECHO_WRITE, body: { count: 3, flag: true, tags: ['x'], text: '42' } }],
  [['graph', 'echo-write', '--text', '[{"op":"create-element","inputs":{"name":"Ann"}}]'], { method: 'POST', url: ECHO_WRITE, body: { text: '[{"op":"create-element","inputs":{"name":"Ann"}}]' } }],
  [['graph', 'echo-write', '--tags', '{"a":1}', '--tags', '{"b":2}'], { method: 'POST', url: ECHO_WRITE, body: { tags: ['{"a":1}', '{"b":2}'] } }],
];

test('FV20 [AC16]: this story\'s commits touch no rules, firmware or catalog file, and under src/ only cli.js and a comment in declaration.js; INPUT_NAME_RE is as it was and every catalog input matches it; lines with no -file flag send what they sent', async () => {
  const log = spawnSync('git', ['log', '--format=%H %s', `${BRANCH_BASE}..HEAD`], { cwd: ROOT, encoding: 'utf8' });
  if (log.status !== 0) throw new Error(`could not read the history after ${BRANCH_BASE.slice(0, 9)} (a full history is needed): ${String(log.stderr).split(NL)[0]}`);
  const mine = log.stdout.split(NL).filter((l) => / story 115\b/i.test(l)).map((l) => l.split(' ')[0]);
  const files = new Set();
  let declarationDiff = '';
  for (const sha of mine) {
    const r = spawnSync('git', ['show', '--format=', '--name-only', sha], { cwd: ROOT, encoding: 'utf8' });
    for (const f of r.stdout.split(NL).filter(Boolean)) files.add(f);
    declarationDiff += spawnSync('git', ['show', '--format=', sha, '--', 'src/operations/declaration.js'], { cwd: ROOT, encoding: 'utf8' }).stdout;
  }
  const forbidden = [...files].filter((f) => /^(src\/operations\/rules\/|src\/firmware\/|firmware\/|src\/operations\/catalog\/)/.test(f) || f === 'docs/GRAPH_RULES.md');
  assert(forbidden.length === 0, `this story's commits touch none of the rules, firmware or catalog; got ${show(forbidden)}`);
  const underSrc = [...files].filter((f) => f.startsWith('src/')).sort();
  assert(same(underSrc, ['src/operations/cli.js', 'src/operations/declaration.js']), `under src/ only cli.js and declaration.js; got ${show(underSrc)}`);
  const changed = declarationDiff.split(NL).filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l)).map((l) => l.slice(1).trim());
  assert(changed.length > 0 && changed.every((l) => l === '' || l.startsWith('//') || l.startsWith('*') || l.startsWith('/*')), `declaration.js changes in a comment only; got ${show(changed)}`);
  const src = fs.readFileSync(DECLARATION, 'utf8');
  assert(src.includes('const INPUT_NAME_RE = /^[A-Za-z][A-Za-z0-9]*$/;'), 'INPUT_NAME_RE is the pattern it was');
  const near = src.split(NL);
  const at = near.findIndex((l) => l.startsWith('const INPUT_NAME_RE'));
  assert(near.slice(Math.max(0, at - 6), at).some((l) => l.includes('-file')), 'a comment beside INPUT_NAME_RE names the file form that rests on it');

  const probe = `const { loadOperations } = require(${show(path.join(ROOT, 'src/operations/index.js'))}); const { operations } = loadOperations(); process.stdout.write(JSON.stringify(operations.flatMap((o) => Object.keys(o.inputs || {}))));`;
  const p = spawnSync(process.execPath, ['-e', probe], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('fv-catalog-')), maxBuffer: 16 * 1024 * 1024 });
  const names = json(p.stdout);
  assert(Array.isArray(names) && names.length > 100, `the real catalog's input names load; got ${show(String(p.stdout).slice(0, 200))} ${show(String(p.stderr).slice(-300))}`);
  const bad = names.filter((n) => !/^[A-Za-z][A-Za-z0-9]*$/.test(n) || n.includes('-'));
  assert(bad.length === 0, `every input name is letters and digits; got ${show(bad)}`);

  for (const [args, want] of FROZEN_REQUESTS) {
    const x = await ext(args);
    const c = x.reqs.filter((q) => q.path.startsWith('/api/tapestry/graph/echo-')).pop();
    assert(x.r.code === 0 && c && c.method === want.method && c.url === want.url && same(c.body, want.body), `${args.join(' ')}: the request it sent before; got ${show(c && { method: c.method, url: c.url, body: c.body })}; ${said(x.r)}`);
  }
});

// ── Edge cases ────────────────────────────────────────────────────────────────────────────────────────────────────

test('FV21 [edge cases]: --flag-file holding maybe is sent untyped and refused, exit 1, as the typed value is; an input named file takes --file-file, and --file sends the typed text', async () => {
  const d = work({ 'flag.txt': `maybe${NL}`, 'value.txt': `from a file${NL}` });
  const f = await ext(['graph', 'echo-write', '--flag-file', 'flag.txt'], { cwd: d });
  const t = await ext(['graph', 'echo-write', '--flag', 'maybe'], { cwd: d });
  assert(f.r.code === 1 && t.r.code === 1 && f.r.stdout === t.r.stdout, `refused as the typed value is; from a file ${said(f.r)}; typed ${said(t.r)}`);
  const ff = await ext(['graph', 'echo-read', '--file-file', 'value.txt'], { cwd: d });
  assert(ff.r.code === 0 && queryOf(lastCall(ff.reqs, ECHO_READ)).get('file') === 'from a file', `--file-file reads the file; ${said(ff.r)}`);
  const plain = await ext(['graph', 'echo-read', '--file', 'value.txt'], { cwd: d });
  assert(plain.r.code === 0 && queryOf(lastCall(plain.reqs, ECHO_READ)).get('file') === 'value.txt', `--file sends the typed text; ${said(plain.r)}`);
});

// ── Review round 1 ────────────────────────────────────────────────────────────────────────────────────────────────

const OWN_FILE = "is in this CLI's home or is its key file, and the CLI sends neither.";
const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** A usage error for the CLI's own file: exit 2, nothing at the route, and none of the markers in a request or on stderr. */
function refusedOwn(x, why, markers) {
  usageAt(x, ECHO_WRITE, why);
  assert(x.r.stderr.includes(OWN_FILE), `${why}: says the CLI sends neither its home nor its key file; ${said(x.r)}`);
  // Addresses and bodies only: the CLI's own cookie travels in a header on every call.
  const sent = x.reqs.map((q) => JSON.stringify({ url: q.url, body: q.body })).join(NL);
  for (const m of markers) {
    assert(!sent.includes(m), `${why}: no byte of the file in any request's address or body`);
    assert(!x.r.stderr.includes(m) && !x.r.stdout.includes(m), `${why}: no byte of the file in the output`);
  }
}

/** A key file outside any home, holding the admin's key, readable only by its user. */
function adminKeyFile(dir, name) {
  const f = path.join(dir, name);
  fs.writeFileSync(f, `${ADMIN.nsec}${NL}`);
  fs.chmodSync(f, 0o600);
  return f;
}

/** The command inside the instance, as a child of its own, with its standard input a file: as a shell's < runs it. */
function insideChild(argv, { cwd, stdinFile, timeoutMs = 30000 } = {}) {
  const script = [
    `const reader = require(${show(path.join(ROOT, 'src/lib/installedFirmware.js'))});`,
    'reader.ensure = async () => {};',
    `require(${show(INTERNAL_CLI)}).main(${show(argv)}, { stdin: process.stdin, stdout: process.stdout, stderr: process.stderr }, { dir: ${show(CATALOG_DIR)} })`,
    '  .then((code) => { process.exitCode = code; });',
  ].join(NL);
  const fd = fs.openSync(stdinFile, 'r');
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['-e', script], { cwd: cwd || BASE_HOME, env: process.env, stdio: [fd, 'pipe', 'pipe'] });
    fs.closeSync(fd);
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr, timedOut }); });
  });
}

test('FV22 [AC9, review round 1 finding 1]: --text-file - with standard input redirected from the run\'s key file, or from a file in the home, is refused, and no byte is sent; /dev/stdin the same; a file elsewhere on standard input is read', async () => {
  await ready();
  const d = work({ 'elsewhere.txt': `elsewhere${NL}` });
  const sessions = path.join(AGENT.home, 'sessions.json');
  const sessionText = fs.readFileSync(sessions, 'utf8');
  const cookie = (/connect\.sid=[^"]+/.exec(sessionText) || [''])[0];
  assert(cookie, 'the home holds a sign-in to compare against');
  for (const [why, file, args] of [
    ['the key file on standard input', AGENT.keyFile, ['--text-file', '-']],
    ['sessions.json on standard input', sessions, ['--text-file', '-']],
    ['the key file on /dev/stdin', AGENT.keyFile, ['--text-file', '/dev/stdin']],
  ]) {
    const x = await ext(['graph', 'echo-write', ...args], { cwd: d, stdin: { file } });
    refusedOwn(x, why, [ADMIN.nsec, cookie]);
    assert(x.r.stderr.includes(`${args.join(' ')}: standard input ${OWN_FILE}`), `${why}: names standard input; ${said(x.r)}`);
  }
  const ok = await ext(['graph', 'echo-write', '--text-file', '-'], { cwd: d, stdin: { file: path.join(d, 'elsewhere.txt') } });
  assert(ok.r.code === 0 && lastCall(ok.reqs, ECHO_WRITE).body.text === 'elsewhere', `a file elsewhere on standard input is read; ${said(ok.r)}`);
});

test('FV23 [AC9, review round 1 finding 2]: in a home whose keys folder is a link to a folder outside it, a file there is refused by its name in the home and by its name outside; a link that loops ends; a linked folder that can\'t be listed is still refused by the name typed in the home', async () => {
  await ready();
  const parent = fs.realpathSync(tmp('fv-linkhome-'));
  const home = path.join(parent, 'tapestry-home');
  const vault = path.join(parent, 'vault');
  fs.mkdirSync(home, { mode: 0o700 });
  fs.mkdirSync(vault, { mode: 0o700 });
  fs.symlinkSync(vault, path.join(home, 'keys'));
  fs.writeFileSync(path.join(vault, 'other'), 'marker-vault-71c');
  fs.chmodSync(path.join(vault, 'other'), 0o600);
  // Two links back to the home: a walk that doesn't stop at a folder it has seen branches without end.
  fs.symlinkSync(home, path.join(vault, 'loop'));
  fs.symlinkSync(home, path.join(vault, 'loop2'));
  const d = work();
  for (const p of [path.join(home, 'keys', 'other'), path.join(vault, 'other'), path.join(home, 'keys', 'loop', 'keys', 'other')]) {
    const x = await ext(['graph', 'echo-write', '--text-file', p], { cwd: d, home });
    refusedOwn(x, p, ['marker-vault-71c']);
    assert(!x.r.timedOut, `${p}: the walk of the home ends`);
  }
  if (isRoot()) { console.log('        note: running as root, so the unlisted folder row is skipped'); return; }
  // Review round 2, R2-5: the home given through a link, so its path as given and its real path differ.
  const homeLink = path.join(parent, 'home-link');
  fs.symlinkSync(home, homeLink);
  const signed = await ext(['whoami'], { cwd: d, home: homeLink });
  assert(signed.r.code === 0, `the home given through a link signs in; ${said(signed.r)}`);
  fs.chmodSync(vault, 0o300);
  try {
    const x = await ext(['graph', 'echo-write', '--text-file', path.join(home, 'keys', 'other')], { cwd: d, home });
    refusedOwn(x, 'a file in a linked folder that can\'t be listed, named in the home', ['marker-vault-71c']);
    for (const [why, given, typed] of [
      ['the home given through a link, the file named by the home\'s real path', homeLink, home],
      ['the home given through a link, the file named through the link', homeLink, homeLink],
      ['the home given by its real path, the file named through a link to the home', home, homeLink],
    ]) {
      const y = await ext(['graph', 'echo-write', '--text-file', path.join(typed, 'keys', 'other')], { cwd: d, home: given });
      refusedOwn(y, `${why}, in a linked folder that can't be listed`, ['marker-vault-71c']);
    }
  } finally {
    fs.chmodSync(vault, 0o700);
  }
});

test('FV24 [AC6, AC8, review round 1 finding 3]: /dev/stdin and /dev/fd/0 are standard input: read once, never from a terminal, and kept for a file body, in both commands; given alone they read what - reads', async () => {
  await ready();
  const d = work({ 'hello.txt': `hello${NL}`, 'body.bin': 'marker-body-5e1' });
  const two = await ext(['graph', 'echo-write', '--text-file', '-', '--tags-file', '/dev/stdin'], { cwd: d, stdin: { text: 'marker-stdin-9b2' } });
  usageAt(two, ECHO_WRITE, '- and /dev/stdin');
  assert(two.r.stderr.includes('--text-file and --tags-file both read standard input (-), which is read once. Give one of them a file.'), `- and /dev/stdin are standard input twice; ${said(two.r)}`);
  assert(!holds(two.reqs, 'marker-stdin-9b2'), 'the piped text is in no request');
  const twice = await ext(['graph', 'echo-write', '--tags-file', '/dev/fd/0', '--tags-file', '-'], { cwd: d, stdin: { text: 'marker-stdin-9b2' } });
  usageAt(twice, ECHO_WRITE, '/dev/fd/0 and - on one input');
  assert(twice.r.stderr.includes('--tags-file reads standard input (-) twice, and it is read once.'), `one input reads standard input twice; ${said(twice.r)}`);
  const body = await ext(['graph', 'take-file', '--note-file', '/dev/stdin'], { cwd: d, stdin: { text: 'marker-stdin-9b2' } });
  usageAt(body, TAKE_FILE, '/dev/stdin with a file body');
  assert(body.r.stderr.includes("graph take-file takes a file as its body, and standard input is kept for it, so --note-file can't read /dev/stdin. Give it a file: --note-file <path>."), `standard input is kept for the file; ${said(body.r)}`);
  const alone = await ext(['graph', 'echo-write', '--text-file', '/dev/stdin'], { cwd: d, stdin: { text: `hello${NL}` } });
  assert(alone.r.code === 0 && lastCall(alone.reqs, ECHO_WRITE).body.text === 'hello', `/dev/stdin alone sends the piped text; ${said(alone.r)}`);

  const { main } = require(EXT_MAIN);
  let stdout = '', stderr = '';
  const env = { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: AGENT.home, ...AGENT.env };
  const m = INST.mark();
  const code = await main(['graph', 'echo-write', '--text-file', '/dev/fd/0'], { stdin: terminal(), stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } }, env);
  assert(code === 2 && stdout === '' && stderr.includes('--text-file /dev/fd/0 reads standard input, not from a terminal. Send the text in:'), `/dev/fd/0 on a terminal is refused; exit ${code}, stderr ${show(stderr)}`);
  assert(callsTo(INST.since(m), ECHO_WRITE).length === 0, 'nothing reaches the route');

  const inBody = await insideChild(['graph', 'take-file', '--note-file', '/dev/stdin'], { cwd: d, stdinFile: path.join(d, 'body.bin') });
  assert(inBody.code === 2 && inBody.stdout === '' && inBody.stderr.includes("so --note-file can't read /dev/stdin."), `inside, /dev/stdin with a file body is refused; ${said(inBody)}`);
  const inTwo = await insideChild(['graph', 'echo-write', '--text-file', '-', '--tags-file', '/dev/fd/0'], { cwd: d, stdinFile: path.join(d, 'hello.txt') });
  assert(inTwo.code === 2 && inTwo.stderr.includes('--text-file and --tags-file both read standard input (-)'), `inside, - and /dev/fd/0 are standard input twice; ${said(inTwo)}`);
  const inAlone = await insideChild(['graph', 'echo-write', '--text-file', '/dev/stdin'], { cwd: d, stdinFile: path.join(d, 'hello.txt') });
  assert(inAlone.code === 0 && (dataOf(inAlone) || {}).inputs && dataOf(inAlone).inputs.text === 'hello', `inside, /dev/stdin alone reads standard input; ${said(inAlone)}`);
});

test('FV25 [AC9, review round 1 finding 4]: every key file the CLI is given is refused: --key-file\'s, config.json\'s keyFile, a profile\'s keyFile, and TAPESTRY_KEY_FILE\'s, whether the run signs with it or not', async () => {
  await ready();
  const keys = fs.realpathSync(tmp('fv-keys-'));
  const flagKey = adminKeyFile(keys, 'flag.key');
  const envKey = adminKeyFile(keys, 'env.key');
  const configKey = adminKeyFile(keys, 'config.key');
  const profileKey = adminKeyFile(keys, 'profile.key');
  const freshHome = (config) => {
    const home = path.join(fs.realpathSync(tmp('fv-keyhome-')), 'tapestry-home');
    fs.mkdirSync(home, { mode: 0o700 });
    if (config) fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify(config));
    return home;
  };
  const d = work();
  const INSTANCE = { TAPESTRY_INSTANCE: INST.url };
  const config = { keyFile: configKey, profiles: { p: { keyFile: profileKey } } };
  const runs = [
    ['--key-file signs', ['--key-file', flagKey], { ...INSTANCE }, null, [flagKey]],
    ['config.json\'s keyFile signs', [], { ...INSTANCE }, { keyFile: configKey }, [configKey]],
    ['a profile\'s keyFile signs', ['--profile', 'p'], { ...INSTANCE }, { profiles: { p: { keyFile: profileKey } } }, [profileKey]],
    ['--key-file signs, beside TAPESTRY_KEY_FILE, config.json\'s keyFile and a profile', ['--key-file', flagKey], { ...INSTANCE, TAPESTRY_KEY_FILE: envKey }, config, [envKey, configKey, profileKey]],
    ['TAPESTRY_SECRET_KEY signs, beside config.json\'s keyFile and a profile', [], { ...INSTANCE, TAPESTRY_SECRET_KEY: ADMIN.nsec }, config, [configKey, profileKey]],
  ];
  // Review round 2, R2-5: config.json's and a profile's keyFile written relative to the home, so they resolve against
  // the home and not the working folder. The run signs with TAPESTRY_SECRET_KEY.
  const relHome = freshHome(null);
  const relVault = path.join(path.dirname(relHome), 'vault');
  fs.mkdirSync(relVault, { mode: 0o700 });
  const relConfigKey = adminKeyFile(relVault, 'config.key');
  const relProfileKey = adminKeyFile(relVault, 'profile.key');
  const relConfig = { keyFile: '../vault/config.key', profiles: { p: { keyFile: '../vault/profile.key' } } };
  runs.push(['TAPESTRY_SECRET_KEY signs, beside a keyFile and a profile\'s keyFile written relative to the home', [], { ...INSTANCE, TAPESTRY_SECRET_KEY: ADMIN.nsec }, relConfig, [relConfigKey, relProfileKey], relHome]);
  for (const [why, global, env, cfg, files, given] of runs) {
    let home = given;
    if (home) fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify(cfg));
    else home = freshHome(cfg);
    const signed = await ext([...global, 'whoami'], { cwd: d, home, env });
    assert(signed.r.code === 0, `${why}: the run signs in; ${said(signed.r)}`);
    for (const f of files) {
      const x = await ext([...global, 'graph', 'echo-write', '--text-file', f], { cwd: d, home, env });
      refusedOwn(x, `${why}: --text-file ${path.basename(f)}`, [ADMIN.nsec]);
    }
  }
});

test('FV26 [AC13, review round 1 findings 5 and 9]: a write whose body is too large for the instance is answered 413, and the CLI exits 3 naming the body\'s size; 414 on a read gets the read\'s words, and a write\'s 431 doesn\'t', async () => {
  const d = work({ 'huge.txt': 'x'.repeat(2 * 1024 * 1024) });
  const w = await ext(['graph', 'echo-write', '--text-file', 'huge.txt'], { cwd: d });
  const size = Buffer.byteLength(JSON.stringify({ text: 'x'.repeat(2 * 1024 * 1024) }));
  assert(w.r.code === 3 && w.r.stdout === '', `exit 3, stdout empty; ${said(w.r)}`);
  assert(w.r.stderr.includes('HTTP 413') && /too large/.test(w.r.stderr) && w.r.stderr.includes(`${commas(size)} bytes`), `names 413, too large and the body's ${commas(size)} bytes; ${said(w.r)}`);
  assert(!/isn't JSON|Is it a Tapestry instance/.test(w.r.stderr), `doesn't ask whether it is a Tapestry instance; ${said(w.r)}`);

  const { send } = require(path.join(CLI_DIR, 'src/instance.js'));
  const http = require('http');
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      const status = Number(new URL(req.url, 'http://x').searchParams.get('status'));
      res.writeHead(status, { 'Content-Type': 'text/html' });
      res.end('<!DOCTYPE html><p>no</p>');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const failOf = async (method, status, body) => {
    try { await send(origin, method, `/api/tapestry/graph/x?status=${status}`, { body, timeout: 10000, version: 'test' }); } catch (e) { return e.message; }
    return null;
  };
  try {
    const READ_WORDS = "its inputs are too long for a read's address";
    const g414 = await failOf('GET', 414);
    assert(g414 && g414.includes('HTTP 414') && g414.includes(READ_WORDS), `a read's 414 gets the read's words; got ${show(g414)}`);
    const g431 = await failOf('GET', 431);
    assert(g431 && g431.includes('HTTP 431') && g431.includes(READ_WORDS), `a read's 431 gets the read's words; got ${show(g431)}`);
    for (const status of [414, 431]) {
      const p = await failOf('POST', status, { a: 1 });
      assert(p && !p.includes(READ_WORDS) && p.includes("isn't JSON"), `a write's ${status} keeps today's words; got ${show(p)}`);
    }
    const body = { text: 'abc' };
    const p413 = await failOf('POST', 413, body);
    assert(p413 && p413.includes('HTTP 413') && p413.includes(`${commas(Buffer.byteLength(JSON.stringify(body)))} bytes`) && !p413.includes("isn't JSON"), `a write's 413 names the body's size; got ${show(p413)}`);
    // Review round 2, R2-5: the size is in bytes, not characters.
    const wide = { text: 'é日本\u{1F415}'.repeat(300) };
    const bytes = Buffer.byteLength(JSON.stringify(wide));
    assert(bytes !== JSON.stringify(wide).length, 'the body has characters of more than one byte');
    const w413 = await failOf('POST', 413, wide);
    assert(w413 && w413.includes(`(${commas(bytes)} bytes)`), `a 413 counts the body's ${commas(bytes)} bytes, not its ${commas(JSON.stringify(wide).length)} characters; got ${show(w413)}`);
  } finally {
    server.close();
  }
});

test('FV27 [AC9, review round 1 finding 6]: hard links, outside the home, to its sessions.json and to a key in its keys folder are each refused, and no byte is sent', async () => {
  await ready();
  const keysDir = path.join(AGENT.home, 'keys');
  fs.mkdirSync(keysDir, { recursive: true, mode: 0o700 });
  const named = path.join(keysDir, 'other');
  fs.writeFileSync(named, 'marker-named-3d8');
  fs.chmodSync(named, 0o600);
  const d = work();
  fs.linkSync(path.join(AGENT.home, 'sessions.json'), path.join(d, 'sessions-link.txt'));
  fs.linkSync(named, path.join(d, 'named-link.txt'));
  const cookie = (/connect\.sid=[^"]+/.exec(fs.readFileSync(path.join(AGENT.home, 'sessions.json'), 'utf8')) || [''])[0];
  // Review round 2, R2-5: a link in the home to a file outside it makes that file the CLI's own, by its own name.
  const outside = path.join(work({ 'linked.txt': 'marker-linked-6f2' }), 'linked.txt');
  const homeLink = path.join(AGENT.home, 'linked-notes');
  fs.symlinkSync(outside, homeLink);
  try {
    refusedOwn(await ext(['graph', 'echo-write', '--text-file', 'sessions-link.txt'], { cwd: d }), 'a hard link to sessions.json', [cookie]);
    refusedOwn(await ext(['graph', 'echo-write', '--text-file', 'named-link.txt'], { cwd: d }), 'a hard link to keys/other', ['marker-named-3d8']);
    refusedOwn(await ext(['graph', 'echo-write', '--text-file', outside], { cwd: d }), 'a file outside the home that a link in the home names', ['marker-linked-6f2']);
  } finally {
    fs.rmSync(keysDir, { recursive: true, force: true });
    fs.rmSync(homeLink, { force: true });
  }
});

test('FV28 [AC2, review round 1 finding 7]: the external CLI touches standard input only when a file form reads it: not for a call with no file form, a file form naming a file, or a usage error found before the read', async () => {
  await ready();
  const { main } = require(EXT_MAIN);
  const d = work({ 'a.txt': `a${NL}` });
  const env = { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: AGENT.home, ...AGENT.env };
  const back = process.cwd();
  const runWith = async (args) => {
    let touched = 0, stdout = '', stderr = '';
    const io = {
      get stdin() { touched++; return piped(`piped${NL}`); },
      stdout: { write: (s) => { stdout += s; } },
      stderr: { write: (s) => { stderr += s; } },
    };
    process.chdir(d);
    try { return { code: await main(args, io, env), touched, stdout, stderr }; } finally { process.chdir(back); }
  };
  for (const [why, args, code] of [
    ['no file form', ['graph', 'echo-write', '--text', 'plain'], 0],
    ['a file form naming a file', ['graph', 'echo-write', '--text-file', 'a.txt'], 0],
    ['no path', ['graph', 'echo-write', '--text-file'], 2],
    ['an input given both ways', ['graph', 'echo-write', '--tags', 'x', '--tags-file', '-'], 2],
    ['two inputs from standard input', ['graph', 'echo-write', '--text-file', '-', '--tags-file', '-'], 2],
    ['standard input with a file body', ['graph', 'take-file', '--note-file', '-'], 2],
  ]) {
    const r = await runWith(args);
    assert(r.code === code && r.touched === 0, `${why}: exit ${code}, standard input untouched; exit ${r.code}, touched ${r.touched} times; stderr ${show(r.stderr.slice(-300))}`);
  }
  const read = await runWith(['graph', 'echo-write', '--text-file', '-']);
  assert(read.code === 0 && read.touched > 0, `--text-file - reads it; exit ${read.code}, touched ${read.touched}; stderr ${show(read.stderr.slice(-300))}`);
});

// ── Review round 2 ────────────────────────────────────────────────────────────────────────────────────────────────

test('FV29 [AC2, AC9, review round 2 R2-1]: the key files are listed only when a file form is read: a call with no file form, or a usage error found before a read, lists none and answers beside a config.json that isn\'t JSON; a call that reads two files lists them once and sends', async () => {
  await ready();
  const { main } = require(EXT_MAIN);
  const identity = require(path.join(CLI_DIR, 'src/identity.js'));
  const home = path.join(fs.realpathSync(tmp('fv-badconfig-')), 'tapestry-home');
  fs.mkdirSync(home, { mode: 0o700 });
  fs.writeFileSync(path.join(home, 'config.json'), '{ not json');
  const d = work({ 'a.txt': `a${NL}`, 'c.txt': `c${NL}` });
  const env = { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: home, TAPESTRY_INSTANCE: INST.url, TAPESTRY_SECRET_KEY: ADMIN.nsec };
  const original = identity.keyFilesOf;
  let listed = 0;
  identity.keyFilesOf = (...a) => { listed++; return original(...a); };
  const back = process.cwd();
  const runWith = async (args) => {
    listed = 0;
    let stdout = '', stderr = '';
    const io = { get stdin() { return piped(`piped${NL}`); }, stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } };
    process.chdir(d);
    try { return { code: await main(args, io, env), listed, stdout, stderr }; } finally { process.chdir(back); }
  };
  try {
    for (const [why, args, code] of [
      ['no file form', ['graph', 'echo-write', '--text', 'plain'], 0],
      ['no path', ['graph', 'echo-write', '--text-file'], 2],
      ['an input given both ways', ['graph', 'echo-write', '--tags', 'x', '--tags-file', 'a.txt'], 2],
      ['two inputs from standard input', ['graph', 'echo-write', '--text-file', '-', '--tags-file', '-'], 2],
      ['standard input with a file body', ['graph', 'take-file', '--note-file', '-'], 2],
    ]) {
      const m = INST.mark();
      const r = await runWith(args);
      assert(r.code === code && r.listed === 0, `${why}: exit ${code} and no key file listed; exit ${r.code}, listed ${r.listed} times; stderr ${show(r.stderr.slice(-300))}`);
      if (code === 0) assert(lastCall(INST.since(m), ECHO_WRITE).body.text === 'plain', `${why}: the call is sent as before`);
    }
    const m = INST.mark();
    const two = await runWith(['graph', 'echo-write', '--tags-file', 'a.txt', '--tags-file', 'c.txt']);
    assert(two.code === 0 && two.listed === 1, `two files: exit 0, the key files listed once; exit ${two.code}, listed ${two.listed} times; stderr ${show(two.stderr.slice(-300))}`);
    assert(same(lastCall(INST.since(m), ECHO_WRITE).body, { tags: ['a', 'c'] }), 'two files: both are sent, the broken config.json naming no key file');
  } finally {
    identity.keyFilesOf = original;
  }
});

test('FV30 [AC9, review round 2 R2-2]: the home is walked once in a call, however many files the call reads, and a link back into it is not walked again, in both copies of resolveValues', async () => {
  const home = fs.realpathSync(tmp('fv-walkhome-'));
  fs.mkdirSync(path.join(home, 'keys'));
  fs.writeFileSync(path.join(home, 'keys', 'k'), 'marker-walk-2a9');
  // A link back to the home: each folder is still listed once.
  fs.symlinkSync(home, path.join(home, 'keys', 'back'));
  const d = work({ 'a.txt': `a${NL}`, 'b.txt': `b${NL}`, 'c.txt': `c${NL}` });
  const args = ['--text-file', 'a.txt', '--tags-file', 'b.txt', '--tags-file', 'c.txt'];
  for (const [who, mod] of [['the external CLI', require(path.join(CLI_DIR, 'src/flags.js'))], ['the command inside', require(INTERNAL_CLI)]]) {
    const readdir = fs.readdirSync;
    let walks = 0;
    let listings = 0;
    fs.readdirSync = function counted(p, ...rest) {
      const at = path.resolve(String(p));
      if (at === home) walks++;
      if (at === home || at.startsWith(home + path.sep)) listings++;
      return readdir.call(this, p, ...rest);
    };
    let r;
    try {
      r = await mod.resolveValues(mod.parseFlags(args).inputs, {
        declared: ['text', 'count', 'flag', 'tags'], cwd: d, guarded: { home, keyFiles: [] }, words: 'tapestry graph echo-write', operation: 'graph echo-write',
      });
    } finally {
      fs.readdirSync = readdir;
    }
    assert(r.inputs && r.inputs.text === 'a' && same(r.inputs.tags, ['b', 'c']), `${who}: the three files are read; got ${show(r)}`);
    assert(walks === 1, `${who}: the home is listed once for three files; listed ${walks} times`);
    assert(listings === 2, `${who}: the home and its keys folder are each listed once, the link back to the home not followed again; ${listings} listings`);
  }
});

test('FV31 [AC6, AC8, review round 2 R2-3]: a link to /dev/stdin, and a FIFO on standard input named by its path, are standard input: read once and kept for a file body, in both commands; the link alone reads what - reads', async () => {
  await ready();
  const d = work({ 'hello.txt': `hello${NL}` });
  fs.symlinkSync('/dev/stdin', path.join(d, 'in'));
  const ONCE = '--text-file and --tags-file both read standard input (-), which is read once. Give one of them a file.';
  const two = await ext(['graph', 'echo-write', '--text-file', '-', '--tags-file', 'in'], { cwd: d, stdin: { text: 'marker-stdin-4e7' }, timeoutMs: 15000 });
  usageAt(two, ECHO_WRITE, '- and a link to /dev/stdin');
  assert(two.r.stderr.includes(ONCE), `- and a link to /dev/stdin read standard input twice; ${said(two.r)}`);
  assert(!holds(two.reqs, 'marker-stdin-4e7'), 'the piped text is in no request');
  // A link to the link, and a link to /dev/fd/0. On Linux standard input from a spawn is a socket: opening /dev/stdin
  // on it fails ENXIO and its real path is socket:[n], so each hop of the link is read before anything is opened.
  fs.symlinkSync('in', path.join(d, 'in2'));
  fs.symlinkSync('/dev/fd/0', path.join(d, 'fd0'));
  for (const name of ['in2', 'fd0']) {
    const r = await ext(['graph', 'echo-write', '--text-file', '-', '--tags-file', name], { cwd: d, stdin: { text: 'marker-stdin-4e7' }, timeoutMs: 15000 });
    usageAt(r, ECHO_WRITE, `- and ${name}`);
    assert(r.r.stderr.includes(ONCE), `- and ${name} read standard input twice; ${said(r.r)}`);
    assert(!holds(r.reqs, 'marker-stdin-4e7'), `with ${name}, the piped text is in no request`);
  }
  const chain = await ext(['graph', 'echo-write', '--text-file', 'in2'], { cwd: d, stdin: { text: `hello${NL}` }, timeoutMs: 15000 });
  assert(chain.r.code === 0 && lastCall(chain.reqs, ECHO_WRITE).body.text === 'hello', `a link to a link to /dev/stdin alone sends the piped text; ${said(chain.r)}`);
  const body = await ext(['graph', 'take-file', '--note-file', 'in'], { cwd: d, stdin: { text: 'marker-stdin-4e7' }, timeoutMs: 15000 });
  usageAt(body, TAKE_FILE, 'a link to /dev/stdin with a file body');
  assert(body.r.stderr.includes("graph take-file takes a file as its body, and standard input is kept for it, so --note-file can't read in. Give it a file: --note-file <path>."), `standard input is kept for the file; ${said(body.r)}`);
  const alone = await ext(['graph', 'echo-write', '--text-file', 'in'], { cwd: d, stdin: { text: `hello${NL}` }, timeoutMs: 15000 });
  assert(alone.r.code === 0 && lastCall(alone.reqs, ECHO_WRITE).body.text === 'hello', `a link to /dev/stdin alone sends the piped text; ${said(alone.r)}`);
  const inBody = await insideChild(['graph', 'take-file', '--note-file', 'in'], { cwd: d, stdinFile: path.join(d, 'hello.txt'), timeoutMs: 15000 });
  assert(inBody.code === 2 && inBody.stdout === '' && inBody.stderr.includes("so --note-file can't read in."), `inside, a link to /dev/stdin with a file body is refused; ${said(inBody)}`);

  // A FIFO on standard input, named by its path: no name says it is standard input, so the opened file is compared
  // with descriptor 0. The FIFO is held open for writing here, so a read of it would never end.
  const fifo = path.join(d, 'fifo');
  if (spawnSync('mkfifo', [fifo]).status !== 0) { console.log('        note: no mkfifo here, so the FIFO rows are skipped'); return; }
  const fd = fs.openSync(fifo, fs.constants.O_RDWR);
  try {
    const f2 = await ext(['graph', 'echo-write', '--text-file', '-', '--tags-file', 'fifo'], { cwd: d, stdin: { fd }, timeoutMs: 10000 });
    usageAt(f2, ECHO_WRITE, '- and the FIFO on standard input');
    assert(!f2.r.timedOut && f2.r.stderr.includes(ONCE), `- and the FIFO read standard input twice; ${said(f2.r)}`);
    const twice = await ext(['graph', 'echo-write', '--tags-file', 'fifo', '--tags-file', '-'], { cwd: d, stdin: { fd }, timeoutMs: 10000 });
    usageAt(twice, ECHO_WRITE, 'the FIFO and - on one input');
    assert(!twice.r.timedOut && twice.r.stderr.includes('--tags-file reads standard input (-) twice, and it is read once.'), `one input reads standard input twice; ${said(twice.r)}`);
    const fb = await ext(['graph', 'take-file', '--note-file', 'fifo'], { cwd: d, stdin: { fd }, timeoutMs: 10000 });
    usageAt(fb, TAKE_FILE, 'the FIFO on standard input with a file body');
    assert(!fb.r.timedOut && fb.r.stderr.includes("so --note-file can't read fifo. Give it a file: --note-file <path>."), `standard input is kept for the file; ${said(fb.r)}`);
  } finally {
    fs.closeSync(fd);
  }
});

test('FV32 [AC9, review round 2 R2-4]: where the file system ignores letter case, the home typed in other capitals is the home: a file in a linked folder that can\'t be listed is refused', async () => {
  await ready();
  if (isRoot()) { console.log('        note: running as root, so this case is skipped'); return; }
  const parent = fs.realpathSync(tmp('fv-casehome-'));
  const home = path.join(parent, 'tapestry-home');
  const vault = path.join(parent, 'vault');
  fs.mkdirSync(home, { mode: 0o700 });
  fs.mkdirSync(vault, { mode: 0o700 });
  fs.symlinkSync(vault, path.join(home, 'keys'));
  fs.writeFileSync(path.join(vault, 'other'), 'marker-case-8b1');
  const upper = path.join(parent, 'TAPESTRY-HOME');
  let ignoresCase = false;
  try { ignoresCase = fs.statSync(upper).ino === fs.statSync(home).ino; } catch { ignoresCase = false; }
  if (!ignoresCase) { console.log('        note: this file system tells letter case apart, so this case is skipped'); return; }
  const d = work();
  const signed = await ext(['whoami'], { cwd: d, home });
  assert(signed.r.code === 0, `the home signs in; ${said(signed.r)}`);
  fs.chmodSync(vault, 0o300);
  try {
    for (const typed of [path.join(upper, 'keys', 'other'), path.join(parent, 'Tapestry-Home', 'KEYS', 'other')]) {
      refusedOwn(await ext(['graph', 'echo-write', '--text-file', typed], { cwd: d, home }), `${typed}, in a linked folder that can't be listed`, ['marker-case-8b1']);
    }
  } finally {
    fs.chmodSync(vault, 0o700);
  }
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
