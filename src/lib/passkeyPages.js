'use strict';
/**
 * What the pages for a passkey make of the server's answers (story security-auth-exposure #36, ADR
 * security-auth-exposure/0016). Pure CJS, so Node tests and Vite share one source.
 *
 * The answers read here are those of src/api/auth/passkeys.js and of the owner's guard in front of it.
 */

/** The server's refusals, as what a page has words for. */
const REFUSALS = Object.freeze({
  'not-accepted': 'cancelled',
  'removed-passkey': 'removed',
  'link-not-good': 'deadLink',
  'no-passkey': 'gone',
  'not-first': 'notFirst',
  'already-saved': 'already',
  'too-many': 'tooMany',
});

/** Null when the server did what was asked, else why it did not. `answer` is { reached, status, body }. */
function refusalOf(answer) {
  if (!answer || !answer.reached) return 'notReached';
  const { status, body } = answer;
  if (body.success === true) return null;
  if (status === 401) return 'signedOut';
  if (status === 403) return 'notOwner';
  return Object.hasOwn(REFUSALS, body.code) ? REFUSALS[body.code] : 'unavailable';
}

/** The secret in the address of a one-time link, from what follows its #, or null. */
function secretIn(hash) {
  const found = /^#setup=([A-Za-z0-9_-]+)$/.exec(String(hash || ''));
  return found ? found[1] : null;
}

/** A date as the card shows it, "30 Dec 2026", in the reader's own time zone. */
const dayOf = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

module.exports = { refusalOf, secretIn, dayOf };
