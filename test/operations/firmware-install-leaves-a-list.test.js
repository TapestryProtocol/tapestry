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
 */

const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, OWNER, assert, show } = S;
const { test, run } = S.makeSuite('operations: the firmware install route leaves an installed-firmware list');
const CHILD = path.join(ROOT, 'test/helpers/firmwareInstallListChild.js');
const INSTALL_OK = { body: { success: true, created: 3 } };
const SEED = (change) => ({ status: 200, body: { success: true, data: { version: '1.0.0', counts: { added: 0, unchanged: 459 }, change, note: 'n' } }, after: 0 });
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
});

test('IR8 [AC7]: requiring the route alone leaves src/operations/index.js unloaded', () => {
  const r = child({ alone: true });
  assert(r.indexLoaded === false, `src/operations/index.js isn't in require.cache; got ${show(r)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
