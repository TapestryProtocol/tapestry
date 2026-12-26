'use strict';
/**
 * graph check-reduction-readiness: one word's readiness checklist for the tab "Node reduction", worked out in one read
 * (story node-reduction #1). Its own suite (ADR graph-operations-foundation/0001 Decision 12), run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/node-reduction/1-readiness-checklist.md
 *   ADR:   engineering-team/decisions/node-reduction/0001-readiness-checklist.md (Decisions 1 to 4)
 *   Plan:  engineering-team/stories/node-reduction/1-readiness-checklist.test-plan.md
 *
 * Stack-free, over test/helpers/wordGraph.js's seed for test/helpers/graphFake.js, extended here and nowhere else
 * (seedReadiness, below), so no other suite's seed changes. Every store entry goes into the run's own Tapestry LMDB
 * (graphOpsSuite.js's childEnv) before the run. The extension:
 *
 *   json schema          a concept whose superset holds thirteen of the seed's JSON Schema nodes as elements, so each
 *                        of them is a word with a JSON Schema node of its own (row 3). Its JSON Schema node's Tapestry
 *                        JSON asks for word.name and a jsonSchema object; its json tag also asks for graphContext, which
 *                        no JSON Schema node holds, so a row 3 read from json tags would fail every node.
 *   strict json schema   a concept that holds animal's and pair A's JSON Schema nodes. Its JSON Schema node has a usable
 *                        json tag that every node passes, and no Tapestry JSON: its checks could not be checked.
 *   loner                an element of crate, which has no JSON Schema node, with a Tapestry JSON.
 *
 * and these Tapestry JSONs of JSON Schema nodes, each { word, jsonSchema } unless it says otherwise:
 *
 *   irish setter's       looser than its json tag: irishSetter need not hold coat, so Spot passes it, where check-node,
 *                        reading the json tag, fails Spot (the schema comes from the Tapestry JSON, answers 3 and 8)
 *   dog's                stricter than its json tag: dog.breed must be irishSetter, so Rover fails it, where check-node
 *                        passes Rover
 *   animal's, word's, graph's, pair B's, hen's      the same schema as the json tag
 *   tapestry's           jsonSchema is a string, not an object
 *   pair A's             no jsonSchema member at all; the object itself, compiled as a schema, would pass twin
 *   tagless's            usable, though the node has no json tag
 *   torn's               none
 *   wrong's              a jsonSchema that doesn't compile
 *   egg's                a string, not an object (CR5's second run puts bytes the store can't decode under hen's)
 *   box's                usable; box's JSON Schema node is an element of no concept, so it has no JSON Schema of its own
 *
 * Plain gets a Tapestry JSON too. The hand answers below were judged with ajv 8 ({ allErrors: true, strict: false })
 * apart from the suite.
 *
 *   CR1  it is listed for an admin as a GET read for the owner and admins, with inputs node and pov alone and its
 *        refusals; /docs lists it; node is a required tapestryKey and pov is reads.js's
 *   CR2  the entries are list-validation-nodes' rows for the same word, in the same order, a concept with two JSON
 *        Schema nodes giving two; each names its JSON Schema node and its concept { tapestryKey, name, key }
 *   CR3  Spot: every row reads each JSON Schema from its node's Tapestry JSON, never its json tag: irish setter's passes
 *        where check-node fails it; the first row passes
 *   CR4  Rover: dog's Tapestry JSON is stricter than its json tag: "This node fits it" fails with the enum finding,
 *        where check-node passes; the first row fails with cause schemas
 *   CR5  row 1: no Tapestry JSON fails, cause missing; a string, or bytes the store can't decode, fail, cause
 *        unreadable; rows 2 and 3 then could not be checked, cause blocked, and row 4 is blocked by tapestryJson
 *   CR6  row 2: a jsonSchema that doesn't compile fails, cause no-compile, with the problem in words; a node with no json
 *        tag but a usable Tapestry JSON passes, and the word is checked against it
 *   CR7  the jsonSchema guard: a Tapestry JSON with no jsonSchema member, or one that isn't an object, fails row 2 with
 *        cause no-section and never passes, though the object itself would compile and pass the word
 *   CR8  row 3: its own JSON Schemas' checks, in schemaOrder, read from their own Tapestry JSON: passes; fails before
 *        unchecked, cause checks; unchecked, cause checks; no JSON Schema of its own, cause no-schemas; blocked
 *   CR9  row 4: blockedBy is the first that holds of tapestryJson, usable and word, with no check; a row 4 that runs
 *        carries the check of the word against its entry's JSON Schema
 *   CR10 the first row: fails no-json, unchecked unreadable-json, unchecked no-schemas, fails schemas, unchecked
 *        schemas, passes; failing and unchecked count row 4's outcomes, total the entries
 *   CR11 json is held, missing or unreadable; node is the key asked; pov is reads.js's, the owner's by default
 *   CR12 the answer's shape at every level, as Decision 1 fixes it, story node-reduction-verdict #1's members with it; each check a CHECK
 *   CR13 refusals, and every answer validates against the declared result
 *   CR14 it only reads, the store included
 *   CR15 the command prints the route's body; no 64-character hex; the catalog's §1 row after check-node's, and "At a
 *        glance" counts it among the graph reads
 *   CR16 _check.js exports validatorFor, one compiled validator for each schema text, beside checkOf
 *   CR17 Amendment 1, point 1: a relationship record with no Tapestry JSON and no json tag (check-node's noDocument):
 *        the first row could not be checked, cause no-document, and row 4 is blocked by word; with a json tag, no-json
 *   CR18 Amendment 1, points 3 and 4: the null fields of rows that pass or run, row 2's problem only with no-compile,
 *        a row 4 could not be checked only when blocked, a blocked row 3's zero counts and empty checks
 *
 * EXPECTED NOW: every test fails but its guards. src/operations/catalog/graph/check-reduction-readiness.js does not
 * exist yet, _check.js exports no validatorFor, and the catalog's §1 has no check-reduction-readiness row (ADR
 * node-reduction/0001 Decisions 1 and 4, Implementation notes). The guards pass today: check-node's verdicts from the
 * json tag (CR3, CR4, CR6), the store's own get throwing for the spoiled entry (CR5), the fallback compile passing
 * twin (CR7), and check-node reading the bare record as no-document and the tagged one as no-json (CR17).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedWord, putUndecodable, oldWordSchema, BUILT_AT } = require('../../helpers/wordGraph');
const { writeState } = require('../../helpers/graphFake');
const { seedLmdb } = require('../../helpers/fieldGraph');

const { ROOT, ADMIN, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-reduction-readiness');

const NAME = 'check-reduction-readiness';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const VN_ROUTE = '/api/tapestry/graph/list-validation-nodes';
const CK_ROUTE = '/api/tapestry/graph/check-node';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CHECK_JS = path.join(ROOT, 'src/operations/catalog/graph/_check.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const NODES = path.join(ROOT, 'src/operations/catalog/graph/_nodes.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR node-reduction/0001';
const INPUTS = ['node', 'pov'];
// reducible, data, propertyTree and propertyTreeMatch are story node-reduction-verdict #1's (ADR node-reduction-verdict/0001
// Decision 1); check-reduction-readiness-verdict.test.js holds what they say.
// `atoms` is story node-reduction-verdict #2's (ADR node-reduction-verdict/0002 Decision 4).
const ANSWER_KEYS = ['atoms', 'data', 'json', 'node', 'pov', 'reducible', 'schemas', 'word'];
const ENTRY_KEYS = ['concept', 'name', 'nodeFits', 'ownSchemas', 'propertyTree', 'propertyTreeMatch', 'tapestryJson', 'tapestryKey', 'usable'];
const ROW_KEYS = {
  tapestryJson: ['cause', 'outcome'],
  usable: ['cause', 'outcome', 'problem'],
  ownSchemas: ['cause', 'checks', 'failing', 'outcome', 'total', 'unchecked'],
  nodeFits: ['blockedBy', 'cause', 'check', 'outcome'],
};
const WORD_KEYS = ['cause', 'failing', 'outcome', 'total', 'unchecked'];
const CHECK_KEYS = ['cause', 'concept', 'findings', 'olderWordSchema', 'outcome', 'problem', 'schema'];
const OUTCOMES = ['passes', 'fails', 'unchecked'];
const WORDS_CHECKED = ['spot', 'rover', 'built-gone', 'hollow', 'twin', 'broken-held', 'broken-bare', 'garbled', 'plain', 'chicken', 'loner'];
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const keysOf = (x) => (x && typeof x === 'object' ? Object.keys(x).sort() : null);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner', route = ROUTE) => ({ id, method: 'GET', url: q(route, params), caller });

// ── the seed, extended for this suite alone ─────────────────────────────────────────────────────────────────────────

const $SCHEMA = 'https://json-schema.org/draft/2020-12/schema';
/** The concepts whose header key (oKey) each answer gives, by the seed's ids. */
const OKEYS = {
  word: 'word', animal: 'animal', dog: 'dog', 'irish-setter': 'irishSetter', graph: 'graph', tapestry: 'tapestry', pair: 'pair',
  'tagless-schema': 'taglessSchema', 'torn-schema': 'tornSchema', 'wrong-schema': 'wrongSchema', egg: 'egg', hen: 'hen', box: 'box',
  'json-schema': 'jsonSchema', 'strict-schema': 'strictJsonSchema', relationship: 'relationship',
};
/** The seed's JSON Schema nodes the concept json schema holds as elements; box's is not among them. */
const JSON_SCHEMA_MEMBERS = ['irish-setter-schema', 'dog-schema', 'animal-schema', 'word-schema', 'graph-schema', 'tapestry-schema',
  'pair-schema-a', 'pair-schema-b', 'tagless-schema-schema', 'torn-schema-schema', 'wrong-schema-schema', 'egg-schema', 'hen-schema'];
const STRICT_MEMBERS = ['animal-schema', 'pair-schema-a'];
/** The json schema concept's own JSON Schema, from its Tapestry JSON. */
const JSON_SCHEMA_SCHEMA = { type: 'object', required: ['word', 'jsonSchema'], properties: { word: { type: 'object', required: ['name'] }, jsonSchema: { type: 'object' } } };

function seedReadiness() {
  const seed = seedWord();
  const s = seed.state;
  const keys = { ...seed.keys };
  const names = { ...seed.names };
  const node = (id) => {
    const n = s.nodes.find((x) => x.props.tapestryKey === keys[id]);
    if (!n) throw new Error(`test bug: the seed has no node ${id}`);
    return n;
  };
  const add = (id, labels, props) => {
    const key = crypto.randomUUID();
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { ...props, tapestryKey: key } };
    s.nodes.push(n);
    if (id) { keys[id] = key; names[id] = props.tapestryValue || props.name || null; }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (n, props) => link(n, 'HAS_TAG', add(null, ['NostrEventTag'], props));
  const json = (n, value) => tag(n, { type: 'json', value: JSON.stringify(value) });
  /** A concept as wordGraph.js's concept() makes one: header with names and json tags, superset, JSON Schema node. */
  function concept(id, name, plural, oKey, schemaTag) {
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${TA}:${id}`, name, pubkey: TA });
    tag(h, { type: 'names', value: name, value1: plural });
    json(h, {
      word: { slug: `concept-header-for-the-concept-of-${plural.replace(/ /g, '-')}`, name: `concept header for the concept of ${plural}`, wordTypes: ['word', 'conceptHeader'] },
      conceptHeader: { oNames: { singular: name, plural }, oKeys: { singular: oKey, plural: `${oKey}s` } },
    });
    const sup = add(`${id}-superset`, ['NostrEvent', 'ListItem', 'Superset'], { kind: 39999, uuid: `39999:${TA}:${id}-superset`, name: `superset for the concept of ${plural}`, pubkey: TA });
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    const js = add(`${id}-schema`, ['NostrEvent', 'ListItem', 'JSONSchema'], { kind: 39999, uuid: `39999:${TA}:${id}-schema`, name: `JSON schema for the concept of ${plural}`, pubkey: TA });
    link(js, 'IS_THE_JSON_SCHEMA_FOR', h);
    json(js, { word: { slug: `json-schema-for-the-concept-of-${plural.replace(/ /g, '-')}`, name: `JSON schema for the concept of ${plural}`, wordTypes: ['word', 'jsonSchema'] }, jsonSchema: { $schema: $SCHEMA, ...schemaTag } });
    return { h, sup, js };
  }

  const jsonSchema = concept('json-schema', 'json schema', 'json schemas', 'jsonSchema', { type: 'object', required: ['word', 'jsonSchema', 'graphContext'] });
  for (const id of JSON_SCHEMA_MEMBERS) link(jsonSchema.sup, 'HAS_ELEMENT', node(id));
  const strict = concept('strict-schema', 'strict json schema', 'strict json schemas', 'strictJsonSchema', { type: 'object' });
  for (const id of STRICT_MEMBERS) link(strict.sup, 'HAS_ELEMENT', node(id));
  const loner = add('loner', ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${TA}:loner`, name: 'loner', pubkey: TA, tapestryJsonUpdatedAt: BUILT_AT });
  link(node('crate-superset'), 'HAS_ELEMENT', loner);

  const word = (id) => ({ slug: id, name: names[id] });
  /** A JSON Schema node's Tapestry JSON: { word, jsonSchema }, or `whole` as it stands. */
  const tj = (id, jsonSchema) => [keys[id], { word: word(id), jsonSchema: jsonSchema && typeof jsonSchema === 'object' && !Array.isArray(jsonSchema) ? { $schema: $SCHEMA, ...jsonSchema } : jsonSchema }];
  const whole = (id, data) => [keys[id], data];
  const mine = [
    tj('json-schema-schema', JSON_SCHEMA_SCHEMA),
    tj('irish-setter-schema', { type: 'object', required: ['irishSetter'], properties: { irishSetter: { type: 'object' } } }),
    tj('dog-schema', { type: 'object', required: ['dog'], properties: { dog: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, breed: { enum: ['irishSetter'] } } } } }),
    tj('animal-schema', { type: 'object', required: ['animal'], properties: { animal: { type: 'object' } } }),
    tj('word-schema', oldWordSchema()),
    tj('graph-schema', { type: 'object', properties: { graph: { type: 'object' } } }),
    tj('tapestry-schema', 'not an object'),
    whole('pair-schema-a', { word: word('pair-schema-a'), properties: { pair: { type: 'object' } } }),
    tj('pair-schema-b', { type: 'object', required: ['pair', 'graphContext'], properties: { pair: { type: 'object' }, graphContext: { type: 'object' } } }),
    tj('tagless-schema-schema', { type: 'object', required: ['word'] }),
    tj('wrong-schema-schema', { type: 'nonsense' }),
    whole('egg-schema', 'a string, not a Tapestry JSON'),
    tj('hen-schema', { type: 'object', properties: { hen: { type: 'object' } } }),
    tj('box-schema', { type: 'object', properties: { box: { type: 'object' } } }),
    whole('plain', { word: { slug: 'plain', name: 'plain' }, box: {} }),
    whole('loner', { word: { slug: 'loner', name: 'loner' } }),
  ];
  const entries = [...seed.entries, ...mine];
  return {
    state: s,
    keys,
    names,
    entries,
    tapestryJson: { ...seed.tapestryJson, ...Object.fromEntries(mine.map(([key, data]) => [Object.keys(keys).find((id) => keys[id] === key), data])) },
    validationNodes: seed.expected.validationNodes,
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
    storeIn(dir) { seedLmdb(dir, entries); },
  };
}

// ── the hand answers ────────────────────────────────────────────────────────────────────────────────────────────────

const ENUM_BREED = { keyword: 'enum', path: 'dog.breed', schemaPath: '#/properties/dog/properties/breed/enum', params: { allowedValues: ['irishSetter'] }, holds: 'goldenRetriever' };
const REQ_GRAPH_CONTEXT = { keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' } };
const REQ_JSON_SCHEMA = { keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'jsonSchema' } };
const TYPE_JSON_SCHEMA = { keyword: 'type', path: 'jsonSchema', schemaPath: '#/properties/jsonSchema/type', params: { type: 'object' } };

/** A check of row 3, by ids: the own JSON Schema node and its concept. `problemNames` asks for a problem naming that node. */
const own = (schema, concept, outcome, extra = {}) => ({ schema, concept, outcome, cause: null, findings: [], ...extra });
const JS = (outcome = 'passes', extra = {}) => own('json-schema-schema', 'json-schema', outcome, extra);
const STRICT = own('strict-schema-schema', 'strict-schema', 'unchecked', { cause: 'schema', problemNames: true });
const OWN_PASS = { outcome: 'passes', failing: 0, unchecked: 0, total: 1, checks: [JS()] };
const GOOD = { tj: 'passes', usable: 'passes', own: OWN_PASS };
const BLOCKED_AT_ROW_1 = (tj) => ({ tj, usable: 'blocked', own: 'blocked', fits: { blocked: 'tapestryJson' } });

/**
 * By word: json, the first row as [outcome, cause, failing, unchecked, total], and each entry as [schema id, concept id,
 * rows]. A row: tj passes, missing or unreadable; usable passes, no-section, no-compile or blocked; own a row 3 or
 * 'blocked' or 'no-schemas'; fits passes, { fails: findings } or { blocked: by }.
 */
const BUILT_GONE = {
  json: 'missing', word: ['fails', 'no-json', 0, 3, 3], schemas: [
    ['graph-schema', 'graph', { ...GOOD, fits: { blocked: 'word' } }],
    ['tapestry-schema', 'tapestry', { tj: 'passes', usable: 'no-section', own: { outcome: 'fails', cause: 'checks', failing: 1, unchecked: 0, total: 1, checks: [JS('fails', { findings: [TYPE_JSON_SCHEMA] })] }, fits: { blocked: 'usable' } }],
    ['word-schema', 'word', { ...GOOD, fits: { blocked: 'word' } }],
  ],
};
const WANT = {
  spot: {
    json: 'held', word: ['passes', null, 0, 0, 4], schemas: [
      ['irish-setter-schema', 'irish-setter', { ...GOOD, fits: 'passes' }],
      ['dog-schema', 'dog', { ...GOOD, fits: 'passes' }],
      ['animal-schema', 'animal', { tj: 'passes', usable: 'passes', own: { outcome: 'unchecked', cause: 'checks', failing: 0, unchecked: 1, total: 2, checks: [JS(), STRICT] }, fits: 'passes' }],
      ['word-schema', 'word', { ...GOOD, fits: 'passes' }],
    ],
  },
  rover: { json: 'held', word: ['fails', 'schemas', 1, 0, 1], schemas: [['dog-schema', 'dog', { ...GOOD, fits: { fails: [ENUM_BREED] } }]] },
  'built-gone': BUILT_GONE,
  hollow: BUILT_GONE,
  twin: {
    json: 'held', word: ['fails', 'schemas', 1, 1, 2], schemas: [
      ['pair-schema-a', 'pair', { tj: 'passes', usable: 'no-section', own: { outcome: 'fails', cause: 'checks', failing: 1, unchecked: 1, total: 2, checks: [JS('fails', { findings: [REQ_JSON_SCHEMA] }), STRICT] }, fits: { blocked: 'usable' } }],
      ['pair-schema-b', 'pair', { ...GOOD, fits: { fails: [REQ_GRAPH_CONTEXT] } }],
    ],
  },
  'broken-held': {
    json: 'held', word: ['unchecked', 'schemas', 0, 2, 3], schemas: [
      ['tagless-schema-schema', 'tagless-schema', { ...GOOD, fits: 'passes' }],
      ['torn-schema-schema', 'torn-schema', BLOCKED_AT_ROW_1('missing')],
      ['wrong-schema-schema', 'wrong-schema', { tj: 'passes', usable: 'no-compile', own: OWN_PASS, fits: { blocked: 'usable' } }],
    ],
  },
  'broken-bare': {
    json: 'missing', word: ['fails', 'no-json', 0, 3, 3], schemas: [
      ['tagless-schema-schema', 'tagless-schema', { ...GOOD, fits: { blocked: 'word' } }],
      ['torn-schema-schema', 'torn-schema', BLOCKED_AT_ROW_1('missing')],
      ['wrong-schema-schema', 'wrong-schema', { tj: 'passes', usable: 'no-compile', own: OWN_PASS, fits: { blocked: 'usable' } }],
    ],
  },
  garbled: { json: 'unreadable', word: ['unchecked', 'unreadable-json', 0, 1, 1], schemas: [['dog-schema', 'dog', { ...GOOD, fits: { blocked: 'word' } }]] },
  plain: { json: 'held', word: ['passes', null, 0, 0, 1], schemas: [['box-schema', 'box', { tj: 'passes', usable: 'passes', own: 'no-schemas', fits: 'passes' }]] },
  chicken: {
    json: 'held', word: ['unchecked', 'schemas', 0, 1, 2], schemas: [
      ['egg-schema', 'egg', BLOCKED_AT_ROW_1('unreadable')],
      ['hen-schema', 'hen', { ...GOOD, fits: 'passes' }],
    ],
  },
  loner: { json: 'held', word: ['unchecked', 'no-schemas', 0, 0, 0], schemas: [] },
};
/**
 * CR17's record, a relationship record of wordGraph.js's seed, with no Tapestry JSON (Amendment 1, point 1). Its JSON
 * Schema nodes: relationship's, which has no Tapestry JSON either, and word's.
 */
const RECORD_ENTRIES = [
  ['relationship-schema', 'relationship', BLOCKED_AT_ROW_1('missing')],
  ['word-schema', 'word', { ...GOOD, fits: { blocked: 'word' } }],
];
const WANT_RECORD = {
  bare: { json: 'missing', word: ['unchecked', 'no-document', 0, 2, 2], schemas: RECORD_ENTRIES },
  tagged: { json: 'missing', word: ['fails', 'no-json', 0, 2, 2], schemas: RECORD_ENTRIES },
};

// ── reading the answers ─────────────────────────────────────────────────────────────────────────────────────────────

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.schemas) && d.word && typeof d.word === 'object', `${id} answers { node, pov, json, word, schemas } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
const dataOf = (a, id) => { const x = a.req(id); assert(x.status === 200 && x.body && x.body.data, `guard: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 400)}`); return x.body.data; };

/** The store's entries in `dir`, each { updatedAt, data }, by key, read in a child of childEnv(dir). */
function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const key of store.listKeys(10000)) out[key] = store.get(key);
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedReadiness();
  const dir = tmp(`${NAME}-run-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const k = seed.keys;
  const unknown = crypto.randomUUID();
  const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: [
    ...WORDS_CHECKED.map((id) => get(id, { node: k[id], pov: 'everyone' })),
    ...WORDS_CHECKED.map((id) => get(`vn-${id}`, { node: k[id], pov: 'everyone' }, 'owner', VN_ROUTE)),
    ...['spot', 'rover', 'broken-held'].map((id) => get(`ck-${id}`, { node: k[id], pov: 'everyone' }, 'owner', CK_ROUTE)),
    get('rover-owner', { node: k.rover }),
    get('missing', { pov: 'everyone' }),
    get('unknown', { node: unknown }),
    get('entry', { node: k['change-entry'] }),
    get('malformed', { node: 'nope' }),
    get('unknown-input', { node: k.rover, concept: k.dog }),
    get('pov-house', { node: k.rover, pov: 'house' }),
    get('pov-admin', { node: k.rover, pov: ADMIN }),
    get('visitor', { node: k.rover }, 'visitor'),
    get('stranger', { node: k.rover }, 'stranger'),
    get('admin', { node: k.twin, pov: 'everyone' }, 'admin'),
    get('route-cli', { node: k.twin, pov: 'everyone' }),
    get('route-cli-refusal', { node: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], cli: [
    { id: 'cli', argv: ['graph', NAME, '--node', k.twin, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--node', unknown] },
  ] }] }, { dir }));
  MAIN = { a, seed, k, dir, file, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/** CR5's second run: chicken, with bytes the store can't decode under hen's JSON Schema node. */
let SPOILED = null;
function spoiled() {
  if (SPOILED) return SPOILED;
  const seed = seedReadiness();
  const k = seed.keys;
  const dir = tmp(`${NAME}-spoiled-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  putUndecodable(dir, [k['hen-schema']]);
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    let out;
    try { store.get(${JSON.stringify(k['hen-schema'])}); out = { threw: null }; } catch (err) { out = { threw: String(err && err.message) }; }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const gets = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
    get('chicken', { node: k.chicken, pov: 'everyone' }),
  ] }] }, { dir }));
  SPOILED = { a, seed, k, gets };
  return SPOILED;
}

/**
 * CR17's runs: record with no entry in the store, as check-node.test.js's CK22 builds it. Once with no json tag, so
 * check-node's noDocument holds, and once with a json tag, so it doesn't.
 */
let BARE = null;
function bare() {
  if (BARE) return BARE;
  const seed = seedReadiness();
  const k = seed.keys;
  const entries = seed.entries.filter(([key]) => key !== k.record);
  const state = JSON.parse(JSON.stringify(seed.state));
  const rec = state.nodes.find((n) => n.props.tapestryKey === k.record);
  const jsonTags = new Set(state.rels.filter((r) => r.from === rec.eid && r.type === 'HAS_TAG').map((r) => r.to)
    .filter((id) => { const tn = state.nodes.find((n) => n.eid === id); return tn && tn.props.type === 'json'; }));
  state.rels = state.rels.filter((r) => !(r.from === rec.eid && jsonTags.has(r.to)));
  const tagged = JSON.parse(JSON.stringify(state));
  const jtag = { eid: tagged.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { type: 'json', value: '{}', tapestryKey: crypto.randomUUID() } };
  tagged.nodes.push(jtag);
  tagged.rels.push({ eid: tagged.nextEid++, type: 'HAS_TAG', from: rec.eid, to: jtag.eid, props: {} });
  const runOf = (label, st) => {
    const dir = tmp(`${NAME}-${label}-`);
    const file = path.join(dir, 'graph.json');
    writeState(file, st);
    seedLmdb(dir, entries);
    return S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
      get('record', { node: k.record, pov: 'everyone' }),
      get('ck-record', { node: k.record, pov: 'everyone' }, 'owner', CK_ROUTE),
    ] }] }, { dir }));
  };
  BARE = { seed, k, bare: runOf('nodoc', state), tagged: runOf('tagged', tagged) };
  return BARE;
}

/** One finding against its hand form: keyword, path, schemaPath, params, and holds where the hand form has it. */
function findingIs(got, want, label) {
  const pick = (f) => ({ keyword: f.keyword, path: f.path, schemaPath: f.schemaPath, params: f.params, ...('holds' in want ? { holds: f.holds } : {}) });
  assert(got && same(pick(got), want), `${label}: the finding is ${canon(want)}, as ajv gives it; got ${canon(got)}`);
}
function findingsAre(got, want, label) {
  assert(Array.isArray(got) && got.length === want.length, `${label}: ${want.length} finding(s); got ${show(got).slice(0, 600)}`);
  want.forEach((w, i) => findingIs(got[i], w, `${label}, finding ${i + 1}`));
}

/** One row-3 check against its hand form, by ids. */
function ownCheckIs(got, want, seed, label) {
  const { keys, names } = seed;
  assert(got && same(keysOf(got), CHECK_KEYS), `${label}: a check of row 3 is _check.js's CHECK, ${show(CHECK_KEYS)} (${ADR} Decision 1); got ${show(keysOf(got))}`);
  assert(same(got.schema, { tapestryKey: keys[want.schema], name: names[want.schema] }), `${label}: its schema is ${want.schema}'s JSON Schema node; got ${show(got.schema)}`);
  assert(same(got.concept, { tapestryKey: keys[want.concept], name: names[want.concept], key: OKEYS[want.concept] }), `${label}: its concept is ${want.concept} { tapestryKey, name, key }; got ${show(got.concept)}`);
  assert(got.outcome === want.outcome && got.cause === want.cause, `${label}: ${want.outcome}, cause ${want.cause} (${ADR} Decision 3, row 3); got ${got.outcome}, cause ${show(got.cause)}`);
  findingsAre(got.findings, want.findings, label);
  if (want.problemNames) {
    assert(typeof got.problem === 'string' && got.problem.length > 0 && (got.problem.includes(keys[want.schema]) || got.problem.includes(names[want.schema])),
      `${label}: its own JSON Schema node has no Tapestry JSON, so its check is built as checkOf builds an unusable one, with a problem in words that name that node (${keys[want.schema]} or "${names[want.schema]}"), and its usable json tag is never read (${ADR} Decision 3, "Row 3's checks"); got ${show(got.problem)}`);
  }
}

/** An entry against its hand form. */
function entryIs(got, [schemaId, conceptId, want], seed, label) {
  const { keys, names } = seed;
  const at = `${label}, ${schemaId}`;
  assert(got && got.tapestryKey === keys[schemaId] && got.name === names[schemaId], `${at}: the entry names the JSON Schema node, { tapestryKey, name }; got ${show(got && { tapestryKey: got.tapestryKey, name: got.name })}`);
  assert(same(got.concept, { tapestryKey: keys[conceptId], name: names[conceptId], key: OKEYS[conceptId] }), `${at}: its concept { tapestryKey, name, key } (${ADR} Decision 2); got ${show(got.concept)}`);

  const r1 = got.tapestryJson || {};
  if (want.tj === 'passes') assert(r1.outcome === 'passes', `${at}: row 1 passes, the Tapestry LMDB holds its Tapestry JSON; got ${show(r1)}`);
  else assert(r1.outcome === 'fails' && r1.cause === want.tj, `${at}: row 1 fails, cause ${want.tj} (${ADR} Decision 3, row 1); got ${show(r1)}`);

  const r2 = got.usable || {};
  if (want.usable === 'passes') assert(r2.outcome === 'passes', `${at}: row 2 passes; got ${show(r2)}`);
  else if (want.usable === 'blocked') assert(r2.outcome === 'unchecked' && r2.cause === 'blocked', `${at}: row 2 could not be checked, cause blocked, since row 1 fails; got ${show(r2)}`);
  else {
    assert(r2.outcome === 'fails' && r2.cause === want.usable, `${at}: row 2 fails, cause ${want.usable} (${ADR} Decision 3, row 2); got ${show(r2)}`);
    if (want.usable === 'no-compile') assert(typeof r2.problem === 'string' && r2.problem.length > 0, `${at}: cause no-compile carries the problem in words; got ${show(r2.problem)}`);
  }

  const r3 = got.ownSchemas || {};
  if (want.own === 'blocked') assert(r3.outcome === 'unchecked' && r3.cause === 'blocked', `${at}: row 3 could not be checked, cause blocked, since row 1 fails; got ${show(r3).slice(0, 400)}`);
  else if (want.own === 'no-schemas') {
    assert(r3.outcome === 'unchecked' && r3.cause === 'no-schemas' && r3.total === 0 && same(r3.checks, []),
      `${at}: row 3 could not be checked, cause no-schemas, total 0 and no checks: the JSON Schema node has no JSON Schema of its own; got ${show(r3).slice(0, 400)}`);
  } else {
    const w = want.own;
    if (w.outcome === 'passes') assert(r3.outcome === 'passes', `${at}: row 3 passes; got ${show(r3).slice(0, 400)}`);
    else assert(r3.outcome === w.outcome && r3.cause === w.cause, `${at}: row 3 is ${w.outcome}, cause ${w.cause} (${ADR} Decision 3, row 3); got ${r3.outcome}, cause ${show(r3.cause)}`);
    assert(r3.failing === w.failing && r3.unchecked === w.unchecked && r3.total === w.total, `${at}: row 3 counts failing ${w.failing}, unchecked ${w.unchecked}, total ${w.total}; got ${show([r3.failing, r3.unchecked, r3.total])}`);
    assert(Array.isArray(r3.checks) && r3.checks.length === w.checks.length, `${at}: row 3 has ${w.checks.length} check(s), one for each of its own JSON Schema nodes; got ${show(r3.checks).slice(0, 400)}`);
    w.checks.forEach((c, i) => ownCheckIs(r3.checks[i], c, seed, `${at}, row 3's check ${i + 1}`));
  }

  const r4 = got.nodeFits || {};
  if (want.fits && want.fits.blocked) {
    assert(r4.outcome === 'unchecked' && r4.cause === 'blocked' && r4.blockedBy === want.fits.blocked && r4.check === null,
      `${at}: row 4 could not be checked, cause blocked, blockedBy ${want.fits.blocked}, the first that holds of tapestryJson, usable and word, and no check (${ADR} Decision 3, row 4); got ${show(r4).slice(0, 400)}`);
  } else {
    const outcome = want.fits === 'passes' ? 'passes' : 'fails';
    const c = r4.check;
    assert(r4.outcome === outcome, `${at}: row 4 ${outcome}; got ${show(r4).slice(0, 600)}`);
    assert(c && same(keysOf(c), CHECK_KEYS), `${at}: row 4 carries its check, _check.js's CHECK; got ${show(c).slice(0, 400)}`);
    assert(c.outcome === outcome && c.cause === null, `${at}: row 4's outcome is its check's, which ran (cause null); got ${show([c.outcome, c.cause])}`);
    assert(same(c.schema, { tapestryKey: keys[schemaId], name: names[schemaId] }) && same(c.concept, got.concept), `${at}: the check is against this entry's JSON Schema node and concept; got ${show([c.schema, c.concept])}`);
    findingsAre(c.findings, outcome === 'passes' ? [] : want.fits.fails, `${at}, row 4`);
  }
}

/** A word's answer against its hand answer. */
function answerIs(d, seed, id, want = WANT[id]) {
  const { keys } = seed;
  assert(d.node === keys[id], `${id}: node is the key asked; got ${show(d.node)}`);
  assert(d.json === want.json, `${id}: json is ${want.json} (${ADR} Decision 1); got ${show(d.json)}`);
  const [outcome, cause, failing, unchecked, total] = want.word;
  const w = d.word;
  if (outcome === 'passes') assert(w.outcome === 'passes', `${id}: the first row passes (${ADR} Decision 3, "The first row"); got ${show(w)}`);
  else assert(w.outcome === outcome && w.cause === cause, `${id}: the first row is ${outcome}, cause ${cause} (${ADR} Decision 3, "The first row"); got ${show(w)}`);
  assert(w.failing === failing && w.unchecked === unchecked && w.total === total, `${id}: the first row counts failing ${failing} and unchecked ${unchecked} of row 4's outcomes, total ${total}, the entries; got ${show([w.failing, w.unchecked, w.total])}`);
  const brief = (ss) => ss.map((e) => Object.keys(keys).find((x) => keys[x] === e.tapestryKey) || e.tapestryKey);
  assert(d.schemas.length === want.schemas.length, `${id}: ${want.schemas.length} entries; got ${show(brief(d.schemas))}`);
  want.schemas.forEach((e, i) => entryIs(d.schemas[i], e, seed, `${id}'s entry ${i + 1}`));
}

// ── the tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('CR1: it is listed for an admin as a GET read for the owner and admins, with inputs node and pov alone and its refusals; /docs lists it; node is a required tapestryKey and pov is reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`,
    `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are node and pov, and no paging (${ADR} Decision 1); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'unknown-node:404', 'unknown-pov:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const { KEY_PATTERN } = require(${JSON.stringify(NODES)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, pov: R.POV_INPUT, KEY_PATTERN, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its two query parameters; got ${show(x.docs)}`);
  assert(x.inputs.pov && same(x.inputs.pov.schema, x.pov.schema), `its pov input is reads.js's POV_INPUT; got ${show(x.inputs.pov)}`);
  assert(x.inputs.node && x.inputs.node.required === true && x.inputs.node.schema && x.inputs.node.schema.pattern === x.KEY_PATTERN, `node is required, a tapestryKey (KEY_PATTERN); got ${show(x.inputs.node)}`);
});

test('CR2: the entries are list-validation-nodes\' rows for the same word, in the same order (Spot\'s four in B11\'s order, twin\'s two JSON Schema nodes of one concept as two entries, none for loner), each naming its JSON Schema node and its concept with the concept\'s key', () => {
  const { a, seed } = main();
  for (const id of WORDS_CHECKED) {
    const vn = dataOf(a, `vn-${id}`).validationNodes;
    const hand = seed.validationNodes[id];
    if (hand) assert(same(vn.map((r) => r.tapestryKey), hand.rows.map((r) => r.tapestryKey)), `guard: list-validation-nodes gives ${id}'s hand rows; got ${show(vn)}`);
    const d = ok(a, id);
    assert(same(d.schemas.map((e) => e.tapestryKey), vn.map((r) => r.tapestryKey)), `${id}: the entries are the JSON Schema nodes list-validation-nodes lists, in its order (${ADR} Decision 2; story AC3); got ${show(d.schemas.map((e) => e.tapestryKey))}, want ${show(vn.map((r) => r.tapestryKey))}`);
    assert(d.schemas.every((e, i) => e.concept && e.concept.tapestryKey === vn[i].concept), `${id}: each entry's concept is its row's concept; got ${show(d.schemas.map((e) => e.concept))}`);
  }
  const twin = ok(a, 'twin');
  assert(twin.schemas.length === 2 && twin.schemas[0].concept.tapestryKey === twin.schemas[1].concept.tapestryKey && twin.schemas[0].tapestryKey === seed.keys['pair-schema-a'],
    `a concept with two JSON Schema nodes gives two entries, A then B by name though B has the lower key (story answer 2); got ${show(twin.schemas.map((e) => [e.name, e.concept.name]))}`);
  for (const id of ['spot', 'twin', 'broken-held', 'chicken', 'plain', 'loner']) answerIs(ok(a, id), seed, id);
});

test('CR3: Spot: every row reads each JSON Schema from its node\'s Tapestry JSON and nowhere else: irish setter\'s Tapestry JSON passes Spot where check-node, reading its json tag, fails it; every row of every entry runs, and the first row passes, 0 failing of 4', () => {
  const { a, seed } = main();
  const ck = dataOf(a, 'ck-spot').checks.find((c) => c.schema.tapestryKey === seed.keys['irish-setter-schema']);
  assert(ck && ck.outcome === 'fails', `guard: check-node, which reads irish setter's json tag, fails Spot on irishSetter.coat; got ${show(ck)}`);
  const d = ok(a, 'spot');
  const irish = d.schemas.find((e) => e.tapestryKey === seed.keys['irish-setter-schema']);
  assert(irish && irish.nodeFits && irish.nodeFits.outcome === 'passes', `"This node fits it" for irish setter reads its Tapestry JSON, which asks no coat, so Spot passes (story answers 3 and 8; ${ADR} Decision 3); got ${show(irish && irish.nodeFits).slice(0, 400)}`);
  answerIs(d, seed, 'spot');
});

test('CR4: Rover: dog\'s Tapestry JSON asks dog.breed to be irishSetter, stricter than its json tag: "This node fits it" fails with the enum finding at dog.breed where check-node passes Rover; the first row fails with cause schemas, 1 failing of 1', () => {
  const { a, seed } = main();
  const ck = dataOf(a, 'ck-rover').checks;
  assert(ck.length === 1 && ck[0].outcome === 'passes', `guard: check-node, which reads dog's json tag, passes Rover; got ${show(ck)}`);
  answerIs(ok(a, 'rover'), seed, 'rover');
});

test('CR5: row 1: no Tapestry JSON fails with cause missing (torn\'s); a string (egg\'s), or bytes the store can\'t decode (hen\'s, a second run), fail with cause unreadable; rows 2 and 3 then could not be checked, cause blocked, and row 4 is blocked by tapestryJson with no check', () => {
  const { a, seed } = main();
  for (const id of ['broken-held', 'broken-bare', 'chicken']) answerIs(ok(a, id), seed, id);
  const sp = spoiled();
  assert(sp.gets && typeof sp.gets.threw === 'string', `guard: the store's own get can't decode hen's spoiled entry, so it throws (wordGraph.js's UNDECODABLE); got ${show(sp.gets)}`);
  const x = sp.a.req('chicken');
  needDecl();
  assert(x.status === 200 && x.body && x.body.data, `an entry the store can't decode is one row 1 that fails, not a read that fails; got ${x.status} ${show(x.body).slice(0, 400)}`);
  answerIs(x.body.data, sp.seed, 'chicken', {
    json: 'held', word: ['unchecked', 'schemas', 0, 2, 2], schemas: [
      ['egg-schema', 'egg', BLOCKED_AT_ROW_1('unreadable')],
      ['hen-schema', 'hen', BLOCKED_AT_ROW_1('unreadable')],
    ],
  });
});

test('CR6: row 2: wrong\'s jsonSchema doesn\'t compile: it fails, cause no-compile, with the problem in words, row 3 still runs and passes, and row 4 is blocked by usable; tagless\'s node has no json tag, but its Tapestry JSON is a usable JSON Schema, so row 2 passes and broken held is checked against it, where check-node can\'t use it', () => {
  const { a, seed } = main();
  const ck = dataOf(a, 'ck-broken-held').checks;
  assert(ck.length === 3 && ck.every((c) => c.outcome === 'unchecked' && c.cause === 'schema'), `guard: check-node, reading json tags, can use none of broken held's three JSON Schemas; got ${show(ck.map((c) => [c.outcome, c.cause]))}`);
  const d = ok(a, 'broken-held');
  const tagless = d.schemas.find((e) => e.tapestryKey === seed.keys['tagless-schema-schema']);
  assert(tagless && tagless.usable.outcome === 'passes' && tagless.nodeFits.outcome === 'passes', `tagless's Tapestry JSON is read, not its (missing) json tag; got ${show(tagless).slice(0, 600)}`);
  answerIs(d, seed, 'broken-held');
});

test('CR7: the jsonSchema guard: pair A\'s Tapestry JSON has no jsonSchema member, and tapestry\'s holds a string there: row 2 fails with cause no-section and row 4 is blocked by usable, never a pass, though pair A\'s Tapestry JSON compiled whole as a schema would pass twin; row 3 still runs on both', () => {
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const seed = seedReadiness();
  const fallback = new Ajv({ allErrors: true, strict: false }).compile(seed.tapestryJson['pair-schema-a']);
  assert(fallback(seed.tapestryJson.twin) === true, `guard: readSchema's fallback, the whole object as a schema, would pass twin (${ADR} Decision 3: "it would pass almost anything"); got ${show(fallback.errors)}`);
  const { a, seed: m } = main();
  const twin = ok(a, 'twin');
  const pa = twin.schemas[0];
  assert(pa.usable.outcome === 'fails' && pa.usable.cause === 'no-section' && pa.nodeFits.outcome !== 'passes',
    `a Tapestry JSON with no jsonSchema member is no usable JSON Schema, and "This node fits it" never passes on it (${ADR} Decision 3); got ${show([pa.usable, pa.nodeFits]).slice(0, 400)}`);
  answerIs(twin, m, 'twin');
  for (const id of ['built-gone', 'hollow']) answerIs(ok(a, id), m, id);
});

test('CR8: row 3 checks the JSON Schema node\'s Tapestry JSON against each of its own JSON Schemas, read from their own Tapestry JSON, in schemaOrder: passes; one fails and one could not be checked: fails, cause checks; one could not be checked: unchecked, cause checks; none of its own: unchecked, cause no-schemas; row 1 fails: blocked', () => {
  const { a, seed } = main();
  const spot = ok(a, 'spot');
  const animal = spot.schemas.find((e) => e.tapestryKey === seed.keys['animal-schema']);
  assert(animal && animal.ownSchemas.checks.length === 2 && animal.ownSchemas.checks[0].outcome === 'passes',
    `json schema's own check passes from its Tapestry JSON, though its json tag, which asks for graphContext, would fail every node (${ADR} Decision 3, "Row 3's checks"); got ${show(animal && animal.ownSchemas).slice(0, 600)}`);
  for (const id of ['spot', 'twin', 'plain', 'broken-held', 'built-gone']) answerIs(ok(a, id), seed, id);
});

test('CR9: row 4 is blocked by the first that holds of tapestryJson, usable and word, with no check (broken bare: torn by tapestryJson, wrong by usable, tagless by word; garbled\'s unreadable Tapestry JSON by word); a row 4 that runs carries the check of the word against its entry\'s JSON Schema node and concept', () => {
  const { a, seed } = main();
  const bare = ok(a, 'broken-bare');
  assert(same(bare.schemas.map((e) => e.nodeFits.blockedBy), ['word', 'tapestryJson', 'usable']),
    `broken bare has no Tapestry JSON, so every row 4 is blocked, each by the first that holds (${ADR} Decision 3, row 4); got ${show(bare.schemas.map((e) => e.nodeFits))}`);
  for (const id of ['broken-bare', 'garbled', 'twin', 'plain']) answerIs(ok(a, id), seed, id);
});

test('CR10: the first row: fails, cause no-json, with no Tapestry JSON (built gone, hollow, broken bare); could not be checked, cause unreadable-json (garbled), cause no-schemas (loner), cause schemas (broken held, chicken); fails, cause schemas (twin, Rover); passes (Spot, and plain, whose row 3 can\'t be checked: the first row counts row 4 alone)', () => {
  const { a, seed } = main();
  for (const id of WORDS_CHECKED) {
    const d = ok(a, id);
    const [outcome, cause, failing, unchecked, total] = WANT[id].word;
    const w = d.word;
    assert(w.outcome === outcome && (outcome === 'passes' || w.cause === cause) && w.failing === failing && w.unchecked === unchecked && w.total === total,
      `${id}: the first row is ${show({ outcome, cause, failing, unchecked, total })} (${ADR} Decision 3, "The first row"; story AC2); got ${show(w)}`);
  }
  answerIs(ok(a, 'loner'), seed, 'loner');
  answerIs(ok(a, 'garbled'), seed, 'garbled');
});

test('CR11: json is held, missing (no entry, or one with no data) or unreadable; node is the key asked; pov is reads.js\'s { name, observer, cutoff, scored }, everyone as asked and the owner\'s by default', () => {
  const { a, seed } = main();
  for (const id of WORDS_CHECKED) {
    const d = ok(a, id);
    assert(d.node === seed.keys[id] && d.json === WANT[id].json, `${id}: node and json ${WANT[id].json}; got ${show([d.node, d.json])}`);
    assert(d.pov && d.pov.name === 'everyone' && same(keysOf(d.pov), ['cutoff', 'name', 'observer', 'scored']), `${id}: pov is reads.js's; got ${show(d.pov)}`);
  }
  assert(ok(a, 'rover-owner').pov.name === 'owner', `pov reads owner by default; got ${show(ok(a, 'rover-owner').pov)}`);
});

test('CR12: the answer is { node, pov, json, reducible, word, data, schemas }; word { outcome, cause, failing, unchecked, total }; an entry { tapestryKey, name, concept, tapestryJson, usable, ownSchemas, nodeFits, propertyTree, propertyTreeMatch } with each of step 1\'s rows as Decision 1 fixes them; every outcome passes, fails or unchecked; each check a CHECK', () => {
  const { a } = main();
  for (const id of WORDS_CHECKED) {
    const d = ok(a, id);
    assert(same(keysOf(d), ANSWER_KEYS), `${id}: the answer is ${show(ANSWER_KEYS)} (${ADR} Decision 1); got ${show(keysOf(d))}`);
    assert(same(keysOf(d.word), WORD_KEYS) && OUTCOMES.includes(d.word.outcome), `${id}: word is ${show(WORD_KEYS)}; got ${show(d.word)}`);
    for (const e of d.schemas) {
      assert(same(keysOf(e), ENTRY_KEYS), `${id}: an entry is ${show(ENTRY_KEYS)} (${ADR} Decision 1; ADR node-reduction-verdict/0001 Decision 1); got ${show(keysOf(e))}`);
      assert(same(keysOf(e.concept), ['key', 'name', 'tapestryKey']), `${id}: concept { tapestryKey, name, key }; got ${show(e.concept)}`);
      for (const [row, want] of Object.entries(ROW_KEYS)) {
        assert(same(keysOf(e[row]), want) && OUTCOMES.includes(e[row].outcome), `${id}: ${row} is ${show(want)} with an outcome of ${show(OUTCOMES)}; got ${show(e[row]).slice(0, 300)}`);
      }
      for (const c of [...e.ownSchemas.checks, ...(e.nodeFits.check ? [e.nodeFits.check] : [])]) {
        assert(same(keysOf(c), CHECK_KEYS), `${id}: a check is _check.js's CHECK; got ${show(keysOf(c))}`);
      }
    }
  }
});

test('CR13: refusals: no node is missing-input; a key no node has, or a change entry\'s, is unknown-node; a malformed key, an unknown input and a malformed pov are refused; a pov it can\'t read is unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; every answer validates against the declared result', () => {
  const { a } = main();
  refused(a, 'missing', 400, 'missing-input', 'node');
  refused(a, 'unknown', 404, 'unknown-node', 'node');
  refused(a, 'entry', 404, 'unknown-node', 'node');
  refused(a, 'malformed', 400, 'invalid-input', 'node');
  refused(a, 'unknown-input', 400, 'unknown-input', 'concept');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin'), ok(a, 'route-cli')), 'an admin reads what the owner reads');
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of [...WORDS_CHECKED, 'rover-owner']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
  const sp = spoiled();
  assert(valid(sp.a.req('chicken').body.data), `the spoiled run's answer validates too; got ${show(valid.errors).slice(0, 600)}`);
});

test('CR14: it only reads, the store included: every statement a read, the graph as it was, nothing signed or published, and the store\'s entries the same after the calls', () => {
  const { a, seed, before, after, storeBefore, storeAfter } = main();
  ok(a, 'spot');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3; ${ADR} Decision 1); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(Object.keys(storeBefore).length === seed.entries.length, `guard: the store holds the seed's ${seed.entries.length} entries before the calls; got ${Object.keys(storeBefore).length}`);
  assert(same(storeAfter, storeBefore), `the store's entries are the same after the calls: the checklist reads the store and writes nothing (story AC1; D57); keys before ${Object.keys(storeBefore).length}, after ${Object.keys(storeAfter).length}`);
});

test('CR15: the command graph check-reduction-readiness prints the route\'s body, and its refusal exits 1; the declaration holds no 64-character hex; the catalog\'s §1 has its row after check-node\'s, citing ADR node-reduction/0001, and "At a glance" counts it among the graph reads', () => {
  const { a } = main();
  needDecl();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex (house rule: the assistant key is resolved at runtime)`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const lines = s1.split('\n');
  const at = lines.findIndex((l) => l.startsWith(`| \`${NAME}\` |`));
  const checkNodeAt = lines.findIndex((l) => l.startsWith('| `check-node` |'));
  assert(at >= 0, `the catalog's §1 has a ${NAME} row (${ADR} Implementation notes)`);
  assert(checkNodeAt >= 0 && at > checkNodeAt, `the row stands after check-node's (${ADR} Implementation notes); rows at ${at} and ${checkNodeAt}`);
  const row = lines[at];
  for (const w of ['`node`', '`pov?`', 'node-reduction/0001', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Implementation notes); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('CR16: _check.js exports validatorFor beside checkOf: one compiled validator for each schema text, the same one for the same text, so row 2\'s compile and row 4\'s check share a cache entry', () => {
  const dir = tmp(`${NAME}-check-js-`);
  const child = spawnSync(process.execPath, ['-e', `
    const C = require(${JSON.stringify(CHECK_JS)});
    const out = { exports: Object.keys(C).sort(), validatorFor: typeof C.validatorFor, checkOf: typeof C.checkOf };
    if (typeof C.validatorFor === 'function') {
      const a = C.validatorFor({ type: 'object', required: ['dog'] });
      const b = C.validatorFor(JSON.parse(JSON.stringify({ type: 'object', required: ['dog'] })));
      const c = C.validatorFor({ type: 'object', required: ['cat'] });
      out.same = a === b;
      out.other = a !== c;
      out.checks = typeof a.check === 'function' ? [a.check({ dog: {} }).fits, a.check({}).fits] : null;
      const bad = C.validatorFor({ type: 'nonsense' });
      out.bad = typeof bad.problem === 'string' && bad.problem.length > 0;
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `_check.js loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(x.checkOf === 'function', `guard: _check.js exports checkOf as before; got ${show(x.exports)}`);
  assert(x.validatorFor === 'function', `_check.js exports validatorFor next to checkOf (${ADR} Decision 4); exports ${show(x.exports)}`);
  assert(x.same === true && x.other === true, `validatorFor gives one compiled validator for each schema text, the same object for the same text (${ADR} Decision 4); got ${show(x)}`);
  assert(same(x.checks, [true, false]) && x.bad === true, `the validator checks a document, and a schema that doesn't compile gives { problem }, as checkOf reads it; got ${show(x)}`);
});

test('CR17 [Amendment 1, point 1]: record, a relationship record with no Tapestry JSON and no json tag, which check-node reads as could not be checked, cause no-document: the first row could not be checked, cause no-document, and row 4 is blocked by word; given a json tag, check-node\'s noDocument doesn\'t hold, and the first row fails, cause no-json, as for any word', () => {
  const { seed, bare: b, tagged: t } = bare();
  const checksOf = (a, label) => {
    const x = a.req('ck-record');
    assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.checks), `guard: check-node answers for record (${label}); got ${x.status} ${show(x.body).slice(0, 400)}`);
    return x.body.data.checks;
  };
  const ckBare = checksOf(b, 'no json tag');
  assert(ckBare.length === 2 && ckBare.every((c) => c.outcome === 'unchecked' && c.cause === 'no-document'),
    `guard: with no Tapestry JSON and no json tag, check-node reads record as the word page does, every check could not be checked, cause no-document (CK22); got ${show(ckBare.map((c) => [c.outcome, c.cause]))}`);
  const ckTagged = checksOf(t, 'a json tag');
  assert(ckTagged.length === 2 && ckTagged.every((c) => c.outcome === 'fails' && c.cause === 'no-json'),
    `guard: given a json tag, check-node fails record, cause no-json (CK22); got ${show(ckTagged.map((c) => [c.outcome, c.cause]))}`);
  answerIs(ok(b, 'record'), seed, 'record', WANT_RECORD.bare);
  answerIs(ok(t, 'record'), seed, 'record', WANT_RECORD.tagged);
});

test('CR18 [Amendment 1, points 3 and 4]: the null fields, in every answer: a row that passes has cause null, the first row included; row 2\'s problem is a string with cause no-compile and null otherwise; a row 4 that runs has cause and blockedBy null, and a row 4 could not be checked only when blocked; a blocked row 3 counts 0, 0 and 0, with no checks', () => {
  const { a } = main();
  const answers = WORDS_CHECKED.map((id) => [id, ok(a, id)]);
  const { bare: b, tagged: t } = bare();
  answers.push(['record (no json tag)', ok(b, 'record')], ['record (a json tag)', ok(t, 'record')]);
  const wrong = [];
  const seen = { passes: 0, noCompile: 0, otherRow2: 0, ran4: 0, blocked4: 0, blocked3: 0 };
  for (const [id, d] of answers) {
    if (d.word.outcome === 'passes' && d.word.cause !== null) wrong.push(`${id}: the first row passes with cause ${show(d.word.cause)}, want null`);
    d.schemas.forEach((e, i) => {
      const at = `${id}'s entry ${i + 1}`;
      for (const r of ['tapestryJson', 'usable', 'ownSchemas', 'nodeFits']) {
        if (!e[r] || e[r].outcome !== 'passes') continue;
        seen.passes += 1;
        if (e[r].cause !== null) wrong.push(`${at}: ${r} passes with cause ${show(e[r].cause)}, want null`);
      }
      const u = e.usable || {};
      if (u.cause === 'no-compile') {
        seen.noCompile += 1;
        if (typeof u.problem !== 'string' || u.problem === '') wrong.push(`${at}: row 2's cause no-compile comes with its problem as a string; got ${show(u.problem)}`);
      } else {
        seen.otherRow2 += 1;
        if (u.problem !== null) wrong.push(`${at}: row 2's problem is null unless its cause is no-compile (here ${show(u.cause)}); got ${show(u.problem)}`);
      }
      const f = e.nodeFits || {};
      if (f.outcome === 'unchecked') {
        seen.blocked4 += 1;
        if (f.cause !== 'blocked') wrong.push(`${at}: a row 4 that could not be checked is blocked, since each of checkOf's own could-not-be-checked causes is blocked first; got cause ${show(f.cause)}`);
      } else {
        seen.ran4 += 1;
        if (f.cause !== null || f.blockedBy !== null) wrong.push(`${at}: a row 4 that runs has cause and blockedBy null; got ${show({ cause: f.cause, blockedBy: f.blockedBy })}`);
      }
      const o = e.ownSchemas || {};
      if (o.cause === 'blocked') {
        seen.blocked3 += 1;
        if (o.failing !== 0 || o.unchecked !== 0 || o.total !== 0 || !same(o.checks, [])) wrong.push(`${at}: a blocked row 3 counts failing, unchecked and total 0, with no checks; got ${show({ failing: o.failing, unchecked: o.unchecked, total: o.total, checks: o.checks })}`);
      }
    });
  }
  assert(Object.values(seen).every((n) => n > 0), `guard: the answers hold every kind of row these rules judge; got ${show(seen)}`);
  assert(wrong.length === 0, `CR18: ${wrong.join('; ')} (${ADR} Amendment 1, points 3 and 4)`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run, seedReadiness };
