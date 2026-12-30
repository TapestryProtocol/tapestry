/**
 * The Look setting: Linen or Kilim, kept per browser (story brain-home #4, ADR brain-home/0002).
 *
 * Reading precedence:
 *   1. This site's stored value under `tapestry_look`, if strictly 'linen' or 'kilim'.
 *   2. Else the `tapestry_look` cookie, if its first matching value is strictly 'linen' or 'kilim'.
 *   3. Else Linen ('linen').
 *
 * Writing stores on this site only; the app never writes the cookie.
 *
 * Pure CJS, zero requires, no DOM. Imported by the browser through the `@tapestry/look` alias in ui/vite.config.js.
 */

'use strict';

const STORAGE_KEY = 'tapestry_look';
const COOKIE_NAME = 'tapestry_look';
const CHOICES = Object.freeze(['linen', 'kilim']);
const DEFAULT_CHOICE = 'linen';
const SKINS = Object.freeze({ linen: '2', kilim: '1' });
// Font specifications live outside ui/src so stylesheet font-name isolation checks stay intact.
const FONT_SPECS = Object.freeze({
  linen: "400 15.5px 'Instrument Sans'",
  kilim: '400 16px Commissioner',
});

function isValidLook(value) {
  return value === 'linen' || value === 'kilim';
}

function normalizeLook(value) {
  return isValidLook(value) ? value : DEFAULT_CHOICE;
}

function skinForLook(value) {
  return SKINS[normalizeLook(value)];
}

// Never throws: missing, blocked, throwing, or invalid storage reads as null so cookie fallback can run.
function readStoredLook(storage) {
  try {
    const raw = storage ? storage.getItem(STORAGE_KEY) : null;
    return isValidLook(raw) ? raw : null;
  } catch {
    return null;
  }
}

function skipInlineSpaces(str, start, end) {
  let i = start;
  while (i < end) {
    const code = str.charCodeAt(i);
    if (code !== 32 && code !== 9) break;
    i += 1;
  }
  return i;
}

function trimEndInlineSpaces(str, start, end) {
  let i = end;
  while (i > start) {
    const code = str.charCodeAt(i - 1);
    if (code !== 32 && code !== 9) break;
    i -= 1;
  }
  return i;
}

/**
 * Hand-parsed defensive cookie reader (O(n), zero regex, zero decodeURIComponent).
 * Takes the first exact `tapestry_look` entry even if its value is invalid; rejects names that merely end in
 * `tapestry_look`, skips ASCII spaces and tabs only, and checks lengths before slicing oversized values.
 */
function readCookieLook(cookieString) {
  if (typeof cookieString !== 'string' || cookieString.length === 0) return null;
  const targetLen = COOKIE_NAME.length;
  const len = cookieString.length;
  let pos = 0;

  while (pos < len) {
    const semi = cookieString.indexOf(';', pos);
    const pairEnd = semi === -1 ? len : semi;
    const eq = cookieString.indexOf('=', pos);

    if (eq !== -1 && eq < pairEnd) {
      const nameStart = skipInlineSpaces(cookieString, pos, eq);
      const nameEnd = trimEndInlineSpaces(cookieString, nameStart, eq);
      if (nameEnd - nameStart === targetLen && cookieString.slice(nameStart, nameEnd) === COOKIE_NAME) {
        const valStart = skipInlineSpaces(cookieString, eq + 1, pairEnd);
        const valEnd = trimEndInlineSpaces(cookieString, valStart, pairEnd);
        if (valEnd - valStart !== 5) return null;
        const val = cookieString.slice(valStart, valEnd);
        return isValidLook(val) ? val : null;
      }
    }

    if (semi === -1) break;
    pos = semi + 1;
  }

  return null;
}

function readLook(storage, cookieString) {
  return readStoredLook(storage) || readCookieLook(cookieString) || DEFAULT_CHOICE;
}

// Never throws: returns false when storage is unavailable or throws (choice still applies for this page).
function writeStoredLook(storage, look) {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, normalizeLook(look));
    return true;
  } catch {
    return false;
  }
}

/**
 * Bar logo rule: follows the bar's ground, not Light/Dark alone (ADR brain-home/0002 Decision 3).
 *   Linen + Light -> light bar  -> plain
 *   Linen + Dark  -> dark bar   -> reversed
 *   Kilim + Light -> black bar  -> reversed
 *   Kilim + Dark  -> yellow bar -> plain
 */
function barUsesReversedLogo(look, appearance) {
  const isDark = appearance === 'dark';
  return normalizeLook(look) === 'kilim' ? !isDark : isDark;
}

module.exports = {
  STORAGE_KEY,
  COOKIE_NAME,
  CHOICES,
  DEFAULT_CHOICE,
  SKINS,
  FONT_SPECS,
  isValidLook,
  normalizeLook,
  skinForLook,
  readStoredLook,
  readCookieLook,
  readLook,
  writeStoredLook,
  barUsesReversedLogo,
};
