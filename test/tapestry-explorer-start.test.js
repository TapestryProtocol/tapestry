'use strict';
/**
 * Stack-free tests for /explorer front door: ExplorerStart.jsx.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.test-plan.md
 */

const { all, text } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { CONCEPTS_PATH, SETUP_PATH } = require('../src/lib/explorerAddress.js');
const { SETUP } = require('../src/lib/explorerWords.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (app) => { await sleep(10); await app.env.settle(); };

async function onStart(setupAnswer, fn) {
  const calls = [];
  const answer = (s) => {
    calls.push(s);
    if (s.includes('/api/tapestry/lifecycle/setup-status')) return setupAnswer(s);
    return null;
  };
  const app = await mountExplorer({ start: '/explorer', answer });
  try {
    await settle(app);
    return await fn(app, () => app.env.tree, calls);
  } finally {
    app.cleanup();
  }
}

test('ES1: /explorer reads setup-status once and announces SETUP.reading while pending', async () => {
  const held = new Promise(() => {});
  await onStart(() => held, (app, tree, calls) => {
    same(calls.filter((u) => u.includes('/api/tapestry/lifecycle/setup-status')).length, 1, 'setup-status asked once');
    const statuses = all(tree(), (n) => n.props && n.props.role === 'status').map(flat);
    assert(statuses.includes(SETUP.reading), `announces reading; got ${show(statuses)}`);
    same(app.router.here(), '/explorer', 'stays at /explorer while pending');
  });
});

test('ES2: /explorer redirects with replace to /explorer/setup when setup is needed', async () => {
  const needed = [
    { on: true, graph: 'blank', mayInstall: true, firmware: { configured: true, installed: false }, foundation: { configured: false, installed: false, parts: [] }, packs: [] },
    { on: true, graph: 'starting', mayInstall: true, firmware: { configured: true, installed: false }, foundation: { configured: false, installed: false, parts: [] }, packs: [] },
    { on: true, graph: 'ready', mayInstall: true, firmware: { configured: true, installed: true }, foundation: { configured: true, installed: false, parts: [] }, packs: [] },
  ];
  for (const data of needed) {
    await onStart(() => jsonResp(200, { success: true, data }), (app) => {
      same(app.router.here(), SETUP_PATH, `redirects to setup for ${show(data)}`);
      same(app.router.entries.length, 1, 'redirect uses replace');
    });
  }
});

test('ES3: /explorer redirects with replace to /explorer/concepts when setup is not needed or cannot be read', async () => {
  const skipped = [
    () => jsonResp(200, { success: true, data: { on: false, graph: 'blank' } }),
    () => jsonResp(200, { success: true, data: { on: true, graph: 'ready', foundation: { configured: true, installed: true } } }),
    () => jsonResp(200, { success: true, data: { on: true, graph: 'other' } }),
    () => jsonResp(500, { success: false, error: 'down' }),
    () => Promise.reject(new Error('network down')),
  ];
  for (let i = 0; i < skipped.length; i += 1) {
    await onStart(skipped[i], (app) => {
      same(app.router.here(), CONCEPTS_PATH, `case ${i}: redirects to concepts`);
      same(app.router.entries.length, 1, `case ${i}: redirect uses replace`);
    });
  }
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
  console.log(`tapestry-explorer-start: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
