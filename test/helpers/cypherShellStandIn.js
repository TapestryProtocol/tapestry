'use strict';
/**
 * A stand-in for child_process, for story security-auth-exposure #13 (one helper runs cypher-shell).
 * Test-only; test/one-helper-runs-cypher-shell.test.js uses it in its own process, and as a preload
 * (`node -r <this file> <script>`) for the scripts it runs in a child.
 *
 * install(rules)  replaces exec, execSync, execFile, execFileSync and spawn on the child_process module with recorders
 *                 and returns the stand-in. Each call is recorded ({ fn, command | file + args, options, input }) and
 *                 answered from the rules: the first rule whose `match` (a RegExp source) matches the call's text
 *                 answers it. A call no rule matches answers '' (a cypher-shell call answers 'count\n0\n').
 *                 A rule answers { stdout } or fails with { fail: <kind>, stderr? }. The kinds:
 *                   missing      the program isn't there (through a shell: exit 127; without one: ENOENT)
 *                   exit         exit 1 with the rule's stderr
 *                   silent       exit 1 with nothing on stderr
 *                   timeout      the call's timeout killed it (SIGTERM)
 *                   signal       killed by SIGKILL
 *                   maxbuffer    stdout passed the buffer limit
 *                 A failure is built the way Node builds it, with message, cmd, spawnargs, stdout and stderr on the
 *                 error where Node puts them.
 *                 A cypher-shell call started without a shell whose environment holds both NEO4J_ADDRESS and
 *                 NEO4J_URI exits 1 before any rule is read, as cypher-shell 5 does.
 * uninstall()     puts the real functions back.
 *
 * As a preload it reads CSI_SCENARIO (a JSON file: { rules, record, fakeRoot, now }): it installs itself with those
 * rules, writes the calls to the `record` file when the process exits, pins Date.now to `now`, and sends every fs path
 * under /var/lib/, /var/log/ or /etc/ to the same path under `fakeRoot`, so a script written for the server runs in a temp folder.
 */

const fs = require('fs');
const path = require('path');
const util = require('util');
const childProcess = require('child_process');
const { EventEmitter } = require('events');

const REAL = {};
for (const k of ['exec', 'execSync', 'execFile', 'execFileSync', 'spawn']) REAL[k] = childProcess[k];

const state = { rules: [], calls: [] };

const isCypher = (call) => (call.file ? path.basename(call.file) === 'cypher-shell' : /\bcypher-shell\b/.test(call.command));
const commandLine = (call) => (call.file ? [call.file, ...(call.args || [])].join(' ') : call.command);
const textOf = (call) => `${commandLine(call)}\n${call.input || ''}`;

// cypher-shell 5 refuses to start when its environment holds both NEO4J_ADDRESS and NEO4J_URI (and no -a is given).
const BOTH_ADDRESSES = 'Specify one or none of environment variables NEO4J_ADDRESS and NEO4J_URI\n';

function answerFor(call) {
  const env = call.options && call.options.env;
  if (call.cypher && call.file && env && env.NEO4J_ADDRESS !== undefined && env.NEO4J_URI !== undefined) {
    return { fail: 'exit', stderr: BOTH_ADDRESSES };
  }
  for (const rule of state.rules) {
    if (rule.cypher === true && !call.cypher) continue;
    if (rule.cypher === false && call.cypher) continue;
    if (new RegExp(rule.match || '').test(textOf(call))) return rule;
  }
  return { stdout: call.cypher ? 'count\n0\n' : '' };
}

/** The error Node gives for this failure, for an async (callback) call or a sync one. */
function nodeFailure(call, rule, sync) {
  const cmd = commandLine(call);
  const viaShell = !call.file;
  const prog = viaShell ? '/bin/sh' : call.file;
  const spawnargs = viaShell ? ['-c', call.command] : (call.args || []);
  const kind = rule.fail;
  let stderr = rule.stderr || '';
  if (kind === 'silent' || kind === 'timeout' || kind === 'signal' || kind === 'maxbuffer') stderr = '';
  const failed = (status, signal, text) => {
    const msg = sync ? `Command failed: ${cmd}${text ? `\n${text}` : ''}` : `Command failed: ${cmd}\n${text}`;
    const err = new Error(msg);
    if (sync) Object.assign(err, { status, signal, output: [null, '', text], pid: 4242, stdout: '', stderr: text });
    else Object.assign(err, { code: status, killed: false, signal, cmd });
    return { err, stderr: text };
  };
  const errno = (code, num, text = '') => {
    const err = new Error(`${sync ? 'spawnSync' : 'spawn'} ${prog} ${code}`);
    Object.assign(err, { errno: num, code, syscall: `${sync ? 'spawnSync' : 'spawn'} ${prog}`, path: prog, spawnargs });
    if (sync) Object.assign(err, { status: null, signal: code === 'ENOENT' ? null : 'SIGTERM', output: [null, '', text], pid: 4242, stdout: '', stderr: text });
    else err.cmd = cmd;
    return { err, stderr: text };
  };
  switch (kind) {
    case 'missing':
      return viaShell ? failed(127, null, `/bin/sh: 1: cypher-shell: not found\n${stderr}`) : errno('ENOENT', -2);
    case 'exit':
    case 'silent':
      return failed(1, null, stderr);
    case 'timeout': {
      if (sync) return errno('ETIMEDOUT', -60);
      const r = failed(null, 'SIGTERM', '');
      r.err.killed = true;
      return r;
    }
    case 'signal':
      return failed(null, 'SIGKILL', '');
    case 'maxbuffer': {
      if (sync) return errno('ENOBUFS', -55);
      const err = new RangeError('stdout maxBuffer length exceeded');
      Object.assign(err, { code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER', cmd });
      return { err, stderr: '' };
    }
    default:
      throw new Error(`cypherShellStandIn: no failure kind ${kind}`);
  }
}

function record(fn, fields) {
  const call = { fn, ...fields, input: fields.input || '' };
  call.cypher = isCypher(call);
  const o = fields.options || {};
  call.options = {
    shell: o.shell, timeout: o.timeout, maxBuffer: o.maxBuffer, encoding: o.encoding,
    stdio: Array.isArray(o.stdio) ? o.stdio.map((s) => (typeof s === 'number' ? 'fd' : s)) : o.stdio,
    env: o.env ? { ...o.env } : undefined,
  };
  state.calls.push(call);
  return call;
}

function fakeChild(call) {
  const child = new EventEmitter();
  child.stdin = {
    write(d) { call.input += String(d); return true; },
    end(d) { if (d !== undefined && d !== null) call.input += String(d); },
    on() { return this; }, once() { return this; },
  };
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.pid = 4242;
  child.kill = () => true;
  return child;
}

function splitArgs(a, b, c) {
  let options = {};
  let cb;
  if (typeof a === 'function') cb = a; else { options = a || {}; cb = typeof b === 'function' ? b : c; }
  return { options, cb };
}

function asyncAnswer(call, cb) {
  setImmediate(() => {
    const rule = answerFor(call);
    if (!rule.fail) { if (cb) cb(null, rule.stdout || '', ''); return; }
    const { err, stderr } = nodeFailure(call, rule, false);
    if (cb) cb(err, '', stderr);
  });
}

function syncAnswer(call, options) {
  if (options && options.input !== undefined) call.input = String(options.input);
  const rule = answerFor(call);
  if (rule.fail) { const { err } = nodeFailure(call, rule, true); throw err; }
  const out = rule.stdout || '';
  const fd = Array.isArray(options && options.stdio) ? options.stdio[1] : undefined;
  if (typeof fd === 'number') { fs.writeSync(fd, out); return null; }
  const enc = options && options.encoding;
  return enc && enc !== 'buffer' ? out : Buffer.from(out);
}

function standInExec(command, a, b) {
  const { options, cb } = splitArgs(a, b);
  const call = record('exec', { command, options });
  asyncAnswer(call, cb);
  return fakeChild(call);
}
standInExec[util.promisify.custom] = (command, options) => new Promise((resolve, reject) => {
  standInExec(command, options || {}, (err, stdout, stderr) => (err ? reject(Object.assign(err, { stdout, stderr })) : resolve({ stdout, stderr })));
});

function standInExecFile(file, args, a, b) {
  if (!Array.isArray(args)) { b = a; a = args; args = []; }
  const { options, cb } = splitArgs(a, b);
  const call = record('execFile', { file, args: [...args], options });
  asyncAnswer(call, cb);
  return fakeChild(call);
}
standInExecFile[util.promisify.custom] = (file, args, options) => new Promise((resolve, reject) => {
  standInExecFile(file, args || [], options || {}, (err, stdout, stderr) => (err ? reject(Object.assign(err, { stdout, stderr })) : resolve({ stdout, stderr })));
});

function standInExecSync(command, options = {}) {
  const call = record('execSync', { command, options });
  return syncAnswer(call, options);
}

function standInExecFileSync(file, args, options) {
  if (!Array.isArray(args)) { options = args; args = []; }
  const call = record('execFileSync', { file, args: [...args], options: options || {} });
  return syncAnswer(call, options || {});
}

function standInSpawn(file, args, options) {
  if (!Array.isArray(args)) { options = args; args = []; }
  const call = record('spawn', { file, args: [...(args || [])], options: options || {} });
  const child = fakeChild(call);
  setImmediate(() => {
    const rule = answerFor(call);
    if (!rule.fail && rule.stdout) child.stdout.emit('data', Buffer.from(rule.stdout));
    child.emit('exit', rule.fail ? 1 : 0, null);
    child.emit('close', rule.fail ? 1 : 0, null);
  });
  return child;
}

function install(rules = []) {
  state.rules = rules;
  state.calls = [];
  childProcess.exec = standInExec;
  childProcess.execSync = standInExecSync;
  childProcess.execFile = standInExecFile;
  childProcess.execFileSync = standInExecFileSync;
  childProcess.spawn = standInSpawn;
  return api;
}

function uninstall() { Object.assign(childProcess, REAL); }

function setRules(rules) { state.rules = rules || []; }
function takeCalls() { const c = state.calls; state.calls = []; return c; }

/** Send fs paths under /var/lib/, /var/log/ and /etc/ to fakeRoot, for a script that writes where a server would. */
function rerootFs(fakeRoot) {
  const reroot = (p) => {
    if (typeof p !== 'string' || p.startsWith(fakeRoot)) return p;
    if (/^\/(var\/lib|var\/log|etc)\//.test(p)) return path.join(fakeRoot, p);
    return p;
  };
  const one = ['existsSync', 'readFileSync', 'writeFileSync', 'appendFileSync', 'mkdirSync', 'unlinkSync', 'statSync',
    'accessSync', 'createReadStream', 'createWriteStream', 'openSync', 'readdirSync', 'rmSync', 'mkdir', 'readdir',
    'unlink', 'writeFile', 'readFile', 'access', 'stat', 'appendFile', 'chmodSync', 'chownSync'];
  for (const k of one) {
    const real = fs[k];
    if (typeof real !== 'function') continue;
    fs[k] = function rerooted(p, ...rest) { return real.call(fs, reroot(p), ...rest); };
  }
  for (const k of ['mkdir', 'readdir', 'unlink', 'writeFile', 'readFile', 'access', 'stat', 'appendFile']) {
    const real = fs.promises[k];
    fs.promises[k] = function rerooted(p, ...rest) { return real.call(fs.promises, reroot(p), ...rest); };
  }
}

const api = { install, uninstall, setRules, takeCalls, rerootFs, commandLine, REAL };
module.exports = api;

// As a preload: install from the scenario file the parent names.
if (process.env.CSI_SCENARIO && require.main !== module) {
  const scenario = JSON.parse(fs.readFileSync(process.env.CSI_SCENARIO, 'utf8'));
  if (scenario.fakeRoot) rerootFs(scenario.fakeRoot);
  if (scenario.now) Date.now = () => scenario.now;
  install(scenario.rules || []);
  process.on('exit', () => {
    if (scenario.record) fs.writeFileSync(scenario.record, JSON.stringify(state.calls));
  });
}
