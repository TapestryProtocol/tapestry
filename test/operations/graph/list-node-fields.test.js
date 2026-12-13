'use strict';
/**
 * graph list-node-fields: for one node, the sections of its Tapestry JSON the Explorer's fields card can show and, for
 * each JSON Schema node of its concepts, the fields it names in its concept's section (story tapestry-explorer-read #6).
 * Its own suite (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0006-one-word-its-fields-at-its-tier-a-fields-read-and-the-tier-in-the-page.md (Decisions 1 to 3 and 9)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.test-plan.md
 *
 * Stack-free, over story 5's seed, test/helpers/wordGraph.js, unchanged, for test/helpers/graphFake.js, with its store
 * entries put into the run's own Tapestry LMDB (graphOpsSuite.js's childEnv) first. The hand answers stand here, in
 * handAnswers(), each checked against the seed by hand: its concepts, their keys, the Tapestry JSON it holds and each
 * JSON Schema's properties. The suite's own copy of the seed gains two bare nodes (withHeadersAlone), one labelled
 * ListHeader alone and one ConceptHeader alone, for `header`; nothing else of the seed changes. The same run asks
 * graph check-node and graph list-node-concepts of every node, for the plan's "as check-node answers it" and
 * "list-node-concepts' concepts without sets".
 *
 *   LF1  it is listed for an admin as a GET read for the owner and admins, with node and pov and its refusals; /docs
 *        lists it; the catalog's §1 has its row, after list-node-concepts, and "At a glance" counts it
 *   LF2  Rover and the concept header of dog: header, json, concepts with keys, sections, each JSON Schema's fields in
 *        its order; concepts are list-node-concepts' without sets, for every node asked
 *   LF3  Spot: four concepts, four sections, four schemas in check-node's order; twin: pair's two JSON Schemas by name,
 *        each []; for every node asked, the schemas pair with check-node's checks, in order
 *   LF4  never built (missing) and Garbled (unreadable): sections {}; relic: cameFrom left out; broken held: fields null
 *        for each JSON Schema the Explorer can't use; json is check-node's, for every node asked
 *   LF5  plain: box's row alone; record: the section word alone; orphan set and tag node: nothing; a node labelled
 *        ListHeader alone, or ConceptHeader alone, is a header
 *   LF6  refusals, and every answer validates against the declared result
 *   LF7  it only reads, the store included; the command prints the route's body; no 64-character hex
 *   LF8  _word.js's fieldsNamed(schema, key), direct: properties' order kept; [] when properties, properties[key] or its
 *        properties is no object; [] for a section reached only through $ref or allOf; null for a null key
 *   LF9  a store entry the store can't decode (wordGraph.js's spoil): Rover reads json unreadable, sections {}, the read
 *        still answers; Spot beside it as before; a store that can't open still fails the read
 *   LF10 _word.js's schemaOrder is check-node's order, direct; check-node.js takes it from ./_word and keeps no
 *        checkOrder; list-node-fields.js takes schemaOrder and fieldsNamed from ./_word
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/list-node-fields.js does not exist yet, so the list,
 * /docs and every call of it miss it (LF1 to LF7 and LF9 fail at the declaration or at the listing); _word.js exports
 * no fieldsNamed and no schemaOrder (LF8, LF10); check-node.js keeps its own checkOrder (LF10); and the catalog's §1
 * has no list-node-fields row (LF1, after the listing). LF9's guards (the store's own get throws for the spoiled entry,
 * and reads Spot's) pass; the test fails after them (ADR tapestry-explorer-read/0006 Decisions 1 to 3).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedWord } = require('../../helpers/wordGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-node-fields');

const NAME = 'list-node-fields';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const WORD = path.join(ROOT, 'src/operations/catalog/graph/_word.js');
const CHECK_NODE = path.join(ROOT, 'src/operations/catalog/graph/check-node.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const NODES = path.join(ROOT, 'src/operations/catalog/graph/_nodes.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0006';
const ANSWER_KEYS = ['concepts', 'enumerated', 'header', 'json', 'node', 'pov', 'schemas', 'sections'];
const CONCEPT_KEYS = ['key', 'name', 'tapestryKey'];
const SCHEMA_KEYS = ['concept', 'fields', 'schema'];
const INPUTS = ['node', 'pov'];
/** The nodes the plan's hand-answer table names, then the two bare header nodes withHeadersAlone adds. */
const WORDS = ['rover', 'dog-header', 'spot', 'never-built', 'garbled', 'relic', 'broken-held', 'twin', 'plain', 'record', 'orphan-set', 'tag-node'];
const ALONE = ['list-header-only', 'concept-header-only'];
const ASKED = [...WORDS, ...ALONE];
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const other = (id, op, params) => ({ id, method: 'GET', url: q(`/api/tapestry/graph/${op}`, params), caller: 'owner' });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts) && Array.isArray(d.schemas), `${id} answers { node, pov, header, json, concepts, sections, schemas }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
/** Another read's answer in the same run, a guard: check-node and list-node-concepts are built (story 5). */
function theirs(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `guard: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
}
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

/**
 * Two bare nodes in the suite's copy of the seed, for `header` (ADR Decision 1: "labelled ConceptHeader or
 * ListHeader"): one labelled ListHeader alone, one ConceptHeader alone, each keyed, with no tag, no relationship and no
 * store entry. The seed's own headers carry both labels, so they can't tell "or" from "and".
 */
function withHeadersAlone(seed) {
  const s = seed.state;
  for (const [id, label] of [['list-header-only', 'ListHeader'], ['concept-header-only', 'ConceptHeader']]) {
    const key = crypto.randomUUID();
    s.nodes.push({ eid: s.nextEid++, labels: ['NostrEvent', label, 'TapestryNode'], props: { kind: 39998, name: id.replace(/-/g, ' '), tapestryKey: key } });
    seed.keys[id] = key;
  }
  return seed;
}

/**
 * The hand answers, by node id, from the seed: each { node, header, json, concepts, sections, schemas }. A concept is
 * { tapestryKey, name, key }, its key its header's oKey; sections are the named members of the Tapestry JSON the seed
 * stores for the node, as stored; a schema is { schema: { tapestryKey, name }, concept, fields }, fields the keys of its
 * jsonSchema.properties[key].properties as the seed writes them, or null for a JSON Schema the Explorer can't use.
 */
function handAnswers(seed) {
  const k = seed.keys;
  const names = seed.names;
  const TJ = seed.tapestryJson;
  const KEY = {
    word: 'word', animal: 'animal', dog: 'dog', 'irish-setter': 'irishSetter', 'concept-header': 'conceptHeader', relationship: 'relationship',
    tapestry: 'tapestry', graph: 'graph', pair: 'pair', 'tagless-schema': 'taglessSchema', 'torn-schema': 'tornSchema', 'wrong-schema': 'wrongSchema',
    'closed-form': 'closedForm', box: 'box', crate: 'crate',
  };
  const conceptOf = (id) => ({ tapestryKey: k[id], name: names[id], key: KEY[id] });
  const row = (schemaId, conceptId, fields) => ({ schema: { tapestryKey: k[schemaId], name: names[schemaId] }, concept: conceptOf(conceptId), fields });
  const pick = (id, members) => Object.fromEntries(members.map((m) => [m, TJ[id][m]]));
  const WORD_FIELDS = ['slug', 'name', 'wordTypes'];
  const DOG_FIELDS = ['name', 'breed'];
  const nothing = { header: false, json: 'missing', concepts: [], sections: {}, schemas: [] };
  const H = {
    rover: { header: false, json: 'held', concepts: ['dog'], sections: pick('rover', ['word', 'dog']), schemas: [row('dog-schema', 'dog', DOG_FIELDS)] },
    'dog-header': {
      header: true, json: 'held', concepts: ['concept-header', 'word'], sections: pick('dog-header', ['word', 'conceptHeader']),
      schemas: [row('concept-header-schema', 'concept-header', []), row('word-schema', 'word', WORD_FIELDS)],
    },
    spot: {
      header: false, json: 'held', concepts: ['animal', 'dog', 'irish-setter', 'word'], sections: pick('spot', ['word', 'animal', 'dog', 'irishSetter']),
      schemas: [row('animal-schema', 'animal', []), row('dog-schema', 'dog', DOG_FIELDS), row('irish-setter-schema', 'irish-setter', ['coat']), row('word-schema', 'word', WORD_FIELDS)],
    },
    'never-built': {
      header: false, json: 'missing', concepts: ['graph', 'tapestry', 'word'], sections: {},
      schemas: [row('graph-schema', 'graph', []), row('tapestry-schema', 'tapestry', []), row('word-schema', 'word', WORD_FIELDS)],
    },
    garbled: { header: false, json: 'unreadable', concepts: ['dog'], sections: {}, schemas: [row('dog-schema', 'dog', DOG_FIELDS)] },
    relic: { header: false, json: 'held', concepts: ['closed-form'], sections: pick('relic', ['word', 'closedForm']), schemas: [row('closed-form-schema', 'closed-form', [])] },
    'broken-held': {
      header: false, json: 'held', concepts: ['tagless-schema', 'torn-schema', 'wrong-schema'], sections: pick('broken-held', ['word']),
      schemas: [row('tagless-schema-schema', 'tagless-schema', null), row('torn-schema-schema', 'torn-schema', null), row('wrong-schema-schema', 'wrong-schema', null)],
    },
    twin: { header: false, json: 'held', concepts: ['pair'], sections: pick('twin', ['word', 'pair']), schemas: [row('pair-schema-a', 'pair', []), row('pair-schema-b', 'pair', [])] },
    plain: { header: false, json: 'missing', concepts: ['box', 'crate'], sections: {}, schemas: [row('box-schema', 'box', [])] },
    record: {
      header: false, json: 'held', concepts: ['relationship', 'word'], sections: pick('record', ['word']),
      schemas: [row('relationship-schema', 'relationship', []), row('word-schema', 'word', WORD_FIELDS)],
    },
    'orphan-set': nothing,
    'tag-node': nothing,
    'list-header-only': { ...nothing, header: true },
    'concept-header-only': { ...nothing, header: true },
  };
  for (const [id, h] of Object.entries(H)) H[id] = { ...h, node: k[id], concepts: h.concepts.map(conceptOf) };
  return H;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = withHeadersAlone(seedWord());
  const dir = tmp(`${NAME}-run-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const k = seed.keys;
  const unknown = crypto.randomUUID();
  const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: [
    ...ASKED.map((id) => get(id, { node: k[id], pov: 'everyone' })),
    ...ASKED.map((id) => other(`ck-${id}`, 'check-node', { node: k[id], pov: 'everyone' })),
    ...ASKED.map((id) => other(`nc-${id}`, 'list-node-concepts', { node: k[id], pov: 'everyone' })),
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
    get('admin', { node: k.spot, pov: 'everyone' }, 'admin'),
    get('route-cli', { node: k.spot, pov: 'everyone' }),
    get('route-cli-refusal', { node: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], cli: [
    { id: 'cli', argv: ['graph', NAME, '--node', k.spot, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--node', unknown] },
  ] }] }, { dir }));
  MAIN = { a, seed, k, H: handAnswers(seed), dir, file, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/**
 * LF9's two runs. In the first, the store holds for Rover bytes it can't decode (wordGraph.js's spoil), and every other
 * entry as the seed puts it; gets is the store's own get of Rover's and Spot's keys, a guard. In the second, the store
 * can't open: its path lies under a file, so the folder can't be made.
 */
let SPOILED = null;
function spoiled() {
  if (SPOILED) return SPOILED;
  const seed = seedWord();
  const k = seed.keys;
  const dir = tmp(`${NAME}-spoiled-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  seed.spoil(dir, ['rover']);
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const key of ${JSON.stringify([k.rover, k.spot])}) {
      try { const e = store.get(key); out[key] = { data: e && typeof e === 'object' ? e.data : e }; } catch (err) { out[key] = { threw: String(err && err.message) }; }
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const gets = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(gets, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
    get('rover', { node: k.rover, pov: 'everyone' }),
    get('spot', { node: k.spot, pov: 'everyone' }),
  ] }] }, { dir }));
  const shut = tmp(`${NAME}-shut-`);
  const shutFile = seed.file(shut);
  fs.writeFileSync(path.join(shut, 'not-a-folder'), 'a file where the store\'s folder would go');
  const b = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: shutFile }, requests: [
    get('rover', { node: k.rover, pov: 'everyone' }),
  ] }] }, { dir: shut, env: { ...S.childEnv(shut), TAPESTRY_LMDB_PATH: path.join(shut, 'not-a-folder', 'lmdb') } }));
  SPOILED = { a, b, seed, k, H: handAnswers(seed), gets };
  return SPOILED;
}

/** Node `id`'s answer against its hand answer: the answer's members, then header, json, concepts, sections and schemas. */
function compare(d, seed, id, want) {
  const idOf = new Map(Object.entries(seed.keys).map(([i, key]) => [key, i]));
  const brief = (ss) => (ss || []).map((s) => `${idOf.get(s.schema && s.schema.tapestryKey) || show(s.schema)}/${idOf.get(s.concept && s.concept.tapestryKey) || show(s.concept)}:${show(s.fields)}`);
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer is { node, pov, header, json, concepts, sections, schemas } (${ADR} Decision 1); got ${show(Object.keys(d))}`);
  assert(d.node === want.node, `${id}: node is the key asked (${ADR} Decision 1); got ${show(d.node)}`);
  assert(d.pov && d.pov.name === 'everyone' && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']), `${id}: pov is reads.js's, as the other three reads give it; got ${show(d.pov)}`);
  assert(d.header === want.header, `${id}: header is ${want.header}, whether the node is labelled ConceptHeader or ListHeader (${ADR} Decisions 1 and 3); got ${show(d.header)}`);
  assert(d.json === want.json, `${id}: json is ${want.json}, as check-node answers it (${ADR} Decision 1); got ${show(d.json)}`);
  for (const c of d.concepts) assert(c && same(Object.keys(c).sort(), CONCEPT_KEYS), `${id}: a concept is { tapestryKey, name, key }, list-node-concepts' without sets (test plan); got ${show(c)}`);
  assert(same(d.concepts, want.concepts), `${id}: its concepts by name, A to Z without case, then as written, then tapestryKey, each with its key (${ADR} Decision 1); got ${canon(d.concepts).slice(0, 600)}, want ${canon(want.concepts).slice(0, 600)}`);
  assert(d.sections && typeof d.sections === 'object' && !Array.isArray(d.sections), `${id}: sections is an object; got ${show(d.sections)}`);
  assert(same(d.sections, want.sections), `${id}: sections are the Tapestry JSON's members named word, conceptHeader or one of its concepts' keys, as stored, nothing else; {} with no Tapestry JSON or one it can't read (${ADR} Decision 1); got members ${show(Object.keys(d.sections))} ${canon(d.sections).slice(0, 600)}, want ${show(Object.keys(want.sections))} ${canon(want.sections).slice(0, 600)}`);
  for (const s of d.schemas) assert(s && same(Object.keys(s).sort(), SCHEMA_KEYS) && s.schema && same(Object.keys(s.schema).sort(), ['name', 'tapestryKey']) && s.concept && same(Object.keys(s.concept).sort(), CONCEPT_KEYS), `${id}: a schema is { schema: { tapestryKey, name }, concept: { tapestryKey, name, key }, fields } (${ADR} Decision 1); got ${show(s)}`);
  assert(same(d.schemas, want.schemas), `${id}: one for each JSON Schema node of its concepts, by concept name, then schema name, then the schema's tapestryKey, then the concept's, each with the fields its JSON Schema names in the concept's section, in the JSON Schema's order (null when it can't be used) (${ADR} Decisions 1 and 2); got ${show(brief(d.schemas))}, want ${show(brief(want.schemas))}`);
  assert(same(d.enumerated, want.enumerated || []), `${id}: enumerated array matches; got ${show(d.enumerated)}`);
}

test('LF1: it is listed for an admin as a GET read for the owner and admins, with inputs node and pov alone and its refusals; /docs lists it; node is a required tapestryKey and pov is reads.js\'s; the catalog\'s §1 has its row after list-node-concepts, citing ADR tapestry-explorer-read/0006, and "At a glance" counts it among the graph reads', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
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
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const lines = s1.split('\n');
  const at = lines.findIndex((l) => l.startsWith(`| \`${NAME}\` |`));
  const row = at < 0 ? '' : lines[at];
  for (const w of ['`node`', '`pov?`', '`header`', '`json`', '`concepts`', '`sections`', '`schemas`', '`fields`', 'tapestry-explorer-read/0006', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Implementation notes; Constraints: "A new operation gains a row in docs/GRAPH_OPERATIONS_CATALOG.md"); got ${show(row.slice(0, 400))}`);
  }
  const after = lines.findIndex((l) => l.startsWith('| `list-node-concepts` |'));
  assert(after >= 0 && at > after, `its row stands after list-node-concepts' (${ADR} Implementation notes); list-node-concepts at line ${after} of §1, ${NAME} at ${at}`);
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads, and the stated counts agree with the rows; ${counted.join('; ')}`);
});

test('LF2: Rover holds dog\'s section and dog\'s JSON Schema names name then breed; the concept header of dog is a header, holds word and conceptHeader, concept header\'s JSON Schema names no field and word\'s names slug, name, wordTypes; for every node asked, concepts are list-node-concepts\' concepts without sets', () => {
  const { a, seed, H } = main();
  for (const id of ['rover', 'dog-header']) compare(ok(a, id), seed, id, H[id]);
  for (const id of ASKED) {
    const nc = theirs(a, `nc-${id}`);
    const want = nc.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key }));
    assert(same(ok(a, id).concepts, want), `${id}: concepts are list-node-concepts' concepts, in its order, without sets (test plan, "graph list-node-fields"); got ${canon(ok(a, id).concepts).slice(0, 500)}, list-node-concepts ${canon(want).slice(0, 500)}`);
  }
});

test('LF3: Spot: animal, dog, irish setter and word by name, the four sections it holds, and four schemas in check-node\'s order with their fields (animal\'s none, dog\'s name and breed, irish setter\'s coat, word\'s three); twin: pair\'s JSON Schemas A then B by name though B has the lower tapestryKey, each naming no field; for every node asked, the schemas pair with check-node\'s checks, in order', () => {
  const { a, seed, H } = main();
  for (const id of ['spot', 'twin']) compare(ok(a, id), seed, id, H[id]);
  for (const id of ASKED) {
    const ck = theirs(a, `ck-${id}`);
    const pairs = (list) => list.map((s) => ({ schema: s.schema, concept: s.concept }));
    assert(same(pairs(ok(a, id).schemas), pairs(ck.checks)), `${id}: one schema for each check of check-node, in its order: concept name, schema name, schema tapestryKey, concept tapestryKey (${ADR} Decisions 1 and 3); got ${canon(pairs(ok(a, id).schemas)).slice(0, 500)}, check-node ${canon(pairs(ck.checks)).slice(0, 500)}`);
  }
});

test('LF4: never built has no Tapestry JSON: json missing, sections {}, graph\'s and tapestry\'s JSON Schemas name no field and word\'s three; Garbled\'s is unreadable: sections {}, dog\'s name and breed; relic\'s cameFrom is no section; broken held\'s three JSON Schemas the Explorer can\'t use (no json tag, no JSON, one that doesn\'t compile) give fields null; for every node asked, json is check-node\'s', () => {
  const { a, seed, H } = main();
  for (const id of ['never-built', 'garbled', 'relic', 'broken-held']) compare(ok(a, id), seed, id, H[id]);
  assert(!Object.prototype.hasOwnProperty.call(ok(a, 'relic').sections, 'cameFrom'), `relic: the install record's cameFrom, which names no concept, is left out (${ADR} Decision 1: "nothing else"); got ${show(Object.keys(ok(a, 'relic').sections))}`);
  assert(ok(a, 'broken-held').schemas.every((s) => s.fields === null), `broken held: fields is null for each JSON Schema the Explorer can't use, check-node's RS11 cases (test plan; ${ADR} Decision 9, item 2); got ${show(ok(a, 'broken-held').schemas.map((s) => s.fields))}`);
  for (const id of ASKED) {
    const ck = theirs(a, `ck-${id}`);
    assert(ok(a, id).json === ck.json, `${id}: json is ${ck.json}, as check-node answers it for the same node (${ADR} Decision 1); got ${show(ok(a, id).json)}`);
  }
});

test('LF5: plain: box\'s JSON Schema alone, naming no field (crate has none; the node with no JSONSchema label and the one keyed {} are no rows), json missing; record: the section word alone, relationship\'s absent; orphan set and tag node: no concepts, sections {}, no schemas, header false; a node labelled ListHeader alone, and one labelled ConceptHeader alone, each has header true', () => {
  const { a, seed, H } = main();
  for (const id of ['plain', 'record', 'orphan-set', 'tag-node', ...ALONE]) compare(ok(a, id), seed, id, H[id]);
  assert(!Object.prototype.hasOwnProperty.call(ok(a, 'record').sections, 'relationship'), `record: a section the Tapestry JSON lacks is absent (${ADR} Decision 1); got ${show(Object.keys(ok(a, 'record').sections))}`);
});

test('LF6: refusals: no node is missing-input; a key no node has, or a change entry\'s, is unknown-node (404); a malformed key, an unknown input and a malformed pov are refused; a pov it can\'t read is unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; every answer validates against the declared result', () => {
  const { a } = main();
  refused(a, 'missing', 400, 'missing-input', 'node');
  refused(a, 'unknown', 404, 'unknown-node', 'node');
  refused(a, 'entry', 404, 'unknown-node', 'node');
  refused(a, 'malformed', 400, 'invalid-input', 'node');
  refused(a, 'unknown-input', 400, 'unknown-input', 'concept');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin'), ok(a, 'spot')), 'an admin reads what the owner reads');
  assert(ok(a, 'rover-owner').pov.name === 'owner', `pov reads owner by default; got ${show(ok(a, 'rover-owner').pov)}`);
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of [...ASKED, 'rover-owner']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('LF7: it only reads, the store included; the command graph list-node-fields prints the route\'s body, and its refusal exits 1; list-node-fields.js holds no 64-character hex, and no answer read from everyone holds one', () => {
  const { a, before, after, storeBefore, storeAfter } = main();
  ok(a, 'rover');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3; ${ADR} Decision 1); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(same(storeAfter, storeBefore), 'the store\'s entries are the same after the calls (it writes nothing to the store)');
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  const code = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const leaks = ASKED.filter((id) => /[0-9a-f]{64}/i.test(show(ok(a, id))));
  assert(!leaks.length, `no answer read from everyone holds a 64-character hex (no pubkey, no address); found in ${show(leaks)}`);
});

/** LF8's direct cases of fieldsNamed(schema, key): [label, schema, key, want]. */
const FIELDS_CASES = [
  ['its order kept', { type: 'object', properties: { cat: { type: 'object', properties: { zeta: { type: 'string' }, alpha: { type: 'integer' }, mid: {} } } } }, 'cat', ['zeta', 'alpha', 'mid']],
  ['the key\'s section alone', { properties: { cat: { properties: { lives: {} } }, word: { properties: { slug: {} } } } }, 'word', ['slug']],
  ['no properties', { type: 'object' }, 'cat', []],
  ['properties null', { properties: null }, 'cat', []],
  ['properties a string', { properties: 'cat' }, 'cat', []],
  ['properties a list', { properties: [{ cat: { properties: { lives: {} } } }] }, 'cat', []],
  ['no section for the key', { properties: { dog: { properties: { name: {} } } } }, 'cat', []],
  ['the section null', { properties: { cat: null } }, 'cat', []],
  ['the section true', { properties: { cat: true } }, 'cat', []],
  ['the section a list', { properties: { cat: ['lives'] } }, 'cat', []],
  ['the section with no properties', { properties: { cat: { type: 'object', required: ['lives'] } } }, 'cat', []],
  ['the section\'s properties null', { properties: { cat: { properties: null } } }, 'cat', []],
  ['the section\'s properties a list', { properties: { cat: { properties: ['lives'] } } }, 'cat', []],
  ['the section\'s properties empty', { properties: { cat: { properties: {} } } }, 'cat', []],
  ['a section reached only through $ref', { properties: { cat: { $ref: '#/$defs/cat' } }, $defs: { cat: { type: 'object', properties: { lives: {} } } } }, 'cat', []],
  ['a section reached only through allOf', { properties: { cat: { allOf: [{ properties: { lives: {} } }] } } }, 'cat', []],
  ['a null key', { properties: { cat: { properties: { lives: {} } } } }, null, null],
  ['a null key, no properties', { type: 'object' }, null, null],
];

/** LF10's direct cases of schemaOrder: items as a check or a schema row carries them, in a scrambled order. */
const ORDER_WANT = ['ant / alpha', 'Bee / alpha', 'bee / alpha', 'cat / alpha s-1', 'cat / alpha s-2', 'cat / beta s-0', 'cat c-1 / gamma', 'cat c-2 / gamma', 'cat / no name', 'no name / alpha'];
function orderItems() {
  const item = (label, conceptName, conceptKey, schemaName, schemaKey) => ({ label, concept: { tapestryKey: conceptKey, name: conceptName, key: null }, schema: { tapestryKey: schemaKey, name: schemaName } });
  return [
    item('no name / alpha', null, 'c-0', 'alpha', 's-1'),
    item('cat c-2 / gamma', 'cat', 'c-2', 'gamma', 's-9'),
    item('cat / beta s-0', 'cat', 'c-5', 'beta', 's-0'),
    item('bee / alpha', 'bee', 'c-0', 'alpha', 's-1'),
    item('cat / no name', 'cat', 'c-0', null, 's-0'),
    item('cat / alpha s-2', 'cat', 'c-0', 'alpha', 's-2'),
    item('ant / alpha', 'ant', 'c-9', 'alpha', 's-9'),
    item('cat c-1 / gamma', 'cat', 'c-1', 'gamma', 's-9'),
    item('Bee / alpha', 'Bee', 'c-9', 'alpha', 's-9'),
    item('cat / alpha s-1', 'cat', 'c-9', 'alpha', 's-1'),
  ];
}

/** _word.js in a child: what it exports, fieldsNamed over FIELDS_CASES and schemaOrder over orderItems(). */
let PARTS = null;
function parts() {
  if (PARTS) return PARTS;
  const child = spawnSync(process.execPath, ['-e', `
    const out = {};
    try {
      const W = require(${JSON.stringify(WORD)});
      out.fieldsNamed = typeof W.fieldsNamed;
      out.schemaOrder = typeof W.schemaOrder;
      if (typeof W.fieldsNamed === 'function') {
        out.cases = {};
        for (const [label, schema, key] of ${JSON.stringify(FIELDS_CASES)}) {
          try { const r = W.fieldsNamed(schema, key); out.cases[label] = { value: r === undefined ? 'undefined' : r }; } catch (e) { out.cases[label] = { threw: String(e && e.message) }; }
        }
      }
      if (typeof W.schemaOrder === 'function') out.order = ${JSON.stringify(orderItems())}.sort(W.schemaOrder).map((x) => x.label);
    } catch (e) { out.error = String(e && e.stack || e); }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-word-`)), timeout: 60000 });
  PARTS = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(PARTS && !PARTS.error, `_word.js loads in a child; ${PARTS ? PARTS.error : (child.stderr || '').slice(-600)}`);
  return PARTS;
}

test('LF8: _word.js exports fieldsNamed(schema, key): the keys of properties[key].properties in the JSON Schema\'s order; [] when properties, properties[key] or its properties is no object (absent, null, a string, true or a list); [] for a section reached only through $ref or allOf, which it doesn\'t follow; null for a null key', () => {
  const p = parts();
  assert(p.fieldsNamed === 'function', `_word.js exports fieldsNamed(schema, key) beside wordOf (${ADR} Decisions 2 and 3); it is ${show(p.fieldsNamed)}`);
  const wrong = FIELDS_CASES.filter(([label, , , want]) => !(p.cases[label] && 'value' in p.cases[label] && same(p.cases[label].value, want)))
    .map(([label, , , want]) => `${label}: want ${show(want)}, got ${show(p.cases[label])}`);
  assert(!wrong.length, `fieldsNamed answers as ${ADR} Decision 2 reads "the fields a JSON Schema names" (describe-concept's "declared"): ${wrong.join('; ')}`);
});

test('LF9: a store entry the store can\'t decode is a Tapestry JSON the Explorer can\'t read, for that node alone: Rover answers 200 with json unreadable, sections {}, its concept and dog\'s fields as before, not a failed read; Spot beside it reads as before; a store that can\'t open still fails the read', () => {
  const { a, b, seed, k, H, gets } = spoiled();
  assert(gets[k.rover] && typeof gets[k.rover].threw === 'string', `guard: the store's own get can't decode Rover's entry, so it throws (wordGraph.js's UNDECODABLE); got ${show(gets[k.rover])}`);
  assert(gets[k.spot] && gets[k.spot].data && typeof gets[k.spot].data === 'object', `guard: Spot's entry reads as the seed put it; got ${show(gets[k.spot]).slice(0, 300)}`);
  needDecl();
  const x = a.req('rover');
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.schemas), `Rover's store entry can't be decoded: ${NAME} answers 200 with json unreadable, as check-node does (${ADR} Decision 1; _word.js's storedJsonOf: one entry the store can't decode reads as unreadable, not a failed read and X43 on the card); got ${x.status} ${show(x.body).slice(0, 600)}`);
  compare(x.body.data, seed, 'rover', { ...H.rover, json: 'unreadable', sections: {} });
  assert(a.req('spot').status === 200, `Spot, whose entry reads, answers 200 beside it; got ${a.req('spot').status} ${show(a.req('spot').body).slice(0, 400)}`);
  compare(a.req('spot').body.data, seed, 'spot', H.spot);
  const shut = b.req('rover');
  assert(shut.status >= 500 && shut.body && shut.body.success === false, `a store that can't open fails the read (${ADR} Decision 1: "A store that cannot open fails the read"); got ${shut.status} ${show(shut.body).slice(0, 400)}`);
});

test('LF10: _word.js exports schemaOrder, check-node\'s order unchanged: concept name A to Z without case, then as written, then schema name, then the schema\'s tapestryKey, then the concept\'s, a missing name last; check-node.js takes it from ./_word and keeps no checkOrder of its own; list-node-fields.js takes schemaOrder and fieldsNamed from ./_word and defines neither', () => {
  const p = parts();
  assert(p.schemaOrder === 'function', `_word.js exports schemaOrder, check-node's checkOrder moved there unchanged (${ADR} Decision 3); it is ${show(p.schemaOrder)}`);
  assert(same(p.order, ORDER_WANT), `schemaOrder sorts by concept name (without case, then as written, no name last), then schema name (no name last), then the schema's tapestryKey, then the concept's (${ADR} Decision 1); got ${show(p.order)}, want ${show(ORDER_WANT)}`);
  const fromWord = (src, name) => new RegExp(String.raw`\{[^}]*\b${name}\b[^}]*\}\s*=\s*require\(\s*['"]\.\/_word(?:\.js)?['"]\s*\)`).test(src);
  const defines = (src, name) => new RegExp(String.raw`(?:\b(?:const|let|var|function)\s+${name}\b)`).test(src);
  const ck = S.stripComments(fs.readFileSync(CHECK_NODE, 'utf8'));
  assert(fromWord(ck, 'schemaOrder') && /\bschemaOrder\b/.test(ck.replace(/\{[^}]*\}\s*=\s*require\(\s*['"]\.\/_word(?:\.js)?['"]\s*\)/, '')), `check-node.js takes schemaOrder from ./_word and orders its checks by it (${ADR} Decision 3)`);
  assert(!/\bcheckOrder\b/.test(ck), `check-node.js keeps no checkOrder of its own (${ADR} Decision 3: "moves to _word.js as schemaOrder")`);
  needDecl();
  const lf = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  for (const name of ['schemaOrder', 'fieldsNamed']) {
    assert(fromWord(lf, name) && !defines(lf, name), `${NAME}.js takes ${name} from ./_word and defines none of its own (${ADR} Decisions 2 and 3: one rule for both reads)`);
  }
});

test('LF11: enumerated lists top-level properties reached by ENUMERATES from a concept Superset, excluding ENUMERATES to JSONSchema or from an ordinary Set (story tapestry-explorer-connections #4)', () => {
  needDecl();
  const { emptyState, writeState } = require('../../helpers/graphFake');
  const uk = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const s = emptyState();
  const add = (n, labels, props = {}) => {
    const node = { eid: s.nextEid++, labels, props: { tapestryKey: uk(n), ...props } };
    s.nodes.push(node);
    return node;
  };
  const link = (a, type, b) => { s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} }); };
  const ta = S.TA;
  const hDog = add(1, ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${ta}:dog`, name: 'dog' });
  const supDog = add(2, ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${ta}:dog-sup`, name: 'sup dog' });
  const ppDog = add(3, ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${ta}:dog-pp`, name: 'dog' });
  const schDog = add(4, ['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: `39999:${ta}:dog-sch`, name: 'dog schema' });
  const pTerms = add(5, ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${ta}:terms`, name: 'glossaryTerms' });
  const pSetOnly = add(6, ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: `39999:${ta}:set-only`, name: 'setOnly' });
  const hGlos = add(7, ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${ta}:glos`, name: 'physics glossary entry' });
  const supGlos = add(8, ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${ta}:glos-sup`, name: 'sup glos' });
  const ordSet = add(9, ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${ta}:ord-set`, name: 'ordinary set' });
  const rover = add(10, ['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${S.OWNER}:rover`, name: 'Rover' });
  link(hDog, 'IS_THE_CONCEPT_FOR', supDog);
  link(ppDog, 'IS_THE_PRIMARY_PROPERTY_FOR', hDog);
  link(schDog, 'IS_THE_JSON_SCHEMA_FOR', hDog);
  link(pTerms, 'IS_A_PROPERTY_OF', ppDog);
  link(pSetOnly, 'IS_A_PROPERTY_OF', ppDog);
  link(hGlos, 'IS_THE_CONCEPT_FOR', supGlos);
  link(supDog, 'HAS_ELEMENT', rover);
  link(supGlos, 'ENUMERATES', pTerms); // valid superset -> property
  link(supGlos, 'ENUMERATES', schDog); // excluded: target is JSONSchema
  link(ordSet, 'ENUMERATES', pSetOnly); // excluded: source is plain Set, not Superset

  const dir = tmp(`${NAME}-enum-`);
  const file = path.join(dir, 'graph.json');
  writeState(file, s);
  const res = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [
    get('rover', { node: rover.props.tapestryKey, pov: 'everyone' }),
  ] }] }, { dir }));
  const data = ok(res, 'rover');
  const want = [{ concept: hDog.props.tapestryKey, field: 'glossaryTerms', source: { tapestryKey: hGlos.props.tapestryKey, name: 'physics glossary entry' } }];
  assert(same(data.enumerated, want), `LF11: enumerated mismatches; got ${show(data.enumerated)}, want ${show(want)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
