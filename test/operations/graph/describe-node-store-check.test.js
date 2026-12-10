'use strict';
/**
 * describe-node's store check reads each run's own folder — test-suite-hermeticity #6, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.md (AC1–AC3)
 *   ADR:   engineering-team/decisions/test-suite-hermeticity/0004-describe-node-store-check-reads-the-runs-folder.md
 *          (Decisions 1–3)
 *   Plan:  engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.test-plan.md
 *
 * The guard suite (the ADR template's carve-out for a story whose deliverable is a test change): Phase 4 adds
 * strayStores to test/helpers/graphOpsSuite.js and changes DN13 and DN18, and doesn't edit this file. Stack-free and
 * fast: it never runs describe-node. The end-to-end runs, E1 and E2, are in the test plan and the story's Evidence.
 *
 *   SC1  strayStores names every folder under a run's folder that holds a store, but the run's own lmdb; it reads names
 *        only, follows no link, and throws for a folder that isn't there
 *   SC2  a run's home folder is its own folder, so a store the run opens at its home folder's old default place is
 *        named, and the store it was given is not
 *   SC3  DN13 and DN18 each call strayStores, and describe-node's suite reads nothing from its own process's home folder
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: describe-node store check (test-suite-hermeticity #6)');

const SUITE = path.join(ROOT, 'test/operations/graph/describe-node.test.js');

function strays(dir) {
  assert(typeof S.strayStores === 'function', 'test/helpers/graphOpsSuite.js exports strayStores(dir) (ADR test-suite-hermeticity/0004 Decision 1); it has none');
  return S.strayStores(dir);
}
/** A fabricated store: <dir>/<rel> holding an empty data.mdb and lock.mdb, as an LMDB store holds. */
function fakeStore(dir, rel) {
  const p = path.join(dir, rel);
  fs.mkdirSync(p, { recursive: true });
  fs.writeFileSync(path.join(p, 'data.mdb'), '');
  fs.writeFileSync(path.join(p, 'lock.mdb'), '');
  return p;
}
/** Every file and link under dir, with its size and modification time; links are not followed. */
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = fs.lstatSync(p);
      if (e.isDirectory()) walk(p); else out[path.relative(dir, p)] = [st.size, st.mtimeMs];
    }
  };
  walk(dir);
  return out;
}

// ── Decision 1: the helper ──
test('SC1 [AC1, AC2, Decision 1]: strayStores names every folder under a run\'s folder that holds a store, but the run\'s own lmdb; it reads names only, follows no link, and throws for a folder that isn\'t there', () => {
  // Only the store the run was given, beside the run's other files.
  const given = tmp('store-check-given-');
  fakeStore(given, 'lmdb');
  fs.writeFileSync(path.join(given, 'graph.json'), '{}');
  fs.mkdirSync(path.join(given, 'backups'));
  const none = strays(given);
  assert(Array.isArray(none) && none.length === 0, `a folder holding only the store the run was given has no stray store; got ${show(none)}`);

  // Stray stores: the home folder's old default place, the base folder's default place, and two deeper ones, one of
  // them named lmdb. Only <dir>/lmdb is the run's own. A folder with no data.mdb is no store.
  const dir = tmp('store-check-strays-');
  fakeStore(dir, 'lmdb');
  for (const rel of ['.tapestry/lmdb', 'tapestry-lmdb', 'backups/one/two', 'nested/lmdb']) fakeStore(dir, rel);
  fs.mkdirSync(path.join(dir, 'empty/.tapestry/lmdb'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'lmdb-notes'), 'not a store');
  const want = ['.tapestry/lmdb', 'backups/one/two', 'nested/lmdb', 'tapestry-lmdb'];
  const before = snapshot(dir);
  const got = strays(dir);
  assert(show(got) === show(want), `each stray store, as a path relative to the run's folder, sorted; got ${show(got)}, want ${show(want)}`);
  assert(show(snapshot(dir)) === show(before), 'strayStores opens and writes nothing: every file keeps its name, size and modification time');

  // A link is not followed, so a store outside the run's folder isn't reached through one.
  const outside = tmp('store-check-outside-');
  fakeStore(outside, 'elsewhere');
  const linked = tmp('store-check-linked-');
  fakeStore(linked, 'lmdb');
  fs.symlinkSync(path.join(outside, 'elsewhere'), path.join(linked, 'link-to-a-store'));
  fs.symlinkSync(outside, path.join(linked, 'link-to-a-folder'));
  const viaLinks = strays(linked);
  assert(show(viaLinks) === show([]), `strayStores follows no link out of the run's folder; got ${show(viaLinks)}`);

  // A folder that isn't there: a check over it would prove nothing.
  const gone = path.join(tmp('store-check-gone-'), 'not-here');
  let threw = null;
  let answer;
  try { answer = S.strayStores(gone); } catch (e) { threw = e; }
  assert(threw, `strayStores throws for a folder that isn't there, rather than answering; it answered ${show(answer)}`);
  assert(String(threw.message).includes(gone), `the error names the folder; got ${show(String(threw.message))}`);
});

// ── Decision 3, SC2: the contract the check rests on ──
test('SC2 [AC2, Decision 3]: a run\'s home folder is its own folder, so a store the run opens at its home folder\'s old default place is named, and the store it was given is not', () => {
  const dir = tmp('store-check-run-');
  const env = S.childEnv(dir);
  assert(env.HOME === dir && env.TAPESTRY_LMDB_PATH === path.join(dir, 'lmdb') && env.BRAINSTORM_BASE_DIR === dir,
    `childEnv(dir) puts a run's home folder, its store and its base folder in its own folder; got HOME ${show(env.HOME)}, TAPESTRY_LMDB_PATH ${show(env.TAPESTRY_LMDB_PATH)}, BRAINSTORM_BASE_DIR ${show(env.BRAINSTORM_BASE_DIR)}`);
  // A child as the suites start one opens two real stores: the one it was given, and one at its home folder's old
  // default place ($HOME/.tapestry/lmdb, src/lib/tapestry-store.js legacyPath). This process loads no lmdb module.
  const lmdb = require.resolve('lmdb', { paths: [ROOT] });
  const script = `
    const os = require('os'), fs = require('fs'), path = require('path');
    const { open } = require(${JSON.stringify(lmdb)});
    const home = os.homedir();
    for (const p of [process.env.TAPESTRY_LMDB_PATH, path.join(home, '.tapestry', 'lmdb')]) {
      fs.mkdirSync(p, { recursive: true });
      const db = open({ path: p });
      db.putSync('k', { v: 1 });
      db.close();
    }
    process.stdout.write(JSON.stringify({ home }));`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env, timeout: 60000 });
  let out = null;
  try { out = JSON.parse(r.stdout); } catch { /* reported below */ }
  assert(out, `the child opened its two stores; status ${r.status}, ${(r.stderr || '').slice(-400)}`);
  assert(out.home === dir, `the run's os.homedir() is its own folder; got ${show(out.home)}, want ${show(dir)}`);
  assert(fs.existsSync(path.join(dir, 'lmdb', 'data.mdb')) && fs.existsSync(path.join(dir, '.tapestry', 'lmdb', 'data.mdb')), 'both are real LMDB stores on disk, each with its data.mdb');
  const got = strays(dir);
  assert(show(got) === show(['.tapestry/lmdb']), `strayStores names the store at the run's home folder's old default place, and not the one the run was given; got ${show(got)}`);
});

// ── Decision 2, SC3: DN13 and DN18 use it ──
test('SC3 [AC1, AC2, Decision 2]: DN13 and DN18 each call strayStores, and describe-node\'s suite reads nothing from its own process\'s home folder', () => {
  const src = fs.readFileSync(SUITE, 'utf8');
  const body = (id) => {
    const start = src.indexOf(`test('${id} `);
    assert(start >= 0, `describe-node's suite has a test named ${id}; if it was renamed, update this guard`);
    const next = src.indexOf('\ntest(', start + 1);
    return src.slice(start, next < 0 ? src.length : next);
  };
  const dn13 = body('DN13');
  const dn18 = body('DN18');
  assert(dn13.includes('graphOf(after) === graphOf(before)') && dn18.includes("copyOf('describe-node-longref-')"),
    'the guard found DN13\'s and DN18\'s bodies: each holds a line of its own');
  for (const [id, b] of [['DN13', dn13], ['DN18', dn18]]) {
    assert(/\bstrayStores\(/.test(b), `${id} checks the folder of the run it makes with strayStores (ADR test-suite-hermeticity/0004 Decision 2); its body has no strayStores call`);
  }
  const home = src.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /homedir|process\.env\.HOME\b/.test(l));
  assert(home.length === 0, `describe-node's suite reads nothing from its own process's home folder; line(s) ${home.map(([n]) => n).join(', ')} still do`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
