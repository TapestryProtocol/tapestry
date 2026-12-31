'use strict';
/**
 * The one place that loads a session (ADR security-auth-exposure/0016 Decision 6). The gate of a private brain and the app
 * both load theirs here.
 *
 * A session that a passkey opened holds the passkey's number and mark. It stands only while that passkey counts, so removing the
 * passkey, turning passkeys off, or a change of owner or address ends it at its next request: it is taken out of the
 * store, and the request goes on as one with no session. One that can't be taken out counts as none all the same.
 */

const session = require('express-session');
const { sessionStands } = require('../lib/passkeys');

/** @param {object} options  the express-session options */
function loadSession(options) {
  const load = session(options);
  return function loadSessionOnce(req, res, next) {
    if (req.session) return next(); // The gate loaded it.
    return load(req, res, (err) => {
      if (err) return next(err);
      const { session: found } = req;
      if (!found || found.passkey === undefined || sessionStands(found.passkey, found.pubkey)) return next();
      return found.regenerate((failure) => {
        if (failure) console.error(`Session: one whose passkey no longer counts could not be ended (${failure.code || failure.name}); it counts as none.`);
        next();
      });
    });
  };
}

module.exports = { loadSession };
