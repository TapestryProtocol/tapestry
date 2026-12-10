'use strict';
/**
 * The one place JavaScript starts cypher-shell (story security-auth-exposure #13, ADR security-auth-exposure/0007).
 *
 * - No secret on a command line. The user, password and address go to cypher-shell in the child's environment
 *   (NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_ADDRESS), which it reads by itself. The argument list holds the query and
 *   plain flags (--format, --param, --file) and never -u, -p or -a.
 * - No shell. execFile / execFileSync with an argument list, so nothing in a query is read as shell syntax. Text meant
 *   for stdin goes to the child's stdin; output meant for a file is written to that file as the child's stdout.
 * - A fixed error. On any failure it throws (or rejects with) a CypherShellError it builds itself, whose message is
 *   `cypher-shell failed (<label>): <reason>`, the reason one of: not installed, timed out, sign-in refused, Neo4j
 *   unreachable, output too large, exit <n>, killed by <signal>. Node's error, its message, cmd, spawnargs, stdout and
 *   stderr are never copied onto it, so it holds nothing of the command or its output. stderr is read only to choose between
 *   "sign-in refused", "Neo4j unreachable" and "exit <n>", then dropped: it can quote the query.
 *
 * runCypherShell(options) resolves with stdout; runCypherShellSync(options) returns it. The options:
 *   label       required: a fixed string naming the call, such as 'count hops' (lower-case letters, digits, spaces and
 *               hyphens), never built from request input
 *   query       the query, passed as one argument
 *   input       text for the child's stdin
 *   file        a file of statements, passed with --file
 *   format      --format's value, such as 'plain'
 *   params      { name: value }: one `--param name=value` argument pair each, the value as given
 *   timeout     milliseconds, as execFile takes it; none unless given
 *   maxBuffer   bytes, as execFile takes it; Node's default unless given
 *   outFile     sync form only: cypher-shell's stdout goes to this file, and '' is returned
 *   connection  { user, password, address }; without it, NEO4J_USER and NEO4J_PASSWORD are read from the conf with
 *               getConfigFromFile, and no address is set
 * The child's environment is the parent's with these added; the parent's process.env is not changed. When an address
 * is given it replaces any inherited NEO4J_ADDRESS, and the inherited NEO4J_URI is removed, since cypher-shell refuses
 * to start with both set. With no address, the inherited NEO4J_URI or NEO4J_ADDRESS is left as it is.
 * It logs nothing.
 */

const fs = require('fs');
const childProcess = require('child_process');

const PROGRAM = 'cypher-shell';
const LABEL = /^[a-z0-9][a-z0-9 -]{0,60}$/;
// cypher-shell 5's words for a refused sign-in, and for a database it can't reach.
const SIGN_IN_REFUSED = /unauthori[sz]ed|authentication failure|AuthenticationRateLimit|credentials are invalid/i;
const UNREACHABLE = /unable to connect|connection refused|ServiceUnavailable|could not perform discovery|connection to the database terminated|failed to establish connection/i;

class CypherShellError extends Error {
  constructor(label, reason, { exitCode = null, signal = null } = {}) {
    super(`cypher-shell failed (${label}): ${reason}`);
    this.label = label;
    this.reason = reason;
    this.exitCode = exitCode;
    this.signal = signal;
  }
}
CypherShellError.prototype.name = 'CypherShellError';

function checked(options, { sync }) {
  const o = options || {};
  if (typeof o.label !== 'string' || !LABEL.test(o.label)) {
    throw new TypeError('cypher-shell: the label must be a fixed string of lower-case letters, digits, spaces and hyphens');
  }
  if (o.query === undefined && o.input === undefined && o.file === undefined) {
    throw new TypeError(`cypher-shell (${o.label}): give a query, an input or a file`);
  }
  if (o.outFile !== undefined && !sync) throw new TypeError(`cypher-shell (${o.label}): outFile is for the sync form`);
  return o;
}

function argsOf(o) {
  const args = [];
  if (o.format) args.push('--format', String(o.format));
  for (const [name, value] of Object.entries(o.params || {})) args.push('--param', `${name}=${value}`);
  if (o.file !== undefined) args.push('--file', String(o.file));
  if (o.query !== undefined) args.push(String(o.query));
  return args;
}

function connectionOf(o) {
  if (o.connection) return o.connection;
  const { getConfigFromFile } = require('../utils/config');
  return { user: getConfigFromFile('NEO4J_USER', 'neo4j'), password: getConfigFromFile('NEO4J_PASSWORD', '') };
}

function optionsOf(o) {
  const { user, password, address } = connectionOf(o);
  const env = { ...process.env };
  if (user !== undefined && user !== null) env.NEO4J_USERNAME = String(user);
  if (password !== undefined && password !== null) env.NEO4J_PASSWORD = String(password);
  if (address) {
    // cypher-shell refuses to start when both NEO4J_ADDRESS and NEO4J_URI are set, and the conf exports NEO4J_URI.
    delete env.NEO4J_URI;
    env.NEO4J_ADDRESS = String(address);
  }
  const opts = { env, encoding: 'utf8', windowsHide: true };
  if (o.timeout !== undefined) opts.timeout = o.timeout;
  if (o.maxBuffer !== undefined) opts.maxBuffer = o.maxBuffer;
  return opts;
}

/** The CypherShellError for a failed run. Reads err's code, status, signal and killed, and stderr; copies none. */
function failure(label, err, stderr) {
  const e = err || {};
  const code = e.code;
  if (code === 'ENOENT') return new CypherShellError(label, 'not installed');
  if (code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' || code === 'ENOBUFS') return new CypherShellError(label, 'output too large');
  if (code === 'ETIMEDOUT' || (e.killed === true && e.signal)) {
    return new CypherShellError(label, 'timed out', { signal: e.signal || null });
  }
  const status = typeof e.status === 'number' ? e.status : (typeof code === 'number' ? code : null);
  if (status !== null && status !== 0) {
    const text = stderr === undefined || stderr === null ? '' : String(stderr);
    if (SIGN_IN_REFUSED.test(text)) return new CypherShellError(label, 'sign-in refused', { exitCode: status });
    if (UNREACHABLE.test(text)) return new CypherShellError(label, 'Neo4j unreachable', { exitCode: status });
    return new CypherShellError(label, `exit ${status}`, { exitCode: status });
  }
  if (e.signal) return new CypherShellError(label, `killed by ${e.signal}`, { signal: e.signal });
  // No exit status and no signal: the program could not be started at all (EACCES and the like).
  return new CypherShellError(label, 'not installed');
}

function runCypherShell(options) {
  return new Promise((resolve, reject) => {
    const o = checked(options, { sync: false });
    let child;
    try {
      child = childProcess.execFile(PROGRAM, argsOf(o), optionsOf(o), (err, stdout, stderr) => {
        if (err) reject(failure(o.label, err, stderr));
        else resolve(String(stdout));
      });
    } catch (err) {
      reject(failure(o.label, err, ''));
      return;
    }
    if (child && child.stdin) {
      child.stdin.on('error', () => {}); // the child may exit before reading; its exit is what reports
      child.stdin.end(o.input !== undefined ? String(o.input) : undefined);
    }
  });
}

function runCypherShellSync(options) {
  const o = checked(options, { sync: true });
  const opts = { ...optionsOf(o), stdio: ['pipe', 'pipe', 'pipe'] };
  if (o.input !== undefined) opts.input = String(o.input);
  // A file that can't be opened throws fs's own error, before anything runs; it holds the path and nothing secret.
  const fd = o.outFile !== undefined ? fs.openSync(o.outFile, 'w') : null;
  if (fd !== null) opts.stdio = ['pipe', fd, 'pipe'];
  try {
    const out = childProcess.execFileSync(PROGRAM, argsOf(o), opts);
    return fd === null ? String(out) : '';
  } catch (err) {
    throw failure(o.label, err, err && err.stderr);
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
}

module.exports = { runCypherShell, runCypherShellSync, CypherShellError };
