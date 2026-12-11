'use strict';
/**
 * rules check running set-has-a-parent — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.md (AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0053-check-goes-rule-by-rule.md (Decision 6)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.test-plan.md
 *
 * Stack-free: the real catalog, and the rule called directly, over test/helpers/classThreadSeed.js's ruleGraph(), which
 * set-has-a-parent.test.js uses too. In it three sets are under no superset or set: Strays (under nothing), Ghost set
 * (under an element an old route put above it) and Below cards (under a card set).
 *
 * Story graph-operations-first-slice #101 (ADR graph-operations-first-slice/0101 Decisions 12 and 13) retires the rule
 * from rules check: a call that names it is refused not-checkable, over the graph, a concept or a node, and
 * test/operations/rules/check-retired.test.js holds the rest. What the scan lists is still held here, on the rule's file.
 *
 *   SC1  the whole graph: a check that names the rule is refused not-checkable; one that names none finds no violation
 *        of it
 *   SC2  a concept: refused not-checkable
 *   SC3  a node: refused not-checkable
 *   SC5  the scan's pages: past a key, from a key, and no more than asked
 *   SC6  many sets are judged with two reads
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const CT = require('../../helpers/classThreadSeed');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check runs set-has-a-parent');

const NAME = 'set-has-a-parent';
const CHECK = '/api/tapestry/rules/check';
const BROKEN = ['Below cards', 'Ghost set', 'Strays'];

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const get = (id, params) => ({ id, method: 'GET', url: `${CHECK}?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`, caller: 'owner' });
const runOn = (file, requests) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir: path.dirname(file) }));
function ok(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
function notCheckable(r, id) {
  const x = r.req(id);
  assert(x.status === 409 && x.body && x.body.code === 'not-checkable' && x.body.input === 'rules', `${id}: the rule is retired, so naming it is refused 409 not-checkable, input rules; got ${x.status} ${show(x.body).slice(0, 700)}`);
  assert(String(x.body.error).includes(NAME) && /rules check-brain/.test(x.body.error), `${id}: the refusal names the rule and rules check-brain; got ${show(x.body.error)}`);
  return x.body;
}

let main = null;
function mainRun() {
  if (main) return main;
  const g = CT.ruleGraph();
  const file = g.file(tmp('set-check-'));
  const before = S.readState(file);
  const key = (name) => g.keys[name];
  const r = runOn(file, [
    get('graph', { scope: 'graph', rules: NAME, limit: 200 }),
    get('all', { scope: 'graph', limit: 200 }),
    get('pet', { scope: key('pet'), rules: NAME }),
    get('strays', { scope: key('Strays'), rules: NAME }),
  ]);
  // The harness adds the installed-firmware list before a run (story graph-operations-first-slice #110): it isn't the run's.
  main = { g, file, before, after: require('../../helpers/membershipGraph').withoutList(S.readState(file)), key, r };
  return main;
}

test('SC1 [AC8; story #101 AC10]: the whole graph: naming the rule is refused not-checkable; naming none finds no violation of it', () => {
  const m = mainRun();
  notCheckable(m.r, 'graph');
  const all = ok(m.r, 'all');
  assert(!all.rules.includes(NAME) && all.violations.every((v) => v.rule !== NAME), `with no rules named it doesn't run; got ${show(all.rules)}`);
  assert(JSON.stringify(m.after.nodes) === JSON.stringify(m.before.nodes) && JSON.stringify(m.after.rels) === JSON.stringify(m.before.rels), 'nothing changed');
});

test('SC2 [AC8; story #101 AC10]: a concept: naming the rule is refused not-checkable', () => {
  notCheckable(mainRun().r, 'pet');
});

test('SC3 [AC8; story #101 AC10]: a node: naming the rule is refused not-checkable', () => {
  notCheckable(mainRun().r, 'strays');
});

/** The rule, called directly in a child over ruleGraph(), with every read recorded. */
function direct() {
  const dir = tmp('set-check-direct-');
  const out = path.join(dir, 'out.json');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
(async () => {
  const out = {};
  try {
    const { readerOver } = require(ROOT + '/test/helpers/graphFake.js');
    const CT = require(ROOT + '/test/helpers/classThreadSeed.js');
    const rule = require(ROOT + '/src/operations/rules').findRule(${JSON.stringify(NAME)});
    const g = CT.ruleGraph();
    const over = readerOver(g.state);
    let reads = 0;
    const read = async (c, p) => { reads++; return over(c, p); };
    const keysOf = (items) => items.map((i) => i.set);
    out.hasScan = typeof rule.scan === 'function';
    out.subject = rule.subjectOf({ set: 'abc' });
    out.all = keysOf(await rule.scan(read, { kind: 'graph' }));
    out.first = keysOf(await rule.scan(read, { kind: 'graph' }, { after: null, limit: 4, inclusive: false }));
    out.past = keysOf(await rule.scan(read, { kind: 'graph' }, { after: out.first[3], limit: 3, inclusive: false }));
    out.from = keysOf(await rule.scan(read, { kind: 'graph' }, { after: out.first[3], limit: 3, inclusive: true }));
    out.concept = keysOf(await rule.scan(read, { kind: 'concept', key: g.keys.pet }, { after: null, limit: 2, inclusive: false }));
    out.conceptAll = keysOf(await rule.scan(read, { kind: 'concept', key: g.keys.pet }));
    reads = 0;
    out.many = (await rule.violations(out.all.map((set) => ({ set })), read)).map((f) => f.item.set);
    out.manyReads = reads;
    reads = 0;
    out.one = (await rule.violations([{ set: g.keys.Strays }], read)).map((f) => ({ set: f.item.set, choice: f.choice, fix: f.fix }));
    out.guard = (await rule.violations([{ set: g.keys.Siamese, without: g.keys.Felines }], read)).map((f) => ({ code: f.code, choice: f.choice === undefined ? 'none' : f.choice }));
    out.keys = g.keys;
  } catch (e) { out.error = String((e && e.stack) || e); }
  require('fs').writeFileSync(${JSON.stringify(out)}, JSON.stringify(out));
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  assert(fs.existsSync(out), `the child answered; got ${String(child.stderr).slice(-600)}`);
  const got = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert(!got.error, `the rule ran; got ${got.error}`);
  return got;
}
let DIRECT = null;
const directRun = () => { if (!DIRECT) DIRECT = direct(); return DIRECT; };

test('SC5 [Decision 3, Decision 6]: the scan\'s pages: in key order, past a key, from a key, and no more than asked', () => {
  const d = directRun();
  assert(d.hasScan && show(d.subject) === show({ kind: 'node', key: 'abc' }), `it has a scan, and its subject is the set; got ${show(d.subject)}`);
  assert(d.all.length > 20 && show(d.all) === show([...d.all].sort(byKey)) && new Set(d.all).size === d.all.length, `with no page: every set, once, in key order; got ${d.all.length}`);
  assert(show(d.first) === show(d.all.slice(0, 4)), `a page of four; got ${show(d.first)}`);
  assert(show(d.past) === show(d.all.slice(4, 7)), `past the fourth; got ${show(d.past)}`);
  assert(show(d.from) === show(d.all.slice(3, 6)), `from the fourth; got ${show(d.from)}`);
  assert(show(d.concept) === show(d.conceptAll.slice(0, 2)) && d.conceptAll.length === 5 && show(d.conceptAll) === show([...d.conceptAll].sort(byKey)), `a concept's sets are cut the same way; got ${show([d.concept, d.conceptAll])}`);
  for (const name of ['Felines', 'Card set', 'Card set X', 'Rex', 'Stray note']) assert(!d.all.includes(d.keys[name]), `${name} is no item`);
});

test('SC6 [Decision 6]: many sets are judged with two reads; the guard\'s finding is as it was', () => {
  const d = directRun();
  assert(show([...d.many].sort(byKey)) === show(BROKEN.map((n) => d.keys[n]).sort(byKey)), `the three, among every set; got ${show(d.many)}`);
  assert(d.manyReads === 2, `one read of the sets and one of their parents; got ${d.manyReads}`);
  assert(d.one.length === 1 && d.one[0].fix === null && d.one[0].choice && d.one[0].choice.why && d.one[0].choice.wayOn, `a check's finding carries its choice; got ${show(d.one)}`);
  assert(show(d.guard) === show([{ code: 'last-parent', choice: 'none' }]), `the guard's finding carries none: its message says the way on; got ${show(d.guard)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
