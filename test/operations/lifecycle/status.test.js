'use strict';
/**
 * lifecycle status — its own suite (ADR graph-operations-foundation/0001 Decisions 11 and 12), run by
 * test/operations.test.js, which finds every suite under test/operations/.
 *   Story: engineering-team/stories/graph-operations-foundation/1-operation-declaration-and-lifecycle-status.md (AC1)
 *   ADR:   engineering-team/decisions/graph-operations-foundation/0001-declare-each-operation-once.md
 *
 * Stack-free. The four part-readers are exercised with what they read replaced: in-process on the declaration's own
 * `parts` object (restored after), or in a child process where an API module is replaced in require.cache, so the
 * gate's own process never holds a stubbed module.
 *
 *   P1  backup says plainly when no backup has been taken (graph-operations-foundation #2, ADR 0002 Decision 11)
 *   P1b backup shows the most recent backup, the count, the last run and an interrupted run, and changes nothing
 *   P2  migrations counts keys across the whole graph and lists each migration and its last run (A10.3, ADR 0003 D7)
 *   P2b with the graph not answering, migrations says it can't know
 *   P3  firmware reports the version the instance carries and all, some or none of its concepts in the graph, counted
 *       by the node at each header's address (story graph-operations-first-slice #69, ADR 0069); and what
 *       lifecycle seed-firmware last installed, `seeded` (null before it has installed anything), with a note naming
 *       seed-firmware (story graph-operations-first-slice #37, ADR graph-operations-first-slice/0037 Decision 12)
 *   P3b a read that throws inside the firmware part answers { known: false, problem } (story graph-operations-first-slice
 *       #69, review round 1)
 *   P4  cache reports how many nodes have a cached Tapestry JSON, and how many don't
 *   P5  run answers exactly the four parts; a part that fails is { known: false, problem } and the rest stand
 *   P6  every answer, known or not, matches the declaration's own result schema
 *   P7  the readers it reuses are exported, and GET /api/tapestry-key/status answers exactly as before
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const NL = String.fromCharCode(10);
const STATUS_FILE = path.join(ROOT, 'src/operations/catalog/lifecycle/status.js');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);

function status() {
  if (!fs.existsSync(STATUS_FILE)) throw new Error('src/operations/catalog/lifecycle/status.js does not exist yet (ADR graph-operations-foundation/0001 Decision 11)');
  const s = require(STATUS_FILE);
  assert(s.parts && typeof s.parts === 'object', 'lifecycle status must keep its part-readers on its export as `parts` (ADR Decision 11)');
  for (const p of ['backup', 'firmware', 'migrations', 'cache']) assert(typeof s.parts[p] === 'function', `parts.${p} must be a function`);
  assert(typeof s.run === 'function', 'lifecycle status must have run()');
  return s;
}

/** Run `fn` with some of status.parts replaced, then put the originals back. */
async function withParts(replacements, fn) {
  const s = status();
  const saved = { ...s.parts };
  Object.assign(s.parts, replacements);
  try { return await fn(s); } finally { Object.assign(s.parts, saved); }
}
const CONTEXT = { via: 'cli', caller: { role: 'local', pubkey: null } };
const FIRMWARE = { known: true, version: '1.0.0', installed: 'all', conceptsInGraph: 39, concepts: 39, missing: [] };
const CACHE = { known: true, nodes: 4, withTapestryKey: 3, withoutTapestryKey: 1, cached: 1, cachedEmpty: 1, notCached: 1 };
// The migrations part reads the graph since A10.3, so the tests of run() replace it as they replace cache and firmware.
const MIGRATIONS = {
  known: true, keys: { nodes: 4, withLabel: 4, withoutKey: 0, rule: true, index: true },
  migrations: [{ name: 'tapestry-keys', summary: 's', applied: true, requires: [], lastRun: null }, { name: 'event-less-nodes', summary: 's', applied: false, requires: ['tapestry-keys'], lastRun: null }],
  note: 'tapestry-keys is applied; event-less-nodes can run.',
};

/** Run a script in a child process with a temp HOME and dead endpoints; it prints one RESULT: line of JSON. */
function child(script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-status-'));
  try {
    const file = path.join(dir, 'child.js');
    fs.writeFileSync(file, script);
    const conf = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(conf, `export NEO4J_URI="bolt://127.0.0.1:9"${NL}`);
    const env = { ...process.env, BRAINSTORM_CONF_PATH: conf, TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json'), BRAINSTORM_BASE_DIR: dir,
      TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb'), HOME: dir, TA_PUBKEY: 'dd'.repeat(32), BRAINSTORM_BASE_URL: 'http://127.0.0.1:9' };
    const r = spawnSync(process.execPath, [file], { cwd: ROOT, env, encoding: 'utf8', timeout: 60000, maxBuffer: 16 * 1024 * 1024 });
    const line = (r.stdout || '').split(NL).find((l) => l.startsWith('RESULT:'));
    assert(line, `the child printed no result (exit ${r.status}): ${(r.stderr || '').slice(-500)}`);
    const out = JSON.parse(line.slice(7));
    assert(!out.error, `the child failed: ${out.error}`);
    return out;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
/** Child-script lines that replace one module in require.cache with `exportsSrc` (a JS expression). */
const stub = (rel, exportsSrc) => [
  `{ const p = require.resolve(${show(path.join(ROOT, rel))});`,
  `  require.cache[p] = { id: p, filename: p, loaded: true, children: [], paths: [], exports: ${exportsSrc} }; }`,
].join(NL);
const wrap = (body) => [
  `'use strict';`,
  `for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};`,
  `(async () => {`,
  `  try {`,
  body,
  `  } catch (e) { process.stdout.write('RESULT:' + JSON.stringify({ error: e.message }) + '\\n'); }`,
  `})();`,
].join(NL);

// graph-operations-foundation #2 (ADR graph-operations-foundation/0002 Decision 11): the backup part reads the backups
// folder (TAPESTRY_BACKUPS_DIR), so it runs in a child pointed at a temporary one.
function backupPart(backupsDir) {
  const out = child(wrap([
    `process.env.TAPESTRY_BACKUPS_DIR = ${show(backupsDir)};`,
    `const s = require(${show(STATUS_FILE)});`,
    `process.stdout.write('RESULT:' + JSON.stringify(await s.parts.backup()) + '\\n');`,
  ].join(NL)));
  return out;
}
const listing = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []);

test('P1: backup says plainly when no backup has been taken: last null, count 0, no run, nothing interrupted', () => {
  status();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-status-backups-'));
  try {
    const b = backupPart(path.join(dir, 'none-here'));
    assert(b && b.known === true && b.last === null && b.count === 0 && b.lastRun === null && b.interrupted === null && typeof b.note === 'string' && b.note.trim().length > 0,
      `backup must be { known: true, last: null, count: 0, lastRun: null, interrupted: null, note }; got ${show(b)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('P1b: backup shows the most recent backup, how many there are, the last run, and an interrupted run — and changes nothing (AC2)', async () => {
  status();
  const F = require('../../helpers/lifecycleFakes');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-status-backups-'));
  try {
    const keys = path.join(dir, 'secure-keys');
    const id = await F.makeIdentity(keys);
    const backups = path.join(dir, 'backups');
    const mine = { identityDir: keys, assistantPubkey: id.pubkey, ownerPubkey: 'aa'.repeat(32), admins: [] };
    F.writeBackup(backups, { ...mine, takenAt: '2026-11-08T09:00:00.000Z', note: 'older' });
    const newest = F.writeBackup(backups, { ...mine, takenAt: '2026-11-08T10:00:00.000Z', note: 'before migrate' });
    const runId = F.newId(new Date('2026-11-08T10:00:00.000Z'));
    fs.mkdirSync(path.join(backups, '.runs'), { recursive: true });
    fs.writeFileSync(path.join(backups, '.runs', `${runId}.json`), JSON.stringify({ runId, op: 'backup', outcome: 'done', finishedAt: '2026-11-08T10:00:20.000Z', result: { backup: { id: newest.id } } }));
    const size = Object.values(F.folderFiles(newest.folder)).reduce((n, x) => n + x.length, 0);
    const b = backupPart(backups);
    assert(b && b.known === true && b.count === 2 && b.interrupted === null, `two backups, nothing interrupted; got ${show(b)}`);
    const want = { id: newest.id, takenAt: '2026-11-08T10:00:00.000Z', note: 'before migrate', size, origin: 'taken', reason: 'requested' };
    assert(same(b.last, want), `last is the most recent backup ${show(want)}; got ${show(b.last)}`);
    assert(b.lastRun && b.lastRun.runId === runId && b.lastRun.op === 'backup' && b.lastRun.outcome === 'done' && b.lastRun.finishedAt === '2026-11-08T10:00:20.000Z' && b.lastRun.backup === newest.id,
      `lastRun is { runId, op, outcome, finishedAt, backup }; got ${show(b.lastRun)}`);
    const safetyId = F.newId(new Date('2026-11-08T11:00:00.000Z'));
    const lock = F.writeLock(backups, { op: 'restore', pid: F.deadPid(), stage: 'offline', safety: safetyId });
    const before = listing(backups);
    const c = backupPart(backups);
    assert(c.interrupted && c.interrupted.runId === lock.runId && c.interrupted.op === 'restore' && c.interrupted.startedAt === lock.startedAt && c.interrupted.safety === safetyId,
      `a stale lock shows as interrupted { runId, op, startedAt, safety }; got ${show(c.interrupted)}`);
    assert(typeof c.note === 'string' && /interrupt/i.test(c.note) && c.note.includes(safetyId), `the note says a restore was interrupted and names its safety backup; got ${show(c.note)}`);
    assert(same(listing(backups), before) && fs.existsSync(path.join(backups, '.lock')), 'status reads only: the folder and the lock are as they were');
    const s = status();
    const Ajv = require('ajv');
    const validate = new Ajv({ allErrors: true, strict: false }).compile(s.result.schema.properties.backup);
    assert(validate(b) && validate(c), `each answer matches the backup part's schema: ${show(validate.errors)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// graph-operations-foundation #3 (ADR graph-operations-foundation/0003 Decision 7): migrations reads the graph through
// _system.js and the run files, so it runs in a child with the lifecycle fake in _system's place and a temporary
// backups folder. (Before A10.3 this test pinned { known: true, applied: [], note }.)
function migrationsPart({ graph, runs = [], down = false }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-status-migrations-'));
  try {
    const backups = path.join(dir, 'backups');
    fs.mkdirSync(path.join(backups, '.runs'), { recursive: true, mode: 0o700 });
    for (const r of runs) fs.writeFileSync(path.join(backups, '.runs', `${r.runId}.json`), JSON.stringify(r));
    const state = path.join(dir, 'graph.json');
    const F = require(path.join(ROOT, 'test/helpers/lifecycleFakes.js'));
    F.newFakeState(state, { graph, failures: { cypherDown: down } });
    return child(wrap([
      `process.env.TAPESTRY_BACKUPS_DIR = ${show(backups)};`,
      `const sys = require(${show(path.join(ROOT, 'src/operations/catalog/lifecycle/_system.js'))});`,
      `const fake = require(${show(path.join(ROOT, 'test/helpers/lifecycleFakes.js'))}).fakeSystem(${show(state)});`,
      `for (const k of Object.keys(fake)) sys[k] = fake[k];`,
      `const s = require(${show(STATUS_FILE)});`,
      `let out; try { out = await s.parts.migrations(); } catch (e) { out = { threw: e.message }; }`,
      `process.stdout.write('RESULT:' + JSON.stringify(out) + '\\n');`,
    ].join(NL)));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('P2: migrations counts keys across the whole graph and lists each migration: applied or not, what it requires, and its last run (graph-operations-foundation #3, ADR 0003 Decision 7)', () => {
  status();
  const F = require(path.join(ROOT, 'test/helpers/lifecycleFakes.js'));
  const graph = F.nodeGraph({ nodes: [
    { labels: ['NostrEvent', 'TapestryNode'], key: 'k-1', id: 'e1', uuid: 'e1', tags: 1 },
    { labels: ['NostrUser'], key: null }, { labels: ['NostrUser', 'TapestryNode'], key: '{}' },
  ] });
  const runs = [{ op: 'migrate', runId: '20261108T120000Z-0000aaaa', migration: 'tapestry-keys', by: 'aa'.repeat(32), startedAt: '2026-11-08T12:00:00.000Z',
    outcome: 'failed', error: 'The backup before migration tapestry-keys failed: no space; nothing was changed.', finishedAt: '2026-11-08T12:00:05.000Z' }];
  const m = migrationsPart({ graph, runs });
  assert(m && m.known === true && m.keys && m.keys.nodes === 3 && m.keys.withLabel === 2 && m.keys.withoutKey === 2 && m.keys.rule === false && m.keys.index === false,
    `keys is { nodes: 3, withLabel: 2, withoutKey: 2 ('{}' counts as none), rule: false, index: false }; got ${show(m)}`);
  const names = (m.migrations || []).map((x) => x.name);
  // Story graph-operations-first-slice #110 adds installed-firmware-list; with no firmware in this graph it's applied.
  // Story graph-operations-first-slice #104 adds word-over-concepts after it.
  // Story graph-operations-first-slice #127 adds properties-sets-are-sets after it (ADR 0127 Decision 6).
  assert(same(names, ['tapestry-keys', 'event-less-nodes', 'installed-firmware-list', 'word-over-concepts', 'properties-sets-are-sets']), `migrations lists tapestry-keys, event-less-nodes, installed-firmware-list, word-over-concepts, then properties-sets-are-sets; got ${show(names)}`);
  assert(m.migrations[2].applied === true && same(m.migrations[2].requires, ['tapestry-keys']), `installed-firmware-list: applied (no firmware here), requires tapestry-keys; got ${show(m.migrations[2])}`);
  assert(m.migrations[3].applied === true && same(m.migrations[3].requires, ['tapestry-keys', 'installed-firmware-list']), `word-over-concepts: applied on a graph with no word concept, requires tapestry-keys and installed-firmware-list; got ${show(m.migrations[3])}`);
  assert(m.migrations[4].applied === true && same(m.migrations[4].requires, ['tapestry-keys']), `properties-sets-are-sets: applied on a graph with no property concept, requires tapestry-keys; got ${show(m.migrations[4])}`);
  const k = m.migrations[0];
  assert(k.applied === false && same(k.requires, []) && k.lastRun && k.lastRun.runId === runs[0].runId && k.lastRun.outcome === 'failed' && k.lastRun.by === runs[0].by && /no space/.test(k.lastRun.error),
    `tapestry-keys: not applied, and its last run from the run file, failed, with its error; got ${show(k)}`);
  assert(m.migrations[1].lastRun === null && same(m.migrations[1].requires, ['tapestry-keys']), `event-less-nodes: never run, requires tapestry-keys; got ${show(m.migrations[1])}`);
  assert(typeof m.note === 'string' && /tapestry-keys/.test(m.note), `the note says, in words, what is applied and what can run; got ${show(m.note)}`);
});

test('P2b: with the graph not answering, migrations says it can\'t know — it never reports zeros as if they were counted (ADR 0003 Decision 7)', () => {
  status();
  const F = require(path.join(ROOT, 'test/helpers/lifecycleFakes.js'));
  const m = migrationsPart({ graph: F.nodeGraph({ nodes: [{ labels: ['NostrUser'], key: null }] }), down: true });
  assert(m && (m.threw || m.known === false), `the part throws (so run() answers { known: false, problem }) or answers known: false; got ${show(m)}`);
  const ok = migrationsPart({ graph: F.nodeGraph({ nodes: [{ labels: ['NostrUser'], key: null }] }) });
  assert(ok && ok.known === true && ok.keys && ok.keys.withoutKey === 1, `and with the graph answering it counts (so this isn't passing on a part that always fails); got ${show(ok)}`);
});

test('P3: firmware reports the version the instance carries; whether all, some or none of its concepts are in the graph, counted by the node at each header\'s address labelled NostrEvent or not, not by readInstallState\'s count; and what lifecycle seed-firmware last installed: seeded null, in words, before it has installed anything (ADR graph-operations-first-slice/0037 Decision 12, as ADR 0069 amends it)', () => {
  status();
  // Three real slugs of firmware/active: firmwareUuid gives an address only to a firmware concept (story
  // graph-operations-first-slice #69). readInstallState says every one is installed, whatever the graph holds; the
  // graph seam answers the header query (h.uuid IN $uuids) from `present` (slug → labelled NostrEvent).
  const out = child(wrap([
    `const slugs = ['superset', 'set', 'dog'];`,
    // Story graph-operations-first-slice #96 (ADR 0096 Decision 7): readInstallState names the installed firmware's
    // concepts, each with its address, and status counts the node at each.
    `const concepts = slugs.map((slug) => ({ slug, address: '39998:' + 'dd'.repeat(32) + ':' + slug }));`,
    stub('src/api/firmware/index.js', `{ readInstallState: async () => ({ installedCount: 3, totalCount: 3, missing: [], installed: slugs, activeVersion: '9.9.9', concepts, installedVersion: null, carriedVersion: '9.9.9', basis: 'list' }) }`),
    `let present = {};`,
    `const asked = [];`,
    stub('src/operations/graph.js', `{ read: async (cypher, params) => { asked.push(String(cypher)); if (/IN \\$uuids/.test(cypher) && params && Array.isArray(params.uuids)) return params.uuids.filter((u) => String(u).split(':').pop() in present).map((u) => ({ uuid: u, letter: present[String(u).split(':').pop()] })); return []; }, writeTransaction: async () => { throw new Error('lifecycle status writes nothing'); } }`),
    `const s = require(${show(STATUS_FILE)});`,
    `const r = {};`,
    `present = { superset: true, set: false, dog: false }; r.all = await s.parts.firmware();`,
    `present = { superset: false, set: false }; r.some = await s.parts.firmware();`,
    `present = {}; r.none = await s.parts.firmware();`,
    `r.asked = asked.length;`,
    `process.stdout.write('RESULT:' + JSON.stringify(r) + '\\n');`,
  ].join(NL)));
  const want = {
    all: { known: true, version: '9.9.9', installed: 'all', conceptsInGraph: 3, concepts: 3, missing: [], withLetters: 1, installedBy: 'install', installedVersion: null, seeded: null, basis: 'list' },
    some: { known: true, version: '9.9.9', installed: 'some', conceptsInGraph: 2, concepts: 3, missing: ['dog'], withLetters: 0, installedBy: null, installedVersion: null, seeded: null, basis: 'list' },
    none: { known: true, version: '9.9.9', installed: 'none', conceptsInGraph: 0, concepts: 3, missing: ['superset', 'set', 'dog'], withLetters: 0, installedBy: null, installedVersion: null, seeded: null, basis: 'list' },
  };
  for (const k of Object.keys(want)) {
    const { note, ...rest } = out[k] || {};
    assert(same(rest, want[k]), `firmware (${k}) must be ${show(want[k])}, beside its note; got ${show(out[k])}`);
    assert(typeof note === 'string' && /seed-firmware/.test(note) && /Nothing has been installed by lifecycle seed-firmware/.test(note), `firmware (${k})'s note says in words that seed-firmware has installed nothing yet; got ${show(note)}`);
  }
  assert(/not installed/i.test(out.none.note) && /partly installed/i.test(out.some.note) && /\bdog\b/.test(out.some.note), `the notes say not installed, and partly installed naming dog; got ${show([out.none.note, out.some.note])}`);
  assert(out.asked >= 6, 'the part asked the graph seam for the headers and for the installed-firmware graph each time (so none isn\'t a part that never looked)');
});

test('P3b: a read that throws inside the firmware part (the header read, or readInstallState) makes the part { known: false, problem }, never a count of none (story graph-operations-first-slice #69, review round 1)', () => {
  status();
  const out = child(wrap([
    `let failInstall = false;`,
    `const concepts = ['superset', 'dog'].map((slug) => ({ slug, address: '39998:' + 'dd'.repeat(32) + ':' + slug }));`,
    stub('src/api/firmware/index.js', `{ readInstallState: async () => { if (failInstall) throw new Error('install state unreadable (test)'); return { installedCount: 0, totalCount: 2, missing: ['superset', 'dog'], installed: [], activeVersion: '9.9.9', concepts, installedVersion: null, carriedVersion: '9.9.9', basis: 'list' }; } }`),
    stub('src/operations/graph.js', `{ read: async (cypher) => { if (/IN \\$uuids/.test(cypher)) throw new Error('header read failed (test)'); return []; }, writeTransaction: async () => { throw new Error('lifecycle status writes nothing'); } }`),
    `const s = require(${show(STATUS_FILE)});`,
    `for (const p of ['backup', 'migrations', 'cache']) s.parts[p] = async () => ({ known: true });`,
    `const r = {};`,
    `r.header = (await s.run({}, { via: 'cli', caller: { role: 'local', pubkey: null } })).firmware;`,
    `failInstall = true;`,
    `r.install = (await s.run({}, { via: 'cli', caller: { role: 'local', pubkey: null } })).firmware;`,
    `process.stdout.write('RESULT:' + JSON.stringify(r) + '\\n');`,
  ].join(NL)));
  assert(out.header && out.header.known === false && /header read failed/.test(out.header.problem), `a header read that throws: { known: false, problem }; got ${show(out.header)}`);
  assert(out.install && out.install.known === false && /install state unreadable/.test(out.install.problem), `a readInstallState that throws: { known: false, problem }; got ${show(out.install)}`);
});

test('P4: cache reports how many nodes have a cached Tapestry JSON, how many have an empty one, and how many have none', () => {
  status();
  const out = child(wrap([
    stub('src/api/tapestry-key/index.js', `{ readTapestryKeyCounts: async () => ({ initialized: 118, uninitialized: 2, total: 120, lmdb: { derived: 100, empty: 3, missing: 15 } }) }`),
    `const s = require(${show(STATUS_FILE)});`,
    `process.stdout.write('RESULT:' + JSON.stringify(await s.parts.cache()) + '\\n');`,
  ].join(NL)));
  const want = { known: true, nodes: 120, withTapestryKey: 118, withoutTapestryKey: 2, cached: 100, cachedEmpty: 3, notCached: 15 };
  assert(same(out, want), `cache must be ${show(want)}; got ${show(out)}`);
});

test('P5: run answers exactly the four parts, and a part that fails is { known: false, problem } while the rest stand', async () => {
  const all = await withParts({ firmware: async () => FIRMWARE, cache: async () => CACHE, migrations: async () => MIGRATIONS }, (s) => s.run({}, CONTEXT));
  assert(same(Object.keys(all || {}).sort(), ['backup', 'cache', 'firmware', 'migrations']), `exactly four parts; got ${show(Object.keys(all || {}))}`);
  assert(same(all.firmware, FIRMWARE) && same(all.cache, CACHE), `each part is what its reader returned; got ${show(all)}`);
  const broken = await withParts({ firmware: async () => { throw new Error('graph down'); }, cache: async () => CACHE, migrations: async () => MIGRATIONS }, (s) => s.run({}, CONTEXT));
  assert(broken.firmware && broken.firmware.known === false && /graph down/.test(String(broken.firmware.problem)),
    `a failing part must answer { known: false, problem }; got ${show(broken.firmware)}`);
  assert(same(broken.cache, CACHE) && broken.backup.known === true && broken.migrations.known === true, `the other parts stand; got ${show(broken)}`);
});

test('P6: every answer, known or not, matches the declaration\'s own result schema', async () => {
  const s = status();
  const Ajv = require('ajv');
  const validate = new Ajv({ allErrors: true, strict: false }).compile(s.result.schema);
  const known = await withParts({ firmware: async () => FIRMWARE, cache: async () => CACHE, migrations: async () => MIGRATIONS }, (x) => x.run({}, CONTEXT));
  assert(validate(known), `a fully known answer must match the result schema: ${show(validate.errors)}`);
  const unknown = await withParts({ firmware: async () => { throw new Error('x'); }, cache: async () => { throw new Error('y'); }, migrations: async () => { throw new Error('z'); } }, (x) => x.run({}, CONTEXT));
  assert(validate(unknown), `an answer whose parts failed must match the result schema too: ${show(validate.errors)}`);
});

test('P7: readInstallState and readTapestryKeyCounts are exported, and GET /api/tapestry-key/status answers exactly as before', () => {
  const out = child(wrap([
    // Three keyed nodes with an address (k1 cached, k2 empty, k3 not cached) and one with an address and no key. The
    // tapestry-key reads run over them through test/helpers/nodeCypherFake.js, so how the counts are read is free
    // (story graph-operations-foundation #7; before it, this stub answered the two queries of the time by their text).
    `const graph = [`,
    `  { labels: ['NostrEvent', 'TapestryNode'], props: { uuid: 'n1', id: 'e1', tapestryKey: 'k1' } },`,
    `  { labels: ['NostrEvent', 'TapestryNode'], props: { uuid: 'n2', id: 'e2', tapestryKey: 'k2' } },`,
    `  { labels: ['ListItem', 'TapestryNode'], props: { uuid: 'n3', tapestryKey: 'k3' } },`,
    `  { labels: ['NostrEvent'], props: { id: 'e4' } },`,
    `];`,
    `const graphDb = require(${show(path.join(ROOT, 'test/helpers/nodeCypherFake.js'))}).driverStub(graph);`,
    `let present = new Set();`,
    // The stubs go in before anything that might require the real modules.
    stub('src/lib/neo4j-driver.js', `{
      runCypher: async (cypher, params) => {
        if (/h:NostrEvent \\{uuid: \\$uuid\\}/.test(cypher)) return present.has(String(params.uuid).split(':').pop()) ? [{ uuid: params.uuid }] : [];
        // The installed-firmware reader's two reads (story graph-operations-first-slice #96): no relationship-type
        // elements and no installed-firmware list, so it answers the kernel table's.
        if (/WHERE h:ConceptHeader|n\.installed AS installed/.test(cypher)) return [];
        return graphDb.runCypher(cypher, params);
      },
      streamCypher: graphDb.streamCypher,
      writeCypher: async () => [], explainCypher: async () => [], getDriver: () => null, closeDriver: async () => {}, toJS: (v) => v,
    }`),
    `const cacheGet = (k) => ({ k1: { data: { a: 1 } }, k2: { data: {} } })[k] || null;`,
    stub('src/lib/tapestry-store.js', `{
      get: cacheGet, getDb: () => ({ get: cacheGet, getMany: (ks) => ks.map(cacheGet) }),
      put: async () => ({}), remove: async () => {}, stats: () => ({ count: 2 }), listKeys: () => [], close: () => {},
    }`),
    `const manifest = require(${show(path.join(ROOT, 'src/api/normalize/firmware.js'))}).getManifest();`,
    // Two of the kernel's slugs, which readInstallState counts while the graph holds no installed-firmware list (story
    // graph-operations-first-slice #96, ADR 0096 Decision 2).
    `present = new Set(['superset', 'word']);`,
    `const fw = require(${show(path.join(ROOT, 'src/api/firmware/index.js'))});`,
    `const tk = require(${show(path.join(ROOT, 'src/api/tapestry-key/index.js'))});`,
    `const r = { fwType: typeof fw.readInstallState, tkType: typeof tk.readTapestryKeyCounts, total: ${require('../../helpers/installedFirmwareGraph').SLUGS.length}, version: manifest.version };`,
    `if (r.fwType === 'function') r.install = await fw.readInstallState();`,
    `if (r.tkType === 'function') r.counts = await tk.readTapestryKeyCounts();`,
    `r.route = await new Promise((resolve) => { tk.handleStatus({}, { status() { return this; }, json: resolve }); });`,
    `process.stdout.write('RESULT:' + JSON.stringify(r) + '\\n');`,
  ].join(NL)));
  assert(out.fwType === 'function', `src/api/firmware/index.js must export readInstallState; it is ${out.fwType}`);
  assert(out.install && out.install.installedCount === 2 && out.install.totalCount === out.total && out.install.activeVersion === out.version
    && Array.isArray(out.install.missing) && out.install.missing.length === out.total - 2,
    `readInstallState must answer { installedCount, totalCount, missing, installed, activeVersion }; got ${show(out.install)}`);
  assert(out.tkType === 'function', `src/api/tapestry-key/index.js must export readTapestryKeyCounts; it is ${out.tkType}`);
  const counts = { initialized: 3, uninitialized: 1, total: 4, lmdb: { derived: 1, empty: 1, missing: 1 } };
  assert(same(out.counts, counts), `readTapestryKeyCounts must answer ${show(counts)}; got ${show(out.counts)}`);
  assert(same(out.route, { success: true, data: counts }), `GET /api/tapestry-key/status must still answer { success: true, data: <the counts> }; got ${show(out.route)}`);
});

async function run() {
  console.log(`${NL}=== operations: lifecycle status ===`);
  let pass = 0, fail = 0, skipped = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      const r = await fn();
      if (r === 'skip') { console.log(`  SKIP  ${name}`); skipped++; } else { console.log(`  PASS  ${name}`); pass++; }
    } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}operations: lifecycle status: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
