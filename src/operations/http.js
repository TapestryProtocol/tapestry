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

function operationHandler(op) {
  const fileBody = hasFileBody(op.declaration);
  // A file body's operation takes its inputs from the query string, as a read does.
  const source = op.method === 'GET' || fileBody ? 'query' : 'body';
  return async function tapestryOperation(req, res) {
    // Express 4 doesn't catch a rejected async handler, and an unhandled rejection ends the process, so nothing may
    // escape this function (review round 1, non-blocking 1). That includes a result res.json can't serialize: it
    // throws before any header is sent, so the catch still answers 500 `failed`.
    let closed = false;
    res.once('close', () => { closed = true; });
    try {
      const caller = callerOf(req);
      const refused = gate(op.access, caller);
      if (refused) return res.status(refused.status).json(refused.body);
      let body;
      if (fileBody) {
        // The connection closes after the answer: a body left unread is never parsed as the next request.
        res.set('Connection', 'close');
        const spec = op.declaration.body.file;
        const type = mediaType(req.headers['content-type']);
        if (!spec.contentTypes.map((t) => t.toLowerCase()).includes(type)) {
          return res.status(415).json({ success: false, error: `${op.group} ${op.name} takes a body of type ${spec.contentTypes.join(' or ')}, not ${type || 'none'}.`, code: 'wrong-content-type' });
        }
        const declared = req.headers['content-length'];
        if (declared !== undefined && Number(declared) > spec.maxBytes) {
          return res.status(413).json({ success: false, error: `The body is ${declared} bytes; ${op.group} ${op.name} takes at most ${spec.maxBytes}.`, code: 'too-large' });
        }
        body = limitStream(req, spec.maxBytes, 'The body');
        // A body nobody reads, or not yet (a graph operation loads the reader first), may still pass its limit: the
        // stream then keeps its error for a reader, and the process doesn't stop on it.
        body.on('error', () => {});
      } else if (op.method === 'POST' && mediaType(req.headers['content-type']) !== 'application/json') {
        const type = mediaType(req.headers['content-type']);
        return res.status(415).json({ success: false, error: `${op.group} ${op.name} takes a JSON body, sent with Content-Type: application/json, not ${type || 'no Content-Type'}. Send {} when it takes no inputs.`, code: 'wrong-content-type' });
      }
      const raw = source === 'query' ? req.query : req.body;
      const answer = await callOperation(op, raw, { via: 'http', caller, body }, { source });
      afterResponse(res, answer.after, op, () => closed);
      if (answer.file) return sendFile(res, answer.file);
      return res.status(answer.status).json(answer.body);
    } catch (err) {
      if (res.headersSent) return undefined;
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
function registerOperationRoutes(app, { dir } = {}) {
  const opts = { dir };
  const { operations, problems } = loadOperations(opts);
  for (const p of problems) console.warn(`[operations] left out ${p.file}: ${p.problem}`);
  for (const op of operations) app[op.method.toLowerCase()](op.route, operationHandler(op));
  app.get(LIST_ROUTE, listHandler(opts));
}

module.exports = { registerOperationRoutes, callerOf, gate };
