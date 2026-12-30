'use strict';
/**
 * A word's Atoms: what graph create-atoms makes, what the Atoms a word has say, and whether a node has any (story
 * node-reduction-verdict #2; ADR node-reduction-verdict/0002 Decisions 1 to 5).
 *
 * One Atom stands for one field of a word's own data. It hangs from the word, or from the Atom of the object the field
 * is in, through IS_ATOMIZED_INTO; it points to the field's property node through IS_AN_ATOM_OF; and, unless the field
 * is an object, to its value node through HAS_TAPESTRY_VALUE, whose tapestryKey is the value itself.
 *
 *   TYPES                          the three types' names
 *   instanceOf(read)               { missing, atom, value }: what the instance lacks, one text each, and the two concepts
 *                                  as { header, superset }, neither superset under another set
 *   atomsOf(read, key)             the Atoms under a word, each once, walked a level at a time
 *   planOf(own, treesOf)           the Atoms a word's own data asks for: [{ at, up, property, value }]
 *   make(tx, key, rows, places)    makes them → { changes, values: { made, shared } }
 *   readAtoms(read, atoms, storedOf, own, concepts)  what they say: { places, unplaced }, each place { at, value, object,
 *                                  atom, property }: the last two its Atom's key and that of the property node there
 *   matchOf(own, read)             whether that is the word's own data: { outcome, cause, unplaced, differences }
 *   rebuilt(json, read)            the JSON it gives, with what the graph rebuilds put back from the word's own
 *   HAS_ATOMS, atomized(read, keys), sayAtoms(label)  the refusal of the four deletes, which of `keys` have Atoms, and
 *                                  its words
 *
 * It walks in loops, a level at a time, and stops at a node already met. Like the other _*.js modules, it opens nothing
 * when it loads.
 */

const { createHash } = require('crypto');
const L = require('../../../lib/primaryPropertyLink');
const { keyNode } = require('../../../lib/tapestry-key-cypher');
const { fieldOf, putBack } = require('./_reduction');
const { MAX_DEPTH, MAX_PROPERTIES } = require('./_properties');
const R = require('../../reads');
const K = require('./_concepts');
const S = require('./_sets');

const TYPES = Object.freeze({ INTO: 'IS_ATOMIZED_INTO', OF: 'IS_AN_ATOM_OF', VALUE: 'HAS_TAPESTRY_VALUE' });
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const idOf = (at) => JSON.stringify(at);

// ── the instance (Decision 1, step 1) ──
async function instanceOf(read) {
  const missing = [];
  const out = {};
  for (const [as, name] of [['atom', 'atom'], ['value', 'tapestry value']]) {
    const uuid = K.atomConcepts()[as];
    const rows = uuid ? await read('MATCH (h:TapestryNode {uuid: $uuid}) WHERE h:ConceptHeader OR h:ListHeader RETURN h.tapestryKey AS key LIMIT 1', { uuid }) : [];
    const header = rows.length && typeof rows[0].key === 'string' ? rows[0].key : null;
    const superset = header ? await S.supersetOf(read, header) : null;
    // Under another set, its elements would be that set's too: words, under word (Amendment 2, point 2).
    const under = superset ? await read(`MATCH (s:TapestryNode)-[:${S.aliases().PROP}]->(:TapestryNode {tapestryKey: $superset}) RETURN s.tapestryKey AS key LIMIT 1`, { superset }) : [];
    if (!header) missing.push(`the concept ${name}`);
    else if (!superset) missing.push(`the superset of the concept ${name}`);
    else if (under.length) missing.push(`a superset of the concept ${name} that sits under no other set`);
    out[as] = { header, superset };
  }
  const { declarations, conceptHandle } = require('../../rules/relationship-type-allowed');
  const declared = new Set((await declarations(read, conceptHandle())).elements.map((e) => e.alias));
  for (const type of Object.values(TYPES)) if (!declared.has(type)) missing.push(`the relationship type ${type}`);
  return { missing, ...out };
}

// ── the Atoms a word has ──
const UNDER = `UNWIND $keys AS k
     MATCH (:TapestryNode {tapestryKey: k})-[:${TYPES.INTO}]->(a:TapestryNode)
     OPTIONAL MATCH (a)-[:${TYPES.OF}]->(p:TapestryNode)
     OPTIONAL MATCH (a)-[:${TYPES.VALUE}]->(v:TapestryNode)
     RETURN k AS up, a.tapestryKey AS key, collect(DISTINCT p.tapestryKey) AS properties, collect(DISTINCT v.tapestryKey) AS values`;
const texts = (xs) => (Array.isArray(xs) ? xs : []).filter((x) => typeof x === 'string').sort(byCode);

async function atomsOf(read, key) {
  const met = new Set([key]);
  const out = [];
  let level = [key];
  while (level.length) {
    const rows = await read(UNDER, { keys: level });
    level = [];
    for (const r of rows.sort((a, b) => byCode(String(a.key), String(b.key)))) {
      if (typeof r.key !== 'string' || met.has(r.key)) continue;
      met.add(r.key);
      out.push({ key: r.key, up: r.up === key ? null : r.up, properties: texts(r.properties), values: texts(r.values) });
      level.push(r.key);
    }
  }
  return out;
}

// ── what they say (Decision 3) ──
/** The property nodes `keys`, each with the nodes it is a property of and the header it is the primary property for. */
const ABOVE = (T) => `UNWIND $keys AS k
     MATCH (p:Property:TapestryNode {tapestryKey: k})
     OPTIONAL MATCH (p)-[:${T.MEMBER}]->(up:Property)
     OPTIONAL MATCH ${L.up('p', 'h', T)} WHERE h:ConceptHeader OR h:ListHeader
     RETURN k AS key, collect(DISTINCT up.tapestryKey) AS ups, collect(DISTINCT h.tapestryKey) AS headers`;

/**
 * Every place a property node stands for, as the names from its section down: [[section, name, …]]. Those that `concepts`,
 * the keys of the word's own, give it, when they give any; else those of whichever concept.
 *
 * The word's own are found from each primary property down, through the nodes above `keys` alone. The places in `has`, which
 * the word's data has, come first and are all followed: there are no more places than fields, whatever else hangs in the
 * trees, so each one the check found is found here (Amendment 2, point 4). Of the rest, which only say what field an Atom
 * left over names, it follows MAX_PROPERTIES, no deeper than MAX_DEPTH, which ends a walk around a circle too. Any other
 * concept's are found from the node up: where nodes sit under several others, the ways up multiply, so it follows
 * MAX_PROPERTIES steps from one node and no more. Every walk goes in the order of the property nodes' keys, never of `keys`,
 * which come as the Atoms do.
 */
async function placesOf(read, keys, storedOf, concepts, has) {
  const T = K.rel();
  const above = new Map();
  let level = [...new Set(keys)];
  for (let i = 0; level.length && i <= MAX_DEPTH; i++) {
    const rows = await read(ABOVE(T), { keys: level });
    for (const r of rows) above.set(r.key, { ups: texts(r.ups).sort(byCode), headers: texts(r.headers) });
    level = [...new Set(rows.flatMap((r) => texts(r.ups)))].filter((k) => !above.has(k));
  }
  const headers = [...new Set([...above.values()].flatMap((x) => x.headers))];
  const sectionOf = new Map((headers.length ? await K.headersByKey(read, headers) : []).map((h) => [h.key, h.oKey]));
  const nodes = [...above.keys()].sort(byCode);
  const below = new Map();
  for (const key of nodes) for (const up of above.get(key).ups) below.set(up, (below.get(up) || []).concat(key));
  const own = new Map();
  const first = concepts.filter((c) => sectionOf.get(c)).flatMap((c) => nodes.filter((key) => above.get(key).headers.includes(c)).map((key) => ({ key, at: [sectionOf.get(c)] })));
  const rest = [];
  for (let steps = 0; first.length || (rest.length && steps < MAX_PROPERTIES);) {
    if (!first.length) steps += 1;
    const { key, at } = (first.length ? first : rest).pop();
    for (const k of at.length > MAX_DEPTH ? [] : below.get(key) || []) {
      const field = fieldOf(storedOf(k));
      if (!field) continue;
      const its = [...at, field.name];
      const id = idOf(its);
      if (!own.has(k)) own.set(k, new Map());
      // Another way to the same place: what is below it is found already.
      if (own.get(k).has(id)) continue;
      own.get(k).set(id, its);
      (has.has(id) ? first : rest).push({ key: k, at: its });
    }
  }
  const waysUp = (key) => {
    const places = [];
    const todo = [{ key, names: [], met: [] }];
    for (let steps = 0; todo.length && steps < MAX_PROPERTIES; steps++) {
      const { key: at, names, met } = todo.pop();
      const its = above.get(at);
      if (!its || met.includes(at) || met.length > MAX_DEPTH) continue;
      if (names.length) for (const h of its.headers) if (sectionOf.get(h)) places.push([sectionOf.get(h), ...names]);
      const field = fieldOf(storedOf(at));
      if (field) for (const up of its.ups) todo.push({ key: up, names: [field.name, ...names], met: [...met, at] });
    }
    return places;
  };
  const found = new Map();
  return (key) => {
    if (!found.has(key)) found.set(key, (own.has(key) ? [...own.get(key).values()] : waysUp(key)).sort((a, b) => byCode(idOf(a), idOf(b))));
    return found.get(key);
  };
}

/**
 * A place for each of several Atoms under one node, no two at the same: `cans` lists where each may stand, the best first,
 * and `first` the ones among them it goes to when it can. As many as can be get one, so an Atom that has a choice leaves a place to
 * one that has none. It takes a place nobody holds before it moves another.
 */
function settle(cans, first = []) {
  const held = new Map();
  const placed = new Set();
  const take = (i, at) => { held.set(idOf(at), { i, at }); placed.add(i); return true; };
  const give = (i, from, asked) => {
    const free = from[i].find((at) => !held.has(idOf(at)));
    if (free) return take(i, free);
    return from[i].some((at) => {
      const id = idOf(at);
      if (asked.has(id)) return false;
      asked.add(id);
      return give(held.get(id).i, from, asked) && take(i, at);
    });
  };
  for (const from of [first, cans]) from.forEach((_, i) => { if (!placed.has(i)) give(i, from, new Set()); });
  const out = cans.map(() => null);
  for (const { i, at } of held.values()) out[i] = at;
  return out;
}

/**
 * What a word's Atoms say. An Atom's place is directly inside what it hangs from: a section, for the word, or the place of
 * the Atom above it (Amendment 1, point 1). Its property node must stand for a field there. Where a node stands for
 * fields of several sections, the places the word's own data has go first, and of those the ones whose field holds
 * what the Atom does: its text or, for an object, what the Atoms in it do, all of them, else as many as can be. What the
 * Atoms say settles the order they are placed in, never their keys, which are random (Amendment 2, point 4).
 */
async function readAtoms(read, atoms, storedOf, own, concepts) {
  const has = new Map((own ? fieldsOf(own) : []).map((f) => [idOf(f.at), f]));
  const place = await placesOf(read, atoms.flatMap((a) => a.properties), storedOf, concepts, has);
  const under = new Map();
  for (const a of atoms) under.set(a.up, [...(under.get(a.up) || []), a]);
  // One text for what an Atom and those under it say: atomsOf lists an Atom before those under it, so this goes backwards.
  // With it, how many Atoms that hold no other it comes to, itself when it holds none.
  const says = new Map();
  const ends = new Map();
  for (const a of [...atoms].reverse()) {
    const its = under.get(a.key) || [];
    const inside = its.map((b) => says.get(b.key)).sort(byCode);
    ends.set(a.key, its.reduce((n, b) => n + ends.get(b.key), 0) || 1);
    says.set(a.key, createHash('sha256').update(JSON.stringify([a.properties.flatMap(place).map(idOf).sort(byCode), a.values, inside])).digest('hex'));
  }
  const isIn = (at, up) => (up ? idOf(at.slice(0, -1)) === idOf(up) : at.length === 2);
  // How many of those the word's data agrees with, were the Atom to stand at `at`.
  const told = new Map();
  const agree = (a, at) => {
    const id = idOf([a.key, ...at]);
    const f = has.get(idOf(at));
    if (!told.has(id)) {
      const most = (b) => b.properties.flatMap(place).filter((p) => isIn(p, at)).reduce((n, p) => Math.max(n, agree(b, p)), 0);
      if (!f || !f.object) told.set(id, f && a.values.length > 0 && a.values[0] === f.value ? 1 : 0);
      else told.set(id, (under.get(a.key) || []).reduce((n, b) => n + most(b), 0));
    }
    return told.get(id);
  };
  const places = [];
  const todo = [{ key: null, up: null }];
  while (todo.length) {
    const { key, up } = todo.pop();
    const mine = [...(under.get(key) || [])].sort((a, b) => byCode(says.get(a.key), says.get(b.key)));
    const cans = mine.map((a) => a.properties.flatMap(place).filter((at) => isIn(at, up && up.at)));
    const known = cans.map((c, i) => c.filter((at) => has.has(idOf(at))).sort((x, y) => agree(mine[i], y) - agree(mine[i], x)));
    const its = settle(known, known.map((c, i) => c.filter((at) => agree(mine[i], at) === ends.get(mine[i].key))));
    // An Atom left over says a field the word doesn't have, when it says one.
    const taken = new Set(its.filter(Boolean).map(idOf));
    const rest = settle(cans.map((c, i) => (its[i] ? [] : c.filter((at) => !taken.has(idOf(at))))));
    mine.forEach((a, i) => {
      const at = its[i] || rest[i];
      if (!at) return;
      const row = { at, value: a.values.length ? a.values[0] : null, object: false, atom: a.key, property: a.properties.find((p) => place(p).some((x) => idOf(x) === idOf(at))) };
      if (up) up.object = true;
      places.push(row);
      todo.push({ key: a.key, up: row });
    });
  }
  return { places, unplaced: atoms.length - places.length };
}

/** The fields of a word's own data, each at its place: an object, then those in it. A section that holds none is one. */
function fieldsOf(own) {
  const out = [];
  const todo = Object.entries(own).map(([section, value]) => ({ at: [section], value }));
  while (todo.length) {
    const { at, value } = todo.pop();
    const inside = isObject(value) ? Object.entries(value) : [];
    if (at.length > 1 || !inside.length) out.push({ at, value, object: isObject(value) });
    for (const [k, v] of inside) todo.push({ at: [...at, k], value: v });
  }
  return out;
}

function matchOf(own, { places, unplaced }) {
  const mine = new Map(fieldsOf(own).map((f) => [idOf(f.at), f]));
  const theirs = new Map(places.map((p) => [idOf(p.at), p]));
  const differences = [];
  const put = (at, only) => differences.push({ path: at.join('.'), only });
  for (const [id, f] of mine) {
    const p = theirs.get(id);
    if (!p) put(f.at, 'word');
    // An Atom with no value holds nothing, a null included (Amendment 2, point 1).
    else if (f.object ? !p.object || p.value !== null : p.object || p.value === null || p.value !== f.value) put(f.at, null);
  }
  for (const [id, p] of theirs) if (!mine.has(id)) put(p.at, 'atoms');
  differences.sort((a, b) => byCode(a.path, b.path));
  const differs = differences.length > 0 || unplaced > 0;
  return { outcome: differs ? 'fails' : 'passes', cause: differs ? 'differs' : null, unplaced, differences };
}

function rebuilt(json, { places }) {
  const out = {};
  for (const { at, value, object } of [...places].sort((a, b) => a.at.length - b.at.length)) {
    if (value === null && !object) continue;
    let here = out;
    for (const k of at.slice(0, -1)) {
      if (!Object.prototype.hasOwnProperty.call(here, k)) Object.defineProperty(here, k, { value: {}, enumerable: true, configurable: true, writable: true });
      here = here[k];
    }
    Object.defineProperty(here, at[at.length - 1], { value: object ? {} : value, enumerable: true, configurable: true, writable: true });
  }
  return putBack(out, json);
}

// ── making them (Decision 2) ──
/**
 * The Atoms a word's own data asks for, an object before those in it: `at` its place, `up` the place of the object it is
 * in or null, `property` its property node's tapestryKey, and `value` its text, null for an object. `treesOf(section)` is
 * dataRows', the first concept in the word page's order first.
 */
function planOf(own, treesOf) {
  const rows = [];
  const todo = Object.entries(own).filter(([, v]) => isObject(v)).map(([section, value]) => ({ at: [section], value, nodes: treesOf(section), up: null }));
  while (todo.length) {
    const { at, value, nodes, up } = todo.pop();
    for (const [k, v] of Object.entries(value)) {
      const its = nodes.map((n) => n.fields.get(k)).filter(Boolean);
      const row = { at: [...at, k], up, property: its.length ? its[0].tapestryKey : null, value: isObject(v) ? null : v };
      rows.push(row);
      if (isObject(v)) todo.push({ at: row.at, value: v, nodes: its, up: row.at });
    }
  }
  return rows;
}

const MAKE_ATOM = (T) => `MATCH (up:TapestryNode {tapestryKey: $up}), (p:TapestryNode {tapestryKey: $property}), (s:TapestryNode {tapestryKey: $superset})
     CREATE (a:Atom)
     ${keyNode('a')}
     CREATE (up)-[:${TYPES.INTO}]->(a)
     CREATE (a)-[:${TYPES.OF}]->(p)
     CREATE (s)-[:${T.TERM}]->(a)
     RETURN a.tapestryKey AS key`;
const MAKE_VALUE = `MERGE (v:TapestryNode {tapestryKey: $value})
     ${keyNode('v')}
     SET v:TapestryValue
     RETURN v.tapestryKey AS key`;
const JOIN_VALUE = (T) => `MATCH (s:TapestryNode {tapestryKey: $superset}), (v:TapestryNode {tapestryKey: $value})
     CREATE (s)-[:${T.TERM}]->(v)`;
const HAS_VALUE = `MATCH (a:TapestryNode {tapestryKey: $atom}), (v:TapestryNode {tapestryKey: $value})
     CREATE (a)-[:${TYPES.VALUE}]->(v)`;

async function make(tx, key, rows, { atom, value }) {
  const read = (cypher, params) => tx.read(cypher, params);
  const M = require('./_memberships');
  const T = S.aliases();
  const changes = [];
  const values = { made: 0, shared: 0 };
  const keyAt = new Map();
  const seen = new Set();
  for (const row of rows) {
    const { rows: out } = await tx.run(MAKE_ATOM(T), { up: row.up ? keyAt.get(idOf(row.up)) : key, property: row.property, superset: atom.superset });
    const made = out.length ? out[0].key : null;
    if (typeof made !== 'string') throw new Error(`the Atom of ${row.at.join('.')} wasn't made: a node it needs went missing`);
    keyAt.set(idOf(row.at), made);
    changes.push({ change: 'atom-created', node: made, field: row.at.join('.'), from: key });
    if (row.value === null) continue;
    if (!seen.has(row.value)) {
      seen.add(row.value);
      const { counters } = await tx.run(MAKE_VALUE, { value: row.value });
      const isNew = counters.nodesCreated === 1;
      values[isNew ? 'made' : 'shared'] += 1;
      if (!(await M.waysIn(read, { anchor: value.superset, node: row.value })).length) {
        const joined = await tx.run(JOIN_VALUE(T), { superset: value.superset, value: row.value });
        if (joined.counters.relationshipsCreated !== 1) throw new Error(`the value of ${row.at.join('.')} wasn't made an element of tapestry value: its superset went missing`);
      }
      changes.push(isNew ? { change: 'value-node-created', node: row.value } : { change: 'value-node-shared', node: row.value });
    }
    await tx.run(HAS_VALUE, { atom: made, value: row.value });
  }
  return { changes, values };
}

// ── a node that has Atoms isn't deleted (Decision 5) ──
const HAS_ATOMS = Object.freeze({ code: 'has-atoms', status: 409, when: "It, or a node that would go with it, has Atoms: a node with Atoms can't be deleted yet, since nothing takes them out again" });
const sayAtoms = (label) => `${label} has Atoms, and a node with Atoms can't be deleted yet: nothing takes them out again`;
/** Which of the nodes keyed `keys` have Atoms, by tapestryKey, as rows R.nodeOf reads. */
async function atomized(read, keys) {
  if (!keys.length) return [];
  return read(
    `MATCH (n:TapestryNode)
     WHERE n.tapestryKey IN $keys AND EXISTS { MATCH (n)-[:${TYPES.INTO}]->() }
     RETURN ${R.nodeColumns('n')}
     ORDER BY tapestryKey`,
    { keys },
  );
}

/** `match`, as graph check-reduction-readiness and graph create-atoms answer it. */
const MATCH = Object.freeze({
  type: 'object',
  nullable: true,
  required: ['outcome', 'cause', 'unplaced', 'differences'],
  description: "Whether the JSON rebuilt from its Atoms is the word's own data; null with no Atoms",
  properties: {
    outcome: { type: 'string', enum: ['passes', 'fails', 'unchecked'], description: 'passes, fails, or unchecked when it could not be checked' },
    cause: { type: 'string', nullable: true, enum: ['differs', 'blocked', null], description: "differs: from its differences and unplaced; blocked: the word's Tapestry JSON is missing or unreadable; null when it passes" },
    unplaced: { type: 'integer', minimum: 0, description: "How many of its Atoms don't say which field they hold" },
    differences: {
      type: 'array',
      description: 'Each field that differs, in path order',
      items: {
        type: 'object',
        required: ['path', 'only'],
        properties: {
          path: { type: 'string', description: "The field, from its section's key, joined with dots" },
          only: { type: 'string', nullable: true, enum: ['word', 'atoms', null], description: 'word: only in the word; atoms: only in its Atoms; null: in both, and its Atom holds another value, or none' },
        },
      },
    },
  },
});

module.exports = { MATCH, TYPES, instanceOf, atomsOf, planOf, make, readAtoms, matchOf, rebuilt, HAS_ATOMS, atomized, sayAtoms };
