'use strict';
/**
 * rules check, rules repair and rules list-rules leave a retired rule out — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.md (AC10 to AC14)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0101-unlink-set-refuses-by-r6.md (Decisions 12 to 19)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/101-unlink-set-refuses-by-r6.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/classThreadSeed.js's ruleGraph() (RULES: three sets under no superset or
 * set, Strays among them), as set-has-a-parent-check.test.js runs it, and over test/helpers/propertyParentsGraph.js's
 * graph for a check of more than one page; and catalog/rules/_rules.js's pure part, called here.
 *
 *   RT1  no rules named: the rules that are left run; set-has-a-parent is in notRun as retired, by number; not complete
 *   RT2  the one rule named: the retired one is still retired; every page the same; no scope finds it
 *
 * Story graph-operations-first-slice #106 (ADR graph-operations-first-slice/0106) puts the four other dropped rules on the
 * list, property-has-one-parent among them, so one rule is left: word-types-hold-concept-keys. The paged checks run over
 * test/helpers/wordTypesGraph.js's seed, where that rule finds more than one page.
 *   RT3  naming the retired rule is refused not-checkable, alone or beside another, in words that say why
 *   RT4  RETIRED, coverageOf's retired reason, rulesAsked
 *   RT5  rulesNamed is as it was, so the install's check runs its three rules                           [guard]
 *   RT6  rules repair refuses the retired rule, and a violation id of it, not-checkable; nothing changes
 *   RT7  rules list-rules: checked is false for it; its refuses and refusals are its file's               [half guard]
 *   RT8  the words: why's five values; check's, repair's and not-checkable's texts; the catalog's rows
 *   RT9  one list: rulesAsked, coverageOf and list-rules' listed each take it as an argument
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const CT = require('../../helpers/classThreadSeed');
const P = require('../../helpers/propertyGraph');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check leaves the retired rule out');

const CHECK = '/api/tapestry/rules/check';
const REPAIR = '/api/tapestry/rules/repair';
const RETIRED = 'set-has-a-parent';
const PARENT = 'property-has-one-parent';
const WORDS = 'word-types-hold-concept-keys';
// Story #106 (ADR 0106 Decision 1): property-has-one-parent is retired too, so one rule is left.
const LEFT = [WORDS];
const TASK_ID = /\b[A-Z]\d+\.\d+/;
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
const DECL = (n) => require(path.join(ROOT, `src/operations/catalog/rules/${n}.js`));

const get = (id, query, caller = 'owner') => ({ id, method: 'GET', url: `${CHECK}?${Object.entries(query).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => `${k}=${encodeURIComponent(x)}`)).join('&')}`, caller });
const post = (id, body) => ({ id, method: 'POST', url: REPAIR, caller: 'owner', body });
const runOn = (file, requests) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir: path.dirname(file) }));
const why = (d) => Object.fromEntries((d.notRun || []).map((x) => [x.rule, x.why]));
function ok(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
function refused(r, id, status, code) {
  const x = r.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body;
}

let MAIN = null;
async function mainRun() {
  if (MAIN) return MAIN;
  const g = CT.ruleGraph();
  const file = g.file(tmp('check-retired-'));
  const before = S.readState(file);
  // A violation id of set-has-a-parent for Strays, in the form rules check gave one before (ADR 0053 Decision 2): made
  // here from the rule's own file, which this story leaves alone, since rules check no longer answers one.
  const rule = require(path.join(ROOT, 'src/operations/rules')).findRule(RETIRED);
  const found = await rule.violations([{ set: g.keys.Strays }], G.readerOver(before));
  const oldId = found.length ? X().idOf(rule, found[0]) : `${RETIRED}:${g.keys.Strays}:000000000000`;
  const r = runOn(file, [
    get('all', { scope: 'graph', limit: 200 }),
    get('named', { scope: 'graph', rules: [WORDS], limit: 200 }),
    get('strays', { scope: g.keys.Strays }),
    get('retired', { scope: 'graph', rules: [RETIRED] }),
    get('retired-beside', { scope: 'graph', rules: [WORDS, RETIRED] }),
    post('repair-rule', { rule: RETIRED, scope: 'graph' }),
    post('repair-violation', { violation: oldId }),
    { id: 'list-rules', method: 'GET', url: '/api/tapestry/rules/list-rules', caller: 'owner' },
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ]);
  MAIN = { g, file, before, after: S.readState(file), r, oldId, foundOld: found.length };
  return MAIN;
}

/** A check over more than one page, over the word-types graph, where the one rule left finds nine (story #106). */
let PAGED = null;
async function paged() {
  if (PAGED) return PAGED;
  const ctx = await W.seedWordTypes('check-retired');
  const file = path.join(tmp('check-retired-paged-'), 'graph.json');
  G.writeState(file, S.readState(ctx.file));
  const first = P.runOn(file, [get('page1', { scope: 'graph', rules: [WORDS], limit: 1 }, 'admin'), get('all1', { scope: 'graph', limit: 1 }, 'admin')]);
  const c1 = first.req('page1').body.data && first.req('page1').body.data.cursor;
  const c2 = first.req('all1').body.data && first.req('all1').body.data.cursor;
  const second = P.runOn(file, [get('page2', { scope: 'graph', rules: [WORDS], limit: 1, cursor: c1 || 'none' }, 'admin'), get('all2', { scope: 'graph', limit: 1, cursor: c2 || 'none' }, 'admin')]);
  PAGED = { first, second };
  return PAGED;
}

const retiredEntry = (d) => (d.notRun || []).find((x) => x.rule === RETIRED);

test('RT1 [AC10]: with no rules named, the rules that are left run; set-has-a-parent is in notRun, retired, number 6; not complete', async () => {
  const d = ok((await mainRun()).r, 'all');
  const left = X().rulesAsked().map((r) => r.name);
  assert(show([...d.rules].sort()) === show([...left].sort()) && show(left) === show(LEFT), `rules is what rulesAsked() gives, ${show(LEFT)}; got ${show(d.rules)}`);
  assert(!d.violations.some((v) => v.rule === RETIRED), `no violation of ${RETIRED}; got ${show(d.violations.map((v) => v.rule))}`);
  assert(show(retiredEntry(d)) === show({ rule: RETIRED, number: 6, why: 'retired' }), `notRun holds { rule: ${RETIRED}, number: 6, why: retired }; got ${show(retiredEntry(d))}`);
  const numbers = d.notRun.map((x) => (x.number === null ? Infinity : x.number));
  assert(numbers.every((n, i) => i === 0 || numbers[i - 1] <= n), `in its place by number; got ${show(d.notRun.map((x) => x.number))}`);
  assert(d.complete === false, 'complete is false');
});

test('RT2 [AC10]: naming the one rule leaves the retired one retired, on every page; no scope finds a parentless set', async () => {
  const { r } = await mainRun();
  const d = ok(r, 'named');
  assert(why(d)[RETIRED] === 'retired' && !(WORDS in why(d)), `${RETIRED} retired, and ${WORDS} ran; got ${show(d.notRun)}`);
  const s = ok(r, 'strays');
  assert(!s.violations.some((v) => v.rule === RETIRED) && why(s)[RETIRED] === 'retired', `scope Strays: no violation of ${RETIRED}, and it is retired; got ${show(s)}`.slice(0, 900));
  const { first, second } = await paged();
  for (const [a, b, what] of [[ok(first, 'page1'), ok(second, 'page2'), 'one rule named'], [ok(first, 'all1'), ok(second, 'all2'), 'no rules named']]) {
    assert(typeof a.cursor === 'string', `${what}: the first page has a cursor, so the path under test ran`);
    assert(show(a.notRun) === show(b.notRun) && why(a)[RETIRED] === 'retired', `${what}: every page has the same notRun, ${RETIRED} retired; got ${show([a.notRun, b.notRun])}`);
  }
});

test('RT3 [AC10]: naming set-has-a-parent is refused not-checkable, input rules, in words that say why; alone or beside another', async () => {
  const { r } = await mainRun();
  for (const id of ['retired', 'retired-beside']) {
    const b = refused(r, id, 409, 'not-checkable');
    assert(b.input === 'rules', `${id}: input rules; got ${show(b)}`);
    assert(b.error.includes(RETIRED) && /dropped/.test(b.error) && /rules check-brain/.test(b.error), `${id}: it names the rule, says the firmware's rules dropped it and names rules check-brain; got ${show(b.error)}`);
    assert(b.error.includes(`Today a check runs ${LEFT.join(', ')}.`), `${id}: it names the one rule the check runs, and not the retired ones, in the sentence that lists them; got ${show(b.error)}`);
    assert(!TASK_ID.test(b.error), `${id}: no task id; got ${show(b.error)}`);
  }
});

test('RT4 [AC10, AC12]: RETIRED, coverageOf\'s retired reason, and rulesAsked', () => {
  const x = X();
  // Story #106 (ADR 0106 Decision 1): the list holds the five dropped rules, set-has-a-parent among them.
  assert(Array.isArray(x.RETIRED) && Object.isFrozen(x.RETIRED) && x.RETIRED.includes(RETIRED) && x.RETIRED.length === 5, `RETIRED is frozen and holds ${RETIRED} among five; got ${show(x.RETIRED)}`);
  const scan = () => [];
  const book = [{ name: 'a', number: 1, status: 'active' }, { name: 'b', number: 2, status: 'active' }, { name: 'c', number: 3, status: 'active' }, { name: 'd', number: 4, status: 'active' }];
  const loaded = [{ name: 'a', scan }, { name: 'c', scan }];
  const cov = (args) => Object.fromEntries(x.coverageOf({ book, loaded, problems: [], ...args }).notRun.map((n) => [n.rule, n.why]));
  assert(cov({ ran: ['a'], retired: ['c'] }).c === 'retired', `a loaded rule c with a scan that didn't run is retired; got ${show(cov({ ran: ['a'], retired: ['c'] }))}`);
  assert(cov({ ran: [], retired: ['c'] }).c === 'retired', 'whether or not other rules were named');
  assert(cov({ ran: ['a'], retired: ['c', 'd'] }).d === 'no-code', 'one the book has and the code lacks is no-code');
  const failed = Object.fromEntries(x.coverageOf({ ran: ['a'], book, loaded, problems: [{ file: '/x/b.js' }], retired: ['b'] }).notRun.map((n) => [n.rule, n.why]));
  assert(failed.b === 'not-loaded', `one whose file failed to load is not-loaded; got ${show(failed)}`);
  const real = [{ name: RETIRED, number: 6, status: 'active' }, ...book];
  const byDefault = Object.fromEntries(x.coverageOf({ ran: [], book: real, loaded: [{ name: RETIRED, scan }], problems: [] }).notRun.map((n) => [n.rule, n.why]));
  assert(byDefault[RETIRED] === 'retired', `with no retired argument it reads RETIRED; got ${show(byDefault)}`);
  assert(typeof x.rulesAsked === 'function', '_rules.js exports rulesAsked');
  const names = (rs) => rs.map((r) => r.name);
  assert(show(names(x.rulesAsked())) === show(names(x.rulesNamed()).filter((n) => !x.RETIRED.includes(n))), `rulesAsked() is rulesNamed() less RETIRED; got ${show(names(x.rulesAsked()))}`);
  assert(show(names(x.rulesAsked([WORDS]))) === show(names(x.rulesNamed([WORDS]))), 'rulesAsked of one rule is rulesNamed of it');
  const codeOf = (fn) => { try { fn(); return null; } catch (e) { return e.code || e.message; } };
  assert(codeOf(() => x.rulesAsked(['no-such-rule'])) === 'unknown-rule', 'an unknown name is still unknown-rule');
  assert(codeOf(() => x.rulesAsked(['class-thread-acyclic'])) === 'not-checkable', 'a rule with no scan is still not-checkable');
  assert(codeOf(() => x.rulesAsked([RETIRED])) === 'not-checkable', 'and the retired one is not-checkable');
});

test('RT5 [AC13] (guard): rulesNamed is as it was, so the install\'s check runs its three rules', () => {
  const x = X();
  const names = (rs) => rs.map((r) => r.name);
  assert(show(names(x.rulesNamed()).sort()) === show([RETIRED, PARENT, WORDS].sort()), `rulesNamed() names the three rules with a scan; got ${show(names(x.rulesNamed()))}`);
  const { SEED_RULES } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
  assert(show(SEED_RULES) === show([RETIRED, PARENT, WORDS]), `SEED_RULES is as it was; got ${show(SEED_RULES)}`);
  const seeded = x.rulesNamed([...SEED_RULES]);
  assert(show(names(seeded)) === show([...SEED_RULES]) && seeded.every((r) => typeof r.scan === 'function'), `rulesNamed(SEED_RULES) answers the three, ${RETIRED} first, each with its scan; got ${show(names(seeded))}`);
});

test('RT6 [AC11]: rules repair refuses set-has-a-parent, by rule and by a violation id of it, not-checkable; nothing changes', async () => {
  const m = await mainRun();
  assert(m.foundOld === 1, '(the seed: Strays breaks the old rule, so the id is one rules check gave before)');
  for (const [id, input] of [['repair-rule', 'rule'], ['repair-violation', 'violation']]) {
    const b = refused(m.r, id, 409, 'not-checkable');
    assert(b.input === input, `${id}: input ${input}; got ${show(b)}`);
    assert(b.error.includes(RETIRED) && /rules check-brain/.test(b.error), `${id}: it names the rule and rules check-brain; got ${show(b.error)}`);
  }
  assert(JSON.stringify(m.after.nodes) === JSON.stringify(m.before.nodes) && JSON.stringify(m.after.rels) === JSON.stringify(m.before.rels), 'nothing changed, and nothing was recorded');
});

test('RT7 [AC11]: rules list-rules: checked is false for set-has-a-parent and true for the one rule left alone; its refusals are its file\'s', async () => {
  const d = ok((await mainRun()).r, 'list-rules');
  const checked = d.rules.filter((r) => r.checked).map((r) => r.name);
  assert(show(checked) === show(LEFT), `checked: the one rule left; got ${show(checked)}`);
  const row = d.rules.find((r) => r.name === RETIRED);
  assert(row && row.checked === false, `${RETIRED}: checked false; got ${show(row)}`);
  assert(row.refuses === true && row.refusals.some((x) => x.code === 'last-parent'), `its refuses and refusals are still its file's (a guard); got ${show(row)}`);
});

test('RT8 [AC14]: why has five values, retired last; the texts of check, repair, not-checkable and the catalog\'s rows say the same', async () => {
  const x = X();
  const e = x.NOT_RUN.properties.why;
  assert(show(e.enum) === show(['no-scan', 'no-code', 'not-loaded', 'not-asked', 'retired']), `why's five values, retired last; got ${show(e.enum)}`);
  assert(/retired/.test(e.description), `why's description says what retired means; got ${show(e.description)}`);
  const check = DECL('check').description;
  const sentence = check.split(/(?<=[.!?])\s+/).find((s) => s.includes('`retired`') && s.includes(RETIRED));
  // Story #106: the counts are retired-rules.test.js RF13's; this test keeps the name.
  assert(sentence, `a sentence with \`retired\` names ${RETIRED}; got ${show(check)}`);
  assert(/`rules check-brain`/.test(check), `it names rules check-brain; got ${show(check)}`);
  assert(!DECL('repair').description.includes(RETIRED), `rules repair's description doesn't name ${RETIRED}`);
  assert(/rules check-brain/.test(x.NOT_CHECKABLE.when) && /retired/.test(x.NOT_CHECKABLE.when), `not-checkable's when names rules check-brain and a retired rule; got ${show(x.NOT_CHECKABLE.when)}`);
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const row = (n) => catalog.find((l) => l.startsWith(`| \`${n}\` |`) && /rules\//.test(l)) || '';
  assert(/`retired`/.test(row('check')) && row('check').includes(RETIRED), `the catalog's check row names ${RETIRED} as retired; got ${show(row('check'))}`);
  assert(/retired/.test(row('repair')) && /not-checkable/.test(row('repair')), `the catalog's repair row says it refuses the retired rule; got ${show(row('repair'))}`);
  for (const t of [check, e.description, x.NOT_CHECKABLE.when, row('check'), row('repair')]) assert(!TASK_ID.test(t), `no task id in ${show(t.slice(0, 120))}`);
});

test('RT9 [AC12]: one list: rulesAsked, coverageOf and list-rules\' listed each take the retired list as an argument', () => {
  const x = X();
  const other = [WORDS];
  const names = (rs) => rs.map((r) => r.name);
  assert(show(names(x.rulesAsked(undefined, 'rules', other)).sort()) === show([RETIRED, PARENT].sort()), `rulesAsked with [${WORDS}]: ${RETIRED} runs, ${WORDS} doesn't; got ${show(names(x.rulesAsked(undefined, 'rules', other)))}`);
  const codeOf = (fn) => { try { fn(); return null; } catch (e) { return e.code || e.message; } };
  assert(codeOf(() => x.rulesAsked([WORDS], 'rules', other)) === 'not-checkable', `rulesAsked with [${WORDS}], naming ${WORDS}: not-checkable, by the list it was given`);
  assert(codeOf(() => x.rulesAsked([RETIRED], 'rules', other)) === null, `and naming ${RETIRED}, not on that list: it runs`);
  const { loadRules } = require(path.join(ROOT, 'src/operations/rules'));
  const L = loadRules();
  const cov = Object.fromEntries(x.coverageOf({ ran: [RETIRED, PARENT], book: x.rulebook(), loaded: L.rules, problems: L.problems, retired: other }).notRun.map((n) => [n.rule, n.why]));
  assert(cov[WORDS] === 'retired' && !(RETIRED in cov), `coverageOf with [${WORDS}]: it is retired, and ${RETIRED} ran; got ${show(cov)}`);
  const { listed } = DECL('list-rules');
  // Story graph-operations-first-slice #111: the book is the graph's, so firmware 1.0.0's twelve stand in for it here.
  const rows = listed({ book: require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js')).RULES, loaded: L.rules, retired: other });
  const checked = rows.filter((r) => r.checked).map((r) => r.name);
  assert(show(checked) === show([RETIRED, PARENT]), `listed with [${WORDS}]: checked for ${RETIRED} and ${PARENT}; got ${show(checked)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
