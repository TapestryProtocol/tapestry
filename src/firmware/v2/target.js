'use strict';
/**
 * What lifecycle seed-warp and load-weft write for a warp and its wefts woven together (./fibercode.js): each of their
 * nodes as a node of the app's, and each triple as a link.
 *
 *   buildTarget({ woven, ta, held, only, described, named, schemas, values })  { nodes: [{ key, weft, uuid, kind, labels, contents, tags }],
 *                               links: [{ from, by, type, to, weft }] }, from, by and to being keys, weft the file's name or null
 *                               held is a Map from the key of each node the graph holds already to its address, and only
 *                               the Set of keys to answer nodes for; links are answered for every triple
 *                               described is a Map from a node's key to its description, from its weft's text file; named, a
 *                               Map from a key to the contents a concept had when it was first loaded, whose slug and key
 *                               it keeps, since its elements' sections are filed under them; schemas, a Map from a key to its
 *                               schema, from a text file: a field's own, or the object's on a concept's JSON schema node.
 *                               They are put together into the concept's one JSON schema (fieldsUnder); values, a Map from a
 *                               thing's key to its fields' values, from a text file. Each goes into the section of every
 *                               concept it is in whose schema has the field, and with none, where its description goes;
 *                               homeless is true for a node that has values and isn't a thing in a concept
 *   conceptsIn(woven)           which concepts each node is in, by key
 *   nameOf(contents)            what the app calls a node: its name, or its sym where the file gives it no name, as fibercode's
 *                               ops weft does for the blanks of an operation; null with neither
 *   CONTENTS                    the node properties that hold a node's contents, word for word
 *
 * A node's tapestryKey is its key in the whole concept graph ("99004", "nostr#200000"), and its contents are its
 * properties, so lifecycle export-warp can write the files back out of the graph. What kind of node it is comes from the
 * triples alone. The rest is what the app needs and the files don't hold: an address under the instance's assistant,
 * labels, and tags with a JSON body. That JSON is the app's default form for such a node, not firmware content.
 *
 * A concept's address is its slug, as graph create-concept gives it. Where another concept has that address already, the
 * weft's name and the node's number follow the slug, so two wefts may each have a concept of one name.
 */

const dtag = require('../../lib/dtag');
const CN = require('../../lib/conceptNames');

const CONTENTS = Object.freeze(['alias', 'layer', 'name', 'plural', 'slug', 'sym', 'url', 'verb']);
const nameOf = (c) => [c.name, c.sym].find((x) => typeof x === 'string' && x.trim()) || null;
/** The warp's keys for what this file reads the structure by: the same numbers rules.dl names. */
const N = Object.freeze({ RELATIONSHIP_TYPE: '99001', HAS_ELEMENT: '99004', INITIATION: '99005', VALIDATES: '99006', PROPAGATION: '99007', WORD: '99019', PROPERTY: '99022', GRAPH_RULE: '99091', MEMBER: 'meaning#100003' });

/** Who is whose superset, and which concepts' class threads reach each node. */
function shape(nodes, triples) {
  const out = (type) => {
    const m = new Map();
    for (const { a, b, c } of triples) if (b === type) m.set(a, [...(m.get(a) || []), c]);
    return m;
  };
  const supersets = out(N.INITIATION);
  const intensions = out(N.VALIDATES);
  const below = out(N.PROPAGATION);
  const elements = out(N.HAS_ELEMENT);
  const sets = new Set();
  const conceptsOf = new Map([...nodes.keys()].map((n) => [n, new Set()]));
  const directly = new Map([...nodes.keys()].map((n) => [n, new Set()]));
  for (const [concept, [superset]] of supersets) {
    const seen = new Set();
    const queue = [superset];
    while (queue.length) {
      const s = queue.pop();
      if (seen.has(s)) continue;
      seen.add(s);
      sets.add(s);
      for (const x of elements.get(s) || []) conceptsOf.get(x).add(concept);
      queue.push(...(below.get(s) || []));
    }
    for (const x of elements.get(superset) || []) directly.get(x).add(concept);
  }
  return { supersets, intensions, sets, conceptsOf, directly };
}

/** A concept's names. A slug in the file is the concept's address, its slug and its key; its name stays the file's. */
function namesOf(c) {
  const names = CN.deriveAllNames(nameOf(c), c.plural || `${nameOf(c)}s`);
  if (c.slug) {
    names.oSlugs.singular = c.slug;
    names.oKeys.singular = CN.toKeyName(c.slug.replace(/-/g, ' '));
  }
  return names;
}

/**
 * The fields right under a node of the property tree that the text files give a schema → [{ key, field, piece, kids }], in
 * number order. A piece is a field's definition less what is under it, as graph add-property keeps one.
 */
function fieldsUnder({ S, of, schemas, described, below }, top, above = []) {
  const { pieceOf } = require('../../operations/catalog/graph/_properties');
  return (below.get(top) || []).filter((n) => schemas.has(n) && S.conceptsOf.get(n).has(N.PROPERTY) && !above.includes(n)).map((n) => {
    const kids = fieldsUnder({ S, of, schemas, described, below }, n, [...above, top]);
    const piece = pieceOf(schemas.get(n));
    if (described.has(n) && piece.description === undefined) piece.description = described.get(n);
    return { key: n, field: nameOf(of(n)), piece, kids };
  });
}
const definitionOf = ({ piece, kids }) => (kids.length ? { ...piece, properties: Object.fromEntries(kids.map((k) => [k.field, definitionOf(k)])) } : piece);

function buildTarget({ woven, ta, held = new Map(), only = null, described = new Map(), named = new Map(), schemas = new Map(), values = new Map() }) {
  const K = require('../../operations/catalog/graph/_concepts');
  const { KERNEL } = require('../../lib/installedFirmware');
  const nodes = new Map(woven.nodes.map((n) => [n.key, n.contents]));
  const weftOf = new Map(woven.nodes.map((n) => [n.key, n.weft]));
  const { triples } = woven;
  const of = (n) => nodes.get(n);
  const S = shape(nodes, triples);
  for (const [n, c] of nodes) {
    const odd = Object.keys(c).filter((k) => !CONTENTS.includes(k) || typeof c[k] !== 'string');
    if (odd.length) throw new Error(`node ${n} holds ${odd.join(', ')}, which the app has no property for`);
  }
  const alias = (n) => of(n).alias;
  const aliases = Object.fromEntries(Object.entries({
    INIT: 'CLASS_THREAD_INITIATION', PROP: 'CLASS_THREAD_PROPAGATION', TERM: 'CLASS_THREAD_TERMINATION', SCHEMA: 'CORE_NODE_JSON_SCHEMA',
    PRIMARY: 'CORE_NODE_PRIMARY_PROPERTY', PROPERTIES: 'CORE_NODE_PROPERTIES', TREE: 'CORE_NODE_PROPERTY_TREE_GRAPH', CORE: 'CORE_NODE_CORE_GRAPH',
    GRAPH: 'CORE_NODE_CONCEPT_GRAPH', MEMBER: 'PROPERTY_MEMBERSHIP', ENUM: 'PROPERTY_ENUMERATION',
  }).map(([k, slug]) => [k, KERNEL.types.find((t) => t.slug === slug).alias]));

  const below = new Map();
  for (const { a, b, c } of triples) if (b === N.MEMBER) below.set(c, [...(below.get(c) || []), a]);
  const numberOf = (k) => Number(k.slice(k.indexOf('#') + 1));
  for (const list of below.values()) list.sort((a, b) => numberOf(a) - numberOf(b));
  const fieldOf = new Map(); // key → its place in the tree, for a field with a schema
  const fromText = new Set(); // the JSON schema nodes a text file says something of

  // The concepts, with the app's own form of a header, a superset and a JSON schema for each.
  const concepts = new Map();
  const zOf = (slug) => `39998:${ta}:${slug}`;
  const made = new Map(); // key → conceptNodes' node for it
  const taken = new Set(held.values());
  const dOf = (address) => address.split(':').slice(2).join(':');
  for (const n of S.supersets.keys()) {
    const names = namesOf(of(n));
    if (named.has(n)) {
      const { oSlugs, oKeys } = namesOf(named.get(n));
      Object.assign(names, { oSlugs, oKeys });
    }
    // requires: [] leaves an element free of fields the files don't ask for (value checks come later, with SHACL).
    const build = (d) => K.conceptNodes({ names, d, ta, zOf, aliases, oTags: true, requires: [], description: described.get(n) || null });
    const slug = names.oSlugs.singular;
    let built = build(held.has(n) ? dOf(held.get(n)) : slug);
    const parts = () => [built.nodes.conceptHeader, built.nodes.superset, built.nodes.jsonSchema].map((x) => x.uuid);
    if (!held.has(n) && (!slug || parts().some((a) => taken.has(a)))) built = build(`${slug || 'concept'}-${n.replace('#', '-')}`);
    parts().forEach((a) => taken.add(a));
    const c = { names, key: names.oKeys.singular, header: built.nodes.conceptHeader.uuid };
    concepts.set(n, c);
    made.set(n, built.nodes.conceptHeader);
    made.set(S.supersets.get(n)[0], built.nodes.superset);
    for (const [i, [validated]] of S.intensions) {
      if (validated !== n) continue;
      made.set(i, built.nodes.jsonSchema);
      const fields = fieldsUnder({ S, of, schemas, described, below }, i);
      const walk = (list) => { for (const f of list) { fieldOf.set(f.key, f); walk(f.kids); } };
      walk(fields);
      const { properties, required, ...rest } = schemas.get(i) || {};
      if (fields.length || schemas.has(i)) fromText.add(i);
      const section = built.nodes.jsonSchema.json.jsonSchema.properties[c.key];
      Object.assign(section.properties, properties);
      Object.assign(section, rest, { required: Array.isArray(required) ? [...required] : [...section.required] });
      for (const f of fields) section.properties[f.field] = definitionOf(f);
      c.fields = new Set(Object.keys(section.properties));
    }
  }

  // The concepts a node is directly in, else all that reach it.
  const nearest = (n, reached) => { const own = [...S.directly.get(n)].filter((x) => x !== N.WORD); return own.length ? own : reached; };
  const out = [];
  for (const [n, c] of nodes) {
    if (only && !only.has(n)) continue;
    const base = made.get(n);
    const reached = [...S.conceptsOf.get(n)].filter((x) => x !== N.WORD);
    const json = base ? JSON.parse(JSON.stringify(base.json)) : { word: { slug: dtag.slug(c.slug || nameOf(c)), name: nameOf(c), title: CN.toTitleName(nameOf(c)), wordTypes: [] } };
    json.word.name = nameOf(c);
    json.word.wordTypes = [...new Set(['word', ...reached.map((x) => concepts.get(x).key)])];
    for (const x of reached) {
      const key = concepts.get(x).key;
      if (!json[key]) json[key] = { name: nameOf(c), slug: json.word.slug };
    }
    if (reached.includes(N.RELATIONSHIP_TYPE)) {
      const kernel = KERNEL.types.find((t) => t.alias === c.alias);
      json.relationshipType = { slug: kernel ? kernel.slug : c.alias, alias: c.alias, name: nameOf(c), category: kernel ? kernel.category : null };
    }
    const place = fieldOf.get(n);
    if (place) json.property = { ...require('../../operations/catalog/graph/_properties').viewOf(place.field, place.piece, place.kids.map((k) => ({ field: k.field, definition: definitionOf(k) }))), schema: place.piece };
    else if (reached.includes(N.PROPERTY)) json.property = { key: nameOf(c), title: CN.toTitleName(nameOf(c)), type: 'string' };
    if (reached.includes(N.GRAPH_RULE)) {
      const numbered = /^R(\d+)$/.exec(nameOf(c));
      json.graphRule = { name: numbered ? nameOf(c).toLowerCase() : dtag.slug(nameOf(c)), ...(numbered ? { number: Number(numbered[1]) } : {}), status: 'enforced' };
    }
    // A description goes where the app's own writes put one, so its forms and lists read and change it.
    const says = (place && typeof place.piece.description === 'string' && place.piece.description) || described.get(n);
    const tells = !!says && (!!base ? !S.supersets.has(n) : S.sets.has(n) || reached.includes(N.PROPERTY)); // as a tag too
    if (says && base && !S.supersets.has(n)) {
      for (const section of ['superset', 'jsonSchema'].filter((k) => json[k])) json[section].description = says;
      if (json.word.description) json.word.description = says;
    } else if (says && !base) {
      const sections = nearest(n, reached).map((x) => concepts.get(x).key);
      if (reached.includes(N.PROPERTY)) sections.push('property');
      for (const section of sections.length ? sections : ['word']) json[section].description = says;
    }
    const homeless = values.has(n) && (!!base || S.sets.has(n) || !reached.length || reached.includes(N.PROPERTY));
    for (const [field, value] of homeless ? [] : Object.entries(values.get(n) || {})) {
      const homes = reached.filter((x) => concepts.get(x).fields && concepts.get(x).fields.has(field));
      for (const x of homes.length ? homes : nearest(n, reached)) json[concepts.get(x).key][field] = value;
    }
    const labels = base ? [...base.labels] : ['ListItem'];
    if (!base && S.sets.has(n)) labels.push('Set');
    if (!base && reached.includes(N.PROPERTY)) labels.push('Property');
    let tags;
    let uuid;
    if (base) {
      ({ uuid } = base);
      tags = base.tags.map((t) => (t[0] === 'json' ? ['json', JSON.stringify(json)] : t[0] === 'name' ? ['name', nameOf(c)] : t[0] === 'description' && tells ? ['description', says] : t));
    } else {
      const d = `${dtag.slug(c.alias ? c.alias.replace(/_/g, ' ') : nameOf(c))}-${n.replace('#', '-')}`; // the key: two nodes can share a name
      uuid = `39999:${ta}:${d}`;
      const direct = [...S.directly.get(n)].filter((x) => x !== N.WORD);
      tags = [['d', d], ['name', nameOf(c)], ...(direct.length ? direct : reached).map((x) => ['z', concepts.get(x).header]), ...(tells ? [['description', says]] : []), ...(place ? [['type', json.property.type]] : []), ['json', JSON.stringify(json)]];
    }
    out.push({ key: n, weft: weftOf.get(n), uuid, kind: base ? base.kind : 39999, labels, contents: c, tags, json, says, fromText: fromText.has(n), homeless });
  }
  const seen = new Set();
  const twice = out.filter((x) => seen.size === seen.add(x.uuid).size);
  if (twice.length) throw new Error(`two nodes would share an address: ${twice.map((x) => x.uuid).join(', ')}`);
  return { nodes: out, links: triples.map(({ a, b, c, weft }) => ({ from: a, by: b, type: alias(b), to: c, weft })) };
}

/** Map(a node's key → the Set of the concepts it is in), for woven. */
const conceptsIn = ({ nodes, triples }) => shape(new Map(nodes.map((n) => [n.key, n.contents])), triples).conceptsOf;

module.exports = { CONTENTS, NUMBERS: N, nameOf, conceptsIn, buildTarget };
