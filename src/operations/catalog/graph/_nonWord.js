'use strict';
/**
 * Shared helpers for `graph describe-non-word` and `graph lookup-nodes`: W7 worked-out names, UTC date formatting
 * matching `list-nodes.js`, and R.POV summary objects.
 */

const { WORDS, MONTHS, fill } = require('../../../lib/explorerWords');

const { W7 } = WORDS;
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const povSummary = (pov) => ({ name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored });

/**
 * Format an ISO UTC timestamp (`YYYY-MM-DDTHH:MM:...`) as `8 Dec 2026, 20:14 UTC`, matching `list-nodes.js`.
 */
function formatUtcDate(at) {
  if (typeof at !== 'string' || at.length < 16) return null;
  const monthIdx = Number(at.slice(5, 7)) - 1;
  const month = MONTHS[monthIdx];
  const day = parseInt(at.slice(8, 10), 10);
  const year = at.slice(0, 4);
  const time = at.slice(11, 16);
  if (!month || !Number.isInteger(day) || !/^\d{4}$/.test(year) || !/^\d{2}:\d{2}$/.test(time)) return null;
  return `${day} ${month} ${year}, ${time} UTC`;
}

/**
 * Compute W7 workedOutName for one node given its kind and own/related strings.
 */
function workedOutNameFor({ kind, ownName, tagType, ownerName, operation, at, pubkey, headerName }) {
  if (text(ownName)) return null;
  if (kind === 'tag-node') {
    const owner = text(ownerName);
    if (!owner) return null;
    if (tagType === 'json') return fill(W7[0], { name: owner });
    if (text(tagType)) return fill(W7[1], { type: tagType, name: owner });
    return null;
  }
  if (kind === 'change-entry') {
    const op = text(operation);
    const date = formatUtcDate(at);
    if (!op || !date) return null;
    return fill(W7[2], { operation: op, date });
  }
  if (kind === 'person-node') {
    if (typeof pubkey !== 'string' || pubkey.length < 8) return null;
    return fill(W7[3], { '8 characters': pubkey.slice(0, 8) });
  }
  if (kind === 'placeholder') {
    const named = text(headerName);
    if (!named) return null;
    return fill(W7[4], { name: named });
  }
  return null;
}

module.exports = { povSummary, formatUtcDate, workedOutNameFor, text };
