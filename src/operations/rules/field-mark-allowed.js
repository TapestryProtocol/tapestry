'use strict';
/**
 * field-mark-allowed: a field marked to be carried on its elements' Neo4j nodes is a plain top-level field of a
 * concept, with a property node in the concept's property tree, and a property name no other mark yields and nothing
 * else wrote (story graph-operations-foundation #5, AC3; ADR graph-operations-foundation/0005 Decision 5). Its entry in
 * the rules document is docs/GRAPH_RULES.md.
 *
 * Its items are { concept, field }, the concept named by its header's tapestryKey. For each, in this order, the first
 * check it fails is its violation:
 *   not-installed     the graph has no set of neo4j properties that are also fields, the firmware's
 *   unknown-concept   no concept header has the key (ConceptHeader, or ListHeader for one the nostr import brought in)
 *   unknown-field     the field isn't one of its top-level fields, jsonSchema.properties[<key>].properties
 *   no-property-node  the field has no node under the concept's section node in its property tree, or the concept
 *                     has no primary property (create-property's node off the schema node doesn't count)
 *   not-plain         the field's schema type isn't string, number, integer or boolean, or a list of one of them (a
 *                     type list may add null)
 *   unusable-name     the concept's key isn't letters and digits, so <key>_<field> can't be written unquoted in Cypher
 *   property-taken    another mark yields the same <key>_<field>: another concept with the same key marked a field of
 *                     the same name
 *   property-in-use   a current element of the concept carries <key>_<field>, though the field isn't marked
 * The last two skip the field's own mark, so a repeat on a marked field passes. As a guard it runs before
 * graph mark-field writes; as a check (rules check, A10.31) it runs over every current mark, and reports one whose
 * field has changed type, lost its property node, or now collides.
 *
 * The check (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 6). Its scan lists
 * the marked nodes, one item { mark } for each, the node's tapestryKey: that shape tells a check's item from a guard's.
 * Over the graph, every element of the first set; over a concept, those in its property tree; over a node, the node when
 * the first set holds it. Judging them reads every mark once (marksOf, one read and one for each marked concept), and
 * then judges in memory, for each concept whose section the node hangs on, with the guard's own verdictOf:
 *   mark-without-field  the node hangs on no concept's section, so the mark yields nothing (a check's code alone);
 *   unknown-field, not-plain, unusable-name, property-taken   as the guard's. A mark on a concept whose header names
 *                       no key is unknown-field, as the guard says of its field.
 * A marked field isn't looked for on elements, as the guard skips it. Each finding but mark-without-field and a keyless
 * concept's names the property (`key`) and its concept (`concepts`), so a node on two concepts' sections gives two
 * findings with two ids.
 */

const F = require('../catalog/graph/_fields');

const NAME = 'field-mark-allowed';
const KEY = /^[A-Za-z][A-Za-z0-9]*$/;
const FIELD = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const PLAIN = new Set(['string', 'number', 'integer', 'boolean']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const typesOf = (t) => (Array.isArray(t) ? t.filter((x) => typeof x === 'string') : typeof t === 'string' ? [t] : []);

/** What a field's schema says it holds, when that isn't a plain value or a list of one plain type; null when it is. */
function notPlain(def) {
  const d = isObject(def) ? def : {};
  const named = typesOf(d.type).filter((t) => t !== 'null');
  if (!named.length) return 'no type its schema names';
  if (named.length > 1) return `more than one type (${named.join(', ')})`;
  const [type] = named;
  if (PLAIN.has(type)) return null;
  if (type === 'array') {
    const items = typesOf(isObject(d.items) ? d.items.type : null).filter((t) => t !== 'null');
    if (items.length === 1 && PLAIN.has(items[0])) return null;
    if (items.includes('object')) return 'a list of objects (an array of objects)';
    if (items.includes('array')) return 'a list of lists (an array of arrays)';
    return items.length ? `a list of ${items.join(' or ')}` : 'a list whose items have no type';
  }
  if (type === 'object') return 'an object';
  return `a ${type}`;
}

const of = (c) => c.uuid || c.key;
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/**
 * A mark's verdict, one definition for the guard and the check (story graph-operations-first-slice #54, ADR
 * graph-operations-first-slice/0054 Decision 6): of concept `c`'s `field`, the first of these that holds →
 * { code, … }, or { code: null, node, property, marks } when none does:
 *   unknown-field     the field isn't one of the concept's top-level fields;
 *   no-property-node  nodeOf() answers no node: the guard reads the field's property node, and the check passes the
 *                     marked node, so the check never gives it;
 *   not-plain         the field holds what no Neo4j property can, `holds` saying what;
 *   unusable-name     the concept's key or the field isn't letters and digits;
 *   property-taken    another node's mark yields the same property name, `other`.
 * marks() answers every mark; the guard reads them when first asked. Each words the verdict in its own message.
 */
async function verdictOf(c, field, { nodeOf, marks }) {
  if (typeof field !== 'string' || !hasOwn(c.fields, field)) return { code: 'unknown-field' };
  const node = await nodeOf();
  if (!node) return { code: 'no-property-node' };
  const holds = notPlain(c.fields[field]);
  if (holds) return { code: 'not-plain', holds };
  if (typeof c.oKey !== 'string' || !KEY.test(c.oKey) || !FIELD.test(field)) return { code: 'unusable-name' };
  const property = F.propertyName(c.oKey, field);
  const all = await marks();
  const other = all.find((m) => m.property === property && m.node !== node);
  if (other) return { code: 'property-taken', property, other };
  return { code: null, node, property, marks: all };
}

// ── the check (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 6) ──
const WHY = "A mark is the owner's choice, so rules repair plans nothing for it";
const WAY_ON = 'Take the mark off with graph unmark-field, which removes its copies from the elements, and run graph map-fields over the concept once its schema is as you want it.';
const WAY_ON_NO_FIELD = "graph unmark-field finds a mark through its concept's property tree, so it can take this one off only once the node hangs on a concept's section again; then graph map-fields brings the copies in line. The mark yields no property meanwhile, so it changes no element.";
const WAY_ON_NO_KEY = "The concept's header names no key (conceptHeader.oKeys), so neither its fields nor this mark can be read through it, and the mark yields no property. Once the header has its key again, take the mark off with graph unmark-field, or bring the copies in line with graph map-fields.";

/** A check's item: a marked node alone. */
const isCheckItem = (item) => !!item && typeof item === 'object' && typeof item.mark === 'string' && item.mark && item.concept === undefined;

/** The items a check over `scope` judges: { mark } for each node the first set holds there, in the order of their keys. */
async function scan(read, scope, page) {
  const { pageClauses } = require('./index');
  const set = F.firstSetAddress();
  if (!set) return [];
  const T = F.types();
  const items = (rows) => rows.map((r) => r.key).filter((k) => typeof k === 'string' && k).map((mark) => ({ mark }));
  if (!scope || scope.kind === 'graph') {
    const { where, tail, params } = pageClauses('p.tapestryKey', page);
    return items(await read(
      `MATCH (s:TapestryNode {uuid: $set})-[:${T.TERM}]->(p:TapestryNode)
       WHERE s:Set AND ${where}
       RETURN DISTINCT p.tapestryKey AS key${tail}`,
      { set, ...params },
    ));
  }
  if (typeof scope.key !== 'string' || !scope.key) return [];
  if (scope.kind === 'concept') {
    const rows = await read(
      `MATCH (h:TapestryNode {tapestryKey: $key})<-[:${T.PRIMARY}]-(:Property)<-[:${T.MEMBER}*0..]-(p:TapestryNode)<-[:${T.TERM}]-(s:TapestryNode {uuid: $set})
       WHERE (h:ConceptHeader OR h:ListHeader) AND s:Set
       RETURN DISTINCT p.tapestryKey AS key`,
      { key: scope.key, set },
    );
    return items([...rows].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)));
  }
  return items(await read(
    `MATCH (s:TapestryNode {uuid: $set})-[:${T.TERM}]->(p:TapestryNode {tapestryKey: $key})
     WHERE s:Set
     RETURN DISTINCT p.tapestryKey AS key`,
    { set, key: scope.key },
  ));
}

/**
 * A check's items judged → the findings: each mark given its guard's verdict (verdictOf), in memory, from one read of
 * every mark. A mark on a concept whose header names no key gets the guard's verdict too, unknown-field; two such
 * findings of one node give one, naming both concepts, as they have no property name to tell their ids apart.
 */
async function checked(items, read) {
  const K = require('../catalog/graph/_concepts');
  const concepts = new Map();
  const marks = await F.marksOf(read, { concepts, keyless: true });
  const byNode = new Map();
  for (const m of marks) {
    if (!byNode.has(m.node)) byNode.set(m.node, []);
    byNode.get(m.node).push(m);
  }
  const ta = K.assistant();
  const conceptOf = (c) => {
    const author = typeof c.uuid === 'string' ? c.uuid.split(':')[1] || null : null;
    return { tapestryKey: c.key, name: c.name || null, address: c.uuid || null, own: !!ta && author === ta, firmware: K.isFirmware(c.uuid) };
  };
  const words = {
    'unknown-field': (c, field) => {
      const names = Object.keys(c.fields);
      const why = !c.oKey ? 'its header names no key, so no field of it can be read from its schema' : names.length ? `they are ${names.join(', ')}` : `its schema has none under ${c.oKey}`;
      return `${field} is marked on ${of(c)}, and isn't one of its top-level fields${c.oKey ? ' any more' : ''}: ${why}`;
    },
    'not-plain': (c, field, v) => `${field} is marked on ${of(c)}, and its schema now says it holds ${v.holds}: a Neo4j property holds only a string, a number, an integer or a boolean, or a list of one of them`,
    'unusable-name': (c, field, v, m) => `${field} is marked on ${of(c)}, whose key, ${c.oKey}, isn't letters and digits, so its property ${m.property} can't be written in Cypher without quotes`,
    'property-taken': (c, field, v) => `${v.property} is yielded by this mark of ${of(c)}'s ${field} and by the mark of ${v.other.uuid || v.other.concept}'s ${v.other.field} (node ${v.other.node}): a property name has one mark across the graph`,
  };
  const all = async () => marks;
  const out = [];
  for (const item of items) {
    const found = byNode.get(item.mark) || [];
    if (!found.length) {
      out.push({
        item,
        code: 'mark-without-field',
        // No closing full stop, as rule 11's: rules repair goes on after a finding's message.
        message: `The node ${item.mark} is an element of the set of neo4j properties that are also fields, but it hangs on no concept's section, so the mark yields no property`,
        fix: null,
        choice: { why: WHY, wayOn: WAY_ON_NO_FIELD },
      });
      continue;
    }
    let keyless = null;
    for (const m of found) {
      const c = concepts.get(m.concept);
      const v = await verdictOf(c, m.field, { nodeOf: async () => m.node, marks: all });
      if (!words[v.code]) continue;
      if (!c.oKey) {
        if (keyless) { keyless.concepts.push(conceptOf(c)); continue; }
        keyless = { item, code: v.code, message: words[v.code](c, m.field, v, m), key: null, concepts: [conceptOf(c)], fix: null, choice: { why: WHY, wayOn: WAY_ON_NO_KEY } };
        out.push(keyless);
        continue;
      }
      out.push({ item, code: v.code, message: words[v.code](c, m.field, v, m), key: m.property, concepts: [conceptOf(c)], fix: null, choice: { why: WHY, wayOn: WAY_ON } });
    }
  }
  return out;
}

module.exports = {
  name: NAME,
  summary: "A field marked to be carried on its elements' Neo4j nodes is a plain top-level field of a concept, with a property node in its property tree, and a property name no other mark yields and nothing else wrote.",
  refuses: true,
  refusals: [
    F.NOT_INSTALLED,
    F.UNKNOWN_CONCEPT,
    F.UNKNOWN_FIELD,
    { code: 'no-property-node', status: 409, when: "The field has no property node under its concept's section node in the concept's property tree, or the concept has no primary property: give the concept's fields their nodes first with graph set-schema or another property write, which sign nothing, or POST /api/normalize/generate-property-tree, which signs" },
    { code: 'not-plain', status: 409, when: 'The field holds an object, a list of objects or a list of lists, which no Neo4j property can hold' },
    { code: 'unusable-name', status: 409, when: "The concept's key isn't letters and digits, so <key>_<field> can't be written unquoted in Cypher" },
    { code: 'property-taken', status: 409, when: 'Another mark already yields the same property name: another concept with the same key marked a field of the same name' },
    { code: 'property-in-use', status: 409, when: "A current element of the concept already carries the property name, though the field isn't marked: something else wrote it" },
  ],

  scan,
  subjectOf: (item) => ({ kind: 'node', key: item.mark }),

  async violations(items, read) {
    const out = [];
    const checks = (items || []).filter(isCheckItem);
    if (checks.length) out.push(...await checked(checks, read));
    const list = (items || []).filter((item) => item && !isCheckItem(item));
    if (!list.length) return out;
    if (!(await F.firstSetOf(read))) {
      for (const item of list) out.push({ item, code: 'not-installed', message: F.say.notInstalled() });
      return out;
    }
    const concepts = new Map();
    const elements = new Map();
    let marks = null;
    const allMarks = async () => { if (!marks) marks = await F.marksOf(read, {}); return marks; };
    for (const item of list) {
      const { concept: key, field } = item;
      if (!concepts.has(key)) concepts.set(key, await F.conceptOf(read, key));
      const c = concepts.get(key);
      if (!c) { out.push({ item, code: 'unknown-concept', message: F.say.unknownConcept(key) }); continue; }
      const v = await verdictOf(c, field, { nodeOf: () => F.propertyNodeOf(read, c, field), marks: allMarks });
      if (v.code === 'unknown-field') {
        out.push({ item, code: 'unknown-field', message: F.say.unknownField(c, field) });
        continue;
      }
      if (v.code === 'no-property-node') {
        out.push({
          item,
          code: 'no-property-node',
          message: `${field} has no property node in ${of(c)}'s property tree${c.wrapped || !c.oKey ? '' : `, under its ${c.oKey} section`}, so there is nothing to mark (a node made by create-property, off the schema node, doesn't count: it can be shared between concepts). Give the concept's fields their property nodes first: graph set-schema, given the concept's schema, or any other property write (graph add-property, update-property or remove-property) brings its property tree in line with its schema, signing nothing; POST /api/normalize/generate-property-tree does it too, but signs the property nodes it makes with the assistant's key. Then mark the field.`,
        });
        continue;
      }
      if (v.code === 'not-plain') {
        out.push({ item, code: 'not-plain', message: `${field} holds ${v.holds}, and a Neo4j property holds only a string, a number, an integer or a boolean, or a list of one of them. Fields like it wait for nested fields (design §5, question 1).` });
        continue;
      }
      if (v.code === 'unusable-name') {
        out.push({ item, code: 'unusable-name', message: `${of(c)}'s key, ${c.oKey}, isn't letters and digits, so its property ${F.propertyName(c.oKey, field)} couldn't be written in Cypher without quotes. A field of it can't be marked.` });
        continue;
      }
      if (v.code === 'property-taken') {
        const { other } = v;
        out.push({ item, code: 'property-taken', message: `${v.property} is already carried for another concept with the key ${c.oKey}: ${other.uuid || other.concept} (tapestryKey ${other.concept}) marked its ${other.field}. A property name has one mark across the graph; unmark that one first to mark this.` });
        continue;
      }
      const { node, property } = v;
      if (v.marks.some((m) => m.node === node)) continue;
      if (!elements.has(c.key)) elements.set(c.key, await F.elementsOf(read, c, F.MAX_ELEMENTS + 1));
      const carrier = elements.get(c.key).find((e) => e.copies[property] !== undefined);
      if (carrier) {
        out.push({ item, code: 'property-in-use', message: `${carrier.uuid ? `${carrier.uuid} (tapestryKey ${carrier.key})` : carrier.key}, an element of ${of(c)}, already carries ${property}, though ${field} isn't marked: something else wrote it. Remove it first, or leave the field unmarked.` });
      }
    }
    return out;
  },
};
