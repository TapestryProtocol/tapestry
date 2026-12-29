'use strict';
/**
 * The operations' routes (ADR graph-operations-foundation/0001 Decisions 3, 4 and 8). Each valid operation answers at
 * /api/tapestry/<group>/<name>: GET for a read, with its inputs in the query string, and POST for a write, with its
 * inputs in a JSON body. GET /api/tapestry/operations lists the operations the caller may call.
 *
 * The central check (src/middleware/auth.js, with each route's entry from routeTable.js) normally answers first. The
 * handlers check the caller again against the declaration, so the module never runs an operation for a caller its
 * declaration doesn't admit, whatever middleware is in front of it. Sign-in is the instance's own signed-challenge
 * handshake (ADR security-auth-exposure/0003); nothing new.
 *
 * A write takes JSON only, unless its declared body is a file (ADR graph-operations-foundation/0004 Decision 8): a
 * write whose Content-Type isn't application/json is refused 415 before its body is read, a body-less one included,
 * since a cross-site request can send either with the session's cookie. The caller is checked first.
 */

const { loadOperations, callOperation, runAfterAnswer, listEntry, failureMessage, LIST_ROUTE } = require('./index');
const { getConfigFromFile, getAdminPubkeys } = require('../utils/config');
const { hasFileBody, mediaType, limitStream, safeFileName } = require('./files');
const T = require('./timing');

/**
 * Bounds for reading and discarding an unread request body before closing the connection after an early JSON answer
 * (ADR graph-operations-first-slice/0131). Closing a socket with unread bytes triggers a TCP reset that can drop the
 * refusal before the sender reads it; draining in O(1) memory up to these bounds delivers the refusal reliably while
 * cutting off senders that never stop writing or never close.
 */
const REFUSED_BODY_DRAIN_BYTES = 8 * 1024 * 1024;
const REFUSED_BODY_DRAIN_MS = 2000;

/** Whether the HTTP request declared a body (Content-Length > 0 or Transfer-Encoding). */
function hasIncomingBody(req) {
  const h = req && req.headers;
  if (!h) return false;
  if (h['transfer-encoding']) return true;
  const len = h['content-length'];
  return len !== undefined && Number(len) > 0;
}

/** Whether the request still has body bytes unread off the socket. */
function hasUnreadBody(req) {
  if (!hasIncomingBody(req)) return false;
  if (req.complete || req.readableEnded || req.destroyed) return false;
  if (req.socket && req.socket.destroyed) return false;
  return true;
}

/** Detach and destroy any limitStream piped from `req` before discarding the rest of `req`. */
function detachBody(req, body) {
  if (!body) return;
  try { req.unpipe(body); } catch { /* already unpiped */ }
  if (!body.destroyed) { try { body.destroy(); } catch { /* best effort */ } }
}

/** Flush a serialized response payload without calling res.end(), resolving false if the connection closes first. */
function writePayload(res, payload) {
  return new Promise((resolve) => {
    if (res.destroyed || res.writableEnded || (res.socket && res.socket.destroyed)) { resolve(false); return; }
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      res.removeListener('close', onClose);
      res.removeListener('error', onErr);
      resolve(ok);
    };
    const onClose = () => finish(false);
    const onErr = () => finish(false);
    res.once('close', onClose);
    res.once('error', onErr);
    res.write(payload, (err) => finish(!err));
  });
}

/**
 * Read and discard remaining bytes on `req` up to `maxBytes` and `maxMs`, returning as soon as the body finishes,
 * the peer closes its side, or either bound is exceeded.
 */
function drainRequestBody(req, { maxBytes = REFUSED_BODY_DRAIN_BYTES, maxMs = REFUSED_BODY_DRAIN_MS } = {}) {
  return new Promise((resolve) => {
    const sock = req.socket;
    if (req.complete || req.readableEnded || req.destroyed || !sock || sock.destroyed || sock.readableEnded) {
      resolve({ drained: 0, exceeded: false, reason: 'done' });
      return;
    }
    let drained = 0;
    let settled = false;
    const finish = (exceeded, reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      req.removeListener('data', onData);
      req.removeListener('end', onEnd);
      req.removeListener('close', onClose);
      req.removeListener('error', onErr);
      sock.removeListener('end', onSockEnd);
      sock.removeListener('close', onSockClose);
      sock.removeListener('error', onSockErr);
      resolve({ drained, exceeded, reason });
    };
    const onData = (chunk) => {
      drained += chunk.length;
      if (drained > maxBytes) {
        req.pause();
        finish(true, 'byte-limit');
      }
    };
    const onEnd = () => finish(false, 'end');
    const onClose = () => finish(false, 'close');
    const onErr = () => finish(false, 'error');
    const onSockEnd = () => finish(false, 'socket-end');
    const onSockClose = () => finish(false, 'socket-close');
    const onSockErr = () => finish(false, 'socket-error');
    const timer = setTimeout(() => {
      req.pause();
      finish(true, 'time-limit');
    }, maxMs);
    timer.unref();
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('close', onClose);
    req.on('error', onErr);
    sock.on('end', onSockEnd);
    sock.on('close', onSockClose);
    sock.on('error', onSockErr);
    req.resume();
  });
}

/**
 * Send a JSON answer. When the request still has unread body bytes on the wire, write the full Content-Length response
 * with `Connection: close` first, then drain remaining bytes up to the configured byte and time bounds before ending
 * cleanly (or destroying the socket if either bound is exceeded).
 */
async function answerJson(req, res, status, payload, { body = null, drainBytes = REFUSED_BODY_DRAIN_BYTES, drainMs = REFUSED_BODY_DRAIN_MS } = {}) {
  if (!hasUnreadBody(req) || typeof res.write !== 'function') {
    if (hasIncomingBody(req) && !req.readableEnded) res.set('Connection', 'close');
    detachBody(req, body);
    return res.status(status).json(payload);
  }
  // Serialize before touching headers or streams so an unserializable result throws cleanly into the catch 500 path.
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8');
  if (typeof req.on === 'function') req.on('error', () => {});
  detachBody(req, body);
  if (res.destroyed || res.writableEnded || (req.socket && req.socket.destroyed)) return undefined;
  res.status(status);
  res.set('Content-Type', 'application/json; charset=utf-8');
  res.set('Content-Length', String(encoded.length));
  res.set('Connection', 'close');
  const wrote = await writePayload(res, encoded);
  if (!wrote) return undefined;
  const outcome = await drainRequestBody(req, { maxBytes: drainBytes, maxMs: drainMs });
  if (outcome.exceeded) {
    if (req.socket && !req.socket.destroyed) req.socket.destroy();
    if (!res.destroyed && !res.writableEnded) res.destroy();
  } else if (!res.writableEnded && !res.destroyed) {
    res.end();
  }
  return outcome;
}

/**
 * Who is calling: a direct-local caller (the central check stamped req.localTrusted), the owner, an admin, someone
 * else signed in, or null for a visitor.
 */
function callerOf(req) {
  if (req.localTrusted === true) return { role: 'local', pubkey: null };
  const s = req.session;
  if (!s || s.authenticated !== true || !s.pubkey) return null;
  const owner = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', '');
  if (owner && s.pubkey === owner) return { role: 'owner', pubkey: s.pubkey };
  if (getAdminPubkeys().includes(s.pubkey)) return { role: 'admin', pubkey: s.pubkey };
  return { role: 'signed-in', pubkey: s.pubkey };
}

/** Whether `caller` may use something open to `access`; if not, the refusal, in the central check's words. */
function gate(access, caller) {
  const ownerOnly = access === 'owner-only';
  if (!caller) {
    return { status: 401, body: { success: false, error: ownerOnly ? 'Sign in as the owner to do this.' : 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
  }
  if (caller.role === 'local' || caller.role === 'owner') return null;
  if (!ownerOnly && caller.role === 'admin') return null;
  return { status: 403, body: { success: false, error: ownerOnly ? 'Only the owner can do this.' : 'Only the owner or an admin can do this.', code: 'not-allowed' } };
}

/**
 * Run `after` once the response has finished or closed, whichever comes first, and only once — at once when it already
 * has (`isClosed()`), since a client that gave up before the answer must not stop the work (ADR
 * graph-operations-foundation/0002 Amendment 1).
 */
function afterResponse(res, after, op, isClosed) {
  if (!after || !after.length) return;
  let ran = false;
  const go = () => { if (ran) return; ran = true; runAfterAnswer(after, op); };
  if (isClosed() || res.writableFinished || res.destroyed) { go(); return; }
  res.on('finish', go);
  res.on('close', go);
}

/** Send a file result as an attachment (ADR graph-operations-foundation/0002 Decision 10). */
function sendFile(res, file) {
  res.status(200);
  res.set({
    'Content-Type': file.contentType,
    'Content-Length': String(file.size),
    'Content-Disposition': `attachment; filename="${safeFileName(file.name)}"`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  const stream = file.open();
  // Once the headers are out, a failure can only cut the response short.
  stream.on('error', (err) => {
    console.error(`[operations] sending ${file.name} failed: ${(err && err.message) || err}`);
    res.destroy(err);
  });
  // A client that goes away stops the reading too, so the file isn't held open.
  res.on('close', () => { if (!res.writableFinished) stream.destroy(); });
  stream.pipe(res);
}

function operationHandler(op, drainOpts = {}) {
  const fileBody = hasFileBody(op.declaration);
  // A file body's operation takes its inputs from the query string, as a read does.
  const source = op.method === 'GET' || fileBody ? 'query' : 'body';
  return async function tapestryOperation(req, res) {
    // Express 4 doesn't catch a rejected async handler, and an unhandled rejection ends the process, so nothing may
    // escape this function (review round 1, non-blocking 1). That includes a result res.json can't serialize: it
    // throws before any header is sent, so the catch still answers 500 `failed`.
    let closed = false;
    res.once('close', () => { closed = true; });
    let body;
    try {
      const caller = callerOf(req);
      const refused = gate(op.access, caller);
      if (refused) return await answerJson(req, res, refused.status, refused.body, { ...drainOpts, body });
      if (fileBody) {
        // The connection closes after the answer: a body left unread is never parsed as the next request.
        res.set('Connection', 'close');
        const spec = op.declaration.body.file;
        const type = mediaType(req.headers['content-type']);
        if (!spec.contentTypes.map((t) => t.toLowerCase()).includes(type)) {
          return await answerJson(req, res, 415, { success: false, error: `${op.group} ${op.name} takes a body of type ${spec.contentTypes.join(' or ')}, not ${type || 'none'}.`, code: 'wrong-content-type' }, { ...drainOpts, body });
        }
        const declared = req.headers['content-length'];
        if (declared !== undefined && Number(declared) > spec.maxBytes) {
          return await answerJson(req, res, 413, { success: false, error: `The body is ${declared} bytes; ${op.group} ${op.name} takes at most ${spec.maxBytes}.`, code: 'too-large' }, { ...drainOpts, body });
        }
        body = limitStream(req, spec.maxBytes, 'The body');
        // A body nobody reads, or not yet (a graph operation loads the reader first), may still pass its limit: the
        // stream then keeps its error for a reader, and the process doesn't stop on it.
        body.on('error', () => {});
      } else if (op.method === 'POST' && mediaType(req.headers['content-type']) !== 'application/json') {
        const type = mediaType(req.headers['content-type']);
        return await answerJson(req, res, 415, { success: false, error: `${op.group} ${op.name} takes a JSON body, sent with Content-Type: application/json, not ${type || 'no Content-Type'}. Send {} when it takes no inputs.`, code: 'wrong-content-type' }, { ...drainOpts, body });
      }
      const raw = source === 'query' ? req.query : req.body;
      const { result: answer, header } = await T.measure(`${op.group} ${op.name}`, () => callOperation(op, raw, { via: 'http', caller, body }, { source }));
      res.set('Server-Timing', header);
      afterResponse(res, answer.after, op, () => closed);
      if (answer.file) return sendFile(res, answer.file);
      return await answerJson(req, res, answer.status, answer.body, { ...drainOpts, body });
    } catch (err) {
      if (res.headersSent) return undefined;
      if (hasUnreadBody(req)) {
        return await answerJson(req, res, 500, { success: false, error: `${op.group} ${op.name} failed: ${failureMessage(err)}`, code: 'failed' }, { ...drainOpts, body });
      }
      if (hasIncomingBody(req) && !req.readableEnded) res.set('Connection', 'close');
      detachBody(req, body);
      return res.status(500).json({ success: false, error: `${op.group} ${op.name} failed: ${failureMessage(err)}`, code: 'failed' });
    }
  };
}

function listHandler(opts) {
  return function tapestryOperationsList(req, res) {
    const caller = callerOf(req);
    const refused = gate('owner-and-admins', caller);
    if (refused) return res.status(refused.status).json(refused.body);
    const { operations, problems } = loadOperations(opts);
    const visible = operations.filter((op) => caller.role !== 'admin' || op.access === 'owner-and-admins');
    // `caller` lets a client (the external CLI, ADR graph-operations-foundation/0006 Decision 7) tell the owner from an admin.
    return res.json({
      success: true,
      data: { caller: { role: caller.role, pubkey: caller.pubkey }, operations: visible.map(listEntry), problems: problems.map(({ file, problem }) => ({ file, problem })) },
    });
  };
}

/**
 * Register one route per valid operation in the catalog at `dir` (src/operations/catalog by default), and the list.
 * A declaration that breaks a rule is left out, and each problem is logged once.
 */
function registerOperationRoutes(app, { dir, drainBytes, drainMs } = {}) {
  const opts = { dir };
  const drainOpts = {
    ...(drainBytes !== undefined ? { drainBytes } : {}),
    ...(drainMs !== undefined ? { drainMs } : {}),
  };
  const { operations, problems } = loadOperations(opts);
  for (const p of problems) console.warn(`[operations] left out ${p.file}: ${p.problem}`);
  for (const op of operations) app[op.method.toLowerCase()](op.route, operationHandler(op, drainOpts));
  app.get(LIST_ROUTE, listHandler(opts));
}

module.exports = {
  registerOperationRoutes,
  callerOf,
  gate,
  answerJson,
  drainRequestBody,
  REFUSED_BODY_DRAIN_BYTES,
  REFUSED_BODY_DRAIN_MS,
};
