'use strict';
/**
 * graph check-node: one node checked against each JSON Schema node of its concepts, with the Tapestry JSON the Tapestry
 * LMDB holds for it, by D59's four rules in order, nothing set aside (story tapestry-explorer-read #5). Its own suite
 * (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md (Decisions 2, 3 and 9)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.test-plan.md
 *
 * Stack-free, over test/helpers/wordGraph.js's seed for test/helpers/graphFake.js, with its store entries put into the
 * run's own Tapestry LMDB (graphOpsSuite.js's childEnv) first. The hand answers stand in seed.expected.checks; each was
 * judged with ajv 8 ({ allErrors: true, strict: false }) apart from the suite, findings in ajv's order. CK9's guard,
 * CK18 and CK19 call _schemas.js in a child over the same seed (graphFake.js's readerOver).
 *
 *   CK1  it is listed for an admin as a GET read for the owner and admins, with node and pov and its refusals; /docs lists it
 *   CK2  Rover passes dog: outcome passes, cause null, no findings; json held, built true, builtAt an ISO string of its date
 *   CK3  Spot: animal's, dog's and word's pass, irish setter's fails with a required finding
 *   CK4  tapestry protocol, built with no store entry: every check fails, cause no-json, builtAt its date; never built:
 *        built false, builtAt null
 *   CK5  broken schemas (no json tag, no JSON, a schema that doesn't compile): each unchecked, cause schema, a problem
 *        string in _schemas.js's words, on a word with a Tapestry JSON and on one with none
 *   CK6  two schemas on one concept: two checks, each its own outcome, by schema name
 *   CK7  a store entry whose data is a string: json unreadable, outcome unchecked, cause unreadable-json; an entry with
 *        no data: json missing, cause no-json
 *   CK8  build dates: seconds and milliseconds give the same instant; a string or 0 gives built true and builtAt null
 *   CK9  nothing set aside: a word type word's stale list lacks fails word's schema, where judge().check passes it; the
 *        dog header fails word's pairs on word.wordTypes; a missing graphContext fails a schema that requires it
 *   CK10 the dog header's findings: const at word.wordTypes holding the list, with params.allowedValue, and its if
 *   CK11 contains: the contains finding carries wants "validationTool" and holds the list; its item findings sit under
 *        its schema path, in ajv's order
 *   CK12 a long enum: an enum finding with params.allowedValues of 47 and holds
 *   CK13 record sections: an additionalProperties finding naming cameFrom, in _schemas.js's words, though the node
 *        carries cameFrom
 *   CK14 the answer's shape, each check and each finding as fixed, and every seeded node's checks in order
 *   CK15 refusals, and every answer validates against the declared result
 *   CK16 it only reads, the store included: the store's entries are the same after the calls
 *   CK17 the command prints the route's body; no 64-character hex; the catalog row
 *   CK18 readSchema gives schemaOf's schema for a json tag's value, and { problem } for no JSON; schemaOf answers as before
 *   CK19 validatorOf without detail gives errors of { keyword, schemaPath } alone; with detail each adds instancePath
 *        and params
 *   CK20 a store entry the store can't decode (wordGraph.js's spoil): json unreadable, each check with a usable JSON
 *        Schema unchecked, cause unreadable-json, one with an unusable one still cause schema; Spot beside it as before;
 *        a store that can't open still fails the read (review round 1, Non-blocking 3)
 *   CK21 _word.js's storedJsonOf, in a child with the store stubbed: an entry whose bytes read but won't decode gives
 *        { problem }; a store that fails the raw read too (an LMDB fault once it has opened) throws, so the read fails;
 *        a store that can't open throws (review round 2, Non-blocking 1)
 *
 * EXPECTED NOW: every test fails. src/operations/catalog/graph/check-node.js does not exist yet, _schemas.js
 * exports no readSchema, validatorOf takes no detail, and the catalog's §1 has no check-node row (ADR
 * tapestry-explorer-read/0005 Decisions 2 and 3). CK9's guard (judge().check passes the newcomer) and CK19's first
 * half (validatorOf without detail) pass today; each test fails after them.
 *
 * EXPECTED NOW (review round 1, on the built read): CK20 fails. tapestryJsonOf calls the store's get, which throws for an
 * entry it can't decode, so the whole read fails and the page shows X36 for that word (Non-blocking 3). Its guards
 * pass: the store's own get throws for the spoiled entries, and a store that can't open fails the read. Every other
 * test passes.
 *
 * EXPECTED NOW (review round 2, on the round 1 fix): CK21's store-fault case fails. storedJsonOf catches every error of
 * the entry's read once the store has opened, so an LMDB fault reads as an entry it can't decode, on every word
 * (Non-blocking 1). Its other two cases pass. Every other test passes.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedWord, BUILT_AT, BREEDS } = require('../../helpers/wordGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-node');

const NAME = 'check-node';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const SCHEMAS = path.join(ROOT, 'src/operations/catalog/graph/_schemas.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const NODES = path.join(ROOT, 'src/operations/catalog/graph/_nodes.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0005';
const ANSWER_KEYS = ['built', 'builtAt', 'checks', 'json', 'node', 'pov'];
const CHECK_KEYS = ['cause', 'concept', 'findings', 'olderWordSchema', 'outcome', 'problem', 'schema'];
const FINDING_KEYS = ['keyword', 'params', 'path', 'schemaPath', 'words'];
const INPUTS = ['node', 'pov'];
const NODES_CHECKED = ['rover', 'spot', 'dog-header', 'built-gone', 'never-built', 'hollow', 'ms-date', 'text-date', 'zero-date', 'record', 'newcomer', 'twin', 'broken-held', 'broken-bare', 'garbled', 'checker', 'mutt', 'relic', 'squeaky', 'chicken', 'orphan-set', 'tag-node'];
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 2)`);
}
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 2); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.checks), `${id} answers { node, pov, built, builtAt, json, checks }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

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
  const seed = seedWord();
  const dir = tmp(`${NAME}-run-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const k = seed.keys;
  const unknown = crypto.randomUUID();
  const a = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file }, requests: [
    ...NODES_CHECKED.map((id) => get(id, { node: k[id], pov: 'everyone' })),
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
  MAIN = { a, seed, k, dir, file, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}

/**
 * The store's get of each key in `dir`'s store, in a child of childEnv(dir): { threw } with its message, or { data }.
 * A guard that an entry spoil() put really can't be decoded.
 */
function storeGets(dir, keys) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const key of ${JSON.stringify(keys)}) {
      try { const e = store.get(key); out[key] = { data: e && typeof e === 'object' ? e.data : e }; } catch (err) { out[key] = { threw: String(err && err.message) }; }
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

/**
 * CK20's two runs (review round 1, Non-blocking 3). In the first, the store holds for Rover and for broken held bytes it
 * can't decode (wordGraph.js's spoil), and every other entry as the seed puts it. In the second, the store can't open:
 * its path lies under a file, so the folder can't be made.
 */
let SPOILED = null;
function spoiled() {
  if (SPOILED) return SPOILED;
  const seed = seedWord();
  const k = seed.keys;
  const dir = tmp(`${NAME}-spoiled-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  seed.spoil(dir, ['rover', 'broken-held']);
  const gets = storeGets(dir, [k.rover, k['broken-held'], k.spot]);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
    get('rover', { node: k.rover, pov: 'everyone' }),
    get('broken-held', { node: k['broken-held'], pov: 'everyone' }),
    get('spot', { node: k.spot, pov: 'everyone' }),
  ] }] }, { dir }));
  const shut = tmp(`${NAME}-shut-`);
  const shutFile = seed.file(shut);
  fs.writeFileSync(path.join(shut, 'not-a-folder'), 'a file where the store\'s folder would go');
  const b = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: shutFile }, requests: [
    get('rover', { node: k.rover, pov: 'everyone' }),
  ] }] }, { dir: shut, env: { ...S.childEnv(shut), TAPESTRY_LMDB_PATH: path.join(shut, 'not-a-folder', 'lmdb') } }));
  SPOILED = { a, b, seed, k, gets };
  return SPOILED;
}

/**
 * Node `id`'s answer against its hand answer: built, builtAt by Date.parse, json, then each check in order, whole. A
 * hand problem of 'a string' asks only for a nonempty string.
 */
function compare(d, seed, id, want = seed.expected.checks[id]) {
  assert(d.node === seed.keys[id], `${id}: node is the key asked (test plan, "graph check-node"); got ${show(d.node)}`);
  assert(d.built === want.built, `${id}: built is ${want.built}, whether the node carries tapestryJsonUpdatedAt (${ADR} Decision 3); got ${show(d.built)}`);
  if (want.builtAt === null) assert(d.builtAt === null, `${id}: builtAt is null (${ADR} Decision 3); got ${show(d.builtAt)}`);
  else assert(typeof d.builtAt === 'string' && /^\d{4}-\d\d-\d\dT/.test(d.builtAt) && Date.parse(d.builtAt) === Date.parse(want.builtAt), `${id}: builtAt is an ISO 8601 string of ${want.builtAt} (${ADR} Decision 3); got ${show(d.builtAt)}`);
  assert(d.json === want.json, `${id}: json is ${want.json} (${ADR} Decision 3); got ${show(d.json)}`);
  const idOf = new Map(Object.entries(seed.keys).map(([i, key]) => [key, i]));
  const brief = (cs) => cs.map((c) => `${idOf.get(c.schema && c.schema.tapestryKey) || show(c.schema)}:${c.outcome}/${c.cause}`);
  assert(d.checks.length === want.checks.length, `${id}: one check for each JSON Schema node list-validation-nodes lists (test plan); got ${show(brief(d.checks))}, want ${show(brief(want.checks))}`);
  want.checks.forEach((w, i) => {
    const g = d.checks[i];
    const label = `${id}'s check ${i + 1}, ${idOf.get(w.schema.tapestryKey)}`;
    if (w.problem === 'a string') {
      const { problem, ...rest } = w;
      void problem;
      assert(typeof g.problem === 'string' && g.problem.length > 0, `${label}: problem is _schemas.js's words, a nonempty string (${ADR} Decision 3); got ${show(g.problem)}`);
      const { problem: gp, ...grest } = g;
      void gp;
      assert(same(grest, rest), `${label}: by concept name, then schema name (test plan); got ${canon(grest).slice(0, 900)}, want ${canon(rest).slice(0, 900)}`);
    } else {
      assert(same(g, w), `${label}: by concept name, then schema name, each as the plan fixes it (${ADR} Decisions 2 and 3); got ${canon(g).slice(0, 1500)}, want ${canon(w).slice(0, 1500)}`);
    }
  });
}

/** _schemas.js over the seed, in a child of childEnv: judge's verdicts (CK9), readSchema and schemaOf (CK18), validatorOf (CK19). */
let PARTS = null;
function parts() {
  if (PARTS) return PARTS;
  const dir = tmp(`${NAME}-parts-`);
  const child = spawnSync(process.execPath, ['-e', `
    const out = {};
    (async () => {
      const Sch = require(${JSON.stringify(SCHEMAS)});
      const { readerOver } = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
      const W = require(${JSON.stringify(path.join(ROOT, 'test/helpers/wordGraph.js'))});
      const seed = W.seedWord();
      const k = seed.keys;
      const read = readerOver(seed.state);
      const judge = Sch.judge(read);
      const verdict = async (concept, id) => { const r = await judge.check(k[concept], seed.tapestryJson[id], {}); return { fits: r.fits, problems: r.problems }; };
      out.judge = { newcomer: await verdict('word', 'newcomer'), dogHeader: await verdict('word', 'dog-header') };
      const tagOf = (id) => {
        const n = seed.state.nodes.find((x) => x.props.tapestryKey === k[id]);
        const r = seed.state.rels.find((x) => x.from === n.eid && x.type === 'HAS_TAG' && seed.state.nodes.find((t) => t.eid === x.to).props.type === 'json');
        return r ? seed.state.nodes.find((t) => t.eid === r.to).props.value : null;
      };
      const dogOf = await Sch.schemaOf(read, k.dog);
      const pairOf = await Sch.schemaOf(read, k.pair);
      out.schemaOf = { dog: dogOf.schema || null, dogProblem: dogOf.problem || null, pairProblem: pairOf.problem || null };
      out.readSchemaIs = typeof Sch.readSchema;
      if (typeof Sch.readSchema === 'function') {
        const bare = JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', required: ['dog'] });
        out.readSchema = {
          dog: Sch.readSchema(tagOf('dog-schema'), 'dog'),
          bare: Sch.readSchema(bare, 'dog'),
          none: Sch.readSchema(null, 'tagless schema'),
          torn: Sch.readSchema(tagOf('torn-schema-schema'), 'torn schema'),
        };
      }
      const plain = Sch.validatorOf(W.oldWordSchema());
      const detailed = Sch.validatorOf(W.oldWordSchema(), { detail: true });
      out.validatorOf = {
        plain: plain.check ? plain.check(seed.tapestryJson['dog-header']).errors : plain,
        detailed: detailed.check ? detailed.check(seed.tapestryJson['dog-header']).errors : detailed,
      };
      const Ajv = require(require.resolve('ajv', { paths: [${JSON.stringify(ROOT)}] }));
      const v = new Ajv({ allErrors: true, strict: false }).compile(W.oldWordSchema());
      v(seed.tapestryJson['dog-header']);
      out.ajv = v.errors.map((e) => ({ keyword: e.keyword, schemaPath: e.schemaPath, instancePath: e.instancePath, params: e.params }));
    })().catch((e) => { out.error = String(e && e.stack || e); }).finally(() => process.stdout.write('RESULT:' + JSON.stringify(out)));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  PARTS = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(PARTS && !PARTS.error, `_schemas.js runs over the seed in a child; ${PARTS ? PARTS.error : (child.stderr || '').slice(-600)}`);
  return PARTS;
}

test('CK1: it is listed for an admin as a GET read for the owner and admins, with inputs node and pov alone and its refusals; /docs lists it; node is a required tapestryKey and pov is reads.js\'s', () => {
  const { a } = main();
  needDecl();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 2); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are node and pov, and no paging (test plan, "Each read"); got ${show(Object.keys(e.inputs))}`);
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

test('CK2: Rover passes dog\'s JSON Schema: outcome passes, cause null, problem null, no findings; json held, built true, builtAt an ISO 8601 string of its build date', () => {
  const { a, seed } = main();
  compare(ok(a, 'rover'), seed, 'rover');
  const c = ok(a, 'rover').checks[0];
  assert(c.outcome === 'passes' && c.cause === null && c.problem === null && same(c.findings, []), `a check that ran and passed (D59, rule 4); got ${show(c)}`);
});

test('CK3: Spot: animal\'s, dog\'s and word\'s JSON Schemas pass, and irish setter\'s fails with a required finding at irishSetter naming coat', () => {
  const { a, seed } = main();
  compare(ok(a, 'spot'), seed, 'spot');
});

test('CK4: tapestry protocol, built with no store entry: each of its three checks fails, cause no-json, builtAt its date; never built: built false, builtAt null, each check fails, cause no-json', () => {
  const { a, seed } = main();
  compare(ok(a, 'built-gone'), seed, 'built-gone');
  compare(ok(a, 'never-built'), seed, 'never-built');
});

test('CK5: broken schemas: no json tag, a json tag that is no JSON, and a schema that doesn\'t compile each give unchecked, cause schema, a problem in _schemas.js\'s words, before the store is read: broken held has a Tapestry JSON, broken bare none', () => {
  const { a, seed } = main();
  const held = ok(a, 'broken-held');
  const bare = ok(a, 'broken-bare');
  compare(held, seed, 'broken-held');
  compare(bare, seed, 'broken-bare');
  const [tagless, torn, wrong] = held.checks.map((c) => c.problem);
  assert(/json tag/.test(tagless) && /pars/.test(torn) && /compile/.test(wrong), `each problem says why in _schemas.js's words (readJson's and validatorOf's: "no json tag", "isn't JSON that parses", "doesn't compile"; ${ADR} Decision 3); got ${show([tagless, torn, wrong])}`);
  assert(same(bare.checks.map((c) => c.problem), held.checks.map((c) => c.problem)), `the schema is read first, so the problem is the same with no Tapestry JSON (D59, rule 1); got ${show(bare.checks.map((c) => c.problem))}`);
});

test('CK6: twin\'s concept pair has two JSON Schema nodes: two checks, A passes and B fails on graphContext, by schema name though B has the lower tapestryKey', () => {
  const { a, seed } = main();
  compare(ok(a, 'twin'), seed, 'twin');
});

test('CK7: Garbled\'s store entry holds a string: json unreadable, its check unchecked, cause unreadable-json, no findings; hollow\'s entry holds no data: json missing, cause no-json', () => {
  const { a, seed } = main();
  compare(ok(a, 'garbled'), seed, 'garbled');
  compare(ok(a, 'hollow'), seed, 'hollow');
});

test('CK8: build dates: seconds and milliseconds read as the same instant; a string, or 0, gives built true and builtAt null', () => {
  const { a, seed } = main();
  for (const id of ['ms-date', 'text-date', 'zero-date']) compare(ok(a, id), seed, id);
  assert(ok(a, 'ms-date').builtAt !== null && Date.parse(ok(a, 'ms-date').builtAt) === Date.parse(ok(a, 'built-gone').builtAt) && Date.parse(ok(a, 'built-gone').builtAt) === BUILT_AT * 1000,
    `a number above 10^12 reads as milliseconds, any other positive number as seconds (${ADR} Decision 3); got ${show([ok(a, 'ms-date').builtAt, ok(a, 'built-gone').builtAt])}`);
});

test('CK9: nothing set aside: newcomer\'s word type irishSetter, which word\'s stale list lacks, fails word\'s schema where judge().check passes it; the dog header fails word\'s pairs on word.wordTypes; twin\'s missing graphContext fails the schema that requires it', () => {
  const p = parts();
  assert(p.judge.newcomer.fits === true, `guard: judge().check sets word's stale list aside, so it passes the newcomer (ADR graph-operations-first-slice/0104 Decision 20); got ${show(p.judge.newcomer)}`);
  assert(p.judge.dogHeader.fits === false, `guard: judge().check keeps the pairs' const findings, so it fails the dog header; got ${show(p.judge.dogHeader)}`);
  const { a, seed } = main();
  compare(ok(a, 'newcomer'), seed, 'newcomer');
  const word = ok(a, 'dog-header').checks.find((c) => c.concept.tapestryKey === seed.keys.word);
  assert(word && word.outcome === 'fails' && word.findings.some((f) => f.path === 'word.wordTypes'), `the dog header fails word's schema on word.wordTypes (test plan, "Nothing is set aside"); got ${show(word)}`);
  const b = ok(a, 'twin').checks.find((c) => c.schema.tapestryKey === seed.keys['pair-schema-b']);
  assert(b && b.outcome === 'fails' && b.findings.some((f) => f.keyword === 'required' && f.params.missingProperty === 'graphContext'), `graphContext is judged like any other part; got ${show(b)}`);
});

test('CK10: the dog header\'s findings under word: for conceptHeader\'s pair, then word\'s, a const finding at word.wordTypes holding the list, with params.allowedValue, then its if finding', () => {
  const { a, seed } = main();
  compare(ok(a, 'dog-header'), seed, 'dog-header');
  const word = ok(a, 'dog-header').checks[1];
  const consts = word.findings.filter((f) => f.keyword === 'const');
  assert(consts.length === 2 && consts.every((f) => same(f.holds, ['word', 'conceptHeader'])) && same(consts.map((f) => f.params.allowedValue), ['conceptHeader', 'word']), `two const findings, each holding the list (test plan, "holds the value at the instance path"); got ${show(consts)}`);
});

test('CK11: checker\'s word types lack validationTool: the contains finding carries wants "validationTool" and holds the list, and its item findings, each a const holding one item, sit under its schema path, in ajv\'s order (items first)', () => {
  const { a, seed } = main();
  const d = ok(a, 'checker');
  const f = d.checks[0].findings;
  const contains = f.find((x) => x.keyword === 'contains');
  assert(contains && contains.wants === 'validationTool' && same(contains.holds, ['word', 'tool']) && same(contains.params, { minContains: 1 }), `the contains finding has wants, the const of its subschema, and holds (test plan, "graph check-node"); got ${show(contains)}`);
  const under = f.filter((x) => x !== contains);
  assert(under.length === 2 && under.every((x) => x.schemaPath.startsWith(`${contains.schemaPath}/`) && !('wants' in x)), `the item findings sit under the contains finding's schema path, for the page to fold; got ${show(under)}`);
  compare(d, seed, 'checker');
});

test('CK12: mutt\'s kennel.breed "poodle" is none of 47 breeds: an enum finding with params.allowedValues, all 47, and holds "poodle"', () => {
  const { a, seed } = main();
  const d = ok(a, 'mutt');
  const e = d.checks[0].findings[0];
  assert(e && e.keyword === 'enum' && same(e.params.allowedValues, BREEDS) && e.holds === 'poodle', `the enum finding carries every allowed value and holds (${ADR} Decision 9, the long enum); got ${show(e).slice(0, 600)}`);
  compare(d, seed, 'mutt');
});

test('CK13: relic\'s Tapestry JSON holds cameFrom, which closed form\'s schema doesn\'t take: an additionalProperties finding naming cameFrom, words "`cameFrom` isn\'t a field the schema takes", though the node carries the install record', () => {
  const { a, seed } = main();
  compare(ok(a, 'relic'), seed, 'relic');
});

test('CK14: the answer is { node, pov, built, builtAt, json, checks }; each check { schema, concept, outcome, cause, problem, findings }, schema { tapestryKey, name }, concept { tapestryKey, name, key }; each finding { keyword, path, schemaPath, params, words }, holds for const, enum and contains, wants for contains; every seeded node\'s checks in order', () => {
  const { a, seed } = main();
  for (const id of NODES_CHECKED) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer is ${show(ANSWER_KEYS)} (test plan); got ${show(Object.keys(d))}`);
    assert(d.pov && d.pov.name === 'everyone' && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']), `${id}: pov is reads.js's; got ${show(d.pov)}`);
    for (const c of d.checks) {
      assert(same(Object.keys(c).sort(), CHECK_KEYS), `${id}: a check is ${show(CHECK_KEYS)}; got ${show(Object.keys(c))}`);
      assert(same(Object.keys(c.schema).sort(), ['name', 'tapestryKey']) && same(Object.keys(c.concept).sort(), ['key', 'name', 'tapestryKey']), `${id}: schema { tapestryKey, name }, concept { tapestryKey, name, key }; got ${show([c.schema, c.concept])}`);
      for (const f of c.findings) {
        const want = [...FINDING_KEYS, ...(['const', 'enum', 'contains'].includes(f.keyword) ? ['holds'] : []), ...(f.keyword === 'contains' ? ['wants'] : [])].sort();
        assert(same(Object.keys(f).sort(), want), `${id}: a ${f.keyword} finding is ${show(want)}; got ${show(Object.keys(f))}`);
      }
    }
    compare(d, seed, id);
  }
  assert(ok(a, 'rover-owner').pov.name === 'owner', `pov reads owner by default; got ${show(ok(a, 'rover-owner').pov)}`);
});

test('CK15: refusals: no node is missing-input; a key no node has, or a change entry\'s, is unknown-node; a malformed key, an unknown input and a malformed pov are refused; a pov it can\'t read is unknown-pov; a visitor gets 401 and a stranger 403; an admin reads what the owner reads; every answer validates against the declared result', () => {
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
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-result-`)) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of [...NODES_CHECKED, 'rover-owner']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('CK16: it only reads, the store included: every statement a read, the graph as it was, nothing signed or published, and the store\'s entries the same after the calls', () => {
  const { a, seed, before, after, storeBefore, storeAfter } = main();
  ok(a, 'rover');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(Object.keys(storeBefore).length === seed.entries.length, `guard: the store holds the seed's ${seed.entries.length} entries before the calls; got ${Object.keys(storeBefore).length}`);
  assert(same(storeAfter, storeBefore), `the store's entries are the same after the calls: a mark reads the store and writes nothing (D59); keys before ${show(Object.keys(storeBefore).length)}, after ${show(Object.keys(storeAfter).length)}`);
});

test('CK17: the command graph check-node prints the route\'s body, and its refusal exits 1; check-node.js holds no 64-character hex; the catalog\'s §1 has its row citing ADR tapestry-explorer-read/0005, and "At a glance" counts it among the graph reads', () => {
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
  assert(!/[0-9a-f]{64}/i.test(code), `${NAME}.js holds no 64-character hex`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`node`', '`pov?`', '`built`', '`builtAt`', '`json`', '`checks`', 'tapestry-explorer-read/0005', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 2; Constraints: "A new operation moves docs/GRAPH_OPERATIONS_CATALOG.md"); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('CK18: _schemas.js\'s readSchema(value, label) gives schemaOf\'s schema for a JSON Schema node\'s json tag, the jsonSchema section, else the object, with no $schema; { problem } for no tag and for no JSON; schemaOf answers as before', () => {
  const p = parts();
  assert(p.schemaOf.dog && same(p.schemaOf.dog.required, ['dog']) && !('$schema' in p.schemaOf.dog), `guard: schemaOf reads dog's one schema node as before; got ${show(p.schemaOf)}`);
  assert(typeof p.schemaOf.pairProblem === 'string' && /more than one/.test(p.schemaOf.pairProblem), `guard: schemaOf still refuses a concept with two schema nodes (BIBLE §10, rule 11); got ${show(p.schemaOf.pairProblem)}`);
  assert(p.readSchemaIs === 'function', `_schemas.js exports readSchema(value, label) → { schema } or { problem }, one schema node's json tag read as schemaOf reads it (${ADR} Decision 3); it is ${p.readSchemaIs}`);
  const r = p.readSchema;
  assert(r.dog && same(r.dog.schema, p.schemaOf.dog) && !('problem' in r.dog), `readSchema of dog's json tag is schemaOf's schema; got ${show(r.dog)}`);
  assert(r.bare && same(r.bare.schema, { type: 'object', required: ['dog'] }), `with no jsonSchema section, the object itself, with no $schema; got ${show(r.bare)}`);
  for (const [label, x] of [['no json tag', r.none], ['a json tag that is no JSON', r.torn]]) {
    assert(x && typeof x.problem === 'string' && x.problem.length > 0 && !('schema' in x), `${label}: { problem } in _schemas.js's words; got ${show(x)}`);
  }
});

test('CK19: validatorOf(schema) gives errors of { keyword, schemaPath } alone, as today; validatorOf(schema, { detail: true }) adds each error\'s instancePath and params, as ajv gives them', () => {
  const p = parts();
  const plain = p.validatorOf.plain;
  assert(Array.isArray(plain) && plain.length === p.ajv.length && plain.every((e) => same(Object.keys(e).sort(), ['keyword', 'schemaPath'])), `guard: without detail each error is { keyword, schemaPath } alone (graph enumerate's refuses-references); got ${show(plain).slice(0, 400)}`);
  const detailed = p.validatorOf.detailed;
  assert(Array.isArray(detailed) && same(detailed, p.ajv), `with detail: true each error also carries instancePath and params (${ADR} Decision 3), for check-node's findings; got ${show(detailed).slice(0, 600)}, want ${show(p.ajv).slice(0, 600)}`);
});

test('CK20: a store entry the store can\'t decode is a Tapestry JSON the Explorer can\'t read, for that node alone: json unreadable, and each check whose JSON Schema can be used unchecked, cause unreadable-json (D59, rule 3); a JSON Schema it can\'t use still reads cause schema (rule 1 first); every other node reads as before; a store that can\'t open still fails the read (review round 1, Non-blocking 3)', () => {
  const { a, b, seed, k, gets } = spoiled();
  for (const id of ['rover', 'broken-held']) {
    assert(gets[k[id]] && typeof gets[k[id]].threw === 'string', `guard: the store's own get can't decode ${id}'s entry, so it throws (wordGraph.js's UNDECODABLE); got ${show(gets[k[id]])}`);
  }
  assert(gets[k.spot] && gets[k.spot].data && typeof gets[k.spot].data === 'object', `guard: Spot's entry reads as the seed put it; got ${show(gets[k.spot]).slice(0, 300)}`);
  const shut = b.req('rover');
  assert(shut.status >= 500 && shut.body && shut.body.success === false, `guard: a store that can't open fails the read, and the card shows X36 (${ADR} Decision 3: "A store that cannot open fails the read"); got ${shut.status} ${show(shut.body).slice(0, 400)}`);
  needDecl();
  const NB3 = `review round 1, Non-blocking 3: one entry the store can't decode reads json unreadable, as D59's third rule asks ("Could not be checked" with RS10 for that word alone), not a failed read and X36`;
  /** The hand answer with the entry unreadable: rule 1 still first, then rule 3. */
  const unreadable = (id) => {
    const want = seed.expected.checks[id];
    return { ...want, json: 'unreadable', checks: want.checks.map((c) => (c.cause === 'schema' ? c : { ...c, outcome: 'unchecked', cause: 'unreadable-json', problem: null, findings: [] })) };
  };
  for (const id of ['rover', 'broken-held']) {
    const x = a.req(id);
    assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.checks), `${id}'s store entry can't be decoded: check-node answers 200 with json unreadable (${NB3}); got ${x.status} ${show(x.body).slice(0, 600)}`);
    compare(x.body.data, seed, id, unreadable(id));
  }
  const rover = a.req('rover').body.data.checks[0];
  assert(rover.outcome === 'unchecked' && rover.cause === 'unreadable-json', `Rover's check of dog's JSON Schema reads unchecked, cause unreadable-json (D59, rule 3); got ${show(rover)}`);
  assert(a.req('broken-held').body.data.checks.every((c) => c.cause === 'schema'), `broken held's three JSON Schemas the Explorer can't use still read cause schema: rule 1 comes before the store is read (${ADR} Decision 3); got ${show(a.req('broken-held').body.data.checks.map((c) => c.cause))}`);
  assert(a.req('spot').status === 200, `Spot, whose entry reads, answers 200 beside them; got ${a.req('spot').status} ${show(a.req('spot').body).slice(0, 400)}`);
  compare(a.req('spot').body.data, seed, 'spot');
});

/** CK21's three cases, in one child: the store module's get and getDb stubbed, _word.js's storedJsonOf called on each. */
function storedJsonCases() {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const word = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/graph/_word.js'))});
    const out = { exported: typeof word.storedJsonOf === 'function' };
    const decode = new Error('Unexpected end of MessagePack data');
    const fault = new Error('MDB_CORRUPTED: Located page was wrong type');
    const cases = {
      undecodable: { get: () => { throw decode; }, db: { getBinary: () => Buffer.from([0x95]) } },
      storeFault: { get: () => { throw fault; }, db: { getBinary: () => { throw fault; } } },
      cantOpen: { get: () => { throw new Error('ENOTDIR: not a directory, mkdir'); }, open: new Error('ENOTDIR: not a directory, mkdir') },
    };
    for (const [name, c] of Object.entries(cases)) {
      store.get = c.get;
      store.getDb = () => { if (c.open) throw c.open; return c.db; };
      try {
        out[name] = { answer: out.exported ? word.storedJsonOf('00000000-0000-4000-8000-0000000000aa') : null };
      } catch (err) {
        out[name] = { threw: String(err && err.message) };
      }
    }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-stored-`)) });
  const line = (child.stdout || '').split('RESULT:')[1];
  if (!line) throw new Error(`CK21's child gave no result: exit ${child.status}, ${(child.stderr || '').slice(0, 600)}`);
  return JSON.parse(line);
}

test('CK21: _word.js\'s storedJsonOf reads an entry whose bytes read but won\'t decode as { problem }, so its word alone reads unreadable; an LMDB fault once the store has opened, which fails the raw read too, still fails the read, as a store that can\'t open does (review round 2, Non-blocking 1)', () => {
  const r = storedJsonCases();
  assert(r.exported, `_word.js exports storedJsonOf, which check-node and list-node-concepts call (${ADR}, Amendment 1); got ${show(r)}`);
  const u = r.undecodable;
  assert(u && u.answer && typeof u.answer.problem === 'string' && !('json' in u.answer) && !u.answer.missing, `an entry whose raw bytes read but won't decode gives { problem }, not missing, so check-node reads json unreadable (D59, rule 3); got ${show(u)}`);
  assert(r.cantOpen && typeof r.cantOpen.threw === 'string' && /ENOTDIR/.test(r.cantOpen.threw), `guard: a store that can't open throws, so the read fails (${ADR} Decision 3); got ${show(r.cantOpen)}`);
  const f = r.storeFault;
  assert(f && typeof f.threw === 'string' && /MDB_CORRUPTED/.test(f.threw), `review round 2, Non-blocking 1: an LMDB fault once the store has opened fails the raw read too (getBinary), so storedJsonOf throws it and the read fails with "Try again", rather than every word reading "Could not be checked"; got ${show(f)}`);
});

test('CK22: a relationship record holding no JSON document (neither Tapestry JSON nor a json tag node) reads unchecked, cause no-document; with a json tag it still fails with no-json (story tapestry-explorer-connections #7)', () => {
  needDecl();
  const s1 = seedWord();
  const recKey = s1.keys.record;
  const rovKey = s1.keys.rover;
  const dir1 = tmp(`${NAME}-nodoc-`);
  const file1 = path.join(dir1, 'graph.json');
  // Remove any json tags on record, and omit store entries for record and rover.
  const state1 = JSON.parse(JSON.stringify(s1.state));
  const recNode = state1.nodes.find((n) => n.props.tapestryKey === recKey);
  const tagIds = new Set(state1.rels.filter((r) => r.from === recNode.eid && r.type === 'HAS_TAG').map((r) => r.to)
    .filter((tid) => { const tn = state1.nodes.find((n) => n.eid === tid); return tn && tn.props.type === 'json'; }));
  state1.rels = state1.rels.filter((r) => !tagIds.has(r.to));
  require('../../helpers/graphFake').writeState(file1, state1);
  // Seed a different key in the store so LMDB opens cleanly without an entry for recKey or rovKey.
  require('../../helpers/propertyGraph').storeEntries(dir1, [[s1.keys.spot, { word: { slug: 'spot', name: 'Spot' } }]]);
  const r1 = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file1 }, requests: [
    get('rec-nodoc', { node: recKey, pov: 'everyone' }),
    get('rov-nojson', { node: rovKey, pov: 'everyone' }),
  ] }] }, { dir: dir1 }));
  const recRes = r1.req('rec-nodoc').body.data;
  const rovRes = r1.req('rov-nojson').body.data;
  assert(recRes && recRes.checks.length === 2 && recRes.checks.every((c) => c.outcome === 'unchecked' && c.cause === 'no-document' && c.findings.length === 0),
    `CK22: relationship record with no JSON document gets unchecked/no-document; got ${show(recRes && recRes.checks)}`);
  assert(rovRes && rovRes.checks.length >= 1 && rovRes.checks.every((c) => c.outcome === 'fails' && c.cause === 'no-json'),
    `CK22: non-record word without LMDB entry still fails with no-json; got ${show(rovRes && rovRes.checks)}`);

  // With a json tag node present (and still no LMDB entry), record still gets fails/no-json per D59.
  const dir2 = tmp(`${NAME}-withjsontag-`);
  const file2 = path.join(dir2, 'graph.json');
  const state2 = JSON.parse(JSON.stringify(state1));
  const jtag = { eid: state2.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { type: 'json', value: '{}', tapestryKey: require('crypto').randomUUID() } };
  state2.nodes.push(jtag);
  state2.rels.push({ eid: state2.nextEid++, type: 'HAS_TAG', from: recNode.eid, to: jtag.eid, props: {} });
  require('../../helpers/graphFake').writeState(file2, state2);
  require('../../helpers/propertyGraph').storeEntries(dir2, [[s1.keys.spot, { word: { slug: 'spot', name: 'Spot' } }]]);
  const r2 = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file2 }, requests: [
    get('rec-tag', { node: recKey, pov: 'everyone' }),
  ] }] }, { dir: dir2 }));
  const recTagRes = r2.req('rec-tag').body.data;
  assert(recTagRes && recTagRes.checks.every((c) => c.outcome === 'fails' && c.cause === 'no-json'),
    `CK22: relationship record holding a json tag without LMDB still fails with no-json; got ${show(recTagRes && recTagRes.checks)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
