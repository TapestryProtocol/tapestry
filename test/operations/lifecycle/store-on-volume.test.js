'use strict';
/**
 * The Tapestry LMDB on the data volume, and in lifecycle backup and restore — story tapestry-lmdb-protocol #5, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md
 *   ADR:   engineering-team/decisions/tapestry-lmdb-protocol/0003-the-lmdb-on-the-data-volume-and-in-the-backup.md
 *   Plan:  engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.test-plan.md
 *
 * Stack-free. The store's own tests run src/lib/tapestry-store.js in child processes with a temporary
 * BRAINSTORM_BASE_DIR and HOME, so a "new container" is a new process with a new HOME. The lifecycle tests use the
 * temporary instance of test/helpers/lifecycleFakes.js, whose store is TAPESTRY_LMDB_PATH=<instance>/lmdb, a real LMDB.
 *
 *   V1  with no TAPESTRY_LMDB_PATH, the store is <BRAINSTORM_BASE_DIR>/tapestry-lmdb, and a new HOME still reads it (AC1)
 *   V2  storePath(): TAPESTRY_LMDB_PATH, else <BRAINSTORM_BASE_DIR>/tapestry-lmdb, else /var/lib/brainstorm/tapestry-lmdb (AC1)
 *   V3  every way of running an instance mounts a volume at /var/lib/brainstorm, and none sets TAPESTRY_LMDB_PATH (AC1)
 *   M1  the store takes in the legacy $HOME/.tapestry/lmdb at its first open, and renames the legacy folder aside (AC2)
 *   M2  the move never puts over an entry the new store already holds (AC2)
 *   M3  a later open moves nothing again and changes nothing (AC2)
 *   M4  with no legacy store, or an empty legacy folder, the store opens and nothing is renamed (AC2)
 *   M5  with TAPESTRY_LMDB_PATH set, the store is there, and the legacy store is left alone (AC1, AC2)
 *   M6  a legacy store that can't be read is left where it is, and the store opens anyway (AC2; ADR Decision 2)
 *   M7  a process that finds the legacy folder already moved by another logs no error (review round 1, N1)
 *   M8  a folder the operator named keeps its own mode; only a folder the store makes is 0700 (review round 1, N2)
 *   M9  a legacy path that is a symlink to the store itself is no legacy store (review round 1, N3)
 *   K1  a backup carries the whole store as tapestry-lmdb/data.mdb, named in its manifest, and says how many entries (AC3)
 *   K2  the store is copied while the graph is offline: after neo4j stops, before it starts again (AC3)
 *   K3  an instance whose store was never opened backs up an empty one: zero entries (AC3)
 *   K4  list-backups gives storeEntries for a backup that holds the store, and null for one from before (AC3)
 *   R1  a restore puts the backup's store in place of the live one, exactly, and drops the out-of-step warning (AC4)
 *   R2  the safety backup carries the store as it was before the restore (AC4)
 *   R3  a backup from before this change leaves the store as it is, and says it held none (AC4)
 *   R4  a store member that isn't an LMDB is refused damaged-backup before anything stops (AC4; review round 1, N4)
 *   R5  a store member that isn't the file its manifest recorded is refused damaged-backup before anything stops (AC4)
 *   R6  a restore leaves nothing behind: no scratch folder, nothing added to the backup's own folder (ADR Decision 4)
 *   R7  a replace that fails inside its transaction leaves every live entry as it was (review round 1, N5)
 *   R8  a dead restore's scratch folder is removed by the next operation's recovery (review round 1, N5)
 *   U1  download sends the store's member just before neo4j.dump, byte for byte (AC4)
 *   U2  upload keeps a backup that carries the store, and refuses one whose manifest and members disagree about it (AC4)
 *   U3  optional members sit by their anchors: the owner's key after master-key, the store before the dump (review round 1, N5)
 *   U4  upload refuses a store member that isn't an LMDB (review round 1, N4)
 *   D1  the docs: BIBLE §29/§30, OPERATIONS.md §16, ADR 0001's pointer and the epic file say what is true (AC5)
 *   D2  the offload routes' answer and API reference, OPERATIONS §16's recovery note, the epic's tense (review round 1, B1, N7, N8)
 *
 * EXPECTED NOW (pre-implementation): V3, M5, R4 and R5 PASS — what must not change (R4 and R5 because today's manifest
 * check refuses any backup naming the store); every other test FAILS. M6 fails by the child crashing: today the
 * store opens the legacy path itself.
 * EXPECTED AT REVIEW ROUND 1's FIXES (tests first): M7, M8, M9, R4, U4 and D2 FAIL; R7, R8 and U3 PASS — they pin
 * behaviour the code already has (the review found it correct by reading).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const F = require('../../helpers/lifecycleFakes');

const { suite, assert, show, OWNER, ADMIN } = F;
const S = suite('lifecycle: the Tapestry LMDB on the data volume and in the backup');
const test = S.test;
const ROOT = F.ROOT;
const NL = String.fromCharCode(10);
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const BACKUP = '/api/tapestry/lifecycle/backup';
const RESTORE = '/api/tapestry/lifecycle/restore';
const LIST = '/api/tapestry/lifecycle/list-backups';
const DOWNLOAD = '/api/tapestry/lifecycle/download-backup';
const UPLOAD = '/api/tapestry/lifecycle/upload-backup';
const DECLS = ['backup', 'restore', 'list-backups', 'download-backup', 'upload-backup']
  .map((n) => [path.join(ROOT, `src/operations/catalog/lifecycle/${n}.js`), 'ADR graph-operations-foundation/0002 Decision 1']);
const MEMBER = F.STORE_MEMBER;
const OLD = { tx: 12, keys: ['k-old-1', 'k-old-2'], nodesWithoutKey: 1, relationships: 2, offloaded: 0 };
const TAR = 'application/x-tar';
const LIVE = [['k-live-a', { updatedAt: 1, data: { word: 'live a' } }], ['k-live-c', { updatedAt: 3, data: { word: 'live c' } }]];
const SAVED = [['k-live-a', { updatedAt: 9, data: { word: 'saved a' } }], ['k-saved-b', { updatedAt: 9, data: { word: 'saved b', long: 'x'.repeat(3000) } }]];

const backupPost = (id, caller) => ({ id, method: 'POST', url: BACKUP, caller, body: {} });
const restorePost = (id, caller, backup) => ({ id, method: 'POST', url: RESTORE, caller, body: { backup } });
const manifestOf = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
const asObject = (entries) => Object.fromEntries(entries.map(([k, v]) => [k, v]));
const liveStore = (inst) => path.join(inst.dir, 'lmdb');

// ── The store in a child process ───────────────────────────────────────────────────────────────────────────────────

/** A temporary place for one store test: a data folder (BRAINSTORM_BASE_DIR) and a HOME. */
function place(name) {
  const dir = fs.mkdtempSync(path.join(S.base(), `${name}-`));
  const base = path.join(dir, 'data');
  const home = path.join(dir, 'home');
  fs.mkdirSync(base, { recursive: true });
  fs.mkdirSync(home, { recursive: true });
  return { dir, base, home, store: path.join(base, 'tapestry-lmdb'), legacy: path.join(home, '.tapestry', 'lmdb') };
}
/** The environment of a child that opens the store: the given vars, and no TAPESTRY_LMDB_PATH unless given. */
function storeEnv(vars) {
  const env = { ...process.env };
  for (const k of ['TAPESTRY_LMDB_PATH', 'BRAINSTORM_BASE_DIR', 'HOME']) delete env[k];
  for (const [k, v] of Object.entries(vars)) if (v !== undefined) env[k] = v;
  return env;
}
/**
 * Run `body` (an async function's body over `s`, the store module) in a child with `vars`; resolve what it printed
 * as JSON on its last line, with its exit status and stderr.
 */
function inChild(vars, body) {
  if (!fs.existsSync(STORE)) throw new Error('src/lib/tapestry-store.js does not exist');
  const script = [
    `'use strict';`,
    `for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};`,
    `const s = require(${show(STORE)});`,
    `(async () => { ${body} })().then((out) => { try { s.close(); } catch {} process.stdout.write(JSON.stringify(out === undefined ? null : out) + '\\n'); },`,
    `  (e) => { process.stdout.write(JSON.stringify({ threw: e.message }) + '\\n'); process.exitCode = 3; });`,
  ].join(NL);
  const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, env: storeEnv(vars), encoding: 'utf8', timeout: 60000 });
  const last = String(r.stdout || '').trim().split(NL).pop();
  let out;
  try { out = JSON.parse(last); } catch { out = { unparsed: String(r.stdout).slice(-300) }; }
  return { out, status: r.status, stderr: String(r.stderr || '') };
}
const movedFolders = (p) => (fs.existsSync(path.dirname(p.legacy)) ? fs.readdirSync(path.dirname(p.legacy)).filter((n) => /^lmdb\.moved-/.test(n)) : []);

test('V1: with no TAPESTRY_LMDB_PATH, the store is <BRAINSTORM_BASE_DIR>/tapestry-lmdb, made mode 0700, and a process with a new HOME — a recreated container — still reads its entries (AC1)', () => {
  const p = place('v1');
  const w = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `await s.put('k-v1', { data: { word: 'kept' } }); return s.stats().path;`);
  assert(w.status === 0, `the write ran; got ${show(w.out)} ${w.stderr.slice(-300)}`);
  assert(w.out === p.store, `stats().path is <BRAINSTORM_BASE_DIR>/tapestry-lmdb (${p.store}); got ${show(w.out)}`);
  assert(fs.existsSync(path.join(p.store, 'data.mdb')), `the store's data.mdb is in ${p.store}`);
  assert((fs.statSync(p.store).mode & 0o777) === 0o700, `the store's folder is mode 0700; got ${(fs.statSync(p.store).mode & 0o777).toString(8)}`);
  assert(!fs.existsSync(path.join(p.home, '.tapestry')), `nothing is written under HOME (${p.home}/.tapestry)`);
  const newHome = path.join(p.dir, 'home-of-a-new-container');
  fs.mkdirSync(newHome);
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: newHome }, `return s.get('k-v1');`);
  assert(r.out && r.out.data && r.out.data.data && r.out.data.data.word === 'kept', `a new process with a new HOME reads the entry back; got ${show(r.out)}`);
});

test('V2: storePath() is TAPESTRY_LMDB_PATH when set, else <BRAINSTORM_BASE_DIR>/tapestry-lmdb, else /var/lib/brainstorm/tapestry-lmdb — read when called, and opening nothing (AC1)', () => {
  const p = place('v2');
  const body = `return { path: typeof s.storePath === 'function' ? s.storePath() : 'no storePath()', opened: require('fs').existsSync(${show(path.join(p.base, 'tapestry-lmdb'))}) };`;
  const none = inChild({ HOME: p.home }, body);
  assert(none.out && none.out.path === '/var/lib/brainstorm/tapestry-lmdb', `with neither variable, /var/lib/brainstorm/tapestry-lmdb; got ${show(none.out)}`);
  const base = inChild({ HOME: p.home, BRAINSTORM_BASE_DIR: p.base }, body);
  assert(base.out && base.out.path === path.join(p.base, 'tapestry-lmdb') && base.out.opened === false, `with BRAINSTORM_BASE_DIR, <it>/tapestry-lmdb, and nothing opened; got ${show(base.out)}`);
  const own = inChild({ HOME: p.home, BRAINSTORM_BASE_DIR: p.base, TAPESTRY_LMDB_PATH: path.join(p.dir, 'own') }, body);
  assert(own.out && own.out.path === path.join(p.dir, 'own'), `TAPESTRY_LMDB_PATH wins; got ${show(own.out)}`);
  const late = inChild({ HOME: p.home }, `process.env.TAPESTRY_LMDB_PATH = ${show(path.join(p.dir, 'late'))}; return s.storePath();`);
  assert(late.out === path.join(p.dir, 'late'), `the path is read when storePath() is called, not when the module loads; got ${show(late.out)}`);
});

test('V3: the repo\'s compose file, its dev compose file and the hosted brains\' template each mount a volume at /var/lib/brainstorm, and nothing in the image sets TAPESTRY_LMDB_PATH, so the default store is on the data volume (AC1)', () => {
  for (const f of ['docker-compose.yml', 'docker-compose.dev.yml', 'deploy/templates/brain.compose.yml']) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert(/^\s*-\s*[\w.-]+:\/var\/lib\/brainstorm\s*$/m.test(text), `${f} mounts a named volume at /var/lib/brainstorm`);
  }
  for (const f of ['docker-compose.yml', 'docker-compose.dev.yml', 'deploy/templates/brain.compose.yml', 'Dockerfile', 'docker/supervisord.conf', 'docker/entrypoint.sh']) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert(!text.includes('TAPESTRY_LMDB_PATH'), `${f} doesn't set TAPESTRY_LMDB_PATH, so every instance takes the default`);
  }
});

test('M1: at its first open, the store takes in every entry of the legacy $HOME/.tapestry/lmdb, then renames the legacy folder to lmdb.moved-<time> beside it, deleting nothing (AC2)', () => {
  const p = place('m1');
  F.writeStore(p.legacy, LIVE);
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `return s.get('k-live-a');`);
  assert(r.status === 0 && r.out && r.out.data && r.out.data.word === 'live a', `the first read finds the legacy entry in the store; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(show(F.readStore(p.store)) === show(asObject(LIVE)), `the store holds every legacy entry, with its content; got ${show(F.readStore(p.store))}`);
  assert(!fs.existsSync(p.legacy), `the legacy folder is no longer at ${p.legacy}`);
  const moved = movedFolders(p);
  assert(moved.length === 1 && /^lmdb\.moved-[0-9]{8}T[0-9]{6}Z/.test(moved[0]), `one folder lmdb.moved-<UTC time> beside it; got ${show(moved)}`);
  assert(show(F.readStore(path.join(path.dirname(p.legacy), moved[0]))) === show(asObject(LIVE)), 'the renamed folder still holds every legacy entry: nothing is deleted');
});

test('M2: the move never puts over an entry the new store already holds; it adds only the keys the new store lacks (AC2)', () => {
  const p = place('m2');
  const newer = { updatedAt: 99, data: { word: 'already in the new store' } };
  F.writeStore(p.store, [['k-live-a', newer]]);
  F.writeStore(p.legacy, LIVE);
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `return [s.get('k-live-a'), s.get('k-live-c')];`);
  assert(r.status === 0, `the store opened; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  const got = F.readStore(p.store);
  assert(show(got['k-live-a']) === show(newer), `the new store's own k-live-a stays as it was; got ${show(got['k-live-a'])}`);
  assert(show(got['k-live-c']) === show(LIVE[1][1]), `the key it lacked, k-live-c, is moved in; got ${show(got['k-live-c'])}`);
  assert(Object.keys(got).length === 2, `nothing else; got ${show(Object.keys(got))}`);
});

test('M3: a later open moves nothing again and changes nothing: the same entries, one renamed folder, its bytes untouched (AC2)', () => {
  const p = place('m3');
  F.writeStore(p.legacy, LIVE);
  const first = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `return s.get('k-live-a');`);
  assert(first.status === 0, `the first open ran; got ${show(first.out)} ${first.stderr.slice(-300)}`);
  const moved = movedFolders(p);
  assert(moved.length === 1, `the first open renamed the legacy folder; got ${show(moved)}`);
  const movedData = path.join(path.dirname(p.legacy), moved[0], 'data.mdb');
  const bytes = fs.readFileSync(movedData);
  const entries = show(F.readStore(p.store));
  const again = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `return s.get('k-live-c');`);
  assert(again.status === 0 && again.out && again.out.data, `the second open reads as before; got ${show(again.out)}`);
  assert(show(F.readStore(p.store)) === entries, 'the store holds the same entries');
  assert(show(movedFolders(p)) === show(moved), `still one renamed folder; got ${show(movedFolders(p))}`);
  assert(fs.readFileSync(movedData).equals(bytes), 'the renamed folder\'s data.mdb is untouched');
  assert(!fs.existsSync(p.legacy), 'no legacy folder came back');
});

test('M4: with no legacy store — no folder, or a folder with no data.mdb — the store opens and works, and nothing is renamed (AC2)', () => {
  const p = place('m4');
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `await s.put('k-m4', { n: 1 }); return s.get('k-m4');`);
  assert(r.status === 0 && r.out && r.out.data && r.out.data.n === 1, `with no legacy folder, the store opens and works; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(!fs.existsSync(path.join(p.home, '.tapestry')), 'no legacy folder is made');
  const q = place('m4-empty');
  fs.mkdirSync(q.legacy, { recursive: true });
  const r2 = inChild({ BRAINSTORM_BASE_DIR: q.base, HOME: q.home }, `await s.put('k-m4', { n: 2 }); return s.get('k-m4');`);
  assert(r2.status === 0 && r2.out && r2.out.data && r2.out.data.n === 2, `with an empty legacy folder, the store opens and works; got ${show(r2.out)}`);
  assert(fs.existsSync(q.legacy) && movedFolders(q).length === 0, 'an empty legacy folder is left where it is, not renamed');
});

test('M5: with TAPESTRY_LMDB_PATH set, the store is there and nowhere else, and the legacy store is left exactly as it was (AC1, AC2)', () => {
  const p = place('m5');
  F.writeStore(p.legacy, LIVE);
  const bytes = fs.readFileSync(path.join(p.legacy, 'data.mdb'));
  const own = path.join(p.dir, 'own-store');
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home, TAPESTRY_LMDB_PATH: own }, `await s.put('k-m5', { n: 5 }); return [s.get('k-m5'), s.get('k-live-a')];`);
  assert(r.status === 0 && r.out && r.out[0] && r.out[0].data && r.out[0].data.n === 5, `the store at TAPESTRY_LMDB_PATH works; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(fs.existsSync(path.join(own, 'data.mdb')) && !fs.existsSync(p.store), `the store is at ${own}, not at <BRAINSTORM_BASE_DIR>/tapestry-lmdb`);
  assert(r.out[1] === null || r.out[1] === undefined, `nothing is moved into a store the operator placed; got ${show(r.out[1])}`);
  assert(fs.existsSync(p.legacy) && fs.readFileSync(path.join(p.legacy, 'data.mdb')).equals(bytes) && movedFolders(p).length === 0, 'the legacy store is left where it is, byte for byte');
});

test('M6: a legacy store that can\'t be read is left where it is, byte for byte, and the store opens and works anyway (AC2; ADR 0003 Decision 2)', () => {
  const p = place('m6');
  fs.mkdirSync(p.legacy, { recursive: true });
  const junk = Buffer.from('this is not an LMDB environment'.repeat(400));
  fs.writeFileSync(path.join(p.legacy, 'data.mdb'), junk);
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `await s.put('k-m6', { n: 6 }); return s.get('k-m6');`);
  assert(r.status === 0 && r.out && r.out.data && r.out.data.n === 6, `the store opens and works; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(fs.existsSync(path.join(p.legacy, 'data.mdb')) && fs.readFileSync(path.join(p.legacy, 'data.mdb')).equals(junk), 'the legacy data.mdb is left where it is, byte for byte');
  assert(movedFolders(p).length === 0, `nothing is renamed; got ${show(movedFolders(p))}`);
});

// ── Backup ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function withStore() {
  return S.setup('with-store', {
    mustExist: DECLS,
    before: async (inst) => { F.writeStore(liveStore(inst), SAVED); },
    scenario: () => ({ requests: [backupPost('owner', 'owner'), { id: 'list', method: 'GET', url: LIST, caller: 'owner' }] }),
  });
}

test('M7: a process that finds the legacy folder already moved by another, as it renames it, logs no error: the move was done (review round 1, N1)', () => {
  const p = place('m7');
  F.writeStore(p.legacy, LIVE);
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `
    const fs = require('fs');
    const path = require('path');
    const errors = [];
    console.error = (...a) => errors.push(a.join(' '));
    const legacy = path.join(process.env.HOME, '.tapestry', 'lmdb');
    const real = fs.renameSync;
    fs.renameSync = (from, to) => {
      if (path.resolve(String(from)) === path.resolve(legacy) && fs.existsSync(legacy)) real(legacy, legacy + '.moved-by-another-process');
      return real(from, to);
    };
    const got = s.get('k-live-a');
    fs.renameSync = real;
    return { errors, got };`);
  assert(r.status === 0 && r.out && r.out.got, `the store opens and holds the moved entries; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(show(r.out.errors) === show([]), `no error is logged; got ${show(r.out.errors)}`);
});

test('M8: a folder the operator named with TAPESTRY_LMDB_PATH keeps its own mode; only a folder the store makes is made 0700 (review round 1, N2)', () => {
  const p = place('m8');
  const own = path.join(p.dir, 'operator-store');
  fs.mkdirSync(own);
  fs.chmodSync(own, 0o750);
  const r = inChild({ TAPESTRY_LMDB_PATH: own, HOME: p.home }, `await s.put('k-m8', { n: 8 }); return s.stats().path;`);
  assert(r.status === 0 && r.out === own, `the store opens at ${own}; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert((fs.statSync(own).mode & 0o777) === 0o750, `the folder keeps mode 0750; got ${(fs.statSync(own).mode & 0o777).toString(8)}`);
});

test('M9: a legacy path that is a symlink to the store itself is no legacy store: nothing is moved or renamed (review round 1, N3)', () => {
  const p = place('m9');
  F.writeStore(p.store, LIVE);
  fs.mkdirSync(path.dirname(p.legacy), { recursive: true });
  fs.symlinkSync(p.store, p.legacy);
  const r = inChild({ BRAINSTORM_BASE_DIR: p.base, HOME: p.home }, `await s.put('k-m9', { n: 9 }); return [s.get('k-m9'), s.get('k-live-a')];`);
  assert(r.status === 0 && r.out && r.out[0] && r.out[1], `the store opens and works; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(fs.lstatSync(p.legacy).isSymbolicLink(), 'the symlink is where it was');
  assert(show(movedFolders(p)) === show([]), `nothing is renamed; got ${show(movedFolders(p))}`);
});

test('K1: a backup carries the whole store as tapestry-lmdb/data.mdb, every entry with its content, named in its manifest with its size, sha256 and entry count, and its answer says how many (AC3)', async () => {
  const { inst, run } = await withStore();
  const d = S.okData(run, 'owner');
  const folder = path.join(inst.backupsDir, String(d.backup && d.backup.id));
  assert(fs.existsSync(path.join(folder, MEMBER)), `the backup holds ${MEMBER}; it holds ${show(fs.existsSync(folder) ? Object.keys(F.folderFiles(folder)).sort() : 'no folder')}`);
  assert(show(F.readStore(path.join(folder, 'tapestry-lmdb'))) === show(asObject(SAVED)), `the member is the store: every entry, with its content; got ${show(F.readStore(path.join(folder, 'tapestry-lmdb')))}`);
  assert(show(fs.readdirSync(path.join(folder, 'tapestry-lmdb'))) === show(['data.mdb']), `the member's folder holds data.mdb alone, no lock.mdb; got ${show(fs.readdirSync(path.join(folder, 'tapestry-lmdb')))}`);
  const bytes = fs.readFileSync(path.join(folder, MEMBER));
  const m = manifestOf(folder);
  assert(m.files && m.files[MEMBER] && m.files[MEMBER].size === bytes.length && m.files[MEMBER].sha256 === F.sha256(bytes), `manifest.files names ${MEMBER} with its size and sha256; got ${show(m.files && m.files[MEMBER])}`);
  assert(m.store && m.store.entries === SAVED.length, `manifest.store.entries is ${SAVED.length}; got ${show(m.store)}`);
  assert(m.version === 1, `the format stays version 1; got ${show(m.version)}`);
  assert(d.holds && d.holds.storeEntries === SAVED.length, `the answer's holds.storeEntries is ${SAVED.length}; got ${show(d.holds)}`);
  assert(show(Object.keys(F.folderFiles(folder)).sort()) === show([...F.TAKEN_ORDER].sort()), `the backup holds exactly ${show([...F.TAKEN_ORDER].sort())}; got ${show(Object.keys(F.folderFiles(folder)).sort())}`);
  assert(show(F.readStore(liveStore(inst))) === show(asObject(SAVED)), 'the live store is as it was');
});

test('K2: the store is copied while the graph is offline — after neo4j stops and before it starts again — so the graph and the store are as of one moment (AC3)', async () => {
  const { inst, run } = await withStore();
  const d = S.okData(run, 'owner');
  const member = path.join(inst.backupsDir, String(d.backup.id), MEMBER);
  assert(fs.existsSync(member), `the backup holds ${MEMBER}`);
  const sup = F.calls(inst.state, 'supervisor').filter((e) => e.programs.includes('neo4j'));
  const stop = sup.find((e) => e.action === 'stop');
  const start = sup.find((e) => e.action === 'start' && stop && e.at >= stop.at);
  assert(stop && start, `the backup stopped and started neo4j; got ${show(sup)}`);
  const written = fs.statSync(member).mtimeMs;
  assert(written >= stop.at - 5 && written <= start.at + 5, `the member was written between neo4j's stop (${stop.at}) and its start (${start.at}); it was written at ${written}`);
});

test('K3: an instance whose store was never opened backs up an empty store: the member is there, and it holds zero entries (AC3)', async () => {
  const { inst, run } = await S.setup('never-opened', { mustExist: DECLS, scenario: () => ({ requests: [backupPost('owner', 'owner')] }) });
  const d = S.okData(run, 'owner');
  const folder = path.join(inst.backupsDir, String(d.backup.id));
  assert(fs.existsSync(path.join(folder, MEMBER)), `the backup holds ${MEMBER}, empty`);
  assert(show(F.readStore(path.join(folder, 'tapestry-lmdb'))) === show({}), `it holds no entries; got ${show(F.readStore(path.join(folder, 'tapestry-lmdb')))}`);
  assert(manifestOf(folder).store && manifestOf(folder).store.entries === 0 && d.holds && d.holds.storeEntries === 0, `manifest.store.entries and holds.storeEntries are 0; got ${show(manifestOf(folder).store)} ${show(d.holds)}`);
});

test('K4: list-backups gives each backup\'s storeEntries: the count for one that holds the store, null for one taken before backups carried it (AC3)', async () => {
  const { run, extra } = await S.setup('list-store', {
    mustExist: DECLS,
    before: async (inst) => ({
      old: F.writeBackup(inst.backupsDir, { identityDir: inst.keysDir, assistantPubkey: inst.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], takenAt: new Date(Date.UTC(2026, 10, 1)).toISOString() }),
      carrying: F.writeBackup(inst.backupsDir, { identityDir: inst.keysDir, assistantPubkey: inst.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], store: SAVED, takenAt: new Date(Date.UTC(2026, 10, 2)).toISOString() }),
    }),
    scenario: () => ({ requests: [{ id: 'list', method: 'GET', url: LIST, caller: 'owner' }] }),
  });
  const d = S.okData(run, 'list');
  const by = Object.fromEntries((d.backups || []).map((b) => [b.id, b]));
  const carrying = by[extra.carrying.id];
  const old = by[extra.old.id];
  assert(carrying && carrying.holds && carrying.holds.storeEntries === SAVED.length, `a backup that holds the store: storeEntries ${SAVED.length}; got ${show(carrying && carrying.holds)}`);
  assert(old && old.holds && old.holds.storeEntries === null, `a backup from before: storeEntries null; got ${show(old && old.holds)}`);
});

// ── Restore ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** An instance whose live store holds LIVE, with backups of its own written beside it. */
function restoring(name, backupOpts, requestFor = (e) => e.b.id) {
  return S.setup(name, {
    mustExist: DECLS,
    before: async (inst) => {
      F.writeStore(liveStore(inst), LIVE);
      const b = F.writeBackup(inst.backupsDir, { identityDir: inst.keysDir, assistantPubkey: inst.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], graph: OLD, ...backupOpts });
      return { b, files: F.folderFiles(b.folder), graphBefore: F.readState(inst.state).graph };
    },
    scenario: (inst, e) => ({ pauseMs: 400, requests: [restorePost('r', 'owner', requestFor(e))] }),
  });
}

test('R1: restoring a backup that holds the store puts its entries in place of the live store\'s, exactly — an entry made since is gone — and the answer says so, with no out-of-step warning (AC4)', async () => {
  const { inst, run } = await restoring('restore-store', { store: SAVED });
  const d = S.okData(run, 'r');
  assert(show(F.readStore(liveStore(inst))) === show(asObject(SAVED)), `the store holds exactly the backup's entries (k-live-c, made since, is gone); got ${show(F.readStore(liveStore(inst)))}`);
  assert(d.store && d.store.restored === true && d.store.entries === SAVED.length, `the answer's store is { restored: true, entries: ${SAVED.length} }; got ${show(d.store)}`);
  assert(!(d.warnings || []).some((w) => /out of step/i.test(w)), `no warning that the cache may be out of step; got ${show(d.warnings)}`);
});

test('R2: the safety backup carries the store as it was before the restore, named in its manifest (AC4)', async () => {
  const { inst, run } = await restoring('restore-store', { store: SAVED });
  const d = S.okData(run, 'r');
  const safety = path.join(inst.backupsDir, String(d.safetyBackup));
  assert(fs.existsSync(path.join(safety, MEMBER)), `the safety backup ${d.safetyBackup} holds ${MEMBER}`);
  assert(show(F.readStore(path.join(safety, 'tapestry-lmdb'))) === show(asObject(LIVE)), `it holds the live store as it was; got ${show(F.readStore(path.join(safety, 'tapestry-lmdb')))}`);
  assert(manifestOf(safety).store && manifestOf(safety).store.entries === LIVE.length, `its manifest.store.entries is ${LIVE.length}; got ${show(manifestOf(safety).store)}`);
});

test('R3: restoring a backup taken before backups carried the store leaves the store as it is, keeps the out-of-step warning, and says the backup held no store (AC4)', async () => {
  const { inst, run } = await restoring('restore-old', {});
  const d = S.okData(run, 'r');
  assert(show(F.readStore(liveStore(inst))) === show(asObject(LIVE)), `the store is as it was; got ${show(F.readStore(liveStore(inst)))}`);
  assert(d.store && d.store.restored === false && d.store.entries === null, `the answer's store is { restored: false, entries: null }; got ${show(d.store)}`);
  assert((d.warnings || []).some((w) => /out of step/i.test(w)), `the out-of-step warning stays; got ${show(d.warnings)}`);
  assert((d.warnings || []).some((w) => /holds no store/i.test(w)), `a warning says the backup holds no store; got ${show(d.warnings)}`);
});

test('R4: a backup whose store member is the file its manifest recorded but not an LMDB is refused 422 damaged-backup before anything stops, and the graph and the store are as they were (AC4; review round 1, N4)', async () => {
  const junk = Buffer.from('not an LMDB environment'.repeat(500));
  const { inst, run, extra } = await restoring('restore-junk', { storeBytes: junk, storeEntries: 2 });
  const r = F.pick(run, 'r');
  assert(r.status === 422 && r.body && r.body.code === 'damaged-backup' && /tapestry-lmdb|LMDB/.test(String(r.body.error)), `422 damaged-backup naming the store's member; got ${r.status} ${show(r.body).slice(0, 400)}`);
  assert(!F.trace(inst.state).includes('stop neo4j'), `nothing stopped; the trace was ${show(F.trace(inst.state))}`);
  assert(show(F.readStore(liveStore(inst))) === show(asObject(LIVE)), `the store is as it was; got ${show(F.readStore(liveStore(inst)))}`);
  const g = F.readState(inst.state).graph;
  assert(show(F.countsOf(g)) === show(F.countsOf(extra.graphBefore)) && g.tx === extra.graphBefore.tx, `the graph is as it was (transaction ${extra.graphBefore.tx}); got transaction ${g.tx}, ${show(F.countsOf(g))}`);
  assert(F.readState(inst.state).online === true, 'the graph database is running');
});

test('R5: a store member that isn\'t the file its manifest recorded is refused 422 damaged-backup, before anything stops (AC4)', async () => {
  const { inst, run } = await restoring('restore-mismatch', { store: SAVED }, (e) => {
    fs.appendFileSync(path.join(e.b.folder, MEMBER), Buffer.from('tampered'));
    return e.b.id;
  });
  const r = F.pick(run, 'r');
  assert(r.status === 422 && r.body && r.body.code === 'damaged-backup', `422 damaged-backup; got ${r.status} ${show(r.body).slice(0, 300)}`);
  assert(!F.trace(inst.state).includes('stop neo4j'), `nothing stopped; the trace was ${show(F.trace(inst.state))}`);
  assert(show(F.readStore(liveStore(inst))) === show(asObject(LIVE)), 'the store is as it was');
});

test('R6: a restore leaves nothing behind — no scratch folder in the backups folder, and nothing added to or changed in the restored backup\'s own folder (ADR 0003 Decision 4)', async () => {
  const { inst, run, extra } = await restoring('restore-store', { store: SAVED });
  S.okData(run, 'r');
  assert(show(F.leftovers(inst.backupsDir)) === show([]), `the backups folder holds only complete backups; got ${show(F.leftovers(inst.backupsDir))}`);
  const now = F.folderFiles(extra.b.folder);
  assert(show(Object.keys(now).sort()) === show(Object.keys(extra.files).sort()), `the backup's folder holds what it held; got ${show(Object.keys(now).sort())}`);
  for (const [k, v] of Object.entries(extra.files)) assert(now[k].equals(v), `${k} is unchanged`);
});

test('R7: a replace that fails inside its transaction leaves every live entry as it was: clear and put are one transaction (ADR 0003 Decision 4; review round 1, N5)', () => {
  const p = place('r7');
  const src = path.join(p.dir, 'source');
  F.writeStore(src, SAVED);
  const r = inChild({ TAPESTRY_LMDB_PATH: path.join(p.dir, 'live'), HOME: p.home }, `
    const db = s.getDb();
    for (const [k, v] of ${show(LIVE)}) await db.put(k, v);
    const real = db.putSync.bind(db);
    let n = 0;
    db.putSync = (k, v) => { if (++n === 2) throw new Error('a put that fails, as the test makes it'); return real(k, v); };
    let threw = null;
    try { s.replaceFrom(${show(src)}); } catch (e) { threw = e.message; }
    db.putSync = real;
    const out = {};
    for (const { key, value } of db.getRange()) out[key] = value;
    return { threw, out };`);
  assert(r.status === 0 && r.out && /a put that fails/.test(String(r.out.threw)), `replaceFrom throws the put's error; got ${show(r.out)} ${r.stderr.slice(-300)}`);
  assert(show(r.out.out) === show(asObject(LIVE)), `every live entry is as it was, and none of the backup's is in; got ${show(r.out && r.out.out)}`);
});

test('R8: a restore that died leaves its scratch copy, .restore-<runId>, and the next lifecycle operation removes it as it recovers the stale lock (ADR 0003 Decision 4; review round 1, N5)', async () => {
  const { inst, run, extra } = await S.setup('stale-restore-scratch', {
    mustExist: DECLS,
    before: (i) => {
      const lock = F.writeLock(i.backupsDir, { op: 'restore', pid: F.deadPid(), stage: 'online' });
      const scratch = path.join(i.backupsDir, `.restore-${lock.runId}`);
      fs.mkdirSync(scratch, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(scratch, 'data.mdb'), 'a scratch copy a dead restore left');
      return { lock, scratch };
    },
    scenario: () => ({ requests: [backupPost('after', 'owner')] }),
  });
  S.okData(run, 'after');
  assert(!fs.existsSync(extra.scratch), `the dead restore's scratch folder ${path.basename(extra.scratch)} is removed`);
  assert(show(F.leftovers(inst.backupsDir)) === show([]), `the backups folder holds only complete backups; got ${show(F.leftovers(inst.backupsDir))}`);
});

// ── Download and upload ────────────────────────────────────────────────────────────────────────────────────────────

test('U1: download sends the store\'s member just before neo4j.dump, byte for byte (AC4)', async () => {
  const { run, extra } = await S.setup('download-store', {
    mustExist: DECLS,
    before: async (inst) => ({ b: F.writeBackup(inst.backupsDir, { identityDir: inst.keysDir, assistantPubkey: inst.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], store: SAVED }) }),
    scenario: (inst, e) => ({ requests: [{ id: 'down', method: 'GET', url: `${DOWNLOAD}?backup=${e.b.id}`, caller: 'owner' }] }),
  });
  const down = F.pick(run, 'down');
  assert(down.status === 200, `the download answers 200; got ${down.status} ${show(down.body).slice(0, 300)}`);
  const t = F.tarRead(Buffer.from(down.bodyBase64 || '', 'base64'));
  assert(show(t.members.map((m) => m.name)) === show(F.TAKEN_ORDER), `the members, in order, are ${show(F.TAKEN_ORDER)}; got ${show(t.members.map((m) => m.name))}`);
  const sent = t.members.find((m) => m.name === MEMBER);
  assert(sent && Buffer.from(sent.data).equals(extra.b.files[MEMBER]), `${MEMBER} is sent byte for byte`);
});

test('U2: upload keeps a backup that carries the store, byte for byte, and says how many entries; it refuses 422 not-a-backup one whose manifest and members disagree about the store (AC4)', async () => {
  const { inst, run, extra } = await S.setup('upload-store', {
    mustExist: DECLS,
    before: async () => {
      const origin = await F.makeInstance(S.base(), { name: 'upload-store-origin', owner: OWNER, admins: [] });
      const made = path.join(origin.dir, 'made');
      let hour = 0;
      const make = (o) => F.writeBackup(made, { identityDir: origin.keysDir, assistantPubkey: origin.identity.pubkey, ownerPubkey: OWNER, admins: [], takenAt: new Date(Date.UTC(2026, 10, 3, hour++)).toISOString(), ...o });
      const good = make({ store: SAVED });
      const unnamed = make({ store: SAVED });
      const um = manifestOf(unnamed.folder);
      delete um.files[MEMBER];
      delete um.store;
      fs.writeFileSync(path.join(unnamed.folder, 'manifest.json'), JSON.stringify(um, null, 2));
      const missing = make({ store: SAVED });
      const missingMembers = F.backupMembers(missing.folder).filter((m) => m.name !== MEMBER);
      return {
        good,
        tars: { good: F.tarWrite(F.backupMembers(good.folder)), unnamed: F.tarWrite(F.backupMembers(unnamed.folder)), missing: F.tarWrite(missingMembers) },
      };
    },
    scenario: (i, e) => ({
      requests: Object.entries(e.tars).map(([k, buf]) => ({ id: `up-${k}`, method: 'POST', url: UPLOAD, caller: 'owner', contentType: TAR, rawBase64: Buffer.from(buf).toString('base64') })),
    }),
  });
  const good = F.pick(run, 'up-good');
  assert(good.status === 200 && good.body && good.body.success === true, `the upload of a backup carrying the store answers 200; got ${good.status} ${show(good.body).slice(0, 400)}`);
  const kept = path.join(inst.backupsDir, extra.good.id, MEMBER);
  assert(fs.existsSync(kept) && fs.readFileSync(kept).equals(extra.good.files[MEMBER]), `${MEMBER} is kept byte for byte`);
  assert(good.body.data && good.body.data.holds && good.body.data.holds.storeEntries === SAVED.length, `its answer's holds.storeEntries is ${SAVED.length}; got ${show(good.body.data && good.body.data.holds)}`);
  for (const k of ['unnamed', 'missing']) {
    const r = F.pick(run, `up-${k}`);
    assert(r.status === 422 && r.body && r.body.code === 'not-a-backup', `${k}: refused 422 not-a-backup; got ${r.status} ${show(r.body).slice(0, 300)}`);
  }
});

// ── The docs ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The text of one numbered section of a markdown file, from its `## <n>.` heading to the next `## `. */
function section(file, n) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const start = text.search(new RegExp(`^## ${n}\\.`, 'm'));
  if (start < 0) return '';
  const rest = text.slice(start + 3);
  const end = rest.search(/^## /m);
  return end < 0 ? rest : rest.slice(0, end);
}

test('U3: an archive places each optional member by its anchor: the owner\'s key right after identity/master-key, the store right before neo4j.dump, alone or together (ADR 0003 Decision 3; review round 1, N5)', () => {
  const st = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_store.js'));
  const OWNER_KEY = 'identity/owner-assistant.json';
  const of = (names) => st.membersOf({ files: Object.fromEntries(names.map((n) => [n, { size: 0, sha256: '0'.repeat(64) }])) });
  assert(show(of([])) === show(F.MEMBER_ORDER), `with neither, the five; got ${show(of([]))}`);
  assert(show(of([MEMBER])) === show(F.TAKEN_ORDER), `with the store, the taken order; got ${show(of([MEMBER]))}`);
  const both = ['manifest.json', 'admins.json', 'identity/tapestry-assistant.json', 'identity/master-key', OWNER_KEY, MEMBER, 'neo4j.dump'];
  assert(show(of([MEMBER, OWNER_KEY])) === show(both), `with both, ${show(both)}; got ${show(of([MEMBER, OWNER_KEY]))}`);
  assert(show(st.payloadOf({ files: { [MEMBER]: {}, [OWNER_KEY]: {} } }).slice().sort()) === show(both.filter((n) => n !== 'manifest.json').sort()), 'the payload with both is every member but the manifest');
});

test('U4: upload refuses 422 not-a-backup a backup whose store member is the file its manifest recorded but not an LMDB, and keeps nothing (review round 1, N4)', async () => {
  const { inst, run } = await S.setup('upload-junk-store', {
    mustExist: DECLS,
    before: async () => {
      const origin = await F.makeInstance(S.base(), { name: 'upload-junk-origin', owner: OWNER, admins: [] });
      const junk = F.writeBackup(path.join(origin.dir, 'made'), { identityDir: origin.keysDir, assistantPubkey: origin.identity.pubkey, ownerPubkey: OWNER, admins: [], storeBytes: Buffer.from('not an LMDB environment'.repeat(500)), storeEntries: 2 });
      return { tar: F.tarWrite(F.backupMembers(junk.folder)) };
    },
    scenario: (i, e) => ({ requests: [{ id: 'up', method: 'POST', url: UPLOAD, caller: 'owner', contentType: TAR, rawBase64: Buffer.from(e.tar).toString('base64') }] }),
  });
  const r = F.pick(run, 'up');
  assert(r.status === 422 && r.body && r.body.code === 'not-a-backup' && /tapestry-lmdb|LMDB/.test(String(r.body.error)), `422 not-a-backup naming the store's member; got ${r.status} ${show(r.body).slice(0, 300)}`);
  assert(F.backupIds(inst.backupsDir).length === 0 && show(F.leftovers(inst.backupsDir)) === show([]), 'nothing is kept');
});

test('D1: the docs say what is true — BIBLE §29 and §30, OPERATIONS.md §16, ADR 0001\'s pointer to ADR 0003, and the epic file (AC5)', () => {
  const bible = section('BIBLE.md', 29) + section('BIBLE.md', 30);
  assert(/\/var\/lib\/brainstorm\/tapestry-lmdb/.test(bible), 'BIBLE §29 or §30 says the store is at /var/lib/brainstorm/tapestry-lmdb');
  assert(/backup[^.]*(carries|holds)[^.]*(store|LMDB)|(store|LMDB)[^.]*(is|are) in[^.]*backup/i.test(bible), 'BIBLE §29 or §30 says a backup carries the store');
  assert(!/on no (Docker )?volume/i.test(bible), 'BIBLE §29 and §30 no longer say the store is on no volume');
  const ops = section('OPERATIONS.md', 16);
  assert(/tapestry-lmdb/.test(ops), 'OPERATIONS.md §16 says where the store is on the data volume');
  assert(!/does not hold[^.]*LMDB/i.test(ops), 'OPERATIONS.md §16 no longer says a backup does not hold the LMDB');
  const adr1 = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/tapestry-lmdb-protocol/0001-where-a-nodes-content-lives-and-which-copy-counts.md'), 'utf8');
  assert(/0003-the-lmdb-on-the-data-volume-and-in-the-backup/.test(adr1), 'ADR 0001 points to ADR 0003, which builds step 1');
  const epic = fs.readFileSync(path.join(ROOT, 'engineering-team/epics/tapestry-lmdb-protocol.md'), 'utf8');
  assert(/5-the-lmdb-on-the-data-volume-and-in-the-backup\.md/.test(epic), 'the epic file lists story 5');
});

test('D2: nothing served or documented still says the store is on no volume and in no backup — the offload routes\' 410 answer and their API reference — and OPERATIONS.md §16 says what to do when the store can\'t be opened (review round 1, B1, N7, N8)', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const rel of ['src/api/tapestry-key/index.js', 'src/api/openapi.yaml']) {
    const text = read(rel).replace(/\s+/g, ' ');
    assert(!/on no (Docker )?volume|in no backup/i.test(text), `${rel} no longer says the store is on no volume or in no backup`);
  }
  const ops = section('OPERATIONS.md', 16);
  assert(/(can't|cannot) be opened|won't open/i.test(ops), 'OPERATIONS.md §16 says what to do when the store can\'t be opened');
  const epic = read('engineering-team/epics/tapestry-lmdb-protocol.md');
  assert(!/the store is on no data volume/i.test(epic), 'the epic file says the store was on no data volume when it opened, not that it is');
});

module.exports = { run: () => S.run() };
if (require.main === module) S.run().then(({ fail }) => process.exit(fail ? 1 : 0));
