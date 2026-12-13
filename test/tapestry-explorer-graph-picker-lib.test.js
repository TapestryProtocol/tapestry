'use strict';
/**
 * tapestry-explorer-search-tapestries #2: pure graph picker modules under src/lib.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/2-the-graph-picker.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0004-the-graph-picker.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/2-the-graph-picker.test-plan.md
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function load(name) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `src/lib/${name}.js does not exist yet`);
  delete require.cache[require.resolve(file)];
  return { file, mod: require(file) };
}

function wordsFile() {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], Object.fromEntries(header.map((h, k) => [h, cells[k]])));
  });
  return rows;
}
const quoted = (text) => (String(text).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));

test('GP-LIB-1: explorerGraphPicker.js is zero-require CJS and declares all five kinds', () => {
  const { file, mod } = load('explorerGraphPicker');
  const src = fs.readFileSync(file, 'utf8');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'explorerGraphPicker.js must have zero requires/imports');
  assert(mod.DEFAULT_KIND === 'tapestry', `DEFAULT_KIND is tapestry; got ${show(mod.DEFAULT_KIND)}`);
  assert(mod.graphsUrl() === '/api/tapestry/graph/list-graphs?pov=everyone', `graphsUrl mismatch: ${mod.graphsUrl()}`);
  assert(Array.isArray(mod.KINDS) && mod.KINDS.length === 5, '5 kinds');
  assert(mod.KINDS.map((k) => k.id).join(',') === 'whole,tapestry,brain,conceptGraph,other', 'KINDS order');
  assert(mod.KINDS[0].counted === false && mod.KINDS.slice(1).every((k) => k.counted === true), 'only Whole graph is uncounted');
});

test('GP-LIB-2: explorerWords.js matches design-words.md verbatim for L12, L14, X9, X11, X44, X60-X66 and FILLS.listOfGraphs', () => {
  const rows = wordsFile();
  const { mod: { WORDS, FILLS, fill } } = load('explorerWords');

  assert(WORDS.L12 === quoted(rows.get('L12')['Exact text'])[0], 'L12 matches words file');
  const l14 = rows.get('L14');
  assert(WORDS.L14 === quoted(l14['Accessible name'] || Object.values(l14)[2])[0], 'L14 matches words file');
  for (const id of ['X9', 'X11', 'X44', 'X61', 'X62', 'X63', 'X64', 'X65', 'X66']) {
    const exp = quoted(rows.get(id)['Exact text'])[0];
    assert(WORDS[id] === exp, `${id}: got ${show(WORDS[id])}, want ${show(exp)}`);
  }
  const x60Exp = quoted(rows.get('X60')['Exact text']);
  assert(JSON.stringify(WORDS.X60) === JSON.stringify(x60Exp), `X60 mismatch: ${show(WORDS.X60)} vs ${show(x60Exp)}`);
  assert(fill(WORDS.X195[0], { name: FILLS.listOfGraphs }) === 'Reading the list of graphs…', 'X195 + listOfGraphs matches B34 caption');
});

test('GP-LIB-3: explorerAddress & explorerTrail handle ?graph={key}, paths, stepLinks, and named graph root stepLabel', () => {
  const { mod: addr } = load('explorerAddress');
  const { mod: trail } = load('explorerTrail');
  const { mod: { WORDS } } = load('explorerWords');
  const k = '11111111-2222-4333-8444-555555555555';
  const cKey = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const nKey = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';

  assert(addr.graphOf('') === null && addr.graphOf('?graph=whole') === null && addr.graphOf('?graph=not-a-uuid') === null, 'whole/invalid -> null');
  assert(addr.graphOf(`?graph=${k.toUpperCase()}`) === k, 'graphOf extracts lower UUID');
  assert(addr.conceptsPath(null) === '/explorer/concepts', 'whole conceptsPath unchanged');
  assert(addr.conceptsPath(k) === `/explorer/concepts?graph=${k}`, 'tapestry conceptsPath carries ?graph');
  assert(addr.nodesPath(k) === `/explorer/nodes?graph=${k}`, 'tapestry nodesPath carries ?graph');
  assert(addr.picturePath(k) === `/explorer/picture?graph=${k}`, 'tapestry picturePath carries ?graph');
  assert(addr.searchPath('random walk', 2, k) === `/explorer/search?graph=${k}&q=random+walk&page=2`, 'tapestry searchPath carries ?graph');
  assert(addr.pageOf('/explorer/concepts', `?graph=${k}`).graph === k, 'pageOf exposes graph');

  const route = [{ table: 'concepts' }, { concept: cKey }, { table: 'elements' }];
  const href = trail.linkTo(route, { node: nKey, from: cKey }, { graph: k });
  assert(href === `/explorer/node/${nKey}?from=${cKey}&route=concepts.c-${cKey}.elements&graph=${k}`, `linkTo keeps graph: ${href}`);
  const tHref = trail.tabTo({ kind: 'concept', key: cKey, route: [{ table: 'concepts' }], graph: k }, 'sets');
  assert(tHref === `/explorer/concept/${cKey}/sets?graph=${k}`, `tabTo keeps graph: ${tHref}`);

  const links = trail.stepLinks([...route, { node: nKey }], null, k);
  assert(links[0] === `/explorer/concepts?graph=${k}`, `graph step links to tapestry concepts: ${links[0]}`);
  assert(links[2] === `/explorer/concept/${cKey}?graph=${k}`, `concept step keeps graph: ${links[2]}`);

  const names = new Map([[k, 'physics']]);
  assert(trail.stepLabel({ graph: true }, names, WORDS) === 'Whole graph', 'whole graph step label');
  assert(trail.stepLabel({ graph: true, tapestry: k }, names, WORDS) === 'physics', 'named tapestry step label');
  assert(trail.stepLabel({ graph: true, tapestry: k }, new Map(), WORDS) === k.slice(0, 8), 'unresolved tapestry key cut to 8');
});

test('GP-LIB-4: rightPaneModel & picker labels render every kind state correctly', () => {
  const { mod: gp } = load('explorerGraphPicker');
  const { mod: addr } = load('explorerAddress');
  const { mod: { WORDS, fill } } = load('explorerWords');
  const k = '11111111-2222-4333-8444-555555555555';

  assert(gp.pickerButtonLabel(null, null, WORDS, fill) === 'Whole graph', 'picker button whole graph');
  assert(gp.pickerButtonLabel(k, 'physics', WORDS, fill) === 'Tapestry: physics', 'picker button tapestry');
  assert(gp.searchBoxLabel(null, null, WORDS, fill) === 'Search the whole graph', 'search label whole');
  assert(gp.searchBoxLabel(k, 'physics', WORDS, fill) === 'Search the tapestry physics', 'search label tapestry');

  const data = { counts: { tapestry: 1, brain: 0, conceptGraph: 92, other: 184 }, tapestries: [{ tapestryKey: k, name: 'physics' }] };
  const wholeM = gp.rightPaneModel('whole', data, k, WORDS, addr.conceptsPath);
  assert(wholeM.items[0].href === '/explorer/concepts' && wholeM.items[0].inView === false, 'whole inactive while inside tapestry');

  const tapM = gp.rightPaneModel('tapestry', data, k, WORDS, addr.conceptsPath);
  assert(tapM.items.length === 1 && tapM.items[0].inView === true && tapM.items[0].href === `/explorer/concepts?graph=${k}`, 'active tapestry marked inView');

  const emptyTap = gp.rightPaneModel('tapestry', { counts: { tapestry: 0 }, tapestries: [] }, null, WORDS, addr.conceptsPath);
  assert(emptyTap.lines[0] === WORDS.X65, 'empty tapestry message X65');

  assert(gp.rightPaneModel('brain', data, null, WORDS, addr.conceptsPath).lines[0] === WORDS.X61, 'brain 0 -> X61');
  const cgM = gp.rightPaneModel('conceptGraph', data, null, WORDS, addr.conceptsPath);
  assert(cgM.lines[0] === WORDS.X62 && cgM.lines[1] === WORDS.X63, 'conceptGraph -> X62 + X63');
  const otherZero = gp.rightPaneModel('other', { counts: { other: 0 }, tapestries: [] }, null, WORDS, addr.conceptsPath);
  assert(otherZero.lines[0] === WORDS.X64, 'other 0 -> X64');
  const otherPos = gp.rightPaneModel('other', data, null, WORDS, addr.conceptsPath);
  assert(otherPos.lines[0] === WORDS.X62 && otherPos.lines[1] === WORDS.X63, 'other > 0 -> X62 + X63');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try { await t.fn(); pass++; }
    catch (e) { fail++; failures.push({ name: t.name, error: e.message || String(e) }); }
  }
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => {
    console.log(`${r.pass} passed, ${r.fail} failed`);
    if (r.fail > 0) {
      for (const f of r.failures) console.error('FAIL:', f.name, '\n', f.error);
      process.exit(1);
    }
  });
}

module.exports = { run };
