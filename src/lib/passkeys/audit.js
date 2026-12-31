'use strict';
/**
 * The record of what was done with passkeys (ADR security-auth-exposure/0016 Decision 11), one JSON line for each event:
 * audit.log for what was done, and refused.log for what was refused. Anyone can be refused, so those have a file and a size
 * limit of their own and never take the room of the others. `passkey` is the one a line is about, and `by` the one that
 * approved it. A line is built from the words and numbers below, so a link, a challenge or an id can't reach it.
 */

const fs = require('fs');
const path = require('path');
const { makeFolder, coded } = require('./files');

const EVENTS = new Set(['link-made', 'added', 'signed-in', 'removed', 'refused']);
const REASONS = new Set([
  'by-host', 'by-link', 'by-passkey', 'by-nostr-key', 'not-accepted', 'link-not-good', 'removed-passkey', 'counter', 'too-many',
]);
const FIELDS = new Set(['passkey', 'by', 'reason']);
const MINUTE = 60 * 1000;
const REFUSALS_A_MINUTE = 5;

function createAudit({ dir, now = Date.now, maxBytes = 1024 * 1024 }) {
  let since = -Infinity;
  let written = 0;
  let leftOut = 0;

  /** Add a line to <name>.log. A full one becomes <name>.1.log, in place of the one before it. */
  function append(name, line) {
    const file = path.join(dir, `${name}.log`);
    const text = `${JSON.stringify({ at: new Date(now()).toISOString(), ...line })}\n`;
    makeFolder(dir);
    let size = 0;
    try { ({ size } = fs.statSync(file)); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    if (size + Buffer.byteLength(text) > maxBytes) fs.renameSync(file, path.join(dir, `${name}.1.log`));
    fs.appendFileSync(file, text, { mode: 0o600 });
  }

  /** Write one line. It throws when the line can't be written, for an event that may not happen without it. */
  function write(event, detail = {}) {
    const known = EVENTS.has(event) && Object.keys(detail).every((k) => FIELDS.has(k))
      && [detail.passkey, detail.by].every((n) => n === undefined || Number.isInteger(n))
      && (detail.reason === undefined || REASONS.has(detail.reason));
    if (!known) throw coded('audit-words', 'An audit line takes only the words it knows.');
    append(event === 'refused' ? 'refused' : 'audit', { event, ...detail });
  }

  function warned(fn) {
    try { fn(); } catch (err) { console.warn(`Passkeys: an audit line could not be written (${err.code || err.name}).`); }
  }

  return {
    write,
    /** Write one line, or warn and go on, for an event that must happen all the same. */
    note(event, detail) { warned(() => write(event, detail)); },
    /** Note a refused try, a few a minute at most. The next line written says how many were left out. */
    refused(detail) {
      if (now() - since >= MINUTE) { since = now(); written = 0; }
      if (written >= REFUSALS_A_MINUTE) { leftOut += 1; return; }
      written += 1;
      const skipped = leftOut;
      leftOut = 0;
      warned(() => (skipped ? append('refused', { event: 'refused', reason: REASONS.has(detail.reason) ? detail.reason : 'not-accepted', left_out: skipped }) : write('refused', detail)));
    },
  };
}

module.exports = { createAudit };
