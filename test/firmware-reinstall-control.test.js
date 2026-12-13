'use strict';
/**
 * tapestry-explorer-read #8: owner-only firmware reinstall control in Settings -> Firmware.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0008-reinstall-installed-firmware-and-rl2.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.test-plan.md
 *
 * Stack-free. Mounts ui/src/pages/settings/FirmwareExplorer.jsx in Node via test/helpers/jsxRender.js with stubbed
 * AuthContext and global fetch.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const FE_PATH = path.join(ROOT, 'ui/src/pages/settings/FirmwareExplorer.jsx');
const ROUTE_ACCESS_PATH = path.join(ROOT, 'src/middleware/routeAccess.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function createFetchMock({
  installed = true,
  partial = false,
  carriedVersion = '1.0.0',
  constraintsTimestamp = 1700000000,
  installResponse = { ok: true, status: 200, body: { success: true, pass1: { results: { a: {}, b: {} }, errors: [] }, pass2: { updated: ['word'], errors: [] } } },
} = {}) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    const method = (opts.method || 'GET').toUpperCase();
    calls.push({ url, method, body: opts.body || null });
    const jsonRes = (body, { ok = true, status = 200 } = {}) => ({
      ok,
      status,
      json: async () => body,
    });
    if (url === '/api/firmware/manifest') {
      return jsonRes({ success: true, version: '1.0.0', concepts: [], relationshipTypes: [], basis: 'list' });
    }
    if (url === '/api/firmware/versions') {
      return jsonRes({ success: true, versions: [{ dir: 'v1.0.0', version: '1.0.0', date: '2026-12-01', conceptCount: 41, relationshipTypeCount: 12 }], activeDir: 'v1.0.0' });
    }
    if (url === '/api/firmware/install-status') {
      return jsonRes({
        success: true,
        installed,
        partial,
        installedCount: installed ? 41 : partial ? 20 : 0,
        totalCount: 41,
        missing: installed ? [] : ['word'],
        installedSlugs: installed ? ['word'] : [],
        activeVersion: '1.0.0',
        installedVersion: installed ? '1.0.0' : null,
        carriedVersion,
      });
    }
    if (url === '/api/status/neo4j-constraints') {
      return jsonRes({ constraintsTimestamp });
    }
    if (url === '/api/firmware/install' && method === 'POST') {
      return jsonRes(installResponse.body, { ok: installResponse.ok, status: installResponse.status });
    }
    throw new Error(`unexpected fetch: ${method} ${url}`);
  };
  return { fn, calls };
}

async function mountFirmware({ user = { classification: 'owner' }, authLoading = false, fetchOpts = {} } = {}) {
  const mock = createFetchMock(fetchOpts);
  const prevFetch = globalThis.fetch;
  globalThis.fetch = mock.fn;
  try {
    const env = jsxEnv({
      stubs: (h) => ({
        'context/AuthContext': {
          useAuth: () => ({ user, loading: authLoading }),
        },
        'pages/settings/ConceptMembersView': {
          __esModule: true,
          default: () => h('div', null, 'ConceptMembersView'),
        },
        'components/concept/CoreNodeViews': {
          CORE_NODES: [],
          ConceptOverview: () => h('div', null, 'ConceptOverview'),
          ConceptNodeJson: () => h('div', null, 'ConceptNodeJson'),
        },
      }),
    });
    const mod = env.load(FE_PATH);
    const FirmwareExplorer = mod.default || mod;
    await env.mount(env.h(FirmwareExplorer));
    assert(env.errors.length === 0, `mount errors: ${show(env.errors.map((e) => e.message))}`);
    return { env, mod, mock };
  } finally {
    globalThis.fetch = prevFetch;
  }
}

async function withFetch(fn, action) {
  const prevFetch = globalThis.fetch;
  globalThis.fetch = fn;
  try {
    return await action();
  } finally {
    globalThis.fetch = prevFetch;
  }
}

test('FR1: owner with installed firmware sees Reinstall Firmware button; pressing opens role="alert" confirmation; Cancel sends no POST', async () => {
  const { env, mod, mock } = await mountFirmware({ user: { classification: 'owner' }, fetchOpts: { installed: true, carriedVersion: '1.0.0' } });
  const copy = mod.FIRMWARE_REINSTALL_COPY;
  assert(copy && typeof copy.confirmText === 'string' && copy.confirmText.length > 0, 'FirmwareExplorer exports FIRMWARE_REINSTALL_COPY.confirmText');
  const btn = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
  assert(btn && !btn.props.disabled, `owner sees enabled Reinstall Firmware button; got ${show(buttons(env.tree).map(text))}`);

  await withFetch(mock.fn, () => press(env, btn));
  const alerts = all(env.tree, (n) => n.props && n.props.role === 'alert');
  assert(alerts.length === 1 && text(alerts[0]).includes(copy.confirmText), `confirmation alert shows rebuild/preservation scope; got ${show(alerts.map(text))}`);

  const cancelBtn = buttons(env.tree).find((b) => text(b).trim() === 'Cancel');
  assert(cancelBtn, 'confirmation includes Cancel button');
  await withFetch(mock.fn, () => press(env, cancelBtn));
  assert(all(env.tree, (n) => n.props && n.props.role === 'alert').length === 0, 'Cancel dismisses confirmation alert');
  const posts = mock.calls.filter((c) => c.url === '/api/firmware/install' && c.method === 'POST');
  assert(posts.length === 0, `Cancel sends zero POST /api/firmware/install calls; got ${posts.length}`);
});

test('FR2: confirming reinstall posts to /api/firmware/install, displays reinstall success banner, and refreshes install-status/manifest/versions', async () => {
  const { env, mod, mock } = await mountFirmware({ user: { classification: 'owner' }, fetchOpts: { installed: true, carriedVersion: '1.0.0' } });
  const copy = mod.FIRMWARE_REINSTALL_COPY;
  const btn = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
  assert(btn, 'Reinstall Firmware button present');
  await withFetch(mock.fn, () => press(env, btn));

  const confirmBtn = buttons(env.tree).find((b) => text(b).trim() === 'Confirm reinstall');
  assert(confirmBtn, 'Confirm reinstall button present');
  const beforeCount = mock.calls.length;
  await withFetch(mock.fn, () => press(env, confirmBtn));

  const afterCalls = mock.calls.slice(beforeCount);
  assert(afterCalls.some((c) => c.url === '/api/firmware/install' && c.method === 'POST'), `expected POST /api/firmware/install; got ${show(afterCalls)}`);
  for (const refreshUrl of ['/api/firmware/install-status', '/api/firmware/manifest', '/api/firmware/versions']) {
    assert(afterCalls.some((c) => c.url === refreshUrl && c.method === 'GET'), `expected refresh GET ${refreshUrl}; got ${show(afterCalls)}`);
  }
  const treeText = text(env.tree);
  assert(treeText.includes(copy.reinstalledHeading), `expected reinstall success heading ${show(copy.reinstalledHeading)} in ${show(treeText)}`);
  assert(treeText.includes('Pass 1: 2 concepts created'), `expected pass1 counts in ${show(treeText)}`);
  assert(treeText.includes('Pass 2: 1 schemas enriched'), `expected pass2 counts in ${show(treeText)}`);
});

test('FR3: failed POST /api/firmware/install shows error banner and keeps reinstall control usable', async () => {
  const { env, mock } = await mountFirmware({
    user: { classification: 'owner' },
    fetchOpts: {
      installed: true,
      carriedVersion: '1.0.0',
      installResponse: { ok: false, status: 500, body: { success: false, error: 'Simulated Neo4j failure' } },
    },
  });
  const btn = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
  assert(btn, 'Reinstall Firmware button present');
  await withFetch(mock.fn, () => press(env, btn));
  const confirmBtn = buttons(env.tree).find((b) => text(b).trim() === 'Confirm reinstall');
  assert(confirmBtn, 'Confirm reinstall button present');
  await withFetch(mock.fn, () => press(env, confirmBtn));

  const treeText = text(env.tree);
  assert(treeText.includes('Simulated Neo4j failure'), `expected error message in UI; got ${show(treeText)}`);
  const btnAfter = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
  assert(btnAfter && !btnAfter.props.disabled, 'Reinstall Firmware button remains usable after failure');
});

test('FR4: non-owners (admin / customer) see no Reinstall/Install button, see ownerOnly hint, and server keeps OWNER_ONLY_ACTION', async () => {
  for (const role of ['admin', 'customer']) {
    const { env, mod } = await mountFirmware({ user: { classification: role }, authLoading: false, fetchOpts: { installed: true } });
    const copy = mod.FIRMWARE_REINSTALL_COPY;
    const actionBtns = buttons(env.tree).filter((b) => /Install Firmware|Reinstall Firmware/.test(text(b)));
    assert(actionBtns.length === 0, `${role} must see no install/reinstall button; got ${show(actionBtns.map(text))}`);
    assert(text(env.tree).includes(copy.ownerOnly), `${role} sees ownerOnly hint ${show(copy.ownerOnly)}`);
  }
  const routeSrc = fs.readFileSync(ROUTE_ACCESS_PATH, 'utf8');
  assert(/['"]POST \/api\/firmware\/install['"]\s*:\s*OWNER_ONLY_ACTION/.test(routeSrc), 'POST /api/firmware/install remains OWNER_ONLY_ACTION in src/middleware/routeAccess.js');
});

test('FR5: owner with no carried firmware files or missing Neo4j constraints sees disabled Reinstall Firmware button and clear notice', async () => {
  {
    const { env, mod } = await mountFirmware({ user: { classification: 'owner' }, fetchOpts: { installed: true, carriedVersion: null, constraintsTimestamp: 1700000000 } });
    const copy = mod.FIRMWARE_REINSTALL_COPY;
    const btn = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
    assert(btn && btn.props.disabled === true, 'Reinstall Firmware disabled when carriedVersion is null');
    assert(text(env.tree).includes(copy.noFiles), `expected noFiles notice ${show(copy.noFiles)}`);
  }
  {
    const { env } = await mountFirmware({ user: { classification: 'owner' }, fetchOpts: { installed: true, carriedVersion: '1.0.0', constraintsTimestamp: 0 } });
    const btn = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
    assert(btn && btn.props.disabled === true, 'Reinstall Firmware disabled when constraintsReady is false');
    assert(text(env.tree).includes('Neo4j constraints'), 'expected Neo4j constraints warning');
  }
});

async function run() {
  let passed = 0, failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\nfirmware-reinstall-control: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
