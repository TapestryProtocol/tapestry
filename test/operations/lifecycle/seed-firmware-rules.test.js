'use strict';
/**
 * The rules lifecycle seed-firmware runs — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.md (AC9)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0053-check-goes-rule-by-rule.md (Decision 7)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.test-plan.md
 *
 * Stack-free. SR1 and SR3 read the two lists and the rules' loader in this process. SR2 installs the firmware over the
 * fake graph, as seed-firmware.test.js does.
 *
 *   SR1  every rule with a scan is on the install's list or its left-out list, and on one only; each left-out rule
 *        says why; neither list names a rule that has no scan; rules 3, 4 and 5 are on the list, and rule 2 is left out
 *        (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 10)
 *   SR2  a fresh install runs its list alone, finds nothing, and names each rule it left out, with its number and why
 *   SR3  a rule with a scan that is on neither list is named in leftOut, and says so
 *   SR4  the install's count of judged leaves out a node no rule could judge, and counts one that two rules judged once
 *   SR5  a rule whose items over a node are links: a link two nodes list counts both of them, and a node whose only
 *        link wasn't judged isn't counted (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054
 *        Decision 10)
 */

const path = require('path');
const F = require('../../helpers/seedFirmwareFixtures');
const S = require('../../helpers/graphOpsSuite');
const rulebook = require('../../helpers/rulebook');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: lifecycle seed-firmware — the rules it runs, and the ones it leaves out');

const SEED = () => require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
const RULES = () => require(path.join(ROOT, 'src/operations/rules')).loadRules().rules;
const numberOf = (name) => { const e = rulebook.entries().find((x) => x.name === name); return e ? e.number : null; };
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

test('SR1 [AC9, Decision 7]: every rule with a scan is on the install\'s list or its left-out list, and on one only', () => {
  const { SEED_RULES, SEED_LEFT_OUT } = SEED();
  assert(Array.isArray(SEED_RULES) && Array.isArray(SEED_LEFT_OUT), `_seed.js keeps both lists; got ${show([SEED_RULES, SEED_LEFT_OUT])}`);
  const left = SEED_LEFT_OUT.map((x) => x.rule);
  const scanned = RULES().filter((r) => typeof r.scan === 'function').map((r) => r.name);
  for (const name of scanned) {
    const on = [SEED_RULES.includes(name), left.includes(name)].filter(Boolean).length;
    assert(on === 1, `${name} has a scan, so it is on the install's list or on its left-out list, with why: add it to SEED_RULES or SEED_LEFT_OUT in src/operations/catalog/lifecycle/_seed.js. It is on ${on} of them`);
  }
  for (const name of [...SEED_RULES, ...left]) assert(scanned.includes(name), `${name} is on a list, and no rule of that name has a scan`);
  assert(new Set([...SEED_RULES, ...left]).size === SEED_RULES.length + left.length, 'no rule is named twice');
  for (const x of SEED_LEFT_OUT) assert(typeof x.why === 'string' && x.why.trim().length > 20, `${x.rule} says why it is left out; got ${show(x.why)}`);
  for (const name of ['property-has-one-parent', 'word-types-hold-concept-keys']) assert(SEED_RULES.includes(name), `${name} runs at an install, as before`);
  // Story graph-operations-first-slice #54 (ADR graph-operations-first-slice/0054 Decision 10).
  for (const name of ['field-mark-allowed', 'concept-slug-unique', 'class-thread-acyclic']) assert(SEED_RULES.includes(name), `${name} runs at an install (story 54)`);
  const two = SEED_LEFT_OUT.find((x) => x.rule === 'relationship-type-allowed');
  assert(two && /reserved/.test(two.why), `relationship-type-allowed is left out, since every type firmware makes is reserved; got ${show(two)}`);
});

test('SR2 [AC9]: a fresh install runs its list alone, finds nothing, and names what it left out', () => {
  F.needDecl();
  const { SEED_RULES, SEED_LEFT_OUT } = SEED();
  const a = F.runSeed({ firmwareDir: F.copyFirmware({}, { label: 'seed-firmware-rules-fa-' }), label: 'seed-firmware-rules-', requests: [F.seed('install', 'owner'), { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' }] });
  const rc = F.data(a, 'install').rulesCheck;
  assert(rc && show([...rc.rules].sort(byKey)) === show([...SEED_RULES].sort(byKey)), `it ran its list, and no other rule; got ${show(rc && rc.rules)}`);
  assert(rc.findings === 0 && show(rc.first) === '[]' && rc.more === false && rc.judged > 0 && !rc.problem, `a fresh install breaks none of them; got ${show(rc).slice(0, 500)}`);
  const want = SEED_LEFT_OUT.map((x) => ({ rule: x.rule, number: numberOf(x.rule), why: x.why })).sort((x, y) => x.number - y.number || byKey(x.rule, y.rule));
  assert(show(rc.leftOut) === show(want), `leftOut names each, by number, with why; got ${show(rc.leftOut)}, wanted ${show(want)}`);
  assert(rc.leftOut.some((x) => x.rule === 'relationship-type-allowed' && x.number === 2), `leftOut names rule 2 (story 54); got ${show(rc.leftOut)}`);
  const e = F.data(a, 'list').operations.find((o) => o.group === 'lifecycle' && o.name === 'seed-firmware');
  assert(/leftOut/.test(show(e.result.schema.properties.rulesCheck)) && /leftOut/.test(e.description), `the declaration says leftOut; got ${show(e.result.schema.properties.rulesCheck)}`);
});

test('SR3 [AC9]: a rule with a scan that is on neither list is named in leftOut, and says so', () => {
  const { leftOutOf, SEED_RULES, SEED_LEFT_OUT } = SEED();
  const scan = async () => [];
  const loaded = [{ name: SEED_RULES[0], scan }, { name: 'new-rule-with-a-scan', scan }, { name: 'no-scan-rule' }, ...SEED_LEFT_OUT.map((x) => ({ name: x.rule, scan }))];
  const book = [{ name: 'new-rule-with-a-scan', number: 3, status: 'enforced' }, ...SEED_LEFT_OUT.map((x, i) => ({ name: x.rule, number: 20 + i, status: 'enforced' }))];
  const got = leftOutOf(loaded, book);
  assert(got.length === 1 + SEED_LEFT_OUT.length && got[0].rule === 'new-rule-with-a-scan' && got[0].number === 3 && /neither/.test(got[0].why), `the new rule is named first, by its number, and says it is on neither list; got ${show(got)}`);
  assert(!got.some((x) => x.rule === 'no-scan-rule' || x.rule === SEED_RULES[0]), `a rule with no scan and a rule that ran aren't in it; got ${show(got)}`);
  assert(show(leftOutOf([{ name: SEED_RULES[0], scan }], [])) === '[]', 'nothing left out, nothing named');
});

test('SR4 [Decision 7]: judged leaves out a node no rule could judge, and counts a node two rules judged once', async () => {
  const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
  const key = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
  // Each rule's scan of a node lists that node. `cannot` names the nodes a rule can't judge, `breaks` the ones that break it.
  const rule = (name, cannot, breaks) => ({
    name, summary: 'made for the test', refuses: false, refusals: [],
    scan: async (read, scope) => [{ node: scope.key }],
    violations: async (items) => items.flatMap((item) => (cannot.includes(item.node)
      ? [{ item, unjudged: true, code: 'no-json', message: 'it has no JSON' }]
      : breaks.includes(item.node) ? [{ item, code: 'broken', message: 'it breaks the rule', node: { tapestryKey: item.node } }] : [])),
  });
  const keys = [key(1), key(2), key(3), key(4)];
  // Node 1: judged by both. Node 2: judged by one, not by the other. Node 3: judged by neither. Node 4: breaks one.
  const got = await X.judgeNodes(null, [rule('aa-made', [key(2), key(3)], [key(4)]), rule('bb-made', [key(3)], [])], keys);
  assert(got.judged === 3, `three nodes were judged by some rule, and the one no rule could judge isn't counted; got ${got.judged}`);
  assert(got.findings.length === 1 && got.findings[0].subject.key === key(4) && got.findings[0].rule.name === 'aa-made', `the one finding; got ${show(got.findings.map((f) => f.id))}`);
});

test('SR5 [ADR 0054 Decision 10]: judged counts the nodes whose links some rule judged, each node that listed one', async () => {
  const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
  const key = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
  // Node 1 and node 2 each list the link between them; node 3 lists its link to node 4, which the rule can't judge.
  const listed = { [key(1)]: [[key(1), key(2)]], [key(2)]: [[key(1), key(2)]], [key(3)]: [[key(3), key(4)]] };
  const rule = {
    name: 'links-made', summary: 'made for the test', refuses: false, refusals: [],
    scan: async (read, scope) => (listed[scope.key] || []).map(([from, to]) => ({ from, to })),
    subjectOf: (item) => ({ kind: 'link', key: [item.from, 'LINKS', item.to] }),
    violations: async (items) => items.flatMap((item) => (item.from === key(3) ? [{ item, unjudged: true, code: 'no-json', message: 'it has no JSON' }] : [])),
  };
  const got = await X.judgeNodes(null, [rule], [key(1), key(2), key(3)]);
  assert(got.judged === 2 && got.findings.length === 0, `nodes 1 and 2, which both listed the judged link, and not node 3; got ${show(got)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
