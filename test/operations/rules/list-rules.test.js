'use strict';
/**
 * rules list-rules — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.md (AC1 to AC5)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0051-rules-list-rules.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.test-plan.md
 *
 * Stack-free: the real catalog, every statement on the Cypher engine (graphFake { engine: 'cypher' }), over a graph this
 * file builds: the graph rule concept, with elements for some of the rules.
 *
 * Story graph-operations-first-slice #111 (ADR graph-operations-first-slice/0111 Decisions 4 and 5): the rules and
 * their words are the graph-rule concept's elements in the graph, read by the installed-firmware reader, and
 * `installed` is gone. The harness runs with rulebook 'graph', so the graph's own rulebook answers alone.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const H = require('../../helpers/installedFirmwareGraph');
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
// Story graph-operations-first-slice #106 (ADR 0106 Decision 8): retired, before checked.
const FIELDS = ['number', 'name', 'says', 'kind', 'refusesOrReports', 'enforcedBy', 'status', 'source', 'refuses', 'refusals', 'retired', 'checked', 'repaired'];
const RETIRED = ['field-mark-allowed', 'concept-slug-unique', 'class-thread-acyclic', 'set-has-a-parent', 'property-has-one-parent'];
const NO_CODE = ['tapestry-key-unique', 'tapestry-link-names-a-node'];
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
  return S.answered(S.runHarness({ spy: true, rulebook: 'graph', scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir, ...(env ? { env } : {}) }));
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
  // Named like a rule, in the class thread, but neither a letter's node nor the assistant's: no element of the book.
  const named = g.b.eventless({ uuid: `39999:${TA}:${missing}-set`, labels: ['Set'], name: missing, tags: [['json', JSON.stringify(fileOf(missing))]] });
  if (named.props.pubkey !== undefined) named.props.pubkey = OTHER; // eventless signs it as the assistant's: it isn't here
  g.b.link(g.sup, 'HAS_ELEMENT', named);
  P.storeEntries(dir, [['00000000-0000-4000-8000-00000000000a', fileOf('property-has-one-parent')]]);
  const before = JSON.stringify([g.s.nodes, g.s.rels]);
  const r = runOver(g.s, dir, [
    get('all'), get('owner', 'owner'), get('visitor', 'visitor'), get('stranger', 'stranger'), get('extra', 'admin', '?rule=x'),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
  ], [{ id: 'cli', argv: ['rules', 'list-rules'] }]);
  // The harness adds the installed-firmware list before the run (story graph-operations-first-slice #110): it isn't the run's.
  const after = require('../../helpers/membershipGraph').withoutList(G.readState(path.join(dir, 'graph.json')));
  main = { r, missing, moved, theirs, both, unchanged: before === JSON.stringify([after.nodes, after.rels]) };
  return main;
}

test('LR1: the rules the graph holds, by number, each field its element\'s own words', () => {
  const { r, both } = mainRun();
  const d = ok(r, 'all');
  assert(d.bookRead === true, `the rulebook was read from the graph; got ${show(d.bookRead)}`);
  const readable = ['relationship-type-allowed', 'tapestry-key-unique', 'property-has-one-parent', 'word-types-hold-concept-keys', both];
  const numbered = d.rules.filter((x) => x.number !== null);
  const want = entries().filter((e) => readable.includes(e.name)).sort((a, b) => a.number - b.number);
  assert(show(numbered.map((x) => [x.number, x.name])) === show(want.map((e) => [e.number, e.name])), `the five readable ones have a number, by number; got ${show(numbered.map((x) => [x.number, x.name]))}`);
  assert(show(d.rules.slice(0, numbered.length).map((x) => x.name)) === show(numbered.map((x) => x.name)), 'those with a number come first');
  for (const e of want) {
    const got = byName(d)[e.name];
    const seeded = fileOf(e.name).graphRule;
    if (e.name === 'word-types-hold-concept-keys') seeded.says += ' And one more word.';
    assert(got.number === seeded.number && got.status === seeded.status, `${e.name}'s number and status are its element's; got ${show([got.number, got.status])}`);
    for (const f of ['says', 'kind', 'refusesOrReports', 'enforcedBy', 'source']) assert(typeof got[f] === 'string' && got[f] && got[f] === seeded[f], `${e.name}'s ${f}; got ${show(got[f])}`);
  }
  assert(byName(d)['word-types-hold-concept-keys'].says.endsWith(' And one more word.'), 'the changed element\'s words are the ones answered');
  for (const x of d.rules) assert(show(Object.keys(x)) === show(FIELDS), `${x.name} has these fields, in order; got ${show(Object.keys(x))}`);
});

test('LR2: what the code does with each: refuses, its refusals, checked and repaired; null for the two with no file', () => {
  const d = ok(mainRun().r, 'all');
  const code = codeRules();
  for (const r of d.rules) {
    const rule = code.get(r.name);
    if (!rule) {
      assert(NO_CODE.includes(r.name) && r.refuses === null && show(r.refusals) === '[]' && r.retired === false && r.checked === false && r.repaired === false, `${r.name} has no rule file; got ${show(r)}`);
      continue;
    }
    assert(r.refuses === rule.refuses && show(r.refusals) === show(rule.refusals.map(({ code: c, status, when }) => ({ code: c, status, when }))), `${r.name} refuses as its file says; got ${show([r.refuses, r.refusals])}`);
    // Story graph-operations-first-slice #101 (ADR 0101 Decision 16): a retired rule isn't checked, scan or not.
    // Story #106 (ADR 0106 Decision 8): the five dropped rules are retired.
    assert(r.retired === RETIRED.includes(r.name), `${r.name}: retired is ${RETIRED.includes(r.name)}; got ${show(r.retired)}`);
    assert(r.checked === (typeof rule.scan === 'function' && !RETIRED.includes(r.name)), `${r.name} is checked when it has a scan and isn't retired; got ${show(r.checked)}`);
  }
  assert(show(d.rules.filter((r) => r.checked).map((r) => r.name)) === show(['word-types-hold-concept-keys']), `the one the check runs (stories #101 and #106 retire five); got ${show(d.rules.filter((r) => r.checked).map((r) => r.name))}`);
  assert(show(d.rules.filter((r) => r.refuses === false).map((r) => r.number)) === show([11, 12]), 'rules 11 and 12 only report');
  // The two with no code are listed where the graph names them: one readable, one by name alone.
  const rows = byName(d);
  assert(rows['tapestry-key-unique'] && rows['tapestry-key-unique'].refuses === null && rows['tapestry-key-unique'].number === 1, `tapestry-key-unique: refuses null; got ${show(rows['tapestry-key-unique'])}`);
  const link = rows['tapestry-link-names-a-node'];
  assert(link && link.refuses === null && link.number === null && link.says === null, `tapestry-link-names-a-node is listed by name, with refuses null and no number; got ${show(link)}`);
});

test('LR3: the rules it says are repaired are the ones whose findings carry a fix', async () => {
  const rows = ok(mainRun().r, 'all').rules;
  const ctxs = [await PG.preparePropertyParents('list-rules-fixes'), await W.seedWordTypes('list-rules-words')];
  // Story graph-operations-first-slice #101 retires set-has-a-parent from the check, so the third graph, which broke it,
  // goes; story #106 retires property-has-one-parent, so the first graph breaks no rule the check runs.
  const found = ctxs.flatMap((ctx) => P.runOn(ctx.file, [{ id: 'check', method: 'GET', url: '/api/tapestry/rules/check?scope=graph&limit=200', caller: 'admin' }]).req('check').body.data.violations);
  const checked = rows.filter((r) => r.checked).map((r) => r.name).sort();
  assert(show([...new Set(found.map((v) => v.rule))].sort()) === show(checked), `the graphs break every rule the check runs; got ${show([...new Set(found.map((v) => v.rule))])}`);
  const fixed = [...new Set(found.filter((v) => v.fix).map((v) => v.rule))];
  const repaired = rows.filter((r) => r.repaired).map((r) => r.name);
  // Story graph-operations-first-slice #54 (ADR 0054 Decision 1): word-types-hold-concept-keys plans a fix; story #106
  // (ADR 0106 Decision 8): rule 11's file still plans one, but rules repair refuses a retired rule.
  assert(show(repaired) === show(fixed) && show(fixed) === show(['word-types-hold-concept-keys']), `one; got ${show([repaired, fixed])}`);
  const eleven = rows.find((r) => r.name === 'property-has-one-parent');
  assert(codeRules().get('property-has-one-parent').fixes === true && eleven.retired === true && eleven.repaired === false, `rule 11's file plans a fix, and it is retired and not repaired; got ${show(eleven)}`);
});

test('LR4: no installed; a rule with no element of the assistant\'s in the book is listed with no words when the code holds it', () => {
  const { r, missing, moved, theirs, unchanged } = mainRun();
  const d = ok(r, 'all');
  assert(d.rules.every((x) => !('installed' in x)), `no entry has an installed key; got ${show(d.rules.filter((x) => 'installed' in x).map((x) => x.name))}`);
  const code = codeRules();
  for (const name of [missing, moved, theirs]) {
    const row = byName(d)[name];
    if (code.has(name)) assert(row && row.number === null && row.says === null, `${name} is listed, number and says null; got ${show(row)}`);
    else assert(!row, `${name} isn't listed: neither the graph's book nor the code holds it; got ${show(row)}`);
  }
  assert(unchanged && show(r.spy || []) === '[]', 'it changed nothing and signed nothing');
});

test('LR5: with no SBA key the graph\'s book has no address: the code\'s rules alone, by name, no number', () => {
  need();
  const dir = tmp('list-rules-nokey-');
  const g = graph();
  g.element('tapestry-key-unique');
  const env = S.childEnv(dir);
  delete env.TA_PUBKEY;
  const d = ok(runOver(g.s, dir, [get('all')], [], env), 'all');
  assert(d.bookRead === false, `the book wasn't read; got ${show(d.bookRead)}`);
  assert(show(d.rules.map((r) => r.name)) === show([...codeRules().keys()].sort()) && d.rules.every((r) => r.number === null), `the code's rules, by name, no number; got ${show(d.rules.map((r) => [r.number, r.name]))}`);
});

/** list-rules over a state, the graph's rulebook alone → the answer. */
function listOver(state) {
  const dir = tmp('list-rules-over-');
  return ok(runOver(state, dir, [get('all')]), 'all');
}

test('LR6: when no rule of the graph can be read it answers the rules the code holds, with no words; one that can be read is answered', () => {
  need();
  const empty = listOver(G.emptyState());
  assert(empty.bookRead === false, `the book wasn't read; got ${show(empty.bookRead)}`);
  assert(show(empty.rules.map((r) => r.name)) === show([...codeRules().keys()].sort()) && empty.rules.length === codeFiles().length, `the code's rules, one a file, by name; got ${show(empty.rules.map((r) => r.name))}`);
  for (const r of empty.rules) {
    for (const f of ['number', 'says', 'kind', 'refusesOrReports', 'enforcedBy', 'status', 'source']) assert(r[f] === null, `${r.name}'s ${f} is null; got ${show(r[f])}`);
    assert(typeof r.refuses === 'boolean', `${r.name} still says whether it refuses; got ${show(r.refuses)}`);
  }
  // Some can't be read: they are listed by their node's name, with no words.
  const bad = [['bad', '{'], ['none', 'null'], ['list', '[1]'], ['number', '7'], ['no-rule', '{"word":{}}']].map(([name, json]) => ({ name, number: null, status: null, json }));
  const some = G.emptyState();
  H.seedRulebook(some, { rules: [], extra: bad });
  const none = listOver(some);
  assert(none.bookRead === false && none.rules.length === codeFiles().length + 5, `five names, none read; got ${show([none.bookRead, none.rules.length])}`);
  for (const f of bad.map((x) => x.name)) assert(byName(none)[f] && byName(none)[f].says === null && byName(none)[f].number === null, `${f}: listed, no words; got ${show(byName(none)[f])}`);
  const withGood = G.emptyState();
  H.seedRulebook(withGood, { rules: [], extra: [...bad, { name: 'good', number: 1, status: 'enforced', json: JSON.stringify(H.ruleJson({ name: 'good', number: 1, status: 'enforced' }, { says: 'x' })) }] });
  const one = listOver(withGood);
  assert(one.bookRead === true && byName(one).good.says === 'x' && byName(one).good.number === 1, `one read; got ${show([one.bookRead, byName(one).good])}`);
});

test('LR7: the pure parts: a file that isn\'t JSON, a retired rule, one the book lacks; and fixes declared wrong', () => {
  need();
  const book = [
    { number: 2, name: 'b', status: 'retired', json: { graphRule: { name: 'b', number: 2, status: 'retired', says: 'x', kind: 7 } } },
    { number: null, name: 'a', status: null, json: null },
  ];
  const { listed } = require(DECL);
  const rows = listed({ book, loaded: [{ name: 'zed', refuses: true, refusals: [{ code: 'no-zed', status: 409, when: 'ever', more: 1 }], scan: () => [], fixes: true }] });
  assert(show(rows.map((r) => [r.number, r.name, r.status, r.says, r.kind, r.refuses, r.checked, r.repaired])) === show([
    [2, 'b', 'retired', 'x', null, null, false, false],
    [null, 'a', null, null, null, null, false, false],
    [null, 'zed', null, null, null, true, true, true],
  ]), `by number, those with none last, by name; the retired one is there; got ${show(rows)}`);
  assert(show(rows[2].refusals) === show([{ code: 'no-zed', status: 409, when: 'ever' }]), `a refusal's three fields; got ${show(rows[2].refusals)}`);
  // Story #106 (ADR 0106 Decision 8): retired comes from the list it is given; a retired rule is neither checked nor
  // repaired, whatever its file has.
  const gone = listed({ book, loaded: [{ name: 'zed', refuses: true, refusals: [], scan: () => [], fixes: true }], retired: ['zed'] }).find((r) => r.name === 'zed');
  assert(gone.retired === true && gone.checked === false && gone.repaired === false && rows.every((r) => r.retired === false), `zed on the list is retired, not checked, not repaired; off it, nothing is retired; got ${show([gone, rows.map((r) => r.retired)])}`);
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
  assert(!('installed' in s.properties.rules.items.properties) && !s.properties.rules.items.required.includes('installed'), `the rule item has no installed; got ${show(s.properties.rules.items)}`);
  assert(/no SBA key/.test(e.description) && !/assistant/i.test(e.description), `its description calls the instance's key the SBA's (ADR assistant-terms/0001 Decision 3); got ${show(e.description)}`);
  const { withOperationDocs } = require(path.join(ROOT, 'src/operations/openapi.js'));
  const doc = withOperationDocs({ openapi: '3.0.3', info: { title: 't', version: '1' }, tags: [], paths: {} }).paths[ROUTE];
  assert(doc && doc.get && String(doc.get.description).includes('tapestry rules list-rules') && !(doc.get.parameters || []).length, `/docs has it, with its command and no parameters; got ${show(doc).slice(0, 300)}`);
  const c = r.cmd('cli');
  assert(c.code === 0 && JSON.parse(c.stdout).data.rules.length === entries().length, `the command answers it; got ${c.code} ${String(c.stdout).slice(0, 200)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-rules` |')) || '';
  for (const w of [ROUTE, '0051']) assert(row.includes(w), `the catalog's row names ${w}; got ${show(row).slice(0, 200)}`);
  assert(!row.includes('installed'), `the catalog's row no longer speaks of installed; got ${show(row).slice(0, 300)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
