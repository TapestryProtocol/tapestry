'use strict';
/**
 * Which instance, and the HTTP calls to it (ADR graph-operations-foundation/0006 Decision 4).
 *
 * The instance is --instance, then TAPESTRY_INSTANCE, then config.json's instance (which `tapestry use <url>` writes).
 * It is an origin, https, or plain http only for this machine, because a sign-in's cookie must not cross a network in
 * clear text. Calls never follow a redirect, so a cookie or a signed challenge can't be bounced to another host, and
 * each has a timeout of TAPESTRY_TIMEOUT seconds (300 by default).
 */

const { Usage, Setup, Failed } = require('./errors');
const { readConfig } = require('./identity');
const files = require('./files');

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const DEFAULT_TIMEOUT_S = 300;
const PRE_SEND_SYSCALLS = new Set(['connect', 'getaddrinfo']);
const ALWAYS_PRE_SEND_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EADDRNOTAVAIL']);

function extractErrorCode(err) {
  const seen = new Set();
  const queue = [err];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur || typeof cur !== 'object' || seen.has(cur)) continue;
    seen.add(cur);
    if (typeof cur.code === 'string' && cur.code) return cur.code;
    if (cur.cause) queue.push(cur.cause);
    if (Array.isArray(cur.errors)) {
      for (const sub of cur.errors) queue.push(sub);
    }
  }
  return null;
}

/**
 * True only when the failure clearly occurred during TCP connect or DNS name lookup before any request bytes left.
 * Errors on an already-open socket (e.g. `read`/`write` `EHOSTUNREACH`/`ENETUNREACH` or any error without a connect/DNS
 * syscall unless its code can only originate before send) return false so callers treat the write outcome as unknown.
 */
function isPreSendConnectError(err, seen = new Set()) {
  if (!err || typeof err !== 'object' || seen.has(err)) return false;
  seen.add(err);
  if (Array.isArray(err.errors) && err.errors.length > 0) {
    return err.errors.every((sub) => isPreSendConnectError(sub, seen));
  }
  if (typeof err.syscall === 'string' && err.syscall) {
    return PRE_SEND_SYSCALLS.has(err.syscall);
  }
  if (err.cause && typeof err.cause === 'object') {
    return isPreSendConnectError(err.cause, seen);
  }
  return typeof err.code === 'string' && ALWAYS_PRE_SEND_CODES.has(err.code);
}

function withTransport(err, transport) {
  err.transport = transport;
  return err;
}

/** The origin of an instance URL, or a Usage error saying what's wrong with it. */
function originOf(raw, where = 'The instance URL') {
  let u;
  try { u = new URL(String(raw).trim()); } catch {
    throw new Usage(`${where} ${JSON.stringify(raw)} isn't a URL. Give the instance's origin, like https://tapestry.example.com.`);
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Usage(`${where} must start with https:// (got ${u.protocol}).`);
  if (u.username || u.password) throw new Usage(`${where} must not carry a user name or a password.`);
  if ((u.pathname && u.pathname !== '/') || u.search || u.hash) {
    throw new Usage(`${where} is an origin only, like ${u.protocol}//${u.host}, with no path, query or fragment (got ${JSON.stringify(raw)}).`);
  }
  const host = u.hostname.toLowerCase();
  if (u.protocol === 'http:' && !LOOPBACK.has(host) && !host.endsWith('.localhost')) {
    throw new Usage(`${where} must use https: a sign-in's cookie must not cross a network in clear text. Plain http is allowed only for this machine (localhost, 127.0.0.1, [::1]).`);
  }
  return u.origin;
}

function resolveInstance({ instance, env, home }) {
  if (instance) return originOf(instance, 'The --instance URL');
  if (env.TAPESTRY_INSTANCE) return originOf(env.TAPESTRY_INSTANCE, 'TAPESTRY_INSTANCE');
  const config = readConfig(home);
  if (config.instance) return originOf(config.instance, "config.json's instance");
  throw new Setup('No instance to talk to. Give --instance <url> before the command, set TAPESTRY_INSTANCE, or run `tapestry use <url>` once.');
}

function timeoutMs(env) {
  if (env.TAPESTRY_TIMEOUT === undefined || env.TAPESTRY_TIMEOUT === '') return DEFAULT_TIMEOUT_S * 1000;
  const s = Number(env.TAPESTRY_TIMEOUT);
  if (!Number.isFinite(s) || s <= 0) throw new Usage(`TAPESTRY_TIMEOUT must be a number of seconds above 0 (got ${JSON.stringify(env.TAPESTRY_TIMEOUT)}).`);
  return Math.round(s * 1000);
}

// The names an instance's session cookie may have, the preferred first: the host-only name, then the plain one.
const SESSION_COOKIE_NAMES = ['__Host-connect.sid', 'connect.sid'];

/**
 * The instance's session cookie, from a response's Set-Cookie headers, under the name the instance sent:
 * { cookie: '<name>=…', expires } or null. When both names arrive, the host-only one is kept.
 */
function sessionCookie(setCookies) {
  for (const name of SESSION_COOKIE_NAMES) {
    for (const c of setCookies || []) {
      const pair = String(c).split(';')[0].trim();
      if (!pair.startsWith(`${name}=`)) continue;
      const m = /;\s*expires=([^;]+)/i.exec(String(c));
      const at = m ? Date.parse(m[1]) : NaN;
      return { cookie: pair, expires: Number.isFinite(at) ? at : null };
    }
  }
  return null;
}

/**
 * One call: { status, json, cookies }. A redirect, no answer, a timeout, a body too large (413), a read's address too
 * long (414 or 431), or an answer that isn't a JSON object is a Failed, saying which.
 */
async function send(origin, method, route, { cookie, body, timeout, version }) {
  const headers = { 'User-Agent': `tapestry-operations-cli/${version}`, Accept: 'application/json' };
  if (cookie) headers.Cookie = cookie;
  let payload;
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const what = `${method} ${route.split('?')[0]}`;
  let res;
  let text;
  let responseReceived = false;
  try {
    res = await fetch(`${origin}${route}`, { method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    responseReceived = true;
    text = await res.text();
  } catch (e) {
    if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      throw withTransport(
        new Failed(`${what} on ${origin} timed out after ${timeout / 1000} seconds (TAPESTRY_TIMEOUT).`),
        { kind: 'timeout', requestSent: true },
      );
    }
    const code = extractErrorCode(e);
    const cause = e && e.cause ? (e.cause.code || e.cause.message) : (e && e.message);
    const requestSent = responseReceived || !isPreSendConnectError(e);
    throw withTransport(
      new Failed(`Couldn't reach ${origin}: ${cause || e}.`),
      { kind: requestSent ? 'network-error' : 'connect-failed', requestSent, ...(code ? { code } : {}) },
    );
  }
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get('location');
    let to = loc;
    try { to = new URL(loc, origin).href; } catch { /* as given */ }
    throw withTransport(
      new Failed(`${origin} answered ${what} with a redirect (HTTP ${res.status}) to ${to || 'nowhere'}. Redirects aren't followed, so nothing was sent there; if that is the instance, use its address.`),
      { kind: 'redirect', httpStatus: res.status, requestSent: true, refused: true },
    );
  }
  // A read's inputs travel in its address, which the instance or a proxy may find too long (ADR
  // graph-operations-first-slice/0115 Decision 13).
  if (method === 'GET' && (res.status === 414 || res.status === 431)) {
    throw withTransport(
      new Failed(`${origin} answered ${what} with HTTP ${res.status}: its inputs are too long for a read's address, where a read's inputs travel.`),
      { kind: 'http-refused', httpStatus: res.status, requestSent: true, refused: true },
    );
  }
  // A body larger than the instance, or a proxy in front of it, takes (ADR graph-operations-first-slice/0115 Amendment 9).
  if (res.status === 413) {
    const size = payload === undefined ? '' : ` (${String(Buffer.byteLength(payload)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} bytes)`;
    throw withTransport(
      new Failed(`${origin} answered ${what} with HTTP 413: the instance, or a proxy in front of it, refused the request's body${size} as too large.`),
      { kind: 'http-refused', httpStatus: 413, requestSent: true, refused: true },
    );
  }
  let json;
  try { json = JSON.parse(text); } catch { json = undefined; }
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    throw withTransport(
      new Failed(`${origin} answered ${what} with HTTP ${res.status} that isn't JSON (${JSON.stringify(String(text).slice(0, 80))}). Is it a Tapestry instance?`),
      { kind: 'non-json', httpStatus: res.status, requestSent: true },
    );
  }
  return { status: res.status, json, cookies: typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [] };
}

/** Stream a file body to an operation route (ADR graph-operations-first-slice/0130). */
function sendFile(origin, method, route, opts) {
  return files.sendFile(origin, method, route, opts);
}

/** Stream a file answer from an operation route (ADR graph-operations-first-slice/0130). */
function receiveFile(origin, method, route, opts) {
  return files.receiveFile(origin, method, route, opts);
}

module.exports = { originOf, resolveInstance, timeoutMs, sessionCookie, send, sendFile, receiveFile };
