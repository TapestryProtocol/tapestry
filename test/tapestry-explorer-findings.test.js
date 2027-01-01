'use strict';
/**
 * Stack-free tests for /explorer/findings: FindingsPage.jsx, BrokenEnds.jsx, WeftPanel.jsx, and DemoPanel.jsx.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.test-plan.md
 *
 * Queries by role, accessible name, heading, link href, and words from src/lib/explorerWords.js.
 */

const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { FINDINGS, WEFTS, DEMO, WORDS, fill } = require('../src/lib/explorerWords.js');
const { nodePath, WEFTS_PATH } = require('../src/lib/explorerAddress.js');
const { BREAK, REPAIR, TRIES } = require('../src/lib/explorerDemo.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (app) => { await sleep(10); await app.env.settle(); };

const LONG_NAME = 'x'.repeat(120);
const K_ALPHA = '00000000-0000-4000-8000-000000000101';
const K_BETA = '00000000-0000-4000-8000-000000000102';
const K_GAMMA = '00000000-0000-4000-8000-000000000103';
const K_TYPE = '00000000-0000-4000-8000-000000000199';

const SAMPLE_RULES = [
  { rule: 'r1', says: 'Every node has a key.' },
  { rule: 'r2', says: 'Every element belongs to a concept.' },
  { rule: 'r10', says: 'Every link uses a declared type.' },
];

function wireAnswer(over = {}) {
  return {
    tight: true,
    mode: 'enforce',
    missing: [],
    nodes: 12,
    triples: 24,
    rules: SAMPLE_RULES,
    brokenEnds: [],
    ...over,
  };
}

function weftPayload(over = {}) {
  return {
    on: true,
    mayLoad: true,
    warp: { sha256: 'abcdef1234567890abcdef1234567890', inGraph: 120 },
    wefts: [
      { name: 'alpha', version: '1.2.0', stratum: false, inGraph: 40, nodes: 40, beneath: [] },
      { name: 'core', version: '0.5.0', stratum: true, inGraph: 10, nodes: 12, beneath: [{ name: 'alpha', least: '1.0.0' }] },
      { name: 'local', version: null, stratum: false, inGraph: 3, nodes: 3, beneath: [] },
    ],
    ...over,
  };
}

const byRole = (tree, role) => all(tree, (n) => n.props && n.props.role === role);
const headings = (tree, tag) => all(tree, (n) => n.type === tag);
const buttonsNamed = (tree, label) => all(tree, (n) => n.type === 'button' && flat(n) === label);
const linksTo = (tree, href) => all(tree, (n) => n.type === 'a' && n.props && n.props.href === href);

function routerAnswer({ wire, wefts, demo, onGet } = {}) {
  return (s) => {
    if (onGet) onGet(s);
    if (s.includes('/api/tapestry/rules/check-wire')) {
      return typeof wire === 'function' ? wire(s) : jsonResp(200, { success: true, data: wire || wireAnswer() });
    }
    if (s.includes('/api/tapestry/lifecycle/list-wefts')) {
      return typeof wefts === 'function' ? wefts(s) : jsonResp(200, { success: true, data: wefts || { on: false } });
    }
    if (s.includes('/api/fiber-demo')) {
      return typeof demo === 'function' ? demo(s) : jsonResp(200, { success: true, data: demo || { on: false } });
    }
    return null;
  };
}

async function onFindings(opts, fn) {
  const calls = [];
  const answer = routerAnswer({ ...opts, onGet: (s) => calls.push(s) });
  const app = await mountExplorer({ start: '/explorer/findings', answer, who: opts.who || 'owner' });
  try {
    await settle(app);
    return await fn(app, () => app.env.tree, calls);
  } finally {
    app.cleanup();
  }
}

function spyFetch(handler) {
  const prev = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, init = {}) => {
    const s = typeof url === 'string' ? url : (url && url.url) || String(url);
    const method = (init.method || 'GET').toUpperCase();
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    sent.push({ url: s, method, body });
    const out = handler(s, method, body);
    if (out !== undefined) return out;
    return prev(url, init);
  };
  return { sent, restore: () => { globalThis.fetch = prev; } };
}

test('FN1: Findings renders one h1, a named region, and sends each GET read once', async () => {
  await onFindings({}, (app, tree, calls) => {
    const t = tree();
    same(headings(t, 'h1').map(flat), [FINDINGS.tab], 'single h1');
    const regions = all(t, (n) => n.type === 'section' && n.props && n.props['aria-label'] === FINDINGS.tab);
    same(regions.length, 1, 'named findings section');
    same(calls.filter((u) => u.includes('/api/tapestry/rules/check-wire')).length, 1, 'check-wire once');
    same(calls.filter((u) => u.includes('/api/tapestry/lifecycle/list-wefts')).length, 1, 'list-wefts once');
    same(calls.filter((u) => u.includes('/api/fiber-demo')).length, 1, 'fiber-demo once');
  });
});

test('FN2: reading announces FINDINGS.checking; failure shows detail and Try again recovers; 401/403 opens gate', async () => {
  const held = new Promise(() => {});
  await onFindings({ wire: () => held }, (app, tree) => {
    const statuses = byRole(tree(), 'status').map(flat).filter(Boolean);
    assert(statuses.includes(FINDINGS.checking), `status announces checking; got ${show(statuses)}`);
  });

  let attempt = 0;
  await onFindings({
    wire: () => {
      attempt += 1;
      if (attempt === 1) return jsonResp(500, { success: false, error: 'Database refused' });
      return jsonResp(200, { success: true, data: wireAnswer() });
    },
  }, async (app, tree) => {
    const body1 = flat(tree());
    assert(body1.includes(FINDINGS.failed), 'failure title shown');
    const detailsBtn = all(tree(), (n) => n.type === 'button' && n.props && n.props['aria-label'] === WORDS.AN10);
    same(detailsBtn.length, 1, 'one Show details button');
    assert(!body1.includes('Database refused'), 'server detail hidden until opened');
    await press(app.env, detailsBtn[0]);
    await settle(app);
    assert(flat(tree()).includes('Database refused'), 'server detail shown after pressing Show details');
    const retry = buttonsNamed(tree(), WORDS.X33);
    same(retry.length, 1, 'one Try again button');
    await press(app.env, retry[0]);
    await settle(app);
    assert(attempt === 2, 'Try again re-sent check-wire');
    assert(flat(tree()).includes(FINDINGS.tight[0]), 'recovered to tight verdict');
  });

  await onFindings({ wire: () => jsonResp(401, { success: false, error: 'unauthorized' }) }, (app, tree) => {
    assert(flat(tree()).includes(WORDS.X29), '401 opens signed-out-during-visit gate');
  });
  await onFindings({ wire: () => jsonResp(403, { success: false, error: 'forbidden' }) }, (app, tree, calls) => {
    assert(calls.filter((u) => u.includes('/api/auth/user-classification')).length >= 2, '403 re-checks user-classification at the gate');
    assert(tree() !== null, 'page renders safely after 403 re-check');
  });
});

test('FN3: unjudged, tight (singular and 7-figure counts), mode sentence, and Check again', async () => {
  await onFindings({
    wire: wireAnswer({ missing: ['r2', 'r10'], brokenEnds: [] }),
  }, (app, tree) => {
    const body = flat(tree());
    assert(body.includes(FINDINGS.unjudged[0]), 'unjudged title');
    assert(body.includes(fill(FINDINGS.unjudged[1], { names: 'r2, r10' })), 'unjudged missing names');
    assert(!body.includes(FINDINGS.verdict[0]) && !body.includes(FINDINGS.verdict[1]), 'no Holds/Broken when unjudged');
  });

  let wireCalls = 0;
  await onFindings({
    wire: () => {
      wireCalls += 1;
      return jsonResp(200, { success: true, data: wireAnswer({ nodes: 1, triples: 1234567, mode: 'report' }) });
    },
  }, async (app, tree) => {
    const body = flat(tree());
    const wantBody = fill(FINDINGS.tight[1], {
      rules: SAMPLE_RULES.length,
      nodes: fill(FINDINGS.nodes[0], { n: '1' }),
      links: fill(FINDINGS.links[1], { n: '1,234,567' }),
    });
    assert(body.includes(FINDINGS.tight[0]), 'tight heading');
    assert(body.includes(wantBody), `singular + 7-figure counts; want ${show(wantBody)}`);
    assert(body.includes(FINDINGS.modes.report), 'mode sentence shown');
    same(headings(tree(), 'h2').map(flat), [FINDINGS.rules], 'rules h2');
    assert(body.includes(FINDINGS.verdict[0]), 'Holds verdict shown');
    assert(!body.includes(FINDINGS.verdict[1]), 'no Broken verdict when tight');

    const again = buttonsNamed(tree(), FINDINGS.again);
    same(again.length, 1, 'Check again button');
    await press(app.env, again[0]);
    await settle(app);
    same(wireCalls, 2, 'Check again re-sends check-wire');
  });
});

test('FN4: broken verdict and BrokenEnds sort rules numerically, cover all three end shapes, and handle worst data', async () => {
  const manyEnds = Array.from({ length: 120 }, (_, i) => ({
    rule: i % 2 === 0 ? 'r10' : 'r2',
    says: i % 2 === 0 ? 'Every link uses a declared type.' : null,
    tapestryKey: `00000000-0000-4000-8000-${String(1000 + i).padStart(12, '0')}`,
    name: `node-${i}`,
    inGraph: true,
  }));
  await onFindings({
    wire: wireAnswer({
      tight: false,
      nodes: 1234567,
      triples: 1,
      brokenEnds: [
        { rule: 'r10', says: 'Every link uses a declared type.', tapestryKey: K_ALPHA, name: LONG_NAME, inGraph: true },
        { rule: 'r10', says: 'Every link uses a declared type.', tapestryKey: K_BETA, name: null, inGraph: true },
        { rule: 'r10', says: 'Every link uses a declared type.', tapestryKey: null, name: 'UNDECLARED_LINK', inGraph: false },
        { rule: 'r2', says: null, tapestryKey: K_GAMMA, name: 'PendingNode', inGraph: false },
        { rule: 'r2', says: null, tapestryKey: null, name: null, inGraph: false },
        ...manyEnds,
      ],
    }),
  }, (app, tree) => {
    const t = tree();
    const body = flat(t);
    const totalEnds = 5 + manyEnds.length;
    assert(body.includes(fill(FINDINGS.broken[1], { n: String(totalEnds) })), 'broken count shown');
    assert(body.indexOf('R2') < body.indexOf('R10'), 'rules sorted numerically: r2 before r10');
    assert(body.includes(FINDINGS.noSentence), 'missing rule sentence fallback');
    assert(linksTo(t, nodePath(K_ALPHA)).some((a) => flat(a) === LONG_NAME), 'inGraph named link with 120-char name');
    assert(linksTo(t, nodePath(K_BETA)).some((a) => flat(a) === K_BETA), 'inGraph key fallback link');
    assert(body.includes(`${FINDINGS.linkType} UNDECLARED_LINK`), 'undeclared link type without tapestryKey');
    assert(body.includes(`PendingNode ${FINDINGS.notSaved}`), 'not-saved node without link');
    assert(body.includes(`${FINDINGS.linkType} ${FINDINGS.noName}`), 'missing name fallback');
    assert(body.includes(FINDINGS.verdict[1]), 'Broken rule verdict shown');
    assert(body.includes(FINDINGS.verdict[0]), 'Holds rule verdict shown for r1');
  });
});

test('FN5: WeftPanel is absent when off/failed/reading, shows unseeded line, and renders seeded table with link', async () => {
  const held = new Promise(() => {});
  await onFindings({ wefts: () => held }, (app, tree) => {
    assert(!headings(tree(), 'h2').map(flat).includes(WEFTS.title), 'hidden while reading');
  });
  await onFindings({ wefts: () => jsonResp(500, { success: false }) }, (app, tree) => {
    assert(!headings(tree(), 'h2').map(flat).includes(WEFTS.title), 'hidden on failure');
  });
  await onFindings({ wefts: { on: false } }, (app, tree) => {
    assert(!headings(tree(), 'h2').map(flat).includes(WEFTS.title), 'hidden when off');
  });
  await onFindings({ wefts: { on: true, warp: null, wefts: [] } }, (app, tree) => {
    const body = flat(tree());
    assert(headings(tree(), 'h2').map(flat).includes(WEFTS.title), 'wefts h2 shown when unseeded');
    assert(body.includes(WEFTS.unseeded), 'unseeded note shown');
    assert(linksTo(tree(), WEFTS_PATH).some((a) => flat(a) === WEFTS.elsewhere), 'link to /explorer/wefts');
  });
  await onFindings({ wefts: weftPayload() }, (app, tree) => {
    const t = tree();
    const tables = all(t, (n) => n.type === 'table');
    same(tables.length, 1, 'one wefts table');
    const colHeads = all(tables[0], (n) => n.type === 'th' && n.props.scope === 'col').map(flat);
    same(colHeads, WEFTS.heads, 'weft table headings');
    const tableText = flat(tables[0]);
    assert(tableText.includes(WEFTS.warp) && tableText.includes('abcdef12') && tableText.includes(WEFTS.locked), 'warp row with 8-char sha and locked');
    assert(tableText.includes(fill(WEFTS.stratum, { name: 'core' })), 'stratum row labelled');
    assert(tableText.includes(fill(WEFTS.of, { n: '10', of: '12' })), 'partial count shown');
    assert(tableText.includes('alpha 1.0.0'), 'beneath list shown');
    assert(tableText.includes(WEFTS.warpAlone), 'warp alone shown');
    assert(tableText.includes(WEFTS.unexported), 'unexported version shown');
    assert(linksTo(t, WEFTS_PATH).some((a) => flat(a) === WEFTS.elsewhere), 'link to /explorer/wefts');
  });
});

test('FN6: DemoPanel stays hidden when off or failed, and runs tries, cleanup leftover, break, and repair with aria-disabled and refresh', async () => {
  await onFindings({ demo: () => jsonResp(500, { success: false }) }, (app, tree) => {
    assert(!headings(tree(), 'h2').map(flat).includes(DEMO.title), 'hidden on failure');
  });
  await onFindings({ demo: { on: false } }, (app, tree) => {
    assert(!headings(tree(), 'h2').map(flat).includes(DEMO.title), 'hidden when off');
  });

  await onFindings({ demo: { on: true } }, async (app, tree) => {
    const t0 = tree();
    assert(headings(t0, 'h2').map(flat).includes(DEMO.title), 'demo h2');
    assert(headings(t0, 'h3').map(flat).includes(DEMO.behind[0]), 'behind check wire h3');
    for (const k of Object.keys(TRIES)) {
      same(buttonsNamed(t0, DEMO.tries[k][0]).length, 1, `try button ${k}`);
      assert(flat(t0).includes(DEMO.tries[k][1]), `try sentence ${k}`);
    }
    same(buttonsNamed(t0, DEMO.break).length, 1, 'Break it button');
    same(buttonsNamed(t0, DEMO.repair).length, 1, 'Repair button');

    // Pending state sets aria-disabled="true" on all five buttons and announces DEMO.sending.
    let resolveTry;
    const pendingTry = new Promise((r) => { resolveTry = r; });
    const spy1 = spyFetch((u, m) => {
      if (u.includes(TRIES.concept.path) && m === 'POST') return pendingTry;
      if (u.includes('/api/tapestry/rules/check-wire')) return jsonResp(200, { success: true, data: wireAnswer() });
      return undefined;
    });
    try {
      const pTry = press(app.env, buttonsNamed(tree(), DEMO.tries.concept[0])[0]);
      await settle(app);
      const busyTree = tree();
      for (const lbl of [...Object.values(DEMO.tries).map((v) => v[0]), DEMO.break, DEMO.repair]) {
        assert(buttonsNamed(busyTree, lbl)[0].props['aria-disabled'] === true, `${lbl} aria-disabled while busy`);
      }
      assert(byRole(busyTree, 'status').map(flat).includes(DEMO.sending), 'announces sending while busy');
      resolveTry(jsonResp(422, { success: false, code: 'broken-end', brokenEnds: [{ rule: 'r5', says: 'Needs superset.', tapestryKey: K_ALPHA, name: 'Relay', inGraph: true }] }));
      await pTry;
      await settle(app);
      assert(flat(tree()).includes('Needs superset.'), 'refusal shows BrokenEnds');
      assert(spy1.sent.some((r) => r.url.includes('/api/tapestry/rules/check-wire')), 'refreshes check-wire after try');
    } finally {
      spy1.restore();
    }

    // Saved try shows role="alert" with DEMO.saved.
    const spy2 = spyFetch((u, m) => {
      if (u.includes(TRIES.sorts.path) && m === 'POST') return jsonResp(200, { success: true, data: {} });
      if (u.includes('/api/tapestry/rules/check-wire')) return jsonResp(200, { success: true, data: wireAnswer() });
      return undefined;
    });
    try {
      await press(app.env, buttonsNamed(tree(), DEMO.tries.sorts[0])[0]);
      await settle(app);
      assert(byRole(tree(), 'alert').map(flat).includes(DEMO.saved), 'saved try shows alert');
    } finally {
      spy2.restore();
    }

    // Type try runs batch -> delete -> remove-relationship -> delete, and shows leftover when cleanup fails.
    let delCalls = 0;
    const spy3 = spyFetch((u, m, body) => {
      if (u.includes('/api/tapestry/graph/batch') && m === 'POST') return jsonResp(200, { success: true, data: { labels: { type: K_TYPE } } });
      if (u.includes('/api/tapestry/graph/delete-node') && m === 'POST') {
        delCalls += 1;
        assert(body.node === K_TYPE, 'deletes batch type key');
        return delCalls === 1 ? jsonResp(422, { success: false, code: 'broken-end', brokenEnds: [] }) : jsonResp(500, { success: false });
      }
      if (u.includes('/api/tapestry/graph/remove-relationship') && m === 'POST') return jsonResp(200, { success: true, data: {} });
      if (u.includes('/api/tapestry/rules/check-wire')) return jsonResp(200, { success: true, data: wireAnswer() });
      return undefined;
    });
    try {
      await press(app.env, buttonsNamed(tree(), DEMO.tries.type[0])[0]);
      await settle(app);
      assert(spy3.sent.filter((r) => r.url.includes('/api/tapestry/graph/delete-node')).length === 2, 'type try attempted delete + cleanup delete');
      assert(byRole(tree(), 'status').map(flat).includes(DEMO.leftover), 'leftover note shown when cleanup fails');
    } finally {
      spy3.restore();
    }

    // Break it and Repair send POST /api/neo4j/query with BREAK / REPAIR and announce outcomes.
    const spy4 = spyFetch((u, m, body) => {
      if (u.includes('/api/neo4j/query') && m === 'POST') {
        if (body.cypher === BREAK) return jsonResp(200, { success: true, data: [{ made: 'demo' }] });
        if (body.cypher === REPAIR) return jsonResp(200, { success: true, data: [{ removed: 0 }] });
      }
      if (u.includes('/api/tapestry/rules/check-wire')) return jsonResp(200, { success: true, data: wireAnswer() });
      return undefined;
    });
    try {
      await press(app.env, buttonsNamed(tree(), DEMO.break)[0]);
      await settle(app);
      assert(byRole(tree(), 'status').map(flat).includes(DEMO.broke), 'Break it outcome');
      await press(app.env, buttonsNamed(tree(), DEMO.repair)[0]);
      await settle(app);
      assert(byRole(tree(), 'status').map(flat).includes(DEMO.nothing), 'Repair nothing outcome');
      assert(spy4.sent.filter((r) => r.url.includes('/api/tapestry/rules/check-wire')).length >= 2, 'check-wire refreshed');
    } finally {
      spy4.restore();
    }

    const spy5 = spyFetch((u, m, body) => {
      if (u.includes('/api/neo4j/query') && m === 'POST') {
        return body.cypher === REPAIR ? jsonResp(200, { success: true, data: [{ removed: 1 }] }) : jsonResp(403, { success: false });
      }
      if (u.includes('/api/tapestry/rules/check-wire')) return jsonResp(200, { success: true, data: wireAnswer() });
      return undefined;
    });
    try {
      await press(app.env, buttonsNamed(tree(), DEMO.repair)[0]);
      await settle(app);
      assert(byRole(tree(), 'status').map(flat).includes(DEMO.repaired), 'Repair done outcome');
      await press(app.env, buttonsNamed(tree(), DEMO.break)[0]);
      await settle(app);
      assert(byRole(tree(), 'status').map(flat).includes(DEMO.failed), 'Break failed outcome');
    } finally {
      spy5.restore();
    }
  });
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
  console.log(`tapestry-explorer-findings: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
