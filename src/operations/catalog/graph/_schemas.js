'use strict';
/**
 * The one check of an element's JSON against its concept's JSON Schema (story graph-operations-first-slice #20, AC3 and
 * AC7; ADR graph-operations-first-slice/0020 Decision 11). The rule element-fits-schema is defined with it, and every
 * element write calls it: graph create-element, graph update-node, graph add-to-concept and the property operations
 * (Decision 16).
 *
 * It reads a schema as the derive step always has, and the derive step now reads it here (src/lib/derivers/
 * schema-verdicts.js): the schema node's json tag, inline or an LMDB reference; its jsonSchema section, else the object
 * itself; $schema dropped; and ajv's default class, which reads draft-07's keywords, with allErrors and strict off. A schema that names draft 2020-12 is read the same way: a
 * keyword only 2020-12 has is ignored by both. Each schema gets a new Ajv, so an $id never clashes.
 *
 * What a schema describes is a node's tapestryJson: the JSON the Tapestry LMDB (the tapestry-store, not strfry's LMDB)
 * holds for it, its word block, a section for each concept it is an element of, and its graphContext (ADR
 * graph-operations-first-slice/0020a). Both readers judge that one document through this module, so they give one
 * verdict: the rule's check of a node as it stands reads its tapestryJson (tapestryJsonOf), and the derive step judges
 * the tapestryJson it builds (src/lib/derivers/schema-verdicts.js), against the concepts the rule judges (ADR
 * graph-operations-first-slice/0042). A write judges the JSON it builds before the derive step has built its
 * graphContext, so a write's check sets aside the problems that are only about graphContext, and answers waiting
 * (Decision 3). Word's own schema may hold an allowed list of wordTypes, which the old install writes and which goes
 * stale with the first concept made after it: every check sets that list's problems aside, and nothing else of word's
 * schema (ADR graph-operations-first-slice/0104 Decision 20, the owner's ruling on its question 1).
 *
 *   schemaOf(read, concept)       E1 → { schema, node, nodeUuid, name, label, address, header: true }, or { problem,
 *                                 label, header, name, address, nodes }, where header is false when the key names no
 *                                 concept header, address is the header's (null with none), and nodes are the schema
 *                                 nodes found, [{ tapestryKey, uuid }]
 *   readSchema(value, label)      one schema node's json tag read as schemaOf reads it → { schema }, or { problem } naming
 *                                 label (ADR tapestry-explorer-read/0005 Decision 3); schemaOf calls it
 *   problemsOf(schema, json)      { problems: [{ path, message }] }, or { problem } when the schema doesn't compile
 *   problemDetail(problem, concept, json)  a problem as a refusal's `problems` carries it: { concept, path, message,
 *                                 field, keyword, schemaPath, params, holds? } (ADR tapestry-explorer-change/0004 Decision 7)
 *   fits(read, concept, json, { record })  a write's check: { fits: true | false | null, problems, problem, waiting };
 *                                 null with no schema to check against, or when the JSON misses only its graphContext
 *                                 (waiting); record names the install record's sections the node carries, set aside
 *   judge(read)                   a checker for one call, or one derive pass, which reads and compiles each concept's
 *                                 schema once; its check(concept, json, { writing, record }) sets aside word's allowed
 *                                 list of wordTypes always, graphContext's problems only when writing, and the record
 *                                 sections `record` names, those the node carries. Over a
 *                                 function sharing made, the one judge of that function's store; over any other read,
 *                                 a new one
 *   sharing(read)                 a new function that reads as `read` does, with a store of its own, { judge, fields,
 *                                 schemaFields, sourceElements }: judge reads and compiles each concept's schema once,
 *                                 and _enumerations.js keeps in the others each concept's fields of both forms of the
 *                                 link and each firmware-form source's elements (story #123). graph list-misfits' judge
 *                                 for one call makes one, so the two rules it runs share what they read (ADR
 *                                 graph-operations-first-slice/0091 Decision 1)
 *   sharedOf(r)                   the store of a function sharing made, else null
 *   recordCarried(props)          the record sections a node carries, from its properties (ADR 0037 Amendment 3, item 6)
 *   isWordHeader(address)         whether the address is firmware's word concept's header
 *   ownKeys(top, word)            a schema's top-level properties less word's graphContext, for a concept that is
 *                                 firmware's word: what the property operations, _fields.js and graph describe-concept
 *                                 read a wrapped schema by (ADR word-property-nodes/0001 Decision 1)
 *   tapestryJsonOf(node)          the node's tapestryJson → { json }, or { problem, missing } (ADR 0042 Decision 1)
 *   validatorOf(schema, { detail })  a schema compiled once, as the check compiles one → { check(json) → { fits,
 *                                 problems, errors } }, or { problem } when it doesn't compile: the property operations'
 *                                 reports judge each element twice with it, before and after (ADR
 *                                 graph-operations-first-slice/0018 Decision 9); errors, ajv's own { keyword, schemaPath },
 *                                 name what refuses graph enumerate's sample (ADR graph-operations-first-slice/0019
 *                                 Amendment 2); with detail, each adds ajv's instancePath and params (ADR
 *                                 tapestry-explorer-read/0005 Decision 3)
 *   checkElements(read, items)    run the rule element-fits-schema over the items and throw its first finding, with
 *                                 rule set, as the write path does: the one call each element write makes in apply.
 *                                 With { every: true }, one refusal names every finding: its code the first's (graph
 *                                 update-node, whose change can break more than one concept's section; ADR
 *                                 graph-operations-first-slice/0021 Decision 11). With { wayOn }, a sentence the
 *                                 refusal ends with when every finding it names is one tolerate lets through (ADR
 *                                 dlist-watchlist/0002 Decision 6). With { inputOf }, a function of the finding thrown
 *                                 that names the refusal's input (graph create-element; story #67, AC3), given too
 *                                 what each of its problems is about, { keyword, field }, which no answer shows
 *   findingsOf(read, name, items)  the rule named `name`'s findings over the items, each with rule set, thrown by no
 *                                 one: tolerateFindings keeps those it may let through (ADR dlist-watchlist/0001
 *                                 Decision 7); checkElements and checkRule throw from it
 *   checkRule(read, name, items, { every, wayOn })  the same for the rule named `name`: the element writes run
 *                                 enumerated-value-allowed with it, right after checkElements, over the same items
 *                                 (story graph-operations-first-slice #19, ADR graph-operations-first-slice/0019
 *                                 Decision 8)
 *   TOLERABLE                     the codes tolerate lets through: invalid-fields and value-not-allowed
 *   toleratedOf(finding)          a finding tolerate kept, as an answer lists it: { rule, code, concept, message,
 *                                 problems }, its message without the refusal's closing "Nothing changed."
 *   tolerateFindings(read, runs)  each [rule name, items] of runs, in order: throws the first finding tolerate never
 *                                 lets through, and answers toleratedOf of every other (graph add-to-concept's and
 *                                 graph update-node's tolerate; ADR dlist-watchlist/0002 Decision 8)
 *   TOLERATED_ITEM                the schema of one toleratedOf item, which both operations publish
 *   listProblems(problems)        the problems in words, at most 20 and then how many more
 *
 * It opens nothing when it loads (ADR graph-operations-foundation/0001 Decision 10): ajv, firmware's relationship names
 * and the LMDB store are required when first called. It never signs, publishes or reads a key.
 */

const { PROBLEM } = require('./_elements');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
/** The most problems a message names; then it says how many more (Decision 12). */
const MAX_LISTED = 20;
/** The path of a problem with the JSON as a whole. */
const TOP = "the element's JSON";

/** The type a schema node points to its concept's header with, as firmware names it (as _fields.js reads it). */
function schemaType() {
  const { rel } = require('../../../lib/installedFirmware');
  return rel().SCHEMA;
}

/** "<name>" (<address>), or the tapestryKey alone, for messages. */
function labelOf(row, key) {
  const name = row && typeof row.name === 'string' && row.name ? row.name : null;
  const where = row && typeof row.uuid === 'string' && row.uuid ? row.uuid : key;
  return name ? `"${name}" (${where})` : where;
}

/**
 * E1: the concept's JSON schema, as the derive step reads it → { schema, node, nodeUuid, name, label, header: true },
 * or { problem, label, header, name, nodes } saying why there is none: no JSON schema node; more than one, since which
 * one counts isn't guessed (BIBLE §10, rule 11); a node with no json tag; JSON that doesn't parse; an LMDB entry that is
 * missing; or something other than an object. header is false when the key names no concept header. name is the
 * header's name, address its address (what tells word's schema; Decision 20 of ADR 0104), and nodes the schema nodes found, { tapestryKey, uuid }, which the derive step's verdicts name (ADR
 * graph-operations-first-slice/0042 Decision 5).
 */
async function schemaOf(read, concept) {
  if (typeof concept !== 'string' || !concept) return { problem: 'no concept was named', label: 'a concept', header: false, name: null, address: null, nodes: [] };
  const rows = await read(
    `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     OPTIONAL MATCH (h)<-[:${schemaType()}]-(js:JSONSchema)
     OPTIONAL MATCH (js)-[:HAS_TAG]->(jt:NostrEventTag {type: 'json'})
     RETURN h.name AS name, h.uuid AS uuid, js.tapestryKey AS schema, js.uuid AS schemaUuid, jt.value AS json`,
    { key: concept },
  );
  if (!rows.length) return { problem: `No concept header has the tapestryKey ${concept}`, label: concept, header: false, name: null, address: null, nodes: [] };
  const label = labelOf(rows[0], concept);
  const name = typeof rows[0].name === 'string' && rows[0].name ? rows[0].name : null;
  const address = typeof rows[0].uuid === 'string' && rows[0].uuid ? rows[0].uuid : null;
  const byKey = new Map();
  for (const r of rows) {
    if (typeof r.schema === 'string' && r.schema && !byKey.has(r.schema)) byKey.set(r.schema, { tapestryKey: r.schema, uuid: typeof r.schemaUuid === 'string' && r.schemaUuid ? r.schemaUuid : null });
  }
  const found = [...byKey.values()].sort((a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0));
  const keys = found.map((n) => n.tapestryKey);
  const none = (problem) => ({ problem, label, header: true, name, address, nodes: found });
  if (!found.length) return none(`${label} has no JSON schema node`);
  if (found.length > 1) return none(`${label} has more than one JSON schema node (${keys.join(', ')}), and which one counts isn't guessed (BIBLE §10, rule 11)`);
  const node = keys[0];
  const row = rows.find((r) => r.schema === node && r.json !== null && r.json !== undefined);
  const { schema, problem } = readSchema(row ? row.json : null, `${label}'s JSON schema node (${node})`);
  if (problem) return none(problem);
  return { schema, node, nodeUuid: found[0].uuid, name, label, address, header: true };
}

/**
 * One JSON Schema node's json tag, `value`, read as the derive step reads it: schemaOf's reading of its one schema node,
 * which graph check-node reads for each schema node of a word's concepts (ADR tapestry-explorer-read/0005 Decision 3)
 * → { schema }, or { problem } in words that name `label`, the node the tag is of: no json tag, JSON that doesn't
 * parse, an LMDB entry that is missing, something other than an object, or a jsonSchema section that isn't one.
 */
function readSchema(value, label) {
  const { readJson } = require('./_fields');
  const { json, problem } = readJson(value === undefined ? null : value);
  if (problem) return { problem: `${label} can't be read: ${problem}` };
  if (!isObject(json)) return { problem: `${label} holds JSON that isn't an object, so it isn't a schema` };
  // As the derive step reads it: the jsonSchema section when there is one, else the object itself, and no $schema.
  const section = json.jsonSchema && typeof json.jsonSchema === 'object' ? json.jsonSchema : json;
  if (!isObject(section)) return { problem: `${label} has a jsonSchema section that isn't an object, so it isn't a schema` };
  const { $schema, ...schema } = section;
  void $schema;
  return { schema };
}

/**
 * A node's tapestryJson, from the tapestry-store (ADR graph-operations-first-slice/0042 Decision 1) → { json }, or
 * { problem, missing } when it has none, or { problem } when what the store holds isn't an object. The store is
 * required when first called, so loading this module opens nothing.
 */
function tapestryJsonOf(node) {
  if (typeof node !== 'string' || !node) return { problem: 'no node was named' };
  const store = require('../../../lib/tapestry-store');
  const entry = store.get(node);
  const data = entry && typeof entry === 'object' ? entry.data : undefined;
  if (data === null || data === undefined) return { problem: 'it has no tapestryJson: the derive step builds it, and no operation of the catalog runs that step but lifecycle seed-firmware, on the firmware nodes it writes', missing: true };
  if (!isObject(data)) return { problem: "its tapestryJson isn't an object" };
  return { json: data };
}

/** The schema compiled with a new Ajv, as the derive step compiles it → { validate } or { reason }. */
function compile(schema) {
  const Ajv = require('ajv');
  try {
    return { validate: new Ajv({ allErrors: true, strict: false }).compile(schema) };
  } catch (e) {
    return { reason: String((e && e.message) || e).split('\n')[0] };
  }
}

// ── a problem, in words ──
/** A JSON pointer as dots: /dog/breed → dog.breed. */
const dotted = (pointer) => String(pointer || '').split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~')).join('.');
const tick = (path) => `\`${path}\``;
const valueText = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
const typeText = (t) => {
  const list = Array.isArray(t) ? t : String(t).split(',');
  const words = list.map((x) => String(x).trim()).filter(Boolean).join(' or ');
  return `${/^[aeiou]/i.test(words) ? 'an' : 'a'} ${words}`;
};

/**
 * What each problem is about, beside it and never in it: { keyword, field, schemaPath, params, instancePath }, ajv's
 * keyword, the field the problem names, as dots, and ajv's own schemaPath, params and instance path. A problem's path is
 * where ajv found it, so a field left out or not taken has its object's path; its field is the field itself. aboutOf
 * reads it, for checkElements' inputOf (story graph-operations-first-slice #67, second read, Left 7) and for
 * problemDetail. A problem stays { path, message } in every answer; only a refusal's `problems` carries the rest
 * (ADR tapestry-explorer-change/0004 Decision 7).
 */
const ABOUT = new WeakMap();
const aboutOf = (problem) => (problem && typeof problem === 'object' && ABOUT.get(problem)) || null;

/** One of ajv's errors as { path, message }: the path as dots, or "the element's JSON" at the top (Decision 11). */
function problemOf(err) {
  const problem = problemWords(err);
  const at = dotted(err.instancePath);
  const p = err.params || {};
  const named = err.keyword === 'required' ? p.missingProperty : err.keyword === 'additionalProperties' ? p.additionalProperty : null;
  const field = named === null || named === undefined ? at : (at ? `${at}.${named}` : String(named));
  const params = err.params && typeof err.params === 'object' && !Array.isArray(err.params) ? err.params : {};
  ABOUT.set(problem, { keyword: err.keyword, field: field || TOP, schemaPath: typeof err.schemaPath === 'string' ? err.schemaPath : null, params, instancePath: String(err.instancePath || '') });
  return problem;
}

/** The keywords whose problems carry `holds`, the value at the instance path, as _check.js's findings do. */
const HOLDS = new Set(['const', 'enum', 'contains']);
/** The value at a JSON pointer in `json`, or undefined. */
function valueAt(json, pointer) {
  let x = json;
  for (const step of String(pointer || '').split('/').slice(1).map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (x === null || typeof x !== 'object' || !Object.prototype.hasOwnProperty.call(x, step)) return undefined;
    x = x[step];
  }
  return x;
}

/**
 * A problem as a refusal carries it (story tapestry-explorer-change #4, AC6; ADR tapestry-explorer-change/0004
 * Decision 7): today's path and message, the concept whose schema found it, and what ajv reported, as check-node
 * reports a finding: the field the problem names, the keyword, its schemaPath and params, and `holds` for const,
 * enum and contains, read from `json`, the JSON that was judged.
 */
function problemDetail(problem, concept, json) {
  const about = aboutOf(problem) || {};
  const out = {
    concept: typeof concept === 'string' ? concept : null,
    path: problem.path,
    message: problem.message,
    field: typeof about.field === 'string' ? about.field : problem.path,
    keyword: typeof about.keyword === 'string' ? about.keyword : null,
    schemaPath: typeof about.schemaPath === 'string' ? about.schemaPath : null,
    params: about.params || {},
  };
  if (out.keyword && HOLDS.has(out.keyword) && typeof about.instancePath === 'string') {
    const holds = valueAt(json, about.instancePath);
    out.holds = holds === undefined ? null : holds;
  }
  return out;
}

/**
 * A finding's problems as a refusal carries them: element-fits-schema's each through problemDetail;
 * enumerated-value-allowed's one, its field and values, with no JSON Schema keyword (its rule is the link).
 */
function detailsOf(f) {
  if (f && f.code === 'value-not-allowed') {
    const field = typeof f.field === 'string' ? f.field : null;
    return [{ concept: f.concept || null, path: field, message: f.message, field, keyword: null, schemaPath: null, params: { values: Array.isArray(f.values) ? f.values : [], reasons: Array.isArray(f.reasons) ? f.reasons : [], ...(f.source ? { source: f.source } : {}) } }];
  }
  const json = f && f.item && typeof f.item === 'object' ? f.item.json : undefined;
  return (f && Array.isArray(f.problems) ? f.problems : []).filter((p) => p && typeof p === 'object').map((p) => problemDetail(p, f.concept, json));
}
function problemWords(err) {
  const at = dotted(err.instancePath);
  const path = at || TOP;
  const where = at ? tick(at) : TOP;
  const p = err.params || {};
  const field = (name) => tick(at ? `${at}.${name}` : String(name));
  switch (err.keyword) {
    case 'required': return { path, message: `${field(p.missingProperty)} is required` };
    case 'additionalProperties': return { path, message: `${field(p.additionalProperty)} isn't a field the schema takes` };
    case 'enum': return { path, message: `${where} must be one of ${(Array.isArray(p.allowedValues) ? p.allowedValues : []).map(valueText).join(', ')}` };
    case 'type': return { path, message: `${where} must be ${typeText(p.type)}` };
    default: return { path, message: `${where} ${err.message || `fails the schema's ${err.keyword}`}` };
  }
}

/** The problems with `json` under `schema` → { problems: [{ path, message }] }, or { problem } when it doesn't compile. */
function problemsOf(schema, json) {
  if (!isObject(schema)) return { problem: "the JSON schema isn't an object" };
  const c = compile(schema);
  if (c.reason) return { problem: `the JSON schema doesn't compile: ${c.reason}` };
  return { problems: c.validate(json) ? [] : (c.validate.errors || []).map(problemOf) };
}

/**
 * `schema` compiled once, as problemsOf and the rule's check compile one, for judging many documents with nothing set
 * aside (ADR graph-operations-first-slice/0018 Decision 9) → { check(json) → { fits, problems, errors } }, or { problem }
 * when it doesn't compile. Its problems are problemOf's, so its words are the rule's. errors are ajv's own, each {
 * keyword, schemaPath }, for words that name the keyword that refuses (graph enumerate's refuses-references; ADR
 * graph-operations-first-slice/0019 Amendment 2, item 2). With `detail`, each error also carries ajv's instancePath and
 * params, from which graph check-node builds its findings (ADR tapestry-explorer-read/0005 Decision 3).
 */
function validatorOf(schema, { detail = false } = {}) {
  if (!isObject(schema)) return { problem: "the JSON schema isn't an object" };
  const c = compile(schema);
  if (c.reason) return { problem: `the JSON schema doesn't compile: ${c.reason}` };
  const errorOf = detail
    ? (e) => ({ keyword: e.keyword, schemaPath: e.schemaPath, instancePath: e.instancePath, params: e.params })
    : (e) => ({ keyword: e.keyword, schemaPath: e.schemaPath });
  return {
    check(json) {
      if (c.validate(json)) return { fits: true, problems: [], errors: [] };
      const errors = c.validate.errors || [];
      return { fits: false, problems: errors.map(problemOf), errors: errors.map(errorOf) };
    },
  };
}

/** The problems in words, joined, at most MAX_LISTED and then how many more (Decision 12). */
function listProblems(problems) {
  const list = Array.isArray(problems) ? problems : [];
  const shown = list.slice(0, MAX_LISTED).map((x) => x.message);
  const more = list.length - shown.length;
  return `${shown.join('; ')}${more > 0 ? `; and ${more} more` : ''}`;
}

/**
 * Whether one of ajv's errors is about graphContext, which only the derive step builds: a required error at the top
 * whose missing property is graphContext, or any error at /graphContext or under it (ADR
 * graph-operations-first-slice/0042 Decision 3).
 */
function aboutGraphContext(err) {
  const at = String((err && err.instancePath) || '');
  if (at === '/graphContext' || at.startsWith('/graphContext/')) return true;
  return Boolean(err && err.keyword === 'required' && at === '' && err.params && err.params.missingProperty === 'graphContext');
}

/**
 * Word's allowed list of wordTypes (ADR graph-operations-first-slice/0104 Decision 20): the old install's enumeration
 * step writes the concept keys it found into word's schema as word.wordTypes.items.enum, and the list is stale from the
 * first concept made after it. An error is the list's when ajv raises it with the keyword enum at that schema path, for
 * one item of /word/wordTypes. Every other error under word's schema is kept, at word.wordTypes too.
 */
const WORD_TYPES_LIST = '#/properties/word/properties/wordTypes/items/enum';
const WORD_TYPE_ITEM = /^\/word\/wordTypes\/\d+$/;
function aboutWordTypesList(err) {
  return Boolean(err && err.keyword === 'enum' && err.schemaPath === WORD_TYPES_LIST && WORD_TYPE_ITEM.test(String(err.instancePath || '')));
}
/**
 * Whether `address` is firmware's word concept's header: the address the installed-firmware reader gives word, as
 * _concepts.js's firmwareUuid('word') answers it (ADR graph-operations-first-slice/0093 Decision 2). Never by a name: a
 * concept another author calls word is judged by its whole schema. False with no assistant key.
 */
function isWordHeader(address) {
  if (typeof address !== 'string' || !address) return false;
  const word = require('../../../lib/installedFirmware').conceptAddress('word');
  return typeof word === 'string' && word.length > 0 && address === word;
}
/**
 * The top-level properties of a JSON Schema that are the concept's own: every key of `top`, its `properties`, less
 * graphContext beside word when `word` says the concept is firmware's word (isWordHeader). Word's schema governs
 * graphContext on purpose, so there it stands beside the concept's section; no other concept has the exception (ADR
 * word-property-nodes/0001 Decision 1).
 */
function ownKeys(top, word) {
  const keys = isObject(top) ? Object.keys(top) : [];
  return word && keys.includes('word') ? keys.filter((k) => k !== 'graphContext') : keys;
}

/**
 * The JSON as a schema judges it: lifecycle seed-firmware's install record, the top-level cameFrom and installed the
 * derive step puts in from the node's own properties, set aside, as graphContext is local to the instance (ADR
 * graph-operations-first-slice/0037 Decision 6). Only the sections `record` names are, those the node carries: a
 * section of either name in a node with no record may be a concept's own, and is judged (Amendment 3, item 6).
 */
const RECORD_SECTIONS = Object.freeze(['cameFrom', 'installed']);
function withoutRecord(json, record) {
  const names = (Array.isArray(record) ? record : []).filter((k) => RECORD_SECTIONS.includes(k));
  if (!isObject(json) || !names.some((k) => Object.prototype.hasOwnProperty.call(json, k))) return json;
  const out = { ...json };
  for (const k of names) delete out[k];
  return out;
}
/** The record sections a node carries, from its own properties: each of cameFrom and installed that holds a JSON object. */
function recordCarried(props) {
  const holds = (v) => {
    if (isObject(v)) return true;
    if (typeof v !== 'string' || !v) return false;
    try { return isObject(JSON.parse(v)); } catch { return false; }
  };
  return RECORD_SECTIONS.filter((k) => isObject(props) && holds(props[k]));
}

/**
 * A checker for one call, or one derive pass: each concept's schema is read and compiled once, however many items or
 * nodes name it (Decision 12; ADR 0042 Decision 6).
 *   check(concept, json, { writing }) → { header, label, name, node, nodeUuid, nodes, fits: true | false | null,
 *   problems, problem, waiting }
 * When the concept is firmware's word, the problems of word's allowed list of wordTypes are set aside first, writing or
 * not; with nothing else wrong, fits is true (ADR graph-operations-first-slice/0104 Decision 20).
 * With writing, the check of a write's JSON, the problems only about graphContext are set aside when the JSON has no
 * top-level graphContext: with nothing else wrong, fits is null and waiting true; with other problems too, fits is false,
 * those alone are listed, and waiting is true (ADR 0042 Decision 3). Without it, as the rule's check form and the derive
 * step judge a node's tapestryJson, nothing is set aside.
 */
function judge(read) {
  const store = sharedOf(read);
  return store ? store.judge : judgeOver(read);
}

/**
 * Each store sharing made, by the function it answered (ADR graph-operations-first-slice/0091 Decision 1): only that
 * function reaches its store, so the store goes when the function does, and no other read ever has one.
 */
const SHARED = new WeakMap();

/**
 * A new function that reads exactly as `read` does, with a store of its own: { judge, fields, schemaFields,
 * sourceElements }, judge today's judge over `read`, fields a Map from a concept's key to the promise of its enumerated
 * fields, schemaFields the same for the fields firmware's form of the link makes enumerated, and sourceElements a Map
 * from a firmware-form source and point of view to the promise of its elements (_enumerations.js; story
 * graph-operations-first-slice #123, ADR graph-operations-first-slice/0122 Amendment 1, item 7). graph
 * list-misfits' callJudge makes one for a call and hands it to both rules as their read; a call of sharing never shares
 * what another made, even for a `read` sharing made itself (ADR graph-operations-first-slice/0091 Decisions 1 and 5).
 */
function sharing(read) {
  const shared = (cypher, params) => read(cypher, params);
  SHARED.set(shared, { judge: judgeOver(read), fields: new Map(), schemaFields: new Map(), sourceElements: new Map() });
  return shared;
}

/** The store of a function sharing made, { judge, fields }, else null. */
function sharedOf(r) {
  return (typeof r === 'function' && SHARED.get(r)) || null;
}

/** A new judge over `read`: judge's work, for one call or one store. */
function judgeOver(read) {
  const memo = new Map();
  const of = (concept) => {
    if (!memo.has(concept)) {
      const reading = (async () => {
        const s = await schemaOf(read, concept);
        const facts = { header: s.header, label: s.label, name: s.name || null, node: s.node || null, nodeUuid: s.nodeUuid || null, nodes: s.nodes || (s.node ? [{ tapestryKey: s.node, uuid: s.nodeUuid || null }] : []) };
        if (!s.schema) return { ...facts, problem: s.problem };
        const c = compile(s.schema);
        if (c.reason) return { ...facts, header: true, problem: `${s.label}'s JSON schema doesn't compile: ${c.reason}` };
        return { ...facts, header: true, validate: c.validate, word: isWordHeader(s.address) };
      })();
      memo.set(concept, reading);
      // A read that failed isn't kept: the next check of the concept reads it again, so one transient failure doesn't
      // fail every later node of a derive pass that shares this judge (review round 1, non-blocking 1).
      reading.catch(() => { if (memo.get(concept) === reading) memo.delete(concept); });
    }
    return memo.get(concept);
  };
  async function check(concept, given, { writing = false, record = [] } = {}) {
    const j = await of(concept);
    const { validate, problem: why, word, ...facts } = j;
    if (!validate) return { ...facts, fits: null, problems: [], problem: why, waiting: false };
    const json = withoutRecord(given, record);
    if (validate(json)) return { ...facts, fits: true, problems: [], problem: null, waiting: false };
    let errors = validate.errors || [];
    // Word's allowed list of wordTypes, on every reading, before graphContext's (ADR 0104 Decision 20).
    if (word) {
      errors = errors.filter((e) => !aboutWordTypesList(e));
      if (!errors.length) return { ...facts, fits: true, problems: [], problem: null, waiting: false };
    }
    let waiting = false;
    if (writing && !(isObject(json) && Object.prototype.hasOwnProperty.call(json, 'graphContext'))) {
      const kept = errors.filter((e) => !aboutGraphContext(e));
      waiting = kept.length < errors.length;
      errors = kept;
    }
    if (!errors.length) return { ...facts, fits: null, problems: [], problem: `The schema of ${j.label} asks for graphContext, which only the derive step builds, and no graph operation runs that step yet. There is nothing for you to do: the rest of the JSON fits ${j.label}, and only its graphContext stays unjudged until an operation runs that step.`, waiting: true };
    return { ...facts, fits: false, problems: errors.map(problemOf), problem: null, waiting };
  }
  return { check };
}

/**
 * A write's check: whether `json`, which a write is about to store, fits the schema of the concept keyed `concept` →
 * { fits: true | false | null, problems, problem, waiting }, with the problems only about graphContext set aside
 * (ADR 0042 Decision 3), and the install record's sections `record` names, those the node carries (its facts' record,
 * ADR graph-operations-first-slice/0037 Amendment 3 item 6; review round 2, R2-N1).
 */
async function fits(read, concept, json, { record = [] } = {}) {
  const r = await judge(read).check(concept, json, { writing: true, record });
  return { fits: r.fits, problems: r.problems, problem: r.problem, waiting: r.waiting };
}

/**
 * The findings of the rule named `name` over `items`, each with `rule` set to the rule's name, thrown by no one: graph
 * add-to-concept's tolerate keeps the ones it may let through and throws the rest (ADR dlist-watchlist/0001 Decision 7).
 * checkElements and checkRule throw from it, so the three can't drift.
 */
async function findingsOf(read, name, items) {
  const { findRule } = require('../../rules');
  const rule = findRule(name);
  if (!rule) throw new Error(`the rule ${name} isn't loaded`);
  const found = await rule.violations(items, read);
  return (found || []).map((f) => ({ ...f, rule: rule.name }));
}

// ── tolerate (ADR dlist-watchlist/0001 Decisions 2, 5 and 7; ADR dlist-watchlist/0002 Decision 8) ──
/** The refusals tolerate lets through: a misfit of the schema, and a value an enumerated field doesn't allow. */
const TOLERABLE = Object.freeze(['invalid-fields', 'value-not-allowed']);
const RULE10 = 'enumerated-value-allowed';
/** A refusal's closing "Nothing changed.", which is false once tolerate has saved the change (ADR 0001 Amendment 1, item 1). */
const NOTHING_CHANGED = /\s*Nothing changed\.\s*$/;

/**
 * A finding tolerate kept, as the answer lists it and the entry records it: its rule, its code, the concept whose
 * schema or whose enumerated field's link found it, the refusal's words without their closing sentence (nothing inside
 * them is touched), and its problems: enumerated-value-allowed's is about one field.
 */
function toleratedOf(f) {
  const message = String(f.message).replace(NOTHING_CHANGED, '');
  return {
    rule: f.rule,
    code: f.code,
    concept: f.concept,
    message,
    problems: f.rule === RULE10 ? [{ path: f.field, message }] : (Array.isArray(f.problems) ? f.problems : []),
  };
}

/**
 * Each [rule name, items] of `runs`, in order, every rule run whatever the one before it found: the first finding whose
 * code isn't TOLERABLE is thrown, with rule set, as checkElements throws it; every other is answered, toleratedOf each.
 */
async function tolerateFindings(read, runs) {
  const found = [];
  for (const [name, items] of runs) {
    const these = await findingsOf(read, name, items);
    const stop = these.find((f) => !TOLERABLE.includes(f.code));
    if (stop) {
      const { refusal } = require('../../refusal');
      throw refusal(stop.code, stop.message, { rule: stop.rule });
    }
    found.push(...these);
  }
  return found.map(toleratedOf);
}

/** One misfit tolerate let through, as graph add-to-concept and graph update-node answer it (Decision 8). */
const TOLERATED_ITEM = Object.freeze({
  type: 'object',
  required: ['rule', 'code', 'concept', 'message', 'problems'],
  properties: {
    rule: { type: 'string', enum: ['element-fits-schema', RULE10], description: 'The rule whose refusal tolerate set aside' },
    code: { type: 'string', enum: [...TOLERABLE], description: 'The refusal it would have been' },
    concept: { type: 'string', description: "The tapestryKey of the concept whose schema, or whose enumerated field's link, found it: the section it is about" },
    message: { type: 'string', description: "The refusal's words, at most 20 problems and then how many more, without the refusal's closing \"Nothing changed.\"" },
    problems: { type: 'array', items: PROBLEM, description: "Every problem: element-fits-schema's, each a field and what is wrong; enumerated-value-allowed's, one, the field and its values" },
  },
});

/**
 * Throw `found`'s first finding, or with `every` one refusal joining every finding's message, its code the first's.
 * `wayOn`, a sentence, ends the refusal when every finding it names is one tolerate lets through, so it never names
 * tolerate for a refusal tolerate wouldn't save (ADR dlist-watchlist/0002 Decision 6). The refusal carries every problem of the
 * findings it names as `problems` (detailsOf; ADR tapestry-explorer-change/0004 Decision 7).
 */
function throwFindings(found, every, wayOn, inputOf = null) {
  if (!found.length) return;
  const { refusal } = require('../../refusal');
  const named = every ? found : [found[0]];
  const message = named.map((x) => x.message).join(' ');
  const way = typeof wayOn === 'string' && wayOn && named.every((x) => TOLERABLE.includes(x.code)) ? ` ${wayOn}` : '';
  const abouts = Array.isArray(found[0].problems) ? found[0].problems.map(aboutOf) : [];
  const input = typeof inputOf === 'function' ? inputOf(found[0], abouts) : null;
  const problems = named.flatMap(detailsOf);
  throw refusal(found[0].code, `${message}${way}`, { rule: found[0].rule, ...(typeof input === 'string' && input ? { input } : {}), ...(problems.length ? { problems } : {}) });
}

/**
 * Run the rule element-fits-schema over `items` and throw its first finding as the write path throws a guard's, with
 * `rule` set (src/operations/write.js, step 2): each element write calls it in apply, once it has built the JSON it
 * would store (Decisions 12 and 16). With `every`, the refusal's message joins every finding's, so a change that
 * breaks two concepts' sections names the problems of both; its code is the first finding's (ADR 0021 Decision 11).
 * With `wayOn`, throwFindings ends it with that sentence when tolerate would save the change. With `inputOf`, a
 * function of the finding thrown, the refusal's `input` is what it returns, when that is text; left out, or when it
 * returns null, the refusal names no input, as before (story graph-operations-first-slice #67, AC3). inputOf's second
 * argument lists, for each of the finding's problems in order, what it is about, { keyword, field }, or null when that
 * isn't known (second read, Left 7).
 */
async function checkElements(read, items, { every = false, wayOn = null, inputOf = null } = {}) {
  throwFindings(await findingsOf(read, 'element-fits-schema', items), every, wayOn, inputOf);
}

/**
 * Run the rule named `name` over `items` and throw its first finding, or with `every` one refusal joining every
 * finding's message, its code the first's, as checkElements does for element-fits-schema (ADR
 * graph-operations-first-slice/0019 Decision 8). Each element write calls it for enumerated-value-allowed right after
 * checkElements, over the same items. `wayOn` is checkElements'.
 */
async function checkRule(read, name, items, { every = false, wayOn = null } = {}) {
  throwFindings(await findingsOf(read, name, items), every, wayOn);
}

module.exports = {
  MAX_LISTED, TOP, schemaOf, readSchema, problemsOf, problemOf, problemDetail, listProblems, judge, sharing, sharedOf, fits, tapestryJsonOf, validatorOf, findingsOf, checkElements, checkRule, recordCarried,
  TOLERABLE, toleratedOf, tolerateFindings, TOLERATED_ITEM, isWordHeader, ownKeys,
};
