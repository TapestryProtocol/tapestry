'use strict';
/**
 * A word's Tapestry JSON checked against a JSON Schema node, the JSON Schema read from that node's own Tapestry JSON in the
 * Tapestry LMDB (ADR node-reduction-verdict/0001 Decision 3; ADR graph-health-overview/0002 Decision 4). graph
 * check-reduction-readiness and graph check-validation both take it from here.
 *
 *   schemaTextOf(its)    the schema text of a JSON Schema node, from _word.js's storedJsonOf answer for it; null when it
 *                        holds no jsonSchema object
 *   labelOf(s, concept)  how a problem names a JSON Schema node
 *   storedCheckOf(s, concept, stored, its, opts)  _check.js's check of `stored` against the node `s`, whose own entry is
 *                        `its`; one whose schema text can't be had is built as checkOf builds an unusable one
 *
 * Like the other _*.js modules, it opens nothing when it loads.
 */

const { checkOf } = require('./_check');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const schemaTextOf = (its) => (its.json && isObject(its.json.jsonSchema) ? JSON.stringify({ jsonSchema: its.json.jsonSchema }) : null);
const labelOf = (s, concept) => `${concept.name ? `"${concept.name}"` : concept.tapestryKey}'s JSON schema node (${s.tapestryKey})`;

function storedCheckOf(s, concept, stored, its, opts = {}) {
  const text = schemaTextOf(its);
  if (text !== null) return checkOf({ tapestryKey: s.tapestryKey, name: s.name, json: text }, concept, stored, opts);
  const why = its.json ? 'has no jsonSchema section' : its.missing ? 'has no Tapestry JSON in the Tapestry LMDB' : "has a Tapestry JSON that can't be read as JSON";
  return {
    schema: { tapestryKey: s.tapestryKey, name: s.name },
    concept: { tapestryKey: concept.tapestryKey, name: concept.name, key: concept.key },
    olderWordSchema: false, outcome: 'unchecked', cause: 'schema', problem: `${labelOf(s, concept)} ${why}, so its JSON Schema can't be read`, findings: [],
  };
}

module.exports = { schemaTextOf, labelOf, storedCheckOf };
