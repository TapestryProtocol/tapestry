'use strict';
/**
 * What graph check-reduction-readiness judges about a word's own data and about property trees (story
 * node-reduction-verdict #1; ADR node-reduction-verdict/0001 Decisions 2 to 5, Amendment 1).
 *
 * The graph gives nodes, labels and edges; every value comes from Tapestry JSON, a property node's own field name and
 * type included. _properties.js reads the same trees for the property writes, from json tags and with whole
 * definitions compared, which is another question.
 *
 *   treeRows(read, concept)    the concept's property tree as rows, one for each node under its primary properties and
 *                              each node it sits under, through propertiesWalk's walk; `concept` is the header's key
 *   forestOf(rows, storedOf)   those rows, of every concept asked, as { primariesOf, fieldsUnder }. storedOf(key) is
 *                              _word.js's storedJsonOf, kept for the call
 *     primariesOf(concept)     its primary properties, by tapestryKey: { id, tapestryKey, joined }, joined the keys of
 *                              the nodes it is a property of
 *     fieldsUnder(ids)         the fields under those nodes: { fields, others, unreadable }. fields is a Map from a
 *                              field's name to { type, fields, others }; others are the further nodes that name a field
 *                              already taken, { name, type }; unreadable is how many property nodes can't say which
 *                              field they stand for
 *   treeRow(joined)            "It has a property tree", from the primary properties joined to one JSON Schema node
 *   matchRow({ blockedBy, jsonSchema, key, tree })  "Its property tree and it match", for the concept's key; tree()
 *                              is fieldsUnder's answer, asked only when the row runs
 *   dataRows(json, treeOf)     "Every field has a property node", "No field is a list" and "No value is too long to be
 *                              a key", for a word's Tapestry JSON (null when there is none to read). treeOf(section)
 *                              is fieldsUnder's answer for the concept with that key, or null when no concept has it
 *   rollUp(rows)               the answer at the top, from every row counted
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const { rel } = require('./_concepts');
const { propertiesWalk } = require('./_conceptParts');
const { MAX_DEPTH } = require('./_properties');

/** The most bytes a value node's key can hold, the store's limit for a key (the story's figure). */
const MAX_KEY_BYTES = 1978;
/** What a word's Tapestry JSON holds that is no data of its own: what the graph rebuilds, and the install record. */
const NOT_ITS_DATA = Object.freeze(['graphContext', 'cameFrom', 'installed']);
const NOT_ITS_WORD_DATA = Object.freeze(['wordTypes', 'coreMemberOf']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// ── the property tree ───────────────────────────────────────────────────────────────────────────────────────────────

const treeStatement = (rels) => `${propertiesWalk(rels, 'p')}
     WITH DISTINCT h, p
     OPTIONAL MATCH (p)-[:${rels.MEMBER}]->(up)
     RETURN elementId(p) AS id, p.tapestryKey AS tapestryKey, p:Property AS property,
            EXISTS { MATCH (p)-[:${rels.PRIMARY}]->(h) } AS primary, elementId(up) AS up, up.tapestryKey AS upKey`;

async function treeRows(read, concept) {
  return (await read(treeStatement(rel()), { key: concept })).map((r) => ({ ...r, concept }));
}

/** The field a property node stands for, { name, type }, from its Tapestry JSON; null when that can't say. */
function fieldOf(stored) {
  if (!stored.json) return null;
  const p = isObject(stored.json.property) ? stored.json.property : {};
  const word = isObject(stored.json.word) ? stored.json.word : {};
  const name = text(p.key) || text(p.name) || text(word.name);
  if (!name) return null;
  const type = isObject(p.schema) && p.schema.type !== undefined ? p.schema.type : p.type;
  return { name, type: type === undefined ? null : type };
}

function forestOf(rows, storedOf) {
  const nodes = new Map();
  const under = new Map();
  const primaries = new Map();
  for (const r of rows) {
    // A node stands for a field when it is labelled Property and has a tapestryKey (Decision 4).
    if (!r.property || !keyed(r.tapestryKey)) continue;
    nodes.set(r.id, { id: r.id, tapestryKey: r.tapestryKey });
    if (r.up) under.set(r.up, (under.get(r.up) || new Set()).add(r.id));
    if (!r.primary) continue;
    const mine = primaries.get(r.concept) || new Map();
    const p = mine.get(r.id) || { id: r.id, tapestryKey: r.tapestryKey, joined: new Set() };
    if (keyed(r.upKey)) p.joined.add(r.upKey);
    primaries.set(r.concept, mine.set(r.id, p));
  }
  const inOrder = (list) => list.sort((a, b) => byCode(a.tapestryKey, b.tapestryKey));

  function fieldsUnder(ids) {
    const unreadable = new Set();
    const at = (parents, path, level) => {
      const fields = new Map();
      const others = [];
      if (level <= MAX_DEPTH) {
        const held = new Set(parents.flatMap((id) => [...(under.get(id) || [])]));
        for (const n of inOrder([...held].filter((id) => !path.includes(id)).map((id) => nodes.get(id)))) {
          const field = fieldOf(storedOf(n.tapestryKey));
          if (!field) unreadable.add(n.id);
          else if (fields.has(field.name)) others.push(field);
          else fields.set(field.name, { type: field.type, ...at([n.id], [...path, n.id], level + 1) });
        }
      }
      return { fields, others };
    };
    return { ...at(ids, ids, 1), unreadable: unreadable.size };
  }

  return { primariesOf: (concept) => inOrder([...(primaries.get(concept) || new Map()).values()]), fieldsUnder };
}

// ── a JSON Schema's two rows ────────────────────────────────────────────────────────────────────────────────────────

function treeRow(joined) {
  const primaryProperties = joined.map((p) => p.tapestryKey);
  if (joined.length === 1) return { outcome: 'passes', cause: null, primaryProperties };
  return { outcome: 'fails', cause: joined.length ? 'several' : 'none', primaryProperties };
}

/** A type as the set it names, so `['string', 'null']` and `['null', 'string']` are one. */
const typeSet = (type) => JSON.stringify([...new Set(type === null ? [] : [].concat(type))].sort());

/** Each field the section and the tree don't share, or give another type, with every field inside it at its own place. */
function differencesOf(section, tree, at) {
  const properties = isObject(section) && isObject(section.properties) ? section.properties : {};
  const out = [];
  for (const [name, def] of Object.entries(properties)) {
    const path = `${at}.${name}`;
    const schemaType = isObject(def) && def.type !== undefined ? def.type : null;
    const node = tree.fields.get(name);
    if (!node) out.push({ path, only: 'schema', schemaType, treeType: null });
    else if (typeSet(schemaType) !== typeSet(node.type)) out.push({ path, only: null, schemaType, treeType: node.type });
    out.push(...differencesOf(def, node || { fields: new Map(), others: [] }, path));
  }
  for (const [name, node] of tree.fields) {
    if (has(properties, name)) continue;
    const path = `${at}.${name}`;
    out.push({ path, only: 'tree', schemaType: null, treeType: node.type }, ...differencesOf(null, node, path));
  }
  for (const other of tree.others) out.push({ path: `${at}.${other.name}`, only: 'tree', schemaType: null, treeType: other.type });
  return out;
}

function matchRow({ blockedBy, jsonSchema, key, tree }) {
  const row = (outcome, cause, more = {}) => ({ outcome, cause, blockedBy: null, unreadable: 0, differences: [], ...more });
  if (blockedBy) return row('unchecked', 'blocked', { blockedBy });
  const sections = isObject(jsonSchema.properties) ? jsonSchema.properties : {};
  const section = key && has(sections, key) ? sections[key] : null;
  if (!isObject(section)) return row('fails', 'no-section');
  const { unreadable, ...fields } = tree();
  if (unreadable) return row('unchecked', 'unreadable', { unreadable });
  const differences = differencesOf(section, fields, key).sort((a, b) => byCode(a.path, b.path));
  return differences.length ? row('fails', 'differs', { differences }) : row('passes', null);
}

// ── the word's own data ─────────────────────────────────────────────────────────────────────────────────────────────

const without = (o, names) => Object.fromEntries(Object.entries(o).filter(([k]) => !names.includes(k)));

function dataRows(json, treeOf) {
  if (!json) {
    const blocked = () => ({ outcome: 'unchecked', cause: 'blocked', fields: [] });
    return { propertyNodes: { ...blocked(), unreadable: 0 }, noLists: blocked(), keyLengths: blocked() };
  }
  const data = without(json, NOT_ITS_DATA);
  if (isObject(data.word)) data.word = without(data.word, NOT_ITS_WORD_DATA);

  const lists = [];
  const long = [];
  const valueAt = (value, path) => {
    if (Array.isArray(value)) lists.push(path);
    else if (isObject(value)) for (const [k, v] of Object.entries(value)) valueAt(v, `${path}.${k}`);
    else if (typeof value === 'string' && Buffer.byteLength(value, 'utf8') > MAX_KEY_BYTES) long.push(path);
  };

  /** The fields of `value` that no node stands for, each once: what an unplaced object holds isn't named. */
  const unplaced = (value, fields, path) => (!isObject(value) ? [] : Object.entries(value).flatMap(([k, v]) => {
    const node = fields.get(k);
    return node ? unplaced(v, node.fields, `${path}.${k}`) : [`${path}.${k}`];
  }));
  const missing = [];
  let unreadable = 0;
  for (const [section, value] of Object.entries(data)) {
    valueAt(value, section);
    const tree = treeOf(section);
    const fields = tree ? unplaced(value, tree.fields, section) : [section];
    // One of the nodes that can't be read may stand for the field, so this section can't tell (Amendment 1, point 3).
    if (tree && tree.unreadable && fields.length) unreadable += tree.unreadable;
    else missing.push(...fields);
  }

  const naming = (fields, cause) => (fields.length ? { outcome: 'fails', cause, fields: fields.sort(byCode) } : { outcome: 'passes', cause: null, fields: [] });
  return {
    propertyNodes: !missing.length && unreadable
      ? { outcome: 'unchecked', cause: 'unreadable', fields: [], unreadable }
      : { ...naming(missing, 'no-node'), unreadable: 0 },
    noLists: naming(lists, 'lists'),
    keyLengths: naming(long, 'too-long'),
  };
}

// ── the answer at the top ───────────────────────────────────────────────────────────────────────────────────────────

function rollUp(rows) {
  const is = (outcome) => rows.some((r) => r.outcome === outcome);
  return {
    outcome: is('fails') ? 'fails' : is('unchecked') ? 'unchecked' : 'passes',
    notPassing: rows.filter((r) => r.outcome !== 'passes').length,
    total: rows.length,
  };
}

module.exports = { treeRows, forestOf, treeRow, matchRow, dataRows, rollUp };
