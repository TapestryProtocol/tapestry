'use strict';
/**
 * graph check-nodes: given tapestryKeys, each that is a word checked against every JSON Schema node of every concept
 * whose class thread reaches it, in its word page's order, with its row as graph list-nodes gives it (story
 * tapestry-explorer-validation #1; ADR tapestry-explorer-validation/0001 Decision 2). The Explorer's Nodes tab reads it
 * for its marks, up to 100 keys a request. A read: it opens no write transaction, writes nothing, and writes nothing to
 * the store.
 *
 * A key is a word by list-nodes' tests (_nodeRows.js's KIND and _walk.js's conceptsOf), and its row is list-nodes' row
 * (_nodeRows.js's wordRows). Each check is graph check-node's (_check.js's checkOf, by the owner's D59), with
 * check-node's no-document for a relationship record that holds no JSON document, so a mark on the Nodes tab is the
 * mark the word's own page gives. The checks come in the order the word page's card lists its validation nodes, as
 * graph list-validation-nodes orders them: by concept in B11's order, then by schema name and tapestryKey.
 *
 * One call sends six statements at most, however many keys it is given:
 *   1. each key's node: its facts (R.nodeColumns), its labels, its tapestryJsonUpdatedAt, its kind (the first four),
 *      its description tags and whether it holds a json tag, starting from the keys through UNWIND;
 *   2. the concepts of each node of none of the first four kinds (conceptsOf): a word is one some concept reaches;
 *   3. the headers of every concept of the words and of each header word with no description tag (headersByKey): the
 *      concepts' keys and addresses, and those words' descriptions;
 *   4. and 5. the placement graph (placementGraph's two), only when some word has two concepts or more;
 *   6. the JSON Schema nodes of the words' concepts (_word.js's schemaNodesOf).
 * Each runs only when it has work. From the owner's point of view, reads.js's resolvePov reads once more, whether
 * scores exist; the Explorer reads from everyone's. The point of view decides nothing here: concepts, JSON Schema nodes
 * and the store are structure.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { conceptsOf, isReachedWord } = require('./_walk');
const { headersByKey } = require('./_concepts');
// The JSON Schema nodes of given concepts, the order by name, the store's entry and what makes a relationship record
// (ADR tapestry-explorer-read/0005 Decision 1; ADR tapestry-explorer-read/0006 Decision 3).
const { schemaNodesOf, nameOrder, storedJsonOf, isRelationshipRecord } = require('./_word');
// The check graph check-node gives, the build date and the check's schema (ADR tapestry-explorer-read/0007 Decision 1).
const { checkOf, builtAtOf, CHECK } = require('./_check');
// The kind test, the descriptions, the placement graph and list-nodes' row, shared with graph list-nodes (Decision 5).
const { KINDS, ROW, KIND, tagDescriptions, headerKeysWithout, addHeaderDescriptions, placementFor, wordRows } = require('./_nodeRows');

/** How many keys one call checks at most: the address stays under about 4 KB, as graph check-elements'. */
const MAX_NODES = 100;

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';

/** Statement 1: each keyed node's facts, kind, description tags and json tag, from the keys asked. */
const FACTS = `UNWIND $keys AS k
     MATCH (n:TapestryNode {tapestryKey: k})
     OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type = 'description'
     WITH n, collect(t.value) AS descriptions
     RETURN ${R.nodeColumns('n')}, labels(n) AS labels, n.tapestryJsonUpdatedAt AS builtAt,
       ${KIND} AS kind,
       EXISTS { MATCH (n)-[:HAS_TAG]->(:NostrEventTag {type: 'json'}) } AS jsonTag, descriptions`;

const ENTRY = {
  type: 'object',
  required: ['node', 'word', 'row', 'built', 'builtAt', 'json', 'checks'],
  description: 'One key asked: whether it is a word, and for a word its row and what graph check-node says of it',
  properties: {
    node: { type: 'string', description: 'The tapestryKey asked' },
    word: { type: 'boolean', description: "Whether the node is a word, as graph list-nodes tells one; false for a key that names no node, a tag node, a change entry, a person node, a placeholder, or a node no concept's class thread reaches" },
    row: { ...ROW, nullable: true, description: 'For a word, the row graph list-nodes gives it, field for field; null for a key that is no word' },
    built: { type: 'boolean', description: 'Whether the node carries tapestryJsonUpdatedAt; false for a key that is no word' },
    builtAt: { type: 'string', nullable: true, description: 'That value as an ISO 8601 date; null when it is no positive number, and for a key that is no word' },
    json: { type: 'string', nullable: true, enum: ['held', 'missing', 'unreadable', null], description: 'What the store holds for the node: held, missing (no entry, or one with no data), or unreadable; null for a key that is no word' },
    checks: { type: 'array', items: CHECK, description: "One for each JSON Schema node of each of its concepts, as graph check-node gives it, in the order of graph list-validation-nodes' validationNodes; empty for a key that is no word" },
  },
};

module.exports = {
  group: 'graph',
  name: 'check-nodes',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Up to 100 nodes (`entries`), each word among them with its row as `graph list-nodes` gives it and its checks against every JSON Schema node of its concepts, with the Tapestry JSON the Tapestry LMDB holds for it',
  description: [
    "Check the nodes `nodes` names (1 to 100 tapestryKeys, one value each). A node is a word when `graph list-nodes` would give it the kind word: it is none of a tag node, a change entry, a person node or a placeholder (rules check-brain's R1 test), and some concept's class thread reaches it. Each word is checked against each JSON Schema node of each of its concepts, those `graph list-validation-nodes` lists: the Tapestry JSON the Tapestry LMDB holds under its tapestryKey, whole and strictly, with nothing set aside, as `graph check-node` checks it. A key that names no node, or a node that is no word, is not checked.",
    "`entries` holds one entry for each key asked, in the order first asked, each key once, as { node, word, row, built, builtAt, json, checks }. For a word, `row` is the row `graph list-nodes` gives it, field for field, its `concepts` most specific first; `built`, `builtAt` and `json` are `graph check-node`'s; and `checks` holds each of its checks, as `graph check-node` gives it, in the order the word page's card lists its validation nodes: by concept, most specific first, then by schema name and tapestryKey, as `graph list-validation-nodes` orders them. An entry that is no word has `word` false, `row`, `builtAt` and `json` null, `built` false and no checks.",
    "Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. One call sends at most six statements to Neo4j whatever the number of keys, and one more from the owner's point of view. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    nodes: {
      schema: { type: 'array', items: { type: 'string', pattern: KEY_PATTERN }, minItems: 1, maxItems: MAX_NODES },
      required: true,
      description: `The tapestryKeys of the nodes to check, 1 to ${MAX_NODES}, one value for each (nodes=<key>&nodes=<key>, or --nodes <key> --nodes <key>)`,
    },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The point of view, and an entry for each key asked (`entries`)',
    schema: {
      type: 'object',
      required: ['pov', 'entries'],
      properties: {
        pov: R.POV,
        entries: { type: 'array', items: ENTRY, description: 'One for each key asked, in the order first asked, each key once' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const keys = [...new Set(inputs.nodes)];

    const facts = new Map();
    for (const r of await read(FACTS, { keys })) if (typeof r.tapestryKey === 'string' && !facts.has(r.tapestryKey)) facts.set(r.tapestryKey, r);
    const open = keys.filter((k) => facts.has(k) && !KINDS.includes(facts.get(k).kind));
    const reached = await conceptsOf(read, open);
    const words = open.filter((k) => isReachedWord(reached, k));
    const wordFacts = words.map((k) => facts.get(k));

    // The descriptions: the tags statement 1 read, then the headers' for the header words with none.
    const described = tagDescriptions(wordFacts.flatMap((f) => (Array.isArray(f.descriptions) ? f.descriptions : []).map((value) => ({ key: f.tapestryKey, value }))));
    const wanted = headerKeysWithout(wordFacts, described);
    const conceptKeys = [...new Set(words.flatMap((k) => reached.get(k).map((c) => c.tapestryKey)))];
    const headers = await headersByKey(read, [...new Set([...conceptKeys, ...wanted])]);
    addHeaderDescriptions(described, headers.filter((h) => wanted.includes(h.key)));
    const header = new Map(headers.map((h) => [h.key, h]));

    const rows = wordRows(wordFacts, reached, await placementFor(read, reached), described, pov);
    const schemaNodes = await schemaNodesOf(read, conceptKeys.filter(keyed));

    const entryOf = (k) => {
      if (!rows.has(k)) return { node: k, word: false, row: null, built: false, builtAt: null, json: null, checks: [] };
      const row = rows.get(k);
      const raw = facts.get(k).builtAt;
      const built = raw !== null && raw !== undefined;
      const stored = storedJsonOf(k);
      // Each concept as check-node reads it: its name, its header's key and address (ADR tapestry-explorer-read/0005).
      const concepts = new Map(reached.get(k).filter((c) => keyed(c.tapestryKey)).map((c) => {
        const h = header.get(c.tapestryKey);
        return [c.tapestryKey, { tapestryKey: c.tapestryKey, name: c.name, key: (h && text(h.oKey)) || null, uuid: (h && text(h.uuid)) || null }];
      }));
      const noDocument = !!stored.missing && facts.get(k).jsonTag !== true && isRelationshipRecord([...concepts.values()]);
      // The card's order: each concept's place in the row's concepts (B11's order), then by name (nameOrder).
      const at = new Map(row.concepts.map((c, i) => [c.tapestryKey, i]));
      const checks = schemaNodes
        .filter((s) => concepts.has(s.concept))
        .sort((a, b) => at.get(a.concept) - at.get(b.concept) || nameOrder(a, b))
        .map((s) => checkOf(s, concepts.get(s.concept), stored, { noDocument }));
      return {
        node: k,
        word: true,
        row,
        built,
        builtAt: built ? builtAtOf(raw) : null,
        json: stored.json ? 'held' : stored.missing ? 'missing' : 'unreadable',
        checks,
      };
    };
    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      entries: keys.map(entryOf),
    };
  },
};
