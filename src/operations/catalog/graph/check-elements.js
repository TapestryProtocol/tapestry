'use strict';
/**
 * graph check-elements: given tapestryKeys checked against one concept's JSON Schema nodes, with the Tapestry JSON the
 * Tapestry LMDB holds for each, each key with the checks RS7's second form reads (catalog §1; story
 * tapestry-explorer-read #7; ADR tapestry-explorer-read/0007 Decision 2, as its Amendment 1 corrects it). The Explorer's
 * Elements table reads it for its marks, up to 100 keys a request. A read: it opens no write transaction, writes
 * nothing, and writes nothing to the store.
 *
 * Each check is graph check-node's (_check.js's checkOf, by the owner's D59), so a mark in the table is the mark the
 * word's own page gives for this concept. One call sends six statements at most, each starting from keyed nodes,
 * however many keys it is given:
 *   1. the concept (_conceptParts.js's conceptNode): refused unknown-node or not-a-concept;
 *   2. each key's concepts (_walk.js's conceptsOf): a key is an element when the concept is among them;
 *   3. each element's tapestryJsonUpdatedAt;
 *   4. the headers of the concept and of every concept of the elements, for their keys (_concepts.js's headersByKey);
 *   5. the concept's JSON Schema nodes (_word.js's schemaNodesOf);
 *   6. only when an element's own checks hold a contains finding at word.wordTypes with a `wants`: the JSON Schema
 *      nodes of each other concept of that element whose key is one of its wants, each of which checks it too. The
 *      word page's reasonsOf reads those checks for RS7's second form, so the entry gives it the same facts.
 * Statements 3 and 4 run only when some key is an element. From the owner's point of view, reads.js's resolvePov reads
 * once more, whether scores exist; the Explorer reads from everyone's. The point of view decides nothing here:
 * concepts, JSON Schema nodes and the store are structure.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { conceptsOf } = require('./_walk');
const { headersByKey } = require('./_concepts');
// The concept's refusals, in graph list-elements' words, and the order by name (ADR tapestry-explorer-read/0003).
const { conceptNode, nameOrder, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');
// The JSON Schema nodes of given concepts, the order of the checks, and the store's entry (ADR tapestry-explorer-read/0005
// Decision 1; ADR tapestry-explorer-read/0006 Decision 3).
const { schemaNodesOf, schemaOrder, storedJsonOf } = require('./_word');
// The check graph check-node gives, the build date and the check's schema (ADR 0007 Decision 1).
const { checkOf, builtAtOf, CHECK } = require('./_check');

/** How many keys one call checks at most: the address stays under about 4 KB (Decision 2, The bound). */
const MAX_NODES = 100;
/** Where a word's Tapestry JSON lists its word types, as a finding's path names it. */
const WORD_TYPES = 'word.wordTypes';

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';

/** Statement 3: each keyed node's build date as stored, no change entry. */
const builtStatement = () => `MATCH (n:TapestryNode)
     WHERE n.tapestryKey IN $keys AND NOT n:GraphChange
     RETURN n.tapestryKey AS key, n.tapestryJsonUpdatedAt AS builtAt`;

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};

const ENTRY = {
  type: 'object',
  required: ['node', 'element', 'built', 'builtAt', 'json', 'checks'],
  description: 'One key asked: whether it is an element of the concept, and for an element what graph check-node says of it',
  properties: {
    node: { type: 'string', description: 'The tapestryKey asked' },
    element: { type: 'boolean', description: "Whether the concept's class thread reaches the node; false for a key that names no node, a change entry, or a node outside the concept" },
    built: { type: 'boolean', description: 'Whether the node carries tapestryJsonUpdatedAt; false for a key that is no element' },
    builtAt: { type: 'string', nullable: true, description: 'That value as an ISO 8601 date; null when it is no positive number, and for a key that is no element' },
    json: { type: 'string', nullable: true, enum: ['held', 'missing', 'unreadable', null], description: 'What the store holds for the node: held, missing (no entry, or one with no data), or unreadable; null for a key that is no element' },
    checks: { type: 'array', items: CHECK, description: "One for each JSON Schema node of the concept, then one for each JSON Schema node of each other concept of the node whose key a contains finding at word.wordTypes wants, as graph check-node gives them, in its order; empty for a key that is no element" },
  },
};

module.exports = {
  group: 'graph',
  name: 'check-elements',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Up to 100 nodes checked against a concept's JSON Schema nodes, with the Tapestry JSON the Tapestry LMDB holds for each",
  description: [
    "Check the nodes `nodes` names (1 to 100 tapestryKeys, one value each) against each JSON Schema node of the concept `concept` (a concept header's tapestryKey): for each, the Tapestry JSON the Tapestry LMDB holds under its tapestryKey, whole and strictly, with nothing set aside, as `graph check-node` checks it. A key is an element when the concept's class thread reaches it; a key that names no node, a change entry, or a node outside the concept is no element, and is not checked.",
    "`schemas` lists the concept's JSON Schema nodes, each as { tapestryKey, name }, by name. `elements` holds one entry for each key asked, in the order first asked, each key once, as { node, element, built, builtAt, json, checks }. For an element, `built`, `builtAt` and `json` are `graph check-node`'s, and `checks` holds its check against each JSON Schema node of the concept; when one of those checks fails with a contains finding at word.wordTypes whose `wants` is the key of another concept of the node, `checks` also holds its checks against each JSON Schema node of that concept, which the word page reads for its reason. Each check is `graph check-node`'s, in its order. An entry that is no element has `built` false, `builtAt` and `json` null, and no checks.",
    "Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: check the nodes against each of its JSON Schema nodes" },
    nodes: {
      schema: { type: 'array', items: { type: 'string', pattern: KEY_PATTERN }, minItems: 1, maxItems: MAX_NODES },
      required: true,
      description: `The tapestryKeys of the nodes to check, 1 to ${MAX_NODES}, one value for each (nodes=<key>&nodes=<key>, or --nodes <key> --nodes <key>)`,
    },
    pov: R.POV_INPUT,
  },
  result: {
    description: "The concept, the point of view, the concept's JSON Schema nodes, and an entry for each key asked",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'schemas', 'elements'],
      properties: {
        concept: { type: 'string', description: 'The concept header asked' },
        pov: R.POV,
        schemas: {
          type: 'array',
          description: "The concept's JSON Schema nodes: each keyed node labelled JSONSchema that points to its header through IS_THE_JSON_SCHEMA_FOR, by name",
          items: { type: 'object', required: ['tapestryKey', 'name'], properties: { ...REF } },
        },
        elements: { type: 'array', items: ENTRY, description: 'One for each key asked, in the order first asked, each key once' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV],

  async run(inputs) {
    const concept = inputs.concept;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    await conceptNode(read, concept);

    const keys = [...new Set(inputs.nodes)];
    const reached = await conceptsOf(read, keys);
    const conceptsOfKey = (k) => (reached.get(k) || []).filter((c) => keyed(c.tapestryKey));
    const elements = keys.filter((k) => conceptsOfKey(k).some((c) => c.tapestryKey === concept));

    const builtAt = new Map();
    const oKeys = new Map();
    if (elements.length) {
      for (const r of await read(builtStatement(), { keys: elements })) if (!builtAt.has(r.key)) builtAt.set(r.key, r.builtAt);
      const heads = [...new Set([concept, ...elements.flatMap((k) => conceptsOfKey(k).map((c) => c.tapestryKey))])];
      for (const h of await headersByKey(read, heads)) if (text(h.oKey)) oKeys.set(h.key, h.oKey);
    }
    const own = await schemaNodesOf(read, [concept]);

    const stored = new Map(elements.map((k) => [k, storedJsonOf(k)]));
    const refOf = (c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: oKeys.get(c.tapestryKey) || null });
    const checksOf = (k, nodes, c) => nodes.map((s) => checkOf(s, refOf(c), stored.get(k)));
    const ownChecks = new Map(elements.map((k) => [k, checksOf(k, own, conceptsOfKey(k).find((c) => c.tapestryKey === concept))]));

    // Statement 6: each element's other concepts whose key a contains finding at word.wordTypes wants.
    const wanted = new Map();
    for (const k of elements) {
      const wants = new Set(ownChecks.get(k).flatMap((c) => c.findings)
        .filter((f) => f.keyword === 'contains' && f.path === WORD_TYPES && typeof f.wants === 'string').map((f) => f.wants));
      const others = conceptsOfKey(k).filter((c) => c.tapestryKey !== concept && wants.has(oKeys.get(c.tapestryKey)));
      if (others.length) wanted.set(k, others);
    }
    const theirs = wanted.size ? await schemaNodesOf(read, [...new Set([...wanted.values()].flat().map((c) => c.tapestryKey))]) : [];

    const entryOf = (k) => {
      if (!stored.has(k)) return { node: k, element: false, built: false, builtAt: null, json: null, checks: [] };
      const s = stored.get(k);
      const raw = builtAt.get(k);
      const built = raw !== null && raw !== undefined;
      const more = (wanted.get(k) || []).flatMap((c) => checksOf(k, theirs.filter((n) => n.concept === c.tapestryKey), c));
      return {
        node: k,
        element: true,
        built,
        builtAt: built ? builtAtOf(raw) : null,
        json: s.json ? 'held' : s.missing ? 'missing' : 'unreadable',
        checks: [...ownChecks.get(k), ...more].sort(schemaOrder),
      };
    };
    return {
      concept,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      schemas: own.map((s) => ({ tapestryKey: s.tapestryKey, name: s.name })).sort(nameOrder),
      elements: keys.map(entryOf),
    };
  },
};
