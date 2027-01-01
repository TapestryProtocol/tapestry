'use strict';
/**
 * tapestry-explorer-finish #28 (ADR tapestry-explorer-finish/0018): the thread along a picture's own lines, from its top to
 * the node that is chosen. Stack-free: the Explorer is rendered whole, as the Picture page's own suite renders it.
 *
 *   PT1  [AC1 to AC3]      the way: a chain with one line at each step
 *   PT2  [AC5]             the drawing of a route
 *   PT3  [AC1, AC3, AC6]   "Concepts with their supersets"
 *   PT4  [AC2, AC3]        "Concept headers only"
 *   PT5  [AC2, AC3]        "Graphical View"
 *   PT6  [AC4, AC8]        where there is none
 *   PT7  [AC5, AC7, AC9]   its place, the legend's line and the sheets
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WORDS } = require('../src/lib/explorerWords.js');
const { TRUST_WORDS } = require('../src/lib/explorerTrust.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const lib = () => require('../src/lib/threads.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const settle = async (app) => { await new Promise((r) => setTimeout(r, 10)); await app.env.settle(); };

// A graph with a way of three steps, a concept under two, one under none, and a circle.
const NAMES = ['alpha', 'beta', 'gamma', 'delta', 'omega', 'both', 'alone', 'ring one', 'ring two', 'kin'];
const UNDER = [['alpha', 'beta'], ['beta', 'gamma'], ['gamma', 'delta'], ['alpha', 'both'], ['omega', 'both'], ['ring one', 'ring two'], ['ring two', 'ring one'], ['gamma', 'gamma']];
const K = (x) => `k-${x}`;
const node = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });
const sup = (x) => node(`s-${x}`, `superset for the concept of ${x}s`);
const concepts = [...NAMES].sort().map((x) => node(K(x), x));
const INTEGRATION = {
  pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, kept: NAMES.length, leftOut: 0, tapestry: null, concepts,
  lines: [...UNDER.map(([a, b]) => ({ type: 'SUBSUMES', from: K(a), to: K(b), properties: 0, routesLeftOut: 0, routes: [[{ type: 'IS_A_SUPERSET_OF', from: sup(a), to: sup(b) }]] })),
    { type: 'HAS_INSTANCE', from: K('delta'), to: K('kin'), properties: 0, routesLeftOut: 0, routes: [] }],
};
const PICTURE = {
  pov: INTEGRATION.pov, kept: NAMES.length, leftOut: 0, joins: [],
  pairs: concepts.map((c) => ({ concept: c, superset: sup(c.name), ownProperties: [] })),
  relationships: [...concepts.map((c) => ({ type: 'IS_THE_CONCEPT_FOR', from: c.tapestryKey, to: `s-${c.name}`, fromConcept: c.tapestryKey, toConcept: c.tapestryKey })),
    ...UNDER.filter(([a, b]) => a !== b).map(([a, b]) => ({ type: 'IS_A_SUPERSET_OF', from: `s-${a}`, to: `s-${b}`, fromConcept: K(a), toConcept: K(b) }))],
};
const ok = (data) => jsonResp(200, { success: true, data });
const answer = (s) => {
  if (s.includes('/graph/concept-integration')) return ok(INTEGRATION);
  if (s.includes('/graph/picture')) return ok(PICTURE);
  if (s.includes('/graph/describe-tapestry') && s.includes(encodeURIComponent(keys.physics))) return ok({ ...physicsPayload(), picture: PICTURE });
  return null;
};
const at = (kind, graph) => `/explorer/picture?${[graph && `graph=${graph}`, kind !== 'supersets' && `picture=${kind}`].filter(Boolean).join('&')}`;
async function on(kind, graph, fn) {
  const app = await mountExplorer({ start: at(kind, graph), width: 1440, answer });
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}
const button = (tree, words) => all(tree, (n) => n.type === 'button' && flat(n) === words)[0];
const nodeOf = (tree, name) => all(tree, (n) => n.type === 'button' && (has(n, 'explorer-picture-node-btn') || has(n, 'explorer-whole-node')) && (n.props.title === name || flat(n) === name))[0];
const choose = async (app, name) => { await press(app.env, nodeOf(app.env.tree, name)); await settle(app); };
/** The routes of the thread, each as its first and its last point. */
const ends = (d) => { const n = d.match(/-?\d+(\.\d+)?/g).map(Number); return [n.slice(0, 2), n.slice(-2)]; };
const drawnIn = (tree) => byClass(tree, 'explorer-picture-thread').flatMap((g) => byClass(g, 'explorer-picture-thread-line'));
const routes = (tree) => drawnIn(tree).map((n) => n.props.d);
const count = (tree) => routes(tree).length;

test('PT1 [AC1 to AC3]: the way is a chain with one line at each step; none, two, or a circle give no way, and a line to itself is no step', () => {
  const { wayTo } = lib();
  const lines = UNDER.map(([from, to]) => ({ from, to }));
  const way = (key, more = [], drawn) => wayTo(key, [...lines, ...more], drawn).map((l) => `${l.from}>${l.to}`);
  same(way('beta'), ['alpha>beta'], 'one step');
  same(way('delta'), ['alpha>beta', 'beta>gamma', 'gamma>delta'], 'three, from the top');
  same(way('alpha'), [], 'the top itself');
  same(way('alone'), [], 'a concept under none');
  same(way('both'), [], 'two at the first step');
  same(way('last', [{ from: 'both', to: 'last' }]), [], 'two at a step further up');
  same(way('ring one'), [], 'a circle');
  same(way('beta', [{ from: 'alpha', to: 'beta' }]), ['alpha>beta'], 'the same line twice is one way');
  const folded = (l) => l.from !== 'word';
  same(way('beta', [{ from: 'word', to: 'beta' }], folded), [], 'a folded line beside a drawn one is a second way');
  same(way('beta', [{ from: 'word', to: 'alpha' }], folded), ['alpha>beta'], 'the way starts under a folded line');
  same(way('alone', [{ from: 'word', to: 'alone' }], folded), [], 'a folded line alone is no way');
});

test('PT2 [AC5]: the thread\'s path starts and ends where the line does, turns with corners of 10 px or half the shorter leg, and has none where the line runs straight on', () => {
  const { threadPath } = lib();
  same(threadPath([[0, 0], [0, 50], [80, 50]]), 'M 0 0 L 0 40 Q 0 50 10 50 L 80 50', 'a corner');
  same(threadPath([[0, 0], [0, 50], [8, 50], [8, 90]]), 'M 0 0 L 0 46 Q 0 50 4 50 L 4 50 Q 8 50 8 54 L 8 90', 'a short leg');
  same(threadPath([[0, 0], [30, 40]]), 'M 0 0 L 30 40', 'two points');
  same(threadPath([[0, 0], [0, 20], [0, 20], [0, 60]]), 'M 0 0 L 0 60', 'points in one line');
});

test('PT3 [AC1, AC3, AC6]: "Concepts with their supersets" draws the way along its lines, and for the whole graph the lines of the way too', async () => {
  for (const graph of [null, keys.physics]) {
    const what = graph ? 'a tapestry' : 'the whole graph';
    await on('supersets', graph, async (app, tree) => {
      const named = () => byClass(tree(), 'explorer-picture-line-target').map((n) => n.props['aria-label']);
      same(count(tree()), 0, `${what}: none before a choice`);
      await choose(app, 'delta');
      same(count(tree()), 3, `${what}: three steps`);
      assert(byClass(tree(), 'explorer-picture-line-threaded').length >= 3, `${what}: the thread takes the place of the lines it runs along`);
      for (const [a, b] of [['alpha', 'beta'], ['beta', 'gamma'], ['gamma', 'delta']]) assert(named().some((n) => n.includes(`concept of ${a}s`) && n.includes(`concept of ${b}s`)), `${what}: the line from ${a} to ${b} is there`);
      await choose(app, 'both');
      same(count(tree()), 0, `${what}: two over it`);
      assert(graph || ['alphas', 'omegas'].every((a) => named().some((n) => n.includes('concept of boths') && n.includes(`concept of ${a}`))), `${what}: its two lines are drawn as before`);
      for (const name of ['alpha', 'alone', 'ring one']) { await choose(app, name); same(count(tree()), 0, `${what}: ${name}`); }
    });
  }
});

test('PT4 [AC2, AC3]: "Concept headers only" draws it too, with the chosen concept\'s lines in the ordinary colour and no node of the way faded; without a thread they light as before', async () => {
  await on('headers', null, async (app, tree) => {
    const cards = () => byClass(tree(), 'explorer-headers-card').filter((n) => !has(n, 'is-muted')).map((n) => flat(byClass(n, 'explorer-picture-node-btn')[0])).sort();
    const lines = (c) => byClass(tree(), 'explorer-headers-line').filter((n) => has(n, c)).length;
    await choose(app, 'delta');
    same(count(tree()), 3, 'three steps');
    same(cards(), ['alpha', 'beta', 'delta', 'gamma', 'kin'], 'the nodes of the way and the others it has lines to');
    same([lines('is-lit'), byClass(tree(), 'explorer-headers-line-over').length], [0, 0], 'violet is the thread\'s');
    same(lines('explorer-picture-line-threaded'), 3, 'the thread takes the place of the lines it runs along');
    same(lines('is-dim'), byClass(tree(), 'explorer-headers-line').length - 4, 'its lines and those of the way are not faded');
    await choose(app, 'both');
    same([count(tree()), lines('is-lit')], [0, 2], 'two over it: its two lines light as before');
  });
});

test('PT5 [AC2, AC3]: "Graphical View" draws it too, and the thread goes with a node that is moved', async () => {
  await on('graphical', null, async (app, tree) => {
    await choose(app, 'delta');
    const before = routes(tree());
    same(before.length, 3, 'three steps');
    same(byClass(tree(), 'explorer-whole-node').filter((n) => !has(n, 'is-dim')).map((n) => n.props.title).sort(), ['alpha', 'beta', 'delta', 'gamma', 'kin'], 'no node of the way is faded');
    assert(before.every((d) => ends(d).flat().every(Number.isFinite)), 'each with a start and an end');
    same(byClass(tree(), 'explorer-picture-thread-cover').length, byClass(tree(), 'explorer-whole-node').filter((n) => has(n, 'is-dim')).length, 'a faded node lets no thread through');
    await choose(app, 'both');
    same([count(tree()), byClass(tree(), 'explorer-whole-line').filter((n) => has(n, 'is-lit')).length], [0, 2], 'two over it: its two lines light as before');
  });
  // The route comes from the same rule and the same places as the line, so a moved node takes both.
  assert(/thread\.map\(\(e\) => linePoints\(e, layout, places\)\)/.test(read('ui/src/pages/explorer/ConceptGraphCanvas.jsx')), 'the thread and the line have one rule');
});

test('PT6 [AC4, AC8]: a kind that is hidden, "Fit all", a chosen line and a closed preview have no thread', async () => {
  const kind = { supersets: 'IS_A_SUPERSET_OF', headers: 'SUBSUMES', graphical: 'subsumes' };
  for (const k of Object.keys(kind)) {
    await on(k, null, async (app, tree) => {
      await choose(app, 'delta');
      await press(app.env, button(tree(), kind[k])); await settle(app);
      same(count(tree()), 0, `${k}: the kind is hidden`);
      await press(app.env, button(tree(), kind[k])); await settle(app);
      same(count(tree()), 3, `${k}: and back`);
      if (k !== 'graphical') {
        await press(app.env, button(tree(), WORDS.X180[2])); await settle(app);
        same(count(tree()), 0, `${k}: "Fit all"`);
        await press(app.env, button(tree(), WORDS.X180[3])); await settle(app);
      }
      const line = k === 'graphical' ? byClass(tree(), 'explorer-whole-hit')[0] : all(tree(), (n) => has(n, 'explorer-picture-line-target') || has(n, 'explorer-headers-target'))[0];
      await press(app.env, line); await settle(app);
      same(count(tree()), 0, `${k}: a line is chosen`);
    });
    await on(k, null, async (app, tree) => {
      await choose(app, 'delta');
      await choose(app, 'delta');
      same(count(tree()), 0, `${k}: pressed again`);
    });
  }
  assert(TRUST_WORDS.toggle, 'the trust controls are there');
});

test('PT7 [AC5, AC7, AC9]: the thread is over the lines and under the nodes, hidden from a screen reader; the legend has its line; both looks paint it and the outline in the thread\'s violet, and forced colours in a selection\'s', async () => {
  for (const k of ['supersets', 'headers', 'graphical']) {
    await on(k, null, async (app, tree) => {
      const legend = (t) => all(t, (n) => n.type === 'li' || n.type === 'p').filter((n) => flat(n) === WORDS.X305);
      same([WORDS.X305, legend(tree()).length], ['Thread: the way to the node you selected.', 1], `${k}: the legend's line, before a choice too`);
      await choose(app, 'delta');
      const list = all(tree(), () => true);
      const where = (c, last) => { const i = list.map((n, j) => (has(n, c) ? j : -1)).filter((j) => j >= 0); return last ? i.pop() : i[0]; };
      const [line, card] = { supersets: ['explorer-picture-line', 'explorer-picture-node'], headers: ['explorer-headers-line', 'explorer-headers-card'], graphical: ['explorer-whole-line', 'explorer-whole-node'] }[k];
      assert(where(line, true) < where('explorer-picture-thread') && list.indexOf(drawnIn(tree())[2]) < where(card), `${k}: lines, thread, nodes`);
      assert(all(tree(), (n) => n.type === 'svg' && n.props['aria-hidden'] === 'true' && drawnIn(n).length === 3).length === 1, `${k}: hidden from a screen reader`);
    });
  }
  const decl = (rules, test_, prop, context = '') => { let out; for (const r of rules) if (r.selector.includes(test_) && String(r.context || '') === context) for (const [p, v] of r.decls) if (p === prop) out = v; return out; };
  const base = parseCss(read('ui/src/pages/explorer/explorer.css'));
  for (const [n, file, width] of [[1, 'kilim', '4px'], [2, 'linen', '2px']]) {
    const rules = parseCss(read(`ui/src/skins/${file}.css`));
    same(decl(rules, '.explorer-picture-thread-line', 'stroke'), 'var(--tp-thread-1)', `look ${n}: the thread`);
    same(decl(rules, '.explorer-graph-picture :is(.explorer-picture-node-selected', 'outline'), `${width} solid var(--tp-thread-1)`, `look ${n}: the outline`);
  }
  same(decl(base, '.explorer-picture-line-threaded > path:first-child', 'visibility'), 'hidden', 'the line under a thread');
  same([decl(base, '.explorer-picture-thread-over', 'position'), decl(base, '.explorer-picture-thread-line', 'fill'), decl(base, '.explorer-picture-thread-line', 'pointer-events')], ['absolute', 'none', 'none'], 'a line over the picture that takes no press');
  for (const file of ['kilim', 'linen']) {
    const forced = parseCss(read(`ui/src/skins/${file}.css`)).filter((r) => /forced-colors/.test(String(r.context || '')) && /picture-thread/.test(r.selector)).flatMap((r) => r.decls.map(([, v]) => v));
    same(forced, ['Canvas', 'Canvas', 'Highlight'], `${file}: forced colours, in the sheet whose colours they replace`);
  }
});

async function run() {
  console.log('\ntapestry-explorer-finish #28: the thread to the chosen node');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\ntapestry-explorer-picture-thread: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
