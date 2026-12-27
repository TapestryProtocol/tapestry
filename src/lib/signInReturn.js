'use strict';
/**
 * Where the sign-in page sends a visitor afterwards (ADR security-auth-exposure/0012).
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/signInReturn` alias in ui/vite.config.js.
 */

const FRONT_PAGE = '/';
const SIGN_IN_PATH = '/sign-in';

// eslint-disable-next-line no-control-regex
const NOT_IN_A_PATH = /[\\\u0000-\u001f\u007f-\u009f]/;

/** Whether the app would show the sign-in page for this path: its router ignores case and a slash at the end. */
function isSignInPath(pathname) {
  let plain;
  try { plain = decodeURIComponent(pathname); } catch { return false; }
  return plain.toLowerCase().replace(/\/+$/, '') === SIGN_IN_PATH;
}

/**
 * The address to go to: `next` with its query and hash when it is a path in this app, else the front page. A path in this
 * app starts with exactly one slash, holds no backslash and no control character, stays on `origin`, and is not the
 * sign-in page.
 */
function safeNext(next, origin) {
  if (typeof next !== 'string' || !/^\/(?!\/)/.test(next) || NOT_IN_A_PATH.test(next)) return FRONT_PAGE;
  let url;
  try { url = new URL(next, origin); } catch { return FRONT_PAGE; }
  // Resolving takes dot segments out, which can leave two slashes at the start.
  if (url.origin !== origin || url.pathname.startsWith('//') || isSignInPath(url.pathname)) return FRONT_PAGE;
  return url.pathname + url.search + url.hash;
}

module.exports = { safeNext };
