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
 *
 * FR6-FR7: firmware-safety-switch #1, the reinstall's stop for firmware edits on this page (AC-6).
 *   Story: engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md
 *   ADR:   engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md (Decision 4)
 *   Plan:  engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.test-plan.md
 *
 * FR8-FR11: an install that finished with steps that failed or can't be confirmed: what the page says and names.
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

// ── firmware-safety-switch #1: the stop for firmware edits ──
const STOP_SENTENCE = "Firmware wasn't reinstalled: the graph holds 4 firmware edits someone made (2 nodes, 2 relationships), which the older install would undo. Nothing changed.";
const STOP_EDITS = {
  count: 4, nodes: 2, relationships: 2,
  first: [
    { kind: 'node', address: '39998:ta:dog', tapestryKey: 'k-dog', name: 'hound', differs: ['name', 'json'], last: { at: '2026-12-18T10:00:00.000Z', by: { role: 'owner', pubkey: 'aa'.repeat(32) }, operation: 'graph update-node', entry: 'gc-1' } },
    { kind: 'relationship', type: 'HAS_ELEMENT', from: { address: '39999:ta:dogs', tapestryKey: 'k-dogs' }, to: { address: '39999:ta:rex', tapestryKey: 'k-rex' }, differs: 'missing', last: { at: '2026-12-18T11:00:00.000Z', by: { role: 'admin', pubkey: 'ad'.repeat(32) }, operation: 'graph move-element', entry: 'gc-2' } },
    { kind: 'relationship', type: 'IS_A_SUPERSET_OF', from: { address: '39999:ta:pets', tapestryKey: 'k-pets' }, to: { address: '39999:ta:dogs', tapestryKey: 'k-dogs' }, differs: 'properties', last: { at: '2026-12-18T12:00:00.000Z', by: { role: 'local', pubkey: null }, operation: 'graph link-set', entry: 'gc-3' } },
  ],
  more: 1,
};

async function confirmReinstall(fetchOpts) {
  const m = await mountFirmware({ user: { classification: 'owner' }, fetchOpts: { installed: true, carriedVersion: '1.0.0', ...fetchOpts } });
  const btn = buttons(m.env.tree).find((b) => text(b).includes('Reinstall Firmware'));
  assert(btn, 'Reinstall Firmware button present');
  await withFetch(m.mock.fn, () => press(m.env, btn));
  const confirmBtn = buttons(m.env.tree).find((b) => text(b).trim() === 'Confirm reinstall');
  assert(confirmBtn, 'Confirm reinstall button present');
  await withFetch(m.mock.fn, () => press(m.env, confirmBtn));
  const posts = m.mock.calls.filter((c) => c.url === '/api/firmware/install' && c.method === 'POST');
  assert(posts.length === 1, `confirming sends one POST /api/firmware/install; got ${posts.length}`);
  return m;
}

test('FR6 [AC-6, AC-2; Decision 4]: a reinstall stopped for firmware edits shows the stop\'s words and list in place of the success panel, with no undo control', async () => {
  const { env, mod } = await confirmReinstall({ installResponse: { ok: false, status: 409, body: { success: false, code: 'firmware-edited', error: STOP_SENTENCE, edits: STOP_EDITS } } });
  const copy = mod.FIRMWARE_REINSTALL_COPY;
  for (const k of ['stoppedHeading', 'takenOut', 'propertiesChanged']) {
    assert(copy && typeof copy[k] === 'string' && copy[k].length > 0, `FirmwareExplorer exports FIRMWARE_REINSTALL_COPY.${k}`);
  }
  const all_ = text(env.tree);
  assert(all_.includes(copy.stoppedHeading), `the stop's heading ${show(copy.stoppedHeading)} shows; got ${show(all_)}`);
  assert(all_.includes(STOP_SENTENCE), `the answer's sentence shows; got ${show(all_)}`);
  assert(!all_.includes(copy.reinstalledHeading), 'no success panel');

  const items = all(env.tree, (n) => n.type === 'li');
  const itemOf = (re) => items.find((li) => re.test(text(li)));
  const dog = itemOf(/hound/);
  assert(dog, `a list item for the node, by its name; got items ${show(items.map(text))}`);
  assert(/\bname\b/.test(text(dog)) && /\bjson\b/.test(text(dog)), `the node's item says what differs (name, json); got ${show(text(dog))}`);
  assert(/owner/i.test(text(dog)) && /2026/.test(text(dog)), `the node's item says when and that the owner changed it; got ${show(text(dog))}`);

  const ends = (li, r) => [r.from, r.to].every((e) => text(li).includes(e.address) || text(li).includes(e.tapestryKey));
  const missing = itemOf(/HAS_ELEMENT/);
  assert(missing && ends(missing, STOP_EDITS.first[1]), `a list item for the relationship taken out, with its type and both ends; got ${show(items.map(text))}`);
  assert(text(missing).includes(copy.takenOut) && /admin/i.test(text(missing)), `it says taken out, by an admin; got ${show(text(missing))}`);
  const props = itemOf(/IS_A_SUPERSET_OF/);
  assert(props && ends(props, STOP_EDITS.first[2]), `a list item for the relationship whose properties changed, with its type and both ends; got ${show(items.map(text))}`);
  assert(text(props).includes(copy.propertiesChanged) && /instance/i.test(text(props)), `it says properties changed, by the instance; got ${show(text(props))}`);
  assert(/\b1 more\b/.test(all_), `"and 1 more" for the edits not listed; got ${show(all_)}`);

  const undo = buttons(env.tree).filter((b) => /undo/i.test(text(b)));
  assert(undo.length === 0, `no undo control; got ${show(undo.map(text))}`);
  const btnAfter = buttons(env.tree).find((b) => text(b).includes('Reinstall Firmware'));
  assert(btnAfter && !btnAfter.props.disabled, 'the Reinstall Firmware button stays usable after the stop');
});

test('FR7 [AC-6; Decision 4]: any other failed reinstall shows the plain error, not the stop', async () => {
  const { env, mod } = await confirmReinstall({ installResponse: { ok: false, status: 500, body: { success: false, code: 'list-not-written', error: 'Simulated list failure' } } });
  const copy = mod.FIRMWARE_REINSTALL_COPY;
  assert(copy && typeof copy.stoppedHeading === 'string' && copy.stoppedHeading.length > 0, 'FirmwareExplorer exports FIRMWARE_REINSTALL_COPY.stoppedHeading');
  const t = text(env.tree);
  assert(t.includes('Simulated list failure') && !t.includes(copy.stoppedHeading), `the plain error shows and the stop's heading doesn't; got ${show(t)}`);
});

// ── An install that finished with steps that failed or can't be confirmed ──
const entry = (step, slug, more = {}) => ({ step, slug, error: 'This step failed, so its change was not saved.', ...more });
const partial = (over) => ({ success: true, pass1: { results: { a: {}, b: {} }, errors: [] }, pass2: { updated: ['word'], errors: [] }, ...over });

test('FR8: an install with a failed or unconfirmed step, or a failed community link, is not shown as a clean one: the page names each step in plain words and says running again is safe', async () => {
  const cases = [
    ['a failed step', partial({ pass1: { results: { a: {} }, errors: [entry('1d-core-has-element', `dog:39999:${'ab'.repeat(32)}:one`)] } }), 'Adding nodes to the concepts they belong to', 'dog:one', 'failed'],
    ['an unconfirmed step', partial({ pass1: { results: { a: {} }, errors: [], unconfirmed: [entry('1d¾-enumerates', 'a->b', { code: 'outcome-unknown' })] } }), 'Linking a concept to the schema whose values it lists', 'a->b', 'unconfirmed'],
    ['a failed community link', partial({ communityReferences: { errors: [entry('community-superset-edge', 'nostr-relay')] } }), 'Linking a superset to its community version', 'nostr-relay', 'failed'],
    ['an unconfirmed community link', partial({ communityReferences: { unconfirmed: [entry('community-references-edge', 'nostr-relay', { code: 'outcome-unknown' })] } }), 'Linking a concept to its community version', 'nostr-relay', 'unconfirmed'],
    ['a pass 2 error', partial({ pass2: { updated: [], errors: [{ slug: 'word', error: 'raw words' }] } }), 'Updating a concept\'s JSON Schema', 'word', 'failed'],
    ['a pass 1 error with no step', partial({ pass1: { results: {}, errors: [{ slug: 'rover', error: 'raw words' }] } }), 'Creating or linking a concept\'s nodes', 'rover', 'failed'],
    ['a refused concept', partial({ pass1: { results: { a: {}, rover: { existing: true, error: 'raw words' } }, errors: [] } }), 'Creating or linking a concept\'s nodes', 'rover', 'failed'],
    ['a step the page has no words for', partial({ pass1: { results: {}, errors: [entry('9z-new-step', 'x')] } }), '9z-new-step', 'x', 'failed'],
  ];
  for (const [what, body, words, slug, kind] of cases) {
    const { env, mod } = await confirmReinstall({ installResponse: { ok: true, status: 200, body } });
    const copy = mod.FIRMWARE_REINSTALL_COPY;
    const t = text(env.tree);
    assert(!t.includes(copy.reinstalledHeading) && !t.includes('✅ Firmware installed!'), `[${what}] no clean-install heading; got ${show(t)}`);
    assert(copy.incompleteHeading && t.includes(copy.incompleteHeading), `[${what}] the heading says steps need another run; got ${show(t)}`);
    assert(/running the install again is safe/i.test(t), `[${what}] it says running again is safe; got ${show(t)}`);
    const item = all(env.tree, (n) => n.type === 'li').map(text).find((x) => x.includes(words));
    assert(item && item.includes(slug), `[${what}] a line names the step (${words}) and what it was for (${slug}); got ${show(t)}`);
    const lead = kind === 'failed' ? copy.failedSteps : copy.unconfirmedSteps;
    const other = kind === 'failed' ? copy.unconfirmedSteps : copy.failedSteps;
    assert(lead && t.includes(lead) && !t.includes(other), `[${what}] it stands under ${show(lead)} alone; got ${show(t)}`);
    assert(!t.includes('raw words'), `[${what}] an older entry's raw words stay off the page; got ${show(t)}`);
  }
});

test('FR9: many entries of one step are one line, with the first three names and how many more', async () => {
  const errors = ['a', 'b', 'c', 'd', 'e'].map((n) => entry('1d-core-has-element', `dog:${n}`));
  const { env } = await confirmReinstall({ installResponse: { ok: true, status: 200, body: partial({ pass1: { results: {}, errors } }) } });
  const items = all(env.tree, (n) => n.type === 'li').map(text);
  assert(items.length === 1 && items[0].includes('dog:a, dog:b, dog:c and 2 more') && !items[0].includes('dog:d'), `one line; got ${show(items)}`);
});

test('FR10: a 500 that holds an install with failed steps shows the error and the steps', async () => {
  const install = partial({ pass1: { results: { a: {} }, errors: [entry('1e-prune-superset-of', 'word:x')] } });
  const { env, mod } = await confirmReinstall({ installResponse: { ok: false, status: 500, body: { success: false, code: 'list-not-written', error: 'The list was not written.', install } } });
  const t = text(env.tree);
  assert(t.includes('The list was not written.') && t.includes(mod.FIRMWARE_REINSTALL_COPY.incompleteHeading) && t.includes('word:x'), `both show; got ${show(t)}`);
  const whole = await confirmReinstall({ installResponse: { ok: false, status: 500, body: { success: false, code: 'list-not-written', error: 'The list was not written.', install: partial({}) } } });
  const w = text(whole.env.tree);
  assert(w.includes('The list was not written.') && !w.includes(mod.FIRMWARE_REINSTALL_COPY.reinstalledHeading), `a whole install under a 500 shows the error alone; got ${show(w)}`);
});

test('FR11: the page has words of its own for every step the install names', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/firmware/install.js'), 'utf8');
  const steps = new Set([...src.matchAll(/recordWriteOutcome\(\w+, \w+, '([^']+)'/g)].map((m) => m[1]));
  assert(steps.size === 12, `the install names twelve steps; got ${show([...steps])}`);
  const { STEP_WORDS } = jsxEnv({}).load(path.join(ROOT, 'ui/src/utils/firmwareInstallSteps.js'));
  const without = [...steps].filter((s) => !STEP_WORDS[s]);
  assert(without.length === 0, `steps with no words: ${show(without)}`);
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
