'use strict';
/**
 * A concept's tab "Health Audit", rendered.
 *
 *   Story: engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.md
 *   ADR:   engineering-team/decisions/concept-health-audit/0001-one-read-checks-a-concept.md (Decisions 4 to 6, Amendment 1)
 *   Plan:  engineering-team/stories/concept-health-audit/1-core-nodes-orphans-and-property-tree.test-plan.md (HU1-HU9)
 *
 * Stack-free. Mounts ConceptHealthAudit.jsx in Node through test/helpers/jsxRender.js, with a stand-in router and fake
 * answers of graph check-concept. What each fault reads is test/concept-health-audit-lib.test.js's; here, that the tab
 * draws it. The words are written out from the ADR's table, so a test fails on the tab and not on a missing word.
 *
 *   HU1 [AC1] the tab stands ninth, after "Graphical View", at its own address, with its route; a header with no superset
 *       keeps two tabs
 *   HU2 [AC1, AC7] it sends one read, graph check-concept with the tapestryKey in the address and pov=everyone, a GET
 *   HU3 [AC2] the answer comes first, with its mark, above the six rows in order; the last three have no mark
 *   HU4 [AC3 to AC6] a concept with faults: each reason and each link, as the pure module gives them, on its own row
 *   HU5 [AC4, AC7] a long list is folded under "Show details", closed at first; open, each orphan links to its page
 *   HU6 [AC5] two JSON Schemas are told apart by name, each a link to its page
 *   HU7 [AC7] while it reads: "Checking…", no answer, no mark, and "Check again" can't be pressed; pressed later, it reads
 *       again, shows no old answer meanwhile, then the new one
 *   HU8 [AC7] a failed read, or an answer it can't read, shows the failure and no mark; "Try again" reads again; 401 and
 *       403 go to the gate
 *   HU9 [AC6, AC7] no button changes the graph: "Check again" and "Show details" are the only ones
 *
 * EXPECTED NOW (pre-implementation): HU1 to HU9 FAIL. There is no ui/src/pages/explorer/ConceptHealthAudit.jsx, no route
 * health-audit under a concept, and Tabs.jsx draws eight tabs.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const TAB = path.join(EXPLORER, 'ConceptHealthAudit.jsx');
const { WORDS, SHOW_DETAILS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DOG = key(1);
const ROWS = ['Core nodes', 'Orphans', 'JSON Schema and property tree', 'Validation', 'Uniqueness', 'Reduction'];
const MARKS = WORDS.W3; // Passes, Fails, Could not be checked
const NO_FIX = "The Explorer can't fix this yet.";

// ── graph check-concept's answers, by hand (ADR Decision 1) ──
const PASS = { outcome: 'passes', cause: null };
const MATCH = { ...PASS, blockedBy: null, unreadable: 0, differences: [] };
const schema = (n, over = {}) => ({ tapestryKey: key(n), name: `JSON schema ${n}`, tapestryJson: PASS, usable: { ...PASS, problem: null }, propertyTree: { ...PASS, primaryProperties: [key(4)] }, propertyTreeMatch: MATCH, jsonTag: 'same', ...over });
const answerOf = (checks) => {
  const outs = [checks.coreNodes, checks.orphans, checks.propertyTree].map((r) => r.outcome);
  return {
    concept: { tapestryKey: DOG, name: 'dog', key: 'dog', byAssistant: true }, pov: { name: 'everyone', observer: null, cutoff: null, scored: null },
    answer: { outcome: outs.includes('fails') ? 'fails' : outs.includes('unchecked') ? 'unchecked' : 'passes', notPassing: outs.filter((o) => o !== 'passes').length, total: 3 }, ...checks,
  };
};
const SOUND = { coreNodes: { ...PASS, missing: [] }, orphans: { ...PASS, judged: 13, count: 0, nodes: [], wordAlone: 0 }, propertyTree: { ...PASS, schemas: [schema(3)] } };
const GOOD = answerOf(SOUND);
const LOST = Array.from({ length: 40 }, (_, i) => ({ tapestryKey: key(100 + i), name: `lost set ${String(i).padStart(2, '0')}`, address: null, author: null, own: true, as: 'set' }));
const FAULTY = answerOf({
  coreNodes: { outcome: 'fails', cause: 'missing', missing: ['conceptGraph'] },
  orphans: { outcome: 'fails', cause: 'no-concept', judged: 52, count: 40, nodes: LOST, wordAlone: 2 },
  propertyTree: { outcome: 'fails', cause: 'schemas', schemas: [
    schema(3, { jsonTag: 'differs', propertyTreeMatch: { ...MATCH, outcome: 'fails', cause: 'differs', differences: [{ path: 'dog.age', only: null, schemaType: 'number', treeType: 'string' }] } }),
  ] },
});
/** Two JSON Schemas that both match (ADR graph-health-audit/0001 Decision 3). */
const TWO = answerOf({ ...SOUND, propertyTree: { outcome: 'fails', cause: 'several-schemas', changeRefused: null, schemas: [schema(3), schema(9)] } });
const UNCHECKED = answerOf({ ...SOUND, propertyTree: { outcome: 'unchecked', cause: 'no-schema-node', schemas: [] } });

function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}

/** The tab, open on dog. `replies` are the read's answers in turn, the last one repeated: { status, data } or { hold }. */
async function open({ replies = [{ data: GOOD }], search = '?route=concepts' } = {}) {
  assert(fs.existsSync(TAB), 'ui/src/pages/explorer/ConceptHealthAudit.jsx does not exist yet (ADR concept-health-audit/0001 Decision 4)');
  const calls = [];
  const statusSeen = [];
  const fetchFn = async (url, init = {}) => {
    const u = new URL(url, 'https://home.example');
    const reply = replies[Math.min(calls.length, replies.length - 1)];
    calls.push({ path: u.pathname, query: Object.fromEntries(u.searchParams), method: init.method || 'GET' });
    if (reply.hold) await reply.hold;
    const status = reply.status || 200;
    const body = status === 200 ? { success: true, data: reply.data } : { success: false, error: 'no', code: 'failed' };
    return { ok: status === 200, status, headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body) };
  };
  const restore = install({ fetch: fetchFn, window: { addEventListener() {}, removeEventListener() {} }, document: { activeElement: null } });
  // The page's context, one object as long as the page stands, as ConceptPage keeps it.
  const context = { concept: { key: DOG, name: 'dog' }, role: 'owner', onReadStatus: (s) => statusSeen.push(s) };
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        __esModule: true,
        Link: ({ to, children, state, replace, ...p }) => h('a', { ...p, href: to }, children),
        NavLink: ({ to, children, className, end, ...p }) => h('a', { ...p, href: to }, children),
        Navigate: () => null,
        Outlet: () => null,
        useLocation: () => ({ pathname: `/explorer/concept/${DOG}/health-audit`, search, state: null }),
        useParams: () => ({ key: DOG }),
        useOutletContext: () => context,
        useNavigate: () => () => {},
        useSearchParams: () => [new URLSearchParams(search), () => {}],
      },
    }),
  });
  const settle = async () => { await env.settle(); await sleep(3); await env.settle(); await sleep(1); await env.settle(); };
  try {
    await env.mount(env.h(env.load(TAB).default));
    await settle();
  } catch (e) { restore(); throw e; }
  return { env, calls, statusSeen, settle, cleanup: restore };
}
const page = (p) => text(p.env.tree).replace(/\s+/g, ' ').trim();
const links = (n) => all(n, (x) => x.type === 'a').map((x) => [text(x).trim(), String(x.props.href).split('?')[0]]);
const buttons = (p) => all(p.env.tree, (n) => n.type === 'button');
const buttonOf = (p, words) => buttons(p).find((n) => text(n).trim() === words);
/** How often each mark's word stands on the page, in the order W3 gives them. */
const marks = (p) => MARKS.map((w) => page(p).split(w).length - 1);
/** The smallest element that holds a row's label and, for a row with a mark, that mark: its list item. */
function rowOf(p, label) {
  // A row may link to the "Core nodes" tab, whose words are another row's label.
  const own = (n) => text(n).split('Open Core nodes').join('');
  const at = all(p.env.tree, (n) => n.type === 'li' && own(n).includes(label)).filter((n) => ROWS.every((r) => r === label || !own(n).includes(r)));
  assert(at.length >= 1, `the row "${label}" is an item of a list; the page reads ${show(page(p)).slice(0, 500)}`);
  return at[0];
}

test('HU1 [AC1]: the tab stands ninth, after "Graphical View", at /explorer/concept/{key}/health-audit, and its route draws the tab; the other eight keep their words and addresses; a header with no superset keeps its two tabs', async () => {
  const p = await open();
  try {
    const kids = p.env.load(path.join(EXPLORER, 'explorerRoutes.jsx')).default.find((r) => r.path === 'concept/:key').children;
    const i = kids.findIndex((r) => r.path === 'health-audit');
    assert(i > 0 && kids[i - 1].path === 'graphical' && kids[i + 1].path === '*', show(kids.map((r) => r.path)));
    const Tabs = p.env.load(path.join(EXPLORER, 'Tabs.jsx')).default;
    await p.env.mount(p.env.h(Tabs, { conceptKey: DOG, title: 'dog' }));
    const want = [...WORDS.X177, 'Graphical View', 'Health Audit'].map((w, n) => [w, `/explorer/concept/${DOG}${['', '/elements', '/sets', '/properties', '/core', '/relationships', '/pictures', '/graphical', '/health-audit'][n]}`]);
    assert(same(links(p.env.tree), want), `want ${show(want)}; got ${show(links(p.env.tree))}`);
    await p.env.mount(p.env.h(Tabs, { conceptKey: DOG, title: 'dog', noSuperset: true }));
    assert(links(p.env.tree).length === 2, 'two tabs with no superset');
  } finally { p.cleanup(); }
});

test('HU2 [AC1, AC7]: opening the tab sends one read, a GET of graph check-concept with the tapestryKey the address names, from everyone\'s point of view, and nothing by name', async () => {
  const p = await open();
  try {
    assert(same(p.calls, [{ path: '/api/tapestry/graph/check-concept', query: { concept: DOG, pov: 'everyone' }, method: 'GET' }]), show(p.calls));
  } finally { p.cleanup(); }
});

test('HU3 [AC2]: the answer stands first with its mark, then how many checks aren\'t built, then the six rows in order; the first three have the mark of their check, and the last three read "Not built yet" with none', async () => {
  for (const [data, line, counts] of [
    [GOOD, 'All 3 checks pass.', [4, 0, 0]],
    [FAULTY, "3 of 3 checks don't pass.", [0, 4, 0]],
    [UNCHECKED, "1 of 3 checks doesn't pass.", [2, 0, 2]],
  ]) {
    const p = await open({ replies: [{ data }] });
    try {
      const said = page(p);
      const order = [line, "3 more checks aren't built yet.", ...ROWS].map((w) => said.indexOf(w));
      assert(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), `in order: ${show(order)}; the page reads ${show(said).slice(0, 700)}`);
      assert(said.lastIndexOf(MARKS[data.answer.outcome === 'passes' ? 0 : data.answer.outcome === 'fails' ? 1 : 2], order[1]) >= 0, 'the answer has its mark');
      assert(same(marks(p), counts), `${line}: the answer's mark and three checks': want ${show(counts)} of ${show(MARKS)}; got ${show(marks(p))}`);
      for (const r of ROWS.slice(3)) {
        const t = text(rowOf(p, r));
        assert(t.includes('Not built yet') && !MARKS.some((m) => t.includes(m)), `${r}: ${show(t)}`);
      }
    } finally { p.cleanup(); }
  }
});

test('HU4 [AC3 to AC6]: each row draws its reasons and its links: the role with no node and "Open Core nodes"; how many orphans, and those in word alone; the fields that differ, "Open Properties", what the next change does, and "Open Stored JSON" for a json tag node that differs; "The Explorer can\'t fix this yet." on the two it holds for', async () => {
  const p = await open({ replies: [{ data: FAULTY }] });
  try {
    const row = (label) => { const n = rowOf(p, label); return [text(n).replace(/\s+/g, ' '), links(n)]; };
    const [core, coreLinks] = row('Core nodes');
    for (const w of ['7 of its 8 core nodes are here.', 'concept graph: no node with a tapestryKey holds this role', NO_FIX]) assert(core.includes(w), `Core nodes reads ${show(w)}; got ${show(core)}`);
    assert(same(coreLinks, [['Open Core nodes', `/explorer/concept/${DOG}/core`]]), show(coreLinks));
    const [orphans] = row('Orphans');
    for (const w of ['40 of its 52 core nodes, sets and properties are elements of no concept.', '2 are elements of the concept word alone. The graph rules report them.', NO_FIX]) assert(orphans.includes(w), `Orphans reads ${show(w)}; got ${show(orphans)}`);
    const [tree, treeLinks] = row('JSON Schema and property tree');
    for (const w of ['1 field differs.', 'The next change to a property there brings the two in line.', 'The json tag node holds a different JSON Schema. This check goes by the Tapestry LMDB.']) assert(tree.includes(w), `the tree reads ${show(w)}; got ${show(tree)}`);
    assert(!tree.includes(NO_FIX), 'a change to a property mends it');
    assert(!page(p).includes('**'), 'the name in bold is drawn bold, with no mark of it');
    for (const l of [['Open Properties', `/explorer/concept/${DOG}/properties`], ['Open Stored JSON', `/explorer/node/${key(3)}`]]) assert(treeLinks.some((x) => same(x, l)), `${show(l)} in ${show(treeLinks)}`);
    const stored = all(p.env.tree, (n) => n.type === 'a' && text(n).trim() === 'Open Stored JSON')[0].props.href;
    assert(new URL(stored, 'https://h').searchParams.get('advanced') === 'stored', stored);
  } finally { p.cleanup(); }
});

test('HU5 [AC4, AC7]: the forty orphans are folded under "Show details", closed at first; pressed, each stands with a link to its page; the field that differs is folded the same way', async () => {
  const p = await open({ replies: [{ data: FAULTY }] });
  try {
    assert(!page(p).includes('lost set 00') && !page(p).includes('dog.age'), 'closed at first');
    const fold = (label) => all(rowOf(p, label), (n) => n.type === 'button' && text(n).trim() === SHOW_DETAILS)[0];
    assert(fold('Orphans') && fold('Orphans').props['aria-expanded'] === false, 'a fold that says it is closed');
    assert(!fold('Core nodes'), 'no fold where there is nothing to fold');
    await press(p.env, fold('Orphans'));
    await p.settle();
    const got = links(rowOf(p, 'Orphans')).filter(([w]) => w.startsWith('lost set'));
    assert(got.length === 40 && same(got[39], ['lost set 39', `/explorer/node/${key(139)}`]), `forty links; got ${got.length}, ${show(got[got.length - 1])}`);
    await press(p.env, fold('JSON Schema and property tree'));
    await p.settle();
    assert(page(p).includes('dog.age: number in the JSON Schema, string in the property tree'), 'the field, in the Node reduction tab\'s words');
  } finally { p.cleanup(); }
});

test('HU6 [AC5]: of two JSON Schemas, the tab fails the check, says that a concept should have one, with "Open Core nodes", and each result stands under its name, a link to its page (ADR graph-health-audit/0001 Decision 3); a lone one is not named', async () => {
  const p = await open({ replies: [{ data: TWO }] });
  try {
    const tree = text(rowOf(p, 'JSON Schema and property tree')).replace(/\s+/g, ' ');
    for (const w of [MARKS[1], 'This concept has 2 JSON Schema nodes. A concept should have one.', NO_FIX, 'They have the same fields, with the same types.']) assert(tree.includes(w), `the tree reads ${show(w)}; got ${show(tree)}`);
    assert(links(rowOf(p, 'JSON Schema and property tree')).some((l) => same(l, ['Open Core nodes', `/explorer/concept/${DOG}/core`])), 'and links to Core nodes');
    const got = links(rowOf(p, 'JSON Schema and property tree')).filter(([w]) => w.startsWith('JSON schema '));
    assert(same(got, [['JSON schema 3', `/explorer/node/${key(3)}`], ['JSON schema 9', `/explorer/node/${key(9)}`]]), show(got));
  } finally { p.cleanup(); }
  const q = await open();
  try { assert(!page(q).includes('JSON schema 3'), 'a lone JSON Schema is not named'); } finally { q.cleanup(); }
});

test('HU7 [AC7]: while the read runs the tab reads "Checking…", with no answer, no mark and "Check again" disabled; once it is in, "Check again" sends it again, the old answer goes at once, and the new one is shown', async () => {
  let first;
  let second;
  const p = await open({ replies: [{ data: GOOD, hold: new Promise((r) => { first = r; }) }, { data: FAULTY, hold: new Promise((r) => { second = r; }) }] });
  const reading = (label) => {
    const said = page(p);
    assert(said.includes(WORDS.X104[0]), `${label}: "Checking…"; got ${show(said).slice(0, 300)}`);
    assert(same(marks(p), [0, 0, 0]) && !said.includes('checks pass') && !said.includes("n't pass"), `${label}: no answer and no mark; got ${show(said).slice(0, 300)}`);
    assert(buttonOf(p, WORDS.X280).props.disabled === true, `${label}: "Check again" can't be pressed`);
  };
  try {
    reading('first');
    first();
    await p.settle();
    assert(page(p).includes('All 3 checks pass.') && !buttonOf(p, WORDS.X280).props.disabled, 'the answer, and "Check again" can be pressed');
    await press(p.env, buttonOf(p, WORDS.X280));
    await p.settle();
    reading('again');
    second();
    await p.settle();
    assert(page(p).includes("3 of 3 checks don't pass.") && p.calls.length === 2, `the new answer, from a second read; got ${p.calls.length} reads`);
  } finally { p.cleanup(); }
});

test('HU8 [AC7]: a read that fails, or an answer with no checks in it, shows the failure and no mark or answer, and "Try again" reads again; a 401 and a 403 go to the gate', async () => {
  for (const bad of [{ status: 500 }, { data: {} }]) {
    const p = await open({ replies: [bad, { data: GOOD }] });
    try {
      const said = page(p);
      assert(same(marks(p), [0, 0, 0]) && !said.includes('checks pass'), `no mark and no answer; got ${show(said).slice(0, 300)}`);
      assert(said.includes(WORDS.X43.split('{name}')[0].trim()), `the failure panel; got ${show(said).slice(0, 300)}`);
      await press(p.env, buttonOf(p, WORDS.X33));
      await p.settle();
      assert(page(p).includes('All 3 checks pass.'), '"Try again" reads again');
    } finally { p.cleanup(); }
  }
  for (const status of [401, 403]) {
    const p = await open({ replies: [{ status }] });
    try { assert(same(p.statusSeen, [status]) && same(marks(p), [0, 0, 0]), `${status} goes to the gate; got ${show(p.statusSeen)}`); } finally { p.cleanup(); }
  }
});

test('HU9 [AC6, AC7]: with every fault on the page, its only buttons are "Show details" and "Check again", and every request it sends is a GET', async () => {
  const p = await open({ replies: [{ data: FAULTY }] });
  try {
    const names = [...new Set(buttons(p).map((n) => text(n).trim()))].sort();
    assert(same(names, [WORDS.X280, SHOW_DETAILS].sort()), show(names));
    await press(p.env, buttonOf(p, WORDS.X280));
    await p.settle();
    assert(p.calls.length === 2 && p.calls.every((c) => c.method === 'GET'), show(p.calls));
  } finally { p.cleanup(); }
});

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); passed++; } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\nconcept-health-audit: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
