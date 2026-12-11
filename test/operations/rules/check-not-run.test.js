'use strict';
/**
 * What rules check didn't run — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.md (AC1, AC2, AC4)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0050-check-says-which-rules-it-didnt-run.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.test-plan.md
 *
 * Stack-free: the real catalog over the graph test/helpers/propertyParentsGraph.js seeds, as check.test.js does; the
 * pages run over test/helpers/wordTypesGraph.js's seed, where the one rule the check runs finds more than a page.
 *
 * Story graph-operations-first-slice #111 (ADR graph-operations-first-slice/0111 Decisions 1 and 2): the rulebook is
 * read from the graph by the installed-firmware reader. CR5, CR6 and CR9 load the reader in a child before they read
 * rulebook(); the harness gives the other tests firmware 1.0.0's rulebook, as the graph they run over holds none.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const PG = require('../../helpers/propertyParentsGraph');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');
const rulebook = require('../../helpers/rulebook');
const H = require('../../helpers/installedFirmwareGraph');
const { spawnSync } = require('child_process');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: what rules check didn\'t run');

const ROUTE = '/api/tapestry/rules/check';
const PARENT = 'property-has-one-parent';
const WORDS = 'word-types-hold-concept-keys';
// Story graph-operations-first-slice #53 (ADR 0053 Decision 6) gave set-has-a-parent a scan; story #101 (ADR 0101
// Decisions 12 and 14) retires it, and story #106 (ADR 0106 Decision 1) the four other rules the firmware's dropped,
// property-has-one-parent among them: one rule runs, and the five are in notRun as retired.
const SETS = 'set-has-a-parent';
const RETIRED = ['field-mark-allowed', 'concept-slug-unique', 'class-thread-acyclic', SETS, PARENT];
const RAN = [WORDS];
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));

/** X.rulebook() in a child, after the reader loads over `state` → its answer. */
function rulebookOver(state) {
  const dir = tmp('check-not-run-reader-');
  const file = path.join(dir, 'state.json');
  fs.writeFileSync(file, JSON.stringify(state));
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const E = require(path.join(ROOT, 'test/helpers/cypherEngine.js'));
    const state = JSON.parse(require('fs').readFileSync(${JSON.stringify(file)}, 'utf8'));
    const R = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
    const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
    R.ensure(async (cypher, params) => E.run(state, cypher, params || {}).rows)
      .then(() => process.stdout.write('RESULT:' + JSON.stringify(X.rulebook())), (e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.message) })));`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out !== null, `the child answered; got ${String(child.stderr).slice(-400)}`);
  return out;
}

/** The rulebook's entries, read here from its own text: [number, name, status]. */
function entries() {
  return rulebook.entries().map((e) => ({ number: e.number, name: e.name, status: String(e.fields.status).replace(/\.$/, '') }));
}
const get = (id, query) => ({ id, method: 'GET', url: `${ROUTE}?${Object.entries(query).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => `${k}=${encodeURIComponent(x)}`)).join('&')}`, caller: 'admin' });
const why = (d) => Object.fromEntries((d.notRun || []).map((x) => [x.rule, x.why]));

let main = null;
async function mainRun() {
  if (main) return main;
  const ctx = await PG.preparePropertyParents('check-not-run');
  const file = path.join(tmp('check-not-run-'), 'graph.json');
  G.writeState(file, S.readState(ctx.file));
  const first = P.runOn(file, [
    get('all', { scope: 'graph', limit: 200 }),
    get('named', { scope: 'graph', rules: [WORDS], limit: 200 }),
    get('node', { scope: ctx.el.lapsang }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
  ], [{ id: 'cli', argv: ['rules', 'check', '--scope', 'graph', '--limit', '200'] }]);
  const words = await W.seedWordTypes('check-not-run');
  const wfile = path.join(tmp('check-not-run-words-'), 'graph.json');
  G.writeState(wfile, S.readState(words.file));
  const paged = P.runOn(wfile, [get('page1', { scope: 'graph', limit: 3 })]);
  const cursor = paged.req('page1').body.data.cursor;
  const second = P.runOn(wfile, [get('page2', { scope: 'graph', limit: 3, cursor })]);
  main = { ctx, r: first, paged, second };
  return main;
}
const ok = (r, id) => { const x = r.req(id); assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 400)}`); return x.body.data; };

test('CR1: over the whole graph it names each rule it didn\'t run, by number, with why, and isn\'t complete', async () => {
  const d = ok((await mainRun()).r, 'all');
  const book = entries();
  const want = book.filter((e) => !RAN.includes(e.name)).map((e) => ({ rule: e.name, number: e.number, why: RETIRED.includes(e.name) ? 'retired' : ['tapestry-key-unique', 'tapestry-link-names-a-node'].includes(e.name) ? 'no-code' : 'no-scan' }));
  assert(show(d.notRun) === show(want), `the others, by number (Decision 2); got ${show(d.notRun)}, wanted ${show(want)}`);
  assert(d.complete === false, `so it isn't complete; got ${show(d.complete)}`);
  assert(show([...d.rules].sort()) === show(RAN) && want.length === rulebook.RULES - RAN.length, `it ran the one that has a scan and isn't retired, and names the other ${rulebook.RULES - RAN.length}; got ${show(d.rules)}`);
});

test('CR2: a call that names the one rule the check runs leaves none not-asked; not-asked is CR4\'s, through coverageOf', async () => {
  const { r } = await mainRun();
  const d = ok(r, 'named');
  // Story #106: with one rule to run, a call that names it leaves no rule unasked.
  assert(d.notRun.length === rulebook.RULES - 1 && !d.notRun.some((x) => x.why === 'not-asked') && why(d)[SETS] === 'retired' && why(d)[PARENT] === 'retired', `all but one, none not-asked, ${SETS} and ${PARENT} retired; got ${show(d.notRun)}`);
  assert(d.complete === false && show(d.notRun) === show(ok(r, 'all').notRun), `the same as when no rule is named; got ${show({ complete: d.complete })}`);
  const n = ok(r, 'node');
  assert(n.notRun.length === rulebook.RULES - RAN.length && n.complete === false, `a node's check says the same; got ${show(n.notRun)}`);
});

test('CR3: every page has them', async () => {
  const { paged, second } = await mainRun();
  const one = ok(paged, 'page1');
  const two = ok(second, 'page2');
  assert(typeof one.cursor === 'string', 'the first page has a cursor, so the path under test ran');
  assert(show(one.notRun) === show(two.notRun) && one.notRun.length === rulebook.RULES - RAN.length && one.complete === false && two.complete === false, `the same on each; got ${show([one.notRun.length, two.notRun && two.notRun.length])}`);
});

test('CR4: the pure part: not-loaded, retired, a rule the book lacks, the order, and when it is complete', () => {
  const { coverageOf } = X();
  const scan = () => [];
  const book = [
    { number: 3, name: 'c', status: 'enforced' }, { number: 1, name: 'a', status: 'enforced' }, { number: 2, name: 'b', status: 'proposed' },
    { number: 4, name: 'd', status: 'retired' }, { number: 5, name: 'e', status: 'enforced' }, { number: null, name: 'odd', status: null },
  ];
  const loaded = [{ name: 'a', scan }, { name: 'c' }, { name: 'extra', scan }];
  const problems = [{ file: 'rules/e.js', problem: 'it failed to load' }, { file: 'rules/lost.js', problem: 'it has no summary' }];
  const got = coverageOf({ ran: ['a'], book, loaded, problems });
  assert(show(got.notRun) === show([
    { rule: 'b', number: 2, why: 'no-code' }, { rule: 'c', number: 3, why: 'no-scan' }, { rule: 'e', number: 5, why: 'not-loaded' },
    { rule: 'extra', number: null, why: 'not-asked' }, { rule: 'lost', number: null, why: 'not-loaded' }, { rule: 'odd', number: null, why: 'no-code' },
  ]) && got.known === true, `by number, then by name, the retired one left out (Decision 2); got ${show(got)}`);
  const whole = coverageOf({ ran: ['a', 'c'], book: [{ number: 1, name: 'a', status: 'enforced' }, { number: 3, name: 'c', status: 'enforced' }], loaded: [{ name: 'a', scan }, { name: 'c', scan }], problems: [] });
  assert(show(whole) === show({ notRun: [], known: true }), `nothing missing; got ${show(whole)}`);
  assert(coverageOf({ ran: ['a'], book: [], loaded: [{ name: 'a', scan }], problems: [] }).known === false, 'a book that gave no rule isn\'t known');
  const { completeOf } = X();
  assert(completeOf(whole, []) === true, 'complete: every rule ran, and nothing went unjudged');
  assert(completeOf(whole, [{ rule: 'a', why: 'no-json', count: 1 }]) === false, 'not when something went unjudged');
  assert(completeOf({ notRun: [], known: false }, []) === false, 'nor when the book couldn\'t be read');
  assert(completeOf(got, []) === false, 'nor when a rule didn\'t run');
});

test('CR5: an element whose JSON isn\'t JSON is a rule by its node\'s name; a graph with no rule gives none', () => {
  const state = G.emptyState();
  H.seedRulebook(state, { rules: [], extra: [{ name: 'good-rule', number: 2, status: 'enforced' }, { name: 'bad-rule', json: '{' }] });
  const got = rulebookOver(state);
  assert(show(got) === show([{ number: null, name: 'bad-rule', status: null }, { number: 2, name: 'good-rule', status: 'enforced' }]), `both, by name; got ${show(got)}`);
  const none = rulebookOver(G.emptyState());
  assert(show(none) === show([]), `none; got ${show(none)}`);
});

test('CR9: what went unjudged, and a rule file that failed to load, reach the answer; a book that couldn\'t be read is read again', async () => {
  const { spawnSync } = require('child_process');
  const dir = tmp('check-not-run-answer-');
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const rules = require(path.join(ROOT, 'src/operations/rules'));
    const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
    const R = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
    const H = require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'));
    const before = X.rulebook().length;
    (async () => {
      await R.ensure(async (cypher, params) => (params && /:graph-rule$/.test(String(params.handle)) ? H.rulebookRows(${JSON.stringify(S.TA)}) : []));
      const after = X.rulebook().length;
      // Story graph-operations-first-slice #101 (ADR 0101 Decisions 12 to 14): a rule on RETIRED never runs, so a check
      // whose book holds one is never complete. The path to true is shown over a book without it.
      const book = X.rulebook().filter((r) => r.status !== 'retired' && !X.RETIRED.includes(r.name));
      // Story graph-operations-first-slice #53 (ADR 0053 Decision 1): an item says what it is about, and so does an entry.
      const all = book.map((r) => ({ name: r.name, scan: async () => [{ node: '00000000-0000-4000-8000-000000000001' }], violations: async () => [] }));
      rules.loadRules().rules; // loaded for real, then answered for below
      const shape = { rules: all, problems: [] };
      const modules = require.cache[require.resolve(path.join(ROOT, 'src/operations/rules'))].exports;
      modules.loadRules = () => shape;
      delete require.cache[require.resolve(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'))];
      const X2 = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
      const realBook = X2.rulebook;
      X2.rulebook = () => realBook().filter((r) => !X2.RETIRED.includes(r.name));
      const graph = require(path.join(ROOT, 'src/operations/graph'));
      graph.read = async () => [];
      const check = require(path.join(ROOT, 'src/operations/catalog/rules/check.js'));
      const whole = await check.run({ scope: 'graph', limit: 50 });
      all[0].violations = async (items) => items.map((item) => ({ item, unjudged: true, code: 'no-json' }));
      const unjudged = await check.run({ scope: 'graph', limit: 50 });
      all[0].violations = async () => [];
      shape.problems = [{ file: 'rules/lost.js', problem: 'it failed to load' }];
      const failed = await check.run({ scope: 'graph', limit: 50 });
      process.stdout.write('RESULT:' + JSON.stringify({ before, after, whole: [whole.complete, whole.notRun], unjudged: [unjudged.complete, unjudged.notJudged.length], failed: [failed.complete, failed.notRun] }));
    })();`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the child answered; got ${String(child.stderr).slice(-400)}`);
  assert(out.before === 0 && out.after === rulebook.RULES, `an empty book isn't kept: after the reader loads, the next call answers the graph's rulebook; got ${show(out)}`);
  assert(show(out.whole) === show([true, []]), `with every rule run and nothing unjudged it is complete: the path to true is there; got ${show(out.whole)}`);
  assert(show(out.unjudged) === show([false, 1]), `one thing unjudged, and it isn't; got ${show(out.unjudged)}`);
  assert(show(out.failed) === show([false, [{ rule: 'lost', number: null, why: 'not-loaded' }]]), `a rule file that failed to load is named; got ${show(out.failed)}`);
});

test('CR6: the book the check reads, over firmware 1.0.0\'s elements, is the rulebook', () => {
  const state = G.emptyState();
  H.seedRulebook(state);
  const want = entries().sort((a, b) => (a.name < b.name ? -1 : 1));
  const got = [...rulebookOver(state)].sort((a, b) => (a.name < b.name ? -1 : 1));
  assert(show(got.map((x) => [x.number, x.name, x.status])) === show(want.map((x) => [x.number, x.name, x.status])), `each entry's number, name and status; got ${show(got)}`);
});

test('CR7: the schema declares both, required; the description, the command and the catalog say them', async () => {
  const { r } = await mainRun();
  const e = ok(r, 'list').operations.find((o) => o.group === 'rules' && o.name === 'check');
  const s = e.result.schema;
  for (const f of ['notRun', 'complete']) assert(s.required.includes(f) && s.properties[f], `${f} is declared, required; got ${show(s.required)}`);
  const item = s.properties.notRun.items;
  assert(show(item.properties.why.enum) === show(['no-scan', 'no-code', 'not-loaded', 'not-asked', 'retired']), `why's five values, retired last (story #101); got ${show(item.properties.why)}`);
  assert(/notRun/.test(e.description) && /complete/.test(e.description), `the description says what they mean; got ${show(e.description).slice(0, 300)}`);
  const c = r.cmd('cli');
  const d = JSON.parse(c.stdout).data;
  assert(c.code === 0 && d.notRun.length === rulebook.RULES - RAN.length && d.complete === false, `the command answers them; got ${c.code} ${String(c.stdout).slice(0, 200)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `check` |')) || '';
  for (const w of ['`notRun`', '`complete`', '0050']) assert(row.includes(w), `the catalog's row names ${w}; got ${show(row).slice(0, 200)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
