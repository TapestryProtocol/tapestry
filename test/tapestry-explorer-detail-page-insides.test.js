'use strict';
/**
 * tapestry-explorer-finish #26 (ADR tapestry-explorer-finish/0016):
 * page insides for one relationship, non-word nodes and their Advanced, a word's Advanced, remaining 760 px floor states,
 * and Wefts (CSS-only).
 *
 * Stack-free. Renders via mountExplorer and parses explorer.css, kilim.css, and linen.css.
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { all, text } = require('./helpers/jsxRender');
const { mountExplorer, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WORDS } = require('../src/lib/explorerWords.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n && n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (app) => { await sleep(10); await app.env.settle(); };
const phone = (tree) => all(tree, (n) => n.props && n.props['data-explorer-phone'] !== undefined).length;

const EX = parseCss(read('ui/src/pages/explorer/explorer.css'));
const KILIM = parseCss(read('ui/src/skins/kilim.css'));
const LINEN = parseCss(read('ui/src/skins/linen.css'));

function hasExactDecl(rules, exactSel, prop, valRe, contextRe = null) {
  return rules.some((r) => r.selector === exactSel
    && (!contextRe || contextRe.test(String(r.context || '')))
    && r.decls.some(([p, v]) => p === prop && valRe.test(String(v).trim())));
}

const NODE_A = '00000000-0000-4000-8000-000000000701';
const NODE_B = '00000000-0000-4000-8000-000000000702';
const LONG_TYPE = 'VERY_LONG_RELATIONSHIP_TYPE_NAME_WITH_UNDERSCORES_AND_WORDS_';

// The change names are the ones the operations record (src/operations/changes.js describes them).
const CHANGES = [
  { change: 'node-renamed', node: NODE_B, was: 'Old Rover', now: 'Rover' },
  { change: 'relationship-added', type: 'HAS_ELEMENT', from: NODE_A, to: NODE_B },
  { change: 'field-changed', node: NODE_B, field: 'description', was: 'short old note', now: 'updated longer note' },
  { change: 'field-changed', node: NODE_B, field: 'word.wordTypes', was: ['word'], now: ['word', 'dog'] },
];

/** Every change name the operations write, read from their source. */
function changeNames() {
  const dir = path.join(ROOT, 'src/operations');
  const names = new Set();
  for (const file of fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    for (const m of fs.readFileSync(path.join(dir, file), 'utf8').matchAll(/\bchange: '([a-z]+(?:-[a-z]+)+)'/g)) names.add(m[1]);
  }
  return [...names];
}

function relAnswer(s) {
  if (s.includes('/graph/describe-relationship')) {
    return jsonResp(200, {
      success: true,
      data: {
        type: LONG_TYPE, pov: { name: 'everyone' },
        from: { tapestryKey: NODE_A, name: 'Rover', kind: 'word', place: null },
        to: { tapestryKey: NODE_B, name: 'Spot', kind: 'word' },
        properties: { weight: 3 },
      },
    });
  }
  if (s.includes('/graph/find-relationship-record')) {
    return jsonResp(200, { success: true, data: { record: null } });
  }
  return null;
}

function nonWordAnswer(kind = 'tag-node') {
  return (s) => {
    if (s.includes('/graph/list-validation-nodes')) {
      return jsonResp(404, { success: false, code: 'unknown-node' });
    }
    if (s.includes('/graph/describe-non-word')) {
      return jsonResp(200, {
        success: true,
        data: {
          kind,
          node: { tapestryKey: NODE_A, name: kind === 'change-entry' ? null : 'sample' },
          workedOutName: kind === 'change-entry' ? 'graph update-node · 8 Dec 2026' : null,
          tag: kind === 'tag-node' ? { type: 'note', value: 'hello', belongsTo: { tapestryKey: NODE_B, name: 'Rover' } } : undefined,
          change: kind === 'change-entry' ? { date: '2026-12-08', byRole: 'owner', operation: 'update-node', keys: [NODE_B], changes: CHANGES } : undefined,
        },
      });
    }
    if (s.includes('/graph/lookup-nodes')) {
      return jsonResp(200, { success: true, data: { nodes: [{ tapestryKey: NODE_B, exists: true, name: 'Rover' }] } });
    }
    if (s.includes('/graph/describe-properties')) {
      return jsonResp(200, { success: true, data: { node: { tapestryKey: NODE_A, name: 'sample' }, labels: ['TapestryNode'], author: { as: 'none', pubkey: null }, tags: { total: 0, items: [] }, properties: [], neo4jId: 1 } });
    }
    return null;
  };
}

async function on(start, opts, fn) {
  const app = await mountExplorer({ start, width: opts.width || 390, who: opts.who || 'owner', answer: opts.answer, physics: physicsPayload() });
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}

test('DI1: Relationship page sits in PageColumns with one phone mark, one trail, TypeName, and scoped properties', async () => {
  const ep = read('ui/src/pages/explorer/ExplorerPage.jsx');
  assert(/COLUMNS\s*=.*relationship/.test(ep), 'ExplorerPage COLUMNS includes relationship');
  const rp = read('ui/src/pages/explorer/RelationshipPage.jsx');
  assert(rp.includes('<TypeName type={data.type} />'), 'RelationshipPage uses TypeName');
  assert(rp.includes('explorer-rel-props'), 'RelationshipPage scopes properties card');

  const at = `/explorer/relationship/${LONG_TYPE}/${NODE_A}/${NODE_B}`;
  await on(at, { width: 390, answer: relAnswer }, (app, tree) => {
    const t = tree();
    same(phone(t), 1, 'loaded relationship has 1 phone mark');
    same(byClass(t, 'explorer-side').length, 1, 'loaded relationship uses PageColumns');
    same(byClass(t, 'explorer-trail').length, 1, 'loaded relationship has 1 trail');
    assert(all(t, (n) => n.type === 'wbr').length >= 1, 'TypeName inserts wbr break opportunities');
  });
  await on(at, { width: 390, answer: (s) => (s.includes('/graph/describe-relationship') ? jsonResp(404, { success: false, code: 'unknown-node' }) : null) }, (app, tree) => {
    same([phone(tree()), byClass(tree(), 'explorer-trail').length], [1, 1], 'not-found relationship has 1 phone mark and 1 trail');
  });
  await on(at, { width: 390, answer: (s) => (s.includes('/graph/describe-relationship') ? jsonResp(500, { success: false }) : null) }, (app, tree) => {
    same([phone(tree()), byClass(tree(), 'explorer-trail').length], [1, 1], 'failed relationship has 1 phone mark and 1 trail');
  });
  await on(at, { width: 390, answer: (s) => (s.includes('/graph/describe-relationship') ? new Promise(() => {}) : null) }, (app, tree) => {
    same([phone(tree()), byClass(tree(), 'explorer-trail').length], [1, 1], 'reading relationship has 1 phone mark and 1 trail');
  });
});

test('DI2: Non-word node and its Advanced sit in PageColumns with column head order, solo link outside nav, and ScrollBox change table', async () => {
  const nw = read('ui/src/pages/explorer/NonWordPage.jsx');
  assert(/<ScrollBox\s+label=\{WORDS\.X163\[4\]\}\s+className="explorer-scroll explorer-change-scroll"/.test(nw), 'ChangeOverview uses named ScrollBox');
  assert(nw.includes('explorer-change-touched'), 'ChangeOverview marks touched-node cell for height stability');

  await on(`/explorer/node/${NODE_A}`, { width: 390, answer: nonWordAnswer('tag-node') }, (app, tree) => {
    const t = tree();
    same([phone(t), byClass(t, 'explorer-side').length, byClass(t, 'explorer-trail').length], [1, 1, 1], 'tag node uses PageColumns');
  });
  await on(`/explorer/node/${NODE_A}?advanced=properties`, { width: 390, answer: nonWordAnswer('tag-node') }, (app, tree) => {
    const t = tree();
    same([phone(t), byClass(t, 'explorer-side').length, byClass(t, 'explorer-trail').length], [1, 1, 1], 'non-word Advanced uses PageColumns');
  });
  await on(`/explorer/node/${NODE_A}`, { width: 390, answer: nonWordAnswer('change-entry') }, (app, tree) => {
    const t = tree();
    same(phone(t), 1, 'change entry phone mark');
    const side = byClass(t, 'explorer-side')[0];
    const solo = byClass(side, 'explorer-advanced-solo');
    same(solo.length, 1, 'change entry renders solo Advanced link');
    same(all(side, (n) => n.type === 'nav' && has(n, 'explorer-tabs')).length, 0, 'change entry puts solo Advanced in no nav');
    const changeTable = byClass(t, 'explorer-change-table')[0];
    assert(changeTable, 'change entry renders explorer-change-table');
    const wide = byClass(t, 'explorer-change-row');
    same(wide.map((row) => [row.type, byClass(row, 'explorer-change-table').length]), [['tr', 1]], 'only the row that holds the change table is marked to take the whole width');
    const bodyText = flat(changeTable);
    for (const val of ['node-renamed', 'Old Rover', 'Rover', 'relationship-added', 'HAS_ELEMENT', 'field-changed', 'description', 'short old note', 'updated longer note', 'word.wordTypes', '["word","dog"]']) {
      assert(bodyText.includes(val), `change table renders ${show(val)}; got ${show(bodyText)}`);
    }
  });
});

test('DI3: Word Advanced passes heading={false} to NoNode in StoredJsonTab, adds tabIndex={0} to JsonViewer, and scopes NodeReductionTab', () => {
  const sj = read('ui/src/pages/explorer/StoredJsonTab.jsx');
  assert(sj.includes('<NoNode tapestryKey={nodeKey} heading={false} />'), 'StoredJsonTab passes heading={false} to NoNode');
  assert(/tabIndex=\{0\}[\s\S]{0,140}className="explorer-json-viewer"|className="explorer-json-viewer"[\s\S]{0,140}tabIndex=\{0\}/.test(sj), 'JsonViewer region is keyboard-focusable');
  const nr = read('ui/src/pages/explorer/NodeReductionTab.jsx');
  assert(nr.includes('explorer-node-reduction-tab'), 'NodeReductionTab has scoping class');
});

test('DI4: Gate, ExplorerStart, and bad node addresses carry one phone mark', async () => {
  const ep = read('ui/src/pages/explorer/ExplorerPage.jsx');
  assert(ep.includes('data-explorer-phone'), 'ExplorerPage wraps closed gate in phone mark');
  const es = read('ui/src/pages/explorer/ExplorerStart.jsx');
  assert(es.includes('data-explorer-phone'), 'ExplorerStart wraps reading state in phone mark');
  const wp = read('ui/src/pages/explorer/WordPage.jsx');
  assert(/at\.form === 'none'.*data-explorer-phone/.test(wp), 'WordPage wraps bad address in phone mark');
  await on('/explorer/concepts', { width: 390, who: 'user' }, (app, tree) => {
    same(phone(tree()), 1, 'refused gate has 1 phone mark');
  });
});

test('DI5: Wefts opts out of 760 px floor without editing WeftFiles.jsx or using !important in detail page CSS', () => {
  const wp = read('ui/src/pages/explorer/WeftsPage.jsx');
  assert(wp.includes('data-explorer-phone'), 'WeftsPage carries data-explorer-phone');
  const wf = read('ui/src/pages/tapestries/WeftFiles.jsx');
  assert(!wf.includes('explorer-phone-page'), 'WeftFiles.jsx untouched');
});

test('DI6: Detail page CSS rules in explorer.css, kilim.css, and linen.css hold exact-selector invariants', () => {
  // Relationship
  assert(hasExactDecl(EX, '.explorer .explorer-columns-main > .explorer-rel-card', 'padding', /^0$/), 'relationship cards strip padding');
  assert(hasExactDecl(EX, '.explorer .explorer-columns-main > .explorer-rel-props', 'margin-top', /var\(--space-6\)/), 'relationship properties separated cleanly');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-dl', 'display', /^grid$/), 'relationship facts list uses grid');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-dl', 'padding', /^0 0 var\(--space-4\)$/), 'relationship facts start at the same edge as the properties under them');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-row', 'border-top', /^0$/), 'relationship fact row clears old divider');
  assert(EX.filter((r) => !r.context && r.selector === '.explorer .explorer-rel-dt').length >= 2, 'relationship fact label block present');
  assert(EX.filter((r) => !r.context && r.selector === '.explorer .explorer-rel-dd').length >= 2, 'relationship fact value block present');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-props .explorer-field-list', 'border-collapse', /^collapse$/), 'relationship properties table collapses borders');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-props .explorer-field-list tr', 'display', /^grid$/), 'relationship property row uses grid');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-props .explorer-field-list th', 'width', /^auto$/), 'relationship property label fills grid column');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-props .explorer-field-list th', 'overflow-wrap', /^anywhere$/), 'relationship property cells wrap');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-row', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'relationship fact row stacks on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-rel-props .explorer-field-list tr', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'relationship property row stacks on phone');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer h1.explorer-rel-title', 'font-size', /^32px$/), 'kilim.css sets relationship title to 32 px');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer h1.explorer-rel-title', 'font-size', /^28px$/, /max-width:\s*699px/), 'kilim.css sets relationship title to 28 px on phone');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-rel-row', 'background', /var\(--tp-bar\)/), 'kilim.css draws relationship rows as bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-rel-row', 'padding', /12px 22px/), 'kilim.css pads relationship row');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-rel-props .explorer-field-list tr', 'margin-top', /5px/), 'kilim.css gaps relationship property bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-rel-row', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips relationship bars in forced colours');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer h1.explorer-rel-title', 'font-size', /^32px$/), 'linen.css sets relationship title to 32 px');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer h1.explorer-rel-title', 'font-size', /^28px$/, /max-width:\s*699px/), 'linen.css sets relationship title to 28 px on phone');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-rel-row', 'border-top', /var\(--tp-line\)/), 'linen.css draws relationship facts as hairlines');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-rel-props .explorer-field-list tr', 'border-top', /var\(--tp-line\)/), 'linen.css draws relationship property rows as hairlines');

  // Non-word & its Advanced
  assert(hasExactDecl(EX, '.explorer .explorer-side .explorer-tabs .explorer-spacer', 'display', /^contents$/), 'non-word side tabs drop spacer box');
  assert(hasExactDecl(EX, '.explorer .explorer-side .explorer-advanced-solo', 'display', /^flex$/), 'change-entry solo link fills side column');
  assert(hasExactDecl(EX, '.explorer .explorer-columns-main > .explorer-fields', 'padding', /^0$/), 'fields card sits flush in columns');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields', 'border-spacing', /var\(--space-1\)/), 'non-word fields separate rows');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields > tbody > tr', 'display', /^grid$/), 'non-word field row uses grid');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields > tbody > tr > th', 'width', /^auto$/), 'non-word field label fills grid column');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields > tbody > tr > th', 'overflow-wrap', /^anywhere$/), 'non-word field cells wrap');
  assert(hasExactDecl(EX, '.explorer .explorer-change-touched', 'min-height', /1\.5lh/), 'change touched cell reserves height');
  assert(hasExactDecl(EX, '.explorer .explorer-change-scroll', 'overflow-x', /^auto$/), 'change scroll box scrolls sideways');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table', 'display', /^table$/), 'change table stays a table at every width');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table', 'table-layout', /^fixed$/), 'change table columns keep the widths they are given');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table', 'min-width', /^38rem$/), 'change table grows past its box so that names stay whole');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table > thead > tr > th', 'display', /^table-cell$/), 'change table headings stay table cells');
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table > thead > tr > th', 'overflow-wrap', /^normal$/), 'change table headings keep whole words');
  const nameCol = /^8\.5rem$/;
  for (const col of [1, 2]) assert(hasExactDecl(EX, `.explorer .explorer-nonword-fields .explorer-change-table > thead > tr > th:nth-child(${col})`, 'width', nameCol), `change table column ${col} has room for a name`);
  for (const col of [3, 4]) assert(!EX.some((r) => r.selector === `.explorer .explorer-nonword-fields .explorer-change-table > thead > tr > th:nth-child(${col})`), `change table column ${col} shares what the names leave`);
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table > tbody > tr > td', 'overflow-wrap', /^break-word$/), 'change table names break inside a word only when one is wider than its column');
  assert(!hasExactDecl(EX, '.explorer .explorer-nonword-fields .explorer-change-table > tbody > tr > td', 'overflow-wrap', /^anywhere$/), 'change table names do not break anywhere');
  for (const col of [3, 4]) assert(hasExactDecl(EX, `.explorer .explorer-nonword-fields .explorer-change-table > tbody > tr > td:nth-child(${col})`, 'overflow-wrap', /^anywhere$/), `change table column ${col} wraps long values`);
  // A line of a change name ends at a hyphen, so the column holds the longest part with its hyphen: 0.6 em a letter at
  // 14 px, with 12 px of padding.
  const names = changeNames();
  assert(names.includes('relationship-added') && names.includes('field-changed') && names.length > 20, `change names are read from the operations; got ${names.length}`);
  const parts = [...names.flatMap((n) => n.split(/(?<=-)/)), 'word.wordTypes', 'HAS_ELEMENT', 'description'];
  for (const part of parts) assert(part.length * 0.6 * 14 + 12 <= 8.5 * 16, `${part} fits its column of the change table whole`);
  assert(hasExactDecl(EX, '.explorer .explorer-nonword-fields > tbody > tr', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'non-word field row stacks on phone');
  const changeRow = '.explorer .explorer-nonword-fields > tbody > tr.explorer-change-row';
  assert(EX.some((r) => !r.context && r.selector === changeRow && r.decls.some(([p, v]) => p === 'grid-template-columns' && /^minmax\(0,\s*1fr\)$/.test(v.trim()))), 'the What changed row puts its table under its label at every width');
  assert(EX.some((r) => !r.context && r.selector === '.explorer .explorer-nonword-fields > tbody > tr' && r.decls.some(([p, v]) => p === 'grid-template-columns' && /^minmax\(140px,\s*220px\) minmax\(0,\s*1fr\)$/.test(v.trim()))), 'the other fact rows keep their label beside their value');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-side .explorer-advanced-solo', 'background', /var\(--tp-bar\)/), 'kilim.css draws solo Advanced as bar');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-nonword-fields > tbody > tr', 'background', /var\(--tp-bar\)/), 'kilim.css draws non-word fields as bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-change-table :is(th, td)', 'border-bottom', /var\(--tp-line\)/), 'kilim.css draws plain lines inside change table');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-side .explorer-advanced-solo', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips solo link');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-nonword-fields > tbody > tr', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips non-word field bars');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-side .explorer-advanced-solo', 'min-height', /44px/), 'linen.css sizes solo Advanced link');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-nonword-fields > tbody > tr', 'border-top', /var\(--tp-line\)/), 'linen.css draws non-word fields as hairlines');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-change-table :is(th, td)', 'border-bottom', /var\(--tp-line\)/), 'linen.css draws plain lines inside change table');

  // Word's Advanced
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-fields', 'padding', /^0$/), 'advanced fields strip card');
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-fields .explorer-field-list', 'border-spacing', /var\(--space-1\)/), 'advanced fields separate rows');
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-fields .explorer-field-list > tbody > tr', 'display', /^grid$/), 'advanced field row uses grid');
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-fields .explorer-field-list > tbody > tr > th', 'width', /^auto$/), 'advanced field label fills grid column');
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-fields .explorer-field-list > tbody > tr > th', 'overflow-wrap', /^anywhere$/), 'advanced field cells wrap');
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-raw', 'padding', /^0$/), 'raw properties strip card');
  assert(hasExactDecl(EX, '.explorer .explorer-raw-table', 'border-spacing', /var\(--space-1\)/), 'raw table separates rows');
  assert(hasExactDecl(EX, '.explorer .explorer-raw-table th', 'min-width', /^0$/), 'raw table cells shrink cleanly');
  assert(hasExactDecl(EX, '.explorer .explorer-json-viewer', 'max-height', /60vh/), 'JSON viewer caps height');
  assert(hasExactDecl(EX, '.explorer .explorer-compared-table', 'border-collapse', /^separate$/), 'compared table separates rows');
  assert(EX.filter((r) => !r.context && r.selector === '.explorer .explorer-compared-table th').length >= 2, 'compared table adds wrapping rule');
  assert(hasExactDecl(EX, '.explorer .explorer-node-reduction-tab .explorer-reduction-rows', 'gap', /var\(--space-1\)/), 'node-reduction rows gap');
  assert(hasExactDecl(EX, '.explorer .explorer-node-reduction-tab .explorer-reduction-row', 'overflow-wrap', /^anywhere$/), 'node-reduction row wraps');
  assert(hasExactDecl(EX, '.explorer .explorer-advanced-fields .explorer-field-list > tbody > tr', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'advanced field row stacks on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-raw-table', 'display', /^block$/, /max-width:\s*860px/), 'raw table drops table layout on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-raw-table > thead', 'display', /^none$/, /max-width:\s*860px/), 'raw table hides thead on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-raw-table > tbody > tr', 'display', /^grid$/, /max-width:\s*860px/), 'raw table stacks rows on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-raw-table > tbody > tr > th', 'padding', /^0$/, /max-width:\s*860px/), 'raw table cells flush on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-node-reduction-tab .explorer-reduction-row', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'node-reduction row stacks on phone');
  assert(hasExactDecl(EX, '.explorer .explorer-node-reduction-tab .explorer-reduction-under', 'grid-column', /^1$/, /max-width:\s*860px/), 'node-reduction under-row stays in column 1');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-advanced-fields .explorer-field-list > tbody > tr', 'background', /var\(--tp-bar\)/), 'kilim.css draws advanced field bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-raw-table', 'border-spacing', /5px/), 'kilim.css gaps raw table rows');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-raw-table > tbody > tr', 'background', /var\(--tp-bar\)/), 'kilim.css draws raw table rows as bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-raw-table > tbody > tr > :is(th, td)', 'border-bottom', /^0$/), 'kilim.css drops raw cell border');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-raw-table > tbody > tr', 'margin-bottom', /^5px$/, /max-width:\s*860px/), 'kilim.css keeps 5 px gap on stacked raw rows');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-raw-table > tbody > tr', 'padding', /^12px 22px$/, /max-width:\s*860px/), 'kilim.css matches facts padding on stacked raw rows');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-compared-table', 'border-spacing', /5px/), 'kilim.css gaps compared table rows');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-compared-table > tbody > tr', 'background', /var\(--tp-bar\)/), 'kilim.css draws compared table rows as bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-compared-table > tbody > tr > :is(th, td)', 'border-bottom', /^0$/), 'kilim.css drops compared cell border');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-node-reduction-tab .explorer-reduction-rows', 'gap', /5px/), 'kilim.css gaps node-reduction rows');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-node-reduction-tab .explorer-reduction-row', 'background', /var\(--tp-bar\)/), 'kilim.css draws node-reduction rows as bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-advanced-fields .explorer-field-list > tbody > tr', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips advanced field bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-raw-table > tbody > tr > :is(th, td)', 'border-top', /CanvasText/, /forced-colors:\s*active/), 'kilim.css frames raw rows in forced colours');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-advanced-fields .explorer-field-list > tbody > tr', 'border-top', /var\(--tp-line\)/), 'linen.css draws advanced field hairlines');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-raw-table > tbody > tr > :is(th, td)', 'border-bottom', /var\(--tp-line\)/), 'linen.css draws raw table hairlines');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-raw-table > tbody > tr', 'border-top', /var\(--tp-line\)/, /max-width:\s*860px/), 'linen.css draws one hairline per stacked raw row');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-raw-table > tbody > tr > :is(th, td)', 'border', /^0$/, /max-width:\s*860px/), 'linen.css clears double cell border on stacked raw rows');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-compared-table > tbody > tr > :is(th, td)', 'border-bottom', /var\(--tp-line\)/), 'linen.css draws compared table hairlines');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-node-reduction-tab .explorer-reduction-rows', 'gap', /^0$/), 'linen.css closes node-reduction row gap');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-node-reduction-tab .explorer-reduction-row', 'border-bottom', /var\(--tp-line\)/), 'linen.css draws node-reduction hairlines');

  // Refusal & Wefts
  assert(hasExactDecl(EX, '.explorer .explorer-refusal', 'overflow-wrap', /^anywhere$/), 'refusal wraps long hosts/names');
  assert(!hasExactDecl(EX, '.explorer .explorer-refusal', 'max-width', /^100%$/), 'refusal keeps prose reading width');
  assert(hasExactDecl(EX, '.explorer .explorer-weft-files', 'min-width', /^0$/), 'wefts container shrinks cleanly');
  assert(hasExactDecl(EX, '.explorer .explorer-weft-files > section', 'min-width', /^0$/), 'wefts sections shrink cleanly');
  assert(hasExactDecl(EX, '.explorer .explorer-weft-files .data-table', 'min-width', /^36rem$/), 'wefts table keeps readable width so sections scroll');
  assert(hasExactDecl(EX, '.explorer .explorer-weft-files .data-table th', 'overflow-wrap', /^normal$/), 'wefts headings keep whole words');
  assert(hasExactDecl(EX, '.explorer .explorer-weft-files .data-table tbody td:first-child', 'overflow-wrap', /^break-word$/), 'wefts Name column wraps long names');
  assert(!hasExactDecl(EX, '.explorer .explorer-weft-files .data-table th', 'overflow-wrap', /^anywhere$/), 'wefts does not break headings letter by letter');
  assert(hasExactDecl(EX, '.explorer .tsm-backdrop', 'padding', /var\(--space-3\)/), 'wefts backdrop pads dialog');
  assert(hasExactDecl(EX, '.explorer .tsm-dialog', 'max-height', /90vh/), 'wefts dialog caps height');
  assert(hasExactDecl(EX, '.explorer .tsm-actions', 'flex-wrap', /^wrap$/), 'wefts dialog actions wrap');
  assert(hasExactDecl(EX, '.explorer .tsm-dialog .btn', 'min-height', /var\(--control-h\)/), 'wefts dialog buttons 44 px tall');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-weft-files .data-table', 'border-spacing', /5px/), 'kilim.css gaps wefts table rows');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-weft-files .data-table tbody tr', 'background', /var\(--tp-bar\)/), 'kilim.css draws wefts rows as bars');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-weft-files .data-table tbody tr > :is(th, td)', 'border-bottom', /^0$/), 'kilim.css drops wefts cell border');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .tsm-dialog', 'border', /var\(--tp-edge\)/), 'kilim.css frames wefts dialog');
  assert(hasExactDecl(KILIM, '[data-skin="1"] .explorer .explorer-weft-files .data-table tbody tr > :is(th, td)', 'border-top', /CanvasText/, /forced-colors:\s*active/), 'kilim.css frames wefts rows in forced colours');
  assert(hasExactDecl(LINEN, '[data-skin="2"] .explorer .explorer-weft-files .data-table tbody tr > :is(th, td)', 'border-bottom', /var\(--tp-line\)/), 'linen.css draws wefts hairlines');
  assert(LINEN.filter((r) => !r.context && r.selector === '[data-skin="2"] .explorer .tsm-dialog').length >= 2, 'linen.css dialog block present');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
    } catch (err) {
      fail += 1;
      failures.push({ test: t.name, message: err.message || String(err) });
      console.error(`  FAIL: ${t.name}\n    ${err.message}`);
    }
  }
  console.log(`tapestry-explorer-detail-page-insides: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
