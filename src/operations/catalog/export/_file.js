'use strict';
/**
 * export file's pure parts (story firmware-from-file #1; ADR firmware-from-file/0001 Decisions 4–6): how a node and a
 * relationship become records, how the instance's own keys become placeholders, and the document's order. Nothing here
 * reads the graph, opens anything or writes.
 *
 *   KEEP_PROPERTIES, DROP_PROPERTIES, DROP_LABELS   what a record keeps, what it drops silently (everything else is
 *                                   reported left-out-property or left-out-label); the labels kept are _eventless.js's
 *   tagArray(row)                   a tag node's row → [type, value, value1…value4], trailing nulls trimmed
 *   sortTags(tags)                  tags by type, then by their values in order
 *   withoutGraphContext(tags)       each json tag's value without its graphContext (local by definition, BIBLE §21)
 *   plainValue(v)                   v with each of the driver's Integers a plain number → { value, tooLarge }; tooLarge
 *                                   when one is past JavaScript's safe range, which no JSON number holds exactly
 *   nodeRecord({ address, kind, labels, props, tags })  → { record, leftOutProperties, leftOutLabels, tooLarge }
 *   relRecord({ type, from, to, props })                → { record, tooLarge }
 *   linkKeys(value, addressOfKey, onUnresolved)  each tapestry:<key> in every string: a key of a node in the file
 *                                   becomes tapestry:{{KEY:<its address>}}; any other is left as it is and passed to
 *                                   onUnresolved(key) (Decision 5, step 1)
 *   neutralize(value, ta)           the assistant's pubkey, in every string, as {{ASSISTANT_PUBKEY}} (Decision 5, step 2)
 *   encodedKeysIn(value, ta)        the bech32 entities in any string that encode the assistant's pubkey
 *   stringsOf(value)                every string in a value
 *   sortDoc(doc)                    nodes by address, relationships by from, type, to, reports by report, node, rest
 *   fileName(slug, exportedAt)      tapestry-<slug>-<YYYY-MM-DD>.json
 *   kebab(text)                     a name as a slug
 */

const FORMAT = 'tapestry-graph-file';
const FORMAT_VERSION = 1;
const PUBKEY_PLACEHOLDER = '{{ASSISTANT_PUBKEY}}';
const PLACEHOLDERS = Object.freeze({
  [PUBKEY_PLACEHOLDER]: "the exporting instance's assistant pubkey, 64 hex characters",
  '{{KEY:<address>}}': 'the tapestryKey of the node in this file at <address>',
});
const KEEP_PROPERTIES = Object.freeze(['aTag', 'content', 'name', 'pubkey', 'slug', 'tapestryValue']);
/** Dropped silently: lifted into the record (uuid, kind), a letter's, an install's, or this instance's own. */
const DROP_PROPERTIES = Object.freeze(['uuid', 'kind', 'id', 'created_at', 'sentTo', 'sentIds', 'cameFrom', 'installed', 'tapestryKey', 'tapestryJsonUpdatedAt']);
const DROP_LABELS = Object.freeze(['NostrEvent', 'TapestryNode']);
const KEY_LINK = /tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-])))/g;
const BECH32 = /\b(?:npub1|nprofile1|naddr1|nevent1)[02-9ac-hj-np-z]{6,}/g;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const keptLabels = () => require('../graph/_eventless').LABELS;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** A value with every object's keys sorted (arrays keep their order). */
function sortKeys(x) {
  if (Array.isArray(x)) return x.map(sortKeys);
  if (!isObject(x)) return x;
  return Object.fromEntries(Object.keys(x).sort(cmp).map((k) => [k, sortKeys(x[k])]));
}

/** Every string in a value, mapped by fn; the value's shape kept. */
function mapStrings(x, fn) {
  if (typeof x === 'string') return fn(x);
  if (Array.isArray(x)) return x.map((y) => mapStrings(y, fn));
  if (isObject(x)) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mapStrings(v, fn)]));
  return x;
}
function stringsOf(x, out = []) {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => stringsOf(y, out));
  else if (isObject(x)) Object.values(x).forEach((y) => stringsOf(y, out));
  return out;
}

// ── tags ──
function tagArray(row) {
  const out = [row.type, row.value, row.value1, row.value2, row.value3, row.value4];
  while (out.length > 1 && (out[out.length - 1] === null || out[out.length - 1] === undefined)) out.pop();
  return out.map((v) => (v === undefined ? null : v));
}
function compareTags(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (i >= a.length) return -1;
    if (i >= b.length) return 1;
    const c = cmp(String(a[i]), String(b[i]));
    if (c) return c;
  }
  return 0;
}
const sortTags = (tags) => [...tags].sort(compareTags);

function withoutGraphContext(tags) {
  return tags.map((t) => {
    if (t[0] !== 'json' || typeof t[1] !== 'string') return t;
    let json;
    try { json = JSON.parse(t[1]); } catch { return t; }
    if (!isObject(json) || !Object.prototype.hasOwnProperty.call(json, 'graphContext')) return t;
    const rest = { ...json };
    delete rest.graphContext;
    return [t[0], JSON.stringify(rest), ...t.slice(2)];
  });
}

// ── records (Decision 4) ──
/**
 * props: [{ k, v, int }], as the read gives each property with whether Neo4j holds it as an integer.
 * → { record, leftOutProperties: [name], leftOutLabels: [label] }
 */
// ── integers (Decision 4; review round 1): toJS leaves the driver's Integers inside a map as they are ──
const isDriverInt = (v) => !!v && typeof v === 'object' && typeof v.toNumber === 'function' && typeof v.inSafeRange === 'function'
  && 'low' in v && 'high' in v;
function plainValue(v) {
  if (isDriverInt(v)) return v.inSafeRange() ? { value: v.toNumber(), tooLarge: false } : { value: null, tooLarge: true };
  if (typeof v === 'bigint') return Number.isSafeInteger(Number(v)) ? { value: Number(v), tooLarge: false } : { value: null, tooLarge: true };
  if (Array.isArray(v)) {
    const xs = v.map(plainValue);
    return xs.some((x) => x.tooLarge) ? { value: null, tooLarge: true } : { value: xs.map((x) => x.value), tooLarge: false };
  }
  return { value: v, tooLarge: false };
}

function nodeRecord({ address, kind, labels, props, tags }) {
  const kept = keptLabels();
  const leftOutLabels = labels.filter((l) => !kept.includes(l) && !DROP_LABELS.includes(l)).sort(cmp);
  const properties = {};
  const integers = [];
  const leftOutProperties = [];
  const tooLarge = [];
  for (const p of props) {
    if (p.v === null || p.v === undefined) continue;
    if (KEEP_PROPERTIES.includes(p.k)) {
      const { value, tooLarge: big } = plainValue(p.v);
      if (big) { tooLarge.push(p.k); continue; }
      properties[p.k] = value;
      if (p.int) integers.push(p.k);
    } else if (!DROP_PROPERTIES.includes(p.k)) leftOutProperties.push(p.k);
  }
  return {
    record: {
      address,
      kind: Number(plainValue(kind).value),
      labels: labels.filter((l) => kept.includes(l)).sort(cmp),
      properties: sortKeys(properties),
      integers: integers.sort(cmp),
      tags: sortTags(withoutGraphContext(tags)),
    },
    leftOutProperties: leftOutProperties.sort(cmp),
    leftOutLabels,
    tooLarge: tooLarge.sort(cmp),
  };
}

function relRecord({ type, from, to, props }) {
  const properties = {};
  const integers = [];
  const tooLarge = [];
  for (const p of props) {
    if (p.v === null || p.v === undefined) continue;
    const { value, tooLarge: big } = plainValue(p.v);
    if (big) { tooLarge.push(p.k); continue; }
    properties[p.k] = value;
    if (p.int) integers.push(p.k);
  }
  return { record: { type, from, to, properties: sortKeys(properties), integers: integers.sort(cmp) }, tooLarge: tooLarge.sort(cmp) };
}

// ── the placeholders (Decision 5) ──
function linkKeys(value, addressOfKey, onUnresolved) {
  return mapStrings(value, (s) => s.replace(KEY_LINK, (whole, key) => {
    const address = addressOfKey.get(key.toLowerCase());
    if (address) return `tapestry:{{KEY:${address}}}`;
    onUnresolved(key.toLowerCase());
    return whole;
  }));
}

function neutralize(value, ta) {
  const pattern = new RegExp(String(ta).replace(/[^0-9a-fA-F]/g, ''), 'gi');
  return mapStrings(value, (s) => s.replace(pattern, PUBKEY_PLACEHOLDER));
}

/** The bech32 entities in any string of `value` that decode to, or hold, the assistant's pubkey. */
function encodedKeysIn(value, ta) {
  const { nip19 } = require('nostr-tools');
  const found = new Set();
  for (const s of stringsOf(value)) {
    for (const entity of s.match(BECH32) || []) {
      let decoded = null;
      try { decoded = nip19.decode(entity); } catch { decoded = null; }
      if (!decoded) continue;
      const d = decoded.data;
      const keys = typeof d === 'string' ? [d] : isObject(d) ? [d.pubkey, d.author] : [];
      if (keys.some((k) => typeof k === 'string' && k.toLowerCase() === ta)) found.add(entity);
    }
  }
  return [...found].sort(cmp);
}

// ── the document (Decision 6) ──
function compareRels(a, b) {
  return cmp(a.from, b.from) || cmp(a.type, b.type) || cmp(a.to, b.to) || cmp(JSON.stringify(a.properties), JSON.stringify(b.properties));
}
function compareReports(a, b) {
  return cmp(a.report, b.report) || cmp(String(a.node || ''), String(b.node || '')) || cmp(JSON.stringify(a), JSON.stringify(b));
}
function sortDoc(doc) {
  return {
    ...doc,
    reports: [...doc.reports].sort(compareReports),
    // Each node's tags sorted again here, as the file writes them (review round 1): the placeholders replaced keys and
    // the assistant's pubkey after nodeRecord sorted them, so two instances' files of one tapestry order them alike.
    nodes: [...doc.nodes].map((n) => ({ ...n, tags: sortTags(n.tags || []) })).sort((a, b) => cmp(a.address, b.address)),
    relationships: [...doc.relationships].sort(compareRels),
  };
}

function kebab(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}
function fileName(slug, exportedAt) {
  return `tapestry-${kebab(slug) || 'tapestry'}-${String(exportedAt).slice(0, 10)}.json`;
}

module.exports = {
  FORMAT, FORMAT_VERSION, PUBKEY_PLACEHOLDER, PLACEHOLDERS, KEEP_PROPERTIES, DROP_PROPERTIES, DROP_LABELS,
  sortKeys, mapStrings, stringsOf, tagArray, sortTags, withoutGraphContext, plainValue, nodeRecord, relRecord, linkKeys, neutralize,
  encodedKeysIn, sortDoc, kebab, fileName,
};
