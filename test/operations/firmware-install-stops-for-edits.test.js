'use strict';
/**
 * The older reinstall stops for firmware edits, and the boot install keeps them: the route's side. Its own suite, run
 * by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md (AC-1 to AC-5,
 *          AC-7's route side, AC-8)
 *   ADR:   engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md (Decisions 1, 2)
 *   Plan:  engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.test-plan.md
 *
 * Stack-free. RS1 to RS11 run src/api/firmware/installRoute.js in a child (test/helpers/firmwareInstallListChild.js)
 * with stand-ins for src/firmware/install.js, src/operations/index.js and src/operations/catalog/lifecycle/_edits.js;
 * nothing is installed and no graph is read. RE1 to RE3 run the real route over the real operations module,
 * seed-firmware and _edits.js, the graph faked by test/helpers/cypherEngine.js, only the older install stood in for.
 *
 *   RS1   edits, a full install: 409 firmware-edited with the edits and words saying how to go ahead; nothing runs
 *   RS2   edits, the page's body or a single pass: stopped the same way
 *   RS3   edits, undoFirmwareEdits: true: the install and seed-firmware run as today; the answer gains nothing
 *   RS4   no edits: the answer is today's, with or without keepFirmwareEdits
 *   RS5   a dry run runs as today and adds edits when there are some
 *   RS6   edits, keepFirmwareEdits: true: the older install is skipped, seed-firmware runs, 200 skipped firmware-edits
 *   RS7   edits, keepFirmwareEdits: true, seed-firmware refused: 500 list-not-written
 *   RS8   undoFirmwareEdits or keepFirmwareEdits not a boolean, or both true: 400 bad-request; nothing runs
 *   RS9   the edits can't be read: 500 edits-unreadable in a fixed sentence; nothing runs
 *   RS10  local trust off: 409 local-trust-off before the edits are read
 *   RS11  requiring the route alone loads neither src/operations/index.js nor _edits.js
 *   RS12  edits, keepFirmwareEdits: true, seed-firmware's commit can't be confirmed: 500 outcome-unknown, never that
 *         firmware wasn't installed
 *   RE1   a fresh instance installs; then a firmware node renamed by graph update-node stops the next reinstall, which
 *         lists it and writes nothing
 *   RE2   the same rename named only by seed-firmware's entry, or by a change to a section kept beside: no stop
 *   RE3   keepFirmwareEdits over the edit: 200 skipped firmware-edits, the list there, the rename kept
 *   RE4   a property write's entry naming only the concept's header stops the reinstall for the concept's property tree
 *         graph and primary property, which it lists (ADR 0001 Amendment 2 item 9)
 *
 * Story firmware-safety-switch #4's review round 1 (finding 9) adds RE5: story 4 gave the read of the edits each
 * relationship end's name, from's concept and wouldAdd, for lifecycle firmware-edits alone (ADR firmware-safety-switch/
 * 0004 Implementation notes "Server": "the reinstall route's answer stays as story 1 set it").
 *   RE5   a header renamed and one of firmware's memberships taken out, each named by an entry: the stop's edits are
 *         { count, nodes, relationships, first, more }, no wouldAdd, and the membership's from and to are each
 *         { address, tapestryKey }, no name, no concept
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, OWNER, TA, assert, show } = S;
const { test, run } = S.makeSuite('operations: the older reinstall stops for firmware edits (firmware-safety-switch #1)');
const CHILD = path.join(ROOT, 'test/helpers/firmwareInstallListChild.js');
const INSTALL_OK = { body: { success: true, created: 3 } };
const SEED = (change) => ({ status: 200, body: { success: true, data: { version: '1.0.0', counts: { added: 0, unchanged: 459 }, change, note: 'n' } }, after: 0 });
const LIST_WRITTEN = { state: 'written', version: '1.0.0', counts: { added: 0, unchanged: 459 }, change: { key: 'c1' }, note: 'n' };
const TODAY = { success: true, created: 3, list: LIST_WRITTEN };
const T1 = '2026-12-18T10:00:00.000Z';
const EDITS = {
  count: 2, nodes: 1, relationships: 1,
  first: [
    { kind: 'node', address: `39998:${TA}:dog`, tapestryKey: 'k-dog', name: 'hound', differs: ['name'], last: { at: T1, by: { role: 'owner', pubkey: OWNER }, operation: 'graph update-node', entry: 'gc-1' } },
    { kind: 'relationship', type: 'HAS_ELEMENT', from: { address: `39999:${TA}:dogs`, tapestryKey: 'k-dogs' }, to: { address: `39999:${TA}:rex`, tapestryKey: 'k-rex' }, differs: 'missing', last: { at: T1, by: { role: 'admin', pubkey: 'ad'.repeat(32) }, operation: 'graph move-element', entry: 'gc-2' } },
  ],
  more: 0,
};
const HAS_EDITS = { answer: EDITS };
const NO_EDITS = { answer: { count: 0, nodes: 0, relationships: 0, first: [], more: 0 } };
const UNKNOWN = { status: 500, body: { success: false, code: 'outcome-unknown', error: 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.' }, after: 0 };
/** Words that would say the write didn't happen. */
const SAYS_NOT_WRITTEN = /nothing changed|wasn't written|wasn't installed|not written|not installed|didn't finish/i;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function child(input) {
  const dir = S.tmp('install-stops-');
  const env = { ...S.childEnv(dir, { firmwareFolder: 'empty' }), TEST_OWNER: OWNER };
  const r = spawnSync(process.execPath, [CHILD], { cwd: ROOT, env, input: JSON.stringify(input), encoding: 'utf8', timeout: 60000 });
  const line = String(r.stdout || '').split('@@RESULT@@')[1];
  assert(line, `the child answered nothing: ${String(r.stderr || '').split(NL).slice(-8).join(' | ')}`);
  const out = JSON.parse(line);
  assert(!out.error, `the child failed: ${String(out.error).split(NL).slice(0, 4).join(' | ')}`);
  return out;
}
const one = (c) => child({ cases: [c] }).results[0];
const got = (r) => `got ${r.status} ${show(r.json)}${r.threw ? ` (threw ${r.threw})` : ''}`;

/** The 409 firmware-edited answer, its words checked for what the story says they must hold. */
function assertStopped(r, where) {
  const b = r.json || {};
  assert(r.status === 409 && b.success === false && b.code === 'firmware-edited', `${where}: 409 firmware-edited; ${got(r)}`);
  assert(same(b.edits, EDITS), `${where}: the answer's edits are readFirmwareEdits's answer as it is; got ${show(b.edits)}`);
  const words = String(b.error || '');
  for (const [what, re] of [['the count of edits', /\b2\b/], ['seed-firmware, which keeps them', /seed-firmware/], ['take or takeAll, which brings them back first', /\btake(All)?\b/], ['undoFirmwareEdits, which undoes them', /undoFirmwareEdits/], ['that nothing changed', /Nothing changed/]]) {
    assert(re.test(words), `${where}: the answer's error names ${what} (${re}); got ${show(words)}`);
  }
  assert(r.editsCalls === 1, `${where}: the edits were read once; got ${r.editsCalls}`);
  assert(r.installCalls === 0, `${where}: the older install didn't run; got ${r.installCalls}`);
  assert(r.calls.length === 0, `${where}: seed-firmware didn't run; got ${r.calls.length}`);
}

test('RS1 [AC-1, AC-2; Decision 2.4]: with edits, a full install answers 409 firmware-edited with the edits, and runs neither the install nor seed-firmware', () => {
  assertStopped(one({ body: {}, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) }), '{}');
});

test('RS2 [AC-1; Decision 2.4]: with edits, the Settings page\'s body and a single pass are stopped the same way', () => {
  for (const body of [{ pass1: true, pass2: true, dryRun: false }, { pass1: false }, { pass2: false }, { undoFirmwareEdits: false, keepFirmwareEdits: false }]) {
    assertStopped(one({ body, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) }), show(body));
  }
});

test('RS3 [AC-3; Decision 2.5]: with edits, undoFirmwareEdits: true runs the install and seed-firmware as today, and the answer gains nothing', () => {
  const r = one({ body: { undoFirmwareEdits: true }, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  assert(r.status === 200 && same(r.json, TODAY), `200 with ${show(TODAY)}; ${got(r)}`);
  assert(r.installCalls === 1 && r.calls.length === 1, `the install and seed-firmware ran once each; got ${r.installCalls} and ${r.calls.length}`);
  const pass = one({ body: { undoFirmwareEdits: true, pass2: false }, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  assert(pass.status === 200 && pass.installCalls === 1 && pass.json && pass.json.list && pass.json.list.state === 'not-run' && !('edits' in pass.json), `a single pass with undoFirmwareEdits runs as today: list not-run, no edits; ${got(pass)}`);
});

test('RS4 [AC-4; Decision 2.5]: with no edits the answer is today\'s, with or without keepFirmwareEdits', () => {
  for (const body of [{}, { keepFirmwareEdits: true }]) {
    const r = one({ body, edits: NO_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
    assert(r.editsCalls === 1, `${show(body)}: the edits were read; got ${r.editsCalls}`);
    assert(r.status === 200 && same(r.json, TODAY), `${show(body)}: 200 with ${show(TODAY)}, no edits and no skipped; ${got(r)}`);
    assert(r.installCalls === 1 && r.calls.length === 1, `${show(body)}: the install and seed-firmware ran once each; got ${r.installCalls} and ${r.calls.length}`);
  }
});

test('RS5 [AC-5; Decision 2.5]: a dry run runs as today, and adds edits when there are some', () => {
  const r = one({ body: { dryRun: true }, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  const b = r.json || {};
  assert(r.status === 200 && b.success === true && b.list && b.list.state === 'not-run', `200, the install's answer, list not-run; ${got(r)}`);
  assert(same(b.edits, EDITS), `the dry run's answer holds the edits; got ${show(b.edits)}`);
  assert(r.installCalls === 1 && r.calls.length === 0, `the install ran (as a dry run) and seed-firmware didn't; got ${r.installCalls} and ${r.calls.length}`);
  const none = one({ body: { dryRun: true }, edits: NO_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  assert(none.status === 200 && none.json && !('edits' in none.json) && none.editsCalls === 1, `with no edits a dry run's answer has no edits; ${got(none)}`);
});

test('RS6 [AC-7; Decision 2.4]: with edits, keepFirmwareEdits: true skips the older install, runs seed-firmware as the caller, and answers 200 skipped firmware-edits', () => {
  const r = one({ body: { keepFirmwareEdits: true }, edits: HAS_EDITS, install: INSTALL_OK, seed: { ...SEED({ key: 'c1' }), after: 1 } });
  const b = r.json || {};
  assert(r.status === 200 && b.success === true && b.skipped === 'firmware-edits', `200 skipped firmware-edits; ${got(r)}`);
  assert(same(Object.keys(b).sort(), ['edits', 'list', 'note', 'skipped', 'success']), `the answer is { success, skipped, note, edits, list }; got keys ${show(Object.keys(b))}`);
  assert(typeof b.note === 'string' && /seed-firmware/.test(b.note), `note says seed-firmware ran alone; got ${show(b.note)}`);
  assert(same(b.edits, EDITS) && same(b.list, LIST_WRITTEN), `edits and list as given; got ${show({ edits: b.edits, list: b.list })}`);
  assert(r.installCalls === 0, `the older install didn't run; got ${r.installCalls}`);
  assert(r.calls.length === 1, `seed-firmware ran once; got ${r.calls.length}`);
  const c = r.calls[0];
  assert(c.marker && same(c.raw, {}) && c.via === 'http' && c.role === 'owner' && same(c.opts, { source: 'body' }), `called with the marker, {}, http, owner and { source: 'body' }; got ${show(c)}`);
  assert(r.order.indexOf('edits') < r.order.indexOf('seed'), `the edits were read before seed-firmware ran; got ${show(r.order)}`);
  assert(r.order.includes('finish') && r.order.indexOf('after0') > r.order.indexOf('finish'), `seed-firmware's after function ran after the response finished; got ${show(r.order)}`);
});

test('RS7 [AC-7; Decision 2.4]: with edits, keepFirmwareEdits: true and seed-firmware refused: 500 list-not-written, the older install not run', () => {
  const r = one({ body: { keepFirmwareEdits: true }, edits: HAS_EDITS, install: INSTALL_OK, seed: { status: 409, body: { success: false, code: 'busy', error: 'E1' }, after: 0 } });
  const b = r.json || {};
  assert(r.status === 500 && b.success === false && b.code === 'list-not-written', `500 list-not-written; ${got(r)}`);
  assert(r.installCalls === 0 && r.calls.length === 1, `seed-firmware was called and the install wasn't; got ${r.calls.length} and ${r.installCalls}`);
});

test('RS12: with edits, keepFirmwareEdits: true and a seed-firmware commit that can\'t be confirmed: 500 outcome-unknown with the edits, and never that firmware wasn\'t installed', () => {
  const r = one({ body: { keepFirmwareEdits: true }, edits: HAS_EDITS, install: INSTALL_OK, seed: UNKNOWN });
  const b = r.json || {};
  assert(r.status === 500 && b.success === false && b.code === 'outcome-unknown' && same(b.edits, EDITS), `500 outcome-unknown with the edits; ${got(r)}`);
  assert(r.installCalls === 0 && r.calls.length === 1, `seed-firmware was called once and the install wasn't; got ${r.calls.length} and ${r.installCalls}`);
  assert(/may or may not be saved/.test(b.error) && /graph history/.test(b.error) && /seed-firmware/.test(b.error), `it says the change may or may not be saved, where to look and what to run; got ${show(b.error)}`);
  assert(!SAYS_NOT_WRITTEN.test(b.error), `it never says firmware wasn't installed; got ${show(b.error)}`);
});

test('RS8 [Decision 2.2]: undoFirmwareEdits or keepFirmwareEdits that isn\'t a boolean, or both true, answers 400 bad-request, and nothing runs', () => {
  for (const body of [{ undoFirmwareEdits: 'yes' }, { keepFirmwareEdits: 1 }, { undoFirmwareEdits: {} }, { undoFirmwareEdits: true, keepFirmwareEdits: true }]) {
    const r = one({ body, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
    const b = r.json || {};
    assert(r.status === 400 && b.success === false && b.code === 'bad-request' && typeof b.error === 'string' && b.error.length > 0, `${show(body)}: 400 bad-request with words; ${got(r)}`);
    assert(r.editsCalls === 0 && r.installCalls === 0 && r.calls.length === 0, `${show(body)}: nothing ran; got edits ${r.editsCalls}, install ${r.installCalls}, seed ${r.calls.length}`);
  }
});

test('RS9 [Decision 2.3; ADR security-auth-exposure/0008]: edits that can\'t be read answer 500 edits-unreadable in a fixed sentence without the error\'s words, and nothing runs', () => {
  const r = one({ body: {}, edits: { throw: 'Neo.ClientError secret-detail-77' }, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  const b = r.json || {};
  assert(r.status === 500 && b.success === false && b.code === 'edits-unreadable', `500 edits-unreadable; ${got(r)}`);
  assert(!String(b.error).includes('secret-detail-77') && /Nothing changed/.test(String(b.error)), `a fixed sentence ending "Nothing changed", without the error's words; got ${show(b.error)}`);
  assert(r.editsCalls === 1 && r.installCalls === 0 && r.calls.length === 0, `the read was tried, and neither the install nor seed-firmware ran; got edits ${r.editsCalls}, install ${r.installCalls}, seed ${r.calls.length}`);
});

test('RS10 [AC-8; Decision 2.1]: local trust off answers 409 local-trust-off before the edits are read', () => {
  const r = one({ trust: 'off', body: {}, edits: HAS_EDITS, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  const b = r.json || {};
  assert(r.status === 409 && b.code === 'local-trust-off', `409 local-trust-off; ${got(r)}`);
  assert(r.editsCalls === 0 && r.installCalls === 0 && r.calls.length === 0, `nothing ran, the edits read included; got edits ${r.editsCalls}, install ${r.installCalls}, seed ${r.calls.length}`);
});

test('RS11 [Decision 2.3]: requiring the route alone loads neither src/operations/index.js nor _edits.js', () => {
  const out = child({ alone: true });
  assert(out.indexLoaded === false && out.editsLoaded === false, `neither loaded; got ${show(out)}`);
});

// ── the real route over a faked graph ──

/** A preload that stands in for the older install alone and serves the real route, as IR11 does. */
function preload() {
  const dir = S.tmp('install-stops-real-');
  const pre = path.join(dir, 'install-route.js');
  fs.writeFileSync(pre, [
    "'use strict';",
    "const path = require('path');",
    "const Module = require('module');",
    `const ROOT = ${show(ROOT)};`,
    "const file = require.resolve(path.join(ROOT, 'src/firmware/install'));",
    "const m = new Module(file, module); m.filename = file; m.loaded = true;",
    "m.exports = { handleFirmwareInstall: async (req, res) => res.json({ success: true, created: 0 }) };",
    "require.cache[file] = m;",
    "const http = require(path.join(ROOT, 'src/operations/http.js'));",
    "const register = http.registerOperationRoutes;",
    "http.registerOperationRoutes = (app, ...rest) => { app.post('/api/firmware/install', require(path.join(ROOT, 'src/api/firmware/installRoute.js')).firmwareInstallRoute); return register(app, ...rest); };",
  ].join('\n'));
  return pre;
}
const install = (id, body = {}) => ({ id, method: 'POST', url: '/api/firmware/install', caller: 'owner', body });
const graphOf = (st) => JSON.stringify({ nodes: st.nodes, rels: st.rels });

let installedMemo = null;
/** Today's install's graph, then a reinstall through the real route: seed-firmware's list written (a fresh instance). */
async function installed() {
  if (installedMemo) return installedMemo;
  const H = require('../helpers/firmwareListGraph');
  const SF = require('../helpers/seedFirmwareFixtures');
  const folder = SF.copyFirmware();
  const a = H.opsRun({ state: await SF.todayState(), firmwareList: false, firmwareFolder: folder, preload: [preload()], label: 'install-stops-real-', requests: [install('fresh')] });
  installedMemo = { a, folder, H, fresh: a.req('fresh'), state: a.state() };
  return installedMemo;
}

/** A copy of the state with a firmware header renamed and the given change entries naming it. */
function renamedIn(state, entries) {
  const st = JSON.parse(JSON.stringify(state));
  const pick = ['word', 'superset', 'set'].map((slug) => `39998:${TA}:${slug}`)
    .map((uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && n.props.installed && !n.labels.includes('NostrEventTag')))
    .find(Boolean);
  assert(pick, 'the installed graph holds the word, superset or set header with seed-firmware\'s record');
  const key = pick.props.tapestryKey;
  const was = pick.props.name;
  pick.props.name = `${was} (renamed by the owner)`;
  let eid = Math.max(st.nextEid || 0, ...st.nodes.map((n) => n.eid), ...st.rels.map((r) => r.eid)) + 1;
  for (const e of entries({ key, was, now: pick.props.name })) {
    st.nodes.push({ eid: eid++, labels: ['GraphChange', 'TapestryNode'], props: { keys: [key], ...e } });
  }
  st.nextEid = eid;
  return { st, key, name: pick.props.name, address: pick.props.uuid };
}
const byOwner = (id, operation, changes) => ({ tapestryKey: id, at: T1, byRole: 'owner', byPubkey: OWNER, operation, changes: JSON.stringify(changes) });

test('RE1 [AC-4 (a), AC-1, AC-2; Decisions 1, 2]: a fresh instance installs; then a header renamed by graph update-node stops the next reinstall, which lists it and writes nothing', async () => {
  const { H, folder, fresh, state } = await installed();
  assert(fresh.status === 200 && fresh.body && fresh.body.success === true && fresh.body.list && fresh.body.list.state === 'written', `a fresh instance: 200, list written, no stop; got ${fresh.status} ${show(fresh.body).slice(0, 400)}`);
  const { st, key, name, address } = renamedIn(state, ({ key: k, was, now }) => [byOwner('gc-rename', 'graph update-node', [{ change: 'node-renamed', node: k, was, now }])]);
  const b = H.opsRun({ state: st, firmwareList: false, firmwareFolder: folder, preload: [preload()], label: 'install-stops-real-', requests: [install('stopped')] });
  const r = b.req('stopped');
  const body = r.body || {};
  assert(r.status === 409 && body.code === 'firmware-edited', `409 firmware-edited; got ${r.status} ${show(body).slice(0, 600)}`);
  const item = ((body.edits || {}).first || []).find((x) => x.tapestryKey === key);
  assert(body.edits && body.edits.count >= 1 && item, `the edits list the renamed header ${key}; got ${show(body.edits).slice(0, 600)}`);
  assert(item.kind === 'node' && item.address === address && item.name === name && Array.isArray(item.differs) && item.differs.includes('name'), `the item: node, its address, its new name, differs holding name; got ${show(item)}`);
  assert(same(item.last, { at: T1, by: { role: 'owner', pubkey: OWNER }, operation: 'graph update-node', entry: 'gc-rename' }), `last names the entry, when and by whom; got ${show(item.last)}`);
  assert(graphOf(b.state()) === graphOf(st), 'the stopped reinstall wrote nothing to the graph');
});

test('RE2 [AC-4 (b), (c); Decision 1]: the same rename, named only by seed-firmware\'s entry or by a change to a section kept beside, doesn\'t stop the reinstall', async () => {
  const { H, folder, state } = await installed();
  const { st } = renamedIn(state, ({ key: k, was, now }) => [
    byOwner('gc-seed', 'lifecycle seed-firmware', [{ change: 'node-renamed', node: k, was, now }]),
    byOwner('gc-own', 'graph update-node', [{ change: 'field-changed', node: k, concept: 'k-mine', field: 'notes', was: null, now: 'x', property: 'tapestryOwnSections' }]),
  ]);
  const b = H.opsRun({ state: st, firmwareList: false, firmwareFolder: folder, preload: [preload()], label: 'install-stops-real-', requests: [install('runs')] });
  const r = b.req('runs');
  const body = r.body || {};
  assert(r.status === 200 && body.success === true && body.list && ['written', 'unchanged'].includes(body.list.state), `200 with the list; got ${r.status} ${show(body).slice(0, 600)}`);
  assert(!('edits' in body) && !('skipped' in body), `the answer is today's: no edits, no skipped; got keys ${show(Object.keys(body))}`);
});

test('RE3 [AC-7; Decision 2.4]: keepFirmwareEdits over the edit answers 200 skipped firmware-edits with the list, and the rename is kept', async () => {
  const { H, folder, state } = await installed();
  const { st, key, name } = renamedIn(state, ({ key: k, was, now }) => [byOwner('gc-rename', 'graph update-node', [{ change: 'node-renamed', node: k, was, now }])]);
  const b = H.opsRun({ state: st, firmwareList: false, firmwareFolder: folder, preload: [preload()], label: 'install-stops-real-', requests: [install('kept', { keepFirmwareEdits: true })] });
  const r = b.req('kept');
  const body = r.body || {};
  assert(r.status === 200 && body.success === true && body.skipped === 'firmware-edits', `200 skipped firmware-edits; got ${r.status} ${show(body).slice(0, 600)}`);
  assert(body.edits && body.edits.count >= 1 && body.list && ['written', 'unchanged'].includes(body.list.state), `the edits and the list; got ${show({ edits: body.edits, list: body.list }).slice(0, 600)}`);
  const after = b.state().nodes.find((n) => n.props && n.props.tapestryKey === key && !n.labels.includes('GraphChange'));
  assert(after && after.props.name === name, `the renamed header keeps its name; got ${show(after && after.props.name)}`);
});

test('RE4 [AC-1, AC-2; Amendment 2 item 9; review rounds 2 and 3, blocking 1]: a property write\'s entry naming only the concept\'s header stops the reinstall for the concept\'s property tree graph and primary property, which it lists', async () => {
  const { H, folder, state } = await installed();
  const { buildTarget } = require(path.join(ROOT, 'src/firmware/target'));
  const Seed = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed'));
  const E = require('../helpers/cypherEngine');
  const target = buildTarget({ dir: folder, ta: TA });
  // seed-firmware's own plan over the installed graph: the concept picked is one whose header, tree graph and primary
  // property it doesn't keep before the rewrite. (Here the older installer's missing memberships make every header an end of a kept
  // relationship, so the read reaches the entry either way; FE21 holds the read to asking for the header.)
  const before = await Seed.readState(async (q, params) => E.run(JSON.parse(JSON.stringify(state)), q, params).rows, target);
  const keptKeys = new Set(Seed.plan(target, before).nodes.filter((n) => n.outcome === 'kept').map((n) => n.tapestryKey));
  const st = JSON.parse(JSON.stringify(state));
  const own = (uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && n.props.installed && !n.labels.includes('NostrEventTag') && !n.labels.includes('GraphChange'));
  const pick = target.nodes.filter((n) => n.role === 'propertyTreeGraph')
    .map((n) => {
      const at = (role) => (target.nodes.find((h) => h.role === role && h.concept === n.concept) || {}).address;
      return { slug: n.concept, tree: own(n.address), header: own(at('conceptHeader')), primary: own(at('primaryProperty')), treeAt: n.address, primaryAt: at('primaryProperty') };
    })
    .find((x) => x.tree && x.header && x.primary && ![x.tree, x.header, x.primary].some((n) => keptKeys.has(n.props.tapestryKey)));
  assert(pick, 'the installed graph holds a concept whose header, property tree graph and primary property seed-firmware doesn\'t keep');
  const { tree, header, primary, treeAt, primaryAt } = pick;
  tree.props.name = `${tree.props.name} (rewritten by a property write)`;
  primary.props.name = `${primary.props.name} (rewritten by a property write)`;
  const eid = Math.max(st.nextEid || 0, ...st.nodes.map((n) => n.eid), ...st.rels.map((r) => r.eid)) + 1;
  const changes = [{ change: 'property-added', concept: header.props.tapestryKey, node: 'k-new-property', field: 'x', path: ['x'], now: {} }];
  st.nodes.push({ eid, labels: ['GraphChange', 'TapestryNode'], props: { keys: [header.props.tapestryKey, 'k-new-property'], ...byOwner('gc-prop', 'graph add-property', changes) } });
  st.nextEid = eid + 1;
  const b = H.opsRun({ state: st, firmwareList: false, firmwareFolder: folder, preload: [preload()], label: 'install-stops-real-', requests: [install('tree')] });
  const r = b.req('tree');
  const body = r.body || {};
  assert(r.status === 409 && body.code === 'firmware-edited', `409 firmware-edited (${pick.slug}'s tree graph); got ${r.status} ${show(body).slice(0, 600)}`);
  const listed = (body.edits || {}).first || [];
  for (const [node, at, what] of [[tree, treeAt, 'property tree graph'], [primary, primaryAt, 'primary property']]) {
    const item = listed.find((x) => x.tapestryKey === node.props.tapestryKey);
    assert(item && item.address === at && item.last && item.last.entry === 'gc-prop', `the edits list ${pick.slug}'s ${what}, last changed by gc-prop; got ${show(body.edits).slice(0, 600)}`);
  }
  assert(graphOf(b.state()) === graphOf(st), 'the stopped reinstall wrote nothing to the graph');
});

test('RE5 [AC-2; ADR firmware-safety-switch/0004 Implementation notes "Server"; story 4 review round 1, finding 9]: the stop\'s edits are as story 1 set them: { count, nodes, relationships, first, more }, no wouldAdd, and a relationship\'s ends { address, tapestryKey }, no name or concept', async () => {
  const { H, folder, state } = await installed();
  const { buildTarget } = require(path.join(ROOT, 'src/firmware/target'));
  const target = buildTarget({ dir: folder, ta: TA });
  const { st } = renamedIn(state, ({ key: k, was, now }) => [byOwner('gc-rename', 'graph update-node', [{ change: 'node-renamed', node: k, was, now }])]);
  const own = (uuid) => st.nodes.find((n) => n.props && n.props.uuid === uuid && n.props.installed && !n.labels.includes('NostrEventTag') && !n.labels.includes('GraphChange'));
  const linkOf = (from, to) => st.rels.find((l) => l.type === 'HAS_ELEMENT' && l.from === from.eid && l.to === to.eid);
  // One of firmware's memberships, taken out as remove-from-concept takes one out, and the entry naming it.
  const pick = target.relationships.filter((r) => r.type === 'HAS_ELEMENT').map((r) => ({ from: own(r.from), to: own(r.to) })).find((x) => x.from && x.to && linkOf(x.from, x.to));
  assert(pick, 'the installed graph holds one of firmware\'s memberships, both its ends with seed-firmware\'s record');
  const link = linkOf(pick.from, pick.to);
  st.rels = st.rels.filter((l) => l !== link);
  const fromKey = pick.from.props.tapestryKey;
  const toKey = pick.to.props.tapestryKey;
  const out = [{ change: 'membership-removed', type: 'HAS_ELEMENT', from: fromKey, to: toKey, node: toKey, concept: 'k-concept' }];
  st.nodes.push({ eid: st.nextEid, labels: ['GraphChange', 'TapestryNode'], props: { keys: [toKey, fromKey], ...byOwner('gc-out', 'graph remove-from-concept', out) } });
  st.nextEid += 1;
  const b = H.opsRun({ state: st, firmwareList: false, firmwareFolder: folder, preload: [preload()], label: 'install-stops-real-', requests: [install('stopped')] });
  const r = b.req('stopped');
  const body = r.body || {};
  assert(r.status === 409 && body.code === 'firmware-edited', `409 firmware-edited; got ${r.status} ${show(body).slice(0, 600)}`);
  const keysOf = (o) => (o && typeof o === 'object' ? Object.keys(o).sort() : null);
  const edits = body.edits || {};
  const problems = [];
  const want = ['count', 'first', 'more', 'nodes', 'relationships'];
  if (!same(keysOf(edits), want)) problems.push(`the edits' keys are exactly ${show(want)}, story 1's, with no wouldAdd; got ${show(keysOf(edits))}`);
  const rel = (edits.first || []).find((x) => x && x.kind === 'relationship' && x.to && x.to.tapestryKey === toKey && x.from && x.from.tapestryKey === fromKey);
  if (!rel) problems.push(`setup: the edits list the membership taken out, HAS_ELEMENT ${fromKey} -> ${toKey}; got ${show(edits).slice(0, 600)}`);
  else {
    for (const end of ['from', 'to']) {
      if (!same(keysOf(rel[end]), ['address', 'tapestryKey'])) problems.push(`the membership's ${end} is exactly { address, tapestryKey }, with no name or concept; got ${show(rel[end])}`);
    }
  }
  if (!(edits.first || []).some((x) => x && x.kind === 'node')) problems.push(`setup: the edits list the renamed header too; got ${show(edits).slice(0, 600)}`);
  assert(problems.length === 0, problems.join(NL));
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
