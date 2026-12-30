'use strict';
/**
 * A brain's admins, as its Connect and Settings pages show them (story brain-home #5, ADR brain-home/0003). Pure CJS, so
 * Node tests and Vite share one source.
 *
 * The answers read here are those of src/api/admin/index.js and of the access check in front of it
 * (src/middleware/auth.js). Each refusal is named by its key in WORDS.admins.refusals.
 */

const { shortNpubOf } = require('./brainHome');

const HEX64 = /^[0-9a-f]{64}$/;

/** What was pasted, as a hex key. Null for an address, which only the server can look up, and for what is no key. */
function hexOf(pasted, decode) {
  const t = String(pasted || '').trim().toLowerCase();
  if (HEX64.test(t)) return t;
  if (!/^(npub|nprofile)1/.test(t)) return null;
  try {
    const { type, data } = decode(t);
    return type === 'nprofile' ? data.pubkey : data;
  } catch {
    return null;
  }
}

/**
 * Why a pasted text is not sent at all, or null. A secret key never leaves the page. In hex a secret key and a public one
 * look the same, so no bare hex key is sent, though the server takes one (ADR brain-home/0003, amendment 1).
 */
function refusedBeforeSending(pasted) {
  const t = String(pasted || '').trim();
  if (!t) return 'noKey';
  if (/nsec1/i.test(t)) return 'secretKey';
  return HEX64.test(t.toLowerCase()) ? 'maybeSecret' : null;
}

/** Null when the server did what was asked, else why it did not. `answer` is { reached, status, body }. */
function refusalOf(answer) {
  if (!answer || !answer.reached) return 'notReached';
  const { status, body } = answer;
  if (body.success === true) return null;
  const says = String(body.error || '');
  if (status === 401) return 'signedOut';
  if (status === 403) return 'notOwner';
  if (status === 404) return 'alreadyRemoved';
  if (status === 409) return 'alreadyAdmin';
  if (status !== 400) return 'notSaved';
  if (/^identifier is required|^No identifier/.test(says)) return 'noKey';
  if (/^The owner /.test(says)) return 'ownKey';
  if (/^NIP-05 verification failed/.test(says)) return 'noKeyAtAddress';
  return 'notAKey';
}

/** Whoever holds a key writes its profile, so the name may be missing, blank, or not text at all. */
function nameOf(admin) {
  for (const v of [admin.name, admin.display_name]) if (typeof v === 'string' && v.trim()) return v.trim();
  return null;
}

/**
 * The rows of the list, each { pubkey, name, short }. The owner's own key is left out: a launched brain starts with it
 * on the server's list, and the owner needs no admin's rights. So is anything that is not a key, which the server drops
 * at its next save. A key saved in upper case shows once, in the lower-case form the server removes it by.
 */
function rowsOf(admins, { ownerPubkey, encodeNpub }) {
  const own = String(ownerPubkey || '').toLowerCase();
  const rows = new Map();
  for (const a of admins) {
    const pubkey = String((a && a.pubkey) || '').trim().toLowerCase();
    if (!HEX64.test(pubkey) || pubkey === own || rows.has(pubkey)) continue;
    rows.set(pubkey, { pubkey, name: nameOf(a), short: shortNpubOf(pubkey, encodeNpub) });
  }
  return [...rows.values()];
}

/** The row to focus when `gone` leaves the list: the next one still there, else the one before it, else null. */
function rowNear(before, after, gone) {
  const at = before.findIndex((r) => r.pubkey === gone);
  const there = new Set(after.map((r) => r.pubkey));
  const near = [...before.slice(at + 1), ...before.slice(0, Math.max(at, 0)).reverse()].find((r) => there.has(r.pubkey));
  return near ? near.pubkey : null;
}

module.exports = { hexOf, refusedBeforeSending, refusalOf, rowsOf, rowNear };
