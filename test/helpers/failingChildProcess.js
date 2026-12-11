'use strict';
/**
 * A stand-in for child_process whose calls fail with marker text, for story security-auth-exposure #14 (a failure
 * answer is a fixed sentence; ADR security-auth-exposure/0008 Decision 8). Test-only. Install it before any module
 * under test is required, since most of them take `exec` and friends from child_process when they load.
 *
 *   install(scenario)  replaces exec, execSync, execFile, execFileSync, spawn, spawnSync and fork on the child_process
 *                      module, with util.promisify forms for exec and execFile as Node gives them, and returns the api.
 *   setScenario(s)     changes the scenario for the calls that follow.
 *   uninstall()        puts the real functions back.
 *   takeCalls()        the calls recorded since the last take: [{ fn, command | file + args, shell (true for exec and
 *                      execSync, which always start a shell), scope, from,
 *                      outcome }], `from` being the checkout's files on the stack where the call was made
 *   context            an AsyncLocalStorage; a call made inside context.run(store, …) is recorded with store.scope.
 *
 * The scenario: { marker, kind, stderr, rules }.
 *   marker  text every failure carries, in its message, cmd, spawnargs, stdout, stderr and stack. A caller puts shell
 *           characters in it.
 *   kind    how every call no rule answers fails: 'missing' (the program is not there), 'exit' (exit 1), 'timeout'
 *           (killed by the call's timeout), 'signal' (killed by SIGKILL), 'maxbuffer' (stdout past the limit),
 *           'invalid' (Node refuses the arguments and throws before anything starts, as it does for a NUL byte); or
 *           null, for a call no rule answers to succeed with empty output.
 *   stderr  true: the child wrote the marker to stderr. false: it wrote nothing there.
 *   rules   [{ match, stdout } | { match, fail } | { match, events } | { match, hang }]: the first rule whose `match` (a RegExp source)
 *           matches the call's text (its command line, then a newline and its stdin) answers it: with stdout, failing
 *           with that kind, or, for a `strfry scan`, with the events that match the call's filter (ids, kinds, authors,
 *           #<tag>, limit), one per line, or their number for `--count`. In the same process, stdout may be a
 *           function of the call (its `file` and `args`, or its `command`). `hang: true` (spawn only): the child
 *           writes nothing and never exits until it is killed, then closes with the signal it was sent.
 *
 * A failure is built as Node builds it, with the fields Node sets for that kind, and then carries the marker in each
 * of them: the command line and spawnargs end with the marker as one more argument, stdout holds it, stderr holds it
 * (when the scenario says the child wrote to stderr), and the stack has a frame whose file path holds it.
 */

const util = require('util');
const childProcess = require('child_process');
const { EventEmitter } = require('events');
const { AsyncLocalStorage } = require('async_hooks');

const NAMES = ['exec', 'execSync', 'execFile', 'execFileSync', 'spawn', 'spawnSync', 'fork'];
const REAL = {};
for (const k of NAMES) REAL[k] = childProcess[k];

const context = new AsyncLocalStorage();
const state = { scenario: { marker: 'no-marker', kind: null, stderr: true, rules: [] }, calls: [] };

const commandLine = (call) => (call.file ? [call.file, ...(call.args || [])].join(' ') : call.command);
const textOf = (call) => `${commandLine(call)}\n${call.input || ''}`;

/** The filter a `strfry scan` call was given: the first JSON object in its command line. */
function filterOf(call) {
  const text = commandLine(call);
  const start = text.indexOf('{');
  for (let end = text.lastIndexOf('}'); start >= 0 && end > start; end = text.lastIndexOf('}', end - 1)) {
    try { return JSON.parse(text.slice(start, end + 1).replace(/'\\''/g, "'")); } catch { /* a shorter span */ }
  }
  return {};
}

/** The events of a pool that match a nostr filter. */
function matching(events, filter) {
  const out = events.filter((e) => {
    if (Array.isArray(filter.ids) && !filter.ids.includes(e.id)) return false;
    if (Array.isArray(filter.kinds) && !filter.kinds.includes(e.kind)) return false;
    if (Array.isArray(filter.authors) && !filter.authors.includes(e.pubkey)) return false;
    for (const [k, want] of Object.entries(filter)) {
      if (!/^#.$/.test(k) || !Array.isArray(want)) continue;
      if (!(e.tags || []).some((t) => t[0] === k[1] && want.includes(t[1]))) return false;
    }
    return true;
  });
  return Number.isInteger(filter.limit) ? out.slice(0, filter.limit) : out;
}

function answerFor(call) {
  for (const rule of state.scenario.rules || []) {
    if (!new RegExp(rule.match || '').test(textOf(call))) continue;
    if (Array.isArray(rule.events)) {
      const found = matching(rule.events, filterOf(call));
      return { stdout: /--count\b/.test(commandLine(call)) ? `${found.length}\n` : found.map((e) => `${JSON.stringify(e)}\n`).join('') };
    }
    if (new RegExp(rule.match || '').test(textOf(call))) return typeof rule.stdout === 'function' ? { ...rule, stdout: rule.stdout(call) } : rule;
  }
  return state.scenario.kind ? { fail: state.scenario.kind } : { stdout: '' };
}

/** The error Node gives for this failure, with the marker added to every field it has. */
function failure(call, kind, sync) {
  const M = state.scenario.marker;
  const viaShell = !call.file;
  const prog = viaShell ? '/bin/sh' : call.file;
  const cmd = `${commandLine(call)} ${M}`;
  const spawnargs = viaShell ? ['-c', `${call.command} ${M}`] : [...(call.args || []), M];
  const stdout = `${M} out`;
  const stderr = state.scenario.stderr ? `${M} err\n` : '';
  let err;
  const failed = (status, signal) => {
    err = new Error(`Command failed: ${cmd}\n${stderr}`);
    if (sync) Object.assign(err, { status, signal, output: [null, stdout, stderr], pid: 4242, stdout, stderr });
    else Object.assign(err, { code: status, killed: false, signal, cmd, stdout, stderr });
  };
  const errno = (code, num) => {
    err = new Error(`${sync ? 'spawnSync' : 'spawn'} ${prog} ${code} ${M}`);
    Object.assign(err, { errno: num, code, syscall: `${sync ? 'spawnSync' : 'spawn'} ${prog}`, path: prog, spawnargs, cmd, stdout, stderr });
    if (sync) Object.assign(err, { status: null, signal: code === 'ENOENT' ? null : 'SIGTERM', output: [null, stdout, stderr], pid: 0 });
  };
  switch (kind) {
    case 'missing':
      if (viaShell) { failed(127, null); err.message = `Command failed: ${cmd}\n/bin/sh: 1: ${M}: not found\n${stderr}`; } else errno('ENOENT', -2);
      break;
    case 'exit':
      failed(1, null);
      break;
    case 'timeout':
      if (sync) errno('ETIMEDOUT', -60); else { failed(null, 'SIGTERM'); err.killed = true; }
      break;
    case 'signal':
      failed(null, 'SIGKILL');
      break;
    case 'maxbuffer':
      if (sync) errno('ENOBUFS', -55);
      else {
        err = new RangeError(`stdout maxBuffer length exceeded ${M}`);
        Object.assign(err, { code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER', cmd, stdout, stderr });
      }
      break;
    default:
      throw new Error(`failingChildProcess: no failure kind ${kind}`);
  }
  if (!('spawnargs' in err)) err.spawnargs = spawnargs;
  err.stack = `${err.name}: ${err.message}\n    at childFailure (/srv/${M}/child.js:1:1)\n    at runChild (/srv/${M}/run.js:2:2)`;
  return { err, stdout, stderr };
}

const ROOT = require('path').resolve(__dirname, '..', '..');
/** The checkout's files on the stack where the call was made, innermost first, as paths from the checkout's root. */
function callerFiles() {
  const files = [];
  for (const line of String(new Error().stack).split('\n').slice(1)) {
    const m = /\(?(\/[^():]+):\d+:\d+\)?$/.exec(line.trim());
    if (!m || !m[1].startsWith(`${ROOT}/`) || m[1] === __filename) continue;
    const rel = m[1].slice(ROOT.length + 1);
    if (rel.startsWith('node_modules/') || files.includes(rel)) continue;
    files.push(rel);
  }
  return files;
}

/** The error Node throws, before starting anything, for an argument it refuses: it quotes the argument. */
function refusedArguments(call) {
  const M = state.scenario.marker;
  const err = new TypeError(`The argument 'args' must be a string without null bytes. Received '${commandLine(call)} ${M}'`);
  err.code = 'ERR_INVALID_ARG_VALUE';
  err.stack = `${err.name} [${err.code}]: ${err.message}\n    at checkArgs (/srv/${M}/child.js:1:1)`;
  return err;
}

/** For the 'invalid' kind: throw now, as Node does, whatever form the call took. */
function throwIfRefused(call) {
  const rule = answerFor(call);
  if (rule.fail === 'invalid') { call.outcome = 'fail invalid'; throw refusedArguments(call); }
}

/** The argument list, refused as Node refuses it: every argument must be a string (ERR_INVALID_ARG_TYPE). */
function argList(args) {
  const list = [...(args || [])];
  const odd = list.findIndex((a) => typeof a !== 'string');
  if (odd >= 0) {
    throw Object.assign(new TypeError(`The "args[${odd}]" argument must be of type string. Received ${typeof list[odd]}`), { code: 'ERR_INVALID_ARG_TYPE' });
  }
  return list;
}

function record(fn, fields) {
  const store = context.getStore();
  const o = fields.options || {};
  const call = { fn, ...fields, input: fields.input || '', shell: fields.file ? Boolean(o.shell) : true, scope: store ? store.scope : null, from: callerFiles() };
  delete call.options;
  state.calls.push(call);
  return call;
}

function fakeChild(call) {
  const child = new EventEmitter();
  child.stdin = new EventEmitter();
  Object.assign(child.stdin, {
    write(d) { call.input += String(d); return true; },
    end(d) { if (d !== undefined && d !== null && typeof d !== 'function') call.input += String(d); },
    destroy() {},
  });
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  for (const s of [child.stdout, child.stderr]) { s.setEncoding = () => s; s.pipe = (d) => d; s.resume = () => s; s.destroy = () => {}; }
  child.pid = 4242;
  child.exitCode = null;
  child.killed = false;
  child.kill = () => { child.killed = true; return true; };
  child.unref = () => {};
  child.ref = () => {};
  return child;
}

function splitArgs(a, b, c) {
  let options = {};
  let cb;
  if (typeof a === 'function') cb = a; else { options = a || {}; cb = typeof b === 'function' ? b : c; }
  return { options, cb };
}

const asText = (s, options) => (options && options.encoding === 'buffer' ? Buffer.from(s) : s);

function asyncAnswer(call, options, cb) {
  const store = context.getStore();
  setImmediate(() => context.run(store, () => {
    const rule = answerFor(call);
    if (rule.hang) {
      call.outcome = 'hang';
      child.kill = (signal = 'SIGTERM') => {
        if (child.killed) return false;
        child.killed = true;
        setImmediate(() => { child.emit('exit', null, signal); child.emit('close', null, signal); });
        return true;
      };
      return;
    }
    call.outcome = rule.fail ? `fail ${rule.fail}` : 'ok';
    if (!rule.fail) { if (cb) cb(null, asText(rule.stdout || '', options), asText('', options)); return; }
    const f = failure(call, rule.fail, false);
    if (cb) cb(f.err, asText(f.stdout, options), asText(f.stderr, options));
  }));
}

function syncAnswer(call, options) {
  if (options && options.input !== undefined) call.input = String(options.input);
  const rule = answerFor(call);
  call.outcome = rule.fail ? `fail ${rule.fail}` : 'ok';
  if (rule.fail) throw failure(call, rule.fail, true).err;
  const out = rule.stdout || '';
  const enc = options && options.encoding;
  return enc && enc !== 'buffer' ? out : Buffer.from(out);
}

function standInExec(command, a, b) {
  const { options, cb } = splitArgs(a, b);
  const call = record('exec', { command: String(command), options });
  throwIfRefused(call);
  const child = fakeChild(call);
  asyncAnswer(call, options, (err, stdout, stderr) => {
    if (stdout) child.stdout.emit('data', stdout);
    if (stderr) child.stderr.emit('data', stderr);
    if (cb) cb(err, stdout, stderr);
    child.emit('exit', err ? (typeof err.code === 'number' ? err.code : 1) : 0, err ? err.signal || null : null);
    child.emit('close', err ? (typeof err.code === 'number' ? err.code : 1) : 0, err ? err.signal || null : null);
  });
  return child;
}
standInExec[util.promisify.custom] = (command, options) => new Promise((resolve, reject) => {
  standInExec(command, options || {}, (err, stdout, stderr) => (err ? reject(err) : resolve({ stdout, stderr })));
});

function standInExecFile(file, args, a, b) {
  if (!Array.isArray(args)) { b = a; a = args; args = []; }
  const { options, cb } = splitArgs(a, b);
  const call = record('execFile', { file: String(file), args: argList(args), options });
  throwIfRefused(call);
  const child = fakeChild(call);
  asyncAnswer(call, options, (err, stdout, stderr) => {
    if (stdout) child.stdout.emit('data', stdout);
    if (stderr) child.stderr.emit('data', stderr);
    if (cb) cb(err, stdout, stderr);
    child.emit('exit', err ? (typeof err.code === 'number' ? err.code : 1) : 0, null);
    child.emit('close', err ? (typeof err.code === 'number' ? err.code : 1) : 0, null);
  });
  return child;
}
standInExecFile[util.promisify.custom] = (file, args, options) => new Promise((resolve, reject) => {
  standInExecFile(file, args || [], options || {}, (err, stdout, stderr) => (err ? reject(err) : resolve({ stdout, stderr })));
});

function standInExecSync(command, options = {}) {
  const call = record('execSync', { command: String(command), options });
  throwIfRefused(call);
  return syncAnswer(call, options);
}

function standInExecFileSync(file, args, options) {
  if (!Array.isArray(args)) { options = args; args = []; }
  const call = record('execFileSync', { file: String(file), args: argList(args), options: options || {} });
  throwIfRefused(call);
  return syncAnswer(call, options || {});
}

function standInSpawnSync(file, args, options) {
  if (!Array.isArray(args)) { options = args; args = []; }
  const o = options || {};
  const call = record('spawnSync', { file: String(file), args: argList(args), options: o });
  throwIfRefused(call);
  if (o.input !== undefined) call.input = String(o.input);
  const rule = answerFor(call);
  call.outcome = rule.fail ? `fail ${rule.fail}` : 'ok';
  const enc = o.encoding && o.encoding !== 'buffer' ? o.encoding : null;
  const out = (s) => (enc ? s : Buffer.from(s));
  if (!rule.fail) return { pid: 4242, output: [null, out(rule.stdout || ''), out('')], stdout: out(rule.stdout || ''), stderr: out(''), status: 0, signal: null };
  const f = failure(call, rule.fail, true);
  const r = { pid: 4242, output: [null, out(f.stdout), out(f.stderr)], stdout: out(f.stdout), stderr: out(f.stderr), status: 1, signal: null };
  if (rule.fail === 'missing' || rule.fail === 'timeout' || rule.fail === 'maxbuffer') { r.error = f.err; r.status = null; }
  if (rule.fail === 'signal' || rule.fail === 'timeout') r.signal = rule.fail === 'signal' ? 'SIGKILL' : 'SIGTERM';
  return r;
}

function standInSpawn(file, args, options) {
  if (!Array.isArray(args)) { options = args; args = []; }
  const fn = this === 'fork' ? 'fork' : 'spawn';
  const o = options || {};
  const call = record(fn, { file: String(file), args: argList(args), options: o });
  throwIfRefused(call);
  const child = fakeChild(call);
  const store = context.getStore();
  setImmediate(() => context.run(store, () => {
    const rule = answerFor(call);
    if (rule.hang) {
      call.outcome = 'hang';
      child.kill = (signal = 'SIGTERM') => {
        if (child.killed) return false;
        child.killed = true;
        setImmediate(() => { child.emit('exit', null, signal); child.emit('close', null, signal); });
        return true;
      };
      return;
    }
    call.outcome = rule.fail ? `fail ${rule.fail}` : 'ok';
    if (!rule.fail) {
      if (rule.stdout) child.stdout.emit('data', Buffer.from(rule.stdout));
      child.stdout.emit('end');
      child.stderr.emit('end');
      child.exitCode = 0;
      child.emit('exit', 0, null);
      child.emit('close', 0, null);
      return;
    }
    const f = failure(call, rule.fail, false);
    if (rule.fail === 'missing') {
      const e = f.err;
      e.message = `spawn ${file} ENOENT ${state.scenario.marker}`;
      Object.assign(e, { code: 'ENOENT', errno: -2, syscall: `spawn ${file}`, path: String(file) });
      child.emit('error', e);
      child.emit('close', -2, null);
      return;
    }
    child.stdout.emit('data', Buffer.from(f.stdout));
    if (f.stderr) child.stderr.emit('data', Buffer.from(f.stderr));
    child.stdout.emit('end');
    child.stderr.emit('end');
    const signal = rule.fail === 'signal' ? 'SIGKILL' : rule.fail === 'timeout' ? 'SIGTERM' : null;
    const code = signal ? null : 1;
    child.exitCode = code;
    child.emit('exit', code, signal);
    child.emit('close', code, signal);
  }));
  return child;
}

function install(scenario) {
  if (scenario) state.scenario = { ...state.scenario, ...scenario };
  state.calls = [];
  childProcess.exec = standInExec;
  childProcess.execSync = standInExecSync;
  childProcess.execFile = standInExecFile;
  childProcess.execFileSync = standInExecFileSync;
  childProcess.spawn = standInSpawn;
  childProcess.spawnSync = standInSpawnSync;
  childProcess.fork = function fork(modulePath, args, options) { return standInSpawn.call('fork', modulePath, args, options); };
  return api;
}

function uninstall() { Object.assign(childProcess, REAL); }
function setScenario(scenario) { state.scenario = { ...state.scenario, ...scenario }; }
function takeCalls() { const c = state.calls; state.calls = []; return c; }

const api = { install, uninstall, setScenario, takeCalls, context, commandLine, REAL, KINDS: ['missing', 'exit', 'timeout', 'signal', 'maxbuffer', 'invalid'] };
module.exports = api;

