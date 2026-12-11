'use strict';
/**
 * rules check and rules repair retire the five dropped rules — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0106-rules-check-retires-the-five-dropped-rules.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.test-plan.md
 *
 * Stack-free: the real catalog through the harness (test/helpers/graphOpsSuite.js, operationsHarness.js) over
 * test/helpers/graphFake.js, on three graphs: PARENTS, test/helpers/propertyParentsGraph.js's eleven properties that
 * break the old rule property-has-one-parent; WORDS, test/helpers/wordTypesGraph.js's seed, for the repair's answers
 * that must stay; and an empty graph for rules list-rules, on the Cypher engine. RF11 runs rules check-brain in a child
 * process over PARENTS, on test/helpers/cypherEngine.js, as test/operations/graph/slug-may-repeat.test.js SR16 does.
 *
 *   RF1  rules check runs one rule; a property under two parents is no violation in any scope
 *   RF2  notRun is eleven, by number: the five retired, four no-scan, two no-code; not complete
 *   RF3  the same eleven when the call names the one rule, none not-asked; every page the same
 *   RF4  each of the five named, alone or beside the one rule, is refused not-checkable in the retired words
 *   RF5  the pure part: RETIRED, coverageOf's order of reasons, rulesAsked, list-rules' listed
 *   RF6  rulesNamed is as it was, so the install's check runs its three rules                            [guard]
 *   RF7  rules repair refuses property-has-one-parent, by rule and by an old violation's id, reading nothing
 *   RF8  rules repair declares violation, rule and scope; firmwareOverride is refused unknown-input
 *   RF9  rules repair's answers for word-types-hold-concept-keys are as they were                          [guard]
 *   RF10 rules list-rules: retired for the five; checked and repaired for the one rule; the words as before
 *   RF11 rules check-brain says nothing of a property's second parent; R1 names a node in no concept
 *   RF12 one list of the five names, in _rules.js; SEED_RULES is the one other list
 *   RF13 the words of check, repair, NOT_RUN and the catalog's rows
 *   RF14 no help points to a mend that is gone: delete-concept, list-misfits, changes.js, the source, the catalog
 *   RF15 the property writes still refuse a tangled tree, and describe-concept still reports it          [guard]
 *
 * The review (engineering-team/reviews/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.md):
 *   RF7  finding 3: the repair by rule names a node as its scope, and no statement names that node
 *   RF13 findings 5, 6 and 11: the sentences the story wrote, the finding's descriptions, no task id in repair's words
 *   RF14 findings 1 and 6: check-brain's help counts the one rule; list-misfits names no retired rule as run
 *   RF16 finding 10: a rule the graph's rulebook calls retired by its status, not on the list, is run and answers
 *        retired false; list-rules' words tell the field from the status
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const PG = require('../../helpers/propertyParentsGraph');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');
const rulebook = require('../../helpers/rulebook');
const H = require('../../helpers/installedFirmwareGraph');
const PCG = require('../../helpers/protectedGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check and rules repair retire the five dropped rules');

const CHECK = '/api/tapestry/rules/check';
const REPAIR = '/api/tapestry/rules/repair';
const WORDS = 'word-types-hold-concept-keys';
const PARENT = 'property-has-one-parent';
/** The five, in the rulebook's order, with their numbers (ADR 0106 Context 1). */
const FIVE = Object.freeze([['field-mark-allowed', 3], ['concept-slug-unique', 4], ['class-thread-acyclic', 5], ['set-has-a-parent', 6], [PARENT, 11]]);
const NAMES = FIVE.map(([n]) => n);
const NO_SCAN = ['relationship-type-allowed', 'element-fits-schema', 'node-has-a-concept', 'enumerated-value-allowed'];
const NO_CODE = ['tapestry-key-unique', 'tapestry-link-names-a-node'];
const TASK_ID = /\b[A-Z]\d+\.\d+/;
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
const DECL = (n) => require(path.join(ROOT, `src/operations/catalog/rules/${n}.js`));
const sentences = (t) => String(t).split(/(?<=[.!?])\s+/);

const q = (params) => Object.entries(params).flatMap(([k, v]) => (Array.isArray(v) ? v : v === undefined ? [] : [v]).map((x) => `${k}=${encodeURIComponent(x)}`)).join('&');
const get = (id, params, caller = 'owner') => ({ id, method: 'GET', url: `${CHECK}?${q(params)}`, caller });
const post = (id, body, caller = 'owner') => ({ id, method: 'POST', url: REPAIR, caller, body });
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
const copyOf = (ctx, label, mutate = null) => {
  const s = S.readState(ctx.file);
  if (mutate) mutate(s, ctx);
  const file = path.join(tmp(label), 'graph.json');
  G.writeState(file, s);
  return file;
};

let parents = null;
const PARENTS = async () => { if (!parents) parents = await PG.preparePropertyParents('retired-rules'); return parents; };
let words = null;
const WORDS_SEED = async () => { if (!words) words = await W.seedWordTypes('retired-rules'); return words; };

/** The id rules check gave grok bot's project before this story, made from the rule's own file (as check-by-rule.test.js BR5 works one out). */
async function oldIdOf(ctx, state, key) {
  const rule = require(path.join(ROOT, 'src/operations/rules')).findRule(PARENT);
  const read = G.readerOver(state);
  const found = await rule.violations(await rule.scan(read, { kind: 'node', key }), read);
  assert(found.length === 1, `(the seed: the rule's file finds one violation of ${key}; got ${found.length})`);
  return X().idOf(rule, found[0]);
}

let MAIN = null;
/** One run over a copy of PARENTS: the checks, the refusals, the listing. */
async function mainRun() {
  if (MAIN) return MAIN;
  const ctx = await PARENTS();
  const file = copyOf(ctx, 'retired-rules-main-');
  const requests = [
    get('all', { scope: 'graph', limit: 200 }),
    get('grok', { scope: ctx.c.grokBot, limit: 200 }),
    get('grok-project', { scope: ctx.x.grokProject }),
    get('named', { scope: 'graph', rules: [WORDS], limit: 200 }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ];
  for (const name of NAMES) requests.push(get(`r-${name}`, { scope: 'graph', rules: [name] }), get(`rb-${name}`, { scope: 'graph', rules: [WORDS, name] }));
  MAIN = { ctx, file, r: P.runOn(file, requests) };
  return MAIN;
}

let PAGED = null;
/** A check over WORDS, a page of one at a time, with no rules named. */
async function paged() {
  if (PAGED) return PAGED;
  const ctx = await WORDS_SEED();
  const file = copyOf(ctx, 'retired-rules-paged-');
  const pages = [ok(P.runOn(file, [get('p', { scope: 'graph', limit: 1 })]), 'p')];
  while (pages[pages.length - 1].cursor && pages.length < 20) pages.push(ok(P.runOn(file, [get('p', { scope: 'graph', limit: 1, cursor: pages[pages.length - 1].cursor })]), 'p'));
  PAGED = pages;
  return PAGED;
}

const ELEVEN = () => {
  const book = rulebook.entries();
  return book.filter((e) => e.name !== WORDS).map((e) => ({ rule: e.name, number: e.number, why: NAMES.includes(e.name) ? 'retired' : NO_CODE.includes(e.name) ? 'no-code' : 'no-scan' }));
};

test('RF1 [AC1]: rules check runs one rule; a property under two parents is no violation, over the graph, a concept or the node', async () => {
  const { r } = await mainRun();
  const d = ok(r, 'all');
  assert(show(d.rules) === show([WORDS]), `rules is ${WORDS} alone; got ${show(d.rules)}`);
  for (const id of ['all', 'grok', 'grok-project']) {
    const x = ok(r, id);
    assert(!x.violations.some((v) => v.rule === PARENT), `${id}: no violation of ${PARENT}; got ${show(x.violations.map((v) => v.rule))}`);
    assert(show(x.rules) === show([WORDS]), `${id}: it ran ${WORDS} alone; got ${show(x.rules)}`);
  }
});

test('RF2 [AC2]: notRun is eleven, by number: the five retired, four no-scan, two no-code; complete is false', async () => {
  const d = ok((await mainRun()).r, 'all');
  assert(show(d.notRun) === show(ELEVEN()), `notRun; got ${show(d.notRun)}, wanted ${show(ELEVEN())}`);
  for (const [name, number] of FIVE) assert(show(d.notRun.find((x) => x.rule === name)) === show({ rule: name, number, why: 'retired' }), `${name} is retired, number ${number}`);
  assert(NO_SCAN.every((n) => why(d)[n] === 'no-scan') && NO_CODE.every((n) => why(d)[n] === 'no-code'), `the six others keep their reasons; got ${show(why(d))}`);
  assert(d.complete === false, 'complete is false');
});

test('RF3 [AC2]: naming the one rule gives the same eleven, none not-asked; every page of a paged check gives the same notRun', async () => {
  const { r } = await mainRun();
  const named = ok(r, 'named');
  assert(show(named.notRun) === show(ELEVEN()) && !named.notRun.some((x) => x.why === 'not-asked'), `the same eleven, none not-asked; got ${show(named.notRun)}`);
  const pages = await paged();
  assert(pages.length > 2 && typeof pages[0].cursor === 'string', `the check over WORDS takes more than one page, so the path under test ran; got ${pages.length}`);
  for (const p of pages) assert(show(p.notRun) === show(ELEVEN()) && p.complete === false, `every page has the eleven and isn't complete; got ${show(p.notRun)}`);
});

test('RF4 [AC3]: each of the five named, alone or beside the one rule, is refused not-checkable in the retired words', async () => {
  const { r } = await mainRun();
  for (const name of NAMES) {
    for (const id of [`r-${name}`, `rb-${name}`]) {
      const b = refused(r, id, 409, 'not-checkable');
      assert(b.input === 'rules', `${id}: input rules; got ${show(b)}`);
      assert(b.error.includes(name) && /dropped/.test(b.error) && /rules check-brain/.test(b.error), `${id}: it names the rule, says the firmware's rules dropped it, names rules check-brain; got ${show(b.error)}`);
      assert(b.error.includes(`Today a check runs ${WORDS}.`), `${id}: it says a check runs the one rule; got ${show(b.error)}`);
      assert(!/declares no scan/.test(b.error) && !TASK_ID.test(b.error), `${id}: not the no-scan words, and no task id; got ${show(b.error)}`);
    }
  }
});

test('RF5 [AC7]: RETIRED is the five, in the rulebook\'s order; coverageOf asks not-loaded and no-code first; rulesAsked is one rule; listed answers retired', () => {
  const x = X();
  assert(Array.isArray(x.RETIRED) && Object.isFrozen(x.RETIRED) && show(x.RETIRED) === show(NAMES), `RETIRED is frozen and the five in order; got ${show(x.RETIRED)}`);
  const { loadRules } = require(path.join(ROOT, 'src/operations/rules'));
  const L = loadRules();
  // The rulebook the harness gives a graph that holds none (story #111): firmware 1.0.0's twelve.
  const book = H.RULES.map(({ number, name, status }) => ({ number, name, status }));
  const real = Object.fromEntries(x.coverageOf({ ran: [], book, loaded: L.rules, problems: [] }).notRun.map((n) => [n.rule, n.why]));
  for (const name of NAMES) assert(real[name] === 'retired', `with the real book and rules and nothing run, ${name} is retired, whatever its scan; got ${show(real)}`);
  const failed = Object.fromEntries(x.coverageOf({ ran: [], book, loaded: L.rules, problems: [{ file: `/x/${PARENT}.js` }] }).notRun.map((n) => [n.rule, n.why]));
  assert(failed[PARENT] === 'not-loaded', `a retired rule whose file failed to load is not-loaded; got ${show(failed[PARENT])}`);
  const noCode = Object.fromEntries(x.coverageOf({ ran: [], book, loaded: L.rules.filter((r) => r.name !== 'class-thread-acyclic'), problems: [] }).notRun.map((n) => [n.rule, n.why]));
  assert(noCode['class-thread-acyclic'] === 'no-code', `a retired rule the code lacks is no-code; got ${show(noCode['class-thread-acyclic'])}`);
  assert(show(x.rulesAsked().map((r) => r.name)) === show([WORDS]), `rulesAsked() is the one rule; got ${show(x.rulesAsked().map((r) => r.name))}`);
  const { listed } = DECL('list-rules');
  const rows = Object.fromEntries(listed({ book: H.RULES.map((r) => ({ ...r, json: H.ruleJson(r) })), loaded: L.rules, retired: [WORDS] }).map((row) => [row.name, row]));
  assert(rows[WORDS].retired === true && rows[WORDS].checked === false && rows[WORDS].repaired === false, `listed with [${WORDS}] as the list: it is retired, not checked, not repaired; got ${show(rows[WORDS])}`);
  for (const name of NAMES) assert(rows[name].retired === false, `and ${name}, not on that list, isn't retired; got ${show(rows[name])}`);
});

test('RF6 [AC8] (guard): rulesNamed is as it was, so the install\'s check runs its three rules', () => {
  const x = X();
  const names = (rs) => rs.map((r) => r.name);
  const { SEED_RULES } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
  assert(show(SEED_RULES) === show(['set-has-a-parent', PARENT, WORDS]), `SEED_RULES is as it was; got ${show(SEED_RULES)}`);
  const seeded = x.rulesNamed([...SEED_RULES]);
  assert(show(names(seeded)) === show([...SEED_RULES]) && seeded.every((r) => typeof r.scan === 'function'), `rulesNamed(SEED_RULES) answers the three, in that order, each with its scan; got ${show(names(seeded))}`);
  assert(show(names(x.rulesNamed()).sort()) === show(['set-has-a-parent', PARENT, WORDS].sort()), `rulesNamed() names the three rules with a scan; got ${show(names(x.rulesNamed()))}`);
  let e = null;
  try { x.rulesNamed(['class-thread-acyclic']); } catch (err) { e = err; }
  assert(e && e.code === 'not-checkable' && /declares no scan/.test(e.message), `rulesNamed refuses a rule with no scan in the no-scan words; got ${show(e && [e.code, e.message])}`);
});

test('RF7 [AC4]: rules repair refuses property-has-one-parent, by rule and scope and by an old violation\'s id, reading nothing and changing nothing', async () => {
  const ctx = await PARENTS();
  const file = copyOf(ctx, 'retired-rules-repair-');
  const before = S.readState(file);
  const oldId = await oldIdOf(ctx, before, ctx.x.grokProject);
  // Review finding 3: the scope is a node, which scopeOf would read, so a read before the refusal shows in the log.
  const scope = ctx.x.grokProject;
  const r = P.runOn(file, [post('by-rule', { rule: PARENT, scope }), post('by-violation', { violation: oldId })], [], true);
  const after = S.readState(file);
  for (const [id, input] of [['by-rule', 'rule'], ['by-violation', 'violation']]) {
    const b = refused(r, id, 409, 'not-checkable');
    assert(b.input === input && b.error.includes(PARENT) && /rules check-brain/.test(b.error), `${id}: names ${input}, the rule and rules check-brain; got ${show(b)}`);
  }
  const logged = after.log.slice(before.log.length);
  const reads = logged.filter((l) => /IS_A_PROPERTY_OF/.test(String(l.query || '')));
  assert(reads.length === 0, `nothing of the rule's was read; got ${show(reads)}`);
  const naming = logged.filter((l) => show(l).includes(scope));
  assert(naming.length === 0, `no statement names the scope's node, so neither the scope nor the violation's node was read; got ${show(naming)}`);
  assert(JSON.stringify(after.nodes) === JSON.stringify(before.nodes) && JSON.stringify(after.rels) === JSON.stringify(before.rels), 'the graph is as it was, and nothing was recorded');
  assert(Array.isArray(r.spy) && r.spy.length === 0, `nothing signed; the spy saw ${show(r.spy)}`);
});

test('RF8 [AC5]: rules repair declares violation, rule and scope; firmwareOverride is refused unknown-input', async () => {
  const { r } = await mainRun();
  const e = ok(r, 'list').operations.find((o) => o.group === 'rules' && o.name === 'repair');
  assert(e, 'rules repair is listed');
  // Every write through the path takes ruling too (ADR graph-operations-first-slice/0100 Decision 2).
  assert(show(Object.keys(PCG.ownInputs(e.inputs)).sort()) === show(['rule', 'scope', 'violation']), `inputs violation, rule and scope; got ${show(Object.keys(e.inputs || {}))}`);
  assert(!(e.refusals || []).some((x) => x.code === 'firmware-concept'), `firmware-concept isn't among its refusals; got ${show((e.refusals || []).map((x) => x.code))}`);
  assert(show(e.repeatKey) === show(['violation', 'rule', 'scope']), `repeatKey; got ${show(e.repeatKey)}`);
  const fixed = e.result.schema.properties.fixed.items.properties;
  for (const f of ['removed', 'firmwareOverride', 'letters']) assert(!(f in fixed), `a fix declares no ${f}; got ${show(Object.keys(fixed))}`);
  const w = await WORDS_SEED();
  const file = copyOf(w, 'retired-rules-override-');
  const before = S.readState(file);
  const x = P.runOn(file, [post('override', { rule: WORDS, scope: w.k.hound, firmwareOverride: true })]);
  const b = refused(x, 'override', 400, 'unknown-input');
  assert(b.input === 'firmwareOverride', `it names firmwareOverride; got ${show(b)}`);
  assert(JSON.stringify(S.readState(file).nodes) === JSON.stringify(before.nodes), 'nothing changed');
});

// ── RF9: what rules repair answers for word-types-hold-concept-keys, taken on the tests commit, with each key named ──
const RF9_SNAPSHOT = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/retired-rules-words-repair.json'), 'utf8'));
/** Its parts in an order that doesn't hang on the seed's random keys. */
const byText = (a, b) => (show(a) < show(b) ? -1 : show(a) > show(b) ? 1 : 0);
/** A repair's answer over WORDS, each key given as its name in the seed and each id as `<node>:<key>`, the change entry's id and time left out. */
function normalized(ctx, ids, d) {
  const name = (key) => W.nameIn(ctx.k, key);
  const keysNamed = (text) => Object.entries(ctx.k).reduce((t, [n, key]) => t.split(key).join(`<${n}>`), String(text));
  const fix = (x) => ({ fields: Object.keys(x).sort(), id: ids.get(x.id) || 'unknown', node: name(x.node && x.node.tapestryKey), concept: name(x.concept), key: x.key, wordTypes: x.wordTypes, letterOutOfDate: x.letterOutOfDate, cacheOutOfDate: x.cacheOutOfDate });
  return {
    outcome: d.outcome,
    fixed: d.fixed.map(fix).sort(byText),
    left: d.left.map((x) => ({ id: ids.get(x.id) || 'unknown', node: name(x.node && x.node.tapestryKey), why: keysNamed(x.why), wayOn: keysNamed(x.wayOn) })).sort(byText),
    remaining: d.remaining,
    note: d.note === undefined ? null : d.note,
    change: d.change ? { operation: d.change.operation, by: d.change.by.role, changes: d.change.changes.map((c) => ({ ...c, node: name(c.node) })).sort(byText) } : null,
  };
}
async function wordsRepairs() {
  const ctx = await WORDS_SEED();
  const a = copyOf(ctx, 'retired-rules-words-a-');
  const checked = ok(P.runOn(a, [get('c', { scope: 'graph', rules: [WORDS], limit: 200 })]), 'c').violations;
  const ids = new Map(checked.map((v) => [v.id, `${W.nameIn(ctx.k, v.node.tapestryKey)}:${v.key}`]));
  const walkerHound = checked.find((v) => v.node.tapestryKey === ctx.k.walker && v.key === 'hound').id;
  const byScope = ok(P.runOn(a, [post('scope', { rule: WORDS, scope: ctx.k.hound })]), 'scope');
  const b = copyOf(ctx, 'retired-rules-words-b-');
  const byOne = ok(P.runOn(b, [post('one', { violation: walkerHound })]), 'one');
  const c = copyOf(ctx, 'retired-rules-words-c-');
  const firmware = ok(P.runOn(c, [post('fw', { rule: WORDS, scope: ctx.k.cngHeader })]), 'fw');
  return { scope: normalized(ctx, ids, byScope), one: normalized(ctx, ids, byOne), firmware: normalized(ctx, ids, firmware) };
}

test('RF9 [AC5] (guard): rules repair over WORDS by scope, by one violation and over firmware\'s node answers as it did', async () => {
  const got = await wordsRepairs();
  for (const k of ['scope', 'one', 'firmware']) assert(show(got[k]) === show(RF9_SNAPSHOT[k]), `${k}: as on the tests commit; got ${show(got[k])}, wanted ${show(RF9_SNAPSHOT[k])}`);
});

test('RF10 [AC6]: rules list-rules: retired for the five; checked and repaired for the one rule; the words and refusals as the files give them', () => {
  const dir = tmp('retired-rules-list-');
  const file = path.join(dir, 'graph.json');
  G.writeState(file, G.emptyState());
  const r = S.answered(S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [{ id: 'list-rules', method: 'GET', url: '/api/tapestry/rules/list-rules', caller: 'owner' }, { id: 'ops', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' }] }] }, { dir }));
  const d = ok(r, 'list-rules');
  const rows = Object.fromEntries(d.rules.map((x) => [x.name, x]));
  for (const row of d.rules) assert(typeof row.retired === 'boolean' && row.retired === NAMES.includes(row.name), `${row.name}: retired is ${NAMES.includes(row.name)}; got ${show(row.retired)}`);
  assert(show(d.rules.filter((x) => x.checked).map((x) => x.name)) === show([WORDS]), `checked for ${WORDS} alone; got ${show(d.rules.filter((x) => x.checked).map((x) => x.name))}`);
  assert(show(d.rules.filter((x) => x.repaired).map((x) => x.name)) === show([WORDS]), `repaired for ${WORDS} alone; got ${show(d.rules.filter((x) => x.repaired).map((x) => x.name))}`);
  const code = new Map(require(path.join(ROOT, 'src/operations/rules')).loadRules().rules.map((x) => [x.name, x]));
  // The rulebook is the graph's (story #111); over a graph that holds none, the harness gives firmware 1.0.0's twelve.
  const book = Object.fromEntries(H.rulebookRows().map((x) => [x.name, JSON.parse(x.json).graphRule]));
  for (const name of NAMES) {
    const row = rows[name];
    const rule = code.get(name);
    assert(row.refuses === rule.refuses && show(row.refusals) === show(rule.refusals.map(({ code: c, status, when }) => ({ code: c, status, when }))), `${name}: refuses and refusals are its file's; got ${show([row.refuses, row.refusals])}`);
    assert(row.status === book[name].status && row.enforcedBy === book[name].enforcedBy, `${name}: status and enforcedBy are the rulebook's; got ${show([row.status, row.enforcedBy])}`);
  }
  const e = ok(r, 'ops').operations.find((o) => o.group === 'rules' && o.name === 'list-rules');
  const item = e.result.schema.properties.rules.items;
  assert(item.required.includes('retired') && item.properties.retired && item.properties.retired.type === 'boolean', `the schema declares retired, a boolean, required; got ${show(item.properties.retired)}`);
});

test('RF11 [AC14]: rules check-brain says nothing of a property\'s second parent; R1 names a node in no concept with a property link', async () => {
  const ctx = await PARENTS();
  const state = S.readState(ctx.file);
  // The same graph with each of the eleven's IS_A_PROPERTY_OF links cut to its first: the shapes P3 to P6 and P8 mended.
  const one = JSON.parse(JSON.stringify(state));
  const eid = new Map(one.nodes.map((n) => [n.props.tapestryKey, n.eid]));
  for (const key of ctx.FINDINGS) {
    const out = one.rels.filter((rel) => rel.from === eid.get(key) && rel.type === PG.MEMBER);
    for (const rel of out.slice(1)) one.rels.splice(one.rels.indexOf(rel), 1);
  }
  // P9: a node that is an instance of no concept, with an IS_A_PROPERTY_OF link to grok bot's schema node.
  const stray = JSON.parse(JSON.stringify(state));
  const b = P.over(stray);
  const n = b.lettered({ uuid: `39999:${TA}:stray-field`, labels: ['ListItem', 'Property'], name: 'stray field', tags: [['d', 'stray-field'], ['name', 'stray field']] });
  b.link(n, PG.MEMBER, b.byKey(ctx.schema.grokBot));
  const strayKey = n.props.tapestryKey;
  const dir = tmp('retired-rules-brain-');
  for (const [name, s] of [['two', state], ['one', one], ['stray', stray]]) G.writeState(path.join(dir, `${name}.json`), s);
  const script = path.join(dir, 'brain.js');
  fs.writeFileSync(script, `
'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const E = require(ROOT + '/test/helpers/cypherEngine.js');
const OPS = require(ROOT + '/src/operations');
const graph = require(ROOT + '/src/operations/graph.js');
const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
async function all(state) {
  graph.read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : E.run(state, q, p || {}, { write: false }).rows);
  const o = OPS.findOperation('rules', 'check-brain');
  const found = [];
  let cursor = null;
  let last = null;
  for (let n = 0; n < 50; n++) {
    const out = await OPS.callOperation(o, { scope: 'graph', limit: '200', ...(cursor ? { cursor } : {}) }, { via: 'http', caller: { role: 'admin', pubkey: null } }, { source: 'query' });
    if (out.status !== 200) return { status: out.status, body: out.body };
    last = out.body.data;
    found.push(...last.violations.map((v) => ({ rule: v.rule, code: v.code, subject: v.subject && v.subject.key })));
    cursor = last.cursor;
    if (!cursor) break;
  }
  return { status: 200, rules: last.rules, found };
}
(async () => {
  const out = {};
  for (const which of ['two', 'one', 'stray']) out[which] = await all(JSON.parse(fs.readFileSync(${JSON.stringify(dir)} + '/' + which + '.json', 'utf8')));
  process.stdout.write('RESULT:' + JSON.stringify(out));
})().catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })));
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), maxBuffer: 64 * 1024 * 1024, timeout: 300000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.crashed, `the child ran; got ${out.crashed}`);
  for (const k of ['two', 'one', 'stray']) assert(out[k].status === 200, `${k}: check-brain answers 200; got ${show(out[k]).slice(0, 400)}`);
  // The rules that ran on this seed (ADR 0106's oracle; R10 and R11 aren't built).
  assert(['r1', 'r2', 'r3', 'r5', 'r6', 'r8', 'r9'].every((x) => out.two.rules.includes(x)), `R1 to R3, R5, R6, R8 and R9 ran over PARENTS; got ${show(out.two.rules)}`);
  const eleven = new Set(ctx.FINDINGS);
  const about = (o) => o.found.filter((f) => eleven.has(f.subject)).map((f) => [f.rule, f.code, f.subject].join('|')).sort();
  assert(show(about(out.two)) === show(about(out.one)), `what check-brain finds on the eleven is the same with their second parents and without them; got ${show(about(out.two))} and ${show(about(out.one))}`);
  assert(out.two.found.every((f) => !/parent/i.test(String(f.code))), `no finding over PARENTS is about a parent; got ${show([...new Set(out.two.found.map((f) => f.code))])}`);
  assert(out.stray.found.some((f) => f.rule === 'r1' && f.subject === strayKey), `R1 names the node in no concept (P9); got ${show(out.stray.found.filter((f) => f.subject === strayKey))}`);
});

test('RF12 [AC7]: one list: outside src/operations/rules/, no file under src/operations/ but _rules.js holds an array of two or more of the five, SEED_RULES aside', () => {
  const base = path.join(ROOT, 'src/operations');
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (p !== path.join(base, 'rules')) walk(p); } else if (e.name.endsWith('.js')) files.push(p);
    }
  };
  walk(base);
  const quoted = (name) => new RegExp(`(['"\`])${name}\\1`);
  const lists = (file) => {
    const src = S.stripComments(fs.readFileSync(file, 'utf8'));
    return (src.match(/\[[^[\]]*\]/g) || []).filter((a) => NAMES.filter((n) => quoted(n).test(a)).length >= 2);
  };
  const rulesFile = path.join(base, 'catalog/rules/_rules.js');
  assert(lists(rulesFile).length === 1 && NAMES.every((n) => quoted(n).test(lists(rulesFile)[0])), `_rules.js holds the one list of the five; got ${show(lists(rulesFile))}`);
  const seed = path.join(base, 'catalog/lifecycle/_seed.js');
  const others = files.filter((f) => f !== rulesFile).map((f) => [path.relative(ROOT, f), lists(f)]).filter(([f, l]) => l.length && !(f === path.relative(ROOT, seed) && l.every((a) => /set-has-a-parent/.test(a) && quoted(WORDS).test(a))));
  assert(others.length === 0, `no other file holds a list of them; got ${show(others)}`);
});

test('RF13 [AC9]: the words: check counts one run and eleven not, names the five retired in one sentence; repair names one rule; the catalog\'s rows say the same', () => {
  const x = X();
  const check = DECL('check');
  const s = sentences(check.description).find((t) => t.includes('`retired`') && NAMES.every((n) => t.includes(n)));
  assert(s, `one sentence of check's description holds \`retired\` and the five names; got ${show(check.description)}`);
  assert(/\bruns one\b/.test(check.description) && /\beleven\b/.test(check.description), `it counts one rule run and eleven not; got ${show(check.description)}`);
  assert(/`rules check-brain`/.test(check.description), 'it names rules check-brain');
  assert(!check.description.includes("a concept's primary property, its property tree") && !/no operation/i.test(check.description), `it no longer describes rule 11's scope, and doesn't say no operation enforces a retired rule; got ${show(check.description)}`);
  assert(/\beleven\b/.test(check.result.schema.properties.complete.description), `complete's description counts eleven; got ${show(check.result.schema.properties.complete.description)}`);
  const repair = DECL('repair');
  assert(repair.description.includes(WORDS) && !repair.description.includes('firmwareOverride') && !repair.description.includes('IS_A_PROPERTY_OF'), `repair's description names ${WORDS} and neither firmwareOverride nor IS_A_PROPERTY_OF; got ${show(repair.description)}`);
  assert(/whether or not/.test(x.NOT_RUN.properties.why.description), `NOT_RUN's retired says whether or not its file has a scan; got ${show(x.NOT_RUN.properties.why.description)}`);
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const row = (n) => catalog.find((l) => l.startsWith(`| \`${n}\` |`) && /rules\//.test(l)) || '';
  assert(NAMES.every((n) => row('check').includes(n)) && /`retired`/.test(row('check')) && /0106/.test(row('check')), `the check row names the five as \`retired\`, and ADR 0106; got ${show(row('check'))}`);
  assert(row('repair').includes(PARENT) && /retired/.test(row('repair')) && /not-checkable/.test(row('repair')) && !/firmwareOverride/.test(row('repair')) && /0106/.test(row('repair')), `the repair row names ${PARENT} as retired and refused, and no firmwareOverride; got ${show(row('repair'))}`);
  assert(/`retired`/.test(row('list-rules')) && /0106/.test(row('list-rules')), `the list-rules row names \`retired\`; got ${show(row('list-rules'))}`);
  for (const t of [check.description, repair.description, x.NOT_RUN.properties.why.description, row('check'), row('repair'), row('list-rules')]) assert(!TASK_ID.test(t), `no task id in ${show(String(t).slice(0, 160))}`);
  // Review finding 6: the sentences the story wrote, each held.
  assert(/`not-checkable`/.test(repair.description) && /\bretired\b/.test(repair.description) && /`rules check-brain`/.test(repair.description), `repair's description says a retired rule is refused not-checkable and names rules check-brain; got ${show(repair.description)}`);
  const list = DECL('list-rules');
  assert(/`retired`/.test(list.description) && /may no longer run it/.test(list.description) && !/no operation/i.test(list.description), `list-rules' description says what \`retired\` is, that an operation named as a guard may no longer run it, and not that no operation does; got ${show(list.description)}`);
  assert(/`graph describe-concept`/.test(check.description) && sentences(check.description).some((t) => /`rules check-brain`/.test(t) && /\bfifteen\b/.test(t)), `check's description names graph describe-concept, and rules check-brain for the fifteen; got ${show(check.description)}`);
  const finding = x.FINDING.properties;
  for (const [f, d] of Object.entries(finding)) assert(!show(d).includes(PARENT) && !/more-than-one-parent/.test(show(d)), `FINDING's ${f} doesn't speak of ${PARENT}; got ${show(d)}`);
  // Review finding 5: no word of rule 11's parents where the one rule left has none.
  assert(!/parents/.test(x.CHANGED_SINCE_CHECK.when) && /key/.test(x.CHANGED_SINCE_CHECK.when), `changed-since-check's when speaks of the key the node lacks, not its parents; got ${show(x.CHANGED_SINCE_CHECK.when)}`);
  assert(!/node's parents/.test(check.description), `check's description doesn't say an id changes with the node's parents; got ${show(check.description)}`);
  assert(finding.concepts.description.includes(WORDS) && !/whose trees hold it/.test(finding.concepts.description), `FINDING's concepts says what it holds for ${WORDS}; got ${show(finding.concepts.description)}`);
  assert(/false/.test(finding.primary.description), `FINDING's primary says it is false on what runs today; got ${show(finding.primary.description)}`);
  // Review finding 11: no task id in any string of repair.js: its descriptions, its refusals and its note.
  const strings = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/rules/repair.js'), 'utf8').match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || [];
  const ids = strings.filter((t) => TASK_ID.test(t));
  assert(ids.length === 0, `no string of repair.js names a task id; got ${show(ids)}`);
});

test('RF14 [AC10]: no help points to a mend that is gone: delete-concept names describe-concept; list-misfits and changes.js; the source and the catalog', async () => {
  const ctx = await PARENTS();
  const file = copyOf(ctx, 'retired-rules-delete-');
  // delete-concept's reads run on the Cypher engine, as test/operations/graph/delete-concept.test.js runs them.
  const r = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [{ id: 'delete', method: 'POST', url: '/api/tapestry/graph/delete-concept', caller: 'owner', body: { concept: ctx.made.teaHouse.conceptHeader } }] }] }, { dir: path.dirname(file) }));
  const b = refused(r, 'delete', 409, 'shared-part');
  assert(/graph describe-concept/.test(b.error) && !/rules check/.test(b.error) && !/rules repair/.test(b.error), `delete-concept's refusal for a shared property names graph describe-concept, and neither rules check nor rules repair; got ${show(b.error)}`);
  const misfits = require(path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js')).description;
  assert(!/rules that have a scan/.test(misfits) && misfits.includes(WORDS), `list-misfits names the one rule rules check runs; got ${show(misfits)}`);
  // Review finding 6: no retired rule named as one the check runs.
  assert(!NAMES.some((n) => misfits.includes(n)), `list-misfits names none of the five; got ${show(misfits)}`);
  // Review finding 1: rules check-brain's help says what rules check runs now.
  const brain = DECL('check-brain').description;
  assert(!/runs the three rules of the old rulebook/.test(brain) && !/rules that have a scan/.test(brain) && !/runs the old rulebook, as before/.test(brain), `check-brain's help no longer counts three rules, or says rules check runs the old rulebook as before; got ${show(brain)}`);
  assert(sentences(brain).some((t) => /`rules check`/.test(t) && t.includes(WORDS) && /\bone\b/.test(t)), `check-brain's help says rules check runs ${WORDS}, the one rule of the old rulebook it still runs; got ${show(brain)}`);
  const { CHANGE_ENTRY } = require(path.join(ROOT, 'src/operations/changes.js'));
  const ruleText = show(CHANGE_ENTRY).match(/"rule":\{[^}]*\}/);
  assert(ruleText && ruleText[0].includes(WORDS) && !ruleText[0].includes(PARENT), `changes.js's rule names ${WORDS} as a repair's rule; got ${show(ruleText && ruleText[0])}`);
  const hits = [];
  // The words of a source file: its strings, and its comments, each read alone, so code between them makes no sentence.
  const proseOf = (src) => [
    ...(src.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || []),
    ...(src.match(/\/\*[\s\S]*?\*\//g) || []).map((c) => c.replace(/^\s*\*\s?/gm, ' ')),
    ...(src.match(/\/\/[^\n]*/g) || []),
  ];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) for (const t of proseOf(fs.readFileSync(p, 'utf8')).flatMap(sentences)) if (t.includes('rules repair') && /\blinks?\b/.test(t) && /propert/i.test(t)) hits.push([path.relative(ROOT, p), t.slice(0, 200)]);
    }
  };
  walk(path.join(ROOT, 'src/operations/catalog'));
  for (const line of fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n')) {
    for (const t of sentences(line)) if (/rules repair|`repair`/.test(t) && /\blinks?\b/.test(t) && /propert/i.test(t) && /take|took|remov/.test(t)) hits.push(['catalog', t.slice(0, 200)]);
  }
  assert(hits.length === 0, `no help says rules repair takes a property's link off; got ${show(hits)}`);
});

test('RF15 [AC12] (guard): a property write is refused tangled-tree on grok bot, and describe-concept reports it, as before', async () => {
  const ctx = await PARENTS();
  const file = copyOf(ctx, 'retired-rules-tangled-');
  const r = P.runOn(file, [
    { id: 'upd', method: 'POST', url: P.ROUTE.update, caller: 'owner', body: { property: ctx.x.grokProject, description: 'The project the bot belongs to' } },
    { id: 'desc', method: 'GET', url: `/api/tapestry/graph/describe-concept?concept=${ctx.c.grokBot}`, caller: 'owner' },
  ]);
  const b = refused(r, 'upd', 409, 'tangled-tree');
  assert(b.error === `grok bot (39998:${TA}:grok-bot)'s property tree isn't a tree: "project" (39999:${TA}:project-d0a7e94d) it hangs under 2 nodes, where a property hangs under one. Nothing changed.` && b.input === 'concept',
    `update-property's refusal is as it was; got ${show(b)}`);
  const d = ok(r, 'desc');
  const tangled = d.problems.filter((p) => p.code === 'tangled-tree');
  assert(show(tangled) === show([{ code: 'tangled-tree', message: `grok bot (39998:${TA}:grok-bot)'s property tree isn't a tree: "project" (39999:${TA}:project-d0a7e94d): it hangs under 2 nodes, where a property hangs under one. It is left out of properties, with what hangs under it.` }]),
    `describe-concept reports the tangled tree, naming project, as it did; got ${show(tangled)}`);
});

test('RF16 [AC6; review finding 10]: a rule the graph\'s rulebook calls retired by its status, not on the list, is run and answers retired false; the words tell the two apart', () => {
  // No rule of the rulebook has the status today; the graph's rulebook gives word-types-hold-concept-keys that status.
  const state = G.emptyState();
  H.seedRulebook(state, { change: { [WORDS]: { graphRule: { status: 'retired' } } } });
  const dir = tmp('retired-rules-status-');
  const file = path.join(dir, 'graph.json');
  G.writeState(file, state);
  const r = S.answered(S.runHarness({ rulebook: 'graph', scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: [{ id: 'list-rules', method: 'GET', url: '/api/tapestry/rules/list-rules', caller: 'owner' }, get('check', { scope: 'graph', limit: 200 })] }] }, { dir }));
  const rows = Object.fromEntries(ok(r, 'list-rules').rules.map((x) => [x.name, x]));
  assert(rows[WORDS].status === 'retired' && rows[WORDS].retired === false && rows[WORDS].checked === true && rows[WORDS].repaired === true, `${WORDS}: status retired, as the graph's rulebook says, and retired false, checked and repaired; got ${show(rows[WORDS])}`);
  for (const name of NAMES) assert(rows[name].status === 'enforced' && rows[name].retired === true, `${name}: status enforced, retired true; got ${show([rows[name].status, rows[name].retired])}`);
  const c = ok(r, 'check');
  assert(show(c.rules) === show([WORDS]) && !c.notRun.some((x) => x.rule === WORDS), `rules check runs it; got ${show([c.rules, c.notRun.filter((x) => x.rule === WORDS)])}`);
  const list = DECL('list-rules');
  const field = list.result.schema.properties.rules.items.properties.retired.description;
  assert(/dropped from the firmware's rules/.test(field) && /no longer checked here/.test(field) && /`status`/.test(field), `the field's description says it means dropped from the firmware's rules and no longer checked here, and that it isn't \`status\`; got ${show(field)}`);
  assert(/whose `status` is retired/.test(list.description) && sentences(list.description).some((t) => /`retired`/.test(t) && /`status`/.test(t)), `the description says rules whose \`status\` is retired are listed, and tells \`retired\` from \`status\`; got ${show(list.description)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
