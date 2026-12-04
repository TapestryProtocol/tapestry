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
 *   SC1  the whole graph: the three, by tapestryKey; a superset, a card set and an element aren't items
 *   SC2  a concept: the sets of its class thread; pet's holds Below cards, feline's holds none that break it
 *   SC3  a node: a set under none is found; a set under one isn't; a superset, a card set and an element judge nothing
 *   SC4  the finding as answered: its id, subject, node and choice; rules repair leaves it and changes nothing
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
const REPAIR = '/api/tapestry/rules/repair';
const ID = /^set-has-a-parent:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{12}$/;
const BROKEN = ['Below cards', 'Ghost set', 'Strays'];

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const get = (id, params) => ({ id, method: 'GET', url: `${CHECK}?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`, caller: 'owner' });
const post = (id, body) => ({ id, method: 'POST', url: REPAIR, caller: 'owner', body });
const runOn = (file, requests) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir: path.dirname(file) }));
function ok(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}

let main = null;
function mainRun() {
  if (main) return main;
  const g = CT.ruleGraph();
  const file = g.file(tmp('set-check-'));
  const before = S.readState(file);
  const key = (name) => g.keys[name];
  const nameOf = (k) => Object.entries(g.keys).find(([, v]) => v === k)[0];
  const first = runOn(file, [
    get('graph', { scope: 'graph', rules: NAME, limit: 200 }),
    get('all', { scope: 'graph', limit: 200 }),
    get('pet', { scope: key('pet'), rules: NAME }),
    get('feline', { scope: key('feline'), rules: NAME }),
    get('strays', { scope: key('Strays'), rules: NAME }),
    get('tabbies', { scope: key('Tabbies'), rules: NAME }),
    get('felines', { scope: key('Felines'), rules: NAME }),
    get('card', { scope: key('Card set'), rules: NAME }),
    get('rex', { scope: key('Rex'), rules: NAME }),
    get('page', { scope: 'graph', rules: NAME, limit: 1 }),
  ]);
  const strays = ok(first, 'strays').violations[0];
  const second = runOn(file, [
    post('one', { violation: strays ? strays.id : 'none' }),
    post('scope', { rule: NAME, scope: 'graph' }),
    get('next', { scope: 'graph', rules: NAME, limit: 1, cursor: ok(first, 'page').cursor || 'none' }),
  ]);
  main = { g, file, before, after: S.readState(file), key, nameOf, r: first, second };
  return main;
}
const namesOf = (m, d) => d.violations.map((v) => m.nameOf(v.subject.key));
const setsIn = (m) => m.before.nodes.filter((n) => n.labels.includes('Set') && !n.labels.includes('Superset') && typeof n.props.uuid === 'string' && n.props.uuid);

test('SC1 [AC8]: the whole graph: the three sets under no superset or set, by tapestryKey; only sets are judged', () => {
  const m = mainRun();
  const d = ok(m.r, 'graph');
  const want = BROKEN.map(m.key).sort(byKey).map(m.nameOf);
  assert(show(namesOf(m, d)) === show(want) && d.found === 3 && d.cursor === null, `Strays, Ghost set and Below cards, by key; got ${show(namesOf(m, d))}`);
  assert(d.judged === setsIn(m).length && d.judged > 20, `it judged every set that has an address, ${setsIn(m).length} of them: no superset, card set or element; got ${d.judged}`);
  assert(show(d.rules) === show([NAME]) && show(d.notJudged) === '[]', `the rule named, and nothing left unjudged; got ${show([d.rules, d.notJudged])}`);
  const all = ok(m.r, 'all');
  assert(all.rules.includes(NAME) && all.violations.filter((v) => v.rule === NAME).length === 3, `with no rules named it runs too; got ${show(all.rules)}`);
  // Story graph-operations-first-slice #54: rules 2 to 5 run too, before rule 6; this graph's Loop A, B and C break rule 5.
  const NUMBER = { 'relationship-type-allowed': 2, 'field-mark-allowed': 3, 'concept-slug-unique': 4, 'class-thread-acyclic': 5, [NAME]: 6, 'property-has-one-parent': 11, 'word-types-hold-concept-keys': 12 };
  const numbers = all.violations.map((v) => NUMBER[v.rule]);
  assert(numbers.every((n, i) => Number.isInteger(n) && (i === 0 || numbers[i - 1] <= n)), `in the rulebook's order: rule 6 after rules 2 to 5 and before rules 11 and 12; got ${show(all.violations.map((v) => v.rule))}`);
});

test('SC2 [AC8, Decision 6]: a concept: the sets of its class thread and among its elements', () => {
  const m = mainRun();
  const pet = ok(m.r, 'pet');
  assert(pet.scope.kind === 'concept' && show(namesOf(m, pet)) === show(['Below cards']), `pet's class thread reaches Below cards through a card set, which is no parent; got ${show(namesOf(m, pet))}`);
  assert(pet.judged === 5, `pet's sets: Indoor pets, Notes, Above cards, Tabbies and Below cards; got ${pet.judged}`);
  const feline = ok(m.r, 'feline');
  assert(feline.found === 0 && feline.judged === 4, `feline's four sets each have a parent: Strays, which only claims Felines, isn't in its class thread; got ${show([feline.found, feline.judged])}`);
});

test('SC3 [AC8]: a node: a set under none is found, a set under one isn\'t, and what isn\'t a set judges nothing', () => {
  const m = mainRun();
  const strays = ok(m.r, 'strays');
  assert(strays.scope.kind === 'node' && strays.judged === 1 && strays.found === 1 && strays.violations[0].code === 'last-parent', `Strays; got ${show(strays).slice(0, 300)}`);
  const tabbies = ok(m.r, 'tabbies');
  assert(tabbies.judged === 1 && tabbies.found === 0, `Tabbies is under two; got ${show([tabbies.judged, tabbies.found])}`);
  for (const id of ['felines', 'card', 'rex']) {
    const d = ok(m.r, id);
    assert(d.judged === 0 && d.found === 0, `${id}: a superset, a card set with no address, and an element are no items; got ${show([d.judged, d.found])}`);
  }
});

test('SC4 [AC4, AC8]: the finding as answered, and rules repair leaves it', () => {
  const m = mainRun();
  const v = ok(m.r, 'strays').violations[0];
  assert(ID.test(v.id) && v.id.split(':')[1] === m.key('Strays') && v.rule === NAME, `its id has the first form; got ${v.id}`);
  assert(show(v.subject) === show({ kind: 'node', key: m.key('Strays') }), `its subject is the set; got ${show(v.subject)}`);
  assert(v.node && v.node.tapestryKey === m.key('Strays') && v.node.name === 'Strays' && typeof v.node.address === 'string' && 'own' in v.node, `its node is filled, as reads answer a node; got ${show(v.node)}`);
  assert(/under no superset or set/.test(v.message) && v.fix === null && v.choice && /link-set/.test(v.choice.wayOn) && /delete-set/.test(v.choice.wayOn) && v.choice.why, `no fix, and a choice that names the way on; got ${show({ message: v.message, fix: v.fix, choice: v.choice })}`);
  assert(v.key === null && v.primary === false && show(v.concepts) === '[]' && show(v.parents) === '[]', `the fields a rule doesn't give are empty; got ${show(v)}`);
  assert(ok(m.r, 'graph').violations.find((x) => x.subject.key === m.key('Strays')).id === v.id, 'the same id over the graph as over the node');
  const one = ok(m.second, 'one');
  assert(one.outcome === 'left' && one.left.length === 1 && one.left[0].id === v.id && one.left[0].node.tapestryKey === m.key('Strays') && /link-set/.test(one.left[0].wayOn) && one.change === null, `rules repair of it: left, with why and the way on; got ${show(one).slice(0, 400)}`);
  const scope = ok(m.second, 'scope');
  assert(scope.outcome === 'left' && scope.left.length === 3 && scope.fixed.length === 0 && scope.left.every((l) => l.node && l.node.tapestryKey), `over the graph: the three, left; got ${show(scope).slice(0, 400)}`);
  assert(JSON.stringify(m.after.nodes) === JSON.stringify(m.before.nodes) && JSON.stringify(m.after.rels) === JSON.stringify(m.before.rels), 'nothing changed, and nothing was recorded');
  const page = ok(m.r, 'page');
  const next = ok(m.second, 'next');
  assert(page.violations.length === 1 && page.cursor && next.violations.length === 1 && next.violations[0].id !== page.violations[0].id, `and its findings page; got ${show([page.violations.length, next.violations.length])}`);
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
