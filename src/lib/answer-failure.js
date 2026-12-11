'use strict';
/**
 * A failure answer is a fixed sentence (story security-auth-exposure #14, ADR security-auth-exposure/0008).
 *
 * In an answer, nothing comes from an error or from a failed operation's output: not an error's message, stack, cmd,
 * spawnargs, stdout or stderr, not the error object or its string form. A handler answers its own fixed sentence,
 * with the status code and body shape it has always had, and may add a reason from the closed list below.
 *
 *   reasonOf(err)                        a reason from the closed list
 *   logFailure(label, err)               writes one line to stderr and returns the reason. The line holds the label,
 *                                        the reason, the error's name and code, and up to eight stack frames from this
 *                                        checkout's own files (a frame only when its path is short and printable and
 *                                        its function an identifier); for a system error that is not a child
 *                                        process's, its syscall and path (the path only when short and printable).
 *                                        Never its message, cmd, spawnargs, stdout or stderr.
 *   answerFailure(res, err, { label, status, body })
 *                                        logFailure, then answers `body` with `status` (500 when not given). body is
 *                                        the handler's object, or a function of the reason that returns it; nothing is
 *                                        added to it. Once headers are sent it ends the response instead.
 *   answerOutput(res, stdout, body)      answers body with `output: stdout`: a route that exists to show a program's
 *                                        output, on the owner's side only (Decision 5). Never stderr.
 *   fixedFailure(label, err)             the error a function rejects with when its callers print or answer its error
 *                                        (ADR security-auth-exposure/0010 Decision 7): a FixedFailure whose message is
 *                                        `<label> failed: <reason>`, whose own properties are label, reason and, when
 *                                        err has a short code of letters, digits, dots and hyphens, code. Nothing of
 *                                        err's message, stack or cause. It writes nothing to the log.
 *   REASON                               the closed list as one pattern; reasonOf answers `unexpected` for anything
 *                                        that does not match it.
 *
 * The label follows ADR 0007: a fixed string at the call site, lower-case letters, digits, spaces and hyphens, never
 * built from request input. Any other label is refused with a TypeError before anything is logged or answered.
 *
 * The closed list of reasons:
 *   the reason a CypherShellError or a FixedFailure already has, when it is one of those below
 *   not installed, timed out, output too large, exit <n>, killed by <signal>   a child process failed (n a whole
 *                                                                              number above 0, signal a signal name of
 *                                                                              at most 15 characters)
 *   sign-in refused, Neo4j unreachable, database error                         a Neo4j driver error, by its code
 *   timed out                                a Neo4j driver error whose transaction passed its timeout
 *   file missing, not permitted                                                ENOENT, EACCES or EPERM from a file call
 *   unreachable                              ECONNREFUSED, ENOTFOUND, ETIMEDOUT, ECONNRESET from a network call
 *   unexpected                               anything else
 */

const path = require('path');

const LABEL = /^[a-z0-9][a-z0-9 -]{0,60}$/;
const ROOT = path.resolve(__dirname, '..', '..');
const MAX_FRAMES = 8;
const NETWORK = new Set(['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET']);
const SIGNAL = /^SIG[A-Z0-9]{1,12}$/;
/** The closed list, as one pattern: every reason the helper gives matches it, and nothing else does. */
const REASON = /^(?:not installed|timed out|output too large|exit [1-9]\d{0,9}|killed by SIG[A-Z0-9]{1,12}|sign-in refused|Neo4j unreachable|database error|file missing|not permitted|unreachable|unexpected)$/;
// A path is logged only when it is short and printable: a system error's, and each frame's.
const PRINTABLE_PATH = /^[\w@%+=:,./-]{1,200}$/;
// A frame's function slot, as V8 writes it: an identifier, maybe with `new` or `async` before it and `[as name]` after.
const FUNCTION_SLOT = /^(?:(?:new|async) )?[\w$.<>]{1,80}(?: \[as [\w$.<>]{1,80}\])?$/;

function checkLabel(label) {
  if (typeof label !== 'string' || !LABEL.test(label)) {
    throw new TypeError('answer-failure: the label must be a fixed string of lower-case letters, digits, spaces and hyphens');
  }
}

const isObject = (e) => e !== null && typeof e === 'object';

/** A child process's failure: Node's exec/execFile/spawn errors and the sync forms' thrown errors. */
function isChildFailure(e) {
  return e.cmd !== undefined
    || Array.isArray(e.spawnargs)
    || (typeof e.syscall === 'string' && /^spawn/.test(e.syscall))
    || e.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
    || (Array.isArray(e.output) && 'status' in e);
}

function childReason(e) {
  const code = e.code;
  if (code === 'ENOENT') return 'not installed';
  if (code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' || code === 'ENOBUFS') return 'output too large';
  if (code === 'ETIMEDOUT' || (e.killed === true && e.signal)) return 'timed out';
  const status = typeof e.status === 'number' ? e.status : (typeof code === 'number' ? code : null);
  if (Number.isInteger(status) && status > 0) return `exit ${status}`;
  if (status !== null && status !== 0) return 'unexpected';
  if (typeof e.signal === 'string' && SIGNAL.test(e.signal)) return `killed by ${e.signal}`;
  if (code === 'EACCES' || code === 'EPERM') return 'not installed';
  return 'unexpected';
}

function neo4jReason(e) {
  const code = typeof e.code === 'string' ? e.code : '';
  if (/Security\.(Unauthorized|AuthenticationRateLimit|CredentialsExpired)/.test(code)) return 'sign-in refused';
  if (code === 'ServiceUnavailable' || code === 'SessionExpired') return 'Neo4j unreachable';
  if (/^Neo\.ClientError\.Transaction\.TransactionTimedOut/.test(code)) return 'timed out';
  return 'database error';
}

const isNeo4jError = (e) => e.name === 'Neo4jError' || (typeof e.code === 'string' && /^Neo\./.test(e.code))
  || (e.constructor && e.constructor.name === 'Neo4jError');

/** A reason from the closed list. */
function reasonOf(err) {
  const reason = reasonFor(err);
  return REASON.test(reason) ? reason : 'unexpected';
}

function reasonFor(err) {
  if (!isObject(err)) return 'unexpected';
  const e = err;
  // A CypherShellError's reason comes from the closed list (src/lib/cypher-shell.js), and a FixedFailure's from
  // reasonOf; reasonOf checks it all the same.
  if (e.name === 'CypherShellError' || e.name === 'FixedFailure') return typeof e.reason === 'string' ? e.reason : 'unexpected';
  if (isNeo4jError(e)) return neo4jReason(e);
  if (isChildFailure(e)) return childReason(e);
  if (e.code === 'ENOENT') return 'file missing';
  if (e.code === 'EACCES' || e.code === 'EPERM') return 'not permitted';
  if (NETWORK.has(e.code)) return 'unreachable';
  if (e.cause && isObject(e.cause) && NETWORK.has(e.cause.code)) return 'unreachable';
  return 'unexpected';
}

/** The stack's frames from this checkout's own files, without the message, at most eight: ['fn (src/x.js:1:2)']. */
function framesOf(e) {
  const stack = typeof e.stack === 'string' ? e.stack : '';
  if (!stack) return [];
  const message = typeof e.message === 'string' ? e.message : '';
  const name = typeof e.name === 'string' ? e.name : 'Error';
  const head = message ? `${name}: ${message}` : name;
  // The message can hold newlines and lines that look like frames, so cut it by its own text where the stack starts
  // with it; otherwise keep only what follows the message's last line. A stack that holds neither (the message was
  // replaced after the stack was read, or the stack was assigned) gives no frames: what it holds can't be told apart.
  // Nor can a message cut short after the stack was read: the stack still starts with its first lines, and the rest
  // of the old message reads as frames. So each frame is held to a printable path under the checkout and a function
  // slot that is an identifier, which holds such a line to a name and a path.
  let rest;
  if (stack === head || stack.startsWith(`${head}\n`)) {
    rest = stack.slice(head.length);
  } else {
    const last = message.split('\n').pop();
    const at = last ? stack.lastIndexOf(`${last}\n`) : -1;
    if (at < 0) return [];
    rest = stack.slice(at + last.length);
  }
  const frames = [];
  for (const line of rest.split('\n')) {
    const m = /^\s+at (?:(.+?) \()?(\/[^()\s]+?):(\d+):(\d+)\)?\s*$/.exec(line);
    if (!m) continue;
    const file = m[2];
    if (!file.startsWith(`${ROOT}${path.sep}`) || file.includes(`${path.sep}node_modules${path.sep}`)) continue;
    const rel = path.relative(ROOT, file);
    if (!PRINTABLE_PATH.test(rel)) continue;
    const fn = m[1] && m[1].length <= 80 && FUNCTION_SLOT.test(m[1]) ? m[1] : '<anonymous>';
    frames.push(`${fn} (${rel}:${m[3]}:${m[4]})`);
    if (frames.length === MAX_FRAMES) break;
  }
  return frames;
}

const safeWord = (v) => (typeof v === 'string' && /^[\w.-]{1,60}$/.test(v) ? v : (typeof v === 'number' ? String(v) : null));

/** One stderr line for a failure; returns the reason. */
function logFailure(label, err) {
  checkLabel(label);
  const reason = reasonOf(err);
  const parts = [`[failure] ${label}: ${reason}`];
  if (isObject(err)) {
    const name = safeWord(err.name) || (err.constructor && safeWord(err.constructor.name)) || 'Error';
    const code = safeWord(err.code);
    parts.push(code ? `(${name} ${code})` : `(${name})`);
    if (!isChildFailure(err) && typeof err.syscall === 'string' && safeWord(err.syscall)) {
      parts.push(`syscall ${err.syscall}`);
      if (typeof err.path === 'string') parts.push(PRINTABLE_PATH.test(err.path) ? `path ${err.path}` : 'path (not shown)');
    }
    const frames = framesOf(err);
    if (frames.length) parts.push(`at ${frames.join(' | ')}`);
  } else {
    parts.push(`(${err === null ? 'null' : typeof err})`);
  }
  process.stderr.write(`${parts.join(' ')}\n`);
  return reason;
}

/** Log the failure and answer the handler's own body. */
function answerFailure(res, err, { label, status = 500, body } = {}) {
  checkLabel(label);
  const reason = logFailure(label, err);
  if (res.headersSent) {
    if (typeof res.end === 'function') res.end();
    return reason;
  }
  const answer = typeof body === 'function' ? body(reason) : (body === undefined ? { success: false } : body);
  res.status(status).json(answer);
  return reason;
}

class FixedFailure extends Error {}
// On the prototype, so the error's own properties stay label, reason and code.
FixedFailure.prototype.name = 'FixedFailure';
const FIXED_CODE = /^[A-Za-z0-9.-]{1,60}$/;

/** The error to reject with in place of err: a fixed message, its reason, and err's code when short. */
function fixedFailure(label, err) {
  checkLabel(label);
  const reason = reasonOf(err);
  const failure = new FixedFailure(`${label} failed: ${reason}`);
  failure.label = label;
  failure.reason = reason;
  if (isObject(err) && typeof err.code === 'string' && FIXED_CODE.test(err.code)) failure.code = err.code;
  return failure;
}

/** Answer a program's stdout on purpose: the owner's side only (Decision 5). Never stderr. */
function answerOutput(res, stdout, body = {}) {
  return res.json({ ...body, output: stdout === undefined || stdout === null ? '' : String(stdout) });
}

module.exports = { reasonOf, logFailure, answerFailure, answerOutput, fixedFailure, LABEL, REASON };
