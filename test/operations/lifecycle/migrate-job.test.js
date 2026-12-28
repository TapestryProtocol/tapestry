'use strict';
/**
 * lifecycle migrate's job, and backup's key walk — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-foundation/3-a-tapestry-key-on-every-node.md (AC1)
 *   ADR:   engineering-team/decisions/graph-operations-foundation/0003-a-tapestry-key-on-every-node.md
 *          (Sub-decision 3, Decisions 6 and 10, Amendment 2)
 *   Plan:  engineering-team/stories/graph-operations-foundation/3-a-tapestry-key-on-every-node.test-plan.md
 *
 * Stack-free. runDetached is driven with a stand-in worker, as in backup-job.test.js; the key walk through the
 * harness and the node-level fake graph, with a graph of 100,003 keys.
 *
 *   K1  runDetached with waitMs answers running once the wait is up, while the job runs on and keeps its lock
 *   K2  runDetached with waitMs answers the record when the job finishes within the wait
 *   K3  with the rule online, backup counts keys by walking the index, 50,000 at a time, and the digest is unchanged
 *   K4  a restore compares by the walk too: a backup written the old way restores with match: true
 *   K5  with no rule, backup reads every key in one streamed read, with the same counts and digest (Amendment 2)
 *   K6  _system.cypherEach streams through lib/neo4j-driver's streamCypher, which keeps no records (Amendment 2)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const F = require('../../helpers/lifecycleFakes');

const ROOT = F.ROOT;
const NL = String.fromCharCode(10);
const JOBS = path.join(ROOT, 'src/operations/catalog/lifecycle/_jobs.js');
const { OWNER, ADMIN, show } = F;
const S = F.suite('lifecycle migrate job and key walk');
const { test } = S;
const assert = F.assert;
const need = (abs, why) => { if (!fs.existsSync(abs)) throw new Error(`${path.relative(ROOT, abs)} does not exist yet (${why})`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── runDetached's wait (Sub-decision 3) ──────────────────────────────────────────────────────────────────────────

/** A stand-in worker: notes it started, waits payload.delayMs, writes its record and releases its lock. */
const WORKER = [
  `'use strict';`,
  `const fs = require('fs'); const path = require('path');`,
  `const dir = process.env.TAPESTRY_BACKUPS_DIR; const runId = process.argv[2];`,
  `const file = path.join(dir, '.runs', runId + '.json');`,
  `const req = JSON.parse(fs.readFileSync(file, 'utf8'));`,
  `fs.writeFileSync(path.join(dir, 'started-' + runId), String(process.pid));`,
  `setTimeout(() => {`,
  `  fs.writeFileSync(file, JSON.stringify({ ...req, outcome: 'done', result: { echoed: req.payload.value }, finishedAt: new Date().toISOString() }));`,
  `  try { const l = JSON.parse(fs.readFileSync(path.join(dir, '.lock'), 'utf8')); if (l.runId === runId) fs.rmSync(path.join(dir, '.lock')); } catch {}`,
  `  process.exit(0);`,
  `}, req.payload.delayMs || 0);`,
].join(NL);

function jobDir(name) {
  const dir = fs.mkdtempSync(path.join(S.base(), `${name}-`));
  const backups = path.join(dir, 'backups');
  fs.mkdirSync(path.join(backups, '.runs'), { recursive: true, mode: 0o700 });
  const worker = path.join(dir, 'worker.js');
  fs.writeFileSync(worker, WORKER);
  return { dir, backups, worker, env: { ...process.env, TAPESTRY_BACKUPS_DIR: backups, HOME: dir } };
}
function callDetached(j, runId, payload, waitMs) {
  const script = path.join(j.dir, `caller-${runId}.js`);
  fs.writeFileSync(script, [
    `'use strict';`,
    `for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};`,
    `const jobs = require(${show(JOBS)});`,
    `const t0 = Date.now();`,
    `jobs.runDetached({ op: 'migrate', runId: ${show(runId)}, migration: 'tapestry-keys', payload: ${show(payload)} }, { workerPath: ${show(j.worker)}, waitMs: ${show(waitMs)} })`,
    `  .then((rec) => process.stdout.write('RESULT:' + JSON.stringify({ rec, took: Date.now() - t0 }) + '\\n'), (e) => process.stdout.write('RESULT:' + JSON.stringify({ threw: e.message }) + '\\n'));`,
  ].join(NL));
  const r = spawnSync(process.execPath, [script], { cwd: ROOT, env: j.env, encoding: 'utf8', timeout: 30000 });
  const line = String(r.stdout || '').split(NL).find((l) => l.startsWith('RESULT:'));
  return { out: line ? JSON.parse(line.slice(7)) : null, stderr: r.stderr };
}

test('K1: runDetached with waitMs answers { outcome: \'running\' } once the wait is up, while the job runs on, holds its lock, and later writes its record (Sub-decision 3)', async () => {
  need(JOBS, 'ADR graph-operations-foundation/0002 Decision 8');
  const j = jobDir('k1');
  const runId = F.newId();
  F.writeLock(j.backups, { runId, op: 'migrate', pid: process.pid, stage: 'online' });
  const { out, stderr } = callDetached(j, runId, { value: 1, delayMs: 4000 }, 600);
  assert(out && out.rec && out.rec.outcome === 'running', `runDetached answers { outcome: 'running' } past its wait; got ${show(out)} ${String(stderr).slice(-300)}`);
  assert(out.took < 2500, `it answers soon after the wait (600 ms), not when the job ends (4 s); it took ${out.took} ms`);
  assert(fs.existsSync(path.join(j.backups, '.lock')), 'the job keeps its lock: runDetached removes nothing when it answers running');
  const file = path.join(j.backups, '.runs', `${runId}.json`);
  let rec = null;
  for (let i = 0; i < 120; i++) {
    try { rec = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { rec = null; }
    if (rec && rec.outcome) break;
    await sleep(50);
  }
  assert(rec && rec.outcome === 'done' && rec.result.echoed === 1, `the job finishes on its own and writes its record; got ${show(rec)}`);
  // WORKER writes its record, then removes its lock, so a poll can land between the two steps.
  // Give the second step up to 2 s, 40 polls 50 ms apart (ledger 2026-11-16-k1-lock-check-races-worker).
  const lock = path.join(j.backups, '.lock');
  for (let i = 0; i < 40 && fs.existsSync(lock); i++) await sleep(50);
  assert(!fs.existsSync(lock), 'the job releases its lock when it ends, within 2 s of writing its record');
});

test('K2: runDetached with waitMs answers the job\'s record when the job finishes within the wait (Sub-decision 3)', () => {
  need(JOBS, 'ADR graph-operations-foundation/0002 Decision 8');
  const j = jobDir('k2');
  const runId = F.newId();
  const { out, stderr } = callDetached(j, runId, { value: 2, delayMs: 0 }, 10000);
  assert(out && out.rec && out.rec.outcome === 'done' && out.rec.result && out.rec.result.echoed === 2, `a quick job's record comes back as before; got ${show(out)} ${String(stderr).slice(-300)}`);
  assert(out.took < 8000, `it answers when the record is written, not when the wait is up; it took ${out.took} ms`);
});

// ── Backup's key walk (Decision 10) ──────────────────────────────────────────────────────────────────────────────

const LABELLED = 100001;
/** A migrated graph of 100,001 labelled keys, in no order, and two keyed nodes without the label. */
function bigGraph() {
  const nodes = [];
  for (let i = 0; i < LABELLED; i++) nodes.push({ labels: ['NostrUser', 'TapestryNode'], key: crypto.randomUUID() });
  nodes.push({ labels: ['NostrEvent'], key: 'zz-unlabelled-1', id: 'e1', uuid: 'e1', tags: 1 });
  nodes.push({ labels: ['NostrUser'], key: '00-unlabelled-2' });
  return F.nodeGraph({ nodes, relationships: 3, schema: F.migratedSchema() });
}
const walkRun = () => S.setup('walk', {
  instance: { graph: bigGraph() },
  before: (inst) => ({ old: F.writeBackup(inst.backupsDir, {
    identityDir: inst.keysDir, graph: F.readState(inst.state).graph, note: 'written the A10.2 way', assistantPubkey: inst.identity.pubkey,
    ownerPubkey: OWNER, admins: [ADMIN], takenAt: '2026-11-01T00:00:00.000Z',
  }) }),
  scenario: (inst, { old }) => ({ requests: [
    { id: 'backup', method: 'POST', url: '/api/tapestry/lifecycle/backup', caller: 'owner', body: { note: 'big' } },
    { id: 'restore', method: 'POST', url: '/api/tapestry/lifecycle/restore', caller: 'owner', body: { backup: old.id } },
  ] }),
});

test('K3: with the rule online, backup counts keys by walking the rule\'s index 50,000 at a time, never all at once, and records the same counts and digest as before (ADR Decision 10)', async () => {
  const { inst, run } = await walkRun();
  const d = S.okData(run, 'backup');
  const m = JSON.parse(fs.readFileSync(path.join(inst.backupsDir, d.backup.id, 'manifest.json'), 'utf8'));
  const g = F.readState(inst.state).graph;
  const all = F.keysOf(g);
  assert(m.graph.tapestryKeys === LABELLED + 2 && m.graph.distinctTapestryKeys === LABELLED + 2, `the manifest counts every key, the two unlabelled ones included; got ${show({ k: m.graph.tapestryKeys, d: m.graph.distinctTapestryKeys })}`);
  assert(m.graph.tapestryKeyDigest === F.keyDigest(all), 'the digest is the same string\'s hash as before: every key, sorted, joined by a newline');
  const log = F.calls(inst.state, 'cypher');
  const pages = log.filter((e) => e.what === 'walk-page');
  assert(pages.length >= 6, `two counts (before and after the offline window), each in at least 3 pages of 100,001 keys; got ${pages.length} pages`);
  assert(pages.every((p) => p.size <= 50000), `no page is over 50,000 keys; got ${show(pages.map((p) => p.size))}`);
  assert(!log.some((e) => e.what === 'keys'), 'no query reads every key at once');
  assert(log.some((e) => e.what === 'unlabelled-keys'), 'the keys of nodes without the label are read too');
});

test('K4: a restore counts by the walk too, so a backup written the A10.2 way restores with match: true (ADR Decision 10)', async () => {
  const { inst, run } = await walkRun();
  const d = S.okData(run, 'restore');
  const counts = d && d.graph && d.graph.counts;
  assert(counts && counts.match === true && counts.exact === true, `the restored graph's counts match the backup's manifest (graph.counts.match); got ${show(counts || d).slice(0, 500)}`);
  const pages = F.calls(inst.state, 'cypher').filter((e) => e.what === 'walk-page');
  assert(pages.length >= 9, `the restore's counts walk the index too (backup's 2 counts, then the safety backup's and the restore's); got ${pages.length} pages`);
});

test('K5: with no rule online, backup reads every key in one streamed read — through cypherEach, never one array — and records the same counts and digest as before (ADR Decision 10, Amendment 2)', async () => {
  const nodes = [{ labels: ['NostrEvent'], key: 'k-a', id: 'a', uuid: 'a', tags: 1 }, { labels: ['NostrUser'], key: null }, { labels: ['NostrUser'], key: 'k-b' }];
  const { inst, run } = await S.setup('no-rule', {
    instance: { graph: F.nodeGraph({ nodes }) },
    scenario: () => ({ requests: [{ id: 'backup', method: 'POST', url: '/api/tapestry/lifecycle/backup', caller: 'owner', body: {} }] }),
  });
  const d = S.okData(run, 'backup');
  const m = JSON.parse(fs.readFileSync(path.join(inst.backupsDir, d.backup.id, 'manifest.json'), 'utf8'));
  assert(m.graph.tapestryKeys === 2 && m.graph.tapestryKeyDigest === F.keyDigest(['k-a', 'k-b']), `the counts are as before; got ${show(m.graph)}`);
  const log = F.calls(inst.state, 'cypher');
  assert(log.some((e) => e.what === 'show-indexes' || e.what === 'show-constraints'), 'backup asks whether the rule is online');
  assert(log.some((e) => e.what === 'keys') && !log.some((e) => e.what === 'walk-page'), `with no rule it reads the keys as before, without the walk; the fake saw ${show([...new Set(log.map((e) => e.what))])}`);
  const reads = log.filter((e) => e.what === 'keys');
  assert(reads.length >= 2 && reads.every((e) => e.streamed === true),
    `each read of every key (before and after the offline window) goes through cypherEach, so the driver keeps no records (Amendment 2); got ${show(reads.map((e) => ({ streamed: !!e.streamed })))}`);
});

test('K6: _system.cypherEach hands each row on as a plain object as the driver delivers it — lib/neo4j-driver\'s streamCypher subscribes to the result, keeps no records, and closes its read session (ADR Amendment 2)', () => {
  const SYSTEM = path.join(ROOT, 'src/operations/catalog/lifecycle/_system.js');
  const DRIVER = path.join(ROOT, 'src/lib/neo4j-driver.js');
  const dir = fs.mkdtempSync(path.join(S.base(), 'k6-'));
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, [
    `'use strict';`,
    `for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};`,
    `const seen = { sessions: [], closed: 0, awaited: false };`,
    `const record = (k) => ({ keys: ['k'], get: (x) => (x === 'k' ? k : undefined) });`,
    `const fake = {`,
    `  auth: { basic: () => ({}) }, session: { READ: 'READ', WRITE: 'WRITE' }, isInt: () => false,`,
    `  driver: () => ({ session: (opts) => { seen.sessions.push(opts && opts.defaultAccessMode); return {`,
    `    run: () => ({`,
    `      subscribe: (o) => { setTimeout(() => { for (const k of ['k-a', 'k-b', 'k-c']) o.onNext(record(k)); o.onCompleted({}); }, 5); },`,
    `      then: (res) => { seen.awaited = true; res({ records: [] }); },`,
    `    }),`,
    `    close: async () => { seen.closed++; },`,
    `  }; } }),`,
    `};`,
    `const npm = require.resolve('neo4j-driver', { paths: [${show(path.dirname(DRIVER))}] });`,
    `require.cache[npm] = { id: npm, filename: npm, loaded: true, exports: fake };`,
    `const lib = require(${show(DRIVER)});`,
    `const sys = require(${show(SYSTEM)});`,
    `const rows = [];`,
    `(async () => {`,
    `  if (typeof lib.streamCypher !== 'function' || typeof sys.cypherEach !== 'function') { process.stdout.write('RESULT:' + JSON.stringify({ missing: { streamCypher: typeof lib.streamCypher, cypherEach: typeof sys.cypherEach } }) + '\\n'); return; }`,
    `  await sys.cypherEach('MATCH (n) WHERE n.tapestryKey IS NOT NULL RETURN n.tapestryKey AS k', {}, (row) => rows.push(row));`,
    `  process.stdout.write('RESULT:' + JSON.stringify({ rows, seen }) + '\\n');`,
    `})().catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ threw: e.message }) + '\\n'));`,
  ].join(NL));
  const r = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: { ...process.env, HOME: dir } });
  const line = String(r.stdout || '').split(NL).find((l) => l.startsWith('RESULT:'));
  const out = line ? JSON.parse(line.slice(7)) : null;
  assert(out && !out.missing && !out.threw, `src/lib/neo4j-driver.js exports streamCypher and _system.js cypherEach; got ${show(out)} ${String(r.stderr).slice(-300)}`);
  assert(show(out.rows) === show([{ k: 'k-a' }, { k: 'k-b' }, { k: 'k-c' }]), `each record reaches onRow as a plain object, in order; got ${show(out.rows)}`);
  assert(out.seen.awaited === false, 'the result is subscribed to, never awaited as a whole (which would keep every record)');
  assert(show(out.seen.sessions) === show(['READ']) && out.seen.closed === 1, `one read session, closed at the end; got ${show(out.seen)}`);
});

// ── installed-firmware-list's job (story graph-operations-first-slice #110, ADR graph-operations-first-slice/0110 Decision 8) ──

const H = require('../../helpers/firmwareListGraph');
const SF = require('../../helpers/seedFirmwareFixtures');
const GS = require('../../helpers/graphOpsSuite');
const LIST_MIGRATION = 'installed-firmware-list';
const KEYED = () => F.nodeGraph({ nodes: [], relationships: 0, schema: F.migratedSchema() });
const migrate = (id) => ({ id, method: 'POST', url: '/api/tapestry/lifecycle/migrate', caller: 'owner', body: { migration: LIST_MIGRATION, wait: 120 } });
const lockFree = (a) => !fs.existsSync(path.join(a.env.TAPESTRY_BACKUPS_DIR, '.lock'));
const dumps = (a) => F.trace(path.join(a.dir, 'lifecycle.json')).filter((x) => x === 'dump').length;
const sameGraph = (x, y) => JSON.stringify({ n: x.nodes, r: x.rels }) === JSON.stringify({ n: y.nodes, r: y.rels });
/** The reader over `state`, in a child: its state, version and concept count. */
const readerOver = (state, env = {}) => H.inChild((ctx) => (async () => {
  await ctx.R.ensure(ctx.read, { now: 0 });
  return { state: ctx.R.firmwareState ? ctx.R.firmwareState() : null, version: ctx.R.installed().version, concepts: ctx.R.concepts().length };
})(), { state, env });

/**
 * A backup needs the assistant's real key (_identity.js's readIdentity), and the fixtures' assistant has none: `state`
 * moved to a new assistant whose key is in a secure-keys folder → { state, env, pubkey, swap }, swap(text) moving any
 * text the same way.
 */
async function rekeyed(state, label) {
  const dir = fs.mkdtempSync(path.join(S.base(), label));
  const keysDir = path.join(dir, 'secure-keys');
  const { pubkey } = await F.makeIdentity(keysDir);
  const swap = (x) => String(x).split(H.TA).join(pubkey);
  return { state: JSON.parse(swap(JSON.stringify(state))), env: { TA_PUBKEY: pubkey, TAPESTRY_SECURE_KEYS_DIR: keysDir }, pubkey, swap };
}

let MG7 = null;
async function mg7() {
  if (MG7) return MG7;
  const k = await rekeyed(await SF.todayState(), 'mg7-keys-');
  const a = H.opsRun({ state: k.state, env: k.env, firmwareList: false, firmwareFolder: SF.copyFirmware(), lifecycle: { graph: KEYED() }, label: 'mg7-', requests: [migrate('mg7'), migrate('mg7-again')] });
  MG7 = { ...a, keyed: k };
  return MG7;
}

test('MG7 [AC8; Decision 8]: the job over today\'s install, carried: a backup, then seed-firmware writes the list; a second run is already applied', async () => {
  const a = await mg7();
  const r = a.req('mg7');
  assert(r.status === 200 && r.body.data && r.body.data.state === 'done', `the run is done; got ${r.status} ${show(r.body).slice(0, 600)}`);
  const d = r.body.data;
  assert(F.ID_RE.test(String(d.backup)) && dumps(a) === 1, `one backup was taken; got ${show(d.backup)} and ${dumps(a)} dump(s)`);
  const rep = d.report || {};
  assert(rep.version === '1.0.0' && rep.list === a.keyed.swap(H.LIST) && rep.change, `report: version, list, change; got ${show(rep).slice(0, 400)}`);
  const outcomes = ['added', 'changed', 'unchanged', 'kept', 'put-back', 'not-in-source', 'blocked'];
  assert(rep.counts && outcomes.every((o) => Number.isInteger(rep.counts[o])) && rep.counts.added === 0, `report.counts has the seven outcomes, added 0; got ${show(rep.counts)}`);
  assert(rep.relationships && Object.values(rep.relationships).filter(Number.isInteger).length === 4, `report.relationships has four integers; got ${show(rep.relationships)}`);
  const after = readerOver(a.state(), a.keyed.env);
  assert(after.state === 'listed' && after.version === '1.0.0' && after.concepts === 41, `the reader after: listed, 1.0.0, 41 concepts; got ${show(after)}`);
  const entry = GS.entriesOf(a.state()).find((e) => e.operation === 'lifecycle seed-firmware');
  assert(entry && entry.byRole === 'owner', `seed-firmware's entry carries the role owner; got ${show(entry && { byRole: entry.byRole, operation: entry.operation })}`);
  assert(lockFree(a), 'the lifecycle lock is released');
  const again = a.req('mg7-again');
  assert(again.status === 200 && again.body.data.state === 'already-applied', `a second run is already applied; got ${again.status} ${show(again.body).slice(0, 300)}`);
  // Review round 1, finding 12 (G15): the note's words.
  const note = `Wrote the installed-firmware list (${a.keyed.swap(H.LIST)}) for firmware 1.0.0, through seed-firmware: ${rep.note}`;
  assert(typeof rep.note === 'string' && rep.note.length > 0 && d.note === note, `the note is ${show(note).slice(0, 300)}; got ${show(d.note).slice(0, 300)}`);
});

test('MG8 [AC8]: the job over firmware with no list and no folder fails, carrying no firmware files; nothing changed, no backup', async () => {
  const { state } = await H.fwNoList();
  const a = H.opsRun({ state, firmwareList: false, lifecycle: { graph: KEYED() }, label: 'mg8-', requests: [migrate('mg8')] });
  const r = a.req('mg8');
  const words = show(r.body);
  assert(r.status >= 400 && /carries no firmware files/.test(words) && /nothing was changed/i.test(words), `the run fails, carrying no firmware files, nothing changed; got ${r.status} ${words.slice(0, 500)}`);
  assert(dumps(a) === 0, `no backup was taken; got ${dumps(a)}`);
  assert(sameGraph(a.state(), state), 'the state equals the seed');
  assert(lockFree(a), 'the lifecycle lock is released');
});

test('MG9 [AC8]: over today\'s install with a node of the owner\'s at the list\'s address: a backup, then seed-firmware\'s address-held; no list', async () => {
  const s = JSON.parse(JSON.stringify(await SF.todayState()));
  const word = { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] };
  const n = SF.addNode(s, ['ListItem'], { uuid: SF.installedGraphAddress(), kind: 39999, pubkey: SF.TA, name: 'installed firmware', created_at: 1700000000 });
  SF.addTagNodes(s, n, [['d', 'installed-firmware'], ['name', 'installed firmware'], ['json', JSON.stringify({ word, graph: { nodes: [], relationships: [], imports: [] } })]]);
  const k = await rekeyed(s, 'mg9-keys-');
  const a = H.opsRun({ state: k.state, env: k.env, firmwareList: false, firmwareFolder: SF.copyFirmware(), lifecycle: { graph: KEYED() }, label: 'mg9-', requests: [migrate('mg9')] });
  const r = a.req('mg9');
  assert(r.status >= 400 && /address-held|isn't seed-firmware's|without seed-firmware's mark|holds a node/.test(show(r.body)), `the run fails with seed-firmware's address-held words; got ${r.status} ${show(r.body).slice(0, 600)}`);
  assert(dumps(a) === 1, `a backup was taken; got ${dumps(a)}`);
  assert(sameGraph(a.state(), k.state), 'no list is written: the state equals the seed');
  assert(lockFree(a), 'the lifecycle lock is released');
});

test('MG10 [AC8; Decision 8]: runMigrateJob gives apply a fourth argument, { runId, by, byRole }', () => {
  const dir = fs.mkdtempSync(path.join(S.base(), 'mg10-'));
  const backups = path.join(dir, 'backups');
  fs.mkdirSync(path.join(backups, '.runs'), { recursive: true, mode: 0o700 });
  const runId = F.newId();
  F.writeLock(backups, { runId, op: 'migrate', pid: process.pid, stage: 'online' });
  const script = [
    `'use strict';`,
    `for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};`,
    `const M = require(${show(path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js'))});`,
    `let seen = null;`,
    `M.MIGRATIONS.push({ name: 'probe', summary: 'a probe', requires: [], plan: async () => ({ applied: false, needsBackup: false, changes: {} }), apply: async (...args) => { seen = args.length > 3 ? args[3] : 'none'; return {}; }, describe: () => 'probed' });`,
    `const jobs = require(${show(JOBS)});`,
    `jobs.runMigrateJob({ op: 'migrate', runId: ${show(runId)}, migration: 'probe', by: 'p1', byRole: 'owner' }, {})`,
    `  .then(() => process.stdout.write('RESULT:' + JSON.stringify({ seen }) + '\\n'), (e) => process.stdout.write('RESULT:' + JSON.stringify({ threw: e.message }) + '\\n'));`,
  ].join(NL);
  const file = path.join(dir, 'probe.js');
  fs.writeFileSync(file, script);
  const r = spawnSync(process.execPath, [file], { cwd: ROOT, env: { ...process.env, TAPESTRY_BACKUPS_DIR: backups, HOME: dir }, encoding: 'utf8', timeout: 30000 });
  const line = String(r.stdout || '').split(NL).find((l) => l.startsWith('RESULT:'));
  const out = line ? JSON.parse(line.slice(7)) : null;
  assert(out && JSON.stringify(out.seen) === JSON.stringify({ runId, by: 'p1', byRole: 'owner' }), `apply's fourth argument is { runId, by, byRole }; got ${show(out)} ${String(r.stderr).slice(-300)}`);
});

// ── review round 1, findings 5 and 12 ──

test('MG11 [AC8; review finding 12 (G10)]: the plan reads the graph afresh though the reader loaded a moment before: loaded over no list, planned over a list, applied', async () => {
  const { state: listed } = await H.fw();
  const { state: unlisted } = await H.fwNoList();
  const out = H.inChild((ctx, first) => (async () => {
    const later = ctx.state;
    ctx.state = first;
    await ctx.R.ensure(ctx.read);
    const before = ctx.R.firmwareState();
    ctx.state = later;
    const m = ctx.req('src/operations/catalog/lifecycle/_migrations.js').byName('installed-firmware-list');
    const plan = await m.plan({ cypher: (q, p) => ctx.read(q, p) });
    return { before, plan };
  })(), { state: listed, args: unlisted });
  assert(out.before === 'unlisted', `the reader first loads unlisted; got ${show(out.before)}`);
  assert(out.plan.applied === true && out.plan.details.state === 'listed', `the plan, a moment later over the list, is applied and listed; got ${show(out.plan)}`);
});

test('MG12 [AC8; review finding 12]: apply given a plan that finds the list already there (something wrote it during the backup) answers so, runs no seed-firmware and throws nothing', async () => {
  const { state } = await H.fw();
  const out = H.inChild((ctx) => (async () => {
    const M = ctx.req('src/operations/catalog/lifecycle/_migrations.js');
    const m = M.byName('installed-firmware-list');
    const ops = ctx.req('src/operations/index.js');
    let called = 0;
    const real = ops.callOperation;
    ops.callOperation = (...a) => { called += 1; return real(...a); };
    const system = { cypher: (q, p) => ctx.read(q, p) };
    const plan = await m.plan(system, { full: true });
    let report = null;
    let threw = null;
    try { report = await m.apply(plan, system, () => {}, { runId: 'r1', by: null, byRole: 'owner' }); } catch (e) { threw = e.message; }
    return { plan, report, threw, called, note: report && !threw ? m.describe(report) : null };
  })(), { state });
  assert(!out.threw, `apply throws nothing; got ${show(out.threw)}`);
  assert(out.called === 0, `seed-firmware isn't called; got ${out.called}`);
  assert(out.report && out.report.version === '1.0.0' && out.report.list === H.LIST && out.report.change === null, `the report names the list and its version, no change; got ${show(out.report)}`);
  assert(out.note === `The installed-firmware list (${H.LIST}) for firmware 1.0.0 was already there; nothing was changed.`, `the note says it was there already; got ${show(out.note)}`);
});

test('MG13 [AC8; review finding 12 (G11)]: apply runs seed-firmware\'s work after its answer, once, before it answers itself', async () => {
  const { state } = await H.fwNoList();
  const out = H.inChild((ctx) => (async () => {
    const order = [];
    const ops = ctx.req('src/operations/index.js');
    ops.findOperation = () => ({ group: 'lifecycle', name: 'seed-firmware' });
    ops.callOperation = async () => ({ status: 200, body: { success: true, data: { version: '1.0.0', counts: {}, relationships: {}, change: { id: 'c' }, note: 'n' } }, after: [() => { order.push('after'); }] });
    const M = ctx.req('src/operations/catalog/lifecycle/_migrations.js');
    const m = M.byName('installed-firmware-list');
    await m.apply({ applied: false, needsBackup: true, changes: { list: true }, details: { state: 'unlisted', carried: '1.0.0' } }, { cypher: (q, p) => ctx.read(q, p) }, () => {}, { runId: 'r1' });
    order.push('answered');
    return order;
  })(), { state });
  assert(JSON.stringify(out) === JSON.stringify(['after', 'answered']), `the after work ran once, before apply answered; got ${show(out)}`);
});

test('MG17: when seed-firmware\'s commit can\'t be confirmed, apply ends the run in words that say so, and never counts the run as one that wrote nothing', async () => {
  const { state } = await H.fwNoList();
  const out = H.inChild((ctx) => (async () => {
    const G = ctx.req('src/operations/graph.js');
    const ops = ctx.req('src/operations/index.js');
    ops.findOperation = () => ({ group: 'lifecycle', name: 'seed-firmware' });
    ops.callOperation = async () => ({ status: 500, body: { success: false, error: G.OUTCOME_UNKNOWN_MESSAGE, code: G.OUTCOME_UNKNOWN_CODE }, after: [] });
    const m = ctx.req('src/operations/catalog/lifecycle/_migrations.js').byName('installed-firmware-list');
    try {
      await m.apply({ applied: false, needsBackup: true, changes: { list: true }, details: { state: 'unlisted', carried: '1.0.0' } }, { cypher: (q, p) => ctx.read(q, p) }, () => {}, { runId: 'r1' });
      return { threw: null };
    } catch (e) { return { threw: e.message, wroteNothing: e.wroteNothing === true }; }
  })(), { state });
  assert(/outcome-unknown/.test(out.threw) && /may or may not be saved/.test(out.threw) && !/nothing (was )?changed/i.test(out.threw), `the run's words say the change may or may not be saved; got ${show(out)}`);
  assert(out.wroteNothing === false, 'the run is not marked as one that wrote nothing, so its backup is kept');
});

// ── review round 2, finding R2-1: every attempt takes its own backup; the one a failed attempt kept goes first ──

/** MG9's graph: today's install with a node of the owner's at the list's address, so seed-firmware refuses address-held. */
async function heldAddress() {
  const s = JSON.parse(JSON.stringify(await SF.todayState()));
  const word = { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] };
  const n = SF.addNode(s, ['ListItem'], { uuid: SF.installedGraphAddress(), kind: 39999, pubkey: SF.TA, name: 'installed firmware', created_at: 1700000000 });
  SF.addTagNodes(s, n, [['d', 'installed-firmware'], ['name', 'installed firmware'], ['json', JSON.stringify({ word, graph: { nodes: [], relationships: [], imports: [] } })]]);
  return s;
}
/** The backups in the store, by id. */
const backupIds = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => F.ID_RE.test(x) && fs.existsSync(path.join(dir, x, 'manifest.json'))).sort() : []);
const migrateRuns = (dir) => fs.readdirSync(path.join(dir, '.runs')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, '.runs', f), 'utf8'))).filter((r) => r.op === 'migrate');

test('MG14 [AC8; review round 2, R2-1; Decision 8]: a failed attempt, a changed graph, a failed attempt again, then one that succeeds: each takes a fresh backup, each first deletes the one the failed attempt before it kept, and the last names only its own', async () => {
  const k = await rekeyed(await heldAddress(), 'mg14-keys-');
  const backups = path.join(fs.mkdtempSync(path.join(S.base(), 'mg14-store-')), 'backups');
  const env = { ...k.env, TAPESTRY_BACKUPS_DIR: backups };
  const run = (state, id) => H.opsRun({ state, env, firmwareList: false, firmwareFolder: SF.copyFirmware(), lifecycle: { graph: KEYED() }, label: `${id}-`, requests: [migrate(id)] });

  const a = run(k.state, 'mg14-1');
  assert(a.req('mg14-1').status >= 400 && dumps(a) === 1, `the first attempt fails after its backup; got ${a.req('mg14-1').status}, ${dumps(a)} dump(s)`);
  const first = backupIds(backups);
  assert(first.length === 1, `one backup kept after it; got ${show(first)}`);

  // The graph changes: a node of the owner's more.
  const changed = JSON.parse(JSON.stringify(a.state()));
  SF.addNode(changed, ['ListItem'], { uuid: `39999:${k.pubkey}:a-new-note`, kind: 39999, pubkey: k.pubkey, name: 'a new note', created_at: 1700000001 });
  const b = run(changed, 'mg14-2');
  assert(b.req('mg14-2').status >= 400 && dumps(b) === 1, `the second attempt fails, after a fresh backup; got ${b.req('mg14-2').status}, ${dumps(b)} dump(s)`);
  const second = backupIds(backups);
  assert(second.length === 1 && second[0] !== first[0], `the first attempt's backup is gone and the second's kept: one backup; got ${show(second)} after ${show(first)}`);

  // The owner's node at the list's address goes, so seed-firmware can write the list.
  const fixed = JSON.parse(JSON.stringify(b.state()));
  const at = fixed.nodes.find((x) => x.props && x.props.uuid === k.swap(SF.installedGraphAddress()) && !x.labels.includes('NostrEventTag'));
  const tags = new Set(fixed.rels.filter((r) => r.from === at.eid).map((r) => r.to));
  fixed.nodes = fixed.nodes.filter((x) => x !== at && !tags.has(x.eid));
  fixed.rels = fixed.rels.filter((r) => r.from !== at.eid && r.to !== at.eid && !tags.has(r.from) && !tags.has(r.to));
  const c = run(fixed, 'mg14-3');
  const r = c.req('mg14-3');
  assert(r.status === 200 && r.body.data.state === 'done' && dumps(c) === 1, `the third attempt is done, after a fresh backup; got ${r.status} ${show(r.body).slice(0, 300)}, ${dumps(c)} dump(s)`);
  const third = backupIds(backups);
  assert(third.length === 1 && !second.includes(third[0]) && r.body.data.backup === third[0], `the failed attempt's backup is gone, and the run names the one it took; got ${show(third)}, the answer ${show(r.body.data.backup)}`);
  const failed = migrateRuns(backups).filter((x) => x.outcome === 'failed').sort((x, y) => String(x.finishedAt).localeCompare(String(y.finishedAt)));
  assert(failed.length === 2 && failed.every((x) => x.backupDeleted && x.backupDeleted.by), `both failed runs' records say their backup was deleted, and by which run; got ${show(failed.map((x) => x.backupDeleted))}`);
  const own = migrateRuns(backups).find((x) => x.outcome === 'done');
  assert(own && own.backup === third[0] && own.result && own.result.backup === third[0], `its run record names its own backup; got ${show(own && { backup: own.backup, result: own.result && own.result.backup })}`);
  assert(lockFree(c), 'the lifecycle lock is released');
});

test('MG15 [AC8; review round 2, R2-1, and the commit case]: which backups an attempt deletes before its own: those of the failed attempts since the last done one, but never the first one still there from an attempt that may have written', async () => {
  const out = H.inChild((ctx) => (async () => {
    const fs = require('fs');
    const path = require('path');
    const dir = process.env.TAPESTRY_BACKUPS_DIR;
    const M = ctx.req('src/operations/catalog/lifecycle/_migrations.js');
    const write = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v)); };
    const backup = (id, note) => write(path.join(dir, id, 'manifest.json'), { id, note });
    const runFile = (runId, fields) => write(path.join(dir, '.runs', `${runId}.json`), { runId, op: 'migrate', ...fields });
    const LIST = 'installed-firmware-list';
    const NOTE = `Before lifecycle migrate ${LIST}`;
    const A = '20261201T000001Z-aaaaaaaa';
    const B = '20261202T000001Z-bbbbbbbb';
    const C = '20261203T000001Z-cccccccc';
    const at = (d) => `2026-12-0${d}T00:00:02Z`;
    const ask = () => (typeof M.failedAttemptBackups === 'function' ? M.failedAttemptBackups(LIST) : { missing: true });
    const answers = {};
    const reset = () => fs.rmSync(dir, { recursive: true, force: true });
    // 1. The last attempt failed having written nothing, its backup whole: that one goes.
    reset(); backup(A, NOTE); runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true });
    answers.nothing = ask();
    // 2. The last attempt failed and may have written (it failed after seed-firmware's commit): its backup stays.
    reset(); backup(A, NOTE); runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A });
    answers.mayHave = ask();
    // 3. An earlier attempt failed, the last one was done (K1, K4): none.
    reset(); backup(A, NOTE); backup(B, NOTE);
    runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true });
    runFile('r2', { migration: LIST, outcome: 'done', finishedAt: at(2), backup: B, result: { backup: B } });
    answers.done = ask();
    // 4. Another migration's failed attempt (K3): none.
    reset(); backup(A, NOTE); runFile('r1', { migration: 'tapestry-keys', outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true });
    answers.other = ask();
    // 5. The failed attempt's backup is gone (K2): none.
    reset(); runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true });
    answers.gone = ask();
    // 6. Its backup's note isn't this migration's: none.
    reset(); backup(A, 'Before something else'); runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true });
    answers.note = ask();
    // 7. A run still going, with no outcome, after the failed one: the failed one's goes.
    reset(); backup(A, NOTE); runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true });
    runFile('r2', { migration: LIST, startedAt: at(3) });
    answers.going = ask();
    // 8. Its backup was deleted once already, and a backup of that id is back (an upload): none.
    reset(); backup(A, NOTE); runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true, backupDeleted: { by: 'r2', at: at(2) } });
    answers.deleted = ask();
    // 9. Three failures: the first may have written, the second wrote nothing, the third may have written. The first's
    // stays; the two after it go.
    reset(); backup(A, NOTE); backup(B, NOTE); backup(C, NOTE);
    runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A });
    runFile('r2', { migration: LIST, outcome: 'failed', finishedAt: at(2), backup: B, wroteNothing: true });
    runFile('r3', { migration: LIST, outcome: 'failed', finishedAt: at(3), backup: C });
    answers.chain = ask();
    // 10. The first attempt wrote nothing and its backup went; the second may have written: its backup stays.
    reset(); backup(B, NOTE);
    runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A, wroteNothing: true, backupDeleted: { by: 'r2', at: at(2) } });
    runFile('r2', { migration: LIST, outcome: 'failed', finishedAt: at(2), backup: B });
    answers.later = ask();
    // 11. An interrupted attempt (its process gone mid-run) may have written: its backup stays; a failed one after it goes.
    reset(); backup(A, NOTE); backup(B, NOTE);
    runFile('r1', { migration: LIST, outcome: 'interrupted', finishedAt: at(1), backup: A });
    runFile('r2', { migration: LIST, outcome: 'failed', finishedAt: at(2), backup: B });
    answers.interrupted = ask();
    // 12. The first attempt that may have written has lost its backup: the next one that may have written keeps its.
    reset(); backup(B, NOTE); backup(C, NOTE);
    runFile('r1', { migration: LIST, outcome: 'failed', finishedAt: at(1), backup: A });
    runFile('r2', { migration: LIST, outcome: 'failed', finishedAt: at(2), backup: B });
    runFile('r3', { migration: LIST, outcome: 'failed', finishedAt: at(3), backup: C });
    answers.firstGone = ask();
    // Which migrations delete a failed attempt's backup: the list's alone.
    answers.which = M.names().filter((n) => M.byName(n).oneFailedBackup === true);
    return answers;
  })(), { state: H.empty() });
  const none = { keep: null, remove: [] };
  const want = {
    nothing: { keep: null, remove: [{ runId: 'r1', backup: '20261201T000001Z-aaaaaaaa' }] },
    mayHave: { keep: '20261201T000001Z-aaaaaaaa', remove: [] },
    done: none, other: none, gone: none, note: none,
    going: { keep: null, remove: [{ runId: 'r1', backup: '20261201T000001Z-aaaaaaaa' }] },
    deleted: none,
    chain: { keep: '20261201T000001Z-aaaaaaaa', remove: [{ runId: 'r2', backup: '20261202T000001Z-bbbbbbbb' }, { runId: 'r3', backup: '20261203T000001Z-cccccccc' }] },
    later: { keep: '20261202T000001Z-bbbbbbbb', remove: [] },
    interrupted: { keep: '20261201T000001Z-aaaaaaaa', remove: [{ runId: 'r2', backup: '20261202T000001Z-bbbbbbbb' }] },
    firstGone: { keep: '20261202T000001Z-bbbbbbbb', remove: [{ runId: 'r3', backup: '20261203T000001Z-cccccccc' }] },
    which: ['installed-firmware-list'],
  };
  assert(JSON.stringify(out) === JSON.stringify(want), `failedAttemptBackups: want ${show(want)}; got ${show(out)}`);
});

test('MG16 [AC8; the commit case]: attempts that fail after seed-firmware\'s transaction committed keep the first attempt\'s backup; each later attempt deletes the one before it, so at most two are kept, and one that is done keeps the first', async () => {
  const k = await rekeyed(JSON.parse(JSON.stringify(await SF.todayState())), 'mg16-keys-');
  const backups = path.join(fs.mkdtempSync(path.join(S.base(), 'mg16-store-')), 'backups');
  const env = { ...k.env, TAPESTRY_BACKUPS_DIR: backups };
  // seed-firmware's rules check, which runs once its transaction has committed, throws.
  const pre = path.join(fs.mkdtempSync(path.join(S.base(), 'mg16-pre-')), 'rules-check-throws.js');
  fs.writeFileSync(pre, [
    "'use strict';",
    `const S = require(require('path').join(${show(ROOT)}, 'src/operations/catalog/lifecycle/_seed.js'));`,
    "S.rulesCheck = async () => { throw new Error('the rules check broke after the write'); };",
  ].join('\n'));
  const run = (state, id, broken) => H.opsRun({ state, env, firmwareList: false, firmwareFolder: SF.copyFirmware(), lifecycle: { graph: KEYED() }, label: `${id}-`, requests: [migrate(id)], ...(broken ? { preload: [pre] } : {}) });
  // The list the failed attempt committed goes again, so the next attempt has something to write and takes a backup.
  const listGone = (st) => {
    const out = JSON.parse(JSON.stringify(st));
    const at = out.nodes.find((x) => x.props && x.props.uuid === k.swap(SF.installedGraphAddress()) && !x.labels.includes('NostrEventTag'));
    assert(at, 'the failed attempt committed the list');
    const tags = new Set(out.rels.filter((r) => r.from === at.eid).map((r) => r.to));
    out.nodes = out.nodes.filter((x) => x !== at && !tags.has(x.eid));
    out.rels = out.rels.filter((r) => r.from !== at.eid && r.to !== at.eid && !tags.has(r.from) && !tags.has(r.to));
    return out;
  };

  const a = run(k.state, 'mg16-1', true);
  assert(a.req('mg16-1').status >= 400 && dumps(a) === 1, `the first attempt fails after its commit; got ${a.req('mg16-1').status} ${show(a.req('mg16-1').body).slice(0, 300)}, ${dumps(a)} dump(s)`);
  const first = backupIds(backups);
  assert(first.length === 1, `its backup is kept; got ${show(first)}`);

  const b = run(listGone(a.state()), 'mg16-2', true);
  assert(b.req('mg16-2').status >= 400 && dumps(b) === 1, `the second attempt fails after its commit too; got ${b.req('mg16-2').status}, ${dumps(b)} dump(s)`);
  const second = backupIds(backups);
  assert(second.length === 2 && second.includes(first[0]), `the first attempt's backup survives, beside the second's; got ${show(second)}`);

  const c = run(listGone(b.state()), 'mg16-3', true);
  assert(c.req('mg16-3').status >= 400 && dumps(c) === 1, `the third attempt fails after its commit; got ${c.req('mg16-3').status}`);
  const third = backupIds(backups);
  const secondOwn = second.find((x) => x !== first[0]);
  assert(third.length === 2 && third.includes(first[0]) && !third.includes(secondOwn), `the first's and the third's are kept, the second's pruned; got ${show(third)} after ${show(second)}`);

  const d = run(listGone(c.state()), 'mg16-4', false);
  const r = d.req('mg16-4');
  assert(r.status === 200 && r.body.data.state === 'done', `the fourth attempt is done; got ${r.status} ${show(r.body).slice(0, 300)}`);
  const fourth = backupIds(backups);
  assert(fourth.length === 2 && fourth.includes(first[0]) && fourth.includes(r.body.data.backup) && r.body.data.backup !== first[0], `the first attempt's backup and the done run's own are kept; got ${show(fourth)}, the answer ${show(r.body.data.backup)}`);
  const recs = migrateRuns(backups).filter((x) => x.outcome === 'failed');
  assert(recs.length === 3 && recs.every((x) => !x.wroteNothing), `no failed record says it wrote nothing; got ${show(recs.map((x) => x.wroteNothing))}`);
  assert(lockFree(d), 'the lifecycle lock is released');
});

module.exports = { run: () => S.run() };

if (require.main === module) {
  module.exports.run().then((r) => process.exit(r.fail ? 1 : 0));
}
