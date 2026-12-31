'use strict';
/**
 * tapestry-explorer-finish #21 (ADR tapestry-explorer-finish/0013): bars and threads on every list built on the shared
 * table, and the fold of those in a concept's and a word's tabs.
 *
 * Stack-free. Each list is rendered by the whole Explorer as the tapestry suite renders it, with a stand-in for the layer
 * that keeps what the list gives it. What a thread says is compared with the words the row shows, not with the data. What
 * only a browser can say (that a bar fits, where the drawing stands) is in the test plan.
 */

const fs = require('fs');
const path = require('path');
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WORDS } = require('../src/lib/explorerWords.js');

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
const settle = async (app) => { await new Promise((r) => setTimeout(r, 30)); await app.env.settle(); };

const k = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DOG = k(10); const WORD = k(2); const ROVER = k(20); const SHOW = k(41);
const POV = { name: 'everyone' };
const ok = (data) => jsonResp(200, { success: true, data });
const ref = (key, name) => ({ tapestryKey: key, name });
const wordRow = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });
const CONCEPT = { tapestryKey: DOG, name: 'dog', names: { singular: 'dog', plural: 'dogs' }, description: null, hasSuperset: true, own: true, firmware: false, nameKeyed: false, authorAs: 'assistant', counts: { elements: 4, sets: 3, properties: 3, leftOut: 0 }, placement: { reading: 'reaches-word', chain: [ref(WORD, 'word')], steps: [] } };

// ── the rows of each list ──
const ELEMENTS = ['alba', 'bruno', 'cleo', 'dora'].map((name, i) => ({ ...wordRow(k(20 + i), name), sets: [ref(SHOW, 'show dogs')] }));
const OUTCOMES = ['passes', 'fails', 'unchecked'];
/** The checks of ELEMENTS: one of each mark, and the last element with no check of this concept. */
const checksIn = (q) => q.getAll('nodes').map((node) => {
    const outcome = OUTCOMES[ELEMENTS.findIndex((e) => e.tapestryKey === node)];
    return { node, element: true, built: true, builtAt: null, json: 'held', checks: outcome ? [{ schema: ref(k(60), 's'), concept: { ...ref(DOG, 'dog'), key: 'dog' }, outcome, cause: outcome === 'unchecked' ? 'not-built' : null, problem: null, findings: [] }] : [] };
});
const checksOf = (q) => ok({ concept: DOG, pov: POV, schemas: [ref(k(60), 'JSON schema for the concept of dogs')], elements: checksIn(q) });

const SETS = [
  { ...wordRow(k(40), 'superset for dogs'), superset: true, inside: [], elements: 4 },
  { ...wordRow(SHOW, 'show dogs'), superset: false, inside: [ref(k(40), 'superset for dogs')], elements: 2 },
  { ...wordRow(k(42), 'working dogs'), superset: false, inside: [ref(k(40), 'superset for dogs')], elements: 0 },
];
const setLinks = () => ok({ concept: DOG, sets: SETS.map((s) => ({ tapestryKey: s.tapestryKey, kind: s.superset ? 'superset' : 'set', core: s.superset, deleteRefused: s.superset ? 'superset' : null, linkRefused: null, links: s.inside.map((p) => ({ parent: p.tapestryKey, firmware: false, peer: null })) })) });

const from = (name) => ({ concept: ref(k(70), name), start: ref(k(71), `superset for ${name}`) });
const property = (n, name, o) => ({ ...wordRow(k(n), name), type: 'string', required: false, description: null, parents: [], valuesFrom: [], primary: false, ...o });
const PROPERTIES = [property(50, 'age', { type: 'integer' }), property(51, 'breed', { required: true, valuesFrom: [from('dog breed')] }), property(52, 'color', { required: null, valuesFrom: [from('color')] }), property(53, 'name', { required: true })];

const end = (n, name) => ({ ...ref(k(n), name), element: true });
const relationship = (from, type, to, listedBy) => ({ type, from, to, listedBy });
const RELATIONSHIPS = [
  relationship(end(20, 'alba'), 'IS_A_FRIEND_OF', end(21, 'bruno'), []),
  relationship(end(21, 'bruno'), 'IS_A_FRIEND_OF', end(22, 'cleo'), [{ ...ref(k(80), 'concept graph for dogs'), role: 'conceptGraph' }]),
];

// Every node of the graph: three words with a mark each, and a node that is no word, which has none.
const node = (e, kind) => ({ ...wordRow(e.tapestryKey, e.name), labels: ['TapestryNode'], kind, workedOutName: null, concepts: kind === 'word' ? [ref(DOG, 'dog')] : [], description: null });
const NODES = [...ELEMENTS.slice(0, 3).map((e) => node(e, 'word')), node(ref(k(90), 'kennel club'), 'outside')];
/** graph check-nodes: the checks of ELEMENTS, each beside its row. */
const nodeChecks = (q) => ok({ pov: POV, entries: checksIn(q).map((e) => ({ ...e, element: undefined, word: true, row: NODES.find((n) => n.tapestryKey === e.node) })) });

// The three lists of the whole graph's Health Audit.
const FITS = { outcome: 'passes', cause: null };
const schemaOf = (n, name, match) => ({ tapestryKey: k(n), name, key: name, firmware: false, hasSuperset: true, schemas: [{ tapestryKey: k(n + 10), name: `JSON schema for ${name}`, tapestryJson: FITS, usable: { ...FITS, problem: null }, propertyTree: { ...FITS, primaryProperties: [k(1)] }, propertyTreeMatch: { ...FITS, blockedBy: null, unreadable: 0, differences: { schema: 0, tree: 0, type: 0 }, ...match }, fields: { named: 3, held: 3 } }] });
const SCHEMAS = [schemaOf(100, 'cat', null), schemaOf(101, 'dog', { outcome: 'fails', cause: 'differs', differences: { schema: 2, tree: 0, type: 0 } }), schemaOf(102, 'pet', { outcome: 'fails', cause: 'no-section' })];
const statusRow = (e, reduced) => ({ tapestryKey: e.tapestryKey, name: e.name, kind: 'word', concepts: [0], orphan: false, key: 'unique', holders: 1, reduced });
const STATUS = ELEMENTS.map((e, i) => statusRow(e, i === 0 || i === 3));
const statusOf = () => ok({ pov: POV, total: 4, words: 4, reduced: 2, orphans: { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 }, keys: { outcome: 'passes', missing: 0, shared: 0, sharers: 0 }, listed: true, concepts: [ref(DOG, 'dog')], rows: STATUS });
/** What a check of each word of STATUS answers: `of` has one answer for each. */
const answersOf = (q, of) => ok({ pov: POV, entries: q.getAll('nodes').map((node) => ({ node, ...of[STATUS.findIndex((r) => r.tapestryKey === node)] })) });
const VALIDATIONS = [{ outcome: 'passes', causes: [], concepts: [] }, { outcome: 'fails', causes: ['does-not-fit'], concepts: [ref(DOG, 'dog')] }, { outcome: 'passes', causes: [], concepts: [] }, { outcome: null, causes: [], concepts: [] }];
const REDUCTIONS = [{ state: 'reduced', part: null, atoms: { count: 2, current: true }, reasons: [] }, { state: 'ready', part: null, atoms: null, reasons: [] }, { state: 'not-ready', part: null, atoms: null, reasons: [{ reason: 'no-json', names: [], more: 0 }] }, { state: 'reduced', part: null, atoms: { count: 2, current: false }, reasons: [] }];

const graph = (over = () => null) => (s) => {
  if (!s.includes('/graph/')) return null;
  const u = new URL(s, 'https://x.example'); const q = u.searchParams; const op = u.pathname.split('/').pop();
  const given = over(op, q);
  if (given) return given;
  switch (op) {
    case 'list-concepts': return ok({ pov: POV, concepts: [CONCEPT], total: 1, cursor: null, word: WORD });
    case 'list-elements': return ok({ pov: POV, total: ELEMENTS.length, elements: ELEMENTS, cursor: null });
    case 'check-elements': return checksOf(q);
    case 'list-sets': return ok({ pov: POV, total: SETS.length, sets: SETS, cursor: null });
    case 'list-properties': return ok({ pov: POV, total: PROPERTIES.length, properties: PROPERTIES, schemaFields: null, cursor: null });
    case 'list-validation-nodes': return ok({ node: wordRow(SHOW, 'show dogs'), pov: POV, concepts: [ref(k(3), 'set')], validationNodes: [], place: { as: 'set', concept: ref(DOG, 'dog') }, relationshipRecord: false, tapestry: false });
    case 'describe-part': return ok({ node: wordRow(SHOW, 'show dogs'), pov: POV, role: 'set', concept: ref(DOG, 'dog'), set: { parents: [ref(k(40), 'superset for dogs')], children: [], indirectCount: 0 } });
    case 'list-nodes': return ok({ pov: POV, wordKey: WORD, total: NODES.length, matched: NODES.length, offset: 0, nodes: NODES, bound: 50000, held: NODES.length, listed: true });
    case 'list-labels': return ok({ pov: POV, labels: [{ label: 'TapestryNode', count: 4 }], bound: 50000, stored: false });
    case 'check-nodes': return nodeChecks(q);
    case 'check-json-schemas': return ok({ pov: POV, total: SCHEMAS.length, concepts: SCHEMAS, cursor: null });
    case 'list-node-status': return statusOf();
    case 'check-validation': return answersOf(q, VALIDATIONS);
    case 'check-reduction-states': return answersOf(q, REDUCTIONS);
    case 'list-concept-relationships': return ok({ pov: POV, total: RELATIONSHIPS.length, relationships: RELATIONSHIPS, cursor: null });
    case 'list-set-links': return setLinks();
    default: return null;
  }
};

/** Renders `start` and gives the tree and `given()`, what the list's rows gave the layer last. */
async function on(start, opts, fn) {
  let last = null;
  const app = await mountExplorer({
    start, width: 1440, ...opts, answer: graph(opts.over || undefined),
    stubs: () => ({ 'skins/Loom': { __esModule: true, default: (props) => { if (/tr/.test(props.rows)) last = props; return null; } } }),
  });
  try { await settle(app); return await fn(app, () => app.env.tree, () => last); } finally { app.cleanup(); }
}
/** Presses "Preview" on row `i`, as a browser does: the event names the control. */
async function preview(app, tree, i) {
  all(tree(), (n) => n.type === 'button' && flat(n) === WORDS.X69)[i].props.onClick({ currentTarget: { isConnected: true, focus() {}, closest: () => null }, preventDefault() {} });
  await settle(app);
}
/** The list: the last table of its page, since Node Reduction has one of its own above. */
const table = (tree) => byClass(tree, 'explorer-table').pop();
const bodyRows = (tree) => all(all(table(tree), (n) => n.type === 'tbody')[0], (n) => n.type === 'tr');
/** The rows of the list, without a row that one of them opened under itself. */
const mainRows = (tree) => bodyRows(tree).filter((r) => r.children.some((c) => c && c.type === 'th'));
const cells = (tr) => tr.children.filter((c) => c && typeof c === 'object');
const reads = (tr) => cells(tr).map(flat);

/** Whether each thread passes over exactly the rows whose words say so. `first` and `second` read a row's cells. */
function agrees(tree, given, first, second, what) {
  assert(given, `${what}: the list gives the layer its rows`);
  const rows = mainRows(tree);
  same(given.over.length, rows.length, `${what}: a fact for each row`);
  same([given.threads, given.always], [[true, true], true], `${what}: both threads run down the list`);
  rows.forEach((r, i) => {
    const said = reads(r);
    const want = [first, second].flatMap((says, n) => (says(said) ? [n] : []));
    same(given.over[i], want, `${what}: the threads over the row that reads ${show(said)}`);
  });
  return given.over;
}

const SHEET = read('ui/src/pages/explorer/explorer.css');
const FOLDS = [[320, 1], [860, 1], [861, 0], [1440, 0]];
/** The list folds with the page's one column, and a folded row reads `want`. */
async function folds(at, over, i, want) {
  for (const [width, n] of FOLDS) await on(at, { width, over }, (app, tree) => same(byClass(tree(), 'explorer-table-folded').length, n, `${at} at ${width}`));
  await on(at, { width: 390, over }, (app, tree, given) => {
    same(reads(mainRows(tree())[i]), want, 'a folded row');
    assert(cells(mainRows(tree())[i]).every((c) => c.props.role), 'each cell names its role');
    same(given().over.length, mainRows(tree()).length, 'and the layer still has a fact for each row');
  });
}

// ── The rules, and the drawing ────────────────────────────────────────────────────────────────────────────────────

test('LT1 [AC1, AC3]: a list that asks for it has both threads in both looks, and a thread over no row runs under them all', () => {
  const rows = [0, 1].map((i) => ({ top: i * 49, bottom: i * 49 + 44, left: 0, width: 500 }));
  const cls = (svg) => [...svg.matchAll(/<path class="([^"]*)"/g)].map((m) => m[1]);
  const none = { rows, over: [[], []], threads: [true, true] };
  same(cls(lib().drawing('2', { ...none, always: true })), ['t0', 't0'], 'Linen: two pale lines');
  same(cls(lib().drawing('2', { ...none, over: [[1], []], always: true })), ['t0', 't0', 't2'], 'Linen: one violet');
  same(lib().drawing('2', none), '', 'a list that does not ask is as it was');
  same(cls(lib().drawing('1', { ...none, always: true })), ['t1', 't2', 'slab white', 'slab white'], 'Kilim: both behind the bars');
});

test('LT2 [AC3, AC4]: what is not known passes over nothing, and never stops the other rows', () => {
  const { markThreads } = lib();
  same(markThreads(['passes', undefined, 'fails', null, 'unchecked']), { over: [[0], [], [1], [], []], threads: [true, true], always: true }, 'marks');
  same(markThreads([]), { over: [], threads: [true, true], always: true }, 'no rows');
});

// ── The lists ─────────────────────────────────────────────────────────────────────────────────────────────────────

const ELEMENTS_AT = `/explorer/concept/${DOG}/elements`;
const passes = (said) => said.some((t) => t.startsWith(WORDS.W3[0]));
const fails = (said) => said.some((t) => t.startsWith(WORDS.W3[1]));

test('LT3 [AC2, AC4]: a concept\'s Elements: the first thread is over "Passes" and the second over "Fails"; until the marks are in, or where they fail, both are under every row', async () => {
  await on(ELEMENTS_AT, {}, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'Elements'), [[0], [1], [], []], 'the four rows'));
  await on(ELEMENTS_AT, { over: (op) => (op === 'check-elements' ? new Promise(() => {}) : null) }, (app, tree, given) => {
    assert(reads(mainRows(tree())[0]).includes(WORDS.X104[0]), 'the rows read "Checking…"');
    same(agrees(tree(), given(), passes, fails, 'waiting'), [[], [], [], []], 'nothing known');
  });
  await on(ELEMENTS_AT, { over: (op) => (op === 'check-elements' ? jsonResp(500, { success: false }) : null) }, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'failed'), [[], [], [], []], 'nothing known'));
  await on(ELEMENTS_AT, { over: (op) => (op === 'check-elements' ? ok({ concept: DOG, pov: POV, schemas: [], elements: [] }) : null) }, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'no JSON Schema'), [[], [], [], []], 'no column of marks'));
});

test('LT4 [AC5]: a concept\'s Elements fold with the page\'s one column, and a bar says which sets it names', async () => {
  await folds(ELEMENTS_AT, null, 0, ['alba', `${WORDS.X102[1]} show dogs`, WORDS.W3[0], WORDS.X69]);
});

test('LT5 [AC6]: an open preview\'s row is the dark bar, and another order closes the sheet of a folded list', async () => {
  for (const width of [1440, 390]) {
    await on(ELEMENTS_AT, { width }, async (app, tree, given) => {
      await preview(app, tree, 1);
      same(given().tone, ['white', 'black', 'white', 'white'], `at ${width}`);
      same(byClass(tree(), 'explorer-preview-sheet').length, width === 390 ? 1 : 0, 'a sheet only in one column');
      if (width !== 390) return;
      await press(app.env, all(table(tree()), (n) => has(n, 'explorer-sort'))[0]);
      await settle(app);
      same(byClass(tree(), 'explorer-preview-sheet').length, 0, 'its row moved');
    });
  }
});

test('LT6 [AC5]: only a table whose rows are not folded keeps 640 px in a tab\'s narrow box', () => {
  const rule = /@container \(max-width: 639px\) \{([^{]*)\{\s*min-width: 640px;/.exec(SHEET);
  same(rule && rule[1].split(',').map((s) => s.trim()), ['.explorer .explorer-columns-tabs .explorer-scroll > .explorer-table:not(.explorer-table-folded)', '.explorer .explorer-columns-tabs .explorer-compared-scroll > .explorer-compared-table'], 'which tables keep it');
});

const SETS_AT = `/explorer/concept/${DOG}/sets?view=table`;
const inASet = (said) => said[1].replace(`${WORDS.X121[1]} `, '') !== WORDS.X148;
const holdsSome = (said) => Number(said[2].replace(`${WORDS.X121[2]} `, '').replace(/,/g, '')) > 0;

test('LT7 [AC2, AC5]: a concept\'s Sets: the first thread is over a row that names a set under "Sits inside", the second over one with an element directly in it; and they fold', async () => {
  await on(SETS_AT, {}, (app, tree, given) => same(agrees(tree(), given(), inASet, holdsSome, 'Sets'), [[0, 1], [1], [0]], 'the rows'));
  await folds(SETS_AT, null, 0, ['show dogs', `${WORDS.X121[1]} superset for dogs`, `${WORDS.X121[2]} 2`, WORDS.X69, 'Change where show dogs sits Delete show dogs…']);
});

test('LT8 [AC7]: a card under a row of Sets is no row of the drawing, in columns and folded, and its size is watched', async () => {
  for (const width of [1440, 390]) {
    await on(SETS_AT, { width }, async (app, tree, given) => {
      await press(app.env, all(tree(), (n) => n.type === 'button' && flat(n) === 'Change where show dogs sits')[0]);
      await settle(app);
      const drawnRows = bodyRows(tree()).filter((r) => r.props['data-row'] !== undefined);
      same([bodyRows(tree()).length, drawnRows.length, byClass(tree(), 'explorer-row-under').length], [4, 3, 1], `at ${width}: a card, and three rows`);
      assert(mainRows(tree()).every((r, i) => r === drawnRows[i]), 'the rows of the list');
      same([given().rows, given().moves], [':scope > table > tbody > tr[data-row]', ':scope > table'], 'what the layer looks for');
      agrees(tree(), given(), inASet, holdsSome, 'with a card open');
    });
  }
});

const PROPERTIES_AT = `/explorer/concept/${DOG}/properties`;
const required = (said) => said[2].replace(`${WORDS.X116[2]} `, '') === WORDS.X118[0];
const hasValues = (said) => said[4].replace(`${WORDS.X116[4]} `, '') !== WORDS.X118[2];

test('LT9 [AC2, AC5]: a concept\'s Properties: the first thread is over "Yes" under "Required", the second over a row that names a concept under "Takes its values from"; and they fold', async () => {
  await on(PROPERTIES_AT, {}, (app, tree, given) => same(agrees(tree(), given(), required, hasValues, 'Properties'), [[], [0, 1], [1], [0]], 'the rows'));
  await folds(PROPERTIES_AT, null, 1, ['breed', 'text (string)', `${WORDS.X116[2]} ${WORDS.X118[0]}`, '', `${WORDS.X116[4]} dog breed`, WORDS.X69]);
});

const RELATIONSHIPS_AT = `/explorer/concept/${DOG}/relationships`;
const classThread = (said) => said[3].replace(`${WORDS.X112[3]} `, '') === WORDS.X113[3];
const never = () => false;

test('LT10 [AC2, AC5]: a concept\'s Relationships: the first thread is over "the class thread" under "Listed by", the second over no row; and they fold', async () => {
  await on(RELATIONSHIPS_AT, {}, (app, tree, given) => same(agrees(tree(), given(), classThread, never, 'Relationships'), [[0], []], 'the rows'));
  await folds(RELATIONSHIPS_AT, null, 0, ['alba', 'IS_A_FRIEND_OF', `${WORDS.X112[2]} bruno`, `${WORDS.X112[3]} ${WORDS.X113[3]}`, WORDS.X69]);
});

const SET_AT = `/explorer/node/${SHOW}`;

test('LT11 [AC2, AC4, AC5]: the elements in a set, on the set\'s page, are as a concept\'s Elements; and they fold', async () => {
  await on(SET_AT, {}, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'a set'), [[0], [1], [], []], 'the rows'));
  await on(SET_AT, { over: (op) => (op === 'check-elements' ? new Promise(() => {}) : null) }, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'waiting'), [[], [], [], []], 'nothing known'));
  await folds(SET_AT, null, 0, ['alba', `${WORDS.X102[1]} show dogs`, WORDS.W3[0]]);
});

test('LT12 [AC2, AC4]: every node of the graph, over \"Passes\" and \"Fails\"; a node that is no word has neither, and no row has one until its mark is in', async () => {
  await on('/explorer/nodes', {}, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'Nodes'), [[0], [1], [], []], 'the rows'));
  await on('/explorer/nodes', { over: (op) => (op === 'check-nodes' ? new Promise(() => {}) : null) }, (app, tree, given) => same(agrees(tree(), given(), passes, fails, 'waiting'), [[], [], [], []], 'nothing known'));
  await on('/explorer/nodes', { width: 390 }, (app, tree) => same(byClass(tree(), 'explorer-table-folded').length, 0, 'the list keeps its columns on a phone'));
});

test('LT13 [AC2]: the nodes of a tapestry, over the two words under \"In by\" that say what lists them; an entry the graph lacks reads as in the tapestry\'s list', async () => {
  const [, list, concept, thread] = WORDS.X173;
  await on(`/explorer/nodes?graph=${keys.physics}`, {}, (app, tree, given) => {
    const over = agrees(tree(), given(), (said) => said.includes(list), (said) => said.includes(concept), 'a tapestry');
    const rows = mainRows(tree()).map(reads);
    const at = rows.findIndex((r) => r[0].startsWith('Not in this graph'));
    same(over[at], [0], 'an entry that is not in the graph');
    same(rows.map((r) => r.includes(thread)), over.map((o) => o.length === 0), 'only a node along a class thread has neither');
  });
});

const AUDIT = '/explorer/health-audit';
const holding = (name) => ({ over: (op) => (op === name ? new Promise(() => {}) : null) });

test('LT14 [AC2]: the JSON Schemas of the graph, over \"Match\" and \"Differs\" in the last column, and over no other', async () => {
  const last = (words) => (said) => said[said.length - 1].startsWith(words);
  await on(`${AUDIT}/json-schemas`, {}, (app, tree, given) => same(agrees(tree(), given(), last(WORDS.HA30[5]), last(WORDS.HA30[6]), 'JSON Schemas'), [[1], [], [0]], 'the problems first'));
});

test('LT15 [AC2, AC4]: Node Status, over \"Passes\" once a word is checked and over \"Reduced\" at once; a row can have both', async () => {
  const reduced = (said) => said[4] === WORDS.HA49[8];
  await on(`${AUDIT}/node-status`, {}, (app, tree, given) => same(agrees(tree(), given(), passes, reduced, 'Node Status'), [[], [0, 1], [0], [1]], 'the problem first'));
  await on(`${AUDIT}/node-status`, holding('check-validation'), (app, tree, given) => same(agrees(tree(), given(), passes, reduced, 'waiting'), [[1], [], [], [1]], 'validation is not known'));
});

test('LT16 [AC2, AC4]: Node Reduction, over the states \"Reduced\" and \"Ready\" once a word is checked; a word whose Atoms are out of date has neither', async () => {
  const state = (words) => (said) => said[1] === words;
  await on(`${AUDIT}/node-reduction`, {}, (app, tree, given) => {
    const over = agrees(tree(), given(), state(WORDS.HA69[0]), state(WORDS.HA69[2]), 'Node Reduction');
    same(over.flat().sort(), [0, 1], 'one of each');
    assert(mainRows(tree()).some((r) => reads(r)[1] === WORDS.HA69[1]), 'and one that reads as out of date');
  });
  await on(`${AUDIT}/node-reduction`, holding('check-reduction-states'), (app, tree, given) => same(agrees(tree(), given(), state(WORDS.HA69[0]), state(WORDS.HA69[2]), 'waiting'), [[], [], [], []], 'nothing known'));
});

// ── What the threads leave the columns in Kilim ───────────────────────────────────────────────────────────────────

const KILIM = read('ui/src/skins/kilim.css');
/** The body of Kilim's one @container of this condition that holds `part`. */
const inBox = (condition, part) => {
  const found = KILIM.split('\n@container ').slice(1).map((b) => b.slice(0, b.indexOf('\n}'))).filter((b) => b.startsWith(`${condition} {`) && b.includes(part));
  same(found.length, 1, `one @container ${condition} with ${part}`);
  return found[0];
};

test('LT17 [AC9]: in Kilim a property\'s controls keep their own column in a box over 800 px, where the cells after the name stand closer and the name keeps its room', () => {
  assert(/controls-col \{\s*display: none;/.test(inBox('(max-width: 800px)', '.explorer-property-controls-col')), 'they go under the name from 800 px down');
  same((KILIM.match(/\.explorer-property-controls-col \{\s*display: none;/g) || []).length, 1, 'and no other rule of the skin puts them there');
  const wide = inBox('(width > 800px) and (width <= 1060px)', '.explorer-table-properties');
  assert(/:is\(\.explorer-table-close, \.explorer-table-properties\) > :is\(thead, tbody\) > tr > :is\(th, td\):not\(:first-child, :last-child\) \{\s*padding-inline: var\(--space-1\);/.test(wide), 'the cells after the name stand closer');
  for (const list of ['close', 'properties']) assert(new RegExp(`\\.explorer-table-${list} > tbody > tr > th \\{\\s*min-width: \\d+cqi;`).test(wide), `the name's cell has a least width in ${list}`);
  assert(!wide.includes('concepts'), 'the concepts lists are as they were');
  assert(read('ui/src/pages/explorer/PropertiesTable.jsx').includes("tableClass={controls ? 'explorer-table-properties' : null}"), 'Properties asks for it where it has the column');
});

test('LT18 [AC9]: in Kilim the slant of a bar takes no more than its own width from a last column of words, and nothing from the concepts lists', () => {
  const box = inBox('(width > 800px) and (width <= 900px)', '.explorer-table-wide');
  assert(/\.explorer-table-wide:not\(\.explorer-concepts-table\) > tbody > tr > td:last-child:not\(\.explorer-cell-preview\) \{\s*padding-right: var\(--tp-slant\);/.test(box), 'the last cell ends where the slant begins');
});

async function run() {
  console.log('\ntapestry-explorer-finish #21: bars and threads on the lists of the shared table');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\ntapestry-explorer-list-threads: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
