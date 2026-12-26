'use strict';
/**
 * A request from another origin has no session (ADR security-auth-exposure/0011 Decision 2).
 *
 * The first middleware in the app. For a request that isOwnOrigin() says is another origin's, it drops the cookie before
 * anything reads it, so no later code, a route added later included, finds a session. It holds for every method and for
 * a request to open a WebSocket. It leaves the response alone: a firmware install's in-process requests come this way
 * with a response object of their own (src/firmware/install.js).
 */

const { isOwnOrigin } = require('../lib/instance-access');

function ownOrigin(req, res, next) {
  if (!isOwnOrigin(req)) delete req.headers.cookie;
  next();
}

module.exports = { ownOrigin };
