'use strict';
/**
 * graph list-elements — the elements of a concept or a set, through its class thread, from a point of view (catalog §1;
 * story graph-operations-first-slice #11; ADR graph-operations-first-slice/0011 Decision 2). A read: it opens no write
 * transaction and writes nothing. Its paging, its point of view and the shape of each element are the read conventions
 * of src/operations/reads.js (Decision 1), which every later read follows.
 *
 * A concept's elements are every node its class thread reaches: from its header through IS_THE_CONCEPT_FOR to its
 * superset, through IS_A_SUPERSET_OF to the sets below, and through HAS_ELEMENT to the elements, each once however many
 * paths reach it. A set's are its own and those of the sets below it. `direct` keeps only those directly under the
 * superset or the set. An implicit member (a node that only names the concept in a z tag) is listed once it is wired.
 *
 * With `sets`, each element of the page carries the sets of the listed walk that hold it directly, read in one more
 * statement over the page's keys, walking back up to the listed concept or set (ADR tapestry-explorer-read/0003
 * Decision 2). The walk, the count, the order and the paging stay _walk.js's.
 *
 * With `sets`, each set also says what always stops a take-out from it (`removeRefused`) and a move out of it
 * (`moveRefused`), and a concept's listing what stops every add to it (`addRefused`): each the operation's own first
 * refusal, in its order, from _locks.js's bulk reads, whose number doesn't depend on the page (story
 * concept-sets-workspace #2, ADR concept-sets-workspace/0002 Decisions 1–9 and Amendment 1). They read no point of view.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { KEY_PATTERN } = require('./_nodes');
// The walk and its two statements, shared with graph list-misfits and graph describe-concept (ADR dlist-watchlist/0003
// Decision 2; ADR graph-operations-first-slice/0065 Decision 4), and the order of an element's sets, shared with the
// reads of one word (ADR tapestry-explorer-read/0005 Decision 1).
const { types, countElements, pageOf, setsByElement } = require('./_walk');
const { kindsOf } = require('./_nodeRows');
// What always stops a take-out, a move or an add: the operations' own checks, in their order (ADR
// concept-sets-workspace/0002 Decision 7).
const L = require('./_locks');

const READ = 'graph list-elements';
/** A key a page may end at: a node's, or a value node's, which is the value itself (ADR node-reduction-verdict/0002 Decision 7). */
const isKey = (x) => typeof x === 'string' && x !== '';

/**
 * The sets statement: for each element keyed in $keys, each node of the listed walk that holds it directly through the
 * class thread's termination, once, and whether that node is the listed concept's superset or the listed set. Its
 * parameters are $keys and $key. Nothing comes from input.
 */
function setsOf(T, fromConcept) {
  return fromConcept
    ? `MATCH (e:TapestryNode)
       WHERE e.tapestryKey IN $keys
       MATCH (e)<-[:${T.TERM}]-(s)<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h:TapestryNode {tapestryKey: $key})
       WHERE h:ConceptHeader OR h:ListHeader
       WITH DISTINCT e, s, h
       RETURN e.tapestryKey AS element, elementId(s) AS id, s.tapestryKey AS tapestryKey, coalesce(s.tapestryValue, s.name) AS name,
              EXISTS { MATCH (h)-[:${T.INIT}]->(s) } AS listed`
    : `MATCH (e:TapestryNode)
       WHERE e.tapestryKey IN $keys
       MATCH (e)<-[:${T.TERM}]-(s)<-[:${T.PROP}*0..]-(top:TapestryNode {tapestryKey: $key})
       WHERE (top:Set OR top:Superset) AND top.uuid IS NOT NULL
       WITH DISTINCT e, s, top
       RETURN e.tapestryKey AS element, elementId(s) AS id, s.tapestryKey AS tapestryKey, coalesce(s.tapestryValue, s.name) AS name,
              elementId(s) = elementId(top) AS listed`;
}

// ADR concept-sets-workspace/0002 Decision 1 (and Amendment 1, item 2): each in its operation's order.
const REMOVE_REFUSED = ['tag-node', 'made-elsewhere', 'reserved-key', 'not-a-set', 'last-concept', 'firmware-membership', 'firmware-record', 'author-claim'];
const MOVE_REFUSED = ['tag-node', 'made-elsewhere', 'not-a-set', 'properties-set', 'firmware-membership', 'firmware-record', 'author-claim'];
const ADD_REFUSED = ['reserved-key', 'no-superset', 'made-elsewhere'];

const ELEMENT = {
  type: 'object',
  required: R.NODE.required,
  description: 'An element, answered (C3), with the sets that hold it directly when sets was asked',
  properties: {
    ...R.NODE.properties,
    kind: { type: 'string', enum: ['atom', 'tapestry-value'], description: 'Only for an element that is no word: atom for an Atom, tapestry-value for a value an Atom points to, whose tapestryKey is the value' },
    value: { type: 'string', nullable: true, description: 'With valuesFor: exactly what that property holds to name the element, its text at the property\'s format, or tapestry:<tapestryKey> when it has none; null when the element has no text there' },
    sets: {
      type: 'array',
      description: 'With sets: each set of the listed walk that holds it directly, once; the listed superset or set first, then by name',
      items: {
        type: 'object',
        required: ['tapestryKey', 'name', 'removeRefused', 'moveRefused'],
        properties: {
          tapestryKey: { type: 'string', nullable: true, description: "The set's tapestryKey; null when it has none or the placeholder {}" },
          name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
          removeRefused: { type: 'string', nullable: true, enum: [...REMOVE_REFUSED, null], description: 'What graph remove-from-concept refuses every time, taking the element out of the listed concept with this set as set: tag-node, made-elsewhere, reserved-key, not-a-set, last-concept, firmware-membership, firmware-record or author-claim; null when nothing here always stops it, or the set has no tapestryKey' },
          moveRefused: { type: 'string', nullable: true, enum: [...MOVE_REFUSED, null], description: "What graph move-element refuses every time, moving the element with this set as from into a set that keeps the element's concepts: tag-node, made-elsewhere, not-a-set, properties-set, firmware-membership, firmware-record or author-claim; null when nothing here always stops it, or the set has no tapestryKey" },
        },
      },
    },
  },
};

const CONCEPT_OR_SET = Object.freeze({ code: 'concept-or-set', status: 400, when: 'Neither concept nor set, or both: give one' });
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A concept or set that names no node of the graph (a change entry is not one); the refusal names which' });
const NOT_A_CONCEPT = Object.freeze({ code: 'not-a-concept', status: 409, when: "A concept that isn't a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in); for a set or a superset, the refusal says to pass it as set" });
const NOT_A_SET = Object.freeze({ code: 'not-a-set', status: 409, when: 'A set that is neither a set nor a superset with an address (the trust pipeline\'s card sets have none); for a concept header, the refusal says to pass it as concept, and names its superset' });
const NOT_ITS_SOURCE = Object.freeze({ code: 'not-its-source', status: 409, when: "A valuesFor that names no property taking its values from the concept listed: no ENUMERATES runs into it from that concept's superset, or a set was listed" });

/** The format of the property keyed `property`, whose values come from the concept keyed `concept`; else not-its-source. */
async function formatFor(read, E, property, concept) {
  const links = concept ? await E.linksInto(read, property) : [];
  if (!links.some((l) => l.concept === concept)) {
    throw refusal(NOT_ITS_SOURCE.code, concept ? `${property}, which valuesFor names, is no property that takes its values from the concept ${concept}: graph describe-concept gives each property's source, and graph enumerate sets one.` : 'valuesFor needs concept, the source of the property it names, not set.', { input: 'valuesFor' });
  }
  const [p] = await read("MATCH (p:TapestryNode {tapestryKey: $property})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'}) RETURN t.value AS json LIMIT 1", { property });
  return p ? E.formatOf(E.pieceOfTag(p.json)) : null;
}

module.exports = {
  group: 'graph',
  name: 'list-elements',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The elements of a concept or a set, through its class thread, from a point of view',
  description: [
    "The elements of a concept (`concept`, its header's tapestryKey): every node its class thread reaches, through its sets and the sets below them, each once. Or those of a set (`set`, a set's or a superset's tapestryKey): its own and those of the sets below it. With `direct`, only those directly under the superset or the set. A node that only names the concept in its z tag is listed once it is wired.",
    "Read from a point of view: the owner's by default. An element counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff (GrapeRank's influence, above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF). `pov=everyone` counts every author's claims. The answer says how many the point of view kept and left out, across the whole list.",
    'Each element comes as { tapestryKey, name, address, author, own }, with `kind`, atom or tapestry-value, when it is one of those and no word, up to `limit` a page in tapestryKey order. Pass the answer\'s `cursor` to get the next page; it is null on the last. A cursor works only with the inputs that gave it.',
    "With `valuesFor`, the tapestryKey of a property that takes its values from this concept (graph enumerate), each element also carries `value`: exactly what that property holds to name it, or null when the element has no text at the property's format. A property that takes its values from elsewhere is refused `not-its-source`.",
    "With `sets`, each element also carries `sets`: each set of the listed walk that holds it directly, once, as { tapestryKey, name, removeRefused, moveRefused }. For a concept, the walk's sets are its superset and every set below it; for a set, the set and every set below it. The listed concept's superset, or the listed set, comes first when it holds the element, then the rest by name from A to Z without case, then as written, then by tapestryKey. A set keyed {} or with no key answers a null tapestryKey. Sets are structure, whoever wrote them; `sets` changes no row, no order, no count and no page.",
    "With `sets`, each set also says what always stops a change to it, as the operation itself would refuse it, first refusal first. `removeRefused` is what `graph remove-from-concept` refuses taking the element out of the listed concept with this set as `set` (for a set's listing, judged for every concept reaching the set: a refusal of the concept itself only when each of them gives it): the element itself (`tag-node`, `made-elsewhere`), the concept (`reserved-key`, or `made-elsewhere` for a concept header taken out of a concept another operation makes), the set (`not-a-set`), the rule that every node keeps a concept (`last-concept`), then whose claim the membership is (`firmware-membership`, `author-claim`). `moveRefused` is what `graph move-element` refuses moving the element with this set as `from`, into any set that keeps its concepts: `tag-node`, `made-elsewhere` (a concept header never moves), `not-a-set`, `properties-set`, then `firmware-membership` or `author-claim` over the set's own links. A move into a set that would take the element out of a concept or into one can be refused for that target's sake, and neither field says so; nor do they say what depends on the call's other inputs or on the rest of the graph (`other-concept`, `different-concepts`, a target's checks, JSON that can't be read). The firmware reason follows the owner's firmware safety switch: with safety off no set says `firmware-membership`, and the next check answers. A concept's listing with `sets` also says `addRefused`: what `graph add-to-concept` refuses every add to the concept with (`reserved-key`, `no-superset`, `made-elsewhere`), or null; a set's listing doesn't. The reasons are facts of structure, the same from every point of view, and a snapshot: a write in between can change them.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "A concept header's tapestryKey: list the concept's elements" },
    set: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "A set's or a superset's tapestryKey: list its elements, and those of the sets below it" },
    direct: { schema: { type: 'boolean', default: false }, description: 'Only the elements directly under the superset or the set, not those in the sets below it' },
    sets: { schema: { type: 'boolean', default: false }, description: 'Add each element\'s sets: the sets of the listed walk that hold it directly, each saying what always stops a take-out from it (removeRefused) or a move out of it (moveRefused); a concept\'s listing also says what stops every add (addRefused)' },
    valuesFor: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "A property's tapestryKey, one that takes its values from the concept (graph enumerate): add each element's value, exactly what the property holds to name it" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'A page of the elements (`elements`), what was listed, the point of view and what it kept and left out, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['concept', 'set', 'direct', 'pov', 'kept', 'leftOut', 'elements', 'cursor'],
      properties: {
        concept: { type: 'string', nullable: true, description: 'The concept header listed, or null for a set' },
        set: { type: 'string', nullable: true, description: 'The set or superset listed, or null for a concept' },
        direct: { type: 'boolean', description: 'Whether only the direct elements were listed' },
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many elements the point of view kept, across the whole list' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many it left out, across the whole list' },
        elements: { type: 'array', items: ELEMENT, description: 'This page of the elements, in tapestryKey order' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
        addRefused: { type: 'string', nullable: true, enum: [...ADD_REFUSED, null], description: "With sets, for a concept's listing only: what graph add-to-concept refuses every add to the concept with: reserved-key, no-superset or made-elsewhere; null when nothing about the concept stops an add" },
      },
    },
  },
  refusals: [CONCEPT_OR_SET, UNKNOWN_NODE, NOT_A_CONCEPT, NOT_A_SET, R.UNKNOWN_POV, R.INVALID_CURSOR, NOT_ITS_SOURCE],

  async run(inputs) {
    const concept = inputs.concept || null;
    const set = inputs.set || null;
    const direct = inputs.direct === true;
    const withSets = inputs.sets === true;
    const limit = inputs.limit;
    if ((concept ? 1 : 0) + (set ? 1 : 0) !== 1) {
      throw refusal(CONCEPT_OR_SET.code, concept ? 'Give concept or set, not both.' : 'Give concept (a concept header\'s tapestryKey) or set (a set\'s or a superset\'s tapestryKey).');
    }
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-elements' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = withSets ? R.scopeOf([concept, set, direct, pov.name, true]) : R.scopeOf([concept, set, direct, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, isKey) : null;

    const key = concept || set;
    const input = concept ? 'concept' : 'set';
    const found = await read(
      `MATCH (n:TapestryNode {tapestryKey: $key})
       WHERE NOT n:GraphChange
       RETURN n.tapestryKey AS key, n:ConceptHeader OR n:ListHeader AS isHeader, n:Superset AS isSuperset, n:Set AS isSet,
              n.uuid IS NOT NULL AS hasAddress`,
      { key },
    );
    if (!found.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which ${input} names.`, { input });
    const node = found[0];
    // A set or a superset has an address, its uuid: the trust pipeline's card sets carry the Set label with none, and
    // no class-thread links (Amendment 2, after ADR 0028 Amendment 3).
    const setKind = node.hasAddress ? (node.isSuperset ? 'a superset' : node.isSet ? 'a set' : null) : null;
    const T = types();
    if (concept && !node.isHeader) {
      throw refusal(NOT_A_CONCEPT.code, setKind
        ? `${key} is ${setKind}, not a concept header: pass it as set to list its elements.`
        : `${key} is not a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in), so it has no elements to list.`, { input: 'concept' });
    }
    if (set && !setKind) {
      if (node.isHeader) {
        const sup = await read(
          `MATCH (h:TapestryNode {tapestryKey: $key})-[:${T.INIT}]->(s:Superset)
           RETURN s.tapestryKey AS key
           ORDER BY key
           LIMIT 1`,
          { key },
        );
        const supKey = sup.length && typeof sup[0].key === 'string' ? sup[0].key : null;
        throw refusal(NOT_A_SET.code, `${key} is a concept header, not a set: pass it as concept${supKey ? `, or pass its superset ${supKey} as set` : ''}.`, { input: 'set' });
      }
      throw refusal(NOT_A_SET.code, `${key} is neither a set nor a superset (a node labelled Set or Superset, with an address; the trust pipeline's card sets have none), so it has no elements to list.`, { input: 'set' });
    }

    const walk = { fromConcept: !!concept, direct };
    const params = { key, ...R.trustParams(pov) };
    const { seen, kept } = await countElements(read, T, walk, params);
    const rows = await read(pageOf(T, walk, limit + 1), { ...params, after });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    const elements = page.items.map((r) => R.nodeOf(r, pov.own));
    const kinds = await kindsOf(read, elements.map((e) => e.tapestryKey));
    for (const e of elements) if (kinds.has(e.tapestryKey)) e.kind = kinds.get(e.tapestryKey);
    // What the property holds to name each (ADR graph-operations-first-slice/0136 Decision 8).
    if (inputs.valuesFor) {
      const E = require('./_enumerations');
      const values = await E.elementValues(read, elements.map((e) => e.tapestryKey), await formatFor(read, E, inputs.valuesFor, concept));
      for (const e of elements) e.value = values.get(e.tapestryKey);
    }
    let addRefused;
    if (withSets && (elements.length || concept)) {
      const held = elements.length ? setsByElement(await read(setsOf(T, !!concept), { key, keys: elements.map((e) => e.tapestryKey) })) : new Map();
      // ADR concept-sets-workspace/0002 Decisions 1 and 6: every set's reasons, and the concept's add refusal, at once.
      const locks = await L.lockReasons(read, { concept, set, held });
      for (const e of elements) {
        const reasons = locks.reasons.get(e.tapestryKey) || new Map();
        e.sets = (held.get(e.tapestryKey) || []).map((s) => {
          const r = (s.tapestryKey && reasons.get(s.tapestryKey)) || { removeRefused: null, moveRefused: null };
          return { ...s, removeRefused: r.removeRefused, moveRefused: r.moveRefused };
        });
      }
      addRefused = locks.addRefused;
    }
    return {
      concept,
      set,
      direct,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      kept,
      leftOut: Math.max(0, seen - kept),
      elements,
      cursor: page.cursor,
      ...(concept && withSets ? { addRefused } : {}),
    };
  },
};
