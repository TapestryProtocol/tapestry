'use strict';
/**
 * The firmware install route leaves an installed-firmware list: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md (AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0110-firmware-made-from-the-installed-list.md (Decision 7)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.test-plan.md
 *
 * Stack-free. src/api/firmware/installRoute.js runs in a child (test/helpers/firmwareInstallListChild.js) with stand-ins
 * for src/firmware/install.js and src/operations/index.js; nothing is installed and no operation runs.
 *
 *   IR1-IR2  a full install runs seed-firmware once and adds list: written or unchanged
 *   IR3      a dry run or a single pass adds list: not-run, and runs nothing
 *   IR4      a failed install answers as it did; seed-firmware isn't called
 *   IR5      a list that can't be written: 500 list-not-written, with the install's answer
 *   IR6      local trust off: 409 local-trust-off; neither stand-in called
 *   IR7      seed-firmware's after functions run once, after the response
 *   IR8      requiring the route alone doesn't load src/operations/index.js
 *   IR9      the route reads dryRun, pass1 and pass2 as the install does: any spelling the install takes for a dry run or
 *            a single pass writes no list (review round 1, finding 4)
 *   IR10     a callOperation that throws: 500 list-not-written, in a fixed sentence without its words (finding 11; ADR
 *            security-auth-exposure/0008)
 *   IR11     the real route over the real operations module and seed-firmware, the graph faked, only the install stood
 *            in for: the list is written (finding 11)
 *   IR12     a list whose commit can't be confirmed: 500 outcome-unknown, with the install's answer, never that the list
 *            wasn't written
 */

const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, OWNER, assert, show } = S;
const { test, run } = S.makeSuite('operations: the firmware install route leaves an installed-firmware list');
const CHILD = path.join(ROOT, 'test/helpers/firmwareInstallListChild.js');
const INSTALL_OK = { body: { success: true, created: 3 } };
const SEED = (change) => ({ status: 200, body: { success: true, data: { version: '1.0.0', counts: { added: 0, unchanged: 459 }, change, note: 'n' } }, after: 0 });
const UNKNOWN = { status: 500, body: { success: false, code: 'outcome-unknown', error: 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.' }, after: 0 };
/** Words that would say the write didn't happen. */
const SAYS_NOT_WRITTEN = /nothing changed|wasn't written|wasn't installed|not written|not installed|didn't finish/i;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function child(input) {
  const dir = S.tmp('install-list-');
  const env = { ...S.childEnv(dir, { firmwareFolder: 'empty' }), TEST_OWNER: OWNER };
  const r = spawnSync(process.execPath, [CHILD], { cwd: ROOT, env, input: JSON.stringify(input), encoding: 'utf8', timeout: 60000 });
  const line = String(r.stdout || '').split('@@RESULT@@')[1];
  assert(line, `the child answered nothing: ${String(r.stderr || '').split(NL).slice(-8).join(' | ')}`);
  const out = JSON.parse(line);
  assert(!out.error, `the child failed: ${String(out.error).split(NL).slice(0, 4).join(' | ')}`);
  return out;
}
const one = (c) => child({ cases: [c] }).results[0];

test('IR1 [AC7; Decision 7]: a full install runs seed-firmware once and answers list: written', () => {
  const r = one({ install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  const want = { success: true, created: 3, list: { state: 'written', version: '1.0.0', counts: { added: 0, unchanged: 459 }, change: { key: 'c1' }, note: 'n' } };
  assert(r.status === 200 && same(r.json, want), `200 with ${show(want)}; got ${r.status} ${show(r.json)}${r.threw ? ` (threw ${r.threw})` : ''}`);
  assert(r.calls.length === 1, `callOperation called once; got ${r.calls.length}`);
  const c = r.calls[0];
  assert(c.marker && same(c.raw, {}) && c.via === 'http' && c.role === 'owner' && same(c.opts, { source: 'body' }), `called with the marker, {}, http, owner and { source: 'body' }; got ${show(c)}`);
  assert(r.jsonCalls === 1, `the response's json was called once; got ${r.jsonCalls}`);
});

test('IR2 [AC7]: with no change, list.state is unchanged', () => {
  const r = one({ install: INSTALL_OK, seed: SEED(null) });
  assert(r.status === 200 && r.json && r.json.list && r.json.list.state === 'unchanged', `list.state unchanged; got ${r.status} ${show(r.json)}`);
});

test('IR3 [AC7]: a dry run or a single pass answers list: not-run and calls nothing', () => {
  for (const [body, why] of [[{ dryRun: true }, /dry run/], [{ pass2: false }, /pass/], [{ pass1: false }, /pass/]]) {
    const r = one({ body, install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
    assert(r.status === 200 && r.json && r.json.list && r.json.list.state === 'not-run' && why.test(String(r.json.list.why)), `${show(body)}: list not-run, why matching ${why}; got ${r.status} ${show(r.json)}`);
    assert(Object.keys(r.json.list).length === 2, `${show(body)}: list is { state, why }; got ${show(r.json.list)}`);
    assert(r.calls.length === 0, `${show(body)}: callOperation wasn't called; got ${r.calls.length}`);
  }
});

test('IR4 [AC7]: a failed install answers as it did, and seed-firmware isn\'t called', () => {
  const r = one({ install: { status: 500, body: { success: false, error: 'boom' } }, seed: SEED({ key: 'c1' }) });
  assert(r.status === 500 && same(r.json, { success: false, error: 'boom' }), `500 with the install's body; got ${r.status} ${show(r.json)}`);
  assert(r.calls.length === 0, `callOperation wasn't called; got ${r.calls.length}`);
});

test('IR5 [AC7; Decision 7]: a list that can\'t be written answers 500 list-not-written, holding the install\'s answer', () => {
  const r = one({ install: INSTALL_OK, seed: { status: 409, body: { success: false, code: 'busy', error: 'E1' }, after: 0 } });
  const b = r.json || {};
  assert(r.status === 500 && b.success === false && b.code === 'list-not-written', `500 list-not-written; got ${r.status} ${show(b)}`);
  assert(same(b.install, { success: true, created: 3 }), `install is the install's answer; got ${show(b.install)}`);
  assert(String(b.error).includes('E1') && String(b.error).includes('lifecycle migrate --migration installed-firmware-list'), `the error holds E1 and the migration; got ${show(b.error)}`);
});

test('IR6 [AC7]: with local trust off, 409 local-trust-off, and neither stand-in is called', () => {
  const r = one({ trust: 'off', install: INSTALL_OK, seed: SEED({ key: 'c1' }) });
  assert(r.status === 409 && r.json && r.json.code === 'local-trust-off', `409 local-trust-off; got ${r.status} ${show(r.json)}`);
  assert(r.installCalls === 0 && r.calls.length === 0, `neither stand-in called; got ${r.installCalls} and ${r.calls.length}`);
});

test('IR7 [AC7]: seed-firmware\'s after functions run once, after the response', () => {
  const r = one({ install: INSTALL_OK, seed: { ...SEED({ key: 'c1' }), after: 1 } });
  const runs = r.order.filter((x) => x === 'after0').length;
  assert(runs === 1, `the after function ran once; got ${runs} (${show(r.order)})`);
  assert(r.order.indexOf('after0') > r.order.lastIndexOf('json'), `it ran after json; got ${show(r.order)}`);
  // Review round 1, finding 11 (IR9): after the response has finished, not at once.
  assert(r.order.indexOf('after0') > r.order.indexOf('finish') && r.order.includes('finish'), `it ran after the response finished; got ${show(r.order)}`);
});

test('IR9 [AC7; review finding 4]: the route reads dryRun, pass1 and pass2 as the install does: what the install runs as a dry run or one pass writes no list; what it runs in full writes one', () => {
  const SPELLINGS = [
    [{ dryRun: 1 }, /dry run/], [{ dryRun: 'true' }, /dry run/], [{ dryRun: 'false' }, /dry run/], [{ dryRun: {} }, /dry run/],
    [{ pass2: 0 }, /pass/], [{ pass1: null }, /pass/], [{ pass2: '' }, /pass/], [{ pass1: false, pass2: false }, /pass/],
  ];
  const r = child({ cases: SPELLINGS.map(([body]) => ({ body, install: INSTALL_OK, seed: SEED({ key: 'c1' }) })) }).results;
  SPELLINGS.forEach(([body, why], i) => {
    const x = r[i];
    assert(x.status === 200 && x.json && x.json.list && x.json.list.state === 'not-run' && why.test(String(x.json.list.why)), `${show(body)}: list not-run, why matching ${why}; got ${x.status} ${show(x.json)}`);
    assert(x.calls.length === 0, `${show(body)}: seed-firmware isn't called; got ${x.calls.length}`);
  });
  const FULL = [{ dryRun: 0 }, { dryRun: null }, { dryRun: '' }, { pass1: 1, pass2: 'yes' }, { pass1: undefined }];
  const f = child({ cases: FULL.map((body) => ({ body, install: INSTALL_OK, seed: SEED({ key: 'c1' }) })) }).results;
  FULL.forEach((body, i) => {
    assert(f[i].json && f[i].json.list && f[i].json.list.state === 'written' && f[i].calls.length === 1, `${show(body)}: a full install, list written; got ${f[i].status} ${show(f[i].json)}`);
  });
});

test('IR10 [AC7; review finding 11]: a callOperation that throws: 500 list-not-written, a fixed sentence without its words, and the install\'s answer; nothing thrown', () => {
  const r = one({ install: INSTALL_OK, seed: { throw: 'MARKED-SEED-THROW' } });
  const b = r.json || {};
  assert(!r.threw, `the route throws nothing; got ${show(r.threw)}`);
  assert(r.status === 500 && b.code === 'list-not-written' && same(b.install, { success: true, created: 3 }), `500 list-not-written with the install's answer; got ${r.status} ${show(b)}`);
  // The throw's words stay in the server's log (ADR security-auth-exposure/0008): the answer is a fixed sentence.
  assert(!show(b).includes('MARKED-SEED-THROW') && /lifecycle seed-firmware failed/.test(String(b.error)), `the answer holds a fixed sentence, not the words; got ${show(b)}`);
  assert(r.jsonCalls === 1, `the response's json was called once; got ${r.jsonCalls}`);
});

test('IR11 [AC7; Decision 7; review finding 11]: the real route over the real operations module and seed-firmware, the graph faked, the install alone stood in for: 200, list written; a second install, list unchanged', async () => {
  const fs = require('fs');
  const H = require('../helpers/firmwareListGraph');
  const SF = require('../helpers/seedFirmwareFixtures');
  const dir = S.tmp('install-list-real-');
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
  const install = (id) => ({ id, method: 'POST', url: '/api/firmware/install', caller: 'owner', body: {} });
  const a = H.opsRun({ state: await SF.todayState(), firmwareList: false, firmwareFolder: SF.copyFirmware(), preload: [pre], label: 'install-list-real-', requests: [install('ir11'), install('ir11-again')] });
  const r = a.req('ir11');
  const b = r.body || {};
  assert(r.status === 200 && b.success === true && b.created === 0 && b.list && b.list.state === 'written' && b.list.version === '1.0.0' && b.list.change, `200, the install's answer, list written for 1.0.0; got ${r.status} ${show(b).slice(0, 600)}`);
  assert(H.LIST && a.state().nodes.some((n) => n.props && n.props.uuid === H.LIST && !n.labels.includes('NostrEventTag')), 'the graph holds the list after');
  const again = a.req('ir11-again');
  assert(again.status === 200 && again.body.list && again.body.list.state === 'unchanged', `a second install: list unchanged; got ${again.status} ${show(again.body).slice(0, 400)}`);
});

test('IR12: a list whose commit can\'t be confirmed answers 500 outcome-unknown with the install\'s answer, and never says the list wasn\'t written', () => {
  const r = one({ install: INSTALL_OK, seed: UNKNOWN });
  const b = r.json || {};
  assert(r.status === 500 && b.success === false && b.code === 'outcome-unknown', `500 outcome-unknown; got ${r.status} ${show(b)}`);
  assert(same(b.install, { success: true, created: 3 }), `install is the install's answer; got ${show(b.install)}`);
  assert(/may or may not be saved/.test(b.error) && /graph history/.test(b.error) && /seed-firmware/.test(b.error), `it says the list may or may not be saved, where to look and what to run; got ${show(b.error)}`);
  assert(!SAYS_NOT_WRITTEN.test(b.error), `it never says the list wasn't written; got ${show(b.error)}`);
});

test('IR8 [AC7]: requiring the route alone leaves src/operations/index.js unloaded', () => {
  const r = child({ alone: true });
  assert(r.indexLoaded === false, `src/operations/index.js isn't in require.cache; got ${show(r)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
