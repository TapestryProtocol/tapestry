'use strict';
/**
 * The rules group reads the rulebook from the graph: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0111-rules-read-the-rulebook-from-the-graph.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.test-plan.md
 *
 * Stack-free. The reader is src/lib/installedFirmware.js, the files module src/api/normalize/firmware.js, X
 * src/operations/catalog/rules/_rules.js. Each check of the reader runs in a child of its own, so the reader, X and
 * the assistant's key are required fresh, with TA_PUBKEY set to graphOpsSuite.js's TA and the LMDB in the child's own
 * folder; its read runs test/helpers/cypherEngine.js over a state built with test/helpers/installedFirmwareGraph.js and
 * records each statement and its parameters. The operations run through the harness on the Cypher engine.
 *
 *   RB1  before any load: graphRules() and problems() are []
 *   RB2  one load runs four statements, the third F3 over the graph-rule concept (F4, story 110's); graphRules() answers the twelve
 *   RB3  graphRules()' answer can't change the next one
 *   RB9  no assistant key: no statement and no rule; an empty graph: four statements and no rule
 *   RB4  with no list, the assistant's elements count, under a set too; another author's don't
 *   RB5  with a list, the list decides, whoever signed
 *   RB6  an element under another concept isn't one
 *   RB7  JSON that can't be read: by the node's name, unreadable-rule; through the store; no name, left out
 *   RB8  two with one name: the lower address, duplicate-rule; RB8a graphRule.name before the node's name
 *   RB10 rulebook() answers the reader's rules, no copy kept
 *   RB11 _rules.js holds no folder reader
 *   RB12 _seed.js's leftOutOf over rulebook() with no load and no folder
 *   RB13 rules check takes notRun's numbers from the graph; RB14 the graph's numbers and own rules; RB15 no rulebook
 *   RB16 rules list-rules answers the graph's words and makes no read of its own; RB17 with no load
 *   RB18 list-rules and RB19 check answer with the firmware folder empty as with firmware/active; RB20 neither the files
 *        module nor element-sync is loaded; RB21 a finding of word-types-hold-concept-keys with the folder empty (story 110)
 *   RB22 the harness gives a graph with no rulebook firmware 1.0.0's; RB23 not when the graph holds a rule
 *   RB24 the protected paths are untouched but for relationship-type-allowed.js, whose messages are as they were, and
 *        the address is written in the reader alone
 *   RB25 the words
 *
 * The owner's ruling of 2026-12-11 on ADR 0111 Decision 7: relationship-type-allowed.js reads the reader.
 *   RT1  with the firmware folder empty and no load, the kernel's types are reserved, a declared type passes, and
 *        neither the files module nor src/firmware/ is loaded
 *   RT2  after a load, a firmware type's other alias is reserved and the declared types' read walks the graph's names;
 *        no copy is kept from one load to the next
 *   RT3  the concept's handle is the reader's conceptAddress: null with no assistant key; the file writes no address out
 *   RT4  graph add-relationship with the firmware folder empty: a declared type is added, a reserved one refused
 *
 * Review round 1 (engineering-team/reviews/graph-operations-first-slice/111-rules-read-the-rulebook-from-the-graph.md):
 *   RB7b  finding 4: a graphRule section's fields one by one: an empty name, a number that is no integer, a status that
 *         is no string, a node's name with spaces around it, and a graphRule that is no object
 *   RB14b finding 3: rules run in the graph's order, and move when the graph renumbers one (story #106: through inOrder,
 *         since a check runs one rule)
 *   RB22  finding 6: a scenario's own rulebook 'graph' answers as the spec's does
 *   RB26  findings 1, 5 and 6: lifecycle seed-firmware judges in the order of the rulebook it just wrote (6, 11, 12),
 *         though the reader loaded over the graph before it; then list-rules and check answer that rulebook, numbered
 *   RB27  finding 2: over a graph that can't be read list-rules answers 500, with no snapshot and with an older one
 *   RB25  finding 8: list-rules' description opens with the rulebook the graph holds
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const H = require('../../helpers/installedFirmwareGraph');
const P = require('../../helpers/propertyGraph');
const G = require('../../helpers/graphFake');
const CT = require('../../helpers/classThreadSeed');
const F = require('../../helpers/seedFirmwareFixtures');
const W = require('../../helpers/wordTypesGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the rules group reads the rulebook from the graph');

const READER = path.join(ROOT, 'src/lib/installedFirmware.js');
const ENGINE = path.join(ROOT, 'test/helpers/cypherEngine.js');
const HELPER = path.join(ROOT, 'test/helpers/installedFirmwareGraph.js');
const X_FILE = 'src/operations/catalog/rules/_rules.js';
const LIST_FILE = 'src/operations/catalog/rules/list-rules.js';
const CHECK_FILE = 'src/operations/catalog/rules/check.js';
const FILES_MODULE = 'src/api/normalize/firmware.js';
const OTHER = P.OTHER;
const HANDLE = `39998:${TA}:graph-rule`;
const SPAWN = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 };
const CHECK = '/api/tapestry/rules/check';
const LIST = '/api/tapestry/rules/list-rules';
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const RULES_BY_NAME = [...H.RULES].sort(byName);
const at = (name, author = TA, d = `rule-${name}`) => `39999:${author}:${d}`;

/**
 * Run `fn(ctx, args)` in a child: ctx { R (the reader), state, TA, read (the Cypher engine over ctx.state, recording
 * each [cypher, params] in ctx.said), said, rules() (graphRules(), or the text 'no graphRules' when the reader has none),
 * req(path under the checkout), cached() (the keys of require.cache, relative to the checkout), H (the helper) }.
 * env overrides the child's environment (null unsets); lmdb entries [[key, value]] are stored first, in the child's own
 * store. → what fn returned, or a throw naming the child's error.
 */
function inChild(fn, { state = G.emptyState(), args = null, env = {}, lmdb = [] } = {}) {
  const dir = tmp('rulebook-from-graph-');
  if (lmdb.length) P.storeEntries(dir, lmdb);
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ state, args, fn: fn.toString() }));
  const script = `
    const fs = require('fs');
    const path = require('path');
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const spec = JSON.parse(fs.readFileSync(${show(specFile)}, 'utf8'));
      const E = require(${show(ENGINE)});
      const root = ${show(ROOT)};
      const ctx = {
        state: spec.state, TA: process.env.TA_PUBKEY || null, said: [],
        H: require(${show(HELPER)}),
        req: (p) => require(path.join(root, p)),
        cached: () => Object.keys(require.cache).filter((k) => k.startsWith(root + path.sep)).map((k) => path.relative(root, k).split(path.sep).join('/')),
      };
      ctx.read = async (cypher, params) => { ctx.said.push([cypher, params]); return E.run(ctx.state, cypher, params || {}).rows; };
      ctx.R = require(${show(READER)});
      ctx.rules = () => (typeof ctx.R.graphRules === 'function' ? ctx.R.graphRules() : 'no graphRules');
      const fn = eval('(' + spec.fn + ')');
      out({ ok: await fn(ctx, spec.args) });
    })().catch((e) => out({ error: String((e && e.stack) || e) }));`;
  const env2 = S.childEnv(dir);
  for (const [k, v] of Object.entries(env)) { if (v === null) delete env2[k]; else env2[k] = v; }
  const r = spawnSync(process.execPath, ['-e', script], { ...SPAWN, cwd: ROOT, env: env2 });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.error) throw new Error(`the child failed: ${res.error.split('\n').slice(0, 4).join(' | ')}`);
  return res.ok;
}

/** fn(ctx) that loads once at `now` 1,000,000 and answers graphRules() and problems(). */
const loadRules = new Function('ctx', `
  return ctx.R.ensure(ctx.read, { now: 1000000 }).then(() => ({ rules: ctx.rules(), problems: ctx.R.problems(), statements: ctx.said.length }));`);
const isList = (x, what) => assert(Array.isArray(x), `graphRules() answers a list${what ? ` ${what}` : ''}; got ${show(x)}`);
const names = (rules) => rules.map((r) => r.name);
const ruleProblems = (problems) => problems.filter((p) => p.code === 'unreadable-rule' || p.code === 'duplicate-rule');

// ── the reader loads the rulebook ──

test('RB1 [AC1]: before any load graphRules() is [] and problems() is []', () => {
  const a = inChild((ctx) => ({ rules: ctx.rules(), problems: ctx.R.problems() }));
  assert(show(a.rules) === '[]', `graphRules() is []; got ${show(a.rules)}`);
  assert(show(a.problems) === '[]', `problems() is []; got ${show(a.problems)}`);
});

test('RB2 [AC1]: one load runs four statements, the third over the graph-rule concept; graphRules() answers the twelve by name; neither a second ensure nor the getter runs one', () => {
  const state = G.emptyState();
  H.seedRulebook(state);
  const a = inChild(new Function('ctx', `
    return (async () => {
      await ctx.R.ensure(ctx.read, { now: 1000000 });
      const first = ctx.said.map(([cypher, params]) => ({ cypher, params }));
      await ctx.R.ensure(ctx.read, { now: 1000000 });
      const afterSecond = ctx.said.length;
      const rules = ctx.rules();
      ctx.rules();
      return { first, afterSecond, rules, afterGetter: ctx.said.length };
    })();`), { state });
  // Story graph-operations-first-slice #110: with no installed list the load runs F4 too, looking for a kernel header.
  assert(a.first.length === 4, `one ensure runs four statements; got ${a.first.length}`);
  const [f1, , f3] = a.first;
  assert(show(f3.params) === show({ handle: HANDLE }), `the third's parameters are { handle: ${HANDLE} }; got ${show(f3.params)}`);
  const returns = (q) => (String(q).split(/\bRETURN\b/).pop().match(/\bAS\s+(\w+)/g) || []).map((x) => x.replace(/^AS\s+/, ''));
  assert(show(returns(f3.cypher)) === show(['address', 'author', 'name', 'json']), `F3 returns address, author, name and json; got ${show(returns(f3.cypher))}`);
  assert(show(returns(f1.cypher)) === show(['address', 'author', 'json']), `F1 is unchanged: address, author and json, no name; got ${show(returns(f1.cypher))}`);
  isList(a.rules, 'after the load');
  assert(show(names(a.rules)) === show(names(RULES_BY_NAME)), `the twelve, by name; got ${show(names(a.rules))}`);
  for (const r of RULES_BY_NAME) {
    const got = a.rules.find((x) => x.name === r.name);
    assert(got && got.address === at(r.name) && got.number === r.number && got.status === r.status, `${r.name}: its address, number and status; got ${show(got)}`);
    assert(show(got.json) === show(H.ruleJson(r)), `${r.name}: its JSON; got ${show(got.json).slice(0, 200)}`);
    assert(show(Object.keys(got).sort()) === show(['address', 'json', 'name', 'number', 'status']), `${r.name}: { address, name, number, status, json }; got ${show(Object.keys(got))}`);
  }
  assert(a.afterSecond === 4, `a second ensure at the same now runs no statement; got ${a.afterSecond - 4}`);
  assert(a.afterGetter === 4, `graphRules() runs no statement; got ${a.afterGetter - 4}`);
});

test('RB3 [AC1]: what graphRules() answers can\'t change its next answer', () => {
  const state = G.emptyState();
  H.seedRulebook(state);
  const a = inChild(new Function('ctx', `
    return ctx.R.ensure(ctx.read, { now: 1000000 }).then(() => {
      const one = ctx.rules();
      if (!Array.isArray(one)) return { one };
      try { one[0].json.graphRule.says = 'changed'; } catch (e) { /* frozen also passes */ }
      try { one.push({ name: 'pushed' }); } catch (e) { /* frozen also passes */ }
      return { one: one.length, two: ctx.rules() };
    });`), { state });
  isList(a.two, 'twice');
  assert(a.two.length === 12 && !a.two.some((r) => r.name === 'pushed'), `the next answer has the twelve; got ${a.two.length}`);
  assert(a.two[0].json.graphRule.says === `${a.two[0].name} says`, `its words are as loaded; got ${show(a.two[0].json.graphRule.says)}`);
});

test('RB9 [AC1]: with no assistant key no statement runs and no rule is answered; over an empty graph, four statements and no rule', () => {
  const b = inChild(loadRules, { env: { TA_PUBKEY: null } });
  assert(b.statements === 0, `no statement ran; got ${b.statements}`);
  assert(show(b.rules) === '[]', `graphRules() is []; got ${show(b.rules)}`);
  assert(show(b.problems.map((p) => p.code)) === show(['no-assistant']), `problems() holds no-assistant alone; got ${show(b.problems)}`);
  const e = inChild(loadRules);
  assert(e.statements === 4, `four statements, F4 among them (story 110); got ${e.statements}`);
  assert(show(e.rules) === '[]' && ruleProblems(e.problems).length === 0, `no rule, and no problem names one; got ${show([e.rules, e.problems])}`);
});

// ── which elements count ──

/** RB4's state: set-has-a-parent under a set, another author's rule and the assistant's own. */
function rb4State() {
  const state = G.emptyState();
  H.seedRulebook(state, {
    rules: ['set-has-a-parent'],
    extra: [{ name: 'their-rule', number: 40, status: 'enforced', author: OTHER }, { name: 'my-own-rule', number: 41, status: 'proposed' }],
    inSet: ['set-has-a-parent'],
  });
  return state;
}

test('RB4 [AC2]: with no list, the assistant\'s elements count, one under a set too; another author\'s doesn\'t', () => {
  const a = inChild(loadRules, { state: rb4State() });
  isList(a.rules);
  assert(show(names(a.rules)) === show(['my-own-rule', 'set-has-a-parent']), `my-own-rule and set-has-a-parent, never their-rule; got ${show(names(a.rules))}`);
  assert(ruleProblems(a.problems).length === 0, `no problem names a rule; got ${show(a.problems)}`);
});

test('RB5 [AC2]: with an installed list, the elements it names, whoever signed', () => {
  const list = (nodes) => {
    const state = rb4State();
    H.seedFirmware(state, { list: { version: '1.0.0', at: '2026-12-10T00:00:00.000Z', nodes } });
    return state;
  };
  const a = inChild(loadRules, { state: list([at('set-has-a-parent')]) });
  isList(a.rules);
  assert(show(names(a.rules)) === show(['set-has-a-parent']), `the list names set-has-a-parent alone; got ${show(names(a.rules))}`);
  const b = inChild(loadRules, { state: list([at('set-has-a-parent'), at('their-rule', OTHER)]) });
  assert(show(names(b.rules)) === show(['set-has-a-parent', 'their-rule']), `with their-rule named too, both; got ${show(names(b.rules))}`);
});

test('RB6 [AC2]: a node with a rule\'s JSON under another concept\'s superset is not one', () => {
  const state = G.emptyState();
  H.seedRulebook(state, { rules: [] });
  const b = P.over(state);
  const h = b.add(['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${TA}:memo`, name: 'memo', pubkey: TA });
  const sup = b.add(['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${TA}:memo-superset`, name: 'memos', pubkey: TA });
  b.link(h, 'IS_THE_CONCEPT_FOR', sup);
  const e = b.add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: at('set-has-a-parent'), name: 'set-has-a-parent', pubkey: TA });
  b.link(e, 'HAS_TAG', b.add(['NostrEventTag'], { type: 'json', value: JSON.stringify(H.ruleJson(H.RULES[5])) }));
  b.link(sup, 'HAS_ELEMENT', e);
  const a = inChild(loadRules, { state });
  assert(show(a.rules) === '[]', `no rule; got ${show(a.rules)}`);
});

test('RB7 [AC2]: JSON that can\'t be read is answered by its node\'s name, null elsewhere, unreadable-rule; an LMDB reference is read through the store; with no name either it is left out', () => {
  const key = '00000000-0000-4000-8000-00000000000a';
  const state = G.emptyState();
  const seeded = H.seedRulebook(state, {
    rules: ['set-has-a-parent', 'field-mark-allowed', 'concept-slug-unique'],
    change: { 'field-mark-allowed': { json: '{' }, 'concept-slug-unique': { json: '{"word":{}}' } },
    extra: [
      { name: 'offloaded', number: 50, status: 'enforced', json: `lmdb:${key}` },
      { name: 'ghost', nodeName: '', number: 51, status: 'enforced', json: '[1]' },
    ],
  });
  const a = inChild(loadRules, { state, lmdb: [[key, H.ruleJson({ number: 50, name: 'offloaded', status: 'enforced' })]] });
  isList(a.rules);
  assert(show(names(a.rules)) === show(['concept-slug-unique', 'field-mark-allowed', 'offloaded', 'set-has-a-parent']), `ghost is left out; got ${show(names(a.rules))}`);
  for (const n of ['field-mark-allowed', 'concept-slug-unique']) {
    const r = a.rules.find((x) => x.name === n);
    assert(r.json === null && r.number === null && r.status === null && r.address === at(n), `${n} by its node's name, json, number and status null; got ${show(r)}`);
  }
  const off = a.rules.find((x) => x.name === 'offloaded');
  assert(off.number === 50 && off.json && off.json.graphRule && off.json.graphRule.says === 'offloaded says', `offloaded is read through the store; got ${show(off)}`);
  const bad = a.problems.filter((p) => p.code === 'unreadable-rule');
  const unreadable = [at('field-mark-allowed'), at('concept-slug-unique'), at('ghost')];
  assert(bad.length === 3 && unreadable.every((u) => bad.some((p) => p.message.includes(u))), `three unreadable-rule, naming ${show(unreadable)}; got ${show(a.problems)}`);
  assert(seeded.addresses.length === 5, `the helper made five elements; got ${show(seeded.addresses)}`);
});

test('RB8 [AC2]: two elements with one name: the lower address is answered, and duplicate-rule names both', () => {
  const state = G.emptyState();
  H.seedRulebook(state, { rules: ['set-has-a-parent'], extra: [{ name: 'set-has-a-parent', number: 99, status: 'enforced', d: 'a-rule-first' }] });
  const a = inChild(loadRules, { state });
  isList(a.rules);
  const sets = a.rules.filter((r) => r.name === 'set-has-a-parent');
  assert(sets.length === 1 && sets[0].address === `39999:${TA}:a-rule-first` && sets[0].number === 99, `one, at the lower address, number 99; got ${show(sets)}`);
  const d = a.problems.filter((p) => p.code === 'duplicate-rule');
  assert(d.length === 1 && d[0].message.includes(`39999:${TA}:a-rule-first`) && d[0].message.includes(at('set-has-a-parent')), `one duplicate-rule naming both; got ${show(a.problems)}`);
});

test('RB8a [AC2]: graphRule.name names the rule; the node\'s name is the fallback only', () => {
  const state = G.emptyState();
  H.seedRulebook(state, { rules: [], extra: [{ name: 'real-name', nodeName: 'Shown Name', number: 7, status: 'enforced' }] });
  const a = inChild(loadRules, { state });
  assert(show(Array.isArray(a.rules) ? names(a.rules) : a.rules) === show(['real-name']), `answered as real-name; got ${show(a.rules)}`);
});

// ── rulebook() ──

test('RB10 [AC3]: X.rulebook() answers the reader\'s rules as { number, name, status }, [] before a load, and keeps no copy', () => {
  const state = G.emptyState();
  H.seedRulebook(state);
  const changed = G.emptyState();
  H.seedRulebook(changed, { change: { 'set-has-a-parent': { graphRule: { number: 60 } } } });
  const a = inChild(new Function('ctx', 'args', `
    return (async () => {
      const X = ctx.req(${show(X_FILE)});
      const before = X.rulebook();
      await ctx.R.ensure(ctx.read, { now: 1000000 });
      const after = X.rulebook();
      ctx.state = args.changed;
      await ctx.R.ensure(ctx.read, { now: 1005001 });
      return { before, after, later: X.rulebook() };
    })();`), { state, args: { changed } });
  assert(show(a.before) === '[]', `before any load it is []; got ${show(a.before)}`);
  assert(show(a.after) === show(RULES_BY_NAME), `after the load, the twelve by name, each exactly { number, name, status }; got ${show(a.after)}`);
  const sets = (a.later || []).find((r) => r.name === 'set-has-a-parent');
  assert(sets && sets.number === 60, `after a later load it has the graph's 60: no copy is kept; got ${show(sets)}`);
});

test('RB11 [AC3]: _rules.js has no bookDir, bookItems or readBook, and names neither the files module nor readdirSync', () => {
  const a = inChild((ctx) => Object.keys(ctx.req('src/operations/catalog/rules/_rules.js')));
  for (const k of ['bookDir', 'bookItems', 'readBook']) assert(!a.includes(k), `_rules.js exports no ${k}; got ${show(a)}`);
  assert(a.includes('rulebook'), 'it still exports rulebook');
  const text = S.stripComments(fs.readFileSync(path.join(ROOT, X_FILE), 'utf8'));
  assert(!text.includes('normalize/firmware') && !text.includes('readdirSync'), '_rules.js names neither normalize/firmware nor readdirSync');
});

test('RB12 [AC3]: _seed.js\'s leftOutOf over rulebook() with no load and no firmware folder answers [], and a rule outside SEED_RULES with number null', () => {
  const dir = tmp('rulebook-from-graph-seed-');
  const a = inChild((ctx) => {
    const X = ctx.req('src/operations/catalog/rules/_rules.js');
    const seed = ctx.req('src/operations/catalog/lifecycle/_seed.js');
    const { loadRules: load } = ctx.req('src/operations/rules');
    return { none: seed.leftOutOf(load().rules, X.rulebook()), zed: seed.leftOutOf([{ name: 'zed', scan() {} }], X.rulebook()) };
  }, { env: { TAPESTRY_FIRMWARE_DIR: S.childEnv(dir, { firmwareFolder: 'empty' }).TAPESTRY_FIRMWARE_DIR } });
  assert(show(a.none) === '[]', `no rule is left out; got ${show(a.none)}`);
  assert(a.zed.length === 1 && a.zed[0].rule === 'zed' && a.zed[0].number === null, `zed, number null; got ${show(a.zed)}`);
});

// ── rules check ──

const qs = (params) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(params)) for (const x of [].concat(v)) u.append(k, String(x)); return u.toString(); };
const get = (id, route, params = {}) => ({ id, method: 'GET', url: Object.keys(params).length ? `${route}?${qs(params)}` : route, caller: 'admin' });
const ok = (a, id) => { const x = a.req(id); assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 500)}`); return x.body.data; };

/** One harness run over `state` on the Cypher engine → { a (answered), log, reader }. */
function runOver(state, requests, { rulebook = null, folder = null, scenarioRulebook = null } = {}) {
  const dir = tmp('rulebook-from-graph-run-');
  const file = path.join(dir, 'graph.json');
  G.writeState(file, state);
  const env = S.childEnv(dir, folder ? { firmwareFolder: folder } : {});
  const r = S.runHarness({ ...(rulebook ? { rulebook } : {}), scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, ...(scenarioRulebook ? { rulebook: scenarioRulebook } : {}) }] }, { dir, env });
  return { a: S.answered(r), log: (G.readState(file).log || []), reader: (r.data && r.data.reader) || null };
}
const reads = (log) => log.filter((e) => e.call === 'read' || e.call === 'tx.read' || e.call === 'tx.run');
// Story graph-operations-first-slice #101 retires set-has-a-parent from rules check (ADR 0101 Decisions 12 to 14), and
// story #106 the four other rules the firmware's rules dropped, property-has-one-parent among them (ADR 0106 Decision
// 1), so these checks name the one rule the check runs; null names none, and that rule runs (ADR 0111, Amendment).
const WORDS = 'word-types-hold-concept-keys';
const PARENT = 'property-has-one-parent';
const RETIRED = ['field-mark-allowed', 'concept-slug-unique', 'class-thread-acyclic', 'set-has-a-parent', PARENT];
const ruleCheck = (id = 'check', rules = [WORDS]) => get(id, CHECK, { scope: 'graph', ...(rules ? { rules } : {}), limit: 200 });
let RULE_GRAPH = null;
/** A copy of one ruleGraph()'s state, the same keys every time, with the rulebook seeded as opts say (none when opts is null). */
function rulesState(opts = {}) {
  if (!RULE_GRAPH) RULE_GRAPH = JSON.stringify(CT.ruleGraph().state);
  const state = JSON.parse(RULE_GRAPH);
  if (opts) H.seedRulebook(state, opts);
  return state;
}
const codeNames = () => inChild((ctx) => ctx.req('src/operations/rules').loadRules().rules.map((r) => r.name).sort());

test('RB13 [AC4]: rules check over the graph\'s rulebook: notRun has the eleven others by number, each with the number the graph gives it', () => {
  const d = ok(runOver(rulesState(), [ruleCheck()], { rulebook: 'graph' }).a, 'check');
  const want = H.RULES.filter((r) => r.name !== WORDS).map((r) => ({
    rule: r.name, number: r.number,
    why: RETIRED.includes(r.name) ? 'retired' : ['tapestry-key-unique', 'tapestry-link-names-a-node'].includes(r.name) ? 'no-code' : 'no-scan',
  }));
  assert(show(d.notRun) === show(want), `the eleven, by number; got ${show(d.notRun)}`);
});

test('RB14 [AC4]: a rule the graph numbers 60 has 60 and comes last; the owner\'s own rule is no-code, with its number', () => {
  const state = rulesState({ change: { 'set-has-a-parent': { graphRule: { number: 60 } } }, extra: [{ name: 'my-own-rule', number: 41, status: 'proposed' }] });
  const d = ok(runOver(state, [ruleCheck('check', ['word-types-hold-concept-keys'])], { rulebook: 'graph' }).a, 'check');
  const last = d.notRun[d.notRun.length - 1];
  assert(last && last.rule === 'set-has-a-parent' && last.number === 60, `set-has-a-parent, 60, last; got ${show(d.notRun)}`);
  const mine = d.notRun.find((x) => x.rule === 'my-own-rule');
  assert(mine && mine.number === 41 && mine.why === 'no-code', `my-own-rule, 41, no-code; got ${show(mine)}`);
});

test('RB15 [AC4]: with no rulebook in the graph, the same violations; notRun holds the code\'s rules by name with no number; not complete', async () => {
  // word-types-hold-concept-keys' own graph, so there are violations to compare.
  const words = S.readState((await W.seedWordTypes('rulebook-from-graph-words')).file);
  const withBook = JSON.parse(JSON.stringify(words));
  H.seedRulebook(withBook);
  const book = ok(runOver(withBook, [ruleCheck()], { rulebook: 'graph' }).a, 'check');
  const d = ok(runOver(words, [ruleCheck()], { rulebook: 'graph' }).a, 'check');
  assert(book.violations.length > 0, `the graph has violations to compare; got ${show(book.violations.length)}`);
  assert(show(d.violations.map((v) => [v.code, v.subject])) === show(book.violations.map((v) => [v.code, v.subject])) && d.violations.length === book.violations.length, `the same violations; got ${show(d.violations.length)} and ${show(book.violations.length)}`);
  const want = codeNames().filter((n) => n !== WORDS);
  assert(show(d.notRun.map((x) => x.rule)) === show(want) && d.notRun.every((x) => x.number === null), `the code's rules less the one that ran, by name, number null; got ${show(d.notRun)}`);
  assert(d.complete === false, `not complete; got ${show(d.complete)}`);
});

// ── rules list-rules ──

test('RB16 [AC5, AC6]: rules list-rules answers the graph\'s words, by number, with no installed, and makes no read of its own', () => {
  const state = G.emptyState();
  H.seedRulebook(state, { change: { 'set-has-a-parent': { graphRule: { says: 'the owner changed this' } } } });
  const r = runOver(state, [get('list', LIST)], { rulebook: 'graph' });
  const d = ok(r.a, 'list');
  assert(show(d.rules.map((x) => x.number)) === show(H.RULES.map((x) => x.number)), `twelve rows by number, 1 to 12; got ${show(d.rules.map((x) => x.number))}`);
  for (const row of d.rules) {
    const want = row.name === 'set-has-a-parent' ? 'the owner changed this' : `${row.name} says`;
    assert(row.says === want, `${row.name}'s says is ${show(want)}; got ${show(row.says)}`);
    assert(!('installed' in row), `${row.name} has no installed; got ${show(Object.keys(row))}`);
  }
  assert(reads(r.log).length === 0, `the log holds no statement of the operation's own; got ${show(reads(r.log).map((e) => e.query.slice(0, 80)))}`);
});

test('RB17 [AC5]: list-rules\' run with no load answers bookRead false and the code\'s rules, and never calls the graph', () => {
  const a = inChild((ctx) => {
    let called = 0;
    ctx.req('src/operations/graph').read = async () => { called += 1; throw new Error('the graph must not be read'); };
    return ctx.req('src/operations/catalog/rules/list-rules.js').run({}).then((d) => ({ d, called }));
  });
  const code = codeNames();
  assert(a.d.bookRead === false && a.called === 0, `bookRead false, and the graph was never read; got ${show([a.d.bookRead, a.called])}`);
  assert(show(a.d.rules.map((r) => r.name)) === show(code) && a.d.rules.every((r) => r.number === null), `the code's rules, by name, no number; got ${show(a.d.rules.map((r) => r.name))}`);
});

// ── no firmware folder ──

test('RB18 [AC7]: rules list-rules with the firmware folder empty answers what it answers with firmware/active', () => {
  const state = G.emptyState();
  H.seedRulebook(state);
  const empty = runOver(state, [get('list', LIST)], { rulebook: 'graph', folder: 'empty' });
  const active = runOver(state, [get('list', LIST)], { rulebook: 'graph' });
  const e = ok(empty.a, 'list');
  assert(e.bookRead === true && e.rules.length >= 12, `it answers the book; got ${show(e).slice(0, 300)}`);
  assert(show(e) === show(ok(active.a, 'list')), `the same whole answer; got ${show(e).slice(0, 300)}`);
});

test('RB19 [AC7]: rules check with the firmware folder empty answers notRun with numbers, set-has-a-parent retired among them, as with firmware/active', () => {
  // Story graph-operations-first-slice #101 retires set-has-a-parent, the one rule whose violations needed no firmware
  // folder; story #106 retires property-has-one-parent, and the one rule left marks a violation through isFirmware
  // (RB21). So the check runs it over a graph where it finds none (ADR 0111, Amendment).
  const state = rulesState();
  const empty = runOver(state, [ruleCheck('check', null)], { rulebook: 'graph', folder: 'empty' });
  const active = runOver(state, [ruleCheck('check', null)], { rulebook: 'graph' });
  const e = ok(empty.a, 'check');
  const retired = e.notRun.find((x) => x.rule === 'set-has-a-parent');
  assert(e.notRun.length === 11 && e.notRun.every((x) => Number.isInteger(x.number)) && retired && retired.number === 6 && retired.why === 'retired', `notRun with numbers, set-has-a-parent 6 retired; got ${show([e.found, e.notRun])}`);
  assert(show(e) === show(ok(active.a, 'check')), `the same whole answer; got ${show(e).slice(0, 300)}`);
});

test('RB20 [AC7]: _rules.js, list-rules.js and check.js leave the files module and element-sync out of require.cache', () => {
  const state = G.emptyState();
  H.seedRulebook(state);
  const dir = tmp('rulebook-from-graph-cache-');
  const a = inChild((ctx) => {
    const X = ctx.req('src/operations/catalog/rules/_rules.js');
    const L = ctx.req('src/operations/catalog/rules/list-rules.js');
    ctx.req('src/operations/catalog/rules/check.js');
    return ctx.R.ensure(ctx.read).then(async () => {
      const book = X.rulebook();
      X.inOrder([]);
      const d = await L.run({});
      return { book: book.length, bookRead: d.bookRead, cached: ctx.cached() };
    });
  }, { state, env: { TAPESTRY_FIRMWARE_DIR: S.childEnv(dir, { firmwareFolder: 'empty' }).TAPESTRY_FIRMWARE_DIR } });
  assert(a.book === 12 && a.bookRead === true, `the book was read from the graph; got ${show([a.book, a.bookRead])}`);
  const loaded = a.cached.filter((k) => k === FILES_MODULE || k === 'src/firmware/element-sync.js');
  assert(loaded.length === 0, `neither the files module nor element-sync was loaded; got ${show(loaded)}`);
});

test('RB21 [AC7]: with the firmware folder empty a check that finds violations of word-types-hold-concept-keys answers 200, as with firmware/active', async () => {
  // word-types-hold-concept-keys marks a finding as firmware's through _concepts.js's isFirmware, which read the
  // firmware's manifest until story graph-operations-first-slice #110 moved it onto the installed-firmware list; this
  // assertion, a 500 naming manifest.json before, is turned over to 200 (ADR 0110, Amendment). Story #106 retires
  // property-has-one-parent, which this test ran before.
  const ctx = await W.seedWordTypes('rulebook-from-graph-words-empty');
  const r = runOver(S.readState(ctx.file), [ruleCheck('check', [WORDS])], { folder: 'empty' });
  const x = r.a.req('check');
  const d = x.body && x.body.data;
  assert(x.status === 200 && d && d.found > 0 && d.violations.every((v) => v.rule === WORDS), `200, with its violations; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const active = runOver(S.readState(ctx.file), [ruleCheck('check', [WORDS])]);
  assert(show(x.body) === show(active.a.req('check').body), `the same whole answer as with firmware/active; got ${show(x.body).slice(0, 300)}`);
});

// ── the harness ──

test('RB22 [AC8]: the harness gives a graph with no rulebook firmware 1.0.0\'s twelve, in three quiet reads; rulebook graph gives none', () => {
  const r = runOver(rulesState(null), [ruleCheck()]);
  const d = ok(r.a, 'check');
  const want = H.RULES.filter((x) => x.name !== WORDS).map((x) => [x.name, x.number]);
  assert(show(d.notRun.map((x) => [x.rule, x.number])) === show(want), `eleven, with the numbers RULES gives them; got ${show(d.notRun)}`);
  assert(r.reader && r.reader.quietReads === 3, `the load ran three quiet reads; got ${show(r.reader)}`);
  const g = ok(runOver(rulesState(null), [ruleCheck()], { rulebook: 'graph' }).a, 'check');
  assert(g.notRun.length > 0 && g.notRun.every((x) => x.number === null), `with rulebook graph every number is null; got ${show(g.notRun)}`);
  // Review round 1, finding 6: a scenario's own rulebook 'graph' does the same.
  const own = ok(runOver(rulesState(null), [ruleCheck()], { scenarioRulebook: 'graph' }).a, 'check');
  assert(show(own.notRun) === show(g.notRun), `a scenario's rulebook graph answers as the spec's; got ${show(own.notRun)}`);
});

test('RB23 [AC8]: a graph that holds a rule answers its own: number 60, and the default twelve are not added', () => {
  const state = G.emptyState();
  H.seedRulebook(state, { rules: ['set-has-a-parent'], change: { 'set-has-a-parent': { graphRule: { number: 60 } } } });
  const d = ok(runOver(state, [get('list', LIST)]).a, 'list');
  const numbered = d.rules.filter((x) => x.number !== null).map((x) => [x.name, x.number]);
  assert(show(numbered) === show([['set-has-a-parent', 60]]), `the graph's rule alone has a number; got ${show(numbered)}`);
});

// ── the protected paths and the words ──

const RULE_FILE = 'src/operations/rules/relationship-type-allowed.js';
test('RB24 [AC10]: nothing changes under the protected paths but relationship-type-allowed.js, whose violations are as they were; the graph-rule address is written in the reader alone', () => {
  const base = ['origin/staging', 'staging'].map((ref) => spawnSync('git', ['merge-base', 'HEAD', ref], { cwd: ROOT, encoding: 'utf8' })).find((b) => b.status === 0 && b.stdout.trim());
  let skipped = false;
  if (!base) skipped = true;
  else {
    const sha = base.stdout.trim();
    const diff = spawnSync('git', ['diff', '--name-only', sha], { cwd: ROOT, encoding: 'utf8' });
    const kept = /^(src\/firmware\/|firmware\/|src\/operations\/rules\/|docs\/GRAPH_RULES\.md$|src\/operations\/catalog\/lifecycle\/_seed\.js$)/;
    // ADR graph-operations-first-slice/0110 ruling 4 allows story 110 one message in word-types-hold-concept-keys.js.
    const ruled = [RULE_FILE, 'src/operations/rules/word-types-hold-concept-keys.js'];
    const touched = diff.stdout.split('\n').filter((f) => kept.test(f) && !ruled.includes(f));
    assert(touched.length === 0, `nothing else changes there; got ${show(touched)}`);
    // The owner's ruling: no message of the rule changes, so another branch's change to one merges cleanly.
    const was = spawnSync('git', ['show', `${sha}:${RULE_FILE}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const tail = (text) => text.slice(text.indexOf('module.exports = {'));
    // Story graph-operations-first-slice #99 changes one sentence of one message: the not-installed undeclared-type
    // refusal names lifecycle seed-firmware. That sentence is put back to its old words before the compare, so every
    // other export, refusal and message is still held as it was; a base that already holds the new words compares as is.
    const NEW_WORDS = 'so it declares no types. Install the firmware first with lifecycle seed-firmware.`';
    const OLD_WORDS = 'so it declares no types. Install the firmware first.`';
    const now = fs.readFileSync(path.join(ROOT, RULE_FILE), 'utf8');
    if (was.status === 0) {
      const asWas = was.stdout.includes(NEW_WORDS) ? now : now.split(NEW_WORDS).join(OLD_WORDS);
      assert(now.split(NEW_WORDS).length === 2, `relationship-type-allowed.js holds story 99's words once; got ${show(now.split(NEW_WORDS).length - 1)}`);
      assert(tail(was.stdout) === tail(asWas), 'relationship-type-allowed.js\'s exports, its refusals and its messages, are as they were, but for story 99\'s sentence');
    }
  }
  for (const rel of [X_FILE, LIST_FILE, CHECK_FILE]) {
    const text = S.stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert(!/39998:/.test(text) && !/:graph-rule\b/.test(text), `${rel} writes no address out; got ${show((text.match(/.*(39998:|:graph-rule).*/) || [''])[0])}`);
  }
  const under = (dir) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`);
  const holding = [...under('src/lib'), ...under('src/operations/catalog/rules')].filter((rel) => /['"`]graph-rule['"`]/.test(S.stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'))));
  assert(show(holding) === show(['src/lib/installedFirmware.js']), `the reader is the one file there that holds 'graph-rule' in code; got ${show(holding)}`);
  return skipped ? 'skip' : undefined;
});

test('RB25 [AC11]: the descriptions and the catalog\'s row say the rulebook is read from the graph-rule concept\'s elements', () => {
  const a = inChild((ctx) => ({
    list: ctx.req('src/operations/catalog/rules/list-rules.js').description,
    check: ctx.req('src/operations/catalog/rules/check.js').description,
  }));
  assert(a.list.includes('graph-rule concept'), `list-rules' description names the graph-rule concept; got ${show(a.list)}`);
  for (const w of ['installed', 'firmware install would find', 'files of the firmware']) assert(!a.list.includes(w), `list-rules' description holds no ${show(w)}`);
  assert(a.check.includes('graph-rule concept'), `check's description names the graph-rule concept; got ${show(a.check)}`);
  // Review round 1, finding 8: it opens with the rulebook the graph holds, not the file.
  const first = a.list.split('\n\n')[0];
  assert(/^Answers each rule of the rulebook the graph holds\b/.test(first) && !first.startsWith('Answers each rule of the rulebook, `docs/GRAPH_RULES.md`'), `list-rules' description opens with the rulebook the graph holds; got ${show(first)}`);
  // Review round 1, finding 2: and says it fails when the graph can't be read.
  assert(/can't be read/.test(a.list) && /fails/.test(a.list), `list-rules' description says it fails when the graph can't be read; got ${show(a.list)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-rules` |')) || '';
  assert(row && !row.includes('installed') && !row.includes("from the firmware's files"), `the catalog's row for list-rules holds no installed and no "from the firmware's files"; got ${show(row)}`);
});

// ── review round 1 ──

test('RB7b [AC2; review round 1, finding 4]: a graphRule section is read field by field: an empty name and a node\'s name with spaces, a number that is no integer, a status that is no string; a graphRule that is no object is unreadable', () => {
  const state = G.emptyState();
  H.seedRulebook(state, {
    rules: ['set-has-a-parent'],
    extra: [
      { name: 'spaced-rule', d: 'rule-spaced', nodeName: '  spaced-rule  ', json: JSON.stringify({ graphRule: { name: '', number: '7', status: 3 } }) },
      { name: 'odd-number', json: JSON.stringify({ graphRule: { name: 'odd-number', number: 7.5, status: null } }) },
      { name: 'string-rule', json: JSON.stringify({ graphRule: 'x' }) },
    ],
  });
  const a = inChild(loadRules, { state });
  isList(a.rules);
  assert(show(names(a.rules)) === show(['odd-number', 'set-has-a-parent', 'spaced-rule', 'string-rule']), `four, by name, the node's name trimmed; got ${show(names(a.rules))}`);
  const spaced = a.rules.find((x) => x.name === 'spaced-rule');
  assert(spaced.number === null && spaced.status === null && spaced.json && spaced.json.graphRule && spaced.json.graphRule.number === '7', `an empty graphRule.name gives way to the node's name, trimmed; '7' and 3 are no number and no status; got ${show(spaced)}`);
  const odd = a.rules.find((x) => x.name === 'odd-number');
  assert(odd.number === null && odd.status === null, `7.5 is no integer; got ${show(odd)}`);
  const str = a.rules.find((x) => x.name === 'string-rule');
  assert(str.json === null && str.number === null && str.status === null, `a graphRule that is a string is unreadable; got ${show(str)}`);
  const bad = a.problems.filter((p) => p.code === 'unreadable-rule');
  assert(bad.length === 1 && bad[0].message.includes(at('string-rule')), `one unreadable-rule, naming string-rule's element; got ${show(a.problems)}`);
});

test('RB14b [AC4; review round 1, finding 3]: rules run in the graph\'s order, and move when the graph renumbers one', () => {
  // A check runs one rule since story #106 (ADR 0106 Decision 2), so two rules' violations can't be put side by side
  // through it. inOrder, which orders the rules a check and the install judge, is held here over the graph's rulebook;
  // RB26 holds it through the install.
  const two = [WORDS, PARENT];
  const order = (opts) => {
    const state = G.emptyState();
    H.seedRulebook(state, opts);
    return inChild((ctx, names) => ctx.R.ensure(ctx.read).then(() => {
      const X = ctx.req('src/operations/catalog/rules/_rules.js');
      return X.inOrder(X.rulesNamed(names)).map((r) => r.name);
    }), { state, args: two });
  };
  const book = order({});
  assert(show(book) === show([PARENT, WORDS]), `property-has-one-parent (11) before word-types-hold-concept-keys (12); got ${show(book)}`);
  const moved = order({ change: { [PARENT]: { graphRule: { number: 60 } } } });
  assert(show(moved) === show([WORDS, PARENT]), `with property-has-one-parent numbered 60 it comes after word-types-hold-concept-keys; got ${show(moved)}`);
});

test('RB26 [AC3; review round 1, findings 1, 5 and 6]: seed-firmware judges in the order of the rulebook it just wrote; then list-rules and check answer that rulebook', () => {
  F.needDecl();
  const dir = tmp('rulebook-from-graph-seed-');
  const record = path.join(dir, 'order.json');
  const preload = path.join(dir, 'preload.js');
  fs.writeFileSync(preload, `'use strict';
const fs = require('fs');
const X = require(${show(path.join(ROOT, X_FILE))});
const judge = X.judgeNodes;
X.judgeNodes = async (read, rules, keys) => { fs.writeFileSync(${show(record)}, JSON.stringify(X.inOrder(rules).map((r) => r.name))); return judge(read, rules, keys); };
`);
  // The first list-rules loads the reader over the graph before the install, with no rulebook in it.
  const a = F.runSeed({ label: 'rulebook-from-graph-seed-', preload: [preload], rulebook: 'graph', requests: [get('before', LIST), F.seed('install', 'owner'), get('list', LIST), ruleCheck('check')] });
  assert(ok(a, 'before').bookRead === false, 'before the install the graph holds no rulebook');
  const { SEED_RULES } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
  const want = H.RULES.filter((r) => SEED_RULES.includes(r.name)).map((r) => r.name);
  assert(show(want) === show(['set-has-a-parent', 'property-has-one-parent', 'word-types-hold-concept-keys']), `the install's three, by number 6, 11, 12; got ${show(want)}`);
  assert(fs.existsSync(record), `the install judged; got ${show(F.data(a, 'install').rulesCheck)}`);
  const order = JSON.parse(fs.readFileSync(record, 'utf8'));
  assert(show(order) === show(want), `the install's rules run as the rulebook it wrote numbers them, not by name; got ${show(order)}`);
  const list = ok(a, 'list');
  assert(list.bookRead === true && show(list.rules.map((x) => x.number)) === show(H.RULES.map((x) => x.number)), `list-rules answers the twelve the install wrote, 1 to 12; got ${show(list.rules.map((x) => [x.name, x.number]))}`);
  const check = ok(a, 'check');
  assert(check.notRun.length === 11 && check.notRun.every((x) => Number.isInteger(x.number)), `check's notRun is numbered; got ${show(check.notRun)}`);
  const problems = ((a.raw.data && a.raw.data.reader && a.raw.data.reader.problems) || []).filter((p) => /-rule$/.test(p.code));
  assert(problems.length === 0, `the reader found nothing wrong with the rulebook; got ${show(problems)}`);
});

/** A harness run of one scenario over `state`, the load through the graph → answered. */
function runThrough(state, requests, { pauseMs = 0 } = {}) {
  const dir = tmp('rulebook-from-graph-through-');
  const file = path.join(dir, 'graph.json');
  G.writeState(file, state);
  return S.answered(S.runHarness({ firmwareLoad: 'through-graph', scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, ...(pauseMs ? { pauseMs } : {}) }] }, { dir }));
}

test('RB27 [AC5; review round 1, finding 2]: over a graph that can\'t be read list-rules answers 500, with no snapshot and with an older one', () => {
  const none = runThrough(Object.assign(rulesState(), { failures: { unreachable: { after: 0 } } }), [get('list', LIST)]).req('list');
  assert(none.status === 500 && none.body && none.body.code === 'failed', `with no snapshot, 500 failed; got ${none.status} ${show(none.body).slice(0, 300)}`);
  // A good load; a write, whose commit is the graph's last; then, past the snapshot's five seconds, a load that fails.
  const seed = S.seedGraph();
  H.seedRulebook(seed.state);
  seed.state.failures = { unreachable: { after: 1 } };
  const r = runThrough(seed.state, [
    get('good', LIST),
    { id: 'write', method: 'POST', url: '/api/tapestry/graph/add-relationship', caller: 'owner', body: { from: seed.keys.A, to: seed.keys.B, type: 'CITES' } },
    get('stale', LIST),
  ], { pauseMs: 5200 });
  const good = r.req('good');
  assert(good.status === 200 && good.body.data.bookRead === true, `the good load answers the rulebook; got ${good.status} ${show(good.body).slice(0, 200)}`);
  assert(r.req('write').status === 200, `the write commits; got ${show(r.req('write')).slice(0, 300)}`);
  const stale = r.req('stale');
  assert(stale.status === 500 && stale.body && stale.body.code === 'failed' && /failed/.test(stale.body.error), `an older snapshot is not answered as current: 500 failed; got ${stale.status} ${show(stale.body).slice(0, 300)}`);
});

// ── relationship-type-allowed reads the reader (the owner's ruling of 2026-12-11 on ADR 0111 Decision 7) ──

test('RT1 [AC12]: with the firmware folder empty and no load, the kernel\'s types are reserved and a declared type passes; neither the files module nor src/firmware/ is loaded', () => {
  const dir = tmp('rulebook-from-graph-rule-');
  const a = inChild(new Function('ctx', 'args', `
    const rule = ctx.req(${show(RULE_FILE)});
    return (async () => {
      const out = {};
      for (const t of args.types) out[t] = (await rule.violations([{ type: t, from: 'a', to: 'b' }], ctx.read)).map((v) => v.code);
      out.CITES = (await rule.violations([{ type: 'CITES', from: 'a', to: 'b' }], ctx.read)).map((v) => v.code);
      out.NOPE = (await rule.violations([{ type: 'NOPE', from: 'a', to: 'b' }], ctx.read)).map((v) => v.code);
      out.cached = ctx.cached();
      return out;
    })().catch((e) => ({ threw: String(e && e.message) }));`), { state: S.seedGraph().state, args: { types: H.TYPES.map((t) => t.alias) }, env: { TAPESTRY_FIRMWARE_DIR: S.childEnv(dir, { firmwareFolder: 'empty' }).TAPESTRY_FIRMWARE_DIR } });
  assert(!a.threw, `the rule answers with no firmware folder; it threw ${show(a.threw)}`);
  for (const t of H.TYPES) assert(show(a[t.alias]) === show(['reserved-type']), `${t.alias} is reserved; got ${show(a[t.alias])}`);
  assert(show(a.CITES) === '[]' && show(a.NOPE) === show(['undeclared-type']), `CITES, declared, passes; NOPE is undeclared; got ${show([a.CITES, a.NOPE])}`);
  const loaded = a.cached.filter((k) => k === FILES_MODULE || k.startsWith('src/firmware/'));
  assert(loaded.length === 0, `neither the files module nor src/firmware/ was loaded; got ${show(loaded)}`);
});

test('RT2 [AC12]: after a load, the graph\'s alias of a firmware type is reserved and the declared types\' read walks the graph\'s names; no copy is kept between loads', () => {
  const state = G.emptyState();
  H.seedFirmware(state, { change: { CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } } });
  const kernel = G.emptyState();
  H.seedFirmware(kernel);
  const a = inChild(new Function('ctx', 'args', `
    const rule = ctx.req(${show(RULE_FILE)});
    const codes = async (t) => (await rule.violations([{ type: t, from: 'a', to: 'b' }], ctx.read)).map((v) => v.code);
    return (async () => {
      const out = {};
      out.before = await codes('HOLDS');
      await ctx.R.ensure(ctx.read, { now: 1000000 });
      out.holds = await codes('HOLDS');
      ctx.said.length = 0;
      out.declared = await codes('DECLARED_NOWHERE');
      out.statements = ctx.said.map(([q]) => q);
      ctx.state = args.kernel;
      await ctx.R.ensure(ctx.read, { now: 1005001 });
      out.after = await codes('HOLDS');
      return out;
    })();`), { state, args: { kernel } });
  assert(show(a.before) === '[]', `before the load HOLDS isn't reserved, and the graph declares it; got ${show(a.before)}`);
  assert(show(a.holds) === show(['reserved-type']), `after it HOLDS, the graph's alias of CLASS_THREAD_TERMINATION, is reserved; got ${show(a.holds)}`);
  const walk = a.statements.find((q) => /\*0\.\./.test(q)) || '';
  assert(/\[:HOLDS\]/.test(walk) && !/\[:HAS_ELEMENT\]/.test(walk), `the declared types' read walks HOLDS, the graph's name; got ${show(walk)}`);
  assert(show(a.after) === show(['undeclared-type']), `after a load over a graph whose alias is the kernel's, HOLDS isn't reserved: no copy is kept; got ${show(a.after)}`);
});

test('RT3 [AC12]: the concept\'s handle is the reader\'s conceptAddress; with no assistant key the rule names none; the file writes no address out', () => {
  const a = inChild(new Function('ctx', `
    const rule = ctx.req(${show(RULE_FILE)});
    return rule.violations([{ type: 'NOPE', from: 'a', to: 'b' }], ctx.read).then((v) => v.map((x) => x.message));`), { env: { TA_PUBKEY: null } });
  assert(a.length === 1 && !/39998:/.test(a[0]), `with no assistant key the message names no handle; got ${show(a)}`);
  const b = inChild(new Function('ctx', `
    const rule = ctx.req(${show(RULE_FILE)});
    return rule.violations([{ type: 'NOPE', from: 'a', to: 'b' }], ctx.read).then((v) => v.map((x) => x.message));`), { state: S.seedGraph().state });
  assert(b.length === 1 && b[0].includes(`39998:${TA}:relationship-type`), `with one, the message names the reader's address; got ${show(b)}`);
  const text = S.stripComments(fs.readFileSync(path.join(ROOT, RULE_FILE), 'utf8'));
  assert(!/39998/.test(text) && !/\$\{ta\}/.test(text) && /conceptAddress\(/.test(text), 'relationship-type-allowed.js writes no address out, and asks the reader\'s conceptAddress');
  assert(!/normalize\/firmware/.test(text) && /relationshipTypes\(\)/.test(text) && /\.rel\(\)/.test(text), 'it reads relationshipTypes() and rel() from the reader, not the files module');
});

test('RT4 [AC12]: graph add-relationship with the firmware folder empty adds a declared type and refuses a reserved one', () => {
  const seed = S.seedGraph();
  const k = seed.keys;
  const r = runOver(seed.state, [
    { id: 'declared', method: 'POST', url: '/api/tapestry/graph/add-relationship', caller: 'owner', body: { from: k.A, to: k.B, type: 'CITES' } },
    { id: 'reserved', method: 'POST', url: '/api/tapestry/graph/add-relationship', caller: 'owner', body: { from: k.A, to: k.B, type: 'HAS_ELEMENT' } },
  ], { folder: 'empty' });
  const d = r.a.req('declared');
  assert(d.status === 200, `a declared type is added; got ${d.status} ${show(d.body).slice(0, 300)}`);
  const x = r.a.req('reserved');
  assert(x.status === 409 && x.body && x.body.code === 'reserved-type', `a reserved type is refused reserved-type; got ${x.status} ${show(x.body).slice(0, 300)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
