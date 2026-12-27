'use strict';
/**
 * With the session cookie kept to HTTPS, a session whose cookie is not Secure is no session (ADR
 * security-auth-exposure/0014).
 *
 * The rule beside ownOrigin's: that one drops a request's cookie by what the request says, before anything reads it, and
 * this one needs what is stored with the session, so it stands where a session is read. express-session keeps each
 * session's cookie attributes in the store and restores them from there, not from its options. This store asks the real
 * one and answers "none" for a session whose stored cookie isn't Secure. express-session then goes on as for a cookie it
 * doesn't know: signed out, with nothing set until a sign-in begins. src/app.js gives it to the app's session and the
 * gate's alike. The stored session is left alone, and ends at its own time.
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
      return done(null, session && session.cookie && session.cookie.secure === true ? session : null);
    });
  }

  set(id, session, done) { this.store.set(id, session, done); }

  destroy(id, done) { this.store.destroy(id, done); }
}

module.exports = { SecureSessionStore };
