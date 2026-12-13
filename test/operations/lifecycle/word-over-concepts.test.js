'use strict';
/**
 * lifecycle migrate word-over-concepts: each own concept's superset goes under word's, where word's superset doesn't
 * reach it already — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md (AC10 to
 *          AC15)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0104-a-concepts-superset-goes-under-words.md
 *          (Decisions 12 and 13)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.test-plan.md
 *          (WM1 to WM15)
 *
 * Stack-free. The route and the job run in a child process (test/helpers/operationsHarness.js) against a temporary
 * instance (test/helpers/lifecycleFakes.js), whose fake graph database runs every query that names a class-thread
 * relationship through test/helpers/cypherEngine.js over the graph's `concepts` (test/helpers/conceptGraph.js's seeds).
 * The entry's plan and apply are also called directly, in a child process over the same fake system, so a suite can
 * read each statement and make another write commit before a batch (failures.beforeConceptWrite). R10 is judged by
 * test/helpers/r10.js, which word-link.test.js's WL0 holds to the engine's answers.
 *
 *   WM1  status lists five migrations (story #127 adds the fifth), the fourth word-over-concepts, requiring tapestry-keys
 *        and installed-firmware-list
 *   WM2  asked before tapestry-keys: run-tapestry-keys-first, nothing written
 *   WM3  an unknown migration's refusal names all four
 *   WM4  plan over SEED: not applied, the links to add, a backup, the first twenty by name
 *   WM5  apply over SEED: one link from word's superset to each; the elements keep R10
 *   WM6  over WORDS: stray, which word's superset reaches through pet's, gets no link
 *   WM7  through lifecycle migrate: done, a backup named, the count in words
 *   WM8  over WORDS: no link to bare, odd, theirs or the firmware concept; the counts left out
 *   WM9  applied: plan, then lifecycle migrate already-applied with no write; then WL24's graph needs one link
 *   WM10 status after the run: applied, with its last run
 *   WM11 1,200 supersets: three batches, each locked in tapestryKey order before it reads and merges
 *   WM12 a concept deleted before its batch: done, one fewer linked, nothing dangling
 *   WM13 a superset linked before its batch: counted alreadyReached, one link only
 *   WM14 no word concept: applied, details.word null; migrate already-applied naming lifecycle seed-firmware
 *   WM15 no assistant key: the same
 *   WM16 every statement takes each node once after a variable-length walk, tests no EXISTS over one, and matches a
 *        node by its key or its address on TapestryNode (review findings 1 and 2)
 *   WM17 a superset above word's superset is left out as would-loop, in the plan and in a batch (review finding 4)
 *   WM18 word's allowed list of wordTypes: the plan is the plan with no list, with no count of it and no note, since the
 *        fit readers set the list aside (ADR 0104 Decision 20, the owner's ruling on question 1)
 *   WM19 the report: its words, a concept with no superset, the first twenty, and its progress (review finding 12)
 *   WM20 firmware with no installed-firmware list: run-tapestry-keys-first naming installed-firmware-list, nothing
 *        written, rather than already-applied (a default for the owner to review)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const F = require('../../helpers/lifecycleFakes');
const C = require('../../helpers/conceptGraph');

const ROOT = F.ROOT;
const NAME = 'word-over-concepts';
const ROUTE = '/api/tapestry/lifecycle/migrate';
const STATUS = '/api/tapestry/lifecycle/status';
const MIGRATIONS = path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js');
const { show } = F;
const assert = F.assert;
const S = F.suite('lifecycle migrate word-over-concepts');
const { test } = S;
const TA = C.TA;
const PROP = 'IS_A_SUPERSET_OF';
const copy = (x) => JSON.parse(JSON.stringify(x));

/** test/helpers/r10.js, which the build adds (ADR 0104 Decision 17). */
function R10() {
  const file = path.join(ROOT, 'test/helpers/r10.js');
  assert(fs.existsSync(file), 'test/helpers/r10.js does not exist yet (ADR graph-operations-first-slice/0104 Decision 17)');
  return require(file);
}
/** The entry, which the build adds (ADR 0104 Decision 12). */
function entry() {
  const m = require(MIGRATIONS).byName(NAME);
  assert(m, `${NAME} is not among lifecycle/_migrations.js's entries yet (ADR graph-operations-first-slice/0104 Decision 12)`);
  return m;
}

// ── reading a concept graph ──
const nodeOf = (s, key) => s.nodes.find((n) => n.props.tapestryKey === key) || null;
const eidOf = (s, key) => (nodeOf(s, key) || {}).eid;
const keyOfEid = (s, eid) => (s.nodes.find((n) => n.eid === eid) || { props: {} }).props.tapestryKey;
const headerAt = (s, slug) => s.nodes.find((n) => n.props.uuid === `39998:${TA}:${slug}`) || null;
const supersetOf = (s, headerKey) => keyOfEid(s, (s.rels.find((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === eidOf(s, headerKey)) || {}).to);
const linkCount = (s, from, to) => s.rels.filter((r) => r.type === PROP && r.from === eidOf(s, from) && r.to === eidOf(s, to)).length;
const cutLinks = (s, from, to) => { s.rels = s.rels.filter((r) => !(r.type === PROP && r.from === eidOf(s, from) && r.to === eidOf(s, to))); return s; };
const wordSuperset = (s) => supersetOf(s, headerAt(s, 'word').props.tapestryKey);
/** The nodes HAS_ELEMENT reaches from a superset and the sets below it. */
function elementsUnder(s, supKey) {
  const seen = new Set([eidOf(s, supKey)]);
  const q = [eidOf(s, supKey)];
  const out = new Set();
  while (q.length) {
    const x = q.shift();
    for (const r of s.rels) {
      if (r.from !== x) continue;
      if (r.type === PROP && !seen.has(r.to)) { seen.add(r.to); q.push(r.to); }
      if (r.type === 'HAS_ELEMENT') out.add(keyOfEid(s, r.to));
    }
  }
  return [...out];
}
const r10Of = (s, nodes) => R10().r10Breaks(s, { word: headerAt(s, 'word').props.tapestryKey, jsonSchema: headerAt(s, 'json-schema').props.tapestryKey, nodes });
const OWED = ['beagle', 'cat', 'bird', 'mouse', 'goal'];
const LEFT = (o = {}) => ({ firmware: 0, 'no-json-schema': 0, 'no-superset': 0, 'would-loop': 0, ...o });

// ── the entry called directly, in a child ──
let N = 0;
/**
 * Run `steps` ('plan' or 'apply', each apply taking the plan before it) of the entry over `concepts`, through
 * lifecycleFakes.js's fake system, in a child process. `failures` go into the fake's state. { results, log, concepts }.
 */
function direct(concepts, steps, { failures = {}, assistant = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `word-over-concepts-${N++}-`));
  const state = path.join(dir, 'state.json');
  F.newFakeState(state, { graph: F.nodeGraph({ nodes: [], schema: F.migratedSchema(), concepts }), failures });
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `
'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const F = require(ROOT + '/test/helpers/lifecycleFakes.js');
const M = require(ROOT + '/src/operations/catalog/lifecycle/_migrations.js');
(async () => {
  const m = M.byName(${JSON.stringify(NAME)});
  if (!m) return { missing: true };
  const system = F.fakeSystem(${JSON.stringify(state)});
  const results = [];
  let plan = null;
  for (const step of ${JSON.stringify(steps)}) {
    if (step === 'plan') { plan = await m.plan(system); results.push({ step, plan }); }
    else { const progress = []; const report = await m.apply(plan, system, (p) => progress.push(p)); results.push({ step, report, progress, words: m.describe(report) }); }
  }
  const s = F.readState(${JSON.stringify(state)});
  return { results, log: s.log.filter((e) => e.call === 'cypher'), concepts: s.graph.concepts };
})().then((out) => process.stdout.write('RESULT:' + JSON.stringify(out))).catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })));
`);
  const env = { ...process.env, HOME: dir, TAPESTRY_BACKUPS_DIR: path.join(dir, 'backups'), TAPESTRY_SECURE_KEYS_DIR: path.join(dir, 'keys'), BRAINSTORM_CONF_PATH: path.join(dir, 'brainstorm.conf'), TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb') };
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, '');
  if (assistant) env.TA_PUBKEY = TA; else delete env.TA_PUBKEY;
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 256 * 1024 * 1024, timeout: 600000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.crashed, `the child ran; got ${out.crashed}`);
  assert(!out.missing, `${NAME} is not among lifecycle/_migrations.js's entries yet (ADR graph-operations-first-slice/0104 Decision 12)`);
  return out;
}
const stepOf = (out, i) => out.results[i];
const writesOf = (log) => log.filter((e) => e.what === 'concepts' && e.write === true);

// ── seeds ──
let SEEDS = null;
async function seeds() {
  if (SEEDS) return SEEDS;
  const seed = await C.seedConcepts();
  const words = await C.seedConcepts({ wordLinks: true });
  const noWord = await C.seedConcepts({ without: ['word'] });
  // Each with the installed-firmware list every install leaves since story graph-operations-first-slice #110 (ADR 0110
  // Decisions 1 and 7): the reader's list says which concepts are firmware's, as the firmware folder's files did.
  const listed = (st) => C.withWordsList(copy(st));
  SEEDS = { seed: listed(seed.state), seedKeys: seed.keys, words: listed(words.state), wordKeys: words.keys, noWord: listed(noWord.state) };
  return SEEDS;
}
const owedSupersets = (s, keys) => OWED.map((n) => supersetOf(s, keys[n]));

/** SEED with `n` more own concepts, each a header, a superset and a JSON schema node in the JSON schema concept. */
function withMany(state, n) {
  const s = copy(state);
  const js = supersetOf(s, headerAt(s, 'json-schema').props.tapestryKey);
  const add = (labels, props) => { const node = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { pubkey: TA, tapestryKey: crypto.randomUUID(), ...props } }; s.nodes.push(node); return node; };
  const rel = (a, type, b) => s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} });
  const supers = [];
  for (let i = 0; i < n; i++) {
    const name = `thing ${String(i).padStart(4, '0')}`;
    const h = add(['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${TA}:thing-${i}`, name });
    const sup = add(['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${TA}:thing-${i}-superset`, name: `superset for the concept of ${name}` });
    const j = add(['NostrEvent', 'ListItem', 'JSONSchema'], { uuid: `39999:${TA}:thing-${i}-schema`, name: `JSON schema for ${name}` });
    rel(h, 'IS_THE_CONCEPT_FOR', sup);
    rel(j, 'IS_THE_JSON_SCHEMA_FOR', h);
    rel(s.nodes.find((x) => x.props.tapestryKey === js), 'HAS_ELEMENT', j);
    supers.push(sup.props.tapestryKey);
  }
  return { state: s, supers };
}

// ── the route, on the lifecycle fake ──
const migrate = (id, migration = NAME) => ({ id, method: 'POST', url: ROUTE, caller: 'owner', body: { migration } });
const status = (id) => ({ id, method: 'GET', url: STATUS, caller: 'owner' });
/** The concepts made by the instance's own assistant: the seed's TA becomes the instance's key (its backup checks it). */
const asInstance = (inst) => {
  const st = F.readState(inst.state);
  st.graph.concepts = JSON.parse(JSON.stringify(st.graph.concepts).split(TA).join(inst.identity.pubkey));
  F.writeState(inst.state, st);
};
const migratedWith = (concepts) => F.nodeGraph({ nodes: [{ labels: ['NostrEvent', 'TapestryNode'], key: '00000000-0000-4000-8000-000000000001', id: 'e-1', uuid: 'e-1', tags: 1 }], relationships: 1, schema: F.migratedSchema(), concepts });
const conceptLog = (inst) => F.calls(inst.state, 'cypher').filter((e) => e.what === 'concepts' || e.what === 'concepts-meanwhile');
function migrationOf(data, name) {
  const m = data && data.migrations;
  assert(m && m.known === true && Array.isArray(m.migrations), `status's migrations part; got ${show(m)}`);
  return m.migrations.find((x) => x.name === name) || null;
}
function refused(run, id, status_, code) {
  const r = F.pick(run, id);
  assert(r.status === status_ && r.body && r.body.code === code, `'${id}' is refused ${status_} ${code}; got ${r.status} ${show(r.body).slice(0, 500)}`);
  return r.body;
}
async function routeRun() {
  const { seed } = await seeds();
  return S.setup('route', {
    instance: { graph: migratedWith(seed) },
    before: asInstance,
    scenario: () => ({ requests: [status('before'), migrate('run'), migrate('again'), status('after'), migrate('unknown', 'copy-names')] }),
  });
}

// ── AC10 ──
test('WM1 [AC10]: lifecycle status lists five migrations in order, the fourth word-over-concepts, requiring tapestry-keys and installed-firmware-list', async () => {
  const { run } = await routeRun();
  const d = S.okData(run, 'before');
  const names = d.migrations.migrations.map((m) => m.name);
  // Story graph-operations-first-slice #110's installed-firmware-list comes before it; story #127's
  // properties-sets-are-sets after it (ADR graph-operations-first-slice/0127 Decision 6).
  assert(show(names) === show(['tapestry-keys', 'event-less-nodes', 'installed-firmware-list', NAME, 'properties-sets-are-sets']), `five, in order; got ${show(names)}`);
  const w = migrationOf(d, NAME);
  assert(show(w.requires) === show(['tapestry-keys', 'installed-firmware-list']) && w.applied === false && w.lastRun === null, `requires tapestry-keys and installed-firmware-list, not applied, never run; got ${show(w)}`);
});

test('WM2 [AC10]: asked while tapestry-keys isn\'t applied: run-tapestry-keys-first, naming it; nothing written', async () => {
  const { seed } = await seeds();
  const { inst, run } = await S.setup('too-soon', {
    instance: { graph: F.nodeGraph({ nodes: [{ labels: ['NostrEvent'], key: null, id: 'e-1', uuid: 'e-1', tags: 1 }], relationships: 1, concepts: seed }) },
    before: asInstance,
    scenario: () => ({ requests: [migrate('too-soon')] }),
  });
  const b = refused(run, 'too-soon', 409, 'run-tapestry-keys-first');
  assert(/tapestry-keys/.test(String(b.error)), `it names tapestry-keys; got ${show(b.error)}`);
  assert(!conceptLog(inst).some((e) => e.write), 'nothing written to the concepts');
  assert(F.backupIds(inst.backupsDir).length === 0, 'no backup');
});

// ── installed-firmware-list first (a default for the owner to review; ADR 0104's implementation notes) ──
test('WM20 [AC10]: firmware with no installed-firmware list: run-tapestry-keys-first, naming installed-firmware-list and its command; nothing written, no backup', async () => {
  // SEED as an install before story graph-operations-first-slice #110 leaves it: firmware's concepts and no list. The
  // reader then takes every concept for firmware's (ADR 0110 Decision 5), so without the requirement the survey owes
  // nothing and the migration would answer already-applied.
  const seed = (await C.seedConcepts()).state;
  const { inst, run } = await S.setup('unlisted', {
    instance: { graph: migratedWith(copy(seed)) },
    before: asInstance,
    scenario: () => ({ requests: [migrate('unlisted')] }),
    // The reader reads the lifecycle fake's graph, so it finds firmware there and no list: the state unlisted. (Only
    // migrate is asked: lifecycle status's firmware part reads through Neo4j's own driver, which this run has none of.)
    harness: { firmwareLoad: 'through-graph' },
  });
  const b = refused(run, 'unlisted', 409, 'run-tapestry-keys-first');
  assert(/installed-firmware-list/.test(String(b.error)) && String(b.error).includes('tapestry lifecycle migrate --migration installed-firmware-list'), `it names installed-firmware-list and the command; got ${show(b.error)}`);
  assert(!conceptLog(inst).some((e) => e.write), 'nothing written to the concepts');
  assert(F.backupIds(inst.backupsDir).length === 0, 'no backup');
  // The declaration's refusal says so.
  delete require.cache[require.resolve(path.join(ROOT, 'src/operations/catalog/lifecycle/migrate.js'))];
  const decl = require(path.join(ROOT, 'src/operations/catalog/lifecycle/migrate.js'));
  const when = ((decl.refusals || []).find((r) => r.code === 'run-tapestry-keys-first') || {}).when;
  assert(/word-over-concepts[^.]*installed-firmware-list/.test(String(when)), `run-tapestry-keys-first's when says word-over-concepts also needs installed-firmware-list; got ${show(when)}`);
});

test('WM3 [AC10]: an unknown migration\'s refusal names all four', async () => {
  const { run } = await routeRun();
  const b = refused(run, 'unknown', 400, 'unknown-migration');
  for (const n of ['tapestry-keys', 'event-less-nodes', 'installed-firmware-list', NAME]) assert(String(b.error).includes(n), `it names ${n}; got ${show(b.error)}`);
});

// ── AC11 ──
test('WM4 [AC11]: plan over SEED: not applied, five links, a backup needed, the five by name; the firmware concepts word doesn\'t reach counted', async () => {
  const { seed } = await seeds();
  const out = direct(seed, ['plan']);
  const p = stepOf(out, 0).plan;
  assert(p.applied === false && p.changes && p.changes.links === 5 && p.needsBackup === true, `not applied, five links, a backup; got ${show(p)}`);
  assert(p.details && p.details.word === wordSuperset(seed), `details.word is word's superset; got ${show(p.details)}`);
  assert(show(p.details.unreached) === show(['beagle', 'bird', 'cat', 'mouse', 'tapestry owner goal']), `the first twenty by name; got ${show(p.details.unreached)}`);
  assert(show(p.details.leftOut) === show(LEFT({ firmware: 11 })), `left out: firmware's eleven word doesn't reach; got ${show(p.details.leftOut)}`);
  assert(writesOf(out.log).length === 0, 'plan writes nothing');
});

test('WM5 [AC11; W4 to W3]: apply over SEED: each owed superset gets one link from word\'s; linked 5; the elements break R10 before and none after', async () => {
  const { seed, seedKeys } = await seeds();
  const out = direct(seed, ['plan', 'apply']);
  const r = stepOf(out, 1).report;
  assert(r.linked === 5 && r.alreadyReached === 0, `linked 5, none reached meanwhile; got ${show(r)}`);
  const after = out.concepts;
  const word = wordSuperset(seed);
  for (const sup of owedSupersets(seed, seedKeys)) assert(linkCount(after, word, sup) === 1, `one link from word's superset to ${sup}`);
  const els = owedSupersets(seed, seedKeys).flatMap((sup) => elementsUnder(seed, sup));
  assert(els.length >= 1, `the owed concepts have elements; got ${els.length}`);
  assert(show(r10Of(seed, els)) === show(els), `before, each breaks R10; got ${show(r10Of(seed, els))}`);
  assert(r10Of(after, els).length === 0, `after, none; got ${show(r10Of(after, els))}`);
});

test('WM6 [AC11; W6]: over WORDS, stray, reached through pet\'s superset, gets no link and isn\'t counted', async () => {
  const { words, wordKeys } = await seeds();
  const out = direct(words, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  assert(p.changes.links === 5 && !p.details.unreached.includes('stray'), `the five owed, stray not among them; got ${show(p)}`);
  assert(linkCount(out.concepts, wordKeys.supersets.word, wordKeys.wordSupersets.stray) === 0, 'no link to stray\'s superset');
});

test('WM7 [AC11]: lifecycle migrate word-over-concepts: done, a backup named, the count in words', async () => {
  const { run, inst } = await routeRun();
  const d = S.okData(run, 'run');
  assert(d.migration === NAME && d.state === 'done' && typeof d.backup === 'string' && d.backup.length > 0, `done, a backup named; got ${show(d).slice(0, 500)}`);
  assert(/\b5\b|five/i.test(d.note) && /word/.test(d.note), `the note gives the count in words; got ${show(d.note)}`);
  assert(d.report && d.report.linked === 5, `the report: linked 5; got ${show(d.report)}`);
  assert(writesOf(conceptLog(inst)).length >= 1, 'the run wrote the links');
});

// ── AC12 ──
test('WM8 [AC12; W11, W12]: over WORDS: no link to bare, odd, theirs or dog; firmware 1 and no-json-schema 2; applied after; odd\'s element keeps R10', async () => {
  const { words, wordKeys } = await seeds();
  const out = direct(words, ['plan', 'apply', 'plan']);
  const r = stepOf(out, 1).report;
  assert(show(r.leftOut) === show(LEFT({ firmware: 1, 'no-json-schema': 2 })), `left out: firmware 1, no-json-schema 2; got ${show(r.leftOut)}`);
  for (const n of ['bare', 'odd', 'theirs', 'dog']) assert(linkCount(out.concepts, wordKeys.supersets.word, wordKeys.wordSupersets[n]) === 0, `no link to ${n}'s superset`);
  assert(stepOf(out, 2).plan.applied === true, 'plan then answers applied');
  const odd = wordKeys.wordElements.odd;
  assert(r10Of(words, [odd]).length === 0 && r10Of(out.concepts, [odd]).length === 0, 'odd\'s element keeps R10 before and after (W12)');
});

// ── AC13 ──
test('WM9 [AC13]: after a run, plan answers applied, no links, no backup; lifecycle migrate already-applied with no write; WL24\'s graph needs one link, and apply adds it', async () => {
  const { seed, words, wordKeys } = await seeds();
  const out = direct(seed, ['plan', 'apply', 'plan']);
  const p = stepOf(out, 2).plan;
  assert(p.applied === true && p.changes.links === 0 && p.needsBackup === false, `applied, none, no backup; got ${show(p)}`);
  const { run, inst } = await routeRun();
  const d = S.okData(run, 'again');
  assert(d.state === 'already-applied' && d.backup === null && d.runId === null, `already-applied, no backup, no run; got ${show(d).slice(0, 400)}`);
  const log = conceptLog(inst);
  const firstDone = log.map((e, i) => (e.write ? i : -1)).filter((i) => i >= 0).pop();
  void firstDone;
  assert(F.backupIds(inst.backupsDir).length === 1, `one backup, the first run's; got ${F.backupIds(inst.backupsDir).length}`);
  // WL24's graph: WORDS, migrated, then Shelf taken from under pet's superset. In WORDS Shelf is also under firmware
  // set's superset, which word's reaches, so that link is taken out too, and nested falls outside.
  const first = direct(words, ['plan', 'apply']);
  const shelfOut = cutLinks(cutLinks(copy(first.concepts), wordKeys.wordSupersets.pet, wordKeys.shelf), wordKeys.supersets.set, wordKeys.shelf);
  const again = direct(shelfOut, ['plan', 'apply']);
  const p2 = stepOf(again, 0).plan;
  assert(p2.applied === false && p2.changes.links === 1 && show(p2.details.unreached) === show(['nested']), `one link, nested's; got ${show(p2)}`);
  assert(stepOf(again, 1).report.linked === 1 && linkCount(again.concepts, wordKeys.supersets.word, wordKeys.wordSupersets.nested) === 1, 'apply adds that one');
});

test('WM10 [AC13]: lifecycle status after the run shows word-over-concepts applied, with its last run', async () => {
  const { run } = await routeRun();
  const id = S.okData(run, 'run').backup;
  const w = migrationOf(S.okData(run, 'after'), NAME);
  assert(w && w.applied === true && w.lastRun && w.lastRun.outcome === 'done' && w.lastRun.backup === id, `applied, its last run done with the backup; got ${show(w)}`);
});

// ── AC14 ──
test('WM11 [AC14]: 1,200 unreached supersets: three batches of at most 500, in tapestryKey order, each locking before it reads the reach again and merges', async () => {
  const { seed } = await seeds();
  const { state, supers } = withMany(seed, 1200);
  const out = direct(state, ['plan', 'apply']);
  const writes = writesOf(out.log);
  const all = [...supers, ...owedSupersets(seed, (await seeds()).seedKeys)].sort();
  assert(writes.length === 3, `three write statements, one a batch; got ${writes.length}`);
  const keys = writes.map((w) => w.keys || []);
  assert(show(keys.map((k) => k.length)) === show([500, 500, 205]), `500, 500 and 205; got ${show(keys.map((k) => k.length))}`);
  assert(show(keys.flat()) === show(all), 'the batches take the unreached supersets in tapestryKey order, each once');
  for (const w of writes) {
    const q = w.query;
    const lock = q.indexOf('tapestryLock');
    const reach = q.search(/IS_A_SUPERSET_OF\*0\.\./);
    const merge = q.indexOf('MERGE');
    assert(lock >= 0 && reach > lock && merge > reach, `the lock, then the reach read again, then the MERGE; got ${q}`);
  }
  assert(stepOf(out, 1).report.linked === 1205, `linked 1205; got ${show(stepOf(out, 1).report).slice(0, 300)}`);
});

test('WM12 [AC14]: a concept deleted after the plan and before its batch: done, linked one fewer, no link ends at a missing node', async () => {
  const { seed, seedKeys } = await seeds();
  const gone = seedKeys.cat;
  const drop = [gone, supersetOf(seed, gone)];
  const out = direct(seed, ['plan', 'apply'], { failures: { beforeConceptWrite: { drop } } });
  assert(out.log.some((e) => e.what === 'concepts-meanwhile'), 'the other write committed before the batch');
  const r = stepOf(out, 1).report;
  assert(r.linked === 4, `linked 4; got ${show(r)}`);
  const eids = new Set(out.concepts.nodes.map((n) => n.eid));
  assert(out.concepts.rels.every((x) => eids.has(x.from) && eids.has(x.to)), 'no relationship ends at a missing node');
});

test('WM13 [AC14]: a superset given its link after the plan: counted alreadyReached; one link, no second', async () => {
  const { seed, seedKeys } = await seeds();
  const word = wordSuperset(seed);
  const sup = supersetOf(seed, seedKeys.bird);
  const out = direct(seed, ['plan', 'apply'], { failures: { beforeConceptWrite: { link: [[word, sup]] } } });
  const r = stepOf(out, 1).report;
  assert(r.alreadyReached === 1 && r.linked === 4, `one already reached, four linked; got ${show(r)}`);
  assert(linkCount(out.concepts, word, sup) === 1, 'one link, no second');
});

// ── AC15 ──
test('WM14 [AC15]: with no word concept, plan answers applied, details.word null; lifecycle migrate already-applied, its note naming lifecycle seed-firmware; nothing written', async () => {
  const { noWord } = await seeds();
  const out = direct(noWord, ['plan']);
  const p = stepOf(out, 0).plan;
  assert(p.applied === true && p.details && p.details.word === null && /lifecycle seed-firmware/.test(String(p.note)), `applied, word null, a note; got ${show(p)}`);
  const { inst, run } = await S.setup('no-word', {
    instance: { graph: migratedWith(noWord) },
    before: asInstance,
    scenario: () => ({ requests: [migrate('no-word')] }),
  });
  const d = S.okData(run, 'no-word');
  assert(d.state === 'already-applied' && /lifecycle seed-firmware/.test(d.note), `already-applied, naming lifecycle seed-firmware; got ${show(d)}`);
  assert(!conceptLog(inst).some((e) => e.write), 'nothing written');
});

test('WM15 [AC15]: with no assistant key, the same: applied, details.word null, a note naming lifecycle seed-firmware', async () => {
  const { seed } = await seeds();
  const out = direct(seed, ['plan'], { assistant: false });
  const p = stepOf(out, 0).plan;
  assert(p.applied === true && p.details.word === null && /lifecycle seed-firmware/.test(String(p.note)), `applied, word null, a note; got ${show(p)}`);
  assert(writesOf(out.log).length === 0, 'nothing written');
});

// ── the review's findings ──
/** Each node pattern of `q` that names a key or an address in its map, with its labels. */
const keyed = (q) => [...String(q).matchAll(/\((\w*)((?::[\w|`]+)*)\s*\{\s*(tapestryKey|uuid)\s*:/g)].map((m) => ({ text: m[0], labels: m[2] }));

test('WM16 [AC14; review findings 1, 2]: every statement plan and apply send takes each node once after its variable-length walk, tests no EXISTS over one, and finds a node by its key or its address on TapestryNode', async () => {
  const { seed } = await seeds();
  const out = direct(seed, ['plan', 'apply']);
  const qs = out.log.filter((e) => e.what === 'concepts').map((e) => e.query);
  assert(qs.length >= 5 && qs.some((q) => /\bMERGE\b/.test(q)), `the plan's reads and a batch were logged; got ${qs.length}`);
  for (const q of qs) {
    assert(!/EXISTS\s*\{[^}]*\*\d*\.\./.test(q), `no EXISTS over a variable-length path, the shape ADR 0102 measured as unpruned; got ${q}`);
    if (/\*\d*\.\./.test(q)) assert(/\bDISTINCT\b/.test(q.slice(q.search(/\*\d*\.\./))), `each node taken once after the walk (DISTINCT); got ${q}`);
    const bad = keyed(q).filter((k) => !/TapestryNode/.test(k.labels));
    assert(!bad.length, `a node found by its key or address is matched on TapestryNode, where the key's rule and the address index are; got ${show(bad.map((k) => k.text))} in ${q}`);
  }
});

test('WM17 [AC11; review finding 4]: cat\'s superset above word\'s superset: left out as would-loop, no link written; and one that comes above it between the plan and its batch is left out the same way', async () => {
  const { seed, seedKeys } = await seeds();
  const word = wordSuperset(seed);
  const cat = supersetOf(seed, seedKeys.cat);
  const s = copy(seed);
  s.rels.push({ eid: s.nextEid++, type: PROP, from: eidOf(s, cat), to: eidOf(s, word), props: {} });
  const out = direct(s, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  assert(p.changes.links === 4 && !p.details.unreached.includes('cat'), `four links, cat not among them; got ${show(p)}`);
  assert(show(p.details.leftOut) === show(LEFT({ firmware: 11, 'would-loop': 1 })), `would-loop 1; got ${show(p.details.leftOut)}`);
  const r = stepOf(out, 1).report;
  assert(r.linked === 4 && r.leftOut['would-loop'] === 1 && linkCount(out.concepts, word, cat) === 0, `linked 4, no link to cat's superset; got ${show(r)}`);
  assert(/would close a loop/.test(stepOf(out, 1).words), `the words say why; got ${show(stepOf(out, 1).words)}`);
  const race = direct(seed, ['plan', 'apply'], { failures: { beforeConceptWrite: { link: [[cat, word]] } } });
  const rr = stepOf(race, 1).report;
  assert(race.log.some((e) => e.what === 'concepts-meanwhile') && rr.linked === 4 && rr.leftOut['would-loop'] === 1, `the batch leaves it out: linked 4, would-loop 1; got ${show(rr)}`);
  assert(linkCount(race.concepts, word, cat) === 0, 'no link to cat\'s superset, so no loop through word\'s');
});

/** SEED with a JSON schema node for word holding `allowed` as word.wordTypes' items.enum, and elements in cat and bird. */
function withAllowed(state, keys, allowed) {
  const s = copy(state);
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { pubkey: TA, tapestryKey: crypto.randomUUID(), ...props } }; s.nodes.push(n); return n; };
  const rel = (a, type, b) => s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} });
  const tag = (n, json) => rel(n, 'HAS_TAG', { eid: (s.nodes.push({ eid: s.nextEid++, labels: ['NostrEventTag'], props: { uuid: crypto.randomUUID(), type: 'json', value: JSON.stringify(json) } }), s.nextEid - 1) });
  if (allowed) {
    const js = add(['NostrEvent', 'ListItem', 'JSONSchema'], { uuid: `39999:${TA}:word-schema`, name: 'JSON schema for the concept of words' });
    tag(js, { word: { slug: 'json-schema-for-the-concept-of-words', wordTypes: ['word', 'jsonSchema'] }, jsonSchema: { type: 'object', properties: { word: { type: 'object', properties: { wordTypes: { type: 'array', items: { type: 'string', enum: allowed } } } } } } });
    rel(js, 'IS_THE_JSON_SCHEMA_FOR', headerAt(s, 'word'));
  }
  const el = (concept, name, types) => { const e = add(['NostrEvent', 'ListItem'], { uuid: `39999:${TA}:${name}`, name }); tag(e, { word: { slug: name, name, wordTypes: types } }); rel(nodeOf(s, supersetOf(s, keys[concept])), 'HAS_ELEMENT', e); return e; };
  el('cat', 'tom', ['word', 'cat']);
  el('bird', 'tweety', ['word', 'avian']);
  el('cat', 'listed', ['word']);
  return s;
}

test('WM18 [AC11; ADR 0104 Decision 20]: word\'s schema with an allowed list of wordTypes: the plan answers as with no list, with no count of the list, no count of misfits of word and no note', async () => {
  const { seed, seedKeys } = await seeds();
  const listed = stepOf(direct(withAllowed(seed, seedKeys, ['word', 'beagle']), ['plan']), 0).plan;
  const plain = stepOf(direct(withAllowed(seed, seedKeys, null), ['plan']), 0).plan;
  // tom (cat) and tweety (bird, avian) hold values off the list; the fit readers set it aside, so the plan says nothing of it.
  for (const [what, p] of [['with the list', listed], ['with no list', plain]]) {
    assert(!('allowedWordTypes' in p.details) && !('misfitsOfWord' in p.details) && p.note === undefined, `${what}: no allowedWordTypes, no misfitsOfWord, no note; got ${show(p)}`);
  }
  assert(show(listed) === show(plain), `the plan is the same with the list and without it; got ${show(listed)} beside ${show(plain)}`);
});

test('WM19 [AC11; review finding 12]: the report: its words name what was left out; a header with no superset counts as no-superset; twenty names shown and "and more"; progress reported to the end', async () => {
  const { words, seed } = await seeds();
  const out = direct(words, ['plan', 'apply']);
  const said = stepOf(out, 1).words;
  assert(/Left out, outside word's superset: 1 firmware's own; 2 with no JSON schema for an intension\./.test(said), `the words name what was left out; got ${show(said)}`);
  const s = copy(seed);
  s.nodes.push({ eid: s.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { pubkey: TA, tapestryKey: crypto.randomUUID(), uuid: `39998:${TA}:headless`, name: 'headless' } });
  const p = stepOf(direct(s, ['plan']), 0).plan;
  assert(show(p.details.leftOut) === show(LEFT({ firmware: 11, 'no-superset': 1 })), `no-superset 1, not no-json-schema; got ${show(p.details.leftOut)}`);
  const many = direct(withMany(seed, 30).state, ['plan', 'apply']);
  const r = stepOf(many, 1);
  assert(r.report.linked === 35 && r.report.first.length === 20 && /, and more\.$/.test(r.words.split('.')[0] + '.'), `twenty shown, and more; got ${show(r.report.first.length)} ${show(r.words)}`);
  const last = r.progress[r.progress.length - 1];
  assert(r.progress.length >= 2 && r.progress[0].done === 0 && last.done === 35 && last.of === 35, `progress from 0 to 35 of 35; got ${show(r.progress)}`);
});

module.exports = { run: () => S.run() };

if (require.main === module) {
  module.exports.run().then((r) => process.exit(r.fail ? 1 : 0));
}
