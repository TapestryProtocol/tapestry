'use strict';
/**
 * What graph check-reduction-readiness judges about a word's own data and about property trees (story
 * node-reduction-verdict #1; ADR node-reduction-verdict/0001 Decisions 2 to 5, Amendments 1 and 2).
 *
 * The graph gives nodes, labels and edges; every value comes from Tapestry JSON, a property node's own field name and
 * type included. _properties.js reads the same trees for the property writes, from json tags and with whole
 * definitions compared, which is another question.
 *
 *   treeRowsOf(read, keys)     the property trees of the concepts whose headers have these keys, in one statement, as
 *                              rows, one for each node under a concept's primary properties and each node it sits under,
 *                              through propertiesWalkOf's walk; a row's `concept` is its header's key
 *   treeRows(read, concept)    the same for one concept
 *   forestOf(rows, storedOf)   those rows, of every concept asked, as { primariesOf, fieldsUnder, nodesUnder }. storedOf(key) is
 *                              _word.js's storedJsonOf, kept for the call
 *     primariesOf(concept)     its primary properties, by tapestryKey: { id, tapestryKey, joined }, joined the keys of
 *                              the nodes it is a property of
 *     fieldsUnder(ids)         the fields under those nodes: { fields, others, unreadable, tooLarge }. fields is a Map
 *                              from a field's name to { type, tapestryKey, fields, others }, tapestryKey its property
 *                              node's, and empty below a list; others are the further nodes that name a field already
 *                              taken, { name, type, tapestryKey }; unreadable is a Set of
 *                              the ids of the property nodes that can't say which field they stand for. tooLarge is
 *                              true when they stand in over MAX_PROPERTIES places, and the rest then says nothing
 *     nodesUnder(ids)          every property node under those nodes, one row for each place, a node before those in it:
 *                              { rows, tooLarge }. A row is { tapestryKey, names }, names the fields from the top down to
 *                              it, null when it or one above it can't say its field. Unlike fieldsUnder it goes into lists,
 *                              unless that takes it over MAX_PROPERTIES, and into the further nodes of a field taken already
 *   treeRow(joined)            "It has a property tree", from the primary properties joined to one JSON Schema node
 *   matchRow({ blockedBy, jsonSchema, key, tree })  "Its property tree and it match", for the concept's key; tree()
 *                              is fieldsUnder's answer, asked only when the row runs
 *   fieldCounts({ jsonSchema, key, tree })  { named, held }: how many fields matchRow compares in the JSON Schema's
 *                              section, and how many of them have a property node; null with no section. held alone is
 *                              null with a tree too large to count in (ADR graph-health-audit/0001 Decision 1, Amendment 2)
 *   dataRows(json, treesOf, taken)  "Every field has a property node", "No field is a list", "No value is too long to be
 *                              a key" and "Every value can be a value node", for a word's Tapestry JSON (null when there
 *                              is none to read). treesOf(section) gives fieldsUnder's answer for each concept that has
 *                              that key and a primary property; `taken` is a Set of the keys no value may be
 *   ownDataOf(json)            the word's own data (ADR 0001 Decision 3), and putBack(own, json) the reverse: what that
 *                              leaves out, put back from the word's Tapestry JSON
 *   isRebuilt(names)           whether the field at `names`, from its section down, is one of those, or in one
 *   canBeValue(value, taken)   whether a value node can have `value` as its key
 *   textsOf(own)               every text its own data holds outside a list
 *   strayPart(labels)          the part of a concept a node is by its labels alone, or null: for a node no concept holds
 *   rollUp(rows)               the answer at the top, from every row counted
 *
 * A value, a section and a list of what they lack can be of any size, so they are gone through in loops, one item added
 * at a time: neither calls itself for a level nor passes a list as arguments (Amendment 2, point 6).
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const { rel } = require('./_concepts');
const L = require('../../../lib/primaryPropertyLink');
const { propertiesWalkOf } = require('./_conceptParts');
const { MAX_DEPTH, MAX_PROPERTIES } = require('./_properties');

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
/**
 * Whether a type makes its field a list: it names `array`, and not `object`. The nodes under a field that may be either
 * stand for the object's own fields (Amendment 2, point 3).
 */
const isList = (type) => [].concat(type).includes('array') && ![].concat(type).includes('object');

// ── the property tree ───────────────────────────────────────────────────────────────────────────────────────────────

const treeStatement = (rels) => `${propertiesWalkOf(rels, 'p')}
     WITH DISTINCT h, p
     OPTIONAL MATCH ${L.toSchema('p', 'up', 1, rels)}
     RETURN h.tapestryKey AS concept, elementId(p) AS id, p.tapestryKey AS tapestryKey, p:Property AS property,
            EXISTS { MATCH ${L.up('p', 'h', rels)} } AS primary, elementId(up) AS up, up.tapestryKey AS upKey`;

const treeRowsOf = async (read, keys) => (keys.length ? read(treeStatement(rel()), { keys }) : []);
const treeRows = (read, concept) => treeRowsOf(read, [concept]);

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

/** What is under a field that has nothing under it. */
const NOTHING = Object.freeze({ fields: new Map(), others: Object.freeze([]) });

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
    let places = 0;
    const at = (parents, path, level) => {
      const fields = new Map();
      const others = [];
      if (level <= MAX_DEPTH) {
        const held = new Set(parents.flatMap((id) => [...(under.get(id) || [])]));
        for (const n of inOrder([...held].filter((id) => !path.includes(id)).map((id) => nodes.get(id)))) {
          places += 1;
          if (places > MAX_PROPERTIES) break;
          const field = fieldOf(storedOf(n.tapestryKey));
          if (!field) unreadable.add(n.id);
          else if (fields.has(field.name)) others.push({ ...field, tapestryKey: n.tapestryKey });
          // What is under a list stands for its items' fields (Amendment 2, point 3).
          else fields.set(field.name, { type: field.type, tapestryKey: n.tapestryKey, ...(isList(field.type) ? NOTHING : at([n.id], [...path, n.id], level + 1)) });
        }
      }
      return { fields, others };
    };
    const tree = at(ids, ids, 1);
    return places > MAX_PROPERTIES ? { ...NOTHING, unreadable: new Set(), tooLarge: true } : { ...tree, unreadable, tooLarge: false };
  }

  function nodesUnder(ids, intoLists = true) {
    const rows = [];
    const todo = [{ parents: ids, path: ids, names: [] }];
    while (todo.length) {
      const { parents, path, names } = todo.pop();
      if (path.length - ids.length >= MAX_DEPTH) continue;
      const held = new Set(parents.flatMap((id) => [...(under.get(id) || [])]));
      const inside = [];
      for (const n of inOrder([...held].filter((id) => !path.includes(id)).map((id) => nodes.get(id)))) {
        // fieldsUnder stops at a list, so what is in one can't make a tree too large.
        if (rows.length >= MAX_PROPERTIES) return intoLists ? nodesUnder(ids, false) : { rows: [], tooLarge: true };
        const field = fieldOf(storedOf(n.tapestryKey));
        const its = names && field ? [...names, field.name] : null;
        rows.push({ tapestryKey: n.tapestryKey, names: its });
        if (intoLists || !field || !isList(field.type)) inside.push({ parents: [n.id], path: [...path, n.id], names: its });
      }
      todo.push(...inside.reverse());
    }
    return { rows, tooLarge: false };
  }

  return { primariesOf: (concept) => inOrder([...(primaries.get(concept) || new Map()).values()]), fieldsUnder, nodesUnder };
}

// ── a JSON Schema's two rows ────────────────────────────────────────────────────────────────────────────────────────

function treeRow(joined) {
  const primaryProperties = joined.map((p) => p.tapestryKey);
  if (joined.length === 1) return { outcome: 'passes', cause: null, primaryProperties };
  return { outcome: 'fails', cause: joined.length ? 'several' : 'none', primaryProperties };
}

/** A type as the set it names, so `['string', 'null']` and `['null', 'string']` are one. */
const typeSet = (type) => JSON.stringify([...new Set(type === null ? [] : [].concat(type))].sort());

/**
 * Each field the section and the tree don't share, or give another type, with every field inside it at its own place.
 * Below a field that either side calls a list, nothing is compared (Amendment 2, point 3). `seen` is told of each field
 * the section names, and whether the tree holds it.
 */
function differencesOf(section, tree, key, seen = () => {}) {
  const out = [];
  const todo = [{ def: section, node: tree, at: key }];
  while (todo.length) {
    const { def, node, at } = todo.pop();
    const properties = isObject(def) && isObject(def.properties) ? def.properties : {};
    for (const [name, inner] of Object.entries(properties)) {
      const path = `${at}.${name}`;
      const schemaType = isObject(inner) && inner.type !== undefined ? inner.type : null;
      const held = node.fields.get(name);
      seen(!!held);
      if (!held) out.push({ path, only: 'schema', schemaType, treeType: null });
      else if (typeSet(schemaType) !== typeSet(held.type)) out.push({ path, only: null, schemaType, treeType: held.type });
      if (!isList(schemaType) && !(held && isList(held.type))) todo.push({ def: inner, node: held || NOTHING, at: path });
    }
    for (const [name, held] of node.fields) {
      if (has(properties, name)) continue;
      const path = `${at}.${name}`;
      out.push({ path, only: 'tree', schemaType: null, treeType: held.type });
      todo.push({ def: null, node: held, at: path });
    }
    for (const other of node.others) out.push({ path: `${at}.${other.name}`, only: 'tree', schemaType: null, treeType: other.type });
  }
  return out;
}

/** The JSON Schema's section for the concept's key, or null. */
function sectionOf(jsonSchema, key) {
  const sections = isObject(jsonSchema.properties) ? jsonSchema.properties : {};
  const section = key && has(sections, key) ? sections[key] : null;
  return isObject(section) ? section : null;
}

function fieldCounts({ jsonSchema, key, tree }) {
  const section = sectionOf(jsonSchema, key);
  if (!section) return null;
  const its = tree();
  const count = { named: 0, held: 0 };
  differencesOf(section, its.tooLarge ? NOTHING : its, key, (held) => { count.named += 1; if (held) count.held += 1; });
  return its.tooLarge ? { ...count, held: null } : count;
}

function matchRow({ blockedBy, jsonSchema, key, tree }) {
  const row = (outcome, cause, more = {}) => ({ outcome, cause, blockedBy: null, unreadable: 0, differences: [], ...more });
  if (blockedBy) return row('unchecked', 'blocked', { blockedBy });
  const section = sectionOf(jsonSchema, key);
  if (!section) return row('fails', 'no-section');
  const its = tree();
  if (its.tooLarge) return row('unchecked', 'too-large');
  if (its.unreadable.size) return row('unchecked', 'unreadable', { unreadable: its.unreadable.size });
  const differences = differencesOf(section, its, key).sort((a, b) => byCode(a.path, b.path));
  return differences.length ? row('fails', 'differs', { differences }) : row('passes', null);
}

// ── the word's own data ─────────────────────────────────────────────────────────────────────────────────────────────

/** The labels of a concept's parts and the part each says, the first a node has counting (Amendment 2, point 1). */
const PART_LABELS = Object.freeze([['Superset', 'superset'], ['Set', 'set'], ['Property', 'property'], ['JSONSchema', 'jsonSchema']]);
function strayPart(labels) {
  const found = PART_LABELS.find(([label]) => Array.isArray(labels) && labels.includes(label));
  return found ? found[1] : null;
}

const isRebuilt = (names) => NOT_ITS_DATA.includes(names[0]) || (names[0] === 'word' && NOT_ITS_WORD_DATA.includes(names[1]));

const isText = (value) => typeof value === 'string' && value !== '' && value !== '{}';
const isLong = (value) => typeof value === 'string' && Buffer.byteLength(value, 'utf8') > MAX_KEY_BYTES;
const canBeValue = (value, taken) => isText(value) && !isLong(value) && !taken.has(value);

const without = (o, names) => Object.fromEntries(Object.entries(o).filter(([k]) => !names.includes(k)));

function ownDataOf(json) {
  const data = without(json, NOT_ITS_DATA);
  if (isObject(data.word)) {
    const word = without(data.word, NOT_ITS_WORD_DATA);
    // A `word` that held nothing else is no data of its own.
    if (Object.keys(word).length || !Object.keys(data.word).length) data.word = word;
    else delete data.word;
  }
  return data;
}

function putBack(own, json) {
  const out = { ...own };
  for (const k of NOT_ITS_DATA) if (has(json, k)) out[k] = json[k];
  if (isObject(json.word)) {
    const kept = Object.fromEntries(Object.entries(json.word).filter(([k]) => NOT_ITS_WORD_DATA.includes(k)));
    if (Object.keys(kept).length) out.word = { ...(isObject(out.word) ? out.word : {}), ...kept };
  }
  return out;
}

function textsOf(own) {
  const out = new Set();
  const todo = Object.values(own);
  while (todo.length) {
    const value = todo.pop();
    if (typeof value === 'string') out.add(value);
    else if (isObject(value)) for (const v of Object.values(value)) todo.push(v);
  }
  return [...out];
}

function dataRows(json, treesOf, taken = new Set()) {
  if (!json) {
    const blocked = () => ({ outcome: 'unchecked', cause: 'blocked', fields: [] });
    return { propertyNodes: { ...blocked(), unreadable: 0 }, noLists: blocked(), keyLengths: blocked(), textValues: { outcome: 'unchecked', causes: [{ cause: 'blocked', fields: [] }] } };
  }
  const data = ownDataOf(json);

  const lists = [];
  const long = [];
  // A value that can be no value node's key: no text, or an empty one, or {}, which older imports left for "no key yet"
  // (ADR node-reduction-verdict/0002 Decision 4). A section stands for the primary property, so it is an object.
  const notText = [];
  const isTaken = [];
  const values = Object.entries(data).map(([section, value]) => ({ value, path: section, section: true }));
  while (values.length) {
    const { value, path, section = false } = values.pop();
    if (!Array.isArray(value)) {
      const fits = isObject(value) ? Object.keys(value).length > 0 : !section && isText(value);
      if (!fits) notText.push(path);
      else if (taken.has(value)) isTaken.push(path);
    }
    if (Array.isArray(value)) lists.push(path);
    else if (isObject(value)) for (const [k, v] of Object.entries(value)) values.push({ value: v, path: `${path}.${k}` });
    else if (isLong(value)) long.push(path);
  }

  // Each node some field of the word may go by, and those fields: `first` when it is the one its Atom would point to.
  const nodesOf = new Map();
  const goesBy = (field, key, first) => {
    const n = nodesOf.get(key) || { fields: new Set(), first: false };
    n.fields.add(field);
    n.first = n.first || first;
    nodesOf.set(key, n);
  };
  /** The fields of `value` that no tree has a node for, each once: what an unplaced object holds isn't named. */
  const unplaced = (section, value, trees) => {
    const out = [];
    const todo = [{ value, nodes: trees, at: section }];
    while (todo.length) {
      const { value: held, nodes, at } = todo.pop();
      if (!isObject(held)) continue;
      for (const [k, v] of Object.entries(held)) {
        const its = nodes.map((n) => n.fields.get(k)).filter(Boolean);
        const path = `${at}.${k}`;
        if (!its.length) { out.push(path); continue; }
        const field = { path };
        its.forEach((n, i) => goesBy(field, n.tapestryKey, i === 0));
        for (const n of nodes) for (const other of n.others) if (other.name === k) goesBy(field, other.tapestryKey, false);
        todo.push({ value: v, nodes: its, at: path });
      }
    }
    return out;
  };
  const missing = [];
  const unreadable = new Set();
  let tooLarge = false;
  for (const [section, value] of Object.entries(data)) {
    const trees = treesOf(section);
    const fields = trees.length ? unplaced(section, value, trees) : [section];
    if (!fields.length) continue;
    const unread = trees.flatMap((t) => [...t.unreadable]);
    const large = trees.some((t) => t.tooLarge);
    // One of the nodes that can't be read, or that the walk stopped before, may stand for the field, so this section
    // can't tell (Amendment 1, point 3; Amendment 2, point 4). A node that several trees hold counts once.
    for (const id of unread) unreadable.add(id);
    tooLarge = tooLarge || large;
    if (!unread.length && !large) for (const f of fields) missing.push(f);
  }

  // Two fields that go by one node: the Atom of one couldn't say which it holds (ADR node-reduction-verdict/0002 Amendment
  // 1, point 2).
  const shared = [...new Set([...nodesOf.values()].filter((n) => n.first && n.fields.size > 1).flatMap((n) => [...n.fields]))].map((f) => f.path);

  const naming = (fields, cause) => (fields.length ? { outcome: 'fails', cause, fields: fields.sort(byCode) } : { outcome: 'passes', cause: null, fields: [] });
  return {
    propertyNodes: !missing.length && (unreadable.size || tooLarge)
      ? { outcome: 'unchecked', cause: unreadable.size ? 'unreadable' : 'too-large', fields: [], unreadable: unreadable.size }
      : { ...(missing.length ? naming(missing, 'no-node') : naming(shared, 'shared')), unreadable: 0 },
    noLists: naming(lists, 'lists'),
    keyLengths: naming(long, 'too-long'),
    // With no data of its own there is nothing to make an Atom of (Amendment 2, point 5).
    textValues: !Object.keys(data).length ? { outcome: 'fails', causes: [{ cause: 'no-data', fields: [] }] } : {
      outcome: notText.length || isTaken.length ? 'fails' : 'passes',
      causes: [['not-text', notText], ['taken-key', isTaken]].filter(([, fields]) => fields.length).map(([cause, fields]) => ({ cause, fields: fields.sort(byCode) })),
    },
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

module.exports = { fieldOf, ownDataOf, putBack, isRebuilt, canBeValue, textsOf, treeRowsOf, treeRows, forestOf, treeRow, matchRow, fieldCounts, strayPart, dataRows, rollUp };
