'use strict';
/**
 * lifecycle migrate properties-sets-are-sets: each concept's Properties Set becomes a real set — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/127-properties-set-is-a-real-set.md (AC3, AC4, AC5)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0127-properties-set-is-a-real-set.md (Decisions 1, 6,
 *          7 and 8)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/127-properties-set-is-a-real-set.test-plan.md (PM1 to
 *          PM20)
 *
 * Stack-free. The entry's plan and apply are called directly, in a child process, with a system whose cypher runs every
 * statement through test/helpers/cypherEngine.js over the graph (the migrations reach the graph through system.cypher
 * alone), src/lib/neo4j-driver.js stubbed to read the same graph (the derive step after each batch), and
 * src/lib/tapestry-store.js stubbed in memory. Nothing in the child opens Neo4j, the LMDB or the network: the conf and
 * the environment name a dead port besides. The route runs through test/helpers/lifecycleFakes.js, as
 * word-over-concepts.test.js runs its own. What "in line" means is read by test/helpers/propertiesSetGraph.js, from
 * Decision 1, never by the code under test.
 *
 * SEED is conceptGraph.js's seed with `wordLinks` (its WORDS: firmware's links among the twelve, word's superset over
 * property's and set's over properties-set's among them), with the installed-firmware list, without the twelve
 * other authors' header-only widgets, and with:
 *   - firmware's property and set concepts given a Properties Set and a primary property as firmware's target makes
 *     them (ListItem, not Set; the Properties Set an element of properties-set's superset);
 *   - beagle's tree: name and color under its primary property, shade under color, and oddball, a node that isn't a
 *     Property, under its primary property (outside the tree);
 *   - mouse's Properties Set already in line, by hand.
 * So 15 Properties Sets are judged (13 own concepts' and two of firmware's), 14 are owed (all but mouse's): 14 labels,
 * 14 links and 17 elements (beagle's four, and one primary property each for the other thirteen). Left out: other-author
 * 3 (nostr relay, the OTHER's; recipe, the owner's own key's; theirs, the OTHER's), no-properties-set 11 (firmware's ten
 * others and dog), would-loop 0.
 *
 *   PM0  SEED is what this header says, read by propertiesSetGraph.js: 15 judged, 14 owed, 17 elements missing (passes
 *        now: the fixture's own check)
 *   PM1  status lists five migrations, the fifth properties-sets-are-sets requiring tapestry-keys; unknown names all five
 *   PM2  plan over SEED: not applied, changes { labels 14, links 14, elements 17 }, a backup, leftOut, nothing written
 *   PM3  apply over SEED: each owed Properties Set in line (Decision 1's a, b, c); oddball not an element; one parent
 *        link each; mouse's untouched; the report's counts and the first twenty by name
 *   PM4  firmware's Properties Sets (property's, set's) are made in line too: firmware's concepts aren't left out
 *   PM5  left out: other authors' Properties Sets, and concepts with none, get nothing
 *   PM6  a second run: plan applied, no changes, no backup; apply writes nothing
 *   PM7  nothing the owner made is lost: every node, label, property and relationship of SEED is still there (BIBLE §30)
 *   PM8  an extra: a HAS_ELEMENT from a Properties Set to a node outside its tree is counted, and kept
 *   PM9  two Properties Sets for one concept: each made in line; details.twoPropertiesSets counts the concept
 *   PM10 would-loop: a Properties Set that is also a Superset, and one above property's superset, are left out, nothing
 *        written to either
 *   PM11 a graph in Option 1b's shape (property's superset with no direct link to a property) reads as applied, as does
 *        1a's (with one to each)
 *   PM12 no property concept, or no assistant key: applied, details.property null, a note naming lifecycle seed-firmware
 *   PM13 a Properties Set deleted after the plan and before its batch: done, nothing dangling, the rest in line
 *   PM14 450 owed Properties Sets: all made in line; each write statement locks before it merges
 *   PM15 every statement takes each node once after a variable-length walk and matches a node found by its key or
 *        address on TapestryNode
 *   PM16 after apply, the derive step has a cached entry for each changed Properties Set: wordTypes keep propertiesSet,
 *        its elements and parent sets are its real neighbours, it passes firmware 1.0.0's word schema; cacheOutOfDate 0
 *   PM17a the check sees a Properties Set: one holding its primary property with no parent link is R6's finding (a
 *        guard; passes now)
 *   PM17 rules check-brain over the migrated graph: R6 and R9 name no Properties Set
 *   PM17b a whole-graph graph list-misfits over the migrated graph names no Properties Set, and no node it didn't before
 *   PM18 lifecycle migrate properties-sets-are-sets: done, a backup; again: already-applied, no backup; status applied
 *   PM19 migrate's words (Decision 8): its summary, description and `migration` input name the fifth migration, and
 *        say it writes a label and links and deletes nothing
 *   PM20 the report's words name what was left out, and the counts
 * Review round 1 (ADR 0127 Amendment 1):
 *   PM21 an owed Properties Set's existing store entry keeps its content through apply: cat's (json tag lmdb:<its own
 *        key>) keeps its description and propertiesSet, bird's a section only the store holds; graphContext names the
 *        new elements and parent (item 3, finding 1)
 *   PM22 extras: a GraphChange, or a node not labelled TapestryNode, that a Properties Set holds is no extra; plan and
 *        report count only rover (item 1, finding 3)
 *   PM23 a batch that meets a transient deadlock on its first try is tried again; the run completes (item 4, finding 5)
 *   PM24 three deadlocked tries fail the run; an error that isn't transient fails it after one try (item 4, finding 5)
 *   PM25 the plan counts 303 other authors' concepts, and no statement it sends answers a row naming one (item 5,
 *        finding 8)
 *   PM26 describe's first sentence counts every Properties Set changed, labelled or not (item 5, finding 8)
 * Review round 2:
 *   PM27 two HAS_ELEMENT links from one Properties Set to the same extra count as one extra, as a property write counts
 *        it: plan and report count 1, and both links are kept (Amendment 1 item 1, nit N1)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const F = require('../../helpers/lifecycleFakes');
const C = require('../../helpers/conceptGraph');
const PS = require('../../helpers/propertiesSetGraph');

const ROOT = F.ROOT;
const NAME = 'properties-sets-are-sets';
const ROUTE = '/api/tapestry/lifecycle/migrate';
const STATUS = '/api/tapestry/lifecycle/status';
const MIGRATIONS = path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js');
const MIGRATE = path.join(ROOT, 'src/operations/catalog/lifecycle/migrate.js');
const WORD_SCHEMA = path.join(ROOT, 'firmware/versions/v1.0.0/concepts/word/json-schema.json');
const { show } = F;
const assert = F.assert;
const S = F.suite('lifecycle migrate properties-sets-are-sets');
const { test } = S;
const TA = C.TA;
const FIVE = ['tapestry-keys', 'event-less-nodes', 'installed-firmware-list', 'word-over-concepts', NAME];
const LEFT = (o = {}) => ({ 'other-author': 0, 'no-properties-set': 0, 'would-loop': 0, ...o });
const copy = (x) => JSON.parse(JSON.stringify(x));
/** A count given as a number, or as a list of what was counted. */
const countOf = (x) => (Array.isArray(x) ? x.length : x);
const sameKeys = (a, b) => show([...a].sort()) === show([...b].sort());

// ── reading a state ──
const nodeOf = (s, key) => s.nodes.find((n) => n.props && n.props.tapestryKey === key) || null;
const headerAt = (s, slug, ta = TA) => s.nodes.find((n) => n.props && n.props.uuid === `39998:${ta}:${slug}` && !n.labels.includes('NostrEventTag')) || null;
const headerNamed = (s, name) => s.nodes.find((n) => (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader')) && n.props.name === name) || null;
const keyOfName = (s, name) => (headerNamed(s, name) || { props: {} }).props.tapestryKey;
const relsOf = (s) => s.rels.filter((r) => r.type !== 'HAS_TAG').map((r) => `${r.type}:${r.from}>${r.to}`);

// ── the fixtures ──
const OWN = ['beagle', 'cat', 'bird', 'mouse', 'tapestry owner goal', 'pet', 'kitten', 'mug', 'cup', 'stray', 'nested', 'bare', 'odd'];
const OWED = OWN.filter((n) => n !== 'mouse');
const FIRMWARE_WITH = ['property', 'set'];
let BASE = null;
/** SEED, as the header says. → { state, k: { propertySuperset, beagleTree: { pp, name, color, shade, oddball }, fw: { property, set } } } */
async function base() {
  if (BASE) return copy(BASE);
  const seed = await C.seedConcepts({ wordLinks: true });
  const s = seed.state;
  // The twelve widgets: header-only concepts of other authors (left out of this suite, so other-author counts only
  // concepts that have their own Properties Set).
  const widgets = new Set(seed.keys.widgets.map((k) => nodeOf(s, k).eid));
  for (const r of s.rels) if (r.type === 'HAS_TAG' && widgets.has(r.from)) widgets.add(r.to);
  s.nodes = s.nodes.filter((n) => !widgets.has(n.eid));
  s.rels = s.rels.filter((r) => !widgets.has(r.from) && !widgets.has(r.to));
  C.withWordsList(s);
  const k = { fw: {} };
  for (const slug of FIRMWARE_WITH) k.fw[slug] = PS.addFirmwarePropertiesSet(s, { ta: TA, slug });
  k.propertySuperset = PS.propertySupersetOf(s, TA);
  const beagle = keyOfName(s, 'beagle');
  const pp = PS.treeOf(s, beagle)[0];
  const name = PS.addProperty(s, { parent: pp, name: 'name', author: TA });
  const color = PS.addProperty(s, { parent: pp, name: 'color', author: TA });
  const shade = PS.addProperty(s, { parent: color, name: 'shade', author: TA });
  const oddball = PS.addProperty(s, { parent: pp, name: 'oddball', author: TA, labels: ['ListItem'] });
  k.beagleTree = { pp, name, color, shade, oddball };
  PS.align(s, keyOfName(s, 'mouse'), k.propertySuperset);
  BASE = { state: s, k };
  return copy(BASE);
}
const psOf = (s, name) => PS.propertiesSetsOf(s, keyOfName(s, name));

// ── the entry called directly, in a child ──
let N = 0;
/**
 * Run `steps` ('plan' or 'apply', each apply taking the plan before it) of the entry over `state` in a child process.
 * `drop` lists tapestryKeys another write deletes (with their relationships) just before the first write statement.
 * `check` runs rules check-brain (rules r6 and r9) over the graph after the steps; `misfits` runs a whole-graph graph
 * list-misfits (no concept), every page. → { results, log, state, store, check, misfits }
 */
function direct(state, steps, { assistant = true, drop = null, check = false, misfits = false, store = null, fail = null, recordRows = false, mayCrash = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `properties-sets-are-sets-${N++}-`));
  const stateFile = path.join(dir, 'state.json');
  fs.writeFileSync(stateFile, JSON.stringify(state));
  const outFile = path.join(dir, 'out.json');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `
'use strict';
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const ROOT = ${JSON.stringify(ROOT)};
const path = require('path');
const fs = require('fs');
const E = require(ROOT + '/test/helpers/cypherEngine.js');
const state = JSON.parse(fs.readFileSync(${JSON.stringify(stateFile)}, 'utf8'));
const log = [];
let drop = ${JSON.stringify(drop)};
// fail: { code, times } — each write statement that MERGEs (a batch) throws a Neo4j error carrying \`code\` on its first
// \`times\` tries, before the engine runs it, so a failed try writes nothing (as a rolled-back transaction). A batch is
// told by the first row it names. tries counts each batch's tries.
const fail = ${JSON.stringify(fail)};
const tries = {};
const stub = (rel, exports) => { const f = require.resolve(path.join(ROOT, rel)); require.cache[f] = { id: f, filename: f, loaded: true, children: [], paths: [], exports }; };
const read = async (q, p) => E.run(state, q, p || {}, { write: false }).rows;
stub('src/lib/neo4j-driver.js', {
  runCypher: read,
  streamCypher: async (q, p, on) => { for (const r of await read(q, p)) on(r); },
  writeCypher: async (q, p) => { log.push({ via: 'driver', write: true, query: String(q).replace(/\\s+/g, ' ').trim() }); return E.run(state, q, p || {}).rows; },
  explainCypher: async () => { throw new Error('the engine plans nothing'); },
  getDriver: () => { throw new Error('this child has no driver'); },
  closeDriver: async () => {},
  toJS: (x) => x,
});
const cache = new Map(Object.entries(${JSON.stringify(store || {})}).map(([k, data]) => [k, { updatedAt: 1690000000, data }]));
stub('src/lib/tapestry-store.js', {
  get: (k) => cache.get(k) || null,
  put: async (k, data, meta = {}) => { const e = { updatedAt: 1700000000, ...meta, data }; cache.set(k, e); return e; },
  remove: async (k) => { cache.delete(k); },
  stats: () => ({ entries: cache.size }),
  listKeys: () => [...cache.keys()],
  close: async () => {},
  getDb: () => null,
});
const system = {
  async sleep() {},
  async cypher(q, p = {}, opts = {}) {
    const write = !!(opts && opts.write);
    if (write && fail && /\\bMERGE\\b/.test(String(q))) {
      const first = Array.isArray(p.rows) && p.rows.length ? p.rows[0].ps : Array.isArray(p.keys) && p.keys.length ? p.keys[0] : '?';
      tries[first] = (tries[first] || 0) + 1;
      if (tries[first] <= fail.times) {
        log.push({ via: 'system', write, failed: fail.code, batch: first, query: String(q).replace(/\\s+/g, ' ').trim() });
        const transient = String(fail.code).startsWith('Neo.TransientError.');
        throw Object.assign(new Error((transient ? "ForsetiClient can't acquire ExclusiveLock: deadlock detected" : 'Invalid input') + ' (' + fail.code + ')'), { name: 'Neo4jError', code: fail.code, retriable: transient });
      }
    }
    if (write && drop) {
      for (const key of drop) {
        const n = state.nodes.find((x) => x.props && x.props.tapestryKey === key);
        if (!n) continue;
        const gone = new Set([n.eid]);
        for (const r of state.rels) if (r.type === 'HAS_TAG' && r.from === n.eid) gone.add(r.to);
        state.nodes = state.nodes.filter((x) => !gone.has(x.eid));
        state.rels = state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
      }
      drop = null;
      log.push({ meanwhile: true });
    }
    const rows = E.run(state, q, p || {}, { write }).rows;
    log.push({ via: 'system', write, query: String(q).replace(/\\s+/g, ' ').trim(), keys: Array.isArray(p.keys) ? p.keys.slice() : undefined, rows: rows.length, ...(${JSON.stringify(recordRows)} ? { answered: rows } : {}) });
    return rows;
  },
};
const out = {};
(async () => {
  try {
    const M = require(ROOT + '/src/operations/catalog/lifecycle/_migrations.js');
    const m = M.byName(${JSON.stringify(NAME)});
    if (!m && ${JSON.stringify(steps.length)} > 0) { out.missing = M.names(); return; }
    out.results = [];
    let plan = null;
    for (const step of ${JSON.stringify(steps)}) {
      if (step === 'plan') { plan = await m.plan(system); out.results.push({ step, plan }); }
      else { const progress = []; const report = await m.apply(plan, system, (x) => progress.push(x), { runId: 'test-run', by: ${JSON.stringify(TA)}, byRole: 'owner' }); out.results.push({ step, report, progress, words: m.describe(report) }); }
    }
    out.store = Object.fromEntries([...cache.entries()].map(([k, v]) => [k, v && v.data]));
    if (${JSON.stringify(check)}) {
      const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
      Object.assign(require(ROOT + '/src/operations/graph.js'), { read: async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : read(q, p)) });
      const I = require(ROOT + '/src/operations/index.js');
      const op = I.findOperation('rules', 'check-brain');
      const violations = [];
      let cursor;
      let last = null;
      let calls = 0;
      do {
        const r = await I.callOperation(op, cursor ? { scope: 'graph', rules: ['r6', 'r9'], limit: 200, cursor } : { scope: 'graph', rules: ['r6', 'r9'], limit: 200 }, { via: 'cli', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        if (r.status !== 200) throw new Error('rules check-brain answered ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 400));
        last = r.body.data;
        violations.push(...last.violations);
        cursor = last.cursor;
        calls++;
      } while (cursor && calls < 200);
      out.check = { rules: last.rules, notRun: last.notRun, violations: violations.map((v) => ({ rule: v.rule, code: v.code, key: v.node && v.node.tapestryKey })) };
    }
    if (${JSON.stringify(misfits)}) {
      const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
      Object.assign(require(ROOT + '/src/operations/graph.js'), { read: async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : read(q, p)) });
      const I = require(ROOT + '/src/operations/index.js');
      const op = I.findOperation('graph', 'list-misfits');
      const named = [];
      let cursor;
      let last = null;
      let calls = 0;
      do {
        const r = await I.callOperation(op, cursor ? { limit: 200, cursor } : { limit: 200 }, { via: 'cli', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        if (r.status !== 200) throw new Error('graph list-misfits answered ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 400));
        last = r.body.data;
        named.push(...(last.elements || []).map((e) => e.tapestryKey), ...((last.firmware && last.firmware.elements) || []).map((e) => e.tapestryKey));
        cursor = last.cursor;
        calls++;
      } while (cursor && calls < 200);
      out.misfits = { named, judged: last.judged, misfits: last.misfits, notJudged: last.notJudged, stopped: last.stopped };
    }
  } catch (e) { out.crashed = String(e && e.stack || e); }
  finally {
    out.log = log;
    out.tries = tries;
    out.state = state;
    fs.writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
    process.exit(0);
  }
})();
`);
  const conf = path.join(dir, 'brainstorm.conf');
  fs.writeFileSync(conf, 'export NEO4J_URI="bolt://127.0.0.1:9"\nexport REDIS_HOST="127.0.0.1"\nexport REDIS_PORT="9"\n');
  const env = { ...process.env, HOME: dir, BRAINSTORM_CONF_PATH: conf, NEO4J_URI: 'bolt://127.0.0.1:9', REDIS_HOST: '127.0.0.1', REDIS_PORT: '9', BRAINSTORM_BASE_URL: 'http://127.0.0.1:9', TAPESTRY_BACKUPS_DIR: path.join(dir, 'backups'), TAPESTRY_SECURE_KEYS_DIR: path.join(dir, 'keys'), TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb'), TAPESTRY_SETTINGS_PATH: path.join(dir, 'settings.json') };
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, '{}');
  if (assistant) env.TA_PUBKEY = TA; else delete env.TA_PUBKEY;
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 256 * 1024 * 1024, timeout: 600000 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the child answered; stderr ${(child.stderr || '').slice(-600)}`);
  assert(!out.missing, `${NAME} is not among lifecycle/_migrations.js's entries yet (ADR graph-operations-first-slice/0127 Decision 6); the entries are ${show(out.missing)}`);
  if (!mayCrash) assert(!out.crashed, `the child ran; got ${String(out.crashed).slice(0, 1500)}`);
  return out;
}
const stepOf = (out, i) => out.results[i];
const writesOf = (out) => out.log.filter((e) => e.write === true);

// ── the route, on the lifecycle fake ──
const migrate = (id, migration = NAME) => ({ id, method: 'POST', url: ROUTE, caller: 'owner', body: { migration } });
const status = (id) => ({ id, method: 'GET', url: STATUS, caller: 'owner' });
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
let ROUTE_RUN = null;
async function routeRun() {
  if (ROUTE_RUN) return ROUTE_RUN;
  const { state } = await base();
  ROUTE_RUN = S.setup('route', {
    instance: { graph: migratedWith(state) },
    before: asInstance,
    scenario: () => ({ requests: [status('before'), migrate('run'), migrate('again'), status('after'), migrate('unknown', 'copy-names')] }),
  });
  return ROUTE_RUN;
}

/** The judged own concepts' and firmware's Properties Sets, by concept name. */
const judgedSets = (s) => [...OWN.map((n) => [n, psOf(s, n)]), ...FIRMWARE_WITH.map((slug) => [slug, PS.propertiesSetsOf(s, headerAt(s, slug).props.tapestryKey)])];

// ── AC3: the migration's place ──
test('PM0 [fixture]: SEED is what the header says, read by propertiesSetGraph.js: 15 Properties Sets judged, 14 owed (14 labels, 14 links, 17 elements); left out: 3 other authors\' and 11 concepts with none (passes now)', async () => {
  const { state, k } = await base();
  const judged = judgedSets(state);
  assert(judged.every(([, keys]) => keys.length === 1), `each judged concept has one Properties Set; got ${show(judged.map(([n, x]) => [n, x.length]))}`);
  const st = judged.map(([name]) => [name, PS.stateOf(state, name === 'property' || name === 'set' ? headerAt(state, name).props.tapestryKey : keyOfName(state, name), k.propertySuperset)[0]]);
  const owed = st.filter(([, x]) => !x.labelled || !x.linked || x.missing.length);
  assert(show(owed.map(([n]) => n).sort()) === show([...OWED, ...FIRMWARE_WITH].sort()), `14 owed, every judged one but mouse's; got ${show(owed.map(([n]) => n))}`);
  const missing = owed.reduce((n, [, x]) => n + x.missing.length, 0);
  assert(owed.filter(([, x]) => !x.labelled).length === 14 && owed.filter(([, x]) => !x.linked).length === 14 && missing === 17, `14 labels, 14 links, 17 elements owed; got ${missing} elements`);
  const heads = state.nodes.filter((n) => (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader')) && !n.labels.includes('NostrEventTag'));
  const others = heads.filter((h) => h.props.pubkey !== TA);
  const none = heads.filter((h) => h.props.pubkey === TA && PS.propertiesSetsOf(state, h.props.tapestryKey).length === 0);
  assert(others.length === 3 && none.length === 11, `3 other authors' concepts and 11 of the assistant's with no Properties Set; got ${others.length} and ${none.length}`);
});

test('PM1 [AC3; Decision 6, 8]: lifecycle status lists five migrations in order, the fifth properties-sets-are-sets, requiring tapestry-keys, not applied; an unknown migration\'s refusal names all five', async () => {
  const { run } = await routeRun();
  const d = S.okData(run, 'before');
  const names = d.migrations.migrations.map((m) => m.name);
  assert(show(names) === show(FIVE), `five, in order; got ${show(names)}`);
  const w = migrationOf(d, NAME);
  assert(show(w.requires) === show(['tapestry-keys']) && w.applied === false && w.lastRun === null, `requires tapestry-keys, not applied, never run; got ${show(w)}`);
  const b = refused(run, 'unknown', 400, 'unknown-migration');
  for (const n of FIVE) assert(String(b.error).includes(n), `the refusal names ${n}; got ${show(b.error)}`);
});

test('PM2 [AC3; Decision 6]: plan over SEED: not applied; changes { labels 14, links 14, elements 17 }; a backup; leftOut other-author 3, no-properties-set 11, would-loop 0; nothing written', async () => {
  const { state } = await base();
  const out = direct(state, ['plan']);
  const p = stepOf(out, 0).plan;
  assert(p.applied === false && p.needsBackup === true, `not applied, a backup; got ${show(p)}`);
  assert(show(p.changes) === show({ labels: 14, links: 14, elements: 17 }), `changes: 14 labels, 14 links, 17 elements; got ${show(p.changes)}`);
  assert(p.details && show(p.details.leftOut) === show(LEFT({ 'other-author': 3, 'no-properties-set': 11 })), `details.leftOut; got ${show(p.details && p.details.leftOut)}`);
  assert(p.details.property === PS.propertySupersetOf(state, TA), `details.property is property's superset's tapestryKey; got ${show(p.details.property)}`);
  assert(countOf(p.details.twoPropertiesSets) === 0 && countOf(p.details.extras) === 0, `no concept with two, no extras; got ${show(p.details)}`);
  const said = show(p.details);
  for (const n of ['beagle', 'cat', 'bird', 'kitten']) assert(said.includes(n), `the details name the first twenty concepts by name, ${n} among them; got ${said.slice(0, 600)}`);
  assert(!said.includes('"mouse"'), `mouse, already in line, isn't among them; got ${said.slice(0, 600)}`);
  assert(writesOf(out).length === 0, `plan writes nothing; got ${show(writesOf(out).map((w) => w.query)).slice(0, 400)}`);
});

test('PM3 [AC3, AC1; Decisions 1, 6]: apply over SEED: each owed Properties Set is in line (Set, one link from property\'s superset, an element link to each tree node); oddball isn\'t an element; mouse\'s is untouched; the report\'s counts', async () => {
  const { state, k } = await base();
  const out = direct(state, ['plan', 'apply']);
  const r = stepOf(out, 1).report;
  const after = out.state;
  for (const name of OWED) {
    const st = PS.stateOf(after, keyOfName(after, name), k.propertySuperset);
    assert(st.length === 1 && st[0].labelled && st[0].parentLinks === 1 && st[0].missing.length === 0 && st[0].extras.length === 0, `${name}'s Properties Set is in line, one parent link, no extras; got ${show(st)}`);
  }
  const beagle = PS.stateOf(after, keyOfName(after, 'beagle'), k.propertySuperset)[0];
  const t = k.beagleTree;
  assert(sameKeys(beagle.elements, [t.pp, t.name, t.color, t.shade]), `beagle's holds its primary property, name, color and shade (nested), and not oddball; got ${show(beagle.elements)}`);
  const mouseBefore = PS.stateOf(state, keyOfName(state, 'mouse'), k.propertySuperset);
  const mouseAfter = PS.stateOf(after, keyOfName(after, 'mouse'), k.propertySuperset);
  assert(show(mouseBefore) === show(mouseAfter), `mouse's, in line before, is as it was; got ${show(mouseAfter)}`);
  assert(r.labelled === 14 && r.linked === 14 && r.elementsAdded === 17 && countOf(r.extras) === 0 && r.cacheOutOfDate === 0, `the report: labelled 14, linked 14, elementsAdded 17, extras 0, cacheOutOfDate 0; got ${show(r)}`);
  assert(show(r.leftOut) === show(LEFT({ 'other-author': 3, 'no-properties-set': 11 })), `the report's leftOut; got ${show(r.leftOut)}`);
  assert(show(r).includes('beagle'), `the report names the first twenty concepts, beagle among them; got ${show(r).slice(0, 500)}`);
});

test('PM4 [AC3; Decision 6, 5]: firmware\'s concepts aren\'t left out: property\'s and set\'s Properties Sets (as firmware\'s target makes them) are made in line, each holding its primary property', async () => {
  const { state, k } = await base();
  const after = direct(state, ['plan', 'apply']).state;
  for (const slug of FIRMWARE_WITH) {
    const st = PS.stateOf(after, headerAt(after, slug).props.tapestryKey, k.propertySuperset);
    assert(st.length === 1 && st[0].labelled && st[0].linked && sameKeys(st[0].elements, [k.fw[slug].pp]), `${slug}'s Properties Set is in line, holding its primary property; got ${show(st)}`);
  }
});

test('PM5 [AC3; Decision 6]: left out: another author\'s Properties Set and the owner\'s own key\'s get no label, link or element; a concept with no Properties Set gets none made', async () => {
  const { state, k } = await base();
  const after = direct(state, ['plan', 'apply']).state;
  for (const name of ['nostr relay', 'recipe', 'theirs']) {
    const [st] = PS.stateOf(after, keyOfName(after, name), k.propertySuperset);
    assert(st && !st.labelled && !st.linked && st.elements.length === 0, `${name}'s is left as it was; got ${show(st)}`);
  }
  for (const slug of ['word', 'graph', 'json-schema', 'dog']) assert(PS.propertiesSetsOf(after, headerAt(after, slug).props.tapestryKey).length === 0, `${slug} still has no Properties Set: none is made`);
  assert(after.nodes.length === state.nodes.length, `no node is made or deleted; got ${after.nodes.length} beside ${state.nodes.length}`);
});

test('PM6 [AC3; Decision 6]: a second run: plan applied, changes all 0, no backup; an apply after it writes nothing', async () => {
  const { state } = await base();
  const out = direct(state, ['plan', 'apply', 'plan', 'apply']);
  const p = stepOf(out, 2).plan;
  assert(p.applied === true && p.needsBackup === false && show(p.changes) === show({ labels: 0, links: 0, elements: 0 }), `applied, nothing to change, no backup; got ${show(p)}`);
  const r = stepOf(out, 3).report;
  assert(r.labelled === 0 && r.linked === 0 && r.elementsAdded === 0, `the second apply changes nothing; got ${show(r)}`);
  const firstWrites = writesOf(direct(state, ['plan', 'apply'])).length;
  const allWrites = writesOf(out).length;
  assert(firstWrites >= 1 && allWrites === firstWrites, `the second apply sends no write; got ${allWrites - firstWrites} more`);
});

test('PM7 [AC3; BIBLE §30]: nothing the owner made is lost: every node keeps its labels (Set at most added) and properties, and every relationship of SEED is still there', async () => {
  const { state } = await base();
  const after = direct(state, ['plan', 'apply']).state;
  const beforeRels = relsOf(state);
  const afterRels = new Set(relsOf(after));
  const lost = beforeRels.filter((r) => !afterRels.has(r));
  assert(lost.length === 0, `no relationship is deleted; lost ${show(lost.slice(0, 5))}`);
  const bad = [];
  // The nodes an IS_THE_PROPERTIES_SET_FOR link leaves: the only ones Decision 6's cache refresh derives again.
  const propertiesSets = new Set(state.rels.filter((r) => r.type === PS.PS_LINK).map((r) => r.from));
  for (const n of state.nodes) {
    const m = after.nodes.find((x) => x.eid === n.eid);
    if (!m) { bad.push(`${n.props.tapestryKey} gone`); continue; }
    const extra = m.labels.filter((l) => !n.labels.includes(l));
    if (n.labels.some((l) => !m.labels.includes(l)) || extra.some((l) => l !== 'Set')) bad.push(`${n.props.tapestryKey} labels ${show(n.labels)} → ${show(m.labels)}`);
    // Decision 6's cache refresh derives each changed Properties Set again, which stamps tapestryJsonUpdatedAt: cache
    // bookkeeping, not something the owner made, so on a Properties Set it alone is left out of the comparison (story
    // #127's return after implementation). Every other property, and every property of every other node, is as it was.
    const skip = propertiesSets.has(n.eid) ? ['tapestryLock', 'tapestryJsonUpdatedAt'] : ['tapestryLock'];
    const was = Object.fromEntries(Object.entries(n.props).filter(([k]) => !skip.includes(k)));
    const now = Object.fromEntries(Object.entries(m.props).filter(([k]) => !skip.includes(k)));
    const changed = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((k) => show(was[k]) !== show(now[k]));
    if (changed.length) bad.push(`${n.props.tapestryKey} props changed: ${show(changed)}`);
  }
  assert(bad.length === 0, `every node as it was, but a Set label; got ${show(bad.slice(0, 5))}`);
});

test('PM8 [AC3; Decision 1]: an extra (beagle\'s Properties Set holding rover, not a property): plan and report count it; it is kept, not deleted', async () => {
  const { state } = await base();
  const s = copy(state);
  const ps = psOf(s, 'beagle')[0];
  const rover = s.nodes.find((n) => n.props.uuid === `39999:${TA}:rover`);
  s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: nodeOf(s, ps).eid, to: rover.eid, props: {} });
  const out = direct(s, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  const r = stepOf(out, 1).report;
  assert(countOf(p.details.extras) === 1, `the plan's details count one extra; got ${show(p.details)}`);
  assert(countOf(r.extras) === 1, `the report counts one extra; got ${show(r)}`);
  assert(out.state.rels.some((x) => x.type === 'HAS_ELEMENT' && x.from === nodeOf(out.state, ps).eid && x.to === rover.eid), 'the link to rover is kept');
});

test('PM9 [AC3; Decision 6]: a concept with two Properties Sets (cat): each is made in line; details.twoPropertiesSets counts it; 15 labels, 15 links, 18 elements', async () => {
  const { state, k } = await base();
  const s = copy(state);
  const second = PS.addPropertiesSet(s, { header: keyOfName(s, 'cat'), author: TA, d: 'cat-properties-again' });
  const out = direct(s, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  assert(countOf(p.details.twoPropertiesSets) === 1, `details.twoPropertiesSets counts cat; got ${show(p.details)}`);
  assert(show(p.changes) === show({ labels: 15, links: 15, elements: 18 }), `15 labels, 15 links, 18 elements; got ${show(p.changes)}`);
  const st = PS.stateOf(out.state, keyOfName(out.state, 'cat'), k.propertySuperset);
  assert(st.length === 2 && st.every((x) => x.labelled && x.linked && x.missing.length === 0) && st.some((x) => x.ps === second), `both of cat's are in line; got ${show(st)}`);
});

test('PM10 [AC3; Decision 6]: would-loop: cat\'s Properties Set labelled Superset too, and bird\'s set above word\'s superset (so above property\'s): left out, counted, nothing written to either', async () => {
  const { state, k } = await base();
  const s = copy(state);
  const cat = nodeOf(s, psOf(s, 'cat')[0]);
  cat.labels.push('Superset');
  const bird = nodeOf(s, psOf(s, 'bird')[0]);
  const word = s.rels.find((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === headerAt(s, 'word').eid).to;
  s.rels.push({ eid: s.nextEid++, type: 'IS_A_SUPERSET_OF', from: bird.eid, to: word, props: {} });
  const out = direct(s, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  assert(p.details.leftOut['would-loop'] === 2, `would-loop 2; got ${show(p.details.leftOut)}`);
  assert(show(p.changes) === show({ labels: 12, links: 12, elements: 15 }), `the other twelve owed: 12 labels, 12 links, 15 elements; got ${show(p.changes)}`);
  const after = out.state;
  const sup = nodeOf(after, k.propertySuperset).eid;
  for (const [what, n] of [['cat', cat], ['bird', bird]]) {
    assert(!after.rels.some((r) => r.type === 'IS_A_SUPERSET_OF' && r.from === sup && r.to === n.eid), `no link from property's superset to ${what}'s`);
    assert(!after.rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === n.eid), `no element link from ${what}'s`);
  }
  assert(!nodeOf(after, bird.props.tapestryKey).labels.includes('Set'), 'bird\'s gets no Set label');
  assert(stepOf(out, 1).report.leftOut['would-loop'] === 2, `the report's would-loop 2; got ${show(stepOf(out, 1).report)}`);
});

test('PM11 [AC3; open question 1, option 1a]: after the run, a graph in 1b\'s shape (no direct link from property\'s superset to any property) reads as applied, and so does 1a\'s (a direct link to each)', async () => {
  const { state, k } = await base();
  const migrated = direct(state, ['plan', 'apply']).state;
  const sup = nodeOf(migrated, k.propertySuperset).eid;
  const props = new Set(migrated.nodes.filter((n) => n.labels.includes('Property')).map((n) => n.eid));
  const b = copy(migrated);
  b.rels = b.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.from === sup && props.has(r.to)));
  assert(b.rels.length < migrated.rels.length, 'setup: the 1b graph lost property\'s superset\'s direct links');
  const a = copy(migrated);
  for (const e of props) if (!a.rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === sup && r.to === e)) a.rels.push({ eid: a.nextEid++, type: 'HAS_ELEMENT', from: sup, to: e, props: {} });
  for (const [what, s] of [['1b', b], ['1a', a]]) {
    const p = stepOf(direct(s, ['plan']), 0).plan;
    assert(p.applied === true && show(p.changes) === show({ labels: 0, links: 0, elements: 0 }), `${what}'s shape reads as applied; got ${show(p)}`);
  }
});

test('PM12 [AC3; Decision 6]: with no property concept, or no assistant key: applied, details.property null, a note naming lifecycle seed-firmware; nothing written', async () => {
  const noProp = (await C.seedConcepts({ without: ['property'] })).state;
  const p1 = stepOf(direct(noProp, ['plan']), 0).plan;
  assert(p1.applied === true && p1.details && p1.details.property === null && /lifecycle seed-firmware/.test(String(p1.note)), `no property concept: applied, property null, a note; got ${show(p1)}`);
  const { state } = await base();
  const out = direct(state, ['plan'], { assistant: false });
  const p2 = stepOf(out, 0).plan;
  assert(p2.applied === true && p2.details.property === null && /lifecycle seed-firmware/.test(String(p2.note)), `no assistant key: the same; got ${show(p2)}`);
  assert(writesOf(out).length === 0, 'nothing written');
});

test('PM13 [AC3; Decision 6]: a Properties Set deleted after the plan and before its batch: done, matches nothing, nothing dangling; the rest in line', async () => {
  const { state, k } = await base();
  const gone = psOf(state, 'cat')[0];
  const out = direct(state, ['plan', 'apply'], { drop: [gone] });
  assert(out.log.some((e) => e.meanwhile), 'the other write committed before the first batch');
  const r = stepOf(out, 1).report;
  assert(r.labelled === 13 && r.linked === 13, `13 labelled and linked; got ${show(r)}`);
  const eids = new Set(out.state.nodes.map((n) => n.eid));
  assert(out.state.rels.every((x) => eids.has(x.from) && eids.has(x.to)), 'no relationship ends at a missing node');
  assert(!nodeOf(out.state, gone), 'no node is made in its place');
  for (const name of OWED.filter((n) => n !== 'cat')) assert(PS.inLine(out.state, keyOfName(out.state, name), k.propertySuperset), `${name}'s is in line`);
});

/** SEED with `n` more own concepts, each a header, a superset, a Properties Set and a primary property, as today's route wires them. */
function withMany(state, n) {
  const s = copy(state);
  const add = (labels, props) => { const node = { eid: s.nextEid++, labels: ['NostrEvent', ...labels, 'TapestryNode'], props: { pubkey: TA, kind: 39999, tapestryKey: crypto.randomUUID(), ...props } }; s.nodes.push(node); return node; };
  const rel = (a, type, b) => s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} });
  const psSup = s.nodes.find((x) => x.props.uuid === `39999:${TA}:properties-set-superset`);
  const sets = [];
  for (let i = 0; i < n; i++) {
    const name = `thing ${String(i).padStart(4, '0')}`;
    const h = add(['ListHeader', 'ConceptHeader'], { uuid: `39998:${TA}:thing-${i}`, name, kind: 39998 });
    const sup = add(['ListItem', 'Superset'], { uuid: `39999:${TA}:thing-${i}-superset`, name: `superset for the concept of ${name}s` });
    const ps = add(['ListItem'], { uuid: `39999:${TA}:thing-${i}-properties`, name: `the set of properties for the concept of ${name}s` });
    const pp = add(['ListItem', 'Property'], { uuid: `39999:${TA}:thing-${i}-primary-property`, name: `primary property for the concept of ${name}s` });
    rel(h, 'IS_THE_CONCEPT_FOR', sup);
    rel(ps, 'IS_THE_PROPERTIES_SET_FOR', h);
    rel(pp, 'IS_THE_PRIMARY_PROPERTY_FOR', h);
    rel(psSup, 'HAS_ELEMENT', ps);
    sets.push(ps.props.tapestryKey);
  }
  return { state: s, sets };
}

test('PM14 [AC3; Decision 6]: 450 more owed Properties Sets: every one made in line; each write statement locks its sets before it merges', async () => {
  const { state, k } = await base();
  const { state: s, sets } = withMany(state, 450);
  const out = direct(s, ['plan', 'apply']);
  const r = stepOf(out, 1).report;
  assert(r.labelled === 464 && r.linked === 464 && r.elementsAdded === 467, `464 labelled and linked, 467 elements; got ${show(r).slice(0, 300)}`);
  for (const ps of sets.slice(0, 3).concat(sets.slice(-3))) {
    const n = nodeOf(out.state, ps);
    const h = out.state.rels.find((x) => x.type === 'IS_THE_PROPERTIES_SET_FOR' && x.from === n.eid).to;
    assert(PS.inLine(out.state, out.state.nodes.find((x) => x.eid === h).props.tapestryKey, k.propertySuperset), `${n.props.name}'s is in line`);
  }
  const merges = writesOf(out).filter((w) => /\bMERGE\b/.test(w.query));
  assert(merges.length >= 3, `the 464 sets take more than one write statement (200 to a transaction); got ${merges.length}`);
  for (const w of merges) {
    const lock = w.query.indexOf('tapestryLock');
    assert(lock >= 0 && lock < w.query.indexOf('MERGE'), `the statement locks before it merges; got ${w.query.slice(0, 500)}`);
  }
});

/** Each node pattern of `q` that names a key or an address in its map, with its labels. */
const keyed = (q) => [...String(q).matchAll(/\((\w*)((?::[\w|`]+)*)\s*\{\s*(tapestryKey|uuid)\s*:/g)].map((m) => ({ text: m[0], labels: m[2] }));

test('PM15 [AC3; Decision 6]: every statement plan and apply send takes each node once after a variable-length walk, and matches a node found by its key or address on TapestryNode', async () => {
  const { state } = await base();
  const out = direct(state, ['plan', 'apply']);
  const qs = out.log.filter((e) => e.via === 'system').map((e) => e.query);
  assert(qs.length >= 2 && qs.some((q) => /\bMERGE\b/.test(q)), `the plan's reads and a batch were sent; got ${qs.length}`);
  for (const q of qs) {
    if (/\*\d*\.\./.test(q)) assert(/\bDISTINCT\b/.test(q.slice(q.search(/\*\d*\.\./))), `each node taken once after the walk (DISTINCT); got ${q}`);
    const bad = keyed(q).filter((x) => !/TapestryNode/.test(x.labels));
    assert(!bad.length, `a node found by its key or address is matched on TapestryNode; got ${show(bad.map((x) => x.text))} in ${q}`);
  }
});

// ── AC4: the derived entry ──
let WORD = null;
/** Firmware 1.0.0's word schema, its jsonSchema section with $schema dropped, as the check reads it. */
function wordSchema() {
  if (WORD) return WORD;
  const doc = JSON.parse(fs.readFileSync(WORD_SCHEMA, 'utf8').split('<uuid>').join(`39998:${TA}:word`));
  const { $schema, ...section } = doc.jsonSchema;
  void $schema;
  WORD = section;
  return WORD;
}

test('PM16 [AC4; Decisions 6, 7]: after apply, each changed Properties Set has a cached entry: wordTypes keep propertiesSet, elements name its tree, parentSets name property\'s superset, and it passes firmware 1.0.0\'s word schema', async () => {
  const { state, k } = await base();
  const out = direct(state, ['plan', 'apply']);
  assert(stepOf(out, 1).report.cacheOutOfDate === 0, `cacheOutOfDate 0; got ${show(stepOf(out, 1).report)}`);
  const X = require(path.join(ROOT, 'src/operations/catalog/graph/_schemas.js'));
  const t = k.beagleTree;
  for (const name of OWED) {
    const ps = psOf(out.state, name)[0];
    const e = out.store[ps];
    assert(e && e.word && e.graphContext, `${name}'s Properties Set has a cached entry with word and graphContext; got ${show(e).slice(0, 300)}`);
    const types = e.word.wordTypes;
    assert(Array.isArray(types) && types[0] === 'word' && types.includes('set') && types.includes('propertiesSet'), `${name}'s entry keeps its own word types, propertiesSet among them (Decision 7); got ${show(types)}`);
    const els = (e.graphContext.elements && e.graphContext.elements.direct || []).map((x) => x.tapestryKey);
    assert(sameKeys(els, PS.treeOf(out.state, keyOfName(out.state, name))), `${name}'s entry's elements are its tree; got ${show(els)}`);
    const parents = (e.graphContext.parentSets && e.graphContext.parentSets.direct || []).map((x) => x.tapestryKey);
    assert(show(parents) === show([k.propertySuperset]), `${name}'s entry's direct parent set is property's superset; got ${show(parents)}`);
    assert(Array.isArray(e.graphContext.childSets && e.graphContext.childSets.direct) && e.graphContext.childSets.direct.length === 0, `${name}'s has no child sets; got ${show(e.graphContext.childSets)}`);
    const p = X.problemsOf(wordSchema(), e);
    assert(!p.problem && Array.isArray(p.problems) && p.problems.length === 0, `${name}'s entry passes firmware 1.0.0's word schema; got ${show(p).slice(0, 600)}`);
  }
  const beagle = out.store[psOf(out.state, 'beagle')[0]];
  assert(sameKeys(beagle.graphContext.elements.direct.map((x) => x.tapestryKey), [t.pp, t.name, t.color, t.shade]), 'beagle\'s entry names its four, nested shade among them');
});

// ── AC5: the brain rules ──
test('PM17a [AC5; guard]: the check sees a Properties Set: cat\'s, holding its primary property with no link from property\'s superset, is R6\'s finding (passes now)', async () => {
  const { state } = await base();
  const guard = copy(state);
  const catPs = nodeOf(guard, psOf(guard, 'cat')[0]);
  const catPp = nodeOf(guard, PS.treeOf(guard, keyOfName(guard, 'cat'))[0]);
  guard.rels.push({ eid: guard.nextEid++, type: 'HAS_ELEMENT', from: catPs.eid, to: catPp.eid, props: {} });
  const seen = direct(guard, [], { check: true }).check;
  assert(show(seen.rules) === show(['r6', 'r9']), `R6 and R9 ran; got ${show(seen.rules)} ${show(seen.notRun).slice(0, 300)}`);
  assert(seen.violations.some((v) => v.rule === 'r6' && v.key === catPs.props.tapestryKey), `R6 names cat's Properties Set when it holds elements with no parent; got ${show(seen.violations).slice(0, 600)}`);
  const clean = direct(state, [], { check: true }).check;
  const sets = new Set(judgedSets(state).flatMap(([, keys]) => keys));
  assert(!clean.violations.some((v) => sets.has(v.key)), `before the migration no Properties Set starts a class-thread link, so neither rule names one; got ${show(clean.violations.filter((v) => sets.has(v.key)))}`);
});

test('PM17 [AC5]: rules check-brain over the migrated graph: R6 and R9 name no Properties Set', async () => {
  const { state } = await base();
  const out = direct(state, ['plan', 'apply'], { check: true });
  assert(show(out.check.rules) === show(['r6', 'r9']), `R6 and R9 ran; got ${show(out.check.rules)} ${show(out.check.notRun).slice(0, 300)}`);
  const sets = new Set(judgedSets(out.state).flatMap(([, keys]) => keys));
  const named = out.check.violations.filter((v) => sets.has(v.key));
  assert(named.length === 0, `no finding of R6 or R9 names a Properties Set; got ${show(named.slice(0, 5))}`);
});

test('PM17b [AC5]: a whole-graph graph list-misfits over the migrated graph names no Properties Set, and names no node it didn\'t name before', async () => {
  const { state } = await base();
  const was = direct(state, [], { misfits: true });
  assert(!was.crashed && was.misfits, `setup: list-misfits runs over the fixture before the migration; got ${show(was.crashed || was).slice(0, 500)}`);
  const out = direct(state, ['plan', 'apply'], { misfits: true });
  assert(!out.crashed && out.misfits, `list-misfits ran after the migration; got ${String(show(out.crashed || out.missing || 'no misfits answer')).slice(0, 500)}`);
  const sets = new Set(judgedSets(out.state).flatMap(([, keys]) => keys));
  const named = out.misfits.named.filter((k) => sets.has(k));
  assert(named.length === 0, `no Properties Set is named a misfit; got ${show(named.slice(0, 5))}`);
  const before = new Set(was.misfits.named);
  const fresh = out.misfits.named.filter((k) => !before.has(k));
  assert(fresh.length === 0, `the migration makes no node a misfit that wasn't one; got ${show(fresh.slice(0, 5))}`);
});

// ── Review round 1 (ADR graph-operations-first-slice/0127 Amendment 1) ──
/** The json tag node of the node keyed `key`, made (NostrEventTag, as the import leaves one) when it has none. */
function jsonTagOf(s, key) {
  const n = nodeOf(s, key);
  const r = s.rels.find((x) => x.type === 'HAS_TAG' && x.from === n.eid && (s.nodes.find((t) => t.eid === x.to) || { props: {} }).props.type === 'json');
  if (r) return s.nodes.find((t) => t.eid === r.to);
  const t = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: `${n.props.uuid}:json`, type: 'json', value: '', tapestryKey: crypto.randomUUID() } };
  s.nodes.push(t);
  s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: n.eid, to: t.eid, props: {} });
  return t;
}
const ONLY_COPY = 'This description is held in the Tapestry LMDB alone: the json tag points back at this entry';
const ONLY_SECTION = { text: 'a section only the store holds', n: 7 };

test('PM21 [Amendment 1 item 3; review finding 1, blocking; BIBLE §30]: an owed Properties Set\'s existing store entry keeps its content through apply: cat\'s, whose json tag reads lmdb:<its own key>, keeps its description and propertiesSet; bird\'s keeps a section only the store holds; both entries\' graphContext names the new elements and parent', async () => {
  const { state, k } = await base();
  const s = copy(state);
  const cat = psOf(s, 'cat')[0];
  const bird = psOf(s, 'bird')[0];
  jsonTagOf(s, cat).props.value = `lmdb:${cat}`;
  const store = {
    [cat]: { word: { slug: 'cat-properties', name: 'the set of properties for the concept of cats', description: ONLY_COPY, wordTypes: ['word', 'set', 'propertiesSet'] }, set: { slug: 'cat-properties', name: 'cat properties', description: ONLY_COPY } },
    [bird]: { word: { slug: 'bird-properties', name: 'the set of properties for the concept of birds', wordTypes: ['word', 'set', 'propertiesSet'] }, set: { slug: 'bird-properties', name: 'bird properties' }, keptByTheOwner: ONLY_SECTION },
  };
  const out = direct(s, ['plan', 'apply'], { store });
  const r = stepOf(out, 1).report;
  assert(r.labelled === 14 && r.cacheOutOfDate === 0, `the run made every owed set in line and derived each again; got ${show(r)}`);
  const c = out.store[cat];
  assert(c && c.set && c.set.description === ONLY_COPY && c.word && c.word.description === ONLY_COPY,
    `cat's entry keeps its description, found nowhere else (its json tag reads lmdb:<its own key>): the cache refresh derives it again without removing it first (seed-firmware's refreshCache with the key on its records list, not its json list); got ${show(c).slice(0, 600)}`);
  assert(Array.isArray(c.word.wordTypes) && c.word.wordTypes.includes('propertiesSet'), `cat's entry keeps propertiesSet among its word types (Decision 7); got ${show(c.word.wordTypes)}`);
  const b = out.store[bird];
  assert(b && show(b.keptByTheOwner) === show(ONLY_SECTION), `bird's entry keeps the section only the store held; got ${show(b).slice(0, 600)}`);
  assert(Array.isArray(b.word && b.word.wordTypes) && b.word.wordTypes.includes('propertiesSet'), `bird's entry keeps propertiesSet; got ${show(b && b.word)}`);
  for (const [name, key, e] of [['cat', cat, c], ['bird', bird, b]]) {
    const els = ((e.graphContext && e.graphContext.elements && e.graphContext.elements.direct) || []).map((x) => x.tapestryKey);
    assert(els.length > 0 && sameKeys(els, PS.treeOf(out.state, keyOfName(out.state, name))), `${name}'s entry's graphContext names the elements the run added, its property tree; got ${show(els)} for ${key}`);
    const parents = ((e.graphContext && e.graphContext.parentSets && e.graphContext.parentSets.direct) || []).map((x) => x.tapestryKey);
    assert(show(parents) === show([k.propertySuperset]), `${name}'s entry's graphContext names property's superset as its parent; got ${show(parents)}`);
  }
});

test('PM22 [Amendment 1 item 1; review finding 3]: extras are counted as the property writes count them: a node beagle\'s Properties Set holds by HAS_ELEMENT that is a GraphChange, or isn\'t labelled TapestryNode, is no extra; rover, a TapestryNode outside its tree, is: plan and report count 1; all three links are kept', async () => {
  const { state } = await base();
  const s = copy(state);
  const ps = nodeOf(s, psOf(s, 'beagle')[0]);
  const rover = s.nodes.find((n) => n.props.uuid === `39999:${TA}:rover`);
  const change = { eid: s.nextEid++, labels: ['GraphChange', 'TapestryNode'], props: { tapestryKey: crypto.randomUUID(), operation: 'graph add-property', at: 1765000000 } };
  const bare = { eid: s.nextEid++, labels: ['ListItem'], props: { uuid: `39999:${TA}:not-a-tapestry-node`, name: 'not a tapestry node' } };
  s.nodes.push(change, bare);
  for (const to of [rover, change, bare]) s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: ps.eid, to: to.eid, props: {} });
  const out = direct(s, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  const r = stepOf(out, 1).report;
  assert(countOf(p.details.extras) === 1, `the plan counts one extra, rover; a GraphChange or a node not labelled TapestryNode is no extra (Amendment 1 item 1); got ${show(p.details.extras)}`);
  assert(countOf(r.extras) === 1, `the report counts one extra, rover; got ${show(r.extras)}`);
  assert(r.labelled === 14, `(the run ran: 14 labelled; got ${show(r)})`);
  for (const [what, to] of [['rover', rover], ['the GraphChange', change], ['the node not labelled TapestryNode', bare]]) {
    assert(out.state.rels.some((x) => x.type === 'HAS_ELEMENT' && x.from === ps.eid && x.to === to.eid), `the link to ${what} is kept (BIBLE §30)`);
  }
});

test('PM27 [Amendment 1 item 1; review round 2, nit N1]: two HAS_ELEMENT links from beagle\'s Properties Set to rover, a TapestryNode outside its tree, count as one extra, as a property write counts it: plan and report count 1; both links are kept', async () => {
  const { state } = await base();
  const s = copy(state);
  const ps = nodeOf(s, psOf(s, 'beagle')[0]);
  const rover = s.nodes.find((n) => n.props.uuid === `39999:${TA}:rover`);
  const links = [s.nextEid++, s.nextEid++];
  for (const eid of links) s.rels.push({ eid, type: 'HAS_ELEMENT', from: ps.eid, to: rover.eid, props: {} });
  const out = direct(s, ['plan', 'apply']);
  const p = stepOf(out, 0).plan;
  const r = stepOf(out, 1).report;
  assert(countOf(p.details.extras) === 1, `the plan counts rover once, however many links reach it (Amendment 1 item 1: an extra is a node); got ${show(p.details.extras)}`);
  assert(countOf(r.extras) === 1, `the report counts rover once; got ${show(r.extras)}`);
  assert(r.labelled === 14, `(the run ran: 14 labelled; got ${show(r)})`);
  for (const eid of links) assert(out.state.rels.some((x) => x.eid === eid), `each link to rover is kept (BIBLE §30)`);
});

const DEADLOCK = 'Neo.TransientError.Transaction.DeadlockDetected';
test('PM23 [Amendment 1 item 4; review finding 5]: a batch that meets a transient deadlock is tried again: each of two batches fails its first try, and the run completes with every owed Properties Set in line', async () => {
  const { state, k } = await base();
  const { state: s, sets } = withMany(state, 250);
  const out = direct(s, ['plan', 'apply'], { fail: { code: DEADLOCK, times: 1 }, mayCrash: true });
  assert(!out.crashed, `the run completes after each batch's deadlock: the batch is tried again (Amendment 1 item 4); got ${String(out.crashed).slice(0, 600)}`);
  const failed = out.log.filter((e) => e.failed === DEADLOCK);
  assert(failed.length === 2, `(each of the two batches failed once; got ${failed.length})`);
  const r = stepOf(out, 1).report;
  assert(r.labelled === 264 && r.linked === 264 && r.elementsAdded === 267, `264 labelled and linked, 267 elements, as with no deadlock; got ${show(r).slice(0, 300)}`);
  for (const ps of sets.slice(0, 2).concat(sets.slice(-2))) {
    const n = nodeOf(out.state, ps);
    const h = out.state.rels.find((x) => x.type === 'IS_THE_PROPERTIES_SET_FOR' && x.from === n.eid).to;
    assert(PS.inLine(out.state, out.state.nodes.find((x) => x.eid === h).props.tapestryKey, k.propertySuperset), `${n.props.name}'s is in line`);
  }
  for (const name of OWED) assert(PS.inLine(out.state, keyOfName(out.state, name), k.propertySuperset), `${name}'s is in line`);
});

test('PM24 [Amendment 1 item 4; review finding 5]: a batch that meets a transient deadlock on three tries fails the run, tried three times; an error that isn\'t transient fails it at once, tried once', async () => {
  const { state } = await base();
  const out = direct(state, ['plan', 'apply'], { fail: { code: DEADLOCK, times: 3 }, mayCrash: true });
  const tries = Object.values(out.tries || {});
  assert(tries.length >= 1 && tries[0] === 3, `the batch is tried three times before the run fails (Amendment 1 item 4); got ${show(out.tries)}`);
  assert(out.crashed && out.crashed.includes(DEADLOCK) || /deadlock/i.test(String(out.crashed)), `after three tries the run fails, with the deadlock's error; got ${String(out.crashed).slice(0, 400)}`);
  assert(!(out.results || []).some((x) => x.step === 'apply' && x.report), `apply answers no report: the run failed; got ${show(out.results).slice(0, 300)}`);
  const other = direct(state, ['plan', 'apply'], { fail: { code: 'Neo.ClientError.Statement.SyntaxError', times: 3 }, mayCrash: true });
  assert(other.crashed && show(Object.values(other.tries || {})) === show([1]), `an error that isn't transient isn't tried again: one try, and the run fails; got tries ${show(other.tries)}, ${String(other.crashed).slice(0, 200)}`);
});

/** SEED with `n` more header-only concepts of another author, OTHER. */
function withOthers(state, n) {
  const s = copy(state);
  const keys = [];
  for (let i = 0; i < n; i++) {
    const node = { eid: s.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { pubkey: C.OTHER, kind: 39998, uuid: `39998:${C.OTHER}:imported-${i}`, name: `imported list ${i}`, tapestryKey: crypto.randomUUID() } };
    s.nodes.push(node);
    keys.push(node.props.tapestryKey);
  }
  return { state: s, keys };
}

test('PM25 [Amendment 1 item 5; review finding 8]: the plan counts other authors\' concepts without listing them: with 300 more of another author\'s headers, leftOut other-author is 303, and no statement the plan sends answers a row naming another author\'s header', async () => {
  const { state } = await base();
  const { state: s, keys } = withOthers(state, 300);
  const others = new Set([...keys, ...['nostr relay', 'recipe', 'theirs'].map((n) => keyOfName(s, n))]);
  const out = direct(s, ['plan'], { recordRows: true });
  const p = stepOf(out, 0).plan;
  assert(p.details && p.details.leftOut && p.details.leftOut['other-author'] === 303, `leftOut other-author counts all 303 (the 3 of SEED and 300 more); got ${show(p.details && p.details.leftOut)}`);
  assert(show(p.changes) === show({ labels: 14, links: 14, elements: 17 }), `(the own concepts are judged as before; got ${show(p.changes)})`);
  const naming = out.log.filter((e) => e.via === 'system' && Array.isArray(e.answered) && e.answered.some((row) => Object.values(row || {}).some((v) => others.has(v))));
  const rowsNaming = naming.reduce((n, e) => n + e.answered.filter((row) => Object.values(row || {}).some((v) => others.has(v))).length, 0);
  assert(naming.length === 0, `the plan reads only the assistant's headers and counts the others in Cypher (Amendment 1 item 5); ${rowsNaming} rows named another author's header, from ${show(naming.map((e) => e.query.slice(0, 160)))}`);
});

test('PM26 [Amendment 1 item 5; review finding 8]: describe\'s first sentence counts every Properties Set the run changed: with cat\'s already labelled Set (it lacked its link and element) and bird\'s labelled and linked (it lacked its element), it says 14, not the 12 it labelled', async () => {
  const { state, k } = await base();
  const s = copy(state);
  const cat = nodeOf(s, psOf(s, 'cat')[0]);
  cat.labels.push('Set');
  const bird = nodeOf(s, psOf(s, 'bird')[0]);
  bird.labels.push('Set');
  s.rels.push({ eid: s.nextEid++, type: 'IS_A_SUPERSET_OF', from: nodeOf(s, k.propertySuperset).eid, to: bird.eid, props: {} });
  const out = direct(s, ['plan', 'apply']);
  const r = stepOf(out, 1).report;
  assert(r.labelled === 12 && r.linked === 13 && r.elementsAdded === 17, `(setup: 12 labelled, 13 linked, 17 elements added; got ${show(r)})`);
  const words = stepOf(out, 1).words;
  const first = String(words).split(/\.\s+(?=[A-Z0-9])/)[0];
  assert(/\b14\b/.test(first) && !/\b12\b/.test(first), `the first sentence counts the 14 Properties Sets the run changed, whether labelled, linked or given elements; got ${show(first)}`);
});

// ── the route ──
test('PM18 [AC3; Decision 6]: lifecycle migrate properties-sets-are-sets: done, a backup named, the counts in words; again: already-applied, no backup; status after: applied, with its last run', async () => {
  const { run, inst } = await routeRun();
  const d = S.okData(run, 'run');
  assert(d.migration === NAME && d.state === 'done' && typeof d.backup === 'string' && d.backup.length > 0, `done, a backup named; got ${show(d).slice(0, 500)}`);
  assert(d.report && d.report.labelled === 14 && d.report.linked === 14, `the report: labelled 14, linked 14; got ${show(d.report)}`);
  assert(/\b14\b|fourteen/i.test(String(d.note)), `the note gives the count in words; got ${show(d.note)}`);
  const again = S.okData(run, 'again');
  assert(again.state === 'already-applied' && again.backup === null && again.runId === null, `already-applied, no backup, no run; got ${show(again).slice(0, 400)}`);
  assert(F.backupIds(inst.backupsDir).length === 1, `one backup, the first run's; got ${F.backupIds(inst.backupsDir).length}`);
  assert(conceptLog(inst).some((e) => e.write), 'the run wrote to the graph');
  const w = migrationOf(S.okData(run, 'after'), NAME);
  assert(w && w.applied === true && w.lastRun && w.lastRun.outcome === 'done' && w.lastRun.backup === d.backup, `applied, its last run done with the backup; got ${show(w)}`);
});

test('PM19 [AC3; Decision 8]: lifecycle migrate\'s words name the fifth migration: its summary or description, and its migration input, say properties-sets-are-sets writes a label and links and deletes nothing', () => {
  delete require.cache[require.resolve(MIGRATE)];
  const decl = require(MIGRATE);
  const text = [decl.summary, ...[].concat(decl.description || [])].join(' ');
  assert(text.includes(NAME), `migrate's summary or description names ${NAME}; got ${show(text).slice(0, 400)}`);
  const at = text.indexOf(NAME);
  const near = text.slice(Math.max(0, at - 400), at + 600);
  assert(/label/i.test(near) && /link/i.test(near) && /delet|remov/i.test(near), `the words near it say a label and links, and nothing deleted; got ${show(near)}`);
  const input = decl.inputs && decl.inputs.migration;
  assert(input && show(input).includes(NAME), `the migration input names it; got ${show(input).slice(0, 400)}`);
  const m = require(MIGRATIONS).byName(NAME);
  assert(m && typeof m.summary === 'string' && /Properties Set|set of properties/i.test(m.summary), `the entry's summary says what it does; got ${show(m && m.summary)}`);
});

test('PM20 [AC3; Decision 6]: the report\'s words give the counts and name what was left out', async () => {
  const { state } = await base();
  const words = stepOf(direct(state, ['plan', 'apply']), 1).words;
  assert(typeof words === 'string' && /\b14\b/.test(words), `the words give the count, 14; got ${show(words)}`);
  assert(/another author|other author/i.test(words) && /no Properties Set|no set of properties|without a Properties Set/i.test(words), `the words name what was left out, other authors' and those with none; got ${show(words)}`);
});

module.exports = { run: () => S.run() };

if (require.main === module) {
  module.exports.run().then((r) => process.exit(r.fail ? 1 : 0));
}
