'use strict';
/**
 * The check at the end of a graph write that keeps the format of a property's values dependable (story
 * graph-operations-first-slice #136, ADR graph-operations-first-slice/0136 Decision 6).
 *
 * A property may take its values as a text field of its source's elements, such as rabbitBreed.slug
 * (x-tapestry.valuesFrom; _enumerations.js's formatOf). Many operations can change what that field promises or holds, so
 * the write path asks here once, after a write, or a batch's every step, has made its changes, and before a dry run rolls
 * back:
 *
 *   check({ read, lock, outside, changes })   throws the first refusal below, or answers nothing
 *   REFUSALS                                  the four, for the operations that can meet them to declare. The write path
 *                                             answers a refusal its operation doesn't declare as a failure
 *
 *   format-in-use   the format is no longer acceptable by Decision 3's points 1, 2, 3 or 5
 *   value-missing   an element that counts has no value there
 *   value-taken     two elements that count have the same value
 *   value-in-use    an element's value changed, elements of the property's concept hold the old one, and no element that
 *                   counts gives it now
 *
 * With no change, or no property with a format, it is one read or none. It goes on only for a source the write touched, or
 * a property whose own node it changed. It locks the source's header first, as the element writes do before they judge a
 * value (lockSources), then compares the source in the write's transaction (`read`) with the source as last committed
 * (`outside`): only harm this write does is refused. An element that leaves the source does none: that is allowed, and
 * graph list-misfits reports what still names it.
 */

const { refusal } = require('./refusal');
const { changedKeys } = require('./protected');
const { isTop } = require('./catalog/graph/_tops');

const D = (code, when) => Object.freeze({ code, status: 409, when });
const REFUSALS = Object.freeze([
  D('format-in-use', "A change after which a field that gives a property's values (its format, graph enumerate) could no longer give them: the field gone, not text, not required or not in x-tapestry.unique, or the property's own schema refusing a value. property names the property"),
  D('value-missing', "A change that would leave an element with no value in a field that gives a property's values. property names the property, nodes the elements, at most 50. tolerate doesn't let it through"),
  D('value-taken', "A change that would give two elements the same value in a field that gives a property's values. property names the property, nodes the elements that would share one, at most 50. tolerate doesn't let it through"),
  D('value-in-use', "A change of a value that elements hold, in a field that gives a property's values. property names the property, holders says how many hold it, and nodes names them, at most 50. A graph batch that makes the change and then corrects each holder is saved whole, or graph enumerate with format tapestryKey lets values name elements by key"),
]);
const [IN_USE, MISSING, TAKEN, HELD] = REFUSALS.map((r) => r.code);

/**
 * Each property an ENUMERATES runs into whose schema may name a format, with its source and its own concept, the one whose
 * tree it is in: under its primary property, or under the JSON schema node of a file's concept with none (_tops.js).
 */
const FORMATTED = (T, depth) => `MATCH (sup:Superset)-[:${T.ENUM}]->(p:Property)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
  WHERE t.value CONTAINS 'valuesFrom' OR t.value STARTS WITH 'lmdb:'
  MATCH (sup)<-[:${T.INIT}]-(src)
  WHERE src:ConceptHeader OR src:ListHeader
  OPTIONAL MATCH (src)<-[:${T.SCHEMA}]-(js:JSONSchema)
  OPTIONAL MATCH (p)-[:${T.MEMBER}*1..${depth}]->(pp:Property|JSONSchema)-[:${T.PRIMARY}|${T.SCHEMA}]->(c)
  WHERE (c:ConceptHeader OR c:ListHeader) AND ${isTop(T, 'c')}
  RETURN DISTINCT p.tapestryKey AS property, p.name AS name, t.value AS json, sup.tapestryKey AS superset, src.tapestryKey AS source,
         js.tapestryKey AS schema, c.tapestryKey AS concept`;
/** The supersets of $supersets that $keys are, are below, or are elements of. */
const TOUCHED = (T, last) => `MATCH (n:TapestryNode)
  WHERE n.tapestryKey IN $keys
  MATCH (n)${last ? `<-[:${T.TERM}]-()` : ''}<-[:${T.PROP}*0..]-(s:Superset)
  WHERE s.tapestryKey IN $supersets
  RETURN DISTINCT s.tapestryKey AS superset`;
/** The schema of the property keyed $property, as its json tag holds it. */
const PROPERTY = "MATCH (p:TapestryNode {tapestryKey: $property})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'}) RETURN t.value AS json LIMIT 1";

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

async function check({ read, lock, outside, changes }) {
  const keys = changedKeys(changes);
  if (!keys.length) return;
  const E = require('./catalog/graph/_enumerations');
  const K = require('./catalog/graph/_concepts');
  const T = K.rel();
  const uses = new Map();
  for (const r of await read(FORMATTED(T, require('./catalog/graph/_properties').MAX_DEPTH + 1), {})) {
    const piece = E.pieceOfTag(r.json);
    const format = E.formatOf(piece);
    if (!format || typeof r.property !== 'string') continue;
    const id = `${r.property} ${r.superset}`;
    if (!uses.has(id)) uses.set(id, { property: r.property, name: r.name, piece, format, superset: r.superset, source: r.source, schemas: new Set(), concepts: new Set() });
    if (r.schema) uses.get(id).schemas.add(r.schema);
    if (r.concept) uses.get(id).concepts.add(r.concept);
  }
  if (!uses.size) return;

  // The sources the write touched: a header or a JSON schema it names, or a set or an element of one.
  const changed = new Set(keys);
  const touched = new Set([...uses.values()].filter((u) => changed.has(u.source) || [...u.schemas].some((s) => changed.has(s))).map((u) => u.superset));
  const rest = [...new Set([...uses.values()].map((u) => u.superset))].filter((s) => !touched.has(s)).sort();
  if (rest.length) for (const last of [false, true]) for (const r of await read(TOUCHED(T, last), { keys, supersets: rest })) touched.add(r.superset);
  const asked = [...uses.values()].filter((u) => touched.has(u.superset) || changed.has(u.property)).sort((a, b) => byKey(a.property, b.property) || byKey(a.superset, b.superset));
  if (!asked.length) return;

  const headers = [...new Set(asked.map((u) => u.source))].sort();
  for (const h of headers) await lock(h);
  const R = require('./reads');
  const X = require('./catalog/graph/_schemas');
  const pov = await R.resolvePov(read, 'owner');
  // Each source is read once on each side, however many properties take values from it.
  const now = read;
  const was = outside;
  const seen = new Map();
  const sourceOf = async (side, u) => {
    const id = `${side === now ? 'now' : 'was'} ${u.superset}`;
    if (!seen.has(id)) {
      const [header] = await K.headersByKey(side, [u.source]);
      seen.set(id, { header, schema: (await X.schemaOf(side, u.source)).schema, elements: await E.sourceElementsOf(side, u.superset, pov) });
    }
    return seen.get(id);
  };
  for (const u of asked) {
    const after = await sourceOf(now, u);
    const before = await sourceOf(was, u);
    const [had] = await outside(PROPERTY, { property: u.property });
    const hadPiece = had ? E.pieceOfTag(had.json) : null;
    await judge(E, K, read, { u, after, before, hadPiece });
  }
}

/** One property's use of its source, after the write and before it: the first harm the write does, thrown. */
async function judge(E, K, read, { u, after, before, hadPiece }) {
  const { format } = u;
  const label = `the property ${u.name ? `"${u.name}" (${u.property})` : u.property}, whose values are the ${format} of ${after.header && after.header.names.singular ? `"${after.header.names.singular}"` : u.source}`;
  const refuse = (code, message, extra = {}) => { throw refusal(code, `${message} Nothing changed.`, { property: u.property, ...extra }); };

  // The format itself: what the source's schema promises, and what the property's own schema takes.
  const newly = E.formatOf(hadPiece) !== format;
  const problems = (side, piece) => (side.header ? E.schemaProblemOf(side.schema, side.header, format) || E.pieceProblemOf(piece, side.elements, format) : null);
  const broken = after.header ? problems(after, u.piece) : { message: 'Its source is no concept any more' };
  if (broken && (newly || !problems(before, hadPiece))) {
    refuse(IN_USE, `This would break ${label}. ${broken.message}. To change it all the same, first give that property another format with graph enumerate: format ${E.BY_KEY} lets its values name elements by key.`, broken.nodes ? { nodes: broken.nodes } : {});
  }

  const textsOf = (side) => new Map(side.elements.filter((e) => e.counts).map((e) => [e.key, E.textAt(e.view, format)]));
  const texts = textsOf(after);
  const old = newly ? new Map() : textsOf(before);
  const names = new Map(after.elements.map((e) => [e.key, e]));
  const nodes = (list) => E.nodesNamed(list.map((k) => names.get(k)));

  const without = [...texts].filter(([k, v]) => v === null && old.get(k) !== null).map(([k]) => k);
  if (without.length) refuse(MISSING, `This would leave ${E.namesOf(without.map((k) => names.get(k)))} with no ${format}, and ${label}, needs one from each. Give ${without.length === 1 ? 'it' : 'each'} one in the same call.`, { nodes: nodes(without) });

  const givers = new Map();
  for (const [k, v] of texts) if (v !== null) givers.set(v, [...(givers.get(v) || []), k]);
  for (const [v, ks] of givers) {
    if (ks.length > 1 && ks.some((k) => old.get(k) !== v)) refuse(TAKEN, `This would give ${E.namesOf(ks.map((k) => names.get(k)))} the same ${format}, ${JSON.stringify(v)}, and ${label}, needs one that names each alone. Give it another.`, { nodes: nodes(ks) });
  }

  // A value an element gave and, still in the source, no longer does.
  const gone = [...new Set([...old].filter(([k, v]) => v !== null && texts.has(k) && texts.get(k) !== v && !givers.has(v)).map(([, v]) => v))];
  if (!gone.length) return;
  const held = new Map();
  for (const concept of [...u.concepts].sort()) {
    const fields = (await E.enumeratedFieldsOf(read, concept)).filter((f) => f.property === u.property && f.superset === u.superset);
    const [h] = await K.headersByKey(read, [concept]);
    if (!fields.length || !h || !h.oKey) continue;
    const { rows } = await E.holdersOf(read, h, fields, { wanted: (f, v) => gone.includes(v), texts: gone });
    for (const r of rows) held.set(r.tapestryKey, { key: r.tapestryKey, name: r.name });
  }
  if (!held.size) return;
  const holders = [...held.values()].sort((a, b) => byKey(String(a.name), String(b.name)) || byKey(a.key, b.key));
  const n = holders.length;
  refuse(HELD, `${gone.map((v) => JSON.stringify(v)).join(', ')} would no longer be a ${format}, and ${E.namesOf(holders)} still ${n === 1 ? 'holds' : 'hold'} it in ${label}. One graph batch can make this change and then correct ${n === 1 ? 'it' : 'each'} with graph update-node, in that order; or graph enumerate with format ${E.BY_KEY} lets the property's values name elements by key.`, { holders: n, nodes: E.nodesNamed(holders) });
}

module.exports = { check, REFUSALS };
