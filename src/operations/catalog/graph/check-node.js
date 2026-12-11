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
const { readSchema, validatorOf } = require('./_schemas');
// The walk up from a node, its refusal of a node no node has, the order by name, and the store's entry (ADR 0005 Decision 1).
const { wordOf, nameOrder, storedJsonOf, UNKNOWN_NODE } = require('./_word');

/** The keywords whose findings carry `holds`, the value at the instance path. */
const HOLDS = new Set(['const', 'enum', 'contains']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = (x, k) => x !== null && typeof x === 'object' && Object.prototype.hasOwnProperty.call(x, k);
const unescape = (s) => s.replace(/~1/g, '/').replace(/~0/g, '~');
/** A JSON pointer's steps: /word/wordTypes/0 → ['word', 'wordTypes', '0']. */
const stepsOf = (pointer) => String(pointer || '').split('/').slice(1).map(unescape);
/** A schema path's steps, as ajv writes one: #/properties/word → ['properties', 'word'], each step URI-decoded. */
const schemaStepsOf = (pointer) => String(pointer || '').replace(/^#/, '').split('/').slice(1).map((s) => {
  try { return unescape(decodeURIComponent(s)); } catch { return unescape(s); }
});
/** The value `steps` lead to in `doc`, or undefined. */
function at(doc, steps) {
  let x = doc;
  for (const s of steps) {
    if (!own(x, s)) return undefined;
    x = x[s];
  }
  return x;
}

/** tapestryJsonUpdatedAt as an ISO 8601 date: above 10^12 milliseconds, any other positive number seconds; else null. */
function builtAtOf(v) {
  const n = typeof v === 'number' ? v : v && typeof v.toNumber === 'function' ? v.toNumber() : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  const date = new Date(n > 1e12 ? n : n * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

/** One of ajv's errors, with detail, as a finding: its problem's words beside it, `holds` and `wants` where they serve. */
function findingOf(err, problem, schema, json) {
  const f = { keyword: err.keyword, path: stepsOf(err.instancePath).join('.'), schemaPath: err.schemaPath, params: isObject(err.params) ? err.params : {}, words: problem.message };
  if (HOLDS.has(err.keyword)) {
    const holds = at(json, stepsOf(err.instancePath));
    f.holds = holds === undefined ? null : holds;
  }
  if (err.keyword === 'contains') {
    const sub = at(schema, schemaStepsOf(err.schemaPath));
    f.wants = own(sub, 'const') && !Array.isArray(sub) ? sub.const : null;
  }
  return f;
}

/** One check, by D59's four rules in order. `stored` is _word.js's storedJsonOf answer for the node. */
function checkOf(s, concept, stored) {
  const base = { schema: { tapestryKey: s.tapestryKey, name: s.name }, concept: { tapestryKey: concept.tapestryKey, name: concept.name, key: concept.key } };
  const label = `${concept.name ? `"${concept.name}"` : concept.tapestryKey}'s JSON schema node (${s.tapestryKey})`;
  const unusable = (problem) => ({ ...base, outcome: 'unchecked', cause: 'schema', problem, findings: [] });
  const read = readSchema(s.json, label);
  if (read.problem) return unusable(read.problem);
  const v = validatorOf(read.schema, { detail: true });
  if (v.problem) return unusable(`${label}: ${v.problem}`);
  if (stored.missing) return { ...base, outcome: 'fails', cause: 'no-json', problem: null, findings: [] };
  if (!stored.json) return { ...base, outcome: 'unchecked', cause: 'unreadable-json', problem: null, findings: [] };
  const r = v.check(stored.json);
  if (r.fits) return { ...base, outcome: 'passes', cause: null, problem: null, findings: [] };
  return { ...base, outcome: 'fails', cause: null, problem: null, findings: r.errors.map((e, i) => findingOf(e, r.problems[i], read.schema, stored.json)) };
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Checks by concept name, then schema name, then schema tapestryKey, then concept tapestryKey. */
const checkOrder = (a, b) => nameOrder({ name: a.concept.name, tapestryKey: '' }, { name: b.concept.name, tapestryKey: '' })
  || nameOrder(a.schema, b.schema) || byCode(a.concept.tapestryKey, b.concept.tapestryKey);

const REF = {
  tapestryKey: { type: 'string', description: "The node's tapestryKey" },
  name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
};

const FINDING = {
  type: 'object',
  required: ['keyword', 'path', 'schemaPath', 'params', 'words'],
  description: "One of ajv's errors: what refused, where, and the product's words for it",
  properties: {
    keyword: { type: 'string', description: "ajv's keyword: required, const, enum, contains, if, additionalProperties, type, …" },
    path: { type: 'string', description: "Where in the Tapestry JSON, as dots; '' at the top" },
    schemaPath: { type: 'string', description: "Where in the JSON Schema, as ajv gives it (#/properties/…)" },
    params: { type: 'object', description: "ajv's params, as it gives them" },
    words: { type: 'string', description: "_schemas.js's sentence for it, the one every check of the product gives" },
    holds: { description: 'For const, enum and contains: the value the Tapestry JSON holds at path (null when it holds none)' },
    wants: { description: 'For contains: the const of the subschema its schema path names, or null when it has none' },
  },
};

const CHECK = {
  type: 'object',
  required: ['schema', 'concept', 'outcome', 'cause', 'problem', 'findings'],
  description: 'The node checked against one JSON Schema node of one of its concepts',
  properties: {
    schema: { type: 'object', required: ['tapestryKey', 'name'], properties: { ...REF }, description: 'The JSON Schema node' },
    concept: {
      type: 'object',
      required: ['tapestryKey', 'name', 'key'],
      description: 'The concept it is the JSON Schema of',
      properties: { ...REF, key: { type: 'string', nullable: true, description: "Its header's key, oKeys.singular, else its singular name's; null when it has none" } },
    },
    outcome: { type: 'string', enum: ['passes', 'fails', 'unchecked'], description: 'passes, fails, or unchecked when it could not be checked' },
    cause: { type: 'string', nullable: true, enum: ['schema', 'no-json', 'unreadable-json', null], description: "schema: the JSON Schema can't be used; no-json: the store holds no Tapestry JSON for the node; unreadable-json: what it holds isn't an object, or can't be decoded; null when the check ran" },
    problem: { type: 'string', nullable: true, description: "With cause schema, why it can't be used, in _schemas.js's words; else null" },
    findings: { type: 'array', items: FINDING, description: 'With fails and no cause, one for each of ajv\'s errors, in its order; else empty' },
  },
};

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
    return {
      node: key,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      built,
      builtAt: built ? builtAtOf(word.node.builtAt) : null,
      json: stored.json ? 'held' : stored.missing ? 'missing' : 'unreadable',
      checks: word.schemaNodes.map((s) => checkOf(s, concepts.get(s.concept), stored)).sort(checkOrder),
    };
  },
};
