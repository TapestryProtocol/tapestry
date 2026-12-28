'use strict';
/**
 * The gate of a private brain (ADR security-auth-exposure/0012 Decision 4).
 *
 * src/app.js mounts it below ownOrigin and above everything that can answer. A request goes on when its caller may read,
 * or when it is on the list of what is open to everyone. Any other gets the closed answer, which is the same whether or
 * not the path exists. src/lib/readAccess.js holds both rules.
 *
 * mayRead(req) is asked twice. The first time there is no session yet, so it says yes to a genuinely local caller and to
 * anyone on a public brain, and neither costs a session read. A firmware install's in-process requests pass here too,
 * with a response object of their own (src/firmware/install.js). The second time it judges the session.
 */

const session = require('express-session');
const { mayRead, isAlwaysOpen } = require('../lib/readAccess');

const CLOSED = Object.freeze({ success: false, code: 'sign-in-required', error: 'Sign in as the owner or an admin to open this.' });

/** The closed answer to a request for data. GET /api/read-access/check gives it too. */
function answerClosed(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(401).json(CLOSED);
}

/** Whether a browser asks for a page: only then is a redirect of use. */
function asksForAPage(req) {
  return (req.method === 'GET' || req.method === 'HEAD')
    && !/^\/api\//i.test(req.path)
    && /\btext\/html\b/i.test(req.headers.accept || '');
}

// A path and query longer than this, as it is written into the header, is left out: a header has room for only so much.
const LONGEST_NEXT = 2000;

function close(req, res) {
  if (!asksForAPage(req)) return answerClosed(res);
  // Relative, so that the address never comes from a header. The page checks `next` again (src/lib/signInReturn.js).
  const query = req.url.indexOf('?');
  const next = encodeURIComponent(req.path + (query === -1 ? '' : req.url.slice(query)));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Location', next.length > LONGEST_NEXT ? '/sign-in' : `/sign-in?next=${next}`);
  return res.status(302).end();
}

/** @param {object} sessionOptions  the app's own express-session options, so both read a session the same way */
function readAccessGate(sessionOptions) {
  const loadSession = session(sessionOptions);
  return function gate(req, res, next) {
    if (mayRead(req) || isAlwaysOpen(req.method, req.path)) return next();
    return loadSession(req, res, (err) => {
      if (err) console.error(`Read access: a session could not be read (${err.code || err.name}), so the request got the closed answer.`);
      if (!err && mayRead(req)) return next();
      return close(req, res);
    });
  };
}

module.exports = { readAccessGate, answerClosed };
