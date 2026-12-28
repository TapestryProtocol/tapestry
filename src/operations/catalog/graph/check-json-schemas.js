'use strict';
/**
 * graph check-json-schemas: each JSON Schema of each concept against its property tree, a page of concepts at a time
 * (catalog §1; story graph-health-audit #1; ADR graph-health-audit/0001 Decisions 1 and 2). A read: it opens no write
 * transaction and writes nothing, the store included. Its paging and its point of view are the read conventions of
 * src/operations/reads.js.
 *
 * The judgment is graph check-concept's own (_conceptHealth.js's judgeSchemas), so the two give one result for one JSON
 * Schema. Each question is one statement for the whole page, so a page takes the same number whatever its size. The
 * concepts are the keyed nodes labelled ConceptHeader, whoever their author is: a header the nostr import brought in
 * (ListHeader alone) is none of them.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { rel, isFirmware, headersByKey } = require('./_concepts');
const { nameOrder } = require('./_conceptParts');
const { asCount } = require('./_walk');
const { schemaNodesOf } = require('./_word');
const { treeRowsOf, forestOf } = require('./_reduction');
const { fileConceptsOf } = require('./_fileConcepts');
const { judgeSchemas, storeReader } = require('./_conceptHealth');
// The four rows' shapes, as graph check-concept declares them.
const ROWS = require('./check-concept').result.schema.properties.propertyTree.properties.schemas.items.properties;

const READ = 'graph check-json-schemas';
const KEY = new RegExp(KEY_PATTERN);
const isPosition = (p) => typeof p === 'string' && KEY.test(p);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);

const HEADERS = `MATCH (h:TapestryNode)
     WHERE h:ConceptHeader AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'`;
const COUNT = `${HEADERS}
     RETURN count(DISTINCT h) AS n`;
/** Up to `limit` headers after the one keyed $after ('' for the first page), by tapestryKey. `limit` is a checked whole number. */
const PAGE = (init, limit) => `${HEADERS} AND h.tapestryKey > $after
     RETURN h.tapestryKey AS tapestryKey, coalesce(h.tapestryValue, h.name) AS name, h.uuid AS uuid,
            EXISTS { MATCH (h)-[:${init}]->(:Superset) } AS hasSuperset
     ORDER BY tapestryKey
     LIMIT ${limit}`;

const HOW_MANY = (description) => ({ type: 'integer', minimum: 0, description });
const NAME = { type: 'string', nullable: true, description: 'Its name; null with none' };
const { differences, ...MATCH } = ROWS.propertyTreeMatch.properties;
void differences;

const SCHEMA = {
  type: 'object',
  required: ['tapestryKey', 'name', 'tapestryJson', 'usable', 'propertyTree', 'propertyTreeMatch', 'fields'],
  description: 'One JSON Schema node of the concept, with the four rows graph check-concept gives it',
  properties: {
    tapestryKey: ROWS.tapestryKey,
    name: NAME,
    tapestryJson: ROWS.tapestryJson,
    usable: ROWS.usable,
    propertyTree: ROWS.propertyTree,
    propertyTreeMatch: {
      ...ROWS.propertyTreeMatch,
      properties: {
        ...MATCH,
        differences: {
          type: 'object', required: ['schema', 'tree', 'type'], description: 'How many fields differ, by how; all 0 unless cause is differs',
          properties: { schema: HOW_MANY('Fields only in the JSON Schema'), tree: HOW_MANY('Fields only in the property tree'), type: HOW_MANY('Fields in both, with another type') },
        },
      },
    },
    fields: {
      type: 'object', nullable: true, required: ['named', 'held'],
      description: "The fields of the JSON Schema's section for the concept; null when it can't be used or has no such section",
      properties: { named: HOW_MANY('How many it names, those below a list left out'), held: { ...HOW_MANY('How many of those have a property node; null when the property tree is too large to count in'), nullable: true } },
    },
  },
};

/** A match row with its differences counted. */
function counted(match) {
  const n = (only) => match.differences.filter((d) => d.only === only).length;
  return { ...match, differences: { schema: n('schema'), tree: n('tree'), type: n(null) } };
}

module.exports = {
  group: 'graph',
  name: 'check-json-schemas',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Whether each concept's JSON Schemas match their property trees, over the whole graph, a page of concepts at a time",
  description: [
    "Check every JSON Schema of the graph against its property tree. `concepts` lists each concept header labelled ConceptHeader that has a tapestryKey, whoever its author is, by tapestryKey: { tapestryKey, name, key, firmware, hasSuperset, schemas }. `key` is its concept key, `firmware` says whether it is a firmware concept, and `hasSuperset` whether it has a superset.",
    "`schemas` has an entry for each JSON Schema node of the concept, by name, and is empty for a concept with none. An entry holds the same four rows `graph check-concept` gives, `tapestryJson`, `usable`, `propertyTree` and `propertyTreeMatch`, with `differences` as counts: `schema`, fields only in the JSON Schema; `tree`, fields only in the property tree; and `type`, fields in both with another type. `graph check-concept` names those fields. `fields` says how many fields the JSON Schema's section for the concept names, and how many of them have a property node, or null for that when the property tree is too large to count in.",
    "More than one entry is a fault in the concept, whatever its rows say: a concept should have one JSON Schema node. Every value comes from the Tapestry LMDB. The graph's json tag nodes are not looked at.",
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from. `total` counts the concepts over every page. Follow `cursor` to the last page. It changes nothing, and keeps no result.",
  ].join('\n\n'),
  inputs: { limit: R.LIMIT_INPUT, cursor: R.CURSOR_INPUT, pov: R.POV_INPUT },
  result: {
    description: 'A page of the concepts by tapestryKey, each with its JSON Schemas judged, the point of view, how many concepts there are in all, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['pov', 'total', 'concepts', 'cursor'],
      properties: {
        pov: R.POV,
        total: HOW_MANY('How many concepts there are, across the whole list'),
        concepts: {
          type: 'array', description: 'This page of the concepts, by tapestryKey',
          items: {
            type: 'object', required: ['tapestryKey', 'name', 'key', 'firmware', 'hasSuperset', 'schemas'],
            properties: {
              tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
              name: NAME,
              key: { type: 'string', nullable: true, description: 'Its concept key, the name of its section in a JSON Schema; null with none' },
              firmware: { type: 'boolean', description: 'Whether it is a firmware concept' },
              hasSuperset: { type: 'boolean', description: 'Whether it has a superset' },
              schemas: { type: 'array', items: SCHEMA, description: 'One for each JSON Schema node, by name, then tapestryKey; empty with none' },
            },
          },
        },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph check-json-schemas' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, isPosition) : '';

    const [{ n }] = await read(COUNT, {});
    const page = R.pageOf(await read(PAGE(rel().INIT, limit + 1), { after }), limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    const keys = page.items.map((r) => r.tapestryKey);
    const keyOf = new Map((await headersByKey(read, keys)).map((h) => [h.key, h.oKey]));
    const nodesOf = new Map(keys.map((k) => [k, []]));
    for (const s of await schemaNodesOf(read, keys)) nodesOf.get(s.concept).push(s);
    const storedOf = storeReader();
    const files = await fileConceptsOf(read, keys);
    const forest = forestOf([...await treeRowsOf(read, keys), ...files.rows], storedOf);

    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total: asCount(n),
      concepts: page.items.map((r) => {
        const concept = { tapestryKey: r.tapestryKey, name: text(r.name), key: text(keyOf.get(r.tapestryKey)) };
        const schemas = judgeSchemas({ concept, nodes: nodesOf.get(r.tapestryKey).sort(nameOrder), forest, storedOf, files });
        return {
          ...concept,
          firmware: isFirmware(r.uuid),
          hasSuperset: r.hasSuperset === true,
          schemas: schemas.map((s) => ({ ...s, propertyTreeMatch: counted(s.propertyTreeMatch) })),
        };
      }),
      cursor: page.cursor,
    };
  },
};
