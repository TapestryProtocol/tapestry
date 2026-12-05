'use strict';
/**
 * rules list-rules — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.md (AC1 to AC5)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0051-rules-list-rules.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.test-plan.md
 *
 * Stack-free: the real catalog, every statement on the Cypher engine (graphFake { engine: 'cypher' }), over a graph this
 * file builds: the graph rule concept, with elements for some of the rules.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const PG = require('../../helpers/propertyParentsGraph');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');
const { entries } = require('../../helpers/rulebook');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules list-rules');

const ROUTE = '/api/tapestry/rules/list-rules';
const OTHER = P.OTHER;
const DECL = path.join(ROOT, 'src/operations/catalog/rules/list-rules.js');
const ELEMENTS = path.join(ROOT, 'firmware/versions/v1.0.0/concepts/graph-rule/elements');
const HEADER = `39998:${TA}:graph-rule`;
const FIELDS = ['number', 'name', 'says', 'kind', 'refusesOrReports', 'enforcedBy', 'status', 'source', 'refuses', 'refusals', 'checked', 'repaired', 'installed'];
const NO_CODE = ['tapestry-key-unique', 'tapestry-link-names-a-node'];
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
const fileOf = (name) => JSON.parse(fs.readFileSync(path.join(ELEMENTS, `${name}.json`), 'utf8'));
const need = () => { if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/rules/list-rules.js does not exist yet (ADR graph-operations-first-slice/0051 Decision 1)'); };

/** The rules this checkout's code holds, by name. */
const codeFiles = () => fs.readdirSync(path.join(ROOT, 'src/operations/rules')).filter((f) => f.endsWith('.js') && f !== 'index.js');
const codeRules = () => new Map(require(path.join(ROOT, 'src/operations/rules')).loadRules().rules.map((r) => [r.name, r]));

/** A graph with the graph rule concept → { b, s, sup, set, element(name, opts) }. */
function graph() {
  const s = G.emptyState();
  const b = P.over(s);
  const concept = (uuid, name) => {
    const h = b.lettered({ uuid, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name, tags: [['d', uuid.split(':')[2]], ['names', name, `${name}s`]] });
    const sup = b.lettered({ uuid: `39999:${TA}:${uuid.split(':')[2]}-superset`, labels: ['ListItem', 'Superset'], name: `superset ${name}`, tags: [] });
    b.link(h, 'IS_THE_CONCEPT_FOR', sup);
    return sup;
  };
  const sup = concept(HEADER, 'graph rule');
  const elsewhere = concept(`39998:${TA}:memo`, 'memo');
  const set = b.eventless({ uuid: `39999:${TA}:rules-i-like`, labels: ['Set'], name: 'rules I like', tags: [] });
  b.link(sup, 'IS_A_SUPERSET_OF', set);
  const element = (name, { json = JSON.stringify(fileOf(name)), under = sup, author = TA } = {}) => {
    const n = b.lettered({ uuid: `39999:${author}:${name}-${under.eid}`, labels: ['ListItem'], name, author, tags: [['z', HEADER], ['json', json]] });
    b.link(under, 'HAS_ELEMENT', n);
    return n;
  };
  return { s, b, sup, set, elsewhere, element };
}
function runOver(s, dir, requests, cli = [], env) {
  const file = path.join(dir, 'graph.json');
  G.writeState(file, s);
  return S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir, ...(env ? { env } : {}) }));
}
const get = (id, caller = 'admin', query = '') => ({ id, method: 'GET', url: `${ROUTE}${query}`, caller });
const ok = (r, id) => { const x = r.req(id); assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 400)}`); return x.body.data; };
const byName = (d) => Object.fromEntries(d.rules.map((r) => [r.name, r]));

let main = null;
function mainRun() {
  need();
  if (main) return main;
  const dir = tmp('list-rules-');
  const g = graph();
  const backwards = (x) => (Array.isArray(x) ? x.map(backwards) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, backwards(v)])) : x);
  g.element('relationship-type-allowed', { json: JSON.stringify(backwards(fileOf('relationship-type-allowed'))) });
  g.element('tapestry-key-unique', { under: g.set });
  g.element('property-has-one-parent', { json: 'lmdb:00000000-0000-4000-8000-00000000000a' });
  const changed = fileOf('word-types-hold-concept-keys');
  changed.graphRule.says += ' And one more word.';
  g.element('word-types-hold-concept-keys', { json: JSON.stringify(changed) });
  g.element('tapestry-link-names-a-node', { json: '{' });
  const [missing, moved, theirs] = entries().map((e) => e.name).filter((n) => !['relationship-type-allowed', 'tapestry-key-unique', 'property-has-one-parent', 'word-types-hold-concept-keys', 'tapestry-link-names-a-node'].includes(n));
  g.element(moved, { under: g.elsewhere });
  g.element(theirs, { author: OTHER });
  // Two by one name: another author's beside the instance's own, read first. The own one decides.
  const both = entries().map((e) => e.name).filter((n) => !['relationship-type-allowed', 'tapestry-key-unique', 'property-has-one-parent', 'word-types-hold-concept-keys', 'tapestry-link-names-a-node', missing, moved, theirs].includes(n))[0];
  g.element(both, { author: OTHER, json: '{}' });
  g.element(both);
  // Named like a rule, in the class thread, but neither a letter's node nor an element, so install doesn't look at it.
  g.b.link(g.sup, 'HAS_ELEMENT', g.b.eventless({ uuid: `39999:${TA}:${missing}-set`, labels: ['Set'], name: missing, tags: [['json', JSON.stringify(fileOf(missing))]] }));
  P.storeEntries(dir, [['00000000-0000-4000-8000-00000000000a', fileOf('property-has-one-parent')]]);
  const before = JSON.stringify([g.s.nodes, g.s.rels]);
  const r = runOver(g.s, dir, [
    get('all'), get('owner', 'owner'), get('visitor', 'visitor'), get('stranger', 'stranger'), get('extra', 'admin', '?rule=x'),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
  ], [{ id: 'cli', argv: ['rules', 'list-rules'] }]);
  const after = G.readState(path.join(dir, 'graph.json'));
  main = { r, missing, moved, theirs, both, unchanged: before === JSON.stringify([after.nodes, after.rels]) };
  return main;
}

test('LR1: the rulebook\'s rules, by number, each field the rulebook\'s own words', () => {
  const d = ok(mainRun().r, 'all');
  const book = entries();
  assert(d.bookRead === true, `the rulebook was read; got ${show(d.bookRead)}`);
  assert(show(d.rules.map((r) => r.number)) === show(book.map((e) => e.number).sort((a, b) => a - b)), `by number; got ${show(d.rules.map((r) => r.number))}`);
  for (const e of book) {
    const got = byName(d)[e.name];
    assert(got && show(Object.keys(got)) === show(FIELDS), `${e.name} has these fields, in order; got ${show(got && Object.keys(got))}`);
    const want = fileOf(e.name).graphRule; // test/firmware-graph-rules.test.js holds each file to its entry
    assert(got.number === e.number && got.status === String(e.fields.status).replace(/\.$/, ''), `${e.name}'s number and status are the rulebook's; got ${show([got.number, got.status])}`);
    for (const f of ['says', 'kind', 'refusesOrReports', 'enforcedBy', 'source']) assert(typeof got[f] === 'string' && got[f] && got[f] === want[f], `${e.name}'s ${f}; got ${show(got[f])}`);
  }
});

test('LR2: what the code does with each: refuses, its refusals, checked and repaired; null for the two with no file', () => {
  const d = ok(mainRun().r, 'all');
  const code = codeRules();
  for (const r of d.rules) {
    const rule = code.get(r.name);
    if (!rule) {
      assert(NO_CODE.includes(r.name) && r.refuses === null && show(r.refusals) === '[]' && r.checked === false && r.repaired === false, `${r.name} has no rule file; got ${show(r)}`);
      continue;
    }
    assert(r.refuses === rule.refuses && show(r.refusals) === show(rule.refusals.map(({ code: c, status, when }) => ({ code: c, status, when }))), `${r.name} refuses as its file says; got ${show([r.refuses, r.refusals])}`);
    assert(r.checked === (typeof rule.scan === 'function'), `${r.name} is checked when it has a scan; got ${show(r.checked)}`);
  }
  const RAN = ['relationship-type-allowed', 'field-mark-allowed', 'concept-slug-unique', 'class-thread-acyclic', 'set-has-a-parent', 'property-has-one-parent', 'word-types-hold-concept-keys'];
  assert(show(d.rules.filter((r) => r.checked).map((r) => r.name)) === show(RAN), `the seven the check runs (story #53 gives set-has-a-parent a scan, story #54 rules 2 to 5); got ${show(d.rules.filter((r) => r.checked).map((r) => r.name))}`);
  assert(show(d.rules.filter((r) => r.refuses === false).map((r) => r.number)) === show([11, 12]), 'rules 11 and 12 only report');
});

test('LR3: the rules it says are repaired are the ones whose findings carry a fix', async () => {
  const rows = ok(mainRun().r, 'all').rules;
  const ctxs = [await PG.preparePropertyParents('list-rules-fixes'), await W.seedWordTypes('list-rules-words')];
  // Story graph-operations-first-slice #53: a third graph, classThreadSeed's, breaks set-has-a-parent.
  const sets = require('../../helpers/classThreadSeed').ruleGraph().file(S.tmp('list-rules-sets-'));
  // Story graph-operations-first-slice #54: a fourth, rulesCheckGraph's, breaks rules 2 to 5.
  const four = require('../../helpers/rulesCheckGraph').rulesCheckGraph().file(S.tmp('list-rules-four-'));
  const rulesOf = (names) => names.map((n) => `&rules=${n}`).join('');
  const found = [
    ...ctxs.flatMap((ctx) => P.runOn(ctx.file, [{ id: 'check', method: 'GET', url: '/api/tapestry/rules/check?scope=graph&limit=200', caller: 'admin' }]).req('check').body.data.violations),
    ...P.runOn(sets, [{ id: 'check', method: 'GET', url: '/api/tapestry/rules/check?scope=graph&rules=set-has-a-parent&limit=200', caller: 'admin' }]).req('check').body.data.violations,
    ...P.runOn(four, [{ id: 'check', method: 'GET', url: `/api/tapestry/rules/check?scope=graph${rulesOf(['relationship-type-allowed', 'field-mark-allowed', 'concept-slug-unique', 'class-thread-acyclic'])}&limit=200`, caller: 'admin' }]).req('check').body.data.violations,
  ];
  const checked = rows.filter((r) => r.checked).map((r) => r.name).sort();
  assert(show([...new Set(found.map((v) => v.rule))].sort()) === show(checked), `the four graphs break every rule the check runs; got ${show([...new Set(found.map((v) => v.rule))])}`);
  const fixed = [...new Set(found.filter((v) => v.fix).map((v) => v.rule))];
  const repaired = rows.filter((r) => r.repaired).map((r) => r.name);
  assert(show(repaired) === show(fixed) && show(fixed) === show(['property-has-one-parent']), `one; got ${show([repaired, fixed])}`);
});

test('LR4: installed is what a firmware install would find: same, differs, missing and blocked', () => {
  const { r, missing, moved, theirs, both, unchanged } = mainRun();
  const got = Object.fromEntries(ok(r, 'all').rules.map((x) => [x.name, x.installed]));
  const want = {
    'relationship-type-allowed': 'same', 'tapestry-key-unique': 'same', 'property-has-one-parent': 'same',
    'word-types-hold-concept-keys': 'differs', 'tapestry-link-names-a-node': 'differs', [missing]: 'missing', [moved]: 'missing', [theirs]: 'blocked', [both]: 'same',
  };
  for (const [name, w] of Object.entries(want)) assert(got[name] === w, `${name} is ${w}; got ${show(got[name])}`);
  assert(Object.keys(got).filter((n) => !want[n]).every((n) => got[n] === 'missing'), `the rest are missing; got ${show(got)}`);
  assert(unchanged && show(r.spy || []) === '[]', 'it changed nothing and signed nothing');
});

test('LR5: with no SBA key there is nothing to compare', () => {
  need();
  const dir = tmp('list-rules-nokey-');
  const g = graph();
  g.element('tapestry-key-unique');
  const env = S.childEnv(dir);
  delete env.TA_PUBKEY;
  const d = ok(runOver(g.s, dir, [get('all')], [], env), 'all');
  assert(d.rules.length === entries().length && d.rules.every((r) => r.installed === null), `null for each; got ${show(d.rules.map((r) => r.installed))}`);
});

/** list-rules' run over a firmware folder, with the graph's read answering no rows → { d, asked }. */
function runOverBook(dir, firmware) {
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const firmware = require(path.join(ROOT, 'src/api/normalize/firmware'));
    const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
    X.bookDir = () => ${JSON.stringify(firmware)};
    const asked = [];
    require(path.join(ROOT, 'src/operations/graph')).read = async (q, params) => { asked.push(params.names); return []; };
    require(path.join(ROOT, 'src/operations/catalog/rules/list-rules.js')).run({}).then((d) => process.stdout.write('RESULT:' + JSON.stringify({ d, asked })));`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the child answered; got ${String(child.stderr).slice(-400)}`);
  return out;
}

test('LR6: when the rulebook\'s files can\'t be read it answers the rules the code holds, with no words', () => {
  need();
  const dir = tmp('list-rules-nobook-');
  const out = runOverBook(dir, path.join(dir, 'nowhere'));
  assert(out.d.bookRead === false && out.asked.length === 0, `the book wasn't read, and no element was looked for; got ${show([out.d.bookRead, out.asked])}`);
  assert(show(out.d.rules.map((r) => r.name)) === show([...codeRules().keys()].sort()) && out.d.rules.length === codeFiles().length, `the code's rules, one a file, by name; got ${show(out.d.rules.map((r) => r.name))}`);
  for (const r of out.d.rules) {
    for (const f of ['number', 'says', 'kind', 'refusesOrReports', 'enforcedBy', 'status', 'source', 'installed']) assert(r[f] === null, `${r.name}'s ${f} is null; got ${show(r[f])}`);
    assert(typeof r.refuses === 'boolean', `${r.name} still says whether it refuses; got ${show(r.refuses)}`);
  }
  // Some can't be read: theirs alone have no words, and nothing to compare. An element is looked for by install's name for it.
  const some = path.join(dir, 'some');
  fs.mkdirSync(some);
  for (const [f, text] of [['bad', '{'], ['none', 'null'], ['list', '[1]'], ['number', '7'], ['no-rule', '{"word":{}}']]) fs.writeFileSync(path.join(some, `${f}.json`), text);
  const none = runOverBook(dir, some);
  assert(none.d.bookRead === false && none.asked.length === 0 && none.d.rules.length === codeFiles().length + 5, `five names, none read; got ${show([none.d.bookRead, none.asked, none.d.rules.length])}`);
  fs.writeFileSync(path.join(some, 'good.json'), JSON.stringify({ word: { name: 'graph rule: good one' }, graphRule: { name: 'good', number: 1, status: 'enforced', says: 'x' } }));
  const one = runOverBook(dir, some);
  const rows = byName(one.d);
  assert(one.d.bookRead === true && show(one.asked) === show([['good one']]), `one read, looked for by the name install gives it; got ${show([one.d.bookRead, one.asked])}`);
  assert(rows.good.installed === 'missing' && rows.good.says === 'x', `it is missing; got ${show(rows.good)}`);
  for (const f of ['bad', 'none', 'list', 'number', 'no-rule']) assert(rows[f].installed === null && rows[f].says === null, `${f}: nothing to compare; got ${show(rows[f])}`);
});

test('LR7: the pure parts: a file that isn\'t JSON, a retired rule, one the book lacks; and fixes declared wrong', () => {
  need();
  const dir = tmp('list-rules-book-');
  fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify({ graphRule: { name: 'b', number: 2, status: 'retired', says: 'x', kind: 7 } }));
  fs.writeFileSync(path.join(dir, 'a.json'), '{');
  const book = X().bookItems(dir);
  assert(show(book.map((x) => [x.number, x.name, x.status])) === show([[null, 'a', null], [2, 'b', 'retired']]) && book[0].json === null && book[1].json.graphRule.says === 'x', `both, with what each file holds; got ${show(book)}`);
  assert(show(X().readBook(dir)) === show([{ number: null, name: 'a', status: null }, { number: 2, name: 'b', status: 'retired' }]), `readBook answers as it did; got ${show(X().readBook(dir))}`);
  const { listed } = require(DECL);
  const rows = listed({ book, loaded: [{ name: 'zed', refuses: true, refusals: [{ code: 'no-zed', status: 409, when: 'ever', more: 1 }], scan: () => [], fixes: true }], installed: new Map([['b', 'same']]) });
  assert(show(rows.map((r) => [r.number, r.name, r.status, r.says, r.kind, r.refuses, r.checked, r.repaired, r.installed])) === show([
    [2, 'b', 'retired', 'x', null, null, false, false, 'same'],
    [null, 'a', null, null, null, null, false, false, null],
    [null, 'zed', null, null, null, true, true, true, null],
  ]), `by number, those with none last, by name; the retired one is there; got ${show(rows)}`);
  assert(show(rows[2].refusals) === show([{ code: 'no-zed', status: 409, when: 'ever' }]), `a refusal's three fields; got ${show(rows[2].refusals)}`);
  const script = `const p = require(${JSON.stringify(path.join(ROOT, 'src/operations/rules/index.js'))}); const base = { name: 'x', summary: 's', refuses: false, refusals: [], violations() {} };
    process.stdout.write(JSON.stringify([undefined, true, false, 'yes'].map((fixes) => p.problemsOf({ ...base, fixes }, 'x').length)));`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8' });
  assert(child.stdout === '[0,0,0,1]', `fixes is true or false when a rule has it; got ${child.stdout} ${String(child.stderr).slice(-200)}`);
});

test('LR8: for the owner and admins; no inputs; the list, /docs, the command and the catalog have it', () => {
  const { r } = mainRun();
  assert(show(ok(r, 'owner')) === show(ok(r, 'all')), 'the owner and an admin get the same answer');
  assert(r.req('visitor').status === 401 && r.req('stranger').status === 403, `nobody else does; got ${r.req('visitor').status}, ${r.req('stranger').status}`);
  assert(r.req('extra').status === 400, `it takes no input; got ${r.req('extra').status}`);
  const e = ok(r, 'list').operations.find((o) => o.group === 'rules' && o.name === 'list-rules');
  assert(e && e.kind === 'read' && e.access === 'owner-and-admins' && show(Object.keys(e.inputs || {})) === '[]', `the list has it, with no inputs; got ${show(e).slice(0, 300)}`);
  const s = e.result.schema;
  assert(show(s.required) === show(['bookRead', 'rules']) && show(s.properties.rules.items.required) === show(FIELDS), `its schema; got ${show(s).slice(0, 400)}`);
  assert(show(s.properties.rules.items.properties.installed.enum) === show(['same', 'differs', 'missing', 'blocked', null]), `installed's values; got ${show(s.properties.rules.items.properties.installed)}`);
  assert(/no SBA key/.test(e.description) && !/assistant/i.test(e.description), `its description calls the instance's key the SBA's (ADR assistant-terms/0001 Decision 3); got ${show(e.description)}`);
  const { withOperationDocs } = require(path.join(ROOT, 'src/operations/openapi.js'));
  const doc = withOperationDocs({ openapi: '3.0.3', info: { title: 't', version: '1' }, tags: [], paths: {} }).paths[ROUTE];
  assert(doc && doc.get && String(doc.get.description).includes('tapestry rules list-rules') && !(doc.get.parameters || []).length, `/docs has it, with its command and no parameters; got ${show(doc).slice(0, 300)}`);
  const c = r.cmd('cli');
  assert(c.code === 0 && JSON.parse(c.stdout).data.rules.length === entries().length, `the command answers it; got ${c.code} ${String(c.stdout).slice(0, 200)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-rules` |')) || '';
  for (const w of [ROUTE, '0051', '`installed`']) assert(row.includes(w), `the catalog's row names ${w}; got ${show(row).slice(0, 200)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
