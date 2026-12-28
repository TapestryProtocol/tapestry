'use strict';
/**
 * What graph enumerate, graph unenumerate and the rule enumerated-value-allowed share (catalog §2, Properties and
 * schema; story graph-operations-first-slice #19; ADR graph-operations-first-slice/0019 and its Amendments 1 and 2).
 *
 * A link is one ENUMERATES from a source concept's superset to one of a concept's property nodes, carrying only its
 * type (Decision 1). The property's values are then the source's elements: each value is `tapestry:<tapestryKey>`,
 * naming one element of the source that counts from the owner's point of view (Decision 6). Nothing about the values
 * is kept, in the link, the property's piece or the schema node. The rule enumerated-value-allowed, the rulebook's rule
 * 10, asks the graph whenever an element write stores a value (Decision 7), so the values follow the source however it
 * changes, and whoever changes it (CLAUDE.md, principle 3).
 *
 *   REF, refOf(value)                   a value's form, and the tapestryKey it names, or null (Decision 6)
 *   holdsReference(piece)               'one' or 'list' for a piece that can hold a reference, else null (Decision 4)
 *   acceptsReference(piece)             whether the piece, compiled alone with rule 4's ajv options, accepts one, or a
 *                                       list of as many different ones as its minItems asks, at most 10,000
 *   sourceRefusal({ oKey, supersets })  the refusal a header gives as a source, reserved-source or no-superset, or
 *                                       null; sourceOf and graph list-concepts' asSource share it (ADR
 *                                       tapestry-explorer-change/0016 Decision 4)
 *   sourceOf(read, key)                 the source, { concept, name, uuid, superset }, or a refusal (Decision 3)
 *   linksInto(read, property)           every ENUMERATES into a property: its start, and the start's concept
 *   linkNode(link, headers)             the node a refusal names for a link's start: its concept's header and name, or
 *                                       the start's (ADR tapestry-explorer-change/0016 Decisions 2 and 5)
 *   keywordsOf(piece)                   the keywords that refuse a reference, own then items', each once, or null when
 *                                       none can be named (ADR tapestry-explorer-change/0016 Decision 5)
 *   enumeratedFieldsOf(read, concept)   rule 10's first read: the concept's enumerated properties, each chain's path;
 *                                       over a read _schemas.js's sharing made, read once for each concept and kept in
 *                                       its store (ADR graph-operations-first-slice/0091 Decision 1)
 *   judgeValues(read, pairs, pov)       rule 10's second read: which references are allowed, all in one UNWIND
 *   schemaFieldsOf(read, concept)       rule 10's other first read: the concept's fields firmware's form of the link
 *                                       makes enumerated (story #123); kept in sharing's store as the first read is
 *   sourceElementsOf(read, superset, pov)  a firmware-form source's elements, each with the JSON the writes read and
 *                                       whether it counts (story #123); kept in sharing's store
 *   readsDestination(d)                 whether rule 10 reads a firmware-form link with this destinationPath
 *   check(read, items, { fields, schemaFields, pov })  rule 10's findings for items { concept, json }, given its first
 *                                       reads' fields of both forms; two options a guard leaves off, headers and codes
 *                                       (story #60)
 *   allowedOf(read, superset, pov)      the elements a value may name, the first 50 by tapestryKey (Decision 9)
 *   valuesReport(read, concept, fields, pov, place)  the property's concept's elements, judged by rule 10 (Decision
 *                                       9), with forProperty, the entries for the linked property at place (ADR
 *                                       tapestry-explorer-change/0016 Decision 5)
 *   the refusals' declarations (Amendment 1), their words (say), and SOURCE, ALLOWED, VALUES and LETTERS_ENUM; and
 *   ENUMERATED_FIELD with say.enumeratedField, graph update-property's refusal of a change that would leave a linked
 *   property unable to hold a reference (ADR tapestry-explorer-change/0016 Decision 2)
 *
 * The format of a property's values (story graph-operations-first-slice #136, ADR graph-operations-first-slice/0136):
 * x-tapestry.valuesFrom in the property's own schema, a path into the source's JSON that starts with the source's key,
 * such as rabbitBreed.slug. A value is then the text a counted element holds there, with no fallback to a slug or a name.
 * With none, a value is tapestry:<tapestryKey>, as before.
 *   formatOf(piece), withFormat(piece, format)   the setting read, and written or (null) taken out, in place
 *   textAt(view, format)                the text an element's JSON holds at a format, or null
 *   schemaProblemOf(doc, source, format)  why the source's schema doesn't promise the field (Decision 3, points 1 to 3), or null
 *   valueProblemOf(elements, format)    the counted elements with no value, or with one another has (point 4), or null
 *   pieceProblemOf(piece, elements, format)  why the property can't hold the values (point 5), or null
 *   formatProblem(read, { ... })        all of them, in order: { code, message, nodes } or null
 *   viewsOf(read, keys)                 those nodes, each with the JSON the writes read
 *   holdersOf(read, header, fields, { wanted, texts, without, limit })  the concept's elements that hold a value `wanted`
 *                                       picks out: every one, or as many as `limit` rows give
 *   lockSources(tx, read, items)        the lock on the header of each source an item's readable values name (Decision 5)
 *
 * Firmware's form of the link (story graph-operations-first-slice #123, ADR graph-operations-first-slice/0122 and its
 * Amendment 1): an ENUMERATES from a source concept's superset into a concept's JSON schema node, carrying sourcePath
 * and destinationPath, as firmware install writes its own. Rule 10 reads it beside graph enumerate's form. The field is
 * the value at destinationPath in an item's JSON; a value is allowed when it is a string equal to one an element of the
 * source gives that counts from the owner's point of view: what the element's JSON holds at sourcePath when that is
 * text that isn't empty, a number or a boolean, as text (an empty string there gives no value); else the slug of its
 * first section other than word and graphContext; else its name. The JSON is the json tag with the sections kept
 * beside it laid over, as the writes read it, never the derived cache. The link into word.wordTypes isn't read (Decision 3), nor one from a set, nor one with no destinationPath.
 * graph enumerate, graph describe-concept and _removal.js read graph enumerate's form alone (enumeratedFieldsOf).
 *
 * Like the other _*.js modules, it opens nothing when it loads: firmware's relationship names, ajv, the config and the
 * assistant's key are required when first called. It never signs, publishes or reads a secret key.
 */

const { KEY_BODY_LOWER } = require('../../../lib/tapestry-key-shape');
const { refusal } = require('../../refusal');
const R = require('../../reads');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_schemas');
const EL = require('./_elements');
const P = require('./_properties');
const { topOf, isTop, typed } = require('./_tops');

/** A value: tapestry: and a tapestryKey as the graph mints one, lowercase, in the UUID's 8-4-4-4-12 form (Decision 6). */
const REF = new RegExp(`^tapestry:(${KEY_BODY_LOWER})$`);
/** The reference a piece must accept (Decision 4). Every reference is 45 characters long, as this one is. */
const SAMPLE = 'tapestry:00000000-0000-4000-8000-000000000000';
/** `n` references, each naming a different key, SAMPLE first: what a list piece is tried with (Amendment 2, item 1). */
const samples = (n) => Array.from({ length: n }, (_, i) => `tapestry:00000000-0000-4000-8000-${i.toString(16).padStart(12, '0')}`);
/** The most elements the allowed list and the report name, and the most the report judges, as the property writes' report (Decision 9). */
const MAX_LISTED = P.MAX_LISTED;
const LIMIT = P.LIMIT;
/** How far the allowed list counts: one past the most the report judges, so 10,001 says "more than 10,000". */
const COUNTED = LIMIT + 1;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);
const count = (n) => Number(n).toLocaleString('en-US');
/** A value as a message shows it: as JSON, shortened past 80 characters. */
const show = (v) => { const s = JSON.stringify(v === undefined ? null : v); return s.length > 80 ? `${s.slice(0, 77)}…` : s; };

// ── the refusals (Decision 2; Amendment 1, item 1: each is 409, as the refusals of its kind are) ──
const D = (code, status, when) => Object.freeze({ code, status, when });
const NOT_ENUMERABLE = D('not-enumerable', 409, "A property that can't hold a reference: its type is neither string nor a list of types whose only one other than null is string, and it isn't a list (type array) whose items have such a type. graph update-property changes its type");
const REFUSES_REFERENCES = D('refuses-references', 409, "A property whose own schema would refuse every tapestry:<tapestryKey> value: its own enum or const, a pattern or a length a reference (45 characters) can't meet, or any other keyword that leaves no reference, such as a list's maxItems of 0 or a not, on the property or on a list's items; or a piece that doesn't compile on its own. A list is tried with as many different references as its minItems asks, and a minItems above 10,000, the most it tries, is refused. A format never refuses one. The refusal names each keyword that refuses, read from the check (one inside anyOf, oneOf, allOf, not or if by the outermost), and graph update-property, to take it out first");
const ENUMERATED_ELSEWHERE = D('enumerated-elsewhere', 409, 'A property already linked to another source: an ENUMERATES runs into it from another concept\'s superset, or from a set. A property has one source; the refusal names that start, its concept when it is a superset, and graph unenumerate, which takes the link out first');
const RESERVED_SOURCE = D('reserved-source', 409, 'A source keyed word or graphContext, whose class threads reach nearly every node');
const NO_SUPERSET = D('no-superset', 409, 'A source with no superset, or more than one, so no one class thread holds the elements a value may name');
const ENUMERATED_FIELD = D('enumerated-field', 409, 'A change that would leave a property with a source unable to hold a reference: one an ENUMERATES runs into, whose new type, list item type or other keywords `graph enumerate` would refuse at link time (not-enumerable or refuses-references). graph unenumerate takes the link out first');

// The refusals of a format (ADR graph-operations-first-slice/0136 Decision 3).
const UNKNOWN_FORMAT = D('unknown-format', 409, "A format that is neither tapestryKey nor the path of a text field of the source: its JSON Schema has no such path, the path doesn't start with the source's key, or what is there doesn't have type string");
const FORMAT_NOT_DEPENDABLE = D('format-not-dependable', 409, "A format whose field doesn't name each element of the source once: a step of the path isn't required, the field isn't listed in x-tapestry.unique beside it, or, among the elements that count from the owner's point of view, some have no text there or share it, which nodes names, at most 50");
const REFUSES_VALUES = D('refuses-values', 409, "A property whose own schema refuses a value the source gives in that format; nodes names the elements whose values it refuses, at most 50. graph update-property changes it");

/** The format that is no format: values are tapestry:<tapestryKey>. */
const BY_KEY = 'tapestryKey';

// ── a value, and a piece that can hold one (Decisions 4 and 6) ──
/** The tapestryKey a value names, or null when it isn't a reference: a name, a slug, an address, a bare or an uppercase key. */
function refOf(value) {
  const m = typeof value === 'string' ? REF.exec(value) : null;
  return m ? m[1] : null;
}

/** Whether a type is string, or a list of types whose members other than null are string alone (Decision 4). */
function isStringType(t) {
  if (t === 'string') return true;
  if (!Array.isArray(t)) return false;
  const others = t.filter((x) => x !== 'null');
  return others.length > 0 && others.every((x) => x === 'string');
}

/** 'one' for a piece that holds one reference, 'list' for a list (type array) of them, null for one that can hold none (Decision 4). */
function holdsReference(piece) {
  if (!isObject(piece)) return null;
  if (isStringType(piece.type)) return 'one';
  if (piece.type === 'array' && isObject(piece.items) && isStringType(piece.items.type)) return 'list';
  return null;
}

/**
 * The keywords that refuse the sample, from ajv's errors on it (Amendment 2, item 2) → { own, items }, each named once,
 * in ajv's order. An error's keyword is the first of its schemaPath, or the second under #/items/, which is the items':
 * so a keyword inside anyOf, oneOf, allOf, not or if is named by the outermost, then and else are named as if, and
 * contains names itself.
 */
function refusingKeywords(errors) {
  const own = [];
  const items = [];
  for (const e of Array.isArray(errors) ? errors : []) {
    const path = String((e && e.schemaPath) || '').replace(/^[^#]*#/, '').split('/').filter(Boolean);
    const inItems = path[0] === 'items' && path.length > 1;
    let kw = inItems ? path[1] : path[0] || (e && e.keyword);
    if (typeof kw !== 'string' || !kw) continue;
    if (kw === 'then' || kw === 'else') kw = 'if';
    const to = inItems ? items : own;
    if (!to.includes(kw)) to.push(kw);
  }
  return { own, items };
}

/**
 * The piece tried with references (Decision 4; Amendment 2, items 1 and 2): compiled alone with rule 4's ajv options
 * (_schemas.js's validatorOf), which load no formats, so a format never refuses one (Amendment 1, item 2), and checked
 * against one reference, or for a list against max(1, minItems) different ones. → { accepts: true }, or { accepts:
 * false } with why: problem, when the piece doesn't compile alone; tooMany, a list's minItems above the LIMIT tried; or
 * own and items, the keywords that refuse what was tried, and tried, how many references that was.
 */
function tryReference(piece) {
  const v = X.validatorOf(piece);
  if (v.problem) return { accepts: false, problem: v.problem };
  const list = holdsReference(piece) === 'list';
  const tried = list && Number.isInteger(piece.minItems) && piece.minItems > 1 ? piece.minItems : 1;
  if (tried > LIMIT) return { accepts: false, tooMany: tried };
  const r = v.check(list ? samples(tried) : SAMPLE);
  return r.fits ? { accepts: true } : { accepts: false, tried, list, ...refusingKeywords(r.errors) };
}

/** Whether the piece accepts a reference, or for a list a list of as many different ones as its minItems asks (tryReference). */
function acceptsReference(piece) {
  return tryReference(piece).accepts === true;
}

/** The keywords that refuse a reference (tryReference), its own then its items', each once; null when the piece accepts one, doesn't compile alone, or asks for too many. */
function keywordsOf(piece) {
  const t = tryReference(piece);
  if (t.accepts || t.problem || t.tooMany) return null;
  return [...new Set([...(t.own || []), ...(t.items || [])])];
}
const listed = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// ── the format of a property's values (ADR graph-operations-first-slice/0136 Decisions 1 and 3) ──
/** The format a property's schema names, or null for tapestry:<tapestryKey>. */
function formatOf(piece) {
  const said = isObject(piece) && isObject(piece['x-tapestry']) ? piece['x-tapestry'].valuesFrom : null;
  return typeof said === 'string' && said.length > 0 && said !== BY_KEY ? said : null;
}

/** The piece with `format` as its setting, or, for null, with the setting taken out, and an x-tapestry left empty with it. */
function withFormat(piece, format) {
  const own = isObject(piece['x-tapestry']) ? piece['x-tapestry'] : {};
  const { valuesFrom, ...rest } = own;
  if (format) piece['x-tapestry'] = { ...rest, valuesFrom: format };
  else if (valuesFrom !== undefined) {
    if (Object.keys(rest).length) piece['x-tapestry'] = rest;
    else delete piece['x-tapestry'];
  }
  return piece;
}

/** The text an element's JSON holds at a format, or null when there is none: no other field stands in for it. */
function textAt(view, format) {
  const [first, ...rest] = format.split('.');
  const v = valueAt(view, first, rest);
  return typeof v === 'string' && v.length > 0 ? v : null;
}

const nodesNamed = (elements) => elements.slice(0, MAX_LISTED).map((e) => ({ tapestryKey: e.key, name: e.name, author: null }));

/** Decision 3's points 1 to 3: why the source's JSON Schema `doc` doesn't promise a text of its own at `format`, or null. */
function schemaProblemOf(doc, source, format) {
  const steps = format.split('.');
  const no = (code, message) => ({ code, message });
  const from = conceptOf(source);
  if (!isObject(doc)) return no(UNKNOWN_FORMAT.code, `${from}, has no JSON Schema that can be read, so nothing says what ${format} holds`);
  if (steps.length < 2 || steps[0] !== source.oKey) return no(UNKNOWN_FORMAT.code, `A format is a path that starts with the source's key, here ${source.oKey}, such as ${source.oKey}.slug, and ${show(format)} doesn't. For values given as tapestry:<tapestryKey>, the format is ${BY_KEY}`);
  let at = doc;
  const parents = [];
  for (const k of steps) {
    if (!isObject(at) || !isObject(at.properties) || !has(at.properties, k)) return no(UNKNOWN_FORMAT.code, `The JSON Schema of ${from}, has no ${format}. graph describe-concept lists its fields`);
    parents.push(at);
    at = at.properties[k];
  }
  if (!isObject(at) || at.type !== 'string') return no(UNKNOWN_FORMAT.code, `${format} in ${from}, has type ${show(isObject(at) ? at.type : undefined)}, and a format's field is text (type string)`);
  for (let i = 0; i < steps.length; i += 1) {
    if (!Array.isArray(parents[i].required) || !parents[i].required.includes(steps[i])) {
      return no(FORMAT_NOT_DEPENDABLE.code, `${steps.slice(0, i + 1).join('.')} isn't required in ${from}, so an element may have no ${format}. ${i ? 'graph update-property with required: true changes that' : 'graph set-schema changes that'}`);
    }
  }
  const last = steps[steps.length - 1];
  const own = parents[parents.length - 1]['x-tapestry'];
  if (!isObject(own) || !Array.isArray(own.unique) || !own.unique.includes(last)) {
    return no(FORMAT_NOT_DEPENDABLE.code, `x-tapestry.unique of ${steps.slice(0, -1).join('.')} in ${from}, doesn't list ${last}, so two elements may share a ${format}. graph set-schema adds it`);
  }
  return null;
}

/** Decision 3's point 4: the counted elements with no text at `format`, else those that share one, or null. */
function valueProblemOf(elements, format) {
  const counted = elements.filter((e) => e.counts);
  const without = counted.filter((e) => textAt(e.view, format) === null);
  if (without.length) return { code: FORMAT_NOT_DEPENDABLE.code, nodes: nodesNamed(without), message: `${someOf(without)} no text at ${format}. graph update-node gives ${without.length === 1 ? 'it' : 'each'} one` };
  const byText = new Map();
  for (const e of counted) { const v = textAt(e.view, format); byText.set(v, [...(byText.get(v) || []), e]); }
  const shared = [...byText.entries()].filter(([, es]) => es.length > 1);
  if (!shared.length) return null;
  return { code: FORMAT_NOT_DEPENDABLE.code, nodes: nodesNamed(shared.flatMap(([, es]) => es)), message: `${shared.slice(0, 5).map(([v, es]) => `${namesOf(es)} share the ${format} ${show(v)}`).join('; ')}${shared.length > 5 ? `; and ${shared.length - 5} more values are shared` : ''}. graph update-node gives each its own` };
}
const namesOf = (es) => `${listed(es.slice(0, 5).map((e) => (e.name ? `"${e.name}"` : e.key)))}${es.length > 5 ? ` and ${es.length - 5} more` : ''}`;
const someOf = (es) => `${namesOf(es)} ${es.length === 1 ? 'has' : 'have'}`;

/** Decision 3's point 5: why a property with schema `piece` can't hold the values the counted elements give, or null. */
function pieceProblemOf(piece, elements, format) {
  const kind = holdsReference(piece);
  if (!kind) return { code: NOT_ENUMERABLE.code, message: `It holds ${show(isObject(piece) ? piece.type : undefined)}, which is neither text nor a list of text` };
  const v = X.validatorOf(kind === 'list' ? piece.items : piece);
  if (v.problem) return { code: REFUSES_VALUES.code, message: `Its schema doesn't compile on its own (${v.problem}), so no value can be tried against it` };
  const refused = elements.filter((e) => e.counts).map((e) => ({ e, text: textAt(e.view, format) })).filter((x) => x.text !== null)
    .map((x) => ({ ...x, r: v.check(x.text) })).filter((x) => !x.r.fits);
  if (!refused.length) return null;
  const { own } = refusingKeywords(refused[0].r.errors);
  return {
    code: REFUSES_VALUES.code,
    nodes: nodesNamed(refused.map((x) => x.e)),
    message: `Its ${kind === 'list' ? "items' " : ''}${own.length ? listed(own) : 'schema'} refuses ${listed(refused.slice(0, 5).map((x) => show(x.text)))}${refused.length > 5 ? ` and ${count(refused.length - 5)} more` : ''}, which ${refused.length === 1 ? 'an element' : 'elements'} of the source ${refused.length === 1 ? 'gives' : 'give'}. graph update-property changes it`,
  };
}

/**
 * Decision 3, whole: why `format` can't be the format of a property with schema `piece` whose values come from `source`,
 * its header { key, oKey, names }, through `superset` → { code, message, nodes? }, or null when it can.
 */
async function formatProblem(read, { format, piece, source, superset, pov }) {
  const { schema } = await X.schemaOf(read, source.key);
  const bySchema = schemaProblemOf(schema, source, format);
  if (bySchema) return bySchema;
  const elements = await sourceElementsOf(read, superset, pov);
  return valueProblemOf(elements, format) || pieceProblemOf(piece, elements, format);
}

// ── the reads ──
const SUPERSETS = (INIT) => `MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(s:Superset)
  RETURN DISTINCT s.tapestryKey AS key`;
/** Every ENUMERATES into a node, with its start, and the concept whose header the start is the superset of. */
const LINKS_INTO = (ENUM, INIT) => `MATCH (p:TapestryNode {tapestryKey: $key})<-[:${ENUM}]-(s)
  OPTIONAL MATCH (s)<-[:${INIT}]-(h)
  WHERE h:ConceptHeader OR h:ListHeader
  RETURN s.tapestryKey AS start, s.uuid AS uuid, s.name AS name, labels(s) AS labels, h.tapestryKey AS concept`;
/**
 * Rule 10's first read (Decision 7): each ENUMERATES from a superset to a property that reaches the concept's primary
 * property by IS_A_PROPERTY_OF, and each link of the chains above it, a property and one of its parents, from which
 * enumeratedFieldsOf puts the chains back together. A parent that isn't a property node, such as a JSON schema node,
 * ends no chain, and an ENUMERATES that ends at a JSON schema node, as firmware install writes its own, is no property's.
 * The property's json tag comes too, for the format its schema names (ADR graph-operations-first-slice/0136 Decision 4).
 */
const FIELDS = (T) => `MATCH (h:TapestryNode {tapestryKey: $concept})
  MATCH ${topOf(T)}
  WHERE ${isTop(T)}
  MATCH (sup:Superset)-[:${T.ENUM}]->(p:Property)-[:${T.MEMBER}*1..${P.MAX_DEPTH + 1}]->(pp)
  MATCH (p)-[:${T.MEMBER}*0..${P.MAX_DEPTH}]->(a:Property)-[:${T.MEMBER}]->(up)
  WHERE a <> pp AND ${typed()}
  OPTIONAL MATCH (sup)<-[:${T.INIT}]-(src)
  WHERE src:ConceptHeader OR src:ListHeader
  OPTIONAL MATCH (p)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
  RETURN DISTINCT p.tapestryKey AS property, sup.tapestryKey AS superset, src.tapestryKey AS source, pp.tapestryKey AS root,
         a.tapestryKey AS node, a.name AS name, up.tapestryKey AS up, t.value AS json`;
/**
 * Rule 10's second read (Decision 7): for each pair { key, superset }, whether the key names a node (not a change entry
 * or a tag), whether the superset's class thread reaches it, down through any sets below the superset to an element,
 * and whether it counts from the point of view, all in one UNWIND. `trust` is reads.js's fragment for n, carrying pair
 * and held. The thread is walked up from n, each node above it taken once before it is matched to the superset, so
 * Neo4j walks each node once and a loop costs what a chain does (story graph-operations-first-slice #102, ADR
 * graph-operations-first-slice/0102 Decision 14).
 */
const JUDGE = (T, trust) => `UNWIND $pairs AS pair
  OPTIONAL MATCH (n:TapestryNode {tapestryKey: pair.key})
  WHERE NOT n:GraphChange AND NOT n:NostrEventTag
  WITH pair, n, EXISTS { MATCH (n)<-[:${T.TERM}]-()<-[:${T.PROP}*0..]-(s:TapestryNode) WITH DISTINCT s, pair WHERE s.tapestryKey = pair.superset } AS held
  ${trust}
  RETURN pair.key AS key, pair.superset AS superset, n.tapestryKey AS found, coalesce(n.tapestryValue, n.name) AS name,
         n.uuid AS address, held, counts`;
/** The elements the superset's class thread reaches that count from the point of view, as list-elements reads them. */
const ALLOWED_READ = (T, trust) => `MATCH (s:TapestryNode {tapestryKey: $superset})-[:${T.PROP}*0..]->()-[:${T.TERM}]->(e)
  WITH DISTINCT e
  WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
  ${trust}
  WHERE counts
  RETURN ${R.nodeColumns('e')}
  ORDER BY tapestryKey
  LIMIT ${COUNTED}`;
/**
 * Rule 10's other first read (story #123, Amendment 1 item 5): each ENUMERATES from a superset into the concept's JSON
 * schema node, as firmware install writes its own, with the link's two paths and the superset's concept header.
 * schemaFieldsRead keeps those whose destinationPath it reads.
 */
const SCHEMA_FIELDS = (T) => `MATCH (h:TapestryNode {tapestryKey: $concept})<-[:${T.SCHEMA}]-(js:JSONSchema)<-[r:${T.ENUM}]-(sup:Superset)
  OPTIONAL MATCH (sup)<-[:${T.INIT}]-(src)
  WHERE src:ConceptHeader OR src:ListHeader
  RETURN DISTINCT sup.tapestryKey AS superset, src.tapestryKey AS source, r.sourcePath AS sourcePath, r.destinationPath AS destinationPath`;
/**
 * A firmware-form link's source (story #123, Amendment 1 items 1 to 4): every element the superset's class thread
 * reaches, each once, with its json tag, the sections kept beside it, its name and whether it counts from the point of
 * view (reads.js's trust test). Every element, not the first few: a stored list of each source's values replaces this
 * read once a source is large enough to need one (Amendment 1, item 12).
 */
const SOURCE_ELEMENTS = (T, trust) => `MATCH (s:TapestryNode {tapestryKey: $superset})-[:${T.PROP}*0..]->()-[:${T.TERM}]->(e)
  WITH DISTINCT e
  WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
  ${trust}
  OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
  WITH e, counts, head(collect(t.value)) AS json
  RETURN e.tapestryKey AS key, coalesce(e.tapestryValue, e.name) AS name, json, e.tapestryOwnSections AS own, counts`;
const NAMES = `MATCH (n:TapestryNode)
  WHERE n.tapestryKey IN $keys
  RETURN n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name`;

/**
 * The refusal a concept header gives as a source (ADR tapestry-explorer-change/0016 Decision 4): reserved-source when
 * it is keyed word or graphContext (EL.RESERVED_KEYS), else no-superset when it has no superset or more than one, else
 * null. sourceOf takes both of its refusals from it, and graph list-concepts' asSource, so the two can't differ.
 */

/**
 * The source a tapestryKey names (Decision 3) → { concept, name, uuid, superset }: a concept header, ConceptHeader or
 * ListHeader, by any author, firmware's included, with one superset. Refuses unknown-concept for a key that names no
 * node or one that isn't a header (for a superset or a set, naming the headers whose class threads reach it, the key
 * to pass), reserved-source for a header keyed word or graphContext, and no-superset.
 */
function sourceRefusal({ oKey, supersets }) {
  if (EL.RESERVED_KEYS.includes(oKey)) return RESERVED_SOURCE.code;
  if (supersets !== 1) return NO_SUPERSET.code;
  return null;
}

async function sourceOf(read, key) {
  const node = await S.nodeOf(read, key);
  const isHeader = !!node && (node.labels.includes('ConceptHeader') || node.labels.includes('ListHeader'));
  if (!isHeader) {
    const reaching = node && S.kindOf(node) !== 'other' ? await EL.conceptsReaching(read, key) : [];
    throw refusal(P.UNKNOWN_CONCEPT.code, say.unknownSource(key, node, reaching), { input: 'source' });
  }
  const [h] = await K.headersByKey(read, [key]);
  if (sourceRefusal({ oKey: h.oKey, supersets: 1 }) === RESERVED_SOURCE.code) throw refusal(RESERVED_SOURCE.code, say.reservedSource(h), { input: 'source' });
  const { INIT } = K.rel();
  const supersets = [...new Set((await read(SUPERSETS(INIT), { key })).map((r) => r.key).filter((k) => typeof k === 'string'))].sort();
  if (sourceRefusal({ oKey: h.oKey, supersets: supersets.length }) === NO_SUPERSET.code) throw refusal(NO_SUPERSET.code, say.noSuperset(h, supersets), { input: 'source' });
  return { concept: key, name: h.names.singular || null, uuid: h.uuid || null, superset: supersets[0] };
}

/**
 * Every ENUMERATES into the node keyed `property`, one for each start, by the start's tapestryKey → [{ start, uuid,
 * name, superset, set (whether the start is a superset, or a set), concept (the header of the concept it is the
 * superset of, or null) }]. Read whatever made the link: graph enumerate, today's route, or a set as its start.
 */
async function linksInto(read, property) {
  const { ENUM, INIT } = K.rel();
  const byStart = new Map();
  for (const r of await read(LINKS_INTO(ENUM, INIT), { key: property })) {
    if (typeof r.start !== 'string') continue;
    if (!byStart.has(r.start)) {
      const labels = Array.isArray(r.labels) ? r.labels : [];
      byStart.set(r.start, { start: r.start, uuid: typeof r.uuid === 'string' ? r.uuid : null, name: typeof r.name === 'string' ? r.name : null, superset: labels.includes('Superset'), set: labels.includes('Set') && !labels.includes('Superset'), concepts: new Set() });
    }
    if (typeof r.concept === 'string') byStart.get(r.start).concepts.add(r.concept);
  }
  return [...byStart.values()]
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
    .map(({ concepts, ...l }) => ({ ...l, concept: [...concepts].sort()[0] || null }));
}

/**
 * The node a refusal names for a link (ADR tapestry-explorer-change/0016 Decisions 2 and 5) → { tapestryKey, name,
 * author: null }: the header of the concept the start is the superset of, and its name, when headers holds it; else the
 * start's own key and name.
 */
function linkNode(link, headers) {
  const h = link.concept && headers ? headers.get(link.concept) : null;
  if (h) return { tapestryKey: h.key, name: (h.names && h.names.singular) || null, author: null };
  return { tapestryKey: link.start, name: link.name || null, author: null };
}

/**
 * Rule 10's first read (Decision 7): the enumerated properties of the concept keyed `concept` → [{ property, path,
 * superset, source, format }], one for each chain: the property's key, the keys from the concept's section down to it, the
 * superset its ENUMERATES starts at, that superset's concept header (null for none), and the format of its values (null
 * for tapestry:<tapestryKey>). A chain runs through property
 * nodes only, from the property to the concept's primary property; a property with more than one chain is judged at
 * each, and one linked from two supersets at each (Decision 7). A concept with none answers [] after this one read.
 * Over a function _schemas.js's sharing made, the fields come from its store: read the first time the concept is asked
 * for, and kept for as long as the function lives; a read that failed isn't kept, so the next ask reads again (ADR
 * graph-operations-first-slice/0091 Decisions 1 and 3). Over any other read, it reads each time.
 */
async function enumeratedFieldsOf(read, concept) {
  const store = X.sharedOf(read);
  if (!store) return fieldsRead(read, concept);
  if (!store.fields.has(concept)) {
    const reading = fieldsRead(read, concept);
    store.fields.set(concept, reading);
    reading.catch(() => { if (store.fields.get(concept) === reading) store.fields.delete(concept); });
  }
  return store.fields.get(concept);
}

/** The schema a property node's json tag holds, or null. */
function pieceOfTag(raw) {
  const { json } = F.readJson(raw);
  return isObject(json) && isObject(json.property) && isObject(json.property.schema) ? json.property.schema : null;
}

/** enumeratedFieldsOf's read, made each time it is called. */
async function fieldsRead(read, concept) {
  const T = K.rel();
  const groups = new Map();
  for (const r of await read(FIELDS(T), { concept })) {
    if (![r.property, r.superset, r.root, r.node, r.up].every((x) => typeof x === 'string')) continue;
    const id = `${r.property} ${r.superset} ${r.root}`;
    if (!groups.has(id)) groups.set(id, { property: r.property, superset: r.superset, root: r.root, format: null, sources: new Set(), ups: new Map(), names: new Map() });
    const g = groups.get(id);
    if (typeof r.source === 'string') g.sources.add(r.source);
    if (g.format === null) g.format = formatOf(pieceOfTag(r.json));
    if (!g.ups.has(r.node)) g.ups.set(r.node, new Set());
    g.ups.get(r.node).add(r.up);
    g.names.set(r.node, typeof r.name === 'string' ? r.name : '');
  }
  const out = [];
  for (const g of groups.values()) {
    const source = [...g.sources].sort()[0] || null;
    // Up from the property, one parent at a time; a parent that is no property of the read (a JSON schema node, as
    // Grok Bots' project has today) ends no chain, and a node already on the chain isn't walked again.
    const walk = (node, below, seen) => {
      for (const up of [...(g.ups.get(node) || [])].sort()) {
        const path = [g.names.get(node), ...below];
        if (up === g.root) out.push({ property: g.property, path, superset: g.superset, source, format: g.format });
        else if (g.ups.has(up) && !seen.has(up) && path.length < P.MAX_DEPTH) walk(up, path, new Set([...seen, up]));
      }
    };
    walk(g.property, [], new Set([g.property]));
  }
  const order = (f) => `${f.path.join('\u0000')}\u0001${f.superset}`;
  return out.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0));
}

/**
 * Rule 10's second read (Decision 7): each pair { key, superset } judged → Map('<key>|<superset>' → { found, name,
 * address, held, counts }): whether a node has the key, its name and address, whether the superset's class thread
 * reaches it, and whether it counts from the point of view `pov` (reads.js's trust test). No pairs, no read.
 */
async function judgeValues(read, pairs, pov) {
  const out = new Map();
  if (!pairs.length) return out;
  const T = K.rel();
  const rows = await read(JUDGE(T, R.trust('n', ['pair', 'held'])), { pairs, ...R.trustParams(pov) });
  for (const r of rows) {
    const id = `${r.key}|${r.superset}`;
    const now = { found: typeof r.found === 'string', name: typeof r.name === 'string' && r.name ? r.name : null, address: typeof r.address === 'string' && r.address ? r.address : null, held: r.held === true, counts: r.counts === true };
    const was = out.get(id);
    // A node read twice, as two NostrUser nodes for one author give it, counts when either row does.
    out.set(id, was ? { ...now, held: was.held || now.held, counts: was.counts || now.counts } : now);
  }
  return out;
}

// ── firmware's form of the link (story #123; ADR 0122 Decision 1, Amendment 1) ──
/** The destinationPath rule 10 doesn't read: word-types-hold-concept-keys is in charge of word.wordTypes (Decision 3). */
const NOT_READ = Object.freeze(['word.wordTypes']);
/** Whether rule 10 reads a firmware-form link with this destinationPath: text that isn't empty, and not NOT_READ's. */
const readsDestination = (d) => typeof d === 'string' && d.length > 0 && !NOT_READ.includes(d);

/**
 * Rule 10's other first read (story #123, Amendment 1 items 5 and 7): the fields of the concept keyed `concept` that
 * firmware's form of the link makes enumerated → [{ destination, path, sourcePath, superset, source }], one for each
 * link it reads: `destination` the destinationPath, `path` its keys, `sourcePath` (null when the link has none, and the
 * stand-ins give the values), the superset the link starts at, and that superset's concept header (null for none). A
 * link from a node that isn't a superset, into word.wordTypes, or with no destinationPath, isn't one. A concept with
 * none answers [] after this one read. Over a read _schemas.js's sharing made, read once for each concept and kept in
 * its store, as enumeratedFieldsOf's are (ADR graph-operations-first-slice/0091 Decisions 1 and 3).
 */
async function schemaFieldsOf(read, concept) {
  const store = X.sharedOf(read);
  if (!store || !(store.schemaFields instanceof Map)) return schemaFieldsRead(read, concept);
  if (!store.schemaFields.has(concept)) {
    const reading = schemaFieldsRead(read, concept);
    store.schemaFields.set(concept, reading);
    reading.catch(() => { if (store.schemaFields.get(concept) === reading) store.schemaFields.delete(concept); });
  }
  return store.schemaFields.get(concept);
}

/** schemaFieldsOf's read, made each time it is called. */
async function schemaFieldsRead(read, concept) {
  const groups = new Map();
  for (const r of await read(SCHEMA_FIELDS(K.rel()), { concept })) {
    if (typeof r.superset !== 'string' || !readsDestination(r.destinationPath)) continue;
    const sourcePath = typeof r.sourcePath === 'string' && r.sourcePath.length > 0 ? r.sourcePath : null;
    const id = `${r.superset}\u0000${r.destinationPath}\u0000${sourcePath || ''}`;
    if (!groups.has(id)) groups.set(id, { destination: r.destinationPath, path: r.destinationPath.split('.'), sourcePath, superset: r.superset, sources: new Set() });
    if (typeof r.source === 'string') groups.get(id).sources.add(r.source);
  }
  const order = (f) => `${f.destination}\u0001${f.superset}\u0001${f.sourcePath || ''}`;
  return [...groups.values()]
    .map(({ sources, ...f }) => ({ ...f, source: [...sources].sort()[0] || null }))
    .sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0));
}

/**
 * The elements of the source whose superset is keyed `superset` (story #123, Amendment 1 items 1 to 4) → [{ key, name,
 * view, counts }]: `view` the JSON the writes read, its json tag (inline or through its LMDB reference) with the
 * sections kept beside it laid over, or null when it can't be read; `counts` whether it counts from the point of view
 * `pov`. Over a read _schemas.js's sharing made, read once for each superset and point of view and kept in its store; a
 * read that failed isn't kept.
 */
async function sourceElementsOf(read, superset, pov) {
  const store = X.sharedOf(read);
  if (!store || !(store.sourceElements instanceof Map)) return sourceElementsRead(read, superset, pov);
  const id = `${superset}\u0000${JSON.stringify(R.trustParams(pov))}`;
  if (!store.sourceElements.has(id)) {
    const reading = sourceElementsRead(read, superset, pov);
    store.sourceElements.set(id, reading);
    reading.catch(() => { if (store.sourceElements.get(id) === reading) store.sourceElements.delete(id); });
  }
  return store.sourceElements.get(id);
}

/** sourceElementsOf's read, made each time it is called. */
async function sourceElementsRead(read, superset, pov) {
  const byKey = new Map();
  for (const r of await read(SOURCE_ELEMENTS(K.rel(), R.trust('e')), { superset, ...R.trustParams(pov) })) {
    if (typeof r.key !== 'string') continue;
    const was = byKey.get(r.key);
    // An element read twice, as two NostrUser nodes for one author give it, counts when either row does.
    if (was) { was.counts = was.counts || r.counts === true; continue; }
    byKey.set(r.key, { key: r.key, name: typeof r.name === 'string' && r.name ? r.name : null, view: viewOf(r), counts: r.counts === true });
  }
  return [...byKey.values()];
}

/** The nodes keyed `keys` → [{ key, name, view }], `view` as sourceElementsOf gives it. */
async function viewsOf(read, keys) {
  if (!keys.length) return [];
  const rows = await read(
    `MATCH (e:TapestryNode)
     WHERE e.tapestryKey IN $keys
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     WITH e, head(collect(t.value)) AS json
     RETURN e.tapestryKey AS key, coalesce(e.tapestryValue, e.name) AS name, json, e.tapestryOwnSections AS own`,
    { keys },
  );
  return rows.map((r) => ({ key: r.key, name: typeof r.name === 'string' && r.name ? r.name : null, view: viewOf(r) }));
}

/** The rows holdersOf reads at a time. */
const HOLDERS = 10000;
/**
 * The elements of the concept with header { key, oKey }, everyone's but those keyed `without`, that hold at one of
 * `fields` a value `wanted(field, value)` picks out → { rows: the reads.js columns of each, more: whether the read was
 * cut }. `texts` are the values looked for: an element whose JSON is in the graph and holds none of them isn't read, unless
 * a text would be written another way in JSON. With `limit`, it reads that many rows and says whether there were more;
 * without one it reads on to the last, HOLDERS at a time by tapestryKey, so `more` is false and "none" means none.
 */
async function holdersOf(read, header, fields, { wanted, texts, without = [], limit = null, page = HOLDERS }) {
  const T = K.rel();
  // A tag may write a character past ASCII, a quote or a backslash as an escape, so such a text isn't looked for as it is.
  const plain = texts.every((t) => /^[\x20-\x7e]*$/.test(t) && !/["\\/]/.test(t));
  const held = (view, f) => { const v = valueAt(view, header.oKey, f.path); return Array.isArray(v) ? v : [v]; };
  const size = limit || page;
  const out = [];
  let after = '';
  for (;;) {
    const rows = await read(
      `MATCH (h:TapestryNode {tapestryKey: $concept})-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->()-[:${T.TERM}]->(e:TapestryNode)
       WITH DISTINCT e
       WHERE e.tapestryKey > $after AND NOT e.tapestryKey IN $keys
       OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
       WITH e, head(collect(t.value)) AS json
       WHERE $refs IS NULL OR json STARTS WITH 'lmdb:' OR size([r IN $refs WHERE coalesce(json, '') CONTAINS r OR coalesce(e.tapestryOwnSections, '') CONTAINS r]) > 0
       RETURN ${R.nodeColumns('e')}, json, e.tapestryOwnSections AS own
       ORDER BY e.tapestryKey
       LIMIT ${size + 1}`,
      { concept: header.key, keys: without, refs: plain ? texts : null, after },
    );
    out.push(...rows.slice(0, size).filter((r) => { const view = viewOf(r); return fields.some((f) => held(view, f).some((x) => wanted(f, x))); }));
    const more = rows.length > size;
    if (!more || limit) return { rows: out, more };
    after = rows[size - 1].tapestryKey;
  }
}

/**
 * The lock a write takes before rule 10 reads a source's readable values (ADR graph-operations-first-slice/0136 Decision
 * 5): on the header of each source whose format a field of `items`, { concept, json }, holds a value in, in key order. The
 * check at the end of a write takes the same one (src/operations/formats.js), so a rename and a new holder can't pass
 * each other. No such field, no lock.
 */
async function lockSources(tx, read, items) {
  const sources = new Set();
  for (const { concept, json } of items) {
    const fields = (await enumeratedFieldsOf(read, concept)).filter((f) => f.format && f.source);
    if (!fields.length) continue;
    const [h] = await K.headersByKey(read, [concept]);
    for (const f of fields) if (h && h.oKey && ![undefined, null].includes(valueAt(json, h.oKey, f.path))) sources.add(f.source);
  }
  for (const key of [...sources].sort()) await S.lockNode(tx, key);
}

/** An element's JSON as the writes read it (F.elementsOf's way), from its row, or null when it can't be read. */
function viewOf(row) {
  const beside = F.ownSectionsOf(row.own);
  if (beside.problem) return null;
  if (beside.sections && (row.json === null || row.json === undefined)) return F.overlaySections({}, beside.sections);
  const { json, problem } = F.readJson(row.json);
  if (problem || !isObject(json)) return null;
  return beside.sections ? F.overlaySections(json, beside.sections) : json;
}

/**
 * The value an element gives (Amendment 1, item 3): what its JSON holds at `sourcePath` when that is a string that
 * isn't empty, a finite number or a boolean, as text. An empty string there gives no value at all, as apply-enumerations
 * drops one (review round 2, finding 1). Otherwise the slug of its first section, other than word and graphContext,
 * whose slug is text that isn't empty; else its name. JSON that can't be read gives its name. Null when there is none.
 */
function valueOfElement(element, sourcePath) {
  const view = element.view;
  if (isObject(view)) {
    if (sourcePath) {
      const [first, ...rest] = sourcePath.split('.');
      const v = valueAt(view, first, rest);
      if (v === '') return null;
      if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean') return String(v);
    }
    for (const [k, section] of Object.entries(view)) {
      if (k === 'word' || k === 'graphContext') continue;
      if (isObject(section) && typeof section.slug === 'string' && section.slug.length > 0) return section.slug;
    }
  }
  return element.name;
}

/** The values a source's elements give at `sourcePath` → Map(value → whether an element that gives it counts). */
function valuesGiven(elements, sourcePath) {
  const out = new Map();
  for (const e of elements) {
    const v = valueOfElement(e, sourcePath);
    if (typeof v === 'string') out.set(v, out.get(v) === true || e.counts);
  }
  return out;
}

/** The values an element that counts gives, in order, of a Map(value → whether one does). */
const countedOf = (given) => [...given.entries()].filter(([, c]) => c).map(([v]) => v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** The value at a path under the concept's key in an element's JSON, or undefined; only own keys are read. */
function valueAt(json, oKey, path) {
  let v = has(json, oKey) ? json[oKey] : undefined;
  for (const k of path) {
    if (!has(v, k)) return undefined;
    v = v[k];
  }
  return v;
}

/**
 * Rule 10's check (Decision 7) of items { concept, json }, given `fields`, Map(concept → its enumerated fields, the
 * first read's), and the point of view `pov`. For each field of each item, the values it holds: a list's each on its
 * own; a null, as the field's value or as an item of a list, and a field left out, not judged (Amendment 2, item 3), so
 * a finding's values hold no null. Every reference is judged in one read; then one finding for each field
 * of each item that holds a value the link doesn't allow → [{ item, concept, code, field, values, source, message }],
 * `item` the item itself, `field` its place under the concept's key (bot.team.lead), `values` those not allowed, and
 * `source` { concept, name, superset }.
 *
 * Two options, both off unless asked for, so a guard's findings are as they were (story graph-operations-first-slice
 * #60, ADR graph-operations-first-slice/0060 Decision 4): `headers`, a Map, keeps each header it reads, and one already
 * there isn't read again; `codes: true` adds `reasons`, one for each value not allowed: not-a-reference,
 * names-no-node, not-in-source or not-counted.
 */
async function check(read, items, { fields, schemaFields = null, pov, headers: kept = null, codes: withCodes = false }) {
  const fieldsOf = (c) => (fields && typeof fields.get === 'function' && fields.get(c)) || [];
  const linksOf = (c) => (schemaFields && typeof schemaFields.get === 'function' && schemaFields.get(c)) || [];
  const list = (Array.isArray(items) ? items : []).filter((i) => isObject(i) && typeof i.concept === 'string' && (fieldsOf(i.concept).length || linksOf(i.concept).length));
  if (!list.length) return [];
  const concepts = [...new Set(list.map((i) => i.concept))];
  const sources = [...new Set(concepts.flatMap((c) => [...fieldsOf(c), ...linksOf(c)].map((f) => f.source)).filter((s) => typeof s === 'string'))];
  const headers = kept instanceof Map ? kept : new Map();
  const unread = [...new Set([...concepts, ...sources])].filter((k) => !headers.has(k));
  if (unread.length) for (const h of await K.headersByKey(read, unread)) headers.set(h.key, h);
  const held = [];
  const pairs = new Map();
  for (const item of list) {
    const h = headers.get(item.concept);
    if (!h || !h.oKey) continue;
    for (const field of fieldsOf(item.concept)) {
      const v = valueAt(item.json, h.oKey, field.path);
      if (v === undefined || v === null) continue;
      // A null is never judged, a list's item included: whether one may be there is rule 4's (Amendment 2, item 3).
      const values = Array.isArray(v) ? v.filter((x) => x !== null) : [v];
      if (!values.length) continue;
      held.push({ item, field, oKey: h.oKey, values });
      if (!field.format) for (const x of values) {
        const key = refOf(x);
        if (key) pairs.set(`${key}|${field.superset}`, { key, superset: field.superset });
      }
    }
  }
  // Firmware's form (story #123): each field's values; the sources they need are read below, each once.
  const linked = [];
  for (const item of list) {
    for (const link of linksOf(item.concept)) {
      const v = valueAt(item.json, link.path[0], link.path.slice(1));
      if (v === undefined || v === null) continue;
      const values = Array.isArray(v) ? v.filter((x) => x !== null) : [v];
      if (values.length) linked.push({ item, link, values });
    }
  }
  const judged = await judgeValues(read, [...pairs.values()], pov);
  // The sources whose elements' own values are read: firmware's form's, and a property's with a format (ADR 0136 Decision 4).
  const elements = new Map();
  for (const superset of [...new Set([...linked.map((l) => l.link.superset), ...held.filter((h) => h.field.format).map((h) => h.field.superset)])].sort()) elements.set(superset, await sourceElementsOf(read, superset, pov));
  const texts = new Map();
  const textsOf = ({ superset, format }) => {
    const id = `${superset}\u0000${format}`;
    if (!texts.has(id)) {
      const by = new Map();
      for (const e of elements.get(superset)) { const v = textAt(e.view, format); if (v !== null) by.set(v, by.get(v) === true || e.counts); }
      texts.set(id, by);
    }
    return texts.get(id);
  };
  const out = [];
  for (const { item, field, oKey, values } of held) {
    const src = field.source ? headers.get(field.source) || null : null;
    const name = src ? src.names.singular || null : null;
    const bad = [];
    const reasons = [];
    const codes = [];
    const allowed = field.format ? textsOf(field) : null;
    for (const x of values) {
      if (allowed) {
        if (allowed.get(x) === true) continue;
        bad.push(x);
        codes.push(allowed.has(x) ? 'not-counted' : 'not-a-source-value');
        reasons.push(allowed.has(x) ? say.givenUncounted(x, name || field.superset) : say.notGiven(x, name || field.superset));
        continue;
      }
      const key = refOf(x);
      const j = key ? judged.get(`${key}|${field.superset}`) : null;
      const [code, why] = !key ? ['not-a-reference', say.notAReference(x)]
        : !j || !j.found ? ['names-no-node', say.namesNoNode(x, key)]
          : !j.held ? ['not-in-source', say.notHeld(x, j, name || field.superset)]
            : !j.counts ? ['not-counted', say.notCounted(x, j, name || field.superset)] : [null, null];
      if (why) { bad.push(x); reasons.push(why); codes.push(code); }
    }
    if (!bad.length) continue;
    const place = P.placeOf(oKey, field.path);
    out.push({
      item,
      concept: item.concept,
      code: 'value-not-allowed',
      field: place,
      values: bad,
      ...(withCodes === true ? { reasons: codes } : {}),
      source: { concept: field.source, name, superset: field.superset },
      message: allowed
        ? say.notInFormat({ place, reasons, src, superset: field.superset, format: field.format, counted: countedOf(allowed) })
        : say.notAllowed({ place, reasons, src, superset: field.superset }),
    });
  }
  if (!linked.length) return out;
  const given = new Map();
  const givenBy = (link) => {
    const id = `${link.superset}\u0000${link.sourcePath || ''}`;
    if (!given.has(id)) given.set(id, valuesGiven(elements.get(link.superset) || [], link.sourcePath));
    return given.get(id);
  };
  for (const { item, link, values } of linked) {
    const src = link.source ? headers.get(link.source) || null : null;
    const name = src ? src.names.singular || null : null;
    const allowed = givenBy(link);
    const bad = [];
    const reasons = [];
    const codes = [];
    for (const x of values) {
      if (typeof x === 'string' && allowed.get(x) === true) continue;
      const uncounted = typeof x === 'string' && allowed.has(x);
      bad.push(x);
      codes.push(uncounted ? 'not-counted' : 'not-a-source-value');
      reasons.push(uncounted ? say.givenUncounted(x, name || link.superset) : say.notGiven(x, name || link.superset));
    }
    if (!bad.length) continue;
    const counted = countedOf(allowed);
    out.push({
      item,
      concept: item.concept,
      code: 'value-not-allowed',
      field: link.destination,
      values: bad,
      ...(withCodes === true ? { reasons: codes } : {}),
      source: { concept: link.source, name, superset: link.superset },
      message: say.notGivenBySource({ place: link.destination, reasons, src, superset: link.superset, sourcePath: link.sourcePath, counted }),
    });
  }
  return out;
}

/**
 * The elements a value may name (Decision 9): those the superset's class thread reaches that count from the point of
 * view, as graph list-elements lists a concept's by default → { count, elements: [{ node, name, address, value }], more }:
 * the first 50 by tapestryKey, and counted to 10,001. `value` is what a field that names the element holds: its text at
 * `format`, null when it has none, or, with no format, tapestry:<tapestryKey>.
 */
async function allowedOf(read, superset, pov, format = null) {
  const T = K.rel();
  const rows = await read(ALLOWED_READ(T, R.trust('e')), { superset, ...R.trustParams(pov) });
  const elements = rows.slice(0, MAX_LISTED).map((r) => {
    const n = R.nodeOf(r, pov.own);
    return { node: n.tapestryKey, name: n.name, address: n.address, value: null };
  });
  const values = await elementValues(read, elements.map((e) => e.node), format);
  for (const e of elements) e.value = values.get(e.node);
  return { count: rows.length, elements, more: rows.length > MAX_LISTED };
}

/** What a property whose values have `format` holds to name each of `keys` → Map(key → the value, or null for none). */
async function elementValues(read, keys, format) {
  if (!format) return new Map(keys.map((k) => [k, `tapestry:${k}`]));
  const by = new Map((await viewsOf(read, keys)).map((e) => [e.key, textAt(e.view, format)]));
  return new Map(keys.map((k) => [k, by.get(k) || null]));
}

/**
 * The report on the concept's elements (Decision 9), judged by rule 10's check from each element's JSON as
 * F.elementsOf gives it, the JSON the element writes check: everyone's elements, at most 10,000 of them (beyond says
 * when there are more), an element made since the last derive pass among them, named in tapestryKey order. `fields`
 * are the concept's enumerated fields, the rule's first read. → { judged, notAllowed: { count, elements: [{ node,
 * name, address, field, values }] }, forProperty: { field, count }, limit, beyond }, one entry for each element and
 * field, at most 50 named. forProperty counts the entries at `place`, the linked property's, over every element judged,
 * not only the 50 named (ADR tapestry-explorer-change/0016 Decision 5). It never refuses (AC3).
 */
async function valuesReport(read, concept, fields, pov, place) {
  // The concept's key is only for the marks' copies, which the report doesn't read.
  const found = await F.elementsOf(read, { key: concept, oKey: null }, LIMIT + 1);
  const beyond = found.length > LIMIT;
  const list = found.slice(0, LIMIT).sort((a, b) => String(a.key).localeCompare(String(b.key)));
  const items = list.filter((e) => isObject(e.json)).map((e) => ({ concept, json: e.json, key: e.key, uuid: e.uuid }));
  const findings = await check(read, items, { fields: new Map([[concept, fields]]), pov });
  const named = findings.slice(0, MAX_LISTED);
  const names = new Map();
  const keys = [...new Set(named.map((f) => f.item.key))];
  if (keys.length) for (const r of await read(NAMES, { keys })) if (!names.has(r.key)) names.set(r.key, typeof r.name === 'string' && r.name ? r.name : null);
  return {
    judged: items.length,
    notAllowed: {
      count: findings.length,
      elements: named.map((f) => ({ node: f.item.key, name: names.get(f.item.key) || null, address: f.item.uuid || null, field: f.field, values: f.values })),
    },
    forProperty: { field: place, count: findings.filter((f) => f.field === place).length },
    limit: LIMIT,
    beyond,
  };
}

// ── the words ──
const conceptOf = (h) => `${P.conceptLabel(h)}, whose tapestryKey is ${h.key}`;
const nodeLabel = (j) => (j.name ? `"${j.name}" (${j.address || 'no address'})` : (j.address || 'a node with no name'));
const say = {
  unknownProperty(key) {
    return refusal(P.UNKNOWN_PROPERTY.code, `No concept's property tree has a property with the tapestryKey ${key}: it names no node, a node that isn't a property, a concept's primary property (which isn't a field: a link ends at one of a concept's fields), or a property its concept's schema doesn't list, which bringing the concept's properties in line with its schema takes out. graph resolve turns a name into a key. Nothing changed.`, { input: 'property' });
  },
  notEnumerable(key, place, h, piece) {
    const t = isObject(piece) ? piece.type : undefined;
    const holds = t === 'array' ? `a list whose items ${isObject(piece.items) && piece.items.type !== undefined ? `have type ${show(piece.items.type)}` : 'have no type'}` : `type ${show(t)}`;
    return `The property ${key}, ${place} in ${P.conceptLabel(h)}, holds ${holds}, so it can't hold a reference, tapestry:<tapestryKey>. A field linked to another concept is a string, or a list of types whose only one other than null is string, or a list whose items are strings. Change its type first with graph update-property, or link another field. Nothing changed.`;
  },
  refusesReferences(key, place, h, piece) {
    // What refuses, read from the check itself (Amendment 2, item 2).
    const t = tryReference(piece);
    const head = `The property ${key}, ${place} in ${P.conceptLabel(h)},`;
    if (t.problem) return `${head} has a schema that doesn't compile on its own, as enumerate tries it with a reference (${t.problem}), so no reference can be checked against it. Change it first with graph update-property so that it compiles alone, then link it. Nothing changed.`;
    if (t.tooMany) return `${head} is a list whose minItems asks for at least ${count(t.tooMany)} references, and enumerate tries a list of at most ${count(LIMIT)} references, as many as its report judges, so it doesn't link one it can't try. Change it first with graph update-property, where '{"minItems": null}' takes minItems out, or give it a minItems of ${count(LIMIT)} or less, then link it. Nothing changed.`;
    const own = t.own || [];
    const items = t.items || [];
    const kw = [...own.map((k) => `its ${k}`), ...items.map((k) => `its items' ${k}`)];
    const what = kw.length ? `${listed(kw)} ${kw.length === 1 ? 'leaves' : 'leave'}` : 'its schema leaves';
    const tried = t.list ? `, in a list of ${t.tried === 1 ? 'one' : `${count(t.tried)} different ones, as its minItems asks`}` : '';
    // update-property's schema input takes out a keyword given as null, and replaces items whole.
    const how = [
      ...own.map((k) => `'{"${k}": null}' takes ${k} out`),
      ...(items.length ? [`'{"items": {"type": "string"}}' gives the items again without what they had`] : []),
    ];
    const fix = how.length ? `change it first with graph update-property, where ${listed(how)}` : 'change it first with graph update-property';
    return `${head} has a schema that would refuse every reference: ${what} no tapestry:<tapestryKey> value it allows${tried} (a reference is 45 characters: tapestry: and a lowercase tapestryKey). A link makes its values the source's elements instead, so ${fix}, then link it. Nothing changed.`;
  },
  enumeratedElsewhere(key, place, links, headers) {
    const l = links[0];
    const h = l.concept ? headers.get(l.concept) : null;
    const node = S.describe({ key: l.start, name: l.name });
    const start = l.superset && h ? `${node}, the superset of ${conceptOf(h)}`
      : l.superset ? `the superset ${node}`
        : `${node}, ${l.set ? 'a set' : 'a node that is neither a superset nor a set'}, where no link to a concept starts: such a link starts at the concept's superset`;
    const more = links.length > 1 ? `, and from ${links.length - 1} more start${links.length > 2 ? 's' : ''}` : '';
    return `The property ${key}, ${place}, is already linked to another source: an ENUMERATES runs into it from ${start}${more}. A property has one source. Take that link out first with graph unenumerate, then link it again. Nothing changed.`;
  },
  unknownSource(key, node, reaching) {
    if (!node) return `No node of this graph has the tapestryKey ${key}, which source names. Name the source concept by its header's tapestryKey: graph resolve turns a name into one. Nothing changed.`;
    if (reaching.length) {
      const kind = S.kindOf(node) === 'superset' ? 'a superset' : 'a set';
      return `${S.describe(node)}, which source names, is ${kind}, not a concept header. A source is a concept, named by its header: pass ${reaching.length === 1 ? 'the header of its concept' : 'the header of one of the concepts whose class threads reach it'}, ${reaching.map((c) => c.concept).join(' or ')}. Nothing changed.`;
    }
    return `${S.describe(node)}, which source names, isn't a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in), so it has no elements for a value to name. Name the source concept by its header's tapestryKey. Nothing changed.`;
  },
  reservedSource(h) {
    return `${conceptOf(h)}, is keyed ${h.oKey}, whose class thread reaches nearly every node, so a value could name almost anything: it can't be a source. Link the property to a concept whose elements are the values it may hold. Nothing changed.`;
  },
  noSuperset(h, supersets) {
    return supersets.length
      ? `${conceptOf(h)}, has ${supersets.length} supersets (${supersets.join(', ')}), where a source has one: which class thread holds the elements a value may name isn't guessed. Nothing changed.`
      : `${conceptOf(h)}, has no superset, so no class thread holds elements for a value to name (BIBLE §10, rule 1). Nothing changed.`;
  },
  enumeratedField(key, place, h, node, piece) {
    const t = tryReference(piece);
    const kws = keywordsOf(piece);
    const why = !holdsReference(piece)
      ? `it would hold ${isObject(piece) && piece.type === 'array' ? `a list whose items ${isObject(piece.items) && piece.items.type !== undefined ? `have type ${show(piece.items.type)}` : 'have no type'}` : `type ${show(isObject(piece) ? piece.type : undefined)}`}, which can't hold a reference, tapestry:<tapestryKey> (not-enumerable)`
      : t.problem ? `its schema wouldn't compile on its own (${t.problem}), so no reference could be checked against it (refuses-references)`
        : t.tooMany ? `its minItems would ask for at least ${count(t.tooMany)} references, more than graph enumerate tries (refuses-references)`
          : `${kws && kws.length ? listed(kws) : 'its schema'} would refuse every tapestry:<tapestryKey> value (refuses-references)`;
    const src = node.name ? `"${node.name}" (${node.tapestryKey})` : node.tapestryKey;
    return `The property ${key}, ${place} in ${P.conceptLabel(h)}, takes its values from ${src}: an ENUMERATES runs into it. After this change ${why}, so graph enumerate would refuse it at link time. Take the link out first with graph unenumerate, then change the property. Nothing changed.`;
  },
  notAReference(x) {
    return `${show(x)} isn't a reference: a value is tapestry: and a node's tapestryKey, in lowercase, as the graph stores it`;
  },
  namesNoNode(x, key) {
    return `${show(x)} names no node: no node of this graph has the tapestryKey ${key} (a change entry or a tag isn't one)`;
  },
  notHeld(x, j, source) {
    return `${show(x)} names ${nodeLabel(j)}, which isn't an element of ${source}`;
  },
  notCounted(x, j, source) {
    return `${show(x)} names ${nodeLabel(j)}, an element of ${source} that doesn't count from the owner's point of view: its author isn't the instance's own, and the owner's web of trust doesn't score them above the verified cutoff`;
  },
  notGiven(x, source) {
    return typeof x === 'string'
      ? `${show(x)} isn't a value any element of ${source} gives`
      : `${show(x)} isn't text: a value is text equal to one an element of ${source} gives`;
  },
  givenUncounted(x, source) {
    return `${show(x)} is given only by elements of ${source} that don't count from the owner's point of view: their authors aren't the instance's own, and the owner's web of trust doesn't score them above the verified cutoff`;
  },
  notGivenBySource({ place, reasons, src, superset, sourcePath, counted }) {
    const values = reasons.length === 1 ? 'a value' : `${reasons.length} values`;
    const of = src ? conceptOf(src) : `the concept whose superset is ${superset}`;
    const at = sourcePath ? `each one's ${sourcePath}, else its slug, then its name` : "each one's slug, else its name";
    const singular = src ? src.names.singular || 'the source' : 'the source';
    const now = counted.length
      ? `The values allowed now: ${counted.slice(0, MAX_LISTED).map(show).join(', ')}${counted.length > MAX_LISTED ? `, and ${count(counted.length - MAX_LISTED)} more` : ''}.`
      : `${singular.charAt(0).toUpperCase()}${singular.slice(1)} has no element that counts from the owner's point of view, so no value is allowed yet.`;
    const lists = src ? `graph list-elements with concept ${src.key} lists the elements ${src.names.singular || 'it'} holds` : `graph list-elements with set ${superset} lists the elements it holds`;
    return `${place} holds ${values} its link doesn't allow: ${reasons.join('; ')}. Its link makes its values those given by the elements of ${of}: ${at}, from the owner's point of view. ${now} ${lists}, and graph create-element or graph add-to-concept there adds one that gives a value. Nothing changed.`;
  },
  /** A format enumerate can't set (ADR graph-operations-first-slice/0136 Decision 3). */
  badFormat(key, place, h, format, problem) {
    return `The values of the property ${key}, ${place} in ${P.conceptLabel(h)}, can't be given as ${format}. ${problem.message}. Nothing changed.`;
  },
  notInFormat({ place, reasons, src, superset, format, counted }) {
    const values = reasons.length === 1 ? 'a value' : `${reasons.length} values`;
    const of = src ? conceptOf(src) : `the concept whose superset is ${superset}`;
    const now = counted.length
      ? `The values allowed now: ${counted.slice(0, MAX_LISTED).map(show).join(', ')}${counted.length > MAX_LISTED ? `, and ${count(counted.length - MAX_LISTED)} more` : ''}.`
      : 'No element there gives a value that counts yet, so none is allowed.';
    return `${place} holds ${values} its link doesn't allow: ${reasons.join('; ')}. Its values are the ${format} of the elements of ${of}, from the owner's point of view. ${now} graph create-element there adds one. Nothing changed.`;
  },
  notAllowed({ place, reasons, src, superset }) {
    const values = reasons.length === 1 ? 'a value' : `${reasons.length} values`;
    const of = src ? conceptOf(src) : `the concept whose superset is ${superset}`;
    const lists = src ? `graph list-elements with concept ${src.key} lists the elements ${src.names.singular || 'it'} holds` : `graph list-elements with set ${superset} lists the elements it holds`;
    return `${place} holds ${values} its link doesn't allow: ${reasons.join('; ')}. Its link makes its values the elements of ${of}, from the owner's point of view, each given as tapestry:<tapestryKey>. graph resolve turns a name into its key, ${lists}, and graph create-element there adds one. Nothing changed.`;
  },
};

// ── the answers' shapes (Decision 10) ──
const NAMED = Object.freeze({
  type: 'object',
  required: ['node', 'name', 'address'],
  properties: {
    node: { type: 'string', description: "The element's tapestryKey" },
    name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name' },
    address: { type: 'string', nullable: true, description: 'Its nostr address, or null' },
  },
});
const SOURCE = Object.freeze({
  type: 'object',
  required: ['concept', 'name', 'superset'],
  description: "The source concept, whose elements the property's values name: its header's tapestryKey, its name, and the tapestryKey of its superset, where the ENUMERATES starts",
  properties: {
    concept: { type: 'string', description: "The tapestryKey of the source concept's header" },
    name: { type: 'string', nullable: true, description: 'Its name' },
    superset: { type: 'string', description: 'The tapestryKey of its superset, where the link starts' },
  },
});
const ALLOWED_ELEMENT = Object.freeze({
  ...NAMED,
  required: [...NAMED.required, 'value'],
  properties: { ...NAMED.properties, value: { type: 'string', nullable: true, description: "Exactly what the property holds to name it: tapestry:<tapestryKey>, or its text at the property's format; null when it has none there" } },
});
const FORMAT = Object.freeze({ type: 'string', nullable: true, description: "The format of the property's values: the path of the source's field that gives them, such as rabbitBreed.slug, or null when they are tapestry:<tapestryKey>" });
const ALLOWED = Object.freeze({
  type: 'object',
  required: ['count', 'elements', 'more'],
  description: `The elements a value may name, as they are now: those the source's class thread reaches that count from the owner's point of view, as graph list-elements lists the source by default. The values follow the source, so an element added to it later is allowed then too`,
  properties: {
    count: { type: 'integer', minimum: 0, description: `How many, counted to ${count(COUNTED)}: ${count(COUNTED)} means more than ${count(LIMIT)}` },
    elements: { type: 'array', items: ALLOWED_ELEMENT, description: `The first ${MAX_LISTED} by tapestryKey; graph list-elements on the source gives the rest` },
    more: { type: 'boolean', description: `Whether there are more than the ${MAX_LISTED} named` },
  },
});
const VALUES = Object.freeze({
  type: 'object',
  required: ['judged', 'notAllowed', 'forProperty', 'limit', 'beyond'],
  description: "The property's concept's elements, everyone's, each judged by its JSON as the element writes judge it, by the rule enumerated-value-allowed over every enumerated field of the concept: those whose values a link doesn't allow, which a later write to them is refused for until each value is a reference. None of it stops the call",
  properties: {
    judged: { type: 'integer', minimum: 0, description: "How many elements were judged: those whose JSON could be read" },
    notAllowed: {
      type: 'object',
      required: ['count', 'elements'],
      description: `One entry for each element and field holding a value a link doesn't allow, at most ${MAX_LISTED} named`,
      properties: {
        count: { type: 'integer', minimum: 0 },
        elements: {
          type: 'array',
          items: {
            type: 'object',
            required: [...NAMED.required, 'field', 'values'],
            properties: {
              ...NAMED.properties,
              field: { type: 'string', description: "The field, by its place under the concept's key, such as bot.project" },
              values: { type: 'array', items: { description: 'A value, as the element holds it' }, description: 'The values it holds that the link doesn\'t allow' },
            },
          },
        },
      },
    },
    forProperty: {
      type: 'object',
      required: ['field', 'count'],
      description: "The entries of notAllowed for the property this call linked: its place, and how many elements hold a value there the link doesn't allow",
      properties: {
        field: { type: 'string', description: "The property's place under the concept's key, as notAllowed's field is written" },
        count: { type: 'integer', minimum: 0, description: 'How many, over every element judged, not only those named' },
      },
    },
    limit: { type: 'integer', description: `The most elements one call judges, ${count(LIMIT)}` },
    beyond: { type: 'boolean', description: "Whether the concept has more elements than that, which weren't judged" },
  },
});
const LETTERS_ENUM = Object.freeze({
  type: 'object',
  required: ['addresses', 'searched'],
  description: "The instance's own letters that still claim a link this call took out: the relationship events that today's POST /api/normalize/enumerate, a route only the owner can call, signs. Nothing makes a link again from one; export retract (to come) is what takes a letter back",
  properties: {
    addresses: { type: 'array', items: { type: 'string' }, description: "Each such letter's address" },
    searched: { type: 'string', description: 'What the search covered, in words' },
  },
});

/** What the letters' search covers (Decision 5), as _memberships.js's LETTERS says it. */
const SEARCHED = "The instance's own relationship events among the elements of its relationship concept, through its class thread, that name a removed link's start, the property and ENUMERATES. One signed since the last firmware reinstall, as today's POST /api/normalize/enumerate signs one (only the owner can call that route), can be missing until a reinstall wires it into that concept";
const NOT_SEARCHED = 'Nothing: no link was taken out, so no letter was looked for';

module.exports = {
  REF, SAMPLE, MAX_LISTED, LIMIT, COUNTED, BY_KEY,
  UNKNOWN_FORMAT, FORMAT_NOT_DEPENDABLE, REFUSES_VALUES, FORMAT,
  formatOf, withFormat, pieceOfTag, textAt, schemaProblemOf, valueProblemOf, pieceProblemOf, formatProblem, elementValues, viewsOf, holdersOf, lockSources, nodesNamed, namesOf,
  NOT_ENUMERABLE, REFUSES_REFERENCES, ENUMERATED_ELSEWHERE, RESERVED_SOURCE, NO_SUPERSET, ENUMERATED_FIELD,
  SOURCE, ALLOWED, VALUES, LETTERS_ENUM, SEARCHED, NOT_SEARCHED,
  refOf, holdsReference, acceptsReference, keywordsOf, sourceRefusal, sourceOf, linksInto, linkNode, enumeratedFieldsOf, judgeValues, check, allowedOf, valuesReport,
  schemaFieldsOf, sourceElementsOf, readsDestination,
  say,
};
