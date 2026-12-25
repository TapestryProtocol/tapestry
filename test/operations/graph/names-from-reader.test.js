'use strict';
/**
 * The graph operations take relationship names and firmware addresses from the reader: its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/93-graph-operations-read-names-from-the-reader.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0093-graph-operations-read-names-from-the-reader.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/93-graph-operations-read-names-from-the-reader.test-plan.md
 *
 * Stack-free. The reader is src/lib/installedFirmware.js, the files module src/api/normalize/firmware.js, K
 * src/operations/catalog/graph/_concepts.js. Each in-process check runs in a child of its own, so every module is
 * required fresh, with TA_PUBKEY set to graphOpsSuite.js's TA and TAPESTRY_FIRMWARE_DIR as the test says (the files
 * module reads it once, when it loads). The harness runs are over test/helpers/installedFirmwareGraph.js's
 * seedFirmware added to the seeds the operations' own suites use.
 *
 *   GN1  with no load, K.rel() is the reader's rel(), the kernel's eleven; _fields.js's, _sets.js's and _walk.js's
 *        maps and _schemas.js's name are the kernel's
 *   GN2  after those calls, the files module was never required
 *   GN3  K.firmwareUuid answers the seventeen kernel slugs with no load and an empty folder; dog only once a loaded list
 *        names it; nothing with no assistant key
 *   GN4  _elements.js's changedElsewhere and madeElsewhere answer by the reader's addresses, the folder empty
 *   GN5  K.isFirmware follows the reader's list (story 110); firmwareHeadersIn is gone
 *   GN6  K.isFirmware with the folder empty and nothing read answers from the reader
 *   GN7  through the harness with firmwareLoad 'through-graph': F1 and F2 run before the walk's first statement, once
 *        a run; a walk refused for its inputs runs nothing
 *   GN8  with the harness's own load, the log holds neither, the answer is the same, and a failing graph still fails
 *        the walk's own first read
 *   GN8a with firmwareLoad 'through-graph' and the graph failing: the load fails, is recorded, and the walk goes on to
 *        fail at its own first read, its own 500 (review round 1, findings 2 and 3)
 *   GN8b the graph failing the load's first statement only: the walk answers as it does with no failure, problems()
 *        says load-failed, and a log line names the operation (review round 1, finding 2)
 *   GN7a the refused walks in a run of their own: no load, no statement (review round 1, finding 1)
 *   GN8c in process: a failed load puts load-failed in problems() and keeps the answers; the next good load clears it
 *   GN9  source checks: no relAlias, no conceptUuid( and no manifestUuid (story 110), every slug code names is a kernel slug,
 *        write.js untouched
 *   GN10 the helpers follow the graph: an element with another alias for CORE_NODE_JSON_SCHEMA changes their name
 *   GN11 with the folder empty, every helper of GN1 and GN3 and the brain rules' handles answer, and neither the files
 *        module nor anything under src/firmware/ is loaded
 *   GN12 graph walk, list-elements, list-relationships and search answer with the folder empty as with firmware/active
 *   GN13 over a dead graph, list-elements and export nostr with no inputs refuse them as before the load: 400
 *        concept-or-set and no-scope (review round 1, finding 3)
 *   GN14 the load goes through the graph for a write (create-set, before its transaction opens), a rules read
 *        (list-rules) and export nostr (review round 1, finding 7)
 *
 * Story graph-operations-first-slice #111 (ADR graph-operations-first-slice/0111 Decisions 1 and 9): the load runs a
 * third statement, F3, over the graph-rule concept's elements, so GN7, GN8 and GN14 count three. F3 is F1 with one more
 * column, so the fake's log, which cuts a statement at 200 characters, shows the two alike.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const H = require('../../helpers/installedFirmwareGraph');
const { emptyState, writeState, readState } = require('../../helpers/graphFake');
const { seedWalk, THREAD_TYPES } = require('../../helpers/walkGraph');
const { seedElements } = require('../../helpers/elementsGraph');
const { seedRelationships } = require('../../helpers/relationshipsGraph');
const { seedSearch } = require('../../helpers/searchGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the graph operations take names and addresses from the reader');

const READER = path.join(ROOT, 'src/lib/installedFirmware.js');
const ENGINE = path.join(ROOT, 'test/helpers/cypherEngine.js');
const ACTIVE = path.join(ROOT, 'firmware/active');
const G = 'src/operations/catalog/graph';
const SPAWN = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 };

const KERNEL_REL = Object.freeze({
  INIT: 'IS_THE_CONCEPT_FOR', PROP: 'IS_A_SUPERSET_OF', TERM: 'HAS_ELEMENT', SCHEMA: 'IS_THE_JSON_SCHEMA_FOR',
  PRIMARY: 'IS_THE_PRIMARY_PROPERTY_FOR', PROPERTIES: 'IS_THE_PROPERTIES_SET_FOR', TREE: 'IS_THE_PROPERTY_TREE_GRAPH_FOR',
  CORE: 'IS_THE_CORE_GRAPH_FOR', GRAPH: 'IS_THE_CONCEPT_GRAPH_FOR', MEMBER: 'IS_A_PROPERTY_OF', ENUM: 'ENUMERATES',
});
const FIELD_KEYS = ['INIT', 'PROP', 'TERM', 'SCHEMA', 'PRIMARY', 'MEMBER'];
const THREAD_KEYS = ['INIT', 'PROP', 'TERM'];
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const oneLine = (q) => String(q).replace(/\s+/g, ' ').trim();

let EMPTY = null;
/** An empty folder for TAPESTRY_FIRMWARE_DIR, where the files module's getManifest() throws. */
const empty = () => { if (!EMPTY) EMPTY = tmp('names-from-reader-no-firmware-'); return EMPTY; };
const folder = (which) => ({ TAPESTRY_FIRMWARE_DIR: which === 'empty' ? empty() : ACTIVE });

/**
 * Run `fn(ctx, args)` in a child: ctx { TA, state, read (the Cypher engine over ctx.state), R (the reader), req(path
 * under the checkout), cached() (the keys of require.cache, relative to the checkout) }. env overrides the child's
 * environment (null unsets). → what fn returned, or a throw naming the child's error.
 */
function inChild(fn, { state = emptyState(), args = null, env = {} } = {}) {
  if (!fs.existsSync(READER)) throw new Error('src/lib/installedFirmware.js does not exist (story 80)');
  const dir = tmp('names-from-reader-');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ state, args, fn: fn.toString() }));
  const script = `
    const fs = require('fs');
    const path = require('path');
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const spec = JSON.parse(fs.readFileSync(${show(specFile)}, 'utf8'));
      const E = require(${show(ENGINE)});
      const root = ${show(ROOT)};
      const ctx = {
        state: spec.state, TA: process.env.TA_PUBKEY || null,
        read: async (cypher, params) => E.run(ctx.state, cypher, params || {}).rows,
        req: (p) => require(path.join(root, p)),
        cached: () => Object.keys(require.cache).filter((k) => k.startsWith(root + path.sep)).map((k) => path.relative(root, k).split(path.sep).join('/')),
      };
      ctx.R = require(${show(READER)});
      const fn = eval('(' + spec.fn + ')');
      out({ ok: await fn(ctx, spec.args) });
    })().catch((e) => out({ error: String((e && e.stack) || e) }));`;
  const env2 = S.childEnv(dir);
  for (const [k, v] of Object.entries(env)) { if (v === null) delete env2[k]; else env2[k] = v; }
  const r = spawnSync(process.execPath, ['-e', script], { ...SPAWN, cwd: ROOT, env: env2 });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.error) throw new Error(`the child failed: ${res.error.split('\n').slice(0, 4).join(' | ')}`);
  return res.ok;
}

/**
 * What the helpers of AC1 answer, called in the child (no closure): K.rel(), the reader's rel(), _fields.js's map as its
 * statements carry it, _sets.js's aliases(), _walk.js's types(), _schemas.js's name and _allMisfits.js's statement.
 */
async function names(ctx) {
  const K = ctx.req('src/operations/catalog/graph/_concepts.js');
  const F = ctx.req('src/operations/catalog/graph/_fields.js');
  const St = ctx.req('src/operations/catalog/graph/_sets.js');
  const W = ctx.req('src/operations/catalog/graph/_walk.js');
  const Sc = ctx.req('src/operations/catalog/graph/_schemas.js');
  const AM = ctx.req('src/operations/catalog/graph/_allMisfits.js');
  const said = [];
  const rec = async (cypher) => { said.push(cypher); return []; };
  await F.conceptOf(rec, 'k');
  await F.propertyNodeOf(rec, { key: 'k', wrapped: false, oKey: 'o' }, 'f');
  await F.elementsOf(rec, { key: 'k', oKey: null }, 1);
  const fields = said.join('\n');
  said.length = 0;
  await Sc.schemaOf(rec, 'k');
  const schemas = said.join('\n');
  // HAS_TAG is written out in the statements, not taken from a map, so it is left out here.
  const typesIn = (text) => [...new Set([...text.matchAll(/\[:`?([A-Z][A-Z0-9_]*)`?(?:\*[^\]]*)?\]/g)].map((m) => m[1]))].filter((t) => t !== 'HAS_TAG').sort();
  return {
    K: K.rel(), R: ctx.R.rel(), fields: typesIn(fields), sets: St.aliases(), walk: W.types(), schemas: typesIn(schemas),
    allMisfits: AM.conceptsCountOf(),
  };
}
const NAMES = names.toString();

// ── names from the reader ──

test('GN1 [AC1]: with no load, K.rel() is the reader\'s, the kernel\'s eleven; _fields.js, _sets.js, _walk.js and _schemas.js name the kernel\'s types', () => {
  const a = inChild(new Function('ctx', `const names = ${NAMES}; return names(ctx);`), { env: folder('active') });
  assert(JSON.stringify(a.K) === JSON.stringify(a.R), `K.rel() deep-equals the reader's rel(); got ${show(a.K)} and ${show(a.R)}`);
  assert(JSON.stringify(a.K) === JSON.stringify(KERNEL_REL), `rel() is the kernel's eleven; got ${show(a.K)}`);
  const want = Object.values(pick(KERNEL_REL, FIELD_KEYS)).sort();
  assert(JSON.stringify(a.fields) === JSON.stringify(want), `_fields.js's statements carry the kernel's ${FIELD_KEYS.join(', ')}; got ${show(a.fields)}`);
  assert(JSON.stringify(a.sets) === JSON.stringify(pick(KERNEL_REL, THREAD_KEYS)), `_sets.js's aliases() are the kernel's three; got ${show(a.sets)}`);
  assert(JSON.stringify(a.walk) === JSON.stringify(pick(KERNEL_REL, THREAD_KEYS)), `_walk.js's types() are the kernel's three; got ${show(a.walk)}`);
  assert(a.schemas.includes('IS_THE_JSON_SCHEMA_FOR'), `_schemas.js's statement names IS_THE_JSON_SCHEMA_FOR; got ${show(a.schemas)}`);
  assert(a.allMisfits.includes('[:IS_THE_JSON_SCHEMA_FOR]'), `_allMisfits.js's statement names IS_THE_JSON_SCHEMA_FOR; got ${show(a.allMisfits)}`);
});

test('GN2 [AC1]: after those calls the files module was never required', () => {
  const a = inChild(new Function('ctx', `const names = ${NAMES}; return names(ctx).then(() => ctx.cached());`), { env: folder('active') });
  const files = a.filter((k) => k.endsWith('src/api/normalize/firmware.js'));
  assert(files.length === 0, `no module loaded is the files module; got ${show(files)}`);
});

// ── addresses from the reader ──

test('GN3 [AC2]: K.firmwareUuid answers the seventeen kernel slugs with no load and no folder; dog once a loaded list names it; nothing with no assistant', () => {
  const state = emptyState();
  H.seedFirmware(state, { list: { version: '1.0.0', nodes: [`39998:${TA}:dog`] } });
  state.nodes.push({ eid: state.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid: `39998:${TA}:dog`, name: 'dog', kind: 39998, pubkey: TA, tapestryKey: 'dog-header-key' } });
  const fn = new Function('ctx', 'args', `
    const K = ctx.req('src/operations/catalog/graph/_concepts.js');
    const before = Object.fromEntries(args.slugs.map((s) => [s, K.firmwareUuid(s)]));
    const dogBefore = K.firmwareUuid('dog');
    if (!args.load) return { before, dogBefore };
    return ctx.R.ensure(ctx.read).then(() => ({ before, dogBefore, dogAfter: K.firmwareUuid('dog'), problems: ctx.R.problems() }));`);
  const a = inChild(fn, { state, args: { slugs: H.SLUGS, load: true }, env: folder('empty') });
  for (const s of H.SLUGS) assert(a.before[s] === `39998:${TA}:${s}`, `firmwareUuid(${s}) is 39998:<TA>:${s} with no load and the folder empty; got ${show(a.before[s])}`);
  assert(a.dogBefore === null, `firmwareUuid('dog') is null with no list; got ${show(a.dogBefore)}`);
  assert(a.dogAfter === `39998:${TA}:dog`, `after a load whose list names dog's header, firmwareUuid('dog') is its address; got ${show(a.dogAfter)} (problems ${show(a.problems)})`);
  const none = inChild(fn, { args: { slugs: H.SLUGS, load: false }, env: { ...folder('empty'), TA_PUBKEY: null } });
  assert(Object.values(none.before).every((x) => x === null) && none.dogBefore === null, `with no assistant key every slug answers null; got ${show(none)}`);
});

test('GN4 [AC2]: _elements.js\'s changedElsewhere and madeElsewhere answer by the reader\'s addresses, the folder empty', () => {
  const a = inChild((ctx) => {
    const X = ctx.req('src/operations/catalog/graph/_elements.js');
    return {
      changed: X.changedElsewhere({ conceptUuids: [`39998:${ctx.TA}:property`] }),
      made: X.madeElsewhere(`39998:${ctx.TA}:superset`),
      dog: X.madeElsewhere(`39998:${ctx.TA}:dog`),
    };
  }, { env: folder('empty') });
  const c = a.changed;
  assert(c && c.slug === 'property' && c.operation === 'graph update-property' && c.by === 'concept' && c.what === 'a property', `changedElsewhere names the property concept, by concept; got ${show(c)}`);
  assert(JSON.stringify(a.made) === JSON.stringify({ slug: 'superset', operation: 'graph create-concept' }), `madeElsewhere(superset) is create-concept's; got ${show(a.made)}`);
  assert(a.dog === null, `madeElsewhere(dog) is null; got ${show(a.dog)}`);
});

// ── what firmware made is unchanged ──

test('GN5 [AC3; story 110]: K.isFirmware follows the reader: over a list naming dog it is true for dog and false for what the list doesn\'t name; with renamed types the answers don\'t move', () => {
  // Story graph-operations-first-slice #110 (ADR 0110 Decision 2): firmwareHeadersIn is gone, and isFirmware reads the
  // installed-firmware list, not the folder's manifest.
  const run = (change) => {
    const state = emptyState();
    state.nodes.push({ eid: state.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid: `39998:${TA}:dog`, name: 'dog', kind: 39998, pubkey: TA, tapestryKey: 'dog-key' } });
    H.seedFirmware(state, { list: { version: '1.0.0', nodes: [`39998:${TA}:dog`] }, ...(change ? { change } : {}) });
    return inChild(new Function('ctx', `
      return ctx.R.ensure(ctx.read, { now: 0 }).then(() => {
        const K = ctx.req('src/operations/catalog/graph/_concepts.js');
        return {
          has: typeof K.firmwareHeadersIn,
          dog: K.isFirmware('39998:' + ctx.TA + ':dog'),
          others: [K.isFirmware('39998:' + ctx.TA + ':beagle'), K.isFirmware('39998:' + 'ee'.repeat(32) + ':dog'), K.isFirmware(null)],
        };
      });`), { state, env: folder('empty') });
  };
  const plain = run(null);
  assert(plain.has === 'undefined', `_concepts.js no longer exports firmwareHeadersIn; got ${show(plain.has)}`);
  assert(plain.dog === true, `isFirmware is true for dog, which the list names; got ${show(plain.dog)}`);
  assert(plain.others.every((x) => x === false), `isFirmware is false for beagle, another key's dog and null; got ${show(plain.others)}`);
  const renamed = run({ CORE_NODE_JSON_SCHEMA: { alias: 'HOLDS_THE_SCHEMA_FOR' } });
  assert(JSON.stringify({ dog: renamed.dog, others: renamed.others }) === JSON.stringify({ dog: plain.dog, others: plain.others }), `with renamed types the answers are the same; got ${show(renamed)}`);
});

test('GN6 [AC3; story 110]: K.isFirmware with the folder empty and nothing read answers from the reader, taking the assistant\'s headers for firmware\'s', () => {
  const a = inChild((ctx) => {
    const K = ctx.req('src/operations/catalog/graph/_concepts.js');
    try { return { mine: K.isFirmware(`39998:${ctx.TA}:set`), other: K.isFirmware(`39998:${'ee'.repeat(32)}:set`) }; } catch (e) { return { threw: e.message }; }
  }, { env: folder('empty') });
  assert(a.mine === true && a.other === false, `isFirmware answers, true for the assistant's header and false for another key's; got ${show(a)}`);
});

// ── loaded before an operation runs ──

const WALK = '/api/tapestry/graph/walk';
const qs = (params) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(params)) for (const x of [].concat(v)) u.append(k, String(x)); return u.toString(); };

/** F1 to F4 as the reader writes them over a graph with no list, one line and cut as the Cypher fake's log cuts them, and F3's parameters. */
let STATEMENTS = null;
function readerStatements() {
  if (STATEMENTS) return STATEMENTS;
  const said = inChild((ctx) => {
    const out = [];
    return ctx.R.ensure(async (cypher, params) => { out.push([cypher, params]); return []; }).then(() => out);
  });
  // Over a graph with no list the load runs F4 as well (story graph-operations-first-slice #110); the runs below hold
  // the harness's list, so their loads run F1, F2 and F3 alone.
  assert(said.length === 4, `the reader's load over an empty graph runs four statements; got ${said.length}`);
  assert(show(said[2][1]) === show({ handle: `39998:${TA}:graph-rule` }), `the third's parameters are the graph-rule concept's handle; got ${show(said[2][1])}`);
  STATEMENTS = said.map(([q]) => oneLine(q).slice(0, 200));
  return STATEMENTS;
}

/** seedWalk() plus the firmware, made once, so every run has the same keys. */
let WALK_SEED = null;
function walkSeed() {
  if (WALK_SEED) return WALK_SEED;
  const seed = seedWalk();
  H.seedFirmware(seed.state);
  WALK_SEED = seed;
  return seed;
}
/** A walk's state, a copy of walkSeed()'s with `extra` over it, written to a file of its own. */
function walkState(extra = {}) {
  const seed = walkSeed();
  const state = { ...JSON.parse(JSON.stringify(seed.state)), ...extra };
  const dir = tmp('names-from-reader-walk-');
  const file = path.join(dir, 'graph.json');
  writeState(file, state);
  return { seed, file, dir };
}
const walkParams = (k) => ({ from: k.header, types: THREAD_TYPES, direction: 'out', pov: 'everyone', limit: 200, depth: 1 });
function walkRun({ firmwareLoad, failing = false, failFirst = false, refusedOnly = false } = {}) {
  const w = walkState(failing ? { failures: { unreachable: { after: 0 } } } : failFirst ? { failures: { failReads: { times: 1 } } } : {});
  const k = w.seed.keys;
  const refused = [
    { id: 'missing', method: 'GET', url: `${WALK}?${qs({ depth: 1 })}`, caller: 'owner' },
    { id: 'invalid', method: 'GET', url: `${WALK}?${qs({ from: k.header, depth: 'abc' })}`, caller: 'owner' },
  ];
  const requests = refusedOnly ? refused : (failing || failFirst)
    ? [{ id: 'walk', method: 'GET', url: `${WALK}?${qs(walkParams(k))}`, caller: 'owner' }]
    : [
      { id: 'missing', method: 'GET', url: `${WALK}?${qs({ depth: 1 })}`, caller: 'owner' },
      { id: 'invalid', method: 'GET', url: `${WALK}?${qs({ from: k.header, depth: 'abc' })}`, caller: 'owner' },
      { id: 'walk', method: 'GET', url: `${WALK}?${qs(walkParams(k))}`, caller: 'owner' },
      { id: 'again', method: 'GET', url: `${WALK}?${qs(walkParams(k))}`, caller: 'owner' },
    ];
  const r = S.runHarness({ ...(firmwareLoad ? { firmwareLoad } : {}), scenarios: [{ graphFake: { stateFile: w.file, engine: 'cypher' }, requests }] }, { dir: w.dir });
  const a = S.answered(r);
  return { a, log: readState(w.file).log || [], reader: (r.data && r.data.reader) || null, stderr: String(r.child.stderr || '') };
}
const loadFailed = (reader) => ((reader && reader.problems) || []).filter((p) => p.code === 'load-failed');
const LOG_LINE = (op) => new RegExp(`\\[installed firmware\\] ${op}: the load failed`);
const reads = (log) => log.filter((e) => e.call === 'read' || e.call === 'tx.read' || e.call === 'tx.run');

let THROUGH = null;
const through = () => { if (!THROUGH) THROUGH = walkRun({ firmwareLoad: 'through-graph' }); return THROUGH; };
let QUIET = null;
const quiet = () => { if (!QUIET) QUIET = walkRun(); return QUIET; };

test('GN7 [AC4]: with firmwareLoad through-graph, F1 and F2 run through the graph before the walk\'s first statement, once a run; refused walks run nothing', () => {
  const [F2, F1, F3] = readerStatements();
  const { a, log } = through();
  assert(a.req('missing').status === 400 && a.req('missing').body.code === 'missing-input', `a walk with no from is refused missing-input; got ${a.req('missing').status} ${show(a.req('missing').body)}`);
  assert(a.req('invalid').status === 400 && a.req('invalid').body.code === 'invalid-input', `a walk with depth abc is refused invalid-input; got ${a.req('invalid').status} ${show(a.req('invalid').body)}`);
  assert(a.req('walk').status === 200 && a.req('again').status === 200, `both walks answer 200; got ${a.req('walk').status} and ${a.req('again').status}`);
  const all = reads(log);
  assert(all.length > 3, `the walks ran statements; got ${show(all)}`);
  assert(all[0].query === F2 && all[1].query === F1 && all[2].query === F3, `the log's first three statements are the reader's F2, F1 and F3 (the refused walks ran none before them); got ${show(all.slice(0, 3).map((e) => e.query))}`);
  const loads = all.filter((e) => e.query === F1 || e.query === F2 || e.query === F3);
  assert(loads.length === 3, `the second walk adds none; got ${loads.length} of them`);
  const stamps = all.filter((e) => /^MATCH \(n:NostrEvent\|TapestryNode \{uuid: \$uuid\}\)-\[:\w+\]->\(:NostrEventTag \{type: 'json'\}\) RETURN n\.installed AS installed$/.test(e.query));
  assert(stamps.length === 1, `the second walk reads the installed-firmware list's stamp, once (ADR 0080, Amendment 1); got ${stamps.length}`);
});

test('GN7a [AC4; review round 1, finding 1]: the two refused walks in a run of their own, with firmwareLoad through-graph: no load and no statement', () => {
  const f = walkRun({ firmwareLoad: 'through-graph', refusedOnly: true });
  assert(f.a.req('missing').status === 400 && f.a.req('invalid').status === 400, `both are refused 400; got ${f.a.req('missing').status} and ${f.a.req('invalid').status}`);
  assert(f.reader && f.reader.ensureCalls === 0, `the reader's ensure was never called: the inputs are checked first; got ${show(f.reader)}`);
  assert(reads(f.log).length === 0, `no statement ran; got ${show(reads(f.log))}`);
});

test('GN8 [AC4, AC5]: with the harness\'s own load, the log holds neither F1 nor F2 and the answer is the same; a failing graph still fails the walk\'s own first read', () => {
  const [F1, F2] = readerStatements();
  const q = quiet();
  const t = through();
  const all = reads(q.log);
  assert(all.length > 0 && !all.some((e) => e.query === F1 || e.query === F2), `the log holds the walk's statements and not the load's; got ${show(all.map((e) => e.query.slice(0, 80)))}`);
  assert(JSON.stringify(q.a.req('walk').body) === JSON.stringify(t.a.req('walk').body), `the walk answers the same either way; got ${show(q.a.req('walk').body).slice(0, 300)} and ${show(t.a.req('walk').body).slice(0, 300)}`);
  assert(q.reader && q.reader.ensureCalls >= 1 && q.reader.quietReads === 4, `the harness's load ran, its three reads and the second walk's one of the list's stamp kept out of the log; got ${show(q.reader)}`);
  const f = walkRun({ failing: true });
  const w = f.a.req('walk');
  assert(w.status === 500 && w.body.code === 'failed' && /graph walk failed/.test(w.body.error) && /unreachable/.test(w.body.error), `the walk fails at its own first read, its own 500; got ${w.status} ${show(w.body)}`);
  assert(f.reader && f.reader.quietReads === 3, `the load took no failure: its three reads answered; got ${show(f.reader)}`);
});

test('GN8a [AC4; review round 1, findings 2 and 3]: with firmwareLoad through-graph and the graph failing, the load fails and is recorded, and the walk fails at its own first read', () => {
  const f = walkRun({ firmwareLoad: 'through-graph', failing: true });
  const w = f.a.req('walk');
  assert(w.status === 500 && w.body.code === 'failed' && /graph walk failed/.test(w.body.error) && /unreachable/.test(w.body.error), `the walk answers its own 500 failed; got ${w.status} ${show(w.body)}`);
  assert(f.reader && f.reader.ensureCalls === 1 && f.reader.quietReads === 0, `the load went through the graph, once; got ${show(f.reader)}`);
  assert(loadFailed(f.reader).length === 1, `problems() holds one load-failed; got ${show(f.reader && f.reader.problems)}`);
  assert(LOG_LINE('graph walk').test(f.stderr), `a log line says graph walk's load failed; got ${show(f.stderr.slice(-600))}`);
});

test('GN8b [AC4; review round 1, finding 2]: the graph fails the load\'s first statement only: the walk answers as with no failure, problems() says load-failed, and a log line names it', () => {
  const [F1, F2] = readerStatements();
  const f = walkRun({ firmwareLoad: 'through-graph', failFirst: true });
  const q = quiet();
  const w = f.a.req('walk');
  assert(w.status === 200 && JSON.stringify(w.body) === JSON.stringify(q.a.req('walk').body), `the walk answers 200, as it does with no failure; got ${w.status} ${show(w.body).slice(0, 300)}`);
  assert(f.reader && f.reader.ensureCalls === 1, `one load was tried; got ${show(f.reader)}`);
  const all = reads(f.log);
  assert(all.length > 0 && !all.some((e) => e.query === F1 || e.query === F2), `the log holds the walk's statements and no F2 (the load stopped at F1); got ${show(all.map((e) => e.query.slice(0, 80)))}`);
  const lf = loadFailed(f.reader);
  assert(lf.length === 1 && /unreachable|routing/i.test(lf[0].message), `problems() holds one load-failed carrying the read's error; got ${show(f.reader.problems)}`);
  assert(LOG_LINE('graph walk').test(f.stderr), `a log line says graph walk's load failed; got ${show(f.stderr.slice(-600))}`);
});

test('GN8c [AC4; review round 1, finding 2]: a failed load puts load-failed in problems() after what the last load found, keeps the answers, and the next good load clears it', () => {
  const state = emptyState();
  // With a list, so firmware-unlisted (story graph-operations-first-slice #110) isn't among what the load finds.
  H.seedFirmware(state, { change: { CORE_NODE_JSON_SCHEMA: { alias: 'HOLDS_THE_SCHEMA_FOR' } }, list: { version: '1.0.0' } });
  const a = inChild(new Function('ctx', `
    const R = ctx.R;
    const t = 1000000;
    const codes = () => R.problems().map((p) => p.code);
    return (async () => {
      const out = {};
      await R.ensure(ctx.read, { now: t });
      out.first = codes();
      try { await R.ensure(async () => { throw new Error('the graph is gone'); }, { now: t + 60000 }); out.threw = null; } catch (err) { out.threw = err.message; }
      out.failed = codes();
      out.message = (R.problems().find((p) => p.code === 'load-failed') || {}).message || null;
      out.schema = R.rel().SCHEMA;
      await R.ensure(ctx.read, { now: t + 120000 });
      out.after = codes();
      return out;
    })();`), { state, env: folder('active') });
  assert(show(a.first) === show(['differs-from-kernel']), `the first load finds the differing alias; got ${show(a.first)}`);
  assert(a.threw === 'the graph is gone', `ensure still throws the read's error; got ${show(a.threw)}`);
  assert(show(a.failed) === show(['differs-from-kernel', 'load-failed']) && /the graph is gone/.test(a.message), `after the failure, load-failed follows the last load's problems and carries the error; got ${show(a.failed)} ${show(a.message)}`);
  assert(a.schema === 'HOLDS_THE_SCHEMA_FOR', `the answers are the last snapshot's; got ${show(a.schema)}`);
  assert(show(a.after) === show(['differs-from-kernel']), `a good load clears load-failed; got ${show(a.after)}`);
});

// ── source checks ──

/** Every *.js under `dir` (relative to the checkout), as paths relative to it. */
function jsUnder(dir) {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) out.push(path.relative(ROOT, p).split(path.sep).join('/')); } };
  walk(path.join(ROOT, dir));
  return out.sort();
}
const code = (rel) => S.stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('GN9 [AC1, AC2, AC4]: no relAlias in the graph group or the brain rules; no conceptUuid( and no manifestUuid; every slug code names is a kernel slug; write.js untouched', () => {
  const files = [...jsUnder(G), ...jsUnder('src/operations/brain-rules')];
  const rel = files.filter((f) => code(f).includes('relAlias'));
  assert(rel.length === 0, `no file under ${G}/ or src/operations/brain-rules/ calls relAlias; got ${show(rel)}`);
  const uuids = jsUnder(G).flatMap((f) => [...code(f).matchAll(/\bconceptUuid\(/g)].map(() => f));
  assert(uuids.length === 0, `conceptUuid( appears nowhere under ${G}/; got ${show(uuids)}`);
  // Story graph-operations-first-slice #110: what firmware made is read from the installed-firmware list, so the
  // manifest lookup (manifestUuid, and its conceptUuid( call) is gone from _concepts.js.
  const K = code(`${G}/_concepts.js`);
  assert(!/\bmanifestUuid\b/.test(K), '_concepts.js holds no manifestUuid');
  const { KERNEL } = require(READER);
  const named = [];
  for (const f of jsUnder('src/operations')) for (const m of code(f).matchAll(/\b(?:firmwareUuid|handle)\(\s*(['"])([^'"]*)\1/g)) named.push({ f, slug: m[2] });
  const K2 = require(path.join(ROOT, G, '_concepts.js'));
  const X = require(path.join(ROOT, G, '_elements.js'));
  for (const slug of K2.FIRMWARE_SLUGS) named.push({ f: 'FIRMWARE_SLUGS', slug });
  for (const [slug] of X.CHANGED_ELSEWHERE) named.push({ f: 'CHANGED_ELSEWHERE', slug });
  for (const slug of Object.keys(X.MADE_ELSEWHERE)) named.push({ f: 'MADE_ELSEWHERE', slug });
  const outside = named.filter((n) => !KERNEL.slugs.includes(n.slug));
  assert(named.length > 20 && outside.length === 0, `every slug code names is a kernel slug; outside: ${show(outside)} (of ${named.length})`);
  assert(!fs.readFileSync(path.join(ROOT, 'src/operations/write.js'), 'utf8').includes('installedFirmware'), 'src/operations/write.js names no installedFirmware');
});

// ── follows the graph ──

test('GN10 [AC6]: elements with other aliases for CORE_NODE_JSON_SCHEMA and CLASS_THREAD_TERMINATION: after a load, every helper names them, and problems() says so', () => {
  const state = emptyState();
  H.seedFirmware(state, { change: { CORE_NODE_JSON_SCHEMA: { alias: 'HOLDS_THE_SCHEMA_FOR' }, CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } } });
  const a = inChild(new Function('ctx', `
    const names = ${NAMES};
    const K = ctx.req('src/operations/catalog/graph/_concepts.js');
    const before = K.rel().SCHEMA;
    return ctx.R.ensure(ctx.read).then(() => names(ctx)).then((n) => ({ before, n, problems: ctx.R.problems() }));`), { state, env: folder('active') });
  assert(a.before === 'IS_THE_JSON_SCHEMA_FOR', `before the load, K.rel().SCHEMA is the kernel's; got ${show(a.before)}`);
  assert(a.n.K.SCHEMA === 'HOLDS_THE_SCHEMA_FOR', `after it, K.rel().SCHEMA is the graph's; got ${show(a.n.K.SCHEMA)}`);
  assert(a.n.fields.includes('HOLDS_THE_SCHEMA_FOR') && !a.n.fields.includes('IS_THE_JSON_SCHEMA_FOR'), `_fields.js's statements name the graph's; got ${show(a.n.fields)}`);
  assert(a.n.schemas.includes('HOLDS_THE_SCHEMA_FOR') && !a.n.schemas.includes('IS_THE_JSON_SCHEMA_FOR'), `_schemas.js's statement names the graph's; got ${show(a.n.schemas)}`);
  assert(a.n.allMisfits.includes('HOLDS_THE_SCHEMA_FOR') && !a.n.allMisfits.includes('IS_THE_JSON_SCHEMA_FOR'), `_allMisfits.js's statement names the graph's and not the kernel's; got ${show(a.n.allMisfits)}`);
  // Review round 1, finding 5: the class-thread maps follow the graph too.
  assert(a.n.sets.TERM === 'HOLDS' && a.n.walk.TERM === 'HOLDS', `_sets.js's aliases() and _walk.js's types() name the graph's TERM; got ${show([a.n.sets, a.n.walk])}`);
  assert(a.n.sets.INIT === 'IS_THE_CONCEPT_FOR' && a.n.walk.PROP === 'IS_A_SUPERSET_OF', `and the kernel's names where the graph agrees; got ${show([a.n.sets, a.n.walk])}`);
  const d = a.problems.filter((p) => p.code === 'differs-from-kernel');
  assert(d.length === 2 && d.some((x) => x.message.includes('CORE_NODE_JSON_SCHEMA')) && d.some((x) => x.message.includes('CLASS_THREAD_TERMINATION')),
    `problems() has a differs-from-kernel for each; got ${show(a.problems)}`);
});

// ── no firmware folder ──

test('GN11 [AC7]: with the folder empty, the helpers and the brain rules\' handles answer, and nothing loads the files module or src/firmware/', () => {
  const a = inChild(new Function('ctx', 'args', `
    const names = ${NAMES};
    return names(ctx).then((n) => {
      const K = ctx.req('src/operations/catalog/graph/_concepts.js');
      const X = ctx.req('src/operations/catalog/graph/_elements.js');
      const uuids = Object.fromEntries(args.slugs.map((s) => [s, K.firmwareUuid(s)]));
      const changed = X.changedElsewhere({ conceptUuids: ['39998:' + ctx.TA + ':json-schema'] });
      const made = X.madeElsewhere('39998:' + ctx.TA + ':concept-header');
      const handles = [
        ctx.req('src/operations/brain-rules/_thread.js').handle('set'),
        ctx.req('src/operations/brain-rules/_rho.js').handle(),
        ctx.req('src/operations/brain-rules/r1.js').handle(),
      ];
      return { n, uuids, changed, made, handles, cached: ctx.cached() };
    });`), { args: { slugs: H.SLUGS }, env: folder('empty') });
  assert(JSON.stringify(a.n.K) === JSON.stringify(KERNEL_REL), `K.rel() answers the kernel's; got ${show(a.n.K)}`);
  assert(JSON.stringify(a.n.sets) === JSON.stringify(pick(KERNEL_REL, THREAD_KEYS)) && JSON.stringify(a.n.walk) === JSON.stringify(pick(KERNEL_REL, THREAD_KEYS)), `the alias maps answer; got ${show(a.n)}`);
  assert(a.n.fields.length === FIELD_KEYS.length && a.n.schemas.includes('IS_THE_JSON_SCHEMA_FOR') && a.n.allMisfits.includes('IS_THE_JSON_SCHEMA_FOR'), `_fields.js, _schemas.js and _allMisfits.js answer; got ${show(a.n)}`);
  for (const s of H.SLUGS) assert(a.uuids[s] === `39998:${TA}:${s}`, `firmwareUuid(${s}) answers; got ${show(a.uuids[s])}`);
  assert(a.changed && a.changed.slug === 'json-schema' && a.made && a.made.slug === 'concept-header', `changedElsewhere and madeElsewhere answer; got ${show(a.changed)} and ${show(a.made)}`);
  assert(JSON.stringify(a.handles) === JSON.stringify([`39998:${TA}:set`, `39998:${TA}:relationship-type`, `39998:${TA}:word`]), `the brain rules' handles answer; got ${show(a.handles)}`);
  const loaded = a.cached.filter((k) => k.endsWith('src/api/normalize/firmware.js') || k.startsWith('src/firmware/'));
  assert(loaded.length === 0, `neither the files module nor anything under src/firmware/ was loaded; got ${show(loaded)}`);
});

/**
 * GN12's four operations, each over its suite's seed plus the firmware: the first 200 case of that operation's own
 * suite. A request to describe firmware's word concept rides along: it still reads the files (isFirmware), so with the
 * folder empty it fails on the manifest, which shows the folder was in force.
 */
const CASES = [
  { name: 'graph walk', seed: seedWalk, requests: (k) => [['walk', '/api/tapestry/graph/walk', { from: k.header, types: THREAD_TYPES, direction: 'out', pov: 'everyone', limit: 200, depth: 1 }]] },
  { name: 'graph list-elements', seed: seedElements, requests: (k) => [
    ['concept', '/api/tapestry/graph/list-elements', { concept: k.H, pov: 'everyone', limit: 200 }],
    ['set', '/api/tapestry/graph/list-elements', { set: k.W, pov: 'everyone', limit: 200 }],
  ] },
  { name: 'graph list-relationships', seed: seedRelationships, requests: (k) => [['hub', '/api/tapestry/graph/list-relationships', { node: k.hub, pov: 'everyone', limit: 200 }]] },
  { name: 'graph search', seed: seedSearch, requests: () => [['hardcode', '/api/tapestry/graph/search', { q: 'hardcode' }]] },
];
function caseRun(c, seed, which) {
  const dir = tmp('names-from-reader-gn12-');
  const file = path.join(dir, 'graph.json');
  writeState(file, seed.state);
  const requests = c.requests(seed.keys).map(([id, route, params]) => ({ id, method: 'GET', url: `${route}?${qs(params)}`, caller: 'owner' }));
  // lifecycle seed-firmware reads the files, and refuses, writing nothing, when the folder is empty. graph describe-concept
  // was the probe until story graph-operations-first-slice #110 took the graph group off the files.
  requests.push({ id: 'probe', method: 'POST', url: '/api/tapestry/lifecycle/seed-firmware', caller: 'owner', body: {} });
  const env = S.childEnv(dir, which === 'empty' ? { firmwareFolder: 'empty' } : {});
  return { a: S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir, env })), ids: requests.map((r) => r.id).filter((id) => id !== 'probe') };
}

test('GN12 [AC7]: graph walk, list-elements, list-relationships and search answer with the folder empty, the same whole answer as with firmware/active', () => {
  for (const c of CASES) {
    const seed = c.seed();
    H.seedFirmware(seed.state);
    const e = caseRun(c, seed, 'empty');
    const p = e.a.req('probe');
    assert(p.status === 409 && p.body && p.body.code === 'firmware-unreadable' && /manifest/i.test(String(p.body.error)), `${c.name}: the empty firmware folder was in force (seed-firmware refused on the manifest); got ${p.status} ${show(p.body).slice(0, 300)}`);
    const f = caseRun(c, seed, 'active');
    for (const id of e.ids) {
      const x = e.a.req(id);
      const y = f.a.req(id);
      assert(x.status === 200, `${c.name} (${id}) answers 200 with the folder empty; got ${x.status} ${show(x.body).slice(0, 400)}`);
      assert(JSON.stringify(x.body) === JSON.stringify(y.body), `${c.name} (${id}) answers the same with the folder empty as with firmware/active; got ${show(x.body).slice(0, 300)} and ${show(y.body).slice(0, 300)}`);
    }
  }
});


// ── review round 1: findings 3 and 7 ──

const LIST_ELEMENTS = '/api/tapestry/graph/list-elements';
const EXPORT_NOSTR = '/api/tapestry/export/nostr';
const LIST_RULES = '/api/tapestry/rules/list-rules';

test('GN13 [AC4; review round 1, finding 3]: over a dead graph, list-elements and export nostr with no inputs refuse them as they did before the load, and the failed load is recorded', () => {
  const w = walkState({ failures: { unreachable: { after: 0 } } });
  const r = S.runHarness({ firmwareLoad: 'through-graph', scenarios: [{ graphFake: { stateFile: w.file, engine: 'cypher' }, requests: [
    { id: 'le', method: 'GET', url: LIST_ELEMENTS, caller: 'owner' },
    { id: 'ex', method: 'POST', url: EXPORT_NOSTR, caller: 'owner', body: {} },
  ] }] }, { dir: w.dir });
  const a = S.answered(r);
  const le = a.req('le');
  const ex = a.req('ex');
  assert(le.status === 400 && le.body.code === 'concept-or-set', `list-elements with neither concept nor set answers 400 concept-or-set; got ${le.status} ${show(le.body)}`);
  assert(ex.status === 400 && ex.body.code === 'no-scope', `export nostr with no scope answers 400 no-scope; got ${ex.status} ${show(ex.body)}`);
  const reader = r.data && r.data.reader;
  assert(reader && reader.ensureCalls >= 2 && loadFailed(reader).length === 1, `each call tried the load, and problems() says it failed; got ${show(reader)}`);
  assert(LOG_LINE('graph list-elements').test(String(r.child.stderr || '')), `a log line says list-elements' load failed; got ${show(String(r.child.stderr || '').slice(-600))}`);
});

test('GN14 [AC4; review round 1, finding 7]: the load goes through the graph for create-set, before its transaction opens, and for rules list-rules and export nostr', async () => {
  const [F1, F2, F3] = readerStatements();
  const G = require('../../helpers/createSetGraph');
  const seed = await G.seedCreateSet();
  H.seedFirmware(seed.state);
  const file = seed.file(tmp('names-from-reader-create-set-'));
  const c = S.runHarness({ firmwareLoad: 'through-graph', scenarios: [{ graphFake: { stateFile: file }, requests: [
    { id: 'cs', method: 'POST', url: '/api/tapestry/graph/create-set', caller: 'owner', body: { parent: seed.keys.beagleSuperset, name: 'Kennel Club' } },
  ] }] }, { dir: path.dirname(file) });
  const cs = S.answered(c).req('cs');
  assert(cs.status === 200 && cs.body.data && cs.body.data.outcome === 'created', `create-set makes the set; got ${cs.status} ${show(cs.body).slice(0, 300)}`);
  const log = readState(file).log || [];
  const begin = log.findIndex((e) => e.call === 'begin');
  const before = log.slice(0, begin).filter((e) => e.call === 'read').map((e) => e.query);
  assert(begin > 0 && before.includes(F1) && before.includes(F2), `F1 and F2 ran through the graph before the transaction opened; got ${show(log.slice(0, Math.max(begin, 0) + 1).map((e) => `${e.call} ${String(e.query || '').slice(0, 60)}`))}`);
  assert(c.data.reader && c.data.reader.ensureCalls === 1 && loadFailed(c.data.reader).length === 0, `one load, and it didn't fail; got ${show(c.data.reader)}`);

  const w = walkState();
  const r = S.runHarness({ firmwareLoad: 'through-graph', scenarios: [{ graphFake: { stateFile: w.file, engine: 'cypher' }, requests: [
    { id: 'rules', method: 'GET', url: LIST_RULES, caller: 'owner' },
  ] }] }, { dir: w.dir });
  const rl = S.answered(r).req('rules');
  assert(rl.status === 200, `rules list-rules answers 200; got ${rl.status} ${show(rl.body).slice(0, 300)}`);
  const rlog = reads(readState(w.file).log || []);
  assert(rlog.length >= 3 && rlog[0].query === F1 && rlog[1].query === F2 && rlog[2].query === F3, `rules list-rules: the log starts with F1, F2 and F3; got ${show(rlog.slice(0, 3).map((e) => e.query.slice(0, 80)))}`);

  const x = walkState();
  const e = S.runHarness({ firmwareLoad: 'through-graph', scenarios: [{ graphFake: { stateFile: x.file, engine: 'cypher' }, requests: [
    { id: 'ex', method: 'POST', url: EXPORT_NOSTR, caller: 'owner', body: {} },
  ] }] }, { dir: x.dir });
  const ex = S.answered(e).req('ex');
  assert(ex.status === 400 && ex.body.code === 'no-scope', `export nostr with no scope answers 400 no-scope; got ${ex.status} ${show(ex.body)}`);
  const elog = reads(readState(x.file).log || []);
  assert(elog.length === 3 && elog[0].query === F1 && elog[1].query === F2 && elog[2].query === F3, `export nostr: the load ran F1, F2 and F3 through the graph, and nothing else ran; got ${show(elog.map((q) => q.query.slice(0, 80)))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
