'use strict';
/**
 * graph check-validation: up to 100 words, each against every JSON Schema of every concept it belongs to, the JSON and the
 * JSON Schema both from the Tapestry LMDB.
 *
 *   Story: engineering-team/stories/graph-health-overview/2-node-status.md
 *   ADR:   engineering-team/decisions/graph-health-overview/0002-node-status-one-read-for-the-rows-and-one-for-validation.md
 *          (Decision 4)
 *   Plan:  engineering-team/stories/graph-health-overview/2-node-status.test-plan.md
 *
 * Stack-free. The graph is test/helpers/nodeStatusGraph.js's, with its entries in a Tapestry LMDB of the run's own; the
 * answers there are by hand (VALIDATION).
 *
 *   CV1 [AC3] every word's outcome, causes and concepts, by hand
 *   CV2 [AC3] the JSON Schema is the Tapestry LMDB's: tom fails, though graph check-node, which reads the json tag, passes it
 *   CV3 [AC3] where the two copies are the same, the outcome is the one graph check-nodes' checks add up to
 *   CV4       an entry for each key asked, once, in order; a key that is no word's has a null outcome, and says so
 *   CV5 [AC8] it only reads, the store included; as many statements for 3 keys as for 100, six at most
 *   CV6       1 to 100 keys; who may read; refusals; the point of view decides nothing
 *   CV7       the declared result; the command; the catalog; no hex key
 *   CV8       one step reads a stored JSON Schema: _storedSchema.js, for check-validation and _readiness.js alike
 *
 * EXPECTED NOW (pre-implementation): all FAIL. There is no operation graph check-validation, and no _storedSchema.js.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/operationsCatalog');
const G = require('../../helpers/nodeStatusGraph');
const { seedLmdb } = require('../../helpers/fieldGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph check-validation');

const NAME = 'check-validation';
const DIR = path.join(ROOT, 'src/operations/catalog/graph');
const DECL = path.join(DIR, `${NAME}.js`);
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR graph-health-overview/0002 Decision 4';
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const same = (a, b) => canon(a) === canon(b);

const url = (op, nodes, query = { pov: 'everyone' }) => `/api/tapestry/graph/${op}?${new URLSearchParams([...nodes.map((k) => ['nodes', k]), ...Object.entries(query)])}`;
const get = (id, nodes, query, caller = 'owner') => ({ id, method: 'GET', url: url(NAME, nodes, query), caller });

function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `const store = require(${JSON.stringify(STORE)}); const out = {}; for (const key of store.listKeys(10000)) out[key] = store.get(key); process.stdout.write('RESULT:' + JSON.stringify(out));`],
    { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

const STRANGERS = ['value', 'atom-1', 'person-in', 'tag-in', 'placeholder-in', 'lonely-set', 'tag-out'];
let MAIN = null;
function main() {
  assert(fs.existsSync(DECL), `src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR})`);
  if (MAIN) return MAIN;
  const seed = G.seedStatus();
  const k = seed.keys;
  const dir = tmp(`${NAME}-`);
  const file = seed.file(dir);
  seedLmdb(dir, seed.entries);
  const ask = (requests, cli = []) => {
    const from = S.readState(file).log.length;
    const a = S.answered(S.runHarness({ spy: true, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir }));
    return { a, log: S.readState(file).log.slice(from) };
  };
  const fresh = (n) => Array.from({ length: n }, () => crypto.randomUUID());
  const three = [k.rex, k.tom, k.lost];
  const unknown = crypto.randomUUID();
  const [before, storeBefore] = [S.readState(file), storeIn(dir)];
  const { a } = ask([
    get('words', G.WORD_IDS.map((id) => k[id])),
    get('mixed', [k.tom, unknown, 'no uuid', k.rex, k.tom, ...STRANGERS.map((id) => k[id])]),
    get('hundred', [...three, ...fresh(97)]), get('too-many', fresh(101)), get('none', []),
    get('three', three), get('default', three, {}), get('admin', three, undefined, 'admin'), get('stranger', three, undefined, 'stranger'), get('visitor', three, undefined, 'visitor'),
    get('pov-admin', three, { pov: S.ADMIN }), get('unknown-input', three, { limit: 5 }),
    { id: 'marks', method: 'GET', url: url('check-nodes', G.WORD_IDS.map((id) => k[id])), caller: 'owner' },
    { id: 'page', method: 'GET', url: `/api/tapestry/graph/check-node?node=${k.tom}&pov=everyone`, caller: 'owner' },
  ], [{ id: 'cli', argv: ['graph', NAME, ...three.flatMap((x) => ['--nodes', x]), '--pov', 'everyone'] }, { id: 'cli-bad', argv: ['graph', NAME, '--nodes', k.rex, '--pov', 'house'] }]);
  const logs = [three, [...three, ...G.WORD_IDS.map((id) => k[id]), ...fresh(40)]].map((nodes) => ask([get('one', nodes)]).log);
  MAIN = { a, k, unknown, logs, before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir) };
  return MAIN;
}
function entries(id) {
  const x = main().a.req(id);
  assert(x.status === 200 && x.body && x.body.data && Array.isArray(x.body.data.entries), `${id}: answers 200 with its entries (${ADR}); got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data.entries;
}
const entryOf = (id) => entries('words').find((e) => e.node === main().k[id]);

test('CV1 [AC3]: each word is checked against every JSON Schema of every concept it belongs to: a failure wins over one that can\'t be checked, and names the concepts it doesn\'t fit, most specific first, each once; with no Tapestry JSON it says so and names none; with no JSON Schema the outcome is null', () => {
  const wrong = [];
  const said = (e) => [e.outcome, e.causes, e.concepts.map((c) => c.name)];
  for (const [id, want] of Object.entries(G.VALIDATION)) if (!same(said(entryOf(id)), want)) wrong.push(`${id}: want ${show(want)}; got ${show(said(entryOf(id)))}`);
  assert(wrong.length === 0, wrong.join('; '));
  assert(same(entryOf('half').concepts, [{ tapestryKey: main().k.dog, name: 'dog' }]), `a concept is its key and its name; got ${show(entryOf('half').concepts)}`);
  assert(same(said(entryOf('dog')), [null, [], []]), 'a concept header is a word like any other');
});

test('CV2 [AC3]: the JSON Schema is the one in the Tapestry LMDB: tom fails it, though graph check-node, which reads the json tag, passes him', () => {
  const page = main().a.req('page').body.data;
  assert(same(page.checks.filter((c) => c.concept.name === 'cat').map((c) => c.outcome), ['passes']), `guard: the json tag's copy; got ${show(page.checks)}`);
  assert(entryOf('tom').outcome === 'fails', show(entryOf('tom')));
});

test('CV3 [AC3]: for a word whose JSON Schemas have two equal copies, the outcome is what graph check-nodes\' checks add up to: fails, else unchecked, else passes', () => {
  const differ = ['tom', 'lost', 'both', 'cracked', 'neither'];
  const seen = new Set();
  for (const id of G.WORD_IDS.filter((x) => !differ.includes(x))) {
    const all = entries('marks').find((e) => e.node === main().k[id]).checks.map((c) => c.outcome);
    const want = ['fails', 'unchecked', 'passes'].find((x) => all.includes(x)) || null;
    seen.add(want);
    assert(entryOf(id).outcome === want, `${id}: want ${show(want)}; got ${show(entryOf(id))}`);
  }
  assert(seen.size === 4, `guard: each outcome is met; got ${show([...seen])}`);
});

test('CV4: entries holds one for each key asked, once, in the order first asked; a key no node has, text that is no UUID, an Atom, a value, a person, a tag, a placeholder and an orphan have a null outcome, the cause no-word and no concept, which a word with no JSON Schema doesn\'t have', () => {
  const { k, unknown } = main();
  const got = entries('mixed');
  assert(same(got.map((e) => e.node), [k.tom, unknown, 'no uuid', k.rex, ...STRANGERS.map((id) => k[id])]), show(got.map((e) => e.node)));
  for (const e of got.filter((x) => ![k.tom, k.rex].includes(x.node))) assert(same([e.outcome, e.causes, e.concepts], [null, ['no-word'], []]), show(e));
  assert(same(entryOf('loose').causes, []), show(entryOf('loose')));
});

test('CV5 [AC8]: it changes neither the graph nor the store, and sends the same statements, six at most and all reads, for 3 keys as for almost a hundred', () => {
  const m = main();
  assert(same(m.before.nodes, m.after.nodes) && same(m.before.rels, m.after.rels), 'the graph is as it was');
  assert(same(m.storeBefore, m.storeAfter), 'and the store');
  const [few, many] = m.logs;
  assert(few.length > 0 && few.length === many.length && many.length <= 6 && [...few, ...many].every((x) => x.call === 'read'), `got ${few.length} and ${many.length}`);
});

test('CV6: it takes 1 to 100 tapestryKeys; the owner and an admin read it, from any point of view, with one answer; a stranger, a visitor, an unknown input and an unknown point of view are refused', () => {
  const { a } = main();
  assert(entries('hundred').length === 100, '100 keys');
  for (const id of ['default', 'admin']) assert(same(entries(id), entries('three')), `${id}: the same entries`);
  for (const [id, status, code] of [['too-many', 400, 'invalid-input'], ['none', 400, 'missing-input'], ['stranger', 403], ['visitor', 401], ['pov-admin', 400, 'unknown-pov'], ['unknown-input', 400, 'unknown-input']]) {
    const x = a.req(id);
    assert(x.status === status && x.body.success === false && (!code || x.body.code === code), `${id}: ${status} ${code || ''}; got ${x.status} ${show(x.body).slice(0, 200)}`);
  }
});

test('CV7: the answer is { pov, entries }, an entry { node, outcome, causes, concepts }, valid against the declared result; the command prints the route\'s answer and exits 1 on a refusal; the catalog lists it among the graph reads; the file holds no 64-character hex', () => {
  const { a } = main();
  const { data } = a.req('words').body;
  assert(same(Object.keys(data).sort(), ['entries', 'pov']) && data.entries.every((e) => same(Object.keys(e).sort(), ['causes', 'concepts', 'node', 'outcome'])), show(Object.keys(data)));
  const validate = new (require('ajv'))({ strict: false }).compile(require(DECL).result.schema);
  for (const id of ['words', 'mixed']) assert(validate(a.req(id).body.data), `${id}: ${show((validate.errors || []).slice(0, 3))}`);
  assert(same(JSON.parse(a.cmd('cli').stdout), a.req('three').body), 'the command prints what the route answers');
  assert(a.cmd('cli-bad').code === 1, 'and exits 1 on a refusal');
  const problems = C.countedProblems(fs.readFileSync(CATALOG, 'utf8'), 'Graph reads', [NAME]);
  assert(problems.length === 0, `the catalog's §1 has its row and "At a glance" its name; got ${show(problems)}`);
  assert(!/[0-9a-f]{64}/i.test(fs.readFileSync(DECL, 'utf8')), 'no 64-character hex');
});

test('CV8: _storedSchema.js holds the step that checks a word against a JSON Schema from the Tapestry LMDB; check-validation.js and _readiness.js both take it from there, and _readiness.js keeps no copy', () => {
  assert(fs.existsSync(path.join(DIR, '_storedSchema.js')), `src/operations/catalog/graph/_storedSchema.js does not exist yet (${ADR})`);
  const code = (f) => S.stripComments(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const f of [`${NAME}.js`, '_readiness.js']) assert(/require\('\.\/_storedSchema'\)/.test(code(f)), `${f} requires ./_storedSchema`);
  assert(!/has no jsonSchema section/.test(code('_readiness.js')), '_readiness.js no longer words an unusable JSON Schema itself');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
