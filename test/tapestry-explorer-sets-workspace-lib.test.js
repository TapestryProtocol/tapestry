'use strict';
/**
 * The sets workspace's pure rules: its address, its tree, its counts, its matching and its words (concept-sets-workspace
 * #3, Loom A12.16.d).
 *   Story: engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md (AC1 to AC7)
 *   ADR:   engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md (Decisions 2, 5 and 10)
 *   Plan:  engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.test-plan.md (WA, WL, WW, WM)
 *
 * Stack-free: it requires src/lib/explorerAddress.js and src/lib/explorerSetsWorkspace.js, and reads src/lib/explorerWords.js,
 * the words file, explorerRoutes.jsx, SetsTab.jsx and ui/vite.config.js as text. Every expected string comes from
 * product-team/guides/tapestry-explorer-design-words.md at run time.
 *
 * The fixture is the concept "pets", whose superset is Pets:
 *   Pets ─▶ Indoor, Outdoor, shared, Wild      (shared also sits inside Garden, a set outside the walk)
 *   Indoor ─▶ Cats, Dogs      Outdoor ─▶ Dogs  (Dogs has two parents)
 *   Cats ─▶ Kittens ─▶ Cats                    (a loop)
 *   Wild ─▶ Foxes                              (Wild is the superset of the concept wildlife)
 * Its eleven elements sit directly in the superset, in no set, in one set, in two sets, and deep below.
 *
 * The builders' arguments, which the ADR lists by name only, are pinned here:
 *   listTitle(selection, names, conceptName) → string
 *   listLine(selection, names, conceptName, n) → { count, sentence }   (sentence null for the superset; the count is
 *     CH413's first form with thousands by a comma, or W6's "1 element" for one, as the Explorer's counts read)
 *   emptyLine(selection, names, conceptName, total) → { title, sentence }
 *   alsoInsideLine(names) → string;  countHint(row, tally, conceptName) → string
 * where `names` are the selected sets' names in the order of the selection. A selection is { kind, keys }, kind
 * superset, none or sets. tally's total and direct may be functions or Maps; kids and others may be Maps or objects.
 *
 *   WA1  SETS_VIEWS and setsViewOf
 *   WA2  setsSelectionOf: the select tokens, in order
 *   WA3  setsPath: Tree and the superset bare; select joined by "."; view=table; every other parameter kept in place
 *   WL1  indexSets: the superset, children A to Z by name, another concept's superset from supersetOf
 *   WL2  outlineRows as the tree opens: the superset's row, the no-set row, level 1 A to Z, deeper rows closed
 *   WL3  outlineRows fully open: a set under each parent with alsoInside; a holder outside the walk; a loop row
 *   WL4  another concept's superset carries `other` and opens to its own sets
 *   WL5  the filter: matches and their paths, open, without changing `open`; the first two rows always
 *   WL6  outlineSize: every row with every set open, stopping at the cap; 10 rows and 11 either side of the box's rule
 *   WL7  tally: all, none, direct, total with sets below, each element once, cycle-safe, outside holders ignored
 *   WL8  every set's direct count equals list-sets' elements on the fixture
 *   WL9  settleSelection
 *   WL10 selectAlone and toggleSet
 *   WL11 matching
 *   WL12 modKey
 *   WL13 the word builders: CH403, CH405, CH412, CH413, CH415
 *   WL14 at word's size, totals and matching agree with a brute-force count
 *   WL15 review round 1: a loop row's hint counts its sets below; ?select=none on a concept with no elements; names
 *        that hold "**" keep it in the parts builders (countHintParts, listLineParts, emptyLineParts)
 *   WW1  WORDS holds CH400 to CH419 as the words file has them
 *   WM1  the module is pure CJS, exports Decision 5's functions, and names ADR concept-sets-workspace/0003
 *   WM2  explorerRoutes gives sets the element SetsTab, which renders SetsTable with the tab's head
 *   WM3  ui/vite.config.js aliases @tapestry/explorerSetsWorkspace and lists it in commonjsOptions.include
 *
 * EXPECTED at Test Design: WA1 to WA3 fail at the missing setsViewOf, setsSelectionOf, setsPath and SETS_VIEWS; WL1 to
 * WL14 and WM1 at the missing src/lib/explorerSetsWorkspace.js; WW1 at the missing CH400; WM2 at the route's
 * SetsTable and the missing SetsTab.jsx; WM3 at the missing alias.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerSetsWorkspace.js');
const ADDRESS = path.join(ROOT, 'src/lib/explorerAddress.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ROUTES = path.join(ROOT, 'ui/src/pages/explorer/explorerRoutes.jsx');
const SETS_TAB = path.join(ROOT, 'ui/src/pages/explorer/SetsTab.jsx');
const VITE = path.join(ROOT, 'ui/vite.config.js');
const ADR = 'ADR concept-sets-workspace/0003';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib(what) {
  assert(fs.existsSync(LIB), `${what}: src/lib/explorerSetsWorkspace.js does not exist yet (${ADR} Decision 5)`);
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(mod, name, what, where = 'explorerSetsWorkspace.js', decision = 'Decision 5') {
  assert(typeof mod[name] === 'function', `${what}: ${where} exports no function ${name} (${ADR} ${decision})`);
  return mod[name];
}
function address() {
  delete require.cache[require.resolve(ADDRESS)];
  return require(ADDRESS);
}
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}
const { fill } = wordsModule();

// ── the words file, read at run time ──────────────────────────────────────────────────────────────────────────────

let rowsCache = null;
function wordsRows() {
  if (rowsCache) return rowsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  rowsCache = rows;
  return rows;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
function words(id, column = 'Exact text') {
  const r = wordsRows().get(id);
  assert(r, `the words file has no row ${id}`);
  const q = quoted(r.cells[column]);
  assert(q.length, `the words file's row ${id} holds no quoted string`);
  return q;
}

// ── helpers that take a Map, an object or a function alike ───────────────────────────────────────────────────────

function get(m, k) {
  if (!m) return undefined;
  if (typeof m === 'function') return m(k);
  if (m instanceof Map) return m.get(k);
  return m[k];
}
const count = (m, k) => { const v = get(m, k); return v === undefined || v === null ? 0 : v; };
const size = (m) => (m instanceof Map ? m.size : m ? Object.keys(m).length : 0);
const keyOfRow = (r) => (r && typeof r === 'object' ? r.tapestryKey : r);

// ── the fixture ──────────────────────────────────────────────────────────────────────────────────────────────────

const uuid = (n) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const NAMES = ['pets', 'Pets', 'Indoor', 'Outdoor', 'shared', 'Wild', 'Cats', 'Dogs', 'Kittens', 'Foxes', 'Garden', 'wildlife'];
const K = Object.fromEntries(NAMES.map((n, i) => [n, uuid(0x100 + i)]));
const ref = (n) => ({ tapestryKey: K[n], name: n });
const PLACE = (...ns) => ns.map((n) => K[n]).join('/');

// list-sets' rows (pov everyone), in tapestryKey order.
function setRows() {
  const row = (name, superset, inside, elements) => ({
    tapestryKey: K[name], name, address: `39999:pk:${name}`, author: 'pk', own: true, superset, inside: inside.map(ref), elements,
  });
  return [
    row('Pets', true, [], 2),
    row('Indoor', false, ['Pets'], 1),
    row('Outdoor', false, ['Pets'], 2),
    row('shared', false, ['Garden', 'Pets'], 1),
    row('Wild', false, ['Pets'], 0),
    row('Cats', false, ['Indoor', 'Kittens'], 2),
    row('Dogs', false, ['Indoor', 'Outdoor'], 3),
    row('Kittens', false, ['Cats'], 1),
    row('Foxes', false, ['Wild'], 1),
  ];
}
// list-set-links' rows, with ADR Decision 4's supersetOf.
function linkRows({ wildHeader = true } = {}) {
  return setRows().map((r) => {
    const superset = r.name === 'Pets' || r.name === 'Wild';
    const supersetOf = r.name === 'Pets' ? [ref('pets')] : r.name === 'Wild' && wildHeader ? [ref('wildlife')] : [];
    return { tapestryKey: r.tapestryKey, kind: superset ? 'superset' : 'set', core: superset, deleteRefused: superset ? 'not-a-set' : null, links: [], supersetOf };
  });
}
// list-elements' rows with sets, in tapestryKey order.
const ELEMENTS = [
  ['Alpha', ['Pets']], ['Bravo', []], ['Charlie', ['Cats']], ['Delta', ['Dogs']], ['Echo', ['Cats', 'Dogs']],
  ['Foxtrot', ['Kittens']], ['Golf', ['Pets', 'shared']], ['Hotel', ['Foxes']], ['India', ['Outdoor']],
  ['Juliet', ['Indoor', 'Outdoor']], ['kilo', ['Dogs']],
];
const EK = Object.fromEntries(ELEMENTS.map(([n], i) => [n, uuid(0x900 + i)]));
function elementRows() {
  return ELEMENTS.map(([name, sets]) => ({
    tapestryKey: EK[name], name, address: `39999:pk:${name}`, author: 'pk', own: true,
    sets: sets.map((s) => ({ ...ref(s), removeRefused: null, moveRefused: null })),
  }));
}
const names = (rows) => rows.map((r) => r.name);
const SUPERSET = { kind: 'superset', keys: [] };
const NONE = { kind: 'none', keys: [] };
const SETS = (...ns) => ({ kind: 'sets', keys: ns.map((n) => K[n]) });

function index(mod, opts) {
  return fn(mod, 'indexSets', 'index')(setRows(), opts && opts.noLinks ? null : linkRows(opts), K.pets);
}
const rowNameOf = (ix, row) => {
  if (row.name) return row.name;
  const r = get(ix.byKey, row.key);
  return r ? r.name : null;
};
const summary = (ix, rows) => rows.map((r) => [r.kind, r.kind === 'none' ? null : rowNameOf(ix, r), r.level]);

// ── WA: the address ──────────────────────────────────────────────────────────────────────────────────────────────

test('WA1: SETS_VIEWS is tree then table; setsViewOf reads view=table as table and anything else as tree', () => {
  const A = address();
  assert(show(A.SETS_VIEWS) === show(['tree', 'table']), `WA1: explorerAddress.js exports SETS_VIEWS ["tree","table"] (${ADR} Decision 2); got ${show(A.SETS_VIEWS)}`);
  const viewOf = fn(A, 'setsViewOf', 'WA1', 'explorerAddress.js', 'Decision 2');
  const cases = [['?view=table', 'table'], ['view=table&select=x', 'table'], ['', 'tree'], ['?view=', 'tree'], ['?view=tree', 'tree'], ['?view=TABLE', 'tree'], ['?view=pictures', 'tree'], [undefined, 'tree']];
  const wrong = cases.filter(([s, want]) => viewOf(s) !== want).map(([s, want]) => `${show(s)} → ${show(viewOf(s))}, want ${want}`);
  assert(!wrong.length, `WA1: setsViewOf: ${wrong.join('; ')}`);
});

test('WA2: setsSelectionOf gives the select tokens split on ".", in order; none for no select', () => {
  const A = address();
  const of = fn(A, 'setsSelectionOf', 'WA2', 'explorerAddress.js', 'Decision 2');
  const a = K.Dogs;
  const b = K.Cats;
  const cases = [[`?select=${a}.${b}`, [a, b]], [`?select=${b}.${a}`, [b, a]], ['?select=none', ['none']], [`?view=table&select=${a}`, [a]], ['', []], ['?select=', []], [undefined, []]];
  const wrong = cases.filter(([s, want]) => show(of(s)) !== show(want)).map(([s, want]) => `${show(s)} → ${show(of(s))}, want ${show(want)}`);
  assert(!wrong.length, `WA2: setsSelectionOf: ${wrong.join('; ')}`);
});

test('WA3: setsPath writes Tree and the superset bare, select joined by ".", view=table, and keeps every other parameter in place', () => {
  const A = address();
  const at = fn(A, 'setsPath', 'WA3', 'explorerAddress.js', 'Decision 2');
  const c = K.pets;
  const base = `/explorer/concept/${c}/sets`;
  const wrong = [];
  const want = (got, expect, what) => { if (got !== expect) wrong.push(`${what}: got ${got}, want ${expect}`); };
  want(at(c, { select: [] }, ''), base, 'Tree, the superset');
  want(at(c, { view: 'tree', select: [] }, ''), base, 'view tree');
  want(at(c, { select: [K.Dogs] }, ''), `${base}?select=${K.Dogs}`, 'one set');
  want(at(c, { select: [K.Cats, K.Dogs] }, ''), `${base}?select=${K.Cats}.${K.Dogs}`, 'two sets, in order');
  want(at(c, { select: [K.Dogs, K.Cats] }, ''), `${base}?select=${K.Dogs}.${K.Cats}`, 'two sets, the other order');
  want(at(c, { select: ['none'] }, ''), `${base}?select=none`, 'the no-set row');
  want(at(c, { view: 'table', select: [] }, ''), `${base}?view=table`, 'Table');
  // Every other parameter stays, in its place; view and select are written where they stood.
  const route = `concepts.c-${K.pets}`;
  const search = `?graph=${K.Garden}&route=${route}&view=table&filter=ca&sort=inside&dir=desc&page=2&select=${K.Cats}`;
  const toTree = at(c, { view: 'tree', select: [K.Dogs] }, search);
  const [p1, q1] = toTree.split('?');
  const got1 = [...new URLSearchParams(q1)];
  want(p1, base, 'the path, with a search');
  want(show(got1), show([['graph', K.Garden], ['route', route], ['filter', 'ca'], ['sort', 'inside'], ['dir', 'desc'], ['page', '2'], ['select', K.Dogs]]), 'to Tree: view leaves, select changes in place, the rest kept in order');
  const toTable = at(c, { view: 'table', select: [K.Cats] }, `?graph=${K.Garden}&select=${K.Cats}&route=${route}`);
  want(show([...new URLSearchParams(toTable.split('?')[1])]), show([['graph', K.Garden], ['select', K.Cats], ['route', route], ['view', 'table']]), 'to Table: select kept in place, view added');
  const toSuperset = at(c, { view: 'tree', select: [] }, `?filter=x&select=${K.Cats}`);
  want(toSuperset, `${base}?filter=x`, 'the superset: select leaves');
  assert(!wrong.length, `WA3: setsPath (${ADR} Decision 2): ${wrong.join('; ')}`);
});

// ── WL: the tree's rules ─────────────────────────────────────────────────────────────────────────────────────────

test('WL1: indexSets: the superset, each set\'s children A to Z by name (case aside), another concept\'s superset from supersetOf', () => {
  const mod = lib('WL1');
  const ix = index(mod);
  assert(ix && keyOfRow(ix.superset) === K.Pets, `WL1: index.superset is the row with superset true (Pets); got ${show(ix && ix.superset)}`);
  const kidNames = (n) => (get(ix.kids, K[n]) || []).map((k) => { const r = get(ix.byKey, keyOfRow(k)); return r ? r.name : k; });
  const wrong = [];
  const want = (n, expect) => { if (show(kidNames(n)) !== show(expect)) wrong.push(`${n} → ${show(kidNames(n))}, want ${show(expect)}`); };
  want('Pets', ['Indoor', 'Outdoor', 'shared', 'Wild']);
  want('Indoor', ['Cats', 'Dogs']);
  want('Outdoor', ['Dogs']);
  want('Cats', ['Kittens']);
  want('Kittens', ['Cats']);
  want('Wild', ['Foxes']);
  want('Dogs', []);
  assert(!wrong.length, `WL1: kids, A to Z by name without case, then as written (explorerConcept.byName): ${wrong.join('; ')}`);
  assert(size(ix.others) === 1 && show(get(ix.others, K.Wild)) === show(ref('wildlife')), `WL1: others holds Wild alone, as wildlife's { tapestryKey, name } from supersetOf[0]; got ${show(ix.others instanceof Map ? [...ix.others] : ix.others)}`);
  const noLinks = index(mod, { noLinks: true });
  assert(size(noLinks.others) === 0, 'WL1: with linkRows null, others is empty');
  const noHeader = index(mod, { wildHeader: false });
  assert(size(noHeader.others) === 0, 'WL1: a superset row whose supersetOf is empty is not another concept\'s superset');
});

test('WL2: outlineRows as the tree opens: the superset\'s row, the no-set row, then level 1 A to Z, every one closed', () => {
  const mod = lib('WL2');
  const ix = index(mod);
  const rows = fn(mod, 'outlineRows', 'WL2')(ix, new Set([PLACE('Pets')]), '');
  const want = [['superset', 'Pets', 0], ['none', null, 0], ['set', 'Indoor', 1], ['set', 'Outdoor', 1], ['set', 'shared', 1], ['set', 'Wild', 1]];
  assert(show(summary(ix, rows)) === show(want), `WL2: rows as [kind, name, level]: got ${show(summary(ix, rows))}, want ${show(want)}`);
  const byName = Object.fromEntries(rows.filter((r) => r.kind === 'set').map((r) => [rowNameOf(ix, r), r]));
  const wrong = [];
  for (const [n, kids] of [['Indoor', true], ['Outdoor', true], ['shared', false], ['Wild', true]]) {
    const r = byName[n];
    if (r.hasKids !== kids) wrong.push(`${n}.hasKids ${r.hasKids}, want ${kids}`);
    if (r.isOpen !== false) wrong.push(`${n}.isOpen ${r.isOpen}, want false`);
    if (r.place !== PLACE('Pets', n)) wrong.push(`${n}.place ${r.place}, want the keys from the superset joined by "/"`);
    if (r.key !== K[n]) wrong.push(`${n}.key ${r.key}`);
  }
  if (rows[0].place !== PLACE('Pets')) wrong.push(`the superset's place ${rows[0].place}, want its own key`);
  assert(!wrong.length, `WL2: ${wrong.join('; ')}`);
});

const EVERY = new Set([PLACE('Pets'), PLACE('Pets', 'Indoor'), PLACE('Pets', 'Indoor', 'Cats'), PLACE('Pets', 'Indoor', 'Cats', 'Kittens'), PLACE('Pets', 'Outdoor'), PLACE('Pets', 'Wild')]);

test('WL3: outlineRows fully open: Dogs under each parent naming the other, shared naming Garden outside the walk, and Cats a loop under Kittens', () => {
  const mod = lib('WL3');
  const ix = index(mod);
  const rows = fn(mod, 'outlineRows', 'WL3')(ix, EVERY, '');
  const want = [
    ['superset', 'Pets', 0], ['none', null, 0], ['set', 'Indoor', 1], ['set', 'Cats', 2], ['set', 'Kittens', 3], ['set', 'Cats', 4],
    ['set', 'Dogs', 2], ['set', 'Outdoor', 1], ['set', 'Dogs', 2], ['set', 'shared', 1], ['set', 'Wild', 1], ['set', 'Foxes', 2],
  ];
  assert(show(summary(ix, rows)) === show(want), `WL3: rows as [kind, name, level]: got ${show(summary(ix, rows))}, want ${show(want)}`);
  const at = (place) => rows.find((r) => r.place === place);
  const also = (place) => show((at(place) || {}).alsoInside);
  const wrong = [];
  if (also(PLACE('Pets', 'Indoor', 'Dogs')) !== show(['Outdoor'])) wrong.push(`Dogs under Indoor: alsoInside ${also(PLACE('Pets', 'Indoor', 'Dogs'))}, want ["Outdoor"]`);
  if (also(PLACE('Pets', 'Outdoor', 'Dogs')) !== show(['Indoor'])) wrong.push(`Dogs under Outdoor: alsoInside ${also(PLACE('Pets', 'Outdoor', 'Dogs'))}, want ["Indoor"]`);
  if (also(PLACE('Pets', 'shared')) !== show(['Garden'])) wrong.push(`shared: alsoInside ${also(PLACE('Pets', 'shared'))}, want ["Garden"], a holder outside the walk`);
  if (also(PLACE('Pets', 'Indoor', 'Cats')) !== show(['Kittens'])) wrong.push(`Cats under Indoor: alsoInside ${also(PLACE('Pets', 'Indoor', 'Cats'))}, want ["Kittens"]`);
  if (also(PLACE('Pets', 'Outdoor')) !== show([])) wrong.push(`Outdoor: alsoInside ${also(PLACE('Pets', 'Outdoor'))}, want []`);
  const loop = at(PLACE('Pets', 'Indoor', 'Cats', 'Kittens', 'Cats'));
  if (!loop || loop.loop !== true || loop.hasKids !== false) wrong.push(`Cats under Kittens is a loop row with no children: got ${show(loop && { loop: loop.loop, hasKids: loop.hasKids })}`);
  for (const r of rows.filter((x) => x.kind === 'set' && x.place !== PLACE('Pets', 'Indoor', 'Cats', 'Kittens', 'Cats'))) {
    if (r.loop === true) wrong.push(`${rowNameOf(ix, r)} at ${r.place} is no loop`);
  }
  assert(!wrong.length, `WL3: ${wrong.join('; ')}`);
});

test('WL4: another concept\'s superset carries other, wildlife\'s { tapestryKey, name }, and opens to its own sets', () => {
  const mod = lib('WL4');
  const ix = index(mod);
  const outline = fn(mod, 'outlineRows', 'WL4');
  const closed = outline(ix, new Set([PLACE('Pets')]), '');
  const wild = closed.find((r) => r.key === K.Wild);
  assert(wild && show(wild.other) === show(ref('wildlife')), `WL4: Wild's row carries other ${show(ref('wildlife'))}; got ${show(wild && wild.other)}`);
  const others = closed.filter((r) => r.kind === 'set' && r.key !== K.Wild && r.other);
  assert(!others.length, `WL4: no other row carries other; got ${show(others.map((r) => r.key))}`);
  const open = outline(ix, new Set([PLACE('Pets'), PLACE('Pets', 'Wild')]), '');
  const i = open.findIndex((r) => r.key === K.Wild);
  assert(open[i].isOpen === true && open[i + 1] && open[i + 1].key === K.Foxes && open[i + 1].level === 2, `WL4: opened, Wild holds Foxes at level 2; got ${show(open.slice(i, i + 2).map((r) => [r.key === K.Foxes ? 'Foxes' : r.key, r.level, r.isOpen]))}`);
  const noLinks = outline(index(mod, { noLinks: true }), new Set([PLACE('Pets')]), '').find((r) => r.key === K.Wild);
  assert(noLinks && !noLinks.other, 'WL4: before list-set-links is in, Wild draws as a plain set row');
});

test('WL5: a filter keeps its matches and every row on their paths, open, without changing open; the first two rows always stand', () => {
  const mod = lib('WL5');
  const ix = index(mod);
  const outline = fn(mod, 'outlineRows', 'WL5');
  const open = new Set([PLACE('Pets')]);
  const before = [...open];
  for (const text of ['dog', 'DOG', 'Dog']) {
    const rows = outline(ix, open, text);
    const want = [['superset', 'Pets', 0], ['none', null, 0], ['set', 'Indoor', 1], ['set', 'Dogs', 2], ['set', 'Outdoor', 1], ['set', 'Dogs', 2]];
    assert(show(summary(ix, rows)) === show(want), `WL5: filter "${text}": got ${show(summary(ix, rows))}, want ${show(want)}`);
    const shut = rows.filter((r) => (r.key === K.Indoor || r.key === K.Outdoor) && r.isOpen !== true);
    assert(!shut.length, `WL5: filter "${text}": the rows on a match's path show open`);
  }
  assert(show([...open]) === show(before), `WL5: the filter leaves open as it was; got ${show([...open])}`);
  const none = outline(ix, open, 'zzz');
  assert(show(summary(ix, none)) === show([['superset', 'Pets', 0], ['none', null, 0]]), `WL5: a filter matching nothing leaves the superset's row and the no-set row; got ${show(summary(ix, none))}`);
});

test('WL6: outlineSize counts every row with every set open, repeats and loops included, and stops at its cap', () => {
  const mod = lib('WL6');
  const sizeOf = fn(mod, 'outlineSize', 'WL6');
  const ix = index(mod);
  assert(sizeOf(ix, 100) === 12, `WL6: the fixture's fully open outline has 12 rows (WL3); got ${sizeOf(ix, 100)}`);
  assert(sizeOf(ix, 11) === 11, `WL6: with cap 11 it stops at 11; got ${sizeOf(ix, 11)}`);
  const flat = (n) => {
    const top = { tapestryKey: uuid(0x5000), name: 'Top', superset: true, inside: [], elements: 0 };
    const kids = Array.from({ length: n }, (_, i) => ({ tapestryKey: uuid(0x5001 + i), name: `Set ${i}`, superset: false, inside: [{ tapestryKey: top.tapestryKey, name: 'Top' }], elements: 0 }));
    return fn(mod, 'indexSets', 'WL6')([top, ...kids], null, uuid(0x4fff));
  };
  assert(sizeOf(flat(8), 11) === 10, `WL6: a superset with 8 sets draws 10 rows, so no filter box (10 is not more than 10); got ${sizeOf(flat(8), 11)}`);
  assert(sizeOf(flat(9), 11) === 11, `WL6: with 9 sets it draws 11 rows, so the filter box shows; got ${sizeOf(flat(9), 11)}`);
});

test('WL7: tally counts each element once: all, none, direct, and total with the sets below, through a loop, ignoring holders outside the walk', () => {
  const mod = lib('WL7');
  const t = fn(mod, 'tally', 'WL7')(index(mod), elementRows());
  assert(t.all === 11, `WL7: all is 11 elements; got ${t.all}`);
  assert(t.none === 2, `WL7: none counts Alpha (only the superset) and Bravo (no set): 2; got ${t.none}`);
  const direct = { Pets: 2, Indoor: 1, Outdoor: 2, shared: 1, Wild: 0, Cats: 2, Kittens: 1, Dogs: 3, Foxes: 1 };
  const total = { Indoor: 6, Outdoor: 5, shared: 1, Wild: 1, Cats: 3, Kittens: 3, Dogs: 3, Foxes: 1 };
  const wrong = [];
  for (const [n, v] of Object.entries(direct)) if (count(t.direct, K[n]) !== v) wrong.push(`direct(${n}) ${count(t.direct, K[n])}, want ${v}`);
  for (const [n, v] of Object.entries(total)) if (count(t.total, K[n]) !== v) wrong.push(`total(${n}) ${count(t.total, K[n])}, want ${v}`);
  if (count(t.total, K.Garden) !== 0) wrong.push(`Garden, outside the walk, counts nothing; got ${count(t.total, K.Garden)}`);
  assert(!wrong.length, `WL7: ${wrong.join('; ')}. Indoor holds Charlie, Delta, Echo, Foxtrot, Juliet and kilo, each once, Echo though it is in Cats and Dogs; Cats and Kittens hold each other, so each counts Charlie, Echo and Foxtrot`);
});

test('WL8: every set\'s direct count equals list-sets\' own elements on the fixture', () => {
  const mod = lib('WL8');
  const t = fn(mod, 'tally', 'WL8')(index(mod), elementRows());
  const wrong = setRows().filter((r) => count(t.direct, r.tapestryKey) !== r.elements).map((r) => `${r.name}: ${count(t.direct, r.tapestryKey)} vs list-sets ${r.elements}`);
  assert(!wrong.length, `WL8: direct agrees with list-sets' elements: ${wrong.join('; ')}`);
});

test('WL9: settleSelection drops unknown keys, the superset\'s key and repeats, counts none only alone, and falls back to the superset', () => {
  const mod = lib('WL9');
  const settle = fn(mod, 'settleSelection', 'WL9');
  const ix = index(mod);
  const norm = (s) => ({ kind: s && s.kind, keys: (s && s.keys) || [] });
  const cases = [
    [[], SUPERSET], [[K.Dogs, K.Cats], SETS('Dogs', 'Cats')], [[K.Cats, K.Dogs], SETS('Cats', 'Dogs')],
    [[uuid(0xdead), K.Dogs], SETS('Dogs')], [[K.Pets, K.Dogs], SETS('Dogs')], [[K.Dogs, K.Dogs, K.Cats], SETS('Dogs', 'Cats')],
    [['none'], NONE], [['none', K.Dogs], SETS('Dogs')], [[K.Dogs, 'none'], SETS('Dogs')], [[uuid(0xdead)], SUPERSET], [[K.Pets], SUPERSET],
    [[K.Garden], SUPERSET], [[K.Wild, K.Foxes], SETS('Wild', 'Foxes')],
  ];
  const wrong = cases.filter(([tokens, want]) => show(norm(settle(tokens, ix))) !== show(want)).map(([tokens, want]) => `${show(tokens)} → ${show(norm(settle(tokens, ix)))}, want ${show(want)}`);
  assert(!wrong.length, `WL9: ${wrong.join('; ')}`);
});

test('WL10: selectAlone gives one set; toggleSet adds at the end, takes out in place, gives the superset for the last, and starts afresh from the superset or the no-set row', () => {
  const mod = lib('WL10');
  const alone = fn(mod, 'selectAlone', 'WL10');
  const toggle = fn(mod, 'toggleSet', 'WL10');
  const norm = (s) => ({ kind: s && s.kind, keys: (s && s.keys) || [] });
  const wrong = [];
  const want = (got, expect, what) => { if (show(norm(got)) !== show(expect)) wrong.push(`${what}: ${show(norm(got))}, want ${show(expect)}`); };
  want(alone(K.Dogs), SETS('Dogs'), 'selectAlone(Dogs)');
  want(toggle(SETS('Cats'), K.Dogs), SETS('Cats', 'Dogs'), 'Cats + Dogs');
  want(toggle(SETS('Cats', 'Dogs', 'Wild'), K.Dogs), SETS('Cats', 'Wild'), 'Dogs out of Cats, Dogs, Wild');
  want(toggle(SETS('Dogs'), K.Dogs), SUPERSET, 'the last out');
  want(toggle(SUPERSET, K.Dogs), SETS('Dogs'), 'from the superset');
  want(toggle(NONE, K.Dogs), SETS('Dogs'), 'from the no-set row');
  assert(!wrong.length, `WL10: ${wrong.join('; ')}`);
});

test('WL11: matching lists the elements every selected set holds, directly or below, A to Z; every element for the superset; none\'s for the no-set row', () => {
  const mod = lib('WL11');
  const ix = index(mod);
  const els = elementRows();
  const t = fn(mod, 'tally', 'WL11')(ix, els);
  const match = fn(mod, 'matching', 'WL11');
  const cases = [
    [SETS('Indoor'), ['Charlie', 'Delta', 'Echo', 'Foxtrot', 'Juliet', 'kilo']],
    [SETS('Cats', 'Dogs'), ['Echo']],
    [SETS('Dogs', 'Outdoor'), ['Delta', 'Echo', 'kilo']],
    [SETS('Kittens'), ['Charlie', 'Echo', 'Foxtrot']],
    [SETS('Wild'), ['Hotel']],
    [SETS('shared', 'Dogs'), []],
    [SUPERSET, ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliet', 'kilo']],
    [NONE, ['Alpha', 'Bravo']],
  ];
  const wrong = cases.filter(([sel, want]) => show(names(match(els, sel, t))) !== show(want)).map(([sel, want]) => `${sel.kind} ${show(sel.keys.map((k) => NAMES.find((n) => K[n] === k)))} → ${show(names(match(els, sel, t)))}, want ${show(want)}`);
  assert(!wrong.length, `WL11: ${wrong.join('; ')}`);
});

test('WL12: modKey is "⌘" on a Mac, iPhone or iPad, and "Ctrl" anywhere else', () => {
  const mod = lib('WL12');
  const key = fn(mod, 'modKey', 'WL12');
  const cases = [['MacIntel', '⌘'], ['macOS', '⌘'], ['iPhone', '⌘'], ['iPad', '⌘'], ['Win32', 'Ctrl'], ['Windows', 'Ctrl'], ['Linux x86_64', 'Ctrl'], ['', 'Ctrl'], [undefined, 'Ctrl']];
  const wrong = cases.filter(([p, want]) => key(p) !== want).map(([p, want]) => `${show(p)} → ${show(key(p))}, want ${want}`);
  assert(!wrong.length, `WL12: ${wrong.join('; ')}`);
});

test('WL13: the word builders give CH403, CH405, CH412, CH413 and CH415 as the words file has them, filled', () => {
  const mod = lib('WL13');
  const ix = index(mod);
  const t = fn(mod, 'tally', 'WL13')(ix, elementRows());
  const wrong = [];
  const want = (got, expect, what) => { if (show(got) !== show(expect)) wrong.push(`${what}: got ${show(got)}, want ${show(expect)}`); };
  const ch403 = words('CH403');
  const also = fn(mod, 'alsoInsideLine', 'WL13');
  want(also(['Outdoor']), fill(ch403[0], { other: 'Outdoor' }), 'CH403, one parent');
  want(also(['Garden', 'Outdoor']), fill(ch403[1], { other: 'Garden', second: 'Outdoor' }), 'CH403, two');
  want(also(['Garden', 'Indoor', 'Outdoor']), fill(ch403[2], { other: 'Garden', n: 2 }), 'CH403, more');
  const ch405 = words('CH405');
  const hint = fn(mod, 'countHint', 'WL13');
  const rows = fn(mod, 'outlineRows', 'WL13')(ix, new Set([PLACE('Pets')]), '');
  const named = (r) => ({ ...r, name: rowNameOf(ix, r) });
  const row = (k) => named(rows.find((r) => r.key === K[k] && r.kind === 'set'));
  want(hint(row('Indoor'), t, 'pets'), fill(ch405[0], { d: 1, set: 'Indoor', t: 6 }), 'CH405, a set with sets below');
  want(hint(row('shared'), t, 'pets'), fill(ch405[1], { d: 1, set: 'shared' }), 'CH405, a set with none');
  want(hint(named(rows[0]), t, 'pets'), fill(ch405[2], { t: 11, concept: 'pets' }), 'CH405, the superset\'s row');
  want(hint(named(rows[1]), t, 'pets'), fill(ch405[3], { t: 2 }), 'CH405, the no-set row');
  const ch412 = words('CH412');
  const title = fn(mod, 'listTitle', 'WL13');
  want(title(SUPERSET, [], 'pets'), fill(ch412[0], { concept: 'pets' }), 'CH412, the superset');
  want(title(SETS('Dogs'), ['Dogs'], 'pets'), fill(ch412[1], { set: 'Dogs' }), 'CH412, one set');
  want(title(SETS('Cats', 'Dogs', 'Wild'), ['Cats', 'Dogs', 'Wild'], 'pets'), 'Cats ∩ Dogs ∩ Wild', 'CH412, several, joined by " ∩ " in the order selected');
  want(title(SETS('Dogs', 'Cats'), ['Dogs', 'Cats'], 'pets'), 'Dogs ∩ Cats', 'CH412, several, the other order');
  want(title(NONE, [], 'pets'), ch412[3], 'CH412, the no-set row');
  const ch413 = words('CH413');
  const line = fn(mod, 'listLine', 'WL13');
  want(line(SUPERSET, [], 'pets', 11), { count: fill(ch413[0], { n: 11 }), sentence: null }, 'CH413, the superset: the count alone');
  want(line(SETS('Dogs'), ['Dogs'], 'pets', 3), { count: fill(ch413[0], { n: 3 }), sentence: fill(ch413[1], { set: 'Dogs' }) }, 'CH413, one set');
  want(line(SETS('Cats', 'Dogs'), ['Cats', 'Dogs'], 'pets', 1), { count: words('W6', 'Words')[2], sentence: ch413[2] }, 'CH413, several, a count of one reading W6\'s "1 element"');
  want(line(SUPERSET, [], 'word', 2929).count, fill(ch413[0], { n: '2,929' }), 'CH413, thousands with a comma, as X94');
  want(line(NONE, [], 'pets', 2), { count: fill(ch413[0], { n: 2 }), sentence: fill(ch413[3], { concept: 'pets' }) }, 'CH413, the no-set row');
  const ch415 = words('CH415');
  const empty = fn(mod, 'emptyLine', 'WL13');
  want(empty(SETS('Wild'), ['Wild'], 'pets'), { title: ch415[0], sentence: fill(ch415[1], { set: 'Wild' }) }, 'CH415, one set');
  want(empty(SETS('shared', 'Dogs'), ['shared', 'Dogs'], 'pets'), { title: ch415[0], sentence: ch415[2] }, 'CH415, several');
  want(empty(NONE, [], 'pets'), { title: ch415[0], sentence: fill(ch415[3], { concept: 'pets' }) }, 'CH415, the no-set row');
  assert(!wrong.length, `WL13: ${wrong.join('; ')}`);
});

// ── WL14: word's size ────────────────────────────────────────────────────────────────────────────────────────────

/** A concept of 269 sets nested four deep, some with two parents, and 2,929 elements, from a seeded generator. */
function wordSized() {
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const sets = [{ tapestryKey: uuid(0x10000), name: 'Word', superset: true, inside: [], elements: 0 }];
  const level = [[sets[0]]];
  const widths = [4, 16, 64, 184];
  let n = 1;
  for (let d = 0; d < widths.length; d++) {
    level[d + 1] = [];
    for (let i = 0; i < widths[d]; i++) {
      const parent = level[d][i % level[d].length];
      const inside = [{ tapestryKey: parent.tapestryKey, name: parent.name }];
      if (d >= 2 && i % 10 === 0) {
        const other = level[d][(i + 1) % level[d].length];
        if (other !== parent) inside.push({ tapestryKey: other.tapestryKey, name: other.name });
      }
      const s = { tapestryKey: uuid(0x10000 + n), name: `set ${String(n).padStart(3, '0')}`, superset: false, inside, elements: 0 };
      n += 1;
      sets.push(s);
      level[d + 1].push(s);
    }
  }
  const elements = [];
  for (let i = 0; i < 2929; i++) {
    const picks = new Set([sets[Math.floor(rand() * sets.length)].tapestryKey]);
    if (rand() < 0.3) picks.add(sets[Math.floor(rand() * sets.length)].tapestryKey);
    elements.push({ tapestryKey: uuid(0x20000 + i), name: `element ${String(i).padStart(4, '0')}`, sets: [...picks].map((k) => ({ tapestryKey: k, name: sets.find((s) => s.tapestryKey === k).name, removeRefused: null, moveRefused: null })) });
  }
  return { sets, elements, level };
}
/** Brute force: the sets below a set, itself included, walking each set's inside upwards from every set. */
function belowOf(sets, key) {
  const kids = new Map();
  for (const s of sets) for (const h of s.inside) { if (!kids.has(h.tapestryKey)) kids.set(h.tapestryKey, []); kids.get(h.tapestryKey).push(s.tapestryKey); }
  const seen = new Set([key]);
  const queue = [key];
  while (queue.length) for (const c of kids.get(queue.shift()) || []) if (!seen.has(c)) { seen.add(c); queue.push(c); }
  return seen;
}

test('WL14: at word\'s size (269 sets, 2,929 elements), totals and matching agree with a brute-force count', () => {
  const mod = lib('WL14');
  const { sets, elements, level } = wordSized();
  assert(sets.length === 269 && elements.length === 2929, `WL14: the generator gives 269 sets and 2,929 elements; got ${sets.length} and ${elements.length}`);
  const ix = fn(mod, 'indexSets', 'WL14')(sets, null, uuid(0xfffff));
  const t = fn(mod, 'tally', 'WL14')(ix, elements);
  const match = fn(mod, 'matching', 'WL14');
  const holds = (el, below) => el.sets.some((s) => below.has(s.tapestryKey));
  const wrong = [];
  assert(t.all === 2929, `WL14: all is 2,929; got ${t.all}`);
  const superset = sets[0].tapestryKey;
  const noneWant = elements.filter((e) => e.sets.every((s) => s.tapestryKey === superset)).length;
  if (t.none !== noneWant) wrong.push(`none ${t.none}, want ${noneWant}`);
  for (const s of [level[1][0], level[2][3], level[3][10], level[4][7]]) {
    const below = belowOf(sets, s.tapestryKey);
    const want = elements.filter((e) => holds(e, below)).length;
    if (count(t.total, s.tapestryKey) !== want) wrong.push(`total(${s.name}) ${count(t.total, s.tapestryKey)}, want ${want}`);
  }
  const a = level[1][1];
  const b = level[2][5];
  const belowA = belowOf(sets, a.tapestryKey);
  const belowB = belowOf(sets, b.tapestryKey);
  const want2 = elements.filter((e) => holds(e, belowA) && holds(e, belowB)).map((e) => e.tapestryKey).sort();
  const got2 = match(elements, { kind: 'sets', keys: [a.tapestryKey, b.tapestryKey] }, t).map((e) => e.tapestryKey).sort();
  if (show(got2) !== show(want2)) wrong.push(`${a.name} ∩ ${b.name}: ${got2.length} rows, want ${want2.length}`);
  const all = match(elements, { kind: 'superset', keys: [] }, t);
  if (all.length !== 2929) wrong.push(`the superset lists ${all.length}, want 2,929`);
  assert(!wrong.length, `WL14: ${wrong.join('; ')}`);
});

// ── WW and WM: the words and the wiring ──────────────────────────────────────────────────────────────────────────

test('WW1: WORDS holds CH400 to CH419, each equal to the words file\'s row, an array where the row has several forms', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  for (let i = 400; i <= 419; i++) {
    const id = `CH${i}`;
    const q = words(id);
    const want = q.length === 1 ? q[0] : q;
    if (show(WORDS[id]) !== show(want)) wrong.push(`${id}: ${WORDS[id] === undefined ? 'missing' : show(WORDS[id])}, want ${show(want)}`);
  }
  assert(!wrong.length, `WW1: src/lib/explorerWords.js (${ADR} Decision 10): ${wrong.join('; ')}`);
});

/** The module's source with its comments taken out, so a word in a comment counts for nothing. */
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

test('WM1: explorerSetsWorkspace.js is pure CJS with no DOM, exports Decision 5\'s functions, and its header names the ADR', () => {
  lib('WM1');
  const src = fs.readFileSync(LIB, 'utf8');
  const body = code(src);
  const wrong = [];
  for (const g of ['window', 'document', 'navigator']) if (new RegExp(`\\b${g}\\b`).test(body)) wrong.push(`it reads ${g}`);
  if (/^\s*(import|export)\s/m.test(body)) wrong.push('it uses ESM import or export; the module is CJS');
  if (!/module\.exports\s*=/.test(body)) wrong.push('it sets no module.exports');
  const mod = lib('WM1');
  const want = ['indexSets', 'outlineRows', 'outlineSize', 'tally', 'settleSelection', 'selectAlone', 'toggleSet', 'matching', 'modKey', 'alsoInsideLine', 'countHint', 'listTitle', 'listLine', 'emptyLine'];
  const missing = want.filter((n) => typeof mod[n] !== 'function');
  if (missing.length) wrong.push(`it exports no ${missing.join(', ')}`);
  const header = (src.match(/^[\s\S]*?\*\//) || [''])[0];
  if (!header.includes('concept-sets-workspace/0003')) wrong.push('its header comment names no ADR concept-sets-workspace/0003');
  assert(!wrong.length, `WM1: ${wrong.join('; ')}`);
});

test('WM2: the route sets renders SetsTab, which imports SetsTable and renders it for Table with the tab\'s head', () => {
  const routes = fs.readFileSync(ROUTES, 'utf8');
  const wrong = [];
  if (!/import\s+SetsTab\s+from\s+'\.\/SetsTab(\.jsx)?'/.test(routes)) wrong.push('explorerRoutes.jsx imports no SetsTab from ./SetsTab');
  if (!/\{\s*path:\s*'sets',\s*element:\s*<SetsTab\s*\/>\s*\}/.test(routes)) wrong.push(`explorerRoutes.jsx gives sets the element ${(routes.match(/path:\s*'sets',\s*element:\s*(<\w+[^>]*>)/) || [])[1] || 'none'}, want <SetsTab />`);
  if (!fs.existsSync(SETS_TAB)) wrong.push('ui/src/pages/explorer/SetsTab.jsx does not exist');
  else {
    const tab = fs.readFileSync(SETS_TAB, 'utf8');
    if (!/import\s+SetsTable\s+from\s+'\.\/SetsTable(\.jsx)?'/.test(tab)) wrong.push('SetsTab.jsx imports no SetsTable from ./SetsTable');
    const uses = tab.match(/<SetsTable\b[^>]*>/g) || [];
    if (show(uses.map((u) => u.replace(/\s+/g, ''))) !== show(['<SetsTablehead={head}slot={slot}/>'])) wrong.push(`SetsTab.jsx renders SetsTable once, with the tab's head and its button's place alone (ADR tapestry-explorer-finish/0010 Decision 4); got ${show(uses)}`);
  }
  assert(!wrong.length, `WM2 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

test('WM3: ui/vite.config.js aliases @tapestry/explorerSetsWorkspace to the module and lists it in commonjsOptions.include', () => {
  const vite = fs.readFileSync(VITE, 'utf8');
  const wrong = [];
  const alias = vite.match(/'@tapestry\/explorerSetsWorkspace':\s*(\w+)/);
  if (!alias) wrong.push('no alias @tapestry/explorerSetsWorkspace');
  else {
    const def = vite.match(new RegExp(`const\\s+${alias[1]}\\s*=\\s*fileURLToPath\\(new URL\\('([^']+)'`));
    if (!def || def[1] !== '../src/lib/explorerSetsWorkspace.js') wrong.push(`the alias's const ${alias[1]} points at ${def ? def[1] : 'nothing'}, want ../src/lib/explorerSetsWorkspace.js`);
  }
  const include = (vite.match(/include:\s*\[([^\]]*)\]/) || [])[1] || '';
  if (!include.includes('/src\\/lib\\/explorerSetsWorkspace\\.js/')) wrong.push('commonjsOptions.include lists no /src\\/lib\\/explorerSetsWorkspace\\.js/');
  assert(!wrong.length, `WM3 (${ADR} Implementation notes): ${wrong.join('; ')}`);
});

// ── WL15: review round 1 ───────────────────────────────────────────────────────────────────────────────────────────

test('WL15 (review round 1): a loop row\'s hint takes CH405\'s form for a set with sets below; ?select=none on a concept with no elements reads X107 and X108; the parts builders keep a name\'s "**" as text', () => {
  const mod = lib('WL15');
  const { parts } = wordsModule();
  const ix = index(mod);
  const t = fn(mod, 'tally', 'WL15')(ix, elementRows());
  const wrong = [];
  const want = (got, expect, what) => { if (show(got) !== show(expect)) wrong.push(`${what}: got ${show(got)}, want ${show(expect)}`); };
  const ch405 = words('CH405');
  // Cats stands under Kittens as a loop row. Its count includes Kittens, so its words are the "with the sets below" form.
  const open = new Set([PLACE('Pets'), PLACE('Pets', 'Indoor'), PLACE('Pets', 'Indoor', 'Cats'), PLACE('Pets', 'Indoor', 'Cats', 'Kittens')]);
  const rows = fn(mod, 'outlineRows', 'WL15')(ix, open, '');
  const loop = rows.find((r) => r.place === PLACE('Pets', 'Indoor', 'Cats', 'Kittens', 'Cats'));
  if (!loop) wrong.push('the loop row Cats under Kittens is drawn');
  else want(fn(mod, 'countHint', 'WL15')({ ...loop, name: 'Cats' }, t, 'pets'), fill(ch405[0], { d: 2, set: 'Cats', t: 3 }), 'CH405 on the loop row of Cats, whose count holds Kittens');
  const leaf = rows.find((r) => r.place === PLACE('Pets', 'Indoor', 'Cats', 'Kittens'));
  if (leaf) want(fn(mod, 'countHint', 'WL15')({ ...leaf, name: 'Kittens' }, t, 'pets'), fill(ch405[0], { d: 1, set: 'Kittens', t: 3 }), 'CH405 on Kittens, whose set below is Cats');
  // ?select=none: on a concept with no elements, the guide's X107 and X108; on one with elements, CH415 as before.
  const empty = fn(mod, 'emptyLine', 'WL15');
  want(empty(NONE, [], 'pets', 0), { title: words('X107')[0], sentence: fill(words('X108')[0], { concept: 'pets' }) }, 'emptyLine, the no-set row of a concept with no elements');
  want(empty(NONE, [], 'pets', 11), { title: words('CH415')[0], sentence: fill(words('CH415')[3], { concept: 'pets' }) }, 'emptyLine, the no-set row of a concept with elements');
  // The parts builders: the words\' own marks are bold, and a name that holds "**" stays as written.
  const text = (ps) => (Array.isArray(ps) ? ps.map((x) => x.text).join('') : ps);
  const bold = (ps) => (Array.isArray(ps) ? ps.filter((x) => x.bold).map((x) => x.text) : null);
  const star = 'In**door';
  const named = (r, n) => ({ ...r, name: n });
  const indoor = rows.find((r) => r.place === PLACE('Pets', 'Indoor'));
  const hintParts = fn(mod, 'countHintParts', 'WL15');
  if (indoor) {
    const hp = hintParts(named(indoor, star), t, 'pets');
    want(text(hp), fill(ch405[0].replace(/\*\*/g, ''), { d: 1, set: star, t: 6 }), 'countHintParts on a set named "In**door"');
  }
  const top = rows.find((r) => r.kind === 'superset');
  const tp = hintParts(named(top, 'Pets'), t, 'st**ar');
  want(text(tp), fill(ch405[2].replace(/\*\*/g, ''), { t: 11, concept: 'st**ar' }), 'countHintParts on the superset of a concept named "st**ar"');
  want(bold(tp), parts(ch405[2], { t: 11, concept: 'st**ar' }).filter((x) => x.bold).map((x) => x.text), 'countHintParts bolds what the words bold');
  const lineParts = fn(mod, 'listLineParts', 'WL15');
  const lp = lineParts(SETS('Indoor'), [star], 'pets', 6);
  want(lp && lp.count, fill(words('CH413')[0], { n: 6 }), 'listLineParts\' count');
  want(text(lp && lp.sentence), fill(words('CH413')[1], { set: star }), 'listLineParts\' sentence for a set named "In**door"');
  const np = lineParts(NONE, [], 'st**ar', 2);
  want(text(np && np.sentence), fill(words('CH413')[3].replace(/\*\*/g, ''), { concept: 'st**ar' }), 'listLineParts\' sentence for the no-set row of "st**ar"');
  want(bold(np && np.sentence), ['st**ar'], 'listLineParts bolds the concept\'s name, as the words do');
  want(lineParts(SUPERSET, [], 'pets', 11).sentence, null, 'listLineParts: the superset has no sentence');
  const emptyParts = fn(mod, 'emptyLineParts', 'WL15');
  const ep = emptyParts(SETS('Indoor'), [star], 'pets', 11);
  want(ep && ep.title, words('CH415')[0], 'emptyLineParts\' title');
  want(text(ep && ep.sentence), fill(words('CH415')[1], { set: star }), 'emptyLineParts\' sentence for a set named "In**door"');
  const sp = emptyParts(SUPERSET, [], 'st**ar', 0);
  want(text(sp && sp.sentence), fill(words('X108')[0].replace(/\*\*/g, ''), { concept: 'st**ar' }), 'emptyLineParts for a concept named "st**ar" with no elements');
  assert(!wrong.length, `WL15: ${wrong.join('; ')}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #3: the sets workspace's pure rules${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
