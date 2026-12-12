'use strict';
/**
 * One node's check against one JSON Schema node, which graph check-node and graph check-elements share (story
 * tapestry-explorer-read #7; ADR tapestry-explorer-read/0007 Decision 1): moved here from check-node.js unchanged, so
 * the word page's marks and the Elements table's can't differ.
 *
 *   checkOf(s, concept, stored)  the node checked against the JSON Schema node `s` ({ tapestryKey, name, json }) of
 *                        `concept` ({ tapestryKey, name, key }), with `stored`, _word.js's storedJsonOf answer for the
 *                        node → CHECK, by the first of D59's rules that holds:
 *                          1. the JSON Schema can't be used (_schemas.js's readSchema of its json tag, then its
 *                             compile): unchecked, cause schema;
 *                          2. the store holds no Tapestry JSON for the node: fails, cause no-json;
 *                          3. the store's entry isn't an object, or the store can't decode it: unchecked, cause
 *                             unreadable-json;
 *                          4. otherwise passes, or fails with a finding for each of ajv's errors.
 *   findingOf(err, problem, schema, json)  one of ajv's errors, with detail, as a finding: its problem's words beside
 *                        it, `holds` and `wants` where they serve
 *   builtAtOf(v)         tapestryJsonUpdatedAt as an ISO 8601 date: above 10^12 milliseconds, any other positive number
 *                        seconds; else null
 *   checkOrder(a, b)     checks by concept name, then schema name, then schema tapestryKey, then concept tapestryKey
 *   FINDING, CHECK       the answer schemas of a finding and of a check
 *
 * One compile per JSON Schema: checkOf takes the compiled validator (_schemas.js's validatorOf with detail) from a cache
 * keyed by the JSON text of the schema readSchema gives. It holds at most CACHE_SIZE texts and drops the one least
 * recently used. It keeps what the compile gave for a schema's exact text, and nothing about any node, so no mark is
 * kept (D57) and a changed schema is a new key. validatorOf reads ajv's errors straight after the call, with no await
 * between, so one validator serves every call.
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const { readSchema, validatorOf } = require('./_schemas');
const { nameOrder } = require('./_conceptParts');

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

/** How many schema texts the compile cache keeps (Decision 1). */
const CACHE_SIZE = 32;
const compiled = new Map();
/** validatorOf(schema, { detail: true }), once for each JSON text: a hit moves to the end, and past CACHE_SIZE the first goes. */
function validatorFor(schema) {
  const text = JSON.stringify(schema);
  if (compiled.has(text)) {
    const v = compiled.get(text);
    compiled.delete(text);
    compiled.set(text, v);
    return v;
  }
  const v = validatorOf(schema, { detail: true });
  compiled.set(text, v);
  if (compiled.size > CACHE_SIZE) compiled.delete(compiled.keys().next().value);
  return v;
}

/** One check, by D59's four rules in order. `stored` is _word.js's storedJsonOf answer for the node. */
function checkOf(s, concept, stored) {
  const base = { schema: { tapestryKey: s.tapestryKey, name: s.name }, concept: { tapestryKey: concept.tapestryKey, name: concept.name, key: concept.key } };
  const label = `${concept.name ? `"${concept.name}"` : concept.tapestryKey}'s JSON schema node (${s.tapestryKey})`;
  const unusable = (problem) => ({ ...base, outcome: 'unchecked', cause: 'schema', problem, findings: [] });
  const read = readSchema(s.json, label);
  if (read.problem) return unusable(read.problem);
  const v = validatorFor(read.schema);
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

module.exports = { checkOf, findingOf, builtAtOf, checkOrder, FINDING, CHECK };
