'use strict';
/**
 * tapestry-explorer-connections #5: the pure word-relationships module, node tab addresses, trail tab switching,
 * and the words added to src/lib/explorerWords.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.md
 * ADR:   engineering-team/decisions/tapestry-explorer-connections/0002-a-words-relationships-tab.md (Decisions 2, 3, 5)
 * Plan:  engineering-team/stories/tapestry-explorer-connections/5-a-words-relationships-tab.test-plan.md (WRL1-WRL6)
 *
 * Stack-free. Every shown string in WRL2 is parsed dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 *   WRL1  explorerWordRelationships.js is plain CJS with zero require and zero import; explorerAddress.js exports
 *         NODE_TABS, extends nodePath(key, from, tab) while preserving 1- and 2-arg callers, and updates pageOf for
 *         /explorer/node/{key}/relationships (keeping tab: null on /explorer/node/{key}); explorerTrail.js addressOf
 *         and tabTo handle node tabs preserving from and route
 *   WRL2  explorerWords.js gains CP8, X126, X138, X139, X140, X141, L21 verbatim from the words file and
 *         FILLS.wordRelationships ("this word's relationships")
 *   WRL3  NEIGHBOR_KINDS and kindLabel(kind, WORDS) cover all 18 kinds (12 word roles + 4 non-word kinds, matching Q1,
 *         and node-reduction-verdict #2's Atom and tapestry value)
 *   WRL4  readRelView, withRelView, toggleRelType, settleRelView and requestOf handle omitted/subset/empty type params,
 *         independent outPage/inPage integers, page resets on type toggle, clamped server offsets, and omitting empty
 *         types from request params
 *   WRL5  tableState(direction, bucket, view, reading, asked) distinguishes L21 (total=0), X115 (matched=0), L20/X72/X75
 *         totals, GO_TO_FROM (41) > 40 pages flag, and X77 later-read caption
 *   WRL6  tagFooterLines(tagCount, hasAuthor, WORDS) formats 0/1/4/thousands and optional X140; neighborName(node) chooses
 *         own name, worked-out name, or null
 *
 * EXPECTED NOW (pre-implementation): WRL1 to WRL6 FAIL because src/lib/explorerWordRelationships.js does not exist,
 * explorerAddress.js lacks NODE_TABS and tab handling, explorerTrail.js tabTo only handles concepts, and
 * explorerWords.js lacks Decision 5's seven word IDs and FILLS.wordRelationships.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-connections/0002';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

function lib(id, name, why, wanted = []) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${why})`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const w of wanted) {
    const fn = w.endsWith('()');
    const k = fn ? w.slice(0, -2) : w;
    const ok = fn ? typeof M[k] === 'function' : M[k] !== undefined;
    assert(ok, `${id}: src/lib/${name}.js does not export ${w} yet (${why})`);
  }
  return M;
}

const relLib = (id, ...w) => lib(id, 'explorerWordRelationships', `${ADR} Decision 3; ${PLAN}`, w);
const addressLib = (id, ...w) => lib(id, 'explorerAddress', `${ADR} Decision 2; ${PLAN}`, w);
const trailLib = (id, ...w) => lib(id, 'explorerTrail', `${ADR} Decision 2; ${PLAN}`, w);
const wordsLib = (id, ...w) => lib(id, 'explorerWords', `${ADR} Decision 5; ${PLAN}`, ['WORDS', 'FILLS', 'fill', ...w]);

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r && column in r.cells, `words file row ${id} lacks column "${column}"`);
  const q = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `words file row ${id} holds no quoted string in "${column}"`);
  return q;
}

function codeOnly(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g,
    (m) => (m[0] === '/' ? ' ' : m[0] + m[0]),
  );
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = { dog: uuid(1), rover: uuid(2) };

test('WRL1: explorerWordRelationships.js is plain CJS with zero require/import; explorerAddress and explorerTrail support nested word tabs', () => {
  const file = path.join(LIB_DIR, 'explorerWordRelationships.js');
  assert(fs.existsSync(file), `WRL1: src/lib/explorerWordRelationships.js does not exist yet (${ADR} Decision 3)`);
  const code = codeOnly(fs.readFileSync(file, 'utf8'));
  const wrong = [];
  if (!/\bmodule\.exports\b/.test(code)) wrong.push('missing module.exports');
  if (/^\s*export\b/m.test(code)) wrong.push('uses ES export');
  if (/\brequire\s*\(/.test(code)) wrong.push('holds require()');
  if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('holds import');
  assert(!wrong.length, `WRL1: explorerWordRelationships.js: ${wrong.join('; ')}`);

  const A = addressLib('WRL1', 'NODE_TABS', 'nodePath()', 'pageOf()');
  // Story node-reduction-verdict #3 (ADR node-reduction-verdict/0003 Decision 5) adds the tab "Graphical View"; WA-L1 of
  // test/word-atoms-lib.test.js tests its address.
  assert(same(A.NODE_TABS, ['overview', 'relationships', 'graphical']), `NODE_TABS must be ['overview', 'relationships', 'graphical']; got ${show(A.NODE_TABS)}`);
  assert(A.nodePath(K.rover) === `/explorer/node/${K.rover}`, '1-arg nodePath unchanged');
  assert(A.nodePath(K.rover, K.dog) === `/explorer/node/${K.rover}?from=${K.dog}`, '2-arg nodePath unchanged');
  assert(A.nodePath(K.rover, K.dog, 'overview') === `/explorer/node/${K.rover}?from=${K.dog}`, 'overview tab omits suffix');
  assert(A.nodePath(K.rover, K.dog, 'relationships') === `/explorer/node/${K.rover}/relationships?from=${K.dog}`, 'relationships tab appends /relationships before ?from=');
  assert(A.nodePath(K.rover, null, 'relationships') === `/explorer/node/${K.rover}/relationships`, 'relationships tab with no from omits query');

  const pOverview = A.pageOf(`/explorer/node/${K.rover}`, `?from=${K.dog}&route=concepts.c-${K.dog}.elements`);
  assert(pOverview.kind === 'node' && pOverview.tab === null && pOverview.from === K.dog && pOverview.route && pOverview.route.length === 3,
    `pageOf overview keeps tab: null for TA3 compatibility; got ${show(pOverview)}`);
  const pRel = A.pageOf(`/explorer/node/${K.rover}/relationships`, `?from=${K.dog}&route=concepts.c-${K.dog}.elements&outPage=2`);
  assert(pRel.kind === 'node' && pRel.tab === 'relationships' && pRel.from === K.dog && pRel.route && pRel.route.length === 3,
    `pageOf relationships sets tab: 'relationships'; got ${show(pRel)}`);
  const pUnknown = A.pageOf(`/explorer/node/${K.rover}/unknown`, '');
  assert(pUnknown.kind === null, `unknown segment under node/:key returns kind: null; got ${show(pUnknown)}`);

  const T = trailLib('WRL1', 'addressOf()', 'tabTo()');
  const route = `concepts.c-${K.dog}.elements`;
  const toRel = T.tabTo(pOverview, 'relationships');
  assert(toRel === `/explorer/node/${K.rover}/relationships?from=${K.dog}&route=${route}`,
    `tabTo(overview, 'relationships') preserves from and route; got ${show(toRel)}`);
  const backOverview = T.tabTo(pRel, 'overview');
  assert(backOverview === `/explorer/node/${K.rover}?from=${K.dog}&route=${route}`,
    `tabTo(relationships, 'overview') returns to overview preserving from and route while dropping outPage; got ${show(backOverview)}`);
});

test('WRL2: explorerWords.js holds CP8, X126, X138, X139, X140, X141, L21 verbatim and FILLS.wordRelationships', () => {
  const want = {
    CP8: words('CP8', 'Caption')[0],
    X126: words('X126'),
    X138: words('X138'),
    X139: words('X139'),
    X140: words('X140')[0],
    X141: words('X141')[0],
    L21: words('L21'),
  };
  const { WORDS, FILLS } = wordsLib('WRL2');
  const wrong = [];
  for (const [id, v] of Object.entries(want)) {
    if (!(id in WORDS)) wrong.push(`WORDS lacks ${id}`);
    else if (!same(WORDS[id], v)) wrong.push(`WORDS.${id} = ${show(WORDS[id])}, want ${show(v)}`);
  }
  if (FILLS.wordRelationships !== "this word's relationships") {
    wrong.push(`FILLS.wordRelationships = ${show(FILLS.wordRelationships)}, want "this word's relationships"`);
  }
  assert(!wrong.length, `WRL2: ${wrong.join('; ')} (${ADR} Decision 5)`);
});

test('WRL3: NEIGHBOR_KINDS and kindLabel cover all 18 neighbor kinds (Q1; node-reduction-verdict #2)', () => {
  const L = relLib('WRL3', 'NEIGHBOR_KINDS', 'kindLabel()');
  const { WORDS } = wordsLib('WRL3');
  const expected = {
    'concept-header': 'concept header',
    superset: 'superset',
    'json-schema': 'JSON Schema',
    'primary-property': 'primary property',
    'set-of-properties': 'set of properties',
    'property-tree-graph': 'property tree graph',
    'concept-graph': 'concept graph',
    'core-nodes-graph': 'core nodes graph',
    set: 'set',
    property: 'property',
    tapestry: 'tapestry',
    atom: 'Atom',
    'tapestry-value': 'tapestry value',
    word: 'word',
    placeholder: 'placeholder',
    'person-node': 'person node',
    outside: 'outside every concept',
    'tag-node': 'tag node',
  };
  assert(Array.isArray(L.NEIGHBOR_KINDS) && L.NEIGHBOR_KINDS.length === 18,
    `NEIGHBOR_KINDS lists 18 kinds, atom and tapestry-value among them (ADR node-reduction-verdict/0002 Decision 6); got ${show(L.NEIGHBOR_KINDS)}`);
  for (const k of L.NEIGHBOR_KINDS) assert(k in expected, `unexpected kind ${show(k)}`);
  for (const [slug, label] of Object.entries(expected)) {
    assert(L.kindLabel(slug, WORDS) === label, `kindLabel(${show(slug)}) = ${show(L.kindLabel(slug, WORDS))}, want ${show(label)}`);
  }
});

test('WRL4: URL view parsing/writing, toggleRelType, settleRelView and requestOf follow Decisions 3 and 4', () => {
  const L = relLib('WRL4', 'PAGE_SIZE', 'readRelView()', 'withRelView()', 'toggleRelType()', 'settleRelView()', 'requestOf()');
  assert(L.PAGE_SIZE === 25, `PAGE_SIZE is 25; got ${L.PAGE_SIZE}`);

  assert(same(L.readRelView(new URLSearchParams('')), { types: null, outPage: 1, inPage: 1 }), 'default view');
  assert(same(L.readRelView(new URLSearchParams('type=HAS_ELEMENT&type=LINKS_TO&outPage=3&inPage=2')),
    { types: ['HAS_ELEMENT', 'LINKS_TO'], outPage: 3, inPage: 2 }), 'subset and independent pages');
  assert(same(L.readRelView(new URLSearchParams('type=')), { types: [], outPage: 1, inPage: 1 }), 'empty type= means none chosen');
  assert(same(L.readRelView(new URLSearchParams('outPage=0&inPage=abc')), { types: null, outPage: 1, inPage: 1 }), 'invalid page numbers ignored');

  const base = new URLSearchParams(`from=${K.dog}&route=concepts.c-${K.dog}`);
  const written = L.withRelView(base, { types: ['LINKS_TO', 'HAS_ELEMENT'], outPage: 2, inPage: 1 });
  assert(written.get('from') === K.dog && written.get('route') === `concepts.c-${K.dog}`, 'withRelView preserves from and route');
  assert(same(written.getAll('type'), ['HAS_ELEMENT', 'LINKS_TO']), 'withRelView writes sorted type params');
  assert(written.get('outPage') === '2' && !written.has('inPage'), 'page > 1 written, page 1 omitted');
  const emptyTypes = L.withRelView(base, { types: [], outPage: 1, inPage: 1 });
  assert(same(emptyTypes.getAll('type'), ['']), 'none-chosen writes single empty type=');
  const allOn = L.withRelView(written, { types: null, outPage: 1, inPage: 1 });
  assert(!allOn.has('type') && !allOn.has('outPage') && !allOn.has('inPage'), 'defaults omitted');

  // Toggle
  const all = ['HAS_ELEMENT', 'LINKS_TO'];
  const v1 = L.toggleRelType({ types: null, outPage: 3, inPage: 4 }, 'HAS_ELEMENT', all);
  assert(same(v1, { types: ['LINKS_TO'], outPage: 1, inPage: 1 }), 'turning one off resets both pages and keeps remaining');
  const v2 = L.toggleRelType(v1, 'HAS_ELEMENT', all);
  assert(same(v2, { types: null, outPage: 1, inPage: 1 }), 'turning all back on collapses to null');
  const v3 = L.toggleRelType(v1, 'LINKS_TO', all);
  assert(same(v3, { types: [], outPage: 1, inPage: 1 }), 'turning last off yields []');

  // settleRelView
  const settled = L.settleRelView({ types: ['HAS_ELEMENT', 'GONE_TYPE'], outPage: 5, inPage: 2 }, {
    types: [{ type: 'HAS_ELEMENT' }, { type: 'OTHER' }],
    out: { offset: 25 },
    in: { offset: 0 },
  });
  assert(same(settled, { types: ['HAS_ELEMENT'], outPage: 2, inPage: 1 }), 'settleRelView drops absent types and clamps pages from offsets');

  // requestOf omits types when types is null or [] so coerceTypes never fails on ?type=
  const reqSub = L.requestOf(K.rover, { types: ['LINKS_TO'], outPage: 2, inPage: 3 });
  assert(reqSub.get('node') === K.rover && reqSub.get('pov') === 'everyone' && reqSub.get('limit') === '25'
    && reqSub.get('outOffset') === '25' && reqSub.get('inOffset') === '50' && same(reqSub.getAll('types'), ['LINKS_TO']),
    `requestOf subset params; got ${reqSub.toString()}`);
  const reqEmpty = L.requestOf(K.rover, { types: [], outPage: 1, inPage: 1 });
  assert(!reqEmpty.has('types') && !reqEmpty.has('outOffset') && !reqEmpty.has('inOffset'),
    `requestOf omits types when types is []; got ${reqEmpty.toString()}`);
});

test('WRL5: tableState distinguishes L21, X115, L20/X72/X75 totals, GO_TO_FROM (41), and X77 later-read caption', () => {
  const L = relLib('WRL5', 'GO_TO_FROM', 'tableState()');
  assert(L.GO_TO_FROM === 41, `GO_TO_FROM is 41; got ${L.GO_TO_FROM}`);
  const { WORDS } = wordsLib('WRL5');

  const stOutEmpty = L.tableState('out', { total: 0, matched: 0, offset: 0, relationships: [] }, { types: null, outPage: 1, inPage: 1 }, false, { outPage: 1, inPage: 1 }, WORDS);
  assert(stOutEmpty.mode === 'empty-direction' && stOutEmpty.message === WORDS.L21[0],
    `empty out -> L21[0]; got ${show(stOutEmpty)}`);
  const stInEmpty = L.tableState('in', { total: 0, matched: 0, offset: 0, relationships: [] }, { types: null, outPage: 1, inPage: 1 }, false, { outPage: 1, inPage: 1 }, WORDS);
  assert(stInEmpty.mode === 'empty-direction' && stInEmpty.message === WORDS.L21[1],
    `empty in -> L21[1]; got ${show(stInEmpty)}`);

  const stFilteredOut = L.tableState('out', { total: 5, matched: 0, offset: 0, relationships: [] }, { types: ['LINKS_TO'], outPage: 1, inPage: 1 }, false, { outPage: 1, inPage: 1 }, WORDS);
  assert(stFilteredOut.mode === 'no-chosen-types' && stFilteredOut.message === WORDS.X115,
    `matched=0 when total>0 -> X115; got ${show(stFilteredOut)}`);
  const stAllUnpressed = L.tableState('in', { total: 5, matched: 5, offset: 0, relationships: [1] }, { types: [], outPage: 1, inPage: 1 }, false, { outPage: 1, inPage: 1 }, WORDS);
  assert(stAllUnpressed.mode === 'no-chosen-types' && stAllUnpressed.message === WORDS.X115,
    `types=[] when total>0 -> X115; got ${show(stAllUnpressed)}`);

  const stOne = L.tableState('in', { total: 1, matched: 1, offset: 0, relationships: [1] }, { types: null, outPage: 1, inPage: 1 }, false, { outPage: 1, inPage: 1 }, WORDS);
  assert(stOne.mode === 'rows' && stOne.pages === 1 && stOne.totalLine === '1 relationship' && stOne.showGoTo === false,
    `single relationship -> L20 singular; got ${show(stOne)}`);

  const stLastOne = L.tableState('out', { total: 26, matched: 26, offset: 25, relationships: [1] }, { types: null, outPage: 2, inPage: 1 }, false, { outPage: 2, inPage: 1 }, WORDS);
  assert(stLastOne.mode === 'rows' && stLastOne.pages === 2 && stLastOne.totalLine === 'Row 26 of 26',
    `last page of 1 row -> X75; got ${show(stLastOne)}`);

  const stGoTo = L.tableState('out', { total: 1005, matched: 1005, offset: 0, relationships: new Array(25).fill(1) }, { types: null, outPage: 1, inPage: 1 }, false, { outPage: 1, inPage: 1 }, WORDS);
  assert(stGoTo.pages === 41 && stGoTo.showGoTo === true && stGoTo.totalLine === '1 to 25 of 1,005',
    `41 pages enables Go to page; got ${show(stGoTo)}`);

  const stReading = L.tableState('out', { total: 60, matched: 60, offset: 0, relationships: new Array(25).fill(1) }, { types: null, outPage: 2, inPage: 1 }, true, { outPage: 2, inPage: 1 }, WORDS);
  assert(stReading.totalLine === 'Reading rows 26 to 50…', `later page read -> X77; got ${show(stReading)}`);
});

test('WRL6: tagFooterLines formats 0/1/4/1,234 tags + X140; neighborName chooses own, workedOutName, or null', () => {
  const L = relLib('WRL6', 'tagFooterLines()', 'neighborName()');
  const { WORDS } = wordsLib('WRL6');

  assert(same(L.tagFooterLines(0, false, WORDS), ['This word has 0 tag nodes. Advanced lists them.']), '0 uses plural');
  assert(same(L.tagFooterLines(1, false, WORDS), ['This word has 1 tag node. Advanced lists it.']), '1 uses singular');
  assert(same(L.tagFooterLines(4, false, WORDS), ['This word has 4 tag nodes. Advanced lists them.']), 'Rover check figure');
  assert(same(L.tagFooterLines(1234, true, WORDS), [
    'This word has 1,234 tag nodes. Advanced lists them.',
    'Advanced also shows its author on record.',
  ]), 'comma formatting + X140 when hasAuthor');

  assert(same(L.neighborName({ name: 'Rover', workedOutName: 'ignored' }), { text: 'Rover', workedOut: false }), 'own name wins');
  assert(same(L.neighborName({ name: null, workedOutName: 'person abcdef12…' }), { text: 'person abcdef12…', workedOut: true }), 'worked-out name second');
  assert(same(L.neighborName({ name: null, workedOutName: null }), { text: null, workedOut: false }), 'unnamed returns null');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #5: pure word-relationships module${NL}`);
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
