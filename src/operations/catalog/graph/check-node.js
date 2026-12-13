'use strict';
/**
 * graph check-node: one node checked against each JSON Schema node of its concepts, with the Tapestry JSON the Tapestry
 * LMDB holds for it, whole and strictly, nothing set aside (catalog §1; story tapestry-explorer-read #5; ADR
 * tapestry-explorer-read/0005 Decision 3; the owner's D59). The Explorer's word page reads it for its marks. A read: it
 * opens no write transaction, writes nothing, and writes nothing to the store.
 *
 * Each check follows the first of D59's rules that holds:
 *   1. the JSON Schema can't be used (_schemas.js's readSchema of its json tag, then its compile): unchecked, cause schema;
 *   2. the store holds no Tapestry JSON for the node: fails, cause no-json;
 *   3. the store's entry isn't an object, or the store can't decode it: unchecked, cause unreadable-json;
 *   4. otherwise passes, or fails with a finding for each of ajv's errors.
 * The schema is read as rule 4 and the derive step read it; the check is _schemas.js's validatorOf with detail, and
 * every part of the JSON is judged: word's list of word types, graphContext and the install record's sections too.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
// The walk up from a node, its refusal of a node no node has, the order of its checks, and the store's entry (ADR 0005
// Decision 1; ADR tapestry-explorer-read/0006 Decision 3).
const { wordOf, schemaOrder, storedJsonOf, isRelationshipRecord, UNKNOWN_NODE } = require('./_word');
// The check, the build date and the answer's schemas, which graph check-elements shares (ADR 0007 Decision 1).
const { checkOf, findingOf, builtAtOf, CHECK } = require('./_check');

module.exports = {
  group: 'graph',
  name: 'check-node',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A node checked against each JSON Schema node of its concepts, with the Tapestry JSON the Tapestry LMDB holds for it",
  description: [
    "Check a node (`node`, its tapestryKey) against each JSON Schema node of its concepts, those `graph list-validation-nodes` lists: the Tapestry JSON the Tapestry LMDB holds under its tapestryKey, whole and strictly, with nothing set aside, not word's list of word types, not graphContext, not the install record's cameFrom or installed. It reads no other place.",
    "Each check follows the first rule that holds: the JSON Schema can't be used (its json tag can't be read as the derive step reads it, or it doesn't compile): `unchecked`, cause `schema`, with the `problem` in words; the store holds no Tapestry JSON for the node: `fails`, cause `no-json`; what the store holds isn't an object, or can't be decoded: `unchecked`, cause `unreadable-json`; otherwise `passes`, or `fails` with a finding for each of ajv's errors, in its order, as { keyword, path, schemaPath, params, words }, with `holds` for const, enum and contains, and `wants` for contains.",
    "`built` says whether the node carries tapestryJsonUpdatedAt, and `builtAt` gives it as an ISO 8601 date: a number above 10^12 read as milliseconds, any other positive number as seconds, null for anything else. `json` is `held`, `missing` (no entry, or one with no data) or `unreadable`. `checks` holds each check, as { schema, concept, outcome, cause, problem, findings }, by concept name, then schema name, then the schema's tapestryKey.",
    "Read from a point of view, the owner's by default or `pov=everyone`: the point of view decides nothing here, and the answer says which it read from. No paging. Changes nothing, the store included.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A node's tapestryKey: check it against each JSON Schema node of its concepts" },
    pov: R.POV_INPUT,
  },
  result: {
    description: 'The node, the point of view, whether its Tapestry JSON was built and is held, and each check',
    schema: {
      type: 'object',
      required: ['node', 'pov', 'built', 'builtAt', 'json', 'checks'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        pov: R.POV,
        built: { type: 'boolean', description: 'Whether the node carries tapestryJsonUpdatedAt' },
        builtAt: { type: 'string', nullable: true, description: 'That value as an ISO 8601 date; null when it is no positive number' },
        json: { type: 'string', enum: ['held', 'missing', 'unreadable'], description: "What the store holds for the node: held, missing (no entry, or one with no data), or unreadable (data that isn't an object, or an entry the store can't decode)" },
        checks: { type: 'array', items: CHECK, description: 'One for each JSON Schema node of its concepts: by concept name, then schema name, then tapestryKey' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, R.UNKNOWN_POV],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const word = await wordOf(read, key, { keys: true, schemas: true, json: true });
    const concepts = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
    const built = word.node.builtAt !== null && word.node.builtAt !== undefined;
    const stored = storedJsonOf(key);
    let noDocument = false;
    if (stored.missing && isRelationshipRecord(word.concepts)) {
      const tagRows = await read(
        `MATCH (n:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
         RETURN t.tapestryKey AS k LIMIT 1`,
        { key },
      );
      noDocument = tagRows.length === 0;
    }
    return {
      node: key,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      built,
      builtAt: built ? builtAtOf(word.node.builtAt) : null,
      json: stored.json ? 'held' : stored.missing ? 'missing' : 'unreadable',
      checks: word.schemaNodes.map((s) => checkOf(s, concepts.get(s.concept), stored, { noDocument })).sort(schemaOrder),
    };
  },
};
