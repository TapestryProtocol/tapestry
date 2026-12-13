'use strict';
/**
 * graph describe-stored-json: one word's stored JSON across its three storage places (`json` tag nodes in Neo4j,
 * `tapestryValue` in Neo4j, and `Tapestry JSON` in the Tapestry LMDB), checked independently against every validation
 * node of the word's concepts. Story tapestry-explorer-nodes #5; ADR tapestry-explorer-nodes/0005 Decision 2.
 *
 * Read-only: opens no write transaction and writes nothing to Neo4j or the Tapestry LMDB.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { keyInput } = require('./_nodes');
const { wordOf, schemaOrder, storedJsonOf } = require('./_word');
const { checkOf, builtAtOf, CHECK } = require('./_check');

const PLACES = ['all', 'json-tags', 'tapestry-value', 'tapestry-json'];
const isPlainObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

const REF_SCHEMA = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', description: "The node's tapestryKey" },
    name: { type: 'string', nullable: true, description: "Its name, or null when it has none" },
  },
};

const VALIDATION_NODE_SCHEMA = {
  type: 'object',
  required: ['schema', 'concept'],
  properties: {
    schema: REF_SCHEMA,
    concept: {
      type: 'object',
      required: ['tapestryKey', 'name', 'key'],
      properties: {
        ...REF_SCHEMA.properties,
        key: { type: 'string', nullable: true, description: "The concept's key, or null when it has none" },
      },
    },
  },
};

const PLACE_FIELDS = {
  holds: { type: 'string', enum: ['json', 'non-json', 'nothing'], description: 'Whether the place holds a JSON object, non-object text, or nothing' },
  text: { type: 'string', nullable: true, description: 'Raw text as stored when held; null when nothing is held' },
  json: { type: 'object', nullable: true, additionalProperties: true, description: 'Parsed JSON object when holds is json; else null' },
  checks: { type: 'array', items: CHECK, description: 'Strict per-place schema checks when holds is json; else empty' },
};

const JSON_TAG_ENTRY_SCHEMA = {
  type: 'object',
  required: ['tapestryKey', 'holds', 'text', 'json', 'checks'],
  properties: {
    tapestryKey: { type: 'string', description: 'The json tag node tapestryKey' },
    ...PLACE_FIELDS,
  },
};

const TAPESTRY_VALUE_SCHEMA = {
  type: 'object',
  required: ['holds', 'text', 'json', 'equalsName', 'checks'],
  properties: {
    ...PLACE_FIELDS,
    equalsName: { type: 'boolean', description: 'True when tapestryValue holds non-JSON text equal to the node own name property' },
  },
};

const TAPESTRY_JSON_SCHEMA = {
  type: 'object',
  required: ['holds', 'text', 'json', 'builtAt', 'checks'],
  properties: {
    ...PLACE_FIELDS,
    builtAt: { type: 'string', nullable: true, description: 'tapestryJsonUpdatedAt formatted as an ISO 8601 date, or null' },
  },
};

function evaluateTextPlace(rawText, orderedSchemas, conceptsByKey, checkOpts) {
  if (typeof rawText !== 'string' || rawText === '') {
    return { holds: 'nothing', text: null, json: null, checks: [] };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { holds: 'non-json', text: rawText, json: null, checks: [] };
  }
  if (!isPlainObject(parsed)) {
    return { holds: 'non-json', text: rawText, json: null, checks: [] };
  }
  const checks = orderedSchemas
    .map((s) => checkOf(s, conceptsByKey.get(s.concept), { json: parsed }, checkOpts))
    .sort(schemaOrder);
  return { holds: 'json', text: rawText, json: parsed, checks };
}

function unreadableLmdbText(key, stored) {
  const store = require('../../../lib/tapestry-store');
  try {
    const entry = store.get(key);
    if (entry && typeof entry === 'object' && entry.data !== undefined && entry.data !== null) {
      return typeof entry.data === 'string' ? entry.data : JSON.stringify(entry.data);
    }
  } catch {
    // Fall back to reading raw bytes below.
  }
  try {
    const raw = store.getDb().getBinary(key);
    if (raw) return Buffer.from(raw).toString('utf8');
  } catch {
    // Fall back to problem message if raw read itself threw here.
  }
  return stored && typeof stored.problem === 'string' ? stored.problem : null;
}

module.exports = {
  group: 'graph',
  name: 'describe-stored-json',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Inspect a word across its three stored JSON places and check each place strictly on its own',
  description: [
    'Reads one node by `tapestryKey` (`node`) and inspects each stored JSON place independently without falling back between places: `json` tag node(s) in Neo4j (`jsonTags`), `tapestryValue` in Neo4j (`tapestryValue`), and `Tapestry JSON` in the Tapestry LMDB (`tapestryJson`). Takes an optional `place` filter (`json-tags`, `tapestry-value`, `tapestry-json`, or `all` by default) so callers can read Neo4j places and Tapestry LMDB independently.',
    'Returns `node` (its five node facts), `place`, `builtAt` (ISO 8601 build timestamp or null), `validationNodes` (an array of JSON Schema and concept pairs for the node\'s concepts, in check order), `jsonTags` (an array of evaluated `json` tag nodes when requested, else null), `tapestryValue` (evaluated `tapestryValue` with `equalsName` when requested, else null), and `tapestryJson` (evaluated LMDB document with `builtAt` when requested, else null). Only `tapestry-json` or `all` opens the Tapestry LMDB. Takes no `pov`. Read-only.',
  ].join('\n\n'),
  inputs: {
    node: keyInput("The node's tapestryKey"),
    place: {
      schema: { type: 'string', enum: PLACES },
      required: false,
      description: 'Which stored place to read: json-tags, tapestry-value, tapestry-json, or all (default)',
    },
  },
  result: {
    description: 'The node, requested place, build date, validationNodes, and independent stored-place evaluations',
    schema: {
      type: 'object',
      required: ['node', 'place', 'builtAt', 'validationNodes', 'jsonTags', 'tapestryValue', 'tapestryJson'],
      properties: {
        node: R.NODE,
        place: { type: 'string', enum: PLACES, description: 'Which stored place filter was evaluated' },
        builtAt: { type: 'string', nullable: true, description: 'tapestryJsonUpdatedAt formatted as an ISO 8601 date, or null' },
        validationNodes: { type: 'array', items: VALIDATION_NODE_SCHEMA, description: 'JSON Schema nodes of the word concepts, in schemaOrder' },
        jsonTags: { type: 'array', nullable: true, items: JSON_TAG_ENTRY_SCHEMA, description: 'Evaluated json tag nodes in tapestryKey order, or null when another single place was requested' },
        tapestryValue: { ...TAPESTRY_VALUE_SCHEMA, nullable: true, description: 'Evaluated tapestryValue property, or null when another single place was requested' },
        tapestryJson: { ...TAPESTRY_JSON_SCHEMA, nullable: true, description: 'Evaluated Tapestry LMDB entry, or null when another single place was requested' },
      },
    },
  },
  refusals: [
    { code: 'unknown-node', status: 404, when: 'No node of this graph has the given tapestryKey (change entries excluded)' },
  ],

  async run(inputs) {
    const key = inputs.node;
    const targetPlace = inputs.place || 'all';
    const wantAll = targetPlace === 'all';
    const read = (cypher, params) => graph.read(cypher, params);

    const word = await wordOf(read, key, { keys: true, schemas: true, json: true });
    const node = R.nodeOf(word.node, R.ownKeys());
    const builtAt = builtAtOf(word.node.builtAt);
    const conceptsByKey = new Map(word.concepts.map((c) => [c.tapestryKey, c]));
    const orderedSchemas = [...word.schemaNodes].sort((a, b) => schemaOrder(
      { schema: a, concept: conceptsByKey.get(a.concept) },
      { schema: b, concept: conceptsByKey.get(b.concept) },
    ));
    const validationNodes = orderedSchemas.map((s) => {
      const c = conceptsByKey.get(s.concept);
      return {
        schema: { tapestryKey: s.tapestryKey, name: s.name },
        concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key },
      };
    });

    let jsonTags = null;
    if (wantAll || targetPlace === 'json-tags') {
      const tagRows = await read(
        `MATCH (:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:TapestryNode)
         WHERE t.type = 'json'
         WITH DISTINCT t
         RETURN t.tapestryKey AS tapestryKey, t.value AS value
         ORDER BY t.tapestryKey`,
        { key },
      );
      jsonTags = tagRows.map((t) => ({
        tapestryKey: t.tapestryKey,
        ...evaluateTextPlace(typeof t.value === 'string' ? t.value : null, orderedSchemas, conceptsByKey, {}),
      }));
    }

    let tapestryValue = null;
    if (wantAll || targetPlace === 'tapestry-value') {
      const valRows = await read(
        `MATCH (n:TapestryNode {tapestryKey: $key})
         WHERE NOT n:GraphChange
         RETURN n.tapestryValue AS rawValue, n.name AS rawName`,
        { key },
      );
      const rawValue = valRows.length && typeof valRows[0].rawValue === 'string' ? valRows[0].rawValue : null;
      const rawName = valRows.length && typeof valRows[0].rawName === 'string' ? valRows[0].rawName : null;
      const evaluated = evaluateTextPlace(rawValue, orderedSchemas, conceptsByKey, {});
      const equalsName = evaluated.holds === 'non-json'
        && (typeof rawName === 'string' && rawName !== '' ? rawValue === rawName : !/^\s*[{[]/.test(rawValue));
      tapestryValue = { ...evaluated, equalsName };
    }

    let tapestryJson = null;
    if (wantAll || targetPlace === 'tapestry-json') {
      const stored = storedJsonOf(key);
      if (stored.json) {
        const checks = orderedSchemas
          .map((s) => checkOf(s, conceptsByKey.get(s.concept), stored, {}))
          .sort(schemaOrder);
        tapestryJson = {
          holds: 'json',
          text: JSON.stringify(stored.json, null, 2),
          json: stored.json,
          builtAt,
          checks,
        };
      } else if (stored.missing) {
        tapestryJson = { holds: 'nothing', text: null, json: null, builtAt, checks: [] };
      } else {
        tapestryJson = {
          holds: 'non-json',
          text: unreadableLmdbText(key, stored),
          json: null,
          builtAt,
          checks: [],
        };
      }
    }

    return {
      node,
      place: targetPlace,
      builtAt,
      validationNodes,
      jsonTags,
      tapestryValue,
      tapestryJson,
    };
  },
};
