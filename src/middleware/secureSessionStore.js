'use strict';
/**
 * With the session cookie kept to HTTPS, a session whose cookie is not Secure is no session (ADR
 * security-auth-exposure/0014).
 *
 * The rule beside ownOrigin's: that one drops a request's cookie by what the request says, before anything reads it, and
 * this one needs what is stored with the session, so it stands where a session is read. express-session keeps each
 * session's cookie attributes in the store and restores them from there, not from its options. This store asks the real
 * one, and a session whose stored cookie isn't Secure it ends there and answers as "none". express-session then goes on as
 * for a cookie it doesn't know: signed out, with nothing set until a sign-in begins. The session stays ended if the
 * setting is turned off again. One that can't be ended is still "none", and a line in the log says so. src/app.js gives
 * this store to the app's session and the gate's alike.
 */

const { Store } = require('express-session');

class SecureSessionStore extends Store {
  /** @param {object} store  the express-session store that keeps the sessions */
  constructor(store) {
    super();
    this.store = store;
    // express-session stops asking a store that says it is disconnected, and touches one that can be touched.
    for (const event of ['connect', 'disconnect']) store.on(event, () => this.emit(event));
    if (typeof store.touch === 'function') this.touch = (id, session, done) => store.touch(id, session, done);
  }

  get(id, done) {
    this.store.get(id, (err, session) => {
      if (err) return done(err);
      if (!session || (session.cookie && session.cookie.secure === true)) return done(null, session);
      return this.store.destroy(id, (failure) => {
        if (failure) console.error(`Session cookie: a session whose cookie is not Secure could not be ended (${failure.code || failure.name}); it counts as none.`);
        done(null, null);
      });
    });
  }

  set(id, session, done) { this.store.set(id, session, done); }

  destroy(id, done) { this.store.destroy(id, done); }
}

module.exports = { SecureSessionStore };
