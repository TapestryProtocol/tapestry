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

function shortAddress(origin, key) {
  return `${String(origin || '').replace(/\/$/, '')}/explorer/node/${key}`;
}

module.exports = { PREVIEW_MAX, VALUE_MAX, authorWords, tagEntry, valueText, timestampOf, readableDate, rawRows, shortAddress };
