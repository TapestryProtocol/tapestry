'use strict';
/**
 * describe-node's store check reads each run's own folder — test-suite-hermeticity #6, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.md (AC1–AC3)
 *   ADR:   engineering-team/decisions/test-suite-hermeticity/0004-describe-node-store-check-reads-the-runs-folder.md
 *          (Decisions 1–3, Amendments 1–3)
 *   Plan:  engineering-team/stories/test-suite-hermeticity/6-describe-node-store-check-sees-the-run.test-plan.md
 *
 * The guard suite (the ADR template's carve-out for a story whose deliverable is a test change): Phase 4 adds
 * strayStores to test/helpers/graphOpsSuite.js and changes DN13 and DN18, and doesn't edit this file. Stack-free and
 * fast: it never runs describe-node. The end-to-end runs, E1–E3, are in the test plan and the story's Evidence.
 *
 *   SC1  strayStores names every store under a run's folder but the run's own lmdb: each folder holding a data.mdb, and
 *        each file X with an X-lock beside it, whatever its extension; a store at the folder itself as '.'; it reads
 *        names only, follows no link, and throws for a folder that isn't there
 *   SC2  a run's home folder is its own folder, so the stores the run opens at its home folder, as a folder or as a
 *        file pair, are named, and the store it was given is not
 *   SC3  DN13 and DN18 each pass their own run's file, with the run's name, to the suite's assertNoStrayStores, DN18
 *        after its own run; and describe-node's suite reads nothing from its own process's home folder
 *   SC4  assertNoStrayStores, taken from describe-node's suite and run over made folders, resolves when each holds only
 *        its own store, and otherwise rejects, the seed's folder first, naming whose run opened the store and the store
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
/** A fabricated store: <dir>/<rel> holding an empty data.mdb and lock.mdb, as an LMDB store's folder holds. */
function fakeStore(dir, rel) {
  const p = path.join(dir, rel);
  fs.mkdirSync(p, { recursive: true });
  fs.writeFileSync(path.join(p, 'data.mdb'), '');
  fs.writeFileSync(path.join(p, 'lock.mdb'), '');
  return p;
}
/** A fabricated store kept as a file pair: <dir>/<rel> and <dir>/<rel>-lock, as lmdb opens a path with an extension. */
function fakePair(dir, rel) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), '');
  fs.writeFileSync(path.join(dir, `${rel}-lock`), '');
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

// ── Decision 1, Amendments 1.4 and 2.1: the helper ──
test('SC1 [AC1, AC2, Decision 1, Amendments 1.4 and 2.1]: strayStores names every store under a run\'s folder but the run\'s own lmdb: each folder holding a data.mdb, each file X with an X-lock beside it, whatever its extension, and a store at the folder itself as \'.\'; it reads names only, follows no link, and throws for a folder that isn\'t there', () => {
  // Only the store the run was given, beside the run's other files.
  const given = tmp('store-check-given-');
  fakeStore(given, 'lmdb');
  fs.writeFileSync(path.join(given, 'graph.json'), '{}');
  fs.mkdirSync(path.join(given, 'backups'));
  const none = strays(given);
  assert(Array.isArray(none) && none.length === 0, `a folder holding only the store the run was given has no stray store; got ${show(none)}`);

  // Stray stores: the home folder's old default place, the base folder's default place, two deeper ones (one named
  // lmdb), a file pair beside the first, a file pair inside the given store's folder, and file pairs with other
  // extensions, as lmdb keeps any path with one. Only <dir>/lmdb, as a folder store, is the run's own. A folder with no
  // data.mdb, or with only a lock.mdb, is no store; nor is an .mdb file with no -lock beside it, nor a -lock file alone.
  const dir = tmp('store-check-strays-');
  fakeStore(dir, 'lmdb');
  for (const rel of ['.tapestry/lmdb', 'tapestry-lmdb', 'backups/one/two', 'nested/lmdb']) fakeStore(dir, rel);
  for (const rel of ['.tapestry/store.mdb', 'lmdb/extra.mdb', 'cache/b.db', 'c.lmdb']) fakePair(dir, rel);
  fs.mkdirSync(path.join(dir, 'empty/.tapestry/lmdb'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'only-lock'));
  fs.writeFileSync(path.join(dir, 'only-lock', 'lock.mdb'), '');
  fs.mkdirSync(path.join(dir, 'notes'));
  fs.writeFileSync(path.join(dir, 'notes', 'old.mdb'), '');
  fs.mkdirSync(path.join(dir, 'stale'));
  fs.writeFileSync(path.join(dir, 'stale', 'x.db-lock'), '');
  fs.writeFileSync(path.join(dir, 'lmdb-notes'), 'not a store');
  const want = ['.tapestry/lmdb', '.tapestry/store.mdb', 'backups/one/two', 'c.lmdb', 'cache/b.db', 'lmdb/extra.mdb', 'nested/lmdb', 'tapestry-lmdb'];
  const before = snapshot(dir);
  const got = strays(dir);
  assert(show(got) === show(want), `each stray store, as a path relative to the run's folder, sorted: a folder store by its folder, a file pair by its file X, whatever X's extension, beside X-lock; got ${show(got)}, want ${show(want)}`);
  assert(show(snapshot(dir)) === show(before), 'strayStores opens and writes nothing: every file keeps its name, size and modification time');

  // A store opened at the run's folder itself is named '.', so a message has a name to give.
  const self = tmp('store-check-self-');
  fakeStore(self, '.');
  fakeStore(self, 'lmdb');
  const atSelf = strays(self);
  assert(show(atSelf) === show(['.']), `a store at the run's folder itself is named '.'; got ${show(atSelf)}`);

  // A link is not followed, so a store outside the run's folder isn't reached through one.
  const outside = tmp('store-check-outside-');
  fakeStore(outside, 'elsewhere');
  fakePair(outside, 'pair.mdb');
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
test('SC2 [AC2, Decision 3, Amendments 1.5 and 2.1]: a run\'s home folder is its own folder, so the stores the run opens at its home folder, as a folder or as a file pair, are named, and the store it was given is not', () => {
  const dir = tmp('store-check-run-');
  const env = S.childEnv(dir);
  assert(env.HOME === dir && env.TAPESTRY_LMDB_PATH === path.join(dir, 'lmdb') && env.BRAINSTORM_BASE_DIR === dir,
    `childEnv(dir) puts a run's home folder, its store and its base folder in its own folder; got HOME ${show(env.HOME)}, TAPESTRY_LMDB_PATH ${show(env.TAPESTRY_LMDB_PATH)}, BRAINSTORM_BASE_DIR ${show(env.BRAINSTORM_BASE_DIR)}`);
  // A child as the suites start one opens four real stores: the one it was given; one at its home folder's old default
  // place ($HOME/.tapestry/lmdb, src/lib/tapestry-store.js legacyPath); and two at paths with an extension, .mdb and
  // .db, which lmdb keeps as file pairs. This process loads no lmdb module.
  const lmdb = require.resolve('lmdb', { paths: [ROOT] });
  const script = `
    const os = require('os'), fs = require('fs'), path = require('path');
    const { open } = require(${JSON.stringify(lmdb)});
    const home = os.homedir();
    const folders = [process.env.TAPESTRY_LMDB_PATH, path.join(home, '.tapestry', 'lmdb')];
    for (const p of folders) fs.mkdirSync(p, { recursive: true });
    for (const p of [...folders, path.join(home, '.tapestry', 'pair.mdb'), path.join(home, '.tapestry', 'pair.db')]) {
      const db = open({ path: p });
      db.putSync('k', { v: 1 });
      db.close();
    }
    process.stdout.write(JSON.stringify({ home }));`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env, timeout: 60000 });
  let out = null;
  try { out = JSON.parse(r.stdout); } catch { /* reported below */ }
  assert(out, `the child opened its four stores; status ${r.status}, ${(r.stderr || '').slice(-400)}`);
  assert(out.home === dir, `the run's os.homedir() is its own folder; got ${show(out.home)}, want ${show(dir)}`);
  assert(fs.existsSync(path.join(dir, 'lmdb', 'data.mdb')) && fs.existsSync(path.join(dir, '.tapestry', 'lmdb', 'data.mdb')), 'two are real LMDB stores in folders, each with its data.mdb');
  const pairFiles = fs.readdirSync(path.join(dir, '.tapestry')).filter((n) => n.startsWith('pair')).sort();
  for (const name of ['pair.mdb', 'pair.db']) {
    assert(pairFiles.includes(name) && pairFiles.includes(`${name}-lock`) && !fs.statSync(path.join(dir, '.tapestry', name)).isDirectory(),
      `lmdb keeps ${name} as a file pair beside the folder, ${name} and ${name}-lock; got ${show(pairFiles)}`);
  }
  const got = strays(dir);
  assert(show(got) === show(['.tapestry/lmdb', '.tapestry/pair.db', '.tapestry/pair.mdb']), `strayStores names the three stores at the run's home folder, and not the one the run was given; got ${show(got)}`);
});

// ── Decision 2, Amendments 1.1, 1.5, 2.2 and 3.1, SC3: DN13 and DN18 pass their own run's file to assertNoStrayStores ──
test('SC3 [AC1, AC2, Decision 2, Amendments 1.1, 1.5, 2.2 and 3.1]: DN13 and DN18 each pass their own run\'s file, with the run\'s name, to the suite\'s assertNoStrayStores, DN18 after its own run; and the suite reads nothing from its own process\'s home folder', () => {
  const src = fs.readFileSync(SUITE, 'utf8');
  const body = (id) => {
    const start = src.indexOf(`test('${id} `);
    assert(start >= 0, `describe-node's suite has a test named ${id}; if it was renamed, update this guard`);
    const next = src.indexOf('\ntest(', start + 1);
    return src.slice(start, next < 0 ? src.length : next);
  };
  const dn13 = body('DN13');
  const dn18 = body('DN18');
  assert(dn13.includes('graphOf(after) === graphOf(before)') && dn18.includes('longer than any the store holds'),
    'the guard found DN13\'s and DN18\'s bodies: each holds a line of its own');

  // Each test's file is its own run's, and each passes it, with the run's name, to assertNoStrayStores.
  assert(/const \{[^}]*\bfile\b[^}]*\} = await mainRun\(\);/.test(dn13), 'DN13 takes file from await mainRun(), MAIN\'s run (Amendment 1.5)');
  assert(dn18.includes("const file = await copyOf('describe-node-longref-');"), 'DN18 takes file from its own copyOf(\'describe-node-longref-\'), the long-ref run (Amendment 1.5)');
  const call = (b) => (b.match(/await assertNoStrayStores\(file, ([^)\n]*)\);/) || [])[1];
  assert(call(dn13) && /MAIN/.test(call(dn13)), `DN13 awaits assertNoStrayStores(file, <MAIN's run>) (Amendment 1.1); got ${show(call(dn13) || null)}`);
  assert(call(dn18) && /long-ref/.test(call(dn18)), `DN18 awaits assertNoStrayStores(file, <the long-ref run>) (Amendment 1.1); got ${show(call(dn18) || null)}`);
  for (const [id, b] of [['DN13', dn13], ['DN18', dn18]]) {
    assert(!/strayStores\(/.test(b.replace(/assertNoStrayStores\(/g, '')), `${id} checks stores only through assertNoStrayStores, so its message names whose run opened one`);
  }
  // DN18 makes its own run, so its check must come after it: before it, there's nothing yet to find. DN13's file comes
  // from await mainRun(), whose run has finished by then (Amendment 3.1).
  const lastRun = dn18.lastIndexOf('runOn(file');
  assert(lastRun >= 0 && dn18.indexOf('await assertNoStrayStores(file') > lastRun,
    'DN18 checks for stray stores after its own run, runOn(file, …), not before it (Amendment 3.1)');

  // What assertNoStrayStores does is SC4's; here, only that the suite defines it.
  assert(src.includes('async function assertNoStrayStores(file, who)'), 'describe-node\'s suite defines async function assertNoStrayStores(file, who) (Amendment 1.1)');

  const home = src.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /homedir|process\.env\.HOME\b/.test(l));
  assert(home.length === 0, `describe-node's suite reads nothing from its own process's home folder; line(s) ${home.map(([n]) => n).join(', ')} still do`);
});

// ── Decision 2, Amendments 1.1, 2.2 and 3.2, SC4: what assertNoStrayStores does ──
test('SC4 [AC1, AC2, Decision 2, Amendments 1.1, 2.2 and 3.2]: assertNoStrayStores, taken from describe-node\'s suite and run over made folders, resolves when each holds only its own store, and otherwise rejects, the seed\'s folder first, naming whose run opened the store and the store', async () => {
  // The function's own source, built with the names it uses from the suite: S, assert, path, fs, and a stand-in seed()
  // that answers the made seed folder's file, as the suite's answers its seed's. A name it uses that SC4 doesn't hand
  // it fails SC4 with a message saying so, rather than as though the function were wrong.
  const src = fs.readFileSync(SUITE, 'utf8');
  const start = src.indexOf('async function assertNoStrayStores(file, who)');
  assert(start >= 0, 'describe-node\'s suite defines async function assertNoStrayStores(file, who) (Amendment 1.1)');
  const end = src.indexOf('\n}\n', start);
  assert(end > start, 'the guard found where assertNoStrayStores ends: a line holding only }');
  let seedFile = null;
  const seed = () => Promise.resolve({ file: seedFile });
  // The suite's names the function is handed (Amendment 3.2). If it uses another, add it here.
  const HANDED = { S, assert, path, fs, seed };
  const built = new Function(...Object.keys(HANDED), `${src.slice(start, end + 2)}\nreturn assertNoStrayStores;`)(...Object.values(HANDED));
  const check = async (...args) => {
    try { return await built(...args); } catch (e) {
      // Only a name it doesn't have; a ReferenceError of another kind, such as a const read before its line, is the
      // function's own and fails SC4 as it stands.
      if (e instanceof ReferenceError && / is not defined$/.test(e.message)) {
        throw Object.assign(new Error(`assertNoStrayStores used a name SC4 doesn't hand it (${e.message}). SC4 hands it only ${Object.keys(HANDED).join(', ')}: if describe-node's suite defines that name, add it to SC4's HANDED (Amendment 3.2)`), { sc4: true });
      }
      throw e;
    }
  };

  const WHO = 'the guard\'s own run';
  /** A seed folder and a run folder, each holding only its own store and a graph file; the run's file is returned. */
  const folders = () => {
    const seedDir = tmp('store-check-seed-');
    const runDir = tmp('store-check-run-');
    for (const d of [seedDir, runDir]) { fakeStore(d, 'lmdb'); fs.writeFileSync(path.join(d, 'graph.json'), '{}'); }
    seedFile = path.join(seedDir, 'graph.json');
    return { seedDir, runDir, file: path.join(runDir, 'graph.json') };
  };
  /** null when it resolves, else the message it rejected with; SC4's own error about a name it doesn't hand fails SC4. */
  const outcome = async (file) => { try { await check(file, WHO); return null; } catch (e) { if (e && e.sc4) throw e; return String(e && e.message); } };

  let f = folders();
  let m = await outcome(f.file);
  assert(m === null, `with only the stores each folder was given, it resolves; it rejected: ${show(m)}`);

  f = folders();
  fakeStore(f.runDir, '.tapestry/lmdb');
  m = await outcome(f.file);
  assert(m !== null, 'a store only in the run\'s folder: it rejects; it resolved, so the run\'s folder went unchecked');
  assert(m.startsWith(`${WHO} opened a store`) && m.includes(path.join(f.runDir, 'lmdb')) && m.includes('.tapestry/lmdb'),
    `a store only in the run's folder: the message starts with the run's name, ${show(WHO)}, and names the run's own store and the stray one; got ${show(m)}`);

  f = folders();
  fakeStore(f.seedDir, '.tapestry/lmdb');
  m = await outcome(f.file);
  assert(m !== null, 'a store only in the seed\'s folder: it rejects; it resolved, so the seed\'s folder went unchecked');
  assert(m.startsWith('the seed\'s runs opened a store') && m.includes(path.join(f.seedDir, 'lmdb')) && m.includes('.tapestry/lmdb') && !m.includes(WHO),
    `a store only in the seed's folder: the message names the seed's runs, not the run, and the seed's own store and the stray one; got ${show(m)}`);

  f = folders();
  fakePair(f.runDir, '.tapestry/pair.db');
  m = await outcome(f.file);
  assert(m !== null && m.startsWith(`${WHO} opened a store`) && m.includes('.tapestry/pair.db'),
    `a file-pair store only in the run's folder: it rejects, naming the run and .tapestry/pair.db; got ${show(m)}`);

  f = folders();
  fakeStore(f.seedDir, 'seed-stray');
  fakeStore(f.runDir, 'run-stray');
  m = await outcome(f.file);
  assert(m !== null && m.startsWith('the seed\'s runs opened a store') && m.includes('seed-stray'),
    `a store in each: it rejects, naming the seed's runs and their store, since the seed's folder is checked first; got ${show(m)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
