'use strict';
/**
 * Advanced, "Neo4j properties": the rules for what its rows draw (story tapestry-explorer-nodes #4, ADR
 * tapestry-explorer-nodes/0004 Decisions 4 and 7). graph describe-properties answers the node as stored; these
 * functions turn its answer into the words and the text the tab shows.
 *
 *   authorWords(author, WORDS)          X201's value for author.as: assistant, owner, another, else none
 *   tagEntry(tag, ownerName, WORDS)     { words, value, label } for one entry of "Tag nodes · {n}": its link's words (the
 *                                       read's worked-out name, else W7 with ownerName or X84), its value as drawn (the
 *                                       first 80 characters, "…" when longer; null for a json tag node or no value),
 *                                       and its accessible name (L25 where a value is drawn, else the words)
 *   valueText(value)                    a stored value as text: a string as stored, a number as JavaScript writes it,
 *                                       a boolean as true or false, a list as JSON; '' for none
 *   timestampOf(name, value)            null, or { seconds, date } for a finite number whose name is created_at or ends
 *                                       in _at or At: seconds below 100,000,000,000, milliseconds from there
 *   readableDate(seconds)               "19 Nov 2026, 17:41 UTC": the day, the month's first three letters, the year,
 *                                       then the hour and minute in UTC
 *   rawRows(properties)                 each property { name, value } as { name, text, date, cut }, in the order given;
 *                                       cut holds the first 300 characters when the text is longer, else null
 *   shortAddress(origin, key)           the node's short address: the origin, /explorer/node/, the key
 *
 *   DIFF_LIMIT                           20: initial rows shown in a "Compared" difference table
 *   deepEqual(a, b)                      strict recursive JSON equality
 *   diffJson(left, right)                differences between two JSON values as [{ path, left: { set, text }, right: { set, text } }]
 *   utcDateText(isoOrSeconds)            UTC date formatted as "16 Nov 2026, 07:23 UTC", or null
 *   storedPlaceName(index, total, WORDS) { card, short } for the index-th json tag node card
 *   storedBuildLine(holds, builtAt, WORDS) RA10, RA11 or RA12 for the Tapestry JSON card
 *   storedReasonsOf(check, answer, WORDS, reasonsOf) reasons for one schema check in Stored JSON (RA4 for missing graphContext)
 *   comparedPairsOf(places, WORDS)       pairwise comparison summary & diffs for settled places holding JSON
 *   viewerLines(text)                    stored text split into full array of lines for the inline JSON viewer
 *
 * Pure CJS. Imported by the browser through the `@tapestry/explorerAdvanced` alias in ui/vite.config.js.
 */

const { MONTHS, fill } = require('./explorerWords');

const PREVIEW_MAX = 80;
const VALUE_MAX = 300;
const MILLISECONDS_FROM = 100000000000;
const AUTHOR_INDEX = { assistant: 0, owner: 1, another: 2 };

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);

function authorWords(author, WORDS) {
  const i = author && Object.prototype.hasOwnProperty.call(AUTHOR_INDEX, author.as) ? AUTHOR_INDEX[author.as] : 3;
  return WORDS.X201[i];
}

function tagEntry(tag, ownerName, WORDS) {
  const type = text(tag && tag.type);
  const name = text(ownerName) || WORDS.X84;
  const words = text(tag && tag.workedOutName)
    || (type === 'json' ? fill(WORDS.W7[0], { name }) : fill(WORDS.W7[1], { type: type || WORDS.X84, name }));
  const preview = type === 'json' ? null : text(tag && tag.preview);
  const value = preview === null ? null : (typeof tag.length === 'number' && tag.length > PREVIEW_MAX ? `${preview.slice(0, PREVIEW_MAX)}…` : preview);
  const label = value === null ? words : fill(WORDS.L25, { name: words, value });
  return { words, value, label };
}

function valueText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

const pad = (n) => String(n).padStart(2, '0');

function readableDate(seconds) {
  const d = new Date(Math.floor(seconds) * 1000);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function timestampOf(name, value) {
  if (typeof name !== 'string' || !(name === 'created_at' || name.endsWith('_at') || name.endsWith('At'))) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const seconds = value < MILLISECONDS_FROM ? value : value / 1000;
  const date = readableDate(seconds);
  return date === null ? null : { seconds, date };
}

function rawRows(properties) {
  return (Array.isArray(properties) ? properties : []).map((p) => {
    const t = valueText(p.value);
    const stamp = timestampOf(p.name, p.value);
    return { name: p.name, text: t, date: stamp ? stamp.date : null, cut: t.length > VALUE_MAX ? t.slice(0, VALUE_MAX) : null };
  });
}

// A weft node's key stands in an address with its # written %23: a bare # would begin a fragment.
const inAddress = (key) => String(key).replace(/#/g, '%23');

function shortAddress(origin, key) {
  return `${String(origin || '').replace(/\/$/, '')}/explorer/node/${inAddress(key)}`;
}

const DIFF_LIMIT = 20;
const own = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const isPlainObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function utcDateText(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const seconds = value < MILLISECONDS_FROM ? value : value / 1000;
    return readableDate(seconds);
  }
  if (typeof value !== 'string' || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!own(b, k) || !deepEqual(a[k], b[k])) return false;
  }
  return true;
}

function encodedValue(v) {
  return JSON.stringify(v === undefined ? null : v);
}

function walkDiff(a, b, at, out) {
  if (deepEqual(a, b)) return;
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = [...Object.keys(a), ...Object.keys(b).filter((k) => !own(a, k))];
    for (const k of keys) {
      const next = at ? `${at}.${k}` : k;
      if (!own(a, k)) {
        out.push({ path: next, left: { set: false, text: null }, right: { set: true, text: encodedValue(b[k]) } });
      } else if (!own(b, k)) {
        out.push({ path: next, left: { set: true, text: encodedValue(a[k]) }, right: { set: false, text: null } });
      } else {
        walkDiff(a[k], b[k], next, out);
      }
    }
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i += 1) {
      const next = `${at}[${i}]`;
      if (i >= a.length) {
        out.push({ path: next, left: { set: false, text: null }, right: { set: true, text: encodedValue(b[i]) } });
      } else if (i >= b.length) {
        out.push({ path: next, left: { set: true, text: encodedValue(a[i]) }, right: { set: false, text: null } });
      } else {
        walkDiff(a[i], b[i], next, out);
      }
    }
    return;
  }
  out.push({
    path: at || '(root)',
    left: { set: true, text: encodedValue(a) },
    right: { set: true, text: encodedValue(b) },
  });
}

function diffJson(left, right) {
  const out = [];
  walkDiff(left, right, '', out);
  return out;
}

function storedPlaceName(index, total, WORDS) {
  if (total <= 1) return { card: WORDS.X205[0], short: WORDS.X205[0] };
  if (total === 2 && WORDS.X206[index]) return { card: WORDS.X206[index], short: `${WORDS.X205[0]} ${index + 1}` };
  return { card: `${WORDS.X205[0]} ${index + 1} of ${total}`, short: `${WORDS.X205[0]} ${index + 1}` };
}

function storedBuildLine(holds, builtAt, WORDS) {
  const date = utcDateText(builtAt);
  if (!date) return WORDS.RA12;
  return holds === 'json' ? fill(WORDS.RA10, { date }) : fill(WORDS.RA11, { date });
}

function storedReasonsOf(check, checksAnswer, WORDS, reasonsOfFn) {
  return reasonsOfFn(check, checksAnswer, WORDS).map((r) => (
    r && r.id === 'RS3' && r.fills && r.fills.name === 'graphContext'
      ? { id: 'RA4', form: 0, fills: {}, mono: [], details: null }
      : r
  ));
}

function comparedPairsOf(places, WORDS) {
  const list = Array.isArray(places) ? places : [];
  if (list.length === 0) return { kind: 'none', line: WORDS.RA14[0], note: WORDS.RA14[2], pairs: [] };
  if (list.length === 1) return { kind: 'one', line: WORDS.RA14[0], note: WORDS.RA14[1], pairs: [] };
  const pairs = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const left = list[i];
      const right = list[j];
      const diffs = diffJson(left.json, right.json);
      const count = diffs.length;
      const summary = count === 0
        ? WORDS.RA13[0]
        : count === 1
          ? WORDS.RA13[1]
          : fill(WORDS.RA13[2], { n: count.toLocaleString('en-US') });
      const twoTags = left.short === `${WORDS.X205[0]} 1` && right.short === `${WORDS.X205[0]} 2`;
      const title = twoTags ? WORDS.X208[3] : `${left.short} and ${right.short}`;
      let note = null;
      if (count > 0 && (left.isTapestryJson || right.isTapestryJson)) {
        const other = left.isTapestryJson ? right : left;
        note = other.short === WORDS.X205[0] ? WORDS.RA15[0] : fill(WORDS.RA15[1], { place: other.short });
      }
      pairs.push({
        id: `${left.id}--${right.id}`,
        title,
        leftShort: left.short,
        rightShort: right.short,
        summary,
        diffs,
        note,
      });
    }
  }
  return { kind: 'pairs', line: null, note: null, pairs };
}

function viewerLines(rawText) {
  return String(rawText || '').replace(/\r\n/g, '\n').split('\n');
}

module.exports = {
  PREVIEW_MAX,
  VALUE_MAX,
  DIFF_LIMIT,
  authorWords,
  tagEntry,
  valueText,
  timestampOf,
  readableDate,
  rawRows,
  shortAddress,
  utcDateText,
  deepEqual,
  diffJson,
  storedPlaceName,
  storedBuildLine,
  storedReasonsOf,
  comparedPairsOf,
  viewerLines,
};
