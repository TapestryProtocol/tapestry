'use strict';
/**
 * graph check-validation: whether each of up to 100 words fits every JSON Schema of every concept it belongs to, the word's
 * JSON and the JSON Schema both from the Tapestry LMDB (story graph-health-overview #2; ADR graph-health-overview/0002
 * Decision 4). The Explorer's Node Status reads it, 100 words at a time. A read: it opens no write transaction and writes
 * nothing, the store included.
 *
 * A key is a word by graph list-nodes' tests, as in graph check-nodes, and a check is _check.js's checkOf over the stored
 * JSON Schema (_storedSchema.js). One call sends six statements at most, however many keys it is given; from the owner's
 * point of view, reads.js's resolvePov reads once more.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { conceptsOf, isReachedWord } = require('./_walk');
const { headersByKey } = require('./_concepts');
const { schemaNodesOf, storedJsonOf, isRelationshipRecord } = require('./_word');
const { storedCheckOf } = require('./_storedSchema');
const { KIND, placementFor, conceptsFor } = require('./_nodeRows');

const MAX_NODES = 100;
const CAUSES = ['no-json', 'does-not-fit', 'schema', 'unreadable-json', 'no-document', 'no-word'];
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const keyed = (k) => typeof k === 'string' && k !== '' && k !== '{}';

/** Each keyed node of none of the first four kinds, and whether it holds a json tag. */
const FACTS = `UNWIND $keys AS k
     MATCH (n:TapestryNode {tapestryKey: k})
     WITH n WHERE ${KIND} IS NULL
     RETURN n.tapestryKey AS key, EXISTS { MATCH (n)-[:HAS_TAG]->(:NostrEventTag {type: 'json'}) } AS jsonTag`;

const NOTHING = (node, causes = []) => ({ node, outcome: null, causes, concepts: [] });

/** What a word's checks add up to: a failure wins, then a check that could not be made. */
function verdictOf(node, checks) {
  const outcome = ['fails', 'unchecked', 'passes'].find((o) => checks.some((c) => c.outcome === o));
  if (!outcome) return NOTHING(node);
  if (outcome === 'passes') return { ...NOTHING(node), outcome };
  const its = checks.filter((c) => c.outcome === outcome).map((c) => ({ cause: c.cause || 'does-not-fit', concept: c.concept }));
  const named = new Map(its.filter((c) => c.cause === 'does-not-fit' || c.cause === 'schema').map((c) => [c.concept.tapestryKey, { tapestryKey: c.concept.tapestryKey, name: c.concept.name }]));
  return { node, outcome, causes: CAUSES.filter((x) => its.some((c) => c.cause === x)), concepts: [...named.values()] };
}

module.exports = {
  group: 'graph',
  name: 'check-validation',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Whether each of up to 100 words fits every JSON Schema of its concepts, the JSON and the JSON Schemas both from the Tapestry LMDB',
  description: [
    "Check the words `nodes` names (1 to 100 tapestryKeys, one value each) against each JSON Schema of each of their concepts. The word's Tapestry JSON and the JSON Schema both come from the Tapestry LMDB. `graph check-nodes` makes the same checks with the JSON Schema in the graph's json tag nodes, and gives every finding.",
    "`entries` holds one entry for each key asked, once, in the order first asked: { node, outcome, causes, concepts }. `outcome` is fails when any check fails; else unchecked when any could not be made; else passes; and null when there is nothing to check: the key is no word's, or no concept of the word has a JSON Schema.",
    "`causes` says why, for fails: `no-json`, the store holds no Tapestry JSON for the word, or `does-not-fit`; for unchecked: `schema`, a JSON Schema can't be used, `unreadable-json`, the word's Tapestry JSON can't be read, or `no-document`, a relationship record that holds no JSON document. With a null outcome it is `no-word` when no word labelled TapestryNode has the key, and empty when no concept of the word has a JSON Schema. `concepts` names the concepts whose JSON Schemas it doesn't fit, or can't be used, most specific first.",
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from. No paging. It changes nothing.",
  ].join('\n\n'),
  inputs: {
    nodes: {
      schema: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 1000 }, minItems: 1, maxItems: MAX_NODES },
      required: true,
      description: `The tapestryKeys of the words to check, 1 to ${MAX_NODES}, one value for each (nodes=<key>&nodes=<key>, or --nodes <key> --nodes <key>)`,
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
        entries: {
          type: 'array', description: 'One for each key asked, in the order first asked, each key once',
          items: {
            type: 'object', required: ['node', 'outcome', 'causes', 'concepts'],
            properties: {
              node: { type: 'string', description: 'The tapestryKey asked' },
              outcome: { type: 'string', nullable: true, enum: ['passes', 'fails', 'unchecked', null], description: 'What its checks add up to; null with nothing to check' },
              causes: { type: 'array', items: { type: 'string', enum: CAUSES }, description: 'Why it fails, or could not be checked, or that the key is no word\'s; empty otherwise' },
              concepts: {
                type: 'array', description: "The concepts whose JSON Schemas it doesn't fit, or can't be used, most specific first, each once",
                items: { type: 'object', required: ['tapestryKey', 'name'], properties: { tapestryKey: { type: 'string', description: "The concept header's tapestryKey" }, name: { type: 'string', nullable: true, description: 'Its name; null with none' } } },
              },
            },
          },
        },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const keys = [...new Set(inputs.nodes)];

    const jsonTag = new Map((await read(FACTS, { keys: keys.filter(keyed) })).map((r) => [r.key, r.jsonTag === true]));
    const reached = await conceptsOf(read, [...jsonTag.keys()]);
    const words = new Set([...jsonTag.keys()].filter((k) => isReachedWord(reached, k)));
    for (const k of [...reached.keys()]) if (!words.has(k)) reached.delete(k);
    const ordered = conceptsFor(reached, await placementFor(read, reached));
    const conceptKeys = [...new Set([...words].flatMap((k) => reached.get(k).map((c) => c.tapestryKey)))].filter(keyed);
    const header = new Map((await headersByKey(read, conceptKeys)).map((h) => [h.key, h]));
    const schemas = new Map();
    for (const s of await schemaNodesOf(read, conceptKeys)) schemas.set(s.concept, [...(schemas.get(s.concept) || []), s]);

    const held = new Map();
    const storedOf = (k) => { if (!held.has(k)) held.set(k, storedJsonOf(k)); return held.get(k); };
    const entryOf = (k) => {
      if (!words.has(k)) return NOTHING(k, ['no-word']);
      const concepts = ordered(k).map((c) => {
        const h = header.get(c.tapestryKey);
        return { ...c, key: (h && text(h.oKey)) || null, uuid: (h && text(h.uuid)) || null };
      });
      const stored = storedJsonOf(k);
      const noDocument = !!stored.missing && !jsonTag.get(k) && isRelationshipRecord(concepts);
      return verdictOf(k, concepts.flatMap((c) => (schemas.get(c.tapestryKey) || []).map((s) => storedCheckOf(s, c, stored, storedOf(s.tapestryKey), { noDocument }))));
    };
    return { pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored }, entries: keys.map(entryOf) };
  },
};
