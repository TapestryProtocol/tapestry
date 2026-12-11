'use strict';
/**
 * rules check goes rule by rule, with a limit — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.md (AC1 to AC7, AC10)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0053-check-goes-rule-by-rule.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.test-plan.md
 *
 * Stack-free. BR1 to BR8 call the walk and the ids in this process, over rules made here. BR9 to BR11 run the real
 * catalog in a child process, over test/helpers/propertyParentsGraph.js's seed and test/helpers/wordTypesGraph.js's.
 *
 * Story graph-operations-first-slice #106 (ADR graph-operations-first-slice/0106) retires property-has-one-parent from
 * rules check, so BR5 works rule 11's findings out from its file, and BR9 and BR13 page and count over the rule the
 * check still runs, or over rule 11's scan in this process.
 *
 *   BR1  the rules go in the rulebook's order; a read asks for 500 items at most; the three stops
 *   BR2  a walk stopped by a limit and carried on gives what one that wasn't stopped gives, for every size tried
 *   BR3  a page can be empty and carry a cursor; stopped says why
 *   BR4  a subject with two findings, cut by a page: each finding once, the subject counted once
 *   BR5  the ids of rules 11 and 12 are what they were
 *   BR6  the id's second form: idOf and parseId, with a part that holds : and +
 *   BR7  a finding's subject, and its node filled in one read
 *   BR8  a whole rule: one scan with no page, one judgment, its findings paged
 *   BR9  through the catalog: pages equal one call's answer; an old cursor is refused
 *   BR10 complete is false on a page with a cursor, and can be true on the last
 *   BR11 the schema, the description and the catalog's row
 *   BR12 a rule finds a node by its key through TapestryNode, the label the key's index is on
 *   BR13 a property that has a key and lacks the label TapestryNode is neither listed nor counted
 *   BR14 a concept's or a node's items are listed once for a rule in a call, and cut in memory
 *   BR15 two findings of one subject with one id are the rule's error; a scan's read holds no empty key
 *   BR16 rules repair finds a violation whose subject isn't one node; a whole rule is given every item
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const PG = require('../../helpers/propertyParentsGraph');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');
const rulebook = require('../../helpers/rulebook');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check goes rule by rule, with a limit');

const ROUTE = '/api/tapestry/rules/check';
const PARENT = 'property-has-one-parent';
const WORDS = 'word-types-hold-concept-keys';
const SETS = 'set-has-a-parent';
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
const RI = () => require(path.join(ROOT, 'src/operations/rules/index.js'));
const READS = () => require(path.join(ROOT, 'src/operations/reads.js'));

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const k = (i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const BIG = { read: 500, items: 1e9, ms: 1e12 };
const GRAPH = { kind: 'graph' };

/**
 * A rule made for the test. rows: [[key, what]], what the number of findings its subject has, or 'unjudged'. It records
 * each scan's page (null when it was given none) and how many items each judgment took.
 */
function made(name, rows, extra = {}) {
  const table = new Map(rows);
  const sorted = [...table.keys()].sort(byKey);
  const calls = { scans: [], judged: [] };
  const rule = {
    name, summary: 'made for the test', refuses: false, refusals: [],
    async scan(read, scope, page) {
      calls.scans.push(page === undefined ? null : { ...page });
      let keys = sorted;
      if (page) keys = keys.filter((x) => page.after === null || page.after === undefined || (page.inclusive ? x >= page.after : x > page.after)).slice(0, page.limit);
      return keys.map((node) => ({ node }));
    },
    async violations(items) {
      calls.judged.push(items.length);
      return items.flatMap((item) => {
        const what = table.get(item.node);
        if (what === 'unjudged') return [{ item, unjudged: true, code: 'no-json', message: `${item.node} can't be judged` }];
        return Array.from({ length: what }, (_, i) => ({ item, code: `code-${i}`, message: `${item.node} breaks it ${i}`, node: { tapestryKey: item.node } }));
      });
    },
    ...extra,
  };
  return { rule, calls };
}
/** rows for keys from..to: two findings where i divides by 7, one by 5, unjudged by 11, else none. */
const rowsOf = (from, to) => Array.from({ length: to - from + 1 }, (_, n) => from + n).map((i) => [k(i), i % 7 === 0 ? 2 : i % 5 === 0 ? 1 : i % 11 === 0 ? 'unjudged' : 0]);

/** Walk to the end, a call at a time → the pages. */
async function pagesOf(rules, { limit, bounds = BIG, now }) {
  const { walk } = X();
  const pages = [];
  let from = null;
  let guard = 0;
  do {
    const r = await walk(null, GRAPH, rules, { limit, from, bounds, ...(now ? { now: now() } : {}) });
    pages.push(r);
    from = r.next;
    if (guard++ > 5000) throw new Error('the walk never ends');
  } while (from);
  return pages;
}
const idsOf = (pages) => pages.flatMap((p) => p.page.map((f) => f.id));
const last = (xs) => xs[xs.length - 1];

test('BR1 [AC1, Decision 4]: the rules go in the rulebook\'s order, then by name; a read asks for 500 items at most; the stops', async () => {
  const { WALK } = X();
  assert(WALK && WALK.read === 500 && WALK.items === 20000 && WALK.ms === 20000, `500 items a read, 20,000 items and 20 seconds a call; got ${show(WALK)}`);
  // In the rulebook: set-has-a-parent is 6, property-has-one-parent 11, word-types-hold-concept-keys 12. Story
  // graph-operations-first-slice #111: the rulebook is the reader's, so its graphRules() answers firmware 1.0.0's here.
  const reader = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  const graphRules = reader.graphRules;
  reader.graphRules = () => require('../../helpers/installedFirmwareGraph').RULES.map((r) => ({ ...r }));
  const rules = [made('zz-not-in-the-book', [[k(1), 1]]), made(WORDS, [[k(2), 1]]), made('aa-not-in-the-book', [[k(3), 1]]), made(SETS, [[k(4), 1]]), made(PARENT, [[k(5), 1]])];
  let one;
  try { one = await X().walk(null, GRAPH, rules.map((r) => r.rule), { limit: 50, from: null, bounds: BIG }); } finally { reader.graphRules = graphRules; }
  assert(show(one.page.map((f) => f.rule.name)) === show([SETS, PARENT, WORDS, 'aa-not-in-the-book', 'zz-not-in-the-book']), `by number, those with none last, by name; got ${show(one.page.map((f) => f.rule.name))}`);
  assert(one.next === null && one.stopped === null && one.judged === 5 && one.found === 5, `one call, to the end; got ${show({ next: one.next, stopped: one.stopped, judged: one.judged, found: one.found })}`);

  const clean = made('aa-clean', rowsOf(1, 7).map(([key]) => [key, 0]));
  const whole = await X().walk(null, GRAPH, [clean.rule], { limit: 50, from: null, bounds: { ...BIG, read: 3 } });
  assert(show(clean.calls.scans) === show([{ after: null, limit: 3, inclusive: false }, { after: k(3), limit: 3, inclusive: false }, { after: k(6), limit: 3, inclusive: false }]),
    `three reads of three, each past the last subject of the one before; got ${show(clean.calls.scans)}`);
  assert(show(clean.calls.judged) === show([3, 3, 1]) && whole.judged === 7 && whole.next === null, `each read judged in one call, and a short read ends the rule; got ${show([clean.calls.judged, whole.judged, whole.next])}`);

  const capped = made('aa-capped', rowsOf(1, 7).map(([key]) => [key, 0]));
  const stopped = await X().walk(null, GRAPH, [capped.rule], { limit: 50, from: null, bounds: { ...BIG, read: 3, items: 5 } });
  assert(stopped.stopped === 'item-limit' && stopped.judged === 5 && show(capped.calls.scans.map((s) => s.limit)) === show([3, 2]), `it asks for no more than the call has left, then stops; got ${show([stopped.stopped, stopped.judged, capped.calls.scans])}`);
  assert(show(stopped.next) === show({ at: ['aa-capped', k(5), null], judged: 5, found: 0, notJudged: [] }), `the place and the counts so far; got ${show(stopped.next)}`);

  const full = made('aa-full', [[k(1), 1], [k(2), 0], [k(3), 1], [k(4), 0]]);
  const page = await X().walk(null, GRAPH, [full.rule], { limit: 1, from: null, bounds: BIG });
  assert(page.stopped === 'page-full' && page.page.length === 1 && show(page.next.at) === show(['aa-full', k(2), null]) && page.judged === 2, `a full page goes on past what breaks nothing, and stops at the next finding; got ${show(page.next)}`);
  const end = await X().walk(null, GRAPH, [full.rule], { limit: 1, from: page.next, bounds: BIG });
  assert(end.stopped === null && end.next === null && end.page.length === 1 && end.judged === 4 && end.found === 2, `findings that fit the page exactly end with no cursor; got ${show({ stopped: end.stopped, next: end.next, judged: end.judged, found: end.found })}`);
});

test('BR2 [AC2, AC3]: a walk stopped by a limit and carried on gives the findings and the counts of one that wasn\'t stopped', async () => {
  const build = () => [made(PARENT, rowsOf(1, 40)), made(WORDS, rowsOf(30, 75)), made('aa-third', rowsOf(1, 23))];
  const ref = (await pagesOf(build().map((r) => r.rule), { limit: 100000 }))[0];
  assert(ref.next === null && ref.found === ref.page.length && ref.found > 20 && ref.notJudged.length === 3, `the whole check in one call; got ${show({ found: ref.found, judged: ref.judged, notJudged: ref.notJudged })}`);
  const want = show({ ids: ref.page.map((f) => f.id), judged: ref.judged, found: ref.found, notJudged: ref.notJudged });
  for (const bounds of [{ ...BIG }, { ...BIG, items: 1 }, { ...BIG, items: 7, read: 3 }, { ...BIG, items: 20, read: 500 }, { ...BIG, read: 1 }]) {
    for (const limit of [1, 2, 3, ref.found, ref.found + 1]) {
      const pages = await pagesOf(build().map((r) => r.rule), { limit, bounds });
      const end = last(pages);
      const got = show({ ids: idsOf(pages), judged: end.judged, found: end.found, notJudged: end.notJudged });
      assert(got === want, `limit ${limit}, ${show(bounds)}: the same findings, in order, and the same counts; got ${got.slice(0, 300)}, wanted ${want.slice(0, 300)}`);
      let seen = 0;
      let judged = 0;
      for (const p of pages) {
        seen += p.page.length;
        assert(p.page.length <= limit && p.found === seen && p.judged >= judged, `limit ${limit}: no page over the limit, found counts so far, judged never falls; got ${show([p.page.length, p.found, seen, p.judged, judged])}`);
        judged = p.judged;
        assert((p.next === null) === (p.stopped === null), `a page has a cursor exactly when it says why it stopped; got ${show([p.next, p.stopped])}`);
      }
    }
  }
});

test('BR3 [AC1, AC2]: a page can be empty and carry a cursor, and stopped says why', async () => {
  const clean = () => made('aa-clean', rowsOf(1, 10).map(([key]) => [key, 0]));
  const byItems = await pagesOf([clean().rule], { limit: 50, bounds: { ...BIG, items: 4 } });
  assert(show(byItems.map((p) => [p.page.length, p.stopped, p.judged])) === show([[0, 'item-limit', 4], [0, 'item-limit', 8], [0, null, 10]]), `two empty pages with a cursor, then the end; got ${show(byItems.map((p) => [p.page.length, p.stopped, p.judged]))}`);
  // A clock that moves 10 at each look, and a call that may take 25: two reads, then the stop.
  const clock = () => { let t = 0; return () => { t += 10; return t; }; };
  const byTime = await pagesOf([clean().rule], { limit: 50, bounds: { ...BIG, read: 2, ms: 25 }, now: clock });
  assert(byTime[0].stopped === 'time-limit' && byTime[0].page.length === 0 && byTime[0].next && byTime[0].judged === 4, `stopped by the time, between reads; got ${show([byTime[0].stopped, byTime[0].judged, byTime[0].next])}`);
  assert(last(byTime).next === null && last(byTime).judged === 10, `and carried on to the end; got ${show(byTime.map((p) => [p.stopped, p.judged]))}`);
});

test('BR4 [AC2]: a subject with two findings, cut by a page: each finding once, and the subject counted once', async () => {
  const two = made(WORDS, [[k(1), 0], [k(2), 2], [k(3), 1]]);
  const pages = await pagesOf([two.rule], { limit: 1 });
  assert(pages.length === 3 && new Set(idsOf(pages)).size === 3, `three findings on three pages; got ${show(idsOf(pages))}`);
  const first = pages[0];
  assert(first.stopped === 'page-full' && show(first.next.at) === show([WORDS, k(2), first.page[0].id]) && first.judged === 2, `the page filled inside the subject: the cursor holds its first finding's id; got ${show(first.next)}`);
  assert(show(two.calls.scans[1]) === show({ after: k(2), limit: 500, inclusive: true }), `the next call starts at that subject; got ${show(two.calls.scans[1])}`);
  assert(pages[1].judged === 2 && pages[1].page[0].subject.key === k(2) && pages[1].page[0].id > first.page[0].id, `it is judged again, counted once, and its second finding follows; got ${show([pages[1].judged, pages[1].page[0].id])}`);
  assert(last(pages).judged === 3 && last(pages).found === 3 && last(pages).next === null, `the totals; got ${show([last(pages).judged, last(pages).found])}`);
});

let seeds = null;
async function seedRuns() {
  if (seeds) return seeds;
  const get = (id, query) => ({ id, method: 'GET', url: `${ROUTE}?${Object.entries(query).flatMap(([key, v]) => (Array.isArray(v) ? v : [v]).map((x) => `${key}=${encodeURIComponent(x)}`)).join('&')}`, caller: 'owner' });
  const copyOf = (ctx, label) => { const file = path.join(tmp(label), 'graph.json'); G.writeState(file, S.readState(ctx.file)); return file; };
  const ppx = await PG.preparePropertyParents('check-by-rule');
  const pp = copyOf(ppx, 'check-by-rule-pp-');
  const wt = copyOf(await W.seedWordTypes('check-by-rule'), 'check-by-rule-wt-');
  const first = [get('all', { scope: 'graph', limit: 200 }), { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' }];
  // Story #106: the pages run over the word-types seed, where the one rule the check runs finds nine.
  const w = [get('all', { scope: 'graph', limit: 200 }), get('one', { scope: 'graph', rules: [WORDS], limit: 200 }), get('page', { scope: 'graph', limit: 4 })];
  seeds = { get, pp, ppx, wt, r: P.runOn(pp, first), w: P.runOn(wt, w) };
  return seeds;
}
const ok = (r, id) => { const x = r.req(id); assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 400)}`); return x.body.data; };

test('BR5 [AC5, Decision 2]: the ids of rules 11 and 12 are what they were', async () => {
  const { idOf } = X();
  const n = '11111111-2222-4333-8444-555555555555';
  const p1 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const p2 = '99999999-8888-4777-8666-555555555555';
  // Worked out with the code before this story.
  assert(idOf(PARENT, { code: 'more-than-one-parent', item: { node: n }, node: { tapestryKey: n }, parents: [{ tapestryKey: p1 }, { tapestryKey: p2 }] }) === `${PARENT}:${n}:1757353bf903`, 'a finding of rule 11');
  assert(idOf(WORDS, { code: 'missing-concept-key', item: { node: n }, node: { tapestryKey: n }, concepts: [{ tapestryKey: p1 }], key: 'dog' }) === `${WORDS}:${n}:8e8f22720450`, 'a finding of rule 12');
  assert(idOf(SETS, { code: 'last-parent', item: { set: n } }) === `${SETS}:${n}:704ab452cfd5`, 'a finding about a node that carries none: its subject\'s key stands for it');
  // The old formula, restated: SHA-256 over { code, node, parents, and key and concepts when the finding has a key }.
  const old = (v) => {
    const parents = (v.parents || []).map((p) => p.tapestryKey).sort(byKey);
    const about = typeof v.key === 'string' ? { key: v.key, concepts: (v.concepts || []).map((c) => c.tapestryKey).sort(byKey) } : {};
    return `${v.rule}:${v.node.tapestryKey}:${crypto.createHash('sha256').update(JSON.stringify({ code: v.code, node: v.node.tapestryKey, parents, ...about })).digest('hex').slice(0, 12)}`;
  };
  const { ppx, w } = await seedRuns();
  // Story #106: rules check no longer runs rule 11, so its findings over the seed come from its file, as the check
  // made them (a finding, with its rule's name and its id).
  const rule = RI().findRule(PARENT);
  const reader = G.readerOver(S.readState(ppx.file));
  const eleven = (await rule.violations(await rule.scan(reader, GRAPH), reader)).map((f) => ({ ...f, rule: PARENT, id: X().idOf(rule, f) }));
  const twelve = ok(w, 'all').violations.filter((v) => v.rule === WORDS);
  assert(eleven.length === 11 && twelve.length === 9, `the seeds' findings: eleven of rule 11, nine of rule 12; got ${eleven.length} and ${twelve.length}`);
  for (const v of [...eleven, ...twelve]) assert(v.id === old(v), `${v.id} is what the old formula gives, ${old(v)}`);
});

test('BR6 [AC5, Decision 2]: the id\'s second form: idOf and parseId, with a part that holds : and +', () => {
  const { idOf, parseId } = X();
  const from = k(1);
  const to = k(2);
  const links = { name: 'relationship-type-allowed', subjectOf: (item) => ({ kind: 'link', key: [item.from, item.type, item.to] }) };
  const f = { item: { from, type: 'IS:A+FOO', to }, code: 'undeclared-type', message: 'x' };
  const id = idOf(links, f);
  const text = `link=${from}+IS%3AA%2BFOO+${to}`;
  assert(new RegExp(`^relationship-type-allowed:${text.replace(/[+]/g, '\\+')}:[0-9a-f]{12}$`).test(id), `<rule>:<kind>=<part>+<part>:<12 hex>, each part encoded; got ${id}`);
  const parsed = parseId(id);
  assert(parsed.rule === 'relationship-type-allowed' && show(parsed.subject) === show({ kind: 'link', key: `${from}+IS%3AA%2BFOO+${to}` }) && parsed.text === text && parsed.digest === id.slice(-12), `its parts; got ${show(parsed)}`);
  assert(show(RI().subjectParts(parsed.subject)) === show([from, 'IS:A+FOO', to]), `the parts read back as they went in; got ${show(RI().subjectParts(parsed.subject))}`);
  const types = { name: 'relationship-type-allowed', subjectOf: (item) => ({ kind: 'type', key: item.type }) };
  assert(/^relationship-type-allowed:type=IS_A_FOO:[0-9a-f]{12}$/.test(idOf(types, { item: { type: 'IS_A_FOO' }, code: 'undeclared-type' })), 'a subject of one part');
  assert(idOf(types, { item: { type: 'IS_A_FOO' }, code: 'undeclared-type' }) !== idOf(types, { item: { type: 'IS_A_BAR' }, code: 'undeclared-type' }).replace('IS_A_BAR', 'IS_A_FOO'), 'the digest covers the subject');
  const node = parseId(`${PARENT}:${from}:0123456789ab`);
  assert(show(node) === show({ rule: PARENT, subject: { kind: 'node', key: from }, text: from, digest: '0123456789ab' }), `the first form, as it was; got ${show(node)}`);
  for (const bad of [`${PARENT}:node=${from}:0123456789ab`, `${PARENT}:link=:0123456789ab`, `${PARENT}:link=a++b:0123456789ab`, `${PARENT}:link=a:b:0123456789ab`, `${PARENT}:Link=a:0123456789ab`, `${PARENT}:link=a b:0123456789ab`, `${PARENT}:${from}:0123456789AB`, 'nothing']) {
    let code = null;
    try { parseId(bad); } catch (e) { code = e && e.code; }
    assert(code === 'unknown-violation', `${bad} isn't an id; got ${show(code)}`);
  }
});

test('BR7 [AC4, Decision 1]: a finding as answered has its subject, and a node the finding lacks is filled in one read', async () => {
  const { withNodes, answerOf } = X();
  const sets = { name: SETS, subjectOf: (item) => ({ kind: 'node', key: item.set }) };
  const types = { name: 'relationship-type-allowed', subjectOf: (item) => ({ kind: 'type', key: item.type }) };
  const findings = [
    { rule: sets, finding: { item: { set: k(2) }, code: 'last-parent', message: 'a' } },
    { rule: sets, finding: { item: { set: k(1) }, code: 'last-parent', message: 'b' } },
    { rule: types, finding: { item: { type: 'IS_A_FOO' }, code: 'undeclared-type', message: 'c' } },
    { rule: { name: PARENT }, finding: { item: { node: k(3) }, code: 'more-than-one-parent', message: 'd', node: { tapestryKey: k(3), name: 'kept' } } },
  ];
  const reads = [];
  const read = async (cypher, params) => { reads.push(params); return params.keys.map((key) => ({ tapestryKey: key, name: `set ${key.slice(-1)}`, address: `39999:x:${key.slice(-1)}`, author: null })); };
  const filled = await withNodes(read, findings);
  assert(reads.length === 1 && show([...reads[0].keys].sort(byKey)) === show([k(1), k(2)]), `one read, for the two that lack a node; got ${show(reads)}`);
  const answers = filled.map((x) => answerOf(x.rule, x.finding));
  assert(show(answers.map((a) => a.subject)) === show([{ kind: 'node', key: k(2) }, { kind: 'node', key: k(1) }, { kind: 'type', key: 'IS_A_FOO' }, { kind: 'node', key: k(3) }]), `each has its subject; got ${show(answers.map((a) => a.subject))}`);
  assert(answers[0].node.tapestryKey === k(2) && answers[0].node.name === 'set 2' && 'own' in answers[0].node && answers[1].node.tapestryKey === k(1), `the two are filled, as reads answer a node; got ${show(answers[0].node)}`);
  assert(answers[2].node === null && answers[3].node.name === 'kept', `a subject that isn't one node has none, and a node the rule gave is kept; got ${show([answers[2].node, answers[3].node])}`);
  assert(answers[0].fix === null && answers[0].choice === null && answers[0].key === null && show(answers[0].parents) === '[]', `the other fields as before; got ${show(answers[0])}`);
  const { r } = await seedRuns();
  for (const v of ok(r, 'all').violations) assert(show(v.subject) === show({ kind: 'node', key: v.node.tapestryKey }), `through the catalog too; got ${show(v.subject)}`);
});

test('BR8 [AC6, Decision 3]: a whole rule is given no page and judged once for a call; its findings are paged', async () => {
  const build = () => made('aa-whole', [[k(1), 1], [k(2), 0], [k(3), 2], [k(4), 'unjudged'], [k(5), 1]], { whole: true });
  const one = build();
  const all = await X().walk(null, GRAPH, [one.rule], { limit: 50, from: null, bounds: { ...BIG, read: 2 } });
  assert(show(one.calls.scans) === show([null]) && show(one.calls.judged) === show([5]), `one scan with no page, and one judgment of all five; got ${show(one.calls)}`);
  assert(all.found === 4 && all.judged === 4 && show(all.notJudged) === show([{ rule: 'aa-whole', why: 'no-json', count: 1 }]) && all.next === null, `its counts; got ${show({ found: all.found, judged: all.judged, notJudged: all.notJudged })}`);
  const paged = build();
  const pages = await pagesOf([paged.rule], { limit: 1 });
  assert(show(idsOf(pages)) === show(all.page.map((f) => f.id)) && pages.every((p) => p.page.length <= 1), `paged, the same findings in the same order; got ${show(idsOf(pages))}`);
  assert(paged.calls.scans.every((s) => s === null) && paged.calls.scans.length === pages.length, `each call scans it once, whole; got ${show(paged.calls.scans)}`);
  assert(last(pages).judged === 4 && last(pages).found === 4 && show(last(pages).notJudged) === show(all.notJudged), `its items are counted once, however many pages; got ${show([last(pages).judged, last(pages).notJudged])}`);
  const after = made('zz-after', [[k(9), 1]]);
  const both = await pagesOf([build().rule, after.rule], { limit: 2 });
  assert(show(idsOf(both).map((id) => id.split(':')[0])) === show(['aa-whole', 'aa-whole', 'aa-whole', 'aa-whole', 'zz-after']) && last(both).judged === 5, `and the next rule follows; got ${show(idsOf(both))}`);
});

test('BR9 [AC2, AC3, AC7]: through the catalog, pages equal one call\'s answer; a cursor from before the change is refused', async () => {
  const { get, wt: pp, w: r } = await seedRuns();
  const all = ok(r, 'all');
  assert(all.cursor === null && all.stopped === null && all.found === all.violations.length, `one call holds them all; got ${show({ cursor: all.cursor, stopped: all.stopped, found: all.found })}`);
  const order = all.violations.map((v) => [rulebook.entries().find((e) => e.name === v.rule).number, v.subject.key, v.id]);
  assert(show(order) === show([...order].sort((a, b) => a[0] - b[0] || byKey(a[1], b[1]) || byKey(a[2], b[2]))), 'by the rule\'s number, then the subject, then the id');
  const pages = [ok(r, 'page')];
  let guard = 0;
  while (last(pages).cursor && guard++ < 20) pages.push(ok(P.runOn(pp, [get('next', { scope: 'graph', limit: 4, cursor: last(pages).cursor })]), 'next'));
  assert(show(pages.flatMap((p) => p.violations.map((v) => v.id))) === show(all.violations.map((v) => v.id)), `the pages, in order, are the one call's findings; got ${show(pages.map((p) => p.violations.length))}`);
  const end = last(pages);
  assert(end.cursor === null && end.stopped === null && end.judged === all.judged && end.found === all.found && show(end.notJudged) === show(all.notJudged), `the last page holds the totals; got ${show({ judged: end.judged, found: end.found, notJudged: end.notJudged })}, wanted ${show({ judged: all.judged, found: all.found, notJudged: all.notJudged })}`);
  let seen = 0;
  for (const p of pages.slice(0, -1)) {
    seen += p.violations.length;
    assert(p.found === seen && p.judged <= all.judged && p.complete === false && p.stopped === 'page-full', `a page with a cursor: found so far, not complete, and why it stopped; got ${show({ found: p.found, seen, complete: p.complete, stopped: p.stopped })}`);
  }

  const R = READS();
  const one = ok(r, 'one');
  const v = one.violations[0];
  // As check.js made a cursor before this story: the fingerprint of [scope, names], and the position [node, rule, id].
  const before = R.encodeCursor('rules check', R.scopeOf(['graph', [WORDS]]), [v.node.tapestryKey, v.rule, v.id]);
  const now = ok(P.runOn(pp, [get('p', { scope: 'graph', rules: [WORDS], limit: 1 })]), 'p').cursor;
  const [read, scope, position] = JSON.parse(Buffer.from(now, 'base64url').toString('utf8'));
  const elsewhere = Buffer.from(JSON.stringify([read, scope, { ...position, at: ['no-such-rule', null, null] }])).toString('base64url');
  const oldShape = Buffer.from(JSON.stringify([read, scope, [v.node.tapestryKey, v.rule, v.id]])).toString('base64url');
  const bad = P.runOn(pp, [get('before', { scope: 'graph', rules: [WORDS], cursor: before }), get('elsewhere', { scope: 'graph', rules: [WORDS], cursor: elsewhere }), get('old-shape', { scope: 'graph', rules: [WORDS], cursor: oldShape }), get('good', { scope: 'graph', rules: [WORDS], limit: 1, cursor: now })]);
  for (const id of ['before', 'elsewhere', 'old-shape']) {
    const x = bad.req(id);
    assert(x.status === 400 && x.body.code === 'invalid-cursor', `${id} is refused invalid-cursor; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  assert(ok(bad, 'good').violations.length === 1, 'and the cursor the check gave carries on');
  // Story #106: with one rule the check runs, no two rules can be named through the catalog, so the hold that the same
  // rules named in another order carry on with one cursor went with it.
});

test('BR10 [AC3]: complete is false on a page with a cursor, and true on the last page of a check that ran every rule', () => {
  const dir = tmp('check-by-rule-complete-');
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const rules = require(path.join(ROOT, 'src/operations/rules'));
    const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
    // Story graph-operations-first-slice #111: the rulebook is the graph's, so the reader loads firmware 1.0.0's first.
    const R = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
    const H = require(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'));
    (async () => {
      await R.ensure(async (cypher, params) => (params && /:graph-rule$/.test(String(params.handle)) ? H.rulebookRows(${JSON.stringify(S.TA)}) : []));
      // Story graph-operations-first-slice #101 (ADR 0101 Decisions 12 to 14): a rule on RETIRED never runs, so a check
      // whose book holds one is never complete. The path to true is shown over a book without it.
      const book = X.rulebook().filter((r) => r.status !== 'retired' && !X.RETIRED.includes(r.name));
      const keys = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
      const lowest = [...book].sort((a, b) => a.number - b.number)[0].name;
      const all = book.map((r) => ({
        name: r.name,
        scan: async (read, scope, page) => keys.filter((k) => !page || page.after === null || (page.inclusive ? k >= page.after : k > page.after)).slice(0, page ? page.limit : 2).map((node) => ({ node })),
        violations: async (items) => (r.name === lowest ? items.map((item) => ({ item, code: 'broken', message: 'x', node: { tapestryKey: item.node } })) : []),
      }));
      rules.loadRules = () => ({ rules: all, problems: [] });
      delete require.cache[require.resolve(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'))];
      const X2 = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
      const realBook = X2.rulebook;
      X2.rulebook = () => realBook().filter((r) => !X2.RETIRED.includes(r.name));
      const graph = require(path.join(ROOT, 'src/operations/graph'));
      graph.read = async () => [];
      const check = require(path.join(ROOT, 'src/operations/catalog/rules/check.js'));
      const pages = [await check.run({ scope: 'graph', limit: 1 })];
      while (pages[pages.length - 1].cursor && pages.length < 10) pages.push(await check.run({ scope: 'graph', limit: 1, cursor: pages[pages.length - 1].cursor }));
      process.stdout.write('RESULT:' + JSON.stringify(pages.map((p) => ({ n: p.violations.length, cursor: !!p.cursor, stopped: p.stopped, complete: p.complete, notRun: p.notRun.length, judged: p.judged, found: p.found }))));
    })();`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the child answered; got ${String(child.stderr).slice(-600)}`);
  // Stories #101 and #106: the book the child runs leaves out every rule on RETIRED.
  const n = rulebook.entries().filter((e) => !/^retired/.test(String(e.fields.status)) && !X().RETIRED.includes(e.name)).length;
  assert(out.length === 2 && show(out[0]) === show({ n: 1, cursor: true, stopped: 'page-full', complete: false, notRun: 0, judged: 1, found: 1 }), `the first page: every rule is to run, and it isn't complete yet; got ${show(out)}`);
  assert(show(out[1]) === show({ n: 1, cursor: false, stopped: null, complete: true, notRun: 0, judged: 2 * n, found: 2 }), `the last page: complete, with the totals; got ${show(out[1])}`);
});

test('BR11 [AC10]: the schema, the description and the catalog\'s row', async () => {
  const { r } = await seedRuns();
  const e = ok(r, 'list').operations.find((o) => o.group === 'rules' && o.name === 'check');
  const s = e.result.schema;
  assert(s.required.includes('stopped') && show(s.properties.stopped.enum) === show(['page-full', 'item-limit', 'time-limit', null]) && s.properties.stopped.nullable === true, `stopped is declared, required, with its three values and null; got ${show(s.properties.stopped)}`);
  const f = s.properties.violations.items;
  assert(f.required.includes('subject') && f.properties.subject && f.properties.subject.required.includes('kind') && f.properties.node.nullable === true, `a finding declares its subject, and that node may be null; got ${show([f.required, f.properties.subject, f.properties.node])}`);
  for (const w of ['`stopped`', 'so far', '20,000', '20 seconds', '`subject`', SETS]) assert(e.description.includes(w), `the description says ${w}; got ${show(e.description).slice(0, 200)}`);
  // Story graph-operations-first-slice #101 (ADR 0101 Decision 19): each names set-has-a-parent as retired.
  assert(e.description.split(/(?<=[.!?])\s+/).some((x) => x.includes(SETS) && x.includes('`retired`')), `the description names ${SETS} as retired; got ${show(e.description)}`);
  for (const field of ['judged', 'found', 'notJudged']) assert(/so far/.test(s.properties[field].description), `${field} says it counts so far; got ${show(s.properties[field].description)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `check` |')) || '';
  for (const w of ['`stopped`', '0053', SETS, '`retired`']) assert(row.includes(w), `the catalog's row names ${w}; got ${show(row).slice(0, 200)}`);
  const repair = ok(r, 'list').operations.find((o) => o.group === 'rules' && o.name === 'repair');
  assert(/<kind>=/.test(repair.inputs.violation.description), `rules repair says an id has two forms; got ${show(repair.inputs.violation.description)}`);
});

test('BR12 [Decision 8]: a rule finds a node by its key through TapestryNode, the label the key\'s index is on', () => {
  const dir = path.join(ROOT, 'src/operations/rules');
  const other = /\(\w*:(?!TapestryNode\b)[\w:|]+ \{tapestryKey:/g;
  const hits = [];
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js')).sort()) {
    for (const m of fs.readFileSync(path.join(dir, f), 'utf8').match(other) || []) hits.push(`${f}: ${m}`);
  }
  assert(hits.length === 0, `each lookup by key must match (x:TapestryNode {tapestryKey: …}) and test any other label in WHERE; got ${show(hits)}`);
});

test('BR13 [Decision 8]: a property that has a key and lacks the label TapestryNode is neither listed nor counted', async () => {
  const { pp, ppx: ctx } = await seedRuns();
  const door = ctx.x.hutDoor;
  const file = path.join(tmp('check-by-rule-nolabel-'), 'graph.json');
  const state = S.readState(pp);
  const node = state.nodes.find((n) => n.props && n.props.tapestryKey === door);
  assert(node && node.labels.includes('Property') && node.labels.includes('TapestryNode'), `the seed's door is a keyed property; got ${show(node)}`);
  node.labels = node.labels.filter((l) => l !== 'TapestryNode');
  G.writeState(file, state);
  // Story #106: rules check no longer runs rule 11, so its findings and counts come from the walk over its file, as
  // rules check made them before (X().walk, the walk check.js runs).
  const rule11 = RI().findRule(PARENT);
  const counted = async (f, scope) => {
    const reader = G.readerOver(S.readState(f));
    const out = await X().walk(async (c, q) => reader(c, q), scope, [rule11], { limit: 500, from: null, bounds: BIG });
    return { found: out.found, judged: out.judged, violations: out.page.map((x) => ({ subject: x.subject })) };
  };
  const scopes = { graph: GRAPH, hut: { kind: 'concept', key: ctx.c.hut, name: 'hut' } };
  for (const scope of ['graph', 'hut']) {
    const b = await counted(pp, scopes[scope]);
    const a = await counted(file, scopes[scope]);
    assert(b.violations.some((v) => v.subject.key === door), `${scope}: with the label, the door is found`);
    assert(!a.violations.some((v) => v.subject.key === door) && a.found === b.found - 1, `${scope}: without it, it isn't found; got ${show([a.found, b.found])}`);
    assert(a.judged === b.judged - 1, `${scope}: and it isn't counted as judged; got ${show([a.judged, b.judged])}`);
  }
  // The scan itself, over the graph, a concept and the node: none lists it.
  const rule = require(path.join(ROOT, 'src/operations/rules/property-has-one-parent.js'));
  const over = G.readerOver(state);
  const read = async (c, q) => over(c, q);
  const out = {};
  for (const [name, scope] of [['graph', { kind: 'graph' }], ['concept', { kind: 'concept', key: ctx.c.hut }], ['node', { kind: 'node', key: door }]]) {
    out[name] = (await rule.scan(read, scope)).some((it) => it.node === door);
    out[`${name}Paged`] = (await rule.scan(read, scope, { after: null, limit: 500 })).some((it) => it.node === door);
  }
  assert(show(out) === show({ graph: false, graphPaged: false, concept: false, conceptPaged: false, node: false, nodePaged: false }), `no scan lists it; got ${show(out)}`);
});

test('BR14 [Decision 3]: a concept\'s or a node\'s items are listed once for a rule in a call, and cut in memory', async () => {
  const rows = rowsOf(1, 23);
  for (const scope of [{ kind: 'concept', key: k(900), name: 'made up' }, { kind: 'node', key: k(900), name: 'made up' }]) {
    const one = made('aa-listed-once', rows);
    const all = await X().walk(null, scope, [one.rule], { limit: 500, from: null, bounds: { ...BIG, read: 5 } });
    assert(show(one.calls.scans) === show([null]), `${scope.kind}: one scan, with no page; got ${show(one.calls.scans)}`);
    assert(show(one.calls.judged) === show([5, 5, 5, 5, 3]), `${scope.kind}: judged five at a time; got ${show(one.calls.judged)}`);
    const graph = made('aa-listed-once', rows);
    const ref = await X().walk(null, GRAPH, [graph.rule], { limit: 500, from: null, bounds: { ...BIG, read: 5 } });
    assert(graph.calls.scans.length > 1 && graph.calls.scans.every((x) => x !== null), `the graph's scan keeps its pages; got ${show(graph.calls.scans)}`);
    assert(show(idsOf([all])) === show(idsOf([ref])) && all.judged === ref.judged && all.found === ref.found && show(all.notJudged) === show(ref.notJudged), `${scope.kind}: the same findings and counts as read by read`);
    // Paged, and stopped by the item limit: each call lists once more, and the pages add up.
    const paged = made('aa-listed-once', rows);
    const pages = [];
    let from = null;
    do { const r = await X().walk(null, scope, [paged.rule], { limit: 2, from, bounds: { ...BIG, read: 5, items: 10 } }); pages.push(r); from = r.next; } while (from && pages.length < 100);
    assert(show(idsOf(pages)) === show(idsOf([ref])) && last(pages).judged === ref.judged && last(pages).found === ref.found, `${scope.kind}: paged, it gives the same; got ${pages.length} pages`);
    assert(paged.calls.scans.length === pages.length && paged.calls.scans.every((x) => x === null), `${scope.kind}: one scan a call; got ${paged.calls.scans.length} scans in ${pages.length} calls`);
  }
  // A scan that names one subject twice is still the rule's error, wherever the two fall.
  const twice = made('aa-twice', rowsOf(1, 12));
  const real = twice.rule.scan;
  twice.rule.scan = async (...a) => { const items = await real(...a); return [...items, { node: k(3) }]; };
  let err = null;
  try { await X().walk(null, { kind: 'concept', key: k(900) }, [twice.rule], { limit: 500, from: null, bounds: { ...BIG, read: 5 } }); } catch (e) { err = e; }
  assert(err && /twice/.test(err.message), `a subject listed twice is refused; got ${err && err.message}`);
});

test('BR15 [Decision 4]: two findings of one subject with one id are the rule\'s error; a scan\'s read holds no empty key', async () => {
  const same = made('aa-same-id', [[k(1), 1]]);
  same.rule.violations = async (items) => items.flatMap((item) => [{ item, code: 'one', message: 'm' }, { item, code: 'one', message: 'm' }]);
  let err = null;
  try { await X().walk(null, GRAPH, [same.rule], { limit: 50, from: null, bounds: BIG }); } catch (e) { err = e; }
  assert(err && /one id|same id/.test(err.message), `two findings with one id are refused; got ${err && err.message}`);
  // The read's own condition leaves out a key that is empty, so a read is short only at the rule's end.
  const { pageClauses, pagedKeys } = RI();
  for (const page of [undefined, { after: null, limit: 5 }, { after: null, limit: 5, inclusive: true }]) {
    const c = pageClauses('n.tapestryKey', page);
    assert(/n\.tapestryKey > \$after/.test(c.where) && c.params.after === '', `from the start, the read asks for keys past the empty one; got ${show(c)}`);
  }
  assert(show(pagedKeys(['b', '', 'a'], { after: null, limit: 5 })) === show(['a', 'b']) && show(pagedKeys(['b', '', 'a'])) === show(['a', 'b']), 'and a list cut in memory drops it too');
  const src = fs.readFileSync(path.join(ROOT, 'src/operations/rules/property-has-one-parent.js'), 'utf8');
  assert(/typeof k === 'string' && k\)/.test(src), 'rule 11 drops an empty key, as rules 6 and 12 do');
});

test('BR16 [Decision 2]: rules repair finds a violation whose subject isn\'t one node; a whole rule is given every item', async () => {
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    require(path.join(ROOT, 'src/operations/rules')).loadRules();
    const modules = require.cache[require.resolve(path.join(ROOT, 'src/operations/rules'))].exports;
    const seen = { part: [], whole: [] };
    const types = ['IS_A_BAR', 'IS_A_FOO', 'IS:A+BAZ'];
    const part = {
      name: 'made-up-types', summary: 'made for the test', refuses: false, refusals: [],
      subjectOf: (item) => ({ kind: 'type', key: [item.type] }),
      scan: async () => types.map((type) => ({ type })),
      violations: async (items) => { seen.part.push(items.map((i) => i.type)); return items.filter((i) => i.type !== 'IS_A_BAR').map((item) => ({ item, code: 'type-not-allowed', message: item.type + ' is not allowed' })); },
    };
    // A whole rule compares its items: a type is found only when the scan lists more than one.
    const whole = { ...part, name: 'made-up-whole', whole: true, violations: async (items) => { seen.whole.push(items.length); return items.length > 1 ? items.map((item) => ({ item, code: 'one-of-many', message: item.type + ' is one of many' })) : []; } };
    modules.loadRules = () => ({ rules: [part, whole], problems: [] });
    delete require.cache[require.resolve(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'))];
    const X = require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
    const repair = require(path.join(ROOT, 'src/operations/catalog/rules/repair.js'));
    const ctx = { tx: { read: async () => [], run: async () => { throw new Error('nothing is written'); } } };
    const call = async (violation) => { try { const r = await repair.apply({ violation }, ctx); return { data: r.data, changes: r.changes.length }; } catch (e) { return { code: e.code || null, message: String(e.message).slice(0, 200) }; } };
    (async () => {
      const id = X.idOf(part, { item: { type: 'IS:A+BAZ' }, code: 'type-not-allowed' });
      const out = { id };
      out.found = await call(id);
      out.clean = await call(X.idOf(part, { item: { type: 'IS_A_BAR' }, code: 'type-not-allowed' }));
      out.changed = await call(id.slice(0, -12) + '000000000000');
      out.gone = await call(X.idOf(part, { item: { type: 'IS_A_QUX' }, code: 'type-not-allowed' }));
      const wid = X.idOf(whole, { item: { type: 'IS_A_FOO' }, code: 'one-of-many' });
      out.whole = await call(wid);
      out.wid = wid;
      out.seen = seen;
      process.stdout.write('RESULT:' + JSON.stringify(out));
    })().catch((e) => { process.stderr.write(String(e.stack)); process.exit(1); });`;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('check-by-rule-repair-')) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the child answered; got ${String(child.stderr).slice(-600)}`);
  assert(/^made-up-types:type=IS%3AA%2BBAZ:[0-9a-f]{12}$/.test(out.id), `the id has the second form; got ${out.id}`);
  assert(out.found.data && out.found.data.outcome === 'left' && out.found.data.left.length === 1 && out.found.data.left[0].id === out.id && out.found.changes === 0, `the violation is found by its subject and its id, and left, since it plans no fix; got ${show(out.found)}`);
  assert(out.clean.data && out.clean.data.outcome === 'nothing-to-repair' && out.gone.data && out.gone.data.outcome === 'nothing-to-repair', `a subject that breaks nothing, or that the scan no longer lists, has nothing to repair; got ${show([out.clean, out.gone])}`);
  assert(out.changed.code === 'changed-since-check', `the same subject under another digest has changed since the check; got ${show(out.changed)}`);
  assert(out.seen.part.every((types) => types.length <= 1), `a rule that isn't whole judges that subject's item alone; got ${show(out.seen.part)}`);
  assert(out.whole.data && out.whole.data.outcome === 'left' && out.whole.data.left[0].id === out.wid && out.seen.whole.every((n) => n === 3), `a whole rule is given every item, and the violation is found among its findings; got ${show([out.whole, out.seen.whole])}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
