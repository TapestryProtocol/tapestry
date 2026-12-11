'use strict';
/**
 * Story security-auth-exposure #14: a failure answer is a fixed sentence. The two host-state reads (AC-6, AC-7).
 *   Story: engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md
 *   Plan:  engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.test-plan.md
 *   ADR:   engineering-team/decisions/security-auth-exposure/0008-failure-answers-are-fixed-sentences.md (Decision 7)
 *
 * GET /api/task-watchdog/orphaned-processes and GET /api/task-dashboard/state, called as the owner with child_process
 * replaced by test/helpers/failingChildProcess.js. A running process's arguments hold a marker, and a snapshot written
 * by the old code holds one. Neither read answers the marker, no log line holds it, their child process starts without
 * a shell, and with the snapshot missing the dashboard read answers its "State file not available" body and starts no
 * child process. processLabel (src/lib/process-label.js) gives each process a label from a closed list; the gatherer
 * (src/manage/taskQueue/systemStateGatherer.js) writes labels, and `unavailable` where a read failed.
 *
 * Stack-free: nothing is started; /etc/brainstorm.conf is answered from a temp file; every folder is a temp one.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const standIn = require('./helpers/failingChildProcess');

const ROOT = path.resolve(__dirname, '..');
const NL = '\n';
const LABELS = new Set(['cypher-shell', 'neo4j', 'strfry', 'brainstorm script', 'other']);

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const MARK = `Mk${crypto.randomBytes(10).toString('hex')}`;
const MARK_TEXT = `${MARK} $HOME;|&'"<>`;

/* ─────────────── the machine the reads see ─────────────── */

const DIR = path.join(os.tmpdir(), `host-state-reads-${crypto.randomBytes(6).toString('hex')}`);
const LOG_DIR = path.join(DIR, 'log');
const QUEUE_DIR = path.join(LOG_DIR, 'taskQueue');
const CONF = [
  `BRAINSTORM_LOG_DIR=${LOG_DIR}`,
  `BRAINSTORM_MODULE_MANAGE_DIR=${path.join(ROOT, 'src/manage')}`,
  `BRAINSTORM_BASE_DIR=${DIR}`,
  `BRAINSTORM_MODULE_BASE_DIR=${ROOT}`,
  '',
].join(NL);
const ENV_KEYS = ['BRAINSTORM_LOG_DIR', 'BRAINSTORM_CONF_PATH'];
const realRead = fs.readFileSync;
const realExists = fs.existsSync;
let savedEnv = null;

/**
 * Everything the suite changes outside itself happens here, inside run(), and teardown() puts it back: the temp
 * folders, the two environment keys, /etc/brainstorm.conf answered from the temp conf, and the child_process stand-in.
 */
function setup() {
  fs.mkdirSync(QUEUE_DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, 'brainstorm.conf'), CONF);
  savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  process.env.BRAINSTORM_LOG_DIR = LOG_DIR;
  process.env.BRAINSTORM_CONF_PATH = path.join(DIR, 'brainstorm.conf');
  // The code reads /etc/brainstorm.conf by that name: answer it from the temp conf, and nothing else.
  fs.readFileSync = function readFileSync(p, ...rest) {
    if (p === '/etc/brainstorm.conf') return realRead.call(fs, path.join(DIR, 'brainstorm.conf'), ...rest);
    return realRead.call(fs, p, ...rest);
  };
  fs.existsSync = function existsSync(p) {
    if (p === '/etc/brainstorm.conf') return true;
    return realExists.call(fs, p);
  };
  standIn.install({ marker: MARK_TEXT, kind: 'exit', stderr: true, rules: [] });
}

function teardown() {
  standIn.uninstall();
  fs.readFileSync = realRead;
  fs.existsSync = realExists;
  if (savedEnv) {
    for (const k of ENV_KEYS) { if (savedEnv[k] === undefined) delete process.env[k]; else process.env[k] = savedEnv[k]; }
    savedEnv = null;
  }
  fs.rmSync(DIR, { recursive: true, force: true });
}

/** The running processes: each one's arguments hold the marker. */
const PROCESSES = [
  { user: 'neo4j', pid: '4101', comm: 'java', args: `/usr/bin/java -cp /var/lib/neo4j/lib/* org.neo4j.server.CommunityEntryPoint --home-dir=/var/lib/neo4j ${MARK}` },
  { user: 'root', pid: '4102', comm: 'cypher-shell', args: `/usr/bin/cypher-shell -a bolt://localhost:7687 -u neo4j -p ${MARK}` },
  { user: 'root', pid: '4103', comm: 'strfry', args: `/usr/local/bin/strfry relay ${MARK}` },
  { user: 'root', pid: '4104', comm: 'node', args: `node /usr/local/lib/node_modules/brainstorm/src/manage/taskQueue/x.js --target ${MARK}` },
  { user: 'root', pid: '4105', comm: 'bash', args: `/bin/bash /usr/local/lib/node_modules/brainstorm/src/algos/processCustomer.sh ${MARK}` },
];

/** What the stand-in answers for the process read, in the columns the call asks for. */
function processRows(call) {
  const args = call.file ? call.args || [] : String(call.command).split(/\s+/);
  const at = args.findIndex((a) => /^-[a-zA-Z]*o$/.test(a));
  const value = (p, f) => ({ pid: p.pid, ppid: '1', user: p.user, uid: '0', '%cpu': '0.5', pcpu: '0.5', '%mem': '1.0', pmem: '1.0', rss: '1000', vsz: '2000', tty: '?', stat: 'S', start: '10:00', time: '0:01', etime: '01:00', comm: p.comm, ucomm: p.comm, args: p.args, command: p.args, cmd: p.args }[f] || '-');
  if (at >= 0) {
    const fields = args.slice(at + 1).join(',').split(',').map((f) => f.trim()).filter(Boolean);
    const names = fields.map((f) => f.replace(/=.*$/, ''));
    const header = fields.some((f) => !f.endsWith('=')) ? `${names.map((n) => n.toUpperCase()).join(' ')}\n` : '';
    return header + PROCESSES.map((p) => names.map((n) => value(p, n)).join(' ')).join(NL) + NL;
  }
  return `USER PID %CPU %MEM VSZ RSS TTY STAT START TIME COMMAND\n${PROCESSES.map((p) => `${p.user} ${p.pid} 0.5 1.0 2000 1000 ? S 10:00 0:01 ${p.args}`).join(NL)}\n`;
}
const READ_PROCESSES = '^(?:/bin/|/usr/bin/)?ps\\b';
const UPTIME = { match: '^(?:/usr/bin/)?uptime\\b', stdout: ' 10:00:00 up 1 day,  1 user,  load average: 0.10, 0.20, 0.30\n' };

/** Run fn with the stand-in answering this way; what it answered, logged and started. */
async function called(rules, fn) {
  standIn.setScenario({ marker: MARK_TEXT, kind: 'exit', stderr: true, rules });
  standIn.takeCalls();
  const logged = [];
  const realOut = process.stdout.write;
  const realErr = process.stderr.write;
  process.stdout.write = function write(c, ...r) { logged.push(String(c)); const cb = r.find((x) => typeof x === 'function'); if (cb) cb(); return true; };
  process.stderr.write = function write(c, ...r) { logged.push(String(c)); const cb = r.find((x) => typeof x === 'function'); if (cb) cb(); return true; };
  const res = {
    statusCode: 200,
    body: undefined,
    status(n) { this.statusCode = n; return this; },
    json(b) { this.body = b; return this; },
    send(b) { this.body = b; return this; },
  };
  const req = { method: 'GET', session: { authenticated: true, pubkey: 'ab'.repeat(32) }, query: {}, params: {}, headers: {} };
  try {
    await fn(req, res);
  } finally {
    process.stdout.write = realOut;
    process.stderr.write = realErr;
  }
  const gathererLog = realExists.call(fs, path.join(QUEUE_DIR, 'stateGatherer.log')) ? realRead.call(fs, path.join(QUEUE_DIR, 'stateGatherer.log'), 'utf8') : '';
  return { res, text: JSON.stringify(res.body === undefined ? null : res.body), logged: logged.join('') + gathererLog, calls: standIn.takeCalls() };
}

/** Every `command` field in an answer. */
function commandFields(value, out = []) {
  if (Array.isArray(value)) value.forEach((v) => commandFields(v, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) { if (k === 'command' && typeof v === 'string') out.push(v); else commandFields(v, out); }
  return out;
}
const processCalls = (calls) => calls.filter((c) => new RegExp(READ_PROCESSES).test(c.file ? [c.file, ...(c.args || [])].join(' ') : c.command));

const orphaned = () => require(path.join(ROOT, 'src/api/task-watchdog/queries/orphaned-processes.js')).handleOrphanedProcesses;
const dashboard = () => require(path.join(ROOT, 'src/api/taskDashboard/getTaskDashboardState.js'));
const STATE_FILE = path.join(QUEUE_DIR, 'fullSystemState.json');
const EVENTS_FILE = path.join(QUEUE_DIR, 'events.jsonl');

/* ─────────────── processLabel ─────────────── */

function label() {
  const file = path.join(ROOT, 'src/lib/process-label.js');
  if (!realExists.call(fs, file)) throw new Error('src/lib/process-label.js does not exist yet');
  const { processLabel } = require(file);
  assert(typeof processLabel === 'function', 'src/lib/process-label.js does not export processLabel');
  return processLabel;
}

test('AC-6 processLabel gives each process a label from the closed list', () => {
  const processLabel = label();
  const cases = [
    [['/usr/bin/cypher-shell', '-a', 'bolt://localhost:7687', '-p', MARK], 'cypher-shell'],
    [['cypher-shell', '--format', 'plain'], 'cypher-shell'],
    [['/usr/bin/java', '-cp', '/var/lib/neo4j/lib/*', 'org.neo4j.server.CommunityEntryPoint', MARK], 'neo4j'],
    [['/usr/local/bin/strfry', 'relay', MARK], 'strfry'],
    [['strfry', 'router', '/etc/strfry-router.config'], 'strfry'],
    [['node', '/usr/local/lib/node_modules/brainstorm/src/manage/taskQueue/x.js', MARK], 'brainstorm script'],
    [['/bin/bash', '/usr/local/lib/node_modules/brainstorm/src/algos/processCustomer.sh', MARK], 'brainstorm script'],
    [['/usr/sbin/sshd', '-D', MARK], 'other'],
    [[], 'other'],
    // A Brainstorm file named by a relative path is not one: only an absolute path names the install.
    [['node', 'usr/local/lib/node_modules/brainstorm/src/manage/x.js'], 'other'],
    [['node', './brainstorm/src/manage/x.js'], 'other'],
    [['/usr/bin/python3', '/usr/local/lib/node_modules/brainstorm/src/algos/x.py'], 'brainstorm script'],
  ];
  for (const [args, want] of cases) {
    const got = processLabel(args);
    assert(got === want, `${JSON.stringify(args.map((a) => (a === MARK ? '<marker>' : a)))}: ${JSON.stringify(got)}, wanted ${want}`);
  }
});

test('AC-6 processLabel answers only labels, whatever it is given, and logs nothing', async () => {
  const processLabel = label();
  const odd = [[MARK], [`${MARK} cypher-shell`], ['neo4j', MARK], [MARK_TEXT], [''], ['x'.repeat(5000)], [`brainstorm${MARK}`]];
  const got = await called([], () => { for (const a of odd) { const l = processLabel(a); assert(LABELS.has(l), `${JSON.stringify(a).slice(0, 80)} gave ${JSON.stringify(l)}`); } });
  assert(!got.logged.includes(MARK), 'processLabel logged an argument');
});

/* ─────────────── the orphaned-process read ─────────────── */

function writeEvents() {
  const now = new Date().toISOString();
  fs.writeFileSync(EVENTS_FILE, [
    { timestamp: now, taskName: 'fa-task', target: 'owner', eventType: 'TASK_START', metadata: { pid: 4104 } },
    { timestamp: now, taskName: 'fa-task', target: 'owner', eventType: 'TASK_END', metadata: {} },
  ].map((e) => JSON.stringify(e)).join(NL) + NL);
}

test('AC-6 the orphaned-process read answers labels, not arguments, and logs none', async () => {
  writeEvents();
  const got = await called([{ match: READ_PROCESSES, stdout: processRows }, UPTIME], (req, res) => orphaned()(req, res));
  assert(!got.text.includes(MARK), `the answer holds the marker: ${got.text.slice(0, 300)}`);
  assert(!got.logged.includes(MARK), 'a log line holds the marker');
  const commands = commandFields(got.res.body);
  assert(commands.length > 0, `the answer lists no process (status ${got.res.statusCode}): ${got.text.slice(0, 200)}`);
  const bad = commands.filter((c) => !LABELS.has(c));
  assert(bad.length === 0, `command fields that are not labels: ${bad.map((c) => c.split(MARK).join('<marker>')).join(' | ').slice(0, 300)}`);
});

test('AC-6 the orphaned-process read starts its child process without a shell', async () => {
  writeEvents();
  const got = await called([{ match: READ_PROCESSES, stdout: processRows }, UPTIME], (req, res) => orphaned()(req, res));
  const reads = processCalls(got.calls);
  assert(reads.length >= 1, `no process read was made: ${got.calls.map((c) => c.fn).join(', ')}`);
  const shelled = got.calls.filter((c) => c.shell);
  assert(shelled.length === 0, `started through a shell: ${shelled.map((c) => `${c.fn}(${String(c.command || c.file).split(MARK).join('<marker>').slice(0, 80)})`).join(', ')}`);
});

test('AC-6/AC-7 the orphaned-process read, when its child fails, answers and logs no marker', async () => {
  writeEvents();
  const got = await called([], (req, res) => orphaned()(req, res));
  assert(!got.text.includes(MARK), `the answer holds the marker: ${got.text.slice(0, 300)}`);
  assert(!got.logged.includes(MARK), `a log line holds the marker: ${(got.logged.split(NL).find((l) => l.includes(MARK)) || '').split(MARK_TEXT).join('<marker>').slice(0, 200)}`);
});

test('R22 the orphaned-process read, when reading the events fails, answers a fixed sentence and logs no marker', async () => {
  writeEvents();
  const before = fs.readFileSync;
  fs.readFileSync = function readFileSync(p, ...rest) {
    if (p === EVENTS_FILE) { const e = new Error(`fa read failed ${MARK_TEXT}`); e.stack = `Error: ${e.message}\n    at reader (/srv/${MARK}/x.js:1:1)`; throw e; }
    return before.call(fs, p, ...rest);
  };
  let got;
  try { got = await called([{ match: READ_PROCESSES, stdout: processRows }, UPTIME], (req, res) => orphaned()(req, res)); } finally { fs.readFileSync = before; }
  assert(got.res.statusCode === 500 && got.res.body && got.res.body.error === 'Failed to get orphaned processes', `the answer: ${got.res.statusCode} ${got.text.slice(0, 200)}`);
  assert(!got.text.includes(MARK), `the answer holds the marker: ${got.text.split(MARK).join('<marker>').slice(0, 300)}`);
  assert(!got.logged.includes(MARK), 'a log line holds the marker');
});

/* ─────────────── the dashboard read ─────────────── */

function writeOldSnapshot() {
  fs.writeFileSync(STATE_FILE, JSON.stringify({
    timestamp: new Date().toISOString(),
    customers: { error: `Command failed: fa ${MARK}` },
    taskHistory: {},
    systemHealth: {
      timestamp: new Date().toISOString(),
      neo4j: { status: 'not_implemented' },
      strfry: { status: 'not_implemented' },
      diskSpace: { status: 'error', message: `Command failed: df -h / ${MARK}` },
      memory: { status: 'error', message: `Command failed: free -h ${MARK}` },
      processes: { count: PROCESSES.length, processes: PROCESSES.map((p) => ({ user: p.user, pid: p.pid, cpu: '0.5', mem: '1.0', command: p.args })) },
    },
    failedTasks: [],
    priorityQueue: [],
    taskStatus: [],
  }, null, 2));
}

test('AC-6 the dashboard read, given a snapshot the old code wrote, answers no marker and labels each process', async () => {
  writeOldSnapshot();
  const got = await called([UPTIME], (req, res) => dashboard()(req, res));
  assert(got.res.statusCode === 200, `status ${got.res.statusCode}: ${got.text.slice(0, 200)}`);
  assert(!got.text.includes(MARK), `the answer holds the marker: ${got.text.split(MARK).join('<marker>').slice(0, 300)}`);
  assert(!got.logged.includes(MARK), 'a log line holds the marker');
  const commands = commandFields(got.res.body);
  assert(commands.length === PROCESSES.length && commands.every((c) => LABELS.has(c)), `command fields: ${commands.map((c) => c.split(MARK).join('<marker>')).join(' | ').slice(0, 300)}`);
});

test('AC-6 the dashboard read, with the snapshot missing, answers "State file not available" and starts no child process', async () => {
  fs.rmSync(STATE_FILE, { force: true });
  const got = await called([UPTIME], (req, res) => dashboard()(req, res));
  assert(got.calls.length === 0, `it started ${got.calls.length} child process(es): ${got.calls.map((c) => `${c.fn}(${String(c.command || c.file).slice(0, 60)})`).join(', ')}`);
  assert(got.res.statusCode === 200, `status ${got.res.statusCode}: ${got.text.slice(0, 200)}`);
  const b = got.res.body || {};
  assert(b.error === 'State file not available' && b.customers && b.customers.error === 'State file not available', `the answer: ${got.text.slice(0, 300)}`);
  const keys = Object.keys(b).sort().join(',');
  assert(keys === 'customers,error,failedTasks,priorityQueue,systemHealth,taskHistory,taskStatus,timestamp', `the body keys changed: ${keys}`);
});

/** Events that say a task is running in process 4104, so the events analysis checks whether that process is alive. */
function writeRunningEvents() {
  const now = new Date().toISOString();
  const registry = JSON.parse(realRead.call(fs, path.join(ROOT, 'src/manage/taskQueue/taskRegistry.json'), 'utf8'));
  const taskName = Object.keys(registry.tasks || {})[0];
  fs.writeFileSync(EVENTS_FILE, `${JSON.stringify({ timestamp: now, taskName, pid: 4104, target: 'owner', eventType: 'TASK_START', metadata: { pid: 4104 } })}${NL}`);
}

test('R12 the dashboard read, with a snapshot present, starts no gatherer and nothing through a shell', async () => {
  writeOldSnapshot();
  writeRunningEvents();
  const got = await called([{ match: '\\bps\\b', stdout: '4104\n' }, UPTIME], (req, res) => dashboard()(req, res));
  assert(got.res.statusCode === 200, `status ${got.res.statusCode}: ${got.text.slice(0, 200)}`);
  const text = (c) => (c.file ? [c.file, ...(c.args || [])].join(' ') : String(c.command));
  assert(got.calls.some((c) => /\bps\b/.test(text(c))), `the events analysis checked no running process: ${got.calls.map((c) => text(c).slice(0, 60)).join(', ')}`);
  const shelled = got.calls.filter((c) => c.shell);
  assert(shelled.length === 0, `started through a shell: ${shelled.map((c) => `${c.fn}(${text(c).slice(0, 80)})`).join(', ')}`);
  const gatherers = got.calls.filter((c) => /systemStateGatherer|gatherFullState/.test(text(c)));
  assert(gatherers.length === 0, `started the gatherer: ${gatherers.map((c) => text(c).slice(0, 80)).join(', ')}`);
  // The process check answered: the task whose process is alive reads as running (a pid Node refused would read as stopped).
  const running = JSON.stringify(got.res.body.structuredEvents || {}).match(/"currentlyRunning":(\d+)/);
  assert(running && Number(running[1]) >= 1, `no task reads as running: ${JSON.stringify(got.res.body.structuredEvents || {}).slice(0, 300)}`);
});

test('R19 the dashboard read answers no stored message beside any error status, parse_error included', async () => {
  writeOldSnapshot();
  const state = JSON.parse(realRead.call(fs, STATE_FILE, 'utf8'));
  state.systemHealth.neo4j = { status: 'parse_error', message: `fa could not parse ${MARK}` };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  const got = await called([UPTIME], (req, res) => dashboard()(req, res));
  assert(!got.text.includes(MARK), `the answer holds the marker: ${got.text.split(MARK).join('<marker>').slice(0, 300)}`);
  assert(got.res.body.systemHealth.neo4j.message === 'unavailable', `neo4j: ${JSON.stringify(got.res.body.systemHealth.neo4j)}`);
});

test('R22 the dashboard read, given a snapshot it cannot parse, answers the fallback and logs no marker', async () => {
  fs.writeFileSync(STATE_FILE, `{"customers": ${MARK} not json`);
  const got = await called([UPTIME], (req, res) => dashboard()(req, res));
  assert(got.res.body && got.res.body.error === 'State file not available', `the answer: ${got.text.slice(0, 200)}`);
  assert(!got.text.includes(MARK), 'the answer holds the marker');
  assert(!got.logged.includes(MARK), `a log line holds the marker: ${(got.logged.split(NL).find((l) => l.includes(MARK)) || '').split(MARK).join('<marker>').slice(0, 200)}`);
});

test('R33 the dashboard read, when reading its snapshot throws an error that holds the marker, answers the fallback and logs no marker', async () => {
  writeOldSnapshot();
  const before = fs.readFileSync;
  fs.readFileSync = function readFileSync(p, ...rest) {
    if (p === STATE_FILE) throw new Error(`fa snapshot unreadable ${MARK_TEXT}`);
    return before.call(fs, p, ...rest);
  };
  let got;
  try { got = await called([UPTIME], (req, res) => dashboard()(req, res)); } finally { fs.readFileSync = before; }
  assert(got.res.body && got.res.body.error === 'State file not available', `the answer: ${got.text.slice(0, 200)}`);
  assert(!got.text.includes(MARK), 'the answer holds the marker');
  assert(!got.logged.includes(MARK), `a log line holds the marker: ${(got.logged.split(NL).find((l) => l.includes(MARK)) || '').split(MARK).join('<marker>').slice(0, 200)}`);
  assert(/\[failure\] task dashboard snapshot: unexpected/.test(got.logged), `the failure was not logged: ${got.logged.slice(0, 200)}`);
});

test('R22 the dashboard read, when reading its configuration fails, answers a fixed sentence and logs no marker', async () => {
  writeOldSnapshot();
  const before = fs.readFileSync;
  fs.readFileSync = function readFileSync(p, ...rest) {
    if (p === '/etc/brainstorm.conf') throw new Error(`fa conf unreadable ${MARK_TEXT}`);
    return before.call(fs, p, ...rest);
  };
  let got;
  try { got = await called([UPTIME], (req, res) => dashboard()(req, res)); } finally { fs.readFileSync = before; }
  assert(got.res.statusCode === 500 && got.res.body && got.res.body.error === 'Internal server error', `the answer: ${got.res.statusCode} ${got.text.slice(0, 200)}`);
  assert(!got.text.includes(MARK), `the answer holds the marker: ${got.text.split(MARK).join('<marker>').slice(0, 300)}`);
  assert(!got.logged.includes(MARK), 'a log line holds the marker');
});

/* ─────────────── the gatherer ─────────────── */

function gatherer() {
  const SystemStateGatherer = require(path.join(ROOT, 'src/manage/taskQueue/systemStateGatherer.js'));
  return new SystemStateGatherer();
}

test('AC-6 the gatherer writes labels, never arguments, and starts its child process without a shell', async () => {
  const got = await called([{ match: READ_PROCESSES, stdout: processRows }, UPTIME], async () => { await gatherer().gatherFullState(); });
  const written = realRead.call(fs, STATE_FILE, 'utf8');
  assert(!written.includes(MARK), `the snapshot holds the marker: ${written.split(MARK).join('<marker>').slice(0, 300)}`);
  assert(!got.logged.includes(MARK), 'a log line holds the marker');
  const commands = commandFields(JSON.parse(written));
  assert(commands.length === PROCESSES.length && commands.every((c) => LABELS.has(c)), `command fields: ${commands.map((c) => c.split(MARK).join('<marker>')).join(' | ').slice(0, 300)}`);
  const shelled = processCalls(got.calls).filter((c) => c.shell);
  assert(processCalls(got.calls).length >= 1 && shelled.length === 0, `the process read went through a shell, or was not made: ${got.calls.map((c) => c.fn).join(', ')}`);
});

test('AC-6 the gatherer writes `unavailable` where a read failed, and logs no marker', async () => {
  const got = await called([], async () => { await gatherer().gatherFullState(); });
  const written = realRead.call(fs, STATE_FILE, 'utf8');
  assert(!written.includes(MARK), `the snapshot holds the marker: ${written.split(MARK).join('<marker>').slice(0, 300)}`);
  assert(!got.logged.includes(MARK), 'a log line holds the marker');
  const health = JSON.parse(written).systemHealth || {};
  for (const part of ['diskSpace', 'memory', 'processes']) {
    assert(JSON.stringify(health[part] || null).includes('unavailable'), `systemHealth.${part} does not say unavailable: ${JSON.stringify(health[part] || null).slice(0, 160)}`);
  }
});

test('R22 the gatherer, when reading a customer\'s state fails, writes `unavailable` and logs no marker', async () => {
  const CUSTOMERS = '/var/lib/brainstorm/customers/customers.json';
  const beforeRead = fs.readFileSync;
  const beforeExists = fs.existsSync;
  fs.existsSync = function existsSync(p) { return p === CUSTOMERS ? true : beforeExists.call(fs, p); };
  fs.readFileSync = function readFileSync(p, ...rest) { return p === CUSTOMERS ? JSON.stringify([{ pubkey: 'ab'.repeat(32), name: 'fa' }]) : beforeRead.call(fs, p, ...rest); };
  let out;
  let got;
  try {
    got = await called([], async () => {
      const g = gatherer();
      g.getCustomerLastProcessed = async () => { throw new Error(`fa customer read failed ${MARK_TEXT}`); };
      out = await g.gatherCustomerData();
    });
  } finally { fs.readFileSync = beforeRead; fs.existsSync = beforeExists; }
  assert(out && out.error === 'unavailable', `the customer data: ${JSON.stringify(out).slice(0, 200)}`);
  assert(!got.logged.includes(MARK), `a log line holds the marker: ${(got.logged.split(NL).find((l) => l.includes(MARK)) || '').split(MARK).join('<marker>').slice(0, 200)}`);
});

/* ─────────────── Run ─────────────── */

async function run() {
  console.log(`${NL}--- failure answers: the two host-state reads (epic security-auth-exposure, Story 14) ---`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  try {
    setup();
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
    teardown();
  }
  console.log(`${NL}host-state-reads: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures };
}

if (require.main === module) {
  process.exitCode = 1;
  run().then(({ fail }) => { process.exitCode = fail === 0 ? 0 : 1; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

module.exports = { run };
