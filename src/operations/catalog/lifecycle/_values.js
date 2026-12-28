'use strict';
/**
 * What the things made here say, for the text file of `local` and of a tapestry (ADR fibercode-v2/0010): the opposite of
 * what load-weft does with one (_weft.js).
 *
 *   thingsOf(read, { links })           Map(a thing's number → { description, fields, clashes }), from the sections of its
 *                                       JSON, one for each concept it is in: fields is an object of values as the graph
 *                                       holds them, and clashes the fields two of its concepts give different values.
 *                                       links are local's, each as its three keys. A concept, a part of one, a set and a
 *                                       property are no things, and aren't in it
 *   refsIn(value)                       the keys a value points at, as tapestry:<key>
 *   sayable(value, numberOf)            the value as a text file says it, each tapestry:<key> as {"node": <number>}: { value },
 *                                       or { why } where the file can't. numberOf(key) gives a node's number, or null for
 *                                       one a graph with the file wouldn't have
 *   textFileOf(name, { nodes, old, things, numberOf })   { textFile, left }: the file, null with nothing to say, and each value
 *                                       it leaves out as { key, name, field, why }. nodes are the weft's own, a Map from a
 *                                       number to its contents, and old the entries of its last text file: a key other than
 *                                       a thing's fields and description stays as it was
 */

const { NUMBERS: N } = require('../../../firmware/v2/target');
const { LOCAL } = require('../../../lib/tapestry-key-cypher');

/** What an entry says in a place of its own, and never among a thing's fields. */
const SAID = new Set(['name', 'slug', 'description']);
const LINK = /^tapestry:((?:[a-z][a-z0-9-]*#)?[1-9][0-9]*)$/;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const numberIn = (key) => Number(key.slice(key.indexOf('#') + 1));
const canon = (v) => JSON.stringify(v, (k, x) => (isObject(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

async function thingsOf(read, { links }) {
  const F = require('../graph/_fields');
  const M = require('../graph/_memberships');
  const { KERNEL } = require('../../../lib/installedFirmware');
  const core = KERNEL.types.filter((t) => /^CORE_NODE_/.test(t.slug)).map((t) => t.alias);
  const coreKeys = new Set((await read('MATCH (n:TapestryNode) WHERE n.alias IN $aliases RETURN n.tapestryKey AS key', { aliases: core })).map((r) => r.key));
  const parts = new Set();
  for (const [a, b, c] of links) {
    if (coreKeys.has(b) || b === N.INITIATION || b === N.PROPAGATION) parts.add(a);
    if (b === N.INITIATION || b === N.PROPAGATION) parts.add(c);
  }
  const mine = (await read(`MATCH (n:TapestryNode) WHERE n.tapestryKey STARTS WITH '${LOCAL}#' AND NOT n:Set AND NOT n:Property RETURN n.tapestryKey AS key`, {})).map((r) => r.key).filter((k) => !parts.has(k));
  const inOf = new Map();
  for (const { concept, key } of await F.conceptsOfNodes(read, mine)) inOf.set(key, [...(inOf.get(key) || []), concept]);
  const keyOf = new Map();
  for (const c of new Set([...inOf.values()].flat())) if (c !== N.WORD) keyOf.set(c, ((await F.conceptOf(read, c)) || {}).oKey || null);
  const out = new Map();
  for (const [key, { facts, row, tags }] of await M.nodesWithJson(read, [...inOf.keys()])) {
    const concepts = inOf.get(key);
    const { view } = concepts.includes(N.PROPERTY) ? {} : M.jsonRead(row, tags, M.keptIn(facts));
    if (!isObject(view)) continue;
    const fields = new Map();
    const clashes = new Set();
    let description = null;
    for (const c of concepts.sort()) {
      const section = keyOf.get(c) && Object.hasOwn(view, keyOf.get(c)) ? view[keyOf.get(c)] : null;
      if (!isObject(section)) continue;
      if (!description && typeof section.description === 'string') description = section.description.trim() || null;
      for (const [field, value] of Object.entries(section)) {
        // A link type's alias is on its own line, and what the app works out for one comes back with the load.
        if (SAID.has(field) || (c === N.RELATIONSHIP_TYPE && (field === 'alias' || value === null))) continue;
        if (fields.has(field) && canon(fields.get(field)) !== canon(value)) clashes.add(field);
        fields.set(field, value);
      }
    }
    if (description || fields.size) out.set(numberIn(key), { description, fields: Object.fromEntries(fields), clashes });
  }
  return out;
}

function refsIn(value) {
  if (typeof value === 'string') { const m = LINK.exec(value); return m ? [m[1]] : []; }
  return value !== null && typeof value === 'object' ? Object.values(value).flatMap(refsIn) : [];
}

const DEEPEST = 90; // fibercode's own limit is 100, with the entry around it
function sayable(value, numberOf) {
  let why = null;
  const no = (x) => { why = why || x; return null; };
  const say = (v, depth) => {
    if (depth > DEEPEST) return no('it is nested too deep for a text file');
    if (typeof v === 'number') return Number.isSafeInteger(v) ? v : no('a text file holds no number but a whole one');
    if (typeof v === 'string') {
      const m = LINK.exec(v);
      if (m) { const n = numberOf(m[1]); return n === null ? no(`it points at ${m[1]}, which a graph with this file might not have`) : { node: n }; }
      if (/\p{Surrogate}/u.test(v)) return no('its text holds half a character');
      return /^3999[89]:[0-9a-f]{64}:/.test(v) && v.split(':')[1] === require('../graph/_concepts').assistant() ? no('it names a node by an address only this instance has') : v;
    }
    if (Array.isArray(v)) return v.map((x) => say(x, depth + 1));
    if (!isObject(v)) return v;
    if (Object.keys(v).join() === 'node' && Number.isSafeInteger(v.node)) return no('it looks like a pointer to a node, and is none');
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, say(x, depth + 1)]));
  };
  const said = say(value, 0);
  return why ? { why } : { value: said };
}

function textFileOf(name, { nodes, old = new Map(), things, numberOf }) {
  const { writeText } = require('../../../firmware/v2/fibercode');
  const { MAX_DESCRIPTION } = require('./_weft');
  const left = [];
  const entries = new Map();
  for (const [n, contents] of nodes) {
    const thing = things.get(n);
    const { fields: f, description: d, ...entry } = old.get(n) || {};
    if (!thing && d !== undefined) entry.description = d;
    if (thing) {
      const leave = (field, why) => left.push({ key: `${LOCAL}#${n}`, name: contents.name, field, why });
      if (thing.description && thing.description.length <= MAX_DESCRIPTION) entry.description = thing.description;
      else if (thing.description) leave('description', `it is longer than ${MAX_DESCRIPTION} characters`);
      const fields = {};
      for (const [field, value] of Object.entries(thing.fields)) {
        const { why, value: said } = thing.clashes.has(field) ? { why: 'two of its concepts give it different values' } : sayable(value, numberOf);
        if (why) leave(field, why); else Object.defineProperty(fields, field, { value: said, enumerable: true, configurable: true, writable: true });
      }
      if (Object.keys(fields).length) entry.fields = fields;
    }
    if (Object.keys(entry).length) entries.set(n, entry);
  }
  return { textFile: entries.size ? writeText(name, entries) : null, left };
}

module.exports = { thingsOf, refsIn, sayable, textFileOf };
