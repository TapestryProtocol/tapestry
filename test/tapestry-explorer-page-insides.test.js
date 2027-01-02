'use strict';
/**
 * tapestry-explorer-finish #25 (ADR tapestry-explorer-finish/0015):
 * page insides for Nodes, Health Audit, Findings, and search results.
 *
 * Stack-free. Renders the Explorer via jsxRender/mountExplorer and parses explorer.css, kilim.css, and linen.css.
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WORDS, FINDINGS, WEFTS, DEMO, fill } = require('../src/lib/explorerWords.js');
const { healthAuditPath } = require('../src/lib/explorerAddress.js');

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

function hasExactDecl(rules, exactSel, prop, valRe) {
  return rules.some((r) => r.selector === exactSel
    && r.decls.some(([p, v]) => p === prop && valRe.test(String(v).trim())));
}
function hasDecl(rules, selectorSub, prop, valRe, contextRe = null) {
  return rules.some((r) => r.selector.includes(selectorSub)
    && (!contextRe || contextRe.test(String(r.context || '')))
    && r.decls.some(([p, v]) => p === prop && valRe.test(String(v).trim())));
}

const NODE_WORD = '00000000-0000-4000-8000-000000000501';
const NODE_DOC = '00000000-0000-4000-8000-000000000502';
const CONCEPT_DOG = '00000000-0000-4000-8000-000000000510';
const LONG_NAME = 'n'.repeat(120);

function nodesAnswer(s) {
  if (s.includes('/graph/list-labels')) {
    return jsonResp(200, {
      success: true,
      data: { pov: { name: 'everyone' }, bound: 50000, stored: false, labels: [{ label: 'ListItem', count: 2 }, { label: 'TapestryNode', count: 2 }] },
    });
  }
  if (s.includes('/graph/list-nodes')) {
    return jsonResp(200, {
      success: true,
      data: {
        pov: { name: 'everyone' }, wordKey: keys.word, total: 2, matched: 2, offset: 0, bound: 50000, held: 2, listed: true,
        nodes: [
          { tapestryKey: NODE_WORD, name: 'Rover', kind: 'word', labels: ['ListItem', 'TapestryNode'], concepts: [{ tapestryKey: CONCEPT_DOG, name: 'dog' }], description: 'A dog.' },
          { tapestryKey: NODE_DOC, name: LONG_NAME, kind: 'outside', labels: ['TapestryNode'], concepts: [], description: null },
        ],
      },
    });
  }
  if (s.includes('/graph/check-nodes')) {
    return jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, entries: [] } });
  }
  return null;
}

function auditAnswer(s) {
  if (s.includes('/graph/check-json-schemas')) {
    const pass = { outcome: 'passes', cause: null, findings: [] };
    return jsonResp(200, {
      success: true,
      data: {
        pov: { name: 'everyone' }, total: 1, cursor: null,
        concepts: [{
          tapestryKey: CONCEPT_DOG, name: 'dog', key: 'dog', firmware: false, hasSuperset: true,
          schemas: [{
            tapestryKey: NODE_DOC, name: 'JSON schema for dog', tapestryJson: pass, usable: { ...pass, problem: null },
            propertyTree: { ...pass, primaryProperties: [NODE_WORD] },
            propertyTreeMatch: { ...pass, blockedBy: null, unreadable: 0, differences: { schema: 0, tree: 0, type: 0 } },
            fields: { named: 3, held: 3 },
          }],
        }],
      },
    });
  }
  if (s.includes('/graph/list-node-status')) {
    return jsonResp(200, {
      success: true,
      data: {
        pov: { name: 'everyone' }, total: 1, words: 1, reduced: 0,
        orphans: { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 },
        keys: { outcome: 'passes', missing: 0, shared: 0, sharers: 0 },
        listed: true, concepts: [{ tapestryKey: CONCEPT_DOG, name: 'dog' }],
        rows: [{ tapestryKey: NODE_WORD, name: 'Rover', kind: 'word', concepts: [0], orphan: false, key: 'unique', holders: 1, reduced: false }],
      },
    });
  }
  if (s.includes('/graph/check-validation')) {
    return jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, entries: [{ node: NODE_WORD, outcome: 'passes', causes: [], concepts: [] }] } });
  }
  if (s.includes('/graph/check-reduction-states')) {
    return jsonResp(200, {
      success: true,
      data: { pov: { name: 'everyone' }, entries: [{ node: NODE_WORD, state: 'ready', part: null, atoms: null, reasons: [] }] },
    });
  }
  return null;
}

function findingsAnswer(s) {
  if (s.includes('/api/tapestry/rules/check-wire')) {
    return jsonResp(200, {
      success: true,
      data: { tight: true, mode: 'enforce', missing: [], nodes: 1, triples: 2, rules: [{ rule: 'r1', says: 'Every node has a key.' }], brokenEnds: [] },
    });
  }
  if (s.includes('/api/tapestry/lifecycle/list-wefts')) {
    return jsonResp(200, {
      success: true,
      data: { on: true, mayLoad: true, warp: { sha256: 'abcdef1234567890', inGraph: 10 }, wefts: [{ name: 'core', version: '1.0.0', stratum: true, inGraph: 5, nodes: 5, beneath: [] }] },
    });
  }
  if (s.includes('/api/fiber-demo')) {
    return jsonResp(200, { success: true, data: { on: true } });
  }
  return null;
}

function searchAnswer(s) {
  if (s.includes('/graph/search-explorer')) {
    return jsonResp(200, {
      success: true,
      data: {
        q: 'photon', words: ['photon'], offset: 0, limit: 25, total: 1, complete: true, offloaded: 0, pov: { name: 'everyone' },
        results: [{ tapestryKey: NODE_WORD, name: 'photon', kind: 'word', places: ['Name'], passage: 'A photon is a packet of light.', concepts: [] }],
      },
    });
  }
  return null;
}

async function on(start, opts, fn) {
  const app = await mountExplorer({ start, width: opts.width || 390, answer: opts.answer, physics: opts.physics || physicsPayload() });
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}

test('PI1: Nodes carries one phone mark in every state (whole graph, tapestry, missing, down, failure)', async () => {
  const cases = [
    ['/explorer/nodes', nodesAnswer],
    [`/explorer/nodes?graph=${keys.physics}`, nodesAnswer],
    [`/explorer/nodes?graph=${keys.missing}`, nodesAnswer],
    [`/explorer/nodes?graph=${keys.down}`, nodesAnswer],
    ['/explorer/nodes', (s) => (s.includes('/graph/list-nodes') ? jsonResp(503, { success: false, error: 'down', code: 'service-unavailable' }) : nodesAnswer(s))],
    ['/explorer/nodes', (s) => (s.includes('/graph/list-nodes') ? jsonResp(500, { success: false }) : nodesAnswer(s))],
  ];
  for (const [at, answer] of cases) {
    await on(at, { answer }, (app, tree) => same(phone(tree()), 1, at));
  }
});

test('PI2: Nodes folds on a phone with FoldedNamed headings, strips card ground, keeps In by reachable, and opens preview as a sheet', async () => {
  for (const at of ['/explorer/nodes', `/explorer/nodes?graph=${keys.physics}`]) {
    await on(at, { width: 390, answer: nodesAnswer }, async (app, tree) => {
      const t = tree();
      assert(byClass(t, 'explorer-nodes-card').length === 1, `${at}: explorer-nodes-card present`);
      assert(byClass(t, 'explorer-table-folded').length === 1, `${at}: table folded at 390`);
      const terms = byClass(t, 'explorer-fold-term').map(flat);
      assert(terms.includes(WORDS.X168[1]) && terms.includes(WORDS.X168[2]), `${at}: repeated headings for Kind and Labels`);
      if (at.includes('graph=')) {
        assert(terms.includes(WORDS.X173[0]), 'tapestry Nodes repeats In by heading');
        const inBy = byClass(t, 'explorer-inby-btn');
        same(inBy.length, 1, 'In by button visible when folded');
      }
      const previewBtn = all(t, (n) => n.type === 'button' && flat(n) === WORDS.X69)[0];
      assert(previewBtn, `${at}: Preview button present`);
      await previewBtn.props.onClick({ preventDefault() {}, stopPropagation() {}, currentTarget: {} });
      await settle(app);
      assert(byClass(tree(), 'explorer-preview-sheet').length === 1, `${at}: preview opens as sheet under row at 390`);
    });
  }
  const nodesSrc = read('ui/src/pages/explorer/NodesTable.jsx');
  const tapSrc = read('ui/src/pages/explorer/TapestryNodesTable.jsx');
  assert(nodesSrc.includes('onMoved={dropSheet}') && tapSrc.includes('onMoved={dropSheet}'), 'both Nodes tables drop sheet when rows move');
});

test('PI3: Health Audit keeps shared explorer-picture-card, avoids explorer-graph-picture, moves tabs into left column with explorer-tab-words, and carries one phone mark in every state', async () => {
  const haSrc = read('ui/src/pages/explorer/HealthAuditPage.jsx');
  assert(haSrc.includes('explorer-picture-card') && !haSrc.includes('explorer-graph-picture'), 'HealthAuditPage keeps shared explorer-picture-card and not Picture tab class');
  assert(haSrc.includes('explorer-health-audit-panel') && haSrc.includes('explorer-health-audit-head'), 'HealthAuditPage uses its own classes');

  for (const at of [
    healthAuditPath(null, 'overview'),
    healthAuditPath(null, 'node-status'),
    healthAuditPath(null, 'json-schemas'),
    healthAuditPath(null, 'node-reduction'),
    healthAuditPath(keys.physics, 'overview'),
    healthAuditPath(keys.missing, 'overview'),
    healthAuditPath(keys.down, 'overview'),
  ]) {
    await on(at, { width: 390, answer: auditAnswer }, (app, tree) => {
      const t = tree();
      same(phone(t), 1, `${at}: one phone mark`);
      if (!at.includes(keys.missing) && !at.includes(keys.down)) {
        const side = byClass(t, 'explorer-side')[0];
        const nav = byClass(side, 'explorer-health-audit-tabs');
        same(nav.length, 1, `${at}: tabs inside left column`);
        same(byClass(nav[0], 'explorer-tab-words').length, 4, `${at}: four tab-words spans`);
      }
    });
  }
});

test('PI4: Health Audit Node Status, JSON Schemas, and Node Reduction fold at 390 px, and What is in the way uses named ScrollBox without folding', async () => {
  await on(healthAuditPath(null, 'node-status'), { width: 390, answer: auditAnswer }, (app, tree) => {
    same(byClass(tree(), 'explorer-table-folded').length, 1, 'Node Status table folds');
    assert(byClass(tree(), 'explorer-fold-term').map(flat).includes(WORDS.HA48[1]), 'Node Status repeats Orphan');
  });
  await on(healthAuditPath(null, 'json-schemas'), { width: 390, answer: auditAnswer }, (app, tree) => {
    same(byClass(tree(), 'explorer-table-folded').length, 1, 'JSON Schemas table folds');
    assert(byClass(tree(), 'explorer-fold-term').map(flat).includes(WORDS.HA29[1]), 'JSON Schemas repeats Schema');
  });
  await on(healthAuditPath(null, 'node-reduction'), { width: 390, answer: auditAnswer }, (app, tree) => {
    const tables = byClass(tree(), 'explorer-table');
    assert(tables.length >= 1, 'Node Reduction renders table(s)');
    const nrSrc = read('ui/src/pages/explorer/NodeReduction.jsx');
    assert(/<ScrollBox\s+label=\{WAY\}\s+className="explorer-scroll explorer-woven"/.test(nrSrc), 'InTheWay uses named ScrollBox');
    assert(nrSrc.includes('folded={folded}'), 'Node Reduction word table folds');
    const cells = all(tree(), (n) => n.type === 'td' && byClass(n, 'explorer-reduction-picture').length > 0);
    assert(cells.length > 0, 'a ready word links to its Graphical View');
    for (const cell of cells) {
      const parts = all(cell, (n) => n !== cell && cell.children.includes(n));
      same(parts.length, 2, 'a folded cell holds its heading and one value, so the link stays with its sentence');
      same(byClass(parts[1], 'explorer-reduction-picture').length, 1, 'the link stands inside the value');
    }
  });
});

test('PI5: standalone Health Audit sub-tabs do not break without PanelsProvider, and .explorer-row-of allows wrapping', async () => {
  const nsSrc = read('ui/src/pages/explorer/NodeStatus.jsx');
  const jsSrc = read('ui/src/pages/explorer/JsonSchemasAudit.jsx');
  const nrSrc = read('ui/src/pages/explorer/NodeReduction.jsx');
  for (const [name, src] of [['NodeStatus', nsSrc], ['JsonSchemasAudit', jsSrc], ['NodeReduction', nrSrc]]) {
    assert(src.includes('usePanels'), `${name} reads folded from usePanels`);
  }
  assert(!hasDecl(EX, '.explorer-row-of', 'white-space', /^nowrap$/), '.explorer-row-of does not lock long concept names onto one line');
});

test('PI6: Findings carries one phone mark, wraps wefts table in named ScrollBox, and renders Break it as secondary', async () => {
  await on('/explorer/findings', { width: 390, answer: findingsAnswer }, (app, tree) => {
    const t = tree();
    same(phone(t), 1, 'Findings phone mark');
    assert(byClass(t, 'explorer-weft-scroll').length === 1, 'wefts table wrapped in ScrollBox');
    const demoSrc = read('ui/src/pages/explorer/DemoPanel.jsx');
    assert(!demoSrc.includes('variant="destructive"'), 'DemoPanel does not use destructive red button');
    assert(demoSrc.includes('variant="secondary"'), 'DemoPanel uses secondary button for Break it');
    assert(byClass(t, 'explorer-rule-list').length === 1, 'rule list present');
    assert(all(t, (n) => n.props && n.props['aria-label'] === DEMO.title).length === 1, 'demo section present');
    assert(all(t, (n) => n.props && n.props['aria-label'] === WEFTS.title).length === 1, 'wefts section present');
  });
});

test('PI7: Findings scopes BrokenEnds and keeps broken verdict without role="alert"', async () => {
  const exBlock = EX.filter((r) => r.selector.includes('explorer-broken-ends')
    && r.decls.some(([p, v]) => p === 'border-top' || p === 'padding-top' || p === 'margin-top' || p === 'background' || (p === 'padding' && String(v).trim() !== '0')));
  assert(exBlock.length > 0 && exBlock.every((r) => r.selector.includes('.explorer-findings')), 'new BrokenEnds styling rules stay scoped under .explorer-findings');
  const fSrc = read('ui/src/pages/explorer/FindingsPage.jsx');
  assert(!fSrc.includes('role="alert"'), 'Findings broken verdict keeps no role="alert"');
  assert(fSrc.includes('data-explorer-phone'), 'FindingsPage sets data-explorer-phone');
  assert(fSrc.includes('FINDINGS.rules'), 'FindingsPage keeps rules heading');
});

test('PI8: Search results carries one phone mark, scopes row styles strictly to .explorer-search-card, and breaks long queries', async () => {
  await on('/explorer/search?q=' + 'q'.repeat(120), { width: 390, answer: searchAnswer }, (app, tree) => {
    const t = tree();
    same(phone(t), 1, 'SearchResults phone mark');
    assert(byClass(t, 'explorer-search-card').length === 1, 'search card present');
    assert(byClass(t, 'explorer-search-rows').length === 1, 'search rows present');
  });
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row', 'display', /^grid$/), 'search page row uses grid layout');
  assert(!hasDecl(EX, '.explorer-search-panel .explorer-search-row', 'display', /^grid$/), 'SearchPanel dropdown row untouched');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-row', 'background', /var\(--tp-bar\)/), 'Kilim search row uses bar ground');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-row', 'border-bottom', /var\(--tp-line\)/), 'Linen search row uses hairline divider');
  assert(hasExactDecl(EX, '.explorer .explorer-search-card', 'padding', /^0$/), 'search card strips padding');
});

test('PI9: Nodes, Health Audit, Findings, and search results rules in explorer.css, kilim.css, and linen.css hold sizes, ground stripping, phone stacking, and forced-colours edges', () => {
  const hasRule = (rules, exactSel, contextRe = null) => rules.some((r) => r.selector === exactSel
    && (!contextRe || contextRe.test(String(r.context || ''))));

  // Nodes
  assert(hasDecl(EX, '.explorer-nodes-card', 'padding', /^0$/), 'explorer.css strips nodes card padding');
  assert(hasDecl(EX, '.explorer-nodes-card', 'overflow', /^visible$/), 'explorer.css lets nodes card overflow visibly');
  assert(hasDecl(EX, '.explorer-nodes-card > .explorer-filter-row', 'padding-inline', /^0$/), 'nodes filter row sits flush');
  assert(hasDecl(EX, '.explorer-nodes-card > .explorer-filter-row', 'flex-wrap', /^wrap$/), 'nodes filter row wraps');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-filter-row .explorer-filter', 'display', /^grid$/), 'nodes filter stacks label above field');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-filter-row .explorer-filter .explorer-input', 'width', /^100%$/), 'nodes filter input fills card');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-foot', 'padding-inline', /^0$/), 'nodes foot sits flush');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-pager', 'flex-wrap', /^wrap$/), 'nodes pager wraps');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-go-to', 'flex-wrap', /^wrap$/), 'nodes go-to wraps');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-go-to .explorer-input', 'width', /^6rem$/), 'nodes go-to input fits narrow screens');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-choices.explorer-several', 'flex-wrap', /^wrap$/), 'nodes label choices wrap');
  assert(hasDecl(EX, '.explorer-table-folded .explorer-inby-btn', 'min-height', /var\(--control-h\)/), 'folded In by button is 44 px tall');
  assert(hasDecl(EX, '.explorer-nodes-card .explorer-table .explorer-mark-cell', 'min-height', /1\.5lh/), 'nodes mark cell reserves height');
  assert(hasDecl(KILIM, '.explorer-nodes-card', 'background', /none/), 'kilim.css clears nodes card ground');
  assert(hasDecl(LINEN, '.explorer-nodes-card', 'box-shadow', /none/), 'linen.css clears nodes card shadow');

  // Health Audit
  assert(hasDecl(EX, '.explorer-health-audit-panel', 'display', /^flex$/), 'explorer.css lays out health-audit panel');
  assert(hasDecl(EX, '.explorer-columns-main > .explorer-health-audit-panel', 'overflow', /^visible$/), 'health-audit panel keeps focus rings and threads unclipped');
  assert(hasDecl(EX, '.explorer-health-audit-head h2', 'font-size', /22px/), 'health-audit head h2 is 22 px');
  assert(hasDecl(EX, '.explorer-health-audit-head h2', 'font-size', /20px/, /max-width:\s*699px/), 'health-audit head h2 is 20 px on phone');
  assert(hasDecl(EX, '.explorer-health-audit-panel > .explorer-audit-overview', 'padding', /^0$/), 'health-audit overview sits flush');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-health-audit-plan > p', 'max-width', /var\(--container-prose\)/), 'health-audit plan prose keeps reading measure');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-audit > .explorer-card-lines', 'padding-inline', /^0$/), 'health-audit lines sit flush');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-audit > .explorer-failure', 'margin-inline', /^0$/), 'health-audit failure sits flush');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-audit-summary', 'margin-bottom', /var\(--space-4\)/), 'health-audit summary keeps gap below');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-scroll.explorer-scroll-folded .explorer-table.explorer-table-folded tbody tr td', 'display', /^grid$/), 'health-audit folded row keeps one fact per line');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-table-folded tbody td > .explorer-fold-term', 'color', /var\(--text-muted\)/), 'health-audit folded term is quiet');
  const foldedWords = EX.filter((r) => r.selector.includes('.explorer-health-audit-panel .explorer-table-folded') && r.decls.some(([p]) => p === 'color'));
  assert(foldedWords.some((r) => /\.explorer-mark-cell > \.caption:not\(\.explorer-mark\)$/.test(r.selector)), 'health-audit folded words with no mark take the body colour');
  const reachesMark = (sel) => (/\.caption(?![\w-])/.test(sel) && !/\.caption:not\(\.explorer-mark\)/.test(sel)) || /\.explorer-mark(-(passes|fails|unchecked))?(?![\w-])/.test(sel.replace(/:not\([^)]*\)/g, ''));
  same(foldedWords.map((r) => r.selector).filter(reachesMark), [], 'health-audit folded rows leave the colour of a mark to the look');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-audit .explorer-table .explorer-row-of', 'overflow-wrap', /^anywhere$/), 'health-audit concept name wraps');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-reduction-way .explorer-scroll', 'overflow-x', /^auto$/), 'InTheWay ScrollBox scrolls sideways');
  assert(hasDecl(EX, '.explorer-health-audit-panel progress', 'max-width', /^100%$/), 'progress bar stays within container');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-table-panel', 'min-width', /^0$/), 'select panel shrinks cleanly');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-table-panel select.explorer-input', 'min-height', /var\(--control-h\)/), 'select panel inputs are 44 px tall');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-reduction-key', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'split bar key stacks on phone');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-table-panel', 'flex-direction', /^column$/, /max-width:\s*860px/), 'select panel stacks on phone');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-table-panel .explorer-filter', 'flex', /^0 0 auto$/, /max-width:\s*860px/), 'select panel fields drop horizontal flex basis on phone');
  assert(hasDecl(EX, '.explorer-health-audit-panel .explorer-reduction-picture', 'white-space', /^normal$/, /max-width:\s*860px/), 'reduction picture link wraps on phone');
  assert(hasDecl(KILIM, '.explorer-health-audit-panel .explorer-reduction-key > li', 'background', /var\(--tp-bar\)/), 'kilim.css draws split bar key as bars');
  assert(hasDecl(LINEN, '.explorer-health-audit-panel .explorer-reduction-key > li', 'border-top', /var\(--tp-line\)/), 'linen.css draws split bar key as lines');
  assert(hasDecl(KILIM, '.explorer-health-audit-panel .explorer-table-panel', 'border', /var\(--tp-edge\)/), 'kilim.css frames select panel');
  assert(hasDecl(LINEN, '.explorer-health-audit-panel .explorer-table-panel', 'border', /var\(--tp-line\)/), 'linen.css frames select panel');
  assert(hasDecl(KILIM, '.explorer-health-audit-panel .explorer-reduction-key > li', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips key bars in forced colours');

  // Findings
  assert(hasDecl(EX, '.explorer-findings', 'padding', /^0$/), 'findings sits flush');
  assert(hasDecl(EX, '.explorer-findings > button', 'align-self', /^flex-start$/), 'findings button keeps own width');
  assert(hasDecl(EX, '.explorer-findings .explorer-tight', 'border-style', /^dashed$/), 'findings tight state uses dashed outline');
  assert(hasDecl(EX, '.explorer-findings .explorer-rule-list', 'width', /^100%$/), 'findings rule list fills column');
  assert(hasDecl(EX, '.explorer-findings .explorer-rule-list > li', 'display', /^grid$/), 'findings rule row uses grid');
  assert(hasDecl(EX, '.explorer-findings .explorer-wefts', 'min-width', /^0$/), 'findings wefts shrinks cleanly');
  assert(hasDecl(EX, '.explorer-findings .explorer-weft-scroll', 'overflow-x', /^auto$/), 'wefts ScrollBox scrolls sideways');
  assert(hasDecl(EX, '.explorer-findings .explorer-weft-table', 'border-collapse', /^separate$/), 'wefts table separates rows');
  assert(hasDecl(EX, '.explorer-findings .explorer-weft-table', 'min-width', /^34rem$/), 'wefts table keeps readable width so ScrollBox scrolls');
  assert(hasDecl(EX, '.explorer-findings .explorer-weft-table thead th', 'overflow-wrap', /^normal$/), 'wefts table headings keep whole words');
  assert(hasDecl(EX, '.explorer-findings .explorer-weft-table tbody th', 'overflow-wrap', /^break-word$/), 'wefts table names wrap long strings');
  assert(!hasDecl(EX, '.explorer-findings .explorer-weft-table th', 'overflow-wrap', /^anywhere$/), 'wefts table does not break headings mid-word');
  assert(hasExactDecl(EX, '.explorer .explorer-findings .explorer-demo', 'min-width', /^0$/), 'demo section shrinks cleanly');
  assert(hasDecl(EX, '.explorer-findings .explorer-demo-list', 'width', /^100%$/), 'demo list fills column');
  assert(hasDecl(EX, '.explorer-findings .explorer-demo-list > li', 'display', /^grid$/), 'demo try row uses grid');
  assert(hasDecl(EX, '.explorer-findings .explorer-demo-list > li > .explorer-failure', 'grid-column', /1\s*\/\s*-1/), 'demo try feedback spans full width');
  assert(hasDecl(EX, '.explorer-findings .explorer-broken-ends', 'border-top', /currentColor/), 'findings broken ends separated cleanly');
  assert(hasDecl(EX, '.explorer-findings .explorer-rule-list > li', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'findings rule row stacks on phone');
  assert(hasDecl(EX, '.explorer-findings .explorer-demo-list > li', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'demo try row stacks on phone');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-tight', 'border', /dashed/), 'kilim.css dashed tight state');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-tight-title', 'color', /var\(--tp-text\)/), 'kilim.css tight title ink');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-rule-list', 'gap', /5px/), 'kilim.css rule list gap');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-rule-list > li', 'background', /var\(--tp-bar\)/), 'kilim.css draws rules as bars');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-rule-holds', 'color', /var\(--tp-on-bar\)/), 'kilim.css holds verdict uses bar ink');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-rule-broken', 'color', /var\(--tp-fail\)/), 'kilim.css paints broken rule verdict with --tp-fail');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-weft-table', 'border-spacing', /5px/), 'kilim.css weft row gap');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-weft-table tbody tr', 'background', /var\(--tp-bar\)/), 'kilim.css draws weft rows as bars');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-weft-table tbody tr > :is(th, td)', 'border-bottom', /^0$/), 'kilim.css drops weft cell border');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-demo', 'border', /dashed/), 'kilim.css dashed demo box');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-demo button[aria-disabled="true"]', 'background', /var\(--tp-off\)/), 'kilim.css disabled demo button');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-rule-list > li', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips rule bars in forced colours');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-weft-table tbody tr > :is(th, td)', 'border-top', /CanvasText/, /forced-colors:\s*active/), 'kilim.css frames weft rows in forced colours');
  assert(hasDecl(KILIM, '.explorer-findings .explorer-demo button[aria-disabled="true"]', 'color', /GrayText/, /forced-colors:\s*active/), 'kilim.css marks disabled demo button in forced colours');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-tight', 'border', /dashed/), 'linen.css dashed tight state');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-tight-title', 'color', /var\(--tp-text\)/), 'linen.css tight title ink');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-rule-list', 'gap', /^0$/), 'linen.css rule list touches');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-rule-list > li', 'border-bottom', /var\(--tp-line\)/), 'linen.css separates rules with hairline');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-rule-holds', 'color', /var\(--tp-text\)/), 'linen.css holds verdict uses body ink');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-rule-broken', 'color', /var\(--tp-fail\)/), 'linen.css paints broken rule verdict with --tp-fail');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-weft-table tbody tr > :is(th, td)', 'border-bottom', /var\(--tp-line\)/), 'linen.css separates weft rows with hairline');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-demo', 'border', /dashed/), 'linen.css dashed demo box');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-demo button[aria-disabled="true"]', 'color', /var\(--tp-text-soft\)/), 'linen.css disabled demo button');
  assert(hasDecl(LINEN, '.explorer-findings .explorer-demo button[aria-disabled="true"]', 'color', /GrayText/, /forced-colors:\s*active/), 'linen.css marks disabled demo button in forced colours');

  // Search results
  assert(hasDecl(EX, '.explorer-search-page .explorer-title-block .explorer-title', 'overflow-wrap', /^anywhere$/), 'long search queries wrap within search page');
  assert(hasDecl(KILIM, '.explorer-search-page h1.explorer-title', 'font-size', /^28px$/, /max-width:\s*699px/), 'kilim.css sets search h1 to 28 px on phones');
  assert(hasDecl(LINEN, '.explorer-search-page h1.explorer-title', 'font-size', /^28px$/, /max-width:\s*699px/), 'linen.css sets search h1 to 28 px on phones');
  assert(hasExactDecl(EX, '.explorer .explorer-search-card', 'padding', /^0$/), 'search card strips padding');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-rows', 'gap', /var\(--space-1\)/), 'search rows have gap');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row', 'display', /^grid$/), 'search row uses grid');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row + .explorer-search-row', 'border-top', /^0$/), 'search rows drop old divider');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row > .explorer-search-row-passage', 'grid-column', /1\s*\/\s*-1/), 'places and passage span full width');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row > .explorer-search-row-meta:nth-child(2)', 'justify-self', /^end$/), 'search row kind sits at end');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-empty', 'border', /dashed/), 'search empty state uses dashed outline');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-msg', 'margin', /^0$/), 'search msg sits flush');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-loading', 'padding', /^0$/), 'search loading sits flush');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-bar-title', 'max-width', /^100%$/), 'search skeleton bar stays inside width');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-pager', 'flex-wrap', /^wrap$/), 'search pager wraps');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-pager button', 'min-height', /var\(--control-h\)/), 'search pager buttons are 44 px tall');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row', 'grid-template-columns', /minmax\(0,\s*1fr\)/, /max-width:\s*860px/), 'search row stacks on phone');
  assert(hasDecl(EX, '.explorer-search-card .explorer-search-row > .explorer-search-row-meta:nth-child(2)', 'justify-self', /^start$/, /max-width:\s*860px/), 'search row kind aligns left on phone');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-rows', 'gap', /5px/), 'kilim.css search rows gap');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-row', 'background', /var\(--tp-bar\)/), 'kilim.css search row bar ground');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-hit', 'color', /var\(--tp-on-hit\)/), 'kilim.css keeps search hit ink token');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-empty', 'border', /dashed/), 'kilim.css search empty dashed');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-pager', 'border-top', /var\(--tp-edge\)/), 'kilim.css search pager rule');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-row', 'clip-path', /^none$/, /forced-colors:\s*active/), 'kilim.css unclips search rows in forced colours');
  assert(hasDecl(KILIM, '.explorer-search-card .explorer-search-hit', 'background', /Highlight/, /forced-colors:\s*active/), 'kilim.css search hit uses Highlight in forced colours');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-rows', 'gap', /^0$/), 'linen.css search rows touch');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-row', 'border-bottom', /var\(--tp-line\)/), 'linen.css search row hairline');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-hit', 'color', /var\(--tp-text\)/), 'linen.css keeps search hit ink token');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-empty', 'border', /dashed/), 'linen.css search empty dashed');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-pager', 'border-top', /var\(--tp-line\)/), 'linen.css search pager rule');
  assert(hasDecl(LINEN, '.explorer-search-card .explorer-search-hit', 'background', /Highlight/, /forced-colors:\s*active/), 'linen.css search hit uses Highlight in forced colours');

  // Removed obsolete rules
  assert(!hasRule(EX, '.explorer .explorer-health-audit-tabs'), 'explorer.css removed obsolete .explorer-health-audit-tabs rule');
  assert(!hasRule(EX, '.explorer .explorer-audit .explorer-table .explorer-row-of'), 'explorer.css removed nowrap rule on .explorer-row-of');
  assert(!LINEN.some((r) => r.selector.includes('.explorer-health-audit-tabs') && r.selector.includes('.explorer-preview-panel')), 'linen.css removed obsolete .explorer-health-audit-tabs rule');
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
  console.log(`tapestry-explorer-page-insides: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
